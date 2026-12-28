'use strict';

/* 後院日誌（渲染 / 日誌詳情 / 戰鬥詳情 / 離線詳情） */
/* 由 21-garden.js 拆分而來，加載順序 21a → 21b → 21c → 21d → 21e，
 * 21d/21e 依賴 21a/21b/21c；21c 依賴 21a/21b。
 * 跨文件共享符號（GARDEN_TABS / _gardenActiveTab / _gardenTickTimer /
 *   _gardenActors / _gardenActorTimer / _gardenActorCanvasRAF）
 * 以 var = window.xxx = 形式暴露。 */

function _bindGardenLogItems(bd, entry){
  uiBindItemGroups(bd,{returnFn:function(){ _openGardenLogDetail(entry); }});
}

function _openGardenLogDetail(entry){
  if(!entry || !entry.detail) return;
  const d = entry.detail;
  if(d.type === 'merchant_batch'){ _openMerchantBatchDetail(entry); return; }
  if(d.type === 'offline_garden'){ _openOfflineGardenDetail(entry); return; }
  const body = uiEmptyHint('暫無詳情');
  const ft = document.createElement('div');
  ft.className = 'modal-ft';
  ft.innerHTML = '';
  openModal({ title: '詳情', body: body, footer: ft });
}


function _openMerchantBatchDetail(entry){
  const d = entry.detail;
  const _keys = ['food','seed','throw','ammo'];
  let body = '';
  for(const _k of _keys){
    const _line = d.lines && d.lines[_k];
    if(!_line || !_line.items || !_line.items.length) continue;
    const _meta = _gardenMerchantLineMeta(_k) || { title: _k }, key = 'gl.mb_' + _k;
    body += '<section>' + uiCategoryHeader(key,_meta.icon + ' ' + _meta.title + ' · ' + (_line.batches||0) + ' 批',null)
      + '<div data-ui-cat-body' + (uiCategoryCollapsed(key) ? ' hidden' : '') + '>';
    const _items = _line.items.slice().sort(sortItemEntries);
    for(const _it of _items){
      body += uiItemRow({
        id:_it.id,rarity:_it.rarity,sub:'',count:_it.count,
        name:_it.id === 'food' ? '食物' : undefined,
        iconHtml:_it.id === 'food' ? currencyIconHtml('food',30) : undefined,
        clickable:_it.id !== 'food',
        style:_it.id === 'food' ? 'cursor:default' : ''
      });
    }
    body += '</div></section>';
  }
  if(!body) body = uiEmptyHint('無產出資料');
  const ft = document.createElement('div');
  ft.className = 'modal-ft';
  ft.innerHTML = '';
  const bd = openModal({ title: '產線結算', body: body, footer: ft });
  _bindGardenLogItems(bd, entry);
}


function _openOfflineGardenDetail(entry){
  const d = entry.detail, items = [];
  let body = '<div style="font-size:11px;color:#7a6f60;margin-bottom:8px;line-height:1.5">' + (typeof uiTextWithIcons === 'function' ? uiTextWithIcons(entry.text || '',14) : escapeHtml(entry.text || '')) + '</div>';
  function addMap(map){
    if(!map) return;
    for(const k in map){ const sp = k.split('@'); items.push({ id:sp[0],rarity:sp[1],count:map[k] }); }
  }
  addMap(d.crops);addMap(d.seeds);addMap(d.liquor);
  if(d.mats){ for(const k in d.mats) items.push({ id:k,rarity:'一般',count:d.mats[k] }); }
  if(d.merchant){
    for(const key of ['seed','throw','ammo']){
      const src = d.merchant[key]; if(!src) continue;
      for(const k in src) items.push(src[k]);
    }
    if(d.merchant.foodBatches > 0) items.push({ id:'food',rarity:'一般',count:d.merchant.foodBatches });
  }
  body += uiItemGroups(items,{namespace:'offlineGarden'});
  const ft = document.createElement('div');
  ft.className = 'modal-ft';
  ft.innerHTML = '';
  const bd = openModal({ title: '離線後院', body: body, footer: ft });
  _bindGardenLogItems(bd, entry);
}


