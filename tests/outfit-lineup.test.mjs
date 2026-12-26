// 옷 10종 정리(2026-09-27, 저장 파일 버전 6)
//   · 공용 영웅 옷 '현장 조끼'(옛 id fieldVest) 폐지 → 옛 저장 파일은 그 학과의 영웅 옷으로 1:1 교환(착용 · 강화 단계 승계)
//   · gymShirt 표시 이름 '생활복 세트', workJacket 표시 이름 '야구점퍼 세트'(id 그대로)
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {ITEMS,RARITY_ORDER,addItem,equipItem,shopStock,itemLevel} from '../src/inventory.js';
import {createState} from '../src/state.js';
import {UI} from '../src/ui.js';
import {handleAction} from '../src/actions.js';
import {SaveService,LocalSaveRepository,validateState} from '../src/save.js';
import {SAVE_VERSION,RETIRED_ARMOR,HERO_ARMOR,replaceRetiredArmor,migrateSave} from '../src/save-migration.js';
import {allGearIds,refreshAdminBag} from '../src/admin-mode.js';
import {DEPARTMENT_GEAR} from '../src/growth.js';
import {OUTFITS} from '../src/outfits.js';

const DEPTS=['architecture','machine','electric','civil'];
const OLD_NAMES=['체육복 상의','실습 작업복','현장 조끼'];
const fresh=(dept='machine')=>{const s=createState(dept);s.monsters=[];s.drops=[];s.npcs=[];s.balls=[];s.effects=[];return s;};
const wear=(s,id)=>{if(!s.inventory.some(e=>e.id===id))addItem(s,id);equipItem(s,s.inventory.findIndex(e=>e.id===id));return s;};
function fakeUI(){return Object.assign(Object.create(UI.prototype),{html:'',toasts:[],show(h){this.view=null;this.html=h;},toast(t){this.toasts.push(t);},close(){this.view=null;}});}
function fakeGame(s){return {state:s,ui:fakeUI(),running:true,keys:{clear(){}},save(){return true;}};}
const armours=()=>Object.entries(ITEMS).filter(([,it])=>it.type==='gear'&&it.slot==='armor');
function store(){const mem=new Map();return {mem,svc:new SaveService(new LocalSaveRepository({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)}))};}
// 현장 조끼가 있던 시절(버전 5) 저장 파일을 그대로 흉내 낸다(정의가 없으므로 가방에 직접 넣는다).
function legacyV5(dept,edit){
 const s=fresh(dept);s.version=5;edit(s);
 const {mem,svc}=store();mem.set(`chungju-school-week:v1:${s.slot}`,JSON.stringify({savedAt:'2026-09-27',state:s}));
 return {svc,mem,slot:s.slot,raw:s};
}
// 화면 여러 곳을 한 번에 그려 HTML 을 모은다: 가방 전체 · 옷 탭, 수위실 구매(옷) · 판매(옷), J 나의 장비(강화 카드 포함).
function allScreens(s){
 const ui=fakeUI(),out=[];
 ui.inventory(s,'all');out.push(ui.html);ui.inventory(s,'armor');out.push(ui.html);
 const game=fakeGame(s);handleAction(game,'shop','');game.ui.shop?.(s);
 handleAction(game,'shop-tab','armor');handleAction(game,'shop-sell-tab','armor');out.push(game.ui.html);
 ui.gear(s);out.push(ui.html);
 return out.join('\n');
}

test('1 · there are exactly 10 armour items: 보통 1 + 희귀 1 + 영웅 4 + 레전드 4',()=>{
 const list=armours();
 assert.equal(list.length,10);
 const by=r=>list.filter(([,it])=>it.rarity===r).map(([id])=>id).sort();
 assert.deepEqual(by('보통'),['gymShirt']);
 assert.deepEqual(by('희귀'),['workJacket']);
 assert.deepEqual(by('영웅'),['arcJacket','draftMantle','servoVest','strataCoat']);
 assert.deepEqual(by('레전드'),DEPTS.map(d=>`${d}-armor`).sort());
 assert.deepEqual(list.map(([,it])=>it.rarity).filter(r=>!RARITY_ORDER.includes(r)),[]);
 assert.deepEqual(list.map(([id])=>id).sort(),Object.keys(OUTFITS).sort(),'옷 10종 모두 Revision 70 레시피가 있다');
});

