import {sportsOn,controlledPlayer,SPORT_KEYS,CHARGE_TIME,HOOP} from './sports-config.js';
import {startSport,stopSport,sportAction,controlSport,sportLaunch} from './minigame.js';
export function startSportsGame(game,type){
 if(game.ui.sportPending!==type)return false;
 const started=startSport(game.state,type,game.emit);game.ui.sportPending=null;
 if(started){game.keys.clear();game.charge=null;game.ui.close();game.renderer.snap(game.state.player);}else game.emit('공 가까이에서 다시 F를 눌러주세요.');return started;
}
export function endSportsGame(game){
 if(!stopSport(game.state,game.emit))return false;
 game.keys.clear();game.charge=null;game.renderer.charge=null;game.ui.close();game.renderer.snap(game.state.player);return true;
}
export function sportsKey(game,e){
 if(!sportsOn(game.state))return false;
 const k=e.key.toLowerCase();e.preventDefault();
 if(k===SPORT_KEYS.exit){endSportsGame(game);return true;}
 if(e.repeat||game.ui.dialog.open||!game.running)return true;
 game.keys.add(k);
 if(k===SPORT_KEYS.pass)sportAction(game.state,'pass',{aim:game.state.sports.aim},game.emit);
 if(k===SPORT_KEYS.cross&&game.state.sports.type==='soccer')sportAction(game.state,'cross',{aim:game.state.sports.aim,power:.85},game.emit);
 /* Revision 94: Tab(선수 전환)은 없앴다 — 눌러도 아무 일도 하지 않는다(브라우저 기본 동작만 막는다) */
 return true;
}
export function sportsAim(game,p){
 const m=game.state.sports,a=controlledPlayer(game.state),r=game.renderer;if(!m||!a)return null;
 let target=r.aimPoint(p.x,p.y,0),targetZ=0;
 if(m.type==='basketball'){
  const rim=r.project(HOOP.x,HOOP.y,HOOP.z);
  if(Math.hypot(p.x-rim.x,p.y-rim.y)<40){target={x:HOOP.x,y:HOOP.y};targetZ=HOOP.z;}
 }
 const x=target.x-a.x,y=target.y-a.y,length=Math.hypot(x,y)||1;
 return {x:x/length,y:y/length,target,targetZ};
}
export function sportsPointer(game,e,p){
 if(!sportsOn(game.state))return false;
 const m=game.state.sports;m.pointer=p;m.aim=sportsAim(game,p);
 if(e.button===2){sportAction(game.state,'pass',{aim:m.aim},game.emit);return true;}
 if(e.button!==0)return true;
 if(m.owner!==m.controlled){sportAction(game.state,'take');return true;}
 m.charging=true;game.charge={t:0,aim:m.aim};
 game.renderer.charge={power:0,aim:m.aim,type:m.type,ball:{...m.ball},plan:sportLaunch(game.state,'shoot',0,m.aim)};
 try{game.renderer.canvas.setPointerCapture(e.pointerId);}catch{}
 return true;
}
export function sportsPointerMove(game,p){
 const m=game.state.sports;if(!m)return false;m.pointer=p;m.aim=sportsAim(game,p);return true;
}
export function sportsRelease(game){
 const m=game.state.sports;if(!m)return false;
 const ch=game.charge;game.charge=null;m.charging=false;
 if(ch&&m.owner===m.controlled)sportAction(game.state,'shoot',{aim:ch.aim,power:ch.t/CHARGE_TIME,plan:game.renderer.charge?.plan},game.emit);
 game.renderer.charge=null;return true;
}
export function sportsFrame(game,dt,paused){
 const m=game.state.sports;if(!m)return false;
 if(m.pointer)m.aim=sportsAim(game,m.pointer);
 if(game.charge&&!paused&&m.owner===m.controlled){
  game.charge.t=Math.min(CHARGE_TIME,game.charge.t+dt);game.charge.aim=m.aim||game.charge.aim;
  const plan=sportLaunch(game.state,'shoot',game.charge.t/CHARGE_TIME,game.charge.aim);
  game.renderer.charge={power:game.charge.t/CHARGE_TIME,aim:game.charge.aim,type:m.type,ball:{...m.ball},plan};
 }else{game.renderer.charge=null;if(!game.charge||m.owner!==m.controlled){game.charge=null;m.charging=false;}}
 return true;
}
export const sportsControl=controlSport;
