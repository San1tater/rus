
/* ============================================================
   25-boot.js — 啟動 / 路由 / 主循環 / 離線結算
   由舊 16-boot.js 重構。
   buildingTick / _offlineBuildingSettle / processCrafting → 08-state.js
   _gardenOfflineSettle → 21-garden.js
   _offlineGardenRaidSettle → 23-garden-raid.js
   _offlineExploreSettle / offlineSettle → 本文件
   ============================================================ */

let currentTab = 'explore';
let _sceneFadeTimer = null;

function _effectiveExploreRegion(){
  /* 當前選擇清單優先；舊 activeRegion 不得壓過玩家剛取消的地區。 */
  const rgs=typeof getActiveRegions==='function'?getActiveRegions():['廢棄工廠'];
  const current=state.activeRegion;
  const region=current&&rgs.indexOf(current)>=0?current:(rgs[0]||'廢棄工廠');
  state.activeRegion=region;return region;
}

async function _preloadExploreRegionRoutes(region){
  if(!window.STRATA||!STRATA.ready()||typeof region!=='string'||!region)return false;
  const key=STRATA.keyOf(region),routes=STRATA.data()[key]||[];
  if(!routes.length)return false;
  await Promise.all(routes.map(function(_,idx){return STRATA.preloadRoute(region,idx,true);}));
  return routes.every(function(_,idx){return STRATA.routeReady(region,idx);});
}

function _applySceneFadeIn(){
  ['zone1','zone2','zone3'].forEach(function(id){
    const el = document.getElementById(id);
    if(!el) return;
    el.classList.remove('scene-enter');
    void el.offsetWidth;
    el.classList.add('scene-enter');
  });
  if(_sceneFadeTimer) clearTimeout(_sceneFadeTimer);
  _sceneFadeTimer = setTimeout(function(){
    ['zone1','zone2','zone3'].forEach(function(id){
      const el = document.getElementById(id);
      if(el) el.classList.remove('scene-enter');
    });
    _sceneFadeTimer = null;
  }, 320);
}

async function renderCurrentTab(options){
  if(window.SceneFX)SceneFX.activate(currentTab);
  const scene=document.getElementById('zone1');
  if(currentTab === 'explore'){
    const region=_effectiveExploreRegion();
    await _preloadExploreRegionRoutes(region);
    const latest=_effectiveExploreRegion();
    if(latest!==region)await _preloadExploreRegionRoutes(latest);
  }
  if(currentTab === 'explore') renderExplore();
  else if(currentTab === 'combat') renderCombat();
  else if(currentTab === 'base') renderBase();
  if(scene)scene.style.visibility='';
  if(!(options&&options.resume)) _applySceneFadeIn();
}

/* ===== tab 切換 ===== */
$$('.tab').forEach(t=>{
  t.onclick = () => {
    if(window._sweepLock) return;
if(BossModule.isActive()){
      if(!confirm('戰鬥尚未結束，確定要離開嗎？')) return;
      if(window._bossSquadAbort) window._bossSquadAbort();
      BossModule.battle.active = false;
      BossModule.battle.settling = false;
      if(window.CombatFeedback && typeof window.CombatFeedback.finish === 'function') window.CombatFeedback.finish();
      BossModule.battle = null;
      if(window.BTRSupport && window.BTRSupport._suspended) window.BTRSupport._resume();
    }
    const _prevTab = currentTab;
    const _nextTab = t.dataset.tab;
    if(_prevTab === 'garden' && _nextTab !== 'garden'){
    }
    /* 關閉其他全屏頁面統一走 page-shell 註冊表：新增頁面不必再改這份清單。 */
    if(window.PageShell){
      window.PageShell.closeAllExcept(_nextTab);
    } else {
      if(typeof closeGarden === 'function') closeGarden();
      if(typeof closeGaragePage === 'function'){ closeGaragePage(); }
      if(typeof closeStationPage === 'function'){ closeStationPage(); }
      if(typeof closeControlCenter === 'function'){ closeControlCenter(); }
      if(typeof closeWorkbenchPage === 'function'){ closeWorkbenchPage(); }
    }
    currentTab = _nextTab;
    /* 所有主頁簽在路由入口統一切換特效場景；後院不走 renderCurrentTab，不能漏激活。 */
    if(window.SceneFX) SceneFX.activate(currentTab);
    if(currentTab === 'base') _regionScrollPos = 0;
    $$('.tab').forEach(x => x.classList.toggle('active', x === t));
    if(currentTab === 'garden'){
      if(typeof openGarden === 'function') openGarden();
    } else {
      renderCurrentTab();
    }
  };
});

