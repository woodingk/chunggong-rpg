import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {initSimulation} from '../src/simulation.js';
import {MONSTER_TYPES,makeMonster,updateCombat} from '../src/combat.js';
import {isNeutralPilot,neutralPose} from '../src/neutral-pose.js';

function encounter(kind,distance){
 const state=createState('architecture');initSimulation(state);state.scene='campus';
 Object.assign(state.player,{x:620+distance,y:250,hp:100,maxHp:100});
 const monster=makeMonster(kind,620,250);state.monsters=[monster];
 state.npcs=[];state.balls=[];state.drops=[];state.effects=[];state.projectiles=[];
 return{state,monster};
}

test('brush paint leaves on the existing ranged release frame',()=>{
 const t=MONSTER_TYPES.brush;
 assert.equal(isNeutralPilot({kind:'brush'}),true);
 assert.deepEqual({speed:t.speed,damage:t.damage,range:t.shot.range,shotSpeed:t.shot.speed,radius:t.shot.radius,windup:t.shot.windup,cool:t.shot.cool,kind:t.shot.kind},
  {speed:11,damage:7,range:30,shotSpeed:34,radius:2.6,windup:.75,cool:1.9,kind:'blob'});
 const {state,monster}=encounter('brush',20);
 Object.assign(monster,{phase:'windup',timer:.75,windupFull:.75,aimX:1,aimY:0,face:{x:1,y:0},aggro:5});
 updateCombat(state,.74,()=>{});
 assert.equal(state.projectiles.length,0);assert.equal(neutralPose(monster).attackAge,Infinity);
 updateCombat(state,.011,()=>{});
 assert.equal(state.projectiles.length,1);assert.equal(state.projectiles[0].kind,'blob');
 assert.equal(state.projectiles[0].visual,'brushPaint');
 assert.equal(state.effects.find(effect=>effect.kind==='muzzle')?.visual,'brushPaint');
 assert.equal(state.projectiles[0].x,623.2);assert.equal(neutralPose(monster).attackAge,0);
});

test('golem double slam lands on the existing melee damage frame',()=>{
 const t=MONSTER_TYPES.golem;
 assert.equal(isNeutralPilot({kind:'golem'}),true);
 assert.deepEqual({speed:t.speed,damage:t.damage,reach:t.reach,windup:t.windup},
  {speed:6,damage:11,reach:10,windup:.95});
 const {state,monster}=encounter('golem',8);
 Object.assign(monster,{phase:'windup',timer:.95,windupFull:.95,aimX:1,aimY:0,face:{x:1,y:0},aggro:5});
 updateCombat(state,.94,()=>{});
 assert.equal(state.player.hp,100);assert.equal(neutralPose(monster).attackAge,Infinity);
 updateCombat(state,.011,()=>{});
 assert.equal(state.player.hp,89);assert.equal(neutralPose(monster).attackAge,0);
});
