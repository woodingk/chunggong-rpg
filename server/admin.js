// 관리자 페이지. 학생 계정과 완전히 따로 둔 이메일·비밀번호로만 들어올 수 있다.
import { randomUUID } from 'node:crypto';
import {
  count, getDb, getLive, getUsage, iso, refs, updateLive, ACCOUNT_CAP,
} from './store.js';
import { hashPassword, randomHex, safeEqual, sha256, sign, unsign, verifyPassword } from './security.js';
import { fail } from './errors.js';
import * as rules from './rules.js';
import { activeSlots, assertAllowed, clearAttempts, recordAttempt } from './accounts.js';
import { changeDepartment, resetCharacter } from './game.js';
import { getIndex, readRankings } from './ranking.js';
import { finalizeDueDeletions } from './cleanup.js';

const SESSION_MS = 8 * 60 * 60_000;
const ACTIVE_MS = 16 * 60_000;
const KEEP_GRANTS = 60;
const KEEP_NOTICES = 50;

const text = v => (typeof v === 'string' ? v.trim() : '');
const whole = (v, lo, hi, fallback = lo) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
};

async function audit(actor, action_type, target_type, target_id, after_state = null, reason = '') {
  count(0, 1);
  await refs.audit().add({
    created_at: Date.now(), admin_id: actor.id, admin_name: actor.display_name, action_type, target_type, target_id, after_state, reason,
  });
}

// ── 관리자 계정 ────────────────────────────────────────────

const setupCode = () => { const c = (process.env.ADMIN_SETUP_CODE || '').trim(); return c.length >= 8 ? c : null; };

async function readAdmin() {
  const snap = await refs.admin().get();
  count(1);
  return snap.data() || null;
}

async function status() {
  return { initialized: !!(await readAdmin()), setup_ready: !!setupCode() };
}

/** 첫 관리자 등록. 주소를 먼저 찾아낸 다른 사람이 관리자가 되지 못하도록 서버에 넣어 둔 설정 코드를 반드시 확인한다. */
async function bootstrap(body, { ip }) {
  const expected = setupCode();
  if (!expected) fail('서버에 관리자 설정 코드(ADMIN_SETUP_CODE, 8자 이상)가 아직 없습니다. 먼저 등록해 주세요.', 'SETUP_CODE_MISSING', 403);
  await assertAllowed(`admin-setup:${ip}`);
  if (!safeEqual(sha256(text(body.setup_code)), sha256(expected))) {
    await recordAttempt(`admin-setup:${ip}`, { max: 5, windowMs: 900_000, blockMs: 900_000 });
    fail('초기 설정 코드가 올바르지 않습니다.', 'WRONG_SETUP_CODE', 403);
  }
  const email = text(body.email).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) fail('유효한 관리자 이메일을 입력해 주세요.', 'INVALID_EMAIL');
  if (password.length < 10 || password.length > 128) fail('관리자 비밀번호는 10자리 이상이어야 합니다.', 'INVALID_PASSWORD');
  const admin = {
    id: randomUUID(), email, display_name: text(body.display_name).slice(0, 40) || '운영 관리자',
    password: await hashPassword(password), sessions: {}, created_at: Date.now(),
  };
  try { await refs.admin().create(admin); } catch (err) {
    if (err?.code === 6) fail('이미 관리자가 등록되어 있습니다.', 'ADMIN_EXISTS', 409);
    throw err;
  }
  count(0, 1);
  return { ok: true };
}