function _openBattleLogDetail(entry){
  if(!entry) return;
  /* rev-fix-raid-battleLog: 新格式 entry.summary，舊格式 entry 本身 */
  const _s = entry.summary || entry;
  const win = entry.win;
  let body = '<div class="detail-title ' + (win?'r-傳奇':'r-破舊') + '">' + (win?uiStaticIconHtml('nav-combat',18)+' 勝利':uiStaticIconHtml('skull',18)+' 失敗') + '</div>';
  body += '<div class="detail-sub">' + escapeHtml(entry.region || '') + '</div>';
  body += uiStatLine(_s.durationMs ? '時長' : '回合',_s.durationMs ? Math.max(1,Math.round(_s.durationMs / 1000)) + ' s' : (_s.rounds || 0));
  body += uiStatLine('存活守衛',fmtNum(_s.guardAlive || 0) + ' / ' + fmtNum(_s.guardTotal || 0));
  body += uiStatLine('來襲敵人',fmtNum(_s.enemyCount || 0));
  body += uiStatLine('消耗彈藥',fmtNum(_s.ammoUsed || 0) + ' 發');
  body += uiStatLine('造成傷害',fmtNum(_s.totalDmg || 0));
  if(_s.guardAmmoList && _s.guardAmmoList.length){
    body += '<div class="divider"></div><div style="font-size:11px;color:#e8a33d;margin-bottom:4px">守衛表現</div>';
    for(const ga of _s.guardAmmoList){
      body += uiStatLine(ga.name,ga.ammoName + ' ×' + fmtNum(ga.count) + ' · 傷害 ' + fmtNum(ga.dmg));
    }
  }
  if(!win && _s.broken && _s.broken.length){
    body += '<div class="divider"></div><div style="color:#e05252;font-size:11px">損壞地塊 ' + _s.broken.length + ' 處</div>';
  }
  if(!win && _s.stolen && _s.stolen.length){
    body += uiReportItems('掠奪',_s.stolen,{namespace:'raid.stolen',tone:'loss'});
  }
  if(win && _s.loot && _s.loot.length){
    body += uiReportItems('獲得',_s.loot,{namespace:'raid.loot',tone:'gain'});
  }
  const ft = document.createElement('div');
  ft.className = 'modal-ft';
  ft.innerHTML = '';
  const bd = openModal({ title: '戰鬥詳情', body: body, footer: ft });
  uiBindItemGroups(bd,{returnFn:function(){ _openBattleLogDetail(entry); }});
}

/* rev-fix-raid-realtime-log: 只更新右欄（戰鬥日誌），不重建左欄（生產日誌） */
window.GARDEN_BATTLE_ENTRY_LOG_LIMIT = 100;
window._gardenTrimBattleEntryLog = function(entry){
  if(!entry) return;
  const limit = window.GARDEN_BATTLE_ENTRY_LOG_LIMIT;
  for(const key of ['kills','status']){
    const list = entry[key];
    if(Array.isArray(list) && list.length > limit) list.splice(0,list.length-limit);
  }
};

function _gardenLogTime(t){
  if(!t) return '';
  const d = new Date(t);
  return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
}

