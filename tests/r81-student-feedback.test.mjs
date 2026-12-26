// Revision 81 · 학생 플레이 피드백 패치(정확히 6가지) — 요청서의 테스트 1 ~ 50 번호를 그대로 쓴다.
//   1 ~ 10 시작 조작 안내 · 11 ~ 16 아침 조회 뒤 목표 · 17 ~ 28 체력 UI · 29 ~ 41 장비 개체별 강화 · 42 ~ 50 잠자리 드론 R
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createState} from '../src/state.js';
import {UI} from '../src/ui.js';
import {handleAction} from '../src/actions.js';
import {START_CONTROLS,CONTROL_GROUPS} from '../src/controls.js';
import {questGoal,questHint,tourCount,TOUR_PLACES,HOMEROOM_NOTICE,HOMEROOM_DONE} from '../src/tour-data.js';
import {handleTourAction} from '../src/tours.js';
import {HP_WARN,HP_LOW,HP_COLORS,HEAD_BAR,LOW_HP_MESSAGE,hpRatio,hpTone,drawHeadHpBar,lowHpWatch} from '../src/hp-ui.js';
import {CONFIG} from '../src/config.js';
import {ITEMS,addItem,equipItem,itemLevel,entryLevel,wornEntry,weaponStats,playerStats,effectiveItemStats,sellInfo,sellGear,enhanceEquipped,enhanceInfo,setItemLevel,buyItem,syncGear} from '../src/inventory.js';
import {gearStatMultiplier} from '../src/dept-resonance.js';
import {COIN_ID} from '../src/enhancement.js';
import {SaveService,LocalSaveRepository} from '../src/save.js';
import {SAVE_VERSION,migrateSave} from '../src/save-migration.js';
import {makeMonster,attack,updateCombat,provoke,gatherDrops,hitRadius} from '../src/combat.js';
import {interactionCandidates,interact} from '../src/interactions.js';
import {solid,wallSolid,moveBody,furniture,BUILDINGS} from '../src/world.js';
import {CAMPUS_PROPS} from '../src/campus-props.js';
import {SPAWNS} from '../src/simulation.js';
import {ULTIMATES} from '../src/growth.js';
import {markAdminState} from '../src/admin-mode.js';

const src=f=>readFileSync(new URL(`../src/${f}`,import.meta.url),'utf8');
const css=readFileSync(new URL('../styles.css',import.meta.url),'utf8');
const DEPTS=['architecture','machine','electric','civil'];
const store=()=>{const mem=new Map();return {mem,svc:new SaveService(new LocalSaveRepository({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)}))};};

// ── 가짜 화면(필요한 요소만) ───────────────────────────────
function fakeDom(){
 const el=()=>({textContent:'',innerHTML:'',dataset:{},value:0,max:100,hidden:false});
 const panel=el(),hp=Object.assign(el(),{closest:sel=>sel==='.status'?panel:null});
 const els={'#questhint':el(),'#hp':hp,'#hptext':el(),'#toast':el(),'.status':panel};
 return {els,panel,hp,install(){const prev=globalThis.document;globalThis.document={querySelector:q=>els[q]??null,createElement:()=>el()};return ()=>{globalThis.document=prev;};}};
}
function fakeUI(){
 const ui=Object.assign(Object.create(UI.prototype),{html:'',toasts:[],banners:[],classes:new Set(),
  show(h){this.view=null;this.html=h;this.dialog.open=true;},toast(t){this.toasts.push(t);},close(){this.view=null;this.dialog.open=false;this.closed=(this.closed||0)+1;},
  banner(t,x){this.banners.push([t,x]);},header:t=>`<h2>${t}</h2>`});
 ui.dialog={open:false,classList:{add:c=>ui.classes.add(c),remove:(...c)=>c.forEach(x=>ui.classes.delete(x)),toggle(){}}};
 return ui;
}
function fakeGame(s){
 const g={state:s,ui:fakeUI(),running:true,keys:{clear(){}},saves:store().svc,selected:s.department,admin:false,save(){return true;},emit(){},
  start(st){this.state=st;this.running=true;this.ui.close();}};
 return g;
}

