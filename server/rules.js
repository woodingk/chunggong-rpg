// 게임 규칙(순수 계산). 저장소·시계·네트워크를 모르므로 Node 단위 테스트로 그대로 검증한다.
// 모든 함수는 넘겨받은 state 를 직접 고친다. 호출하는 쪽(server/game.js)이 복사본을 넘긴다.
import { ITEM_META } from './items.js';

export const DEPARTMENTS = ['architecture', 'machine', 'electric', 'civil'];
export const AFFILIATIONS = [...DEPARTMENTS, 'independent'];
export const TOUR_PLACES = ['electric', 'civil', 'machine', 'architecture', 'career', 'gym', 'jangseong', 'cafeteria'];
export const SCENES = [
  'campus', 'main', 'main-2', 'main-3', 'architecture', 'machine', 'machine-2',
  'electric', 'civil', 'civil-2', 'gym', 'jangseong', 'cafeteria', 'career', 'dreamhall', 'rift',
];
export const MONSTER_KINDS = [
  'golem', 'brush', 'mud', 'drone', 'firefly', 'android', 'servo', 'cogger', 'hurdle', 'whistle', 'sandbag', 'tray', 'boss',
];
export const INVENTORY_SLOTS = 60;
export const MAX_REROLLS = 5;

const MONSTER_DEPARTMENT = {
  golem: 'architecture', brush: 'architecture', mud: 'civil', drone: 'civil',
  firefly: 'electric', android: 'electric', servo: 'machine', cogger: 'machine',
};
const HERO_ARMOR = { architecture: 'draftMantle', machine: 'servoVest', electric: 'arcJacket', civil: 'strataCoat' };
const COMMON_GEAR = { weapon: 'boxingGlove', armor: 'gymShirt', helmet: 'capHat' };
const RARE_GEAR = { weapon: 'badmintonRacket', armor: 'workJacket', helmet: 'safetyHelmet' };
const HERO_POOL = [
  ...DEPARTMENTS.map(d => `${d}-hero-weapon`), ...Object.values(HERO_ARMOR), ...DEPARTMENTS.map(d => `${d}-hero-helmet`),
];
const LEGEND_POOL = ['weapon', 'armor', 'helmet'].flatMap(slot => DEPARTMENTS.map(d => `${d}-${slot}`));

export const SLOT_FIELD = { weapon: 'equipment', armor: 'armor', helmet: 'helmet' };
export const MAX_LEVEL = { weapon: 7, armor: 5, helmet: 5 };
const WEAPON_MULT = [1.0, 1.05, 1.10, 1.18, 1.28, 1.40, 1.55, 1.75];
const DEFENSE_MULT = [1.0, 1.06, 1.13, 1.22, 1.34, 1.50];
const ENHANCE = {
  weapon: { chance: [1.0, 0.95, 0.85, 0.70, 0.50, 0.35, 0.20], cost: [1, 1, 2, 3, 4, 5, 6] },
  armor: { chance: [1.0, 0.90, 0.70, 0.50, 0.30], cost: [1, 1, 2, 3, 4] },
};
ENHANCE.helmet = ENHANCE.armor;

export class RuleError extends Error {
  constructor(code) { super(code); this.name = 'RuleError'; }
}

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const num = (v, fallback = 0) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : fallback);
const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** 한국 시각 월요일 0시 기준 주의 시작 날짜(YYYY-MM-DD). */
export function weekStart(now = Date.now()) {
  const kst = new Date(now + 9 * 3600_000);
  const sinceMonday = (kst.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate() - sinceMonday)).toISOString().slice(0, 10);
}

export const itemMeta = id => (typeof id === 'string' && has(ITEM_META, id) ? ITEM_META[id] : null);

export function initialState(combatDepartment, affiliation, nickname) {
  return {
    version: 8, slot: 0, day: 0, time: 490,
    department: combatDepartment, affiliation, nickname, scene: 'campus',
    player: { x: 514, y: 537, hp: 100, maxHp: 100, facing: { x: 0, y: -1 } },
    inventory: [], equipment: null, armor: null, helmet: null, gearSeq: 0, wornUid: {},
    growth: { xp: 0, granted: [], pending: [] },
    proficiencies: { combat: 0, sport: 0, life: 0, architecture: 0, machine: 0, electric: 0, civil: 0 },
    relations: {}, quests: { homeroom: false, tour: {} },
    stats: { kills: 0, kicks: 0, classes: 0, meals: 0, found: [] },
    story: { bossDefeated: false, ended: false },
    flags: {}, monsters: [], drops: [], npcs: [], balls: [],
  };
}

