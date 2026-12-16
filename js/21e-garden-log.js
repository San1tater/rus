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
        iconHtml:_it.id === 'food' ? '🍲' : undefined,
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
  const d = entry.detail;
  let body = '<div style="font-size:11px;color:#7a6f60;margin-bottom:8px;line-height:1.5">' + escapeHtml(entry.text || '') + '</div>';
  function _catHtml(key, title, items){
    const ordered = uiMergeItemEntries(items).sort(sortItemEntries);
    if(!ordered.length) return '';
    const fullKey = 'gl.og_' + key, col = uiCategoryCollapsed(fullKey);
    let h = '<section>' + uiCategoryHeader(fullKey,title,ordered.length) + '<div data-ui-cat-body' + (col ? ' hidden' : '') + '>';
    for(const it of ordered){
      const _isFood = it.id === 'food', _extra = typeof GARDEN_EXTRAS !== 'undefined' && GARDEN_EXTRAS[it.id];
      const _clickable = !_isFood && !_extra && !!itemDef(it.id);
      const _iconHtml = _isFood ? '🍲' : (_extra ? _gardenStorageItemIcon(it.id,30) : itemIcon(it.id,30));
      h += uiItemRow({
        id:it.id,rarity:it.rarity,name:itemEntryName(it),sub:'',count:it.count,
        iconHtml:_iconHtml,clickable:_clickable,style:_clickable ? '' : 'cursor:default'
      });
    }
    return h + '</div></section>';
  }
  const _cArr = [], _sArr = [], _mArr = [], _lqArr = [], _tArr = [], _aArr = [];
  if(d.crops){ for(const k in d.crops){ const sp = k.split('@'); _cArr.push({ id: sp[0], rarity: sp[1], count: d.crops[k] }); } }
  if(d.seeds){ for(const k in d.seeds){ const sp = k.split('@'); _sArr.push({ id: sp[0], rarity: sp[1], count: d.seeds[k] }); } }
  if(d.mats){ for(const k in d.mats){ _mArr.push({ id: k, rarity: '一般', count: d.mats[k] }); } }
  if(d.liquor){ for(const k in d.liquor){ const sp = k.split('@'); _lqArr.push({ id: sp[0], rarity: sp[1], count: d.liquor[k] }); } }
  if(d.merchant){
    if(d.merchant.seed) _sArr.push.apply(_sArr,Object.keys(d.merchant.seed).map(function(k){ return d.merchant.seed[k]; }));
    if(d.merchant.throw) _tArr.push.apply(_tArr,Object.keys(d.merchant.throw).map(function(k){ return d.merchant.throw[k]; }));
    if(d.merchant.ammo) _aArr.push.apply(_aArr,Object.keys(d.merchant.ammo).map(function(k){ return d.merchant.ammo[k]; }));
  }
  body += _catHtml('crops', '🌾 作物', _cArr);
  body += _catHtml('seeds', '🌰 種子', _sArr);
  body += _catHtml('throw', '💣 投擲物', _tArr);
  body += _catHtml('ammo', '🎖️ 彈藥', _aArr);
  body += _catHtml('mats', '🔩 材料', _mArr);
  body += _catHtml('liquor', '🍶 私酒', _lqArr);
  if(d.merchant && d.merchant.foodBatches > 0) body += _catHtml('mfood', '🍲 食物', [{ id:'food', rarity:'一般', count: d.merchant.foodBatches }]);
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
  let body = '<div class="detail-title ' + (win?'r-傳奇':'r-破舊') + '">' + (win?'⚔️ 勝利':'💀 失敗') + '</div>';
  body += '<div class="detail-sub">' + escapeHtml(entry.region || '') + '</div>';
  body += uiStatLine(_s.durationMs ? '時長' : '回合',_s.durationMs ? Math.max(1,Math.round(_s.durationMs / 1000)) + ' 秒' : (_s.rounds || 0));
  body += uiStatLine('存活守衛',(_s.guardAlive || 0) + ' / ' + (_s.guardTotal || 0));
  body += uiStatLine('來襲敵人',_s.enemyCount || 0);
  body += uiStatLine('消耗彈藥',(_s.ammoUsed || 0) + ' 發');
  body += uiStatLine('造成傷害',_s.totalDmg || 0);
  if(_s.guardAmmoList && _s.guardAmmoList.length){
    body += '<div class="divider"></div><div style="font-size:11px;color:#e8a33d;margin-bottom:4px">守衛表現</div>';
    for(const ga of _s.guardAmmoList){
      body += uiStatLine(ga.name,ga.ammoName + ' ×' + ga.count + ' · 傷害 ' + ga.dmg);
    }
  }
  if(!win && _s.broken && _s.broken.length){
    body += '<div class="divider"></div><div style="color:#e05252;font-size:11px">損壞地塊 ' + _s.broken.length + ' 處</div>';
  }
  if(!win && _s.stolen && _s.stolen.length){
    body += '<div class="divider"></div><div style="color:#e05252;font-size:11px">掠奪</div>' + uiItemGroups(_s.stolen,{namespace:'raid.stolen'});
  }
  if(win && _s.loot && _s.loot.length){
    body += '<div class="divider"></div><div style="color:#4caf50;font-size:11px">獲得</div>' + uiItemGroups(_s.loot,{namespace:'raid.loot'});
  }
  const ft = document.createElement('div');
  ft.className = 'modal-ft';
  ft.innerHTML = '';
  const bd = openModal({ title: '戰鬥詳情', body: body, footer: ft });
  uiBindItemGroups(bd,{returnFn:function(){ _openBattleLogDetail(entry); }});
}

