/* =========================================================
   로스터 에디터 — 리그·구단·대회 이름 수정 / JSON 내보내기·불러오기
   저장 위치: localStorage['pa_custom_roster_v1']
   ========================================================= */
var RE = { draft: null, lg: 'kr1', tab: 'clubs', msg: '', pasteOpen: false, dirty: false, open: false };

function openRosterEditor(){
  RE.draft = rosterSnapshot();
  RE.lg = (UI && UI.league && LEAGUES[UI.league]) ? UI.league : 'kr1';
  RE.tab = 'clubs';
  RE.msg = '';
  RE.dirty = false;
  RE.open = true;
  UI.sheet = { type: 'roster' };
  renderSheet();
}

function reSave(){
  try{
    if(typeof localStorage==='undefined' || !RE.draft) return;
    localStorage.setItem(ROSTER_KEY, JSON.stringify(RE.draft));
  }catch(e){}
}
var reSaveT = null;
function reSaveSoon(){
  if(reSaveT) clearTimeout(reSaveT);
  reSaveT = setTimeout(function(){ reSaveT = null; reSave(); }, 350);
}

/* 편집값을 실제 월드에 반영 (시트는 다시 그리지 않아 입력 포커스가 유지된다) */
function reApplyField(kind, id, payload, val){
  var d = RE.draft; if(!d) return;
  if(kind === 'lgname' || kind === 'lgshort'){
    if(!d.leagues[id]) d.leagues[id] = { name: '', short: '' };
    if(kind === 'lgname') d.leagues[id].name = val; else d.leagues[id].short = val;
  } else if(kind === 'club'){
    if(!d.clubs[id]) return;
    d.clubs[id][payload] = val;
  } else if(kind === 'cont'){
    if(!d.continentals[id]) d.continentals[id] = { name: '', short: '' };
    if(payload === 'short') d.continentals[id].short = val; else d.continentals[id].name = val;
  } else if(kind === 'cup'){
    d.nationalCups[id] = val;
  } else if(kind === 'po'){
    d.playoffs[id] = val;
  }
  applyRosterOverrides(d);
  syncRosterNames();
  RE.dirty = true;
  reSaveSoon();
}

function reLeagueOptions(sel){
  var html = '', conf = null, i, lg, L;
  var order = ['KOR', 'JPN', 'EUR', 'ASI', 'ARB', 'AME', 'SAM', 'AFR'];
  for(var ci = 0; ci < order.length; ci++){
    conf = order[ci];
    var inner = '';
    for(i = 0; i < LEAGUE_ORDER.length; i++){
      lg = LEAGUE_ORDER[i]; L = LEAGUES[lg];
      if(!L || L.conf !== conf) continue;
      inner += '<option value="' + lg + '"' + (lg === sel ? ' selected' : '') + '>' + esc(L.name) + '</option>';
    }
    if(inner) html += '<optgroup label="' + esc(CONF_LABEL[conf] || conf) + '">' + inner + '</optgroup>';
  }
  return html;
}

