import test from 'node:test';
import assert from 'node:assert/strict';
import { code, device, finalizeDueDeletions, ok, Player, refs, send } from './helper.mjs';

test('가입 · 로그인 · 틀린 비밀번호 · 중복 아이디', async () => {
  const p = new Player('alpha01');
  assert.equal((await ok(p.auth('enter'))).status, 'new_account_confirm');
  await code(p.auth('signup', { password_confirm: 'different' }), 'PASSWORD_MISMATCH');
  await p.join('electric');
  assert.match(p.recovery, /^([A-Z2-9]{4}-){3}[A-Z2-9]{4}$/);
  assert.equal(p.character.level, 1);
  assert.equal(p.character.nickname, p.draft.nickname);
  const twin = new Player('alpha01');
  await code(twin.auth('signup', { password_confirm: twin.password }), 'USERNAME_TAKEN');
  await code(twin.auth('enter', { password: 'wrong-password' }), 'WRONG_PASSWORD');
  assert.equal((await ok(p.auth('enter'))).status, 'authenticated');
  for (const username of ['ab', 'Alpha', '한글아이디', '../alpha01', 'a/b/c/d', '', null, { a: 1 }]) await code(p.auth('enter', { username }), 'INVALID_USERNAME');
  const secret = (await refs.secret('alpha01').get()).data();
  assert.doesNotMatch(JSON.stringify(secret), /pass-word-1/);
  assert.doesNotMatch(JSON.stringify(secret), new RegExp(p.recovery));
});

test('비밀번호를 여러 번 틀리면 잠시 막힌다', async () => {
  const p = await new Player('brute01').join();
  for (let i = 0; i < 8; i++) await code(p.auth('enter', { password: `wrong-pass-${i}` }), 'WRONG_PASSWORD');
  await code(p.auth('enter'), 'RATE_LIMITED');
});

test('위조하거나 만료된 로그인 표시는 거절한다', async () => {
  const p = await new Player('token01').join();
  await code(p.play('get_rankings', {}, null), 'UNAUTHORIZED');
  await code(p.play('get_rankings', {}, 'a.b'), 'UNAUTHORIZED');
  await code(p.play('get_rankings', {}, p.refresh), 'UNAUTHORIZED');           // 종류가 다른 표시
  const [body, mac] = p.token.split('.');
  const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, 'base64url')), u: 'alpha01' })).toString('base64url');
  await code(p.play('get_rankings', {}, `${forged}.${mac}`), 'UNAUTHORIZED');
  await code(send('admin', { action: 'players' }, p.token), 'ADMIN_UNAUTHORIZED');
  const renewed = await ok(p.auth('refresh', { refresh_token: p.refresh }));
  assert.ok(renewed.session.access_token);
});

test('복구 코드로 비밀번호를 바꾸면 예전 접속과 로그인이 모두 끊긴다', async () => {
  const p = await new Player('recov01').join();
  await code(p.auth('recover', { recovery_code: 'AAAA-BBBB-CCCC-DDDD', new_password: 'new-password-1' }), 'RECOVERY_FAILED');
  const res = await ok(p.auth('recover', { recovery_code: p.recovery.toLowerCase(), new_password: 'new-password-1' }));
  assert.notEqual(res.new_recovery_code, p.recovery);
  await code(p.play('save_progress', { patch: {} }), 'SESSION_SUPERSEDED');
  await code(p.auth('refresh', { refresh_token: p.refresh }), 'UNAUTHORIZED');
  await code(p.play('start_game_session', { device_id: p.device }), 'UNAUTHORIZED');
  await code(p.auth('enter'), 'WRONG_PASSWORD');
  assert.equal((await ok(p.auth('enter', { password: 'new-password-1' }))).status, 'authenticated');
  await code(p.auth('recover', { recovery_code: p.recovery, new_password: 'new-password-2' }), 'RECOVERY_FAILED');
});

test('한 기기에는 계정 3개까지만 연결된다', async () => {
  const dev = device();
  for (const n of ['dev01', 'dev02', 'dev03']) await new Player(n, dev).join();
  const p = new Player('dev04', dev);
  await code(p.auth('signup', { password_confirm: p.password }), 'DEVICE_LIMIT_EXCEEDED');
  assert.equal((await refs.player('dev04').get()).exists, false);
});

test('닉네임 다시 뽑기는 5번까지, 겹치지 않는다', async () => {
  const p = new Player('nick01');
  const res = await ok(p.auth('signup', { password_confirm: p.password }));
  p.token = res.session.access_token;
  await p.start();
  await code(p.play('confirm_character'), 'DRAFT_NOT_FOUND');
  let draft = await ok(p.play('prepare_character_draft', { affiliation: 'independent', combat_department: 'civil' }));
  assert.equal(draft.rerolls_remaining, 5);
  const seen = new Set([draft.nickname]);
  for (let i = 0; i < 5; i++) { draft = await ok(p.play('reroll_nickname')); seen.add(draft.nickname); }
  await code(p.play('reroll_nickname'), 'NO_REROLLS_REMAINING');
  assert.equal(draft.rerolls_remaining, 0);
  const again = await ok(p.play('prepare_character_draft', { affiliation: 'electric' }));
  assert.deepEqual([again.nickname, again.rerolls_remaining, again.combat_department], [draft.nickname, 0, 'electric']);
  const c = await ok(p.play('confirm_character'));
  await code(p.play('confirm_character'), 'CHARACTER_ALREADY_EXISTS');
  for (const name of seen) assert.equal((await refs.nickname(name).get()).exists, name === c.nickname);
});

test('캐릭터 초기화와 계정 삭제', async () => {
  const p = await new Player('erase01').join();
  await p.kill(2);
  await code(p.auth('reset-character', { password: 'not-my-password' }), 'WRONG_PASSWORD');
  const reset = await ok(p.auth('reset-character'));
  assert.deepEqual([reset.character.level, reset.character.kills, reset.character.id], [1, 0, p.character.id]);
  await ok(p.play('save_progress', { expected_version: reset.character.save_version, patch: {} }));
  await ok(p.auth('request-delete'));
  await code(p.play('save_progress', { patch: {} }), 'ACCOUNT_PENDING_DELETE');
  const back = await ok(p.auth('enter'));
  assert.equal(back.status, 'pending_delete');
  await ok(p.auth('cancel-delete'));
  await p.start();
  await ok(p.auth('request-delete'));
  assert.deepEqual(await finalizeDueDeletions(), []);
  await refs.player('erase01').update({ delete_scheduled_at: Date.now() - 1 });
  assert.deepEqual(await finalizeDueDeletions(), ['erase01']);
  const leftovers = await Promise.all([refs.player('erase01').get(), refs.secret('erase01').get(), refs.nickname(p.character.nickname).get()]);
  assert.deepEqual(leftovers.map(s => s.exists), [false, false, false]);
  assert.deepEqual((await refs.device(p.device).get()).data().accounts, {});
});
