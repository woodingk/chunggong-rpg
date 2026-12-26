import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEM_META } from '../server/items.js';
import * as rules from '../server/rules.js';
import { ITEMS } from '../src/inventory.js';
import { TOUR_PLACES } from '../src/tour-data.js';

const fresh = (dept = 'machine') => rules.initialState(dept, dept, '시험');
const seq = (...values) => { let i = 0; return () => values[Math.min(i++, values.length - 1)]; };

test('서버의 장비 표가 화면의 장비 표와 같다', () => {
  for (const [id, meta] of Object.entries(ITEM_META)) {
    const item = ITEMS[id];
    assert.ok(item, `화면에 없는 아이템: ${id}`);
    for (const key of ['type', 'slot', 'rarity', 'dept', 'power', 'defense', 'heal']) {
      if (meta[key] !== undefined && item[key] !== undefined) assert.equal(meta[key], item[key], `${id}.${key}`);
    }
  }
  const gear = Object.entries(ITEMS).filter(([, it]) => it.type === 'gear' && it.slot).map(([id]) => id);
  assert.deepEqual(gear.filter(id => !ITEM_META[id]), [], '서버에 없는 장비');
});

test('탐방 장소 8곳이 화면과 같다', () => {
  assert.deepEqual([...rules.TOUR_PLACES].sort(), TOUR_PLACES.map(p => p.id).sort());
});

test('레벨: 100부터 시작해 레벨마다 50씩 더 필요하다', () => {
  assert.equal(rules.levelForXp(0), 1);
  assert.equal(rules.levelForXp(99), 1);
  assert.equal(rules.levelForXp(100), 2);
  assert.equal(rules.levelForXp(249), 2);
  assert.equal(rules.levelForXp(250), 3);
  assert.equal(rules.levelForXp(1e12), 999);
});

test('주간 랭킹은 한국 시각 월요일 0시에 바뀐다', () => {
  assert.equal(rules.weekStart(Date.parse('2026-12-27T14:59:59Z')), '2026-12-21');   // 일요일 23:59:59 KST
  assert.equal(rules.weekStart(Date.parse('2026-12-27T15:00:00Z')), '2026-12-28');   // 월요일 00:00:00 KST
});

test('보스 보상: 영웅 3개와 레전드 3개, 포인트와 코인 50개', () => {
  const s = fresh();
  const r = rules.applyKill(s, { kind: 'boss' }, 'machine', seq(0.3, 0.9, 0.1, 0.5));
  assert.deepEqual([r.xp, r.shop_points, r.chung_coins, r.items.length], [300, 50, 50, 6]);
  assert.equal(r.items.filter(id => ITEM_META[id].rarity === '영웅').length, 3);
  assert.equal(r.items.filter(id => ITEM_META[id].rarity === '레전드').length, 3);
  assert.equal(new Set(r.items).size, 6);
  assert.equal(s.story.bossDefeated, true);
  assert.equal(rules.countItem(s, 'chungCoin'), 50);
  assert.equal(s.proficiencies.combat, 30);
});

test('일반 처치 보상과 장비 확률 경계', () => {
  const drop = (...r) => rules.applyKill(fresh(), { kind: 'golem' }, 'machine', seq(...r));
  assert.deepEqual(drop(0.5, 0.009, 0).items, ['architecture-weapon']);
  assert.deepEqual(drop(0.5, 0.059, 0.4).items, ['draftMantle']);
  assert.deepEqual(drop(0.5, 0.159, 0.9).items, ['safetyHelmet']);
  assert.deepEqual(drop(0.5, 0.309, 0).items, ['boxingGlove']);
  assert.deepEqual(drop(0.5, 0.31, 0).items, []);
  assert.deepEqual([drop(0.59, 1).chung_coins, drop(0.79, 1).chung_coins, drop(0.8, 1).chung_coins], [3, 2, 1]);
  const rift = rules.applyKill(fresh(), { kind: 'golem', rift: true }, 'machine', seq(0.25, 0.25, 1));
  assert.deepEqual([rift.xp, rift.shop_points, rift.chung_coins], [35, 0, 0]);
});

