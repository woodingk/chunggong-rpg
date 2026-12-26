const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const goal=team=>({x:642,y:team?380:105});
const ownGoal=team=>goal(1-team);
const teammates=(m,a)=>m.actors.filter(p=>p.team===a.team&&p!==a);
const opponents=(m,a)=>m.actors.filter(p=>p.team!==a.team);
const pressure=(m,a)=>Math.min(...opponents(m,a).map(p=>distance(p,a)));
function bounded(m,p){return {x:clamp(p.x,m.arena.x0+2,m.arena.x1-2),y:clamp(p.y,m.arena.y0+2,m.arena.y1-2)};}
function nearest(m,team,point){
 return m.actors.filter(a=>a.team===team&&!a.keeper)
  .sort((a,b)=>distance(a,point)-distance(b,point)||a.id.localeCompare(b.id));
}
function keeperTarget(m,a){
 const g=ownGoal(a.team),b=m.ball,close=distance(b,g)<24;
 const approaching=a.team===0?b.vy>0:b.vy<0;
 const intercept=approaching&&Math.abs(b.vy)>1?clamp((g.y-b.y)/b.vy,0,1.1):0;
 return {x:clamp(b.x+b.vx*intercept,g.x-24,g.x+24),y:clamp(close?b.y:g.y+(a.team?-4:4),g.y-9,g.y+9)};
}
function soccerTarget(m,a,owner){
 if(a.keeper)return keeperTarget(m,a);
 const g=goal(a.team),b=m.ball;
 if(owner===a)return bounded(m,{x:a.x+(g.x-a.x)*.22,y:g.y});
 /* Revision 94: 같은 팀 다른 선수(홍길동 포함)에게 가는 패스는 쫓지 않고 자리를 지킨다 — 찬 선수가 자기 패스를 다시 잡아 버리던 문제 */
 const passing=!owner&&b.flight?.plan.kind==='pass'&&b.lastTeam===a.team&&m.passTo&&m.passTo!==a.id;
 const attack=owner?.team===a.team||passing,rank=nearest(m,a.team,owner||b).indexOf(a);
 const nearOwnGoal=distance(owner||b,ownGoal(a.team))<135;
 if(!attack&&rank<(owner&&nearOwnGoal?2:1))return bounded(m,{x:b.x+b.vx*.22,y:b.y+b.vy*.22});
 const dy=clamp((b.y-242)*.28,-35,35)+(attack?(a.team?16:-16):0);
 return bounded(m,{x:a.home.x+clamp((b.x-642)*.14,-12,12),y:a.home.y+dy});
}
function basketballTarget(m,a,owner){
 if(!owner&&m.ball.flight?.plan.kind==='pass'&&m.passTo===a.id&&m.ball.lastTeam===a.team)return bounded(m,m.ball.flight.plan.target);
 const team=m.actors.filter(p=>p.team===a.team),slot=team.indexOf(a),h=m.hoop;
 if(owner===a){
  if(m.needsClear)return bounded(m,{x:a.x< h.x?h.x-12:h.x+12,y:h.y+41});   // Revision 96: 체크선 바깥(골대 기준)
  return bounded(m,{x:h.x+(slot%2?7:-7),y:h.y+20});
 }
 if(owner?.team===a.team){
  const support=team.filter(p=>p!==owner).indexOf(a);
  return bounded(m,{x:h.x+(support%2?18:-18),y:h.y+(support%2?27:34)});
 }
 if(!owner&&nearest(m,a.team,m.ball)[0]===a)return bounded(m,m.ball);
 const rivals=m.actors.filter(p=>p.team!==a.team),mark=rivals[slot%rivals.length];
 if(!mark)return bounded(m,a.home);
 const dx=h.x-mark.x,dy=h.y-mark.y,len=Math.hypot(dx,dy)||1;
 return bounded(m,{x:mark.x+dx/len*4,y:mark.y+dy/len*4});
}
function passTarget(m,a,soccer){
 const g=soccer?goal(a.team):m.hoop;
 return teammates(m,a).filter(p=>!p.keeper&&distance(a,p)>8&&distance(a,p)<(soccer?100:42))
  .map(p=>({p,score:Math.min(pressure(m,p),30)+clamp(distance(a,g)-distance(p,g),-20,30)-distance(a,p)*.1}))
  .sort((x,y)=>y.score-x.score||x.p.id.localeCompare(y.p.id))[0]?.p;
}
function useBall(m,a,ops){
 if(a.cool>0||a.aiPossession<.45)return;
 const soccer=m.type==='soccer',g=soccer?goal(a.team):m.hoop;
 if(soccer&&a.keeper){
  const mate=passTarget(m,a,true);
  if(mate&&ops.kick(a,mate,'pass',.6))a.cool=1.1;
  return;
 }
 if(!soccer&&m.needsClear)return;
 const range=soccer?85:39;
 if(distance(a,g)<range&&a.aiPossession>.65){
  const target=soccer?{x:g.x,y:g.y+(a.team?20:-20)}:g;
  if(ops.kick(a,target,'shoot',soccer?.85:.95))a.cool=1.1;
  return;
 }
 const mate=passTarget(m,a,soccer),threat=pressure(m,a)<(soccer?13:6);
 if(mate&&(threat||a.aiPossession>1.8)&&pressure(m,mate)>pressure(m,a)+3){
  if(ops.kick(a,mate,'pass',soccer?.65:.55))a.cool=.9;
 }
}
// Decisions are throttled; movement and possession checks use the current frame.
export function updateSportsAI(m,dt,ops){
 if(!m||dt<=0||m.resetTimer>0)return;
 m.aiClock=(m.aiClock||0)+dt;
 let owner=m.actors.find(a=>a.id===m.owner);
 for(const a of m.actors){
  if(a.id===m.controlled)continue;
  a.aiPossession=owner===a?(a.aiPossession||0)+dt:0;
  if(!a.aiTarget||m.aiClock>=(a.aiDecision||0)){
   a.aiTarget=m.type==='soccer'?soccerTarget(m,a,owner):basketballTarget(m,a,owner);
   a.aiDecision=m.aiClock+.2;
  }
  const target=a.aiTarget,far=distance(a,target)>18;
  const speed=m.type==='soccer'?(a.keeper?25:far?24:18):far?21:16;
  ops.move(a,target,dt,speed);
  if(owner===a){useBall(m,a,ops);continue;}
  if(owner?.team===a.team)continue;
  if(!owner&&m.ball.flight?.plan.kind==='pass'&&m.ball.lastTeam===a.team&&m.passTo&&m.passTo!==a.id)continue;   // Revision 94: 동료에게 가는 우리 팀 패스는 가로채지 않는다
  const canReach=a.keeper?7:m.type==='basketball'?8:3.5;
  if(a.cool<=0&&m.ball.z<=canReach&&(!a.keeper||distance(a,ownGoal(a.team))<32)&&distance(a,m.ball)<(a.keeper?5:3.3)){
   if(ops.take(a)){
    owner=a;a.aiPossession=0;a.cool=.5;a.aiDecision=0;
   }else a.cool=.22;
  }
 }
}
