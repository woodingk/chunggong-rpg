import {landAttack as attack} from './attack-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {makeMonster,updateCombat,MONSTER_TYPES} from '../src/combat.js';
import {bossPhase,damagePlayer} from '../src/boss-combat.js';
import {addItem,equipItem,equipmentLevel,enhanceEquipped,weaponStats} from '../src/inventory.js';
const silent=()=>{};
function arena(weapon=null){
 const state=createState('machine');Object.assign(state.player,{x:620,y:250});
 if(weapon){addItem(state,weapon);equipItem(state,0);}
 return state;
}
function bossArena(hp){const state=arena();const boss=makeMonster('boss',628,250);boss.hp=hp;state.monsters=[boss];return {state,boss};}

test('four weapon identities differ in actual range speed knockback and resonance damage',()=>{
 // 2026-09-26 무기 리워크: 네 학과 영웅 무기가 옛 보통·희귀 네 무기의 사거리·속도·밀치기·공명을 이어받았다.
 const blade=arena('architecture-hero-weapon'),glove=arena('machine-hero-weapon');
 for(const state of [blade,glove]){state.monsters=[makeMonster('golem',636,250)];attack(state,'light',{x:1,y:0});}
 const full=MONSTER_TYPES.golem.hp;
 assert.ok(blade.monsters[0].hp<full);assert.equal(glove.monsters[0].hp,full);
 assert.ok(glove.player.attackCooldown<blade.player.attackCooldown);
 const hammer=arena('civil-hero-weapon'),baton=arena('electric-hero-weapon');
 for(const state of [hammer,baton]){state.monsters=[makeMonster('golem',626,250)];attack(state,'light',{x:1,y:0});}
 assert.ok(hammer.monsters[0].x-baton.monsters[0].x>=3);
 for(const state of [hammer,baton]){state.player.attackCooldown=0;state.proficiencies.combat=10;state.monsters=[makeMonster('boss',640,250)];attack(state,'q',{x:1,y:0});}
 assert.ok(baton.monsters[0].hp<hammer.monsters[0].hp);
 assert.ok(blade.effects.some(e=>e.kind==='hit'&&e.source==='player'&&e.damage>0));
 assert.equal(blade.player.attackAnimation.kind,'light');
 updateCombat(blade,.1,silent);assert.ok(blade.player.attackAnimation.remaining<blade.player.attackAnimation.duration);
});

// 2026-09-27 · 작업대 강화(부품 · 빛의 결정 · 숙련 조건, +3 까지 공격력 +3씩)는 충공 코인 강화(J 나의 장비)로 바뀌었다.
test('coin enhancement failure is atomic and needs no department proficiency',()=>{
 const state=arena('architecture-hero-weapon');
 let snapshot=JSON.stringify(state);assert.equal(enhanceEquipped(state,'weapon',()=>0).ok,false,'코인이 없으면 시도조차 안 된다');assert.equal(JSON.stringify(state),snapshot);
 addItem(state,'chungCoin',20);
 assert.equal(enhanceEquipped(state,'weapon',()=>0).success,true);
 assert.equal(equipmentLevel(state),1);assert.equal(weaponStats(state).power,16*1.05);
 assert.equal(state.inventory.find(e=>e.id==='chungCoin').quantity,19);
});

test('same-type duplicates keep their own enhancement level (Revision 81); maximum cannot spend twice',()=>{
 const state=arena('machine-hero-weapon');addItem(state,'machine-hero-weapon');addItem(state,'chungCoin',30);
 for(let level=1;level<=7;level++){assert.equal(enhanceEquipped(state,'weapon',()=>0).success,true);assert.equal(equipmentLevel(state),level);}
 equipItem(state,1);assert.equal(equipmentLevel(state),0,'두 번째 개체는 +0 그대로');
 equipItem(state,0);assert.equal(equipmentLevel(state),7,'강화한 첫 개체로 돌아오면 +7');
 const snapshot=JSON.stringify(state);assert.equal(enhanceEquipped(state,'weapon',()=>0).ok,false);assert.equal(JSON.stringify(state),snapshot);
 assert.equal(state.inventory.find(e=>e.id==='chungCoin').quantity,30-(1+1+2+3+4+5+6));
 const loaded=JSON.parse(JSON.stringify(state));assert.equal(equipmentLevel(loaded),7);
});

// Revision 75: 보스는 4페이즈(75 · 50 · 25% 경계), 페이즈마다 공격 2종. 자세한 검증은 tests/boss-phases.test.mjs.
test('boss selects four health phases and alternates two attacks per phase',()=>{
 const {state,boss}=bossArena(260);assert.equal(bossPhase(boss),1);
 for(const [hp,phase] of [[196,1],[195,2],[131,2],[130,3],[66,3],[65,4],[1,4]]){boss.hp=hp;assert.equal(bossPhase(boss),phase,String(hp));}
 boss.hp=260;updateCombat(state,.01,silent);assert.equal(boss.pattern,'cut');assert.equal(boss.phase,'telegraph');
 state.player.x+=40;for(let i=0;i<80&&boss.phase==='telegraph';i++)updateCombat(state,.05,silent);
 assert.equal(state.player.hp,100,'선에서 벗어나면 맞지 않는다');assert.equal(boss.phase,'recover');assert.equal(boss.hazards.length,0);
 updateCombat(state,2,silent);state.player.x=620;updateCombat(state,.01,silent);assert.equal(boss.pattern,'geometry','두 번째 공격은 다른 패턴');
});

test('monster damage respects invulnerability and boss victory emits only once',()=>{
 const state=arena();state.player.invulnerable=.5;assert.equal(damagePlayer(state,17,'공명체',silent),false);assert.equal(state.player.hp,100);
 state.player.invulnerable=0;assert.equal(damagePlayer(state,17,'공명체',silent),true);assert.equal(damagePlayer(state,17,'공명체',silent),false);
 const boss=makeMonster('boss',626,250);boss.hp=1;state.monsters=[boss];const messages=[];
 attack(state,'light',{x:1,y:0},m=>messages.push(m));state.player.attackCooldown=0;attack(state,'light',{x:1,y:0},m=>messages.push(m));
 assert.equal(state.stats.kills,1);assert.equal(state.story.bossDefeated,true);assert.equal(messages.filter(m=>m.includes('모두의 목소리')).length,1);
});
