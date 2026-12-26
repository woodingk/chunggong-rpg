// ── 자동화기계과 1 · 2층 실내 그림(Revision 97) ─────────────────────────────────
// 배치 데이터는 wing-interior.js WING_FLOORS.machine · 'machine-2'. 벽 · 문 · 명패 · 출입구는 wing-interior-art.js 가 그리고,
// 여기서는 방 용도에 맞는 집기(type 'mc-*')와 바닥 덧칠(선반실 안전선 · 중앙현관 로비 · 카페 간판)을 그린다.
//  · 중앙현관 로비(사용자 사진): 짙은 광택 석재 바닥, 따뜻한 목재 벽 마감, 천장 줄조명이 바닥에 비친 띠, 학생 제작 카트 전시대
//  · 선반 / 밀링공실습실(사진 없음 · 학교 실습실 사례): 녹회색 에폭시 바닥에 노란 안전 통로선, 서쪽 벽 선반 6대, 밀링 4대, 바이스 작업대, 공구장
//  · 카페(북부권 미래직업체험관): 아직 비워 둔다(사용자). 서쪽 벽에 이름 간판만
import {registerWingArt,wallX,wallY} from './wing-interior-art.js';

const STEEL='#6b7177',STEEL_LIGHT='#9aa1a7',WOOD='#b98a55',WOOD_DARK='#8a6238';
const legs=(d,x,y,w,dd,h,color=STEEL)=>{for(const [px,py] of [[x+.35,y+.35],[x+w-.35,y+.35],[x+.35,y+dd-.35],[x+w-.35,y+dd-.35]])d.line([{x:px,y:py,z:0},{x:px,y:py,z:h}],color,1);};

// 벽에 붙는 글씨(세로벽 x=c 를 따라). 흰 간판 위 흰 글씨 — 옅은 회색 그림자로 글자를 읽히게 한다(사용자: 흰 간판 · 흰 글씨).
export function wallTextX(d,c,a,b,z,text,size=11){
 const ctx=d.c;let p0=d.p(c,a,z),p1=d.p(c,b,z);if(p1.x<p0.x){const t=p0;p0=p1;p1=t;}
 const len=Math.hypot(p1.x-p0.x,p1.y-p0.y);if(len<20)return;
 ctx.save();ctx.translate((p0.x+p1.x)/2,(p0.y+p1.y)/2);ctx.rotate(Math.atan2(p1.y-p0.y,p1.x-p0.x));
 let s=size;const font=v=>`700 ${v.toFixed(1)}px "Malgun Gothic", sans-serif`;ctx.font=font(s);
 while(ctx.measureText(text).width>len*.92&&s>6){s-=.5;ctx.font=font(s);}
 ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillStyle='#8f969c';ctx.fillText(text,1,1.2);ctx.fillStyle='#ffffff';ctx.fillText(text,0,0);
 ctx.restore();
}

function machineFloor(d){
 // 선반 / 밀링공실습실 — 녹회색 에폭시 바닥, 노란 안전 통로선(기계 구역 둘레)
 d.rect(.8,253.7,78.4,125.5,'#6f8f7c3a');
 const Y='#e2c23b';
 for(const [x,y,w,h] of [[3.2,257,10.6,111.6],[26.2,260,10.6,84.6],[45.4,266,16.2,75]])d.rect(x,y,w,h,null,.02,Y);
 d.line([{x:16,y:254,z:.02},{x:16,y:379,z:.02}],Y+'aa',1.1);
 d.line([{x:66,y:254,z:.02},{x:66,y:379,z:.02}],Y+'aa',1.1);
 // Revision 103 · 중앙현관 로비(사진 1): 밝은 회색 광택 에폭시 바닥, 들어오는 햇살 띠, 천장 줄조명이 비친 긴 빛 띠
 const x0=47.5,x1=104,y0=211.4,y1=252.9;
 d.rect(x0+.8,y0+.8,x1-x0-.8,y1-y0-1.6,'#cfd1cf');
 d.rect(x0+.8,y0+.8,x1-x0-.8,y1-y0-1.6,'#ffffff10');
 for(const [y,h] of [[236,2.4],[241,1.6],[245,2]])d.poly([{x:x1-1,y,z:.02},{x:x1-1,y:y+h,z:.02},{x:x0+10,y:y+h+5,z:.02},{x:x0+10,y:y+5,z:.02}],'#fffbe655');   // 햇살
 for(const y of [218,226])d.rect(x0+5,y,26,.7,'#ffffff55',.02);                                                                   // 줄조명 반사
 d.rect(x0+5,218,.7,8.7,'#ffffff40',.02);d.rect(x0+30.3,218,.7,8.7,'#ffffff40',.02);
 // Revision 103 · 카페(사진 2 ~ 4): 밝은 회색 테라초 바닥, 줄조명 반사 사각 띠, 동쪽 유리 접이문으로 들어오는 볕
 d.rect(.8,.8,102.4,94.4,'#e3e4e0');
 for(let x=.8;x<103;x+=6)for(let y=.8;y<95;y+=6)d.rect(x+((x+y)%5)*.6,y+((x*3+y)%4)*.7,.5,.5,'#b9bab566',.01);
 for(const [a,b,c,e] of [[36,14,36,48],[14,8,0,0]]){if(!c)continue;d.rect(a,b,c,.6,'#ffffff66',.02);d.rect(a,b+e-.6,c,.6,'#ffffff66',.02);d.rect(a,b,.6,e,'#ffffff66',.02);d.rect(a+c-.6,b,.6,e,'#ffffff66',.02);}
 // Revision 105 · 실내 테라스는 없앴다(사용자: 테라스는 바깥). 동쪽 큰 유리 접이문으로 들어오는 볕 줄무늬만.
 for(let k=0;k<5;k++){const y=29+k*5;d.poly([{x:103,y,z:.02},{x:103,y:y+2.4,z:.02},{x:84,y:y+8.4,z:.02},{x:84,y:y+6,z:.02}],'#fffbe63a');}
 d.rect(76.8,.8,26.4,14.4,'#d9d6cc');                                                      // 계단실 바닥
}
function machineWall(d){
 // Revision 105 · 카페 서쪽 벽 글자 간판은 빔 스크린 자리(사용자 빨강 표시)가 되어 없앴다. 이름 간판은 바깥 현관에 있다.
 // Revision 103 · 로비 서쪽 벽(사진 1): 밝은 합판 벽 마감, 창 둘, 가운데 '자동화기계과' 표기
 const X=48.3;
 wallX(d,X,212,252.2,0,12.6,'#e6d7bd');
 for(let y=213;y<252;y+=1.6)d.line([{x:X+.02,y,z:.2},{x:X+.02,y,z:12.4}],'#cdb99a66',.5);
 for(const [a,b] of [[213.5,222],[236,242.5]]){wallX(d,X+.04,a-.5,b+.5,4.2,11.2,'#22272b');wallX(d,X+.06,a,b,4.6,10.8,'#6f8f99','#2a2f33',.8);
  d.line([{x:X+.08,y:a,z:9.4},{x:X+.08,y:b,z:9.4}],'#2a2f33',1.1);d.line([{x:X+.08,y:(a+b)/2,z:9.4},{x:X+.08,y:(a+b)/2,z:10.8}],'#2a2f33',.9);}
 wallX(d,X+.05,223.6,234.4,6.4,11.2,'#f2ede2');
 darkTextX(d,X+.1,223.9,234.1,9.5,'자동화기계과',10,'#26282a',800);
 darkTextX(d,X+.1,224.6,233.4,7.7,'AUTOMATION MACHINERY DEPT.',4.6,'#4a4d50',600);
 wallX(d,X+.05,226,232,4.2,5.6,'#d6c092','#a88f62',.6);   // '충주공고' 판
}
// 벽(세로선 x=c)에 붙은 짙은 글씨
function darkTextX(d,c,a,b,z,text,size,color,weight){
 const ctx=d.c;let p0=d.p(c,a,z),p1=d.p(c,b,z);if(p1.x<p0.x){const t=p0;p0=p1;p1=t;}
 const len=Math.hypot(p1.x-p0.x,p1.y-p0.y);if(len<14)return;
 ctx.save();ctx.translate((p0.x+p1.x)/2,(p0.y+p1.y)/2);ctx.rotate(Math.atan2(p1.y-p0.y,p1.x-p0.x));
 let s=size;const font=v=>`${weight} ${v.toFixed(1)}px "Malgun Gothic", sans-serif`;ctx.font=font(s);
 while(ctx.measureText(text).width>len*.96&&s>3){s-=.25;ctx.font=font(s);}
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(text,0,0);ctx.restore();
}
registerWingArt('machine',{floor:machineFloor,wall:machineWall});
registerWingArt('machine-2',{floor:d=>{
 for(const [y,h] of [[29.4,44],[73.4,42.5]])d.rect(.8,y+.8,78.4,h-1.6,'#6f8f7c2e');   // 조립 · 성형 실습실 바닥
}});

