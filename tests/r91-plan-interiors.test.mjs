// Revision 91 · 건축디자인과 1층 · 전기전자과 1층 · 본관 3층을 각 비상대피 안내도대로 배치.
import test from 'node:test';
import assert from 'node:assert/strict';
import {solid,furniture,building,enterBuilding,leaveBuilding,mainFloor,sceneBounds} from '../src/world.js';
import {WING_FLOORS,wingFloor,wingRoomAt,doorInner,wingSpawn,wingSpot} from '../src/wing-interior.js';
import {mainFurniture,MAIN_LAYOUT} from '../src/main-interior.js';
import {representativeNPCs} from '../src/npc.js';
import {nearest,interactionCandidates} from '../src/interactions.js';
import {questGuideTarget} from '../src/quest-guide.js';
import {createState} from '../src/state.js';
import {SaveService,LocalSaveRepository} from '../src/save.js';

function reachable(scene,start,target){
 const snap=v=>Math.round(v*2)/2,q=[{x:snap(start.x),y:snap(start.y)}],seen=new Set();
 for(let i=0;i<q.length;i++){const p=q[i];if(Math.hypot(p.x-target.x,p.y-target.y)<2)return true;
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const n={x:p.x+dx,y:p.y+dy},k=n.x+','+n.y;if(!seen.has(k)&&!solid(n,scene)){seen.add(k);q.push(n);}}}
 return false;
}
const room=(scene,name)=>wingFloor(scene).rooms.find(r=>r.name===name);
const inside=(r,p)=>p.x>r.x&&p.x<r.x+r.w&&p.y>r.y&&p.y<r.y+r.d;

test('1 · 건축디자인과: every room of the plan, in plan order (위 = 서쪽 · 왼쪽 = 남쪽)',()=>{
 const names=WING_FLOORS.architecture.rooms.filter(r=>r.name).map(r=>r.name).sort();
 assert.deepEqual(names,['TREE DREAM','건축CAD','건축기초실습실','건축디자인과 교사연구실','건축마감시공실습실','건축목공시공실습실','당직실','목재재료실','배전반','실내건축설계실습실','실습재료실','실습준비실','재료실','컴퓨터그래픽실습실'].sort());
 // 안내도 윗줄(서쪽) 오른쪽 → 왼쪽 = 북 → 남
 const top=['건축목공시공실습실','건축기초실습실','TREE DREAM','건축마감시공실습실'].map(n=>room('architecture',n));
 for(let i=1;i<top.length;i++){assert.ok(top[i].y>top[i-1].y);assert.equal(top[i].x,0);}
 const bottom=['당직실','실내건축설계실습실','컴퓨터그래픽실습실','건축CAD'].map(n=>room('architecture',n));
 for(let i=1;i<bottom.length;i++)assert.ok(bottom[i].y>bottom[i-1].y);
 for(const r of bottom)assert.equal(r.x+r.w,113,'아랫줄은 동쪽 벽까지');
 assert.ok(room('architecture','목재재료실').x<room('architecture','실습준비실').x,'목재재료실 위 · 실습준비실 아래');
 const office=room('architecture','건축디자인과 교사연구실');
 assert.equal(office.x+office.w,113);assert.equal(office.y+office.d,353,'교사연구실은 남동쪽 모서리(안내도 왼쪽 아래)');
});

test('2 · 건축디자인과: 현관 = 우측 출입구(남쪽 현관 홀), 오른쪽 끝 비상구 = 후면 출입구, 과부장 선생님은 교사연구실',()=>{
 const f=WING_FLOORS.architecture,right=f.exits.find(e=>e.doorId==='architecture:right'),back=f.exits.find(e=>e.doorId==='architecture:back');
 assert.equal(right.side,'e');assert.ok(right.at>room('architecture','건축CAD').y+room('architecture','건축CAD').d&&right.at<room('architecture','건축디자인과 교사연구실').y,'현관은 CAD 와 교사연구실 사이 홀');
 assert.equal(back.side,'n');assert.ok(back.at>46&&back.at<69,'후면 출입구는 복도 북쪽 끝');
 const teacher=representativeNPCs().find(n=>n.id==='tour-architecture');
 assert.ok(inside(room('architecture','건축디자인과 교사연구실'),{x:teacher.homeX,y:teacher.homeY}));
 assert.equal(solid({x:teacher.homeX,y:teacher.homeY},'architecture'),false);
});

