/* =========================================================
   UI — 사무소 / 소속 선수 / 스카우트 / 리그 / 메일 / 신문
   ========================================================= */
var NAV=[['desk','🗂','사무소'],['roster','👥','소속 선수'],['scout','🔍','스카우트'],
  ['league','🏆','리그'],['mail','✉️','메일'],['news','📰','신문']];

function monthlyFee(){
  var i,p,t=0;
  for(i=0;i<G.players.length;i++){ p=G.players[i]; if(p.clubId&&CLUBS[p.clubId]&&!isSchoolClub(p.clubId)&&p.salary>0) t+=p.salary*p.fee/12; }
  return t;
}
function weekLabel(){
  var ds=matchDates(G.season);
  if(G.cal.played<ds.length){
    var dd=diffDays(G.date,ds[G.cal.played]);
    if(dd<=0) return '매치데이';
    if(G.cal.played===0) return '개막 D-'+dd;
    return 'R'+(G.cal.played)+' 종료 · D-'+dd;
  }
  if(G.winter&&!G.winter.kr.winner) return '윈터 시리즈';
  return '시즌 종료';
}
function statusTag(st){
  var cls='tag', t=st;
  if(st==='핵심 주전'){cls='tag tag-green';}
  else if(st==='로테이션'){cls='tag tag-blue';}
  else if(st==='불만'){cls='tag tag-red';}
  else if(st==='2군·유스'){cls='tag tag-purple';}
  else if(st==='FA'){cls='tag tag-gold';}
  return '<span class="'+cls+'">'+esc(t)+'</span>';
}
function showNat(p){
  if(!p.clubId) return true;
  var c=CLUBS[p.clubId];
  if(!c) return true;
  var nm=natName(p.nat);
  if(c.conf==='KOR') return nm!=='대한민국';
  if(c.conf==='JPN') return nm!=='일본';
  return true;
}
function pMeta(p){
  var a=[];
  if(showNat(p)) a.push(natName(p.nat));
  a.push(p.age+'세');
  a.push(dispPos(p.pos));
  if(p.captain) a.push('주장');
  return a.join(', ');
}
function avgRating(p){ return p.s.rn?round1(p.s.rsum/p.s.rn):0; }
function agencyLeft(p){ return p.agUntil?diffDays(G.date,p.agUntil):null; }
function agencyTag(p){
  var l=agencyLeft(p); if(l===null) return '';
  if(l<=0) return '<span class="tag tag-red">전속 만료</span>';
  if(l<=90) return '<span class="tag tag-red">전속 D-'+l+'</span>';
  return '<span class="tag">전속 D-'+l+'</span>';
}

/* ---------------- header / nav ---------------- */
function renderHeader(){
  var h=$('hDate'); if(!h) return;
  var nm=$('hdName'); if(nm&&G.agency&&G.agency.name) nm.textContent=G.agency.name;
  h.textContent=dDot(G.date);
  $('hDow').textContent=dowK(G.date)+'요일';
  $('hWeek').textContent=weekLabel();
  $('hCash').textContent=wonS(G.agency.cash)+' 원';
  $('lvChip').textContent='Lv.'+G.agency.rep+' '+REP_TITLE[G.agency.rep-1];
}
function renderNav(){
  var nav=$('nav'), i, html='', un=unreadCount();
  for(i=0;i<NAV.length;i++){
    var on=UI.tab===NAV[i][0]?' on':'';
    html+='<button class="'+on+'" data-act="tab" data-id="'+NAV[i][0]+'"><span class="ic">'+NAV[i][1]+'</span>'+NAV[i][2]+
      (NAV[i][0]==='mail'&&un?'<span class="dot"></span>':'')+'</button>';
  }
  nav.innerHTML=html;
}
function sheetAgencySetup(){
  var h='<div class="shead"><div><div class="kicker">새 커리어 시작</div><h3>에이전시 설립</h3></div></div>';
  h+='<div class="card" style="padding:14px">';
  h+='<div style="margin-bottom:12px"><label style="display:block;font-size:12px;color:var(--muted);margin-bottom:6px">에이전시 이름</label>'+
     '<input id="setupAgName" class="inp" type="text" maxlength="20" value="스타 에이전시" placeholder="예: 스타 에이전시" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font-size:14px;font-weight:700"/></div>';
  h+='<div style="margin-bottom:12px"><label style="display:block;font-size:12px;color:var(--muted);margin-bottom:6px">대표자 이름 (기사·메일에 쓰임)</label>'+
     '<input id="setupOwnerName" class="inp" type="text" maxlength="12" value="" placeholder="예: 홍길동 (비우면 ‘대표’)" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font-size:14px;font-weight:700"/></div>';
  var curYr=new Date().getFullYear();
  var yrOpts='';
  for(var y=2024;y<=curYr;y++){
    yrOpts+='<option value="'+y+'"'+(y===curYr?' selected':'')+'>'+y+'년 시즌 ('+y+'.01.01 시작'+(y===curYr?' · 최신':'')+')</option>';
  }
  h+='<div style="margin-bottom:14px"><label style="display:block;font-size:12px;color:var(--muted);margin-bottom:6px">시작 연도 (1월 1일 개막 · 현재 연도 이하만 선택 가능)</label>'+
     '<select id="setupStartYear" class="inp" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font-size:14px;font-weight:700">'+
       yrOpts+
     '</select></div>';
  h+='<div class="hint" style="margin-bottom:12px">초기 자금 2,000만 원 · 소속 선수 0명 · 한국 리그(3부·4부·대학·고교) 스카우트부터 시작합니다.</div>';
  h+='<button class="btn btn-p" style="width:100%;margin-bottom:8px" data-act="agencyStart">에이전시 설립 · 시작하기</button>';
  h+='<button class="btn btn-o" style="width:100%" data-act="rosterOpen">⚙️ 로스터 에디터 (리그·구단 이름 바꾸기 · JSON 불러오기)</button>';
  h+='</div>';
  return h;
}
function render(){
  if(G&&G.flags&&G.flags.setupPending&&(!UI.sheet||(UI.sheet.type!=='agency_setup'&&UI.sheet.type!=='roster'))){
    UI.sheet={type:'agency_setup'};
  }
  if(!G) return;
  renderHeader(); renderNav();
  var v=$('view'); if(!v) return;
  var savedChips={}, oldChips=v.querySelectorAll?v.querySelectorAll('.chips'):[];
  for(var sci=0;sci<oldChips.length;sci++){
    var scKey=oldChips[sci].getAttribute('data-chip')||('c'+sci);
    savedChips[scKey]=oldChips[sci].scrollLeft||0;
  }
  var t=UI.tab;
  v.innerHTML = t==='desk'?viewDesk():t==='roster'?viewRoster():t==='scout'?viewScout():
    t==='league'?viewLeague():t==='mail'?viewMail():viewNews();
  var newChips=v.querySelectorAll?v.querySelectorAll('.chips'):[];
  for(var nci=0;nci<newChips.length;nci++){
    var ncKey=newChips[nci].getAttribute('data-chip')||('c'+nci);
    if(UI._resetLgScroll&&ncKey==='lg'){ newChips[nci].scrollLeft=0; }
    else if(savedChips[ncKey]!==undefined){ newChips[nci].scrollLeft=savedChips[ncKey]; }
  }
  UI._resetLgScroll=false;
  renderSheet();
}

/* ---------------- desk ---------------- */
function briefItems(){
  var out=[], i, p, pmi=nextPlayerMatchInfo();
  if(pmi.date){
    out.push({ic:'⚽',tx:'<b>다음 리그 라운드</b> '+dDot(pmi.date)+' ('+dowK(pmi.date)+') · 우리 선수 '+pmi.count+'명 출전 예정'});
  } else {
    var nd=nextMatchDate();
    if(nd) out.push({ic:'⚽',tx:'<b>다음 전체 리그 라운드</b> '+dDot(nd)+' ('+dowK(nd)+') · 소속 출전 선수 없음'});
  }
  var kw=windowStatFor(true), ow=windowStatFor(false);
  out.push({ic:'🪟',tx:'<b>국내 이적시장</b> '+(kw.open?('개장 중 · '+dDot(kw.close)+' 마감'):('마감 · 다음 개장 '+dDot(kw.next)))+' · <b>해외</b> '+(ow.open?('개장 중 · '+dDot(ow.close)+' 마감'):('마감 · 다음 개장 '+dDot(ow.next)))});
  var un=unreadCount();
  if(un) out.push({ic:'✉️',tx:'<b>미확인 메일 '+un+'건</b> — 구단 회신을 확인하세요'});
  var tests=0;
  for(i=0;i<G.tests.length;i++) if(!G.tests[i].done&&G.tests[i].date>=G.date) tests++;
  if(tests) out.push({ic:'🧪',tx:'<b>입단 테스트 '+tests+'건</b> 대기 중'});
  var fa=[], exp=[];
  for(i=0;i<G.players.length;i++){
    p=G.players[i];
    if(!p.clubId) fa.push(p);
    else if(p.until<=G.season) exp.push(p);
  }
  if(exp.length) out.push({ic:'📄',tx:'<b>이번 시즌 계약 만료</b> '+exp.map(function(x){return x.name;}).join(', ')+' — 재계약하지 않으면 FA가 됩니다'});
  if(fa.length) out.push({ic:'🔓',tx:'<b>FA 선수 '+fa.length+'명</b> — '+fa.map(function(x){return x.name;}).join(', ')});
  var inj=[];
  for(i=0;i<G.players.length;i++) if(G.players[i].injury>0) inj.push(G.players[i].name+'('+G.players[i].injury+'일)');
  if(inj.length) out.push({ic:'🩹',tx:'<b>부상</b> '+inj.join(', ')});
  return out;
}
function viewDesk(){
  var md=G.date.slice(5), pts=G.agency.pts, lv=G.agency.rep;
  var nextLv=lv<5?REP_LV[lv]:REP_LV[4];
  var prevLv=REP_LV[lv-1];
  var pct=lv<5?clamp((pts-prevLv)/(nextLv-prevLv)*100,0,100):100;
  var nd=nextMatchDate();
  var brief=briefItems();
  var html='';
  html+='<section class="sec"><div class="ticket">';
  html+='<div class="ticket-top"><div class="kicker">'+esc(seasonPhase())+' · '+esc(REP_TITLE[lv-1])+'</div>'+
    '<div class="ticket-day"><span class="d1">'+md.replace('-','.')+'</span><span class="d2">'+G.date.slice(0,4)+' · '+dowK(G.date)+'요일</span>'+
    '<span class="sp"></span><span class="wt">'+weekLabel()+'</span></div></div>';
  html+='<div class="ticket-body">';
  html+='<div class="perf"><span class="perf-lbl">입지 Lv.'+lv+'</span><div class="bar"><i style="width:'+pct+'%"></i></div>'+
    '<span class="perf-lbl">'+(lv<5?('다음 '+Math.max(0,Math.round(nextLv-pts))+'pt'):'최고')+'</span></div>';
  html+='<div class="tiles">'+
    '<div class="tile"><div class="l">소속 선수</div><div class="v">'+G.players.length+'<small>명</small></div></div>'+
    '<div class="tile"><div class="l">월 수수료</div><div class="v">'+wonS(monthlyFee())+'<small>원</small></div></div>'+
    '<div class="tile'+(unreadCount()?' warn':'')+'"><div class="l">미확인 메일</div><div class="v">'+unreadCount()+'<small>건</small></div></div>'+
  '</div>';
  html+='<div class="adv">'+
    '<button class="btn btn-o" data-act="adv" data-id="1">+1일</button>'+
    '<button class="btn btn-p" data-act="adv" data-id="match">다음 ▶</button>'+
    '<button class="btn btn-o" data-act="adv" data-id="7">+7일</button>'+
  '</div>';
  var kwi=windowStatFor(true), owi=windowStatFor(false);
  html+='<div class="hint" style="margin-top:9px;display:flex;justify-content:space-between;gap:8px"><span>🇰🇷 국내 이적시장</span><span>'+esc(kwi.open?(kwi.label+' · '+dDot(kwi.close)+' 마감'):('마감 · 다음 '+dDot(kwi.next)))+'</span></div>';
  html+='<div class="hint" style="display:flex;justify-content:space-between;gap:8px"><span>🌏 해외 이적시장</span><span>'+esc(owi.open?(owi.label+' · '+dDot(owi.close)+' 마감'):('마감 · 다음 '+dDot(owi.next)))+'</span></div>';
  html+='</div></div></section>';

  if(!G.players.length){
    html+='<section class="sec"><div class="card" style="border-color:var(--gold);box-shadow:0 0 0 1px var(--gold-soft),var(--shadow)">'+
      '<div class="kicker" style="color:var(--gold);font-size:10px;font-weight:800;letter-spacing:.12em">첫 영업</div>'+
      '<h2 style="font-family:\'Black Han Sans\',sans-serif;font-size:17px;margin:4px 0 6px">아직 소속 선수가 없습니다</h2>'+
      '<div class="hint">스카우트 탭에서 한국 고교·대학·4부 유망주와 국내 FA 선수를 접촉해 첫 전속 계약을 만들어 보세요. 해외 무대는 출장이나 지부 설립으로 열립니다.</div>'+
      '<div class="btnrow" style="margin-top:10px"><button class="btn btn-p" data-act="tab" data-id="scout">스카우트 탭 열기</button></div>'+
      '</div></section>';
  }

  html+='<section class="sec"><div class="sec-hd"><h2>오늘의 브리핑</h2><span class="more">'+dDot(G.date)+'</span></div>'+
    '<div class="card"><ul class="brief">';
  for(var i=0;i<brief.length;i++) html+='<li><span class="ic">'+brief[i].ic+'</span><span class="tx">'+brief[i].tx+'</span></li>';
  html+='</ul></div></section>';

  html+='<section class="sec"><div class="sec-hd"><h2>최근 기사</h2><span class="more" data-act="tab" data-id="news">전체 보기 →</span></div>';
  if(!G.news.length) html+='<div class="empty">아직 발행된 기사가 없습니다.</div>';
  for(var n=0;n<Math.min(2,G.news.length);n++) html+=artCard(G.news[n]);
  html+='</section>';

  html+='<section class="sec"><div class="sec-hd"><h2>사무소 기록</h2></div><div class="card"><ul class="brief">';
  if(!G.feed.length) html+='<li><span class="ic">·</span><span class="tx">기록이 없습니다.</span></li>';
  for(var f=0;f<Math.min(6,G.feed.length);f++) html+='<li><span class="ic">'+G.feed[f].ic+'</span><span class="tx">'+esc(G.feed[f].text)+'<span style="color:var(--muted);font-size:11px"> · '+dDot(G.feed[f].d)+'</span></span></li>';
  html+='</ul></div></section>';
  return html;
}

/* ---------------- roster ---------------- */
function rosterGroups(){
  var g={}, order=[], i, p, key;
  for(i=0;i<G.players.length;i++){
    p=G.players[i];
    key=p.clubId||'FA';
    if(!g[key]){ g[key]={key:key,clubId:p.clubId,players:[]}; order.push(key); }
    g[key].players.push(p);
  }
  order.sort(function(a,b){
    var A=g[a],B=g[b];
    if(!A.clubId) return 1;
    if(!B.clubId) return -1;
    var ta=CLUBS[A.clubId].tier, tb=CLUBS[B.clubId].tier;
    if(ta!==tb) return ta-tb;
    return CLUBS[A.clubId].name.localeCompare(CLUBS[B.clubId].name);
  });
  return order.map(function(k){return g[k];});
}
function groupTitle(gr){
  if(!gr.clubId) return 'FA (자유계약)';
  return leagueLabel(gr.clubId)+' '+CLUBS[gr.clubId].name;
}
function clubTenureInfo(p){
  if(!p||!p.clubId) return null;
  var hs=p.history||[], fy=G.season, i;
  for(i=hs.length-1;i>=0;i--){
    if(hs[i]&&(hs[i].ty===null||hs[i].ty===undefined)&&hs[i].fy){ fy=+hs[i].fy; break; }
  }
  return {fy:fy, yrs:Math.max(1,G.season-fy+1)};
}
function clubRemGamesLine(cid){
  var c=cid?CLUBS[cid]:null; if(!c||isSchoolClub(c)) return '';
  var parts=[], st=G.leagues&&G.leagues[c.league];
  if(st){
    var lgRem=Math.max(0,leagueRounds(c.league)-st.round);
    parts.push(lgRem>0?('리그 '+lgRem+'경기'):'리그 종료');
  }
  var cupRem=0, k;
  if(G.cup){
    for(k in G.cup){
      if(!has(G.cup,k)) continue;
      var cup=G.cup[k];
      if(cup&&!cup.winner&&cup.alive&&cup.alive.indexOf(cid)>=0){
        cupRem+=Math.max(0,(cup.dates?cup.dates.length:0)-cup.r);
      }
    }
  }
  parts.push(cupRem>0?('컵 '+cupRem+'경기'):'컵 0');
  var contRem=0, i;
  if(G.cont&&typeof CONTINENTALS!=='undefined'){
    for(i=0;i<CONTINENTALS.length;i++){
      var def=CONTINENTALS[i], br=G.cont[def.id];
      if(!br||br.winner) continue;
      var inComp=(br.alive&&br.alive.indexOf(cid)>=0);
      if(br.format==='lp'&&(br.round||0)<br.lpRounds&&br.teams&&br.teams.indexOf(cid)>=0) inComp=true;
      if(!inComp) continue;
      var cds=br.dates||def.dates||[];
      contRem+=Math.max(0,cds.length-br.r);
    }
  }
  parts.push(contRem>0?('대항전 '+contRem+'경기'):'대항전 0');
  return '남은 경기: '+parts.join(' · ');
}
function playerRow(p){
  var av=p.pos==='GK'?'ava gk':(posGroup(p.pos)==='FW'?'ava fw':'ava');
  var ini=esc(p.name.slice(0,1));
  if(/^[A-Za-z]/.test(p.name)) ini=esc(p.name.slice(0,2).toUpperCase());
  var loan=p.loanFrom?' / 원소속: '+esc(CLUBS[p.loanFrom].name):'';
  var ten=clubTenureInfo(p), cObj=p.clubId?CLUBS[p.clubId]:null;
  var clubTerm='';
  if(ten&&cObj){
    var cEnd=contractEndOf(p);
    var remD=cEnd?diffDays(G.date,cEnd):null;
    var remTxt=(remD!==null)?(' · '+(isSchoolClub(cObj)?'졸업 ':'구단 계약 ')+'~'+cEnd.replace(/-/g,'.')+' ('+(remD<=0?'만료':(remD>=365?Math.floor(remD/365)+'년'+(Math.floor((remD%365)/30)>0?' '+Math.floor((remD%365)/30)+'개월':''):Math.max(1,Math.round(remD/30))+'개월'))+')'):'';
    clubTerm='구단 '+ten.yrs+'년차'+remTxt;
  }
  var relRk=p.clubId?clubLeagueRank(p.clubId):null;
  var relBadge=(relRk&&relRk.inRel)?' <span style="background:#7f1d1d;color:#fecaca;padding:1px 5px;border-radius:4px;font-size:10px;font-weight:700">⚠️강등권 '+relRk.rank+'위</span>':'';
  var remLine=p.clubId?clubRemGamesLine(p.clubId):'';
  var ovrArr='';
  if(p.ovrChg&&p.ovrChg.at&&diffDays(p.ovrChg.at,G.date)<=90){
    ovrArr=p.ovrChg.dir>0
      ?'<span style="color:#10b981;font-size:10px;margin-left:2px">▲</span>'
      :'<span style="color:#ef4444;font-size:10px;margin-left:2px">▼</span>';
  }
  return '<button class="prow" data-act="popen" data-id="'+p.id+'">'+
    '<span class="'+av+'">'+ini+'</span>'+
    '<span class="prow-main" style="min-width:0">'+
      '<span class="prow-name">'+esc(p.name)+(p.loanFrom?' <span class="tag tag-gold" style="font-size:9.5px;padding:0 4px;vertical-align:1px">임대</span>':'')+' <span style="font-weight:600;color:var(--muted);font-size:11.5px">('+esc(pMeta(p))+')'+loan+'</span>'+relBadge+'</span>'+
      '<span class="prow-sub" style="white-space:normal;line-height:1.4">'+(p.clubId?esc(leagueLabel(p.clubId)):'자유계약 신분')+' · '+p.s.app+'경기 '+(p.pos==='GK'?((p.s.cs||0)+'무실점 '+(p.s.sv||0)+'선방'):(p.s.goal+'골 '+p.s.ast+'도움'))+
        (remLine?'<br>'+esc(remLine):'')+
        (clubTerm?'<br>'+esc(clubTerm):'')+(p.agUntil?'<br>에이전시 전속 ~'+dDot(p.agUntil):'')+'</span>'+
    '</span>'+
    '<span class="prow-r" style="flex-shrink:0">'+statusTag(p.status)+agencyTag(p)+'<span class="prow-stat" style="color:var(--field)">'+p.ovr+ovrArr+'<span>OVR</span></span><span class="prow-stat">'+(p.s.rn?avgRating(p):'–')+'<span>평점</span></span></span>'+
  '</button>';
}
function viewRoster(){
  var grs=rosterGroups(), html='', i, total=0, fee=0;
  for(i=0;i<G.players.length;i++){ total+=G.players[i].salary||0; fee+=G.players[i].clubId?G.players[i].salary*G.players[i].fee/12:0; }
  html+='<section class="sec"><div class="sec-hd"><h2>소속 선수 '+G.players.length+'명</h2><span class="more">월 수수료 '+won(fee)+'</span></div>';
  if(!grs.length){
    html+='<div class="empty">아직 소속 선수가 없습니다.<br>스카우트 탭에서 한국 유망주·FA 선수를 영입해 보세요!</div>'+
      '<div class="btnrow" style="margin:10px 0 4px"><button class="btn btn-p" data-act="tab" data-id="scout">스카우트 탭으로 이동</button></div>';
  }
  for(i=0;i<grs.length;i++){
    var gr=grs[i];
    html+='<div class="clubblock"><div class="clubhead"><div class="ch-l">'+
      '<div class="ch-name">'+esc(groupTitle(gr))+'</div>'+
      '<div class="ch-lg">'+esc(gr.clubId?(CLUBS[gr.clubId].conf||'')+' · '+LEAGUES[leagueOfClub(gr.clubId)].short:'자유계약')+'</div></div>'+
      '<div class="ch-r"><span class="tag">'+gr.players.length+'명</span></div></div>';
    for(var j=0;j<gr.players.length;j++) html+=playerRow(gr.players[j]);
    html+='</div>';
  }
  html+='</section>';
  if(G.retired&&G.retired.length){
    html+='<section class="sec"><div class="card"><div class="ch-name" style="font-size:13.5px;margin-bottom:6px">🎖️ 명예의 전당 (은퇴 선수 '+G.retired.length+'명)</div>';
    for(var ri0=0;ri0<G.retired.length;ri0++){
      var rt=G.retired[ri0];
      html+='<div style="padding:7px 0;border-top:1px solid var(--line);font-size:12px">'+
        '<div style="display:flex;justify-content:space-between"><b>'+esc(rt.name)+' <span class="tag">'+esc(dispPos(rt.pos))+'</span></b><span class="hint">'+rt.season+' 은퇴 · '+rt.age+'세</span></div>'+
        '<div class="hint" style="margin-top:2px">마지막 소속 '+esc(rt.lastClub)+' · 통산 '+rt.care.app+'경기 '+(rt.pos==='GK'?((rt.care.cs||0)+'무실점 '+(rt.care.sv||0)+'선방'):(rt.care.goal+'골 '+rt.care.ast+'도움'))+(rt.awards&&rt.awards.length?' · '+esc(rt.awards.slice(0,3).join(' ')):'')+'</div>'+
      '</div>';
    }
    html+='</div></section>';
  }
  html+='<section class="sec"><div class="card"><div class="hint">선수를 누르면 시즌 활약·계약 정보·건의/이적/재계약/해지 업무를 볼 수 있습니다. 진행 버튼을 누르기 전에는 시간이 멈춰 있으니 업무는 횟수 제한 없이 처리하세요.</div></div></section>';
  html+='<div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;padding:6px 0 4px">'+
    '<button class="btn btn-o btn-s" data-act="exportSave">💾 세이브 내보내기</button>'+
    '<label class="btn btn-o btn-s" style="cursor:pointer">📂 세이브 불러오기<input type="file" id="saveFileInp" accept=".json,application/json" style="display:none" /></label>'+
  '</div>';
  html+='<div style="text-align:center;padding:6px 0 10px"><button class="hint" data-act="resetConfirm" style="text-decoration:underline">게임 초기화</button></div>';
  return html;
}

