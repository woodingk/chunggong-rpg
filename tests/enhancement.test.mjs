// 2026-09-27 · 가방 5탭 · 강화 재료 폐지 · 충공 코인 · J 나의 장비 강화 · 최대 강화 오라 · 저장 파일 버전 5
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {landAttack} from './attack-test-helper.mjs';
import {ITEMS,addItem,equipItem,useItem,buyItem,shopStock,shopPoints,coinCount,itemLevel,equipmentLevel,setItemLevel,
 enhanceEquipped,enhanceInfo,effectiveItemStats,weaponStats,playerStats,WEAPON_STYLES} from '../src/inventory.js';
import {COIN_ID,ENHANCE_TABLE,MAX_LEVEL,WEAPON_POWER_MULT,WEAPON_SPEED_MULT,DEFENSE_MULT,HELMET_PASSIVE_MULT,HELMET_PASSIVES,
 rollEnhancement,rollCoinCount,formatStat} from '../src/enhancement.js';
import {createState} from '../src/state.js';
import {COMBAT,CONFIG} from '../src/config.js';
import {makeMonster,MONSTER_TYPES,setLootRng,updateLootFountain} from '../src/combat.js';
import {damagePlayer} from '../src/boss-combat.js';
import {SaveService,LocalSaveRepository,validateState} from '../src/save.js';
import {SAVE_VERSION,RETIRED_MATERIALS,convertMaterialsToCoins,migrateSave} from '../src/save-migration.js';
import {UI,BAG_TABS} from '../src/ui.js';
import {runEnhancement,ENHANCE_EFFECT_MS} from '../src/progression-ui.js';
import * as progressionUI from '../src/progression-ui.js';
import {handleAction} from '../src/actions.js';
import {roomObjects,handleRoomInteraction} from '../src/room-content.js';
import {interact,interactionCandidates} from '../src/interactions.js';
import {enhanceAura,AURA_COLOR,AURA_ALPHA} from '../src/enhance-aura.js';

const silent=()=>{};
const fresh=(dept='machine')=>{const s=createState(dept);s.monsters=[];s.drops=[];s.npcs=[];s.balls=[];s.effects=[];return s;};
const wear=(s,id)=>{addItem(s,id);const i=s.inventory.findIndex(e=>e.id===id);const f={weapon:'equipment',armor:'armor',helmet:'helmet'}[ITEMS[id].slot];if(s[f]!==id)equipItem(s,i);return s;};
const kit=(coins=0)=>{const s=fresh();wear(s,'architecture-hero-weapon');wear(s,'workJacket');wear(s,'architecture-hero-helmet');if(coins)addItem(s,COIN_ID,coins);return s;};
// 호출 횟수를 세는 난수(값 목록을 차례로 돌려준다)
const seq=(...values)=>{const f=()=>{f.calls++;return values[(f.calls-1)%values.length];};f.calls=0;return f;};
const html=()=>{let out='';const ui=Object.assign(Object.create(UI.prototype),{show(h){out=h;}});return {ui,get:()=>out};};
function store(){const mem=new Map();return {mem,svc:new SaveService(new LocalSaveRepository({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)}))};}
function legacyV4(edit){const s=fresh();s.version=4;edit(s);const {mem,svc}=store();mem.set(`chungju-school-week:v1:${s.slot}`,JSON.stringify({savedAt:'2026-09-26',state:s}));return {mem,svc,slot:s.slot};}
const close=(a,b,eps=1e-9)=>Math.abs(a-b)<eps;

// ── 가방 탭 ─────────────────────────────────────────────
test('1 · the bag has exactly five tabs: 전체 · 무기 · 옷 · 투구 · 소모품',()=>{
 assert.deepEqual(BAG_TABS,[['all','전체'],['weapon','무기'],['armor','옷'],['helmet','투구'],['consumable','소모품']]);
 const {ui,get}=html();ui.inventory(kit(3));
 assert.deepEqual([...get().matchAll(/data-action="filter" data-value="(\w+)"[^>]*>(.+?)</g)].map(m=>[m[1],m[2]]),BAG_TABS);
 assert.doesNotMatch(get(),/>장비<\/button>|>재료<\/button>|data-value="gear"|data-value="material"/);
 assert.match(get(),/class="row bag-tabs"/,'다섯 탭이 한 줄 전용 행에 놓인다');
});