function sheetRoster(){
  var d = RE.draft || rosterSnapshot();
  var h = '<div class="sheet">';
  h += '<div class="sheet-bar"><b>⚙️ 로스터 에디터</b><button class="xbtn" data-act="close">✕</button></div>';
  h += '<div class="hint" style="margin-bottom:10px">리그·구단·대회 이름을 바꾸면 순위표·뉴스·메일·이적 화면에 바로 반영되고 이 브라우저에 자동 저장됩니다.</div>';
  h += '<div class="re-tabs">';
  h += '<button class="re-tab' + (RE.tab === 'clubs' ? ' on' : '') + '" data-act="reTab" data-id="clubs">리그·구단</button>';
  h += '<button class="re-tab' + (RE.tab === 'cups' ? ' on' : '') + '" data-act="reTab" data-id="cups">대회 이름</button>';
  h += '<button class="re-tab' + (RE.tab === 'json' ? ' on' : '') + '" data-act="reTab" data-id="json">JSON</button>';
  h += '</div>';

  if(RE.msg) h += '<div class="re-msg">' + esc(RE.msg) + '</div>';

  if(RE.tab === 'clubs'){
    h += '<div class="fld"><label>리그 선택</label><select id="reLeague" data-rk="lgpick">' + reLeagueOptions(RE.lg) + '</select></div>';
    var L = LEAGUES[RE.lg], LD = d.leagues[RE.lg] || { name: L ? L.name : '', short: L ? L.short : '' };
    h += '<div class="re-row2">';
    h += '<div class="fld"><label>리그 이름</label><input type="text" maxlength="30" data-rk="lgname" data-id="' + RE.lg + '" value="' + esc(LD.name) + '"/></div>';
    h += '<div class="fld"><label>짧은 이름</label><input type="text" maxlength="10" data-rk="lgshort" data-id="' + RE.lg + '" value="' + esc(LD.short) + '"/></div>';
    h += '</div>';
    h += '<div class="sec-hd" style="margin-top:14px"><h2>구단 이름 <span class="more">' + (d.clubs[RE.lg] ? d.clubs[RE.lg].length : 0) + '곳</span></h2></div>';
    h += '<div class="re-clubs">';
    var arr = d.clubs[RE.lg] || [];
    for(var i = 0; i < arr.length; i++){
      h += '<div class="re-club"><span class="re-no">' + (i + 1) + '</span>' +
        '<input type="text" maxlength="24" data-rk="club" data-id="' + RE.lg + '" data-p="' + i + '" value="' + esc(arr[i]) + '"/></div>';
    }
    h += '</div>';
  } else if(RE.tab === 'cups'){
    h += '<div class="sec-hd"><h2>대륙 대항전</h2></div>';
    for(var ci = 0; ci < CONTINENTALS.length; ci++){
      var co = CONTINENTALS[ci], cv = d.continentals[co.id] || { name: co.name, short: co.short };
      h += '<div class="re-row2">';
      h += '<div class="fld"><label>' + esc(co.id) + ' 이름</label><input type="text" maxlength="30" data-rk="cont" data-id="' + co.id + '" data-p="name" value="' + esc(cv.name) + '"/></div>';
      h += '<div class="fld"><label>짧은 이름</label><input type="text" maxlength="10" data-rk="cont" data-id="' + co.id + '" data-p="short" value="' + esc(cv.short) + '"/></div>';
      h += '</div>';
    }
    h += '<div class="sec-hd" style="margin-top:14px"><h2>자국 컵대회 <span class="more">' + NATIONAL_CUPS.length + '개</span></h2></div>';
    for(var ni = 0; ni < NATIONAL_CUPS.length; ni++){
      var nc = NATIONAL_CUPS[ni];
      h += '<div class="fld"><label>' + esc(nc.id) + '</label><input type="text" maxlength="34" data-rk="cup" data-id="' + nc.id + '" value="' + esc(d.nationalCups[nc.id] || nc.name) + '"/></div>';
    }
    h += '<div class="sec-hd" style="margin-top:14px"><h2>승강 플레이오프</h2></div>';
    for(var pi = 0; pi < PO_DEFS.length; pi++){
      var po = PO_DEFS[pi];
      h += '<div class="fld"><label>' + esc(po.id) + '</label><input type="text" maxlength="34" data-rk="po" data-id="' + po.id + '" value="' + esc(d.playoffs[po.id] || po.name) + '"/></div>';
    }
  } else {
    h += '<div class="re-json">';
    h += '<button class="btn btn-p" data-act="reCopy">📋 JSON 복사</button>';
    h += '<button class="btn btn-o" data-act="reDownload">⬇️ JSON 파일 저장</button>';
    h += '<label class="btn btn-o re-filebtn">📂 JSON 파일 불러오기<input type="file" accept=".json,application/json" data-rk="refile" style="display:none"/></label>';
    h += '<button class="btn btn-o" data-act="rePasteToggle">📝 붙여넣기로 불러오기</button>';
    h += '<button class="btn btn-d" data-act="reReset">↺ 기본 가명 로스터로 초기화</button>';
    h += '</div>';
    if(RE.pasteOpen){
      h += '<div class="fld" style="margin-top:10px"><label>로스터 JSON 붙여넣기</label>' +
        '<textarea id="rePaste" placeholder="{ &quot;schema&quot;: &quot;football-agent-roster&quot;, ... }" style="min-height:150px"></textarea>' +
        '<button class="btn btn-p" style="width:100%;margin-top:8px" data-act="rePasteLoad">불러오기</button></div>';
    }
    h += '<div class="hint" style="margin-top:12px">파일 형식: {schema, version, leagues{id:{name,short}}, clubs{리그id:[구단명…]}, continentals{id:{name,short}}, nationalCups{id:이름}, playoffs{id:이름}}. 일부 항목만 있어도 그 부분만 적용됩니다.</div>';
  }

  h += '<div class="re-foot">';
  h += '<button class="btn btn-p" data-act="close">닫기 (자동 저장됨)</button>';
  h += '</div>';
  h += '</div>';
  return h;
}

