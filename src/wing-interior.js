// ── 건축디자인과 · 전기전자과 1층 실내(Revision 91) ─────────────────────────────
// 사용자가 준 각 건물 '1층 비상대피안내도'를 기준으로 방 · 복도 · 문 · 출입구 · 계단을 배치한다.
// 본관(main-interior.js)은 '한쪽 복도 + 동쪽 방 줄' 형식이라 이 두 건물(가운데 복도 · 현관 홀 · 안쪽 방)을 담지 못해
// 방을 직사각형으로 적고 벽은 방 모서리에서 문 자리만 비워 만드는 일반 형식을 따로 둔다.
// 이 파일은 데이터와 계산만 담는다(다른 게임 모듈을 불러오지 않는다). 그림은 wing-interior-art.js.
//
// 방향(사용자 확인): 두 안내도 모두 '위 = 서쪽, 아래 = 동쪽, 왼쪽 = 남쪽, 오른쪽 = 북쪽'.
// 게임 실내 좌표는 캠퍼스와 같은 방향(x 큰 쪽 = 동쪽, y 큰 쪽 = 남쪽)이라 안내도의 가로가 y, 세로가 x 가 된다.
//  · 건축디자인과: x = (안내도 세로 px − 130) × 0.42, y = (855 − 안내도 가로 px) × 0.42  (가로 · 세로 같은 비율)
//  · 전기전자과:   x = (안내도 세로 px − 210) × 0.38, y = (770 − 안내도 가로 px) × 0.5   (건물이 아주 길어 길이 쪽을 조금 늘림)
//
// 방 정의: {id,name,x,y,w,d,kind,doors:[{side:'n'|'s'|'e'|'w', at:문 가운데, h:반폭}], open:열린 면, closed, empty}
//  · 문은 방 모서리 선 위의 틈이다. 두 방이 나누는 벽의 문(안쪽 방으로 들어가는 문)은 한쪽 방에만 적으면 된다.
//  · open: 복도로 통째 열린 면(계단실). closed: 들어갈 수 없는 방(문 없음 · 덮개). empty: 집기 없음(이번에는 모든 방).
const room=(id,name,x,y,w,d,kind,doors=[],o={})=>({id,name,x,y,w,d,kind,doors,empty:true,...o});

// 장성관 홀의 코트 · 무대 · 벽가 비품(Revision 96). 사진2 · 3 기준으로 성기게 둔다.
// 코트 6면: 서쪽 줄 x 34~94 · 동쪽 줄 x 106~166, 남북으로 y 18~44 · 47~73 · 76~102(배드민턴 13.4 × 6.1m 비율).
export const GYM_COURTS=[34,106].flatMap(x=>[18,47,76].map(y=>({x,y,w:60,d:26})));
function GYM_PROPS(){
 const out=[];
 // 네트: 코트 가운데 가로질러(남북). 긴 물체는 깊이 정렬이 틀어지지 않게 토막낸다. 지나다닐 수 있다(이동 막지 않음).
 for(const c of GYM_COURTS){const nx=c.x+c.w/2;for(let i=0;i<4;i++)out.push({id:`gym-net-${c.x}-${c.y}-${i}`,type:'gym-net',x:nx-.4,y:c.y-1+i*7,w:.8,d:7,
  post0:i===0,post1:i===3,solid:false,interactive:false});}
 // 무대(동쪽 끝, 높이 4.5). 올라갈 수 없다.
 out.push({id:'gym-stage',type:'gym-stage',x:172,y:30,w:28,d:60,h:4.5,solid:true,interactive:false});
 // 북쪽 벽가(사진2 왼쪽 · 2층 통로 아래): 칠판, 나무 수납장, 탁자와 접이의자, 수레 · 콘, 탁구대 두 대
 out.push({id:'gym-board',type:'gym-board',x:50,y:0,w:16,d:.6,solid:false,interactive:false});
 out.push({id:'gym-cabinet',type:'gym-cabinet',x:68,y:1,w:8,d:4,h:9,solid:true,interactive:false});
 out.push({id:'gym-table-n',type:'gym-table',x:80,y:4,w:10,d:5,solid:true,interactive:false});
 out.push({id:'gym-chair-n1',type:'gym-chair',x:82,y:10,w:2.4,d:2.4,solid:false,interactive:false});
 out.push({id:'gym-chair-n2',type:'gym-chair',x:86.5,y:10,w:2.4,d:2.4,solid:false,interactive:false});
 out.push({id:'gym-cart',type:'gym-cart',x:96,y:3,w:6,d:4,solid:true,interactive:false});
 out.push({id:'gym-cones',type:'gym-cones',x:105,y:5,w:4,d:3,solid:false,interactive:false});
 out.push({id:'gym-pingpong-1',type:'gym-pingpong',x:116,y:3,w:14,d:8,solid:true,interactive:false});
 out.push({id:'gym-pingpong-2',type:'gym-pingpong',x:136,y:3,w:14,d:8,solid:true,interactive:false});
 // 남쪽 벽가(사진3 오른쪽): 탁자 위 아령 · 책자, 벤치, 아령 거치대, 벽을 따라 줄지은 의자
 out.push({id:'gym-table-s',type:'gym-table',x:36,y:108,w:11,d:5,dumbbells:true,solid:true,interactive:false});
 out.push({id:'gym-bench',type:'gym-bench',x:56,y:109,w:10,d:3,solid:true,interactive:false});
 out.push({id:'gym-rack',type:'gym-rack',x:72,y:112,w:9,d:3,solid:true,interactive:false});
 for(let i=0;i<4;i++)out.push({id:`gym-chairs-${i}`,type:'gym-chairs',x:104+i*15,y:113,w:12,d:3,solid:true,interactive:false});
 return out;
}