function pcDesk(d,o){
 const {x,y,w,d:dd}=o;
 legs(d,x,y,w,dd,3.3);
 d.box(x,y,w,dd,.35,'#d8d2c2','#b8b2a2','#a8a292',3.3);
 const seats=[y+2,y+6];
 for(const sy of seats){
  const mons=o.dual?[sy-1,sy+1]:[sy];
  for(const my of mons){
   const half=o.dual?.85:1.3;
   d.line([{x:x+1,y:my,z:3.65},{x:x+1,y:my,z:4.4}],'#30353a',1.2);
   d.poly([{x:x+1.25,y:my-half,z:4.2},{x:x+1.25,y:my+half,z:4.2},{x:x+1.25,y:my+half,z:6.3},{x:x+1.25,y:my-half,z:6.3}],'#24303a','#5b6670',.7);
   d.poly([{x:x+1.3,y:my-half+.2,z:4.4},{x:x+1.3,y:my+half-.2,z:4.4},{x:x+1.3,y:my+half-.2,z:6.1},{x:x+1.3,y:my-half+.2,z:6.1}],'#4f7fa0');
  }
  d.rect(x+2.3,sy-1,1,2,'#eceae2',3.66);
 }
}
function chair(d,o){
 const {x,y}=o;
 d.line([{x:x+1.2,y:y+1.2,z:0},{x:x+1.2,y:y+1.2,z:2}],'#3c4248',1.2);
 d.box(x,y,2.4,2.4,.4,'#2f4f78','#29456a','#223a59',2);
 d.box(x+2,y,.4,2.4,2.6,'#2f4f78','#29456a','#223a59',2.4);
}
export function drawMachineObject(d,o){
 if(!o.type?.startsWith('mc-'))return false;
 const {x,y,w,d:dd}=o;
 switch(o.type){
  case 'mc-board-w':
   wallX(d,.3,y-.4,y+dd+.4,4.2,10.6,'#c9c5b6');wallX(d,.35,y,y+dd,4.6,10.2,'#fbfbf6','#9aa29a',.8);
   d.line([{x:.4,y:y+1,z:4.7},{x:.4,y:y+dd-1,z:4.7}],'#8a9097',1.2);return true;
  case 'mc-teacher':
   legs(d,x,y,w,dd,3.6,WOOD_DARK);d.box(x,y,w,dd,.45,WOOD,WOOD_DARK,'#9c7446',3.6);
   d.poly([{x:x+2,y:y+4,z:4.1},{x:x+2,y:y+7,z:4.1},{x:x+2,y:y+7,z:6.4},{x:x+2,y:y+4,z:6.4}],'#24303a','#5b6670',.7);return true;
  case 'mc-pcdesk':pcDesk(d,o);return true;
  case 'mc-chair':chair(d,o);return true;
  case 'mc-lathe':{
   d.box(x,y,w,dd,3.2,'#6f8b7d','#61796d','#56695f');                                    // 받침 캐비닛
   d.box(x+.6,y,w-1.2,4,3.4,'#5d7a6c','#536c60','#4a6055',3.2);                             // 주축대
   d.box(x+1.4,y+4,w-2.8,dd-6,.6,'#c7ccc8','#aab0ac','#9ba19d',3.2);                         // 베드
   d.ellipse(x+w/2,y+4.6,1.5,.6,'#2c3135',4.8,'#55595d');                                   // 척
   d.box(x+1.2,y+7,w-2.4,2.2,1.4,'#e2c23b','#c9aa2f','#b89a28',3.8);                        // 왕복대(노란 커버)
   d.box(x+1.6,y+dd-2.4,w-3.2,2,1.8,'#5d7a6c','#536c60','#4a6055',3.8);                      // 심압대
   d.rect(x+w-.6,y+1,.5,dd-2,'#3f4448',3.25);return true;
  }
  case 'mc-mill':{
   d.box(x,y,w,dd,2.6,'#6f8b7d','#61796d','#56695f');
   d.box(x+1.5,y,w-3,3,10.5,'#5d7a6c','#536c60','#4a6055',0);                               // 기둥
   d.box(x+1,y+1,w-2,4.2,1.8,'#5d7a6c','#536c60','#4a6055',9);                              // 헤드
   d.line([{x:x+w/2,y:y+4.4,z:9},{x:x+w/2,y:y+4.4,z:6.6}],'#2c3135',1.4);                  // 공구
   d.box(x+.4,y+4.2,w-.8,2.6,.6,'#c7ccc8','#aab0ac','#9ba19d',4.2);                         // 테이블
   d.ellipse(x+w+.1,y+5.5,.7,.7,null,3.6,'#2c3135');return true;
  }
  case 'mc-bench':{
   legs(d,x,y,w,dd,3.5);
   d.box(x+.4,y+.4,w-.8,dd-.8,.3,STEEL_LIGHT,STEEL,STEEL,1);
   d.box(x,y,w,dd,.5,WOOD,WOOD_DARK,'#9c7446',3.5);
   for(const vx of [x+2,x+w-4.2])d.box(vx,y+dd-2.4,2.2,1.6,1.1,'#3e5f8a','#33507a','#2a4368',4);   // 바이스
   return true;
  }
  case 'mc-tools':
   d.box(x,y,w,dd,6.2,'#c45045','#b9443a','#9e3a31');
   for(let z=1.2;z<6;z+=1.2)d.line([{x,y:y+dd+.02,z},{x:x+w,y:y+dd+.02,z}],'#7e2a24',.7);return true;
  case 'mc-safety':
   wallX(d,.35,y,y+dd,6,10.4,'#f2c94c','#3a3a3a',.8);
   d.poly([{x:.4,y:y+dd/2-2,z:6.8},{x:.4,y:y+dd/2+2,z:6.8},{x:.4,y:y+dd/2,z:9.6}],null,'#3a3a3a');return true;
  case 'mc-cart':{
   d.box(x,y,w,dd,.8,'#22201e','#2c2926','#1b1a18');                                        // 검은 전시대
   d.ellipse(x+w/2,y+dd/2,6.5,5,'#fff1c81c',.82);                                            // 핀 조명
   const cx=x+w/2,cy=y+dd/2;
   for(const [wx,wy] of [[-4,-4.5],[4,-4.5],[-4,4.5],[4,4.5]])d.box(cx+wx-1,cy+wy-.9,2,1.8,1.6,'#1d1f22','#2a2d31','#16181a',.8);   // 바퀴
   d.box(cx-3.4,cy-5,6.8,10,.5,'#cf4b2e','#b63e25','#9e3520',1.9);                         // 프레임
   for(const [a,b] of [[[-3.4,-5],[3.4,-5]],[[-3.4,5],[3.4,5]],[[-3.4,-5],[-3.4,5]],[[3.4,-5],[3.4,5]]])
    d.line([{x:cx+a[0],y:cy+a[1],z:2.5},{x:cx+b[0],y:cy+b[1],z:2.5}],'#e05a36',1.6);
   d.box(cx-1.6,cy-.4,3.2,3,1.6,'#2b2e33','#23262a','#1c1e21',2.4);                          // 좌석
   d.box(cx-1.6,cy+2.2,3.2,.6,3.2,'#2b2e33','#23262a','#1c1e21',2.4);
   d.line([{x:cx,y:cy-3.6,z:2.4},{x:cx,y:cy-2.6,z:4.4}],'#3a3d42',1.2);                    // 조향축
   d.ellipse(cx,cy-2.4,1.3,.5,null,4.5,'#1d1f22');
   d.rect(x+1,y+dd-2.2,4.4,1.5,'#d9c9a3',.85);                                               // 작은 명패
   return true;
  }
  case 'mc-stand':
   d.line([{x:x+1,y:y+1,z:0},{x:x+1,y:y+1,z:4.6}],'#2c2926',1.4);
   d.poly([{x:x-.4,y:y,z:4.4},{x:x+2.4,y:y,z:4.4},{x:x+2.4,y:y+.6,z:6.2},{x:x-.4,y:y+.6,z:6.2}],'#f3ead6','#8a6238',.8);return true;
  case 'mc-panel':
   if(o.axis==='x'){wallX(d,x+.85,y,y+dd,.2,4.4,'#a8763f','#7d552c',.6);for(let v=y+2;v<y+dd;v+=2.2)d.line([{x:x+.88,y:v,z:.3},{x:x+.88,y:v,z:4.3}],'#7d552c88',.6);}
   else{wallY(d,y+.85,x,x+w,.2,4.4,'#a8763f','#7d552c',.6);for(let u=x+2;u<x+w;u+=2.2)d.line([{x:u,y:y+.88,z:.3},{x:u,y:y+.88,z:4.3}],'#7d552c88',.6);}
   return true;
  case 'mc-officedesk':
   legs(d,x,y,w,dd,3.6,WOOD_DARK);d.box(x,y,w,dd,.45,WOOD,WOOD_DARK,'#9c7446',3.6);
   d.poly([{x:x+3,y:y+1,z:4.1},{x:x+6,y:y+1,z:4.1},{x:x+6,y:y+1,z:6.2},{x:x+3,y:y+1,z:6.2}],'#24303a','#5b6670',.7);
   chair(d,{x:x+3.4,y:y+dd+.6});return true;
  case 'mc-shelf':{
   const along=o.axis==='x';
   for(const z of [.4,3,5.6])d.box(x,y,w,dd,.3,STEEL_LIGHT,STEEL,STEEL,z);
   for(const [px,py] of [[x,y],[x+w,y],[x,y+dd],[x+w,y+dd]])d.line([{x:px,y:py,z:0},{x:px,y:py,z:7.6}],STEEL,1.1);
   const n=Math.floor((along?w:dd)/3.4);
   for(let i=0;i<n;i++)for(const z of [.7,3.3]){const u=.6+i*3.4;d.box(along?x+u:x+.5,along?y+.5:y+u,along?2.6:w-1,along?dd-1:2.6,1.8,'#c9a774','#b8955f','#a3834f',z);}
   return true;
  }
  case 'mc-pump':
   d.box(x,y,w,dd,.6,'#8e9599','#7d8488','#6c7276');
   d.box(x+1,y+1,4,dd-2,3.4,'#c0392b','#a93226','#922b21',.6);
   d.box(x+5.2,y+1.6,2.8,dd-3.2,2.6,'#c0392b','#a93226','#922b21',.6);
   d.line([{x:x+3,y:y+dd/2,z:4},{x:x+3,y:y+dd/2,z:9}],'#a93226',2.2);return true;
  case 'mc-molder':
   d.box(x,y,w,dd,4.6,'#d9dee2','#c3c9ce','#adb4ba');
   d.box(x+1,y+.6,5,dd-1.2,1.4,'#4b6f9a','#3f5f86','#344f72',4.6);
   d.ellipse(x+w-3,y+dd/2,1.4,1,'#9aa1a7',6.6,'#6b7177');d.line([{x:x+w-3,y:y+dd/2,z:4.6},{x:x+w-3,y:y+dd/2,z:6.6}],'#9aa1a7',2.4);
   d.rect(x+w*.45,y+dd+.02,3,0,null,2,'#2c3135');return true;
  case 'mc-printers':
   legs(d,x,y,w,dd,3.4);d.box(x,y,w,dd,.4,'#e8e6dc','#cfcdc3','#bdbbb1',3.4);
   for(let i=0;i<3;i++){const px=x+1.4+i*6.4;d.box(px,y+1,4.4,dd-2,3.6,'#2f3338','#3a3f45','#262a2e',3.8);d.rect(px+.6,y+1.6,3.2,dd-3.2,'#f08a2c55',5.4);}
   return true;
  case 'mc-plate':
   legs(d,x+.6,y+.6,w-1.2,dd-1.2,2.4);d.box(x,y,w,dd,1.2,'#5b5f63','#4b4f53','#414548',2.4);
   d.box(x+2,y+2,2,1.4,1.6,'#c7ccc8','#aab0ac','#9ba19d',3.6);return true;
  case 'mc-cmm':
   d.box(x,y,w,dd,2.8,'#5b5f63','#4b4f53','#414548');
   for(const px of [x+1,x+w-2])d.box(px,y+4,1,1.6,7,'#e8e6dc','#cfcdc3','#bdbbb1',2.8);
   d.box(x+1,y+4,w-2,1.6,1.2,'#e8e6dc','#cfcdc3','#bdbbb1',9.8);
   d.line([{x:x+w/2,y:y+4.8,z:9.8},{x:x+w/2,y:y+4.8,z:5.4}],'#2c3135',1.2);return true;
  // ── Revision 103 · 로비(사진 1) · 카페(사진 2 ~ 4) ──
  case 'mc-storage':{                                                                 // 합판 낮은 수납장(칸 · 명패)
   d.box(x,y,w,dd,3.6,'#e2cfa9','#d6c092','#c7af80');
   for(let v=y+3;v<y+dd;v+=3)d.line([{x:x+w+.02,y:v,z:.3},{x:x+w+.02,y:v,z:3.4}],'#a88f62',.7);
   d.line([{x:x+w+.02,y,z:1.8},{x:x+w+.02,y:y+dd,z:1.8}],'#a88f62',.6);
   if(false)d.poly([{x:x+w+.05,y:y+3,z:2.3},{x:x+w+.05,y:y+dd-3,z:2.3},{x:x+w+.05,y:y+dd-3,z:3.3},{x:x+w+.05,y:y+3,z:3.3}],'#cfb385','#9d8158',.6);
   return true;}
  case 'mc-blacktable':
   for(const [px,py] of [[x+.3,y+.3],[x+w-.3,y+.3],[x+.3,y+dd-.3],[x+w-.3,y+dd-.3]])d.line([{x:px,y:py,z:0},{x:px,y:py,z:3.6}],'#1d1f21',1.6);
   d.box(x,y,w,.5,.5,'#1d1f21','#1d1f21','#1d1f21',3.2);d.box(x,y+dd-.5,w,.5,.5,'#1d1f21','#1d1f21','#1d1f21',3.2);
   d.box(x,y,w,dd,.35,'#c9a978','#b8955f','#a3834f',3.7);return true;
  case 'mc-blackbench':
   for(const px of [x+.3,x+w-.3])d.line([{x:px,y:y+1,z:0},{x:px,y:y+1,z:2.2}],'#1d1f21',1.6);
   d.box(x,y,w,dd,.35,'#c9a978','#b8955f','#a3834f',2.2);return true;
  case 'mc-lobbyframe':{                                                              // 검은 기둥 · 인방 + 노란 포인트
   const K='#1d1f21',KS='#2b2e31',YL='#f2c230';
   d.box(x,y,w,dd,1.4,K,KS,K,12.2);d.poly([{x:x+w+.02,y,z:12.4},{x:x+w+.02,y:y+dd,z:12.4},{x:x+w+.02,y:y+dd,z:13},{x:x+w+.02,y,z:13}],YL);
   if(o.post==='n'){d.box(x,y+.4,w,1.6,12.2,K,KS,K);d.poly([{x:x+w+.03,y:y+2,z:0},{x:x+w+.03,y:y+2.5,z:0},{x:x+w+.03,y:y+2.5,z:12.2},{x:x+w+.03,y:y+2,z:12.2}],YL);}
   if(o.post==='s')d.box(x,y+dd-2,w,1.6,12.2,K,KS,K);
   return true;}
  case 'mc-glass':{                                                                   // 유리 칸막이(흰 틀)
   const along=o.axis==='x',x1=along?x+w/2:x+w,y1=along?y+dd:y+dd/2,y0=along?y:y+dd/2;
   if(along)d.poly([{x:x1,y,z:0},{x:x1,y:y+dd,z:0},{x:x1,y:y+dd,z:10},{x:x1,y,z:10}],'#cfe6ec44','#f4f5f3',1.1);
   else d.poly([{x,y:y0,z:0},{x:x+w,y:y0,z:0},{x:x+w,y:y0,z:10},{x,y:y0,z:10}],'#cfe6ec44','#f4f5f3',1.1);
   if(along)d.line([{x:x1,y,z:10},{x:x1,y:y+dd,z:10}],'#ffffff',1.6);else d.line([{x,y:y0,z:10},{x:x+w,y:y0,z:10}],'#ffffff',1.6);
   return true;}
  case 'mc-whitetable':
   legs(d,x,y,w,dd,3.4,'#d9dbd8');d.box(x,y,w,dd,.35,'#f6f6f3','#e3e3df','#d2d3cf',3.4);return true;
  case 'mc-bluechair':{
   d.line([{x:x+1.2,y:y+1.2,z:0},{x:x+1.2,y:y+1.2,z:1.9}],'#e8e9e6',1.2);
   for(const [ax,ay] of [[.2,.2],[2.2,.2],[.2,2.2],[2.2,2.2]])d.line([{x:x+1.2,y:y+1.2,z:.5},{x:x+ax,y:y+ay,z:.1}],'#e8e9e6',.8);
   d.box(x,y,2.4,2.4,.45,'#2d5fa8','#26529a','#1f4688',1.9);
   if(o.face==='n')d.box(x,y+2,2.4,.4,2.2,'#2d5fa8','#26529a','#1f4688',2.3);
   else if(o.face==='s')d.box(x,y,2.4,.4,2.2,'#2d5fa8','#26529a','#1f4688',2.3);
   else if(o.face==='w')d.box(x+2,y,.4,2.4,2.2,'#2d5fa8','#26529a','#1f4688',2.3);
   else if(o.face==='e')d.box(x,y,.4,2.4,2.2,'#2d5fa8','#26529a','#1f4688',2.3);
   else d.box(x+(o.x<50?0:2),y,.4,2.4,2.2,'#2d5fa8','#26529a','#1f4688',2.3);return true;}
  case 'mc-wallshelf':
   wallX(d,.3,y,y+dd,8.4,8.9,'#d9c39b','#b8a07a',.6);
   for(let v=y+2;v<y+dd-1;v+=4.5)d.box(.4,v,1.2,1.4,1.2,'#5d8f4c','#4f7d40','#436b36',8.9);return true;
  case 'mc-screen':
   wallY(d,.32,x,x+w,3.6,13.2,'#f6f6f4','#d6d6d2',1);wallY(d,.34,x,x+w,12.6,13.4,'#3a3d40');
   d.poly([{x:x+w*.42,y:.36,z:7},{x:x+w*.58,y:.36,z:7},{x:x+w*.5,y:.36,z:9.6}],null,'#9fd7c4',1.2);return true;
  case 'mc-bartable':
   if(o.axis==='y')for(const py of [y+.6,y+dd-.6])d.line([{x:x+w/2,y:py,z:0},{x:x+w/2,y:py,z:5.4}],'#2a2c2e',1.4);
   else for(const px of [x+.6,x+w-.6])d.line([{x:px,y:y+dd/2,z:0},{x:px,y:y+dd/2,z:5.4}],'#2a2c2e',1.4);
   d.box(x,y,w,dd,.45,'#d2b07c','#bf9b62','#a88751',5.4);return true;
  case 'mc-stool':
   d.line([{x:x+1,y:y+1,z:0},{x:x+1,y:y+1,z:4.2}],'#2a2c2e',1.3);d.ellipse(x+1,y+1,1,.6,'#2a2c2e',4.3);return true;
  case 'mc-lattice':{                                                                 // 목재 격자 칸막이 선반
   const C='#dcc193',CS='#c6a875',H=o.h||9;                                          // Revision 104 · 낮은 칸막이(h 5.4)
   for(const v of [0,dd])d.box(x,y+v-.25,w,.5,H,C,CS,CS);
   for(let z=0;z<=H+.01;z+=H/3)d.box(x,y,w,dd,.4,C,CS,CS,z);
   for(let v=2.2;v<dd;v+=2.2)d.box(x,y+v-.15,w,.3,H,C,CS,CS);return true;}
  case 'mc-cubby':{
   const C='#dcc193',CS='#c6a875';
   d.box(x,y,w,dd,13,C,CS,CS);
   for(let z=2.6;z<13;z+=2.6)d.poly([{x:x,y:y+.3,z},{x:x,y:y+dd-.3,z},{x:x,y:y+dd-.3,z:z+.25},{x:x,y:y+.3,z:z+.25}],'#a88f62');
   for(let v=y+3.2;v<y+dd;v+=3.2)d.line([{x,y:v,z:0},{x,y:v,z:13}],'#a88f62',.6);
   d.box(x-.6,y+4,1.4,1.2,1.4,'#e0a43a','#c98f2c','#b07d24',5.2);d.box(x-.6,y+9.5,1.2,1.4,1.2,'#d8d6cf','#c2c0b9','#adaba4',7.8);return true;}
  case 'mc-chairstack':
   for(let i=0;i<4;i++){const px=x+i*2.4;d.box(px,y,2.2,dd,.4,'#2d5fa8','#26529a','#1f4688',1.9+i*.15);d.box(px,y+dd-.5,2.2,.5,3.2,'#2d5fa8','#26529a','#1f4688',2.3);
    d.line([{x:px+.3,y:y+.3,z:0},{x:px+.3,y:y+.3,z:1.9}],'#e8e9e6',.9);}
   return true;
  case 'mc-bleacher':{                                                                // 목재 계단형 좌석(세 단) — 남쪽(계단실) 벽에 붙는다
   const C='#e0c696',CF='#d0b27c',CS='#bf9f69',t=dd/3;
   for(let k=0;k<3;k++){const yy=y+dd-(k+1)*t,z=(3-k)*2.2;d.box(x,yy,w,t,z,C,CF,CS);}
   if(o.left)d.box(x+1,y+dd-t+.4,1.2,1.2,1.4,'#5d8f4c','#4f7d40','#436b36',6.6);
   for(let i=0;i<2;i++){const px=x+2+i*4.4;for(const k of [0,1])d.line([{x:px+k*1.6,y:y+dd-t*2.5,z:4.4},{x:px+1.6-k*1.6,y:y+dd-t*2.5,z:8.4}],'#8a5a34',1);}   // 접이 의자 걸쳐 둠
   return true;}
  case 'mc-lowtable':
   for(const k of [0,1])d.line([{x:x+.6+k*(w-1.2),y:y+.3,z:0},{x:x+w-.6-k*(w-1.2),y:y+dd-.3,z:2}],'#8a5a34',.9);
   d.box(x,y,w,dd,.4,'#e2c58f','#cfae74','#bb9a60',2);return true;
  case 'mc-tree':
   d.box(x,y,w,dd,.6,'#d8c39b','#c6ae82','#b39b70');d.line([{x:x+w/2,y:y+dd/2,z:.6},{x:x+w/2,y:y+dd/2,z:9}],'#d9d4c4',1.6);
   for(const [ox,oy,oz,r] of [[0,0,11,3.4],[-1.4,.8,9.6,2.6],[1.4,-.6,10,2.4]])d.ellipse(x+w/2+ox,y+dd/2+oy,r,r*.8,'#6f9a4f',oz,'#557c3c');return true;
  case 'mc-plant':
   d.box(x,y,w,dd,1.4,'#f1f1ee','#e2e2de','#d0d0cc');for(const [ox,oz] of [[0,4],[.5,3.2],[-.5,3.5]])d.ellipse(x+w/2+ox,y+dd/2,1.3,1,'#5f8f45',oz,'#4c763a');return true;
  // ── Revision 104 · 벽면 좌석 흰 틀 · 테라스 ──
  case 'mc-frame':{                                                                   // 사진 2 · 흰 철제 틀 칸막이(선만, 지나다닌다)
   const F='#f4f5f3',H=10.4,X1=x+w,Y1=y+dd;
   for(const [px,py] of [[X1,y],[X1,Y1],[X1,y+dd/2]])d.line([{x:px,y:py,z:0},{x:px,y:py,z:H}],F,1.6);
   d.line([{x,y,z:H},{x:X1,y,z:H},{x:X1,y:Y1,z:H},{x,y:Y1,z:H}],F,1.6);d.line([{x,y:y+dd/2,z:H},{x:X1,y:y+dd/2,z:H}],F,1.1);
   return true;}
  case 'mc-folded':                                                                   // 접어 둔 유리 접이문 짝(열린 자리 양 끝)
   for(const v of [y+.3,y+1.5,y+dd-1.5,y+dd-.3])d.line([{x:x+w/2,y:v,z:0},{x:x+w/2,y:v,z:10}],'#f4f5f3',1.4);
   d.line([{x:x+w/2,y,z:10.6},{x:x+w/2,y:y+dd,z:10.6}],'#f4f5f3',1.8);return true;
  case 'mc-rail':
   for(let u=0;u<=w;u+=2.2)d.line([{x:x+u,y:y+dd/2,z:0},{x:x+u,y:y+dd/2,z:3.6}],'#a8754f',1);
   d.box(x,y,w,dd,.5,'#c89366','#b07f55','#996b45',3.6);return true;
  case 'mc-decktable':{
   const cx=x+w/2,cy=y+dd/2,W='#f4f4f1',E='#c9cbc6';
   const ch=(px,py)=>{for(const [ax,ay] of [[0,0],[1.6,0],[0,1.6],[1.6,1.6]])d.line([{x:px+ax,y:py+ay,z:0},{x:px+ax,y:py+ay,z:2}],E,.9);d.box(px,py,1.8,1.8,.25,W,'#e6e6e2',E,2);
    for(let k=0;k<4;k++)d.line([{x:px+.2+k*.45,y:py,z:2.2},{x:px+.2+k*.45,y:py,z:4.2}],W,.8);};
   ch(x-2.2,y+.9);ch(x+w+.4,y+.9);
   for(const [px,py] of [[x+.3,y+.3],[x+w-.3,y+.3],[x+.3,y+dd-.3],[x+w-.3,y+dd-.3]])d.line([{x:px,y:py,z:0},{x:px,y:py,z:3.4}],E,1);
   d.box(x,y,w,dd,.25,W,'#e3e3df',E,3.4);d.ellipse(cx,cy,w*.6,dd*.4,'#26342b14',.02);return true;}
  case 'mc-pergola':{                                                                 // 테라스 위 태양광 차양 — 기둥과 테 · 반투명 패널(아래가 비친다)
   for(const [px,py] of [[x+w-.8,y+.4],[x+w-.8,y+dd-.8]])d.box(px,py,.6,.6,12.6,'#9aa29a','#b3bab2','#7d867e');
   const Z=13;d.poly([{x,y,z:Z},{x:x+w,y,z:Z-1.6},{x:x+w,y:y+dd,z:Z-1.6},{x,y:y+dd,z:Z}],'#2f3f6340','#8e95a0',1);
   for(let v=y+dd/4;v<y+dd-.5;v+=dd/4)d.line([{x,y:v,z:Z},{x:x+w,y:v,z:Z-1.6}],'#8e95a088',.8);
   return true;}
  // ── Revision 105 · 카페 전면 재배치(사진 2 ~ 8) ──
  case 'mc-brickwall':{                                                               // 벽돌 벽면(face 's' 면 남쪽 면, 아니면 북쪽 벽 안쪽)
   const Y=o.face==='s'?y+.05:.32,H=o.face==='s'?11.4:14.4;
   wallY(d,Y,x,x+w,0,H,'#8e4a3a');
   for(let z=.75,r=0;z<H;z+=.75,r++){d.line([{x,y:Y+.01,z},{x:x+w,y:Y+.01,z}],'#c9a99a88',.4);
    for(let u=x+(r%2)*1.1;u<x+w;u+=2.2)d.line([{x:u,y:Y+.01,z:z-.75},{x:u,y:Y+.01,z}],'#c9a99a66',.35);}
   return true;}
  case 'mc-coffeeback':{                                                              // 뒤 카운터 + 기계(사진 5 · 6)
   d.box(x,y,w,dd,3.6,'#d6c092','#c9b080','#b89f6f');
   if(o.kind==='fridge')d.box(x+1,y+.3,4,2.6,8.6,'#c8ccce','#b9bec1','#a7acaf',3.6);
   if(o.kind==='machine'){d.box(x+1,y+.4,2.6,2.4,3.4,'#2b2e31','#222528','#1a1c1e',3.6);d.box(x+4.4,y+.4,2.2,2.2,4.2,'#f1f1ee','#e2e2de','#cfcfcb',3.6);d.rect(x+1.3,y+2.2,1.8,.4,'#6fb7d6',6.4);}
   if(o.kind==='water'){d.box(x+1,y+.4,2.4,2.2,4.6,'#f3f3f0','#e2e2de','#cfcfcb',3.6);d.box(x+4.2,y+.5,3.2,2,1.4,'#2b2e31','#222528','#1a1c1e',3.6);}
   return true;}
  case 'mc-counter':{                                                                 // ㄴ자 목재 카운터(아래 노란 간접조명)
   d.box(x,y,w,dd,4.4,'#d9bf8c','#cdb07a','#b99c66');
   d.box(x-.2,y-.2,w+.4,dd+.4,.35,'#c79f62','#b88f55','#a17d4a',4.4);
   if(o.axis==='x')d.line([{x,y:y+dd+.25,z:.5},{x:x+w,y:y+dd+.25,z:.5}],'#ffd36a',1.6);
   else d.line([{x:x+w+.25,y,z:.5},{x:x+w+.25,y:y+dd,z:.5}],'#ffd36a',1.6);
   return true;}
  case 'mc-pillar':
   d.box(x,y,w,dd,15,'#f1f0ea','#e6e4dc','#d3d1c8');return true;
  case 'mc-hangplants':{                                                              // 카운터 위 매단 식물 · 줄조명
   d.line([{x,y:y+.3,z:12.6},{x:x+w,y:y+.3,z:12.6}],'#2a2c2e',1.4);
   d.line([{x,y:y+.3,z:12.3},{x:x+w,y:y+.3,z:12.3}],'#fffbe6',1);
   for(let u=x+1;u<x+w;u+=2.2)d.line([{x:u,y:y+.3,z:12.5},{x:u,y:y+.3,z:9.6+(u*7%3)*.4}],'#4f8a3c',2.2);
   return true;}
  case 'mc-screen-w':
   wallX(d,.32,y,y+dd,3.6,12.6,'#f6f6f4','#d6d6d2',1);wallX(d,.34,y,y+dd,12,12.8,'#3a3d40');
   d.poly([{x:.36,y:y+dd*.42,z:6.6},{x:.36,y:y+dd*.58,z:6.6},{x:.36,y:y+dd*.5,z:9.2}],null,'#9fd7c4',1.2);
   d.line([{x:6,y:y+dd/2,z:13.2},{x:6,y:y+dd/2,z:12}],'#555',1);d.box(5,y+dd/2-.8,2,1.6,.8,'#f1f1ee','#ddd','#ccc',11.4);   // 천장 빔프로젝터
   return true;
  case 'mc-teatable':
   d.line([{x:x+w/2,y:y+dd/2,z:0},{x:x+w/2,y:y+dd/2,z:2.6}],'#8a5a34',1.4);d.ellipse(x+w/2,y+dd/2,w*.55,dd*.3,'#b98a55',2.7,'#8a6238');return true;
  case 'mc-clearchair':{                                                              // 투명 의자(투명 아크릴)
   const G='#d8eef488',E='#b9d6df';
   for(const [ax,ay] of [[.2,.2],[2,.2],[.2,2],[2,2]])d.line([{x:x+ax,y:y+ay,z:0},{x:x+ax,y:y+ay,z:2}],E,.8);
   d.poly([{x,y,z:2},{x:x+w,y,z:2},{x:x+w,y:y+dd,z:2},{x,y:y+dd,z:2}],G,E,.8);
   d.poly([{x,y,z:2},{x:x+w,y,z:2},{x:x+w,y,z:4.4},{x,y,z:4.4}],G,E,.8);return true;}
  case 'mc-lights':{                                                                  // 천장에 매단 사각 줄조명
   const Z=13.4,c=[{x,y,z:Z},{x:x+w,y,z:Z},{x:x+w,y:y+dd,z:Z},{x,y:y+dd,z:Z},{x,y,z:Z}];
   d.line(c,'#2a2c2e',1.8);d.line(c.map(p=>({...p,z:Z-.25})),'#fffbe6',1.1);return true;}
  case 'mc-frame-s':{                                                                 // 사진 2 · 부스를 두른 흰 철제 틀(앞 기둥 · 윗보)
   const F='#f4f5f3',H=10.4;
   for(const px of [14.6,29.2,x+w])d.line([{x:px,y,z:0},{x:px,y,z:H}],F,1.6);
   d.line([{x,y,z:H},{x:x+w,y,z:H},{x:x+w,y:y+dd,z:H}],F,1.6);
   for(const px of [14.6,29.2])d.line([{x:px,y,z:H},{x:px,y:y+dd,z:H}],F,1.2);
   return true;}
  case 'mc-browntable':
   for(const k of [0,1])d.line([{x:x+.6+k*(w-1.2),y:y+.4,z:0},{x:x+w-.6-k*(w-1.2),y:y+dd-.4,z:2.4}],'#6e4426',1);
   d.box(x,y,w,dd,.45,'#a8743f','#93622f','#7d5226',2.4);
   for(let u=x+1.2;u<x+w;u+=1.2)d.line([{x:u,y,z:2.86},{x:u,y:y+dd,z:2.86}],'#7d5226aa',.4);return true;
  case 'mc-hammock':{                                                                 // 사진 8 · 하늘색 캔버스 접이 의자(나무 X 다리)
   const B=o.face==='n'?y+w:y,F=o.face==='n'?y:y+w;
   for(const [ax,ay] of [[0,0],[w,0]])d.line([{x:x+ax,y:F,z:0},{x:x+ax,y:B,z:4.8}],'#8a5a34',.9);
   for(const ax of [0,w])d.line([{x:x+ax,y:B,z:0},{x:x+ax,y:F,z:2.2}],'#8a5a34',.9);
   d.poly([{x,y:F,z:2.2},{x:x+w,y:F,z:2.2},{x:x+w,y:(F+B)/2,z:1.4},{x:x+w,y:B,z:4.6},{x,y:B,z:4.6},{x,y:(F+B)/2,z:1.4}],'#5cc8e8','#3aa7c8',.6);
   return true;}
  case 'mc-foldwall':{                                                                // 사진 7 · 동쪽 벽 큰 유리 접이문(밖 테라스가 비친다)
   const X=x+w-.1,G='#bfe3ea66',F='#f2f3f1';
   d.box(x,y,w,dd,.5,'#cfcbbd','#bdb9ab','#aaa698');
   d.poly([{x:X,y,z:.5},{x:X,y:y+dd,z:.5},{x:X,y:y+dd,z:9.6},{x:X,y,z:9.6}],G,F,1.4);
   d.poly([{x:X,y,z:10.1},{x:X,y:y+dd,z:10.1},{x:X,y:y+dd,z:12.4},{x:X,y,z:12.4}],G,F,1.2);
   for(let v=y;v<=y+dd+.01;v+=dd/4)d.line([{x:X,y:v,z:.5},{x:X,y:v,z:12.4}],F,v===y||v>=y+dd-.01?1.8:1.1);
   d.line([{x:X,y,z:9.85},{x:X,y:y+dd,z:9.85}],F,1.4);
   return true;}
  // ── Revision 106 · 계단실 회색 철문(사진): 철제 문틀 · 위 비상구 표지, 문짝은 카페 쪽으로 열려 벽과 직각(경첩 서쪽) · 문짝에 흰 괘도 종이 ──
  case 'mc-metalframe':{
   const Y=y+.08,F='#c3c7c6',E='#9ea3a2',H=9.6;
   wallY(d,y+.05,x,x+w,H+.6,11.4,'#8e4a3a');                                           // 문 위도 붉은 벽돌(사진)
   for(let z=10.95;z<11.4;z+=.75)d.line([{x,y:y+.06,z},{x:x+w,y:y+.06,z}],'#c9a99a88',.4);
   for(let u=x+.6;u<x+w;u+=2.2)d.line([{x:u,y:y+.06,z:H+.6},{x:u,y:y+.06,z:11.4}],'#c9a99a66',.35);
   d.box(x,Y,.6,.5,H,F,'#b6bab9',E);d.box(x+w-.6,Y,.6,.5,H,F,'#b6bab9',E);d.box(x,Y,w,.5,.6,F,'#b6bab9',E,H);
   wallY(d,Y+.52,x+w-2.6,x+w-.8,10.4,11.3,'#1f9a4a','#f4f6f4',.6);                    // 비상구 표지(초록)
   d.line([{x:x+w-2.1,y:Y+.54,z:10.6},{x:x+w-1.6,y:Y+.54,z:11.1}],'#f4f6f4',.8);
   return true;}
  case 'mc-metaldoor':{
   const F='#bfc3c3',E='#9ea3a2';
   d.box(x,y,w,dd,9.2,'#d4d7d6',E,F);   // 위 · 남쪽 마구리 · 동쪽 면(괘도 종이 쪽)
   wallX(d,x+w+.02,y+1.4,y+4.2,4.4,7.8,'#fbfbf8','#d4d4cc',.6);                     // 괘도 종이
   wallX(d,x+w+.03,y+1.3,y+4.3,4.2,4.5,'#c9a46a');                                        // 받침
   d.line([{x:x+w+.03,y:y+.6,z:8.4},{x:x+w+.03,y:y+3,z:8.1},{x:x+w+.03,y:y+5.4,z:8.4}],'#7d6a4e',.6);   // 사진 줄
   d.ellipse(x+w+.05,y+dd-.7,.25,.25,'#8e9393',4.6);                                      // 손잡이
   return true;}
  case 'mc-meeting':
   legs(d,x,y,w,dd,3.6,WOOD_DARK);d.box(x,y,w,dd,.5,WOOD,WOOD_DARK,'#9c7446',3.6);return true;
 }
 return false;
}
