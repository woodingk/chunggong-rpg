import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {initSimulation} from '../src/simulation.js';
import {MONSTER_TYPES,makeMonster,monsterDisplayName,updateCombat,updateProjectiles} from '../src/combat.js';
import {isNeutralPilot,neutralPose,previewNeutralPose} from '../src/neutral-pose.js';

test('civil drone retains its ranged combat values and fires one tornado visual on the original hit frame',()=>{
 const t=MONSTER_TYPES.drone;
 assert.equal(t.name,'잠자리 드론');
 assert.deepEqual({hp:t.hp,speed:t.speed,damage:t.damage,ai:t.ai,shot:t.shot},{
  hp:179,speed:13,damage:6,ai:{wanderRadius:36,aggroDuration:5.5},
  shot:{range:30,speed:46,radius:2.2,windup:.6,cool:1.7,color:'#4fb3a2',trail:'#bdf0e4',kind:'beam'}
 });
 const state=createState('civil');initSimulation(state);state.scene='campus';
 Object.assign(state.player,{x:420,y:300,hp:100,maxHp:100,invulnerable:0});
 const m=makeMonster('drone',400,300);state.monsters=[m];
 state.npcs=[];state.balls=[];state.drops=[];state.effects=[];state.projectiles=[];
 Object.assign(m,{phase:'windup',timer:.6,windupFull:.6,aimX:1,aimY:0,face:{x:1,y:0},aggro:5});
 assert.equal(isNeutralPilot(m),true);
 updateCombat(state,.59,()=>{});
 assert.equal(state.projectiles.length,0);
 updateCombat(state,.011,()=>{});
 assert.equal(state.projectiles.length,1);
 assert.equal(neutralPose(m).attackAge,0);
 const shot=state.projectiles[0];
 assert.deepEqual({kind:shot.kind,visual:shot.visual,damage:shot.damage,radius:shot.radius,vx:shot.vx,vy:shot.vy,x:shot.x,y:shot.y},
  {kind:'beam',visual:'tornado',damage:6,radius:2.2,vx:46,vy:0,x:403.2,y:300});
 updateProjectiles(state,.37,()=>{});
 assert.equal(state.player.hp,94);
 assert.equal(state.projectiles.length,0);
});

test('saved civil monster ids retain new display names across labels and damage sources',()=>{
 const mud=makeMonster('mud',0,0),drone=makeMonster('drone',0,0);
 mud.name='진흙 덩이';drone.name='측량 드론';
 assert.equal(mud.kind,'mud');assert.equal(drone.kind,'drone');
 assert.equal(monsterDisplayName(mud),'측점 파수기');
 assert.equal(monsterDisplayName(drone),'잠자리 드론');
 assert.equal(monsterDisplayName({kind:'brush',name:'붓 도깨비'}),'붓 도깨비');
});

test('dragonfly drone exposes four directions and four pose states through the existing pilot',()=>{
 const m=makeMonster('drone',0,0);
 for(const direction of ['front','back','right','left'])for(const state of ['idle','move','attack','hit']){
  previewNeutralPose(m,direction,state);
  const pose=neutralPose(m);
  assert.equal(pose.direction,direction);
  assert.equal(pose.move,state==='move'?1:0);
  assert.equal(pose.hit,state==='hit'?1:0);
  assert.equal(Number.isFinite(pose.attackAge),state==='attack');
 }
});
