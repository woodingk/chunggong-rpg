import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/state.js';
import { SCHEDULE, advanceClock, getPeriod, nextDay } from '../src/clock.js';
import { addItem, equipItem, gain, useItem } from '../src/inventory.js';
import { LocalSaveRepository, SaveService } from '../src/save.js';
import { CONFIG } from '../src/config.js';

const fresh = () => createState('machine', 0);

test('exact schedule and real-time duration preserve changing rates at boundaries', () => {
  const state = fresh();
  assert.equal(state.time, 490);
  assert.equal(getPeriod(520).type, 'homeroom');
  assert.equal(getPeriod(530).name, '1교시');
  assert.equal(getPeriod(700).type, 'lunch');
  state.time = 579;
  const result = advanceClock(state, CONFIG.classSeconds / 50 + CONFIG.breakSeconds / 10);
  assert.deepEqual(result, ['period']);
  assert.ok(Math.abs(state.time - 581) < 1e-9);
  state.time = 530;
  advanceClock(state, CONFIG.classSeconds);
  assert.equal(state.time, 580);
  advanceClock(state, CONFIG.breakSeconds);
  assert.equal(state.time, 590);
  state.time = 700;
  advanceClock(state, CONFIG.lunchSeconds);
  assert.equal(state.time, 750);
});

test('a large time step crosses all periods, warns once, and stops at home time', () => {
  const state = fresh();
  const events = advanceClock(state, 100000);
  assert.equal(state.time, 1110);
  assert.equal(events.filter(event => event === 'period').length, SCHEDULE.length - 1);
  assert.equal(events.filter(event => event === 'warning').length, 1);
  assert.equal(events.filter(event => event === 'dayEnd').length, 1);
  assert.deepEqual(advanceClock(state, 30), []);
});

test('daily transition preserves growth, returns to gate and stops after Friday', () => {
  const state = fresh();
  gain(state, 'machine', 10);
  state.day = 3;
  state.player.hp = 8;
  state.scene = 'gym';
  assert.equal(nextDay(state), true);
  assert.equal(state.day, 4);
  assert.equal(state.time, 490);
  assert.equal(state.scene, 'campus');
  assert.equal(state.player.hp, 100);
  assert.equal(state.player.x, 514);
  assert.equal(state.proficiencies.machine, 12);
  assert.equal(nextDay(state), false);
  assert.equal(state.day, 4);
});

test('inventory capacity stacks coins and rejects gear transaction atomically', () => {
  const state = fresh();
  assert.equal(addItem(state, 'chungCoin', 2), true);
  assert.equal(addItem(state, 'boxingGlove', CONFIG.inventorySlots - 1), true);
  assert.equal(addItem(state, 'chungCoin', 4), true);
  assert.equal(state.inventory[0].quantity, 6);
  assert.equal(addItem(state, 'boxingGlove', 2), false);
  assert.equal(state.inventory.length, 60);
  assert.equal(addItem(state, 'unknown'), false);
  assert.equal(addItem(state, 'chungCoin', -1), false);
});

test('starts unarmed; equipment, healing and independent growth work', () => {
  const state = fresh();
  assert.equal(state.equipment, null);
  addItem(state, 'boxingGlove');
  assert.equal(equipItem(state, 0), true);
  assert.equal(state.equipment, 'boxingGlove');
  addItem(state, 'snack');
  assert.equal(useItem(state, 1), false);
  state.player.hp = 90;
  assert.equal(useItem(state, 1), true);
  assert.equal(state.player.hp, 100);
  assert.equal(state.inventory.length, 1);
  assert.equal(gain(state, 'electric', 10), 10);
  assert.equal(gain(state, 'machine', 10), 12);
});

function memoryStorage() {
  const entries = new Map();
  return { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) };
}

test('three save slots persist independent complete simulation snapshots', () => {
  const service = new SaveService(new LocalSaveRepository(memoryStorage()));
  assert.deepEqual(service.list(), [null, null, null]);
  const state = fresh();
  state.npcs.push({id: 'friend', x: 70, y: 80, scene: 'campus', activity: 'walking', route: [{x: 80, y: 90}]});
  state.monsters.push({id: 'm1', x: 200, y: 220, hp: 17, phase: 'windup'});
  state.balls.push({id: 'b1', x: 620, y: 220, z: 3, vx: 7, held: true});
  state.drops.push({id: 'd1', x: 200, y: 220, itemId: 'chungCoin', quantity: 2});
  state.quests.friend = {stage: 2};
  state.relations.friend = 3;
  service.save(state);
  assert.deepEqual(service.load(0), state);
  state.day = 2;
  assert.equal(service.load(0).day, 0);
  service.save(createState('civil', 2));
  assert.equal(service.list()[1], null);
  assert.equal(service.load(2).department, 'civil');
});

test('corruption and blocked storage fail readably without crashing slot listing', () => {
  const storage = memoryStorage();
  const repository = new LocalSaveRepository(storage);
  const service = new SaveService(repository);
  repository.write(1, '{broken');
  assert.equal(service.list()[1].corrupt, true);
  assert.throws(() => service.load(1), /저장 파일/);
  assert.throws(() => service.load(0), /저장된 게임/);
  const state = fresh();
  state.player.hp = 'broken';
  assert.throws(() => service.save(state), /손상/);
  const denied = new SaveService(new LocalSaveRepository({getItem() {throw Error('denied');}, setItem() {throw Error('denied');}}));
  assert.equal(denied.list()[0].corrupt, true);
  assert.throws(() => denied.save(fresh()), /저장하지 못했습니다/);
});