test('2 · weapon, clothes and helmet tabs show only their own slot',()=>{
 const s=kit(2);addItem(s,'snack');addItem(s,'shopPoint',4);addItem(s,'capHat');addItem(s,'boxingGlove');
 const {ui,get}=html();
 const names=f=>{ui.inventory(s,f);return [...get().matchAll(/<strong>(?:<span class="slottag">\[(.+?)\]<\/span> )?(.+?)<\/strong>/g)].map(m=>m[1]||'-');};
 assert.ok(names('weapon').length===2&&names('weapon').every(x=>x==='무기'));
 assert.ok(names('armor').length===1&&names('armor').every(x=>x==='옷'));
 assert.ok(names('helmet').length===2&&names('helmet').every(x=>x==='투구'));
 assert.equal(names('all').length,s.inventory.length);
});

test('3 · the 소모품 tab holds 충공 코인 next to snacks and shop points, and no gear',()=>{
 const s=kit(5);addItem(s,'snack');addItem(s,'shopPoint',4);
 const {ui,get}=html();ui.inventory(s,'consumable');
 assert.match(get(),/충공 코인 × 5/);assert.match(get(),/든든한 간식/);assert.match(get(),/상점 포인트/);
 assert.doesNotMatch(get(),/slottag/);
});

test('4 · an old or unknown filter value falls back to 전체',()=>{
 const s=kit(1);const {ui,get}=html();
 for(const stale of ['gear','material','shoes',undefined]){ui.inventory(s,stale);assert.match(get(),/class="selected" data-action="filter" data-value="all"/,String(stale));}
});

test('5 · the bag shows coins as "충공 코인 × N" and enhanced gear as "이름 +N", with no enhance button',()=>{
 const s=kit(1);setItemLevel(s,'architecture-hero-weapon',4);
 const {ui,get}=html();ui.inventory(s);
 assert.match(get(),/충공 코인 × 1/,'1개여도 × 1 로 보인다');
 assert.match(get(),/청사진 제도검 \+4<\/strong>/);
 assert.doesNotMatch(get(),/data-action="enhance"|data-action="upgrade"|>강화/);
});

// ── 강화 재료 폐지 ────────────────────────────────────────
test('6 · the three materials and the material type are gone from the item list',()=>{
 for(const id of ['scrap','spark','blueprint'])assert.equal(Object.hasOwn(ITEMS,id),false,id);
 assert.deepEqual([...new Set(Object.values(ITEMS).map(it=>it.type))].sort(),['consumable','gear']);
 assert.deepEqual([...RETIRED_MATERIALS].sort(),['blueprint','scrap','spark'],'옛 id 는 저장 파일 변환 목록에만 남는다');
});

test('7 · no source file except the save migration still names a material id, type or label',()=>{
 const dir=new URL('../src/',import.meta.url);
 const pattern=/'(scrap|spark|blueprint|material)'|"(scrap|spark|blueprint|material)"|반짝이는 부품|빛의 결정|오래된 설계 조각|scrapPart|sparkCrystal|blueprintRoll|upgradeEquipment|showUpgrade|upgrade-confirm/;
 for(const file of readdirSync(dir).filter(f=>f.endsWith('.js')&&f!=='save-migration.js')){
  const text=readFileSync(new URL(file,dir),'utf8');
  assert.doesNotMatch(text,pattern,file);
 }
});

test('8 · discovery rewards hand out one coin instead of a material',()=>{
 const state=fresh();state.scene='main';   // Revision 79: 과실 체험 모형 · 실습 미니게임은 폐지 — 본관 전시로 확인
 const object=roomObjects('main')[0];Object.assign(state.player,{x:object.x+object.w/2,y:object.y+object.d+2});
 const game={state,save(){},ui:{header:t=>t,show(){}}};
 handleRoomInteraction(game,object);
 assert.deepEqual(state.inventory,[{id:COIN_ID,quantity:1}]);
});

// ── 충공 코인 ──────────────────────────────────────────────
test('9 · 충공 코인 is a stackable consumable that cannot be equipped, used or bought',()=>{
 const coin=ITEMS[COIN_ID];
 assert.equal(coin.name,'충공 코인');assert.equal(coin.type,'consumable');
 assert.equal(coin.slot,undefined);assert.equal(coin.heal,undefined);assert.equal(coin.shop,undefined);
 const s=fresh();addItem(s,COIN_ID,2);addItem(s,COIN_ID,3);
 assert.deepEqual(s.inventory,[{id:COIN_ID,quantity:5}],'한 칸에 쌓인다');
 assert.equal(equipItem(s,0),false);assert.equal(useItem(s,0),false);assert.equal(s.inventory[0].quantity,5);
 assert.equal(buyItem(s,COIN_ID).success,false);assert.ok(!shopStock().some(it=>it.id===COIN_ID),'상점에서 팔지 않는다');
});