/* ---------------- scouting ---------------- */
function scoutClubName(s){ return s.clubId?CLUBS[s.clubId].name:'FA (자유계약)'; }
function scoutPass(s){
  var f=UI.scout, g=posGroup(s.pos);
  if(s.region&&!netOpen(s.region)) return false;
  if(f.pos!=='all'&&g!==f.pos) return false;
  if(f.age==='u21'&&s.age>21) return false;
  if(f.age==='u25'&&(s.age<22||s.age>25)) return false;
  if(f.age==='u29'&&(s.age<26||s.age>29)) return false;
  if(f.age==='o30'&&s.age<30) return false;
  if(f.ovr!=='all'&&s.ovr<+f.ovr) return false;
  if(f.ctr==='fa'&&!s.fa) return false;
  if(f.ctr==='exp'&&!(s.until>0&&s.until<=G.season+1)) return false;
  return true;
}
function filterChips(kind,opts){
  var h='<div class="chips" style="margin:0 -13px 2px;padding-left:13px;padding-right:13px">', i;
  for(i=0;i<opts.length;i++){
    h+='<button class="chip'+(UI.scout[kind]===opts[i][0]?' on':'')+'" data-act="sfilter" data-id="'+kind+':'+opts[i][0]+'">'+opts[i][1]+'</button>';
  }
  return h+'</div>';
}
function viewScout(){
  var lv=G.agency.rep, i, s, html='', shown=0;
  var ladder='';
  for(i=0;i<5;i++) ladder+='<i class="'+(i<lv?'on':'')+'" style="flex:1;height:5px;border-radius:2px;border:1px solid var(--line2);background:'+(i<lv?'var(--gold)':'var(--paper2)')+'"></i>';
  var wi=windowInfo();
  html+='<section class="sec"><div class="card">'+
    '<div class="sec-hd"><h2>에이전시 입지</h2><span class="more">Lv.'+lv+' '+REP_TITLE[lv-1]+'</span></div>'+
    '<div style="display:flex;gap:3px">'+ladder+'</div>'+
    '<div class="kv"><span class="k">명성 포인트</span><span class="v mono">'+G.agency.pts+' pt</span></div>'+
    '<div class="kv"><span class="k">현재 해금</span><span class="v" style="max-width:62%;text-align:right">'+REP_UNLOCK[lv-1]+'</span></div>'+
    (lv<5?'<div class="kv"><span class="k">다음 단계</span><span class="v" style="max-width:62%;text-align:right">'+(REP_LV[lv]-G.agency.pts)+' pt · '+REP_UNLOCK[lv]+'</span></div>':'')+
    '<div class="kv"><span class="k">이적시장</span><span class="v">'+esc(wi.open?wi.label+' · 마감 D-'+Math.max(0,diffDays(G.date,wi.close)):'마감 — 다음 '+dDot(wi.next))+'</span></div>'+
    '<div class="hint" style="margin-top:8px">입지는 소속 선수의 활약·이적 성사·고액 계약·수수료 실적으로 오릅니다.</div>'+
  '</div></section>';
  html+='<section class="sec"><div class="sec-hd"><h2>스카우트 망 · 지부</h2><span class="more">월 고정 '+won(monthlyBranchCost())+'</span></div><div class="card">';
  var wage=monthlyBranchCost();
  html+='<div class="kv"><span class="k">월 고정 지출 (지부 직원)</span><span class="v"'+(wage>0&&G.agency.cash<wage*2?' style="color:var(--red)"':'')+'>'+(wage?won(wage):'없음')+'</span></div>';
  if(wage>0&&G.agency.cash<wage*2) html+='<div class="hint" style="color:var(--red);margin-bottom:4px">자금이 지부 월급의 2개월치보다 적습니다. 지부 철수나 수입 확보가 필요합니다.</div>';
  for(i=0;i<REGIONS.length;i++){
    var R=REGIONS[i], br=G.agency.branches&&G.agency.branches[R.id], tleft=tripLeft(R.id), ron=netOpen(R.id), stat='';
    if(R.id==='kr') stat='<span class="tag tag-green">본사</span>';
    else if(br) stat='<span class="tag tag-green">지부</span> <span class="hint">월 '+wonS(R.salary)+'원</span>';
    else if(tleft>=0) stat='<span class="tag tag-gold">출장 D-'+tleft+'</span> <span class="hint">~'+dDot(G.agency.trips[R.id])+'까지</span>';
    else stat='<span class="tag">🔒 미개방</span>';
    html+='<div class="netrow"><div class="net-f">'+R.flag+'</div><div class="net-main">'+
      '<div class="net-name">'+esc(R.name)+' '+stat+'</div>'+
      '<div class="net-desc">'+esc(R.desc)+'</div>'+
      (R.id!=='kr'&&!br?'<div class="net-desc">출장 '+won(R.trip)+' · 지부 '+won(R.cost)+'</div>':'')+
      '</div>';
    if(R.id!=='kr'){
      if(br) html+='<div class="net-r"><button class="btn btn-o btn-s" data-act="netclose" data-id="'+R.id+'">철수</button></div>';
      else html+='<div class="net-r"><button class="btn btn-o btn-s" data-act="nettrip" data-id="'+R.id+'">출장 '+wonS(R.trip)+'</button>'+
        '<button class="btn btn-g btn-s" data-act="netopen" data-id="'+R.id+'" style="margin-top:4px">지부 '+wonS(R.cost)+'</button></div>';
    }
    html+='</div>';
  }
  html+='<div class="hint" style="margin-top:8px">출장은 7일간 그 권역 선수를 열람·전속 계약할 수 있습니다. 지부를 세우면 영구 열람되지만 매달 1일 직원 월급이 자동으로 나갑니다.</div>';
  html+='</div></section>';
  html+='<section class="sec"><div class="sec-hd"><h2>스카우트 명단</h2><span class="more">'+G.scouts.length+'명</span></div>';
  html+=filterChips('pos',[['all','전체'],['GK','GK'],['DF','DF'],['MF','MF'],['FW','FW']]);
  html+=filterChips('age',[['all','나이 전체'],['u21','~21'],['u25','22~25'],['u29','26~29'],['o30','30+']]);
  html+=filterChips('ovr',[['all','능력치 전체'],['50','50+'],['60','60+'],['70','70+']]);
  html+=filterChips('ctr',[['all','계약 전체'],['exp','만료임박'],['fa','FA']]);
  if(!G.scouts.length) html+='<div class="empty">명단이 비었습니다. 출장을 보내거나 스카우트를 파견하세요.</div>';
  for(i=0;i<G.scouts.length;i++){
    s=G.scouts[i];
    if(!scoutPass(s)) continue;
    shown++;
    var ctr;
    if(s.fa) ctr='<span class="tag tag-gold">FA</span>';
    else if(!s.until||s.until<=0) ctr='<span class="tag">아마추어</span>';
    else if(s.until<=G.season+1) ctr='<span class="tag tag-red">만료임박 '+(s.until-G.season)+'년</span>';
    else ctr='<span class="tag">'+s.until+'년까지</span>';
    var lcS=histLastClub(s);
    var faPrev=(s.fa&&lcS)?' · 직전 '+esc(lcS.club)+(lcS.reason?' ('+esc(lcS.reason)+')':''):'';
    html+='<div class="scout-row"><div class="scout-main" data-act="scoutsign" data-id="'+s.id+'" style="cursor:pointer">'+
      '<div class="scout-name">'+esc(s.name)+' <span class="prow-pos">'+dispPos(s.pos)+'</span> '+
      (showNat({nat:s.nat,clubId:s.clubId})?'<span class="tag">'+esc(natName(s.nat))+'</span>':'')+'</div>'+
      '<div class="scout-sub">'+esc(scoutClubName(s))+(s.clubId?' · <span style="text-decoration:underline;color:var(--field)" data-act="club" data-id="'+s.clubId+'">'+esc(leagueLabel(s.clubId))+'</span>':'')+' · '+s.age+'세'+faPrev+'</div>'+
      '<div class="scout-sub">'+esc(s.note)+' · 관심도 '+s.interest+' '+ctr+'</div>'+
      '</div><div class="scout-r">'+
      '<div class="scout-ovr">'+s.ovr+'<small>/'+s.pot+'</small></div>'+
      '<button class="btn btn-p btn-s" style="margin-top:5px" data-act="scoutsign" data-id="'+s.id+'">전속 계약</button>'+
      '</div></div>';
  }
  if(!shown) html+='<div class="empty">조건에 맞는 선수가 없습니다. 필터를 바꿔 보세요.</div>';
  html+='<div class="btnrow" style="margin-top:9px"><button class="btn btn-o" data-act="srefresh">스카우트 파견 (500만 원)</button></div></section>';
  /* 구단 관계도 */
  var arr=[], k, ct;
  for(k in G.trust.clubs){ if(!has(G.trust.clubs,k)||!CLUBS[k]||isSchoolClub(k)) continue; arr.push([k,Math.round(G.trust.clubs[k])]); }
  arr.sort(function(a,b){return b[1]-a[1];});
  if(arr.length){
    html+='<section class="sec"><div class="sec-hd"><h2>구단 관계도 ('+arr.length+'곳)</h2><button class="more" style="background:none;border:0;color:var(--field);font-weight:700;cursor:pointer;padding:0" data-act="trustList">전체 보기 ›</button></div><div class="card">';
    for(i=0;i<Math.min(6,arr.length);i++){
      var cidT=arr[i][0], clT=CLUBS[cidT], lgT=leagueOfClub(cidT);
      ct=Math.round(arr[i][1]);
      html+='<div class="kv" style="cursor:pointer" data-act="club" data-id="'+cidT+'"><span class="k">'+esc(clT.name)+' <small style="color:var(--muted)">'+esc(LEAGUES[lgT]?LEAGUES[lgT].short:'')+'</small></span><span class="v"><span class="tag '+(ct>=70?'tag-green':(ct<40?'tag-red':''))+'" style="margin-right:6px">'+ct+'</span>›</span></div>';
    }
    if(arr.length>6) html+='<button class="btn btn-o" style="width:100%;margin-top:6px" data-act="trustList">관계도 구단 전체 보기 ('+arr.length+'곳)</button>';
    html+='<div class="hint" style="margin-top:6px">구단을 누르면 방문 미팅으로 관계도를 올리거나 보강 포지션을 볼 수 있어요.</div></div></section>';
  }
  return html;
}

