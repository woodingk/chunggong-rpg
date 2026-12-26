import test from 'node:test';
import assert from 'node:assert/strict';
import {createState} from '../src/state.js';
import {initSimulation,updateSimulation} from '../src/simulation.js';
import {startSport,stopSport,sportAction,updateSport,controlSport,sportsSaveState} from '../src/minigame.js';
import {solveLaunch,sampleLaunch,chargePower} from '../src/sports-ball.js';
import {attack} from '../src/combat.js';
import {SPORT_STARTS} from '../src/sports-config.js';
import {interactionCandidates,interact} from '../src/interactions.js';
const fresh=type=>{const s=createState('machine');initSimulation(s);s.scene='campus';Object.assign(s.player,type==='basketball'?{x:SPORT_STARTS.basketball.x,y:SPORT_STARTS.basketball.y}:{x:641,y:275});   /* Revision 96: 농구는 운동장 골대 앞 */return s;};
test('ball proximity offers match confirmation; never picks up a ball outside sport mode',()=>{
 const s=fresh('soccer');updateSimulation(s,.1);assert.equal(s.balls[0].held,false);
 const ball=interactionCandidates(s).find(o=>o.type==='ball');assert.equal(ball.name,'축구 경기');
 let asked=null;interact(s,ball,{ui:{confirmSport:b=>asked=b},state:s});assert.equal(asked.ballType,'soccer');assert.equal(s.sports,undefined);
});
test('soccer and basketball create exact teams and restore RPG state and balls on exit',()=>{
 for(const [type,n] of [['soccer',18],['basketball',6]]){const s=fresh(type),player=structuredClone(s.player),balls=structuredClone(s.balls),hp=s.player.hp;
  assert.ok(startSport(s,type));assert.equal(s.sports.actors.length,n);assert.equal(s.sports.actors.filter(a=>a.team===0).length,n/2);
  if(type==='soccer')assert.equal(s.sports.actors.filter(a=>a.keeper).length,2);
  for(const k of ['light','q','e','r'])assert.equal(attack(s,k,{x:1,y:0}),false);
  updateSimulation(s,1);assert.equal(s.player.hp,hp);assert.equal(s.time,490);
  const save=sportsSaveState(s);assert.deepEqual(save.player,player);assert.deepEqual(save.balls,balls);assert.equal(JSON.parse(JSON.stringify(save)).sports,undefined);
  controlSport(s,new Set(['w']),.1);stopSport(s);assert.deepEqual(s.player,player);assert.deepEqual(s.balls,balls);assert.equal(s.sports,undefined);
 }
});
test('soccer possession stays grounded and turning follows smoothly',()=>{
 const s=fresh('soccer');startSport(s,'soccer');const m=s.sports,b=m.ball,a=m.actors.find(a=>a.id===m.controlled);
 const old={x:b.x,y:b.y};a.facing={x:1,y:0};a.moving=true;updateSport(s,1/60);
 assert.equal(b.z,0);assert.ok(Math.hypot(b.x-old.x,b.y-old.y)<2);
 for(let i=0;i<90;i++) {controlSport(s,new Set(['w']),1/60);updateSport(s,1/60);if(m.owner===a.id)assert.equal(b.z,0);}
});
test('basketball moving dribble reaches real ground and hand height; charging holds the ball',()=>{
 const s=fresh('basketball');startSport(s,'basketball');const m=s.sports;
 for(const a of m.actors)if(a.team===1)a.x=20;
 const heights=[];for(let i=0;i<240;i++){controlSport(s,new Set(['d']),1/120);updateSport(s,1/120);if(m.owner===m.controlled)heights.push(m.ball.z);}
 assert.ok(Math.min(...heights)===0);assert.ok(Math.max(...heights)>6.8);
 m.charging=true;updateSport(s,.1);assert.equal(m.ball.z,7);
});
test('launch preview and actual samples are identical at multiple powers and frame rates',()=>{
 for(const type of ['soccer','basketball'])for(const power of [.1,.5,1])for(const dt of [1/30,1/60,1/120]){
  const s=fresh(type);startSport(s,type);const m=s.sports;
  const aim={target:{x:m.ball.x+18,y:m.ball.y-15},targetZ:0};const plan=solveLaunch(type,m.ball,{...aim.target,z:0},power,'shoot');
  assert.ok(sportAction(s,'shoot',{aim,power,plan}));
  for(let i=0;i<6;i++){updateSport(s,dt);const q=sampleLaunch(plan,(i+1)*dt);assert.ok(Math.abs(m.ball.x-q.x)<1e-7);assert.ok(Math.abs(m.ball.y-q.y)<1e-7);assert.ok(Math.abs(m.ball.z-q.z)<1e-7);}
 }
});
test('charge curve is monotonic, full and short clicks visibly differ',()=>{
 assert.equal(chargePower(0),0);assert.equal(chargePower(1),1);
 const weak=solveLaunch('soccer',{x:640,y:250,z:0},{x:640,y:150,z:0},.1),strong=solveLaunch('soccer',{x:640,y:250,z:0},{x:640,y:150,z:0},1);
 assert.ok(strong.vy<weak.vy*1.7);assert.ok(strong.mark.y<weak.mark.y-50);
});
