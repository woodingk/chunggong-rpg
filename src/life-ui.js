// ── 인물에게 F: 머리 위 한 줄 말풍선(Revision 92) ─────────────────────────
// 예전에는 학생 · 학생회 선배 · 학생부 선생님에게 F 를 누르면 대화 창이 뜨고 '학교생활 일지'에 기록됐다.
// 사용자 요청으로 창 · 일지 · 친밀도 증가를 모두 없애고, 그 인물 머리 위에 짧은 한마디만 잠깐 띄운다(저장하지 않음).
// 탐방 선생님 8명 · 담임선생님은 퀘스트라 예전 창 그대로다(tours.js showTourNPC).
export const STUDENT_LINES=Object.freeze([
 '안녕, 좋은 아침이야.',
 '오늘 점심 뭐야?',
 '오늘 수학 있어서 행복해.',
 '실습복 챙겨 왔어?',
 '쉬는 시간에 매점 갈래?',
 '어제 과제 다 했어? 나 아직…',
 '운동장에서 공 차자!',
 '다음 시간 무슨 과목이더라?',
 '오늘따라 실습이 재밌을 것 같아.',
 '방과 후에 같이 집에 가자.'
]);
export const TEACHER_LINES=Object.freeze([
 '어서 와, 좋은 하루 보내렴.',
 '요즘 학교생활은 어때?',
 '복도에서는 천천히 걸어 다니자.',
 '실습할 때는 안전이 먼저야.',
 '모르는 건 언제든 물어보렴.',
 '오늘도 수업 열심히 듣자.',
 '점심 거르지 말고 꼭 챙겨 먹으렴.',
 '인사 잘하는 모습, 보기 좋구나.',
 '친구들과 사이좋게 지내렴.',
 '하교할 때 길 조심하고.'
]);
export const SPEECH_SECONDS=3.2;
const isTeacher=n=>['teacher','vice'].includes(n?.role);
const last=new Map();
// 같은 말이 연달아 나오지 않게 고른다.
export function pickLine(npc,rng=Math.random){
 const pool=isTeacher(npc)?TEACHER_LINES:STUDENT_LINES,prev=last.get(npc.id);
 let i=Math.floor(rng()*pool.length);
 if(pool[i]===prev)i=(i+1)%pool.length;
 last.set(npc.id,pool[i]);
 return pool[i];
}
// 화면에만 있는 말풍선 목록(renderer.speech). 한 인물에 하나, SPEECH_SECONDS 뒤 사라진다.
export function sayLine(game,target,rng=Math.random){
 const n=game.state.npcs.find(n=>n.id===target.id);if(!n)return null;
 const text=pickLine(n,rng);
 const speech=game.renderer?.speech;if(speech)speech.set(n.id,{text,left:SPEECH_SECONDS});
 return text;
}
