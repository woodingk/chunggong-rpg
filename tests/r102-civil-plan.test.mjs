// Revision 102 · 토목시스템과: 서쪽(정면) 출입문 셋 · 좌측 하단 차양과 비막이 · 1 · 2층 비상대피안내도 실내 · 계단 · 과부장 선생님 2층.
import test from 'node:test';
import assert from 'node:assert/strict';
import {building,solid,furniture,enterBuilding,leaveBuilding,sceneBounds,sceneName,transitionInterior,GATE} from '../src/world.js';
import {wingFloor,wingSpawn} from '../src/wing-interior.js';
import {CAMPUS_PROPS} from '../src/campus-props.js';
import {createState} from '../src/state.js';
import {nearest,interact} from '../src/interactions.js';
import {findPath,representativeNPCs,seedNPCs,updateNPCs} from '../src/npc.js';
import {questGuideTarget} from '../src/quest-guide.js';
import {SaveService,LocalSaveRepository} from '../src/save.js';
import {MAIN_LAYOUT} from '../src/main-interior.js';

const room=(scene,id)=>wingFloor(scene).rooms.find(r=>r.id===id);
function flood(scene,start){
 const b=sceneBounds(scene),seen=new Set([start.join(',')]),q=[start];
 while(q.length){const [x,y]=q.shift();for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=nx+','+ny;if(nx<0||ny<0||nx>b.w||ny>b.d||seen.has(k)||solid({x:nx,y:ny},scene))continue;seen.add(k);q.push([nx,ny]);}}
 return seen;
}
const reach=(seen,r)=>{for(let x=Math.ceil(r.x);x<=r.x+r.w;x++)for(let y=Math.ceil(r.y);y<=r.y+r.d;y++)if(seen.has(x+','+y))return true;return false;};

test('1 · 정면(서쪽) 출입문 셋: 좌측 상단 · 중앙 · 하단, 북 → 남 순서로 서쪽 벽에, 실제로 드나든다',()=>{
 const b=building('civil'),ids=['civil:left-north','civil:left','civil:left-south'];
 assert.deepEqual(b.doors.map(d=>d.id).sort(),[...ids].sort());
 const doors=ids.map(id=>b.doors.find(d=>d.id===id));
 for(const d of doors){assert.equal(d.side,'left');assert.equal(d.x,b.x-5);assert.ok(d.y>b.y&&d.y<b.y+b.d);}
 assert.ok(doors[0].y<doors[1].y&&doors[1].y<doors[2].y,'북 → 남');
 assert.deepEqual(doors.map(d=>d.label),['좌측 상단 출입구','좌측 중앙 출입구','좌측 하단 출입구']);
 const f=wingFloor('civil');assert.deepEqual(f.exits.map(e=>e.doorId),ids);
 for(const d of doors){
  const e=f.exits.find(e=>e.doorId===d.id);
  assert.ok(Math.abs(b.y+e.at/f.d*b.d-d.y)<2,`${d.id} 실내 출구가 캠퍼스 문과 같은 높이`);
  const s=createState('civil');s.scene='campus';enterBuilding(s,'civil',d.id);
  assert.deepEqual({scene:s.scene,x:s.player.x,y:s.player.y},{scene:'civil',...wingSpawn(d.id)});assert.equal(solid(s.player,'civil'),false);
  const exit=furniture('civil').find(o=>o.type==='exit'&&o.doorId===d.id);Object.assign(s.player,{x:exit.x+exit.w/2,y:exit.y+exit.d+2});
  const t=nearest(s);assert.equal(t.doorId,d.id);
  interact(s,t,{transition:(id,dd)=>leaveBuilding(s,dd),ui:{}});
  assert.deepEqual({scene:s.scene,x:s.player.x,y:s.player.y},{scene:'campus',x:d.x,y:d.y});
  assert.ok(findPath({...GATE},d).length>0,d.id+' 까지 걸어서 간다');
 }
});

