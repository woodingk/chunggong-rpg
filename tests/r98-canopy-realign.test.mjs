// Revision 98 · 캠퍼스 비막이 · 건물 배치 재정렬(사용자 표시선 기준): 파란 직선 비막이, 토목시스템과 좌측 하단 출입구 + 곡선 비막이,
// 노란 보행축과 네 건물 16칸 북쪽 이동, 건축 · 전기 사이 시설 폭 줄이기 · 평행 이동, 몬스터 · NPC · 상호작용 정리.
import test from 'node:test';
import assert from 'node:assert/strict';
import {BUILDINGS,building,solid,furniture,enterBuilding,leaveBuilding,insidePolygon,GATE} from '../src/world.js';
import {RIFT_GATE,RIFT_RETURN} from '../src/dungeon-layout.js';
import {CAMPUS_PROPS} from '../src/campus-props.js';
import {NEUTRAL_SPAWNS,SPAWN_POINTS} from '../src/simulation.js';
import {createState} from '../src/state.js';
import {nearest,interact} from '../src/interactions.js';
import {findPath} from '../src/npc.js';
import {SaveService,LocalSaveRepository} from '../src/save.js';

const prop=id=>CAMPUS_PROPS.find(o=>o.id===id);
const overlap=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.d&&b.y<a.y+a.d;
const BEFORE={dreamhall:187,jangseong:172,career:154};   // Revision 97 까지의 y (급식소는 Revision 99 에서 다시 옮겼다 — r99 테스트)

test('1 · 파란 비막이: 취업지원부 오른쪽에서 건축디자인과 남쪽 끝까지 꺾이지 않는 한 줄, 검은 표시 구간은 없다',()=>{
 const n=prop('walk-career'),s=prop('walk-career-south'),career=building('career'),arch=building('architecture'),elec=building('electric');
 assert.equal(n.x,355);assert.equal(s.x,355);assert.equal(n.w,11);assert.equal(s.w,11);
 assert.equal(n.y+n.d,s.y,'두 토막이 틈 없이 이어진다');
 assert.ok(n.y<=career.y+10,'취업지원부 북쪽 끝 무렵에서 시작');assert.equal(s.y+s.d,512,'건축디자인과 남쪽 끝(509) 까지');
 assert.ok(n.x>=career.x+career.w,'취업지원부 오른쪽');assert.ok(s.x>=elec.x+elec.w&&s.x+s.w<=arch.x,'건축디자인과 · 전기전자과 사이');
 assert.equal(prop('covered-walk'),undefined,'남쪽 회색 비막이는 파란 줄로 합쳤다');
 const west=prop('walk-west');assert.equal(west.x+west.w,355,'walk-west 의 동쪽 꼬리(x 355~377)는 없앴다');
 for(const o of CAMPUS_PROPS.filter(o=>o.type==='canopy'&&o.id!=='walk-career'&&o.id!=='walk-career-south'))
  assert.ok(!(o.x<377&&o.x+o.w>366&&o.y<512&&o.y+o.d>252&&o.axis!=='x'&&o.d>40),o.id+' · 예전 남쪽 통로(x 366~377) 자리에 남북 비막이가 남지 않는다');
 for(let y=245;y<=512;y+=2)assert.equal(solid({x:360.5,y}),false,`파란 줄 아래는 막힘 없이 걷는다 (y ${y})`);
});

test('2 · 토목시스템과 좌측 하단 출입구: 서쪽 벽 남쪽 끝 · 실제 들어가고 나오며 · 걸어서 간다',()=>{
 const civil=building('civil'),door=civil.doors.find(d=>d.id==='civil:left-south');
 assert.ok(door,'출입구가 있다');assert.equal(door.label,'좌측 하단 출입구');
 assert.equal(door.x,civil.x-5);assert.ok(door.y>civil.y+civil.d-10&&door.y<civil.y+civil.d,'서쪽 벽 남쪽 끝');
 assert.equal(solid(door),false);assert.ok(findPath({...GATE},door).length>0,'교문에서 걸어서 간다');
 const s=createState('civil');enterBuilding(s,'civil',door.id);
 assert.equal(s.scene,'civil');assert.equal(solid(s.player,'civil'),false,'안쪽 도착 자리가 막히지 않는다');
 const exit=furniture('civil').find(o=>o.type==='exit'&&o.doorId===door.id);assert.ok(exit,'실내에도 같은 출입구');
 Object.assign(s.player,{x:exit.x+exit.w/2+2,y:exit.y+exit.d/2});
 const t=nearest(s);assert.equal(t.doorId,door.id);
 interact(s,t,{transition:(id,d)=>leaveBuilding(s,d),ui:{}});
 assert.deepEqual({scene:s.scene,x:s.player.x,y:s.player.y},{scene:'campus',x:door.x,y:door.y},'같은 출입구로 나온다');
 assert.ok(civil.doors.some(d=>d.id==='civil:left'),'예전 좌측 출입구는 그대로');
});

