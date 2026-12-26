// 투구 10종(2026-09-27): 홍길동 머리 픽셀을 투구로 다시 칠한다(오버레이 아님) · 저장 파일 버전 7(보안면 헬멧 → 학과 영웅 투구).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decodePng} from '../scripts/png.mjs';
import {segmentSheet,paintSheet,COLOR_CLASS as C} from '../src/outfit-paint.js';
import {ARM_RIG} from '../src/outfit-rig.js';
import {OUTFITS} from '../src/outfits.js';
import {headSheet,paintHelmetSheet,headPixelTest} from '../src/helmet-paint.js';
import {HELMETS} from '../src/helmets.js';
import {SHEET_VIEW,outfitVariants,hasHelmet,dressPlayerFrame} from '../src/outfit-art.js';
import {ITEMS,addItem,equipItem,shopStock,itemLevel} from '../src/inventory.js';
import {createState} from '../src/state.js';
import {SaveService,LocalSaveRepository,validateState} from '../src/save.js';
import {SAVE_VERSION,RETIRED_HELMET,HERO_HELMET,replaceRetiredHelmet} from '../src/save-migration.js';
import {allGearIds,refreshAdminBag} from '../src/admin-mode.js';
import {UI} from '../src/ui.js';

const DEPTS=['architecture','machine','electric','civil'];
const FILES={idle:'honggildong_idle_v1',walk:'honggildong_walk_front_v2',attack:'honggildong_attack_v1',right:'honggildong_idle_right_v1',
 backWalk:'honggildong_walk_back_v2',rightWalk:'honggildong_walk_right_v2',backAttack:'honggildong_attack_back_v2',rightAttack:'honggildong_attack_right_v2'};
const sheets={};
const load=key=>{
 if(sheets[key])return sheets[key];
 const png=decodePng(readFileSync(new URL(`../assets/external/spritegen/honggildong_v1/${FILES[key]}.png`,import.meta.url)));
 const segs=segmentSheet(png.data,png.width,png.height,ARM_RIG[key],SHEET_VIEW[key]);
 return sheets[key]={...png,segs,heads:headSheet(segs,SHEET_VIEW[key])};
};
const helmets=()=>Object.entries(ITEMS).filter(([,it])=>it.type==='gear'&&it.slot==='helmet');
const fresh=(dept='machine')=>{const s=createState(dept);s.monsters=[];s.drops=[];s.npcs=[];s.balls=[];s.effects=[];return s;};
function store(){const mem=new Map();return {mem,svc:new SaveService(new LocalSaveRepository({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)}))};}
function legacy(dept,version,edit){
 const s=fresh(dept);s.version=version;edit(s);
 const {mem,svc}=store();mem.set(`chungju-school-week:v1:${s.slot}`,JSON.stringify({savedAt:'2026-09-27',state:s}));
 return {svc,slot:s.slot};
}

test('1 · exactly 10 helmets: 보통 복싱 헤드기어 · 희귀 흰색 안전모 · 학과 영웅 4 · 학과 레전드 4',()=>{
 const list=helmets();
 assert.equal(list.length,10);
 assert.equal(ITEMS.capHat.name,'복싱 헤드기어');assert.equal(ITEMS.capHat.rarity,'보통');
 assert.equal(ITEMS.safetyHelmet.name,'흰색 안전모');assert.equal(ITEMS.safetyHelmet.rarity,'희귀');
 const by=r=>list.filter(([,it])=>it.rarity===r).map(([id,it])=>[id,it.department]).sort();
 assert.deepEqual(by('영웅'),DEPTS.map(d=>[`${d}-hero-helmet`,d]).sort());
 assert.deepEqual(by('레전드'),DEPTS.map(d=>[`${d}-helmet`,d]).sort());
 assert.deepEqual(Object.fromEntries(list.filter(([,it])=>it.department).map(([id,it])=>[id,it.name])),{
  'architecture-hero-helmet':'보안면 헬멧','machine-hero-helmet':'작업용 헬멧','electric-hero-helmet':'절연 안전 헬멧','civil-hero-helmet':'측량용 헬멧',
  'architecture-helmet':'디자인 스카프','machine-helmet':'정비 헤드밴드','electric-helmet':'테크 헤드밴드','civil-helmet':'필드 스카프'});
 for(const [id,it] of list)assert.ok(!/학교 모자|보호모/.test(it.name+it.description),id);
 assert.deepEqual(list.map(([id])=>id).sort(),Object.keys(HELMETS).sort(),'10종 모두 모습(helmets.js)이 있다');
 for(const [id] of list)assert.equal(hasHelmet(id),true,id);
 assert.equal(Object.hasOwn(ITEMS,RETIRED_HELMET),false);
 assert.equal(allGearIds().includes(RETIRED_HELMET),false);
 assert.deepEqual(shopStock().filter(it=>it.slot==='helmet').map(it=>it.id).sort(),list.map(([id])=>id).sort(),'투구 10종 모두 상점에 있다');
 const visual={key:'idle',index:0,sheet:{img:{}},dir:'front'};
 assert.equal(dressPlayerFrame(visual,null,null),visual);
});

