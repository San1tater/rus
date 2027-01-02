'use strict';

/* 後院演員（狀態機 / Canvas 渲染 / 叫醒 / 離線模擬 / 農田背景 tick） */
/* 由 21-garden.js 拆分而來，加載順序 21a → 21b → 21c → 21d → 21e，
 * 21d/21e 依賴 21a/21b/21c；21c 依賴 21a/21b。
 * 跨文件共享符號（GARDEN_TABS / _gardenActiveTab / _gardenTickTimer /
 *   _gardenActors / _gardenActorTimer / _gardenActorCanvasRAF）
 * 以 var = window.xxx = 形式暴露。 */

var _gardenActors = window._gardenActors = [];

var _gardenActorTimer = window._gardenActorTimer = null;


function _gardenFarmFindTask(srv, t, actor){
  if(!srv) return null;
  if(typeof _isAssignedToCompost === 'function' && _isAssignedToCompost(srv)){
    return _gardenCompostFindTask(srv, t, actor);
  }
  if(typeof _isAssignedToDistillery === 'function' && _isAssignedToDistillery(srv)){
    return null;
  }
  const plots = _gardenGetPlots();
  for(const idx of (srv.assignedPlots || [])){
    const plot = plots[idx];
    if(!plot || plot.broken || !_isSoilType(plot.type) || !plot.crop) continue;
    const c = plot.crop;
    const seed = SEEDS[c.seedId];
    if(!seed) continue;
    if(c.cleanupUntil && c.cleanupUntil > t) continue;
    const rottenAt = c.matureAt + seed.rotMs;
    if(t >= rottenAt) return { type: 'cleanup', plotIdx: idx };
  }
  const _harvest = [];
  for(const idx of (srv.assignedPlots || [])){
    const plot = plots[idx];
    if(!plot || plot.broken || !_isSoilType(plot.type) || !plot.crop) continue;
    const c = plot.crop;
    const seed = SEEDS[c.seedId];
    if(!seed) continue;
    if(t < c.matureAt) continue;
    const rottenAt = c.matureAt + seed.rotMs;
    if(t >= rottenAt) continue;
    _harvest.push({ idx, rottenAt });
  }
  _harvest.sort(function(x, y){ return x.rottenAt - y.rottenAt; });
  if(_harvest.length) return { type: 'harvest', plotIdx: _harvest[0].idx };
  const autoPlant = srv.autoPlant || 'off';
  if(autoPlant !== 'off'){
    for(const idx of (srv.assignedPlots || [])){
      const plot = plots[idx];
      if(!plot || plot.broken || !_isSoilType(plot.type) || plot.crop) continue;
      if(autoPlant === 'follow' && plot.lastSeed && plot.lastRarity && SEEDS[plot.lastSeed] && gardenStorageCount(plot.lastSeed, plot.lastRarity) > 0){
        return { type: 'plant', plotIdx: idx, seedId: plot.lastSeed, rarity: plot.lastRarity };
      } else if(autoPlant === 'any'){
        const si = _gardenFindSeedToPlant('any');
        if(si) return { type: 'plant', plotIdx: idx, seedId: si.id, rarity: si.rarity };
      }
    }
  }
  return null;
}

function _gardenFarmExecute(srv, task, t, actor, isOffline){
  const plots = _gardenGetPlots();
  const _log = isOffline ? function(){} : (typeof _gardenLog === 'function' ? _gardenLog : function(){});
  const _srvLbl = '<span class="r-' + srv.rarity + '">' + (typeof servantLabel === 'function' ? servantLabel(srv) : srv.id) + '</span>';
  if(task.type === 'fetch_compost'){
    srv.stamina = Math.max(0, (srv.stamina || 0) - 100);
    if(actor) actor._hasCompost = true;
    _log(_srvLbl + ' 取堆肥', 'compost');
    return { ok: true, fetchCompost: true };
  }
  if(task.type === 'fertilize'){
    const _p = plots[task.plotIdx];
    if(!_p || _p.fertilized) return { ok: false };
    if((state.garden.compostValue || 0) < 8) return { ok: false };
    if((srv.stamina || 0) < 120) return { ok: false };
    state.garden.compostValue -= 8;
    srv.stamina = Math.max(0, srv.stamina - 120);
    _p.fertilized = true;
    _p.fertExpireAt = t + 45 * 60 * 1000;
    state.garden.compostNextIdx = (task.plotIdx + 1) % plots.length;
    if(actor) actor._hasCompost = false;
    _log(_srvLbl + ' 施肥', 'fertilize');
    return { ok: true, fertilize: true };
  }
  const plot = plots[task.plotIdx];
  if(!plot || plot.broken) return { ok: false };
  if(task.type === 'cleanup'){
    if(!plot.crop) return { ok: false };
    const c = plot.crop;
    const seed = SEEDS[c.seedId];
    if(!seed) return { ok: false };
    const _cropDef = CROPS[seed.cropId];
    const _info = _cropDef ? ('<span class="r-' + c.rarity + '">' + _cropDef.name + '（' + c.rarity + '）</span>') : '作物';
    plot.crop = null;
    servantAddExp(srv, 3);
    _log(_srvLbl + ' 清理腐爛作物（' + _info + '）', 'clean');
    return { ok: true, clean: true };
  }
  if(task.type === 'harvest'){
    if(!plot.crop) return { ok: false };
    const c = plot.crop;
    const seed = SEEDS[c.seedId];
    if(!seed) return { ok: false };
    if(t < c.matureAt) return { ok: false };
    const rottenAt = c.matureAt + seed.rotMs;
    if(t >= rottenAt) return { ok: false };
    const count = _gardenHarvestCount(plot,srv,isOffline,t);
    plot.fertilized = false; plot.fertExpireAt = 0;
    gardenStorageAdd(seed.cropId, c.rarity, count);
    plot.crop = null;
    servantAddExp(srv, 5);
    const cropDef = CROPS[seed.cropId];
    _log(_srvLbl + ' 收穫 ' + (cropDef ? fmtItemSpan(seed.cropId, c.rarity, count) : ('<span class="r-' + c.rarity + '">作物×' + fmtNum(count) + '</span>')), 'harvest');
    return { ok: true, harvest: true, cropKey: seed.cropId + '@' + c.rarity, cropCount: count };
  }
  if(task.type === 'plant'){
    if(plot.crop) return { ok: false };
    if(!gardenStorageRemove(task.seedId, task.rarity, 1)) return { ok: false };
    const seed = SEEDS[task.seedId];
    if(!seed) return { ok: false };
    const growMs = _gardenGrowDurationMs(seed, plot.type);
    plot.crop = { seedId: task.seedId, rarity: task.rarity, plantedAt: t, matureAt: t + growMs, cleanupUntil: 0 };
    plot.lastSeed = task.seedId; plot.lastRarity = task.rarity;
    servantAddExp(srv, 2);
    _log(_srvLbl + ' 種植 ' + fmtItemSpan(task.seedId, task.rarity, 1), 'plant');
    return { ok: true, plant: true };
  }
  return { ok: false };
}
function servantAddExp(srv, n){
  if(!srv || srv.lv >= SERVANT_MAX_LV) return;
  srv.exp = (srv.exp || 0) + n;
  while(srv.lv < SERVANT_MAX_LV && srv.exp >= servantExpNeed(srv.lv)){
    srv.exp -= servantExpNeed(srv.lv);
    var _mhOld = (typeof servantMaxHp === 'function') ? servantMaxHp(srv) : 100;
    srv.lv++;
    var _mhNew = (typeof servantMaxHp === 'function') ? servantMaxHp(srv) : 100;
    /* 升級加血：只加多出來的那一截，保留原有損傷；重傷中不復活 */
    var _down = (srv.injuredUntil && srv.injuredUntil > Date.now())
      || srv._injuredDown || (typeof srv.hp === 'number' && srv.hp <= 0);
    if(!_down){
      var _cur = (typeof srv.hp === 'number') ? srv.hp : _mhOld;
      srv.hp = Math.max(0, Math.min(_mhNew, _cur + Math.max(0, _mhNew - _mhOld)));
    }
    if(typeof awakenTalent === 'function') awakenTalent(srv);
  }
  if(srv.lv >= SERVANT_MAX_LV) srv.exp = 0;
}


function gardenGetForemanBonus(){
  let bonus = 0;
  for(const s of (state.servants || [])){
    if(s.type !== 'foreman') continue;
    if(!s.assignedPlots || !s.assignedPlots.length) continue;
    bonus += (s.lv || 1) * 0.10;
  }
  return Math.min(1.0, bonus);
}


function servantLevelEffectText(srv){
  const lv = srv.lv || 1;
  if(srv.type === 'farmer'){
    const pct = Math.round((lv - 1) * 5);
    return '收穫量 +' + pct + '%';
  }
  if(srv.type === 'foreman'){
    const pct = Math.round(lv * 10);
    return '叫醒效率 +' + pct + '%';
  }
  if(srv.type === 'guard'){
    const pct = Math.round((lv - 1) * 5);
    return '命中 +' + pct + '%';
  }
  return '—';
}


