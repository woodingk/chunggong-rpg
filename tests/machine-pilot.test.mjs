import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {initSimulation} from '../src/simulation.js';
import {MONSTER_TYPES,makeMonster,monsterDisplayName,monsterTag,updateCombat,updateProjectiles} from '../src/combat.js';
import {isNeutralPilot,neutralPose,previewNeutralPose,updateNeutralPose} from '../src/neutral-pose.js';

function arena(kind,x,playerX){
 const state=createState('machine');initSimulation(state);state.scene='campus';
 Object.assign(state.player,{x:playerX,y:300,hp:100,maxHp:100,invulnerable:0});
 state.npcs=[];state.balls=[];state.drops=[];state.effects=[];state.projectiles=[];
 const monster=makeMonster(kind,x,300);state.monsters=[monster];
 return{state,monster};
}

test('machine creatures keep their combat values and old saved IDs display the approved names',()=>{
 const cart=MONSTER_TYPES.servo,turret=MONSTER_TYPES.cogger;
 assert.deepEqual({hp:cart.hp,speed:cart.speed,damage:cart.damage,reach:cart.reach,windup:cart.windup,ai:cart.ai},
  {hp:246,speed:9,damage:10,reach:9,windup:.7,ai:{wanderRadius:20,aggroDuration:8}});
 assert.deepEqual({hp:turret.hp,speed:turret.speed,damage:turret.damage,ai:turret.ai,shot:turret.shot},
  {hp:202,speed:6,damage:8,ai:{wanderRadius:14,aggroDuration:7.5},
   shot:{range:30,speed:30,radius:3,windup:.7,cool:1.8,color:'#c8ab52',trail:'#efdba4',kind:'cog'}});
 const oldCart=makeMonster('servo',0,0),oldTurret=makeMonster('cogger',0,0);
 oldCart.name='공정 로봇';oldTurret.name='톱니 사출기';
 assert.equal(monsterDisplayName(oldCart),'난폭한 카트');
 assert.equal(monsterDisplayName(oldTurret),'절삭 포탑');
 assert.equal(monsterTag('servo').short,'자기');
 assert.equal(monsterTag('cogger').short,'자기');
});

test('both machine creatures support four facing directions and four established pose states',()=>{
 for(const kind of ['servo','cogger']){
  const monster=makeMonster(kind,0,0);assert.equal(isNeutralPilot(monster),true);
  for(const direction of ['front','back','right','left'])for(const state of ['idle','move','attack','hit']){
   previewNeutralPose(monster,direction,state);
   const pose=neutralPose(monster);
   assert.equal(pose.direction,direction);
   assert.equal(pose.move,state==='move'?1:0);
   assert.equal(pose.hit,state==='hit'?1:0);
   assert.equal(Number.isFinite(pose.attackAge),state==='attack');
  }
 }
});

test('kart wheel travel follows actual distance and does not spin in place',()=>{
 const monster=makeMonster('servo',100,100);
 updateNeutralPose(monster,.1);
 assert.equal(neutralPose(monster).travel,0);
 monster.x=102;updateNeutralPose(monster,.1);
 assert.equal(neutralPose(monster).travel,2);
 updateNeutralPose(monster,.1);
 assert.equal(neutralPose(monster).travel,2);
});

test('kart bumper impact starts on the original melee damage frame',()=>{
 const{state,monster}=arena('servo',310,300);
 Object.assign(monster,{phase:'windup',timer:.7,windupFull:.7,aimX:-1,aimY:0,face:{x:-1,y:0},aggro:5});
 updateCombat(state,.69,()=>{});
 assert.equal(state.player.hp,100);
 assert.equal(Number.isFinite(neutralPose(monster).attackAge),false);
 updateCombat(state,.011,()=>{});
 assert.equal(state.player.hp,90);
 assert.equal(neutralPose(monster).attackAge,0);
});

test('turret metal chip begins on the original ranged shot frame with unchanged physics',()=>{
 const{state,monster}=arena('cogger',300,320);
 Object.assign(monster,{phase:'windup',timer:.7,windupFull:.7,aimX:1,aimY:0,face:{x:1,y:0},aggro:5});
 updateCombat(state,.69,()=>{});
 assert.equal(state.projectiles.length,0);
 updateCombat(state,.011,()=>{});
 assert.equal(neutralPose(monster).attackAge,0);
 assert.equal(state.projectiles.length,1);
 const shot=state.projectiles[0];
 assert.deepEqual({kind:shot.kind,visual:shot.visual,damage:shot.damage,radius:shot.radius,vx:shot.vx,vy:shot.vy},
  {kind:'cog',visual:'metalChip',damage:8,radius:3,vx:30,vy:0});
 updateProjectiles(state,.65,()=>{});
 assert.equal(state.player.hp,92);
});
