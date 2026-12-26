import {SPORT_LABELS,SPORT_CONTROLS,sportsOn,controlledPlayer} from './sports-config.js';
export function confirmSport(ui,ball){
 const type=ball.ballType||ball.id,label=SPORT_LABELS[type];if(!label)return;
 ui.show(`${ui.header(`${label} 경기를 시작할까요?`)}<p>${type==='soccer'?'골키퍼 포함 9대9 자유 경기':'장성관 3대3 반코트 자유 경기'}입니다. 경기 중에는 학교 시간이 잠시 멈춥니다.</p><div class="row"><button class="primary" data-action="sport-start" data-value="${type}">경기 시작</button><button data-action="close">취소</button></div>`);
 ui.view='sport-confirm';ui.sportPending=type;
}
export function sportsHUD(s){
 let el=document.querySelector('#sports-hud');
 if(!el){el=document.createElement('section');el.id='sports-hud';el.className='sports-hud';el.setAttribute('aria-label','스포츠 경기');document.querySelector('#app').append(el);}
 const on=sportsOn(s);el.hidden=!on;if(!on)return false;
 const m=s.sports,a=controlledPlayer(s),owner=m.actors.find(x=>x.id===m.owner),key=m.type;
 if(el.dataset.sport!==key){el.dataset.sport=key;el.innerHTML=`<header><strong>${SPORT_LABELS[key]} ${key==='soccer'?'9대9':'3대3'}</strong><span class="sports-score" aria-label="경기 점수"></span><button data-action="sport-exit">경기 종료 · Esc</button></header><div class="sports-state"></div><dl>${SPORT_CONTROLS[key].map(([k,t])=>`<div><dt><kbd>${k}</kbd></dt><dd>${t}</dd></div>`).join('')}</dl>`;}
 el.querySelector('.sports-score').textContent=`우리 ${m.score[0]} : ${m.score[1]} 상대`;
 el.querySelector('.sports-state').textContent=`조작 ${a?.name||''} · ${owner?`${owner.team?'상대':'우리'} 팀 ${owner.name} 소유`:'공 경합'}${m.needsClear?' · 외곽 체크 필요':''}${m.notice?' · '+m.notice:''}`;
 document.querySelector('#hud').hidden=true;const banner=document.querySelector('#questbanner');if(banner)banner.hidden=true;return true;
}