async function login(body, { ip }) {
  await assertAllowed(`admin-login:${ip}`, '관리자 로그인 시도가 너무 많습니다.');
  const admin = await readAdmin();
  const passwordOk = await verifyPassword(typeof body.password === 'string' ? body.password : '', admin?.password);
  if (!admin || !passwordOk || !safeEqual(text(body.email).toLowerCase(), admin.email)) {
    await recordAttempt(`admin-login:${ip}`, { max: 10, windowMs: 600_000, blockMs: 600_000 });
    fail('관리자 이메일 또는 비밀번호가 올바르지 않습니다.', 'WRONG_PASSWORD', 401);
  }
  await clearAttempts(`admin-login:${ip}`);
  const now = Date.now();
  const id = randomHex(12);
  const sessions = Object.fromEntries(Object.entries(admin.sessions || {}).filter(([, until]) => until > now).slice(-9));
  await refs.admin().update({ sessions: { ...sessions, [id]: now + SESSION_MS } });
  count(0, 1);
  await audit(admin, 'admin_login', 'admin', admin.id, null, '관리자 로그인');
  return { ok: true, admin_token: sign('admin', { a: admin.id, i: id, e: now + SESSION_MS }), admin: { id: admin.id, email: admin.email, display_name: admin.display_name } };
}

async function requireAdmin(token) {
  const claims = unsign('admin', token);
  if (!claims || claims.e < Date.now()) fail('관리자 로그인이 필요합니다.', 'ADMIN_UNAUTHORIZED', 401);
  const admin = await readAdmin();
  if (!admin || admin.id !== claims.a || !(admin.sessions?.[claims.i] > Date.now())) fail('관리자 로그인이 만료되었습니다. 다시 로그인해 주세요.', 'ADMIN_UNAUTHORIZED', 401);
  return { ...admin, session_id: claims.i };
}

async function logout(_body, actor) {
  const sessions = { ...actor.sessions };
  delete sessions[actor.session_id];
  await refs.admin().update({ sessions });
  count(0, 1);
  return { ok: true };
}

// ── 현황 ──────────────────────────────────────────────────

async function dashboard() {
  const now = Date.now();
  const total = async query => { count(1); return (await query.count().get()).data().count; };
  const [accounts, today, playing, index, live, anomalies] = await Promise.all([
    total(refs.players()),
    total(refs.players().where('last_active_at', '>', now - 86400_000)),
    total(refs.players().where('session.heartbeat_at', '>', now - ACTIVE_MS)),
    getIndex(),
    getLive({ fresh: true }),
    refs.anomalies().orderBy('created_at', 'desc').limit(20).get(),
  ]);
  count(Math.max(1, anomalies.size));
  const levels = Object.values(index.users).filter(u => u.character).map(u => u.character.level);
  return {
    metrics: {
      total_accounts: accounts, today_active: today, active_sessions: playing,
      average_level: levels.length ? Math.round((levels.reduce((a, b) => a + b, 0) / levels.length) * 10) / 10 : 0,
    },
    usage: await getUsage({ fresh: true }),
    settings: live.settings,
    account_cap: ACCOUNT_CAP,
    recent_anomalies: anomalies.docs.map(d => ({ ...d.data(), created_at: iso(d.data().created_at) })),
  };
}

// ── 플레이어 ───────────────────────────────────────────────

/** 이름 목록은 랭킹 색인에서 찾고, 보여 줄 만큼만 실제 기록을 읽는다. */
async function players(body) {
  const q = text(body.q).toLowerCase();
  const { users } = await getIndex({ force: true });
  const names = Object.entries(users)
    .filter(([name, u]) => !q || name.includes(q) || (u.character?.nickname || '').toLowerCase().includes(q))
    .sort((a, b) => b[1].created_at - a[1].created_at)
    .slice(0, whole(body.limit, 1, 100, 40))
    .map(([name]) => name);
  if (!names.length) return { players: [], total: 0 };
  const snaps = await getDb().getAll(...names.map(n => refs.player(n)));
  count(snaps.length);
  return {
    total: Object.keys(users).length,
    players: snaps.filter(s => s.exists).map(s => {
      const p = s.data();
      const c = p.character;
      return {
        user_id: p.username, username: p.username, status: p.status, ban_reason: p.ban_reason || null,
        created_at: iso(p.created_at), last_login_at: iso(p.last_login_at),
        character: c && {
          nickname: c.nickname, affiliation: c.affiliation, combat_department: c.combat_department, level: c.level, combat_power: c.combat_power,
          kills: c.kills, exploration_rate: c.exploration_rate, shop_points: c.shop_points, chung_coins: c.chung_coins,
        },
      };
    }),
  };
}

