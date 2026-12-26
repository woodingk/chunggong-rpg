// Revision 97 · 자동화기계과 1 · 2층 안내도 실내, 카페 '북부권 미래직업체험관' 현관, 급식소 외관(박공지붕 · 외부 계단 · 비막이).
import test from 'node:test';
import assert from 'node:assert/strict';
import {building,solid,furniture,enterBuilding,leaveBuilding,sceneBounds,sceneName,transitionInterior,GATE} from '../src/world.js';
import {wingFloor,wingSpawn} from '../src/wing-interior.js';
import {CAMPUS_PROPS} from '../src/campus-props.js';
import {createState} from '../src/state.js';
import {nearest,interact} from '../src/interactions.js';
import {findPath,representativeNPCs} from '../src/npc.js';
import {SaveService,LocalSaveRepository} from '../src/save.js';
import {MAIN_LAYOUT} from '../src/main-interior.js';

const room=(scene,id)=>wingFloor(scene).rooms.find(r=>r.id===id);
const inRoom=(o,r)=>o.x>=r.x&&o.x+o.w<=r.x+r.w&&o.y>=r.y&&o.y+o.d<=r.y+r.d;
function flood(scene,start){
 const b=sceneBounds(scene),seen=new Set([start.join(',')]),q=[start];
 while(q.length){const [x,y]=q.shift();for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=nx+','+ny;if(nx<0||ny<0||nx>b.w||ny>b.d||seen.has(k)||solid({x:nx,y:ny},scene))continue;seen.add(k);q.push([nx,ny]);}}
 return seen;
}

test('1 · 1층 배치: 안내도 순서(북 → 남) · 카페는 컴퓨터활용실2 북쪽에 두 배 크기로, 복도와 문 없이 이어진다',()=>{
 const f=wingFloor('machine'),ids=f.rooms.map(r=>r.id);
 const order=['cafe','stair-north','comp2','comp1','lathe','field-a','stair-south'];
 for(let i=1;i<order.length;i++)assert.ok(room('machine',order[i-1]).y<room('machine',order[i]).y,order[i-1]+' → '+order[i]);
 for(const id of ['field-b','lobby','office','mat-a','mat-b','pump'])assert.ok(ids.includes(id),id);
 const cafe=room('machine','cafe'),comp2=room('machine','comp2');
 assert.equal(cafe.name,'북부권 미래직업체험관');
 assert.ok(cafe.w*cafe.d>=1.8*comp2.w*comp2.d,'카페는 컴퓨터활용실2 의 두 배쯤');
 assert.equal(cafe.doors.length,0,'카페는 따로 들어가는 문이 없다');
 const stair=room('machine','stair-north');assert.ok(stair.y>=cafe.y+cafe.d&&stair.y+stair.d<=comp2.y,'북쪽 계단은 카페와 컴퓨터활용실2 사이');
 const seen=flood('machine',[92,232]);
 assert.ok(seen.has('92,40')&&seen.has('40,30'),'복도에서 카페 안까지 걸어 들어간다');   // Revision 104 · y 40 ~ 48 은 긴 흰 테이블
 for(const r of f.rooms){let ok=false;for(let x=Math.ceil(r.x);x<=r.x+r.w&&!ok;x++)for(let y=Math.ceil(r.y);y<=r.y+r.d&&!ok;y++)ok=seen.has(x+','+y);assert.ok(ok,r.name+' 에 들어갈 수 있다');}
 let free=0;const b=sceneBounds('machine');for(let y=0;y<=b.d;y++)for(let x=0;x<=b.w;x++)if(!solid({x,y},'machine')){free++;assert.ok(seen.has(x+','+y),`(${x},${y}) 고립`);}
});

