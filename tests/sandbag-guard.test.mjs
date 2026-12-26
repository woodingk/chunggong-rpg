import assert from 'node:assert/strict';
import test from 'node:test';
import {sandbagArmPose} from '../src/sandbag-art.js';

test('every boxer view keeps a bent guard with fists by the face',()=>{
 for(const direction of ['front','back','right','left']){
  const arms=sandbagArmPose(direction);
  assert.equal(arms.length,2);
  for(const arm of arms){
   assert.ok(arm.elbow.y>arm.shoulder.y+1.4,`${direction}: elbow drops below shoulder`);
   assert.ok(arm.elbow.y<arm.shoulder.y+4.2,`${direction}: upper arm stays within torso height`);
   assert.ok(Math.abs(arm.elbow.x-arm.shoulder.x)<1,`${direction}: upper arm stays attached at the side`);
   assert.ok(arm.fist.y<arm.elbow.y-.7,`${direction}: forearm rises from elbow`);
   assert.ok(arm.elbow.y-arm.fist.y<3.2,`${direction}: forearm stays bent in guard`);
   assert.ok(Math.abs(arm.fist.x-arm.elbow.x)>1.4,`${direction}: glove turns inward from elbow`);
   assert.ok(Math.abs(arm.fist.x)<6,`${direction}: glove stays near face`);
   assert.ok(Math.hypot(arm.fist.x-arm.elbow.x,arm.fist.y-arm.elbow.y)<7);
  }
 }
});

test('side guard separates front and back hands without dropping either',()=>{
 const [far,near]=sandbagArmPose('right');
 assert.ok(far.alpha<near.alpha);
 assert.ok(far.fist.x<near.fist.x);
 assert.deepEqual(sandbagArmPose('left'),sandbagArmPose('right'));
});

test('hook extends the lead glove while the other hand guards the chin',()=>{
 const [guard,lead]=sandbagArmPose('front');
 const [guardAtImpact,leadAtImpact]=sandbagArmPose('front',{impact:1});
 const [guardAfter,leadAfter]=sandbagArmPose('front',{follow:1});
 assert.ok(leadAtImpact.fist.x>lead.fist.x+3);
 assert.ok(Math.abs(guardAtImpact.fist.x-guard.fist.x)<1);
 assert.ok(Math.abs(guardAtImpact.fist.y-guard.fist.y)<1);
 assert.ok(leadAfter.fist.x<leadAtImpact.fist.x);
});
