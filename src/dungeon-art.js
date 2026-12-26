// ── 공명 균열 던전 그림(Revision 90) ─────────────────────────────
// '보스의 공명에 오염된 지하 공동실습장': 네 학과 실습장이 검은 공명에 뒤틀려 하나의 전투장으로 합쳐진 모습.
// 게임 로직은 없다 — 위치 · 충돌은 dungeon-layout.js, 진행은 dungeon.js 가 맡는다.
// 성능: 바닥 무늬는 한 번의 등각 변환(groundSpace) 안에서 월드 좌표로 바로 그리고, 화면 밖 구조물 · 몬스터는 건너뛴다(inView).
import {CONFIG} from './config.js';
import {RIFT_SIZE,RIFT_DEPTH,RIFT_DEPTS,RIFT_COLOR,RIFT_LABEL,RIFT_EXIT,riftLocal,riftCore,riftSpawnPoints,RIFT_CENTER} from './dungeon-layout.js';

const L=RIFT_SIZE,Z=()=>CONFIG.zoom,TAU=Math.PI*2;
const CENTER_R=L*.29;                                         // 중앙 공명 혼합 지대(지름 = 한 변의 약 58%)
const BASE_ALONG=L*.31,BASE_IN=RIFT_DEPTH*1.2;                // 본진 바닥(반원) 크기
const FLOOR_TINT={architecture:'#2a1517',electric:'#0f1b29',civil:'#2b2a26',machine:'#2e1d10'};

function seeded(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
const hexA=(hex,a)=>hex+Math.max(0,Math.min(255,Math.round(a*255))).toString(16).padStart(2,'0');

// 화면 안인지(여유 margin px, 위로 솟은 높이 tall 월드 단위까지 포함).
export function inView(d,v,x,y,tall=0,margin=90){
 const p=d.p(x,y,0);
 return p.x>-margin&&p.x<v.w+margin&&p.y>-margin&&p.y-tall*Z()<v.h+margin;
}
// 바닥 평면 변환: 이 안에서는 월드 좌표(x,y)를 그대로 쓰면 등각 바닥 위에 정확히 그려진다.
function groundSpace(d,fn){
 const c=d.c,o=d.p(0,0,0),z=Z();
 c.save();c.translate(o.x,o.y);c.transform(.8*z,.42*z,-.8*z,.42*z,0,0);fn(c);c.restore();
}
function basePath(c,dept){
 c.beginPath();
 for(let i=0;i<=24;i++){const a=i/24*Math.PI,p=riftLocal(dept,Math.cos(a)*BASE_ALONG,Math.sin(a)*BASE_IN);i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y);}
 c.closePath();
}

// ── 고정 장식(한 번만 계산) ─────────────────────────────
const CRACKS=RIFT_DEPTS.map((dept,k)=>{                       // 각 본진 코어에서 중앙으로 흘러드는 학과색 균열
 const r=seeded(90+k),a=riftCore(dept),b=RIFT_CENTER,main=[];
 const n=14;
 for(let i=0;i<=n;i++){const u=i/n,w=(r()*2-1)*9*Math.sin(u*Math.PI);main.push({x:a.x+(b.x-a.x)*u+(b.y-a.y)/L*w*4,y:a.y+(b.y-a.y)*u-(b.x-a.x)/L*w*4});}
 const branches=[];
 for(let j=0;j<4;j++){
  const s=main[3+Math.floor(r()*8)],ang=r()*TAU,len=14+r()*22,pts=[s];
  for(let i=1;i<=4;i++)pts.push({x:s.x+Math.cos(ang+(r()-.5)*.8)*len*i/4,y:s.y+Math.sin(ang+(r()-.5)*.8)*len*i/4});
  branches.push(pts);
 }
 return {dept,main,branches};
});
const FLOOR_CRACKS=(()=>{const r=seeded(7),out=[];for(let i=0;i<34;i++){const x=20+r()*(L-40),y=20+r()*(L-40),pts=[{x,y}];let a=r()*TAU;for(let j=0;j<5;j++){a+=(r()-.5)*1.2;const l=3+r()*6;const q=pts[pts.length-1];pts.push({x:q.x+Math.cos(a)*l,y:q.y+Math.sin(a)*l});}out.push(pts);}return out;})();
const DEBRIS=(()=>{const r=seeded(13),out=[];for(let i=0;i<70;i++)out.push({x:8+r()*(L-16),y:8+r()*(L-16),s:.6+r()*1.6,a:r()*TAU});return out;})();
const MOTES=(()=>{const r=seeded(21),out=[];for(let i=0;i<46;i++)out.push({x:r()*L,y:r()*L,ph:r()*TAU,sp:.15+r()*.3,h:4+r()*16});return out;})();

