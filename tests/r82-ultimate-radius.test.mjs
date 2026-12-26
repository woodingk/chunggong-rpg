// Revision 82 · 최고 기술(R) 범위 · 적중 판정 정상화
//   공통 반경 COMBAT.rRadius(54, 예전 학과별 42 · 30 · 52 · 36 평균 40 × 1.35) · 원 ↔ 몸체(hitRadius) 겹침 판정
//   · 판정 원 = 연출 지면 원 · 원이 보이는 동안 들어온 적도 한 번 · 한 번의 R 에 직접 피해 1회
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createState} from '../src/state.js';
import {COMBAT,CONFIG} from '../src/config.js';
import {ULTIMATES} from '../src/growth.js';
import {makeMonster,attack,updateCombat,hitRadius,HIT_RADIUS,MONSTER_TYPES,ultimateTouches,R_ACTIVE,ultimateDamage} from '../src/combat.js';
import {drawUltimateVfx,groundEllipse,R_LIFE} from '../src/combat-vfx.js';
import {markAdminState} from '../src/admin-mode.js';
import {ULT_STATUS} from '../src/ult-status.js';
import {SaveService,LocalSaveRepository} from '../src/save.js';

const DEPTS=['architecture','machine','electric','civil'];
const R=COMBAT.rRadius;
const src=f=>readFileSync(new URL(`../src/${f}`,import.meta.url),'utf8');
// 탁 트인 캠퍼스 자리(건물 · 경계에서 먼 곳): 교문 앞 광장
const O={x:520,y:470};
function setup(dept,kind,dist,{angle=Math.PI,hp=99999}={}){
 const s=markAdminState(createState(dept));s.npcs=[];s.effects=[];s.drops=[];s.scene='campus';Object.assign(s.player,{x:O.x,y:O.y,invulnerable:99});
 const m=makeMonster(kind,O.x+Math.cos(angle)*dist,O.y+Math.sin(angle)*dist,'campus','t');m.hp=m.maxHp=hp;m.fade=0;m.pause=99;if(kind==='boss'){m.phase='idle';m.bossStage=4;}
 s.monsters=[m];return {s,m};
}
const directHits=s=>s.effects.filter(e=>e.kind==='hit'&&e.source==='player'&&!e.shock).length;

