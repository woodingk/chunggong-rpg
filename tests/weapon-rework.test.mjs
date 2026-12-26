import {landAttack as attack} from './attack-test-helper.mjs';
// 2026-09-26 무기 리워크: 무기 10종(보통·희귀 공용 + 학과별 영웅·레전드), 세 가지 공격 모션군,
// 실제 손 위치에 붙는 무기 그림, 버전 4 저장 파일 변환을 검증한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ITEMS,WEAPON_STYLES,MOTION_FAMILIES,PRICE,SLOT_LABEL,addItem,equipItem,weaponStats,shopStock,weaponMotion,itemLevel} from '../src/inventory.js';
import {createState} from '../src/state.js';
import {makeMonster,updateCombat,MONSTER_TYPES,REFERENCE_HIT,setLootRng} from '../src/combat.js';
import {COMBAT} from '../src/config.js';
import {DEPARTMENT_GEAR} from '../src/growth.js';
import {SaveService,LocalSaveRepository} from '../src/save.js';
import {RETIRED_WEAPONS,SAVE_VERSION,replaceRetiredWeapons,successorWeapon} from '../src/save-migration.js';
import {ATTACK_MOTIONS,MOTION_FAMILY_KEYS,HOLD_POSE} from '../src/weapon-motion.js';
import {HAND_ANCHORS,SPRITE_BOUNDS,handAnchor} from '../src/player-anchors.js';
import {WEAPON_ART,drawWeapon} from '../src/weapon-art.js';
import {weaponPose,equippedArm} from '../src/equipment-art.js';
import {playerAttackFrame} from '../src/player-sprite.js';
import {lootShape} from '../src/loot-art.js';
import {gearStatMultiplier} from '../src/dept-resonance.js';

const silent=()=>{};
const DEPTS=['architecture','machine','electric','civil'];
const weapons=()=>Object.entries(ITEMS).filter(([,it])=>it.slot==='weapon');
const fresh=(dept='machine')=>{const s=createState(dept);s.monsters=[];s.drops=[];s.npcs=[];s.balls=[];s.effects=[];Object.assign(s.player,{x:620,y:250});return s;};
const wear=(s,id)=>{addItem(s,id);return equipItem(s,s.inventory.findIndex(e=>e.id===id));};
// 노드에는 이미지가 없으니 스프라이트 프레임 정보를 표에서 만들어 쓴다(런타임과 같은 모양).
const visualOf=(key,index,state,dir)=>({key,index,state,dir,sheet:{frameSize:384,bounds:SPRITE_BOUNDS[key].map(([top,bottom])=>({top,bottom}))}});
const SHEET={idle:{front:'idle',back:'backWalk',right:'right'},walk:{front:'walk',back:'backWalk',right:'rightWalk'},attack:{front:'attack',back:'backAttack',right:'rightAttack'}};
const FACING={front:{x:1,y:1},back:{x:-1,y:-1},right:{x:1,y:-1},left:{x:-1,y:1}};

const EXPECTED={
 boxingGlove:['복싱 글러브','보통',undefined,'punch'],
 badmintonRacket:['배드민턴 라켓','희귀',undefined,'swing'],
 'architecture-hero-weapon':['청사진 제도검','영웅','architecture','swing'],
 'architecture-weapon':['천공 설계검','레전드','architecture','swing'],
 'machine-hero-weapon':['서보 기어 건틀릿','영웅','machine','punch'],
 'machine-weapon':['오토매틱 드라이브 건틀릿','레전드','machine','punch'],
 'electric-hero-weapon':['쌍극 아크창','영웅','electric','thrust'],
 'electric-weapon':['뇌극 성광창','레전드','electric','thrust'],
 'civil-hero-weapon':['지반 파쇄추','영웅','civil','swing'],
 'civil-weapon':['대지붕괴 파쇄추','레전드','civil','swing'],
};

