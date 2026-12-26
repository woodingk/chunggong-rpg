// Revision 79 · 학과 공명 — 내 학과 영웅 · 레전드 장비(무기 · 옷 · 투구) 수에 따른 누적 보너스
import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {markAdminState,refreshAdminBag} from '../src/admin-mode.js';
import {attack,makeMonster,updateCombat,ultimateDamage} from '../src/combat.js';
import {prepareBoss} from '../src/boss-combat.js';
import {ITEMS,addItem,equipItem,weaponStats,playerStats,effectiveItemStats,enhanceEquipped,WEAPON_STYLES} from '../src/inventory.js';
import {RESONANCE,resonanceLevel,gearDepartment,gearStatMultiplier,qCooldownMultiplier,resonanceSummary} from '../src/dept-resonance.js';
import {playerDamageMultiplier,bossSpeedFactor} from '../src/ult-status.js';
import {ULTIMATES} from '../src/growth.js';
import {COMBAT} from '../src/config.js';
import {skillStates} from '../src/skills.js';
import {SaveService,LocalSaveRepository,validateState} from '../src/save.js';
import {UI} from '../src/ui.js';
import {COIN_ID} from '../src/enhancement.js';

const silent=()=>{};
const FIELD={weapon:'equipment',armor:'armor',helmet:'helmet'};
function wear(s,...ids){for(const id of ids){if(!s.inventory.some(e=>e.id===id))s.inventory.push({id,quantity:1});s[FIELD[ITEMS[id].slot]]=id;}return s;}
function fresh(dept='electric',...ids){const s=createState(dept);s.monsters=[];s.effects=[];s.drops=[];s.npcs=[];s.balls=[];return wear(s,...ids);}
function admin(dept,...ids){const s=markAdminState(createState(dept,0));refreshAdminBag(s);s.equipment=null;s.armor=null;s.helmet=null;Object.assign(s.player,{x:620,y:260});s.monsters=[];s.effects=[];s.drops=[];s.npcs=[];s.balls=[];return wear(s,...ids);}
function mob(s,kind='golem',dx=6){const m=makeMonster(kind,s.player.x+dx,s.player.y,'campus',`${kind}-${s.monsters.length}`);m.hp=m.maxHp=99999;m.fade=0;s.monsters.push(m);return m;}
const skill=s=>(s.proficiencies.combat||0)/12;
const qExpected=s=>{const ws=weaponStats(s);return (COMBAT.baseAttack+ws.power+skill(s))*COMBAT.damageScale*COMBAT.qPower*ws.resonance;};
const rBase=s=>{const ws=weaponStats(s);return ultimateDamage(ULTIMATES[s.department],COMBAT.baseAttack+ws.power+skill(s),ws);};
const step=(s,sec,dt=1/60)=>{for(let t=0;t<sec-1e-9;t+=dt)updateCombat(s,dt,silent);};
const ELEC3=['electric-hero-weapon','electric-armor','electric-hero-helmet'];
const set3=dept=>[`${dept}-weapon`,`${dept}-armor`,`${dept}-helmet`];

// ── 공명 단계 세기 ──────────────────────────────────────
test('1 · no own-department gear → 0/3',()=>{assert.equal(resonanceLevel(fresh()),0);assert.equal(resonanceLevel(fresh('electric','boxingGlove')),0);});
test('2 · common and rare gear never count',()=>{
 assert.equal(resonanceLevel(fresh('electric','boxingGlove','gymShirt','capHat')),0);
 assert.equal(resonanceLevel(fresh('electric','badmintonRacket','workJacket','safetyHelmet')),0);
 for(const id of ['boxingGlove','badmintonRacket','gymShirt','workJacket','capHat','safetyHelmet'])assert.equal(gearDepartment(id),null,id);
});
test('3 · own-department hero gear counts (all three slots, incl. hero clothes without a department field)',()=>{
 assert.equal(resonanceLevel(fresh('electric','electric-hero-weapon')),1);
 assert.equal(resonanceLevel(fresh('electric','arcJacket')),1);
 assert.equal(resonanceLevel(fresh('electric','electric-hero-helmet')),1);
 assert.equal(resonanceLevel(fresh('architecture','draftMantle')),1);assert.equal(resonanceLevel(fresh('machine','servoVest')),1);assert.equal(resonanceLevel(fresh('civil','strataCoat')),1);
});
test('4 · own-department legend gear counts',()=>{for(const d of ['architecture','machine','electric','civil'])assert.equal(resonanceLevel(fresh(d,...set3(d))),3,d);});
test('5 · other departments’ gear does not count (the user’s example: 2/3)',()=>{
 assert.equal(resonanceLevel(fresh('electric','civil-weapon','machine-armor','architecture-hero-helmet')),0);
 assert.equal(resonanceLevel(fresh('electric','electric-hero-weapon','electric-armor','civil-helmet')),2);
});
test('6 · hero and legend of the same department mix freely',()=>{assert.equal(resonanceLevel(fresh('electric','electric-weapon','arcJacket','electric-hero-helmet')),3);});

