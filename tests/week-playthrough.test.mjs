import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {enterBuilding,leaveBuilding} from '../src/world.js';
import {initSimulation,updateSimulation} from '../src/simulation.js';
import {advanceClock,nextDay,schoolEnd,scheduleForDay,getPeriod} from '../src/clock.js';
import {interact} from '../src/interactions.js';
import {handleAction} from '../src/actions.js';
import {LocalSaveRepository,SaveService} from '../src/save.js';
import {TOUR_PLACES} from '../src/tour-data.js';
import {progression} from '../src/growth.js';
import {CONFIG} from '../src/config.js';
function gameHarness(){
 const entries=new Map(),game={state:createState('machine'),keys:new Set(),running:true};
 game.saves=new SaveService(new LocalSaveRepository({getItem:k=>entries.get(k)||null,setItem:(k,v)=>entries.set(k,v)}));
 game.ui={show(h){game.html=h;},header:t=>t,close(){},toast(){},inventory(){}};game.emit=()=>{};
 game.save=()=>{game.saves.save(game.state);return true;};game.dayEnd=()=>{};
 game.nextDay=()=>{assert.equal(nextDay(game.state),true);initSimulation(game.state);game.save();};
 game.transition=scene=>{if(scene==='campus')leaveBuilding(game.state);else enterBuilding(game.state,scene);};
 initSimulation(game.state);return game;
}
function talk(game,id){const n=game.state.npcs.find(n=>n.id===id);game.state.scene=n.scene;Object.assign(game.state.player,{x:n.x,y:n.y});interact(game.state,{...n,type:'npc'},game);}
test('Monday homeroom gates all eight unordered visits; wrong answers retry; rewards survive saves without duplication',()=>{
 const game=gameHarness(),s=game.state;
 talk(game,'homeroom');handleAction(game,'tour-homeroom');assert.equal(s.quests.homeroom,false);
 s.time=520;talk(game,'homeroom');handleAction(game,'tour-homeroom');assert.equal(s.quests.homeroom,true);
 for(const p of [...TOUR_PLACES].reverse()){
  talk(game,'tour-'+p.id);handleAction(game,'tour-next');
  if(p.quiz)p.quiz.questions.forEach((q,i)=>{   // Revision 80: 학과 과부장은 교육과정 확인 문제 3개(오답이면 같은 문제 다시)
   handleAction(game,'tour-answer',`${i}:${(q.correct+1)%4}`);assert.equal(s.quests.tour[p.id],undefined);
   handleAction(game,'tour-answer',`${i}:${q.correct}`);if(i<p.quiz.questions.length-1)handleAction(game,'tour-quiz-next');});
  assert.equal(s.quests.tour[p.id],true);const xp=s.growth.xp;
  handleAction(game,'tour-next');handleAction(game,'tour-answer','0:0');handleAction(game,'tour-answer',`2:${p.quiz?.questions[2].correct??0}`);assert.equal(s.growth.xp,xp);
 }
 assert.equal(progression(s).completed,8);assert.equal(progression(s).ultimate,true);assert.equal(s.growth.xp,800);
 for(let i=0;i<s.inventory.length;i++)handleAction(game,'equip',String(i));assert.equal(s.equipment,'boxingGlove');assert.equal(s.armor,'servoVest');
 game.save();assert.deepEqual(game.saves.load(0),s);
 for(let day=0;day<4;day++){s.time=schoolEnd(day);game.nextDay();assert.equal(s.time,490);assert.equal(s.scene,'campus');}
 s.time=859.9;updateSimulation(s,.05);assert.equal(s.monsters.some(m=>m.kind==='boss'),false);s.time=860;updateSimulation(s,.05);assert.equal(s.monsters.filter(m=>m.kind==='boss').length,1);assert.equal(s.monsters.find(m=>m.kind==='boss').raid,true);
});
test('one lesson takes classSeconds of real time; club periods are six and seven on Wednesday',()=>{
 for(const [day,count] of [6,6,7,7,5].entries()){
  const periods=scheduleForDay(day),lessons=periods.filter(p=>['class','club'].includes(p.type));assert.equal(lessons.length,count);
  for(const p of lessons){const s=createState('electric');s.day=day;s.time=p.start;advanceClock(s,CONFIG.classSeconds);assert.equal(s.time,p.end);}
  assert.equal(getPeriod(schoolEnd(day),day).type,'afterSchool');
 }
 assert.equal(getPeriod(870,2).name,'6교시 · 동아리 활동');assert.equal(getPeriod(930,2).name,'7교시 · 동아리 활동');
});
test('ignoring optional content permits every day and automatic 18:30 return',()=>{
 const game=gameHarness();for(let day=0;day<5;day++){
  assert.ok(advanceClock(game.state,100000).includes('dayEnd'));assert.equal(game.state.time,1110);game.save();game.state=game.saves.load(0);if(day<4)game.nextDay();
 }
 assert.equal(nextDay(game.state),false);assert.deepEqual(game.state.quests,{homeroom:false,tour:{}});assert.equal(game.state.proficiencies.life,0);
});

test('a six-lesson school day fits in five real minutes and every period keeps the same rate',()=>{
 const seconds=day=>{const s=createState('machine');s.day=day;s.time=CONFIG.dayStart;
  let t=0;while(s.time<schoolEnd(day)&&t<100000){advanceClock(s,.05);t+=.05;}return t;};
 assert.ok(Math.abs(seconds(0)-300)<10,`월요일 등교~종례 ${seconds(0).toFixed(0)}초`);
 assert.ok(Math.abs(seconds(1)-300)<10,'화요일도 6교시라 같다');
 assert.ok(seconds(4)<seconds(0)&&seconds(0)<seconds(2),'5교시 < 6교시 < 7교시');
 // 게임 1분당 실제 초가 모든 시간대에서 같아야 "비율대로 나눈" 것이다.
 const rate=CONFIG.classSeconds/50;
 for(const [seconds_,minutes] of [[CONFIG.arrivalSeconds,30],[CONFIG.homeroomSeconds,10],
  [CONFIG.classSeconds,50],[CONFIG.breakSeconds,10],[CONFIG.lunchSeconds,50],[CONFIG.afterSchoolSeconds,190]])
  assert.ok(Math.abs(seconds_/minutes-rate)<rate*.06,`${minutes}게임분 구간이 비율에서 벗어난다`);
 // 하루가 짧아진 만큼 출석·조우 간격도 같은 비율로 줄어 하루치 횟수는 유지된다.
 assert.ok(CONFIG.attendanceSeconds<CONFIG.classSeconds*.2,'한 교시 안에 출석이 인정된다');
 assert.ok(CONFIG.spawnClassSeconds*6<CONFIG.classSeconds*6,'수업 시간대에도 조우가 일어난다');
});
