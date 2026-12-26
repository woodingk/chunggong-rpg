import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {SaveService,LocalSaveRepository} from '../src/save.js';

test('legacy save migrates quests while retaining inventory, relations, school day and untouched stored source',()=>{
 const old=createState('machine');old.version=1;old.day=2;old.time=720;old.scene='main';old.quests={clue:true,'life:friend:min':'active'};old.flags['life:done:2']=true;old.inventory=[{id:'gearGlove',quantity:1}];old.equipment='gearGlove';old.relations.min=4;
 const raw=JSON.stringify({state:old,savedAt:'legacy'}),entries=new Map([['chungju-school-week:v1:0',raw]]);
 const saves=new SaveService(new LocalSaveRepository({getItem:k=>entries.get(k)||null,setItem:(k,v)=>entries.set(k,v)}));
 const next=saves.load(0);assert.equal(next.version,8);assert.deepEqual(next.inventory,[{id:'boxingGlove',quantity:1,uid:'g1'}]);assert.equal(next.equipment,'boxingGlove');   // 옛 보통 무기는 복싱 글러브로 승계(2026-09-26)
 assert.equal(next.relations.min,4);assert.equal(next.day,2);assert.equal(next.time,720);assert.deepEqual(next.quests,{homeroom:false,tour:{}});assert.equal(next.flags['life:done:2'],undefined);assert.equal(next.scene,'main');assert.equal(next.player.y,678);assert.equal(entries.get('chungju-school-week:v1:0'),raw);
 saves.save(next);assert.deepEqual(saves.load(0),next);
});
test('new floor and separate armor persist through the version2 → version8 migration',()=>{
 const s=createState('civil');s.version=2;s.scene='main-3';s.player.x=74;s.player.y=72;s.inventory=[{id:'strataCoat',quantity:1}];s.armor='strataCoat';s.quests={homeroom:true,tour:{civil:true}};
 const entries=new Map(),saves=new SaveService(new LocalSaveRepository({getItem:k=>entries.get(k)||null,setItem:(k,v)=>entries.set(k,v)}));saves.save(s);assert.deepEqual(saves.load(0),{...s,version:8,gearSeq:1,inventory:[{id:'strataCoat',quantity:1,uid:'g1'}]});   // 버전 8: 장비 개체 번호(Revision 81)
});
