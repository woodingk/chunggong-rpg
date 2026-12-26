// ── 숨겨진 상시 사냥 던전 '공명 균열 · 오염된 지하 공동실습장' (Revision 90) ─────────────
// 이 파일은 순수한 데이터와 계산만 담는다(다른 게임 모듈을 불러오지 않는다).
// world.js(경계 · 충돌물) · combat.js(배회 목표 · 드롭 확률) · dungeon.js(출현 · 리스폰) · dungeon-art.js(그림)가 함께 읽는다.
//
// 방향은 캠퍼스 지도(M)와 같다: 북 = y 작은 쪽, 동 = x 큰 쪽, 남 = y 큰 쪽, 서 = x 작은 쪽.
// 화면(등각)에서는 북 = 오른쪽 위, 동 = 오른쪽 아래, 남 = 왼쪽 아래, 서 = 왼쪽 위.

export const RIFT_SCENE='rift';
export const RIFT_NAME='공명 균열 · 오염된 지하 공동실습장';
// 정사각형 한 변. 화면 하나(1280 × 800, 줌 7.2)는 바닥 약 29,000칸²를 비춘다.
// 운동장 넓이(트랙 포함 약 220 × 320 ≈ 70,000칸²)의 80 ~ 100% 로 만들면 40마리 중 15 ~ 20마리가 늘 한 화면에 들어와
// '주변에 4 ~ 8마리' 목표와 맞지 않았다. 실제 배회 규칙으로 시뮬레이션해(tests/r90-rift-dungeon.test.mjs 밀도 검사)
// 본진 앞 · 길목 · 중앙 어디에 서도 평균 5 ~ 9마리가 보이는 480 으로 정했다(걷기 27칸/초로 끝에서 끝까지 약 18초).
export const RIFT_SIZE=480;
const L=RIFT_SIZE;
export const RIFT_DEPTH=Math.round(L*.2);                 // 본진 깊이(한 변의 20%)

// 던전 강화 배율 — 던전에서 만든 몬스터에만 붙는다(MONSTER_TYPES 원본은 그대로).
// 몬스터에는 방어력 수치가 없으므로 '방어력 ×1.3'은 받는 피해 ÷ 1.3 으로 적용한다.
export const RIFT_MOD=Object.freeze({hp:2.5,attack:1.5,defense:1.3});
export const RIFT_PER_DEPT=10;
export const RIFT_RESPAWN=10;                             // 처치 뒤 같은 학과 강화 몬스터가 다시 나오기까지(초)
export const RIFT_CUE=.7;                                 // 리스폰 직전 공명 코어 · 바닥 문양이 빛나는 시간(초)
export const RIFT_SPAWN_GUARD=30;                         // 플레이어와 이보다 가까운 출현 지점은 피한다(캠핑 방지)
export const RIFT_WANDER_SPEED=.7;                        // 던전 몬스터 배회 속도(종족 speed × 이 값, 필드 .45) — 넓은 던전을 실제로 오가도록 조금 빠르게

// 던전 전용 보상(필드의 1/4): 상점 포인트 25% 확률로 1점, 충공 코인 3개 15% · 2개 5% · 1개 5% · 없음 75%.
// 장비 판정은 필드와 같은 rollEquipmentDrop 을 그대로 쓴다.
export const RIFT_DROPS=Object.freeze({point:.25,coins:Object.freeze([[3,.15],[2,.05],[1,.05]])});
export function rollRiftPoint(rng=Math.random){return rng()<RIFT_DROPS.point;}
export function rollRiftCoinCount(rng=Math.random){
 const r=rng();let edge=0;
 for(const [count,chance] of RIFT_DROPS.coins){edge=Math.round((edge+chance)*1e6)/1e6;if(r<edge)return count;}
 return 0;
}