test('exactly ten weapons: common 1 + rare 1 + hero 4 + legend 4, and nothing else',()=>{
 const list=weapons();
 assert.deepEqual(list.map(([id])=>id).sort(),Object.keys(EXPECTED).sort());
 const count=r=>list.filter(([,it])=>it.rarity===r).length;
 assert.deepEqual([count('보통'),count('희귀'),count('영웅'),count('레전드')],[1,1,4,4]);
 for(const [id,[name,rarity,dept]] of Object.entries(EXPECTED)){
  assert.equal(ITEMS[id].name,name,id);assert.equal(ITEMS[id].rarity,rarity,id);assert.equal(ITEMS[id].department,dept,id);
 }
 // 옛 무기 5종은 일반 플레이에서 사라졌고, 이름 중복(천공 설계검)도 없다
 for(const old of ['chalkBlade','gearGlove','coilBaton','stoneHammer','arcCutter'])assert.equal(Object.hasOwn(ITEMS,old),false,old);
 const names=list.map(([,it])=>it.name);assert.equal(new Set(names).size,names.length);
 assert.equal(Object.values(ITEMS).filter(it=>it.name==='천공 설계검').length,1);
 // 상점 무기 칸도 정확히 이 10종
 assert.deepEqual(shopStock().filter(it=>it.slot==='weapon').map(it=>it.id).sort(),Object.keys(EXPECTED).sort());
 // 모든 무기에 그림과 전투 개성이 있다
 for(const [id] of list){assert.ok(WEAPON_ART[id],`${id} 그림`);assert.ok(WEAPON_STYLES[id],`${id} 전투 개성`);assert.equal(typeof lootShape(id),'function');}
 assert.deepEqual(Object.keys(WEAPON_ART).sort(),Object.keys(EXPECTED).sort(),'그림도 이 10종뿐');
});

test('common/rare carry attack power only; hero/legend carry attack power + attack speed',()=>{
 assert.equal(ITEMS.boxingGlove.power,7);assert.equal(ITEMS.badmintonRacket.power,11);
 for(const id of ['boxingGlove','badmintonRacket'])assert.equal(ITEMS[id].attackSpeed,undefined,id);
 for(const [id,it] of weapons())if(['영웅','레전드'].includes(it.rarity)){
  assert.equal(it.power,it.rarity==='영웅'?16:23,id);
  assert.equal(it.attackSpeed,1,`${id} 공격속도 칸(값은 아직 1 = 보정 없음)`);
 }
 // REFERENCE_HIT 는 보통 무기 평균 공격력 7 을 그대로 쓴다 → 몬스터 체력 불변
 assert.equal(Math.round(REFERENCE_HIT*10)/10,22.4);
 assert.equal(MONSTER_TYPES.golem.hp,269);assert.equal(MONSTER_TYPES.servo.hp,246);assert.equal(MONSTER_TYPES.whistle.hp,157);
});

test('attack speed shortens the real cooldown and the attack animation together',()=>{
 const id='architecture-weapon',saved=ITEMS[id].attackSpeed;
 try{
  const s=fresh();wear(s,id);s.monsters=[makeMonster('golem',628,250)];
  const base=weaponStats(s).cooldown;
  attack(s,'light',{x:1,y:0},silent);const a1=s.player.attackAnimation.duration,c1=s.player.attackCooldown;
  ITEMS[id].attackSpeed=1.5;
  const t=fresh();wear(t,id);t.monsters=[makeMonster('golem',628,250)];
  assert.ok(Math.abs(weaponStats(t).cooldown-base/1.5)<1e-9,'쿨타임 ÷ 공격속도');
  attack(t,'light',{x:1,y:0},silent);
  assert.ok(Math.abs(t.player.attackCooldown-c1/1.5)<1e-9);
  assert.ok(Math.abs(t.player.attackAnimation.duration-a1/1.5)<1e-9,'모션 길이도 같은 비율로 준다');
  assert.ok(t.player.attackAnimation.duration<t.player.attackCooldown,'모션은 여전히 다음 입력보다 먼저 끝난다');
 }finally{ITEMS[id].attackSpeed=saved;}
});

