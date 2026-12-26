// ── 토목시스템과 1 · 2층 실내 그림(Revision 102) ────────────────────────────────
// 배치 데이터는 wing-interior.js WING_FLOORS.civil · 'civil-2'. 벽 · 문 · 명패 · 출입구 · 계단은 wing-interior-art.js 와
// main-interior-art.js 가 그리고, 여기서는 방 용도에 맞는 집기(type 'cv-*')와 바닥 덧칠만 그린다.
// 실내 사진이 없어 실습 주제에 맞는 기본 집기만 단순하게 그린다(사용자: 과도한 창작 금지).
import {registerWingArt,wallY} from './wing-interior-art.js';

const STEEL='#6b7177',STEEL_LIGHT='#9aa1a7',WOOD='#b98a55',WOOD_DARK='#8a6238';
const legs=(d,x,y,w,dd,h,color=STEEL)=>{for(const [px,py] of [[x+.35,y+.35],[x+w-.35,y+.35],[x+.35,y+dd-.35],[x+w-.35,y+dd-.35]])d.line([{x:px,y:py,z:0},{x:px,y:py,z:h}],color,1);};

function civilFloor(d){
 // 철근콘크리트 · 토공포장 실습실: 회색 콘크리트 바닥 톤, 토공포장실에는 포장 시공 연습 띠(아스팔트 · 블록)
 d.rect(24.3,25.3,82.9,66.6,'#8e918a2c');
 d.rect(24.3,124.9,82.9,68.2,'#8a7f6a26');
 d.rect(36,150,58,9,'#3f4246');                                                   // 아스팔트 시험 포장 띠
 for(let x=37;x<93;x+=4)d.line([{x,y:154.5,z:.02},{x:x+2,y:154.5,z:.02}],'#e8e4d6',.9);
 d.rect(36,161,58,7,'#b98f6b');                                                   // 블록 포장 띠
 for(let x=36;x<94;x+=2.4)d.line([{x,y:161,z:.02},{x,y:168,z:.02}],'#8f6a4c99',.5);
 for(let y=162.75;y<168;y+=1.75)d.line([{x:36,y,z:.02},{x:94,y,z:.02}],'#8f6a4c66',.4);
}
function civil2Floor(d){
 // 체력단련실: 검은 고무 매트
 d.rect(23.4,34.2,44.8,55,'#2f3437bb');
 for(let x=23.4+7.5;x<68;x+=7.5)d.line([{x,y:34.2,z:.02},{x,y:89.2,z:.02}],'#4b5156',.6);
 for(let y=34.2+7.5;y<89;y+=7.5)d.line([{x:23.4,y,z:.02},{x:68.2,y,z:.02}],'#4b5156',.6);
}
registerWingArt('civil',{floor:civilFloor});
registerWingArt('civil-2',{floor:civil2Floor});

