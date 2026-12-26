import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {initSimulation} from '../src/simulation.js';
import {MONSTER_TYPES,makeMonster,monsterDisplayName,monsterTag,updateCombat,updateProjectiles} from '../src/combat.js';
import {isNeutralPilot,neutralPose,previewNeutralPose} from '../src/neutral-pose.js';

function arena(kind,x,playerX){
 const state=createState('electric');initSimulation(state);state.scene='campus';
 Object.assign(state.player,{x:playerX,y:300,hp:100,maxHp:100,invulnerable:0});
 state.npcs=[];state.balls=[];state.drops=[];state.effects=[];state.projectiles=[];
 const monster=makeMonster(kind,x,300);state.monsters=[monster];
 return{state,monster};
}

test('electric creatures retain their original combat values and saved IDs show the new names',()=>{
 const firefly=MONSTER_TYPES.firefly,elevator=MONSTER_TYPES.android;
 assert.deepEqual({hp:firefly.hp,speed:firefly.speed,damage:firefly.damage,reach:firefly.reach,windup:firefly.windup,ai:firefly.ai},
  {hp:202,speed:14,damage:7,reach:8,windup:.55,ai:{wanderRadius:34,aggroDuration:6}});
 assert.deepEqual({hp:elevator.hp,speed:elevator.speed,damage:elevator.damage,ai:elevator.ai,shot:elevator.shot},
  {hp:224,speed:8,damage:9,ai:{wanderRadius:22,aggroDuration:7},
   shot:{range:30,speed:62,radius:2,windup:.85,cool:2.2,color:'#63d0f5',trail:'#d6f4ff',kind:'laser'}});
 const oldFirefly=makeMonster('firefly',0,0),oldElevator=makeMonster('android',0,0);
 oldFirefly.name='회로 반딧불';oldElevator.name='광선 휴머노이드';
 assert.equal(monsterDisplayName(oldFirefly),'전기 반딧불');
 assert.equal(monsterDisplayName(oldElevator),'고장난 엘리베이터');
 assert.equal(monsterTag('firefly').short,'전기');
 assert.equal(monsterTag('android').short,'전기');
});

test('electric creatures expose all four directions and four actions through the established pose clock',()=>{
 for(const kind of ['firefly','android']){
  const m=makeMonster(kind,0,0);assert.equal(isNeutralPilot(m),true);
  for(const direction of ['front','back','right','left'])for(const state of ['idle','move','attack','hit']){
   previewNeutralPose(m,direction,state);
   const pose=neutralPose(m);
   assert.equal(pose.direction,direction);
   assert.equal(pose.move,state==='move'?1:0);
   assert.equal(pose.hit,state==='hit'?1:0);
   assert.equal(Number.isFinite(pose.attackAge),state==='attack');
  }
 }
});

test('firefly discharge starts on the original melee damage frame',()=>{
 const{state,monster}=arena('firefly',306,300);
 Object.assign(monster,{phase:'windup',timer:.55,windupFull:.55,aimX:-1,aimY:0,face:{x:-1,y:0},aggro:5});
 updateCombat(state,.54,()=>{});
 assert.equal(state.player.hp,100);
 assert.equal(Number.isFinite(neutralPose(monster).attackAge),false);
 updateCombat(state,.011,()=>{});
 assert.equal(state.player.hp,93);
 assert.equal(neutralPose(monster).attackAge,0);
});

test('elevator beam starts on the original ranged shot frame with unchanged physics',()=>{
 const{state,monster}=arena('android',300,320);
 Object.assign(monster,{phase:'windup',timer:.85,windupFull:.85,aimX:1,aimY:0,face:{x:1,y:0},aggro:5});
 updateCombat(state,.84,()=>{});
 assert.equal(state.projectiles.length,0);
 updateCombat(state,.011,()=>{});
 assert.equal(neutralPose(monster).attackAge,0);
 assert.equal(state.projectiles.length,1);
 const shot=state.projectiles[0];
 assert.deepEqual({kind:shot.kind,visual:shot.visual,damage:shot.damage,radius:shot.radius,vx:shot.vx,vy:shot.vy},
  {kind:'laser',visual:'elevatorBeam',damage:9,radius:2,vx:62,vy:0});
 updateProjectiles(state,.32,()=>{});
 assert.equal(state.player.hp,91);
});
