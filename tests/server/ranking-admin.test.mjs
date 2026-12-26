import test from 'node:test';
import assert from 'node:assert/strict';
import { api, clearRankingCache, code, flushUsage, getUsage, ok, Player, refs, send } from './helper.mjs';

test('랭킹: 점수 순서, 내 순위, 주간, 공개 정보에 아이디가 없다', async () => {
  const [a, b] = [await new Player('rank01').join(), await new Player('rank02').join('electric')];
  await a.kill(9); await b.kill(2);
  await refs.ranking().delete(); clearRankingCache();
  const all = await ok(b.play('get_rankings', { scope: 'all', category: 'kills' }));
  const pos = n => all.entries.findIndex(e => e.nickname === n.character.nickname);
  assert.ok(pos(a) >= 0 && pos(a) < pos(b));
  assert.equal(all.me.nickname, b.character.nickname);
  assert.equal(all.me.score, 2);
  const week = await ok(a.play('get_rankings', { scope: 'weekly', category: 'xp_gained' }));
  assert.equal(week.me.score, 180);
  const profile = await ok(b.play('get_public_character', { character_id: all.entries[pos(a)].character_id }));
  assert.equal(profile.kills, 9);
  assert.doesNotMatch(JSON.stringify([all, week, profile]), /rank0[12]/);
  await code(b.play('get_rankings', { scope: 'all', category: 'toString' }), 'INVALID_CATEGORY');
  await code(b.play('get_public_character', { character_id: 'rank01' }), 'CHARACTER_NOT_FOUND');

  // 다음 집계에서는 바뀐 사람만 다시 읽어도 결과가 맞아야 한다.
  await b.kill(12);
  await refs.ranking().update({ refreshed_at: 0 }); clearRankingCache();
  const later = await ok(a.play('get_rankings', { scope: 'all', category: 'kills' }));
  assert.equal(later.entries.find(e => e.nickname === b.character.nickname).score, 14);
  assert.equal(later.me.score, 9);
});

