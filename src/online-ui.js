import { esc, SKILLS } from './ui.js';
import { AFFILIATIONS, affiliationName } from './online-config.js';
import { DEPARTMENTS } from './config.js';
import { ITEMS, RARITY_ORDER } from './inventory.js';
import { equipmentIconHTML } from './equipment-icon.js';
import { loadedPlayerSheets } from './player-sprite.js';
import { dressedSheet } from './outfit-art.js';

const ALL_CATEGORIES = [
  ['level', '레벨'],
  ['combat_power', '전투력'],
  ['kills', '몬스터 처치'],
  ['exploration', '탐험률'],
];

const WEEKLY_CATEGORIES = [
  ['xp_gained', '획득 경험치'],
  ['power_gained', '전투력 증가'],
  ['kills_gained', '처치 증가'],
  ['explore_gained', '탐험 증가'],
];

function formatDateTime(iso) {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch { return String(iso); }
}

function formatScore(category, score) {
  const n = Number(score || 0);
  if (category === 'level') return `Lv.${n}`;
  if (category === 'exploration') return `${n.toFixed(1)}%`;
  if (category === 'kills' || category === 'kills_gained') return `${n.toLocaleString()}마리`;
  if (category === 'xp_gained') return `+${n.toLocaleString()} XP`;
  if (category === 'power_gained') return `+${n.toLocaleString()}`;
  if (category === 'explore_gained') return `+${n}곳`;
  return n.toLocaleString();
}

// 서버 없이 이 컴퓨터에만 저장하는 원래 방식. 서버가 멈춰 있어도 늘 할 수 있다.
const SOLO_BUTTON = '<button type="button" data-action="online-play-offline">로그인 없이 혼자 하기</button>';