/* ---------------- league ---------------- */
function myPlayerLeagues(){
  var seen={}, list=[], i, p, c, lg;
  for(i=0;i<G.players.length;i++){
    p=G.players[i];
    if(!p.clubId||!CLUBS[p.clubId]) continue;
    lg=leagueOfClub(p.clubId)||CLUBS[p.clubId].league;
    if(!lg||!LEAGUES[lg]) continue;
    if(!seen[lg]){ seen[lg]=[]; list.push(lg); }
    seen[lg].push(p.name);
  }
  return { list:list, map:seen };
}
function viewLeague(){
  var myInfo=myPlayerLeagues(), myLgs=myInfo.list;
  if(UI.confed==='MINE'&&myLgs.length&&myLgs.indexOf(UI.league)<0) UI.league=myLgs[0];
  var lg=UI.league, st=G.leagues[lg], ids=standings(lg), html='', i, ci;
  var rounds=leagueRounds(lg);
  html+='<div class="chips" data-chip="conf">';
  html+='<button class="chip'+(UI.confed==='MINE'?' on':'')+'" data-act="conf" data-id="MINE">⭐ 내 선수 리그 ('+myLgs.length+')</button>';
  for(ci=0;ci<CONF_ORDER.length;ci++){
    html+='<button class="chip'+(UI.confed===CONF_ORDER[ci]?' on':'')+'" data-act="conf" data-id="'+CONF_ORDER[ci]+'">'+CONF_LABEL[CONF_ORDER[ci]]+'</button>';
  }
  html+='</div>';
  if(UI.confed==='MINE'){
    if(!myLgs.length){
      html+='<section class="sec"><div class="card"><div class="ch-name" style="font-size:13px">소속 구단이 있는 선수가 없습니다</div><div class="hint" style="margin-top:4px">선수가 구단에 입단하면 해당 리그 순위표를 여기서 바로 모아 볼 수 있어요.</div></div></section>';
      return html;
    }
    html+='<div class="chips" data-chip="lg">';
    for(i=0;i<myLgs.length;i++){
      var mk=myLgs[i], pNames=myInfo.map[mk]||[];
      html+='<button class="chip'+(mk===lg?' on':'')+'" data-act="lsel" data-id="'+mk+'">'+esc(LEAGUES[mk].short)+' ('+esc(pNames.length>1?(pNames[0]+' 외 '+(pNames.length-1)):pNames[0])+')</button>';
    }
    html+='</div>';
  } else {
    html+='<div class="chips" data-chip="lg">';
    for(i=0;i<LEAGUE_ORDER.length;i++){
      var k=LEAGUE_ORDER[i];
      if(LEAGUES[k].conf!==UI.confed) continue;
      html+='<button class="chip'+(k===lg?' on':'')+'" data-act="lsel" data-id="'+k+'">'+LEAGUES[k].short+'</button>';
    }
    html+='</div>';
  }
  var lgIsAut=isAutumnLeague(lg);
  var prevYrs=[];
  if(G.prevTables){
    var ptks=Object.keys(G.prevTables), pti, ptm;
    for(pti=0;pti<ptks.length;pti++){
      var ptk=ptks[pti];
      if(lgIsAut){
        ptm=ptk.match(/^aut_(\d{4})$/);
        if(ptm&&G.prevTables[ptk]&&G.prevTables[ptk][lg]&&prevYrs.indexOf(+ptm[1])<0) prevYrs.push(+ptm[1]);
        else if(/^\d{4}$/.test(ptk)&&G.prevTables[ptk]&&G.prevTables[ptk][lg]&&prevYrs.indexOf(+ptk)<0) prevYrs.push(+ptk);
      } else if(/^\d{4}$/.test(ptk)&&G.prevTables[ptk]&&G.prevTables[ptk][lg]){
        prevYrs.push(+ptk);
      }
    }
    prevYrs.sort(function(a,b){return b-a;});
  }
  if(!prevYrs.length&&G.finalTables&&G.finalTables[lg]&&G.finalTables[lg].length) prevYrs=[lgIsAut?(+G.date.slice(0,4)-(+G.date.slice(5,7)>=7?0:1)):(G.season-1)];
  var viewYr=UI.lgSeason&&prevYrs.indexOf(UI.lgSeason)>=0?UI.lgSeason:null;
  var prevEntry=null;
  if(viewYr&&G.prevTables){
    prevEntry=(lgIsAut&&G.prevTables['aut_'+viewYr]&&G.prevTables['aut_'+viewYr][lg])?G.prevTables['aut_'+viewYr][lg]:(G.prevTables[viewYr]?G.prevTables[viewYr][lg]:null);
  }
  var showIds=viewYr?(prevEntry?prevEntry.ids:(G.finalTables&&G.finalTables[lg]?G.finalTables[lg]:[])):ids;
  var showTbl=viewYr?(prevEntry?prevEntry.tbl:null):st.table;
  function seaLabel(yr){ return lgIsAut?(yr+'-'+String(yr+1).slice(-2)):String(yr); }
  html+='<section class="sec"><div class="card" style="margin-bottom:9px;padding:9px 11px;display:flex;justify-content:space-between;align-items:center">'+
    '<div><div class="ch-name" style="font-size:13px">'+esc(LEAGUES[lg].name)+'</div>'+
    '<div class="ch-lg">'+showIds.length+'개 구단 · '+(viewYr?(seaLabel(viewYr)+' 시즌 최종 순위'):(st.round>=rounds?'시즌 종료':'R'+(st.round+1)+' / '+rounds+'R'))+'</div></div>'+
    '<span class="tag '+(viewYr||st.round>=rounds?'tag-gold':'tag-green')+'">'+(viewYr?(seaLabel(viewYr)+' FINAL'):(st.round>=rounds?'FINAL':'IN PLAY'))+'</span></div>';
  if(prevYrs.length){
    html+='<div class="chips" style="margin-bottom:8px">';
    html+='<button class="chip'+(!viewYr?' on':'')+'" data-act="lgsea" data-id="cur">'+(lgIsAut?(+G.date.slice(0,4)-(+G.date.slice(5,7)<7?1:0))+'-'+String((+G.date.slice(0,4)-(+G.date.slice(5,7)<7?1:0))+1).slice(-2):G.season)+' (현재)</button>';
    for(var pyi=0;pyi<prevYrs.length;pyi++){
      html+='<button class="chip'+(viewYr===prevYrs[pyi]?' on':'')+'" data-act="lgsea" data-id="'+prevYrs[pyi]+'">'+seaLabel(prevYrs[pyi])+' 시즌</button>';
    }
    html+='</div>';
  }
  var poUpIdx={}, poDnIdx={};
  if(typeof PO_DEFS!=='undefined'){
    for(var pdi=0;pdi<PO_DEFS.length;pdi++){
      var pdef=PO_DEFS[pdi];
      if((pdef.lower===lg||(pdef.lowers&&pdef.lowers.indexOf(lg)>=0))&&pdef.lIdx){ for(var pk1=0;pk1<pdef.lIdx.length;pk1++) poUpIdx[pdef.lIdx[pk1]]=1; }
      if(pdef.upper===lg&&pdef.uIdx){ for(var pk2=0;pk2<pdef.uIdx.length;pk2++){ var ui0=pdef.uIdx[pk2]<0?showIds.length+pdef.uIdx[pk2]:pdef.uIdx[pk2]; poDnIdx[ui0]=1; } }
    }
  }
  var contSlots=[], ci, csi, acc, rankOff=0;
  if(typeof CONTINENTALS!=='undefined'){
    /* 대회별 정원(capN)만큼만 배분하고, 같은 리그 순위는 대회 순서대로 이어 붙인다.
       예) 잉글랜드 1부: 1~4위 챔피언스 · 5~7위 오픈컵 · 8~9위 컨퍼런스 */
    for(ci=0;ci<CONTINENTALS.length;ci++){
      var cdef=CONTINENTALS[ci], capN=contSize(cdef); acc=0;
      if(cdef.every) continue;    /* 클럽 월드컵은 리그 순위로 진출하는 대회가 아니다 */
      var takeN=0;
      for(csi=0;csi<cdef.slots.length;csi++){
        var sLg=cdef.slots[csi][0], sN=cdef.slots[csi][1];
        if(!sN||(typeof G.members!=='undefined'&&!G.members[sLg])) continue;
        var fitN=Math.min(sN,capN-acc);
        if(fitN<=0) continue;
        acc+=fitN;
        if(sLg===lg) takeN+=fitN;
      }
      if(takeN>0){
        var allowCup=(cdef.id==='uel'||cdef.id==='uecl'||cdef.id==='acl2'||cdef.id==='acgl'||cdef.id==='concacaf'||cdef.id==='caf'||cdef.id==='lib');
        var cupNote='';
        if(allowCup&&typeof NATIONAL_CUPS!=='undefined'){
          for(var nci=0;nci<NATIONAL_CUPS.length;nci++){
            var nc=NATIONAL_CUPS[nci];
            if(/_(lc|tr|ch|q)$/.test(nc.id)) continue;
            if(nc.leagues&&nc.leagues[0]===lg){ cupNote=nc.name+' 우승 포함·중복 시 차순위'; break; }
          }
        }
        contSlots.push({id:cdef.id,name:cdef.name,short:cdef.short,from:rankOff,to:rankOff+takeN-1,cupNote:cupNote});
        rankOff+=takeN;
      }
    }
  }
  function contBandIdx(rankIdx){
    var k;
    for(k=0;k<contSlots.length;k++) if(rankIdx>=contSlots[k].from&&rankIdx<=contSlots[k].to) return k;
    return -1;
  }
  function contRankClass(rankIdx){
    var k=contBandIdx(rankIdx);
    if(k<0) return '';
    return ' cont'+Math.min(5,k+1);
  }
  function contRankLabel(rankIdx){
    var k=contBandIdx(rankIdx);
    return k<0?'':contSlots[k].short;
  }
  if(showTbl){
    html+='<div class="tblwrap"><table class="tbl"><thead><tr><th>#</th><th style="text-align:left;padding-left:8px">팀</th><th>경</th><th>승</th><th>무</th><th>패</th><th>득</th><th>실</th><th>승점</th></tr></thead><tbody>';
    for(i=0;i<showIds.length;i++){
      var r=showTbl[showIds[i]]||[0,0,0,0,0,0];
      var mine=playersAt(showIds[i]).length>0;
      var zone='';
      if(LEAGUES[lg].up&&i<LEAGUES[lg].up) zone=' up';
      else if(poUpIdx[i]) zone=' po-up';
      if(LEAGUES[lg].down&&i>=showIds.length-LEAGUES[lg].down) zone=' dn';
      else if(poDnIdx[i]) zone=' po-dn';
      if(!zone) zone=contRankClass(i);
      html+='<tr class="'+(mine?'me':'')+zone+'" data-act="club" data-id="'+showIds[i]+'"><td>'+(i+1)+'</td>'+
        '<td class="tm">'+(mine?'<span class="dot"></span>':'')+esc(CLUBS[showIds[i]]?CLUBS[showIds[i]].name:showIds[i])+'</td>'+
        '<td>'+r[0]+'</td><td>'+r[1]+'</td><td>'+r[2]+'</td><td>'+r[3]+'</td><td>'+r[4]+'</td><td>'+r[5]+'</td>'+
        '<td><b>'+pts(r)+'</b></td></tr>';
    }
    html+='</tbody></table></div>';
  } else {
    html+='<div class="tblwrap"><table class="tbl"><thead><tr><th>#</th><th style="text-align:left;padding-left:8px">팀</th><th>비고</th></tr></thead><tbody>';
    for(i=0;i<showIds.length;i++){
      var mine2=playersAt(showIds[i]).length>0;
      var zone2='';
      if(LEAGUES[lg].up&&i<LEAGUES[lg].up) zone2=' up';
      else if(poUpIdx[i]) zone2=' po-up';
      if(LEAGUES[lg].down&&i>=showIds.length-LEAGUES[lg].down) zone2=' dn';
      else if(poDnIdx[i]) zone2=' po-dn';
      if(!zone2) zone2=contRankClass(i);
      var note2=i===0?'🏆 우승':(LEAGUES[lg].up&&i<LEAGUES[lg].up?'승격권':(poUpIdx[i]?'승격 PO':(LEAGUES[lg].down&&i>=showIds.length-LEAGUES[lg].down?'강등권':(poDnIdx[i]?'승강 PO':(contRankLabel(i)||'—')))));
      html+='<tr class="'+(mine2?'me':'')+zone2+'" data-act="club" data-id="'+showIds[i]+'"><td>'+(i+1)+'</td>'+
        '<td class="tm">'+(mine2?'<span class="dot"></span>':'')+esc(CLUBS[showIds[i]]?CLUBS[showIds[i]].name:showIds[i])+'</td>'+
        '<td>'+note2+'</td></tr>';
    }
    html+='</tbody></table></div>';
  }
  var legParts=[];
  if(contSlots.length){
    var cNames=['초록','하늘','보라','주황','분홍'];
    for(var lci=0;lci<contSlots.length;lci++){
      var cs=contSlots[lci];
      var rTxt=(cs.from===cs.to)?((cs.from+1)+'위'):((cs.from+1)+'~'+(cs.to+1)+'위');
      legParts.push((cNames[lci]||'표시')+' = '+esc(cs.name)+' ('+rTxt+(cs.cupNote?' · '+esc(cs.cupNote):'')+')');
    }
  }
  if(LEAGUES[lg].up) legParts.push('초록 = 직행 승격 (1~'+LEAGUES[lg].up+'위)');
  if(Object.keys(poUpIdx).length) legParts.push('하늘 = 승격 PO');
  if(Object.keys(poDnIdx).length) legParts.push('주황 = 승강 PO');
  if(LEAGUES[lg].down) legParts.push('빨강 = 직행 강등 (하위 '+LEAGUES[lg].down+'팀)');
  legParts.push('노란 점 = 우리 선수 소속');
  html+='<div class="hint" style="margin-top:7px">'+legParts.join(' · ')+'</div>';
  var poSrc=null;
  if(viewYr){
    var pPoKey=lgIsAut?('aut_'+viewYr):String(viewYr);
    if(G.prevPlayoffs&&G.prevPlayoffs[pPoKey]) poSrc=G.prevPlayoffs[pPoKey];
    else if(lgIsAut&&G.prevPlayoffs&&G.prevPlayoffs[String(viewYr)]) poSrc=G.prevPlayoffs[String(viewYr)];
    else if(viewYr===G.season-1&&G.playoffs&&st.round<rounds) poSrc=G.playoffs;
  } else if(G.playoffs&&st.round>=rounds){
    poSrc=G.playoffs;
  }
  var relPos=[], seenPo={}, pk3;
  if(poSrc){
    for(pk3 in poSrc){
      if(!has(poSrc,pk3)) continue;
      var poObj=poSrc[pk3];
      if(poObj.upper===lg||poObj.lower===lg||(poObj.lowers&&poObj.lowers.indexOf(lg)>=0)){
        relPos.push(poObj);
        seenPo[poObj.id||pk3]=1;
      }
    }
  }
  /* 패치 이전 세이브 등 prevPlayoffs에 PO 기록이 빠진 과거 시즌은 순위표+다음 시즌 소속 구단으로 승격·강등·잔류 역추적 */
  if(viewYr&&typeof PO_DEFS!=='undefined'&&G.prevTables){
    var ptCur=(lgIsAut&&G.prevTables['aut_'+viewYr]&&G.prevTables['aut_'+viewYr][lg])?G.prevTables['aut_'+viewYr]:((G.prevTables[viewYr]&&G.prevTables[viewYr][lg])?G.prevTables[viewYr]:null);
    var nxtYr=viewYr+1;
    function nextLgIds(lid){
      if(lgIsAut&&G.prevTables['aut_'+nxtYr]&&G.prevTables['aut_'+nxtYr][lid]&&G.prevTables['aut_'+nxtYr][lid].ids) return G.prevTables['aut_'+nxtYr][lid].ids;
      if(G.prevTables[nxtYr]&&G.prevTables[nxtYr][lid]&&G.prevTables[nxtYr][lid].ids) return G.prevTables[nxtYr][lid].ids;
      return G.members&&G.members[lid]?G.members[lid]:[];
    }
    if(ptCur){
      for(var pdi2=0;pdi2<PO_DEFS.length;pdi2++){
        var pd2=PO_DEFS[pdi2];
        if(seenPo[pd2.id]) continue;
        if(!(pd2.upper===lg||pd2.lower===lg||(pd2.lowers&&pd2.lowers.indexOf(lg)>=0))) continue;
        var uIds2=ptCur[pd2.upper]&&ptCur[pd2.upper].ids?ptCur[pd2.upper].ids:null;
        var lIds2=ptCur[pd2.lower]&&ptCur[pd2.lower].ids?ptCur[pd2.lower].ids:null;
        if(!uIds2||!lIds2) continue;
        var nxtUp=nextLgIds(pd2.upper), nxtLo=nextLgIds(pd2.lower);
        var eligL=lIds2.filter(function(cid){ return canPromoteTo(cid,pd2.upper); });
        var parts=[], rProm=[], rRel=[], rStay=[];
        if(pd2.lIdx){
          for(var li3=0;li3<pd2.lIdx.length;li3++){
            var lc3=eligL[pd2.lIdx[li3]];
            if(lc3&&CLUBS[lc3]){
              parts.push(lc3);
              if(nxtUp.indexOf(lc3)>=0) rProm.push(lc3);
            }
          }
        }
        if(pd2.uIdx){
          for(var ui3=0;ui3<pd2.uIdx.length;ui3++){
            var uPos=pd2.uIdx[ui3]<0?uIds2.length+pd2.uIdx[ui3]:pd2.uIdx[ui3];
            var uc3=uIds2[uPos];
            if(uc3&&CLUBS[uc3]){
              parts.push(uc3);
              if(nxtUp.indexOf(uc3)>=0) rStay.push(uc3);
              else if(nxtLo.indexOf(uc3)>=0||rProm.length) rRel.push(uc3);
            }
          }
        }
        if(parts.length){
          relPos.push({id:pd2.id,name:pd2.name,rounds:[],participants:parts,promoted:rProm,relegated:rRel,stayed:rStay,inferred:true});
        }
      }
    }
  }
  if(relPos.length){
    html+='<div class="cupbox" style="margin-top:8px"><h4><span>⚔️ 승강 플레이오프 결과</span><span class="tag tag-gold">'+relPos.length+'개</span></h4>';
    for(var rpi=0;rpi<relPos.length;rpi++){
      var rp=relPos[rpi];
      html+='<div style="margin-top:6px;padding-top:6px;border-top:1px solid var(--line)">'+
        '<div style="font-size:12px;font-weight:700;margin-bottom:3px">'+esc(rp.name)+'</div>';
      if(rp.inferred&&rp.participants&&rp.participants.length){
        html+='<div style="font-size:11px;color:var(--muted);line-height:1.5">참가: '+rp.participants.map(function(c){return esc(CLUBS[c].name);}).join(', ')+'</div>';
      }
      for(var rri=0;rri<(rp.rounds||[]).length;rri++){
        var rnd=rp.rounds[rri];
        for(var rti=0;rti<(rnd.ties||[]).length;rti++){
          var t=rnd.ties[rti];
          html+='<div style="font-size:11px;color:var(--muted);line-height:1.5">['+esc(rnd.label)+'] '+
            esc(CLUBS[t.h].name)+' <b>'+t.ga+':'+t.gb+'</b> '+esc(CLUBS[t.a].name)+
            ' → <b style="color:var(--text)">'+esc(CLUBS[t.winner].name)+'</b>'+(t.pk?' ('+esc(t.pk)+')':'')+'</div>';
        }
      }
      if(rp.promoted&&rp.promoted.length) html+='<div style="font-size:11px;color:#4ade80;margin-top:2px">▲ 승격: '+rp.promoted.map(function(c){return esc(CLUBS[c].name);}).join(', ')+'</div>';
      if(rp.relegated&&rp.relegated.length) html+='<div style="font-size:11px;color:#f87171">▼ 강등: '+rp.relegated.map(function(c){return esc(CLUBS[c].name);}).join(', ')+'</div>';
      if(rp.stayed&&rp.stayed.length) html+='<div style="font-size:11px;color:var(--muted)">● 잔류: '+rp.stayed.map(function(c){return esc(CLUBS[c].name);}).join(', ')+'</div>';
      html+='</div>';
    }
    html+='</div>';
  }
  html+='</section>';

  /* cups */
  function cupStageLabel(cup){
    if(cup.winner) return '우승 '+CLUBS[cup.winner].name;
    if(cup.pendingQual&&(!cup.alive||!cup.alive.length)) return '예선 진행 중';
    var n=cup.alive.length;
    return n===2?'결승':(n<=4?'4강':(n<=8?'8강':(n<=16?'16강':'32강')));
  }
  function cupPrizeText(cupId){
    if(/_q$|_q_/.test(cupId)) return '우승 시 일본 FA컵 본선 진출';
    if(/_(lc|tr|ch)$/.test(cupId)) return '';
    var nc=null, ci2, csi2;
    for(ci2=0;ci2<NATIONAL_CUPS.length;ci2++){ if(NATIONAL_CUPS[ci2].id===cupId){ nc=NATIONAL_CUPS[ci2]; break; } }
    if(!nc||!nc.leagues||!nc.leagues.length||typeof CONTINENTALS==='undefined') return '';
    var topLg=nc.leagues[0];
    for(ci2=0;ci2<CONTINENTALS.length;ci2++){
      var cdef=CONTINENTALS[ci2];
      if(!cdef.allowCup && ['uel','uecl','acl2','acgl','concacaf','caf','lib'].indexOf(cdef.id)<0) continue;
      for(csi2=0;csi2<(cdef.slots||[]).length;csi2++){
        if(cdef.slots[csi2][0]===topLg && cdef.slots[csi2][1]>0) return '우승 시 '+cdef.name+' 진출';
      }
    }
    return '';
  }
  function cupBoxHtml(cup){
    var prize=cupPrizeText(cup.id);
    var out='<div class="cupbox"><h4><span>'+esc(cup.name)+'</span><span class="tag'+(cup.winner?' tag-gold':'')+'">'+esc(cupStageLabel(cup))+'</span></h4>'+
      (prize?'<div style="font-size:10.5px;color:var(--muted);margin:-2px 0 6px">🏆 '+esc(prize)+'</div>':'');
    var myLines=[], pi, mp;
    for(pi=0;pi<G.players.length;pi++){
      mp=G.players[pi];
      if(!mp.clubId||!CLUBS[mp.clubId]) continue;
      if(cup.winner===mp.clubId){
        myLines.push('<span class="tag tag-gold">🏆 '+esc(mp.name)+' ('+esc(CLUBS[mp.clubId].name)+') 우승</span>');
      } else if(cup.alive&&cup.alive.indexOf(mp.clubId)>=0){
        myLines.push('<span class="tag tag-green">⚽ '+esc(mp.name)+' ('+esc(CLUBS[mp.clubId].name)+') · '+esc(cupStageLabel(cup))+' 생존</span>');
      } else if(cup.results&&cup.results.length){
        var lastM=null;
        for(var ri=cup.results.length-1;ri>=0;ri--){
          var rm=cup.results[ri];
          if(rm.a===mp.clubId||rm.b===mp.clubId){ lastM=rm; break; }
        }
        if(lastM&&CLUBS[lastM.a]&&CLUBS[lastM.b]){
          myLines.push('<span class="tag tag-red">❌ '+esc(mp.name)+' ('+esc(CLUBS[mp.clubId].name)+') · 탈락 ('+esc(CLUBS[lastM.a].name)+' '+lastM.gf+':'+lastM.ga+' '+esc(CLUBS[lastM.b].name)+')</span>');
        }
      }
    }
    if(myLines.length) out+='<div class="alive" style="margin-bottom:5px">'+myLines.join(' ')+'</div>';
    if(!cup.winner){
      if(cup.pendingQual&&(!cup.alive||!cup.alive.length)){
        out+='<div class="hint">지역·4부·대학 예선컵 우승팀 확정 후 본선 32강 대진이 편성됩니다.</div>';
      } else {
      var show=cup.alive.slice(0,8);
      out+='<div class="alive">'+cup.alive.length+'팀 남음 · '+show.map(function(c){
        var hasMine=playersAt(c).length>0;
        return '<span class="tag'+(hasMine?' tag-gold':'')+'">'+esc(CLUBS[c].name)+'</span>';
      }).join('')+(cup.alive.length>8?'<span class="tag">+'+(cup.alive.length-8)+'</span>':'')+'</div>';
      }
    } else out+='<div class="hint">'+esc(cup.name)+' 우승 — '+esc(CLUBS[cup.winner].name)+'</div>';
    if(cup.results&&cup.results.length){
      var rRows='';
      for(var mi=cup.results.length-1;mi>=Math.max(0,cup.results.length-16);mi--){
        var m=cup.results[mi];
        if(!CLUBS[m.a]||!CLUBS[m.b]) continue;
        var mMine=playersAt(m.a).length>0||playersAt(m.b).length>0;
        rRows+='<div style="font-size:11px;padding:3px 0;border-bottom:1px solid rgba(255,255,255,.06);'+(mMine?'color:var(--gold);font-weight:700':'color:var(--muted)')+'">'+
          esc(CLUBS[m.a].name)+' <b>'+m.gf+' : '+m.ga+'</b> '+esc(CLUBS[m.b].name)+'</div>';
      }
      if(rRows) out+='<details style="margin-top:6px"><summary style="font-size:11px;color:var(--muted);cursor:pointer">토너먼트 결과 보기 ('+cup.results.length+'경기)</summary><div style="margin-top:4px">'+rRows+'</div></details>';
    }
    return out+'</div>';
  }
  var curNat=lg.replace(/[0-9]+$/,'').replace(/(uni|hs|fl|mls|cpl|nasl|2n|2s|3a|3b|3c)$/,'');
  if(lg==='jpfl'||lg==='jpuni'||lg.indexOf('jp5')===0) curNat='jp';
  html+='<section class="sec"><div class="sec-hd"><h2>국내 컵 대회</h2><span class="more">'+NATIONAL_CUPS.length+'개 대회</span></div>';
  var curCups=[], otherCupsHtml='';
  for(i=0;i<NATIONAL_CUPS.length;i++){
    var nc=NATIONAL_CUPS[i], cup=G.cup[nc.id];
    if(!cup) continue;
    var isJpSub=/^jp_q_/.test(nc.id);
    var isCur=(nc.leagues&&nc.leagues.indexOf(lg)>=0)||nc.id===curNat||(!isJpSub&&nc.id.indexOf(curNat+'_')===0);
    if(isCur){ curCups.push(cup); html+=cupBoxHtml(cup); }
    else otherCupsHtml+=cupBoxHtml(cup);
  }
  if(otherCupsHtml) html+='<details style="margin-top:8px"><summary class="btn btn-sm btn-o" style="display:inline-block;cursor:pointer">다른 국가 컵 대회 보기 ('+(NATIONAL_CUPS.length-curCups.length)+'개)</summary><div style="margin-top:8px">'+otherCupsHtml+'</div></details>';
  html+='</section>';

  /* continental */
  html+='<section class="sec"><div class="sec-hd"><h2>대륙별 클럽대항전</h2><span class="more">리그 페이즈 · PO · 16강~결승</span></div>';
  var relCont=[], othCont=[];
  for(i=0;i<CONTINENTALS.length;i++){
    var cdf=CONTINENTALS[i];
    if(!G.cont[cdf.id]&&!cdf.every) continue;
    var hasSlot=false, sli;
    for(sli=0;sli<cdf.slots.length;sli++) if(cdf.slots[sli][0]===lg) hasSlot=true;
    if(hasSlot) relCont.push(cdf); else othCont.push(cdf);
  }
  if(!relCont.length&&othCont.length) relCont=othCont;
  for(i=0;i<relCont.length;i++) html+=contBoxHtml(relCont[i],G.cont[relCont[i].id],false);
  if(othCont.length){
    var othHtml='';
    for(i=0;i<othCont.length;i++) othHtml+=contBoxHtml(othCont[i],G.cont[othCont[i].id],true);
    html+='<details style="margin-top:8px"><summary class="btn btn-sm btn-o" style="display:inline-block;cursor:pointer">다른 대륙 대회 보기 ('+othCont.length+'개)</summary><div style="margin-top:8px">'+othHtml+'</div></details>';
  }
  html+='</section>';

  if(G.winter){
    html+='<section class="sec"><div class="sec-hd"><h2>박싱데이 윈터 시리즈</h2><span class="more">12/26 · 12/28 · 12/31</span></div>';
    var wks=['kr','jp'];
    for(i=0;i<2;i++){
      var w=G.winter[wks[i]];
      html+='<div class="cupbox"><h4><span>'+esc(w.name)+'</span><span class="tag'+(w.winner?' tag-gold':'')+'">'+
        (w.winner?'우승 '+esc(CLUBS[w.winner].name):['8강','4강','결승'][Math.min(2,w.r)])+'</span></h4>'+
        '<div class="alive">'+w.alive.map(function(c){return '<span class="tag">'+esc(CLUBS[c].name)+'</span>';}).join('')+'</div></div>';
    }
    html+='</section>';
  }
  return html;
}

