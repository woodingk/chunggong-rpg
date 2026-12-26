// 가입 · 로그인 · 복구 · 삭제 신청. 이메일·실명은 받지 않는다.
import { count, getDb, getLive, getUsage, iso, logAnomaly, refs, ACCOUNT_CAP } from './store.js';
import {
  hashPassword, hashRecoveryCode, newRecoveryCode, normalizeRecoveryCode, randomHex, safeEqual, sha256, sign, unsign, verifyPassword,
} from './security.js';
import { fail } from './errors.js';
import { resetCharacter } from './game.js';

const USERNAME = /^[a-z0-9]{4,20}$/;
const ACCESS_MS = 60 * 60_000;
const REFRESH_MS = 7 * 24 * 60 * 60_000;
export const DELETE_GRACE_MS = 7 * 24 * 60 * 60_000;

export const validDeviceId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{16,128}$/.test(id);

// ── 로그인 표시 ────────────────────────────────────────────

function issueSession(player, startedAt = Date.now()) {
  const now = Date.now();
  const version = player.auth_version || 1;
  return {
    access_token: sign('access', { u: player.username, v: version, e: now + ACCESS_MS }),
    refresh_token: sign('refresh', { u: player.username, v: version, s: startedAt, e: startedAt + REFRESH_MS }),
    expires_at: Math.floor((now + ACCESS_MS) / 1000),
  };
}

/** 서명과 유효 시간만 본다(저장소를 읽지 않음). 비밀번호 변경 여부는 접속 시작과 계정 작업에서 확인한다. */
export function readAccessToken(token) {
  const claims = unsign('access', token);
  if (!claims || claims.e < Date.now()) fail('로그인이 만료되었습니다. 다시 로그인해 주세요.', 'UNAUTHORIZED', 401);
  return claims;
}

async function loadPlayer(username) {
  const snap = await refs.player(username).get();
  count(1);
  return snap.exists ? snap.data() : null;
}

async function requireAccount(claims) {
  const player = await loadPlayer(claims.u);
  if (!player || (player.auth_version || 1) !== claims.v) fail('로그인이 만료되었습니다. 다시 로그인해 주세요.', 'UNAUTHORIZED', 401);
  return player;
}

async function requirePassword(username, password) {
  await assertAllowed(`password:${username}`);
  const snap = await refs.secret(username).get();
  count(1);
  if (await verifyPassword(password, snap.data()?.password)) return;
  await recordAttempt(`password:${username}`, { max: 8, windowMs: 600_000, blockMs: 300_000 });
  fail('비밀번호가 올바르지 않습니다.', 'WRONG_PASSWORD', 401);
}

// ── 연속 시도 제한 ──────────────────────────────────────────

const limitRef = key => refs.rateLimit(sha256(key).slice(0, 40));

export async function assertAllowed(key, message = '시도가 너무 많습니다.') {
  const snap = await limitRef(key).get();
  count(1);
  const until = snap.data()?.blocked_until || 0;
  if (until > Date.now()) fail(`${message} ${Math.ceil((until - Date.now()) / 1000)}초 후 다시 시도해 주세요.`, 'RATE_LIMITED', 429);
}

export async function recordAttempt(key, { max, windowMs, blockMs }) {
  const ref = limitRef(key);
  const now = Date.now();
  const attempts = await getDb().runTransaction(async tx => {
    const row = (await tx.get(ref)).data();
    const inWindow = row && now - row.window_started_at < windowMs;
    const n = inWindow ? row.attempts + 1 : 1;
    tx.set(ref, {
      attempts: n,
      window_started_at: inWindow ? row.window_started_at : now,
      blocked_until: n >= max ? now + blockMs : 0,
      expires_at: now + windowMs + blockMs,
    });
    return n;
  });
  count(1, 1);
  return attempts;
}

export async function clearAttempts(key) {
  count(0, 1);
  await limitRef(key).delete();
}

// ── 기기당 계정 수 ─────────────────────────────────────────

export const deviceLimit = (device, settings) =>
  device?.exception_approved ? 9999
    : device?.custom_account_limit || (device?.is_public_computer ? 30 : settings.device_account_limit);
export const activeSlots = device => Object.values(device?.accounts || {}).filter(a => a.slot_active).length;