export function renderOnlineTitle(ui, { status, error = '', username = '', loggedInUser = null, busy = false }) {
  const maint = status?.maintenance_mode;
  const notices = (status?.notices || []).slice(0, 2);
  const noticeHtml = notices.length
    ? `<div class="online-notice-strip">${notices.map(n => `<div class="notice-pill"><b>공지</b> ${esc(n.title)}</div>`).join('')}</div>`
    : '';

  if (maint) {
    ui.show(`
      <span class="eyebrow">CHMR ONLINE · 서버 점검</span>
      <div class="intro-tag">충주공고 온라인 성장형 RPG</div>
      <h1>충주공고,<br>우리의 일주일.</h1>
      <div class="online-alert warn">
        <strong>현재 서버 점검 중입니다</strong>
        <p>${esc(status.maintenance_message || '점검 완료 후 다시 접속해 주세요.')}</p>
      </div>
      <div class="stack">
        <button class="primary" data-action="online-refresh-status">점검 상태 다시 확인</button>
        ${SOLO_BUTTON}
        <button class="ghost" data-action="help">조작법 살펴보기</button>
      </div>
    `, true);
    return;
  }

  if (loggedInUser) {
    ui.show(`
      <span class="eyebrow">A WEEK AT CHUNGJU TECH · ONLINE</span>
      <div class="intro-tag">충주공고 온라인 성장형 RPG · 클라우드 세이브</div>
      <h1>충주공고,<br>우리의 일주일.</h1>
      ${noticeHtml}
      <div class="online-resume-box">
        <small>자동 로그인 유지 중 (최대 7일)</small>
        <strong>아이디: ${esc(loggedInUser)}</strong>
      </div>
      ${error ? `<p class="online-error" role="alert">${esc(error)}</p>` : ''}
      <div class="stack">
        <button class="primary" data-action="online-resume" ${busy ? 'disabled' : ''}>${busy ? '접속 중...' : '모험 이어하기'}</button>
        <button data-action="online-logout">다른 계정으로 로그인</button>
        ${SOLO_BUTTON}
        <button class="ghost" data-action="help">조작법 살펴보기</button>
      </div>
      <p class="subtle">PC · 태블릿 · 스마트폰에서 같은 계정으로 이어하기 가능</p>
    `, true);
    return;
  }

  ui.show(`
    <span class="eyebrow">A WEEK AT CHUNGJU TECH · ONLINE</span>
    <div class="intro-tag">충주공고 온라인 성장형 RPG · 클라우드 세이브</div>
    <h1>충주공고,<br>우리의 일주일.</h1>
    <p class="intro">종이 울려도, 이야기는 계속된다.<br>아이디와 비밀번호만으로 바로 시작하고<br>어느 기기에서든 이어서 성장하세요.</p>
    ${noticeHtml}
    <form id="online-login-form" class="online-form" autocomplete="off">
      <label class="online-field">
        <span>아이디 <small>영문 소문자·숫자 4~20자</small></span>
        <input id="ol-username" name="username" type="text" inputmode="ascii" autocapitalize="none" spellcheck="false" maxlength="20" placeholder="예: chmr2026" value="${esc(username)}" required>
      </label>
      <label class="online-field">
        <span>비밀번호 <small>8자리 이상</small></span>
        <input id="ol-password" name="password" type="password" minlength="8" maxlength="128" placeholder="8자리 이상 입력" required>
      </label>
      ${error ? `<p class="online-error" role="alert">${esc(error)}</p>` : ''}
      <div class="stack">
        <button type="submit" class="primary" ${busy ? 'disabled' : ''}>${busy ? '확인 중...' : '모험 시작'}</button>
        ${SOLO_BUTTON}
        <div class="row">
          <button type="button" data-action="online-recover-open">계정 복구</button>
          <button type="button" class="ghost" data-action="help">조작법</button>
        </div>
      </div>
    </form>
    <p class="subtle online-footnote">처음 입력한 아이디는 확인 후 새 계정으로 생성됩니다 · 한 기기당 최대 3개 계정 연결<br>혼자 하기는 이 브라우저에만 저장되며 랭킹에 오르지 않습니다.<br>이메일·실명·학번 등 개인정보를 수집하지 않으며, 다계정 방지 목적의 기기 식별자만 사용합니다.</p>
  `, true);

  const form = ui.content.querySelector('#online-login-form');
  const uInput = ui.content.querySelector('#ol-username');
  if (uInput && !username) uInput.focus();
  form?.addEventListener('submit', e => {
    e.preventDefault();
    const u = ui.content.querySelector('#ol-username')?.value?.trim() || '';
    const p = ui.content.querySelector('#ol-password')?.value || '';
    ui.action('online-enter-submit', JSON.stringify({ username: u, password: p }));
  });
}

export function renderSignupConfirm(ui, { username, error = '', busy = false }) {
  ui.show(`
    <div class="dialogtop"><h2>새 계정 생성 확인</h2><button data-action="online-back-title">취소</button></div>
    <p>입력하신 아이디 <strong>${esc(username)}</strong>은(는) 아직 등록되지 않은 아이디입니다.</p>
    <p class="subtle">이 아이디로 새로운 CHMR Online 계정을 생성할까요? 비밀번호를 한 번 더 입력해 주세요.</p>
    <form id="online-signup-confirm-form" class="online-form">
      <div class="online-summary-pill">생성할 아이디: <strong>${esc(username)}</strong></div>
      <label class="online-field">
        <span>비밀번호 재확인</span>
        <input id="ol-password-confirm" type="password" minlength="8" maxlength="128" placeholder="비밀번호를 다시 입력" required>
      </label>
      ${error ? `<p class="online-error" role="alert">${esc(error)}</p>` : ''}
      <div class="row">
        <button type="button" data-action="online-back-title">돌아가기</button>
        <button type="submit" class="primary" ${busy ? 'disabled' : ''}>${busy ? '생성 중...' : '새 계정 만들기'}</button>
      </div>
    </form>
  `);
  ui.content.querySelector('#ol-password-confirm')?.focus();
  ui.content.querySelector('#online-signup-confirm-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const confirm = ui.content.querySelector('#ol-password-confirm')?.value || '';
    ui.action('online-signup-confirm', confirm);
  });
}

