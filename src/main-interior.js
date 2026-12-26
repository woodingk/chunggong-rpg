// 본관 층 정의.
// side: east=복도 동쪽(운동장 쪽) 방 / west=복도 서쪽 방 / north=복도 끝에서 정면으로 보이는 방.
// 서쪽 방은 건물 안쪽(x 0~24)에 들어앉고, 복도 벽면(=창문 라인) WX 에 문만 낸다. 외관은 반듯한 직육면체를 유지한다.
export const WX=24;
// o.doorY: 문 가운데를 직접 정한다(기본은 방 길이의 65% 지점). o.doors: 문이 여러 개인 방 — [{y:가운데, h:반폭}, …].
// 첫 문이 대표 문(doorY · doorHalf)이고 명패는 그 문 옆에 붙는다(Revision 86).
const east=(id,name,y,d,kind='office',o={})=>{
 const doors=o.doors||null,doorY=doors?doors[0].y:o.doorY??y+d*.65;
 return {id,name,side:'east',x:46,y,w:62,d,kind,doorY,...(doors?{doors,doorHalf:doors[0].h}:{}),inner:{x:50,y:doorY}};
};
// hidden=true 인 방은 복도에서 문과 명패만 보이고 내부를 그리지 않는다(교직원 화장실).
const west=(id,name,y,d,kind='office',hidden=false)=>({id,name,side:'west',x:0,y,w:WX,d,kind,hidden,doorY:y+d*.5,inner:{x:20,y:y+d*.5}});
const north=(id,name,y,d,kind,doorX=34)=>({id,name,side:'north',x:0,y,w:112,d,kind,doorX,doorY:y+d,inner:{x:doorX,y:y+d-6}});
// ── 본관 2층(Revision 84) · 본관 2층 비상대피 안내도 기준 ─────────────────────────
// 안내도 윗줄 = 게임 동쪽(운동장 쪽, x 46~108), 아랫줄 = 서쪽(창문 벽 x 14 바깥 x 0~14),
// 안내도 왼쪽 = y 작은 쪽(동편), 오른쪽 = y 큰 쪽(정문). 축척은 본교무실 97px = 62칸(1px ≈ 0.64칸).
// 본교무실 · 중앙 계단(앵커)의 모양과 서로의 위치는 그대로 두고, 왼쪽 구역이 들어갈 자리를 만들려고
// 2층 전체 좌표를 y 로 MAIN2_SHIFT 만큼 옮겼다(예전 y 85 본교무실 → 253).
export const MAIN2_SHIFT=168;
// 저장 파일 봉투에 붙는 본관 배치 번호. 이 번호가 없는 예전 저장 파일은 불러올 때 2층 위치를 옮긴다(save.js).
export const MAIN_LAYOUT=106;   // 85: 2층 여자휴게실 맞은편 계단 · 91: 본관 3층 안내도 배치(예전 3층 위치는 불러올 때 중앙 계단 앞으로) · 96: 장성관 안내도 실내 · 97: 자동화기계과 1 · 2층 안내도 실내 · 102: 토목시스템과 1 · 2층 안내도 실내(예전 토목과 안 위치는 들어온 출입구 안쪽으로) · 103: 자동화기계과 로비 · 카페 집기와 동쪽 후면 출입구(예전 자동화기계과 안 위치는 들어온 출입구 안쪽으로) · 104: 자동화기계과 카페 재배치 · 후면 출입구 북쪽 벽 · 테라스 · 105: 자동화기계과 카페 전면 재배치 · 계단실 · 106: 계단실 철문 · 계단 방향
// Revision 85(사용자 확인): 중앙 계단은 여자휴게실 바로 맞은편이다. 콘텐츠실 · 드림스튜디오 · 건디과 1-1 을 넓히고(토목과 두 반은 그대로)
// 중앙 계단 묶음(화장실 · 자료보관실 · 중앙 계단 · 3층 계단 · 화장실)과 정문 쪽 끝을 y 로 by 만큼 밀었다.
// 본교무실과 그 왼쪽(동편 쪽) 방 · 계단 · 엘리베이터의 좌표는 Revision 84 그대로다.
// east/west: Revision 84 좌표에서 이 값 이상이면 by 만큼 밀린 구역(동쪽 방 줄 / 복도 · 서쪽 줄) — 예전 저장 파일 위치 옮기기(save.js)에 쓴다.
export const MAIN2_R85={by:56,east:343,west:262};
const C2=96+MAIN2_SHIFT+MAIN2_R85.by;   // 중앙 계단 시작 y(320) — 여자휴게실(315~343) 가운데와 맞춘다
// fit=true: 안내도 비율로 좁아진 방. 명패는 문 위에, 집기는 방 깊이에 맞춘 최소 구성(roomContents)을 쓴다.
const east2=(id,name,y0,y1,kind='office',f=.5)=>{const d=y1-y0,doorY=Math.min(Math.max(y0+d*f,y0+7.5),y1-7.5);return {id,name,side:'east',x:46,y:y0,w:62,d,kind,doorY,inner:{x:50,y:doorY},fit:true};};
const west2=(id,name,y0,y1,kind)=>{const d=y1-y0,doorY=y0+d/2;return {id,name,side:'west',x:0,y:y0,w:14,d,kind,doorY,inner:{x:10,y:doorY},fit:true};};
// 안내도 윗줄의 동편 계단실: 문 없이 복도로 열려 있고, 계단 몸체는 안쪽(동쪽 벽)에 붙는다.
// 들어갈 수 없는 방: 문 · 명패만 보이고 문 앞은 막혀 있으며 집기를 두지 않는다. inner 는 문 앞 복도.
const closedRoom=r=>({...r,closed:true,inner:{x:40,y:r.doorY}});
// 빈 방(Revision 87): 벽 · 문 · 명패만 두고 집기를 모두 뺀다. 사용자가 실제 배치를 나중에 직접 정한다.
const bare=r=>({...r,empty:true});
const stairwell=(id,name,y0,y1)=>({id,name,side:'east',x:46,y:y0,w:62,d:y1-y0,kind:'stairwell',open:true,doorY:(y0+y1)/2,inner:{x:60,y:(y0+y1)/2},fit:true});
export const MAIN_FLOORS={
 // openings = 계단실 입구(그래픽). 계단 몸체와 정확히 같은 구간이라 벽 그림과 충돌이 어긋나지 않는다.
 main:{level:1,name:'본관 1층',w:112,d:700,wx:WX,openings:[[636,652],[368,384]],rooms:[
  west('parcel-room','택배 보관실',654,36,'parcel'),
  // Revision 86(사용자 표시 그림 기준): 문서실 · 평가실을 줄이고 학생부를 옮기고 회의실을 늘렸다.
  closedRoom(east('documents','문서실',600,23,'archive',{doorY:588+42*.65})), // 문은 예전 자리 그대로 · Revision 87 부터 들어갈 수 없는 방
  bare(east('student-affairs','학생부',548,50,'office',{doorY:534+50*.65})),  // 문은 예전 자리 그대로(사용자 요청)
  closedRoom(east('evaluation','평가실',518,28,'archive',{doorY:532})),       // 문은 방 한가운데 · 들어갈 수 없는 방
  bare(east('meeting','회의실',430,86,'meeting',{doors:[{y:441,h:8},{y:488,h:5}]})), // 큰 문(복도 북쪽 끝) · 작은 문
  west('staff-wc-women','교직원 여자화장실',436,26,'toilet',true),
  bare(east('administration','행정실',312,48)),
  west('staff-wc-men','교직원 남자화장실',312,24,'toilet',true),
  west('print','인쇄실',340,24,'print'),
  bare(east('principal','교장실',264,44)),
  bare(east('information','교육정보부',216,44)),
  east('neulpureun-2','늘푸른2반',166,46,'classroom'),
  east('neulpureun-1','늘푸른1반',58,46,'classroom'),
  west('student-wc','화장실',62,28,'toilet'),
  north('library','도서관',4,44,'library')
 ],lobbies:[
  {id:'front',name:'정문 현관',y:634,d:62},
  {id:'central',name:'중앙현관',y:364,d:62,west:[390,406],east:[386,416]},
  {id:'east',name:'동편현관',y:108,d:54,west:[126,142],east:[126,142]}
 ]},
 // 안내도 순서(왼쪽 → 오른쪽 = y 작은 쪽 → 큰 쪽). 문 위치 f 는 안내도 문틈의 상대 위치.
 // 1학년 교실(조회 담임)은 사용자 지정에 따라 '전기과 1-2'(id classroom-1 유지).
 // openings = 창문 벽(x 14)에서 그림만 비우는 구간: 엘리베이터 · 중앙 · 3층 · 정문 계단실.
 'main-2':{level:2,name:'본관 2층',w:112,d:512,wx:14,complete:true,openings:[[150,170],[C2,C2+18],[C2+26,C2+44],[449,467],[475,493]],rooms:[
  east2('jagi-1-2','자기과 1-2',4,39,'classroom',.48),
  east2('jagi-1-1','자기과 1-1',39,72,'classroom',.48),
  east2('classroom-1','전기과 1-2',72,104.5,'classroom',.5),
  east2('jeongi-1-1','전기과 1-1',104.5,131.5,'classroom',.49),
  stairwell('east-stairwell','동편 계단',131.5,163),
  bare(east2('multimedia','멀티미디어실',163,194,'media',.53)),
  bare(east2('broadcast','방송실',194,230,'office',.51)),
  east2('health','보건실',230,253,'health',.53),
  bare(east('faculty','본교무실',85+MAIN2_SHIFT,62)),            // 앵커: 예전 east('faculty','본교무실',85,62) 그대로(문 위치 · 집기 · 명패 동일)
  // 여자휴게실: 중앙 계단 바로 맞은편. 들어갈 수 없는 방(closed) — 문은 닫혀 있고 내부는 덮개로 가린다(Revision 85).
  closedRoom(east2('girls-lounge','여자휴게실',315,343,'lounge',.64)),
  // 콘텐츠실 ~ 건디과 1-1 은 안내도 비율(25 : 29.5 : 30.5)로 넓혔다(Revision 85). 토목과 두 반의 폭은 그대로.
  bare(east2('contents','콘텐츠실',343,375.5,'office',.48)),
  bare(east2('dream-studio','드림스튜디오',375.5,413.5,'office',.44)),
  east2('geondi-1-1','건디과 1-1',413.5,453,'classroom',.31),
  east2('tomok-2-1','토목과 1-2',453,480.5,'classroom',.51),   // Revision 91: 3층 안내도에 토목과 2-1 이 있어 사용자 지시로 이름을 1-2 로(id 그대로)
  east2('tomok-1-1','토목과 1-1',480.5,507.5,'classroom',.49),
  bare(west2('wc-north-a','화장실',86,102,'toilet')),
  bare(west2('wc-north-b','화장실',111.5,127.5,'toilet')),
  bare(west2('wc-central-a','화장실',C2-40.5,C2-24.5,'toilet')),
  bare(west2('archive-room','자료보관실',C2-22,C2-2,'archive')),
  bare(west2('wc-central-b','화장실',C2+46,C2+62,'toilet'))
 ],lobbies:[]},
 // ── 본관 3층(Revision 91) · 본관 3층 비상대피 안내도 기준 ─────────────────────────
 // 2층과 같은 틀(창문 벽 x 14 · 복도 · 동쪽 방 줄)과 같은 계단 자리. 안내도 윗줄 15칸이 2층 윗줄 15칸과 짝을 이룬다.
 //  · 동편 계단(윗줄 다섯째 칸)과 엘리베이터 · 북쪽 화장실 두 칸은 2층과 똑같은 자리(위아래로 겹침).
 //  · 1학년 교실 줄 위의 2학년 네 반(자기과 2-2 ~ 전기과 2-1)은 2층 교실 칸막이와 같은 선(안내도 비율과 2칸 안쪽 차이).
 //  · 동편 계단 뒤 열 칸(토목과 2-2 ~ 자기과 3-1)은 안내도 비율(1px ≈ 0.754칸)대로 163 ~ 507.5 에 나눴다.
 //  · 아랫줄 가운데: 화장실 · 정보과 · 계단 · 화장실. 계단은 2층 '3층 계단' 바로 위, 오른쪽 화장실은 2층 화장실 바로 위.
 //  · 아랫줄 오른쪽 계단 = 정문 계단(2층 정문 계단 옆에 3층으로 오르는 단을 더했다).
 // 표기는 2층과 같은 규칙(사용자 확인): 시전과 → 전기과, 토시과 → 토목과. 휴게실(남)은 닫힌 방, 교실만 책상, 나머지는 빈 방.
 'main-3':{level:3,name:'본관 3층',w:112,d:512,wx:14,complete:true,openings:[[150,170],[346,364],[466,484]],rooms:[
  east2('jagi-2-2','자기과 2-2',4,39,'classroom',.56),
  east2('jagi-2-1','자기과 2-1',39,72,'classroom',.48),
  east2('jeongi-2-2','전기과 2-2',72,104.5,'classroom',.53),
  east2('jeongi-2-1','전기과 2-1',104.5,131.5,'classroom',.56),
  stairwell('east-stairwell-3','동편 계단',131.5,163),
  east2('tomok-2-2','토목과 2-2',163,196,'classroom',.45),
  east2('tomok-3f-2-1','토목과 2-1',196,236,'classroom',.49),
  bare(east2('grade-office','학년부',236,262.5,'office',.46)),
  east2('geondi-2-1','건디과 2-1',262.5,300,'classroom',.53),
  east2('geondi-3-1','건디과 3-1',300,336.5,'classroom',.39),
  closedRoom(east2('boys-lounge','휴게실(남)',336.5,369.5,'lounge',.6)),
  east2('jeongi-3-2','전기과 3-2',369.5,404.5,'classroom',.52),
  east2('jeongi-3-1','전기과 3-1',404.5,438,'classroom',.48),
  east2('jagi-3-2','자기과 3-2',438,473.5,'classroom',.5),
  east2('jagi-3-1','자기과 3-1',473.5,507.5,'classroom',.48),
  bare(west2('wc3-north-a','화장실',86,102,'toilet')),
  bare(west2('wc3-north-b','화장실',111.5,127.5,'toilet')),
  bare(west2('wc3-central-a','화장실',308,324,'toilet')),
  bare(west2('info','정보과',326,344,'office')),
  bare(west2('wc3-central-b','화장실',366,382,'toilet'))
 ],lobbies:[]}
};
export function mainFloor(scene){return MAIN_FLOORS[scene]||null;}
export function mainBounds(scene){const f=mainFloor(scene);return f?{w:f.w,d:f.d}:null;}
export function mainSpawn(doorId){
 if(doorId==='main:right')return {x:88,y:392};          // 중앙현관 우측(운동장) 입구
 if(doorId==='main:right-east')return {x:78,y:138};     // 동편현관 우측(운동장) 입구
 if(doorId==='main:left')return {x:34,y:134};           // 동편현관 좌측 입구
 if(doorId==='main:left-central')return {x:34,y:398};   // 중앙현관 좌측 입구
 return {x:82,y:678};                                   // 정문(Revision 87: 남쪽 벽 x 72~93 로 옮긴 입구 앞)
}
export function transitionInterior(state,targetScene,spawn){if(!mainFloor(targetScene))return false;state.scene=targetScene;Object.assign(state.player,spawn);state.player.path=[];return true;}
// dir = 올라가는 방향. 계단은 모두 벽에 붙여 두었다.
// 계단 몸체는 벽과 똑같이 막혀 있고(solid) 상호작용은 하지 않는다. F 안내는 아래 stairPad 가 맡는다.
function stair(id,x,y,w,d,dir,targetScene,spawn,name,closet=false,mouth=null){return {id,x,y,w,d,dir,closet,mouth,type:'stairs',targetScene,spawn,name,solid:true,interactive:false};}
// 계단 바로 앞 복도에 놓이는 상호작용 판. 충돌은 없고(solid:false) 그리지도 않는다.
// nearest() 는 후보를 (x+w/2, y+d+2) 로 옮겨 보므로, 그 점이 계단 입구 정면에 오도록 크기를 잡는다.
function stairPad(s){
 const mouth=s.mouth||'+x';
 const cx=mouth==='+x'?s.x+s.w+4:mouth==='-x'?s.x-4:s.x+s.w/2;
 const cy=mouth==='+y'?s.y+s.d+4:mouth==='-y'?s.y-4:s.y+s.d/2;
 return {id:s.id+'-pad',type:'stairs',pad:true,solid:false,name:s.name,
  targetScene:s.targetScene,spawn:s.spawn,x:cx-4,y:cy-6,w:8,d:4};
}
// 계단 한 벌 = 막힌 몸체 + 그 앞의 상호작용 판.
function stairSet(...defs){const out=[];for(const s of defs)out.push(s,stairPad(s));return out;}
function exit(id,x,y,doorId,name,w=10){return {id,x,y,w,d:3,type:'exit',doorId,name,...(w!==10?{wide:true}:{})};}
function roomContents(r){
 if(r.hidden||r.closed||r.empty)return [];   // empty: 집기를 뺀 방(Revision 87)   // 교직원 화장실 · 2층 여자휴게실: 복도에서 문과 명패만 보인다
 const result=[],push=(id,type,x,y,w,d)=>result.push({id:r.id+'-'+id,name:r.name,x,y,w,d,type,solid:true,interactive:false});
 const x0=r.x+(r.side==='west'?2:r.side==='north'?10:12);
 if(r.fit){fitContents(r,push,result);return result;}
 if(r.kind==='classroom'){for(let i=0;i<6;i++)push('desk'+i,'desk',x0+(i%2)*27,r.y+13+Math.floor(i/2)*Math.min(20,(r.d-17)/3),10,6);}
 else if(r.kind==='library'){for(let i=0;i<6;i++)push('shelf'+i,'shelf',x0+i*16,r.y+6,11,7);push('table','desk',x0+30,r.y+22,26,10);}
 else if(r.kind==='archive'){for(let i=0;i<3;i++)push('shelf'+i,'shelf',x0+1+i*17,r.y+5,10,7);}
 else if(r.kind==='health'){result.push({id:'nurse',name:'보건실에서 쉬기',x:76,y:38,w:22,d:10,type:'nurse',solid:true});}
 else if(r.kind==='meeting')push('table','desk',x0+8,r.y+10,25,18);
 else if(r.kind==='toilet'){for(let i=0;i<3;i++)push('stall'+i,'stall',r.x+2,r.y+3+i*6,9,5);push('basin','basin',r.x+12,r.y+4,7,4);}
 else if(r.kind==='print')push('copier','copier',r.x+3,r.y+4,11,9);
 else if(r.kind==='parcel'){
  result.push({id:'parcels',type:'parcel',name:'택배 보관함',x:r.x+2.5,y:r.y+4,w:18,d:7,solid:true,interactive:false});
  push('rack','shelf',r.x+3,r.y+22,11,7);
 }
 else {push('desk','desk',x0+8,r.y+8,23,9);push('cabinet','shelf',x0+34,r.y+5,9,9);}
 return result;
}
// 2층(Revision 84) 좁은 방의 최소 집기 — 방 용도만 알아볼 수 있게 한두 개씩. 문(x 46 / x 14) 앞 통로는 비워 둔다.
function fitContents(r,push,result){
 if(r.side==='west'){                                                      // 창문 벽 바깥 x 0~14 의 작은 방
  if(r.kind==='toilet')for(let i=0;i<2;i++)push('stall'+i,'stall',1.5,r.y+2.5+i*6,5.5,5);
  else if(r.kind==='archive')for(let i=0;i<2;i++)push('shelf'+i,'shelf',1.5,r.y+2.5+i*8.5,6,7);
  return;
 }
 if(r.kind==='stairwell')return;                                           // 계단 몸체는 createObjects 가 따로 놓는다
 if(r.kind==='classroom'){                                                 // 칠판(그림) 앞에 3열 책상 1~2줄
  // 두 줄 교실은 칠판 앞(교탁 자리)을 넓게 비운다 — 담임 선생님이 칸막이 벽에 가려지지 않는 거리(Revision 84).
  const rows=r.d>=31?2:1,y0=rows===2?r.y+15:r.y+Math.min(11,r.d-10);
  for(let j=0;j<rows;j++)for(let c=0;c<3;c++)push('desk'+(j*3+c),'desk',60+c*16,y0+j*8,10,5);
 }
 else if(r.kind==='health')result.push({id:'nurse',name:'보건실에서 쉬기',x:76,y:r.y+3,w:22,d:10,type:'nurse',solid:true});
 else if(r.kind==='lounge')push('bench','bench',68,r.y+r.d/2-3,24,6);
 else if(r.kind==='media')push('desk','desk',62,r.y+Math.round(r.d/2)-4,30,6);
 else if(r.d<24)push('desk','desk',66,r.y+4,20,5);                         // 콘텐츠실 · 드림스튜디오
 else {push('desk','desk',66,r.y+8,23,9);push('cabinet','shelf',92,r.y+5,9,9);}
}
function roomWalls(r){
 const out=[],wall=(id,x,y,w,d,hidden=false)=>out.push({id:r.id+'-'+id,type:'wall',x,y,w,d,hidden,solid:true,interactive:false});
 if(r.side==='north'){
  wall('front-a',r.x,r.y+r.d-1.5,r.doorX-6-r.x,1.5);
  wall('front-b',r.doorX+6,r.y+r.d-1.5,r.x+r.w-r.doorX-6,1.5);
  wall('back',r.x,r.y,r.w,1.5);
  return out;
 }
 const face=r.side==='west'?r.x+r.w-1.5:r.x;
 if(r.doors){                                                              // 문이 여러 개인 방: 문 사이마다 벽 토막
  let y=r.y;const ids='abcdefgh';
  r.doors.forEach((g,i)=>{wall('wall-'+ids[i],face,y,1.5,Math.max(1,g.y-g.h-y));y=g.y+g.h;});
  wall('wall-'+ids[r.doors.length],face,y,1.5,Math.max(1,r.y+r.d-y));
 }
 else if(!r.open){                                                              // 계단실(open)은 복도 쪽 벽 없이 열려 있다
  wall('wall-a',face,r.y,1.5,Math.max(1,r.doorY-6-r.y));
  wall('wall-b',face,r.doorY+6,1.5,Math.max(1,r.y+r.d-r.doorY-6));
  if(r.closed)wall('door-shut',face,r.doorY-6,1.5,12,true);   // 닫힌 문: 그림은 문짝 그대로, 몸은 지나가지 못한다
 }
 wall('partition',r.x,r.y,r.w,1.5,r.hidden);   // 내부를 안 그리는 방은 칸막이도 감춘다(충돌은 유지)
 wall('end',r.x,r.y+r.d,r.w,1.5,r.hidden);
 return out;
}
// 복도 서쪽 벽: 서쪽 방의 문과 현관 입구만 뚫려 있고 나머지는 창문이 있는 막힌 벽이다.
export function westOpenings(f){
 const open=[];
 for(const r of f.rooms)if(r.side==='west')open.push([r.doorY-6,r.doorY+6]);
 for(const h of f.lobbies)if(h.west)open.push([h.west[0],h.west[1]]);
 for(const o of f.openings||[])open.push([o[0],o[1]]);   // 벽 안으로 들어간 계단실 입구
 return open.sort((a,b)=>a[0]-b[0]);
}
function runsBetween(openings,d){
 const runs=[];let y=0;
 for(const [a,b] of openings){if(a>y)runs.push([y,a]);y=Math.max(y,b);}
 if(y<d)runs.push([y,d]);
 return runs;
}
export function westWallRuns(f){return f.wx?runsBetween(westOpenings(f),f.d):[[0,f.d]];}
// 충돌용 서쪽 벽. 실제로 걸어서 지나갈 수 있는 곳은 서쪽 방의 문뿐이다.
// 현관 유리문과 계단실 입구는 그림만 열려 있고 몸은 지나가지 못한다(벽 안쪽으로 새는 길을 막는다).
export function westWallCollisionRuns(f){
 if(!f.wx)return [];
 const open=f.rooms.filter(r=>r.side==='west').map(r=>[r.doorY-6,r.doorY+6]).sort((a,b)=>a[0]-b[0]);
 return runsBetween(open,f.d);
}
function createObjects(scene,f){
 const objects=[];
 for(const r of f.rooms){objects.push(...roomWalls(r));objects.push(...roomContents(r));}
 if(f.wx)for(const [a,b] of westWallCollisionRuns(f))objects.push({id:`west-wall-${a}`,type:'wall',x:f.wx-1.5,y:a,w:1.5,d:b-a,solid:true,interactive:false});
 if(scene==='main')objects.push(
  ...stairSet(
   // 1) 정문 계단은 택배 보관실 바로 오른쪽, 서쪽 벽에 붙는다.
   // 2층 도착 지점은 Revision 84 의 2층 좌표(MAIN2_SHIFT · 안내도 계단 자리)를 따른다.
   stair('front-up',WX-14,636,14,16,'-x','main-2',{x:26,y:484},'2층으로 · 정문 계단',false,'+x'),
   // 2) 중앙 계단은 중앙현관 좌측 입구와 인쇄실 사이, 서쪽 벽에 붙는다. 아래에는 창고.
   stair('central-up',WX-14,368,14,16,'-x','main-2',{x:26,y:C2+10},'2층으로 · 중앙 계단',true,'+x'),
   // 3) 동편 계단은 우측 입구를 바라볼 때 왼쪽(-y 쪽), 동쪽 벽에 붙는다.
   stair('east-up',94,109,14,16,'+x','main-2',{x:86,y:147},'2층으로 · 동편 계단',false,'-x')),
  exit('exit',72,690,'main:front','정문으로 나가기',21),   // Revision 87: 사용자 표시대로 남쪽 벽 x 72~93(폭 21)
  exit('exit-right',97,392,'main:right','중앙현관 우측 입구로 나가기'),
  exit('exit-central-left',26,394,'main:left-central','중앙현관 좌측 입구로 나가기'),
  exit('exit-east',26,130,'main:left','동편현관 좌측 입구로 나가기'),
  exit('exit-east-right',97,134,'main:right-east','동편현관 우측 입구로 나가기')
 );
 if(scene==='main-2')objects.push(...stairSet(
  // 안내도 오른쪽 끝 아랫줄 계단 = 정문 계단(토목과 1-1 맞은편).
  stair('front-down',0,475,14,18,'+x','main',{x:56,y:668},'1층으로 · 정문 계단',false,'+x'),
  // 앵커: 중앙 계단과 그 옆 3층 계단(모양 · 방향 · 둘 사이 간격 그대로). Revision 85 부터 여자휴게실 맞은편.
  stair('central-down',0,C2,14,18,'+x','main',{x:56,y:390},'1층으로 · 중앙 계단',false,'+x'),
  stair('third-up',0,C2+26,14,18,'-x','main-3',{x:26,y:355},'3층으로 올라가기',false,'+x'),   // Revision 91: 3층 중앙 계단 앞으로 도착
  // Revision 91: 3층 안내도의 정문 계단 · 동편 계단도 2층과 잇는다(사용자 확인). 정문 계단 옆 · 동편 계단실 안쪽에 오르는 단.
  stair('front-up',0,449,14,18,'-x','main-3',{x:26,y:475},'3층으로 · 정문 계단',false,'+x'),
  // 안내도 윗줄 계단(전기과 1-1 과 멀티미디어실 사이) = 동편 계단. 1층 동편 계단처럼 운동장 쪽 벽에 붙고 복도(-x)로 열린다.
  // Revision 91: 동편 계단실에 내려가는 단 · 올라가는 단을 나란히(운동장 쪽 벽에 붙여) 둔다. 1층에서 오면 두 단 사이(86,147)에 선다.
  stair('east-down',94,132.5,14,15,'-x','main',{x:66,y:140},'1층으로 · 동편 계단',false,'-x'),
  stair('east-up',94,148,14,15,'+x','main-3',{x:86,y:140},'3층으로 · 동편 계단',false,'-x')
 ),{id:'elevator',type:'elevator',name:'엘리베이터',x:0,y:150,w:14,d:20,solid:true,interactive:false},
  // 운동장 쪽 바깥벽(충돌만, Revision 85). 방 칸막이가 x 108 에서 끝나 그 바깥 x 108~112 띠로 옆 방(닫힌 여자휴게실 포함)에 새어 들어가던 길을 막는다.
  {id:'east-wall-2f',type:'wall',x:108,y:0,w:4,d:MAIN_FLOORS['main-2'].d,hidden:true,solid:true,interactive:false});   // 안내도 아랫줄 엘리베이터(타지 않음)
 if(scene==='main-3')objects.push(...stairSet(
  stair('second-down',0,346,14,18,'+x','main-2',{x:26,y:C2+36},'2층으로 · 중앙 계단',false,'+x'),   // 2층 '3층 계단' 바로 위
  stair('front-down',0,466,14,18,'+x','main-2',{x:26,y:458},'2층으로 · 정문 계단',false,'+x'),
  stair('east-down',94,132.5,14,15,'-x','main-2',{x:86,y:155.5},'2층으로 · 동편 계단',false,'-x')   // 2층 동편 계단 내려가는 단 바로 위
 ),{id:'elevator',type:'elevator',name:'엘리베이터',x:0,y:150,w:14,d:20,solid:true,interactive:false},
  {id:'east-wall-3f',type:'wall',x:108,y:0,w:4,d:MAIN_FLOORS['main-3'].d,hidden:true,solid:true,interactive:false});
 return objects;
}
const OBJECTS=Object.fromEntries(Object.entries(MAIN_FLOORS).map(([id,f])=>[id,createObjects(id,f)]));
export function mainFurniture(scene){return OBJECTS[scene]||[];}
