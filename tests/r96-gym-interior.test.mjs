// Revision 96 · 장성관(강당) 1층 — 비상대피안내도 · 실내 사진 기준 실내, 운동장으로 나가는 북쪽 출입구,
// 농구 3대3 을 강당에서 운동장 가운데 골대(남쪽면)로 이전.
import test from 'node:test';
import assert from 'node:assert/strict';
import {building,solid,furniture,enterBuilding,leaveBuilding,sceneBounds,GATE,moveBody} from '../src/world.js';
import {wingFloor,wingSpawn,GYM_COURTS} from '../src/wing-interior.js';
import {CAMPUS_PROPS} from '../src/campus-props.js';
import {SPORT_STARTS,HOOP,COURT_BOX,CHECK_LINE_Y} from '../src/sports-config.js';
import {createState} from '../src/state.js';
import {initSimulation} from '../src/simulation.js';
import {startSport,stopSport} from '../src/minigame.js';
import {nearest,interact,interactionCandidates} from '../src/interactions.js';
import {findPath} from '../src/npc.js';
import {SaveService,LocalSaveRepository} from '../src/save.js';
import {MAIN_LAYOUT} from '../src/main-interior.js';

const gym=()=>wingFloor('gym');
const inRect=(p,r)=>p.x>r.x&&p.x<r.x+r.w&&p.y>r.y&&p.y<r.y+r.d;

test('1 · 안내도 배치: 서쪽 현관로비 · 화장실 · 사무실, 동쪽 무대 · 방송실 · 락커룸, 가운데 큰 홀',()=>{
 const f=gym(),room=id=>f.rooms.find(r=>r.id===id);
 assert.deepEqual(sceneBounds('gym'),{w:f.w,d:f.d});
 assert.ok(f.w>=180&&f.d>=110,'예전 110×90 보다 넓은 강당');
 for(const id of ['toilet-a','toilet-b','lobby','office'])assert.ok(room(id).x===0&&room(id).x+room(id).w<=30,id+' 는 서쪽(안내도 위) 띠');
 for(const id of ['broadcast','locker'])assert.ok(room(id).x+room(id).w===f.w,id+' 는 동쪽(안내도 아래) 띠');
 assert.ok(room('toilet-a').y<room('lobby').y&&room('lobby').y<room('office').y,'북 → 남: 화장실 · 현관로비 · 사무실(안내도 오른쪽 → 왼쪽)');
 assert.ok(room('broadcast').y<room('locker').y,'방송실(북) · 락커룸(남)');
 const stage=furniture('gym').find(o=>o.id==='gym-stage');
 assert.ok(stage.x+stage.w===f.w&&stage.y>room('broadcast').y&&stage.y+stage.d<=room('locker').y,'무대는 동쪽 끝 가운데');
 assert.equal(solid({x:stage.x+stage.w/2,y:stage.y+stage.d/2},'gym'),true,'무대에는 올라가지 않는다');
 // 부속실은 문 · 명패만 있는 닫힌 방(사용자 결정)
 for(const r of f.rooms.filter(r=>r.id!=='lobby')){
  assert.equal(r.shut,true,r.name+' 닫힌 방');assert.equal(r.doors.length,1,r.name+' 문 하나');
  assert.equal(solid({x:r.x+r.w/2,y:r.y+r.d/2},'gym'),true,r.name+' 안으로 들어갈 수 없다');
 }
 assert.equal(room('lobby').open,'e','현관로비는 홀로 열려 있다');
});