// ════ 1 ~ 10 · 시작 조작 안내 ════════════════════════════
test('1 · the start panel lists move / run / interact / attack / Q / R with the real keys',()=>{
 const row=what=>START_CONTROLS.find(r=>r[0]===what);
 assert.deepEqual(row('이동')[1],['W','A','S','D']);
 assert.deepEqual(row('달리기')[1],['Shift']);
 assert.deepEqual(row('상호작용')[1],['F']);
 assert.deepEqual(row('일반 공격')[1],['마우스 좌클릭'],'실제 일반 공격은 좌클릭');
 assert.deepEqual(row('공명 타격')[1],['Q']);
 assert.deepEqual(row('최고 기술')[1],['R']);
});
test('2 · other combat keys (Space dodge, E breath) are on the panel too',()=>{
 assert.deepEqual(START_CONTROLS.find(r=>r[0]==='회피')[1],['Space']);
 assert.deepEqual(START_CONTROLS.find(r=>r[0]==='숨 고르기')[1],['E']);
});
test('3 · "마우스 우클릭 — 바닥의 아이템 습득" is on the panel',()=>{
 const row=START_CONTROLS.find(r=>r[0]==='바닥의 아이템 습득');
 assert.ok(row);assert.deepEqual(row[1],['마우스 우클릭']);
});
test('4 · the right-click binding really picks up floor items (drop needs reach, drop is picked first)',()=>{
 const main=src('main.js');
 assert.match(main,/if\(e\.button===2\)\{const target=this\.interactUnderPointer\(p\);if\(target\)interact\(this\.state,target,this\);/);
 assert.match(main,/const PICK_NEEDS_REACH=new Set\(\['drop','ball'\]\);/);
 assert.match(main,/const PICK_BIAS=\{drop:0,/,'바닥 아이템이 가장 먼저 잡힌다');
});
test('5 · interacting with a floor drop (the right-click target) puts it in the bag',()=>{
 const s=createState('civil');s.monsters=[];s.npcs=[];s.drops=[{id:'d1',itemId:'boxingGlove',quantity:1,x:s.player.x+2,y:s.player.y,scene:s.scene}];
 const target=interactionCandidates(s).find(o=>o.type==='drop');assert.ok(target,'가까운 바닥 아이템이 대상 후보에 있다');
 const g=fakeGame(s);interact(s,target,g);
 assert.equal(s.drops.length,0);assert.equal(s.inventory.filter(e=>e.id==='boxingGlove').length,1);
});
test('6 · every key on the start panel is actually bound in main.js',()=>{
 const main=src('main.js');
 for(const k of ["'w'","'a'","'s'","'d'","'shift'","k==='f'","k==='q'||k==='e'||k==='r'","' '"])assert.ok(main.includes(k),k);
 assert.match(main,/e\.button===0/);assert.match(main,/e\.button===2/);
});
test('7 · a new game shows the panel once; loading a save does not',()=>{
 // Revision 83: 새 게임은 게임 안내가 먼저 뜨고, '다음 · 조작키 보기'(intro-controls)로 이 조작키 안내가 이어진다.
 const g=fakeGame(createState('machine'));g.selected='machine';let shown=0,intro=0;g.ui.controlsIntro=()=>{shown++;};g.ui.gameIntro=()=>{intro++;};
 handleAction(g,'overwrite','1');assert.equal(intro,1);assert.equal(shown,0);handleAction(g,'intro-controls');assert.equal(shown,1);assert.equal(g.state.slot,1);
 const {svc}=store();g.saves=svc;svc.save(createState('civil',2));handleAction(g,'loadslot','2');assert.equal(shown,1,'이어하기에는 다시 띄우지 않는다');
});
test('8 · the panel uses keycaps, a semi-transparent dialog, and its only button closes it (Enter on the focused button)',()=>{
 const ui=fakeUI();ui.controlsIntro();
 assert.ok(ui.classes.has('keys-intro'));
 assert.match(ui.html,/<kbd class="keycap">W<\/kbd>/);assert.match(ui.html,/<kbd class="keycap wide">마우스 우클릭<\/kbd>/);
 const buttons=ui.html.match(/<button[^>]*>/g);assert.equal(buttons.length,1,'show() 는 첫 버튼에 초점 → Enter 로 닫힌다');
 assert.match(buttons[0],/data-action="close"/);assert.match(ui.html,/Enter/);
 assert.match(css,/dialog\.keys-intro\{[^}]*background:#fffdf5e6/,'반투명 배경');
});
test('9 · close (button / Enter / Esc all send "close") closes the panel and the game resumes',()=>{
 const g=fakeGame(createState('electric'));g.ui.controlsIntro();assert.equal(g.ui.dialog.open,true);
 handleAction(g,'close');assert.equal(g.ui.dialog.open,false);
 assert.match(src('main.js'),/if\(MENU_HOTKEYS\.menu\.includes\(k\)\)\{e\.preventDefault\(\);handleAction\(this,this\.ui\.dialog\.open\?'close':'menu'\)/,'Esc → close');assert.match(src('controls.js'),/menu: \['escape'\]/);
 assert.match(src('ui.js'),/this\.dialog\.addEventListener\('cancel',e=>\{e\.preventDefault\(\);this\.action\('close'\);\}\)/);
});
test('10 · it can be viewed again from help (H · ?), which also mentions floor pickup',()=>{
 const flat=CONTROL_GROUPS.flatMap(g=>g.keys).map(r=>r.join(' ')).join('\n');
 assert.match(flat,/우클릭 .*바닥의 아이템 습득/);
 assert.match(src('controls.js'),/help: \['h', '\?'\]/);assert.match(src('main.js'),/const menuAction=hotkeyAction\(k\);if\(menuAction\)handleAction\(this,menuAction\);/);
 const ui=fakeUI();ui.controlsIntro();assert.match(ui.html,/H<\/kbd> 또는 <kbd>\?<\/kbd>/);
});

// ════ 11 ~ 16 · 아침 조회 뒤 목표 ════════════════════════
const at=(time,day=0,homeroom=false,tours=0)=>{const s=createState('civil');s.time=time;s.day=day;s.quests.homeroom=homeroom;TOUR_PLACES.slice(0,tours).forEach(p=>{s.quests.tour[p.id]=true;});return s;};
test('11 · before 08:40 on day one the goal is to wait for homeroom (never 탐방 0/8)',()=>{
 const g=questGoal(at(500));assert.equal(g.stage,'before-homeroom');assert.doesNotMatch(g.goal+g.detail,/탐방 \d/);
});
test('12 · from 08:40 the notice and the goal point to the 1st-year classroom',()=>{
 assert.equal(HOMEROOM_NOTICE,'아침 조회 — 먼저 본관 1학년 교실로 이동하세요.');
 for(const [t,d] of [[520,0],[525,0],[700,0],[495,2]]){const g=questGoal(at(t,d));assert.equal(g.goal,'본관 1학년 교실로 이동');assert.equal(g.stage,'homeroom');}
});
test('13 · finishing homeroom shows the exact completion line and queues the banner',()=>{
 const s=at(525);s.scene='main-2';const g=fakeGame(s);s.npcs=[{id:'homeroom',scene:'main-2',x:s.player.x,y:s.player.y}];g.tourNPC='homeroom';
 assert.equal(handleTourAction(g,'tour-homeroom'),true);
 assert.equal(s.quests.homeroom,true);
 assert.equal(HOMEROOM_DONE,'아침 조회 완료! 이제 학교를 둘러보며 8곳의 탐방 장소를 모두 방문하세요.');
 assert.ok(g.ui.html.includes(HOMEROOM_DONE));assert.ok(g.ui.html.includes('현재 목표: 학교 탐방 0 / 8'));
 assert.deepEqual(g.ui.banners,[[HOMEROOM_DONE,'현재 목표: 학교 탐방 0 / 8']]);
});
test('14 · after homeroom the goal is 학교 탐방 N / 8, always equal to the tour count; later states are unchanged',()=>{
 for(let n=0;n<8;n++){const s=at(700,1,true,n);assert.equal(questGoal(s).goal,`학교 탐방 ${tourCount(s)} / 8`);assert.equal(tourCount(s),n);}
 const done=at(700,2,true,8);assert.equal(questGoal(done).goal,questHint(done));
 const fri=at(900,4,true,3);assert.equal(questGoal(fri).goal,questHint(fri));
 const party=at(900,4,true,8);party.story.bossDefeated=true;assert.equal(questGoal(party).goal,questHint(party));
});
test('15 · a save loaded in any state shows the goal of that state',()=>{
 const {svc}=store();
 for(const [s,want] of [[at(500),'08:40 아침 조회 기다리기'],[at(600,1),'본관 1학년 교실로 이동'],[at(600,1,true,3),'학교 탐방 3 / 8']]){
  svc.save(s);const loaded=svc.load(s.slot);assert.equal(questGoal(loaded).goal,want);
 }
 for(let t=490;t<=1110;t+=20)for(let d=0;d<5;d++)assert.doesNotMatch(questGoal(at(t,d)).goal,/탐방/,'조회 전에는 탐방 수를 먼저 보여주지 않는다');
});
test('16 · the HUD box reads "현재 목표: …" and the 08:40 banner comes from checkMilestones / start',()=>{
 const dom=fakeDom(),undo=dom.install();
 try{const ui=fakeUI();ui.goal(at(530));assert.match(dom.els['#questhint'].innerHTML,/현재 목표: 본관 1학년 교실로 이동/);
  ui.goal(at(700,1,true,2));assert.match(dom.els['#questhint'].innerHTML,/현재 목표: 학교 탐방 2 \/ 8/);}finally{undo();}
 const main=src('main.js');
 assert.match(main,/checkMilestones\(\)\{const s=this\.state;if\(!s\.quests\.homeroom&&!\(s\.day===0&&s\.time<520\)&&!s\.flags\.homeroomNotice\)\{s\.flags\.homeroomNotice=true;this\.homeroomBanner\(\);\}/);
 assert.match(main,/homeroomBanner\(\)\{this\.emit\(HOMEROOM_NOTICE\);this\.ui\.banner\(HOMEROOM_NOTICE,/);
 assert.match(main,/if\(!state\.quests\.homeroom&&!\(state\.day===0&&state\.time<520\)\)this\.homeroomBanner\(\);/,'조회 전 상태로 불러오면 다시 알린다');
});

// ════ 17 ~ 28 · 체력 UI ═════════════════════════════════
test('17 · colour bands: >60% normal, 30–60% warning, ≤30% red',()=>{
 assert.equal(HP_WARN,.6);assert.equal(HP_LOW,.3);
 const t=r=>hpTone(r);
 assert.equal(t(1),'ok');assert.equal(t(.61),'ok');assert.equal(t(.6),'warn');assert.equal(t(.45),'warn');assert.equal(t(.31),'warn');assert.equal(t(.3),'low');assert.equal(t(.05),'low');
 assert.equal(HP_COLORS.low.toLowerCase(),'#e0524a');
});
test('18 · the ratio is the same HP source (player.hp / player.maxHp), clamped',()=>{
 assert.equal(hpRatio({hp:50,maxHp:100}),.5);assert.equal(hpRatio({hp:30,maxHp:120}),.25);assert.equal(hpRatio({hp:130,maxHp:100}),1);assert.equal(hpRatio({hp:-3,maxHp:100}),0);
});
function recorder(){const calls=[];const c={fillStyle:'',save(){},restore(){},fillRect(x,y,w,h){calls.push({x,y,w,h,fill:this.fillStyle});}};return {c,calls};}
const proj=(x,y,z)=>({x:x*10,y:y*5-z*CONFIG.zoom});
test('19 · the head bar is filled by the same ratio and coloured by the band',()=>{
 for(const [hp,tone] of [[90,'ok'],[50,'warn'],[20,'low']]){
  const {c,calls}=recorder();const box=drawHeadHpBar(c,proj,{x:10,y:10,hp,maxHp:100});
  assert.equal(box.tone,tone);const fill=calls.at(-1);assert.equal(fill.fill,HP_COLORS[tone]);assert.equal(fill.w,Math.round(HEAD_BAR.width*hp/100));
 }
});
test('20 · the head bar follows the player (projected from the player position)',()=>{
 const a=drawHeadHpBar(recorder().c,proj,{x:10,y:10,hp:80,maxHp:100}),b=drawHeadHpBar(recorder().c,proj,{x:14,y:12,hp:80,maxHp:100});
 assert.equal(b.x-a.x,40);assert.equal(b.y-a.y,10);
});
test('21 · it is small and sits just above the head/helmet, not far away',()=>{
 assert.ok(HEAD_BAR.width<=32&&HEAD_BAR.height<=4);
 const px=HEAD_BAR.z*CONFIG.zoom;assert.ok(px>=48&&px<=66,`발밑에서 ${px}px 위(캐릭터 · 투구 높이 바로 위)`);
});
test('22 · nothing is drawn once HP is 0',()=>{const {c,calls}=recorder();assert.equal(drawHeadHpBar(c,proj,{x:0,y:0,hp:0,maxHp:100}),null);assert.equal(calls.length,0);});
test('23 · the renderer draws it last (above effects) and only while playing',()=>{
 const r=src('renderer.js'),i=r.indexOf('drawHeadHpBar(c,'),fx=r.indexOf("if(e.kind==='hit'){this.damageNumber(e)");
 assert.ok(i>fx&&fx>0,'효과 뒤에 그린다');assert.match(r,/if\(this\.playerHp\)drawHeadHpBar\(c,\(x,y,z\)=>this\.project\(x,y,z\),s\.player\);/);
 assert.ok(src('main.js').includes('this.renderer.playerHp=this.running&&!s.story.ended&&!sportsOn(s);'));
});
test('24 · the HUD bar keeps its place and turns "low" at ≤30%',()=>{
 const dom=fakeDom(),undo=dom.install();
 try{const ui=fakeUI();const s=createState('civil');
  for(const [hp,tone] of [[100,'ok'],[60,'warn'],[31,'warn'],[30,'low'],[5,'low']]){s.player.hp=hp;ui.hpWarning(s);assert.equal(dom.panel.dataset.hp,tone,String(hp));assert.equal(dom.hp.value,hp);assert.equal(dom.hp.max,100);}
 }finally{undo();}
 assert.match(css,/\.status\[data-hp="low"\] progress::-webkit-progress-value\{background:#e0524a\}/);
});
test('25 · one short warning when HP enters the low band — no spam while staying low',()=>{
 const dom=fakeDom(),undo=dom.install();
 try{const ui=fakeUI();const s=createState('civil');
  for(const hp of [80,40,30,25,20,10,28,15])(s.player.hp=hp,ui.hpWarning(s));
  assert.deepEqual(ui.toasts,[LOW_HP_MESSAGE]);
 }finally{undo();}
});
test('26 · recovering above 30% re-arms the warning',()=>{
 const w={warned:false},p={hp:20,maxHp:100};
 assert.equal(lowHpWatch(w,p),true);p.hp=31;assert.equal(lowHpWatch(w,p),false);p.hp=25;assert.equal(lowHpWatch(w,p),true);
});
test('27 · bouncing inside the low band or fainting does not re-arm',()=>{
 const w={warned:false},p={hp:25,maxHp:100};
 assert.equal(lowHpWatch(w,p),true);for(const hp of [29,30,12,0,18])(p.hp=hp,assert.equal(lowHpWatch(w,p),false,String(hp)));
});
test('28 · only a gentle border pulse (reduced-motion: none), no full-screen flash; state resets on start',()=>{
 assert.match(css,/\.status\[data-hp="low"\]\{animation:hp-low-pulse 2\.4s ease-in-out infinite\}/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.status\[data-hp="low"\]\{animation:none;/);
 const block=css.slice(css.indexOf('@keyframes hp-low-pulse'),css.indexOf('@keyframes hp-low-pulse')+200);assert.doesNotMatch(block,/opacity|background/);
 assert.doesNotMatch(css,/(body|#world|#app|main)[^{]*\{[^}]*hp-low/);
 assert.match(src('main.js'),/this\.ui\.lowHp=\{warned:false\};/);
});

// ════ 29 ~ 41 · 장비 개체별 강화 ══════════════════════════
const W='boxingGlove';
function twoCopies(id=W,dept='electric'){const s=createState(dept);addItem(s,id);addItem(s,id);addItem(s,COIN_ID,500);return s;}
const idx=(s,e)=>s.inventory.indexOf(e);
test('29 · two copies of the same weapon are two instances (own uid), both +0',()=>{
 const s=twoCopies();const [A,B]=s.inventory.filter(e=>e.id===W);
 assert.ok(A.uid&&B.uid&&A.uid!==B.uid);assert.equal(entryLevel(A),0);assert.equal(entryLevel(B),0);
});
test('30 · enhancing worn A to +1 leaves B at +0',()=>{
 const s=twoCopies();const [A,B]=s.inventory.filter(e=>e.id===W);equipItem(s,idx(s,A));
 const r=enhanceEquipped(s,'weapon',()=>0);assert.equal(r.success,true);
 assert.equal(entryLevel(A),1);assert.equal(entryLevel(B),0);
});
test('31 · A +3 and B +0: equipping each gives its own stats',()=>{
 const s=twoCopies();const [A,B]=s.inventory.filter(e=>e.id===W);equipItem(s,idx(s,A));
 for(let i=0;i<3;i++)enhanceEquipped(s,'weapon',()=>0);assert.equal(entryLevel(A),3);
 const powerA=weaponStats(s).power;
 equipItem(s,idx(s,B));assert.equal(wornEntry(s,'weapon'),B);assert.equal(itemLevel(s,W),0);
 const powerB=weaponStats(s).power;assert.ok(powerA>powerB,`${powerA} > ${powerB}`);
 assert.equal(powerB,effectiveItemStats(W,0).power*gearStatMultiplier(s,W));
 equipItem(s,idx(s,A));assert.equal(weaponStats(s).power,powerA);
});
test('32 · enhancing B while A is +3 changes only B',()=>{
 const s=twoCopies();const [A,B]=s.inventory.filter(e=>e.id===W);setItemLevel(s,W,0);A.level=3;
 equipItem(s,idx(s,B));enhanceEquipped(s,'weapon',()=>0);
 assert.equal(entryLevel(A),3);assert.equal(entryLevel(B),1);assert.equal(enhanceInfo(s,'weapon').uid,B.uid);
});
test('33 · clothes and helmets follow the same per-instance rule',()=>{
 for(const [id,slot] of [['workJacket','armor'],['electric-hero-helmet','helmet']]){
  const s=twoCopies(id);const [A,B]=s.inventory.filter(e=>e.id===id);equipItem(s,idx(s,A));
  enhanceEquipped(s,slot,()=>0);enhanceEquipped(s,slot,()=>0);
  assert.equal(entryLevel(A),2,id);assert.equal(entryLevel(B),0,id);
  const statsA=playerStats(s);equipItem(s,idx(s,B));const statsB=playerStats(s);
  assert.notDeepEqual(statsA,statsB,`${id}: 입은 개체마다 능력치가 다르다`);
 }
});
test('34 · the bag and the sell list tell the copies apart (+level, 착용 중 on the worn one only)',()=>{
 const s=twoCopies();const [A,B]=s.inventory.filter(e=>e.id===W);A.level=3;equipItem(s,idx(s,B));
 const ui=fakeUI();ui.inventory(s,'weapon');
 const rows=ui.html.split('<div class="list-row">').slice(1);
 assert.equal(rows.length,2);assert.match(rows[0],/복싱 글러브 \+3/);assert.doesNotMatch(rows[0],/착용 중/);
 assert.doesNotMatch(rows[1],/복싱 글러브 \+\d/);assert.match(rows[1],/착용 중/);assert.match(rows[1],/>해제</);assert.match(rows[0],/>장착</);
 assert.equal(sellInfo(s,idx(s,A)).level,3);assert.equal(sellInfo(s,idx(s,A)).state,'ready');assert.equal(sellInfo(s,idx(s,B)).state,'equipped');
});
test('35 · save → load keeps each instance, its level and which one is worn',()=>{
 const s=twoCopies();const [A,B]=s.inventory.filter(e=>e.id===W);A.level=3;equipItem(s,idx(s,B));
 const {svc}=store();svc.save(s);const l=svc.load(s.slot);
 const [a,b]=l.inventory.filter(e=>e.id===W);
 assert.equal(l.version,SAVE_VERSION);assert.equal(SAVE_VERSION,8);
 assert.deepEqual([a.uid,a.level,b.uid,b.level??0],[A.uid,3,B.uid,0]);assert.equal(wornEntry(l,'weapon').uid,B.uid);assert.equal(itemLevel(l,W),0);
});
test('36 · selling A (+3) removes only A; B keeps its own level',()=>{
 const s=twoCopies();const [A,B]=s.inventory.filter(e=>e.id===W);A.level=3;B.level=1;equipItem(s,idx(s,B));
 const r=sellGear(s,idx(s,A),W);assert.equal(r.success,true);assert.equal(r.level,3);
 const left=s.inventory.filter(e=>e.id===W);assert.equal(left.length,1);assert.equal(left[0],B);assert.equal(entryLevel(B),1);
});
test('37 · the worn copy cannot be sold, the other copy can',()=>{
 const s=twoCopies();const [A,B]=s.inventory.filter(e=>e.id===W);equipItem(s,idx(s,A));A.level=2;
 assert.equal(sellGear(s,idx(s,A),W).success,false);assert.equal(sellGear(s,idx(s,B),W).success,true);
 assert.equal(s.inventory.filter(e=>e.id===W).length,1);assert.equal(entryLevel(wornEntry(s,'weapon')),2);
});
test('38 · a newly obtained copy (buy / reward) starts at +0',()=>{
 const s=createState('electric');addItem(s,W);s.inventory[0].level=5;equipItem(s,0);
 addItem(s,W);const fresh=s.inventory.filter(e=>e.id===W)[1];assert.equal(entryLevel(fresh),0);assert.notEqual(fresh.uid,s.inventory[0].uid);
 const t=createState('electric');addItem(t,'shopPoint',50);const r=buyItem(t,'badmintonRacket');assert.equal(r.success,true);assert.equal(itemLevel(t,'badmintonRacket'),0);
});
test('39 · picking up a dropped copy does not inherit anyone\'s level',()=>{
 const s=createState('civil');addItem(s,W);s.inventory[0].level=4;equipItem(s,0);s.drops=[{id:'x',itemId:W,quantity:1,x:1,y:1,scene:'campus'}];
 gatherDrops(s,s.drops[0]);const [mine,picked]=s.inventory.filter(e=>e.id===W);
 assert.equal(entryLevel(mine),4);assert.equal(entryLevel(picked),0);
});
test('40 · an old save\'s shared level goes to ONE copy (the worn one, else the first) — never copied to all',()=>{
 const legacy=(worn)=>{const s=createState('machine');s.version=7;s.inventory=[{id:W,quantity:1},{id:W,quantity:1},{id:W,quantity:1},{id:'workJacket',quantity:1}];
  s.equipment=worn===null?null:W;s.armor='workJacket';s.flags['upgrade:'+W]=4;s.flags['upgrade:workJacket']=2;s.flags['upgrade:gone-item']=3;return s;};
 const a=migrateSave(legacy(W));
 assert.deepEqual(a.inventory.filter(e=>e.id===W).map(e=>e.level||0),[4,0,0],'착용 중 → 그 한 개(첫 칸)');
 assert.equal(a.inventory.find(e=>e.id==='workJacket').level,2);assert.equal(a.flags['upgrade:'+W],undefined);assert.equal(a.flags['upgrade:gone-item'],3,'모르는 id 는 그대로');
 const b=migrateSave(legacy(null));assert.deepEqual(b.inventory.filter(e=>e.id===W).map(e=>e.level||0),[4,0,0],'착용 안 함 → 첫 번째 한 개');
 // 이미 개체 단계가 있으면(새 구조) 옛 flag 로 덮어쓰지 않는다
 const c=createState('machine');addItem(c,W);addItem(c,W);c.inventory[1].level=2;c.flags['upgrade:'+W]=5;syncGear(c);
 assert.deepEqual(c.inventory.map(e=>e.level||0),[0,2]);assert.equal(c.flags['upgrade:'+W],undefined);
 const {svc,mem}=store();mem.set('chungju-school-week:v1:0',JSON.stringify({savedAt:'x',state:legacy(W)}));
 const loaded=svc.load(0);assert.equal(loaded.version,8);assert.deepEqual(loaded.inventory.filter(e=>e.id===W).map(e=>e.level||0),[4,0,0]);
});
test('41 · stat order: base → the worn instance\'s enhancement → resonance ×1.05',()=>{
 const s=createState('electric');addItem(s,'electric-hero-weapon');addItem(s,'electric-hero-weapon');addItem(s,'electric-hero-helmet');addItem(s,'arcJacket');
 for(let i=0;i<s.inventory.length;i++)equipItem(s,i);
 const weapons=s.inventory.filter(e=>e.id==='electric-hero-weapon');equipItem(s,idx(s,weapons[0]));weapons[0].level=3;
 const mult=gearStatMultiplier(s,'electric-hero-weapon');assert.ok(mult>1,'학과 공명 1단계 이상');
 assert.equal(weaponStats(s).power,effectiveItemStats('electric-hero-weapon',3).power*mult);
 equipItem(s,idx(s,weapons[1]));assert.equal(weaponStats(s).power,effectiveItemStats('electric-hero-weapon',0).power*mult);
});

// ════ 42 ~ 50 · 잠자리 드론 R ═══════════════════════════
const R=Object.fromEntries(DEPTS.map(d=>[d,ULTIMATES[d].radius]));   // Revision 82: 네 학과 공통 54
function rState(dept,px,py,kind='drone',mx=412,my=268){
 const s=markAdminState(createState(dept));s.npcs=[];s.effects=[];s.drops=[];s.scene='campus';Object.assign(s.player,{x:px,y:py,invulnerable:99});
 const m=makeMonster(kind,mx,my,'campus','t');m.hp=m.maxHp=99999;m.fade=0;s.monsters=[m];return {s,m};
}
const losBlocked=(fn,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);for(let st=2;st<d;st+=2)if(fn({x:a.x+dx/d*st,y:a.y+dy/d*st},'campus',.3))return true;return false;};
// 드론 스폰(412,268) 옆 야외 무대(civil-stage)가 사이에 끼는 자리 — 예전에는 여기서 R 이 0 피해였다.
function stageSpots(){
 const stage=CAMPUS_PROPS.find(o=>o.id==='civil-stage'),drone={x:412,y:268},out=[];
 for(let a=0;a<48;a++)for(const d of [18,22,26,29]){const p={x:drone.x+Math.cos(a/48*Math.PI*2)*d,y:drone.y+Math.sin(a/48*Math.PI*2)*d};
  if(solid(p,'campus',1.6))continue;
  if(losBlocked(solid,p,drone)&&!losBlocked(wallSolid,p,drone))out.push(p);}
 return {stage,out};
}
test('42 · the real cause: a low prop (civil-stage) between you and the hovering drone used to cancel R — now R lands',()=>{
 const {stage,out}=stageSpots();assert.ok(stage&&stage.h<=4,'무릎 높이의 낮은 무대');assert.ok(out.length>=5,`무대에 가리는 자리 ${out.length}곳`);
 for(const dept of DEPTS)for(const p of out){const {s,m}=rState(dept,p.x,p.y);attack(s,'r',{x:1,y:0});assert.ok(m.hp<99999,`${dept} (${p.x.toFixed(1)},${p.y.toFixed(1)})`);}
});
test('43 · all four departments\' R damages a drone anywhere inside their circle in the open',()=>{
 for(const dept of DEPTS)for(let a=0;a<16;a++){
  const d=R[dept]-1,p={x:466+Math.cos(a/16*Math.PI*2)*d,y:252+Math.sin(a/16*Math.PI*2)*d};
  if(solid(p,'campus',1.6)||losBlocked(wallSolid,p,{x:466,y:252}))continue;
  const {s,m}=rState(dept,p.x,p.y,'drone',466,252);attack(s,'r',{x:0,y:1});assert.ok(m.hp<99999,`${dept} ${a}`);
 }
});
test('44 · the drone fix was not a bigger circle: a drone whose body is just outside the circle is still missed',()=>{
 // Revision 81 은 범위를 넓히지 않았다. Revision 82 부터 반경은 네 학과 공통 54, 판정은 원 ↔ 몸체(hitRadius) 겹침.
 for(const dept of DEPTS){const {s,m}=rState(dept,466-(R[dept]+hitRadius(makeMonster('drone',0,0))+.5),252,'drone',466,252);attack(s,'r',{x:1,y:0});assert.equal(m.hp,99999,dept);}
});
test('45 · (Revision 82) R ignores walls too: a drone across a building but inside the drawn circle is hit',()=>{
 // Revision 81 에서는 건물 벽이 R 을 막았다. Revision 82 부터 R 은 '보이는 원 안이면 맞는다' — 원이 건물 위로 그려지므로 시야를 보지 않는다.
 let found=0;
 for(const dept of DEPTS){
  search:for(let y=100;y<=600;y+=4)for(let x=100;x<=700;x+=4)for(const [ox,oy] of [[24,0],[0,24],[17,17]]){
   const p={x,y},q={x:x+ox,y:y+oy};if(solid(p,'campus',1.6)||solid(q,'campus',3))continue;
   if(!losBlocked(wallSolid,p,q))continue;
   const inBuilding=[.25,.5,.75].some(u=>{const t={x:p.x+ox*u,y:p.y+oy*u};return BUILDINGS.some(b=>t.x>b.x&&t.x<b.x+b.w&&t.y>b.y&&t.y<b.y+b.d);});if(!inBuilding)continue;
   const {s,m}=rState(dept,p.x,p.y,'drone',q.x,q.y);attack(s,'r',{x:1,y:0});assert.ok(m.hp<99999,`${dept} ${x},${y}`);found++;break search;
  }
 }
 assert.equal(found,DEPTS.length);
});
test('46 · Q and normal attacks keep the old line-of-sight rule (low props still block them)',()=>{
 const {out}=stageSpots();const p=out[0];
 const {s,m}=rState('civil',p.x,p.y);s.proficiencies.combat=10;attack(s,'q',{x:1,y:0});assert.equal(m.hp,99999,'Q 는 그대로');
 assert.match(src('combat.js'),/if\(kind!=='r'\)for\(let step=2;step<d;step\+=2\)if\(solid\(/,'평타 · 강공격 · Q 는 시야 판정 그대로');
});
test('47 · status rules stay consistent: a flying drone gets the same R status as a ground monster',()=>{
 for(const dept of DEPTS){
  const air=rState(dept,466-10,252,'drone',466,252),ground=rState(dept,466-10,252,'mud',466,252);
  attack(air.s,'r',{x:1,y:0});attack(ground.s,'r',{x:1,y:0});
  assert.ok(air.m.hp<99999&&ground.m.hp<99999);
  assert.deepEqual(Object.keys(air.m.status||{}).sort(),Object.keys(ground.m.status||{}).sort(),dept);
 }
 const civ=rState('civil',456,252,'drone',466,252);attack(civ.s,'r',{x:1,y:0});assert.ok(civ.m.status.root>0,'토목 R: 직접 피해 + 진흙 구속');
});
test('48 · live fight: a provoked drone kiting around its spawn is hit by every R cast inside the circle (4 departments)',()=>{
 for(const dept of DEPTS){let tries=0,hits=0;
  for(const sp of SPAWNS.filter(p=>p.kind==='drone').slice(0,1))for(let k=0;k<8;k++){
   const a=k/8*Math.PI*2,{s,m}=rState(dept,sp.x+Math.cos(a)*24,sp.y+Math.sin(a)*24,'drone',sp.x,sp.y);if(solid(s.player,'campus',1.6))continue;provoke(m);
   for(let i=0;i<300;i++){updateCombat(s,1/60,()=>{});s.player.invulnerable=99;s.player.hp=100;
    const dx=m.x-s.player.x,dy=m.y-s.player.y,d=Math.hypot(dx,dy);if(d>6)moveBody(s.player,dx/d*.45,dy/d*.45,'campus',1.6);
    if(i%30===0&&d<=R[dept]+m.radius&&!losBlocked(wallSolid,s.player,m)){tries++;const hp=m.hp;s.player.rCooldown=0;s.player.attackCooldown=0;attack(s,'r',{x:1,y:0});if(m.hp<hp)hits++;m.hp=99999;delete m.status;}}
  }
  assert.ok(tries>=20,`${dept} ${tries}`);assert.equal(hits,tries,`${dept} ${hits}/${tries}`);
 }
});
test('49 · the hit shows up: damage number and impact effects are pushed for the drone',()=>{
 const {out}=stageSpots();const p=out[0];const {s,m}=rState('electric',p.x,p.y);attack(s,'r',{x:1,y:0});
 assert.ok(s.effects.some(e=>e.kind==='hit'&&e.source==='player'&&e.damage>0));assert.ok(s.effects.some(e=>e.kind==='impact-spark'));
});
test('50 · wallSolid: buildings and the campus edge block, low props and room furniture do not',()=>{
 const stage=CAMPUS_PROPS.find(o=>o.id==='civil-stage');const mid={x:stage.x+stage.w/2,y:stage.y+stage.d/2};
 assert.equal(solid(mid,'campus',.3),true);assert.equal(wallSolid(mid,'campus',.3),false);
 assert.equal(wallSolid({x:-5,y:-5},'campus',.3),true,'캠퍼스 밖');
 const desk=furniture('cafeteria').find(o=>o.type==='bench'&&o.solid);const dm={x:desk.x+desk.w/2,y:desk.y+desk.d/2};   // Revision 102: 학과 건물은 모두 안내도 실내가 되어 옛 실내(급식소 의자)로 본다
 assert.equal(solid(dm,'cafeteria',.3),true);assert.equal(wallSolid(dm,'cafeteria',.3),false);assert.equal(wallSolid({x:.1,y:50},'cafeteria',.3),true,'방 벽');
});
