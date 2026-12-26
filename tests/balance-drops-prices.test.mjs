// 2026-09-28 · R 최고 기술 위력 · 몬스터 장비 드롭 · 상점 가격 밸런스
import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {ITEMS,PRICE,RARITY_ORDER,weaponStats,shopStock,basePrice,sellPrice} from '../src/inventory.js';
import {COMBAT} from '../src/config.js';
import {ULTIMATES} from '../src/growth.js';
import {ultimateDamage,rollEquipmentDrop,dropGearFor,GEAR_DROP_RATES,DROP_SLOTS,makeMonster,setLootRng} from '../src/combat.js';
import {landAttack} from './attack-test-helper.mjs';
import {LEGACY_REFUND} from '../src/save-migration.js';
const DEPTS=['architecture','machine','electric','civil'];

test('R ultimate always hits at least (3 × dept power/150)× the Q resonance strike of the same gear, and never below its department base',()=>{
 for(const dept of DEPTS)for(const w of [null,'boxingGlove','badmintonRacket',`${dept}-hero-weapon`,`${dept}-weapon`])for(const lv of [0,3,7])for(const combat of [0,20,60]){
  const s=createState(dept);if(w){s.inventory.push({id:w,quantity:1});s.equipment=w;s.flags['upgrade:'+w]=lv;}s.proficiencies.combat=combat;
  const ws=weaponStats(s),power=COMBAT.baseAttack+ws.power+combat/12,q=power*COMBAT.damageScale*COMBAT.qPower*ws.resonance,r=ultimateDamage(ULTIMATES[dept],power,ws);
  const k=3*ULTIMATES[dept].power/150;assert.ok(r>=q*k-1,`${dept} ${w}+${lv}: R ${r} ≥ ${k} × Q ${q.toFixed(1)}`);assert.ok(r>q,`${dept}: R 은 Q 보다 세다`);assert.ok(r>=ULTIMATES[dept].power,`${dept}: 기본 위력 이상`);
 }
 // 무기가 강할수록 R 도 강해진다(예전에는 고정값)
 const r=(dept,w,lv)=>{const s=createState(dept);s.inventory.push({id:w,quantity:1});s.equipment=w;s.flags['upgrade:'+w]=lv;s.proficiencies.combat=20;const ws=weaponStats(s);return ultimateDamage(ULTIMATES[dept],COMBAT.baseAttack+ws.power+20/12,ws);};
 for(const dept of DEPTS)assert.ok(r(dept,`${dept}-hero-weapon`,0)<r(dept,`${dept}-weapon`,0)&&r(dept,`${dept}-weapon`,0)<r(dept,`${dept}-weapon`,7),dept);
});

test('drop table (Revision 78): one rarity roll per kill — 보통 15% · 희귀 10% · 영웅 5% · 레전드 1%, nothing 69%',()=>{
 assert.deepEqual(GEAR_DROP_RATES.map(([r,p])=>[r,p]),[['레전드',.01],['영웅',.05],['희귀',.10],['보통',.15]]);
 assert.deepEqual([...DROP_SLOTS],['weapon','armor','helmet']);
 let seed=12345;const lcg=()=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};   // mulberry32
 const N=200000,count={};for(let i=0;i<N;i++){const g=rollEquipmentDrop(lcg);const k=g?g.rarity:'none';count[k]=(count[k]||0)+1;}
 for(const [rarity,p] of [['보통',.15],['희귀',.10],['영웅',.05],['레전드',.01],['none',.69]])assert.ok(Math.abs(count[rarity]/N-p)<.004,`${rarity} ${count[rarity]/N}`);
});

test('every piece of gear (30) can drop; hero · legend follow the department, common · rare are shared',()=>{
 const reachable=new Set();
 for(const slot of DROP_SLOTS)for(const rarity of RARITY_ORDER)for(const dept of DEPTS){const id=dropGearFor(slot,rarity,dept);assert.ok(id,`${slot} ${rarity} ${dept}`);reachable.add(id);
  assert.equal(ITEMS[id].slot,slot);assert.equal(ITEMS[id].rarity,rarity);
  if(rarity==='영웅'||rarity==='레전드')assert.ok(ITEMS[id].department===dept||['draftMantle','servoVest','arcJacket','strataCoat'].indexOf(id)===DEPTS.indexOf(dept),`${id} ← ${dept}`);}
 const gear=Object.entries(ITEMS).filter(([,it])=>it.type==='gear').map(([id])=>id);
 assert.equal(gear.length,30);assert.deepEqual([...reachable].sort(),gear.sort());
});

test('a kill always drops 1 shop point and 1~3 single coins; at most one gear (Revision 78)',()=>{
 const kill=(kind,rng,dept='civil')=>{const s=createState(dept);Object.assign(s.player,{x:620,y:250});s.monsters=[makeMonster(kind,628,250)];s.monsters[0].hp=1;
  setLootRng(rng);try{landAttack(s,'light',{x:1,y:0},()=>{});}finally{setLootRng();}return s.drops.map(d=>[d.itemId,d.quantity]);};
 assert.deepEqual(kill('mud',()=>.99),[['shopPoint',1],['chungCoin',1]]);
 assert.deepEqual(kill('mud',()=>0),[['shopPoint',1],['chungCoin',1],['chungCoin',1],['chungCoin',1],['civil-weapon',1]]);
 const seq=(...v)=>{let k=0;return ()=>v[k++%v.length];};
 assert.deepEqual(kill('tray',seq(.9,.03,.5),'electric').filter(([id])=>ITEMS[id]?.type==='gear').map(([id])=>id),['arcJacket'],'중립 몬스터는 플레이어 학과');
});

test('shop prices: legend 50, lower rarities by stat ratio; sale 60%; old refunds unchanged',()=>{
 assert.deepEqual({...PRICE},{보통:10,희귀:20,영웅:35,레전드:50});
 for(const it of shopStock())assert.equal(it.price,PRICE[it.rarity],it.id);
 for(const [id,it] of Object.entries(ITEMS))if(it.type==='gear')assert.equal(sellPrice(id),Math.floor(basePrice(id)*.6),id);
 // 능력치 비율(레전드 대비)과 가격 비율이 크게 어긋나지 않는다
 const ratio={};for(const slot of ['weapon','helmet']){const val=r=>Object.values(ITEMS).find(it=>it.slot===slot&&it.rarity===r)[slot==='weapon'?'power':'defense'];
  for(const r of RARITY_ORDER)(ratio[r]??=[]).push(val(r)/val('레전드'));}
 for(const r of RARITY_ORDER){const avg=ratio[r].reduce((a,b)=>a+b)/ratio[r].length;assert.ok(Math.abs(PRICE[r]/50-avg)<.12,`${r}: 가격 ${PRICE[r]/50} ≈ 능력치 ${avg.toFixed(2)}`);}
 assert.deepEqual({...LEGACY_REFUND},{보통:5,희귀:10,영웅:15,레전드:20},'폐지 장비 환급은 옛 가격 그대로');
});
