// Revision 90 · 숨겨진 상시 사냥 던전 '공명 균열 · 오염된 지하 공동실습장'.
import test from 'node:test';
import assert from 'node:assert/strict';
import {landAttack} from './attack-test-helper.mjs';
import {createState} from '../src/state.js';
import {initSimulation,updateSimulation} from '../src/simulation.js';
import {MONSTER_TYPES,makeMonster,updateCombat,provoke,onScreen,setLootRng,monsterDisplayName} from '../src/combat.js';
import {damagePlayer} from '../src/boss-combat.js';
import {solid,furniture,sceneBounds,sceneName,OUTDOOR_OBJECTS,building} from '../src/world.js';
import {interactionCandidates,nearest,interact} from '../src/interactions.js';
import {TOUR_PLACES} from '../src/tour-data.js';
import {SaveService,LocalSaveRepository} from '../src/save.js';
import {enterRift,exitRift,riftUnlocked,updateRift,populateRift} from '../src/dungeon.js';
import {RIFT_SCENE,RIFT_SIZE as L,RIFT_DEPTH,RIFT_DEPTS,RIFT_KINDS,RIFT_MOD,RIFT_GATE,RIFT_RETURN,RIFT_ARRIVAL,RIFT_EXIT,RIFT_LOCKED_MESSAGE,
 RIFT_RESPAWN,RIFT_DROPS,rollRiftPoint,rollRiftCoinCount,riftSpawnPoints,riftZoneOf,riftCore,RIFT_PROPS,RIFT_SPAWN_GUARD} from '../src/dungeon-layout.js';
import {COIN_ID} from '../src/enhancement.js';
import {playerStats} from '../src/inventory.js';

const silent=()=>{};
const lcg=(seed=1)=>()=>(seed=(seed*16807)%2147483647)/2147483647;
function fresh(dept='machine'){const s=createState(dept);initSimulation(s);s.time=600;s.viewport={width:1280,height:800,zoom:7.2};return s;}
function unlock(s){for(const p of TOUR_PLACES)s.quests.tour[p.id]=true;return s;}
const rift=s=>s.monsters.filter(m=>m.scene===RIFT_SCENE);
function fakeGame(s){const toasts=[];return {state:s,toasts,ui:{toast:m=>toasts.push(m),show(){},shop(){}},emit:silent,save(){},
 enterRift(){enterRift(s);},exitRift(){exitRift(s);},transition(){},changeFloor(){}};}
function reachable(scene,start,target,limit=4){
 const q=[start],seen=new Set([`${start.x},${start.y}`]);
 for(let i=0;i<q.length&&i<200000;i++){const p=q[i];if(Math.hypot(p.x-target.x,p.y-target.y)<limit)return true;
  for(const [dx,dy] of [[3,0],[-3,0],[0,3],[0,-3]]){const n={x:p.x+dx,y:p.y+dy},k=`${n.x},${n.y}`;if(!seen.has(k)&&!solid(n,scene)){seen.add(k);q.push(n);}}}
 return false;
}

test('1 · the rift sits hidden behind 승리관 and is reachable on foot from the school gate area',()=>{
 const gym=building('jangseong'),g=OUTDOOR_OBJECTS.find(o=>o.id==='rift-gate');
 assert.ok(g&&g.type==='rift');
 assert.ok(g.x>=gym.x&&g.x+g.w<=gym.x+gym.w&&g.y+g.d<gym.y,'승리관 북쪽(뒤편), 건물 폭 안');
 const s=fresh(),front={x:Math.round(gym.x+gym.w/2),y:Math.round(gym.y+gym.d+8)};
 assert.equal(solid(front),false);
 assert.ok(reachable('campus',front,{x:g.x+g.w/2,y:g.y+g.d+2}),'승리관 앞에서 뒤편 균열까지 걸어갈 수 있다');
 assert.equal(solid(RIFT_RETURN),false);void s;
});

