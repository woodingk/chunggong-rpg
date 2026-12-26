import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {initSimulation} from '../src/simulation.js';
import {MONSTER_TYPES,makeMonster,updateCombat} from '../src/combat.js';
import {directionFor,neutralPose,previewNeutralPose,updateNeutralPose} from '../src/neutral-pose.js';

const silent=()=>{};
function combatState(kind,distance){
 const state=createState('machine');initSimulation(state);state.scene='campus';
 Object.assign(state.player,{x:620+distance,y:250,hp:100,maxHp:100});
 const monster=makeMonster(kind,620,250);state.monsters=[monster];
 state.npcs=[];state.balls=[];state.drops=[];state.effects=[];state.projectiles=[];
 return{state,monster};
}

test('pilot combat constants remain the characterized values',()=>{
 const hurdle=MONSTER_TYPES.hurdle,whistle=MONSTER_TYPES.whistle;
 assert.deepEqual({hp:hurdle.hp,speed:hurdle.speed,damage:hurdle.damage,reach:hurdle.reach,windup:hurdle.windup},
  {hp:202,speed:12,damage:8,reach:10,windup:.6});
 assert.deepEqual({hp:whistle.hp,speed:whistle.speed,damage:whistle.damage,windup:whistle.shot.windup,
  cool:whistle.shot.cool,range:whistle.shot.range,speedShot:whistle.shot.speed},
  {hp:157,speed:10,damage:6,windup:.7,cool:1.8,range:30,speedShot:38});
});

test('whistle presentation release follows the one authoritative projectile launch',()=>{
 const {state,monster}=combatState('whistle',20);
 Object.assign(monster,{phase:'windup',timer:.7,windupFull:.7,aimX:1,aimY:0,face:{x:1,y:0},aggro:5});
 updateCombat(state,.69,silent);
 assert.equal(state.projectiles.length,0);
 assert.equal(neutralPose(monster).attackAge,Infinity);
 updateCombat(state,.011,silent);
 assert.equal(state.projectiles.length,1);
 assert.equal(state.projectiles[0].x,623.2);
 assert.equal(state.projectiles[0].y,250);
 assert.equal(monster.phase,'recover');
 assert.equal(neutralPose(monster).attackAge,0);
 updateCombat(state,.1,silent);
 assert.ok(neutralPose(monster).attackAge>=.1);
});

test('hurdle presentation impact follows the existing melee damage boundary',()=>{
 const {state,monster}=combatState('hurdle',8);
 Object.assign(monster,{phase:'windup',timer:.6,windupFull:.6,aimX:1,aimY:0,face:{x:1,y:0},aggro:5});
 updateCombat(state,.59,silent);
 assert.equal(state.player.hp,100);
 assert.equal(neutralPose(monster).attackAge,Infinity);
 updateCombat(state,.011,silent);
 assert.equal(state.player.hp,92);
 assert.equal(monster.phase,'recover');
 assert.equal(neutralPose(monster).attackAge,0);
});

test('tray cloak release follows the unchanged disc projectile boundary',()=>{
 const t=MONSTER_TYPES.tray;
 assert.deepEqual({hp:t.hp,speed:t.speed,damage:t.damage,range:t.shot.range,shotSpeed:t.shot.speed,
  radius:t.shot.radius,windup:t.shot.windup,cool:t.shot.cool,kind:t.shot.kind},
  {hp:179,speed:11,damage:7,range:30,shotSpeed:40,radius:3.2,windup:.65,cool:1.9,kind:'disc'});
 const {state,monster}=combatState('tray',20);
 Object.assign(monster,{phase:'windup',timer:.65,windupFull:.65,aimX:1,aimY:0,face:{x:1,y:0},aggro:5});
 updateCombat(state,.64,silent);
 assert.equal(state.projectiles.length,0);
 assert.equal(neutralPose(monster).attackAge,Infinity);
 updateCombat(state,.011,silent);
 assert.equal(state.projectiles.length,1);
 assert.equal(state.projectiles[0].kind,'disc');
 assert.equal(state.projectiles[0].x,623.2);
 assert.equal(neutralPose(monster).attackAge,0);
 previewNeutralPose(monster,'front','attack',.86);
 assert.equal(neutralPose(monster).attackAge,.86);
 previewNeutralPose(monster);
});

