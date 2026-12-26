// 온라인 기능 설정. 서버 주소는 늘 이 페이지와 같은 사이트의 /api 이고, 열쇠나 비밀번호는 브라우저 코드에 두지 않는다.
export const ONLINE_CONFIG = Object.freeze({
  enabled: globalThis.CHMR_OFFLINE !== true, // 다운로드판은 false: 서버를 부르지 않고 이 컴퓨터에만 저장한다
  authApiUrl: '/api/auth',
  gameApiUrl: '/api/game',
  adminApiUrl: '/api/admin',
  loginMaxAgeMs: 7 * 24 * 60 * 60 * 1000, // 7-day login persistence
  idleTimeoutMs: 15 * 60 * 1000,          // 15-minute inactivity auto-save & session end
  saveGapMs: 20 * 1000,                   // 자동 저장 사이 최소 간격(무료 저장 횟수 절약)
  killFlushMs: 3 * 1000,                  // 처치 보상은 잠깐 모아 한 번에 정산한다
  killFlushMaxMs: 8 * 1000,
});

export const AFFILIATIONS = Object.freeze([
  { id: 'architecture', name: '건축디자인과', short: '건디', color: '#b59172', description: '공간을 그리는 손, 상상을 세우는 하루.' },
  { id: 'machine', name: '자동화기계과', short: '기계', color: '#789fad', description: '톱니가 맞물리는 순간, 새로운 가능성.' },
  { id: 'electric', name: '전기전자과', short: '전기', color: '#c8b86b', description: '작은 불빛에서 시작되는 커다란 발견.' },
  { id: 'civil', name: '토목시스템과', short: '토목', color: '#94a77d', description: '단단한 땅 위에 함께 만드는 내일.' },
  { id: 'independent', name: '무소속', short: '무소속', color: '#7c8a96', description: '소속에 얽매이지 않고 원하는 전공 스타일로 자유롭게 성장합니다.' },
]);

export function affiliationName(id) {
  return AFFILIATIONS.find(a => a.id === id)?.name || '충주공고';
}

export function xpForNextLevel(level) {
  return 100 + Math.max(0, (level || 1) - 1) * 50;
}

export function levelProgress(totalXp) {
  let level = 1;
  let rem = Math.max(0, Number(totalXp) || 0);
  while (level < 999) {
    const need = xpForNextLevel(level);
    if (rem < need) return { level, current: rem, need, ratio: Math.min(1, rem / need) };
    rem -= need;
    level++;
  }
  return { level, current: 0, need: 1, ratio: 1 };
}
