import { OnlineClient, saveStoredAuth } from './online-client.js';
import { ONLINE_CONFIG, affiliationName, levelProgress } from './online-config.js';
import {
  renderOnlineTitle, renderSignupConfirm, renderRecoveryCodeModal, renderRecoverModal,
  renderPendingDelete, renderOnlineDepartments, renderNicknameSetup, renderRankings,
  renderPublicCharacter, renderNotices, renderAccountSettings, renderSessionBlockedModal,
} from './online-ui.js';
import { leaveRiftOnLoad } from './save.js';
import { ITEMS } from './inventory.js';

const KILL_BATCH = 12;   // 서버가 한 번에 받는 처치 수(server/game.js MAX_BATCH)

function cleanStateFromServer(character) {
  const st = structuredClone(character.game_state);
  leaveRiftOnLoad(st);
  st.nickname = character.nickname;
  st.affiliation = character.affiliation;
  st.department = character.combat_department;
  st.onlineLevel = character.level;
  st.onlineXp = character.total_xp;
  st.onlineCombatPower = character.combat_power;
  st.onlineExplorationRate = Number(character.exploration_rate || 0);
  st.monsters = [];
  st.drops = [];
  st.npcs = [];
  st.balls = [];
  return st;
}

export class OnlineController {
  constructor(game) {
    this.game = game;
    this.client = new OnlineClient();
    this.serviceStatus = { maintenance_mode: false, signup_open: true, notices: [] };
    this.sessionToken = null;
    this.character = null;
    this.saveVersion = 1;
    this.lastSavedDigest = '';
    this.saveStatus = '대기';
    this.lastSavedAt = null;
    this.disconnected = false;
    this.sessionBlocked = false;
    this.lastActivityAt = Date.now();
    this.pendingSignup = null;
    this.deptChoice = { affiliation: '', combatDept: 'machine' };
    this.draft = null;
    this.rankView = { scope: 'all', category: 'level', weekStart: null };
    this.offline = !ONLINE_CONFIG.enabled; // 로그인 없이 혼자 하는 중(이 컴퓨터에만 저장)
    this.combatMap = new WeakMap(); // monster object -> { promise(서버가 서명한 전투 시작표), startedAt }
    this.killTickets = [];          // 아직 정산하지 않은 처치
    this.firstKillAt = 0;
    this.lastPatchAt = 0;
    this._queue = Promise.resolve();
    this._bindNetworkAndIdle();
  }

  isActivePlay() {
    return !!this.sessionToken && this.game.running && !this.disconnected && !this.sessionBlocked;
  }

  touchActivity() {
    this.lastActivityAt = Date.now();
  }