test('only three motion families exist and every weapon uses one of them',()=>{
 assert.deepEqual(MOTION_FAMILIES,['punch','swing','thrust']);
 assert.deepEqual(MOTION_FAMILY_KEYS,['punch','swing','thrust']);
 for(const [id,[, , ,motion]] of Object.entries(EXPECTED)){
  assert.equal(WEAPON_STYLES[id].motion,motion,id);assert.equal(weaponMotion(id),motion,id);
 }
 assert.equal(weaponMotion(null),'punch','맨손은 펀치 시트');
 assert.deepEqual(new Set(Object.values(WEAPON_STYLES).map(s=>s.motion)),new Set(['punch','swing','thrust']));
 // 스윙·찌르기 시트는 아직 없으므로 펀치 시트로 안전하게 돌아간다(연결 칸은 비어 있다)
 assert.equal(ATTACK_MOTIONS.swing.rig,true);assert.equal(ATTACK_MOTIONS.thrust.rig,true);
});

test('punch contact frames are the frames where the fist reaches furthest',()=>{
 for(const [view,key] of Object.entries(ATTACK_MOTIONS.punch.sheets)){
  const contact=ATTACK_MOTIONS.punch.contact[view];
  assert.equal(playerAttackFrame(contact/8,8,contact),contact,'지정된 타격 시점에 최대 신장 프레임을 보여 준다');
  if(view==='front')continue;                                  // 정면은 주먹이 카메라 쪽으로 나와 x 로 비교할 수 없다
  const reach=HAND_ANCHORS[key].map(([m])=>m[0]);             // 측면·후면 시트는 오른쪽으로 주먹을 뻗는다
  assert.equal(reach.indexOf(Math.max(...reach)),contact,`${view} 타격 프레임 = 가장 멀리 뻗은 프레임`);
 }
 assert.equal(playerAttackFrame(1,8,4),7,'끝나면 마지막 복귀 프레임');
});

test('weapon anchors stay finite in every direction, state and attack moment',()=>{
 for(const id of Object.keys(EXPECTED))for(const dir of ['front','back','right','left']){
  const view=dir==='left'?'right':dir;
  const cases=[];
  for(let i=0;i<8;i++)cases.push(['idle',i],['walk',i]);
  for(const p of [0,.1,.3,.5,.75,.99])cases.push(['attack',p]);
  for(const [state,v] of cases){
   const n={facing:FACING[dir]};
   let visual;
   if(state==='attack'){n.attackAnimation={kind:'light',duration:.4,remaining:.4*(1-v),impact:.1};visual=visualOf(SHEET.attack[view],playerAttackFrame(v,8,ATTACK_MOTIONS.punch.contact[view]),'attack',dir);}
   else visual=visualOf(SHEET[state][view],v,state,dir);
   const pose=weaponPose(n,id,dir,visual);
   assert.ok(pose,`${id} ${dir} ${state}`);
   for(const h of pose.hands)for(const k of ['x','y','angle'])assert.ok(Number.isFinite(h[k]),`${id} ${dir} ${state} ${v} ${k}=${h[k]}`);
   assert.equal(pose.attacking,state==='attack');
  }
 }
});

test('the weapon moves with the hand across idle→walk and direction changes without jumping',()=>{
 for(const view of ['front','back','right']){
  const idle=handAnchor(SHEET.idle[view],view==='right'?3:0,0);
  for(let i=0;i<8;i++){
   const walk=handAnchor(SHEET.walk[view],i,0);
   assert.ok(Math.hypot(walk.x-idle.x,walk.y-idle.y)<3,`${view} 걷기 ${i}: 손이 ${Math.hypot(walk.x-idle.x,walk.y-idle.y).toFixed(2)}칸 움직인다`);
  }
 }
 // 왼쪽은 오른쪽과 같은 자세(캔버스만 뒤집는다)
 const n={facing:FACING.left};
 const left=weaponPose(n,'electric-weapon','left',visualOf('right',3,'idle','left'));
 const right=weaponPose({facing:FACING.right},'electric-weapon','right',visualOf('right',3,'idle','right'));
 assert.deepEqual(left.hands,right.hands);
 // 정면·후면·측면 모두 한 자루 무기는 몸 쪽으로 들고, 손잡이 쪽은 뒤 레이어에 있다
 for(const view of ['front','back','right'])assert.ok(Number.isFinite(HOLD_POSE.swing[view])&&Number.isFinite(HOLD_POSE.thrust[view]));
});

