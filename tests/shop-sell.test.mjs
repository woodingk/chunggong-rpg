// 2026-09-27 · 가방 탭 유지 · 수위실 장비 판매 · 구매/판매 영역 구분 · 장비 아이콘
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ITEMS,PRICE,setItemLevel,addItem,equipItem,buyItem,shopStock,shopPoints,coinCount,naturalPoints,basePrice,sellPrice,
 isUniqueGear,sellInfo,sellGear,itemLevel,enhanceEquipped} from '../src/inventory.js';
import {COIN_ID} from '../src/enhancement.js';
import {createState} from '../src/state.js';
import {UI,SELL_TABS,SHOP_VIEW_DEFAULT} from '../src/ui.js';
import {handleAction} from '../src/actions.js';
import {SaveService,LocalSaveRepository} from '../src/save.js';
import {DEPARTMENT_GEAR} from '../src/growth.js';
import {equipmentIconHTML,renderEquipmentIcon,paintEquipmentIcons,ICON_PX} from '../src/equipment-icon.js';

const fresh=(dept='machine')=>{const s=createState(dept);s.monsters=[];s.drops=[];s.npcs=[];s.balls=[];s.effects=[];return s;};
const field={weapon:'equipment',armor:'armor',helmet:'helmet'};
const wear=(s,id)=>{if(!s.inventory.some(e=>e.id===id))addItem(s,id);s[field[ITEMS[id].slot]]=id;return s;};
const idx=(s,id,nth=0)=>s.inventory.map((e,i)=>[e,i]).filter(([e])=>e.id===id)[nth][1];
// 진짜 UI 메서드에 화면만 가짜로 — show() 가 view 를 비우는 것까지 흉내 낸다.
function fakeUI(){const ui=Object.assign(Object.create(UI.prototype),{html:'',toasts:[],show(h){this.view=null;this.html=h;},toast(t){this.toasts.push(t);},close(){this.view=null;}});return ui;}
function fakeGame(s){const ui=fakeUI();return {state:s,ui,running:true,keys:{clear(){}},saves:0,save(){this.saves++;return true;}};}
const selectedBag=ui=>ui.html.match(/class="selected" data-action="filter" data-value="(\w+)"/)[1];
const selectedShop=(ui,action)=>ui.html.match(new RegExp(`class="selected" data-action="${action}" data-value="(\\w+)"`))[1];
const kit=()=>{const s=fresh();for(const id of ['boxingGlove','badmintonRacket','gymShirt','workJacket','capHat','safetyHelmet'])addItem(s,id);addItem(s,'shopPoint',60);return s;};

// ── 인벤토리 탭 유지 ────────────────────────────────────────
for(const [n,tab,id] of [[1,'weapon','badmintonRacket'],[2,'armor','workJacket'],[3,'helmet','safetyHelmet']])
 test(`${n} · equipping in the ${tab} tab keeps the ${tab} tab`,()=>{
  const s=kit(),game=fakeGame(s);
  handleAction(game,'inventory');assert.equal(selectedBag(game.ui),'all');
  handleAction(game,'filter',tab);assert.equal(selectedBag(game.ui),tab);
  handleAction(game,'equip',String(idx(s,id)));
  assert.equal(s[field[tab]],id,'장착은 정상');assert.equal(selectedBag(game.ui),tab,'탭은 그대로');
 });

test('4 · unequipping keeps the current tab',()=>{
 const s=kit(),game=fakeGame(s);wear(s,'capHat');
 handleAction(game,'inventory');handleAction(game,'filter','helmet');
 handleAction(game,'equip',String(idx(s,'capHat')));
 assert.equal(s.helmet,null);assert.equal(selectedBag(game.ui),'helmet');
});

test('5 · a plain rerender (use item, refresh) does not fall back to 전체',()=>{
 const s=kit(),game=fakeGame(s);addItem(s,'snack');s.player.hp=10;
 handleAction(game,'inventory');handleAction(game,'filter','consumable');
 handleAction(game,'use',String(idx(s,'snack')));assert.equal(selectedBag(game.ui),'consumable');
 game.ui.inventory(s);assert.equal(selectedBag(game.ui),'consumable');
 // 창을 닫았다 새로 열면 기존처럼 전체부터
 game.ui.close();handleAction(game,'inventory');assert.equal(selectedBag(game.ui),'all');
});