  _bindNetworkAndIdle() {
    const mark = () => this.touchActivity();
    window.addEventListener('keydown', mark, { passive: true });
    window.addEventListener('pointerdown', mark, { passive: true });

    window.addEventListener('pagehide', () => this._saveOnLeave());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this._saveOnLeave(); });

    window.addEventListener('offline', () => {
      if (!this.game.running || !this.sessionToken) return;
      this.disconnected = true;
      this.updateStatusBar('오프라인 · 일시정지', 'offline');
      this.showOfflineOverlay(true);
    });

    window.addEventListener('online', () => this._reconnect());

    setInterval(() => this._checkIdle(), 15000);
  }

  /** 연결이 돌아왔는지 확인하고, 접속이 아직 유효하면 이어서 한다. */
  async _reconnect() {
    clearTimeout(this._reconnectTimer);
    if (!this.disconnected || this._reconnecting) return;
    this._reconnecting = true;
    this.updateStatusBar('연결 확인 중...', 'saving');
    try {
      await this.client.getServiceStatus();
      this.disconnected = false;
      const ok = this.sessionToken ? await this.saveNow({ force: true }) : true;
      if (!ok) return;
      this.showOfflineOverlay(false);
      this.updateStatusBar('연결 복구됨', 'ok');
      this.game.emit('인터넷 연결이 복구되어 모험을 이어갑니다.');
      if (this.killTickets.length) this._scheduleKillFlush();
    } catch (err) {
      this._handleFatalError(err);
    } finally {
      this._reconnecting = false;
      if (this.disconnected) this._reconnectTimer = setTimeout(() => this._reconnect(), 5000);
    }
  }

  async _checkIdle() {
    if (!this.isActivePlay()) return;
    if (Date.now() - this.lastActivityAt < ONLINE_CONFIG.idleTimeoutMs) return;
    this.game.running = false;
    try { await this.saveNow({ force: true }); } catch {}
    this.sessionBlocked = true;
    try { if (this.sessionToken) await this.client.endGameSession(this.sessionToken); } catch {}
    this._closeSession();
    document.querySelector('#hud').hidden = true;
    renderSessionBlockedModal(this.game.ui, {
      title: '장시간 미조작으로 접속 종료',
      message: '15분간 조작이 없어 진행 상황을 안전하게 저장한 뒤 게임 세션을 종료했습니다.',
      canReconnect: true,
    });
  }

  showOfflineOverlay(show) {
    let el = document.querySelector('#offline-overlay');
    if (!el && show) {
      el = document.createElement('div');
      el.id = 'offline-overlay';
      el.className = 'online-overlay';
      el.innerHTML = `<div class="online-overlay-card"><h3>인터넷 연결이 끊어졌습니다</h3><p>오프라인 상태에서는 게임이 일시정지되며 경험치나 아이템이 저장되지 않습니다.<br>연결이 복구되면 자동으로 세션을 확인하고 게임을 재개합니다.</p></div>`;
      document.querySelector('#app')?.append(el);
    }
    if (el) el.hidden = !show;
  }

  updateStatusBar(text, tone = 'ok') {
    this.saveStatus = text;
    const el = document.querySelector('#online-save-badge');
    if (el) {
      el.textContent = text;
      el.dataset.tone = tone;
    }
  }

  saveLabel() {
    if (this.lastSavedAt) {
      const t = new Date(this.lastSavedAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
      return `마지막 저장 ${t} (v${this.saveVersion})`;
    }
    return this.saveStatus;
  }

  async boot() {
    if (this.offline) { this.playOffline(); return; }
    const resume = this.client.hasValidAuth();
    // 서버가 깨어나는 1~2초 동안 빈 화면으로 두지 않는다. 첫 화면을 바로 보여 주고 공지·점검은 뒤이어 채운다.
    this.showTitle('', '', resume);
    try {
      this.serviceStatus = await this.client.getServiceStatus();
    } catch (err) {
      this.serviceStatus = { maintenance_mode: false, signup_open: false, notices: [], unreachable: true };
      if (this._titleUntouched()) this.showTitle(err.message);
      return;
    }
    if (this.offline || this.game.running) return;   // 확인하는 사이 혼자 하기를 골랐다

    if (this.serviceStatus.maintenance_mode) {
      this.showTitle();
      return;
    }
    // 7-day auto-login: if valid stored auth exists, resume seamlessly without re-entering ID/PW!
    if (resume) {
      await this.enterGameSession({ autoBoot: true });
      return;
    }
    if (this.serviceStatus.notices.length && this._titleUntouched()) this.showTitle();
  }

  /** 학생이 이미 입력을 시작했거나 다른 화면으로 갔으면 첫 화면을 다시 그리지 않는다. */
  _titleUntouched() {
    if (this.offline || this.game.running) return false;
    const form = document.querySelector('#online-login-form');
    if (!form) return !!document.querySelector('.online-resume-box');
    return !form.username.value && !form.password.value;
  }

  showTitle(error = '', username = '', busy = false) {
    this.game.running = false;
    this.offline = false;
    document.body.dataset.play = 'online';
    document.querySelector('#hud').hidden = true;
    const loggedInUser = this.client.hasValidAuth() ? this.client.auth?.username : null;
    renderOnlineTitle(this.game.ui, { status: this.serviceStatus, error, username, loggedInUser, busy });
  }

  /** 지금 방식(온라인 / 혼자 하기)에 맞는 첫 화면. */
  showCurrentTitle() {
    if (this.offline) this.game.ui.title();
    else this.showTitle();
  }

  playOffline() {
    const token = this.sessionToken;
    this._closeSession();
    if (token) this.client.endGameSession(token).catch(() => {});
    this.offline = true;
    this.disconnected = false;
    this.sessionBlocked = false;
    this.character = null;
    this.showOfflineOverlay(false);
    document.body.dataset.play = 'offline';
    document.querySelector('#hud').hidden = true;
    this.game.ui.title();
  }

  _closeSession() {
    this.sessionToken = null;
    this.killTickets = [];
    clearTimeout(this._killTimer);
    clearTimeout(this._saveTimer);
    clearTimeout(this._reconnectTimer);
    this._saveTimer = null;
  }

  async handleAction(action, value) {
    if (!action.startsWith('online-')) return false;
    this.touchActivity();

    try {
      switch (action) {
        case 'online-refresh-status':
          await this.boot();
          return true;

        case 'online-play-offline':
          this.playOffline();
          return true;

        case 'online-go-online':
          this.offline = false;
          await this.boot();
          return true;

        case 'online-back-title':
          this.pendingSignup = null;
          this.showTitle();
          return true;

        case 'online-enter-submit': {
          const { username, password } = JSON.parse(value);
          this.showTitle('', username, true);
          try {
            const res = await this.client.enter(username, password);
            if (res.status === 'authenticated') {
              this.client.auth = saveStoredAuth(res.session, res.username);
              await this.enterGameSession();
            } else if (res.status === 'pending_delete') {
              this.client.auth = saveStoredAuth(res.session, res.username);
              renderPendingDelete(this.game.ui, { username: res.username, deleteScheduledAt: res.delete_scheduled_at });
            } else if (res.status === 'new_account_confirm') {
              this.pendingSignup = { username, password };
              renderSignupConfirm(this.game.ui, { username });
            }
          } catch (err) {
            this.showTitle(err.message, username, false);
          }
          return true;
        }

        case 'online-signup-confirm': {
          if (!this.pendingSignup) { this.showTitle(); return true; }
          const { username, password } = this.pendingSignup;
          if (value !== password) {
            renderSignupConfirm(this.game.ui, { username, error: '비밀번호가 일치하지 않습니다. 다시 입력해 주세요.' });
            return true;
          }
          renderSignupConfirm(this.game.ui, { username, busy: true });
          try {
            const res = await this.client.signup(username, password, value);
            this.pendingSignup = null;
            this.client.auth = saveStoredAuth(res.session, res.username);
            renderRecoveryCodeModal(this.game.ui, { username: res.username, recoveryCode: res.recovery_code, isRotation: false });
          } catch (err) {
            renderSignupConfirm(this.game.ui, { username, error: err.message });
          }
          return true;
        }

        case 'online-copy-recovery':
          try {
            await navigator.clipboard.writeText(value);
            this.game.emit('복구 코드가 클립보드에 복사되었습니다.');
          } catch {
            this.game.emit('자동 복사가 차단되었습니다. 화면의 코드를 직접 복사해 주세요.');
          }
          return true;

        case 'online-download-recovery': {
          const [u, code] = String(value).split('|');
          const txt = `CHMR Online 계정 복구 코드\n아이디: ${u}\n복구 코드: ${code}\n발급 시각: ${new Date().toLocaleString('ko-KR')}\n\n※ 이 코드는 비밀번호 분실 시 사용하는 유일한 수단입니다. 안전한 곳에 보관하세요.\n`;
          const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url; a.download = `CHMR-복구코드-${u}.txt`; a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          this.game.emit('복구 코드 파일이 저장되었습니다.');
          return true;
        }

        case 'online-after-recovery':
          await this.enterGameSession();
          return true;

        case 'online-recover-open':
          renderRecoverModal(this.game.ui, {});
          return true;

        case 'online-recover-submit': {
          const { username, recovery_code, new_password } = JSON.parse(value);
          renderRecoverModal(this.game.ui, { busy: true });
          try {
            const res = await this.client.recover(username, recovery_code, new_password);
            this.client.forgetAuth();
            renderRecoveryCodeModal(this.game.ui, { username, recoveryCode: res.new_recovery_code, isRotation: true });
          } catch (err) {
            renderRecoverModal(this.game.ui, { error: err.message });
          }
          return true;
        }

        case 'online-cancel-delete':
          try {
            await this.client.cancelDelete();
            this.game.emit('계정 삭제 신청이 취소되었습니다.');
            await this.enterGameSession();
          } catch (err) {
            this.game.emit(err.message);
          }
          return true;

        case 'online-resume':
          await this.enterGameSession();
          return true;

        case 'online-logout':
          await this.logout();
          return true;

        case 'online-pick-aff':
          this.deptChoice.affiliation = value;
          renderOnlineDepartments(this.game.ui, this.deptChoice);
          return true;

        case 'online-pick-combat':
          this.deptChoice.combatDept = value;
          renderOnlineDepartments(this.game.ui, this.deptChoice);
          return true;

        case 'online-back-dept':
          renderOnlineDepartments(this.game.ui, this.deptChoice);
          return true;

        case 'online-dept-next': {
          const { affiliation, combatDept } = this.deptChoice;
          if (!affiliation) return true;
          try {
            this.draft = await this.client.prepareCharacterDraft(affiliation, affiliation === 'independent' ? combatDept : affiliation);
            renderNicknameSetup(this.game.ui, { draft: this.draft });
          } catch (err) {
            renderOnlineDepartments(this.game.ui, { ...this.deptChoice, error: err.message });
          }
          return true;
        }

        case 'online-reroll-nick':
          renderNicknameSetup(this.game.ui, { draft: this.draft, busy: true });
          try {
            const res = await this.client.rerollNickname();
            this.draft = { ...this.draft, ...res };
            renderNicknameSetup(this.game.ui, { draft: this.draft });
          } catch (err) {
            renderNicknameSetup(this.game.ui, { draft: this.draft, error: err.message });
          }
          return true;

        case 'online-confirm-char':
          renderNicknameSetup(this.game.ui, { draft: this.draft, busy: true });
          try {
            const created = await this.client.confirmCharacter();
            this.character = created;
            this.draft = null;
            this._launchCharacter(created, true);
          } catch (err) {
            renderNicknameSetup(this.game.ui, { draft: this.draft, error: err.message });
          }
          return true;

        case 'online-ranking':
          await this.openRankings();
          return true;

        case 'online-rank-scope':
          this.rankView.scope = value;
          this.rankView.category = value === 'weekly' ? 'xp_gained' : 'level';
          this.rankView.weekStart = null;
          await this.openRankings();
          return true;

        case 'online-rank-cat':
          this.rankView.category = value;
          await this.openRankings();
          return true;

        case 'online-rank-week':
          this.rankView.weekStart = value;
          await this.openRankings();
          return true;

        case 'online-inspect-char':
          try {
            const profile = await this.client.getPublicCharacter(value);
            renderPublicCharacter(this.game.ui, profile);
          } catch (err) {
            this.game.emit(err.message);
          }
          return true;

        case 'online-notices':
          try {
            const st = await this.client.getServiceStatus();
            this.serviceStatus = st;
            renderNotices(this.game.ui, st.notices || []);
          } catch (err) {
            this.game.emit(err.message);
          }
          return true;

        case 'online-settings':
          renderAccountSettings(this.game.ui, {
            username: this.client.auth?.username,
            character: this.character,
            saveLabel: this.saveLabel(),
          });
          return true;

        case 'online-change-password': {
          const { current_password, new_password } = JSON.parse(value);
          try {
            const res = await this.client.changePassword(current_password, new_password);
            this.client.forgetAuth();
            this._closeSession();
            this.showTitle(res.message);
          } catch (err) {
            renderAccountSettings(this.game.ui, {
              username: this.client.auth?.username, character: this.character, saveLabel: this.saveLabel(), error: err.message,
            });
          }
          return true;
        }

        case 'online-reset-character':
          try {
            this.killTickets = [];
            const res = await this._serial(() => this.client.resetCharacter(value));
            this.character = res.character;
            this.saveVersion = res.character.save_version;
            const st = cleanStateFromServer(res.character);
            this.game.start(st);
            this.lastSavedDigest = this._computeDigest();
            this.updateHudIdentity();
            this.game.emit('캐릭터가 초기화되었습니다. 처음부터 다시 시작합니다.');
          } catch (err) {
            renderAccountSettings(this.game.ui, {
              username: this.client.auth?.username, character: this.character, saveLabel: this.saveLabel(), error: err.message,
            });
          }
          return true;

        case 'online-request-delete':
          try {
            const res = await this.client.requestDelete(value);
            this.client.forgetAuth();
            this._closeSession();
            this.showTitle(res.message);
          } catch (err) {
            renderAccountSettings(this.game.ui, {
              username: this.client.auth?.username, character: this.character, saveLabel: this.saveLabel(), error: err.message,
            });
          }
          return true;
      }
    } catch (err) {
      this._handleFatalError(err);
      return true;
    }
    return false;
  }

  /** 버튼을 연달아 눌러도 접속은 한 번만 시작한다(두 번째 접속이 첫 번째를 끊어 버리지 않게). */
  enterGameSession(options) {
    this._entering ??= this._enterGameSession(options).finally(() => { this._entering = null; });
    return this._entering;
  }

  async _enterGameSession({ autoBoot = false } = {}) {
    try {
      this.sessionBlocked = false;
      this.disconnected = false;
      const res = await this.client.startGameSession();
      if (this.offline) { this.client.endGameSession(res.session_token).catch(() => {}); return; }
      this._closeSession();
      this.sessionToken = res.session_token;
      this.touchActivity();

      if (!res.character) {
        if (res.draft) {
          this.draft = res.draft;
          this.deptChoice = { affiliation: res.draft.affiliation, combatDept: res.draft.combat_department };
          renderNicknameSetup(this.game.ui, { draft: this.draft });
        } else {
          this.deptChoice = { affiliation: '', combatDept: 'machine' };
          renderOnlineDepartments(this.game.ui, this.deptChoice);
        }
        return;
      }

      this.character = res.character;
      this._launchCharacter(res.character, false);

      // Claim any pending admin-granted rewards automatically
      if (res.unclaimed_rewards > 0) {
        const claimed = await this._serial(() => this.client.claimRewards(this.sessionToken));
        if (claimed?.claimed?.length) {
          this._applyServerCharacter(claimed.character);
          const names = claimed.claimed.map(c => c.title).join(', ');
          this.game.emit(`운영 보상을 수령했습니다: ${names}`);
        }
      }
    } catch (err) {
      if (err.code === 'UNAUTHORIZED') {
        this.client.forgetAuth();
        this.showTitle(autoBoot ? '' : err.message);
      } else if (err.code === 'MAINTENANCE_MODE') {
        this.serviceStatus.maintenance_mode = true;
        this.serviceStatus.maintenance_message = err.message;
        this.showTitle();
      } else {
        this.showTitle(err.message);
      }
    }
  }

  _launchCharacter(character, isBrandNew) {
    this.saveVersion = character.save_version || 1;
    const st = cleanStateFromServer(character);
    this.game.admin = false;
    this.game.start(st);
    this.lastSavedDigest = this._computeDigest();
    this.lastSavedAt = character.updated_at || new Date().toISOString();
    this.updateStatusBar('클라우드 연결됨', 'ok');
    this.updateHudIdentity();
    if (isBrandNew) this.game.ui.gameIntro?.();
  }

  updateHudIdentity() {
    const ch = this.character;
    if (!ch) return;
    const nameEl = document.querySelector('#playername');
    const avatarEl = document.querySelector('#playeravatar');
    const deptEl = document.querySelector('#department');
    const lvEl = document.querySelector('#playerlevel');
    if (nameEl) nameEl.textContent = ch.nickname;
    if (avatarEl) avatarEl.textContent = ch.nickname.slice(0, 1);
    if (deptEl) deptEl.textContent = affiliationName(ch.affiliation);
    if (lvEl) {
      const p = levelProgress(ch.total_xp);
      lvEl.textContent = `Lv.${ch.level} · 전투력 ${Number(ch.combat_power || 0).toLocaleString()} (${p.current}/${p.need} XP)`;
    }
  }

  /** 같은 기록을 고치는 요청은 한 번에 하나씩 순서대로 보낸다. 그래야 저장 버전이 어긋나지 않는다. */
  _serial(run) {
    const next = this._queue.then(run);
    this._queue = next.catch(() => {});
    return next;
  }

  _applyServerCharacter(character) {
    if (!character) return;
    this.character = character;
    this.saveVersion = character.save_version;
    const s = this.game.state;
    const gs = character.game_state || {};
    // Sync authoritative server fields into live state without resetting live monsters/NPCs/animations!
    s.inventory = structuredClone(gs.inventory || []);
    s.equipment = gs.equipment ?? null;
    s.armor = gs.armor ?? null;
    s.helmet = gs.helmet ?? null;
    s.gearSeq = gs.gearSeq ?? s.gearSeq ?? 0;
    s.wornUid = structuredClone(gs.wornUid || {});
    s.proficiencies = structuredClone(gs.proficiencies || s.proficiencies);
    s.growth = structuredClone(gs.growth || s.growth);
    s.quests = structuredClone(gs.quests || s.quests);
    s.stats.kills = character.kills;
    if (gs.stats) {
      s.stats.classes = gs.stats.classes ?? s.stats.classes;
      s.stats.meals = gs.stats.meals ?? s.stats.meals;
      // 방금 들어가 본 곳은 아직 서버에 없을 수 있으므로 합친다.
      if (Array.isArray(gs.stats.found)) s.stats.found = [...new Set([...gs.stats.found, ...(s.stats.found || [])])];
    }
    if (gs.story) s.story.bossDefeated = !!gs.story.bossDefeated;
    if (gs.flags) s.flags = { ...s.flags, ...gs.flags };
    s.onlineLevel = character.level;
    s.onlineXp = character.total_xp;
    s.onlineCombatPower = character.combat_power;
    s.onlineExplorationRate = Number(character.exploration_rate || 0);
    this.lastSavedAt = character.updated_at || new Date().toISOString();
    this.updateHudIdentity();
    this.updateStatusBar('저장됨', 'ok');
  }

  _rememberPatch(digest) {
    this.lastSavedDigest = digest;
    this.lastPatchAt = Date.now();
    clearTimeout(this._saveTimer);
    this._saveTimer = null;
  }

  _buildSafePatch() {
    const s = this.game.state;
    const safeFlags = {};
    for (const [k, v] of Object.entries(s.flags || {})) {
      if (k === 'homeroomNotice' || k === 'partyStarted' || k.startsWith('afterSchool:')) safeFlags[k] = v;
    }
    return {
      day: s.day,
      time: Math.round(s.time * 10) / 10,
      scene: s.scene,
      player: {
        x: Math.round(s.player.x * 10) / 10,
        y: Math.round(s.player.y * 10) / 10,
        hp: Math.round(s.player.hp),
        facing: { x: Math.round((s.player.facing?.x || 0) * 100) / 100, y: Math.round((s.player.facing?.y || -1) * 100) / 100 },
      },
      returnEntrance: s.returnEntrance || null,
      story: { ended: !!s.story.ended, party: !!s.story.party },
      kicks: s.stats.kicks || 0,
      found: s.stats.found || [],
      flags: safeFlags,
    };
  }

  _computeDigest() {
    const p = this._buildSafePatch();
    return JSON.stringify({
      day: p.day,
      timeBucket: Math.floor(p.time / 5),
      scene: p.scene,
      x: Math.round(p.player.x),
      y: Math.round(p.player.y),
      hp: p.player.hp,
      ended: p.story.ended,
      kicks: p.kicks,
      found: p.found,
      flags: p.flags,
    });
  }

  /**
   * 위치·시간 저장. force 가 아니면 바뀐 것이 없을 때 건너뛰고, 직전 저장 뒤 saveGapMs 안이면 조금 미뤄 한 번에 저장한다.
   */
  async saveNow({ force = false } = {}) {
    if (!this.sessionToken || !this.game.state || this.sessionBlocked) return false;
    if (this.disconnected || (typeof navigator !== 'undefined' && navigator.onLine === false)) return false;
    if (!force) {
      if (this._computeDigest() === this.lastSavedDigest) return true; // Never repeat unchanged saves!
      const wait = this.lastPatchAt + ONLINE_CONFIG.saveGapMs - Date.now();
      if (wait > 0) {
        this._saveTimer ??= setTimeout(() => { this._saveTimer = null; this.saveNow(); }, wait);
        return true;
      }
    }
    if (this.killTickets.length) return this._flushKills();   // 처치 정산이 위치 저장까지 함께 나른다

    this.updateStatusBar('저장 중...', 'saving');
    try {
      await this._serial(async () => {
        if (!this.sessionToken) return;
        const digest = this._computeDigest();
        const res = await this.client.saveProgress(this.sessionToken, this.saveVersion, this._buildSafePatch());
        this.saveVersion = res.save_version;
        this._rememberPatch(digest);
        this.lastSavedAt = res.saved_at;
        if (this.character) {
          const { level, total_xp, combat_power, exploration_rate, save_version } = res;
          Object.assign(this.character, { level, total_xp, combat_power, exploration_rate, save_version });
          Object.assign(this.game.state, { onlineLevel: level, onlineXp: total_xp, onlineCombatPower: combat_power, onlineExplorationRate: Number(exploration_rate || 0) });
          this.updateHudIdentity();
        }
      });
      this.updateStatusBar('저장됨', 'ok');
      return true;
    } catch (err) {
      this.updateStatusBar('저장 실패', 'err');
      this._handleFatalError(err);
      return false;
    }
  }

  /** 창을 닫거나 다른 앱으로 넘어갈 때. 응답을 기다릴 수 없으므로 줄을 서지 않고 바로 보낸다. */
  _saveOnLeave() {
    if (!this.isActivePlay()) return;
    const digest = this._computeDigest();
    const tickets = this.killTickets.slice(0, KILL_BATCH);
    if (!tickets.length && digest === this.lastSavedDigest) return;
    const options = { keepalive: true };
    const patch = this._buildSafePatch();
    if (!tickets.length) {
      this.lastSavedDigest = digest;
      this._serial(() => this.client.saveProgress(this.sessionToken, this.saveVersion, patch, options)
        .then(res => { this.saveVersion = res.save_version; this.lastPatchAt = Date.now(); })
        .catch(err => { this.lastSavedDigest = ''; this._handleFatalError(err); }));
      return;
    }
    this._flushKills(options);
  }

  // Server-authoritative Combat Hooks
  onCombatEngage(monster) {
    if (!this.isActivePlay() || !monster || this.combatMap.has(monster)) return;
    const entry = { startedAt: Date.now() };
    entry.promise = this.client.combatStart(this.sessionToken, monster.kind, !!monster.dungeon)
      .then(res => res.ticket)
      .catch(err => { this._handleFatalError(err); return null; });
    this.combatMap.set(monster, entry);
  }

  async onMonsterDefeated(monster) {
    if (!this.isActivePlay() || !monster) return;
    this.onCombatEngage(monster);
    const entry = this.combatMap.get(monster);
    this.combatMap.delete(monster);   // 같은 몬스터 객체가 다시 나타나면 새 전투로 센다
    const session = this.sessionToken;
    const ticket = await entry.promise;
    if (!ticket) return;
    const minWait = monster.kind === 'boss' ? 5050 : 320;
    const elapsed = Date.now() - entry.startedAt;
    if (elapsed < minWait) await new Promise(r => setTimeout(r, minWait - elapsed));
    if (this.sessionToken !== session) return;
    if (!this.killTickets.length) this.firstKillAt = Date.now();
    this.killTickets.push(ticket);
    if (monster.kind === 'boss' || this.killTickets.length >= KILL_BATCH) this._flushKills();
    else this._scheduleKillFlush();
  }

  /** 마지막 처치 뒤 잠깐 기다렸다가 모아서 정산한다. 계속 싸우는 중이어도 killFlushMaxMs 를 넘기지 않는다. */
  _scheduleKillFlush() {
    clearTimeout(this._killTimer);
    const latest = this.firstKillAt + ONLINE_CONFIG.killFlushMaxMs - Date.now();
    this._killTimer = setTimeout(() => this._flushKills(), Math.max(0, Math.min(ONLINE_CONFIG.killFlushMs, latest)));
  }

  _flushKills(options) {
    clearTimeout(this._killTimer);
    return this._serial(async () => {
      const tickets = this.killTickets.splice(0, KILL_BATCH);
      if (!tickets.length || !this.sessionToken) return true;
      const digest = this._computeDigest();
      let res;
      try {
        res = await this.client.combatComplete(this.sessionToken, tickets, this._buildSafePatch(), options);
      } catch (err) {
        // 서버에 닿지 못했을 수 있는 오류면 표를 돌려놓는다. 이미 정산된 표는 서버가 두 번 주지 않는다.
        if (['NETWORK_ERROR', 'SERVER_BUSY', 'SERVER_ERROR', 'TOO_FAST'].includes(err.code) && this.sessionToken) {
          this.killTickets.unshift(...tickets);
          this.firstKillAt = Date.now();
          if (err.code !== 'NETWORK_ERROR') this._scheduleKillFlush();
        }
        this._handleFatalError(err);
        return false;
      }
      this._applyServerCharacter(res.character);
      const accepted = res.results.filter(r => r.ok).length;
      if (accepted) this._rememberPatch(digest);
      this._announceReward(res, accepted);
      if (this.killTickets.length) { this.firstKillAt = Date.now(); this._scheduleKillFlush(); }
      return true;
    });
  }

  _announceReward({ results, reward }, accepted) {
    if (accepted) {
      const parts = [accepted > 1 ? `${accepted}마리 처치 · 경험치 +${reward.xp}` : `경험치 +${reward.xp}`];
      if (reward.shop_points) parts.push(`상점 포인트 +${reward.shop_points}`);
      if (reward.chung_coins) parts.push(`충공 코인 +${reward.chung_coins}`);
      if (reward.items?.length) parts.push(`장비 획득: ${reward.items.map(id => ITEMS[id]?.name || id).join(', ')}`);
      if (reward.leveled_up) parts.push(`레벨 업! Lv.${reward.new_level}`);
      this.game.emit(parts.join(' · '));
    } else if (results.some(r => r.code === 'ABNORMAL_COMBAT_TIME')) {
      this.game.emit('전투가 너무 빨리 끝나 보상이 인정되지 않았습니다.');
    }
  }

  // Server-authoritative gameplay mutations
  async shopBuy(kind, itemId, count) {
    try {
      const res = await this._serial(() => this.client.shopBuy(this.sessionToken, kind, itemId, count));
      this._applyServerCharacter(res.character);
      return { success: true, message: kind === 'coin' ? `충공 코인 ${count}개를 구매했습니다.` : `${ITEMS[itemId]?.name || '장비'}을(를) 구매했습니다.` };
    } catch (err) {
      this._handleFatalError(err);
      return { success: false, message: err.message };
    }
  }

  async shopSell(gearUid) {
    try {
      const res = await this._serial(() => this.client.shopSell(this.sessionToken, gearUid));
      this._applyServerCharacter(res.character);
      return { success: true, message: `장비를 ${res.price}포인트에 판매했습니다.` };
    } catch (err) {
      this._handleFatalError(err);
      return { success: false, message: err.message };
    }
  }

  async equipItem(gearUid) {
    try {
      const res = await this._serial(() => this.client.equipItem(this.sessionToken, gearUid));
      this._applyServerCharacter(res.character);
      return true;
    } catch (err) {
      this._handleFatalError(err);
      return false;
    }
  }

  async useItem(itemId) {
    try {
      const res = await this._serial(() => this.client.useItem(this.sessionToken, itemId));
      this._applyServerCharacter(res.character);
      const { player } = this.game.state;
      player.hp = Math.min(player.maxHp, player.hp + res.healed);
      return true;
    } catch (err) {
      this._handleFatalError(err);
      return false;
    }
  }

  async enhanceEquipped(slot) {
    try {
      const res = await this._serial(() => this.client.enhanceEquipped(this.sessionToken, slot));
      this._applyServerCharacter(res.character);
      return {
        ok: true, success: res.success, slot: res.slot, id: res.id, from: res.from, level: res.level, cost: res.cost,
        message: res.success ? `강화 성공! ${ITEMS[res.id]?.name || ''} +${res.level}` : `강화 실패 · +${res.level} 단계 유지`,
      };
    } catch (err) {
      this._handleFatalError(err);
      return { ok: false, message: err.message };
    }
  }

  async completeHomeroom() {
    try {
      const res = await this._serial(() => this.client.completeHomeroom(this.sessionToken));
      this._applyServerCharacter(res.character);
      return true;
    } catch (err) {
      this._handleFatalError(err);
      return false;
    }
  }

  async completeTour(placeId) {
    try {
      const res = await this._serial(() => this.client.completeTour(this.sessionToken, placeId));
      this._applyServerCharacter(res.character);
      return res;
    } catch (err) {
      this._handleFatalError(err);
      return null;
    }
  }

  async recordActivity(kind, key, skill = null) {
    try {
      const res = await this._serial(() => this.client.recordActivity(this.sessionToken, kind, key, skill));
      this._applyServerCharacter(res.character);
      if (kind === 'meal' && !res.already_done) this.game.state.player.hp = this.game.state.player.maxHp;
      return res;
    } catch (err) {
      this._handleFatalError(err);
      return null;
    }
  }

  async openRankings() {
    try {
      const data = await this.client.getRankings(this.rankView.scope, this.rankView.category, this.rankView.weekStart);
      renderRankings(this.game.ui, data, this.rankView);
    } catch (err) {
      this._handleFatalError(err);
    }
  }

  async logout() {
    if (this.sessionToken && this.game.running) {
      try { await this.saveNow({ force: true }); } catch {}
      try { if (this.sessionToken) await this.client.endGameSession(this.sessionToken); } catch {}
    }
    this.client.forgetAuth();
    this._closeSession();
    this.character = null;
    this.sessionBlocked = false;
    this.disconnected = false;
    this.showOfflineOverlay(false);
    this.showTitle();
  }

  _handleFatalError(err) {
    if (!err) return;
    const fatalCodes = ['SESSION_SUPERSEDED', 'SESSION_IDLE_TIMEOUT', 'SAVE_VERSION_CONFLICT', 'MAINTENANCE_MODE', 'ACCOUNT_BANNED', 'UNAUTHORIZED'];
    if (fatalCodes.includes(err.code)) {
      if (!this.sessionToken) return;   // 이미 끝난 접속의 늦은 응답(혼자 하기로 넘어간 뒤 등)
      this.sessionBlocked = true;
      this.game.running = false;
      this.disconnected = false;
      this.showOfflineOverlay(false);
      this._closeSession();
      document.querySelector('#hud').hidden = true;
      renderSessionBlockedModal(this.game.ui, {
        title: err.code === 'MAINTENANCE_MODE' ? '서버 점검 안내'
          : err.code === 'SESSION_SUPERSEDED' ? '다른 기기에서 접속됨'
          : err.code === 'SAVE_VERSION_CONFLICT' ? '최신 데이터 동기화 필요'
          : '접속이 종료되었습니다',
        message: err.message,
        canReconnect: err.code !== 'ACCOUNT_BANNED' && err.code !== 'UNAUTHORIZED',
      });
    } else if (err.code === 'NETWORK_ERROR' && this.sessionToken && this.game.running) {
      this.disconnected = true;
      this.showOfflineOverlay(true);
      this.updateStatusBar('연결 끊김', 'offline');
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = setTimeout(() => this._reconnect(), 5000);
    } else {
      this.game.emit(err.message || '요청 처리 중 오류가 발생했습니다.');
    }
  }
}