test('2 · 홀: 배드민턴 코트 6면은 마루 위 빈 바닥이고, 벽가 비품은 통로를 막지 않는다',()=>{
 const f=gym();assert.equal(GYM_COURTS.length,6);
 for(const c of GYM_COURTS){
  assert.ok(c.x>=28&&c.x+c.w<=172&&c.y>=13&&c.y+c.d<=105,'코트는 홀 안 · 벽가 비품 띠 사이');
  for(let x=c.x+1;x<c.x+c.w;x+=3)for(let y=c.y+1;y<c.y+c.d;y+=3)assert.equal(solid({x,y},'gym'),false,`코트 (${x},${y})`);
 }
 const props=furniture('gym').filter(o=>o.type?.startsWith('gym-'));
 for(const o of props.filter(o=>o.solid&&o.id!=='gym-stage'))assert.ok(o.y+o.d<=13||o.y>=105,o.id+' 는 북쪽 · 남쪽 벽가에만');
 assert.ok(props.filter(o=>o.type==='gym-net').every(o=>!o.solid),'네트는 지나다닐 수 있다');
 assert.equal(furniture('gym').some(o=>o.type==='hoop'||/농구/.test(o.name||'')),false,'강당 안 농구 골대 없음');
});

test('3 · 출입: 현관(서쪽)과 운동장 쪽 문(북쪽) 모두 실제로 드나들 수 있다',()=>{
 const b=building('gym'),left=b.doors.find(d=>d.id==='gym:left'),back=b.doors.find(d=>d.id==='gym:back');
 assert.equal(b.door,left,'대표 문(정문 역할)은 그대로 현관');
 assert.equal(back.side,'back');assert.equal(back.y,b.y-5,'북쪽 벽 바깥');assert.ok(back.x<b.x+b.w*.3,'현관에 가까운 쪽(서쪽)');
 assert.equal(solid(back),false,'운동장 쪽 문 앞은 걸을 수 있다');
 // 운동장(북쪽)으로 걸어 나갈 수 있다
 const body={x:back.x,y:back.y};for(let i=0;i<80;i++)moveBody(body,0,-.25);assert.ok(body.y<back.y-15,'문 앞에서 북쪽(운동장)으로 걸어간다');
 for(const [doorId,spawn] of [['gym:left',{x:9,y:60}],['gym:back',{x:40,y:9}]]){
  const s=createState('machine');enterBuilding(s,'gym',doorId);
  assert.equal(s.scene,'gym');assert.deepEqual({x:s.player.x,y:s.player.y},spawn);assert.deepEqual(wingSpawn(doorId),spawn);
  assert.equal(solid(s.player,'gym'),false,doorId+' 안쪽 자리');
  const exit=furniture('gym').find(o=>o.type==='exit'&&o.doorId===doorId);
  Object.assign(s.player,{x:exit.x+exit.w/2,y:exit.y+exit.d+2});
  const target=nearest(s);assert.equal(target.doorId,doorId,doorId+' 출구가 가장 가깝다');
  interact(s,target,{transition:(id,d)=>{assert.equal(id,'campus');leaveBuilding(s,d);},ui:{}});
  const door=b.doors.find(d=>d.id===doorId);assert.equal(s.scene,'campus');assert.deepEqual({x:s.player.x,y:s.player.y},{x:door.x,y:door.y},'들어온 문으로 나간다');
 }
 // 교문에서 운동장 쪽 문까지 걸어서 간다
 assert.ok(findPath({...GATE},back).length>0);
});

test('4 · 실내는 모두 이어져 있고, 체육선생님 · 학생 자리가 막히지 않는다',()=>{
 const f=gym(),seen=new Set(['9,60']),q=[[9,60]];
 while(q.length){const [x,y]=q.shift();for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=nx+','+ny;if(nx<0||ny<0||nx>f.w||ny>f.d||seen.has(k)||solid({x:nx,y:ny},'gym'))continue;seen.add(k);q.push([nx,ny]);}}
 let free=0;for(let y=0;y<=f.d;y++)for(let x=0;x<=f.w;x++)if(!solid({x,y},'gym')){free++;assert.ok(seen.has(x+','+y),`(${x},${y}) 가 현관에서 이어진다`);}
 assert.ok(free>15000);
 for(const p of [f.npc,...f.classSpots,...f.breakSpots,{x:66,y:46}])assert.equal(solid(p,'gym'),false,JSON.stringify(p));
});