function _gardenSyncActors(){
  const servants = (state.servants || []).filter(function(s){
    return s.assignedPlots && s.assignedPlots.length > 0;
  }).slice(0, 20);
  const targetIds = {};
  for(const s of servants) targetIds[s.id] = true;
  _gardenActors = _gardenActors.filter(function(a){ return targetIds[a.id]; });
  const existIds = {};
  for(const a of _gardenActors) existIds[a.id] = true;
  for(const s of servants){
    if(existIds[s.id]){
      const a = _gardenActors.find(function(x){ return x.id === s.id; });
      if(a) a.assignedPlots = (s.assignedPlots || []).slice();
      continue;
    }
    _gardenActors.push({
      id: s.id,
      type: s.type,
      assignedPlots: (s.assignedPlots || []).slice(),
      x: 0, y: 0,
      task: null,
      state: 'idle',
      idleUntil: 0,
      walkMs: 1500,
      initialized: false
    });
  }
  const _p = document.getElementById('garden-page');
  if(_p){
    const _layer = _p.querySelector('#gp-actor-layer');
    if(_layer){
      const _validIds = {};
      for(const _a of _gardenActors) _validIds[_a.id] = true;
      const _kids = _layer.children;
      for(let _i = _kids.length - 1; _i >= 0; _i--){
        const _el = _kids[_i];
        const _aid = _el.getAttribute('data-actor-id');
        if(_aid && !_validIds[_aid]) _el.remove();
      }
    }
  }
}


function _gardenFindSeedToPlant(setting){
  const storage = _gardenStorageInit();
  const candidates = [];
  for(const k in storage){
    const parts = k.split('@');
    const id = parts[0], rar = parts[1];
    if(!SEEDS[id]) continue;
    const cnt = storage[k];
    if(cnt <= 0) continue;
    if(setting !== 'any' && setting !== id) continue;
    candidates.push({ id: id, rarity: rar, count: cnt });
  }
  if(!candidates.length) return null;
  candidates.sort(function(a, b){
    const rd = (RARITY_MULT[b.rarity] || 1) - (RARITY_MULT[a.rarity] || 1);
    if(rd !== 0) return rd;
    return a.count - b.count;
  });
  return candidates[0];
}


/* DELETED: rev-fix-del-farmer-find */function _gardenActorAssignTask(a, task, grid, wrapRect, now){
  let _targetIdx = task.plotIdx;
  if(task.type === 'fetch_compost'){
    const _pts = _gardenGetPlots();
    for(const _pidx of (a.assignedPlots || [])){
      const _pp = _pts[_pidx];
      if(_pp && _pp.type === 'compost'){ _targetIdx = _pidx; break; }
    }
  }
  const plotEl = grid.querySelector('.gp-plot[data-idx="' + _targetIdx + '"]');
  if(!plotEl) return false;
  const pRect = _gardenPlotRectFromElement(plotEl);
  const targetX = pRect.left - wrapRect.left + pRect.width / 2;
  const targetY = pRect.top - wrapRect.top + pRect.height - 2;
  const dist = Math.sqrt(Math.pow(targetX - a.x, 2) + Math.pow(targetY - a.y, 2));
  const walkMs = Math.max(500, Math.min(2000, dist * 2.5));
  a.tx = targetX;
  a.ty = targetY;
  a.walkMs = walkMs;
  let workMs = GARDEN_WORK_MS;
  if(task.type === 'cleanup'){
    const plots = _gardenGetPlots();
    const plot = plots[task.plotIdx];
    if(plot && plot.crop && SEEDS[plot.crop.seedId]){
      workMs = SEEDS[plot.crop.seedId].cleanupMs || GARDEN_WORK_MS;
    }
  }
  a.task = {
    type: task.type,
    plotIdx: task.plotIdx,
    seedId: task.seedId,
    rarity: task.rarity,
    phase: 'walk',
    arriveAt: now + walkMs,
    workMs: workMs,
    workUntil: 0,
    startedAt: 0,
    createdAt: now
  };
  a.state = 'walk';
  return true;
}