/** 거래(transaction) 안에서 쓸 연결 판단. 이미 연결된 기기면 write 가 없어 저장 횟수를 쓰지 않는다. */
export function planDeviceLink(device, username, ip, settings, now = Date.now()) {
  const limit = deviceLimit(device, settings);
  const used = activeSlots(device);
  if (device?.accounts?.[username]?.slot_active) return { allowed: true, used, limit, write: null };
  if (used >= limit) return { allowed: false, used, limit, write: null };
  const base = device || {
    is_public_computer: false, custom_account_limit: null, exception_approved: false, exception_note: null,
    first_ip_hash: ip || null, created_at: now, accounts: {},
  };
  return {
    allowed: true, used: used + 1, limit,
    write: {
      ...base, last_ip_hash: ip || base.last_ip_hash || null, updated_at: now,
      accounts: { ...base.accounts, [username]: { slot_active: true, linked_at: now, released_at: null } },
    },
  };
}

function failDevice(plan) {
  fail(`이 기기에서 연결 가능한 최대 계정 수(${plan.limit}개)를 초과했습니다. 기존에 연결된 계정으로만 로그인할 수 있습니다.`, 'DEVICE_LIMIT_EXCEEDED', 403);
}

async function linkDevice(deviceId, username, ip) {
  const { settings } = await getLive();
  const ref = refs.device(deviceId);
  const plan = await getDb().runTransaction(async tx => {
    const p = planDeviceLink((await tx.get(ref)).data(), username, ip, settings);
    if (p.write) tx.set(ref, p.write);
    return p;
  });
  count(1, plan.write ? 1 : 0);
  if (!plan.allowed) {
    await logAnomaly('device_limit_exceeded', 'warn', { user_id: username, device_id: deviceId, ip_hash: ip, details: { used: plan.used, limit: plan.limit } });
    failDevice(plan);
  }
  return { used: plan.used, limit: plan.limit };
}

// ── 가입 가능 여부 ─────────────────────────────────────────

export async function signupBlocker() {
  const { settings } = await getLive();
  if (settings.maintenance_mode) return ['MAINTENANCE_MODE', settings.maintenance_message];
  if (!settings.signup_enabled) return ['SIGNUP_DISABLED', '현재 신규 계정 생성이 중단되어 있습니다.'];
  if ((await getUsage()).signup_blocked) return ['USAGE_SIGNUP_PAUSED', '오늘의 무료 서버 사용량을 거의 다 써서 신규 가입이 일시 중단되었습니다. 로그인 없이 혼자 하기는 계속할 수 있습니다.'];
  return null;
}

async function assertSignupOpen() {
  const blocker = await signupBlocker();
  if (blocker) fail(blocker[1], blocker[0], 403);
  const { settings } = await getLive();
  const total = (await refs.players().count().get()).data().count;
  count(1);
  if (total >= Math.min(settings.max_accounts, ACCOUNT_CAP)) fail('최대 가입 가능 계정 수에 도달했습니다.', 'MAX_ACCOUNTS_REACHED', 403);
}

function checkCredentials(username, password) {
  if (!USERNAME.test(username)) fail('아이디는 영문 소문자와 숫자 4~20자리여야 합니다.', 'INVALID_USERNAME');
  checkNewPassword(password, '비밀번호는 8자리 이상이어야 합니다.');
}
function checkNewPassword(password, message = '새 비밀번호는 8자리 이상이어야 합니다.') {
  if (password.length < 8 || password.length > 128) fail(message, 'INVALID_PASSWORD');
}
function checkDevice(deviceId) {
  if (!validDeviceId(deviceId)) fail('기기 식별 정보가 올바르지 않습니다. 새로고침 후 다시 시도해 주세요.', 'INVALID_DEVICE');
}

// ── 요청별 처리 ────────────────────────────────────────────

const text = v => (typeof v === 'string' ? v : '');

