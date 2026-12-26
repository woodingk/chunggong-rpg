// Revision 99 · 급식소 입구 · 계단 · 비막이 구조(사용자 스크린샷): 정면 입구 비막이 · 가운데 입구 제거, 계단은 우측면,
// 입구는 정면 동쪽 끝(예전 계단 흰 기둥 자리) — 노란 보행축 끝에서 한 발짝 더 가 오른쪽(북쪽)으로 돌면 입구.
// 동아리실 앞 파란 비막이 토막이 동아리실 뒤로 밀려 그려지던 깊이 문제.
import test from 'node:test';
import assert from 'node:assert/strict';
import {BUILDINGS,building,solid,furniture,enterBuilding,leaveBuilding,insidePolygon,GATE} from '../src/world.js';
import {CAMPUS_PROPS} from '../src/campus-props.js';
import {NEUTRAL_SPAWNS} from '../src/simulation.js';
import {blockerBoxes,actorDepth} from '../src/depth.js';
import {createState} from '../src/state.js';
import {nearest,interact} from '../src/interactions.js';
import {findPath} from '../src/npc.js';
import {SaveService,LocalSaveRepository} from '../src/save.js';

const prop=id=>CAMPUS_PROPS.find(o=>o.id===id);
const overlap=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.d&&b.y<a.y+a.d;

test('1 · 급식소는 크기 · 모양 그대로 평행이동만 했다',()=>{
 const caf=building('cafeteria');
 assert.deepEqual([caf.w,caf.d,caf.h],[100,53,22],'크기 그대로');
 assert.deepEqual([caf.x-39,caf.y-195],[-1,-21],'Revision 98 자리에서 (+9, −21), Revision 100 에서 서쪽 10칸 더(꿈키움홀 사이 넓히기)');
 for(const b of BUILDINGS.filter(b=>b.id!=='cafeteria'))assert.ok(!overlap(caf,b),'급식소 × '+b.id);
 for(const [x,y] of [[caf.x,caf.y],[caf.x+caf.w,caf.y],[caf.x,caf.y+caf.d],[caf.x+caf.w,caf.y+caf.d]]){
  assert.ok(insidePolygon({x,y}),`모서리 (${x},${y}) 가 담장 안`);assert.ok(insidePolygon({x,y:y-8}),`모서리 (${x},${y}) 북쪽에 담장까지 여유`);}
});

test('2 · 정면의 짧은 비막이와 가운데 입구는 없고, 입구는 정면 동쪽 끝 하나',()=>{
 const caf=building('cafeteria');
 assert.equal(prop('cafe-entrance-canopy'),undefined,'정면 짧은 비막이 제거');
 assert.equal(caf.doors.length,1);const door=caf.door;
 assert.equal(door.side,'front');assert.equal(door.y,caf.y+caf.d+5,'남쪽 벽');
 assert.ok(door.x>caf.x+caf.w-12&&door.x<caf.x+caf.w,'동쪽 끝(예전 계단 흰 기둥 자리)');
 for(const o of CAMPUS_PROPS.filter(o=>o.type==='canopy'))assert.ok(!(overlap(o,{x:caf.x,y:caf.y+caf.d,w:caf.w,d:8})&&o.d<25&&o.w<25),o.id+' · 급식소 정면의 짧은 비막이가 남지 않는다');
});

test('3 · 노란 보행축 끝까지 → 한 발짝 더 → 오른쪽(북쪽)으로 돌면 급식소 입구',()=>{
 const caf=building('cafeteria'),door=caf.door,west=prop('walk-west'),cy=west.y+west.d/2;
 assert.ok(caf.y+caf.d<=west.y,'급식소 남쪽 벽이 노란 비막이 북쪽 가장자리보다 북쪽');
 assert.ok(caf.x+caf.w<=west.x,'노란 비막이는 급식소를 뚫지 않는다');
 const step=west.x-door.x;assert.ok(step>=4&&step<=12,`비막이 끝에서 입구까지 한 발짝(${step}칸)`);
 // 비막이 아래를 서쪽 끝까지 걷고, 한 발짝 더, 북쪽으로
 for(let x=west.x+40;x>=door.x;x-=1)assert.equal(solid({x,y:cy}),false,`노란 비막이 아래 · 끝 너머 (${x})`);
 for(let y=cy;y>=door.y;y-=1)assert.equal(solid({x:door.x,y}),false,`북쪽으로 돌아 입구까지 (${y})`);
 const s=createState('machine');s.scene='campus';Object.assign(s.player,{x:door.x,y:cy});
 assert.equal(nearest(s)?.id,door.id,'오른쪽으로 돌면 바로 입구가 잡힌다');
 assert.ok(findPath({...GATE},door).length>0,'교문에서 걸어서 간다');
});

