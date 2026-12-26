export const GRAVITY=42,ROLL_DRAG=1.8;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const chargePower=t=>Math.pow(clamp(t,0,1),1.25);
// A launch is immutable numeric data. Preview and runtime both sample this exact solution.
export function solveLaunch(type,from,target,power=1,kind='shoot'){
 const p=chargePower(power),d=distance(from,target),ux=(target.x-from.x)/(d||1),uy=(target.y-from.y)/(d||1);
 const maximum=type==='soccer'?(kind==='cross'?140:kind==='pass'?65:150):90;
 const reach=Math.min(maximum,d)*(kind==='pass'?1:.35+.65*p);
 const end={x:from.x+ux*reach,y:from.y+uy*reach,z:target.z??0};
 let vz=0,speed=0,targetTime=0;
 if(type==='soccer'&&kind==='pass'){
  speed=reach*ROLL_DRAG;targetTime=2.5;
 }else if(type==='soccer'){
  vz=kind==='cross'?22+13*p:3+8*p;
  const air=(vz+Math.sqrt(vz*vz+2*GRAVITY*(from.z||0)))/GRAVITY;
  speed=reach/Math.max(.2,air+1/ROLL_DRAG);targetTime=air;
 }else{
  targetTime=kind==='pass'?.35+reach/95:.85+reach/70;
  vz=(end.z-(from.z||0))/targetTime+GRAVITY*targetTime/2;
  speed=reach/targetTime;
 }
 const groundTime=(vz+Math.sqrt(vz*vz+2*GRAVITY*(from.z||0)))/GRAVITY;
 const plan={type,kind,power:p,from:{x:from.x,y:from.y,z:from.z||0},target:end,vx:ux*speed,vy:uy*speed,vz,groundTime,targetTime,totalTime:groundTime+4};
 plan.mark=sampleLaunch(plan,plan.totalTime);
 return plan;
}
export function sampleLaunch(p,t){
 const air=Math.min(t,p.groundTime),roll=Math.max(0,t-p.groundTime),drag=Math.exp(-ROLL_DRAG*roll);
 const travel=air+(1-drag)/ROLL_DRAG;
 return {x:p.from.x+p.vx*travel,y:p.from.y+p.vy*travel,z:Math.max(0,p.from.z+p.vz*air-GRAVITY*air*air/2),
  vx:p.vx*drag,vy:p.vy*drag,vz:roll?0:p.vz-GRAVITY*air};
}
export function launchBall(b,plan,team,shooter){
 b.flight={plan,age:0};b.held=false;b.owner=null;b.lastTeam=team;b.shooter=shooter;b.cooldown=.22;b.checkedRim=false;
 Object.assign(b,sampleLaunch(plan,0));return true;
}
export function advanceBall(b,dt){
 b.cooldown=Math.max(0,(b.cooldown||0)-dt);
 if(b.flight){b.flight.age+=dt;Object.assign(b,sampleLaunch(b.flight.plan,b.flight.age));
  if(b.flight.age>=b.flight.plan.totalTime){b.flight=null;b.vx=b.vy=b.vz=0;b.z=0;}
 }else if(!b.held){
  const drag=Math.exp(-ROLL_DRAG*dt);b.x+=(b.vx||0)*(1-drag)/ROLL_DRAG;b.y+=(b.vy||0)*(1-drag)/ROLL_DRAG;
  b.vx=(b.vx||0)*drag;b.vy=(b.vy||0)*drag;b.z=Math.max(0,(b.z||0)+(b.vz||0)*dt-GRAVITY*dt*dt/2);b.vz=b.z>0?(b.vz||0)-GRAVITY*dt:0;
 }
}
// Exponential follow lag depends on elapsed time, never on the number of rendered frames.
export function dribbleBall(b,a,type,dt,charging=false){
 const f=a.facing||{x:0,y:-1},basket=type==='basketball',lead=basket?1.8:3.1;
 const side=basket?1.8:Math.sin((a.travel||0)*.5)*.16;
 const tx=a.x+f.x*lead-f.y*side,ty=a.y+f.y*lead+f.x*side,k=1-Math.exp(-dt*14);
 b.x+=(tx-b.x)*k;b.y+=(ty-b.y)*k;
 if(basket&&a.moving&&!charging){
  b.phase=(b.phase||0)+dt*(a.running?2.7:2.1);
  const phase=b.phase%1;b.z=7*Math.abs(Math.cos(phase*Math.PI));b.contact=b.z<.35;if(b.contact)b.z=0;
 }else {b.z=basket?7:0;b.contact=false;}
 b.vx=b.vy=b.vz=0;b.held=true;b.owner=a.id;
}
