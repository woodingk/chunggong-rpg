// Revision 80 · 8곳 탐방 — 네 학과 과부장 교육과정 안내표 + 확인 문제 3개
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createState} from '../src/state.js';
import {initSimulation} from '../src/simulation.js';
import {interact} from '../src/interactions.js';
import {handleAction} from '../src/actions.js';
import {LocalSaveRepository,SaveService} from '../src/save.js';
import {TOUR_PLACES,tourCount} from '../src/tour-data.js';
import {DEPT_TOUR_QUIZ,NO_PRACTICAL,QUIZ_WRONG,QUIZ_RIGHT} from '../src/dept-curriculum.js';
import {progression} from '../src/growth.js';

const DEPTS=['architecture','electric','machine','civil'];
const NAMES={architecture:'건축디자인과',electric:'전기전자과',machine:'자동화기계과',civil:'토목시스템과'};
function harness(dept='machine'){
 const entries=new Map(),game={state:createState(dept),keys:new Set(),running:true,shown:[]};
 game.saves=new SaveService(new LocalSaveRepository({getItem:k=>entries.get(k)||null,setItem:(k,v)=>entries.set(k,v)}));
 game.ui={show(h){game.html=h;game.shown.push(h);},header:t=>`<h2>${t}</h2>`,close(){},toast(){},inventory(){}};game.emit=()=>{};
 game.save=()=>{game.saves.save(game.state);return true;};
 initSimulation(game.state);game.state.quests.homeroom=true;game.state.quests.tour={};return game;
}
function talk(game,id){const n=game.state.npcs.find(n=>n.id===id);game.state.scene=n.scene;Object.assign(game.state.player,{x:n.x,y:n.y});interact(game.state,{...n,type:'npc'},game);}
const text=h=>h.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
function solve(game,dept){const q=DEPT_TOUR_QUIZ[dept].questions;talk(game,'tour-'+dept);handleAction(game,'tour-next');
 q.forEach((x,i)=>{handleAction(game,'tour-answer',`${i}:${x.correct}`);if(i<q.length-1)handleAction(game,'tour-quiz-next');});}

// ── 1~4 교육과정 표 ──────────────────────────────────────
const EXPECT={
 architecture:[['1학년',NO_PRACTICAL],['2학년','실내 디자인, 목공예'],['3학년','건축 설계, 건축 마감 시공'],['특색 과정','건축목공코스 / 건축도장코스']],
 electric:[['1학년','3D 프린터용 제품 제작'],['2학년','승강기 설치·정비'],['3학년','전자 응용 기기 소프트웨어 개발, 자동 제어 시스템 운영, 로봇 소프트웨어 개발'],['특색 과정','전기 코스: 내선 공사 / 전자 코스: 가전 기기 하드웨어 개발']],
 machine:[['1학년','기계 수동 조립'],['2학년','선반 가공, 밀링 가공'],['3학년','기계요소 설계, 기계 소프트웨어 개발, 컴퓨터 활용 생산'],['특색 과정','CNC 선반·밀링·CAM을 활용한 컴퓨터 생산']],
 civil:[['1학년',NO_PRACTICAL],['2학년','철근 콘크리트 시공, 지적'],['3학년','토목 시공, 토목 설계, 측량'],['특색 과정','드론측량 코스 / 건설장비 코스']],
};
for(const [n,dept] of DEPTS.entries())test(`${n+1} · ${NAMES[dept]} 과부장: greeting, intro and the curriculum table show up`,()=>{
 const game=harness();talk(game,'tour-'+dept);const h=game.html,q=DEPT_TOUR_QUIZ[dept];
 assert.match(h,/<table class="curriculum">/);assert.match(h,/교육과정 한눈에 보기/);
 assert.ok(h.includes(q.greeting)&&h.includes(q.intro)&&h.includes(q.note));
 assert.deepEqual(q.rows.map(r=>r[0]),['1학년','2학년','3학년','특색 과정','대표 실무']);
 for(const [k,v] of EXPECT[dept]){assert.deepEqual(q.rows.find(r=>r[0]===k),[k,v]);assert.ok(h.includes(`<th scope="row">${k}</th>`)&&h.includes(v),`${dept} ${k}`);}
 assert.doesNotMatch(text(h),/배우는 과목이 없/);assert.match(h,/data-action="tour-next"/);
 assert.equal(game.state.quests.tour[dept],undefined,'설명만 보고는 완료되지 않는다');
});

