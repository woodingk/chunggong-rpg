// Revision 103 · 자동화기계과 우측 출입구 로비(사진 1) · 카페 '북부권 미래직업체험관'(사진 2 ~ 4) · 동쪽 후면 출입구와 데크(사진 5).
import test from 'node:test';
import assert from 'node:assert/strict';
import {building,solid,furniture,enterBuilding,leaveBuilding,sceneBounds,transitionInterior,GATE} from '../src/world.js';
import {wingFloor,wingSpawn,doorFront} from '../src/wing-interior.js';
import {CAMPUS_PROPS} from '../src/campus-props.js';
import {MACHINE_ANNEX} from '../src/facade-art.js';
import {createState} from '../src/state.js';
import {nearest,interact} from '../src/interactions.js';
import {findPath} from '../src/npc.js';
import {SaveService,LocalSaveRepository} from '../src/save.js';

const room=id=>wingFloor('machine').rooms.find(r=>r.id===id);
const rows=()=>furniture('machine');
const inRoom=(o,r)=>o.x>=r.x-.01&&o.x+o.w<=r.x+r.w+.01&&o.y>=r.y-.01&&o.y+o.d<=r.y+r.d+.01;
const prop=id=>CAMPUS_PROPS.find(o=>o.id===id);
function flood(scene,start){
 const b=sceneBounds(scene),seen=new Set([start.join(',')]),q=[start];
 while(q.length){const [x,y]=q.shift();for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=nx+','+ny;if(nx<0||ny<0||nx>b.w||ny>b.d||seen.has(k)||solid({x:nx,y:ny},scene))continue;seen.add(k);q.push([nx,ny]);}}
 return seen;
}

test('1 · 우측 출입구 로비(사진 1): 합판 수납장 · 가운데 검은 철제 테이블 · 벤치 · 검은 프레임과 노란 포인트 · 카트(사용자: 둘 다)',()=>{
 const lobby=room('lobby'),types=rows().filter(o=>inRoom(o,{...lobby,w:lobby.w+1})).map(o=>o.type);   // 프레임은 로비 동쪽 열린 면(x 80) 위
 for(const t of ['mc-storage','mc-blacktable','mc-blackbench','mc-lobbyframe','mc-cart'])assert.ok(types.includes(t),t);
 assert.equal(rows().some(o=>o.type==='mc-panel'||o.type==='mc-stand'),false,'예전 목재 벽 판 · 안내 스탠드는 없앴다');
 const table=rows().find(o=>o.id==='lobby-table');assert.ok(Math.abs(table.x+table.w/2-(lobby.x+lobby.w/2))<5,'테이블은 로비 가운데쯤');
 const fb=room('field-b');assert.equal(solid(doorFront(fb,fb.doors[0],4),'machine'),false,'현장교실 문 앞이 막히지 않는다');
 const right=wingFloor('machine').exits.find(e=>e.doorId==='machine:right');assert.ok(right.at>lobby.y&&right.at<lobby.y+lobby.d,'들어오면 로비');
});