test('2 · 3 · the common set is 생활복 세트 and the rare set is 야구점퍼 세트, with their old ids',()=>{
 assert.equal(ITEMS.gymShirt.name,'생활복 세트');assert.equal(ITEMS.gymShirt.rarity,'보통');assert.equal(ITEMS.gymShirt.defense,2);
 assert.equal(ITEMS.workJacket.name,'야구점퍼 세트');assert.equal(ITEMS.workJacket.rarity,'희귀');assert.equal(ITEMS.workJacket.defense,4);
});

test('4 · 5 · the old names 체육복 상의 · 실습 작업복 · 현장 조끼 appear in no item and no screen',()=>{
 for(const [id,it] of Object.entries(ITEMS))for(const old of OLD_NAMES){
  assert.ok(!it.name.includes(old),`${id} name`);assert.ok(!String(it.description).includes(old),`${id} description`);
 }
 const s=fresh();for(const id of ['gymShirt','workJacket','draftMantle','machine-armor'])addItem(s,id);
 wear(s,'workJacket');addItem(s,'shopPoint',30);
 const html=allScreens(s);
 for(const old of OLD_NAMES)assert.ok(!html.includes(old),old);
 for(const now of ['생활복 세트','야구점퍼 세트'])assert.ok(html.includes(now),now);
 // 코드에서도 옛 표시 이름 문자열이 사라졌다(옛 id 는 저장 파일 교환 코드에만 남는다)
 const dir=new URL('../src/',import.meta.url);
 for(const file of readdirSync(dir).filter(f=>f.endsWith('.js'))){
  const text=readFileSync(new URL(file,dir),'utf8');
  for(const old of ['체육복 상의','실습 작업복'])assert.ok(!text.includes(old),`${file}: ${old}`);
  if(file!=='save-migration.js')assert.ok(!text.includes('fieldVest'),`${file}: fieldVest`);
 }
});

test('6 · the 생활복 description matches the navy polo + shorts look',()=>{
 const d=ITEMS.gymShirt.description;
 for(const word of ['남색','카라티','반바지','받는 피해 -2'])assert.ok(d.includes(word),word);
 for(const word of ['체육복','기름','작업복'])assert.ok(!d.includes(word),word);
});

test('7 · the 야구점퍼 description names the jacket, C logo, 1979 and navy slacks',()=>{
 const d=ITEMS.workJacket.description;
 for(const word of ['야구점퍼','C 로고','1979','남색 슬랙스','받는 피해 -4'])assert.ok(d.includes(word),word);
 for(const word of ['기름','작업복','얼룩'])assert.ok(!d.includes(word),word);
});

test('8 · 9 · 10 · the field vest is gone from new games, the shop, the bag, admin mode and rewards',()=>{
 assert.equal(Object.hasOwn(ITEMS,RETIRED_ARMOR),false);assert.equal(RETIRED_ARMOR,'fieldVest');
 const s=fresh();
 assert.equal(s.inventory.some(e=>e.id===RETIRED_ARMOR),false);assert.equal(s.armor,null);
 assert.equal(shopStock().some(it=>it.id===RETIRED_ARMOR||it.name==='현장 조끼'),false);
 assert.deepEqual(shopStock().filter(it=>it.slot==='armor').map(it=>it.id).sort(),['architecture-armor','civil-armor','electric-armor','gymShirt','machine-armor','workJacket']);
 assert.equal(allGearIds().includes(RETIRED_ARMOR),false);
 const admin=fresh();refreshAdminBag(admin);
 assert.equal(admin.inventory.filter(e=>ITEMS[e.id]?.slot==='armor').length,10,'관리자 모드 가방의 옷도 10종');
 assert.ok(!allScreens(admin).includes('현장 조끼'));
 for(const list of Object.values(DEPARTMENT_GEAR))assert.equal(list.includes(RETIRED_ARMOR),false);
 assert.equal(addItem(fresh(),RETIRED_ARMOR),false,'옛 id 로는 가방에 넣을 수 없다');
});