// ── 5~7 문제 데이터 · 정답 ───────────────────────────────
test('5 · 6 · every department has exactly 3 questions with exactly 4 choices',()=>{
 for(const d of DEPTS){const qs=DEPT_TOUR_QUIZ[d].questions;assert.equal(qs.length,3,d);for(const q of qs){assert.equal(q.choices.length,4);assert.equal(new Set(q.choices).size,4);assert.ok(q.correct>=0&&q.correct<4);assert.ok(q.prompt&&q.feedback);}}
});
test('7 · the specified answers are the ones judged correct',()=>{
 const want={architecture:['실내 디자인','벽 타일붙임','목부 래커 도장'],electric:['3D 프린터용 제품 제작','배선 공사','가전 기기 하드웨어 개발'],
  machine:['기계 수동 조립','엔드밀 가공','CNC 선반 가공 프로그래밍'],civil:['지적','노선 측량','소형 무인기 촬영 운용']};
 for(const d of DEPTS){assert.deepEqual(DEPT_TOUR_QUIZ[d].questions.map(q=>q.choices[q.correct]),want[d],d);
  const game=harness();solve(game,d);assert.equal(game.state.quests.tour[d],true,d);}
});
test('question order: grade ↔ subject, subject ↔ unit, course / feature',()=>{
 for(const d of DEPTS){const [a,b,c]=DEPT_TOUR_QUIZ[d].questions.map(q=>q.prompt);
  assert.match(a,/학년에 배우는 실무과목/);assert.match(b,/배우는 내용이 아닌 것/);assert.match(c,/코스|컴퓨터 활용 생산/);}
});

