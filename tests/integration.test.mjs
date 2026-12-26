import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/state.js';
import { BUILDINGS, GATE, solid, moveBody } from '../src/world.js';
import { findPath } from '../src/npc.js';
import { nearest, interact, interactionCandidates } from '../src/interactions.js';
import { handleAction } from '../src/actions.js';
import { SaveService, LocalSaveRepository } from '../src/save.js';
import { addItem } from '../src/inventory.js';
import { nextDay } from '../src/clock.js';
import { initSimulation } from '../src/simulation.js';

function harness(state = createState('machine')) {
  const entries = new Map();
  const saves = new SaveService(new LocalSaveRepository({getItem: key => entries.get(key) ?? null, setItem: (key,value) => entries.set(key,value)}));
  const game = {state, saves, keys: new Set(), running: true, messages: [], screens: [], transitions: [], saved: 0, dayEnds: 0};
  game.ui = {toast: text => game.messages.push(text), show: text => game.screens.push(text), header: text => text, close() {}, inventory() {}};
  game.save = () => {saves.save(state); game.saved++; return true;};
  game.transition = scene => game.transitions.push(scene);
  game.emit = text => game.messages.push(text);
  game.dayEnd = () => game.dayEnds++;
  return game;
}

for (const building of BUILDINGS) test(`gate to ${building.id} is walkable and door can be interacted with`, () => {
  const route = findPath(GATE, building.door);
  assert.ok(route.length > 0, 'a navigation route exists');
  const body = {...GATE};
  for (const waypoint of route) {
    assert.equal(solid(waypoint), false, 'player clearance at waypoint');
    for(let count=0;count<1000&&Math.hypot(waypoint.x-body.x,waypoint.y-body.y)>.01;count++) {
      const dx=waypoint.x-body.x,dy=waypoint.y-body.y,d=Math.hypot(dx,dy),step=Math.min(.25,d);
      moveBody(body,dx/d*step,dy/d*step);
    }
    assert.ok(Math.hypot(body.x-waypoint.x,body.y-waypoint.y)<.02, 'actual movement reaches each waypoint');
  }
  assert.ok(Math.hypot(body.x-building.door.x,body.y-building.door.y)<9);
  const game = harness(); Object.assign(game.state.player,body);
  const target=nearest(game.state);
  assert.equal(target.type,'door'); assert.equal(target.buildingId,building.id); assert.equal(target.id,building.door.id);
  interact(game.state,target,game);
  assert.deepEqual(game.transitions,[building.id]);
});

test('F pickup respects current scene, removes only picked drop and persists inventory', () => {
  const game = harness(),s=game.state;
  s.drops=[{id:'wanted',itemId:'boxingGlove',quantity:1,x:s.player.x,y:s.player.y,scene:'campus'}, {id:'elsewhere',itemId:'chungCoin',quantity:2,x:s.player.x,y:s.player.y,scene:'machine'}];
  const target=nearest(s); assert.equal(target.id,'wanted');
  interact(s,target,game);
  assert.equal(s.inventory[0].id,'boxingGlove');
  assert.deepEqual(s.drops.map(drop=>drop.id),['elsewhere']);
  handleAction(game,'equip','0');
  assert.equal(game.saves.load(0).equipment,'boxingGlove');
  assert.deepEqual(game.saves.load(0),s);
});

test('full bag does not destroy a field drop', () => {
  const game=harness(),s=game.state;addItem(s,'boxingGlove',60);
  s.drops=[{id:'full',itemId:'badmintonRacket',quantity:1,x:s.player.x,y:s.player.y,scene:'campus'}];
  interact(s,nearest(s),game);assert.equal(s.drops.length,1);assert.equal(game.saved,0);
});

test('department rooms no longer start a workshop minigame; passive attendance still counts the class once (Revision 79)', () => {
  const game=harness(),s=game.state;s.scene='machine';s.time=530;
  interact(s,{type:'lesson'},game);assert.equal(game.workshop,undefined);assert.equal(s.stats.classes,0);
  assert.ok(!interactionCandidates(s).some(o=>/실습에 참여하기/.test(o.name||'')));
  handleAction(game,'workshop-test');assert.equal(s.stats.classes,0);
});

test('lunch has exact time boundaries and only grants one daily meal', () => {
  const game=harness(),s=game.state;s.scene='cafeteria';s.time=699;s.player.hp=10;
  interact(s,{type:'meal'},game);assert.equal(s.stats.meals,0);
  s.time=700;interact(s,{type:'meal'},game);assert.equal(s.stats.meals,1);assert.equal(s.player.hp,100);
  interact(s,{type:'meal'},game);assert.equal(s.stats.meals,1);
  s.day=1;s.time=750;interact(s,{type:'meal'},game);assert.equal(s.stats.meals,1);
});

test('everyday conversation is only a speech bubble: no window, no journal, no relationship change (Revision 92)', () => {
  const game=harness(),s=game.state;
  s.npcs=[{id:'min',name:'민우',department:'machine',role:'student',x:514,y:537,scene:'campus'}];
  const before=JSON.stringify(s),shown=game.screens.length;
  interact(s,nearest(s),game);
  assert.equal(JSON.stringify(s),before);assert.equal(s.relations.min,undefined);assert.equal(game.screens.length,shown,'창이 뜨지 않는다');
  handleAction(game,'life-accept','min');handleAction(game,'life-journal','min');handleAction(game,'journal');
  assert.equal(JSON.stringify(s),before);assert.equal(game.screens.length,shown,'일지 화면은 없다');
});

test('next day reseeds school life while retaining items, relationship and daily keyed progress', () => {
  const s=createState('civil');initSimulation(s);s.relations.min=3;s.flags.meal0=true;addItem(s,'chungCoin',2);
  nextDay(s);initSimulation(s);
  assert.equal(s.time,490);assert.equal(s.day,1);assert.equal(s.npcs.length,21);assert.ok(s.balls.length>=2);
  assert.equal(s.relations.min,3);assert.equal(s.inventory[0].quantity,2);assert.equal(s.flags.meal1,undefined);
  const game=harness(s);game.save();assert.deepEqual(game.saves.load(0),s);
});

test('confirmed wait changes time without granting rewards and stops at home time', () => {
  const game=harness(),s=game.state;s.time=530;
  handleAction(game,'waitconfirm');assert.equal(s.time,580);assert.equal(s.stats.classes,0);
  s.time=1105;handleAction(game,'waitconfirm');assert.equal(s.time,1110);assert.equal(game.dayEnds,1);
});
