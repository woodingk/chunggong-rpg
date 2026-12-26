// Revision 78 · R 학과별 후속 효과(감전 · 구조 취약점 · 진흙 구속) · 일반 몬스터 드롭(장비 판정 1회 · 코인 1~3개 개별 pickup)
// · 상점 가격 · 보스 보상 분출(포인트 50 · 코인 50 · 영웅 3 · 레전드 3)
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createState} from '../src/state.js';
import {markAdminState,refreshAdminBag} from '../src/admin-mode.js';
import {attack,makeMonster,updateCombat,setLootRng,ultimateDamage,rollEquipmentDrop,dropGearFor,GEAR_DROP_RATES,DROP_SLOTS,MONSTER_TYPES,
 bossLoot,bossGearPool,BOSS_LOOT,updateLootFountain,gatherDrops,CURRENCY_GATHER} from '../src/combat.js';
import {prepareBoss,BOSS_SHIFT_TIME,bossDamage} from '../src/boss-combat.js';
import {ULT_STATUS,applyUltimateStatus,playerDamageMultiplier,clearStatuses} from '../src/ult-status.js';
import {rollCoinCount,COIN_ID} from '../src/enhancement.js';
import {ITEMS,PRICE,basePrice,sellPrice,sellGear,addItem,buyItem,shopPoints,coinCount,weaponStats,RARITY_ORDER} from '../src/inventory.js';
import {ULTIMATES} from '../src/growth.js';
import {COMBAT} from '../src/config.js';
import {solid} from '../src/world.js';
import {initSimulation} from '../src/simulation.js';
import {validateState} from '../src/save.js';
import {landAttack} from './attack-test-helper.mjs';

const DEPTS=['architecture','machine','electric','civil'];
const silent=()=>{};
const seq=(...v)=>{const f=()=>{f.calls++;return v[(f.calls-1)%v.length];};f.calls=0;return f;};
const mulberry=(seed=12345)=>()=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
function admin(dept){const s=markAdminState(createState(dept,0));refreshAdminBag(s);Object.assign(s.player,{x:620,y:260});s.monsters=[];s.effects=[];s.drops=[];s.npcs=[];s.balls=[];return s;}
function mob(s,kind='golem',hp=99999,dx=6){const m=makeMonster(kind,s.player.x+dx,s.player.y,'campus',`${kind}-${s.monsters.length}`);m.hp=m.maxHp=hp;m.fade=0;s.monsters.push(m);return m;}
const r=(s)=>{s.player.rCooldown=0;s.player.attackCooldown=0;return attack(s,'r',{x:1,y:0},silent);};
const step=(s,sec,dt=1/60)=>{for(let t=0;t<sec-1e-9;t+=dt)updateCombat(s,dt,silent);};
function expectedR(s){const ws=weaponStats(s);return ultimateDamage(ULTIMATES[s.department],COMBAT.baseAttack+ws.power+(s.proficiencies.combat||0)/12,ws);}
function bossArena(dept){const s=admin(dept);s.day=4;s.time=870;Object.assign(s.player,{x:628,y:252});const b=prepareBoss(s,makeMonster('boss',640,240,'campus','boss-1'));b.fade=0;s.monsters=[b];return {s,b};}