export const RIFT_DEPTS=Object.freeze(['architecture','electric','civil','machine']);
export const RIFT_SIDE=Object.freeze({architecture:'north',electric:'east',civil:'south',machine:'west'});
export const RIFT_KINDS=Object.freeze({architecture:['golem','brush'],electric:['firefly','android'],civil:['mud','drone'],machine:['servo','cogger']});
export const RIFT_LABEL=Object.freeze({architecture:'건축디자인과 · 붉은 설계 성소',electric:'전기전자과 · 고전압 변전 구역',civil:'토목시스템과 · 붕괴된 지반 공사장',machine:'자동화기계과 · 과부하 기계 공장'});
// 학과 공명 색(바닥 균열 · 코어 · 오라). glow 는 밝은 빛, deep 은 그늘.
export const RIFT_COLOR=Object.freeze({
 architecture:{main:'#d8473f',glow:'#ff7a6a',deep:'#5a1d1c'},
 electric:{main:'#3d9cf0',glow:'#8fd6ff',deep:'#123553'},
 civil:{main:'#e0a93a',glow:'#ffd77a',deep:'#4f3a14'},
 machine:{main:'#b9824a',glow:'#f0b57a',deep:'#3f2a17'}
});

// 본진 좌표계: edge = 바깥 벽 가운데, inward = 중앙 쪽, along = 벽을 따라. world = edge + along·u + inward·v
const FRAME={
 north:{edge:{x:L/2,y:0},inward:{x:0,y:1},along:{x:1,y:0}},
 east:{edge:{x:L,y:L/2},inward:{x:-1,y:0},along:{x:0,y:1}},
 south:{edge:{x:L/2,y:L},inward:{x:0,y:-1},along:{x:-1,y:0}},
 west:{edge:{x:0,y:L/2},inward:{x:1,y:0},along:{x:0,y:-1}}
};
export function riftLocal(dept,u,v){
 const f=FRAME[RIFT_SIDE[dept]];
 return {x:f.edge.x+f.along.x*u+f.inward.x*v,y:f.edge.y+f.along.y*u+f.inward.y*v};
}
// 본진 안 물체 하나: 가운데(u,v), 크기 a(벽을 따라) × b(깊이). 세계 좌표의 축 정렬 상자로 바꾼다.
function localBox(dept,u,v,a,b){
 const c=riftLocal(dept,u,v),f=FRAME[RIFT_SIDE[dept]],alongX=f.along.x!==0;
 const w=alongX?a:b,d=alongX?b:a;
 return {x:c.x-w/2,y:c.y-d/2,w,d};
}
// 본진 안 배치(u, v)는 한 변 340 기준으로 적고 실제 크기에 맞춰 늘린다(S). 물체 크기 · 높이는 그대로.
const S=L/340;
export const RIFT_CORE_V=Math.round(32*S),RIFT_LANDMARK_V=Math.round(12*S);
export function riftCore(dept){return riftLocal(dept,0,RIFT_CORE_V);}
export const RIFT_CENTER=Object.freeze({x:L/2,y:L/2});

// 본진 구조물(u, v, a, b, 종류, 높이). 바깥 벽 쪽으로 반원처럼 둘러서고 중앙 쪽은 넓게 열어 둔다.
const BASE_PROPS={
 architecture:[[-44,14,12,10,'frame',16],[44,14,12,10,'frame',16],[-70,24,4,4,'pillar',13],[70,24,4,4,'pillar',13],
  [-84,50,4,4,'pillar',11],[84,50,4,4,'pillar',11],[-58,44,11,3,'tri',9],[58,44,11,3,'tri',9],[-24,8,10,6,'holo',10],[24,8,10,6,'holo',10]],
 electric:[[-44,14,12,9,'transformer',9],[44,14,12,9,'transformer',9],[-70,26,6,6,'coil',10],[70,26,6,6,'coil',10],
  [-84,50,3,3,'electrode',14],[84,50,3,3,'electrode',14],[-58,46,3,3,'electrode',12],[58,46,3,3,'electrode',12],[-24,8,8,5,'cabinet',8],[24,8,8,5,'cabinet',8]],
 civil:[[-44,14,13,10,'rock',7],[44,14,12,11,'rock',8],[-82,50,9,8,'rock',5],[82,50,10,7,'rock',6],[-60,40,12,2.5,'barricade',3.5],[60,40,12,2.5,'barricade',3.5],
  [-70,22,2,2,'worklight',13],[70,22,2,2,'worklight',13],[-24,8,8,5,'rebar',7],[24,8,8,5,'rebar',7]],
 machine:[[-44,14,14,3,'gear',16],[44,14,14,3,'gear',16],[-70,26,5,5,'piston',10],[70,26,5,5,'piston',10],[-60,46,16,5,'conveyor',3],[60,46,16,5,'conveyor',3],
  [-84,52,5,5,'piston',8],[84,52,5,5,'piston',8],[-24,8,8,6,'crate',6],[24,8,8,6,'crate',6]]
};
const LANDMARK={architecture:['tower',40],electric:['tesla',34],civil:['drill',28],machine:['gearTower',30]};
// 네 모서리(본진 사이)의 검은 공명 결정 — 본진 경계를 눈으로 나눈다.
const CORNER_SHARDS=[[.07,.13,6,12],[.13,.07,5,10],[.05,.05,7,15]];