test('2 · 좌측 하단 출입구: 곡선 비막이 끝이 문 위 차양 아래로 들어가 건물과 떨어져 보이지 않는다',()=>{
 const b=building('civil'),door=b.doors.find(d=>d.id==='civil:left-south'),walk=CAMPUS_PROPS.find(o=>o.id==='walk-civil');
 const end=walk.path[0],slab={x0:b.x-7,x1:b.x,y0:door.y-door.width/2-2.2,y1:door.y+door.width/2+2.2};   // building-art.js civilPorch 평판 차양
 assert.ok(end.x>=slab.x0&&end.x<=slab.x1,'비막이 끝이 차양 아래(벽에서 7칸 안)');
 assert.ok(end.y>=slab.y0&&end.y<=slab.y1,'문 높이');
 assert.ok(walk.h<10.6+2.2,'비막이 지붕은 차양(높이 12.8)보다 낮아 차양 밑으로 들어간다');
});

test('3 · 1층 안내도: 방 여덟(계단 둘 포함) · 북 → 남 순서 · 문 · 모든 방에 들어간다',()=>{
 const f=wingFloor('civil'),names=f.rooms.map(r=>r.name);
 for(const n of ['철근콘크리트시공실습실','현장교실 1','현장교실 2','토공포장시공실습실','측량실습실','모형제작 동아리실'])assert.ok(names.includes(n),n);
 assert.equal(f.rooms.filter(r=>r.kind==='stairwell').length,2,'좌우 계단');
 const order=['stair-north','rc','field2','earth','model','stair-south'];
 for(let i=1;i<order.length;i++)assert.ok(room('civil',order[i-1]).y<room('civil',order[i]).y,order[i]);
 assert.ok(room('civil','field1').x>room('civil','field2').x&&room('civil','field1').y===room('civil','field2').y,'현장교실 1 은 현장교실 2 안쪽(동쪽)');
 assert.ok(room('civil','survey').x>room('civil','model').x,'측량실습실은 모형제작 동아리실 동쪽');
 const seen=flood('civil',[8,130]);
 for(const r of f.rooms)assert.ok(reach(seen,r),r.name+' 에 들어갈 수 있다');
 const b=sceneBounds('civil');for(let y=0;y<=b.d;y++)for(let x=0;x<=b.w;x++)if(!solid({x,y},'civil'))assert.ok(seen.has(x+','+y),`(${x},${y}) 고립`);
 assert.equal(sceneName('civil'),'토목시스템과');
});

test('4 · 2층 안내도: 방 일곱 + 열린공간 · 계단 둘 · 모든 방에 들어간다 · 출구 없음',()=>{
 const f=wingFloor('civil-2'),names=f.rooms.map(r=>r.name);
 for(const n of ['공업제도실습실','컴퓨터응용실습실','측량기계실','건설정보과 교사연구실','체력단련실','공간정보구축실습실','열린공간'])assert.ok(names.includes(n),n);
 assert.equal(f.rooms.filter(r=>r.kind==='stairwell').length,2);
 assert.equal(f.exits.length,0,'2층에서는 계단으로만 오간다');
 assert.ok(room('civil-2','office').y>room('civil-2','survey-store').y,'교사연구실은 측량기계실 남쪽(안내도 오른쪽 끝)');
 const seen=flood('civil-2',[8,130]);for(const r of f.rooms)assert.ok(reach(seen,r),r.name);
 const pcs=furniture('civil-2').filter(o=>o.type==='mc-pcdesk'&&o.x>=room('civil-2','cad').x);assert.ok(pcs.length>=20,'컴퓨터응용실습실은 컴퓨터 책상이 여럿');
 assert.equal(sceneName('civil-2'),'토목시스템과 2층');
});