function _gardenBattleKillHtml(kill){
  const time = _gardenLogTime(kill.t);
  return '<div class="garden-log-line raid-log-kill" style="padding-left:0;border-left:none">'
    + (time ? '<span class="gl-time">' + time + '</span> ' : '') + (kill.html || '') + '</div>';
}
function _gardenBattleStatusHtml(status, includeStatusTime){
  const time = includeStatusTime ? _gardenLogTime(status.t) : '';
  return '<div class="garden-log-line raid-log-status' + (status.cls ? ' ' + status.cls : '')
    + '" style="padding-left:0;border-left:none">'
    + (time ? '<span class="gl-time">' + time + '</span> ' : '') + (status.html || '') + '</div>';
}
function _gardenBattleSummaryHtml(entry, index){
  const sum = entry.summary;
      const text = (entry.win ? uiStaticIconHtml('nav-combat',14)+' 防禦成功' : uiStaticIconHtml('skull',14)+' 後院失守') + ' · ' + (entry.region || '')
    + ' · 擊殺 ' + (sum.enemyCount || 0) + ' · 彈藥 ' + (sum.ammoUsed || 0) + ' · 傷害 ' + (sum.totalDmg || 0);
  const time = _gardenLogTime(entry.t);
  return '<div class="garden-log-line raid-log-summary" data-battle-idx="' + index + '" data-battle-id="' + entry.logId
    + '" style="padding-left:0;border-left:none;cursor:pointer;text-decoration:underline dotted;color:#e8a33d">'
    + (time ? '<span class="gl-time">' + time + '</span> ' : '') + text + '</div>';
}
function _gardenBattleLogHtml(battleLog, includeStatusTime){
  if(!battleLog.length) return '<div class="gs-empty" style="position:static;padding:20px 0">暫無戰鬥</div>';
  let html = '';
  for(let i = 0; i < battleLog.length; i++){
    const entry = battleLog[i];
    for(const kill of entry.kills || []) html += _gardenBattleKillHtml(kill);
    for(const status of entry.status || []) html += _gardenBattleStatusHtml(status, includeStatusTime);
    if(entry.summary) html += _gardenBattleSummaryHtml(entry, i);
  }
  return html;
}
const _gardenBattleRenderStates = new WeakMap();
function _gardenBattleRenderReset(wrap, battleLog, includeStatusTime){
  wrap.innerHTML = _gardenBattleLogHtml(battleLog, includeStatusTime);
  _gardenBattleRenderStates.set(wrap, battleLog.map(function(entry, index){
    return { kills:(entry.kills || []).length, status:(entry.status || []).length,
      summary:JSON.stringify(entry.summary || null), summaryNode:entry.summary ? wrap.querySelector('[data-battle-idx="' + index + '"]') : null };
  }));
}
function _gardenBattleLogScrollSoon(wrap){
  if(wrap._gardenBattleScrollScheduled) return;
  wrap._gardenBattleScrollScheduled = true;
  requestAnimationFrame(function(){
    wrap._gardenBattleScrollScheduled = false;
    wrap.scrollTop = wrap.scrollHeight;
  });
}
function _gardenRefreshBattleLogNow(){
  try {
    if(typeof _gardenActiveTab === 'undefined' || _gardenActiveTab !== 'log') return;
    const page = document.getElementById('garden-page');
    if(!page || !page.classList.contains('on')) return;
    const box = page.querySelector('#gp-content');
    const wrap = box && box.querySelector('.gs-wrap[data-col="battle"]');
    if(!wrap) return;
    const battleLog = (state.garden && state.garden.battleLog) || [];
    let states = _gardenBattleRenderStates.get(wrap);
    if(!states){ _gardenBattleRenderReset(wrap, battleLog, false); return; }
    if(!states.length && battleLog.length) wrap.innerHTML = '';
    function appendHtml(wrap, html, summaryNode){
      const template = document.createElement('template');template.innerHTML = html.trim();
      const node = template.content.firstChild;if(!node) return;
      if(summaryNode && summaryNode.isConnected) wrap.insertBefore(node, summaryNode);else wrap.appendChild(node);
    }
    for(let i = 0; i < battleLog.length; i++){
      const entry = battleLog[i], previous = states[i] || { kills:0, status:0, summary:'null', summaryNode:null };
      let summaryNode = previous.summaryNode && previous.summaryNode.isConnected ? previous.summaryNode : wrap.querySelector('[data-battle-idx="' + i + '"]');
      const kills = entry.kills || [], status = entry.status || [];
      for(let k = previous.kills; k < kills.length; k++) appendHtml(wrap, _gardenBattleKillHtml(kills[k]), summaryNode);
      for(let s = previous.status; s < status.length; s++) appendHtml(wrap, _gardenBattleStatusHtml(status[s], false), summaryNode);
      const signature = JSON.stringify(entry.summary || null);
      if(signature !== previous.summary){
        if(entry.summary){
          const html = _gardenBattleSummaryHtml(entry, i);
          if(summaryNode) summaryNode.outerHTML = html;else appendHtml(wrap, html, null);
        } else if(summaryNode) summaryNode.remove();
        previous.summary = signature;
        summaryNode = entry.summary ? wrap.querySelector('[data-battle-idx="' + i + '"]') : null;
      }
      previous.kills = kills.length;previous.status = status.length;previous.summaryNode = summaryNode;
      states[i] = previous;
    }
    states.length = battleLog.length;
    _gardenBattleLogScrollSoon(wrap);
  } catch(e){}
}

function renderGardenLog(box){
  if(!box) return;
  const log = (state.garden && state.garden.log) || [];
  const battleLog = (state.garden && state.garden.battleLog) || [];
  if(window._gardenEnsureLogIds) window._gardenEnsureLogIds(state.garden);
  let left = '';
  if(!log.length){
    left = '<div class="gs-empty" style="position:static;padding:20px 0">暫無記錄</div>';
  } else {
    for(let i = 0; i < log.length; i++){
      const e = log[i];
      const clickAttr = e.detail ? ' data-log-id="' + e.logId + '"' : '';
      const lineText = e.detail && e.detail.type === 'offline_garden' && typeof uiTextWithIcons === 'function'
        ? uiTextWithIcons(e.text || '',14) : (e.text || '');
      left += '<div class="garden-log-line ' + (e.cls||'') + '"' + clickAttr + '><span class="gl-time">' + _gardenLogTime(e.t) + '</span> ' + lineText + '</div>';
    }
  }
  let _lw = box.querySelector('.gs-wrap[data-col="prod"]'), _rw = box.querySelector('.gs-wrap[data-col="battle"]');
  if(!_lw || !_rw){
    box.innerHTML = '<div class="gs-cols">' +
      '<div class="gs-col" style="padding:0 6px;border-left:none"><div class="gs-wrap" data-col="prod">' + left + '</div></div>' +
      '<div class="gs-col" style="padding:0 6px;border-left:1px solid #e8a33d"><div class="gs-wrap" data-col="battle"></div></div>' +
      '</div>';
    _lw = box.querySelector('.gs-wrap[data-col="prod"]');
    _rw = box.querySelector('.gs-wrap[data-col="battle"]');
    if(_rw) _gardenBattleRenderReset(_rw, battleLog, true);
  } else {
    _lw.innerHTML = left;
    _gardenRefreshBattleLogNow();
  }
  requestAnimationFrame(function(){
    if(_lw) _lw.scrollTop = _lw.scrollHeight;
    if(_rw) _rw.scrollTop = _rw.scrollHeight;
  });
}

/* ===== 僕人編號 + 改名 ===== */
