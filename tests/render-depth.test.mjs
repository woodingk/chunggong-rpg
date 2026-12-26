import test from 'node:test';
import assert from 'node:assert/strict';
import {BUILDINGS,solid,insidePolygon} from '../src/world.js';
import {CAMPUS_PROPS} from '../src/campus-props.js';

import {blockerBoxes,actorDepth as depthOf,sideOf} from '../src/depth.js';

// 렌더러가 실제로 쓰는 함수를 그대로 불러 검사한다.
const blockers=blockerBoxes([...BUILDINGS,...CAMPUS_PROPS.filter(o=>o.solid&&o.h>3.5)]);
const actorDepth=(x,y)=>depthOf(x,y,blockers);
const box=id=>blockers.find(b=>b.id===id);

test('a person standing in front of a building is drawn over it, not under it',()=>{
 for(const id of ['main','gym','machine','electric','civil','architecture','cafeteria']){
  const b=box(id);
  // +x 로 벗어난 자리(운동장 쪽)와 +y 로 벗어난 자리(정면) 모두 앞이다
  for(const p of [{x:b.x1+6,y:b.y+10},{x:b.x1+6,y:(b.y+b.y1)/2},{x:b.x+10,y:b.y1+6},{x:b.x1+6,y:b.y1+6}]){
   assert.ok(actorDepth(p.x,p.y)>b.depth,
    `${id} 앞 (${p.x},${p.y}) 에 선 사람이 건물보다 뒤로 밀렸다`);
  }
 }
});

test('a person behind a building still hides behind it',()=>{
 for(const id of ['main','gym','machine','electric']){
  const b=box(id);
  for(const p of [{x:b.x-8,y:b.y+10},{x:b.x+10,y:b.y-8},{x:b.x-8,y:b.y-8}]){
   assert.ok(actorDepth(p.x,p.y)<b.depth,
    `${id} 뒤 (${p.x},${p.y}) 에 선 사람이 건물 위로 올라왔다`);
  }
 }
});

test('the whole field side of the main building no longer swallows people',()=>{
 const main=box('main');
 // 예전에는 x+y 만 비교해 본관 동쪽(운동장 쪽) 전체가 건물 뒤로 들어갔다
 let fixed=0,total=0;
 for(let x=main.x1+4;x<=main.x1+60;x+=4)for(let y=main.y;y<=main.y1;y+=8){
  if(solid({x,y},'campus',1.6)||!insidePolygon({x,y}))continue;
  total++;
  if(x+y<main.depth&&actorDepth(x,y)>main.depth)fixed++;
 }
 assert.ok(total>40,`검사한 지점 ${total}곳`);
 assert.ok(fixed>0,'예전 규칙으로 가려지던 자리가 있었다');
 // 이제는 그 지점 전부가 본관보다 앞에 그려진다
 for(let x=main.x1+4;x<=main.x1+60;x+=4)for(let y=main.y;y<=main.y1;y+=8){
  if(solid({x,y},'campus',1.6)||!insidePolygon({x,y}))continue;
  assert.ok(actorDepth(x,y)>main.depth,`본관 동쪽 (${x},${y})`);
 }
});

test('tall solid props also stop hiding people who stand in front of them',()=>{
 for(const id of ['guard-post','store-house','band-club']){
  const b=box(id);
  if(!b)continue;
  assert.ok(actorDepth(b.x1+4,b.y+3)>b.depth,`${id} 옆에 선 사람`);
  assert.ok(actorDepth(b.x+3,b.y1+4)>b.depth,`${id} 앞에 선 사람`);
 }
});

test('behind stays behind unless a deeper box in front also claims the spot',()=>{
 // 앞뒤 관계는 상자끼리 깊이 순서가 맞을 때만 보장된다.
 // 더 깊은 상자 앞에 동시에 서 있는 자리는 그 상자를 가리지 않는 쪽을 택한다.
 for(const b of blockers){
  for(const p of [{x:b.x-5,y:b.y+3},{x:b.x+3,y:b.y-5}]){
   const claimed=blockers.some(o=>o!==b&&sideOf(p.x,p.y,o)===1&&o.depth>=b.depth);
   if(claimed)continue;                       // 더 깊은 상자가 앞을 차지한 자리는 건너뛴다
   assert.ok(actorDepth(p.x,p.y)<b.depth,`${b.id} 뒤 (${p.x},${p.y})`);
  }
 }
});

test('the depth nudge never reorders two actors that are plainly apart',()=>{
 // 같은 건물 앞에 선 두 사람은 원래 순서를 지킨다
 const main=box('main');
 const a={x:main.x1+8,y:200},c={x:main.x1+8,y:300};
 assert.ok(actorDepth(c.x,c.y)>=actorDepth(a.x,a.y),'뒤쪽 사람이 앞쪽 사람보다 먼저 그려진다');
 // 어떤 상자와도 화면에서 겹치지 않는 자리는 깊이를 손대지 않는다
 const clear={x:700,y:90};
 assert.ok(blockers.every(b=>sideOf(clear.x,clear.y,b)!==1),'앞에 낀 상자가 없는 자리');
 assert.equal(actorDepth(clear.x,clear.y),clear.x+clear.y);
});
