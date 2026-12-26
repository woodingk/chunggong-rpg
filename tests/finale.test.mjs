import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {CONFIG} from '../src/config.js';
import {advanceClock,schoolEnd} from '../src/clock.js';
import {initSimulation,updateSimulation} from '../src/simulation.js';
import {updateNPCs} from '../src/npc.js';
import {PARTY,partySpot} from '../src/celebration.js';
import {solid} from '../src/world.js';
const silent=()=>{};
function friday(){const s=createState('machine');initSimulation(s);s.day=4;s.time=schoolEnd(4)+2;s.scene='campus';Object.assign(s.player,{x:640,y:285});return s;}

test('Friday after school leaves no way home: 18:30 arrives without ending the week',()=>{
 const s=friday();
 const events=advanceClock(s,100000);
 assert.ok(events.includes('dayEnd'));
 assert.equal(s.time,CONFIG.dayEnd,'시계는 18:30 에서 멈춘다');
 assert.equal(s.story.ended,false,'보스를 잡기 전에는 일주일이 끝나지 않는다');
 assert.equal(s.story.bossDefeated,false);
 assert.deepEqual(advanceClock(s,600),[],'18:30 이후로는 더 흐르지 않는다');
});

test('the boss keeps respawning until it is beaten, then never returns',()=>{
 const s=friday();
 updateSimulation(s,.1,silent);
 assert.equal(s.monsters.filter(m=>m.kind==='boss').length,1);
 s.monsters=[];updateSimulation(s,.1,silent);
 assert.equal(s.monsters.filter(m=>m.kind==='boss').length,1,'자리를 비우면 다시 나타난다');
 s.monsters=[];s.story.bossDefeated=true;
 for(let i=0;i<40;i++)updateSimulation(s,.1,silent);
 assert.equal(s.monsters.length,0,'이긴 뒤에는 보스도 잡몹도 나오지 않는다');
});

test('winning gathers every teacher and student onto the field to dance',()=>{
 const s=friday();s.story.bossDefeated=true;
 s.npcs.forEach((n,i)=>{const spot=partySpot(i,s.npcs.length);
  Object.assign(n,{scene:'campus',path:[],destination:null,x:PARTY.x+(spot.x-PARTY.x)*1.55,y:PARTY.y+(spot.y-PARTY.y)*1.55});});
 for(let i=0;i<600;i++)updateNPCs(s,1/30);
 assert.ok(s.npcs.length>=12,'학생과 선생님이 모두 참여한다');
 for(const n of s.npcs){
  assert.equal(n.scene,'campus',n.id+' 는 운동장에 있다');
  assert.equal(n.activity,'운동장 축하 파티');
  assert.ok(Math.hypot(n.x-PARTY.x,n.y-PARTY.y)<PARTY.rx+10,n.id+' 는 파티 대열 안');
  assert.equal(n.dance,true,n.id+' 가 춤춘다');
 }
 const spots=s.npcs.map((n,i)=>partySpot(i,s.npcs.length));
 for(const p of spots)assert.equal(solid(p),false,'대열 자리는 모두 운동장 위');
 const pairs=spots.flatMap((a,i)=>spots.slice(i+1).map(b=>Math.hypot(a.x-b.x,a.y-b.y)));
 assert.ok(Math.min(...pairs)>4,'서로 겹치지 않는다');
});

test('the party never ends on its own — only the explicit finish does',()=>{
 const s=friday();s.story.bossDefeated=true;s.time=CONFIG.dayEnd;
 for(let i=0;i<200;i++){advanceClock(s,.1);updateSimulation(s,.1,silent);}
 assert.equal(s.story.ended,false,'가만히 둬도 엔딩이 시작되지 않는다');
 s.scene='cafeteria';
 assert.equal(s.story.ended,false,'파티 중에도 건물을 자유롭게 드나들 수 있다');
});
