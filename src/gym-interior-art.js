// ── 장성관(강당) 1층 실내 그림(Revision 96) ─────────────────────────────────────
// 배치 데이터는 wing-interior.js WING_FLOORS.gym. 사진2 · 3 기준:
//  · 가운데 마룻바닥 위 배드민턴 코트 6면(흰 선), 붉은 줄 하나
//  · 북쪽(운동장 쪽) 벽가: 회색 테라초 띠 위로 2층 관람 통로(난간 · 청록 창 · 주황 띠)가 돌출
//  · 위쪽은 목재 아치 천장 — 화면 안쪽 벽(북 · 서)에만 그린다. 앞쪽(남 · 동)에 높은 것을 그리면 홀을 가리기 때문이다.
//  · 남쪽 2층 통로는 같은 이유로 그리지 않는다(옅은 난간 선을 시험했더니 코트 위를 가로지르는 엉뚱한 선으로 보였다).
// 카메라는 남동쪽 위에서 보므로 북 · 서 벽이 안쪽(뒤) 벽, 남 · 동 벽이 앞쪽 벽이다.
import {wingFloor,doorLine,GYM_COURTS} from './wing-interior.js';
import {wallX,wallY,door,namePlate,closedLid,entrance} from './wing-interior-art.js';
import {surface} from './materials.js';
import {PALETTE as P} from './drawing.js';

const WALL='#eceae2',WALL_SHADE='#dedbd0',TRIM='#b9bfb4',DADO='#d8d2c4',SKIRT='#9aa29a';
const SLAB='#f1f0ea',SLAB_EDGE='#d3d1c8',RAIL='#8a9097';
const BAND='#d9894a',BAND_DARK='#b8693a',WIN='#46b8c4',WIN_FRAME='#e8f3f2';
const OAK='#b9824a',OAK_DARK='#8f5f34',OAK_LIGHT='#d4a46a';
const LINE='#f6f3ea',RED='#c4544c';
const CEIL=30,ARCH=14;                          // 벽 위 끝 · 아치 솟음(서쪽 박공 기준)
const archZ=y=>CEIL+ARCH*Math.sin(Math.PI*Math.max(0,Math.min(120,y))/120);

function courtLines(d,c){
 const z=.02,{x,y,w,d:dd}=c,xm=x+w/2,svc=8.9,back=3.4,side=2;
 d.rect(x,y,w,dd,null,z,LINE);
 d.line([{x,y:y+side,z},{x:x+w,y:y+side,z}],LINE,1);
 d.line([{x,y:y+dd-side,z},{x:x+w,y:y+dd-side,z}],LINE,1);
 for(const sx of [xm-svc,xm+svc,x+back,x+w-back])d.line([{x:sx,y,z},{x:sx,y:y+dd,z}],LINE,1);
 d.line([{x,y:y+dd/2,z},{x:xm-svc,y:y+dd/2,z}],LINE,1);
 d.line([{x:xm+svc,y:y+dd/2,z},{x:x+w,y:y+dd/2,z}],LINE,1);
 d.line([{x:xm,y,z},{x:xm,y:y+dd,z}],'#f6f3ea88',.8);   // 네트 아래
}

// 안쪽 높은 벽 한 칸(북쪽 y=0 면) — a~b 구간, z0~z1
function northWall(d,a,b,z0,z1){d.box(a,-2,b-a,2,z1-z0,TRIM,WALL,WALL_SHADE,z0);}
function westWall(d,a,b,z0,z1){d.box(-2,a,2,b-a,z1-z0,TRIM,WALL_SHADE,WALL,z0);}

