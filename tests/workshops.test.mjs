// Revision 79 · 과실(전기 · 기계 · 건축 · 토목)의 옛 강화용 장비대 · 체험 모형 · 실습 미니게임 정리
// (예전 실습 미니게임 테스트 파일 자리를 이어 쓴다 — 미니게임 코드는 폐지됐다.)
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createState} from '../src/state.js';
import {furniture,solid,moveBody} from '../src/world.js';
import {roomObjects,handleRoomInteraction} from '../src/room-content.js';
import {drawRoomObject} from '../src/room-art.js';
import {interactionCandidates,interact} from '../src/interactions.js';
import {handleAction} from '../src/actions.js';
import {addItem,equipItem,enhanceEquipped,itemLevel} from '../src/inventory.js';
import {COIN_ID} from '../src/enhancement.js';

const ROOMS=['architecture','machine','electric','civil'];
const PLAN_ROOMS=['architecture','electric','machine','civil'];   // Revision 91 · 97 · 102: 안내도대로 방을 나눈 건물(건축 · 전기 · 자동화기계 · 토목) — 옛 실습 책상 방은 이제 없다
// 작업 전에 확인한 과실별 미니게임 · 체험 요소(이름 · 종류 · id)
const OLD={
 architecture:{exhibit:'햇빛 드는 교실 축소 모형',workshop:'햇빛 드는 작은 쉼터'},
 machine:{exhibit:'톱니 감속기 단면 모형',workshop:'맞물리는 세 톱니'},
 electric:{exhibit:'빛이 흐르는 회로 모형',workshop:'빛을 잇는 회로'},
 civil:{exhibit:'높이가 다른 지반의 교량 모형',workshop:'흔들리지 않는 모형 다리'},
};
const src=f=>readFileSync(new URL(`../src/${f}`,import.meta.url),'utf8');
// 설명 주석은 빼고 실제 코드만 본다(폐지 기록 주석에는 옛 이름이 남아 있다).
const code=f=>src(f).replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:'"`])\/\/.*$/gm,'$1');
function game(scene){
 const s=createState('architecture');s.scene=scene;s.monsters=[];s.drops=[];s.npcs=[];s.balls=[];
 const shown=[],toasts=[];
 const g={state:s,keys:new Set(),saves:0,save(){this.saves++;},emit(){},ui:{show:h=>shown.push(h),toast:t=>toasts.push(t),header:t=>t,close(){}},shown,toasts};
 return g;
}

// ── 장비대 ─────────────────────────────────────────────
test('22 · the old workbench is not in any room and is not drawn',()=>{
 for(const scene of ROOMS){assert.equal(furniture(scene).some(o=>o.type==='forge'||/장비대/.test(o.name||'')||o.id?.startsWith('forge')),false,scene);}
 assert.doesNotMatch(code('room-art.js'),/forge|장비대/);assert.doesNotMatch(code('room-content.js'),/forge|장비대/);
 assert.equal(drawRoomObject({},{type:'forge',x:7,y:70,w:24,d:8}),false,'장비대 그리기 경로 없음');
});
test('23 · 24 · no workbench name or F prompt from anywhere in the room',()=>{
 for(const scene of ROOMS){const g=game(scene);
  for(const [x,y] of [[19,74],[19,82],[10,66],[50,50]]){Object.assign(g.state.player,{x,y});
   assert.ok(!interactionCandidates(g.state).some(o=>/장비대|강화/.test(o.name||'')),`${scene} ${x},${y}`);}}
});
test('25 · pressing F with an old workbench target never opens an enhancement screen',()=>{
 const g=game('machine');interact(g.state,{type:'forge',id:'forge-machine',name:'공용 장비대'},g);
 assert.equal(g.shown.length,0);assert.ok(!g.toasts.some(t=>/강화/.test(t)));
});
test('26 · the old workbench spot is plain floor you can walk through',()=>{
 for(const scene of ROOMS.filter(s=>!PLAN_ROOMS.includes(s))){   // Revision 91: 건축 · 전기는 안내도 실내(r91 테스트)
  for(let x=9;x<=29;x+=2)for(let y=71;y<=77;y+=2)assert.equal(solid({x,y},scene,1.6),false,`${scene} ${x},${y}`);
  const p={x:4,y:74};for(let i=0;i<40;i++)moveBody(p,.8,0,scene,1.6);assert.ok(p.x>30,`${scene} 가로질러 걷기 ${p.x}`);
 }
});
test('27 · J 나의 장비 enhancement still works with coins',()=>{
 const s=createState('electric');addItem(s,'electric-hero-weapon');equipItem(s,0);addItem(s,COIN_ID,3);
 const r=enhanceEquipped(s,'weapon',()=>0);assert.equal(r.ok,true);assert.equal(r.success,true);assert.equal(itemLevel(s,'electric-hero-weapon'),1);
});

