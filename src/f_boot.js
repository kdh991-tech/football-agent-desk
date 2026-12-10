/* =========================================================
   BOOT — 이벤트 · 진행 · 초기화
   ========================================================= */
function toast(msg,kind){
  var el=$('toast'); if(!el) return;
  el.textContent=msg;
  el.className='toast on'+(kind==='err'?' err':'');
  if(toast._t) clearTimeout(toast._t);
  toast._t=setTimeout(function(){ if(el) el.className='toast'; },2600);
}
function refreshDraft(){
  var nEl=$('cfNews');
  if(nEl&&UI&&UI.sheet&&UI.sheet.type==='compose') nEl.textContent=needHintText(curCompose().clubId);
  var t=$('cfBody'); if(!t) return;
  t.value=draftText();
}
function openCompose(pid,cid){
  UI.sheet={type:'compose'};
  renderSheet();
  var psel=$('cfPlayer'), lsel=$('cfLeague'), csel=$('cfClub');
  if(!psel||!lsel) return;
  var pickPid=pid||UI.lastComposePlayer||(G&&G.lastComposePlayer);
  if(pickPid&&findPlayer(pickPid)){ psel.value=pickPid; }
  UI.lastComposePlayer=psel.value;
  if(G) G.lastComposePlayer=psel.value;
  if($('cfPartner')) $('cfPartner').innerHTML=partnerOptions(psel.value);
  var p=findPlayer(psel.value);
  var lg=cid?leagueOfClub(cid):(p&&p.clubId?leagueOfClub(p.clubId):'kr1');
  if(!lg||!G.members[lg]) lg='kr1';
  lsel.value=lg;
  refreshClubSelect();
  if(cid&&csel){ csel.value=cid; }
  if(p&&p.clubId&&csel&&csel.options&&csel.options.length>1){
    for(var i=0;i<csel.options.length;i++){
      if(csel.options[i].value!==p.clubId){ csel.value=csel.options[i].value; break; }
    }
  }
  refreshDraft();
}
function doAdvance(mode){
  G.tick={matches:[],mails:[],news:[],events:[]};
  var before=G.cal.played;
  if(mode==='match'){
    advanceToNextMatch();
    if(G.cal.played===before&&!G.tick.matches.length&&!G.tick.mails.length) toast('별다른 소식 없이 시간이 지났습니다');
  } else {
    advanceDays(+mode);
  }
  save(); render();
  openSheet({type:'digest'});
}
function playerAction(id,act){
  var p=findPlayer(id); if(!p) return;
  if(act==='minutes'){ askMinutes(id); closeSheet(); render(); }
  else if(act==='propose'){ openCompose(id); }
  else if(act==='renew'){ renewOffer(id); render(); }
  else if(act==='release'){
    openSheet({type:'confirm',title:'계약 해지',danger:true,yesLabel:'해지한다',
      text:'정말 '+p.name+' 선수와의 구단 계약을 해지할까요? 선수는 즉시 FA가 되고 에이전시 명성이 하락합니다.',id:id,act2:'release'});
  }
  else if(act==='faoffers'){ requestFAOffers(id); closeSheet(); render(); }
  else if(act==='agency'){ UI.agYears=p.agYears||2; openSheet({type:'agency',id:id}); }
  else if(act==='leak'){ leakRumor(id); closeSheet(); render(); }
  else if(act==='tech'){ investPlayer(id,'tech'); }
  else if(act==='phys'){ investPlayer(id,'phys'); }
  else if(act==='bonus'){ investPlayer(id,'bonus'); }
}
function handleAct(act,id){
  if(act==='tab'){ UI.tab=id; UI.sheet=null; render(); return; }
  if(act==='adv'){ doAdvance(id); return; }
  if(act==='hlg'){ openSheet({type:'hlg',lgShort:id,club:el.getAttribute('data-club')||'',prev:UI.sheet}); return; }
  if(act==='trustList'){ openSheet({type:'trustList'}); return; }
  if(act==='hlgBack'){ UI.sheet=(UI.sheet&&UI.sheet.prev)?UI.sheet.prev:null; renderSheet(); return; }
  if(act==='hlgGo'){ UI.tab='league'; UI.league=id; closeSheet(); render(); return; }
  if(act==='popen'){ openSheet({type:'player',id:id}); return; }
  if(act==='pact'){ return; }
  if(act==='scontact'||act==='scoutsign'){ UI.agYears=UI.agYears||2; openSheet({type:'sign',id:id}); return; }
  if(act==='agyears'){ UI.agYears=clamp(+id,1,6); renderSheet(); return; }
  if(act==='agsign'){
    var sr=signScout(id,UI.agYears||2);
    if(sr&&(sr.ok||sr.declined)){ closeSheet(); render(); } else { renderSheet(); }
    return;
  }
  if(act==='agencyopen'){ closeSheet(); UI.agYears=2; openSheet({type:'agency',id:id}); render(); return; }
  if(act==='agrenew'){ agencyRenew(id,UI.agYears||2); return; }
  if(act==='netopen'){ openBranch(id); return; }
  if(act==='nettrip'){ startTrip(id); return; }
  if(act==='netclose'){
    var R=regionDef(id)||{name:'지부',salary:0};
    openSheet({type:'confirm',title:'지부 철수',danger:true,yesLabel:'철수한다',id:id,act2:'branchclose',
      text:'정말 '+R.name+' 지부를 철수할까요? 영구 열람이 사라지고 현지 직원 월급 '+won(R.salary||0)+' 지출도 끝납니다. 설립비는 돌려받지 못합니다.'});
    return;
  }
  if(act==='srefresh'){ refreshScouts(); render(); return; }
  if(act==='sfilter'){ var sp=id.split(':'); UI.scout[sp[0]]=sp[1]; render(); return; }
  if(act==='dealopen'){ openSheet({type:'deal',id:id}); updateDealPreview(id); return; }
  if(act==='club'){ openSheet({type:'club',id:id}); return; }
  if(act==='visit'){ visitClub(id); closeSheet(); render(); return; }
  if(act==='proposeClub'){ openCompose(null,id); return; }
  if(act==='lsel'){ UI.league=id; if(UI.confed!=='MINE') UI.confed=LEAGUES[id].conf; render(); return; }
  if(act==='rush'){ var rc=rushPlayerDecision(id); closeSheet(); render(); toast('선수 최종 선택 완료! 수수료 '+won(rc||0)); return; }
  if(act==='lgsea'){ UI.lgSeason=(id==='cur'?null:+id); render(); return; }
  if(act==='conf'){
    UI.confed=id; UI._resetLgScroll=true;
    if(id==='MINE'){
      var ml=myPlayerLeagues().list;
      if(ml.length) UI.league=ml[0];
    } else {
      for(var ci=0;ci<LEAGUE_ORDER.length;ci++){ if(LEAGUES[LEAGUE_ORDER[ci]].conf===id){ UI.league=LEAGUE_ORDER[ci]; break; } }
    }
    render(); return;
  }
  if(act==='mbox'){ UI.mailBox=id; render(); return; }
  if(act==='mreadall'){ markAllInboxRead(); render(); return; }
  if(act==='mclear'){
    if(id==='all'){
      openSheet({type:'confirm',title:'받은 편지함 비우기',danger:true,yesLabel:'전부 지운다',act2:'clearmail',
        text:'받은 편지함의 메일 '+inboxCount()+'건을 모두 지웁니다. 수락 대기 중인 제안·회신도 함께 사라지고 되돌릴 수 없습니다. (보낸 편지함은 그대로 둡니다)'});
    } else {
      var cn=clearableMailCount();
      if(cn){ clearInbox('read'); render(); }
      else toast('비울 읽은 메일이 없습니다');
    }
    return;
  }
  if(act==='mcompose'){ openCompose(null); return; }
  if(act==='msclear'){
    if(id==='all'){
      openSheet({type:'confirm',title:'보낸 편지함 비우기',danger:true,yesLabel:'전부 지운다',act2:'clearsent',
        text:'보낸 편지함의 메일 '+sentCount()+'건을 모두 지웁니다. 회신을 기다리던 제안도 함께 사라지지만, 회신이 오면 받은 편지함으로 도착합니다. 되돌릴 수 없습니다. (받은 편지함은 그대로 둡니다)'});
    } else {
      var scn=clearableSentCount();
      if(scn){ clearSent('done'); render(); }
      else toast('비울 완료된 보낸 메일이 없습니다');
    }
    return;
  }
  if(act==='mopen'){ openSheet({type:'mail',id:id}); render(); return; }
  if(act==='nopen'){ openSheet({type:'article',id:id}); return; }
  if(act==='nfilter'){ UI.newsFilter=id; render(); return; }
  if(act==='close'||act==='scrim'){ closeSheet(); return; }
  if(act==='confirmYes'){ confirmYes(); return; }
  if(act==='manualSave'){ manualSave(); return; }
  if(act==='exportSave'){ exportSave(); return; }
  if(act==='agencyStart'){
    var ni=$('setupAgName'), yi=$('setupStartYear');
    var nm=(ni&&ni.value&&ni.value.trim())?ni.value.trim():'스타 에이전시';
    var oi=$('setupOwnerName');
    var ow=(oi&&oi.value&&oi.value.trim())?oi.value.trim():'';
    var sy=(yi&&yi.value)?(+yi.value):2026;
    newGame(sy,nm,true,ow); UI.tab='desk'; closeSheet(); render(); toast(nm+' ('+sy+'년) 설립 완료!'); return;
  }
  if(act==='resetConfirm'){ openSheet({type:'confirm',title:'게임 초기화',danger:true,yesLabel:'처음부터',
      text:'저장된 에이전시 운영 기록이 모두 삭제되고 새 에이전시 설립 화면으로 이동합니다.',act2:'reset'}); return; }
  if(act==='breakAgConfirm'){
    UI.breakReason=UI.breakReason||'실력';
    openSheet({type:'break_agency',id:id});
    return;
  }
  if(act==='breakreason'){ UI.breakReason=id; render(); return; }
  if(act==='breakAgExec'){
    if(breakAgencyContract(id,UI.breakReason||'실력')){ closeSheet(); render(); }
    return;
  }
}
function confirmYes(){
  var s=UI.sheet; if(!s) return;
  if(s.act2==='release'){ releasePlayer(s.id); closeSheet(); render(); }
  else if(s.act2==='breakag'){ if(breakAgencyContract(s.id)){ closeSheet(); render(); } }
  else if(s.act2==='reset'){ newGame(); UI.tab='desk'; openSheet({type:'agency_setup'}); render(); }
  else if(s.act2==='branchclose'){ closeBranch(s.id); closeSheet(); render(); }
  else if(s.act2==='clearmail'){ clearInbox('all'); UI.mailBox='inbox'; closeSheet(); render(); }
  else if(s.act2==='clearsent'){ clearSent('all'); UI.mailBox='sent'; closeSheet(); render(); }
}
function sendCompose(){
  var o=curCompose(), bodyEl=$('cfBody');
  var p=findPlayer(o.playerId);
  if(!p){ toast('선수를 선택하세요','err'); return; }
  var mIds=typeof selectedMultiClubs==='function'?selectedMultiClubs():[];
  if(mIds.length){
    var sent=0, skip=0;
    for(var i=0;i<mIds.length;i++){
      var cid=mIds[i];
      if(p.clubId===cid){ skip++; continue; }
      if(o.kind!=='test'&&!canMovePlayer(p,cid)){ skip++; continue; }
      sendProposal({
        playerId:o.playerId,
        clubId:cid,
        kind:o.kind,
        tone:o.tone,
        partnerId:o.partnerId,
        body:draftTextFor({playerId:o.playerId,clubId:cid,kind:o.kind,tone:o.tone,partnerId:o.partnerId})
      });
      sent++;
    }
    var boxes=document.querySelectorAll('#cfMultiList input[type="checkbox"]:checked');
    for(var j=0;j<boxes.length;j++) boxes[j].checked=false;
    if(typeof refreshComposeLock==='function') refreshComposeLock();
    if(sent){
      toast(sent+'개 구단에 일괄 발송 완료'+(skip?' (마감·소속 '+skip+'곳 제외)':'')+' — 다른 리그도 이어서 보낼 수 있어요');
      render();
    } else {
      toast('발송 가능한 구단이 없습니다','err');
    }
    return;
  }
  if(!o.clubId){ toast('제안할 구단을 선택하세요','err'); return; }
  if(p.clubId===o.clubId){ toast('이미 소속된 구단입니다','err'); return; }
  o.body=bodyEl?bodyEl.value:'';
  sendProposal(o);
  closeSheet(); UI.tab='mail'; UI.mailBox='sent'; render();
}