test('5 · 농구: 운동장 가운데 골대 남쪽면 — 림은 골대 그림과 같은 자리 · 높이 12, 강당에서는 시작되지 않는다',()=>{
 const mid=CAMPUS_PROPS.find(o=>o.id==='court-hoop-mid');
 assert.equal(mid.face,'both');
 assert.ok(Math.abs(HOOP.x-(mid.x+mid.w/2))<.01&&Math.abs(HOOP.y-(mid.y+mid.d/2+7.4))<.01,'림 = 골대 기둥 남쪽 7.4칸(판 5.2 + 림 2.2)');
 assert.ok(Math.abs(HOOP.z-(mid.h-5.1))<.01,'림 높이 = 골대 그림의 림');
 for(const h of CAMPUS_PROPS.filter(o=>o.type==='hoop'))assert.ok(Math.abs(h.h-5.1-12)<.01,h.id+' 림 높이 12');
 assert.equal(SPORT_STARTS.basketball.scene,'campus');
 assert.ok(COURT_BOX.y0>HOOP.y&&CHECK_LINE_Y>COURT_BOX.y0&&CHECK_LINE_Y<COURT_BOX.y1);
 for(let x=COURT_BOX.x0;x<=COURT_BOX.x1;x+=2)for(let y=COURT_BOX.y0;y<=COURT_BOX.y1;y+=2)assert.equal(solid({x,y}),false,`코트 (${x},${y}) 는 걸을 수 있는 땅`);
 const s=createState('machine');initSimulation(s);
 const ball=s.balls.find(b=>b.type==='basketball');assert.equal(ball.scene,'campus');
 assert.ok(ball.x>=COURT_BOX.x0&&ball.x<=COURT_BOX.x1&&ball.y>=COURT_BOX.y0&&ball.y<=COURT_BOX.y1,'공은 코트 안');
 s.scene='gym';Object.assign(s.player,{x:55,y:65});
 assert.equal(interactionCandidates(s).some(c=>c.type==='ball'),false,'강당 안에는 농구 상호작용이 없다');
 assert.equal(startSport(s,'basketball'),false);
 s.scene='campus';Object.assign(s.player,{x:ball.x+2,y:ball.y+2});
 assert.ok(interactionCandidates(s).some(c=>c.type==='ball'&&c.ballType==='basketball'));
 assert.ok(startSport(s,'basketball'));const m=s.sports;
 for(const a of m.actors)assert.ok(a.x>=COURT_BOX.x0&&a.x<=COURT_BOX.x1&&a.home.y>=COURT_BOX.y0&&a.home.y<=COURT_BOX.y1,a.id+' 자리가 코트 안');
 assert.ok(stopSport(s));assert.equal(s.scene,'campus');
});

test('6 · 예전 저장 파일: 장성관 안 위치 · 장성관 농구공은 한 번 옮기고, 새 파일은 그대로',()=>{
 const entries=new Map(),saves=new SaveService(new LocalSaveRepository({getItem:k=>entries.get(k)||null,setItem:(k,v)=>entries.set(k,v)}));
 const old=createState('civil');initSimulation(old);old.scene='gym';old.player.x=12;old.player.y=20;old.returnEntrance={buildingId:'gym',doorId:'gym:left'};
 old.balls.find(b=>b.type==='basketball').scene='gym';Object.assign(old.balls.find(b=>b.type==='basketball'),{x:55,y:65});
 entries.set('chungju-school-week:v1:0',JSON.stringify({savedAt:'old',mainLayout:91,state:old}));
 const a=saves.load(0);assert.deepEqual({x:a.player.x,y:a.player.y},wingSpawn('gym:left'),'예전 좌표(지금은 화장실 안)는 현관 안쪽으로');
 initSimulation(a);const ball=a.balls.find(b=>b.type==='basketball');
 assert.deepEqual({scene:ball.scene,x:ball.x,y:ball.y},SPORT_STARTS.basketball,'장성관 농구공 → 운동장 골대 앞');
 a.player.x=120;a.player.y=60;saves.save(a);assert.equal(JSON.parse(entries.get('chungju-school-week:v1:0')).mainLayout,MAIN_LAYOUT);
 const b=saves.load(0);assert.deepEqual([b.player.x,b.player.y],[120,60],'새 저장 파일은 그대로');
});
