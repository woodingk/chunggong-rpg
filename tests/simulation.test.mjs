import {landAttack as attack} from './attack-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {CONFIG} from '../src/config.js';
import { createState } from '../src/state.js';
import { initSimulation, updateSimulation,  interactBall, SPAWNS } from '../src/simulation.js';
import { makeMonster, updateCombat, provoke, monsterAI, MONSTER_TYPES, setLootRng } from '../src/combat.js';
import { findPath, npcDestination, updateNPCs } from '../src/npc.js';
import { updateBalls } from '../src/physics.js';
import { nextDay } from '../src/clock.js';
import { solid, moveBody, BUILDINGS } from '../src/world.js';
import { wingSpot } from '../src/wing-interior.js';   // Revision 102
const emit=()=>{};
function fresh(){const s=createState('machine');initSimulation(s);return s;}
test('saved simulation retains ball positions, monster HP and NPC routes',()=>{
 const s=fresh();s.balls[0].x=650;s.monsters.push(makeMonster('servo',560,300));s.monsters[0].hp=11;s.npcs[0].path=[{x:540,y:510}];
 const loaded=JSON.parse(JSON.stringify(s));initSimulation(loaded);
 assert.equal(loaded.balls[0].x,650);assert.equal(loaded.monsters[0].hp,11);assert.deepEqual(loaded.npcs[0].path,[{x:540,y:510}]);
});
test('new day seeds sports and NPCs after core clears arrays',()=>{const s=fresh();nextDay(s);initSimulation(s);assert.equal(s.npcs.length,21);assert.equal(s.balls.length,2);});
test('melee respects facing, cooldown and defeat creates a collectible drop',()=>{
 setLootRng(()=>0);   // 충공 코인이 반드시 떨어지게 고정(35% 판정)
 try{
 const s=fresh();Object.assign(s.player,{x:620,y:250});s.monsters=[makeMonster('brush',626,250),makeMonster('brush',614,250)];s.monsters[0].hp=5;
 assert.equal(attack(s,'light',{x:1,y:0},emit),true);assert.equal(s.monsters.length,1);assert.equal(s.monsters[0].hp,MONSTER_TYPES.brush.hp);assert.equal(s.stats.kills,1);assert.equal(s.drops.length,5);   // 충공 코인 · 상점 포인트 · 무기 · 옷 · 투구(난수 0 = 세 칸 모두 레전드)
 assert.equal(attack(s,'light',{x:1,y:0},emit),false);s.player.x=628;updateCombat(s,.1,emit);assert.equal(s.inventory.length,0);assert.equal(s.drops.length,5);assert.ok(s.drops.some(d=>d.itemId==='architecture-weapon'),'붓 몬스터(건축)는 건축 장비');
 }finally{setLootRng();}
});
test('Q and E require their skills; Q reaches distant enemies while E only heals',()=>{
 const s=fresh(),messages=[];Object.assign(s.player,{x:620,y:250,hp:40});s.monsters=[makeMonster('golem',645,250)];
 assert.equal(attack(s,'q',{x:1,y:0},m=>messages.push(m)),false);assert.equal(attack(s,'e',{x:1,y:0},m=>messages.push(m)),false);assert.equal(messages.length,2);assert.equal(s.monsters[0].hp,MONSTER_TYPES.golem.hp);assert.equal(s.player.hp,40);
 s.proficiencies.combat=10;assert.equal(attack(s,'q',{x:1,y:0},emit),true);assert.ok(s.monsters[0].hp<MONSTER_TYPES.golem.hp);const hp=s.monsters[0].hp;
 s.proficiencies.life=10;assert.equal(attack(s,'e',{x:1,y:0},emit),true);assert.equal(s.player.hp,60);assert.equal(s.monsters[0].hp,hp);assert.equal(attack(s,'e',{x:1,y:0},emit),false);
 s.monsters=[];updateCombat(s,8,emit);assert.equal(attack(s,'e',{x:1,y:0},emit),true);assert.equal(s.player.hp,80);
});
test('defeats provide themed gear progression from each department monster',()=>{
 const s=fresh();Object.assign(s.player,{x:620,y:250});
 // Revision 78 난수 순서: 코인 개수 · 장비 등급(.03 = 영웅 구간 1~6%) · 장비 칸(.1 무기 · .5 옷 · .9 투구)
 try{for(let i=0;i<3;i++){setLootRng((v=>{let k=0;return ()=>v[k++%3];})([.5,.03,[.1,.5,.9][i]]));s.monsters=[makeMonster('golem',626,250)];s.monsters[0].hp=1;s.player.attackCooldown=0;attack(s,'light',{x:1,y:0},emit);}}finally{setLootRng();}
 for(const id of ['architecture-hero-weapon','draftMantle','architecture-hero-helmet'])assert.equal(s.drops.filter(d=>d.itemId===id).length,1,id);
 assert.equal(s.drops.filter(d=>d.itemId==='snack').length,0,'회복 아이템은 더 이상 떨어지지 않는다');
 assert.ok(s.proficiencies.combat>=10);
});
test('enemy windup can be escaped and does not damage remotely',()=>{
 const s=fresh();Object.assign(s.player,{x:620,y:250});s.monsters=[makeMonster('golem',622,250)];
 provoke(s.monsters[0]);s.monsters[0].hitstop=0;                  // 비선공이므로 먼저 건드려야 덤빈다
 updateCombat(s,.1,emit);assert.equal(s.monsters[0].phase,'windup');
 s.player.x=650;updateCombat(s,1.1,emit);assert.equal(s.player.hp,100);assert.equal(s.monsters[0].phase,'recover');
});
test('monster damage honors invulnerability and clamps health',()=>{
 const s=fresh();Object.assign(s.player,{x:620,y:250,hp:5});s.monsters=[makeMonster('golem',622,250)];
 provoke(s.monsters[0]);
 updateCombat(s,.01,emit);updateCombat(s,1,emit);assert.equal(s.player.hp,0);
});
test('building collision stops body and A* avoids all building footprints',()=>{
 const p={x:469,y:300};moveBody(p,6,0,'campus',1.6);assert.equal(p.x,469);
 const route=findPath({x:550,y:490},{x:295.5,y:384});assert.ok(route.length>20);assert.ok(route.every(p=>!solid(p,'campus',1.2)));
});
test('gate staff remain until 08:40 and lunch routes target cafeteria',()=>{
 const s=fresh(),teacher=s.npcs.find(n=>n.id==='teacher');assert.equal(npcDestination(teacher,s).id,'gate');s.time=520;assert.equal(npcDestination(teacher,s).id,'machine');s.time=710;assert.equal(npcDestination(teacher,s).id,'cafeteria');
 assert.deepEqual(s.npcs.slice(8,12).map(n=>n.role).sort(),['council','council','teacher','teacher']);
});
test('break NPCs walk to corridor and return to class with a moving flag',()=>{
 // Revision 102: 학과 건물은 모두 안내도 실내 — 쉬는 시간에는 복도 자리(breakSpots), 수업에는 실습실 자리(classSpots)로 걸어간다.
 const s=fresh();s.npcs=[s.npcs[0]];const i=0,cls=wingSpot('civil',i,false),brk=wingSpot('civil',i,true);
 Object.assign(s.npcs[0],{department:'civil',scene:'civil',destination:'civil',x:cls.x,y:cls.y});s.time=580;
 updateNPCs(s,.2);assert.equal(s.npcs[0].scene,'civil');assert.equal(s.npcs[0].moving,true);assert.match(s.npcs[0].activity,/쉬는 시간/);
 for(let k=0;k<80;k++)updateNPCs(s,.25);assert.deepEqual([s.npcs[0].x,s.npcs[0].y],[brk.x,brk.y]);updateNPCs(s,.1);assert.equal(s.npcs[0].moving,false);
 s.time=590;updateNPCs(s,.2);assert.equal(s.npcs[0].moving,true);
});
test('NPC walks to department door and enters distinct interior',()=>{
 const s=fresh();s.npcs=[s.npcs[0]];for(let i=0;i<1000;i++)updateNPCs(s,.25);assert.equal(s.npcs[0].scene,'machine');assert.ok(s.npcs[0].x<110);
});
test('resting sports balls never auto-pickup or create solo rewards in RPG mode',()=>{
 const s=fresh();Object.assign(s.player,{x:641,y:275});const b=s.balls[0];Object.assign(b,{vy:-50,z:8,held:true});
 updateBalls(s,.1);assert.equal(b.held,false);assert.equal(b.z,0);assert.equal(b.vy,0);assert.equal(s.stats.goals||0,0);
 s.scene='gym';Object.assign(s.player,{x:55,y:65});assert.equal(interactBall(s,emit),false);assert.equal(s.balls[1].held,false);
});
test('monsters now appear in every period, faster after school, and the Friday boss appears once',()=>{
 // 예전에는 조회·쉬는 시간·점심에 아예 나오지 않아 사냥이 뚝 끊겼다. 이제는 어느 시간대든 나온다.
 for(const [time,label] of [[525,'조회'],[585,'쉬는 시간'],[720,'점심시간'],[550,'수업']]){
  const s=fresh();s.time=time;s.flags.spawnTimer=0;
  updateSimulation(s,.1,emit);
  assert.ok(s.monsters.length>0,`${label}에도 몬스터가 나온다`);
  assert.equal(s.flags.spawnTimer,CONFIG.spawnClassSeconds,`${label} 출현 간격`);
 }
 const after=fresh();after.day=0;after.time=1000;after.flags.spawnTimer=0;
 updateSimulation(after,.1,emit);
 assert.equal(after.flags.spawnTimer,CONFIG.spawnAfterSchoolSeconds,'방과후는 더 자주 나온다');
 assert.ok(CONFIG.spawnAfterSchoolSeconds<CONFIG.spawnClassSeconds);
 const s=fresh();
 s.day=4;s.time=980;updateSimulation(s,.1,emit);updateSimulation(s,.1,emit);assert.equal(s.monsters.filter(m=>m.kind==='boss').length,1);
 s.monsters=[];s.story.bossDefeated=true;updateSimulation(s,.1,emit);assert.equal(s.monsters.some(m=>m.kind==='boss'),false);
});
test('Friday friends visibly support with attacks and healing',()=>{
 const s=fresh();s.day=4;s.time=990;Object.assign(s.player,{x:630,y:260,hp:60});s.monsters=[makeMonster('boss',640,240)];
 for(const id of ['min','seo']){const n=s.npcs.find(n=>n.id===id);Object.assign(n,{x:620,y:270,scene:'campus'});s.relations[id]=3;}
 updateCombat(s,.1,emit);assert.equal(s.monsters[0].hp,254);assert.equal(s.player.hp,68);assert.ok(s.effects.some(e=>e.kind==='heal'));assert.ok(s.effects.some(e=>e.kind==='support'));
});
test('spawns keep clear of the player and of the middle of the screen, but not of the whole view',()=>{
 // 눈앞에서 툭 튀어나오지 않을 만큼만 막는다. 화면 전체를 막으면 서 있는 자리가 영원히 비어 버린다.
 const s=fresh();s.time=990;s.flags.spawnTimer=0;
 s.viewport={width:1440,height:900,zoom:CONFIG.zoom};
 updateSimulation(s,.1,emit);
 assert.ok(s.monsters.length>0,'실제로 나온다');
 const g=CONFIG.spawnScreenGuard;
 for(const m of s.monsters){
  const dx=m.x-s.player.x,dy=m.y-s.player.y;
  assert.ok(Math.hypot(dx,dy)>=CONFIG.spawnMinDistance,'플레이어 바로 옆에는 안 나온다');
  const sx=Math.abs(.8*(dx-dy)*CONFIG.zoom),sy=Math.abs(.42*(dx+dy)*CONFIG.zoom);
  assert.ok(sx>=1440*g||sy>=900*g,'화면 한가운데에는 안 나온다');
  assert.ok(m.fade>0,'나타날 때는 서서히 또렷해진다');
 }
 // 화면이 아주 커도 자리만 있으면 나온다(예전에는 전부 막혀 한 마리도 안 나왔다)
 const wide=fresh();wide.time=990;wide.flags.spawnTimer=0;
 wide.viewport={width:4000,height:3000,zoom:3.2};
 updateSimulation(wide,.1,emit);
 assert.ok(wide.monsters.length>0,'넓은 화면에서도 출현이 막히지 않는다');
 // 같은 조건이면 같은 자리에서 시작한다(결정적)
 const a=fresh(),b=fresh();
 for(const x of [a,b]){x.time=990;x.flags.spawnTimer=0;x.viewport={width:1440,height:900,zoom:CONFIG.zoom};updateSimulation(x,.1,emit);}
 assert.equal(a.monsters[0].kind,b.monsters[0].kind);assert.equal(a.monsters[0].x,b.monsters[0].x);
});
