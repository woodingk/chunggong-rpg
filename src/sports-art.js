import {sampleLaunch} from './sports-ball.js';
import {COURT_BOX,CHECK_LINE_Y} from './sports-config.js';
export function drawSportsBall(d,b,project){
 const c=d.c,p=project(b.x,b.y,(b.z||0)+.7),basket=b.type==='basketball',r=basket?5:4.5;
 d.ellipse(b.x,b.y,1.1+Math.min(1,(b.z||0)/16),.8,'#263c363a');
 c.save();c.translate(p.x,p.y);if(basket&&b.contact)c.scale(1.08,.9);
 c.fillStyle=basket?'#ce8849':'#fffdf5';c.strokeStyle='#263c36';c.lineWidth=1.1;
 c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();c.stroke();
 c.rotate((b.x+b.y)*.5);c.beginPath();
 if(basket){c.moveTo(-r,0);c.lineTo(r,0);c.moveTo(0,-r);c.bezierCurveTo(r*.6,-r*.3,r*.6,r*.3,0,r);c.moveTo(0,-r);c.bezierCurveTo(-r*.6,-r*.3,-r*.6,r*.3,0,r);c.stroke();}
 else{c.fillStyle='#263c36';c.moveTo(0,-2);for(let i=1;i<=5;i++)c.lineTo(Math.sin(i*Math.PI*2/5)*2,-Math.cos(i*Math.PI*2/5)*2);c.fill();c.beginPath();for(let i=0;i<5;i++){const a=i*Math.PI*2/5;c.moveTo(Math.sin(a)*2,-Math.cos(a)*2);c.lineTo(Math.sin(a)*r,-Math.cos(a)*r);}c.stroke();}
 c.restore();
}
export function drawSportPlayer(d,a,m,t){
 const color=a.team?'#ac514c':'#315f50';
 d.ellipse(a.x,a.y,3,1.7,color+'33',.04,color);d.person(a,t);
 if(a.id===m.owner)d.ellipse(a.x,a.y,3.6,2,null,.08,'#dca85c');
 d.label(a.x,a.y,a.keeper?'GK':a.name,color,11);
}
export function drawSportsCourt(d,m){
 if(m.type!=='basketball')return;
 d.line([{x:COURT_BOX.x0,y:CHECK_LINE_Y},{x:COURT_BOX.x1,y:CHECK_LINE_Y}],'#dca85c88',1.5);   // Revision 96: 운동장 코트 기준
 d.label(COURT_BOX.x1-4,CHECK_LINE_Y+3,'체크선','#8a5f24',.2);
}
export function drawSportsTrajectory(renderer,ch,player){
 if(!ch?.plan)return;
 const c=renderer.ctx,plan=ch.plan,project=(x,y,z)=>renderer.project(x,y,z);
 const duration=plan.type==='basketball'?plan.targetTime:Math.min(plan.totalTime,plan.groundTime+2.5);
 c.save();c.strokeStyle='#fff6ceaa';c.lineWidth=2;c.setLineDash([5,5]);c.beginPath();
 for(let i=0;i<=45;i++){const q=sampleLaunch(plan,duration*i/45),p=project(q.x,q.y,q.z+.7);if(i===0)c.moveTo(p.x,p.y);else c.lineTo(p.x,p.y);}c.stroke();c.setLineDash([]);
 const end=sampleLaunch(plan,duration),land=project(end.x,end.y,end.z+.7),target=project(ch.aim.target.x,ch.aim.target.y,ch.aim.targetZ||0);
 c.strokeStyle='#dca85c';c.beginPath();c.ellipse(land.x,land.y,8,4,0,0,Math.PI*2);c.stroke();
 c.strokeStyle='#fffdf5';c.beginPath();c.moveTo(target.x-6,target.y);c.lineTo(target.x+6,target.y);c.moveTo(target.x,target.y-6);c.lineTo(target.x,target.y+6);c.stroke();
 const head=project(player.x,player.y,17);c.fillStyle='#263c36';c.beginPath();c.roundRect(head.x-28,head.y-9,56,8,4);c.fill();c.fillStyle='#dca85c';c.fillRect(head.x-26,head.y-7,52*Math.min(1,ch.power),4);c.restore();
}