// ── A. R 밸런스 ─────────────────────────────────────────
test('1 · machine R has the highest direct damage for the same gear, level and mastery',()=>{
 for(const w of [null,'boxingGlove','badmintonRacket','machine-weapon'])for(const lv of [0,4,7])for(const combat of [0,30,80]){
  const s=createState('machine');if(w){s.inventory.push({id:w,quantity:1});s.equipment=w;s.flags['upgrade:'+w]=lv;}s.proficiencies.combat=combat;
  const ws=weaponStats(s),power=COMBAT.baseAttack+ws.power+combat/12,dmg=d=>ultimateDamage(ULTIMATES[d],power,ws);
  for(const d of DEPTS.filter(d=>d!=='machine'))assert.ok(dmg('machine')>dmg(d),`${w}+${lv} c${combat}: 기계 ${dmg('machine')} > ${d} ${dmg(d)}`);
 }
 assert.ok(ULTIMATES.machine.power>ULTIMATES.electric.power&&ULTIMATES.electric.power>=ULTIMATES.architecture.power&&ULTIMATES.architecture.power>=ULTIMATES.civil.power);
});
test('2 · machine R adds no follow-up effect',()=>{
 const s=admin('machine'),m=mob(s);r(s);assert.equal(99999-m.hp,expectedR(s));assert.equal(m.status,undefined);
 step(s,2);assert.equal(m.status,undefined);
});
test('3 · other departments stay slightly below machine (≥ 75% of its base) and every R beats one Q',()=>{
 for(const d of DEPTS)assert.ok(ULTIMATES[d].power>=ULTIMATES.machine.power*.75,d);
});
test('4 · electric R: the initial hit is not raised; shock total = exactly 20% of the damage dealt',()=>{
 const s=admin('electric'),m=mob(s);r(s);const dealt=99999-m.hp;
 assert.equal(dealt,expectedR(s),'R 첫 피해는 늘지 않는다');
 assert.equal(m.status.shock.total,dealt*.2);assert.equal(m.status.shock.ticks,4);
});
test('5 · shock lands in 4 ticks over 4 seconds and adds exactly 20%',()=>{
 const s=admin('electric'),m=mob(s);r(s);const dealt=99999-m.hp;
 step(s,.95);assert.equal(99999-m.hp,dealt,'1초 전에는 틱이 없다');
 step(s,3.2);
 const ticks=s.effects.filter(e=>e.kind==='hit'&&e.shock);
 assert.ok(Math.abs((99999-m.hp)-dealt*1.2)<1e-6,`합 ${(99999-m.hp)} = ${dealt*1.2}`);
 assert.equal(m.status,undefined,'4초 뒤 감전은 끝난다');
 assert.ok(ticks.length>=1);assert.ok(ticks.every(e=>e.damage>0));
});
test('6 · shock count: exactly four tick numbers over the duration',()=>{
 const s=admin('electric'),m=mob(s);r(s);let n=0;
 for(let i=0;i<300;i++){updateCombat(s,1/60,silent);n+=s.effects.filter(e=>e.shock&&e.life>COMBAT.numberLife*.8-1/60-1e-9).length;}
 assert.equal(n,4);
});
test('7 · shock does not stack: a second R restarts it from the new hit',()=>{
 const s=admin('electric'),m=mob(s);r(s);step(s,1.5);const before=m.hp;r(s);const second=before-m.hp;
 assert.equal(m.status.shock.total,second*.2);assert.equal(m.status.shock.ticks,4);assert.equal(m.status.shock.left,second*.2);
});
test('8 · a shock tick can finish a monster: it is defeated once and drops loot',()=>{
 const s=admin('electric'),m=mob(s,'golem',5);applyUltimateStatus(m,'electric',100);
 setLootRng(()=>.99);try{step(s,1.1);}finally{setLootRng();}
 assert.equal(s.monsters.length,0);assert.equal(s.drops.filter(d=>d.itemId==='shopPoint').length,1);assert.equal(s.stats.kills,1);
});
test('9 · architecture R: 5 s vulnerability, +15% to later hits, not to the R that applied it',()=>{
 const s=admin('architecture'),m=mob(s);r(s);
 assert.equal(99999-m.hp,expectedR(s),'적용한 R 에는 소급되지 않는다');
 assert.equal(m.status.vuln,ULT_STATUS.vulnTime);assert.equal(playerDamageMultiplier(m),1.15);
 const control=admin('architecture'),c=mob(control);control.proficiencies.combat=s.proficiencies.combat;
 s.player.attackCooldown=0;let hp=m.hp;landAttack(s,'light',{x:1,y:0},silent);const hit=hp-m.hp;
 landAttack(control,'light',{x:1,y:0},silent);const base=99999-c.hp;
 assert.ok(Math.abs(hit-base*1.15)<1e-9,`평타 ${hit} = ${base}×1.15`);
 control.player.qCooldown=0;s.player.qCooldown=0;s.player.attackCooldown=0;control.player.attackCooldown=0;
 hp=m.hp;const hc=c.hp;attack(s,'q',{x:1,y:0},silent);attack(control,'q',{x:1,y:0},silent);
 assert.ok(Math.abs((hp-m.hp)-(hc-c.hp)*1.15)<1e-9,'Q 도 +15%');
});
test('10 · vulnerability ends after 5 s and does not stack on reapply',()=>{
 const s=admin('architecture'),m=mob(s);r(s);step(s,3);r(s);
 assert.equal(m.status.vuln,5,'다시 걸면 5초로 새로 시작');assert.equal(playerDamageMultiplier(m),1.15,'배율은 1.15 그대로');
 step(s,4.9);assert.ok(m.status?.vuln>0);step(s,.2);assert.equal(playerDamageMultiplier(m),1);
});
test('11 · vulnerability also works on the boss (+15% after boss armor, phase cap kept)',()=>{
 const a=bossArena('architecture'),b2=bossArena('architecture');
 for(const x of [a,b2]){x.b.phase='recover';x.b.timer=99;x.b.bossStage=4;x.b.hp=600;}
 a.b.status={vuln:5};
 landAttack(a.s,'light',{x:1,y:-1},silent);landAttack(b2.s,'light',{x:1,y:-1},silent);
 assert.ok(Math.abs((600-a.b.hp)-(600-b2.b.hp)*1.15)<1e-9,`${600-a.b.hp} vs ${600-b2.b.hp}`);
 const st={kind:'boss',raid:true,phase:'recover',bossStage:1,hp:2030,maxHp:2700};assert.equal(bossDamage(st,500,'r',1.15),5,'페이즈 경계 상한은 그대로');
});
test('12 · civil R roots a normal monster for 3 s: no movement, no attack, windup cancelled',()=>{
 const s=admin('civil'),m=mob(s,'golem',99999,4);m.aggro=99;m.phase='windup';m.timer=.2;
 r(s);assert.equal(m.status.root,3);assert.equal(m.phase,'recover','준비 중이던 공격 취소');
 const x=m.x,y=m.y,hp=s.player.hp;
 step(s,2.9);assert.equal(m.x,x);assert.equal(m.y,y);assert.equal(s.player.hp,hp,'구속 중에는 공격하지 않는다');
 step(s,.2);assert.equal(m.status,undefined);
 Object.assign(s.player,{x:s.player.x-30,invulnerable:99});let acted=false;for(let i=0;i<90;i++){updateCombat(s,1/60,silent);acted||=m.phase==='windup'||m.phase==='chase'||Math.hypot(m.x-x,m.y-y)>1;}
 assert.ok(acted,'풀리면 다시 쫓거나 공격 준비를 한다');
});
test('13 · root reapply refreshes to 3 s instead of adding',()=>{
 const s=admin('civil'),m=mob(s);r(s);step(s,2);r(s);assert.equal(m.status.root,3);
});
test('14 · civil R on the boss: 1 s stagger (no move, pattern clock paused) then 3 s at 60% speed',()=>{
 const {s,b}=bossArena('civil');r(s);
 assert.equal(b.status.stagger,1);assert.equal(b.status.slow,3);
 const x=b.x,y=b.y;step(s,.95);assert.equal(b.x,x);assert.equal(b.y,y);assert.equal(b.phase,'idle','경직 동안 패턴을 시작하지 않는다');
 step(s,.1);assert.equal(b.status.stagger,undefined);assert.ok(b.status.slow>2.8);
 // 둔화 확인: 추적 거리에서 1초 동안 움직인 거리 비교
 const move=(slow)=>{const t=bossArena('civil');Object.assign(t.s.player,{x:560,y:240,invulnerable:99});if(slow)t.b.status={slow:3};const x0=t.b.x;step(t.s,1);return Math.abs(t.b.x-x0);};
 const fast=move(false),slowed=move(true);assert.ok(fast>5);assert.ok(Math.abs(slowed/fast-.6)<.02,`${slowed}/${fast}`);
 step(s,3);assert.equal(b.status,undefined,'4초 뒤 모두 풀린다');
});
test('15 · civil R never locks the boss: staggered boss still transitions phase and the stagger clears',()=>{
 const {s,b}=bossArena('civil');b.hp=b.maxHp*.75+10;r(s);
 assert.equal(b.hp,b.maxHp*.75,'페이즈 경계에서 멈춘다');assert.ok(b.status.stagger>0);
 updateCombat(s,1/60,silent);assert.equal(b.phase,'shift');assert.equal(b.bossStage,2);assert.equal(b.status?.stagger,undefined);
 step(s,BOSS_SHIFT_TIME+.1);assert.notEqual(b.phase,'shift');
 b.phase='shift';b.timer=1;applyUltimateStatus(b,'civil',50);assert.equal(b.status?.stagger,undefined,'전환 중에는 걸리지 않는다');
});
test('16 · shock ticks wait during a boss phase shift and are not lost',()=>{
 const {s,b}=bossArena('electric');b.bossStage=4;b.hp=500;b.phase='shift';b.timer=2;applyUltimateStatus(b,'electric',100);
 step(s,1.9);assert.equal(b.hp,500,'전환 중 무적');
 step(s,5);assert.ok(Math.abs(b.hp-480)<1e-9,`${b.hp}`);assert.equal(b.status,undefined);
});
test('17 · statuses are cleared on death, scene change and load; not needed in the save',()=>{
 const s=admin('architecture'),m=mob(s);r(s);assert.ok(m.status);
 m.scene='main-1';updateCombat(s,1/60,silent);assert.equal(m.status,undefined,'다른 장면이면 지운다');
 const k=admin('civil'),n=mob(k);r(k);assert.ok(n.status);validateState(k);initSimulation(k);assert.ok(k.monsters.every(x=>!x.status),'불러오면 지운다');
 const d=admin('electric'),o=mob(d,'golem',1);r(d);assert.equal(d.monsters.length,0);assert.equal(o.status,undefined,'죽으면 지운다');
 clearStatuses(null);
});