test('가방 60칸: 장비는 칸을 차지하고, 포인트는 겹쳐 쌓인다', () => {
  const s = fresh();
  for (let i = 0; i < 60; i++) assert.equal(rules.addItem(s, 'capHat'), true);
  assert.equal(rules.addItem(s, 'capHat'), false);
  assert.equal(rules.addItem(s, 'shopPoint', 5), false);
  assert.equal(new Set(s.inventory.map(e => e.uid)).size, 60);
  s.inventory.pop();
  assert.equal(rules.addItem(s, 'shopPoint', 5), true);
  assert.equal(rules.addItem(s, 'shopPoint', 5), true);
  assert.equal(rules.countItem(s, 'shopPoint'), 10);
  assert.equal(rules.addItem(s, 'toString'), false);
  assert.equal(rules.addItem(s, '__proto__'), false);
});

test('상점: 부족하면 거절, 중복 구매 거절, 착용 장비 판매 거절, 판매가 60%', () => {
  const s = fresh();
  assert.throws(() => rules.shopBuy(s, 'coin', null, 1), /INSUFFICIENT_SHOP_POINTS/);
  assert.throws(() => rules.shopBuy(s, 'coin', null, 1000), /INVALID_COIN_PACK/);
  rules.addItem(s, 'shopPoint', 100);
  assert.equal(rules.shopBuy(s, 'gear', 'boxingGlove'), 10);
  assert.throws(() => rules.shopBuy(s, 'gear', 'boxingGlove'), /ALREADY_OWNED/);
  assert.throws(() => rules.shopBuy(s, 'gear', 'shopPoint'), /ITEM_NOT_IN_SHOP/);
  const uid = s.inventory.find(e => e.id === 'boxingGlove').uid;
  rules.toggleEquip(s, uid);
  assert.equal(s.equipment, 'boxingGlove');
  assert.throws(() => rules.shopSell(s, uid), /CANNOT_SELL_EQUIPPED/);
  rules.toggleEquip(s, uid);
  assert.equal(rules.shopSell(s, uid), 6);
  assert.equal(rules.countItem(s, 'shopPoint'), 96);
  assert.throws(() => rules.shopSell(s, undefined), /GEAR_NOT_FOUND/);
});

test('강화: 확률, 비용, 최고 단계, 전투력 증가', () => {
  const s = fresh();
  assert.throws(() => rules.enhance(s, 'weapon'), /NO_EQUIPPED_GEAR/);
  assert.throws(() => rules.enhance(s, 'constructor'), /INVALID_SLOT/);
  rules.addItem(s, 'boxingGlove');
  rules.toggleEquip(s, s.inventory[0].uid);
  assert.throws(() => rules.enhance(s, 'weapon'), /INSUFFICIENT_COINS/);
  rules.addItem(s, 'chungCoin', 100);
  const before = rules.combatPower(s, 1, 'machine');
  assert.equal(rules.enhance(s, 'weapon', () => 0.99).success, true);
  assert.equal(rules.enhance(s, 'weapon', () => 0.95).success, false);
  assert.equal(rules.countItem(s, 'chungCoin'), 98);
  assert.ok(rules.combatPower(s, 1, 'machine') > before);
  for (let i = 0; i < 6; i++) rules.enhance(s, 'weapon', () => 0);
  assert.throws(() => rules.enhance(s, 'weapon', () => 0), /ALREADY_MAX_LEVEL/);
});

