import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {CONFIG} from '../src/config.js';
import {roomObjects,handleRoomInteraction,handleRoomAction} from '../src/room-content.js';
import {drawRoomObject} from '../src/room-art.js';
function fixture(scene='main'){
 const state=createState('machine');state.scene=scene;
 const object=roomObjects(scene)[0];Object.assign(state.player,{x:object.x+object.w/2,y:object.y+object.d+2});
 const game={state,saves:0,html:'',save(){this.saves++;},ui:{header:s=>`<h2>${s}</h2>`,show(html){game.html=html;}}};
 return {game,object};
}

test('three interiors keep named exhibits; four department rooms keep only unnamed models, no workbench (Revision 79)',()=>{
 const scenes=['electric','machine','architecture','civil','main','career','dreamhall'];
 assert.equal(new Set(scenes.flatMap(scene=>roomObjects(scene).filter(o=>o.type==='exhibit').map(o=>o.art))).size,3);
 assert.equal(new Set(scenes.flatMap(scene=>roomObjects(scene).map(o=>o.art))).size,7,'모형 그림 7종은 그대로');
 for(const scene of scenes){
  const objects=roomObjects(scene);
  assert.equal(objects.some(o=>o.type==='forge'),false);
  if(['electric','machine','architecture','civil'].includes(scene))assert.ok(objects.every(o=>o.type==='decor'&&o.interactive===false&&!o.name));
  assert.ok(objects.every(o=>o.solid===false&&o.x>=0&&o.y>=0&&o.x+o.w<=110&&o.y+o.d<84));
  for(const object of objects){
   for(let i=0;i<6&&['electric','machine','architecture','civil'].includes(scene);i++){
    const desk={x:20+i%3*28,y:40+Math.floor(i/3)*20,w:16,d:8};
    assert.ok(object.x+object.w<=desk.x||object.x>=desk.x+desk.w||object.y+object.d<=desk.y||object.y>=desk.y+desk.d);
   }
  }
 }
 assert.deepEqual(roomObjects('gym'),[]);
});

test('first inspection rewards once and detail actions never duplicate reward',()=>{
 const {game,object}=fixture();assert.equal(handleRoomInteraction(game,object),true);
 assert.equal(game.state.proficiencies.life,2);assert.equal(game.state.inventory[0].id,'chungCoin');assert.equal(game.saves,1);
 assert.equal(handleRoomAction(game,'room-inspect',`${object.id}:detail`),true);assert.match(game.html,/설계로 배치를 정하고/);
 for(let i=0;i<3;i++)handleRoomInteraction(game,object);
 assert.equal(game.state.inventory[0].quantity,1);assert.equal(game.state.proficiencies.life,2);assert.equal(game.saves,1);
 const loaded=JSON.parse(JSON.stringify(game.state));game.state=loaded;handleRoomInteraction(game,object);assert.equal(game.saves,1);
});

test('full bag puts discovery reward on floor once without losing it',()=>{
 const {game,object}=fixture('main');game.state.inventory=Array.from({length:CONFIG.inventorySlots},()=>({id:'boxingGlove',quantity:1}));
 handleRoomInteraction(game,object);handleRoomInteraction(game,object);
 assert.equal(game.state.drops.length,1);assert.equal(game.state.drops[0].itemId,'chungCoin');assert.equal(game.state.drops[0].scene,'main');
 assert.equal(game.state.drops[0].x,game.state.player.x);assert.equal(game.state.proficiencies.life,2);
});

test('exhibit actions reject distant stale or wrong-scene targets and leave other types to root',()=>{
 const {game,object}=fixture();game.state.player.x=10;
 handleRoomInteraction(game,object);assert.equal(game.saves,0);
 handleRoomAction(game,'room-inspect',`${object.id}:detail`);assert.equal(game.html,'');
 game.state.scene='career';handleRoomInteraction(game,object);assert.equal(game.saves,0);
 assert.equal(handleRoomInteraction(game,{type:'forge'}),false);assert.equal(handleRoomAction(game,'inventory',''),false);
});

test('every exhibit renders finite geometry with a visible name; department models draw without a name',()=>{
 let labels=0,calls=0;
 const geometry=(...args)=>{calls++;for(const arg of args){if(typeof arg==='number')assert.ok(Number.isFinite(arg));if(Array.isArray(arg))for(const p of arg)assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y));}};
 const ctx={save(){},restore(){},transform:geometry,fillRect:geometry,createPattern(){return {setTransform(){}};},createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};},putImageData(){}};
 const documentBefore=globalThis.document,matrixBefore=globalThis.DOMMatrix;
 globalThis.document={createElement(){return {getContext(){return ctx;}};}};
 globalThis.DOMMatrix=class{scale(){return this;}};
 try{
  const drawing={c:ctx,p:(x,y,z=0)=>({x:x-y,y:x+y-z}),rect:geometry,box:geometry,line:geometry,ellipse:geometry,poly:geometry,label(...args){geometry(...args);labels++;}};
  assert.equal(drawRoomObject(drawing,{type:'desk'}),false);
  const objects=['electric','machine','architecture','civil','main','career','dreamhall'].flatMap(roomObjects);
  for(const object of objects)assert.equal(drawRoomObject(drawing,object),true);
  assert.equal(labels,objects.filter(o=>o.type==='exhibit').length);assert.equal(labels,3);assert.ok(calls>100);
 }finally{globalThis.document=documentBefore;globalThis.DOMMatrix=matrixBefore;}
});
