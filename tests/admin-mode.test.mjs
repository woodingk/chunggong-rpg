// 관리자 모드(2026-09-26): 비밀번호 0809, 상점 포인트 항상 9999, 모든 장비 1개씩, 요일 변경, 저장 안 함.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ADMIN_PASSWORD,ADMIN_POINTS,ADMIN_COINS,checkAdminPassword,allGearIds,refreshAdminBag,setAdminDay} from '../src/admin-mode.js';
import {ITEMS,buyItem,shopPoints,coinCount,enhanceEquipped,equipItem} from '../src/inventory.js';
import {COIN_ID} from '../src/enhancement.js';
import {createState} from '../src/state.js';
import {CONFIG} from '../src/config.js';
import {GATE} from '../src/world.js';

test('only 0809 opens admin mode',()=>{
 assert.equal(ADMIN_PASSWORD,'0809');
 assert.equal(checkAdminPassword('0809'),true);
 assert.equal(checkAdminPassword(' 0809 '),true);
 for(const wrong of ['','0808','809','08090','abcd',null,undefined])assert.equal(checkAdminPassword(wrong),false,String(wrong));
});

test('every weapon, clothes and helmet in the game lands in the bag once, including ones added later',()=>{
 const s=createState('electric',0);refreshAdminBag(s);
 const gear=Object.entries(ITEMS).filter(([,it])=>it.type==='gear').map(([id])=>id);
 assert.deepEqual(allGearIds().sort(),gear.sort());
 for(const id of gear)assert.equal(s.inventory.filter(e=>e.id===id).length,1,id);
 for(const slot of ['weapon','armor','helmet'])assert.ok(s.inventory.some(e=>ITEMS[e.id]?.slot===slot),slot);
 // 새 장비가 생기면 다음 새로고침에서 자동으로 1개 들어온다
 ITEMS.__newHelmet={name:'시험용 새 투구',type:'gear',slot:'helmet',rarity:'보통',defense:1};
 try{refreshAdminBag(s);assert.equal(s.inventory.filter(e=>e.id==='__newHelmet').length,1);refreshAdminBag(s);assert.equal(s.inventory.filter(e=>e.id==='__newHelmet').length,1,'두 번 넣지 않는다');}
 finally{delete ITEMS.__newHelmet;s.inventory=s.inventory.filter(e=>e.id!=='__newHelmet');}
});

test('shop points stay at 9999 even after buying',()=>{
 const s=createState('machine',0);refreshAdminBag(s);
 assert.equal(shopPoints(s),ADMIN_POINTS);assert.equal(ADMIN_POINTS,9999);
 s.inventory=s.inventory.filter(e=>e.id!=='boxingGlove');                  // 하나를 버린 뒤 다시 사 본다
 assert.equal(buyItem(s,'boxingGlove').success,true);
 assert.ok(shopPoints(s)<ADMIN_POINTS);
 refreshAdminBag(s);
 assert.equal(shopPoints(s),ADMIN_POINTS,'산 뒤에도 다시 9999');
 assert.equal(s.inventory.filter(e=>e.id==='shopPoint').length,1,'포인트는 한 묶음');
});

test('any weekday can be chosen and starts at that morning on campus',()=>{
 const s=createState('civil',0);s.time=900;s.scene='main';s.monsters=[{id:'m',x:1,y:1}];s.story.ended=true;
 for(const day of [4,0,2,1,3]){
  assert.equal(setAdminDay(s,day),true);
  assert.equal(s.day,day);assert.equal(s.time,CONFIG.dayStart);assert.equal(s.scene,'campus');
  assert.equal(s.player.x,GATE.x);assert.equal(s.player.y,GATE.y);assert.equal(s.player.hp,s.player.maxHp);
  assert.deepEqual(s.monsters,[]);assert.equal(s.story.ended,false);
 }
 assert.equal(setAdminDay(s,5),false);assert.equal(setAdminDay(s,-1),false);assert.equal(s.day,3,'잘못된 요일은 무시');
});

test('chung coins also stay at 9999 after enhancing, in one stack apart from shop points',()=>{
 const s=createState('architecture',0);refreshAdminBag(s);
 assert.equal(ADMIN_COINS,9999);assert.equal(coinCount(s),9999);assert.equal(shopPoints(s),9999,'상점 포인트와 따로');
 equipItem(s,s.inventory.findIndex(e=>e.id==='architecture-weapon'));
 for(let i=0;i<7;i++)assert.equal(enhanceEquipped(s,'weapon',()=>0).success,true);
 assert.equal(coinCount(s),9999-22);
 refreshAdminBag(s);
 assert.equal(coinCount(s),9999,'다시 열면 다시 9999');
 assert.equal(s.inventory.filter(e=>e.id===COIN_ID).length,1,'코인은 한 묶음');
 s.inventory.push({id:COIN_ID,quantity:5});refreshAdminBag(s);
 assert.equal(s.inventory.filter(e=>e.id===COIN_ID).length,1);assert.equal(coinCount(s),9999);
});

// 2026-09-28: 관리자 메뉴 '보스몹' — 금요일 방과 후 운동장 보스전으로 바로 이동
test('admin boss button jumps to Friday after school and the boss appears by the normal rule',async()=>{
 const {setAdminBoss,isAdminBossTime}=await import('../src/admin-mode.js');
 const {initSimulation,updateSimulation}=await import('../src/simulation.js');
 const {schoolEnd}=await import('../src/clock.js');
 const s=createState('civil',0);refreshAdminBag(s);s.day=1;s.time=700;s.scene='main-2';s.monsters=[{id:'x',kind:'golem',x:1,y:1,scene:'campus'}];
 assert.equal(isAdminBossTime(s),false);
 assert.equal(setAdminBoss(s),true);initSimulation(s);
 assert.equal(s.day,4);assert.equal(s.time,schoolEnd(4));assert.equal(s.scene,'campus');assert.equal(isAdminBossTime(s),true);
 assert.equal(s.monsters.length,0,'요일 이동처럼 캠퍼스를 새로 채운다');assert.equal(s.player.hp,s.player.maxHp);
 updateSimulation(s,.05,()=>{});
 const boss=s.monsters.find(m=>m.kind==='boss');assert.ok(boss,'보스가 나타난다');assert.equal(boss.raid,true);assert.equal(boss.maxHp,2700);
 assert.ok(Math.hypot(s.player.x-boss.x,s.player.y-boss.y)<50,'보스 가까이에서 시작한다');assert.equal(s.flags['afterSchool:4'],true,'운동장 안내 창은 건너뛴다');
 // 이긴 뒤에도 다시 싸울 수 있다
 s.story.bossDefeated=true;s.monsters=[];setAdminBoss(s);initSimulation(s);updateSimulation(s,.05,()=>{});
 assert.equal(s.story.bossDefeated,false);assert.equal(s.monsters.filter(m=>m.kind==='boss').length,1);
});
