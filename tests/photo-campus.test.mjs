import test from 'node:test';
import {wingSpawn} from '../src/wing-interior.js';
import assert from 'node:assert/strict';
import {building,solid,moveBody,GATE,OUTDOOR_OBJECTS,BUILDINGS,furniture,innerSpawn,enterBuilding,leaveBuilding} from '../src/world.js';
import {CAMPUS_PROPS,TRAINING_YARD} from '../src/campus-props.js';
import {findPath,seedNPCs,npcDestination} from '../src/npc.js';
import {createState} from '../src/state.js';
import {SaveService,LocalSaveRepository} from '../src/save.js';

test('photo corridor expands and architecture has only side and rear entrances',()=>{
 const a=building('architecture'),m=building('main');assert.ok(m.x-a.x-a.w>=24);assert.ok(a.h<building('electric').h*.6);
 assert.deepEqual(a.doors.map(d=>d.side),['right','back']);
 for(const x of [a.x+a.w+13,m.x-5])for(let y=380;y<525;y++)assert.equal(solid({x,y}),false);  // 건축디자인과 쪽 돌출 창고를 비껴가는 통행 폭
});
test('storage and electrical enclosure block walking while adjacent routes remain reachable',()=>{
 for(const o of CAMPUS_PROPS.filter(o=>o.solid))assert.equal(solid({x:o.x+o.w/2,y:o.y+o.d/2}),true,o.id);
 for(const p of [{x:324,y:510},{x:324,y:430},{x:244,y:530},{x:271,y:450},{x:TRAINING_YARD.x+50,y:TRAINING_YARD.y+80}]){
  assert.equal(solid(p),false);const route=findPath(GATE,p);assert.ok(route.length>0);assert.ok(route.every(q=>!solid(q,'campus',1.2)));
 }
});
test('cafe lawn facilities leave both building-side paths walkable',()=>{
 // 수돗가는 비막이길(machine-walk) 남쪽, 건물과 나란히 세로로 놓인다. 태양광은 카페 옆 데크 위에 있다.
 const byId=id=>CAMPUS_PROPS.find(o=>o.id===id),wash=byId('machine-wash'),roof=byId('machine-wash-canopy'),solar=byId('machine-solar'),walk=byId('machine-walk');
 assert.ok(solar.y+solar.d<walk.y);
 assert.ok(wash.y>walk.y+walk.d);
 assert.ok(solar.x>building('machine').x+building('machine').w);
 assert.equal(wash.axis,'y');
 assert.ok(wash.d>wash.w);
 assert.ok(wash.x>=roof.x&&wash.x+wash.w<=roof.x+roof.w&&wash.y>=roof.y&&wash.y+wash.d<=roof.y+roof.d);
 assert.equal(solid({x:wash.x+wash.w/2,y:wash.y+wash.d/2}),true);
 for(const [x,from,to] of [[244.5,304,376],[272,304,376],[264,448,471],[272,448,472]]){
  const walker={x,y:from};
  assert.equal(solid(walker),false);
  for(let y=from+1;y<=to;y++)moveBody(walker,0,1);
  assert.equal(walker.y,to,`보행로 x=${x}`);
 }
});
test('morning guidance consists of two teachers and two council students outside main entrance',()=>{
 const s=createState('machine');seedNPCs(s);const staff=s.npcs.slice(8,12),b=building('main');
 assert.deepEqual(staff.map(n=>n.role).sort(),['council','council','teacher','teacher']);
 for(const n of staff){const p=npcDestination(n,s);assert.ok(Math.abs(p.x-b.door.x)<=18);assert.ok(p.y>b.y+b.d);assert.equal(solid(p),false);}
});
test('old removed architecture front exit loads through remaining side entrance',()=>{
 const s=createState('machine');s.scene='architecture';s.returnEntrance={buildingId:'architecture',doorId:'architecture:front'};
 const raw=JSON.stringify({state:s});const svc=new SaveService(new LocalSaveRepository({getItem:()=>raw,setItem(){}}));
 assert.equal(svc.load(0).returnEntrance.doorId,'architecture:right');assert.equal(svc.list()[0].corrupt,undefined);
});
test('saved player inside a newly added structure relocates without losing progress',()=>{
 const o=CAMPUS_PROPS.find(o=>o.solid),s=createState('machine');Object.assign(s.player,{x:o.x+o.w/2,y:o.y+o.d/2});s.flags.kept=true;
 const svc=new SaveService(new LocalSaveRepository({getItem:()=>JSON.stringify({state:s}),setItem(){}}));const loaded=svc.load(0);
 assert.equal(solid(loaded.player),false);assert.equal(loaded.flags.kept,true);assert.equal(loaded.time,s.time);
});

