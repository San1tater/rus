'use strict';

/* 後院功能（放飯 / 堆肥 / 蒸餾 / 哨塔 / 車站互轉 / 僕人天賦與解僱） */
/* 由 21-garden.js 拆分而來，加載順序 21a → 21b → 21c → 21d → 21e，
 * 21d/21e 依賴 21a/21b/21c；21c 依賴 21a/21b。
 * 跨文件共享符號（GARDEN_TABS / _gardenActiveTab / _gardenTickTimer /
 *   _gardenActors / _gardenActorTimer / _gardenActorCanvasRAF）
 * 以 var = window.xxx = 形式暴露。 */

function _fmtNextMealCountdown(){
  const now = Date.now();
  const nextAt = (Math.floor(now / GARDEN_MEAL_INTERVAL_MS) + 1) * GARDEN_MEAL_INTERVAL_MS;
  const remainMs = Math.max(0, nextAt - now);
  const totalMin = Math.max(1, Math.ceil(remainMs / 60000));
  if(totalMin >= 60){
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return m > 0 ? ("約 " + h + " h " + m + " min 後") : ("約 " + h + " h 後");
  }
  return "約 " + totalMin + " min 後";
}


function openFoodPolicyPanel(){
  const servants = (state.servants || []).filter(function(s){
    return s.assignedPlots && s.assignedPlots.length > 0;
  }).sort(_srvSortCmp);
  const POLICY_NAMES = _gpFoodPolicyNames('');
  if(!servants.length){
    openModal({ title: '定時餵食', body: '<div class="empty-hint">沒有正在工作的僕人</div>' });
    return;
  }
  let body = '';
  body += '<div style="font-size:10px;color:#7a6f60;margin-bottom:8px;line-height:1.5">調整每位僕人的自動吃飯策略。定時餵食每小時執行一次。</div>';
  for(const srv of servants){
    const def = SERVANT_TYPES[srv.type] || {name:'?'};
    const _img = 'icons/servants/' + srv.type + '.png' + assetSuffix('icons/servants/' + srv.type + '.png');
    const counts = {};
    for(const i of (srv.assignedPlots || [])){
      const plot = _gardenGetPlots()[i], name = plot && GARDEN_PLOT_TYPES[plot.type] ? GARDEN_PLOT_TYPES[plot.type].name : '';
      if(name) counts[name] = (counts[name] || 0) + 1;
    }
    const plots = Object.keys(counts).map(function(name){ return name + (counts[name] > 1 ? ' ×' + fmtNum(counts[name]) : ''); }).join('、');
    body += '<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px dashed #2a231c">';
    body += '<div style="display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:5px;background:' + rarityBg(srv.rarity) + ';flex:0 0 auto"><img style="width:26px;height:26px;object-fit:contain" src="' + _img + '" alt=""></div>';
    body += '<div style="flex:1;min-width:0">';
    body += '<div class="' + rarityClass(srv.rarity) + '" style="font-size:11px;font-weight:bold">' + _servantEscHtml(servantLabel(srv)) + ' · Lv.' + srv.lv + ' ' + def.name + '</div>';
    body += '<div style="font-size:9px;color:#7a6f60">' + plots + '</div>';
    body += '</div>';
    body += '<select class="food-policy-sel" data-srv-id="' + srv.id + '" style="flex:0 0 120px;background:#151210;color:#ddd;border:1px solid #2a231c;border-radius:4px;padding:4px;font-size:11px">';
    for(const k of ['full','normal','half','lick','starve']){
      body += '<option value="' + k + '"' + (srv.foodPolicy === k ? ' selected' : '') + '>' + POLICY_NAMES[k] + '</option>';
    }
    body += '</select>';
    body += '</div>';
  }
  const bd = openModal({ title: '定時餵食', body: body });
  const sels = bd.querySelectorAll('.food-policy-sel');
  Array.from(sels).forEach(function(sel, i){
      sel.onchange = function(){
        const sid = sel.getAttribute('data-srv-id');
        const srv = (state.servants || []).find(function(s){ return s.id === sid; });
        if(!srv) return;
        srv.foodPolicy = sel.value;
        save();
        if(typeof _gardenUpdateFoodInfo === 'function') _gardenUpdateFoodInfo();
      };
    });
}


function _gardenCalcManualFeed(policy){
  const g = _gardenMerchantInit();
  const mult = FOOD_POLICY_MULT[policy] || 0;
  const baseCost = FOOD_COST_BASE[policy] || 0;
  const tasks = [];
  let totalCost = 0;
  if(baseCost > 0){
    const assigned = (state.servants || []).filter(function(s){ return s.assignedPlots && s.assignedPlots.length > 0; });
    for(const srv of assigned){
      const max = servantMaxStamina(srv);
      const effMax = Math.round(max * mult);
      const cost = Math.round(baseCost * (RARITY_FOOD_MULT[srv.rarity] || 1) * 10) / 10;
      if(cost <= 0) continue;
      if((srv.stamina || 0) >= effMax) continue;
      tasks.push({ srv: srv, effMax: effMax, cost: cost });
      totalCost += cost;
    }
  }
  totalCost = Math.round(totalCost * 10) / 10;
  return { food: g.food || 0, tasks: tasks, totalCost: totalCost, eligible: tasks.length };
}


