import test from 'node:test';
import assert from 'node:assert/strict';
import {mainFloor,sceneBounds,sceneName,solid,furniture,moveBody,enterBuilding,leaveBuilding,transitionInterior} from '../src/world.js';
import {mainFurniture,WX} from '../src/main-interior.js';
function reachable(scene,start,target){
 const queue=[start],seen=new Set(),step=2;
 for(let i=0;i<queue.length;i++){
  const p=queue[i];if(Math.hypot(p.x-target.x,p.y-target.y)<4)return true;
  for(const [dx,dy] of [[step,0],[-step,0],[0,step],[0,-step]]){
   const n={x:p.x+dx,y:p.y+dy},key=n.x+','+n.y;
   if(!seen.has(key)&&!solid(n,scene)){seen.add(key);queue.push(n);}
  }
 }
 return false;
}
test('main floors keep named ordered spaces and distinct bounds',()=>{
 assert.deepEqual(mainFloor('main').rooms.map(r=>r.name),['택배 보관실','문서실','학생부','평가실','회의실','교직원 여자화장실','행정실','교직원 남자화장실','인쇄실','교장실','교육정보부','늘푸른2반','늘푸른1반','화장실','도서관']);
 assert.equal(mainFloor('main-2').rooms.length,20);assert.equal(mainFloor('main-3').rooms.length,20);   // Revision 91: 3층 안내도
 assert.equal(sceneName('main-2'),'본관 2층');assert.equal(sceneBounds('main').d,700);
 assert.ok(solid({x:30,y:710},'main'));assert.ok(!solid({x:30,y:660},'main'));
});
test('corridor keeps the requested room identities and sides',()=>{
 const rooms=Object.fromEntries(mainFloor('main').rooms.map(r=>[r.name,r]));
 assert.equal(rooms['평가실'].side,'east');
 assert.ok(rooms['평가실'].y>rooms['회의실'].y&&rooms['평가실'].y+rooms['평가실'].d<rooms['학생부'].y);
 assert.equal(rooms['도서관'].side,'north');                       // 복도 끝에서 정면으로 보이는 도서관
 assert.ok(rooms['도서관'].y<rooms['늘푸른1반'].y);
 assert.ok(rooms['늘푸른1반'].y<rooms['늘푸른2반'].y);              // 1반/2반 이름 위치 교체
 for(const name of ['교직원 여자화장실','인쇄실','교직원 남자화장실','화장실','택배 보관실'])assert.equal(rooms[name].side,'west');
 const wx=mainFloor('main').wx;
 for(const r of mainFloor('main').rooms.filter(r=>r.side==='west'))assert.equal(r.x+r.w,wx,'서쪽 방 문면은 창문과 같은 라인');
 for(const r of mainFloor('main').rooms)assert.ok(r.x>=0&&r.x+r.w<=112,'모든 방이 반듯한 건물 안에 들어간다');
 assert.ok(rooms['화장실'].y<rooms['늘푸른1반'].y+rooms['늘푸른1반'].d&&rooms['화장실'].y+rooms['화장실'].d>rooms['늘푸른1반'].y,'늘푸른1반 맞은편');
 assert.ok(rooms['교직원 남자화장실'].y<rooms['인쇄실'].y);          // 행정실 맞은편 · 남자화장실 다음 인쇄실
});
test('every main staircase has an explicit climbing direction',()=>{
 const stairs=furniture('main').filter(o=>o.type==='stairs'&&!o.pad);
 assert.equal(stairs.find(o=>o.id==='front-up').dir,'-x');          // 택배 보관실 옆, 사진 방향
 assert.equal(stairs.find(o=>o.id==='central-up').dir,'-x');        // 중앙현관 좌측 입구 자리의 계단
 assert.equal(stairs.find(o=>o.id==='east-up').dir,'+x');           // 동편 계단도 사진대로 뒤집는다
});
test('all main ground-floor rooms and stairs connect to entrance corridor',()=>{
 const start={x:36,y:678};
 for(const r of mainFloor('main').rooms)assert.ok(reachable('main',start,r.inner),r.name);
 // 계단은 막혀 있으므로 도달해야 하는 곳은 계단 앞 상호작용 판이다.
 for(const o of furniture('main').filter(o=>o.type==='exit'||o.pad))assert.ok(reachable('main',start,{x:o.x+o.w/2,y:o.y+o.d+2}),o.id);
 assert.ok(solid({x:46,y:600},'main'),'room wall blocks walking through plaster');
});
test('stairs are reversible and every landing is open',()=>{
 for(const scene of ['main','main-2','main-3'])for(const stair of furniture(scene).filter(o=>o.type==='stairs')){
  assert.ok(!solid(stair.spawn,stair.targetScene),stair.id);
  const state={scene,player:{x:30,y:30,path:[{x:90,y:90}]},returnEntrance:{buildingId:'main',doorId:'main:right'}};
  assert.equal(transitionInterior(state,stair.targetScene,stair.spawn),true);
  assert.equal(state.scene,stair.targetScene);assert.deepEqual(state.player.path,[]);
  assert.equal(state.returnEntrance.doorId,'main:right');
  assert.ok(furniture(stair.targetScene).some(o=>o.type==='stairs'&&o.targetScene===scene));
 }
});
test('first-year homeroom and nurse can be reached from floor two landing',()=>{
 assert.ok(reachable('main-2',{x:26,y:484},{x:74,y:83}));     // 정문 계단 도착 → 전기과 1-2 담임 선생님(Revision 84)
 assert.ok(reachable('main-2',{x:26,y:484},{x:87,y:247}));    // → 보건실 기절 자리
 assert.ok(reachable('main-3',{x:26,y:355},{x:50,y:21.5}));   // Revision 91: 3층 중앙 계단 → 자기과 2-2
});
test('main exterior entrances land in corresponding lobbies and chosen exit wins',()=>{
 for(const doorId of ['main:front','main:right','main:left']){
  const state={scene:'campus',player:{}};enterBuilding(state,'main',doorId);
  assert.ok(!solid(state.player,'main'),doorId);
  transitionInterior(state,'main-2',{x:26,y:484});leaveBuilding(state,'main:front');
  assert.equal(state.scene,'campus');assert.deepEqual(state.player,{x:499,y:472,path:[]});
 }
});

