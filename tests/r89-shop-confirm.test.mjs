// Revision 89 · 수위실 상점 — 충공 코인 보유 수 표시 · 구매 확인 창(코인 · 무기 · 옷 · 투구).
import test from 'node:test';
import assert from 'node:assert/strict';
import {addItem,shopPoints,coinCount,shopStock} from '../src/inventory.js';
import {COIN_ID} from '../src/enhancement.js';
import {createState} from '../src/state.js';
import {UI,shopBuyTarget} from '../src/ui.js';
import {handleAction} from '../src/actions.js';

const fresh=()=>{const s=createState('machine');s.monsters=[];s.drops=[];s.npcs=[];s.balls=[];s.effects=[];return s;};
function fakeUI(){return Object.assign(Object.create(UI.prototype),{html:'',toasts:[],show(h){this.view=null;this.html=h;},toast(t){this.toasts.push(t);},close(){this.view=null;}});}
function openShop(s){const game={state:s,ui:fakeUI(),running:true,keys:{clear(){}},saves:0,save(){this.saves++;return true;}};handleAction(game,'shop');return game;}
const buyPane=html=>html.split('aria-label="내 장비 판매"')[0];

test('1 · the coin row and the wallet show how many chung coins are owned',()=>{
 const s=fresh();addItem(s,'shopPoint',30);addItem(s,COIN_ID,7);const g=openShop(s);
 assert.match(buyPane(g.ui.html),/class="coin-owned">보유 <strong>7개<\/strong>/);
 assert.match(g.ui.html,/class="shop-wallet">상점 포인트 <strong>30P<\/strong> · 충공 코인 <strong>7개<\/strong>/);
 handleAction(g,'shop-buy-ask','coin:5');handleAction(g,'shop-buy-confirm','coin:5');
 assert.match(g.ui.html,/보유 <strong>12개<\/strong>/,'사면 바로 늘어난 수가 보인다');
});

test('2 · pressing a coin pack only opens a confirmation; 구매 buys once, 취소 buys nothing',()=>{
 const s=fresh();addItem(s,'shopPoint',30);const g=openShop(s);
 handleAction(g,'shop-buy-ask','coin:5');
 assert.equal(coinCount(s),0);assert.equal(shopPoints(s),30);assert.equal(g.saves,0);
 assert.match(g.ui.html,/aria-label="구매 확인"/);assert.match(g.ui.html,/<strong>충공 코인 5개<\/strong>을\(를\) <strong>25포인트<\/strong>에 구매하시겠습니까\?/);
 assert.match(g.ui.html,/30P → 구매 후 5P · 충공 코인 0개 → 5개/);
 assert.match(g.ui.html,/data-action="shop-buy-ask" data-value="coin:1" disabled/,'확인 중에는 다른 구매 버튼을 막는다');
 handleAction(g,'shop-buy-cancel');assert.equal(coinCount(s),0);assert.doesNotMatch(g.ui.html,/aria-label="구매 확인"/);
 handleAction(g,'shop-buy-ask','coin:5');handleAction(g,'shop-buy-confirm','coin:5');
 assert.equal(coinCount(s),5);assert.equal(shopPoints(s),5);assert.equal(g.saves,1);
 handleAction(g,'shop-buy-confirm','coin:5');assert.equal(coinCount(s),5,'연타해도 한 번만 산다');
 assert.equal(g.ui.view,'shop');
});

for(const slot of ['weapon','armor','helmet'])test(`3 · ${slot}: 구매 opens a confirmation, buying happens only on confirm`,()=>{
 const s=fresh();addItem(s,'shopPoint',100);const g=openShop(s);handleAction(g,'shop-tab',slot);
 const it=shopStock().find(x=>x.slot===slot&&x.price<=100&&!s.inventory.some(e=>e.id===x.id));
 handleAction(g,'shop-buy-ask',`gear:${it.id}`);
 assert.equal(s.inventory.some(e=>e.id===it.id),false,'아직 사지 않았다');assert.equal(shopPoints(s),100);
 assert.match(g.ui.html,new RegExp(`<strong>${it.name}</strong>을\\(를\\) <strong>${it.price}포인트</strong>에 구매하시겠습니까`));
 handleAction(g,'shop-buy-confirm',`gear:${it.id}`);
 assert.equal(s.inventory.filter(e=>e.id===it.id).length,1);assert.equal(shopPoints(s),100-it.price);
 assert.match(g.ui.toasts.at(-1),/샀습니다/);
});

test('4 · a confirm that does not match the pending purchase does nothing; tab change cancels it',()=>{
 const s=fresh();addItem(s,'shopPoint',100);const g=openShop(s);
 handleAction(g,'shop-buy-confirm','coin:10');assert.equal(coinCount(s),0,'확인 창 없이 확인만 눌러도 안 산다');
 handleAction(g,'shop-buy-ask','coin:1');handleAction(g,'shop-buy-confirm','coin:10');assert.equal(coinCount(s),0,'다른 상품 확인은 무시');
 handleAction(g,'shop-tab','armor');assert.doesNotMatch(g.ui.html,/aria-label="구매 확인"/,'탭을 바꾸면 확인 창이 닫힌다');
 handleAction(g,'shop-buy-confirm','coin:1');assert.equal(coinCount(s),0);
 assert.equal(shopBuyTarget('coin:3'),null);assert.equal(shopBuyTarget('gear:nothing'),null);
 handleAction(g,'shop-buy-ask','coin:3');assert.doesNotMatch(g.ui.html,/aria-label="구매 확인"/,'없는 상품은 확인 창도 열지 않는다');
});

test('5 · buy and sell confirmations never show at the same time',()=>{
 const s=fresh();addItem(s,'shopPoint',100);addItem(s,'badmintonRacket');const g=openShop(s);
 const i=s.inventory.findIndex(e=>e.id==='badmintonRacket'),t=`${i}:badmintonRacket`;
 handleAction(g,'shop-sell',t);assert.match(g.ui.html,/aria-label="판매 확인"/);
 handleAction(g,'shop-buy-ask','coin:1');assert.match(g.ui.html,/aria-label="구매 확인"/);assert.doesNotMatch(g.ui.html,/aria-label="판매 확인"/);
 handleAction(g,'shop-sell',t);assert.match(g.ui.html,/aria-label="판매 확인"/);assert.doesNotMatch(g.ui.html,/aria-label="구매 확인"/);
});
