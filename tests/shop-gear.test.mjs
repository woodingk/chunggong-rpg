import {landAttack as attack} from './attack-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {ITEMS,SLOTS,SLOT_LABEL,SLOT_FIELD,RARITY_ORDER,PRICE,addItem,equipItem,equipped,playerStats,
        weaponStats,shopPoints,shopStock,buyItem,enhanceEquipped,WEAPON_STYLES} from '../src/inventory.js';
import {makeMonster,updateCombat,MONSTER_TYPES,REFERENCE_HIT} from '../src/combat.js';
import {damagePlayer} from '../src/boss-combat.js';
import {CONFIG,COMBAT} from '../src/config.js';
import {SPAWNS,NEUTRAL_SPAWNS,SPAWN_POINTS} from '../src/simulation.js';
import {OUTDOOR_OBJECTS,solid,insidePolygon} from '../src/world.js';
import {nearest} from '../src/interactions.js';
import {CAMPUS_PROPS} from '../src/campus-props.js';
import {SaveService,LocalSaveRepository} from '../src/save.js';
const silent=()=>{};
const fresh=()=>{const s=createState('machine');s.monsters=[];s.drops=[];s.npcs=[];s.balls=[];s.effects=[];return s;};

test('every slot has a full 보통→레전드 ladder and only the top tiers are per-department',()=>{
 assert.deepEqual(SLOTS.map(s=>s.label),['무기','옷','투구']);
 const stock=shopStock(),bySlot={};
 for(const it of stock)(bySlot[it.slot]??=[]).push(it);
 for(const {slot,label} of SLOTS){
  const list=bySlot[slot];
  assert.ok(list?.length,`${label} 칸에 파는 물건이 있다`);
  // 옷의 영웅은 학과별 4종(탐방 보상 전용 · 상점에 없음)뿐이다 — 공용 영웅 옷 '현장 조끼'는 2026-09-27 에 없앴다.
  const sold=slot==='armor'?RARITY_ORDER.filter(r=>r!=='영웅'):RARITY_ORDER;
  for(const r of sold)assert.ok(list.some(it=>it.rarity===r),`${label}: ${r} 등급이 있다`);
  if(slot==='armor')assert.equal(list.some(it=>it.rarity==='영웅'),false,'옷 영웅은 상점에서 팔지 않는다');
  // 무기는 영웅·레전드가 학과별 4종씩(2026-09-26 무기 리워크), 옷·투구는 아직 레전드만 학과별이다.
  // 무기 · 투구는 영웅 · 레전드가 학과별 4종씩 상점에 있다(투구 2026-09-27). 옷 영웅은 보상 전용이라 상점에 없다.
  const perDept=slot==='armor'?['레전드']:['영웅','레전드'];
  for(const r of perDept){
   const tier=list.filter(it=>it.rarity===r);
   assert.equal(tier.length,4,`${label} ${r}는 학과 4종`);
   assert.deepEqual(tier.map(it=>it.department).sort(),['architecture','civil','electric','machine']);
  }
  for(const it of list.filter(it=>!perDept.includes(it.rarity)))assert.equal(it.department,undefined,`${it.name}: 학과 등급이 아니면 학과가 없다`);
 }
 // 등급이 오를수록 비싸다
 for(let i=1;i<RARITY_ORDER.length;i++)assert.ok(PRICE[RARITY_ORDER[i]]>PRICE[RARITY_ORDER[i-1]]);
});

test('each slot equips independently and its stats stack',()=>{
 const s=fresh();
 const wear=id=>{addItem(s,id);equipItem(s,s.inventory.findIndex(e=>e.id===id));};
 wear('boxingGlove');wear('workJacket');wear('architecture-hero-helmet');
 assert.deepEqual(equipped(s).map(e=>e.id),['boxingGlove','workJacket','architecture-hero-helmet']);
 const total=playerStats(s);
 assert.deepEqual(total,{power:ITEMS.boxingGlove.power,defense:ITEMS.workJacket.defense+ITEMS['architecture-hero-helmet'].defense});
 // 한 칸을 바꿔도 다른 칸은 그대로
 wear('safetyHelmet');
 assert.equal(s.helmet,'safetyHelmet');assert.equal(s.armor,'workJacket');assert.equal(s.equipment,'boxingGlove');
});