test('10 · coins and shop points never merge or count for each other',()=>{
 const s=fresh();addItem(s,COIN_ID,4);addItem(s,'shopPoint',12);
 assert.equal(s.inventory.length,2);assert.equal(coinCount(s),4);assert.equal(shopPoints(s),12);
 assert.equal(buyItem(s,'capHat').success,true);assert.equal(coinCount(s),4,'상점 구매는 코인을 쓰지 않는다');
});

// ── 몬스터 드롭 ────────────────────────────────────────────
test('11 · every kill drops at least one coin (Revision 78)',()=>{
 for(const r of [0,.3,.59,.6,.79,.8,.999])assert.ok(rollCoinCount(seq(r))>=1,String(r));
});

test('12 · coin count is 3 coins 60%, 2 coins 20%, 1 coin 20%',()=>{
 for(const [r,n] of [[0,3],[.59,3],[.6,2],[.79,2],[.8,1],[.999,1]])assert.equal(rollCoinCount(seq(r)),n,String(r));
 let x=12345;const lcg=()=>{x=(x+0x6D2B79F5)|0;let t=Math.imul(x^(x>>>15),1|x);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};   // mulberry32
 const count=[0,0,0,0],N=200000;for(let i=0;i<N;i++)count[rollCoinCount(lcg)]++;
 assert.equal(count[0],0);
 for(const [n,p] of [[1,.2],[2,.2],[3,.6]])assert.ok(Math.abs(count[n]/N-p)<.01,`${n}개 ${count[n]/N}`);
});

function killOne(kind,rng){
 const s=fresh();Object.assign(s.player,{x:620,y:250});wear(s,'boxingGlove');
 s.monsters=[makeMonster(kind,628,250)];s.monsters[0].hp=1;
 setLootRng(rng);try{landAttack(s,'light',{x:1,y:0},silent);}finally{setLootRng();}
 return s;
}
test('13 · coins fall as separate 1-coin pickups next to the point and at most one gear',()=>{
 // 난수 순서(Revision 78): 코인 개수 · 장비 등급 · (나오면) 장비 칸
 const s=killOne('golem',seq(0,.005,.5));
 const coins=s.drops.filter(d=>d.itemId===COIN_ID);
 assert.equal(coins.length,3);assert.ok(coins.every(c=>c.quantity===1),'코인은 1개짜리 pickup 3개');
 assert.equal(new Set(coins.map(c=>`${c.x.toFixed(2)},${c.y.toFixed(2)}`)).size,3,'조금씩 흩어진다');
 assert.equal(s.drops.find(d=>d.itemId==='shopPoint').quantity,1,'상점 포인트 그대로');
 assert.deepEqual(s.drops.filter(d=>ITEMS[d.itemId]?.type==='gear').map(d=>d.itemId),['draftMantle'.replace('draftMantle','architecture-armor')],'레전드 옷 하나');
 const none=killOne('golem',seq(.99));
 assert.equal(none.drops.filter(d=>d.itemId===COIN_ID).length,1,'코인은 최소 1개');
 assert.deepEqual(none.drops.map(d=>d.itemId),['shopPoint','chungCoin'],'장비가 안 떨어져도 상점 포인트 1점 · 코인 1개');
});

test('14 · every monster type drops coins, and the boss pours 50 coins and 50 points as single pickups',()=>{
 for(const [kind,t] of Object.entries(MONSTER_TYPES))assert.equal(t.drop,COIN_ID,kind);
 const s=killOne('boss',seq(.99));
 assert.equal(s.story.bossDefeated,true);
 updateLootFountain(s,2);
 const coins=s.drops.filter(d=>d.itemId===COIN_ID),points=s.drops.filter(d=>d.itemId==='shopPoint');
 assert.equal(coins.length,50);assert.ok(coins.every(d=>d.quantity===1));
 assert.equal(points.length,50);assert.ok(points.every(d=>d.quantity===1));
});

