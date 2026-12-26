import test from 'node:test';
import assert from 'node:assert/strict';
import {advancePlayerGait,playerGaitFrame,playerAttackFrame,facingBucket,WALK_CYCLE_DISTANCE} from '../src/player-sprite.js';

test('direction buckets map opposite views consistently',()=>{
 assert.equal(facingBucket({x:1,y:1}),'front');
 assert.equal(facingBucket({x:-1,y:-1}),'back');
 assert.equal(facingBucket({x:1,y:-1}),'right');
 assert.equal(facingBucket({x:-1,y:1}),'left');
});

test('walk phase follows travelled distance and retains phase across turns',()=>{
 const player={};
 assert.equal(playerGaitFrame(player),0);
 advancePlayerGait(player,WALK_CYCLE_DISTANCE/8);
 assert.equal(playerGaitFrame(player),1);
 player.facing={x:-1,y:-1};
 assert.equal(playerGaitFrame(player),1);
 advancePlayerGait(player,0);
 assert.equal(playerGaitFrame(player),1);
 advancePlayerGait(player,999);
 assert.equal(playerGaitFrame(player),1);
 advancePlayerGait(player,WALK_CYCLE_DISTANCE/8);
 assert.equal(playerGaitFrame(player),2);
});

test('attack shows the contact frame when combat resolves the hit',()=>{
 assert.equal(playerAttackFrame(0),0);
 assert.equal(playerAttackFrame(.2),1);
 assert.equal(playerAttackFrame(.6),4);
 assert.equal(playerAttackFrame(1),7);
});
