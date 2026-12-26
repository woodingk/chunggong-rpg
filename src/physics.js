import {SPORT_STARTS,CHARGE_TIME,sportsOn} from './sports-config.js';
import {solveLaunch,sampleLaunch,launchBall,GRAVITY} from './sports-ball.js';
export {CHARGE_TIME,GRAVITY};
export const PICKUP_RANGE=8;
export function seedBalls(state){
 if(!state.balls.length)state.balls=Object.entries(SPORT_STARTS).map(([type,spot])=>({id:type,type,...spot,z:0,vx:0,vy:0,vz:0,held:false,cooldown:0}));
 if(!sportsOn(state))for(const b of state.balls){b.held=false;b.z=0;b.vx=b.vy=b.vz=0;delete b.owner;delete b.flight;}
}
// Revision 96: 농구공이 장성관 안에서 운동장 골대 앞으로 옮겨졌다. 저장된 공 위치는 그대로 두되(기존 규칙),
// 공의 장면이 지금 시작 장면과 다르면(예전 저장 파일의 장성관 농구공) 새 시작 자리로 옮긴다. 없는 공은 채운다.
export function restBalls(state){
 if(sportsOn(state))return;
 for(const [type,spot] of Object.entries(SPORT_STARTS)){
  let b=state.balls.find(x=>x.type===type);
  if(!b){state.balls.push({id:type,type,...spot,z:0,vx:0,vy:0,vz:0,held:false,cooldown:0});continue;}
  if(b.scene!==spot.scene)Object.assign(b,spot);
 }
}
export const heldBall=s=>sportsOn(s)&&s.sports.owner===s.sports.controlled?s.sports.ball:null;
export function predictShot(type,power,from,dir,aimZ=0,target=null,kind='shoot'){
 const plan=solveLaunch(type,from,{...(target||{x:from.x+dir.x*80,y:from.y+dir.y*80}),z:aimZ},power,kind);
 return {plan,flight:plan.totalTime,at:t=>sampleLaunch(plan,t),mark:plan.mark,short:false};
}
export function shotPreview(type,power){const p=solveLaunch(type,{x:0,y:0,z:0},{x:80,y:0,z:0},power);return {speed:Math.hypot(p.vx,p.vy),lift:p.vz};}
export function shootBall(s,b,aim,power=.55){
 if(!heldBall(s)||b!==s.sports.ball)return false;
 const {plan}=predictShot(b.type,power,b,aim,aim.targetZ||0,aim.target);
 launchBall(b,plan,0,s.sports.owner);s.sports.owner=null;return true;
}
export function releaseBall(s,b){if(!heldBall(s)||b!==s.sports.ball)return false;b.held=false;b.cooldown=.7;b.flight=null;b.z=0;s.sports.owner=null;return true;}
// The resting balls are match entry points; ordinary combat never picks them up.
export const interactBall=()=>false;
export function updateBalls(s){if(sportsOn(s))return;for(const b of s.balls){b.held=false;b.z=0;b.vx=b.vy=b.vz=0;}}