/* ---------------- continental box ---------------- */
function contStageName(s){
  if(s==='PO') return 'PO';
  if(s==='R16') return '16강';
  if(s==='QF') return '8강';
  if(s==='SF') return '준결승';
  if(s==='F') return '결승';
  if(s==='DONE') return '종료';
  if(s==='LP'||!s) return '리그 페이즈';
  return '토너먼트';
}
function contBandsText(def){
  var size=contSize(def), d=contDirectN(def), k=(def.ko||[])[0];
  if(def.lp){
    var nm=(k==='QF')?'8강':'16강';
    if(k==='PO') return size+'팀 · 1~'+d+'위 16강 직행 · '+(d+1)+'~'+(d+16)+'위 플레이오프 · '+(d+17)+'~'+size+'위 탈락';
    return size+'팀 · 1~'+d+'위 '+nm+' 직행 · '+(d+1)+'~'+size+'위 탈락';
  }
  return size+'팀 토너먼트';
}
function contEveryHint(def){
  if(!def.every) return '';
  var nxt=G.season+1, g=0;
  while((((nxt%def.every)+def.every)%def.every)!==1&&g++<def.every) nxt++;
  return def.every+'년 주기 · 다음 대회 '+nxt+'년 · '+contSize(def)+'팀 세계 대항전';
}
function contStageFor(def,br){
  if(br.koStages&&br.koStages.length) return contStageName(br.phase);
  var n=(br.dates||def.dates||[]).length;
  var arr=(n===4)?['16강','8강','준결승','결승']:['8강','준결승','결승'];
  return arr[br.r]||'종료';
}
function contTagText(def,br){
  if(br.winner) return '우승 '+CLUBS[br.winner].name;
  if(br.format==='lp'&&(br.round||0)<br.lpRounds) return '리그 페이즈 '+(br.round||0)+'/'+br.lpRounds+'R';
  return contStageFor(def,br);
}
function contBoxHtml(def,br,compact){
  var h='', i, cid, mine, ranks, k, zone, rw, mineRank=-1;
  if(!br){
    h+='<div class="cupbox"><h4><span>'+esc(def.name)+'</span><span class="tag">휴식기</span></h4>'+
      '<div class="hint" style="margin-top:4px">'+esc(contEveryHint(def))+'</div></div>';
    return h;
  }
  var tagCls=br.winner?' tag-gold':(br.format==='lp'&&(br.round||0)<br.lpRounds?' tag-green':'');
  h+='<div class="cupbox"><h4><span>'+esc(def.name)+'</span><span class="tag'+tagCls+'">'+esc(contTagText(def,br))+'</span></h4>';
  if(def.every) h+='<div class="hint" style="margin-top:3px">'+esc(contEveryHint(def))+'</div>';
  if(compact){
    var cnt=(br.alive&&br.alive.length)?br.alive.length:(br.teams?br.teams.length:0);
    h+='<div class="hint" style="margin-top:4px">'+(br.winner?'우승 '+esc(CLUBS[br.winner].name)+' · ':(cnt+'팀 생존 · '))+esc(contBandsText(def))+'</div>';
    h+='</div>';
    return h;
  }
  if(br.format==='lp'&&(br.round||0)<br.lpRounds){
    ranks=contStandings(br);
    var d=contDirectN(def), po=!!(def.ko&&def.ko[0]==='PO'), rows='';
    for(k=0;k<ranks.length;k++){
      cid=ranks[k]; rw=br.tbl[cid]||[0,0,0,0,0,0];
      mine=playersAt(cid).length>0;
      if(mine) mineRank=k;
      zone=(k<d)?' lp-d':(po&&k<d+16?' lp-p':' lp-o');
      var cLgId=leagueOfClub(cid)||(CLUBS[cid]?CLUBS[cid].league:null);
      var cLgObj=cLgId&&LEAGUES[cLgId]?LEAGUES[cLgId]:null;
      var cNatTxt=cLgObj?cLgObj.name.replace(/\s*리그.*$/,''):'';
      rows+='<tr class="'+(mine?'me':'')+zone+'"><td>'+(k+1)+'</td>'+
        '<td class="tm">'+(mine?'<span class="dot"></span>':'')+esc(CLUBS[cid]?CLUBS[cid].name:cid)+(cNatTxt?' <span style="font-size:10px;color:var(--muted);font-weight:400">'+esc(cNatTxt)+'</span>':'')+'</td>'+
        '<td>'+rw[0]+'</td><td>'+rw[1]+'</td><td>'+rw[2]+'</td><td>'+rw[3]+'</td>'+
        '<td>'+((rw[4]-rw[5])>0?'+':'')+(rw[4]-rw[5])+'</td><td><b>'+(rw[1]*3+rw[2])+'</b></td></tr>';
    }
    h+='<div class="hint" style="margin-top:4px">'+esc(contBandsText(def))+(mineRank>=0?' · 우리 구단 현재 '+(mineRank+1)+'위':'')+'</div>';
    if(br.r<br.dates.length) h+='<div class="hint" style="margin-top:3px">다음 라운드 '+br.dates[br.r].replace(/-/g,'/')+'</div>';
    h+='<details style="margin-top:6px"><summary class="btn btn-sm btn-o" style="display:inline-block;cursor:pointer">리그 페이즈 순위표 ('+ranks.length+'팀) 펼치기</summary>'+
      '<div class="tblwrap" style="margin-top:6px"><table class="tbl"><thead><tr><th>#</th><th style="text-align:left;padding-left:8px">구단</th><th>경</th><th>승</th><th>무</th><th>패</th><th>득실</th><th>승점</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
      '<div class="hint" style="margin-top:5px">초록 = '+((def.ko||[])[0]==='QF'?'8강':'16강')+' 직행'+(po?' · 하늘 = 플레이오프':'')+' · 회색 = 탈락 · 노란 점 = 우리 선수 소속</div></details>';
    h+='</div>';
    return h;
  }
  if(br.winner){
    var fin=null, ri;
    for(ri=(br.results||[]).length-1;ri>=0;ri--){ if(br.results[ri].stage==='F'||!br.results[ri].stage){ fin=br.results[ri]; break; } }
    h+='<div class="alive"><span class="tag tag-gold">🏆 '+esc(CLUBS[br.winner].name)+'</span></div>';
    if(fin) h+='<div class="hint" style="margin-top:5px">결승 '+esc(CLUBS[fin.a].name)+' <b>'+fin.gf+':'+fin.ga+'</b> '+esc(CLUBS[fin.b].name)+'</div>';
    h+='</div>';
    return h;
  }
  /* 토너먼트 진행 단계 */
  var aliveHtml='';
  for(i=0;i<(br.alive||[]).length;i++){
    cid=br.alive[i]; mine=playersAt(cid).length>0;
    aliveHtml+='<span class="tag'+(mine?' tag-gold':'')+'">'+(mine?'⭐ ':'')+esc(CLUBS[cid]?CLUBS[cid].name:cid)+'</span>';
  }
  h+='<div class="alive">'+aliveHtml+'</div>';
  if(br.koStages&&br.koStages.length){
    var cur=br.phase, stLine=[];
    for(i=0;i<br.koStages.length;i++){
      var nm=contStageName(br.koStages[i]);
      var ci2=br.koStages.indexOf(cur);
      if(ci2<0) stLine.push(nm);
      else if(i<ci2) stLine.push(nm+' ✓');
      else if(i===ci2) stLine.push('<b>'+nm+' 진행</b>');
      else stLine.push(nm);
    }
    h+='<div class="hint" style="margin-top:5px">'+stLine.join(' · ')+'</div>';
  }
  if(br.r<br.dates.length) h+='<div class="hint" style="margin-top:3px">다음 '+esc(contStageFor(def,br))+' '+br.dates[br.r].replace(/-/g,'/')+'</div>';
  h+='<div class="hint" style="margin-top:4px">'+esc(contBandsText(def))+'</div>';
  h+='</div>';
  return h;
}

/* ---------------- mail ---------------- */
function viewMail(){
  var box=UI.mailBox, list=[], i, m, html='';
  for(i=0;i<G.mails.length;i++){
    m=G.mails[i];
    if(box==='inbox'&&m.dir!=='in') continue;
    if(box==='sent'&&m.dir!=='out') continue;
    list.push(m);
  }
  html+='<div class="chips">'+
    '<button class="chip'+(box==='inbox'?' on':'')+'" data-act="mbox" data-id="inbox">받은 편지함 '+(unreadCount()?'('+unreadCount()+')':'')+'</button>'+
    '<button class="chip'+(box==='sent'?' on':'')+'" data-act="mbox" data-id="sent">보낸 편지함</button>'+
  '</div>';
  html+='<div class="btnrow" style="margin-bottom:11px"><button class="btn btn-p" data-act="mcompose">✍️ 제안 메일 작성</button></div>';
  if(box==='inbox'&&inboxCount()>0){
    var cn=clearableMailCount(), ur=unreadCount();
    html+='<div class="btnrow" style="margin-bottom:11px">'+
      '<button class="btn btn-o" data-act="mreadall"'+(ur?'':' disabled')+'>✅ 모두 읽음'+(ur?' ('+ur+')':'')+'</button>'+
      '<button class="btn btn-o" data-act="mclear" data-id="read">🧹 읽은 메일 비우기'+(cn?' ('+cn+')':'')+'</button>'+
      '<button class="btn btn-d" data-act="mclear" data-id="all">전체 비우기</button></div>';
  }
  if(box==='sent'&&sentCount()>0){
    var scn=clearableSentCount();
    html+='<div class="btnrow" style="margin-bottom:11px">'+
      '<button class="btn btn-o" data-act="msclear" data-id="done">🧹 완료된 보낸 메일 비우기'+(scn?' ('+scn+')':'')+'</button>'+
      '<button class="btn btn-d" data-act="msclear" data-id="all">전체 비우기</button></div>';
  }
  if(!list.length) html+='<div class="empty">'+(box==='inbox'?'받은 메일이 없습니다.':'보낸 메일이 없습니다.')+'</div>';
  for(i=0;i<list.length;i++){
    m=list[i];
    var prev=(m.body&&m.body.length?m.body[0]:'');
    html+='<button class="mail'+(m.dir==='in'&&m.status==='unread'?' unread':'')+'" data-act="mopen" data-id="'+m.id+'">'+
      '<span class="mail-ic">'+m.ic+'</span><span class="mail-main">'+
      '<span class="mail-from">'+esc(m.from)+((m.role&&m.from.indexOf(m.role)<0)?' · '+esc(m.role):'')+' <span>'+dDot(m.date)+'</span></span>'+
      '<span class="mail-sub">'+esc(m.subject)+'</span>'+
      '<span class="mail-prev">'+esc(prev)+'</span></span></button>';
  }
  return html;
}

/* ---------------- news ---------------- */
function newsFilter(a){
  if(UI.newsFilter==='all') return true;
  if(UI.newsFilter==='move') return ['transfer','loan','debut','release','renew','sign','poach','need'].indexOf(a.type)>=0;
  if(UI.newsFilter==='match') return ['performance','hattrick','rumor','slump','award','request','roundup'].indexOf(a.type)>=0;
  if(UI.newsFilter==='column') return ['feature','season','acl','winter','captain'].indexOf(a.type)>=0;
  return true;
}
function artCard(a){
  var cls=a.cls||'broad';
  var html='<article class="art '+cls+'" data-act="nopen" data-id="'+a.id+'">';
  if(a.badge) html+='<span class="stamp">'+esc(a.badge)+'</span>';
  else if(cls==='tab') html+='<span class="stamp">속보</span>';
  html+='<div class="art-mast"><em>'+esc(a.media)+'</em><span>'+dDot(a.date)+'</span></div>';
  html+='<h3>'+esc(a.headline)+'</h3>';
  if(a.summary&&a.summary.length){
    html+='<ul class="sumlist">'+a.summary.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul>';
  } else {
    html+='<div class="deck">'+esc(a.deck)+'</div>';
  }
  html+='<div class="byline">'+esc(a.reporter)+(a.house==='official'?'':' 기자')+'</div>';
  html+='<div class="readmore">기사 보기 →</div></article>';
  return html;
}
function viewNews(){
  var i, html='', n=0;
  html+='<div class="chips">'+
    ['all','move','match','column'].map(function(k){
      var lab=k==='all'?'전체':k==='move'?'이적·계약':k==='match'?'경기·소문':'칼럼·결산';
      return '<button class="chip'+(UI.newsFilter===k?' on':'')+'" data-act="nfilter" data-id="'+k+'">'+lab+'</button>';
    }).join('')+'</div>';
  if(!G.news.length) html+='<div class="empty">아직 기사가 없습니다. 진행 버튼을 눌러 시즌을 움직여 보세요.</div>';
  for(i=0;i<G.news.length;i++){
    if(!newsFilter(G.news[i])) continue;
    html+=artCard(G.news[i]); n++;
    if(n>=40) break;
  }
  return html;
}

