// 온라인 플레이. 학생 한 명의 기록(캐릭터·접속·주간 기록)은 players/{아이디} 문서 하나에 모여 있어서
// 게임 동작 한 번이 "읽기 1 + 쓰기 1"로 끝난다. 전투 시작은 서명된 표만 발급하므로 저장소를 쓰지 않는다.
import { randomUUID } from 'node:crypto';
import { count, getDb, getLive, getUsage, iso, logAnomaly, refs } from './store.js';
import { randomHex, sha256, sign, unsign } from './security.js';
import { fail } from './errors.js';
import * as rules from './rules.js';
import { ADJECTIVES, NOUNS } from './nicknames.js';
import { planDeviceLink, readAccessToken, signupBlocker, validDeviceId } from './accounts.js';
import { dailyCleanup } from './cleanup.js';
import { characterIdToUser, ranksOf, readRankings } from './ranking.js';

const IDLE_MS = 16 * 60_000;
const TICKET_MS = 2 * 60 * 60_000;
const MIN_FIGHT_MS = { boss: 5000, normal: 300 };
const CLOCK_SLACK_MS = 60;           // 서버 함수가 서로 다른 기계에서 돌 때의 시계 차이
const MAX_BATCH = 12;
const MAX_KILLS_PER_MINUTE = 120;   // 광역 기술로 여럿을 한꺼번에 잡는 것까지 넉넉히 허용
const BOSS_GAP_MS = 20_000;
const REMEMBERED_TICKETS = 200;
const REMEMBERED_CLAIMS = 200;

// ── 주간 기록 ─────────────────────────────────────────────

const newWeek = (week, power, now) => ({
  week, xp: 0, base_power: power, peak_power: power, kills: 0, explore: 0, at: { xp: now, power: now, kills: now, explore: now },
});

function rollWeek(player, powerBefore, now) {
  const week = rules.weekStart(now);
  if (player.weekly?.week === week) return;
  if (player.weekly) player.weekly_prev = player.weekly;
  player.weekly = newWeek(week, powerBefore, now);
}

// ── 문서 ↔ 화면 ───────────────────────────────────────────

/** 화면에 보내는 캐릭터. 이름과 모양은 예전 서버와 같아서 게임 코드를 그대로 쓴다. */
export function publicCharacter(player, state = JSON.parse(player.state_json)) {
  const { achieved: _achieved, created_at, updated_at, equipped, ...rest } = player.character;
  return {
    ...rest,
    equipped_weapon: equipped.weapon, equipped_weapon_level: equipped.weapon_level,
    equipped_armor: equipped.armor, equipped_armor_level: equipped.armor_level,
    equipped_helmet: equipped.helmet, equipped_helmet_level: equipped.helmet_level,
    game_state: state, created_at: iso(created_at), updated_at: iso(updated_at),
  };
}

const publicDraft = d => d && ({
  affiliation: d.affiliation, combat_department: d.combat_department, nickname: d.nickname,
  rerolls_used: d.rerolls_used, rerolls_remaining: rules.MAX_REROLLS - d.rerolls_used,
});

function freshCharacter(player, { id, nickname, affiliation, combat_department, save_version }, now) {
  const state = rules.initialState(combat_department, affiliation, nickname);
  const power = rules.combatPower(state, 1, combat_department);
  player.character = {
    id, nickname, affiliation, combat_department, level: 1, total_xp: 0, combat_power: power, kills: 0, boss_kills: 0,
    exploration_count: 0, exploration_rate: 0, shop_points: 0, chung_coins: 0, equipped: rules.equippedSummary(state),
    save_version, achieved: { level: now, power: now, kills: now, explore: now }, created_at: now, updated_at: now,
  };
  player.state_json = JSON.stringify(state);
  player.weekly = newWeek(rules.weekStart(now), power, now);
  player.weekly_prev = null;
  player.rank_dirty_at = now;
}

