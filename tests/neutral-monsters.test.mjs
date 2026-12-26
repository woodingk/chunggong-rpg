import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {initSimulation,updateSimulation,spawnable,NEUTRAL_SPAWNS,SPAWNS,SPAWN_POINTS} from '../src/simulation.js';
import {MONSTER_TYPES,makeMonster,monsterTag,monsterAI,updateCombat,provoke,attack} from '../src/combat.js';
import {solid,insidePolygon,onPitch,PITCH,FIELD,BUILDINGS} from '../src/world.js';
import {ULTIMATES} from '../src/growth.js';
import {skillStates,SKILL_SLOTS} from '../src/skills.js';
import {CONTROL_GROUPS} from '../src/controls.js';
import {TOUR_PLACES} from '../src/tour-data.js';
import {PRICE,RARITY_ORDER,shopStock} from '../src/inventory.js';
import {CONFIG,COMBAT} from '../src/config.js';
const silent=()=>{};
const NEUTRAL=['hurdle','whistle','sandbag','tray'];

// ── 1. 장비 가격 ────────────────────────────────────────
test('shop prices are one flat number per rarity',()=>{
 // 2026-09-28 상점 가격 밸런스: 레전드 50, 나머지는 능력치 비율로
 assert.equal(PRICE['보통'],10);
 assert.equal(PRICE['희귀'],20);
 assert.equal(PRICE['영웅'],35);
 assert.equal(PRICE['레전드'],50);
 assert.ok(PRICE['영웅']>PRICE['희귀']&&PRICE['영웅']<PRICE['레전드'],'영웅은 희귀와 레전드 사이');
 for(let i=1;i<RARITY_ORDER.length;i++)assert.ok(PRICE[RARITY_ORDER[i]]>PRICE[RARITY_ORDER[i-1]]);
 // 같은 등급이면 장비 종류와 상관없이 값이 같다
 const byRarity={};
 for(const it of shopStock())(byRarity[it.rarity]??=new Set()).add(it.price);
 for(const [rarity,prices] of Object.entries(byRarity))
  assert.deepEqual([...prices],[PRICE[rarity]],`${rarity} 는 값이 하나`);
 assert.ok(Math.max(...shopStock().map(it=>it.price))<=50,'가장 비싼 장비도 50점');
});

// ── 2. 중립 몬스터 4종 ──────────────────────────────────
test('four neutral monsters join as two melee and two ranged',()=>{
 for(const id of NEUTRAL)assert.ok(MONSTER_TYPES[id],`${id} 가 있다`);
 const list=Object.entries(MONSTER_TYPES).filter(([,t])=>t.neutral);
 assert.equal(list.length,4,'중립은 4종');
 assert.deepEqual(list.map(([,t])=>t.attack).sort(),['melee','melee','ranged','ranged']);
 for(const [id,t] of list){
  assert.equal(t.dept,null,`${id} 는 학과가 없다`);
  assert.equal(monsterTag(id).short,'중립',`${id} 이름표는 [중립]`);
  assert.equal(t.hp,Math.round(t.hits*22.4),`${id} 체력은 hits 에서 나온다`);
  assert.ok(t.name.length>1&&t.drop,`${id} 는 이름과 드랍이 있다`);
  if(t.attack==='ranged')assert.ok(t.shot.range>20&&t.shot.windup>0&&t.shot.cool>0,`${id} 투사체`);
  else assert.ok(t.reach>0&&t.windup>0,`${id} 근접 사거리`);
  const ai=monsterAI(id);
  assert.ok(ai.disengageDistance>ai.chaseDistance,`${id} 이탈 > 추적`);
 }
});

test('neutral monsters stay non-aggressive until they are hit',()=>{
 for(const id of NEUTRAL){
  const s=createState('machine');initSimulation(s);s.scene='campus';
  Object.assign(s.player,{x:200,y:300,facing:{x:1,y:0}});
  const m=makeMonster(id,206,300);s.monsters=[m];s.npcs=[];s.balls=[];
  for(let i=0;i<60*6;i++)updateCombat(s,1/60,silent);
  assert.equal(s.player.hp,100,`${id} 는 먼저 때리지 않는다`);
  assert.equal(m.aggro,0,`${id} 는 적대 상태가 아니다`);
  provoke(m);
  assert.ok(m.aggro>0,`${id} 는 맞으면 적대가 된다`);
  // 멀리 도망가면 추적을 포기한다
  s.player.x=m.x+monsterAI(id).disengageDistance+10;   // 배회로 자리를 옮겼을 수 있으니 지금 위치 기준
  updateCombat(s,1/60,silent);
  assert.equal(m.aggro,0,`${id} 는 멀어지면 포기한다`);
 }
});

