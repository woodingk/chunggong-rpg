import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {initSimulation} from '../src/simulation.js';
import {SKILL_SLOTS,skillStates} from '../src/skills.js';
import {attack} from '../src/combat.js';
import {CAMPUS_PROPS} from '../src/campus-props.js';
import {TREES} from '../src/terrain.js';
import {solid,FIELD} from '../src/world.js';
const silent=()=>{};
function ready(){const s=createState('machine');initSimulation(s);s.scene='campus';Object.assign(s.player,{x:640,y:260,facing:{x:1,y:0}});return s;}

test('every skill slot reports its key, name, unlock condition and cooldown',()=>{
 const s=ready();
 assert.deepEqual(SKILL_SLOTS.map(k=>k.key),['Q','E','R','Space']);
 const locked=skillStates(s);
 assert.deepEqual(locked.map(k=>k.unlocked),[false,false,false,true],'처음에는 Q·E·R 이 잠겨 있다');
 for(const k of locked.slice(0,3))assert.ok(k.requirement.length>0,k.key+' 는 해금 조건을 알려 준다');
 for(const k of locked)assert.ok(k.description.length>0,k.key+' 는 설명이 있다');
});

test('unlocking Q makes it usable and the panel counts the cooldown down',()=>{
 const s=ready();
 assert.equal(attack(s,'q',s.player.facing,silent),false,'전투 숙련 5 전에는 Q 가 나가지 않는다');
 s.proficiencies.combat=5;
 assert.equal(attack(s,'q',s.player.facing,silent),true);
 const [q]=skillStates(s);
 assert.equal(q.unlocked,true);assert.equal(q.ready,false);
 assert.ok(q.remaining>0&&q.ratio>0&&q.ratio<=1,'남은 쿨타임 비율이 0~1');
 s.player.qCooldown=0;
 assert.equal(skillStates(s)[0].ready,true);
});

test('E heals and shows its own cooldown separately from Q',()=>{
 const s=ready();s.proficiencies.life=10;s.player.hp=60;
 assert.equal(attack(s,'e',s.player.facing,silent),true);
 assert.equal(s.player.hp,80);
 const [q,e]=skillStates(s);
 assert.equal(e.ready,false);assert.ok(e.remaining>7);
 assert.equal(q.remaining,0,'E 를 써도 Q 쿨타임은 돌지 않는다');
});

test('the field gets a blue court, hoops in front of a shaded cheering stand, and trees with benches behind',()=>{
 const byId=id=>CAMPUS_PROPS.find(o=>o.id===id);
 const court=byId('blue-court'),stand=byId('cheer-stand');
 assert.equal(court.type,'bluecourt');
 assert.ok(court.x>=FIELD.x+FIELD.w,'코트는 운동장 잔디 바깥, 담장 안쪽');
 assert.equal(court.hoops.length,2,'코트 라인은 골대 두 개에 맞춰 그린다');
 assert.ok(Math.abs(court.y+court.d-298.5)<6,'코트 남쪽 끝은 본관 공동현관에서 그은 직선(y 298.5)');
 const bank=CAMPUS_PROPS.find(o=>o.type==='terrace');
 assert.ok(bank.w>150,'운동장 뒤쪽은 따로 떨어진 계단이 아니라 길게 이어진 단차다');
 assert.ok(bank.y+bank.d<=court.y,'단차가 코트보다 뒤쪽(북쪽)');
 assert.ok(bank.y+bank.d<95,'단차가 운동장 잔디를 침범하지 않는다');
 const hoops=CAMPUS_PROPS.filter(o=>o.type==='hoop');
 assert.equal(hoops.length,2,'코트 위 농구 골대는 두 개');
 const [back,mid]=hoops;
 assert.equal(back.face,'south','뒤쪽 골대는 장성관(체육관 · 남쪽)을 바라본다');
 assert.equal(mid.face,'both','가운데 골대는 양면');
 assert.ok(back.y<mid.y,'외편 골대가 학교 뒤쪽에 더 가깝다');
 assert.ok(Math.abs(mid.y+mid.d/2-174)<12,'양면 골대는 축구 골대(105)와 중앙원(242.5) 가운데쯤');
 for(const h of hoops){
  assert.ok(h.x>=court.x&&h.x+h.w<=court.x+court.w,h.id+' 는 파란 코트 위');
  assert.ok(h.x+h.w<=stand.x,h.id+' 는 응원석 앞');
 }
 assert.equal(stand.solid,true);
 assert.equal(solid({x:stand.x+stand.w/2,y:stand.y+stand.d/2}),true,'응원석은 통과할 수 없다');
 const backline=Math.max(...hoops.map(h=>h.x+h.w));
 const benches=CAMPUS_PROPS.filter(o=>o.type==='parkbench'&&!o.lift);
 assert.ok(benches.length>=2);
 for(const b of benches)assert.ok(b.x>=backline,b.id+' 는 골대 뒤편');
 assert.ok(TREES.filter(t=>t.z>0&&t.y<bank.y+bank.d).length>=5,'뒤쪽 단차 위 잔디에 나무가 늘어선다');
 assert.ok(CAMPUS_PROPS.filter(o=>o.type==='parkbench'&&o.lift>0).length>=3,'단차 위에 벤치가 놓인다');
 assert.equal(stand.noFade,true,'응원석은 통째로 흐려지지 않고 햇빛막이만 비친다');
});
