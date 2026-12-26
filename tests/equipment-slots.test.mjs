import {landAttack as attack} from './attack-test-helper.mjs';
// 2026-09-26 · 장비 5칸 → 3칸(무기·옷·투구). 장갑·신발 폐지와 옛 저장 파일 환급을 검증한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as inventory from '../src/inventory.js';
import {ITEMS,SLOTS,SLOT_LABEL,SLOT_FIELD,addItem,equipItem,equipped,playerStats,weaponStats,shopStock,shopPoints} from '../src/inventory.js';
import {createState} from '../src/state.js';
import {makeMonster} from '../src/combat.js';
import {COMBAT} from '../src/config.js';
import {SaveService,LocalSaveRepository,validateState} from '../src/save.js';
import {RETIRED_GEAR,SAVE_VERSION,retireGlovesAndShoes,LEGACY_REFUND} from '../src/save-migration.js';   // 환급은 폐지 당시 등급가(5·10·15·20)로 고정
import {lootShape} from '../src/loot-art.js';
import {UI} from '../src/ui.js';
import {gearStatMultiplier} from '../src/dept-resonance.js';

const silent=()=>{};
const GLOVES=['workGlove','gripGlove','weldGlove','architecture-gloves','machine-gloves','electric-gloves','civil-gloves'];
const SHOES=['canvasShoes','safetyShoes','trailShoes','architecture-shoes','machine-shoes','electric-shoes','civil-shoes'];
const fresh=()=>{const s=createState('machine');s.monsters=[];s.drops=[];s.npcs=[];s.balls=[];s.effects=[];return s;};
const wear=(s,id)=>{addItem(s,id);return equipItem(s,s.inventory.findIndex(e=>e.id===id));};
function store(){
 const mem=new Map();
 return {mem,svc:new SaveService(new LocalSaveRepository({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)}))};
}
// 장갑·신발이 있던 시절(버전 2)의 저장 파일을 그대로 흉내 낸다. 아이템 정의는 이미 없으므로 가방에 직접 넣는다.
function legacySave(edit){
 const s=fresh();s.version=2;s.gloves=null;s.shoes=null;
 edit(s);
 const {mem,svc}=store();
 mem.set(`chungju-school-week:v1:${s.slot}`,JSON.stringify({savedAt:'2026-09-20',state:s}));
 return {svc,mem,slot:s.slot};
}
const points=s=>s.inventory.filter(e=>e.id==='shopPoint').reduce((n,e)=>n+e.quantity,0);

test('1 · a new game has exactly three equipment slots: weapon, clothes, helmet',()=>{
 assert.deepEqual(SLOTS.map(s=>[s.id,s.slot,s.label]),[['equipment','weapon','무기'],['armor','armor','옷'],['helmet','helmet','투구']]);
 const s=createState('civil');
 assert.equal(s.version,SAVE_VERSION);
 assert.equal(SAVE_VERSION,8,'버전 8 = 장비 개체마다 강화 단계(Revision 81) 이후');
 for(const key of ['gloves','shoes'])assert.equal(Object.hasOwn(s,key),false,`${key} 칸이 새 게임에 없다`);
 assert.deepEqual(equipped(s).map(e=>e.label),['무기','옷','투구']);
 assert.deepEqual(Object.keys(SLOT_FIELD).sort(),['armor','helmet','weapon']);
});

test('2 · the fourteen gloves and shoes are gone from the item list and the shop',()=>{
 assert.deepEqual(Object.keys(RETIRED_GEAR).sort(),[...GLOVES,...SHOES].sort());
 for(const id of [...GLOVES,...SHOES])assert.equal(Object.hasOwn(ITEMS,id),false,`${id} 정의가 남아 있지 않다`);
 const stock=shopStock();
 assert.ok(stock.length>0);
 for(const it of stock){
  assert.ok(['weapon','armor','helmet'].includes(it.slot),`${it.name} 은 세 칸 중 하나`);
  assert.equal(RETIRED_GEAR[it.id],undefined);
 }
 for(const [id,it] of Object.entries(ITEMS)){
  if(it.type!=='gear')continue;
  assert.ok(Object.hasOwn(SLOT_FIELD,it.slot),`${id} 는 세 칸 중 하나에 들어간다`);
  assert.equal(it.speed,undefined,`${id} 에 이동 속도 보너스가 없다`);
 }
});