/** 바뀐 state 를 기준으로 레벨·전투력·순위 기록을 다시 계산해 player 에 반영한다. */
function syncCharacter(player, state, { xp = 0, kills = 0, bossKills = 0 }, now) {
  const c = player.character;
  const before = { xp: c.total_xp, level: c.level, power: c.combat_power, kills: c.kills, count: c.exploration_count };
  rollWeek(player, before.power, now);

  c.total_xp += xp;
  c.level = rules.levelForXp(c.total_xp);
  c.kills += kills;
  c.boss_kills += bossKills;
  const explored = rules.exploration(state);
  c.exploration_count = explored.count;
  c.exploration_rate = explored.rate;
  c.combat_power = rules.combatPower(state, c.level, c.combat_department);
  c.shop_points = rules.countItem(state, 'shopPoint');
  c.chung_coins = rules.countItem(state, 'chungCoin');
  c.equipped = rules.equippedSummary(state);
  c.save_version += 1;
  c.updated_at = now;

  const w = player.weekly;
  const gain = (key, amount) => { if (amount > 0) { w[key] += amount; w.at[key] = now; } };
  gain('xp', xp);
  gain('kills', kills);
  gain('explore', explored.count - before.count);
  if (c.combat_power > w.peak_power) { w.peak_power = c.combat_power; w.at.power = now; }

  if (c.total_xp > before.xp) c.achieved.level = now;
  if (c.combat_power > before.power) c.achieved.power = now;
  if (c.kills > before.kills) c.achieved.kills = now;
  if (explored.count > before.count) c.achieved.explore = now;
  // 순위가 달라질 수 있을 때만 표시한다. 걸어 다니기만 한 저장은 랭킹 집계가 다시 읽지 않는다.
  if (c.total_xp !== before.xp || c.combat_power !== before.power || c.kills !== before.kills || explored.count !== before.count) {
    player.rank_dirty_at = now;
  }

  state.stats.kills = c.kills;
  state.nickname = c.nickname;
  state.affiliation = c.affiliation;
  state.department = c.combat_department;
  player.state_json = JSON.stringify(state);
}

const changedFields = p => ({
  character: p.character, state_json: p.state_json, weekly: p.weekly, weekly_prev: p.weekly_prev, session: p.session,
  claimed: p.claimed || [], pending_rewards: p.pending_rewards || [], rank_dirty_at: p.rank_dirty_at,
  last_active_at: p.last_active_at,
});

// ── 접속 확인 ─────────────────────────────────────────────

const sessionKey = token => sha256(`session:${token}`).slice(0, 32);

function assertStatus(player) {
  if (!player) fail('계정 정보를 찾을 수 없습니다.', 'UNAUTHORIZED', 401);
  if (player.status === 'banned') fail(`이용이 제한된 계정입니다: ${player.ban_reason || '운영 정책 위반'}`, 'ACCOUNT_BANNED', 403);
  if (player.status === 'pending_delete') fail('삭제 유예 중인 계정입니다. 로그인 화면에서 삭제를 취소할 수 있습니다.', 'ACCOUNT_PENDING_DELETE', 403);
}

async function assertOpen() {
  const { settings } = await getLive();
  if (settings.maintenance_mode) fail(settings.maintenance_message, 'MAINTENANCE_MODE', 503);
}

/**
 * 접속 중인 학생의 기록을 한 번 읽고, action 이 고친 내용을 한 번에 저장한다.
 * action 은 { player, state, combat, now } 를 받아 { reply, xp, kills, bossKills, write } 를 돌려준다.
 */
async function play(username, sessionToken, action) {
  await assertOpen();
  const ref = refs.player(username);
  const outcome = await getDb().runTransaction(async tx => {
    const now = Date.now();
    const player = (await tx.get(ref)).data();
    assertStatus(player);
    const s = player.session;
    if (!s || !sessionToken || s.key !== sessionKey(sessionToken)) {
      fail('다른 기기에서 로그인했거나 세션이 만료되어 현재 접속이 종료되었습니다.', 'SESSION_SUPERSEDED', 409);
    }
    if (now - s.heartbeat_at > IDLE_MS) fail('15분 이상 조작이 없어 안전하게 접속이 종료되었습니다.', 'SESSION_IDLE_TIMEOUT', 409);
    if (!player.character) fail('캐릭터를 먼저 만들어 주세요.', 'CHARACTER_NOT_FOUND', 404);

    const state = JSON.parse(player.state_json);
    const result = action({ player, state, combat: player.character.combat_department, now });
    const wrote = result.write !== false;
    if (wrote) {
      s.heartbeat_at = now;
      player.last_active_at = now;
      rules.deliverPending(state);
      syncCharacter(player, state, result, now);
      tx.update(ref, changedFields(player));
    }
    return { reply: result.reply?.(player, state) ?? {}, anomalies: result.anomalies || [], character: publicCharacter(player, state), wrote };
  }).catch(translateRule);
  count(1, outcome.wrote ? 1 : 0);
  for (const a of outcome.anomalies) await logAnomaly(...a);
  return outcome;
}

