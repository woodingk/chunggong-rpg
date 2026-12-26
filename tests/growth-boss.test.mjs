import {TOUR_PLACES} from '../src/tour-data.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {rewardTour,progression,claimGrowthRewards,DEPARTMENT_GEAR} from '../src/growth.js';
import {addItem,equipItem} from '../src/inventory.js';
import {attack,makeMonster,updateCombat} from '../src/combat.js';
import {prepareBoss,damagePlayer,bossDamage,bossDangerAt} from '../src/boss-combat.js';
import {CONFIG,COMBAT} from '../src/config.js';
import {ITEMS} from '../src/inventory.js';
const silent=()=>{};
function graduate(department){const s=createState(department);s.quests.tour={};for(let i=0;i<8;i++){s.quests.tour[TOUR_PLACES[i].id]=true;rewardTour(s,TOUR_PLACES[i].id);}return s;}
test('eight visits award XP once, teach skills and grant independent visible equipment slots',()=>{
 for(const department of Object.keys(DEPARTMENT_GEAR)){
  const s=graduate(department);assert.equal(progression(s).xp,800);assert.equal(progression(s).ultimate,true);assert.equal(s.proficiencies.combat,20);assert.equal(s.proficiencies.life,40);
  const snapshot=JSON.stringify(s);rewardTour(s,'cafeteria');assert.equal(JSON.stringify(s),snapshot);
  for(let i=0;i<s.inventory.length;i++)equipItem(s,i);
  assert.equal(s.equipment,DEPARTMENT_GEAR[department][0]);assert.equal(s.armor,DEPARTMENT_GEAR[department][1]);
  damagePlayer(s,17,'test',silent);assert.ok(Math.abs(s.player.hp-(83+ITEMS[s.armor].defense*1.05))<1e-9);   // 학과 영웅 옷 = 학과 공명 1/3 → 방어 4 × 1.05(Revision 79)
 }
});
test('full bag holds quest equipment until capacity exists without duplicate XP or lost reward',()=>{
 const s=createState('electric');s.quests.tour={};for(let i=0;i<CONFIG.inventorySlots;i++)addItem(s,'boxingGlove');
 for(let i=0;i<8;i++){s.quests.tour[TOUR_PLACES[i].id]=true;rewardTour(s,TOUR_PLACES[i].id);}
 assert.deepEqual(s.growth.pending,['arcJacket','badmintonRacket']);s.inventory.splice(0,2);assert.equal(claimGrowthRewards(s).length,2);assert.equal(s.growth.pending.length,0);assert.equal(claimGrowthRewards(s).length,0);assert.equal(progression(s).xp,800);
});
test('ultimate requires all eight visits, damages boss shield and applies department benefit',()=>{
 const beginner=createState('electric');beginner.quests.tour=Object.fromEntries(Array.from({length:8},(_,i)=>['fake'+i,true]));assert.equal(progression(beginner).completed,0);assert.equal(attack(beginner,'r',{x:1,y:0}),false);
 for(const department of Object.keys(DEPARTMENT_GEAR)){
  const s=graduate(department);Object.assign(s.player,{x:620,y:250,hp:50});const boss=prepareBoss(s,makeMonster('boss',632,250));s.monsters=[boss];
  assert.equal(attack(s,'r',{x:-1,y:0}),true);assert.ok(boss.hp<boss.maxHp-85);assert.equal(attack(s,'r',{x:1,y:0}),false);assert.ok(s.effects.some(e=>e.kind==='ultimate'&&e.department===department));
  if(department==='civil')assert.equal(s.player.hp,80);if(department==='architecture')assert.equal(s.player.shield,35);
  assert.ok(bossDamage(boss,100,'light')<bossDamage({...boss,phase:'recover'},100,'light'));
 }
});
// 보스전 자동 전투(Revision 75 개편): 보스의 위험 구역(bossDangerAt)이 발밑을 덮으면 가장 가까운 안전한 자리로 비키고,
// 아니면 보스 곁(9)에서 평타 · 핵이 드러나면 Q · R. 페이즈 4개 · 공격 8종을 모두 거치고 이길 수 있는지 본다.
export function simulateBoss(department,completed=true,advanced=false,speed=18){
 const s=completed?graduate(department):createState(department);for(let i=0;i<s.inventory.length;i++)equipItem(s,i);
 if(advanced){s.flags['upgrade:'+s.equipment]=3;s.relations.friend=5;s.relations.teacher=5;}
 s.day=4;s.time=860;Object.assign(s.player,{x:620,y:250});const boss=prepareBoss(s,makeMonster('boss',635,250));s.monsters=[boss];
 s.npcs=[{id:'teacher',name:'선생님',role:'teacher',department:'civil',scene:'campus',x:620,y:260},{id:'friend',name:'친구',role:'student',department:'machine',scene:'campus',x:650,y:260}];
 let elapsed=0,nextAttack=0,hits=0;const phases=new Set(),patterns=new Set();
 for(;elapsed<600&&!s.story.bossDefeated&&s.player.hp>0;elapsed+=.05){
  phases.add(boss.bossStage||1);if(boss.pattern)patterns.add(boss.pattern);
  const p=s.player,danger=bossDangerAt(boss,p.x,p.y,2.2);let tx=p.x,ty=p.y;
  if(danger){search:for(let r=3;r<=44;r+=3)for(let k=0;k<24;k++){const a=k/24*Math.PI*2,x=p.x+Math.cos(a)*r,y=p.y+Math.sin(a)*r;if(!bossDangerAt(boss,x,y,2.6)&&Math.hypot(x-boss.x,y-boss.y)>9){tx=x;ty=y;break search;}}}
  else{const d=Math.hypot(p.x-boss.x,p.y-boss.y)||1,x=boss.x+(p.x-boss.x)/d*9,y=boss.y+(p.y-boss.y)/d*9;if(!bossDangerAt(boss,x,y,2.6)){tx=x;ty=y;}}
  const dx=tx-p.x,dy=ty-p.y,l=Math.hypot(dx,dy);if(l>0){const st=Math.min(l,speed*.05);p.x+=dx/l*st;p.y+=dy/l*st;}
  const before=p.hp;
  if(p.hp<=75)attack(s,'e',{x:1,y:0});
  if(completed&&boss.phase==='recover'&&!p.rCooldown)attack(s,'r',{x:1,y:0});
  if(completed&&boss.phase==='recover'&&!p.qCooldown)attack(s,'q',{x:boss.x-p.x,y:boss.y-p.y});
  if(!danger&&elapsed>=nextAttack){attack(s,'light',{x:boss.x-p.x,y:boss.y-p.y});nextAttack=elapsed+.55*COMBAT.attackTempo;}
  updateCombat(s,.05,silent);if(p.hp<before)hits++;
 }
 return {department,completed,seconds:Math.round(elapsed*10)/10,won:s.story.bossDefeated,hp:s.player.hp,hits,phases:[...phases],patterns:[...patterns].sort()};
}
const ALL_PATTERNS=['arc','bolts','collapse','cut','geometry','pile','quake','rush'];
test('normal complete-tour combat passes all four phases and eight attacks within a readable window',()=>{
 // 체력이 두 배(2700)가 되어 예전(60~150초)보다 길다. 잘 피하는 플레이어 기준 약 2.5~4분.
 for(const department of Object.keys(DEPARTMENT_GEAR)){
  const result=simulateBoss(department);console.log('BOSS_SIM',JSON.stringify(result));assert.equal(result.won,true);assert.deepEqual(result.phases,[1,2,3,4]);assert.deepEqual(result.patterns,ALL_PATTERNS);assert.ok(result.seconds>=120&&result.seconds<=300,JSON.stringify(result));
 }
 for(const department of Object.keys(DEPARTMENT_GEAR)){const advanced=simulateBoss(department,true,true);console.log('BOSS_ADVANCED',JSON.stringify(advanced));assert.equal(advanced.won,true);assert.ok(advanced.seconds>=100&&advanced.seconds<=300,JSON.stringify(advanced));}
 const beginner=simulateBoss('electric',false);console.log('BOSS_NO_QUEST',JSON.stringify(beginner));assert.equal(beginner.won,true);
 const slow=simulateBoss('machine',true,false,10);console.log('BOSS_SLOW_DODGE',JSON.stringify(slow));assert.equal(slow.won,true);assert.ok(slow.hits>0,'느리게 피하면 실제로 맞는다');
});