// ── 1/3 · 주능력치 +5% ───────────────────────────────────
test('7 · own weapon: final (enhanced) weapon power × 1.05',()=>{
 const s=fresh('electric','electric-hero-weapon');s.flags['upgrade:electric-hero-weapon']=3;
 assert.ok(Math.abs(weaponStats(s).power-effectiveItemStats('electric-hero-weapon',3).power*1.05)<1e-9);
 assert.ok(Math.abs(playerStats(s).power-effectiveItemStats('electric-hero-weapon',3).power*1.05)<1e-9);
});
test('8 · own clothes: defense × 1.05',()=>{
 const s=fresh('civil','civil-armor');s.flags['upgrade:civil-armor']=2;
 assert.ok(Math.abs(playerStats(s).defense-effectiveItemStats('civil-armor',2).defense*1.05)<1e-9);
});
test('9 · own helmet: defense × 1.05',()=>{
 const s=fresh('architecture','architecture-hero-helmet');
 assert.ok(Math.abs(playerStats(s).defense-ITEMS['architecture-hero-helmet'].defense*1.05)<1e-9);
});
test('10 · other-department gear keeps its exact current stats (no penalty)',()=>{
 const s=fresh('electric','civil-weapon','machine-armor','architecture-helmet');
 assert.equal(weaponStats(s).power,ITEMS['civil-weapon'].power);
 assert.equal(playerStats(s).defense,ITEMS['machine-armor'].defense+ITEMS['architecture-helmet'].defense);
 const mixed=fresh('electric','electric-weapon','machine-armor');
 assert.equal(playerStats(mixed).defense,ITEMS['machine-armor'].defense,'공명 1/3 이어도 다른 학과 옷은 그대로');
});
test('11 · +5% touches only weapon power / defense — attack speed, range, knockback, Q resonance, cooldown stay the same',()=>{
 for(const id of ['electric-weapon','electric-hero-weapon']){
  const own=fresh('electric',id),other=fresh('machine',id);own.flags['upgrade:'+id]=5;other.flags['upgrade:'+id]=5;
  const a=weaponStats(own),b=weaponStats(other);
  for(const k of ['attackSpeed','range','knockback','resonance','cooldown','motion'])assert.equal(a[k],b[k],`${id} ${k}`);
  assert.ok(Math.abs(a.power-b.power*1.05)<1e-9);
 }
 assert.equal(gearStatMultiplier(fresh('electric','electric-hero-helmet'),'electric-hero-helmet'),1.05);
 assert.equal(WEAPON_STYLES['electric-weapon'].resonance,1.45,'무기 표는 그대로');
});

// ── 2/3 · Q ─────────────────────────────────────────────
test('12 · 2/3: Q damage is the old final Q × 1.10',()=>{
 const s=admin('electric','electric-weapon','electric-armor'),m=mob(s,'sandbag'),want=qExpected(s)*1.10;
 assert.equal(attack(s,'q',{x:1,y:0},silent),true);
 assert.ok(Math.abs((99999-m.hp)-want)<1e-6,`${99999-m.hp} vs ${want}`);
 const one=admin('electric','electric-weapon'),n=mob(one,'sandbag'),base=qExpected(one);attack(one,'q',{x:1,y:0},silent);
 assert.ok(Math.abs((99999-n.hp)-base)<1e-6,'1/3 에서는 Q 배율 없음');
});
test('13 · 2/3: Q cooldown × 0.90 (and the HUD shows it); 1/3 keeps 2.5 s',()=>{
 const s=admin('electric','electric-weapon','electric-armor');mob(s,'sandbag');attack(s,'q',{x:1,y:0},silent);
 assert.ok(Math.abs(s.player.qCooldown-COMBAT.qCooldown*.9)<1e-12);
 assert.equal(skillStates(s).find(k=>k.key==='Q').cooldownText,'2.25초');
 const one=admin('electric','electric-weapon');mob(one,'sandbag');attack(one,'q',{x:1,y:0},silent);assert.equal(one.player.qCooldown,COMBAT.qCooldown);
 assert.equal(skillStates(one).find(k=>k.key==='Q').cooldownText,'2.5초');
 assert.equal(COMBAT.qCooldown,2.5,'기본값은 그대로');
});
test('14 · 2/3 keeps the 1/3 stat bonus',()=>{
 const s=fresh('electric','electric-weapon','electric-armor');
 assert.ok(Math.abs(weaponStats(s).power-ITEMS['electric-weapon'].power*1.05)<1e-9);
 assert.ok(Math.abs(playerStats(s).defense-ITEMS['electric-armor'].defense*1.05)<1e-9);
});