export function renderRecoveryCodeModal(ui, { username, recoveryCode, isRotation = false }) {
  ui.show(`
    <div class="dialogtop"><h2>${isRotation ? '새 복구 코드 발급' : '계정 생성 완료 · 복구 코드'}</h2></div>
    <p>${isRotation
      ? '비밀번호가 재설정되어 이전 복구 코드는 폐기되었습니다. 아래 <strong>새 복구 코드</strong>를 반드시 보관하세요.'
      : `<strong>${esc(username)}</strong> 계정이 생성되었습니다! 아래 복구 코드는 비밀번호를 잊어버렸을 때 사용하는 유일한 수단입니다.`}</p>
    <div class="recovery-box">
      <code id="recovery-code-text">${esc(recoveryCode)}</code>
      <div class="row">
        <button type="button" data-action="online-copy-recovery" data-value="${esc(recoveryCode)}">복사하기</button>
        <button type="button" data-action="online-download-recovery" data-value="${esc(username)}|${esc(recoveryCode)}">파일 저장 (.txt)</button>
      </div>
    </div>
    <div class="online-alert warn">
      <strong>중요 안내</strong>
      <p>이 복구 코드는 이 화면을 닫으면 다시 확인할 수 없으며, 관리자도 열람할 수 없습니다.<br>비밀번호와 복구 코드를 모두 분실하면 계정 복구가 불가능하므로 안전한 곳에 보관하세요.</p>
    </div>
    <button class="primary" data-action="${isRotation ? 'online-back-title' : 'online-after-recovery'}">${isRotation ? '로그인 화면으로' : '복구 코드를 안전하게 보관했습니다 · 다음'}</button>
  `);
}

export function renderRecoverModal(ui, { error = '', busy = false }) {
  ui.show(`
    <div class="dialogtop"><h2>계정 복구 (비밀번호 재설정)</h2><button data-action="online-back-title">닫기</button></div>
    <p class="subtle">계정 생성 시 발급받은 복구 코드를 입력해 새 비밀번호를 설정하세요. 복구 후 기존 세션은 모두 종료되며 새 복구 코드가 발급됩니다.</p>
    <form id="online-recover-form" class="online-form">
      <label class="online-field"><span>아이디</span><input id="rec-user" type="text" autocapitalize="none" maxlength="20" placeholder="아이디 입력" required></label>
      <label class="online-field"><span>복구 코드</span><input id="rec-code" type="text" placeholder="XXXX-XXXX-XXXX-XXXX" required></label>
      <label class="online-field"><span>새 비밀번호 (8자리 이상)</span><input id="rec-pw" type="password" minlength="8" maxlength="128" required></label>
      <label class="online-field"><span>새 비밀번호 확인</span><input id="rec-pw2" type="password" minlength="8" maxlength="128" required></label>
      ${error ? `<p class="online-error" role="alert">${esc(error)}</p>` : ''}
      <div class="row">
        <button type="button" data-action="online-back-title">취소</button>
        <button type="submit" class="primary" ${busy ? 'disabled' : ''}>${busy ? '처리 중...' : '비밀번호 재설정'}</button>
      </div>
    </form>
  `);
  ui.content.querySelector('#rec-user')?.focus();
  ui.content.querySelector('#online-recover-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const u = ui.content.querySelector('#rec-user')?.value?.trim() || '';
    const c = ui.content.querySelector('#rec-code')?.value?.trim() || '';
    const p1 = ui.content.querySelector('#rec-pw')?.value || '';
    const p2 = ui.content.querySelector('#rec-pw2')?.value || '';
    if (p1 !== p2) { renderRecoverModal(ui, { error: '새 비밀번호가 서로 일치하지 않습니다.' }); return; }
    ui.action('online-recover-submit', JSON.stringify({ username: u, recovery_code: c, new_password: p1 }));
  });
}