// ── 바닥 ─────────────────────────────────────────────
export function drawRiftFloor(d,s,v){
 const c=d.c,t=v.t;
 c.fillStyle='#07060b';c.fillRect(0,0,v.w,v.h);
 // 뒤쪽(북 · 서) 벽 — 지하 실습장의 콘크리트 옹벽
 for(const [a,b,fill] of [[{x:0,y:0},{x:L,y:0},'#14121b'],[{x:0,y:0},{x:0,y:L},'#0f0e15']]){
  d.poly([{...a,z:0},{...b,z:0},{...b,z:16},{...a,z:16}],fill);
  for(let k=1;k<4;k++)d.line([{...a,z:k*4},{...b,z:k*4}],'#1d1a26',1);
 }
 // 벽에 번진 본진 색(북: 건축 붉은 설계선 · 서: 기계 청동빛)
 for(const [dept,a,b] of [['architecture',{x:L*.2,y:0},{x:L*.8,y:0}],['machine',{x:0,y:L*.2},{x:0,y:L*.8}]]){
  const col=RIFT_COLOR[dept];
  for(let k=0;k<3;k++){const z=3+k*4.2;d.line([{...a,z},{...b,z}],hexA(col.main,.35-k*.08),1.4);}
 }
 groundSpace(d,g=>{
  g.fillStyle='#17161d';g.fillRect(0,0,L,L);
  // 바닥 판석 줄눈
  g.lineWidth=.22;g.strokeStyle='#211f29';g.beginPath();
  for(let k=20;k<L;k+=20){g.moveTo(k,0);g.lineTo(k,L);g.moveTo(0,k);g.lineTo(L,k);}
  g.stroke();
  // 잔금 · 잔해
  g.strokeStyle='#0c0b11';g.lineWidth=.35;
  for(const pts of FLOOR_CRACKS){g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.stroke();}
  g.fillStyle='#24222c';
  for(const o of DEBRIS){g.beginPath();g.ellipse(o.x,o.y,o.s,o.s*.6,o.a,0,TAU);g.fill();}
  // 본진 바닥
  for(const dept of RIFT_DEPTS){
   g.save();basePath(g,dept);g.fillStyle=FLOOR_TINT[dept];g.fill();g.clip();
   BASE_FLOOR[dept](g,dept,t);
   g.restore();
   basePath(g,dept);g.strokeStyle=hexA(RIFT_COLOR[dept].main,.45);g.lineWidth=.6;g.stroke();
  }
  // 중앙 공명 혼합 지대 — 가장 넓고, 장애물이 가장 적다
  const C=RIFT_CENTER,grad=g.createRadialGradient(C.x,C.y,4,C.x,C.y,CENTER_R);
  grad.addColorStop(0,'#000000');grad.addColorStop(.35,'#06050a');grad.addColorStop(.8,'#100e16');grad.addColorStop(1,'#17161d00');
  g.fillStyle=grad;g.beginPath();g.arc(C.x,C.y,CENTER_R,0,TAU);g.fill();
  g.lineWidth=.5;
  for(let k=0;k<5;k++){                                         // 천천히 도는 검은 공명 고리
   const r=CENTER_R*(.22+k*.16),a0=t*(.12+k*.03)*(k%2?-1:1)+k;
   g.strokeStyle=`rgba(120,96,160,${.16-k*.02})`;g.beginPath();g.arc(C.x,C.y,r,a0,a0+2.2);g.stroke();
   g.beginPath();g.arc(C.x,C.y,r,a0+3.3,a0+4.6);g.stroke();
  }
  // 네 학과 균열
  for(const k of CRACKS){
   const col=RIFT_COLOR[k.dept],path=pts=>{g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));};
   g.lineJoin='round';g.lineCap='round';
   path(k.main);g.strokeStyle=hexA(col.main,.16);g.lineWidth=3.2;g.stroke();
   g.strokeStyle=hexA(col.main,.75);g.lineWidth=.7;g.stroke();
   g.setLineDash([5,26]);g.lineDashOffset=-t*18;g.strokeStyle=hexA(col.glow,.9);g.lineWidth=1;g.stroke();g.setLineDash([]);
   for(const b of k.branches){path(b);g.strokeStyle=hexA(col.main,.45);g.lineWidth=.45;g.stroke();}
  }
  // 출현 문양 자리(본진 코어 앞 반원 위) — 평소에는 흐릿하게
  for(const dept of RIFT_DEPTS)for(const p of riftSpawnPoints(dept)){g.strokeStyle=hexA(RIFT_COLOR[dept].main,.22);g.lineWidth=.35;g.beginPath();g.arc(p.x,p.y,3.4,0,TAU);g.stroke();}
  // 리스폰 직전: 바닥 문양이 켜진다
  for(const sg of s.dungeon?.sigils||[]){
   const col=RIFT_COLOR[sg.dept],p=1-sg.life/sg.full,a=Math.sin(Math.min(1,p*1.25)*Math.PI*.5);
   g.fillStyle=hexA(col.main,.18*a);g.beginPath();g.arc(sg.x,sg.y,5.5,0,TAU);g.fill();
   g.strokeStyle=hexA(col.glow,.9*a);g.lineWidth=.45;
   g.beginPath();g.arc(sg.x,sg.y,5.5,0,TAU);g.stroke();g.beginPath();g.arc(sg.x,sg.y,3.6,0,TAU);g.stroke();
   for(let i=0;i<6;i++){const q=t*2.2+i/6*TAU;g.beginPath();g.moveTo(sg.x+Math.cos(q)*3.6,sg.y+Math.sin(q)*3.6);g.lineTo(sg.x+Math.cos(q+.5)*5.5,sg.y+Math.sin(q+.5)*5.5);g.stroke();}
  }
  // 앞쪽(남 · 동) 가장자리 턱
  g.strokeStyle='#2c2935';g.lineWidth=1.2;g.beginPath();g.moveTo(L,0);g.lineTo(L,L);g.lineTo(0,L);g.stroke();
 });
 // 리스폰 문양 위로 솟는 빛기둥(마지막 순간)
 for(const sg of s.dungeon?.sigils||[]){
  const p=1-sg.life/sg.full;if(p<.55)continue;
  const col=RIFT_COLOR[sg.dept],a=Math.sin((p-.55)/.45*Math.PI);
  d.poly([{x:sg.x-1.5,y:sg.y+1.5,z:0},{x:sg.x+1.5,y:sg.y-1.5,z:0},{x:sg.x+.6,y:sg.y-.6,z:16},{x:sg.x-.6,y:sg.y+.6,z:16}],hexA(col.glow,.35*a));
 }
}
// 본진 바닥 무늬(본진 반원 안에 잘려 그려진다)
const BASE_FLOOR={
 architecture(g,dept,t){                                       // 붉은 설계 성소: 모눈 · 치수선 · 컴퍼스 원호
  const col=RIFT_COLOR.architecture,o=riftLocal(dept,0,0);
  g.lineWidth=.18;g.strokeStyle=hexA(col.main,.28);g.beginPath();
  for(let k=-L/2;k<=L/2;k+=6){g.moveTo(o.x+k,0);g.lineTo(o.x+k,BASE_IN+2);}for(let k=0;k<=BASE_IN+2;k+=6){g.moveTo(o.x-BASE_ALONG,k);g.lineTo(o.x+BASE_ALONG,k);}
  g.stroke();
  g.lineWidth=.4;g.strokeStyle=hexA(col.main,.55);g.beginPath();
  for(let k=-L/2;k<=L/2;k+=24){g.moveTo(o.x+k,0);g.lineTo(o.x+k,BASE_IN+2);}g.stroke();
  // 치수선(양 끝 눈금 + 화살촉 + 숫자)
  g.strokeStyle=hexA(col.glow,.7);g.fillStyle=hexA(col.glow,.75);g.lineWidth=.3;g.font='3px sans-serif';g.textAlign='center';
  for(const [u0,u1,v,label] of [[-70,-20,66,'5000'],[20,70,66,'5000'],[-30,30,74,'6000'],[-88,-50,30,'3800'],[50,88,30,'3800']]){
   const a=riftLocal(dept,u0,v),b=riftLocal(dept,u1,v);
   g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.moveTo(a.x,a.y-2);g.lineTo(a.x,a.y+2);g.moveTo(b.x,b.y-2);g.lineTo(b.x,b.y+2);g.stroke();
   g.fillText(label,(a.x+b.x)/2,a.y-1);
  }
  g.lineWidth=.35;g.strokeStyle=hexA(col.main,.6);
  const cc=riftLocal(dept,0,32);for(const r of [16,22,30]){g.beginPath();g.arc(cc.x,cc.y,r,Math.PI*.1+t*.05,Math.PI*.9+t*.05);g.stroke();}
 },
 electric(g,dept,t){                                           // 고전압 변전 구역: 회로 기판 바닥
  const col=RIFT_COLOR.electric,r=seeded(31);
  g.lineWidth=.35;g.lineJoin='miter';
  for(let i=0;i<16;i++){
   let u=(r()*2-1)*BASE_ALONG*.9,v=4+r()*10;const pts=[riftLocal(dept,u,v)];
   for(let j=0;j<4;j++){if(j%2)u+=(r()*2-1)*24;else v+=8+r()*14;pts.push(riftLocal(dept,u,v));}
   g.strokeStyle=hexA(col.main,.5);g.beginPath();pts.forEach((p,k)=>k?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.stroke();
   g.setLineDash([2,14]);g.lineDashOffset=-t*20-i*3;g.strokeStyle=hexA(col.glow,.85);g.stroke();g.setLineDash([]);
   const e=pts[pts.length-1];g.fillStyle=hexA(col.glow,.6);g.beginPath();g.arc(e.x,e.y,.9,0,TAU);g.fill();
  }
 },
 civil(g,dept,t){                                              // 붕괴된 지반 공사장: 갈라진 콘크리트 판 · 흙 · 안전띠
  const col=RIFT_COLOR.civil,r=seeded(47),o=riftLocal(dept,0,0);
  g.lineWidth=.3;g.strokeStyle='#14110c';g.beginPath();
  for(let k=-BASE_ALONG;k<=BASE_ALONG;k+=14){const a=riftLocal(dept,k,0),b=riftLocal(dept,k,BASE_IN);g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);}
  for(let k=0;k<=BASE_IN;k+=14){const a=riftLocal(dept,-BASE_ALONG,k),b=riftLocal(dept,BASE_ALONG,k);g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);}
  g.stroke();
  g.fillStyle='#3a2f1d';for(let i=0;i<14;i++){const p=riftLocal(dept,(r()*2-1)*BASE_ALONG*.8,8+r()*BASE_IN*.8);g.beginPath();g.ellipse(p.x,p.y,3+r()*6,2+r()*4,r()*3,0,TAU);g.fill();}
  // 땅 갈라짐(노란 작업등에 비친 틈)
  for(let i=0;i<7;i++){
   let p=riftLocal(dept,(r()*2-1)*BASE_ALONG*.7,10+r()*40),a=r()*TAU;g.beginPath();g.moveTo(p.x,p.y);
   for(let j=0;j<6;j++){a+=(r()-.5)*1.1;p={x:p.x+Math.cos(a)*5,y:p.y+Math.sin(a)*5};g.lineTo(p.x,p.y);}
   g.strokeStyle='#0a0805';g.lineWidth=1.1;g.stroke();g.strokeStyle=hexA(col.main,.35+.15*Math.sin(t*2+i));g.lineWidth=.3;g.stroke();
  }
  // 반원 가장자리 안전띠(노랑 · 검정)
  g.lineWidth=1.4;g.setLineDash([3,3]);g.strokeStyle='#d8b03a';basePath(g,dept);g.stroke();g.setLineDash([]);
  void o;
 },
 machine(g,dept,t){                                            // 과부하 기계 공장: 청동 체크 철판 · 리벳 · 기름 얼룩
  const col=RIFT_COLOR.machine,r=seeded(59);
  const I=Math.ceil(BASE_ALONG/12),J=Math.ceil(BASE_IN/12);
  for(let i=-I;i<I;i++)for(let j=0;j<J;j++){
   const a=riftLocal(dept,i*12,j*12),b=riftLocal(dept,i*12+12,j*12+12);
   g.fillStyle=(i+j)%2?'#3a2412':'#45301a';g.fillRect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(b.x-a.x),Math.abs(b.y-a.y));
  }
  g.fillStyle=hexA(col.main,.5);
  for(let i=-I;i<=I;i++)for(let j=0;j<=J;j++){const p=riftLocal(dept,i*12,j*12);g.beginPath();g.arc(p.x,p.y,.45,0,TAU);g.fill();}
  g.fillStyle='#0b0907b0';for(let i=0;i<8;i++){const p=riftLocal(dept,(r()*2-1)*BASE_ALONG*.8,10+r()*50);g.beginPath();g.ellipse(p.x,p.y,3+r()*5,2+r()*3,r()*3,0,TAU);g.fill();}
  // 바닥에 박힌 컨베이어 레일
  g.strokeStyle=hexA(col.glow,.3);g.lineWidth=.4;
  for(const v of [58,62]){const a=riftLocal(dept,-BASE_ALONG*.85,v),b=riftLocal(dept,BASE_ALONG*.85,v);g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();}
  void t;
 }
};