// ── 자동화기계과 1 · 2층 집기(Revision 97) ─────────────────────────────────────
// 컴퓨터실 책상은 두 자리짜리 토막(4 × 8)으로 나눠 놓는다 — 먼 모서리로 깊이를 정하는 렌더러에서
// 긴 책상 줄이 앞에 앉은 사람을 덮지 않게. 의자는 지나다닐 수 있다(이동을 막지 않음).
const mc=(id,type,x,y,w,d,o={})=>({id,type,x,y,w,d,solid:o.solid??true,interactive:false,...o});
// 학생이 서쪽(칠판 · 교사 책상)을 보고 앉는 컴퓨터실. rows = 책상 줄 x, y0~y1 = 책상이 놓이는 구간.
function computerRoom(id,r,rows,y0,units,o={}){
 const out=[mc(`${id}-board`,'mc-board-w',0,r.y+r.d/2-9,.6,18,{solid:false}),
  mc(`${id}-teacher`,'mc-teacher',4,r.y+r.d/2-6,8,12)];
 for(const x of rows)for(let i=0;i<units;i++){
  const y=y0+i*8;
  out.push(mc(`${id}-desk-${x}-${i}`,'mc-pcdesk',x,y,4,8,{dual:o.dual}));
  for(const sy of [y+1.2,y+5.2])out.push(mc(`${id}-chair-${x}-${i}-${sy}`,'mc-chair',x+4.6,sy,2.4,2.4,{solid:false}));
 }
 return out;
}
function MACHINE1_PROPS(){
 const out=[];
 // 컴퓨터활용실2(y 120~168) · 1(y 168~211.4): 다섯 줄 × 두 자리 토막 4개 · 칠판과 교사 책상은 서쪽 벽
 out.push(...computerRoom('comp2',{y:120,d:48},[20,31,42,53,64],126.5,4));
 out.push(...computerRoom('comp1',{y:168,d:43.4},[20,31,42,53,64],173.5,4));
 // 선반 / 밀링공실습실(y 252.9~380): 서쪽 벽 선반 6대 · 가운데 밀링 4대 · 바이스 작업대 3개 · 북쪽 벽 공구장
 [259,278,297,316,335,354].forEach((y,i)=>out.push(mc(`lathe-${i}`,'mc-lathe',5,y,7,13)));
 [262,286,310,334].forEach((y,i)=>out.push(mc(`mill-${i}`,'mc-mill',28,y,7,8)));
 [268,300,332].forEach((y,i)=>out.push(mc(`bench-${i}`,'mc-bench',47,y,13,7)));
 for(let i=0;i<3;i++)out.push(mc(`tools-${i}`,'mc-tools',30+i*12,254,10,3));
 out.push(mc('lathe-safety','mc-safety',0,365,.6,10,{solid:false}));
 // 중앙현관 로비(사진 · 호텔 로비처럼): 학생들이 만든 카트 전시대, 안내 스탠드, 서쪽 · 북쪽 칸막이의 목재 마감
 // Revision 103 · 사진 1: 들어오면 트인 전시 로비 — 서쪽 벽 가운데 '자동화기계과' 표기와 창 둘(벽 그림), 벽 아래 합판 수납장,
 //   가운데 검은 철제 테이블 · 벤치, 출입 쪽 검은 프레임 · 노란 포인트, 천장 줄조명. 학생 제작 카트는 북동쪽 구석(사용자 결정 · 둘 다).
 out.push(mc('lobby-cart','mc-cart',60,213,16,15));
 for(const [a,b] of [[213,223],[223,235],[235,243]])out.push(mc(`lobby-storage-${a}`,'mc-storage',48.3,a,3.4,b-a));
 out.push(mc('lobby-table','mc-blacktable',57,232,10,6),mc('lobby-bench','mc-blackbench',58,240.5,8,2));
 // 출입 쪽 검은 프레임 · 노란 포인트: 기둥 둘 + 인방 토막(긴 물체는 깊이 정렬이 틀어지지 않게 토막낸다)
 for(const [y0,y1,k] of [[211.4,221.8,'n'],[221.8,232.1,''],[232.1,242.5,''],[242.5,252.9,'s']])out.push(mc(`lobby-frame-${y0}`,'mc-lobbyframe',78.8,y0,1.8,y1-y0,{solid:false,post:k}));
 // 사무실: 부장님 책상 하나만
 out.push(mc('office-desk','mc-officedesk',38,388,9,4));
 // 재료실 두 곳: 빈 창고 — 벽에 붙은 철제 선반만
 out.push(mc('mat-a-shelf','mc-shelf',2,406,4,14));
 out.push(mc('mat-b-shelf','mc-shelf',30,405.5,14,3.5,{axis:'x'}));
 out.push(mc('pump','mc-pump',30,430,9,7));
 // Revision 105 · 카페 '북부권 미래직업체험관' 전면 재배치(사용자 색 표시 + 사진 8 장 · 위에서 본 배치안 확인).
 //  파랑(북서) = 후면 출입구(북쪽 벽 x 14) 앞 복도형 동선: 서쪽 창가 바 · 낮은 나무 살 칸막이 · 높은 나무 살 벽(사진 4)
 //  보라(북쪽 가운데) = ㄴ자 커피 바: 벽돌 벽 · 뒤 카운터(커피머신 · 정수기 · 냉장고) · 앞 ㄴ자 목재 카운터 · 기둥 · 매단 식물(사진 5)
 //  연두(북동) = 작은 문 → 계단실(2층 계단 · 바깥 출입구, 사진 6)
 //  빨강(서쪽 가운데) = 서쪽 벽 빔 스크린 → 투명 의자 7 개 원 · 티테이블 → 짧게 줄인 긴 흰 테이블(사진 3)
 //  검정(남서, 2층 계단 옆) = 계단실 벽에 붙은 학습 부스 셋: 유리 칸막이 둘 · 흰 테이블 셋 · 파란 의자 · 벽 선반 · 흰 틀(사진 2)
 //  하늘(남쪽 가운데) = 하늘색 해먹 의자 6 · 갈색 테이블 · 뒤 나무 계단형 좌석(사진 8)
 //  노랑(동쪽 벽) = 테라스로 나가는 큰 유리 접이문만(사진 7). 테라스는 바깥(campus-props machine-cafe-deck).
 // 긴 물체는 깊이 정렬이 틀어지지 않게 토막낸다.
 // ── 파랑 ──
 out.push(mc('cafe-wbar-1','mc-bartable',.4,4,3,11,{axis:'y'}),mc('cafe-wbar-2','mc-bartable',.4,15,3,11,{axis:'y'}));
 out.push(...[6,10,14,18,22].map(y=>mc(`cafe-wstool-${y}`,'mc-stool',4.2,y,2,2,{solid:false})));
 out.push(mc('cafe-slat-low','mc-lattice',8,15,2,12,{h:5.4}));
 out.push(mc('cafe-slat-high-1','mc-lattice',22,3,2.4,12,{h:12}),mc('cafe-slat-high-2','mc-lattice',22,15,2.4,12,{h:12}));
 out.push(mc('cafe-plant-1','mc-tree',4,27.4,2.6,2.6),mc('cafe-plant-2','mc-tree',25.6,26,2.6,2.6));
 // ── 보라 ──
 out.push(mc('cafe-brick','mc-brickwall',34,0,42,.6,{solid:false}));
 for(const [x0,x1] of [[42,50],[50,58],[58,66]])out.push(mc(`cafe-back-${x0}`,'mc-coffeeback',x0,.8,x1-x0,3.4,{kind:x0===42?'fridge':x0===50?'machine':'water'}));
 out.push(mc('cafe-counter-w','mc-counter',37,4.5,3,10,{axis:'y'}));
 for(const [x0,x1] of [[37,47],[47,57],[57,66]])out.push(mc(`cafe-counter-${x0}`,'mc-counter',x0,14.5,x1-x0,3,{axis:'x'}));
 out.push(mc('cafe-pillar','mc-pillar',34.4,14.6,2.6,2.8));
 out.push(mc('cafe-hang','mc-hangplants',40,15.4,26,.6,{solid:false}));
 out.push(mc('cafe-hightable','mc-bartable',70,17.4,6,2.6),mc('cafe-hstool','mc-stool',72,20.6,2,2,{solid:false}));
 out.push(mc('cafe-hall-brick-w','mc-brickwall',76,16.8,20.4,.6,{solid:false,face:'s'}));   // Revision 106 · 예전 작은 문 자리(x 77 ~ 85)까지 붉은 벽돌
 out.push(mc('cafe-stair-doorframe','mc-metalframe',96.4,16.8,7.2,.6,{solid:false}),mc('cafe-stair-door','mc-metaldoor',96.5,17.4,.5,6));   // Revision 106 · 계단실 회색 철문(사진: 카페 쪽으로 열린 문짝 · 비상구 표지) — 바깥 출입구(x 100)와 일직선
 // ── 빨강 ──
 out.push(mc('cafe-screen','mc-screen-w',0,31,.6,23,{solid:false}));
 out.push(mc('cafe-teatable','mc-teatable',8.8,42.8,2.8,2.8));
 for(let i=0;i<7;i++){const a=i/7*Math.PI*2-Math.PI/2;out.push(mc(`cafe-clear-${i}`,'mc-clearchair',10.2+Math.cos(a)*4.6-1.1,44.2+Math.sin(a)*4.6-1.1,2.2,2.2,{solid:false}));}
 for(const x0 of [20,28.66,37.32])out.push(mc(`cafe-long-${x0}`,'mc-whitetable',x0,40,8.66,8));
 for(let x=21;x<44;x+=4.4)for(const y of [37.2,48.4])out.push(mc(`cafe-long-chair-${x.toFixed(1)}-${y}`,'mc-bluechair',x,y,2.4,2.4,{solid:false,face:y<40?'s':'n'}));
 out.push(mc('cafe-long-chair-end','mc-bluechair',46.6,42.8,2.4,2.4,{solid:false,face:'w'}));
 out.push(mc('cafe-lights-1','mc-lights',18,38,30,12,{solid:false}),mc('cafe-lights-2','mc-lights',38,10,30,10,{solid:false}));
 // ── 검정 ── 계단실 벽(y 96)에 붙은 부스 셋(x 0 ~ 43.8, 각 14.6), 부스 사이 유리 칸막이 둘(x 14.6 · 29.2) · 흰 테이블 셋
 for(const [i,[x0,tx]] of [[0,4],[14.6,18.9],[29.2,33.8]].entries()){   // 테이블은 부스 안 가운데(양옆으로 지나다닐 틈)
  out.push(mc(`cafe-booth-table-${i}`,'mc-whitetable',tx,84,6,5));
  for(const cx of [tx+.3,tx+3.3])for(const [cy,f] of [[80.8,'s'],[90,'n']])out.push(mc(`cafe-booth-chair-${i}-${cx.toFixed(1)}-${cy}`,'mc-bluechair',cx,cy,2.4,2.4,{solid:false,face:f}));
 }
 for(const x of [14.6,29.2])for(const [y0,y1] of [[79,87],[87,95.2]])out.push(mc(`cafe-booth-glass-${x}-${y0}`,'mc-glass',x-.6,y0,1.2,y1-y0,{axis:'x'}));
 out.push(mc('cafe-booth-frame','mc-frame-s',0,78,43.8,17.2,{solid:false}));
 out.push(mc('cafe-booth-high','mc-bartable',44.4,92.6,5.2,2.6),mc('cafe-booth-stool','mc-stool',46,89.8,2,2,{solid:false}));
 out.push(mc('cafe-chairstack','mc-chairstack',1,64,10,5));
 // ── 하늘 ──
 out.push(mc('cafe-lounge-table','mc-browntable',64.4,69.4,7.2,4.4));
 for(const [cx,cy] of [[62,65.4],[67,64.6],[72,65.4],[62,75.2],[67,76],[72,75.2]])out.push(mc(`cafe-hammock-${cx}-${cy}`,'mc-hammock',cx,cy,2.8,2.8,{solid:false,face:cy<70?'s':'n'}));
 for(const [x0,x1] of [[50,59.3],[59.3,68.6],[68.6,78]])out.push(mc(`cafe-bleacher-${x0}`,'mc-bleacher',x0,84,x1-x0,11.2,{left:x0===50,right:x1===78}));
 out.push(mc('cafe-tree','mc-tree',46.6,83.6,3,3));
 // ── 노랑 ── 동쪽 벽 큰 유리 접이문(밖은 테라스 데크)
 for(const [y0,y1] of [[28,41],[41,54]])out.push(mc(`cafe-fold-${y0}`,'mc-foldwall',103,y0,1,y1-y0));
 return out;
}
function MACHINE2_PROPS(){
 const out=[];
 // 기계조립실(y 29.4~73.4): 조립 작업대 4 · 부품 선반
 [[14,38],[40,38],[14,56],[40,56]].forEach(([x,y],i)=>out.push(mc(`asm-${i}`,'mc-bench',x,y,16,7)));
 out.push(mc('asm-rack','mc-shelf',2,33,4,16));
 // 성형가공실(y 73.4~115.9): 사출성형기 2 · 3D 프린터 작업대
 [[8,80],[8,98]].forEach(([x,y],i)=>out.push(mc(`mold-${i}`,'mc-molder',x,y,18,7)));
 out.push(mc('printers','mc-printers',40,82,20,6));
 out.push(mc('printers-2','mc-printers',40,100,20,6));
 // 측정실(y 115.9~158.5): 정반 3 · 3차원 측정기
 [[12,124],[12,142],[36,142]].forEach(([x,y],i)=>out.push(mc(`plate-${i}`,'mc-plate',x,y,14,8)));
 out.push(mc('cmm','mc-cmm',38,121,14,12));
 // 소프트웨어개발실 · 기계요소설계실 1 · 2: 컴퓨터 책상(설계실은 모니터 두 대)
 out.push(...computerRoom('sw',{y:158.5,d:42.5},[22,36,50],164,4));
 out.push(...computerRoom('design2',{y:201,d:44},[22,36,50],207,4,{dual:true}));
 out.push(...computerRoom('design1',{y:245,d:42.5},[22,36,50],250.5,4,{dual:true}));
 // 동아리실(y 287.5~332.4): 회의 탁자 · 의자 · 진열장
 out.push(mc('club-table','mc-meeting',24,300,26,10));
 for(const x of [26,32,38,44])for(const y of [296.5,310.5])out.push(mc(`club-chair-${x}-${y}`,'mc-chair',x,y,2.4,2.4,{solid:false}));
 out.push(mc('club-case','mc-shelf',2,292,4,18));
 return out;
}