/* DELETED: rev-fix-del-exec */function _gardenActorTick(){
  if(document.hidden) return;
  const p = document.getElementById('garden-page');
  if(!p || !p.classList.contains('on')) return;
  if(!window._raidLiveActive && _gardenActors.length){
    for(const _a of _gardenActors){
      if(_a.state === 'surrender') _a.state = 'idle';
    }
    window._raidSurrenderWorkers = false;
  }
  _gardenMerchantTick();
  _gardenUpdateFoodInfo();
  _gardenSyncActors();
  if(typeof _gardenDistilleryTick === 'function') _gardenDistilleryTick(Date.now());
  if(!_gardenActors.length) return;
  if(!window._raidSurrenderWorkers && _gardenActors.length){
    for(const _a of _gardenActors){
      if(_a.state === 'surrender') _a.state = 'idle';
    }
  }
  if(window._raidSurrenderWorkers && window._raidLiveActive){
    const _g = p.querySelector('#gp-grid');
    const _w = p.querySelector('.gp-grid-wrap');
    if(_g && _w){
      const _wr = _gardenWrapRect(_w);
      const _gr = _g.getBoundingClientRect();
      const _lx = Math.max(6, _gr.left - _wr.left - 18);
      for(const _a of _gardenActors){
        if(_a.type === 'guard') continue;
        if(_a.state !== 'surrender'){
          _a.tx = _lx + Math.random() * 20;
          _a.ty = _gr.top - _wr.top + 30 + Math.random() * Math.max(10, _gr.height - 60);
          _a.state = 'surrender';
          _a.task = null;
        }
      }
    }
    return;
  }
  const grid = p.querySelector('#gp-grid');
  const wrap = p.querySelector('.gp-grid-wrap');
  if(!grid || !wrap) return;
  /* 幾何讀取（getBoundingClientRect）會強制同步排版；同一份版面在短時間內不變，
     快取 400ms 即可把每 tick 的排版成本降到零（視窗改變時立即失效）。 */
  const _nowG = Date.now();
  if(!_gardenGeomCache || _gardenGeomCache.grid !== grid || _nowG - _gardenGeomCache.at > 400){
    _gardenGeomCache = { grid:grid, wrap:wrap, at:_nowG, rect:_gardenWrapRect(wrap) };
  }
  const wrapRect = _gardenGeomCache.rect;
  /* 地塊矩形快取必須跨 tick 保留：每 tick 重建 = 每 tick 重新讀一次版面（強制同步排版），
     再疊上商店 tick 的 DOM 寫入，就是 console 那 50ms 警告的來源。
     視窗改變時由 resize 失效。 */
  const _plotCount = grid.querySelectorAll('.gp-plot').length;
  if(!_gardenTickGeometry || _gardenTickGeometry.grid !== grid || _gardenTickGeometry.plotCount !== _plotCount){
    _gardenTickGeometry = {grid:grid,wrap:wrap,plotRects:Object.create(null),gridRect:null,plotCount:_plotCount};
  }
  const now = Date.now();

  for(const a of _gardenActors){
    const srv = (state.servants || []).find(function(s){ return s.id === a.id; });
    a._srv = srv;
    const _effMax = srv ? servantEffectiveMaxStamina(srv) : 0;
    a.effMax = _effMax;
    a.stamina = srv ? Math.min(srv.stamina || 0, _effMax) : 0;
    a.resting = srv ? !!srv.resting : false;
  }

  for(const a of _gardenActors){
    if(a.type !== 'foreman') continue;
    if(a.task) continue;
    if(a.stamina <= 0) continue;
    let target = null, bestDist = Infinity;
    for(const other of _gardenActors){
      if(other === a) continue;
      if(other.stamina > 0) continue;
      if(other.resting) continue;
      if(other.type === 'foreman') continue;
      const _otherSrv = other._srv;
      if(_otherSrv && servantEffectiveMaxStamina(_otherSrv) < 1) continue;
      const dx = other.tx - a.tx, dy = other.ty - a.ty;
      const d = Math.sqrt(dx*dx + dy*dy);
      if(d < bestDist){ bestDist = d; target = other; }
    }
    if(target){
      a.tx = target.tx;
      a.ty = target.ty;
      const walkMs = Math.max(500, Math.min(2000, bestDist * 3));
      a.walkMs = walkMs;
      a.task = {
        type: 'wakeup',
        targetActorId: target.id,
        phase: 'walk',
        arriveAt: now + walkMs,
        workMs: 1000,
        workUntil: 0,
        startedAt: 0,
        createdAt: now
      };
      a.state = 'walk';
    }
  }

  for(const a of _gardenActors){
    if(!a.initialized){
      if(a.type === 'guard' && a.assignedPlots && a.assignedPlots.length){
        const idx = a.assignedPlots[0];
        const plotEl = grid.querySelector('.gp-plot[data-idx="' + idx + '"]');
        if(plotEl){
          const pRect = _gardenPlotRectFromElement(plotEl);
          a.x = pRect.left - wrapRect.left + pRect.width / 2;
          a.y = pRect.top - wrapRect.top + pRect.height - 4;
          a.tx = a.x; a.ty = a.y;
        }
      } else if(a.assignedPlots && a.assignedPlots.length){
        const idx = a.assignedPlots[0];
        const plotEl = grid.querySelector('.gp-plot[data-idx="' + idx + '"]');
        if(plotEl){
          const pRect = _gardenPlotRectFromElement(plotEl);
          a.x = pRect.left - wrapRect.left + pRect.width / 2;
          a.y = pRect.top - wrapRect.top + pRect.height - 2;
          a.tx = a.x; a.ty = a.y;
        }
      }
      a.initialized = true;
      /* 初始化只是建立座標，不額外凍結 0.8–2 秒；本 tick 即可接取正常工作。 */
      a.idleUntil = now;
    }

    if(a.assignedPlots && a.assignedPlots.length > 0 && a._srv && a.alive !== false && a.stamina > 0){
      if(!a._lastWorkExp) a._lastWorkExp = now;
      if(now - a._lastWorkExp >= 10000){
        a._lastWorkExp = now;
        servantAddExp(a._srv, 1);
        save();
      }
    }
    if(a.type === 'guard'){
/* rev-fix-raid-guard-actor: 戰鬥中守衛位置由 raid canvas 固定，跳過 actor 狀態機 */
if(window._raidLiveActive) continue;
/* rev-fix-injured-guard-no-move: 重伤守卫不移动，保持倒地 */
if(a._srv && a._srv.injuredUntil && a._srv.injuredUntil > Date.now()){
  a.tx = a.x;
  a.ty = a.y;
  a.state = 'injured';
  a.task = null;
  continue;
}
if(a.stamina <= 0){
        if(!a.restPos){
          const gridRect = _gardenGridRect();
          a.restPos = { x: Math.max(6, gridRect.left - wrapRect.left - 18), y: gridRect.top - wrapRect.top + 30 + Math.random() * Math.max(10, gridRect.height - 60) };
        }
        a.tx = a.restPos.x; a.ty = a.restPos.y;
        a.state = 'lazy';
        a.task = null;
        continue;
      }
      a.restPos = null;
      if(a.assignedPlots && a.assignedPlots.length){
        const idx = a.assignedPlots[0];
        const plotEl = grid.querySelector('.gp-plot[data-idx="' + idx + '"]');
        if(plotEl){
          const pRect = _gardenPlotRectFromElement(plotEl);
          if(window.BossModule && BossModule.isActive()){
            if(typeof a.tx !== 'number'){ a.tx = pRect.left - wrapRect.left + pRect.width / 2; a.ty = pRect.top - wrapRect.top + pRect.height - 4; }
          } else {
            if(typeof a._guardState === 'undefined'){
              a._guardState = 'idle';
              a._guardTimer = now + 2000 + Math.random() * 3000;
              a.tx = pRect.left - wrapRect.left + pRect.width / 2;
              a.ty = pRect.top - wrapRect.top + pRect.height - 4;
            }
            const _isMoving = Math.abs(a.tx - a.x) > 0.5;
            if(a._guardState === 'idle'){
              if(now > a._guardTimer){
                a._guardState = 'walk';
                a._guardTimer = now + 1500 + Math.random() * 2000;
                let _gtx = pRect.left - wrapRect.left + pRect.width / 2 + (Math.random() - 0.5) * pRect.width * 0.4;
                if(Math.abs(_gtx - a.x) < 8){
                  const _dir = Math.random() > 0.5 ? 1 : -1;
                  _gtx = a.x + _dir * (8 + Math.random() * 6);
                  _gtx = Math.max(pRect.left - wrapRect.left + 8, Math.min(pRect.left - wrapRect.left + pRect.width - 8, _gtx));
                }
                a.tx = _gtx;
                a.ty = pRect.top - wrapRect.top + pRect.height - 4;
              }
            } else if(a._guardState === 'walk'){
              if(!_isMoving || now > a._guardTimer){
                a._guardState = 'idle';
                a._guardTimer = now + 3000 + Math.random() * 4000;
                a.tx = a.x;
                a.ty = pRect.top - wrapRect.top + pRect.height - 4;
              }
            }
          }
        }
      }
      a.state = 'idle';
      a.task = null;
      continue;
    }

    if(a.type === 'farmer' && a.resting){
      const srv = a._srv;
      const autoPlant = srv ? (srv.autoPlant || 'off') : 'off';
      let canResume = false;
      const plots = _gardenGetPlots();
      for(const idx of a.assignedPlots){
        const plot = plots[idx];
        if(plot && plot.crop) canResume = true;
      }
      if(!canResume && autoPlant !== 'off'){
        if(autoPlant === 'any' && _gardenHasAnySeed()) canResume = true;
        if(autoPlant === 'follow'){
          for(const idx of a.assignedPlots){
            const plot = plots[idx];
            if(plot && plot.lastSeed && plot.lastRarity && _gardenHasSeedOf(plot.lastSeed, plot.lastRarity)){ canResume = true; break; }
          }
        }
      }
      if(canResume){
        if(srv) srv.resting = false;
        a.resting = false;
        a.restPos = null;
      } else {
        if(!a.restPos){
          const gridRect = _gardenGridRect();
          a.restPos = { x: Math.max(6, gridRect.left - wrapRect.left - 18), y: gridRect.top - wrapRect.top + 30 + Math.random() * Math.max(10, gridRect.height - 60) };
        }
        a.tx = a.restPos.x; a.ty = a.restPos.y;
        a.state = 'rest';
        a.task = null;
        continue;
      }
    }

    if(a.stamina <= 0){
      if(a.type === 'foreman' && a.assignedPlots && a.assignedPlots.length){
        const _shedIdx = a.assignedPlots[0];
        const _shedEl = grid.querySelector('.gp-plot[data-idx="' + _shedIdx + '"]');
        if(_shedEl){
          const _sr = _gardenPlotRectFromElement(_shedEl);
          a.tx = _sr.left - wrapRect.left + _sr.width / 2;
          a.ty = _sr.top - wrapRect.top + _sr.height - 4;
          a.state = 'rest';
          a.task = null;
          continue;
        }
      }
      if(!a.restPos){
        const gridRect = _gardenGridRect();
        a.restPos = { x: Math.max(6, gridRect.left - wrapRect.left - 18), y: gridRect.top - wrapRect.top + 30 + Math.random() * Math.max(10, gridRect.height - 60) };
      }
      a.tx = a.restPos.x; a.ty = a.restPos.y;
      a.state = 'lazy';
      a.task = null;
      continue;
    }
    if(a.stamina > 0 && a.restPos){ a.restPos = null; }
    if(a.type === 'farmer' && typeof _isAssignedToCompost === 'function' && _isAssignedToCompost(a._srv)){
      if(a.stamina < 220 && !a._hasCompost){
        a.state = 'idle';
        a.task = null;
        if(!a._compostIdleUntil){
          a._compostIdleUntil = now + 3000 + Math.random() * 3000;
        }
        if(now < a._compostIdleUntil){
          continue;
        } else {
          a._compostIdleUntil = 0;
        }
      }
    }

    if(a.task){
      if(a.task.createdAt && now - a.task.createdAt > 300000){
        a.task = null;
        a.state = 'idle';
        a.idleUntil = now + 500;
        continue;
      }
      if(a.task.phase === 'walk'){
        const _dx = a.tx - a.x;
        const _dy = a.ty - a.y;
        const _d2 = _dx * _dx + _dy * _dy;
        if(_d2 < 9){
          a.task.phase = 'work';
          a.task.startedAt = now;
          a.task.workUntil = now + a.task.workMs;
          a.state = 'work';
        }
        continue;
      }
      if(a.task.phase === 'work'){
        if(now >= a.task.workUntil){
          if(a.task.type === 'wakeup'){
            const target = _gardenActors.find(function(x){ return x.id === a.task.targetActorId; });
            if(target){
              const tsrv = target._srv;
              if(tsrv && tsrv.stamina <= 0 && !tsrv.resting){
                const _eff = servantEffectiveMaxStamina(tsrv);
                if(_eff >= 1){
                  tsrv.stamina = Math.max(1, Math.round(_eff * GARDEN_WAKEUP_RECOVER));
                  if(a._srv) a._srv.stamina = Math.max(0, (a._srv.stamina || 0) - 20);
                  var _fmName = a._srv ? ('<span class="r-' + a._srv.rarity + '">' + servantLabel(a._srv) + '</span>') : '監工';
                  var _tgName = '<span class="r-' + tsrv.rarity + '">' + servantLabel(tsrv) + '</span>';
                  _gardenLog(_fmName + ' 叫醒 ' + _tgName, 'work');
                  save();
                }
              }
            }
            if(a._srv) servantAddExp(a._srv, 5);
            a.task = null;
            a.state = 'idle';
            a.idleUntil = now + 400 + Math.random() * 600;
          } else {
            const _srvW = a._srv;
            const _rW = _srvW ? _gardenFarmExecute(_srvW, a.task, Date.now(), a, false) : { ok: false };
            if(_rW.ok && _srvW){
              _srvW.stamina = Math.max(0, (_srvW.stamina || 0) - GARDEN_STAMINA_PER_WORK);
              if(_srvW.stamina <= 0){
                _srvW.stamina = 0; _srvW.resting = false;
                const _def = SERVANT_TYPES[_srvW.type] || { name: '僕人' };
                _gardenLog(_def.name + ' 體力耗盡', 'tired');
              }
            }
            save(); renderGardenGrid(); renderGardenContent();
            a.task = null;
            a.state = 'idle';
            a.idleUntil = now + 600 + Math.random() * 1000;
          }
        }
        continue;
      }
      continue;
    }

    if(now < a.idleUntil) continue;

    if(a.type === 'farmer' && a.stamina > 0 && !a.task
       && typeof _isAssignedToDistillery === 'function' && _isAssignedToDistillery(a._srv)){
      const _plots2 = _gardenGetPlots();
      const _idx2 = (a.assignedPlots || [])[0];
      const _plot2 = _idx2 != null ? _plots2[_idx2] : null;
      if(_plot2 && _plot2.type === 'distillery' && now - (_plot2.lastDistillAt || 0) < DISTILL_PERIOD_MS){
        const _pEl = grid.querySelector('.gp-plot[data-idx="' + _idx2 + '"]');
        if(_pEl){
          const _pr = _gardenPlotRectFromElement(_pEl);
          const _baseX = _pr.left - wrapRect.left + _pr.width / 2;
          const _baseY = _pr.top - wrapRect.top + _pr.height - 4;
          if(typeof a._distillState === 'undefined'){
            a._distillState = 'idle';
            a._distillTimer = now + 2000 + Math.random() * 3000;
            a.tx = _baseX; a.ty = _baseY;
          }
          const _moving = Math.abs(a.tx - a.x) > 0.5;
          if(a._distillState === 'idle'){
            if(now > a._distillTimer){
              a._distillState = 'walk';
              a._distillTimer = now + 1500 + Math.random() * 2000;
              let _nx = _baseX + (Math.random() - 0.5) * _pr.width * 0.4;
              if(Math.abs(_nx - a.x) < 8){
                const _d = Math.random() > 0.5 ? 1 : -1;
                _nx = a.x + _d * (8 + Math.random() * 6);
                _nx = Math.max(_pr.left - wrapRect.left + 8, Math.min(_pr.left - wrapRect.left + _pr.width - 8, _nx));
              }
              a.tx = _nx; a.ty = _baseY;
            }
          } else if(a._distillState === 'walk'){
            if(!_moving || now > a._distillTimer){
              a._distillState = 'idle';
              a._distillTimer = now + 2000 + Math.random() * 3000;
              a.tx = a.x; a.ty = _baseY;
            }
          }
          a.state = 'idle';
          continue;
        }
      }
    }
    if(a.type === 'farmer'){
      const task = _gardenFarmFindTask(a._srv, Date.now(), a);
      if(task){
        const _bp = _gardenGetPlots()[task.plotIdx];
        if(_bp && _bp.broken){ a.idleUntil = now + 800; continue; }
        if(_gardenActorAssignTask(a, task, grid, wrapRect, now)) continue;
      } else {
        const srv = a._srv;
        const autoPlant = srv ? (srv.autoPlant || 'off') : 'off';
        if(autoPlant !== 'off'){
          const plots = _gardenGetPlots();
          let hasCrop = false, hasSeed = false;
          for(const idx of a.assignedPlots){
            const plot = plots[idx];
            if(plot && !plot.broken && plot.crop) hasCrop = true;
            if(autoPlant === 'follow' && plot && plot.lastSeed && plot.lastRarity && _gardenHasSeedOf(plot.lastSeed, plot.lastRarity)) hasSeed = true;
          }
          if(autoPlant === 'any') hasSeed = _gardenHasAnySeed();
          if(!hasCrop && !hasSeed){
            if(srv){ srv.resting = true; save(); }
            a.resting = true;
            a.state = 'rest';
            continue;
          }
        }
      }
    }

    if(a.type === 'foreman'){
      const _fp = _gardenGetFarmerPlots();
      if(_fp.length){
        const _pick = _fp[Math.floor(Math.random() * _fp.length)];
        const _pEl = grid.querySelector('.gp-plot[data-idx="' + _pick + '"]');
        if(_pEl){
          const _pr = _gardenPlotRectFromElement(_pEl);
          a.tx = _pr.left - wrapRect.left + _pr.width / 2 + (Math.random() - 0.5) * 12;
          a.ty = _pr.top - wrapRect.top + _pr.height - 2 + (Math.random() - 0.5) * 10;
          const _d = Math.sqrt(Math.pow(a.tx - a.x, 2) + Math.pow(a.ty - a.y, 2));
          if(_d < 4){ a.idleUntil = now + 6000 + Math.random() * 6000; continue; }
          const _wm = Math.max(900, Math.min(2600, _d * 4));
          a.walkMs = _wm;
          a.state = 'walk';
          a.idleUntil = now + _wm + 6000 + Math.random() * 6000;
          continue;
        }
      }
    }
    const _tickPlots = _gardenGetPlots();
    const _validPlots = a.assignedPlots.filter(function(_pi){ var _pp = _tickPlots[_pi]; return _pp && !_pp.broken; });
    if(!_validPlots.length){ a.idleUntil = now + 2000; continue; }
    const idleIdx = _validPlots[Math.floor(Math.random() * _validPlots.length)];
    const plotEl = grid.querySelector('.gp-plot[data-idx="' + idleIdx + '"]');
    if(plotEl){
      const pRect = _gardenPlotRectFromElement(plotEl);
      a.tx = pRect.left - wrapRect.left + pRect.width / 2 + (Math.random() - 0.5) * 16;
      a.ty = pRect.top - wrapRect.top + pRect.height - 2 + (Math.random() - 0.5) * 10;
      if(Math.abs(a.tx - a.x) < 12){
        const _dir = Math.random() > 0.5 ? 1 : -1;
        a.tx = a.x + _dir * (12 + Math.random() * 8);
        a.tx = Math.max(pRect.left - wrapRect.left + 8, Math.min(pRect.left - wrapRect.left + pRect.width - 8, a.tx));
      }
      const dist = Math.sqrt(Math.pow(a.tx - a.x, 2) + Math.pow(a.ty - a.y, 2));
      if(dist < 10){ a.idleUntil = now + 1800 + Math.random() * 2500; continue; }
      const walkMs = Math.max(900, Math.min(2600, dist * 4));
      a.walkMs = walkMs;
      a.state = 'walk';
      a.idleUntil = now + walkMs + 1500 + Math.random() * 2000;
    }
  }
}