test('6 · clicking a tab still changes it',()=>{
 const s=kit(),game=fakeGame(s);handleAction(game,'inventory');
 for(const tab of ['weapon','armor','helmet','consumable','all']){handleAction(game,'filter',tab);assert.equal(selectedBag(game.ui),tab);}
});

// ── 판매 대상 ────────────────────────────────────────────────
for(const [n,id] of [[7,'boxingGlove'],[8,'gymShirt'],[9,'capHat']])
 test(`${n} · ${ITEMS[id].slot} gear can be sold`,()=>{
  const s=kit(),before=shopPoints(s);const r=sellGear(s,idx(s,id),id);
  assert.equal(r.success,true);assert.equal(s.inventory.some(e=>e.id===id),false);assert.equal(shopPoints(s),before+sellPrice(id));
 });

test('10 · consumables cannot be sold',()=>{
 const s=kit();addItem(s,'snack',2);addItem(s,'lunchMilk');
 for(const id of ['snack','lunchMilk','shopPoint']){const snap=JSON.stringify(s);assert.equal(sellInfo(s,idx(s,id)).state,'invalid');assert.equal(sellGear(s,idx(s,id),id).success,false);assert.equal(JSON.stringify(s),snap);}
});

test('11 · chung coins cannot be sold and never show in the sell list',()=>{
 const s=kit();addItem(s,COIN_ID,5);
 assert.equal(sellGear(s,idx(s,COIN_ID),COIN_ID).success,false);assert.equal(coinCount(s),5);
 const ui=fakeUI();ui.shop(s);
 const sell=ui.html.split('aria-label="내 장비 판매"')[1];
 assert.doesNotMatch(sell,/충공 코인|상점 포인트/);
});

// ── 판매 가격 ────────────────────────────────────────────────
test('12 · sell price = max(1, floor(base × 0.6)) for every piece of gear',()=>{
 for(const [id,it] of Object.entries(ITEMS))if(it.type==='gear')assert.equal(sellPrice(id),Math.max(1,Math.floor(basePrice(id)*0.6)),id);
});
// 2026-09-28 상점 가격 밸런스: 보통 10 · 희귀 20 · 영웅 35 · 레전드 50, 판매가 60%
for(const [n,rarity,base,sell] of [[13,'보통',10,6],[14,'희귀',20,12],[15,'영웅',35,21],[16,'레전드',50,30]])
 test(`${n} · ${rarity} ${base} → ${sell}`,()=>{
  assert.equal(PRICE[rarity],base);
  for(const [id,it] of Object.entries(ITEMS))if(it.type==='gear'&&it.rarity===rarity){assert.equal(basePrice(id),base,id);assert.equal(sellPrice(id),sell,id);}
 });

const natural=n=>Number.isInteger(n)&&n>=1;
test('17 · buy prices are natural numbers, even from a broken price table',()=>{
 for(const it of shopStock())assert.ok(natural(it.price),it.id);
 for(const [v,want] of [[9.5,9],[12.0,12],[3.7,3],[0,1],[-4,1],[NaN,1],['15',15],[0.4,1]])assert.equal(naturalPoints(v),want,String(v));
 const saved=PRICE['희귀'];PRICE['희귀']=20.9;
 try{const s=fresh();addItem(s,'shopPoint',30);assert.equal(basePrice('badmintonRacket'),20);assert.equal(buyItem(s,'badmintonRacket').success,true);assert.equal(shopPoints(s),10);}
 finally{PRICE['희귀']=saved;}
});
test('18 · sell prices are natural numbers',()=>{for(const [id,it] of Object.entries(ITEMS))if(it.type==='gear')assert.ok(natural(sellPrice(id)),id);});
test('19 · shop points stay natural numbers after buying and selling',()=>{
 const s=kit();buyItem(s,'gymShirt');sellGear(s,idx(s,'boxingGlove'),'boxingGlove');sellGear(s,idx(s,'workJacket'),'workJacket');
 assert.ok(natural(shopPoints(s)));for(const e of s.inventory)assert.ok(natural(e.quantity),e.id);
});
test('20 · the shop never shows a decimal price',()=>{
 const s=kit();setItemLevel(s,'badmintonRacket',3);const ui=fakeUI();ui.shop(s);
 const prices=[...ui.html.matchAll(/<strong>([^<]*)P<\/strong>|상점 포인트 <strong>([^<]*)P/g)].map(m=>m[1]??m[2]).filter(x=>x!=='—');
 assert.ok(prices.length>10);for(const p of prices)assert.match(p,/^\d+$/,p);
 handleAction(Object.assign(fakeGame(s),{ui}),'shop-sell',`${idx(s,'badmintonRacket')}:badmintonRacket`);
 assert.match(ui.html,/<strong>12포인트<\/strong>에 판매하시겠습니까/);
});