test('band room, storehouse and washstand are turned 90° and grouped on the lawn without parked cars',()=>{
 const byId=id=>CAMPUS_PROPS.find(o=>o.id===id);
 for(const id of ['band-club','store-house','washstand']){
  const o=byId(id);
  assert.equal(o.axis,'y',id+' 는 반시계 90° 회전 배치');
  assert.ok(o.d>o.w,id+' 는 다른 학과 건물처럼 긴 면이 남북');
  assert.ok(o.y>=274&&o.y+o.d<=390,id+' 는 취업진로부 쪽 광장 구역 안');
  // 2026-09 · 파란 비막이(walk-career)가 회색 비막이 축으로 옮겨오면서 세 시설은 장이쉼터 쪽으로
  // 13칸 물러났다. 구역 동쪽 한계를 그만큼 넓힌다(장이쉼터 서쪽 끝 404 까지).
  assert.ok(o.x>=340&&o.x+o.w<=420,id+' 는 취업진로부 쪽 광장 구역 안');
 }
 assert.ok(byId('band-club').y+byId('band-club').d<byId('store-house').y,'밴드부가 창고보다 북쪽');
 assert.ok(byId('store-house').y+byId('store-house').d<byId('washstand').y,'수돗가는 창고 남쪽(이전 창고 자리)');
 assert.equal(CAMPUS_PROPS.filter(o=>o.type==='car').every(o=>o.id.startsWith('career-')),true,
  '교내 주차 차량은 취업진로부 비막이 주차장에만 있다');
 assert.equal(CAMPUS_PROPS.filter(o=>o.type==='car').length,6,'사진2 기준 비막이 아래 여섯 대');
 assert.equal(byId('jangi-canopy'),undefined,'토목시스템과 앞 사각 비막이 구조 제거');
});
test('jangi rest area is trimmed down but still holds its picnic tables',()=>{
 const jangi=OUTDOOR_OBJECTS.find(o=>o.id==='jangi');
 assert.ok(jangi.w<=36&&jangi.d<=32,'본관과 떨어지도록 절반으로 줄였다');
 assert.ok(jangi.w>=28&&jangi.d>=26,'피크닉 테이블 3열 2행이 들어갈 크기는 유지');
 assert.ok(jangi.x+jangi.w<=440,'본관에서 충분히 떨어져 있다');
 for(const o of CAMPUS_PROPS.filter(o=>o.solid))
  assert.equal(o.x>jangi.x-2&&o.x<jangi.x+jangi.w+2&&o.y>jangi.y-2&&o.y<jangi.y+jangi.d+2,false,o.id+' 가 쉼터를 침범하지 않는다');
});

test('every building lets you walk in one entrance and out through another',()=>{
 for(const b of BUILDINGS){
  if(b.id==='main')continue;
  const exits=furniture(b.id).filter(o=>o.type==='exit');
  assert.equal(exits.length,b.doors.length,b.id+' 은 출입구 수만큼 안쪽 문을 가진다');
  assert.deepEqual(exits.map(e=>e.doorId).sort(),b.doors.map(d=>d.id).sort());
  for(const e of exits){                                     // 안쪽 문 앞은 비어 있어 상호작용할 수 있다
   const cx=e.x+e.w/2,cy=e.y+e.d/2;
   const approach={x:cx+(55-cx)*.12,y:cy+(45-cy)*.12};
   assert.equal(solid(approach,b.id),false,b.id+' '+e.id+' 앞');
  }
  for(const door of b.doors)assert.equal(solid(wingSpawn(door.id)||door.interiorSpawn||innerSpawn(door.side),b.id),false,b.id+' '+door.side+' 입장 지점');   // Revision 91: 건축 · 전기는 안내도 실내의 출입구 안쪽
 }
 const b=building('electric'),s=createState('machine');
 enterBuilding(s,'electric','electric:right');
 assert.deepEqual([s.player.x,s.player.y],[wingSpawn('electric:right').x,wingSpawn('electric:right').y]);
 const left=furniture('electric').find(o=>o.type==='exit'&&o.doorId==='electric:left');
 leaveBuilding(s,left.doorId);
 const door=b.doors.find(d=>d.side==='left');
 assert.equal(s.scene,'campus');
 assert.deepEqual([s.player.x,s.player.y],[door.x,door.y],'우측으로 들어가 좌측으로 나온다');
});
test('bollards hug the design building and its storeroom bulge is gone',()=>{
 const a=building('architecture'),byId=id=>CAMPUS_PROPS.find(o=>o.id===id);
 assert.equal(byId('design-store'),undefined,'길로 튀어나온 흰 창고 제거');
 assert.equal(byId('jangi-walk'),undefined,'장이쉼터 옆 짧은 비막이 제거');
 const east=byId('design-bollards-east'),south=byId('design-bollards-south');
 assert.ok(east.x-(a.x+a.w)<=3&&east.x>=a.x+a.w-2,'동쪽 차단봉이 건물에 바짝 붙는다');
 assert.ok(south.y-(a.y+a.d)<=3&&south.y>=a.y+a.d-2,'남쪽 차단봉이 건물에 바짝 붙는다');
 assert.ok(east.d>=a.d*.9,'건물 길이만큼 늘어선다');
});

test('victory hall sits further back than the dream hall and runs shorter',()=>{
 // 취업지원부에서 본 사진 · 승리관은 꿈키움홀보다 앞면이 뒤로 물러나 있고 앞뒤 길이도 짧다.
 const hall=building('dreamhall'),victory=building('jangseong');
 assert.ok(victory.d<hall.d,`승리관 길이 ${victory.d} < 꿈키움홀 ${hall.d}`);
 assert.ok(victory.y+victory.d<hall.y+hall.d-12,
  `승리관 앞면(${victory.y+victory.d})이 꿈키움홀 앞면(${hall.y+hall.d})보다 충분히 뒤에 있다`);
 assert.ok(victory.w>hall.w,'광장 쪽 폭과 존재감은 그대로 크다');
 // 물러난 자리는 광장으로 열린 앞마당이 된다
 for(const p of [{x:220,y:236},{x:250,y:238}])assert.equal(solid(p),false,'승리관 앞마당은 걸어 다닐 수 있다');
 // 비막이 갈래가 물러난 현관까지 이어진다
 const walk=CAMPUS_PROPS.find(o=>o.id==='walk-jang');
 assert.ok(walk.y<=victory.y+victory.d+4,'비막이가 승리관 현관에 닿는다');
 const plaza=CAMPUS_PROPS.find(o=>o.id==='walk-west');   // Revision 95 · 광장 비막이가 y 258 → 249 로 올라왔다
 assert.ok(walk.y+walk.d>plaza.y&&walk.y+walk.d<=plaza.y+plaza.d,'반대쪽은 광장 비막이와 이어진다');
});