// ── 저장 파일 버전 5 ─────────────────────────────────────────
test('15 · a v4 save turns every material into coins one for one, in the first material slot',()=>{
 const {svc,slot}=legacyV4(s=>{s.inventory=[{id:'boxingGlove',quantity:1},{id:'spark',quantity:2},{id:'shopPoint',quantity:5},{id:'scrap',quantity:4},{id:'blueprint',quantity:1}];s.equipment='boxingGlove';});
 const s=svc.load(slot);
 assert.equal(SAVE_VERSION,8);assert.equal(s.version,8);   // Revision 81: 버전 8 = 장비 개체마다 강화 단계
 assert.deepEqual(s.inventory,[{id:'boxingGlove',quantity:1,uid:'g1'},{id:COIN_ID,quantity:7},{id:'shopPoint',quantity:5}]);
 assert.equal(s.flags.materialCoinNotice,'기존 강화 재료 7개를 충공 코인 7개로 전환했습니다.');
});

test('16 · materials lying on the floor become coin drops of the same size',()=>{
 const {svc,slot}=legacyV4(s=>{s.inventory=[{id:'scrap',quantity:1}];s.drops=[{id:'d1',itemId:'spark',quantity:2,x:1,y:1,scene:'campus'},{id:'d2',itemId:'boxingGlove',quantity:1,x:2,y:2,scene:'campus'}];});
 const s=svc.load(slot);
 assert.deepEqual(s.drops.map(d=>[d.itemId,d.quantity]),[[COIN_ID,2],['boxingGlove',1]]);
 assert.equal(coinCount(s),1);assert.match(s.flags.materialCoinNotice,/3개/);
});

test('17 · validation runs after the conversion, and the raw v4 file would not validate on its own',()=>{
 const raw=fresh();raw.version=4;raw.inventory=[{id:'scrap',quantity:2}];
 assert.throws(()=>validateState(structuredClone(raw),raw.slot),'옛 재료는 ITEMS 에 없어 검증 전 변환이 필요하다');
 const {svc,slot}=legacyV4(s=>{s.inventory=[{id:'scrap',quantity:2}];});
 assert.equal(svc.load(slot).inventory[0].id,COIN_ID);
});

test('18 · the conversion happens exactly once — load, save, load gives no extra coins',()=>{
 const {svc,slot}=legacyV4(s=>{s.inventory=[{id:'scrap',quantity:3}];});
 const once=svc.load(slot);delete once.flags.materialCoinNotice;svc.save(once);
 const twice=svc.load(slot);
 assert.equal(coinCount(twice),3);assert.equal(twice.flags.materialCoinNotice,undefined);assert.deepEqual(twice,once);
 const v5=fresh();v5.inventory=[{id:COIN_ID,quantity:2}];
 assert.deepEqual(convertMaterialsToCoins(v5),{coins:0,clamped:[]});assert.equal(migrateSave(v5).version,8);assert.equal(coinCount(v5),2);
});

test('19 · enhancement levels survive the migration; broken ones are removed and too-high ones capped',()=>{
 const {svc,slot}=legacyV4(s=>{s.inventory=[{id:'architecture-hero-weapon',quantity:1},{id:'capHat',quantity:1}];s.equipment='architecture-hero-weapon';s.helmet='capHat';
  s.flags['upgrade:architecture-hero-weapon']=3;s.flags['upgrade:capHat']=9;s.flags['upgrade:boxingGlove']=-2;s.flags['upgrade:someOldThing']=2;});
 const s=svc.load(slot);
 // Revision 81: 버전 8 로 넘어오며 단계는 그 장비 개체(입고 있던 것)로 옮겨지고 옛 flag 는 없어진다
 assert.equal(itemLevel(s,'architecture-hero-weapon'),3,'옛 +3 은 그대로 +3');assert.equal(s.inventory.find(e=>e.id==='architecture-hero-weapon').level,3);
 assert.equal(itemLevel(s,'capHat'),MAX_LEVEL.helmet,'새 최대를 넘으면 최대로');
 assert.equal(Object.hasOwn(s.flags,'upgrade:architecture-hero-weapon'),false);
 assert.equal(Object.hasOwn(s.flags,'upgrade:boxingGlove'),false,'잘못된 값은 지운다');
 assert.equal(s.flags['upgrade:someOldThing'],2,'모르는 id 는 건드리지 않는다');
 const r=convertMaterialsToCoins(Object.assign(fresh(),{version:4,flags:{'upgrade:workJacket':8}}));
 assert.deepEqual(r.clamped,[{id:'workJacket',from:8,to:5}]);
});

