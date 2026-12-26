import {landAttack as attack} from './attack-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {makeMonster,updateCombat,provoke,monsterAI,monsterTag,MONSTER_TYPES,setLootRng} from '../src/combat.js';
import {SPAWNS} from '../src/simulation.js';
import {BUILDINGS,solid} from '../src/world.js';
import {addItem,equipItem,weaponStats,WEAPON_STYLES,ITEMS} from '../src/inventory.js';
import {COMBAT,MONSTER_AI,CONFIG} from '../src/config.js';
import {lootShape,lootPose,lootRarity,lootPrecious} from '../src/loot-art.js';
import {interact} from '../src/interactions.js';
const silent=()=>{};
function arena(weapon=null,x=620,y=250){
 const s=createState('machine');Object.assign(s.player,{x,y});
 s.monsters=[];s.drops=[];s.npcs=[];s.balls=[];s.effects=[];
 if(weapon){addItem(s,weapon);equipItem(s,0);}
 return s;
}
const home=m=>Math.hypot(m.x-m.home.x,m.y-m.home.y);

// ── 1. 타격감 ────────────────────────────────────────────
test('every weapon swings slower than before while keeping its own identity',()=>{
 // 2026-09-26 무기 리워크: 학과 영웅 무기는 옛 보통·희귀 무기(설계검·건틀릿·쌍극창·파쇄추)의 속도를 이어받았다.
 const previous={'architecture-hero-weapon':.4,'machine-hero-weapon':.24,'electric-hero-weapon':.38,'civil-hero-weapon':.65};
 let last=0;
 for(const [id,old] of Object.entries(previous)){
  const s=arena(id),now=weaponStats(s).cooldown;
  assert.ok(now>old,`${id} 공격 간격이 이전(${old})보다 느려야 한다`);
  assert.equal(Math.round(now*1000),Math.round(old*COMBAT.attackTempo*1000),`${id} 는 같은 배수로 느려진다`);
  last=now;
 }
 // 빠른 연타 ↔ 강한 강타의 순서는 그대로다
 const order=['machine-hero-weapon','electric-hero-weapon','architecture-hero-weapon','civil-hero-weapon'].map(id=>weaponStats(arena(id)).cooldown);
 for(let i=1;i<order.length;i++)assert.ok(order[i]>order[i-1],'무기별 속도 순서 유지');
 assert.ok(last>0);
});

test('a single hit is heavier: bigger number, hit-stop, flash and recoil',()=>{
 const s=arena('architecture-hero-weapon');s.monsters=[makeMonster('golem',628,250)];
 const plain=createState('machine');                               // 배수 적용 전 기준값
 attack(s,'light',{x:1,y:0},silent);
 const m=s.monsters[0],hit=s.effects.find(e=>e.kind==='hit');
 assert.ok(hit&&hit.damage>0,'데미지 숫자 이펙트가 생긴다');
 assert.ok(hit.life>=COMBAT.numberLife-1e-9,'숫자가 충분히 오래 떠 있다');
 assert.ok(s.effects.some(e=>e.kind==='impact-spark'),'타격 지점 이펙트가 생긴다');
 assert.equal(m.flash,COMBAT.flash);
 assert.equal(m.hitstop,COMBAT.hitstop);
 assert.equal(m.recoil,COMBAT.recoil);
 assert.ok(m.recoilX>0&&Math.abs(m.recoilY)<1e-9,'맞은 방향으로 밀린다');
 assert.ok(plain.player.hp===100);
});

test('the swing resolves on its impact frame, then recovers before the next input',()=>{
 const s=arena('architecture-hero-weapon');s.monsters=[makeMonster('golem',628,250)];
 attack(s,'light',{x:1,y:0},silent);
 const a=s.player.attackAnimation;
 assert.ok(a.impact>0&&a.impact<a.duration,'타격 시점이 모션 안에 있다');
 assert.ok(a.duration<s.player.attackCooldown,'모션이 끝나고도 짧은 템포가 남는다');
 assert.equal(Math.round(a.duration*1000),Math.round(Math.min(.55,s.player.attackCooldown*COMBAT.recoveryRatio)*1000));
 updateCombat(s,a.duration+.01,silent);
 assert.equal(s.player.attackAnimation.remaining,0);
 assert.ok(s.player.attackCooldown>0,'모션이 끝나도 아직 다음 공격은 못 한다');
});