// ── 범위 하나 ─────────────────────────────────────────
test('1 · one shared R radius: 54 = old average (42·30·52·36 → 40) × 1.35, and ≥ Q × 1.2',()=>{
 const old=[42,30,52,36],avg=old.reduce((a,b)=>a+b)/4;
 assert.equal(R,Math.round(avg*1.35));assert.equal(R,54);
 assert.ok(R>=COMBAT.qRange*1.2,`R ${R} ≥ Q ${COMBAT.qRange} × 1.2`);
 for(const d of DEPTS)assert.equal(ULTIMATES[d].radius,R,d);
 assert.match(src('growth.js'),/radius:COMBAT\.rRadius,power:120/);assert.doesNotMatch(src('growth.js'),/radius:\d/,'숫자로 따로 적힌 반경이 없다');
});
test('2 · the drawn R circle is the damage circle: same centre and radius in the effect',()=>{
 for(const d of DEPTS){const {s}=setup(d,'mud',200);attack(s,'r',{x:1,y:0});
  const u=s.effects.find(e=>e.kind==='ultimate');assert.equal(u.radius,R);assert.deepEqual([u.x,u.y],[O.x,O.y]);}
 // 지면 타원은 월드 원을 정확히 투영한다(둘레의 월드 점이 타원 위에 있다)
 const p=(x,y,z=0)=>({x:640+(x-y)*.8*CONFIG.zoom,y:470+(x+y)*.42*CONFIG.zoom-z*CONFIG.zoom}),d={p};
 const g=groundEllipse(d,O.x,O.y,R);
 for(let a=0;a<16;a++){const q=p(O.x+Math.cos(a/16*Math.PI*2)*R,O.y+Math.sin(a/16*Math.PI*2)*R);
  const k=Math.hypot((q.x-g.x)/g.rx,(q.y-g.y)/g.ry);assert.ok(Math.abs(k-1)<.035,`${a}: ${k}`);}
});
// 변환을 따라가며 그린 점을 모으는 가짜 캔버스
function tracingCanvas(){
 let M=[1,0,0,1,0,0],clipped=false;const stack=[],pts=[];
 const mul=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
 const put=(x,y)=>clipped||pts.push({x:M[0]*x+M[2]*y+M[4],y:M[1]*x+M[3]*y+M[5]});
 const grad={addColorStop(){}};
 const c={globalAlpha:1,save(){stack.push({M,a:this.globalAlpha,clipped});},restore(){const t=stack.pop();M=t.M;this.globalAlpha=t.a;clipped=t.clipped;},
  translate(x,y){M=mul(M,[1,0,0,1,x,y]);},scale(x,y){M=mul(M,[x,0,0,y,0,0]);},rotate(r){M=mul(M,[Math.cos(r),Math.sin(r),-Math.sin(r),Math.cos(r),0,0]);},
  transform(a,b,cc,d,e,f){M=mul(M,[a,b,cc,d,e,f]);},setTransform(a,b,cc,d,e,f){M=[a,b,cc,d,e,f];},
  moveTo:put,lineTo:put,quadraticCurveTo(a,b,x,y){put(x,y);},bezierCurveTo(a,b,cc,d,x,y){put(x,y);},
  ellipse(x,y,rx,ry,rot=0,s=0,e=Math.PI*2){for(let i=0;i<=24;i++){const t=s+(e-s)*i/24;put(x+Math.cos(rot)*rx*Math.cos(t)-Math.sin(rot)*ry*Math.sin(t),y+Math.sin(rot)*rx*Math.cos(t)+Math.cos(rot)*ry*Math.sin(t));}},
  arc(x,y,r,s=0,e=Math.PI*2){this.ellipse(x,y,r,r,0,s,e);},rect(x,y,w,h){put(x,y);put(x+w,y+h);},fillRect(x,y,w,h){put(x,y);put(x+w,y+h);},strokeRect(x,y,w,h){put(x,y);put(x+w,y+h);},
  beginPath(){},closePath(){},fill(){},stroke(){},clip(){clipped=true;},   // 원 안으로 잘린 그림(도면 격자)은 원 밖에 보이지 않는다
  setLineDash(){},fillText(){},strokeText(){},measureText:()=>({width:10}),
  createLinearGradient:()=>grad,createRadialGradient:()=>grad};
 return {c,pts};
}
test('3 · no ground-layer R drawing reaches past the damage circle (all four departments, whole animation)',()=>{
 for(const dept of DEPTS){
  const {c,pts}=tracingCanvas();const p=(x,y,z=0)=>({x:640+(x-y)*.8*CONFIG.zoom,y:470+(x+y)*.42*CONFIG.zoom-z*CONFIG.zoom});
  const d={c,p,label(){}};const e={kind:'ultimate',x:O.x,y:O.y,radius:R,department:dept,full:R_LIFE,name:'x'};
  for(let i=0;i<=40;i++){e.life=R_LIFE*(1-i/40)||.001;drawUltimateVfx(d,e,'ground',i/10);}
  const g=groundEllipse(d,O.x,O.y,R);let worst=0;
  for(const q of pts)worst=Math.max(worst,Math.hypot((q.x-g.x)/g.rx,(q.y-g.y)/g.ry));
  assert.ok(pts.length>500,dept);assert.ok(worst<=1.005,`${dept}: 가장 바깥 ${worst.toFixed(3)} × 반경`);
 }
});
test('4 · explosion flashes keep their old on-screen size (the circle grows, the particles do not flood the screen)',()=>{
 const code=src('combat-vfx.js');
 assert.match(code,/const ULT_BURST_RADIUS=\{architecture:42,machine:30,electric:52,civil:36\};/);
 for(const k of ['g.rx\\*1\\.1\\*g\\.detail','g.rx\\*1\\.25\\*g\\.detail','g.rx\\*1\\.05\\*g\\.detail','g.rx\\*1\\.15\\*g\\.detail'])assert.match(code,new RegExp(k));
 assert.doesNotMatch(code,/burstFx\(c,[^)]*g\.rx\*1\.\d+,pal/,'폭발 크기는 모두 detail 을 곱한다');
});