export function levelForXp(totalXp) {
  let level = 1;
  let rest = Math.max(0, num(totalXp));
  while (level < 999) {
    const need = 100 + (level - 1) * 50;
    if (rest < need) break;
    rest -= need;
    level++;
  }
  return level;
}

export const tourCount = state => Object.values(state.quests?.tour || {}).filter(v => v === true).length;

export function exploration(state) {
  const scenes = new Set((state.stats?.found || []).filter(s => s !== 'campus' && SCENES.includes(s))).size;
  const tours = TOUR_PLACES.filter(p => state.quests?.tour?.[p] === true).length;
  const total = SCENES.length - 1 + TOUR_PLACES.length;
  const count = scenes + tours;
  return { count, rate: Math.min(100, Math.round((count / total) * 10000) / 100) };
}

function wornEntry(state, slot) {
  const id = state[SLOT_FIELD[slot]];
  if (!id) return null;
  const uid = state.wornUid?.[slot];
  return (state.inventory || []).find(e => e.id === id && (!uid || e.uid === uid)) || null;
}

export function equippedSummary(state) {
  const out = {};
  for (const slot of Object.keys(SLOT_FIELD)) {
    out[slot] = state[SLOT_FIELD[slot]] || null;
    out[`${slot}_level`] = clamp(num(wornEntry(state, slot)?.level), 0, MAX_LEVEL[slot]);
  }
  return out;
}

export function combatPower(state, level, combatDepartment) {
  const worn = equippedSummary(state);
  let resonance = 0;
  for (const slot of Object.keys(SLOT_FIELD)) if (itemMeta(worn[slot])?.dept === combatDepartment) resonance++;
  const bonus = meta => (meta.dept === combatDepartment ? 1.05 : 1);
  let power = 9;
  let defense = 0;
  const weapon = itemMeta(worn.weapon);
  if (weapon) power += num(weapon.power) * WEAPON_MULT[worn.weapon_level] * bonus(weapon);
  for (const slot of ['armor', 'helmet']) {
    const meta = itemMeta(worn[slot]);
    if (meta) defense += num(meta.defense) * DEFENSE_MULT[worn[`${slot}_level`]] * bonus(meta);
  }
  const proficiency = num(state.proficiencies?.combat);
  return Math.round((power + proficiency / 12) * 10 + defense * 12 + resonance * 25 + level * 15 + (tourCount(state) >= 8 ? 50 : 0));
}

export function gainProficiency(state, skill, amount, combatDepartment) {
  state.proficiencies ??= {};
  const earned = amount * (combatDepartment === skill ? 1.2 : 1);
  state.proficiencies[skill] = Math.round((num(state.proficiencies[skill]) + earned) * 100) / 100;
}

export const countItem = (state, id) => (state.inventory || []).reduce((sum, e) => sum + (e.id === id ? num(e.quantity) : 0), 0);

/** 넣을 수 있으면 넣고 true, 자리가 없으면 아무것도 바꾸지 않고 false. */
export function addItem(state, id, quantity = 1) {
  const meta = itemMeta(id);
  if (!meta || !(quantity > 0)) return false;
  state.inventory ??= [];
  if (meta.type !== 'gear') {
    const stack = state.inventory.find(e => e.id === id);
    if (stack) { stack.quantity = num(stack.quantity) + quantity; return true; }
    if (state.inventory.length >= INVENTORY_SLOTS) return false;
    state.inventory.push({ id, quantity });
    return true;
  }
  if (state.inventory.length + quantity > INVENTORY_SLOTS) return false;
  for (let i = 0; i < quantity; i++) {
    state.gearSeq = num(state.gearSeq) + 1;
    state.inventory.push({ id, quantity: 1, uid: `g${state.gearSeq}` });
  }
  return true;
}

export function spendItem(state, id, cost) {
  if (!(cost > 0) || countItem(state, id) < cost) return false;
  let left = cost;
  state.inventory = state.inventory.filter(e => {
    if (e.id !== id || left <= 0) return true;
    const take = Math.min(left, num(e.quantity));
    left -= take;
    e.quantity = num(e.quantity) - take;
    return e.quantity > 0;
  });
  return true;
}