test('stairs sit inside the window wall line instead of sticking into the corridor',()=>{
 const main=mainFloor('main');
 for(const o of mainFurniture('main').filter(o=>o.type==='stairs'&&o.mouth==='+x')){
  assert.ok(o.x+o.w<=main.wx,`${o.id} 는 창문 벽 라인(x ${main.wx}) 안쪽에 들어가야 한다`);
  assert.ok(main.openings.some(([a,b])=>a<=o.y&&o.y+o.d<=b),`${o.id} 자리에 계단실 개구부가 있어야 한다`);
 }
 // Revision 84: 2층 창문 벽선이 x 14 로 옮겨져 서쪽 계단도 1층처럼 벽 안 계단실에 들어간다. 동편 계단은 안내도대로 운동장 쪽 계단실.
 const second=mainFloor('main-2');
 for(const o of mainFurniture('main-2').filter(o=>o.type==='stairs'&&!o.pad)){
  assert.ok(o.w<=14,`${o.id} 는 복도로 넓게 튀어나오지 않는다`);
  if(o.mouth==='+x'){
   assert.equal(o.x,0,`${o.id} 는 2층 서쪽 바깥벽에 바짝 붙는다`);
   assert.ok(o.x+o.w<=second.wx,`${o.id} 는 창문 벽 라인(x ${second.wx}) 안쪽`);
   assert.ok(second.openings.some(([a,b])=>a===o.y&&b===o.y+o.d),`${o.id} 자리에 계단 몸체와 같은 계단실 개구부`);
  }else assert.equal(o.x+o.w,108,`${o.id} 는 운동장 쪽 벽에 붙는다`);
 }
 for(const scene of ['main','main-2','main-3'])
  for(const o of mainFurniture(scene).filter(o=>o.type==='stairs'&&!o.pad))
   assert.ok(o.mouth,`${o.id} 는 복도를 향한 계단실 입구가 지정돼 있다`);
});