test('heavy hits read as critical and land a wider impact', ()=>{
 const s=arena('civil-hero-weapon');s.monsters=[makeMonster('boss',628,250)];
 attack(s,'heavy',{x:1,y:0},silent);
 const hit=s.effects.find(e=>e.kind==='hit'),spark=s.effects.find(e=>e.kind==='impact-spark');
 assert.equal(hit.critical,true);
 assert.ok(spark.radius>6.5);
 const light=arena('civil-hero-weapon');light.monsters=[makeMonster('boss',628,250)];
 attack(light,'light',{x:1,y:0},silent);
 assert.equal(light.effects.find(e=>e.kind==='hit').critical,false);
});

// ── 2. 비선공 AI ─────────────────────────────────────────
test('monsters never approach the player on their own',()=>{
 const s=arena(null,620,250);
 const m=makeMonster('golem',626,250);s.monsters=[m];              // 바로 옆에 있어도
 for(let i=0;i<200;i++)updateCombat(s,1/60,silent);
 assert.equal(s.player.hp,100,'먼저 때리지 않는다');
 assert.ok(['wander'].includes(m.phase),`평상시에는 배회한다 (${m.phase})`);
 assert.equal(m.aggro,0);
});

test('monsters wander around their spawn instead of standing still',()=>{
 const s=arena(null,900,250);                                      // 플레이어는 멀리
 const m=makeMonster('servo',620,250);s.monsters=[m];
 const ai=monsterAI('servo');let moved=0,maxAway=0;
 let last={x:m.x,y:m.y};
 for(let i=0;i<60*40;i++){
  updateCombat(s,1/60,silent);
  moved+=Math.hypot(m.x-last.x,m.y-last.y);last={x:m.x,y:m.y};
  maxAway=Math.max(maxAway,home(m));
 }
 assert.ok(moved>20,`배회하며 실제로 움직인다 (이동 ${moved.toFixed(1)})`);
 assert.ok(maxAway<=ai.wanderRadius+3,`배회 반경(${ai.wanderRadius}) 안에 머문다 (최대 ${maxAway.toFixed(1)})`);
 assert.equal(s.player.hp,100);
});

test('being hit is what turns a monster hostile',()=>{
 const s=arena('architecture-hero-weapon',620,250);
 const m=makeMonster('golem',630,250),bystander=makeMonster('golem',700,250);
 s.monsters=[m,bystander];
 assert.equal(m.phase,'wander');
 attack(s,'light',{x:1,y:0},silent);
 assert.equal(m.aggro,monsterAI('golem').aggroDuration,'맞은 몬스터만 적대로 바뀐다');
 assert.equal(bystander.aggro,0,'옆의 몬스터는 그대로 배회한다');
 assert.equal(bystander.phase,'wander');
 for(let i=0;i<120;i++)updateCombat(s,1/60,silent);
 assert.ok(['chase','windup','recover'].includes(m.phase),`적대 상태에서 추적한다 (${m.phase})`);
});