// ── 토목시스템과 1 · 2층 집기(Revision 102) ────────────────────────────────────
// 실내 사진이 없는 방은 실습 주제에 맞는 기본 집기만 성기게 둔다(사용자: 과도한 창작 금지). 그림은 civil-interior-art.js(type 'cv-*').
const cv=(id,type,x,y,w,d,o={})=>mc(id,type,x,y,w,d,o);
function classDesks(id,xs,ys){const out=[];for(const x of xs)for(const y of ys)out.push(cv(`${id}-desk-${x}-${y}`,'cv-desk',x,y,4,3));return out;}
function pcRows(id,xs,y0,units){const out=[];for(const x of xs)for(let i=0;i<units;i++){const y=y0+i*8;out.push(mc(`${id}-desk-${x}-${i}`,'mc-pcdesk',x,y,4,8));for(const sy of [y+1.2,y+5.2])out.push(mc(`${id}-chair-${x}-${i}-${sy}`,'mc-chair',x+4.6,sy,2.4,2.4,{solid:false}));}return out;}
function CIVIL1_PROPS(){
 const out=[];
 // 철근콘크리트시공실습실(y 24.5~92.7): 동쪽 벽 철근 거치대 · 작업대 넷 · 거푸집(철근 배근) 둘 · 믹서
 out.push(cv('rc-rebar-1','cv-rebar',99,29,7,26),cv('rc-rebar-2','cv-rebar',99,60,7,26));
 [[38,33],[38,51],[62,33],[62,51]].forEach(([x,y],i)=>out.push(mc(`rc-bench-${i}`,'mc-bench',x,y,16,7)));
 out.push(cv('rc-form-1','cv-form',38,72,14,10),cv('rc-form-2','cv-form',62,72,14,10),cv('rc-mixer','cv-mixer',84,73,8,8));
 // 현장교실 1 · 2(y 92.7~124.1): 북쪽 벽 칠판 · 학생 책상(일반 교실)
 out.push(cv('field2-board','cv-board',30,92.9,32,.6,{solid:false}),cv('field1-board','cv-board',76,92.9,26,.6,{solid:false}));
 out.push(...classDesks('field2',[33,43,53],[101,109,117]),...classDesks('field1',[78,88,98],[101,109,117]));
 // 토공포장시공실습실(y 124.1~193.9): 흙 상자 둘 · 포장 블록 팔레트 셋 · 평판 다짐기 · 콘(포장 시공 연습 띠는 바닥 그림)
 out.push(cv('earth-bin-1','cv-soilbin',38,129,24,13),cv('earth-bin-2','cv-soilbin',68,129,24,13));
 [40,54,68].forEach((x,i)=>out.push(cv(`earth-paving-${i}`,'cv-paving',x,176,10,10)));
 out.push(cv('earth-compactor','cv-compactor',88,177,6,6),mc('earth-cones','gym-cones',97,150,4,3,{solid:false}));
 // 모형제작 동아리실(y 193.9~217.9): 작업 탁자 둘(교량 · 건물 모형) · 남쪽 벽 재료 선반
 out.push(cv('model-table-1','cv-modeltable',36,198,18,8),cv('model-table-2','cv-modeltable',58,198,14,8));
 out.push(mc('model-shelf','mc-shelf',32,213.4,40,3.4,{axis:'x'}));
 // 측량실습실(y 193.9~257): 삼각대 위 측량기 셋 · 기록 탁자 · 동쪽 벽 장비 선반
 out.push(cv('survey-tripod-1','cv-tripod',88,201,4,4),cv('survey-tripod-2','cv-tripod',97,207,4,4),cv('survey-tripod-3','cv-tripod',90,245,4,4));
 out.push(mc('survey-table','mc-meeting',84,216,11,6),mc('survey-shelf','mc-shelf',103.4,222,4,22));
 return out;
}
function CIVIL2_PROPS(){
 const out=[];
 // 공업제도실습실(y 23.5~90): 제도대 여섯
 for(const x of [77,93])for(const y of [37,53,69])out.push(cv(`draft-${x}-${y}`,'cv-drafting',x,y,10,8));
 // 체력단련실(y 33.4~90): 러닝머신 둘 · 벤치프레스 · 아령 거치대 · 바닥 매트(바닥 그림)
 out.push(cv('fit-tread-1','cv-treadmill',30,39,6,12),cv('fit-tread-2','cv-treadmill',40,39,6,12));
 out.push(cv('fit-bench','cv-weightbench',52,52,6,11),mc('fit-rack','gym-rack',52,40,9,3));
 // 공간정보구축실습실(y 90~190): 컴퓨터 책상 세 줄 · 지도 탁자
 out.push(...pcRows('gis',[34,45,56],96,8),cv('gis-map','cv-maptable',38,167,22,12));
 // 컴퓨터응용실습실(y 90~190): 컴퓨터 책상 세 줄(학생은 서쪽을 보고 앉는다)
 out.push(...pcRows('cad',[76,87,98],96,10));
 // 측량기계실(y 190~227.1): 장비 선반 · 삼각대 보관
 out.push(mc('store-shelf-1','mc-shelf',103.4,194,4,14),mc('store-shelf-2','mc-shelf',103.4,210,4,14),mc('store-shelf-3','mc-shelf',82,190.8,18,3.6,{axis:'x'}));
 out.push(cv('store-tripod-1','cv-tripod',88,212,4,4),cv('store-tripod-2','cv-tripod',94,218,4,4));
 // 건설정보과 교사연구실(y 227.1~257): 책상 둘 · 서류 선반(과부장 선생님 자리)
 out.push(mc('office-desk-1','mc-officedesk',92,233,9,4),mc('office-desk-2','mc-officedesk',90,248,9,4),mc('office-shelf','mc-shelf',104,236,3.5,12));
 // 열린공간(y 190~232.8): 쉼 탁자와 의자
 out.push(mc('open-table','gym-table',40,206,11,5),mc('open-chairs','gym-chairs',39.5,213,12,3,{solid:false}),mc('open-bench','gym-bench',56,196,12,3));
 return out;
}

