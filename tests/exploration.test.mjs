import test from 'node:test';
import assert from 'node:assert/strict';
import {building,OUTDOOR_OBJECTS,solid} from '../src/world.js';
import {drawBuilding} from '../src/building-art.js';
import {nearest,interact} from '../src/interactions.js';
import {createState} from '../src/state.js';
test('a roof overlapping the players feet fades even when their head clears its edge',()=>{
 const alphas=[],c={globalAlpha:1,canvas:{width:5000,height:5000},save(){},restore(){},createLinearGradient(){return{addColorStop(){}};}};
 const d={c,p:(x,y,z=0)=>({x:(x-y)*.8,y:(x+y)*.42-z}),poly(){alphas.push(c.globalAlpha);},rect(){},line(){},ellipse(){},label(){}};
 drawBuilding(d,building('main'),{scene:'campus',player:{x:428,y:348}});
 assert.ok(alphas.includes(.42),'main roof must fade at the Jangi shelter approach');
});
test('Jangi shelter approach is passable and F opens the resting action',()=>{
 const o=OUTDOOR_OBJECTS.find(o=>o.id==='jangi'),s=createState('machine');s.player.x=o.x+o.w/2;s.player.y=o.y+o.d+2;s.player.hp=70;
 assert.equal(solid(s.player),false);const t=nearest(s);assert.equal(t.id,'jangi');let html='';interact(s,t,{ui:{header:t=>t,show:t=>{html=t;}}});assert.match(html,/장이쉼터/);assert.match(html,/data-action="rest"/);assert.equal(s.player.hp,80);
});
