// 랭킹. 전체 학생을 매번 다시 읽지 않고, 지난 집계 뒤에 기록이 바뀐 학생만 읽어 색인 문서 하나에 합친다.
// 색인에는 계정마다 몇 글자씩만 담아 압축하므로 3,000명까지 문서 하나(최대 1MB)에 들어간다.
import { gunzipSync, gzipSync } from 'node:zlib';
import { count, getDb, iso, refs } from './store.js';
import { fail } from './errors.js';
import { weekStart } from './rules.js';

const REFRESH_MS = 5 * 60_000;
const OVERLAP_MS = 2 * 60_000;     // 집계와 동시에 저장된 기록을 놓치지 않도록 조금 겹쳐 읽는다
const PAGE = 500;
const KEEP_WEEKS = 5;              // 이번 주 + 지난 4주
const TOP = 100;

const ALL = { level: 'level', combat_power: 'power', kills: 'kills', exploration: 'explore' };
const WEEKLY = { xp_gained: 'xp', power_gained: 'power', kills_gained: 'kills', explore_gained: 'explore' };

let cache = null;

const decode = data => (data?.packed ? JSON.parse(gunzipSync(data.packed).toString('utf8')) : {});

function weekRow(w) {
  return { xp: w.xp, power: Math.max(0, w.peak_power - w.base_power), kills: w.kills, explore: w.explore, at: w.at };
}

function merge(users, player) {
  const c = player.character;
  const old = users[player.username];
  const weeks = old && (old.reset_at || 0) === (player.reset_at || 0) ? { ...old.weeks } : {};
  if (c) for (const w of [player.weekly_prev, player.weekly]) if (w) weeks[w.week] = weekRow(w);
  users[player.username] = {
    status: player.status, created_at: player.created_at, reset_at: player.reset_at || 0, weeks,
    character: c && {
      id: c.id, nickname: c.nickname, affiliation: c.affiliation, combat_department: c.combat_department,
      level: c.level, xp: c.total_xp, power: c.combat_power, kills: c.kills, explore: c.exploration_rate, at: c.achieved,
    },
  };
}

function dropOldWeeks(users, now) {
  const oldest = weekStart(now - (KEEP_WEEKS - 1) * 7 * 86400_000);
  for (const u of Object.values(users)) for (const week of Object.keys(u.weeks)) if (week < oldest) delete u.weeks[week];
}

/** 색인을 돌려준다. 5분이 지났거나 force 면 먼저 바뀐 학생을 반영한다. remove 는 삭제가 확정된 계정. */
export async function getIndex({ force = false, remove = [] } = {}) {
  const now = Date.now();
  if (!force && cache && now - cache.refreshed_at < REFRESH_MS) return cache;
  const ref = refs.ranking();
  cache = await getDb().runTransaction(async tx => {
    const data = (await tx.get(ref)).data();
    count(1);
    const users = decode(data);
    if (!force && data && now - data.refreshed_at < REFRESH_MS) return { refreshed_at: data.refreshed_at, users };
    const changed = await tx.get(refs.players().where('rank_dirty_at', '>', data?.cursor || 0).orderBy('rank_dirty_at').limit(PAGE));
    count(Math.max(1, changed.size));
    for (const doc of changed.docs) merge(users, doc.data());
    for (const username of remove) delete users[username];
    dropOldWeeks(users, now);
    const cursor = changed.size === PAGE ? changed.docs[PAGE - 1].data().rank_dirty_at : now - OVERLAP_MS;
    tx.set(ref, { refreshed_at: now, cursor, packed: gzipSync(JSON.stringify(users)) });
    count(0, 1);
    return { refreshed_at: now, users };
  });
  return cache;
}

export function clearRankingCache() { cache = null; }

/** 점수가 같으면 같은 순위, 표시 순서는 먼저 이룬 사람이 앞. */
function board(users, scope, category, week) {
  const key = scope === 'weekly' ? WEEKLY[category] : ALL[category];
  const rows = [];
  for (const [username, u] of Object.entries(users)) {
    const c = u.character;
    if (!c || u.status !== 'active') continue;
    const source = scope === 'weekly' ? u.weeks[week] : c;
    if (!source || (scope === 'weekly' && !(source[key] > 0))) continue;
    rows.push({ username, c, score: source[key], tie: key === 'level' ? c.xp : 0, at: source.at[key] });
  }
  rows.sort((a, b) => b.score - a.score || b.tie - a.tie || a.at - b.at);
  rows.forEach((r, i) => {
    const prev = rows[i - 1];
    r.rank = prev && prev.score === r.score && prev.tie === r.tie ? prev.rank : i + 1;
  });
  return rows;
}

const publicRow = (r, i) => ({
  rank: r.rank, display_order: i + 1, character_id: r.c.id, nickname: r.c.nickname, affiliation: r.c.affiliation,
  combat_department: r.c.combat_department, level: r.c.level, score: r.score, achieved_at: iso(r.at),
});

export async function readRankings({ scope = 'all', category = 'level', week = null, username = null, force = false }) {
  const categories = scope === 'weekly' ? WEEKLY : scope === 'all' ? ALL : null;
  if (!categories || !Object.hasOwn(categories, String(category))) fail('알 수 없는 랭킹입니다.', 'INVALID_CATEGORY');
  const index = await getIndex({ force });
  const current = weekStart();
  const target = /^\d{4}-\d{2}-\d{2}$/.test(week || '') ? week : current;
  const rows = board(index.users, scope, category, target);
  const mine = username ? rows.findIndex(r => r.username === username) : -1;
  const weeks = new Set([current]);
  for (const u of Object.values(index.users)) for (const w of Object.keys(u.weeks)) weeks.add(w);
  return {
    scope, category, week_start: scope === 'weekly' ? target : null, current_week_start: current,
    available_weeks: [...weeks].sort().reverse(),
    refreshed_at: iso(index.refreshed_at), data_as_of: iso(index.refreshed_at),
    entries: rows.slice(0, TOP).map(publicRow),
    me: mine >= 0 ? publicRow(rows[mine], mine) : null,
  };
}

export async function characterIdToUser(id) {
  if (typeof id !== 'string' || id.length !== 36) return null;
  const { users } = await getIndex();
  return Object.keys(users).find(name => users[name].character?.id === id) || null;
}

export async function ranksOf(username) {
  const { users } = await getIndex();
  const ranks = {};
  for (const category of Object.keys(ALL)) {
    const row = board(users, 'all', category).find(r => r.username === username);
    if (row && row.rank <= TOP) ranks[category] = row.rank;
  }
  return ranks;
}
