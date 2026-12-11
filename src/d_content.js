/* =========================================================
   NEWSPAPER — 기사 생성 (7종 이상 양식)
   ========================================================= */
function bylineFor(keys){
  var pool=[],i;
  for(i=0;i<REPORTERS.length;i++) if(keys.indexOf(REPORTERS[i].media)>=0) pool.push(REPORTERS[i]);
  if(!pool.length) pool=REPORTERS;
  return pick(pool);
}
function mediaForClub(cid){
  var c=CLUBS[cid]||{nat:'KR'};
  if(c.nat==='JP') return bylineFor(['jsoccer','asia','pitch']);
  if(c.nat==='EXT') return bylineFor(['asia','pitch','lab']);
  return bylineFor(['daily','ksports','pitch']);
}
function natName(id){return natById(id).name;}
function pLabel(p){return p.name+' ('+(p.age)+'세, '+dispPos(p.pos)+')';}

var QUOTE_GOOD=[
  '"즉시 전력감이다. 몸싸움과 판단이 리그 수준에 이미 올라와 있다."',
  '"훈련 태도가 남다르다. 감독이 가장 좋아하는 유형이다."',
  '"계약 조건보다 팀을 먼저 본 선수다. 그게 더 값지다."'
];
var QUOTE_BAD=[
  '"기량은 있지만 아직 리그 속도에 적응이 필요하다."',
  '"몸 상태가 들쭉날쭉하다. 꾸준함이 과제다."'
];

function mkArt(o){
  var a={id:'a'+(G.nid++),date:G.date,type:o.type,cls:o.cls||'broad',media:o.media||'일간풋볼',
    mast:o.mast||'일간풋볼',reporter:o.reporter||'김도현',kicker:o.kicker||'',
    headline:o.headline||'',deck:o.deck||'',paras:o.paras||[],stats:o.stats||[],
    playerId:o.playerId||null,clubId:o.clubId||null,read:false,seal:o.seal||null,
    house:o.house||null,houseName:'',badge:o.badge||'',summary:o.summary||null,
    quotes:o.quotes||null,qa:o.qa||null,table:o.table||null,credit:o.credit||'',
    needPos:o.needPos||null};
  return a;
}

/* ================= 매체별 기사 양식 ================= */
var GOSSIP_LINES=[
 '"아직 공식 접촉은 없지만, 상황을 지켜보는 구단이 두 곳 정도 있다."',
 '"금액보다 출전 시간을 더 중요하게 본다더라."',
 '"에이전트 쪽에서 먼저 움직였다는 이야기가 돈다."',
 '"구단 내부에서도 의견이 갈린다. 전력진은 반대, 프런트는 긍정적이다."',
 '"선수 본인은 조용히 넘기고 싶어 한다."',
 '"다음 이적시장까지 기다릴 수도 있다는 말이 나온다."',
 '"수수료 이야기가 나오면서 협상이 한 번 끊였다."',
 '"현지 스카우트가 최근 경기를 직접 보러 왔다."'
];
var COLUMN_LINES=[
 '"좋은 계약은 숫자가 아니라 선수의 다음 3년을 바꾸는 결정이다."',
 '"시장은 늘 급하지만, 에이전트가 급해지면 선수가 손해를 본다."',
 '"이적은 이벤트가 아니라 커리어의 한 구간이다."',
 '"작은 사무소의 무기는 결국 정보와 신뢰다."'
];
var WIRE_LINES=[
 '"현지 매체는 한국 시장에서 검증된 선수를 주목하고 있다고 전했다."',
 '"한 구단 관계자는 아직 지켜보는 단계라고 말을 아렸다."',
 '"현지 팬들 사이에서는 이미 이름이 오르내리고 있다."'
];
function houseFor(type,o){
  var r=Math.random();
  if(type==='feature'&&o.topic==='summerFA') return 'tab';
  if(type==='rumor'||type==='poach'||type==='request') return 'gossip';
  if(type==='slump') return r<0.5?'gossip':'tab';
  if(type==='transfer'||type==='debut'||type==='loan') return r<0.28?'official':(r<0.62?'tab':(r<0.86?'straight':'wire'));
  if(type==='renew') return r<0.4?'official':(r<0.75?'straight':'tab');
  if(type==='release') return r<0.5?'official':'straight';
  if(type==='agency_break') return r<0.5?'wire':'gossip';
  if(type==='performance'||type==='hattrick') return r<0.45?'mag':(r<0.8?'tab':'straight');
  if(type==='roundup'||type==='award') return r<0.7?'mag':(r<0.9?'straight':'tab');
  if(type==='sign') return r<0.4?'qa':(r<0.72?'column':'straight');
  if(type==='season'||type==='acl'||type==='winter'||type==='playoff'||type==='playoff_detail'||type==='relegation') return r<0.55?'wire':'straight';
  if(type==='need') return r<0.55?'tab':(r<0.85?'straight':'gossip');
  if(type==='captain') return r<0.6?'straight':'tab';
  if(type==='feature') return 'column';
  return 'straight';
}
function tabSummary(a,type,o,p){
  var out=[];
  if(type==='transfer'||type==='debut'||type==='loan'){
    out.push('이적료 '+(o.fee>0?won(o.fee):'없음'));
    out.push('주급 '+wonW(o.salary)+' · '+o.years+'년');
    out.push('에이전시 수수료 '+won(o.comm||0));
  } else if(type==='renew'){
    out.push('주급 '+wonW(o.salary)+' · '+o.years+'년 재계약');
    out.push('에이전시 수수료 '+won(o.comm||0));
  } else if(type==='performance'||type==='hattrick'){
    out.push((o.goals||0)+'골 '+(o.ast||0)+'도움 · 평점 '+(o.rating||'-'));
    out.push('상대 '+(o.opp&&CLUBS[o.opp]?CLUBS[o.opp].name:'상대')+' · '+(o.gf||0)+'-'+(o.ga||0));
  } else {
    out.push(a.deck);
  }
  return out;
}
function magTable(a,type,o,p){
  if(type==='roundup'&&o.matches&&o.matches.length){
    return {title:'라운드 기록',head:['선수','득점','도움','평점'],
      rows:o.matches.slice(0,6).map(function(m){return [m.name,m.goal,m.ast,m.rating];})};
  }
  if((type==='performance'||type==='hattrick')&&p){
    return {title:p.name+' 경기 기록',head:['항목','기록'],
      rows:[['득점',o.goals||0],['도움',o.ast||0],['평점',o.rating||'-'],['상대',o.opp&&CLUBS[o.opp]?CLUBS[o.opp].name:'상대']]};
  }
  if(type==='award'&&p){
    return {title:'시즌 지표',head:['항목','기록'],rows:[['출장',p.s.app],['골',p.s.goal],['도움',p.s.ast],['평균 평점',avgRating(p)]]};
  }
  if(p) return {title:'선수 지표',head:['항목','기록'],rows:[['나이',p.age],['능력치',p.ovr],['잠재력',p.pot],['시장가치',wonS(p.value)]]};
  return null;
}
function buildQA(a,type,o,p){
  var nm=p?p.name:repName(), club=(a.clubId&&CLUBS[a.clubId])?CLUBS[a.clubId].name:'';
  if(type==='sign'){
    return [['계약을 결심한 이유는?', nm+' 선수는 "이 대행사가 커리어를 어떻게 설계하는지 먼저 봤다"고 말했다.'],
      ['첫 목표는?', club?('"'+club+'에서 출전 시간을 먼저 확보하겠다"'):'"프로 무대에 서는 것부터 시작하겠다"'],
      ['에이전트에게 바라는 점은?', '"계약 숫자보다 제 성장을 먼저 봐 주셨으면 한다"']];
  }
  return [['이번 계약, 쉽지 않았나?', repName()+'는 "구단과 선수 사이 간극을 좁히는 데 시간이 걸렸다"고 말했다.'],
    ['가장 중요하게 본 조건은?', '"출전 기회와 성장 가능성이었다"'],
    ['앞으로의 계획은?', '"한국에서 기반을 다진 뒤 더 큰 무대로 넓히겠다"']];
}
function decorateArt(a,type,o){
  var house=houseFor(type,o), p=a.playerId?findPlayer(a.playerId):null, i;
  a.house=house;
  a.houseName=HOUSE_LABEL[house]||'';
  a.cls=house==='official'?'official':(house==='qa'?'qa':(house==='gossip'?'rum':(house==='column'?'col':(house==='straight'?'broad':house))));
  if(house==='official'){
    var cid=a.clubId||(p&&p.clubId)||null;
    a.media=(cid&&CLUBS[cid]?CLUBS[cid].name:G.agency.name)+' 구단 보도자료';
    a.mast=a.media;
    a.reporter='구단 홍보팀';
    a.seal='공식';
  } else {
    var pool=HOUSE_OUTLETS[house]||HOUSE_OUTLETS.straight;
    var mk=pick(pool), reps=[];
    for(i=0;i<REPORTERS.length;i++) if(REPORTERS[i].media===mk) reps.push(REPORTERS[i]);
    if(reps.length) a.reporter=pick(reps).name;
    a.media=MEDIA[mk].name; a.mast=MEDIA[mk].tag;
  }
  if(house==='tab'){ a.badge=pick(['단독','오피셜','속보','긴급']); a.summary=tabSummary(a,type,o,p); }
  if(house==='mag'){ a.table=magTable(a,type,o,p); }
  if(house==='wire'){ a.credit=pick(['런던','도쿄','마드리드','뮌헨','밀라노','리야드','파리','오사카'])+' 특파원 '+a.reporter; a.quotes=[{text:pick(WIRE_LINES),by:'현지 언론 보도'}]; }
  if(house==='gossip'){ a.quotes=[{text:pick(GOSSIP_LINES),by:'익명의 관계자'}]; }
  if(house==='column'){ a.quotes=[{text:pick(COLUMN_LINES),by:repName()}]; }
  if(house==='qa'){ a.qa=buildQA(a,type,o,p); }
  return a;
}
function pressMediaFor(cid){
  var c=CLUBS[cid];
  if(!c) return pick(['일간풋볼','코리아 스포츠','더 피치']);
  var lg=LEAGUES[c.league], cf=(lg&&lg.conf)||c.conf||'';
  if(cf==='KOR') return pick(['일간풋볼','코리아 스포츠','더 피치']);
  if(cf==='JPN') return pick(['축구일보','사커 리뷰','재팬 스포츠']);
  if(cf==='EUR'){
    var pfx=(c.league||'').replace(/[0-9]+$/,'');
    if(pfx==='eng'||pfx==='sco'||pfx==='wal'||pfx==='irl') return pick(['프리미어 스포츠','풋볼 타임스','아일랜드 스포츠']);
    if(pfx==='esp') return pick(['디아리오 골','풋볼 아스','문도 풋볼']);
    if(pfx==='ger'||pfx==='aut'||pfx==='sui') return pick(['슈포르트 빌트','풋볼 도이치','독일 스포츠']);
    if(pfx==='ita') return pick(['칼초 마가진','투토 풋볼','이탈리아 스포르트']);
    if(pfx==='fra') return pick(['르 풋볼','프랑스 스포르트','풋 메르카토']);
    return pick(['유로 풋볼','월드 풋볼 데일리','로컬 풋볼 타임즈']);
  }
  if(cf==='AME') return pick(['노스아메리카 풋볼','디 스포츠 데스크','아메리칸 사커']);
  if(cf==='SAM') return pick(['글로부 스포르트','라디오 골 남미','수르 풋볼']);
  if(cf==='ARB') return pick(['아르리야디야','걸프 스포츠','사우디 풋볼 데일리']);
  return pick(['아시안 풋볼 위클리','현지 스포츠 데스크','글로벌 풋볼 뉴스']);
}
function leagueCountryKey(lk){
  return String(lk||'').replace(/(uni|hs|fl|_[a-z]+|[0-9]+[a-z]*)$/,'');
}
function isNewsScopeAllowed(type,o){
  if(o&&o.playerId) return true;
  if(type==='continental') return true;
  if(o&&o.cupWin&&isContinentalComp(o.cupWin)) return true;
  var scopeTypes={early_title:1,title_tight:1,title_race:1,relegation_fight:1,relegation_risk:1,season:1};
  if(!scopeTypes[type]) return true;
  var cid=o&&(o.clubId||o.safeId||o.toId||(o.club&&CLUBS[o.club]?o.club:null));
  var lk=(o&&o.league)||(cid&&CLUBS[cid]?CLUBS[cid].league:null);
  if(!lk) return true;
  if(lk==='eng1'||lk==='esp1'||lk==='ita1'||lk==='ger1'||lk==='fra1') return true;
  var targetCountry=leagueCountryKey(lk);
  if(G&&G.players){
    for(var i=0;i<G.players.length;i++){
      var gp=G.players[i];
      if(gp.clubId&&CLUBS[gp.clubId]&&leagueCountryKey(CLUBS[gp.clubId].league)===targetCountry) return true;
    }
  }
  return false;
}
function publish(type,o){
  o=o||{};
  if(!isNewsScopeAllowed(type,o)) return null;
  var a=buildArticle(type,o);
  if(!a) return null;
  decorateArt(a,type,o);
  G.news.unshift(a);
  if(G.news.length>160) G.news.length=160;
  if(G.tick){ G.tick.news.push(a); G.tick.events.push('기사 · '+a.headline); }
  if(type==='rumor'&&a.playerId){
    var rp=findPlayer(a.playerId);
    if(rp&&(rp.pendingMove||rp.bosmanDeal)) return a;
    var tc=o.toId?CLUBS[o.toId]:null, cc=(rp&&rp.clubId)?CLUBS[rp.clubId]:null;
    var isMajor=(tc&&(tc.tier||4)===1)||(cc&&(cc.tier||4)===1)||(rp&&(rp.ovr||0)>=66);
    if(isMajor){
      var mName=pressMediaFor(o.toId||(rp&&rp.clubId));
      pushMail({from:mName+' 취재팀',role:'기자',ic:'🎤',kind:'press',playerId:a.playerId,mediaName:mName,
        subject:'[논평 요청] '+a.headline,
        body:['보도 내용에 대해 대행사 입장을 듣고 싶습니다.','확인되는 범위에서 한 말씀 부탁드립니다.']});
    }
  }
  return a;
}