test('20 · loading shows the conversion notice once and then forgets it',()=>{
 const {svc,slot}=legacyV4(s=>{s.inventory=[{id:'spark',quantity:2}];});
 const toasts=[];let started=null;
 const game={keys:{clear(){}},saves:svc,ui:{toast:t=>toasts.push(t)},start(s){started=s;this.state=s;},save(){this.saved=true;},state:fresh()};
 handleAction(game,'loadslot',String(slot));
 assert.ok(toasts.some(t=>t.includes('기존 강화 재료 2개를 충공 코인 2개로 전환했습니다.')));
 assert.equal(started.flags.materialCoinNotice,undefined);assert.equal(game.saved,true);
});

// ── 강화 규칙표 ────────────────────────────────────────────
test('21 · the weapon table is 100/95/85/70/50/35/20% for 1/1/2/3/4/5/6 coins, up to +7',()=>{
 assert.deepEqual(ENHANCE_TABLE.weapon.map(r=>[r.chance,r.cost]),[[1,1],[.95,1],[.85,2],[.7,3],[.5,4],[.35,5],[.2,6]]);
 assert.equal(MAX_LEVEL.weapon,7);
});

test('22 · clothes and helmets use 100/90/70/50/30% for 1/1/2/3/4 coins, up to +5',()=>{
 for(const slot of ['armor','helmet']){assert.deepEqual(ENHANCE_TABLE[slot].map(r=>[r.chance,r.cost]),[[1,1],[.9,1],[.7,2],[.5,3],[.3,4]]);assert.equal(MAX_LEVEL[slot],5);}
});

test('23 · multiplier tables are exactly as specified',()=>{
 assert.deepEqual([...WEAPON_POWER_MULT],[1,1.05,1.10,1.18,1.28,1.40,1.55,1.75]);
 assert.deepEqual([...WEAPON_SPEED_MULT],[1,1.01,1.02,1.04,1.06,1.09,1.13,1.18]);
 assert.deepEqual([...DEFENSE_MULT],[1,1.06,1.13,1.22,1.34,1.50]);
 assert.deepEqual([...HELMET_PASSIVE_MULT],[1,1.05,1.10,1.18,1.28,1.40]);
});

test('24 · rollEnhancement takes an injectable rng and succeeds only below the chance',()=>{
 assert.equal(rollEnhancement(.7,()=>.69),true);assert.equal(rollEnhancement(.7,()=>.7),false);
 assert.equal(rollEnhancement(1,()=>.999999),true);assert.equal(rollEnhancement(.2,()=>0),true);
});

test('25 · a weapon climbs +0 → +7 with the listed coin costs (22 in total)',()=>{
 const s=kit(22);
 for(let level=1;level<=7;level++){const r=enhanceEquipped(s,'weapon',()=>0);assert.equal(r.success,true);assert.equal(r.level,level);assert.equal(r.cost,ENHANCE_TABLE.weapon[level-1].cost);}
 assert.equal(coinCount(s),0);assert.equal(equipmentLevel(s),7);
});

test('26 · clothes and helmets climb +0 → +5 for 11 coins each',()=>{
 const s=kit(22);
 for(const slot of ['armor','helmet'])for(let level=1;level<=5;level++)assert.equal(enhanceEquipped(s,slot,()=>0).level,level);
 assert.equal(coinCount(s),0);assert.equal(itemLevel(s,'workJacket'),5);assert.equal(itemLevel(s,'architecture-hero-helmet'),5);
});

test('27 · failure spends the coins and keeps the level — no downgrade, loss, pity or reset',()=>{
 const s=kit(200);setItemLevel(s,'architecture-hero-weapon',6);
 const before=weaponStats(s).power;
 for(let i=0;i<30;i++){
  const info=enhanceInfo(s,'weapon');assert.equal(info.chance,.2,'실패가 쌓여도 확률은 그대로');
  const r=enhanceEquipped(s,'weapon',()=>.99);
  assert.equal(r.ok,true);assert.equal(r.success,false);assert.equal(r.level,6);
 }
 assert.equal(coinCount(s),200-30*6);assert.equal(equipmentLevel(s),6);assert.equal(weaponStats(s).power,before);
 assert.ok(s.inventory.some(e=>e.id==='architecture-hero-weapon'),'파괴되지 않는다');
});

test('28 · at max nothing happens: no roll, no coins, disabled',()=>{
 const s=kit(50);setItemLevel(s,'architecture-hero-weapon',7);setItemLevel(s,'workJacket',5);setItemLevel(s,'architecture-hero-helmet',5);
 for(const slot of ['weapon','armor','helmet']){
  const rng=seq(0),snapshot=JSON.stringify(s);
  const r=enhanceEquipped(s,slot,rng);
  assert.equal(r.ok,false);assert.equal(r.reason,'max');assert.equal(rng.calls,0);assert.equal(JSON.stringify(s),snapshot);
  assert.equal(enhanceInfo(s,slot).state,'max');
 }
});

