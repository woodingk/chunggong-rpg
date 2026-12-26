// Revision 95 · 본관 공동현관 위치 · 크기, 비막이 두 곳 위치(사용자 스크린샷 형광펜 기준) 회귀 검사.
import test from 'node:test';
import assert from 'node:assert/strict';
import {BUILDINGS,building,solid} from '../src/world.js';
import {CAMPUS_PROPS} from '../src/campus-props.js';
import {MAIN_PORCH} from '../src/facade-art.js';
import {TREES} from '../src/terrain.js';

const prop=id=>CAMPUS_PROPS.find(o=>o.id===id);
const canopies=CAMPUS_PROPS.filter(o=>o.type==='canopy');
const overlap=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.d&&b.y<a.y+a.d;

test('1 · 공동현관: 남쪽 끝이 왼쪽 구간 끝선(walk-main 남쪽 끝)에 맞고, 문 · 이름표 · 동선이 같이 옮겨 간다',()=>{
 const main=building('main'),door=main.doors.find(d=>d.id==='main:right'),walk=prop('walk-main');
 assert.equal(door.y,MAIN_PORCH.y);assert.equal(door.width,MAIN_PORCH.width);
 assert.ok(door.width>14,'예전(14)보다 넓다');
 const canopySouth=door.y+door.width/2+3.6;                     // building-art.js mainPorch 캐노피 슬래브 남쪽 끝
 assert.ok(Math.abs(canopySouth-(walk.y+walk.d))<=1,`캐노피 남쪽 끝 ${canopySouth} ≈ walk-main 남쪽 끝 ${walk.y+walk.d}`);
 assert.ok(door.y-door.width/2-7.5>main.y&&canopySouth<main.y+main.d,'현관과 국기 게양대가 본관 벽 안쪽 범위');
 assert.equal(door.x,main.x+main.w+5);assert.equal(door.side,'right');
 assert.equal(door.label,'중앙현관 우측 입구');
 assert.equal(solid(door),false,'문 앞은 걸을 수 있다');
 for(let y=door.y-door.width/2;y<=door.y+door.width/2;y+=2)assert.equal(solid({x:door.x,y}),false,`현관 앞 ${y}`);
 for(const other of main.doors.filter(d=>d!==door))assert.notEqual(other.y,298.5,'다른 문은 그대로');
});

test('2 · 취업지원부↔토목시스템과 주차 비막이: 취업지원부 쪽으로 붙어 주차된 차를 덮는다',()=>{
 const roof=prop('walk-career'),cars=CAMPUS_PROPS.filter(o=>o.type==='car');
 assert.equal(cars.length,6);
 assert.ok(roof.x<366,'예전 x 366 보다 취업지원부 쪽');
 assert.ok(roof.x>building('career').x+building('career').w,'취업지원부 벽은 뚫지 않는다');
 for(const c of cars){
  const covered=Math.min(c.x+c.w,roof.x+roof.w)-Math.max(c.x,roof.x);
  assert.ok(covered>=c.w*.7,`${c.id} 길이의 ${Math.round(covered/c.w*100)}% 를 덮는다`);
  assert.ok(c.y>=roof.y&&c.y+c.d<=roof.y+roof.d,`${c.id} 가 비막이 길이 안`);
 }
 // 기둥은 차 코끝 쪽 한 줄 · 차 사이 틈에만 선다
 assert.equal(roof.pillarSide,'far');
 const px=roof.x+roof.w-.7;
 for(const c of cars)assert.ok(px>=c.x+c.w,'기둥 줄은 차 코끝 바깥');
 for(let y=roof.y;y<roof.y+roof.d;y+=roof.chunk){
  const py=y+1;   // 토막마다 v=1 에 기둥
  for(const c of cars)assert.ok(py+.8<=c.y||py>=c.y+c.d,`기둥 y ${py} 가 ${c.id} 와 겹치지 않는다`);
  // 깊이 정렬 토막 경계는 차와 차 사이 틈에 있어야 지붕 · 차 앞뒤가 뒤바뀌지 않는다
  for(const c of cars)assert.ok(!(y>c.y&&y<c.y+c.d),`토막 경계 ${y} 가 ${c.id} 를 자르지 않는다`);
 }
 assert.equal(roof.floor,false,'바닥 벽돌을 깔지 않아 주차 구획이 보인다');
 assert.equal(solid({x:388,y:200}),false,'토목시스템과 좌측 출입구 쪽 길은 그대로');
});

test('3 · 전기전자과↔취업지원부 비막이: 취업지원부 남쪽 벽에 붙고, 갈래는 한 점이 아니라 파란 직선의 서로 다른 자리에서 만난다',()=>{
 // Revision 98 · 북쪽 주차 비막이와 남쪽 통로는 x 355 의 한 줄 직선(파랑)이 되었다. walk-west(노랑)는 그 서쪽 면에, 토목 곡선 비막이(빨강)는 동쪽 면에 따로 붙는다.
 const west=prop('walk-west'),north=prop('walk-career'),south=prop('walk-career-south'),civil=prop('walk-civil'),career=building('career');
 assert.ok(west.y<258,'예전 y 258 보다 취업지원부 쪽');
 assert.ok(west.y-(career.y+career.d)<=5,`취업지원부 남쪽 벽과 ${west.y-(career.y+career.d)}칸`);
 assert.equal(west.pillarSide,'far','벽 쪽(북쪽)에는 기둥이 없어 현관을 가리지 않는다');
 assert.equal(north.x,south.x);assert.equal(north.w,south.w);assert.equal(north.y+north.d,south.y,'파란 비막이는 꺾이지 않는 한 줄');
 assert.equal(west.x+west.w,north.x,'walk-west 는 파란 줄 서쪽 면에서 끝난다(동쪽으로 튀어나오지 않는다)');
 assert.ok(west.y>north.y&&west.y+west.d<south.y+south.d,'walk-west 접합점은 파란 줄 중간');
 assert.ok(civil.y>west.y+west.d||civil.y+civil.d<west.y,'토목 갈래 접합점은 walk-west 접합점과 다른 높이');
 assert.equal(prop('walk-hall'),undefined,'꿈키움홀 갈래는 walk-west 에 묻혀 없앴다');
 assert.ok(west.y>=building('dreamhall').y+building('dreamhall').d,'꿈키움홀 앞면을 뚫지 않는다');
});

test('4 · 비막이는 어느 건물도 뚫지 않고 나무 밑동도 지붕 아래 묻히지 않는다',()=>{
 for(const c of canopies)for(const b of BUILDINGS)assert.ok(!overlap(c,b),`${c.id} 가 ${b.id} 를 뚫지 않는다`);
 for(const id of ['walk-west','walk-career','walk-career-south','walk-jang'])
  for(const t of TREES){const c=prop(id);assert.ok(!(t.x>c.x&&t.x<c.x+c.w&&t.y>c.y&&t.y<c.y+c.d),`나무 (${t.x},${t.y}) 가 ${id} 아래`);}
 for(const c of canopies)assert.equal(c.solid,false,'비막이는 걸어서 지나간다');
});