function openManualFeed(presetPolicy){
  const g = _gardenMerchantInit();
  let selected = presetPolicy || 'normal';
  const POLICY_NAMES = _gpFoodPolicyNames('上限 ', '餓著（不餵）');
  function _calc(){
    const r = _gardenCalcManualFeed(selected);
    return {
      food: r.food,
      eligible: r.eligible,
      totalCost: r.totalCost,
      canFeed: r.eligible > 0 && r.totalCost > 0 && r.food + 0.001 >= r.totalCost
    };
  }

  function _renderBody(){
    const r = _calc();
    let body = '';
    body += '<div class="stat-line"><span class="k">當前食物</span><span class="v">' + equivalentIconHtml('food',16) + ' ' + Math.round(r.food) + '</span></div>';
    body += '<div class="stat-line"><span class="k">下次自動吃飯</span><span class="v" id="feed-meal-cd">' + _fmtNextMealCountdown() + '</span></div>';
    body += '<div style="margin:10px 0">';
    body += '<div style="font-size:11px;color:#e8a33d;font-weight:bold;margin-bottom:4px">餵食策略</div>';
    body += '<select id="feed-policy" style="width:100%;background:#151210;color:#ddd;border:1px solid #2a231c;border-radius:4px;padding:6px;font-size:12px">';
    for(const k of ['full','normal','half','lick','starve']){
      body += '<option value="' + k + '"' + (k === selected ? ' selected' : '') + '>' + POLICY_NAMES[k] + '</option>';
    }
    body += '</select>';
    body += '</div>';
    body += '<div class="stat-line"><span class="k">符合條件</span><span class="v">' + r.eligible + ' 人</span></div>';
    body += '<div class="stat-line"><span class="k">預計消耗</span><span class="v"' + (r.food < r.totalCost ? ' style="color:#e05252"' : '') + '>' + equivalentIconHtml('food',16) + ' ' + r.totalCost + '</span></div>';
    if(r.totalCost > 0 && r.food < r.totalCost){
      body += '<div style="font-size:11px;color:#e05252;margin-top:6px">食物不足（缺 ' + Math.round(r.totalCost - r.food) + '）</div>';
    }
    if(selected === 'starve'){
      body += '<div style="font-size:11px;color:#7a6f60;margin-top:6px">餓著：不消耗食物，也不補充體力</div>';
    }
    return body;
  }
  const ft = document.createElement('div');
  ft.className = 'modal-ft';
  const r0 = _calc();
  ft.innerHTML = '<button class="btn primary" id="feed-ok"' + (r0.canFeed ? '' : ' disabled') + '>放飯</button>';
  const bd = openModal({ title: '手動放飯', body: _renderBody(), footer: ft });
  const _cdTimer = setInterval(function(){
    const _el = document.getElementById('feed-meal-cd');
    if(!_el){ clearInterval(_cdTimer); return; }
    _el.textContent = _fmtNextMealCountdown();
  }, 30000);
  {
    const _x = modalEl.querySelector('.x');
    if(_x){
      const _oldX = _x.onclick;
      _x.onclick = function(){ clearInterval(_cdTimer); if(typeof _oldX === 'function') _oldX(); };
    }
  }
  function _bind(){
    const sel = bd.querySelector('#feed-policy');
    if(sel){
      sel.onchange = function(){
        selected = sel.value;
        bd.innerHTML = _renderBody();
        const r2 = _calc();
        const ok = modalEl.querySelector('#feed-ok');
        if(ok) ok.disabled = !r2.canFeed;
        _bind();
      };
    }
  }
  _bind();
  const okBtn = ft.querySelector('#feed-ok');
  if(okBtn){
    okBtn.onclick = function(){
      const r = _calc();
      if(!r.canFeed) return;
      _gardenManualFeed(selected);
      closeModal();
    };
  }
}


function _gardenManualFeed(policy){
  const g = _gardenMerchantInit();
  const baseCost = FOOD_COST_BASE[policy] || 0;
  if(baseCost <= 0) return;
  const calc = _gardenCalcManualFeed(policy);
  if(calc.tasks.length === 0 || calc.totalCost <= 0) return;
  if(g.food + 0.001 < calc.totalCost) return;
  for(const t of calc.tasks){
    g.food -= t.cost;
    t.srv.stamina = t.effMax;
    t.srv._starve = false;
  }
  save();
  _gardenLog('手動放飯（' + POLICY_NAMES_FEED(policy) + '）：' + calc.tasks.length + ' 人 · 消耗 ' + calc.totalCost + ' 食物', 'clean');
  renderGardenGrid();
  renderGardenContent();
  if(typeof _gardenUpdateFoodInfo === 'function') _gardenUpdateFoodInfo();
}


function POLICY_NAMES_FEED(p){
  return { full:'吃到撐', normal:'吃飽', half:'半飽', lick:'舔舔', starve:'餓著' }[p] || p;
}

/* ===== 堆肥 ===== */

function _isAssignedToCompost(srv){
  if(!srv || !srv.assignedPlots || !srv.assignedPlots.length) return false;
  const plots = _gardenGetPlots();
  for(const idx of srv.assignedPlots){
    const p = plots[idx];
    if(p && p.type === "compost") return true;
  }
  return false;
}


function _gardenCompostFindTask(srv, t, actor){
  if(!srv) return null;
  const effMax = servantEffectiveMaxStamina(srv);
  if(effMax < 1) return null;
  const stam = srv.stamina || 0;
  const _has = actor && actor._hasCompost;
  if(_has){
    const plots = _gardenGetPlots();
    const total = plots.length;
    const start = state.garden.compostNextIdx || 0;
    for(let i = 0; i < total; i++){
      const idx = (start + i) % total;
      const p = plots[idx];
      if(!p || p.broken || !_isSoilType(p.type)) continue;
      if(p.fertilized) continue;
      if(stam < 120){ if(actor) actor._hasCompost = false; return null; }
      if((state.garden.compostValue || 0) < 8){ if(actor) actor._hasCompost = false; return null; }
      return { type: "fertilize", plotIdx: idx };
    }
    if(actor) actor._hasCompost = false;
    return null;
  }
  if(stam < 220) return null;
  if((state.garden.compostValue || 0) < 8) return null;
  return { type: "fetch_compost", plotIdx: -1 };
}

/* ===== 蒸餾室 + 私酒 ===== */

function _isAssignedToDistillery(srv){
  if(!srv || !srv.assignedPlots || !srv.assignedPlots.length) return false;
  const plots = _gardenGetPlots();
  for(const idx of srv.assignedPlots){
    const p = plots[idx];
    if(p && p.type === 'distillery') return true;
  }
  return false;
}


function _gardenLiquorValue(){
  const s = _gardenStorageInit();
  let total = 0;
  for(const k in s){
    if(k.indexOf('liquor@') !== 0) continue;
    const rarity = k.split('@')[1];
    total += s[k] * (RARITY_MULT[rarity] || 1);
  }
  return total;
}


function _findCropForDistill(plot, minusKey){
  const s = _gardenStorageInit();
  const order = (plot && plot.rarityOrder === 'asc')
    ? ['破舊','一般','庫存','精品','傳奇']
    : ['傳奇','精品','庫存','一般','破舊'];

  const getCount = (id, r) => {
    const k = id + '@' + r;
    let n = s[k] || 0;
    if(minusKey === k) n = Math.max(0, n - DISTILL_COST);
    return n;
  };

  if(plot && plot.preferredSeed){
    const p = plot.preferredSeed.split('@');
    const cId = p[0], rId = p[1];
    if(cId && rId && getCount(cId, rId) >= DISTILL_COST){
      return { cropId: cId, rarity: rId };
    }
  }

  if(plot && !plot.preferredSeed && plot.preferredCrop){
    for(const rarity of order){
      if(getCount(plot.preferredCrop, rarity) >= DISTILL_COST){
        return { cropId: plot.preferredCrop, rarity: rarity };
      }
    }
  }

  const candidates = [];
  for(const k in s){
    const parts = k.split('@');
    const id = parts[0], rarity = parts[1];
    if(typeof CROPS === 'undefined' || !CROPS[id]) continue;
    const cnt = getCount(id, rarity);
    if(cnt < DISTILL_COST) continue;
    candidates.push({ cropId: id, rarity: rarity, count: cnt, name: CROPS[id].name || id });
  }
  if(!candidates.length) return null;
  for(const rarity of order){
    const list = candidates.filter(c => c.rarity === rarity);
    if(!list.length) continue;
    list.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'zh-Hant'));
    return list[0];
  }
  return null;
}