export const WING_FLOORS={
 architecture:{name:'건축디자인과 1층 실습실',w:113,d:353,
  // 안내도 윗줄(서쪽 x 0~46) · 가운데 복도(x 46~69) · 아랫줄(동쪽 x 69~113). 왼쪽(남쪽) 끝은 현관 홀과 교사연구실 묶음.
  rooms:[
   room('woodwork','건축목공시공실습실',0,0,46,126,'workshop',[{side:'e',at:68,h:6}]),
   room('timber','목재재료실',0,126,24,28,'store',[{side:'e',at:140,h:6}]),          // 실습준비실 안으로 열린 문
   room('prep','실습준비실',24,126,22,28,'store',[{side:'e',at:138,h:6}]),
   room('basic','건축기초실습실',0,154,46,72,'workshop',[{side:'e',at:191,h:6}]),
   room('tree-dream','TREE DREAM',0,226,46,40,'workshop',[{side:'e',at:247,h:6}]),
   room('finish','건축마감시공실습실',0,266,46,87,'workshop',[{side:'e',at:283,h:6}]),
   room('material-room','재료실',46,297,16,28,'store',[{side:'e',at:320,h:4}]),            // 실습재료실 안으로
   room('panel','배전반',46,325,16,28,'store',[{side:'e',at:348,h:4}]),               // 실습재료실 안으로
   room('practice-material','실습재료실',62,297,15,56,'store',[{side:'e',at:313,h:5}]), // 교사연구실 안으로
   room('office','건축디자인과 교사연구실',77,297,36,56,'office',[{side:'n',at:98,h:5}]),
   room('cad','건축CAD',69,152.5,44,73.5,'workshop',[{side:'w',at:191,h:6}]),
   room('graphics','컴퓨터그래픽실습실',69,100,44,52.5,'workshop',[{side:'w',at:129,h:6}]),
   room('interior-design','실내건축설계실습실',69,28.5,44,71.5,'workshop',[{side:'w',at:67,h:6}]),
   room('duty','당직실',90.5,0,22.5,28.5,'office',[{side:'s',at:101,h:3.8}]),         // 실내건축설계실습실 안으로
   room('closet','',69,0,21.5,28.5,'closed',[],{closed:true})                          // 안내도에 이름 · 문이 없는 칸
  ],
  // 출입구: 현관 = 캠퍼스 우측 출입구(사용자 확인), 오른쪽 끝 비상구 = 후면 출입구.
  exits:[
   {doorId:'architecture:right',id:'exit',name:'우측 출입구로 나가기',side:'e',at:264.5,h:6,spawn:{x:104,y:264.5}},
   {doorId:'architecture:back',id:'exit-back',name:'후면 출입구로 나가기',side:'n',at:57.5,h:6,spawn:{x:57.5,y:8}}
  ],
  stairs:[],
  npc:{x:96,y:326},                                                                       // 과부장 선생님: 건축디자인과 교사연구실
  classSpots:[{x:23,y:60},{x:23,y:190},{x:91,y:190},{x:91,y:126},{x:91,y:64},{x:23,y:246}],
  breakSpots:[{x:57,y:40},{x:57,y:95},{x:57,y:150},{x:57,y:205},{x:80,y:250}]
 },
 electric:{name:'전기전자과 1층 실습실',w:105,d:375,
  // 서쪽 복도(x 0~22) 하나에 동쪽 방 줄(x 22~105). 양 끝은 계단실, 가운데는 우측 출입구로 빠지는 통로와 창고.
  rooms:[
   room('stair-north','계단',22,0,83,31.5,'stairwell',[],{open:'w'}),
   room('computer','컴퓨터응용실',22,31.5,83,22.5,'workshop',[{side:'w',at:43,h:5}]),
   room('office','교사연구실',22,54,83,31,'office',[{side:'w',at:70,h:6}]),
   room('print3d','3D제작실',22,85,83,30,'workshop',[{side:'w',at:99,h:6}]),
   room('club','동아리실',22,115,83,27.5,'workshop',[{side:'w',at:127.5,h:6}]),
   room('storage','창고',70,142.5,35,10.5,'store',[{side:'w',at:147.75,h:4}]),
   room('toilet','화장실',22,185,83,35,'toilet',[{side:'w',at:205,h:6}]),
   room('elevator-repair','승강기 설비 정비실',22,220,83,34,'workshop',[{side:'w',at:240,h:6}]),
   room('art','미술실',22,254,83,38,'workshop',[{side:'w',at:274,h:6}]),
   room('music','음악실',22,292,83,38,'workshop',[{side:'w',at:311,h:6}]),
   room('stair-south','계단',22,330,83,45,'stairwell',[],{open:'w'})
  ],
  // 위쪽 가운데 비상구 = 좌측 출입구, 아래쪽 가운데 비상구 = 우측 출입구(사용자 확인 · 같은 통로),
  // 왼쪽 위 틈 = 도로 쪽 현관, 오른쪽 끝 비상구 = 후면 출입구.
  exits:[
   {doorId:'electric:right',id:'exit',name:'우측 출입구로 나가기',side:'e',at:163,h:6,spawn:{x:97,y:163}},
   {doorId:'electric:left',id:'exit-left',name:'좌측 출입구로 나가기',side:'w',at:163,h:6,spawn:{x:8,y:163}},
   {doorId:'electric:back',id:'exit-back',name:'후면 출입구로 나가기',side:'n',at:11,h:6,spawn:{x:11,y:8}},
   {doorId:'electric:left-front',id:'exit-left-front',name:'도로 쪽 현관으로 나가기',side:'w',at:356.5,h:9,spawn:{x:8,y:356.5}}
  ],
  // 전기전자과는 실제로 3층 건물이다. 2층은 나중에 만들 예정이라 지금은 2층으로 오르는 계단 모양만 두고 오르지 못한다(상호작용 없음).
  stairs:[
   {id:'stair-north-up',x:30,y:7,w:30,d:17,dir:'+x',mouth:'-x',name:'2층 계단 · 준비 중'},
   {id:'stair-south-up',x:30,y:344,w:30,d:17,dir:'+x',mouth:'-x',name:'2층 계단 · 준비 중'}
  ],
  npc:{x:62,y:70},                                                                        // 과부장 선생님: 교사연구실
  classSpots:[{x:63,y:128},{x:63,y:100},{x:63,y:43},{x:63,y:274},{x:63,y:311},{x:63,y:240}],
  breakSpots:[{x:11,y:60},{x:11,y:120},{x:40,y:170},{x:11,y:230},{x:11,y:300}]
 },
 // ── 장성관(강당) 1층 · Revision 96 ─────────────────────────────────────────────
 // 사용자가 준 '1F 강당 비상대피안내도'와 실내 사진 두 장 기준. 방향(사용자 확인 · 실제 방향 그대로):
 //  안내도 위 = 서쪽(현관로비 · 캠퍼스 좌측 출입구), 아래 = 동쪽(무대), 오른쪽 = 북쪽(운동장), 왼쪽 = 남쪽.
 //  지붕 아치가 동서로 이어지므로(facade-art.js drawGymRoof) 현관에서 무대를 보면 동쪽을 보고, 왼쪽이 운동장(북쪽)이다.
 //  · 서쪽 띠(x 0~28): 화장실 둘(북) · 현관로비(가운데, 홀로 열림) · 사무실(남)
 //  · 동쪽 띠(x 172~200): 방송실(북) · 무대(가운데) · 락커룸(남)
 //  · 가운데 큰 홀: 배드민턴 코트 2 × 3면, 북쪽 · 남쪽 벽가는 2층 관람 통로 아래의 비품 공간
 // 부속실은 문 · 명패만 있는 닫힌 방이다(사용자 결정, shut).
 gym:{name:'장성관 1층',w:200,d:120,since:96,
  rooms:[
   room('toilet-a','화장실',0,0,28,17,'toilet',[{side:'e',at:8.5,h:3.5}],{shut:true}),
   room('toilet-b','화장실',0,17,28,17,'toilet',[{side:'e',at:25.5,h:3.5}],{shut:true}),
   room('lobby','현관로비',0,34,28,52,'lobby',[],{open:'e'}),
   room('office','사무실',0,86,28,34,'office',[{side:'e',at:95,h:3.5}],{shut:true}),
   room('broadcast','방송실',172,0,28,30,'office',[{side:'w',at:15,h:3.5}],{shut:true}),
   room('locker','락커룸',172,90,28,30,'store',[{side:'w',at:105,h:3.5}],{shut:true})
  ],
  // 현관 = 캠퍼스 좌측 출입구(서쪽 벽). 사진2 왼쪽(북쪽) 벽 현관 가까운 쪽 문 = 운동장으로 바로 나가는 출입구.
  exits:[
   {doorId:'gym:left',id:'exit',name:'현관으로 나가기',side:'w',at:60,h:7,spawn:{x:9,y:60}},
   {doorId:'gym:back',id:'exit-back',name:'운동장 쪽 출입구로 나가기',side:'n',at:40,h:5,spawn:{x:40,y:9}}
  ],
  stairs:[],
  props:GYM_PROPS(),
  npc:{x:38,y:95},                                                                        // 체육선생님: 사무실 문 앞
  classSpots:[{x:60,y:31},{x:120,y:60},{x:80,y:88},{x:140,y:31}],
  breakSpots:[{x:66,y:46},{x:110,y:31},{x:58,y:88},{x:150,y:60}]
 },
 // ── 자동화기계과 1층 · Revision 97 ──────────────────────────────────────────────
 // 사용자가 준 '1F 자동화기계과 실습실 비상대피안내도' 기준. 방향: 안내도 위 = 서쪽, 아래(복도) = 동쪽, 오른쪽 = 북쪽, 왼쪽 = 남쪽.
 //  y = 120 + (603 − 안내도 가로 px) × 0.62, x = (안내도 세로 px − 340) × 0.5.
 // 사용자 결정:
 //  · 안내도 중앙현관 = 캠퍼스 우측 출입구(machine:right) — 사진처럼 호텔 로비 같은 전시 로비(학생 카트 전시)
 //  · 안내도 왼쪽 비상구 둘 = 도로 쪽 현관(machine:right-front) 하나
 //  · 컴퓨터활용실2 북쪽으로 카페(북부권 미래직업체험관)가 증축됐다. 컴퓨터활용실2 의 두 배쯤 크기, 문 없이 복도와
 //    자연스럽게 이어진다. 카페 안은 아직 비워 둔다(사진은 나중에). 후면 출입구(machine:back)가 카페 현관이다.
 //  · 북쪽 계단은 카페와 컴퓨터활용실2 사이. 서쪽 좌측 출입구는 없앴다.
 machine:{name:'자동화기계과 1층',w:104,d:458,since:106,
  rooms:[
   room('cafe','북부권 미래직업체험관',0,0,104,96,'cafe',[],{open:'s'}),
   room('stair-east','계단실',76,0,28,16,'stairwell',[{side:'s',at:100,h:3,metal:true}]),   // Revision 105 · 카페 북동쪽 작은 문 → 계단실(2층 계단 · 바깥 출입구, 사진 6) · Revision 106 · 문은 바깥 출입구(x 100)와 일직선, 회색 철문
   room('stair-north','계단',0,96,80,24,'stairwell',[],{open:'e'}),
   room('comp2','컴퓨터활용실2',0,120,80,48,'computer',[{side:'e',at:163,h:4}]),
   room('comp1','컴퓨터활용실1',0,168,80,43.4,'computer',[{side:'e',at:206.5,h:4}]),
   room('field-b','현장교실',0,211.4,47.5,41.5,'classroom',[{side:'e',at:247,h:3.6}]),   // Revision 103 · 사진 1 왼쪽(남쪽) 문 — 가운데 벽은 '자동화기계과' 표기
   room('lobby','중앙현관',47.5,211.4,32.5,41.5,'lobby',[],{open:'e'}),
   room('lathe','선반 / 밀링공실습실',0,252.9,80,127.1,'workshop',[{side:'e',at:300,h:7}]),
   room('field-a','현장교실',0,380,35,24,'classroom',[{side:'e',at:383,h:2.5}]),
   room('office','사무실',35,386,27.5,18,'office',[{side:'e',at:395,h:4}]),
   room('mat-a','재료실',0,404,27.5,38,'store',[{side:'n',at:14,h:4}]),   // 현장교실 안쪽으로 열린 문
   room('mat-b','재료실',27.5,404,35,23,'store',[{side:'e',at:415.5,h:4}]),
   room('pump','소방모터',27.5,427,35,15,'store',[{side:'e',at:434.5,h:4}]),
   room('stair-south','계단',0,442,62.5,16,'stairwell',[],{open:'e'})
  ],
  exits:[
   {doorId:'machine:right',id:'exit',name:'우측 출입구(중앙현관)로 나가기',side:'e',at:232,h:7,spawn:{x:97,y:232}},
   {doorId:'machine:back',id:'exit-back',name:'북부권 미래직업체험관 현관으로 나가기',side:'n',at:14,h:6,spawn:{x:14,y:9}},   // Revision 105 · 북쪽 벽 서쪽 끝 쪽('문' 표시, 사용자)
   {doorId:'machine:back-east',id:'exit-back-east',name:'계단실 출입구로 나가기',side:'n',at:100,h:3,spawn:{x:100,y:8}},   // Revision 105 · 계단실 바깥 출입구(북쪽 벽)
   {doorId:'machine:right-front',id:'exit-right-front',name:'도로 쪽 현관으로 나가기',side:'e',at:430,h:9,spawn:{x:97,y:430}}
  ],
  // 양 끝 계단 모두 2층과 이어진다. 계단은 서쪽 벽에 붙고 입구(F 판)는 복도 쪽(동쪽)이다.
  stairs:[
   {id:'stair-north-up',x:2,y:100,w:34,d:16,dir:'-x',mouth:'+x',name:'2층으로 올라가기',to:{scene:'machine-2',spawn:{x:44,y:14}}},
   {id:'stair-east-up',x:78,y:1.5,w:12,d:9,dir:'-x',mouth:'+x',name:'2층으로 올라가기',to:{scene:'machine-2',spawn:{x:44,y:14}}},   // Revision 105 · 계단실 계단(2층 북쪽 계단 앞으로) · Revision 106 · 반시계 90° — 서쪽(커피 바 쪽)으로 오른다
   {id:'stair-south-up',x:2,y:443.5,w:32,d:13,dir:'-x',mouth:'+x',name:'2층으로 올라가기',to:{scene:'machine-2',spawn:{x:44,y:347}}}
  ],
  props:MACHINE1_PROPS(),
  npc:{x:52,y:398},                                                                       // 자동화기계과 부장님: 사무실
  classSpots:[{x:20,y:300},{x:42,y:320},{x:66,y:280},{x:16,y:150},{x:76,y:190},{x:66,y:350}],
  breakSpots:[{x:92,y:150},{x:92,y:260},{x:72,y:420},{x:92,y:330},{x:40,y:66}]
 },
 // ── 토목시스템과 1층 · Revision 102 ────────────────────────────────────────────
 // 사용자가 준 '1F 토목시스템과 실습실 비상대피안내도' 기준. 방향: 안내도 아래(복도 · 비상구 셋) = 서쪽(캠퍼스 좌측 벽, 출입문 셋),
 //  위 = 동쪽, 왼쪽 = 북쪽, 오른쪽 = 남쪽(좌측 하단 출입구 쪽). 안내도 확대본 좌표 Z 로 x = (822 − Zy) × 0.1364, y = (Zx − 14) × 0.1352.
 //  · 서쪽 복도 x 0~23.5 하나에 동쪽 방 줄. 비상구 셋 = 좌측 상단(civil:left-north) · 좌측 중앙(civil:left) · 좌측 하단(civil:left-south).
 //  · 현장교실 1 은 현장교실 2 안쪽 문으로, 측량실습실은 남쪽 계단실(모형제작 동아리실 옆 통로) 문으로 들어간다(안내도 그대로).
 civil:{name:'토목시스템과 1층',w:108,d:257,since:102,
  rooms:[
   room('stair-north','계단',23.5,0,84.5,24.5,'stairwell',[],{open:'w'}),
   room('rc','철근콘크리트시공실습실',23.5,24.5,84.5,68.2,'workshop',[{side:'w',at:58.1,h:5}]),
   room('field2','현장교실 2',23.5,92.7,46.1,31.4,'classroom',[{side:'w',at:109.8,h:4.5}]),
   room('field1','현장교실 1',69.6,92.7,38.4,31.4,'classroom',[{side:'w',at:109.8,h:4}]),   // 현장교실 2 안쪽 문
   room('earth','토공포장시공실습실',23.5,124.1,84.5,69.8,'workshop',[{side:'w',at:159.8,h:5}]),
   room('model','모형제작 동아리실',23.5,193.9,55.9,24,'workshop',[{side:'w',at:205.9,h:5}]),
   room('survey','측량실습실',79.4,193.9,28.6,63.1,'lab',[{side:'w',at:226.9,h:4.5}]),       // 남쪽 계단실 쪽 문
   room('stair-south','계단',23.5,217.9,55.9,39.1,'stairwell',[{side:'w',at:226.9,h:5}])
  ],
  exits:[
   {doorId:'civil:left-north',id:'exit-north',name:'좌측 상단 출입구로 나가기',side:'w',at:12.3,h:5.5,spawn:{x:8,y:12.3}},
   {doorId:'civil:left',id:'exit',name:'좌측 중앙 출입구로 나가기',side:'w',at:133.7,h:6,spawn:{x:8,y:133.7}},
   {doorId:'civil:left-south',id:'exit-south',name:'좌측 하단 출입구로 나가기',side:'w',at:243.4,h:6,spawn:{x:8,y:243.4}}
  ],
  // 양 끝 계단 모두 2층과 이어진다(북 ↔ 북, 남 ↔ 남).
  stairs:[
   {id:'stair-north-up',x:34,y:3.5,w:74,d:17,dir:'+x',mouth:'-x',name:'2층으로 올라가기',to:{scene:'civil-2',spawn:{x:29,y:12}}},
   {id:'stair-south-up',x:30,y:239,w:49.4,d:18,dir:'+y',mouth:'-y',name:'2층으로 올라가기',to:{scene:'civil-2',spawn:{x:27,y:246}}}
  ],
  props:CIVIL1_PROPS(),
  npc:{x:86,y:236,scene:'civil-2'},                                                       // 토목시스템과 과부장 선생님: 2층 건설정보과 교사연구실(사용자 지시)
  classSpots:[{x:30,y:40},{x:60,y:88},{x:30,y:150},{x:80,y:165},{x:47,y:113},{x:30,y:200}],
  breakSpots:[{x:11,y:40},{x:11,y:95},{x:11,y:165},{x:11,y:210},{x:11,y:240}]
 },
 // ── 토목시스템과 2층 · Revision 102 ────────────────────────────────────────────
 // '2F 토목시스템과 실습실 비상대피안내도' 기준. 1층과 같은 방향, 안내도 원본 좌표로 x = (582.5 − Y) × 0.2446, y = (X − 10) × 0.2763.
 //  · 공업제도실습실은 북쪽 계단 옆 통로로, 컴퓨터응용실습실 · 측량기계실 · 건설정보과 교사연구실은 열린공간으로 들어간다.
 'civil-2':{name:'토목시스템과 2층',w:108,d:257,since:102,spawn:{x:12,y:130},
  rooms:[
   room('stair-north','계단',22.6,0,85.4,23.5,'stairwell',[],{open:'w'}),
   room('hall-north','',22.6,23.5,46.4,9.9,'hall',[],{open:'w'}),
   room('drafting','공업제도실습실',69,23.5,39,66.5,'workshop',[{side:'w',at:28.5,h:3.6}]),
   room('fitness','체력단련실',22.6,33.4,46.4,56.6,'fitness',[{side:'w',at:81.6,h:4}]),
   room('gis','공간정보구축실습실',22.6,90,46.4,100,'computer',[{side:'w',at:175.2,h:6}]),
   room('cad','컴퓨터응용실습실',69,90,39,100,'computer',[{side:'s',at:72.5,h:3}]),
   room('survey-store','측량기계실',76,190,32,37.1,'store',[{side:'w',at:203,h:3}]),
   room('office','건설정보과 교사연구실',76,227.1,32,29.9,'office',[{side:'w',at:230,h:2.6}]),   // 열린공간 남쪽 끝(y 227.1~232.8)으로 열린 문
   room('open','열린공간',22.6,190,53.4,42.8,'lobby',[],{open:'w'}),
   room('stair-south','계단',22.6,232.8,53.4,24.2,'stairwell',[],{open:'w'})
  ],
  exits:[],
  stairs:[
   {id:'stair-north-down',x:34,y:3,w:74,d:17,dir:'+x',mouth:'-x',name:'1층으로 내려가기',to:{scene:'civil',spawn:{x:29,y:12}}},
   {id:'stair-south-down',x:30,y:234.5,w:46,d:22.5,dir:'+x',mouth:'-x',name:'1층으로 내려가기',to:{scene:'civil',spawn:{x:54.7,y:233}}}
  ],
  props:CIVIL2_PROPS(),
  classSpots:[{x:11,y:130}],breakSpots:[{x:11,y:200}]
 },
 // ── 자동화기계과 2층 · Revision 97 ──────────────────────────────────────────────
 // '2F 자동화기계과 실습실 비상대피안내도' 기준. 1층과 같은 방향, y = (575 − 안내도 가로 px) × 0.773.
 // 양 끝 계단(북 · 남)은 1층 북 · 남 계단과 이어진다. 바깥으로 나가는 출구는 없다.
 'machine-2':{name:'자동화기계과 2층',w:104,d:362,since:97,spawn:{x:92,y:180},
  rooms:[
   room('stair-north','계단',0,0,80,29.4,'stairwell',[],{open:'e'}),
   room('assembly','기계조립실',0,29.4,80,44,'workshop',[{side:'e',at:51,h:5}]),
   room('forming','성형가공실',0,73.4,80,42.5,'workshop',[{side:'e',at:95,h:5}]),
   room('measure','측정실',0,115.9,80,42.6,'lab',[{side:'e',at:137,h:5}]),
   room('software','소프트웨어개발실',0,158.5,80,42.5,'computer',[{side:'e',at:180,h:5}]),
   room('design2','기계요소설계실2',0,201,80,44,'computer',[{side:'e',at:223,h:5}]),
   room('design1','기계요소설계실1',0,245,80,42.5,'computer',[{side:'e',at:266,h:5}]),
   room('club','동아리실',0,287.5,80,44.9,'classroom',[{side:'e',at:310,h:5}]),
   room('stair-south','계단',0,332.4,80,29.6,'stairwell',[],{open:'e'})
  ],
  exits:[],
  stairs:[
   {id:'stair-north-down',x:2,y:6,w:34,d:16,dir:'-x',mouth:'+x',name:'1층으로 내려가기',to:{scene:'machine',spawn:{x:44,y:108}}},
   {id:'stair-south-down',x:2,y:340,w:34,d:14,dir:'-x',mouth:'+x',name:'1층으로 내려가기',to:{scene:'machine',spawn:{x:42,y:450}}}
  ],
  props:MACHINE2_PROPS(),
  classSpots:[{x:92,y:100}],breakSpots:[{x:92,y:200}]
 }
};
export function wingFloor(scene){return WING_FLOORS[scene]||null;}
export function wingBounds(scene){const f=wingFloor(scene);return f?{w:f.w,d:f.d}:null;}