/* ---------------- sheets ---------------- */
function openSheet(o){ UI.sheet=o; renderSheet(); }
function closeSheet(){ UI.sheet=null; if($('layer')) $('layer').innerHTML=''; }
function sheetWrap(inner){
  return '<div class="scrim" data-act="scrim"><div class="sheet" data-stop="1">'+inner+'</div></div>';
}
function sheetBar(title){
  return '<div class="sheet-bar"><b>'+esc(title)+'</b><button class="xbtn" data-act="close">✕</button></div>';
}
function renderSheet(){
  var layer=$('layer'); if(!layer) return;
  if(!UI.sheet){ layer.innerHTML=''; return; }
  var t=UI.sheet.type, body='';
  if(t==='player') body=sheetPlayer(UI.sheet.id);
  else if(t==='mail') body=sheetMail(UI.sheet.id);
  else if(t==='compose') body=sheetCompose();
  else if(t==='deal') body=sheetDeal(UI.sheet.id);
  else if(t==='club') body=sheetClub(UI.sheet.id);
  else if(t==='article') body=sheetArticle(UI.sheet.id);
  else if(t==='sign') body=sheetSignScout(UI.sheet.id);
  else if(t==='agency') body=sheetAgency(UI.sheet.id);
  else if(t==='confirm') body=sheetConfirm();
  else if(t==='agency_setup') body=sheetAgencySetup();
  else if(t==='digest') body=sheetDigest();
  else if(t==='hlg') body=sheetHistLeague(UI.sheet);
  else if(t==='trustList') body=sheetTrustList();
  else if(t==='roster') body=sheetRoster();
  else if(t==='info') body=infoSheet();
  layer.innerHTML=body?sheetWrap(body):'';
  if(UI.sheet.type==='deal'&&body) updateDealPreview(UI.sheet.id);
}
function histReasonTag(r,cur){
  var cls='tag';
  if(/유스|졸업|콜업|드래프트/.test(r)) cls='tag tag-blue';
  else if(/임대/.test(r)) cls='tag tag-purple';
  else if(/해지|방출|만료/.test(r)) cls='tag tag-red';
  else if(cur) cls='tag tag-green';
  else if(/이적|입단|테스트/.test(r)) cls='tag tag-gold';
  return '<span class="'+cls+'">'+esc(r||'—')+'</span>';
}
/* FM식 커리어 기록표: 연도 | 구단(리그) | 출장(골/도움 또는 무실점/선방) | 사유 */
function histBlock(p,title){
  var hist=(p&&p.history)||[], i, h, st, rows='', ta=0, tg=0, ts=0, tcs=0, tsv=0, cur, taw=0, awHtml, isGK=(p&&p.pos==='GK');
  var head='<div class="kicker" style="margin:2px 0 6px">'+esc(title||'커리어 · 과거 소속팀 이력')+'</div>';
  if(!hist.length) return head+'<div class="hint">기록된 커리어 이력이 없습니다.</div>';
  for(i=0;i<hist.length;i++){
    h=hist[i]; if(!h) continue;
    st=histLive(h,p); ta+=st.apps; tg+=st.goals; ts+=st.asts; tcs+=st.cs; tsv+=st.sv;
    cur=(h.ty===null||h.ty===undefined);
    awHtml='';
    if(h.awards&&h.awards.length){
      var visAw=(st.apps>=5)?h.awards:h.awards.filter(function(aw){ return aw.indexOf('⬆️')===0||aw.indexOf('⬇️')===0; });
      if(visAw.length){
        taw+=visAw.length;
        awHtml='<div class="hawards">'+visAw.map(function(aw){ return '<span class="haw">'+esc(aw)+'</span>'; }).join('')+'</div>';
      }
    }
    var statTxt=isGK?(st.cs+'무실점/'+st.sv+'선방'):(st.goals+'/'+st.asts);
    rows+='<tr'+(cur?' class="cur"':'')+'>'+
      '<td class="hy">'+esc(h.years||histYearsOf(h)).replace('~','~<wbr>')+'</td>'+
      '<td class="hc"><b>'+esc(h.club)+'</b>'+(h.league?' <span class="hlg hlg-btn" data-act="hlg" data-id="'+esc(h.league)+'" data-club="'+esc(h.club)+'" title="리그 정보·순위 보기">'+esc(histLeagueMeta(h.league,h.club))+'</span>':'')+awHtml+'</td>'+
      '<td class="hs">'+(st.apps?(st.apps+' <small>('+statTxt+')</small>'):'<i>—</i>')+'</td>'+
      '<td class="hr">'+histReasonTag(h.reason,cur)+(h.fee?'<span class="hfee">'+wonS(h.fee)+'</span>':'')+'</td>'+
    '</tr>';
  }
  var totStat=isGK?(tcs+'무실점/'+tsv+'선방'):(tg+'/'+ts);
  return head+'<table class="crtbl"><thead><tr><th>연도</th><th>구단 · 리그</th><th>'+(isGK?'출장(무실점/선방)':'출장(골/도움)')+'</th><th>사유</th></tr></thead>'+
    '<tbody>'+rows+'</tbody>'+
    '<tfoot><tr><td>통산</td><td>'+hist.length+'개 기록'+(taw?(' · 🏆 '+taw+'회'):'')+'</td><td>'+ta+' <small>('+totStat+')</small></b></td><td></td></tr></tfoot></table>';
}
/* 커리어 리그 배지 → 국가명·부수·정식 명칭 + 현재 순위표 시트 */
var LG_NATION={kr:'🇰🇷 한국',jp:'🇯🇵 일본',eng:'🏴󠁧󠁢󠁥󠁮󠁧󠁿 잉글랜드',esp:'🇪🇸 스페인',ita:'🇮🇹 이탈리아',ger:'🇩🇪 독일',fra:'🇫🇷 프랑스',
  ned:'🇳🇱 네덜란드',sco:'🏴󠁧󠁢󠁳󠁣󠁴󠁿 스코틀랜드',aut:'🇦🇹 오스트리아',sui:'🇨🇭 스위스',den:'🇩🇰 덴마크',nor:'🇳🇴 노르웨이',
  fin:'🇫🇮 핀란드',swe:'🇸🇪 스웨덴',cro:'🇭🇷 크로아티아',srb:'🇷🇸 세르비아',hun:'🇭🇺 헝가리',irl:'🇮🇪 아일랜드',cze:'🇨🇿 체코',
  wal:'🏴󠁧󠁢󠁷󠁬󠁳󠁿 웨일스',chn:'🇨🇳 중국',tha:'🇹🇭 태국',vie:'🇻🇳 베트남',mys:'🇲🇾 말레이시아',idn:'🇮🇩 인도네시아',
  sgp:'🇸🇬 싱가포르',hkg:'🇭🇰 홍콩',mac:'🇲🇴 마카오',mdv:'🇲🇻 몰디브',mng:'🇲🇳 몽골',myn:'🇲🇲 미얀마',gum:'🇬🇺 괌',aus:'🇦🇺 호주',
  nzl:'🇳🇿 뉴질랜드',ksa:'🇸🇦 사우디',uae:'🇦🇪 UAE',qat:'🇶🇦 카타르',usa:'🇺🇸 미국',can:'🇨🇦 캐나다',
  za:'🇿🇦 남아공',eg:'🇪🇬 이집트',mw:'🇲🇼 말라위',bra:'🇧🇷 브라질',arg:'🇦🇷 아르헨티나',uru:'🇺🇾 우루과이',chi:'🇨🇱 칠레'};