test('aggro holds while the player is still on screen and expires only after losing sight',()=>{
 const s=arena(null,686,250);
 s.viewport={width:1440,height:900,zoom:CONFIG.zoom};
 const m=makeMonster('golem',620,250);s.monsters=[m];
 const ai=monsterAI('golem');
 provoke(m);
 // 화면 안에 보이는 동안은 추적 시간이 계속 초기화된다 — 세 배를 돌려도 포기하지 않는다
 for(let i=0;i<Math.round(ai.aggroDuration*60)*3;i++)updateCombat(s,1/60,silent);
 assert.ok(m.aggro>0,'화면 안이면 시간이 지나도 계속 쫓는다');
 assert.ok(home(m)>4,'플레이어 쪽으로 실제로 이동했다');
 assert.ok(s.player.hp<100,'끝까지 따라와 실제로 때린다');
 // 화면 밖으로 완전히 벗어나야 그때부터 추적 시간이 흐르기 시작한다
 Object.assign(s.player,{x:m.x,y:m.y+240});
 assert.ok(Math.hypot(s.player.x-m.x,s.player.y-m.y)<ai.disengageDistance,'이탈 거리 안이지만 화면 밖이다');
 for(let i=0;i<Math.round(ai.aggroDuration*60)+40;i++)updateCombat(s,1/60,silent);
 assert.equal(m.aggro,0,'시야에서 놓치면 추적을 포기한다');
 // 마침 준비 동작 중이었다면 그 한 번을 마치고 복귀한다
 assert.ok(['windup','recover','return'].includes(m.phase),m.phase);
 for(let i=0;i<60*40;i++)updateCombat(s,1/60,silent);
 assert.ok(home(m)<=ai.wanderRadius+3,'원래 지역으로 돌아왔다');
 assert.equal(m.phase,'wander','다시 자유롭게 배회한다');
});

test('running far enough away drops aggro immediately',()=>{
 const s=arena(null,640,250);
 const m=makeMonster('golem',620,250);s.monsters=[m];
 const ai=monsterAI('golem');
 provoke(m);updateCombat(s,1/60,silent);
 assert.ok(m.aggro>0);
 s.player.x=620+ai.disengageDistance+5;                            // 이탈 거리 밖으로 도망
 updateCombat(s,1/60,silent);
 assert.equal(m.aggro,0,'거리만으로도 즉시 포기한다');
 assert.ok(m.aggro<ai.aggroDuration);
});

test('each monster kind can tune its own aggro and wander values',()=>{
 assert.notEqual(monsterAI('golem').wanderRadius,monsterAI('brush').wanderRadius);
 assert.notEqual(monsterAI('golem').aggroDuration,monsterAI('firefly').aggroDuration);
 for(const kind of Object.keys(MONSTER_TYPES)){
  const ai=monsterAI(kind);
  for(const key of Object.keys(MONSTER_AI))assert.ok(Number.isFinite(ai[key]),`${kind}.${key}`);
  assert.ok(ai.disengageDistance>ai.chaseDistance,`${kind}: 이탈 거리는 추적 거리보다 넓다`);
 }
});

test('the Friday boss keeps hunting the player as before',()=>{
 const s=arena(null,630,250);
 const boss=makeMonster('boss',700,250);s.monsters=[boss];
 assert.equal(boss.phase,'idle');
 for(let i=0;i<120;i++)updateCombat(s,1/60,silent);
 assert.ok(['chase','telegraph','recover','wave'].includes(boss.phase),`보스는 그대로 선공이다 (${boss.phase})`);
 assert.ok(boss.x<700,'플레이어 쪽으로 다가온다');
});