async function editPlayer(username, change) {
  const ref = refs.player(username);
  const before = await getDb().runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists) fail('대상 계정을 찾을 수 없습니다.', 'PLAYER_NOT_FOUND', 404);
    tx.update(ref, change(snap.data()));
    return snap.data();
  });
  count(1, 1);
  return before;
}

const PLAYER_OPS = {
  async ban(username, body) {
    const now = Date.now();
    const ban_reason = text(body.reason).slice(0, 200) || '운영 정책 위반';
    // 삭제 신청 중인 계정을 제재하면 삭제 예약도 함께 멈춘다.
    await editPlayer(username, () => ({ status: 'banned', ban_reason, banned_at: now, session: null, delete_scheduled_at: null, rank_dirty_at: now, updated_at: now }));
    return ['계정이 제재되었으며 랭킹에서 제외되었습니다.', { status: 'banned', ban_reason }];
  },
  async unban(username) {
    const now = Date.now();
    await editPlayer(username, () => ({ status: 'active', ban_reason: null, banned_at: null, rank_dirty_at: now, updated_at: now }));
    return ['계정 제재가 해제되었습니다.', { status: 'active' }];
  },
  async 'kick-session'(username) {
    const before = await editPlayer(username, () => ({ session: null }));
    return [before.session ? '접속을 종료했습니다.' : '현재 접속 중이 아닙니다.', { kicked: !!before.session }];
  },
  async 'reset-character'(username) {
    await resetCharacter(username, { endSession: true });
    return ['캐릭터가 초기화되었습니다.', { level: 1, total_xp: 0, kills: 0 }];
  },
  async 'change-department'(username, body) {
    const affiliation = text(body.affiliation);
    const combat = affiliation === 'independent' ? text(body.combat_department) || 'machine' : affiliation;
    if (!rules.AFFILIATIONS.includes(affiliation) || !rules.DEPARTMENTS.includes(combat)) fail('올바르지 않은 학과 값입니다.', 'INVALID_AFFILIATION');
    await changeDepartment(username, affiliation, combat);
    return ['학과가 변경되었습니다.', { affiliation, combat_department: combat }];
  },
};

async function playerAction(body, actor) {
  const username = text(body.user_id);
  if (!/^[a-z0-9]{4,20}$/.test(username)) fail('대상 계정이 필요합니다.', 'INVALID_PLAYER');
  if (!Object.hasOwn(PLAYER_OPS, String(body.op))) fail('지원하지 않는 작업입니다.', 'UNKNOWN_ACTION');
  const [message, after] = await PLAYER_OPS[body.op](username, body);
  await audit(actor, `player_${body.op.replaceAll('-', '_')}`, 'account', username, after, text(body.reason).slice(0, 200));
  return { ok: true, message };
}

// ── 기기 ──────────────────────────────────────────────────

async function devices() {
  const [snap, live] = await Promise.all([refs.devices().orderBy('updated_at', 'desc').limit(100).get(), getLive()]);
  count(Math.max(1, snap.size));
  return {
    default_limit: live.settings.device_account_limit,
    devices: snap.docs.map(d => {
      const v = d.data();
      return {
        device_id: d.id, is_public_computer: v.is_public_computer, exception_approved: v.exception_approved,
        custom_account_limit: v.custom_account_limit, exception_note: v.exception_note, active_slots: activeSlots(v),
        accounts: Object.entries(v.accounts || {}).map(([username, a]) => ({ username, slot_active: a.slot_active, linked_at: iso(a.linked_at) })),
      };
    }),
  };
}