test('2 · 출입구: 좌측 출입구는 없고, 후면 = 카페 현관 · 우측 = 중앙현관 로비 · 도로 쪽 현관 하나',()=>{
 const b=building('machine');
 assert.equal(b.doors.some(d=>d.id==='machine:left'),false,'좌측 출입구 없음');
 assert.equal(b.doors.find(d=>d.id==='machine:back').label,'북부권 미래직업체험관');
 const f=wingFloor('machine');
 assert.deepEqual(f.exits.map(e=>e.doorId).sort(),['machine:back','machine:back-east','machine:right','machine:right-front']);   // Revision 105 · 카페 북동쪽 계단실 출입구
 assert.equal(f.exits.filter(e=>e.doorId==='machine:right-front').length,1,'안내도 왼쪽 비상구 둘 → 문 하나');
 const lobby=room('machine','lobby'),right=f.exits.find(e=>e.doorId==='machine:right');
 assert.ok(right.at>lobby.y&&right.at<lobby.y+lobby.d,'우측 출입구로 들어오면 중앙현관 로비');
 const cart=furniture('machine').find(o=>o.id==='lobby-cart');assert.ok(inRoom(cart,lobby),'로비에 학생 제작 카트 전시');
 const back=f.exits.find(e=>e.doorId==='machine:back'),cafe=room('machine','cafe');assert.ok(back.side==='n'&&back.at>cafe.x&&back.at<cafe.x+cafe.w/2,'후면 출입구는 카페 북쪽 벽, 가운데보다 서쪽(Revision 104)');
 for(const e of f.exits){
  const s=createState('machine');enterBuilding(s,'machine',e.doorId);
  assert.deepEqual({x:s.player.x,y:s.player.y},wingSpawn(e.doorId));assert.equal(solid(s.player,'machine'),false);
  const exit=furniture('machine').find(o=>o.type==='exit'&&o.doorId===e.doorId);Object.assign(s.player,{x:exit.x+exit.w/2,y:exit.y+exit.d+2});
  const t=nearest(s);assert.equal(t.doorId,e.doorId);
  interact(s,t,{transition:(id,d)=>leaveBuilding(s,d),ui:{}});
  const door=b.doors.find(d=>d.id===e.doorId);assert.deepEqual({scene:s.scene,x:s.player.x,y:s.player.y},{scene:'campus',x:door.x,y:door.y});
  assert.ok(findPath({...GATE},door).length>0,e.doorId+' 까지 걸어서 간다');
 }
});

test('3 · 계단: 1층 북 · 남 계단 ↔ 2층 북 · 남 계단, 도착 자리가 막히지 않고 F 로 되돌아간다',()=>{
 for(const [from,to] of [['machine','machine-2'],['machine-2','machine']]){
  const pads=furniture(from).filter(o=>o.type==='stairs'&&o.pad&&!o.id.startsWith('stair-east'));assert.equal(pads.length,2,from+' 계단 둘');   // Revision 105 · 계단실 계단은 r103 테스트
  for(const pad of pads){
   assert.equal(pad.targetScene,to);
   const s=createState('machine');s.scene=from;Object.assign(s.player,{x:pad.x+pad.w/2,y:pad.y+pad.d+2});
   assert.equal(solid(s.player,from),false,'계단 앞에 설 수 있다');
   const t=nearest(s);assert.equal(t.type,'stairs');
   interact(s,t,{changeFloor:(scene,spawn)=>transitionInterior(s,scene,spawn),ui:{}});
   assert.equal(s.scene,to);assert.equal(solid(s.player,to),false,'도착 자리');
   const back=nearest(s);assert.equal(back?.type,'stairs','도착하면 바로 되돌아가는 계단 앞');
   assert.equal(Math.sign(back.y-wingFloor(to).d/2),Math.sign(pad.y-wingFloor(from).d/2),'북쪽은 북쪽, 남쪽은 남쪽 계단으로');
  }
 }
 assert.equal(sceneName('machine-2'),'자동화기계과 2층');
});

test('4 · 2층 배치: 안내도 순서(북 → 남) 와 방마다 복도로 열린 문',()=>{
 const f=wingFloor('machine-2');
 assert.deepEqual(f.rooms.map(r=>r.name),['계단','기계조립실','성형가공실','측정실','소프트웨어개발실','기계요소설계실2','기계요소설계실1','동아리실','계단']);
 const seen=flood('machine-2',[92,180]);
 for(const r of f.rooms.filter(r=>r.doors.length)){const d=r.doors[0];assert.equal(d.side,'e');assert.ok(seen.has(`${Math.round(r.x+r.w-4)},${Math.round(d.at)}`),r.name+' 문 안쪽');}
 assert.equal(f.exits.length,0,'2층에서는 계단으로만 오간다');
});