const RULE_MESSAGES = {
  INSUFFICIENT_SHOP_POINTS: '상점 포인트가 부족합니다.', INSUFFICIENT_COINS: '충공 코인이 부족합니다.', INVENTORY_FULL: '가방에 빈 칸이 필요합니다.',
  ALREADY_OWNED: '이미 보유 중인 장비입니다.', CANNOT_SELL_EQUIPPED: '착용 중인 장비는 판매할 수 없습니다.', ITEM_NOT_IN_SHOP: '상점에서 팔지 않는 장비입니다.',
  GEAR_NOT_FOUND: '가방에서 장비를 찾지 못했습니다.', NOT_GEAR: '장비가 아닙니다.', NO_EQUIPPED_GEAR: '착용한 장비가 없습니다.',
  ALREADY_MAX_LEVEL: '이미 최고 단계까지 강화한 장비입니다.', ITEM_NOT_OWNED: '가지고 있지 않은 아이템입니다.', HOMEROOM_REQUIRED: '먼저 담임선생님과 조회를 마쳐 주세요.',
};
function translateRule(err) {
  if (err instanceof rules.RuleError) fail(RULE_MESSAGES[err.message] || '처리할 수 없는 요청입니다.', err.message);
  throw err;
}

// ── 접속 시작·끝, 캐릭터 만들기 ─────────────────────────────

const unclaimed = (player, grants) => [
  ...(player.pending_rewards || []), ...grants.filter(g => !(player.claimed || []).includes(g.id)),
];

async function startSession({ device_id }, { claims, ip }) {
  await assertOpen();
  if ((await getUsage()).session_blocked) {
    fail('오늘의 무료 서버 사용량을 거의 다 써서 신규 접속이 일시 제한되었습니다. 로그인 없이 혼자 하기는 계속할 수 있습니다.', 'USAGE_LIMIT', 503);
  }
  if (!validDeviceId(device_id)) fail('기기 식별 정보가 올바르지 않습니다. 새로고침 후 다시 시도해 주세요.', 'INVALID_DEVICE');
  const { settings, grants } = await getLive();
  const token = randomHex(24);
  const now = Date.now();
  const { player, plan } = await getDb().runTransaction(async tx => {
    const [playerSnap, deviceSnap] = await tx.getAll(refs.player(claims.u), refs.device(device_id));
    const p = playerSnap.data();
    assertStatus(p);
    if ((p.auth_version || 1) !== claims.v) fail('로그인이 만료되었습니다. 다시 로그인해 주세요.', 'UNAUTHORIZED', 401);
    const link = planDeviceLink(deviceSnap.data(), claims.u, ip, settings, now);
    if (!link.allowed) return { player: p, plan: link };
    p.session = { key: sessionKey(token), device_id, started_at: now, heartbeat_at: now, used: [], used_floor: 0, kills: [], boss_at: 0 };
    if (link.write) tx.set(refs.device(device_id), link.write);
    tx.update(refs.player(claims.u), { session: p.session, last_login_at: now, last_active_at: now });
    return { player: p, plan: link };
  });
  count(2, plan.allowed ? 1 + (plan.write ? 1 : 0) : 0);
  if (!plan.allowed) {
    await logAnomaly('device_limit_exceeded', 'warn', { user_id: claims.u, device_id, ip_hash: ip, details: { used: plan.used, limit: plan.limit } });
    fail(`이 기기에서 연결 가능한 최대 계정 수(${plan.limit}개)를 초과했습니다.`, 'DEVICE_LIMIT_EXCEEDED', 403);
  }
  await dailyCleanup().catch(err => console.error('[cleanup]', err?.message));
  return {
    session_token: token,
    account: { username: player.username, status: 'active' },
    character: player.character ? publicCharacter(player) : null,
    draft: publicDraft(player.draft),
    unclaimed_rewards: player.character ? unclaimed(player, grants).length : 0,
  };
}