// ── 3. 스폰 자리와 축구장 금지 구역 ─────────────────────
test('neutral spawn points sit on the track and the four life zones, never on the pitch',()=>{
 assert.equal(NEUTRAL_SPAWNS.length,28,'네 구역 × 7자리');
 assert.equal(SPAWN_POINTS.length,SPAWNS.length+NEUTRAL_SPAWNS.length);
 const site=Object.fromEntries(BUILDINGS.map(b=>[b.id,b]));
 const near=(p,b)=>Math.hypot(Math.max(b.x-p.x,0,p.x-(b.x+b.w)),Math.max(b.y-p.y,0,p.y-(b.y+b.d)));
 const TRACK={x:543,y:81,w:199,d:318};                     // 잔디를 둘러싼 우레탄 트랙 바깥 테두리
 const zones={
  track:p=>p.x>TRACK.x&&p.x<TRACK.x+TRACK.w&&p.y>TRACK.y&&p.y<TRACK.y+TRACK.d,
  gym:p=>near(p,site.gym)<=30,
  jangseong:p=>near(p,site.jangseong)<=30,
  cafeteria:p=>near(p,site.cafeteria)<=30,
 };
 const seen=new Set();
 for(const p of NEUTRAL_SPAWNS){
  assert.ok(MONSTER_TYPES[p.kind]?.neutral,`${p.kind} 는 중립 몬스터`);
  assert.equal(solid(p,'campus',3),false,`${p.kind} 자리가 막혀 있다`);
  assert.equal(insidePolygon(p),true,`${p.kind} 자리가 담장 밖이다`);
  const zone=Object.entries(zones).find(([,test])=>test(p));
  assert.ok(zone,`${p.kind}(${p.x},${p.y}) 가 지정한 네 구역 밖이다`);
  seen.add(zone[0]);
 }
 assert.deepEqual([...seen].sort(),['cafeteria','gym','jangseong','track'],'네 구역 모두 출현지가 있다');
 // 축구장 안에는 학과 · 중립 통틀어 단 한 자리도 없다
 for(const p of SPAWN_POINTS)assert.equal(onPitch(p),false,`${p.kind}(${p.x},${p.y}) 가 인조잔디 축구장 안이다`);
 assert.equal(PITCH,FIELD);
 assert.equal(onPitch({x:FIELD.x+FIELD.w/2,y:FIELD.y+FIELD.d/2}),true,'축구장 한가운데는 금지 구역');
 assert.equal(onPitch({x:549,y:240}),false,'서쪽 트랙은 허용 구역');
});

test('the simulation never places a monster inside the pitch',()=>{
 const s=createState('machine');initSimulation(s);s.scene='campus';s.time=550;
 Object.assign(s.player,{x:100,y:560});                     // 교문 반대쪽 구석
 s.viewport={width:1280,height:800,zoom:3.2};
 for(let i=0;i<4000;i++)updateSimulation(s,.1,silent);
 assert.ok(s.monsters.length>=10,`실제로 여러 마리가 나온다 (${s.monsters.length})`);
 assert.ok(s.monsters.length<=CONFIG.maxMonsters);
 for(const m of s.monsters)assert.equal(onPitch(m),false,`${m.name} 이 축구장 안에 있다`);
});

test('a track monster never wanders onto the grass',()=>{
 const s=createState('machine');initSimulation(s);s.scene='campus';
 Object.assign(s.player,{x:100,y:560});                     // 아주 멀리 — 배회만 한다
 const m=makeMonster('hurdle',549,330);s.monsters=[m];s.npcs=[];s.balls=[];
 let moved=0,last={x:m.x,y:m.y};
 for(let i=0;i<60*120;i++){
  updateCombat(s,1/60,silent);
  assert.equal(onPitch(m),false,`배회 중 잔디 침범 (${m.x.toFixed(1)},${m.y.toFixed(1)})`);
  moved+=Math.hypot(m.x-last.x,m.y-last.y);last={x:m.x,y:m.y};
 }
 assert.ok(moved>20,`그래도 제자리에 굳어 있지는 않다 (이동 ${moved.toFixed(1)})`);
});