export function renderPendingDelete(ui, { username, deleteScheduledAt }) {
  ui.show(`
    <div class="dialogtop"><h2>계정 삭제 유예 중</h2></div>
    <div class="online-alert warn">
      <strong>${esc(username)} 계정은 삭제 신청 상태입니다.</strong>
      <p>삭제 예정 시각: <strong>${esc(formatDateTime(deleteScheduledAt))}</strong><br>유예 기간 동안은 일반 게임 플레이와 공개 랭킹에서 제외됩니다.</p>
    </div>
    <div class="stack">
      <button class="primary" data-action="online-cancel-delete">삭제 취소하고 다시 플레이하기</button>
      <button data-action="online-logout">로그아웃</button>
    </div>
  `);
}

export function renderOnlineDepartments(ui, { affiliation = '', combatDept = 'machine', error = '' }) {
  const showCombatPick = affiliation === 'independent';
  ui.show(`
    <div class="dialogtop"><h2>어떤 내일을 만들어 볼까?</h2></div>
    <p>캐릭터의 소속 학과를 선택하세요. 실제 소속 인증 없이 자유롭게 선택할 수 있으며, <strong>최초 선택 후 고정</strong>됩니다(관리자만 변경 가능).</p>
    <div class="departments online-depts">
      ${AFFILIATIONS.map(d => `
        <button class="${affiliation === d.id ? 'selected' : ''}" data-action="online-pick-aff" data-value="${d.id}">
          <strong>${esc(d.name)}</strong>
          <small>${esc(d.description)}</small>
          <small>${d.id === 'independent' ? '전투 계열 자유 선택' : '전공 숙련도 +20% · 학과 공명'}</small>
        </button>
      `).join('')}
    </div>
    ${showCombatPick ? `
      <div class="online-combat-style">
        <span class="eyebrow">무소속 전투 전공 스타일 선택</span>
        <p class="subtle">소속은 '무소속'으로 표시되며, 기존 4개 학과의 전투 기술·공명 밸런스 중 하나를 선택해 사용합니다.</p>
        <div class="row">
          ${DEPARTMENTS.map(d => `<button class="${combatDept === d.id ? 'selected' : ''}" data-action="online-pick-combat" data-value="${d.id}">${esc(d.name)}</button>`).join('')}
        </div>
      </div>
    ` : ''}
    ${error ? `<p class="online-error">${esc(error)}</p>` : ''}
    <button class="primary" data-action="online-dept-next" ${affiliation ? '' : 'disabled'}>다음 · 닉네임 정하기</button>
  `);
}

export function renderNicknameSetup(ui, { draft, error = '', busy = false }) {
  const rem = draft?.rerolls_remaining ?? 0;
  ui.show(`
    <div class="dialogtop"><h2>캐릭터 닉네임 정하기</h2><button data-action="online-back-dept">학과 다시 고르기</button></div>
    <p class="subtle">로그인 아이디는 다른 플레이어에게 공개되지 않습니다. 서버가 무작위로 생성한 닉네임을 확정하거나 최대 5회까지 다시 뽑을 수 있습니다. <strong>확정 후에는 변경할 수 없습니다.</strong></p>
    <div class="nickname-stage">
      <span class="eyebrow">${esc(affiliationName(draft.affiliation))}${draft.affiliation === 'independent' ? ` · ${esc(affiliationName(draft.combat_department))} 스타일` : ''}</span>
      <strong class="nickname-preview">${esc(draft.nickname)}</strong>
      <small>남은 무료 재추첨: <strong>${rem} / 5회</strong> (새로고침해도 유지됨)</small>
    </div>
    ${error ? `<p class="online-error">${esc(error)}</p>` : ''}
    <div class="row">
      <button data-action="online-reroll-nick" ${rem <= 0 || busy ? 'disabled' : ''}>다시 뽑기 (${rem}회 남음)</button>
      <button class="primary" data-action="online-confirm-char" ${busy ? 'disabled' : ''}>${busy ? '생성 중...' : '이 닉네임으로 등교하기'}</button>
    </div>
  `);
}

