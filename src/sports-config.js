// Revision 96 · 농구는 장성관 안에서 운동장 파란 코트의 가운데 양면 골대(campus-props court-hoop-mid) 남쪽면으로 옮겼다(사용자 결정).
// 실제 강당에는 농구 골대가 없다. 3대3 하프코트 규칙은 그대로 쓰고, 좌표만 골대(HOOP) 기준으로 옮긴다.
export const SPORT_STARTS={soccer:{scene:'campus',x:641,y:275},basketball:{scene:'campus',x:737.5,y:232.4}};   // 공 = 골대 앞 51칸(강당 때 (55,65) 와 같은 자리 관계)
export const FIELD_BOX={x0:558,x1:727,y0:100,y1:385};
// 림 = 골대 기둥(738.5,174) 남쪽 7.4칸, 높이 12(골대 그림을 키워 강당 때와 같은 높이 · 사용자 결정).
// 코트: 골대 앞 3 ~ 59칸(강당 때와 같은 깊이). 폭은 동쪽 응원석(x 753) 앞 751 까지, 서쪽은 트랙을 지나 717 까지.
export const HOOP={x:738.5,y:181.4,z:12};
export const COURT_BOX={x0:717,x1:751,y0:HOOP.y+3,y1:HOOP.y+59};
export const CHECK_LINE_Y=HOOP.y+38;   // 외곽 체크선 = 2점 선(강당 시절 y 52)
export const GOAL={north:{y:105,x0:615,x1:670},south:{y:380,x0:615,x1:670}};
export const CHARGE_TIME=1.15;
export const SPORT_KEYS={pass:' ',cross:'e',switch:'tab',exit:'escape'};
export const SPORT_LABELS={soccer:'축구',basketball:'농구'};
/* Revision 94: 조작은 홍길동 한 명 — Tab 선수 전환 없음. 동료가 공을 가지면 Space 로 패스를 달라고 한다 */
export const SPORT_CONTROLS={soccer:[['WASD','이동'],['Shift','달리기'],['Space','패스 / 패스 요청 / 빼앗기'],['좌클릭 유지 → 놓기','슛'],['E','크로스'],['Esc','경기 종료']],basketball:[['WASD','이동'],['Shift','달리기'],['Space','패스 / 패스 요청 / 빼앗기'],['좌클릭 유지 → 놓기','슛'],['Esc','경기 종료']]};
export const sportsOn=s=>!!s.sports?.on;
export const controlledPlayer=s=>s.sports?.actors.find(a=>a.id===s.sports.controlled);