test('3 · 전기전자과: rooms along the corridor in plan order, 교사연구실 for the head teacher, stairs only look like stairs',()=>{
 const order=WING_FLOORS.electric.rooms.filter(r=>r.kind!=='store').sort((a,b)=>a.y-b.y).map(r=>r.name);
 // 안내도 오른쪽(북) → 왼쪽(남)
 assert.deepEqual(order,['계단','컴퓨터응용실','교사연구실','3D제작실','동아리실','화장실','승강기 설비 정비실','미술실','음악실','계단']);
 for(const r of WING_FLOORS.electric.rooms)assert.ok(r.x>=22,'방은 모두 복도 동쪽');
 const teacher=representativeNPCs().find(n=>n.id==='tour-electric');
 assert.ok(inside(room('electric','교사연구실'),{x:teacher.homeX,y:teacher.homeY}));
 const stairs=furniture('electric').filter(o=>o.type==='stairs');
 assert.equal(stairs.length,2);
 for(const s of stairs){assert.equal(s.targetScene,null);assert.equal(s.interactive,false);assert.ok(/2층/.test(s.name));}
 assert.equal(furniture('electric').some(o=>o.pad),false,'오르는 판(상호작용)이 없다 — 못 올라간다');
 const s=createState('electric');Object.assign(s.player,{x:28,y:16});
 assert.ok(!interactionCandidates(s).some(o=>o.type==='stairs'));
});

test('4 · 전기전자과 exits: 아래 가운데 = 우측, 위 가운데 = 좌측(같은 통로), 왼쪽 위 = 도로 쪽 현관, 오른쪽 끝 = 후면',()=>{
 const e=id=>WING_FLOORS.electric.exits.find(x=>x.doorId===id);
 assert.equal(e('electric:right').side,'e');assert.equal(e('electric:left').side,'w');assert.equal(e('electric:right').at,e('electric:left').at);
 assert.equal(e('electric:left-front').side,'w');assert.ok(e('electric:left-front').at>room('electric','음악실').y,'도로 쪽(남쪽) 끝');
 assert.equal(e('electric:back').side,'n');
 assert.ok(reachable('electric',e('electric:right').spawn,e('electric:left').spawn),'우측 → 좌측 출입구로 곧게 이어진다');
});

test('5 · both buildings: walk in through any entrance, reach every room and leave through every exit',()=>{
 for(const scene of ['architecture','electric']){
  const b=building(scene);
  for(const door of b.doors){
   const s=createState('machine');enterBuilding(s,scene,door.id);
   assert.deepEqual({x:s.player.x,y:s.player.y},wingSpawn(door.id));assert.equal(solid(s.player,scene),false,door.id);
   for(const r of wingFloor(scene).rooms.filter(r=>!r.closed&&r.doors.length))assert.ok(reachable(scene,s.player,doorInner(r,r.doors[0],5)),`${door.id} → ${r.name}`);
   for(const e of wingFloor(scene).exits)assert.ok(reachable(scene,s.player,e.spawn),`${door.id} → ${e.doorId}`);
  }
  for(const e of wingFloor(scene).exits){
   const s=createState('machine');enterBuilding(s,scene,e.doorId);
   const exit=nearest(s);assert.equal(exit?.doorId,e.doorId,`${e.doorId} 바로 안쪽에서 F 는 그 출입구`);
   leaveBuilding(s,exit.doorId);const door=b.doors.find(d=>d.id===e.doorId);
   assert.deepEqual({x:s.player.x,y:s.player.y},{x:door.x,y:door.y});
  }
 }
});

test('6 · rooms are empty (walls · doors · name plates only); closed cells cannot be entered',()=>{
 for(const scene of ['architecture','electric']){
  assert.deepEqual(furniture(scene).filter(o=>!['wall','exit','stairs'].includes(o.type)),[],'집기 없음');
  assert.ok(wingFloor(scene).rooms.every(r=>r.empty));
 }
 const closet=wingFloor('architecture').rooms.find(r=>r.closed);
 assert.ok(solid({x:closet.x+closet.w/2,y:closet.y+closet.d/2},'architecture'));
 assert.deepEqual(sceneBounds('architecture'),{w:113,d:353});assert.deepEqual(sceneBounds('electric'),{w:105,d:375});
});

test('7 · students stand in practice rooms or the corridor, never inside a wall',()=>{
 for(const scene of ['architecture','electric'])for(let i=0;i<12;i++)for(const br of [false,true]){
  const p=wingSpot(scene,i,br);assert.equal(solid(p,scene,1.1),false,`${scene} ${i} ${br}`);
 }
});

test('8 · quest guide leads to the office door first, then to the teacher',()=>{
 const s=createState('architecture');s.quests.homeroom=true;s.scene='architecture';
 const t=representativeNPCs().find(n=>n.id==='tour-architecture');s.npcs=[{...t}];
 Object.assign(s.player,wingSpawn('architecture:back'));
 const office=room('architecture','건축디자인과 교사연구실'),g=questGuideTarget(s);
 assert.equal(g.npc.id,'tour-architecture');assert.ok(!inside(office,g),'먼저 교사연구실 문 앞');
 Object.assign(s.player,{x:95,y:310});const g2=questGuideTarget(s);assert.deepEqual({x:g2.x,y:g2.y},{x:t.homeX,y:t.homeY});
});