var _gardenTickGeometry = null;
var _gardenActorCanvasRAF = window._gardenActorCanvasRAF = null;

/* 容器矩形只在尺寸變更時重讀；同一 AI tick 共用一輪地塊量測。 */
function _gardenInvalidateActorGeometry(){
  const p = document.getElementById('garden-page');
  const wrap = p && p.querySelector('.gp-grid-wrap');
  if(wrap) wrap.__gardenRect = null;
}
function _gardenWrapRect(wrap){
  if(!wrap) return null;
  if(!wrap.__gardenRectRead){
    const read = function(){ wrap.__gardenRect = wrap.getBoundingClientRect(); };
    wrap.__gardenRectRead = read;
    if(typeof ResizeObserver !== 'undefined'){
      wrap.__gardenRectObserver = new ResizeObserver(read);
      wrap.__gardenRectObserver.observe(wrap);
    }
  }
  if(!wrap.__gardenRect || typeof ResizeObserver === 'undefined') wrap.__gardenRectRead();
  return wrap.__gardenRect;
}
function _gardenPlotRectFromElement(el){
  if(!el) return null;
  const g = _gardenTickGeometry;
  if(!g) return el.getBoundingClientRect();
  const idx = String(el.getAttribute('data-idx') ?? '');
  if(!g.plotRects[idx]) g.plotRects[idx] = el.getBoundingClientRect();
  return g.plotRects[idx];
}
function _gardenGridRect(){
  const g = _gardenTickGeometry;
  if(!g) return null;
  if(!g.gridRect) g.gridRect = g.grid.getBoundingClientRect();
  return g.gridRect;
}

/* [v230] 後院工作動畫：attack_melee 的循環版，避免 work 狀態卡在最後一幀 */
if(typeof GAME_ANIMS !== 'undefined' && GAME_ANIMS.attack_melee && !GAME_ANIMS.garden_work){
  GAME_ANIMS.garden_work = JSON.parse(JSON.stringify(GAME_ANIMS.fire_primary));
  GAME_ANIMS.garden_work.loop = true;
}


/* ===== rev-garden-char-scale: 後院角色標稱身高唯一真相源 =====
   守衛（21c actor 層）與敵人（23 raid 覆蓋層）同為 1.7m 人形、共用同一 rig，
   必須共用同一標稱身高，否則同一場景出現兩種尺度。
   模組載入即匯出：23 與 _getRaidMuzzleWorld 直接取用，不依賴首幀渲染。 */
/* 人偶標稱高不再寫死 px：＝地塊邊長 × 比例（21a 算好實際尺寸）。
   地塊用 vh 跟著視窗高度走，人偶跟地塊走 → 比例固定、畫出高度恆為地塊的 1.5 倍。 */
const GARDEN_CHAR_PX = (typeof window._gardenCharPx === 'number' && window._gardenCharPx > 0)
  ? window._gardenCharPx
  : (typeof _gardenActorNominal === 'function' ? _gardenActorNominal(GARDEN_TILE_DESIGN_PX) : 56);
window.GARDEN_CHAR_PX = GARDEN_CHAR_PX;
window._gardenActorCharPx = GARDEN_CHAR_PX;


function _gardenGetActorCanvas(){
  const p = document.getElementById('garden-page');
  if(!p) return null;
  const wrap = p.querySelector('.gp-grid-wrap');
  if(!wrap) return null;
  const oldLayer = wrap.querySelector('#gp-actor-layer');
  if(oldLayer) oldLayer.remove();
  let canvas = wrap.querySelector('#gp-actor-canvas');
  if(!canvas){
    canvas = document.createElement('canvas');
    canvas.id = 'gp-actor-canvas';
    canvas.className = 'gp-actor-canvas';
    wrap.appendChild(canvas);
  }
  return canvas;
}