function northSide(d,f,gap){
 // 1층 벽(문 자리 비움) + 문 위 인방 + 2층 벽
 northWall(d,0,gap[0],0,CEIL);northWall(d,gap[1],f.w,0,CEIL);northWall(d,gap[0],gap[1],13.6,CEIL);
 for(const [a,b] of [[0,gap[0]],[gap[1],f.w]]){
  wallY(d,.14,a,b,0,4.2,DADO);wallY(d,.16,a,b,0,.9,SKIRT);
 }
 // 2층 벽: 주황 띠 + 청록 창(사진2 · 3), 위는 흰 벽
 wallY(d,.12,28,172,19.4,26.4,BAND);
 wallY(d,.13,28,172,19.4,19.9,BAND_DARK);
 for(let x=30;x+5<170;x+=6.5){wallY(d,.16,x,x+5,21,25,WIN,WIN_FRAME,1);d.line([{x:x+2.5,y:.2,z:21},{x:x+2.5,y:.2,z:25}],WIN_FRAME,.8);}
 // 2층 관람 통로(발코니) — 벽에서 10칸 돌출, 앞에 난간
 d.box(28,0,144,10,1.6,SLAB,SLAB,SLAB_EDGE,14);
 d.line([{x:28,y:10,z:14},{x:172,y:10,z:14}],'#c4c2b8',1.2);
 for(let x=28.8;x<172;x+=1.6)d.line([{x,y:9.7,z:15.6},{x,y:9.7,z:19.2}],RAIL,.7);
 d.line([{x:28,y:9.7,z:19.2},{x:172,y:9.7,z:19.2}],'#6f757c',1.6);
 d.line([{x:28,y:9.7,z:17.4},{x:172,y:9.7,z:17.4}],'#9aa0a6',.7);
 for(const x of [28,172])d.line([{x,y:0,z:15.6},{x,y:9.7,z:15.6},{x,y:9.7,z:19.2}],'#6f757c',1.2);
 // 목재 아치 천장이 북쪽 벽 위에서 솟아오르는 부분(서쪽 박공의 아치와 같은 곡선)
 const ys=[0,3,6,9,12,15,18];
 for(let i=0;i<ys.length-1;i++){
  const y0=ys[i],y1=ys[i+1];
  d.poly([{x:0,y:y0,z:archZ(y0)},{x:f.w,y:y0,z:archZ(y0)},{x:f.w,y:y1,z:archZ(y1)},{x:0,y:y1,z:archZ(y1)}],i%2?OAK:OAK_LIGHT);
 }
 for(let x=0;x<=f.w;x+=4)d.line(ys.map(y=>({x,y,z:archZ(y)+.02})),'#8f5f3466',.7);
 d.line([{x:0,y:0,z:CEIL},{x:f.w,y:0,z:CEIL}],OAK_DARK,1.4);
 for(const [y,s] of [[7,5],[14,5]])for(let x=s;x<f.w;x+=10)d.ellipse(x,y,.9,.5,'#fffbe6',archZ(y)+.05,'#f3e7b8');   // 천장 조명 줄
}
function westSide(d,f,gap){
 westWall(d,0,gap[0],0,CEIL);westWall(d,gap[1],f.d,0,CEIL);westWall(d,gap[0],gap[1],13.6,CEIL);
 for(const [a,b] of [[0,gap[0]],[gap[1],f.d]]){wallX(d,.14,a,b,0,4.2,DADO);wallX(d,.16,a,b,0,.9,SKIRT);}
 // 서쪽 박공: 목재 아치 판
 const pts=[];for(let i=0;i<=24;i++){const y=f.d*i/24;pts.push({x:.1,y,z:archZ(y)});}
 d.poly([{x:.1,y:0,z:CEIL},...pts,{x:.1,y:f.d,z:CEIL}],OAK,OAK_DARK,1.2);
 for(let y=6;y<f.d;y+=6)d.line([{x:.12,y,z:CEIL},{x:.12,y,z:archZ(y)}],'#8f5f3488',.8);
 d.line([{x:.12,y:0,z:CEIL},{x:.12,y:f.d,z:CEIL}],OAK_DARK,1.6);
}