/* ---------- JSON 처리 ---------- */
function reMerge(base, inc){
  var out = JSON.parse(JSON.stringify(base)), k, i, j;
  if(!inc || typeof inc !== 'object') return out;
  if(inc.leagues && typeof inc.leagues === 'object'){
    for(k in inc.leagues){ if(!has(inc.leagues, k) || !LEAGUES[k]) continue;
      var L = inc.leagues[k] || {};
      if(typeof L.name === 'string' && L.name.trim()) out.leagues[k].name = L.name.trim().slice(0, 30);
      if(typeof L.short === 'string' && L.short.trim()) out.leagues[k].short = L.short.trim().slice(0, 10);
    }
  }
  if(inc.clubs && typeof inc.clubs === 'object'){
    for(k in inc.clubs){ if(!has(inc.clubs, k) || !out.clubs[k]) continue;
      var arr = inc.clubs[k];
      if(!arr || !arr.length) continue;
      for(j = 0; j < out.clubs[k].length && j < arr.length; j++){
        if(typeof arr[j] === 'string' && arr[j].trim()) out.clubs[k][j] = arr[j].trim().slice(0, 24);
      }
    }
  }
  if(inc.continentals && typeof inc.continentals === 'object'){
    for(k in inc.continentals){ if(!has(inc.continentals, k)) continue;
      for(i = 0; i < CONTINENTALS.length; i++){
        if(CONTINENTALS[i].id !== k) continue;
        var C = inc.continentals[k] || {};
        if(typeof C.name === 'string' && C.name.trim()) out.continentals[k].name = C.name.trim().slice(0, 30);
        if(typeof C.short === 'string' && C.short.trim()) out.continentals[k].short = C.short.trim().slice(0, 10);
      }
    }
  }
  if(inc.nationalCups && typeof inc.nationalCups === 'object'){
    for(k in inc.nationalCups){ if(!has(inc.nationalCups, k)) continue;
      if(!out.nationalCups[k]) continue;
      if(typeof inc.nationalCups[k] === 'string' && inc.nationalCups[k].trim()) out.nationalCups[k] = inc.nationalCups[k].trim().slice(0, 34);
    }
  }
  if(inc.playoffs && typeof inc.playoffs === 'object'){
    for(k in inc.playoffs){ if(!has(inc.playoffs, k)) continue;
      if(!out.playoffs[k]) continue;
      if(typeof inc.playoffs[k] === 'string' && inc.playoffs[k].trim()) out.playoffs[k] = inc.playoffs[k].trim().slice(0, 34);
    }
  }
  return out;
}

/* 로스터 JSON 가져오기 — 문자열/객체 모두 허용. 편집기 상태와 월드에 즉시 반영 */
function importRoster(input){
  var o = input;
  if(typeof input === 'string'){
    try{ o = JSON.parse(input); }catch(e){ return { ok:false, error:'json' }; }
  }
  if(!o || typeof o !== 'object' || Object.prototype.toString.call(o) === '[object Array]') return { ok:false, error:'shape' };
  if(!o.clubs && !o.leagues && !o.continentals && !o.nationalCups && !o.playoffs) return { ok:false, error:'empty' };
  RE.draft = reMerge(rosterSnapshot(), o);
  applyRosterOverrides(RE.draft);
  syncRosterNames();
  reSave();
  var n = 0, k;
  for(k in RE.draft.clubs) if(has(RE.draft.clubs, k)) n += RE.draft.clubs[k].length;
  return { ok:true, leagues:Object.keys(RE.draft.leagues).length, clubs:n };
}