function _gardenRenderActors(now){
/* rev-pose45-guard: 倒地判定含 hp<=0 / _injuredDown / 戰鬥單位已死 → 不再站著；
   移除 -32px 上移（姿態由 pose45 rig 統一裁決）；dead 幀由 GAME_ANIMS.dead 推導。 */
const p = document.getElementById('garden-page');
if(!p) return;
const wrap = p.querySelector('.gp-grid-wrap');
if(!wrap) return;
const canvas = _gardenGetActorCanvas();
if(!canvas) return;
const wr = _gardenWrapRect(wrap);
const w = wr.width || 320, h = wr.height || 320;
const dpr = window.getCanvasDpr();
const dw = Math.floor(w * dpr), dh = Math.floor(h * dpr);
if(canvas.width !== dw || canvas.height !== dh){
canvas.width = dw; canvas.height = dh;
canvas.style.width = w + 'px';
canvas.style.height = h + 'px';
}
const ctx = canvas.getContext('2d');
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
ctx.imageSmoothingEnabled = true;
ctx.imageSmoothingQuality = 'high';
ctx.clearRect(0, 0, w, h);
if(typeof _raidDrawHuman !== 'function') return;
/* 每一幀取最新的人偶尺寸（地塊尺寸改變時同步），世界比例尺也用它。 */
const CHAR_PX = (typeof window._gardenCharPx === 'number' && window._gardenCharPx > 0)
  ? window._gardenCharPx : GARDEN_CHAR_PX;
window.GARDEN_CHAR_PX = CHAR_PX;
window._gardenActorCharPx = CHAR_PX;
const SCALE = CHAR_PX / 386;
const plots = _gardenGetPlots();
const SPEED = 55 * (CHAR_PX / (typeof _gardenActorNominal === 'function' ? _gardenActorNominal(GARDEN_TILE_DESIGN_PX) : 56));
const _deadAnim = (typeof GAME_ANIMS !== 'undefined' && GAME_ANIMS.dead) ? GAME_ANIMS.dead : { frameCount:8, fps:8 };
const _deadMs = Math.round(_deadAnim.frameCount / _deadAnim.fps * 1000);
const _sortedActors = _gardenActors.slice().sort(function(a, b){ return (a.y || 0) - (b.y || 0); });
for(const a of _sortedActors){
if(!a.initialized) continue;
if(typeof a.tx !== 'number'){ a.tx = a.x || 0; a.ty = a.y || 0; }
if(typeof a.x !== 'number'){ a.x = a.tx; a.y = a.ty; }
if(typeof a._lastRenderTime !== 'number') a._lastRenderTime = now;
const dt = Math.min(0.1, (now - a._lastRenderTime) / 1000);
a._lastRenderTime = now;
const _srvRef = (state.servants || []).find(function(s){ return s.id === a.id; });
/* 倒地判定：任何一項成立即視為倒地，且不受戰鬥分支覆蓋 */
const _cu = a._combatUnit || null;
/* rev-injury-persist: 倒地狀態寫回僕人存檔（任何致死路徑都經過這裡） */
if(a.type === 'guard' && _srvRef){
const _gpNowMs = Date.now();
const _gpInjMs = (typeof GUARD_INJURY_MS === 'number' && GUARD_INJURY_MS > 0) ? GUARD_INJURY_MS : (4 * 3600 * 1000);
const _gpCuDead = !!(_cu && (_cu.alive === false || (typeof _cu.hp === 'number' && _cu.hp <= 0)));
const _gpUntil = (typeof _srvRef.injuredUntil === 'number') ? _srvRef.injuredUntil : 0;
const _gpActive = _gpUntil > _gpNowMs;
if(!_gpActive && (_gpCuDead || (typeof _srvRef.hp === 'number' && _srvRef.hp <= 0) || _srvRef._injuredDown)){
_srvRef.hp = 0;
_srvRef.injuredUntil = _gpNowMs + _gpInjMs;
if(typeof _srvRef.injuredAt !== 'number') _srvRef.injuredAt = _gpNowMs;
_srvRef._injuredDown = true;
if(typeof save === 'function') save();
} else if(_gpUntil && _gpUntil <= _gpNowMs){
delete _srvRef.injuredUntil;
delete _srvRef.injuredAt;
delete _srvRef._injuredAnimStart;
_srvRef._injuredDown = false;
_srvRef.hp = (typeof servantMaxHp === 'function') ? servantMaxHp(_srvRef) : 100;
if(typeof save === 'function') save();
} else if(_gpActive && typeof _srvRef.injuredAt !== 'number'){
_srvRef.injuredAt = _gpNowMs;
if(typeof save === 'function') save();
}
}
const _isDown = !!(a.type === 'guard' && (
(_srvRef && _srvRef.injuredUntil && _srvRef.injuredUntil > Date.now()) ||
(_srvRef && _srvRef._injuredDown) ||
(_srvRef && typeof _srvRef.hp === 'number' && _srvRef.hp <= 0) ||
(_cu && _cu.alive === false) ||
(_cu && typeof _cu.hp === 'number' && _cu.hp <= 0)
));
const _beforeMoveX = a.x, _beforeMoveY = a.y;
if(_cu&&window._raidLiveActive){
  /* 防禦中位置只屬於戰鬥單位；普通工作目標不得再拖動人偶。 */
  if(typeof _cu.x==='number')a.x=_cu.x;
  if(typeof _cu.screenY==='number')a.y=_cu.screenY;
}else if(!_isDown){
const dx = a.tx - a.x, dy = a.ty - a.y;
const dist = Math.sqrt(dx * dx + dy * dy);
if(dist > 0.5){
const _actorSpeed = (a.type === 'guard') ? SPEED * 0.3 : SPEED;
const step = Math.min(dist, _actorSpeed * dt);
a.x += (dx / dist) * step;
a.y += (dy / dist) * step;
} else { a.x = a.tx; a.y = a.ty; }
}
let animName = 'idle';
let animStart = now;
if(_isDown){
animName = 'dead';
/* rev-injury-persist: dead 幀由持久化 injuredAt 推導 → 刷新後直接停在躺平末幀，不重播倒下 */
const _gpInjAt = (_srvRef && typeof _srvRef.injuredAt === 'number') ? _srvRef.injuredAt : 0;
animStart = _gpInjAt ? (now - Math.max(0, Date.now() - _gpInjAt)) : now;
if(_srvRef) _srvRef._injuredAnimStart = animStart;
if(_cu){ _cu.animName = 'dead'; }
} else if(_cu && _cu.alive && window._raidLiveActive && typeof getUnitAnimState === 'function'){
const _as = getUnitAnimState(_cu, now);
animName = _as.name;
animStart = _as.startTime;
if(_srvRef && _srvRef._injuredAnimStart) _srvRef._injuredAnimStart = null;
} else {
const _moving = Math.hypot(a.x - _beforeMoveX, a.y - _beforeMoveY) > 0.0001;
if(_moving) animName = 'walk';
else if(a.state === 'work') animName = 'garden_work';
else animName = 'idle';
if(!a._animStart || a._animName !== animName) a._animStart = now;
animStart = a._animStart;
if(_srvRef && _srvRef._injuredAnimStart) _srvRef._injuredAnimStart = null;
}
const anim = (typeof GAME_ANIMS !== 'undefined' && GAME_ANIMS[animName]) ? GAME_ANIMS[animName] : { frameCount:1, fps:1, loop:true };
a._animName = animName;
a._animStart = animStart;
const _elapsed = Math.max(0, now - animStart);
let _f3 = Math.floor(_elapsed / (1000 / anim.fps));
if(anim.loop){ _f3 = _f3 % anim.frameCount; }
else if(_f3 > anim.frameCount - 1){ _f3 = anim.frameCount - 1; }
a._animFrame = _f3;
if(_cu){ _cu.animName = animName; _cu.animFrame = _f3; }
ctx.save();
const equipped = {};
const equippedRarity = {};
/* rev-raid-eq-src: 掃蕩期間裝備讀戰鬥單位快照，與 23 的槍口 / 開火同源。
   非戰鬥時才讀 live 塔配置。避免途中改裝造成精靈換槍但射擊仍用舊槍。 */
const _eqCu = (a.type === 'guard' && _cu && _cu.equipped) ? _cu : null;
if(_eqCu){
for(const s of ['head','top','primary','secondary']){
if(_eqCu.equipped[s]){ equipped[s] = _eqCu.equipped[s]; equippedRarity[s] = (_eqCu.equippedRarity && _eqCu.equippedRarity[s]) || '一般'; }
}
} else if(a.type === 'guard' && a.assignedPlots && a.assignedPlots.length){
const plot = plots[a.assignedPlots[0]];
if(plot && plot.type === 'tower' && plot.towerConfig && plot.towerConfig.eq){
const cfg = plot.towerConfig;
for(const s of ['head','top','primary','secondary']){
if(cfg.eq[s]){ equipped[s] = cfg.eq[s]; equippedRarity[s] = (cfg.eqRarity && cfg.eqRarity[s]) || '一般'; }
}
}
}
const wpSlot = _eqCu ? (_eqCu.weaponSlot || null) : (equipped.primary ? 'primary' : (equipped.secondary ? 'secondary' : null));
let _hasBucket = false;
if(a.type === 'farmer' && a._srv && typeof _isAssignedToCompost === 'function'){
_hasBucket = _isAssignedToCompost(a._srv);
}
let _handItem = null;
if(_hasBucket) _handItem = 'bucket';
else if(a.type === 'farmer' && a._srv && typeof _isAssignedToDistillery === 'function' && _isAssignedToDistillery(a._srv)) _handItem = 'flask';
else if(a.type === 'farmer') _handItem = 'stick';
else if(a.type === 'foreman') _handItem = 'clipboard';
if(!_isDown && Math.abs(a.tx - a.x) > 2 && !window._raidLiveActive){
a._facingLeft = (a.tx - a.x) < 0;
}
let _facingLeft = (typeof a._facingLeft === 'boolean') ? a._facingLeft : false;
/* 實時防禦戰期間，守衛必須「一直」面向當前目標：只在開火動畫期間更新會留下舊朝向，
   造成身體背向敵人、手臂反著轉過去開火。 */
if(window._raidLiveActive && a.type === 'guard' && !_isDown && _cu){
  _facingLeft = window._unitFaceTarget(_cu, _facingLeft);
}
if(_cu) _cu._facingLeft = _facingLeft;
/* 腳底固定 a.y，零上移；姿態 / 層序由 pose45 rig 裁決 */
if(window._raidLiveActive&&a.type==='guard'&&_cu&&window._raidGuardAimProjection)window._raidGuardAimProjection(_cu,SCALE);
(window.drawHumanSprite || _raidDrawHuman)(ctx, a.x, a.y, SCALE, equipped, equippedRarity, animName, a._animFrame, wpSlot, a.type, _facingLeft, _hasBucket, _handItem, null, null, a._combatUnit || a);
if(_cu && _cu.alive && window._raidLiveActive){
const _bw = 34, _bh = 4;
const _bx = a.x - _bw / 2;
/* rev-fix-guard-bars: 血條剛好在姓名條上方；其上方再補一條藍色護甲條。
   舊版把血條放到 a.y - GARDEN_CHAR_PX*1.26 - 26，明顯高於姓名條。 */
const _nameTop = a.y - CHAR_PX - 25;
const _by = _nameTop - 7;
const _ay = _by - 6;
const _armorMax = _cu.maxArmor || 0;
if(_armorMax > 0){
ctx.fillStyle = 'rgba(0,0,0,.75)';ctx.fillRect(_bx - 1, _ay - 1, _bw + 2, _bh + 2);
ctx.fillStyle = '#101a2a';ctx.fillRect(_bx, _ay, _bw, _bh);
ctx.fillStyle = '#2196f3';ctx.fillRect(_bx, _ay, _bw * Math.max(0, Math.min(1, (_cu.armor || 0) / _armorMax)), _bh);
}
ctx.fillStyle = 'rgba(0,0,0,.75)';
ctx.fillRect(_bx - 1, _by - 1, _bw + 2, _bh + 2);
ctx.fillStyle = '#1a1010';
ctx.fillRect(_bx, _by, _bw, _bh);
ctx.fillStyle = '#4caf50';
ctx.fillRect(_bx, _by, _bw * Math.max(0, _cu.hp / _cu.maxHp), _bh);
}
if(a._srv){
const _lbl = servantLabel(a._srv);
ctx.save();
ctx.font = 'bold 9px -apple-system, sans-serif';
ctx.textAlign = 'center';
ctx.textBaseline = 'bottom';
const _tw = ctx.measureText(_lbl).width;
const _by2 = _isDown ? (a.y - 22) : (a.y - CHAR_PX - 14);
ctx.fillStyle = 'rgba(0,0,0,0.72)';
ctx.fillRect(a.x - _tw/2 - 3, _by2 - 11, _tw + 6, 12);
ctx.fillStyle = '#fff';
ctx.fillText(_lbl, a.x, _by2);
ctx.restore();
}
ctx.restore();
const _showIcon = !_isDown && ((a.state === 'lazy' || a.state === 'rest') || (a.state === 'surrender' && window._raidLiveActive));
if(_showIcon){
const _statusKey = a.state === 'surrender' ? 'surrender' : 'resting';
const _statusPath = 'icons/garden/ui/' + _statusKey + '.png';
const _statusStore = window._gardenStatusPngs || (window._gardenStatusPngs = {});
let _statusImg = _statusStore[_statusKey];
if(!_statusImg){
  _statusImg = new Image();
  _statusImg.src = _statusPath + assetSuffix(_statusPath);
  _statusStore[_statusKey] = _statusImg;
}
if(_statusImg.complete && _statusImg.naturalWidth > 0){
  const _iconSize = 14;
  const _iconX = a.x + CHAR_PX * 0.40;
  const _iconY = a.y - CHAR_PX * 1.15;
  ctx.save();
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 3;
  ctx.drawImage(_statusImg, _iconX - _iconSize / 2, _iconY - _iconSize, _iconSize, _iconSize);
  ctx.restore();
}
}
}
/* 防禦戰的敵人、屍體與效果接在正常角色之後，共用同一畫布與同一幀。 */
if(window._raidLiveActive&&typeof window._raidRenderScene==='function')window._raidRenderScene(ctx,now);
}