test('3 · no glove power is left in the real damage calculation',()=>{
 const s=fresh();Object.assign(s.player,{x:620,y:250});
 wear(s,'architecture-hero-weapon');
 // 예전 저장 파일처럼 gloves 필드가 남아 있어도(이번에는 공격력이 큰 무기 id 를 넣어 본다) 계산에 끼지 않는다.
 const before=weaponStats(s).power;
 s.gloves='electric-hero-weapon';
 assert.equal(weaponStats(s).power,before);
 assert.equal(before,ITEMS['architecture-hero-weapon'].power);
 assert.deepEqual(playerStats(s),{power:ITEMS['architecture-hero-weapon'].power,defense:0});
 s.monsters=[makeMonster('golem',628,250)];
 attack(s,'light',{x:1,y:0},silent);
 const hit=s.effects.find(e=>e.kind==='hit'&&e.source==='player');
 assert.equal(hit.damage,(COMBAT.baseAttack+ITEMS['architecture-hero-weapon'].power)*COMBAT.damageScale,'기본 9 + 무기 16, × 1.4 그대로');
 assert.doesNotMatch(readFileSync(new URL('../src/inventory.js',import.meta.url),'utf8'),/state\.gloves|glove\s*=/);
});

test('4 · no movement speed bonus from equipment is left',()=>{
 assert.equal(inventory.moveScale,undefined,'moveScale 이 없어졌다');
 const s=fresh();wear(s,'workJacket');wear(s,'architecture-hero-helmet');
 assert.deepEqual(Object.keys(playerStats(s)).sort(),['defense','power']);
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.doesNotMatch(main,/moveScale/);
 // 기본 걷기 27 · 질주 45 · 회피 65 는 그대로 쓰인다
 assert.match(main,/const speed=\(p\.dodge>0\?65:this\.keys\.has\('shift'\)\?CONFIG\.runSpeed:CONFIG\.walkSpeed\)\*drag;/);
});

test('5 · an old save loses the gloves and shoes in its bag and gets their price back',()=>{
 const {svc,slot,mem}=legacySave(s=>{
  s.inventory=[{id:'workGlove',quantity:1},{id:'shopPoint',quantity:3},{id:'weldGlove',quantity:1},{id:'weldGlove',quantity:1},
   {id:'architecture-shoes',quantity:1},{id:'scrap',quantity:4},{id:'safetyShoes',quantity:1}];
 });
 const raw=mem.get(`chungju-school-week:v1:${slot}`);
 const s=svc.load(slot);
 assert.equal(s.version,SAVE_VERSION);
 assert.deepEqual(s.inventory.map(e=>e.id),['shopPoint','chungCoin'],'장갑·신발만 빠지고 나머지는 그대로(옛 부품은 버전 5에서 같은 수의 충공 코인)');
 // 면장갑 5 + 용접 보호 장갑 15 × 2개 + 건디 경량 주행화 20 + 안전화 10 = 65, 원래 3점에 더한다
 const refund=LEGACY_REFUND['보통']+LEGACY_REFUND['영웅']*2+LEGACY_REFUND['레전드']+LEGACY_REFUND['희귀'];
 assert.equal(refund,65);
 assert.equal(points(s),3+refund);
 assert.equal(s.inventory.find(e=>e.id==='chungCoin').quantity,4);
 assert.match(s.flags.retiredGearNotice,/5개.*65점/);
 assert.equal(mem.get(`chungju-school-week:v1:${slot}`),raw,'불러오기만으로는 원본 파일이 바뀌지 않는다');
});