// ── 착용 중인 장비 ───────────────────────────────────────────
for(const [n,id] of [[21,'badmintonRacket'],[22,'workJacket'],[23,'safetyHelmet']])
 test(`${n} · the equipped ${ITEMS[id].slot} cannot be sold`,()=>{
  const s=kit();wear(s,id);const snap=JSON.stringify(s);
  assert.equal(sellInfo(s,idx(s,id)).state,'equipped');
  const r=sellGear(s,idx(s,id),id);assert.equal(r.success,false);assert.match(r.message,/착용 중/);assert.equal(JSON.stringify(s),snap);
  const ui=fakeUI();ui.shop(s,{sell:ITEMS[id].slot});
  assert.match(ui.html,new RegExp(`${ITEMS[id].name}</strong>[^]*?착용 중[^]*?<button disabled>장착 중</button>`));
 });

// ── 강화된 장비 ──────────────────────────────────────────────
for(const [n,id,level] of [[24,'architecture-hero-weapon',4],[25,'workJacket',3],[26,'architecture-helmet',5]])
 test(`${n} · an enhanced ${ITEMS[id].slot} (+${level}) can be sold`,()=>{
  const s=fresh();addItem(s,id);setItemLevel(s,id,level);
  const info=sellInfo(s,idx(s,id));assert.equal(info.state,'ready');assert.equal(info.level,level);
  const ui=fakeUI();ui.shop(s);assert.match(ui.html,new RegExp(`${ITEMS[id].name} \\+${level}</strong>`));
  assert.equal(sellGear(s,idx(s,id),id).success,true);
 });

test('27 · enhancement never raises the sell price',()=>{
 const s=fresh();addItem(s,'architecture-hero-weapon');
 for(const level of [0,2,5,7]){setItemLevel(s,'architecture-hero-weapon',level);assert.equal(sellInfo(s,0).price,21);}
});

test('28 · coins spent on enhancement are not refunded',()=>{
 const s=fresh();wear(s,'architecture-hero-weapon');addItem(s,COIN_ID,10);
 for(let i=0;i<4;i++)enhanceEquipped(s,'weapon',()=>0);
 const coins=coinCount(s);s.equipment=null;
 const r=sellGear(s,idx(s,'architecture-hero-weapon'),'architecture-hero-weapon');
 assert.equal(r.price,21);assert.equal(coinCount(s),coins,'코인은 그대로(환급 없음)');
});

test('29 · selling the last copy takes its enhancement with it; a new copy starts at +0',()=>{
 const s=fresh();addItem(s,'workJacket');setItemLevel(s,'workJacket',3);
 sellGear(s,0,'workJacket');
 assert.equal(Object.hasOwn(s.flags,'upgrade:workJacket'),false);
 addItem(s,'workJacket');assert.equal(itemLevel(s,'workJacket'),0,'다시 얻으면 +0 부터');
});