export function renderRankings(ui, data, { scope, category, weekStart = null }) {
  const cats = scope === 'weekly' ? WEEKLY_CATEGORIES : ALL_CATEGORIES;
  const weeks = data.available_weeks || [];
  const entries = data.entries || [];
  const me = data.me;

  const myCard = me
    ? `<div class="rank-me-card"><span>내 순위</span><strong>${me.rank ? `${me.rank}위` : '순위권 외'}</strong><span>${esc(me.nickname)} · ${esc(affiliationName(me.affiliation))}</span><b>${esc(formatScore(category, me.score))}</b></div>`
    : `<div class="rank-me-card"><span>내 순위</span><small>${scope === 'weekly' ? '이번 주 기록이 아직 없습니다. 사냥이나 탐방으로 기록을 남겨보세요!' : '아직 집계 전입니다. 새 기록은 5~10분 안에 순위에 오릅니다.'}</small></div>`;

  const weekSelector = scope === 'weekly' && weeks.length > 0
    ? `<div class="row rank-weeks"><small>주차 선택 (최근 4주 · 월요일 00:00 KST 초기화):</small>${weeks.slice(0, 4).map(w => `<button class="${(weekStart || data.week_start) === w ? 'selected' : ''}" data-action="online-rank-week" data-value="${esc(w)}">${esc(w)}</button>`).join('')}</div>`
    : '';

  const rows = entries.length
    ? entries.map(e => `
      <tr class="rank-row${me?.character_id === e.character_id ? ' is-me' : ''}">
        <td class="rank-num">${e.rank <= 3 ? ['🥇', '🥈', '🥉'][e.rank - 1] : e.rank}</td>
        <td><button class="rank-name-btn" data-action="online-inspect-char" data-value="${esc(e.character_id)}"><strong>${esc(e.nickname)}</strong> <small>Lv.${e.level}</small></button></td>
        <td><span class="dept-chip">${esc(affiliationName(e.affiliation))}</span></td>
        <td class="rank-score"><strong>${esc(formatScore(category, e.score))}</strong></td>
      </tr>
    `).join('')
    : `<tr><td colspan="4" class="subtle" style="text-align:center;padding:24px">아직 집계된 랭킹 기록이 없습니다.</td></tr>`;

  ui.show(`
    ${ui.header('충주공고 명예의 전당')}
    <div class="rank-top-bar">
      <div class="row">
        <button class="${scope === 'all' ? 'selected' : ''}" data-action="online-rank-scope" data-value="all">전체 랭킹</button>
        <button class="${scope === 'weekly' ? 'selected' : ''}" data-action="online-rank-scope" data-value="weekly">주간 랭킹</button>
      </div>
      <small class="subtle">5분마다 갱신 · 기준 ${esc(formatDateTime(data.data_as_of))}</small>
    </div>
    <div class="row bag-tabs">
      ${cats.map(([id, label]) => `<button class="${category === id ? 'selected' : ''}" data-action="online-rank-cat" data-value="${id}">${label}</button>`).join('')}
    </div>
    ${weekSelector}
    ${myCard}
    <div class="rank-table-wrap">
      <table class="rank-table">
        <thead><tr><th>순위</th><th>닉네임 (클릭하여 조회)</th><th>소속</th><th style="text-align:right">기록</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <p class="subtle">동일 점수는 공동 순위이며 먼저 달성한 플레이어가 우선 표시됩니다.</p>
  `);
  ui.dialog.classList.add('wide');
}

