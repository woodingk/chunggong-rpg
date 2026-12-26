// 옷 장비(2026-09-27): 홍길동 시트를 옷 입은 시트로 다시 칠한다(오버레이가 아니다).
// 실제 시트 PNG 를 읽어 모든 옷 × 8장 시트(+왼쪽용)를 칠해 보고, 모양 · 머리 · 손이 그대로인지, 기본 교복 픽셀이 남지 않는지 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decodePng} from '../scripts/png.mjs';
import {segmentSheet,segmentFrame,paintSheet,REGION} from '../src/outfit-paint.js';
import {ARM_RIG} from '../src/outfit-rig.js';
import {OUTFITS} from '../src/outfits.js';
import {SHEET_VIEW,RIG_SOURCE,hasOutfit,outfitVariants,dressPlayerFrame} from '../src/outfit-art.js';
import {ATTACK_SOURCE} from '../src/player-attack-pose.js';
import {ITEMS} from '../src/inventory.js';

const FILES={idle:'honggildong_idle_v1',walk:'honggildong_walk_front_v2',attack:'honggildong_attack_v1',right:'honggildong_idle_right_v1',
 backWalk:'honggildong_walk_back_v2',rightWalk:'honggildong_walk_right_v2',backAttack:'honggildong_attack_back_v2',rightAttack:'honggildong_attack_right_v2'};
const sheets={};
const load=key=>{
 if(sheets[key])return sheets[key];
 const png=decodePng(readFileSync(new URL(`../assets/external/spritegen/honggildong_v1/${FILES[key]}.png`,import.meta.url)));
 const view=SHEET_VIEW[key];
 return sheets[key]={...png,view,segs:segmentSheet(png.data,png.width,png.height,ARM_RIG[key],view)};
};
const CLOTH=new Set([REGION.TORSO,REGION.SLEEVE,REGION.TRIM,REGION.SLEEVE_TRIM,REGION.PANTS]);

test('the 10 armour items and the 10 outfit recipes are the same set; no armour is left without clothes',()=>{
 const armours=Object.entries(ITEMS).filter(([,i])=>i.type==='gear'&&i.slot==='armor').map(([id])=>id);
 assert.deepEqual([...armours].sort(),Object.keys(OUTFITS).sort());
 assert.equal(Object.keys(OUTFITS).length,10);
 for(const id of armours)assert.equal(hasOutfit(id),true,id);
 assert.equal(hasOutfit(null),false);
 const visual={key:'idle',index:0,sheet:{img:{}},dir:'front'};
 assert.equal(dressPlayerFrame(visual,null),visual);
 assert.equal(dressPlayerFrame(visual,'fieldVest'),visual,'옛 현장 조끼 id 는 옷 레시피가 없다(저장 파일에서는 학과 영웅 옷으로 바뀐다)');
});

test('arm rig covers all 8 player sheets, 8 frames each, and matches the swing/thrust source joints',()=>{
 assert.deepEqual(Object.keys(ARM_RIG).sort(),Object.keys(FILES).sort());
 for(const [key,frames] of Object.entries(ARM_RIG)){
  assert.equal(frames.length,8,key);
  for(const arms of frames){assert.equal(arms.length,2);for(const a of arms){assert.equal(a.length,8);assert.ok(a.every(Number.isFinite));}}
 }
 for(const src of Object.values(ATTACK_SOURCE)){
  assert.equal(RIG_SOURCE[src.key],src.index,`${src.key} rig source frame`);
  const rig=ARM_RIG[src.key][src.index];
  src.arms.forEach((joints,i)=>assert.deepEqual(rig[i].slice(0,6),joints.flat()));
 }
 assert.deepEqual(outfitVariants('rightWalk'),['right','left']);
 assert.deepEqual(outfitVariants('idle'),['front']);
});

const seg0=key=>load(key).segs[0].landmarks;
test('segmentation finds sane landmarks on every frame',()=>{
 for(const key of Object.keys(FILES)){
  const s=load(key);
  s.segs.forEach((seg,f)=>{
   const lm=seg.landmarks;
   assert.ok(lm.neckY>100&&lm.neckY<170,`${key}#${f} neck ${lm.neckY}`);
   assert.ok(lm.pantsTop>lm.neckY+40&&lm.pantsTop<lm.ankle,`${key}#${f} waist`);
   assert.ok(lm.hem>=lm.pantsTop-40&&lm.ankle<384,`${key}#${f} jacket hem / ankle`);
   assert.ok(Math.abs(lm.pantsTop-seg0(key).pantsTop)<40,`${key}#${f} belt stays near the first frame's belt`);
  });
 }
});