test('탐방: 조회 먼저, 한 번씩만, 2곳과 4곳에서 장비', () => {
  const s = fresh('electric');
  assert.throws(() => rules.completeTour(s, 'gym', 'electric'), /HOMEROOM_REQUIRED/);
  assert.equal(rules.completeHomeroom(s), 30);
  assert.equal(rules.completeHomeroom(s), null);
  assert.throws(() => rules.completeTour(s, 'constructor', 'electric'), /INVALID_TOUR_PLACE/);
  assert.deepEqual(rules.completeTour(s, 'gym', 'electric').delivered, []);
  assert.equal(rules.completeTour(s, 'gym', 'electric'), null);
  assert.deepEqual(rules.completeTour(s, 'career', 'electric').delivered, ['arcJacket']);
  rules.completeTour(s, 'civil', 'electric');
  assert.deepEqual(rules.completeTour(s, 'machine', 'electric').delivered, ['badmintonRacket']);
  assert.equal(rules.riftUnlocked(s), false);
  for (const p of rules.TOUR_PLACES) rules.completeTour(s, p, 'electric');
  assert.equal(rules.riftUnlocked(s), true);
  assert.equal(rules.exploration(s).count, 8);
});

test('탐방 보상을 받을 때 가방이 가득 차면 맡아 두었다가 자리가 나면 준다', () => {
  const s = fresh('machine');
  rules.completeHomeroom(s);
  for (let i = 0; i < 60; i++) rules.addItem(s, 'capHat');
  rules.completeTour(s, 'gym', 'machine');
  assert.deepEqual(rules.completeTour(s, 'career', 'machine').delivered, []);
  rules.deliverPending(s);
  assert.deepEqual(s.growth.pending, ['servoVest']);
  s.inventory.pop();
  rules.deliverPending(s);
  assert.deepEqual([s.growth.pending, rules.countItem(s, 'servoVest'), s.inventory.length], [[], 1, 60]);
});

test('활동 보상은 실제 요일·장소·교시로만, 한 번씩만 받는다', () => {
  const s = fresh();
  assert.equal(rules.recordActivity(s, 'meal', '0', null, 'machine'), 15);
  assert.equal(rules.recordActivity(s, 'meal', '0', null, 'machine'), null);
  for (const key of ['5', '01', 'x', '', null, '0:1']) assert.throws(() => rules.recordActivity(s, 'meal', key, null, 'machine'), /INVALID_ACTIVITY_KEY/);
  assert.equal(rules.recordActivity(s, 'attendance', '0:main-2:550', 'machine', 'machine'), 15);
  for (const key of ['0:nowhere:550', '0:main-2:550:1', '0:main-2:9999', '9:main-2:550']) {
    assert.throws(() => rules.recordActivity(s, 'attendance', key, null, 'machine'), /INVALID_ACTIVITY_KEY/);
  }
});

test('위치 저장으로는 성장 기록을 바꿀 수 없다', () => {
  const s = fresh();
  const added = rules.applyProgress(s, {
    day: 99, time: -5, scene: 'nowhere', kicks: 1e9, found: ['gym', 'gym', 'campus', 'hack'],
    player: { x: 1e9, y: 'abc', hp: 9999, maxHp: 9999, facing: { x: 5, y: null } },
    inventory: [{ id: 'machine-weapon', quantity: 1 }], growth: { xp: 1e9 }, quests: { homeroom: true },
    story: { bossDefeated: true, party: true, ended: true }, flags: { 'meal:0': true, homeroomNotice: true, 'afterSchool:run': true },
    stats: { kills: 999 }, __proto__: { polluted: true },
  });
  assert.equal(added, 1);
  assert.deepEqual([s.day, s.time, s.scene, s.stats.kicks], [4, 490, 'campus', 20]);
  assert.deepEqual([s.player.x, s.player.hp, s.player.maxHp], [900, 100, 100]);
  assert.deepEqual([s.inventory.length, s.growth.xp, s.quests.homeroom, s.story.bossDefeated, s.story.party, s.stats.kills], [0, 0, false, false, undefined, 0]);
  assert.deepEqual(s.flags, { homeroomNotice: true, 'afterSchool:run': true });
  assert.equal({}.polluted, undefined);
  for (const junk of [null, 'x', 5, []]) assert.equal(rules.applyProgress(s, junk), 0);
  for (const v of Object.values(s.player.facing)) assert.ok(Number.isFinite(v) && Math.abs(v) <= 1);
});