export function renderPublicCharacter(ui, profile) {
  const eq = profile.equipped || {};
  const slots = [
    ['무기', eq.weapon, eq.weapon_level],
    ['옷', eq.armor, eq.armor_level],
    ['투구', eq.helmet, eq.helmet_level],
  ];
  const prof = profile.proficiencies || {};
  const ranks = profile.ranks || {};

  ui.show(`
    <div class="dialogtop"><h2>플레이어 정보 · ${esc(profile.nickname)}</h2><button data-action="online-ranking">랭킹으로</button></div>
    <div class="inspect-grid">
      <div class="inspect-avatar-card">
        <canvas id="inspect-char-canvas" width="128" height="128" aria-label="${esc(profile.nickname)} 캐릭터 외형"></canvas>
        <strong>${esc(profile.nickname)}</strong>
        <span class="dept-chip">${esc(affiliationName(profile.affiliation))}</span>
        <small>Lv.${profile.level} · 전투력 <b>${Number(profile.combat_power || 0).toLocaleString()}</b></small>
      </div>
      <div class="inspect-details">
        <h3>착용 중인 장비</h3>
        <div class="inspect-gear-list">
          ${slots.map(([label, id, lv]) => {
            const it = id ? ITEMS[id] : null;
            return `<div class="list-row"><div class="item-line">${id ? equipmentIconHTML(id) : '<span class="empty-gear-dot">-</span>'}<div><span class="eyebrow">${label}</span><strong>${it ? `${esc(it.name)}${lv ? ` +${lv}` : ''}` : '착용 없음'}</strong>${it ? ` <span class="badge rar-${RARITY_ORDER.indexOf(it.rarity)}">${it.rarity}</span>` : ''}</div></div></div>`;
          }).join('')}
        </div>
        <h3>공개 활동 기록</h3>
        <div class="inspect-stats">
          <div><small>몬스터 처치</small><strong>${Number(profile.kills || 0).toLocaleString()}마리</strong></div>
          <div><small>보스 토벌</small><strong>${Number(profile.boss_kills || 0)}회</strong></div>
          <div><small>탐험률</small><strong>${Number(profile.exploration_rate || 0).toFixed(1)}%</strong></div>
          <div><small>학교 탐방</small><strong>${Number(profile.tours_completed || 0)} / 8</strong></div>
        </div>
        <div class="inspect-ranks">
          ${Object.entries(ranks).length
            ? Object.entries(ranks).map(([k, r]) => `<span class="badge">${k === 'level' ? '레벨' : k === 'combat_power' ? '전투력' : k === 'kills' ? '처치' : '탐험'} ${r}위</span>`).join(' ')
            : '<small class="subtle">전체 랭킹 집계 대기 중</small>'}
        </div>
      </div>
    </div>
    <div class="inspect-profs">
      ${Object.entries(SKILLS).map(([k, n]) => `<span>${n} <b>${Math.floor(prof[k] || 0)}</b></span>`).join('')}
    </div>
  `);
  ui.dialog.classList.add('wide');

  // Render real pixel-art character appearance (reusing CHMR sprite + armor + helmet!)
  const canvas = ui.content.querySelector('#inspect-char-canvas');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#e7efd8';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = 'rgba(49,95,80,.15)';
    ctx.beginPath(); ctx.ellipse(64, 108, 28, 10, 0, 0, Math.PI * 2); ctx.fill();
    const sheets = loadedPlayerSheets();
    const idleSheet = sheets.idle;
    if (idleSheet?.img) {
      const spriteImg = ((eq.armor || eq.helmet) && dressedSheet('idle', idleSheet, eq.armor || null, eq.helmet || null)) || idleSheet.img;
      const fs = idleSheet.frameSize || 64;
      ctx.drawImage(spriteImg, 0, 0, fs, fs, 16, 12, 96, 96);
    } else {
      ctx.fillStyle = '#315f50'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(profile.nickname.slice(0, 2), 64, 70);
    }
  }
}

export function renderNotices(ui, notices) {
  ui.show(`
    ${ui.header('충주공고 공지사항')}
    ${notices.length ? notices.map(n => `
      <article class="notice-card">
        <div class="notice-card-head"><strong>${esc(n.title)}</strong><small>${esc(formatDateTime(n.starts_at))}</small></div>
        <p>${esc(n.content).replace(/\n/g, '<br>')}</p>
      </article>
    `).join('') : '<p class="subtle">현재 게시 중인 공지사항이 없습니다.</p>'}
  `);
}

