// 전투 연출(VFX) 개편: 연출만 바뀌고 전투 수치 · 판정은 그대로인지, 무기 모션군 · 색 · 등급 규칙이 맞는지 확인한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {attack,makeMonster,updateCombat} from '../src/combat.js';
import {COMBAT} from '../src/config.js';
import {ULTIMATES} from '../src/growth.js';
import {TOUR_PLACES} from '../src/tour-data.js';
import {weaponStats} from '../src/inventory.js';
import {strikeStyle,DEPT_FX,drawStrike,drawImpact,drawResonance,drawUltimateVfx,strikeBehind,STRIKE_LIFE,Q_LIFE,R_LIFE} from '../src/combat-vfx.js';
import {pickPlayerFrame,loadedPlayerSheets} from '../src/player-sprite.js';

const WEAPONS=[null,'boxingGlove','badmintonRacket','architecture-hero-weapon','machine-hero-weapon','electric-hero-weapon','civil-hero-weapon',
 'architecture-weapon','machine-weapon','electric-weapon','civil-weapon'];
const DEPTS=['architecture','machine','electric','civil'];

test('normal attacks: three weapon families with their own look',()=>{
 const fam=id=>strikeStyle(id).family;
 for(const id of [null,'boxingGlove','machine-hero-weapon','machine-weapon'])assert.equal(fam(id),'punch',id);
 for(const id of ['badmintonRacket','architecture-hero-weapon','architecture-weapon','civil-hero-weapon','civil-weapon'])assert.equal(fam(id),'swing',id);
 for(const id of ['electric-hero-weapon','electric-weapon'])assert.equal(fam(id),'thrust',id);
 // 스윙형 안에서도 무게가 다르다: 라켓은 가볍게, 검은 날카롭게, 파쇄추는 무겁게
 assert.equal(strikeStyle('badmintonRacket').weight,'light');
 assert.equal(strikeStyle('architecture-weapon').weight,'blade');
 assert.equal(strikeStyle('civil-hero-weapon').weight,'heavy');
 assert.equal(strikeStyle('civil-weapon').weight,'heavy');
});

test('colors: fist · glove · racket are white, hero · legend use the department color, legend is bigger',()=>{
 for(const id of [null,'boxingGlove','badmintonRacket']){const s=strikeStyle(id);assert.equal(s.tier,'plain',id);assert.equal(s.palette.glow,'#ffffff',id);assert.equal(s.scale,1);}
 for(const dept of DEPTS){
  const hero=strikeStyle(`${dept}-hero-weapon`),legend=strikeStyle(`${dept}-weapon`);
  assert.equal(hero.tier,'hero');assert.equal(legend.tier,'legend');
  assert.equal(hero.palette,DEPT_FX[dept]);assert.equal(legend.palette,DEPT_FX[dept]);
  assert.ok(legend.scale>hero.scale&&hero.scale>1,dept);
 }
 const mains=new Set(DEPTS.map(d=>DEPT_FX[d].main));assert.equal(mains.size,4,'학과 색 네 가지가 서로 다르다');
});

function graduate(department){const s=createState(department);s.quests.tour={};for(const t of TOUR_PLACES)s.quests.tour[t.id]=true;s.proficiencies.combat=20;
 Object.assign(s.player,{x:620,y:260,facing:{x:1,y:1}});s.monsters=[];s.effects=[];return s;}
function dummy(s,x,y){const m=makeMonster('sandbag',s.player.x+x,s.player.y+y,'campus','qa-'+x+'-'+y);m.hp=m.maxHp=99999;m.pause=999;m.fade=0;s.monsters.push(m);return m;}

test('combat numbers, cooldowns and judgment timing are unchanged',()=>{
 for(const dept of DEPTS){
  // Q: 누르는 순간 원 안 360° 판정, 피해 = 기본식
  let s=graduate(dept);s.equipment=`${dept}-hero-weapon`;const m=dummy(s,-10,-10);
  assert.equal(attack(s,'q',{x:1,y:1}),true);
  assert.ok(m.hp<99999,'Q 는 누르는 순간 등 뒤까지 맞는다');
  assert.equal(s.player.qCooldown,COMBAT.qCooldown);
  const q=s.effects.find(e=>e.kind==='q');assert.equal(q.radius,COMBAT.qRange);assert.equal(q.life,Q_LIFE);
  // R: 누르는 순간 판정, 피해 = ULTIMATES 표, 쿨타임 18
  s=graduate(dept);const r0=dummy(s,12,4);assert.equal(attack(s,'r',{x:1,y:1}),true);
  assert.equal(99999-r0.hp,ULTIMATES[dept].power);assert.equal(s.player.rCooldown,18);
  const u=s.effects.find(e=>e.kind==='ultimate');assert.equal(u.radius,ULTIMATES[dept].radius);assert.equal(u.department,dept);assert.equal(u.life,R_LIFE);
  assert.equal(u.name,ULTIMATES[dept].name);
 }
 // 일반 공격: 판정은 여전히 impact 순간(pendingAttacks), 사거리 · 쿨타임 그대로
 for(const id of WEAPONS){
  const s=graduate('machine');s.equipment=id;const m=dummy(s,4,4);
  attack(s,'light',{x:1,y:1});const a=s.player.attackAnimation;
  assert.equal(m.hp,99999,'impact 전에는 맞지 않는다');
  assert.equal(s.player.attackCooldown,weaponStats(s).cooldown);
  updateCombat(s,a.impact+1e-4,()=>{});
  assert.ok(m.hp<99999,`${id} impact 에 맞는다`);
  const e=s.effects.find(e=>e.kind==='light');assert.equal(e.equipment,id);assert.equal(e.radius,weaponStats(s).range);assert.ok(e.life<=STRIKE_LIFE);
  const spark=s.effects.find(e=>e.kind==='impact-spark');assert.equal(spark.equipment,id);assert.equal(spark.strike,'light');
 }
});