test('2 · the head model is steady: one size per sheet, center follows the head in every frame',()=>{
 for(const key of Object.keys(FILES)){
  const s=load(key);
  const Rs=new Set(s.heads.map(h=>h.R));
  assert.equal(Rs.size,1,`${key}: 프레임마다 같은 크기`);
  for(const [f,h] of s.heads.entries()){
   if(key==='right'&&f!==3)continue;                              // 오른쪽 서기 시트는 3번 프레임만 쓴다
   assert.ok(h.R>35&&h.R<75,`${key}#${f} R ${h.R}`);
   assert.ok(h.faceY>h.T+.6*h.R&&h.faceY<h.N,`${key}#${f} 눈 높이`);
  }
 }
});

const FACE_OPEN=new Set(['capHat','safetyHelmet','machine-hero-helmet','electric-hero-helmet','civil-hero-helmet','architecture-helmet','machine-helmet','electric-helmet','civil-helmet']);
for(const [id,recipe] of Object.entries(HELMETS))test(`3 · ${id}: painted on the head only, face visible, no holes, same shape in every frame`,()=>{
 for(const key of Object.keys(FILES)){
  const s=load(key);
  for(const side of outfitVariants(key)){
   const out=new Uint8ClampedArray(s.data);
   paintHelmetSheet(out,s.width,s.height,s.segs,s.heads,recipe,side);
   const widths=[];
   s.segs.forEach((seg,f)=>{
    const h=s.heads[f],{head}=headPixelTest(seg),fx=f*s.height;
    let minX=1e9,maxX=-1;
    for(let y=0;y<s.height;y++)for(let x=0;x<s.height;x++){
     const i=(y*s.width+fx+x)*4,changed=out[i]!==s.data[i]||out[i+1]!==s.data[i+1]||out[i+2]!==s.data[i+2]||out[i+3]!==s.data[i+3];
     if(!changed)continue;
     assert.ok(Math.abs(x-h.cx)<=1.8*h.R&&y>=h.T-.55*h.R&&y<=h.N+1.15*h.R,`${id} ${key}#${f}: 머리 둘레 밖(${x},${y})`);
     if(y>=h.N&&recipe.kind!=='band'&&recipe.kind!=='bandana')assert.fail(`${id} ${key}#${f}: 목 아래(${x},${y})`);
     if(out[i+3]===0&&s.data[i+3]>0){                             // 지운 것은 투구에 눌린 머리카락뿐(눈 높이 위)
      assert.ok(head(x,y)&&y<h.faceY,`${id} ${key}#${f}: 머리카락이 아닌 곳이 지워졌다(${x},${y})`);
     }
     if(out[i+3]>0&&y<h.faceY&&Math.abs(x-h.cx)<1.3*h.R){if(x<minX)minX=x;if(x>maxX)maxX=x;}
    }
    // 눈: 정면 · 옆모습에서 눈 높이 띠(faceY ~ faceY+0.22R)의 얼굴 픽셀은 그대로(보안면은 옅게 비치기만)
    if(SHEET_VIEW[key]!=='back'&&!(key==='right'&&f!==3)){
     let total=0,same=0,drift=0;
     const x0=SHEET_VIEW[key]==='front'?h.cx-.4*h.R:h.cx-.1*h.R,x1=SHEET_VIEW[key]==='front'?h.cx+.4*h.R:h.cx+.55*h.R;
     for(let y=Math.round(h.faceY+.05*h.R);y<=h.faceY+.22*h.R;y++)for(let x=Math.round(x0);x<=x1;x++){
      if(!head(x,y)||seg.cls[y*seg.size+x]!==C.SKIN)continue;
      const i=(y*s.width+fx+x)*4;total++;
      if(out[i]===s.data[i]&&out[i+1]===s.data[i+1]&&out[i+2]===s.data[i+2])same++;
      drift=Math.max(drift,Math.abs(out[i]-s.data[i])+Math.abs(out[i+1]-s.data[i+1])+Math.abs(out[i+2]-s.data[i+2]));
     }
     if(total>20){
      if(FACE_OPEN.has(id))assert.ok(same/total>.97,`${id} ${key}#${f}: 눈 둘레가 가려졌다(${same}/${total})`);
      else assert.ok(drift<90,`${id} ${key}#${f}: 보안면 너머 얼굴이 너무 가려졌다(${drift})`);
     }
    }
    if(!(key==='right'&&f!==3))widths.push(maxX-minX);
   });
   const spread=Math.max(...widths)-Math.min(...widths);
   assert.ok(spread<=Math.max(8,load(key).heads[0].R*.16),`${id} ${key} ${side}: 투구 폭이 프레임마다 흔들린다(${widths.join(',')})`);
  }
 }
});

