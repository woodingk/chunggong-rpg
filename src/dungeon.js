// ── 공명 균열 던전 진행(Revision 90) ─────────────────────────────
// 웨이브 · 클리어 없음: 들어가면 네 학과 강화 몬스터 40마리(학과마다 10)가 늘 돌아다니고,
// 처치하면 약 10초 뒤 그 학과 본진의 출현 지점 중 하나에서 같은 학과 강화 몬스터가 다시 나온다.
// 던전 상태(state.dungeon)와 던전 몬스터(scene 'rift')는 던전 안에 있을 때만 움직이고, 나가면 모두 치운다.
import {makeMonster,MONSTER_TYPES,riftRoam} from './combat.js';
import {solid} from './world.js';
import {progression} from './growth.js';
import {isAdminState} from './admin-mode.js';
import {RIFT_SCENE,RIFT_DEPTS,RIFT_KINDS,RIFT_PER_DEPT,RIFT_RESPAWN,RIFT_CUE,RIFT_MOD,RIFT_SPAWN_GUARD,RIFT_ARRIVAL,RIFT_RETURN,
 riftSpawnPoints,riftCore,pickRoamTarget} from './dungeon-layout.js';

// 입장 조건: 최고 기술(R)을 실제로 배웠는가 — skills.js 의 R 해금과 같은 진행 판정(탐방 8곳, 관리자 모드 예외)을 그대로 쓴다.
export function riftUnlocked(state){return isAdminState(state)||!!(state?.quests&&progression(state).ultimate);}

// 던전 강화 몬스터 하나. 원본 종족 정의는 건드리지 않고 이 개체에만 배율을 붙인다.
export function makeRiftMonster(kind,x,y,rng=Math.random){
 const t=MONSTER_TYPES[kind],m=makeMonster(kind,x,y,RIFT_SCENE);
 m.hp=m.maxHp=Math.round(t.hp*RIFT_MOD.hp);
 m.dungeon=true;m.dept=t.dept;m.atkMul=RIFT_MOD.attack;m.defMul=RIFT_MOD.defense;
 m.roam={kind:'own',dept:m.dept,hops:1};                            // 막 나온 개체는 먼저 자기 본진 앞을 한 번 거닌다
 const target=pickRoamTarget(m,rng,p=>solid(p,RIFT_SCENE,m.radius+1));
 m.wanderX=target.x;m.wanderY=target.y;m.pause=rng()*1.2;
 return m;
}
const riftMonsters=(state,dept)=>state.monsters.filter(m=>m.scene===RIFT_SCENE&&m.hp>0&&(!dept||m.dept===dept));

// 출현 지점: 본진 여섯 자리 중 하나. 플레이어 바로 옆(RIFT_SPAWN_GUARD)과 이미 몬스터가 선 자리는 피하고, 다 막히면 가장 먼 곳.
export function pickRiftSpawn(state,dept,rng=Math.random){
 const pts=riftSpawnPoints(dept),p=state.player;
 const free=pts.filter(q=>Math.hypot(q.x-p.x,q.y-p.y)>=RIFT_SPAWN_GUARD&&!state.monsters.some(m=>m.scene===RIFT_SCENE&&Math.hypot(m.x-q.x,m.y-q.y)<4));
 if(free.length)return {...free[Math.floor(rng()*free.length)]};
 return {...pts.reduce((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)>=Math.hypot(b.x-p.x,b.y-p.y)?a:b)};
}