// ── 구조물 ───────────────────────────────────────────
const STEEL={roof:'#c4473f',wall:'#8f2a26',side:'#6d1f1c'};
function post(d,x,y,h,col=STEEL,s=.9,z=0){d.box(x-s/2,y-s/2,s,s,h,col.roof,col.wall,col.side,z);}
// 세로 판(긴 축 방향) 위의 점: u 는 0~1(긴 축), z 높이
function planePt(o,u,z){return o.w>=o.d?{x:o.x+o.w*u,y:o.y+o.d/2,z}:{x:o.x+o.w/2,y:o.y+o.d*u,z};}
function planeLen(o){return Math.max(o.w,o.d);}
function gearShape(d,o,cx,cz,R,teeth,rot,fill,stroke){
 const pts=[],len=planeLen(o);
 for(let i=0;i<teeth*2;i++){
  const a0=rot+i/(teeth*2)*TAU,rr=i%2?R*.82:R;
  for(const k of [-.28,.28]){const a=a0+k*TAU/(teeth*2);pts.push(planePt(o,cx+Math.cos(a)*rr/len,cz+Math.sin(a)*rr));}
 }
 d.poly(pts,fill,stroke,1);
 const hub=[];for(let i=0;i<14;i++){const a=i/14*TAU;hub.push(planePt(o,cx+Math.cos(a)*R*.32/len,cz+Math.sin(a)*R*.32));}
 d.poly(hub,'#3b2a1a',stroke,1);
 for(let i=0;i<4;i++){const a=rot+i/4*TAU;d.line([planePt(o,cx+Math.cos(a)*R*.32/len,cz+Math.sin(a)*R*.32),planePt(o,cx+Math.cos(a)*R*.74/len,cz+Math.sin(a)*R*.74)],'#5a3d22',2);}
}
function arc(d,a,b,col,seed,t,width=1.4){
 const r=seeded(seed+Math.floor(t*14)),pts=[a];
 for(let i=1;i<6;i++){const u=i/6;pts.push({x:a.x+(b.x-a.x)*u+(r()-.5)*2.2,y:a.y+(b.y-a.y)*u+(r()-.5)*2.2,z:a.z+(b.z-a.z)*u+(r()-.5)*2.2});}
 pts.push(b);d.line(pts,hexA(col,.35),width*3);d.line(pts,'#e9f7ff',width*.6);d.line(pts,col,width);
}
function glow(d,x,y,z,r,col,a){
 const c=d.c,p=d.p(x,y,z),R=r*Z(),g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,R);
 g.addColorStop(0,hexA(col,a));g.addColorStop(1,hexA(col,0));c.fillStyle=g;c.beginPath();c.arc(p.x,p.y,R,0,TAU);c.fill();
}
function groundGlow(d,x,y,r,col,a){
 const c=d.c,p=d.p(x,y,0),z=Z();
 c.save();c.translate(p.x,p.y);c.scale(1.1314*r*z,.594*r*z);
 const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,hexA(col,a));g.addColorStop(1,hexA(col,0));
 c.fillStyle=g;c.beginPath();c.arc(0,0,1,0,TAU);c.fill();c.restore();
}