async function endSession({ session_token }, { claims }) {
  const ref = refs.player(claims.u);
  const wrote = await getDb().runTransaction(async tx => {
    const player = (await tx.get(ref)).data();
    if (!player?.session || player.session.key !== sessionKey(session_token)) return false;
    tx.update(ref, { session: null });
    return true;
  });
  count(1, wrote ? 1 : 0);
  return { ended: true };
}

const pick = list => list[Math.floor(Math.random() * list.length)];
function nicknameCandidates() {
  const plain = Array.from({ length: 6 }, () => pick(ADJECTIVES) + pick(NOUNS));
  const numbered = Array.from({ length: 4 }, () => pick(ADJECTIVES) + pick(NOUNS) + (10 + Math.floor(Math.random() * 90)));
  return [...new Set([...plain, ...numbered, `충공${randomHex(4)}`])];
}

/** 아직 아무도 안 쓰는 닉네임을 골라 예약한다(닉네임 = 문서 이름이라 겹칠 수 없다). */
async function reserveNickname(tx, username) {
  const candidates = nicknameCandidates();
  const snaps = await tx.getAll(...candidates.map(n => refs.nickname(n)));
  count(snaps.length);
  const free = snaps.findIndex(s => !s.exists);
  return { nickname: candidates[free], write: () => tx.create(refs.nickname(candidates[free]), { username, created_at: Date.now() }) };
}

async function editDraft(claims, change) {
  const ref = refs.player(claims.u);
  const draft = await getDb().runTransaction(async tx => {
    const player = (await tx.get(ref)).data();
    assertStatus(player);
    if (player.character) fail('이미 캐릭터가 있습니다.', 'CHARACTER_ALREADY_EXISTS', 409);
    const next = await change(tx, player.draft);
    tx.update(ref, { draft: next });
    return next;
  });
  count(1, 2);
  return publicDraft(draft);
}

function prepareDraft({ affiliation, combat_department }, { claims }) {
  if (!rules.AFFILIATIONS.includes(affiliation)) fail('올바르지 않은 소속입니다.', 'INVALID_AFFILIATION');
  const combat = affiliation === 'independent' ? combat_department : affiliation;
  if (!rules.DEPARTMENTS.includes(combat)) fail('올바르지 않은 전투 계열입니다.', 'INVALID_COMBAT_DEPARTMENT');
  return editDraft(claims, async (tx, draft) => {
    if (draft) return { ...draft, affiliation, combat_department: combat };
    const reserved = await reserveNickname(tx, claims.u);
    reserved.write();
    return { affiliation, combat_department: combat, nickname: reserved.nickname, rerolls_used: 0 };
  });
}

function rerollNickname(_params, { claims }) {
  return editDraft(claims, async (tx, draft) => {
    if (!draft) fail('학과를 먼저 골라 주세요.', 'DRAFT_NOT_FOUND', 404);
    if (draft.rerolls_used >= rules.MAX_REROLLS) fail('남은 닉네임 재추첨 횟수가 없습니다.', 'NO_REROLLS_REMAINING');
    const reserved = await reserveNickname(tx, claims.u);
    reserved.write();
    tx.delete(refs.nickname(draft.nickname));
    return { ...draft, nickname: reserved.nickname, rerolls_used: draft.rerolls_used + 1 };
  });
}

async function confirmCharacter(_params, { claims }) {
  const ref = refs.player(claims.u);
  const player = await getDb().runTransaction(async tx => {
    const p = (await tx.get(ref)).data();
    assertStatus(p);
    if (p.character) fail('이미 캐릭터가 있습니다.', 'CHARACTER_ALREADY_EXISTS', 409);
    if (!p.draft) fail('학과를 먼저 골라 주세요.', 'DRAFT_NOT_FOUND', 404);
    freshCharacter(p, { id: randomUUID(), save_version: 1, ...p.draft }, Date.now());
    p.draft = null;
    tx.update(ref, { ...changedFields(p), draft: null });
    return p;
  });
  count(1, 1);
  return publicCharacter(player);
}