// 처음 들어갈 때 40마리를 채운다. 모두 자기 본진 출현 지점에서 태어나되, 들어서자마자 텅 빈 중앙을 보지 않도록
// 같은 배회 규칙으로 잠깐(warmup 초) 미리 걸려 둔다 — 이미 던전 곳곳에 흩어져 섞여 있는 상태로 시작한다.
export function populateRift(state,rng=Math.random,warmup=45){
 for(const dept of RIFT_DEPTS){
  const kinds=RIFT_KINDS[dept];
  for(let i=0;i<RIFT_PER_DEPT;i++){
   const pts=riftSpawnPoints(dept),q=pts[i%pts.length];
   state.monsters.push(makeRiftMonster(kinds[i%kinds.length],q.x+(rng()*2-1)*3,q.y+(rng()*2-1)*3,rng));
  }
 }
 const mobs=riftMonsters(state),step=.25;
 for(let t=0;t<warmup;t+=step)for(const m of mobs)riftRoam(m,MONSTER_TYPES[m.kind],step,rng);   // 실제 게임과 같은 배회 규칙(combat.js riftRoam)
 for(const m of mobs)m.fade=0;
}
export function freshRiftState(){return {queue:[],flash:{},sigils:[],populated:false};}
export function clearRift(state){
 state.monsters=state.monsters.filter(m=>m.scene!==RIFT_SCENE);
 state.projectiles=(state.projectiles||[]).filter(p=>p.scene!==RIFT_SCENE);
 state.drops=(state.drops||[]).filter(d=>d.scene!==RIFT_SCENE);
 state.effects=(state.effects||[]).filter(e=>e.scene!==RIFT_SCENE);
 delete state.dungeon;
}
export function enterRift(state,rng=Math.random){
 clearRift(state);
 state.scene=RIFT_SCENE;Object.assign(state.player,{...RIFT_ARRIVAL,path:[]});
 state.dungeon=freshRiftState();populateRift(state,rng);state.dungeon.populated=true;
}
export function exitRift(state){
 clearRift(state);
 state.scene='campus';Object.assign(state.player,{...RIFT_RETURN,path:[]});
}

// 매 프레임(simulation.js updateSimulation). 던전 밖이면 남은 던전 몬스터 · 투사체 · 드롭을 치우고 끝.
export function updateRift(state,dt,rng=Math.random){
 if(state.scene!==RIFT_SCENE){
  if(state.dungeon||state.monsters.some(m=>m.scene===RIFT_SCENE))clearRift(state);
  return;
 }
 const g=state.dungeon??=freshRiftState();
 if(!g.populated){populateRift(state,rng);g.populated=true;}
 // 모자란 만큼 리스폰 대기열에 넣는다(학과마다 살아 있는 수 + 대기 중 = 10).
 for(const dept of RIFT_DEPTS){
  const missing=RIFT_PER_DEPT-riftMonsters(state,dept).length-g.queue.filter(q=>q.dept===dept).length;
  for(let i=0;i<missing;i++)g.queue.push({dept,t:RIFT_RESPAWN,kind:null,point:null});
 }
 for(const q of g.queue){
  q.t-=dt;
  if(!q.point&&q.t<=RIFT_CUE){                                    // 리스폰 직전: 본진 코어가 짧게 빛나고 출현 문양이 켜진다
   q.point=pickRiftSpawn(state,q.dept,rng);
   const kinds=RIFT_KINDS[q.dept],alive=riftMonsters(state,q.dept);
   q.kind=kinds.reduce((a,b)=>alive.filter(m=>m.kind===a).length<=alive.filter(m=>m.kind===b).length?a:b);   // 근접 · 원거리 수를 맞춘다
   g.flash[q.dept]=RIFT_CUE+.3;
   g.sigils.push({x:q.point.x,y:q.point.y,dept:q.dept,life:RIFT_CUE+.5,full:RIFT_CUE+.5});
  }
  if(q.t<=0){state.monsters.push(makeRiftMonster(q.kind||RIFT_KINDS[q.dept][0],q.point.x,q.point.y,rng));q.done=true;}
 }
 g.queue=g.queue.filter(q=>!q.done);
 for(const k of Object.keys(g.flash))if((g.flash[k]-=dt)<=0)delete g.flash[k];
 g.sigils=g.sigils.filter(s=>(s.life-=dt)>0);
}
export {riftCore};