export function gymRoom(d,scene){
 if(scene!=='gym')return false;
 const f=wingFloor('gym'),c=d.c;
 c.fillStyle=P.ink;c.fillRect(0,0,c.canvas.width,c.canvas.height);
 d.rect(-4,-4,f.w+8,f.d+8,'#454c43');
 // 바닥: 홀 전체 마루 → 북쪽 벽가 테라초 띠 · 현관로비 테라초 → 코트 선
 surface(d,0,0,f.w,f.d,'wood');
 d.rect(28,13,144,f.d-13,'#c08a4a14');
 for(let x=28;x<172;x+=2.2)d.line([{x,y:13,z:.01},{x,y:f.d,z:.01}],'#7a552c18',.5);   // 마루 널 이음
 surface(d,0,0,f.w,13,'stone');d.rect(0,0,f.w,13,'#eceae21a');
 d.box(28,12.6,144,.8,.35,'#9a6a38','#7d5430','#7d5430');                              // 마루 단 가장자리(사진2)
 surface(d,0,34,28,52,'stone');d.rect(0,34,28,52,'#efe7d51e');
 for(const ct of GYM_COURTS)courtLines(d,ct);
 d.line([{x:30,y:74.5,z:.02},{x:170,y:74.5,z:.02}],RED,1.1);
 // 안쪽 벽 · 2층 통로 · 목재 아치
 const ex=e=>[e.at-e.h-1,e.at+e.h+1],north=f.exits.find(e=>e.side==='n'),west=f.exits.find(e=>e.side==='w');
 westSide(d,f,ex(west));
 northSide(d,f,ex(north));
 // 앞쪽(남 · 동) 벽은 실내가 보이도록 낮은 걸레받이만. 무대 자리(동쪽 y 30~90)는 무대 뒤판이 대신한다.
 d.box(0,f.d,f.w,1.5,1.2,TRIM,WALL,TRIM);
 d.box(f.w,0,1.5,30,1.2,TRIM,WALL,TRIM);d.box(f.w,90,1.5,30,1.2,TRIM,WALL,TRIM);
 for(const e of f.exits)entrance(d,f,e);
 for(const r of f.rooms){
  if(r.shut||r.closed)closedLid(d,r);
  for(const g of r.doors){const l=doorLine(r,g);door(d,l);}
  if(r.name&&r.doors.length)namePlate(d,r);
 }
 return true;
}