test('3 · 토목 곡선 비막이: 출입구에서 벽과 직각으로 나와 살짝 휘어 파란 줄에 T 자로 붙고, 노란 접합점과 따로 있다',()=>{
 const c=prop('walk-civil'),civil=building('civil'),door=civil.doors.find(d=>d.id==='civil:left-south'),blue=prop('walk-career'),west=prop('walk-west');
 assert.equal(c.type,'curvecanopy');assert.equal(c.solid,false);
 const a=c.path[0],b=c.path[c.path.length-1],m=c.path[6];
 assert.ok(Math.abs(a.x-civil.x)<=5&&Math.abs(a.y-door.y)<=1,'출입구 앞에서 시작');
 assert.ok(Math.abs(c.path[1].y-a.y)<.3,'벽과 직각(동서)으로 나온다');
 assert.equal(b.x,blue.x+blue.w,'파란 줄 동쪽 가장자리에서 끝난다');
 const off=Math.abs((b.y-a.y)*(m.x-a.x)-(b.x-a.x)*(m.y-a.y))/Math.hypot(b.x-a.x,b.y-a.y);
 assert.ok(off>.8&&off<4,`직선이 아니라 약간 휜다 (${off.toFixed(2)})`);
 assert.ok(!overlap(c,{x:civil.x+.5,y:civil.y,w:civil.w,d:civil.d}),'토목 건물을 뚫지 않는다');
 assert.ok(b.y-(west.y+west.d)>=8,'노란 접합점(서쪽)과 토목 접합점(동쪽)은 다른 높이');
 for(const p of c.path)assert.equal(solid(p),false,'곡선 비막이 아래로 걸어 다닌다');
});

test('4 · 노란 보행축과 네 건물: 같은 벡터(0,−16)로 함께 옮기고 문 · 비막이 · 부속물 · 균열도 따라간다',()=>{
 for(const [id,y] of Object.entries(BEFORE)){const b=building(id);assert.equal(b.y,y-16,id);for(const d of b.doors)assert.equal(solid(d),false,d.id);}
 assert.equal(building('career').x,306);
 const west=prop('walk-west');assert.equal(west.y,233);
 assert.equal(prop('walk-jang').y,208);assert.equal(prop('career-wing').y,138);
 assert.equal(RIFT_GATE.y,134);assert.equal(RIFT_RETURN.y,150);assert.equal(solid(RIFT_RETURN),false,'균열에서 돌아오는 자리');
 assert.equal(prop('career-parking').y,prop('walk-career').y,'주차 구획은 파란 비막이 시작에 맞춘다');
 for(const car of CAMPUS_PROPS.filter(o=>o.id.startsWith('career-car-')))assert.ok(!overlap(car,west),car.id+' 가 노란 접합부를 막지 않는다');
 for(const b of BUILDINGS)for(const [x,y] of [[b.x,b.y],[b.x+b.w,b.y],[b.x,b.y+b.d],[b.x+b.w,b.y+b.d]])assert.ok(insidePolygon({x,y}),`${b.id} 모서리 (${x},${y}) 가 담장 안`);
});

test('5 · 건축 · 전기 사이: 동아리실 · 배전함 폭을 줄여 파란 줄이 지나고, 밴드부 · 창고 · 수돗가는 한 묶음으로 서쪽 11칸',()=>{
 const blue={x:355,y:272,w:11,d:240};
 const club=prop('club-house'),box=prop('electrical-enclosure');
 assert.equal(club.w,16);assert.equal(box.w,13);   // Revision 101 · 22 · 19 → 16 · 13(비막이와 8칸, 사용자 결정)
 for(const o of [club,box]){assert.ok(!overlap(o,blue),o.id+' 는 파란 줄 밖');assert.ok(o.x>=building('electric').x+building('electric').w,o.id+' 는 전기전자과 벽 밖');}
 const moved={'band-club':374,'store-house':370,washstand:373,'wash-canopy':370};
 for(const [id,x] of Object.entries(moved)){const o=prop(id);assert.equal(o.x,x,id);assert.ok(o.x>=blue.x+blue.w,id+' 는 파란 줄 동쪽');}
 for(const id of ['band-club','store-house','washstand'])for(const b of BUILDINGS)assert.ok(!overlap(prop(id),b),id+' × '+b.id);
});

test('6 · 몬스터: 출현지는 벽 안이 아니고 담장 안, 중립 구역도 건물을 따라간다',()=>{
 for(const p of SPAWN_POINTS){assert.equal(solid(p,'campus',3),false,`${p.kind}(${p.x},${p.y}) 막힘`);assert.ok(insidePolygon(p));}
 const near=(p,b)=>Math.hypot(Math.max(b.x-p.x,0,p.x-(b.x+b.w)),Math.max(b.y-p.y,0,p.y-(b.y+b.d)));
 for(const zone of ['jangseong','cafeteria'])for(const p of NEUTRAL_SPAWNS.filter(p=>p.zone===zone))assert.ok(near(p,building(zone))<=30,`${zone} 출현지 (${p.x},${p.y})`);
});

test('7 · 예전 저장 파일: 옮긴 건물 자리 안에 서 있던 위치는 가까운 바깥으로 꺼낸다',()=>{
 const entries=new Map(),saves=new SaveService(new LocalSaveRepository({getItem:k=>entries.get(k)||null,setItem:(k,v)=>entries.set(k,v)}));
 const old=createState('machine');old.scene='campus';Object.assign(old.player,{x:330,y:150});   // 예전엔 취업지원부 북쪽 빈 땅, 지금은 건물 안
 assert.equal(solid(old.player),true);
 entries.set('chungju-school-week:v1:0',JSON.stringify({savedAt:'old',mainLayout:97,state:old}));
 const a=saves.load(0);assert.equal(a.scene,'campus');assert.equal(solid(a.player),false,'막히지 않는 자리로');
 assert.ok(Math.hypot(a.player.x-330,a.player.y-150)<60,'가까운 곳');
});