// ── 3·4. 드랍 비주얼과 연출 ─────────────────────────────
test('loot is drawn per item kind, never one shared cube',()=>{
 const ids=Object.keys(ITEMS);
 const shapes=new Map();
 for(const id of ids){const fn=lootShape(id);assert.equal(typeof fn,'function',id);shapes.set(id,fn);}
 // 손으로 그린 고유 형태들은 서로 겹치지 않는다
 const unique=['boxingGlove','badmintonRacket','architecture-hero-weapon','machine-hero-weapon','electric-hero-weapon','civil-hero-weapon',
  'architecture-weapon','machine-weapon','electric-weapon','civil-weapon','chungCoin','snack','lunchMilk','shopPoint'];   // 2026-09-27 강화 재료 3종 → 충공 코인
 assert.equal(new Set(unique.map(id=>shapes.get(id))).size,unique.length,'고유 형태끼리 겹치지 않는다');
 // 세 칸(무기·옷·투구)은 각자의 기본 형태를 가진다
 const bySlot={};
 for(const id of ids){const it=ITEMS[id];if(it.type==='gear')(bySlot[it.slot]??=new Set()).add(shapes.get(id));}
 assert.deepEqual(Object.keys(bySlot).sort(),['armor','helmet','weapon']);
 const slotShape={};
 for(const [slot,set] of Object.entries(bySlot))slotShape[slot]=[...set];
 for(const [a,b] of [['helmet','armor']])
  for(const x of slotShape[a])for(const y of slotShape[b])assert.notEqual(x,y,`${a} 와 ${b} 는 다른 형태`);
 // 분류끼리는 절대 겹치지 않는다(2026-09-27 · '재료' 분류는 없어졌다 — 장비와 소모품 두 가지)
 assert.deepEqual([...new Set(ids.map(id=>ITEMS[id].type))].sort(),['consumable','gear']);
 const consumables=ids.filter(id=>ITEMS[id].type==='consumable');
 const gear=ids.filter(id=>ITEMS[id].type==='gear');
 for(const x of gear)for(const y of consumables)assert.notEqual(shapes.get(x),shapes.get(y),`${x} 와 ${y} 는 다른 형태`);
 assert.notEqual(shapes.get('snack'),shapes.get('shopPoint'),'상점 포인트는 간식과 다르게 보인다');
 assert.notEqual(shapes.get('chungCoin'),shapes.get('shopPoint'),'충공 코인은 상점 포인트와 다르게 보인다');
});

test('rarity only adds a quiet marker to the uncommon items',()=>{
 assert.equal(lootPrecious('chungCoin'),false);
 assert.equal(lootPrecious('snack'),false);
 assert.equal(lootPrecious('shopPoint'),false);
 for(const id of ['badmintonRacket','electric-hero-weapon','arcJacket','civil-hero-weapon','architecture-weapon'])
  assert.equal(lootPrecious(id),true,id);
 assert.ok(lootRarity('chungCoin').edge);
 // 네 등급 모두 서로 다른 색을 쓴다
 const edges=['보통','희귀','영웅','레전드'].map(r=>lootRarity(Object.keys(ITEMS).find(id=>ITEMS[id].rarity===r)).edge);
 assert.equal(new Set(edges).size,4);
});

test('drops pop out of the monster and settle on their real pickup spot',()=>{
 const s=arena('architecture-hero-weapon');
 const m=makeMonster('golem',628,250);m.hp=1;s.monsters=[m];
 attack(s,'light',{x:1,y:0},silent);
 assert.ok(s.drops.length>=1);
 const drop=s.drops[0],landing={x:drop.x,y:drop.y};
 assert.ok(drop.pop>0,'튀어나오는 연출이 켜져 있다');
 assert.equal(lootPose(drop).z>0,true,'연출 중에는 떠 있다');
 assert.ok(Math.hypot(lootPose(drop).x-m.x,lootPose(drop).y-m.y)<Math.hypot(landing.x-m.x,landing.y-m.y)+1e-9);
 for(let i=0;i<60;i++)updateCombat(s,1/60,silent);
 assert.equal(drop.pop,0,'연출이 끝난다');
 const pose=lootPose(drop);
 assert.equal(pose.z,0);assert.equal(pose.settled,true);
 assert.equal(pose.x,landing.x);assert.equal(pose.y,landing.y);   // 줍는 좌표는 연출과 무관하게 고정
 assert.deepEqual({x:drop.x,y:drop.y},landing);
 const spread=new Set(s.drops.map(d=>`${d.x.toFixed(2)},${d.y.toFixed(2)}`));
 assert.equal(spread.size,s.drops.length,'여러 개가 겹치지 않고 흩어진다');
});