test('armour pieces reduce incoming damage together',()=>{
 const bare=fresh(),kitted=fresh();
 const wear=(s,id)=>{addItem(s,id);equipItem(s,s.inventory.findIndex(e=>e.id===id));};
 for(const s of [bare,kitted])wear(s,'boxingGlove');
 wear(kitted,'workJacket');wear(kitted,'architecture-hero-helmet');
 for(const s of [bare,kitted]){s.player.invulnerable=0;damagePlayer(s,20,'시험',silent);}
 const guard=ITEMS.workJacket.defense+ITEMS['architecture-hero-helmet'].defense;
 assert.equal(kitted.player.hp-bare.player.hp,guard,'옷+투구 방어력만큼 덜 아프다');
});

test('monsters drop one shop point each and the boss drops ten',()=>{
 const s=fresh();Object.assign(s.player,{x:620,y:250});
 addItem(s,'boxingGlove');equipItem(s,0);
 s.monsters=[makeMonster('golem',628,250)];s.monsters[0].hp=1;
 attack(s,'light',{x:1,y:0},silent);
 const point=s.drops.find(d=>d.itemId==='shopPoint');
 assert.ok(point,'상점 포인트가 떨어진다');
 assert.equal(point.quantity,1);
 const b=fresh();Object.assign(b.player,{x:620,y:250});
 addItem(b,'boxingGlove');equipItem(b,0);
 b.monsters=[makeMonster('boss',628,250)];b.monsters[0].hp=1;
 attack(b,'light',{x:1,y:0},silent);
 updateCombat(b,2,silent);   // Revision 78: 보스 보상 분출(약 1초)
 const bp=b.drops.filter(d=>d.itemId==='shopPoint');assert.equal(bp.length,50);assert.ok(bp.every(d=>d.quantity===1));
});

test('buying spends points, refuses when short and never half-charges',()=>{
 const s=fresh();
 addItem(s,'shopPoint',PRICE['희귀']-1);
 const before=JSON.stringify(s.inventory);
 const poor=buyItem(s,'safetyHelmet');
 assert.equal(poor.success,false);
 assert.match(poor.message,/포인트/);
 assert.equal(JSON.stringify(s.inventory),before,'실패하면 가방은 그대로');
 addItem(s,'shopPoint',1);
 assert.equal(shopPoints(s),PRICE['희귀']);
 const ok=buyItem(s,'safetyHelmet');
 assert.equal(ok.success,true);
 assert.equal(shopPoints(s),0);
 assert.ok(s.inventory.some(e=>e.id==='safetyHelmet'));
 assert.equal(buyItem(s,'safetyHelmet').success,false,'같은 장비를 두 번 사지 않는다');
 assert.equal(buyItem(s,'chungCoin').success,false,'상점에 없는 물건(충공 코인)은 못 산다');
});

test('the shop sits by the guard post just inside the front gate',()=>{
 const post=CAMPUS_PROPS.find(o=>o.id==='guard-post');
 assert.ok(post,'수위실이 있다');
 assert.equal(post.solid,true,'수위실 안으로는 들어가지 않는다');
 assert.ok(solid({x:post.x+post.w/2,y:post.y+post.d/2},'campus'));
 const shop=OUTDOOR_OBJECTS.find(o=>o.id==='shop');
 assert.ok(shop&&shop.type==='shop');
 // nearest() 가 쓰는 대표 좌표는 수위실 한가운데다 — 어느 쪽에서 다가와도 거리가 비슷해진다
 const spot={x:shop.x+shop.w/2,y:shop.y+shop.d+2};
 assert.ok(Math.abs(spot.x-(post.x+post.w/2))<1&&Math.abs(spot.y-(post.y+post.d/2))<1,
  `대표 좌표 ${JSON.stringify(spot)} 가 수위실 중심과 어긋난다`);
 assert.ok(shop.reach>post.w,'건물보다 넓은 상호작용 반경을 가진다');
 assert.ok(insidePolygon(spot),'학교 부지 안이다');
 const gate={x:514,y:537};
 assert.ok(Math.hypot(spot.x-gate.x,spot.y-gate.y)<60,'교문 가까이다');
 // 수위실이 본관 좌측 통로를 막지 않는다
 for(let y=380;y<525;y++)assert.equal(solid({x:468,y}),false,`본관 좌측 통로 y${y}`);
});

