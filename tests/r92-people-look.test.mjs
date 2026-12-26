// Revision 92 · 학생 F = 말풍선 한 줄, 학교생활 일지 없음, 보스전 학생 응원, 학생 남/여 + 생활복/야구점퍼, 갈색은 교사만.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createState} from '../src/state.js';
import {seedNPCs} from '../src/npc.js';
import {interact,nearest} from '../src/interactions.js';
import {STUDENT_LINES,TEACHER_LINES,pickLine,sayLine} from '../src/life-ui.js';
import {studentLook,STUDENT_COLORS,STUDENT_OUTFITS,drawStudent} from '../src/npc-look.js';
import {person} from '../src/actors.js';
import {makeMonster,updateCombat} from '../src/combat.js';
import {prepareBoss} from '../src/boss-combat.js';
const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');

function fakeGame(s){const shown=[];return {state:s,shown,save(){},renderer:{speech:new Map()},ui:{show:h=>shown.push(h),toast(){},header:t=>t}};}

test('1 · F on a student / council senior / 학생부 선생님 shows one short line above the head — no window, no record',()=>{
 const s=createState('machine');seedNPCs(s);const g=fakeGame(s);
 for(const id of ['min','seo','senior','prefect','teacher','guard']){
  const n=s.npcs.find(n=>n.id===id);Object.assign(s.player,{x:n.x+2,y:n.y});n.scene=s.scene;
  const before=JSON.stringify(s);interact(s,{...n,type:'npc',distance:2},g);
  assert.equal(JSON.stringify(s),before,id+' 는 상태(친밀도 · 숙련 · 깃발)를 바꾸지 않는다');
  const b=g.renderer.speech.get(id);assert.ok(b&&b.left>0,id+' 말풍선');
  assert.ok((['teacher','guard'].includes(id)?TEACHER_LINES:STUDENT_LINES).includes(b.text),id);
 }
 assert.equal(g.shown.length,0,'창이 뜨지 않는다');
});
test('2 · ten lines each, teachers speak as teachers, no immediate repeats',()=>{
 assert.equal(STUDENT_LINES.length,10);assert.equal(TEACHER_LINES.length,10);
 assert.ok(STUDENT_LINES.includes('안녕, 좋은 아침이야.')&&TEACHER_LINES.includes('요즘 학교생활은 어때?'));
 const t={id:'x',role:'teacher'};let prev=null;for(let i=0;i<50;i++){const l=pickLine(t,()=>.05);assert.notEqual(l,prev);prev=l;}
});
test('3 · quest teachers keep their windows; 학교생활 일지 is gone from the menu and actions',()=>{
 assert.doesNotMatch(src('index.html'),/data-action="journal"|학교생활 일지/);
 assert.doesNotMatch(src('src/actions.js'),/showJournal|case 'journal'/);
 assert.doesNotMatch(src('src/life-ui.js'),/showJournal|life-journal|showFriend/);
 assert.match(src('src/interactions.js'),/showTourNPC\(game,target\)\)sayLine/);
});
test('4 · Friday: students support the boss fight without any relationship requirement; ending lists no friends',()=>{
 const s=createState('machine');seedNPCs(s);s.day=4;s.time=860;s.scene='campus';
 const boss=makeMonster('boss',640,240);prepareBoss(s,boss);s.monsters=[boss];
 for(const n of s.npcs){n.scene=n.role==='student'?'campus':'gone';n.x=650;n.y=250;}
 Object.assign(s.player,{x:640,y:300,hp:50});const hp=boss.hp;
 updateCombat(s,.02,()=>{});assert.ok(boss.hp<hp||s.player.hp>50,'친밀도 0 인 학생도 지원한다');
 assert.doesNotMatch(src('src/main.js'),/함께한 친구들/);
});
test('5 · students: boys and girls per the agreed names, both outfits appear for both genders, stable per person',()=>{
 const boys=['min','jun','ji','do','senior','mate-1','mate-2'],girls=['seo','ha','yu','su','prefect','rival-1','rival-2'];
 for(const id of boys)assert.equal(studentLook({id}).gender,'m',id);
 for(const id of girls)assert.equal(studentLook({id}).gender,'f',id);
 for(const g of [boys,girls])for(const o of STUDENT_OUTFITS)assert.ok(g.some(id=>studentLook({id}).outfit===o),o);
 assert.deepEqual(studentLook({id:'min'}),studentLook({id:'min'}));
 assert.deepEqual([...STUDENT_OUTFITS].sort(),['gymShirt','workJacket']);
});
// 그리기 기록용 가짜 캔버스: 칠한 색을 모두 모은다.
function recorder(){
 const used=new Set(),grad=()=>({addColorStop:(_,c)=>used.add(c)});
 const c=new Proxy({},{get(t,k){if(k==='used')return used;if(k==='createLinearGradient'||k==='createRadialGradient')return grad;if(k in t)return t[k];return ()=>{};},
  set(t,k,v){if((k==='fillStyle'||k==='strokeStyle')&&typeof v==='string')used.add(v.toLowerCase());t[k]=v;return true;}});
 return c;
}
const isBrown=hex=>{const m=/^#([0-9a-f]{6})/.exec(hex);if(!m)return false;const v=parseInt(m[1],16),r=v>>16,g=v>>8&255,b=v&255;
 const max=Math.max(r,g,b),min=Math.min(r,g,b);if(max-min<25)return false;let h;if(max===r)h=((g-b)/(max-min))*60;else if(max===g)h=(2+(b-r)/(max-min))*60;else h=(4+(r-g)/(max-min))*60;h=(h+360)%360;
 return h>=15&&h<=50&&max<200;};   // 어두운 주황~노랑 기운 = 갈색(밝은 피부색 · 크림은 제외)
test('6 · only teachers wear brown: student drawing uses no brown, teacher drawing still does',()=>{
 for(const id of ['min','seo','jun','prefect','rival-1']){const c=recorder();drawStudent(c,{id},0);
  const brown=[...c.used].filter(isBrown);assert.deepEqual(brown,[],id);}
 for(const v of Object.values(STUDENT_COLORS))assert.equal(isBrown(v.toLowerCase()),false,v);
 const draw=(n)=>{const c=recorder();const d={c,p:()=>({x:0,y:0}),ellipse(){}};person(d,{x:0,y:0,...n},0);return [...c.used];};
 assert.ok(draw({id:'teacher',role:'teacher'}).some(isBrown),'선생님은 갈색 옷');
 for(const role of ['student','council'])assert.deepEqual(draw({id:'min',role}).filter(isBrown),[],role);
});