test('picking a drop up still goes through the existing inventory',()=>{
 const s=arena('architecture-hero-weapon');
 const m=makeMonster('golem',628,250);m.hp=1;s.monsters=[m];
 attack(s,'light',{x:1,y:0},silent);
 for(let i=0;i<60;i++)updateCombat(s,1/60,silent);
 const drop=s.drops[0],before=s.drops.length;
 const game={ui:{toast:()=>{},show:()=>{},header:()=>''},save:()=>{},emit:()=>{}};
 interact(s,{...drop,type:'drop'},game);
 assert.ok(!s.drops.some(d=>d.id===drop.id),'주운 아이템은 바닥에서 사라진다');
 assert.ok(s.drops.length<before,'가까운 코인 · 포인트는 함께 주워진다(Revision 78)');
 assert.ok(s.inventory.some(e=>e.id===drop.itemId),'가방에 정상 추가된다');
});

test('old saves without the new drop fields still render on the ground',()=>{
 const legacy={id:'x',itemId:'chungCoin',x:100,y:200,scene:'campus',quantity:1};
 const pose=lootPose(legacy);
 assert.equal(pose.x,100);assert.equal(pose.y,200);assert.equal(pose.z,0);assert.equal(pose.settled,true);
 assert.equal(typeof lootShape(legacy.itemId),'function');
});

// ── 5. 학과별 몬스터 8종 ─────────────────────────────────
test('each department has exactly one melee and one ranged monster',()=>{
 const kinds=Object.entries(MONSTER_TYPES).filter(([,t])=>t.dept);
 assert.equal(kinds.length,8,'학과 몬스터는 8종');
 const byDept={};
 for(const [id,t] of kinds)(byDept[t.dept]??=[]).push({id,attack:t.attack});
 assert.deepEqual(Object.keys(byDept).sort(),['architecture','civil','electric','machine']);
 for(const [dept,list] of Object.entries(byDept)){
  assert.equal(list.length,2,`${dept} 는 2종`);
  assert.deepEqual(list.map(m=>m.attack).sort(),['melee','ranged'],`${dept} 는 근접 1 · 원거리 1`);
 }
 for(const [id,t] of kinds){
  if(t.attack==='ranged'){
   assert.ok(t.shot&&t.shot.range>20&&t.shot.speed>0,`${id} 는 투사체 설정이 있다`);
   assert.ok(t.shot.windup>0&&t.shot.cool>0,`${id} 는 준비 동작과 재장전이 있다`);
  }else assert.ok(t.reach>0&&t.windup>0,`${id} 는 근접 사거리와 준비 동작이 있다`);
 }
});