function legs(d,x,y,w,dd,h,color='#4b5157'){for(const [px,py] of [[x+.4,y+.4],[x+w-.4,y+.4],[x+.4,y+dd-.4],[x+w-.4,y+dd-.4]])d.line([{x:px,y:py,z:0},{x:px,y:py,z:h}],color,1.1);}
function chair(d,x,y,color='#30353a'){
 legs(d,x,y,2.4,2.4,2.2,'#55595d');
 d.box(x,y,2.4,2.4,.35,color,color,'#22262a',2.2);
 d.box(x,y,2.4,.35,2.8,color,color,'#22262a',2.5);
}
export function drawGymObject(d,o){
 if(!o.type?.startsWith('gym-'))return false;
 if(o.type==='gym-net'){
  const nx=o.x+.4;
  for(const [on,py] of [[o.post0,o.y+.9],[o.post1,o.y+o.d-.9]])if(on){
   d.box(nx-1.2,py-1.2,2.4,2.4,.8,'#3a5db5','#2c4fa8','#21408a');
   d.box(nx-.25,py-.25,.5,.5,7,'#3a5db5','#2c4fa8','#21408a',.8);
  }
  const y0=o.y+(o.post0?1.2:0),y1=o.y+o.d-(o.post1?1.2:0);
  d.poly([{x:nx,y:y0,z:4.4},{x:nx,y:y1,z:4.4},{x:nx,y:y1,z:6.8},{x:nx,y:y0,z:6.8}],'#1e2a3a33','#1e2a3a66',.5);
  for(let y=y0;y<y1;y+=1.2)d.line([{x:nx,y,z:4.4},{x:nx,y,z:6.8}],'#1e2a3a33',.4);
  d.line([{x:nx,y:y0,z:6.8},{x:nx,y:y1,z:6.8}],'#f4f2ea',1.3);
  return true;
 }
 if(o.type==='gym-stage'){
  const {x,y,w,d:dd,h}=o;
  d.box(x,y,w,dd,h,'#c99a5c','#9c6c3c','#865a31');
  for(let v=1.5;v<dd;v+=1.5)d.line([{x,y:y+v,z:h+.01},{x:x+w,y:y+v,z:h+.01}],'#8f5f3440',.5);   // 무대 널
  d.line([{x,y,z:h+.02},{x,y:y+dd,z:h+.02}],'#e6c08a',1.4);                                        // 앞 모서리(서쪽)
  d.box(x+w-2.5,y,2.5,dd,4.2,'#6a4128','#7c5233','#5d3b28',h);                                     // 무대 뒤 목재 판(낮게)
  d.box(x+w-2.5,y,2.5,dd,1.2,'#7d2f2f','#8e3a36','#6a2626',h+4.2);                                 // 막 윗단
  return true;
 }
 if(o.type==='gym-board'){
  wallY(d,.25,o.x-.4,o.x+o.w+.4,4.1,10.4,'#c8c2b0');
  wallY(d,.3,o.x,o.x+o.w,4.5,10,'#2f5a46','#93a08f',.8);
  return true;
 }
 if(o.type==='gym-cabinet'){
  d.box(o.x,o.y,o.w,o.d,o.h,'#a77b4a','#b98a55','#94693c');
  d.line([{x:o.x+o.w/2,y:o.y+o.d+.02,z:.4},{x:o.x+o.w/2,y:o.y+o.d+.02,z:o.h-.4}],'#7c5631',.9);
  return true;
 }
 if(o.type==='gym-table'){
  legs(d,o.x,o.y,o.w,o.d,3.6,'#6b7177');
  d.box(o.x,o.y,o.w,o.d,.4,'#c9a879','#b08d60','#9c7a50',3.6);
  if(o.dumbbells){
   for(const [ax,ay] of [[o.x+6.5,o.y+1.4],[o.x+8.4,o.y+2.6]]){d.box(ax,ay,1.6,.5,.5,'#1f2226','#2b2f33','#16181b',4);d.box(ax-.3,ay-.3,.5,1.1,1,'#1f2226','#2b2f33','#16181b',4);d.box(ax+1.4,ay-.3,.5,1.1,1,'#1f2226','#2b2f33','#16181b',4);}
   d.rect(o.x+1,o.y+1,3.2,2.4,'#dfe6e8',4.02);d.rect(o.x+1.6,o.y+1.4,3,2.3,'#cfd8dc',4.04);
  }
  return true;
 }
 if(o.type==='gym-chair'){chair(d,o.x,o.y);return true;}
 if(o.type==='gym-chairs'){for(let i=0;i<4;i++)chair(d,o.x+i*3,o.y,'#2a2e33');return true;}
 if(o.type==='gym-cart'){
  legs(d,o.x,o.y,o.w,o.d,1,'#7d848a');
  d.box(o.x,o.y,o.w,o.d,3.2,'#9aa3a9','#8a939a','#7a8288',1);
  for(const [bx,by,col] of [[1.5,1.3,'#e07a2f'],[3.2,2.2,'#7cbf4a'],[4.6,1.2,'#e07a2f'],[2.4,3,'#f1d24a']])d.ellipse(o.x+bx,o.y+by,.9,.7,col,4.5,'#5a3a1a');
  return true;
 }
 if(o.type==='gym-cones'){
  for(const [cx,cy] of [[.8,.8],[2.4,1.6],[3.4,.6]]){const x=o.x+cx,y=o.y+cy;d.poly([{x:x-.7,y,z:0},{x:x+.7,y,z:0},{x,y,z:2.2}],'#f08a2c','#c4621b',.6);}
  return true;
 }
 if(o.type==='gym-pingpong'){
  legs(d,o.x+1,o.y+1,o.w-2,o.d-2,3.6,'#3b4046');
  d.box(o.x,o.y,o.w,o.d,.45,'#2f5fa0','#24508b','#1f467a',3.6);
  d.rect(o.x+.2,o.y+.2,o.w-.4,o.d-.4,null,4.07,'#f4f2ea');
  d.line([{x:o.x+.2,y:o.y+o.d/2,z:4.07},{x:o.x+o.w-.2,y:o.y+o.d/2,z:4.07}],'#f4f2ea',.6);
  d.poly([{x:o.x+o.w/2,y:o.y-.3,z:4.05},{x:o.x+o.w/2,y:o.y+o.d+.3,z:4.05},{x:o.x+o.w/2,y:o.y+o.d+.3,z:5.1},{x:o.x+o.w/2,y:o.y-.3,z:5.1}],'#1f262e88','#e8e6dc',.6);
  return true;
 }
 if(o.type==='gym-bench'){
  legs(d,o.x+.5,o.y+.3,o.w-1,o.d-.6,2.4,'#6b7177');
  d.box(o.x,o.y,o.w,o.d,.8,'#2a2d31','#202326','#191b1e',2.4);
  return true;
 }
 if(o.type==='gym-rack'){
  d.box(o.x,o.y,o.w,o.d,.6,'#6b7177','#5f656b','#555a60',3.2);
  for(const z of [1.4,3.8])for(let x=o.x+.8;x<o.x+o.w-.6;x+=1.6){d.box(x,o.y+.4,1.1,o.d-.8,.9,'#1f2226','#2b2f33','#16181b',z);}
  for(const px of [o.x+.3,o.x+o.w-.3])d.line([{x:px,y:o.y+o.d/2,z:0},{x:px,y:o.y+o.d/2,z:4.4}],'#6b7177',1.2);
  return true;
 }
 return false;
}
