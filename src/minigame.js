import {FIELD_BOX,COURT_BOX,GOAL,HOOP,CHECK_LINE_Y,SPORT_STARTS,sportsOn,controlledPlayer} from './sports-config.js';
import {solveLaunch,sampleLaunch,launchBall,advanceBall,dribbleBall} from './sports-ball.js';
import {updateSportsAI} from './sports-ai.js';
import {advancePlayerGait} from './player-sprite.js';
export {FIELD_BOX,GOAL,sportsOn};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const names=['홍길동','민재','서준','지호','수빈','도윤','지민','예린','시우','하윤','도연','현우','유진','서연','윤서','준호','채원','수호'];
const soccerHomes=[[642,372],[584,322],[642,320],[701,322],[583,263],[642,266],[701,263],[611,206],[673,206]];
/* Revision 96: 농구 자리는 골대(HOOP) 기준 상대 좌표 — 운동장 코트 폭(34)에 맞춰 양옆 자리를 좁혔다(강당 때 -26 · +23) */
const basketHomes=[[-1,48],[-16,29],[10,26]].map(([dx,dy])=>[HOOP.x+dx,HOOP.y+dy]);
export const matchOn=sportsOn;
export const matchActors=s=>s.sports?.actors||[];
export function sportsSaveState(s){
 const m=s.sports;if(!m)return s;
 return {...s,scene:m.returnScene,player:structuredClone(m.returnPlayer),balls:structuredClone(m.returnBalls)};
}
export function startSport(s,type,emit=()=>{}){
 if(sportsOn(s)||!SPORT_STARTS[type]||s.scene!==SPORT_STARTS[type].scene)return false;
 const ball=s.balls.find(b=>b.type===type&&b.scene===s.scene);if(!ball||dist(ball,s.player)>12)return false;
 const m={on:true,type,arena:type==='soccer'?FIELD_BOX:COURT_BOX,hoop:HOOP,actors:[],score:[0,0],time:0,resetTimer:0,attackTeam:0,needsClear:false,
  returnScene:s.scene,returnPlayer:structuredClone(s.player),returnBalls:structuredClone(s.balls),ball,owner:null,controlled:null,switchCool:0};
 const homes=type==='soccer'?soccerHomes:basketHomes;
 for(let team=0;team<2;team++)for(let i=0;i<homes.length;i++){
  const [x,y]=homes[i],home={x:type==='basketball'&&team?x+2:x,y:type==='soccer'&&team?485-y:type==='basketball'&&team?y-7:y};
  m.actors.push({id:`sport-${team}-${i}`,name:names[team*homes.length+i],team,keeper:type==='soccer'&&i===0,home,...home,scene:s.scene,role:'student',facing:{x:0,y:team?1:-1},moving:false,running:false,cool:0,travel:0});
 }
 const a=m.actors[type==='soccer'?5:0];a.x=s.player.x;a.y=s.player.y;m.controlled=a.id;m.owner=a.id;
 /* Revision 94: 조작하는 선수는 경기 내내 홍길동 한 명(사용자 결정). 이름을 홍길동으로 맞추고, 원래 홍길동 이름이던 선수는 이 선수의 옛 이름을 쓴다 */
 const named=m.actors.find(x=>x!==a&&x.name==='홍길동');if(named)named.name=a.name;a.name='홍길동';
 Object.defineProperty(s,'sports',{value:m,writable:true,configurable:true,enumerable:false});
 Object.assign(ball,{held:true,owner:a.id,z:type==='soccer'?0:7,vx:0,vy:0,vz:0,flight:null,cooldown:0,lastTeam:0});
 s.player.attackAnimation=null;s.player.dodge=0;s.player.moving=false;syncPlayer(s);
 emit(type==='soccer'?'축구 9대9 · Space 패스 · 좌클릭 슛 · E 크로스':'농구 3대3 · Space 패스 · 좌클릭 슛');return true;
}
export function stopSport(s,emit=()=>{}){
 const m=s.sports;if(!m)return false;
 s.scene=m.returnScene;Object.keys(s.player).forEach(k=>delete s.player[k]);Object.assign(s.player,m.returnPlayer);
 s.balls=m.returnBalls;delete s.sports;emit('경기를 마쳤습니다. 학교생활로 돌아왔습니다.');return true;
}
export const stopMatch=stopSport;
export function toggleMatch(s,emit){return sportsOn(s)?stopSport(s,emit):startSport(s,'soccer',emit);}
function syncPlayer(s){const a=controlledPlayer(s);if(!a)return;Object.assign(s.player,{x:a.x,y:a.y,facing:{...a.facing},moving:a.moving,running:a.running,gait:a.gait});}
function move(m,a,target,dt,speed){
 let dx=target.x-a.x,dy=target.y-a.y,length=Math.hypot(dx,dy);a.moving=length>.12;
 if(!a.moving)return;
 const k=Math.min(length,speed*dt)/length;dx*=k;dy*=k;
 for(const o of m.actors){if(o===a)continue;const d=dist(a,o);if(d>0&&d<3.1){dx+=(a.x-o.x)/d*(3.1-d)*dt*5;dy+=(a.y-o.y)/d*(3.1-d)*dt*5;}}
 const x=a.x,y=a.y,b=m.arena;a.x=Math.max(b.x0,Math.min(b.x1,a.x+dx));a.y=Math.max(b.y0,Math.min(b.y1,a.y+dy));
 a.facing={x:(target.x-x)/(length||1),y:(target.y-y)/(length||1)};const travelled=Math.hypot(a.x-x,a.y-y);a.travel+=travelled;advancePlayerGait(a,travelled);
}
/* Revision 94: 선수 전환 없음 — 홍길동만 조작한다(사용자 결정). 전환하면 홍길동 그림이 그 선수 자리로 순간이동했다. Tab 은 아무 일도 하지 않는다 */
export function switchPlayer(s){return false;}
export function controlSport(s,keys,dt){
 const m=s.sports,a=controlledPlayer(s);if(!m||!a)return;
 const sx=(keys.has('d')?1:0)-(keys.has('a')?1:0),sy=(keys.has('s')?1:0)-(keys.has('w')?1:0);
 let x=sx+sy,y=sy-sx;const n=Math.hypot(x,y);a.moving=n>0;a.running=keys.has('shift');
 if(n&&!m.resetTimer){x/=n;y/=n;move(m,a,{x:a.x+x*10,y:a.y+y*10},dt,m.type==='soccer'?(a.running?39:26):(a.running?19:13));}
 syncPlayer(s);
}
function take(m,a){
 const b=m.ball,owner=m.actors.find(x=>x.id===m.owner);if(a.id===m.owner||m.resetTimer>0||b.cooldown>0||a.cool>0)return false;
 if(owner?.team===a.team)return false;if(b.z>(a.keeper?7:m.type==='soccer'?2.2:8)||dist(a,b)>(a.keeper?5:3.3))return false;
 if(owner&&dist(a,owner)>2.8)return false;
 if(a.keeper&&b.flight&&b.flight.plan.kind!=='pass'){m.saves=(m.saves||0)+1;m.notice='골키퍼 세이브';}
 const turnover=m.type==='basketball'&&m.attackTeam!==a.team;m.owner=a.id;b.owner=a.id;b.held=true;b.flight=null;b.lastTeam=a.team;b.vx=b.vy=b.vz=0;
 b.cooldown=.85;if(owner)owner.cool=.8;if(turnover){m.attackTeam=a.team;m.needsClear=true;m.notice='공격권 전환 · 외곽으로 나가 체크';}
 return true;
}
function kick(m,a,target,kind,power,plan){
 if(m.owner!==a.id||m.resetTimer>0||m.type==='basketball'&&kind==='shoot'&&m.needsClear)return false;
 const b=m.ball;if(m.type==='basketball')b.z=7;
 const p=plan||solveLaunch(m.type,b,{...target,z:target.z??(m.type==='basketball'&&kind==='pass'?7:0)},power,kind);
 m.passTo=kind==='pass'?(target.id||m.passTo):null;
 const receiver=m.actors.find(x=>x.id===m.passTo);if(receiver)receiver.aiDecision=0;
 launchBall(b,p,a.team,a.id);m.owner=null;m.charging=false;a.cool=.8;return true;
}
export function sportLaunch(s,kind='shoot',power=1,aim){
 const m=s.sports,a=controlledPlayer(s);if(!m||m.owner!==a?.id)return null;
 const b=m.ball,target=aim?.target||{x:a.x+a.facing.x*60,y:a.y+a.facing.y*60};
 return solveLaunch(m.type,{x:b.x,y:b.y,z:m.type==='basketball'?7:0},{...target,z:aim?.targetZ||0},power,kind);
}
export function sportAction(s,action,{aim,power=1,plan}={},emit=()=>{}){
 const m=s.sports,a=controlledPlayer(s);if(!m||!a)return false;
 if(action==='switch')return switchPlayer(s);
 if(m.owner!==a.id){
  /* Revision 94: 동료가 공을 가졌을 때 Space · 우클릭 = '패스해 줘' — 그 동료가 홍길동에게 패스한다(선수 전환이 없어도 공을 받을 수 있게) */
  const holder=m.actors.find(x=>x.id===m.owner);
  if(action==='pass'&&holder&&holder.team===a.team&&holder.cool<=0&&dist(holder,a)>4)return kick(m,holder,{x:a.x,y:a.y,z:m.type==='basketball'?7:0,id:a.id},'pass',1);
  return take(m,a);
 }
 if(action==='pass'){
  const desired=aim?.target||{x:a.x+a.facing.x*30,y:a.y+a.facing.y*30};
  const mate=m.actors.filter(x=>x.team===0&&x!==a&&!x.keeper).sort((x,y)=>dist(x,desired)+dist(x,a)*.4-dist(y,desired)-dist(y,a)*.4)[0];
  if(!mate)return false;m.passTo=mate.id;return kick(m,a,{x:mate.x,y:mate.y,z:m.type==='basketball'?7:0},'pass',1);
 }
 if(action==='shoot'&&m.needsClear){emit('공격권이 바뀌었습니다. 외곽 체크선으로 먼저 나가세요.');return false;}
 if(action==='cross'&&m.type!=='soccer')return false;
 if(!['shoot','cross'].includes(action))return false;
 const p=plan||sportLaunch(s,action,power,aim);return kick(m,a,p.target,action,power,p);
}
function resetPossession(m,team,scored=false){
 m.owner=null;m.resetTimer=scored?1.2:.45;m.nextTeam=team;m.ball.flight=null;m.ball.held=false;m.ball.vx=m.ball.vy=m.ball.vz=0;m.ball.z=0;m.charging=false;
 if(scored)for(const a of m.actors){Object.assign(a,a.home);a.moving=false;}
}
function restart(m){
 const team=m.nextTeam,a=m.actors.find(x=>x.team===team&&!x.keeper);m.owner=a.id;m.attackTeam=team;m.needsClear=false;
 Object.assign(a,m.type==='soccer'?{x:642,y:team?235:250}:{x:HOOP.x-1,y:HOOP.y+46});Object.assign(m.ball,{x:a.x,y:a.y,z:m.type==='soccer'?0:7,held:true,owner:a.id,cooldown:1,lastTeam:team});
}
function score(m,team,points,emit){m.score[team]+=points;m.notice=`${team?'상대':'우리'} 팀 ${points}점!`;emit(`${m.notice} · ${m.score[0]} : ${m.score[1]}`);resetPossession(m,1-team,true);}
function ballRules(m,before,emit){
 const b=m.ball;
 if(m.type==='soccer'){
  if(!m.owner&&b.x>GOAL.north.x0&&b.x<GOAL.north.x1&&b.z<8){
   if(before.y>=105&&b.y<105){score(m,0,1,emit);return;}
   if(before.y<=380&&b.y>380){score(m,1,1,emit);return;}
  }
 }else if(!m.owner&&b.flight?.plan.kind==='shoot'&&!b.checkedRim&&before.z>=12&&b.z<12&&b.vz<0){
  b.checkedRim=true;const d=dist(b,HOOP);
  if(d<3){score(m,b.lastTeam,b.flight.plan.from.y>=CHECK_LINE_Y?2:1,emit);return;}
  if(d<5){b.flight=null;b.vx=(b.x-HOOP.x)*5;b.vy=8;b.vz=9;b.z=12.2;m.notice='림을 맞았습니다 · 리바운드';}
 }
 const bounds=m.arena;if(!m.owner&&(b.x<bounds.x0-3||b.x>bounds.x1+3||b.y<bounds.y0-7||b.y>bounds.y1+3)){
  if(m.type==='basketball'&&b.flight&&b.z>2&&b.y>HOOP.y-6)return;
  m.notice='아웃 · 상대에게 공격권';resetPossession(m,1-(b.lastTeam||0));
 }
}
export function updateSport(s,dt,emit=()=>{}){
 const m=s.sports;if(!m)return;
 m.time+=dt;m.switchCool=Math.max(0,m.switchCool-dt);for(const a of m.actors)a.cool=Math.max(0,a.cool-dt);
 if(m.resetTimer>0){m.resetTimer=Math.max(0,m.resetTimer-dt);if(!m.resetTimer)restart(m);syncPlayer(s);return;}
 const before={x:m.ball.x,y:m.ball.y,z:m.ball.z};
 if(!m.owner)advanceBall(m.ball,dt);else m.ball.cooldown=Math.max(0,m.ball.cooldown-dt);
 ballRules(m,before,emit);if(m.resetTimer)return;
 if(m.type==='basketball'&&m.needsClear&&m.actors.find(a=>a.id===m.owner)?.y>=CHECK_LINE_Y){m.needsClear=false;m.notice='체크 완료 · 슛 가능';}
 updateSportsAI(m,dt,{take:a=>take(m,a),kick:(a,t,k,p)=>kick(m,a,t,k,p),move:(a,t,d,v)=>move(m,a,t,d,v)});
 const controlled=controlledPlayer(s);if(!m.owner)take(m,controlled);
 const owner=m.actors.find(a=>a.id===m.owner);
 /* Revision 94: 공을 받은 동료나 공에 가까운 동료로 조작이 자동으로 넘어가지 않는다 — 넘어갈 때마다 홍길동 그림이 그 선수 자리로 순간이동했다 */
 if(owner)dribbleBall(m.ball,owner,m.type,dt,m.charging&&m.controlled===owner.id);
 syncPlayer(s);
}
export const updateMatch=updateSport;