function _gardenStartActorCanvasLoop(){
  if(_gardenActorCanvasRAF) return;
  const tick = function(){
    const p = document.getElementById('garden-page');
    if(!p || !p.classList.contains('on')){
      _gardenActorCanvasRAF = null;
      return;
    }
    /* rev-fix-timebase-unify: 用 performance.now()，和 spawnBullet 的 _fireAnimStart 一致 */
    _gardenRenderActors(_simNow());
    _gardenActorCanvasRAF = requestAnimationFrame(tick);
  };
  _gardenActorCanvasRAF = requestAnimationFrame(tick);
}


function _gardenStopActorCanvasLoop(){
  if(_gardenActorCanvasRAF){
    cancelAnimationFrame(_gardenActorCanvasRAF);
    _gardenActorCanvasRAF = null;
  }
}


function _gardenStartActorLoop(){
  if(_gardenActorTimer) clearInterval(_gardenActorTimer);
  _gardenActorTimer = setInterval(function(){
    const p = document.getElementById('garden-page');
    if(!p || !p.classList.contains('on')){
      _gardenStopActorLoop();
      return;
    }
    _gardenActorTick();
  }, 200);
}


var _gardenGeomCache = null;
if(typeof window !== 'undefined' && window.addEventListener){
  window.addEventListener('resize', function(){ _gardenGeomCache = null; _gardenTickGeometry = null; });
}
function _gardenStopActorLoop(){
  if(_gardenActorTimer){ clearInterval(_gardenActorTimer); _gardenActorTimer = null; }
  if(typeof _gardenStopActorCanvasLoop === 'function') _gardenStopActorCanvasLoop();
  const p = document.getElementById('garden-page');
  if(p){
    const layer = p.querySelector('#gp-actor-layer');
    if(layer) layer.innerHTML = '';
  }
}


function _gardenMealTick(now){
  const g = _gardenMerchantInit();
  if(typeof g.lastMealAt !== 'number'){
    g.lastMealAt = Math.floor(now / GARDEN_MEAL_INTERVAL_MS) * GARDEN_MEAL_INTERVAL_MS;
    return false;
  }
  const curHour = Math.floor(now / GARDEN_MEAL_INTERVAL_MS);
  const lastHour = Math.floor(g.lastMealAt / GARDEN_MEAL_INTERVAL_MS);
  if(curHour <= lastHour) return false;
  const meals = Math.min(curHour - lastHour, 24);
  let changed = false;
  for(let m = 0; m < meals; m++){
    if(_gardenDoOneMeal(g)) changed = true;
  }
  g.lastMealAt = curHour * GARDEN_MEAL_INTERVAL_MS;
  return changed;
}


function _gardenDoOneMeal(g){
  const _guards = (state.servants || []).filter(function(s){
    return s.type === 'guard' && s.assignedPlots && s.assignedPlots.length > 0;
  });
  for(const _gd of _guards){
    _gd.stamina = Math.max(0, (_gd.stamina || 0) - GUARD_STAMINA_DRAIN_PER_HOUR);
  }
  const servants = (state.servants || []).filter(function(s){
    return s.assignedPlots && s.assignedPlots.length > 0;
  });
  if(!servants.length) return false;
  let totalCost = 0;
  const costs = [];
  for(const s of servants){
    const policy = s.foodPolicy || 'normal';
    const base = FOOD_COST_BASE[policy] || 0;
    if(base === 0){ costs.push(0); continue; }
    const mult = RARITY_FOOD_MULT[s.rarity] || 1;
    const c = Math.round(base * mult * 10) / 10;
    costs.push(c);
    totalCost += c;
  }
  if(totalCost > 0 && g.food + 0.001 < totalCost) return false;
  let changed = false;
  for(let i = 0; i < servants.length; i++){
    const s = servants[i];
    const cost = costs[i];
    const effMax = servantEffectiveMaxStamina(s);
    if(cost === 0){
      if(s.stamina !== 0){ s.stamina = 0; changed = true; }
      s._starve = false;
      continue;
    }
    g.food -= cost;
    if(s.stamina !== effMax){ s.stamina = effMax; changed = true; }
    s._starve = false;
    changed = true;
  }
  return changed;
}


