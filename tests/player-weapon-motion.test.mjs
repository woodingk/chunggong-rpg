import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {attack,advancePlayerAttack,updateCombat,makeMonster} from '../src/combat.js';
import {ITEMS,weaponMotion} from '../src/inventory.js';
import {attackSheetFor,playerAttackFrame} from '../src/player-sprite.js';
import {playerAttackPose,sourcePoint,ATTACK_SOURCE} from '../src/player-attack-pose.js';
import {weaponPose} from '../src/equipment-art.js';
import {MOTION_FAMILY_KEYS,attackHitRatio} from '../src/weapon-motion.js';
const directions={front:{x:1,y:1},back:{x:-1,y:-1},right:{x:1,y:-1},left:{x:-1,y:1}};
function arena(id='badmintonRacket',dir='right'){
 const s=createState('machine');s.equipment=id;s.monsters=[];s.balls=[];s.npcs=[];s.effects=[];s.drops=[];
 Object.assign(s.player,{x:620,y:250});const aim=directions[dir];
 const m=makeMonster('hurdle',620+aim.x*5,250+aim.y*5);m.hp=1000;m.pause=3600;s.monsters=[m];return s;
}

test('exactly three families; swing/thrust select articulated idle sources, never punch fallback',()=>{
 assert.deepEqual(MOTION_FAMILY_KEYS,['punch','swing','thrust']);
 for(const family of ['swing','thrust'])for(const dir of Object.keys(directions)){
  const choice=attackSheetFor(family,dir);assert.equal(choice.family,family);assert.equal(choice.fallback,false);assert.equal(choice.rig,true);
  assert.ok(!['attack','backAttack','rightAttack'].includes(choice.key));
 }
});

test('all weapons and directions anticipate before one contact, including a large frame crossing',()=>{
 for(const id of Object.keys(ITEMS).filter(id=>ITEMS[id].slot==='weapon'))for(const dir of Object.keys(directions)){
  const s=arena(id,dir),m=s.monsters[0];attack(s,'light',directions[dir]);const a=s.player.attackAnimation;
  assert.equal(m.hp,1000);advancePlayerAttack(s,a.impact-1e-5);assert.equal(m.hp,1000);
  advancePlayerAttack(s,1e-5);assert.ok(m.hp<1000,id+dir);const hp=m.hp;
  advancePlayerAttack(s,10);advancePlayerAttack(s,10);assert.equal(m.hp,hp);assert.equal(a.remaining,0);
  assert.equal(s.effects.filter(e=>e.kind==='hit').length,1);
  const t=arena(id,dir);attack(t,'light',directions[dir]);advancePlayerAttack(t,2);assert.equal(t.effects.filter(e=>e.kind==='hit').length,1);
 }
});

test('the actual combat update lands on the same frame rendered for the weapon family',()=>{
 for(const id of ['boxingGlove','badmintonRacket','electric-hero-weapon','civil-weapon']){
  const s=arena(id);attack(s,'light',directions.right);const a=s.player.attackAnimation;
  updateCombat(s,a.impact-.001,()=>{});assert.equal(s.monsters[0].hp,1000);
  updateCombat(s,.001,()=>{});assert.ok(s.monsters[0].hp<1000);
  const family=weaponMotion(id),p=1-a.remaining/a.duration;
  assert.ok(Math.abs(p-attackHitRatio(family,'right',id))<1e-8);
  if(family==='punch')assert.equal(playerAttackFrame(p),4);
  else assert.ok(playerAttackPose(family,'right',p,id).glow>.999);
 }
});

test('attack speed scales preparation/contact/recovery and cooldown equally without altering damage',()=>{
 for(const id of ['architecture-weapon','electric-weapon','civil-weapon','machine-weapon']){
  const saved=ITEMS[id].attackSpeed;
  try{
   const s=arena(id);attack(s,'light',directions.right);const a=s.player.attackAnimation,c=s.player.attackCooldown;
   ITEMS[id].attackSpeed=2;const t=arena(id);attack(t,'light',directions.right);const b=t.player.attackAnimation;
   assert.equal(b.impact,a.impact/2);assert.equal(b.duration,a.duration/2);assert.equal(t.player.attackCooldown,c/2);
   advancePlayerAttack(s,a.impact);advancePlayerAttack(t,b.impact);assert.equal(s.monsters[0].hp,t.monsters[0].hp);
  }finally{ITEMS[id].attackSpeed=saved;}
 }
});

test('death, scene change, replaced animation or unequip cancels the pending strike',()=>{
 for(const cancel of [s=>s.player.hp=0,s=>s.scene='main',s=>s.equipment=null,s=>s.player.attackAnimation=null]){
  const s=arena();attack(s,'light',directions.right);cancel(s);advancePlayerAttack(s,1);assert.equal(s.monsters[0].hp,1000);
 }
 const s=arena();attack(s,'light',directions.right);s.equipment=null;assert.equal(weaponPose(s.player,null,'right'),null);
});

test('articulated poses keep limb lengths, planted source feet and mirrored grips',()=>{
 for(const family of ['swing','thrust'])for(const dir of Object.keys(directions))for(let i=0;i<=100;i++){
  const p=i/100,id=family==='swing'?'badmintonRacket':'electric-hero-weapon',r=playerAttackPose(family,dir,p,id);
  for(const arm of r.arms){
   for(const point of [arm.shoulder,arm.elbow,arm.hand])assert.ok(Number.isFinite(point.x)&&Number.isFinite(point.y));
   const len=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
   assert.ok(Math.abs(len(arm.shoulder,arm.elbow)-len(arm.rest[0],arm.rest[1]))<1e-8);
   assert.ok(Math.abs(len(arm.elbow,arm.hand)-len(arm.rest[1],arm.rest[2]))<1e-8);
  }
  assert.equal(sourcePoint(r.view,[192,ATTACK_SOURCE[r.view].bottom]).y,0);
  if(dir==='left')assert.deepEqual(r,playerAttackPose(family,'right',p,id));
  if(family==='thrust'&&p>=.25&&p<=.8){const [a,b]=r.arms.map(a=>a.hand);assert.ok(Math.hypot(a.x-b.x-3.1*Math.cos(r.angle),a.y-b.y-3.1*Math.sin(r.angle))<1e-8);}
 }
});

test('swing has backswing and follow-through; heavy stays in swing with later contact and larger recovery',()=>{
 const s=arena('badmintonRacket'),h=arena('civil-weapon');attack(s,'light',directions.right);attack(h,'light',directions.right);
 assert.ok(h.player.attackAnimation.duration>s.player.attackAnimation.duration);
 assert.ok(h.player.attackAnimation.impact>s.player.attackAnimation.impact);
 const before=playerAttackPose('swing','right',.23,'badmintonRacket'),hit=playerAttackPose('swing','right',.4,'badmintonRacket'),after=playerAttackPose('swing','right',.57,'badmintonRacket');
 assert.ok(hit.arms[0].hand.x-before.arms[0].hand.x>5);assert.ok(hit.angle-before.angle>2);
 assert.ok(after.rotation>hit.rotation);assert.equal(playerAttackPose('swing','right',1,'badmintonRacket').shift,0);
});