function buildArticle(type,o){
  var p,to,by,a,i;
  if(type==='press_reply'){
    p=findPlayer(o.playerId);
    var ag=(G&&G.agency&&G.agency.name)?G.agency.name:'스타 에이전시';
    var q=o.quote||'현재 확인 중입니다';
    var eff=o.stance==='pos'?'대행사의 전향적인 코멘트가 나오면서 관심 구단들의 움직임도 빨라질 전망이다.':
            (o.stance==='deny'?'에이전시가 선을 그으면서 당분간 현 소속팀 일정에 전념하는 분위기가 굳어졌다.':
            '대행사가 신중한 태도를 유지함에 따라 실제 이적 성사 여부는 좀 더 지켜봐야 할 것으로 보인다.');
    return mkArt({type:'rumor',cls:'tab',media:'더 피치',mast:'THE PITCH',reporter:'더 피치 취재팀',
      kicker:'공식 입장',seal:'에이전트',playerId:p?p.id:null,
      headline:'[입장 표명] '+(p?p.name:'선수')+' 측 "'+q+'"',
      deck:ag+' 관계자 공식 입장 전달',
      paras:[
        (p?p.name+' 선수의 거취와 관련한 취재에 대해 ':'')+'소속 대행사 '+ag+' 관계자는 "'+q+'"라고 입장을 표명했다.',
        eff
      ]
    });
  }
  if(type==='transfer'||type==='debut'){
    p=findPlayer(o.playerId); if(!p) return null;
    by=mediaForClub(o.toId||p.clubId);
    var isDebut=type==='debut';
    var hl=o.to+', '+p.name+' '+(isDebut?'전격 콜업':'영입')+'… '+o.years+'년 계약';
    var deck=won(o.salary)+' 연봉(주급 '+wonW(o.salary)+' · 연봉 기준) · 이적료 '+(o.fee>0?won(o.fee):'없음')+' · 에이전시 수수료 '+won(o.comm||0);
    var paras=[];
    paras.push(o.to+particle(o.to,'iga')+' '+p.name+' 선수를 '+(isDebut?'1군으로 끌어올렸다':'품었다')+'. 계약 기간 '+o.years+'년, 연봉 '+won(o.salary)+'(주급 '+wonW(o.salary)+')이다.');
    if(o.fee>0) paras.push('이적료는 '+won(o.fee)+'으로 전해졌다. 원소속 구단('+o.from+')과의 협상은 '+G.agency.name+'의 '+repName()+'가 직접 마무리했다.');
    else paras.push('이적료는 발생하지 않았다. '+o.from+' 신분이던 선수를 '+G.agency.name+' 측이 직접 연결했다.');
    paras.push(pick(QUOTE_GOOD));
    paras.push('관계자에 따르면 '+G.agency.name+particle(G.agency.name,'eun')+' 이번 계약으로 수수료 '+won(o.comm||0)+'을 확보했다. '+pLabel(p)+'의 시장가치는 약 '+won(p.value)+' 수준으로 평가된다.');
    return mkArt({type:type,cls:'tab',media:by.name?MEDIA[by.media].name:'일간풋볼',
      mast:MEDIA[by.media].tag,reporter:by.name,kicker:isDebut?'프로 데뷔':'이적 시장',seal:'에이전트',
      headline:hl,deck:deck,paras:paras,playerId:p.id,clubId:o.toId,
      stats:[{k:'이적료',v:o.fee>0?wonS(o.fee):'0'},{k:'연봉',v:wonS(o.salary)},{k:'계약',v:o.years+'년'},{k:'수수료',v:wonS(o.comm||0)}]});
  }
  if(type==='loan'){
    p=findPlayer(o.playerId); if(!p) return null;
    by=mediaForClub(o.toId||p.clubId);
    return mkArt({type:'loan',cls:'wire',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'[공식] 임대 이적',
      headline:o.to+', '+p.name+' 임대 영입… 시즌 종료까지',
      deck:'원소속 '+o.from+' · 임대 기간 '+(o.until||'').replace(/-/g,'.')+'까지',
      paras:['[공식] '+o.to+particle(o.to,'iga')+' '+o.from+' 소속 '+p.name+' 선수를 임대로 영입했다. 기간은 이번 시즌 종료까지다.',
        pLabel(p)+'는 새 팀에서 출전 기회를 노린다. '+G.agency.name+'이 임대 협상을 주선했고 수수료 '+won(o.comm||0)+'을 받았다.'],
      playerId:p.id,clubId:o.toId});
  }
  if(type==='renew'){
    p=findPlayer(o.playerId); if(!p) return null;
    by=mediaForClub(p.clubId);
    return mkArt({type:'renew',cls:'broad',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'재계약',
      headline:o.club+', '+p.name+'와 '+o.years+'년 재계약… 연봉 '+won(o.salary),
      deck:'주급 '+wonW(o.salary)+' · 구단이 직접 남겠다는 뜻을 전달… 에이전시 수수료 '+won(o.comm||0),
      paras:[o.club+particle(o.club,'iga')+' '+p.name+'와 재계약에 합의했다. 계약 기간은 '+o.years+'년, 연봉은 '+won(o.salary)+'(주급 '+wonW(o.salary)+')으로 책정됐다.',
        '구단 관계자는 "'+p.name+particle(p.name,'eun')+' 우리 팀의 중심"이라며 "협상에 큰 이견이 없었다"고 밝혔다.',
        '대행사 '+G.agency.name+'은 재계약 수수료로 '+won(o.comm||0)+'을 확보했다.'],
      stats:[{k:'계약',v:o.years+'년'},{k:'연봉',v:wonS(o.salary)},{k:'수수료',v:wonS(o.comm||0)}],
      playerId:p.id,clubId:p.clubId});
  }
  if(type==='sign'){
    p=findPlayer(o.playerId); if(!p) return null;
    by=mediaForClub(p.clubId);
    return mkArt({type:'sign',cls:'mag',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'에이전트 계약',
      headline:G.agency.name+', '+p.name+'와 손잡았다',
      deck:'"이 선수는 우리가 키운다" — '+repName()+'의 자신감',
      paras:[p.name+particle(p.name,'iga')+' '+G.agency.name+'과 전속 계약을 맺었다. 소속팀은 '+(p.clubId?CLUBS[p.clubId].name:'미정')+'.',
        repName()+'는 "'+p.name+'의 성장 속도를 높게 본다. 시장에 있는 선수들 사이에서도 눈에 띄는 재능"이라고 말했다.',
        '앞으로 이적·재계약·상품 기회를 대행사가 직접 협상한다.'],
      playerId:p.id,clubId:p.clubId});
  }
  if(type==='captain'){
    p=findPlayer(o.playerId); if(!p) return null;
    by=mediaForClub(p.clubId);
    return mkArt({type:'captain',cls:'broad',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'선수단',
      headline:CLUBS[p.clubId].name+', '+p.name+' 주장 선임',
      deck:'라커룸이 인정한 목소리… "'+p.age+'세 베테랑의 무게"',
      paras:[CLUBS[p.clubId].name+particle(CLUBS[p.clubId].name,'iga')+' '+p.name+particle(p.name,'eul')+' 새 주장으로 임명했다.',
        '감독은 "경기 안팎에서 팀을 하나로 묶어 줄 선수"라고 선임 이유를 설명했다.',
        p.name+particle(p.name,'eun')+' "이름보다 책임이 먼저"라며 짧게 소감을 전했다.'],
      playerId:p.id,clubId:p.clubId});
  }
  if(type==='rumor'){
    p=findPlayer(o.playerId); if(!p) return null;
    if(!p.clubId) return null;
    var cur=CLUBS[p.clubId];
    var targets=['일본 1부 중상위권 구단','한국 1부 상위 구단','유럽 2부 리그 구단','중동 리그 구단','일본 2부 승격 경쟁 구단'];
    by=bylineFor(['pitch','asia','lab']);
    return mkArt({type:'rumor',cls:'rum',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'이적설',
      headline:'[단독] '+p.name+', '+pick(targets)+' 러브콜… "확인 중"',
      deck:'시즌 평균 평점 '+round1(p.s.rsum/Math.max(1,p.s.rn))+' … 소속팀은 말을 아껴',
      paras:['최근 '+p.name+'의 활약을 놓고 복수의 구단이 스카우트를 파견했다는 이야기가 흘러나왔다.',
        pick(['소속팀은 "아직 확인된 바 없다"고 말을 아꼈다.','중간 에이전트를 통한 접촉이 있었다는 설명이다.','이적료 요구액은 '+(won(estValue(p.ovr,p.age,p.clubId)))+' 선으로 거론된다.']),
        '현재 소속은 '+cur.name+'('+leagueLabel(p.clubId)+'). 이번 시즌 출장 '+p.s.app+'경기, '+p.s.goal+'골 '+p.s.ast+'도움을 기록 중이다.'],
      stats:[{k:'출장',v:p.s.app},{k:'골',v:p.s.goal},{k:'도움',v:p.s.ast},{k:'평점',v:round1(p.s.rsum/Math.max(1,p.s.rn))}],
      playerId:p.id,clubId:p.clubId});
  }
  if(type==='performance'||type==='hattrick'){
    p=findPlayer(o.playerId); if(!p) return null;
    var mw=o.gf>o.ga?'승리':(o.gf<o.ga?'패배':'무승부');
    by=mediaForClub(p.clubId);
    return mkArt({type:type,cls:'tab',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:type==='hattrick'?'해트트릭':'경기 리뷰',
      headline:type==='hattrick'?(p.name+', 해트트릭 폭발! '+o.gf+'-'+o.ga+' 대승 견인'):
        (p.name+', '+o.goals+'골 '+(o.ast||0)+'도움… 평점 '+o.rating),
      deck:(o.opp&&CLUBS[o.opp]?CLUBS[o.opp].name:'상대')+'전 '+o.gf+'-'+o.ga+' '+mw+' · '+pLabel(p),
      paras:[p.name+particle(p.name,'iga')+' '+ (o.opp&&CLUBS[o.opp]?CLUBS[o.opp].name:'상대')+'와의 경기에서 '+(o.goals)+'골 '+(o.ast||0)+'도움을 기록했다.',
        type==='hattrick'?'전반부터 수비 라인을 흔들며 세 골을 몰아쳤다. 상대 수비는 끝내 그를 막지 못했다.':'결정적인 순간에 자리를 찾아 들어갔다. 경기 평점은 '+o.rating+'.',
        '소속팀은 '+o.gf+'-'+o.ga+'로 '+mw+'했다.'],
      stats:[{k:'득점',v:o.goals},{k:'도움',v:o.ast||0},{k:'평점',v:o.rating}],
      playerId:p.id,clubId:p.clubId});
  }
  if(type==='slump'){
    p=findPlayer(o.playerId); if(!p||!p.clubId) return null;
    by=bylineFor(['pitch','lab']);
    return mkArt({type:'slump',cls:'rum',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'라커룸',
      headline:p.name+', 출전 기회 요구… 라커룸에 긴장',
      deck:'최근 5경기 선발 0회 · 에이전트도 움직였다',
      paras:['최근 출전 시간이 급감한 '+p.name+particle(p.name,'iga')+' 에이전트를 통해 구단에 입장을 전달한 것으로 알려졌다.',
        '구단은 "선수단 운영은 감독 권한"이라며 선을 그었다.',
        '이적시장이 열리면 상황이 달라질 수 있다는 관측이 나온다.'],
      playerId:p.id,clubId:p.clubId});
  }
  if(type==='agency_break'){
    var pnm=o.playerName||'해당 선수', agn=o.agName||(G&&G.agency&&G.agency.name)||'에이전시';
    var clubNm=(o.clubId&&CLUBS[o.clubId])?CLUBS[o.clubId].name:'FA 신분';
    var rk=o.reason||'노코멘트';
    var rTitle={
      '실력':'기량 미달 이유로 전속 계약 중도 파기',
      '태도':'태도·프로의식 갈등 끝에 전속 계약 파기',
      '나이':'에이징 커브 판단… 전속 계약 중도 해지',
      '금액':'조건·수수료 이견 끝 전속 계약 파기',
      '노코멘트':'사유 비공개로 전속 계약 전격 파기'
    }[rk]||'전속 계약 중도 파기';
    var rDetail={
      '실력':'에이전시 측은 최근 경기력과 성장세에 대한 실력 판단이 해지 배경으로 전해졌다.',
      '태도':'관계자에 따르면 선수와의 프로 의식 및 태도 문제를 둘러싼 이견이 결정적이었다는 후문이다.',
      '나이':'에이전시 포트폴리오 재편 과정에서 연령대와 향후 커리어 전망을 고려한 세대교체 차원의 결정으로 알려졌다.',
      '금액':'계약 조건과 수수료 배분을 둘러싼 금전적 이견을 끝내 좁히지 못한 것으로 전해졌다.',
      '노코멘트':'양측 모두 구체적인 파기 사유에 대해서는 노코멘트로 일관하며 조용한 결별을 택했다.'
    }[rk]||'';
    by=mediaForClub(o.clubId);
    return mkArt({type:'agency_break',cls:'wire',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'전속 해지 · '+rk,
      title:pnm+', '+agn+'와 '+rTitle,
      lead:(o.clubId?clubNm+' 소속 ':'FA 신분 ')+pnm+'가 '+agn+'와의 매니지먼트 계약을 전격 해지했다.',
      body:[rDetail,
        agn+' 측은 잔여 계약에 따른 '+(o.penalty?'위약금 '+won(o.penalty)+' 정산을 ':'해지 절차를 ')+'마쳤으며, 업계에서는 이번 여파로 향후 한 달간 '+agn+'의 신규 선수 영입 협상에도 적잖은 시선이 쏠릴 것으로 보고 있다.'],
      clubId:o.clubId||null});
  }
  if(type==='release'){
    p=findPlayer(o.playerId); if(!p) return null;
    by=mediaForClub(o.clubId||p.clubId);
    return mkArt({type:'release',cls:'wire',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:o.expired?'계약 만료':'계약 해지',
      headline:(o.club||'소속팀')+', '+p.name+'와 '+ (o.expired?'계약 만료':'계약 해지'),
      deck:'선수는 FA(자유계약) 신분으로… 에이전시는 새 행선지를 찾는다',
      paras:[(o.expired?'계약이 만료됐다':'계약이 해지됐다')+'. '+p.name+particle(p.name,'eun')+' FA 신분이 되어 새 구단을 찾게 됐다.',
        G.agency.name+'은 "여러 구단과 접촉 중"이라고 밝혔다.'],
      playerId:p.id,clubId:o.clubId||p.clubId});
  }
  if(type==='title_tight'){
    var tt1=CLUBS[o.clubId], tt2=CLUBS[o.runnerId]; if(!tt1||!tt2) return null;
    by=mediaForClub(o.clubId);
    var ttLg=LEAGUES[tt1.league]?LEAGUES[tt1.league].name:'리그';
    return mkArt({type:'title_tight',cls:'mag',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'초접전 우승 레이스',
      headline:tt1.name+' vs '+tt2.name+', 승점 '+o.gap+'점 차 살얼음판 우승 경쟁',
      deck:ttLg+' 잔여 '+o.rem+'경기 · 1위 '+o.pts0+'점 vs 2위 '+o.pts1+'점',
      paras:[ttLg+' 정상 다툼이 시즌 막판까지 한 치 앞을 알 수 없는 초접전으로 흐르고 있다.',
        '선두 '+tt1.name+'('+o.pts0+'점)과 2위 '+tt2.name+'('+o.pts1+'점)의 격차는 불과 '+o.gap+'점. 한 경기 결과에 따라 곧바로 순위가 뒤바뀔 수 있다.',
        o.playerName?(o.playerName+' 역시 매 경기 결승전 같은 압박 속에서 우승 경쟁을 치르고 있다.'):'남은 '+o.rem+'경기가 사실상 결승전이다.'],
      playerId:o.playerId||null,clubId:o.clubId});
  }
  if(type==='title_race'){
    var trC=CLUBS[o.clubId]; if(!trC) return null;
    by=mediaForClub(o.clubId);
    return mkArt({type:'title_race',cls:'mag',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'우승 경쟁',
      headline:trC.name+', 리그 우승 눈앞… 남은 '+o.rem+'경기 승점 차 '+o.gap+'점',
      deck:(o.playerName?o.playerName+' 소속팀 ':'')+(LEAGUES[trC.league]?LEAGUES[trC.league].name:'리그')+' 선두 질주',
      paras:[trC.name+particle(trC.name,'iga')+' 시즌 막판까지 선두를 지키며 우승을 목전에 두고 있다.',
        '현재 2위와의 승점 차는 '+o.gap+'점. 남은 '+o.rem+'경기에서 승점을 보태면 정상에 오른다.',
        o.playerName?(o.playerName+' 역시 팀 우승 레이스의 한 축을 맡고 있다.'):'팬들의 우승 기대감이 최고조에 달했다.'],
      playerId:o.playerId||null,clubId:o.clubId});
  }
  if(type==='early_title'){
    var etC=CLUBS[o.clubId]; if(!etC) return null;
    by=mediaForClub(o.clubId);
    var etHead=o.rem===1
      ?('[속보] '+etC.name+', 최종전 앞두고 조기 우승 확정!')
      :(o.rem>=4
        ?('[속보] 압도적 독주 '+etC.name+', '+o.rem+'경기 남기고 조기 우승!')
        :('[속보] '+etC.name+', '+o.rem+'경기 남기고 조기 우승 확정!'));
    return mkArt({type:'early_title',cls:'wire',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'조기 우승',
      headline:etHead,
      deck:(LEAGUES[etC.league]?LEAGUES[etC.league].name:'리그')+' 정상 조기 등극 · 승점 '+o.pts+'점',
      paras:[etC.name+particle(etC.name,'iga')+' 잔여 '+o.rem+'경기를 남기고 올 시즌 리그 우승을 조기에 확정지었다.',
        '2위와의 승점 격차를 '+o.gap+'점까지 벌리며 남은 경기 결과와 무관하게 트로피를 들어 올린다.',
        o.playerName?(o.playerName+'에게도 커리어 값진 우승 기록이 추가됐다.'):'압도적인 시즌이었다.'],
      playerId:o.playerId||null,clubId:o.clubId});
  }
  if(type==='relegation_fight'){
    var rfS=CLUBS[o.safeId], rfR=CLUBS[o.relId]; if(!rfS||!rfR) return null;
    by=mediaForClub(o.safeId);
    var rfLg=LEAGUES[rfS.league]?LEAGUES[rfS.league].name:'리그';
    return mkArt({type:'relegation_fight',cls:'tab',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'강등권 혈투',
      headline:rfS.name+'·'+rfR.name+', 승점 '+o.gap+'점 차 벼랑 끝 잔류 싸움',
      deck:rfLg+' 잔여 '+o.rem+'경기 · '+o.rankSafe+'위('+o.ptsSafe+'점) vs '+o.rankRel+'위('+o.ptsRel+'점)',
      paras:[rfLg+' 하위권의 잔류 전쟁이 막판까지 불꽃 튀는 접전 양상이다.',
        '잔류 마지노선 '+o.rankSafe+'위 '+rfS.name+'('+o.ptsSafe+'점)과 강등권 '+o.rankRel+'위 '+rfR.name+'('+o.ptsRel+'점)의 차이는 단 '+o.gap+'점뿐이다.',
        o.playerName?(o.playerName+'의 소속팀도 마지막까지 방심할 수 없는 피 말리는 순위 싸움 중이다.'):'단 한 번의 패배가 곧바로 강등으로 이어질 수 있다.'],
      playerId:o.playerId||null,clubId:o.safeId});
  }
  if(type==='relegation_risk'){
    var rrC=CLUBS[o.clubId]; if(!rrC) return null;
    by=mediaForClub(o.clubId);
    return mkArt({type:'relegation_risk',cls:'tab',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'강등 위기',
      headline:rrC.name+', '+o.rank+'위 추락… 강등권 탈출 비상',
      deck:(o.playerName?o.playerName+' 소속팀 ':'')+'잔류 마지노선과 승점 '+o.gap+'점 차',
      paras:[rrC.name+particle(rrC.name,'iga')+' '+o.total+'개 팀 중 '+o.rank+'위에 머물며 강등 위기에 몰렸다.',
        o.playerName?(o.playerName+'의 거취에도 강등 여부가 큰 변수가 될 전망이다.'):'잔여 경기 반등이 절실한 시점이다.',
        '구단 안팎에서 위기감이 커지고 있다.'],
      playerId:o.playerId||null,clubId:o.clubId});
  }
  if(type==='award'){
    p=findPlayer(o.playerId); if(!p) return null;
    by=bylineFor(['jsoccer','asia','ksports']);
    var ac=p.clubId?CLUBS[p.clubId]:null;
    var aLg=(ac&&LEAGUES[ac.league])?LEAGUES[ac.league]:null;
    var CONF_KR={KOR:'한국',JPN:'일본',ENG:'잉글랜드',ESP:'스페인',GER:'독일',ITA:'이탈리아',FRA:'프랑스',NED:'네덜란드',POR:'포르투갈',BEL:'벨기에',SCO:'스코틀랜드',TUR:'튀르키예',SUI:'스위스',AUT:'오스트리아',DEN:'덴마크',CZE:'체코',GRE:'그리스',POL:'폴란드',SWE:'스웨덴',NOR:'노르웨이',RUS:'러시아',AME:'북미',SAM:'남미',ARB:'중동',ASI:'아시아',AFR:'아프리카',CHN:'중국',THA:'태국',VIE:'베트남',MYS:'말레이시아',IDN:'인도네시아',SGP:'싱가포르',AUS:'호주',MAC:'마카오',MNG:'몽골'};
    var aNat=(aLg&&CONF_KR[aLg.conf])?CONF_KR[aLg.conf]:'';
    var aPlace=(aNat&&aLg)?(aNat+' '+aLg.name):(aLg?aLg.name:'소속 무대');
    var aAvg=round1(p.s.rsum/Math.max(1,p.s.rn));
    var isGk=(p.pos==='GK');
    var aStatHead=isGk?((p.s.cs||0)+'무실점 · '+(p.s.sv||0)+'선방'):(p.s.goal+'골 '+p.s.ast+'도움');
    var aStatBody=isGk?('출장 '+p.s.app+'경기(선발 '+p.s.start+')에서 '+(p.s.cs||0)+'클린시트·'+(p.s.sv||0)+'선방을 올리며 평균 평점 '+aAvg+'을 기록했다.'):('출장 '+p.s.app+'경기(선발 '+p.s.start+')에서 '+p.s.goal+'골 '+p.s.ast+'도움, 경기당 평균 평점 '+aAvg+'을 기록했다.');
    var aQuotes=[
      '"혼자서는 절대 못 왔을 시즌입니다. 동료들과 끝까지 믿어준 '+G.agency.name+' 덕분에 경기만 생각할 수 있었습니다" — '+p.name+'의 소감이다.',
      '"매일 훈련장에서 버텨온 시간이 결과로 돌아온 것 같아 벅찹니다. 여기서 멈추지 않고 더 높은 무대를 보겠습니다" — '+p.name+'이 웃으며 말했다.',
      '"감독님과 코칭스태프가 제 역할을 정확히 잡아주신 덕분입니다. 팬분들의 응원도 큰 힘이 됐습니다" — '+p.name+'의 소감이다.',
      '"'+aPlace+' 무대에 적응하는 게 쉽진 않았지만, 시즌을 치르며 점점 자신감이 붙었습니다" — '+p.name+'은 이렇게 돌아봤다.',
      '"운이 따랐을 뿐 아직 보여줄 게 더 많습니다. 다음 시즌엔 팀 성적까지 더 끌어올리고 싶습니다" — '+p.name+'의 각오다.',
      '"힘들 때마다 '+G.agency.name+'에서 멘탈과 커리어 방향을 잘 잡아줬습니다. 이 상은 같이 받은 거나 다름없습니다" — '+p.name+'이 전했다.',
      '"시즌 초반엔 기복도 있었는데 끝까지 흔들리지 않고 완주한 점이 가장 뿌듯합니다" — '+p.name+'의 소감이다.',
      '"경기장 밖 잡음 없이 오직 90분 안에만 집중할 수 있는 환경이 만들어낸 결과라고 생각합니다" — '+p.name+'이 밝혔다.'
    ];
    return mkArt({type:'award',cls:'mag',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'시즌 시상',
      headline:p.name+', '+o.kind+' 등극… '+aStatHead,
      deck:aPlace+(ac?' · '+ac.name:'')+' · 평점 '+aAvg,
      paras:[p.name+particle(p.name,'iga')+' '+aPlace+(ac?'('+ac.name+')':'')+'에서 활약한 끝에 '+G.season+' 시즌 '+o.kind+'에 올랐다.',
        aStatBody,
        pick(aQuotes)],
      stats:isGk?[{k:'무실점',v:(p.s.cs||0)},{k:'선방',v:(p.s.sv||0)},{k:'평점',v:aAvg}]:[{k:'골',v:p.s.goal},{k:'도움',v:p.s.ast},{k:'평점',v:aAvg}],
      playerId:p.id,clubId:p.clubId});
  }
  if(type==='season'){
    if(o.open){
      by=bylineFor(['daily','ksports']);
      return mkArt({type:'season',cls:'broad',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
        kicker:'개막 특집',
        headline:G.season+' 시즌 개막… 한국·일본 전 피라미드 다시 출발선',
        deck:'한국 4부·일본 5부까지 승강제 가동 · 여름·겨울 이적시장 동시 운영',
        paras:['새 시즌이 시작됐다. '+LEAGUES['kr1'].name+' '+LEAGUES['kr1'].size+'개 구단부터 '+LEAGUES['jphs'].name+' '+LEAGUES['jphs'].size+'개 구단까지 전 피라미드가 다시 순위 경쟁에 들어간다.',
          '시즌은 2월 말 개막해 11월 말 종료되며, 7월 중순부터 8월 초까지 하계 휴식기가 적용된다.',
          '12월 26일부터 사흘간 박싱데이 윈터 시리즈가 열린다.'],
        seal:'에이전트'});
    }
    if(o.cupWin){
      by=bylineFor(['daily','jsoccer']);
      var cname=CLUBS[o.club]?CLUBS[o.club].name:o.club;
      return mkArt({type:'season',cls:'broad',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
        kicker:'컵 대회 결승',
        headline:cname+', '+o.cupWin+' 우승!',
        deck:'결승전 승리… 트로피를 들어올렸다',
        paras:[cname+particle(cname,'iga')+' '+o.cupWin+' 정상에 올랐다.',
          '단판 승부에서 끝까지 집중력을 잃지 않았다. 우승 상금과 함께 다음 시즌 아시아 무대 진출권이 따라온다.'],
        clubId:o.club});
    }
    if(o.euroFinal){
      by=bylineFor(['ksports','daily']);
      var eYr=o.season||G.season;
      var sLabel=(eYr-1)+'/'+String(eYr).slice(2);
      var parasE=[sLabel+' 추춘제 시즌이 마무리됐다. 유럽·중동·아프리카 주요 리그 우승 구단은 다음과 같다.'];
      for(i=0;i<(o.lines||[]).length;i++) parasE.push('· '+o.lines[i]);
      parasE.push('여름 이적시장 개장을 앞두고 각 구단은 차기 시즌 전력 보강에 돌입한다.');
      return mkArt({type:'season',cls:'broad',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
        kicker:'유럽·추춘제 결산',headline:sLabel+' 시즌 유럽·중동·아프리카 리그 우승 확정',deck:'주요 추춘제 리그 시즌 종료',
        paras:parasE,seal:'에이전트'});
    }
    if(o.final){
      by=bylineFor(['ksports','daily']);
      var fYr=o.season||G.season;
      var paras2=[fYr+' 시즌이 막을 내렸다. 각 리그 우승 구단은 다음과 같다.'];
      for(i=0;i<(o.lines||[]).length;i++) paras2.push('· '+o.lines[i]);
      paras2.push('시즌 종료와 함께 승격·강등이 확정되며, 각 구단은 다음 시즌 준비에 들어간다.');
      return mkArt({type:'season',cls:'broad',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
        kicker:'시즌 결산',headline:fYr+' 시즌 종료 — 한국·일본 1부 우승부터 5부까지',deck:'승격·강등 명단 확정',
        paras:paras2,seal:'에이전트'});
    }
    return null;
  }
  if(type==='playoff'){
    by=bylineFor(['ksports','daily']);
    var pLines=[];
    for(i=0;i<(o.lines||[]).length;i++) pLines.push('· '+o.lines[i]);
    if(!pLines.length) return null;
    return mkArt({type:'season',cls:'broad',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'승강 플레이오프',headline:(o.autumn?'추춘제':'춘추제')+' 승강 플레이오프 최종 결과 확정',deck:'승격·잔류·강등 운명 갈렸다',
      paras:pLines,seal:'에이전트'});
  }
  if(type==='playoff_detail'){
    by=bylineFor(['ksports','daily']);
    var pdName=o.name||'승강 플레이오프';
    var pdSum=o.summary||'치열한 승강 플레이오프가 막을 내렸다.';
    var pdParas=[pdSum];
    for(i=0;i<(o.tieLines||[]).length;i++) pdParas.push('· '+o.tieLines[i]);
    if(o.playerNote) pdParas.push(o.playerNote);
    return mkArt({type:'season',cls:'broad',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'승강 PO 결산',headline:o.headline||(pdName+' 결과 확정'),deck:o.deck||'승격과 잔류를 가른 단판·홈앤드어웨이 혈투',
      paras:pdParas,league:o.league,clubId:o.clubId,playerId:o.playerId,seal:'에이전트'});
  }
  if(type==='relegation'){
    by=bylineFor(['ksports','daily']);
    var rcClub=CLUBS[o.clubId];
    var rcLg=LEAGUES[o.league];
    if(!rcClub||!rcLg) return null;
    var rParas=[
      rcLg.name+' 막판 순위 경쟁이 불붙고 있다. 현재 '+o.rank+'위('+o.pts+'점)에 머문 '+rcClub.name+particle(rcClub.name,'eun')+' 잔여 '+o.rem+'경기를 앞두고 '+(o.zoneLabel||'강등권')+' 위기에 놓였다.',
      (o.gap<=0?'잔류 마지노선과 승점이 같거나 앞선 살얼음판 승부가 이어지고 있으며, ':'잔류 안전권과는 승점 '+o.gap+'점 차로, ')+'남은 일정 결과에 따라 다음 시즌 소속 리그가 바뀔 수 있다.'
    ];
    if(o.playerName) rParas.push('우리 에이전시 소속 '+o.playerName+' 역시 팀 잔류를 위해 막판 총력전에 나선 상태다.');
    return mkArt({type:'season',cls:'broad',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'강등권 혈투',
      headline:rcClub.name+', '+rcLg.name+' '+o.rank+'위 추락… 잔여 '+o.rem+'경기 강등 위기',
      deck:'잔류 마지노선과 승점 '+Math.max(0,o.gap)+'점 차 · 막판 생존 경쟁',
      paras:rParas,league:o.league,clubId:o.clubId,playerId:o.playerId});
  }
  if(type==='rumor'){
    var rp=findPlayer(o.playerId), rc=o.clubId?CLUBS[o.clubId]:null;
    if(!rp) return null;
    by=bylineFor(['ksports','daily']);
    if(rc){
      var seasonTxt=o.prev?'직전 시즌':'올 시즌';
      return mkArt({type:'transfer',cls:'tab',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
        kicker:'단독 · 이적설',stamp:'단독',
        headline:rc.name+', '+rp.name+' 영입 검토… "스카우트 집중 관찰"',
        deck:LEAGUES[rc.league].name+' 상위권 레이더 포착 · 공식 오퍼 가능성',
        paras:[LEAGUES[rc.league].name+' 소속 '+rc.name+'이(가) '+seasonTxt+' 평점 '+o.avg+'·공격포인트 '+o.pts+'개로 활약 중인 '+rp.name+'을(를) 영입 후보군에 올린 것으로 전해졌다.',
          '복수의 관계자에 따르면 구단 스카우트진이 최근 경기 영상과 데이터를 정밀 검토 중이며, 조건이 맞으면 에이전시 측에 공식 제안이 들어올 전망이다.'],
        playerId:rp.id,clubId:rc.id});
    }
    return mkArt({type:'transfer',cls:'tab',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'이적설 · 언론 보도',stamp:'이적설',
      headline:rp.name+' 영입전 가열… 복수 구단 관심 포착',
      deck:'에이전트 측 움직임 속 시장가치 상승세',
      paras:['복수의 축구 관계자에 따르면 '+rp.name+'을(를) 향해 국내외 복수 구단이 영입 가능성을 타진하고 있는 것으로 알려졌다.',
        '당장 공식 오퍼로 이어질지는 미지수지만, 이적시장 내 선수에 대한 주목도는 한층 높아진 분위기다.'],
      playerId:rp.id,clubId:rp.clubId});
  }
  if(type==='rumor_end'){
    var rp2=findPlayer(o.playerId), rc2=o.clubId?CLUBS[o.clubId]:null;
    if(!rp2||!rc2) return null;
    by=bylineFor(['ksports','daily']);
    return mkArt({type:'transfer',cls:'tab',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'이적 무산',
      headline:rc2.name+', 대체자 영입 완료… '+rp2.name+' 영입전 철수',
      deck:'타 후보군과 계약 합의 · 공식 오퍼 없이 마무리',
      paras:[LEAGUES[rc2.league].name+' 소속 '+rc2.name+'이(가) '+rp2.name+' 대신 다른 대체 자원 영입을 마무리하면서 추가 제안은 없던 일이 됐다.',
        '구단 내부적으로 포지션 보강이 끝났다고 판단해 에이전시 측에도 별도 오퍼를 넣지 않기로 가닥을 잡은 것으로 전해졌다.'],
      playerId:rp2.id,clubId:rc2.id});
  }
  if(type==='retire_warn'){
    var rw=o.player; if(!rw) return null;
    by=bylineFor(['ksports','daily']);
    return mkArt({type:'transfer',cls:'broad',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'은퇴 예고',
      headline:rw.name+', "올 시즌이 마지막"… 현역 은퇴 선언',
      deck:rw.age+'세 노장의 라스트 댄스 · 팬들 아쉬움',
      paras:[rw.name+'('+rw.age+'세)이(가) 올 시즌을 끝으로 정든 그라운드를 떠나기로 결심했다.',
        '에이전시 '+G.agency.name+' 측에도 은퇴 의사를 전달했으며, 남은 시즌 동안 유종의 미를 거두겠다는 각오다.'],
      playerId:rw.id,clubId:rw.clubId});
  }
  if(type==='retire'){
    var rt=o.retired; if(!rt) return null;
    by=bylineFor(['ksports','daily']);
    var awTxt=(rt.awards&&rt.awards.length)?('주요 수상으로는 '+rt.awards.slice(0,4).join(', ')+' 등을 남겼다.'):'묵묵히 팀을 지킨 성실한 선수로 기억됐다.';
    return mkArt({type:'season',cls:'broad',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'현역 은퇴 · 커리어 결산',stamp:'은퇴',
      headline:'[은퇴] '+rt.name+', '+rt.age+'세로 축구화 벗는다… 통산 '+rt.care.app+'경기',
      deck:'마지막 소속 '+rt.lastClub+' · 통산 '+rt.care.goal+'골 '+rt.care.ast+'도움',
      paras:[rt.name+'('+rt.pos+')이(가) '+rt.season+' 시즌을 끝으로 현역 은퇴를 공식 확정했다.',
        '프로 통산 '+rt.care.app+'경기에 나서 '+rt.care.goal+'골 '+rt.care.ast+'도움을 기록했으며, '+awTxt,
        G.agency.name+' 명예의 전당에 이름을 올리며 제2의 인생을 시작한다.']});
  }
  if(type==='bosman_agree'){
    var bp1=findPlayer(o.playerId), bpn1=bp1?bp1.name:'선수';
    by=bylineFor(['ksports','daily']);
    return mkArt({type:'transfer',cls:'broad',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'보스만 룰 · 사전 계약',stamp:'합류 예정',
      headline:'[오피셜] '+o.to+', '+bpn1+' 보스만 룰 사전 영입 확정',
      deck:'이적료 0원 자유계약 합의 · '+dDot(o.joinDate)+' 합류 예정',
      paras:[o.to+'이(가) 현 소속 '+o.from+'과의 계약 만료를 앞둔 '+bpn1+'과 보스만 룰에 따른 사전 계약을 공식 체결했다.',
        '계약 기간은 '+o.years+'년, 연봉 '+won(o.salary)+' 조건이며 이적료는 발생하지 않는다. '+bpn1+'은(는) '+dDot(o.joinDate)+'부터 새 팀에 공식 합류한다.'],
      playerId:o.playerId,clubId:o.toId});
  }
  if(type==='bosman_join'){
    var bp2=findPlayer(o.playerId), bpn2=bp2?bp2.name:'선수';
    by=bylineFor(['ksports','daily']);
    return mkArt({type:'transfer',cls:'tab',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'자유계약 합류 · 오피셜',stamp:'오피셜',
      headline:o.to+', '+bpn2+' 보스만 영입 공식 합류… '+o.years+'년 계약 개시',
      deck:'사전 계약 이행 · 에이전시 수수료 '+won(o.comm),
      paras:['보스만 사전 계약을 마쳤던 '+bpn2+'이(가) '+o.to+'에 정식 합류했다.',
        '계약 조건은 '+o.years+'년 · 연봉 '+won(o.salary)+'이며, 합류와 함께 에이전시 수수료 '+won(o.comm)+'이 정산됐다.'],
      playerId:o.playerId,clubId:o.toId});
  }
  if(type==='medical_fail'){
    var mfp=findPlayer(o.playerId), mfc=CLUBS[o.clubId];
    if(!mfp||!mfc) return null;
    by=bylineFor(['ksports','daily']);
    return mkArt({type:'transfer',cls:'tab',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'메디컬 탈락 · 이적 무산',stamp:'탈락',
      headline:'[속보] '+mfp.name+', '+mfc.name+' 메디컬 테스트 탈락… 이적 막판 무산',
      deck:'부상 이력 발목 · 구단 최종 계약 철회',
      paras:[mfc.name+' 이적을 눈앞에 뒀던 '+mfp.name+'이(가) 현지 메디컬 테스트 문턱을 넘지 못했다.',
        '정밀 검사 결과 부상 회복이 충분치 않다는 소견이 나오면서 양측의 계약이 막판에 백지화됐다.'],
      playerId:mfp.id,clubId:mfc.id});
  }
  if(type==='injury'){
    var ip=findPlayer(o.playerId), ic=CLUBS[o.clubId];
    if(!ip) return null;
    by=bylineFor(['ksports','daily']);
    return mkArt({type:'transfer',cls:'tab',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'부상 속보 · 전력 이탈',stamp:'부상',
      headline:'[속보] '+(ic?ic.name+' ':'')+ip.name+', '+o.injName+'… 약 '+o.days+'일 결장',
      deck:'정밀 검진 결과 장기 결장 불가피 · 팀 전력 타격',
      paras:[ip.name+'이(가) 최근 훈련·경기 여파로 정밀 검진을 받은 결과 '+o.injName+' 진단을 받았다.',
        '구단 의무팀은 복귀까지 약 '+o.days+'일이 필요할 것으로 내다봤으며, 당분간 그라운드에서 모습을 보기 어려울 전망이다.'],
      playerId:ip.id,clubId:o.clubId});
  }
  if(type==='fee_gap'){
    var fgp=findPlayer(o.playerId), fgFrom=CLUBS[o.fromId], fgTo=CLUBS[o.toId];
    if(!fgp||!fgFrom||!fgTo) return null;
    by=bylineFor(['ksports','daily']);
    return mkArt({type:'transfer',cls:'tab',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'이적료 이견 · 협상 결렬',stamp:'결렬',
      headline:fgFrom.name+', '+fgp.name+' 이적료 '+won(o.askFee)+' 고수… '+fgTo.name+' 발 뺐다',
      deck:'원소속 구단 몸값 고수에 단가 불일치 · 이적 무산',
      paras:[fgTo.name+'이(가) '+fgp.name+' 영입에 관심을 보였으나, 원소속 구단 '+fgFrom.name+'이(가) '+won(o.askFee)+'이라는 높은 이적료를 요구하며 난항을 겪었다.',
        '결국 '+fgTo.name+' 측이 단가가 맞지 않는다고 판단해 협상 테이블에서 물러났다.'],
      playerId:fgp.id,clubId:fgFrom.id});
  }
  if(type==='deadline_fail'){
    var dfp=findPlayer(o.playerId), dfc=CLUBS[o.clubId];
    if(!dfp||!dfc) return null;
    by=bylineFor(['ksports','daily']);
    return mkArt({type:'transfer',cls:'tab',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'이적시장 마감 · 불발',stamp:'불발',
      headline:'[속보] '+dfc.name+'행 막판 불발… '+dfp.name+', 서류 등록 시한 초과',
      deck:'팩스·전산 지연에 이적 무산 · 원소속 잔류',
      paras:[LEAGUES[dfc.league].name+' 소속 '+dfc.name+'이(가) '+dfp.name+' 영입에 구두 합의까지 마쳤으나, 이적시장 마감 시한 내 서류 등록을 끝내지 못해 계약이 최종 무산됐다.',
        '양측 모두 막판까지 절차를 밟았지만 결정이 늦어지며 다음 이적시장을 기약하게 됐다.'],
      playerId:dfp.id,clubId:dfc.id});
  }
  if(type==='poach'){
    by=bylineFor(['pitch','lab']);
    return mkArt({type:'poach',cls:'wire',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'에이전트 시장',
      headline:o.playerName+', 에이전트 교체… '+G.agency.name+'와 결별',
      deck:'소속사 이탈 · 새 대행사와 계약',
      paras:[o.playerName+particle(o.playerName,'iga')+' '+G.agency.name+'와의 전속 계약을 정리하고 새 대행사와 손잡았다.',
        '업계에서는 "선수 측 요구를 대행사가 따라가지 못한 결과"라는 해석이 나온다.',
        o.playerName+particle(o.playerName,'eun')+' '+o.age+'세, '+o.pos+' 자원이다.']});
  }
  if(type==='request'){
    p=findPlayer(o.playerId); if(!p||!p.clubId) return null;
    by=mediaForClub(p.clubId);
    return mkArt({type:'request',cls:'tab',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'라커룸',
      headline:p.name+', 이적 요청서 제출… "출전 기회가 필요하다"',
      deck:'소속팀 '+CLUBS[p.clubId].name+'에 공식 전달 · 에이전트도 움직여',
      paras:[p.name+particle(p.name,'iga')+' 소속팀에 이적 요청서를 제출했다.',
        '이번 시즌 출장 '+p.s.app+'경기, 선발 '+p.s.start+'회에 그쳤다. 선수 측은 "경기 감각을 유지하기 어렵다"고 설명했다.',
        G.agency.name+'은 이적시장에서 새 행선지를 찾고 있다.'],
      playerId:p.id,clubId:p.clubId});
  }
  if(type==='roundup'){
    var ms=o.matches||[]; if(!ms.length) return null;
    var top=ms[0], i;
    for(i=0;i<ms.length;i++) if(ms[i].rating>top.rating) top=ms[i];
    by=bylineFor(['ksports','daily','jsoccer']);
    var lines=ms.map(function(m){
      var opp=m.opp&&CLUBS[m.opp]?CLUBS[m.opp].name:'상대';
      return m.name+' — '+opp+'전 '+m.gf+'-'+m.ga+', '+m.min+'분 · '+m.goal+'골 '+m.ast+'도움 · 평점 '+m.rating;
    });
    return mkArt({type:'roundup',cls:'wire',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'라운드 리뷰',
      headline:top.name+', 평점 '+top.rating+'… 이번 라운드 우리 선수들',
      deck:G.agency.name+' 소속 선수 활약 정리',
      paras:lines,playerId:top.playerId,clubId:null});
  }
  if(type==='acl'){
    by=bylineFor(['asia','pitch']);
    return mkArt({type:'acl',cls:'wire',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'대륙 대항전',
      headline:CLUBS[o.club].name+', '+o.comp+' 우승',
      deck:'아시아 정상… 다음 시즌 시드 확보',
      paras:[CLUBS[o.club].name+particle(CLUBS[o.club].name,'iga')+' '+o.comp+' 결승에서 승리하며 정상에 올랐다.',
        '한국과 일본 구단의 아시아 무대 경쟁력이 다시 확인됐다는 평가다.'],clubId:o.club});
  }
  if(type==='winter'){
    by=bylineFor(['daily','jsoccer']);
    return mkArt({type:'winter',cls:'tab',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'박싱데이 시리즈',
      headline:CLUBS[o.club].name+', '+(o.comp||'윈터 시리즈')+' 제패… 연말 3연전 정복',
      deck:'12/26·12/28·12/31 사흘간 3경기 · 체력전 끝에 트로피',
      paras:[CLUBS[o.club].name+particle(CLUBS[o.club].name,'iga')+' '+(o.comp||'윈터 시리즈')+'에서 우승했다.',
        '사흘 간격 3연전이라는 혹독한 일정 속에서 로테이션과 체력 관리가 승부를 갈랐다.',
        '우승 상금과 함께 다음 시즌 개막 전 자신감을 얻었다.'],clubId:o.club});
  }
  if(type==='need'){
    var nc=CLUBS[o.clubId]; if(!nc) return null;
    var lgN=leagueOfClub(o.clubId)||nc.league, LN=LEAGUES[lgN]||{short:'',name:nc.leagueName};
    var np=(o.needPos&&o.needPos.length)?o.needPos.slice():clubNeeds(o.clubId);
    var ptxt=np.join('·');
    by=mediaForClub(o.clubId);
    return mkArt({type:'need',cls:'tab',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
      kicker:'이적시장',
      headline:nc.name+", '"+ptxt+"' 포지션 보강 시급… 새 얼굴 물색 중",
      deck:LN.name+' 구단 전력 '+nc.str+' · "'+ptxt+' 자리에 즉시 전력감이 필요하다"',
      paras:[nc.name+particle(nc.name,'iga')+' 이번 이적시장에서 '+np.join(', ')+' 포지션 보강을 최우선 과제로 삼고 있다. 시즌을 치르며 드러난 전력 공백을 메우겠다는 계산이다.',
        pick(['구단 관계자는 "지금 전력으로는 시즌을 끝까지 버티기 어렵다. 해당 포지션에 바로 뛸 수 있는 선수가 필요하다"고 말했다.',
          '전력진 내부에서도 "해당 자리 보강 없이는 상위권 경쟁이 힘들다"는 의견이 나온다는 전언이다.',
          '감독은 최근 기자회견에서 "선수 구성이 아직 완성되지 않았다"며 보강 의지를 내비쳤다.']),
        '구단은 아직 영입 대상 명단을 공개하지 않았지만, 에이전트 업계에서는 "'+nc.name+'가 '+np.join('·')+' 자원을 먼저 찾고 있다"는 이야기가 돌고 있다.'],
      stats:[{k:'리그',v:LN.short||''},{k:'구단 전력',v:nc.str},{k:'보강',v:ptxt}],
      needPos:np,clubId:o.clubId});
  }
  if(type==='feature'){
    by=bylineFor(['pitch','lab','asia']);
    if(o.topic==='open'){
      return mkArt({type:'feature',cls:'col',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
        kicker:'에이전트 칼럼',
        headline:'"선수와 구단 사이, 그 좁은 문을 여는 사람"',
        deck:G.agency.name+' '+repName()+' · 신생 에이전시의 첫 걸음',
        paras:['축구 시장에서 에이전트는 욕심쟁이로 그려질 때가 많다. 하지만 실제로는 선수와 구단 사이에서 가장 현실적인 언어를 통역하는 사람이다.',
          '계약서 한 장에 담기는 숫자는 곧 선수의 10년이다. 그래서 나는 이 일을 사업이 아니라 신뢰의 문제로 본다.',
          '작은 사무소에서 시작했지만, 곧 한국과 일본 1부 무대에서도 우리 이름이 나오게 만들겠다.'],
        seal:'곽'});
    }
    if(o.topic==='sign'){
      p=findPlayer(o.playerId);
      if(!p) return null;
      return mkArt({type:'sign',cls:'mag',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
        kicker:'에이전트 계약',
        headline:G.agency.name+', '+p.name+'와 전속 계약',
        deck:'"성장 곡선이 가파르다" — '+repName(),
        paras:[p.name+particle(p.name,'iga')+' '+G.agency.name+'과 손잡았다. 소속팀은 '+(p.clubId?CLUBS[p.clubId].name:'미정')+'.',
          repName()+'는 "기본기가 탄탄하고 무엇보다 배우는 속도가 빠르다"고 평가했다.',
          '대행사는 이적·재계약 협상을 전담한다.'],playerId:p.id,clubId:p.clubId});
    }
    if(o.topic==='agency_level'){
      return mkArt({type:'feature',cls:'col',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
        kicker:'업계',
        headline:G.agency.name+' 입지 Lv.'+o.rep+' 달성… "'+REP_TITLE[o.rep-1]+' 반열"',
        deck:'소속 선수 활약·이적 성사가 만든 성장',
        paras:[G.agency.name+particle(G.agency.name,'iga')+' 에이전시 입지 Lv.'+o.rep+'에 올랐다.',
          '업계는 "최근 이적 시장에서 존재감이 커졌다"며 "구단들도 이 대행사의 전화를 받는다"고 평가했다.',
          '대표는 "선수의 커리어가 먼저"라며 "다음 목표는 유럽 무대"라고 밝혔다.'],seal:'에이전트'});
    }
    if(o.topic==='branch'){
      return mkArt({type:'feature',cls:'col',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
        kicker:'에이전시',
        headline:G.agency.name+', '+o.region+' 스카우트 망 개방… "무대를 넓힌다"',
        deck:o.desc+' — 지사·네트워크 구축',
        paras:[G.agency.name+particle(G.agency.name,'iga')+' '+o.region+' 지역 스카우트 망을 열었다.',
          '이번 결정으로 '+o.desc+' 무대의 선수 접촉과 구단 협상이 가능해졌다.',
          repName()+'는 "한국에서 기반을 다진 뒤 다음 시장으로 넓혀 가겠다"고 밝혔다.'],seal:'에이전트'});
    }
    if(o.topic==='summerFA'){
      return mkArt({type:'feature',cls:'tab',media:MEDIA[by.media].name,mast:MEDIA[by.media].tag,reporter:by.name,
        kicker:'이적시장',
        headline:'7월 1일 여름 FA 시장 활짝… 계약 만료 선수 '+(o.count||'수십')+'명 대거 풀렸다',
        deck:'각 리그 계약 만료 선수가 한꺼번에 시장으로 · 에이전트들도 분주',
        paras:['7월 1일을 기준으로 각 리그의 계약 만료 선수들이 FA 신분이 되면서 시장에 대거 나왔다.',
          '출전 기회를 찾는 중고참과 가능성을 남긴 젊은 선수가 섞여 있어, 에이전트 협상이 빨라지는 시기다.',
          G.agency.name+'은 "발이 빠른 선수를 먼저 접촉해 전속 계약을 마무리하겠다"고 밝혔다.'],
        seal:'에이전트'});
    }
    return null;
  }
  return null;
}
