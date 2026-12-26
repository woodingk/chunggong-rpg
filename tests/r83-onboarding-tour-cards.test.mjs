// Revision 83 · 초보 플레이어 UX — 탐방 안내 4×2 카드 · 하단 버튼 제거 · 퀵 메뉴 단축키 · 새 게임 게임 안내
// 번호는 요청서의 테스트 1 ~ 21.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createState} from '../src/state.js';
import {UI} from '../src/ui.js';
import {handleAction} from '../src/actions.js';
import {showTourJournal,completeTour,tourCardNote} from '../src/tours.js';
import {TOUR_PLACES,tourCount} from '../src/tour-data.js';
import {MENU_HOTKEYS,hotkeyAction,hotkeyLabel,CONTROL_GROUPS} from '../src/controls.js';
import {progression} from '../src/growth.js';
import {ITEMS} from '../src/inventory.js';
import {SaveService,LocalSaveRepository} from '../src/save.js';
import {scheduleForDay} from '../src/clock.js';import {DAYS} from '../src/ui.js';

const src=f=>readFileSync(new URL(`../${f}`,import.meta.url),'utf8');
const css=src('styles.css'),html=src('index.html');
function fakeUI(){
 const ui=Object.assign(Object.create(UI.prototype),{html:'',toasts:[],classes:new Set(),
  show(h){this.view=null;this.html=h;this.dialog.open=true;this.classes.delete('wide');this.classes.delete('keys-intro');this.classes.delete('game-intro');},
  toast(t){this.toasts.push(t);},close(){this.view=null;this.dialog.open=false;},banner(){},header:t=>`<div class="dialogtop"><h2>${t}</h2><button data-action="close">닫기</button></div>`,title(){this.titled=true;}});
 ui.dialog={open:false,classList:{add:c=>ui.classes.add(c),remove:(...c)=>c.forEach(x=>ui.classes.delete(x)),toggle(){}}};
 return ui;
}
function fakeGame(s){const mem=new Map();return {state:s,ui:fakeUI(),running:true,keys:{clear(){}},selected:s.department,admin:false,
 saves:new SaveService(new LocalSaveRepository({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)})),save(){this.saves.save(this.state);return true;},emit(){},
 start(st){this.state=st;this.running=true;this.ui.close();}};}
const cards=h=>[...h.matchAll(/<li class="tour-card( done)?" data-place="([a-z]+)">[\s\S]*?<\/li>/g)].map(m=>({done:!!m[1],id:m[2],html:m[0]}));