test('6 · gloves and shoes that were being worn are removed and refunded exactly once',()=>{
 const {svc,slot}=legacySave(s=>{
  s.inventory=[{id:'chalkBlade',quantity:1},{id:'weldGlove',quantity:1},{id:'trailShoes',quantity:1},{id:'fieldVest',quantity:1}];
  s.equipment='chalkBlade';s.gloves='weldGlove';s.shoes='trailShoes';s.armor='fieldVest';
 });
 const s=svc.load(slot);
 for(const key of ['gloves','shoes'])assert.equal(Object.hasOwn(s,key),false,`${key} 칸이 지워졌다`);
 assert.equal(s.equipment,'boxingGlove','옛 보통 무기는 복싱 글러브로 승계');assert.equal(s.armor,'servoVest','옛 현장 조끼는 자동화기계과 영웅 옷으로 승계(버전 6)');
 assert.equal(points(s),LEGACY_REFUND['영웅']+LEGACY_REFUND['영웅'],'착용 중이던 장갑 15 + 신발 15, 가방 속 같은 물건과 이중 환급 없음');
 assert.equal(s.inventory.length,3,'무기·옷·포인트');
 // 착용 칸에만 있고 가방에는 없던 경우도 한 번 환급된다(검증 전에 정리되므로 손상으로 거부되지 않는다)
 const odd=legacySave(t=>{t.inventory=[{id:'shopPoint',quantity:1}];t.shoes='canvasShoes';t.gloves='civil-gloves';});
 const o=odd.svc.load(odd.slot);
 assert.equal(points(o),1+LEGACY_REFUND['보통']+LEGACY_REFUND['레전드']);
 assert.equal(Object.hasOwn(o,'shoes'),false);
});

test('6b · the same refund helper is safe to run twice and leaves new saves alone',()=>{
 const s=fresh();s.version=2;s.inventory=[{id:'gripGlove',quantity:1}];s.gloves='gripGlove';
 assert.equal(retireGlovesAndShoes(s).points,LEGACY_REFUND['희귀']);
 assert.equal(retireGlovesAndShoes(s).points,0,'두 번째에는 환급할 것이 없다');
 const now=fresh();now.inventory=[{id:'shopPoint',quantity:2}];
 assert.deepEqual(retireGlovesAndShoes(now),{points:0,removed:[]},'버전 3 파일은 건드리지 않는다');
});

test('7 · gauntlet weapons (boxing glove, servo gear, automatic drive) are ordinary weapon-slot items',()=>{
 for(const id of ['boxingGlove','machine-hero-weapon','machine-weapon']){
  assert.equal(ITEMS[id].slot,'weapon',id);
  assert.equal(SLOT_LABEL[ITEMS[id].slot],'무기');
  assert.equal(RETIRED_GEAR[id],undefined);
  assert.ok(shopStock().some(it=>it.id===id),`${id} 은 상점 무기 칸에 있다`);
  const s=fresh();Object.assign(s.player,{x:620,y:250});
  assert.equal(wear(s,id),true);
  assert.equal(s.equipment,id);
  assert.equal(weaponStats(s).power,ITEMS[id].power*gearStatMultiplier(s,id));   // 기계과 새 게임: 기계 장비는 학과 공명 +5%(Revision 79)
  s.monsters=[makeMonster('golem',626,250)];
  assert.equal(attack(s,'light',{x:1,y:0},silent),true);
  const hit=s.effects.find(e=>e.kind==='hit'&&e.source==='player');
  assert.ok(Math.abs(hit.damage-(COMBAT.baseAttack+ITEMS[id].power*gearStatMultiplier(s,id))*COMBAT.damageScale)<1e-9);
  assert.equal(typeof lootShape(id),'function');
 }
 // 옛 서보 건틀릿(보통)을 끼고 저장한 파일은 같은 등급의 복싱 글러브로 이어진다(환급 없음)
 const {svc,slot}=legacySave(t=>{t.inventory=[{id:'gearGlove',quantity:1}];t.equipment='gearGlove';});
 const loaded=svc.load(slot);
 assert.equal(loaded.equipment,'boxingGlove');assert.equal(points(loaded),0);
});