// ── 전투 보상 ──────────────────────────────────────────────

function sample(pool, n, rng) {
  const rest = [...pool];
  const out = [];
  while (out.length < n && rest.length) out.push(rest.splice(Math.floor(rng() * rest.length), 1)[0]);
  return out;
}

function gearFor(rarity, slot, department) {
  if (rarity === 'common') return COMMON_GEAR[slot];
  if (rarity === 'rare') return RARE_GEAR[slot];
  if (rarity === 'hero') return slot === 'armor' ? HERO_ARMOR[department] : `${department}-hero-${slot}`;
  return `${department}-${slot}`;
}

export const riftUnlocked = state => state.story?.bossDefeated === true || tourCount(state) >= 8;

/** 처치 1회의 보상을 state 에 넣고, 화면에 보여 줄 내역을 돌려준다. */
export function applyKill(state, { kind, rift = false }, combatDepartment, rng = Math.random) {
  const reward = { xp: 0, shop_points: 0, chung_coins: 0, items: [] };
  const give = id => { if (addItem(state, id, 1)) reward.items.push(id); };

  if (kind === 'boss') {
    Object.assign(reward, { xp: 300, shop_points: 50, chung_coins: 50 });
    gainProficiency(state, 'combat', 30, combatDepartment);
    state.story = { ...state.story, bossDefeated: true };
    addItem(state, 'shopPoint', 50);
    addItem(state, 'chungCoin', 50);
    [...sample(HERO_POOL, 3, rng), ...sample(LEGEND_POOL, 3, rng)].forEach(give);
    return reward;
  }

  reward.xp = rift ? 35 : 20;
  gainProficiency(state, 'combat', 4, combatDepartment);
  if (rift) {
    reward.shop_points = rng() < 0.25 ? 1 : 0;
    const r = rng();
    reward.chung_coins = r < 0.15 ? 3 : r < 0.20 ? 2 : r < 0.25 ? 1 : 0;
  } else {
    reward.shop_points = 1;
    const r = rng();
    reward.chung_coins = r < 0.60 ? 3 : r < 0.80 ? 2 : 1;
  }
  if (reward.shop_points) addItem(state, 'shopPoint', reward.shop_points);
  if (reward.chung_coins) addItem(state, 'chungCoin', reward.chung_coins);

  const r = rng();
  const rarity = r < 0.01 ? 'legend' : r < 0.06 ? 'hero' : r < 0.16 ? 'rare' : r < 0.31 ? 'common' : null;
  if (rarity) {
    const slot = ['weapon', 'armor', 'helmet'][Math.floor(rng() * 3)];
    give(gearFor(rarity, slot, MONSTER_DEPARTMENT[kind] || combatDepartment));
  }
  return reward;
}

// ── 상점·장비·강화·소모품 ─────────────────────────────────────

export function shopBuy(state, kind, itemId, count) {
  if (kind === 'coin') {
    if (![1, 5, 10].includes(count)) throw new RuleError('INVALID_COIN_PACK');
    const price = count * 5;
    if (!spendItem(state, 'shopPoint', price)) throw new RuleError('INSUFFICIENT_SHOP_POINTS');
    if (!addItem(state, 'chungCoin', count)) throw new RuleError('INVENTORY_FULL');
    return price;
  }
  if (kind !== 'gear') throw new RuleError('INVALID_BUY_KIND');
  const meta = itemMeta(itemId);
  if (!meta?.shop) throw new RuleError('ITEM_NOT_IN_SHOP');
  if (state.inventory.some(e => e.id === itemId)) throw new RuleError('ALREADY_OWNED');
  if (!spendItem(state, 'shopPoint', meta.price)) throw new RuleError('INSUFFICIENT_SHOP_POINTS');
  if (!addItem(state, itemId, 1)) throw new RuleError('INVENTORY_FULL');
  return meta.price;
}

function findGear(state, uid) {
  const entry = typeof uid === 'string' && uid ? state.inventory.find(e => e.uid === uid) : null;
  if (!entry) throw new RuleError('GEAR_NOT_FOUND');
  const meta = itemMeta(entry.id);
  if (meta?.type !== 'gear') throw new RuleError('NOT_GEAR');
  return { entry, meta };
}