function _gardenDistilleryTick(t){
  t = t || Date.now();
  const plots = _gardenGetPlots();
  let _changed = false;
  for(let i = 0; i < plots.length; i++){
    const p = plots[i];
    if(!p || p.type !== 'distillery') continue;
    if(p.enabled === false) continue;

    if(!p.lastDistillAt){
      p.lastDistillAt = Math.floor(t / DISTILL_PERIOD_MS) * DISTILL_PERIOD_MS;
    } else {
      const _aligned = Math.floor(p.lastDistillAt / DISTILL_PERIOD_MS) * DISTILL_PERIOD_MS;
      if(p.lastDistillAt !== _aligned) p.lastDistillAt = _aligned;
    }

    if(!p.currentCrop){
      const c = _findCropForDistill(p);
      if(c){ p.currentCrop = c; _changed = true; }
    }

    const curBoundary = Math.floor(t / DISTILL_PERIOD_MS) * DISTILL_PERIOD_MS;
    if(p.lastDistillAt >= curBoundary) continue;

    const times = Math.min(Math.floor((curBoundary - p.lastDistillAt) / DISTILL_PERIOD_MS), 500);
    if(times <= 0) continue;

    const farmer = (state.servants || []).find(function(s){
      return s.type === 'farmer' && s.assignedPlots && s.assignedPlots.indexOf(i) !== -1;
    });
    if(!farmer) continue;
    if((farmer.stamina || 0) < DISTILL_STAMINA) continue;

    let did = 0;
    for(let k = 0; k < times; k++){
      if((farmer.stamina || 0) < DISTILL_STAMINA) break;
      if(!p.currentCrop){
        const c = _findCropForDistill(p);
        if(c) p.currentCrop = c;
        else break;
      }
      const crop = p.currentCrop;
      const cnt = gardenStorageCount(crop.cropId, crop.rarity);
      if(cnt < DISTILL_COST){
        p.currentCrop = null;
        continue;
      }
      gardenStorageRemove(crop.cropId, crop.rarity, DISTILL_COST);
      gardenStorageAdd('liquor', crop.rarity, 1);
      farmer.stamina = Math.max(0, farmer.stamina - DISTILL_STAMINA);
      p.lastDistillAt += DISTILL_PERIOD_MS;
      _gardenLog('<span class="r-' + farmer.rarity + '">' + servantLabel(farmer) + '</span> 蒸餾 ' + fmtItemSpan(crop.cropId, crop.rarity, DISTILL_COST) + ' 獲得 <span class="r-' + crop.rarity + ' itm" data-iid="liquor" data-irar="' + crop.rarity + '">私酒×1</span>', 'distill');
      p.currentCrop = _findCropForDistill(p);
      did++;
    }
    if(did > 0) _changed = true;
  }
  if(_changed && typeof save === 'function') save();
}


/* DELETED: rev-fix-del-dist-find *//* DELETED: rev-fix-del-dist-exec *//* DELETED: rev-fix-del-offline-dist-find *//* DELETED: rev-fix-del-offline-dist-do */function _openDistilleryCropPicker(plotIdx, onSelect){
  const plots = _gardenGetPlots();
  const plot = plots[plotIdx];
  if(!plot || plot.type !== 'distillery') return;
  const s = _gardenStorageInit();
  const curSeed = plot.preferredSeed || '';
  const curLegacy = (!curSeed && plot.preferredCrop) ? plot.preferredCrop : '';
  const entries = [];
  for(const k in s){
    const p = k.split('@');
    const id = p[0], rar = p[1];
    if(typeof CROPS === 'undefined' || !CROPS[id]) continue;
    if(s[k] <= 0) continue;
    entries.push({ cropId: id, rarity: rar, count: s[k] });
  }
  entries.sort(sortItemEntries);

  const isAny = (!curSeed && !curLegacy);
  let body = '';
  body += '<div class="item-row" data-crop-id="" style="' + (isAny ? 'border-color:#e8a33d;background:#2a1f10;' : '') + '">';
  body += '<div class="icon" style="font-size:20px;color:#e8a33d">✦</div>';
  body += '<div class="info"><div class="nm">（任意 · 按稀有度）</div><div class="sub">不指定作物</div></div>';
  body += '</div>';

  if(!entries.length){
    body += '<div class="empty-hint">後院倉庫中沒有作物</div>';
  } else {
    body += '<div style="font-size:10px;color:#7a6f60;margin:8px 0 6px;line-height:1.4">選中後套用至下一輪；當前生產不被中斷</div>';
    for(const e of entries){
      const cdef = CROPS[e.cropId] || { name: e.cropId };
      const key = e.cropId + '@' + e.rarity;
      body += uiItemRow({
        id:e.cropId,rarity:e.rarity,name:cdef.name,sub:'',count:e.count,
        clickable:false,attrs:{'data-crop-id':key},
        style:key === curSeed ? 'border-color:#e8a33d;background:#2a1f10;' : ''
      });
    }
  }

  const bd = openModal({ title: '作物偏好', body: body, onClose: function(){ if(typeof onSelect === 'function') onSelect(); } });
  const rows = bd.querySelectorAll('.item-row[data-crop-id]');
  Array.from(rows).forEach(function(row, i){
      row.onclick = function(){
        const _val = row.getAttribute('data-crop-id') || '';
        if(_val){
          plot.preferredSeed = _val;
          delete plot.preferredCrop;
        } else {
          delete plot.preferredSeed;
          delete plot.preferredCrop;
        }
        save();
        closeModal();
        if(typeof onSelect === 'function') onSelect();
      };
    });
}