const zone=(o,x0,y0,x1,y1)=>o.x>=x0-.01&&o.x+o.w<=x1+.01&&o.y>=y0-.01&&o.y+o.d<=y1+.01;
test('2 · 카페(Revision 105 · 사용자 색 표시 · 사진 2 ~ 8): 기능별 구역',()=>{
 const cafe=room('cafe'),f=rows(),ofType=(t,box)=>f.filter(o=>o.type===t&&(!box||zone(o,...box)));
 // 빨강: 서쪽 벽 빔 스크린 → 투명 의자 7 개 원 + 티테이블 → 긴 흰 테이블(짧게, 스크린을 향해 동서 방향)
 const screen=ofType('mc-screen-w')[0];assert.ok(screen&&screen.x<1,'서쪽 벽 빔 스크린');
 assert.equal(ofType('mc-clearchair').length,7);const tea=ofType('mc-teatable')[0];assert.ok(tea);
 const chairs=ofType('mc-clearchair').map(o=>Math.hypot(o.x+o.w/2-(tea.x+tea.w/2),o.y+o.d/2-(tea.y+tea.d/2)));assert.ok(Math.max(...chairs)-Math.min(...chairs)<.5,'원형');
 const long=f.filter(o=>o.id.startsWith('cafe-long-')&&o.type==='mc-whitetable'),x0=Math.min(...long.map(o=>o.x)),x1=Math.max(...long.map(o=>o.x+o.w));
 assert.ok(x1-x0<=30&&x0>tea.x+tea.w,'긴 테이블은 짧게, 원형 의자 뒤');assert.ok(screen.y<tea.y&&tea.y+tea.d<screen.y+screen.d,'스크린 → 의자 원 → 테이블이 한 줄');
 // 검정: 계단실 벽에 붙은 가로 배치 부스 — 유리 칸막이 둘 · 흰 테이블 셋
 const booths=f.filter(o=>o.id.startsWith('cafe-booth-table'));assert.equal(booths.length,3);
 assert.equal(new Set(booths.map(o=>o.y)).size,1,'가로로 나란히');assert.ok(booths.every(o=>o.y>80&&o.x+o.w<45));
 assert.equal(new Set(f.filter(o=>o.id.startsWith('cafe-booth-glass')).map(o=>o.x)).size,2,'유리 칸막이 둘');
 assert.ok(f.filter(o=>o.id.startsWith('cafe-booth-chair')).length>=12,'파란 의자');
 // 파랑: 후면 출입구 앞 복도형 동선 — 창가 바 · 낮은 살 칸막이 · 높은 살 벽
 for(const id of ['cafe-wbar-1','cafe-slat-low','cafe-slat-high-1'])assert.ok(f.some(o=>o.id===id),id);
 // 보라: ㄴ자 커피 바 — 벽돌 벽 · 뒤 카운터 기계 · ㄴ자 카운터
 const ctr=ofType('mc-counter');assert.ok(ctr.some(o=>o.axis==='y')&&ctr.some(o=>o.axis==='x'),'ㄴ자');
 assert.deepEqual(new Set(ofType('mc-coffeeback').map(o=>o.kind)),new Set(['fridge','machine','water']));assert.ok(ofType('mc-brickwall').length>=2);
 // 하늘: 해먹 의자 6 · 갈색 테이블 · 뒤 계단형 좌석
 assert.equal(ofType('mc-hammock').length,6);assert.equal(ofType('mc-browntable').length,1);
 const bl=ofType('mc-bleacher');assert.ok(Math.min(...bl.map(o=>o.y))>ofType('mc-browntable')[0].y,'라운지 뒤 계단형 좌석');
 // 노랑: 실내 테라스 없음 · 동쪽 벽 큰 유리 접이문
 assert.equal(f.some(o=>o.id.startsWith('cafe-terrace')),false,'실내 테라스는 없앴다');
 const fold=ofType('mc-foldwall');assert.ok(fold.length&&fold.every(o=>o.x+o.w>=cafe.w-1.5&&o.solid),'동쪽 벽 유리 접이문(드나들지 않음)');
 // 전 구역 연결
 const seen=flood('machine',[92,232]),b=sceneBounds('machine');
 for(let y=0;y<=b.d;y++)for(let x=0;x<=b.w;x++)if(!solid({x,y},'machine'))assert.ok(seen.has(x+','+y),`(${x},${y}) 고립`);
});

test('3 · 후면 출입구: 북쪽 벽 서쪽 끝 쪽(사용자 "문" 표시) · 드나든다',()=>{
 const b=building('machine'),door=b.doors.find(d=>d.id==='machine:back');
 assert.equal(door.side,'back');assert.equal(door.y,b.y-5);assert.ok(door.x<b.x+b.w*.25,'서쪽 끝 쪽');
 assert.equal(door.label,'북부권 미래직업체험관');
 const e=wingFloor('machine').exits.find(e=>e.doorId==='machine:back');
 assert.equal(e.side,'n');assert.ok(Math.abs(b.x+e.at/wingFloor('machine').w*b.w-door.x)<1,'실내 출구와 캠퍼스 문이 같은 자리');
 for(const id of ['machine:back','machine:back-east']){
  const dd=b.doors.find(d=>d.id===id),s=createState('machine');s.scene='campus';enterBuilding(s,'machine',id);
  assert.deepEqual({x:s.player.x,y:s.player.y},wingSpawn(id));assert.equal(solid(s.player,'machine'),false);
  const exit=rows().find(o=>o.type==='exit'&&o.doorId===id);Object.assign(s.player,{x:exit.x+exit.w/2,y:exit.y+exit.d+2});
  const t=nearest(s);assert.equal(t.doorId,id);
  interact(s,t,{transition:(i,d)=>leaveBuilding(s,d),ui:{}});
  assert.deepEqual({scene:s.scene,x:s.player.x,y:s.player.y},{scene:'campus',x:dd.x,y:dd.y});
  assert.ok(findPath({...GATE},dd).length>0,id+' 까지 교문에서 걸어서 간다');
 }
});

