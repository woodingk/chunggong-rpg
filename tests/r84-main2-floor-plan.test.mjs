// Revision 84 · 본관 2층을 '2F 본관 비상대피안내도' 기준으로 다시 배치.
// 앵커(본교무실 · 중앙 계단)는 모양과 서로의 위치를 그대로 두고, 안내도의 방 · 계단 · 엘리베이터를 같은 순서로 놓는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mainFloor,solid,furniture} from '../src/world.js';
import {mainFurniture,westWallCollisionRuns,MAIN2_SHIFT,MAIN2_R85,MAIN_LAYOUT} from '../src/main-interior.js';
import {createState} from '../src/state.js';
import {SaveService,LocalSaveRepository} from '../src/save.js';
import {representativeNPCs} from '../src/npc.js';
import {readFileSync} from 'node:fs';

const F=mainFloor('main-2');
const room=name=>F.rooms.find(r=>r.name===name);
const at=id=>mainFurniture('main-2').find(o=>o.id===id);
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

test('1 · the run of rooms along the playground side follows the floor plan left → right',()=>{
 const east=F.rooms.filter(r=>r.side==='east').sort((a,b)=>a.y-b.y).map(r=>r.name);
 assert.deepEqual(east,['자기과 1-2','자기과 1-1','전기과 1-2','전기과 1-1','동편 계단','멀티미디어실','방송실','보건실','본교무실','여자휴게실','콘텐츠실','드림스튜디오','건디과 1-1','토목과 1-2','토목과 1-1']);
 const rows=F.rooms.filter(r=>r.side==='east').sort((a,b)=>a.y-b.y);
 for(let i=1;i<rows.length;i++)assert.ok(rows[i].y>=rows[i-1].y+rows[i-1].d-.01,`${rows[i-1].name} 와 ${rows[i].name} 가 겹치지 않는다`);
 for(const r of F.rooms)assert.ok(r.y>=0&&r.y+r.d<=F.d&&r.x>=0&&r.x+r.w<=F.w,`${r.name} 는 2층 안에 있다`);
});

test('2 · the window-wall side (plan bottom row) keeps the plan order of toilets, elevator, archive and stairs',()=>{
 const items=[
  ...F.rooms.filter(r=>r.side==='west').map(r=>({name:r.name,y:r.y})),
  {name:'엘리베이터',y:at('elevator').y},
  {name:'중앙 계단',y:at('central-down').y},{name:'3층 계단',y:at('third-up').y},{name:'정문 계단',y:at('front-down').y}
 ].sort((a,b)=>a.y-b.y).map(o=>o.name);
 assert.deepEqual(items,['화장실','화장실','엘리베이터','화장실','자료보관실','중앙 계단','3층 계단','화장실','정문 계단']);
 for(const r of F.rooms.filter(r=>r.side==='west'))assert.equal(r.x+r.w,F.wx,`${r.name} 문면은 창문 벽 라인`);
 assert.equal(F.lobbies.length,0,'안내도에 없는 2층 계단홀은 두지 않는다');
});