test('9 · 본관 3층: top row and bottom row follow the plan, and stack on floor two',()=>{
 const F=mainFloor('main-3'),F2=mainFloor('main-2');
 const east=F.rooms.filter(r=>r.side==='east').sort((a,b)=>a.y-b.y).map(r=>r.name);
 assert.deepEqual(east,['자기과 2-2','자기과 2-1','전기과 2-2','전기과 2-1','동편 계단','토목과 2-2','토목과 2-1','학년부','건디과 2-1','건디과 3-1','휴게실(남)','전기과 3-2','전기과 3-1','자기과 3-2','자기과 3-1']);
 const at=(f,id)=>mainFurniture(f).find(o=>o.id===id&&!o.pad);
 const west=[...F.rooms.filter(r=>r.side==='west').map(r=>({name:r.name,y:r.y})),{name:'엘리베이터',y:at('main-3','elevator').y},{name:'계단',y:at('main-3','second-down').y},{name:'계단',y:at('main-3','front-down').y}].sort((a,b)=>a.y-b.y).map(o=>o.name);
 assert.deepEqual(west,['화장실','화장실','엘리베이터','화장실','정보과','계단','화장실','계단']);
 const same=(a,b)=>assert.deepEqual([a.y,a.d],[b.y,b.d]);
 same(F.rooms.find(r=>r.name==='동편 계단'),F2.rooms.find(r=>r.name==='동편 계단'));
 assert.deepEqual(at('main-3','elevator'),at('main-2','elevator'),'엘리베이터는 2층과 같은 자리');
 assert.equal(at('main-3','second-down').y,at('main-2','third-up').y,'3층 중앙 계단은 2층 3층 계단 바로 위');
 for(const n of ['자기과 2-2','자기과 2-1','전기과 2-2','전기과 2-1']){const r=F.rooms.find(r=>r.name===n);assert.equal(r.kind,'classroom');}
 assert.equal(F.rooms.find(r=>r.name==='휴게실(남)').closed,true,'휴게실(남)은 닫힌 방');
 assert.equal(F.complete,true);
 assert.ok(mainFurniture('main-3').filter(o=>o.id.startsWith('jagi-2-2-desk')).length>=3,'교실에는 책상');
 assert.deepEqual(mainFurniture('main-3').filter(o=>o.id.startsWith('grade-office-')&&o.type!=='wall'),[],'학년부는 빈 방');
 assert.equal(mainFloor('main-2').rooms.find(r=>r.id==='tomok-2-1').name,'토목과 1-2','2층 토목과 2-1 → 1-2(사용자 지시)');
});

test('10 · all three staircases join floors two and three both ways, and every 3F room is reachable',()=>{
 const up=mainFurniture('main-2').filter(o=>o.type==='stairs'&&!o.pad&&o.targetScene==='main-3').map(o=>o.id).sort();
 assert.deepEqual(up,['east-up','front-up','third-up']);
 const down=mainFurniture('main-3').filter(o=>o.type==='stairs'&&!o.pad).map(o=>o.targetScene);
 assert.deepEqual(down,['main-2','main-2','main-2']);
 for(const o of mainFurniture('main-2').filter(o=>o.type==='stairs'&&!o.pad&&o.targetScene==='main-3')){
  assert.equal(solid(o.spawn,'main-3'),false,o.id);
  for(const r of mainFloor('main-3').rooms.filter(r=>!r.closed))assert.ok(reachable('main-3',o.spawn,r.inner),`${o.id} → ${r.name}`);
  for(const p of mainFurniture('main-3').filter(p=>p.pad))assert.ok(reachable('main-3',o.spawn,{x:p.x+p.w/2,y:p.y+p.d+2}),p.id);
 }
 for(const o of mainFurniture('main-3').filter(o=>o.type==='stairs'&&!o.pad))assert.equal(solid(o.spawn,'main-2'),false,o.id);
});

test('11 · old saves: 3F and the two buildings move to a safe spot once; new saves stay put',()=>{
 const entries=new Map(),saves=new SaveService(new LocalSaveRepository({getItem:k=>entries.get(k)||null,setItem:(k,v)=>entries.set(k,v)}));
 const third=createState('civil');third.scene='main-3';third.player.x=74;third.player.y=72;
 entries.set('chungju-school-week:v1:0',JSON.stringify({savedAt:'old',mainLayout:85,state:third}));
 const a=saves.load(0);assert.deepEqual([a.player.x,a.player.y],[26,355]);
 const arch=createState('civil');arch.slot=1;arch.scene='architecture';arch.player.x=55;arch.player.y=76;arch.returnEntrance={buildingId:'architecture',doorId:'architecture:back'};
 entries.set('chungju-school-week:v1:1',JSON.stringify({savedAt:'old',mainLayout:85,state:arch}));
 const b=saves.load(1);assert.deepEqual({x:b.player.x,y:b.player.y},wingSpawn('architecture:back'));
 b.player.x=91;b.player.y=190;saves.save(b);assert.equal(JSON.parse(entries.get('chungju-school-week:v1:1')).mainLayout,MAIN_LAYOUT);
 const c=saves.load(1);assert.deepEqual([c.player.x,c.player.y],[91,190],'새 저장 파일은 그대로');
});