/** 계정·닉네임·학과는 두고 성장 기록만 처음으로 되돌린다. */
export async function resetCharacter(username, { endSession: disconnect = false } = {}) {
  const ref = refs.player(username);
  const player = await getDb().runTransaction(async tx => {
    const p = (await tx.get(ref)).data();
    if (!p?.character) fail('캐릭터가 아직 생성되지 않았습니다.', 'CHARACTER_NOT_FOUND', 404);
    const now = Date.now();
    freshCharacter(p, { ...p.character, save_version: p.character.save_version + 1 }, now);
    p.reset_at = now;   // 랭킹 색인이 예전 주간 기록을 버리는 기준
    if (disconnect) p.session = null;
    if (p.session) Object.assign(p.session, { used: [], used_floor: now, kills: [] });   // 초기화 전 전투로 보상을 받을 수 없게
    tx.update(ref, { ...changedFields(p), reset_at: now });
    return p;
  });
  count(1, 1);
  return publicCharacter(player);
}

/** 관리자가 학과를 바꾼다. 화면에 남은 예전 정보와 어긋나지 않게 접속을 끊고 다시 들어오게 한다. */
export async function changeDepartment(username, affiliation, combatDepartment) {
  const ref = refs.player(username);
  await getDb().runTransaction(async tx => {
    const p = (await tx.get(ref)).data();
    if (!p?.character) fail('캐릭터가 아직 생성되지 않았습니다.', 'CHARACTER_NOT_FOUND', 404);
    Object.assign(p.character, { affiliation, combat_department: combatDepartment });
    p.session = null;
    const now = Date.now();
    syncCharacter(p, JSON.parse(p.state_json), {}, now);
    tx.update(ref, { ...changedFields(p), rank_dirty_at: now });
  });
  count(1, 1);
}

// ── 전투 ──────────────────────────────────────────────────

/** 저장소를 쓰지 않는다. 시작 시각을 서버가 서명해 주고, 끝날 때 그 시각으로 검사한다. */
function combatStart({ session_token, monster_kind, is_rift }, { claims }) {
  if (!rules.MONSTER_KINDS.includes(monster_kind)) fail('알 수 없는 몬스터입니다.', 'INVALID_MONSTER_KIND');
  if (!session_token) fail('접속 정보가 없습니다.', 'SESSION_SUPERSEDED', 409);
  return {
    ticket: sign('combat', {
      u: claims.u, s: sessionKey(session_token), k: monster_kind, r: is_rift === true ? 1 : 0, t: Date.now(), n: randomHex(5),
    }),
  };
}

function checkTicket(raw, { player, state, now }) {
  const s = player.session;
  const t = unsign('combat', raw);
  if (!t || t.u !== player.username || t.s !== s.key) return { error: 'COMBAT_SESSION_MISMATCH' };
  if (now - t.t > TICKET_MS || t.t < (s.used_floor || 0)) return { error: 'COMBAT_EXPIRED' };
  if (s.used.some(u => u.n === t.n)) return { error: 'COMBAT_ALREADY_PROCESSED' };
  if (t.r && !rules.riftUnlocked(state)) return { error: 'RIFT_NOT_UNLOCKED' };
  const min = t.k === 'boss' ? MIN_FIGHT_MS.boss : MIN_FIGHT_MS.normal;
  if (now - t.t + CLOCK_SLACK_MS < min) return { error: 'ABNORMAL_COMBAT_TIME', ticket: t, suspicious: true };
  s.kills = (s.kills || []).filter(at => now - at < 60_000);
  if (s.kills.length >= MAX_KILLS_PER_MINUTE) return { error: 'ABNORMAL_COMBAT_TIME', ticket: t, suspicious: true };
  if (t.k === 'boss' && now - (s.boss_at || 0) < BOSS_GAP_MS) return { error: 'ABNORMAL_COMBAT_TIME', ticket: t, suspicious: true };
  return { ticket: t };
}

/** 한 번 낸 표는 다시 쓸 수 없다. 오래된 번호를 잊을 때는 그 시각 이전의 표를 모두 무효로 한다. */
function burnTicket(session, ticket) {
  session.used.push({ n: ticket.n, t: ticket.t });
  while (session.used.length > REMEMBERED_TICKETS) {
    session.used_floor = Math.max(session.used_floor || 0, session.used.shift().t + 1);
  }
}