test('5 · 좌우 계단: 1층 북 · 남 ↔ 2층 북 · 남, 도착 자리 막히지 않고 바로 되돌아가는 계단 앞',()=>{
 for(const [from,to] of [['civil','civil-2'],['civil-2','civil']]){
  const pads=furniture(from).filter(o=>o.type==='stairs'&&o.pad);assert.equal(pads.length,2,from);
  for(const pad of pads){
   assert.equal(pad.targetScene,to);
   const s=createState('civil');s.scene=from;Object.assign(s.player,{x:pad.x+pad.w/2,y:pad.y+pad.d+2});
   assert.equal(solid(s.player,from),false);const t=nearest(s);assert.equal(t.type,'stairs');
   interact(s,t,{changeFloor:(scene,spawn)=>transitionInterior(s,scene,spawn),ui:{}});
   assert.equal(s.scene,to);assert.equal(solid(s.player,to),false,'도착 자리');
   const back=nearest(s);assert.equal(back?.type,'stairs','도착하면 되돌아가는 계단 앞');
   assert.equal(Math.sign(back.y-wingFloor(to).d/2),Math.sign(pad.y-wingFloor(from).d/2),'북은 북, 남은 남');
  }
 }
});

test('6 · 토목시스템과 과부장 선생님은 2층 건설정보과 교사연구실 · 찾아가 대화 · 유도선은 계단부터',()=>{
 const npc=representativeNPCs().find(n=>n.id==='tour-civil');
 assert.equal(npc.name,'토목시스템과 과부장 선생님');assert.equal(npc.department,'civil');
 assert.equal(npc.scene,'civil-2');const off=room('civil-2','office');
 assert.ok(npc.x>off.x&&npc.x<off.x+off.w&&npc.y>off.y&&npc.y<off.y+off.d,'교사연구실 안');
 assert.equal(solid(npc,'civil-2'),false);
 const s=createState('machine');s.quests.homeroom=true;seedNPCs(s);updateNPCs(s,.1);
 const live=s.npcs.find(n=>n.id==='tour-civil');assert.equal(live.scene,'civil-2');
 s.scene='civil-2';Object.assign(s.player,{x:npc.x-3,y:npc.y});
 assert.equal(nearest(s)?.id,'tour-civil','선생님 옆에서 F');
 s.scene='civil';Object.assign(s.player,{x:8,y:133.7});const g=questGuideTarget(s);
 assert.ok(g&&!g.npc,'1층에서는 2층 계단으로 안내');
 const pad=furniture('civil').filter(o=>o.pad).map(o=>({x:o.x+o.w/2,y:o.y+o.d+2}));assert.ok(pad.some(p=>p.x===g.x&&p.y===g.y));
});

test('7 · 예전 저장: 토목과 안 위치는 들어온 출입구 안쪽으로, 과부장 선생님 자리는 2층으로, 2층 저장은 그대로',()=>{
 const entries=new Map(),saves=new SaveService(new LocalSaveRepository({getItem:k=>entries.get(k)||null,setItem:(k,v)=>entries.set(k,v)}));
 const old=createState('civil');seedNPCs(old);old.scene='civil';old.player.x=40;old.player.y=60;old.returnEntrance={buildingId:'civil',doorId:'civil:left'};
 const t=old.npcs.find(n=>n.id==='tour-civil');Object.assign(t,{scene:'civil',x:55,y:76,homeScene:'civil',homeX:55,homeY:76});
 entries.set('chungju-school-week:v1:0',JSON.stringify({savedAt:'old',mainLayout:101,state:old}));
 const a=saves.load(0);assert.deepEqual({x:a.player.x,y:a.player.y},wingSpawn('civil:left'));
 assert.equal(a.npcs.find(n=>n.id==='tour-civil').homeScene,'civil-2');
 a.scene='civil-2';Object.assign(a.player,{x:12,y:130});saves.save(a);
 assert.equal(JSON.parse(entries.get('chungju-school-week:v1:0')).mainLayout,MAIN_LAYOUT);
 const b=saves.load(0);assert.equal(b.scene,'civil-2');assert.deepEqual([b.player.x,b.player.y],[12,130]);
});