test('stairs block like a wall and are used from a separate trigger in front of them',()=>{
 for(const scene of ['main','main-2','main-3']){
  const all=mainFurniture(scene).filter(o=>o.type==='stairs');
  const bodies=all.filter(o=>!o.pad),pads=all.filter(o=>o.pad);
  assert.equal(bodies.length,pads.length,`${scene} 계단마다 상호작용 판이 하나씩`);
  for(const b of bodies){
   assert.equal(b.solid,true,`${b.id} 은 벽처럼 막혀 있다`);
   assert.equal(b.interactive,false,`${b.id} 자체로는 F 가 뜨지 않는다`);
   // 계단 발판 위 어디에도 서 있을 수 없다
   for(const t of [.1,.3,.5,.7,.9])for(const u of [.2,.5,.8])
    assert.ok(solid({x:b.x+b.w*t,y:b.y+b.d*u},scene),`${b.id} 내부(${t},${u})`);
   const pad=pads.find(p=>p.id===b.id+'-pad');
   assert.ok(pad,`${b.id} 의 상호작용 판`);
   assert.equal(pad.solid,false,'상호작용 판은 충돌을 만들지 않는다');
   assert.equal(pad.targetScene,b.targetScene);
   assert.deepEqual(pad.spawn,b.spawn);
   // 판이 대표하는 지점(= nearest 가 쓰는 좌표)은 계단 입구 바깥, 걸어갈 수 있는 복도다
   const spot={x:pad.x+pad.w/2,y:pad.y+pad.d+2};
   assert.equal(solid(spot,scene),false,`${b.id} 앞에 설 수 있다`);
   const m=b.mouth;
   if(m==='+x')assert.ok(spot.x>b.x+b.w,`${b.id} 판은 입구 바깥`);
   if(m==='-x')assert.ok(spot.x<b.x,`${b.id} 판은 입구 바깥`);
   if(m==='+y')assert.ok(spot.y>b.y+b.d,`${b.id} 판은 입구 바깥`);
   if(m==='-y')assert.ok(spot.y<b.y,`${b.id} 판은 입구 바깥`);
   const gap=Math.hypot(Math.max(b.x-spot.x,0,spot.x-(b.x+b.w)),Math.max(b.y-spot.y,0,spot.y-(b.y+b.d)));
   assert.ok(gap<=5,`${b.id} 판은 계단에서 ${gap} 밖에 있다 · 바로 앞이어야 한다`);
  }
 }
});

test('no walkable gap lets the player slip inside the corridor wall',()=>{
 const f=mainFloor('main'),doors=f.rooms.filter(r=>r.side==='west').map(r=>[r.doorY-6,r.doorY+6]);
 const inDoor=y=>doors.some(([a,b])=>y>a-2&&y<b+2);
 // 서쪽 벽 라인 위를 0.25 간격으로 훑어 문이 아닌 곳이 전부 막혀 있는지 본다
 for(let y=0;y<f.d;y+=.25){
  if(inDoor(y))continue;
  for(const x of [f.wx-1,f.wx-.5,f.wx,f.wx+.5,f.wx+1])
   assert.ok(solid({x,y},'main'),`벽 라인 x${x} y${y} 가 뚫려 있다`);
 }
 // 계단실 개구부는 계단 몸체와 같은 구간이어야 그림과 충돌이 어긋나지 않는다
 for(const o of mainFurniture('main').filter(o=>o.type==='stairs'&&o.mouth==='+x'))
  assert.ok(f.openings.some(([a,b])=>a===o.y&&b===o.y+o.d),`${o.id} 개구부가 계단과 정확히 겹친다`);
});