test('5 · 1층 각 실: 사무실에는 부장님과 책상 하나, 컴퓨터실은 빽빽한 책상, 선반실은 장비, 재료실 · 현장교실은 비어 있다',()=>{
 const rows=furniture('machine'),props=rows.filter(o=>o.type?.startsWith('mc-'));
 const inside=id=>props.filter(o=>inRoom(o,room('machine',id)));
 const boss=representativeNPCs().find(n=>n.id==='tour-machine');
 assert.equal(boss.name,'자동화기계과 부장님');assert.equal(boss.scene,'machine');
 const office=room('machine','office');assert.ok(boss.x>office.x&&boss.x<office.x+office.w&&boss.y>office.y&&boss.y<office.y+office.d,'부장님은 사무실 안');
 assert.equal(solid(boss,'machine'),false);
 assert.deepEqual(inside('office').map(o=>o.type),['mc-officedesk']);
 for(const id of ['comp1','comp2']){
  const desks=inside(id).filter(o=>o.type==='mc-pcdesk');assert.ok(desks.length>=20,id+` 책상 ${desks.length}`);
  for(const dk of desks)assert.equal(solid({x:dk.x+dk.w+3,y:dk.y+dk.d/2},'machine'),false,'책상 뒤 의자 자리는 다닐 수 있다');
 }
 const lathe=inside('lathe').map(o=>o.type);
 for(const t of ['mc-lathe','mc-mill','mc-bench','mc-tools'])assert.ok(lathe.includes(t),t);
 for(const id of ['field-a','field-b'])assert.equal(inside(id).length,0,id+' 빈 교실');
 for(const id of ['mat-a','mat-b'])assert.ok(inside(id).every(o=>o.type==='mc-shelf'),id+' 빈 창고(선반만)');
});

test('6 · 급식소 외관: 외부 계단은 막힌 구조물(오르지 못함), 입구 · 길이 막히지 않는다',()=>{
 // Revision 99 · 계단은 동쪽 벽(우측면), 입구는 정면 동쪽 끝, 정면 입구 비막이는 없앴다(사용자 지시) — 자세한 검사는 r99 테스트.
 const caf=building('cafeteria'),door=caf.door,stair=CAMPUS_PROPS.find(o=>o.id==='cafe-stair');
 assert.equal(stair.solid,true);assert.equal(stair.x,caf.x+caf.w,'계단은 동쪽 벽에 붙는다');
 assert.equal(CAMPUS_PROPS.find(o=>o.id==='cafe-entrance-canopy'),undefined);
 assert.equal(solid(door),false);assert.ok(findPath({...GATE},door).length>0,'급식소 입구까지 걸어서 간다');
 for(let x=caf.x;x<=caf.x+caf.w;x+=4)assert.equal(solid({x,y:caf.y+caf.d+4}),false,`급식소 앞 길 (${x})`);
});

test('7 · 예전 저장 파일의 자동화기계과 안 위치는 들어온 출입구 안쪽으로, 2층 저장은 그대로 불러온다',()=>{
 const entries=new Map(),saves=new SaveService(new LocalSaveRepository({getItem:k=>entries.get(k)||null,setItem:(k,v)=>entries.set(k,v)}));
 const old=createState('machine');old.scene='machine';old.player.x=40;old.player.y=30;old.returnEntrance={buildingId:'machine',doorId:'machine:right'};
 entries.set('chungju-school-week:v1:0',JSON.stringify({savedAt:'old',mainLayout:96,state:old}));
 const a=saves.load(0);assert.deepEqual({x:a.player.x,y:a.player.y},wingSpawn('machine:right'));
 a.scene='machine-2';Object.assign(a.player,{x:92,y:200});saves.save(a);
 assert.equal(JSON.parse(entries.get('chungju-school-week:v1:0')).mainLayout,MAIN_LAYOUT);
 const b=saves.load(0);assert.equal(b.scene,'machine-2');assert.deepEqual([b.player.x,b.player.y],[92,200]);
});