// ── 몸체 판정 ─────────────────────────────────────────
const KINDS=[['mud','일반 소형'],['android','고장난 엘리베이터'],['drone','잠자리 드론'],['golem','대형 벽돌 골렘'],['cogger','대형 절삭 포탑'],['boss','공명체']];
test('5 · every monster kind has a body radius at least its movement radius; big bodies are bigger',()=>{
 for(const kind of Object.keys(MONSTER_TYPES)){const m=makeMonster(kind,0,0);assert.ok(hitRadius(m)>=m.radius,kind);assert.ok(HIT_RADIUS[kind]>0,kind);}
 assert.ok(hitRadius(makeMonster('android',0,0))>=6);assert.ok(hitRadius(makeMonster('boss',0,0))>=9);
});
test('6 · 7 · 8 · inside → hit, body crossing the edge (centre outside) → hit, body fully outside → miss',()=>{
 for(const [kind,label] of KINDS)for(const dept of DEPTS){
  const h=hitRadius(makeMonster(kind,0,0));
  const inside=setup(dept,kind,R*.5);attack(inside.s,'r',{x:1,y:0});assert.ok(inside.m.hp<99999,`${label} ${dept} 안`);
  const edge=setup(dept,kind,R+h*.7);assert.ok(edge.m.x<O.x-R,'중심은 원 밖');attack(edge.s,'r',{x:1,y:0});assert.ok(edge.m.hp<99999,`${label} ${dept} 경계(몸 30%)`);
  const out=setup(dept,kind,R+h+.3);attack(out.s,'r',{x:1,y:0});assert.equal(out.m.hp,99999,`${label} ${dept} 밖`);
 }
});
test('9 · the screenshot case: civil R, broken elevator standing on the left rim — hit + mud root; a step further — nothing',()=>{
 const h=hitRadius(makeMonster('android',0,0));
 const near=setup('civil','android',R+h-1.5,{angle:Math.PI*.9});attack(near.s,'r',{x:1,y:0});
 assert.ok(near.m.hp<99999);assert.ok(near.m.status.root>0);assert.ok(near.s.effects.some(e=>e.kind==='hit'&&e.source==='player'));
 const far=setup('civil','android',R+h+1,{angle:Math.PI*.9});attack(far.s,'r',{x:1,y:0});assert.equal(far.m.hp,99999);assert.equal(far.m.status,undefined);
});
test('10 · four departments, same geometry: same reach, own side effects',()=>{
 const h=hitRadius(makeMonster('golem',0,0));
 for(const dept of DEPTS){const {s,m}=setup(dept,'golem',R+h*.5);attack(s,'r',{x:1,y:0});assert.ok(m.hp<99999,dept);
  const st=m.status||{};
  if(dept==='architecture')assert.ok(st.vuln>0);if(dept==='electric')assert.ok(st.shock?.total>0);if(dept==='civil')assert.ok(st.root>0);
  if(dept==='machine')assert.deepEqual(Object.keys(st),[]);}
});

