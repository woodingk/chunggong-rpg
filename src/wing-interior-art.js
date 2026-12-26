// ── 건축디자인과 · 전기전자과 1층 실내 그림(Revision 91) ─────────────────────────
// 본관 실내(main-interior-art.js)와 같은 색 · 같은 문 · 같은 명패 규격을 쓴다. 벽 상자(type 'wall')와 계단은
// main-interior-art.js drawMainObject 가 그대로 그리고, 여기서는 바닥 · 바깥벽 · 문 · 출입구 · 명패만 그린다.
import {wingFloor,doorLine} from './wing-interior.js';
import {surface} from './materials.js';
import {PALETTE as P} from './drawing.js';
const WALL='#eae6d8',TRIM='#b7c2b3',GLASS='#6f98a0',FRAME='#f4f1e6';
const DADO='#d9c6b3',DADO_EDGE='#c0a892',SKIRT='#9aa29a';
const WOOD='#c9a273',WOOD_DARK='#9d7a51',DOORGLASS='#cfe0d8';
const DAY='#fff8dd',TACTILE='#e5c24d';
const PLATE_FACE='#f4f6f4',PLATE_EDGE='#8fa0ac',PLATE_BAR='#2f6f63',PLATE_INK='#27332f';
export const wallX=(d,x,y0,y1,z0,z1,fill,stroke=null,w=1)=>d.poly([{x,y:y0,z:z0},{x,y:y1,z:z0},{x,y:y1,z:z1},{x,y:y0,z:z1}],fill,stroke,w);
export const wallY=(d,y,x0,x1,z0,z1,fill,stroke=null,w=1)=>d.poly([{x:x0,y,z:z0},{x:x1,y,z:z0},{x:x1,y,z:z1},{x:x0,y,z:z1}],fill,stroke,w);
const runs=(len,gaps)=>{const out=[];let a=0;for(const [g0,g1] of [...gaps].sort((p,q)=>p[0]-q[0])){if(g0>a)out.push([a,g0]);a=Math.max(a,g1);}if(a<len)out.push([a,len]);return out;};

