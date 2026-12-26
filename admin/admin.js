import { ONLINE_CONFIG, AFFILIATIONS, affiliationName } from '../src/online-config.js';
import { ITEMS } from '../src/inventory.js';

const TOKEN_KEY = 'chmr-online:admin-token:v1';
const ADMIN_INFO_KEY = 'chmr-online:admin-info:v1';
const root = document.querySelector('#admin-root');
const toastEl = document.querySelector('#admin-toast');

const state = {
  token: sessionStorage.getItem(TOKEN_KEY) || '',
  admin: JSON.parse(sessionStorage.getItem(ADMIN_INFO_KEY) || 'null'),
  tab: 'dashboard',
  initialized: true,
  setupReady: true,
  bootstrapResult: null,
  data: {},
  playerQuery: '',
  rankScope: 'all',
  rankCat: 'level',
  error: '',
};

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtTime = iso => iso ? new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }) : '-';

let toastTimer;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3500);
}

async function api(action, body = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const res = await fetch(ONLINE_CONFIG.adminApiUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify({ action, ...body }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (data.code === 'ADMIN_UNAUTHORIZED') {
      state.token = '';
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(ADMIN_INFO_KEY);
    }
    throw new Error(data.error || `요청 실패 (${res.status})`);
  }
  return data;
}

async function loadTab(tab = state.tab) {
  state.tab = tab;
  state.error = '';
  render();
  try {
    if (tab === 'dashboard') state.data.dashboard = await api('dashboard');
    else if (tab === 'players') state.data.players = (await api('players', { q: state.playerQuery, limit: 40 })).players;
    else if (tab === 'devices') {
      const d = await api('devices');
      state.data.devices = d.devices;
      state.data.deviceDefault = d.default_limit;
    }
    else if (tab === 'rankings') state.data.rankings = await api('rankings', { scope: state.rankScope, category: state.rankCat });
    else if (tab === 'rewards') {
      const [r, p] = await Promise.all([api('rewards-list'), api('players', { limit: 50 })]);
      state.data.grants = r.grants;
      state.data.players = p.players;
    } else if (tab === 'notices') state.data.notices = (await api('notices-list')).notices;
    else if (tab === 'settings') state.data.dashboard = await api('dashboard');
    else if (tab === 'audit') state.data.audit = (await api('audit-logs', { limit: 60 })).logs;
  } catch (e) {
    state.error = e.message;
  }
  render();
}

function renderAuth() {
  if (!state.initialized) {
    root.innerHTML = `
      <div class="auth-wrap"><div class="auth-card">
        <h1>CHMR Online 관리자 초기 설정</h1>
        <p class="sub">최초 1회 관리자 계정을 등록합니다. 일반 게임 계정과 완전히 분리됩니다.</p>
        ${state.setupReady ? '' : '<div class="err">서버에 관리자 설정 코드(ADMIN_SETUP_CODE, 8자 이상)를 먼저 넣어 주세요. 넣기 전에는 관리자를 만들 수 없습니다.</div>'}
        ${state.error ? `<div class="err">${esc(state.error)}</div>` : ''}
        <form id="f-boot" class="stack" autocomplete="off">
          <label>설정 코드 (서버의 ADMIN_SETUP_CODE 값)<input id="b-code" type="password" required></label>
          <label>관리자 이메일<input id="b-email" type="email" required placeholder="admin@school.kr"></label>
          <label>표시 이름<input id="b-name" type="text" required value="운영 관리자"></label>
          <label>관리자 비밀번호 (10자리 이상)<input id="b-pw" type="password" minlength="10" required></label>
          <button type="submit" class="primary">초기 관리자 계정 생성</button>
        </form>
      </div></div>`;
    root.querySelector('#f-boot').onsubmit = async e => {
      e.preventDefault();
      state.error = '';
      try {
        await api('bootstrap', {
          setup_code: root.querySelector('#b-code').value,
          email: root.querySelector('#b-email').value,
          display_name: root.querySelector('#b-name').value,
          password: root.querySelector('#b-pw').value,
        });
        state.initialized = true;
        toast('초기 관리자 계정이 생성되었습니다. 이메일과 비밀번호로 로그인하세요.');
      } catch (err) { state.error = err.message; }
      render();
    };
    return;
  }

  root.innerHTML = `
    <div class="auth-wrap"><div class="auth-card">
      <h1>CHMR Online 관리자 로그인</h1>
      <p class="sub">관리자 전용 이메일과 비밀번호로 로그인합니다.</p>
      ${state.error ? `<div class="err">${esc(state.error)}</div>` : ''}
      <form id="f-login" class="stack">
        <label>관리자 이메일<input id="l-email" type="email" required></label>
        <label>비밀번호<input id="l-pw" type="password" required></label>
        <button type="submit" class="primary">관리자 로그인</button>
      </form>
      <p class="sub" style="margin-top:14px"><a href="/">← CHMR Online 게임으로 돌아가기</a></p>
    </div></div>`;
  root.querySelector('#f-login').onsubmit = async e => {
    e.preventDefault();
    state.error = '';
    try {
      const res = await api('login', {
        email: root.querySelector('#l-email').value,
        password: root.querySelector('#l-pw').value,
      });
      state.token = res.admin_token;
      state.admin = res.admin;
      sessionStorage.setItem(TOKEN_KEY, state.token);
      sessionStorage.setItem(ADMIN_INFO_KEY, JSON.stringify(state.admin));
      await loadTab('dashboard');
    } catch (err) {
      state.error = err.message;
      render();
    }
  };
}

function usageMeter(label, pct, detail, source) {
  const cls = pct >= 95 ? 'danger' : pct >= 70 ? 'warn' : '';
  return `<div style="margin-bottom:10px">
    <div class="row" style="justify-content:space-between"><strong>${esc(label)}</strong><span>${pct}% <small class="badge">${esc(source)}</small></span></div>
    <div class="meter ${cls}"><i style="width:${Math.min(100, pct)}%"></i></div>
    <small style="color:var(--muted)">${esc(detail)}</small>
  </div>`;
}

function renderTabBody() {
  if (state.tab === 'dashboard') {
    const d = state.data.dashboard;
    if (!d) return '<p>불러오는 중...</p>';
    const m = d.metrics, u = d.usage, s = d.settings;
    return `
      <div class="cards">
        <div class="card kpi"><small>전체 가입 계정</small><strong>${m.total_accounts} / ${s.max_accounts}</strong></div>
        <div class="card kpi"><small>오늘(24h) 접속자</small><strong>${m.today_active}</strong></div>
        <div class="card kpi"><small>현재 유효 게임 세션</small><strong>${m.active_sessions}</strong></div>
        <div class="card kpi"><small>평균 캐릭터 레벨</small><strong>Lv.${m.average_level}</strong></div>
      </div>
      <div class="card">
        <h3>오늘의 무료 사용량 (${s.usage_warn_pct}% 경고 · ${s.usage_block_signup_pct}% 가입중단 · ${s.usage_block_session_pct}% 신규접속 제한)</h3>
        ${usageMeter('Firebase 저장 횟수', u.write_pct, `약 ${u.writes.toLocaleString()}회 / 하루 ${u.write_quota.toLocaleString()}회`, '추정치')}
        ${usageMeter('Firebase 읽기 횟수', u.read_pct, `약 ${u.reads.toLocaleString()}회 / 하루 ${u.read_quota.toLocaleString()}회`, '추정치')}
        <p class="sub">미국 태평양 시각 자정(한국 시각 오후 4~5시)에 0으로 돌아갑니다. 정확한 값은 Firebase 콘솔의 사용량 화면에서 볼 수 있습니다.</p>
        <div class="row">
          <span class="badge ${s.maintenance_mode ? 'danger' : 'ok'}">점검 모드: ${s.maintenance_mode ? '활성' : '비활성'}</span>
          <span class="badge ${s.signup_enabled && !u.signup_blocked ? 'ok' : 'warn'}">신규 가입: ${s.signup_enabled && !u.signup_blocked ? '허용' : '중단됨'}</span>
          <span class="badge ${u.warn_triggered ? 'warn' : 'ok'}">사용량 경보: ${u.session_blocked ? '신규접속 제한' : u.signup_blocked ? '가입중단' : u.warn_triggered ? '경고' : '정상'}</span>
        </div>
      </div>
      <div class="card">
        <h3>최근 이상 활동 감지 (${d.recent_anomalies.length}건)</h3>
        <div class="table-wrap"><table>
          <thead><tr><th>시각</th><th>유형</th><th>심각도</th><th>기기</th><th>상세</th></tr></thead>
          <tbody>${d.recent_anomalies.length ? d.recent_anomalies.map(a => `
            <tr><td>${esc(fmtTime(a.created_at))}</td><td>${esc(a.event_type)}</td><td><span class="badge ${a.severity === 'high' ? 'danger' : a.severity === 'warn' ? 'warn' : ''}">${esc(a.severity)}</span></td><td><code>${esc((a.device_id || '').slice(0, 14))}</code></td><td><code>${esc(JSON.stringify(a.details))}</code></td></tr>
          `).join('') : '<tr><td colspan="5">감지된 이상 활동이 없습니다.</td></tr>'}</tbody>
        </table></div>
      </div>`;
  }

  if (state.tab === 'players') {
    const list = state.data.players || [];
    return `
      <div class="card">
        <form id="f-psearch" class="row">
          <input id="p-q" style="max-width:300px" value="${esc(state.playerQuery)}" placeholder="아이디 또는 닉네임 검색">
          <button type="submit" class="primary">검색</button>
        </form>
      </div>
      <div class="card"><div class="table-wrap"><table>
        <thead><tr><th>아이디 / 닉네임</th><th>소속 / 레벨 / 전투력</th><th>상태</th><th>최근 접속</th><th>관리 작업</th></tr></thead>
        <tbody>${list.map(p => {
          const c = p.character;
          return `<tr>
            <td><strong>${esc(p.username)}</strong><br><small>${c ? esc(c.nickname) : '(캐릭터 미생성)'}</small></td>
            <td>${c ? `${esc(affiliationName(c.affiliation))} · Lv.${c.level} · 전투력 ${c.combat_power}<br><small>처치 ${c.kills} · 탐험 ${c.exploration_rate}% · ${c.shop_points}P / ${c.chung_coins}코인</small>` : '-'}</td>
            <td><span class="badge ${p.status === 'active' ? 'ok' : p.status === 'banned' ? 'danger' : 'warn'}">${esc(p.status)}</span>${p.ban_reason ? `<br><small>${esc(p.ban_reason)}</small>` : ''}</td>
            <td>${esc(fmtTime(p.last_login_at))}</td>
            <td class="row">
              ${p.status === 'banned'
                ? `<button data-p-op="unban" data-uid="${esc(p.user_id)}">제재 해제</button>`
                : `<button class="danger" data-p-op="ban" data-uid="${esc(p.user_id)}">제재</button>`}
              <button data-p-op="kick-session" data-uid="${esc(p.user_id)}">세션 종료</button>
              ${c ? `<button data-p-op="reset-character" data-uid="${esc(p.user_id)}">초기화</button><button data-p-op="change-department" data-uid="${esc(p.user_id)}">학과 변경</button>` : ''}
            </td>
          </tr>`;
        }).join('') || '<tr><td colspan="5">검색 결과가 없습니다.</td></tr>'}</tbody>
      </table></div></div>`;
  }

  if (state.tab === 'devices') {
    const devs = state.data.devices || [];
    return `<div class="card"><h3>기기 및 계정 연결 관리 (${devs.length}대)</h3>
      <div class="table-wrap"><table>
        <thead><tr><th>기기 ID</th><th>슬롯 사용</th><th>정책</th><th>연결된 계정</th><th>설정</th></tr></thead>
        <tbody>${devs.map(d => `
          <tr>
            <td><code>${esc(d.device_id)}</code></td>
            <td><strong>${d.active_slots}</strong> / ${d.exception_approved ? '무제한(예외)' : d.custom_account_limit || (d.is_public_computer ? 30 : state.data.deviceDefault)}</td>
            <td>
              ${d.is_public_computer ? '<span class="badge ok">학교 공용 PC</span> ' : ''}
              ${d.exception_approved ? '<span class="badge warn">예외 승인</span>' : ''}
              ${d.exception_note ? `<br><small>${esc(d.exception_note)}</small>` : ''}
            </td>
            <td>${d.accounts.map(a => `<div class="row" style="margin-bottom:4px"><span>${esc(a.username)} ${a.slot_active ? '<span class="badge ok">활성</span>' : '<span class="badge">해제됨</span>'}</span>${a.slot_active ? `<button data-dev-release="${esc(d.device_id)}|${esc(a.username)}">슬롯 해제</button>` : ''}</div>`).join('')}</td>
            <td class="row">
              <button data-dev-toggle="public" data-dev="${esc(d.device_id)}" data-cur="${d.is_public_computer}">${d.is_public_computer ? '공용 PC 해제' : '공용 PC 등록'}</button>
              <button data-dev-toggle="exc" data-dev="${esc(d.device_id)}" data-cur="${d.exception_approved}">${d.exception_approved ? '예외 해제' : '예외 승인'}</button>
            </td>
          </tr>
        `).join('') || '<tr><td colspan="5">등록된 기기가 없습니다.</td></tr>'}</tbody>
      </table></div></div>`;
  }

  if (state.tab === 'rankings') {
    const r = state.data.rankings || { entries: [] };
    const cats = state.rankScope === 'weekly'
      ? [['xp_gained', '주간 XP'], ['power_gained', '전투력 증가'], ['kills_gained', '처치 증가'], ['explore_gained', '탐험 증가']]
      : [['level', '레벨'], ['combat_power', '전투력'], ['kills', '처치'], ['exploration', '탐험률']];
    return `<div class="card">
      <div class="row" style="justify-content:space-between;margin-bottom:10px">
        <div class="row">
          <button class="${state.rankScope === 'all' ? 'primary' : ''}" data-r-scope="all">전체</button>
          <button class="${state.rankScope === 'weekly' ? 'primary' : ''}" data-r-scope="weekly">주간</button>
          ${cats.map(([k, l]) => `<button class="${state.rankCat === k ? 'primary' : ''}" data-r-cat="${k}">${l}</button>`).join('')}
        </div>
        <button id="r-force-refresh" class="primary">지금 즉시 재집계</button>
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>순위</th><th>닉네임</th><th>소속</th><th>레벨</th><th>점수</th><th>달성 시각</th></tr></thead>
        <tbody>${r.entries.map(e => `<tr><td>${e.rank}</td><td><strong>${esc(e.nickname)}</strong></td><td>${esc(affiliationName(e.affiliation))}</td><td>Lv.${e.level}</td><td>${e.score}</td><td>${esc(fmtTime(e.achieved_at))}</td></tr>`).join('') || '<tr><td colspan="6">집계 데이터가 없습니다.</td></tr>'}</tbody>
      </table></div>
    </div>`;
  }

  if (state.tab === 'rewards') {
    const grants = state.data.grants || [];
    const players = state.data.players || [];
    const itemOpts = Object.entries(ITEMS).map(([id, it]) => `<option value="${esc(id)}">${esc(it.name)} (${esc(it.rarity || '')})</option>`).join('');
    return `
      <div class="card">
        <h3>보상 지급 (같은 양식을 두 번 눌러도 한 번만 지급)</h3>
        <form id="f-grant" class="stack">
          <div class="row">
            <label style="flex:1">지급 대상<select id="g-type"><option value="single">개별 플레이어</option><option value="all">전체 플레이어 (확인 필요)</option></select></label>
            <label style="flex:2">개별 플레이어 선택<select id="g-uid"><option value="">-- 선택 --</option>${players.map(p => `<option value="${esc(p.user_id)}">${esc(p.username)} (${esc(p.character?.nickname || '미생성')})</option>`).join('')}</select></label>
          </div>
          <div class="row">
            <label style="flex:2">보상 제목<input id="g-title" required placeholder="예: 오픈 기념 축하 선물"></label>
            <label style="flex:1">상점 포인트<input id="g-pts" type="number" min="0" value="10"></label>
            <label style="flex:1">충공 코인<input id="g-coins" type="number" min="0" value="5"></label>
          </div>
          <div class="row">
            <label style="flex:2">지급 아이템 (선택)<select id="g-item"><option value="">없음</option>${itemOpts}</select></label>
            <label style="flex:1">수량<input id="g-qty" type="number" min="1" max="10" value="1"></label>
            <label style="flex:2">지급 사유<input id="g-reason" placeholder="감사 로그에 기록됩니다"></label>
          </div>
          <button type="submit" class="primary">보상 지급 실행</button>
        </form>
      </div>
      <div class="card"><h3>최근 지급 이력</h3><div class="table-wrap"><table>
        <thead><tr><th>시각</th><th>대상</th><th>제목</th><th>내용</th><th>사유</th></tr></thead>
        <tbody>${grants.map(g => `<tr><td>${esc(fmtTime(g.created_at))}</td><td><span class="badge">${g.target_type === 'all' ? '전체' : '개별'}</span></td><td>${esc(g.title)}</td><td>${g.shop_points}P / ${g.chung_coins}코인 ${g.item_id ? `/ ${esc(g.item_id)} x${g.item_qty}` : ''}</td><td>${esc(g.reason || '')}</td></tr>`).join('') || '<tr><td colspan="5">이력이 없습니다.</td></tr>'}</tbody>
      </table></div></div>`;
  }

  if (state.tab === 'notices') {
    const notices = state.data.notices || [];
    return `
      <div class="card">
        <h3>새 공지사항 작성</h3>
        <form id="f-notice" class="stack">
          <label>제목<input id="n-title" required></label>
          <label>내용<textarea id="n-content" rows="3" required></textarea></label>
          <div class="row">
            <label style="flex:1">게시 종료 시각 (비우면 무기한)<input id="n-end" type="datetime-local"></label>
            <label style="width:auto"><input id="n-active" type="checkbox" checked style="width:auto"> 즉시 게시</label>
          </div>
          <button type="submit" class="primary">공지 등록</button>
        </form>
      </div>
      <div class="card"><h3>공지 목록</h3><div class="table-wrap"><table>
        <thead><tr><th>상태</th><th>제목</th><th>내용</th><th>게시 기간</th><th>삭제</th></tr></thead>
        <tbody>${notices.map(n => `<tr><td><span class="badge ${n.is_active ? 'ok' : ''}">${n.is_active ? '게시 중' : '비활성'}</span></td><td><strong>${esc(n.title)}</strong></td><td>${esc(n.content)}</td><td>${esc(fmtTime(n.starts_at))} ~ ${esc(fmtTime(n.ends_at))}</td><td><button class="danger" data-n-del="${esc(n.id)}">삭제</button></td></tr>`).join('') || '<tr><td colspan="5">공지사항이 없습니다.</td></tr>'}</tbody>
      </table></div></div>`;
  }

  if (state.tab === 'settings') {
    const s = state.data.dashboard?.settings;
    if (!s) return '<p>불러오는 중...</p>';
    return `
      <div class="card">
        <h3>운영 설정 및 점검 모드</h3>
        <form id="f-settings" class="stack">
          <div class="row">
            <label style="flex:1">최대 가입 계정 수 (최대 ${state.data.dashboard.account_cap})<input id="s-max" type="number" min="1" max="${state.data.dashboard.account_cap}" value="${s.max_accounts}"></label>
            <label style="flex:1">기본 기기당 최대 계정 수<input id="s-devlim" type="number" min="1" value="${s.device_account_limit}"></label>
          </div>
          <div class="row">
            <label style="flex:1">경고 임계치 (%)<input id="s-w" type="number" value="${s.usage_warn_pct}"></label>
            <label style="flex:1">가입중단 임계치 (%)<input id="s-b" type="number" value="${s.usage_block_signup_pct}"></label>
            <label style="flex:1">세션제한 임계치 (%)<input id="s-s" type="number" value="${s.usage_block_session_pct}"></label>
          </div>
          <label class="row" style="width:auto"><input id="s-signup" type="checkbox" ${s.signup_enabled ? 'checked' : ''} style="width:auto"> 신규 계정 가입 허용</label>
          <label class="row" style="width:auto"><input id="s-maint" type="checkbox" ${s.maintenance_mode ? 'checked' : ''} style="width:auto"> <strong>점검 모드 활성화</strong> (가입·접속 차단, 접속 중인 학생도 30초 안에 종료)</label>
          <label>점검 안내 문구<input id="s-mmsg" value="${esc(s.maintenance_message)}"></label>
          <button type="submit" class="primary">운영 설정 저장</button>
        </form>
      </div>
      <div class="card">
        <h3>계정 삭제 유예 만료 일괄 처리</h3>
        <p class="sub">7일 유예 기간이 지난 삭제 신청 계정을 확정 삭제하고 기기 슬롯을 반환합니다.</p>
        <button id="btn-finalize-del">유예 만료 계정 정리 실행</button>
      </div>`;
  }

  if (state.tab === 'audit') {
    const logs = state.data.audit || [];
    return `<div class="card"><h3>관리자 감사 기록 (비밀번호·복구코드·토큰 제외)</h3><div class="table-wrap"><table>
      <thead><tr><th>시각</th><th>관리자</th><th>작업</th><th>대상</th><th>사유</th><th>변경 후</th></tr></thead>
      <tbody>${logs.map(l => `<tr><td>${esc(fmtTime(l.created_at))}</td><td>${esc(l.admin_name)}</td><td><code>${esc(l.action_type)}</code></td><td>${esc(l.target_type)}:${esc((l.target_id || '').slice(0, 12))}</td><td>${esc(l.reason || '')}</td><td><code>${esc(JSON.stringify(l.after_state || {}))}</code></td></tr>`).join('') || '<tr><td colspan="6">기록이 없습니다.</td></tr>'}</tbody>
    </table></div></div>`;
  }
  return '';
}

function bindEvents() {
  root.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => loadTab(b.dataset.tab); });
  const logoutBtn = root.querySelector('#btn-admin-logout');
  if (logoutBtn) logoutBtn.onclick = async () => {
    try { await api('logout'); } catch {}
    state.token = ''; sessionStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(ADMIN_INFO_KEY);
    render();
  };

  const fSearch = root.querySelector('#f-psearch');
  if (fSearch) fSearch.onsubmit = e => { e.preventDefault(); state.playerQuery = root.querySelector('#p-q').value; loadTab('players'); };

  root.querySelectorAll('[data-p-op]').forEach(btn => {
    btn.onclick = async () => {
      const op = btn.dataset.pOp, uid = btn.dataset.uid;
      let extra = {};
      if (op === 'ban') {
        const reason = prompt('제재 사유를 입력하세요:', '운영 정책 위반');
        if (reason === null) return;
        extra.reason = reason;
      } else if (op === 'reset-character') {
        if (!confirm('이 플레이어의 캐릭터를 초기화하시겠습니까?')) return;
        extra.reason = prompt('초기화 사유:', '관리자 초기화') || '관리자 초기화';
      } else if (op === 'change-department') {
        const aff = prompt('새 소속을 입력하세요 (architecture, machine, electric, civil, independent):', 'machine');
        if (!aff) return;
        extra.affiliation = aff.trim();
        if (extra.affiliation === 'independent') {
          extra.combat_department = prompt('무소속 전투 계열 (architecture, machine, electric, civil):', 'machine') || 'machine';
        }
        extra.reason = '관리자 학과 변경';
      }
      try {
        const res = await api('player-action', { user_id: uid, op, ...extra });
        toast(res.message || '완료되었습니다.');
        loadTab('players');
      } catch (err) { toast(err.message); }
    };
  });

  root.querySelectorAll('[data-dev-toggle]').forEach(btn => {
    btn.onclick = async () => {
      const devId = btn.dataset.dev, cur = btn.dataset.cur === 'true', kind = btn.dataset.devToggle;
      const body = kind === 'public' ? { is_public_computer: !cur } : { exception_approved: !cur };
      try {
        const res = await api('device-action', { device_id: devId, op: 'update', ...body, reason: '관리자 기기 정책 변경' });
        toast(res.message);
        loadTab('devices');
      } catch (err) { toast(err.message); }
    };
  });
  root.querySelectorAll('[data-dev-release]').forEach(btn => {
    btn.onclick = async () => {
      if (!confirm('이 기기 슬롯을 해제하시겠습니까?')) return;
      const [device_id, username] = btn.dataset.devRelease.split('|');
      try {
        const res = await api('device-action', { device_id, op: 'release-slot', username, reason: '관리자 슬롯 해제' });
        toast(res.message);
        loadTab('devices');
      } catch (err) { toast(err.message); }
    };
  });

  root.querySelectorAll('[data-r-scope]').forEach(b => { b.onclick = () => { state.rankScope = b.dataset.rScope; state.rankCat = state.rankScope === 'weekly' ? 'xp_gained' : 'level'; loadTab('rankings'); }; });
  root.querySelectorAll('[data-r-cat]').forEach(b => { b.onclick = () => { state.rankCat = b.dataset.rCat; loadTab('rankings'); }; });
  const rRef = root.querySelector('#r-force-refresh');
  if (rRef) rRef.onclick = async () => { state.data.rankings = await api('rankings', { scope: state.rankScope, category: state.rankCat, force_refresh: true }); toast('랭킹을 다시 집계했습니다. 학생 화면에는 5분 안에 보입니다.'); render(); };

  const fGrant = root.querySelector('#f-grant');
  const grantKey = crypto.randomUUID();
  if (fGrant) fGrant.onsubmit = async e => {
    e.preventDefault();
    const target_type = root.querySelector('#g-type').value;
    if (target_type === 'all' && !confirm('⚠️ 전체 플레이어에게 보상을 지급합니다. 정말 실행하시겠습니까?')) return;
    try {
      const res = await api('grant-reward', {
        idempotency_key: grantKey,
        target_type,
        target_user_id: root.querySelector('#g-uid').value || null,
        title: root.querySelector('#g-title').value,
        shop_points: Number(root.querySelector('#g-pts').value || 0),
        chung_coins: Number(root.querySelector('#g-coins').value || 0),
        item_id: root.querySelector('#g-item').value || null,
        item_qty: Number(root.querySelector('#g-qty').value || 1),
        reason: root.querySelector('#g-reason').value,
      });
      toast(res.message);
      loadTab('rewards');
    } catch (err) { toast(err.message); }
  };

  const fNotice = root.querySelector('#f-notice');
  if (fNotice) fNotice.onsubmit = async e => {
    e.preventDefault();
    const endRaw = root.querySelector('#n-end').value;
    try {
      await api('notice-save', {
        title: root.querySelector('#n-title').value,
        content: root.querySelector('#n-content').value,
        is_active: root.querySelector('#n-active').checked,
        ends_at: endRaw ? new Date(endRaw).toISOString() : null,
      });
      toast('공지사항이 등록되었습니다.');
      loadTab('notices');
    } catch (err) { toast(err.message); }
  };
  root.querySelectorAll('[data-n-del]').forEach(b => {
    b.onclick = async () => {
      if (!confirm('공지사항을 삭제할까요?')) return;
      try { await api('notice-delete', { id: b.dataset.nDel }); toast('삭제되었습니다.'); loadTab('notices'); } catch (err) { toast(err.message); }
    };
  });

  const fSet = root.querySelector('#f-settings');
  if (fSet) fSet.onsubmit = async e => {
    e.preventDefault();
    const maint = root.querySelector('#s-maint').checked;
    if (maint && !confirm('점검 모드를 활성화하면 가입과 접속이 차단되고, 지금 접속 중인 학생도 종료됩니다. 계속할까요?')) return;
    try {
      await api('settings-update', {
        max_accounts: Number(root.querySelector('#s-max').value),
        device_account_limit: Number(root.querySelector('#s-devlim').value),
        usage_warn_pct: Number(root.querySelector('#s-w').value),
        usage_block_signup_pct: Number(root.querySelector('#s-b').value),
        usage_block_session_pct: Number(root.querySelector('#s-s').value),
        signup_enabled: root.querySelector('#s-signup').checked,
        maintenance_mode: maint,
        maintenance_message: root.querySelector('#s-mmsg').value,
      });
      toast('운영 설정이 저장되었습니다.');
      loadTab('settings');
    } catch (err) { toast(err.message); }
  };

  const btnFin = root.querySelector('#btn-finalize-del');
  if (btnFin) btnFin.onclick = async () => {
    try {
      const res = await api('finalize-deletions');
      toast(`유예 만료 계정 ${res.deleted_count}건 정리 완료`);
    } catch (err) { toast(err.message); }
  };
}