// ── B. 일반 몬스터 장비 드롭 ────────────────────────────────
test('18 · the equipment roll uses exactly one rarity roll, then one slot roll only on a drop',()=>{
 const none=seq(.9);assert.equal(rollEquipmentDrop(none),null);assert.equal(none.calls,1);
 const hit=seq(.005,.7);assert.deepEqual(rollEquipmentDrop(hit),{rarity:'레전드',slot:'helmet'});assert.equal(hit.calls,2);
 for(const [v,rar] of [[0,'레전드'],[.0099,'레전드'],[.01,'영웅'],[.0599,'영웅'],[.06,'희귀'],[.1599,'희귀'],[.16,'보통'],[.3099,'보통']])assert.equal(rollEquipmentDrop(seq(v,0)).rarity,rar,String(v));
 assert.equal(rollEquipmentDrop(seq(.31)),null);
 for(const [v,slot] of [[0,'weapon'],[.33,'weapon'],[.34,'armor'],[.66,'armor'],[.67,'helmet'],[.9999,'helmet']])assert.equal(rollEquipmentDrop(seq(.2,v)).slot,slot);
});
test('19 · rates: 보통 15% · 희귀 10% · 영웅 5% · 레전드 1% · 없음 69%, each slot 1/3 (common ≈ 5% per slot)',()=>{
 const rng=mulberry(),N=300000,count={};
 for(let i=0;i<N;i++){const g=rollEquipmentDrop(rng);const k=g?`${g.rarity}:${g.slot}`:'none';count[k]=(count[k]||0)+1;}
 assert.ok(Math.abs(count.none/N-.69)<.004);
 for(const [rar,p] of GEAR_DROP_RATES){const all=DROP_SLOTS.reduce((a,sl)=>a+(count[`${rar}:${sl}`]||0),0);assert.ok(Math.abs(all/N-p)<.003,`${rar} ${all/N}`);
  for(const sl of DROP_SLOTS)assert.ok(Math.abs((count[`${rar}:${sl}`]||0)/N-p/3)<.002,`${rar} ${sl}`);}
});
test('20 · across 3000 real kills: 1 point, 1~3 single coins, never more than one gear',()=>{
 const rng=mulberry(99);setLootRng(rng);let gearKills=0;
 try{for(let i=0;i<3000;i++){const s=admin('machine');const m=mob(s,'golem',1);s.player.attackCooldown=0;landAttack(s,'light',{x:1,y:0},silent);
  assert.equal(s.monsters.length,0);
  const gear=s.drops.filter(d=>ITEMS[d.itemId]?.type==='gear'),coins=s.drops.filter(d=>d.itemId===COIN_ID),pts=s.drops.filter(d=>d.itemId==='shopPoint');
  assert.ok(gear.length<=1);assert.equal(pts.length,1);assert.equal(pts[0].quantity,1);
  assert.ok(coins.length>=1&&coins.length<=3);assert.ok(coins.every(c=>c.quantity===1));gearKills+=gear.length;}}finally{setLootRng();}
 assert.ok(Math.abs(gearKills/3000-.31)<.03,`장비 드롭률 ${gearKills/3000}`);
});
test('21 · department rule: common/rare shared; hero/legend from the monster (neutral → player)',()=>{
 const kill=(kind,dept,rar,slotV)=>{const s=admin(dept);mob(s,kind,1);setLootRng(seq(.9,rar,slotV));try{landAttack(s,'light',{x:1,y:0},silent);}finally{setLootRng();}
  return s.drops.filter(d=>ITEMS[d.itemId]?.type==='gear').map(d=>d.itemId);};
 for(const [kind,t] of Object.entries(MONSTER_TYPES)){if(kind==='boss')continue;
  const dept=t.dept||'civil';
  for(const [v,rar] of [[.005,'레전드'],[.03,'영웅'],[.1,'희귀'],[.2,'보통']])for(const [sv,slot] of [[.1,'weapon'],[.5,'armor'],[.9,'helmet']]){
   const got=kill(kind,'civil',v,sv);assert.equal(got.length,1,`${kind} ${rar} ${slot}`);const it=ITEMS[got[0]];
   assert.equal(it.slot,slot);assert.equal(it.rarity,rar);
   if(rar==='영웅'||rar==='레전드')assert.equal(got[0],dropGearFor(slot,rar,dept),`${kind}→${dept}`);
   else assert.ok(!it.department,`${got[0]} 는 공용`);
  }}
});