// ── 4. 학과별 R 스킬 ────────────────────────────────────
test('every department R is driven by the ULTIMATES table, not by hardcoded branches',()=>{
 const shapes=new Set(),names=new Set();
 for(const dept of ['architecture','machine','electric','civil']){
  const u=ULTIMATES[dept];
  assert.ok(u.name&&u.description&&u.effect,`${dept} 는 이름·설명·효과가 있다`);
  assert.ok(u.radius>0&&u.power>0,`${dept} 는 범위와 위력이 있다`);
  assert.ok(u.shape,`${dept} 는 연출 모양 이름이 있다`);
  shapes.add(u.shape);names.add(u.name);
 }
 assert.equal(shapes.size,4,'네 학과의 연출이 서로 다르다');
 assert.equal(names.size,4,'네 학과의 이름이 서로 다르다');
 // 전기전자과 뇌광 회로망은 그대로 보존한다
 assert.equal(ULTIMATES.electric.name,'뇌광 회로망');
 assert.equal(ULTIMATES.electric.radius,COMBAT.rRadius);
 assert.equal(ULTIMATES.electric.power,125);
 assert.equal(ULTIMATES.electric.color,'#a6dfff');
 assert.equal(ULTIMATES.electric.description,'넓은 회로망의 적들에게 번개를 전달합니다.');
 assert.equal(ULTIMATES.electric.shape,'circuit');
 assert.equal(ULTIMATES.electric.heal,undefined);
 assert.equal(ULTIMATES.electric.shield,undefined);
 // Revision 82: 범위는 네 학과 공통 하나(COMBAT.rRadius) — 학과 차이는 위력과 후속 효과로만
 const radii=['architecture','machine','electric','civil'].map(d=>ULTIMATES[d].radius);
 assert.deepEqual(radii,[COMBAT.rRadius,COMBAT.rRadius,COMBAT.rRadius,COMBAT.rRadius],'범위가 같다');
 assert.equal(Math.max(...['architecture','machine','electric','civil'].map(d=>ULTIMATES[d].power)),ULTIMATES.machine.power,'자동화기계과가 가장 세다');
});

test('R reads its side effects from the table for whichever department was chosen',()=>{
 for(const dept of ['architecture','machine','electric','civil']){
  const s=createState(dept);initSimulation(s);s.scene='campus';
  Object.assign(s.player,{x:200,y:300,hp:50,facing:{x:1,y:0}});
  s.monsters=[];s.npcs=[];s.balls=[];
  s.quests.tour=Object.fromEntries(TOUR_PLACES.map(p=>[p.id,true]));   // 탐방 8곳 완료
  const u=ULTIMATES[dept];
  const [,,r]=skillStates(s);
  assert.equal(r.name,u.name,`${dept} 의 R 이름이 학과 데이터에서 온다`);
  assert.equal(r.description,u.description);
  assert.equal(r.tone,u.color,`${dept} 아이콘 색이 학과 데이터에서 온다`);
  assert.equal(r.unlocked,true,`${dept} R 해금`);
  assert.equal(attack(s,'r',{x:1,y:0},silent),true);
  assert.equal(s.player.hp,50+(u.heal||0),`${dept} 회복량`);
  assert.equal(s.player.shield||0,u.shield||0,`${dept} 보호막`);
 }
});

test('Q stays a shared skill that does not depend on the department',()=>{
 const q=SKILL_SLOTS[0];
 assert.equal(q.key,'Q');
 assert.equal(typeof q.description,'string','Q 설명은 학과를 보지 않는 고정 문자열');
 assert.equal(typeof q.label,'string');
 assert.equal(q.name,undefined,'Q 는 학과별 이름이 없다');
 const names=new Set();
 for(const dept of ['architecture','machine','electric','civil']){
  const s=createState(dept);initSimulation(s);
  const [state]=skillStates(s);
  names.add(state.name+'|'+state.description);
 }
 assert.equal(names.size,1,'네 학과에서 Q 는 완전히 같다');
});

