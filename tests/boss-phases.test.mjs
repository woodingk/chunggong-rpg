// Revision 75 · 금요일 보스 개편: 체력 2배 · 4페이즈 · 페이즈마다 공격 2종(총 8종) · 전조 → 판정 → 종료 · 전환 연출.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {makeMonster,updateCombat,attack} from '../src/combat.js';
import {ITEMS} from '../src/inventory.js';
import {prepareBoss,updateBoss,bossPhase,bossDamage,bossHpCap,bossDangerAt,hazardContains,upgradeBoss,
 BOSS_HP,BOSS_PHASES,BOSS_PATTERNS,BOSS_SHIFT_TIME} from '../src/boss-combat.js';
const silent=()=>{};
function arena(){const s=createState('electric');s.day=4;s.time=870;Object.assign(s.player,{x:628,y:252});s.npcs=[];s.effects=[];
 const boss=prepareBoss(s,makeMonster('boss',640,240));s.monsters=[boss];return {s,boss};}
function atStage(n){const a=arena();a.boss.hp=a.boss.maxHp*(1-(n-1)*.25)-5;a.boss.bossStage=n;return a;}
// 한 패턴을 끝까지 돌린다. mover 가 있으면 매 틱 플레이어를 옮긴다.
function runPattern(n,which,mover=null){
 const {s,boss}=atStage(n);boss.patternIndex=which;const log={warns:[],pattern:null,fx:0};
 updateCombat(s,.01,silent);log.pattern=boss.pattern;
 for(let t=0;t<8&&boss.phase==='telegraph';t+=.02){
  for(const h of boss.hazards)if(h.warn===h.warnFull)log.warns.push(h.warnFull);
  if(mover)mover(s,boss);updateCombat(s,.02,silent);log.fx+=s.effects.filter(e=>e.kind==='boss-fx'&&!e.counted&&(e.counted=true)).length;
 }
 return {s,boss,log};
}
function evade(speed){return (s,boss)=>{const p=s.player;if(!bossDangerAt(boss,p.x,p.y,2.2))return;
 for(let r=2;r<=46;r+=2)for(let k=0;k<32;k++){const a=k/32*Math.PI*2,x=p.x+Math.cos(a)*r,y=p.y+Math.sin(a)*r;
  if(!bossDangerAt(boss,x,y,2.6)&&Math.hypot(x-boss.x,y-boss.y)>9){const l=Math.hypot(x-p.x,y-p.y),st=Math.min(l,speed*.02);p.x+=(x-p.x)/l*st;p.y+=(y-p.y)/l*st;return;}}};}

test('boss HP is doubled (1350 → 2700) and old saved bosses are upgraded keeping their HP ratio',()=>{
 const {boss}=arena();assert.equal(BOSS_HP,2700);assert.equal(boss.maxHp,2700);assert.equal(boss.hp,2700);assert.equal(boss.bossStage,1);
 const old={kind:'boss',raid:true,hp:675,maxHp:1350,phase:'wave',pattern:'ring',targetX:1,waveRadius:3,radius:7,x:0,y:0};
 upgradeBoss(old);assert.equal(old.maxHp,2700);assert.equal(old.hp,1350);assert.equal(old.phase,'idle');assert.equal(old.bossStage,bossPhase(old));
 assert.equal(old.waveRadius,undefined);assert.deepEqual(old.hazards,[]);
});

test('exactly four phases, each with two distinct patterns (eight in total)',()=>{
 assert.equal(BOSS_PHASES.filter(Boolean).length,4);
 assert.deepEqual(BOSS_PHASES.filter(Boolean).map(p=>p.id),['architecture','machine','electric','civil']);
 const all=BOSS_PHASES.filter(Boolean).flatMap(p=>p.patterns);assert.equal(all.length,8);assert.equal(new Set(all).size,8);
 for(const id of all)assert.ok(BOSS_PATTERNS[id].name&&BOSS_PATTERNS[id].hint&&BOSS_PATTERNS[id].damage>0,id);
 const {boss}=arena();for(const [r,ph] of [[1,1],[.76,1],[.75,2],[.51,2],[.5,3],[.26,3],[.25,4],[.01,4]]){boss.hp=boss.maxHp*r;assert.equal(bossPhase(boss),ph,String(r));}
 for(const n of [1,2,3,4]){const seen=[];for(const which of [0,1,2,3])seen.push(runPattern(n,which).log.pattern);
  assert.deepEqual(seen,[...BOSS_PHASES[n].patterns,...BOSS_PHASES[n].patterns],`${n}페이즈는 두 패턴을 번갈아 쓴다`);}
});

test('every pattern: readable warning → hit on a player who stands still → clean end',()=>{
 for(const n of [1,2,3,4])for(const which of [0,1]){
  const {s,boss,log}=runPattern(n,which);const id=log.pattern;
  assert.ok(log.warns.length>0&&Math.min(...log.warns)>=.85,`${id}: 전조는 0.85초 이상 (${log.warns})`);
  assert.ok(s.player.hp<100,`${id}: 가만히 있으면 맞는다`);
  assert.ok(100-s.player.hp<=BOSS_PATTERNS[id].damage*3,`${id}: 무적 시간 덕분에 한꺼번에 과하게 맞지 않는다`);
  assert.equal(boss.phase,'recover',`${id}: 끝나면 핵이 드러난다`);assert.equal(boss.hazards.length,0,`${id}: 판정이 남지 않는다`);assert.equal(boss.steps.length,0);
  assert.ok(log.fx>0,`${id}: 타격 연출`);
  s.player.x+=100;for(let i=0;i<60;i++)updateCombat(s,.05,silent);assert.equal(s.effects.filter(e=>e.kind==='boss-fx').length,0,`${id}: 연출도 사라진다`);
 }
});