test('29 · not enough coins: no roll, no deduction, the shortfall is reported',()=>{
 const s=kit(3);setItemLevel(s,'architecture-hero-weapon',4);
 const rng=seq(0),snapshot=JSON.stringify(s);
 const r=enhanceEquipped(s,'weapon',rng);
 assert.equal(r.reason,'coins');assert.equal(r.shortfall,1);assert.match(r.message,/충공 코인이 부족합니다/);
 assert.equal(rng.calls,0);assert.equal(JSON.stringify(s),snapshot);
});

test('30 · one attempt = one coin deduction and one roll',()=>{
 const s=kit(10);setItemLevel(s,'architecture-hero-weapon',2);
 const rng=seq(.5);const r=enhanceEquipped(s,'weapon',rng);
 assert.equal(rng.calls,1);assert.equal(coinCount(s),8);assert.equal(r.success,true);assert.equal(r.level,3);
});

test('31 · only equipped gear can be enhanced',()=>{
 const s=fresh();addItem(s,'architecture-hero-weapon');addItem(s,COIN_ID,5);
 const r=enhanceEquipped(s,'weapon',()=>0);
 assert.equal(r.ok,false);assert.equal(r.reason,'empty');assert.equal(coinCount(s),5);
 assert.equal(enhanceEquipped(s,'armor',()=>0).reason,'empty');
});

// ── 능력치 계산 ────────────────────────────────────────────
test('32 · weapon attack = base × level multiplier for every rarity, never compounded',()=>{
 for(const id of Object.keys(WEAPON_STYLES)){
  const base=ITEMS[id].power;
  for(let level=0;level<=7;level++)assert.ok(close(effectiveItemStats(id,level).power,base*WEAPON_POWER_MULT[level]),`${id} +${level}`);
 }
 const s=kit(30);for(let i=0;i<7;i++)enhanceEquipped(s,'weapon',()=>0);
 assert.ok(close(weaponStats(s).power,16*1.75));assert.equal(ITEMS['architecture-hero-weapon'].power,16,'기본값은 그대로');
});

test('33 · hero/legend attack speed rises through the same cooldown path; common/rare and range, knockback, resonance stay put',()=>{
 for(const id of ['boxingGlove','badmintonRacket']){
  const s=fresh();wear(s,id);setItemLevel(s,id,7);
  assert.equal(weaponStats(s).attackSpeed,1,id);
 }
 for(const id of ['electric-hero-weapon','civil-weapon']){
  const s=fresh();wear(s,id);const base=weaponStats(s);setItemLevel(s,id,7);const up=weaponStats(s);
  assert.ok(close(up.attackSpeed,1.18));
  assert.ok(close(up.cooldown,WEAPON_STYLES[id].cooldown*COMBAT.attackTempo/1.18));
  for(const key of ['range','knockback','resonance','motion'])assert.equal(up[key],base[key],key);
 }
});

test('34 · enhancement really applies in combat: bigger hits and a shorter swing for hero gear',()=>{
 const hit=level=>{const s=fresh();Object.assign(s.player,{x:620,y:250});wear(s,'architecture-hero-weapon');setItemLevel(s,'architecture-hero-weapon',level);
  const m=makeMonster('golem',632,250);m.hp=m.maxHp=999;s.monsters=[m];landAttack(s,'light',{x:1,y:0},silent);
  return {damage:999-s.monsters[0].hp,duration:s.player.attackAnimation.duration,cooldown:s.player.attackCooldown};};
 const base=hit(0),max=hit(7);
 const power=l=>(COMBAT.baseAttack+16*WEAPON_POWER_MULT[l])*COMBAT.damageScale;
 assert.ok(max.damage>base.damage);
 assert.ok(close(max.damage/base.damage,power(7)/power(0),1e-6),'무기 공격력 배율만큼 세진다');
 assert.ok(close(base.cooldown/max.cooldown,1.18,1e-9),'쿨타임이 공격속도만큼 줄어든다');
 assert.ok(max.duration<base.duration,'모션도 같은 경로로 짧아진다');
});

test('35 · clothes and helmet defense use the defense multipliers and reach real damage',()=>{
 const s=kit();setItemLevel(s,'workJacket',5);setItemLevel(s,'architecture-hero-helmet',3);
 const expected=4*1.5+5*1.22;
 assert.ok(close(playerStats(s).defense,expected));
 s.player.invulnerable=0;const hp=s.player.hp;damagePlayer(s,30,'시험',silent);
 assert.ok(close(hp-s.player.hp,30-expected));
});