export function drawCivilObject(d,o){
 if(!o.type?.startsWith('cv-'))return false;
 const {x,y,w,d:dd}=o;
 switch(o.type){
  case 'cv-board':                                                                 // 북쪽 벽(가로선 y) 칠판
   wallY(d,y+.3,x-.4,x+w+.4,4.2,10.6,'#c9c5b6');wallY(d,y+.35,x,x+w,4.6,10.2,'#2f5a46','#9aa29a',.8);
   d.line([{x:x+1,y:y+.4,z:4.7},{x:x+w-1,y:y+.4,z:4.7}],'#8a9097',1.2);return true;
  case 'cv-desk':                                                                  // 학생 책상(서쪽 · 앞을 보지 않고 칠판인 북쪽을 본다) + 의자
   legs(d,x,y,w,2,3.1);d.box(x,y,w,2,.35,'#d8c39b','#b89f72','#a88f62',3.1);
   d.box(x+.8,y+2.2,2.4,.8,.3,'#2f4f78','#29456a','#223a59',1.9);d.box(x+.8,y+2.8,2.4,.3,2.2,'#2f4f78','#29456a','#223a59',1.9);return true;
  case 'cv-rebar':{                                                                 // 철근 거치대: 철제 받침 + 길게 누운 철근 다발
   for(const v of [2,dd/2,dd-2])d.box(x,y+v-.4,w,.8,4.2,STEEL,STEEL_LIGHT,STEEL);
   for(let z=1.2;z<=4.6;z+=1.1)for(let u=.6;u<w-.4;u+=.9)d.line([{x:x+u,y:y+.6,z},{x:x+u,y:y+dd-.6,z}],'#8a5a3c',1.1);
   return true;
  }
  case 'cv-form':{                                                                  // 거푸집 + 안에 배근된 철근
   d.box(x,y,w,dd,.4,'#a8a59b','#97948a','#86837a');
   d.box(x,y,w,.8,3,WOOD,WOOD_DARK,'#9c7446',.4);d.box(x,y+dd-.8,w,.8,3,WOOD,WOOD_DARK,'#9c7446',.4);
   d.box(x,y,.8,dd,3,WOOD,WOOD_DARK,'#9c7446',.4);d.box(x+w-.8,y,.8,dd,3,WOOD,WOOD_DARK,'#9c7446',.4);
   for(let u=2;u<w-1;u+=2)d.line([{x:x+u,y:y+1.2,z:2.2},{x:x+u,y:y+dd-1.2,z:2.2}],'#7a4c32',.9);
   for(let v=2;v<dd-1;v+=2)d.line([{x:x+1.2,y:y+v,z:2.4},{x:x+w-1.2,y:y+v,z:2.4}],'#7a4c32',.9);
   return true;
  }
  case 'cv-mixer':                                                                  // 소형 콘크리트 믹서
   legs(d,x+1,y+1,w-2,dd-2,2.2,'#3d4247');d.box(x+.6,y+.6,w-1.2,dd-1.2,.5,'#e0a43a','#c98f2c','#b07d24',2.2);
   d.ellipse(x+w/2,y+dd/2,2.8,1.6,'#d89a35',5.2,'#9a6d1f');d.ellipse(x+w/2,y+dd/2,1.6,.9,'#3b2f24',5.6);return true;
  case 'cv-soilbin':                                                                // 흙 상자(실습용 토사)
   d.box(x,y,w,dd,2.6,'#8b7a63','#7a6a55','#6c5d4a');d.rect(x+.7,y+.7,w-1.4,dd-1.4,'#9a7650',2.62);
   for(let i=0;i<5;i++)d.ellipse(x+3+i*4.4,y+3+(i%2)*5,1.6,.8,'#ad8a60',2.66);return true;
  case 'cv-paving':                                                                 // 포장 블록 팔레트
   d.box(x,y,w,dd,.8,'#b29370','#9a7d5d','#8a6f52');
   for(let k=0;k<3;k++){const z=.8+k*1.2;d.box(x+.5,y+.5,w-1,dd-1,1.1,'#b8876a','#a8775b','#986b51',z);
    for(let u=x+2.2;u<x+w-.6;u+=2.2)d.line([{x:u,y:y+dd-.5,z},{x:u,y:y+dd-.5,z:z+1.1}],'#7d5640aa',.5);}
   return true;
  case 'cv-compactor':                                                              // 평판 다짐기
   d.box(x,y+1,w,dd-2,.8,'#5b5f63','#4b4f53','#414548');d.box(x+1,y+1.6,w-2,dd-3.2,2.2,'#e6b032','#cf9c28','#b88a22',.8);
   d.line([{x:x+w/2,y:y+dd/2,z:3},{x:x+w+1.6,y:y+dd/2,z:6.4}],'#2c3135',1.4);d.line([{x:x+w+1.6,y:y+dd/2-1.4,z:6.4},{x:x+w+1.6,y:y+dd/2+1.4,z:6.4}],'#2c3135',1.6);return true;
  case 'cv-modeltable':{                                                            // 작업 탁자 + 교량 · 건물 모형
   legs(d,x,y,w,dd,3.4,WOOD_DARK);d.box(x,y,w,dd,.45,WOOD,WOOD_DARK,'#9c7446',3.4);
   const z=3.85,mx=x+2,my=y+dd/2;
   d.box(mx,my-1,w*.45,2,.4,'#d9d4c6','#c2bdb0','#b2ad9f',z+1.6);                   // 교량 상판
   for(const u of [0,w*.45-.6])d.box(mx+u,my-.5,.6,1,1.6,'#d9d4c6','#c2bdb0','#b2ad9f',z);
   d.line([{x:mx,y:my,z:z+2},{x:mx+w*.225,y:my,z:z+4},{x:mx+w*.45,y:my,z:z+2}],'#c8473a',1.1);
   d.box(x+w-5,y+1.4,3.4,3.4,3,'#f1efe8','#dcd9cf','#c9c6bc',z);                    // 건물 모형
   return true;
  }
  case 'cv-tripod':{                                                                // 삼각대 위 측량기(토털스테이션)
   const cx=x+w/2,cy=y+dd/2;
   for(const [ax,ay] of [[-1.8,1.2],[1.8,1.2],[0,-1.8]])d.line([{x:cx+ax,y:cy+ay,z:0},{x:cx,y:cy,z:5.6}],'#d2a63c',1.2);
   d.box(cx-.9,cy-.7,1.8,1.4,1.6,'#e8e6dc','#cfcdc3','#bdbbb1',5.6);d.box(cx-.4,cy-.8,.8,.4,.8,'#30353a','#23272b','#1b1e21',6.6);
   d.ellipse(cx,cy,2.2,1.2,'#00000018',.02);return true;
  }
  case 'cv-drafting':{                                                              // 제도대(기울어진 판) + 의자
   legs(d,x,y,w,dd-2,3.2);
   d.poly([{x,y,z:4.6},{x:x+w,y,z:4.6},{x:x+w,y:y+dd-2,z:3.2},{x,y:y+dd-2,z:3.2}],'#f1efe6','#9aa29a',.8);
   d.line([{x:x+.6,y:y+dd-2.4,z:3.45},{x:x+w-.6,y:y+dd-2.4,z:3.45}],'#7a8a96',1);   // 평행자
   d.rect(x+2,y+1,w*.4,2.4,'#dfe7ee',4.4);
   d.box(x+w/2-1.2,y+dd-1.2,2.4,1.2,.3,'#2f4f78','#29456a','#223a59',2.2);return true;
  }
  case 'cv-treadmill':                                                              // 러닝머신
   d.box(x,y,w,dd,1,'#2c3034','#24282b','#1d2023');d.rect(x+.8,y+1,w-1.6,dd-3,'#3b4146',1.02);
   for(const u of [.4,w-.9])d.line([{x:x+u,y:y+dd-1.4,z:1},{x:x+u,y:y+dd-.8,z:6.2}],'#9aa1a7',1.1);
   d.box(x,y+dd-1.6,w,1,.6,'#3a3f45','#30353a','#262a2e',6);d.rect(x+1.4,y+dd-1.5,w-2.8,.7,'#6fb7d6',6.62);return true;
  case 'cv-weightbench':                                                            // 벤치프레스
   legs(d,x+1.4,y+1,w-2.8,dd-2,2,'#30353a');d.box(x+1.2,y+1,w-2.4,dd-3,.6,'#2b2e33','#23262a','#1c1e21',2);
   for(const u of [0,w-.6])d.line([{x:x+u,y:y+dd-1.6,z:0},{x:x+u,y:y+dd-1.6,z:6}],'#9aa1a7',1.2);
   d.line([{x:x-1.6,y:y+dd-1.6,z:5.6},{x:x+w+1.6,y:y+dd-1.6,z:5.6}],'#c9cdd0',1.3);
   for(const u of [-1.2,w+1.2])d.ellipse(x+u,y+dd-1.6,.6,1.6,'#1b1d20',5.6);return true;
  case 'cv-maptable':                                                               // 지도 탁자(공간정보 · 큰 도면)
   legs(d,x,y,w,dd,3.4);d.box(x,y,w,dd,.4,'#e8e6dc','#cfcdc3','#bdbbb1',3.4);
   d.rect(x+1.2,y+1.2,w-2.4,dd-2.4,'#cfe3c8',3.82);
   for(let u=x+3;u<x+w-2;u+=3.4)d.line([{x:u,y:y+1.4,z:3.84},{x:u+1.2,y:y+dd-1.4,z:3.84}],'#7da2b8',.7);
   d.line([{x:x+2,y:y+dd*.6,z:3.86},{x:x+w-2,y:y+dd*.35,z:3.86}],'#c46a3c',1);return true;
 }
 return false;
}