test('8 · an item with an unsupported slot is refused instead of landing in the weapon slot',()=>{
 const s=fresh();
 ITEMS.__oddGloves={name:'시험용 옛 장갑',type:'gear',slot:'gloves',power:99,rarity:'보통'};
 ITEMS.__noSlot={name:'시험용 칸 없는 장비',type:'gear',power:99,rarity:'보통'};
 try{
  for(const id of ['__oddGloves','__noSlot']){
   s.inventory.push({id,quantity:1});
   assert.equal(equipItem(s,s.inventory.length-1),false,`${id} 는 장착되지 않는다`);
   assert.equal(s.equipment,null,'무기 칸은 비어 있다');
  }
  assert.equal(weaponStats(s).power,0);
  // 저장 파일에서도 무기 칸에 다른 칸 장비가 들어 있으면 받아들이지 않는다
  const bad=fresh();bad.inventory=[{id:'workJacket',quantity:1}];bad.equipment='workJacket';
  assert.throws(()=>validateState(bad));
 }finally{delete ITEMS.__oddGloves;delete ITEMS.__noSlot;}
});

test('9 · save → quit → load keeps the three-slot equipment exactly',()=>{
 const s=fresh();
 for(const id of ['civil-hero-weapon','strataCoat','safetyHelmet'])wear(s,id);
 addItem(s,'shopPoint',7);
 const {svc}=store();
 svc.save(s);
 const loaded=svc.load(s.slot);
 assert.equal(loaded.version,SAVE_VERSION);
 assert.deepEqual(equipped(loaded).map(e=>[e.label,e.id]),[['무기','civil-hero-weapon'],['옷','strataCoat'],['투구','safetyHelmet']]);
 assert.equal(Object.hasOwn(loaded,'gloves')||Object.hasOwn(loaded,'shoes'),false);
 assert.deepEqual(loaded,s);
 // 옛 파일을 불러와 저장한 뒤 다시 불러와도 포인트가 두 번 들어오지 않는다
 const old=legacySave(t=>{t.inventory=[{id:'electric-shoes',quantity:1},{id:'chalkBlade',quantity:1}];t.shoes='electric-shoes';t.equipment='chalkBlade';});
 const once=old.svc.load(old.slot);delete once.flags.retiredGearNotice;delete once.flags.retiredWeaponNotice;
 old.svc.save(once);
 const twice=old.svc.load(old.slot);
 assert.equal(points(twice),LEGACY_REFUND['레전드']);
 assert.equal(twice.flags.retiredGearNotice,undefined);
 assert.deepEqual(twice,once);
});

test('the equipment panel, bag and shop show only weapon, clothes and helmet',()=>{
 let html='';
 const ui=Object.assign(Object.create(UI.prototype),{show(h){html=h;}});
 const s=fresh();wear(s,'machine-hero-weapon');wear(s,'workJacket');
 ui.gear(s);
 assert.deepEqual([...html.matchAll(/<span class="eyebrow">\[(.+?)\]<\/span>/g)].map(m=>m[1]),['무기','옷','투구']);
 assert.match(html,/공격 \+16\.8 · 방어 4<\/strong>/);   // 기계과 · 서보 기어 건틀릿 = 학과 공명 1/3 → 공격 16 × 1.05(Revision 79)
 assert.doesNotMatch(html,/\[장갑\]|\[신발\]|이동 \+/);
 ui.inventory(s);
 assert.match(html,/\[무기\]<\/span> 서보 기어 건틀릿/,'건틀릿은 무기로 표시된다');
 assert.doesNotMatch(html,/\[장갑\]|\[신발\]/);
 ui.shop(s);
 assert.deepEqual([...html.matchAll(/data-action="shop-tab" data-value="(\w+)">(.+?)</g)].map(m=>[m[1],m[2]]),[['weapon','무기'],['armor','옷'],['helmet','투구']]);
 assert.doesNotMatch(html,/\[장갑\]|\[신발\]|data-value="gloves"|data-value="shoes"/);
});