// ── 탐방 안내 ─────────────────────────────────────────
test('1 · 2 · the tour guide opens (T / quick menu) and lists all eight places as cards',()=>{
 const g=fakeGame(createState('civil'));handleAction(g,'tour-journal');
 assert.match(g.ui.html,/충주공고 탐방 안내/);
 const c=cards(g.ui.html);assert.deepEqual(c.map(x=>x.id),TOUR_PLACES.map(p=>p.id));assert.equal(c.length,8);
 for(const p of TOUR_PLACES)assert.ok(c.find(x=>x.id===p.id).html.includes(p.name));
});
test('3 · desktop layout is 4 columns × 2 rows in a wide dialog; 2 columns then 1 on narrow screens',()=>{
 const g=fakeGame(createState('civil'));showTourJournal(g);assert.ok(g.ui.classes.has('wide'));
 assert.match(css,/\.tour-grid\{[^}]*grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
 assert.match(css,/@media\(max-width:900px\)\{\.tour-grid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}\}/);
 assert.match(css,/@media\(max-width:460px\)\{\.tour-grid\{grid-template-columns:1fr\}/);
 assert.match(css,/dialog\.wide\{width:min\(1060px,calc\(100vw - 32px\)\)\}/);
});
test('4 · compact enough for one screen: each card carries only name, state and one short line',()=>{
 const g=fakeGame(createState('civil'));showTourJournal(g);
 for(const c of cards(g.ui.html)){assert.equal((c.html.match(/<small>/g)||[]).length,1);assert.equal((c.html.match(/<strong>/g)||[]).length,1);}
 assert.equal(tourCardNote(TOUR_PLACES.find(p=>p.id==='electric')),'과부장 선생님 · 교육과정 안내 및 확인 문제 3개');
 assert.equal(tourCardNote(TOUR_PLACES.find(p=>p.id==='career')),'취업지원 상담선생님 · 시설 안내');
 assert.match(css,/\.tour-card\{[^}]*min-height:104px/);
});
test('5 · incomplete cards say 미완료, completed cards say ✓ 완료 with a light highlight',()=>{
 const s=createState('civil');s.quests.homeroom=true;completeTour(s,'gym');const g=fakeGame(s);showTourJournal(g);
 for(const c of cards(g.ui.html)){assert.equal(c.done,c.id==='gym');assert.match(c.html,c.id==='gym'?/✓ 완료/:/>미완료</);}
 assert.match(css,/\.tour-card\.done\{background:#f1f6ee;border-color:#b9cfbf\}/);
});
test('6 · summary and cards read the real tour record',()=>{
 for(const n of [0,3,8]){const s=createState('machine');s.quests.homeroom=true;TOUR_PLACES.slice(0,n).forEach(p=>completeTour(s,p.id));
  const g=fakeGame(s);showTourJournal(g);const pg=progression(s);
  assert.match(g.ui.html,new RegExp(`학교 탐방 · ${tourCount(s)} / 8 완료`));assert.match(g.ui.html,new RegExp(`${pg.stage} · 탐방 경험치 ${pg.xp}`));
  assert.equal(cards(g.ui.html).filter(c=>c.done).length,n);}
});
test('7 · finishing a tour changes its card the next time the guide opens',()=>{
 const s=createState('architecture');s.quests.homeroom=true;const g=fakeGame(s);showTourJournal(g);
 assert.equal(cards(g.ui.html).find(c=>c.id==='cafeteria').done,false);
 completeTour(s,'cafeteria');showTourJournal(g);assert.equal(cards(g.ui.html).find(c=>c.id==='cafeteria').done,true);assert.match(g.ui.html,/학교 탐방 · 1 \/ 8 완료/);
});
test('8 · states survive save → load',()=>{
 const s=createState('electric',1);s.quests.homeroom=true;completeTour(s,'electric');completeTour(s,'jangseong');
 const g=fakeGame(s);g.save();const l=g.saves.load(1);const h=fakeGame(l);showTourJournal(h);
 assert.deepEqual(cards(h.ui.html).filter(c=>c.done).map(c=>c.id),['electric','jangseong']);
});
test('footer rule line matches the real rewards (2: department clothes · 4: weapon · 8: R) and Q/E unlock through tour proficiency',()=>{
 for(const dept of ['architecture','machine','electric','civil']){
  const s=createState(dept);s.quests.homeroom=true;const g=fakeGame(s);showTourJournal(g);const pg=progression(s);
  assert.match(g.ui.html,new RegExp(`2곳: ${ITEMS[pg.armor].name} · 4곳: ${ITEMS[pg.weapon].name} · 8곳: 전공 통달과 최고 기술\\(R\\)`));
  TOUR_PLACES.slice(0,2).forEach(p=>completeTour(s,p.id));
  assert.ok(s.inventory.some(e=>e.id===pg.armor),'2곳 → 전공 옷');assert.ok(s.proficiencies.combat>=5&&s.proficiencies.life>=10,'2곳이면 Q(전투 5) · E(생활 10) 조건');
  TOUR_PLACES.slice(2,4).forEach(p=>completeTour(s,p.id));assert.ok(s.inventory.some(e=>e.id===pg.weapon),'4곳 → 무기');
  TOUR_PLACES.slice(4).forEach(p=>completeTour(s,p.id));assert.equal(progression(s).ultimate,true,'8곳 → R');
 }
});

// ── 하단 버튼 ─────────────────────────────────────────
test('9 · 10 · 11 · the guide has no 학교 지도 / 성장 확인 / 생활 일지 buttons — only 닫기',()=>{
 const g=fakeGame(createState('civil'));showTourJournal(g);
 for(const a of ['map','skills','journal'])assert.doesNotMatch(g.ui.html,new RegExp(`data-action="${a}"`));
 for(const t of ['학교 지도','성장 확인','생활 일지'])assert.doesNotMatch(g.ui.html,new RegExp(t));
 assert.deepEqual([...g.ui.html.matchAll(/<button[^>]*data-action="([^"]+)"/g)].map(m=>m[1]),['close']);
});
test('12 · the same screens still open from the quick menu',()=>{
 for(const a of ['map','skills']){   // Revision 92: 학교생활 일지(journal)는 없앴다assert.match(html,new RegExp(`<button data-action="${a}">`),a);
  const g=fakeGame(createState('civil'));handleAction(g,a);assert.ok(g.ui.html.length>50,a);}
});

// ── 퀵 메뉴 단축키 ─────────────────────────────────────
test('13 · 15 · only menus with a real key get a keycap; 일지 and 성장과 기록 get none',()=>{
 const buttons=[...html.matchAll(/<nav class="utilities"[\s\S]*?<\/nav>/g)][0][0];
 const actions=[...buttons.matchAll(/data-action="([^"]+)">([^<]+)</g)].map(m=>[m[1],m[2]]);
 const shown=Object.fromEntries(actions.map(([a,label])=>[label,MENU_HOTKEYS[a]?hotkeyLabel(MENU_HOTKEYS[a][0]):null]));
 assert.deepEqual(shown,{'나의 장비':'J','가방':'I','교내 지도':'M','학교 탐방 안내':'T','성장과 기록':null,'명예의 전당':null,'공지':null,'계정':null,'조작키 안내':'H','메뉴':'Esc'});
 // 가짜 문서로 실제 표시 코드를 돌린다
 const made=[];const fakeButtons=actions.map(([a])=>({dataset:{action:a},children:[],title:'',attrs:{},querySelector(){return null;},append(k){this.children.push(k);made.push([a,k.textContent]);},setAttribute(k,v){this.attrs[k]=v;}}));
 const prev=globalThis.document;globalThis.document={createElement:()=>({textContent:'',className:'',setAttribute(){}})};
 try{UI.prototype.markHotkeys.call({},{querySelectorAll:()=>fakeButtons});}finally{globalThis.document=prev;}
 assert.deepEqual(made,[['gear','J'],['inventory','I'],['map','M'],['tour-journal','T'],['help','H'],['menu','Esc']]);
 assert.equal(fakeButtons.some(b=>b.dataset.action==='journal'),false,'학교생활 일지 버튼은 없앴다(Revision 92)');assert.equal(fakeButtons.find(b=>b.dataset.action==='skills').children.length,0);
});
test('14 · the keys shown are the keys main.js actually uses (one shared table)',()=>{
 const main=src('src/main.js');
 assert.match(main,/import \{MENU_HOTKEYS,hotkeyAction\} from '\.\/controls\.js';/);
 assert.match(main,/const menuAction=hotkeyAction\(k\);if\(menuAction\)handleAction\(this,menuAction\);/);
 assert.match(main,/if\(MENU_HOTKEYS\.menu\.includes\(k\)\)\{e\.preventDefault\(\);handleAction\(this,this\.ui\.dialog\.open\?'close':'menu'\)/);
 assert.doesNotMatch(main,/if\(k==='[ijtmh]'\)handleAction/,'옛 개별 키 분기가 남지 않는다');
 assert.deepEqual(['j','i','m','t','h','?','x'].map(hotkeyAction),['gear','inventory','map','tour-journal','help','help',null]);
 // 조작키 안내 표의 메뉴 줄과도 같다
 const menuRows=CONTROL_GROUPS.find(g=>g.title==='메뉴').keys.map(([k])=>k).join(' ');
 for(const keys of Object.values(MENU_HOTKEYS))assert.ok(menuRows.includes(hotkeyLabel(keys[0])),keys[0]);
});
test('16 · keycaps stay on one line (no wrap), small and quiet',()=>{
 assert.match(css,/\.utilities button\{white-space:nowrap;display:inline-flex;align-items:center;gap:6px\}/);
 assert.match(css,/\.utilities kbd\.hotkey\{margin:0;font:700 10px\/16px monospace;min-width:18px;height:18px/);
});

// ── 새 게임 안내 ─────────────────────────────────────────
test('17 · a new game opens the game guide first (not the controls)',()=>{
 const g=fakeGame(createState('machine'));g.selected='civil';let intro=0,controls=0;g.ui.gameIntro=()=>{intro++;};g.ui.controlsIntro=()=>{controls++;};
 handleAction(g,'overwrite','0');assert.equal(intro,1);assert.equal(controls,0);
});
test('18 · the guide is short: title, one lead, three steps, the tour note, one button',()=>{
 const ui=fakeUI();ui.gameIntro();const h=ui.html;
 assert.ok(ui.classes.has('game-intro'));assert.equal(ui.view,'game-intro');
 assert.match(h,/<h1>충주공고, 우리의 일주일<\/h1>/);assert.match(h,/충주공고 탐험 RPG/);
 assert.match(h,/충주공고의 학교생활을 미리 경험해 보세요!/);
 assert.equal((h.match(/<li>/g)||[]).length,3);for(const t of ['① 학교생활','② 방과후 활동','③ 최종 목표'])assert.ok(h.includes(t),t);
 assert.match(h,/학과 탐방에서는 2027학년도 교육과정을 알아보고 간단한 문제 3개를 풀게 됩니다\./);
 assert.equal((h.match(/<button/g)||[]).length,1,'버튼 하나(초점 → Enter)');
 const words=h.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();assert.ok(words.length<560,`글자 ${words.length}`);
});
test('19 · 다음 · 조작키 보기 (and Esc) moves on to the controls panel',()=>{
 const ui=fakeUI();ui.gameIntro();assert.match(ui.html,/data-action="intro-controls">다음 · 조작키 보기/);
 const g=fakeGame(createState('civil'));g.ui.gameIntro();handleAction(g,'intro-controls');assert.ok(g.ui.classes.has('keys-intro'));
 const h=fakeGame(createState('civil'));h.ui.gameIntro();handleAction(h,'close');assert.ok(h.ui.classes.has('keys-intro'),'Esc 로 닫아도 조작키 안내로');
});
test('20 · after the controls panel the game runs',()=>{
 const g=fakeGame(createState('civil'));g.ui.gameIntro();handleAction(g,'intro-controls');handleAction(g,'close');
 assert.equal(g.ui.dialog.open,false);assert.equal(g.running,true);
});
test('21 · loading a save never shows the onboarding; the guide can be reopened from the controls help',()=>{
 const g=fakeGame(createState('civil',2));let intro=0,controls=0;g.ui.gameIntro=()=>{intro++;};g.ui.controlsIntro=()=>{controls++;};
 g.saves.save(createState('civil',2));handleAction(g,'loadslot','2');assert.equal(intro,0);assert.equal(controls,0);
 const ui=fakeUI();ui.help();assert.match(ui.html,/data-action="game-intro">게임 안내 다시 보기/);
 const h=fakeGame(createState('civil'));handleAction(h,'game-intro');assert.equal(h.ui.view,'game-intro');
});
test('the guide wording matches the game: Mon–Fri schedule, go-home choice after school, Friday boss, finish after the boss',()=>{
 assert.deepEqual(DAYS,['월요일','화요일','수요일','목요일','금요일'],'월 ~ 금');for(let d=0;d<5;d++)assert.ok(scheduleForDay(d).length>5);
 const act=src('src/actions.js'),ui=src('src/ui.js'),main=src('src/main.js');
 assert.match(ui,/data-action="go-home">오늘 일과를 마치고 귀가하기/,'방과후에 바로 귀가(다음 날)');
 assert.match(main,/운동장에 공명체가 나타났습니다!/,'금요일 일과 뒤 운동장 보스');
 assert.match(ui,/quiet-ending">게임 종료 · 일주일 마무리하기/,'보스 처치 뒤 마무리');
 assert.match(act,/case 'intro-controls':ui\.controlsIntro\(\);break;/);
});
