// Revision 86 · 본관 1층 문서실 · 학생부 · 평가실 · 회의실을 사용자가 표시한 영역대로.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mainFloor,solid,furniture} from '../src/world.js';

const F=mainFloor('main'),room=name=>F.rooms.find(r=>r.name===name);
const span=r=>[r.y,r.y+r.d];

test('1 · the four rooms take the marked spans, in the same order, without overlapping',()=>{
 assert.deepEqual(span(room('회의실')),[430,516]);
 assert.deepEqual(span(room('평가실')),[518,546]);
 assert.deepEqual(span(room('학생부')),[548,598]);
 assert.deepEqual(span(room('문서실')),[600,623]);
 const order=['회의실','평가실','학생부','문서실'].map(room);
 for(let i=1;i<order.length;i++)assert.ok(order[i].y>order[i-1].y+order[i-1].d,`${order[i-1].name} · ${order[i].name} 사이 벽`);
 assert.ok(room('문서실').y+room('문서실').d+1.5<634,'정문 현관 앞을 막지 않는다');
});

test('2 · doors: 학생부 and 문서실 stay where they were, 평가실 is centred, 회의실 has a big and a small door',()=>{
 assert.equal(room('학생부').doorY,534+50*.65,'학생부 문은 그대로');
 assert.equal(room('문서실').doorY,588+42*.65,'문서실 문도 그대로');
 const e=room('평가실');assert.equal(e.doorY,e.y+e.d/2,'평가실 문은 한가운데');
 const m=room('회의실');
 assert.deepEqual(m.doors.map(g=>[g.y-g.h,g.y+g.h]),[[433,449],[483,493]]);
 assert.ok(m.doors[0].h>m.doors[1].h,'북쪽 문이 더 크다');
 // 문틈은 지나가고, 문 사이 벽은 막혀 있다
 for(const g of m.doors)assert.equal(solid({x:46.75,y:g.y},'main'),false);
 for(const y of [431,460,470,500,510])assert.ok(solid({x:46.75,y},'main'),`회의실 벽 y${y}`);
 assert.equal(furniture('main').filter(o=>o.id.startsWith('meeting-wall-')).length,3,'옛 가운데 문 자리는 벽');
});

test('3 · every face of the four rooms is closed except their doors',()=>{
 for(const r of ['회의실','평가실','학생부','문서실'].map(room)){
  const gates=r.doors||[{y:r.doorY,h:6}];
  for(let y=r.y+.5;y<r.y+r.d;y+=.5){
   if(gates.some(g=>y>g.y-g.h-2&&y<g.y+g.h+2))continue;
   assert.ok(solid({x:46.75,y},'main'),`${r.name} y${y}`);
  }
 }
});