export function shopSell(state, uid) {
  const { entry, meta } = findGear(state, uid);
  if (state.wornUid?.[meta.slot] === uid) throw new RuleError('CANNOT_SELL_EQUIPPED');
  const price = Math.max(1, Math.floor((meta.price * 6) / 10));
  state.inventory = state.inventory.filter(e => e !== entry);
  addItem(state, 'shopPoint', price);
  return price;
}

export function toggleEquip(state, uid) {
  const { entry, meta } = findGear(state, uid);
  state.wornUid = { ...state.wornUid };
  if (state.wornUid[meta.slot] === uid) {
    state[SLOT_FIELD[meta.slot]] = null;
    delete state.wornUid[meta.slot];
  } else {
    state[SLOT_FIELD[meta.slot]] = entry.id;
    state.wornUid[meta.slot] = uid;
  }
}

export function enhance(state, slot, rng = Math.random) {
  if (!has(SLOT_FIELD, String(slot))) throw new RuleError('INVALID_SLOT');
  const entry = wornEntry(state, slot);
  if (!entry) throw new RuleError('NO_EQUIPPED_GEAR');
  const from = num(entry.level);
  if (from >= MAX_LEVEL[slot]) throw new RuleError('ALREADY_MAX_LEVEL');
  const chance = ENHANCE[slot].chance[from];
  const cost = ENHANCE[slot].cost[from];
  if (!spendItem(state, 'chungCoin', cost)) throw new RuleError('INSUFFICIENT_COINS');
  const success = rng() < chance;
  if (success) entry.level = from + 1;
  return { ok: true, success, slot, id: entry.id, from, level: success ? from + 1 : from, cost, chance };
}

export function useConsumable(state, itemId) {
  const heal = itemMeta(itemId)?.heal;
  if (!heal) throw new RuleError('ITEM_NOT_CONSUMABLE');
  if (!spendItem(state, itemId, 1)) throw new RuleError('ITEM_NOT_OWNED');
  const max = num(state.player?.maxHp, 100);
  state.player.hp = Math.min(max, num(state.player?.hp, max) + heal);
  return heal;
}

// ── 조회·탐방·활동 ────────────────────────────────────────

/** 이미 마친 조회면 null, 새로 마쳤으면 얻은 경험치. */
export function completeHomeroom(state) {
  if (state.quests?.homeroom === true) return null;
  state.quests = { tour: {}, ...state.quests, homeroom: true };
  return 30;
}

export function completeTour(state, placeId, combatDepartment) {
  if (!TOUR_PLACES.includes(placeId)) throw new RuleError('INVALID_TOUR_PLACE');
  if (state.quests?.homeroom !== true) throw new RuleError('HOMEROOM_REQUIRED');
  state.quests.tour ??= {};
  if (state.quests.tour[placeId] === true) return null;
  state.quests.tour[placeId] = true;
  const count = tourCount(state);

  state.growth = { granted: [], pending: [], ...state.growth, xp: count * 100 };
  gainProficiency(state, 'combat', 2.5, combatDepartment);
  gainProficiency(state, 'life', 5, combatDepartment);
  gainProficiency(state, combatDepartment, 5, combatDepartment);

  const delivered = [];
  const deliver = id => {
    if (state.growth.granted.includes(id)) return;
    state.growth.granted = [...state.growth.granted, id];
    if (addItem(state, id, 1)) delivered.push(id);
    else state.growth.pending = [...state.growth.pending, id];   // 가방이 가득 차면 맡아 둔다
  };
  if (count >= 2) deliver(HERO_ARMOR[combatDepartment]);
  if (count >= 4) deliver(['architecture', 'machine'].includes(combatDepartment) ? 'boxingGlove' : 'badmintonRacket');
  return { xp: 100, tour_count: count, delivered };
}

/** 맡아 둔 탐방 보상을 가방에 자리가 생긴 만큼 넣는다. */
export function deliverPending(state) {
  if (!state.growth?.pending?.length) return;
  state.growth.pending = state.growth.pending.filter(id => !addItem(state, id, 1));
}