/** 처치 여러 건을 한 번에 정산한다. 함께 온 위치 저장도 같은 쓰기에 묶는다. */
async function combatComplete({ session_token, tickets, patch }, { claims }) {
  if (!Array.isArray(tickets) || !tickets.length || tickets.length > MAX_BATCH) fail('전투 정보가 올바르지 않습니다.', 'INVALID_COMBAT_BATCH');
  const out = await play(claims.u, session_token, ctx => {
    const { player, state, combat, now } = ctx;
    const totals = { xp: 0, kills: 0, bossKills: 0 };
    const suspicious = [];
    const rewards = [];
    const levelBefore = player.character.level;
    const results = tickets.map(raw => {
      const { ticket, error, suspicious: odd } = checkTicket(raw, ctx);
      if (error) {
        if (odd) {
          suspicious.push({ kind: ticket.k, elapsed_ms: now - ticket.t, reason: error });
          burnTicket(player.session, ticket);
        }
        return { ok: false, code: error };
      }
      burnTicket(player.session, ticket);
      player.session.kills.push(now);
      if (ticket.k === 'boss') player.session.boss_at = now;
      const reward = rules.applyKill(state, { kind: ticket.k, rift: !!ticket.r }, combat);
      totals.xp += reward.xp;
      totals.kills++;
      if (ticket.k === 'boss') totals.bossKills++;
      rewards.push(reward);
      return { ok: true, kind: ticket.k };
    });
    if (rewards.length) totals.xp += rules.applyProgress(state, patch) * 15;
    const reward = rewards.reduce((sum, r) => ({
      xp: sum.xp + r.xp, shop_points: sum.shop_points + r.shop_points, chung_coins: sum.chung_coins + r.chung_coins, items: [...sum.items, ...r.items],
    }), { xp: 0, shop_points: 0, chung_coins: 0, items: [] });
    return {
      ...totals,
      write: rewards.length > 0 || suspicious.length > 0,
      anomalies: suspicious.length ? [['abnormal_combat', 'high', { user_id: claims.u, device_id: player.session.device_id, details: { count: suspicious.length, first: suspicious[0] } }]] : [],
      reply: p => ({ results, reward: { ...reward, leveled_up: p.character.level > levelBefore, new_level: p.character.level } }),
    };
  });
  return { ...out.reply, character: out.character };
}

// ── 그 밖의 동작 ───────────────────────────────────────────

async function saveProgress({ session_token, expected_version, patch }, { claims }) {
  const out = await play(claims.u, session_token, ({ player, state }) => {
    if (Number.isInteger(expected_version) && expected_version < player.character.save_version) {
      fail('다른 기기에서 더 최신 저장 데이터가 발견되었습니다. 다시 접속해 최신 데이터를 불러오세요.', 'SAVE_VERSION_CONFLICT', 409);
    }
    const added = rules.applyProgress(state, patch);
    return { xp: added * 15, reply: () => ({ added_scenes: added }) };
  });
  const c = out.character;
  return {
    saved: true, save_version: c.save_version, saved_at: c.updated_at, level: c.level, total_xp: c.total_xp,
    combat_power: c.combat_power, exploration_rate: c.exploration_rate, ...out.reply,
  };
}

const withCharacter = run => async (params, { claims }) => {
  const out = await play(claims.u, params.session_token, ctx => run(params, ctx));
  return { ...out.reply, character: out.character };
};
/** 이미 끝낸 일이면 저장하지 않고 현재 캐릭터만 돌려준다. */
const once = (result, reply = r => r) => (result === null
  ? { write: false, reply: () => ({ already_done: true }) }
  : { xp: reply(result).xp, reply: () => ({ already_done: false, ...reply(result) }) });

const buy = withCharacter(({ kind, item_id, count: n }, { state }) => {
  const price = rules.shopBuy(state, kind, item_id, n);
  return { reply: () => ({ success: true, price }) };
});
const sell = withCharacter(({ gear_uid }, { state }) => {
  const price = rules.shopSell(state, gear_uid);
  return { reply: () => ({ success: true, price }) };
});
const equip = withCharacter(({ gear_uid }, { state }) => {
  rules.toggleEquip(state, gear_uid);
  return { reply: () => ({ success: true }) };
});
const consume = withCharacter(({ item_id }, { state }) => {
  const healed = rules.useConsumable(state, item_id);
  return { reply: () => ({ success: true, healed }) };
});
const enhanceWorn = withCharacter(({ slot }, { state }) => {
  const result = rules.enhance(state, slot);
  return { reply: () => result };
});
const homeroom = withCharacter((_params, { state }) => once(rules.completeHomeroom(state), xp => ({ xp })));
const tour = withCharacter(({ place_id }, { state, combat }) => once(rules.completeTour(state, place_id, combat)));
const activity = withCharacter(({ kind, key, skill }, { state, combat }) => once(rules.recordActivity(state, kind, key, skill, combat), xp => ({ xp })));

