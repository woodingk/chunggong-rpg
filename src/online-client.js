import { ONLINE_CONFIG } from './online-config.js';

const DEVICE_KEY = 'chmr-online:device-id:v1';
const AUTH_KEY = 'chmr-online:auth:v1';

function safeStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}

function generateDeviceId() {
  if (globalThis.crypto?.randomUUID) return 'dev_' + globalThis.crypto.randomUUID().replace(/-/g, '');
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  return 'dev_' + Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

export function getOrCreateDeviceId() {
  const st = safeStorage();
  let id = st?.getItem(DEVICE_KEY);
  if (!id || id.length < 16) {
    id = generateDeviceId();
    try { st?.setItem(DEVICE_KEY, id); } catch {}
  }
  return id;
}

export function loadStoredAuth() {
  const st = safeStorage();
  try {
    const raw = st?.getItem(AUTH_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data?.access_token || !data?.refresh_token || !data?.issued_at) return null;
    if (Date.now() - data.issued_at > ONLINE_CONFIG.loginMaxAgeMs) {
      st.removeItem(AUTH_KEY);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

export function saveStoredAuth(session, username, preserveIssuedAt = false) {
  const st = safeStorage();
  const prev = preserveIssuedAt ? loadStoredAuth() : null;
  const record = {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: session.expires_at,
    username: username || prev?.username || '',
    issued_at: prev?.issued_at || Date.now(),
  };
  try { st?.setItem(AUTH_KEY, JSON.stringify(record)); } catch {}
  return record;
}

export function clearStoredAuth() {
  try { safeStorage()?.removeItem(AUTH_KEY); } catch {}
}

export class OnlineApiError extends Error {
  constructor(message, code = 'API_ERROR', status = 400, payload = null) {
    super(message);
    this.name = 'OnlineApiError';
    this.code = code;
    this.status = status;
    this.payload = payload;
  }
}

export class OnlineClient {
  constructor(config = ONLINE_CONFIG) {
    this.config = config;
    this.deviceId = getOrCreateDeviceId();
    this.auth = loadStoredAuth();
    this._refreshPromise = null;
  }

  hasValidAuth() {
    this.auth = loadStoredAuth();
    return !!this.auth?.access_token;
  }

  forgetAuth() {
    clearStoredAuth();
    this.auth = null;
  }

  async ensureFreshToken() {
    this.auth = loadStoredAuth();
    if (!this.auth) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (this.auth.expires_at && this.auth.expires_at - nowSec > 90) return this.auth.access_token;
    this._refreshPromise ??= this._post(this.config.authApiUrl, { action: 'refresh', refresh_token: this.auth.refresh_token })
      .then(res => {
        this.auth = saveStoredAuth(res.session, this.auth?.username, true);
        return this.auth.access_token;
      })
      .catch(err => {
        if (err.status !== 401) throw err;   // 잠깐 끊긴 인터넷 때문에 로그인이 풀리지 않게 한다
        this.forgetAuth();
        return null;
      })
      .finally(() => { this._refreshPromise = null; });
    return await this._refreshPromise;
  }

  async _post(url, body, { withAuth = false, keepalive = false } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (withAuth) {
      const token = await this.ensureFreshToken();
      if (!token) throw new OnlineApiError('로그인이 만료되었습니다. 다시 로그인해 주세요.', 'UNAUTHORIZED', 401);
      headers.Authorization = `Bearer ${token}`;
    }
    let res;
    try {
      res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), keepalive });
    } catch {
      throw new OnlineApiError('서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요.', 'NETWORK_ERROR', 0);
    }
    const payload = await res.json().catch(() => null);
    if (!res.ok) throw new OnlineApiError(payload?.error || '서버가 요청을 처리하지 못했습니다.', payload?.code || 'SERVER_ERROR', res.status, payload);
    return payload ?? {};
  }

  account(action, params = {}, withAuth = true) {
    return this._post(this.config.authApiUrl, { action, ...params }, { withAuth });
  }

  play(action, params = {}, { withAuth = true, keepalive = false } = {}) {
    return this._post(this.config.gameApiUrl, { action, params }, { withAuth, keepalive });
  }

  // 계정
  getServiceStatus() { return this.play('service_status', {}, { withAuth: false }); }
  enter(username, password) { return this.account('enter', { username, password, device_id: this.deviceId }, false); }
  signup(username, password, passwordConfirm) {
    return this.account('signup', { username, password, password_confirm: passwordConfirm, device_id: this.deviceId }, false);
  }
  recover(username, recoveryCode, newPassword) {
    return this.account('recover', { username, recovery_code: recoveryCode, new_password: newPassword }, false);
  }
  changePassword(currentPassword, newPassword) {
    return this.account('change-password', { current_password: currentPassword, new_password: newPassword });
  }
  resetCharacter(password) { return this.account('reset-character', { password }); }
  requestDelete(password) { return this.account('request-delete', { password }); }
  cancelDelete() { return this.account('cancel-delete'); }

  // 캐릭터 만들기와 접속
  prepareCharacterDraft(affiliation, combatDepartment) {
    return this.play('prepare_character_draft', { affiliation, combat_department: combatDepartment });
  }
  rerollNickname() { return this.play('reroll_nickname'); }
  confirmCharacter() { return this.play('confirm_character'); }
  startGameSession() { return this.play('start_game_session', { device_id: this.deviceId }); }
  endGameSession(sessionToken) { return this.play('end_game_session', { session_token: sessionToken }); }
  saveProgress(sessionToken, expectedVersion, patch, options) {
    return this.play('save_progress', { session_token: sessionToken, expected_version: expectedVersion, patch }, options);
  }

  // 서버가 결과를 정하는 동작
  combatStart(sessionToken, monsterKind, isRift = false) {
    return this.play('combat_start', { session_token: sessionToken, monster_kind: monsterKind, is_rift: isRift });
  }
  combatComplete(sessionToken, tickets, patch, options) {
    return this.play('combat_complete', { session_token: sessionToken, tickets, patch }, options);
  }
  shopBuy(sessionToken, kind, itemId = null, count = 1) {
    return this.play('shop_buy', { session_token: sessionToken, kind, item_id: itemId, count });
  }
  shopSell(sessionToken, gearUid) { return this.play('shop_sell', { session_token: sessionToken, gear_uid: gearUid }); }
  equipItem(sessionToken, gearUid) { return this.play('equip_item', { session_token: sessionToken, gear_uid: gearUid }); }
  useItem(sessionToken, itemId) { return this.play('use_item', { session_token: sessionToken, item_id: itemId }); }
  enhanceEquipped(sessionToken, slot) { return this.play('enhance_equipped', { session_token: sessionToken, slot }); }
  completeHomeroom(sessionToken) { return this.play('complete_homeroom', { session_token: sessionToken }); }
  completeTour(sessionToken, placeId) { return this.play('complete_tour', { session_token: sessionToken, place_id: placeId }); }
  recordActivity(sessionToken, kind, key, skill = null) {
    return this.play('record_activity', { session_token: sessionToken, kind, key, skill });
  }
  claimRewards(sessionToken) { return this.play('claim_rewards', { session_token: sessionToken }); }

  // 랭킹
  getRankings(scope = 'all', category = 'level', weekStart = null) {
    return this.play('get_rankings', { scope, category, week_start: weekStart });
  }
  getPublicCharacter(characterId) { return this.play('get_public_character', { character_id: characterId }); }
}