test('2 · before R the rift refuses with the exact message; after R the prompt reads 공명 균열 진입 and F enters',()=>{
 const s=fresh();Object.assign(s.player,{x:RIFT_GATE.x+RIFT_GATE.w/2,y:RIFT_GATE.y+RIFT_GATE.d+4});
 let near=nearest(s);assert.equal(near.type,'rift');assert.notEqual(near.name,'공명 균열 진입');assert.equal(riftUnlocked(s),false);
 const game=fakeGame(s);interact(s,near,game);
 assert.equal(game.toasts.at(-1),'공명 균열의 힘이 너무 강하다.\n최고 기술을 익힌 뒤 다시 와보자.');assert.equal(RIFT_LOCKED_MESSAGE,game.toasts.at(-1));
 assert.equal(s.scene,'campus');assert.equal(rift(s).length,0);
 unlock(s);near=nearest(s);assert.equal(near.name,'공명 균열 진입');
 interact(s,near,game);assert.equal(s.scene,RIFT_SCENE);assert.equal(rift(s).length,40);
 // 너무 멀리서 우클릭으로 고른 경우는 들어가지 않는다
 const far=fresh();unlock(far);Object.assign(far.player,{x:RIFT_GATE.x-40,y:RIFT_GATE.y+18});
 const t=interactionCandidates(far).find(o=>o.type==='rift');interact(far,t,fakeGame(far));assert.equal(far.scene,'campus');
});

test('3 · square map, four bases on the four sides, a wide open centre and the exit at the arrival point',()=>{
 assert.deepEqual(sceneBounds(RIFT_SCENE),{w:L,d:L});assert.equal(sceneName(RIFT_SCENE),'공명 균열 · 오염된 지하 공동실습장');
 assert.equal(furniture(RIFT_SCENE),RIFT_PROPS);
 assert.ok(RIFT_DEPTH/L>=.18&&RIFT_DEPTH/L<=.22,'본진 깊이 = 한 변의 18 ~ 22%');
 for(const dept of RIFT_DEPTS){
  const own=RIFT_PROPS.filter(o=>o.dept===dept);
  assert.ok(own.some(o=>o.landmark),`${dept} 랜드마크`);assert.ok(own.some(o=>o.type==='rift-core'),`${dept} 공명 코어`);
  for(const o of own)assert.equal(riftZoneOf({x:o.x+o.w/2,y:o.y+o.d/2}),dept,`${o.id} 는 자기 본진 안`);
  for(const p of riftSpawnPoints(dept)){assert.equal(solid(p,RIFT_SCENE,3),false);assert.notEqual(riftZoneOf(p),'center');}
 }
 assert.equal(riftZoneOf(riftCore('architecture')),'architecture');assert.ok(riftCore('architecture').y<L/2&&riftCore('civil').y>L/2&&riftCore('electric').x>L/2&&riftCore('machine').x<L/2,'북 건축 · 동 전기 · 남 토목 · 서 기계');
 const solidInCentre=RIFT_PROPS.filter(o=>o.solid&&Math.hypot(o.x+o.w/2-L/2,o.y+o.d/2-L/2)<L*.29);
 assert.equal(solidInCentre.length,0,'중앙 공명 지대에는 막는 물체가 없다');
 assert.ok(Math.hypot(RIFT_ARRIVAL.x-(RIFT_EXIT.x+RIFT_EXIT.w/2),RIFT_ARRIVAL.y-(RIFT_EXIT.y+RIFT_EXIT.d/2))<=24,'귀환 균열은 도착 지점 바로 앞');
 const exitPoint={x:RIFT_EXIT.x+RIFT_EXIT.w/2,y:RIFT_EXIT.y+RIFT_EXIT.d+2};
 assert.ok(Math.hypot(RIFT_ARRIVAL.x-exitPoint.x,RIFT_ARRIVAL.y-exitPoint.y)>11,'들어오자마자 나가기(F) 범위 안에 서 있지는 않다');
 for(const dept of RIFT_DEPTS)assert.ok(reachable(RIFT_SCENE,{x:L/2,y:L/2+15},riftSpawnPoints(dept)[0]),`${dept} 본진까지 길이 열려 있다`);
});

test('4 · 40 reinforced monsters, 10 per department, from that department only',()=>{
 const s=fresh();enterRift(s,lcg(3));
 const mobs=rift(s);assert.equal(mobs.length,40);
 for(const dept of RIFT_DEPTS){const own=mobs.filter(m=>m.dept===dept);assert.equal(own.length,10,dept);
  assert.ok(own.every(m=>RIFT_KINDS[dept].includes(m.kind)));for(const k of RIFT_KINDS[dept])assert.ok(own.some(m=>m.kind===k),`${dept} 에 ${k} 도 섞인다`);}
 for(const m of mobs){assert.equal(solid(m,RIFT_SCENE,m.radius-.5),false,m.id);assert.ok(monsterDisplayName(m).startsWith('[강화] '));}
});