async function enter(body, { ip }) {
  const username = text(body.username).trim();
  const password = text(body.password);
  checkCredentials(username, password);
  checkDevice(body.device_id);
  // 학교는 여러 명이 같은 주소를 쓰므로 주소 제한은 넉넉하게, 계정 제한은 엄격하게 둔다.
  await assertAllowed(`enter:${ip}`, '이 네트워크에서 로그인 시도가 너무 많습니다.');
  await assertAllowed(`password:${username}`, '로그인 시도가 너무 많습니다.');

  const player = await loadPlayer(username);
  if (!player) {
    await assertSignupOpen();
    return { status: 'new_account_confirm', username };
  }
  const secret = (await refs.secret(username).get()).data();
  count(1);
  if (!(await verifyPassword(password, secret?.password))) {
    const attempts = await recordAttempt(`password:${username}`, { max: 8, windowMs: 600_000, blockMs: 300_000 });
    await recordAttempt(`enter:${ip}`, { max: 80, windowMs: 300_000, blockMs: 180_000 });
    if (attempts === 5) {
      await logAnomaly('repeated_login_failure', 'warn', { user_id: username, device_id: body.device_id, ip_hash: ip, details: { attempts } });
    }
    fail('비밀번호가 올바르지 않습니다. 기존 계정의 비밀번호를 확인해 주세요.', 'WRONG_PASSWORD', 401);
  }
  if (player.status === 'banned') fail(`계정이 제재되었습니다. 사유: ${player.ban_reason || '운영 정책 위반'}`, 'ACCOUNT_BANNED', 403);
  if (player.status === 'pending_delete') {
    return { status: 'pending_delete', username, delete_scheduled_at: iso(player.delete_scheduled_at), session: issueSession(player) };
  }
  const device = await linkDevice(body.device_id, username, ip);
  return { status: 'authenticated', username, session: issueSession(player), device };
}

async function signup(body, { ip }) {
  const username = text(body.username).trim();
  const password = text(body.password);
  checkCredentials(username, password);
  if (password !== text(body.password_confirm)) fail('비밀번호가 서로 일치하지 않습니다.', 'PASSWORD_MISMATCH');
  checkDevice(body.device_id);
  await assertAllowed(`signup:${ip}`, '짧은 시간에 너무 많은 계정이 만들어졌습니다.');
  await assertSignupOpen();

  const { settings } = await getLive();
  const recoveryCode = newRecoveryCode();
  const salt = randomHex(16);
  const now = Date.now();
  const secret = { password: await hashPassword(password), recovery: { salt, hash: hashRecoveryCode(recoveryCode, salt) }, updated_at: now };
  const player = {
    username, status: 'active', auth_version: 1, created_at: now, updated_at: now, last_login_at: null, last_active_at: null,
    draft: null, character: null, state_json: null, weekly: null, weekly_prev: null, session: null,
    claimed: [], pending_rewards: [], rank_dirty_at: now,
  };
  const deviceRef = refs.device(body.device_id);
  const plan = await getDb().runTransaction(async tx => {
    const [existing, device] = await tx.getAll(refs.player(username), deviceRef);
    if (existing.exists) fail('이미 사용 중인 아이디입니다.', 'USERNAME_TAKEN', 409);
    const p = planDeviceLink(device.data(), username, ip, settings, now);
    if (!p.allowed) return p;
    tx.create(refs.player(username), player);
    tx.set(refs.secret(username), secret);
    if (p.write) tx.set(deviceRef, p.write);
    return p;
  });
  count(2, plan.allowed ? 3 : 0);
  if (!plan.allowed) {
    await logAnomaly('device_limit_signup_blocked', 'warn', { device_id: body.device_id, ip_hash: ip, details: { used: plan.used, limit: plan.limit } });
    failDevice(plan);
  }
  // 한 반이 같은 주소에서 한꺼번에 가입할 수 있도록 10분에 60개까지 허용한다.
  const attempts = await recordAttempt(`signup:${ip}`, { max: 60, windowMs: 600_000, blockMs: 600_000 });
  if (attempts === 60) await logAnomaly('rapid_signup_burst', 'high', { device_id: body.device_id, ip_hash: ip, details: { attempts } });
  return { status: 'created', username, recovery_code: recoveryCode, session: issueSession(player) };
}