test('gauntlets and gloves go on both hands; hidden hands are drawn behind the body',()=>{
 for(const id of ['boxingGlove','machine-hero-weapon','machine-weapon']){
  const pose=weaponPose({facing:FACING.right},id,'right',visualOf('right',3,'idle','right'));
  assert.equal(pose.grip,'fist');assert.equal(pose.hands.length,2,'양손 착용');
  assert.deepEqual(pose.hands.map(h=>h.layer),['front','back'],'측면 idle: 보이는 손은 앞, 가려진 손은 뒤');
  const punch=weaponPose({facing:FACING.right,attackAnimation:{kind:'light',duration:.3,remaining:.22,impact:.08}},id,'right',visualOf('rightAttack',4,'attack','right'));
  assert.equal(punch.hands[0].angle,0,'주먹이 앞으로 뻗은 순간');
  assert.ok(punch.hands[0].x>6,'주타격 손이 몸 앞쪽 멀리 나가 있다');
  assert.ok(punch.glow>.9,'타격 순간 강조');
 }
});

test('attack finishes back in the idle pose and unequipping leaves no weapon drawn',()=>{
 const s=fresh();wear(s,'civil-weapon');s.monsters=[makeMonster('golem',628,250)];
 attack(s,'light',{x:1,y:0},silent);
 assert.equal(weaponPose(s.player,'civil-weapon','right',visualOf('rightAttack',4,'attack','right')).attacking,true);
 updateCombat(s,s.player.attackAnimation.duration+.01,silent);
 const after=weaponPose(s.player,'civil-weapon','right',visualOf('right',3,'idle','right'));
 assert.equal(after.attacking,false);assert.equal(after.hands[0].angle,HOLD_POSE.heavy.right);
 // 무기를 해제하면 아무것도 그리지 않는다
 const calls=[];const mock=new Proxy({},{get:(o,k)=>k in o?o[k]:(...a)=>{calls.push(k);}, set:(o,k,v)=>{o[k]=v;return true;}});
 equipItem(s,s.inventory.findIndex(e=>e.id==='civil-weapon'));
 assert.equal(s.equipment,null);
 equippedArm(mock,s.player,s.equipment,'front',null,'front');equippedArm(mock,s.player,s.equipment,'front',null,'back');
 assert.equal(calls.length,0);
 assert.equal(weaponPose(s.player,null,'front'),null);
 // 장착 중에는 실제로 그린다
 equippedArm(mock,s.player,'civil-weapon','front',null,'back');
 assert.ok(calls.length>0);
});

test('the weapon art never throws for any layer split or glow level',()=>{
 const mock=new Proxy({},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>{o[k]=v;return true;}});
 for(const id of Object.keys(EXPECTED))for(const glow of [0,.5,1])for(const cut of [{},{to:.8},{from:.8}])
  assert.equal(drawWeapon(mock,id,{glow,t:1.2,...cut}),true);
 assert.equal(drawWeapon(mock,'chalkBlade'),false,'없는 무기는 그리지 않는다');
});

test('combat rules are unchanged: damage formula, range and knockback identities',()=>{
 for(const [id,style] of Object.entries(WEAPON_STYLES)){
  const s=fresh();wear(s,id);s.monsters=[makeMonster('golem',626,250)];
  attack(s,'light',{x:1,y:0},silent);
  const hit=s.effects.find(e=>e.kind==='hit'&&e.source==='player');
  assert.ok(Math.abs(hit.damage-(COMBAT.baseAttack+ITEMS[id].power*gearStatMultiplier(s,id))*COMBAT.damageScale)<1e-9,id);   // 학과 공명 1/3(Revision 79)
  assert.ok(Math.abs(weaponStats(s).cooldown-style.cooldown*COMBAT.attackTempo)<1e-9,id);
 }
 // 영웅은 같은 학과 계열 옛 무기의 사거리·쿨타임·밀치기·공명을, 레전드는 옛 공명 주무기 값을 그대로 쓴다
 assert.deepEqual([WEAPON_STYLES['architecture-hero-weapon'].range,WEAPON_STYLES['machine-hero-weapon'].range,WEAPON_STYLES['electric-hero-weapon'].resonance,WEAPON_STYLES['civil-hero-weapon'].knockback],[15,8,1.35,6]);
 assert.deepEqual([WEAPON_STYLES['architecture-weapon'].cooldown,WEAPON_STYLES['machine-weapon'].cooldown,WEAPON_STYLES['electric-weapon'].resonance,WEAPON_STYLES['civil-weapon'].knockback],[.46,.30,1.45,7]);
});