test('30 · selling one copy never touches the level of another copy (Revision 81: levels belong to each copy)',()=>{
 const s=fresh();addItem(s,'boxingGlove');addItem(s,'boxingGlove');s.inventory[0].level=5;s.inventory[1].level=2;
 sellGear(s,1,'boxingGlove');
 assert.equal(s.inventory.find(e=>e.id==='boxingGlove').level,5,'남은 개체의 +5 는 그대로');assert.equal(s.inventory.filter(e=>e.id==='boxingGlove').length,1);
 const t=fresh();addItem(t,'boxingGlove');addItem(t,'boxingGlove');t.inventory[0].level=5;
 sellGear(t,0,'boxingGlove');assert.equal(itemLevel(t,'boxingGlove'),0,'+5 개체를 팔면 남은 +0 개체는 +0');
 // 같은 장비 두 개 중 하나를 착용 중이면 앞의 하나만 '착용 중', 나머지 하나는 팔 수 있다
 addItem(s,'boxingGlove');wear(s,'boxingGlove');
 assert.equal(sellInfo(s,idx(s,'boxingGlove',0)).state,'equipped');assert.equal(sellInfo(s,idx(s,'boxingGlove',1)).state,'ready');
 assert.equal(sellGear(s,idx(s,'boxingGlove',1),'boxingGlove').success,true);
 assert.equal(s.equipment,'boxingGlove');assert.ok(s.inventory.some(e=>e.id==='boxingGlove'),'착용한 한 개는 남는다');
});

// ── 거래 흐름 ────────────────────────────────────────────────
function openShop(s){const game=fakeGame(s);handleAction(game,'shop');return game;}
const token=(s,id)=>`${idx(s,id)}:${id}`;
test('31 · a sale removes exactly one item',()=>{
 const s=kit();addItem(s,'boxingGlove');const game=openShop(s),count=s.inventory.length;
 const t=token(s,'boxingGlove');handleAction(game,'shop-sell',t);handleAction(game,'shop-sell-confirm',t);
 assert.equal(s.inventory.length,count-1);assert.equal(s.inventory.filter(e=>e.id==='boxingGlove').length,1);
});
test('32 · a sale pays the exact natural number of points',()=>{
 const s=kit(),game=openShop(s),before=shopPoints(s);const t=token(s,'badmintonRacket');
 handleAction(game,'shop-sell',t);assert.equal(shopPoints(s),before,'확인 전에는 그대로');
 handleAction(game,'shop-sell-confirm',t);assert.equal(shopPoints(s),before+12);assert.equal(game.saves,1);
 assert.match(game.ui.html,new RegExp(`상점 포인트 <strong>${before+12}P`),'보유 포인트가 바로 바뀐다');
 assert.doesNotMatch(game.ui.html,/배드민턴 라켓<\/strong><small/,'판매 목록에서 바로 빠진다');
});
test('33 · cancelling changes nothing',()=>{
 const s=kit(),game=openShop(s),snap=JSON.stringify(s),t=token(s,'capHat');
 handleAction(game,'shop-sell',t);assert.match(game.ui.html,/복싱 헤드기어<\/strong>을\(를\) <strong>6포인트<\/strong>에 판매하시겠습니까/);
 handleAction(game,'shop-sell-cancel');assert.equal(JSON.stringify(s),snap);assert.doesNotMatch(game.ui.html,/판매하시겠습니까/);
 handleAction(game,'shop-sell-confirm',t);assert.equal(JSON.stringify(s),snap,'취소한 뒤의 확인 요청은 무시');
});
test('34 · double-clicking confirm sells only once',()=>{
 const s=kit();addItem(s,'boxingGlove');const game=openShop(s),t=token(s,'boxingGlove'),before=shopPoints(s);
 handleAction(game,'shop-sell',t);handleAction(game,'shop-sell-confirm',t);handleAction(game,'shop-sell-confirm',t);handleAction(game,'shop-sell-confirm',t);
 assert.equal(s.inventory.filter(e=>e.id==='boxingGlove').length,1,'두 번째 글러브는 남는다');
 assert.equal(shopPoints(s),before+6);assert.equal(game.saves,1);
 assert.equal(sellGear(s,Number(t.split(':')[0]),'capHat').success,false,'칸과 장비가 맞지 않으면 팔지 않는다');
});
test('35 · after selling, the shop stays open on the same screen',()=>{
 const s=kit(),game=openShop(s),t=token(s,'workJacket');
 handleAction(game,'shop-tab','helmet');handleAction(game,'shop-sell',t);handleAction(game,'shop-sell-confirm',t);
 assert.equal(game.ui.view,'shop');assert.equal(selectedShop(game.ui,'shop-tab'),'helmet');assert.match(game.ui.html,/내 장비 · 판매/);
});
test('36 · after buying, the buy tab and sell filter stay put',()=>{
 const s=kit(),game=openShop(s);
 handleAction(game,'shop-tab','armor');handleAction(game,'shop-sell-tab','helmet');
 handleAction(game,'shop-buy','architecture-armor');
 assert.ok(s.inventory.some(e=>e.id==='architecture-armor'));assert.equal(game.ui.view,'shop');
 assert.equal(selectedShop(game.ui,'shop-tab'),'armor');assert.equal(selectedShop(game.ui,'shop-sell-tab'),'helmet');
 handleAction(game,'shop-buy','nothing');assert.equal(selectedShop(game.ui,'shop-tab'),'armor','실패해도 그대로');
});
test('37 · the sell filter survives a sale; only 전체 · 무기 · 옷 · 투구 exist',()=>{
 assert.deepEqual(SELL_TABS.map(([,n])=>n),['전체','무기','옷','투구']);
 const s=kit(),game=openShop(s);handleAction(game,'shop-sell-tab','weapon');
 const t=token(s,'boxingGlove');handleAction(game,'shop-sell',t);handleAction(game,'shop-sell-confirm',t);
 assert.equal(selectedShop(game.ui,'shop-sell-tab'),'weapon');
 const sell=game.ui.html.split('aria-label="내 장비 판매"')[1];assert.doesNotMatch(sell,/· 옷|· 투구/);
 handleAction(game,'shop-sell-tab','consumable');assert.equal(selectedShop(game.ui,'shop-sell-tab'),'all','없는 필터는 전체로');
 game.ui.close();handleAction(game,'shop');assert.equal(selectedShop(game.ui,'shop-sell-tab'),SHOP_VIEW_DEFAULT.sell,'새로 열면 기본값');
});

