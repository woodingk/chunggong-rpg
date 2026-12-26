// ── 학생 NPC 모습(Revision 92) ─────────────────────────────
// 학생(학생회 선배 · 축구 미니게임 친구 포함)은 남 · 여 구분 모습에, 게임 장비인 '생활복 세트' 또는 '야구점퍼 세트'를 입는다.
//  · 생활복 세트(gymShirt): 남색 카라티(흰 카라 줄) + 남색 반바지 · 흰 양말 · 흰 운동화
//  · 야구점퍼 세트(workJacket): 남색 몸판 · 크림 소매 · 왼가슴 C · 줄무늬 밑단 + 진남색 슬랙스 · 검정 운동화
// 갈색 옷은 선생님만 입는다(actors.js 의 기존 선생님 그림 그대로). 학생 그림에는 갈색 계열을 쓰지 않는다.
// 옷은 인물 id 로 정해지는 '고정된 무작위'라 저장 형식을 바꾸지 않고, 다시 불러와도 같은 옷이다.
const GENDER=Object.freeze({min:'m',jun:'m',ji:'m',do:'m','mate-1':'m','mate-2':'m',senior:'m',
 seo:'f',ha:'f',yu:'f',su:'f','rival-1':'f','rival-2':'f',prefect:'f'});   // 사용자 확인(이름 기준)