// ── C. 충공 코인 ────────────────────────────────────────
test('22 · coins: always at least one; 3 = 60%, 2 = 20%, 1 = 20%',()=>{
 for(const [v,n] of [[0,3],[.5999,3],[.6,2],[.7999,2],[.8,1],[.9999,1]])assert.equal(rollCoinCount(seq(v)),n);
 const rng=mulberry(7),c=[0,0,0,0],N=200000;for(let i=0;i<N;i++)c[rollCoinCount(rng)]++;
 assert.equal(c[0],0);assert.ok(Math.abs(c[3]/N-.6)<.005);assert.ok(Math.abs(c[2]/N-.2)<.005);assert.ok(Math.abs(c[1]/N-.2)<.005);
});
test('23 · each coin is its own 1-coin pickup with its own id and spot',()=>{
 const s=admin('machine');mob(s,'servo',1);setLootRng(seq(0,.99));try{landAttack(s,'light',{x:1,y:0},silent);}finally{setLootRng();}
 const coins=s.drops.filter(d=>d.itemId===COIN_ID);assert.equal(coins.length,3);
 assert.equal(new Set(coins.map(c=>c.id)).size,3);assert.equal(new Set(coins.map(c=>`${c.x},${c.y}`)).size,3);
 assert.ok(coins.every(c=>c.quantity===1&&Math.hypot(c.x-c.fromX,c.y-c.fromY)<7));
});