test('5 · dungeon-only stats: HP ×2.5, attack ×1.5, damage taken ÷1.3; field monsters and MONSTER_TYPES unchanged',()=>{
 const before=JSON.stringify(MONSTER_TYPES);
 const s=fresh();enterRift(s,lcg(5));
 for(const m of rift(s))assert.equal(m.maxHp,Math.round(MONSTER_TYPES[m.kind].hp*RIFT_MOD.hp));
 assert.equal(JSON.stringify(MONSTER_TYPES),before);
 const field=makeMonster('golem',0,0);assert.equal(field.maxHp,MONSTER_TYPES.golem.hp);assert.equal(field.atkMul,undefined);assert.equal(field.defMul,undefined);
 // 같은 평타로 필드 골렘과 던전 골렘에게 준 피해 비교
 const hit=m=>{const t=fresh();t.scene=m.scene;Object.assign(t.player,{x:200,y:200});Object.assign(m,{x:206,y:200});t.monsters=[m];m.hp=m.maxHp;landAttack(t,'light',{x:1,y:0},silent);return m.maxHp-m.hp;};
 const g=rift(s).find(m=>m.kind==='golem'),fieldHit=hit(makeMonster('golem',0,0)),riftHit=hit(g);
 assert.ok(Math.abs(riftHit-fieldHit/RIFT_MOD.defense)<.01,`${riftHit} ≈ ${fieldHit}/1.3`);
 // 근접 공격 피해(방어력 0): 필드 golem 11 → 던전 16.5
 const victim=fresh();victim.inventory=[];victim.armor=null;victim.helmet=null;victim.equipment=null;
 const mob=rift(s).find(m=>m.kind==='golem');victim.scene=RIFT_SCENE;Object.assign(victim.player,{x:mob.x+5,y:mob.y,hp:100,invulnerable:0});
 victim.monsters=[mob];provoke(mob);mob.hitstop=0;mob.phase='windup';mob.timer=0;mob.aimX=1;mob.aimY=0;
 const hp=victim.player.hp;updateCombat(victim,1/60,silent);
 const def=playerStats(victim).defense;
 assert.ok(Math.abs((hp-victim.player.hp)-Math.max(1,MONSTER_TYPES.golem.damage*RIFT_MOD.attack-def))<1e-9,`던전 골렘 한 대 ${hp-victim.player.hp} (방어 ${def})`);
 // 원거리 투사체도 ×1.5
 const shooter=rift(s).find(m=>m.kind==='brush');victim.monsters=[shooter];Object.assign(victim.player,{x:shooter.x+20,y:shooter.y});
 provoke(shooter);shooter.phase='windup';shooter.timer=0;shooter.aimX=1;shooter.aimY=0;victim.projectiles=[];updateCombat(victim,1/60,silent);
 assert.equal(victim.projectiles.at(-1).damage,MONSTER_TYPES.brush.damage*RIFT_MOD.attack);
 void damagePlayer;
});

test('6 · monsters leave their base, mix in the centre and are never leashed home',()=>{
 const s=fresh();enterRift(s,lcg(9));Object.assign(s.player,{x:-100,y:-100});
 const seen={};
 for(let i=0;i<1200;i++){s.time=600;updateSimulation(s,.1,silent);
  if(i%20===0)for(const m of rift(s)){const z=riftZoneOf(m);(seen[m.dept]??=new Set()).add(z);}}
 for(const dept of RIFT_DEPTS){assert.ok(seen[dept].has('center'),`${dept} 는 중앙에 나온다`);assert.ok([...seen[dept]].some(z=>RIFT_DEPTS.includes(z)&&z!==dept),`${dept} 는 다른 본진에도 간다`);}
 const centreDepts=new Set(rift(s).filter(m=>riftZoneOf(m)==='center').map(m=>m.dept));assert.ok(centreDepts.size>=3,'중앙에서 여러 학과가 섞인다');
 // 쫓다 놓쳐도 본진으로 끌려가지 않는다(return 단계 없이 그 자리에서 다시 배회)
 const m=rift(s)[0];provoke(m);m.aggro=0;m.phase='chase';updateCombat(s,1/60,silent);assert.equal(m.phase,'wander');
 for(const x of rift(s))assert.ok(x.x>=0&&x.y>=0&&x.x<=L&&x.y<=L,'던전 경계 안');
});

