import {attachSportsQA} from './sports-qa.js';
import {completeTour} from './tours.js';
import {equipItem} from './inventory.js';
import {CONFIG} from './config.js';
import {createState} from './state.js';
import {initSimulation,attack} from './simulation.js';
import {makeMonster,provoke,updateCombat} from './combat.js';
import {previewNeutralPose} from './neutral-pose.js';
import {building,moveBody} from './world.js';
import {SaveService,LocalSaveRepository} from './save.js';
import {previewPlayerPose} from './player-sprite.js';
import {TOUR_PLACES} from './tour-data.js';
import {bossDangerAt} from './boss-combat.js';
// Explicit local input/fixture controls; excluded from the release build.
export function attachQA(game){
 const memory=new Map();game.saves=new SaveService(new LocalSaveRepository({getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)}));
 const bar=document.createElement('aside');bar.className='qa-controls';bar.setAttribute('aria-label','개발 검증 도구');
 bar.style.cssText='display:flex;flex-wrap:wrap;gap:3px;max-height:90px;overflow:auto;font-size:11px';
 const button=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;bar.append(b);};
 attachSportsQA(game,button);
 const locate=(scene,x,y)=>{game.ui.close();game.state.scene=scene;Object.assign(game.state.player,{x,y});game.renderer.snap(game.state.player);game.keys.clear();};
 button('검증: 새 월요일',()=>game.start(createState('machine',2)));
 button('검증: 08:40',()=>{game.state.time=520;game.ui.close();game.checkMilestones();});
 button('검증: 본관 정문',()=>{const d=building('main').door;locate('campus',d.x,d.y);});
 button('검증: 기계과 도로 현관',()=>{const b=building('machine');locate('campus',b.x+b.w+13,b.y+b.d+2);});
 button('검증: 기계과 현관 출입',()=>{const d=building('machine').doors.find(d=>d.id==='machine:right-front');locate('campus',d.x,d.y);});
 button('검증: 기계과 기존 현관',()=>{const d=building('machine').door;locate('campus',d.x,d.y);});
 button('검증: 카페 앞 잔디',()=>locate('campus',262,349));
 button('검증: 카페 남쪽',()=>locate('campus',271,398));
 button('검증: 전기과 도로 현관 주변',()=>{const d=building('electric').doors.find(d=>d.id==='electric:left-front');locate('campus',d.x-9,d.y+15);});
 button('검증: 전기과 현관 출입',()=>{const d=building('electric').doors.find(d=>d.id==='electric:left-front');locate('campus',d.x,d.y);});
 button('검증: 전기과 기존 현관',()=>{const d=building('electric').doors.find(d=>d.id==='electric:left');locate('campus',d.x,d.y);});
 const places={택배보관실:['main',12,672],정문계단:['main',36,656],문서실:['main',36,616],학생부:['main',36,560],평가실:['main',36,510],회의실:['main',36,456],여자화장실:['main',12,449],중앙현관:['main',60,396],중앙계단:['main',36,388],행정실:['main',36,338],남자화장실:['main',12,324],인쇄실:['main',12,352],교장실:['main',36,288],교육정보부:['main',36,238],늘푸른2반:['main',36,190],동편현관:['main',60,140],동편계단:['main',88,128],늘푸른1반:['main',36,82],학생화장실:['main',12,76],도서관:['main',34,40],이층계단:['main-2',26,484],일학년교실:['main-2',74,88],본교무실:['main-2',74,294],보건실:['main-2',87,247],삼층계단:['main-2',22,355],이학년교실:['main-3',74,72]};
 for(const [name,p] of Object.entries(places))button('위치: '+name,()=>locate(...p));
 for(const [name,p] of Object.entries({삼층내려가기:['main-3',14,168],동편내려가기:['main-2',86,147],정문퇴장:['main',82,694],중앙우측퇴장:['main',102,396],중앙좌측퇴장:['main',30,398],동편좌측퇴장:['main',30,134],동편우측퇴장:['main',102,138]}))button('위치: '+name,()=>locate(...p));
 for(const p of TOUR_PLACES)button('방문: '+p.name,()=>locate(p.id,55,82));
 for(let day=0;day<5;day++)button('시간: '+['월','화','수','목','금'][day]+' 수업끝',()=>{game.state.day=day;game.state.time=[920,920,980,980,860][day]-.02;delete game.state.flags['afterSchool:'+day];game.ui.close();});
 button('시간: 수 동아리',()=>{game.state.day=2;game.state.time=870;game.ui.close();});
 button('시간: 수 7교시',()=>{game.state.day=2;game.state.time=930;game.ui.close();});
 button('시간: 자동귀가',()=>{game.state.time=1109.99;game.ui.close();});
 button('검증: 금요일 운동장',()=>{game.state.day=4;game.state.time=860;game.state.flags['afterSchool:4']=true;locate('campus',620,260);});
 let playerDirection='front',playerState='idle',playerFrame=0;
 const showPlayerPose=()=>{
  const s=game.state;
  locate('campus',620,260);s.monsters=[];s.projectiles=[];s.effects=[];
  s.player.hp=s.player.maxHp;s.player.invulnerable=0;
  s.player.facing={front:{x:1,y:1},back:{x:-1,y:-1},right:{x:1,y:-1},left:{x:-1,y:1}}[playerDirection];
  s.player.moving=playerState==='walk';
  s.player.attackAnimation=playerState==='attack'?{kind:'light',duration:1,remaining:1-(playerFrame+.5)/8,impact:.26}:null;
  previewPlayerPose(s.player,{dir:playerDirection,state:playerState,index:playerFrame});
  game.running=false;
  neutralStatus=`홍길동 ${playerDirection} ${playerState} ${playerFrame+1}/8 · ${s.equipment||'맨손'}`;
 };
 for(const dir of ['front','back','right','left'])for(const state of ['idle','walk','attack'])
  button(`홍길동: ${dir} ${state}`,()=>{playerDirection=dir;playerState=state;playerFrame=0;showPlayerPose();});
 button('홍길동: 다음 프레임',()=>{playerFrame=(playerFrame+1)%8;showPlayerPose();});
 for(const weapon of [null,'boxingGlove','badmintonRacket','architecture-hero-weapon','architecture-weapon','machine-hero-weapon','machine-weapon','electric-hero-weapon','electric-weapon','civil-hero-weapon','civil-weapon'])
  button(`홍길동 무기: ${weapon||'맨손'}`,()=>{game.state.equipment=weapon;showPlayerPose();});
 button('홍길동: 실제 타격 직후',()=>{
  const s=game.state;locate('campus',620,260);previewPlayerPose(s.player);
  s.monsters=[makeMonster('hurdle',625,265,'campus','qa-player-impact')];
  s.monsters[0].hp=999;s.monsters[0].maxHp=999;s.monsters[0].pause=3600;
  s.player.attackCooldown=0;s.player.attackAnimation=null;
  const before=s.monsters[0].hp;
  attack(s,'light',{x:1,y:1},game.emit);updateCombat(s,s.player.attackAnimation.impact,game.emit);game.running=false;
  neutralStatus=`홍길동 실제 타격 · HP ${before} → ${s.monsters[0]?.hp??0}`;
 });
 button('홍길동: 공격 시작',()=>{
  const s=game.state;showPlayerPose();previewPlayerPose(s.player);s.player.moving=false;s.player.attackCooldown=0;
  s.monsters=[makeMonster('hurdle',s.player.x+s.player.facing.x*5,s.player.y+s.player.facing.y*5)];
  s.monsters[0].hp=999;s.monsters[0].pause=3600;
  attack(s,'light',s.player.facing,game.emit);game.running=false;neutralStatus='공격 입력 · HP 999';
 });
 for(const [label,before] of [['타격 직전',true],['타격 순간',false]])button('홍길동: '+label,()=>{
  const s=game.state,a=s.player.attackAnimation;if(!a)return;
  const target=a.impact-(before?.0001:0),elapsed=a.duration-a.remaining;
  if(target>=elapsed)updateCombat(s,target-elapsed,game.emit);
  neutralStatus=label+' · HP '+(s.monsters[0]?.hp??0)+' · '+(a.duration-a.remaining).toFixed(4)+'s';
 });
 button('홍길동: 공격 1/20 진행',()=>{
  const s=game.state,a=s.player.attackAnimation;if(!a)return;
  updateCombat(s,a.duration/20,game.emit);
  neutralStatus='공격 '+Math.round((1-a.remaining/a.duration)*100)+'% · HP '+(s.monsters[0]?.hp??0);
 });
 for(const phase of ['대기','준비','타격','후딜','복귀'])button('홍길동 체형: '+phase,()=>{
  const s=game.state;showPlayerPose();previewPlayerPose(s.player);s.player.moving=false;s.player.attackCooldown=0;
  if(phase==='대기'){s.player.attackAnimation=null;neutralStatus=`홍길동 체형 ${playerDirection} 대기 · ${s.equipment||'맨손'}`;return;}
  attack(s,'light',s.player.facing,game.emit);
  const a=s.player.attackAnimation;
  const elapsed=phase==='준비'?a.duration*.2:phase==='타격'?a.impact:phase==='후딜'?a.impact+a.duration*.25:a.duration;
  updateCombat(s,elapsed,game.emit);if(phase==='복귀')s.effects=[];game.running=false;
  neutralStatus=`홍길동 체형 ${playerDirection} ${phase} · ${(elapsed/a.duration).toFixed(2)} · ${s.equipment||'맨손'}`;
 });
 button('홍길동: 실전 복귀',()=>{previewPlayerPose(game.state.player);game.state.player.attackAnimation=null;game.running=true;neutralStatus='홍길동 실전 복귀';});
 let neutralStep=0,neutralStatus='',trayReturnStep=0;
 let neutralFixtureIds=['qa-neutral-hurdle','qa-neutral-whistle'];
 const neutralPair=()=>neutralFixtureIds.map(id=>game.state.monsters.find(m=>m.id===id)).filter(Boolean);
 const placeNeutralPair=(kinds=['hurdle','whistle'])=>{
  locate('campus',736,180);const s=game.state;
  s.player.hp=s.player.maxHp;s.player.invulnerable=2;
  neutralFixtureIds=kinds.map(kind=>`qa-neutral-${kind}`);
  s.monsters=kinds.map((kind,i)=>makeMonster(kind,736,150+i*60,'campus',neutralFixtureIds[i]));s.projectiles=[];s.effects=[];
  neutralStep=0;trayReturnStep=0;for(const m of s.monsters){m.pause=3600;previewNeutralPose(m,'front','idle');}
 };
 button('검증: 기존 중립 2종',()=>placeNeutralPair());
 button('검증: 식판·샌드백 2종',()=>placeNeutralPair(['sandbag','tray']));
 button('검증: 중립 32포즈',()=>{
  if(neutralPair().length!==2)placeNeutralPair();
  const directions=['front','back','right','left'],states=['idle','move','attack','hit'];
  const direction=directions[Math.floor(neutralStep/states.length)%directions.length],state=states[neutralStep%states.length];
  for(const m of neutralPair())previewNeutralPose(m,direction,state);
  neutralStatus=`중립 포즈 ${neutralStep+1}/16 · ${direction} · ${state}`;neutralStep=(neutralStep+1)%16;
 });
 button('검증: 식판 회수 6단계',()=>{
  if(neutralPair().length!==2||!neutralPair().some(m=>m.kind==='tray'))placeNeutralPair(['sandbag','tray']);
  const ages=[0,.16,.56,.86,1.16,1.32],age=ages[trayReturnStep];
  for(const m of neutralPair())previewNeutralPose(m,'front',m.kind==='tray'?'attack':'idle',age);
  neutralStatus=`식판 회수 ${trayReturnStep+1}/6 · 공격 뒤 ${age.toFixed(2)}초`;
  trayReturnStep=(trayReturnStep+1)%ages.length;
 });
 button('검증: 중립 실전',()=>{
  if(neutralPair().length!==2)return;
  for(const m of neutralPair()){previewNeutralPose(m);provoke(m);}
  Object.assign(game.state.player,{x:736,y:180,hp:game.state.player.maxHp,invulnerable:30});game.renderer.snap(game.state.player);
 });
 button('검증: 중립 일시정지',()=>{game.running=!game.running;neutralStatus=game.running?'중립 모션 재개':'중립 모션 정지';});
 button('검증: 중립 피격 정지',()=>{
  if(!game.running){game.running=true;neutralStatus='중립 피격 정지 해제';return;}
  if(neutralPair().length!==2)placeNeutralPair();const target=neutralPair()[0],s=game.state;
  for(const m of neutralPair())previewNeutralPose(m);Object.assign(s.player,{x:target.x-7,y:target.y});
  s.player.attackCooldown=0;attack(s,'light',{x:1,y:0},game.emit);game.running=false;neutralStatus='실제 타격 직후 hitstop 정지';
 });
 button('검증: 중립 벽막힘',()=>{
  locate('campus',610,440);const s=game.state,m=makeMonster('hurdle',586,440);
  s.monsters=[m];s.projectiles=[];s.effects=[];provoke(m);m.face={x:1,y:0};neutralStatus='장성관 서쪽 벽 · 실제 이동 막힘';
 });
 let architectureStep=0;
 const architectureIds=['qa-architecture-golem','qa-architecture-brush'];
 const architecturePair=()=>architectureIds.map(id=>game.state.monsters.find(m=>m.id===id)).filter(Boolean);
 const placeArchitecturePair=()=>{
  locate('campus',620,260);const s=game.state;
  s.player.hp=s.player.maxHp;s.player.invulnerable=30;
  s.monsters=[makeMonster('golem',600,230,'campus',architectureIds[0]),makeMonster('brush',655,250,'campus',architectureIds[1])];
  s.projectiles=[];s.effects=[];architectureStep=0;
  for(const m of s.monsters){m.pause=3600;previewNeutralPose(m,'front','idle');}
  neutralStatus='건디 초기 배치 · 골렘은 낮은 벽체';
 };
 button('검증: 건디 2종 초기',placeArchitecturePair);
 button('검증: 건디 골렘 접근',()=>{if(architecturePair().length!==2)placeArchitecturePair();locate('campus',600,248);neutralStatus='건디 골렘 접근 · 기상 모션';});
 button('검증: 건디 32포즈',()=>{
  if(architecturePair().length!==2)placeArchitecturePair();
  locate('campus',600,248);
  const directions=['front','back','right','left'],states=['idle','move','attack','hit'];
  const direction=directions[Math.floor(architectureStep/states.length)%directions.length],state=states[architectureStep%states.length];
  for(const m of architecturePair())previewNeutralPose(m,direction,state);
  neutralStatus=`건디 포즈 ${architectureStep+1}/16 · ${direction} · ${state}`;
  architectureStep=(architectureStep+1)%16;
 });
 button('검증: 건디 실전',()=>{
  if(architecturePair().length!==2)placeArchitecturePair();
  for(const m of architecturePair()){previewNeutralPose(m);provoke(m);}
  Object.assign(game.state.player,{x:600,y:248,hp:game.state.player.maxHp,invulnerable:30});game.renderer.snap(game.state.player);
  neutralStatus='건디 실전 · 기존 공격 판정';
 });
 let surveyStep=0;
 const surveyMonster=()=>game.state.monsters.find(m=>m.id==='qa-civil-sentinel');
 const placeSurveySentinel=()=>{
  locate('campus',620,260);const s=game.state;
  Object.assign(s.player,{hp:s.player.maxHp,invulnerable:0});
  const m=makeMonster('mud',600,230,'campus','qa-civil-sentinel');
  s.monsters=[m];s.projectiles=[];s.effects=[];m.pause=3600;
  previewNeutralPose(m,'front','idle');surveyStep=0;
  neutralStatus='토목 측점 파수기 · 기본 포즈';
 };
 button('검증: 토목 측점 파수기',placeSurveySentinel);
 button('검증: 토목 측점 16포즈',()=>{
  if(!surveyMonster())placeSurveySentinel();
  const directions=['front','back','right','left'],states=['idle','move','attack','hit'];
  const direction=directions[Math.floor(surveyStep/states.length)%directions.length],state=states[surveyStep%states.length];
  previewNeutralPose(surveyMonster(),direction,state);
  neutralStatus=`토목 측점 ${surveyStep+1}/16 · ${direction} · ${state}`;
  surveyStep=(surveyStep+1)%16;
 });
 button('검증: 토목 측점 실전',()=>{
  if(!surveyMonster())placeSurveySentinel();
  const m=surveyMonster();previewNeutralPose(m);provoke(m);
  Object.assign(game.state.player,{x:600,y:240,hp:game.state.player.maxHp,invulnerable:0});
  game.renderer.snap(game.state.player);neutralStatus='토목 측점 · 기존 근접 판정';
 });
 let droneStep=0;
 const droneMonster=()=>game.state.monsters.find(m=>m.id==='qa-civil-drone');
 const placeCivilPair=()=>{
  locate('campus',330,325);const s=game.state;
  Object.assign(s.player,{hp:s.player.maxHp,invulnerable:30});
  const drone=makeMonster('drone',342,300,'campus','qa-civil-drone');
  const sentinel=makeMonster('mud',360,332,'campus','qa-civil-sentinel-name');
  drone.name='측량 드론';sentinel.name='진흙 덩이';
  s.monsters=[drone,sentinel];s.projectiles=[];s.effects=[];
  for(const m of s.monsters){m.pause=3600;previewNeutralPose(m,'front','idle');}
  droneStep=0;neutralStatus='토목 실제 필드 · 이전 저장본 이름 확인';
 };
 button('검증: 토목 드론·측점 이름표',placeCivilPair);
 button('검증: 토목 드론 16포즈',()=>{
  if(!droneMonster())placeCivilPair();
  const directions=['front','back','right','left'],states=['idle','move','attack','hit'];
  const direction=directions[Math.floor(droneStep/states.length)%directions.length],state=states[droneStep%states.length];
  previewNeutralPose(droneMonster(),direction,state);
  neutralStatus=`토목 드론 ${droneStep+1}/16 · ${direction} · ${state}`;
  droneStep=(droneStep+1)%16;
 });
 button('검증: 토목 드론 실전',()=>{
  if(!droneMonster())placeCivilPair();
  const drone=droneMonster();previewNeutralPose(drone);provoke(drone);drone.pause=0;
  Object.assign(game.state.player,{x:330,y:325,hp:game.state.player.maxHp,invulnerable:30});
  game.renderer.snap(game.state.player);neutralStatus='토목 드론 실전 · 실제 투사체와 공격 주기';
 });
 let electricStep=0;
 const electricPair=()=>['qa-electric-firefly','qa-electric-elevator'].map(id=>game.state.monsters.find(m=>m.id===id)).filter(Boolean);
 const placeElectricPair=()=>{
  locate('campus',355,343);const s=game.state;
  Object.assign(s.player,{hp:s.player.maxHp,invulnerable:30});
  const firefly=makeMonster('firefly',335,320,'campus','qa-electric-firefly');
  const elevator=makeMonster('android',342,368,'campus','qa-electric-elevator');
  firefly.name='회로 반딧불';elevator.name='광선 휴머노이드';
  s.monsters=[firefly,elevator];s.projectiles=[];s.effects=[];
  for(const m of s.monsters){m.pause=3600;m.fade=0;previewNeutralPose(m,'front','idle');}
  electricStep=0;neutralStatus='전기전자과 실제 필드 · 두 몬스터와 저장본 이름';
 };
 button('검증: 전기 2종 배치',placeElectricPair);
 button('검증: 전기 32포즈',()=>{
  if(electricPair().length!==2)placeElectricPair();
  const directions=['front','back','right','left'],states=['idle','move','attack','hit'];
  const direction=directions[Math.floor(electricStep/states.length)%directions.length],state=states[electricStep%states.length];
  for(const m of electricPair())previewNeutralPose(m,direction,state);
  neutralStatus=`전기 포즈 ${electricStep+1}/16 · ${direction} · ${state}`;
  electricStep=(electricStep+1)%16;
 });
 button('검증: 전기 2종 실전',()=>{
  if(electricPair().length!==2)placeElectricPair();
  for(const m of electricPair()){previewNeutralPose(m);m.pause=0;provoke(m);}
  Object.assign(game.state.player,{x:355,y:343,hp:game.state.player.maxHp,invulnerable:30});
  game.renderer.snap(game.state.player);neutralStatus='전기 2종 실전 · 기존 공격과 판정';
 });
 let machineStep=0;
 const machinePair=()=>['qa-machine-cart','qa-machine-turret'].map(id=>game.state.monsters.find(m=>m.id===id)).filter(Boolean);
 const placeMachinePair=()=>{
  locate('campus',255,558);const s=game.state;
  Object.assign(s.player,{hp:s.player.maxHp,invulnerable:30});
  const cart=makeMonster('servo',241,552,'campus','qa-machine-cart');
  const turret=makeMonster('cogger',280,552,'campus','qa-machine-turret');
  cart.name='공정 로봇';turret.name='톱니 사출기';
  s.monsters=[cart,turret];s.projectiles=[];s.effects=[];
  for(const m of s.monsters){m.pause=3600;m.fade=0;previewNeutralPose(m,'front','idle');}
  machineStep=0;neutralStatus='자동화기계과 실제 필드 · 두 몬스터와 저장본 이름';
 };
 button('검증: 자기 2종 배치',placeMachinePair);
 button('검증: 자기 32포즈',()=>{
  if(machinePair().length!==2)placeMachinePair();
  const directions=['front','back','right','left'],states=['idle','move','attack','hit'];
  const direction=directions[Math.floor(machineStep/states.length)%directions.length],state=states[machineStep%states.length];
  for(const m of machinePair())previewNeutralPose(m,direction,state);
  neutralStatus=`자기 포즈 ${machineStep+1}/16 · ${direction} · ${state}`;
  machineStep=(machineStep+1)%16;
 });
 button('검증: 자기 2종 실전',()=>{
  if(machinePair().length!==2)placeMachinePair();
  for(const m of machinePair()){previewNeutralPose(m);m.pause=0;provoke(m);}
  Object.assign(game.state.player,{x:255,y:558,hp:game.state.player.maxHp,invulnerable:30});
  game.renderer.snap(game.state.player);neutralStatus='자기 2종 실전 · 기존 공격과 판정';
 });
 button('검증: 저장 후 불러오기',()=>{game.save();game.start(game.saves.load(2));});
 button('검증: F 상호작용',()=>{window.dispatchEvent(new KeyboardEvent('keydown',{key:'f'}));window.dispatchEvent(new KeyboardEvent('keyup',{key:'f'}));});
 button('검증: R 최고기술',()=>{game.ui.close();attack(game.state,'r',game.state.player.facing,game.emit);});
 for(const d of ['architecture','machine','electric','civil'])button('외형: '+d,()=>{const s=createState(d,2);s.quests.homeroom=true;for(const p of TOUR_PLACES)completeTour(s,p.id);for(let i=0;i<s.inventory.length;i++)equipItem(s,i);game.start(s);locate('campus',640,275);});
 for(const [label,keys] of [['북서',['w','a']],['남동',['s','d']],['북동',['w','d']],['남서',['s','a']]])button('달리기 2초: '+label,()=>{for(const k of [...keys,'shift'])game.keys.add(k);setTimeout(()=>game.keys.clear(),2000);});
 let auto=null,elapsed=0,nextAttack=0;
 const output=document.createElement('output');output.style.cssText='width:100%;font-size:11px';
 button('검증: 전투 입력 자동화',()=>{if(auto){clearInterval(auto);auto=null;return;}elapsed=0;nextAttack=0;game.ui.close();auto=setInterval(()=>{
  const s=game.state,boss=s.monsters.find(m=>m.kind==='boss');
  if(s.story.ended||s.player.hp<=0){clearInterval(auto);auto=null;return;}
  if(!boss||game.ui.dialog.open)return;elapsed+=.05;
  // Revision 75: 보스의 위험 구역(전조 포함)이 발밑을 덮으면 가장 가까운 안전한 자리로, 아니면 보스 곁으로.
  const p=s.player,danger=bossDangerAt(boss,p.x,p.y,2.2);let tx=p.x,ty=p.y;
  if(danger){search:for(let r=3;r<=44;r+=3)for(let k=0;k<24;k++){const a=k/24*Math.PI*2,x=p.x+Math.cos(a)*r,y=p.y+Math.sin(a)*r;if(!bossDangerAt(boss,x,y,2.6)&&Math.hypot(x-boss.x,y-boss.y)>9){tx=x;ty=y;break search;}}}
  else{const d=Math.hypot(p.x-boss.x,p.y-boss.y)||1,x=boss.x+(p.x-boss.x)/d*9,y=boss.y+(p.y-boss.y)/d*9;if(!bossDangerAt(boss,x,y,2.6)){tx=x;ty=y;}}
  const dx=tx-p.x,dy=ty-p.y,l=Math.hypot(dx,dy);if(l>0){const st=Math.min(l,CONFIG.runSpeed*.05);moveBody(p,dx/l*st,dy/l*st,s.scene);}
  if(s.player.hp<=75)attack(s,'e',{x:1,y:0});
  if(boss.phase==='recover'&&!s.player.rCooldown)attack(s,'r',{x:1,y:0});
  if(boss.phase==='recover'&&!s.player.qCooldown)attack(s,'q',{x:boss.x-s.player.x,y:boss.y-s.player.y});
  if(!danger&&elapsed>=nextAttack){attack(s,'light',{x:boss.x-s.player.x,y:boss.y-s.player.y});nextAttack=elapsed+.55;}
 },50);});
 bar.append(output);setInterval(()=>{const s=game.state,b=s.monsters.find(m=>m.kind==='boss');output.textContent=`${neutralStatus?neutralStatus+' · ':''}검증 상태: ${s.scene} (${s.player.x.toFixed(1)},${s.player.y.toFixed(1)}) · 보스 ${b?Math.ceil(b.hp)+'/'+b.maxHp+' '+b.phase:'없음'} · 전투입력 ${elapsed.toFixed(1)}초 · 종료 ${s.story.ended}`;},250);
 const toggle=()=>{bar.style.display=bar.style.display==='none'?'flex':'none';};button('검증 도구 숨기기 V',toggle);window.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='v')toggle();});
 document.body.append(bar);game.start(createState('machine',2));
}