// ── 장비 아이콘 ──────────────────────────────────────────────
const icons=html=>[...html.matchAll(/<canvas class="gear-icon r\d" data-icon="([^"]+)"/g)].map(m=>m[1]);
for(const [n,tab,id] of [[38,'weapon','boxingGlove'],[39,'armor','gymShirt'],[40,'helmet','capHat']])
 test(`${n} · the bag shows a ${tab} icon left of the name`,()=>{
  const s=kit(),ui=fakeUI();ui.inventory(s,tab);
  assert.ok(icons(ui.html).includes(id));
  assert.match(ui.html,new RegExp(`<div class="item-line"><canvas class="gear-icon[^>]*data-icon="${id}"[^>]*></canvas><div><strong>`));
 });
test('41 · J 나의 장비 shows the same icon on every card',()=>{
 const s=kit();wear(s,'badmintonRacket');wear(s,'gymShirt');wear(s,'capHat');const ui=fakeUI();ui.gear(s);
 assert.deepEqual(icons(ui.html),['badmintonRacket','gymShirt','capHat']);
 assert.match(ui.html,/<div class="enh-title"><canvas[^>]*><\/canvas><strong class="enh-name">배드민턴 라켓<\/strong>/);
});
test('42 · the buy list shows icons',()=>{
 const ui=fakeUI();ui.shop(kit(),{tab:'helmet'});
 const buy=ui.html.split('aria-label="내 장비 판매"')[0];
 assert.deepEqual(icons(buy),shopStock().filter(it=>it.slot==='helmet').map(it=>it.id));
});
test('43 · the sell list shows icons',()=>{
 const s=kit(),ui=fakeUI();ui.shop(s);const sell=ui.html.split('aria-label="내 장비 판매"')[1];
 assert.deepEqual(icons(sell),s.inventory.filter(e=>ITEMS[e.id].type==='gear').map(e=>e.id));
});
test('44 · one shared icon renderer draws every piece of gear, and nothing else',()=>{
 assert.equal(equipmentIconHTML(COIN_ID),'');assert.equal(equipmentIconHTML('snack'),'');
 assert.match(equipmentIconHTML('civil-weapon'),new RegExp(`width="${ICON_PX*2}" height="${ICON_PX*2}"`));
 const calls=[];const ctx=new Proxy({},{get:(t,k)=>k in t?t[k]:(...a)=>{calls.push(k);return k==='createRadialGradient'||k==='createLinearGradient'?{addColorStop(){}}:undefined;},set:(t,k,v)=>{t[k]=v;return true;}});
 for(const [id,it] of Object.entries(ITEMS)){if(it.type!=='gear')continue;calls.length=0;
  renderEquipmentIcon({width:64,getContext:()=>ctx},id);assert.ok(calls.includes('save')&&calls.includes('restore'),id);}
 assert.equal(renderEquipmentIcon({width:64,getContext:()=>ctx},'snack'),false);
 const painted=[];const root={querySelectorAll:()=>['boxingGlove','capHat'].map(id=>({width:64,dataset:{icon:id},getContext:()=>{painted.push(id);return ctx;}}))};
 paintEquipmentIcons(root,0);assert.deepEqual(painted,['boxingGlove','capHat']);
 const ui=readFileSync(new URL('../src/ui.js',import.meta.url),'utf8');
 assert.equal((ui.match(/lootShape|drawWeaponIcon/g)||[]).length,0,'UI 에 그림 코드를 복사하지 않는다');
 assert.match(ui,/paintEquipmentIcons\(this\.content\)/);
});