test('name tags carry the shortened department label',()=>{
 assert.equal(monsterTag('golem').short,'건디');
 assert.equal(monsterTag('mud').short,'토목');
 assert.equal(monsterTag('android').short,'전기');
 assert.equal(monsterTag('cogger').short,'자기');
 assert.equal(monsterTag('boss'),null,'보스는 학과 표기가 없다');
 for(const [id,t] of Object.entries(MONSTER_TYPES)){
  if(!t.dept)continue;
  assert.match(monsterTag(id).color,/^#[0-9a-f]{6}$/i,`${id} 태그 색`);
 }
});

test('every monster spawns only around its own department building',()=>{
 const site=Object.fromEntries(BUILDINGS.map(b=>[b.id,b]));
 assert.ok(SPAWNS.length>=8,'학과마다 여러 자리');
 const seen=new Set();
 for(const p of SPAWNS){
  const t=MONSTER_TYPES[p.kind];
  assert.ok(t&&t.dept,`${p.kind} 는 학과 몬스터`);
  const b=site[t.dept];
  const dx=Math.max(b.x-p.x,0,p.x-(b.x+b.w)),dy=Math.max(b.y-p.y,0,p.y-(b.y+b.d));
  assert.ok(Math.hypot(dx,dy)<=30,`${p.kind} 스폰이 ${t.dept} 건물에서 너무 멀다`);
  assert.equal(solid(p,'campus',3),false,`${p.kind} 스폰 자리가 막혀 있다`);
  seen.add(t.dept);
 }
 assert.equal(seen.size,4,'네 학과 모두 출현지가 있다');
 // 운동장·교문·급식소 주변에는 일반 몬스터 출현지가 없다
 const field={x:555,y:95,w:175,d:295};
 for(const p of SPAWNS)
  assert.ok(!(p.x>field.x&&p.x<field.x+field.w&&p.y>field.y&&p.y<field.y+field.d),`${p.kind} 가 운동장 안에 있다`);
});

test('ranged monsters fire a dodgeable projectile instead of an instant hit',()=>{
 const s=arena(null,620,250);
 const m=makeMonster('android',660,250);s.monsters=[m];
 provoke(m);
 for(let i=0;i<240&&!(s.projectiles||[]).length;i++)updateCombat(s,1/60,silent);
 assert.ok(s.projectiles.length>0,'투사체가 발사된다');
 const p=s.projectiles[0];
 assert.ok(p.vx<0&&Math.abs(p.vy)<1e-6,'플레이어 쪽으로 날아온다');
 assert.equal(s.player.hp,100,'발사 순간에는 아직 맞지 않는다');
 const before={x:p.x,y:p.y};
 updateCombat(s,1/60,silent);
 assert.ok(Math.hypot(s.projectiles[0]?.x??p.x,0)!==Math.hypot(before.x,0),'실제로 이동한다');
 // 옆으로 비켜서면 맞지 않는다
 const dodge=arena(null,620,250);
 const d=makeMonster('android',660,250);dodge.monsters=[d];provoke(d);
 for(let i=0;i<240&&!(dodge.projectiles||[]).length;i++)updateCombat(dodge,1/60,silent);
 dodge.player.y=280;
 for(let i=0;i<120;i++)updateCombat(dodge,1/60,silent);
 assert.equal(dodge.player.hp,100,'옆으로 피하면 맞지 않는다');
});

test('a projectile that reaches the player deals its damage once',()=>{
 const s=arena(null,620,250);
 const m=makeMonster('drone',660,250);s.monsters=[m];
 provoke(m);
 for(let i=0;i<600&&s.player.hp===100;i++)updateCombat(s,1/60,silent);
 assert.ok(s.player.hp<100,'가만히 있으면 맞는다');
 assert.equal(s.player.hp,100-MONSTER_TYPES.drone.damage);
 assert.equal((s.projectiles||[]).length,0,'맞은 투사체는 사라진다');
});

test('monsters no longer drop healing items',()=>{
 const s=arena('architecture-hero-weapon');
 for(let i=0;i<6;i++){
  s.monsters=[makeMonster('golem',628,250)];s.monsters[0].hp=1;
  s.player.attackCooldown=0;attack(s,'light',{x:1,y:0},silent);
 }
 assert.equal(s.drops.filter(d=>['snack','lunchMilk'].includes(d.itemId)).length,0);
 assert.ok(s.drops.length>0,'코인 · 포인트 · 무기는 그대로 떨어진다');
});

test('gear drops are themed by the department that dropped it (hero · legend), common · rare are shared',()=>{
 // 2026-09-28 장비 드롭 개편: 학과 몬스터의 영웅 · 레전드 장비는 그 학과 것, 중립 몬스터는 플레이어 학과 것.
 for(const [kind,rng,expected] of [['golem',.005,'architecture-weapon'],['mud',.03,'civil-hero-weapon'],['firefly',.005,'electric-weapon'],['servo',.03,'machine-hero-weapon'],
  ['hurdle',.03,'machine-hero-weapon'],['brush',.12,'badmintonRacket'],['cogger',.2,'boxingGlove']]){
  const s=arena('architecture-hero-weapon');
  s.monsters=[makeMonster(kind,628,250)];s.monsters[0].hp=1;
  setLootRng(()=>rng);try{attack(s,'light',{x:1,y:0},silent);}finally{setLootRng();}
  assert.equal(s.stats.kills,1);
  assert.ok(s.drops.some(d=>d.itemId===expected),`${kind} → ${expected}`);
 }
});
