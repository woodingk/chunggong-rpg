// Revision 100 · 급식소 사진: 입구 위 독립 차양(비막이보다 조금 높고 이어지지 않음), 꿈키움홀과 사이 넓히기, 동쪽 벽 2층 작은 비막이.
import test from 'node:test';
import assert from 'node:assert/strict';
import {building,solid} from '../src/world.js';
import {CAMPUS_PROPS} from '../src/campus-props.js';
import {createState} from '../src/state.js';
import {nearest} from '../src/interactions.js';

const prop=id=>CAMPUS_PROPS.find(o=>o.id===id);
const overlap=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.d&&b.y<a.y+a.d;

test('1 · 꿈키움홀과 사이는 17칸: 외부 계단 5칸 + 걸어 다니는 통로',()=>{
 const caf=building('cafeteria'),hall=building('dreamhall'),st=prop('cafe-stair');
 assert.deepEqual([caf.w,caf.d,caf.h],[100,53,22],'크기 그대로');
 assert.equal(hall.x-(caf.x+caf.w),17);
 assert.equal(st.x,caf.x+caf.w);const lane=hall.x-(st.x+st.w);assert.ok(lane>=10,`통로 ${lane}칸`);
 const mid=(st.x+st.w+hall.x)/2;
 for(let y=st.y;y<=st.y+st.d;y+=1)assert.equal(solid({x:mid,y}),false,`사이 통로 (${mid},${y})`);
});

test('2 · 노란 비막이는 계단 발치 앞까지, 끝에서 한 발짝 더 가 북쪽으로 돌면 입구',()=>{
 const caf=building('cafeteria'),door=caf.door,west=prop('walk-west'),st=prop('cafe-stair');
 assert.equal(west.x+west.w,355,'동쪽 끝(파란 줄 접합)은 그대로');
 assert.ok(west.x>=st.x&&west.x<=st.x+st.w,'서쪽 끝은 계단 발치 앞');
 assert.ok(west.y>=st.y+st.d,'계단을 뚫지 않는다');
 assert.equal(west.x-door.x,10,'한 발짝');
 const s=createState('machine');s.scene='campus';Object.assign(s.player,{x:door.x,y:west.y+west.d/2});
 assert.equal(nearest(s)?.id,door.id);
});

test('3 · 입구 위 독립 차양: 정면 벽에 붙고, 입구 ~ 계단 발치 앞, 비막이보다 조금 높고 따로 선다',()=>{
 const caf=building('cafeteria'),door=caf.door,a=prop('cafe-awning'),west=prop('walk-west');
 assert.ok(a,'차양이 있다');assert.equal(a.solid,false,'아래로 지나다닌다');
 assert.equal(a.y,caf.y+caf.d,'정면 벽에 붙는다');
 assert.ok(a.x<=door.x-door.width/2&&a.x+a.w>=caf.x+caf.w+5,'입구 위에서 동쪽 모서리 너머 계단 발치 앞까지');
 assert.ok(a.h>west.h&&a.h-west.h<=3,`비막이(${west.h})보다 조금 높다(${a.h})`);
 assert.ok(!overlap(a,west),'비막이와 이어지지 않는다');
 assert.equal(solid(door),false,'입구가 막히지 않는다');
});