test('관리자: 설정 코드 없이는 만들 수 없고, 모든 화면이 열린다', async () => {
  const admin = (action, params = {}, token = admin.token) => send('admin', { action, ...params }, token, '10.9.9.9');
  assert.deepEqual(await ok(admin('status')), { initialized: false, setup_ready: true });
  const form = { email: 'teacher@example.test', password: 'long-password-1', display_name: '선생님' };
  await code(admin('bootstrap', { ...form, setup_code: 'guess' }), 'WRONG_SETUP_CODE');
  await ok(admin('bootstrap', { ...form, setup_code: 'test-setup-code' }));
  await code(admin('bootstrap', { ...form, setup_code: 'test-setup-code' }), 'ADMIN_EXISTS');
  await code(admin('login', { ...form, password: 'wrong' }), 'WRONG_PASSWORD');
  admin.token = (await ok(admin('login', form))).admin_token;

  const p = await new Player('target01').join();
  const [dash, players, devices] = [await ok(admin('dashboard')), await ok(admin('players', { q: 'target' })), await ok(admin('devices'))];
  assert.ok(dash.metrics.total_accounts >= 1 && dash.metrics.active_sessions > 0 && dash.usage.write_quota === 20000);
  assert.deepEqual(players.players.map(x => x.username), ['target01']);
  assert.ok(devices.devices.some(d => d.accounts.some(a => a.username === 'target01')));
  assert.equal((await ok(admin('players', { q: p.character.nickname }))).players[0].username, 'target01');

  const grant = { target_type: 'single', target_user_id: 'target01', title: '선물', shop_points: 5, chung_coins: 2, item_id: 'capHat', item_qty: 1, idempotency_key: 'same-form-key' };
  await ok(admin('grant-reward', grant));
  await code(admin('grant-reward', grant), 'ALREADY_GRANTED');
  await ok(admin('grant-reward', { target_type: 'all', title: '모두에게', shop_points: 1 }));
  await code(admin('grant-reward', { target_type: 'all', title: 'x', item_id: 'nothing' }), 'INVALID_ITEM');
  assert.equal((await p.start()).unclaimed_rewards, 2);
  const claimed = await ok(p.play('claim_rewards'));
  assert.deepEqual([claimed.claimed.length, claimed.character.shop_points, claimed.character.chung_coins], [2, 6, 2]);
  assert.equal((await ok(p.play('claim_rewards'))).claimed.length, 0);

  await ok(admin('player-action', { user_id: 'target01', op: 'change-department', affiliation: 'independent', combat_department: 'civil' }));
  await code(p.play('save_progress', { patch: {} }), 'SESSION_SUPERSEDED');
  assert.equal((await p.start()).character.combat_department, 'civil');
  await ok(admin('player-action', { user_id: 'target01', op: 'ban', reason: '시험' }));
  await code(p.play('save_progress', { patch: {} }), 'ACCOUNT_BANNED');
  await code(p.auth('enter'), 'ACCOUNT_BANNED');
  await ok(admin('player-action', { user_id: 'target01', op: 'unban' }));
  await ok(admin('player-action', { user_id: 'target01', op: 'reset-character' }));
  await ok(admin('player-action', { user_id: 'target01', op: 'kick-session' }));
  await code(admin('player-action', { user_id: 'target01', op: 'constructor' }), 'UNKNOWN_ACTION');

  await ok(admin('device-action', { op: 'update', device_id: p.device, is_public_computer: true }));
  await ok(admin('device-action', { op: 'release-slot', device_id: p.device, username: 'target01' }));
  assert.equal((await ok(admin('devices'))).devices.find(d => d.device_id === p.device).active_slots, 0);

  await ok(admin('notice-save', { title: '공지', content: '내용' }));
  const st = await ok(send('game', { action: 'service_status' }));
  assert.equal(st.notices[0].title, '공지');
  await ok(admin('notice-delete', { id: st.notices[0].id }));
  assert.equal((await ok(admin('notices-list'))).notices.length, 0);

  await ok(admin('settings-update', { maintenance_mode: true, maintenance_message: '점검!' }));
  const blocked = await p.play('start_game_session', { device_id: p.device });
  assert.deepEqual([blocked.body.code, blocked.body.error], ['MAINTENANCE_MODE', '점검!']);
  await ok(admin('settings-update', { maintenance_mode: false, max_accounts: 1 }));
  await code(new Player('late01').auth('enter'), 'MAX_ACCOUNTS_REACHED');
  const saved = (await ok(admin('settings-update', { max_accounts: 99999, device_account_limit: 'abc' }))).settings;
  assert.deepEqual([saved.max_accounts, saved.device_account_limit], [3000, 3]);

  const logs = (await ok(admin('audit-logs'))).logs;
  assert.ok(logs.length > 10);
  assert.doesNotMatch(JSON.stringify(logs), /long-password-1|test-setup-code/);
  await ok(admin('rankings', { scope: 'weekly', category: 'xp_gained', force_refresh: true }));
  await ok(admin('rewards-list')); await ok(admin('finalize-deletions'));
  await ok(admin('logout'));
  await code(admin('dashboard'), 'ADMIN_UNAUTHORIZED');
});

test('무료 한도에 가까워지면 가입부터, 그다음 새 접속을 멈춘다', async () => {
  const p = await new Player('quota01').join();
  await flushUsage(() => 0);
  const { day } = await getUsage({ fresh: true });
  const use = async writes => { await refs.usage(day).set({ reads: 0, writes }); await getUsage({ fresh: true }); };
  await use(17_100);
  await code(new Player('quota02').auth('enter'), 'USAGE_SIGNUP_PAUSED');
  await p.start();
  await use(19_100);
  await code(p.play('start_game_session', { device_id: p.device }), 'USAGE_LIMIT');
  await ok(p.play('save_progress', { patch: {} }));   // 이미 접속한 사람은 끝까지 저장된다
  await use(0);
});

test('잘못된 요청에도 서버가 멈추지 않는다', async () => {
  const raw = (body, type = 'application/json') => api.game(new Request('http://x/api/game', { method: 'POST', body, headers: { 'content-type': type } }));
  assert.equal((await raw('{')).status, 400);
  assert.equal((await raw('[]')).status, 400);
  assert.equal((await raw('{}', 'text/plain')).status, 415);
  assert.equal((await raw(JSON.stringify({ x: 'a'.repeat(70_000) }))).status, 413);
  await code(send('game', { action: 'constructor' }), 'UNKNOWN_ACTION');
  await code(send('auth', { action: '__proto__' }), 'UNKNOWN_ACTION');
  await code(send('admin', { action: 'toString' }), 'UNKNOWN_ACTION');
});