/* 後院離線報告格式化，不改變任何生產結算。 */
function _formatGardenOfflineSummary(detail, hours, overtimeNote){
  const merchant = detail.merchant || {foodBatches:0,seed:{},throw:{},ammo:{}};
  const seedCount = Object.keys(merchant.seed||{}).reduce(function(s,k){return s+merchant.seed[k].count;},0);
  const throwCount = Object.keys(merchant.throw||{}).reduce(function(s,k){return s+merchant.throw[k].count;},0);
  const ammoCount = Object.keys(merchant.ammo||{}).reduce(function(s,k){return s+merchant.ammo[k].count;},0);
  const merchantHas = merchant.foodBatches>0 || seedCount>0 || throwCount>0 || ammoCount>0;
  const parts = [];
  if(detail.harvest) parts.push('收穫 '+fmtNum(detail.harvest)+' 次');
  if(detail.plant) parts.push('種植 '+fmtNum(detail.plant)+' 次');
  if(detail.clean) parts.push('清理 '+fmtNum(detail.clean)+' 次');
  if(detail.fertilize) parts.push('施肥 '+fmtNum(detail.fertilize)+' 次');
  if(detail.leaves) parts.push(detail.leaves+' 名僕人離開');
  if(merchantHas){
    const mp=[];
    if(merchant.foodBatches>0)mp.push('{food}+'+merchant.foodBatches);
    if(seedCount)mp.push('{seed}+'+seedCount);
    if(throwCount)mp.push('{grenade}+'+throwCount);
    if(ammoCount)mp.push('{ammo}+'+ammoCount);
    parts.push('產線 '+mp.join(' '));
  }
  const liquor=Object.keys(detail.liquor||{}).reduce(function(s,k){return s+detail.liquor[k];},0);
  if(liquor)parts.push('{liquor}+'+liquor);
  const raids=detail.raids||{};
  if(raids.count){
    const rp=['防禦戰 '+raids.count+' 次'];
    if(raids.unresolved)rp.push('未決 '+raids.unresolved+' 場');
    if(raids.ammoUsed)rp.push('彈藥 '+raids.ammoUsed+' 發');
    if(raids.guardDown)rp.push('守衛倒地 '+raids.guardDown+' 名');
    if(raids.broken)rp.push('損壞地塊 '+raids.broken+' 處');
    parts.push(rp.join('，'));
  }
  const elapsedText=typeof window!=='undefined'&&typeof window._fmtElapsed==='function'?window._fmtElapsed(Number(hours||0)*3600000):Number(hours||0).toFixed(1)+' h';
  return parts.length
    ? ('離線 '+elapsedText+(overtimeNote||'')+'，後院：'+parts.join('、')+'。 點擊檢視 →')
    : ('離線 '+elapsedText+(overtimeNote||'')+'，後院無農務、產線或防禦戰結算。');
}
var _gardenOfflineReportSerial = 0;
function _updateGardenOfflineReport(detail, hours, overtimeNote){
  let report=state.garden.offlineReportDraft;
  if(!report||!report.open)report={open:true,reportId:'garden-offline-'+Date.now()+'-'+(++_gardenOfflineReportSerial),hours:0,detail:{type:'offline_garden',harvest:0,plant:0,clean:0,leaves:0,fertilize:0,crops:{},seeds:{},mats:{},liquor:{},merchant:{foodBatches:0,seed:{},throw:{},ammo:{}},raids:{count:0,wins:0,losses:0,unresolved:0,ammoUsed:0,guardDown:0,broken:0}}};
  report.hours+=hours;
  for(const key of ['harvest','plant','clean','leaves','fertilize'])report.detail[key]+=detail[key]||0;
  for(const group of ['crops','seeds','mats','liquor'])for(const key in (detail[group]||{}))report.detail[group][key]=(report.detail[group][key]||0)+detail[group][key];
  report.detail.merchant.foodBatches+=(detail.merchant&&detail.merchant.foodBatches)||0;
  for(const group of ['seed','throw','ammo'])for(const key in ((detail.merchant&&detail.merchant[group])||{})){
    const item=detail.merchant[group][key];
    if(!report.detail.merchant[group][key])report.detail.merchant[group][key]={id:item.id,rarity:item.rarity,count:0};
    report.detail.merchant[group][key].count+=item.count;
  }
  if(!report.detail.raids)report.detail.raids={count:0,wins:0,losses:0,unresolved:0,ammoUsed:0,guardDown:0,broken:0};
  for(const key of ['count','wins','losses','unresolved','ammoUsed','guardDown','broken'])report.detail.raids[key]+=((detail.raids&&detail.raids[key])||0);
  report.detail.hours=Number(report.hours||0).toFixed(1);
  const summary=_formatGardenOfflineSummary(report.detail,report.hours,overtimeNote);
  if(!state.garden.log)state.garden.log=[];
  let entry=null;
  for(let i=state.garden.log.length-1;i>=0;i--){if(state.garden.log[i].reportId===report.reportId){entry=state.garden.log[i];break;}}
  if(entry){entry.t=Date.now();entry.text=summary;entry.detail=report.detail;}
  else state.garden.log.push({t:Date.now(),text:summary,cls:'offline',detail:report.detail,reportId:report.reportId});
  if(state.garden.log.length>100)state.garden.log.splice(0,state.garden.log.length-100);
  state.garden.offlineReportDraft=report;
}
window._closeGardenOfflineReport=function(){if(state.garden&&state.garden.offlineReportDraft)state.garden.offlineReportDraft.open=false;};

