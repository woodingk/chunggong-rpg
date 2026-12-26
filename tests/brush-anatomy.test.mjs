import test from 'node:test';
import assert from 'node:assert/strict';
import {brushRigPose} from '../src/brush-art.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

test('idle arms have plausible shoulder elbow and hand joints with a held brush',()=>{
 const pose=brushRigPose({direction:'front'});
 for(const arm of [pose.free,pose.holding]){
  assert.ok(arm.elbow.y>arm.shoulder.y);
  assert.ok(distance(arm.shoulder,arm.elbow)>2);
  assert.ok(distance(arm.elbow,arm.hand)>1.5);
  assert.ok(distance(arm.elbow,arm.hand)<distance(arm.shoulder,arm.elbow)*1.5);
 }
 assert.ok(pose.free.hand.y>pose.free.elbow.y);
 assert.ok(pose.holding.hand.y<pose.holding.elbow.y);
 assert.deepEqual(pose.brush.grip,pose.holding.hand);
 assert.ok(pose.brush.base.y<0);
});

test('the entire brush moves with the grip and crosses the body without a release snap',()=>{
 const idle=brushRigPose({direction:'front'});
 const load=brushRigPose({direction:'front',windup:.6});
 const preRelease=brushRigPose({direction:'front',windup:1});
 const release=brushRigPose({direction:'front',attackAge:0});
 const follow=brushRigPose({direction:'front',attackAge:.12});
 const recovered=brushRigPose({direction:'front',attackAge:.55});
 assert.ok(distance(idle.brush.base,load.brush.base)>1);
 assert.ok(distance(load.brush.base,release.brush.base)>1);
 assert.ok(distance(preRelease.brush.base,release.brush.base)<.5);
 assert.ok(distance(release.brush.tip,follow.brush.tip)>2);
 assert.ok(distance(recovered.brush.grip,idle.brush.grip)<.5);
 assert.ok(distance(recovered.brush.base,idle.brush.base)<.5);
 for(const pose of [idle,load,preRelease,release,follow,recovered])assert.ok(pose.brush.base.y<0);
});

test('four directional rigs keep normal arm joints and left uses side pose mirror',()=>{
 for(const direction of ['front','back','right','left']){
  const pose=brushRigPose({direction,move:1,time:.4});
  assert.equal(pose.side,direction==='right'||direction==='left');
  assert.equal(pose.mirror,direction==='left'?-1:1);
  assert.ok(pose.holding.elbow.y>pose.holding.shoulder.y);
  assert.ok(pose.brush.base.y<0);
 }
});

test('the free hand joins the brush for a two-handed windup and returns to rest',()=>{
 const idle=brushRigPose({direction:'front'});
 const windup=brushRigPose({direction:'front',windup:.6});
 const release=brushRigPose({direction:'front',attackAge:0});
 const recovered=brushRigPose({direction:'front',attackAge:.55});
 assert.ok(distance(windup.free.hand,windup.brush.grip)<3);
 assert.ok(distance(release.free.hand,release.brush.grip)<3);
 for(const pose of [windup,release]){
  const shaftGrip={x:pose.brush.grip.x-Math.sin(pose.brush.angle)*2,
   y:pose.brush.grip.y+Math.cos(pose.brush.angle)*2};
  assert.ok(distance(pose.free.hand,shaftGrip)<.3);
 }
 assert.ok(distance(idle.free.hand,windup.free.hand)>3);
 assert.ok(distance(idle.free.hand,recovered.free.hand)<.5);
 for(const pose of [windup,release]){
  assert.ok(pose.free.elbow.y>pose.free.shoulder.y);
  assert.ok(distance(pose.free.elbow,pose.free.hand)>1.5);
 }
});