test('11 · 12 · an old save swaps every field vest for its own department hero clothes, still worn',()=>{
 for(const dept of DEPTS){
  const {svc,slot}=legacyV5(dept,s=>{
   s.inventory=[{id:'boxingGlove',quantity:1},{id:RETIRED_ARMOR,quantity:1},{id:'shopPoint',quantity:3}];
   s.equipment='boxingGlove';s.armor=RETIRED_ARMOR;
  });
  const s=svc.load(slot);
  assert.equal(s.version,SAVE_VERSION);assert.equal(SAVE_VERSION,8);
  assert.deepEqual(s.inventory.map(e=>e.id),['boxingGlove',HERO_ARMOR[dept],'shopPoint'],'같은 칸에서 1:1 교환, 환급 없음');
  assert.equal(s.armor,HERO_ARMOR[dept],'착용 유지');
  assert.equal(ITEMS[s.armor].rarity,'영웅');assert.equal(s.inventory.find(e=>e.id==='shopPoint').quantity,3);
  assert.match(s.flags.retiredArmorNotice,/현장 조끼 1벌을 .+\(으\)로 바꿨습니다/);
 }
 assert.deepEqual(HERO_ARMOR,{architecture:'draftMantle',machine:'servoVest',electric:'arcJacket',civil:'strataCoat'});
 for(const [dept,id] of Object.entries(HERO_ARMOR))assert.equal(DEPARTMENT_GEAR[dept][1],id,'탐방 보상 영웅 옷과 같은 id');
});

test('13 · the enhancement level moves to the hero clothes (전기전자과 현장 조끼 +3 착용 → 아크 +3 착용)',()=>{
 const {svc,slot}=legacyV5('electric',s=>{s.inventory=[{id:RETIRED_ARMOR,quantity:1}];s.armor=RETIRED_ARMOR;s.flags[`upgrade:${RETIRED_ARMOR}`]=3;});
 const s=svc.load(slot);
 assert.equal(s.armor,'arcJacket');assert.equal(itemLevel(s,'arcJacket'),3);
 assert.equal(Object.hasOwn(s.flags,`upgrade:${RETIRED_ARMOR}`),false,'옛 flag 는 지운다');
 const ui=fakeUI();ui.gear(s);assert.match(ui.html,/아크 절연 재킷 \+3/);
});

test('14 · when the hero clothes already have a level, the higher one is kept',()=>{
 const cases=[[3,2,3],[3,4,4],[0,2,2],[5,5,5]];
 for(const [vest,hero,want] of cases){
  const {svc,slot}=legacyV5('architecture',s=>{
   s.inventory=[{id:RETIRED_ARMOR,quantity:1},{id:'draftMantle',quantity:1}];s.armor=RETIRED_ARMOR;
   s.flags[`upgrade:${RETIRED_ARMOR}`]=vest;s.flags['upgrade:draftMantle']=hero;
  });
  const s=svc.load(slot);
  assert.equal(itemLevel(s,'draftMantle'),want,`${vest} vs ${hero}`);
  assert.deepEqual(s.inventory.map(e=>e.level||0).sort(),want?[0,want]:[0,0],'단계는 한 벌에만');
  assert.equal(s.inventory.filter(e=>e.id==='draftMantle').length,2,'1:1 교환 — 원래 영웅 옷도 그대로');
  assert.equal(s.armor,'draftMantle');
 }
 // 강화 단계만 남아 있던(조끼는 판 뒤) 경우도 옮기고, 잘못된 값은 버린다
 const r=Object.assign(fresh('civil'),{version:5});r.flags[`upgrade:${RETIRED_ARMOR}`]=2;replaceRetiredArmor(r);
 assert.equal(r.flags['upgrade:strataCoat'],2);
 const bad=Object.assign(fresh('civil'),{version:5});bad.flags[`upgrade:${RETIRED_ARMOR}`]=-1;replaceRetiredArmor(bad);
 assert.equal(Object.hasOwn(bad.flags,'upgrade:strataCoat'),false);assert.equal(Object.hasOwn(bad.flags,`upgrade:${RETIRED_ARMOR}`),false);
});