function leagueNationLabel(lgId){
  if(!lgId||!LEAGUES[lgId]) return '';
  var L=LEAGUES[lgId], pfx=lgId.replace(/[0-9]+$/,'').replace(/(uni|hs|fl|mls|cpl|nasl)$/,'');
  if(lgId==='jpfl') pfx='jp';
  var nat=LG_NATION[pfx]||'';
  var div=L.tier===6?'고교':(L.tier===5&&/uni/.test(lgId)?'대학':(L.tier+'부'));
  return (nat?nat+' ':'')+div;
}
function histLeagueMeta(lgShort,clubName){
  var lgId=findHistLeague(lgShort,clubName);
  if(!lgId||!LEAGUES[lgId]) return lgShort;
  var lb=leagueNationLabel(lgId);
  return lb?(lb+' · '+lgShort):lgShort;
}
function findHistLeague(lgShort,clubName){
  var k, cid;
  if(lgShort){
    for(k in LEAGUES){
      if(!has(LEAGUES,k)) continue;
      if(LEAGUES[k].short===lgShort||histLeagueName(k)===lgShort) return k;
    }
  }
  if(clubName){
    for(cid in CLUBS){
      if(has(CLUBS,cid)&&CLUBS[cid].name===clubName){
        var curLg=leagueOfClub(cid);
        if(curLg&&LEAGUES[curLg]) return curLg;
        if(CLUBS[cid].league&&LEAGUES[CLUBS[cid].league]) return CLUBS[cid].league;
      }
    }
  }
  return null;
}
function sheetTrustList(){
  var arr=[], k, i, h='';
  for(k in G.trust.clubs){
    if(!has(G.trust.clubs,k)||!CLUBS[k]||isSchoolClub(k)) continue;
    arr.push([k,Math.round(G.trust.clubs[k])]);
  }
  arr.sort(function(a,b){return b[1]-a[1];});
  h+='<div class="shead"><div><div class="kicker">에이전시 네트워크</div><h3>구단 관계도 전체 ('+arr.length+'곳)</h3></div><button class="xbtn" data-act="close">✕</button></div>';
  if(!arr.length){
    return h+'<div class="empty">아직 거래하거나 방문 미팅한 구단이 없습니다.</div>';
  }
  h+='<div class="hint" style="margin-bottom:8px">관계도가 50 이상이면 호의적, 70 이상이면 우수 구단입니다. 구단을 누르면 상세·방문 미팅으로 이동합니다.</div>';
  h+='<div style="max-height:380px;overflow-y:auto">';
  for(i=0;i<arr.length;i++){
    var cid=arr[i][0], cl=CLUBS[cid], lg=leagueOfClub(cid), ct=Math.round(arr[i][1]);
    var cls=ct>=70?'tag-green':(ct>=55?'tag-gold':(ct<50?'tag-red':''));
    var lbl=ct>=70?'우수':(ct>=55?'우호':(ct<50?'하락':'보통'));
    h+='<div class="kv" style="cursor:pointer;padding:7px 2px;border-bottom:1px dashed var(--line2)" data-act="club" data-id="'+cid+'">'+
       '<span class="k"><b style="color:var(--ink)">'+esc(cl.name)+'</b> <small style="color:var(--muted)">'+esc(LEAGUES[lg]?LEAGUES[lg].short:'')+'</small></span>'+
       '<span class="v"><span class="tag '+cls+'" style="margin-right:6px">'+ct+' · '+lbl+'</span>›</span></div>';
  }
  h+='</div>';
  return h;
}
function sheetHistLeague(sh){
  var lgId=findHistLeague(sh.lgShort,sh.club);
  if(!lgId||!LEAGUES[lgId]){
    return '<div class="shead"><div><div class="kicker">리그 정보</div><h3>'+esc(sh.lgShort||'알 수 없는 리그')+'</h3></div>'+
      '<button class="xbtn" data-act="'+(sh.prev?'hlgBack':'close')+'">✕</button></div>'+
      '<div class="hint" style="margin-bottom:12px">이 리그의 상세 순위표는 현재 지원되지 않습니다.</div>'+
      (sh.prev?'<button class="btn btn-o" style="width:100%" data-act="hlgBack">← 선수 카드로 돌아가기</button>':'');
  }
  var L=LEAGUES[lgId], rg=regionOfLeague(lgId), rgObj=null, i, h='';
  for(i=0;i<REGIONS.length;i++) if(REGIONS[i].id===rg){ rgObj=REGIONS[i]; break; }
  var rgName=rgObj?rgObj.name:(L.conf||'');
  var rows=standings(lgId);
  var natDiv=leagueNationLabel(lgId);
  h+='<div class="shead"><div><div class="kicker">'+esc(natDiv?natDiv+' · '+rgName:('리그 정보 · '+rgName))+'</div><h3>'+esc(L.name)+' ('+esc(L.short)+')</h3></div>'+
     '<button class="xbtn" data-act="'+(sh.prev?'hlgBack':'close')+'">✕</button></div>';
  if(sh.club) h+='<div class="hint" style="margin-bottom:8px">이력 구단: <b style="color:var(--ink)">'+esc(sh.club)+'</b></div>';
  if(rows&&rows.length){
    h+='<div style="max-height:320px;overflow-y:auto;margin-bottom:12px"><table class="tbl"><thead><tr><th>#</th><th>구단</th><th>승점</th><th>골득실</th></tr></thead><tbody>';
    for(i=0;i<rows.length;i++){
      var cid=rows[i], cl=CLUBS[cid], ra=(G.leagues[lgId]&&G.leagues[lgId].table&&G.leagues[lgId].table[cid])||[0,0,0,0,0,0];
      var isTarget=cl&&sh.club&&cl.name===sh.club;
      h+='<tr'+(isTarget?' style="background:var(--field-soft);font-weight:800"':'')+'>'+
         '<td class="mono">'+(i+1)+'</td>'+
         '<td>'+esc(cl?cl.name:cid)+(isTarget?' <span class="tag tag-green">이력</span>':'')+'</td>'+
         '<td class="mono">'+pts(ra)+'</td>'+
         '<td class="mono">'+(ra[4]-ra[5])+'</td></tr>';
    }
    h+='</tbody></table></div>';
  } else {
    h+='<div class="hint" style="margin-bottom:12px">현재 순위표 데이터가 아직 없습니다.</div>';
  }
  h+='<div class="btnrow">';
  if(sh.prev) h+='<button class="btn btn-o" data-act="hlgBack">← 돌아가기</button>';
  h+='<button class="btn btn-p" data-act="hlgGo" data-id="'+lgId+'">리그 탭에서 전체 보기</button></div>';
  return h;
}
/* 현재 소속이 아닌 마지막 구단 = FA의 직전 소속 */
function histLastClub(p){
  if(!p||!p.history||!p.history.length) return null;
  for(var i=p.history.length-1;i>=0;i--){
    var h=p.history[i];
    if(h&&(h.ty!==null&&h.ty!==undefined)) return h;
  }
  return null;
}
function sheetPlayer(id){
  var p=findPlayer(id); if(!p) return '';
  var c=p.clubId?CLUBS[p.clubId]:null;
  var h='<div class="sheet">'+
    '<div class="sheet-bar"><b>선수 카드</b><button class="xbtn" data-act="close">✕</button></div>'+
    '<div class="sheet-hd"><span class="ava" style="width:52px;height:52px;font-size:16px">'+esc(p.name.slice(0,1))+'</span>'+
    '<div style="flex:1;min-width:0"><div class="sheet-name">'+esc(p.name)+'</div>'+
    '<div class="sheet-meta">'+esc(pMeta(p))+(c?' · '+esc(leagueLabel(p.clubId))+' '+esc(c.name):' · 무소속')+'</div></div>'+
    '<div class="ovrbig"><div class="n">'+p.ovr+'</div><div class="l">능력치</div></div></div>';
  h+='<div style="margin-bottom:9px">'+statusTag(p.status)+(p.captain?' <span class="tag tag-gold">주장</span>':'')+
    (p.bosmanDeal?' <span class="tag tag-blue">🤝 '+esc(CLUBS[p.bosmanDeal.clubId]?CLUBS[p.bosmanDeal.clubId].name:'')+' '+dDot(p.bosmanDeal.joinDate)+' 합류</span>':'')+
    (p.pendingDeals&&p.pendingDeals.length?' <span class="tag tag-gold">⏳ 결정 대기 '+p.pendingDeals.length+'곳</span>':'')+
    (p.retiring?' <span class="tag tag-red">🎖️ 은퇴 예정</span>':'')+
    (p.loanFrom?' <span class="tag">임대</span>':'')+(p.injury>0?' <span class="tag tag-red">부상 '+p.injury+'일</span>':'')+agencyTag(p)+'</div>';
  if(p.pendingDeals&&p.pendingDeals.length){
    h+='<div class="card" style="margin-bottom:9px;padding:9px 11px;border:1px solid var(--gold)">'+
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px">'+
      '<b style="font-size:12.5px">⏳ 이적 최종 결정 대기 ('+p.pendingDeals.length+'개 구단 합의)</b>'+
      '<span class="tag tag-gold">예정 '+dDot(p.decideAt||G.date)+'</span></div>';
    for(var pdi=0;pdi<p.pendingDeals.length;pdi++){
      var pd=p.pendingDeals[pdi].deal, pdc=CLUBS[pd.clubId];
      h+='<div class="hint" style="margin-top:2px">· <b>'+esc(pdc?pdc.name:pd.clubId)+'</b> · 주급 '+wonW(pd.salary)+' · '+(pd.role||'주전')+' · '+pd.years+'년</div>';
    }
    h+='<div style="margin-top:7px"><button class="btn btn-p" style="width:100%" data-act="rush" data-id="'+p.id+'">⚡ 빨리 정하라고 압박하기 (즉시 결정)</button></div></div>';
  }
  h+='<div class="kicker" style="margin-bottom:5px">이번 시즌 활약</div>';
  h+='<div class="sgrid">'+
    '<div class="sbox"><div class="l">출장</div><div class="v">'+p.s.app+'<small>경기</small></div></div>'+
    '<div class="sbox"><div class="l">선발 / 교체</div><div class="v">'+p.s.start+'<small>/</small>'+p.s.sub+'</div></div>'+
    '<div class="sbox"><div class="l">평균 평점</div><div class="v">'+avgRating(p)+'</div></div>'+
    '<div class="sbox"><div class="l">골</div><div class="v">'+p.s.goal+'</div></div>'+
    '<div class="sbox"><div class="l">도움</div><div class="v">'+p.s.ast+'</div></div>'+
    '<div class="sbox"><div class="l">최우수</div><div class="v">'+p.s.mom+'</div></div>'+
  '</div>';
  h+='<div class="kv"><span class="k">팀 내 입지</span><span class="v">'+p.status+'</span></div>';
  h+='<div class="kv"><span class="k">현재 능력 / 잠재력</span><span class="v mono">'+p.ovr+' / '+p.pot+'</span></div>';
  h+='<div class="kv"><span class="k">성격</span><span class="v">'+esc(p.pers)+'</span></div>';
  h+='<div class="kv"><span class="k">선수 신뢰도</span><span class="v">'+p.trust+' / 100</span></div>';
  h+='<div style="margin:2px 0 8px"><div class="bar"><i style="width:'+p.trust+'%;background:'+(p.trust>=65?'var(--field)':(p.trust<40?'var(--red)':'var(--gold)'))+'"></i></div></div>';
  if(p.injHistory&&p.injHistory.length){
    h+='<div class="kv"><span class="k">부상 이력</span><span class="v" style="font-weight:600;font-size:11.5px;max-width:64%">'+p.injHistory.slice(-3).map(function(x){return x.y+'년 '+x.d+'일';}).join(' · ')+'</span></div>';
  }
  var tenD=clubTenureInfo(p);
  if(tenD) h+='<div class="kv"><span class="k">현 소속 재직</span><span class="v">'+(p.joinedAt?dDot(p.joinedAt):(tenD.fy+'년'))+' 입단 · '+tenD.yrs+'년차</span></div>';
  var pcEnd=contractEndOf(p), pRemD=pcEnd?diffDays(G.date,pcEnd):0;
  var pRemStr=!pcEnd?'계약 없음':(pRemD<=0?'만료 임박':(pRemD>=365?Math.floor(pRemD/365)+'년'+(Math.floor((pRemD%365)/30)>0?' '+Math.floor((pRemD%365)/30)+'개월':''):Math.max(1,Math.round(pRemD/30))+'개월'));
  h+='<div class="kv"><span class="k">계약 기간</span><span class="v">'+(p.clubId?(pcEnd?dDot(pcEnd)+'까지 ('+(isAutumnClub(p.clubId)?'추춘제':'춘추제')+') · 잔여 '+pRemStr:'계약 없음'):'FA (자유계약)')+'</span></div>';  h+='<div class="kv"><span class="k">에이전시 전속 계약</span><span class="v">'+(p.agUntil?dDot(p.agUntil)+'까지 · '+(agencyLeft(p)>=0?'D-'+agencyLeft(p):'만료'):'—')+'</span></div>';
  h+='<div class="kv"><span class="k">주급</span><span class="v">'+(p.salary?wonW(p.salary):'—')+'</span></div>';
  h+='<div class="kv"><span class="k">시장가치</span><span class="v">'+won(p.value)+'</span></div>';
  h+='<div class="kv"><span class="k">에이전시 수수료율</span><span class="v">'+(p.fee*100).toFixed(0)+'%</span></div>';
  if(p.loanFrom) h+='<div class="kv"><span class="k">원소속</span><span class="v">'+esc(CLUBS[p.loanFrom].name)+'</span></div>';
  h+='<div class="kv"><span class="k">통산</span><span class="v">'+p.care.app+'경기 '+(p.pos==='GK'?((p.care.cs||0)+'무실점 '+(p.care.sv||0)+'선방'):(p.care.goal+'골 '+p.care.ast+'도움'))+'</span></div>';
  h+='<div class="rule"></div>';
  h+=histBlock(p,'커리어 · 과거 소속팀 이력');
  h+='<div class="rule"></div>';
  h+='<div class="kicker" style="margin:2px 0 6px">선수 투자 · 자금 사용</div>';
  h+='<div class="actgrid" style="margin-top:0">'+
    '<button class="btn btn-o" data-act="pact" data-id="'+p.id+'" data-p="tech">개인 특훈 '+won(investCost(p,'tech'))+'</button>'+
    '<button class="btn btn-o" data-act="pact" data-id="'+p.id+'" data-p="phys">피지컬 코칭 '+won(investCost(p,'phys'))+'</button>'+
    '<button class="btn btn-o" data-act="pact" data-id="'+p.id+'" data-p="bonus">계약금 지원 '+won(investCost(p,'bonus'))+'</button>'+
    '<button class="btn btn-o" data-act="pact" data-id="'+p.id+'" data-p="leak">언론에 이적설 200만</button>'+
  '</div>';
  h+='<div class="rule"></div>';
  var hasLockedMove=!!(p.pendingMove||p.bosmanDeal);
  if(p.clubId){
    h+='<div class="actgrid">'+
      '<button class="btn btn-o" data-act="pact" data-id="'+p.id+'" data-p="minutes"'+((p.lastSuggestDate&&diffDays(p.lastSuggestDate,G.date)<90)?' disabled':'')+'>출전시간 건의'+((p.lastSuggestDate&&diffDays(p.lastSuggestDate,G.date)<90)?(' (D-'+(90-diffDays(p.lastSuggestDate,G.date))+')'):'')+'</button>'+
      '<button class="btn btn-p" data-act="pact" data-id="'+p.id+'" data-p="propose"'+(hasLockedMove?' disabled':'')+'>이적·임대 제안</button>'+
      '<button class="btn btn-o" data-act="pact" data-id="'+p.id+'" data-p="renew"'+(hasLockedMove?' disabled':'')+'>재계약 협상</button>'+
      '<button class="btn btn-o" data-act="pact" data-id="'+p.id+'" data-p="leak">언론에 이적설</button>'+
      '<button class="btn btn-d" data-act="pact" data-id="'+p.id+'" data-p="release">계약 해지</button>'+
    '</div>';
    if(hasLockedMove) h+='<div class="hint" style="margin-top:7px;color:var(--green)">⏳ 이미 새 구단 합류가 확정되어 합류 전까지 이적·재계약 기능을 사용할 수 없습니다.</div>';
    if(p.until-G.season>1) h+='<div class="hint" style="margin-top:7px">계약이 '+ (p.until-G.season) +'년 남아 재계약 협상은 마지막 1년 이내에 가능합니다.</div>';
    if(!anyWindowOpen()) h+='<div class="hint" style="margin-top:5px;color:var(--amber)">이적시장 마감 기간 — 지금도 이적·임대 협상 및 사전 합의가 가능합니다. 합의 시 다음 개장일('+dDot(windowInfo().next||G.date)+')에 자동 합류합니다.</div>';
    if(p.pendingMove&&CLUBS[p.pendingMove.clubId]) h+='<div class="hint" style="margin-top:5px;color:var(--green)">⏳ '+dDot(p.pendingMove.joinDate)+' '+esc(CLUBS[p.pendingMove.clubId].name)+' '+(p.pendingMove.kind==='loan'?'임대':'이적')+' 합류 예정</div>';
  } else {
    h+='<div class="actgrid">'+
      '<button class="btn btn-p" data-act="pact" data-id="'+p.id+'" data-p="propose"'+(hasLockedMove?' disabled':'')+'>영입 제안 (이적료 0원)</button>'+
      '<button class="btn btn-g" data-act="pact" data-id="'+p.id+'" data-p="faoffers"'+(hasLockedMove?' disabled':'')+'>구단 역오퍼 받기</button>'+
    '</div><div class="hint" style="margin-top:7px">'+(hasLockedMove?'⏳ 이미 새 구단 합류가 확정되어 합류 전까지 추가 영입·역오퍼를 받을 수 없습니다.':'FA 신분은 이적료 없이 입단 테스트·영입 제안을 보낼 수 있습니다. 구단들이 먼저 조건을 제시하기도 합니다.')+'</div>';
  }
  if(p.agUntil&&agencyLeft(p)<=90){
    h+='<div class="btnrow" style="margin-top:7px"><button class="btn btn-g" data-act="pact" data-id="'+p.id+'" data-p="agency">에이전시 전속 재계약</button></div>'+
      '<div class="hint" style="margin-top:5px">전속 계약이 D-'+Math.max(0,agencyLeft(p))+'입니다. 재계약하지 않으면 만료와 함께 소속에서 제외되고, 경쟁 에이전트가 접근할 수 있습니다.</div>';
  }
  var bi=agencyBreakInfo(p);
  h+='<div class="rule"></div><div class="btnrow" style="margin-top:6px"><button class="btn btn-d" data-act="breakAgConfirm" data-id="'+p.id+'">에이전시 계약 파기 ('+(bi.penalty>0?'위약금 '+won(bi.penalty):'위약금 없음')+')</button></div>'+
    '<div class="hint" style="margin-top:4px">중도 해지 시 사유에 따라 신문 기사 발행, 위약금·입지 하락(-'+bi.repLoss+'pt), 30일간 스카우트 수락률 -1~5%p(중첩)가 적용됩니다.</div>';
  h+='</div>';
  return h;
}
function sheetClub(cid){
  var c=CLUBS[cid]; if(!c) return '';
  var lg=leagueOfClub(cid), tr=travelCost(cid), needs=clubNeeds(cid), ct=clubTrust(cid);
  var rg=regionOfLeague(lg), rOpen=!rg||netOpen(rg), R=rg?regionDef(rg):null;
  var mine=playersAt(cid), i;
  var h='<div class="sheet">'+sheetBar('구단 정보')+
    '<div class="sheet-hd"><div style="flex:1;min-width:0">'+
      '<div class="sheet-name" style="font-size:19px">'+esc(c.name)+'</div>'+
      '<div class="sheet-meta">'+esc(lg?LEAGUES[lg].name:c.leagueName)+' · 구단 전력 '+c.str+'</div></div>'+
      '<div class="ovrbig"><div class="n">'+c.str+'</div><div class="l">전력</div></div></div>';
  h+='<div class="kv"><span class="k">구단 관계도</span><span class="v">'+ct+' / 100</span></div>';
  h+='<div style="margin:2px 0 10px"><div class="bar"><i style="width:'+ct+'%;background:'+(ct>=65?'var(--field)':(ct<40?'var(--red)':'var(--gold)'))+'"></i></div></div>';
  h+='<div class="kv"><span class="k">보강 필요 포지션</span><span class="v">'+
     needs.map(function(n){return '<span class="tag tag-gold" style="margin-left:4px">'+dispPos(n)+'</span>';}).join('')+'</span></div>';
  var prefN=clubPreferredNats(c);
  if(prefN.length){
    h+='<div class="kv"><span class="k">선호 국적 라인</span><span class="v">'+
      prefN.map(function(n){return '<span class="tag tag-blue" style="margin-left:4px">'+esc(natName(n))+'</span>';}).join('')+'</span></div>';
  }
  h+='<div class="kv"><span class="k">방문 출장비</span><span class="v">'+won(tr)+'</span></div>';
  if(mine.length) h+='<div class="kv"><span class="k">우리 선수</span><span class="v">'+mine.map(function(x){return esc(x.name);}).join(', ')+'</span></div>';
  h+='<div class="hint" style="margin-top:8px">방문 미팅으로 관계도를 올리면 테스트 수락·이적 협상이 쉬워집니다. 보강 포지션에 맞는 선수는 수락 확률이 크게 오릅니다.</div>';
  h+='<div class="btnrow" style="margin-top:10px">'+
    (isSchoolClub(c)?'<div class="hint" style="margin:0">아마추어 대학·고교 팀에는 프로 입단·이적 제안을 보낼 수 없습니다.</div></div>':
    (isMilitaryClub(c)?'<div class="hint" style="margin:0">국군 체육단에는 일반 입단·이적 제안을 보낼 수 없습니다.</div></div>':
    (rOpen?'<button class="btn btn-p" data-act="visit" data-id="'+cid+'">방문 미팅 ('+wonS(tr)+'원)</button>'+
    '<button class="btn btn-o" data-act="proposeClub" data-id="'+cid+'">제안 메일</button></div>':
    '<button class="btn btn-p" data-act="proposeClub" data-id="'+cid+'">제안 메일</button>'+
    '<button class="btn btn-o" data-act="tab" data-id="scout">해외 망 개방</button></div>'+
    '<div class="hint" style="margin-top:7px">💡 제안 메일은 미개방 구단에도 보낼 수 있으며, 테스트가 수락될 때 출장비('+won(tr)+')가 듭니다.</div>')));
  h+='</div>';
  return h;
}
/* ---------- 전속 계약 시트 ---------- */
function yearsChips(y,act){
  var h='<div class="chips" style="margin:0 0 8px">', i;
  for(i=1;i<=6;i++){
    h+='<button class="chip'+(i===y?' on':'')+'" data-act="'+act+'" data-id="'+i+'">'+i+'년</button>';
  }
  return h+'</div>';
}
function sheetSignScout(sid){
  var s=null,i;
  for(i=0;i<G.scouts.length;i++) if(G.scouts[i].id===sid) s=G.scouts[i];
  if(!s) return '<div class="sheet">'+sheetBar('전속 계약')+'<div class="empty">명단에 없는 선수입니다.</div></div>';
  if(!s.history||!s.history.length){
    s.history=genCareer({nat:s.nat,age:s.age,pos:s.pos,ovr:s.ovr,cid:s.clubId||null,fa:!!s.fa,region:s.region},G.season);
    save();
  }
  var y=clamp(UI.agYears||2,1,6), bonus=agencyBonus(s,y), pen=agencyScoutPenalty();
  var pr=clamp(0.34+(s.interest-50)/170+G.agency.rep*0.05+(s.age<=22?0.05:0)-(y-2)*0.035-pen,0.04,0.9);
  var h='<div class="sheet">'+sheetBar('에이전시 전속 계약');
  h+='<div class="sheet-hd"><span class="ava" style="width:48px;height:48px;font-size:15px">'+esc(s.name.slice(0,1))+'</span>'+
    '<div style="flex:1;min-width:0"><div class="sheet-name" style="font-size:19px">'+esc(s.name)+'</div>'+
    '<div class="sheet-meta">'+esc(natName(s.nat))+' · '+s.age+'세 · '+dispPos(s.pos)+' · '+esc(scoutClubName(s))+'</div></div>'+
    '<div class="ovrbig"><div class="n">'+s.ovr+'</div><div class="l">능력치</div></div></div>';
  h+='<div class="kv"><span class="k">관심도</span><span class="v">'+s.interest+' / 100</span></div>';
  h+='<div class="kv"><span class="k">계약 형태</span><span class="v">에이전시 전속 '+y+'년</span></div>';
  if(s.fa){
    var lc=histLastClub(s);
    if(lc) h+='<div class="kv"><span class="k">직전 소속</span><span class="v">'+esc(lc.club)+(lc.reason?' · '+esc(lc.reason):'')+'</span></div>';
  }
  h+='<div class="rule"></div>';
  h+=histBlock(s,'커리어 · 과거 소속팀 이력');
  h+='<div class="rule"></div>';
  h+='<div class="kicker" style="margin:9px 0 5px">계약 기간 선택</div>';
  h+=yearsChips(y,'agyears');
  h+='<div class="kv"><span class="k">전속 계약금</span><span class="v">0원 (무료 전속 계약)</span></div>';
  h+='<div class="kv"><span class="k">성사 가능성</span><span class="v">'+Math.round(pr*100)+'%'+(pen>0?' <span style="color:var(--red);font-size:11px">(계약파기 -'+Math.round(pen*100)+'%p)</span>':'')+'</span></div>';
  if(pen>0){
    h+='<div class="hint" style="color:var(--red);margin:2px 0 6px">⚠️ 최근 전속 계약 파기 기사 여파로 30일간 스카우트 수락률 -'+Math.round(pen*100)+'%p 중첩 적용 중입니다.</div>';
  }
  h+='<div class="hint" style="margin-bottom:9px">계약금 없이 관심도와 에이전시 평판으로 전속 계약이 성사됩니다. 기간이 길수록 선수 동의 확률이 낮아집니다.</div>';
  h+='<button class="btn btn-p" style="width:100%" data-act="agsign" data-id="'+s.id+'">'+y+'년 전속 계약 제안</button>';
  h+='</div>';
  return h;
}
function sheetAgency(pid){
  var p=findPlayer(pid); if(!p) return '';
  var left=agencyLeft(p); if(left===null) left=0;
  var y=clamp(UI.agYears||p.agYears||2,1,6), fee=agencyRenewFee(p,y);
  var pr=clamp(0.55+(p.trust-50)*0.010-(y>=5?0.15:0)+(left<=30?0.05:0),0.2,0.97);
  var h='<div class="sheet">'+sheetBar('에이전시 전속 재계약');
  h+='<div class="sheet-hd"><span class="ava" style="width:48px;height:48px;font-size:15px">'+esc(p.name.slice(0,1))+'</span>'+
    '<div style="flex:1;min-width:0"><div class="sheet-name" style="font-size:19px">'+esc(p.name)+'</div>'+
    '<div class="sheet-meta">'+esc(pMeta(p))+'</div></div>'+
    '<div class="ovrbig"><div class="n">'+p.ovr+'</div><div class="l">능력치</div></div></div>';
  h+='<div class="kv"><span class="k">현재 전속 계약</span><span class="v">'+dDot(p.agUntil)+'까지 · D-'+Math.max(0,left)+'</span></div>';
  h+='<div class="kv"><span class="k">선수 신뢰도</span><span class="v">'+p.trust+' / 100</span></div>';
  if(left>90){
    h+='<div class="hint">전속 계약 만료 90일 전부터 재계약을 제안할 수 있습니다 (현재 D-'+left+').</div></div>';
    return h;
  }
  h+='<div class="kicker" style="margin:9px 0 5px">연장 기간</div>';
  h+=yearsChips(y,'agyears');
  h+='<div class="kv"><span class="k">재계약 수수료</span><span class="v">'+won(fee)+'</span></div>';
  h+='<div class="kv"><span class="k">성사 가능성</span><span class="v">'+Math.round(pr*100)+'%</span></div>';
  h+='<div class="hint" style="margin-bottom:9px">재계약하면 만료일이 '+dDot(addYears(p.agUntil,y))+'로 연장되고, 대기 중인 경쟁 에이전트 접근도 정리됩니다. 거절되면 신뢰도가 떨어집니다.</div>';
  h+='<button class="btn btn-g" style="width:100%" data-act="agrenew" data-id="'+p.id+'">'+y+'년 연장 · '+won(fee)+'</button>';
  h+='</div>';
  return h;
}
function sheetBreakAgency(pid){
  var p=findPlayer(pid); if(!p) return '';
  var bi=agencyBreakInfo(p), curPen=agencyScoutPenalty();
  var rKeys=['실력','태도','나이','금액','노코멘트'];
  var sel=(UI.breakReason&&BREAK_REASONS[UI.breakReason])?UI.breakReason:'실력';
  var rInfo=BREAK_REASONS[sel];
  var h='<div class="sheet">'+sheetBar('에이전시 전속 계약 파기');
  h+='<div class="sheet-hd"><span class="ava" style="width:48px;height:48px;font-size:15px">'+esc(p.name.slice(0,1))+'</span>'+
    '<div style="flex:1;min-width:0"><div class="sheet-name" style="font-size:19px">'+esc(p.name)+'</div>'+
    '<div class="sheet-meta">'+esc(pMeta(p))+'</div></div>'+
    '<div class="ovrbig"><div class="n">'+p.ovr+'</div><div class="l">능력치</div></div></div>';
  h+='<div class="kv"><span class="k">잔여 전속 계약</span><span class="v">'+bi.remD+'일</span></div>';
  h+='<div class="kv"><span class="k">해지 위약금</span><span class="v" style="color:var(--red)">'+(bi.penalty>0?won(bi.penalty):'없음')+'</span></div>';
  h+='<div class="kv"><span class="k">에이전시 입지</span><span class="v" style="color:var(--red)">-'+bi.repLoss+'pt</span></div>';
  h+='<div class="kicker" style="margin:10px 0 6px">파기 사유 선택 (신문 기사 반영)</div>';
  h+='<div class="chips" style="margin:0 0 8px">';
  for(var i=0;i<rKeys.length;i++){
    var k=rKeys[i];
    h+='<button class="chip'+(k===sel?' on':'')+'" data-act="breakreason" data-id="'+k+'">'+k+'</button>';
  }
  h+='</div>';
  h+='<div class="kv"><span class="k">선택 사유</span><span class="v">'+esc(rInfo.label)+'</span></div>';
  h+='<div class="kv"><span class="k">30일 스카우트 수락률</span><span class="v" style="color:var(--red)">'+(sel==='노코멘트'?'0~10%p 랜덤':'-1~5%p 랜덤')+(curPen>0?' (현재 -'+Math.round(curPen*100)+'%p 누적 중)':'')+'</span></div>';
  h+='<div class="hint" style="margin:6px 0 10px">파기 시 선택한 사유로 신문 속보 기사가 발행되며, 30일간 스카우트 수락률 페널티가 누적 중첩됩니다.</div>';
  h+='<div class="btnrow"><button class="btn btn-o" data-act="close">취소</button>'+
    '<button class="btn btn-d" data-act="breakAgExec" data-id="'+p.id+'">'+sel+' 사유로 파기</button></div>';
  h+='</div>';
  return h;
}
function sheetMail(id){
  var m=findMail(id); if(!m) return '';
  if(m.dir==='in'&&m.status==='unread'){ m.status='read'; save(); }
  var targetPid=(m.deal&&m.deal.playerId)||m.playerId;
  var tp=targetPid?findPlayer(targetPid):null;
  var mc=(m.clubId&&CLUBS[m.clubId])?CLUBS[m.clubId]:null;
  var mlg=mc?leagueOfClub(m.clubId):null;
  var mlgLb=(mlg&&LEAGUES[mlg])?((leagueNationLabel(mlg)?leagueNationLabel(mlg)+' · ':'')+LEAGUES[mlg].name):'';
  var h='<div class="sheet">'+sheetBar('메일')+'<div class="letter">'+
    '<div class="letter-hd"><span>'+esc(m.kind==='sent'?'보냄':'받음')+'</span><span>'+dDot(m.date)+'</span></div>'+
    '<div class="letter-from">'+esc(m.from)+(m.role?' · '+esc(m.role):'')+'</div>'+
    (mc&&mlgLb?'<div class="hint" style="margin:2px 0 6px"><button class="btn btn-sm btn-o" style="padding:3px 8px;font-size:11px" data-act="club" data-id="'+mc.id+'">🏟 '+esc(mc.name)+' · '+esc(mlgLb)+'</button></div>':'')+
    '<div class="letter-sub">'+esc(m.subject)+'</div>';
  if(tp){
    h+='<div style="margin:6px 0 8px"><button class="btn btn-sm btn-o" data-act="popen" data-id="'+tp.id+'">👤 '+esc(tp.name)+' 선수 카드 보기</button></div>';
  }
  h+='<div class="letter-body">';
  for(var i=0;i<m.body.length;i++) h+='<p>'+esc(m.body[i])+'</p>';
  h+='</div>';
  if(m.kind==='mutual_release'){
    if(m.answered){
      h+='<div class="dealbox"><div class="kicker">상호 해지 협의 완료</div><div style="font-size:13px">이미 회신을 완료한 상호 계약 해지 제안입니다.</div></div>';
    } else {
      h+='<div class="dealbox"><div class="kicker" style="margin-bottom:6px">상호 계약 해지 조건</div>'+
        '<div style="font-size:13px;margin-bottom:8px">해지 합의금: <b>'+won(m.sevPay||0)+'</b> · 에이전시 수수료: <b style="color:var(--green)">+'+won(m.agCut||0)+'</b></div>'+
        '<div class="btnrow">'+
          '<button class="btn btn-sm btn-p" data-act="mutual_rel" data-id="'+m.id+'" data-p="yes">수락 (FA 전환 · 수수료 수령)</button>'+
          '<button class="btn btn-sm btn-o" data-act="mutual_rel" data-id="'+m.id+'" data-p="no">거절 (잔류 유지)</button>'+
        '</div></div>';
    }
  }
  if(m.kind==='press'||(m.subject&&m.subject.indexOf('[논평 요청]')===0)){
    if(m.pressDone){
      h+='<div class="dealbox"><div class="kicker" style="margin-bottom:4px">전달 완료한 공식 입장</div><div style="font-size:13px;line-height:1.5">“'+esc(m.pressQuote||'')+'”</div></div>';
    } else {
      h+='<div class="dealbox"><div class="kicker" style="margin-bottom:6px">공식 입장 선택 (신문 기사 반영)</div>'+
        '<div class="btnrow" style="margin-bottom:8px">'+
          '<button class="btn btn-sm btn-p" data-act="press_reply" data-id="'+m.id+'" data-p="pos">긍정 검토</button>'+
          '<button class="btn btn-sm btn-o" data-act="press_reply" data-id="'+m.id+'" data-p="neu">노코멘트</button>'+
          '<button class="btn btn-sm btn-d" data-act="press_reply" data-id="'+m.id+'" data-p="deny">사실무근</button>'+
        '</div>'+
        '<div style="display:flex;gap:6px;align-items:center">'+
          '<input id="pressQuoteInput" class="inp" type="text" placeholder="직접 입장 입력 (예: 좋은 제안이면 검토하겠다)" style="flex:1;min-width:0;padding:8px 10px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font-size:12.5px"/>'+
          '<button class="btn btn-sm btn-p" data-act="press_reply" data-id="'+m.id+'" data-p="custom" style="white-space:nowrap">전달</button>'+
        '</div>'+
      '</div>';
    }
  }
  if(m.invite&&!m.invite.done){
    var inv=m.invite, blk=recentTestBlock(inv.playerId);
    var invP=findPlayer(inv.playerId), proBlk=isProClubPlayer(invP), anyBlk=blk.blocked||proBlk;
    var tInfo=inviteTravelInfo(invP,inv.clubId,inv.tv), tv=tInfo.cost;
    var exp=inv.expires||addDays(m.date,30);
    var ic=CLUBS[inv.clubId], ilg=ic?leagueOfClub(inv.clubId):null;
    var ilgTxt=(ilg&&LEAGUES[ilg])?((leagueNationLabel(ilg)?leagueNationLabel(ilg)+' · ':'')+LEAGUES[ilg].name):'';
    h+='<div class="dealbox"><div class="kicker" style="margin-bottom:5px">입단 테스트 초청</div>';
    if(ic) h+='<div class="kv"><span class="k">초청 구단</span><span class="v">'+esc(ic.name)+(ilgTxt?' ('+esc(ilgTxt)+')':'')+'</span></div>';
    h+='<div class="kv"><span class="k">'+(tInfo.stayOnly?'예상 숙박비':'예상 출장비')+'</span><span class="v">'+won(tv)+(tInfo.stayOnly?' <span class="tag tag-green">체류 할인</span>':'')+'</span></div>';
    if(tInfo.stayOnly) h+='<div class="hint" style="margin:2px 0 4px;color:var(--field)">같은 나라 체류 중(2주 이내)이라 항공료 없이 숙박비만 차감됩니다.</div>';
    h+='<div class="kv"><span class="k">응답 기한</span><span class="v">'+dDot(exp)+'까지 (30일 이내)</span></div>';
    h+='<div class="kv"><span class="k">평가 기간</span><span class="v">출발 후 7일 뒤 결과</span></div>';
    h+='</div>';
    if(proBlk) h+='<div class="hint" style="color:var(--red);margin-bottom:8px">참가 불가: 이미 프로 구단('+esc(CLUBS[invP.clubId].name)+')에 소속된 선수입니다.</div>';
    else if(blk.blocked) h+='<div class="hint" style="color:var(--red);margin-bottom:8px">참가 불가: '+esc(blk.reason)+'</div>';
    h+='<div class="btnrow"><button class="btn btn-p" data-act="tinv" data-id="'+m.id+'" data-p="accept"'+(anyBlk?' disabled':'')+'>테스트 참가 확정 ('+won(tv)+')</button>'+
      '<button class="btn btn-d" data-act="tinv" data-id="'+m.id+'" data-p="decline">초청 거절</button></div>';
  } else if(m.invite&&m.invite.done){
    h+='<div class="hint">이 테스트 초청은 '+(m.invite.result==='accepted'?'참가 확정':(m.invite.result==='expired'?'30일 미응답으로 자동 취소(만료)':'거절'))+' 처리되었습니다.</div>';
  }
  if(m.deal&&!m.deal.done&&m.deal.testPass){
    h+='<div class="card" style="background:var(--field-soft);border-color:var(--field);margin:10px 0;text-align:center">'+
      '<div style="font-weight:800;font-size:13.5px;margin-bottom:7px">🎉 입단 테스트 합격 — 조건 협상</div>'+
      '<button class="btn btn-p" style="width:100%" data-act="dealopen" data-id="'+m.id+'">협상 테이블 열기 (주급·기간·수수료·옵션)</button></div>';
  }
  if(m.deal&&!m.deal.done){
    var d=m.deal, p=findPlayer(d.playerId), c=CLUBS[d.clubId];
    h+='<div class="dealbox"><div class="kicker" style="margin-bottom:5px">제시 조건</div>';
    h+='<div class="kv"><span class="k">대상</span><span class="v">'+esc(p?p.name:'-')+'</span></div>';
    h+='<div class="kv"><span class="k">구단</span><span class="v">'+esc(c?c.name:'-')+'</span></div>';
    if(d.kind==='loan'){
      h+='<div class="kv"><span class="k">조건</span><span class="v">임대 이적 (원소속팀 주급 승계)</span></div>';
    } else {
      if(d.transferFee>0) h+='<div class="kv"><span class="k">이적료</span><span class="v">'+won(d.transferFee)+'</span></div>';
      else h+='<div class="kv"><span class="k">이적료</span><span class="v">없음 (FA·테스트)</span></div>';
      h+='<div class="kv"><span class="k">주급</span><span class="v">'+wonW(d.salary)+'</span></div>';
    }
    h+='<div class="kv"><span class="k">'+(d.kind==='loan'?'임대 기간':'계약 기간')+'</span><span class="v">'+(d.years<1?Math.round(d.years*12)+'개월':d.years+'년')+'</span></div>';
    h+='<div class="kv"><span class="k">약속 입지</span><span class="v">'+esc(d.role||defaultRoleOf(p,c))+'</span></div>';
    h+='<div class="kv"><span class="k">수수료율</span><span class="v">'+(d.feeRate*100).toFixed(0)+'%</span></div>';
    h+='<div class="kv"><span class="k">예상 수수료</span><span class="v">'+won(Math.round(d.transferFee*0.06+d.salary*d.feeRate))+'</span></div>';
    h+='<div class="kv"><span class="k">구단 성격</span><span class="v">'+esc(d.personality)+'</span></div>';
    h+='<div class="kv"><span class="k">협상 인내심</span><span class="v">'+Math.round(d.patience)+' / 100</span></div>';
    h+='<div style="margin:2px 0 8px"><div class="bar"><i style="width:'+d.patience+'%;background:'+(d.patience>50?'var(--field)':(d.patience<25?'var(--red)':'var(--gold)'))+'"></i></div></div>';
    h+='</div>';
    if(d.note) h+='<div class="hint" style="margin-bottom:8px;color:var(--ink2)">'+esc(d.note)+'</div>';
    if(d.locked) h+='<div class="hint" style="margin-bottom:8px">구단이 추가 조건 인상을 거부했습니다.</div>';
    h+='<div class="btnrow"><button class="btn btn-p" data-act="dealopen" data-id="'+m.id+'">협상 화면 열기</button>'+
      '<button class="btn btn-o" data-act="deal" data-id="'+m.id+'" data-p="accept">조건 그대로 수락</button>'+
      '<button class="btn btn-d" data-act="deal" data-id="'+m.id+'" data-p="decline">거절</button></div>';
  } else if(m.deal&&m.deal.done){
    h+='<div class="hint">이 제안은 '+(m.deal.result==='accepted'?'수락':(m.deal.result==='failed'?'협상 결렬':(m.deal.result==='auto'?'자동 거절':'거절')))+' 처리되었습니다.</div>';
  }
  if(m.kind==='sms'&&!m.answered){
    h+='<div class="btnrow" style="margin-top:10px">'+
      '<button class="btn btn-p" data-act="sms" data-id="'+m.id+'" data-p="convince">설득하기</button>'+
      '<button class="btn btn-o" data-act="sms" data-id="'+m.id+'" data-p="move">이적 추진</button>'+
      '<button class="btn btn-o" data-act="sms" data-id="'+m.id+'" data-p="raise">연봉 협상</button>'+
      '<button class="btn btn-d" data-act="sms" data-id="'+m.id+'" data-p="ignore">무시</button></div>';
  }
  if(m.kind==='agency'&&!m.answered){
    h+='<div class="hint" style="margin-top:8px">전속 계약 만료 전에 재계약하면 소속을 지킬 수 있습니다.</div>';
    h+='<div class="btnrow" style="margin-top:6px"><button class="btn btn-g" data-act="agencyopen" data-id="'+m.playerId+'">에이전시 전속 재계약</button></div>';
  }
  if(m.kind==='rival'&&!m.resolved){
    h+='<div class="hint" style="margin-top:8px">기한: '+dDot(m.resolveBy||G.date)+'까지 응답하지 않으면 선수를 잃을 수 있습니다.</div>';
    h+='<div class="btnrow" style="margin-top:6px">'+
      '<button class="btn btn-p" data-act="rival" data-id="'+m.id+'" data-p="meet">신뢰 다지기 (300만)</button>'+
      '<button class="btn btn-o" data-act="rival" data-id="'+m.id+'" data-p="renew">재계약 추진</button>'+
      '<button class="btn btn-d" data-act="rival" data-id="'+m.id+'" data-p="ignore">무시</button></div>';
  }
  h+='</div></div>';
  return h;
}