// ── 미니게임 ────────────────────────────────────────────
test('28 · all eight department minigame / hands-on names are gone from the game code',()=>{
 const files=readdirSync(new URL('../src/',import.meta.url)).filter(f=>f.endsWith('.js'));
 for(const [scene,{exhibit,workshop}] of Object.entries(OLD))for(const name of [exhibit,workshop])
  for(const f of files)assert.ok(!code(f).includes(name),`${scene} '${name}' 이 ${f} 에 남아 있다`);
});
test('29 · 30 · no minigame name, label or F prompt in the four rooms',()=>{
 for(const scene of ROOMS){const g=game(scene);
  const names=interactionCandidates(g.state).map(o=>o.name||'');
  assert.ok(!names.some(n=>/실습에 참여하기|모형/.test(n)),`${scene}: ${names.join(', ')}`);
  let labels=0;const noop=new Proxy({},{get:()=>()=>({setTransform(){},data:[]})});const d={c:noop,p:()=>({x:0,y:0}),rect(){},box(){},line(){},ellipse(){},poly(){},label(){labels++;}};
  const doc=globalThis.document,mat=globalThis.DOMMatrix;globalThis.document={createElement(){return {getContext(){return noop;}};}};globalThis.DOMMatrix=class{scale(){return this;}};
  try{for(const o of roomObjects(scene))assert.equal(drawRoomObject(d,o),true);}finally{globalThis.document=doc;globalThis.DOMMatrix=mat;}
  assert.equal(labels,0,`${scene} 이름표 없음`);
 }
});
test('31 · 32 · pressing F on an old minigame target opens nothing and no handler runs',()=>{
 for(const scene of ROOMS){const g=game(scene);const model=roomObjects(scene)[0];
  Object.assign(g.state.player,{x:model.x+model.w/2,y:model.y+model.d+2});
  interact(g.state,{type:'lesson',id:'lesson',name:'실습에 참여하기'},g);
  interact(g.state,{type:'exhibit',id:`exhibit-${scene}`},g);
  assert.equal(handleRoomInteraction(g,{...model}),false,'모형은 상호작용 대상이 아니다');
  handleAction(g,'workshop-test','');handleAction(g,'workshop-rotate','3');handleAction(g,'room-inspect',`exhibit-${scene}:detail`);
  assert.equal(g.shown.length,0,scene);assert.equal(g.workshop,undefined);assert.equal(g.saves,0);
  assert.equal(g.state.proficiencies.life,0,'첫 발견 보상도 없다');assert.ok(!Object.keys(g.state.flags).some(k=>/workshop|explore:exhibit/.test(k)));
 }
 for(const f of readdirSync(new URL('../src/',import.meta.url)).filter(f=>f.endsWith('.js')))
  assert.doesNotMatch(src(f),/from '\.\/workshops?(-ui)?\.js'/,`${f} 가 폐지된 미니게임 모듈을 불러온다`);
 assert.doesNotMatch(readFileSync(new URL('../index.html',import.meta.url),'utf8'),/workshop\.css/);
});
test('33 · 34 · desks and the room layout stay: seven desks, same model spot, same collision',()=>{
 for(const scene of ROOMS.filter(s=>!PLAN_ROOMS.includes(s))){   // Revision 91: 건축 · 전기는 빈 실습실(사용자 요청)
  const rows=furniture(scene),desks=rows.filter(o=>o.type==='desk');
  assert.equal(desks.length,7,scene);
  assert.deepEqual(desks.map(({x,y,w,d,solid})=>({x,y,w,d,solid})),[{x:24,y:22,w:20,d:9,solid:true},...Array.from({length:6},(_,i)=>({x:20+i%3*28,y:40+Math.floor(i/3)*20,w:16,d:8,solid:true}))]);
  const front=desks[0];assert.equal(front.interactive,false,'앞 책상은 이름 · F 없이 책상으로만');assert.equal(front.device,true,'책상 위 실습 장치 모형(장식)은 그대로');
  for(let i=1;i<7;i++)assert.equal(desks[i].name,'실습 책상');
  const model=roomObjects(scene)[0];assert.deepEqual({x:model.x,y:model.y,w:model.w,d:model.d,solid:model.solid,type:model.type},{x:78,y:11,w:23,d:13,solid:false,type:'decor'});
 }
});
test('35 · classes and quests never depended on the minigames: attendance is by staying in the room',()=>{
 const main=src('main.js');
 assert.match(main,/attendance\(dt\)\{[^}]*building\(s\.scene\)\?\.type!=='class'/,'과실에 머무르면 출석 · 전공 숙련');
 for(const f of ['main.js','quest-guide.js','tours.js','tour-data.js','growth.js','clock.js','school-life.js','save.js'])
  assert.doesNotMatch(src(f),/workshop|lesson:|explore:exhibit/,f);
});