test('4 · helmets and outfits paint together: the outfit is unchanged below the neck (except knot tails)',()=>{
 const s=load('rightWalk');
 const dressed=paintSheet(s.data,s.width,s.height,s.segs,OUTFITS.workJacket,'right');
 const both=new Uint8ClampedArray(dressed);
 paintHelmetSheet(both,s.width,s.height,s.segs,s.heads,HELMETS['civil-hero-helmet'],'right');
 s.segs.forEach((seg,f)=>{
  const N=s.heads[f].N;
  for(let y=N;y<s.height;y++)for(let x=0;x<s.height;x++){const i=(y*s.width+f*s.height+x)*4;assert.equal(both[i],dressed[i]);}
 });
});

test('5 · a v6 save swaps the retired 보안면 헬멧 for the department hero helmet, worn and enhanced',()=>{
 for(const dept of DEPTS){
  const {svc,slot}=legacy(dept,6,s=>{s.inventory=[{id:RETIRED_HELMET,quantity:1},{id:'shopPoint',quantity:2}];s.helmet=RETIRED_HELMET;s.flags[`upgrade:${RETIRED_HELMET}`]=3;});
  const s=svc.load(slot);
  assert.equal(s.version,SAVE_VERSION);assert.equal(SAVE_VERSION,8);
  assert.equal(s.helmet,HERO_HELMET[dept]);assert.equal(s.helmet,`${dept}-hero-helmet`);
  assert.deepEqual(s.inventory.map(e=>e.id),[`${dept}-hero-helmet`,'shopPoint']);
  assert.equal(itemLevel(s,s.helmet),3);assert.equal(Object.hasOwn(s.flags,`upgrade:${RETIRED_HELMET}`),false);
  assert.match(s.flags.retiredHelmetNotice,/보안면 헬멧 1개를 .+\(으\)로 바꿨습니다/);
 }
 // 이미 같은 영웅 투구에 단계가 있으면 더 높은 쪽
 const {svc,slot}=legacy('electric',6,s=>{s.inventory=[{id:RETIRED_HELMET,quantity:1},{id:'electric-hero-helmet',quantity:1}];s.helmet=RETIRED_HELMET;
  s.flags[`upgrade:${RETIRED_HELMET}`]=2;s.flags['upgrade:electric-hero-helmet']=4;});
 const s=svc.load(slot);assert.equal(itemLevel(s,'electric-hero-helmet'),4);assert.equal(Object.hasOwn(s.flags,'upgrade:electric-hero-helmet'),false,'버전 8: 강화 단계는 장비 개체로 옮겨졌다');
 assert.deepEqual(s.inventory.map(e=>e.level||0).sort(),[0,4],'두 개 중 한 개만 +4(나눠 가지지 않는다)');assert.equal(s.helmet,'electric-hero-helmet');
});

test('6 · the swap runs once before validation and survives save → load; v7 files are left alone',()=>{
 const raw=fresh();raw.version=6;raw.inventory=[{id:RETIRED_HELMET,quantity:1}];raw.helmet=RETIRED_HELMET;
 assert.throws(()=>validateState(structuredClone(raw),raw.slot));
 const {svc,slot}=legacy('civil',5,s=>{s.inventory=[{id:RETIRED_HELMET,quantity:1}];s.helmet=RETIRED_HELMET;s.drops=[{id:'d',itemId:RETIRED_HELMET,quantity:1,x:1,y:1,scene:'campus'}];});
 const once=svc.load(slot);assert.equal(once.drops[0].itemId,'civil-hero-helmet');delete once.flags.retiredHelmetNotice;svc.save(once);
 const twice=svc.load(slot);assert.deepEqual(twice,once);assert.equal(twice.version,8);
 const now=fresh();now.flags[`upgrade:${RETIRED_HELMET}`]=1;assert.deepEqual(replaceRetiredHelmet(now),{swapped:0,to:null});
 assert.equal(createState('civil').version,8);
});

test('7 · the bag and J show the new names, and a new game never has the retired helmet',()=>{
 const s=fresh('architecture');for(const id of ['capHat','safetyHelmet','architecture-hero-helmet','architecture-helmet'])addItem(s,id);
 equipItem(s,s.inventory.findIndex(e=>e.id==='capHat'));
 const ui=Object.assign(Object.create(UI.prototype),{html:'',show(h){this.html=h;}});
 ui.inventory(s,'helmet');for(const n of ['복싱 헤드기어','흰색 안전모','보안면 헬멧','디자인 스카프'])assert.ok(ui.html.includes(n),n);
 assert.ok(!ui.html.includes('학교 모자'));
 ui.gear(s);assert.ok(ui.html.includes('복싱 헤드기어'));
 const admin=fresh();refreshAdminBag(admin);
 assert.equal(admin.inventory.filter(e=>ITEMS[e.id]?.slot==='helmet').length,10);
 assert.equal(fresh().inventory.some(e=>e.id===RETIRED_HELMET),false);
});