function render() {
  if (!state.token) { renderAuth(); return; }
  const tabs = [
    ['dashboard', '대시보드'], ['players', '플레이어 관리'], ['devices', '기기 관리'],
    ['rankings', '랭킹 관리'], ['rewards', '보상 지급'], ['notices', '공지사항'],
    ['settings', '운영·점검 설정'], ['audit', '감사 기록'],
  ];
  root.innerHTML = `
    <div class="shell">
      <aside class="sidebar">
        <h2>CHMR Admin</h2>
        <small>${esc(state.admin?.display_name || '관리자')} · 관리자 인증됨</small>
        ${tabs.map(([id, label]) => `<button class="nav-btn ${state.tab === id ? 'active' : ''}" data-tab="${id}">${label}</button>`).join('')}
        <div class="spacer"></div>
        <button class="nav-btn" id="btn-admin-logout">로그아웃</button>
      </aside>
      <main class="main">
        <div class="top-bar">
          <h1>${tabs.find(t => t[0] === state.tab)?.[1] || ''}</h1>
          <a href="/" target="_blank">게임 열기 ↗</a>
        </div>
        ${state.error ? `<div class="err" style="margin-bottom:12px">${esc(state.error)}</div>` : ''}
        ${renderTabBody()}
      </main>
    </div>`;
  bindEvents();
}

(async () => {
  try {
    const st = await api('status');
    state.initialized = !!st.initialized;
    state.setupReady = !!st.setup_ready;
  } catch (err) { state.error = err.message; }
  if (state.token) await loadTab('dashboard');
  else render();
})();