test('3 · anchors: faculty room and central stair keep their shape (Revision 85: the stair now faces the girls lounge)',()=>{
 const f=room('본교무실'),c=at('central-down'),t=at('third-up');
 assert.deepEqual({x:f.x,y:f.y,w:f.w,d:f.d,doorY:f.doorY,kind:f.kind,side:f.side},{x:46,y:85+MAIN2_SHIFT,w:62,d:62,doorY:85+MAIN2_SHIFT+62*.65,kind:'office',side:'east'});
 assert.deepEqual({x:c.x,y:c.y,w:c.w,d:c.d,dir:c.dir,mouth:c.mouth,target:c.targetScene,spawn:c.spawn},{x:0,y:96+MAIN2_SHIFT+MAIN2_R85.by,w:14,d:18,dir:'+x',mouth:'+x',target:'main',spawn:{x:56,y:390}});
 assert.deepEqual({x:t.x,y:t.y,w:t.w,d:t.d,dir:t.dir,mouth:t.mouth,target:t.targetScene},{x:0,y:122+MAIN2_SHIFT+MAIN2_R85.by,w:14,d:18,dir:'-x',mouth:'+x',target:'main-3'});
 const lounge=room('여자휴게실');
 assert.ok(Math.abs((c.y+c.d/2)-(lounge.y+lounge.d/2))<1,'중앙 계단 가운데 = 여자휴게실 가운데(Revision 85)');
 assert.equal(t.y-c.y,26,'3층 계단은 예전처럼 중앙 계단 옆');
 // Revision 87: 본교무실 집기는 사용자 요청으로 모두 뺐다(나중에 실제 배치를 직접 정함)
 assert.deepEqual(furniture('main-2').filter(o=>o.id.startsWith('faculty-')&&o.type!=='wall'),[]);
 // 1층 중앙 계단 · 3층 계단에서 올라오면 예전과 같은 상대 자리(중앙 계단 앞)에 선다
 const up=furniture('main').find(o=>o.id==='central-up'&&!o.pad),down3=furniture('main-3').find(o=>o.id==='second-down'&&!o.pad);
 assert.deepEqual(up.spawn,{x:26,y:c.y+10});assert.deepEqual(down3.spawn,{x:26,y:t.y+10});
});

test('4 · every room, stair landing and the elevator front connect to every staircase arrival',()=>{
 const arrivals=['main','main-3'].flatMap(s=>furniture(s).filter(o=>o.type==='stairs'&&!o.pad&&o.targetScene==='main-2').map(o=>o.spawn));
 assert.equal(arrivals.length,6);   // Revision 91: 3층 정문 · 동편 계단도 2층과 이어진다
 for(const a of arrivals){
  assert.equal(solid(a,'main-2'),false);
  for(const r of F.rooms)assert.ok(reachable('main-2',a,r.inner),`${r.name} (${a.x},${a.y})`);
  for(const p of mainFurniture('main-2').filter(o=>o.pad))assert.ok(reachable('main-2',a,{x:p.x+p.w/2,y:p.y+p.d+2}),p.id);
 }
});

test('5 · doors are the only way through room walls; the window wall is closed except west room doors',()=>{
 const doors=F.rooms.filter(r=>r.side==='west').map(r=>[r.doorY-6,r.doorY+6]);
 const inDoor=y=>doors.some(([a,b])=>y>a-2&&y<b+2);
 for(let y=0;y<F.d;y+=.25){if(inDoor(y))continue;for(const x of [F.wx-1,F.wx-.5,F.wx])assert.ok(solid({x,y},'main-2'),`창문 벽 x${x} y${y}`);}
 assert.deepEqual(westWallCollisionRuns(F).length,doors.length+1);
 // 동쪽 방은 문 밖 x 46 벽선이 막혀 있다(계단실만 열림)
 for(const r of F.rooms.filter(r=>r.side==='east')){
  const open=r.open?[[r.y+1.5,r.y+r.d]]:[[r.doorY-6,r.doorY+6]];
  for(let y=r.y+.5;y<r.y+r.d;y+=.5){if(open.some(([a,b])=>y>a-2&&y<b+2))continue;assert.ok(solid({x:46.5,y},'main-2'),`${r.name} 벽 y${y}`);}
 }
});

test('6 · furniture stays inside its own room and never blocks the doorway',()=>{
 for(const r of F.rooms){
  const items=furniture('main-2').filter(o=>o.id.startsWith(r.id+'-')&&o.type!=='wall'||(o.id==='nurse'&&r.kind==='health'));
  for(const o of items)assert.ok(o.x>=r.x&&o.x+o.w<=r.x+r.w&&o.y>=r.y+1.5&&o.y+o.d<=r.y+r.d,`${o.id} 는 ${r.name} 안`);
  assert.equal(solid(r.inner,'main-2'),false,`${r.name} 문 안쪽에 설 수 있다`);
 }
 assert.ok(furniture('main-2').filter(o=>o.id.startsWith('classroom-1-desk')).length>=3,'담임 교실에는 책상이 있다');
});