test('walking anywhere around the guard post brings up the shop prompt',()=>{
 const shop=OUTDOOR_OBJECTS.find(o=>o.id==='shop');
 const post=CAMPUS_PROPS.find(o=>o.id==='guard-post');
 const centre={x:shop.x+shop.w/2,y:shop.y+shop.d+2};
 const base={scene:'campus',npcs:[],drops:[],balls:[],monsters:[],player:{x:0,y:0}};
 // 네 면 모두에서 F 가 떠야 한다
 const sides={
  '창구 앞':{x:post.x+post.w/2,y:post.y+post.d+4},
  '교문 쪽':{x:post.x-4,y:post.y+post.d/2},
  '건물 뒤':{x:post.x+post.w/2,y:post.y-5},
  '운동장 쪽':{x:post.x+post.w+5,y:post.y+post.d/2},
 };
 for(const [label,p] of Object.entries(sides)){
  assert.equal(solid(p,'campus',1.6),false,`${label} 에 설 수 있다`);
  assert.equal(nearest({...base,player:p})?.type,'shop',`${label} 에서 F 가 뜬다`);
 }
 // 반경 안에서 걸을 수 있는 곳이면 어디서든 반응한다
 let hit=0,total=0;
 for(let x=post.x-20;x<=post.x+post.w+20;x++)for(let y=post.y-20;y<=post.y+post.d+20;y++){
  if(Math.hypot(x-centre.x,y-centre.y)>shop.reach-1)continue;          // 반경 밖은 셈에서 뺀다
  if(solid({x,y},'campus',1.6)||!insidePolygon({x,y}))continue;
  total++;if(nearest({...base,player:{x,y}})?.type==='shop')hit++;
 }
 assert.ok(total>50,`반경 안 걸을 수 있는 지점 ${total}곳`);
 assert.equal(hit,total,`반경 안 ${total}곳 중 ${hit}곳만 반응`);
 // 건물 한쪽 면에만 붙어야 하던 이전(반경 9)보다 확실히 넓어졌다
 let narrow=0;
 for(let x=post.x-20;x<=post.x+post.w+20;x++)for(let y=post.y-20;y<=post.y+post.d+20;y++){
  if(solid({x,y},'campus',1.6)||!insidePolygon({x,y}))continue;
  if(Math.hypot(x-centre.x,y-centre.y)<9)narrow++;
 }
 assert.ok(total>narrow*2,`넓어진 범위 ${total} vs 예전 반경 ${narrow}`);
 // 교문 한복판처럼 떨어진 곳에서는 뜨지 않는다
 assert.notEqual(nearest({...base,player:{x:514,y:537}})?.type,'shop','교문에서는 뜨지 않는다');
 assert.ok(Math.hypot(centre.x-514,centre.y-537)>shop.reach);
});

test('the spawn budget really doubled',()=>{
 assert.equal(CONFIG.maxMonsters,62);
 assert.equal(CONFIG.spawnClassSeconds,1);
 assert.equal(CONFIG.spawnAfterSchoolSeconds,.6);
 assert.equal(SPAWNS.length,40,'학과 자리 12 → 40');
 assert.ok(SPAWN_POINTS.length>=CONFIG.maxMonsters,'동시 최대치를 채울 만큼 자리가 있다');
 // 학과마다 정확히 열 자리 · 근접 다섯 · 원거리 다섯
 const byDept={};
 for(const p of SPAWNS)(byDept[MONSTER_TYPES[p.kind].dept]??=[]).push(MONSTER_TYPES[p.kind].attack);
 assert.equal(Object.keys(byDept).length,4);
 for(const [dept,list] of Object.entries(byDept)){
  assert.equal(list.length,10,dept+' 는 열 자리');
  assert.equal(list.filter(a=>a==='melee').length,5,dept+' 근접 다섯');
 }
 // 자리끼리 너무 붙어 있지 않다(같은 자리 두 마리가 겹치지 않을 만큼)
 for(let i=0;i<SPAWN_POINTS.length;i++)for(let j=i+1;j<SPAWN_POINTS.length;j++){
  const a=SPAWN_POINTS[i],b=SPAWN_POINTS[j];
  assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=CONFIG.spawnSpacing,`${a.kind}(${a.x},${a.y})와 ${b.kind}(${b.x},${b.y})가 너무 붙어 있다`);
 }
});