async function recover(body) {
  const username = text(body.username).trim();
  const code = normalizeRecoveryCode(body.recovery_code);
  const newPassword = text(body.new_password);
  if (!USERNAME.test(username) || code.length < 12) fail('아이디와 복구 코드를 정확히 입력해 주세요.', 'INVALID_INPUT');
  checkNewPassword(newPassword);
  await assertAllowed(`recover:${username}`, '복구 시도가 너무 많습니다.');

  const [player, secretSnap] = await Promise.all([loadPlayer(username), refs.secret(username).get()]);
  count(1);
  const recovery = secretSnap.data()?.recovery;
  const ok = player && player.status !== 'banned' && recovery && safeEqual(hashRecoveryCode(code, recovery.salt), recovery.hash);
  if (!ok) {
    await recordAttempt(`recover:${username}`, { max: 5, windowMs: 900_000, blockMs: 900_000 });
    fail('아이디 또는 복구 코드가 올바르지 않습니다.', 'RECOVERY_FAILED', 401);
  }
  const newCode = newRecoveryCode();
  const salt = randomHex(16);
  await setPassword(username, newPassword, { salt, hash: hashRecoveryCode(newCode, salt) });
  await clearAttempts(`password:${username}`);
  return { ok: true, message: '비밀번호가 변경되었습니다. 기존 접속은 종료되었으며 새 복구 코드가 발급되었습니다.', new_recovery_code: newCode };
}

/** 비밀번호를 바꾸고, 열려 있던 접속과 예전 로그인 표시를 모두 무효로 만든다. */
async function setPassword(username, password, recovery = null) {
  const now = Date.now();
  const hashed = await hashPassword(password);
  await getDb().runTransaction(async tx => {
    const player = (await tx.get(refs.player(username))).data();
    tx.set(refs.secret(username), { password: hashed, ...(recovery && { recovery }), updated_at: now }, { merge: true });
    tx.update(refs.player(username), { auth_version: (player.auth_version || 1) + 1, session: null, updated_at: now });
  });
  count(1, 2);
}

async function refresh(body) {
  const claims = unsign('refresh', body.refresh_token);
  if (!claims || claims.e < Date.now()) fail('로그인이 만료되었습니다. 다시 로그인해 주세요.', 'UNAUTHORIZED', 401);
  const player = await requireAccount(claims);
  return { session: issueSession(player, claims.s) };   // 처음 로그인한 때부터 7일이 지나면 다시 로그인한다
}

async function changePassword(body, { claims }) {
  const newPassword = text(body.new_password);
  checkNewPassword(newPassword);
  const player = await requireAccount(claims);
  await requirePassword(player.username, text(body.current_password));
  await setPassword(player.username, newPassword);
  return { ok: true, message: '비밀번호가 변경되었습니다. 보안을 위해 다시 로그인해 주세요.' };
}

async function resetOwnCharacter(body, { claims }) {
  const player = await requireAccount(claims);
  await requirePassword(player.username, text(body.password));
  return { ok: true, character: await resetCharacter(player.username) };
}

async function requestDelete(body, { claims }) {
  const player = await requireAccount(claims);
  await requirePassword(player.username, text(body.password));
  const now = Date.now();
  await refs.player(player.username).update({
    status: 'pending_delete', delete_requested_at: now, delete_scheduled_at: now + DELETE_GRACE_MS,
    session: null, updated_at: now, rank_dirty_at: now,
  });
  count(0, 1);
  return {
    ok: true, delete_scheduled_at: iso(now + DELETE_GRACE_MS),
    message: '계정 삭제가 신청되었습니다. 7일 유예 기간 동안 로그인하여 취소할 수 있습니다.',
  };
}

async function cancelDelete(_body, { claims }) {
  const player = await requireAccount(claims);
  if (player.status !== 'pending_delete') fail('삭제 유예 상태가 아닙니다.', 'NOT_PENDING_DELETE');
  if (player.delete_scheduled_at <= Date.now()) fail('유예 기간이 지나 삭제를 취소할 수 없습니다.', 'DELETE_GRACE_EXPIRED');
  const now = Date.now();
  await refs.player(player.username).update({
    status: 'active', delete_requested_at: null, delete_scheduled_at: null, updated_at: now, rank_dirty_at: now,
  });
  count(0, 1);
  return { ok: true, message: '계정 삭제 신청이 취소되었습니다. 다시 게임을 이용할 수 있습니다.' };
}

const PUBLIC = { enter, signup, recover, refresh };
const PRIVATE = {
  'change-password': changePassword, 'reset-character': resetOwnCharacter, 'request-delete': requestDelete, 'cancel-delete': cancelDelete,
};

export async function handleAuth(body, context) {
  const action = text(body.action);
  if (Object.hasOwn(PUBLIC, action)) return PUBLIC[action](body, context);
  if (Object.hasOwn(PRIVATE, action)) return PRIVATE[action](body, { ...context, claims: readAccessToken(context.token) });
  return fail('지원하지 않는 요청입니다.', 'UNKNOWN_ACTION');
}