test('quest rewards and monster drops only hand out the ten current weapons',()=>{
 assert.deepEqual(Object.fromEntries(Object.entries(DEPARTMENT_GEAR).map(([d,[w]])=>[d,w])),
  {architecture:'boxingGlove',machine:'boxingGlove',electric:'badmintonRacket',civil:'badmintonRacket'});
 // 2026-09-28 장비 드롭 개편: 등급 구간마다(레전드 · 영웅 · 희귀 · 보통) 모든 몬스터가 지금 있는 무기 10종 가운데 하나만 떨어뜨린다.
 for(const kind of Object.keys(MONSTER_TYPES).filter(k=>k!=='boss'))for(const [rng,rarity] of [[.005,'레전드'],[.03,'영웅'],[.12,'희귀'],[.2,'보통']]){
  const s=fresh();s.monsters=[makeMonster(kind,628,250)];s.monsters[0].hp=1;
  setLootRng(()=>rng);try{attack(s,'light',{x:1,y:0},silent);}finally{setLootRng();}
  const gear=s.drops.filter(d=>ITEMS[d.itemId]?.slot==='weapon');
  assert.equal(gear.length,1,kind);
  assert.ok(Object.hasOwn(EXPECTED,gear[0].itemId),`${kind} → ${gear[0].itemId}`);assert.equal(ITEMS[gear[0].itemId].rarity,rarity);
 }
});

test('saving and loading keeps each of the ten weapons equipped',()=>{
 for(const id of Object.keys(EXPECTED)){
  const s=fresh();wear(s,id);
  const mem=new Map(),svc=new SaveService(new LocalSaveRepository({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)}));
  svc.save(s);const loaded=svc.load(s.slot);
  assert.equal(loaded.version,SAVE_VERSION);assert.equal(loaded.equipment,id);
  assert.equal(loaded.inventory.filter(e=>e.id===id).length,1);
 }
});

// ── 버전 3 → 4 저장 파일 변환 ─────────────────────────────
function legacy(dept,edit){
 const s=fresh(dept);s.version=3;edit(s);
 const mem=new Map(),svc=new SaveService(new LocalSaveRepository({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)}));
 mem.set(`chungju-school-week:v1:${s.slot}`,JSON.stringify({savedAt:'2026-09-25',state:s}));
 return {svc,slot:s.slot};
}
const count=(s,id)=>s.inventory.filter(e=>e.id===id).reduce((n,e)=>n+e.quantity,0);