test('saves carry the three slots and old saves without the helmet slot still load',()=>{
 const s=fresh();
 for(const id of ['boxingGlove','workJacket','architecture-hero-helmet']){
  addItem(s,id);equipItem(s,s.inventory.findIndex(e=>e.id===id));
 }
 const mem=new Map();
 const svc=new SaveService(new LocalSaveRepository({getItem:k=>mem.get(k)||null,setItem:(k,v)=>mem.set(k,v)}));
 svc.save(s);
 const loaded=svc.load(s.slot);
 for(const {id} of SLOTS)assert.equal(loaded[id],s[id],id);
 // 투구 칸이 없던 예전 저장 파일
 const legacy=JSON.parse(JSON.stringify(s));
 delete legacy.helmet;
 mem.clear();svc.save(legacy);
 const old=svc.load(legacy.slot);
 assert.equal(old.equipment,'boxingGlove');
 assert.equal(playerStats(old).defense,ITEMS.workJacket.defense,'있는 칸만 계산된다');
});

// 2026-09-27 · 작업대 강화는 J 나의 장비의 충공 코인 강화로 옮겨졌다. 상점 포인트는 강화에 쓰이지 않는다.
test('enhancement spends chung coins, never shop points',()=>{
 const s=fresh();
 addItem(s,'boxingGlove');equipItem(s,0);
 addItem(s,'shopPoint',50);
 assert.equal(enhanceEquipped(s,'weapon',()=>0).ok,false,'상점 포인트로는 강화할 수 없다');
 assert.equal(shopPoints(s),50);
 addItem(s,'chungCoin',3);
 const r=enhanceEquipped(s,'weapon',()=>0);
 assert.equal(r.success,true,r.message);
 assert.equal(s.inventory.find(e=>e.id==='chungCoin').quantity,2);
 assert.equal(shopPoints(s),50);
});

test('inventory labels every gear piece with its slot',()=>{
 for(const [id,item] of Object.entries(ITEMS)){
  if(item.type!=='gear')continue;
  assert.ok(SLOT_LABEL[item.slot],`${id} 에 칸 표시가 있다`);
  assert.ok(SLOT_FIELD[item.slot],`${id} 의 착용 칸이 있다`);
 }
 assert.equal(ITEMS.shopPoint.type,'consumable','상점 포인트는 소모품 칸에 들어간다');
});

// ── 몬스터 체력 · 무기 등급별 타격 수 ───────────────────

// 등급별 무기 한 대가 실제로 주는 피해량(맨몸 보정 포함, 강화·장갑 없음).
function tierHit(rarity){
 const list=Object.keys(WEAPON_STYLES).filter(id=>ITEMS[id]?.rarity===rarity);
 const avg=list.reduce((sum,id)=>sum+ITEMS[id].power,0)/list.length;
 return (COMBAT.baseAttack+avg)*COMBAT.damageScale;
}
const hitsToKill=(kind,rarity)=>Math.ceil(MONSTER_TYPES[kind].hp/tierHit(rarity));
const departmentKinds=Object.keys(MONSTER_TYPES).filter(k=>MONSTER_TYPES[k].dept);
const average=list=>list.reduce((a,b)=>a+b,0)/list.length;

test('an ordinary weapon needs about ten swings, rare eight and legendary five',()=>{
 const common=departmentKinds.map(k=>hitsToKill(k,'보통'));
 const rare=departmentKinds.map(k=>hitsToKill(k,'희귀'));
 const legend=departmentKinds.map(k=>hitsToKill(k,'레전드'));
 assert.ok(Math.abs(average(common)-10)<=1,`보통 평균 ${average(common).toFixed(1)}대`);
 assert.ok(Math.abs(average(rare)-8)<=1,`희귀 평균 ${average(rare).toFixed(1)}대`);
 assert.ok(Math.abs(average(legend)-5)<=1,`레전드 평균 ${average(legend).toFixed(1)}대`);
 // 등급이 오를수록 언제나 덜 때려도 된다
 for(const k of departmentKinds){
  assert.ok(hitsToKill(k,'보통')>=hitsToKill(k,'희귀'),k);
  assert.ok(hitsToKill(k,'희귀')>=hitsToKill(k,'영웅'),k);
  assert.ok(hitsToKill(k,'영웅')>=hitsToKill(k,'레전드'),k);
 }
 // 가장 단단한 몬스터도 보통 무기로 14대 안에는 쓰러진다
 assert.ok(Math.max(...common)<=14,`가장 단단한 쪽 ${Math.max(...common)}대`);
 assert.ok(Math.min(...common)>=7,`가장 약한 쪽 ${Math.min(...common)}대`);
});