function openDistilleryDetail(idx, returnFn){
  const plots = _gardenGetPlots();
  const plot = plots[idx];
  if(!plot || plot.type !== 'distillery') return;

  if(window._dsTimer){ clearInterval(window._dsTimer); window._dsTimer = null; }

  if(!plot.lastDistillAt || plot.lastDistillAt % DISTILL_PERIOD_MS !== 0){
    plot.lastDistillAt = Math.floor(Date.now() / DISTILL_PERIOD_MS) * DISTILL_PERIOD_MS;
  }

  function _getFarmer(){
    return (state.servants || []).find(function(s){
      return s.type === 'farmer' && s.assignedPlots && s.assignedPlots.indexOf(idx) !== -1;
    });
  }

  function _getStatus(){
    if(plot.enabled === false){
      return { text: '已停用', color: '#7a6f60', pct: 0 };
    }
    const now = Date.now();
    const lastAt = plot.lastDistillAt || 0;
    const elapsed = now - lastAt;
    if(elapsed < DISTILL_PERIOD_MS){
      const remain = Math.ceil((DISTILL_PERIOD_MS - elapsed) / 1000);
      const pct = Math.min(100, Math.max(0, (elapsed / DISTILL_PERIOD_MS) * 100));
      return { text: remain + ' s', color: '#e8a33d', pct: pct };
    }
    const farmer = _getFarmer();
    if(!farmer) return { text: '未指派農民', color: '#e05252', pct: 100 };
    if((farmer.stamina || 0) < DISTILL_STAMINA) return { text: '體力不足', color: '#e05252', pct: 100 };
    if(!plot.currentCrop){
      const c = _findCropForDistill(plot);
      if(!c) return { text: '缺作物', color: '#e05252', pct: 100 };
    }
    return { text: '就緒', color: '#7ee07e', pct: 100 };
  }

  function _getRenderState(){
    const currentCrop = plot.currentCrop || _findCropForDistill(plot);
    let queueCrop = null;
    if(plot.currentCrop){
      queueCrop = _findCropForDistill(plot, plot.currentCrop.cropId + '@' + plot.currentCrop.rarity);
    }
    return { currentCrop: currentCrop, queueCrop: queueCrop };
  }

  function _cellStyle(crop){
    const bg = crop ? ('background:' + rarityBg(crop.rarity) + ';') : 'background:#241d16;';
    return 'position:relative;flex:0 0 auto;width:56px;height:56px;display:flex;align-items:center;justify-content:center;border:1px solid #3a2f25;border-radius:6px;overflow:hidden;' + bg;
  }

  function _cellInner(kind, crop){
    let h = '';
    if(kind === 'crop'){
      if(crop) h += cropImgHtml(crop.cropId, 42);
      else h += '<span style="font-size:24px;color:#5a5040">✦</span>';
      h += '<div style="position:absolute;bottom:1px;right:2px;font-size:10px;font-weight:bold;color:#fff;background:rgba(0,0,0,.78);padding:0 3px;border-radius:3px;line-height:1.35">' + DISTILL_COST + '</div>';
    } else {
      h += '<img src="icons/garden/liquor.png' + assetSuffix('icons/garden/liquor.png') + '" style="width:42px;height:42px;object-fit:contain" alt="">';
    }
    return h;
  }

  function _renderBody(){
    const rs = _getRenderState();
    const rarOrder = plot.rarityOrder || 'desc';
    const _st0 = _getStatus();
    const _enabled = plot.enabled !== false;

    let h = '';
    h += '<div style="display:flex;align-items:center;gap:6px;font-size:15px;color:#e8a33d;font-weight:bold">';
    h += _getPlotTypeIconHtml('distillery', 24);
    h += '<span>蒸餾室</span>';
    h += '<button class="btn" id="ds-toggle" style="margin-left:auto;padding:4px 10px;font-size:11px;border-radius:5px;flex:0 0 auto">' + (_enabled ? '暫停' : '開始') + '</button>';
    h += '<button class="btn danger" id="ds-del" style="padding:4px 10px;font-size:11px;border-radius:5px;flex:0 0 auto">拆除</button>';
    h += '</div>';
    h += _gardenPlotOwnersHtml(idx, 'farmer');

    h += '<div style="font-size:11px;color:#e8a33d;font-weight:bold;margin:10px 0 4px">配方</div>';
    h += '<div style="padding:12px;background:#1a1510;border:1px solid #3a2f25;border-radius:6px">';
    h += '<div style="display:flex;align-items:center;gap:10px">';
    h += '<div id="ds-crop-current" style="' + _cellStyle(rs.currentCrop) + ';cursor:pointer">' + _cellInner('crop', rs.currentCrop) + '</div>';
    h += '<span style="flex:0 0 auto;font-size:20px;color:#e8a33d">→</span>';
    h += '<div id="ds-liquor-current" style="' + _cellStyle(rs.currentCrop) + '">' + _cellInner('liquor', rs.currentCrop) + '</div>';
    h += '<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;align-items:flex-end">';
    h += '<div id="ds-cd-num" style="font-size:13px;font-weight:bold;color:' + _st0.color + ';font-family:Menlo,Consolas,monospace;letter-spacing:0.5px;text-align:right;line-height:1.2">' + _st0.text + '</div>';
    h += '<div style="width:100%;height:6px;background:#0e0c0a;border-radius:3px;overflow:hidden;border:1px solid #2a231c"><div id="ds-cd-fill" style="height:100%;width:' + _st0.pct + '%;background:linear-gradient(90deg,#8a5f18,#e8a33d,#ffd680);transition:width 0.2s linear"></div></div>';
    h += '</div>';
    h += '</div>';
    h += '<div id="ds-queue-row" style="display:' + (rs.queueCrop ? 'flex' : 'none') + ';align-items:center;gap:10px;margin-top:8px;opacity:0.5;filter:grayscale(1);pointer-events:none">';
    h += '<div id="ds-crop-queue" style="' + _cellStyle(rs.queueCrop) + '">' + _cellInner('crop', rs.queueCrop) + '</div>';
    h += '<span style="flex:0 0 auto;font-size:20px;color:#a89a85">→</span>';
    h += '<div id="ds-liquor-queue" style="' + _cellStyle(rs.queueCrop) + '">' + _cellInner('liquor', rs.queueCrop) + '</div>';
    h += '</div>';
    h += '</div>';

    h += '<div style="font-size:11px;color:#e8a33d;font-weight:bold;margin:10px 0 4px">用罄時提取</div>';
    h += '<select id="ds-rar" style="width:100%;background:#151210;color:#ddd;border:1px solid #2a231c;border-radius:4px;padding:6px;font-size:12px">';
    h += '<option value="desc"' + (rarOrder === 'desc' ? ' selected' : '') + '>傳奇 → 破舊</option>';
    h += '<option value="asc"' + (rarOrder === 'asc' ? ' selected' : '') + '>破舊 → 傳奇</option>';
    h += '</select>';

    return h;
  }

  const _dsOnClose = (typeof returnFn === 'function') ? returnFn : closeModal;
  const bd = openModal({ title: '蒸餾室', body: _renderBody(), onClose: _dsOnClose });

  function _onCropClick(){
    closeModal();
    _openDistilleryCropPicker(idx, function(){
      openDistilleryDetail(idx, returnFn);
    });
  }

  function _refresh(){
    const _info = _getStatus();
    const _num = document.getElementById('ds-cd-num');
    if(_num){ _num.textContent = _info.text; _num.style.color = _info.color; }
    const _fill = document.getElementById('ds-cd-fill');
    if(_fill) _fill.style.width = _info.pct + '%';
    const rs = _getRenderState();
    const _curEl = document.getElementById('ds-crop-current');
    if(_curEl){
      _curEl.innerHTML = _cellInner('crop', rs.currentCrop);
      _curEl.style.cssText = _cellStyle(rs.currentCrop) + ';cursor:pointer';
    }
    const _liqEl = document.getElementById('ds-liquor-current');
    if(_liqEl){
      _liqEl.innerHTML = _cellInner('liquor', rs.currentCrop);
      _liqEl.style.cssText = _cellStyle(rs.currentCrop);
    }
    const _qRow = document.getElementById('ds-queue-row');
    if(_qRow) _qRow.style.display = rs.queueCrop ? 'flex' : 'none';
    if(rs.queueCrop){
      const _qCropEl = document.getElementById('ds-crop-queue');
      if(_qCropEl){ _qCropEl.innerHTML = _cellInner('crop', rs.queueCrop); _qCropEl.style.cssText = _cellStyle(rs.queueCrop); }
      const _qLiqEl = document.getElementById('ds-liquor-queue');
      if(_qLiqEl){ _qLiqEl.innerHTML = _cellInner('liquor', rs.queueCrop); _qLiqEl.style.cssText = _cellStyle(rs.queueCrop); }
    }
  }

  function _bind(){
    const _del = bd.querySelector('#ds-del');
    if(_del) _del.onclick = function(){
      plots[idx] = null;
      _clearPlotAssignments(idx);
      save();
      closeModal();
      renderGardenGrid();
    };

    const _toggle = bd.querySelector('#ds-toggle');
    if(_toggle) _toggle.onclick = function(){
      if(plot.enabled === false){
        plot.enabled = true;
        plot.lastDistillAt = Math.floor(Date.now() / DISTILL_PERIOD_MS) * DISTILL_PERIOD_MS;
        plot.currentCrop = _findCropForDistill(plot);
      } else {
        plot.enabled = false;
      }
      save();
      _toggle.textContent = plot.enabled === false ? '開始' : '暫停';
      _refresh();
    };

    const _cropEl = bd.querySelector('#ds-crop-current');
    if(_cropEl) _cropEl.onclick = _onCropClick;

    const _rarSel = bd.querySelector('#ds-rar');
    if(_rarSel) _rarSel.onchange = function(){
      plot.rarityOrder = _rarSel.value || 'desc';
      save();
    };

    _gardenPlotOwnersBind(bd);
  }
  _bind();

  window._dsTimer = setInterval(function(){
    if(!document.getElementById('ds-cd-num')){ clearInterval(window._dsTimer); window._dsTimer = null; return; }
    _refresh();
  }, 1000);
}