test('36 · helmet passives: none exist yet, but the structure multiplies them when they do',()=>{
 const helmets=Object.entries(ITEMS).filter(([,it])=>it.slot==='helmet');
 for(const [id,it] of helmets)for(const key of Object.keys(HELMET_PASSIVES))assert.equal(it[key],undefined,`${id}.${key} 값이 생기면 이 테스트를 바꾼다`);
 ITEMS.__testHelmet={name:'시험 투구',type:'gear',slot:'helmet',rarity:'레전드',defense:4,precision:10,cooldownReduction:5};
 try{
  const st=effectiveItemStats('__testHelmet',5);
  assert.ok(close(st.precision,14));assert.ok(close(st.cooldownReduction,7));assert.ok(close(st.defense,6));
  ITEMS.__testHelmet.rarity='희귀';assert.equal(effectiveItemStats('__testHelmet',5).precision,undefined,'보통·희귀는 부가 능력 강화 없음');
 }finally{delete ITEMS.__testHelmet;}
});

test('37 · numbers show as integers when whole and one decimal otherwise',()=>{
 for(const [v,t] of [[16,'16'],[16*1.05,'16.8'],[16*1.18,'18.9'],[2*1.06,'2.1'],[2.999,'3'],[9,'9'],[0,'0']])assert.equal(formatStat(v),t,String(v));
});

// ── J 나의 장비 ────────────────────────────────────────────
test('38 · each J card shows name, rarity, level, max, stats now and after success, chance, cost, owned coins and 강화',()=>{
 const s=kit(5);setItemLevel(s,'architecture-hero-weapon',4);
 const {ui,get}=html();ui.gear(s);
 const card=get().match(/<section class="enh-card[^"]*" data-slot="weapon">([\s\S]*?)<\/section>/)[1];
 for(const piece of ['청사진 제도검 +4','영웅','+4 / 최대 +7','공격력','20.5','→ 22.4','공격속도','+6%','→ +9%','성공 확률 <strong>50%','필요 코인 <strong>4','보유 5','강화 +5'])
  assert.ok(card.includes(piece),piece);
 assert.doesNotMatch(card,/disabled/);
 assert.deepEqual([...get().matchAll(/<span class="eyebrow">\[(.+?)\]<\/span>/g)].map(m=>m[1]),['무기','옷','투구']);
 assert.match(get(),/충공 코인 × 5/);
});

test('39 · J disables the button at max and when coins run short, and says why',()=>{
 const s=kit(0);setItemLevel(s,'workJacket',5);
 const {ui,get}=html();ui.gear(s);
 const card=slot=>get().match(new RegExp(`data-slot="${slot}">([\\s\\S]*?)</section>`))[1];
 assert.match(card('armor'),/최대 강화/);assert.match(card('armor'),/data-value="armor" disabled>최대 강화/);
 assert.match(card('weapon'),/disabled>강화 \+1/);assert.match(card('weapon'),/충공 코인이 부족합니다<br>1개 더 필요해요/);
 const empty=fresh();ui.gear(empty);assert.match(get(),/장착 없음/);assert.equal([...get().matchAll(/data-action="enhance"[^>]*disabled/g)].length,3);
});