test('running or moving diagonally cannot push the player through a wall',()=>{
 // 걷기(5)/달리기(18) 한 프레임 이동량으로 벽 라인을 향해 계속 밀어 본다.
 // travel 만큼만 움직여 옆으로 흘러도 서쪽 방 문까지는 가지 않게 한다.
 const push=(start,travel)=>{
  for(const speed of [5,18])for(const [dx,dy] of [[-1,0],[-1,1],[-1,-1],[-1,.45],[-1,-.45]]){
   const body={...start},step=speed/60,m=Math.hypot(dx,dy);
   for(let i=0;i<Math.round(travel/step);i++)moveBody(body,dx/m*step,dy/m*step,'main');
   assert.ok(body.x>=WX,`(${start.x},${start.y}) 속도 ${speed} 방향 ${dx},${dy} → 벽 안 x=${body.x.toFixed(2)}`);
  }
 };
 push({x:30,y:376},12);    // 중앙 계단 입구 바로 앞 · 벽과 계단 사이를 파고든다
 push({x:30,y:644},12);    // 정문 계단 입구 바로 앞
 push({x:30,y:398},12);    // 중앙현관 좌측 유리문 앞
 push({x:30,y:560},40);    // 문이 없는 긴 벽 구간
});

test('staff toilets show only a door in the corridor, with no interior',()=>{
 const hidden=mainFloor('main').rooms.filter(r=>r.hidden);
 assert.deepEqual(hidden.map(r=>r.name),['교직원 여자화장실','교직원 남자화장실']);
 for(const r of hidden){
  assert.equal(furniture('main').filter(o=>o.id.startsWith(r.id+'-')&&['stall','basin'].includes(o.type)).length,0,`${r.name} 내부 집기 없음`);
  for(const id of ['partition','end'])
   assert.equal(furniture('main').find(o=>o.id===`${r.id}-${id}`).hidden,true,`${r.name} 칸막이는 그리지 않는다`);
 }
 assert.ok(mainFloor('main').rooms.find(r=>r.name==='화장실').hidden!==true,'학생 화장실은 그대로 둔다');
});

test('the central stair faces the girls lounge, the third-floor stair sits right beside it',()=>{
 const at=id=>mainFurniture('main-2').find(o=>o.id===id);
 // Revision 85(사용자 확인): 1층으로 가는 중앙 계단 바로 맞은편이 여자휴게실이다(Revision 25 · 84 의 '본교무실 앞'에서 바뀜).
 const lounge=mainFloor('main-2').rooms.find(r=>r.name==='여자휴게실'),c=at('central-down');
 assert.ok(c.y>=lounge.y&&c.y+c.d<=lounge.y+lounge.d,'중앙 계단은 여자휴게실 맞은편');
 assert.ok(at('central-down').y+at('central-down').d<=at('third-up').y,'두 계단이 나란히 붙어 있다');
 // Revision 84: 정문 · 동편 계단은 안내도 자리로 옮겼다.
 const room=name=>mainFloor('main-2').rooms.find(r=>r.name===name);
 const front=at('front-down'),east=at('east-down'),well=room('동편 계단'),tomok=room('토목과 1-1');
 assert.ok(front.y<tomok.y+tomok.d&&front.y+front.d>tomok.y,'정문 계단은 토목과 1-1 맞은편(안내도 오른쪽 끝 아랫줄)');
 assert.ok(east.y>=well.y&&east.y+east.d<=well.y+well.d&&east.x>=well.x,'동편 계단은 운동장 쪽 계단실 안');
 assert.ok(room('전기과 1-1').y<well.y&&well.y<room('멀티미디어실').y,'동편 계단실은 전기과 1-1 과 멀티미디어실 사이');
});

test('every floor transition still lands on walkable ground',()=>{
 for(const scene of ['main','main-2','main-3'])
  for(const o of mainFurniture(scene).filter(o=>o.type==='stairs')){
   assert.ok(mainFloor(o.targetScene),`${o.id} 의 목적지 층이 있다`);
   assert.equal(solid(o.spawn,o.targetScene),false,`${o.id} 도착 지점이 막혀 있지 않다`);
  }
});