test('15 · 16 · the swap runs once, before validation, and survives save → load',()=>{
 const raw=Object.assign(fresh('machine'),{version:5});raw.inventory=[{id:RETIRED_ARMOR,quantity:1}];raw.armor=RETIRED_ARMOR;
 assert.throws(()=>validateState(structuredClone(raw),raw.slot),'옛 id 는 검증 전에 바꿔야 한다');
 const {svc,slot}=legacyV5('machine',s=>{
  s.inventory=[{id:RETIRED_ARMOR,quantity:1}];s.armor=RETIRED_ARMOR;s.flags[`upgrade:${RETIRED_ARMOR}`]=4;
  s.drops=[{id:'d1',itemId:RETIRED_ARMOR,quantity:1,x:1,y:1,scene:'campus'}];
  s.growth={xp:0,granted:[RETIRED_ARMOR],pending:[]};
 });
 const once=svc.load(slot);
 assert.equal(once.drops[0].itemId,'servoVest');assert.deepEqual(once.growth.granted,['servoVest']);
 assert.match(once.flags.retiredArmorNotice,/2벌/,'가방 1 + 바닥 1');
 delete once.flags.retiredArmorNotice;svc.save(once);
 const twice=svc.load(slot);
 assert.deepEqual(twice,once);assert.equal(twice.version,8);assert.equal(itemLevel(twice,'servoVest'),4);
 assert.equal(twice.flags.retiredArmorNotice,undefined,'두 번째 불러오기에서는 아무것도 바뀌지 않는다');
 // 버전 6 파일은 건드리지 않는다
 const now=fresh('machine');now.flags[`upgrade:${RETIRED_ARMOR}`]=3;
 assert.deepEqual(replaceRetiredArmor(now),{swapped:0,to:null});assert.equal(now.flags[`upgrade:${RETIRED_ARMOR}`],3);
 assert.equal(migrateSave(fresh()).version,8);
});

test('the swap notice is shown once on load and then forgotten',()=>{
 const {svc,slot}=legacyV5('civil',s=>{s.inventory=[{id:RETIRED_ARMOR,quantity:1}];s.armor=RETIRED_ARMOR;});
 const game=fakeGame(null);game.saves=svc;game.admin=false;game.start=st=>{game.state=st;};game.save=()=>svc.save(game.state);
 handleAction(game,'loadslot',String(slot));
 assert.equal(game.state.armor,'strataCoat');
 assert.ok(game.ui.toasts.some(t=>/현장 조끼 1벌을 지층 수호 작업복\(으\)로 바꿨습니다/.test(t)),game.ui.toasts.join('|'));
 assert.equal(game.state.flags.retiredArmorNotice,undefined);
});

test('a v4 file with an over-max vest level ends up capped on the hero clothes',()=>{
 const s=fresh('electric');s.version=4;s.inventory=[{id:RETIRED_ARMOR,quantity:1}];s.armor=RETIRED_ARMOR;s.flags[`upgrade:${RETIRED_ARMOR}`]=9;
 const {mem,svc}=store();mem.set(`chungju-school-week:v1:${s.slot}`,JSON.stringify({savedAt:'x',state:s}));
 const loaded=svc.load(s.slot);
 assert.equal(loaded.armor,'arcJacket');assert.equal(itemLevel(loaded,'arcJacket'),5);assert.equal(loaded.version,8);
});
