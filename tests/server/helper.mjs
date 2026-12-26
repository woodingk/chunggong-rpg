// 서버 시험 공통 도구. 모의 Firestore 에 실제 요청 입구(api/*.js)로 붙는다. 실행: npm run test:server
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

assert.ok(process.env.FIRESTORE_EMULATOR_HOST, 'npm run test:server 로 실행하세요. 실제 데이터베이스에서는 돌지 않습니다.');
process.env.GCLOUD_PROJECT = `demo-t${randomBytes(4).toString('hex')}`;   // 시험마다 새 데이터베이스
process.env.ADMIN_SETUP_CODE = 'test-setup-code';

export const api = {
  auth: (await import('../../api/auth.js')).POST,
  game: (await import('../../api/game.js')).POST,
  admin: (await import('../../api/admin.js')).POST,
};
export const { refs, getUsage, flushUsage } = await import('../../server/store.js');
export const { clearRankingCache } = await import('../../server/ranking.js');
export const { finalizeDueDeletions } = await import('../../server/cleanup.js');

export const device = () => `dev_${randomBytes(16).toString('hex')}`;
export const wait = ms => new Promise(r => setTimeout(r, ms));
let ipSeq = 1;

export async function send(which, body, token, ip = '10.0.0.1') {
  const res = await api[which](new Request(`http://x/api/${which}`, {
    method: 'POST', body: JSON.stringify(body),
    headers: { 'content-type': 'application/json', 'x-real-ip': ip, ...(token && { authorization: `Bearer ${token}` }) },
  }));
  return { status: res.status, body: await res.json() };
}
export async function ok(promise) { const r = await promise; assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; }
export async function code(promise, expected) { const r = await promise; assert.equal(r.body.code, expected, JSON.stringify(r.body).slice(0, 300)); return r; }

export class Player {
  constructor(username, dev = device()) { this.username = username; this.password = 'pass-word-1'; this.device = dev; this.ip = `10.1.0.${ipSeq++}`; }
  auth(action, params = {}, token = this.token) { return send('auth', { action, username: this.username, password: this.password, device_id: this.device, ...params }, token, this.ip); }
  play(action, params = {}, token = this.token) { return send('game', { action, params: { session_token: this.session, ...params } }, token, this.ip); }
  async join(affiliation = 'machine', combat) {
    const res = await ok(this.auth('signup', { password_confirm: this.password }));
    this.token = res.session.access_token; this.refresh = res.session.refresh_token; this.recovery = res.recovery_code;
    await this.start();
    this.draft = await ok(this.play('prepare_character_draft', { affiliation, combat_department: combat }));
    this.character = await ok(this.play('confirm_character'));
    return this;
  }
  async start() { const r = await ok(this.play('start_game_session', { device_id: this.device })); this.session = r.session_token; return r; }
  async ticket(kind = 'golem', rift = false) { return (await ok(this.play('combat_start', { monster_kind: kind, is_rift: rift }))).ticket; }
  async kill(n = 1, patch = null) {
    const tickets = await Promise.all(Array.from({ length: n }, () => this.ticket()));
    await wait(320);
    return ok(this.play('combat_complete', { tickets, patch }));
  }
}