async function deviceAction(body, actor) {
  const id = text(body.device_id);
  if (!/^[a-zA-Z0-9_-]{16,128}$/.test(id)) fail('대상 기기가 필요합니다.', 'INVALID_DEVICE');
  const release = body.op === 'release-slot';
  if (!release && body.op !== 'update') fail('지원하지 않는 작업입니다.', 'UNKNOWN_ACTION');
  const after = await getDb().runTransaction(async tx => {
    const snap = await tx.get(refs.device(id));
    if (!snap.exists) fail('대상 기기를 찾을 수 없습니다.', 'DEVICE_NOT_FOUND', 404);
    const device = snap.data();
    const patch = { updated_at: Date.now() };
    if (release) {
      const username = text(body.username);
      if (!device.accounts?.[username]) fail('연결된 계정을 찾을 수 없습니다.', 'LINK_NOT_FOUND', 404);
      patch.accounts = { ...device.accounts, [username]: { ...device.accounts[username], slot_active: false, released_at: Date.now() } };
    } else {
      if (typeof body.is_public_computer === 'boolean') patch.is_public_computer = body.is_public_computer;
      if (typeof body.exception_approved === 'boolean') patch.exception_approved = body.exception_approved;
      if (body.custom_account_limit !== undefined) patch.custom_account_limit = body.custom_account_limit === null ? null : whole(body.custom_account_limit, 1, 200);
      if (typeof body.exception_note === 'string') patch.exception_note = body.exception_note.slice(0, 200) || null;
    }
    tx.update(refs.device(id), patch);
    return release ? { released: text(body.username) } : patch;
  });
  count(1, 1);
  await audit(actor, release ? 'device_release_slot' : 'device_update', 'device', id, after, text(body.reason).slice(0, 200));
  return { ok: true, message: release ? '기기 슬롯이 해제되었습니다.' : '기기 정책이 변경되었습니다.' };
}

// ── 보상·공지·설정 ─────────────────────────────────────────

async function rewardsList() {
  const snap = await refs.grants().orderBy('created_at', 'desc').limit(50).get();
  count(Math.max(1, snap.size));
  return { grants: snap.docs.map(d => ({ id: d.id, ...d.data(), created_at: iso(d.data().created_at) })) };
}

async function grantReward(body, actor) {
  const all = body.target_type === 'all';
  const target = text(body.target_user_id);
  const itemId = text(body.item_id) || null;
  const grant = {
    target_type: all ? 'all' : 'single', target_user_id: all ? null : target,
    title: text(body.title).slice(0, 60), shop_points: whole(body.shop_points, 0, 10000), chung_coins: whole(body.chung_coins, 0, 10000),
    item_id: itemId, item_qty: itemId ? whole(body.item_qty, 1, 10) : 0,
    reason: text(body.reason).slice(0, 200), granted_by: actor.id, created_at: Date.now(),
  };
  if (!grant.title) fail('보상 제목을 입력해 주세요.', 'INVALID_INPUT');
  if (!all && !/^[a-z0-9]{4,20}$/.test(target)) fail('개별 지급 대상이 필요합니다.', 'INVALID_PLAYER');
  if (itemId && !rules.itemMeta(itemId)) fail('없는 아이템입니다.', 'INVALID_ITEM');
  if (!grant.shop_points && !grant.chung_coins && !itemId) fail('지급할 포인트, 코인 또는 아이템을 지정해 주세요.', 'INVALID_INPUT');

  const key = text(body.idempotency_key);
  const id = /^[\w-]{8,80}$/.test(key) ? key : randomUUID();
  const reward = { id, title: grant.title, shop_points: grant.shop_points, chung_coins: grant.chung_coins, item_id: grant.item_id, item_qty: grant.item_qty };
  await getDb().runTransaction(async tx => {
    const [existing, targetSnap] = await tx.getAll(refs.grant(id), all ? refs.live() : refs.player(target));
    if (existing.exists) fail('동일한 요청으로 이미 지급된 보상입니다.', 'ALREADY_GRANTED', 409);
    if (all) {
      const live = targetSnap.data() || {};
      tx.set(refs.live(), { grants: [...(live.grants || []), reward].slice(-KEEP_GRANTS) }, { merge: true });
    } else {
      if (!targetSnap.exists) fail('대상 계정을 찾을 수 없습니다.', 'PLAYER_NOT_FOUND', 404);
      tx.update(refs.player(target), { pending_rewards: [...(targetSnap.data().pending_rewards || []), reward] });
    }
    tx.create(refs.grant(id), grant);
  });
  count(2, 2);
  await getLive({ fresh: true });
  await audit(actor, 'reward_grant', grant.target_type, target || 'all', reward, grant.reason);
  return { ok: true, message: '보상 지급이 등록되었습니다. 플레이어가 접속하면 수령할 수 있습니다.' };
}