function submitOfferAct(mid){
  var r=submitOffer(mid);
  if(r&&r.ok){ closeSheet(); render(); toast('구단과 조건 합의 완료! 선수가 최종 선택을 고민 중입니다'); }
  else { render(); toast(r?r.note:'협상 실패','err'); }
}
function dealAct(mid,kind){
  var m=findMail(mid); if(!m||!m.deal||m.deal.done) return;
  var d=m.deal, p=findPlayer(d.playerId), c=CLUBS[d.clubId];
  if(kind==='accept'){
    var res=acceptDeal(mid);
    if(res===false){ render(); return; }
    closeSheet(); render();
    if(res&&res.queued) toast((c?c.name:'구단')+' 조건 합의! '+(p?p.name:'선수')+' 결정 대기 ('+dDot(res.decideAt)+')');
    else toast((p?p.name:'선수')+' → '+(c?c.name:'구단')+' 완료 · 수수료 '+won(res||0));
  } else if(kind==='counter'){ counterDeal(mid); render(); }
  else if(kind==='decline'){ declineDeal(mid); closeSheet(); render(); }
}

document.addEventListener('click',function(e){
  var t=e.target;
  var el=t&&t.closest?t.closest('[data-act]'):null;
  if(!el) return;
  var act=el.getAttribute('data-act'), id=el.getAttribute('data-id')||'', p=el.getAttribute('data-p')||'';
  if(act==='scrim'){ if(t.closest('.sheet')) return; closeSheet(); return; }
  if(act==='pact'){ playerAction(id,p); return; }
  if(act==='deal'){ dealAct(id,p); return; }
  if(act==='tinv'){
    if(p==='accept'){ if(confirmTestInvite(id)){ closeSheet(); render(); } }
    else { if(declineTestInvite(id)){ closeSheet(); render(); } }
    return;
  }
  if(act==='sms'){ answerSms(id,p); return; }
  if(act==='mutual_rel'){ answerMutualRelease(id,p==='yes'); return; }
  if(act==='press_reply'){
    var pm=findMail(id); if(!pm||pm.pressDone) return;
    var quote='';
    if(p==='pos') quote='여러 가능성을 열어두고 긍정적으로 검토 중입니다';
    else if(p==='neu') quote='현재 단계에서는 구체적인 언급이 어렵습니다';
    else if(p==='deny') quote='사실무근이며 현재 소속팀 일정에만 집중하고 있습니다';
    else {
      var qEl=$('pressQuoteInput');
      quote=qEl?String(qEl.value||'').trim():'';
      if(!quote){ toast('입장을 입력해 주세요'); return; }
    }
    pm.pressDone=true; pm.pressQuote=quote;
    var pp=pm.playerId?findPlayer(pm.playerId):null;
    if(pp&&p==='pos') G.rep=Math.min(1000,(G.rep||0)+2);
    if(pp&&p==='deny') pp.trust=clamp((pp.trust||50)+2,0,100);
    publish('press_reply',{playerId:pm.playerId,quote:quote,stance:p});
    save(); render(); toast('신문 기사로 입장이 보도되었습니다');
    return;
  }
  if(act==='rival'){ answerRival(id,p); return; }
  if(act==='submitOffer'){ submitOfferAct(id); return; }
  if(act==='msend'){ sendCompose(); return; }
  if(act==='mcheckAll'||act==='mcheckNone'){
    var on=(act==='mcheckAll');
    var cbs=document.querySelectorAll('#cfMultiList input[type="checkbox"]');
    for(var ci=0;ci<cbs.length;ci++){ if(!cbs[ci].disabled) cbs[ci].checked=on; }
    if(typeof refreshComposeLock==='function') refreshComposeLock();
    return;
  }
  if(act==='tone'){
    UI.tone=id;
    var btns=document.querySelectorAll('#cfTone button');
    for(var bi=0;bi<btns.length;bi++){
      btns[bi].classList.toggle('on', btns[bi].getAttribute('data-id')===id);
    }
    refreshDraft();
    return;
  }
  handleAct(act,id);
});
document.addEventListener('change',function(e){
  var t=e.target;
  if(t&&t.closest&&t.closest('#cfMultiList')){ if(typeof refreshComposeLock==='function') refreshComposeLock(); return; }
  var id=t&&t.id;
  if(id==='saveFileInp'){
    var f=t.files&&t.files[0]; if(!f) return;
    var rd=new FileReader();
    rd.onload=function(){ importSaveText(String(rd.result||'')); };
    rd.readAsText(f);
    t.value='';
    return;
  }
  if(id==='cfLeague'){ refreshClubSelect(); refreshDraft(); return; }
  if(id==='cfPlayer'){
    var p=findPlayer($('cfPlayer').value);
    UI.lastComposePlayer=$('cfPlayer').value;
    if(G) G.lastComposePlayer=UI.lastComposePlayer;
    var pel=$('cfPartner');
    if(pel) pel.innerHTML=partnerOptions($('cfPlayer').value);
    if(p&&p.clubId){
      var lg=leagueOfClub(p.clubId);
      var lsel=$('cfLeague');
      if(lg&&lsel){ lsel.value=lg; }
    }
    refreshClubSelect();
    refreshDraft(); return;
  }
  if(id==='cfClub'||id==='cfKind'){ refreshComposeLock(); refreshDraft(); }
  if((id==='ndRole'||id==='ndBonus'||id==='ndBuyout'||id==='ndRelease')&&UI.sheet&&UI.sheet.type==='deal'){
    updateDealPreview(UI.sheet.id);
  }
});
document.addEventListener('input',function(e){
  var t=e.target; if(!t||!t.id) return;
  if((t.id==='ndSalary'||t.id==='ndYears'||t.id==='ndFee'||t.id==='ndTransfer')&&UI.sheet&&UI.sheet.type==='deal'){
    updateDealPreview(UI.sheet.id);
  }
});