test('v4: old common/rare weapons become the new ones one for one, still equipped, no refund',()=>{
 const {svc,slot}=legacy('electric',s=>{
  s.inventory=[{id:'chalkBlade',quantity:1},{id:'gearGlove',quantity:1},{id:'gearGlove',quantity:1},{id:'coilBaton',quantity:1},{id:'stoneHammer',quantity:1},{id:'shopPoint',quantity:4},{id:'scrap',quantity:3}];
  s.equipment='coilBaton';
  s.flags['upgrade:chalkBlade']=1;s.flags['upgrade:gearGlove']=2;s.flags['upgrade:coilBaton']=3;
  s.drops=[{id:'d1',itemId:'stoneHammer',quantity:1,x:1,y:1,scene:'campus'}];
  s.growth={xp:200,granted:['arcJacket','coilBaton'],pending:[]};
 });
 const s=svc.load(slot);
 assert.equal(s.version,8);
 assert.equal(count(s,'boxingGlove'),3,'설계검 1 + 건틀릿 2 → 글러브 3');
 assert.equal(count(s,'badmintonRacket'),2,'쌍극창 1 + 파쇄추 1 → 라켓 2');
 assert.equal(s.equipment,'badmintonRacket','착용 유지');
 assert.equal(count(s,'shopPoint'),4,'환급 없음');assert.equal(count(s,'chungCoin'),3,'옛 부품 3개는 버전 5에서 충공 코인 3개');
 assert.equal(s.inventory.length,7,'칸 수 그대로');
 assert.equal(itemLevel(s,'boxingGlove'),2,'두 무기가 합쳐지면 더 높은 강화 단계');
 assert.deepEqual(s.inventory.filter(e=>e.id==='boxingGlove').map(e=>e.level||0),[2,0,0],'버전 8: 그 단계는 글러브 한 개에만');
 assert.equal(itemLevel(s,'badmintonRacket'),3);
 assert.deepEqual(s.inventory.filter(e=>e.id==='badmintonRacket').map(e=>e.level||0),[3,0],'착용 중인 라켓에만');
 for(const old of ['chalkBlade','gearGlove','coilBaton'])assert.equal(s.flags[`upgrade:${old}`],undefined);
 assert.equal(s.drops[0].itemId,'badmintonRacket');
 assert.deepEqual(s.growth.granted,['arcJacket','badmintonRacket'],'이미 받은 탐방 보상은 다시 주지 않는다');
 assert.match(s.flags.retiredWeaponNotice,/옛 무기 6개/);
});

test('v4: the old hero arc cutter becomes the hero weapon of the save\'s own department',()=>{
 for(const dept of DEPTS){
  const {svc,slot}=legacy(dept,s=>{s.inventory=[{id:'arcCutter',quantity:1},{id:'shopPoint',quantity:2}];s.equipment='arcCutter';s.flags['upgrade:arcCutter']=1;});
  const s=svc.load(slot);
  assert.equal(s.equipment,`${dept}-hero-weapon`);
  assert.deepEqual(s.inventory.map(e=>e.id),[`${dept}-hero-weapon`,'shopPoint']);
  assert.equal(count(s,'shopPoint'),2);
  assert.equal(itemLevel(s,`${dept}-hero-weapon`),1);
 }
 assert.equal(successorWeapon('arcCutter','nowhere'),'arcCutter','학과를 모르면 바꾸지 않고 검증에 맡긴다');
 assert.equal(successorWeapon('architecture-weapon','civil'),'architecture-weapon','레전드 id 는 그대로');
 assert.deepEqual(Object.keys(RETIRED_WEAPONS).sort(),['arcCutter','chalkBlade','coilBaton','gearGlove','stoneHammer']);
});

test('v4: legend ids carry over untouched and v4 files are left alone',()=>{
 const {svc,slot}=legacy('civil',s=>{s.inventory=[{id:'civil-weapon',quantity:1}];s.equipment='civil-weapon';});
 const s=svc.load(slot);
 assert.equal(s.equipment,'civil-weapon');assert.equal(ITEMS['civil-weapon'].name,'대지붕괴 파쇄추');
 assert.equal(s.flags.retiredWeaponNotice,undefined);
 const now=fresh();now.inventory=[{id:'boxingGlove',quantity:1}];
 assert.deepEqual(replaceRetiredWeapons(now),{swapped:[]});
 // 장갑·신발이 있던 버전 2 파일도 두 변환을 차례로 거쳐 열린다
 const old=fresh('machine');old.version=2;old.gloves='weldGlove';old.inventory=[{id:'weldGlove',quantity:1},{id:'gearGlove',quantity:1}];old.equipment='gearGlove';
 const mem=new Map(),svc2=new SaveService(new LocalSaveRepository({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)}));
 mem.set(`chungju-school-week:v1:${old.slot}`,JSON.stringify({savedAt:'x',state:old}));
 const loaded=svc2.load(old.slot);
 assert.equal(loaded.version,8);assert.equal(loaded.equipment,'boxingGlove');assert.equal(count(loaded,'shopPoint'),15,'용접 보호 장갑(영웅) 환급은 폐지 당시 가격 15점');
});
