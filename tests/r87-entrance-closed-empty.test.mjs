// Revision 87 · 본관 1층 정문 입구 이동 · 소화기 삭제 · 문서실/평가실 닫기 · 1층 · 2층 방 비우기.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mainFloor,solid,furniture,enterBuilding} from '../src/world.js';
import {readFileSync} from 'node:fs';
import {createState} from '../src/state.js';
import {SaveService,LocalSaveRepository} from '../src/save.js';

const room=(scene,name)=>mainFloor(scene).rooms.find(r=>r.name===name);
const inside=(scene,r)=>furniture(scene).filter(o=>o.id.startsWith(r.id+'-')&&o.type!=='wall');

test('1 · the front entrance sits on the south wall at x 72~93 and players arrive in front of it',()=>{
 const exit=furniture('main').find(o=>o.id==='exit');
 assert.deepEqual([exit.x,exit.x+exit.w,exit.doorId],[72,93,'main:front']);
 const s={scene:'campus',player:{}};enterBuilding(s,'main','main:front');
 assert.ok(s.player.x>72&&s.player.x<93,'정문으로 들어오면 새 입구 앞');
 assert.equal(solid(s.player,'main'),false);
 assert.ok(Math.hypot(s.player.x-(exit.x+exit.w/2),s.player.y-(exit.y+exit.d+2))<20,'입구와 가깝다(예전과 같은 17칸)');
});

test('2 · the fire extinguisher in the front hall is gone',()=>{
 const art=readFileSync(new URL('../src/main-interior-art.js',import.meta.url),'utf8');
 assert.doesNotMatch(art,/EXTINGUISHER,'#8e3d34'\);\s*\/\/ 소화기/);
 assert.equal(solid({x:49.7,y:651},'main'),false,'예전 소화기 자리를 지나간다');
});

test('3 · 문서실 and 평가실 are closed like the floor-two girls lounge',()=>{
 for(const name of ['문서실','평가실']){
  const r=room('main',name);
  assert.equal(r.closed,true);assert.equal(inside('main',r).length,0);
  assert.ok(furniture('main').some(o=>o.id===r.id+'-door-shut'&&o.solid&&o.hidden),'문은 그림만, 몸은 막힘');
  for(let y=r.y;y<=r.y+r.d;y+=.25)assert.ok(solid({x:46.75,y},'main'),`${name} y${y}`);
  assert.equal(solid(r.inner,'main'),false,'문 앞 복도');
 }
});

test('4 · floor one offices are emptied (학생부 · 회의실 · 행정실 · 교장실 · 교육정보부)',()=>{
 for(const name of ['학생부','회의실','행정실','교장실','교육정보부'])assert.equal(inside('main',room('main',name)).length,0,name);
 assert.ok(inside('main',room('main','늘푸른1반')).length>0,'다른 방(교실 등)은 그대로');
 assert.ok(inside('main',room('main','택배 보관실')).length>0);
});

test('5 · floor two keeps furniture only in classrooms and the nurse room',()=>{
 const f=mainFloor('main-2');
 for(const r of f.rooms){
  const n=inside('main-2',r).length+(r.kind==='health'?furniture('main-2').filter(o=>o.type==='nurse').length:0);
  if(r.kind==='classroom'||r.kind==='health')assert.ok(n>0,`${r.name} 은 그대로`);
  else assert.equal(n,0,`${r.name} 은 비운다`);
 }
});

test('6 · an old save standing inside a now-closed room steps out to its door',()=>{
 const entries=new Map(),saves=new SaveService(new LocalSaveRepository({getItem:k=>entries.get(k)||null,setItem:(k,v)=>entries.set(k,v)}));
 const s=createState('civil');s.scene='main';Object.assign(s.player,{x:70,y:610});   // 문서실 안
 entries.set('chungju-school-week:v1:0',JSON.stringify({savedAt:'x',mainLayout:85,state:s}));
 const p=saves.load(0).player,r=room('main','문서실');
 assert.deepEqual([p.x,p.y],[r.inner.x,r.inner.y]);assert.equal(solid(p,'main'),false);
});