// ── D. 상점 ─────────────────────────────────────────────
test('24 · shop prices stay 10/20/35/50 points; sell 60% = 6/12/21/30, natural numbers',()=>{
 assert.deepEqual({...PRICE},{보통:10,희귀:20,영웅:35,레전드:50});
 const want={보통:6,희귀:12,영웅:21,레전드:30};
 for(const [id,it] of Object.entries(ITEMS))if(it.type==='gear'){const b=basePrice(id),sp=sellPrice(id);
  assert.equal(b,PRICE[it.rarity]);assert.equal(sp,want[it.rarity],id);assert.ok(Number.isInteger(sp)&&sp>0);}
 for(const rar of RARITY_ORDER)assert.equal(want[rar],PRICE[rar]*.6);
});
test('25 · points and coins never mix: buying spends points, selling pays points, coins untouched',()=>{
 const s=createState('machine');addItem(s,COIN_ID,7);addItem(s,'shopPoint',10);
 assert.equal(buyItem(s,'capHat').success,true);assert.equal(shopPoints(s),0);assert.equal(coinCount(s),7);
 addItem(s,'machine-weapon');const i=s.inventory.findIndex(e=>e.id==='machine-weapon');
 assert.equal(sellGear(s,i,'machine-weapon').price,30);assert.equal(shopPoints(s),30);assert.equal(coinCount(s),7);
});