// ── 5. 스킬 아이콘과 조작키 안내 ────────────────────────
test('each skill icon carries everything the tooltip needs',()=>{
 const s=createState('electric');initSimulation(s);
 for(const k of skillStates(s)){
  assert.ok(k.icon&&k.icon.includes('<'),k.key+' 아이콘 도형');
  assert.match(k.tone,/^#[0-9a-f]{3,8}$/i,k.key+' 아이콘 색');
  assert.ok(k.name.length>0&&k.description.length>0,k.key+' 이름과 설명');
  assert.ok(k.cooldownText.endsWith('초'),k.key+' 쿨타임 표기');
  assert.ok(k.ratio>=0&&k.ratio<=1);
 }
 const e=skillStates(s)[1];
 assert.ok(e.effect.includes('20'),'E 효과 요약');
});

test('the control sheet lists every key the game actually binds',()=>{
 assert.deepEqual(CONTROL_GROUPS.map(g=>g.title),['이동','전투','상호작용','메뉴']);
 const flat=CONTROL_GROUPS.flatMap(g=>g.keys.map(([k])=>k)).join(' ');
 for(const key of ['W A S D','Shift','Space','좌클릭','우클릭','Q','E','R','F','I','J','M','T','Esc'])
  assert.ok(flat.includes(key),`${key} 안내가 빠졌다`);
 assert.ok(flat.includes('?'),'? 안내가 빠졌다');
 // 한 화면에 들어오도록 줄 수를 제한한다
 const rows=CONTROL_GROUPS.reduce((n,g)=>n+g.keys.length,0);
 assert.ok(rows<=20,`조작키 줄 수 ${rows} 는 한 화면 분량`);
 for(const g of CONTROL_GROUPS){
  assert.ok(g.keys.length<=6,`${g.title} 묶음이 너무 길다`);
  for(const [key,text] of g.keys)assert.ok(key.length&&text.length,`${g.title} 설명 누락`);
 }
});

// ── 6. 한 자리에 서 있어도 주변이 다시 채워지는가 ─────────
test('standing in one place still refills the surroundings',()=>{
 const spot={x:300,y:400};                                  // 전기전자과 앞
 const s=createState('electric');initSimulation(s);s.scene='campus';s.time=550;
 s.viewport={width:1440,height:900,zoom:CONFIG.zoom};
 Object.assign(s.player,spot);
 const onScreen=()=>s.monsters.filter(m=>{
  const dx=m.x-spot.x,dy=m.y-spot.y;
  return Math.abs(.8*(dx-dy)*CONFIG.zoom)<720&&Math.abs(.42*(dx+dy)*CONFIG.zoom)<450;}).length;
 const sample=seconds=>{for(let i=0;i<60*seconds;i++){Object.assign(s.player,spot);updateSimulation(s,1/60,silent);}return onScreen();};
 const warm=[sample(40),sample(5),sample(5),sample(5),sample(5)];
 const before=Math.round(warm.reduce((a,b)=>a+b,0)/warm.length);
 assert.ok(Math.min(...warm)>=1,`서 있기만 해도 화면이 비지 않는다 (${warm.join(',')})`);
 assert.ok(before>=3,`서 있기만 해도 화면에 여러 마리가 보인다 (평균 ${before}마리)`);
 // 화면 안을 전부 정리한 뒤에도 다시 채워진다
 s.monsters=s.monsters.filter(m=>Math.hypot(m.x-spot.x,m.y-spot.y)>150);
 const cleared=onScreen();
 for(let i=0;i<60*25;i++){Object.assign(s.player,spot);updateSimulation(s,1/60,silent);}
 const after=onScreen();
 assert.ok(after>before-2,`정리한 뒤 25초 안에 다시 찬다 (${cleared} → ${after}, 원래 ${before})`);
});

test('the spawn guard is small enough to leave room around the player',()=>{
 // 화면 전체를 막으면 서 있는 자리가 영원히 비어 버린다. 가로·세로 22% 이내만 막는다.
 assert.ok(CONFIG.spawnScreenGuard<=.25,'화면 금지 구역은 한가운데뿐');
 assert.ok(CONFIG.spawnMinDistance<=50&&CONFIG.spawnMinDistance>=30,'너무 가깝지도 멀지도 않게');
 assert.ok(CONFIG.spawnBurst>=2,'한 번에 여러 자리를 채운다');
 assert.ok(CONFIG.spawnFade>0,'나타날 때 서서히 또렷해진다');
 const s=createState('electric');initSimulation(s);s.scene='campus';
 s.viewport={width:1440,height:900,zoom:CONFIG.zoom};
 Object.assign(s.player,{x:300,y:400});
 const open=SPAWN_POINTS.filter(p=>spawnable(s,p)).length;
 assert.ok(open>SPAWN_POINTS.length*.7,`대부분의 자리가 열려 있다 (${open}/${SPAWN_POINTS.length})`);
});

test('no spawn point hugs the pitch edge closely enough to switch its guard off',()=>{
 // home 이 축구장 경계 4 안쪽이면 배회 금지 규칙이 스스로 꺼진다. 그런 자리는 두지 않는다.
 for(const p of SPAWN_POINTS)
  assert.equal(onPitch(p,4),false,`${p.kind}(${p.x},${p.y}) 가 축구장 경계에 너무 붙어 있다`);
});

// ── 7. 전투 조정: Q 360° · 원거리 사거리 · 끈질긴 어그로 ──
test('Q sweeps the whole circle it draws, not just the facing cone',()=>{
 const s=createState('machine');initSimulation(s);s.scene='campus';
 s.proficiencies.combat=10;s.npcs=[];s.balls=[];s.drops=[];s.effects=[];
 Object.assign(s.player,{x:620,y:250,facing:{x:1,y:0}});
 const R=COMBAT.qRange;
 // 원 안쪽을 여덟 방향으로 둘러싼다 — 정면 · 옆 · 등 뒤까지
 const ring=[];
 for(let i=0;i<8;i++){
  const a=i/8*Math.PI*2;
  ring.push(makeMonster('golem',620+Math.cos(a)*(R-8),250+Math.sin(a)*(R-8)));
 }
 const outside=makeMonster('golem',620+R+14,250);                  // 원 밖은 맞지 않는다
 s.monsters=[...ring,outside];
 const before=s.monsters.map(m=>m.hp);
 assert.equal(attack(s,'q',{x:1,y:0},silent),true);
 ring.forEach((m,i)=>assert.ok(m.hp<before[i],`${i*45}° 방향의 적도 맞는다 (hp ${m.hp})`));
 assert.equal(outside.hp,before.at(-1),'원 밖은 맞지 않는다');
 // 평타는 여전히 바라보는 방향만
 const t=createState('machine');initSimulation(t);t.scene='campus';
 t.npcs=[];t.balls=[];t.drops=[];t.effects=[];
 Object.assign(t.player,{x:620,y:250,facing:{x:1,y:0}});
 const behind=makeMonster('golem',612,250);t.monsters=[behind];
 const hp0=behind.hp;
 attack(t,'light',{x:1,y:0},silent);
 assert.equal(behind.hp,hp0,'평타는 등 뒤를 때리지 않는다');
});

test('ranged monsters shoot no further than the player Q reach',()=>{
 const ranged=Object.entries(MONSTER_TYPES).filter(([,t])=>t.attack==='ranged');
 assert.equal(ranged.length,6);
 for(const [id,t] of ranged)
  assert.equal(t.shot.range,COMBAT.qRange,`${id} 사거리는 Q 와 같다`);
 // 실제로 그 밖에서는 맞지 않는다
 const s=createState('machine');initSimulation(s);s.scene='campus';
 s.npcs=[];s.balls=[];s.drops=[];s.effects=[];s.projectiles=[];
 Object.assign(s.player,{x:620,y:250});
 const m=makeMonster('android',620+COMBAT.qRange+16,250);s.monsters=[m];
 provoke(m);m.home={x:m.x,y:m.y};
 for(let i=0;i<60*4;i++){Object.assign(m,{x:620+COMBAT.qRange+16,y:250});updateCombat(s,1/60,silent);}
 assert.equal(s.player.hp,100,'Q 사거리 밖에서는 쏘지 못한다');
});

test('a provoked monster keeps chasing while it can still see the player',()=>{
 const s=createState('machine');initSimulation(s);s.scene='campus';
 s.viewport={width:1440,height:900,zoom:CONFIG.zoom};
 s.npcs=[];s.balls=[];s.drops=[];s.effects=[];
 Object.assign(s.player,{x:620,y:250});
 const m=makeMonster('firefly',640,250);s.monsters=[m];
 provoke(m);
 const ai=monsterAI('firefly');
 // 화면 안에서 계속 도망다녀도 추적 시간이 마르지 않는다
 for(let step=0;step<6;step++){
  Object.assign(s.player,{x:620+step*14,y:250+step*6});
  // 어그로 유지만 보는 테스트라 체력은 계속 채워 둔다(쓰러지면 몬스터가 멈춘다)
  for(let i=0;i<Math.round(ai.aggroDuration*60);i++){s.player.hp=s.player.maxHp;updateCombat(s,1/60,silent);}
  assert.ok(m.aggro>0,`${(step+1)*ai.aggroDuration}초가 지나도 계속 쫓는다`);
 }
 assert.ok(Math.hypot(m.x-m.home.x,m.y-m.home.y)>ai.wanderRadius,'배회 반경을 넘어 따라온다');
 // 화면 밖으로 사라지면 그때 포기한다
 Object.assign(s.player,{x:m.x,y:m.y+240});
 for(let i=0;i<Math.round(ai.aggroDuration*60)+40;i++){s.player.hp=s.player.maxHp;updateCombat(s,1/60,silent);}
 assert.equal(m.aggro,0,'시야 밖으로 놓치면 포기한다');
});