// Revision 96 · 아래 그림 도구(wallX · wallY · door · namePlate · closedLid · entrance)는 장성관(gym-interior-art.js)도 같이 쓴다.
// 방 문(본관 sideDoor 와 같은 모양). 세로선(x=c)이면 +x 쪽 면, 가로선(y=c)이면 +y 쪽 면에 문짝을 붙인다(카메라 쪽).
export function door(d,l){
 const {c,at,h}=l;
 if(l.axis==='x'){
  for(const dy of [-(h+1.4),h+.2])d.box(c-.8,at+dy,1.6,1.2,9.4,WOOD_DARK,WOOD,WOOD_DARK);
  const leaf=c+.78;
  wallX(d,leaf,at-(h+.2),at+(h+.2),0,7.2,WOOD);
  wallX(d,leaf+.05,at-(h-.8),at+(h-.8),2.6,6.6,DOORGLASS,FRAME,.8);
  d.line([{x:leaf,y:at,z:0},{x:leaf,y:at,z:7.2}],WOOD_DARK,1.4);
  wallX(d,leaf,at-(h+.2),at+(h+.2),7.2,8.9,DOORGLASS,WOOD,1);
  d.box(c-.8,at-(h+1.4),1.6,2*h+2.8,1.1,WOOD_DARK,WOOD,WOOD_DARK,8.9);
 }else{
  for(const dx of [-(h+1.4),h+.2])d.box(at+dx,c-.8,1.2,1.6,9.4,WOOD_DARK,WOOD,WOOD_DARK);
  const leaf=c+.78;
  wallY(d,leaf,at-(h+.2),at+(h+.2),0,7.2,WOOD);
  wallY(d,leaf+.05,at-(h-.8),at+(h-.8),2.6,6.6,DOORGLASS,FRAME,.8);
  d.line([{x:at,y:leaf,z:0},{x:at,y:leaf,z:7.2}],WOOD_DARK,1.4);
  wallY(d,leaf,at-(h+.2),at+(h+.2),7.2,8.9,DOORGLASS,WOOD,1);
  d.box(at-(h+1.4),c-.8,2*h+2.8,1.6,1.1,WOOD_DARK,WOOD,WOOD_DARK,8.9);
 }
}
// 명패: 대표 문(첫 문) 바로 위, 문 가운데에 붙는다. 길이는 방 폭을 넘지 않는다(본관 2층 좁은 방과 같은 방식).
function plateSpan(r){
 const g=r.doors[0],l=doorLine(r,g),span=l.axis==='x'?r.d:r.w;
 const L=Math.min(Math.max(7.6,r.name.length*2+2.8),span-2);
 return {axis:l.axis==='x'?'y':'x',a:g.at-L/2,b:g.at+L/2,at:l.c+.9,z0:10.4,z1:12.5};
}
export function namePlate(d,r){
 const s=plateSpan(r);
 if(s.axis==='y'){
  wallX(d,s.at-.06,s.a-.45,s.b+.45,s.z0-.32,s.z1+.32,PLATE_EDGE);
  wallX(d,s.at,s.a,s.b,s.z0,s.z1,PLATE_FACE);
  wallX(d,s.at+.06,s.a,s.b,s.z1-.42,s.z1,PLATE_BAR);
 }else{
  wallY(d,s.at-.06,s.a-.45,s.b+.45,s.z0-.32,s.z1+.32,PLATE_EDGE);
  wallY(d,s.at,s.a,s.b,s.z0,s.z1,PLATE_FACE);
  wallY(d,s.at+.06,s.a,s.b,s.z1-.42,s.z1,PLATE_BAR);
 }
}
function plateLabel(d,r){
 const s=plateSpan(r),z=(s.z0+s.z1)/2-.35,c=d.c;
 let p0=s.axis==='x'?d.p(s.a+1.2,s.at,z):d.p(s.at,s.a+1.2,z);
 let p1=s.axis==='x'?d.p(s.b-1.2,s.at,z):d.p(s.at,s.b-1.2,z);
 if(p1.x<p0.x){const t=p0;p0=p1;p1=t;}
 const dx=p1.x-p0.x,dy=p1.y-p0.y,len=Math.hypot(dx,dy);
 const view=c.canvas.getBoundingClientRect(),mx=(p0.x+p1.x)/2,my=(p0.y+p1.y)/2;
 if(len<15||mx<-len||mx>view.width+len||my<-30||my>view.height+30)return;
 c.save();c.translate(mx,my);c.rotate(Math.atan2(dy,dx));
 let size=Math.min(10.5,Math.max(7.5,len/(r.name.length*1.06)));
 const font=v=>`600 ${v.toFixed(1)}px "Malgun Gothic", sans-serif`;
 c.font=font(size);
 while(c.measureText(r.name).width>len&&size>5.5){size-=.5;c.font=font(size);}
 c.textAlign='center';c.textBaseline='middle';c.fillStyle=PLATE_INK;c.fillText(r.name,0,0);
 c.restore();
}
// 들어갈 수 없는 칸의 덮개(본관 closedLid 와 같은 방식)
export function closedLid(d,r){
 const z=4.5;
 d.poly([{x:r.x,y:r.y,z},{x:r.x+r.w,y:r.y,z},{x:r.x+r.w,y:r.y+r.d,z},{x:r.x,y:r.y+r.d,z}],WALL,TRIM,1);
 d.poly([{x:r.x+3,y:r.y+3,z:z+.01},{x:r.x+r.w-3,y:r.y+3,z:z+.01},{x:r.x+r.w-3,y:r.y+r.d-3,z:z+.01},{x:r.x+3,y:r.y+r.d-3,z:z+.01}],'#e2ddcd',null);
}
// 뒤쪽(북 · 서) 높은 바깥벽의 창
function windowX(d,y0,y1){
 wallX(d,.2,y0-.8,y1+.8,4.4,14.6,FRAME);
 wallX(d,.25,y0,y1,5,14,GLASS,FRAME,1.6);
 d.line([{x:.35,y:(y0+y1)/2,z:5},{x:.35,y:(y0+y1)/2,z:14}],FRAME,1.8);
 wallX(d,.3,y0-1,y1+1,4.1,4.6,FRAME);
 d.poly([{x:1,y:y0,z:.05},{x:1,y:y1,z:.05},{x:20,y:y1+8,z:.05},{x:20,y:y0+8,z:.05}],'#fff7dc22');
}
function windowY(d,x0,x1){
 wallY(d,.2,x0-.8,x1+.8,4.4,14.6,FRAME);
 wallY(d,.25,x0,x1,5,14,GLASS,FRAME,1.6);
 d.line([{x:(x0+x1)/2,y:.35,z:5},{x:(x0+x1)/2,y:.35,z:14}],FRAME,1.8);
 wallY(d,.3,x0-1,x1+1,4.1,4.6,FRAME);
}
// 바깥 출입구: 유리문 + 상부 인방 + 들어오는 채광 + 점자블록 · 깔판
export function entrance(d,f,e){
 const a=e.at-e.h,b=e.at+e.h,H=12.6;
 if(e.side==='w'||e.side==='e'){
  const x=e.side==='w'?.1:f.w-.1,inward=e.side==='w'?1:-1;
  wallX(d,x,a,b,0,H,'#d8ecec6b',FRAME,2);
  for(let i=1;i<4;i++)d.line([{x,y:a+(b-a)*i/4,z:0},{x,y:a+(b-a)*i/4,z:H}],FRAME,1.4);
  d.line([{x,y:a,z:H*.7},{x,y:b,z:H*.7}],FRAME,1.1);
  wallX(d,x,a-1.5,b+1.5,H,H+1.6,'#ded8c7',TRIM,1);
  d.poly([{x:x+inward*1.5,y:a+1,z:.06},{x:x+inward*1.5,y:b-1,z:.06},{x:x+inward*24,y:b+8,z:.06},{x:x+inward*24,y:a-8,z:.06}],DAY+'40');
  d.rect(e.side==='w'?x+1:x-8,a,7,b-a,'#53664e55');
  d.rect(e.side==='w'?x+8.5:x-11,a,2.4,b-a,TACTILE+'cc');
 }else{
  const y=e.side==='n'?.1:f.d-.1,inward=e.side==='n'?1:-1;
  wallY(d,y,a,b,0,H,'#d8ecec6b',FRAME,2);
  for(let i=1;i<4;i++)d.line([{x:a+(b-a)*i/4,y,z:0},{x:a+(b-a)*i/4,y,z:H}],FRAME,1.4);
  d.line([{x:a,y,z:H*.7},{x:b,y,z:H*.7}],FRAME,1.1);
  wallY(d,y,a-1.5,b+1.5,H,H+1.6,'#ded8c7',TRIM,1);
  d.poly([{x:a+1,y:y+inward*1.5,z:.06},{x:b-1,y:y+inward*1.5,z:.06},{x:b+8,y:y+inward*24,z:.06},{x:a-8,y:y+inward*24,z:.06}],DAY+'40');
  d.rect(a,e.side==='n'?y+1:y-8,b-a,7,'#53664e55');
  d.rect(a,e.side==='n'?y+8.5:y-11,b-a,2.4,TACTILE+'cc');
 }
}
const FLOOR={workshop:'stone',store:'stone',stairwell:'stone',closed:'stone',office:'wood',toilet:'stone',
 computer:'stone',classroom:'wood',lobby:'stone',cafe:'wood',lab:'stone'};   // Revision 97 · 자동화기계과 방 종류