// ── 원이 보이는 동안 · 중복 피해 없음 ─────────────────────
test('11 · one R cast = exactly one direct hit per enemy, even while the circle stays on screen',()=>{
 for(const dept of DEPTS){const {s,m}=setup(dept,'golem',10);attack(s,'r',{x:1,y:0});
  for(let i=0;i<180;i++){updateCombat(s,1/60,()=>{});s.player.hp=100;}
  assert.equal(directHits(s),0,'연출용 숫자는 이미 사라졌다');
  const t=setup(dept,'golem',10);attack(t.s,'r',{x:1,y:0});const once=99999-t.m.hp;const seen=new Set();const note=()=>t.s.effects.filter(e=>e.kind==='hit'&&e.source==='player'&&!e.shock).forEach(e=>seen.add(e));note();
  for(let i=0;i<120;i++){updateCombat(t.s,1/60,()=>{});note();}
  assert.equal(seen.size,1,`${dept} 직접 피해 숫자 1개`);assert.ok(once>0);
 }
});
test('12 · an enemy that walks into the visible circle is hit once; after the circle fades it is not',()=>{
 const {s,m}=setup('machine','drone',R+20);attack(s,'r',{x:1,y:0});assert.equal(m.hp,99999,'쓴 순간에는 원 밖');
 for(let i=0;i<30;i++)updateCombat(s,1/60,()=>{});m.x=O.x-R*.6;m.y=O.y;                  // 0.5초 뒤 원 안으로
 updateCombat(s,1/60,()=>{});const after=m.hp;assert.ok(after<99999,'들어오면 맞는다');
 for(let i=0;i<60;i++)updateCombat(s,1/60,()=>{});assert.equal(m.hp,after,'다시 맞지 않는다');
 const late=setup('machine','drone',R+20);attack(late.s,'r',{x:1,y:0});
 for(let t=0;t<R_ACTIVE+.05;t+=1/60)updateCombat(late.s,1/60,()=>{});late.m.x=O.x-5;late.m.y=O.y;late.m.pause=99;
 for(let i=0;i<20;i++)updateCombat(late.s,1/60,()=>{});assert.equal(late.m.hp,99999,'원이 흐려진 뒤에는 없다');
 assert.ok(Math.abs(R_ACTIVE-R_LIFE*.84)<1e-9);
});
test('13 · direct damage of a late hit is the cast value; the cast gives combat proficiency once',()=>{
 const a=setup('electric','mud',10);attack(a.s,'r',{x:1,y:0});const direct=99999-a.m.hp;
 const b=setup('electric','mud',R+30);attack(b.s,'r',{x:1,y:0});b.m.x=O.x+8;b.m.y=O.y;b.m.pause=99;const before=b.s.proficiencies.combat;
 updateCombat(b.s,1/60,()=>{});assert.equal(99999-b.m.hp,direct);assert.equal(b.s.proficiencies.combat,before+1);
 const c=setup('electric','mud',10);c.s.monsters.push(Object.assign(makeMonster('mud',O.x+R+30,O.y,'campus','t2'),{hp:99999,maxHp:99999,fade:0,pause:99}));
 attack(c.s,'r',{x:1,y:0});const p1=c.s.proficiencies.combat;c.s.monsters[1].x=O.x+9;updateCombat(c.s,1/60,()=>{});assert.equal(c.s.proficiencies.combat,p1,'한 번의 R 은 숙련 1');
});
test('14 · flying drones are never filtered; dead or other-scene enemies are',()=>{
 const {s,m}=setup('civil','drone',20);attack(s,'r',{x:1,y:0});assert.ok(m.hp<99999);
 const dead=setup('civil','drone',20);dead.m.hp=0;attack(dead.s,'r',{x:1,y:0});assert.equal(dead.s.effects.filter(e=>e.kind==='hit').length,0);
 const away=setup('civil','drone',20);away.m.scene='main';attack(away.s,'r',{x:1,y:0});assert.equal(away.m.hp,99999);
});
test('15 · the boss: body overlapping the rim is hit; the phase-shift invulnerability still holds',()=>{
 const h=hitRadius(makeMonster('boss',0,0));
 const edge=setup('architecture','boss',R+h*.6,{hp:2700});assert.ok(edge.m.x<O.x-R);attack(edge.s,'r',{x:1,y:0});assert.ok(edge.m.hp<2700);
 const out=setup('architecture','boss',R+h+.5,{hp:2700});attack(out.s,'r',{x:1,y:0});assert.equal(out.m.hp,2700);
 const shift=setup('architecture','boss',10,{hp:2700});shift.m.phase='shift';attack(shift.s,'r',{x:1,y:0});assert.equal(shift.m.hp,2700,'형태 전환 무적');
});
test('16 · balance untouched: power, cooldown, statuses, Q and the damage formula are the same',()=>{
 assert.deepEqual(DEPTS.map(d=>ULTIMATES[d].power),[120,150,125,115]);
 assert.deepEqual(DEPTS.map(d=>ULTIMATES[d].knockback),[3,11,undefined,6]);
 assert.equal(COMBAT.qRange,30);assert.equal(COMBAT.qPower,1.45);assert.equal(COMBAT.qCooldown,2.5);
 assert.equal(ULT_STATUS.shockShare,.2);assert.equal(ULT_STATUS.vulnBonus,.15);assert.equal(ULT_STATUS.rootTime,3);
 const {s}=setup('machine','mud',200);attack(s,'r',{x:1,y:0});assert.equal(s.player.rCooldown,18);
 assert.equal(ultimateDamage(ULTIMATES.machine,20,{power:0}),Math.round(Math.max(150*Math.max(1,20/COMBAT.ultimateAttackRef),0)));
});
test('17 · live R circles are not saved: a loaded game does not keep hitting',()=>{
 const {s}=setup('civil','mud',R+30);attack(s,'r',{x:1,y:0});
 const mem=new Map(),svc=new SaveService(new LocalSaveRepository({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)}));
 s.flags.adminMode=false;delete s.flags.adminMode;svc.save(s);const l=svc.load(s.slot);
 const m=makeMonster('mud',O.x+5,O.y,'campus','n');m.hp=m.maxHp=99999;m.fade=0;m.pause=99;l.monsters=[m];l.effects=l.effects||[];
 updateCombat(l,1/60,()=>{});assert.equal(m.hp,99999);
});
test('18 · the debug overlay is development-only (localhost + ?rdebug) and shares the same radii',()=>{
 const r=src('renderer.js');
 assert.match(r,/this\.debugHit=\(\(\)=>\{try\{return \['127\.0\.0\.1','localhost'\]\.includes\(location\.hostname\)&&new URLSearchParams\(location\.search\)\.has\('rdebug'\);/);
 assert.match(r,/groundEllipse\(d,e\.x,e\.y,e\.radius\)/);assert.match(r,/groundEllipse\(d,m\.x,m\.y,hitRadius\(m\)\)/);
 assert.ok(ultimateTouches({x:0,y:0,radius:R},{x:R+HIT_RADIUS.android,y:0,kind:'android',radius:3}));
 assert.ok(!ultimateTouches({x:0,y:0,radius:R},{x:R+HIT_RADIUS.android+.01,y:0,kind:'android',radius:3}));
});
