/* =========================================================
   ENGINE — 시간 진행 · 경기 · 계약 · 이적 · FA
   ========================================================= */
var G=null;
var UI={tab:'desk',sheet:null,league:'kr1',confed:'KOR',newsFilter:'all',mailBox:'inbox',tone:'polite',compose:null,
  scout:{pos:'all',age:'all',ovr:'all',ctr:'all'}};
var CUP_DATES={kr:['04-14','06-16','08-18','09-22','11-10'],jp:['04-21','06-23','08-25','09-29','11-17']};
var CONT_DATES=['09-15','10-20','11-24'];
var WINTER_DATES=['12-26','12-28','12-31'];

/* ---------- lookup ---------- */
function findPlayer(id){for(var i=0;i<G.players.length;i++)if(G.players[i].id===id)return G.players[i];return null;}
function findMail(id){for(var i=0;i<G.mails.length;i++)if(G.mails[i].id===id)return G.mails[i];return null;}
function leagueOfClub(cid){
  for(var k in G.members){ if(has(G.members,k)&&G.members[k].indexOf(cid)>=0) return k; }
  return null;
}
function leagueLabel(cid){var k=leagueOfClub(cid);return k?LEAGUES[k].name:(CLUBS[cid]?CLUBS[cid].leagueName:'무소속');}
function playersAt(cid){var a=[],i;for(i=0;i<G.players.length;i++)if(G.players[i].clubId===cid)a.push(G.players[i]);return a;}

/* ---------- reputation & money ---------- */
function addRep(pts,why){
  if(!pts) return;
  G.agency.pts+=pts;
  while(G.agency.rep<5 && G.agency.pts>=REP_LV[G.agency.rep]){
    G.agency.rep++;
    addFeed('🏛','에이전시 입지 상승 — Lv.'+G.agency.rep+' ('+REP_TITLE[G.agency.rep-1]+')');
    G.tick.events.push('에이전시 입지 Lv.'+G.agency.rep+' 달성');
    publish('feature',{topic:'agency_level',rep:G.agency.rep,why:why||''});
  }
}
function addCash(v,why){
  G.agency.cash+=v;
  if(why) G.tick.events.push(why+': '+(v>=0?'+':'')+won(v));
}
function addFeed(ic,text){
  G.feed.unshift({d:G.date,ic:ic,text:text});
  if(G.feed.length>60) G.feed.length=60;
}

/* ---------- calendar ---------- */
function springMatchDates(year){
  var out=[], d=nextSat(year+'-02-14'), end=year+'-12-06', guard=0;
  while(d<=end && guard++<60){
    out.push(d);
    d=addDays(d,7);
  }
  return out;
}
function autumnSeasonYear(dateStr){
  var ds=dateStr||(G?G.date:'2026-01-01');
  var yr=+ds.slice(0,4), mm=+ds.slice(5,7);
  return mm>=7?yr:(yr-1);
}
function autumnMatchDates(startYear){
  var sats=[], d=nextSat(startYear+'-08-15'), end=(startYear+1)+'-05-24', guard=0;
  while(d<=end && guard++<60){
    var md=d.slice(5);
    if(!(md>='12-22'||md<='01-06')) sats.push(d);
    d=addDays(d,7);
  }
  var mids=[
    startYear+'-09-16', startYear+'-10-21', startYear+'-11-18', startYear+'-12-02',
    (startYear+1)+'-01-20', (startYear+1)+'-02-17', (startYear+1)+'-03-17', (startYear+1)+'-04-14'
  ];
  var all=sats.concat(mids).sort();
  return {sats:sats, all:all, mids:mids};
}
function leagueMatchDates(lgId,dateStr){
  var rounds=leagueRounds(lgId);
  var isAut=isAutumnLeague(lgId);
  var pool, midSet={};
  if(isAut){
    var aut=autumnMatchDates(autumnSeasonYear(dateStr));
    var mi; for(mi=0;mi<aut.mids.length;mi++) midSet[aut.mids[mi]]=1;
    pool=(rounds<=aut.sats.length)?aut.sats:aut.all;
  } else {
    pool=springMatchDates(+(dateStr||G.date).slice(0,4));
  }
  var out=[], i;
  if(rounds>=pool.length){
    for(i=0;i<pool.length;i++) out.push({d:pool[i],mid:!!midSet[pool[i]]});
    return out;
  }
  for(i=0;i<rounds;i++){
    var idx=Math.floor(i*pool.length/rounds);
    if(idx>=pool.length) idx=pool.length-1;
    var dt=pool[idx];
    out.push({d:dt,mid:!!midSet[dt]});
  }
  return out;
}
function matchDates(year){ return springMatchDates(year); }
function nextMatchDate(){
  var best=null, k, st, rounds, sched, nd;
  for(k in G.leagues){
    if(!has(G.leagues,k)) continue;
    st=G.leagues[k]; rounds=leagueRounds(k);
    if(!st||st.round>=rounds) continue;
    sched=leagueMatchDates(k,G.date);
    if(st.round<sched.length){
      nd=sched[st.round].d;
      if(nd>=G.date && (!best||nd<best)) best=nd;
    }
  }
  return best;
}
function nextPlayerMatchInfo(){
  var best=null, i, p, lg, st, rounds, sched, nd, list=[];
  for(i=0;i<G.players.length;i++){
    p=G.players[i];
    if(!p.clubId) continue;
    lg=leagueOfClub(p.clubId); if(!lg) continue;
    st=G.leagues[lg]; rounds=leagueRounds(lg);
    if(!st||st.round>=rounds) continue;
    sched=leagueMatchDates(lg,G.date);
    if(st.round<sched.length){
      nd=sched[st.round].d;
      if(nd>=G.date){
        list.push({p:p,d:nd});
        if(!best||nd<best) best=nd;
      }
    }
  }
  var cnt=0;
  if(best) for(i=0;i<list.length;i++) if(list[i].d===best) cnt++;
  return {date:best,count:cnt};
}
function seasonPhase(){
  var md=G.date.slice(5);
  if(md<='01-31') return '겨울 이적시장';
  if(md<='03-10') return '프리시즌';
  if(md>='06-20'&&md<='08-20') return '여름 이적시장';
  if(md>='03-11'&&md<='06-19') return '정규시즌';
  if(md>='08-21'&&md<='11-30') return '정규시즌';
  return '시즌 종료';
}
function transferWindowOpen(){ return windowInfo().open; }

/* =========================================================
   커리어 히스토리 — 과거 소속팀 · 시즌 기록(history)
   항목: {fy, ty, years, club, league, apps, goals, asts, reason, fee}
   · ty=null 이면 현재 소속 구간, s0 는 이번 시즌 누적 시작값(실시간 집계용)
   ========================================================= */
var NAT_REGION={KR:'kr',JP:'jp',CN:'asia',TH:'asia',ID:'asia',VN:'asia',MY:'asia',SG:'asia',MN:'asia',UZ:'asia',
  IR:'meo',SA:'meo',QA:'meo',AE:'meo',AU:'meo',NZ:'meo',
  US:'ame',CA:'ame',MX:'ame',JM:'ame',
  BR:'sam',AR:'sam',UY:'sam',CL:'sam',CO:'sam',EC:'sam',PY:'sam',
  NG:'afr',GH:'afr',SN:'afr',CM:'afr',CI:'afr',MA:'afr',EG:'afr',ZA:'afr',MW:'afr',KE:'afr',TZ:'afr',
  UG:'afr',ZM:'afr',ZW:'afr',MG:'afr',SS:'afr',DZ:'afr',TN:'afr'};
/* 국적 → 홈 권역 (유럽·남미 등 이적 적합도 판정용) */
function natHomeRegion(nat){ return NAT_REGION[nat]||null; }
function histDateDot(d){ return d?String(d).replace(/-/g,'.'):''; }
function histYearsOf(h){
  var from=h.fdate?histDateDot(h.fdate):String(h.fy);
  var to=(h.ty===null||h.ty===undefined)?'현재':(h.tdate?histDateDot(h.tdate):String(h.ty));
  if(!h.fdate&&!h.tdate&&to===String(h.fy)) return ''+h.fy;
  return from+'~'+to;
}
function histLeagueName(lgId){ var L=LEAGUES[lgId]; return L?(L.short||L.name):''; }
function histLeaguesIn(region,tier){
  var out=[],i,lg,L;
  for(i=0;i<LEAGUE_ORDER.length;i++){
    lg=LEAGUE_ORDER[i]; L=LEAGUES[lg];
    if(!L||!L.ids||!L.ids.length) continue;
    if(region&&regionOfLeague(lg)!==region) continue;
    if(tier!==undefined&&tier!==null&&L.tier!==tier) continue;
    out.push(lg);
  }
  return out;
}
function histClubPool(lgs,avoid){
  var pool=[],i,j,ids,nm;
  for(i=0;i<lgs.length;i++){
    ids=(LEAGUES[lgs[i]]&&LEAGUES[lgs[i]].ids)||[];
    for(j=0;j<ids.length;j++){
      if(!CLUBS[ids[j]]) continue;
      nm=CLUBS[ids[j]].name;
      if(avoid&&avoid.indexOf(nm)>=0) continue;
      pool.push(ids[j]);
    }
  }
  return pool;
}
/* 커리어 이력 전용 가상 하부리그 구단 풀 (실제 게임 리그 비활성화) */
var HIST_EXTRA_CLUBS={
  BR:{
    2:[
      {name:'세아라',league:'🇧🇷 브라질 2부 · 세리에 B'},
      {name:'고이아스',league:'🇧🇷 브라질 2부 · 세리에 B'},
      {name:'아바이',league:'🇧🇷 브라질 2부 · 세리에 B'},
      {name:'쿠리치바',league:'🇧🇷 브라질 2부 · 세리에 B'},
      {name:'폰테 프레타',league:'🇧🇷 브라질 2부 · 세리에 B'},
      {name:'아메리카 미네이루',league:'🇧🇷 브라질 2부 · 세리에 B'},
      {name:'구아라니',league:'🇧🇷 브라질 2부 · 세리에 B'},
      {name:'샤페코엔시',league:'🇧🇷 브라질 2부 · 세리에 B'}
    ],
    3:[
      {name:'나우치쿠',league:'🇧🇷 브라질 3부 · 세리에 C'},
      {name:'피게이렌시',league:'🇧🇷 브라질 3부 · 세리에 C'},
      {name:'론드리나',league:'🇧🇷 브라질 3부 · 세리에 C'},
      {name:'콘피안사',league:'🇧🇷 브라질 3부 · 세리에 C'},
      {name:'볼타 레돈다',league:'🇧🇷 브라질 3부 · 세리에 C'},
      {name:'이피랑가',league:'🇧🇷 브라질 3부 · 세리에 C'},
      {name:'레모',league:'🇧🇷 브라질 3부 · 세리에 C'},
      {name:'CSA',league:'🇧🇷 브라질 3부 · 세리에 C'}
    ],
    4:[
      {name:'산타 크루즈',league:'🇧🇷 브라질 4부 · 세리에 D'},
      {name:'포르투게자',league:'🇧🇷 브라질 4부 · 세리에 D'},
      {name:'아메리카 나탈',league:'🇧🇷 브라질 4부 · 세리에 D'},
      {name:'페로비아리오',league:'🇧🇷 브라질 4부 · 세리에 D'},
      {name:'브라질리엔시',league:'🇧🇷 브라질 4부 · 세리에 D'},
      {name:'마나우스',league:'🇧🇷 브라질 4부 · 세리에 D'},
      {name:'인터 지 리메이라',league:'🇧🇷 브라질 4부 · 세리에 D'},
      {name:'트레지',league:'🇧🇷 브라질 4부 · 세리에 D'}
    ]
  }
};
function histPickExtraClub(nat,tier,avoid){
  var byNat=HIST_EXTRA_CLUBS[nat];
  if(!byNat) return null;
  var list=byNat[tier]||byNat[Math.min(4,Math.max(2,tier))];
  if(!list||!list.length) return null;
  var pool=[], i;
  for(i=0;i<list.length;i++){
    if(avoid&&avoid.indexOf(list[i].name)>=0) continue;
    pool.push(list[i]);
  }
  if(!pool.length) pool=list;
  var picked=pick(pool);
  return {cid:null,lgId:null,name:picked.name,league:picked.league};
}
function histPickClub(lgs,avoid){
  var pool=histClubPool(lgs,avoid);
  if(!pool.length) pool=histClubPool(lgs,null);
  if(!pool.length) return null;
  var cid=pick(pool);
  return {cid:cid,lgId:leagueOfClub(cid),name:CLUBS[cid].name,league:histLeagueName(leagueOfClub(cid))};
}
/* 한 구간(시즌 묶음)의 출장·골·도움 — 포지션 가중치 + 오버롤 보정 */
function histStatGen(pos,ovr,yrs,youth,tier){
  var apps=0,i,per,g,a,q,st;
  if(yrs<=0) return {apps:0,goals:0,asts:0};
  st=clamp(5-(tier||4),0,4);
  for(i=0;i<yrs;i++){
    per=youth?ri(9,18):(ri(15,34)-st*ri(0,3));
    apps+=Math.max(5,per);
  }
  q=clamp(((ovr||55)-38)/30,0.3,1.15);
  g=Math.round(apps*(POS_GW[pos]||0.12)*q*rnd(0.55,1.3));
  a=Math.round(apps*(POS_AW[pos]||0.2)*q*rnd(0.55,1.35));
  return {apps:apps,goals:g,asts:a};
}
function histFeeOf(ovr,age,cid){
  if(!cid||!CLUBS[cid]) return 0;
  var v=estValue(clamp(Math.round(+ovr||55),30,95),clamp(Math.round(+age||24),16,38),cid);
  if(!v||v<0) return 0;
  return Math.round(v*rnd(0.7,1.4)/10000000)*10000000;
}
/* 나이·소속·국적에 맞는 과거 커리어를 만들어 낸다 */
function genCareer(o,year){
  var curY=(year||((typeof G!=='undefined'&&G&&G.season)||2024));
  o=o||{};
  var age=clamp(Math.round(+o.age||20),15,42);
  var birth=curY-age;
  var nat=o.nat||'KR';
  var pos=o.pos||'CM';
  var ovr=clamp(Math.round(+o.ovr||55),30,95);
  var cid=o.cid||null;
  var club=(cid&&CLUBS[cid])?CLUBS[cid]:null;
  var curLg=club?leagueOfClub(cid):null;
  var curTier=(club&&LEAGUES[curLg])?LEAGUES[curLg].tier:(ovr>=75?1:(ovr>=66?2:(ovr>=56?3:4)));
  var region=o.region||(curLg?regionOfLeague(curLg):null)||NAT_REGION[nat]||'kr';
  var home=(nat==='KR')?'kr':(NAT_REGION[nat]||(region==='kr'?'eur':region));
  var fa=(o.fa===undefined)?!cid:!!o.fa;
  var liveTrack=!!o.live;
  var out=[], avoid=[], i, c, fy, ty, len, yrs, st, reason, fee, isCur;
  function add(a,b,name,lg,stats,rsn,f){
    if(!name) return null;
    if(a>curY) a=curY;
    if(a<birth+15) a=birth+15;
    if(b!==null&&b<a) b=a;
    if(b!==null&&b>curY) b=curY;
    var e={fy:a,ty:b,years:'',club:name,league:lg||'',
      apps:stats?stats.apps:0,goals:stats?stats.goals:0,asts:stats?stats.asts:0,
      reason:rsn||'',fee:f||0,awards:[],s0:(b===null&&liveTrack)?{app:0,goal:0,ast:0}:null};
    e.years=histYearsOf(e);
    out.push(e);
    return e;
  }
  if(club) avoid.push(club.name);

  /* 지금 유스·고교 소속 */
  if(curTier>=6){
    fy=Math.min(birth+16,curY);
    add(fy,null,club.name,histLeagueName(curLg)||'고교',histStatGen(pos,ovr,Math.max(0,curY-fy+1-(liveTrack?1:0)),true,6),'현 소속',0);
    return out;
  }
  /* 지금 대학 소속 */
  if(curTier===5){
    fy=Math.min(birth+16,curY); ty=Math.min(birth+18,curY-1);
    c=histPickClub(histLeaguesIn('kr',6),avoid);
    if(c&&ty>=fy){ add(fy,ty,c.name,c.league,histStatGen(pos,ovr,ty-fy+1,true,6),'졸업/진학',0); avoid.push(c.name); }
    fy=Math.min(birth+19,curY);
    add(fy,null,club.name,histLeagueName(curLg)||'U리그',histStatGen(pos,ovr,Math.max(0,curY-fy+1-(liveTrack?1:0)),false,5),'현 소속',0);
    return out;
  }

  /* 프로 · FA */
  var hasUni=(nat==='KR'&&age>=22&&chance(0.42));
  var proStart=hasUni?birth+22:(nat==='KR'?birth+19:birth+18);
  if(proStart>curY) proStart=curY;
  if(proStart<birth+15) proStart=birth+15;

  /* 고교 or 유스 */
  if(nat==='KR'){
    fy=birth+16; ty=Math.min(birth+18,proStart-1,curY);
    if(age>=16&&ty>=fy){
      c=histPickClub(histLeaguesIn('kr',6),avoid);
      if(c){ add(fy,ty,c.name,c.league,histStatGen(pos,ovr,ty-fy+1,true,6),'졸업/콜업',0); avoid.push(c.name); }
    }
  } else {
    fy=birth+16; ty=Math.min(birth+17,proStart-1,curY);
    if(age>=16&&ty>=fy){
      var yTier=(curTier>=3&&ovr<62)?curTier:(ovr<58?3:1);
      c=(nat==='BR'&&yTier>=2)?histPickExtraClub('BR',yTier,avoid):histPickClub(histLeaguesIn(home,yTier),avoid);
      if(!c) c=histPickClub(histLeaguesIn(home),avoid);
      if(c){ add(fy,ty,c.name,c.league,histStatGen(pos,ovr,ty-fy+1,true,5),'유스 졸업',0); avoid.push(c.name); }
    }
  }
  /* 대학 */
  if(hasUni){
    fy=birth+19; ty=Math.min(birth+21,proStart-1,curY);
    if(ty>=fy){
      c=histPickClub(histLeaguesIn('kr',5),avoid);
      if(c){ add(fy,ty,c.name,c.league,histStatGen(pos,ovr,ty-fy+1,false,5),'졸업/드래프트',0); avoid.push(c.name); }
    }
  }
  /* 프로 구간 */
  var proYears=curY-proStart+1;
  if(proYears<1) proYears=1;
  var n=clamp(Math.round(proYears/3),1,5);
  if(n>proYears) n=proYears;
  var lens=[], base=Math.floor(proYears/n), rem=proYears-base*n;
  for(i=0;i<n;i++) lens.push(base+(i>=n-rem?1:0));
  var startTier=clamp(curTier+(proYears>=8?2:(proYears>=4?1:0)),1,4);
  var tiers=[];
  for(i=0;i<n;i++){
    if(i===n-1) tiers.push(clamp(curTier,1,4));
    else tiers.push(clamp(Math.round(startTier+(curTier-startTier)*(i/(n-1))),1,4));
  }
  var abroadIdx=-1, abroadReg=null;
  if(n>=2){
    if(nat==='KR'&&ovr>=68&&chance(0.14)){
      abroadReg=(ovr>=76&&chance(0.55))?'eur':pick(['jp','asia','eur']);
      abroadIdx=(n>=3)?ri(1,n-1):(fa?1:0);
    } else if(home!=='eur'&&ovr>=74&&chance(0.15)){
      abroadReg='eur';
      abroadIdx=(n>=3)?ri(1,n-1):(fa?1:0);
    }
  }
  var y0=proStart;
  for(i=0;i<n;i++){
    len=lens[i]; fy=y0; y0=fy+len; isCur=(i===n-1); yrs=len;
    if(isCur&&cid&&!fa){
      st=histStatGen(pos,ovr,Math.max(0,yrs-(liveTrack?1:0)),false,curTier);
      add(fy,null,club.name,histLeagueName(curLg),st,'현 소속',0);
      continue;
    }
    var reg=(isCur&&region)?region:((nat==='KR')?'kr':home);
    if(i===abroadIdx&&abroadReg&&!(isCur&&fa&&region==='kr'&&nat!=='KR')) reg=abroadReg;
    c=histPickClub(histLeaguesIn(reg,tiers[i]),avoid);
    if(!c&&nat==='BR'&&tiers[i]>=2) c=histPickExtraClub('BR',tiers[i],avoid);
    if(!c&&region&&region!==reg) c=histPickClub(histLeaguesIn(region,tiers[i]),avoid);
    if(!c) c=histPickClub(histLeaguesIn(null,tiers[i]),avoid);
    if(!c&&tiers[i]>1&&(tiers[i]-1>1||ovr>=60)) c=histPickClub(histLeaguesIn(reg,tiers[i]-1),avoid);
    if(!c&&(tiers[i]<=2||ovr>=62)) c=histPickClub(histLeaguesIn(reg),avoid);
    if(!c) c=histPickClub(histLeaguesIn(null,Math.max(2,tiers[i])),avoid);
    if(!c) c=histPickClub(histLeaguesIn(null),avoid);
    if(!c) continue;
    avoid.push(c.name);
    st=histStatGen(pos,ovr,yrs,false,tiers[i]);
    if(isCur&&fa){
      /* 마지막 구단을 떠난 사유 — FA는 계약 만료·방출이 드러나게 */
      if(age>=30) reason=pickWeighted([['계약 만료',38],['노쇠 방출',26],['세대교체 방출',18],['전력외 방출',10],['부진 방출',8]]);
      else reason=pickWeighted([['계약 만료',56],['부진 방출',22],['전력외 방출',22]]);
      fee=(reason==='이적')?histFeeOf(ovr,birth+yrs,c.cid):0;
      var e1=add(fy,curY,c.name,c.league,st,reason,fee);
      if(e1) e1.awards=genPastAwards(pos,ovr,st,tiers[i],yrs,fy-birth,curY-1,c.league,curY,c.cid,c.lgId,fy);
    } else {
      var nxt=tiers[i+1];
      var up=(nxt!==undefined&&nxt<tiers[i]);
      var dn=(nxt!==undefined&&nxt>tiers[i]);
      var leaveAge=(fy+len-1)-birth;
      if(up) reason=pickWeighted([['이적',70],['임대 복귀',12],['계약 만료',18]]);
      else if(dn&&leaveAge>=30) reason=pickWeighted([['계약 만료',26],['노쇠 방출',24],['세대교체 방출',18],['이적',20],['전력외 방출',12]]);
      else if(dn) reason=pickWeighted([['이적',34],['임대',16],['임대 복귀',16],['계약 만료',18],['부진 방출',8],['전력외 방출',8]]);
      else if(leaveAge>=30) reason=pickWeighted([['계약 만료',34],['이적',28],['노쇠 방출',16],['세대교체 방출',12],['전력외 방출',10]]);
      else reason=pickWeighted([['이적',44],['계약 만료',22],['부진 방출',14],['전력외 방출',12],['임대 복귀',8]]);
      fee=(reason==='이적')?histFeeOf(ovr,birth+len,c.cid):0;
      var e2=add(fy,fy+len-1,c.name,c.league,st,reason,fee);
      if(e2) e2.awards=genPastAwards(pos,ovr,st,tiers[i],yrs,fy-birth,fy+len-1,c.league,curY,c.cid,c.lgId,fy);
    }
  }
  return out;
}
/* 실제 과거 우승팀 테이블 (구단 ID 기준 — 가명/실명 로스터 모두 동일 적용) */
var PAST_CHAMPS={
  kr1:{2017:'kr1_02',2018:'kr1_02',2019:'kr1_02',2020:'kr1_02',2021:'kr1_02',2022:'kr1_01',2023:'kr1_01',2024:'kr1_01',2025:'kr1_02'},
  kr2:{2019:'kr1_06',2020:'kr1_07',2021:'kr1_12',2022:'kr1_06',2023:'kr1_12',2024:'kr2_03',2025:'kr1_08'},
  kr3:{2020:'kr3_09',2021:'kr2_12',2022:'kr3_03',2023:'kr2_06',2024:'kr3_05',2025:'kr3_09'},
  kr4:{2020:'kr3_04',2021:'kr3_06',2022:'_none',2023:'kr3_11',2024:'_none',2025:'_none'},
  eng1:{2018:'eng1_03',2019:'eng1_03',2020:'eng1_02',2021:'eng1_03',2022:'eng1_03',2023:'eng1_03',2024:'eng1_03',2025:'eng1_02'},
  eng2:{2018:'eng1_17',2019:'eng2_09',2020:'eng1_18',2021:'eng2_09',2022:'eng1_13',2023:'eng1_19',2024:'eng2_01',2025:'eng1_18'},
  esp1:{2018:'esp1_02',2019:'esp1_02',2020:'esp1_01',2021:'esp1_03',2022:'esp1_01',2023:'esp1_02',2024:'esp1_01',2025:'esp1_02'},
  esp2:{2018:'esp1_09',2019:'esp1_10',2020:'esp2_11',2021:'esp1_16',2022:'esp2_04',2023:'esp2_08',2024:'esp2_02',2025:'esp1_19'},
  ger1:{2018:'ger1_01',2019:'ger1_01',2020:'ger1_01',2021:'ger1_01',2022:'ger1_01',2023:'ger1_01',2024:'ger1_02',2025:'ger1_01'},
  ger2:{2018:'ger2_03',2019:'ger1_16',2020:'ger2_13',2021:'ger2_10',2022:'ger2_01',2023:'ger1_17',2024:'ger1_18',2025:'ger1_16'},
  ita1:{2018:'ita1_03',2019:'ita1_03',2020:'ita1_03',2021:'ita1_01',2022:'ita1_02',2023:'ita1_04',2024:'ita1_01',2025:'ita1_04'},
  fra1:{2018:'fra1_01',2019:'fra1_01',2020:'fra1_01',2021:'fra1_05',2022:'fra1_01',2023:'fra1_01',2024:'fra1_01',2025:'fra1_01'},
  ned1:{2018:'ned1_01',2019:'ned1_02',2020:'_none',2021:'ned1_02',2022:'ned1_02',2023:'ned1_03',2024:'ned1_01',2025:'ned1_01'},
  por1:{2018:'por1_03',2019:'por1_02',2020:'por1_03',2021:'por1_01',2022:'por1_03',2023:'por1_02',2024:'por1_01',2025:'por1_01'},
  jp1:{2018:'jp1_03',2019:'jp1_05',2020:'jp1_03',2021:'jp1_03',2022:'jp1_05',2023:'jp1_01',2024:'jp1_01',2025:'jp1_02'},
  ksa1:{2018:'ksa1_01',2019:'ksa1_02',2020:'ksa1_01',2021:'ksa1_01',2022:'ksa1_01',2023:'ksa1_03',2024:'ksa1_01',2025:'ksa1_03'},
  usa1:{2018:'usa1_08',2019:'usa1_04',2020:'usa1_05',2021:'usa1_10',2022:'usa1_02',2023:'usa1_05',2024:'usa1_03',2025:'usa1_01'},
  bra1:{2018:'bra1_02',2019:'bra1_01',2020:'bra1_01',2021:'bra1_03',2022:'bra1_02',2023:'bra1_02',2024:'bra1_04',2025:'bra1_01'},
  arg1:{2018:'arg1_02',2019:'arg1_03',2020:'arg1_02',2021:'arg1_01',2022:'arg1_02',2023:'arg1_01',2024:'arg1_07',2025:'arg1_13'}
};
var PAST_KOREA_CUP={2019:'kr2_01',2020:'kr1_02',2021:'kr1_09',2022:'kr1_02',2023:'kr1_04',2024:'kr1_04',2025:'kr1_02'};
var PAST_ACL={2018:'jp1_02',2019:'ksa1_01',2020:'kr1_01',2021:'ksa1_01',2022:'jp1_04',2024:'uae1_01',2025:'ksa1_04'};
var PAST_UCL={2018:'esp1_01',2019:'eng1_02',2020:'ger1_01',2021:'eng1_04',2022:'esp1_01',2023:'eng1_03',2024:'esp1_01',2025:'fra1_01'};
var PAST_UEL={2018:'esp1_03',2019:'eng1_04',2020:'esp1_13',2021:'esp1_05',2022:'ger1_05',2023:'esp1_13',2024:'ita1_07',2025:'eng1_07'};
function pastLeagueChamp(lgId,yr){
  if(!lgId||!yr) return null;
  if(PAST_CHAMPS[lgId]&&PAST_CHAMPS[lgId][yr]) return PAST_CHAMPS[lgId][yr];
  var lg=LEAGUES[lgId]; if(!lg||!lg.ids||!lg.ids.length) return null;
  /* 기록표 외 리그·연도는 결정적 해시로 연도당 딱 1팀만 고정 (상위 전력 구단 우선) */
  var top=lg.ids.slice().sort(function(a,b){ return ((CLUBS[b]&&CLUBS[b].str)||50)-((CLUBS[a]&&CLUBS[a].str)||50); });
  var pool=top.slice(0,Math.max(1,Math.min(4,top.length)));
  var s=lgId+':'+yr, h=0, i;
  for(i=0;i<s.length;i++) h=(h*131+s.charCodeAt(i))%1000003;
  return pool[h%pool.length];
}
function genPastAwards(pos,ovr,st,tier,yrs,ageStart,yrEnd,lgShort,curY,cid,lgId,yrStart){
  var aw=[], apps=(st&&st.apps)||0, goals=(st&&st.goals)||0, asts=(st&&st.asts)||0;
  var maxY=(curY?curY-1:2023);
  var endY=Math.min(yrEnd||maxY, maxY), startY=Math.min(yrStart||endY, endY);
  var ty=endY, awL=lgShort||'리그', y;
  if(apps<12||yrs<1||tier>=5) return aw;
  /* 팀 우승: 실제 과거 우승팀(또는 연도별 단일 고정 우승팀)에 소속된 해만 부여 */
  if(cid&&lgId){
    for(y=endY;y>=startY;y--){
      if(pastLeagueChamp(lgId,y)===cid){
        aw.push('🏆 '+y+' '+awL+' 우승');
        break;
      }
    }
    if(lgId.indexOf('kr')===0){
      for(y=endY;y>=startY;y--){
        if(PAST_KOREA_CUP[y]===cid){
          aw.push('🏆 '+y+' 코리아컵 우승');
          break;
        }
      }
    }
    for(y=endY;y>=startY;y--){
      if(PAST_ACL[y]===cid){ aw.push('🌏 '+y+' ACL 우승'); break; }
      if(PAST_UCL[y]===cid){ aw.push('🏆 '+y+' 챔피언스리그 우승'); break; }
      if(PAST_UEL[y]===cid){ aw.push('🏆 '+y+' 유로파리그 우승'); break; }
    }
  }
  var gpg=goals/Math.max(1,yrs), apg=asts/Math.max(1,yrs);
  var minAwOvr=(tier===1?68:(tier===2?60:(tier===3?54:48)));
  if(ovr<minAwOvr) return aw.slice(0,2);
  var indBonus=(ovr>=68?0.03:(ovr>=60?0.015:0));
  if(pos==='GK'){
    if(chance(0.03+indBonus)) aw.push('🧤 '+ty+' '+awL+' 최우수 GK');
  } else {
    if(gpg>=14&&chance(0.18)) aw.push('🥇 '+ty+' '+awL+' 득점왕');
    else if(apg>=10&&chance(0.16)) aw.push('🥇 '+ty+' '+awL+' 도움왕');
    else if(ageStart<=21&&ovr>=60&&chance(0.05)) aw.push('🌟 '+ty+' '+awL+' 영플레이어상');
    else if(chance(0.025+indBonus)) aw.push(chance(0.3)?'⭐ '+ty+' '+awL+' MVP':'🏅 '+ty+' '+awL+' 베스트 XI');
  }
  return aw.slice(0,2);
}
function histAwardPush(p,label){
  if(!p||!label) return;
  if(!p.history||!p.history.length) ensureHistory(p);
  var h=p.history[p.history.length-1];
  if(!h) return;
  if(!h.awards) h.awards=[];
  if(h.awards.indexOf(label)<0) h.awards.push(label);
}
/* 현재 구간은 저장된 누적 + 이번 시즌 실시간 기록 */
function histLive(h,p){
  var a=(h&&h.apps)||0,g=(h&&h.goals)||0,s=(h&&h.asts)||0,cs=(h&&h.cs)||0,sv=(h&&h.sv)||0;
  if(h&&p&&p.s&&(h.ty===null||h.ty===undefined)){
    var b=h.s0||{app:0,goal:0,ast:0,cs:0,sv:0};
    a+=(p.s.app||0)-(b.app||0); g+=(p.s.goal||0)-(b.goal||0); s+=(p.s.ast||0)-(b.ast||0);
    cs+=(p.s.cs||0)-(b.cs||0); sv+=(p.s.sv||0)-(b.sv||0);
  }
  return {apps:Math.max(0,a),goals:Math.max(0,g),asts:Math.max(0,s),cs:Math.max(0,cs),sv:Math.max(0,sv)};
}
function histBank(h,p){
  if(!h||!p||!p.s||!(h.ty===null||h.ty===undefined)) return;
  var b=h.s0||{app:0,goal:0,ast:0,cs:0,sv:0};
  h.apps=(h.apps||0)+Math.max(0,(p.s.app||0)-(b.app||0));
  h.goals=(h.goals||0)+Math.max(0,(p.s.goal||0)-(b.goal||0));
  h.asts=(h.asts||0)+Math.max(0,(p.s.ast||0)-(b.ast||0));
  h.cs=(h.cs||0)+Math.max(0,(p.s.cs||0)-(b.cs||0));
  h.sv=(h.sv||0)+Math.max(0,(p.s.sv||0)-(b.sv||0));
  h.s0={app:0,goal:0,ast:0,cs:0,sv:0};
}
function histClose(p,reason,year){
  if(!p||!p.history||!p.history.length) return null;
  var h=p.history[p.history.length-1];
  if(!(h.ty===null||h.ty===undefined)) return h;
  histBank(h,p);
  h.ty=year||((typeof G!=='undefined'&&G)?G.season:2024);
  if(!year&&typeof G!=='undefined'&&G&&G.date) h.tdate=G.date;
  h.reason=reason||h.reason||'계약 만료';
  h.s0=null;
  h.years=histYearsOf(h);
  return h;
}
function histPush(p,cid,reason,fdate){
  if(!p||!cid||!CLUBS[cid]) return null;
  if(!p.history) p.history=[];
  var h={fy:((typeof G!=='undefined'&&G)?G.season:2024),ty:null,years:'',club:CLUBS[cid].name,
    league:histLeagueName(leagueOfClub(cid)),apps:0,goals:0,asts:0,reason:reason||'현 소속',fee:0,
    s0:{app:0,goal:0,ast:0}};
  if(fdate) h.fdate=fdate;
  if(p.s) h.s0={app:p.s.app||0,goal:p.s.goal||0,ast:p.s.ast||0};
  h.years=histYearsOf(h);
  p.history.push(h);
  return h;
}
/* 소속 변경: 직전 구간을 사유와 함께 닫고 새 구간을 연다 */
function histMove(p,cid,reason,fee){
  if(!p||!cid||!CLUBS[cid]) return null;
  if(!p.history||!p.history.length) ensureHistory(p);
  var name=CLUBS[cid].name, last=p.history[p.history.length-1];
  if(last&&last.club===name&&(last.ty===null||last.ty===undefined)) return last;
  if(last){ histClose(p,reason||'이적'); if(fee) last.fee=fee; }
  p.joinedAt=G.date;
  p.transferListed=false;
  p.s={app:0,start:0,sub:0,goal:0,ast:0,rsum:0,rn:0,min:0,mom:0};
  return histPush(p,cid,'현 소속',G.date);
}
/* 스카우트 → 소속 선수 전환 시: 현재 구간을 실시간 집계로 인수 */
function histAdopt(p){
  if(!p||!p.history||!p.history.length||!p.s) return;
  var h=p.history[p.history.length-1];
  if(!h||!(h.ty===null||h.ty===undefined)) return;
  var curY=(typeof G!=='undefined'&&G)?G.season:2024;
  var len=curY-(h.fy||curY)+1;
  if(len>1){ h.apps=Math.max(0,Math.round((h.apps||0)*(len-1)/len));
    h.goals=Math.max(0,Math.round((h.goals||0)*(len-1)/len));
    h.asts=Math.max(0,Math.round((h.asts||0)*(len-1)/len)); }
  else { h.apps=0; h.goals=0; h.asts=0; }
  h.s0={app:0,goal:0,ast:0};
}
function ensureHistory(p){
  if(!p) return [];
  if(!p.history||!p.history.length){
    p.history=genCareer({nat:p.nat,age:p.age,pos:p.pos,ovr:p.ovr,cid:p.clubId||null,fa:!p.clubId,live:true,
      region:p.clubId?regionOfLeague(leagueOfClub(p.clubId)):undefined},(typeof G!=='undefined'&&G)?G.season:undefined);
  }
  return p.history;
}
function histNormalize(list){
  if(!list) return 0;
  var i,h,ch=0,yv,p0;
  for(i=0;i<list.length;i++){
    h=list[i];
    if(!h||typeof h!=='object'){ list.splice(i,1); i--; ch++; continue; }
    if(h.fy===undefined||h.fy===null){
      if(h.years&&/^\d{4}/.test(h.years)){
        p0=String(h.years).split('~');
        h.fy=+p0[0]||0; h.ty=(p0[1]&&/^\d{4}/.test(p0[1]))?+p0[1]:null;
      } else { h.fy=2024; h.ty=null; }
      ch++;
    }
    if(h.ty===undefined) h.ty=null;
    if(h.apps===undefined) h.apps=0;
    if(h.goals===undefined) h.goals=0;
    if(h.asts===undefined) h.asts=0;
    if(h.reason===undefined) h.reason=(h.note||'');
    if(h.fee===undefined) h.fee=0;
    yv=histYearsOf(h);
    if(h.years!==yv){ h.years=yv; ch++; }
  }
  return ch;
}

/* ---------- new game ---------- */
function mkPlayer(id,name,nat,age,pos,cid,status,until,salary,value,fee,ovr,extra){
  var p={id:id,name:name,nat:nat,age:age,pos:pos,clubId:cid,status:status,until:until,salary:salary,value:value,fee:fee,
    ovr:ovr,pot:ovr+ri(0,6),form:ri(58,78),fit:ri(88,100),mor:ri(58,80),injury:0,captain:false,loanFrom:null,loanUntil:null,
    pers:pick(['강경','유연','급함','충성','야심']),trust:ri(52,72),injHistory:[],promise:null,reqTransfer:false,
    lastComplain:null,rival:false,bench:0,recent:[],asked:0,history:[],
    s:{app:0,start:0,sub:0,goal:0,ast:0,min:0,rsum:0,rn:0,mom:0},
    care:{app:0,goal:0,ast:0,seasons:1}};
  if(extra){for(var k in extra) if(has(extra,k)) p[k]=extra[k];}
  if(!p.history||!p.history.length){
    p.history=genCareer({nat:nat,age:age,pos:pos,ovr:ovr,cid:cid||null,fa:(status==='FA'||!cid),live:true},
      (typeof G!=='undefined'&&G)?G.season:undefined);
  }
  return p;
}
function newGame(startYear,agName,setupDone,ownerArg,skipSave){
  var sy=(startYear&&+startYear>=2020&&+startYear<=2035)?(+startYear):2024;
  var nm=(agName&&String(agName).trim())?String(agName).trim():'스타 에이전시';
  var g={v:APP_V,date:sy+'-01-01',season:sy,
    agency:{name:nm,owner:(ownerArg||''),rep:1,pts:0,cash:20000000,branches:{},trips:{}},
    trust:{clubs:{}},cal:{played:0},members:{},leagues:{},cup:{},cont:{},winter:null,
    players:[],scouts:[],mails:[],news:[],feed:[],tests:[],pending:[],trophies:[],finalTables:{},
    cid:1,mid:1,nid:1,lastScout:sy+'-01-01',tick:{matches:[],mails:[],news:[],events:[]},flags:{setupPending:!setupDone,agRefundV1:1}};
  var k,i;
  for(k in LEAGUES){ if(!has(LEAGUES,k)) continue;
    g.members[k]=LEAGUES[k].ids.slice();
    g.leagues[k]={round:0,order:shuffle(LEAGUES[k].ids.slice()),table:{}};
    for(i=0;i<LEAGUES[k].ids.length;i++) g.leagues[k].table[LEAGUES[k].ids[i]]=[0,0,0,0,0,0];
  }
  G=g;
  G.players=[];
  setupCups(); setupContinental(true); genScouts(14);
  catchUpAutumnLeagues(G,false);
  publish('feature',{topic:'open'});
  pushMail({from:'스카우트 팀',role:'에이전시 인턴',ic:'📋',
    subject:'개막 준비 완료 — 첫 영업을 시작하세요',
    body:['대표님, 사무소 세팅 끝났습니다. 자금은 2,000만 원, 소속 선수는 아직 0명입니다.',
      '스카우트 탭의 한국 명단에서 유망주·FA를 골라 에이전시 전속 계약(1~6년)을 제안해 보세요. 전속 계약에는 계약금이 듭니다.',
      '일본·아시아·유럽 등 해외 무대는 스카우트 탭의 [스카우트 망]에서 자본을 투자해 권역을 열면 접촉할 수 있습니다.'],
    kind:'note'});
  if(!skipSave) save();
}

/* ---------- save / load ---------- */
var BACKUP_KEY='pitch_agent_backup_v5';
function save(){
  try{
    if(!G) return;
    var s=JSON.stringify(G);
    localStorage.setItem(SAVE_KEY,s);
    if((G.players&&G.players.length>0)||!(G.flags&&G.flags.setupPending)||(G.mails&&G.mails.length>1)){
      localStorage.setItem(BACKUP_KEY,s);
    }
  }
  catch(e){ if(typeof console!=='undefined')console.warn('save failed',e); }
}
function manualSave(){
  try{
    if(!G) return;
    var s=JSON.stringify(G);
    localStorage.setItem(SAVE_KEY,s);
    localStorage.setItem(BACKUP_KEY,s);
    toast('💾 저장 완료 ('+dDot(G.date)+')');
  }catch(e){ toast('저장에 실패했습니다','err'); }
}
function exportSave(){
  try{
    if(!G) return;
    var s=JSON.stringify(G);
    var blob=new Blob([s],{type:'application/json;charset=utf-8'});
    var a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download='football-agent-save-'+(G.date||'save')+'.json';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function(){ URL.revokeObjectURL(a.href); },1000);
    toast('💾 세이브 파일을 내보냈습니다');
  }catch(e){ toast('세이브 내보내기에 실패했습니다','err'); }
}
function importSaveText(raw){
  try{
    var d=JSON.parse(raw);
    if(!d||typeof d!=='object'||!d.agency||!d.date||!dataOk(d)){
      toast('올바른 세이브 파일이 아닙니다','err'); return false;
    }
    var s=JSON.stringify(d);
    localStorage.setItem(SAVE_KEY,s);
    localStorage.setItem(BACKUP_KEY,s);
    toast('📂 세이브를 불러왔습니다! 새로고침합니다');
    setTimeout(function(){ location.reload(); },350);
    return true;
  }catch(e){ toast('세이브 파일 읽기에 실패했습니다','err'); return false; }
}
function dataOk(d){
  var i,ids;
  if(!d.members) return false;
  for(i=0;i<LEAGUE_DEF.length;i++){
    ids=d.members[LEAGUE_DEF[i].id];
    if(ids===undefined||ids===null) return false;
  }
  return true;
}
/* 기존 세이브 마이그레이션 — 새로 추가된 리그·순위표·권역을 안전하게 보충 */
function migrateWorld(d){
  var i,j,lgId,def,ids,cid,st,keep,seen,changed=false,stIds;
  if(!d.members) d.members={};
  if(!d.leagues) d.leagues={};
  if(!d.agency) d.agency={name:'스타 에이전시',owner:'',rep:1,pts:0,cash:20000000};
  if(typeof d.agency.owner==='undefined') d.agency.owner='';
  if(!d.agency.branches) d.agency.branches={};
  if(!d.agency.trips) d.agency.trips={};
  if(!d.scouts) d.scouts=[];
  seen={};
  for(i=0;i<LEAGUE_DEF.length;i++){
    def=LEAGUE_DEF[i]; lgId=def.id;
    ids=d.members[lgId];
    keep=[];
    if(ids&&ids.length){
      for(j=0;j<ids.length;j++){ cid=ids[j]; if(CLUBS[cid]&&!seen[cid]){ keep.push(cid); seen[cid]=1; } }
    } else changed=true;
    for(j=0;j<def.clubs.length;j++){ cid=lgId+'_'+j; if(CLUBS[cid]&&!seen[cid]){ keep.push(cid); seen[cid]=1; changed=true; } }
    d.members[lgId]=keep;
    st=d.leagues[lgId];
    if(!st){ st={round:0,order:shuffle(keep.slice()),table:{}}; d.leagues[lgId]=st; changed=true; }
    if(!st.table) st.table={};
    var okOrder=(st.order&&st.order.length===keep.length);
    if(okOrder){ for(j=0;j<st.order.length;j++){ if(keep.indexOf(st.order[j])<0){ okOrder=false; break; } } }
    if(!okOrder) st.order=shuffle(keep.slice());
    for(j=0;j<keep.length;j++){ cid=keep[j]; if(!st.table[cid]){ st.table[cid]=[0,0,0,0,0,0]; changed=true; } }
    stIds=[];
    for(cid in st.table){ if(has(st.table,cid)&&keep.indexOf(cid)<0) stIds.push(cid); }
    for(j=0;j<stIds.length;j++) delete st.table[stIds[j]];
  }
  return changed;
}
function normalizeSave(d){
  var i,p,s;
  for(i=0;i<d.players.length;i++){
    p=d.players[i];
    if(p.trust===undefined||p.trust===null) p.trust=55;
    if(!p.pers) p.pers='유연';
    if(!p.injHistory) p.injHistory=[];
    if(p.reqTransfer===undefined) p.reqTransfer=false;
    if(!p.recent) p.recent=[];
    if(!p.care) p.care={app:0,goal:0,ast:0,seasons:1};
    if(!p.s) p.s={app:0,start:0,sub:0,goal:0,ast:0,min:0,rsum:0,rn:0,mom:0};
    if(p.s.mom===undefined) p.s.mom=0;
    if(p.pot===undefined) p.pot=p.ovr;
    if(p.fee===undefined) p.fee=0.06;
    if(p.captain===undefined) p.captain=false;
    if(!p.agUntil) p.agUntil=addYears(d.date,2);
    if(!p.agYears) p.agYears=2;
    if(p.clubId&&CLUBS[p.clubId]&&(CLUBS[p.clubId].tier||4)>=5&&p.salary>0){ p.salary=0; d.__mig=1; }
    /* 커리어 이력이 없는 기존 세이부 — 안전하게 과거 이력 보충 */
    if(!p.history||!p.history.length){
      p.history=genCareer({nat:p.nat,age:p.age,pos:p.pos,ovr:p.ovr,cid:p.clubId||null,fa:!p.clubId,live:true,
        region:p.clubId?regionOfLeague(leagueOfClub(p.clubId)):undefined},d.season);
      d.__mig=1;
    } else if(histNormalize(p.history)) d.__mig=1;
    /* 이적 직후 이전 팀 시즌 기록이 남아있는 기존 세이브 보정 */
    if(p.history&&p.history.length){
      var lh=p.history[p.history.length-1];
      if(lh&&(lh.ty===null||lh.ty===undefined)&&lh.s0&&lh.s0.app>0){
        p.s.app=Math.max(0,(p.s.app||0)-lh.s0.app);
        p.s.goal=Math.max(0,(p.s.goal||0)-(lh.s0.goal||0));
        p.s.ast=Math.max(0,(p.s.ast||0)-(lh.s0.ast||0));
        if(p.s.app===0){ p.s.start=0; p.s.sub=0; p.s.rsum=0; p.s.rn=0; p.s.min=0; p.s.mom=0; }
        lh.s0={app:0,goal:0,ast:0};
        d.__mig=1;
      }
    }
  }
  if(!d.agency) d.agency={name:'스타 에이전시',owner:'',rep:1,pts:0,cash:20000000};
  if(typeof d.agency.owner==='undefined') d.agency.owner='';
  if(typeof d.agency.cash!=='number'||isNaN(d.agency.cash)){ d.agency.cash=20000000; d.__mig=1; }
  if(!d.agency.branches) d.agency.branches={};
  if(!d.agency.trips) d.agency.trips={};
  if(!d.flags) d.flags={};
  if(d.news&&d.news.length){
    for(i=0;i<d.news.length;i++){
      var na=d.news[i];
      if(na&&na.clubId&&CLUBS[na.clubId]&&na.headline&&na.headline.indexOf(na.clubId+', ')===0){
        na.headline=CLUBS[na.clubId].name+na.headline.slice(na.clubId.length);
        d.__mig=1;
      }
    }
  }
  if(!d.flags.awardsBackfillV1){
    var ai, aj, ap, ah, yrs2;
    var allLists=[d.players||[],d.scouts||[]];
    for(ai=0;ai<allLists.length;ai++){
      for(aj=0;aj<allLists[ai].length;aj++){
        ap=allLists[ai][aj];
        if(!ap||!ap.history) continue;
        for(var hk=0;hk<ap.history.length;hk++){
          ah=ap.history[hk];
          if(!ah||ah.ty===null||ah.ty===undefined) continue;
          if(/고교|U리그|대학/.test(ah.league||'')) continue;
          if(!ah.awards) ah.awards=[];
          if(!ah.awards.length){
            yrs2=Math.max(1,(ah.ty||ah.fy||2024)-(ah.fy||2024)+1);
            ah.awards=genPastAwards(ap.pos||'CM',ap.ovr||55,{apps:ah.apps||0,goals:ah.goals||0,asts:ah.asts||0},2,yrs2,22);
          }
        }
      }
    }
    d.flags.awardsBackfillV1=1; d.__mig=1;
  }
      if(!d.flags.agRefundV1){
    var rf=0, ri2, rp, rovr, ry;
    for(ri2=0;ri2<d.players.length;ri2++){
      rp=d.players[ri2]; rovr=(rp&&rp.ovr)||50; ry=(rp&&rp.agYears)||2;
      rf+=Math.round((800000+Math.max(0,(rovr-40))*180000)*ry/1000000)*1000000;
    }
    if(rf>0){ d.agency.cash=(d.agency.cash||0)+rf; }
    d.flags.agRefundV1=1; d.__mig=1;
  }
  if(d.members){
    var mLg, mArr, mi2, mCid;
    for(mLg in d.members){
      if(!has(d.members,mLg)||!LEAGUES[mLg]) continue;
      mArr=d.members[mLg];
      for(mi2=0;mi2<mArr.length;mi2++){
        mCid=mArr[mi2];
        if(CLUBS[mCid]){ CLUBS[mCid].league=mLg; CLUBS[mCid].leagueName=LEAGUES[mLg].name; }
      }
    }
  }
  if(d.players){
    for(i=0;i<d.players.length;i++){
      p=d.players[i];
      if(p&&p.clubId&&CLUBS[p.clubId]&&p.until&&!p.contractEnd){
        p.contractEnd=p.until+(isAutumnClub(p.clubId)?'-06-30':'-12-31');
        d.__mig=1;
      }
    }
  }
  if(d.scouts){
    for(i=0;i<d.scouts.length;i++){
      s=d.scouts[i];
      if(s.fa===undefined) s.fa=!s.clubId;
      if(!s.until) s.until=s.fa?0:(d.season+2);
      var scClub=s.clubId?CLUBS[s.clubId]:null;
      var scTier=scClub?(scClub.tier||4):4;
      if(scClub&&scTier===6&&(s.age<17||s.age>19)){
        s.age=ri(17,19); s.history=null; d.__mig=1;
      } else if(scClub&&scTier===5&&(s.age<19||s.age>23)){
        s.age=ri(19,23); s.history=null; d.__mig=1;
      }
      if(scClub&&scTier===5&&s.ovr>43){
        s.ovr=ri(32,42); s.pot=clamp(Math.max(s.pot||0,s.ovr+ri(8,22)),s.ovr,82); s.history=null; d.__mig=1;
      } else if(scClub&&scTier===6&&s.ovr>37){
        s.ovr=ri(26,36); s.pot=clamp(Math.max(s.pot||0,s.ovr+ri(10,26)),s.ovr,82); s.history=null; d.__mig=1;
      } else if(scClub&&scTier===4&&s.ovr>46){
        s.ovr=ri(35,44); s.pot=clamp(Math.max(s.pot||0,s.ovr+ri(4,14)),s.ovr,78); s.history=null; d.__mig=1;
      } else if(scClub&&scTier===3&&s.ovr>52){
        s.ovr=ri(40,50); s.pot=clamp(Math.max(s.pot||0,s.ovr+ri(4,14)),s.ovr,80); s.history=null; d.__mig=1;
      } else if(scClub&&scTier===2&&s.region!=='eur'&&s.ovr>60){
        s.ovr=ri(45,58); s.pot=clamp(Math.max(s.pot||0,s.ovr+ri(4,14)),s.ovr,82); s.history=null; d.__mig=1;
      } else if(scClub&&scTier===1&&!/^(eng1|esp1|ger1|ita1|fra1)$/.test(scClub.league||'')&&s.ovr>72){
        var c1=(s.region==='eur'||s.region==='sa'||s.region==='arb')?74:68;
        if(s.ovr>c1){ s.ovr=ri(Math.max(48,c1-14),c1); s.pot=clamp(Math.max(s.pot||0,s.ovr+ri(4,14)),s.ovr,84); s.history=null; d.__mig=1; }
      } else if(s.fa&&s.region!=='eur'&&s.ovr>72){
        s.ovr=ri(50,68); s.pot=clamp(Math.max(s.pot||0,s.ovr+ri(4,12)),s.ovr,80); s.history=null; d.__mig=1;
      }
      if(s.fa&&s.region==='kr'&&s.nat!=='KR'&&s.history&&s.history.length){
        var lh=s.history[s.history.length-1];
        if(lh&&!/한1|한2|한3|한4/.test(lh.league||'')){ s.history=null; d.__mig=1; }
      }
      if(s.fa&&s.ovr>=70&&s.history&&s.history.length){
        var lh2=s.history[s.history.length-1];
        if(lh2&&/(3부|4부|K3|K4|한3|한4)/.test(lh2.league||'')){ s.history=null; d.__mig=1; }
      }
      if(!s.history||!s.history.length){
        s.history=genCareer({nat:s.nat,age:s.age,pos:s.pos,ovr:s.ovr,cid:s.clubId||null,fa:!!s.fa,
          region:s.region},d.season);
        d.__mig=1;
      } else if(histNormalize(s.history)) d.__mig=1;
    }
  }
  if(!d.tick) d.tick={matches:[],mails:[],news:[],events:[]};
}
function loadGame(){
  var keys=[SAVE_KEY,BACKUP_KEY], ki, raw, d;
  for(ki=0;ki<keys.length;ki++){
    try{
      raw=localStorage.getItem(keys[ki]);
      if(!raw) continue;
      d=JSON.parse(raw);
      if(!d||!d.date||!d.players||!d.leagues||!d.cont) continue;
      if(!d.v) d.v=APP_V;
      if(!d.pending) d.pending=[];
      if(!d.tests) d.tests=[];
      if(!d.finalTables) d.finalTables={};
      if(!d.trophies) d.trophies=[];
      if(!d.tick) d.tick={matches:[],mails:[],news:[],events:[]};
      if(!d.flags) d.flags={};
      if(!d.members) d.members={};
      if(!d.trust) d.trust={clubs:{}};
      if(!d.trust.clubs) d.trust.clubs={};
      if(!dataOk(d)){ d.members=d.members||{}; }
      try{ normalizeSave(d); }catch(e1){ if(typeof console!=='undefined')console.warn('normalizeSave',e1); }
      try{ if(migrateWorld(d)) d.__mig=1; }catch(e2){ if(typeof console!=='undefined')console.warn('migrateWorld',e2); }
      try{ if(catchUpAutumnLeagues(d,true)) d.__mig=1; }catch(e3){ if(typeof console!=='undefined')console.warn('catchUpAutumn',e3); }
      if(ki===1) d.__mig=1;
      return d;
    }catch(e){ if(typeof console!=='undefined')console.warn('load failed',keys[ki],e); }
  }
  return null;
}

/* ---------- cups / acl / winter setup ---------- */
function buildCupPool(def){
  var pool=[], i, lg;
  for(i=0;i<def.leagues.length;i++){
    lg=def.leagues[i];
    if(G.members[lg]) pool=pool.concat(G.members[lg]);
  }
  return pool;
}
function populateQualifiedCup(cup,def){
  var qual=[], seen={}, qi, qcup, pool=buildCupPool(def), rest=[], ri;
  if(def.qualCups){
    for(qi=0;qi<def.qualCups.length;qi++){
      qcup=G.cup&&G.cup[def.qualCups[qi]];
      if(qcup&&qcup.winner&&!seen[qcup.winner]){ qual.push(qcup.winner); seen[qcup.winner]=1; }
    }
  }
  pool=shuffle(pool);
  for(ri=0;ri<pool.length;ri++){
    if(!seen[pool[ri]]){ rest.push(pool[ri]); seen[pool[ri]]=1; }
  }
  var sz=cup.sz||32;
  var alive=qual.concat(rest).slice(0,sz);
  while(alive.length<sz&&pool.length){ alive.push(pool[alive.length%pool.length]); }
  cup.alive=shuffle(alive);
  cup.pendingQual=false;
}
function buildCupBranch(def){
  var yr=G.season, pool=buildCupPool(def), i;
  var sz=(def.qualCups||pool.length>=32)?32:(pool.length>=16?16:8);
  var pendingQual=!!(def.qualCups&&def.qualCups.length);
  var alive=pendingQual?[]:shuffle(pool).slice(0,sz);
  if(!pendingQual){ while(alive.length<sz&&pool.length){ alive.push(pool[alive.length%pool.length]); } }
  var rounds=(sz===32?5:(sz===16?4:3));
  var isLc=/_lc$|_tr$|_sc$/.test(def.id);
  var sched=def.dates?def.dates.slice():(isLc&&(def.conf==='EUR'||def.conf==='ARB')
    ? ['01-08','01-22','02-06','02-20','03-14']
    : ((def.conf==='EUR'||def.conf==='ARB')
      ? ['01-16','02-14','03-18','04-19','05-20']
      : ['04-12','06-14','08-16','09-20','11-14']));
  if(def.id==='jp'&&!def.dates) sched=['04-21','06-23','08-25','09-29','11-22'];
  if(def.id==='jp_lc'&&!def.dates) sched=['04-08','05-20','07-08','09-02','10-25'];
  var ch=0; for(i=0;i<def.id.length;i++) ch=(ch*31+def.id.charCodeAt(i))%997;
  var off=(ch%19)-8; /* -8 ~ +10일 대회별 고유 분산 */
  var ds=sched.slice(Math.max(0,sched.length-rounds)).map(function(m,idx){
    var d0=yr+'-'+m;
    var extra=(idx===rounds-1)?((ch%7)-3):0; /* 결승은 추가로 -3~+3일 더 분산 */
    var d1=addDays(d0,off+extra);
    if(d1.slice(0,4)!==String(yr)) d1=(d1<yr+'-01-01')?(yr+'-01-05'):(yr+'-12-24');
    return d1;
  });
  if(rounds>ds.length){ rounds=ds.length; }
  return {id:def.id,name:def.name,alive:alive,sz:sz,pendingQual:pendingQual,r:0,winner:null,dates:ds,results:[]};
}
function setupCups(){
  var i, def;
  G.cup={};
  for(i=0;i<NATIONAL_CUPS.length;i++){
    def=NATIONAL_CUPS[i];
    G.cup[def.id]=buildCupBranch(def);
  }
}
function cupDefById(id){
  var i;
  for(i=0;i<NATIONAL_CUPS.length;i++) if(NATIONAL_CUPS[i].id===id) return NATIONAL_CUPS[i];
  return null;
}
function migrateCups(){
  var i, def, cup, added=0;
  if(!G.cup) G.cup={};
  if(G.cup.jp_q){ delete G.cup.jp_q; added++; }
  for(i=0;i<NATIONAL_CUPS.length;i++){
    def=NATIONAL_CUPS[i];
    if(G.cup[def.id]) continue;
    cup=buildCupBranch(def);
    G.cup[def.id]=cup;
    added++;
    G.__catchUp=1;
    while(cup.r<cup.dates.length&&cup.dates[cup.r]<=G.date){
      if(cup.pendingQual&&(!cup.alive||!cup.alive.length)) populateQualifiedCup(cup,def);
      cup.results=cup.results||[];
      simBracketRound(cup,cup.name,{},true);
    }
    delete G.__catchUp;
  }
  return added;
}
function topClubs(lgId,n){
  var st=G.leagues[lgId], ids=G.members[lgId].slice();
  ids.sort(function(a,b){
    var pa=pts(st.table[a]), pb=pts(st.table[b]);
    if(pb!==pa) return pb-pa;
    var da=st.table[a][4]-st.table[a][5], db=st.table[b][4]-st.table[b][5];
    if(db!==da) return db-da;
    return CLUBS[b].str-CLUBS[a].str;
  });
  return ids.slice(0,n);
}
function topClubsByStr(lgId,n){
  var ids=G.members[lgId].slice();
  ids.sort(function(a,b){return CLUBS[b].str-CLUBS[a].str;});
  return ids.slice(0,n);
}
function faCupWinnerForLeague(lgId){
  if(!G.prevCupWinners||typeof NATIONAL_CUPS==='undefined') return null;
  var i, cup;
  for(i=0;i<NATIONAL_CUPS.length;i++){
    cup=NATIONAL_CUPS[i];
    if(/_(lc|tr|ch|q)$|_q_/.test(cup.id)) continue; // 리그컵·하부컵·예선컵 제외, 자국 FA컵만
    if(cup.leagues&&cup.leagues.indexOf(lgId)>=0&&G.prevCupWinners[cup.id]){
      return G.prevCupWinners[cup.id];
    }
  }
  return null;
}
/* ---------- 대륙 대항전: 리그 페이즈 + 녹아웃 ----------
   · 리그 페이즈(lp) 대회: 36·24팀이 라운드마다 1경기씩(스위스식 근접 성적 매칭) 쌓고
     1~8위는 16강 직행, 9~24위는 플레이오프, 나머지는 탈락한다.
   · dates(MM-DD)는 대회 시작 연도를 기준으로 실제 날짜로 펼친다 — 해를 넘기는 1월 라운드도 이어진다.
   · 기존 세이브의 예전 토너먼트(br.format 없음)는 그대로 완주시키고, 다음 대회부터 새 형식으로 만든다. */
function contSize(def){
  if(def.size) return def.size;
  var s=0,i;
  for(i=0;i<(def.slots||[]).length;i++) s+=(def.slots[i][1]||0);
  return s||8;
}
/* 리그 페이즈 뒤 바로 올라가는 팀 수 — R16 대진이면 16팀, 8강 대진이거나 플레이오프가 있으면 8팀 직행 */
function contDefOf(id){
  for(var i=0;i<CONTINENTALS.length;i++) if(CONTINENTALS[i].id===id) return CONTINENTALS[i];
  return null;
}
function contDirectN(def){
  var k=(def.ko||[])[0];
  if(k==='R16') return Math.min(16,contSize(def));
  return 8;
}
/* N년 주기 대회(클럽 월드컵) — 개최 연도(% N === 1)의 경기만 인정한다 */
function contDue(def,firstDate){
  if(!def.every) return true;
  var y=+String(firstDate).slice(0,4);
  return ((y%def.every)+def.every)%def.every===1;
}
/* 전년도 대륙 대항전 우승 구단이 그 리그에 남아 있으면 우선 선발 후보로 */
function contRecentChamp(lg){
  var i,t;
  for(i=G.trophies.length-1;i>=0;i--){
    t=G.trophies[i];
    if(!t||!t.comp||!t.club||!CLUBS[t.club]) continue;
    if(t.year<G.season-1) break;
    if(!isContinentalComp(t.comp)) continue;
    if(leagueOfClub(t.club)!==lg) continue;
    return t.club;
  }
  return null;
}
function contAllowCup(def){
  return def.id==='uel'||def.id==='uecl'||def.id==='acl2'||def.id==='acgl'||def.id==='concacaf'||def.id==='caf'||def.id==='lib';
}
/* MM-DD 목록을 시작 연도부터 실제 날짜로 펼친다 (날짜가 줄어들면 다음 해) */
function contAbsDates(def,baseY){
  var out=[],arr=def.dates||[],i,d;
  for(i=0;i<arr.length;i++){
    if(i===0) d=baseY+'-'+arr[i];
    else {
      var py=+out[i-1].slice(0,4);
      d=py+'-'+arr[i];
      if(arr[i]<arr[i-1]) d=(py+1)+'-'+arr[i];
    }
    out.push(d);
  }
  return out;
}
/* ref 이후에 시작하는 다음 대회 일정 */
function nextContDates(def,ref){
  var y=+String(ref).slice(0,4), d=contAbsDates(def,y), i;
  for(i=0;i<3;i++){
    if(d[0]>=ref) return d;
    d=contAbsDates(def,y+1+i);
  }
  return d;
}
/* ref가 들어 있는(진행 중이거나 막 끝난) 대회 일정 */
function currentContDates(def,ref){
  var y=+String(ref).slice(0,4), d, i;
  for(i=0;i<3;i++){
    d=contAbsDates(def,y-i);
    if(d[0]<=ref) return d;
  }
  return contAbsDates(def,y+1);
}
/* 출전 후보 — 지난 시즌 최종 순위를 우선하고, 이적·승강으로 빠진 구단은 현재 순위로 채운다 */
function contPoolFor(lg){
  var out=[],seen={},i,c,ft=G.finalTables?G.finalTables[lg]:null;
  if(ft){
    for(i=0;i<ft.length;i++){
      c=ft[i];
      if(!CLUBS[c]||seen[c]||leagueOfClub(c)!==lg) continue;
      seen[c]=1; out.push(c);
    }
  }
  var cur=standings(lg);
  for(i=0;i<cur.length;i++){ if(!seen[cur[i]]){ seen[cur[i]]=1; out.push(cur[i]); } }
  return out;
}
function contBracketOrder(teams){
  var out=[],n=teams.length,i;
  for(i=0;i<Math.floor(n/2);i++){ out.push(teams[i],teams[n-1-i]); }
  if(n%2===1) out.push(teams[Math.floor(n/2)]);
  return out;
}
function contMarkUsed(br,used){
  if(!br||!br.teams) return used;
  for(var i=0;i<br.teams.length;i++) used[br.teams[i]]=1;
  return used;
}
var CONT_TITLE_SEEDS={
  ucl:['ucl','uel'],
  uel:['uecl'],
  acle:['acle','acl2'],
  acl2:['acgl'],
  concacaf:['concacaf'],
  caf:['caf'],
  lib:['lib']
};
function buildContEdition(def,dates,usedTeams){
  var si,lg,n,pool,picked,teams=[],j,cand,guard=0,si2=0,i;
  var size=contSize(def), used=usedTeams||{};
  var seedIds=CONT_TITLE_SEEDS[def.id]||[];
  if(G.prevContWinners){
    for(i=0;i<seedIds.length&&teams.length<size;i++){
      var scid=G.prevContWinners[seedIds[i]];
      if(scid&&CLUBS[scid]&&!used[scid]&&teams.indexOf(scid)<0){
        teams.push(scid);
        used[scid]=1;
      }
    }
  }
  for(si=0;si<def.slots.length&&teams.length<size;si++){
    lg=def.slots[si][0]; n=def.slots[si][1];
    if(!n||!G.members[lg]) continue;
    pool=contPoolFor(lg);
    picked=[];
    if(def.champs&&n>0){
      var champ=contRecentChamp(lg);
      if(champ&&CLUBS[champ]&&!used[champ]&&teams.indexOf(champ)<0){ picked.push(champ); used[champ]=1; }
    }
    if(contAllowCup(def)&&n>0){
      var cw=faCupWinnerForLeague(lg);
      if(cw&&CLUBS[cw]&&!used[cw]&&teams.indexOf(cw)<0){ picked.push(cw); used[cw]=1; }
    }
    for(j=0;j<pool.length&&picked.length<n;j++){
      if(!used[pool[j]]){ picked.push(pool[j]); used[pool[j]]=1; }
    }
    if(picked.length>n) picked=picked.slice(0,n);
    teams=teams.concat(picked);
  }
  /* 슬롯이 모자라면(리그 편성 변동) 슬롯 리그 전체에서 차순위로 채운다 */
  while(teams.length<size&&guard++<240){
    lg=def.slots[si2%def.slots.length][0]; si2++;
    if(!G.members[lg]) continue;
    pool=contPoolFor(lg); cand=null;
    for(j=0;j<pool.length;j++){ if(!used[pool[j]]){ cand=pool[j]; break; } }
    if(!cand) continue;
    used[cand]=1; teams.push(cand);
  }
  teams=teams.slice(0,size);
  var br={id:def.id,name:def.name,short:def.short,format:def.lp?'lp':'ko',
    dates:dates.slice(),teams:teams.slice(),alive:[],r:0,winner:null,results:[],awarded:0};
  if(br.format==='lp'){
    br.lpRounds=def.lp; br.koStages=(def.ko||[]).slice();
    br.round=0; br.tbl={}; br.played={}; br.phase='LP';
    for(i=0;i<teams.length;i++) br.tbl[teams[i]]=[0,0,0,0,0,0];
  } else {
    br.alive=contBracketOrder(teams);
    br.phase=(def.ko&&def.ko[0])||'KO';
  }
  return br;
}
function setupContinental(first){
  var i,def,br,used={},dates,nb;
  if(!G.cont) G.cont={};
  for(i=0;i<CONTINENTALS.length;i++){
    if(CONTINENTALS[i].every) continue;   /* 세계 대회 참가 구단은 대륙 대회 중복 제한에서 빼둔다 */
    br=G.cont[CONTINENTALS[i].id];
    if(br&&!br.winner) contMarkUsed(br,used);
  }
  for(i=0;i<CONTINENTALS.length;i++){
    def=CONTINENTALS[i]; br=G.cont[def.id];
    if(br&&!br.winner) continue;          /* 진행 중인 대회는 건드리지 않는다 */
    if(br&&!first) continue;              /* 끝난 대회는 다음 대회 첫 경기일에 새로 만든다 */
    dates=first?currentContDates(def,G.date):nextContDates(def,G.date);
    if(!contDue(def,dates[0])) continue;  /* 클럽 월드컵은 개최 연도가 아니면 만들지 않는다 */
    if(!first&&G.date!==dates[0]) continue;
    nb=buildContEdition(def,dates,def.every?{}:used);
    G.cont[def.id]=nb;
    if(first){
      /* 새 게임 시작일까지 이미 치러진 라운드는 조용히 채워 둔다 (선수 기록·우승 공지 없음) */
      G.__catchUp=1;
      try{ while(!nb.winner&&nb.r<nb.dates.length&&nb.dates[nb.r]<=G.date) simContRound(nb); }
      finally{ delete G.__catchUp; }
    }
  }
}
/* 날짜가 된 대회의 이번 라운드를 치른다 */
function contTick(){
  var i,def,br,nd,res;
  if(!G.cont) G.cont={};
  for(i=0;i<CONTINENTALS.length;i++){
    def=CONTINENTALS[i]; br=G.cont[def.id];
    if(br&&br.winner){
      /* 구 세이브에서 이미 기록된 우승은 다시 주지 않는다 */
      if(br.awarded===undefined) br.awarded=1;
    }
    if(!br||br.winner){
      nd=nextContDates(def,G.date);          /* 다음 대회는 첫 경기일에 새로 만든다 */
      if(G.date!==nd[0]||!contDue(def,nd[0])) continue;
      br=G.cont[def.id]=buildContEdition(def,nd,def.every?{}:contRunningTeams(def.id));
    }
    if(br.winner) continue;
    if(br.format==='lp'||br.format==='ko'){
      if(br.r<br.dates.length&&G.date===br.dates[br.r]){
        simContRound(br);
        if(br.winner) awardContWinner(br);
      }
    } else if(br.dates){                     /* 구 세이브의 토너먼트 형식 — 그대로 완주 */
      var dd=br.dates, lastY=G.season+'-'+dd[dd.length-1];
      if(br.r<dd.length&&G.date===(G.season+'-'+dd[br.r])){
        res={};
        simBracketRound(br,br.name,res,false);
        if(br.winner) awardContWinner(br);
      } else if(br.r<dd.length&&lastY<G.date){
        /* 일정이 모두 지났는데 남아 있는 예전 세이브 — 조용히 마무리한다 */
        G.__catchUp=1;
        try{ while(br.r<dd.length&&!br.winner&&(G.season+'-'+dd[br.r])<G.date) simBracketRound(br,br.name,{},false); }
        finally{ delete G.__catchUp; }
        if(br.winner) awardContWinner(br);
      }
    }
  }
}
/* 같은 시즌에 이미 진행 중인 다른 대회 출전 구단 (한 구단이 두 대회에 나가지 않도록) */
function contRunningTeams(selfId){
  var used={},i,br;
  for(i=0;i<CONTINENTALS.length;i++){
    if(CONTINENTALS[i].id===selfId) continue;
    br=G.cont?G.cont[CONTINENTALS[i].id]:null;
    if(br&&!br.winner) contMarkUsed(br,used);
  }
  return used;
}
function migrateLeagues(){
  var i,lgId,lg,ids,j,added=0;
  if(!G.leagues) G.leagues={};
  if(!G.members) G.members={};
  for(i=0;i<LEAGUE_ORDER.length;i++){
    lgId=LEAGUE_ORDER[i]; lg=LEAGUES[lgId];
    if(!lg) continue;
    if(!G.members[lgId]){ G.members[lgId]=lg.ids.slice(); added++; }
    else {
      for(j=0;j<lg.ids.length;j++){
        var cidNew=lg.ids[j];
        if(!leagueOfClub(cidNew)){
          G.members[lgId].push(cidNew);
          if(G.leagues[lgId]&&G.leagues[lgId].table) G.leagues[lgId].table[cidNew]=[0,0,0,0,0,0];
          added++;
        }
      }
    }
    if(!G.leagues[lgId]){
      var tbl={}; ids=G.members[lgId];
      for(j=0;j<ids.length;j++) tbl[ids[j]]=[0,0,0,0,0,0];
      G.leagues[lgId]={table:tbl,round:0};
      added++;
    }
  }
  return added;
}
/* 기존 세이브에 없는 대륙 대항전만 새로 만든다 — 진행 중인 대회는 그대로 */
function migrateContinental(){
  var i,def,br,added=0,used={},dates;
  if(!G.cont) G.cont={};
  for(i=0;i<CONTINENTALS.length;i++){ if(!CONTINENTALS[i].every) contMarkUsed(G.cont[CONTINENTALS[i].id],used); }
  for(i=0;i<CONTINENTALS.length;i++){
    def=CONTINENTALS[i];
    if(G.cont[def.id]) continue;
    dates=currentContDates(def,G.date);
    if(!contDue(def,dates[0])) continue;
    br=buildContEdition(def,dates,def.every?{}:used);
    G.cont[def.id]=br;
    added++;
    /* 이미 지난 일정은 소리없이 채워 넣는다 (새로 추가된 대회가 시즌 중 하나 얼음이 되는 것 방지) */
    G.__catchUp=1;
    try{ while(!br.winner&&br.r<br.dates.length&&br.dates[br.r]<=G.date) simContRound(br); }
    finally{ delete G.__catchUp; }
    if(br.winner){
      G.trophies.push({year:G.season,comp:def.name,club:br.winner});
      addFeed('🌏',def.name+' 우승 — '+CLUBS[br.winner].name);
    }
  }
  return added;
}
function setupWinter(){
  var krT=standings('kr1').slice(0,8), jpT=standings('jp1').slice(0,8);
  G.winter={kr:{name:'코리아 박싱데이 시리즈',alive:krT.slice(),r:0,winner:null,country:'KR'},
            jp:{name:'재팬 박싱데이 시리즈',alive:jpT.slice(),r:0,winner:null,country:'JP'}};
}

/* ---------- table helpers ---------- */
function pts(row){return row[1]*3+row[2];}
function standings(lgId){
  var st=G.leagues[lgId], ids=G.members[lgId].slice();
  ids.sort(function(a,b){
    var ra=st.table[a]||[0,0,0,0,0,0], rb=st.table[b]||[0,0,0,0,0,0];
    var pa=pts(ra), pb=pts(rb);
    if(pb!==pa) return pb-pa;
    var da=ra[4]-ra[5], db=rb[4]-rb[5];
    if(db!==da) return db-da;
    if(rb[4]!==ra[4]) return rb[4]-ra[4];
    if(rb[1]!==ra[1]) return rb[1]-ra[1];
    if(ra[0]===0&&rb[0]===0) return CLUBS[b].str-CLUBS[a].str;
    return CLUBS[a].name.localeCompare(CLUBS[b].name);
  });
  return ids;
}

/* ---------- match simulation ---------- */
function poisson(l){var L=Math.exp(-l),k=0,p=1;do{k++;p*=Math.random();}while(p>L&&k<14);return k-1;}
function clubBoost(cid,isCup){
  var b=0,i,p,c=CLUBS[cid];
  if(!c) return 0;
  for(i=0;i<G.players.length;i++){
    p=G.players[i];
    if(p.clubId===cid&&p.status!=='FA'&&p.injury<=0){
      var d=p.ovr-c.str;
      if(!isCup&&d>=4) b+=d*0.28;
      else b+=d*0.05;
    }
  }
  return clamp(b,-3,isCup?3.0:12.0);
}
function playMatch(a,b,neutral){
  var ca=CLUBS[a], cb=CLUBS[b];
  if(!ca||!cb) return [1,1];
  var sa=ca.str+(neutral?0:2.2)+clubBoost(a,!!neutral);
  var sb=cb.str+clubBoost(b,!!neutral);
  var diff=sa-sb;
  var la=clamp(1.26*Math.exp(diff*0.098),0.18,4.4);
  var lb=clamp(1.10*Math.exp(-diff*0.098),0.15,4.4);
  return [Math.min(7,poisson(la)),Math.min(7,poisson(lb))];
}
function roundPairs(order,round){
  var arr=order.slice();
  if(arr.length%2===1) arr.push(null);
  var n=arr.length,per=n-1,r=round%per,out=[],i;
  var fixed=arr[0],rest=arr.slice(1),k=r%rest.length;
  var rot=rest.slice(k).concat(rest.slice(0,k));
  var line=[fixed].concat(rot);
  for(i=0;i<n/2;i++){
    var a=line[i],b=line[n-1-i];
    if(!a||!b) continue;
    if(Math.floor(round/per)%2===1){var t=a;a=b;b=t;}
    out.push([a,b]);
  }
  return out;
}
function recResult(res,cid,gf,ga,opp,home,comp){
  res[cid]={gf:gf,ga:ga,opp:opp,home:home,comp:comp};
}

/* ---------- one day ---------- */
var LAST_MATCH=false;
function advanceDays(n){
  var i;
  for(i=0;i<n;i++) advanceOne();
  save();
}
function isAutumnLeague(lgId){
  var lg=LEAGUES[lgId]; if(!lg) return false;
  if(isSchoolLeague(lgId)) return false;
  if(['irl1','irl2','nor1','swe1','fin1','isl1'].indexOf(lgId)>=0) return false;
  if(lg.conf==='EUR'||lg.conf==='JPN') return true;
  return ['ksa1','ksa2','uae1','qat1','irn1','aus1','nzl1','tha1','tha2','tha3','idn1','vie1','vie2','mys1','mys2','hkg1','ind1','mex1','eg1','za1','mar1','tun1','nga1','mw1'].indexOf(lgId)>=0;
}
function isAutumnClub(cid){
  if(!cid||!CLUBS[cid]) return false;
  return isAutumnLeague(CLUBS[cid].league);
}
function defaultContractYears(c,isRenew){
  var t=c?(c.tier||4):3;
  var isEng=!!(c&&c.league&&c.league.indexOf('eng')===0);
  if(t>=3&&!isEng) return chance(0.72)?1:2;
  return isRenew?ri(2,3):ri(2,4);
}
function calcContractEnd(cid,fromDate,years){
  var baseDate=fromDate||G.date, yr=+baseDate.slice(0,4), yrs=Math.max(1,Math.round(years||1));
  var aut=isAutumnClub(cid), sfx=aut?'-06-30':'-12-31', minDate=addDays(baseDate,180);
  var candYr=yr;
  while((candYr+sfx)<minDate) candYr++;
  /* 이미 해당 구단의 올 시즌 리그가 종료됐거나 남은 라운드가 2경기 이하이면 올해 만료 금지 → 최소 다음 시즌 말까지 연장 */
  var c=CLUBS[cid], st=c&&G.leagues[c.league];
  if(c&&st&&st.round>=leagueRounds(c.league)-2 && (candYr+sfx)===(G.season+sfx)){
    candYr++;
  }
  return (candYr+yrs-1)+sfx;
}
function contractEndOf(p){
  if(!p||!p.clubId) return '';
  if(p.contractEnd){
    if(isAutumnClub(p.clubId)&&p.contractEnd.slice(-6)==='-12-31') return p.contractEnd.slice(0,4)+'-06-30';
    return p.contractEnd;
  }
  return p.until?(p.until+(isAutumnClub(p.clubId)?'-06-30':'-12-31')):'';
}
function isSchoolLeague(lgId){ return !!(lgId&&(/(uni|hs)$/.test(lgId)||(LEAGUES[lgId]&&LEAGUES[lgId].tier===6))); }
function isSchoolClub(cOrId){ var c=(typeof cOrId==='string')?CLUBS[cOrId]:cOrId; return !!(c&&isSchoolLeague(c.league)); }
function isMilitaryClub(cOrId){ var c=(typeof cOrId==='string')?CLUBS[cOrId]:cOrId; return !!(c&&(c.id==='kr1_11'||c.name==='국군 체육단')); }
function canBosman(p){
  if(!p||!p.clubId||!CLUBS[p.clubId]||p.loanFrom||p.bosmanDeal) return false;
  if(isSchoolClub(p.clubId)) return false;
  var cEnd=contractEndOf(p); if(!cEnd) return false;
  var dLeft=diffDays(G.date,cEnd);
  return dLeft>0&&dLeft<=185;
}
function joinBosmanClub(p){
  var b=p.bosmanDeal; if(!b) return 0;
  var c=CLUBS[b.clubId]; if(!c){ p.bosmanDeal=null; return 0; }
  var oldC=p.clubId?CLUBS[p.clubId]:null;
  var feeRate=b.fee||p.fee||0.06;
  var comm=Math.round(b.salary*b.years*feeRate+(b.options&&b.options.bonus?b.salary*0.08:0));
  p.clubId=b.clubId; p.loanFrom=null; p.loanUntil=null; p.bosmanDeal=null;
  histMove(p,b.clubId,'보스만 이적',0);
  p.salary=b.salary; p.contractEnd=calcContractEnd(b.clubId,G.date,b.years); p.until=+p.contractEnd.slice(0,4); p.fee=feeRate;
  var rRole=b.role||defaultRoleOf(p,c);
  p.promisedRole=rRole; p.promisedUntil=addYears(G.date,1);
  p.status=rRole; refreshStatus(p);
  p.captain=false; p.reqTransfer=false; p.noRenew=false;
  p.mor=clamp(p.mor+12,10,100);
  var wiMove=windowInfoFor(b.clubId);
  p.noTransferUntil=(wiMove&&wiMove.open&&wiMove.close)?wiMove.close:addDays(G.date,45);
  G.agency.cash+=comm;
  addRep(16);
  G.tick.events.push(p.name+' → '+c.name+' 보스만 합류 완료 (수수료 +'+won(comm)+')');
  addFeed('🤝',p.name+' → '+c.name+' 보스만 공식 합류 (+'+won(comm)+')');
  publish('bosman_join',{playerId:p.id,from:oldC?oldC.name:'FA',to:c.name,toId:c.id,salary:b.salary,years:b.years,comm:comm});
  return comm;
}
function joinPendingMove(p){
  var pm=p.pendingMove; if(!pm) return 0;
  var c=CLUBS[pm.clubId]; if(!c){ p.pendingMove=null; return 0; }
  var oldC=p.clubId?CLUBS[p.clubId]:null;
  var feeRate=pm.fee||p.fee||0.06;
  p.pendingMove=null;
  p.pendingDeals=[]; p.decideAt='';
  var wiJoin=windowInfoFor(pm.clubId);
  p.noTransferUntil=(wiJoin&&wiJoin.open&&wiJoin.close)?wiJoin.close:addDays(G.date,45);
  if(pm.kind==='loan'){
    if(p.clubId) p.loanFrom=p.clubId;
    p.clubId=pm.clubId; p.salary=pm.salary;
    p.loanUntil=(pm.years&&pm.years<1)?addDays(G.date,180):addYears(G.date,1);
    histMove(p,pm.clubId,'임대',0);
    var lRole=pm.role||defaultRoleOf(p,c);
    p.promisedRole=lRole; p.promisedUntil=addYears(G.date,1);
    p.status=lRole; refreshStatus(p);
    var commL=Math.round(pm.salary*(feeRate||0.06)*0.5);
    G.agency.cash+=commL; addRep(12);
    G.tick.events.push(p.name+' → '+c.name+' 사전 합의 임대 합류 완료 (수수료 +'+won(commL)+')');
    addFeed('🤝',p.name+' → '+c.name+' 개장일 임대 합류 (+'+won(commL)+')');
    publish('loan',{playerId:p.id,from:oldC?oldC.name:'FA',to:c.name,toId:c.id,until:p.loanUntil,comm:commL});
    return commL;
  }
  var comm=Math.round((pm.transferFee||0)*0.08+pm.salary*pm.years*feeRate+(pm.options&&pm.options.bonus?pm.salary*0.08:0));
  p.clubId=pm.clubId; p.loanFrom=null; p.loanUntil=null;
  histMove(p,pm.clubId,'이적',pm.transferFee||0);
  p.salary=pm.salary; p.contractEnd=calcContractEnd(pm.clubId,G.date,pm.years); p.until=+p.contractEnd.slice(0,4); p.fee=feeRate;
  var tRole=pm.role||defaultRoleOf(p,c);
  p.promisedRole=tRole; p.promisedUntil=addYears(G.date,1);
  p.status=tRole; refreshStatus(p);
  p.captain=false; p.reqTransfer=false; p.noRenew=false;
  p.mor=clamp(p.mor+12,10,100);
  var wiMove=windowInfoFor(pm.clubId);
  p.noTransferUntil=(wiMove&&wiMove.open&&wiMove.close)?wiMove.close:addDays(G.date,45);
  G.agency.cash+=comm;
  addRep(20+((pm.transferFee||0)>300000000?18:0));
  G.tick.events.push(p.name+' → '+c.name+' 사전 합의 이적 합류 완료 (수수료 +'+won(comm)+')');
  addFeed('✍️',p.name+' → '+c.name+' 개장일 공식 합류 (+'+won(comm)+')');
  publish('transfer',{playerId:p.id,from:oldC?oldC.name:'FA',to:c.name,toId:c.id,fee:pm.transferFee||0,salary:pm.salary,years:pm.years,comm:comm});
  return comm;
}
function checkBosmanJoins(){
  for(var i=0;i<G.players.length;i++){
    var p=G.players[i];
    if(p.bosmanDeal&&p.bosmanDeal.joinDate&&G.date>=p.bosmanDeal.joinDate){
      joinBosmanClub(p);
    }
    if(p.pendingMove&&p.pendingMove.joinDate&&G.date>=p.pendingMove.joinDate){
      joinPendingMove(p);
    }
  }
}
function checkPendingDeals(){
  for(var i=0;i<G.players.length;i++){
    var p=G.players[i];
    if(p.pendingDeals&&p.pendingDeals.length&&p.decideAt&&G.date>=p.decideAt){
      resolvePlayerDeals(p,false);
    }
  }
}
function expireClubContracts(autumnMode){
  var i,p,yr=+G.date.slice(0,4),endD;
  for(i=0;i<G.players.length;i++){
    p=G.players[i];
    if(!p.clubId||!CLUBS[p.clubId]) continue;
    if(isAutumnClub(p.clubId)!==autumnMode) continue;
    endD=contractEndOf(p);
    if(endD&&endD<=G.date){
      if(p.bosmanDeal){ joinBosmanClub(p); continue; }
      addFeed('📄',p.name+' — 계약 만료, FA(자유계약) 공시');
      publish('release',{playerId:p.id,expired:true});
      histClose(p,'계약 만료',yr);
      p.clubId=null; p.loanFrom=null; p.loanUntil=null;
      p.status='FA'; p.salary=0; p.until=0; p.contractEnd='';
      refreshStatus(p);
    }
  }
}
function advanceOne(){
  var md;
  G.date=addDays(G.date,1);
  checkPendingDeals();
  checkBosmanJoins();
  md=G.date.slice(5);
  LAST_MATCH=false;
  if(md==='01-01') newSeason();
  dailyEvents();
  if(md==='05-26') endAutumnSeason();
  if(md==='06-30') expireClubContracts(true);
  if(md==='07-01') newAutumnSeason();
  if(md==='12-31'){ expireClubContracts(false); endSeason(); }
}
function advanceToNextMatch(){
  var guard=0, hasClub=false, i;
  for(i=0;i<G.players.length;i++){
    if(G.players[i].clubId&&CLUBS[G.players[i].clubId]){ hasClub=true; break; }
  }
  while(guard++<10){
    var mBefore=G.tick.matches.length;
    var mailBefore=G.tick.mails.length;
    var evBefore=G.tick.events.length;
    advanceOne();
    if(G.tick.matches.length>mBefore) break;
    if(G.tick.mails.length>mailBefore) break;
    if(G.tick.events.length>evBefore) break;
    if(LAST_MATCH&&!hasClub) break;
    var md=G.date.slice(5);
    if(md==='01-01'||md==='06-20') break;
  }
  save();
}
function clubPersonality(cid){
  var h=0,i;
  for(i=0;i<cid.length;i++) h=(h*31+cid.charCodeAt(i))%997;
  return h%3===0?'강경':(h%3===1?'유연':'급함');
}
function windowStatFor(late){
  var md=G.date.slice(5), yr=+G.date.slice(0,4);
  if(md>='06-20'&&md<='08-20') return {open:true,label:'여름 이적시장',close:yr+'-08-20'};
  if(md>='01-01'&&(late?md<='03-31':md<='01-31')) return {open:true,label:'겨울 이적시장',close:yr+(late?'-03-31':'-01-31')};
  var nx = (md>'08-20') ? ((yr+1)+'-01-01') : (yr+'-06-20');
  return {open:false,label:'이적시장 마감',close:null,next:nx};
}
/* 한국·캐나다·아일랜드는 겨울 시장을 3월까지 운용 */
function lateWindowClub(cid){
  if(!cid) return false;
  var c=CLUBS[cid]; if(!c) return false;
  if(c.conf==='KOR') return true;
  return ['can1','irl1','irl2'].indexOf(c.league)>=0;
}
function windowInfoFor(cid){ return windowStatFor(lateWindowClub(cid)); }
function windowInfo(){ return windowStatFor(true); }
function anyWindowOpen(){ return windowStatFor(true).open||windowStatFor(false).open; }
function dailyEvents(){
  var md=G.date.slice(5), yr=+G.date.slice(0,4), i;
  checkPromises(); checkRivalDeadlines(); agencyContractTick(); netTick();
  if(md.slice(-2)==='01') monthly();
  if(md==='06-20'||md==='01-01') addFeed('🪟',(md==='06-20'?'여름':'겨울')+' 이적시장 개장');
  if(md==='07-01'){ contractWarn(); summerFAWave(); }
  if(md==='12-20'&&!G.winter) setupWinter();
  // league match day (each league follows its own spring or autumn calendar)
  simLeagueDay();
  checkCups();
  checkContinental();
  checkWinter();
  resolvePending();
  expireTestInvites();
  resolveTests();
  dailyPlayerTick();
}
function monthly(){
  var i,p,inc=0;
  for(i=0;i<G.players.length;i++){
    p=G.players[i];
    if(p.clubId&&CLUBS[p.clubId]&&(CLUBS[p.clubId].tier||4)<5&&p.salary>0){ inc+=p.salary*p.fee/12; }
    var drift=rnd(-3,3.4);
    var mc=p.clubId?CLUBS[p.clubId]:null;
    /* 한국 리그 브라질 선수는 월간 컨디션도 완만하게 우상향(기복은 유지) */
    if(brKorFit(p,mc)) drift+=0.9;
    p.form=clamp(p.form+drift,35,99);
    p.mor=clamp(p.mor+rnd(-2,2.4)+(brKorFit(p,mc)?0.3:0),10,100);
    refreshStatus(p);
  }
  if(inc>0){
    G.agency.cash+=inc;
    addFeed('💰','월간 수수료 +'+won(inc));
    G.tick.events.push('월간 수수료 +'+won(inc));
  }
  var wage=monthlyBranchCost();
  if(wage>0){
    var paid=Math.min(wage,G.agency.cash);
    G.agency.cash-=paid;
    addFeed('🏢','지부 직원 월급 -'+won(paid));
    G.tick.events.push('지부 직원 월급 -'+won(paid));
    if(paid<wage){
      pushMail({from:'경리팀',role:'에이전시',ic:'🧾',subject:'[자금 경고] 지부 월급 미지급 '+won(wage-paid),
        body:['이번 달 지부 직원 월급은 '+won(wage)+'인데 자금이 부족해 '+won(paid)+'만 지급했습니다.',
          '미지급 '+won(wage-paid)+'. 지부를 철수하거나 수입을 늘리지 않으면 현지 직원이 떠납니다.',
          '스카우트 탭의 지부 관리에서 철수할 지부를 정할 수 있습니다.'],kind:'note'});
      addFeed('⚠️','지부 월급 미지급 '+won(wage-paid)+' — 자금 부족');
      G.tick.events.push('지부 월급 미지급 '+won(wage-paid));
    }
  }
  if(G.lastScout && diffDays(G.lastScout,G.date)>=30) genScouts(14);
  if(G.news.length>140) G.news.length=140;
}
function dailyPlayerTick(){
  var i,p,c;
  for(i=0;i<G.players.length;i++){
    p=G.players[i];
    p.fit=clamp(p.fit+3,20,100);
    if(p.injury>0){ p.injury--; if(p.injury===0){ addFeed('🏥',p.name+' 부상 복귀'); } }
    if(p.loanUntil && p.loanUntil<G.date){
      // loan ended -> return to parent club
      if(p.loanFrom){ addFeed('🔁',p.name+' 임대 종료 → '+CLUBS[p.loanFrom].name+' 복귀'); var backCid=p.loanFrom; p.clubId=p.loanFrom; p.loanFrom=null; p.loanUntil=null; histMove(p,backCid,'임대 복귀',0); }
    }
  }
}

/* ---------- match day ---------- */
var REAL_ROUNDS={
  kr1:38,kr2:39,kr3:28,kr4:24,kruni:18,krhs:20,
  jp1:38,jp2:38,jp3:38,jpfl:30,jp5:18,jp5_hok:14,jp5_toh:18,jp5_hsn:14,jp5_tok:14,jp5_kns:14,jp5_chg:18,jp5_shk:14,jp5_kyu:18,jpuni:22,jphs:18,
  eng1:38,eng2:46,eng3:46,eng4:46,esp1:38,esp2:42,esp3:38,ita1:38,ita2:38,ita3a:38,ita3b:38,ita3c:38,
  ger1:34,ger2:34,ger3:38,fra1:34,fra2:34,fra3:32,ned1:34,ned2:38,
  sui1:38,sui2:36,sco1:38,sco2:36,sco3:36,sco4:36,irl1:36,irl2:36,
  wal1:32,wal2n:30,wal2s:30,cze1:35,cze2:30,den1:32,nor1:30,fin1:27,swe1:30,cro1:36,srb1:37,hun1:33,aut1:32,
  usa1:34,can1:28,ksa1:34,ksa2:34,uae1:26,qat1:22,
  chn1:30,chn2:30,tha1:30,tha2:34,tha3:22,idn1:34,vie1:26,vie2:22,mys1:24,mys2:22,sgp1:24,hkg1:20,mac1:18,mdv1:18,twn1:21,twn2:14,mng1:18,mng2:18,myn1:22,gum1:14,aus1:26,nzl1:18,
  za1:30,eg1:34,mw1:30,bra1:38,bra2:38,arg1:27,arg2:36,uru1:30,chi1:30
};
function leagueRounds(lgId){
  if(has(REAL_ROUNDS,lgId)) return REAL_ROUNDS[lgId];
  var lg=LEAGUES[lgId];
  return Math.min(lg.size*2-2,38);
}
function clubLeagueRank(cid){
  var c=CLUBS[cid]; if(!c) return null;
  var st=G.leagues[c.league]; if(!st||!st.table) return null;
  var ids=standings(c.league), idx=ids.indexOf(cid);
  if(idx<0) return null;
  var n=ids.length, rank=idx+1;
  var L=LEAGUES[c.league];
  var relCut=(L&&L.down>0&&L.downTo&&L.downTo.length>0)?L.down:0;
  var inRel=relCut>0 && rank>(n-relCut) && st.round>=4;
  var pVal=pts(st.table[cid]||[0,0,0,0,0,0]);
  var safeId=relCut>0?ids[n-relCut-1]:null;
  var safePts=safeId?pts(st.table[safeId]||[0,0,0,0,0,0]):0;
  var gapSafe=relCut>0&&safeId?Math.max(0,safePts-pVal):0;
  return {rank:rank,total:n,pts:pVal,inRel:inRel,relCut:relCut,gapSafe:gapSafe,round:st.round,rounds:leagueRounds(c.league)};
}
function setOvr(p, nextOvr){
  if(!p) return 0;
  var prev=p.ovr;
  var nv=clamp(Math.round(nextOvr),25,99);
  p.ovr=nv;
  if(nv!==prev) p.ovrChg={dir:nv>prev?1:-1,at:G.date};
  return nv-prev;
}
function boostSeasonOvr(pl,amt,why){
  if(!pl||pl.ovr>=99) return;
  var inc=Math.min(amt,99-pl.ovr);
  if(inc<=0) return;
  setOvr(pl, pl.ovr+inc);
  if(typeof estValue==='function') pl.value=estValue(pl);
  addFeed('📈',pl.name+' '+why+' 보너스! OVR +'+inc+' ('+pl.ovr+')');
}
function checkLeagueRaceNews(){
  var i, p, st, ids, rounds, rem, gap, myClub={};
  for(i=0;i<G.players.length;i++){
    p=G.players[i];
    if(p.clubId&&CLUBS[p.clubId]){ myClub[CLUBS[p.clubId].league]=p; }
  }
  for(var lk in G.leagues){
    if(!has(G.leagues,lk)) continue;
    st=G.leagues[lk]; rounds=leagueRounds(lk); rem=rounds-st.round;
    if(st.round<6) continue;
    ids=standings(lk); if(ids.length<2) continue;
    var p0=pts(st.table[ids[0]]||[0,0,0,0,0,0]), p1=pts(st.table[ids[1]]||[0,0,0,0,0,0]);
    gap=p0-p1;
    var mp=myClub[lk]||null;
    // 우승 확정 즉시 커리어 기록 반영 (조기 우승 또는 최종전 종료)
    if((gap>rem*3 || rem<=0) && !st._champRecorded){
      st._champRecorded=true;
      var earlyChamps=playersAt(ids[0]);
      if(earlyChamps.length){
        addRep(10,'리그 우승'); addClubTrust(ids[0],6);
        for(var ei=0;ei<earlyChamps.length;ei++){
          if(!earlyChamps[ei].s||earlyChamps[ei].s.app<5) continue;
          histAwardPush(earlyChamps[ei],'🏆 '+G.season+' '+LEAGUES[lk].name+' 우승');
          boostSeasonOvr(earlyChamps[ei],1,'리그 우승');
        }
      }
    }
    // 조기 우승 확정 뉴스
    if(rem>0 && !st._earlyTitleDone && gap>rem*3){
      st._earlyTitleDone=true;
      if(mp||chance(0.25)){
        if(publish('early_title',{clubId:ids[0],rem:rem,gap:gap,pts:p0,playerId:mp&&mp.clubId===ids[0]?mp.id:null,playerName:mp&&mp.clubId===ids[0]?mp.name:null})){
          addFeed('🏆',CLUBS[ids[0]].name+' '+rem+'경기 남기고 조기 우승 확정!');
        }
      }
    } else if(rem>=1 && rem<=5 && !st._titleTightDone && gap<=2 && (mp||chance(0.22))){
      st._titleTightDone=true;
      var mpAny=(mp&&(mp.clubId===ids[0]||mp.clubId===ids[1]))?mp:null;
      publish('title_tight',{clubId:ids[0],runnerId:ids[1],rem:rem,gap:gap,pts0:p0,pts1:p1,playerId:mpAny?mpAny.id:null,playerName:mpAny?mpAny.name:null});
    } else if(rem>=1 && rem<=3 && !st._titleRaceDone && gap<=4 && (mp||chance(0.25))){
      st._titleRaceDone=true;
      publish('title_race',{clubId:ids[0],rem:rem,gap:gap,playerId:mp&&mp.clubId===ids[0]?mp.id:null,playerName:mp&&mp.clubId===ids[0]?mp.name:null});
    }
    if(rem>=1 && st.round>=Math.floor(rounds*0.65)){
      if(mp&&!st._relNewsDone){
        var rk=clubLeagueRank(mp.clubId);
        if(rk&&rk.inRel){
          st._relNewsDone=true;
          publish('relegation_risk',{clubId:mp.clubId,rank:rk.rank,total:rk.total,gap:rk.gapSafe,playerId:mp.id,playerName:mp.name});
          addFeed('⚠️',mp.name+' 소속 '+CLUBS[mp.clubId].name+' 강등권('+rk.rank+'위) 위기');
        }
      }
      var lgMeta=LEAGUES[lk];
      if(lgMeta&&lgMeta.down>0&&!st._relFightDone&&rem<=6&&ids.length>lgMeta.down){
        var safeIdx=ids.length-lgMeta.down-1, relIdx=ids.length-lgMeta.down;
        var safeId=ids[safeIdx], relId=ids[relIdx];
        var pSafe=pts(st.table[safeId]||[0,0,0,0,0,0]), pRel=pts(st.table[relId]||[0,0,0,0,0,0]);
        var relGap=pSafe-pRel;
        var mpRel=(mp&&(mp.clubId===safeId||mp.clubId===relId))?mp:null;
        if(relGap<=3&&(mpRel||chance(0.2))){
          st._relFightDone=true;
          publish('relegation_fight',{safeId:safeId,relId:relId,gap:relGap,rem:rem,rankSafe:safeIdx+1,rankRel:relIdx+1,ptsSafe:pSafe,ptsRel:pRel,playerId:mpRel?mpRel.id:null,playerName:mpRel?mpRel.name:null});
        }
      }
    }
  }
}
function matchSlotOffset(lgId,round,home,away){
  var s=lgId+':'+round+':'+home+':'+away, h=0, i;
  for(i=0;i<s.length;i++) h=(h*31+s.charCodeAt(i))&0x7fffffff;
  if(round%6===3 && leagueRounds(lgId)>=26 && (h%3===0)) return -3;
  var arr=[-1,0,0,1,1];
  return arr[h%arr.length];
}
function simLeagueDay(){
  var res={},k,lg,st,rounds,sched,slot,pairs,i,home,away,r,anyPlayed=false;
  LAST_MATCH=true;
  var mStart=G.tick.matches.length;
  for(k in G.leagues){
    if(!has(G.leagues,k)) continue;
    lg=LEAGUES[k]; st=G.leagues[k];
    rounds=leagueRounds(k);
    if(!st||st.round>=rounds) continue;
    sched=leagueMatchDates(k,G.date);
    slot=sched[st.round];
    if(!slot) continue;
    if(slot.mid){
      if(G.date!==slot.d) continue;
      pairs=roundPairs(st.order,st.round);
      for(i=0;i<pairs.length;i++){
        home=pairs[i][0]; away=pairs[i][1];
        anyPlayed=true;
        r=playMatch(home,away,false);
        recResult(res,home,r[0],r[1],away,true,lg.name);
        recResult(res,away,r[1],r[0],home,false,lg.name);
        var th=st.table[home], ta=st.table[away];
        if(th&&ta){
          th[0]++; ta[0]++; th[4]+=r[0]; th[5]+=r[1]; ta[4]+=r[1]; ta[5]+=r[0];
          if(r[0]>r[1]){th[1]++;ta[3]++;}
          else if(r[0]<r[1]){ta[1]++;th[3]++;}
          else {th[2]++;ta[2]++;}
        }
      }
      st.round++;
    } else {
      var offs=[-3,-1,0,1], oi, matchedOff=null;
      for(oi=0;oi<offs.length;oi++){
        if(G.date===addDays(slot.d,offs[oi])){ matchedOff=offs[oi]; break; }
      }
      if(matchedOff===null) continue;
      pairs=roundPairs(st.order,st.round);
      for(i=0;i<pairs.length;i++){
        home=pairs[i][0]; away=pairs[i][1];
        if(matchSlotOffset(k,st.round,home,away)!==matchedOff) continue;
        anyPlayed=true;
        r=playMatch(home,away,false);
        recResult(res,home,r[0],r[1],away,true,lg.name);
        recResult(res,away,r[1],r[0],home,false,lg.name);
        var th2=st.table[home], ta2=st.table[away];
        if(th2&&ta2){
          th2[0]++; ta2[0]++; th2[4]+=r[0]; th2[5]+=r[1]; ta2[4]+=r[1]; ta2[5]+=r[0];
          if(r[0]>r[1]){th2[1]++;ta2[3]++;}
          else if(r[0]<r[1]){ta2[1]++;th2[3]++;}
          else {th2[2]++;ta2[2]++;}
        }
      }
      if(matchedOff===1) st.round++;
    }
  }
  if(anyPlayed){
    G.cal.played=(G.cal.played||0)+1;
    checkLeagueRaceNews();
    weeklyMisc();
    simPlayerMatches(res);
  }
  if(G.tick.matches.length>mStart) roundup(mStart);
}
function catchUpAutumnLeagues(g,skipPlayerStats){
  if(!g||!g.leagues||!g.date) return false;
  var prevG=G, changed=false, k, st, rounds, sched, targetR, pairs, i, home, away, r, th, ta;
  G=g;
  G.__catchUp=1;
  try{
    for(k in g.leagues){
      if(!has(g.leagues,k)||!isAutumnLeague(k)) continue;
      st=g.leagues[k]; rounds=leagueRounds(k);
      if(!st||st.round>=rounds) continue;
      sched=leagueMatchDates(k,g.date);
      targetR=0;
      for(i=0;i<sched.length;i++){
        if(addDays(sched[i].d,1)<g.date) targetR=i+1;
        else break;
      }
      if(targetR>rounds) targetR=rounds;
      if(targetR-st.round>=2 || (st.round===0 && targetR>=1)){
        while(st.round<targetR){
          pairs=roundPairs(st.order,st.round);
          for(i=0;i<pairs.length;i++){
            home=pairs[i][0]; away=pairs[i][1];
            r=playMatch(home,away,false);
            th=st.table[home]; ta=st.table[away];
            if(th&&ta){
              th[0]++; ta[0]++; th[4]+=r[0]; th[5]+=r[1]; ta[4]+=r[1]; ta[5]+=r[0];
              if(r[0]>r[1]){th[1]++;ta[3]++;}
              else if(r[0]<r[1]){ta[1]++;th[3]++;}
              else {th[2]++;ta[2]++;}
            }
          }
          st.round++;
          changed=true;
        }
      }
    }
  } finally {
    delete G.__catchUp;
    G=prevG;
  }
  return changed;
}
function simMatchDaySlot(wIdx,off){
  var res={},k,lg,st,rounds,pairs,i,home,away,r,anyPlayed=false;
  LAST_MATCH=true;
  var mStart=G.tick.matches.length;
  for(k in G.leagues){
    if(!has(G.leagues,k)) continue;
    lg=LEAGUES[k]; st=G.leagues[k];
    rounds=leagueRounds(k);
    if(st.round>=rounds) continue;
    pairs=roundPairs(st.order,st.round);
    for(i=0;i<pairs.length;i++){
      home=pairs[i][0]; away=pairs[i][1];
      if(matchSlotOffset(k,st.round,home,away)!==off) continue;
      anyPlayed=true;
      r=playMatch(home,away,false);
      recResult(res,home,r[0],r[1],away,true,lg.name);
      recResult(res,away,r[1],r[0],home,false,lg.name);
      var th=st.table[home], ta=st.table[away];
      th[0]++; ta[0]++; th[4]+=r[0]; th[5]+=r[1]; ta[4]+=r[1]; ta[5]+=r[0];
      if(r[0]>r[1]){th[1]++;ta[3]++;}
      else if(r[0]<r[1]){ta[1]++;th[3]++;}
      else {th[2]++;ta[2]++;}
    }
    if(off===1) st.round++;
  }
  if(off===1){
    if(G.cal.played<=wIdx) G.cal.played=wIdx+1;
    checkLeagueRaceNews();
    weeklyMisc();
  }
  if(anyPlayed) simPlayerMatches(res);
  if(G.tick.matches.length>mStart) roundup(mStart);
}
function simMatchDay(){ simMatchDaySlot(G.cal.played,0); }
function simPlayerMatches(res){
  var i,p,r,c;
  for(i=0;i<G.players.length;i++){
    p=G.players[i];
    if(!p.clubId||p.status==='FA') continue;
    c=CLUBS[p.clubId];
    if(!c) continue;
    r=res[p.clubId];
    if(!r&&c.ext){
      if(chance(0.72)){
        var g=poisson(1.3),ga=poisson(1.15);
        r={gf:g,ga:ga,opp:null,home:chance(0.5),comp:c.leagueName};
      }
    }
    if(!r) continue;
    simPlayerMatch(p,r);
  }
}
/* ---------- 브라질 선수의 한국 리그 적응 ----------
   한국 1~4부에서 뛰는 브라질 선수는 기술·몸싸움 적응으로 평균 활약(평점·공격포인트)이 좋지만
   기복이 커서 12% 정도는 부진한 경기가 나온다. 반환값이 null이면 보정 없음. */
function brKorFit(p,c){
  if(!p||!c) return null;
  if(p.nat!=='BR'||c.conf!=='KOR') return null;
  if((c.tier||4)>4) return null;
  return {goal:1.18,ast:1.12,rating:0.26,slump:0.12};
}
function simPlayerMatch(p,r){
  var c=CLUBS[p.clubId];
  if(!c) return;
  if(p.injury>0){
    G.tick.matches.push({playerId:p.id,name:p.name,pos:p.pos,club:p.clubId,opp:r.opp,comp:r.comp||'리그',
      gf:r.gf,ga:r.ga,home:r.home,min:0,start:false,goal:0,ast:0,rating:0,injured:p.injury});
    return;
  }
  var lvl=c.str, diff=p.ovr-lvl;
  var fit=brKorFit(p,c);
  var startP=0.44+diff*0.075+(p.form-70)/150;
  if(p.status==='핵심 주전'||p.status==='핵심') startP+=0.20;
  else if(p.status==='주전') startP+=0.12;
  else if(p.status==='로테이션') startP+=0.04;
  else if(p.status==='후보') startP-=0.22;
  else if(p.status==='2군·유스') startP-=0.34;
  else if(p.status==='불만') startP-=0.10;
  var earlyCupRot = !!(r.isCup && !r.isLowerCup && r.cupRound >= 8 && (c.tier || 4) <= 2);
  if(earlyCupRot){
    if(p.status==='로테이션') startP+=0.28;
    else if(p.status==='후보') startP+=0.42;
    else if(p.status==='2군·유스') startP+=0.38;
    else if(p.status==='핵심 주전'||p.status==='핵심') startP-=0.14;
  }
  if(p.ptBoostUntil&&G.date<=p.ptBoostUntil) startP+=0.35;
  if(p.fit<55) startP*=0.55;
  if(p.loanUntil) startP+=0.02;
  startP=clamp(startP,0.03,0.97);
  var gkUsed=false;
  if(p.pos==='GK'){
    for(var gi=0;gi<G.tick.matches.length;gi++){
      var gm=G.tick.matches[gi];
      if(gm.club===p.clubId&&gm.opp===r.opp&&gm.comp===r.comp&&gm.pos==='GK'&&gm.min>0){ gkUsed=true; break; }
    }
  }
  var start=(p.pos==='GK'&&gkUsed)?false:chance(startP), min=0;
  if(start) min=90;
  else if(chance((p.pos==='GK'&&gkUsed)?0.03:(earlyCupRot?0.72:((p.ptBoostUntil&&G.date<=p.ptBoostUntil)?0.85:0.42)))){ min=ri(8,32); }
  p.recent.push(min);
  if(p.recent.length>6) p.recent.shift();
  if(min===0){
    p.bench++;
    p.form=clamp(p.form-0.5,35,99);
    p.mor=clamp(p.mor-0.7,10,100);
    refreshStatus(p);
    G.tick.matches.push({playerId:p.id,name:p.name,pos:p.pos,club:p.clubId,opp:r.opp,comp:r.comp,
      gf:r.gf,ga:r.ga,home:r.home,min:0,start:false,goal:0,ast:0,rating:0,injured:p.injured||0});
    return;
  }
  var tg=r.gf, goals=0, asts=0, cs=0, sv=0, i, isGK=(p.pos==='GK');
  if(isGK){
    cs=(r.ga===0&&min>=45&&!gkUsed)?1:0;
    sv=Math.max(0,Math.round(rnd(1.4,4.6)+(p.ovr-lvl)*0.12-r.ga*0.25+(cs?1:0)*(min/90)));
  }else{
    var usedGoals=0, usedAsts=0;
    for(var mi=0;mi<G.tick.matches.length;mi++){
      var pm=G.tick.matches[mi];
      if(pm.club===p.clubId&&pm.opp===r.opp&&pm.comp===r.comp){
        usedGoals+=(pm.goal||0);
        usedAsts+=(pm.ast||0);
      }
    }
    var remGoals=Math.max(0,tg-usedGoals), remAsts=Math.max(0,tg-usedAsts);
    var wg=clamp((POS_GW[p.pos]||0.12)*(0.78+diff*0.025)*(min/90),0.01,0.72);
    var wa=clamp((POS_AW[p.pos]||0.18)*(0.78+diff*0.025)*(min/90),0.01,0.6);
    /* 고OVR 선수의 하위 리그 활약 보정 (컵대회 제외): OVR 70대는 30~40골대, 90+만 폭발 */
    var domBonus=(!r.isCup&&diff>=4)?Math.min(0.50,(diff-3)*0.022):0;
    if(domBonus>0){ wg=clamp(wg*(1+domBonus),0.01,0.85); wa=clamp(wa*(1+domBonus),0.01,0.70); }
    /* 한국 리그 브라질 선수: 공격포인트 기대값 상승 */
    if(fit){ wg=clamp(wg*fit.goal,0.01,0.88); wa=clamp(wa*fit.ast,0.01,0.74); }
    for(i=0;i<tg;i++){
      if(goals<remGoals&&chance(wg)) goals++;
      else if(asts<remAsts&&chance(wa)) asts++;
    }
  }
  var win=r.gf>r.ga?1:(r.gf<r.ga?-1:0);
  /* 편차 포함: 12% 확률로 부진한 경기, 그 외엔 적응 보너스 */
  var fitR=0;
  if(fit) fitR = chance(fit.slump) ? -0.22 : (fit.rating+rnd(-0.10,0.24));
  var domR=(!r.isCup&&diff>=4)?Math.min(1.1,(diff-3)*0.11):0;
  var isDef=(p.pos==='CB'||p.pos==='LB'||p.pos==='RB'||p.pos==='LWB'||p.pos==='RWB');
  var defCS=(r.ga===0&&min>=45)?(isDef?0.35:(p.pos==='CDM'?0.20:0)):0;
  var defConcede=(isDef&&r.ga>=3&&min>=45)?-0.25:0;
  var rating=isGK
    ?(6.45+diff*0.025+domR*0.6+cs*1.15+sv*0.16-r.ga*0.42+win*0.2+rnd(-0.35,0.45)+(min<45?-0.15:0)+fitR)
    :(6.35+diff*0.028+domR+goals*0.85+asts*0.5+defCS+defConcede+win*0.22+rnd(-0.45,0.55)+(min<45?-0.15:0)+fitR);
  rating=clamp(round1(rating),4.2,10);
  p.s.app++; p.s.min+=min;
  if(start) p.s.start++; else p.s.sub++;
  p.s.goal+=goals; p.s.ast+=asts; p.s.cs=(p.s.cs||0)+cs; p.s.sv=(p.s.sv||0)+sv; p.s.rsum+=rating; p.s.rn++;
  if(rating>=8.4) p.s.mom++;
  p.care.app++; p.care.goal+=goals; p.care.ast+=asts; p.care.cs=(p.care.cs||0)+cs; p.care.sv=(p.care.sv||0)+sv;
  if(rating>=7.2) addClubTrust(p.clubId,0.4);
  if((goals>0||cs>0)&&r.gf>r.ga) addClubTrust(p.clubId,0.4);
  p.fit=clamp(p.fit-Math.round(min*0.09)-ri(1,3),20,100);
  p.form=clamp(p.form+(rating-6.7)*3.2,35,99);
  p.mor=clamp(p.mor+(rating>7?2.5:rating<6?-2:0.5)-0.3,10,100);
  refreshStatus(p);
  G.tick.matches.push({playerId:p.id,name:p.name,pos:p.pos,club:p.clubId,opp:r.opp,comp:r.comp,
    gf:r.gf,ga:r.ga,home:r.home,min:min,start:start,goal:goals,ast:asts,cs:cs,sv:sv,rating:rating});
  if(goals>=3) publish('hattrick',{playerId:p.id,goals:goals,opp:r.opp,gf:r.gf,ga:r.ga});
  else if(goals>=2&&chance(0.5)) publish('performance',{playerId:p.id,goals:goals,ast:asts,opp:r.opp,gf:r.gf,ga:r.ga,rating:rating});
  if(rating>=8.6&&chance(0.35)) publish('performance',{playerId:p.id,goals:goals,ast:asts,opp:r.opp,gf:r.gf,ga:r.ga,rating:rating});
  if(goals>0) addRep(Math.min(6,goals*2),'득점');
  else if(isGK&&cs>0) addRep(2,'무실점');
  /* 경기 활약·개인 스탯 기반 실시간 OVR 성장 (대륙 대항전은 2.5배) */
  if((goals>0||asts>0||(isGK&&(cs>0||sv>=4))||(isDef&&r.ga===0&&min>=45)||rating>=7.8)&&p.ovr<Math.min(99,(p.pot||99)+3)){
    var isContComp=isContinentalComp(r.comp);
    var statXp=isGK?(cs*1.8+(sv>=5?1.4:sv*0.22)):(goals*1.6+asts*1.1+(isDef&&r.ga===0&&min>=45?0.5:0));
    var xpGain=(statXp+(rating>=8.4?1.8:(rating>=7.8?0.9:0.3)))*(isContComp?2.5:1);
    p.matchXp=(p.matchXp||0)+xpGain;
    var xpNeed=p.ovr>=82?12:(p.ovr>=72?8:5);
    while(p.matchXp>=xpNeed&&p.ovr<Math.min(99,(p.pot||99)+3)){
      p.matchXp-=xpNeed;
      setOvr(p, p.ovr+1);
      if(typeof estValue==='function') p.value=estValue(p);
      addFeed('📈',p.name+(isContComp?' 대항전 맹활약!':' 맹활약으로')+' OVR +1 상승! ('+p.ovr+')');
    }
  }
}
function roundup(mStart){
  var arr=G.tick.matches.slice(mStart), i, notable=false;
  for(i=0;i<arr.length;i++) if(arr[i].goal>0||arr[i].ast>0||arr[i].rating>=7.4) notable=true;
  if(!arr.length||!notable||!chance(0.62)) return;
  publish('roundup',{matches:arr});
}
var ROLES=['2군·유스','후보','로테이션','주전','핵심'];
function defaultRoleOf(p,c){
  if(!p||!c) return '로테이션';
  var d=p.ovr-c.str;
  if(isSchoolClub(c)&&p.age>=19&&d<0) return '2군·유스';
  return d>=6?'핵심':(d>=2?'주전':(d>=-1?'로테이션':(d>=-5?'후보':'2군·유스')));
}
function refreshStatus(p){
  if(!p.clubId){p.status='FA';return;}
  var c=CLUBS[p.clubId]; if(!c) return;
  var d=p.ovr-c.str;
  var st = d>=6?'핵심':(d>=2?'주전':(d>=-1?'로테이션':(d>=-5?'후보':'2군·유스')));
  if(isSchoolClub(c)&&p.age>=19&&d<0) st='2군·유스';
  if(p.promisedRole&&p.promisedUntil&&G.date<=p.promisedUntil) st=p.promisedRole;
  var recentMin=sumA(p.recent||[]);
  if((d>=3)&&p.recent&&p.recent.length>=3&&recentMin<120) st='불만';
  if(p.mor<38&&d>=1) st='불만';
  p.status=st;
  p.value=estValue(p.ovr,p.age,p.clubId);
}
function checkPromises(){
  var i,p;
  for(i=0;i<G.players.length;i++){
    p=G.players[i];
    if(!p.promise) continue;
    if(p.promise>G.date) continue;
    var recent=sumA(p.recent||[]);
    if(p.clubId&&recent>=150){ p.trust=clamp(p.trust+7,0,100); addFeed('🤝',p.name+' — 출전 약속 이행, 신뢰 상승'); }
    else {
      p.trust=clamp(p.trust-13,0,100); p.mor=clamp(p.mor-6,10,100);
      addFeed('⚠️',p.name+' — 출전 약속 불이행, 신뢰 하락');
      pushMail({from:p.name,role:'선수',ic:'💬',kind:'sms',playerId:p.id,
        subject:'약속이 지켜지지 않았습니다',
        body:['감독님이 기회를 주겠다고 하셨는데, 그 뒤로도 상황은 그대로입니다.','저를 어떻게 생각하시는지 솔직히 알고 싶습니다.']});
    }
    p.promise=null;
  }
}
function checkRivalDeadlines(){
  var i,m,p;
  for(i=0;i<G.mails.length;i++){
    m=G.mails[i];
    if(m.kind!=='rival'||m.resolved||!m.resolveBy) continue;
    if(m.resolveBy>G.date) continue;
    m.resolved=true;
    p=findPlayer(m.playerId);
    if(p){
      if(!p.agUntil||diffDays(G.date,p.agUntil)<=0){ poachPlayer(p); }
      else {
        p.poachOnExpire=true; p.poachBy=m.from||'경쟁 에이전시';
        addFeed('⚠️',p.name+' — '+p.poachBy+'와 사전 합의 (계약 만료일 '+dDot(p.agUntil)+' 이탈 예정)');
        G.tick.events.push(p.name+' 전속 만료 시 '+p.poachBy+' 합류 예정');
      }
    }
  }
}
function poachPlayer(p){
  var idx=G.players.indexOf(p); if(idx<0) return;
  G.players.splice(idx,1);
  addRep(-10);
  addFeed('🚪',p.name+' — 경쟁 에이전트로 이적 (우리 소속 이탈)');
  G.tick.events.push(p.name+' 선수가 경쟁 에이전트와 계약했습니다');
  publish('poach',{playerName:p.name,pos:p.pos,age:p.age});
  save();
}
function weeklyMisc(){
  var i,p;
  proactiveOffers();
  if(chance(0.35)) publishNeedNews();   /* 주간 이적시장 보강 기사 */
  if(chance(0.30)) publishRelegationNews(); /* 막판 강등 위기 팀 기사 (우리 선수 소속 리그만) */
  for(i=0;i<G.players.length;i++){
    p=G.players[i];
    if(!p.clubId||p.status==='FA') continue;
    // transfer rumor (이미 이적·임대·보스만 확정된 선수, 최근 이적 6개월 이내 선수는 제외)
    var avg=p.s.rn?p.s.rsum/p.s.rn:0;
    if(!p.pendingMove&&!p.bosmanDeal&&!(p.joinedAt&&diffDays(p.joinedAt,G.date)<180)&&p.s.rn>=4&&avg>=7.25&&p.ovr>=CLUBS[p.clubId].str+2&&chance(0.10)){
      publish('rumor',{playerId:p.id});
    }
    // promised role not honored (핵심/주전 약속인데 출전 부족 시 신뢰도 하락, 부상 제외, 쿨다운 35일)
    var promCool=!p.lastPromiseFail||diffDays(p.lastPromiseFail,G.date)>35;
    if(promCool&&p.injury<=0&&p.promisedRole&&p.promisedUntil&&G.date<=p.promisedUntil&&(p.promisedRole==='핵심'||p.promisedRole==='주전')&&p.recent&&p.recent.length>=4){
      var avgMin=sumA(p.recent)/p.recent.length;
      if(avgMin<35){
        p.lastPromiseFail=G.date;
        p.trust=clamp(p.trust-5,0,100);
        if(p.status!=='불만') p.status='불만';
        addFeed('😠',p.name+' — 약속된 '+p.promisedRole+' 입지 미보장 (신뢰 -5)');
      }
    }
    // playing-time complaint / transfer request (쿨다운 120일·저빈도)
    var comCool=!p.lastComplain||diffDays(p.lastComplain,G.date)>120;
    if(comCool&&p.mor<60&&p.recent&&p.recent.length>=4&&sumA(p.recent)<60&&chance(isPro(p.clubId)?0.04:0.02)){
      if(p.status!=='불만') p.status='불만';
      if(!p.reqTransfer&&p.trust<52&&chance(0.25)) playerComplaint(p,2);
      else playerComplaint(p,1);
    } else if((!p.lastComplain||diffDays(p.lastComplain,G.date)>150)&&p.salary>0&&p.salary<estSalary(p.ovr,p.clubId)*0.62&&chance(0.02)){
      playerComplaint(p,1,'wage');
    }
    // 출전시간 건의 45일 기회 평가 (활약 좋으면 입지 상승 / 부진하면 전력 외 방출 통보)
    if(p.ptBoostUntil&&G.date>p.ptBoostUntil){
      var ps0=p.ptBoostStart||{app:p.s.app,goal:p.s.goal,ast:p.s.ast,cs:p.s.cs||0,rsum:p.s.rsum,rn:p.s.rn};
      var dApp=(p.s.app||0)-(ps0.app||0), dRn=(p.s.rn||0)-(ps0.rn||0);
      var dAvg=dRn>0?((p.s.rsum||0)-(ps0.rsum||0))/dRn:0;
      var dGA=((p.s.goal||0)-(ps0.goal||0))+((p.s.ast||0)-(ps0.ast||0))+((p.s.cs||0)-(ps0.cs||0));
      p.ptBoostUntil=null; p.ptBoostStart=null;
      var rcPt=CLUBS[p.clubId];
      if(dApp>=2&&(dAvg>=7.1||dGA>=2)){
        var tierOrd=['2군·유스','후보','로테이션','주전','핵심 주전'];
        var ci=tierOrd.indexOf(p.status);
        if(ci>=0&&ci<tierOrd.length-1) p.status=tierOrd[ci+1];
        else if(ci<0) p.status='로테이션';
        addClubTrust(p.clubId,4);
        addFeed('👍',p.name+' — 출전 기회 활약('+(dAvg?dAvg.toFixed(1)+'평점':'')+')으로 '+p.status+' 도약!');
        G.tick.events.push(p.name+' 출전 기회 성공 → 입지 '+p.status+' 상승');
      } else if(dApp>=2&&dAvg<6.6&&dGA===0){
        p.lastReleaseMail=G.date; p.transferListed=true;
        if(p.status==='주전'||p.status==='핵심 주전'||p.status==='핵심') p.status='로테이션';
        else p.status='후보';
        pushMail({from:(rcPt?rcPt.name:'구단')+' 전력강화실',role:'단장',clubId:p.clubId,playerId:p.id,ic:'📩',kind:'release_notice',
          subject:'[전력 외 통보] '+p.name+' 선수 출전 기회 평가 결과',
          body:[p.name+' 선수에게 건의에 따라 최근 약 한 달 반 동안 출전 기회를 부여했으나, 경기력('+dApp+'경기 · 평균 평점 '+(dAvg?dAvg.toFixed(1):'-')+')이 기대에 미치지 못했습니다.',
            '아쉽지만 다음 구상에서 제외하기로 결정했으니 타 구단 이적 또는 임대를 알아보시길 권해드립니다.']});
        addFeed('📩',p.name+' — 출전 기회 부진으로 '+(rcPt?rcPt.name:'구단')+' 전력 외 통보');
        G.tick.events.push(p.name+' 기회 평가 부진 → 방출(전력 외) 통보 수신');
      }
    }
    // 구단 방출(전력 외) 통보 메일: 입단 초기(120일 미만·당해 상반기) 제외, 로테이션/후보/2군 1년+ 또는 오버롤 하락/팀 평균 대폭 미달
    var relCool=!p.lastReleaseMail||diffDays(p.lastReleaseMail,G.date)>90;
    var ten=clubTenureInfo(p), cObj=CLUBS[p.clubId];
    var notNewJoin=(!p.joinedAt||diffDays(p.joinedAt,G.date)>=120)&&(!p.noTransferUntil||G.date>p.noTransferUntil)&&!(ten&&ten.fy===G.season&&G.date.slice(5)<'06-01');
    var lowRole=(p.status==='로테이션'||p.status==='후보'||p.status==='2군·유스'||p.status==='불만');
    var isCoreRole=(p.status==='주전'||p.status==='핵심 주전'||p.status==='핵심');
    var sAvg=(p.s&&p.s.rn>=3)?(p.s.rsum/p.s.rn):0;
    var sGa=(p.s?((p.s.g||0)+(p.s.a||0)):0);
    var curHist=(p.hist&&p.hist.length)?p.hist[p.hist.length-1]:null;
    var hasCurAward=!!(curHist&&curHist.clubId===p.clubId&&curHist.awards&&curHist.awards.length);
    var isValuable=isCoreRole||(sAvg>=6.8)||(sGa>=5)||hasCurAward;
    var over1yr=ten&&(G.season-ten.fy>=1);
    var belowClub=cObj&&p.ovr<cObj.str-3&&!(p.age<=22&&p.pot>=cObj.str);
    if(!isValuable&&relCool&&notNewJoin&&isPro(p.clubId)&&((lowRole&&over1yr)||belowClub||p.ovrDrop)&&chance(0.06)){
      p.lastReleaseMail=G.date;
      p.transferListed=true;
      var rc=CLUBS[p.clubId];
      pushMail({from:(rc?rc.name:'구단')+' 전력강화실',role:'단장',clubId:p.clubId,playerId:p.id,ic:'📩',kind:'release_notice',
        subject:'[전력 외 통보] '+p.name+' 선수 향후 거취 안내',
        body:[p.name+' 선수는 현재 팀 내 입지가 좁아 다음 시즌 구상에서 제외되었습니다.',
          (belowClub?'구단 평균 전력 대비 경쟁력이 떨어져 ':'장기간 후보·로테이션에 머물러 있어 ')+'출전 기회를 얻기 어렵습니다.',
          '선수 본인의 커리어를 위해 타 구단 이적 또는 임대를 적극 알아보시길 권해드립니다.']});
      addFeed('📩',p.name+' — '+(rc?rc.name:'구단')+' 전력 외 통보(이적 권고)');
      G.tick.events.push(p.name+' 구단 방출(전력 외) 통보 수신');
    }
    // 낮은 확률 상호 계약 해지 제안 (잔여 연봉 45~65% 합의금 + 에이전시 수수료)
    // 주전·핵심·고평점·공격포인트 다수·현 소속 수상자는 절대 제외, 단순 이적명단(transferListed)만으로도 제외
    var mutCool=!p.lastMutualMail||diffDays(p.lastMutualMail,G.date)>120;
    var cEndD=contractEndOf(p), remDays=cEndD?diffDays(G.date,cEndD):0;
    var mutWeak=(!cObj||p.ovr<cObj.str-1);
    if(!isValuable&&mutWeak&&mutCool&&notNewJoin&&isPro(p.clubId)&&remDays>=60&&((lowRole&&over1yr)||belowClub)&&chance(0.05)){
      p.lastMutualMail=G.date;
      var remYrs=Math.max(0.25,remDays/365);
      var sevPay=Math.max(2000000,Math.round((p.salary||10000000)*remYrs*rnd(0.45,0.65)));
      var agCut=Math.max(300000,Math.round(sevPay*(p.fee||0.08)));
      var mc=CLUBS[p.clubId];
      pushMail({from:(mc?mc.name:'구단')+' 단장',role:'단장',clubId:p.clubId,playerId:p.id,ic:'🤝',kind:'mutual_release',
        sevPay:sevPay,agCut:agCut,
        subject:'[상호 해지 제안] '+p.name+' 계약 조기 종료 협의',
        body:[p.name+' 선수와의 계약 조기 종료(상호 해지)를 정식으로 제안드립니다.',
          '구단 측에서는 잔여 계약 기간을 고려해 해지 합의금 '+won(sevPay)+'을 지급할 의사가 있으며, 합의 시 선수는 즉시 FA(자유계약) 신분으로 전환됩니다.',
          '선수 본인과 에이전시의 의사를 회신해 주시기 바랍니다.']});
      addFeed('🤝',p.name+' — '+(mc?mc.name:'구단')+' 상호 계약 해지 제안 도착 (합의금 '+won(sevPay)+')');
      G.tick.events.push(p.name+' 구단 상호 해지 제안 수신');
    }
    // rival agent approach (계약 만료 6개월 이내 & 나랑 신뢰도가 낮은 선수 45 미만만 접근)
    var agLeft=p.agUntil?diffDays(G.date,p.agUntil):999;
    if(!p.rival&&!p.poachOnExpire&&agLeft<=180&&p.trust<45&&G.cal.played>2&&chance(0.05)&&(p.ovr>=CLUBS[p.clubId].str+2||p.pot>=72)) rivalAgentEvent(p);
    if(p.injury<=0&&((p.fit<75&&chance(0.0045))||chance(0.0018))){
      var rInj=Math.random(), injName, injDays;
      if(rInj<0.08){
        injName=['전방십자인대 손상','아킬레스건 부상','중족골 피로골절'][ri(0,2)];
        injDays=ri(75,150); p.longInjSeason=G.season;
      } else if(rInj<0.25){
        injName=['내측 인대 염좌','햄스트링 파열','어깨 탈구'][ri(0,2)];
        injDays=ri(30,55); p.longInjSeason=G.season;
      } else {
        injName=['가벼운 발목 염좌','근육 타박상','종아리 경련'][ri(0,2)];
        injDays=ri(7,21);
      }
      p.injury=injDays;
      var injDrop=0;
      if(injDays>=121) injDrop=ri(10,15);
      else if(injDays>=96) injDrop=ri(8,12);
      else if(injDays>=75) injDrop=ri(5,8);
      else if(injDays>=41) injDrop=ri(3,5);
      else if(injDays>=30) injDrop=ri(2,3);
      else if(chance(0.15)) injDrop=1;
      if(injDrop>0&&p.ovr>28){
        var realDrop=-setOvr(p, p.ovr-injDrop);
        if(realDrop>0){
          if(typeof estValue==='function') p.value=estValue(p);
          injDrop=realDrop;
        } else injDrop=0;
      } else injDrop=0;
      if(!p.injHistory) p.injHistory=[];
      p.injHistory.push({y:G.season,d:p.injury,name:injName});
      addFeed('🩹',p.name+' '+injName+' ('+p.injury+'일 결장'+(injDrop?' · OVR -'+injDrop:'')+')');
      G.tick.events.push(p.name+' 부상('+injName+') — '+p.injury+'일 결장'+(injDrop?' (OVR -'+injDrop+')':''));
      if(p.injury>=30){
        var ic=CLUBS[p.clubId];
        pushMail({from:(ic?ic.name:'구단')+' 의무팀',role:'구단 주치의',clubId:p.clubId,playerId:p.id,ic:'🏥',
          subject:'[부상 리포트] '+p.name+' '+injName+' ('+p.injury+'일 결장 예상)',
          body:[p.name+' 선수가 정밀 검진 결과 "'+injName+'" 판정을 받았습니다.',
            '복귀까지 약 '+p.injury+'일이 소요될 전망이며, 회복 기간 동안 경기 출전이 어렵습니다.'+(injDrop?' (부상 여파로 OVR -'+injDrop+' 하락, 현재 '+p.ovr+')':'')]});
        publish('injury',{playerId:p.id,clubId:p.clubId,injName:injName,days:p.injury});
      }
    }
  }
}

/* ---------- cups / acl / winter ---------- */
function simBracketRound(br,comp,res,score){
  var m=Math.floor(br.alive.length/2), next=[], i, a,b,r,ga,gb;
  var roundSize=br.alive.length;
  var isCup=!!(br.id&&G.cup&&G.cup[br.id]);
  var isLowerCup=(br.id==='eng_tr'||br.id==='sco_ch');
  for(i=0;i<m;i++){
    a=br.alive[i*2]; b=br.alive[i*2+1];
    r=playMatch(a,b,true);
    recResult(res,a,r[0],r[1],b,false,comp);
    recResult(res,b,r[1],r[0],a,false,comp);
    if(res[a]){ res[a].isCup=isCup; res[a].cupRound=roundSize; res[a].isLowerCup=isLowerCup; }
    if(res[b]){ res[b].isCup=isCup; res[b].cupRound=roundSize; res[b].isLowerCup=isLowerCup; }
    if(r[0]===r[1]){
      var wa=CLUBS[a].str+CLUBS[a].str*rnd(-0.2,0.3);
      var wb=CLUBS[b].str+CLUBS[b].str*rnd(-0.2,0.3);
      next.push(wa>=wb?a:b);
    } else next.push(r[0]>r[1]?a:b);
    if(br.results) br.results.push({a:a,b:b,gf:r[0],ga:r[1]});
  }
  br.alive=next;
  br.r++;
  if(br.alive.length===1) br.winner=br.alive[0];
  if(!G.__catchUp) simPlayerMatches(res);
}
function checkCups(){
  var k,cup,res,pi;
  for(k in G.cup){
    if(!has(G.cup,k)) continue;
    cup=G.cup[k];
    if(!cup||cup.winner) continue;
    if(cup.r>=cup.dates.length) continue;
    if(G.date!==cup.dates[cup.r]) continue;
    if(cup.pendingQual&&(!cup.alive||!cup.alive.length)){
      var cdef=cupDefById(k);
      if(cdef) populateQualifiedCup(cup,cdef);
    }
    res={};
    if(!cup.results) cup.results=[];
    simBracketRound(cup, cup.name, res, true);
    if(cup.winner){
      G.trophies.push({year:G.season,comp:cup.name,club:cup.winner});
      if(publish('season',{cupWin:cup.name,club:cup.winner,clubId:cup.winner})){
        addFeed('🏆',cup.name+' 우승 — '+CLUBS[cup.winner].name);
      }
      for(pi=0;pi<G.players.length;pi++){
        var cp2=G.players[pi];
        if(cp2.clubId===cup.winner){
          addRep(18,'컵 우승'); addClubTrust(cup.winner,5); histAwardPush(cp2,'🏆 '+G.season+' '+cup.name+' 우승');
          if(cp2.ovr<99){ setOvr(cp2, cp2.ovr+1); if(typeof estValue==='function') cp2.value=estValue(cp2); addFeed('📈',cp2.name+' '+cup.name+' 우승! OVR +1 ('+cp2.ovr+')'); }
        }
      }
    }
  }
}
/* ---------- 리그 페이즈 / 녹아웃 진행 ---------- */
function contTableAdd(br,cid,gf,ga){
  var t=br.tbl[cid];
  if(!t){ t=[0,0,0,0,0,0]; br.tbl[cid]=t; }
  t[0]++; t[4]+=gf; t[5]+=ga;
  if(gf>ga) t[1]++; else if(gf<ga) t[3]++; else t[2]++;
}
function contStandings(br){
  var ids=(br.teams||[]).slice();
  ids.sort(function(a,b){
    var ra=br.tbl[a]||[0,0,0,0,0,0], rb=br.tbl[b]||[0,0,0,0,0,0];
    var pa=ra[1]*3+ra[2], pb=rb[1]*3+rb[2];
    if(pb!==pa) return pb-pa;
    var da=ra[4]-ra[5], db=rb[4]-rb[5];
    if(db!==da) return db-da;
    if(rb[4]!==ra[4]) return rb[4]-ra[4];
    if(rb[1]!==ra[1]) return rb[1]-ra[1];
    if(ra[0]===0&&rb[0]===0) return CLUBS[b].str-CLUBS[a].str;
    return CLUBS[a].name.localeCompare(CLUBS[b].name);
  });
  return ids;
}
/* 성적이 비슷한 팀끼리 1경기씩 — 같은 팀과 다시 붙지 않게 조정 */
function contPairRound(order,played){
  var arr=order.slice(),used={},out=[],i,j,a,b;
  played=played||{};
  for(i=0;i<arr.length;i++){
    a=arr[i]; if(used[a]) continue;
    b=null;
    for(j=i+1;j<arr.length;j++){
      if(used[arr[j]]) continue;
      if(!played[(a<arr[j]?a+'|'+arr[j]:arr[j]+'|'+a)]){ b=arr[j]; break; }
    }
    if(!b){ for(j=i+1;j<arr.length;j++){ if(!used[arr[j]]){ b=arr[j]; break; } } }
    if(!b) break;
    used[a]=1; used[b]=1; out.push([a,b]);
  }
  return out;
}
/* 우리 선수 소속 구단의 대항전 경기는 그날 이벤트에 남긴다 */
function contMatchNote(br,home,away,gf,ga){
  var mineA=playersAt?playersAt(home).length:0, mineB=playersAt?playersAt(away).length:0;
  if(!mineA&&!mineB) return;
  G.tick.events.push('🌏 '+br.name+' — '+CLUBS[home].name+' '+gf+'-'+ga+' '+CLUBS[away].name);
}
function simContLeagueRound(br){
  var order=(br.round>0)?contStandings(br):shuffle(br.teams.slice());
  var pairs=contPairRound(order,br.played||{}), res={}, i, a, b, home, away, rg;
  for(i=0;i<pairs.length;i++){
    a=pairs[i][0]; b=pairs[i][1];
    if(br.round%2===0){ home=a; away=b; } else { home=b; away=a; }
    rg=playMatch(home,away,false);
    contTableAdd(br,home,rg[0],rg[1]);
    contTableAdd(br,away,rg[1],rg[0]);
    br.played[(a<b?a+'|'+b:b+'|'+a)]=1;
    recResult(res,home,rg[0],rg[1],away,true,br.name);
    recResult(res,away,rg[1],rg[0],home,false,br.name);
    if(!G.__catchUp) contMatchNote(br,home,away,rg[0],rg[1]);
  }
  br.round=(br.round||0)+1;
  br.r++;
  if(!G.__catchUp) simPlayerMatches(res);
  if(br.round>=br.lpRounds) contSeedKnockout(br);
}
/* 리그 페이즈 종료 — 1~8위 16강 직행, 9~24위 플레이오프 (플레이오프 없는 대회는 상위 16팀 직행) */
function contSeedKnockout(br){
  var ranks=contStandings(br), i, alive=[], n, def=contDefOf(br.id)||{}, po=(br.koStages&&br.koStages[0]==='PO');
  br.lpRanks=ranks.slice();
  if(po&&ranks.length>=24){
    br.direct=ranks.slice(0,8);
    for(i=0;i<8;i++) alive.push(ranks[8+i],ranks[23-i]);   /* 9↔24, 10↔23 … 16↔17 */
    br.eliminated=ranks.slice(24);
    br.phase='PO';
  } else {
    n=Math.min(contDirectN(def),ranks.length);
    alive=contBracketOrder(ranks.slice(0,n));
    br.eliminated=ranks.slice(n);
    br.phase=(br.koStages&&br.koStages[0])||'R16';
  }
  br.alive=alive;
  delete br.played;   /* 녹아웃에 들어가면 리그 페이즈 재대진표는 세이브에서 뺀다 */
}
/* 플레이오프 승자와 16강 직행 8팀을 섞어 16강 대진을 만든다 (1위 vs 가장 낮은 승자) */
function contMergePO(direct,winners){
  var out=[],i,n=direct?direct.length:0;
  for(i=0;i<n;i++){ out.push(direct[i],winners[n-1-i]); }
  return out;
}
function simContKnockoutRound(br){
  var idx=br.r-(br.lpRounds||0);
  var stage=(br.koStages&&br.koStages[idx])||'KO';
  var res={}, next=[], i, a, b, rg;
  br.results=br.results||[];
  if(!br.alive||br.alive.length<2){ return; }
  for(i=0;i<br.alive.length;i+=2){
    a=br.alive[i]; b=br.alive[i+1];
    rg=playMatch(a,b,true);
    br.results.push({a:a,b:b,gf:rg[0],ga:rg[1],stage:stage});
    recResult(res,a,rg[0],rg[1],b,false,br.name);
    recResult(res,b,rg[1],rg[0],a,false,br.name);
    if(rg[0]===rg[1]){
      var wa=CLUBS[a].str+CLUBS[a].str*rnd(-0.2,0.3);
      var wb=CLUBS[b].str+CLUBS[b].str*rnd(-0.2,0.3);
      next.push(wa>=wb?a:b);
    } else next.push(rg[0]>rg[1]?a:b);
    if(!G.__catchUp) contMatchNote(br,a,b,rg[0],rg[1]);
  }
  br.r++;
  if(stage==='PO'){ br.alive=contMergePO(br.direct,next); br.phase=(br.koStages[1]||'R16'); }
  else { br.alive=next; br.phase=(next.length===1?'DONE':((br.koStages&&br.koStages[idx+1])||'KO')); }
  if(br.alive.length===1) br.winner=br.alive[0];
  if(!G.__catchUp) simPlayerMatches(res);
}
function simContRound(br){
  if(!br||br.winner) return;
  if(br.format==='lp'&&(br.round||0)<br.lpRounds) simContLeagueRound(br);
  else simContKnockoutRound(br);
}
function awardContWinner(br){
  if(!br||!br.winner) return;
  if(!G.prevContWinners) G.prevContWinners={};
  G.prevContWinners[br.id]=br.winner;
  if(br.awarded) return;
  br.awarded=1;
  addFeed('🌏',br.name+' 우승 — '+CLUBS[br.winner].name);
  G.trophies.push({year:G.season,comp:br.name,club:br.winner});
  publish('acl',{comp:br.name,club:br.winner});
  for(var j=0;j<G.players.length;j++){
    var cj=G.players[j];
    if(cj.clubId!==br.winner) continue;
    addRep(26,'대륙 대항전 우승');
    histAwardPush(cj,'🏆 '+G.season+' '+br.name+' 우승');
    var contInc=isTopContinental(br.name)?3:2;
    if(cj.ovr<99){
      var realInc=Math.min(contInc,99-cj.ovr);
      setOvr(cj, cj.ovr+realInc);
      if(typeof estValue==='function') cj.value=estValue(cj);
      addFeed('🌏',cj.name+' '+br.name+' 우승 대폭 성장! OVR +'+realInc+' ('+cj.ovr+')');
    }
  }
}
function checkContinental(){ contTick(); }
function checkWinter(){
  var keys=['kr','jp'],i,k,br,res;
  if(!G.winter) return;
  if(G.date.slice(5)==='12-26'&&G.winter.kr.r===0&&!G.winter.kr.winner){
    G.tick.events.push('박싱데이 윈터 시리즈 개막 — 12/26·12/28·12/31 3연전');
  }
  for(i=0;i<2;i++){
    k=keys[i]; br=G.winter[k];
    if(!br||br.winner) continue;
    var idx=WINTER_DATES.indexOf(G.date.slice(5));
    if(idx<0||idx!==br.r) continue;
    res={};
    simBracketRound(br,br.name,res,false);
    if(br.winner){
      addFeed('🎄',br.name+' 우승 — '+CLUBS[br.winner].name);
      G.trophies.push({year:G.season,comp:br.name,club:br.winner});
      publish('winter',{comp:br.name,club:br.winner});
      for(i=0;i<G.players.length;i++) if(G.players[i].clubId===br.winner) addRep(14,'윈터 시리즈 우승');
    }
  }
}

/* ---------- contracts ---------- */
function contractWarn(){
  var i,p;
  for(i=0;i<G.players.length;i++){
    p=G.players[i];
    if(p.until===G.season&&p.clubId){
      pushMail({from:CLUBS[p.clubId].name+' 사무국',role:'계약 담당',clubId:p.clubId,ic:'📄',
        subject:p.name+' — 계약 만료 6개월 전 안내',
        body:['올 시즌 종료와 함께 '+p.name+' 선수의 계약이 만료됩니다.',
          '재계약을 원하실 경우 시즌 중 협상을 진행해 주세요. 방치하면 선수는 FA(자유계약) 신분이 됩니다.'],
        kind:'note',playerId:p.id});
    }
  }
}
function refreshContract(p){
  var c=CLUBS[p.clubId];
  p.value=estValue(p.ovr,p.age,p.clubId);
  p.salary=Math.max(p.salary,estSalary(p.ovr,p.clubId));
  if(!p.until||p.until<G.season) p.until=G.season;
}

/* ---------- season end / new season ---------- */
function publishEuroSeasonEnd(){
  var euroLeagues=['eng1','esp1','ita1','ger1','fra1','ned1','por1','sco1','aut1','ksa1','za1','eg1'];
  var i,lgId,champ,lines=[];
  for(i=0;i<euroLeagues.length;i++){
    lgId=euroLeagues[i];
    if(!G.leagues[lgId]) continue;
    champ=standings(lgId)[0];
    if(champ&&CLUBS[champ]){
      lines.push(LEAGUES[lgId].name+' — '+CLUBS[champ].name);
      var wps=playersAt(champ);
      for(var wi=0;wi<wps.length;wi++){
        if(wps[wi].s&&wps[wi].s.app>=5) histAwardPush(wps[wi],'🏆 '+G.season+' '+LEAGUES[lgId].name+' 우승');
      }
    }
  }
  if(lines.length) publish('season',{euroFinal:true,lines:lines});
}
function runPlayoffTie(a,b,compName,twoLeg){
  var r1=playMatch(a,b,true);
  var ga=r1[0], gb=r1[1], pk=null, winner=null, legs=[{h:a,a:b,ga:r1[0],gb:r1[1]}];
  var res={};
  recResult(res,a,r1[0],r1[1],b,false,compName);
  recResult(res,b,r1[1],r1[0],a,false,compName);
  if(twoLeg){
    var r2=playMatch(b,a,true);
    ga+=r2[1]; gb+=r2[0];
    legs.push({h:b,a:a,ga:r2[0],gb:r2[1]});
    recResult(res,b,r2[0],r2[1],a,false,compName);
    recResult(res,a,r2[1],r2[0],b,false,compName);
  }
  if(ga>gb) winner=a;
  else if(gb>ga) winner=b;
  else {
    var wa=CLUBS[a].str+CLUBS[a].str*rnd(-0.2,0.3);
    var wb=CLUBS[b].str+CLUBS[b].str*rnd(-0.2,0.3);
    winner=wa>=wb?a:b;
    pk='승부차기 승';
  }
  if(res[a]){ res[a].isCup=true; res[a].cupRound=2; res[a].isLowerCup=false; }
  if(res[b]){ res[b].isCup=true; res[b].cupRound=2; res[b].isLowerCup=false; }
  simPlayerMatches(res);
  return {h:a,a:b,ga:ga,gb:gb,winner:winner,loser:(winner===a?b:a),pk:pk,twoLeg:!!twoLeg,legs:legs};
}
function resolvePlayoffs(isAutumn){
  if(typeof PO_DEFS==='undefined') return;
  if(!G.playoffs) G.playoffs={};
  if(!G.prevPlayoffs) G.prevPlayoffs={};
  var poSeasonKey=isAutumn?('aut_'+(+G.date.slice(0,4)-1)):String(G.season);
  var i, po, uTbl, lTbl, rounds, promoted, relegated, stayed, lines=[];
  for(i=0;i<PO_DEFS.length;i++){
    po=PO_DEFS[i];
    if(isAutumnLeague(po.upper)!==!!isAutumn) continue;
    uTbl=standings(po.upper);
    lTbl=standings(po.lower);
    if(!uTbl.length||!lTbl.length) continue;
    var eligLower=lTbl.filter(function(cid){ return canPromoteTo(cid, po.upper); });
    rounds=[]; promoted=[]; relegated=[]; stayed=[];
    if(po.type==='promo4'){
      var t0=eligLower[po.lIdx[0]], t1=eligLower[po.lIdx[1]], t2=eligLower[po.lIdx[2]], t3=eligLower[po.lIdx[3]];
      if(t0&&t1&&t2&&t3){
        var sf1=runPlayoffTie(t0,t3,po.name+' 준결승',false);
        var sf2=runPlayoffTie(t1,t2,po.name+' 준결승',false);
        var fin=runPlayoffTie(sf1.winner,sf2.winner,po.name+' 결승',false);
        rounds.push({label:'준결승',ties:[sf1,sf2]});
        rounds.push({label:'결승',ties:[fin]});
        promoted.push(fin.winner);
        lines.push(po.name+': '+CLUBS[fin.winner].name+' 승격!');
      }
    } else if(po.type==='updown'){
      var ui=po.uIdx[0]<0?uTbl.length+po.uIdx[0]:po.uIdx[0];
      var uClub=uTbl[ui], lClub=eligLower[po.lIdx[0]];
      if(uClub&&lClub){
        var ud=runPlayoffTie(lClub,uClub,po.name,true);
        rounds.push({label:'승강 결정전(합산)',ties:[ud]});
        if(ud.winner===lClub){
          promoted.push(lClub); relegated.push(uClub);
          lines.push(po.name+': '+CLUBS[lClub].name+' 승격 / '+CLUBS[uClub].name+' 강등');
        } else {
          stayed.push(uClub);
          lines.push(po.name+': '+CLUBS[uClub].name+' 잔류');
        }
      }
    } else if(po.type==='ladder_updown'){
      var ui2=po.uIdx[0]<0?uTbl.length+po.uIdx[0]:po.uIdx[0];
      var uClub2=uTbl[ui2];
      var cands=[], ci;
      for(ci=0;ci<po.lIdx.length;ci++) if(eligLower[po.lIdx[ci]]) cands.push(eligLower[po.lIdx[ci]]);
      if(uClub2&&cands.length>=2){
        var challenger=cands[cands.length-1];
        if(cands.length===3){
          var m1=runPlayoffTie(cands[1],cands[2],po.name+' 준PO',false);
          rounds.push({label:'하위 리그 준PO',ties:[m1]});
          var m2=runPlayoffTie(cands[0],m1.winner,po.name+' PO',false);
          rounds.push({label:'하위 리그 PO',ties:[m2]});
          challenger=m2.winner;
        } else if(cands.length===4){
          var s1=runPlayoffTie(cands[0],cands[3],po.name+' 준결승',false);
          var s2=runPlayoffTie(cands[1],cands[2],po.name+' 준결승',false);
          rounds.push({label:'도전자 준결승',ties:[s1,s2]});
          var f1=runPlayoffTie(s1.winner,s2.winner,po.name+' 도전자 결승',false);
          rounds.push({label:'도전자 결승',ties:[f1]});
          challenger=f1.winner;
        } else {
          challenger=cands[0];
        }
        var ud2=runPlayoffTie(challenger,uClub2,po.name+' 최종전',true);
        rounds.push({label:'승강 최종전(합산)',ties:[ud2]});
        if(ud2.winner===challenger){
          promoted.push(challenger); relegated.push(uClub2);
          lines.push(po.name+': '+CLUBS[challenger].name+' 승격 / '+CLUBS[uClub2].name+' 강등');
        } else {
          stayed.push(uClub2);
          lines.push(po.name+': '+CLUBS[uClub2].name+' 잔류');
        }
      }
    } else if(po.type==='chiiki_cl'){
      var rChamps=[], li2, lgs=po.lowers||[po.lower];
      for(li2=0;li2<lgs.length;li2++){
        var lt=standings(lgs[li2]);
        if(lt.length) rChamps.push(lt[0]);
      }
      if(rChamps.length>=4){
        var qfPool=shuffle(rChamps.slice()).slice(0,8);
        var qfTies=[], sfPool=[];
        for(li2=0;li2+1<qfPool.length;li2+=2){
          var qm=runPlayoffTie(qfPool[li2],qfPool[li2+1],'지역CL 8강',false);
          qfTies.push(qm); sfPool.push(qm.winner);
        }
        rounds.push({label:'전국지역CL 8강',ties:qfTies});
        var sfTies=[], fPool=[];
        for(li2=0;li2+1<sfPool.length;li2+=2){
          var sm=runPlayoffTie(sfPool[li2],sfPool[li2+1],'지역CL 준결승',false);
          sfTies.push(sm); fPool.push(sm.winner);
        }
        rounds.push({label:'전국지역CL 준결승',ties:sfTies});
        if(fPool.length>=2){
          var fm=runPlayoffTie(fPool[0],fPool[1],'지역CL 결승',false);
          rounds.push({label:'전국지역CL 결승',ties:[fm]});
          promoted.push(fm.winner);
          lines.push('전국지역CL 우승: '+CLUBS[fm.winner].name+' JFL 직행 승격!');
          var uClub3=uTbl[uTbl.length-2];
          if(uClub3&&fm.loser){
            var ud3=runPlayoffTie(fm.loser,uClub3,'JFL·지역CL 승강전',true);
            rounds.push({label:'JFL·지역CL 승강 PO(합산)',ties:[ud3]});
            if(ud3.winner===fm.loser){
              promoted.push(fm.loser); relegated.push(uClub3);
              lines.push('JFL 승강 PO: '+CLUBS[fm.loser].name+' 승격 / '+CLUBS[uClub3].name+' 강등');
            } else {
              stayed.push(uClub3);
              lines.push('JFL 승강 PO: '+CLUBS[uClub3].name+' 잔류');
            }
          }
        }
      }
    }
    G.playoffs[po.id]={id:po.id,name:po.name,upper:po.upper,lower:po.lower,lowers:po.lowers||null,type:po.type,season:poSeasonKey,rounds:rounds,promoted:promoted,relegated:relegated,stayed:stayed};
    if(!G.prevPlayoffs[poSeasonKey]) G.prevPlayoffs[poSeasonKey]={};
    G.prevPlayoffs[poSeasonKey][po.id]=G.playoffs[po.id];
    var pi;
    for(pi=0;pi<promoted.length;pi++){
      if(playersAt(promoted[pi]).length){ addFeed('🎉',CLUBS[promoted[pi]].name+' — '+po.name+' 승리, 승격 확정!'); addRep(6,'플레이오프 승격'); }
    }
    for(pi=0;pi<relegated.length;pi++){
      if(playersAt(relegated[pi]).length){ addFeed('📉',CLUBS[relegated[pi]].name+' — '+po.name+' 패배, 강등 확정...'); }
    }
    var hasMyPo=false;
    for(var mli=0;mli<G.players.length;mli++){
      var mpc=G.players[mli].clubId;
      if(!mpc||!CLUBS[mpc]) continue;
      var mplg=CLUBS[mpc].league;
      if(mplg===po.upper||mplg===po.lower||(po.lowers&&po.lowers.indexOf(mplg)>=0)){ hasMyPo=true; break; }
    }
    if(hasMyPo&&rounds.length){
      var tieLines=[], myPoPl=null, myPoClub=null;
      for(var rdi=0;rdi<rounds.length;rdi++){
        for(var tdi=0;tdi<(rounds[rdi].ties||[]).length;tdi++){
          var td=rounds[rdi].ties[tdi];
          tieLines.push('['+rounds[rdi].label+'] '+CLUBS[td.h].name+' '+td.ga+':'+td.gb+' '+CLUBS[td.a].name+' → '+CLUBS[td.winner].name+(td.pk?' ('+td.pk+')':''));
        }
      }
      var allPoClubs=promoted.concat(relegated,stayed);
      for(var aci=0;aci<allPoClubs.length;aci++){
        var aps=playersAt(allPoClubs[aci]);
        if(aps.length){ myPoPl=aps[0]; myPoClub=allPoClubs[aci]; break; }
      }
      var pdSum=(promoted.length?promoted.map(function(c){return CLUBS[c].name;}).join(', ')+' 승격 확정. ':'')+
                (relegated.length?relegated.map(function(c){return CLUBS[c].name;}).join(', ')+' 강등. ':'')+
                (stayed.length?stayed.map(function(c){return CLUBS[c].name;}).join(', ')+' 잔류 성공.':'');
      var pdNote=myPoPl?('우리 에이전시 소속 '+myPoPl.name+'('+(CLUBS[myPoPl.clubId]?CLUBS[myPoPl.clubId].name:'')+')이(가) 활약한 무대에서도 희비가 엇갈렸다.'):null;
      publish('playoff_detail',{
        name:po.name,
        headline:po.name+' 결산 — '+(promoted.length?CLUBS[promoted[0]].name+' 승격':(stayed.length?CLUBS[stayed[0]].name+' 잔류 확정':'최종 결과')),
        deck:pdSum.trim(),
        summary:po.name+' 일정이 모두 종료됐다. '+pdSum.trim(),
        tieLines:tieLines,
        playerNote:pdNote,
        league:po.upper,
        clubId:myPoClub||(promoted[0]||stayed[0]||null),
        playerId:myPoPl?myPoPl.id:null
      });
    }
  }
  var scopedLines=[];
  for(i=0;i<lines.length;i++){
    if(G.players&&G.players.length) scopedLines.push(lines[i]);
  }
  if(scopedLines.length) publish('playoff',{autumn:!!isAutumn,lines:scopedLines});
}
function awardLeagueIndividuals(isAutumn, seasonLabel){
  var byLg={}, i, p;
  for(i=0;i<G.players.length;i++){
    p=G.players[i];
    if(!p.clubId||!CLUBS[p.clubId]) continue;
    if(!!isAutumnClub(p.clubId)!==!!isAutumn) continue;
    var lgId=CLUBS[p.clubId].league;
    if(!lgId||!LEAGUES[lgId]) continue;
    if(!byLg[lgId]) byLg[lgId]=[];
    byLg[lgId].push(p);
  }
  for(var lgId in byLg){
    if(!has(byLg,lgId)) continue;
    var list=byLg[lgId], lgName=LEAGUES[lgId].name||'리그', lgR=leagueRounds(lgId);
    var minMvp=Math.max(8,Math.floor(lgR*0.5));
    var minGk=Math.max(8,Math.floor(lgR*0.52));
    var minBest=Math.max(10,Math.floor(lgR*0.58));
    var minGoal=Math.max(7,Math.floor(lgR*0.35));
    var minAst=Math.max(5,Math.floor(lgR*0.22));
    var bestMvp=null, bestMvpScore=-1;
    var bestGk=null, bestGkAvg=-1;
    var bestYoung=null, bestYoungAvg=-1;
    var topGoal=null, topAst=null;
    for(i=0;i<list.length;i++){
      p=list[i];
      var avg=p.s.rn?p.s.rsum/p.s.rn:0;
      if(p.s.goal>=minGoal&&(!topGoal||p.s.goal>topGoal.s.goal)) topGoal=p;
      if(p.s.ast>=minAst&&(!topAst||p.s.ast>topAst.s.ast)) topAst=p;
      if(avg>=7.5&&p.s.app>=minMvp){
        var mScore=avg*100+(p.s.goal+p.s.ast)*0.5;
        if(mScore>bestMvpScore){ bestMvp=p; bestMvpScore=mScore; }
      }
      if(p.pos==='GK'&&avg>=7.0&&p.s.app>=minGk&&avg>bestGkAvg){ bestGk=p; bestGkAvg=avg; }
      if(p.age<=22&&avg>=7.0&&p.s.app>=minMvp&&avg>bestYoungAvg){ bestYoung=p; bestYoungAvg=avg; }
    }
    if(bestMvp){ publish('award',{playerId:bestMvp.id,kind:'리그 MVP'}); histAwardPush(bestMvp,'⭐ '+seasonLabel+' '+lgName+' MVP'); boostSeasonOvr(bestMvp,1,'리그 MVP'); }
    if(bestGk){ publish('award',{playerId:bestGk.id,kind:'최우수 GK'}); histAwardPush(bestGk,'🧤 '+seasonLabel+' '+lgName+' 최우수 GK'); boostSeasonOvr(bestGk,1,'최우수 GK'); }
    if(bestYoung&&bestYoung!==bestMvp){ publish('award',{playerId:bestYoung.id,kind:'영플레이어상'}); histAwardPush(bestYoung,'🌟 '+seasonLabel+' '+lgName+' 영플레이어상'); boostSeasonOvr(bestYoung,1,'영플레이어상'); }
    if(topGoal){ publish('award',{playerId:topGoal.id,kind:'득점왕'}); histAwardPush(topGoal,'🥇 '+seasonLabel+' '+lgName+' 득점왕'); boostSeasonOvr(topGoal,1,'득점왕'); }
    if(topAst){ publish('award',{playerId:topAst.id,kind:'도움왕'}); histAwardPush(topAst,'🥇 '+seasonLabel+' '+lgName+' 도움왕'); boostSeasonOvr(topAst,1,'도움왕'); }
    for(i=0;i<list.length;i++){
      p=list[i];
      if(p===bestMvp||p===bestGk||p===bestYoung) continue;
      var avg2=p.s.rn?p.s.rsum/p.s.rn:0;
      if(avg2>=7.15&&p.s.app>=minBest&&chance(0.4)){
        publish('award',{playerId:p.id,kind:'베스트 XI'}); histAwardPush(p,'🏅 '+seasonLabel+' '+lgName+' 베스트 XI'); boostSeasonOvr(p,1,'베스트 XI');
      }
    }
  }
}
function endAutumnSeason(){
  var yr=+G.date.slice(0,4), prevAutYr=yr-1, autLabel=prevAutYr+'-'+String(yr).slice(-2);
  var i, lgId, champ;
  if(!G.prevTables) G.prevTables={};
  var autSnap={};
  for(i=0;i<LEAGUE_ORDER.length;i++){
    lgId=LEAGUE_ORDER[i];
    if(!isAutumnLeague(lgId)) continue;
    champ=standings(lgId)[0];
    G.finalTables[lgId]=standings(lgId);
    if(G.leagues[lgId]&&G.leagues[lgId].table){
      var tblCopy={}, cidK;
      for(cidK in G.leagues[lgId].table){ if(has(G.leagues[lgId].table,cidK)) tblCopy[cidK]=G.leagues[lgId].table[cidK].slice(); }
      autSnap[lgId]={ids:G.finalTables[lgId].slice(),tbl:tblCopy};
    }
    if(playersAt(champ).length && !(G.leagues[lgId]&&G.leagues[lgId]._champRecorded)){
      if(G.leagues[lgId]) G.leagues[lgId]._champRecorded=true;
      addRep(10,'리그 우승'); addClubTrust(champ,6);
      var lps=playersAt(champ);
      for(var li=0;li<lps.length;li++){
        if(lps[li].s&&lps[li].s.app>=5) histAwardPush(lps[li],'🏆 '+autLabel+' '+LEAGUES[lgId].name+' 우승');
      }
    }
  }
  G.prevTables['aut_'+prevAutYr]=autSnap;
  publishEuroSeasonEnd();
  resolvePlayoffs(true);
  awardLeagueIndividuals(true, autLabel);
  G.rolloverAutumn=promRelPlanFor(true);
  var champSet={}, promoSet={};
  for(var fk in G.finalTables){ if(has(G.finalTables,fk)&&isAutumnLeague(fk)&&G.finalTables[fk].length) champSet[G.finalTables[fk][0]]=1; }
  for(i=0;i<(G.rolloverAutumn||[]).length;i++){
    var mv=G.rolloverAutumn[i], fL=LEAGUES[mv.from], tL=LEAGUES[mv.to];
    if(fL&&tL&&tL.tier<fL.tier) promoSet[mv.club]=1;
  }
  for(i=0;i<G.players.length;i++){
    var cp=G.players[i];
    if(!cp.clubId||!isAutumnClub(cp.clubId)||cp.s.app<5) continue;
    var cpLg=G.leagues[CLUBS[cp.clubId].league];
    var hadEarlyBoost=!!(cpLg&&cpLg._champRecorded&&champSet[cp.clubId]);
    if(hadEarlyBoost){
      if(promoSet[cp.clubId]) boostSeasonOvr(cp,1,'승격 확정');
    } else {
      if(champSet[cp.clubId]&&promoSet[cp.clubId]) boostSeasonOvr(cp,2,'리그 우승·승격');
      else if(champSet[cp.clubId]) boostSeasonOvr(cp,1,'리그 우승');
      else if(promoSet[cp.clubId]) boostSeasonOvr(cp,1,'승격 확정');
    }
  }
  addFeed('🗓',autLabel+' 추춘제 시즌 종료 — 승강제 확정');
}
function newAutumnSeason(){
  var yr=+G.date.slice(0,4), prevAutYr=yr-1, i, p, k;
  if(G.playoffs){
    for(var apk in G.playoffs){
      if(has(G.playoffs,apk)&&isAutumnLeague(G.playoffs[apk].upper)) delete G.playoffs[apk];
    }
  }
  if(G.rolloverAutumn){
    for(i=0;i<G.rolloverAutumn.length;i++){
      var mv=G.rolloverAutumn[i];
      moveClub(mv.club,mv.to);
      if(LEAGUES[mv.to]&&LEAGUES[mv.from]&&LEAGUES[mv.to].tier!==LEAGUES[mv.from].tier){
        var pps=playersAt(mv.club), isUp=LEAGUES[mv.to].tier<LEAGUES[mv.from].tier;
        var tag=(isUp?'⬆️ ':'⬇️ ')+prevAutYr+'-'+String(yr).slice(-2)+' '+LEAGUES[mv.to].name+(isUp?' 승격':' 강등');
        for(var ppi=0;ppi<pps.length;ppi++){
          var rp=pps[ppi];
          histAwardPush(rp,tag);
          histClose(rp,isUp?'승격':'강등',yr);
          rp.s={app:0,start:0,sub:0,goal:0,ast:0,rsum:0,rn:0,min:0,mom:0};
          histPush(rp,mv.club,'현 소속');
        }
      }
    }
    G.rolloverAutumn=null;
  }
  for(k in G.leagues){
    if(!has(G.leagues,k)||!isAutumnLeague(k)) continue;
    var ids=G.members[k];
    G.leagues[k]={round:0,order:shuffle(ids.slice()),table:{}};
    for(i=0;i<ids.length;i++) G.leagues[k].table[ids[i]]=[0,0,0,0,0,0];
  }
  for(i=0;i<G.players.length;i++){
    p=G.players[i];
    if(!p.clubId||!isAutumnClub(p.clubId)) continue;
    if(p.history&&p.history.length) histBank(p.history[p.history.length-1],p);
    p.s={app:0,start:0,sub:0,goal:0,ast:0,min:0,rsum:0,rn:0,mom:0};
    p.recent=[]; p.bench=0; p.asked=0; p.noRenew=false;
  }
  addFeed('🍂',yr+'-'+String(yr+1).slice(-2)+' 추춘제 시즌 개막 준비 — 승격·강등 반영 완료');
  G.tick.events.push(yr+'-'+String(yr+1).slice(-2)+' 추춘제 시즌 개막');
}
function endSeason(){
  var i,lgId,champ,lines=[],k;
  var headlineLeagues=['kr1','usa1','bra1','arg1'];
  if(!G.prevTables) G.prevTables={};
  var snap={};
  for(i=0;i<LEAGUE_ORDER.length;i++){
    lgId=LEAGUE_ORDER[i];
    if(isAutumnLeague(lgId)) continue;
    champ=standings(lgId)[0];
    G.finalTables[lgId]=standings(lgId);
    if(G.leagues[lgId]&&G.leagues[lgId].table){
      var tblCopy={}, cidK;
      for(cidK in G.leagues[lgId].table){ if(has(G.leagues[lgId].table,cidK)) tblCopy[cidK]=G.leagues[lgId].table[cidK].slice(); }
      snap[lgId]={ids:G.finalTables[lgId].slice(),tbl:tblCopy};
    }
    if(headlineLeagues.indexOf(lgId)>=0) lines.push(LEAGUES[lgId].name+' — '+CLUBS[champ].name);
    if(playersAt(champ).length && !(G.leagues[lgId]&&G.leagues[lgId]._champRecorded)){
      if(G.leagues[lgId]) G.leagues[lgId]._champRecorded=true;
      addRep(10,'리그 우승'); addClubTrust(champ,6);
      var lps=playersAt(champ);
      for(var li=0;li<lps.length;li++){
        if(lps[li].s&&lps[li].s.app>=5) histAwardPush(lps[li],'🏆 '+G.season+' '+LEAGUES[lgId].name+' 우승');
      }
    }
  }
  G.prevTables[G.season]=snap;
  var ptKeys=Object.keys(G.prevTables).sort();
  while(ptKeys.length>10){ delete G.prevTables[ptKeys.shift()]; }
  resolvePlayoffs(false);
  G.trophies.push({year:G.season,comp:'리그',club:G.finalTables.kr1?G.finalTables.kr1[0]:standings('kr1')[0]});
  publish('season',{final:true,lines:lines});
  awardLeagueIndividuals(false, String(G.season));
  G.rollover=promRelPlanFor(false);
  var champSet={}, promoSet={};
  for(var fk in G.finalTables){ if(has(G.finalTables,fk)&&!isAutumnLeague(fk)&&G.finalTables[fk].length) champSet[G.finalTables[fk][0]]=1; }
  for(i=0;i<G.rollover.length;i++){
    var mv=G.rollover[i], fL=LEAGUES[mv.from], tL=LEAGUES[mv.to];
    if(fL&&tL&&tL.tier<fL.tier) promoSet[mv.club]=1;
  }
  for(i=0;i<G.players.length;i++){
    var cp=G.players[i];
    if(!cp.clubId||isAutumnClub(cp.clubId)||cp.s.app<5) continue;
    var cpLg=(CLUBS[cp.clubId]&&G.leagues[CLUBS[cp.clubId].league])?G.leagues[CLUBS[cp.clubId].league]:null;
    var hadEarlyBoost=!!(cpLg&&cpLg._champRecorded&&champSet[cp.clubId]);
    if(hadEarlyBoost){
      if(promoSet[cp.clubId]) boostSeasonOvr(cp,1,'승격 확정');
    } else {
      if(champSet[cp.clubId]&&promoSet[cp.clubId]) boostSeasonOvr(cp,2,'리그 우승·승격');
      else if(champSet[cp.clubId]) boostSeasonOvr(cp,1,'리그 우승');
      else if(promoSet[cp.clubId]) boostSeasonOvr(cp,1,'승격 확정');
    }
  }
  for(i=0;i<G.players.length;i++){
    var q=G.players[i];
    if(q.until<=G.season&&chance(0.35)&&q.clubId&&!isAutumnClub(q.clubId)){
      if(q.ovr<CLUBS[q.clubId].str-2){
        addFeed('📄',q.name+' — 구단 재계약 불가 통보');
        q.noRenew=true;
      }
    }
  }
  addFeed('🗓',G.season+' 춘추제 시즌 종료 — 승강제 확정');
}
function canPromoteTo(cid,targetLgId){
  var c=CLUBS[cid]; if(!c) return false;
  if(/\s(B|II)$/.test(c.name)){
    var tgtL=LEAGUES[targetLgId];
    if(tgtL&&tgtL.tier===1) return false;
    var base=c.name.replace(/\s(B|II)$/,'').trim();
    var mem=(G.members&&G.members[targetLgId])||[];
    for(var mi=0;mi<mem.length;mi++){
      if(CLUBS[mem[mi]]&&CLUBS[mem[mi]].name===base) return false;
    }
  }
  return true;
}
function promRelPlanFor(autumnMode){
  var i,j,moves=[],seenMove={},lg,downs,tbl,picked,targets;
  for(i=0;i<LEAGUE_DEF.length;i++){
    lg=LEAGUE_DEF[i];
    if(autumnMode!==undefined && isAutumnLeague(lg.id)!==!!autumnMode) continue;
    if(!G.finalTables[lg.id]) continue;
    if(lg.down>0&&lg.downTo.length){
      downs=G.finalTables[lg.id].slice(-lg.down);
      targets=lg.downTo;
      for(j=0;j<downs.length;j++){
        if(!seenMove[downs[j]]){ seenMove[downs[j]]=1; moves.push({club:downs[j],from:lg.id,to:targets[j%targets.length]}); }
      }
    }
    if(lg.up>0&&lg.upTo.length){
      tbl=G.finalTables[lg.id]; picked=0;
      for(j=0;j<tbl.length&&picked<lg.up;j++){
        if(!seenMove[tbl[j]]&&canPromoteTo(tbl[j],lg.upTo[0])){
          seenMove[tbl[j]]=1; moves.push({club:tbl[j],from:lg.id,to:lg.upTo[0]}); picked++;
        }
      }
    }
  }
  if(G.playoffs){
    for(var pk in G.playoffs){
      if(!has(G.playoffs,pk)) continue;
      var po=G.playoffs[pk];
      if(autumnMode!==undefined && isAutumnLeague(po.upper)!==!!autumnMode) continue;
      for(j=0;j<(po.promoted||[]).length;j++){
        var pc=po.promoted[j];
        if(!seenMove[pc]){ seenMove[pc]=1; moves.push({club:pc,from:po.lower,to:po.upper}); }
      }
      for(j=0;j<(po.relegated||[]).length;j++){
        var rc=po.relegated[j];
        if(!seenMove[rc]){ seenMove[rc]=1; moves.push({club:rc,from:po.upper,to:po.lower}); }
      }
    }
  }
  return moves;
}
function promRelPlan(){ return promRelPlanFor(undefined); }
function newSeason(){
  var yr=+G.date.slice(0,4), i, p, c, k;
  G.season=yr; G.cal.played=0; G.winter=null;
  if(G.playoffs){
    for(var spk in G.playoffs){
      if(has(G.playoffs,spk)&&!isAutumnLeague(G.playoffs[spk].upper)) delete G.playoffs[spk];
    }
  }
  // apply promotions (춘추제만)
  if(G.rollover){
    for(i=0;i<G.rollover.length;i++){
      var mv=G.rollover[i];
      if(isAutumnLeague(mv.from)) continue;
      moveClub(mv.club,mv.to);
      if(LEAGUES[mv.to]&&LEAGUES[mv.from]&&LEAGUES[mv.to].tier!==LEAGUES[mv.from].tier){
        var pps=playersAt(mv.club), isUp=LEAGUES[mv.to].tier<LEAGUES[mv.from].tier;
        var tag=(isUp?'⬆️ ':'⬇️ ')+(yr-1)+' '+LEAGUES[mv.to].name+(isUp?' 승격':' 강등');
        for(var ppi=0;ppi<pps.length;ppi++){
          var rp=pps[ppi];
          histAwardPush(rp,tag);
          histClose(rp,isUp?'승격':'강등',yr-1);
          rp.s={app:0,start:0,sub:0,goal:0,ast:0,rsum:0,rn:0,min:0,mom:0};
          histPush(rp,mv.club,'현 소속');
        }
      }
    }
    G.rollover=null;
  }
  // reset league states (춘추제만 초기화 — 추춘제는 07-01에 초기화)
  for(k in G.leagues){ if(!has(G.leagues,k)||isAutumnLeague(k)) continue;
    var ids=G.members[k];
    G.leagues[k]={round:0,order:shuffle(ids.slice()),table:{}};
    for(i=0;i<ids.length;i++) G.leagues[k].table[ids[i]]=[0,0,0,0,0,0];
  }
  // players: age, aging, contract expiry
  for(i=0;i<G.players.length;i++){
    p=G.players[i];
    var isAutP=isAutumnClub(p.clubId);
    if(!isAutP && p.history&&p.history.length) histBank(p.history[p.history.length-1],p);
    p.age++;
    var isGK=(p.pos==='GK'), hardAge=isGK?40:38, softAge=isGK?36:34;
    if(p.retiring||p.age>=hardAge){
      var lastCName=(p.clubId&&CLUBS[p.clubId])?CLUBS[p.clubId].name:'FA';
      if(p.clubId) histClose(p,'현역 은퇴',yr-1);
      var retAwards=[], hi;
      for(hi=0;hi<(p.history||[]).length;hi++) if(p.history[hi].aw&&p.history[hi].aw.length) retAwards=retAwards.concat(p.history[hi].aw);
      if(!G.retired) G.retired=[];
      var retSnap={id:p.id,name:p.name,pos:p.pos,nat:p.nat,age:p.age-1,ovr:p.ovr,
        care:JSON.parse(JSON.stringify(p.care||{app:0,goal:0,ast:0})),lastClub:lastCName,season:yr-1,awards:retAwards};
      G.retired.unshift(retSnap);
      G.players.splice(i,1); i--;
      addFeed('🎖️',p.name+' 현역 은퇴 — 명예의 전당 등재');
      addRep((retSnap.care.app>=200?8:5),'선수 은퇴');
      publish('retire',{retired:retSnap});
      continue;
    }
    if(!isAutP){
      p.s={app:0,start:0,sub:0,goal:0,ast:0,min:0,rsum:0,rn:0,mom:0};
      p.recent=[]; p.bench=0; p.asked=0; p.noRenew=false;
    }
    if(p.age<=22&&p.ovr<p.pot) setOvr(p, Math.min(p.pot,p.ovr+ri(0,2)));
    else if(p.age>=31&&chance(0.65)) setOvr(p, Math.max(40,p.ovr-ri(0,2)));
    if(!p.retiring&&p.age>=softAge&&chance(p.age>=softAge+2?0.55:0.28)){
      p.retiring=true;
      pushMail({from:p.name,role:'소속 선수',ic:'🎖️',playerId:p.id,
        subject:'[은퇴 예고] 올 '+yr+' 시즌을 끝으로 은퇴하려 합니다',
        body:['대표님, 저도 이제 '+p.age+'세가 되어 체력적으로 한계를 느끼고 있습니다.',
          '올 '+yr+' 시즌을 마지막으로 현역 생활을 마무리하려 합니다. 마지막까지 후회 없이 뛰겠습니다.']});
      addFeed('🎖️',p.name+' — 올 시즌 끝으로 은퇴 예고');
      publish('retire_warn',{player:p});
    }
    if(!isAutumnClub(p.clubId)&&p.until<yr){
      if(p.clubId){
        addFeed('📄',p.name+' — 계약 만료, FA(자유계약) 공시');
        publish('release',{playerId:p.id,expired:true});
        histClose(p,'계약 만료',yr-1);
        p.clubId=null; p.loanFrom=null; p.loanUntil=null;
      }
      p.status='FA'; p.salary=0; p.until=0; p.contractEnd='';
    }
    refreshStatus(p);
    if(p.clubId&&!p.captain&&p.status==='핵심 주전'&&p.age>=27&&chance(0.30)){
      p.captain=true;
      publish('captain',{playerId:p.id});
      addRep(4,'주장 선임');
    }
  }
  G.prevCupWinners={};
  if(G.cups){
    var ck;
    for(ck in G.cups){
      if(has(G.cups,ck)&&G.cups[ck]&&G.cups[ck].winner) G.prevCupWinners[ck]=G.cups[ck].winner;
    }
  }
  setupCups(); setupContinental(false); genScouts(14);
  addFeed('🌱',yr+' 시즌 개막 준비 — 승강제 반영 완료');
  publish('season',{open:true});
  G.tick.events.push(yr+' 시즌 개막 — 승격·강등 반영');
}
function moveClub(cid,toLg){
  var from=leagueOfClub(cid), i;
  if(from&&G.members[from]){ i=G.members[from].indexOf(cid); if(i>=0) G.members[from].splice(i,1); }
  G.members[toLg].push(cid);
  CLUBS[cid].league=toLg;
  CLUBS[cid].leagueName=LEAGUES[toLg].name;
}

/* ---------- scouting ---------- */
/* 아시아·동남아·약소 리그 몸값 현실화 — 리그별 계수 (없는 리그는 conf 기본값) */
var LEAGUE_VALUE_FACTOR={
  /* 초약소·세미프로 */mng1:0.16,mng2:0.11,myn1:0.16,gum1:0.14,mw1:0.16,
  /* 동남아 2·3부·도시국가·오세아니아 소규모 */vie2:0.26,mys2:0.28,tha2:0.26,tha3:0.15,sgp1:0.30,hkg1:0.30,mac1:0.28,mdv1:0.26,nzl1:0.32,
  /* 동남아 1부 */vie1:0.48,mys1:0.52,tha1:0.46,idn1:0.44,
  /* 아프리카 주요 리그 */za1:0.55,eg1:0.55
};
/* 리그별 연봉 바닥선·배율 (동남아·약소 리그) */
var LEAGUE_SALARY_FACTOR={
  mng1:[5000000,0.55],mng2:[4000000,0.45],myn1:[5000000,0.55],gum1:[5000000,0.55],mw1:[5000000,0.55],
  vie2:[8000000,0.70],mys2:[8000000,0.70],tha2:[8000000,0.70],tha3:[5500000,0.55],sgp1:[8000000,0.70],hkg1:[8000000,0.70],mac1:[7000000,0.70],mdv1:[6500000,0.70],
  vie1:[10000000,0.85],mys1:[10000000,0.85],tha1:[10000000,0.85],idn1:[10000000,0.85],
  za1:[12000000,0.60],eg1:[12000000,0.60]
};
function valueFactor(c){
  var t=c.tier||4;
  if(c&&c.league&&has(LEAGUE_VALUE_FACTOR,c.league)) return LEAGUE_VALUE_FACTOR[c.league];
  if(c.conf==='KOR') return [0,1.0,0.5,0.26,0.12,0.05,0.02][t]||0.1;
  if(c.conf==='JPN') return [0,1.1,0.55,0.3,0.14,0.06,0.02][t]||0.1;
  if(c.conf==='EUR') return [0,1.4,0.72,0.4,0.2][t]||0.2;
  if(c.conf==='SAM') return [0,1.2,0.6,0.34][t]||0.3;
  if(c.conf==='AME') return [0,1.0,0.5][t]||0.4;
  if(c.conf==='AFR') return [0,0.9,0.46,0.28][t]||0.22;
  return [0,0.95,0.5,0.3][t]||0.25;
}
function estValue(ovr,age,cid){
  var c=CLUBS[cid]||{tier:2,conf:'KOR'};
  var f=valueFactor(c);
  var base=0.08*Math.pow(1.185,ovr-40);
  var ageF=age<=21?1.3:age<=24?1.18:age<=27?1:age<=30?0.72:age<=33?0.38:0.15;
  return Math.max(1000000,Math.round(base*f*ageF*100000000/1000000)*1000000);
}
function estSalary(ovr,cid){
  var v=estValue(ovr,26,cid), c=CLUBS[cid], floor=15000000, mul=1;
  var sfg=(c&&c.league&&has(LEAGUE_SALARY_FACTOR,c.league))?LEAGUE_SALARY_FACTOR[c.league]:null;
  if(sfg){ floor=sfg[0]; mul=sfg[1]; }
  else if(c&&(c.conf==='KOR'||c.conf==='JPN')) floor=c.tier>=5?6000000:12000000;
  else if(c&&c.conf==='AFR') floor=c.tier>=5?5000000:9000000;
  else if(c&&c.conf==='ARB'){ floor=45000000; mul=2.1; }
  else if(c&&(c.league==='chn1'||c.league==='chn2')){ floor=30000000; mul=1.65; }
  return Math.max(floor,Math.round(v*0.22*mul/1000000)*1000000);
}
function scoutBands(){
  var lv=G.agency.rep;
  if(lv<=1) return {lo:36,hi:58};
  if(lv===2) return {lo:44,hi:64};
  if(lv===3) return {lo:52,hi:70};
  if(lv===4) return {lo:58,hi:78};
  return {lo:64,hi:86};
}
/* ---------- 스카우트 망(권역) ---------- */
function netOpen(rid){
  if(!G.agency) return false;
  if(rid==='kr') return true;
  if(G.agency.branches&&G.agency.branches[rid]) return true;
  if(G.agency.trips&&G.agency.trips[rid]) return diffDays(G.date,G.agency.trips[rid])>=0;
  return false;
}
function branchList(){
  var out=[], i, r;
  for(i=0;i<REGIONS.length;i++){
    r=REGIONS[i];
    if(r.id==='kr') continue;
    if(G.agency.branches&&G.agency.branches[r.id]) out.push(r);
  }
  return out;
}
function monthlyBranchCost(){
  var arr=branchList(), s=0, i;
  for(i=0;i<arr.length;i++) s+=arr[i].salary;
  return s;
}
function tripLeft(rid){
  var u=G.agency.trips&&G.agency.trips[rid];
  if(!u) return -1;
  return diffDays(G.date,u)+1;
}
function regionOfClub(cid){ return regionOfLeague(leagueOfClub(cid)); }
/* 입지에 맞는 리그 = 입지별 최소 티어 이상 + 개방된 권역 */
function scoutPool(only){
  var lv=G.agency.rep, minTier=lv<=1?4:(lv===2?3:(lv===3?2:1));
  var out=[], i, lg, L, r, afrOpen=netOpen('afr'), samOpen=netOpen('sam');
  for(i=0;i<LEAGUE_ORDER.length;i++){
    lg=LEAGUE_ORDER[i]; L=LEAGUES[lg];
    if(!L) continue;
    r=regionOfLeague(lg);
    if(!r||!netOpen(r)) continue;
    if(only){ if(r!==only) continue; }
    else if(L.tier<minTier && !(r==='afr'&&afrOpen) && !(r==='sam'&&samOpen)) continue;
    if(!G.members[lg]||!G.members[lg].length) continue;
    out.push(lg);
  }
  if(!out.length&&!only) out=['krhs','kruni','kr4'];
  return out;
}
function faRegionPick(){
  var opts=['kr'], i, r;
  for(i=0;i<REGIONS.length;i++){
    r=REGIONS[i];
    if(r.id!=='kr'&&netOpen(r.id)) opts.push(r.id);
  }
  return pick(opts);
}
/* 한국 명단 내 외국인 수 — 소속(리그·고교·대학)과 FA를 따로 센다 */
function krForeignCount(list){
  var i,n=0,f=0,a=list||G.scouts;
  for(i=0;i<a.length;i++){
    if(a[i].region!=='kr') continue;
    if(a[i].nat==='KR') continue;
    if(a[i].fa) f++; else n++;
  }
  return {club:n,fa:f};
}
function genScouts(n,only,append){
  var b=scoutBands(), pool=scoutPool(only), i, cid, c, ovr, age, nat, out=[], nm, fa, until, lg2, sreg, fr, tier;
  if(!pool.length) return [];
  if(!only&&!append&&n<12) n=ri(12,15);
  var cnt=krForeignCount((only||append)?G.scouts:null);
  var krClubF=cnt.club, krFaF=cnt.fa;
  for(i=0;i<n;i++){
    fa=chance(0.14);
    if(fa){ cid=null; fr=only||faRegionPick(); sreg=fr; c={conf:regionConf(fr),tier:4}; }
    else { lg2=pick(pool); cid=pick(G.members[lg2]); c=CLUBS[cid]; sreg=regionOfLeague(lg2); }
    tier=c.tier||4;
    var isBig5=(!fa&&lg2&&/^(eng1|esp1|ger1|ita1|fra1)$/.test(lg2));
    if(tier===6){
      age=ri(17,19);
      ovr=ri(26,36);
    } else if(tier===5){
      age=ri(19,23);
      ovr=ri(32,42);
    } else if(!fa&&tier===4){
      age=ri(18,28);
      ovr=clamp(ri(Math.min(b.lo,36),Math.min(b.hi,45)),35,45);
    } else if(!fa&&tier===3){
      age=ri(18,28);
      var cap3=(sreg==='eur')?56:50;
      ovr=clamp(ri(Math.min(b.lo,42),Math.min(b.hi,cap3)),40,cap3);
    } else if(!fa&&tier===2){
      age=ri(18,29);
      var cap2=(sreg==='eur')?68:58;
      ovr=clamp(ri(Math.min(b.lo,48),Math.min(b.hi,cap2)),44,cap2);
    } else if(!fa){
      age=ri(18,29);
      var cap1=isBig5?86:((sreg==='eur'||sreg==='sa'||sreg==='arb')?74:68);
      ovr=clamp(ri(Math.min(b.lo,isBig5?b.lo:52),Math.min(b.hi,cap1)),isBig5?56:48,cap1);
    } else {
      age=ri(18,29);
      var capFa=(sreg==='eur')?82:69;
      ovr=clamp(ri(Math.min(b.lo,48),Math.min(b.hi,capFa)),38,capFa);
    }
    if(ovr>72&&tier<5) age=ri(19,27);
    /* ---- 국적: 한국 명단은 한국인 위주, 해외는 권역별 다양성 ---- */
    nat='KR';
    if(sreg==='kr'){
      if(cid&&tier>=5){ nat='KR'; }                 /* 고교·대학 유망주는 전원 한국인 */
      else if(fa){                                   /* FA는 한국인 위주 + 외국인 1~2명 (브라질 60% + 전세계 랜덤 40%) */
        if(krFaF<2&&chance(0.22)){ nat=chance(0.60)?'BR':pickNatWorld(); if(nat!=='KR') krFaF++; else nat='KR'; }
        else nat='KR';
      } else {                                       /* 한국 1~4부 소속: 1·2부만 외국인 최대 1명 (브라질 60% + 전세계 랜덤 40%) */
        var canF=(tier<=2&&krClubF<1);
        if(canF&&chance(0.18)){ nat=chance(0.60)?'BR':pickNatWorld(); if(nat!=='KR') krClubF++; else nat='KR'; }
        else nat='KR';
      }
    } else {
      nat=pickNatInRegion(sreg, fa?null:lg2);
    }
    nm=genName(nat);
    until = fa?0:((c.tier>=5)?0:(G.season+ri(1,4)));
    var sps=pickPos();
    out.push({id:'s'+(G.nid++),name:nm,nat:nat,age:age,pos:sps,ovr:ovr,
      pot:clamp(ovr+ri(0,14),ovr,90),clubId:cid,until:until,fa:fa,interest:ri(30,78),cost:3000000,region:sreg,
      history:genCareer({nat:nat,age:age,pos:sps,ovr:ovr,cid:cid,fa:fa,region:sreg}),
      note:fa?'FA (자유계약)':(age<=19&&c.tier>=5?'유스 출신 유망주':(age>=28?'즉시 전력감':'검증 단계'))});
  }
  if(only){ G.scouts=out.concat(G.scouts).slice(0,100); }
  else if(append){ G.scouts=G.scouts.concat(out).slice(0,100); }
  else { G.scouts=out.slice(0,100); G.lastScout=G.date; }
  return out;
}
/* 명단이 줄어도 최소 10~15명은 보이도록 보충 (최대 100명) */
function visibleScoutCount(){
  var i,n=0,s;
  for(i=0;i<G.scouts.length;i++){
    s=G.scouts[i];
    if(s.region&&!netOpen(s.region)) continue;
    n++;
  }
  return n;
}
function topUpScouts(minN){
  minN=minN||12;
  if(!G.scouts) G.scouts=[];
  var need=minN-visibleScoutCount();
  if(need<=0) return [];
  return genScouts(need+2,null,true);
}
/* 기존 세이브의 한국 명단 국적 정리 — 고교·대학은 전원 한국인, 소속 외국인 최대 1명, FA 최대 2명 */
function fixKrScouts(){
  var i,s,tier,clubF=0,faF=0,changed=0;
  if(!G.scouts) return 0;
  for(i=0;i<G.scouts.length;i++){
    s=G.scouts[i];
    if(s.region!=='kr'||s.nat==='KR') continue;
    tier=s.clubId&&CLUBS[s.clubId]?CLUBS[s.clubId].tier:4;
    if(!s.fa&&tier>=5){ s.nat='KR'; s.name=genName('KR'); changed++; }
    else if(s.fa){ if(faF>=2){ s.nat='KR'; s.name=genName('KR'); changed++; } else faF++; }
    else { if(clubF>=1){ s.nat='KR'; s.name=genName('KR'); changed++; } else clubF++; }
  }
  return changed;
}

/* ---------- 에이전시 전속 계약 ---------- */
function agencyBonus(o,years){ return 0; }
function agencyRenewFee(p,years){ return 0; }
function agencyScoutPenalty(){
  if(!G||!G.agency) return 0;
  var arr=G.agency.scoutPenalties, sum=0, keep=[], i;
  if(arr&&arr.length){
    for(i=0;i<arr.length;i++){
      if(arr[i]&&arr[i].until&&G.date<=arr[i].until){
        sum+=(arr[i].pct||0);
        keep.push(arr[i]);
      }
    }
    G.agency.scoutPenalties=keep;
  } else if(G.agency.scoutPenaltyUntil&&G.date<=G.agency.scoutPenaltyUntil){
    sum+=(G.agency.scoutPenalty||0);
  }
  return sum;
}
function signScout(sid,years){
  var i,s=null;
  for(i=0;i<G.scouts.length;i++) if(G.scouts[i].id===sid) s=G.scouts[i];
  if(!s) return {ok:false};
  years=clamp(+years||2,1,6);
  var bonus=0;
  var pr=0.34+(s.interest-50)/170+G.agency.rep*0.05+(s.age<=22?0.05:0)-(years-2)*0.035-agencyScoutPenalty();
  pr=clamp(pr,0.04,0.9);
  if(chance(pr)){
    var isAm=!!(s.clubId&&CLUBS[s.clubId]&&(CLUBS[s.clubId].tier||4)>=5);
    var p=mkPlayer('p'+(G.cid++),s.name,s.nat,s.age,s.pos,s.clubId||null,s.fa?'FA':(isAm?'아마추어':'후보'),
      s.fa?0:(s.until||G.season+2), (s.fa||isAm)?0:estSalary(s.ovr,s.clubId),estValue(s.ovr,s.age,s.clubId),0.06,s.ovr,
      {pot:s.pot,form:ri(55,75),history:(s.history&&s.history.length)?JSON.parse(JSON.stringify(s.history)):undefined});
    p.agYears=years; p.agUntil=addYears(G.date,years); p.agNotice=false; p.agRival=false;
    histAdopt(p);
    if(years>=4) p.trust=clamp(p.trust-4,0,100);
    refreshStatus(p);
    G.players.push(p);
    addRep(12,'신규 계약');
    addFeed('🤝',p.name+' — 에이전시 전속 '+years+'년 계약 ('+(s.clubId?CLUBS[s.clubId].name:'FA')+')');
    G.tick.events.push(p.name+' 전속 계약 체결 ('+years+'년)');
    publish('feature',{topic:'sign',playerId:p.id});
    G.scouts.splice(G.scouts.indexOf(s),1);
    topUpScouts();
    toast(p.name+' 전속 계약 완료 · '+years+'년');
    save();
    return {ok:true,player:p,bonus:0};
  }
  s.interest=Math.max(0,s.interest-12);
  if(s.interest<=12) G.scouts.splice(G.scouts.indexOf(s),1);
  toast('선수가 제안을 거절했습니다 — 관심도가 떨어졌습니다','err');
  save();
  return {ok:false,declined:true};
}
function contactScout(sid){ return signScout(sid,2); }
function refreshScouts(){
  if(G.agency.cash<5000000){ toast('스카우트 파견 비용(500만 원)이 부족합니다','err'); return; }
  G.agency.cash-=5000000;
  genScouts(14);
  toast('새 스카우트 명단을 받았습니다');
  save();
}
function startTrip(rid){
  var R=regionDef(rid);
  if(!R||rid==='kr') return;
  if(netOpen(rid)){ toast('이미 열람 중인 권역입니다'); return; }
  if(G.agency.cash<R.trip){ toast(R.name+' 출장비가 부족합니다 ('+won(R.trip)+')','err'); return; }
  G.agency.cash-=R.trip;
  if(!G.agency.trips) G.agency.trips={};
  G.agency.trips[rid]=addDays(G.date,6);
  addFeed('✈️',R.name+' 스카우트 출장 — 7일 열람 ('+won(R.trip)+', ~'+dDot(G.agency.trips[rid])+')');
  G.tick.events.push(R.name+' 출장 파견 ('+won(R.trip)+')');
  var added=genScouts(4,rid);
  toast(R.name+' 출장 파견 · 7일 열람 · '+won(R.trip)+(added.length?' · 명단 '+added.length+'명':''));
  save(); render();
}
function openBranch(rid){
  var R=regionDef(rid);
  if(!R||rid==='kr') return;
  if(G.agency.branches&&G.agency.branches[rid]){ toast('이미 지부가 있는 권역입니다'); return; }
  if(G.agency.cash<R.cost){ toast(R.name+' 지부 설립비가 부족합니다 ('+won(R.cost)+')','err'); return; }
  G.agency.cash-=R.cost;
  if(!G.agency.branches) G.agency.branches={};
  G.agency.branches[rid]=1;
  if(G.agency.trips) delete G.agency.trips[rid];
  addFeed('🏢',R.name+' 지부 설립 — 월 직원 급여 '+won(R.salary)+' ('+won(R.cost)+')');
  G.tick.events.push(R.name+' 지부 설립 ('+won(R.cost)+', 월 '+won(R.salary)+')');
  publish('feature',{topic:'branch',region:R.name,desc:R.desc});
  var added=genScouts(3,rid);
  toast(R.name+' 지부 설립 · 월 '+won(R.salary)+' 고정 지출'+(added.length?' · 명단 '+added.length+'명':''));
  save(); render();
}
function closeBranch(rid){
  var R=regionDef(rid);
  if(!R) return;
  if(!G.agency.branches||!G.agency.branches[rid]){ toast('철수할 지부가 없습니다'); return; }
  delete G.agency.branches[rid];
  topUpScouts();
  addFeed('📉',R.name+' 지부 철수 — 월 '+won(R.salary)+' 지출 종료');
  G.tick.events.push(R.name+' 지부 철수');
  toast(R.name+' 지부를 철수했습니다');
  save(); render();
}
function netTick(){
  var rid, ended=false;
  if(!G.agency.trips) return;
  for(rid in G.agency.trips){
    if(!has(G.agency.trips,rid)) continue;
    if(diffDays(G.date,G.agency.trips[rid])<0){
      delete G.agency.trips[rid]; ended=true;
      addFeed('✈️',regionName(rid)+' 출장 종료 — 스카우트 명단 잠김');
      G.tick.events.push(regionName(rid)+' 출장 종료');
    }
  }
  if(ended) topUpScouts();
}
/* 90일 전 안내 · 경쟁 에이전트 접근 · 만료 처리 */
function agencyContractTick(){
  var i,p,left;
  for(i=G.players.length-1;i>=0;i--){
    p=G.players[i];
    if(!p.agUntil) continue;
    left=diffDays(G.date,p.agUntil);
    if(left<0){ expireAgency(p); continue; }
    if(left<=90&&!p.agNotice){
      p.agNotice=G.date;
      pushMail({from:p.name,role:'선수',ic:'📝',kind:'agency',playerId:p.id,
        subject:'[에이전시 전속 계약] '+dDot(p.agUntil)+' 만료 안내',
        body:['대표님, 제 전속 계약이 '+dDot(p.agUntil)+'에 끝납니다. (D-'+Math.max(0,left)+')',
          '계속 함께하고 싶습니다. 계약 기간을 다시 정해 주세요. 늦어지면 다른 에이전트 쪽 이야기도 들어볼 생각입니다.']});
      addFeed('📝',p.name+' — 전속 계약 만료 90일 전 안내');
      G.tick.events.push(p.name+' 전속 계약 만료 D-'+Math.max(0,left));
    }
    if(left<=180&&!p.agRival&&!p.poachOnExpire&&p.trust<45&&chance(agencyPoachChance(p,left))){
      p.agRival=true;
      agencyRivalEvent(p);
    }
  }
}
function agencyPoachChance(p,left){
  var base=0.005+(180-clamp(left,0,180))*0.0006;
  var t=clamp((45-p.trust)/45,0,1);
  return clamp(base*(0.6+t*1.6),0,0.22);
}
function agencyRivalEvent(p){
  var agents=['한빛 스포츠','J.마틴 어소시에이츠','하야시 프로모션','글로벌 사커 매니지먼트'];
  pushMail({from:pick(agents),role:'경쟁 에이전트',ic:'🕵️',kind:'rival',reason:'agency',playerId:p.id,resolveBy:addDays(G.date,14),
    subject:p.name+' 선수와 접촉했습니다',
    body:['저희가 '+p.name+' 선수 측과 만나 이야기를 나눴습니다.',
      '전속 계약 만료('+dDot(p.agUntil)+')가 6개월 이내로 남았고 현재 신뢰도도 낮아 이적을 검토 중입니다.',
      '14일 안에 선수와 정리하지 않으면 전속 계약 종료 시점에 저희가 대행을 맡게 됩니다.']});
  addFeed('🕵️',p.name+' — 경쟁 에이전트 접근 (전속 만료 6개월 이내)');
  G.tick.events.push('경쟁 에이전트가 '+p.name+'에게 접근');
}
function agencyRenew(pid,years){
  var p=findPlayer(pid); if(!p) return;
  if(!p.agUntil){ toast('전속 계약 정보가 없습니다','err'); return; }
  var left=diffDays(G.date,p.agUntil);
  if(left>90){ toast('전속 계약 만료 90일 전부터 재계약할 수 있습니다 (D-'+left+')','err'); return; }
  years=clamp(+years||2,1,6);
  var fee=agencyRenewFee(p,years);
  if(G.agency.cash<fee){ toast('재계약 수수료가 부족합니다 ('+won(fee)+')','err'); return; }
  var pr=clamp(0.55+(p.trust-50)*0.010-(years>=5?0.15:0)+(left<=30?0.05:0),0.2,0.97);
  if(chance(pr)){
    G.agency.cash-=fee;
    p.agUntil=addYears(p.agUntil,years);
    p.agYears=years; p.agNotice=false; p.agRival=false;
    p.trust=clamp(p.trust+4,0,100);
    var i,m;
    for(i=0;i<G.mails.length;i++){
      m=G.mails[i];
      if(m.kind==='rival'&&m.reason==='agency'&&m.playerId===p.id&&!m.resolved){ m.resolved=true; m.status='read'; }
    }
    addFeed('✍️',p.name+' — 에이전시 전속 재계약 '+years+'년 ('+dDot(p.agUntil)+'까지, '+won(fee)+')');
    p.poachOnExpire=false; p.poachBy='';
    G.tick.events.push(p.name+' 전속 재계약 '+years+'년 ('+won(fee)+')');
    toast(p.name+' 전속 재계약 완료 · '+years+'년 연장');
  } else {
    p.trust=clamp(p.trust-7,0,100);
    addFeed('😐',p.name+' — 전속 재계약 거절, 신뢰 하락');
    toast('선수가 재계약을 거절했습니다 — 조건을 다시 제안해 보세요','err');
  }
  save(); render();
}
function expireAgency(p){
  if(p.poachOnExpire){ poachPlayer(p); return; }
  var idx=G.players.indexOf(p); if(idx<0) return;
  G.players.splice(idx,1);
  addRep(-8);
  addFeed('📤',p.name+' — 에이전시 전속 계약 만료, 소속에서 제외');
  G.tick.events.push(p.name+' 전속 계약 만료 — 소속 제외');
  pushMail({from:'사무국',role:'에이전시',ic:'📤',subject:'[전속 계약 만료] '+p.name+' 소속 제외',
    body:['전속 계약이 만료되어 '+p.name+' 선수가 소속에서 빠졌습니다.',
      '재계약을 하지 않은 채 만료되면 선수는 자유롭게 다른 에이전트와 계약할 수 있습니다.'],kind:'note'});
  save();
}

/* ---------- 7월 여름 FA 대거 유입 ---------- */
function mkFAScout(rid,b,forceKr){
  var nat, nm, ovr, age;
  if(rid==='kr'){ nat=(!forceKr&&chance(0.22))?pickNatWorld():'KR'; }
  else { nat=pickNatInRegion(rid,null); }
  nm=genName(nat);
  ovr=clamp(ri(b.lo,b.hi+4),34,88);
  age=ri(20,31);
  if(ovr>76) age=ri(23,29);
  var ps=pickPos();
  return {id:'s'+(G.nid++),name:nm,nat:nat,age:age,pos:ps,ovr:ovr,
    pot:clamp(ovr+ri(0,8),ovr,90),clubId:null,until:0,fa:true,interest:ri(40,85),cost:3000000,region:rid,
    history:genCareer({nat:nat,age:age,pos:ps,ovr:ovr,cid:null,fa:true,region:rid}),
    note:'FA (여름 이적시장)'};
}
function summerFAWave(){
  var b=scoutBands(), out=[], i, j, r, cnt, added=0;
  for(i=0;i<REGIONS.length;i++){
    r=REGIONS[i];
    if(!netOpen(r.id)) continue;
    cnt=r.id==='kr'?5:3;
    for(j=0;j<cnt;j++){ out.push(mkFAScout(r.id,b,r.id==='kr'&&j>=3)); added++; }
  }
  if(!added) return;
  G.scouts=out.concat(G.scouts).slice(0,100);
  pushMail({from:'스카우트 팀',role:'에이전시',ic:'📋',subject:'7월 여름 FA 대거 시장 유입 — 명단 '+added+'명',
    body:['7월 1일, 각 리그 계약 만료 선수들이 FA로 대거 풀렸습니다.',
      '스카우트 명단에 '+added+'명이 새로 들어왔습니다. 출전 기회를 찾는 선수들이 많아 접촉 성사율이 높은 시기입니다.',
      '스카우트 탭에서 계약 필터를 [FA]로 바꾸고 전속 계약을 제안해 보세요.'],kind:'note'});
  addFeed('📋','7월 여름 FA 대거 유입 — 명단 '+added+'명 추가');
  G.tick.events.push('7월 여름 FA '+added+'명 유입');
  publish('feature',{topic:'summerFA',count:added});
  save();
}

/* ---------- proposals / mail ---------- */
function mailFromClub(cid){var c=CLUBS[cid]||{name:'구단'};return c;}
function pushMail(o){
  var m={id:'m'+(G.mid++),date:G.date,dir:o.dir||'in',from:o.from||'',role:o.role||'',
    clubId:o.clubId||null,playerId:o.playerId||null,subject:o.subject||'',body:o.body||[],
    kind:o.kind||'note',ic:o.ic||'✉️',status:'unread',deal:o.deal||null,invite:o.invite||null,
    sevPay:o.sevPay||0,agCut:o.agCut||0};
  G.mails.unshift(m);
  if(G.mails.length>240) G.mails.length=240;
  if(m.dir==='in'){ G.tick.mails.push(m); }
  return m;
}
function unreadCount(){var n=0,i;for(i=0;i<G.mails.length;i++)if(G.mails[i].dir==='in'&&G.mails[i].status==='unread')n++;return n;}
function inboxCount(){var n=0,i;for(i=0;i<G.mails.length;i++)if(G.mails[i].dir==='in')n++;return n;}
/* 처리할 일이 남아 있는 메일인가 — 수락 대기 제안·미응답 문자·재계약·경쟁 에이전트 */
function mailNeedsAction(m){
  if(!m||m.dir!=='in') return false;
  if(m.deal&&!m.deal.done) return true;
  if(m.invite&&!m.invite.done) return true;
  if(m.kind==='sms'&&!m.answered) return true;
  if(m.kind==='agency'&&!m.answered) return true;
  if(m.kind==='rival'&&!m.resolved) return true;
  return false;
}
/* 읽고 처리까지 끝난 메일 수 — '읽은 메일 비우기' 대상 */
function clearableMailCount(){
  var n=0,i,m;
  for(i=0;i<G.mails.length;i++){ m=G.mails[i]; if(m.dir==='in'&&m.status==='read'&&!mailNeedsAction(m)) n++; }
  return n;
}
function markAllInboxRead(){
  var n=0,i,m;
  for(i=0;i<G.mails.length;i++){
    m=G.mails[i];
    if(m.dir==='in'&&m.status==='unread'){ m.status='read'; n++; }
  }
  if(!n){ toast('안 읽은 메일이 없습니다'); return 0; }
  save();
  toast('받은 메일 '+n+'건을 모두 읽음 처리했습니다');
  return n;
}
/* 인박스 비우기: mode 'read' = 읽은 메일만, 'all' = 받은 메일 전부 (보낸 편지함은 유지) */
function clearInbox(mode){
  var keep=[],gone={},n=0,i,m;
  for(i=0;i<G.mails.length;i++){
    m=G.mails[i];
    var drop=(m.dir==='in')&&((mode==='all')||(m.status==='read'&&!mailNeedsAction(m)));
    if(drop){ gone[m.id]=1; n++; }
    else keep.push(m);
  }
  if(!n){ toast(mode==='all'?'받은 편지함이 이미 비어 있습니다':'비울 읽은 메일이 없습니다'); return 0; }
  G.mails=keep;
  if(G.tick&&G.tick.mails&&G.tick.mails.length){
    var tm=[]; for(i=0;i<G.tick.mails.length;i++){ if(!gone[G.tick.mails[i].id]) tm.push(G.tick.mails[i]); }
    G.tick.mails=tm;
  }
  save();
  toast(mode==='all'?('받은 편지함을 비웠습니다 — '+n+'건'):('읽은 메일 '+n+'건을 비웠습니다'));
  return n;
}
/* 보낸 메일이 아직 회신을 기다리는 중인가 — 대기 중인 제안·건의 회신이 남아 있으면 true */
function mailWaitingReply(m){
  var i,it,pl,pd;
  if(!m||m.dir!=='out') return false;
  pd=G.pending||[];
  for(i=0;i<pd.length;i++){
    it=pd[i]; if(!it) continue;
    pl=it.payload||{};
    if(it.type==='proposal_reply'&&pl.mailId===m.id) return true;
    if(it.type==='suggest_reply'&&pl.playerId&&pl.playerId===m.playerId&&pl.clubId===m.clubId) return true;
  }
  return false;
}
function sentCount(){var n=0,i;for(i=0;i<G.mails.length;i++)if(G.mails[i].dir==='out')n++;return n;}
/* 회신 완료·거절·만료로 더 이상 대기 중이 아닌 보낸 메일 수 — '완료된 보낸 메일 비우기' 대상 */
function clearableSentCount(){
  var n=0,i,m;
  for(i=0;i<G.mails.length;i++){ m=G.mails[i]; if(m.dir==='out'&&!mailWaitingReply(m)) n++; }
  return n;
}
/* 보낸 편지함 비우기: mode 'done' = 회신이 끝난 메일만, 'all' = 보낸 메일 전부 (받은 편지함은 유지) */
function clearSent(mode){
  var keep=[],n=0,i,m;
  for(i=0;i<G.mails.length;i++){
    m=G.mails[i];
    var drop=(m.dir==='out')&&((mode==='all')||!mailWaitingReply(m));
    if(drop){ n++; }
    else keep.push(m);
  }
  if(!n){ toast(mode==='all'?'보낸 편지함이 이미 비어 있습니다':'비울 완료된 보낸 메일이 없습니다'); return 0; }
  G.mails=keep;
  save();
  toast(mode==='all'?('보낸 편지함을 비웠습니다 — '+n+'건'):('완료된 보낸 메일 '+n+'건을 비웠습니다'));
  return n;
}
function canMovePlayer(p,cid){ return true; }
function windowBlockMsg(cid){
  var wi=windowInfoFor(cid);
  return '이적시장 마감 기간 — 합의 시 다음 개장 '+dDot(wi.next||G.date)+' ('+dowK(wi.next||G.date)+')에 합류';
}
function isProClubPlayer(p){
  return !!(p&&p.clubId&&CLUBS[p.clubId]&&!isSchoolClub(p.clubId));
}
function sendProposal(o){
  var p=findPlayer(o.playerId), c=CLUBS[o.clubId];
  if(!p||!c){ toast('제안 정보가 올바르지 않습니다','err'); return; }
  if(isSchoolClub(c)){ toast('대학·고교 팀에는 입단·이적 제안을 보낼 수 없습니다','err'); return; }
  if(isMilitaryClub(c)){ toast('국군 체육단은 일반 입단·이적 제안이 불가합니다','err'); return; }
  if(o.kind==='test'&&isProClubPlayer(p)){ toast('이미 프로 구단('+CLUBS[p.clubId].name+')에 소속된 선수는 입단 테스트를 보낼 수 없습니다','err'); return; }
  if(p.bosmanDeal){ toast('이미 보스만 사전 계약을 체결한 선수입니다','err'); return; }
  if(p.pendingMove){ toast('이미 '+dDot(p.pendingMove.joinDate)+' 합류 예정 사전 합의가 진행 중입니다','err'); return; }
  if(o.kind==='bosman'&&!canBosman(p)){ toast('계약 만료 6개월 이내(프로 소속) 선수만 보스만 사전 계약이 가능합니다','err'); return; }
  if(o.kind==='transfer'&&p.noTransferUntil&&G.date<=p.noTransferUntil){ toast('이번 이적시장에 이미 이적해 재이적이 불가합니다 (임대만 가능)','err'); return; }
  if(o.kind!=='test'&&o.kind!=='bosman'&&!canMovePlayer(p,o.clubId)){ toast(windowBlockMsg(o.clubId),'err'); return; }
  if(p.clubId===o.clubId){ toast('이미 소속된 구단입니다','err'); return; }
  var q=(o.partnerId&&o.partnerId!==o.playerId)?findPlayer(o.partnerId):null;
  if(q&&q.clubId===o.clubId) q=null;
  var kindTxt=o.kind==='test'?'입단 테스트 제안':(o.kind==='loan'?'임대 이적 제안':(o.kind==='bosman'?'보스만 사전 계약 제안':'이적 영입 제안'));
  var bodyLines=[o.body||''];
  if(q) bodyLines.push('[동반 제안] '+q.name+' ('+pMeta(q)+') — 두 선수를 한 번에 검토해 주십시오.');
  var m=pushMail({dir:'out',from:G.agency.name,role:'대표',clubId:o.clubId,playerId:o.playerId,ic:'📤',
    subject:'['+kindTxt+'] '+p.name+(q?' + '+q.name:'')+' — '+G.agency.name,
    body:bodyLines,
    kind:'sent'});
  m.status='read';
  G.pending.push({date:addDays(G.date,ri(2,5)),type:'proposal_reply',payload:{mailId:m.id,playerId:p.id,clubId:o.clubId,kind:o.kind,tone:o.tone,fromClubId:p.clubId||null,partnerId:q?q.id:null}});
  addFeed('📤',c.name+'에 '+p.name+(q?'·'+q.name:'')+' '+kindTxt+' 발송');
  toast('제안 메일을 보냈습니다 — 회신을 기다립니다');
  save();
}
function resolvePending(){
  var keep=[],i,it;
  for(i=0;i<G.pending.length;i++){
    it=G.pending[i];
    if(it.date<=G.date){ runPending(it); }
    else keep.push(it);
  }
  G.pending=keep;
}
function runPending(it){
  if(it.type==='proposal_reply') proposalReply(it.payload);
  else if(it.type==='suggest_reply') suggestReply(it.payload);
  else if(it.type==='fa_offer') faOfferArrive(it.payload);
  else if(it.type==='poach'){ var pp=findPlayer(it.payload.playerId); if(pp) poachPlayer(pp); }
}
function clubPreferredNats(c){
  if(!c) return [];
  var out=[], id=String(c.id||''), i, hx=0;
  for(i=0;i<id.length;i++) hx += id.charCodeAt(i)*(i+1);
  /* 구단별 선호 국적 — 구단 id로 고정된 성향(한국·일본 선수를 선호하는 구단) */
  if(hx%7===0) out.push('KR');
  if(hx%11===0) out.push('JP');
  if((c.conf==='KOR'||c.conf==='JPN')&&(c.tier||4)<=2) out.push('BR');
  return out;
}
function histBestTier(p){
  var hs=(p&&p.history)||[], best=99, bestLg='', i, hl, k, L;
  for(i=0;i<hs.length;i++){
    hl=hs[i].league||'';
    if(!hl||/고교|대학/.test(hl)) continue;
    for(k in LEAGUES){
      if(!has(LEAGUES,k)) continue;
      L=LEAGUES[k];
      if((L.short===hl||L.name===hl)&&(L.tier||4)<best){ best=L.tier||4; bestLg=L.short||hl; }
    }
  }
  return {tier:best,league:bestLg};
}
function proposalReply(o){
  var p=findPlayer(o.playerId), c=CLUBS[o.clubId];
  if(!p||!c) return;
  if(has(o,'fromClubId')&&((p.clubId||null)!==o.fromClubId)) return;
  if(o.kind==='transfer'&&p.noTransferUntil&&G.date<=p.noTransferUntil) return;
  var diff=p.ovr-c.str;
  var base=diff>=6?0.86:diff>=2?0.66:diff>=-2?0.42:diff>=-6?0.2:0.06;
  base+=(G.agency.rep-1)*0.035;
  var ctVal=clubTrust(c.id);
  base+=(ctVal-50)*0.0055;   /* 관계도 0~100 → 성사율 ±27.5%p */
  if(ctVal>=70) base+=0.08;  /* 우수 구단 추가 성사율 +8%p */
  if(o.tone==='polite') base+=0.05;
  else if(o.tone==='pressing') base-=0.09;
  if(!p.clubId) base+=0.08;
  if(o.kind==='loan') base+=0.05;
  if(o.kind==='test') base+=0.06;
  if(p.clubId){
    var cur=CLUBS[p.clubId];
    if(cur&&c.str>cur.str+8) base-=0.12;
    if(cur&&c.str<cur.str-10) base+=0.10;
  }
  if(c.conf!=='KOR'&&c.conf!=='JPN'){
    base-=(3-Math.min(3,G.agency.rep))*0.09;
    if(c.str>=78&&G.agency.rep<4) base-=0.12;
  }
  if(clubTrust(c.id)<40) base-=0.06;
  if(needMatch(c.id,p.pos)) base+=0.12;              /* 구단 보강 포지션 */
  if(p.ovr>=c.str-2) base+=0.06;                     /* 리그 수준 이상 */
  var ct=clubTrust(c.id), hs=p.history||[], proLgs=[], hasAdapt=false, adaptLg='', hi, hl;
  var tgtLgId=leagueOfClub(c.id), tgtLgShort=tgtLgId&&LEAGUES[tgtLgId]?LEAGUES[tgtLgId].short:'';
  for(hi=0;hi<hs.length;hi++){
    hl=hs[hi].league||'';
    if(!hl||/고교|대학/.test(hl)) continue;
    if(proLgs.indexOf(hl)<0) proLgs.push(hl);
    if(tgtLgShort&&hl===tgtLgShort){ hasAdapt=true; adaptLg=hl; }
  }
  var hasExp=(proLgs.length>=2||p.age>=26);
  if(hasExp) base+=0.06;
  if(hasAdapt) base+=0.07;
  var natOk=(c.conf==='KOR'&&(p.nat==='KR'||p.nat==='BR'||p.nat==='JP'||p.nat==='AU'))||
            (c.conf==='JPN'&&(p.nat==='JP'||p.nat==='KR'||p.nat==='BR'))||
            (c.conf==='EUR'&&(natHomeRegion(p.nat)==='eur'||p.nat==='BR'||p.nat==='AR'));
  if(natOk&&p.nat!==(c.conf==='KOR'?'KR':(c.conf==='JPN'?'JP':''))) base+=0.06;
  var prefNats=clubPreferredNats(c), prefHit=(prefNats.indexOf(p.nat)>=0);
  if(prefHit) base+=0.12;
  var best=histBestTier(p), tgtTier=c.tier||4, dropBonus=(best.tier<tgtTier);
  if(dropBonus){
    base+=((tgtTier-best.tier)>=2)?0.32:0.20;
  }
  var hasENG=(proLgs.indexOf('잉1')>=0), hasTop5=(hasENG||proLgs.indexOf('스페1')>=0||proLgs.indexOf('독1')>=0||proLgs.indexOf('이1')>=0||proLgs.indexOf('프1')>=0);
  if(hasENG&&tgtLgShort!=='잉1') base+=0.22;
  else if(hasTop5&&['잉1','스페1','독1','이1','프1'].indexOf(tgtLgShort)<0) base+=0.15;
  var tgtReg=tgtLgId?regionOfLeague(tgtLgId):'';
  var hasKL=(proLgs.indexOf('한1')>=0||proLgs.indexOf('한2')>=0);
  var seaHot=(hasKL&&tgtReg==='sea');
  if(seaHot) base+=0.24;
  var badForm=(p.form<50), formTrustSave=false;
  if(badForm){
    if(ct>=65){ base+=0.08; formTrustSave=true; }
    else base-=0.14;
  }
  /* 꺼워팔기(동반 제안) — 동반 선수가 무리한 급이면 수락률 소폭 패널티 */
  var q=(o&&o.partnerId)?findPlayer(o.partnerId):null;
  var qOk=false, includePartner=false;
  if(q&&(q.id===p.id||q.clubId===c.id)) q=null;
  if(q){
    var qGap=q.ovr-c.str;
    qOk=((needMatch(c.id,q.pos)&&qGap>-12)||qGap>=-8);
    if(!qOk) base-=0.05;
  }
  base=clamp(base,0.04,(dropBonus||hasENG||seaHot)?0.97:0.93);
  if(!chance(base)){ proposalDecline(p,c,o); return; }
  includePartner=!!(q&&qOk);
  var acceptReason='';
  if(formTrustSave) acceptReason='최근 폼이 다소 아쉬웠지만, 평소 '+G.agency.name+'와의 두터운 신뢰를 믿고 기회를 드리기로 했습니다.';
  else if(hasENG&&tgtLgShort!=='잉1') acceptReason='세계 최고 무대인 잉글랜드 1부에서 뛴 커리어가 있어 팀 전력과 위상에 큰 도움이 될 것이라 보고 흔쾌히 수락합니다.';
  else if(seaHot) acceptReason='한국 무대에서 검증된 기량을 갖춘 선수라 우리 리그에서 즉시 전력감으로 활약할 것으로 기대합니다.';
  else if(dropBonus) acceptReason='상위 무대('+best.league+')에서 뛰었던 검증된 경력이 우리 구단에 큰 힘이 될 것 같아 흔쾌히 수락했습니다.';
  else if(prefHit) acceptReason='우리 구단이 평소 신뢰하고 선호하는 '+natName(p.nat)+' 출신 선수 라인이라 더욱 반갑게 수락합니다.';
  else if(needMatch(c.id,p.pos)) acceptReason='마침 우리 구단은 '+clubNeeds(c.id).join('·')+' 포지션 보강이 필요한 상황이라, '+p.name+' 선수를 반가운 자원으로 보고 수락했습니다.';
  else if(hasAdapt) acceptReason='과거 '+adaptLg+' 무대에서 뛴 경험이 있어 팀에 빠르게 적응할 것으로 기대합니다.';
  else if(hasExp) acceptReason='풍부한 실전 경험이 우리 선수단에 큰 도움이 될 것이라 판단해 수락했습니다.';
  else if(natOk&&p.nat!=='KR'&&p.nat!=='JP') acceptReason=natName(p.nat)+' 출신 선수들이 구단 스타일과 잘 맞아 믿고 기회를 드려보려 합니다.';
  if(o.kind==='test'){
    if(p.injury>0){
      pushMail({from:c.name+' 단장',role:'단장',clubId:c.id,playerId:p.id,ic:'🏥',
        subject:'[테스트 거절] '+p.name+' 부상 중 테스트 불가',
        body:[p.name+' 선수가 현재 부상 회복 중(잔여 '+p.injury+'일)인 점을 확인했습니다.',
          '완전한 몸 상태가 되기 전에는 입단 테스트를 진행하기 어렵습니다. 완치 후 다시 연락 부탁드립니다.']});
      addFeed('🏥',c.name+' — '+p.name+' 부상 중으로 입단 테스트 거절');
      return;
    }
    var tv=travelCost(c.id);
    var tBody=[c.name+'에서 '+p.name+' 선수의 입단 테스트 참가를 수락하고 공식 초청장을 보냈습니다.'];
    if(acceptReason) tBody.push(acceptReason);
    if(includePartner){
      tBody.push('동반 제안한 '+q.name+' 선수도 함께 테스트할 의향이 있습니다.');
    } else if(q){
      tBody.push('동반 제안한 '+q.name+' 선수는 지금 전력상 함께 보기 어렵다는 평가라, 메인 선수만 초청합니다.');
    }
    tBody.push('원정 출장비는 '+won(tv)+'이며, 아래에서 [입단 테스트 참가 확정]을 누르시면 출발 후 7일 뒤 합격·불합격 결과가 도착합니다. (선수는 일주일에 1개 구단 테스트만 참가할 수 있고, 초청장은 30일 이내 미응답 시 자동 취소됩니다.)');
    pushMail({from:c.name+' 단장',role:'단장',clubId:c.id,playerId:p.id,ic:'🧪',
      subject:'['+c.name+'] '+p.name+' 입단 테스트 초청 (참가 확인 필요)',
      body:tBody,
      invite:{playerId:p.id,clubId:c.id,partnerId:includePartner?q.id:null,tv:tv,expires:addDays(G.date,30),done:false,result:null},
      kind:'test_invite'});
    addFeed('🧪',c.name+' — '+p.name+' 테스트 초청 도착 (참가 확인 대기)');
    G.tick.events.push(p.name+' 테스트 초청 도착 ('+c.name+')');
    return;
  }
  var salary=Math.max(p.salary||0,estSalary(p.ovr,c.id))*rnd(1.02,1.32);
  salary=Math.round(salary/1000000)*1000000;
  var years=(o.kind==='loan')?(chance(0.55)?0.5:1):defaultContractYears(c,false);
  var fee=0;
  if(p.injury>0&&(o.kind==='transfer'||o.kind==='loan')&&chance(p.injury>=30?0.65:0.35)){
    pushMail({from:c.name+' 단장',role:'단장',clubId:c.id,playerId:p.id,ic:'🏥',
      subject:'[영입 보류] '+p.name+' 부상으로 인한 이적 거절',
      body:[p.name+' 선수의 현재 부상 상태(회복 약 '+p.injury+'일 남음)를 고려해 구단 내부 검토 결과 이번 영입을 진행하지 않기로 했습니다.']});
    addFeed('🏥',c.name+' — '+p.name+' 부상 상태로 영입 거절');
    return;
  }
  if(p.clubId&&o.kind==='transfer'){
    var cv=CLUBS[p.clubId];
    if(cv&&p.until>G.season&&chance((p.status==='핵심'||p.status==='주전')?0.30:0.12)){
      var askFee=Math.max(20000000,Math.round(estValue(p.ovr,p.age,p.clubId)*rnd(1.85,2.5)/10000000)*10000000);
      addFeed('💸',p.name+' — '+cv.name+' 이적료 과다('+won(askFee)+')로 '+c.name+'행 결렬');
      G.tick.events.push(p.name+' → '+c.name+' 결렬 (원소속 이적료 과다)');
      pushMail({from:c.name+' 단장',role:'단장',clubId:c.id,playerId:p.id,ic:'💸',
        subject:'[협상 결렬] '+p.name+' 원소속 구단 이적료 과다 요구',
        body:[p.name+' 선수 영입을 추진했으나, 원소속 구단('+cv.name+')이 시장가치를 크게 웃도는 '+won(askFee)+'의 이적료를 고수하고 있습니다.',
          '구단 예산상 단가가 맞지 않아 이번 이적 협상은 아쉽게 접기로 했습니다.']});
      publish('fee_gap',{playerId:p.id,fromId:cv.id,toId:c.id,askFee:askFee});
      return;
    }
    var mul=cv&&cv.str>c.str?1.55:1.15;
    fee=Math.round(estValue(p.ovr,p.age,p.clubId)*mul*rnd(0.9,1.2)/10000000)*10000000;
    if(p.until<=G.season) fee=Math.round(fee*0.45/10000000)*10000000;
  }
  var per=clubPersonality(c.id);
  var deal={playerId:p.id,clubId:c.id,kind:(o.kind==='loan'?'loan':(o.kind==='bosman'?'bosman':'transfer')),
    baseSalary:salary,baseFee:p.fee,baseTransfer:fee,
    salary:salary,years:years,fee:p.fee,feeRate:p.fee,transferFee:fee,
    options:{bonus:false,buyout:false,release:false},
    patience: Math.round((per==='급함'?42:(per==='강경'?55:74))*(0.75+clubTrust(c.id)/200)),personality:per,
    countered:false,done:false,rounds:0,note:''};
  var body;
  if(o.kind==='loan'){
    body=[c.name+'이 '+p.name+' 선수 임대 영입을 검토해 조건을 제시했습니다.',
      '임대 기간은 '+(years<1?'6개월':'1년')+'이며, 원소속 구단('+(p.clubId?CLUBS[p.clubId].name:'무소속')+')의 승인은 구단 간 협의로 처리됩니다.'];
  } else {
    body=[c.name+'이 '+p.name+' 선수 영입을 위해 조건을 제시했습니다.',
      '이적료는 원소속 구단과 합의해 지급하며, 선수 개인 조건은 아래와 같습니다.'];
  }
  if(acceptReason) body.splice(1,0,acceptReason);
  if(includePartner){
    var qFee=0;
    if(q.clubId&&o.kind==='transfer'){
      var qv=CLUBS[q.clubId];
      qFee=Math.round(estValue(q.ovr,q.age,q.clubId)*((qv&&qv.str>c.str)?1.55:1.15)*rnd(0.9,1.2)/10000000)*10000000;
      if(q.until<=G.season) qFee=Math.round(qFee*0.45/10000000)*10000000;
    }
    var qSal=Math.round(Math.max(q.salary||0,estSalary(q.ovr,c.id))*rnd(0.95,1.2)/1000000)*1000000;
    var qDeal={playerId:q.id,clubId:c.id,kind:(o.kind==='loan'?'loan':'transfer'),
      baseSalary:qSal,baseFee:q.fee,baseTransfer:qFee,
      salary:qSal,years:defaultContractYears(qClub,true),fee:q.fee,feeRate:q.fee,transferFee:qFee,
      options:{bonus:false,buyout:false,release:false},
      patience:Math.round((per==='급함'?42:(per==='강경'?55:74))*(0.75+clubTrust(c.id)/200)),personality:per,
      countered:false,done:false,rounds:0,note:'',partner:true};
    pushMail({from:c.name+' 단장',role:'단장',clubId:c.id,playerId:q.id,ic:'💼',
      subject:'['+c.name+'] '+q.name+' 동반 '+(o.kind==='loan'?'임대':'이적')+' 조건 제시',
      body:[c.name+'이 동반 제안한 '+q.name+' 선수도 함께 영입하는 조건을 제시했습니다.',
        p.name+' 선수와 같은 이적시장 안에서 처리하며, 개인 조건은 아래와 같습니다.'],kind:'deal',deal:qDeal});
    body.push('동반 제안한 '+q.name+' 선수도 함께 영입하기로 하고 별도 조건을 보냈습니다.');
    addFeed('💼',c.name+' — '+q.name+' 동반 영입 조건 도착');
  } else if(q){
    body.push('동반 제안한 '+q.name+' 선수는 이번 영입 우선순위에서 밀려, 메인 선수만 진행하겠습니다.');
  }
  pushMail({from:c.name+' 단장',role:'단장',clubId:c.id,playerId:p.id,ic:'💼',
    subject:'['+c.name+'] '+p.name+' '+(o.kind==='loan'?'임대':'이적')+' 조건 제시',
    body:body,kind:'deal',deal:deal});
  addFeed('💼',c.name+' — '+p.name+' '+(o.kind==='loan'?'임대':'이적')+' 조건 도착');
  G.tick.events.push(c.name+'에서 '+p.name+' 제안 도착');
}
function proposalDecline(p,c,o){
  var reasons=['현재 해당 포지션에 여유가 있습니다.','이번 이적시장 예산이 이미 소진되었습니다.',
    '영상과 기록만으로는 판단이 어렵습니다.','선수단 개편 계획과 맞지 않습니다.',
    '원소속 구단과의 협의가 쉽지 않을 것으로 보입니다.'];
  var needs=clubNeeds(c.id), reqTxt=needs.join('·');
  var why;
  if(!needMatch(c.id,p.pos)){
    why='현재 구단은 '+reqTxt+' 보강이 시급해 해당 포지션('+dispPos(p.pos)+') 영입은 어렵습니다. 혹시 '+reqTxt+' 쪽에 추천할 만한 다른 선수는 없나요?';
  } else if(p.ovr<c.str-2||p.form<52){
    why='현재 1군 스쿼드 수준 대비 기량·최근 폼이 다소 아쉽다는 스태프 평가입니다.';
  } else if(clubTrust(c.id)<45){
    why='구단 예산 및 영입 우선순위상 이번에는 진행이 어렵습니다.';
  } else {
    why=pick(reasons);
  }
  var body=['보내주신 제안은 검토했습니다. 아쉽지만 이번에는 진행이 어렵습니다.',why];
  if(o&&o.partnerId){
    var qd=findPlayer(o.partnerId);
    if(qd) body.push('함께 제안한 '+qd.name+' 선수도 같이 검토했으나, 이번에는 두 선수 모두 진행이 어렵습니다.');
  }
  body.push('추후 상황이 바뀌면 다시 연락주시기 바랍니다.');
  pushMail({from:c.name+' 단장',role:'단장',clubId:c.id,playerId:p.id,ic:'📭',
    subject:'['+c.name+'] '+p.name+' 제안 — 검토 결과',
    body:body,
    kind:'decline'});
  addFeed('📭',c.name+' — '+p.name+' 제안 거절');
  p.mor=clamp(p.mor-2,10,100);
}
function resolveTests(){
  var keep=[],i,t,p,c;
  for(i=0;i<G.tests.length;i++){
    t=G.tests[i];
    if(!t.done&&t.date<=G.date){
      t.done=true;
      p=findPlayer(t.playerId); c=CLUBS[t.clubId];
      if(!p||!c) continue;
      if(p.pendingMove||p.clubId===c.id||isProClubPlayer(p)) continue;
      var score=p.ovr+rnd(-2.5,4)+(p.fit-80)*0.06+(needMatch(c.id,p.pos)?2.5:0);
      var thr=c.str-2.5;
      if(score>=thr){
        var salary=Math.max(estSalary(p.ovr,c.id)*0.85,p.salary||0);
        salary=Math.round(salary/1000000)*1000000;
        var per=clubPersonality(c.id);
        var deal={playerId:p.id,clubId:c.id,kind:'sign',baseSalary:salary,baseFee:p.fee,baseTransfer:0,
          salary:salary,years:defaultContractYears(c,true),fee:p.fee,feeRate:p.fee,transferFee:0,
          options:{bonus:false,buyout:false,release:false},
          patience:Math.round((per==='급함'?42:(per==='강경'?55:74))*(0.75+clubTrust(c.id)/200)),
          personality:per,countered:false,done:false,rounds:0,note:'',testPass:true};
        pushMail({from:c.name+' 감독',role:'감독',clubId:c.id,playerId:p.id,ic:'✅',
          subject:'['+c.name+'] '+p.name+' 테스트 합격 — 계약 제안',
          body:['테스트를 통과했습니다. 실전 감각과 기본기가 즉시 전력에 가깝다는 평가입니다.',
            '아래 조건으로 계약을 제안합니다. 협상 테이블에서 연봉·기간·수수료·옵션을 조율할 수 있습니다.'],kind:'deal',deal:deal});
        addFeed('✅',p.name+' — '+c.name+' 테스트 합격');
        G.tick.events.push(p.name+' '+c.name+' 테스트 합격');
      } else {
        pushMail({from:c.name+' 감독',role:'감독',clubId:c.id,playerId:p.id,ic:'❌',
          subject:'['+c.name+'] '+p.name+' 테스트 결과',
          body:['테스트를 지켜봤습니다. 아쉽지만 현재 전력으로는 계약이 어렵습니다.',
            '피지컬과 판단 속도에서 보완이 필요합니다. 다른 기회를 응원합니다.'],kind:'test_fail'});
        addFeed('❌',p.name+' — '+c.name+' 테스트 불합격');
        p.mor=clamp(p.mor-6,10,100);
      }
    } else keep.push(t);
  }
  G.tests=keep;
}

/* ---------- deals ---------- */
function dealTrustDelta(p,d,oldClub,c,oldSalary,oldRole,newRole){
  var oldLg=oldClub?LEAGUES[leagueOfClub(oldClub.id)]:null;
  var newLg=c?LEAGUES[leagueOfClub(c.id)]:null;
  var oldReg=oldLg?regionOfLeague(oldLg.id):'';
  var newReg=newLg?regionOfLeague(newLg.id):'';
  var isEuropeMove=!!(oldClub&&oldReg&&newReg==='eur'&&oldReg!=='eur');
  var isHigherLeague=!!(oldLg&&newLg&&(newLg.tier<oldLg.tier||(newLg.tier===oldLg.tier&&c.str>=oldClub.str+4)));
  var roleRank={'핵심':5,'주전':4,'로테이션':3,'후보':2,'2군·유스':1,'유스':1};
  var roleImproved=!!(newRole&&(roleRank[newRole]||0)>=4&&(!oldRole||(roleRank[newRole]||0)>(roleRank[oldRole]||0)));
  var downgradeMove=!!(oldClub&&oldLg&&newLg&&d.kind!=='renew'&&!isEuropeMove&&(newLg.tier>oldLg.tier||(newLg.tier===oldLg.tier&&c.str<=oldClub.str-5&&!roleImproved)));
  var salaryDrop=!!(oldSalary>0&&d.salary<oldSalary*0.96);
  var delta=0, notes=[];
  if(isEuropeMove){
    delta+=8; notes.push('유럽 리그 진출(+8)');
    if(d.options&&d.options.release) delta+=2;
  } else if(downgradeMove){
    delta-=8; notes.push('원치 않은 하향 이적(-8)');
  } else {
    delta+=4;
    if(d.options&&d.options.release) delta+=2;
  }
  if(salaryDrop){
    if(roleImproved||isHigherLeague||isEuropeMove){
      notes.push((isEuropeMove?'유럽 진출':(isHigherLeague?'상위리그 진출':'주전 보장'))+'용 주급 삭감(신뢰 유지)');
    } else {
      delta-=7; notes.push('주급 하락(-7)');
    }
  }
  return {delta:delta,notes:notes};
}
function finalizeSignedDeal(d,m){
  var p=findPlayer(d.playerId), c=CLUBS[d.clubId];
  if(!p||!c) return 0;
  if(p.pendingMove||p.bosmanDeal){ toast('이미 합류가 확정된 선수는 추가 계약이 불가합니다','err'); return 0; }
  if(d.kind==='loan'&&p.loanFrom){ toast('이미 임대 중인 선수는 중복 임대가 불가합니다','err'); return 0; }
  if(m&&m.deal) m.deal.done=true;
  p.pendingDeals=[]; p.decideAt='';
  var gi;
  if(G.tests&&G.tests.length){
    G.tests=G.tests.filter(function(t){ return t.playerId!==p.id; });
  }
  for(gi=0;gi<G.mails.length;gi++){
    var tm=G.mails[gi];
    if(tm!==m&&tm.deal&&!tm.deal.done&&tm.deal.playerId===p.id){
      tm.deal.done=true; tm.deal.result='superseded';
    }
  }
  var oldClub=p.clubId?CLUBS[p.clubId]:null;
  var oldSalary=p.salary||0, oldRole=p.promisedRole||p.status||'';
  var comm=0;
  var feeRate=d.fee||d.feeRate||0.06;
  G.trust.clubs[d.clubId]=clamp((G.trust.clubs[d.clubId]||50)+6,0,100);
  if(d.kind==='sign'||d.kind==='transfer'){
    var wiNow=(d.kind==='sign')||!isProClubPlayer(p)||windowInfoFor(d.clubId).open;
    if(!wiNow){
      var tRolePre=d.role||defaultRoleOf(p,c);
      var tdPre=dealTrustDelta(p,d,oldClub,c,oldSalary,oldRole,tRolePre);
      var joinPre=windowInfoFor(d.clubId).next||addDays(G.date,30);
      p.pendingMove={clubId:d.clubId,kind:'transfer',salary:d.salary,years:d.years,fee:feeRate,transferFee:d.transferFee||0,role:tRolePre,options:d.options||{},joinDate:joinPre};
      p.trust=clamp(p.trust+tdPre.delta,0,100); p.reqTransfer=false; p.mor=clamp(p.mor+8,10,100);
      G.tick.events.push(p.name+' → '+c.name+' 사전 이적 합의 완료 ('+dDot(joinPre)+' 개장일 합류 · 수수료 합류일 지급)');
      addFeed('✍️',p.name+' → '+c.name+' 사전 이적 합의 ('+dDot(joinPre)+' 합류 예정)');
      publish('transfer',{playerId:p.id,from:oldClub?oldClub.name:'FA',to:c.name,toId:c.id,fee:d.transferFee,salary:d.salary,years:d.years,comm:0});
    } else {
      var rRole=d.role||defaultRoleOf(p,c);
      var td=dealTrustDelta(p,d,oldClub,c,oldSalary,oldRole,rRole);
      comm=Math.round(d.transferFee*0.06+d.salary*d.years*feeRate+(d.options&&d.options.bonus?d.salary*0.08:0));
      p.clubId=d.clubId; p.loanFrom=null; p.loanUntil=null;
      histMove(p,d.clubId,(d.kind==='sign'?(d.testPass?'테스트 합격':'입단'):'이적'),d.transferFee||0);
      p.salary=d.salary; p.contractEnd=calcContractEnd(d.clubId,G.date,d.years); p.until=+p.contractEnd.slice(0,4); p.fee=feeRate;
      p.promisedRole=rRole; p.promisedUntil=addYears(G.date,1);
      p.status=rRole; refreshStatus(p);
      p.captain=false;
      p.trust=clamp(p.trust+td.delta,0,100);
      p.reqTransfer=false;
      p.mor=clamp(p.mor+(td.delta<0?-4:12),10,100);
      var wiMove=windowInfoFor(d.clubId);
      p.noTransferUntil=(wiMove&&wiMove.open&&wiMove.close)?wiMove.close:addDays(G.date,45);
      G.agency.cash+=comm;
      addRep(20+(d.transferFee>300000000?18:0));
      G.tick.events.push(p.name+' → '+c.name+' 이적 확정 (수수료 +'+won(comm)+(td.notes.length?' · '+td.notes.join(', '):'')+')');
      addFeed('✍️',p.name+' → '+c.name+' 이적 확정'+(td.notes.length?' ('+td.notes.join(', ')+')':''));
      publish('transfer',{playerId:p.id,from:oldClub?oldClub.name:'FA',to:c.name,toId:c.id,
        fee:d.transferFee,salary:d.salary,years:d.years,comm:comm});
    }
  } else if(d.kind==='bosman'){
    var bRole=d.role||defaultRoleOf(p,c);
    var btd=dealTrustDelta(p,d,oldClub,c,oldSalary,oldRole,bRole);
    var joinD=addDays(contractEndOf(p)||G.date,1);
    p.bosmanDeal={clubId:d.clubId,salary:d.salary,years:d.years,fee:feeRate,role:bRole,options:d.options||{},joinDate:joinD};
    p.trust=clamp(p.trust+btd.delta,0,100); p.reqTransfer=false; p.mor=clamp(p.mor+8,10,100);
    G.tick.events.push(p.name+' → '+c.name+' 보스만 사전 계약 ('+dDot(joinD)+' 합류 · 수수료 합류일 지급)');
    addFeed('🤝',p.name+' → '+c.name+' 보스만 사전 계약 확정 ('+dDot(joinD)+' 합류)');
    publish('bosman_agree',{playerId:p.id,from:oldClub?oldClub.name:'FA',to:c.name,toId:c.id,salary:d.salary,years:d.years,joinDate:joinD});
  } else if(d.kind==='loan'){
    var lRole=d.role||defaultRoleOf(p,c);
    var ltd=dealTrustDelta(p,d,oldClub,c,oldSalary,oldRole,lRole);
    var wiLoan=!isProClubPlayer(p)||windowInfoFor(d.clubId).open;
    if(!wiLoan){
      var joinLoan=windowInfoFor(d.clubId).next||addDays(G.date,30);
      p.pendingMove={clubId:d.clubId,kind:'loan',salary:d.salary,years:d.years,fee:feeRate,transferFee:0,role:lRole,options:d.options||{},joinDate:joinLoan};
      p.trust=clamp(p.trust+(ltd.delta<0?ltd.delta:2),0,100); p.mor=clamp(p.mor+6,10,100);
      G.tick.events.push(p.name+' → '+c.name+' 사전 임대 합의 완료 ('+dDot(joinLoan)+' 개장일 합류)');
      addFeed('🤝',p.name+' → '+c.name+' 사전 임대 합의 ('+dDot(joinLoan)+' 합류 예정)');
      return;
    }
    if(p.clubId){ p.loanFrom=p.clubId; }
    p.clubId=d.clubId; p.salary=d.salary;
    p.loanUntil=(d.years&&d.years<1)?addDays(G.date,180):addYears(G.date,1);
    histMove(p,d.clubId,'임대',0);
    p.promisedRole=lRole; p.promisedUntil=addYears(G.date,1);
    p.status=lRole; refreshStatus(p);
    p.trust=clamp(p.trust+(ltd.delta<0?ltd.delta:2),0,100);
    comm=Math.round(d.salary*(feeRate||p.fee||0.06)*0.5);
    G.agency.cash+=comm;
    addRep(12);
    G.tick.events.push(p.name+' → '+c.name+' 임대 확정 (수수료 +'+won(comm)+')');
    publish('loan',{playerId:p.id,from:oldClub?oldClub.name:'FA',to:c.name,toId:c.id,until:p.loanUntil,comm:comm});
  } else if(d.kind==='renew'){
    var rNewRole=d.role||oldRole;
    var rtd=dealTrustDelta(p,d,oldClub,c,oldSalary,oldRole,rNewRole);
    p.contractEnd=calcContractEnd(d.clubId,G.date,d.years); p.until=+p.contractEnd.slice(0,4); p.salary=d.salary; p.fee=feeRate;
    if(d.role){ p.promisedRole=d.role; p.promisedUntil=addYears(G.date,1); p.status=d.role; refreshStatus(p); }
    comm=Math.round(d.salary*d.years*feeRate);
    G.agency.cash+=comm;
    p.trust=clamp(p.trust+(rtd.delta<0?rtd.delta:8),0,100); p.reqTransfer=false;
    addRep(8);
    G.tick.events.push(p.name+' 재계약 ('+d.years+'년 · 주급 '+wonW(d.salary)+')');
    publish('renew',{playerId:p.id,club:c.name,clubId:c.id,salary:d.salary,years:d.years,comm:comm});
  }
  d.done=true; d.result='accepted';
  if(m) m.status='read';
  /* 이중계약 방지: 이적/임대 확정 시 해당 선수의 다른 진행중 제안·대기 합의 전부 종료 */
  if(d.kind!=='renew'){
    p.pendingDeals=[]; p.decideAt='';
    for(var mi=0;mi<G.mails.length;mi++){
      var om=G.mails[mi];
      if(om.deal&&!om.deal.done&&om.deal.playerId===p.id&&om.deal!==d){
        om.deal.done=true; om.deal.result='declined_other';
        om.deal.note=p.name+' 선수가 타 구단과 계약을 확정해 자동 종료되었습니다.';
      }
    }
    G.pending=(G.pending||[]).filter(function(item){
      if(!item||!item.payload||item.payload.playerId!==p.id) return true;
      return item.type!=='proposal_reply'&&item.type!=='fa_offer';
    });
  }
  save();
  return comm;
}
function scorePendingDeal(p,d){
  var c=CLUBS[d.clubId]; if(!c) return -999;
  var rScore=(ROLES.indexOf(d.role||defaultRoleOf(p,c)))*8;
  var salScore=(d.salary/Math.max(1000000,estSalary(p.ovr,d.clubId)))*25;
  var strScore=c.str*0.8;
  return strScore+salScore+rScore+rnd(-4,4);
}
function resolvePlayerDeals(p,rushed){
  if(!p||!p.pendingDeals||!p.pendingDeals.length) return 0;
  if(p.pendingMove||p.bosmanDeal){ p.pendingDeals=[]; p.decideAt=''; return 0; }
  var best=p.pendingDeals[0], bestScore=scorePendingDeal(p,best.deal), i, sc;
  for(i=1;i<p.pendingDeals.length;i++){
    sc=scorePendingDeal(p,p.pendingDeals[i].deal);
    if(sc>bestScore){ bestScore=sc; best=p.pendingDeals[i]; }
  }
  var others=[];
  for(i=0;i<p.pendingDeals.length;i++){
    if(p.pendingDeals[i]!==best&&CLUBS[p.pendingDeals[i].deal.clubId]) others.push(CLUBS[p.pendingDeals[i].deal.clubId].name);
  }
  var wiBest=windowInfoFor(best.deal.clubId);
  // 이적시장 닫힌 기간의 사전 협상 오퍼는 불발시키지 않고 다음 개장일 합류(pendingMove)로 진행하며, 마감 당일(G.date>=wiBest.close)에 한해 확률적으로 마감 초과 불발 처리
  if(!rushed&&best.deal.kind!=='renew'&&isProClubPlayer(p)&&wiBest&&wiBest.open&&wiBest.close&&G.date>=wiBest.close&&chance(0.22)){
    var fClub=CLUBS[best.deal.clubId];
    p.pendingDeals=[]; p.decideAt='';
    for(i=0;i<G.mails.length;i++){
      var fm=G.mails[i];
      if(fm.deal&&fm.deal.playerId===p.id&&(fm.deal.result==='agreed'||!fm.deal.done)){
        fm.deal.done=true; fm.deal.result='deadline_missed';
      }
    }
    if(fClub){
      addFeed('📠',p.name+' → '+fClub.name+' 마감 시한 초과로 계약 불발!');
      G.tick.events.push(p.name+', '+fClub.name+' 마감 시한 초과 불발');
      pushMail({from:fClub.name+' 단장',role:'단장',clubId:fClub.id,playerId:p.id,ic:'📠',
        subject:'[계약 불발] '+p.name+' 이적시장 마감 시한 초과',
        body:[p.name+' 선수와의 이적 서류 등록이 이적시장 마감 시한을 간발의 차로 넘기면서 아쉽게 계약이 최종 불발되었습니다.',
          '다음 이적시장에서 다시 인연이 닿기를 기대하겠습니다.']});
      publish('deadline_fail',{playerId:p.id,clubId:fClub.id});
    }
    save();
    return 0;
  }
  if(rushed) p.trust=clamp(p.trust-2,0,100);
  if(p.injury>0&&best.deal.kind!=='renew'&&chance(p.injury>=25?0.60:0.28)){
    var mc=CLUBS[best.deal.clubId];
    p.pendingDeals=[]; p.decideAt='';
    for(i=0;i<G.mails.length;i++){
      var mm=G.mails[i];
      if(mm.deal&&mm.deal.playerId===p.id&&(mm.deal.result==='agreed'||!mm.deal.done)){
        mm.deal.done=true; mm.deal.result='medical_fail';
      }
    }
    if(mc){
      addFeed('🩺',p.name+' — '+mc.name+' 메디컬 테스트 탈락! 이적 무산');
      G.tick.events.push(p.name+', '+mc.name+' 메디컬 테스트 탈락');
      pushMail({from:mc.name+' 의무팀',role:'구단 주치의',clubId:mc.id,playerId:p.id,ic:'🩺',
        subject:'[메디컬 탈락] '+p.name+' 정밀 메디컬 테스트 불합격',
        body:[mc.name+' 합류를 앞두고 실시한 정밀 메디컬 테스트에서 '+p.name+' 선수의 부상 회복 상태가 기준에 미달했습니다.',
          '구단 규정상 아쉽게도 이번 계약은 최종 무산되었습니다.']});
      publish('medical_fail',{playerId:p.id,clubId:mc.id,days:p.injury});
    }
    save();
    return 0;
  }
  var m=findMail(best.mailId);
  var comm=finalizeSignedDeal(best.deal,m);
  if(others.length){
    addFeed('📌',p.name+', '+others.join('·')+' 대신 '+CLUBS[best.deal.clubId].name+' 최종 선택');
  }
  return comm;
}
function rushPlayerDecision(pid){
  var p=findPlayer(pid); if(!p||!p.pendingDeals||!p.pendingDeals.length) return 0;
  var comm=resolvePlayerDeals(p,true);
  save();
  return comm;
}
function acceptDeal(mid){
  var m=findMail(mid); if(!m||!m.deal||m.deal.done) return false;
  var d=m.deal, p=findPlayer(d.playerId), c=CLUBS[d.clubId];
  if(!p||!c) return false;
  if(p.pendingMove||p.bosmanDeal){ toast('이미 합류가 확정된 선수는 새 구단 합류 전까지 다른 계약에 응할 수 없습니다','err'); return false; }
  if((d.kind==='sign'||d.kind==='transfer'||d.kind==='loan')&&!canMovePlayer(p,d.clubId)){ toast(windowBlockMsg(d.clubId),'err'); return false; }
  if(d.kind==='bosman'&&!canBosman(p)){ toast('보스만 사전 계약 조건이 만료되었습니다','err'); return false; }
  if(d.kind==='renew') return finalizeSignedDeal(d,m);
  p.pendingDeals=p.pendingDeals||[];
  var dup=false, i;
  for(i=0;i<p.pendingDeals.length;i++){ if(p.pendingDeals[i].deal.clubId===d.clubId){ dup=true; break; } }
  if(!dup) p.pendingDeals.push({mailId:mid,deal:d});
  var targetDate=addDays(G.date,ri(3,6));
  var wi=windowInfoFor(d.clubId);
  if(wi&&wi.open&&wi.close&&targetDate>wi.close) targetDate=wi.close;
  if(!p.decideAt||targetDate<p.decideAt) p.decideAt=targetDate;
  d.done=true; d.result='agreed';
  m.status='read';
  addFeed('⏳',p.name+' — '+c.name+' 조건 합의 (결정 예정 '+dDot(p.decideAt)+')');
  G.tick.events.push(p.name+', '+c.name+' 조건 합의 — 선수 최종 선택 대기');
  save();
  return {queued:true,decideAt:p.decideAt};
}
function counterDeal(mid){
  var m=findMail(mid); if(!m||!m.deal||m.deal.done) return;
  var d=m.deal;
  if(d.countered){ toast('재협상은 한 번만 요구할 수 있습니다','err'); return; }
  d.countered=true;
  var ok=chance(0.58+G.agency.rep*0.03);
  if(d.kind==='renew'){
    if(ok){ d.salary=Math.round(d.salary*1.18/1000000)*1000000; d.years=d.years+1; toast('구단이 재계약 조건을 상향했습니다'); }
    else { d.locked=true; toast('구단이 조건 인상을 거부했습니다','err'); }
  } else {
    if(ok){ d.salary=Math.round(d.salary*1.12/1000000)*1000000; if(d.transferFee>0) d.transferFee=Math.round(d.transferFee*0.92/10000000)*10000000; toast('구단이 조건을 일부 수용했습니다'); }
    else { d.locked=true; toast('구단이 추가 요구를 거부했습니다','err'); }
  }
  save();
}
function declineDeal(mid){
  var m=findMail(mid); if(!m||!m.deal||m.deal.done) return;
  m.deal.done=true; m.deal.result='declined'; m.status='read';
  var p=findPlayer(m.deal.playerId), c=CLUBS[m.deal.clubId];
  if(p&&c){ addFeed('🚫',p.name+' — '+c.name+' 제안 거절'); addClubTrust(c.id,-3); }
  toast('제안을 거절했습니다');
  save();
}
function releasePlayer(pid){
  var p=findPlayer(pid); if(!p) return;
  if(!p.clubId){ toast('이미 FA 신분입니다','err'); return; }
  var c=CLUBS[p.clubId];
  addFeed('🔓',p.name+' — '+c.name+' 계약 해지 (FA)');
  publish('release',{playerId:p.id,club:c.name,release:true});
  histClose(p,'계약 해지');
  p.clubId=null; p.loanFrom=null; p.loanUntil=null; p.status='FA';
  p.salary=0; p.until=0; p.contractEnd=''; p.mor=clamp(p.mor-14,10,100);
  addClubTrust(c.id,-12);
  addRep(-14);
  G.agency.cash+=0;
  toast(p.name+' 선수가 FA가 되었습니다');
  save();
}
function agencyBreakInfo(p){
  var remD=Math.max(0,agencyLeft(p)), remY=remD/365;
  var base=Math.max(1500000,Math.round(((p&&p.value)||estValue(p))*0.05/100000)*100000);
  var penalty=remD>0?Math.max(500000,Math.round(base*Math.max(0.25,remY)/100000)*100000):0;
  var repLoss=remD>0?Math.min(28,6+Math.round(remY*5)):3;
  return {remD:remD,penalty:penalty,repLoss:repLoss};
}
var BREAK_REASONS={
  '실력':{pct:0.03,label:'기량·퍼포먼스 미달'},
  '태도':{pct:0.04,label:'프로 의식·태도 문제'},
  '나이':{pct:0.02,label:'세대교체·에이징 커브'},
  '금액':{pct:0.05,label:'수수료·조건 이견'},
  '노코멘트':{pct:0.01,label:'사유 비공개(노코멘트)'}
};
function breakAgencyContract(pid,reason){
  var idx=-1, i, p=null;
  for(i=0;i<G.players.length;i++) if(G.players[i].id===pid){ p=G.players[i]; idx=i; break; }
  if(!p) return false;
  var rKey=(reason&&BREAK_REASONS[reason])?reason:'노코멘트';
  var rInfo=BREAK_REASONS[rKey];
  var info=agencyBreakInfo(p);
  if(G.agency.cash<info.penalty){
    toast('자금이 부족합니다 (위약금 '+won(info.penalty)+')','err');
    return false;
  }
  var randPct=(rKey==='노코멘트'?ri(0,10):ri(1,5))/100, pctInt=Math.round(randPct*100);
  G.agency.cash-=info.penalty;
  addRep(-info.repLoss);
  if(randPct>0){
    if(!G.agency.scoutPenalties) G.agency.scoutPenalties=[];
    G.agency.scoutPenalties.push({until:addDays(G.date,30),pct:randPct,reason:rKey});
    G.agency.scoutPenaltyUntil=addDays(G.date,30);
    G.agency.scoutPenalty=agencyScoutPenalty();
  }
  publish('agency_break',{playerName:p.name,clubId:p.clubId,penalty:info.penalty,agName:G.agency.name,reason:rKey,reasonLabel:rInfo.label,penPct:pctInt});
  G.players.splice(idx,1);
  if(G.mails) for(i=0;i<G.mails.length;i++){
    if(G.mails[i].deal&&G.mails[i].deal.playerId===pid&&!G.mails[i].deal.done) G.mails[i].deal.done=true;
  }
  addFeed('✂️',p.name+' 전속 계약 파기 ('+rKey+(pctInt>0?' · 스카우트 -'+pctInt+'%p/30일':' · 수락률 변동 없음')+')');
  toast(p.name+' 계약 파기 ('+rKey+') · 신문 기사 발행'+(pctInt>0?' 및 30일간 스카우트 수락률 -'+pctInt+'%p':' (수락률 변동 없음)'));
  save();
  return true;
}

/* ---------- player interactions ---------- */
function askMinutes(pid){
  var p=findPlayer(pid); if(!p||!p.clubId) return;
  if(p.lastSuggestDate&&diffDays(p.lastSuggestDate,G.date)<90){
    toast('출전시간 건의는 선수당 3개월(90일)에 한 번만 가능합니다 (D-'+(90-diffDays(p.lastSuggestDate,G.date))+')','err');
    return;
  }
  p.lastSuggestDate=G.date;
  var c=CLUBS[p.clubId];
  G.pending.push({date:addDays(G.date,ri(1,3)),type:'suggest_reply',
    payload:{playerId:p.id,clubId:p.clubId,tone:'suggest'}});
  pushMail({dir:'out',from:G.agency.name,role:'대표',clubId:p.clubId,playerId:p.id,ic:'📤',
    subject:'[출전시간 건의] '+p.name+' — '+G.agency.name,
    body:[c.name+' 감독님, '+p.name+' 선수의 출전 시간에 대해 건의드립니다.',
      '최근 훈련 태도와 경기력은 좋습니다. 조금 더 긴 시간을 부여해 주시면 팀에 도움이 될 것이라 믿습니다.'],
    kind:'sent'});
  addFeed('📤',c.name+'에 '+p.name+' 출전시간 건의 발송');
  toast('건의 메일을 보냈습니다 — 회신을 기다립니다');
  save();
}
function suggestReply(o){
  var p=findPlayer(o.playerId), c=CLUBS[o.clubId]; if(!p||!c) return;
  var avg=p.s.rn?p.s.rsum/p.s.rn:6.2;
  var tr=clubTrust(c.id);
  var role=(p.promisedRole||p.status||'');
  var isKey=(role==='핵심 주전'||role==='핵심');
  var isMain=(role==='주전');
  var pos=isKey
    ?((p.ovr>=c.str-5)||(avg>=6.5)||(tr>=50))
    :(isMain
      ?((p.ovr>=c.str-3)||(avg>=6.8)||(tr>=55))
      :((p.ovr>=c.str-1)||(avg>=7.0)||(tr>=65&&p.ovr>=c.str-3)));
  var accP=isKey?(tr>=65?0.94:0.88):(isMain?(tr>=65?0.85:0.78):(tr>=65?0.68:0.50));
  if(pos&&chance(accP)){
    p.form=clamp(p.form+6,35,99); p.mor=clamp(p.mor+10,10,100);
    p.ptBoostUntil=addDays(G.date,45);
    p.ptBoostStart={app:p.s.app||0,goal:p.s.goal||0,ast:p.s.ast||0,cs:p.s.cs||0,rsum:p.s.rsum||0,rn:p.s.rn||0};
    if(p.status==='후보'||p.status==='2군·유스') p.status='로테이션';
    var okBody=(isKey||isMain)
      ?['계약 당시 약속한 입지('+role+')와 '+p.name+'의 훈련 태도를 존중합니다.',
        '당장 다음 경기부터 약 한 달 반 동안은 우선적으로 출전 기회를 확실히 보장하겠습니다.']
      :['건의 잘 받았습니다. '+p.name+'의 훈련 태도는 코치진도 인정하는 부분입니다.',
        '당장 다음 경기부터 약 한 달 반 동안은 우선적으로 출전 기회를 늘려 보겠습니다.'];
    pushMail({from:c.name+' 감독',role:'감독',clubId:c.id,playerId:p.id,ic:'👍',
      subject:'['+c.name+'] '+p.name+' 출전시간 — 건의 수락',
      body:okBody,kind:'note'});
    addFeed('👍',c.name+' 감독 — '+p.name+' 출전시간 확대 약속 (약 45일간 투입↑)');
  } else {
    p.mor=clamp(p.mor-8,10,100);
    pushMail({from:c.name+' 감독',role:'감독',clubId:c.id,playerId:p.id,ic:'😐',
      subject:'['+c.name+'] '+p.name+' 출전시간 — 현 상황',
      body:['건의는 이해했습니다. 다만 지금은 팀이 원하는 역할이 따로 있습니다.',
        '훈련에서 더 확실한 모습을 보여주면 기회는 자연스럽게 옵니다.'],kind:'note'});
    addFeed('😐',c.name+' 감독 — '+p.name+' 출전시간 건의 유보');
  }
}
function playerClubContrib(p){
  if(!p||!p.clubId) return {apps:0,ga:0,awards:0,legend:false};
  var cName=CLUBS[p.clubId]?CLUBS[p.clubId].name:'';
  var apps=p.s?(p.s.app||0):0, ga=(p.s?(p.s.goal||0)+(p.s?(p.s.ast||0):0):0), aw=0;
  var hs=p.history||[], i;
  for(i=0;i<hs.length;i++){
    if(hs[i].club===cName){
      apps+=(hs[i].apps||0); ga+=(hs[i].goals||0)+(hs[i].asts||0);
      if(hs[i].aw) aw+=hs[i].aw.length;
    }
  }
  var legend=(apps>=60||ga>=25||aw>=1||!!p.captain);
  return {apps:apps,ga:ga,awards:aw,legend:legend};
}
function renewOffer(pid){
  var p=findPlayer(pid); if(!p||!p.clubId){ toast('소속 구단이 없습니다','err'); return; }
  if(p.bosmanDeal){ toast('이미 타 구단과 보스만 사전 계약을 마쳐 재계약이 불가합니다','err'); return; }
  if(p.pendingMove){ toast('이미 타 구단 합류가 확정되어 재계약 협상이 불가합니다','err'); return; }
  if(p.until-G.season>1){ toast('계약이 '+ (p.until-G.season) +'년 남아 협상 시점이 아닙니다','err'); return; }
  if(p.noRenew){ toast('구단이 이미 재계약 불가 입장을 통보했습니다','err'); return; }
  var c=CLUBS[p.clubId];
  var hasLongInj=(p.injury>=45||p.longInjSeason===G.season);
  var cb=playerClubContrib(p);
  if(hasLongInj){
    var rejectProb=cb.legend?0.30:0.78;
    if(chance(rejectProb)){
      p.noRenew=true;
      pushMail({from:c.name+' 사무국',role:'계약 담당',clubId:c.id,playerId:p.id,ic:'🏥',
        subject:'['+c.name+'] '+p.name+' 재계약 불가 통보 (장기 부상)',
        body:[p.name+' 선수의 장기 부상 및 전력 공백을 신중히 검토한 결과, 구단은 이번 계약 만료를 끝으로 재계약을 진행하지 않기로 결정했습니다.',
          '재활에 전념해 좋은 모습으로 회복하시길 바랍니다.'],kind:'note'});
      addFeed('🏥',c.name+', 장기 부상 여파로 '+p.name+' 재계약 거절');
      toast(c.name+'이(가) 장기 부상을 이유로 재계약을 거절했습니다','err');
      save(); return;
    }
  }
  var salary=Math.round(Math.max(p.salary,estSalary(p.ovr,c.id))*rnd(1.05,1.25)/1000000)*1000000;
  var per=clubPersonality(c.id);
  var deal={playerId:p.id,clubId:c.id,kind:'renew',baseSalary:salary,baseFee:p.fee,baseTransfer:0,
    salary:salary,years:defaultContractYears(c,true),transferFee:0,fee:p.fee,feeRate:p.fee,options:{bonus:false,buyout:false,release:false},
    patience: per==='급함'?44:(per==='강경'?58:76),personality:per,countered:false,done:false,rounds:0,note:(hasLongInj&&cb.legend?'구단 공헌도를 높이 평가해 부상 중에도 의리 재계약을 제안했습니다.':'')};
  pushMail({from:c.name+' 사무국',role:'계약 담당',clubId:c.id,playerId:p.id,ic:'📄',
    subject:'['+c.name+'] '+p.name+' 재계약 조건',
    body:['재계약 협상 요청을 확인했습니다. 구단 제시 조건은 아래와 같습니다.'],kind:'deal',deal:deal});
  addFeed('📄',c.name+' — '+p.name+' 재계약 조건 도착');
  toast('구단이 재계약 조건을 보냈습니다');
  save();
}
function requestFAOffers(pid){
  var p=findPlayer(pid); if(!p||p.clubId){ toast('FA 선수만 역오퍼를 요청할 수 있습니다','err'); return; }
  var pool=[],i,c,lg;
  for(i=0;i<CLUB_LIST.length;i++){
    c=CLUB_LIST[i];
    if(!netOpen(regionOfLeague(c.league))) continue;
    if(isSchoolClub(c)&&p.age>=19) continue;      /* 유스·대학은 성인 선수 대상 아님 */
    if(isMilitaryClub(c)) continue;               /* 군 팀 일반 역오퍼 제외 */
    if(c.tier<=4&&p.age<16) continue;
    if(farMoveBlocked(p,c.id)) continue;   /* 4부·하부리그 방출 FA → 원거리 상위 리그 금지 */
    if(c.str>=p.ovr-9&&c.str<=p.ovr+6&&chance(0.10)) pool.push(c.id);
  }
  if(pool.length<2){
    var dom=[];
    for(i=0;i<LEAGUE_ORDER.length;i++){
      lg=LEAGUE_ORDER[i];
      if(LEAGUES[lg].tier>3) continue;
      if(!netOpen(regionOfLeague(lg))) continue;
      dom=dom.concat(G.members[lg]||[]);
    }
    if(!dom.length) dom=G.members.kr3.slice();
    dom=dom.filter(function(x){ return !farMoveBlocked(p,x); });
    pool=pool.concat(shuffle(dom).slice(0,2));
  }
  pool=shuffle(pool).slice(0,ri(1,3));
  for(i=0;i<pool.length;i++){
    G.pending.push({date:addDays(G.date,ri(1,4)),type:'fa_offer',payload:{playerId:p.id,clubId:pool[i]}});
  }
  addFeed('📨',p.name+' — FA 역오퍼 요청 (구단 '+pool.length+'곳 접촉)');
  toast('구단들이 조건을 검토합니다 — 며칠 뒤 회신이 옵니다');
  save();
}
function faOfferArrive(o){
  var p=findPlayer(o.playerId), c=CLUBS[o.clubId];
  if(!p||!c||p.clubId) return;
  if(farMoveBlocked(p,c.id)) return;       /* 현실성 없는 원거리 오퍼는 도착시키지 않는다 */
  if(autoDeclineForTest(p,c.id)) return;   /* 입단 테스트 중 — 비슷한 곳이면 자동 거절 */
  var salary=Math.round(Math.max(estSalary(p.ovr,c.id)*rnd(0.8,1.2),20000000)/1000000)*1000000;
  var deal={playerId:p.id,clubId:c.id,kind:'sign',salary:salary,years:ri(1,3),transferFee:0,feeRate:p.fee,countered:false,done:false};
  pushMail({from:c.name+' 단장',role:'단장',clubId:c.id,playerId:p.id,ic:'💼',
    subject:'['+c.name+'] '+p.name+' FA 영입 제안',
    body:[c.name+'이 '+p.name+' 선수 영입에 관심을 보였습니다. 이적료는 없습니다(FA).'],kind:'deal',deal:deal});
  addFeed('💼',c.name+' — '+p.name+' FA 영입 제안');
}

/* =========================================================
   신뢰·평판 · 협상 · 불만 · 경쟁 에이전트 · 언론 플레이
   ========================================================= */
function clubTrust(cid){
  if(!G.trust) G.trust={clubs:{}};
  if(!G.trust.clubs) G.trust.clubs={};
  var v=G.trust.clubs[cid];
  return (v===undefined||v===null)?50:Math.round(v);
}
function addClubTrust(cid,v){
  G.trust.clubs[cid]=Math.round(clamp(clubTrust(cid)+v,0,100));
}

/* ---------- 협상 평가 ---------- */
function evaluateOffer(d,p,c,ask){
  var per=d.personality, cost=0;
  var bSal=(d.baseSalary&&d.baseSalary>0)?d.baseSalary:(d.salary&&d.salary>0?d.salary:estSalary(p.ovr,c.id));
  var bFee=(d.baseFee&&d.baseFee>0)?d.baseFee:(d.fee||p.fee||0.06);
  var pat=(typeof d.patience==='number'&&!isNaN(d.patience))?d.patience:65;
  if(d.kind==='loan'){
    cost=0;
    cost+=(ask.fee/bFee-1)*28;
    cost+=Math.abs(ask.years-d.years)*3.5;
  } else {
    cost+=(ask.salary/bSal-1)*40;
    if((d.baseTransfer||0)>0) cost+=(ask.transferFee/d.baseTransfer-1)*38;
    else cost+=(ask.transferFee>0?6:0);
    cost+=(ask.fee/bFee-1)*30;
    cost+=Math.abs(ask.years-d.years)*3.5;
    if(ask.bonus) cost+=8;
    if(ask.buyout) cost+=8;
    if(ask.release) cost+=7;
  }
  var baseRole=d.baseRole||defaultRoleOf(p,c);
  var askRole=ask.role||d.role||baseRole;
  var rDiff=ROLES.indexOf(askRole)-ROLES.indexOf(baseRole);
  if(rDiff>0) cost+=rDiff*9;
  else if(rDiff<0) cost+=rDiff*5;
  if(per==='강경') cost*=1.16; else if(per==='유연') cost*=0.87; else cost*=0.95;
  cost-=G.agency.rep*2.2;
  cost-=(clubTrust(c.id)-50)*0.24;
  cost-=(p.trust-50)*0.05;
  var limit=16+pat*0.10;
  return {cost:cost,limit:limit,ok:cost<=limit};
}
function submitOffer(mid,ask){
  var m=findMail(mid); if(!m||!m.deal||m.deal.done) return null;
  var d=m.deal, p=findPlayer(d.playerId), c=CLUBS[d.clubId];
  if(!p||!c) return null;
  if(!ask){
    var sEl=$('ndSalary'),yEl=$('ndYears'),fEl=$('ndFee'),tEl=$('ndTransfer'),rEl=$('ndRole');
    ask={salary:sEl?(+sEl.value*52):d.salary, years:yEl?+yEl.value:d.years, fee:(fEl?+fEl.value:d.fee*100)/100,
      transferFee:tEl?+tEl.value:d.transferFee,
      role:rEl?rEl.value:(d.role||defaultRoleOf(p,c)),
      bonus:!!($('ndBonus')&&$('ndBonus').checked), buyout:!!($('ndBuyout')&&$('ndBuyout').checked),
      release:!!($('ndRelease')&&$('ndRelease').checked)};
    if(d.kind==='loan'){
      ask.salary=d.salary;
      ask.transferFee=0;
      ask.bonus=false;
      ask.buyout=false;
      ask.release=false;
    }
  }
  d.rounds++;
  var baseRole2=d.baseRole||defaultRoleOf(p,c);
  var askRole2=ask.role||d.role||baseRole2;
  if(ROLES.indexOf(baseRole2)-ROLES.indexOf(askRole2)>=2&&p.trust<78){
    p.trust=clamp(p.trust-6,0,100);
    d.note='선수가 "'+askRole2+' 입지로는 계약할 수 없다"며 조건을 거부했습니다.';
    d.patience=Math.max(0,d.patience-6);
    save(); return {ok:false,side:'player',note:d.note};
  }
  /* 선수 측 조건 확인 */
  var expect=estSalary(p.ovr,c.id);
  if(ask.salary<expect*0.82&&p.trust<72){
    p.trust=clamp(p.trust-6,0,100);
    d.note='선수가 "주급 '+wonW(ask.salary)+'으로는 받아들일 수 없다"며 조건을 거부했습니다.';
    d.patience=Math.max(0,d.patience-6);
    save(); return {ok:false,side:'player',note:d.note};
  }
  var ev=evaluateOffer(d,p,c,ask);
  if(ev.ok){
    d.salary=ask.salary; d.years=ask.years; d.fee=ask.fee; d.feeRate=ask.fee; d.role=askRole2;
    d.transferFee=ask.transferFee; d.options={bonus:ask.bonus,buyout:ask.buyout,release:ask.release};
    d.note='구단이 조건을 수락했습니다.';
    acceptDeal(mid);
    addClubTrust(c.id,4);
    return {ok:true,side:'club',note:d.note,comm:Math.round(d.transferFee*0.06+d.salary*d.years*d.fee)};
  }
  var over=ev.cost-ev.limit;
  var cut=Math.round(10+Math.min(22,Math.max(0,over*0.5)));
  d.patience=Math.max(0,d.patience-cut);
  addClubTrust(c.id,-2);
  if(d.patience<=0){
    d.done=true; d.result='failed';
    addClubTrust(c.id,-5);
    d.note='협상 결렬 — 구단이 테이블을 떠났습니다. (관계도 -5)';
    addFeed('💥',c.name+' — '+p.name+' 협상 결렬 (관계도 -5)');
    return {ok:false,side:'club',note:d.note};
  }
  d.note='구단이 조건을 거부했습니다. (인내심 -'+cut+') 요구를 낮춰 다시 제시해 보세요.';
  return {ok:false,side:'club',note:d.note,patience:d.patience};
}

/* ---------- 선수 불만 · 이적 요청 ---------- */
function playerComplaint(p,level,reason){
  if(!p||!p.clubId) return;
  var c=CLUBS[p.clubId];
  p.lastComplain=G.date;
  if(reason==='wage'){
    pushMail({from:p.name,role:'선수',ic:'💬',kind:'sms',playerId:p.id,
      subject:'주급·계약 대우에 대해',
      body:['대표님, 잠깐 얘기 나눌 수 있을까요.',
        '최근 팀 내 제 역할과 활약에 비해 현재 연봉('+wonW(p.salary)+')이 적정 수준('+wonW(estSalary(p.ovr,p.clubId))+')보다 낮아 아쉽습니다.',
        '구단과 재계약이나 조건 상향 협상을 한 번 알아봐 주실 수 있을까요?']});
    G.tick.events.push(p.name+' 연봉 대우 불만 문자 도착');
    return;
  }
  if(level===2){
    p.reqTransfer=true;
    p.trust=clamp(p.trust-4,0,100);
    pushMail({from:p.name,role:'선수',ic:'💬',kind:'sms',playerId:p.id,
      subject:'이적 요청서를 제출하겠습니다',
      body:['대표님, 더는 버티기 어렵습니다. 이번 시즌 출전이 '+p.s.app+'경기뿐입니다.',
        '제 커리어가 걸린 문제입니다. 다른 구단을 알아봐 주셨으면 합니다.',
        '주급도 지금 수준('+wonW(p.salary)+')이면 팀 내 제 몫에 못 미칩니다.']});
    publish('request',{playerId:p.id});
    addFeed('💬',p.name+' — 이적 요청');
    G.tick.events.push(p.name+' 이적 요청 (문자)');
  } else {
    pushMail({from:p.name,role:'선수',ic:'💬',kind:'sms',playerId:p.id,
      subject:'요즘 제 상황에 대해',
      body:['대표님, 잠깐 얘기 나눌 수 있을까요.',
        '훈련은 매일 최선을 다하고 있는데 경기에서는 부름을 못 받고 있습니다.',
        '기회를 잡을 수 있도록 구단과 얘기해 주실 수 있을까요?']});
    G.tick.events.push(p.name+' 불만 문자 도착');
  }
}
function answerMutualRelease(mid,accept){
  var m=findMail(mid); if(!m||m.answered) return;
  var p=findPlayer(m.playerId); if(!p) return;
  m.answered=true; m.status='read';
  var cName=(m.clubId&&CLUBS[m.clubId])?CLUBS[m.clubId].name:'구단';
  if(accept){
    var agCut=m.agCut||0, sevPay=m.sevPay||0;
    p.clubId=null; p.loanFrom=null; p.loanUntil=null; p.salary=0;
    p.status='FA'; p.transferListed=false; p.reqTransfer=false; p.captain=false;
    p.promisedRole=null; p.promisedUntil=null; p.ptBoostUntil=null; p.ptBoostStart=null;
    histClose(p,'상호 계약 해지');
    G.agency.cash+=agCut;
    addFeed('🤝',p.name+' — '+cName+' 상호 계약 해지 완료 (합의금 '+won(sevPay)+' · 수수료 +'+won(agCut)+')');
    toast(p.name+' 상호 해지 완료! FA 전환 (수수료 +'+won(agCut)+')');
  } else {
    addFeed('📄',p.name+' — '+cName+' 상호 해지 제안 거절 (잔류)');
    toast(p.name+' 선수의 상호 해지 제안을 거절하고 잔류를 유지했습니다');
  }
  save(); render();
}
function answerSms(mid,what){
  var m=findMail(mid); if(!m||m.answered) return;
  var p=findPlayer(m.playerId); if(!p) return;
  m.answered=true; m.status='read';
  if(what==='convince'){
    p.trust=clamp(p.trust+9,0,100); p.mor=clamp(p.mor+12,10,100); p.reqTransfer=false;
    addFeed('🤝',p.name+' — 설득 성공, 신뢰 회복');
    toast(p.name+' 선수를 설득했습니다 (신뢰 +9)');
  } else if(what==='move'){
    UI.sheet=null; openCompose(p.id); return;
  } else if(what==='raise'){
    UI.sheet=null; renewOffer(p.id); render(); return;
  } else if(what==='ignore'){
    p.trust=clamp(p.trust-12,0,100); p.mor=clamp(p.mor-8,10,100);
    addFeed('⚠️',p.name+' — 답변 없음, 신뢰 하락');
    toast('답하지 않았습니다 — 선수 신뢰가 떨어졌습니다','err');
  }
  save(); render();
}

/* ---------- 경쟁 에이전트 ---------- */
function rivalAgentEvent(p){
  if(!p||p.rival) return;
  p.rival=true;
  var agents=['한빛 스포츠','J.마틴 어소시에이츠','하야시 프로모션','글로벌 사커 매니지먼트'];
  pushMail({from:pick(agents),role:'경쟁 에이전트',ic:'🕵️',kind:'rival',playerId:p.id,resolveBy:addDays(G.date,14),
    subject:p.name+' 선수와 접촉했습니다',
    body:['저희가 '+p.name+' 선수 측과 만나 이야기를 나눴습니다.',
      '선수는 현재 대행사와의 신뢰 관계에 만족하지 못한다고 말했습니다.',
      '14일 안에 선수와 정리하지 않으면 전속 계약 종료 시점('+dDot(p.agUntil||G.date)+')에 저희가 대행을 맡게 됩니다.']});
  addFeed('🕵️',p.name+' — 경쟁 에이전트 접촉');
  G.tick.events.push('경쟁 에이전트가 '+p.name+'에게 접근');
}
function answerRival(mid,what){
  var m=findMail(mid); if(!m||m.resolved) return;
  var p=findPlayer(m.playerId); if(!p){ m.resolved=true; save(); return; }
  m.resolved=true; p.rival=false; m.status='read';
  if(what==='meet'){
    if(G.agency.cash<3000000){ toast('비용이 부족합니다','err'); return; }
    G.agency.cash-=3000000;
    p.trust=clamp(p.trust+15,0,100); p.mor=clamp(p.mor+8,10,100);
    addFeed('🤝',p.name+' — 관계 정리, 신뢰 상승 (비용 300만)');
    toast(p.name+' 선수와 신뢰를 다졌습니다');
  } else if(what==='renew'){
    if(m.reason==='agency'){ UI.sheet={type:'agency',id:p.id}; UI.agYears=p.agYears||2; renderSheet(); return; }
    UI.sheet=null; renewOffer(p.id); render(); return;
  } else {
    p.trust=clamp(p.trust-10,0,100);
    if(chance(0.4)){
      G.pending.push({date:addDays(G.date,10),type:'poach',payload:{playerId:p.id}});
      addFeed('⚠️',p.name+' — 방치, 이탈 위험');
    }
    toast('연락을 무시했습니다 — 위험합니다','err');
  }
  save(); render();
}

/* ---------- 언론 플레이 ---------- */
function leakRumor(pid){
  var p=findPlayer(pid); if(!p||!p.clubId) return;
  if(p.pendingMove||p.bosmanDeal){ toast('이미 이적·임대 합류가 확정된 선수는 이적설을 퍼뜨릴 수 없습니다','err'); return; }
  if(G.agency.cash<2000000){ toast('비용(200만 원)이 부족합니다','err'); return; }
  G.agency.cash-=2000000;
  if(chance(0.62)){
    p.value=Math.round(p.value*1.12/1000000)*1000000;
    p.rumorBoostUntil=addDays(G.date,21);
    publish('rumor',{playerId:p.id});
    addRep(4,'언론 플레이');
    addFeed('📰',p.name+' 이적설 유포 — 몸값·관심도 상승 (3주간 오퍼 확률 ↑)');
    toast('이적설이 퍼졌습니다 — 몸값 +12% · 3주간 오퍼 확률 상승');
  } else {
    publish('slump',{playerId:p.id});
    addClubTrust(p.clubId,-8);
    p.mor=clamp(p.mor-8,10,100);
    addFeed('💢',p.name+' — 구단 불쾌 (언론 플레이 역효과)');
    toast('역효과 — 구단 관계도가 하락했습니다','err');
  }
  save();
}

/* ---------- 입단 테스트 중 — 비슷한 급 구단 제안 자동 거절 ---------- */
/* 리그 평균 전력 (리그 급 판단용, 세이브 밖 캐시) */
function leagueLevel(lgId){
  var L=LEAGUES[lgId], s=0, n=0, i, c;
  if(!L) return 0;
  if(L._lv!==undefined) return L._lv;
  for(i=0;i<L.ids.length;i++){ c=CLUBS[L.ids[i]]; if(c){ s+=c.str; n++; } }
  L._lv=n?s/n:0;
  return L._lv;
}
/* 입단 테스트 진행 중이거나 테스트 합격 후 협상 중인 구단 */
function testHoldFor(p){
  var i,t,d;
  if(!p||!G) return null;
  if(G.tests){
    for(i=0;i<G.tests.length;i++){
      t=G.tests[i];
      if(t&&!t.done&&t.playerId===p.id&&CLUBS[t.clubId]) return {clubId:t.clubId,label:'입단 테스트 진행 중',until:t.date};
    }
  }
  if(G.mails){
    for(i=0;i<G.mails.length;i++){
      d=G.mails[i];
      if(d&&d.dir==='in'&&d.deal&&!d.deal.done&&d.deal.testPass&&d.deal.playerId===p.id&&CLUBS[d.deal.clubId])
        return {clubId:d.deal.clubId,label:'테스트 합격 · 계약 협상 중',until:null};
    }
  }
  return null;
}
/* 테스트 중인 구단(T)에 비해 비슷하거나 낮은 급인가 — 같으면 true, 확실한 상위(빅오퍼)면 false */
function sameOrLowerClub(cid, baseCid){
  var c=CLUBS[cid], b=CLUBS[baseCid];
  if(!c||!b) return false;
  if(cid===baseCid) return true;                                   /* 같은 구단 */
  if(c.league===b.league) return !(c.str>b.str+8);                 /* 같은 리그 — 확실히 강한 구단만 예외 */
  var ct=c.tier||4, bt=b.tier||4;
  if(ct>bt) return true;                                           /* 하위 디비전 */
  if(ct===bt&&leagueLevel(c.league)<=leagueLevel(b.league)+4) return true;  /* 같은 급 리그 */
  return (c.str<=b.str+5&&leagueLevel(c.league)<=leagueLevel(b.league)+6);  /* 전력이 비슷한 구단 */
}
/* 새로 들어온 제안을 테스트 이유로 자동 거절하고 인박스에 한 줄 알림 */
function autoDeclineForTest(p, cid){
  var hold=testHoldFor(p);
  if(!hold||!sameOrLowerClub(cid,hold.clubId)) return null;
  var c=CLUBS[cid], b=CLUBS[hold.clubId];
  if(!c||!b) return null;
  var why=(cid===hold.clubId)?
    ('이미 '+b.name+'에서 '+hold.label+'입니다. 같은 구단의 중복 제안이라 자동 거절합니다.'):
    ('현재 '+b.name+'에서 '+hold.label+'이라, 비슷하거나 낮은 급의 구단 제안은 자동으로 거절합니다.');
  var nm=pushMail({from:c.name+' 단장',role:'단장',clubId:cid,playerId:p.id,ic:'🚫',kind:'auto_decline',
    subject:'['+c.name+'] '+p.name+' 제안 — 자동 거절',
    body:[c.name+'에서 '+p.name+' 선수 영입을 제안해 왔습니다.',why,
      '테스트가 끝나면 다시 제안을 받을 수 있습니다. 더 높은 급(상위 리그·상위 티어)의 제안은 인박스로 그대로 들어옵니다.']});
  nm.status='read';   /* 알림 기록용 — 안 읽음 배지를 부풀리지 않는다 */
  addFeed('🚫',c.name+' — '+p.name+' 제안 자동 거절 ('+b.name+' '+hold.label+')');
  if(G.tick&&G.tick.events) G.tick.events.push(c.name+' 제안 자동 거절 — '+p.name+' '+hold.label);
  return hold;
}
function recentTestBlock(pid){
  var i, t, p=findPlayer(pid);
  for(i=0;i<(G.tests||[]).length;i++){
    t=G.tests[i];
    if(t&&!t.done&&t.playerId===pid){
      var cl=CLUBS[t.clubId];
      return {blocked:true,reason:(cl?cl.name:'타 구단')+' 테스트 진행 중 ('+dDot(t.date)+' 종료)'};
    }
  }
  if(p&&p.lastTestDate){
    var nextOk=addDays(p.lastTestDate,7);
    if(G.date<nextOk){
      return {blocked:true,reason:'주 1회 제한 — '+dDot(nextOk)+' 이후 참가 가능'};
    }
  }
  return {blocked:false,reason:''};
}
function expireTestInvites(){
  var i, m, inv, exp, p, c;
  for(i=0;i<(G.mails||[]).length;i++){
    m=G.mails[i];
    if(!m||m.dir!=='in'||!m.invite||m.invite.done) continue;
    inv=m.invite;
    exp=inv.expires||addDays(m.date,30);
    if(G.date>=exp){
      inv.done=true; inv.result='expired'; m.status='read';
      p=findPlayer(inv.playerId); c=CLUBS[inv.clubId];
      addFeed('⌛',(p?p.name:'선수')+' — '+(c?c.name:'구단')+' 테스트 초청 기한 만료 (30일 미응답)');
    }
  }
}
function clubCountry(cid){
  var lg=leagueOfClub(cid);
  if(!lg) return '';
  if(lg==='jpfl') return 'jp';
  return lg.replace(/[0-9]+$/,'').replace(/(uni|hs|fl|mls|cpl|nasl)$/,'');
}
function stayCost(cid){
  var c=CLUBS[cid]; if(!c) return 0;
  var r=travelRegion(c);
  if(r===0) return 150000;
  if(r===1) return 400000;
  if(r===2) return 600000;
  return 700000;
}
function inviteTravelInfo(p,cid,origTv){
  var nat=clubCountry(cid);
  if(p&&nat&&p.lastTestNat===nat&&p.lastTestDate&&G.date<addDays(p.lastTestDate,14)){
    return {cost:stayCost(cid),stayOnly:true,until:addDays(p.lastTestDate,14)};
  }
  return {cost:(origTv!=null?origTv:travelCost(cid)),stayOnly:false,until:null};
}
function confirmTestInvite(mid){
  var m=findMail(mid); if(!m||!m.invite||m.invite.done) return false;
  var inv=m.invite, p=findPlayer(inv.playerId), c=CLUBS[inv.clubId];
  if(!p||!c){ toast('선수 또는 구단 정보를 찾을 수 없습니다','err'); return false; }
  if(isProClubPlayer(p)){ toast('이미 프로 구단('+CLUBS[p.clubId].name+')에 소속된 선수라 테스트에 참가할 수 없습니다','err'); return false; }
  var blk=recentTestBlock(p.id);
  if(blk.blocked){ toast(blk.reason,'err'); return false; }
  var tInfo=inviteTravelInfo(p,c.id,inv.tv);
  var tv=tInfo.cost;
  if(G.agency.cash<tv){ toast('출장비가 부족합니다 ('+won(tv)+' 필요)','err'); return false; }
  G.agency.cash-=tv;
  p.lastTestDate=G.date;
  p.lastTestNat=clubCountry(c.id);
  var t={id:'t'+(G.nid++),playerId:p.id,clubId:c.id,date:addDays(G.date,7),done:false};
  G.tests.push(t);
  var q=inv.partnerId?findPlayer(inv.partnerId):null;
  if(q&&q.id!==p.id&&q.clubId!==c.id){
    q.lastTestDate=G.date;
    q.lastTestNat=clubCountry(c.id);
    G.tests.push({id:'t'+(G.nid++),playerId:q.id,clubId:c.id,date:t.date,done:false});
    addFeed('🧪',c.name+' — '+q.name+' 동반 테스트 참가 확정');
  }
  autoDeclinePendingOffers(p,c.id);
  inv.done=true; inv.result='accepted'; m.status='read';
  addFeed('✈️',c.name+' 테스트 참가 확정 · '+(tInfo.stayOnly?'숙박비 ':'출장비 ')+won(tv)+' 차감 ('+dDot(t.date)+' 결과)');
  toast(c.name+' 테스트 참가 확정! ('+(tInfo.stayOnly?'숙박비만 ':'')+won(tv)+')');
  return true;
}
function declineTestInvite(mid){
  var m=findMail(mid); if(!m||!m.invite||m.invite.done) return false;
  var inv=m.invite, p=findPlayer(inv.playerId), c=CLUBS[inv.clubId];
  inv.done=true; inv.result='declined'; m.status='read';
  addFeed('✉️',(p?p.name:'선수')+' — '+(c?c.name:'구단')+' 테스트 초청 거절');
  toast('테스트 초청을 거절했습니다');
  return true;
}
/* 테스트 수락 시 이미 쌓여 있던 비슷한 급 구단의 미응답 오퍼도 함께 거절 */
function autoDeclinePendingOffers(p, testClubId){
  var names=[], i, m, cc, n=0, b=CLUBS[testClubId];
  if(!p||!G.mails) return 0;
  for(i=0;i<G.mails.length;i++){
    m=G.mails[i];
    if(!m||m.dir!=='in'||!m.deal||m.deal.done||m.deal.playerId!==p.id) continue;
    if(m.deal.testPass) continue;
    if(!sameOrLowerClub(m.deal.clubId,testClubId)) continue;
    m.deal.done=true; m.deal.result='auto'; m.status='read';
    cc=CLUBS[m.deal.clubId];
    if(cc){ addClubTrust(cc.id,-2); names.push(cc.name); n++; }
  }
  if(n){
    pushMail({from:'에이전시 데스크',role:'자동 정리',ic:'🧹',playerId:p.id,clubId:testClubId,kind:'auto_decline',
      subject:'입단 테스트 수락 — 비슷한 급 제안 '+n+'건 자동 거절',
      body:[p.name+' 선수의 '+(b?b.name:'')+' 입단 테스트를 수락했습니다.',
        '같은 급이거나 낮은 구단의 대기 중인 제안 '+n+'건을 자동으로 거절했습니다: '+names.join(', '),
        '테스트가 진행되는 동안 비슷하거나 낮은 급의 새 제안도 자동 거절되고, 더 높은 급의 제안만 인박스로 들어옵니다.']});
    addFeed('🧹','테스트 수락 — 비슷한 급 제안 '+n+'건 자동 거절');
    if(G.tick&&G.tick.events) G.tick.events.push('비슷한 급 제안 '+n+'건 자동 거절');
  }
  return n;
}

/* ---------- 선제 역오퍼 (관계도 + 활약도 기반 타 리그/해외) ---------- */
function proactiveOffers(){
  var i,p,best,c;
  for(i=0;i<G.players.length;i++){
    p=G.players[i];
    if(p.pendingDeals&&p.pendingDeals.length&&p.decideAt&&G.date>=p.decideAt){
      resolvePlayerDeals(p,false);
    }
    if(p.reqTransfer||p.bosmanDeal||p.pendingMove) continue;
    if(p.pendingDeals&&p.pendingDeals.length) continue;
    if(p.noTransferUntil&&G.date<=p.noTransferUntil) continue;
    var pClub=(p.clubId&&CLUBS[p.clubId])?CLUBS[p.clubId]:null;
    var inWin=windowInfo(pClub?pClub.conf:null).open;
    var boosted0=!!(p.rumorBoostUntil&&G.date<=p.rumorBoostUntil);
    var joinedDays=(p.clubId&&p.joinedAt)?diffDays(p.joinedAt,G.date):9999;
    if(p.clubId&&joinedDays<180) continue; /* 새 이적 후 6개월 미만은 선제 오퍼 차단 */
    var postMoveMul=(p.clubId&&joinedDays<365)?0.12:1; /* 6개월~1년은 오퍼 극소, 1년 이후부터 조금씩 유입 */
    var cdDays=inWin?10:45;
    if(p.lastProactiveOfferDate&&diffDays(p.lastProactiveOfferDate,G.date)<cdDays&&!boosted0) continue;
    var sentThisTick=false;
    /* 1) 구단 관계도 기반 선제 역오퍼 (프로 소속 + 관계도 62+) */
    if(p.clubId){
      var cands=[], k;
      for(k in G.trust.clubs){
        if(!has(G.trust.clubs,k)) continue;
        c=CLUBS[k];
        if(!c||k===p.clubId||(c.tier||4)>=5||isMilitaryClub(c)) continue;
        if(!netOpen(regionOfLeague(c.league))) continue;
        if(c.str<p.ovr-7||c.str>p.ovr+9) continue;
        if(G.trust.clubs[k]<62) continue;
        if(farMoveBlocked(p,k)) continue;          /* 비현실적 원거리 역오퍼 차단 */
        cands.push([k,G.trust.clubs[k]]);
      }
      var relPr=(inWin?Math.min(0.032,0.008+(cands.length*0.003)):Math.min(0.0045,0.0015+(cands.length*0.0004)))*postMoveMul;
      if(cands.length&&chance(relPr)){
        best=pick(cands)[0]; c=CLUBS[best];
        if(autoDeclineForTest(p,best)){ sentThisTick=true; continue; }
        p.lastProactiveOfferDate=G.date;
        var salary=Math.round(Math.max(p.salary||0,estSalary(p.ovr,best))*rnd(1.15,1.45)/1000000)*1000000;
        var fee=Math.round(estValue(p.ovr,p.age,p.clubId)*rnd(1.05,1.4)/10000000)*10000000;
        var deal={playerId:p.id,clubId:best,kind:'transfer',baseSalary:salary,baseFee:p.fee,baseTransfer:fee,
          salary:salary,years:defaultContractYears(c,true),fee:p.fee,feeRate:p.fee,transferFee:fee,
          options:{bonus:false,buyout:false,release:false},
          patience:Math.round(70*(0.8+clubTrust(best)/250)),personality:clubPersonality(best),
          countered:false,done:false,rounds:0,note:'',reverse:true};
        pushMail({from:c.name+' 단장',role:'단장',clubId:best,playerId:p.id,ic:'💼',kind:'deal',deal:deal,
          subject:'['+c.name+'] '+p.name+' 영입 역제안',
          body:[c.name+'이(가) '+p.name+' 선수 영입을 먼저 제안했습니다.',
            '우리 구단과의 관계를 고려해 조건을 넉넉히 제시합니다.'].concat(
            needMatch(best,p.pos)?['특히 우리 구단은 '+clubNeeds(best).join('·')+' 포지션 보강이 시급해, '+p.name+' 선수를 최우선으로 보고 있습니다.']:[])});
        addFeed('💼',c.name+' — '+p.name+' 선제 역오퍼 도착');
        G.tick.events.push(c.name+'에서 '+p.name+' 역오퍼 도착');
        sentThisTick=true;
      }
    }
    /* 2) 활약도 기반 상위 팀·상위 리그·해외 스카우트 역오퍼 + 이적설 뉴스 */
    var curHot=(p.s&&p.s.app>=6)?{app:p.s.app,avg:p.s.rn?(p.s.rsum/p.s.rn):6.5,pts:(p.s.goal||0)+(p.s.ast||0),prev:false}:null;
    var prevHot=(!curHot&&p.prevS&&p.prevS.app>=10)?{app:p.prevS.app,avg:p.prevS.avg||6.5,pts:(p.prevS.goal||0)+(p.prevS.ast||0),prev:true}:null;
    var boosted=!!(p.rumorBoostUntil&&G.date<=p.rumorBoostUntil);
    var hotStat=(curHot&&(curHot.avg>=7.15||curHot.pts>=5))?curHot:((prevHot&&(prevHot.avg>=7.10||prevHot.pts>=7))?prevHot:(boosted?{app:(p.s&&p.s.app)||0,avg:(p.s&&p.s.rn)?(p.s.rsum/p.s.rn):6.8,pts:(p.s?(p.s.goal||0)+(p.s.ast||0):0),prev:false}:null));
    if(!sentThisTick&&hotStat&&!p.pendingMove&&!p.bosmanDeal){
      var avg=hotStat.avg, pts=hotStat.pts;
      var hotPr=(hotStat.prev?0.022:0.028)+(avg>=7.45?0.032:0)+(pts>=8?0.028:0);
      hotPr=hotPr*(inWin?0.78:0.14)*postMoveMul;
      if(boosted) hotPr=(hotPr*2.2+(inWin?0.025:0.008))*postMoveMul; /* 언론 플레이 3주간 부스트 (100% 보장은 아님) */
      var recentMoved=!!(p.joinedAt&&diffDays(p.joinedAt,G.date)<365);
      var wantRumor=!recentMoved&&(!p.rumorAt||diffDays(p.rumorAt,G.date)>=20)&&chance(inWin?0.045:0.015);
      if(chance(hotPr)||wantRumor){
        var curLg=p.clubId?leagueOfClub(p.clubId):'';
        var curClub=(p.clubId&&CLUBS[p.clubId])?CLUBS[p.clubId]:null;
        var curTier=curClub?(curClub.tier||4):4;
        var curStr=curClub?(curClub.str||55):55;
        var isJLeague=(curLg==='jp1'||curLg==='jp2');
        var isKrLower=(curLg==='kr2'||curLg==='kr3'||curLg==='kr4');
        var isKr=(curLg==='kr1'||curLg==='kr2'||curLg==='kr3'||curLg==='kr4');
        var isSea=(['tha1','vie1','vie2','mys1','mys2','idn1','sgp1'].indexOf(curLg)>=0);
        var EUR_MID=['ned1','ned2','por1','por2','sui1','sui2','den1','aut1','cze1','sco1'];
        var superHot=(avg>=7.45||pts>=8);
        var pool=[], cid2, c2, w;
        for(cid2 in CLUBS){
          if(!has(CLUBS,cid2)||cid2===p.clubId) continue;
          c2=CLUBS[cid2];
          if((c2.tier||4)>=5||isMilitaryClub(c2)) continue;
          if(c2.league===curLg&&c2.str<=curStr+2) continue; /* 같은 리그는 확실한 상위 팀만 */
          if(!canMovePlayer(p,cid2)) continue;
          if(farMoveBlocked(p,cid2)) continue;
          if(c2.conf==='ARB'&&!arabOfferOk(p,c2,curLg,curTier)) continue;  /* 아랍 오퍼 — K1·K2 또는 검증된 고오버롤 선수만 */
          var maxStr=p.ovr+(superHot?16:12);
          if(c2.str<p.ovr-4||c2.str>maxStr) continue;
          if(isSea&&(c2.conf==='SAM'||c2.conf==='AFR'||c2.conf==='AME'||c2.conf==='ARB')) continue;
          var tierDiff=curTier-(c2.tier||4);
          if(tierDiff>=3&&!(p.age<=22&&superHot&&c2.str<=p.ovr+8)) continue;
          if(tierDiff===2&&!superHot&&p.age>23&&c2.str>p.ovr+8) continue;
          w=1;
          var ovrDiff=Math.abs(c2.str-p.ovr);
          if(ovrDiff<=3) w+=8;                              /* 선수 오버롤과 구단 전력(str)이 잘 맞을수록 최우선 */
          else if(ovrDiff<=6) w+=4;
          if(tierDiff===1) w+=10;                           /* 바로 윗단계 상위 리그 최우선 */
          else if(tierDiff===2) w=0.8;                      /* 2단계 점프는 드물게 */
          else if(tierDiff>=3) w=0.25;                      /* 3단계 이상 점프는 유망주 후보로 극히 희박 */
          if(c2.league===curLg&&c2.str>=curStr+4) w+=3;     /* 같은 리그 상위권 팀 */
          if(isSea){
            if(c2.league==='tha1') w+=5;
            else if(c2.conf==='JPN') w+=4;
            else if(c2.conf==='KOR') w+=4;
            else if(EUR_MID.indexOf(c2.league)>=0) w+=1;
            else if(c2.conf==='ASI') w+=2;
          }
          else if(isJLeague&&c2.conf==='EUR'&&c2.str<=76) w+=4;
          else if(isKrLower&&c2.conf==='KOR'&&tierDiff===1) w+=6;
          else if(isKr){
            if((c2.league==='jp1'&&curTier<=2)||c2.league==='jp2') w+=5;
            else if(c2.league==='chn1'||c2.league==='chn2') w+=4;
            else if(c2.conf==='ARB') w+=2.5;
            else if(c2.conf==='KOR'&&c2.str>curStr+2) w+=3;
          }
          /* 아랍 오퍼 — K1·K2 위주, K3·K4는 고오버롤(68+)만 드물게 */
          if(c2.conf==='ARB'&&isKr&&(curTier||4)>=3) w*=0.25;
          /* 유럽 오퍼 — 선수 오버롤과 구단 전력이 맞을 때 자연스럽게 (K리그·아시아에서도) */
          if(c2.conf==='EUR'&&isKr){
            if(p.ovr>=72){
              if(c2.str>=78) w+=6;                              /* 유럽 상위권 구단 */
              else if((c2.tier||4)<=2) w+=4;                    /* 상위 리그 중·하위권 */
              else w+=2.5;
            } else if(p.ovr>=66){
              if((c2.tier||4)>=2) w+=5;                          /* 유럽 2·3부·중하위권 */
              else if(c2.str<=p.ovr+4) w+=3;
              else w+=1.5;
            } else {
              w*=0.6;                                            /* 66 미만은 유럽행 드물게 */
            }
          }
          pool.push([cid2,w]);
        }
        if(pool.length){
          if(p.rumorClub&&CLUBS[p.rumorClub]&&chance(0.55)){
            best=p.rumorClub;
          } else {
            best=pickWeighted(pool);
          }
          c=CLUBS[best];
          if(wantRumor&&!chance(hotPr)){
            p.rumorAt=G.date;
            p.rumorClub=best;
            publish('rumor',{playerId:p.id,clubId:best,prev:hotStat.prev,avg:avg.toFixed(2),pts:pts});
            addFeed('📰',c.name+', '+p.name+' 영입 검토 이적설 보도');
          } else if(p.rumorClub&&chance(0.24)){
            var dropCid=p.rumorClub;
            p.rumorClub=null;
            if(CLUBS[dropCid]){
              publish('rumor_end',{playerId:p.id,clubId:dropCid});
              addFeed('📰',CLUBS[dropCid].name+', 대체자 영입으로 '+p.name+' 영입 철회');
            }
          } else if(!autoDeclineForTest(p,best)){
            p.rumorClub=null;
            p.lastProactiveOfferDate=G.date;
            var isOil=(c.conf==='ARB'), isChn=(c.league==='chn1'||c.league==='chn2');
            var salMul=isOil?rnd(1.35,1.75):(isChn?rnd(1.2,1.5):rnd(1.1,1.38));
            var feeMul=isOil?rnd(1.35,1.8):(isChn?rnd(1.2,1.5):rnd(1.05,1.35));
            var sal2=Math.round(Math.max(p.salary||0,estSalary(p.ovr,best))*salMul/1000000)*1000000;
            var fee2=(p.clubId&&(CLUBS[p.clubId].tier||4)<5)?Math.round(estValue(p.ovr,p.age,p.clubId)*feeMul/10000000)*10000000:0;
            var deal2={playerId:p.id,clubId:best,kind:'transfer',baseSalary:sal2,baseFee:p.fee,baseTransfer:fee2,
              salary:sal2,years:defaultContractYears(c2,true),fee:p.fee,feeRate:p.fee,transferFee:fee2,
              options:{bonus:false,buyout:false,release:false},
              patience:Math.round(72*(0.8+clubTrust(best)/250)),personality:clubPersonality(best),
              countered:false,done:false,rounds:0,note:'',reverse:true};
            var b2=[c.name+'('+LEAGUES[c.league].short+') 스카우트 팀이 '+p.name+' 선수의 '+(hotStat.prev?'직전 시즌':'최근')+' 활약(평점 '+avg.toFixed(1)+' · 공격P '+pts+')을 눈여겨보고 영입 오퍼를 보냈습니다.'];
            if(isOil||isChn) b2.push('구단의 막강한 자금력을 바탕으로 파격적인 연봉 조건을 제시합니다.');
            else if(isJLeague&&c.conf==='EUR') b2.push('일본 무대에서의 인상적인 활약을 높이 평가해 유럽 무대 도전을 제안드립니다.');
            else if(isSea&&(c.conf==='KOR'||c.conf==='JPN'||c.league==='tha1')) b2.push('동남아 무대에서 보여준 활약이라면 자국 리그에서도 통할 것이라 보고 영입을 추진합니다.');
            else if(isSea) b2.push('동남아 리그에서의 꾸준한 활약을 눈여겨보고 다음 단계 무대로 제안드립니다.');
            else b2.push('상위 무대에서도 충분히 통할 전력이라 판단해 적극적으로 제안드립니다.');
            if(needMatch(best,p.pos)) b2.push('마침 우리 구단은 '+clubNeeds(best).join('·')+' 보강이 필요한 상황입니다.');
            pushMail({from:c.name+' 단장',role:'단장',clubId:best,playerId:p.id,ic:'🌍',kind:'deal',deal:deal2,
              subject:'['+c.name+'] '+p.name+' 영입 공식 오퍼',
              body:b2});
            addFeed('🌍',c.name+'('+LEAGUES[c.league].short+') — '+p.name+' 활약 스카우트 오퍼 도착');
            G.tick.events.push(c.name+'에서 '+p.name+' 스카우트 오퍼 도착');
          }
        }
      }
    }
  }
}

/* =========================================================
   투자 · 출장비 · 구단 니즈 · 방문 미팅
   ========================================================= */
function travelRegion(c){
  if(!c) return 0;
  if(c.conf==='KOR') return 0;
  if(c.conf==='EUR'||c.conf==='AME'||c.conf==='AFR'||c.conf==='SAM') return 3;
  if(['ksa1','ksa2','uae1','qat1','aus1','nzl1'].indexOf(c.league)>=0) return 2;
  return 1;
}
function travelCost(cid){
  var c=CLUBS[cid]; if(!c) return 0;
  var r=travelRegion(c), base;
  if(r===0) base=ri(20,40);
  else if(r===1) base=ri(100,220);
  else if(r===2) base=ri(220,350);
  else base=ri(350,550);
  return Math.round(base/10)*100000;
}
function clubNeeds(cid){
  var h=0,i,s=cid+G.season;
  for(i=0;i<s.length;i++) h=(h*33+s.charCodeAt(i))%10007;
  var pool=['GK','CB','LB','RB','CDM','CM','CAM','LW','RW','ST'];
  var a=pool[h%10], b=pool[(h*7+3)%10];
  if(a===b) b=pool[(h*5+1)%10];
  return [a,b];
}
function needMatch(cid,pos){
  var needs=clubNeeds(cid), g=(typeof posGroup==='function'?posGroup(pos):dispPos(pos)), i;
  for(i=0;i<needs.length;i++){
    if(needs[i]===pos||(typeof posGroup==='function'?posGroup(needs[i]):dispPos(needs[i]))===g) return true;
  }
  return false;
}
/* ---------- 리그 수준 · 원거리 오퍼 현실성 ---------- */
var LEAGUE_AVG_CACHE={};
function leagueAvgStr(lgId){
  if(LEAGUE_AVG_CACHE[lgId]!==undefined) return LEAGUE_AVG_CACHE[lgId];
  var L=LEAGUES[lgId], i, c, s=0, n=0;
  if(!L||!L.ids||!L.ids.length){ LEAGUE_AVG_CACHE[lgId]=50; return 50; }
  for(i=0;i<L.ids.length;i++){ c=CLUBS[L.ids[i]]; if(!c) continue; s+=c.str; n++; }
  LEAGUE_AVG_CACHE[lgId]=n?Math.round(s/n*10)/10:50;
  return LEAGUE_AVG_CACHE[lgId];
}
/* 한국·일본·아시아는 같은 아시아 권역으로 묶는다 (중동은 따로) */
var CONF_GROUP={KOR:'asia',JPN:'asia',ASI:'asia',ARB:'mea',EUR:'eur',AME:'ame',SAM:'sam',AFR:'afr'};
function confGroupOf(conf){ return CONF_GROUP[conf]||'eur'; }
function playerHotNow(p){
  if(!p||!p.s||p.s.app<6) return false;
  var avg=p.s.rn?(p.s.rsum/p.s.rn):0, pts=(p.s.goal||0)+(p.s.ast||0);
  return avg>=7.25||pts>=6;
}
function leagueByShort(sh){
  var i;
  if(!sh) return null;
  for(i=0;i<LEAGUE_ORDER.length;i++){ if(LEAGUES[LEAGUE_ORDER[i]].short===sh) return LEAGUE_ORDER[i]; }
  return null;
}
/* 선수의 현재 수준 — 소속 구단, FA면 직전 커리어의 리그로 판정 */
function playerRefLevel(p){
  var c=(p&&p.clubId)?CLUBS[p.clubId]:null, lg=null, h, lgs, L;
  if(c){ lg=leagueOfClub(p.clubId)||c.league;
    return {tier:c.tier||4,avg:leagueAvgStr(lg),conf:c.conf,region:regionOfLeague(lg),lg:lg};
  }
  h=(p&&p.history&&p.history.length)?p.history[p.history.length-1]:null;
  lgs=h?leagueByShort(h.league):null;
  if(lgs&&LEAGUES[lgs]){ L=LEAGUES[lgs];
    return {tier:L.tier||4,avg:leagueAvgStr(lgs),conf:L.conf,region:regionOfLeague(lgs),lg:lgs};
  }
  return {tier:4,avg:50,conf:null,region:null,lg:null};
}
/* 아랍(중동) 오퍼 허용 여부 — K1·K2 위주, K3·K4 등 3부 이하는 고오버롤(68+)만 드물게 허용 */
function arabOfferOk(p,c,curLg,curTier){
  var ovr=p.ovr||50;
  if((curTier||4)>=3) return ovr>=68;
  if(curLg!=='kr1'&&curLg!=='kr2') return ovr>=66;
  return ovr>=60;
}
/* 대륙 간 장거리 역오퍼가 현실적인지 — true면 차단 */
function farMoveBlocked(p,toCid){
  if(!p) return false;
  var toC=CLUBS[toCid]; if(!toC) return false;
  var ref=playerRefLevel(p), toLg=leagueOfClub(toCid)||toC.league, tr=regionOfLeague(toLg);
  var ovr=p.ovr||50, toT=toC.tier||4, hot=playerHotNow(p), jump;
  var elite=(ovr>=70);                       /* 실력으로 검증된 선수는 하부리그 이력만으로 묶지 않는다 */
  if(!ref.region||!tr) return false;
  /* 아랍(중동) 오퍼 — K1·K2 위주, 3부 이하는 고오버롤(68+)만 드물게 허용 */
  if(toC.conf==='ARB'&&ref.conf!=='ARB'){
    if(ref.tier>=3&&ovr<68) return true;
    if(ref.lg!=='kr1'&&ref.lg!=='kr2'&&ovr<66) return true;
    if((ref.lg==='kr1'||ref.lg==='kr2')&&ovr<60) return true;
  }
  /* 유럽 구단 → 타 대륙 3~4부(J3·J4·K3·K4 등) 영입 현실화 */
  if(toC.conf==='EUR'&&ref.conf!=='EUR'){
    if(ref.tier>=4) return true;
    if(ref.tier===3){
      var pPts=(p.s?(p.s.goal||0)+(p.s.ast||0):0), pAvg=(p.s&&p.s.rn)?(p.s.rsum/p.s.rn):0;
      if(!(p.age<=21&&ovr>=70&&(pAvg>=7.4||pPts>=8))) return true;
    }
  }
  if(ref.conf&&ref.conf===toC.conf) return false;                             /* 같은 리그권 */
  if(ref.conf&&confGroupOf(ref.conf)===confGroupOf(toC.conf)){               /* 한·일·아시아 안의 이동 */
    if(ref.tier>=3&&!elite){
      jump=ref.tier-toT;
      if(jump>=3) return true;                                                /* 하부리그 → 상위 리그 3단계 점프 금지 */
      if(jump>=2&&!hot) return true;                                          /* 2단계 점프는 활약 시에만 (4부→2부 등) */
    }
    return false;
  }
  if(p.nat&&natHomeRegion(p.nat)===tr) return false;                         /* 모국 리그 복귀는 허용 */
  if(ref.tier>=4&&!elite) return true;             /* 4부 이하(방출 FA 포함) → 대륙 간 오퍼 금지 */
  if(ovr<60) return true;                          /* 실력 미달 선수의 대륙 간 오퍼 금지 */
  if(elite) ref.avg=Math.max(ref.avg,ovr-6);       /* 상위급 FA는 하부리그 이력에 묶이지 않게 */
  if(toC.conf==='AFR') return true;                /* 아프리카 구단의 타 대륙 영입 금지 */
  if(toC.conf==='SAM'&&toT>=2&&ref.avg<68) return true;   /* 남미 2부로의 원거리 오퍼 금지 */
  if(toC.conf==='AME'&&ref.avg<66) return true;
  if(ref.avg>=62) return false;                    /* 프로 1~2부 수준이면 허용 */
  if(ref.avg<56) return true;                      /* 몽골·괌·말라위 등 초약소 → 대륙 간 차단 */
  return !hot;                                     /* 56~62 구간은 뛰어난 활약일 때만 */
}
/* ---------- 기사로 알려진 보강 포지션 ---------- */
function needHintOf(cid){
  var best=null, i, a;
  if(!G||!G.news) return null;
  for(i=0;i<G.news.length;i++){
    a=G.news[i];
    if(!a||a.type!=='need'||a.clubId!==cid||!a.needPos||!a.needPos.length) continue;
    if(!best||a.date>best.date) best=a;
  }
  if(!best) return null;
  if(diffDays(best.date,G.date)>30) return null;
  return best.needPos;
}
function needHintText(cid){
  var np=needHintOf(cid);
  if(!np||!np.length) return '';
  return '📰 알려진 보강 포지션: '+np.join(', ')+' — 최근 기사 기준, 이 포지션 제안은 수락 확률이 올라갑니다';
}
/* 주간 이적시장 기사 — 구단 보강 포지션을 스포츠 기사로 풀어낸다 */
/* 우리 소속 선수가 있는 리그의 막판 강등 위기 팀 기사 */
function publishRelegationNews(){
  if(!G.players||!G.players.length) return;
  if(!G.lastRelegNews) G.lastRelegNews={};
  var myLgs={}, i, p;
  for(i=0;i<G.players.length;i++){
    p=G.players[i];
    if(!p.clubId||!CLUBS[p.clubId]) continue;
    var plg=CLUBS[p.clubId].league;
    if(plg&&LEAGUES[plg]) myLgs[plg]=1;
  }
  var cands=[];
  for(var lgId in myLgs){
    if(!has(myLgs,lgId)) continue;
    var lgDef=LEAGUES[lgId], st=G.leagues[lgId];
    if(!lgDef||!st||!st.table) continue;
    var totR=leagueRounds(lgId);
    if(st.round<Math.floor(totR*0.65)||st.round>=totR) continue;
    if(G.lastRelegNews[lgId]&&diffDays(G.lastRelegNews[lgId],G.date)<28) continue;
    var tbl=standings(lgId), n=tbl.length;
    if(n<6) continue;
    var dnN=lgDef.down||0, poDnN=0;
    if(typeof PO_DEFS!=='undefined'){
      for(var pdi=0;pdi<PO_DEFS.length;pdi++){
        if(PO_DEFS[pdi].upper===lgId&&PO_DEFS[pdi].uIdx) poDnN+=PO_DEFS[pdi].uIdx.length;
      }
    }
    var dangerCnt=dnN+poDnN;
    if(dangerCnt<=0) continue;
    var safeIdx=Math.max(0,n-dangerCnt-1);
    var safePts=pts(st.table[tbl[safeIdx]]||[0,0,0,0,0,0]);
    for(var ti=n-dangerCnt;ti<n;ti++){
      var cid=tbl[ti], curPts=pts(st.table[cid]||[0,0,0,0,0,0]);
      var myPls=playersAt(cid);
      var zoneLabel=(ti>=n-dnN)?'직행 강등권':'승강 플레이오프권';
      cands.push({lgId:lgId,cid:cid,rank:ti+1,pts:curPts,gap:safePts-curPts,rem:totR-st.round,zoneLabel:zoneLabel,pl:myPls.length?myPls[0]:null,prio:myPls.length?3:1});
    }
  }
  if(!cands.length) return;
  var pickC=null;
  var prioC=cands.filter(function(x){return x.prio>1;});
  pickC=prioC.length?pick(prioC):pick(cands);
  if(!pickC) return;
  G.lastRelegNews[pickC.lgId]=G.date;
  publish('relegation',{
    league:pickC.lgId,
    clubId:pickC.cid,
    rank:pickC.rank,
    pts:pickC.pts,
    gap:pickC.gap,
    rem:pickC.rem,
    zoneLabel:pickC.zoneLabel,
    playerId:pickC.pl?pickC.pl.id:null,
    playerName:pickC.pl?pickC.pl.name:null
  });
}
function publishNeedNews(){
  var pool=[], i, cid, lg, ids, tries=0, last, j;
  for(i=0;i<G.players.length;i++){
    cid=G.players[i].clubId;
    var prg=cid?regionOfLeague(leagueOfClub(cid)):'';
    if(cid&&CLUBS[cid]&&(CLUBS[cid].tier||4)<=4&&(prg==='kr'||(G.agency.branches&&G.agency.branches[prg]))){ pool.push(cid); pool.push(cid); }
  }
  while(pool.length<40&&tries++<300){
    lg=pick(LEAGUE_ORDER);
    if(!LEAGUES[lg]||(LEAGUES[lg].tier||4)>=5) continue;
    var rg=regionOfLeague(lg);
    if(rg!=='kr'&&!(G.agency.branches&&G.agency.branches[rg])) continue;
    ids=G.members[lg]||[];
    if(!ids.length) continue;
    pool.push(pick(ids));
  }
  if(!pool.length) return null;
  for(i=0;i<pool.length;i++){
    cid=pool[i];
    if(!CLUBS[cid]) continue;
    last=null;
    for(j=0;j<G.news.length;j++){
      if(G.news[j].type==='need'&&G.news[j].clubId===cid&&(!last||G.news[j].date>last)) last=G.news[j].date;
    }
    if(last&&diffDays(last,G.date)<21) continue;
    return publish('need',{clubId:cid,needPos:clubNeeds(cid)});
  }
  return null;
}
function visitClub(cid){
  var c=CLUBS[cid]; if(!c) return;
  var vrg=regionOfLeague(leagueOfClub(cid));
  if(vrg&&!netOpen(vrg)){ toast(regionName(vrg)+' 스카우트 망이 미개방입니다 — 스카우트 탭에서 개방하세요','err'); return; }
  var cost=travelCost(cid);
  if(G.agency.cash<cost){ toast('출장비가 부족합니다 ('+won(cost)+')','err'); return; }
  G.agency.cash-=cost;
  var gain=ri(5,11)+(G.agency.rep>=4?2:0);
  addClubTrust(cid,gain);
  addFeed('🤝',c.name+' 방문 미팅 — 관계도 +'+gain+' (출장비 '+won(cost)+')');
  G.tick.events.push(c.name+' 방문 미팅 (관계도 +'+gain+', '+won(cost)+')');
  toast(c.name+' 관계도 +'+gain+' · 출장비 '+won(cost));
  save(); render();
}
function investCost(p,kind){
  var inv=(p&&p.inv)||0;
  var ovr=(p&&p.ovr)||50;
  var mult=ovr<=55?1:Math.pow(1.13,ovr-55);
  var base=kind==='tech'?(5000000+inv*2500000):(kind==='phys'?(3000000+inv*1500000):10000000);
  return Math.round(base*mult/100000)*100000;
}
function investPlayer(pid,kind){
  var p=findPlayer(pid); if(!p) return;
  if(!p.clubId&&kind!=='bonus'){ /* FA도 개인 훈련 가능 */ }
  var inv=p.inv||0;
  var cost=investCost(p,kind);
  if(G.agency.cash<cost){ toast('자금이 부족합니다 ('+won(cost)+')','err'); return; }
  G.agency.cash-=cost;
  var msg='';
  if(kind==='tech'){
    var gainTrust=4;
    p.trust=clamp(p.trust+gainTrust,0,100);
    if(p.ovr<p.pot&&chance(0.85)){
      setOvr(p, p.ovr+1); msg='OVR +1 (현재 '+p.ovr+') · 신뢰 +'+gainTrust;
    } else if(p.age<=26&&p.pot<96&&chance(0.45)){
      p.pot=Math.min(96,p.pot+1); setOvr(p, Math.min(p.pot,p.ovr+1));
      msg='잠재력/OVR +1 ('+p.ovr+') · 신뢰 +'+gainTrust;
    } else {
      p.form=clamp(p.form+5,35,99);
      msg='컨디션 +5 · 신뢰 +'+gainTrust;
    }
    p.pot=Math.min(96,p.pot+(chance(0.32)?1:0));
  } else if(kind==='phys'){
    p.fit=clamp(p.fit+12,20,100); p.form=clamp(p.form+6,35,99);
    p.trust=clamp(p.trust+3,0,100);
    if(p.age<=24&&chance(0.35)) p.pot=Math.min(96,p.pot+1);
    msg='피지컬 강화 (체력 '+Math.round(p.fit)+', 컨디션 +6 · 신뢰 +3)';
  } else {
    p.trust=clamp(p.trust+12,0,100);
    if(p.age<=24&&chance(0.45)) p.pot=Math.min(96,p.pot+1);
    msg='계약금 지원 (신뢰 +12'+(p.age<=24?', 잠재력 상승 가능':'')+')';
  }
  p.inv=inv+1;
  if(p.ovr>p.pot) p.pot=p.ovr;
  addFeed('🏋️',p.name+' 투자 — '+msg+' ('+won(cost)+')');
  G.tick.events.push(p.name+' 투자: '+msg+' ('+won(cost)+')');
  toast(p.name+' '+msg+' · '+won(cost));
  save(); render();
}
