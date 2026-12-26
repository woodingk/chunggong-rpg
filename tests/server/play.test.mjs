import test from 'node:test';
import assert from 'node:assert/strict';
import { code, ok, Player, refs, wait } from './helper.mjs';

test('처치 보상: 한 번에 여러 마리, 같은 표를 두 번 내도 한 번만', async () => {
  const p = await new Player('fight01').join();
  const tickets = await Promise.all([p.ticket(), p.ticket('servo'), p.ticket('mud')]);
  await wait(320);
  const res = await ok(p.play('combat_complete', { tickets, patch: { scene: 'gym', found: ['gym'], day: 1 } }));
  assert.deepEqual(res.results.map(r => r.ok), [true, true, true]);
  assert.equal(res.reward.xp, 60);
  assert.equal(res.character.kills, 3);
  assert.equal(res.character.total_xp, 75);   // 처치 60 + 새 장소 15
  assert.equal(res.character.game_state.scene, 'gym');
  assert.equal(res.character.shop_points, 3);
  const again = await ok(p.play('combat_complete', { tickets }));
  assert.deepEqual(again.results.map(r => r.code), Array(3).fill('COMBAT_ALREADY_PROCESSED'));
  assert.equal(again.character.total_xp, 75);
  assert.equal(again.character.save_version, res.character.save_version);
});

test('너무 빠른 전투 · 남의 표 · 잠긴 균열은 보상이 없다', async () => {
  const p = await new Player('cheat01').join();
  const q = await new Player('cheat02').join();
  const fast = await ok(p.play('combat_complete', { tickets: [await p.ticket('boss')] }));
  assert.equal(fast.results[0].code, 'ABNORMAL_COMBAT_TIME');
  const [rift, theirs] = [await p.ticket('golem', true), await q.ticket()];
  await wait(320);
  const res = await ok(p.play('combat_complete', { tickets: [rift, theirs, 'junk', null, `${rift}x`] }));
  assert.deepEqual(res.results.map(r => r.code), ['RIFT_NOT_UNLOCKED', 'COMBAT_SESSION_MISMATCH', 'COMBAT_SESSION_MISMATCH', 'COMBAT_SESSION_MISMATCH', 'COMBAT_SESSION_MISMATCH']);
  assert.equal(res.character.total_xp, 0);
  await code(p.play('combat_complete', { tickets: [] }), 'INVALID_COMBAT_BATCH');
  await code(p.play('combat_start', { monster_kind: 'dragon' }), 'INVALID_MONSTER_KIND');
  const logs = (await refs.anomalies().where('user_id', '==', 'cheat01').get()).docs.map(d => d.data().event_type);
  assert.deepEqual(logs, ['abnormal_combat']);
});

test('1분에 120마리를 넘기면 그만큼만 인정한다', async () => {
  const p = await new Player('speed01').join();
  let got = 0;
  for (let i = 0; i < 11; i++) {
    const tickets = (await Promise.all(Array.from({ length: 12 }, () => p.ticket()))); await wait(300);
    got += (await ok(p.play('combat_complete', { tickets }))).results.filter(r => r.ok).length;
    p.token = (await ok(p.auth('refresh', { refresh_token: p.refresh }))).session.access_token;
  }
  assert.equal(got, 120);
});

test('동시에 보낸 구매도 포인트를 넘겨 쓰지 못한다', async () => {
  const p = await new Player('shop01').join();
  await p.kill(12);                                                         // 포인트 12
  const buys = await Promise.all([p.play('shop_buy', { kind: 'gear', item_id: 'boxingGlove' }), p.play('shop_buy', { kind: 'gear', item_id: 'capHat' }), p.play('shop_buy', { kind: 'coin', count: 1 })]);
  const spent = buys.filter(b => b.status === 200).reduce((n, b) => n + b.body.price, 0);
  assert.ok(spent <= 12 && spent > 0, `spent ${spent}`);
  const { character } = (await refs.player('shop01').get()).data();
  assert.equal(character.shop_points, 12 - spent);
});

test('저장 버전이 뒤처지면 거절하고, 다른 기기 접속은 앞선 접속을 끊는다', async () => {
  const p = await new Player('save01').join();
  const first = await ok(p.play('save_progress', { expected_version: 1, patch: { scene: 'main', found: ['main'] } }));
  assert.deepEqual([first.save_version, first.total_xp], [2, 15]);
  await code(p.play('save_progress', { expected_version: 1, patch: {} }), 'SAVE_VERSION_CONFLICT');
  const old = p.session;
  const resumed = await p.start();
  assert.equal(resumed.character.game_state.scene, 'main');
  await code(p.play('save_progress', { session_token: old, patch: {} }), 'SESSION_SUPERSEDED');
  await ok(p.play('save_progress', { patch: {} }));
  await refs.player('save01').update({ 'session.heartbeat_at': Date.now() - 17 * 60_000 });
  await code(p.play('save_progress', { patch: {} }), 'SESSION_IDLE_TIMEOUT');
  await p.start();
  await ok(p.play('end_game_session'));
  await code(p.play('save_progress', { patch: {} }), 'SESSION_SUPERSEDED');
});

test('조회 · 탐방 · 활동 · 강화 · 착용 · 소모품', async () => {
  const p = await new Player('school01').join('civil');
  await code(p.play('complete_tour', { place_id: 'gym' }), 'HOMEROOM_REQUIRED');
  assert.equal((await ok(p.play('complete_homeroom'))).already_done, false);
  assert.equal((await ok(p.play('complete_homeroom'))).already_done, true);
  await ok(p.play('complete_tour', { place_id: 'gym' }));
  const two = await ok(p.play('complete_tour', { place_id: 'civil' }));
  assert.deepEqual(two.delivered, ['strataCoat']);
  const coat = two.character.game_state.inventory.find(e => e.id === 'strataCoat');
  const worn = await ok(p.play('equip_item', { gear_uid: coat.uid }));
  assert.equal(worn.character.equipped_armor, 'strataCoat');
  assert.ok(worn.character.combat_power > two.character.combat_power);
  await code(p.play('enhance_equipped', { slot: 'armor' }), 'INSUFFICIENT_COINS');
  await p.kill(3);
  const up = await ok(p.play('enhance_equipped', { slot: 'armor' }));
  assert.deepEqual([up.success, up.level], [true, 1]);
  const meal = await ok(p.play('record_activity', { kind: 'meal', key: '0' }));
  assert.equal(meal.already_done, false);
  assert.equal((await ok(p.play('record_activity', { kind: 'meal', key: '0' }))).already_done, true);
  assert.ok((await ok(p.play('use_item', { item_id: 'lunchMilk' }))).healed > 0);
  await code(p.play('use_item', { item_id: 'lunchMilk' }), 'ITEM_NOT_OWNED');
});