test('4 · 연두: 카페 북동쪽 작은 문 → 계단실(2층 계단 · 바깥 출입구)',()=>{
 const hall=room('stair-east');assert.ok(hall,'계단실');assert.equal(hall.doors.length,1);assert.equal(hall.doors[0].side,'s','카페 쪽 작은 문');
 const pad=rows().find(o=>o.id==='stair-east-up-pad');assert.equal(pad.targetScene,'machine-2');
 const s=createState('machine');s.scene='machine';Object.assign(s.player,{x:pad.x+pad.w/2,y:pad.y+pad.d+2});
 assert.equal(solid(s.player,'machine'),false);assert.equal(nearest(s)?.type,'stairs');
 interact(s,nearest(s),{changeFloor:(sc,sp)=>transitionInterior(s,sc,sp),ui:{}});assert.equal(s.scene,'machine-2');assert.equal(solid(s.player,'machine-2'),false);
 const ex=wingFloor('machine').exits.find(e=>e.doorId==='machine:back-east');assert.ok(ex.at>hall.x&&ex.at<hall.x+hall.w&&ex.side==='n','바깥 출입구는 계단실 북쪽 벽');
 // Revision 106 · 작은 문은 바깥 출입구와 일직선(같은 x), 회색 철문 · 예전 문 자리는 붉은 벽돌 / 계단은 반시계 90° — 커피 바(서쪽) 쪽으로 오른다
 assert.equal(hall.doors[0].at,ex.at,'카페 쪽 문 · 바깥 출입구 일직선');assert.equal(hall.doors[0].metal,true,'철문');
 assert.ok(rows().some(o=>o.type==='mc-metaldoor'&&o.solid!==false)&&rows().some(o=>o.type==='mc-metalframe'),'열린 철문짝 · 문틀(비상구 표지)');
 const brick=rows().find(o=>o.id==='cafe-hall-brick-w');assert.ok(brick.x<=77&&brick.x+brick.w>=85&&brick.x+brick.w<=hall.doors[0].at-hall.doors[0].h,'예전 문 자리(x 77 ~ 85)는 벽돌, 새 문은 비운다');
 const st=wingFloor('machine').stairs.find(o=>o.id==='stair-east-up'),bar=rows().find(o=>o.id==='cafe-counter-w');
 assert.equal(st.dir,'-x');assert.equal(st.mouth,'+x');assert.ok(bar.x<st.x,'오르는 쪽(서쪽)에 커피 바');
 for(let y=hall.y+hall.d+3;y>=4;y--)assert.equal(solid({x:ex.at,y},'machine'),false,`문 → 바깥 출입구 곧장 (y ${y})`);
 const p2=createState('machine');p2.scene='machine';Object.assign(p2.player,{x:ex.at,y:6});assert.equal(nearest(p2)?.doorId,'machine:back-east','출입구 앞에서는 출입구');
 const outdeck=prop('machine-cafe-deck'),solar=prop('machine-solar');assert.ok(outdeck&&solar,'테라스는 바깥(데크 · 태양광 차양)');
});

test('5 · 예전 저장 파일의 자동화기계과 안 위치는 들어온 출입구 안쪽으로',()=>{
 const entries=new Map(),saves=new SaveService(new LocalSaveRepository({getItem:k=>entries.get(k)||null,setItem:(k,v)=>entries.set(k,v)}));
 const old=createState('machine');old.scene='machine';old.player.x=97;old.player.y=41;old.returnEntrance={buildingId:'machine',doorId:'machine:back'};
 entries.set('chungju-school-week:v1:0',JSON.stringify({savedAt:'old',mainLayout:104,state:old}));
 const a=saves.load(0);assert.deepEqual({x:a.player.x,y:a.player.y},wingSpawn('machine:back'));assert.equal(solid(a.player,'machine'),false);
});

test('6 · 취업지원부 주차 차량과 겹친 나무는 옮겼다(사용자 지시) — 어떤 차 · 막힌 시설과도 겹치지 않는다',async()=>{
 const {TREES}=await import('../src/terrain.js');
 assert.equal(TREES.some(t=>t.x===352&&t.y===206),false,'예전 자리(352,206)에 나무가 없다');
 assert.ok(TREES.some(t=>t.x===372&&t.y===201),'비막이 동쪽 나무 줄(x 372)로');
 for(const car of CAMPUS_PROPS.filter(o=>o.type==='car'))for(const t of TREES)assert.ok(!(t.x>=car.x-2&&t.x<=car.x+car.w+2&&t.y>=car.y-2&&t.y<=car.y+car.d+2),`나무 (${t.x},${t.y}) × ${car.id}`);
});
