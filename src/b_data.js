'use strict';
/* =========================================================
   풋볼 에이전트 데스크 — 공통 유틸 · 명단 빌더
   구단 데이터는 data.js (LEAGUE_DEF, CONTINENTALS)
   ========================================================= */
var SAVE_KEY='pitch_agent_v1';
var APP_V=5;

/* ---------------- utils ---------------- */
function $(id){return document.getElementById(id);}
function esc(s){s=(s===null||s===undefined)?'':String(s);
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
function rnd(a,b){return a+Math.random()*(b-a);}
function ri(a,b){return Math.floor(a+Math.random()*(b-a+1));}
function pick(a){return a[Math.floor(Math.random()*a.length)];}
function chance(p){return Math.random()<p;}
function clamp(v,a,b){return v<a?a:(v>b?b:v);}
function shuffle(a){var i,j,t;for(i=a.length-1;i>0;i--){j=Math.floor(Math.random()*(i+1));t=a[i];a[i]=a[j];a[j]=t;}return a;}
function sumA(a){var s=0,i;for(i=0;i<a.length;i++)s+=a[i];return s;}
function has(o,k){return Object.prototype.hasOwnProperty.call(o,k);}
function round1(v){return Math.round(v*10)/10;}

/* 에이전시 대표자 이름(플레이어가 설립 화면에서 입력) */
function ownerName(){ return (typeof G!=='undefined'&&G&&G.agency&&G.agency.owner)?G.agency.owner:''; }
function repName(){ var o=ownerName(); return o?o+' 대표':'대표'; }
/* 대륙 대항전 이름인지 — 대회 표시명이 CONTINENTALS에 들어 있으면 참 */
function isContinentalComp(n){
  var s=String(n||''), i;
  if(!s||typeof CONTINENTALS==='undefined') return false;
  for(i=0;i<CONTINENTALS.length;i++){ if(s.indexOf(CONTINENTALS[i].name)>=0) return true; }
  return false;
}
function isTopContinental(n){ return /챔피언스|엘리트|클럽 ?컵|월드컵/.test(String(n||'')); }

function won(n){
  n=Math.round(n||0);
  var neg=n<0; n=Math.abs(n);
  var eok=Math.floor(n/100000000), man=Math.round((n%100000000)/10000);
  if(man>=10000){ eok++; man=0; }
  if(eok>0){ man=Math.round(man/100)*100; if(man>=10000){ eok++; man=0; } }
  var s;
  if(eok>0&&man>0) s=eok+'억 '+man.toLocaleString('ko-KR')+'만 원';
  else if(eok>0) s=eok+'억 원';
  else if(n>=10000) s=man.toLocaleString('ko-KR')+'만 원';
  else s=n.toLocaleString('ko-KR')+'원';
  return (neg?'-':'')+s;
}
function wonS(n){
  n=Math.round(n||0);
  if(n>=100000000) return (Math.round(n/10000000)/10)+'억';
  if(n>=10000) return Math.round(n/10000).toLocaleString('ko-KR')+'만';
  return n.toLocaleString('ko-KR');
}
/* 한국어 조사 */
function particle(word,kind){
  var s=String(word||''), c=s.length?s.charCodeAt(s.length-1):0;
  var map={iga:['이','가'],eun:['은','는'],eul:['을','를'],gwa:['과','와']};
  if(c>=0xAC00&&c<=0xD7A3){
    var jong=(c-0xAC00)%28;
    return jong>0?map[kind][0]:map[kind][1];
  }
  return kind==='iga'?'이(가)':kind==='eun'?'은(는)':kind==='eul'?'을(를)':'과(와)';
}

/* ---------------- dates ---------------- */
function dp(s){var p=s.split('-');return new Date(Date.UTC(+p[0],+p[1]-1,+p[2]));}
function iso(d){return d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0');}
function addDays(s,n){var d=dp(s);d.setUTCDate(d.getUTCDate()+n);return iso(d);}
function diffDays(a,b){return Math.round((dp(b)-dp(a))/86400000);}
function dowIdx(s){return dp(s).getUTCDay();}
function dowK(s){return ['일','월','화','수','목','금','토'][dowIdx(s)];}
function dDot(s){return s.replace(/-/g,'.');}
function dKo(s){return (+s.slice(0,4))+'년 '+(+s.slice(5,7))+'월 '+(+s.slice(8,10))+'일';}
function nextSat(s){var d=dp(s);while(d.getUTCDay()!==6)d.setUTCDate(d.getUTCDate()+1);return iso(d);}
function addYears(s,n){var p=s.split('-');return (+p[0]+n)+'-'+p[1]+'-'+p[2];}
/* 연봉(원/년) → 주급(원/주), 1만 원 단위 반올림 */
function weekOf(n){ return Math.round((n||0)/52/10000)*10000; }
function wonW(n){ return won(weekOf(n)); }
function wonWS(n){ return wonS(weekOf(n)); }

/* ---------------- 로스터 오버라이드 (로스터 에디터) --------------
   data.js의 가명 로스터를 플레이어가 바꿀 수 있다.
   localStorage 'pa_custom_roster_v1' 에 스키마 {올림}을 저장한다. */
var ROSTER_KEY='pa_custom_roster_v1';
var ROSTER_SCHEMA='football-agent-roster';
var ROSTER_V=1;
function readRosterStore(){
  try{
    if(typeof localStorage==='undefined') return null;
    var raw=localStorage.getItem(ROSTER_KEY);
    if(!raw) return null;
    var o=JSON.parse(raw);
    if(!o||typeof o!=='object') return null;
    return o;
  }catch(e){ return null; }
}
function applyRosterOverrides(o){
  if(!o||typeof o!=='object') return;
  var i,j,k,def,arr,obj;
  if(o.leagues){
    for(k in o.leagues){ if(!has(o.leagues,k)) continue;
      for(i=0;i<LEAGUE_DEF.length;i++){ if(LEAGUE_DEF[i].id===k){ def=LEAGUE_DEF[i]; break; } }
      if(!def) continue;
      obj=o.leagues[k]||{};
      if(obj.name) def.name=String(obj.name);
      if(obj.short) def.short=String(obj.short);
    }
  }
  if(o.clubs){
    for(k in o.clubs){ if(!has(o.clubs,k)) continue;
      for(i=0;i<LEAGUE_DEF.length;i++){ if(LEAGUE_DEF[i].id===k){ def=LEAGUE_DEF[i]; break; } }
      if(!def) continue;
      arr=o.clubs[k];
      if(!arr||!arr.length) continue;
      for(j=0;j<def.clubs.length&&j<arr.length;j++){ if(arr[j]) def.clubs[j][0]=String(arr[j]); }
    }
  }
  if(o.continentals&&typeof CONTINENTALS!=='undefined'){
    for(i=0;i<CONTINENTALS.length;i++){ obj=o.continentals[CONTINENTALS[i].id]; if(!obj) continue;
      if(obj.name) CONTINENTALS[i].name=String(obj.name);
      if(obj.short) CONTINENTALS[i].short=String(obj.short);
    }
  }
  if(o.nationalCups&&typeof NATIONAL_CUPS!=='undefined'){
    for(i=0;i<NATIONAL_CUPS.length;i++){ var nm=o.nationalCups[NATIONAL_CUPS[i].id];
      if(nm) NATIONAL_CUPS[i].name=String(nm);
    }
  }
  if(o.playoffs&&typeof PO_DEFS!=='undefined'){
    for(i=0;i<PO_DEFS.length;i++){ var pn=o.playoffs[PO_DEFS[i].id];
      if(pn) PO_DEFS[i].name=String(pn);
    }
  }
}
/* 현재 월드의 이름을 그대로 JSON으로 뽑는다(에디터 내보내기·저장 형식) */
function rosterSnapshot(){
  var out={schema:ROSTER_SCHEMA,version:ROSTER_V,leagues:{},clubs:{},continentals:{},nationalCups:{},playoffs:{}};
  var i,j,d;
  for(i=0;i<LEAGUE_DEF.length;i++){
    d=LEAGUE_DEF[i];
    out.leagues[d.id]={name:d.name,short:d.short};
    out.clubs[d.id]=[];
    for(j=0;j<d.clubs.length;j++) out.clubs[d.id].push(d.clubs[j][0]);
  }
  if(typeof CONTINENTALS!=='undefined') for(i=0;i<CONTINENTALS.length;i++) out.continentals[CONTINENTALS[i].id]={name:CONTINENTALS[i].name,short:CONTINENTALS[i].short};
  if(typeof NATIONAL_CUPS!=='undefined') for(i=0;i<NATIONAL_CUPS.length;i++) out.nationalCups[NATIONAL_CUPS[i].id]=NATIONAL_CUPS[i].name;
  if(typeof PO_DEFS!=='undefined') for(i=0;i<PO_DEFS.length;i++) out.playoffs[PO_DEFS[i].id]=PO_DEFS[i].name;
  return out;
}
/* 리그·구단 객체의 이름을 지금 값으로 다시 맞춘다(수정 직후 반영) */
function syncRosterNames(){
  var i,j,d,lg,cid,club;
  CLUB_BY_NAME={};
  for(i=0;i<LEAGUE_DEF.length;i++){
    d=LEAGUE_DEF[i]; lg=LEAGUES[d.id];
    if(lg){ lg.name=d.name; lg.short=d.short; }
    for(j=0;j<d.clubs.length;j++){
      cid=d.id+'_'+j; club=CLUBS[cid];
      if(!club) continue;
      club.name=d.clubs[j][0]; club.leagueName=d.name;
      if(!CLUB_BY_NAME[club.name]) CLUB_BY_NAME[club.name]=cid;
    }
  }
}
var ROSTER_BASE=rosterSnapshot();   /* data.js 기본 가명 로스터 (초기화용) */
applyRosterOverrides(readRosterStore());

/* ---------------- league / club build ---------------- */
var CLUBS={}, CLUB_LIST=[], LEAGUES={}, LEAGUE_ORDER=[], CLUB_BY_NAME={};
(function(){
  var i,j,d,lg,c,id,club;
  for(i=0;i<LEAGUE_DEF.length;i++){
    d=LEAGUE_DEF[i];
    lg={id:d.id,name:d.name,short:d.short,conf:d.conf,tier:d.tier,up:d.up,down:d.down,upTo:d.upTo||[],downTo:d.downTo||[],
      size:d.clubs.length,ids:[]};
    for(j=0;j<d.clubs.length;j++){
      c=d.clubs[j]; id=d.id+'_'+j;
      club={id:id,name:c[0],str:c[1],league:d.id,leagueName:d.name,conf:d.conf,tier:d.tier,ext:false};
      CLUBS[id]=club; CLUB_LIST.push(club); lg.ids.push(id);
      if(!CLUB_BY_NAME[c[0]]) CLUB_BY_NAME[c[0]]=id;
    }
    LEAGUES[d.id]=lg; LEAGUE_ORDER.push(d.id);
  }
})();
function clubIdByName(n){return CLUB_BY_NAME[n]||null;}
function clubOf(id){return CLUBS[id]||null;}
function isPro(id){var c=CLUBS[id];return !!c&&c.tier<=4;}
var CONF_LABEL={KOR:'한국',JPN:'일본',EUR:'유럽',ASI:'아시아·오세아니아',AME:'북미',SAM:'남미',ARB:'중동',AFR:'아프리카'};
var CONF_ORDER=['KOR','JPN','EUR','ASI','ARB','AME','SAM','AFR'];

/* ---------------- 스카우트 망(권역) ---------------- */
var REGIONS=[
  {id:'kr',  name:'한국',              flag:'🇰🇷', cost:0,         trip:0,       salary:0,       desc:'한국 1~4부 · 대학 · 고교 · 국내 FA'},
  {id:'jp',  name:'일본',              flag:'🇯🇵', cost:25000000,  trip:1500000, salary:3000000, desc:'일본 1~5부 · 일본 대학·고교'},
  {id:'asia',name:'동남아·중국·아시아', flag:'🌏', cost:45000000,  trip:2500000, salary:3500000, desc:'중국·태국·베트남·말레이시아·인도네시아·싱가포르·홍콩·몽골·미얀마·괌'},
  {id:'meo', name:'중동·오세아니아',     flag:'🕌', cost:70000000,  trip:3500000, salary:4000000, desc:'사우디·UAE·카타르·호주·뉴질랜드'},
  {id:'ame', name:'북미',              flag:'🇺🇸', cost:100000000, trip:4500000, salary:4500000, desc:'미국 1부 · 캐나다 · 멕시코 · 자메이카'},
  {id:'sam', name:'남미',              flag:'🌎', cost:120000000, trip:6200000, salary:6000000, desc:'브라질 세리에 A·B · 아르헨티나 1·2부 · 우루과이 · 칠레'},
  {id:'eur', name:'유럽',              flag:'🇪🇺', cost:150000000, trip:6000000, salary:6000000, desc:'잉글랜드·스페인·이탈리아·독일·프랑스·포르투갈 등 유럽 전역'},
  {id:'afr', name:'아프리카',           flag:'🌍', cost:80000000,  trip:4500000, salary:4200000, desc:'남아공 PSL · 이집트 · 말라위 슈퍼리그'}
];
var MEO_LEAGUES=['ksa1','ksa2','uae1','qat1','aus1','nzl1'];
function regionDef(id){
  for(var i=0;i<REGIONS.length;i++) if(REGIONS[i].id===id) return REGIONS[i];
  return null;
}
function regionName(id){ var r=regionDef(id); return r?r.name:'해외'; }
function regionOfLeague(lg){
  if(!lg) return null;
  var L=LEAGUES[lg]; if(!L) return null;
  if(L.conf==='KOR') return 'kr';
  if(L.conf==='JPN') return 'jp';
  if(MEO_LEAGUES.indexOf(lg)>=0) return 'meo';
  if(L.conf==='ASI') return 'asia';
  if(L.conf==='AME') return 'ame';
  if(L.conf==='SAM') return 'sam';
  if(L.conf==='EUR') return 'eur';
  if(L.conf==='AFR') return 'afr';
  if(L.conf==='ARB') return 'meo';
  return null;
}
function regionConf(id){
  if(id==='kr') return 'KOR';
  if(id==='jp') return 'JPN';
  if(id==='asia'||id==='meo') return 'ASI';
  if(id==='ame') return 'AME';
  if(id==='sam') return 'SAM';
  if(id==='afr') return 'AFR';
  return 'EUR';
}

/* ---------------- names / nations ---------------- */
var KR_SUR=['김','이','박','최','정','강','조','윤','장','임','한','오','서','신','권','황','안','송','유','홍','전','고','문','양','손','배','백','허','남','심','노','하','곽','성','차','주','우','구','민'];
var KR_GIVEN=['민준','도윤','준호','현우','지훈','성민','태영','우진','건우','재현','동현','승엽','찬호','민수','영호','석현','규민','하람','정우','시우','윤성','상혁','재원','도현','지성','현준','예성','강민','종현','태현','재민','승우','민혁','성훈','진우','우성','병준','기태','혁진','대성','주안','선우','이안','태오','지환','은찬','율','건','민재','정훈'];
var JP_SUR=['사토','스즈키','타카하시','다나카','이토','와타나베','야마다','나카무라','고바야시','가토','요시다','야마모토','마쓰모토','이노우에','기무라','하야시','시미즈','사이토','모리','아베','이시카와','오가와','후지타','오카다','마에다','기쿠치','나카타','요시카와','우에다'];
var JP_GIVEN=['린타','유토','소타','하루토','카이토','렌','아오이','류세이','코타','유키','다이키','쇼타','히로토','준페이','케이타','타쿠미','나오키','아사히','토모야','유다이','신야','마사토','료타','코헤이','하루키','미즈키','아유무'];
var CN_SUR=['왕','리','장','류','천','양','자오','황','저우','우','쉬','쑨','후','주','가오','린'];
var CN_GIVEN=['웨이','레이','하오','쥔','타오','펑','밍','양','보','카이','즈하오','이페이'];

var NATIONS=[
 {id:'KR',name:'대한민국',kind:'kr',w:12},
 {id:'JP',name:'일본',kind:'jp',w:10},
 {id:'EN',name:'잉글랜드',kind:'list',w:8,names:['해리 콜먼','올리 브라운','루이스 체임버스','조지 애덤스','타이런 웹','시드니 홀','잭 하퍼','벤 월시']},
 {id:'ES',name:'스페인',kind:'list',w:7,names:['파블로 루이스','아드리안 마르틴','이반 세라노','마르코 가르시아','다니 오르테가','후안 로하스']},
 {id:'DE',name:'독일',kind:'list',w:6,names:['요나스 키르히','리온 바우어','니코 하르트만','팀 슈미트','루카스 베버']},
 {id:'FR',name:'프랑스',kind:'list',w:6,names:['위고 르페브르','마티스 돌라','나빌 벤사이드','테오 마르샹','앙투안 지라르']},
 {id:'IT',name:'이탈리아',kind:'list',w:6,names:['마테오 로시','루카 비안키','안드레아 콘티','다비데 모레티']},
 {id:'NL',name:'네덜란드',kind:'list',w:4,names:['뤼크 더 용','바스 페르메이르','스테인 반 델','요리트 스미트']},
 {id:'BR',name:'브라질',kind:'list',w:9,names:['카이오 조르지','루카스 파이샹','마테우스','지오바니','파울리뉴','에베르통','다닐루','라파엘 베이가','브루누 엔히키','베르나르두','조앙 페드루','아르투르','이구르','로드리구','펠리피 안데르송','비니시우스','엔데르송','레오나르두','마르쿠스 파울루','지오구','카를루스 아우구스투','사비우','헤난','에메르송','웨즐리','가브리에우','에두아르두','루이스 엔히케','치아구','미겔리투']},
 {id:'AR',name:'아르헨티나',kind:'list',w:5,names:['마티아스','산티아고','프란코','니콜라스','토마스','훌리안','라우타로','에세키엘','발렌틴','아구스틴','파쿤도','레안드로','가브리엘','루카스','호아킨','브라이안','마르코스','세바스티안','에밀리아노','에르난','마누엘','크리스티안','산티아고 파레데스','라우타로 아코스타']},
 {id:'UY',name:'우루과이',kind:'list',w:5,names:['마우리시오','세바스티안','파쿤도','니콜라스','루카스','디에고','호나탄','브루누','에밀리아노','마티아스','로드리고','막시밀리아노','페데리코','칸디도']},
 {id:'CL',name:'칠레',kind:'list',w:4,names:['가브리엘','마티아스','디에고','니콜라스','파블로','세바스티안','로드리고','클라우디오','에두아르도','크리스티안','브라이안','다리오']},
 {id:'CO',name:'콜롬비아',kind:'list',w:3,names:['후안','카를로스','루이스','헤이손','안드레스','오스카르','다니엘','세바스티안','위베르트','제퍼슨','하를린손']},
 {id:'EC',name:'에콰도르',kind:'list',w:2,names:['에네르','모이세스','헤이손','안토니오','레오나르도','카를로스','다르윈','후니오르','켄드리']},
 {id:'PY',name:'파라과이',kind:'list',w:2,names:['오스카르','미겔','후안','리가르도','다미안','브라이안','로케','세사르','안헬']},
 {id:'US',name:'미국',kind:'list',w:5,names:['타일러 브룩스','코너 리드','조던 하퍼','이선 파크','케일럽 로스']},
 {id:'CA',name:'캐나다',kind:'list',w:2,names:['리엄 톰프슨','노아 벨로','카일 머피']},
 {id:'AU',name:'호주',kind:'list',w:3,names:['잭 스미스','리암 워커','노아 톰슨','타이 키팅','오웬 라일리']},
 {id:'MN',name:'몽골',kind:'list',w:3,names:['바트바야르','에르덴바트','간볼드','템진','무르','알탄','자야','오트곤','사랑','투무르']},
 {id:'SG',name:'싱가포르',kind:'list',w:2,names:['아즈리','파이잘','누르','하리스','이르판','자키','샤피','리즈완']},
 {id:'CN',name:'중국',kind:'cn',w:4},
 {id:'TH',name:'태국',kind:'list',w:3,names:['수팟','아난','티라폰','차이야','위라팟','나롱삭','퐁사콘']},
 {id:'VN',name:'베트남',kind:'list',w:3,names:['응우옌 민','쩐 바오','레 꽝','팜 득','호앙 탄','부 민','응우옌 반','도 홍','응오 탄','당 반','부 반','찐 꽝','레 반','하 민','짜이 반','응우옌 후']},
 {id:'ID',name:'인도네시아',kind:'list',w:2,names:['라흐마트','아구스','바유','에코','디마스','산디']},
 {id:'MY',name:'말레이시아',kind:'list',w:2,names:['파이잘 하킴','아미르 샤','니잠 유소프','아리프 아이만','무하마드 파이잘','하킴 사이드','아즈린 타밈','사피크 라힘']},
 {id:'UZ',name:'우즈베키스탄',kind:'list',w:1,names:['자수르','샤브카트','오딜존','사르도르','이슬롬']},
 {id:'NG',name:'나이지리아',kind:'list',w:2,names:['치네두 오카포','엠마누엘 은와추쿠','사무엘 아데바요','조지프 오니예쿠']},
 {id:'GH',name:'가나',kind:'list',w:1,names:['코피 멘사','아크라 오포리','이매뉴얼 아사모아']},
 {id:'IR',name:'이란',kind:'list',w:1,names:['메흐디 레자이','알리 사데기','사이드 카림','사르다르 아즈문','메흐디 타레미','호세인 카나니']},
 {id:'SA',name:'사우디아라비아',kind:'list',w:2,names:['압둘라 알 하르비','파이살 알 도사리','나와프 알 세미리','살렘 알 도사리','파하드 알 무왈라드','야세르 알 샤흐라니']},
 {id:'PT',name:'포르투갈',kind:'list',w:4,names:['티아구 실바','루이스 코스타','미겔 게레로','페드루 모레이라','안드레 폰세카','조앙 로드리게스','디오구 카르발류']},
 {id:'BE',name:'벨기에',kind:'list',w:3,names:['루카스 반 덴','토마스 드 브레이','노아 클라에스','마티아스 페르헤','얀 피터스','시몬 반 아커']},
 {id:'HR',name:'크로아티아',kind:'list',w:2,names:['루카 마리치','이반 페르코비치','마르코 유르체비치','안테 코바치치','스티페 바비치']},
 {id:'RS',name:'세르비아',kind:'list',w:2,names:['니콜라 요바노비치','루카 밀라노비치','스테판 라도비치','마르코 니콜리치','두샨 샤비치']},
 {id:'DK',name:'덴마크',kind:'list',w:2,names:['크리스티안 쇠렌센','마티아스 라르센','루카스 크리스텐센','에밀 닐센','요나스 호이에르']},
 {id:'NO',name:'노르웨이',kind:'list',w:2,names:['에밀 하겐','마르틴 쇠네르고르','시구르 오센','요나스 베르그','하콘 릴레뷔']},
 {id:'SE',name:'스웨덴',kind:'list',w:2,names:['빅토르 린드그렌','에리크 순드베리','오스카르 할름','알렉산데르 뉘홀름','프레드리크 셰베리']},
 {id:'PL',name:'폴란드',kind:'list',w:2,names:['야쿠프 코발스키','피오트르 노박','마테우시 지엘린스키','카밀 비테크','파베우 레반도프스키']},
 {id:'MX',name:'멕시코',kind:'list',w:3,names:['디에고 에르난데스','루이스 카스티요','호르헤 라미레스','이반 토레스','오스발도 메히아']},
 {id:'JM',name:'자메이카',kind:'list',w:1,names:['드웨인 리처즈','리온 베일리','미할 안토니오','빈센트 아커만','타이릭 마샬']},
 {id:'NZ',name:'뉴질랜드',kind:'list',w:1,names:['리엄 윌슨','잭 모건','타네 마티슨','코리 밀러','켈빈 파크']},
 {id:'QA',name:'카타르',kind:'list',w:1,names:['압둘라 알 나스르','하산 알 하이도스','모하메드 알 하산','파이살 알 마리','칼리드 알 부아이난']},
 {id:'AE',name:'아랍에미리트',kind:'list',w:1,names:['알리 알 하산','사이드 알 카아비','오마르 알 마즈루이','하마드 알 누아이미','파비오 리마']},
 {id:'ZA',name:'남아프리카공화국',kind:'list',w:2,names:['테보 모코에나','시푸 은들로부','르보니 음벨레','카말로 음마','브루스 바페라','응코시 파라니','레흘로호놀로 모코나']},
 {id:'EG',name:'이집트',kind:'list',w:2,names:['모하메드 하산','오마르 사이드','아흐메드 파티','무스타파 카멜','이브라힘 아델','카림 하페즈','하삼 가말','셰리프 알리']},
 {id:'MW',name:'말라위',kind:'list',w:2,names:['치소 음포네','피터 반다','조지 은야수루','리처드 칠로마','에드워드 음왈레','브라이턴 카망가','해리슨 음탄가']},
 {id:'SS',name:'남수단',kind:'list',w:1,names:['조지 아테르','피터 마이옴','존 오코트','다니엘 마쿠엔','아콜 아예니','마이클 도우']},
 {id:'MG',name:'마다가스카르',kind:'list',w:1,names:['마르코 라자핀드라','자키 라벨로손','폴 라코토','에리크 란드리','토니 라자피','지미 라베']},
 {id:'TZ',name:'탄자니아',kind:'list',w:1,names:['조지 음벨레','하산 바카리','무사 무와','찰스 보니파스','사이먼 음수바','알리 살림']},
 {id:'KE',name:'케냐',kind:'list',w:1,names:['케빈 오티엔오','브라이언 만다','조지프 오쿠무','존 마차리아','데니스 올루오치','알프레드 무타이']},
 {id:'UG',name:'우간다',kind:'list',w:1,names:['조지 오쿠무','무사 엔테게','로날드 무킷사','에마뉴엘 오코','해리슨 웨이스와','아브라함 무가비']},
 {id:'ZM',name:'잠비아',kind:'list',w:1,names:['에마뉴엘 반다','조지 치사','패트릭 음풀루','켈빈 음바','브루스 무사칸야','에번스 칸두']},
 {id:'ZW',name:'짐바브웨',kind:'list',w:1,names:['탄다 음반가','마이클 추마','노엘 음베키','브라이언 다카','테런스 음테키','필립 치쾨']},
 {id:'SN',name:'세네갈',kind:'list',w:2,names:['마마두 은디아예','이부라힘 소우','파파 은디아예','셰이크 디알로','라민 포','압두 시세']},
 {id:'MA',name:'모로코',kind:'list',w:2,names:['유세프 엘 암라니','아민 하다드','레드와네 벨라미','카림 엘 아드리','수피안 벤라루','나빌 엘 가르']},
 {id:'CM',name:'카메룬',kind:'list',w:1,names:['조르주 에토','뱅상 오보노','에리크 쿠아시','폴 아마','조엘 타탱','장피에르 배커']},
 {id:'CI',name:'코트디부아르',kind:'list',w:1,names:['디디에 쿠아시','세이두 둠비아','장 쿠아시','이브 코네','아브라함 오리에','이스마엘 디알로']},
 {id:'DZ',name:'알제리',kind:'list',w:1,names:['리야드 부티','아민 벨카셈','야신 베라히','사이드 메자르','카림 즈루키']},
 {id:'TN',name:'튀니지',kind:'list',w:1,names:['아이멘 벤 야히아','와엘 함리','사미르 트라벨시','니자르 부아지지','유세프 라비']}
];
function natById(id){for(var i=0;i<NATIONS.length;i++)if(NATIONS[i].id===id)return NATIONS[i];return NATIONS[0];}
function natName(id){return natById(id).name;}
function genName(natId){
  var n=natById(natId);
  if(n.kind==='kr') return pick(KR_SUR)+pick(KR_GIVEN);
  if(n.kind==='jp') return pick(JP_SUR)+' '+pick(JP_GIVEN);
  if(n.kind==='cn') return pick(CN_SUR)+' '+pick(CN_GIVEN);
  if(n.names&&n.names.length) return pick(n.names);
  return pick(KR_SUR)+pick(KR_GIVEN);
}
var CONF_NAT={KOR:['KR','BR','MN','JP','NG','GH','AU'],JPN:['JP','BR','KR','AU','TH','VN','ID'],EUR:['EN','ES','DE','FR','IT','NL','BR','AR','NG','GH','JP','KR'],ASI:['TH','ID','SG','MY','CN','JP','KR','AU','IR','SA','UZ','MN'],AME:['US','CA','BR','AR','EN','ES','MX'],SAM:['BR','AR','UY','CL','CO','EC','PY','KR','JP'],ARB:['SA','QA','AE','BR','AR','KR','JP','NG','GH','MA','EG'],AFR:['NG','GH','SN','CM','CI','MA','EG','ZA','MW','KE','TZ','UG','ZM','ZW','MG','SS','DZ','TN','BR']};
function pickNat(conf){
  var pool=CONF_NAT[conf]||CONF_NAT.EUR, i, tot=0;
  for(i=0;i<pool.length;i++) tot += (i<2?6:3);
  var r=Math.random()*tot;
  for(i=0;i<pool.length;i++){ r-=(i<2?6:3); if(r<=0) return pool[i]; }
  return pool[0];
}
/* 권역별 국적 풀 — 대륙마다 주변 국가들이 골고루 나오도록 */
var NAT_POOLS={
  kr:  [['KR',78],['BR',3],['JP',3],['US',2],['NG',3],['GH',2],['SN',2],['MA',2],['ZA',2],['EG',2],['CM',1],['CI',1],['KE',1],['TZ',1],['UG',1],['ZM',1],['ZW',1],['MG',1],['SS',1],['TN',1],['DZ',1],['EN',2],['ES',2],['DE',1],['FR',1],['IT',1],['NL',1],['PT',1],['BE',1],['HR',1],['RS',1],['DK',1],['NO',1],['SE',1],['PL',1],['AU',2],['NZ',1],['CN',2],['UZ',1],['MN',1],['TH',1],['ID',1],['VN',1],['MX',1],['CA',1],['JM',1],['IR',1],['SA',1],['QA',1],['AE',1]],
  jp:  [['JP',58],['KR',9],['BR',8],['AU',5],['TH',4],['VN',3],['ID',3],['CN',3],['US',2],['ES',2],['NG',1],['GH',1],['UZ',2],['MN',1],['MY',1],['SG',1]],
  asia:[['TH',14],['ID',14],['VN',12],['MY',9],['SG',9],['CN',14],['JP',9],['KR',6],['AU',5],['IR',6],['SA',5],['AE',4],['QA',4],['UZ',5],['MN',4],['BR',4],['NG',2],['GH',2],['MX',1],['NZ',1]],
  meo: [['SA',24],['AE',16],['QA',12],['IR',8],['AU',12],['NZ',8],['KR',4],['JP',4],['BR',6],['EG',4],['MA',3],['SN',2],['GH',2],['NG',2],['TN',1]],
  ame: [['US',26],['CA',14],['MX',18],['JM',8],['BR',10],['AR',6],['EN',3],['ES',3],['JP',3],['KR',2],['NG',2],['GH',1]],
  eur: [['EN',14],['ES',12],['DE',10],['FR',10],['IT',10],['NL',7],['PT',7],['BE',5],['HR',4],['RS',4],['DK',3],['NO',3],['SE',3],['PL',4],['BR',5],['AR',4],['NG',3],['GH',2],['MA',2],['SN',1],['CM',1],['CI',1],['JP',2],['KR',2],['US',2]],
  sam: [['BR',40],['AR',29],['UY',8],['CL',6],['CO',5],['EC',3],['PY',3],['KR',2],['JP',1],['EN',1],['ES',1],['NG',1]],
  afr: [['NG',12],['GH',10],['SN',8],['CM',8],['CI',7],['MA',6],['EG',10],['ZA',10],['MW',9],['KE',6],['TZ',5],['UG',5],['ZM',5],['ZW',4],['MG',4],['SS',3],['DZ',4],['TN',3],['BR',3],['FR',2]]
};
var LOCAL_NAT={kr1:'KR',kr2:'KR',kr3:'KR',kr4:'KR',kruni:'KR',krhs:'KR',jp1:'JP',jp2:'JP',jp3:'JP',jpfl:'JP',jp5:'JP',jpuni:'JP',
  eng1:'EN',eng2:'EN',eng3:'EN',eng4:'EN',sco1:'EN',sco2:'EN',sco3:'EN',sco4:'EN',esp1:'ES',esp2:'ES',esp3:'ES',ita1:'IT',ita2:'IT',ita3a:'IT',ita3b:'IT',ita3c:'IT',
  ger1:'DE',ger2:'DE',ger3:'DE',fra1:'FR',fra2:'FR',fra3:'FR',ned1:'NL',ned2:'NL',den1:'DK',nor1:'NO',swe1:'SE',cro1:'HR',srb1:'RS',
  ksa1:'SA',ksa2:'SA',uae1:'AE',qat1:'QA',tha1:'TH',idn1:'ID',chn1:'CN',chn2:'CN',sgp1:'SG',myn1:'MY',mng1:'MN',aus1:'AU',nzl1:'NZ',usa1:'US',can1:'CA',za1:'ZA',eg1:'EG',mw1:'MW',
  vie1:'VN',vie2:'VN',mys1:'MY',mys2:'MY',
  bra1:'BR',bra2:'BR',arg1:'AR',arg2:'AR',uru1:'UY',chi1:'CL'};
function pickWeighted(arr){
  var i,t=0,r;
  for(i=0;i<arr.length;i++) t+=arr[i][1];
  r=Math.random()*t;
  for(i=0;i<arr.length;i++){ r-=arr[i][1]; if(r<=0) return arr[i][0]; }
  return arr[0][0];
}
/* 권역 + 리그 홈 국적 가중 */
function pickNatInRegion(region,lgId){
  var pool=NAT_POOLS[region]||NAT_POOLS.eur, home=lgId?LOCAL_NAT[lgId]:null;
  if(home&&Math.random()<0.55) return home;
  return pickWeighted(pool);
}
function pickNatWorld(){ return pickWeighted(NAT_POOLS.kr); }

/* ---------------- positions ---------------- */
var POSITIONS=['GK','CB','LB','RB','LWB','RWB','CDM','CM','CAM','LW','RW','CF','ST'];
var POS_W=[['GK',8],['CB',15],['LB',7],['RB',7],['LWB',3],['RWB',3],['CDM',11],['CM',13],['CAM',9],['LW',7],['RW',7],['CF',4],['ST',11]];
function pickPos(){var t=0,i;for(i=0;i<POS_W.length;i++)t+=POS_W[i][1];var r=Math.random()*t;for(i=0;i<POS_W.length;i++){r-=POS_W[i][1];if(r<=0)return POS_W[i][0];}return 'CM';}
function posGroup(p){ if(p==='GK')return 'GK'; if(p==='CB'||p==='LB'||p==='RB'||p==='LWB'||p==='RWB'||p==='DF')return 'DF'; if(p==='LW'||p==='RW'||p==='CF'||p==='ST'||p==='FW')return 'FW'; return 'MF'; }
function dispPos(p){ return p||'CM'; }
var POS_GW={GK:0.002,CB:0.05,LB:0.05,RB:0.05,LWB:0.08,RWB:0.08,CDM:0.07,CM:0.12,CAM:0.24,LW:0.28,RW:0.28,CF:0.36,ST:0.44,DF:0.05,MF:0.14,FW:0.36};
var POS_AW={GK:0.005,CB:0.04,LB:0.13,RB:0.13,LWB:0.18,RWB:0.18,CDM:0.10,CM:0.21,CAM:0.31,LW:0.25,RW:0.25,CF:0.24,ST:0.14,DF:0.08,MF:0.22,FW:0.20};

/* ---------------- media ---------------- */
var MEDIA={
  daily:{name:'일간풋볼',tag:'일간풋볼'},
  ksports:{name:'코리아 스포츠',tag:'코리아 스포츠'},
  jsoccer:{name:'재팬 사커 위클리',tag:'재팬 사커 위클리'},
  asia:{name:'아시아풋볼포스트',tag:'아시아풋볼포스트'},
  pitch:{name:'더 피치',tag:'더 피치'},
  lab:{name:'풋볼랩',tag:'풋볼랩'},
  tribune:{name:'스포츠 트리뷴',tag:'스포츠 트리뷴'},
  footballist:{name:'풋볼 노트',tag:'풋볼 노트'},
  wire:{name:'월드풋볼 통신',tag:'월드풋볼 통신'}
};
var HOUSE_OUTLETS={
  straight:['daily','tribune','ksports'],
  tab:['ksports','tribune'],
  mag:['lab','footballist','jsoccer'],
  wire:['wire','asia','jsoccer'],
  gossip:['pitch','ksports','tribune'],
  qa:['pitch','footballist','daily'],
  official:[],
  column:['pitch','lab','asia']
};
var HOUSE_LABEL={straight:'종합지',tab:'스포츠 타블로이드',mag:'축구 전문 매거진',wire:'해외 특파원 통신',gossip:'이적시장 가십',qa:'인터뷰',official:'구단 공식 발표',column:'에이전트 칼럼'};
var REPORTERS=[
 {name:'김도현',media:'daily'},{name:'이서준',media:'daily'},{name:'박한결',media:'ksports'},
 {name:'정우석',media:'ksports'},{name:'오카다 겐지',media:'jsoccer'},{name:'사토 유미',media:'jsoccer'},
 {name:'다나카 료',media:'asia'},{name:'최민규',media:'asia'},{name:'한지훈',media:'pitch'},
 {name:'무라카미 순',media:'pitch'},{name:'문세진',media:'lab'},{name:'아라이 고타',media:'lab'},
 {name:'강지원',media:'tribune'},{name:'서지혁',media:'tribune'},{name:'유하늘',media:'footballist'},
 {name:'고은재',media:'footballist'},{name:'마이클 리',media:'wire'},{name:'엘레나 로사',media:'wire'}
];

/* ---------------- reputation ---------------- */
var REP_LV=[0,140,380,820,1600];
var REP_TITLE=['신생 에이전시','동네 에이전시','지역구단 단골','프로 리그 정식','월드와이드 에이전시'];
var REP_UNLOCK=[
  '고교·대학·한국 4부 유망주',
  '한국 3부 주전급 · 개방 권역 하부리그',
  '한국 2부·중소 리그 주전 · 개방 권역 2부',
  '한국 1부 중위권 · 유럽 2부 · 미국 1부 · 사우디',
  '유럽 5대 리그·세계 톱클럽 스타'
];