test('sandbag hook lands on the unchanged melee damage boundary',()=>{
 const t=MONSTER_TYPES.sandbag;
 assert.deepEqual({hp:t.hp,speed:t.speed,damage:t.damage,reach:t.reach,windup:t.windup},
  {hp:269,speed:7,damage:11,reach:9,windup:.85});
 const {state,monster}=combatState('sandbag',8);
 Object.assign(monster,{phase:'windup',timer:.85,windupFull:.85,aimX:1,aimY:0,face:{x:1,y:0},aggro:5});
 updateCombat(state,.84,silent);
 assert.equal(state.player.hp,100);
 assert.equal(neutralPose(monster).attackAge,Infinity);
 updateCombat(state,.011,silent);
 assert.equal(state.player.hp,89);
 assert.equal(neutralPose(monster).attackAge,0);
});

test('gait advances only from actual displacement and freezes with presentation time',()=>{
 const monster=makeMonster('hurdle',100,100);
 Object.assign(monster,{phase:'chase',face:{x:1,y:0},aggro:4,hitstop:0});
 neutralPose(monster);
 monster.x+=1;updateNeutralPose(monster,.1);
 const moving=neutralPose(monster);
 assert.ok(moving.gait>0&&moving.move>0);
 updateNeutralPose(monster,.1);
 const blocked=neutralPose(monster);
 assert.equal(blocked.gait,moving.gait);
 monster.recoil=.22;monster.recoilFull=.22;monster.flash=.26;monster.hitstop=.12;
 updateNeutralPose(monster,.1,{frozen:true});
 const held=neutralPose(monster);
 assert.equal(held.time,blocked.time);
 assert.equal(held.gait,blocked.gait);
 assert.equal(held.hit,1);
});

test('screen directions mirror cleanly and retreat keeps gaze on the player',()=>{
 assert.equal(directionFor({x:1,y:-1}),'right');
 assert.equal(directionFor({x:-1,y:1}),'left');
 const monster=makeMonster('whistle',100,100);
 Object.assign(monster,{face:{x:1,y:-1},aggro:4,phase:'chase'});neutralPose(monster);
 monster.x-=1;monster.y+=1;updateNeutralPose(monster,.1);
 const pose=neutralPose(monster);
 assert.ok(Math.abs(pose.facing.x-Math.SQRT1_2)<1e-9&&Math.abs(pose.facing.y+Math.SQRT1_2)<1e-9);
 assert.equal(pose.direction,'right');
  assert.ok(pose.velocity.x<0,'retreat displacement remains independent from gaze');
});

test('preview directions expose matching world facing and screen-local movement',()=>{
 const monster=makeMonster('whistle',100,100);
 const expectedFacing={
  front:{x:Math.SQRT1_2,y:Math.SQRT1_2},
  back:{x:-Math.SQRT1_2,y:-Math.SQRT1_2},
  right:{x:Math.SQRT1_2,y:-Math.SQRT1_2},
  left:{x:-Math.SQRT1_2,y:Math.SQRT1_2}
 };
 for(const [direction,facing] of Object.entries(expectedFacing)){
  previewNeutralPose(monster,direction,'move');
  const moving=neutralPose(monster);
  assert.equal(moving.direction,direction);
  assert.ok(Math.abs(moving.facing.x-facing.x)<1e-9&&Math.abs(moving.facing.y-facing.y)<1e-9);
  assert.ok(Math.hypot(moving.velocity.x,moving.velocity.y)>0);
  if(direction==='front'||direction==='back'){
   assert.equal(moving.velocity.x,0);
   assert.ok(Math.sign(moving.velocity.y)===(direction==='front'?1:-1));
  }else{
   assert.equal(moving.velocity.y,0);
   assert.ok(Math.sign(moving.velocity.x)===(direction==='right'?1:-1));
  }
  previewNeutralPose(monster,direction,'attack');
  const attack=neutralPose(monster);
  assert.deepEqual(attack.velocity,{x:0,y:0});
  assert.ok(Math.abs(attack.facing.x-facing.x)<1e-9&&Math.abs(attack.facing.y-facing.y)<1e-9);
 }
 previewNeutralPose(monster);
});

test('presentation is transient and legacy monsters need no animation fields',()=>{
 const monster=makeMonster('hurdle',100,100);
 const before=JSON.stringify(monster);const pose=neutralPose(monster);const after=JSON.stringify(monster);
 assert.equal(after,before);
 assert.deepEqual(Object.keys(pose).sort(),['attackAge','direction','facing','gait','hit','move','recoil','time','velocity','windup']);
 const legacy=JSON.parse(before);updateNeutralPose(legacy,.1);
 assert.equal(neutralPose(legacy).direction,'front');
});