async function claimRewards({ session_token }, { claims }) {
  const { grants } = await getLive();
  const out = await play(claims.u, session_token, ({ player, state }) => {
    const claimed = [];
    for (const g of unclaimed(player, grants)) {
      const trial = structuredClone(state);
      const fits = (!g.shop_points || rules.addItem(trial, 'shopPoint', g.shop_points))
        && (!g.chung_coins || rules.addItem(trial, 'chungCoin', g.chung_coins))
        && (!g.item_id || rules.addItem(trial, g.item_id, g.item_qty));
      if (!fits) continue;   // 가방이 가득 차면 버리지 않고 다음 접속 때 다시 준다
      Object.assign(state, trial);
      player.pending_rewards = (player.pending_rewards || []).filter(p => p.id !== g.id);
      player.claimed = [...(player.claimed || []), g.id].slice(-REMEMBERED_CLAIMS);
      claimed.push({ id: g.id, title: g.title, shop_points: g.shop_points, chung_coins: g.chung_coins, item_id: g.item_id, item_qty: g.item_qty });
    }
    return { write: claimed.length > 0, reply: () => ({ claimed }) };
  });
  return { ...out.reply, character: out.character };
}

async function serviceStatus() {
  const now = Date.now();
  const { settings, notices } = await getLive();
  return {
    maintenance_mode: settings.maintenance_mode,
    maintenance_message: settings.maintenance_message,
    signup_open: !(await signupBlocker()),
    notices: notices.filter(n => n.is_active && n.starts_at <= now && (!n.ends_at || n.ends_at > now))
      .sort((a, b) => b.starts_at - a.starts_at)
      .map(n => ({ id: n.id, title: n.title, content: n.content, starts_at: iso(n.starts_at), ends_at: iso(n.ends_at) })),
  };
}

const rankings = ({ scope, category, week_start }, { claims }) => readRankings({ scope, category, week: week_start, username: claims.u });

async function publicProfile({ character_id }) {
  const username = await characterIdToUser(character_id);
  const player = username ? (await refs.player(username).get()).data() : null;
  if (username) count(1);
  if (!player?.character || player.status !== 'active') fail('플레이어 정보를 찾을 수 없습니다.', 'CHARACTER_NOT_FOUND', 404);
  const c = player.character;
  const state = JSON.parse(player.state_json);
  return {
    character_id: c.id, nickname: c.nickname, affiliation: c.affiliation, combat_department: c.combat_department, level: c.level,
    combat_power: c.combat_power, kills: c.kills, boss_kills: c.boss_kills, exploration_rate: c.exploration_rate, equipped: c.equipped,
    proficiencies: state.proficiencies, tours_completed: rules.tourCount(state), ranks: await ranksOf(username),
  };
}

const PUBLIC = { service_status: serviceStatus };
const PRIVATE = {
  prepare_character_draft: prepareDraft, reroll_nickname: rerollNickname, confirm_character: confirmCharacter,
  start_game_session: startSession, end_game_session: endSession, save_progress: saveProgress,
  combat_start: combatStart, combat_complete: combatComplete, shop_buy: buy, shop_sell: sell, equip_item: equip, use_item: consume,
  enhance_equipped: enhanceWorn, complete_homeroom: homeroom, complete_tour: tour, record_activity: activity, claim_rewards: claimRewards,
  get_rankings: rankings, get_public_character: publicProfile,
};

export async function handleGame(body, context) {
  const name = typeof body.action === 'string' ? body.action : '';
  const params = body.params && typeof body.params === 'object' ? body.params : {};
  if (Object.hasOwn(PUBLIC, name)) return PUBLIC[name](params, context);
  if (Object.hasOwn(PRIVATE, name)) return PRIVATE[name](params, { ...context, claims: readAccessToken(context.token) });
  return fail('지원하지 않는 요청입니다.', 'UNKNOWN_ACTION');
}