test('every pattern can be fully avoided by walking (no unavoidable hits)',()=>{
 for(const n of [1,2,3,4])for(const which of [0,1]){const {s,log}=runPattern(n,which,evade(27));assert.equal(s.player.hp,100,`${log.pattern}: 걸어서 피할 수 있다`);}
});

test('hazard shapes: lines, polygons, cones, sectors, expanding ring and linked arcs',()=>{
 assert.equal(hazardContains({type:'line',x1:0,y1:0,x2:10,y2:0,w:2},5,1.5),true);assert.equal(hazardContains({type:'line',x1:0,y1:0,x2:10,y2:0,w:2},5,4),false);
 assert.equal(hazardContains({type:'poly',pts:[[0,0],[10,0],[0,10]]},2,2),true);assert.equal(hazardContains({type:'poly',pts:[[0,0],[10,0],[0,10]]},8,8),false);
 assert.equal(hazardContains({type:'cone',x:0,y:0,ang:0,spread:1,r:10},8,1),true);assert.equal(hazardContains({type:'cone',x:0,y:0,ang:0,spread:1,r:10},-8,0),false);
 const sec={type:'sector',x:0,y:0,r0:5,r1:10,arcs:[[0,Math.PI/4]]};assert.equal(hazardContains(sec,7,2),true);assert.equal(hazardContains(sec,-7,0),false);assert.equal(hazardContains(sec,2,.5),false);
 const ring={type:'ring',x:0,y:0,r0:12,r1:34};assert.equal(hazardContains(ring,5,0),false,'안쪽은 안전');assert.equal(hazardContains(ring,20,0),true);assert.equal(hazardContains(ring,40,0),false,'바깥도 안전');
 assert.equal(hazardContains({type:'links',segs:[[[0,0],[10,0]]],w:2},5,1),true);
});

test('phase shift: invulnerable short transition, hazards cleared, new form, then exposed core',()=>{
 const {s,boss}=arena();const msgs=[];
 updateCombat(s,.01,silent);assert.equal(boss.phase,'telegraph');assert.ok(boss.hazards.length>0);
 assert.equal(bossHpCap(boss,99999),boss.hp-2025,'한 번에 페이즈를 건너뛰지 않는다');
 boss.hp=2025;updateBoss(s,boss,.01,m=>msgs.push(m));
 assert.equal(boss.phase,'shift');assert.equal(boss.bossStage,2);assert.equal(boss.hazards.length,0,'남은 전조를 지운다');
 assert.ok(s.effects.some(e=>e.kind==='boss-shift'&&e.from===1&&e.to===2));assert.match(msgs[0],/자동화기계과/);
 assert.equal(bossDamage(boss,500,'light'),0);assert.equal(bossDamage(boss,500,'r'),0,'전환 중에는 무적');
 const hp=boss.hp;s.player.attackCooldown=0;attack(s,'light',{x:1,y:-1});updateCombat(s,.5,silent);assert.equal(boss.hp,hp);
 updateCombat(s,BOSS_SHIFT_TIME,silent);assert.equal(boss.phase,'recover');assert.ok(bossDamage(boss,100,'light')>0);
 for(const [hp2,stage] of [[1350,3],[675,4]]){boss.phase='idle';boss.hp=hp2;updateBoss(s,boss,.01,silent);assert.equal(boss.bossStage,stage);assert.equal(boss.phase,'shift');updateBoss(s,boss,BOSS_SHIFT_TIME+.01,silent);}
 boss.phase='idle';assert.equal(bossHpCap(boss,5000),5000,'4페이즈에서는 끝까지 깎인다');
});

test('leaving the fight (fainting to the nurse office) clears pending attacks; state survives save JSON',()=>{
 const {s,boss}=arena();updateCombat(s,.01,silent);assert.ok(boss.hazards.length>0);
 const copy=JSON.parse(JSON.stringify(s));const b2=copy.monsters[0];for(let i=0;i<60;i++)updateCombat(copy,.05,silent);assert.ok(['recover','idle','chase','telegraph'].includes(b2.phase));
 s.player.x+=200;updateCombat(s,.05,silent);assert.equal(boss.hazards.length,0);assert.equal(boss.phase,'idle');
 const {s:s3,boss:b3}=arena();updateCombat(s3,.01,silent);for(let i=0;i<15;i++)updateCombat(s3,.05,silent);const old=b3.hazards.map(h=>h.id);assert.ok(old.length>0);
 s3.time+=20;updateCombat(s3,.01,silent);assert.ok(b3.hazards.every(h=>!old.includes(h.id)&&h.warn>h.warnFull-.05),'기절 후 20분 뒤 돌아오면 멈춰 있던 공격은 사라지고 새로 시작한다');
});

test('boss defeat happens once and pours 50 points, 50 coins, 3 hero and 3 legend gear (Revision 78)',()=>{
 const {s,boss}=arena();boss.bossStage=4;boss.hp=1;boss.phase='recover';Object.assign(s.player,{x:634,y:240});const msgs=[];
 s.player.attackCooldown=0;attack(s,'light',{x:1,y:0},m=>msgs.push(m));updateCombat(s,1,m=>msgs.push(m));
 assert.equal(s.story.bossDefeated,true);assert.equal(msgs.filter(m=>m.includes('모두의 목소리')).length,1);
 updateCombat(s,1,()=>{});
 assert.equal(s.drops.filter(d=>d.itemId==='shopPoint').length,50);assert.equal(s.drops.filter(d=>d.itemId==='chungCoin').length,50);
 assert.equal(s.drops.filter(d=>ITEMS[d.itemId]?.rarity==='영웅').length,3);assert.equal(s.drops.filter(d=>ITEMS[d.itemId]?.rarity==='레전드').length,3);
});