test('7 · homeroom teacher stands in 전기과 1-2, faint wakes up in the new 보건실',()=>{
 const home=representativeNPCs().find(n=>n.id==='homeroom'),r=room('전기과 1-2');
 assert.equal(r.id,'classroom-1');assert.equal(home.homeScene,'main-2');
 assert.ok(home.homeX>r.x&&home.homeX<r.x+r.w&&home.homeY>r.y&&home.homeY<r.y+r.d,'담임 선생님은 전기과 1-2 안');
 assert.equal(solid({x:home.homeX,y:home.homeY},'main-2'),false);
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 const m=main.match(/s\.scene='main-2';Object\.assign\(s\.player,\{x:([\d.]+),y:([\d.]+),/);
 const p={x:+m[1],y:+m[2]},nurse=room('보건실');
 assert.ok(p.y>nurse.y&&p.y<nurse.y+nurse.d&&p.x>nurse.x,'기절하면 보건실에서 깨어난다');
 assert.equal(solid(p,'main-2'),false);
 assert.ok(furniture('main-2').some(o=>o.type==='nurse'&&o.y>=nurse.y&&o.y+o.d<=nurse.y+nurse.d),'보건실 침대도 보건실 안');
});

test('8 · old saves on floor two are moved to the new coordinates once; new saves are left alone',()=>{
 const entries=new Map(),saves=new SaveService(new LocalSaveRepository({getItem:k=>entries.get(k)||null,setItem:(k,v)=>entries.set(k,v)}));
 const old=createState('electric');old.scene='main-2';old.player.x=30;old.player.y=106;   // 예전 중앙 계단 앞
 old.npcs=[{id:'homeroom',scene:'main-2',x:74,y:186,homeScene:'main-2',homeX:74,homeY:186,static:true,path:[]}];
 entries.set('chungju-school-week:v1:0',JSON.stringify({savedAt:'old',state:old}));
 const loaded=saves.load(0);
 assert.deepEqual([loaded.player.x,loaded.player.y],[30,106+MAIN2_SHIFT+MAIN2_R85.by],'예전 2층 중앙 계단 앞 → 지금의 중앙 계단 앞');
 assert.deepEqual([loaded.npcs[0].homeX,loaded.npcs[0].homeY],[74,83],'담임 선생님 자리는 새 정의');
 saves.save(loaded);assert.equal(JSON.parse(entries.get('chungju-school-week:v1:0')).mainLayout,MAIN_LAYOUT);
 const again=saves.load(0);assert.deepEqual([again.player.x,again.player.y],[30,106+MAIN2_SHIFT+MAIN2_R85.by],'새 저장 파일은 다시 옮기지 않는다');
 // 옮긴 자리가 새 벽에 걸리면 중앙 계단 앞에 세운다
 const stuck=createState('civil');stuck.scene='main-2';stuck.player.x=47;stuck.player.y=72-MAIN2_SHIFT+.5;  // 새 좌표에서 전기과 1-2 칸막이 위
 entries.set('chungju-school-week:v1:1',JSON.stringify({savedAt:'old',state:{...stuck,slot:1}}));
 assert.ok(solid({x:47,y:72.5},'main-2'));const fixed=saves.load(1);assert.equal(solid(fixed.player,'main-2'),false);assert.deepEqual([fixed.player.x,fixed.player.y],[26,106+MAIN2_SHIFT+MAIN2_R85.by]);
 // 1층 · 캠퍼스 저장 파일은 그대로
 const campus=createState('civil');campus.slot=2;entries.set('chungju-school-week:v1:2',JSON.stringify({savedAt:'old',state:campus}));
 assert.deepEqual(saves.load(2).player,campus.player);
});

test('9 · floor three keeps its own placeholder; floor two is complete without the 준비 중 wall',()=>{
 assert.equal(F.complete,true);assert.equal(mainFloor('main-3').complete,true);   // Revision 91: 3층도 안내도대로 완성
 assert.equal(mainFloor('main').rooms.length,15,'1층은 그대로');
});