test('7 · a kill respawns ~10 s later as the same department, at its own base, with a core flash and floor sigil first',()=>{
 const s=fresh();enterRift(s,lcg(11));
 const victim=rift(s).find(m=>m.dept==='electric');const death={x:victim.x,y:victim.y};
 Object.assign(s.player,{x:riftSpawnPoints('electric')[0].x,y:riftSpawnPoints('electric')[0].y});    // 출현 지점 위에 서 있어도
 victim.hp=0;s.monsters=s.monsters.filter(m=>m!==victim);
 const step=.1;let t=0;
 const count=()=>rift(s).filter(m=>m.dept==='electric').length;
 while(t<RIFT_RESPAWN-1){updateRift(s,step);t+=step;}
 assert.equal(count(),9,'9초까지는 아직');assert.equal(s.dungeon.sigils.length,0);
 while(count()<10&&t<RIFT_RESPAWN+1){updateRift(s,step);t+=step;if(s.dungeon.sigils.length)assert.ok(s.dungeon.flash.electric>0,'코어가 빛난다');}
 assert.equal(count(),10);assert.ok(Math.abs(t-RIFT_RESPAWN)<.25,`약 10초(${t.toFixed(2)})`);
 const born=rift(s).filter(m=>m.dept==='electric').at(-1);
 assert.ok(riftSpawnPoints('electric').some(p=>Math.hypot(p.x-born.x,p.y-born.y)<.01),'자기 본진 출현 지점');
 assert.ok(Math.hypot(born.x-s.player.x,born.y-s.player.y)>=RIFT_SPAWN_GUARD,'플레이어 바로 옆에는 나오지 않는다');
 assert.ok(born.dungeon&&born.maxHp===Math.round(MONSTER_TYPES[born.kind].hp*2.5));void death;
 // 동시에 여러 마리 잡아도 학과마다 10마리를 넘지 않는다
 for(const m of rift(s).filter(m=>m.dept==='civil').slice(0,4))m.hp=0;s.monsters=s.monsters.filter(m=>m.hp>0);
 for(let i=0;i<120;i++)updateRift(s,.1);
 for(const dept of RIFT_DEPTS)assert.equal(rift(s).filter(m=>m.dept===dept).length,10,dept);
});

test('8 · dungeon drops: point 25 %, coins 3/2/1 at 15/5/5 %, gear like the field; field drops unchanged',()=>{
 const N=200000,rng=lcg(77);let point=0;const coins=[0,0,0,0];
 for(let i=0;i<N;i++){if(rollRiftPoint(rng))point++;coins[rollRiftCoinCount(rng)]++;}
 assert.ok(Math.abs(point/N-.25)<.005);
 for(const [n,p] of [[3,.15],[2,.05],[1,.05],[0,.75]])assert.ok(Math.abs(coins[n]/N-p)<.005,`${n}개 ${coins[n]/N}`);
 assert.deepEqual(RIFT_DROPS.coins.map(([n,p])=>[n,p]),[[3,.15],[2,.05],[1,.05]]);
 // 실제 처치 흐름: 난수 순서 포인트 → 코인 → 장비
 const kill=(scene,dungeon,seq)=>{const s=fresh();s.scene=scene;Object.assign(s.player,{x:200,y:200});
  let m=makeMonster('golem',206,200,scene);if(dungeon){Object.assign(m,{dungeon:true,dept:'architecture',defMul:1.3,atkMul:1.5});}m.hp=1;s.monsters=[m];
  let k=0;setLootRng(()=>seq[k++%seq.length]);try{landAttack(s,'light',{x:1,y:0},silent);}finally{setLootRng();}
  return s.drops.map(d=>d.itemId);};
 assert.deepEqual(kill(RIFT_SCENE,true,[.9,.9,.9]),[],'75% 구간: 아무것도 없음');
 const rich=kill(RIFT_SCENE,true,[.1,.1,.9]);assert.equal(rich.filter(i=>i==='shopPoint').length,1);assert.equal(rich.filter(i=>i===COIN_ID).length,3);
 assert.equal(kill(RIFT_SCENE,true,[.9,.17,.9]).filter(i=>i===COIN_ID).length,2);
 assert.equal(kill(RIFT_SCENE,true,[.9,.22,.9]).filter(i=>i===COIN_ID).length,1);
 const gear=kill(RIFT_SCENE,true,[.9,.9,.005,.1]);assert.equal(gear.length,1,'장비 판정은 필드와 같은 표(레전드 1%)');
 const field=kill('campus',false,[.9,.9,.9]);assert.equal(field.filter(i=>i==='shopPoint').length,1,'필드 몬스터는 여전히 포인트 확정');
});

