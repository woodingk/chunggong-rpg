import test from 'node:test';
import assert from 'node:assert/strict';
import {solid} from '../src/world.js';
import {createState} from '../src/state.js';
import {friendLine,greet} from '../src/school-life.js';
import {npcDestination,seedNPCs,updateNPCs} from '../src/npc.js';
const fresh=()=>createState('machine');
test('conversation varies by weekday and greeting counts once daily',()=>{
 const s=fresh(),n={id:'min',dialogue:'반가워.'};greet(s,n);greet(s,n);assert.equal(s.relations.min,1);assert.equal(s.proficiencies.life,2);
 const monday=friendLine(s,n);s.day=1;assert.notEqual(friendLine(s,n),monday);greet(s,n);assert.equal(s.relations.min,2);
 s.day=2;assert.match(friendLine(s,n),/동아리 활동/);
});
test('NPC routines use weekday end times and Wednesday club period',()=>{
 const s=fresh();seedNPCs(s);const get=id=>s.npcs.find(n=>n.id===id);assert.equal(npcDestination(get('teacher'),s).id,'gate');
 s.time=920;assert.equal(npcDestination(get('su'),s).id,'gym');assert.equal(npcDestination(get('yu'),s).id,'shelter');assert.equal(npcDestination(get('min'),s).id,'jangseong');
 s.day=2;s.time=870;assert.match(npcDestination(get('min'),s).activity,/동아리/);
 s.day=4;s.time=860;assert.equal(npcDestination(get('su'),s).id,'gym');
 s.flags.bossStarted=true;for(const n of s.npcs.filter(n=>!n.id.startsWith('tour-')&&n.id!=='homeroom'))assert.equal(npcDestination(n,s).id,'field');
});
test('facility representatives stay available until boss starts and old saves gain missing representatives once',()=>{
 const s=fresh();seedNPCs(s);assert.equal(s.npcs.length,21);
 const homeroom=s.npcs.find(n=>n.id==='homeroom');assert.equal(homeroom.scene,'main-2');assert.equal(homeroom.x,74);assert.equal(homeroom.y,83);
 for(const n of s.npcs.filter(n=>n.static))assert.equal(solid(n,n.scene,1.1),false);
 seedNPCs(s);assert.equal(s.npcs.length,21);s.npcs=s.npcs.filter(n=>n.id!=='tour-gym');seedNPCs(s);assert.equal(s.npcs.length,21);
 for(const day of [0,1,2,3,4]){s.day=day;s.time=1000;updateNPCs(s,0);for(const n of s.npcs.filter(n=>n.static))assert.equal(n.scene,n.homeScene);}
 s.flags.bossStarted=true;s.quests.tour={electric:true};updateNPCs(s,0);
 assert.equal(s.npcs.find(n=>n.id==='tour-electric').scene,'campus');assert.equal(s.npcs.find(n=>n.id==='tour-gym').scene,'gym');
 for(const n of s.npcs.filter(n=>!n.id.startsWith('tour-')&&n.id!=='homeroom'))assert.equal(n.scene,'campus');
});
// Revision 92: 학생 대화 창 · 학교생활 일지는 없앴다(말풍선은 tests/r92-people-look.test.mjs).
test('saved everyday conversation restores daily greeting guard',async()=>{
 const {SaveService,LocalSaveRepository}=await import('../src/save.js');const entries=new Map();const saves=new SaveService(new LocalSaveRepository({getItem:k=>entries.get(k)||null,setItem:(k,v)=>entries.set(k,v)}));
 const s=fresh(),n={id:'min'};greet(s,n);saves.save(s);const loaded=saves.load(0);greet(loaded,n);assert.equal(loaded.relations.min,1);assert.equal(loaded.proficiencies.life,2);
});
test('missed homeroom remains recoverable after approaching Friday boss field',()=>{
 const s=fresh();seedNPCs(s);s.day=4;s.time=860;s.flags.bossStarted=true;updateNPCs(s,.1);
 assert.equal(s.npcs.find(n=>n.id==='homeroom').scene,'main-2');
 s.quests.homeroom=true;updateNPCs(s,.1);assert.equal(s.npcs.find(n=>n.id==='homeroom').scene,'campus');
});