/* 로스터 JSON 내보내기 — 지금 월드(편집 중 값 포함)를 문자열로 */
function exportRoster(){
  return JSON.stringify(RE.draft || rosterSnapshot(), null, 1);
}

function reLoadText(txt, label){
  var r = importRoster(txt);
  if(!r.ok){
    RE.msg = r.error === 'json' ? '❌ JSON 형식이 아닙니다. 파일 내용을 확인해 주세요.'
           : r.error === 'empty' ? '❌ leagues·clubs 등 로스터 항목이 없습니다.'
           : '❌ 로스터 JSON이 아닙니다.';
    renderSheet();
    return false;
  }
  RE.msg = '✅ ' + (label || 'JSON') + ' 불러오기 완료 — 리그 ' + r.leagues + '개 · 구단 ' + r.clubs + '곳';
  render();
  return true;
}

function reDownload(){
  try{
    var txt = exportRoster();
    var blob = new Blob([txt], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'football-agent-roster.json';
    document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); if(a.parentNode) a.parentNode.removeChild(a); }, 1200);
    RE.msg = '⬇️ 로스터 JSON 파일을 저장했습니다.';
  }catch(e){ RE.msg = '❌ 파일 저장에 실패했습니다.'; }
  renderSheet();
}

function reCopy(){
  var txt = JSON.stringify(RE.draft || rosterSnapshot());
  function done(){ RE.msg = '📋 로스터 JSON을 클립보드에 복사했습니다.'; renderSheet(); }
  function fail(){
    try{
      var ta = document.createElement('textarea');
      ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy');
      document.body.removeChild(ta); done();
    }catch(e){ RE.msg = '❌ 복사에 실패했습니다. JSON 탭의 파일 저장을 이용해 주세요.'; renderSheet(); }
  }
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(txt).then(done, fail);
  } else fail();
}

function reReset(){
  try{ localStorage.removeItem(ROSTER_KEY); }catch(e){}
  applyRosterOverrides(ROSTER_BASE);
  syncRosterNames();
  RE.draft = rosterSnapshot();
  RE.msg = '↺ 기본 가명 로스터로 되돌렸습니다.';
  render();
}

/* ---------- 이벤트 ---------- */
document.addEventListener('click', function(e){
  var t = e.target;
  var el = t && t.closest ? t.closest('[data-act]') : null;
  if(!el) return;
  var act = el.getAttribute('data-act'), id = el.getAttribute('data-id') || '';
  if(act === 'rosterOpen'){
    if(e.preventDefault) e.preventDefault();
    openRosterEditor();
  } else if(act === 'reTab'){
    RE.tab = id || 'clubs'; RE.msg = '';
    renderSheet();
  } else if((act === 'close' || act === 'scrim') && RE.open){
    RE.open = false; RE.dirty = false;
    render();
  } else if(act === 'reCopy'){ reCopy(); }
  else if(act === 'reDownload'){ reDownload(); }
  else if(act === 'reReset'){ reReset(); }
  else if(act === 'rePasteToggle'){ RE.pasteOpen = !RE.pasteOpen; renderSheet(); }
  else if(act === 'rePasteLoad'){
    var ta = $('rePaste');
    reLoadText(ta ? ta.value : '', '붙여넣은 JSON');
  }
});

document.addEventListener('input', function(e){
  var t = e.target; if(!t || !t.getAttribute) return;
  var rk = t.getAttribute('data-rk');
  if(!rk || rk === 'lgpick' || rk === 'refile') return;
  reApplyField(rk, t.getAttribute('data-id') || '', t.getAttribute('data-p'), t.value);
});

document.addEventListener('change', function(e){
  var t = e.target; if(!t || !t.getAttribute) return;
  var rk = t.getAttribute('data-rk');
  if(rk === 'lgpick'){ RE.lg = t.value; renderSheet(); return; }
  if(rk === 'refile'){
    var f = t.files && t.files[0]; if(!f) return;
    var fr = new FileReader();
    fr.onload = function(){ reLoadText(fr.result, f.name); };
    fr.onerror = function(){ RE.msg = '❌ 파일을 읽지 못했습니다.'; renderSheet(); };
    fr.readAsText(f, 'utf-8');
  }
});