function sheetDeal(id){
  var m=findMail(id); if(!m||!m.deal) return '';
  var d=m.deal, p=findPlayer(d.playerId), c=CLUBS[d.clubId];
  if(!p||!c) return '';
  var ws=weekOf(d.baseSalary||d.salary||estSalary(p.ovr,c.id));
  if(!d.salary||d.salary<=0) d.salary=estSalary(p.ovr,c.id);
  if(!d.baseSalary||d.baseSalary<=0) d.baseSalary=d.salary;
  if(typeof d.patience!=='number'||isNaN(d.patience)) d.patience=65;
  if(!d.personality) d.personality=clubPersonality(c.id);
  var sMin=Math.max(10000,Math.round(ws*0.75/10000)*10000);
  var sMax=Math.max(sMin+100000,Math.round(ws*1.7/10000)*10000);
  var fMin=Math.round((d.baseTransfer||0)*0.6/10000000)*10000000;
  var fMax=Math.max(fMin,Math.round((d.baseTransfer||0)*1.8/10000000)*10000000);
  var h='<div class="sheet">'+sheetBar('협상 테이블')+
    '<div class="sheet-hd" style="margin-bottom:8px">'+
      '<div style="flex:1;min-width:0"><div class="sheet-name" style="font-size:18px">'+esc(p.name)+' <button class="btn btn-sm btn-o" style="margin-left:6px;vertical-align:middle" data-act="popen" data-id="'+p.id+'">선수 카드</button></div>'+
      '<div class="sheet-meta">'+esc(c.name)+' · '+esc(leagueLabel(c.id))+' · '+p.age+'세 '+dispPos(p.pos)+'</div></div>'+
      '<div class="tag '+(d.personality==='강경'?'tag-red':(d.personality==='급함'?'tag-gold':'tag-blue'))+'">'+esc(d.personality)+'</div>'+
    '</div>';
  h+='<div class="kv"><span class="k">협상 인내심</span><span class="v">'+Math.round(d.patience)+' / 100</span></div>'+
     '<div style="margin:2px 0 12px"><div class="bar"><i style="width:'+d.patience+'%;background:'+(d.patience>50?'var(--field)':(d.patience<25?'var(--red)':'var(--gold)'))+'"></i></div></div>';
  h+='<div class="hint" style="margin-bottom:10px">구단 성격: '+(d.personality==='강경'?'강경 — 요구를 낮춰야 통합니다. 인내심이 짧습니다.':(d.personality==='급함'?'급함 — 시간이 없습니다. 높은 요구에 바로 반응하지만 금방 지칩니다.':'유연 — 협상 여지가 큽니다. 대화로 풀어가세요.'))+'</div>';
  if(d.kind==='loan'){
    h+='<div class="fld"><label>임대 주급 <span class="mono" style="color:var(--muted);font-size:12px">(원 소속팀 계약 유지)</span></label>'+
       '<input type="range" id="ndSalary" min="'+sMin+'" max="'+sMax+'" step="10000" value="'+weekOf(d.salary)+'" style="display:none"></div>';
  } else {
    h+='<div class="fld"><label>주급 <span id="ndSalaryV" class="mono">'+wonW(d.salary)+'</span></label>'+
       '<input type="range" id="ndSalary" min="'+sMin+'" max="'+sMax+'" step="10000" value="'+weekOf(d.salary)+'"></div>';
  }
  if(d.baseTransfer>0){
    h+='<div class="fld"><label>이적료 <span id="ndTransferV" class="mono">'+won(d.transferFee)+'</span></label>'+
       '<input type="range" id="ndTransfer" min="'+fMin+'" max="'+fMax+'" step="10000000" value="'+d.transferFee+'"></div>';
  } else {
    h+='<input type="range" id="ndTransfer" min="0" max="0" step="1" value="0" style="display:none">';
  }
  var durTxt=d.years<1?Math.round(d.years*12)+'개월':d.years+'년';
  var baseDurTxt=d.baseYears?(d.baseYears<1?Math.round(d.baseYears*12)+'개월':d.baseYears+'년'):durTxt;
  var yMin=d.kind==='loan'?'0.5':'1', yMax=d.kind==='loan'?'1':'5', yStep=d.kind==='loan'?'0.5':'1';
  h+='<div class="fld"><label>'+(d.kind==='loan'?'임대 기간':'계약 기간')+' <span id="ndYearsV" class="mono">'+durTxt+'</span></label>'+
     '<input type="range" id="ndYears" min="'+yMin+'" max="'+yMax+'" step="'+yStep+'" value="'+d.years+'"></div>';
  var curRole=d.role||defaultRoleOf(p,c), bRole=d.baseRole||defaultRoleOf(p,c);
  h+='<div class="fld"><label>약속 입지 <span id="ndRoleV" class="mono">'+esc(curRole)+'</span></label><select id="ndRole">';
  for(var ri=ROLES.length-1;ri>=0;ri--){
    h+='<option value="'+ROLES[ri]+'" '+(curRole===ROLES[ri]?'selected':'')+'>'+ROLES[ri]+'</option>';
  }
  h+='</select></div>';
  h+='<div class="fld"><label>에이전시 수수료 <span id="ndFeeV" class="mono">'+(d.fee*100).toFixed(1)+'%</span></label>'+
     '<input type="range" id="ndFee" min="3" max="12" step="0.5" value="'+(d.fee*100)+'"></div>';
  if(d.kind!=='loan'){
    h+='<div class="fld"><label>옵션</label>'+
       '<label style="display:flex;gap:7px;align-items:center;font-size:12.5px;margin-bottom:6px;font-weight:600;letter-spacing:0"><input type="checkbox" id="ndBonus" '+(d.options&&d.options.bonus?'checked':'')+' style="width:auto"> 출전 수당</label>'+
       '<label style="display:flex;gap:7px;align-items:center;font-size:12.5px;margin-bottom:6px;font-weight:600;letter-spacing:0"><input type="checkbox" id="ndBuyout" '+(d.options&&d.options.buyout?'checked':'')+' style="width:auto"> 바이아웃 조항</label>'+
       '<label style="display:flex;gap:7px;align-items:center;font-size:12.5px;font-weight:600;letter-spacing:0"><input type="checkbox" id="ndRelease" '+(d.options&&d.options.release?'checked':'')+' style="width:auto"> 방출 조항</label></div>';
  }
  var firstOfferText = d.kind==='loan'
    ? ('임대 '+baseDurTxt+' · '+esc(bRole)+' (주급·조항 원소속팀 기준)')
    : ('주급 '+wonWS(d.baseSalary)+' · '+(d.baseTransfer>0?wonS(d.baseTransfer)+' 이적료 · ':'')+baseDurTxt+' · '+esc(bRole));
  h+='<div class="dealbox" style="margin:6px 0 10px"><div class="kv"><span class="k">구단 최초 제시</span><span class="v">'+firstOfferText+'</span></div>'+
     '<div class="kv"><span class="k">관계도</span><span class="v">'+Math.round(clubTrust(c.id))+' / 100</span></div>'+
     '<div class="kv"><span class="k">예상 성사</span><span class="v" id="dealPreview">—</span></div></div>';
  if(d.note) h+='<div class="hint" style="margin-bottom:10px">'+esc(d.note)+'</div>';
  h+='<div class="btnrow"><button class="btn btn-p" data-act="submitOffer" data-id="'+m.id+'">조건 제시</button>'+
     '<button class="btn btn-o" data-act="close">닫기</button></div>';
  h+='<div class="hint" style="margin-top:8px">요구가 클수록 인내심이 빨리 닳습니다. 인내심이 0이 되면 협상이 결렬됩니다.</div>';
  h+='</div>';
  return h;
}
function updateDealPreview(mid){
  var m=findMail(mid); if(!m||!m.deal) return;
  var d=m.deal, p=findPlayer(d.playerId), c=CLUBS[d.clubId];
  var sEl=$('ndSalary'), yEl=$('ndYears'), fEl=$('ndFee'), tEl=$('ndTransfer'), rEl=$('ndRole');
  var el=$('dealPreview'); if(!el) return;
  var ask={salary:(d.kind==='loan'?d.salary:(sEl?(+sEl.value*52):d.salary)), years:yEl?+yEl.value:d.years, fee:(fEl?+fEl.value:d.fee*100)/100,
    transferFee:(d.kind==='loan'?0:(tEl?+tEl.value:d.transferFee)),
    role:rEl?rEl.value:(d.role||defaultRoleOf(p,c)),
    bonus:(d.kind==='loan'?false:!!($('ndBonus')&&$('ndBonus').checked)), buyout:(d.kind==='loan'?false:!!($('ndBuyout')&&$('ndBuyout').checked)),
    release:(d.kind==='loan'?false:!!($('ndRelease')&&$('ndRelease').checked))};
  var ev=evaluateOffer(d,p,c,ask);
  var margin=ev.limit-ev.cost;
  el.textContent = margin>8?'높음':(margin>0?'보통':(margin>-10?'낮음':'거절 확실'));
  el.style.color = margin>8?'var(--field)':(margin>0?'var(--gold)':(margin>-10?'var(--red)':'var(--red)'));
  var s1=$('ndSalaryV'), s2=$('ndYearsV'), s3=$('ndFeeV'), s4=$('ndTransferV'), s5=$('ndRoleV');
  if(s1) s1.textContent=wonW(ask.salary);
  if(s2) s2.textContent=ask.years<1?Math.round(ask.years*12)+'개월':ask.years+'년';
  if(s3) s3.textContent=(ask.fee*100).toFixed(1)+'%';
  if(s4) s4.textContent=won(ask.transferFee);
  if(s5) s5.textContent=ask.role;
}