export const RIFT_EXIT=Object.freeze({x:L/2-5,y:L/2-3,w:10,d:6});
export const RIFT_ARRIVAL=Object.freeze({x:L/2,y:L/2+20});   // 귀환 균열 F 범위(11) 밖 — 들어오자마자 나가기 안내가 뜨지 않게

// 던전의 물체 목록(world.furniture('rift')). 한 번만 만든다.
export const RIFT_PROPS=(()=>{
 const out=[];
 for(const dept of RIFT_DEPTS){
  BASE_PROPS[dept].forEach(([u,v,a,b,kind,h],i)=>out.push({id:`rift-${dept}-${kind}-${i}`,type:'rift-prop',kind,dept,h,...localBox(dept,u*S,v*S,a,b),solid:true,interactive:false}));
  const [kind,h]=LANDMARK[dept];
  out.push({id:`rift-${dept}-landmark`,type:'rift-prop',kind,dept,h,landmark:true,...localBox(dept,0,RIFT_LANDMARK_V,14,14),solid:true,interactive:false});
  out.push({id:`rift-${dept}-core`,type:'rift-core',dept,h:9,...localBox(dept,0,RIFT_CORE_V,8,8),solid:true,interactive:false});
 }
 for(const [sx,sy] of [[0,0],[1,0],[0,1],[1,1]])CORNER_SHARDS.forEach(([fx,fy,s,h],i)=>{
  const cx=sx?L-L*fx:L*fx,cy=sy?L-L*fy:L*fy;
  out.push({id:`rift-shard-${sx}${sy}-${i}`,type:'rift-prop',kind:'shard',dept:null,h,x:cx-s/2,y:cy-s/2,w:s,d:s,solid:true,interactive:false});
 });
 out.push({id:'rift-exit',type:'rift-exit',name:'귀환 균열 · 학교로 돌아가기',...RIFT_EXIT,reach:11,solid:false});
 return out;
})();