// ── 저장 ────────────────────────────────────────────────────
function roundTrip(s){const mem=new Map(),svc=new SaveService(new LocalSaveRepository({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)}));svc.save(s);return svc.load(s.slot);}
test('45 · a sold item does not come back after save and load',()=>{
 const s=kit();setItemLevel(s,'workJacket',2);sellGear(s,idx(s,'workJacket'),'workJacket');
 const loaded=roundTrip(s);assert.equal(loaded.inventory.some(e=>e.id==='workJacket'),false);assert.equal(itemLevel(loaded,'workJacket'),0);
});
test('46 · earned shop points survive save and load',()=>{
 const s=kit();sellGear(s,idx(s,'badmintonRacket'),'badmintonRacket');const points=shopPoints(s);
 assert.equal(shopPoints(roundTrip(s)),points);assert.equal(points,72);
});
test('47 · equipment state stays valid after selling around it',()=>{
 const s=kit();wear(s,'boxingGlove');wear(s,'gymShirt');wear(s,'capHat');
 sellGear(s,idx(s,'badmintonRacket'),'badmintonRacket');sellGear(s,idx(s,'workJacket'),'workJacket');sellGear(s,idx(s,'safetyHelmet'),'safetyHelmet');
 const loaded=roundTrip(s);
 assert.deepEqual([loaded.equipment,loaded.armor,loaded.helmet],['boxingGlove','gymShirt','capHat']);
 for(const id of [loaded.equipment,loaded.armor,loaded.helmet])assert.ok(loaded.inventory.some(e=>e.id===id));
});

// ── 고유 장비 ────────────────────────────────────────────────
// 2026-09-28: 학과 영웅 옷(탐방 보상)도 몬스터가 떨어뜨려 다시 얻을 수 있게 되어 팔 수 있다. 상점 구매 목록에는 여전히 없다.
test('48 · tour department armor can now drop again, so it sells like other gear but is still not in the buy list',()=>{
 assert.deepEqual(Object.keys(ITEMS).filter(isUniqueGear),[],'다시 얻을 수 없는 장비는 이제 없다');
 for(const [,armor] of Object.values(DEPARTMENT_GEAR)){assert.equal(ITEMS[armor].drops,true);assert.ok(!shopStock().some(it=>it.id===armor),armor);}
 const s=fresh();addItem(s,'draftMantle');const before=shopPoints(s);
 assert.equal(sellInfo(s,0).state,'ready');assert.equal(sellInfo(s,0).price,21);
 assert.equal(sellGear(s,0,'draftMantle').success,true);assert.equal(shopPoints(s),before+21);
});