// ── 8~11 풀이 흐름 ──────────────────────────────────────
test('8 · 9 · 10 · a wrong answer retries the same question, keeps earlier progress and does not complete',()=>{
 for(const d of DEPTS){const game=harness(),s=game.state,q=DEPT_TOUR_QUIZ[d].questions;talk(game,'tour-'+d);handleAction(game,'tour-next');
  assert.match(game.html,/문제 1 \/ 3/);assert.equal((game.html.match(/class="quiz-choice"/g)||[]).length,4);
  handleAction(game,'tour-answer',`0:${q[0].correct}`);assert.match(game.html,new RegExp(QUIZ_RIGHT));assert.ok(game.html.includes(q[0].feedback));
  handleAction(game,'tour-quiz-next');assert.match(game.html,/문제 2 \/ 3/);
  const wrong=(q[1].correct+1)%4;handleAction(game,'tour-answer',`1:${wrong}`);
  assert.ok(game.html.includes(QUIZ_WRONG));assert.match(game.html,/문제 2 \/ 3/,'같은 문제 다시');assert.ok(!game.html.includes(q[1].feedback),'정답을 바로 알려 주지 않는다');
  assert.equal(game.tourQuiz.index,1,'1번은 다시 풀지 않는다');assert.equal(s.quests.tour[d],undefined);
  handleAction(game,'tour-answer',`0:${q[0].correct}`);assert.equal(game.tourQuiz.index,1,'지난 문제 버튼은 무시');
  handleAction(game,'tour-answer',`1:${q[1].correct}`);handleAction(game,'tour-answer',`1:${q[1].correct}`);assert.equal(game.tourQuiz.index,2,'두 번 눌러도 한 번');
  assert.equal(s.quests.tour[d],undefined,'3번을 맞히기 전에는 완료되지 않는다');
  handleAction(game,'tour-curriculum');assert.match(game.html,/교육과정 한눈에 보기/);assert.match(game.html,/이어서 풀기 · 3 \/ 3/);
  handleAction(game,'tour-next');assert.match(game.html,/문제 3 \/ 3/,'다시 보기 뒤에도 3번부터');
  handleAction(game,'tour-answer',`2:${(q[2].correct+1)%4}`);assert.equal(s.quests.tour[d],undefined);
 }
});
test('leaving mid-quiz and talking again resumes at the same question',()=>{
 const game=harness(),q=DEPT_TOUR_QUIZ.civil.questions;talk(game,'tour-civil');handleAction(game,'tour-next');handleAction(game,'tour-answer',`0:${q[0].correct}`);
 talk(game,'tour-civil');assert.match(game.html,/이어서 풀기 · 2 \/ 3/);handleAction(game,'tour-next');assert.match(game.html,/문제 2 \/ 3/);
});
test('11 · 12 · three right answers complete the visit and the 8-place count moves up by one',()=>{
 for(const d of DEPTS){const game=harness(),s=game.state;s.quests.tour={cafeteria:true,gym:true,career:true,jangseong:true};
  assert.equal(tourCount(s),4);solve(game,d);
  assert.equal(s.quests.tour[d],true);assert.equal(tourCount(s),5);assert.ok(game.html.includes(`[${NAMES[d]} 탐방 완료!]`));assert.match(game.html,/5\/8곳 완료/);
  assert.ok(game.html.includes(DEPT_TOUR_QUIZ[d].questions[2].feedback));assert.equal(game.tourQuiz,null);}
});
// ── 13~15 재방문 · 저장 · 다른 탐방 ─────────────────────────
test('13 · revisiting a finished department shows a short line, never restarts the quiz or pays twice',()=>{
 const game=harness(),s=game.state;solve(game,'machine');const xp=s.growth.xp,count=tourCount(s);
 talk(game,'tour-machine');assert.match(game.html,/이미 완료했군요/);assert.doesNotMatch(game.html,/data-action="tour-next"/);
 handleAction(game,'tour-curriculum');assert.match(game.html,/<table class="curriculum">/);assert.doesNotMatch(game.html,/data-action="tour-next"/);
 handleAction(game,'tour-next');handleAction(game,'tour-answer','0:3');handleAction(game,'tour-answer','2:2');
 assert.equal(s.growth.xp,xp);assert.equal(tourCount(s),count);assert.equal(s.quests.tour.machine,true);
});
test('13b · an old save that already finished a department keeps it (old flag honored)',()=>{
 const game=harness(),s=game.state;s.quests.tour.architecture=true;talk(game,'tour-architecture');
 assert.match(game.html,/이미 완료했군요/);assert.equal(s.quests.tour.architecture,true);assert.equal(progression(s).completed,1);
});
test('14 · completion survives save → load',()=>{
 const game=harness(),s=game.state;solve(game,'electric');game.save();const loaded=game.saves.load(s.slot);
 assert.equal(loaded.quests.tour.electric,true);assert.equal(tourCount(loaded),1);assert.doesNotMatch(JSON.stringify(loaded),/tourQuiz/,'풀이 진행 상태는 저장 형식에 없다');
});
test('15 · the other four places still complete with one button, unchanged',()=>{
 for(const id of ['career','gym','jangseong','cafeteria']){const game=harness(),s=game.state;talk(game,'tour-'+id);
  assert.match(game.html,/설명을 듣고 탐방 기록하기/);assert.doesNotMatch(game.html,/curriculum/);
  handleAction(game,'tour-next');assert.equal(s.quests.tour[id],true);assert.match(game.html,new RegExp(`${TOUR_PLACES.find(p=>p.id===id).name} 탐방 완료`));}
});
test('old quiz data is gone: no single-question / 3-answer fields, no hint text',()=>{
 for(const p of TOUR_PLACES){for(const k of ['question','answers','correct','hint'])assert.equal(p[k],undefined,`${p.id}.${k}`);}
 const src=readFileSync(new URL('../src/tour-data.js',import.meta.url),'utf8')+readFileSync(new URL('../src/tours.js',import.meta.url),'utf8');
 for(const old of ['밝기 센서','급식 배식','전원을 켠 기계에 손 넣기','문 앞을 가구로 막기','showQuiz','place.question'])assert.ok(!src.includes(old),old);
 assert.equal(TOUR_PLACES.filter(p=>p.quiz).length,4);
});
test('the table never says a grade learns nothing',()=>{
 for(const d of DEPTS)for(const [,v] of DEPT_TOUR_QUIZ[d].rows)assert.doesNotMatch(v,/배우는 과목이 없/);
 assert.equal(NO_PRACTICAL,'실무과목 편제표 기준 별도 실무과목 없음');
});