function boot(){
  G=loadGame();
  if(!G){
    var hasRaw=false;
    try{ hasRaw=!!(localStorage.getItem(SAVE_KEY)||localStorage.getItem(BACKUP_KEY)); }catch(e){}
    if(hasRaw){
      try{
        var rawKeep=localStorage.getItem(SAVE_KEY)||localStorage.getItem(BACKUP_KEY);
        if(rawKeep) localStorage.setItem('pitch_agent_rescue_v1',rawKeep);
      }catch(e){}
    }
    newGame(undefined,undefined,undefined,undefined,true);
    if(hasRaw) toast('세이브 로딩 중 오류가 발생해 원본을 보존했습니다. 새로고침해 주세요','err');
  }
  else {
    /* 기존 세이브 호환: 새 대륙 대항전·스카우트 명단 보충 */
    var migrated=false;
    if(G.__mig){ delete G.__mig; migrated=true; }
    if(fixKrScouts()) migrated=true;
    if(migrateLeagues()) migrated=true;
    if(migrateContinental()) migrated=true;
    if(migrateCups()) migrated=true;
    if(topUpScouts()) migrated=true;
    if(migrated) save();
  }
  if(!G.tick) G.tick={matches:[],mails:[],news:[],events:[]};
  if(!G.flags) G.flags={};
  if(!G.flags.intro){
    G.flags.intro=1; save();
    UI.sheet={type:'info',title:'에이전시 데스크 시작하기',
      text:'당신은 '+repName()+'입니다. 선수와 구단 사이에서 계약을 만들어내는 에이전트입니다.\n\n· [+1일] [다음 ▶] [+7일] 을 누르면 시간이 흐릅니다. [다음 ▶] 은 새 메일이나 소속 선수 경기·주요 일정이 있는 날 자동으로 멈춥니다.\n· 처음에는 소속 선수가 0명입니다. [스카우트]에서 한국 유망주·FA를 골라 에이전시 전속 계약(1~6년)을 맺으세요.\n· 전속 계약에는 계약금이 들고, 만료 90일 전부터 재계약할 수 있습니다. 재계약을 미루면 경쟁 에이전트가 접근합니다.\n· 해외 무대는 [스카우트] 탭의 스카우트 망에서 7일 출장을 보내거나 지부를 세우면 열립니다(지부는 매달 월급이 나갑니다).\n\n먼저 [스카우트]에서 첫 선수를 만나 보세요.\n\n· 헤더의 [⚙️ 로스터]에서 리그·구단 이름을 직접 바꾸거나 JSON으로 불러올 수 있습니다.'};
  }
  render();
}
if(typeof window==='undefined'||window.__FA_TEST__!==true){
  boot();
}
