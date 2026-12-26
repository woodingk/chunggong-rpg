import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, building, GATE, solid, moveBody, enterBuilding, leaveBuilding, furniture, CORRIDOR_AXIS } from '../src/world.js';
import { MAIN_PORCH } from '../src/facade-art.js';
import { createState } from '../src/state.js';
import { findPath } from '../src/npc.js';
import { nearest, interact } from '../src/interactions.js';
import { SaveService, LocalSaveRepository } from '../src/save.js';

test('revised campus aligns department fronts and inserts dreamhall between cafeteria and jangseong', () => {
  const machine=building('machine'),electric=building('electric'),hall=building('dreamhall');
  assert.ok(electric.d>machine.d);
  assert.equal(machine.y+machine.d,electric.y+electric.d);
  assert.ok(hall.x>building('cafeteria').x+building('cafeteria').w);
  assert.ok(hall.x+hall.w<building('jangseong').x);
  assert.equal(furniture('dreamhall').find(o=>o.id==='hall').type,'hall');
});

test('corrected department identities occupy the user-selected footprints',()=>{
  const machine=building('machine'),electric=building('electric');
  assert.equal(machine.name,'자동화기계과');
  assert.equal(electric.name,'전기전자과');
  // 2026-09 · 비막이길 축 위에 우측 현관을 놓기 위해 북쪽으로 40칸 늘렸다(남쪽 끝 546 은 그대로).
  assert.deepEqual([machine.x,machine.y,machine.w,machine.d],[191,301,48,245]);
  assert.deepEqual([electric.x,electric.y,electric.w,electric.d],[275,269,41,277]);
  // 2026-09 · 두 건물 모두 실제로 정면 출입구가 없어 뺐다 — 기본 출입구는 우측 현관이 된다.
  assert.equal(machine.door.id,'machine:right');
  assert.equal(electric.door.id,'electric:right');
  // 비막이길이 지나는 세 문은 한 직선축(CORRIDOR_AXIS) 위에 있어야 한다.
  for(const door of ['machine:right','electric:left','electric:right'].map(id=>[...machine.doors,...electric.doors].find(d=>d.id===id)))
    assert.equal(door.y,CORRIDOR_AXIS,`${door.id} 가 직선축에서 벗어났다`);
});

test('player walks through the entire main and architecture corridor in both directions', () => {
  const body={x:467,y:378};
  for(let i=0;i<540;i++)moveBody(body,0,.25);
  assert.equal(body.y,513);
  for(let i=0;i<540;i++)moveBody(body,0,-.25);
  assert.equal(body.y,378);
});

test('door sides and main entrance sizes match front-facing directions', () => {
  // 2026-09 · 자동화기계과·전기전자과 모두 실제로 정면(남쪽) 출입구가 없다.
  // Revision 97 · 자동화기계과 좌측 출입구는 없앴다(사용자 결정). 후면 = 카페 '북부권 미래직업체험관' 현관.
  // Revision 104 · 후면 출입구(machine:back)는 다시 북쪽 벽(사용자 표시). 동쪽 증축부 유리 접이문은 카페 테라스 문.
  assert.deepEqual(building('machine').doors.map(d=>d.side).sort(),['back','back','right','right']);   // Revision 105 · 계단실 출입구(북쪽 벽 동쪽 끝)
  assert.deepEqual(building('electric').doors.map(d=>d.side).sort(),['back','left','left','right']);
  assert.deepEqual(building('architecture').doors.map(d=>d.side).sort(),['back','right']);
  const main=building('main'),right=main.doors.find(d=>d.side==='right'),left=main.doors.find(d=>d.side==='left');
  // Revision 95 · 공동현관(main:right)은 본관 가운데(y 298.5)에서 왼쪽 구간 끝선 쪽(MAIN_PORCH)으로 옮겼다.
  assert.equal(right.y,MAIN_PORCH.y);assert.equal(right.width,MAIN_PORCH.width);
  assert.equal(left.y,main.y+main.d*.22);   // 동편현관 좌·우 입구는 같은 높이
  assert.ok(right.width>=14);assert.ok(main.door.width>=14);
  assert.equal(building('gym').door.side,'left');
 // Revision 98 · 102 · 서쪽(정면) 출입문 셋: 좌측 중앙 · 좌측 상단 · 좌측 하단(사진 · 1층 안내도). 토목과 앞(동쪽)은 여전히 야외무대.
 assert.deepEqual(building('civil').doors.map(d=>d.id),['civil:left','civil:left-north','civil:left-south']);
  assert.ok(building('gym').door.x<building('gym').x);
});

for(const b of BUILDINGS)for(const door of b.doors)test(`${door.id} is reachable on foot and returns through the same entrance after saving`,()=>{
  const body={...GATE},route=findPath(body,door);
  assert.ok(route.length>0);
  for(const waypoint of [...route,door]){
    assert.equal(solid(waypoint),false);
    for(let i=0;i<2000&&Math.hypot(waypoint.x-body.x,waypoint.y-body.y)>.01;i++){
      const dx=waypoint.x-body.x,dy=waypoint.y-body.y,d=Math.hypot(dx,dy),step=Math.min(.25,d);
      moveBody(body,dx/d*step,dy/d*step);
    }
    assert.ok(Math.hypot(waypoint.x-body.x,waypoint.y-body.y)<.02);
  }
  const s=createState('machine');Object.assign(s.player,body);
  const target=nearest(s);assert.equal(target.id,door.id);assert.equal(target.buildingId,b.id);
  interact(s,target,{transition:(id,doorId)=>enterBuilding(s,id,doorId)});
  assert.equal(s.scene,b.id);
  const entries=new Map(),saves=new SaveService(new LocalSaveRepository({getItem:k=>entries.get(k)??null,setItem:(k,v)=>entries.set(k,v)}));
  saves.save(s);const loaded=saves.load(0);
  leaveBuilding(loaded);
  assert.equal(loaded.scene,'campus');assert.equal(loaded.player.x,door.x);assert.equal(loaded.player.y,door.y);
  assert.equal(solid(loaded.player),false);
});

test('old interior saves without entrance metadata use a safe default exit',()=>{
  const s=createState('machine');s.scene='gym';leaveBuilding(s);
  assert.equal(s.player.x,building('gym').door.x);
  assert.equal(s.player.y,building('gym').door.y);
});

test('old saves inside the extended electric building relocate nearby and clear affected NPC routes',()=>{
  const s=createState('machine');Object.assign(s.player,{x:295,y:480});
  s.npcs=[{id:'friend',scene:'campus',x:294,y:490,path:[{x:295,y:500}],destination:'machine'}];
  const entries=new Map(),saves=new SaveService(new LocalSaveRepository({getItem:k=>entries.get(k)??null,setItem:(k,v)=>entries.set(k,v)}));
  saves.save(s);const loaded=saves.load(0);
  assert.equal(solid(loaded.player),false);assert.ok(Math.hypot(loaded.player.x-295,loaded.player.y-480)<30);
  assert.equal(solid(loaded.npcs[0]),false);assert.deepEqual(loaded.npcs[0].path,[]);assert.equal(loaded.npcs[0].destination,undefined);
  assert.equal(loaded.day,s.day);assert.equal(loaded.time,s.time);
});