export const STUDENT_OUTFITS=Object.freeze(['gymShirt','workJacket']);
function hash(text){let h=2166136261;for(const ch of String(text))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;}
export function studentLook(n){
 const id=n?.id||'',h=hash(id);
 return {gender:GENDER[id]||(h&1?'f':'m'),outfit:STUDENT_OUTFITS[hash('look:0:'+id)%STUDENT_OUTFITS.length]};
}
export const STUDENT_COLORS=Object.freeze({
 navy:'#2f3f69',navyLight:'#4a5d8f',navyDark:'#1f2a48',slacks:'#1c2440',cream:'#ece3c8',white:'#f5f5f0',
 skin:'#e0bc9c',skinShade:'#c9a383',hair:'#1d1c1f',shoeDark:'#25282e',shoeLine:'#9aa3ad'
});
const C=STUDENT_COLORS;
// actors.js person() 의 좌표계(발 = 0, 위 = 음수, 한 칸 ≈ 1.9px)에서 그린다. gait: 걸음 흔들림.
export function drawStudent(c,n,gait){
 const {gender,outfit}=studentLook(n),girl=gender==='f',jacket=outfit==='workJacket';
 const knee=s=>({x:s*1.7+s*gait*.4,y:-4}),foot=s=>({x:s*1.8-s*gait,y:0});
 c.lineCap='round';c.lineJoin='round';
 // 다리
 for(const s of [-1,1]){
  const hip={x:s*1.5,y:-8},k=knee(s),f=foot(s);
  if(jacket){
   c.strokeStyle=C.slacks;c.lineWidth=2.6;c.beginPath();c.moveTo(hip.x,hip.y);c.lineTo(k.x,k.y);c.lineTo(f.x,f.y-.3);c.stroke();
   c.strokeStyle=C.shoeDark;c.lineWidth=2;c.beginPath();c.moveTo(f.x-.2,f.y-.2);c.lineTo(f.x+.8,f.y+.2);c.stroke();
  }else{
   const mid={x:(hip.x+k.x)/2,y:-5.4};
   c.strokeStyle=C.skin;c.lineWidth=girl?1.8:2;c.beginPath();c.moveTo(mid.x,mid.y);c.lineTo(k.x,k.y);c.lineTo(f.x,f.y-1);c.stroke();
   c.strokeStyle=C.navy;c.lineWidth=2.9;c.beginPath();c.moveTo(hip.x,hip.y);c.lineTo(mid.x,mid.y);c.stroke();         // 반바지
   c.strokeStyle=C.white;c.lineWidth=2;c.beginPath();c.moveTo(f.x,f.y-1.3);c.lineTo(f.x,f.y-.3);c.stroke();          // 흰 양말
   c.strokeStyle=C.white;c.lineWidth=2.2;c.beginPath();c.moveTo(f.x-.2,f.y-.1);c.lineTo(f.x+.9,f.y+.25);c.stroke();   // 흰 운동화
   c.strokeStyle=C.shoeLine;c.lineWidth=.35;c.beginPath();c.moveTo(f.x-.6,f.y+.75);c.lineTo(f.x+1.6,f.y+.9);c.stroke();
  }
 }
 // 여학생 긴 머리(머리 뒤쪽 · 어깨까지) — 몸보다 먼저 그려 등 뒤로 보이게
 if(girl){c.fillStyle=C.hair;c.beginPath();c.moveTo(-2.9,-19.5);c.quadraticCurveTo(-3.6,-15.6,-2.6,-14.2);c.lineTo(2.6,-14.2);c.quadraticCurveTo(3.6,-15.6,2.9,-19.5);c.closePath();c.fill();}
 // 몸통
 const sh=girl?2.2:2.6,flare=girl?4.4:5;
 const body=c.createLinearGradient(-4,0,4,0);body.addColorStop(0,C.navyDark);body.addColorStop(.45,C.navyLight);body.addColorStop(1,C.navy);
 c.fillStyle=body;c.beginPath();c.moveTo(-sh,-16);c.quadraticCurveTo(-flare,-13,-3.2,-8);c.quadraticCurveTo(0,-7,3.2,-8);c.quadraticCurveTo(flare*.8,-13,sh,-16);c.closePath();c.fill();
 if(jacket){
  c.strokeStyle=C.cream;c.lineWidth=.55;c.beginPath();c.moveTo(-3.1,-8.7);c.quadraticCurveTo(0,-7.8,3.1,-8.7);c.stroke();   // 밑단 줄무늬 립
  c.strokeStyle=C.navyDark;c.lineWidth=.4;c.beginPath();c.moveTo(-3.1,-9.3);c.quadraticCurveTo(0,-8.4,3.1,-9.3);c.stroke();
  c.strokeStyle=C.cream;c.lineWidth=.7;c.beginPath();c.moveTo(-1,-16);c.lineTo(0,-14.8);c.lineTo(1,-16);c.stroke();            // 목 립
  c.strokeStyle=C.cream;c.lineWidth=.55;c.beginPath();c.arc(1.5,-12.9,.75,.6,Math.PI*2-.6);c.stroke();                       // 왼가슴 C
  c.strokeStyle=C.navyDark;c.lineWidth=.25;c.beginPath();c.moveTo(0,-14.8);c.lineTo(0,-8.4);c.stroke();                      // 앞여밈
 }else{
  c.fillStyle=C.white;c.beginPath();c.moveTo(-1.6,-16.1);c.lineTo(0,-14.3);c.lineTo(1.6,-16.1);c.lineTo(.9,-16.2);c.lineTo(0,-15.1);c.lineTo(-.9,-16.2);c.closePath();c.fill();   // 흰 줄 카라
 }
 // 팔: 야구점퍼는 크림 긴소매, 생활복은 남색 반소매 + 맨팔
 for(const s of [-1,1]){
  const top={x:s*3,y:-14},elbow={x:s*3.6+gait*.2,y:-11.4},hand={x:s*4+gait*.35,y:-9.5};
  if(jacket){
   c.strokeStyle=C.cream;c.lineWidth=2;c.beginPath();c.moveTo(top.x,top.y);c.lineTo(elbow.x,elbow.y);c.lineTo(hand.x,hand.y);c.stroke();
   c.strokeStyle=C.navy;c.lineWidth=2.1;c.beginPath();c.moveTo(hand.x-s*.05,hand.y-.6);c.lineTo(hand.x,hand.y-.15);c.stroke();   // 소매 립
  }else{
   c.strokeStyle=C.skin;c.lineWidth=girl?1.6:1.8;c.beginPath();c.moveTo(elbow.x,elbow.y);c.lineTo(hand.x,hand.y);c.stroke();
   c.strokeStyle=C.navy;c.lineWidth=2.2;c.beginPath();c.moveTo(top.x,top.y);c.lineTo(elbow.x,elbow.y);c.stroke();
   c.strokeStyle=C.white;c.lineWidth=.45;c.beginPath();c.moveTo(elbow.x-.9,elbow.y+.15);c.lineTo(elbow.x+.9,elbow.y-.15);c.stroke();   // 소매 끝 흰 줄
  }
  c.fillStyle=C.skin;c.beginPath();c.arc(hand.x,hand.y+.8,.95,0,Math.PI*2);c.fill();
 }
 // 머리
 c.fillStyle=C.skin;c.beginPath();c.ellipse(0,-18.3,2.35,3.2,0,0,Math.PI*2);c.fill();
 c.fillStyle=C.skinShade;c.beginPath();c.ellipse(0,-15.4,1,.45,0,0,Math.PI*2);c.fill();
 c.fillStyle=C.hair;
 if(girl){   // 앞머리 + 정수리
  c.beginPath();c.moveTo(-2.7,-18.2);c.bezierCurveTo(-4.1,-24.3,4.1,-24.3,2.7,-18.2);c.lineTo(1.9,-19.4);c.lineTo(.6,-19);c.lineTo(-.6,-19.5);c.lineTo(-1.9,-19);c.closePath();c.fill();
 }else{      // 짧은 머리(예전 학생 그림의 머리 모양)
  c.beginPath();c.moveTo(-2.6,-18.5);c.bezierCurveTo(-4,-24,3.5,-24,2.7,-18.5);c.lineTo(1,-20);c.lineTo(-1.7,-19.8);c.closePath();c.fill();
 }
}