const PROP={
 frame(d,o,t){                                                // 미완성 철골 골조
  const {x,y,w,d:dd,h}=o;
  for(const [px,py] of [[x,y],[x+w,y],[x,y+dd],[x+w,y+dd]])post(d,px,py,h);
  for(const z of [h*.5,h]){d.line([{x,y,z},{x:x+w,y,z},{x:x+w,y:y+dd,z}],'#b8423a',2.2);if(z<h)d.line([{x,y,z},{x,y:y+dd,z},{x:x+w,y:y+dd,z}],'#b8423a',2.2);}
  d.line([{x,y:y+dd,z:0},{x:x+w,y:y+dd,z:h*.5}],'#8f2a26',1.4);d.line([{x:x+w,y,z:0},{x:x+w,y:y+dd,z:h*.5}],'#8f2a26',1.4);
  const f=.5+.5*Math.sin(t*2+x);
  d.line([{x:x-1,y:y-1,z:h+2},{x:x+w+1,y:y-1,z:h+2},{x:x+w+1,y:y+dd+1,z:h+2},{x:x-1,y:y+dd+1,z:h+2},{x:x-1,y:y-1,z:h+2}],hexA('#ff6a5a',.35+.3*f),1);
 },
 pillar(d,o,t){
  d.box(o.x,o.y,o.w,o.d,o.h,'#3a2a2c','#2a1d1f','#211718');
  const f=.55+.45*Math.sin(t*1.6+o.x*.3);
  for(const [px,py] of [[o.x,o.y+o.d],[o.x+o.w,o.y+o.d],[o.x+o.w,o.y]])d.line([{x:px,y:py,z:.5},{x:px,y:py,z:o.h-.5}],hexA('#ff5a4a',.5*f+.2),1.4);
  d.box(o.x-.5,o.y-.5,o.w+1,o.d+1,1.2,'#4a3436','#341f21','#2a191b',o.h);
 },
 tri(d,o,t){                                                  // 떠 있는 삼각자 · 기하 도형
  const lift=1.5+Math.sin(t*1.2+o.x)*.6,H=o.h;
  d.poly([planePt(o,0,lift),planePt(o,1,lift),planePt(o,0,lift+H)],'#ff5a4a2e','#ff7a6a',1.4);
  d.poly([planePt(o,.18,lift+1.4),planePt(o,.62,lift+1.4),planePt(o,.18,lift+H*.62)],null,'#ff7a6a99',1);
  for(let i=1;i<10;i++)d.line([planePt(o,i/10,lift),planePt(o,i/10,lift+(i%2?.8:1.5))],'#ff9a8a',1);
 },
 holo(d,o,t){                                                 // 붉은 홀로그램 설계도
  d.box(o.x+o.w*.3,o.y+o.d*.3,o.w*.4,o.d*.4,1,'#3b2a2c','#2a1d1f','#211718');
  const f=.75+.25*Math.sin(t*9+o.x)*Math.sin(t*3.1);
  d.poly([planePt(o,0,2),planePt(o,1,2),planePt(o,1,o.h),planePt(o,0,o.h)],hexA('#ff4a3a',.12*f),hexA('#ff7a6a',.7*f),1);
  for(let i=1;i<5;i++){d.line([planePt(o,i/5,2),planePt(o,i/5,o.h)],hexA('#ff7a6a',.3*f),1);d.line([planePt(o,0,2+(o.h-2)*i/5),planePt(o,1,2+(o.h-2)*i/5)],hexA('#ff7a6a',.3*f),1);}
  d.line([planePt(o,.2,3.5),planePt(o,.2,7),planePt(o,.5,8.8),planePt(o,.8,7),planePt(o,.8,3.5),planePt(o,.2,3.5)],hexA('#ffd0c8',.85*f),1.2);
 },
 transformer(d,o,t){
  d.box(o.x,o.y,o.w,o.d,o.h,'#5d6a66','#3f4a47','#323b39');
  for(let i=1;i<6;i++){const xx=o.x+o.w*i/6;d.line([{x:xx,y:o.y+o.d,z:1},{x:xx,y:o.y+o.d,z:o.h-1}],'#2a3230',1.2);}
  for(let i=0;i<3;i++){const cx=o.x+o.w*(.25+i*.25),cy=o.y+o.d*.5;d.box(cx-.6,cy-.6,1.2,1.2,3,'#cfd8d6','#9aa7a4','#7f8c89',o.h);glow(d,cx,cy,o.h+3.4,1.6,'#8fd6ff',.7+.3*Math.sin(t*5+i));}
  if(Math.sin(t*3.3+o.x)>.6)arc(d,{x:o.x+o.w*.25,y:o.y+o.d*.5,z:o.h+3},{x:o.x+o.w*.75,y:o.y+o.d*.5,z:o.h+3},'#5ab8ff',o.x,t,1);
 },
 coil(d,o,t){
  const cx=o.x+o.w/2,cy=o.y+o.d/2,r=o.w/2;
  d.box(o.x,o.y,o.w,o.d,1,'#3a3f45','#2a2e33','#22262a');
  for(let z=1.5;z<o.h;z+=1.1)d.ellipse(cx,cy,r*.8,r*.8,null,z,'#c27a3a');
  d.ellipse(cx,cy,r*.9,r*.9,'#2f3a44',o.h,'#8fd6ff');
  glow(d,cx,cy,o.h+.5,3.2,'#5ab8ff',.45+.25*Math.sin(t*6+cx));
  if(Math.sin(t*4.1+cx)>.4)arc(d,{x:cx,y:cy,z:o.h},{x:cx+(Math.sin(t*7)*6),y:cy+5,z:0},'#5ab8ff',cx,t,1);
 },
 electrode(d,o,t){
  const cx=o.x+o.w/2,cy=o.y+o.d/2;
  d.box(o.x,o.y,o.w,o.d,o.h,'#56606a','#39424a','#2c343b');
  for(let z=2;z<o.h;z+=3)d.box(o.x-.3,o.y-.3,o.w+.6,o.d+.6,.5,'#c9d3da','#9aa6ad','#7f8a91',z);
  const p=.6+.4*Math.sin(t*7+cx);glow(d,cx,cy,o.h+1.2,4.2,'#5ab8ff',.55*p);
  d.ellipse(cx,cy,.9,.9,'#e6f7ff',o.h+1.2);
  if(Math.sin(t*2.7+cx*.7)>.75)arc(d,{x:cx,y:cy,z:o.h+1},{x:cx+(Math.cos(t*3+cx)*9),y:cy+(Math.sin(t*3+cx)*9),z:0},'#5ab8ff',cx*3,t,.9);
 },
 cabinet(d,o,t){
  d.box(o.x,o.y,o.w,o.d,o.h,'#4f5b63','#36414a','#2b343c');
  for(let i=0;i<4;i++){const on=Math.sin(t*4+i*1.7+o.x)>0;d.ellipse(o.x+o.w*(.2+i*.2),o.y+o.d,.35,.2,on?'#7dff9a':'#1d3a2a',o.h*.7);}
  d.rect(o.x+o.w*.15,o.y+o.d,o.w*.3,.01,'#e0c040',o.h*.35);
 },
 rock(d,o){
  const {x,y,w,d:dd,h}=o,i=w*.15;
  d.poly([{x,y:y+dd*.2,z:0},{x:x+w*.7,y,z:0},{x:x+w,y:y+dd*.5,z:0},{x:x+w*.8,y:y+dd,z:0},{x:x+w*.1,y:y+dd,z:0}],'#1d1914');
  d.poly([{x:x+w,y:y+dd*.5,z:0},{x:x+w*.8,y:y+dd,z:0},{x:x+w*.7-i,y:y+dd*.8,z:h},{x:x+w*.85,y:y+dd*.4,z:h*.85}],'#4b4033');
  d.poly([{x:x+w*.1,y:y+dd,z:0},{x:x+w*.8,y:y+dd,z:0},{x:x+w*.7-i,y:y+dd*.8,z:h},{x:x+w*.25,y:y+dd*.7,z:h*.8}],'#5d5040');
  d.poly([{x:x+w*.25,y:y+dd*.7,z:h*.8},{x:x+w*.7-i,y:y+dd*.8,z:h},{x:x+w*.85,y:y+dd*.4,z:h*.85},{x:x+w*.55,y:y+dd*.2,z:h*.7},{x:x+w*.2,y:y+dd*.35,z:h*.6}],'#706352');
  d.line([{x:x+w*.3,y:y+dd*.75,z:h*.7},{x:x+w*.5,y:y+dd*.85,z:h*.4},{x:x+w*.45,y:y+dd,z:0}],'#2b241b',1);
 },
 barricade(d,o){
  const n=6,len=planeLen(o);
  for(const u of [.08,.92]){const p=planePt(o,u,0);post(d,p.x,p.y,o.h,{roof:'#555',wall:'#3a3a3a',side:'#2e2e2e'},.6);}
  for(let i=0;i<n;i++){
   const a=planePt(o,i/n,o.h-1.6),b=planePt(o,(i+1)/n,o.h-1.6),a2=planePt(o,(i+1)/n,o.h),b2=planePt(o,i/n,o.h);
   d.poly([a,b,a2,b2],i%2?'#1e1e1e':'#e2b23a');
  }
  void len;
 },
 worklight(d,o,t){
  const cx=o.x+o.w/2,cy=o.y+o.d/2,f=.85+.15*Math.sin(t*13+cx)*Math.sin(t*4.7);
  groundGlow(d,cx+4,cy+4,13,'#ffd77a',.22*f);
  post(d,cx,cy,o.h,{roof:'#666',wall:'#444',side:'#383838'},.5);
  d.box(cx-1.6,cy-1,3.2,2,1.8,'#e6c34a','#b8962e','#94781f',o.h-1);
  glow(d,cx+.5,cy+1.2,o.h-.2,5,'#ffe9a0',.6*f);
  for(const [lx,ly] of [[-1.6,-1.6],[1.6,-1.6],[0,1.6]])d.line([{x:cx,y:cy,z:2},{x:cx+lx,y:cy+ly,z:0}],'#444',1);
 },
 rebar(d,o){
  d.box(o.x,o.y,o.w,o.d,1.6,'#7d7a72','#5f5c55','#4d4a44');
  const r=seeded(Math.round(o.x*7+o.y));
  for(let i=0;i<9;i++){const x=o.x+.8+r()*(o.w-1.6),y=o.y+.8+r()*(o.d-1.6),h=o.h*(.5+r()*.5),bx=(r()-.5)*2.5,by=(r()-.5)*2.5;d.line([{x,y,z:1.6},{x,y,z:h},{x:x+bx,y:y+by,z:h+1}],'#8b4a2b',1.6);}
 },
 gear(d,o,t){
  const R=o.h*.46,spin=t*.35*(o.x>L/2?-1:1);
  post(d,planePt(o,.5,0).x,planePt(o,.5,0).y,o.h*.5,{roof:'#5a4330',wall:'#3e2e20',side:'#33261a'},1.4);
  gearShape(d,o,.5,o.h*.52,R,12,spin,'#9c6b3a','#4a3018');
 },
 piston(d,o,t){
  const cx=o.x+o.w/2,cy=o.y+o.d/2,stroke=(Math.sin(t*2.4+cx)+1)/2*o.h*.35;
  d.box(o.x,o.y,o.w,o.d,o.h*.55,'#8a6a45','#6a4f32','#573f27');
  d.box(cx-.8,cy-.8,1.6,1.6,o.h*.3+stroke,'#cfc6b4','#a39a88','#8a8172',o.h*.55);
  d.box(o.x+.4,o.y+.4,o.w-.8,o.d-.8,1,'#9c7a50','#7a5e3c','#634b30',o.h*.85+stroke);
  if(stroke<.6)glow(d,cx,cy,o.h*.6,4,'#e8e2d8',.35);                // 아래로 내리찍을 때 증기
 },
 conveyor(d,o,t){
  const {x,y,w,d:dd,h}=o;
  d.box(x,y,w,dd,h,'#2e2a26','#231f1b','#1c1916');
  const n=8;for(let i=0;i<n;i++){const u=(i/n+t*.08)%1;const a=planePt(o,u,h+.05);d.ellipse(a.x,a.y,.5,.5,'#5e4a33',h+.05);}
  const br=planePt(o,.68,h);d.box(br.x-1.5,br.y-1.5,3,3,2.4,'#6b4f33','#523b26','#43301f',h);   // 떨어진 부품 상자
  if(Math.sin(t*5+x)>.7)glow(d,planePt(o,.3,h).x,planePt(o,.3,h).y,h+.5,2,'#ffb35a',.8);         // 불꽃
 },
 crate(d,o){d.box(o.x,o.y,o.w,o.d,o.h,'#7a5a38','#5d432a','#4b3622');d.line([{x:o.x,y:o.y+o.d,z:0},{x:o.x+o.w,y:o.y+o.d,z:o.h}],'#3b2a19',1);},
 shard(d,o,t){                                                // 본진 사이 모서리의 검은 공명 결정
  const cx=o.x+o.w/2,cy=o.y+o.d/2,r=o.w/2,p=.5+.5*Math.sin(t*1.3+cx);
  groundGlow(d,cx,cy,r*2.2,'#5b3a8a',.25+.15*p);
  const top={x:cx,y:cy,z:o.h};
  const ring=[0,1,2,3,4].map(i=>{const a=i/5*TAU+.4;return {x:cx+Math.cos(a)*r,y:cy+Math.sin(a)*r,z:0};});
  ring.forEach((a,i)=>{const b=ring[(i+1)%5];const lit=Math.cos(i/5*TAU+.4-.8)>0;d.poly([a,b,top],lit?'#1d1626':'#0d0a13',hexA('#8a64c8',.35+.3*p),1);});
 },
 // 본진 랜드마크
 tower(d,o,t){                                                // 붉은 미완성 철골 탑
  const {x,y,w,d:dd,h}=o,cx=x+w/2,cy=y+dd/2;
  const at=(sx,sy,z)=>{const k=1-z/h*.35;return {x:cx+sx*w/2*k,y:cy+sy*dd/2*k,z};};
  for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]])d.line([at(sx,sy,0),at(sx,sy,h*.92)],'#c4473f',3);
  for(let z=6;z<h;z+=6.5){const r=[at(-1,-1,z),at(1,-1,z),at(1,1,z),at(-1,1,z),at(-1,-1,z)];d.line(r,'#a3352f',1.8);
   d.line([at(-1,1,z-6.5),at(1,1,z)],'#7c2622',1);d.line([at(1,-1,z-6.5),at(1,1,z)],'#7c2622',1);}
  d.line([at(1,-1,h*.92),{x:cx+w*1.4,y:cy-dd*.8,z:h*.98}],'#c4473f',2);              // 크레인 붐(공사 중)
  d.line([{x:cx+w*1.4,y:cy-dd*.8,z:h*.98},{x:cx+w*1.4,y:cy-dd*.8,z:h*.6}],'#9a9a9a',1);
  const f=.6+.4*Math.sin(t*2.2);
  for(let k=0;k<3;k++){const z=h*(.35+k*.25)+Math.sin(t+k)*1.2,s=1.25+k*.15;
   d.line([{x:cx-w/2*s,y:cy-dd/2*s,z},{x:cx+w/2*s,y:cy-dd/2*s,z},{x:cx+w/2*s,y:cy+dd/2*s,z},{x:cx-w/2*s,y:cy+dd/2*s,z},{x:cx-w/2*s,y:cy-dd/2*s,z}],hexA('#ff6a5a',.25+.25*f),1.2);}
  glow(d,cx,cy,h,6,'#ff5a4a',.35*f);
 },
 tesla(d,o,t){                                                // 테슬라 코일
  const cx=o.x+o.w/2,cy=o.y+o.d/2,h=o.h;
  d.box(o.x+1,o.y+1,o.w-2,o.d-2,3,'#3e4852','#2b333b','#232a31');
  d.box(cx-1.6,cy-1.6,3.2,3.2,h*.62,'#4d5964','#36404a','#2c353e',3);
  for(let z=5;z<h*.62;z+=.9)d.ellipse(cx,cy,2.1,2.1,null,z,'#c27a3a');
  d.ellipse(cx,cy,6,6,'#9fb0bd',h*.7,'#dfe8ef');d.ellipse(cx,cy,3.2,3.2,'#6d7d8a',h*.74);
  glow(d,cx,cy,h*.72,12,'#5ab8ff',.35+.2*Math.sin(t*8));
  for(let i=0;i<3;i++){const a=t*1.7+i*2.1,len=10+6*Math.sin(t*3+i);
   if(Math.sin(t*6+i*1.9)>-.2)arc(d,{x:cx+Math.cos(a)*5,y:cy+Math.sin(a)*5,z:h*.72},{x:cx+Math.cos(a)*len,y:cy+Math.sin(a)*len,z:h*.72-6-(Math.sin(t*11+i)+1)*3},'#5ab8ff',i*31,t,1.3);}
 },
 drill(d,o,t){                                                // 항타기 · 굴착 드릴
  const cx=o.x+o.w/2,cy=o.y+o.d/2,h=o.h;
  d.box(o.x,o.y+2,o.w,o.d-4,2.2,'#2d2a26','#1f1d1a','#191714');                            // 무한궤도
  d.box(o.x+1.5,o.y+3,o.w-3,o.d-6,4,'#e2b23a','#b88f28','#97741f',2.2);
  const mx=cx+3,my=cy;
  for(const sy of [-1.4,1.4])d.line([{x:mx,y:my+sy,z:6},{x:mx,y:my+sy,z:h}],'#d8a632',2.4);
  for(let z=8;z<h;z+=3)d.line([{x:mx,y:my-1.4,z},{x:mx,y:my+1.4,z:z+3}],'#9b7722',1);
  const hz=h*.45+Math.abs(Math.sin(t*1.6))*h*.35;                                         // 오르내리는 해머
  d.box(mx-1.2,my-1.2,2.4,2.4,3,'#6a6a6a','#4a4a4a','#3c3c3c',hz);
  d.poly([{x:mx-1,y:my,z:4},{x:mx+1,y:my,z:4},{x:mx,y:my,z:-1}],'#8a8a8a');
  if(hz<h*.5)glow(d,mx,my,1,6,'#c8b48a',.4);                                            // 먼지
 },
 gearTower(d,o,t){                                            // 천천히 도는 거대 톱니 구조물
  const h=o.h,cx=o.x+o.w/2,cy=o.y+o.d/2;
  for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]])post(d,cx+sx*o.w*.42,cy+sy*o.d*.42,h*.95,{roof:'#6a4c30',wall:'#4a3420',side:'#3c2a1a'},1.1);
  const plane={x:o.x,y:cy-.5,w:o.w,d:1};
  gearShape(d,plane,.5,h*.28,o.w*.42,14,t*.25,'#a87440','#4a3018');
  gearShape(d,{x:cx-.5,y:o.y,w:1,d:o.d},.5,h*.62,o.w*.34,11,-t*.32,'#b98450','#4a3018');
  gearShape(d,plane,.5,h*.88,o.w*.24,9,t*.45,'#c99460','#4a3018');
  glow(d,cx,cy,h+2,7,'#e8e2d8',.18+.08*Math.sin(t*1.5));                                  // 증기
 }
};
export function drawRiftObject(d,o,s,v){
 if(!inView(d,v,o.x+o.w/2,o.y+o.d/2,(o.h||10)+12))return;
 const t=v.t;
 if(o.type==='rift-prop'){(PROP[o.kind]||PROP.crate)(d,o,t);return;}
 if(o.type==='rift-core'){drawCore(d,o,s,t);return;}
 if(o.type==='rift-exit'){drawExit(d,o,s,t);return;}
}
function drawCore(d,o,s,t){                                   // 학과 공명 코어: 받침 위에 떠서 도는 결정
 const col=RIFT_COLOR[o.dept],cx=o.x+o.w/2,cy=o.y+o.d/2;
 const flash=Math.max(0,Math.min(1,(s.dungeon?.flash?.[o.dept]||0)/.9));
 groundGlow(d,cx,cy,12+flash*10,col.main,.32+flash*.45);
 d.box(o.x,o.y,o.w,o.d,2.4,'#2a2731','#1d1b23','#17151c');
 d.box(o.x+1.2,o.y+1.2,o.w-2.4,o.d-2.4,1,hexA(col.main,.9),'#25222b','#1d1b22',2.4);
 const z=7+Math.sin(t*1.6+cx)*.8,r=2.4+flash*.6,a=t*.9;
 const ring=[0,1,2,3].map(i=>({x:cx+Math.cos(a+i*TAU/4)*r,y:cy+Math.sin(a+i*TAU/4)*r,z}));
 const top={x:cx,y:cy,z:z+4.2},bot={x:cx,y:cy,z:z-3.4};
 ring.forEach((p,i)=>{const q=ring[(i+1)%4],lit=Math.cos(a+i*TAU/4+.8)>0;d.poly([p,q,top],lit?col.glow:col.main,col.deep,1);d.poly([p,q,bot],lit?col.main:col.deep,col.deep,1);});
 glow(d,cx,cy,z,7+flash*9,col.glow,.35+flash*.55);
 if(flash>0)d.poly([{x:cx-1,y:cy+1,z:z},{x:cx+1,y:cy-1,z:z},{x:cx+.4,y:cy-.4,z:z+40},{x:cx-.4,y:cy+.4,z:z+40}],hexA(col.glow,.45*flash));
 const p=s.player;if(Math.hypot(p.x-cx,p.y-cy)<90)d.label(cx,cy,RIFT_LABEL[o.dept],col.deep,17);
}
function drawExit(d,o,s,t){                                   // 귀환 균열(시작 지점 · 중앙)
 const cx=o.x+o.w/2,cy=o.y+o.d/2;
 groundGlow(d,cx,cy,9,'#cfe0ff',.32);
 vortex(d,cx,cy,5.5,t,{core:'#05040a',rim:'#dfe8ff',size:3.2,glowA:.5});
 const p=s.player;if(Math.hypot(p.x-cx,p.y-cy)<40)d.label(cx,cy,'귀환 균열',`#3b3f6a`,12);
}
// 소용돌이(블랙홀) — 화면 공간 원으로 그린다(어느 방향에서 봐도 둥근 '구멍').
function vortex(d,cx,cy,z,t,{core='#000',rim='#8a64c8',size=4,glowA=.45,colors=null}={}){
 const c=d.c,p=d.p(cx,cy,z),R=size*Z();
 c.save();c.translate(p.x,p.y);
 const g=c.createRadialGradient(0,0,R*.2,0,0,R*2.2);g.addColorStop(0,hexA(rim,glowA));g.addColorStop(1,hexA(rim,0));
 c.fillStyle=g;c.beginPath();c.arc(0,0,R*2.2,0,TAU);c.fill();
 const arms=colors||[rim,rim,rim,rim];
 c.lineCap='round';
 for(let k=0;k<arms.length;k++)for(let j=0;j<2;j++){                                     // 안으로 말려드는 나선 팔
  const base=t*.9+k/arms.length*TAU+j*.4;c.beginPath();
  for(let i=0;i<=26;i++){const u=i/26,a=base+u*3.6,r=R*(1.9-u*1.45);i?c.lineTo(Math.cos(a)*r,Math.sin(a)*r*.82):c.moveTo(Math.cos(a)*r,Math.sin(a)*r*.82);}
  c.strokeStyle=hexA(arms[k],j?.22:.55);c.lineWidth=j?R*.16:R*.07;c.stroke();
 }
 const cg=c.createRadialGradient(0,0,0,0,0,R*.62);cg.addColorStop(0,core);cg.addColorStop(.75,core);cg.addColorStop(1,hexA(core,0));
 c.fillStyle=cg;c.beginPath();c.arc(0,0,R*.62,0,TAU);c.fill();
 for(let i=0;i<18;i++){                                                                   // 빨려 들어가는 입자
  const ph=(t*.45+i*.137)%1,a=i*2.4+ph*4,r=R*(2.1-ph*1.7);
  c.fillStyle=hexA(arms[i%arms.length],(1-ph)*.8);c.beginPath();c.arc(Math.cos(a)*r,Math.sin(a)*r*.82,R*.05+1,0,TAU);c.fill();
 }
 c.restore();
}

