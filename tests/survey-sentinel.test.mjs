import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {initSimulation} from '../src/simulation.js';
import {MONSTER_TYPES,makeMonster,updateCombat} from '../src/combat.js';
import {isNeutralPilot,neutralPose} from '../src/neutral-pose.js';

test('survey sentinel stamp meets the unchanged mud melee hit frame',()=>{
 const t=MONSTER_TYPES.mud;
 assert.equal(isNeutralPilot({kind:'mud'}),true);
 assert.deepEqual({speed:t.speed,damage:t.damage,reach:t.reach,windup:t.windup,hp:t.hp},
  {speed:7,damage:10,reach:9,windup:.8,hp:246});
 const state=createState('civil');initSimulation(state);state.scene='campus';
 Object.assign(state.player,{x:628,y:250,hp:100,maxHp:100,invulnerable:0});
 const m=makeMonster('mud',620,250);state.monsters=[m];
 state.npcs=[];state.balls=[];state.drops=[];state.effects=[];state.projectiles=[];
 Object.assign(m,{phase:'windup',timer:.8,windupFull:.8,aimX:1,aimY:0,face:{x:1,y:0},aggro:5});
 updateCombat(state,.79,()=>{});
 assert.equal(state.player.hp,100);assert.equal(neutralPose(m).attackAge,Infinity);
 updateCombat(state,.011,()=>{});
 assert.equal(state.player.hp,90);assert.equal(neutralPose(m).attackAge,0);
});
