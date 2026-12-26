// Revision 94 · 축구 · 농구: 조작은 홍길동 한 명. Space 패스 직후 홍길동이 다른 선수 자리로 순간이동하던 문제(사용자 신고) 회귀 검사.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {initSimulation} from '../src/simulation.js';
import {startSport,updateSport,controlSport,sportAction,switchPlayer} from '../src/minigame.js';
import {SPORT_CONTROLS} from '../src/sports-config.js';
import {sportsKey} from '../src/sports-input.js';

function game(type){
 const s=createState('machine');initSimulation(s);s.time=930;
 // Revision 96: 농구도 운동장(campus)에서 시작한다
 const ball=s.balls.find(b=>b.type===type);Object.assign(s.player,{x:ball.x+2,y:ball.y+2});
 assert.ok(startSport(s,type),type+' 시작');return s;
}
const me=s=>s.sports.actors.find(a=>a.id===s.sports.controlled);

for(const type of ['soccer','basketball']){
 test(`1 · ${type}: after Space pass 홍길동 never jumps — every frame moves at most a running step`,()=>{
  const s=game(type),m=s.sports,start=m.controlled;
  assert.equal(me(s).name,'홍길동');assert.equal(m.actors.filter(a=>a.name==='홍길동').length,1,'홍길동은 한 명');
  assert.ok(sportAction(s,'pass',{aim:{target:{x:me(s).x,y:me(s).y-30}}}),'패스가 나간다');
  let prev={x:s.player.x,y:s.player.y},worst=0;
  const keys=new Set(['w']);
  for(let i=0;i<600;i++){                                   // 5초 동안 걸으며 경기 진행
   if(m.resetTimer>0){prev={x:s.player.x,y:s.player.y};updateSport(s,1/120);prev={x:s.player.x,y:s.player.y};continue;}   // 득점 뒤 제자리 정렬은 정상 재시작
   controlSport(s,keys,1/120);updateSport(s,1/120);
   worst=Math.max(worst,Math.hypot(s.player.x-prev.x,s.player.y-prev.y));prev={x:s.player.x,y:s.player.y};
   assert.equal(m.controlled,start,`${type} ${i}번째 프레임에도 조작은 홍길동`);
  }
  assert.ok(worst<1,`한 프레임 최대 이동 ${worst.toFixed(2)} (달리기 39칸/초 ÷ 120 ≈ 0.33)`);
 });
 test(`2 · ${type}: Tab does nothing, the guide no longer mentions switching`,()=>{
  const s=game(type),m=s.sports,start=m.controlled;
  assert.equal(switchPlayer(s),false);assert.equal(sportAction(s,'switch'),false);
  const g={state:s,running:true,ui:{dialog:{open:false}},keys:new Set(),charge:{t:.4},emit:()=>{}};m.charging=true;
  sportsKey(g,{key:'Tab',repeat:false,preventDefault(){}});
  assert.equal(m.controlled,start);assert.equal(m.charging,true,'Tab 이 슛 충전을 끊지 않는다');
  assert.ok(!SPORT_CONTROLS[type].some(([k,v])=>k==='Tab'||/전환/.test(v)));
 });
 test(`3 · ${type}: Space while a teammate holds the ball asks for the pass and 홍길동 receives it`,()=>{
  const s=game(type),m=s.sports,a=me(s);
  const mate=m.actors.find(x=>x.team===0&&!x.keeper&&x!==a);
  Object.assign(mate,{x:a.x+14,y:a.y-14,cool:0});
  for(const x of m.actors)if(x.team===1)Object.assign(x,{x:x.home.x,y:x.home.y});   // 상대는 멀리
  m.owner=mate.id;Object.assign(m.ball,{owner:mate.id,held:true,x:mate.x,y:mate.y,cooldown:0,flight:null});
  assert.ok(sportAction(s,'pass',{}),'패스 요청');assert.equal(m.owner,null,'동료가 공을 찼다');
  for(let i=0;i<240&&m.owner!==a.id;i++)updateSport(s,1/120);
  assert.equal(m.owner,a.id,'홍길동이 받는다');assert.equal(m.controlled,a.id);
 });
}
