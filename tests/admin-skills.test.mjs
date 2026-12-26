// 관리자 모드에서는 학교 탐방 8곳 · 전투 숙련 5 없이도 Q 공명 타격 · R 최고 기술을 쓸 수 있다(2026-09-27).
import test from 'node:test';
import assert from 'node:assert/strict';
import {markAdminState,isAdminState,refreshAdminBag,setAdminDay} from '../src/admin-mode.js';
import {createState} from '../src/state.js';
import {attack,makeMonster} from '../src/combat.js';
import {skillStates} from '../src/skills.js';
import {progression,ULTIMATES} from '../src/growth.js';
import {COMBAT} from '../src/config.js';

const DEPTS=['architecture','machine','electric','civil'];
function admin(dept){const s=markAdminState(createState(dept,0));refreshAdminBag(s);Object.assign(s.player,{x:620,y:260});s.monsters=[];s.effects=[];return s;}
function dummy(s){const m=makeMonster('sandbag',s.player.x+8,s.player.y+8,'campus','qa');m.hp=m.maxHp=99999;s.monsters.push(m);return m;}
const slot=(s,key)=>skillStates(s).find(k=>k.key===key);

test('a normal new game still needs tours and combat proficiency',()=>{
 const s=createState('machine',0);Object.assign(s.player,{x:620,y:260});s.monsters=[];
 assert.equal(isAdminState(s),false);
 const msgs=[];assert.equal(attack(s,'q',{x:1,y:1},m=>msgs.push(m)),false);assert.equal(attack(s,'r',{x:1,y:1},m=>msgs.push(m)),false);
 assert.equal(msgs.length,2);assert.equal(slot(s,'Q').unlocked,false);assert.equal(slot(s,'R').unlocked,false);
});

test('admin mode can use Q and R from the start without touring',()=>{
 for(const dept of DEPTS){
  const s=admin(dept);
  assert.equal(progression(s).completed,0);assert.equal(progression(s).ultimate,false,'진행도는 그대로');
  assert.ok((s.proficiencies.combat||0)<5);
  assert.equal(slot(s,'Q').unlocked,true);assert.equal(slot(s,'R').unlocked,true);
  assert.equal(slot(s,'R').name,ULTIMATES[dept].name);
  let m=dummy(s);assert.equal(attack(s,'q',{x:1,y:1}),true);assert.ok(m.hp<99999);assert.equal(s.player.qCooldown,COMBAT.qCooldown);
  assert.ok(s.effects.some(e=>e.kind==='q'));
  s.player.attackCooldown=0;s.monsters=[];m=dummy(s);
  assert.equal(attack(s,'r',{x:1,y:1}),true);assert.equal(99999-m.hp,ULTIMATES[dept].power);assert.equal(s.player.rCooldown,18);
  assert.ok(s.effects.some(e=>e.kind==='ultimate'&&e.department===dept));
  // 쿨타임은 똑같이 걸린다
  s.player.attackCooldown=0;const msgs=[];assert.equal(attack(s,'r',{x:1,y:1},x=>msgs.push(x)),false);assert.match(msgs[0],/준비/);
 }
});

test('admin skills stay unlocked after changing the day; new games are never admin',()=>{
 const s=admin('electric');setAdminDay(s,3);assert.equal(isAdminState(s),true);assert.equal(slot(s,'R').unlocked,true);
 for(const dept of DEPTS)assert.equal(isAdminState(createState(dept,1)),false);
});
