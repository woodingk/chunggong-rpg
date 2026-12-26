import test from 'node:test';
import assert from 'node:assert/strict';
import {updateSportsAI} from '../src/sports-ai.js';
import {solveLaunch,sampleLaunch} from '../src/sports-ball.js';
function actor(id,team,x,y,keeper=false){return {id,team,x,y,home:{x,y},keeper,cool:0,facing:{x:0,y:-1},moving:false};}
function soccer(){
 const actors=[];
 for(let team=0;team<2;team++){
  actors.push(actor(`k${team}`,team,642,team?105:380,true));
  for(let i=0;i<8;i++)actors.push(actor(`p${team}-${i}`,team,574+i%4*42,(team?155:260)+Math.floor(i/4)*40));
 }
 return {type:'soccer',actors,controlled:'p0-0',owner:null,ball:{x:642,y:242,z:0,vx:0,vy:0},arena:{x0:558,x1:727,y0:100,y1:385},resetTimer:0};
}
function operations(m){
 const calls={moves:[],kicks:[],takes:[]};
 return {calls,move(a,p){calls.moves.push({id:a.id,p});a.facing={x:p.x-a.x,y:p.y-a.y};a.moving=true;},
  kick(a,p,kind,power){calls.kicks.push({id:a.id,p,kind,power});return true;},
  take(a){calls.takes.push(a.id);return false;}};
}
test('9v9 presses with one player per team and preserves formation lanes',()=>{
 const m=soccer(),ops=operations(m);updateSportsAI(m,.016,ops);
 const pressers=m.actors.filter(a=>a.aiTarget&&Math.hypot(a.aiTarget.x-642,a.aiTarget.y-242)<1);
 assert.equal(pressers.length,2);
 const support=m.actors.filter(a=>!a.keeper&&a.aiTarget&&!pressers.includes(a));
 assert.ok(new Set(support.map(a=>a.aiTarget.x)).size>=4);
 assert.ok(support.every(a=>Math.abs(a.aiTarget.x-a.home.x)<13));
});
test('controlled actor remains untouched by movement, cooldown and decisions',()=>{
 const m=soccer(),a=m.actors.find(a=>a.id===m.controlled),before=structuredClone(a),ops=operations(m);
 m.owner=a.id;Object.assign(m.ball,{x:a.x,y:a.y});updateSportsAI(m,.5,ops);
 assert.deepEqual(a,before);assert.ok(!ops.calls.moves.some(c=>c.id===a.id));assert.equal(ops.calls.kicks.length,0);
});
test('keepers never chase midfield and track approaching goal-bound shots',()=>{
 const m=soccer(),ops=operations(m);updateSportsAI(m,.016,ops);
 for(const a of m.actors.filter(a=>a.keeper))assert.ok(Math.abs(a.aiTarget.y-a.home.y)<=9);
 Object.assign(m.ball,{x:624,y:358,vx:8,vy:30,z:6});m.aiClock=1;updateSportsAI(m,.016,ops);
 const keeper=m.actors.find(a=>a.id==='k0');assert.ok(keeper.aiTarget.x>624&&keeper.aiTarget.x<642);assert.ok(keeper.aiTarget.y>=371);
 keeper.x=624;keeper.y=358;updateSportsAI(m,.016,ops);assert.ok(ops.calls.takes.includes('k0'));
});
test('decisions cache for 0.2 seconds and failed steals do not run every frame',()=>{
 const m=soccer(),a=m.actors.find(a=>a.id==='p1-0'),ops=operations(m);Object.assign(m.ball,{x:a.x,y:a.y});
 updateSportsAI(m,.016,ops);const target=a.aiTarget;
 m.ball.x+=30;updateSportsAI(m,.016,ops);assert.equal(a.aiTarget,target);
 m.ball.x=a.x;for(let i=0;i<10;i++)updateSportsAI(m,.016,ops);
 assert.equal(ops.calls.takes.filter(id=>id===a.id).length,1);
 updateSportsAI(m,.1,ops);assert.notEqual(a.aiTarget,target);
});
function basketball(){
 return {type:'basketball',actors:[actor('a',0,48,44),actor('b',0,38,40),actor('c',0,72,40),actor('d',1,47,32),actor('e',1,32,25),actor('f',1,72,25)],controlled:'c',owner:'a',needsClear:false,resetTimer:0,ball:{x:48,y:44,z:0,vx:0,vy:0},hoop:{x:56,y:14,z:12},arena:{x0:25,x1:87,y0:8,y1:70}};
}
test('half-court attack maintains separate support lanes and defense assignments',()=>{
 const m=basketball(),ops=operations(m);updateSportsAI(m,.2,ops);
 const b=m.actors.find(a=>a.id==='b');assert.equal(b.aiTarget.x,38);
 const defense=m.actors.filter(a=>a.team===1).map(a=>a.aiTarget);
 assert.equal(new Set(defense.map(p=>`${p.x}:${p.y}`)).size,3);
});
test('basketball carrier clears first, then shoots at rim height with strong power',()=>{
 const m=basketball(),ops=operations(m);m.needsClear=true;
 updateSportsAI(m,1,ops);assert.equal(m.actors[0].aiTarget.y,55);assert.equal(ops.calls.kicks.length,0);
 m.needsClear=false;updateSportsAI(m,.3,ops);
 assert.equal(ops.calls.kicks.length,1);assert.equal(ops.calls.kicks[0].kind,'shoot');
 assert.deepEqual(ops.calls.kicks[0].p,m.hoop);assert.ok(ops.calls.kicks[0].power>.9);
 updateSportsAI(m,.1,ops);assert.equal(ops.calls.kicks.length,1);
});
test('reset pause runs no decisions or possession operations',()=>{
 const m=soccer(),ops=operations(m);m.resetTimer=1;updateSportsAI(m,.5,ops);
 assert.deepEqual(ops.calls,{moves:[],kicks:[],takes:[]});assert.equal(m.aiClock,undefined);
});
test('AI supports a teammate in possession without trying to steal from them',()=>{
 const m=soccer(),ops=operations(m);m.owner=m.controlled;
 const carrier=m.actors.find(a=>a.id===m.owner),mate=m.actors.find(a=>a.id==='p0-1');
 mate.x=carrier.x+1;mate.y=carrier.y;Object.assign(m.ball,{x:carrier.x,y:carrier.y});
 updateSportsAI(m,.016,ops);assert.ok(!ops.calls.takes.includes(mate.id));
});
test('danger near own goal brings two defenders while keepers remain confined',()=>{
 const m=soccer(),ops=operations(m),carrier=m.actors.find(a=>a.id==='p1-2');
 Object.assign(carrier,{x:640,y:340});m.owner=carrier.id;Object.assign(m.ball,{x:640,y:340});
 updateSportsAI(m,.016,ops);
 const pressers=m.actors.filter(a=>a.team===0&&!a.keeper&&a.aiTarget&&distanceTo(a.aiTarget,m.ball)<1);
 assert.equal(pressers.length,2);
});
const distanceTo=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
test('both soccer teams shoot through the goal line rather than stopping before it',()=>{
 for(const team of [0,1]){
  const m=soccer(),a=m.actors.find(p=>p.id===`p${team}-2`),ops=operations(m);
  Object.assign(a,{x:642,y:team?297:188});m.owner=a.id;Object.assign(m.ball,{x:a.x,y:a.y,z:0});
  updateSportsAI(m,1,ops);const shot=ops.calls.kicks.find(c=>c.id===a.id);assert.equal(shot.kind,'shoot');
  const plan=solveLaunch('soccer',m.ball,shot.p,shot.power,shot.kind),end=sampleLaunch(plan,plan.totalTime);
  assert.ok(team?end.y>380:end.y<105);assert.ok(end.z<8);
 }
});