export function renderAccountSettings(ui, { username, character, saveLabel, error = '', message = '' }) {
  ui.show(`
    ${ui.header('계정 및 캐릭터 설정')}
    <div class="online-summary-pill">
      <div><strong>${esc(character?.nickname || '-')}</strong> · ${esc(affiliationName(character?.affiliation))} · Lv.${character?.level || 1}</div>
      <small>아이디: ${esc(username || '-')} (비공개) · ${esc(saveLabel)}</small>
    </div>
    ${message ? `<p class="online-ok">${esc(message)}</p>` : ''}
    ${error ? `<p class="online-error">${esc(error)}</p>` : ''}
    <div class="settings-section">
      <h3>비밀번호 변경</h3>
      <form id="set-pw-form" class="online-form">
        <input id="set-cur-pw" type="password" placeholder="현재 비밀번호" required>
        <input id="set-new-pw" type="password" minlength="8" placeholder="새 비밀번호 (8자리 이상)" required>
        <button type="submit">비밀번호 변경</button>
      </form>
    </div>
    <div class="settings-section">
      <h3>캐릭터 초기화</h3>
      <p class="subtle">레벨, 경험치, 포인트/코인, 아이템, 장비, 퀘스트, 탐험·처치·랭킹 기록이 초기화됩니다.<br>계정, 닉네임, 학과, 기기 연결 기록은 유지됩니다.</p>
      <form id="set-reset-form" class="online-form row">
        <input id="set-reset-pw" type="password" placeholder="비밀번호 확인" required>
        <button type="submit" class="danger-btn">캐릭터 초기화</button>
      </form>
    </div>
    <div class="settings-section">
      <h3>계정 삭제 신청 (7일 유예)</h3>
      <p class="subtle">신청 후 7일간 유예되며 유예 기간 중 게임과 랭킹에서 제외됩니다. 7일 이내 로그인해 삭제를 취소할 수 있으며, 7일 경과 후 계정이 확정 삭제되고 기기 슬롯이 반환됩니다.</p>
      <form id="set-del-form" class="online-form row">
        <input id="set-del-pw" type="password" placeholder="비밀번호 확인" required>
        <button type="submit" class="danger-btn">계정 삭제 신청</button>
      </form>
    </div>
    <div class="settings-section">
      <h3>개인정보 및 운영 안내</h3>
      <p class="subtle">CHMR Online은 학생 이용 환경을 고려해 이메일·실명·전화번호·학번을 수집하지 않습니다. 다계정 제한 및 부정행위 방지 목적으로 브라우저 무작위 기기 식별자와 해시 처리된 접속 정보만 비공개 관리합니다. 비밀번호와 복구 코드를 모두 분실한 경우 본인 확인 수단이 없어 복구가 불가합니다.</p>
    </div>
    <div class="row">
      <button data-action="online-logout">로그아웃</button>
      <button class="primary" data-action="close">게임으로 돌아가기</button>
    </div>
  `);

  ui.content.querySelector('#set-pw-form')?.addEventListener('submit', e => {
    e.preventDefault();
    ui.action('online-change-password', JSON.stringify({
      current_password: ui.content.querySelector('#set-cur-pw')?.value || '',
      new_password: ui.content.querySelector('#set-new-pw')?.value || '',
    }));
  });
  ui.content.querySelector('#set-reset-form')?.addEventListener('submit', e => {
    e.preventDefault();
    if (!confirm('정말로 캐릭터를 초기화하시겠습니까? 레벨·장비·기록이 모두 초기화됩니다.')) return;
    ui.action('online-reset-character', ui.content.querySelector('#set-reset-pw')?.value || '');
  });
  ui.content.querySelector('#set-del-form')?.addEventListener('submit', e => {
    e.preventDefault();
    if (!confirm('계정 삭제를 신청하시겠습니까? 7일 후 계정이 영구 삭제됩니다.')) return;
    ui.action('online-request-delete', ui.content.querySelector('#set-del-pw')?.value || '');
  });
}

export function renderSessionBlockedModal(ui, { title, message, canReconnect = true }) {
  ui.show(`
    <div class="dialogtop"><h2>${esc(title)}</h2></div>
    <div class="online-alert warn"><p>${esc(message)}</p></div>
    <div class="stack">
      ${canReconnect ? '<button class="primary" data-action="online-resume">다시 접속하기</button>' : ''}
      <button data-action="online-logout">시작 화면으로 (로그아웃)</button>
    </div>
  `);
}
