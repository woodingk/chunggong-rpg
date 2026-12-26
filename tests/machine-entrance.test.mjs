import test from 'node:test';
import assert from 'node:assert/strict';
import {building,enterBuilding,leaveBuilding,furniture,solid,CORRIDOR_AXIS} from '../src/world.js';
import {nearest} from '../src/interactions.js';
import {createState} from '../src/state.js';

test('road porch has a separate usable indoor exit and preserves the covered walkway entrance',()=>{
 const b=building('machine'),door=b.doors.find(d=>d.id==='machine:right-front');
 assert.equal(b.door.y,CORRIDOR_AXIS);
 assert.equal(door.side,'right');assert.ok(door.y>b.y+b.d-25);
 const s=createState('machine');enterBuilding(s,b.id,door.id);
 assert.equal(solid(s.player,s.scene),false);
 const exit=nearest(s);assert.equal(exit.type,'exit');assert.equal(exit.doorId,door.id);
 const exits=furniture(b.id).filter(o=>o.type==='exit');assert.equal(new Set(exits.map(o=>o.id)).size,exits.length);
 leaveBuilding(s,exit.doorId);assert.equal(s.player.x,door.x);assert.equal(s.player.y,door.y);
 assert.equal(solid(s.player),false);
});