for(const armor of Object.keys(OUTFITS))test(`${armor}: clothes repainted on every sheet without changing the body`,()=>{
 for(const key of Object.keys(FILES)){
  const s=load(key);
  for(const side of outfitVariants(key)){
   const out=paintSheet(s.data,s.width,s.height,s.segs,OUTFITS[armor],side);
   assert.equal(out.length,s.data.length);
   let cloth=0,changed=0,holes=0,headDiff=0,added=0;
   s.segs.forEach((seg,f)=>{
    const lm=seg.landmarks;
    for(let y=0;y<s.height;y++)for(let x=0;x<s.height;x++){
     const k=y*s.height+x,i=(y*s.width+f*s.height+x)*4,region=seg.label[k];
     const a0=s.data[i+3],a1=out[i+3];
     if(a0>0&&a1===0)holes++;                                     // 몸이 비는 곳이 없어야 한다
     if(a0===0&&a1>0){                                            // 새로 생기는 천(앞치마 · 코트 자락)은 허리 아래이거나, 몸 윤곽에 바로 붙어 있어야 한다
      added++;
      let touching=false;for(let d=-3;d<=3&&!touching;d++){const xx=x+d;if(xx>=0&&xx<s.height&&s.data[(y*s.width+f*s.height+xx)*4+3]>0)touching=true;}
      assert.ok(y>=lm.pantsTop-10||touching,`${armor} ${key}#${f} no floating cloth above the waist (${x},${y})`);
     }
     if(region===REGION.KEEP&&y<lm.neckY-6&&(out[i]!==s.data[i]||out[i+1]!==s.data[i+1]||out[i+2]!==s.data[i+2]))headDiff++;
     if(CLOTH.has(region)){cloth++;if(out[i]!==s.data[i]||out[i+1]!==s.data[i+1]||out[i+2]!==s.data[i+2])changed++;}
    }
   });
   assert.equal(holes,0,`${armor} ${key} ${side}: no transparent holes`);
   assert.equal(headDiff,0,`${armor} ${key} ${side}: head/face untouched`);
   assert.ok(changed/cloth>.97,`${armor} ${key} ${side}: base uniform repainted (${(changed/cloth*100).toFixed(1)}%)`);
   if(!OUTFITS[armor].panels)assert.equal(added,0,`${armor} ${key} ${side}: no extra silhouette without a panel`);
  }
 }
});

test('left-facing sheets are painted separately so letters read correctly after the mirror',()=>{
 const s=load('rightWalk');
 const right=paintSheet(s.data,s.width,s.height,s.segs,OUTFITS.workJacket,'right');
 const left=paintSheet(s.data,s.width,s.height,s.segs,OUTFITS.workJacket,'left');
 let diff=0;for(let i=0;i<right.length;i+=4)if(right[i]!==left[i])diff++;
 assert.ok(diff>20,'varsity C / 1979 differ between the right and left sheets');
});

test('swing/thrust rig variants: far arm in the right idle frame is painted as sleeve',()=>{
 const s=load('right'),f=RIG_SOURCE.right;
 const force=flags=>ARM_RIG.right[f].map(a=>{const b=a.slice();b[6]=flags;if(flags)b[7]=Math.max(b[7],16);return b;});
 const plain=s.segs[f],arms=segmentFrame(s.data,s.width,f*s.height,s.height,force(3),'right'),torso=segmentFrame(s.data,s.width,f*s.height,s.height,force(0),'right');
 const count=(seg,region,id)=>{let n=0;for(let k=0;k<seg.label.length;k++)if(seg.label[k]===region&&(id===undefined||seg.armId[k]===id))n++;return n;};
 assert.ok(count(arms,REGION.SLEEVE)>count(plain,REGION.SLEEVE),'forced arms add sleeve pixels');
 assert.equal(count(torso,REGION.SLEEVE),0,'torso variant has no sleeve pixels');
});