export function recordActivity(state, kind, key, skill, combatDepartment) {
  if (!['attendance', 'meal', 'boxing', 'counsel'].includes(kind)) throw new RuleError('INVALID_ACTIVITY_KIND');
  if (!isValidActivityKey(kind, key)) throw new RuleError('INVALID_ACTIVITY_KEY');
  const flag = `${kind}:${key}`;
  state.flags ??= {};
  if (state.flags[flag] === true) return null;
  state.flags[flag] = true;
  if (kind === 'attendance') {
    gainProficiency(state, DEPARTMENTS.includes(skill) ? skill : combatDepartment, 8, combatDepartment);
    state.stats.classes = num(state.stats.classes) + 1;
  } else if (kind === 'meal') {
    gainProficiency(state, 'life', 6, combatDepartment);
    state.stats.meals = num(state.stats.meals) + 1;
    state.player.hp = num(state.player.maxHp, 100);
    addItem(state, 'lunchMilk', 1);
  } else {
    gainProficiency(state, kind === 'boxing' ? 'sport' : 'life', kind === 'boxing' ? 8 : 6, combatDepartment);
  }
  return 15;
}

// 옛 서버는 64자 이하의 아무 글자나 받아서, 키를 바꿔 가며 부르면 경험치를 끝없이 얻을 수 있었다.
// 게임이 실제로 보내는 모양(요일, 장소, 교시 시작 시각)만 받는다.
function isValidActivityKey(kind, key) {
  if (typeof key !== 'string' || key.length > 64) return false;
  if (kind !== 'attendance') return /^[0-4]$/.test(key);
  const [day, scene, start, ...rest] = key.split(':');
  return rest.length === 0 && /^[0-4]$/.test(day) && SCENES.includes(scene) && /^\d{3,4}$/.test(start) && Number(start) >= 490 && Number(start) <= 1110;
}

// ── 위치·시간 저장(화면이 보내는 값은 정해진 범위 안에서만 받는다) ───────────

export function applyProgress(state, patch) {
  if (!isObject(patch)) return 0;
  if (has(patch, 'day')) state.day = clamp(Math.trunc(num(patch.day, state.day)), 0, 4);
  if (has(patch, 'time')) state.time = clamp(num(patch.time, state.time), 490, 1110);
  if (SCENES.includes(patch.scene)) state.scene = patch.scene;

  if (isObject(patch.player)) {
    const max = num(state.player.maxHp, 100);
    state.player.hp = clamp(num(patch.player.hp, max), 0, max);
    if (has(patch.player, 'x') && has(patch.player, 'y')) {
      state.player.x = clamp(num(patch.player.x, state.player.x), -50, 900);
      state.player.y = clamp(num(patch.player.y, state.player.y), -50, 700);
    }
    if (isObject(patch.player.facing)) {
      state.player.facing = { x: clamp(num(patch.player.facing.x, 0), -1, 1), y: clamp(num(patch.player.facing.y, -1), -1, 1) };
    }
  }

  if (has(patch, 'returnEntrance')) {
    const r = patch.returnEntrance;
    if (r === null) delete state.returnEntrance;
    else if (isObject(r)) state.returnEntrance = { buildingId: String(r.buildingId ?? '').slice(0, 40), doorId: String(r.doorId ?? '').slice(0, 40) };
  }
  if (isObject(patch.story)) {
    if (has(patch.story, 'ended')) state.story.ended = patch.story.ended === true;
    if (has(patch.story, 'party') && state.story.bossDefeated === true) state.story.party = patch.story.party === true;
  }
  if (has(patch, 'kicks')) {
    const old = num(state.stats.kicks);
    state.stats.kicks = clamp(Math.trunc(num(patch.kicks, old)), old, old + 20);
  }

  let added = 0;
  if (Array.isArray(patch.found)) {
    const found = [...(state.stats.found || [])];
    for (const scene of patch.found.slice(0, 64)) {
      if (scene !== 'campus' && SCENES.includes(scene) && !found.includes(scene)) { found.push(scene); added++; }
    }
    state.stats.found = found;
  }
  if (isObject(patch.flags)) {
    state.flags ??= {};
    for (const [key, value] of Object.entries(patch.flags).slice(0, 40)) {
      if (key === 'homeroomNotice' || key === 'partyStarted' || /^afterSchool:[\w-]{1,20}$/.test(key)) state.flags[key] = value === true;
    }
  }
  return added;
}