// Revision 97 · 건물별 덧그림(바닥 위 · 벽 다음). 자동화기계과(machine-interior-art.js)가 등록한다.
const HOOKS={};
export function registerWingArt(scene,hooks){HOOKS[scene]=hooks;}
export function wingRoom(d,scene){
 const f=wingFloor(scene);if(!f)return false;
 const c=d.c;
 c.fillStyle=P.ink;c.fillRect(0,0,c.canvas.width,c.canvas.height);
 d.rect(-4,-4,f.w+8,f.d+8,'#454c43');
 // 복도 · 홀 바닥(테라초) — 방 바닥은 그 위에 다시 깐다
 surface(d,0,0,f.w,f.d,'stone');
 d.rect(0,0,f.w,f.d,'#efe7d51e');
 for(let y=0;y<f.d;y+=18)d.line([{x:1,y},{x:f.w-1,y}],'#b8b3a126',.6);
 for(const r of f.rooms){
  surface(d,r.x+.8,r.y+.8,r.w-1.6,r.d-1.6,FLOOR[r.kind]||'stone');
  d.rect(r.x+.8,r.y+.8,r.w-1.6,r.d-1.6,r.kind==='workshop'?'#c9cfc41c':'#efe7d50f');
 }
 HOOKS[scene]?.floor?.(d,f);
 // 뒤쪽 높은 바깥벽(북 y=0 · 서 x=0): 출입구 자리만 비운다
 const west=f.exits.filter(e=>e.side==='w').map(e=>[e.at-e.h-1,e.at+e.h+1]),north=f.exits.filter(e=>e.side==='n').map(e=>[e.at-e.h-1,e.at+e.h+1]);
 for(const [a,b] of runs(f.d,west)){
  d.box(-2,a,2,b-a,15,TRIM,WALL,WALL);
  wallX(d,.14,a,b,0,4.2,DADO);wallX(d,.16,a,b,3.9,4.5,DADO_EDGE);wallX(d,.18,a,b,0,.9,SKIRT);
  for(let y=a+8;y+16<b-4;y+=26)windowX(d,y,y+16);
 }
 for(const [a,b] of runs(f.w,north)){
  d.box(a,-2,b-a,2,15,TRIM,WALL,TRIM);
  wallY(d,.14,a,b,0,4.2,DADO);wallY(d,.16,a,b,3.9,4.5,DADO_EDGE);
  for(let x=a+8;x+16<b-4;x+=26)windowY(d,x,x+16);
 }
 // 앞쪽(남 · 동) 바깥벽은 실내가 보이도록 낮은 걸레받이만
 const east=f.exits.filter(e=>e.side==='e').map(e=>[e.at-e.h,e.at+e.h]),south=f.exits.filter(e=>e.side==='s').map(e=>[e.at-e.h,e.at+e.h]);
 for(const [a,b] of runs(f.d,east))d.box(f.w,a,1.5,b-a,1.2,TRIM,WALL,TRIM);
 for(const [a,b] of runs(f.w,south))d.box(a,f.d,b-a,1.5,1.2,TRIM,WALL,TRIM);
 for(const e of f.exits)entrance(d,f,e);
 for(const r of f.rooms){
  if(r.closed){closedLid(d,r);continue;}
  for(const g of r.doors){const l=doorLine(r,g);d.rect(l.axis==='x'?l.c-2:l.at-l.h-1,l.axis==='x'?l.at-l.h-1:l.c-2,l.axis==='x'?4:2*l.h+2,l.axis==='x'?2*l.h+2:4,'#cdc6b2');if(!g.metal)door(d,l);}   // Revision 106 · metal 문(철문 · 비상구 표지)은 건물 그림(machine-interior-art)이 그린다
  if(r.open)d.rect(r.x-2,r.y+1.5,4,r.d-1.5,'#cdc6b2');
  if(r.name&&r.doors.length&&!r.doors[0].metal)namePlate(d,r);
 }
 HOOKS[scene]?.wall?.(d,f);
 return true;
}
export function drawWingLabels(d,scene){
 const f=wingFloor(scene);if(!f)return;
 for(const r of f.rooms)if(r.name&&r.doors.length&&!r.closed&&!r.doors[0].metal)plateLabel(d,r);
}
// 출입구 상호작용 판(그림은 entrance 가 바닥층에서 이미 그렸다)
export function drawWingObject(d,o){return !!(o.type==='exit'&&o.wing);}