function _gardenLiquorRatePerHour(){
  if(typeof _gardenGetPlots !== "function") return 0;
  var plots = _gardenGetPlots();
  var rate = 0;
  for(var i = 0; i < plots.length; i++){
    var p = plots[i];
    if(!p || p.type !== "distillery") continue;
    if(p.enabled === false) continue;
    var hasFarmer = (state.servants || []).some(function(s){
      return s.type === "farmer" && s.assignedPlots && s.assignedPlots.indexOf(i) !== -1;
    });
    if(!hasFarmer) continue;
    var mult = 1;
    var crop = p.currentCrop;
    if(!crop && typeof _findCropForDistill === 'function'){
      try { crop = _findCropForDistill(p); } catch(e){}
    }
    if(crop && crop.rarity){
      mult = RARITY_MULT[crop.rarity] || 1;
    }
    rate += 12 * mult;
  }
  return rate;
}


function _openLiquorDetail(){
  var plots = _gardenGetPlots();
  var list = [];
  for(var i = 0; i < plots.length; i++){
    var p = plots[i];
    if(!p || p.type !== "distillery") continue;
    var hasFarmer = (state.servants || []).some(function(s){
      return s.type === "farmer" && s.assignedPlots && s.assignedPlots.indexOf(i) !== -1;
    });
    var crop=p.currentCrop;
    if(!crop&&typeof _findCropForDistill==='function'){try{crop=_findCropForDistill(p);}catch(e){}}
    list.push({ idx: i, active: hasFarmer && p.enabled !== false, enabled: p.enabled !== false, hasFarmer: hasFarmer, crop:crop });
  }
  var body = "";
  body += '<div class="detail-sub">共 ' + list.length + ' 間蒸餾室</div>';
  body += "<div class=\"divider\"></div>";
  if(!list.length){
    body += uiEmptyHint('尚未建造蒸餾室');
  } else {
    for(var li = 0; li < list.length; li++){
      var it = list[li];
      var status = it.active ? "\u904B\u4F5C\u4E2D" : (it.enabled ? "\u7F3A\u8FB2\u6C11" : "\u5DF2\u505C\u7528");
      var color = it.active ? "#7ee07e" : "#e05252";
      body += "<div style=\"padding:6px 0;border-bottom:1px dashed #2a231c\">";
      body += "<div style=\"font-size:12px;font-weight:bold;color:#e8a33d\">蒸餾室 · <span style=\"color:" + color + "\">" + status + "</span></div>";
      var rarity=it.crop?it.crop.rarity:'一般';
      body+=uiItemRow({id:'liquor',rarity:rarity,name:'私酒',clickable:false,style:'cursor:default',sub:'每 5 min 1 瓶（12 瓶/h）'});
      body += "</div>";
    }
  }
  var ft = document.createElement("div");
  ft.className = "modal-ft";
  ft.innerHTML = "";
  openModal({ title: "\u79C1\u9152", body: body, footer: ft });
}

/* ===== 堆肥詳情 ===== */