test('Q and R keep the held-weapon standing pose (no attack sheet)',()=>{
 const sheets=loadedPlayerSheets(),proto=Object.getPrototypeOf(sheets);
 Object.setPrototypeOf(sheets,new Proxy({},{get:(t,k)=>typeof k==='string'?{frameCount:8,key:k}:undefined}));
 try{
  for(const kind of ['q','r']){
   const player={x:0,y:0,facing:{x:1,y:1},attackAnimation:{kind,equipment:'electric-weapon',aim:{x:1,y:1},duration:.5,remaining:.3,impact:.2}};
   const v=pickPlayerFrame(player,0,'thrust','electric-weapon');assert.notEqual(v.state,'attack',kind);
   player.moving=true;assert.notEqual(pickPlayerFrame(player,0,'thrust','electric-weapon').state,'attack');
  }
  const player={x:0,y:0,facing:{x:1,y:1},attackAnimation:{kind:'light',equipment:'electric-weapon',aim:{x:1,y:1},duration:.5,remaining:.3,impact:.2}};
  assert.equal(pickPlayerFrame(player,0,'thrust','electric-weapon').state,'attack','일반 공격은 공격 자세 그대로');
 }finally{Object.setPrototypeOf(sheets,proto);}
});

// 그리기 함수가 모든 조합 · 단계 · 층에서 오류 없이 돌고 save/restore 가 맞는지(가짜 캔버스)
function fakeDraw(){
 let depth=0,calls=0,maxDepth=0;
 const grad={addColorStop(){}};
 const c=new Proxy({globalAlpha:1,globalCompositeOperation:'source-over'},{get(t,k){
  if(k==='save')return()=>{depth++;maxDepth=Math.max(maxDepth,depth);};
  if(k==='restore')return()=>{depth--;};
  if(k==='createLinearGradient'||k==='createRadialGradient')return()=>grad;
  if(k in t)return t[k];
  return()=>{calls++;};
 },set(t,k,v){if(k==='globalAlpha'&&!(Number.isFinite(v)))throw new Error('globalAlpha '+v);t[k]=v;return true;}});
 const p=(x,y,z=0)=>({x:640+(x-y)*.8*7.2,y:470+(x+y)*.42*7.2-z*7.2});
 return {d:{c,p,label(){}},state:()=>({depth,calls,maxDepth})};
}
test('every VFX draws without errors and keeps the canvas state balanced',()=>{
 const {d,state}=fakeDraw();
 for(const id of WEAPONS)for(const kind of ['light','heavy'])for(const aim of [{x:1,y:1},{x:-1,y:-1},{x:.7,y:-.7},{x:-.7,y:.7}])for(const u of [0,.1,.3,.5,.8,.99]){
  const life=STRIKE_LIFE*(1-u)||.001;
  drawStrike(d,{kind,source:'player',x:600,y:260,aim,radius:9,equipment:id,life,full:STRIKE_LIFE,seed:7});
  drawImpact(d,{kind:'impact-spark',strike:kind,x:606,y:266,aim,radius:6.5,equipment:id,life:.3*(1-u)||.001,seed:3});
 }
 for(const dept of DEPTS)for(const layer of ['ground','back','front'])for(const u of [0,.05,.15,.3,.45,.55,.6,.7,.85,.99]){
  drawResonance(d,{kind:'q',x:600,y:260,radius:COMBAT.qRange,department:dept,life:Q_LIFE*(1-u)||.001,full:Q_LIFE},layer,u*3);
  drawUltimateVfx(d,{kind:'ultimate',x:600,y:260,radius:ULTIMATES[dept].radius,department:dept,life:R_LIFE*(1-u)||.001,full:R_LIFE,name:ULTIMATES[dept].name},layer,u*5);
  drawImpact(d,{kind:'impact-spark',strike:'r',department:dept,x:606,y:266,aim:{x:1,y:1},radius:9,life:.2,seed:1});
 }
 assert.equal(state().depth,0,'save/restore 짝');assert.ok(state().calls>1000);
});

test('back-facing strikes are drawn behind the character',()=>{
 assert.equal(strikeBehind({kind:'light',source:'player',aim:{x:-1,y:-1}}),true);
 for(const aim of [{x:1,y:1},{x:.7,y:-.7},{x:-.7,y:.7}])assert.equal(strikeBehind({kind:'light',source:'player',aim}),false);
 assert.equal(strikeBehind({kind:'q',source:'player',aim:{x:-1,y:-1}}),false);
});