test('9 · leaving (exit rift, fainting, loading a save) clears the dungeon and returns near the entrance',()=>{
 const s=fresh();unlock(s);enterRift(s,lcg(2));
 Object.assign(s.player,{x:RIFT_EXIT.x+RIFT_EXIT.w/2,y:RIFT_EXIT.y+RIFT_EXIT.d+2});
 const exit=nearest(s);assert.equal(exit.type,'rift-exit');
 interact(s,exit,fakeGame(s));assert.equal(s.scene,'campus');assert.deepEqual([s.player.x,s.player.y],[RIFT_RETURN.x,RIFT_RETURN.y]);
 assert.equal(rift(s).length,0);assert.equal(s.dungeon,undefined);
 // 다른 장면으로 옮겨지면(기절 등) 다음 프레임에 던전 개체가 사라진다
 enterRift(s,lcg(4));s.scene='main-2';updateSimulation(s,.1,silent);assert.equal(rift(s).length,0);
 // 던전 안에서 저장 → 불러오면 입구 앞 캠퍼스
 const entries=new Map(),saves=new SaveService(new LocalSaveRepository({getItem:k=>entries.get(k)||null,setItem:(k,v)=>entries.set(k,v)}));
 enterRift(s,lcg(6));saves.save(s);const back=saves.load(s.slot);
 assert.equal(back.scene,'campus');assert.deepEqual([back.player.x,back.player.y],[RIFT_RETURN.x,RIFT_RETURN.y]);
 assert.equal(back.monsters.filter(m=>m.scene===RIFT_SCENE).length,0);assert.equal(back.dungeon,undefined);
});

test('10 · field spawning ignores dungeon monsters, and the dungeon never runs while you are on campus',()=>{
 const s=fresh();enterRift(s,lcg(8));s.scene='campus';
 // 다시 캠퍼스: 던전 개체는 바로 치워지고 필드 몬스터는 평소처럼 늘어난다
 for(let i=0;i<100;i++)updateSimulation(s,.1,silent);
 assert.equal(rift(s).length,0);assert.ok(s.monsters.filter(m=>m.scene==='campus').length>0);
 const t=fresh();enterRift(t,lcg(8));t.flags.spawnTimer=0;const before=t.monsters.filter(m=>m.scene==='campus').length;
 for(let i=0;i<40;i++){t.time=600;updateSimulation(t,.25,silent);}
 assert.ok(t.monsters.filter(m=>m.scene==='campus').length>before||before>=50,'던전 40마리가 필드 최대 수를 잡아먹지 않는다');
});

test('11 · density: from any base front, gateway or the centre about 4 – 9 monsters are on screen on average',()=>{
 const real=Math.random;Math.random=lcg(33);   // 배회 목표 뽑기(Math.random)까지 고정해 매번 같은 결과(Revision 92)
 try{
 const s=fresh();enterRift(s,lcg(21));
 const spots=[{x:L/2,y:L/2+14},{x:L/2,y:L*.33},{x:L*.3,y:L*.3},...RIFT_DEPTS.map(d=>{const c=riftCore(d);return {x:c.x+(L/2-c.x)*.35,y:c.y+(L/2-c.y)*.35};})];
 const sum=spots.map(()=>0);let n=0;
 for(let i=0;i<2400;i++){s.time=600;s.player.hp=s.player.maxHp;Object.assign(s.player,{x:-200,y:-200});updateSimulation(s,.1,silent);
  if(i>=300&&i%30===0){n++;spots.forEach((p,k)=>{Object.assign(s.player,p);sum[k]+=rift(s).filter(m=>onScreen(s,m,1)).length;});}}
 const avg=sum.map(v=>v/n),all=avg.reduce((a,b)=>a+b,0)/avg.length;
 for(const a of avg)assert.ok(a>=3&&a<=12,`자리별 평균 ${avg.map(v=>v.toFixed(1))}`);
 assert.ok(all>=4&&all<=9,`전체 평균 ${all.toFixed(1)}`);
 }finally{Math.random=real;}
 void populateRift;
});