function openCompostDetail(idx, returnFn){
  const plots = _gardenGetPlots();
  const plot = plots[idx];
  if(!plot || plot.type !== "compost") return;
  const g = _gardenMerchantInit();
  const compostValue = Math.round((g.compostValue || 0) * 10) / 10;
  let body = "";
  const _cpIcon = _getPlotTypeIconHtml('compost', 24);
  body += "<div style=\"display:flex;align-items:center;gap:8px;font-size:15px;color:#e8a33d;font-weight:bold\">" + _cpIcon + "<span>堆肥區</span><button class=\"btn danger\" id=\"cp-del\" style=\"margin-left:auto;padding:4px 10px;font-size:11px;border-radius:5px;flex:0 0 auto\">拆除</button></div>";
  body += _gardenPlotOwnersHtml(idx, "farmer");
  body += "<div style=\"font-size:11px;color:#e8a33d;font-weight:bold;margin:10px 0 4px\">堆肥值</div>";
  body += "<div style=\"padding:10px;background:#1a1510;border:1px solid #2a231c;border-radius:5px;font-size:14px;color:#7ee07e;font-weight:bold;text-align:center\">" + uiStaticIconHtml('fertilized',18) + " " + compostValue + "</div>";
  body += "<div style=\"font-size:10px;color:#7a6f60;margin-top:6px;line-height:1.5\">腐爛作物轉化為堆肥值（1 食物值 = 0.25 堆肥值）。每塊田施肥消耗 8 堆肥值。</div>";
  const _compostOnClose = (typeof returnFn === 'function') ? returnFn : closeModal;
  const bd = openModal({ title: "堆肥區", body: body, onClose: _compostOnClose });
  const _del = bd.querySelector("#cp-del");
  if(_del) _del.onclick = function(){ plots[idx] = null; _clearPlotAssignments(idx); save(); closeModal(); renderGardenGrid(); };
  _gardenPlotOwnersBind(bd);
}

/* ===== 哨塔（含配置） ===== */

function _gardenTowerInit(plot){
/* rev-unlimited: 每輪射擊上限 UI 已移除，恒為無限 */
if(!plot.towerConfig || typeof plot.towerConfig !== 'object'){
plot.towerConfig = { eq:{ head:null, top:null, primary:null, secondary:null }, eqRarity:{}, ammoId:null, maxShots:'inf' };
}
const c = plot.towerConfig;
if(!c.eq || typeof c.eq !== 'object') c.eq = { head:null, top:null, primary:null, secondary:null };
if(typeof c.eq.head === 'undefined') c.eq.head = null;
if(typeof c.eq.top === 'undefined') c.eq.top = null;
if(typeof c.eq.primary === 'undefined') c.eq.primary = null;
if(typeof c.eq.secondary === 'undefined') c.eq.secondary = null;
if(!c.eqRarity || typeof c.eqRarity !== 'object') c.eqRarity = {};
if(typeof c.ammoId === 'undefined') c.ammoId = null;
if(typeof c.ammoRarity === 'undefined') c.ammoRarity = c.ammoId&&AMMO[c.ammoId]?AMMO[c.ammoId].rarity:null;
c.maxShots = 'inf';
return c;
}


/* 守衛候選彈藥只有一種排序：稀有度由高到低，同檔庫存多者優先。 */
function _gardenTowerAmmoCompare(a,b){
  const ra=RARITY_ORDER.indexOf(a.rarity),rb=RARITY_ORDER.indexOf(b.rarity);
  if(ra!==rb)return rb-ra;
  if((a.count||0)!==(b.count||0))return(b.count||0)-(a.count||0);
  return String(AMMO[a.id]?AMMO[a.id].name:a.id).localeCompare(String(AMMO[b.id]?AMMO[b.id].name:b.id),'zh-Hant');
}

function _gardenTowerNormalizeEq(cfg){
  /* rev-eq-coexist: 守衛裝備 = 引用，與玩家 / 載員同時存在。
     不因「不在庫存」被卸下；只有物品定義消失才清空；同型號自動升級為最高稀有度。 */
  if(!cfg || !cfg.eq) return;
  if(!cfg.eqRarity || typeof cfg.eqRarity !== 'object') cfg.eqRarity = {};
  var slots = ['head','top','primary','secondary'];
  for(var i = 0; i < slots.length; i++){
    var slot = slots[i];
    var id = cfg.eq[slot];
    if(!id) continue;
    if(!ALL_ITEMS[id]){ cfg.eq[slot] = null; delete cfg.eqRarity[slot]; continue; }
    var b = (typeof _weaponBaseId === 'function') ? _weaponBaseId(id) : null;
    var best = (b && typeof _weaponBest === 'function') ? _weaponBest(b) : null;
    if(best && ALL_ITEMS[best.id]){
      cfg.eq[slot] = best.id;
      cfg.eqRarity[slot] = best.rar || '一般';
    } else if(!cfg.eqRarity[slot]){
      cfg.eqRarity[slot] = '一般';
    }
  }
}


function _gardenRepairConfirm(idx){
  const ft = document.createElement('div');
  ft.className = 'modal-ft';
  ft.innerHTML = '<button class="btn primary" id="gp-rp-ok">修理</button><button class="btn ghost" id="gp-rp-cancel">取消</button>';
  const plot = _gardenGetPlots()[idx], plotName = plot && GARDEN_PLOT_TYPES[plot.type] ? GARDEN_PLOT_TYPES[plot.type].name : '設施';
  const body = '<div style="font-size:13px;color:#e8a33d;font-weight:bold">' + plotName + ' · 損壞</div>' +
    '<div class="detail-sub">需要材料：'+itemIcon('metal',16)+' 20 '+itemIcon('wood',16)+' 10</div>';
  openModal({ title: '修理', body: body, footer: ft });
  ft.querySelector('#gp-rp-cancel').onclick = closeModal;
  ft.querySelector('#gp-rp-ok').onclick = function(){ closeModal(); _gardenRepairPlot(idx); };
}


function _gardenRepairPlot(idx){
  const plots = _gardenGetPlots();
  const p = plots[idx];
  if(!p || !p.broken) return;
  const haveMetal = (typeof materialEquivalent === 'function') ? materialEquivalent('metal') : 0;
  const haveWood = (typeof materialEquivalent === 'function') ? materialEquivalent('wood') : 0;
  if(haveMetal < 20 || haveWood < 10){
    return;
  }
  consumeMaterial('metal', 20);
  consumeMaterial('wood', 10);
  p.broken = false;
  save();
  renderGardenGrid();
}