/* rev-fix-raid-realtime-log: 只更新右欄（戰鬥日誌），不重建左欄（生產日誌） */

function _gardenLogTime(t){
  if(!t) return '';
  const d = new Date(t);
  return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
}

function _gardenBattleLogHtml(battleLog, includeStatusTime){
  if(!battleLog.length) return '<div class="gs-empty" style="position:static;padding:20px 0">暫無戰鬥</div>';
  let html = '';
  for(let i = 0; i < battleLog.length; i++){
    const entry = battleLog[i];
    for(const kill of entry.kills || []){
      const time = _gardenLogTime(kill.t);
      html += '<div class="garden-log-line raid-log-kill" style="padding-left:0;border-left:none">'
        + (time ? '<span class="gl-time">' + time + '</span> ' : '') + (kill.html || '') + '</div>';
    }
    for(const status of entry.status || []){
      const time = includeStatusTime ? _gardenLogTime(status.t) : '';
      html += '<div class="garden-log-line raid-log-status' + (status.cls ? ' ' + status.cls : '')
        + '" style="padding-left:0;border-left:none">'
        + (time ? '<span class="gl-time">' + time + '</span> ' : '') + (status.html || '') + '</div>';
    }
    if(entry.summary){
      const sum = entry.summary;
      const text = (entry.win ? '⚔️ 防禦成功' : '💀 後院失守') + ' · ' + (entry.region || '')
        + ' · 擊殺 ' + (sum.enemyCount || 0) + ' · 彈藥 ' + (sum.ammoUsed || 0) + ' · 傷害 ' + (sum.totalDmg || 0);
      const time = _gardenLogTime(entry.t);
      html += '<div class="garden-log-line raid-log-summary" data-battle-idx="' + i
        + '" style="padding-left:0;border-left:none;cursor:pointer;text-decoration:underline dotted;color:#e8a33d">'
        + (time ? '<span class="gl-time">' + time + '</span> ' : '') + text + '</div>';
    }
  }
  return html;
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
    wrap.innerHTML = _gardenBattleLogHtml(battleLog, false);
    wrap.scrollTop = wrap.scrollHeight;
  } catch(e){}
}

function renderGardenLog(box){
  if(!box) return;
  const log = (state.garden && state.garden.log) || [];
  const battleLog = (state.garden && state.garden.battleLog) || [];
  /* rev-fix-raid-log-unify: 不再使用 liveActive / live */
  let left = '<div class="gs-wrap" data-col="prod">';
  if(!log.length){
    left += '<div class="gs-empty" style="position:static;padding:20px 0">暫無記錄</div>';
  } else {
    for(let i = 0; i < log.length; i++){
      const e = log[i];
      const clickAttr = e.detail ? ' data-log-idx="' + i + '"' : '';
      left += '<div class="garden-log-line ' + (e.cls||'') + '"' + clickAttr + '><span class="gl-time">' + _gardenLogTime(e.t) + '</span> ' + e.text + '</div>';
    }
  }
  left += '</div>';
  let right = '<div class="gs-wrap" data-col="battle">';
  right += _gardenBattleLogHtml(battleLog, true);
  right += '</div>';
  box.innerHTML = '<div class="gs-cols">' +
    '<div class="gs-col" style="padding:0 6px;border-left:none">' + left + '</div>' +
    '<div class="gs-col" style="padding:0 6px;border-left:1px solid #e8a33d">' + right + '</div>' +
    '</div>';
  const _lw = box.querySelector('.gs-wrap[data-col="prod"]');
  const _rw = box.querySelector('.gs-wrap[data-col="battle"]');
  requestAnimationFrame(function(){
    if(_lw) _lw.scrollTop = _lw.scrollHeight;
    if(_rw) _rw.scrollTop = _rw.scrollHeight;
  });
}

/* ===== 僕人編號 + 改名 ===== */