function leagueOptions(){
  var out='<option value="__trust__">🤝 내 친화도 있는 팀 (친화도 순)</option>', ri, i, lg, R, body;
  for(ri=0;ri<REGIONS.length;ri++){
    R=REGIONS[ri]; body='';
    for(i=0;i<LEAGUE_ORDER.length;i++){
      lg=LEAGUE_ORDER[i];
      if(regionOfLeague(lg)!==R.id) continue;
      if(isSchoolLeague(lg)) continue;
      body+='<option value="'+lg+'">'+esc(LEAGUES[lg].name)+'</option>';
    }
    if(!body) continue;
    out+='<optgroup label="'+R.flag+' '+esc(R.name)+'">'+body+'</optgroup>';
  }
  return out;
}
function refreshClubSelect(){
  var lsel=$('cfLeague'), csel=$('cfClub');
  if(!lsel||!csel) return;
  var lg=lsel.value, ids, k;
  if(lg==='__trust__'){
    var arr=[];
    for(k in G.trust.clubs){
      if(!has(G.trust.clubs,k)||!CLUBS[k]||isSchoolClub(k)) continue;
      var tv=Math.round(G.trust.clubs[k]||0);
      if(tv>50) arr.push([k,tv]);
    }
    arr.sort(function(a,b){ return b[1]-a[1]; });
    ids=arr.map(function(x){ return x[0]; });
  } else {
    ids=(G.members[lg]||[]).slice();
  }
  ids=ids.filter(function(cid){ return !isMilitaryClub(cid); });
  var plEl=$('cfPlayer'), curP=plEl?findPlayer(plEl.value):null;
  if(lg==='__trust__'&&!ids.length){
    csel.innerHTML='<option value="">친화도 50 초과 구단이 아직 없습니다</option>';
  } else {
    csel.innerHTML=ids.map(function(c){
      var tr=Math.round(G.trust.clubs[c]||0);
      var lgN=(lg==='__trust__'&&LEAGUES[leagueOfClub(c)])?(' · '+LEAGUES[leagueOfClub(c)].name):'';
      var trT=tr>50?(' (친화도 +'+tr+lgN+')'):'';
      return '<option value="'+c+'">'+esc(CLUBS[c].name+trT)+'</option>';
    }).join('');
  }
  var ml=$('cfMultiList');
  if(ml){
    if(lg==='__trust__'&&!ids.length){
      ml.innerHTML='<div class="hint" style="padding:8px">친화도 50 초과 구단이 아직 없습니다.</div>';
    } else {
      ml.innerHTML=ids.map(function(c){
        var same=!!(curP&&curP.clubId===c);
        var tr=Math.round(G.trust.clubs[c]||0);
        var lgN=(lg==='__trust__'&&LEAGUES[leagueOfClub(c)])?(' · '+LEAGUES[leagueOfClub(c)].name):'';
        var trT=tr>50?(' (🤝+'+tr+lgN+')'):'';
        return '<label class="multi-item'+(same?' dis':'')+'"><input type="checkbox" value="'+c+'"'+(same?' disabled':'')+'><span>'+esc(CLUBS[c].name+trT)+(same?' (소속)':'')+'</span></label>';
      }).join('');
    }
  }
  refreshComposeLock();
}
function selectedMultiClubs(){
  var boxes=document.querySelectorAll('#cfMultiList input[type="checkbox"]:checked'), out=[], i;
  for(i=0;i<boxes.length;i++) out.push(boxes[i].value);
  return out;
}
function refreshComposeLock(){
  var csel=$('cfClub'), tEl=$('cfTravel'), plEl=$('cfPlayer'), kdEl=$('cfKind'), sendEl=$('cfSend'), cntEl=$('cfMultiCnt');
  if(!csel) return;
  var curP=plEl?findPlayer(plEl.value):null;
  var kd=kdEl?kdEl.value:'test';
  var mIds=selectedMultiClubs();
  if(cntEl) cntEl.textContent=mIds.length?('선택 '+mIds.length+'곳'):'단일 구단 모드';
  var proTestBlk=!!(kd==='test'&&curP&&isProClubPlayer(curP));
  var blocked=proTestBlk;
  if(!proTestBlk){
    if(mIds.length){
      var okAny=false;
      for(var i=0;i<mIds.length;i++){
        if(!(curP&&curP.clubId===mIds[i])&&(kd==='test'||!curP||canMovePlayer(curP,mIds[i]))){ okAny=true; break; }
      }
      blocked=!okAny;
    } else {
      blocked=!!(kd!=='test'&&curP&&!canMovePlayer(curP,csel.value));
    }
  }
  var moveLocked=!!(curP&&(curP.pendingMove||curP.bosmanDeal));
  if(tEl){
    if(moveLocked){
      tEl.textContent='이미 새 구단 합류가 확정된 선수입니다. 합류 전까지 추가 제안을 보낼 수 없습니다.';
    } else if(proTestBlk){
      tEl.textContent='이미 프로 구단('+CLUBS[curP.clubId].name+') 소속 선수는 입단 테스트를 보낼 수 없습니다. 이적·임대 제안을 선택해 주세요.';
    } else if(mIds.length){
      tEl.textContent=blocked
        ?'선택한 구단 중 마감 중인 곳은 사전 합의로 진행됩니다 (합의 시 개장일 자동 합류).'
        :'선택한 '+mIds.length+'개 구단에 구단별 맞춤 본문으로 일괄 발송합니다 (테스트 출장비는 수락 후 출발 시 차감).';
    } else if(blocked) tEl.textContent='이적시장 마감 — 지금 합의 시 다음 개장일('+dDot(windowInfoFor(csel.value).next||G.date)+')에 자동 합류합니다.';
    else tEl.textContent='예상 출장비(테스트 수락 후 출발 시 차감): '+won(travelCost(csel.value));
  }
  if(sendEl){
    sendEl.disabled=!!(moveLocked||proTestBlk);
    sendEl.textContent=mIds.length?(mIds.length+'개 구단에 일괄 발송'):'메일 발송';
  }
}
function sheetCompose(){
  var players=[], i, p, html='';
  for(i=0;i<G.players.length;i++) players.push(G.players[i]);
  var opts=players.map(function(x){
    return '<option value="'+x.id+'">'+esc(x.name)+' ('+esc(pMeta(x))+')'+(x.clubId?' · '+esc(CLUBS[x.clubId].name):' · FA')+'</option>';
  }).join('');
  html+='<div class="sheet">'+sheetBar('제안 메일 작성');
  if(!players.length){ html+='<div class="empty">소속 선수가 없습니다.</div></div>'; return html; }
  html+='<div class="fld"><label>대상 선수</label><select id="cfPlayer">'+opts+'</select></div>';
  html+='<div class="fld"><label>리그</label><select id="cfLeague">'+leagueOptions()+'</select></div>';
  html+='<div class="fld"><label>제안 구단</label><select id="cfClub"></select></div>';
  html+='<div class="multi-box" id="cfMultiWrap"><div class="multi-hd"><span id="cfMultiCnt">단일 구단 모드</span><div class="multi-btns"><button type="button" data-act="mcheckAll">리그 전체 선택</button><button type="button" data-act="mcheckNone">해제</button></div></div><div class="multi-list" id="cfMultiList"></div></div>';
  html+='<div class="hint" id="cfTravel" style="margin:-4px 0 10px">예상 출장비: —</div>';
  html+='<div class="hint" id="cfNews" style="margin:-6px 0 10px"></div>';
  html+='<div class="fld"><label>제안 종류</label><select id="cfKind">'+
    '<option value="test">입단 테스트 제안</option><option value="transfer">이적 영입 제안</option><option value="loan">임대 이적 제안</option><option value="bosman">🤝 보스만 사전 계약 (만료 6개월 내)</option></select></div>';
  html+='<div class="fld"><label>동반 제안 (끼워팔기)</label><select id="cfPartner">'+partnerOptions(players[0]?players[0].id:'')+'</select></div>';
  html+='<div class="hint" style="margin:-4px 0 10px">동반 선수를 고르면 두 선수를 묶어 제안합니다. 유스·고교·대학·저OVR 유망주를 붙이면 구단이 패키지로 검토합니다. [선택 안 함]은 기존 1명 제안과 같습니다.</div>';
  html+='<div class="fld"><label>협상 톤</label><div class="tone" id="cfTone">'+
    '<button data-act="tone" data-id="polite" class="'+(UI.tone==='polite'?'on':'')+'">정중하게</button>'+
    '<button data-act="tone" data-id="bold" class="'+(UI.tone==='bold'?'on':'')+'">적극적으로</button>'+
    '<button data-act="tone" data-id="pressing" class="'+(UI.tone==='pressing'?'on':'')+'">압박해서</button></div></div>';
  html+='<div class="fld"><label>메일 본문</label><textarea id="cfBody"></textarea></div>';
  html+='<div class="hint" style="margin-bottom:9px">제안 메일은 전 세계 어느 프로 구단에나 보낼 수 있습니다. 입단 테스트 출장비는 구단이 수락한 뒤 실제 테스트에 참가할 때 차감됩니다.</div>';
  if(!anyWindowOpen()) html+='<div class="hint" style="color:var(--amber);margin-bottom:9px">이적시장 마감 기간입니다. 지금 이적·임대 제안을 보내 합의하면 다음 개장일('+dDot(windowInfo().next||G.date)+')에 자동 합류합니다.</div>';
  html+='<button class="btn btn-p" id="cfSend" style="width:100%" data-act="msend">메일 발송</button></div>';
  return html;
}
function curCompose(){
  var pl=$('cfPlayer'), cl=$('cfClub'), kd=$('cfKind'), pt=$('cfPartner');
  return {playerId:pl?pl.value:(G.players[0]?G.players[0].id:''),clubId:cl?cl.value:'',kind:kd?kd.value:'test',tone:UI.tone,
    partnerId:pt?pt.value:''};
}
function partnerOptions(mainId){
  var out='<option value="">선택 안 함</option>', i, p;
  for(i=0;i<G.players.length;i++){
    p=G.players[i];
    if(p.id===mainId) continue;
    out+='<option value="'+p.id+'">'+esc(p.name)+' ('+esc(pMeta(p))+')</option>';
  }
  return out;
}
function draftTextFor(o){
  var p=findPlayer(o.playerId), c=CLUBS[o.clubId];
  if(!p||!c) return '';
  var kindTxt=o.kind==='test'?'입단 테스트':(o.kind==='loan'?'임대 영입':'영입');
  var head=o.tone==='bold'?'확신을 갖고 연락드립니다.':(o.tone==='pressing'?'결정이 늦어지면 다른 구단이 먼저 움직입니다.':'바쁘신 중에 실례합니다.');
  var body=head+'\n\n'+c.name+' 단장님, '+G.agency.name+' '+repName()+'입니다.\n';
  body+='저희 소속 '+p.name+'('+p.age+'세, '+dispPos(p.pos)+') 선수를 '+kindTxt+' 제안드립니다.\n\n';
  var hs=p.history||[], curH=hs.length?hs[hs.length-1]:null, prevH=hs.length>1?hs[hs.length-2]:null;
  var curClub=p.clubId&&CLUBS[p.clubId]?CLUBS[p.clubId]:null;
  if(curClub){
    var curLg=leagueOfClub(p.clubId), lgNm=curLg&&LEAGUES[curLg]?LEAGUES[curLg].short:'';
    var roleTxt=(p.status==='아마추어')?'주축 유망주':(p.status||'로테이션');
    body+=curClub.name+(lgNm?'('+lgNm+')':'')+'에서 '+roleTxt+' 입지로 뛰고 있으며, ';
  } else if(curH){
    body+='직전 '+curH.club+(curH.league?'('+curH.league+')':'')+'에서 활약한 FA 선수로('+(curH.reason||'계약 만료')+'), ';
  }
  var refH=(curClub&&curH&&curH.apps>0)?curH:(prevH||curH);
  if(refH&&refH.apps>0){
    body+=refH.club+'('+refH.years+')에서 '+refH.apps+'경기 '+(p.pos==='GK'?((refH.cs||0)+'무실점 '+(refH.sv||0)+'선방'):(refH.goals+'골 '+refH.asts+'도움'))+'을 기록했습니다.\n';
  } else {
    body+='성장 잠재력이 높은 선수입니다.\n';
  }
  var proLgs=[], seenLg={}, hi, hl;
  for(hi=0;hi<hs.length;hi++){
    hl=hs[hi].league||'';
    if(!hl||/고교|대학/.test(hl)||seenLg[hl]) continue;
    seenLg[hl]=1; proLgs.push(hl);
  }
  if(proLgs.length>=2||(proLgs.length>=1&&hs.length>=3)){
    body+='이전에는 '+proLgs.slice(0,3).join('·')+' 등 여러 리그 무대에서 활약하며 풍부한 실전 경험을 쌓았습니다.\n';
  }
  var tgtLgId=leagueOfClub(c.id), tgtLgShort=tgtLgId&&LEAGUES[tgtLgId]?LEAGUES[tgtLgId].short:'';
  if(tgtLgShort&&seenLg[tgtLgShort]&&(!curClub||leagueOfClub(p.clubId)!==tgtLgId)){
    body+='이미 '+tgtLgShort+' 무대 경험이 있어 구단 전술과 리그 환경에 빠르게 적응할 수 있습니다.\n';
  }
  if(p.s&&p.s.app>0){
    body+='이번 시즌에도 '+p.s.app+'경기 '+(p.pos==='GK'?((p.s.cs||0)+'무실점 '+(p.s.sv||0)+'선방'):(p.s.goal+'골 '+p.s.ast+'도움'))+'(평균 평점 '+avgRating(p)+')을 기록 중이며, 시장가치는 '+won(p.value)+' 수준입니다.\n';
  } else {
    body+='현재 시장가치는 '+won(p.value)+' 수준으로 평가됩니다.\n';
  }
  if(o.kind==='transfer'&&p.clubId&&!isSchoolClub(p.clubId)) body+='원소속 '+CLUBS[p.clubId].name+'과 이적료 협의는 저희가 진행하겠습니다.\n';
  if(o.kind==='loan'&&p.clubId&&!isSchoolClub(p.clubId)) body+='원소속 '+CLUBS[p.clubId].name+'의 승인은 저희가 조율하겠습니다.\n';
  body+='\n검토 부탁드립니다.\n\n'+G.agency.name+' '+repName();
  return body;
}
function draftText(){
  return draftTextFor(curCompose());
}
function sheetConfirm(){
  var s=UI.sheet;
  return '<div class="sheet">'+sheetBar('확인')+
    '<h2>'+esc(s.title||'')+'</h2><div class="hint" style="margin-bottom:14px">'+esc(s.text||'')+'</div>'+
    '<div class="btnrow"><button class="btn btn-o" data-act="close">취소</button>'+
    '<button class="btn '+(s.danger?'btn-d':'btn-p')+'" data-act="confirmYes">'+esc(s.yesLabel||'확인')+'</button></div></div>';
}
function sheetArticle(id){
  var a=null,i;
  for(i=0;i<G.news.length;i++) if(G.news[i].id===id) a=G.news[i];
  if(!a) return '';
  var cls=a.cls||'broad';
  var h='<div class="sheet">'+sheetBar('기사')+'<article class="art '+cls+'" style="box-shadow:none;border:0;padding:0">';
  if(a.badge) h+='<span class="stamp">'+esc(a.badge)+'</span>';
  else if(cls==='tab') h+='<span class="stamp">속보</span>';
  h+='<div class="art-mast"><em>'+esc(a.media)+'</em><span>'+(a.houseName?esc(a.houseName)+' · ':'')+dDot(a.date)+'</span></div>';
  h+='<h3 style="font-size:'+(cls==='wire'?'17px':'23px')+'">'+esc(a.headline)+'</h3>';
  h+='<div class="deck">'+esc(a.deck)+'</div>';
  h+='<div class="byline">'+esc(a.reporter)+(a.house==='official'?'':' 기자')+' · '+esc(a.mast)+(a.credit?' · '+esc(a.credit):'')+'</div>';
  if(a.summary&&a.summary.length) h+='<div class="sumbox"><b>핵심 요악</b><ul class="sumlist">'+a.summary.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></div>';
  if(a.table&&a.table.rows&&a.table.rows.length){
    h+='<div class="qatable"><div class="qt-title">'+esc(a.table.title||'기록')+'</div><table><thead><tr>'+a.table.head.map(function(x){return '<th>'+esc(x)+'</th>';}).join('')+'</tr></thead><tbody>'+
      a.table.rows.map(function(r){return '<tr>'+r.map(function(v){return '<td>'+esc(v)+'</td>';}).join('')+'</tr>';}).join('')+'</tbody></table></div>';
  }
  if(a.quotes&&a.quotes.length){
    h+='<div class="quotes">'+a.quotes.map(function(q){return '<blockquote>'+esc(q.text)+'<cite>— '+esc(q.by)+'</cite></blockquote>';}).join('')+'</div>';
  }
  if(a.qa&&a.qa.length){
    h+='<div class="qabox">'+a.qa.map(function(q){return '<div class="qa-q">“'+esc(q[0])+'”</div><div class="qa-a">'+esc(q[1])+'</div>';}).join('')+'</div>';
  }
  if(a.stats&&a.stats.length){
    h+='<div class="statline">'+a.stats.map(function(s){return '<div><b>'+esc(s.v)+'</b><span>'+esc(s.k)+'</span></div>';}).join('')+'</div>';
  }
  h+='<div class="body">';
  for(i=0;i<a.paras.length;i++) h+='<p>'+esc(a.paras[i])+'</p>';
  h+='</div>';
  if(a.seal) h+='<div class="seal">'+esc(a.seal)+'<br>에이전시</div>';
  h+='</article></div>';
  return h;
}
function sheetDigest(){
  var t=G.tick||{matches:[],mails:[],news:[],events:[]};
  var h='<div class="sheet">'+sheetBar('진행 결과 · '+dDot(G.date));
  h+='<h2>'+dKo(G.date)+'</h2>';
  if(t.matches.length){
    h+='<div class="kicker" style="margin:8px 0 5px">우리 선수 경기</div>';
    var grp={}, grpOrder=[];
    for(var i=0;i<t.matches.length;i++){
      var m=t.matches[i];
      var gk=(m.club||'_')+'|'+(m.opp||'_')+'|'+m.gf+'-'+m.ga+'|'+(m.comp||'');
      if(!grp[gk]){ grp[gk]={club:m.club,opp:m.opp,comp:m.comp,gf:m.gf,ga:m.ga,list:[]}; grpOrder.push(gk); }
      grp[gk].list.push(m);
    }
    for(var gi=0;gi<grpOrder.length;gi++){
      var g=grp[grpOrder[gi]];
      var mc=g.club&&CLUBS[g.club]?CLUBS[g.club]:null;
      var mlg=mc?leagueOfClub(g.club):null;
      var isLgComp=!g.comp||(mc&&g.comp===mc.leagueName)||(LEAGUES[mlg]&&g.comp===LEAGUES[mlg].name);
      var natLb=isLgComp?((mlg&&leagueNationLabel(mlg))?leagueNationLabel(mlg):(g.comp||'')):(g.comp||'');
      var opp=g.opp&&CLUBS[g.opp]?CLUBS[g.opp].name:'상대';
      var res=g.gf>g.ga?'승':(g.gf<g.ga?'패':'무');
      h+='<div class="card" style="padding:9px;margin-bottom:6px">'+
        '<div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline">'+
        '<b style="font-size:13px">'+(mc?esc(mc.name):'소속팀')+' vs '+esc(opp)+'</b>'+
        '<span class="mono" style="font-size:13px;white-space:nowrap">'+g.gf+'-'+g.ga+' '+res+'</span></div>'+
        (natLb?'<div class="hint" style="margin-bottom:5px">'+esc(natLb)+'</div>':'');
      for(var mi=0;mi<g.list.length;mi++){
        var pm=g.list[mi];
        var pmPl=pm.pos?pm:(pm.playerId?byId(pm.playerId):null);
        var pmIsGk=!!(pmPl&&pmPl.pos==='GK');
        var detail=pm.min>0
          ?((pm.start?'선발':'교체')+' '+pm.min+'분 · '+(pmIsGk?(pm.cs+'무실점 '+(pm.sv||0)+'선방'):(pm.goal+'골 '+pm.ast+'도움'))+' · 평점 '+pm.rating)
          :(pm.injured?'🩹 부상 결장 ('+pm.injured+'일 남음)':'결장 (벤치 대기)');
        h+='<div style="font-size:12px;padding:3px 0;'+(mi>0?'border-top:1px dashed var(--line2);':'')+'"><b style="color:var(--ink)">'+esc(pm.name)+'</b> · <span class="hint" style="display:inline">'+detail+'</span></div>';
      }
      h+='</div>';
    }
  }
  if(t.events.length){
    h+='<div class="kicker" style="margin:10px 0 5px">주요 소식</div><ul class="brief">';
    var seen={}, shownE=0;
    for(var e=0;e<t.events.length&&shownE<12;e++){
      if(seen[t.events[e]]) continue; seen[t.events[e]]=1; shownE++;
      h+='<li><span class="ic">•</span><span class="tx">'+esc(t.events[e])+'</span></li>';
    }
    h+='</ul>';
  }
  if(t.mails.length){
    h+='<div class="kicker" style="margin:10px 0 5px">새 메일 '+t.mails.length+'건</div>';
    for(var q=0;q<Math.min(4,t.mails.length);q++) h+='<div class="hint" style="padding:4px 0;border-bottom:1px dashed var(--line2)">'+esc(t.mails[q].from)+' — '+esc(t.mails[q].subject)+'</div>';
  }
  if(t.news.length){
    h+='<div class="kicker" style="margin:10px 0 5px">발행 기사 '+t.news.length+'건</div>';
    for(var w=0;w<Math.min(5,t.news.length);w++) h+='<div class="hint" style="padding:4px 0;border-bottom:1px dashed var(--line2)">'+esc(t.news[w].headline)+'</div>';
  }
  if(!t.matches.length&&!t.events.length&&!t.mails.length&&!t.news.length) h+='<div class="empty">특별한 소식이 없습니다.</div>';
  h+='<div class="btnrow" style="margin-top:14px"><button class="btn btn-o" data-act="close">닫기</button>'+
    '<button class="btn btn-p" data-act="tab" data-id="news">신문 보기</button></div></div>';
  return h;
}
function infoSheet(){
  var s=UI.sheet;
  return '<div class="sheet">'+sheetBar(s.title||'안내')+'<h2>'+esc(s.title||'')+'</h2>'+
    '<div class="hint" style="margin-bottom:14px;white-space:pre-wrap">'+esc(s.text||'')+'</div>'+
    '<button class="btn btn-p" style="width:100%" data-act="close">확인</button></div>';
}