test('monster health is derived from hits, not typed in by hand',()=>{
 for(const kind of departmentKinds){
  const t=MONSTER_TYPES[kind];
  assert.ok(Number.isInteger(t.hits),`${kind} 에 hits 가 있다`);
  assert.equal(t.hp,Math.round(t.hits*REFERENCE_HIT),`${kind} 체력은 hits × 기준 피해`);
  assert.equal(t.hp,t.maxHp??t.hp);
 }
 assert.equal(Math.round(REFERENCE_HIT*10)/10,22.4);
});

test('a real fight with each weapon tier lands on the promised swing count',()=>{
 // 근접 몬스터를 제자리에 고정해 사거리 변수를 없앤 뒤, 실제로 몇 번 때려야 쓰러지는지 센다.
 const target='servo';
 for(const [rarity,weapon] of [['보통','boxingGlove'],['희귀','badmintonRacket'],['레전드','machine-weapon']]){
  const s=createState('machine');Object.assign(s.player,{x:620,y:250});
  s.monsters=[makeMonster(target,628,250)];s.drops=[];s.npcs=[];s.balls=[];s.effects=[];
  addItem(s,weapon);equipItem(s,0);
  const perHit=(COMBAT.baseAttack+ITEMS[weapon].power)*COMBAT.damageScale;
  const expected=Math.ceil(MONSTER_TYPES[target].hp/perHit);
  let swings=0;
  while(s.monsters.length&&swings<60){
   Object.assign(s.monsters[0],{x:628,y:250,aggro:0,phase:'wander',hitstop:0});   // 도망·밀림 없이 제자리
   s.player.attackCooldown=0;
   if(attack(s,'light',{x:1,y:0},silent))swings++;
  }
  assert.equal(s.monsters.length,0,`${rarity} ${weapon} 로 쓰러뜨렸다`);
  assert.ok(Math.abs(swings-expected)<=1,`${rarity} ${weapon}: ${swings}대 (계산상 ${expected}대)`);
 }
 // 등급 사이의 차이가 실제 타격 수로도 드러난다
 const swingsFor=weapon=>{
  const s=createState('machine');Object.assign(s.player,{x:620,y:250});
  s.monsters=[makeMonster(target,628,250)];s.drops=[];s.npcs=[];s.balls=[];s.effects=[];
  addItem(s,weapon);equipItem(s,0);
  let n=0;
  while(s.monsters.length&&n<60){
   Object.assign(s.monsters[0],{x:628,y:250,aggro:0,phase:'wander',hitstop:0});
   s.player.attackCooldown=0;if(attack(s,'light',{x:1,y:0},silent))n++;
  }
  return n;
 };
 const common=swingsFor('boxingGlove'),rare=swingsFor('badmintonRacket'),legend=swingsFor('machine-weapon');
 assert.ok(common>rare&&rare>legend,`보통 ${common} > 희귀 ${rare} > 레전드 ${legend}`);
 assert.ok(common>=9&&common<=12,`보통 ${common}대`);
 assert.ok(rare>=7&&rare<=10,`희귀 ${rare}대`);
 assert.ok(legend>=4&&legend<=7,`레전드 ${legend}대`);
});

test('the front gate keeps only the guard post, with a one-person gap beside it',()=>{
 assert.equal(OUTDOOR_OBJECTS.some(o=>o.id==='notice'),false,'학교 게시판은 없앴다');
 const post=CAMPUS_PROPS.find(o=>o.id==='guard-post'),gate=CAMPUS_PROPS.find(o=>o.id==='main-gate');
 const gap=post.x-(gate.x+gate.w);
 assert.ok(gap>0&&gap<=8,`교문과 수위실 사이 틈 ${gap} (사람 하나 폭)`);
 assert.ok(Math.abs((post.y+post.d)-gate.y)<=8,'수위실이 교문 라인에 붙어 있다');
 // 그 틈으로 실제로 지나갈 수 있다
 let walkable=0;
 for(let x=gate.x+gate.w-2;x<post.x;x+=.5)if(!solid({x,y:post.y+post.d},'campus',1.6))walkable++;
 assert.ok(walkable>0,'교문 옆 틈으로 사람이 지나간다');
 // 교문 통로 자체는 그대로 열려 있다
 for(let x=gate.x+4;x<gate.x+gate.w-4;x+=2)assert.equal(solid({x,y:gate.y-6},'campus',1.6),false,`교문 통로 x${x}`);
});