// ── 3/3 · R ─────────────────────────────────────────────
test('15 · machine 3/3: R direct damage × 1.15, still no status',()=>{
 const s=admin('machine',...set3('machine')),m=mob(s),want=rBase(s)*1.15;attack(s,'r',{x:1,y:0},silent);
 assert.ok(Math.abs((99999-m.hp)-want)<1e-6,`${99999-m.hp} vs ${want}`);assert.equal(m.status,undefined);
 const two=admin('machine','machine-weapon','machine-armor'),n=mob(two),base=rBase(two);attack(two,'r',{x:1,y:0},silent);assert.equal(99999-n.hp,base,'2/3 은 R 배율 없음');
});
test('16 · electric 3/3: shock 20% → 30% over the same 4 s',()=>{
 const s=admin('electric',...ELEC3),m=mob(s),base=rBase(s);attack(s,'r',{x:1,y:0},silent);const dealt=99999-m.hp;
 assert.equal(dealt,base,'R 첫 피해는 그대로');assert.ok(Math.abs(m.status.shock.total-dealt*.3)<1e-9);assert.equal(m.status.shock.time,4);
 step(s,4.2);assert.ok(Math.abs((99999-m.hp)-dealt*1.3)<1e-6);assert.equal(m.status,undefined);
 const two=admin('electric','electric-weapon','electric-armor'),n=mob(two);attack(two,'r',{x:1,y:0},silent);assert.ok(Math.abs(n.status.shock.total-(99999-n.hp)*.2)<1e-9);
});
test('17 · architecture 3/3: vulnerability +15% → +20%, still 5 s, reapply only refreshes',()=>{
 const s=admin('architecture',...set3('architecture')),m=mob(s),base=rBase(s);attack(s,'r',{x:1,y:0},silent);
 assert.equal(99999-m.hp,base,'적용한 R 에는 소급 없음');assert.equal(m.status.vuln,5);assert.ok(Math.abs(playerDamageMultiplier(m)-1.2)<1e-12);
 step(s,2);s.player.rCooldown=0;s.player.attackCooldown=0;attack(s,'r',{x:1,y:0},silent);
 assert.equal(m.status.vuln,5);assert.ok(Math.abs(playerDamageMultiplier(m)-1.2)<1e-12,'쌓이지 않는다');
 step(s,5.1);assert.equal(playerDamageMultiplier(m),1);assert.equal(m.status,undefined);
});
test('18 · civil 3/3: normal monsters rooted 4 s (no move, no attack)',()=>{
 const s=admin('civil',...set3('civil')),m=mob(s,'golem',4);m.aggro=99;attack(s,'r',{x:1,y:0},silent);
 assert.equal(m.status.root,4);const x=m.x,y=m.y,hp=s.player.hp;
 step(s,3.9);assert.equal(m.x,x);assert.equal(m.y,y);assert.equal(s.player.hp,hp);assert.ok(m.status.root>0);
 step(s,.2);assert.equal(m.status,undefined);
});
function bossArena(dept,...ids){const s=admin(dept,...ids);s.day=4;s.time=870;Object.assign(s.player,{x:628,y:252});const b=prepareBoss(s,makeMonster('boss',640,240,'campus','boss-1'));b.fade=0;s.monsters=[b];return {s,b};}
test('19 · civil 3/3 on the boss: stagger stays 1 s',()=>{
 const {s,b}=bossArena('civil',...set3('civil'));attack(s,'r',{x:1,y:0},silent);
 assert.equal(b.status.stagger,1);const x=b.x;step(s,.95);assert.equal(b.x,x);step(s,.1);assert.equal(b.status.stagger,undefined);
});
test('20 · civil 3/3 on the boss: slow 40% → 50% for 3 s; phase shift clears it',()=>{
 const {s,b}=bossArena('civil',...set3('civil'));attack(s,'r',{x:1,y:0},silent);
 assert.equal(b.status.slow,3);assert.equal(b.status.slowAmount,.5);step(s,1.05);assert.equal(bossSpeedFactor(b),.5);
 const move=amount=>{const t=bossArena('civil');Object.assign(t.s.player,{x:560,y:240,invulnerable:99});if(amount)t.b.status={slow:3,slowAmount:amount};const x0=t.b.x;step(t.s,1);return Math.abs(t.b.x-x0);};
 const free=move(0);assert.ok(Math.abs(move(.5)/free-.5)<.02);assert.ok(Math.abs(move(.4)/free-.6)<.02);
 const two=bossArena('civil','civil-weapon','civil-armor');attack(two.s,'r',{x:1,y:0},silent);assert.equal(bossSpeedFactor({status:{slow:1,slowAmount:two.b.status.slowAmount}}),.6,'2/3 은 40%');
 const t=bossArena('civil',...set3('civil'));t.b.hp=t.b.maxHp*.75+10;attack(t.s,'r',{x:1,y:0},silent);updateCombat(t.s,1/60,silent);
 assert.equal(t.b.phase,'shift');assert.equal(t.b.status?.slowAmount,undefined,'형태 전환이 둔화를 지운다');
});
test('21 · 3/3 keeps the 1/3 and 2/3 bonuses',()=>{
 const s=admin('electric',...ELEC3),m=mob(s,'sandbag');
 assert.ok(Math.abs(weaponStats(s).power-ITEMS['electric-hero-weapon'].power*1.05)<1e-9);
 const want=qExpected(s)*1.1;attack(s,'q',{x:1,y:0},silent);assert.ok(Math.abs((99999-m.hp)-want)<1e-6);assert.ok(Math.abs(s.player.qCooldown-2.25)<1e-12);
 assert.equal(qCooldownMultiplier(s),RESONANCE.qCooldown);
});