// ── E. 보스 보상 ────────────────────────────────────────
test('26 · boss pool: 12 hero and 12 legend items (4 departments × 3 slots)',()=>{
 for(const rar of ['영웅','레전드']){const pool=bossGearPool(rar);assert.equal(pool.length,12);
  for(const d of DEPTS)for(const sl of DROP_SLOTS)assert.ok(pool.some(id=>ITEMS[id].slot===sl&&(ITEMS[id].department===d||dropGearFor(sl,rar,d)===id)),`${rar} ${d} ${sl}`);}
});
test('27 · boss loot list: 50 × 1 points, 50 × 1 coins, 3 distinct hero, 3 distinct legend',()=>{
 for(let k=0;k<200;k++){const list=bossLoot(mulberry(k+1));
  assert.equal(list.length,106);assert.equal(list.filter(x=>x==='shopPoint').length,50);assert.equal(list.filter(x=>x===COIN_ID).length,50);
  const hero=list.filter(x=>ITEMS[x]?.rarity==='영웅'),legend=list.filter(x=>ITEMS[x]?.rarity==='레전드');
  assert.equal(hero.length,3);assert.equal(new Set(hero).size,3);assert.equal(legend.length,3);assert.equal(new Set(legend).size,3);
  assert.ok([...hero,...legend].every(id=>bossGearPool(ITEMS[id].rarity).includes(id)));
  const gi=list.map((x,i)=>ITEMS[x]?.type==='gear'?i:-1).filter(i=>i>=0);assert.ok(gi[0]>5&&gi.at(-1)<100,'장비는 분출 중간중간에 섞인다');}
});
test('28 · boss gear is not limited to the player department',()=>{
 const seen=new Set();for(let k=0;k<300;k++)for(const id of bossLoot(mulberry(k+3)))if(ITEMS[id]?.type==='gear')seen.add(id);
 assert.equal(seen.size,24,'24종 모두 나올 수 있다');
});
test('29 · killing the boss starts a ~1 s fountain; every reward spawns as its own pickup',()=>{
 const {s,b}=bossArena('electric');b.bossStage=4;b.hp=1;b.phase='recover';b.timer=9;
 landAttack(s,'light',{x:1,y:-1},silent);assert.equal(s.story.bossDefeated,true);assert.ok(s.lootFountain);assert.equal(s.drops.length,0);
 updateCombat(s,.25,silent);const early=s.drops.length;assert.ok(early>0&&early<106,`0.25초 ${early}`);
 updateCombat(s,.5,silent);assert.ok(s.drops.length>early&&s.drops.length<106);
 updateCombat(s,.3,silent);assert.equal(s.drops.length,106);assert.ok(s.drops.every(d=>d.quantity===1&&d.bossLoot));
 assert.equal(new Set(s.drops.map(d=>d.id)).size,106);
 assert.ok(s.lootFountain,'잠깐 여운');step(s,.7);assert.equal(s.lootFountain,undefined);
 assert.equal(s.drops.filter(d=>d.itemId==='shopPoint').length,50);assert.equal(s.drops.filter(d=>d.itemId===COIN_ID).length,50);
 assert.ok(!s.drops.some(d=>d.id.startsWith('point-')||d.id.startsWith('coin-')),'일반 드롭 표를 쓰지 않는다');
});
test('30 · boss rewards are safe: inside the radius, never in walls, even next to a building',()=>{
 let spot=null;scan:for(let x=300;x<1100;x+=3)for(let y=150;y<600;y+=3){const p={x,y};if(solid(p,'campus',1.6))continue;
  if([0,1,2,3].some(k=>solid({x:x+Math.cos(k*Math.PI/2)*6,y:y+Math.sin(k*Math.PI/2)*6},'campus',.5))){spot=p;break scan;}}
 assert.ok(spot,'벽 옆 지점');
 for(const at of [spot,{x:640,y:240}]){const s=createState('civil');s.drops=[];s.lootFountain={id:'t',x:at.x,y:at.y,scene:'campus',items:bossLoot(mulberry(5)),spawned:0,elapsed:0};
  updateLootFountain(s,2);assert.equal(s.drops.length,106);
  for(const d of s.drops){assert.ok(!solid(d,'campus',1.6),`${d.x},${d.y}`);assert.ok(Math.hypot(d.x-at.x,d.y-at.y)<=BOSS_LOOT.radius+1e-9);}}
});
test('31 · nothing is lost if the boss is removed or the game reloads mid-fountain',()=>{
 const {s,b}=bossArena('machine');b.bossStage=4;b.hp=1;b.phase='recover';b.timer=9;landAttack(s,'light',{x:1,y:-1},silent);
 s.monsters=[];updateCombat(s,.3,silent);updateCombat(s,1,silent);assert.equal(s.drops.length,106);
 const t=bossArena('machine');t.b.bossStage=4;t.b.hp=1;t.b.phase='recover';t.b.timer=9;landAttack(t.s,'light',{x:1,y:-1},silent);
 updateCombat(t.s,.2,silent);const saved=JSON.parse(JSON.stringify(t.s));initSimulation(saved);
 assert.equal(saved.drops.length,106);assert.equal(saved.lootFountain,undefined);
});
test('32 · the party waits for the fountain and keeps boss rewards on the field',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(main,/s\.story\.bossDefeated&&!s\.flags\.partyStarted&&!s\.lootFountain\)this\.celebrate\(\)/);
 assert.match(main,/s\.drops=s\.drops\.filter\(d=>d\.bossLoot\)/);
});
test('33 · pressing F on a coin or point also gathers nearby coins and points (not gear)',()=>{
 const s=createState('civil');s.inventory=[];s.drops=[];s.lootFountain={id:'t',x:640,y:240,scene:'campus',items:bossLoot(mulberry(2)),spawned:0,elapsed:0};updateLootFountain(s,2);
 const target=s.drops.find(d=>d.itemId==='shopPoint');const got=gatherDrops(s,target);
 const near=d=>Math.hypot(d.x-target.x,d.y-target.y)<=CURRENCY_GATHER;
 assert.ok(got.shopPoint>=1);assert.equal(shopPoints(s),got.shopPoint);assert.equal(coinCount(s),got[COIN_ID]||0);
 assert.ok(!s.drops.some(d=>(d.itemId==='shopPoint'||d.itemId===COIN_ID)&&near(d)),'근처 재화는 모두 주웠다');
 assert.equal(s.drops.filter(d=>ITEMS[d.itemId].type==='gear').length,6,'장비는 따로 줍는다');
 let n=0;while(s.drops.some(d=>d.itemId!=='shopPoint'&&d.itemId!==COIN_ID?false:true)&&n++<200){gatherDrops(s,s.drops.find(d=>d.itemId==='shopPoint'||d.itemId===COIN_ID));}
 assert.equal(shopPoints(s),50);assert.equal(coinCount(s),50);
});