test('4 · 들어가면 실내 동쪽 끝 출구 앞에 서고, 같은 문으로 나온다',()=>{
 const caf=building('cafeteria'),door=caf.door,s=createState('machine');
 s.scene='campus';enterBuilding(s,'cafeteria',door.id);
 assert.equal(s.scene,'cafeteria');assert.equal(solid(s.player,'cafeteria'),false);
 const exit=furniture('cafeteria').find(o=>o.type==='exit');assert.ok(exit.x>70,'실내 출구도 동쪽 끝');
 Object.assign(s.player,{x:exit.x+exit.w/2,y:exit.y-2});
 const t=nearest(s);assert.equal(t.doorId,door.id);
 interact(s,t,{transition:(id,d)=>leaveBuilding(s,d),ui:{}});
 assert.deepEqual({scene:s.scene,x:s.player.x,y:s.player.y},{scene:'campus',x:door.x,y:door.y});
});

test('5 · 외부 계단은 우측면(동쪽 벽): 남쪽 끝 입구 옆에서 북쪽으로 오르는 막힌 구조물',()=>{
 const caf=building('cafeteria'),st=prop('cafe-stair'),hall=building('dreamhall');
 assert.equal(st.axis,'y');assert.equal(st.solid,true);
 assert.equal(st.x,caf.x+caf.w,'동쪽 벽에 붙는다');
 assert.equal(st.y+st.d,caf.y+caf.d,'계단 발치는 남쪽 끝(입구 옆)');assert.ok(st.y>=caf.y,'북쪽 끝 안');
 assert.ok(!overlap(st,hall),'꿈키움홀과 겹치지 않는다');
 assert.equal(solid({x:caf.door.x,y:caf.door.y}),false,'계단이 입구를 막지 않는다');
});

test('6 · 급식소 주변 몬스터 자리는 건물을 따라가고 막히지 않는다',()=>{
 const caf=building('cafeteria'),near=p=>Math.hypot(Math.max(caf.x-p.x,0,p.x-(caf.x+caf.w)),Math.max(caf.y-p.y,0,p.y-(caf.y+caf.d)));
 const pts=NEUTRAL_SPAWNS.filter(p=>p.zone==='cafeteria');assert.equal(pts.length,7);
 for(const p of pts){assert.equal(solid(p,'campus',3),false,`(${p.x},${p.y})`);assert.ok(insidePolygon(p));assert.ok(near(p)<=30,`(${p.x},${p.y}) 급식소 구역`);}
});

test('7 · 동아리실 · 배전함 옆 파란 비막이 토막은 소품 뒤로 밀리지 않는다(깊이 정렬)',()=>{
 const blockers=blockerBoxes([...BUILDINGS,...CAMPUS_PROPS.filter(o=>o.solid&&o.h>3.5)]);
 const walk=prop('walk-career-south'),step=walk.chunk||22;
 for(const id of ['club-house','electrical-enclosure']){
  const o=prop(id),depth=o.x+o.w+o.y+o.d;
  assert.ok(o.x+o.w<=walk.x,id+' 는 비막이 서쪽(뒤)');
  assert.ok(walk.x-(o.x+o.w)>=8,id+' 와 비막이 사이 8칸 이상 — 비막이가 벽 아래를 덮어 겹쳐 보이지 않는다(Revision 101)');
  for(let t=0;t<walk.d;t+=step){
   const y0=walk.y+t,y1=Math.min(walk.y+walk.d,y0+step);
   if(y1<=o.y||y0>=o.y+o.d)continue;
   assert.ok(actorDepth(walk.x+walk.w,y1,blockers)>depth,`${id} 옆 토막 y ${y0}~${y1} 이 ${id} 뒤에 그려진다`);
  }
 }
});

test('8 · 예전 저장 파일: 새 급식소 자리 안에 서 있던 위치는 가까운 바깥으로',()=>{
 const entries=new Map(),saves=new SaveService(new LocalSaveRepository({getItem:k=>entries.get(k)||null,setItem:(k,v)=>entries.set(k,v)}));
 const old=createState('machine');old.scene='campus';Object.assign(old.player,{x:140,y:180});
 assert.equal(solid(old.player),true);
 entries.set('chungju-school-week:v1:0',JSON.stringify({savedAt:'old',mainLayout:97,state:old}));
 const a=saves.load(0);assert.equal(solid(a.player),false);assert.ok(Math.hypot(a.player.x-140,a.player.y-180)<40);
});