// ── 즉시 재계산 · 저장 ─────────────────────────────────────
test('22 · equip / unequip / swap / enhance recalculate at once',()=>{
 const s=createState('electric');for(const id of [...ELEC3,'civil-helmet'])addItem(s,id);
 const idx=id=>s.inventory.findIndex(e=>e.id===id);
 equipItem(s,idx('electric-hero-weapon'));equipItem(s,idx('electric-armor'));assert.equal(resonanceLevel(s),2);
 equipItem(s,idx('electric-hero-helmet'));assert.equal(resonanceLevel(s),3,'전기 투구 착용 → 3/3');
 equipItem(s,idx('electric-hero-weapon'));assert.equal(resonanceLevel(s),2,'무기 해제 → 2/3');
 equipItem(s,idx('civil-helmet'));assert.equal(resonanceLevel(s),1,'다른 학과 투구로 교체 → 1/3');
 equipItem(s,idx('electric-hero-weapon'));const before=weaponStats(s).power;
 addItem(s,COIN_ID,10);assert.equal(enhanceEquipped(s,'weapon',()=>0).success,true);
 assert.ok(Math.abs(weaponStats(s).power-effectiveItemStats('electric-hero-weapon',1).power*1.05)<1e-9);assert.ok(weaponStats(s).power>before);
});
test('23 · the resonance level is derived, never stored, and survives save → load',()=>{
 const store=new Map(),svc=new SaveService(new LocalSaveRepository({getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}));
 const s=createState('civil');for(const id of set3('civil'))addItem(s,id);s.inventory.forEach((e,i)=>equipItem(s,i));
 assert.equal(resonanceLevel(s),3);validateState(s);svc.save(s);
 assert.doesNotMatch(store.get([...store.keys()][0]),/resonance/i,'저장 파일에 공명 값이 없다');
 assert.equal(resonanceLevel(svc.load(s.slot)),3);
});
test('24 · J 나의 장비 shows the department and the three tiers with ✓ / 🔒',()=>{
 let out='';const ui=Object.assign(Object.create(UI.prototype),{show(h){out=h;}});
 const s=createState('electric');for(const id of ['electric-hero-weapon','electric-armor','civil-helmet'])addItem(s,id);s.inventory.forEach((e,i)=>equipItem(s,i));
 ui.gear(s);
 assert.match(out,/전기전자과 공명/);assert.match(out,/2 \/ 3/);
 assert.equal((out.match(/<li class="on">/g)||[]).length,2);assert.equal((out.match(/<li class="off">/g)||[]).length,1);
 assert.match(out,/감전 피해 20% → 30%/);assert.match(out,/🔒/);assert.equal((out.match(/학과 공명 \+5%/g)||[]).length,2,'내 학과 장비 카드에만 표시');
 const none=createState('machine');ui.gear(none);assert.match(out,/자동화기계과 공명/);assert.match(out,/0 \/ 3/);assert.equal((out.match(/<li class="on">/g)||[]).length,0);
 const full=createState('civil');for(const id of set3('civil'))addItem(full,id);full.inventory.forEach((e,i)=>equipItem(full,i));ui.gear(full);
 assert.equal((out.match(/<li class="on">/g)||[]).length,3);assert.match(out,/진흙 구속 3초 → 4초/);
 assert.deepEqual(resonanceSummary(full).tiers.map(t=>t.on),[true,true,true]);
});
