// Revision 88 · 수위실 상점 충공 코인 구매 — 5점 = 1개, 1 · 5 · 10개 묶음(5 · 25 · 50점), 할인 없음, 판매 불가.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ITEMS,PRICE,addItem,shopPoints,coinCount,shopStock,basePrice,sellPrice,sellInfo,itemLevel,
 buyCoins,COIN_PACKS,COIN_PRICE,coinPackPrice} from '../src/inventory.js';
import {COIN_ID} from '../src/enhancement.js';
import {CONFIG} from '../src/config.js';
import {createState} from '../src/state.js';
import {UI} from '../src/ui.js';
import {handleAction} from '../src/actions.js';
import {runEnhancement} from '../src/progression-ui.js';

const fresh=()=>{const s=createState('machine');s.monsters=[];s.drops=[];s.npcs=[];s.balls=[];s.effects=[];return s;};
function fakeUI(){return Object.assign(Object.create(UI.prototype),{html:'',toasts:[],show(h){this.view=null;this.html=h;},toast(t){this.toasts.push(t);},close(){this.view=null;}});}
function fakeGame(s){return {state:s,ui:fakeUI(),running:true,keys:{clear(){}},saves:0,save(){this.saves++;return true;}};}
const snapshot=s=>JSON.stringify(s.inventory);

test('1 · price table: 5 points per coin, packs of 1 · 5 · 10 cost 5 · 25 · 50 (no discount)',()=>{
 assert.equal(COIN_PRICE,5);assert.deepEqual([...COIN_PACKS],[1,5,10]);
 assert.deepEqual(COIN_PACKS.map(coinPackPrice),[5,25,50]);
});

for(const n of [1,5,10])test(`2 · buying ${n} coin(s) spends ${n*5} points and adds to the coin stack`,()=>{
 const s=fresh();addItem(s,'shopPoint',60);addItem(s,COIN_ID,3);
 const r=buyCoins(s,n);
 assert.equal(r.success,true);assert.equal(shopPoints(s),60-n*5);assert.equal(coinCount(s),3+n);
 assert.equal(s.inventory.filter(e=>e.id===COIN_ID).length,1,'기존 코인 칸에 쌓인다');
});

test('3 · not enough points: nothing changes',()=>{
 for(const [have,n] of [[4,1],[24,5],[49,10],[0,1]]){
  const s=fresh();if(have)addItem(s,'shopPoint',have);const before=snapshot(s);
  const r=buyCoins(s,n);
  assert.equal(r.success,false);assert.match(r.message,/더 필요/);assert.equal(snapshot(s),before);
 }
});

test('4 · only the three packs can be bought',()=>{
 const s=fresh();addItem(s,'shopPoint',100);const before=snapshot(s);
 for(const n of [0,2,3,-1,1.5,11,NaN])assert.equal(buyCoins(s,n).success,false,String(n));
 assert.equal(snapshot(s),before);
});

test('5 · a full bag: buys only when a coin stack exists or the points stack is used up',()=>{
 const fill=(s)=>{for(let i=0;s.inventory.length<CONFIG.inventorySlots;i++)addItem(s,'boxingGlove');};
 const a=fresh();addItem(a,'shopPoint',30);fill(a);const before=snapshot(a);
 assert.equal(buyCoins(a,1).success,false,'포인트 칸이 남고 빈 칸 없음');assert.equal(snapshot(a),before);
 const b=fresh();addItem(b,'shopPoint',25);fill(b);
 assert.equal(buyCoins(b,5).success,true,'포인트를 다 써서 빈 칸이 생긴다');assert.equal(coinCount(b),5);assert.equal(shopPoints(b),0);
 const c=fresh();addItem(c,'shopPoint',30);addItem(c,COIN_ID,1);fill(c);
 assert.equal(buyCoins(c,1).success,true,'코인 칸이 있으면 쌓인다');assert.equal(coinCount(c),2);
});

test('6 · coins cannot be sold; equipment prices and sell prices are unchanged',()=>{
 const s=fresh();addItem(s,'shopPoint',10);buyCoins(s,1);
 const i=s.inventory.findIndex(e=>e.id===COIN_ID);assert.equal(sellInfo(s,i).state,'invalid');
 assert.deepEqual({...PRICE},{'보통':10,'희귀':20,'영웅':35,'레전드':50});
 for(const it of shopStock())assert.equal(it.price,PRICE[it.rarity]);
 assert.deepEqual(['보통','희귀','영웅','레전드'].map(r=>sellPrice(shopStock().find(it=>it.rarity===r).id)),[6,12,21,30]);
 assert.equal(shopStock().some(it=>it.id===COIN_ID),false,'장비 목록에는 코인이 섞이지 않는다');
});

test('7 · shop UI shows the coin row with 1개 구매 5점 / 5개 25점 / 10개 50점, disabled when short',()=>{
 const s=fresh();addItem(s,'shopPoint',12);const ui=fakeUI();ui.shop(s);
 const buy=ui.html.split('aria-label="내 장비 판매"')[0];
 assert.match(buy,/<strong>충공 코인<\/strong>/);assert.match(buy,/장비 강화에 사용하는 코인/);
 // Revision 89: 버튼은 확인 창을 연다(shop-buy-ask)
 assert.match(buy,/data-action="shop-buy-ask" data-value="coin:1">1개 구매 <b>5점<\/b>/);
 assert.match(buy,/data-action="shop-buy-ask" data-value="coin:5" disabled>5개 <b>25점<\/b>/);
 assert.match(buy,/data-action="shop-buy-ask" data-value="coin:10" disabled>10개 <b>50점<\/b>/);
});

test('8 · shop → buy 10 coins → points spent → J enhancement uses the bought coins',()=>{
 const s=fresh();addItem(s,'boxingGlove');s.equipment='boxingGlove';addItem(s,'shopPoint',55);
 const game=fakeGame(s);
 handleAction(game,'shop');assert.equal(game.ui.view,'shop');
 handleAction(game,'shop-buy-ask','coin:10');assert.equal(coinCount(s),0,'확인 전에는 사지 않는다');
 handleAction(game,'shop-buy-confirm','coin:10');
 assert.equal(shopPoints(s),5);assert.equal(coinCount(s),10);assert.equal(game.saves,1,'구매하면 저장');
 assert.match(game.ui.toasts.at(-1),/충공 코인 10개를 샀습니다/);assert.equal(game.ui.view,'shop','상점은 그대로 열려 있다');
 assert.match(game.ui.html,/보유 <strong>10개<\/strong>/);
 assert.match(game.ui.html,/data-value="coin:10" disabled/,'포인트가 모자라면 버튼이 막힌다');
 handleAction(game,'shop-coin','10');assert.match(game.ui.toasts.at(-1),/45점 더 필요/);assert.equal(coinCount(s),10);
 // J 나의 장비 강화 버튼과 같은 처리
 const before=coinCount(s);runEnhancement(game,'weapon',()=>0,()=>{});
 assert.ok(coinCount(s)<before,'산 코인이 강화에 쓰인다');assert.equal(itemLevel(s,'boxingGlove'),1);
});