async function noticesList() {
  const { notices } = await getLive({ fresh: true });
  return { notices: [...notices].sort((a, b) => b.created_at - a.created_at).map(n => ({ ...n, starts_at: iso(n.starts_at), ends_at: iso(n.ends_at) })) };
}

async function noticeSave(body, actor) {
  const time = v => { const t = Date.parse(v || ''); return Number.isFinite(t) ? t : null; };
  const now = Date.now();
  const notice = {
    id: randomUUID(), title: text(body.title).slice(0, 80), content: text(body.content).slice(0, 2000), is_active: body.is_active !== false,
    starts_at: time(body.starts_at) ?? now, ends_at: time(body.ends_at), created_at: now,
  };
  if (!notice.title || !notice.content) fail('제목과 내용을 입력해 주세요.', 'INVALID_INPUT');
  await updateLive(live => { live.notices = [...live.notices, notice].slice(-KEEP_NOTICES); });
  await audit(actor, 'notice_create', 'notice', notice.id, { title: notice.title }, '공지 등록');
  return { ok: true };
}

async function noticeDelete(body, actor) {
  const id = text(body.id);
  await updateLive(live => { live.notices = live.notices.filter(n => n.id !== id); });
  await audit(actor, 'notice_delete', 'notice', id, null, '공지 삭제');
  return { ok: true };
}

async function settingsUpdate(body, actor) {
  const settings = await updateLive(live => {
    const s = live.settings;
    const number = (key, lo, hi) => { if (body[key] !== undefined) s[key] = whole(body[key], lo, hi, s[key]); };
    number('max_accounts', 1, ACCOUNT_CAP);
    number('device_account_limit', 1, 50);
    number('usage_warn_pct', 10, 95);
    number('usage_block_signup_pct', 20, 98);
    number('usage_block_session_pct', 30, 99);
    if (typeof body.signup_enabled === 'boolean') s.signup_enabled = body.signup_enabled;
    if (typeof body.maintenance_mode === 'boolean') s.maintenance_mode = body.maintenance_mode;
    if (text(body.maintenance_message)) s.maintenance_message = text(body.maintenance_message).slice(0, 300);
    return s;
  });
  await audit(actor, 'settings_update', 'settings', 'live', settings, '운영 설정 변경');
  return { ok: true, settings };
}

async function auditLogs(body) {
  const snap = await refs.audit().orderBy('created_at', 'desc').limit(whole(body.limit, 10, 100, 50)).get();
  count(Math.max(1, snap.size));
  return { logs: snap.docs.map(d => ({ ...d.data(), created_at: iso(d.data().created_at) })) };
}

async function finalizeDeletions(_body, actor) {
  const removed = await finalizeDueDeletions();
  await audit(actor, 'finalize_deletions', 'system', 'batch', { deleted_count: removed.length }, '유예 만료 계정 삭제 확정');
  return { ok: true, deleted_count: removed.length };
}

const PUBLIC = { status, bootstrap, login };
const PRIVATE = {
  logout, dashboard, players, 'player-action': playerAction, devices, 'device-action': deviceAction,
  rankings: body => readRankings({ scope: body.scope, category: body.category, force: body.force_refresh === true }),
  'rewards-list': rewardsList, 'grant-reward': grantReward, 'notices-list': noticesList, 'notice-save': noticeSave, 'notice-delete': noticeDelete,
  'settings-update': settingsUpdate, 'audit-logs': auditLogs, 'finalize-deletions': finalizeDeletions,
};

export async function handleAdmin(body, context) {
  const action = typeof body.action === 'string' ? body.action : '';
  if (Object.hasOwn(PUBLIC, action)) return PUBLIC[action](body, context);
  if (!Object.hasOwn(PRIVATE, action)) return fail('지원하지 않는 관리자 요청입니다.', 'UNKNOWN_ACTION');
  return PRIVATE[action](body, await requireAdmin(context.token));
}