function _gardenTowerOpen(idx){
/* rev-ui26: 哨塔配置 —— 第一行 頭盔 / 防彈衣 / 彈藥；第二行 主武器 / 副武器（互斥鎖死）。
   槽位改用車站同款稀有度背景。無每輪射擊上限設定。 */
const plots = _gardenGetPlots();
const plot = plots[idx];
if(!plot || plot.type !== 'tower') return;
if(typeof _stEnsureStyles === 'function') _stEnsureStyles();
const cfg = _gardenTowerInit(plot);
_gardenTowerNormalizeEq(cfg);
cfg.maxShots = 'inf';
const wSlot = cfg.eq.primary ? 'primary' : (cfg.eq.secondary ? 'secondary' : null);
const wId = wSlot ? cfg.eq[wSlot] : null;
const wDef = wId ? itemDef(wId) : null;
const canAmmo = !!(wDef && wDef.cal);
/* 配置槽顯示的就是戰鬥實際會使用的「彈種＋稀有度＋庫存」，不再跨檔加總。 */
const resolvedAmmo = canAmmo ? _gardenTowerResolveAmmo(cfg,wDef) : null;
const ammoId = resolvedAmmo ? resolvedAmmo.id : null;
const ammoDef = (ammoId && typeof AMMO !== 'undefined') ? AMMO[ammoId] : null;
const ammoRar = resolvedAmmo ? resolvedAmmo.rarity : '';
function esc(t){ return String(t == null ? '' : t).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
function slot(key, label, id, rar, locked, wt, cnt){
/* 哨塔配置＝統一槽位層級（與主武器詳情彈藥槽同款），與車站載員完全一致。 */
return uiItemSlot({
id: id, rarity: rar || '一般', label: label, locked: locked,
attrs: { 'data-tw': key },
countText: (typeof cnt === 'string' ? cnt : (cnt > 0 ? ('×' + fmtNum(cnt)) : ''))
});
}
let body = '';
body += '<div style="display:flex;align-items:center;gap:8px;font-size:15px;color:#e8a33d;font-weight:bold">'
+ _getPlotTypeIconHtml('tower', 24) + '<span>哨塔</span>'
+ '<button class="btn" id="tower-del" style="margin-left:auto;flex:0 0 auto">拆除</button></div>';
body += _gardenPlotOwnersHtml(idx, 'guard');
body += '<div class="st-pd-section-title">防護 + 彈藥</div>';
body += '<div class="st-pd-row">';
body += slot('head', '頭盔', cfg.eq.head, cfg.eqRarity.head || '一般', false, '');
body += slot('top', '護甲', cfg.eq.top, cfg.eqRarity.top || '一般', false, '');
const _ammoStock = resolvedAmmo ? resolvedAmmo.count : 0;
body += slot('ammo', '彈藥', ammoId, ammoRar, !canAmmo, '', (canAmmo&&!resolvedAmmo)?'缺貨':_ammoStock);
body += '</div>';
body += '<div class="st-pd-section-title">武器（主 / 副擇一）</div>';
body += '<div class="st-pd-row">';
body += slot('primary', '主武器', cfg.eq.primary, cfg.eqRarity.primary || '一般', !!cfg.eq.secondary, '');
body += slot('secondary', '副武器', cfg.eq.secondary, cfg.eqRarity.secondary || '一般', !!cfg.eq.primary, '');
body += '</div>';
if(wId && !canAmmo) body += '<div style="font-size:10px;color:#7a6f60;margin-top:4px">近戰武器不需彈藥</div>';
const bd = openModal({ title:'哨塔配置', body:body, onClose:function(){ closeModal(); renderGardenGrid(); } });
const _del = bd.querySelector('#tower-del');
if(_del) _del.onclick = function(){ _gardenTowerDemolish(idx); };
_gardenPlotOwnersBind(bd);
const cells = bd.querySelectorAll('[data-tw]');
Array.from(cells).forEach(function(el, i){
if(el.classList.contains('fp26-locked')) return;
const key = el.getAttribute('data-tw');
el.onclick = function(){
if(key === 'ammo'){ if(canAmmo) _gardenTowerPickAmmo(idx, wDef); return; }
_gardenTowerPickEquip(idx, key);
};
});
}


function _gardenTowerPickEquip(idx, slot){
  /* rev-eq-coexist: 候選 = 每型號一列最高稀有度，與玩家 / 載員同源。裝備 = 寫引用。 */
  const plots = _gardenGetPlots();
  const plot = plots[idx];
  if(!plot) return;
  const cfg = _gardenTowerInit(plot);
  const curId = cfg.eq[slot];
  const list = (typeof window._equipCandidates === 'function') ? window._equipCandidates(slot) : [];
  let body = '';
  if(curId){
    body += uiActionCard('卸下', '✕', { 'data-act': 'unequip' });
  }
  if(!list.length && !curId) body += '<div class="empty-hint">尚未擁有此類裝備</div>';
  for(const it of list){
    /* 欄位一律走統一實現：主數值＝防護值、次要＝重量，不再自己拼「甲xxx」。 */
    const _now = (curId === it.id && (cfg.eqRarity[slot] || '一般') === it.rarity);
    body += uiItemCard({
      id:it.id, rarity:it.rarity, attrs:{'data-eid':it.id,'data-erar':it.rarity},
      fields: (typeof uiItemFields === 'function') ? uiItemFields(it.id, it.def, { rarity: it.rarity }) : [],
      countText:_now ? '使用中' : ''
    });
  }
  body = '<div class="ui-cards">' + body + '</div>';
  const bd = openModal({ title: '選擇裝備（' + window.slotLabel(slot) + '）', body: body, onClose: function(){ _gardenTowerOpen(idx); } });
  const un = bd.querySelector('[data-act="unequip"]');
  if(un){
    un.onclick = function(){
      cfg.eq[slot] = null;
      delete cfg.eqRarity[slot];
      save(); closeModal(); _gardenTowerOpen(idx);
    };
  }
  const rows = bd.querySelectorAll('.ui-card[data-eid], .item-row[data-eid]');
  Array.from(rows).forEach(function(el, i){
      el.onclick = function(){
        const eid = el.getAttribute('data-eid');
        const erar = el.getAttribute('data-erar');
        if(slot === 'primary'){ cfg.eq.secondary = null; delete cfg.eqRarity.secondary; }
        if(slot === 'secondary'){ cfg.eq.primary = null; delete cfg.eqRarity.primary; }
        cfg.eq[slot] = eid;
        cfg.eqRarity[slot] = erar;
        if(slot === 'primary' || slot === 'secondary'){ cfg.ammoId = null; cfg.ammoRarity = null; cfg.maxShots = 'inf'; }
        save(); closeModal(); _gardenTowerOpen(idx);
      };
    });
}


function _gardenTowerPickAmmo(idx, wDef){
  const plots = _gardenGetPlots();
  const plot = plots[idx];
  if(!plot) return;
  const cfg = _gardenTowerInit(plot);
  /* 候選、選中標記、配置槽與戰鬥都讀同一份實際解析結果。 */
  const current=_gardenTowerResolveAmmo(cfg,wDef);
  const ammos = [];
  for(const _k in state.inventory){
    const _p = String(_k).split('@'), _a = _p[0], _r = _p[1];
    if(!AMMO[_a] || AMMO[_a].cal !== wDef.cal) continue;
    const _c = state.inventory[_k] || 0;
    if(_c <= 0) continue;
    ammos.push({ id:_a, rarity:_r || AMMO[_a].rarity, count:_c });
  }
  ammos.sort(function(a,b){
    const ac=!!(current&&a.id===current.id&&a.rarity===current.rarity),bc=!!(current&&b.id===current.id&&b.rarity===current.rarity);
    if(ac!==bc)return ac?-1:1;
    return _gardenTowerAmmoCompare(a,b);
  });
  let body = '<div class="ui-cards">';
  /* 清空選項與車站選擇器同款：有「卸下」文字，不是孤零零一個叉。 */
  body += uiActionCard('卸下', '✕', { 'data-amid': '' });
  for(const it of ammos){
    body += uiItemCard({
      id:it.id, rarity:it.rarity, clickable:false, attrs:{'data-amid':it.id,'data-amrar':it.rarity},
      on:!!(current&&it.id===current.id&&it.rarity===current.rarity),
      fields:uiItemFields(it.id, AMMO[it.id], {}),
      count:it.count
    });
  }
  body += '</div>';
  const bd = openModal({ title: '選擇彈藥', body: body, onClose: function(){ _gardenTowerOpen(idx); } });
  const rows = bd.querySelectorAll('.ui-card[data-amid], .item-row[data-amid]');
  Array.from(rows).forEach(function(el, i){
      el.onclick = function(){
        const aid = el.getAttribute('data-amid');
        cfg.ammoId = aid || null;
        cfg.ammoRarity = aid ? (el.getAttribute('data-amrar') || AMMO[aid].rarity || '一般') : null;
        save();
        closeModal();
        _gardenTowerOpen(idx);
      };
    });
}


function _gardenTowerDemolish(idx){
  const plots = _gardenGetPlots();
  const plot = plots[idx];
  if(!plot || plot.type !== 'tower') return;
  plots[idx] = null;
  _clearPlotAssignments(idx);
  save();
  closeModal();
  renderGardenGrid();
}


/* DELETED: rev-fix-del-srv-in-stn *//* DELETED: rev-fix-del-rm-from-stn *//* === _isServantWorking（renderGardenServants 排序依賴） === */
/* === gardenHarvest（玩家手動收穫） === */
/* === _refreshServantListNow（指派/撤回/改名後實時刷新僕人列表） === */
/* === _gardenFoodTtlMs（冰箱加成：24h → 48h） === */
/* === _gardenStorageRotCheck（作物腐爛 → 堆肥/種子；種子 48h 過期） === */

/* [Patch] 補全缺失的僕人與天賦系統 */
/* rev-fix-no-forward: 统一为单一函数声明（顶层声明自动挂 window，外部 window.grantRandomServant() 仍可用）*/

function grantRandomServant(){
  const allTypes = Object.keys(SERVANT_TYPES);
  const types = allTypes.filter(function(t){
    if(t === 'foreman') return _gardenHasPlotType('shed');
    return true;
  });
  if(!types.length) return null;
  const type = pick(types);
  const rarity = rollRarity();
  const id = 's_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
  if(!state.garden) state.garden = {};
  if(typeof state.garden.nextServantTag !== 'number') state.garden.nextServantTag = 1;
  const _tag = state.garden.nextServantTag++;
  const srv = {
    id: id, type: type, rarity: rarity, lv: 1, exp: 0,
    assignedPlots: [], autoPlant: 'off',
    foodPolicy: 'normal', resting: false,
    obtainedAt: Date.now(), tag: _tag, customName: '', talents: []
  };
  /* 新僕人必須符合載入自檢的合法 HP 定義，不能生成後又被判定無效。 */
  srv.hp = (typeof servantMaxHp === 'function') ? servantMaxHp(srv) : 100;
  srv.stamina = (typeof servantEffectiveMaxStamina === 'function') ? servantEffectiveMaxStamina(srv) : 100;
  state.servants = state.servants || [];
  state.servants.push(srv);
  return srv;
}


function _gardenServantLeaveCheck(silent){
  const now = Date.now();
  const leaving = [];
  state.servants = (state.servants || []).filter(function(s){
    if(s.lv > 1 || (s.exp || 0) > 0 || _isServantWorking(s)) return true;
    const grace = SERVANT_LEAVE_GRACE[s.rarity] || 24 * 3600 * 1000;
    if(now - (s.obtainedAt || now) < grace) return true;
    leaving.push(s);
    return false;
  });
  const seedReward = {}, matReward = {};
  if(!leaving.length) return { count: 0, seeds: seedReward, mats: matReward };
  const seedNames = Object.keys(SEEDS);
  const matNames = ['wood','metal','screws','cloth','gears','electronics'];
  for(const s of leaving){
    const r = SERVANT_LEAVE_REWARD[s.rarity] || SERVANT_LEAVE_REWARD['一般'];
    const sc = rndInt(r.seedMin, r.seedMax);
    for(let i = 0; i < sc; i++){
      const sid = pick(seedNames);
      gardenStorageAdd(sid, s.rarity, 1);
      seedReward[sid+'@'+s.rarity] = (seedReward[sid+'@'+s.rarity] || 0) + 1;
    }
    const mc = rndInt(r.matMin, r.matMax);
    for(let i = 0; i < mc; i++){
      const mid = pick(matNames);
      invAdd(mid, '一般', 1);
      matReward[mid] = (matReward[mid] || 0) + 1;
    }
  }
  if(!silent) _gardenLog(leaving.length + ' 僕人離開', 'leave');
  return { count: leaving.length, seeds: seedReward, mats: matReward };
}


function getServantTalents(srv){ return srv && Array.isArray(srv.talents) ? srv.talents : []; }

function awakenTalent(srv){
  if(!srv || !Array.isArray(srv.talents) || typeof TALENT_DEFS === 'undefined') return null;
  if(Math.random() >= TALENT_AWAKEN_RATE) return null;
  // 加入排重機制，過濾掉已擁有的天賦
  var pool = Object.keys(TALENT_DEFS).filter(function(t){ return srv.talents.indexOf(t) === -1; });
  if(pool.length > 0) {
    var k = pick(pool);
    srv.talents.push(k);
    return k;
  }
  return null;
}