/* DELETED: rev-fix-del-offline-compost *//* DELETED: rev-fix-del-offline-farmer *//* DELETED: rev-fix-del-offline-do */function _gardenOfflineSettle(now, baseTime, options){
  window._gardenOfflineSettleRunning = true;
  try {
  const g = _gardenMerchantInit();
  const raidEntries = [];
  if(typeof g.lastCompostDecayAt !== 'number' || g.lastCompostDecayAt > baseTime){
    g.lastCompostDecayAt = Math.floor(baseTime / GARDEN_MEAL_INTERVAL_MS) * GARDEN_MEAL_INTERVAL_MS;
  }
  if(now <= baseTime) return;
  const _actualHours = (now - baseTime) / 3600000;
  const _overtime = _actualHours > 8;
  const _overtimeNote = _overtime ? '（超過 8 h，僅模擬 8 h）' : '';
  baseTime = Math.max(baseTime, now - 8 * 3600 * 1000);
  const WORK_MS = (typeof GARDEN_WORK_MS === 'number') ? GARDEN_WORK_MS : 4000;
  const MAX_ITER = 30000;
  let cursor = baseTime;
  let totalHarvest = 0, totalPlant = 0, totalClean = 0, totalLeaves = 0, totalFert = 0;
  const cropsOut = {};
  const seedsOut = {};
  const matsOut = {};
  const merchantAccum = { foodBatches: 0, seed: {}, throw: {}, ammo: {} };
  function _mergeLine(key, items){
    if(key === 'food'){
      let tot = 0;
      for(const it of items) tot += it.count;
      merchantAccum.foodBatches += tot;
    } else {
      const map = merchantAccum[key];
      if(!map) return;
      for(const it of items){
        const k2 = it.id + '@' + it.rarity;
        if(!map[k2]) map[k2] = { id: it.id, rarity: it.rarity, count: 0 };
        map[k2].count += it.count;
      }
    }
  }
  const _liquorBefore = {};
  {
    const _s = _gardenStorageInit();
    for(const _k in _s){
      if(_k.indexOf('liquor@') === 0 && _s[_k] > 0){
        _liquorBefore[_k] = _s[_k];
      }
    }
  }
  let lastMealHour = Math.floor(baseTime / GARDEN_MEAL_INTERVAL_MS);
  const farmers = (state.servants || []).filter(function(s){
    return s.type === 'farmer' && s.assignedPlots && s.assignedPlots.length > 0;
  });
  const actorMap = {};
  for(const f of farmers){
    const effMax = servantEffectiveMaxStamina(f);
    actorMap[f.id] = { srv: f, stamina: Math.min(f.stamina || 0, effMax), task: null, taskEnd: 0, _hasCompost: false };
  }
  try {
    let iter = 0;
    while(cursor < now && iter < MAX_ITER){
      iter++;
      let nextT = now;
      const nextHour = (Math.floor(cursor / GARDEN_MEAL_INTERVAL_MS) + 1) * GARDEN_MEAL_INTERVAL_MS;
      if(nextHour < nextT) nextT = nextHour;
      const m = g.merchant;
      for(const lk of ['food','seed','throw','ammo']){
        const meta = _gardenMerchantLineMeta(lk);
        if(!meta) continue;
        const lv = m[meta.lvKey] || 0;
        if(lv <= 0) continue;
        const last = m[meta.lastKey] || 0;
        if(last === 0) continue;
        const nextTick = last + MERCHANT_INTERVAL_MS;
        if(nextTick > cursor && nextTick < nextT) nextT = nextTick;
      }
      for(const id in actorMap){
        const a = actorMap[id];
        if(a.task && a.taskEnd > cursor && a.taskEnd < nextT) nextT = a.taskEnd;
      }
      const plots = _gardenGetPlots();
      for(const p of plots){
        if(p && _isSoilType(p.type) && p.crop && p.crop.matureAt > cursor && p.crop.matureAt < nextT){
          nextT = p.crop.matureAt;
        }
        if(p && p.type === 'distillery' && p.enabled !== false && typeof DISTILL_PERIOD_MS === 'number'){
          const _nextDistill = (Math.floor(cursor / DISTILL_PERIOD_MS) + 1) * DISTILL_PERIOD_MS;
          if(_nextDistill > cursor && _nextDistill < nextT) nextT = _nextDistill;
        }
      }
      if(nextT <= cursor){ cursor += 1000; continue; }
      if(nextT > now) nextT = now;
      cursor = nextT;
      const curHour = Math.floor(cursor / GARDEN_MEAL_INTERVAL_MS);
      while(lastMealHour < curHour){ _gardenDoOneMeal(g); lastMealHour++; }
      if(typeof _gardenCompostDecayTick === 'function'){
        try{ _gardenCompostDecayTick(cursor); }catch(e){}
      }
      if(typeof _gardenDistilleryTick === 'function'){
        try{ _gardenDistilleryTick(cursor); }catch(e){}
      }
      if(typeof _gardenMerchantLineProcess === 'function'){
        const _oldBatch = window._merchantTickBatch;
        window._merchantTickBatch = { t: cursor, lines: {} };
        try { _gardenMerchantLineProcess('food', cursor); } catch(e){ console.warn('[offline food]', e); }
        try { _gardenMerchantLineProcess('seed', cursor); } catch(e){ console.warn('[offline seed]', e); }
        try { _gardenMerchantLineProcess('throw', cursor); } catch(e){ console.warn('[offline throw]', e); }
        try { _gardenMerchantLineProcess('ammo', cursor); } catch(e){ console.warn('[offline ammo]', e); }
        const _batch = window._merchantTickBatch;
        window._merchantTickBatch = _oldBatch || null;
        if(_batch && _batch.lines){
          for(const _k in _batch.lines){
            const _line = _batch.lines[_k];
            if(_line && _line.items && _line.items.length){ _mergeLine(_k, _line.items); }
          }
        }
      }
      for(const id in actorMap){
        const a = actorMap[id];
        if(a.task && cursor >= a.taskEnd){
          const r = _gardenFarmExecute(a.srv, a.task, cursor, a, true);
          if(r.ok){
            if(r.harvest){ totalHarvest++; if(r.cropKey) cropsOut[r.cropKey] = (cropsOut[r.cropKey] || 0) + (r.cropCount || 1); }
            if(r.plant) totalPlant++;
            if(r.clean) totalClean++;
            if(r.fertilize) totalFert++;
            if(!r.fetchCompost){
              a.stamina = Math.max(0, a.stamina - 5);
            }
            a.srv.stamina = a.stamina;
          }
          a.task = null;
        }
      }
      for(const id in actorMap){
        const a = actorMap[id];
        if(a.task) continue;
        if(a.stamina < 20){
          const foremen = (state.servants || []).filter(function(s){
            return s.type === 'foreman' && s.assignedPlots && s.assignedPlots.length > 0 && (s.stamina || 0) >= 20;
          });
          if(foremen.length){
            const effMax = servantEffectiveMaxStamina(a.srv);
            foremen[0].stamina = Math.max(0, (foremen[0].stamina || 0) - 20);
            a.stamina = Math.max(a.stamina, Math.round(effMax * 0.3));
            a.srv.stamina = a.stamina;
          }
        }
        if(a.stamina < 5) continue;
        const task = _gardenFarmFindTask(a.srv, cursor, a);
        if(task){
          const _bp2 = _gardenGetPlots()[task.plotIdx];
          if(!(_bp2 && _bp2.broken)){ a.task = task; a.taskEnd = cursor + WORK_MS; }
        }
      }
      if(cursor % GARDEN_MEAL_INTERVAL_MS < 5000){
        const lr = _gardenServantLeaveCheck(true);
        totalLeaves += lr.count || 0;
        for(const k in lr.seeds) seedsOut[k] = (seedsOut[k] || 0) + lr.seeds[k];
        for(const k in lr.mats) matsOut[k] = (matsOut[k] || 0) + lr.mats[k];
      }
      for(const _sid in actorMap){
        const _a = actorMap[_sid];
        _a.stamina = Math.min(_a.srv.stamina || 0, servantEffectiveMaxStamina(_a.srv));
      }
    }
    try {
      if(!(options&&options.skipLiveRaid)&&typeof _offlineGardenRaidSettle === 'function'){
        _offlineGardenRaidSettle(baseTime,now);
        for(const entry of window._gardenOfflineRaidResults||[])raidEntries.push(entry);
      }
    } catch(e){ console.warn('[offline raid]', e); }
  } catch(e){
    console.warn('[garden offline sim] err', e);
  }
  if(cursor < now){
    try { if(typeof _gardenDistilleryTick === 'function') _gardenDistilleryTick(now); } catch(e){}
  }
  const liquorOut = {};
  {
    const _s = _gardenStorageInit();
    for(const _k in _s){
      if(_k.indexOf('liquor@') !== 0) continue;
      const _before = _liquorBefore[_k] || 0;
      const _after = _s[_k] || 0;
      if(_after > _before) liquorOut[_k] = _after - _before;
    }
  }
  const raidSummary = {count:0,wins:0,losses:0,unresolved:0,ammoUsed:0,guardDown:0,broken:0};
  for(const entry of raidEntries){
    const s = entry.summary || {};
    raidSummary.count++; if(entry.win===true)raidSummary.wins++;else if(entry.win===false)raidSummary.losses++;else raidSummary.unresolved++;
    raidSummary.ammoUsed += s.ammoUsed || 0;
    raidSummary.guardDown += Math.max(0,(s.guardTotal||0)-(s.guardAlive||0));
    raidSummary.broken += (s.broken||[]).length;
  }
  g.lastMealAt = Math.floor(now / GARDEN_MEAL_INTERVAL_MS) * GARDEN_MEAL_INTERVAL_MS;
  /* rev-fix-offline-align-v2: 只在 lastX 落後 > 500 週期（times 會被截斷）時才對齊，避免正常情況額外生產 */
  const _mAl = g.merchant;
  if(_mAl){
    const _baseAl = now - (now % MERCHANT_INTERVAL_MS);
    const _maxSafe = 500 * MERCHANT_INTERVAL_MS;
    if(_mAl.foodLv > 0  && (now - _mAl.lastFood)  > _maxSafe) _mAl.lastFood  = _baseAl;
    if(_mAl.seedLv > 0  && (now - _mAl.lastSeed)  > _maxSafe) _mAl.lastSeed  = _baseAl;
    if(_mAl.throwLv > 0 && (now - _mAl.lastThrow) > _maxSafe) _mAl.lastThrow = _baseAl;
    if(_mAl.ammoLv > 0  && (now - _mAl.lastAmmo)  > _maxSafe) _mAl.lastAmmo  = _baseAl;
  }
  if(typeof _gardenCompostDecayTick === 'function'){ try { _gardenCompostDecayTick(now); } catch(e){} }
  /* 報告時長與實際推進的世界區間一致；截斷前的現實時長只保留在提示中。 */
  const hours = (now - baseTime) / 3600000;
  const detail = {
    type: 'offline_garden',
    hours: hours.toFixed(1),
    harvest: totalHarvest, plant: totalPlant, clean: totalClean, leaves: totalLeaves, fertilize: totalFert,
    crops: cropsOut, seeds: seedsOut, mats: matsOut, liquor: liquorOut,
    merchant: merchantAccum,
    raids: raidSummary
  };
  _updateGardenOfflineReport(detail,hours,_overtimeNote);
  try { if(typeof _gardenStorageRotCheck === "function") _gardenStorageRotCheck(); } catch(e){ console.warn("[offline rot]", e); }
  } finally {
    window._gardenOfflineSettleRunning = false;
  }
}

/* ===== 玩家手動收穫 ===== */

function _gardenGetFarmerPlots(){
  const seen = {};
  const out = [];
  for(const s of (state.servants || [])){
    if(s.type !== 'farmer') continue;
    if(!s.assignedPlots || !s.assignedPlots.length) continue;
    for(const idx of s.assignedPlots){
      if(!seen[idx]){ seen[idx] = true; out.push(idx); }
    }
  }
  return out;
}


function _gardenFarmBackgroundTick(now){
  if(!state.garden || typeof state.garden !== 'object') return;
  const p = document.getElementById('garden-page');
  if(p && p.classList.contains('on')) return;
  const farmers = (state.servants || []).filter(function(s){
    return s.type === 'farmer' && s.assignedPlots && s.assignedPlots.length > 0;
  });
  if(!farmers.length) return;
  let acted = 0;
  const foremen = (state.servants || []).filter(function(f){
    return f.type === 'foreman' && f.assignedPlots && f.assignedPlots.length > 0;
  });
  for(const srv of farmers){
    if(typeof _isAssignedToCompost === 'function' && _isAssignedToCompost(srv)) continue;
    if((srv.stamina || 0) < 20){
      for(const fm of foremen){
        if((fm.stamina || 0) < 20) continue;
        const effMax = servantEffectiveMaxStamina(srv);
        if(effMax < 1) break;
        fm.stamina = Math.max(0, (fm.stamina || 0) - 20);
        srv.stamina = Math.max(srv.stamina || 0, Math.round(effMax * 0.3));
        break;
      }
    }
    if((srv.stamina || 0) < 5) continue;
    const task = _gardenFarmFindTask(srv, now, null);
    if(!task) continue;
    /* 這是在線其他分頁的定時工作，不是離線補算；活動必須進入正常後院日誌。 */
    const r = _gardenFarmExecute(srv, task, now, null, false);
    if(r.ok){
      srv.stamina = Math.max(0, (srv.stamina || 0) - 5);
      acted++;
    }
  }
  if(acted > 0) save();
}

/* ===== 手動放飯 ===== */