// ── 화면 전체 덧칠: 가장자리 어둠 · 떠다니는 검은 안개 · 공명 먼지 ─────────────
export function drawRiftOverlay(d,s,v){
 const c=d.c,t=v.t;
 for(const m of MOTES){                                                                   // 천천히 떠오르는 먼지 · 검은 입자
  const z=(m.h+t*m.sp*6)%22,x=m.x+Math.sin(t*m.sp+m.ph)*3,y=m.y+Math.cos(t*m.sp*.8+m.ph)*3;
  if(!inView(d,v,x,y,22,10))continue;
  const p=d.p(x,y,z),a=Math.sin(z/22*Math.PI);
  c.fillStyle=`rgba(150,120,200,${.35*a})`;c.beginPath();c.arc(p.x,p.y,1.4,0,TAU);c.fill();
 }
 const g=c.createRadialGradient(v.w/2,v.h*.55,Math.min(v.w,v.h)*.28,v.w/2,v.h*.55,Math.max(v.w,v.h)*.75);
 g.addColorStop(0,'rgba(5,4,9,0)');g.addColorStop(1,'rgba(5,4,9,.72)');
 c.fillStyle=g;c.fillRect(0,0,v.w,v.h);
}

// ── 캠퍼스 쪽 입구: 승리관 뒤편의 검은 공명 균열 ─────────────────────
// 멀리서도 '뭔가 이상하다'고 느끼도록 검은 안개 기둥이 승리관 지붕(27) 위까지 솟는다.
const GATE_COLORS=RIFT_DEPTS.map(k=>RIFT_COLOR[k].glow);
export function drawRiftGate(d,o,s,t){
 const cx=o.x+o.w/2,cy=o.y+o.d/2,c=d.c;
 groundGlow(d,cx,cy,16,'#000000',.85);                                                    // 바닥에 고인 검은 안개
 groundGlow(d,cx,cy,22,'#2a1840',.35);
 for(let i=0;i<9;i++){                                                                    // 피어오르는 검은 안개 기둥
  const ph=(t*.07+i/9)%1,z=4+ph*46,x=cx+Math.sin(t*.6+i*1.7)*(2+ph*5),y=cy+Math.cos(t*.5+i)*(1.5+ph*3);
  const p=d.p(x,y,z),r=(3+ph*7)*Z(),a=Math.sin(ph*Math.PI)*.55;
  const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);g.addColorStop(0,`rgba(8,5,14,${a})`);g.addColorStop(1,'rgba(8,5,14,0)');
  c.fillStyle=g;c.beginPath();c.arc(p.x,p.y,r,0,TAU);c.fill();
 }
 vortex(d,cx,cy,8.5,t*.7,{core:'#000000',rim:'#7a4fb8',size:5.2,glowA:.5,colors:GATE_COLORS});
 for(let i=0;i<5;i++){                                                                    // 위로 새어 나오는 희미한 학과색 줄기
  const ph=(t*.12+i/5)%1,col=GATE_COLORS[i%4];
  d.line([{x:cx,y:cy,z:12+ph*8},{x:cx+Math.sin(i*2.1+t*.3)*3,y:cy+Math.cos(i*1.3)*2,z:20+ph*26}],hexA(col,.28*(1-ph)),2);
 }
}
