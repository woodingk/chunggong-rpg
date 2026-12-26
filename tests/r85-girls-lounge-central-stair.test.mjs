// Revision 85 · 중앙 계단 바로 맞은편 = 여자휴게실, 여자휴게실은 들어갈 수 없는 방.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mainFloor,solid,furniture} from '../src/world.js';
import {mainFurniture,MAIN2_SHIFT,MAIN2_R85,MAIN_LAYOUT} from '../src/main-interior.js';
import {createState} from '../src/state.js';
import {SaveService,LocalSaveRepository} from '../src/save.js';

const F=mainFloor('main-2'),room=name=>F.rooms.find(r=>r.name===name),at=id=>mainFurniture('main-2').find(o=>o.id===id);
function reachable(start,target){
 const queue=[start],seen=new Set(),step=1;
 for(let i=0;i<queue.length;i++){
  const p=queue[i];if(Math.hypot(p.x-target.x,p.y-target.y)<2)return true;
  for(const [dx,dy] of [[step,0],[-step,0],[0,step],[0,-step]]){
   const n={x:p.x+dx,y:p.y+dy},key=n.x+','+n.y;
   if(!seen.has(key)&&!solid(n,'main-2')){seen.add(key);queue.push(n);}
  }
 }
 return false;
}

test('1 · the central stair (to floor one) sits directly opposite the girls lounge',()=>{
 const c=at('central-down'),l=room('여자휴게실');
 assert.ok(c.y>=l.y&&c.y+c.d<=l.y+l.d);
 assert.ok(Math.abs((c.y+c.d/2)-(l.y+l.d/2))<1,'가운데끼리 맞춘다');
 assert.equal(c.x,0);assert.equal(c.mouth,'+x');
});

test('2 · 콘텐츠실 ~ 건디과 1-1 were widened, the two 토목과 rooms kept their width and order',()=>{
 const w=n=>room(n).d;
 assert.ok(w('콘텐츠실')>16&&w('드림스튜디오')>18.5&&w('건디과 1-1')>19.5,'세 방을 넓혔다');
 assert.equal(w('토목과 1-2'),27.5);   // Revision 91: 이름만 1-2 로assert.equal(w('토목과 1-1'),27);
 const names=['여자휴게실','콘텐츠실','드림스튜디오','건디과 1-1','토목과 1-2','토목과 1-1'];
 for(let i=1;i<names.length;i++)assert.equal(room(names[i]).y,room(names[i-1]).y+room(names[i-1]).d,`${names[i-1]} → ${names[i]} 빈틈 없이`);
 const front=at('front-down'),t=room('토목과 1-1');
 assert.ok(front.y<t.y+t.d&&front.y+front.d>t.y,'정문 계단은 여전히 토목과 1-1 맞은편');
 assert.ok(t.y+t.d<=F.d,'2층 안에 들어간다');
 // 본교무실과 그 왼쪽 방들은 Revision 84 좌표 그대로
 assert.equal(room('본교무실').y,85+MAIN2_SHIFT);assert.equal(room('전기과 1-2').y,72);assert.equal(room('보건실').y,230);
});

test('3 · the plan neighbours of the central stair moved with it (toilet · archive before, third-floor stair · toilet after)',()=>{
 const c=at('central-down'),t=at('third-up');
 const west=F.rooms.filter(r=>r.side==='west').sort((a,b)=>a.y-b.y);
 const before=west.filter(r=>r.y<c.y).slice(-2).map(r=>r.name),after=west.find(r=>r.y>t.y);
 assert.deepEqual(before,['화장실','자료보관실']);assert.equal(after.name,'화장실');
 assert.ok(c.y-(room('자료보관실').y+room('자료보관실').d)<=2,'자료보관실은 계단 바로 앞');
 assert.ok(after.y-(t.y+t.d)<=2,'화장실은 3층 계단 바로 뒤');
});

test('4 · the girls lounge cannot be entered and shows no interior',()=>{
 const l=room('여자휴게실');
 assert.equal(l.closed,true);
 assert.equal(furniture('main-2').filter(o=>o.id.startsWith(l.id+'-')&&o.type!=='wall').length,0,'집기 없음');
 const shut=furniture('main-2').find(o=>o.id===l.id+'-door-shut');
 assert.ok(shut&&shut.solid&&shut.hidden,'문은 그림만 있고 몸은 막힌다');
 for(let y=l.y;y<=l.y+l.d;y+=.25)for(const x of [45,46,46.75,47.5])assert.ok(solid({x,y},'main-2'),`휴게실 벽선 x${x} y${y}`);
 const landing=at('central-down').spawn&&furniture('main').find(o=>o.id==='central-up'&&!o.pad).spawn;
 assert.equal(solid(l.inner,'main-2'),false,'문 앞 복도에는 설 수 있다');
 assert.ok(reachable(landing,l.inner),'문 앞까지는 간다');
 assert.equal(reachable(landing,{x:l.x+20,y:l.y+l.d/2}),false,'안으로는 못 들어간다');
 for(let y=0;y<=F.d;y+=.5)assert.ok(solid({x:110,y},'main-2'),`운동장 쪽 바깥벽 띠 y${y} 로 옆 방에 새어 들어가지 않는다`);
});

test('5 · saves from Revision 84 move with the stretched part; a spot inside the lounge falls back to the central landing',()=>{
 const entries=new Map(),saves=new SaveService(new LocalSaveRepository({getItem:k=>entries.get(k)||null,setItem:(k,v)=>entries.set(k,v)}));
 const put=(slot,x,y,layout)=>{const s=createState('civil',slot);s.scene='main-2';Object.assign(s.player,{x,y});entries.set(`chungju-school-week:v1:${slot}`,JSON.stringify({savedAt:'x',mainLayout:layout,state:s}));};
 put(0,26,274,84);const a=saves.load(0);assert.deepEqual([a.player.x,a.player.y],[26,274+MAIN2_R85.by],'R84 중앙 계단 앞 → 새 중앙 계단 앞');
 put(1,74,94,84);const b=saves.load(1);assert.deepEqual([b.player.x,b.player.y],[74,94],'동편 쪽(전기과 1-2)은 그대로');
 put(2,70,330,84);const c=saves.load(2);assert.deepEqual([c.player.x,c.player.y],[26,106+MAIN2_SHIFT+MAIN2_R85.by],'휴게실 안이면 중앙 계단 앞으로');
 put(0,26,300,MAIN_LAYOUT);assert.deepEqual([saves.load(0).player.x,saves.load(0).player.y],[26,300],'현재 배치 파일은 그대로');
});
