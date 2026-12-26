import test from 'node:test';
import assert from 'node:assert/strict';
import {playerAttackPose,sourcePoint,ATTACK_SOURCE} from '../src/player-attack-pose.js';
import {drawPlayerAttack} from '../src/player-attack-art.js';

const weapons=[['swing','badmintonRacket'],['swing','civil-weapon'],['thrust','electric-hero-weapon']];
const identity=[1,0,0,1,0,0];
function multiply(a,b){
 return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
}
class DrawingContext{
 matrix=[...identity];stack=[];draws=[];polygon=[];
 save(){this.stack.push([...this.matrix]);}
 restore(){this.matrix=this.stack.pop();}
 transform(...m){this.matrix=multiply(this.matrix,m);}
 translate(x,y){this.transform(1,0,0,1,x,y);}
 scale(x,y){this.transform(x,0,0,y,0,0);}
 rotate(t){this.transform(Math.cos(t),Math.sin(t),-Math.sin(t),Math.cos(t),0,0);}
 beginPath(){this.polygon=[];}
 moveTo(x,y){this.polygon.push([x,y]);}
 lineTo(x,y){this.polygon.push([x,y]);}
 closePath(){} clip(){}
 drawImage(img,...rect){this.draws.push({img,rect,matrix:[...this.matrix]});}
}
const close=(a,b,message)=>assert.ok(Math.abs(a-b)<1e-9,message);

test('actual attack draw preserves all part lengths/area, upright head and planted lower body',()=>{
 const original=globalThis.document;
 globalThis.document={createElement:()=>{const ctx=new DrawingContext();return {ctx,getContext:()=>ctx};}};
 try{
  const img={};
  for(const [family,id] of weapons)for(const dir of ['front','back','right','left'])for(let frame=0;frame<=100;frame++){
   const rig=playerAttackPose(family,dir,frame/100,id),ctx=new DrawingContext();
   drawPlayerAttack(ctx,{rig,sheet:{img},mirror:dir==='left'});
   for(const draw of ctx.draws){
    const [a,b,c,d]=draw.matrix;
    close(Math.hypot(a,b),1,'part x-axis must never be squeezed');
    close(Math.hypot(c,d),1,'part y-axis must never be stretched');
    close(a*c+b*d,0,'parts must not be sheared');
    close(Math.abs(a*d-b*c),1,'part area must remain unchanged');
   }
   const head=ctx.draws.find(d=>d.img.ctx.polygon[0][1]===0);
   assert.ok(head,'head draw exists');
   close(head.matrix[1],0,'head remains upright');close(head.matrix[2],0,'head remains upright');
   close(head.matrix[5],0,'head height cannot bob or compress during attack');
   const legs=ctx.draws[0];
   assert.deepEqual(legs.matrix,dir==='left'?[-1,0,0,1,0,0]:identity,'lower body and both feet remain in the source pose');
  }
 }finally{globalThis.document=original;}
});

test('shoulder span does not narrow; fixed head height and bounded lean return to original stance',()=>{
 for(const [family,id] of weapons)for(const dir of ['front','back','right','left']){
  const view=dir==='left'?'right':dir,s=ATTACK_SOURCE[view];
  const span=Math.abs(sourcePoint(view,s.arms[1][0]).x-sourcePoint(view,s.arms[0][0]).x);
  for(let i=0;i<=100;i++){
   const p=playerAttackPose(family,dir,i/100,id);
   assert.ok(Math.abs(p.arms[1].shoulder.x-p.arms[0].shoulder.x)>=span*.99,'shoulder span retains at least 99% of idle');
   assert.ok(Math.abs(p.rotation)<.051,'body lean is below three degrees');
   assert.ok(Math.abs(p.shift)<=.71,'pelvis stays over planted feet');
   assert.ok(Math.abs(p.headShift)<1.15,'head follows neck without a large sideways jump');
  }
  for(const t of [0,1]){const p=playerAttackPose(family,dir,t,id);close(p.headShift,0);close(p.shift,0);close(p.rotation,0);}
 }
});