test('40 · success and failure effects stay inside the card and lock every enhance button',()=>{
 const s=kit(9);const {ui,get}=html();
 ui.gear(s,{slot:'weapon',success:true,level:1});
 assert.match(get(),/data-slot="weapon"[\s\S]*강화 성공! \+1/);assert.match(get(),/fx-coin/);assert.match(get(),/fx-spark/);
 assert.equal([...get().matchAll(/data-action="enhance"[^>]*disabled/g)].length,3,'연출 중에는 모든 강화 버튼이 잠긴다');
 ui.gear(s,{slot:'helmet',success:false,level:0});
 assert.match(get(),/enh-card fx-fail" data-slot="helmet"[\s\S]*강화 실패[\s\S]*강화 단계 유지/);assert.match(get(),/fx-smoke/);
 const css=readFileSync(new URL('../styles.css',import.meta.url),'utf8');
 for(const name of ['enh-flash','enh-coin','enh-spark','enh-dim','enh-smoke'])assert.match(css,new RegExp(`@keyframes ${name}`));
 assert.ok(ENHANCE_EFFECT_MS>=600&&ENHANCE_EFFECT_MS<=800);
});

test('41 · a double click enhances once; every other input waits for the effect to finish',()=>{
 const s=kit(10);const shows=[],toasts=[];const timers=[];
 const game={state:s,keys:{clear(){}},save(){this.saved=(this.saved||0)+1;},ui:{gear:(st,fx)=>shows.push(fx||null),toast:t=>toasts.push(t),close(){this.closed=true;},dialog:{open:true}}};
 const rng=seq(0);
 runEnhancement(game,'weapon',rng,(fn,ms)=>timers.push([fn,ms]));
 runEnhancement(game,'weapon',rng,(fn,ms)=>timers.push([fn,ms]));
 handleAction(game,'enhance','weapon');handleAction(game,'close');
 assert.equal(rng.calls,1);assert.equal(coinCount(s),9);assert.equal(equipmentLevel(s),1);assert.equal(game.ui.closed,undefined);
 assert.equal(game.enhanceLock,true);assert.equal(timers.length,1);assert.equal(timers[0][1],ENHANCE_EFFECT_MS);
 timers[0][0]();
 assert.equal(game.enhanceLock,false);assert.equal(shows.at(-1),null,'연출이 끝나면 카드를 평소 모습으로 다시 그린다');
 assert.deepEqual(shows[0],{slot:'weapon',success:true,level:1,cost:1},'결과가 즉시 카드에 반영된다');
 assert.equal(game.saved,1);
});

// ── 최대 강화 오라 ─────────────────────────────────────────
test('42 · the aura appears only for equipped max-level gear, in the item department colour',()=>{
 const s=kit();
 assert.deepEqual(enhanceAura(s),[]);
 setItemLevel(s,'architecture-hero-weapon',6);assert.deepEqual(enhanceAura(s),[],'+6 은 아직');
 setItemLevel(s,'architecture-hero-weapon',7);
 assert.deepEqual(enhanceAura(s).map(l=>[l.part,l.color]),[['weapon',AURA_COLOR.architecture]]);
 setItemLevel(s,'workJacket',5);setItemLevel(s,'architecture-hero-helmet',5);
 assert.deepEqual(enhanceAura(s).map(l=>[l.part,l.color]),[['weapon',AURA_COLOR.architecture],['torso',AURA_COLOR.none],['head',AURA_COLOR.architecture]]);
 s.equipment=null;assert.ok(!enhanceAura(s).some(l=>l.part==='weapon'),'가방에만 있으면 오라 없음');
 for(const [dept,id] of [['machine','machine-weapon'],['electric','electric-hero-weapon'],['civil','civil-helmet'],['architecture','draftMantle']]){
  const t=fresh();wear(t,id);setItemLevel(t,id,MAX_LEVEL[ITEMS[id].slot]);assert.equal(enhanceAura(t)[0].color,AURA_COLOR[dept],id);
 }
 assert.equal(new Set(Object.values(AURA_COLOR)).size,5);
});

test('43 · several maxed items share a capped alpha, and the aura never touches stats',()=>{
 const s=kit();setItemLevel(s,'architecture-hero-weapon',7);
 const one=enhanceAura(s);assert.equal(one[0].alpha,AURA_ALPHA.single);
 setItemLevel(s,'workJacket',5);setItemLevel(s,'architecture-hero-helmet',5);
 const three=enhanceAura(s);assert.ok(three.reduce((n,l)=>n+l.alpha,0)<=AURA_ALPHA.cap+1e-9);
 const stats=JSON.stringify([weaponStats(s),playerStats(s)]);enhanceAura(s);assert.equal(JSON.stringify([weaponStats(s),playerStats(s)]),stats);
});

// ── 실습실 장비대 ──────────────────────────────────────────
test('44 · the old department workbench is gone and never opens enhancement (Revision 79)',()=>{
 for(const scene of ['electric','machine','architecture','civil']){
  assert.equal(roomObjects(scene).some(o=>o.type==='forge'),false,'장비대 물체 없음');
  const s=fresh();s.scene=scene;assert.ok(!interactionCandidates(s).some(o=>o.type==='forge'||/장비대/.test(o.name||'')),'F 안내가 뜨지 않는다');
 }
 const shown=[],s=fresh();s.scene='machine';
 interact(s,{type:'forge'},{ui:{show:h=>shown.push(h),toast:t=>shown.push(t)},state:s});
 assert.ok(!shown.some(h=>/강화|부품|빛의 결정/.test(h)));
 assert.equal(Object.hasOwn(progressionUI,'showUpgrade'),false);
});
