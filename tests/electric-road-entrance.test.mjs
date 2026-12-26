import test from 'node:test';
import assert from 'node:assert/strict';
import {building,enterBuilding,leaveBuilding,furniture,solid,CORRIDOR_AXIS} from '../src/world.js';
import {nearest} from '../src/interactions.js';
import {createState} from '../src/state.js';

test('electric road porch faces the machine porch and returns through its own indoor exit',()=>{
 const electric=building('electric'),machine=building('machine');
 const door=electric.doors.find(d=>d.id==='electric:left-front');
 const facing=machine.doors.find(d=>d.id==='machine:right-front');
 assert.equal(door.side,'left');assert.equal(door.y,facing.y);
 assert.ok(door.x>facing.x&&door.x-facing.x<30);
 assert.equal(electric.doors.find(d=>d.id==='electric:left').y,CORRIDOR_AXIS);
 const s=createState('electric');enterBuilding(s,electric.id,door.id);
 assert.equal(solid(s.player,s.scene),false);
 const exit=nearest(s);assert.equal(exit?.doorId,door.id);
 const exits=furniture(electric.id).filter(o=>o.type==='exit');
 assert.equal(new Set(exits.map(o=>o.id)).size,exits.length);
 leaveBuilding(s,exit.doorId);
 assert.deepEqual({x:s.player.x,y:s.player.y},{x:door.x,y:door.y});
 assert.equal(solid(s.player),false);
});