// 방의 문 → 전역 선 위의 틈 {axis:'x'(세로선 x=c) | 'y'(가로선 y=c), c, at, h}
export function doorLine(r,g){
 if(g.side==='e')return {axis:'x',c:r.x+r.w,at:g.at,h:g.h};
 if(g.side==='w')return {axis:'x',c:r.x,at:g.at,h:g.h};
 if(g.side==='n')return {axis:'y',c:r.y,at:g.at,h:g.h};
 return {axis:'y',c:r.y+r.d,at:g.at,h:g.h};
}
// 문 앞(방 바깥쪽) 한 점 · 방 안쪽 한 점
export function doorFront(r,g,out=4){
 const l=doorLine(r,g),inside=l.axis==='x'?(r.x+r.w/2>l.c?1:-1):(r.y+r.d/2>l.c?1:-1);
 return l.axis==='x'?{x:l.c-inside*out,y:l.at}:{x:l.at,y:l.c-inside*out};
}
export function doorInner(r,g,inn=5){return doorFront(r,g,-inn);}
export function wingRoomAt(scene,p){
 const f=wingFloor(scene);if(!f)return null;
 return f.rooms.find(r=>p.x>r.x&&p.x<r.x+r.w&&p.y>r.y&&p.y<r.y+r.d)||null;
}
const near=(a,b)=>Math.abs(a-b)<.01;
function wallObjects(scene,f){
 // 방 모서리를 선별로 모아(바깥 경계 선은 빼고) 합친 뒤 문 · 열린 면을 뺀다.
 const lines=new Map(),key=(axis,c)=>axis+':'+Math.round(c*100)/100;
 const add=(axis,c,a,b)=>{if(axis==='x'&&(near(c,0)||near(c,f.w)))return;if(axis==='y'&&(near(c,0)||near(c,f.d)))return;
  const k=key(axis,c);if(!lines.has(k))lines.set(k,{axis,c,spans:[],gaps:[]});lines.get(k).spans.push([a,b]);};
 for(const r of f.rooms){
  if(r.open!=='n')add('y',r.y,r.x,r.x+r.w);
  if(r.open!=='s')add('y',r.y+r.d,r.x,r.x+r.w);
  if(r.open!=='w')add('x',r.x,r.y,r.y+r.d);
  if(r.open!=='e')add('x',r.x+r.w,r.y,r.y+r.d);
 }
 for(const r of f.rooms)for(const g of r.doors){const l=doorLine(r,g),k=key(l.axis,l.c);if(lines.has(k))lines.get(k).gaps.push([l.at-l.h,l.at+l.h]);}
 const out=[];let n=0;
 for(const line of lines.values()){
  const spans=line.spans.sort((p,q)=>p[0]-q[0]),merged=[];
  for(const s of spans){const last=merged.at(-1);if(last&&s[0]<=last[1]+.01)last[1]=Math.max(last[1],s[1]);else merged.push([...s]);}
  const gaps=line.gaps.sort((p,q)=>p[0]-q[0]);
  for(const [a0,b0] of merged){
   let pieces=[[a0,b0]];
   for(const [ga,gb] of gaps)pieces=pieces.flatMap(([a,b])=>gb<=a||ga>=b?[[a,b]]:[...(ga>a?[[a,ga]]:[]),...(gb<b?[[gb,b]]:[])]);
   for(const [a,b] of pieces){
    if(b-a<.3)continue;
    // 긴 벽은 12칸 안쪽 토막으로 나눈다 — 먼 모서리(x+w+y+d)로 깊이를 정하는 렌더러에서 앞에 선 사람을 덮지 않게.
    const parts=Math.ceil((b-a)/12);
    for(let i=0;i<parts;i++){
     const s=a+(b-a)*i/parts,e=a+(b-a)*(i+1)/parts;
     out.push(line.axis==='x'?{id:`wall-${scene}-${n++}`,type:'wall',x:line.c-.75,y:s,w:1.5,d:e-s,solid:true,interactive:false}
      :{id:`wall-${scene}-${n++}`,type:'wall',x:s,y:line.c-.75,w:e-s,d:1.5,solid:true,interactive:false});
    }
   }
  }
 }
 return out;
}
function exitObject(f,e){
 // 상호작용 후보는 (x+w/2, y+d+2) 이므로 그 점이 출입구 바로 안쪽에 오도록 놓는다.
 const box=e.side==='n'?{x:e.at-4,y:0}:e.side==='s'?{x:e.at-4,y:f.d-8}:e.side==='w'?{x:0,y:e.at-5}:{x:f.w-8,y:e.at-5};
 return {id:e.id,name:e.name,type:'exit',doorId:e.doorId,...box,w:8,d:3,wing:true,side:e.side,at:e.at,h:e.h};
}
function createWing(scene,f){
 const objects=[...wallObjects(scene,f)];
 for(const r of f.rooms)if(r.closed||r.shut)objects.push({id:`${scene}-${r.id}-shut`,type:'wall',x:r.x,y:r.y,w:r.w,d:r.d,hidden:true,solid:true,interactive:false});
 for(const s of f.stairs){
  if(!s.to){objects.push({...s,type:'stairs',targetScene:null,spawn:null,closet:false,solid:true,interactive:false,locked:true});continue;}
  // Revision 97 · 오르내리는 계단(자동화기계과): 막힌 몸체 + 계단 입구 앞 F 판(본관 stairPad 와 같은 방식, 그리지 않음)
  objects.push({...s,type:'stairs',targetScene:s.to.scene,spawn:{...s.to.spawn},closet:false,solid:true,interactive:false});
  const cx=s.mouth==='-x'?s.x-4:s.mouth==='+x'?s.x+s.w+4:s.x+s.w/2,cy=s.mouth==='-y'?s.y-4:s.mouth==='+y'?s.y+s.d+4:s.y+s.d/2;
  objects.push({id:s.id+'-pad',type:'stairs',pad:true,solid:false,name:s.name,targetScene:s.to.scene,spawn:{...s.to.spawn},x:cx-4,y:cy-6,w:8,d:4});
 }
 for(const e of f.exits)objects.push(exitObject(f,e));
 objects.push(...(f.props||[]));                     // Revision 96 · 장성관 코트 · 무대 · 비품
 return objects;
}
const OBJECTS=Object.fromEntries(Object.entries(WING_FLOORS).map(([id,f])=>[id,createWing(id,f)]));
export function wingFurniture(scene){return OBJECTS[scene]||null;}
export function wingSpawn(doorId){
 for(const f of Object.values(WING_FLOORS)){const e=f.exits.find(e=>e.doorId===doorId);if(e)return {...e.spawn};}
 return null;
}
// 학생 NPC 가 실습(수업) · 쉬는 시간에 서는 자리.
export function wingSpot(scene,i,onBreak=false){
 const f=wingFloor(scene);if(!f)return null;
 const list=onBreak?f.breakSpots:f.classSpots;return {...list[((i%list.length)+list.length)%list.length]};
}