/* ===== 主 tab 滑動切換 ===== */
function initializeMainTabSwipe(){
  const TABS = ['explore', 'combat', 'garden', 'base'];
  const host = document.body;
  let sx = 0, sy = 0, st = 0, active = false;
  host.addEventListener('touchstart', function(e){
    if(e.touches.length !== 1){ active = false; return; }
    const tgt = e.target;
    if(tgt && tgt.closest){
      /* rev-fix-workbench-swipe: 工作台 / 車站 / 車庫開啟時禁止主 tab 左右滑動切換
       * （workbench 內部有 _wkScrollBound 處理隊列橫向滾動，不能讓主 swipe 攔截後再切 tab） */
      if(tgt.closest('#joystick') || tgt.closest('#fire-btn') || tgt.closest('#heal-btn') ||
         tgt.closest('#modal-layer') || tgt.closest('#workbench-page') ||
         tgt.closest('#station-page') || tgt.closest('#garage-page') || tgt.closest('#skill-page') ||
         tgt.closest('#merchant-page')){
        active = false; return;
      }
    }
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
    st = Date.now();
    active = true;
  }, {passive: true});
  host.addEventListener('touchcancel', function(){ active = false; });
  host.addEventListener('touchend', function(e){
    if(!active) return;
    active = false;
    if(!e.changedTouches || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    const dt = Date.now() - st;
    if(dt > 800) return;
    if(Math.abs(dx) < 60) return;
    if(Math.abs(dy) > Math.abs(dx) * 0.6) return;
    if(typeof BossModule !== 'undefined' && BossModule.isActive() && !window._sweepLock) return; /* rev-sweep-ux-swipe */
    const _gp = document.getElementById('garage-page');
    if(_gp && _gp.classList.contains('on')) return;
    const _sp = document.getElementById('skill-page');
    if(_sp && _sp.classList.contains('on')) return;
    if(typeof currentTab !== 'string') return;
    if(window._sweepLock) return;
const curIdx = TABS.indexOf(currentTab);
    if(curIdx < 0) return;
    const nextIdx = dx < 0 ? curIdx + 1 : curIdx - 1;
    if(nextIdx < 0 || nextIdx >= TABS.length) return;
    e.preventDefault();
    const target = document.querySelector('.tab[data-tab="' + TABS[nextIdx] + '"]');
    if(target) target.click();
  }, {passive: false});
}
initializeMainTabSwipe();

/* ===== 每 30 s建築 tick ===== */
setInterval(function(){ if(!document.hidden) buildingTick(); }, 30000);

/* ===== 玩家面板實時刷新 ===== */
function updatePlayerStatPanel(){
  const panel = document.querySelector('#zone2 .player-stat-panel');
  if(!panel) return;
  const _f = fmtNum;
  const lv = panel.querySelector('.lv-v');
  const hpv = panel.querySelector('.hp-v');
  const hpm = panel.querySelector('.hp-m');
  const apv = panel.querySelector('.ap-v');
  const apm = panel.querySelector('.ap-m');
  if(lv) lv.textContent = 'Lv.' + state.player.level;
  if(hpv) hpv.textContent = _f(state.player.hp);
  if(hpm) hpm.textContent = '/ ' + _f(state.player.maxHp);
  if(apv) apv.textContent = _f(state.player.armor);
  if(apm) apm.textContent = '/ ' + _f(state.player.maxArmor);
}

/* ===== 主循環 ===== */
window._vehicleFrameDriven = true;
/* 探索世界更新後，由戰鬥模組的共同動畫入口讀取玩家實際世界位移。 */
window._tickHeroWalkSwitch = function(now){
  if(typeof _updatePAnim === 'function') _updatePAnim(now);
};

function heroLoop(now, fixedDt){
  if(!heroLoop._simDriving){
    heroLoop._simDriving=true;
    try {
      _advanceSimulation(now,heroLoop,'_lastTick',50,function(stepNow,stepDt){ heroLoop(stepNow,stepDt); });
    } finally { heroLoop._simDriving=false; }
    if(!window._backgroundSimulationTick)requestAnimationFrame(heroLoop);
    return;
  }
  /* 先完成本幀世界更新，再以實際位移決定動畫，最後推進幀號與繪製。 */
  /* 載具是唯一世界位移來源時，必須先完成本步，再讓探索、背景、載員與戰鬥投影。 */
  if(window.BTRSupport && BTRSupport.active && typeof BTRSupport._loop === 'function'){
    try { BTRSupport._loop(now,true); } catch(e){ console.warn('[vehicle frame]',e); }
  }
  if(typeof window._exploreTick === 'function'){
    try { window._exploreTick(now); } catch(e){ console.warn('[exploreTick]', e); }
  }
  if(typeof window._tickHeroWalkSwitch === 'function') window._tickHeroWalkSwitch(now);
  updateHeroAnim(now);
  if(window.CombatFeedback) window.CombatFeedback.tick(now);
  /* 可見的最後一步才渲染；背景補算不做無效繪製。 */
  if(_simCanRender() && currentTab === 'explore'){
    renderExploreHeroCanvas();
  }
  if(!heroLoop._lastHpCheck || now - heroLoop._lastHpCheck > 500){
    heroLoop._lastHpCheck = now;
    const _sig = state.player.hp + '|' + state.player.maxHp + '|' + state.player.armor + '|' + state.player.maxArmor + '|' + state.player.level;
    if(heroLoop._lastSig !== _sig){
      heroLoop._lastSig = _sig;
      updatePlayerStatPanel();
    }
    var _spEl = document.getElementById('speed-display');
    if(_spEl && typeof window._calcSpeedDisplay === 'function'){
      var _spText = window._calcSpeedDisplay().toFixed(1) + ' m/s';
      if(_spEl.textContent !== _spText){ _spEl.textContent = _spText; }
    }
  }
  /* 最外層統一排程，避免背景補算產生多重 rAF。 */
}
requestAnimationFrame(heroLoop);

function _backgroundWorldDue(force){
  const last = state.lastSeen || 0;
  return !!force || (last > 0 && Date.now() - last >= 60000);
}
function _settleBackgroundWorld(force){
  if(!_backgroundWorldDue(force)) return false;
  /* 背景與冷啟動離線共用同一個現有入口及其全部系統規則。 */
  offlineSettle();
  return true;
}

/* 背景時鐘只決定何時呼叫現有離線結算；不建立另一套背景產出邏輯。 */
function _runBackgroundSimulationTick(){
  if(!document.hidden || _runBackgroundSimulationTick.busy || !_backgroundWorldDue(false)) return;
  _runBackgroundSimulationTick.busy = true;
  window._backgroundSimulationTick = true;
  try { _settleBackgroundWorld(false); }
  catch(e){ console.warn('[background settlement]',e); }
  finally {
    window._backgroundSimulationTick = false;
    _runBackgroundSimulationTick.busy = false;
  }
}
function _startBackgroundSimulationClock(){
  function fallback(){
    if(window._backgroundSimulationTimer) return;
    window._backgroundSimulationTimer = setInterval(_runBackgroundSimulationTick,100);
  }
  if(typeof window.Worker === 'function' && typeof window.Blob === 'function' &&
     window.URL && typeof window.URL.createObjectURL === 'function'){
    try {
      const source = "setInterval(function(){postMessage('tick');},50);";
      const url = window.URL.createObjectURL(new window.Blob([source],{type:'text/javascript'}));
      const worker = new window.Worker(url);
      setTimeout(function(){window.URL.revokeObjectURL(url);},0);
      worker.onmessage = function(event){
        if(event.data === 'tick') _runBackgroundSimulationTick();
      };
      worker.onerror = function(){
        worker.terminate();
        if(window._backgroundSimulationWorker === worker) window._backgroundSimulationWorker = null;
        fallback();
      };
      window._backgroundSimulationWorker = worker;
      return;
    } catch(e){ console.warn('[background clock]',e); }
  }
  fallback();
}
_startBackgroundSimulationClock();

function _resetLiveSceneAfterSettlement(now){
  heroLoop._lastTick = now;
  if(window._explore) window._explore.lastTick = now;
  if(window._combat) window._combat.lastTick = now;
  if(typeof battle !== 'undefined' && battle) battle.lastTime = now;
  if(window.BTRSupport) window.BTRSupport._simLastTick = now;
  /* 進行中的後院襲擊已由同一離線襲擊規則結算，不讓舊 rAF 再補一次。 */
  if(window._raidLiveActive){
    window._raidLiveActive = false;
    if(typeof _raidCleanupAll === 'function') _raidCleanupAll();
  }
}
function _resumeLiveSimulation(){
  window._backgroundSimulationTick = true;
  try {
    _settleBackgroundWorld(true);
    _closeOfflineReportSession();
  }
  catch(e){ console.warn('[resume settlement]',e); }
  finally {
    window._backgroundSimulationTick = false;
    _resetLiveSceneAfterSettlement(performance.now());
  }
}
window._resumeLiveSimulation = _resumeLiveSimulation;

/* ===== 視窗大小 / 可見性 / 卸載 ===== */
window.addEventListener('resize', () => {
  if(currentTab === 'explore') renderExploreHeroCanvas();
  if(currentTab === 'combat' && BossModule.isActive()) {
    if(BossModule.battle) BossModule.battle.lastH = 0;
    renderBattleHeroCanvas();
    renderBossBattleCanvas();
  }
});

document.addEventListener('visibilitychange', () => {
  if(document.hidden){ save(); }
  else {
    /* 最後一個不足 60 秒的區間也由同一 offlineSettle 補齊。 */
    _resumeLiveSimulation();
    refreshPlayerStats();
    save();
    renderCurrentTab({resume:true});
  }
});
window.addEventListener('beforeunload', function(){
  if(window._backgroundSimulationWorker){
    window._backgroundSimulationWorker.terminate();
    window._backgroundSimulationWorker = null;
  }
  if(window._syncExploreWorld)window._syncExploreWorld();
  save();
});

/* ===== 初始化 ===== */
async function init(){
  const scene=document.getElementById('zone1');if(scene)scene.style.visibility='hidden';
  const loaded = load();
  if(loaded){
    const elapsed = Date.now() - (state.lastSeen || Date.now());
    if(elapsed > 60000){
      offlineSettle();
    }
    _closeOfflineReportSession();
  } else {
    state.preferences.stealthMode=true;
    invAddRaw('6kh2','一般',1);
    invAddRaw('bandage','一般',3);
    invAddRaw('ai2','一般',1);
    invAddRaw('5.45_ps','一般',30);
    invAddRaw('9x19_ap63','一般',16);
    state.player.equipped.melee='6kh2';
    state.player.equippedRarity.melee='一般';
    invRemove('6kh2','一般',1);
    state.player.equipped.backpack='bplarge';
    state.player.equippedRarity.backpack='傳奇';
    pushLog('<span class="pl">玩家</span> 在廢土中醒來，身上只有一把 <span class="r-一般">6Kh2 刺刀</span> 和一個 <span class="r-傳奇">探險背包</span>。',[],'explore');
  }
  refreshPlayerStats();
  if(state.player.hp <= 0) state.player.hp = state.player.maxHp;
  state.player.armor = Math.min(state.player.armor || 0, state.player.maxArmor);
  /* 每次頁面初始化才從已選池抽取；切頁與回到前頁不再重抽。 */
  const _pool = (typeof getActiveRegions==='function') ? getActiveRegions() : ['廢棄工廠'];
  if(_pool.length) state.activeRegion = _pool[Math.floor(Math.random()*_pool.length)];
  _effectiveExploreRegion();
  save();
  if(window.AssetStore)await window.AssetStore.ready;
  if(window.preloadHealingIcons)await window.preloadHealingIcons();
  if(typeof state.activeRegion==='string')await _preloadExploreRegionRoutes(state.activeRegion);
  await renderCurrentTab();
  /* 先同步完整 PNG 目錄，再解碼首屏群組；收集過程本身不建立 Image。 */
  setTimeout(async function(){
    try{
      if(window.AssetStore){
        await window.AssetStore.ready;
        if(typeof preloadStaticAssets === 'function'){
          preloadStaticAssets(null, function(path){ window.AssetStore.observe(path); });
        }
        const version = window.AssetStore.sourceManifest().version;
        const status = await window.AssetStore.status();
        const canCache = !!(window.AssetStore.supported && navigator.serviceWorker.controller);
        const key = 'wasteland-assets-preload-version';
        const shouldWarm = !!(canCache && (localStorage.getItem(key) !== version || status.version !== version));
        window.__assetWarm = shouldWarm;
        if(shouldWarm){
          window.AssetStore.fullReady = window.AssetStore.installSources();
          const result = await window.AssetStore.fullReady;
          if(result && result.ok){
            localStorage.setItem(key, version);
            if(typeof preloadStaticAssets === 'function') preloadStaticAssets(['items','servants']);
            if(typeof preloadEnemyEquipmentIcons === 'function') preloadEnemyEquipmentIcons();
          }
        }
        if(canCache) window.AssetStore.autoSync = true;
      }
    }catch(e){
      console.warn('[assets] 靜態資源預載失敗', e);
    }
  }, 100);
  setTimeout(function(){
    try{
      if(typeof preloadExploreBackgrounds === 'function'){
        preloadExploreBackgrounds();
      }
    }catch(e){ console.warn('[assets] 背景預載失敗', e); }
  }, 800);
  setTimeout(async ()=>{
    const changed = await probeAssetVersion();
    if(changed){
      renderCurrentTab();
      try{ if(typeof preloadExploreBackgrounds === 'function') preloadExploreBackgrounds(); }catch(e){}
    }
  }, 500);
}


init();

/* ===== 全局點擊物品詳情 ===== */
document.addEventListener('click', e => {
  const t = e.target.closest('.itm');
  if(t && t.dataset.iid) openItemDetail(t.dataset.iid, t.dataset.irar);
});

/* rev-fix-img-drag: 阻止所有 <img> 被拖动（HTML 原生 draggable 行为） */
document.addEventListener('dragstart', function(e){
  if(e.target && e.target.tagName === 'IMG') e.preventDefault();
}, false);

/* ===== 全局暴露 ===== */
window.WastelandGame = {
  VERSION,
  get state(){ return state; },
  save,
  renderCurrentTab,
  addProf,
  offlineSettle,
  getMeleeHits,
  getOrCreateNamedItem,
  BossModule,
  probeAssetVersion,
  get assetVersion(){ return ASSET_VERSION; }
};

/* ===== 離線探索結算 ===== */
/* 以現有探索開戰計畫及主戰鬥核心結算；不再用戰力分數抽勝敗。 */
function _simulateOfflineCombatEvent(ev, first){
  const plan = typeof _startCombat === 'function' ? _startCombat(ev,first,{planOnly:true}) : null;
  if(!plan || !plan.enemies || !plan.enemies.length) return {win:null,unresolved:true,steps:0,session:null};
  const start = _simNow();
  const c = _createCombatSession({sceneType:plan.sceneType,firstSide:first,allies:plan.allies,enemies:plan.enemies,headless:true});
  for(const unit of c.allies.concat(c.enemies)) unit._nextFireAt = 0;
  c.lastTick = start;
  let outcome = null, steps = 0;
  _advanceSimulation(start+300000,c,'lastTick',50,function(now,dt){
    steps++;
    _advanceCombatCore(c,dt,now);
    if(!c.enemies.some(function(e){return e.hp > 0;})){outcome = true; return false;}
    const player = c.allies[0];
    if(!player || player.hp <= 0){outcome = false; return false;}
    return true;
  },6000);
  c.active = false;
  return {win:outcome,unresolved:outcome===null,steps:steps,session:c};
}

function _offlineExploreSettle(now, baseTime){
  var region = state.activeRegion || ((typeof getActiveRegions === 'function') ? getActiveRegions()[0] : '廢棄工廠');
  if(!region || !REGIONS[region]) return null;
  var R = REGIONS[region];
  var requestedMs = Math.max(0,now-baseTime);
  var elapsedMs = Math.min(requestedMs,8*3600*1000);
  if(elapsedMs < 60000) return null;
  var walkSpeed = 1.4;
  var totalDist = (elapsedMs / 1000) * walkSpeed;
  var avgInterval = 24.5;
  var uncappedEvents = Math.floor(totalDist/avgInterval);
  var totalEvents = uncappedEvents;
  var MAX_EVENTS = 300;
  if(totalEvents > MAX_EVENTS) totalEvents = MAX_EVENTS;
  if(totalEvents <= 0) return null;
  var regionTier = region.endsWith('II') ? 2 : 1;
  var wins = 0, losses = 0, unresolved = 0;
var _sealsGot = {};
  var offlineServantGained = null;
  var offlineServants = [];
  var allLoot = {};
  var searchCount = 0;
  var stealthCount = 0;
  var emptyCount = 0;
  var _lootAdd = function(loot){
    for(var li = 0; li < loot.length; li++){
      if(!loot[li] || !loot[li].id) continue;
      var k = loot[li].id + '@' + loot[li].rarity;
      if(!allLoot[k]) allLoot[k] = { id: loot[li].id, rarity: loot[li].rarity, count: 0 };
      allLoot[k].count += loot[li].count;
    }
  };
  var processedEvents = 0;
  for(var i = 0; i < totalEvents; i++){
    processedEvents++;
    var r = Math.random();
    if(r < 0.60){
      if(window._isStealthMode && window._isStealthMode()){
        stealthCount++;
        _stealthToll({_stealthTollDone:false});
        continue;
      }
      var n=(window._enemyCountForRegion?window._enemyCountForRegion(region):(1+Math.floor(Math.random()*3)));
      var eventEnemies = [];
      for(var ei = 0; ei < n; ei++){
        var eid = pick(R.enemies);
        var inst = (typeof generateEnemyInstance === 'function') ? generateEnemyInstance(eid,regionTier,(R&&R.enemyHpMult)||1,region) : null;
        if(inst) eventEnemies.push(inst);
      }
      if(!eventEnemies.length) continue;
      const ex = window._explore || {worldX:0};
      const combatEvent = {type:'combat',content:eventEnemies,worldX:(ex.worldX||0)+10,cleared:false};
      const outcome = _simulateOfflineCombatEvent(combatEvent,Math.random()<0.5?'player':'enemy');
      if(outcome.win === true){
        wins++;
        /* 彈藥已由共用射擊核心按實際擊發扣除，不再另扣估算量。 */
        if(Math.random() < 0.02 && typeof grantRandomServant === 'function'){
          var _srv = grantRandomServant();
          if(_srv){
            offlineServants.push(_srv);
            if(!offlineServantGained) offlineServantGained = _srv;
          }
        }
        if(R.seal && R.sealRate && Math.random() < R.sealRate){
          state.seals[R.seal] = Math.max(0,parseInt(state.seals[R.seal]||0,10))+1;
          _sealsGot[R.seal] = (_sealsGot[R.seal]||0)+1;
        }
        for(const enemy of eventEnemies){
          if(enemy.hp > 0) continue;
          _lootAdd(typeof rollEnemyLoot === 'function' ? rollEnemyLoot(enemy) : []);
        }
      } else if(outcome.win === false){ losses++; break; }
      else { unresolved++; break; }
    } else if(r < 0.85){
      /* rev-fix-offline-search: 與在線一致，1~3 種 */
      searchCount++;
      var _nSearch = 1 + Math.floor(Math.random() * 3);
      for(var _si = 0; _si < _nSearch; _si++){
        var drop = (typeof rollRegionDrop === 'function') ? rollRegionDrop(region) : null;
        if(drop){
          var cnt = 1 + Math.floor(Math.random() * 3);
          _lootAdd([{ id: drop.id, rarity: drop.rarity, count: cnt }]);
        }
      }
    } else {
      emptyCount++;
    }
  }
  var items = [];
  for(var k in allLoot){
    var it = allLoot[k];
    invAdd(it.id, it.rarity, it.count);
    items.push(it);
  }
  var exp = wins * 3;
  if(exp > 0 && typeof addExp === 'function'){
    try{ addExp(exp); }catch(e){}
  }
  var result = {
    region: region,
    elapsedMs:elapsedMs,
    requestedMs:requestedMs,
    simulatedMs:elapsedMs,
    uncappedEvents:uncappedEvents,
    cappedByTime:requestedMs>elapsedMs&&processedEvents>=totalEvents,
    cappedByEvents:uncappedEvents>totalEvents&&processedEvents>=totalEvents,
    eventLimit:MAX_EVENTS,
    totalDist:Math.round(Math.min(totalDist,processedEvents*avgInterval)),
    totalEvents:processedEvents,
    plannedEvents:totalEvents,
    wins: wins,
    losses: losses,
    unresolved:unresolved,
    searchCount:searchCount,
    stealthCount:stealthCount,
    emptyCount: emptyCount,
    items: items,
    exp: exp,
    servant:offlineServantGained,
    servants:offlineServants,
seals: _sealsGot
  };
  /* 保留現行第二次信物判定及其隨機順序，只移除執行期函數覆蓋。 */
  try{
    if(result.wins > 0 && R.seal && R.sealRate > 0){
      var extraGot = 0;
      for(var extraIndex = 0; extraIndex < result.wins; extraIndex++){
        if(Math.random() < R.sealRate) extraGot++;
      }
      if(extraGot > 0){
        state.seals[R.seal] = Math.max(0, parseInt(state.seals[R.seal] || 0, 10)) + extraGot;
        result.seals = extraGot;
        result.extraSealInfo = { name:(R.name || result.region), count:extraGot };
      }
    }
  }catch(e){ console.warn('[offline seal]', e); }
  return result;
}

/* 離線報告格式化；只處理呈現，不參與任何結算。 */
function _formatOfflineSummary(elapsed, buildingResults, exploreResult, overtime){
  var summary = '離線 ' + (typeof window !== 'undefined' && typeof window._fmtElapsed === 'function' ? window._fmtElapsed(elapsed) : (elapsed/3600000).toFixed(1)+' h') + '。';
  if(buildingResults.radioCount > 0 || buildingResults.armoryCount > 0){
    var parts = [];
    if(buildingResults.radioCount > 0) parts.push('無線電×' + fmtNum(buildingResults.radioCount));
    if(buildingResults.armoryCount > 0) parts.push('軍械庫×' + fmtNum(buildingResults.armoryCount));
    summary += ' 建築產出：' + parts.join('、') + '。';
  }
  if(exploreResult && exploreResult.totalEvents > 0){
    var ep = [];
    if(exploreResult.wins + exploreResult.losses > 0) ep.push('戰 ' + fmtNum(exploreResult.wins) + '勝/' + fmtNum(exploreResult.losses) + '敗');
    if(exploreResult.unresolved > 0) ep.push('未決 ' + fmtNum(exploreResult.unresolved) + ' 次');
    if(exploreResult.searchCount > 0) ep.push('搜 ' + fmtNum(exploreResult.searchCount) + ' 次');
    if(exploreResult.stealthCount > 0) ep.push('潛行通過 ' + fmtNum(exploreResult.stealthCount) + ' 次');
    if(exploreResult.emptyCount > 0) ep.push('無發現 ' + fmtNum(exploreResult.emptyCount) + ' 次');
    if(exploreResult.items.length > 0){
      var count = 0;
      for(var i = 0; i < exploreResult.items.length; i++) count += exploreResult.items[i].count;
      ep.push('獲 ' + fmtNum(count) + ' 件');
    }
    if(exploreResult.exp > 0) ep.push('經驗 +' + fmtNum(exploreResult.exp));
    if(exploreResult.seals){
      var regionName = (typeof REGIONS !== 'undefined' && REGIONS[exploreResult.region]) ? REGIONS[exploreResult.region].name : exploreResult.region;
      for(var key in exploreResult.seals) ep.push('<b class="win">' + regionName + ' 信物 ×' + fmtNum(exploreResult.seals[key]) + '</b>');
    }
    var recruited = exploreResult.servants && exploreResult.servants.length ? exploreResult.servants : (exploreResult.servant ? [exploreResult.servant] : []);
    if(recruited.length === 1){
      var srv = recruited[0];
      var def = (typeof SERVANT_TYPES !== 'undefined' && SERVANT_TYPES[srv.type]) ? SERVANT_TYPES[srv.type] : null;
      ep.push('招募了 <b class="r-' + srv.rarity + '">' + (def ? def.name : '僕人') + '</b>');
    } else if(recruited.length > 1) ep.push('招募僕人 ×'+fmtNum(recruited.length));
    if(ep.length) summary += ' ' + exploreResult.region + '：' + ep.join(' · ') + '。';
  }
  if(!buildingResults.radioCount && !buildingResults.armoryCount && (!exploreResult || !exploreResult.totalEvents)) summary += ' 無探索或建築結算產出。';
  if(exploreResult && exploreResult.cappedByTime) summary += '（探索按 8 小時上限結算）';
  if(exploreResult && exploreResult.cappedByEvents) summary += '（探索按 300 次事件上限結算）';
  return summary;
}
let _offlineReportSerial = 0;
function _updateOfflineReport(baseTime, now, buildingResults, exploreResult){
  var report = state.offlineReportDraft;
  if(!report || !report.open){
    report = {open:true,reportId:'offline-'+now+'-'+(++_offlineReportSerial),startedAt:baseTime,endedAt:now,buildingResults:{radioCount:0,armoryCount:0},exploreResult:null,extraSealInfo:null};
  }
  report.endedAt = now;
  report.buildingResults.radioCount += buildingResults.radioCount || 0;
  report.buildingResults.armoryCount += buildingResults.armoryCount || 0;
  if(exploreResult){
    if(!report.exploreResult) report.exploreResult = {region:exploreResult.region,totalDist:0,totalEvents:0,wins:0,losses:0,unresolved:0,searchCount:0,stealthCount:0,emptyCount:0,items:[],exp:0,servant:null,servants:[],seals:{},requestedMs:0,simulatedMs:0,uncappedEvents:0,cappedByTime:false,cappedByEvents:false,eventLimit:300};
    var out = report.exploreResult;
    out.region = exploreResult.region || out.region;
    for(var key of ['totalDist','totalEvents','wins','losses','unresolved','searchCount','stealthCount','emptyCount','exp','requestedMs','simulatedMs','uncappedEvents']) out[key] = (out[key]||0) + (exploreResult[key]||0);
    out.cappedByTime = !!(out.cappedByTime || exploreResult.cappedByTime);
    out.cappedByEvents = !!(out.cappedByEvents || exploreResult.cappedByEvents);
    out.eventLimit = exploreResult.eventLimit || out.eventLimit || 300;
    var items = {};
    for(var i = 0; i < out.items.length; i++) items[out.items[i].id+'@'+out.items[i].rarity] = out.items[i];
    for(var j = 0; j < (exploreResult.items||[]).length; j++){
      var item = exploreResult.items[j], itemKey = item.id+'@'+item.rarity;
      if(!items[itemKey]) items[itemKey] = {id:item.id,rarity:item.rarity,count:0};
      items[itemKey].count += item.count;
    }
    out.items = Object.keys(items).map(function(key){return items[key];});
    for(var seal in (exploreResult.seals||{})) out.seals[seal] = (out.seals[seal]||0) + exploreResult.seals[seal];
    var gained = exploreResult.servants && exploreResult.servants.length ? exploreResult.servants : (exploreResult.servant ? [exploreResult.servant] : []);
    if(!Array.isArray(out.servants)) out.servants = [];
    for(const srv of gained){out.servants.push(srv);out.servant=srv;}
    if(exploreResult.extraSealInfo){
      if(!report.extraSealInfo) report.extraSealInfo = {name:exploreResult.extraSealInfo.name,count:0};
      report.extraSealInfo.count += exploreResult.extraSealInfo.count || 0;
    }
  }
  var elapsed = Math.max(0, report.endedAt - report.startedAt);
  var html = '<b style="color:#4a90d9">[離線摘要]</b> ' + _formatOfflineSummary(elapsed,report.buildingResults,report.exploreResult,elapsed > 8*3600*1000);
  if(report.extraSealInfo) html += ' <span class="win">獲得 ' + report.extraSealInfo.name + ' 信物 ×' + fmtNum(report.extraSealInfo.count) + '</span>';
  var entry = null;
  for(var li = state.logs.length - 1; li >= 0; li--){if(state.logs[li].reportId === report.reportId){entry = state.logs[li];break;}}
  var reportItems = report.exploreResult ? report.exploreResult.items : [];
  if(entry){entry.t = Date.now();entry.html = html;entry.items = reportItems;}
  else {
    pushLog(html,reportItems,'offline',{scene:'explore',reportId:report.reportId});
    if(state.logs.length) state.logs[state.logs.length-1].reportId = report.reportId;
  }
  state.offlineReportDraft = report;
}
function _closeOfflineReportSession(){
  if(state.offlineReportDraft) state.offlineReportDraft.open = false;
  if(typeof window._closeGardenOfflineReport === 'function') window._closeGardenOfflineReport();
}

/* ===== 離線結算總調度 ===== */
function offlineSettle(){
  var now = Date.now();
  var lastLogTime = state.logs.length ? state.logs[state.logs.length-1].t : 0;
  var baseTime = Math.max(state.lastSeen || 0, lastLogTime);
  var elapsed = now - baseTime;
  if(elapsed <= 0){ state.lastSeen = now; return 0; }
  var buildingResults = { radioCount: 0, armoryCount: 0 };
  try {
    if(typeof _offlineBuildingSettle === 'function') buildingResults = _offlineBuildingSettle(now, baseTime);
  } catch(e){ console.warn('[offline] building', e); }
  if(typeof _gardenOfflineSettle === 'function'){
    try{ _gardenOfflineSettle(now, baseTime); }catch(e){ console.warn('[offline] garden', e); }
  }
  var exploreResult = null;
  try { exploreResult = _offlineExploreSettle(now, baseTime); }
  catch(e){ console.warn('[offline] explore', e); }
  _updateOfflineReport(baseTime,now,buildingResults,exploreResult);
  state.lastSeen = now;
  save();
  return 0;
}