// 출현 지점: 각 본진 공명 코어 앞(중앙 쪽) 반원 위 여섯 자리.
const SPAWN_LOCAL=[[-24,46],[24,46],[-12,58],[12,58],[-40,62],[40,62]];
export function riftSpawnPoints(dept){return SPAWN_LOCAL.map(([u,v])=>riftLocal(dept,u*S,v*S));}
// 자기 본진 배회 구역(벽을 따라 ±85, 깊이 22 ~ 80 — 본진 앞마당까지, 340 기준).
export function riftZonePoint(dept,rng=Math.random){return riftLocal(dept,(rng()*2-1)*85*S,(22+rng()*58)*S);}
// 중앙 공명 혼합 지대의 공통 경유지 9곳 + 본진과 중앙을 잇는 길목 4곳.
export const RIFT_WAYPOINTS=Object.freeze([
 ...[.33,.5,.67].flatMap(fx=>[.33,.5,.67].map(fy=>({x:L*fx,y:L*fy}))),
 {x:L/2,y:L*.27},{x:L*.73,y:L/2},{x:L/2,y:L*.73},{x:L*.27,y:L/2}
]);
// 배회 목표 뽑기: 먼저 '머물 구역'을 고르고(자기 본진 40% · 중앙 혼합 지대 30% · 다른 본진 30%) 그 구역 안에서 몇 번(2 ~ 4번) 옮겨 다닌 뒤
// 다음 구역을 다시 고른다. 한 걸음마다 멀리 떨어진 목표를 뽑으면 늘 가로지르는 중이라 모두 중앙에 몰리기 때문이다.
// 본진으로 끌어당기는 강한 끈(leash)은 없다 — 쫓다 놓치면 그 자리에서 다음 목표를 고를 뿐이다.
export const RIFT_ROAM=Object.freeze({own:.4,center:.3,hops:[2,4]});
// 중앙 목표: 경유지 하나를 고른 뒤 그 둘레(반경 RIFT_WAYPOINT_SPREAD)에서 고르게 — 몬스터가 한 점에 뭉치지 않고 넓은 중앙에 흩어진다.
export const RIFT_WAYPOINT_SPREAD=Math.round(L*.09);
function roamZonePoint(zone,rng){
 if(zone.kind==='center'){
  const w=RIFT_WAYPOINTS[Math.floor(rng()*RIFT_WAYPOINTS.length)],a=rng()*Math.PI*2,r=Math.sqrt(rng())*RIFT_WAYPOINT_SPREAD;
  return {x:w.x+Math.cos(a)*r,y:w.y+Math.sin(a)*r};
 }
 return riftZonePoint(zone.dept,rng);
}
export function pickRoamZone(dept,rng=Math.random){
 const r=rng(),[lo,hi]=RIFT_ROAM.hops,hops=lo+Math.floor(rng()*(hi-lo+1));
 if(r<RIFT_ROAM.own)return {kind:'own',dept,hops};
 if(r<RIFT_ROAM.own+RIFT_ROAM.center)return {kind:'center',dept:null,hops};
 const others=RIFT_DEPTS.filter(d=>d!==dept);
 return {kind:'other',dept:others[Math.floor(rng()*others.length)],hops};
}
// m: 던전 몬스터(dept · roam 을 읽고 고친다). blocked(p): 그 자리에 설 수 없으면 true.
export function pickRoamTarget(m,rng=Math.random,blocked=()=>false){
 for(let tries=0;tries<8;tries++){
  if(!m.roam||m.roam.hops<=0)m.roam=pickRoamZone(m.dept,rng);
  const p=roamZonePoint(m.roam,rng);
  p.x=Math.max(6,Math.min(L-6,p.x));p.y=Math.max(6,Math.min(L-6,p.y));
  if(!blocked(p)){m.roam.hops--;return p;}
 }
 m.roam=null;
 return {...RIFT_CENTER};
}
// 어느 학과 구역인지(그림 · 테스트용). 중앙 원 안이면 'center', 본진 깊이 안이면 그 학과, 나머지는 'edge'.
export function riftZoneOf(p){
 if(Math.hypot(p.x-L/2,p.y-L/2)<L*.22)return 'center';
 const d={architecture:p.y,electric:L-p.x,civil:L-p.y,machine:p.x};
 const best=RIFT_DEPTS.reduce((a,b)=>d[a]<=d[b]?a:b);
 return d[best]<=RIFT_DEPTH+6?best:'edge';
}

// 캠퍼스 쪽 입구: 승리관(205,172 ~ 261,224) 뒤편, 북쪽 담장과 건물 사이의 좁은 잔디 띠.
// Revision 98 · 승리관이 북쪽으로 16칸 옮겨져 입구 · 돌아오는 자리도 같은 만큼(넓힌 담장 안쪽).
export const RIFT_GATE=Object.freeze({id:'rift-gate',name:'공명 균열',type:'rift',x:232,y:134,w:12,d:6,reach:14,solid:false});
export const RIFT_RETURN=Object.freeze({x:238,y:150});   // 던전에서 돌아오면 서는 자리(균열 바로 앞)
export const RIFT_LOCKED_MESSAGE='공명 균열의 힘이 너무 강하다.\n최고 기술을 익힌 뒤 다시 와보자.';
