
/* ============================================================
   25-boot.js — 啟動 / 路由 / 主循環 / 離線結算
   由舊 16-boot.js 重構。
   buildingTick / _offlineBuildingSettle / processCrafting → 08-state.js
   _gardenOfflineSettle → 21-garden.js
   _offlineGardenRaidSettle → 23-garden-raid.js
   _offlineExploreSettle / offlineSettle → 本文件
   ============================================================ */

let currentTab = 'explore';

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

async function renderCurrentTab(options){
  if(window.SceneFX)SceneFX.activate(currentTab);
  const scene=document.getElementById('zone1');
  const resume=!!(options&&options.resume);
  if(currentTab === 'explore') renderExplore();
  else if(currentTab === 'combat') renderCombat();
  else if(currentTab === 'base') renderBase();
  if(scene)scene.style.visibility='';
  /* 預載只負責補資源；STRATA 的 onload 會自行令快取失效，不在這裡重複渲染。 */
  if(currentTab === 'explore'){
    _preloadExploreRegionRoutes(_effectiveExploreRegion()).catch(function(e){ console.warn('[resume assets]',e); });
  }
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

/* 真正的離線恢復不延續先前打開的功能頁或彈窗；世界保留，觀測入口回到探索。 */
function _resetOfflineView(){
  if(window.PageShell)window.PageShell.closeAllExcept('explore');
  else{
    if(typeof closeGarden==='function')closeGarden();
    if(typeof closeGaragePage==='function')closeGaragePage();
    if(typeof closeStationPage==='function')closeStationPage();
    if(typeof closeControlCenter==='function')closeControlCenter();
    if(typeof closeWorkbenchPage==='function')closeWorkbenchPage();
  }
  if(typeof closeModal==='function')closeModal();
  currentTab='explore';
  $$('.tab').forEach(function(x){x.classList.toggle('active',x.dataset.tab==='explore');});
}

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
/* rAF 可能在背景中永久停止；用唯一待處理幀保證前景可重新啟動且不會叠成多條循環。 */
let _heroFramePending = false;
function _scheduleHeroFrame(){
  if(_heroFramePending || document.hidden || window._backgroundSimulationTick) return;
  _heroFramePending = true;
  requestAnimationFrame(function(now){
    _heroFramePending = false;
    if(!document.hidden && !window._backgroundSimulationTick) heroLoop(now);
  });
}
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
    if(!window._backgroundSimulationTick)_scheduleHeroFrame();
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
  /* 可見即時世界持續校準世界時鐘；失焦但仍在分屏運行不是離線。
     存檔按 5 秒節流，只保存進度，不讓保存動作反過來決定是否離線。 */
  if(!document.hidden&&!window._offlineSettlementActive&&!window._backgroundSimulationTick){
    const wallNow=Date.now();state.lastSeen=wallNow;
    if(!heroLoop._lastPersistAt)heroLoop._lastPersistAt=wallNow;
    if(wallNow-heroLoop._lastPersistAt>=5000){heroLoop._lastPersistAt=wallNow;save();}
  }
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
_scheduleHeroFrame();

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
}
function _resumeLiveSimulation(){
  /* 聚焦事件本身不是一段離線時間；至少跨過 1 秒才需要世界等效結算。 */
  const shouldSettle=Date.now()-Math.max(0,state.lastSeen||0)>=1000;
  let settled=false;
  window._backgroundSimulationTick = true;
  try {
    if(shouldSettle)settled=_settleBackgroundWorld(true);
    /* 進行中的後院戰鬥由它自己的固定步長入口補到現在；不可只刪除視覺與會話。 */
    if(window._raidLiveActive && typeof window._raidLiveTick === 'function') window._raidLiveTick(performance.now());
    _closeOfflineReportSession();
  }
  catch(e){ console.warn('[resume settlement]',e); }
  finally {
    window._backgroundSimulationTick = false;
    /* 有補算才重置時鐘；短事件由即時固定步長自然接手，不製造額外停頓。 */
    if(settled)_resetLiveSceneAfterSettlement(performance.now());
    _scheduleHeroFrame();
  }
  return settled;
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

/* 可見性、聚焦與 BFCache 還原共用一次微任務恢復；連續事件不重複結算或重建。 */
let _foregroundRecoveryQueued = false;
function _recoverForeground(){
  if(document.hidden || _foregroundRecoveryQueued) return;
  _foregroundRecoveryQueued = true;
  Promise.resolve().then(function(){
    _foregroundRecoveryQueued = false;
    if(document.hidden) return;
    /* 最後一個不足 60 秒的區間也由同一 offlineSettle 補齊。 */
    const settled=_resumeLiveSimulation();
    if(settled){_resetOfflineView();renderCurrentTab({resume:true});}
    refreshPlayerStats();
    save();
    /* 前景頁面與畫布仍在原 DOM 中；由主循環直接畫當前世界，不重建目前分頁。 */
    _restoreSupportWorldState();
  }).catch(function(e){ console.warn('[foreground recovery]',e); });
}
document.addEventListener('visibilitychange',function(){
  if(document.hidden) save();
  else _recoverForeground();
});
window.addEventListener('focus',_recoverForeground);
window.addEventListener('pageshow',function(){_startBackgroundSimulationClock();_recoverForeground();});
function _persistPageExit(){
  if(window._backgroundSimulationWorker){
    window._backgroundSimulationWorker.terminate();
    window._backgroundSimulationWorker = null;
  }
  save();
}
window.addEventListener('beforeunload',_persistPageExit);
window.addEventListener('pagehide',_persistPageExit);

/* ===== 初始化 ===== */
async function init(){
  const scene=document.getElementById('zone1');if(scene)scene.style.visibility='hidden';
  const restoreFreshPlayer=function(){state.player.hp=state.player.maxHp;state.player.armor=state.player.maxArmor;state.player.deadUntil=0;};
  const loaded = load();
  let pendingOfflineBase=null;
  if(loaded){
    const elapsed = Date.now() - (state.lastSeen || Date.now());
    if(state.offlineWorldJob || elapsed > 1000){
      /* 保留世界時鐘，首屏先顯示；等效結算在獨立排程提交，不阻塞首個畫面。 */
      pendingOfflineBase=state.lastSeen||Date.now();
      delete state.offlineWorldJob;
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
  /* 冷啟動是全新的本局探索：生命／護甲恢復，舊本局世界不帶入。
     地區與路線都從目前已選地圖池重新隨機；庫存、解鎖與其他長期狀態不變。 */
  restoreFreshPlayer();
  delete state.explore;
  refreshPlayerStats();
  const _pool = (typeof getActiveRegions==='function')?getActiveRegions():['廢棄工廠'];
  const _freshPool=_pool.length?_pool:['廢棄工廠'];
  state.activeRegion = _freshPool[Math.floor(Math.random()*_freshPool.length)];
  _effectiveExploreRegion();
  save();
  /* 先建立首屏三區；AssetStore、治療圖標與地圖資源全部在顯示後補齊。 */
  await renderCurrentTab();
  if(pendingOfflineBase!==null){
    const base=pendingOfflineBase;pendingOfflineBase=null;
    setTimeout(function(){
      offlineSettle(Date.now(),base);
      /* 即使冷啟動帶有離線補算，本局仍以明確的滿狀態開始。 */
      restoreFreshPlayer();
      _closeOfflineReportSession();
      _resetOfflineView();
      renderCurrentTab({resume:true});
    },0);
  }
  _restoreSupportWorldState();
  if(window.AssetStore)await window.AssetStore.ready;
  if(window.preloadHealingIcons)await window.preloadHealingIcons();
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


/* 啟動入口統一放在檔尾：離線報告狀態、世界結算與全局介面必須先完成初始化。 */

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
/* 載具／載員支援以絕對世界截止時間保存，離線不延長。 */
window._captureSupportWorldState = function(){
  const b=window.BTRSupport;
  /* 等效結算寫入的是目前世界狀態，保存時不可再用舊前景快照覆蓋。 */
  if(window._offlineSettlementActive || !b||!b.active)return;
  const vid=b.vehicleId||'btr80',total=((VEHICLES[vid]&&VEHICLES[vid].supportDuration)||30)*1000;
  let elapsed=0;
  if(b.phase==='support')elapsed=Math.max(0,_simNow()-(b._phaseStartedAt||_simNow()));
  else if(['lift','exit','leave','wreck','wreckPause'].indexOf(b.phase)>=0)elapsed=total;
  state.support={vehicleId:vid,endsAt:Date.now()+Math.max(0,total-elapsed),hp:window._combat&&window._combat.sceneType==='vehicle'&&window._combat.allies[0]?window._combat.allies[0].hp:((VEHICLES[vid]&&VEHICLES[vid].hp)||500),killCount:b.killCount||0,kills:b.kills||{},loot:b.loot||[],weaponKills:b.weaponKills||{},reported:!!b._supportReported,
    muzzles:(b.muzzles||[]).map(function(m){return{weaponId:m.weaponId,current:m.magazine&&typeof m.magazine.current==='number'?m.magazine.current:0};})};
};
function _finishOfflineSupport(){
  const support=state.support;if(!support)return;
  const b=window.BTRSupport;
  if(b&&b.active){
    b.killCount=support.killCount||b.killCount||0;b.kills=support.kills||b.kills||{};b.loot=support.loot||b.loot||[];b.weaponKills=support.weaponKills||b.weaponKills||{};
    try{b._finishSupportAndLog();}catch(e){}
    try{b._cleanup();}catch(e){}
    b.active=false;b.phase=null;
  }else if(!support.reported&&typeof pushLog==='function')pushLog('<span class="pl">'+((VEHICLES[support.vehicleId]&&VEHICLES[support.vehicleId].name)||'載具')+'</span> 支援結束',[],'explore',{scene:window._combatLogScene?window._combatLogScene(window._combat):'explore'});
  if(window._explore&&_explore.passengersFollowing&&_explore.passengersFollowing.length&&typeof _evac==='function'){try{_evac();}catch(e){}}
  state.support=null;
}
function _restoreSupportWorldState(){
  const support=state.support;if(!support)return;
  if(Date.now()>=(support.endsAt||0)){_finishOfflineSupport();return;}
  const b=window.BTRSupport;if(!b)return;
  if(!b.active){
    b.start(support.vehicleId);
    const now=_simNow(),total=((VEHICLES[support.vehicleId]&&VEHICLES[support.vehicleId].supportDuration)||30)*1000,remaining=Math.max(0,support.endsAt-Date.now());
    b._setPhase('support',now);b._phaseStartedAt=now-Math.max(0,total-remaining);
  }
  b.killCount=support.killCount||0;b.kills=support.kills||{};b.loot=support.loot||[];b.weaponKills=support.weaponKills||{};
  for(const saved of support.muzzles||[]){
    const m=(b.muzzles||[]).find(function(x){return x.weaponId===saved.weaponId;});
    if(m&&m.magazine&&typeof saved.current==='number')m.magazine.current=saved.current;
  }
}

/* 離線使用真實地圖與粗粒度戰鬥；簡化呈現，不省略 HP／資源因果。
   世界按事件與實際可用時間前進，不用固定步數或 60 秒截斷冒充世界停止。 */
const _offlineWeaponCache = new WeakMap();
function _offlineParty(ex,worldNow){
  const party = [state.player];
  state.player.isPlayer = true;
  state.player.worldX = ex.worldX;
  for(const item of ex.passengersFollowing || []){
    const srv = item && item.srv, p = item && item.p;
    if(!srv || item._retreating || (srv.injuredUntil && srv.injuredUntil>worldNow) || (typeof srv.hp==='number'&&srv.hp<=0)) continue;
    const eq = typeof window._passengerEq==='function' ? window._passengerEq(srv.id,p||{}) : {};
    const def = eq.primaryWeapon ? itemDef(eq.primaryWeapon) : null;
    let armor = 0;
    for(const slot of ['helmet','body']){
      const id=eq[slot];if(id)armor+=equipArmorValue(id,slot==='helmet'?(eq.helmetRarity||'一般'):(eq.bodyRarity||'一般'));
    }
    party.push({isPassenger:true,srv:srv,hp:typeof srv.hp==='number'?srv.hp:servantMaxHp(srv),maxHp:servantMaxHp(srv),armor:armor,maxArmor:armor,worldX:typeof item.worldX==='number'?item.worldX:ex.worldX,
      weapon:def?{id:eq.primaryWeapon,def:def,rarity:eq.primaryWeaponRarity||'一般',slot:'primary'}:null,
      equipData:{head:eq.helmet||null,top:eq.body||null},ammoPouch:p&&p.ammoPouch||null,_publicPool:[],_follow:item});
  }
  const support=state.support,damage=support&&state.vehicleDamage&&state.vehicleDamage[support.vehicleId];
  if(support&&support.endsAt>worldNow&&!(damage&&damage.destroyed)){
    const vid=support.vehicleId,currentHp=typeof support.hp==='number'?support.hp:((VEHICLES[vid]&&VEHICLES[vid].hp)||500);
    party.push({isSupport:true,isVehicle:true,isPassenger:true,vehicleId:vid,support:support,hp:currentHp,maxHp:currentHp,armor:0,worldX:ex.worldX});
  }
  return party;
}
function _offlineWeapon(unit){
  if(unit.isSupport){
    for(const m of unit.support.muzzles||[]){
      if(!(m.current>0))continue;
      if(typeof window._isVehicleWeaponUsable==='function'&&!window._isVehicleWeaponUsable(m.weaponId,unit.vehicleId))continue;
      const stats=VEHICLE_WEAPON_STATS[m.weaponId],profile=MUZZLE_PROFILES[m.weaponId]||MUZZLE_PROFILES.default;
      if(!stats)continue;
      return{id:m.weaponId,def:{dmg:stats.dmg,penMM:stats.penMM,rpm:60000/Math.max(1,profile.intervalMs||100),slot:'primary',type:'機槍'},rarity:'一般',support:true,source:m};
    }
    return null;
  }
  if(unit.hasRPG && unit.rpgAmmo>0 && unit.rpgWeaponId && WEAPONS[unit.rpgWeaponId]) return {id:unit.rpgWeaponId,def:WEAPONS[unit.rpgWeaponId],rarity:unit.rpgRarity||unit.rarity||'一般',slot:'rpg',rpg:true};
  if(unit.isPlayer){
    const mag=unit._offlineMag,cached=_offlineWeaponCache.get(unit);
    /* 彈匣未變時复用選擇；打空後必須重新檢查庫存，允許副武器與近戰接手。 */
    if(cached&&cached.session===unit._combatSession&&cached.weapon&&(!cached.weapon.def.cal||(mag&&mag.weaponId===cached.weapon.id&&mag.inMag>0)))return cached.weapon;
    let selected=null;
    for(const slot of ['primary','secondary','melee']){
      const id=state.player.equipped[slot],def=id?itemDef(id):null;if(!def)continue;
      let ammo=null;
      if(def.cal){
        const current=mag&&mag.ammoRef;
        ammo=mag&&mag.inMag>0&&current&&current.def&&current.def.cal===def.cal?current:pickAmmoByPreferenceOrOrder(def.cal,'explore');
        if(!ammo)continue;
      }
      selected={id:id,def:def,rarity:state.player.equippedRarity[slot]||'一般',slot:slot,ammo:ammo};break;
    }
    if(unit._combatSession)_offlineWeaponCache.set(unit,{session:unit._combatSession,weapon:selected});
    return selected;
  }
  if(unit.isGuard&&unit.weaponOptions){
    const active=unit._activeOption,usable=active&&(active.def.slot==='melee'||active.ammoPouch&&active.ammoPouch.count>0||unit._offlineMag&&unit._offlineMag.weaponId===active.id&&unit._offlineMag.inMag>0);
    if(!usable){const next=unit.weaponOptions.find(function(o){return o.def.slot==='melee'||o.ammoPouch&&o.ammoPouch.count>0;});if(next)_gardenRaidActivateGuardOption(unit,next);}
  }
  if(unit.isPassenger)return unit.weapon||null;
  const w=typeof _enemyActiveWeapon==='function'?_enemyActiveWeapon(unit):(unit.primaryWeapon||unit.secondaryWeapon||unit.melee);
  if(!w||!w.id||!WEAPONS[w.id])return null;
  return{id:w.id,def:WEAPONS[w.id],rarity:w.rarity||unit.rarity||'一般',slot:unit.melee===w?'melee':(unit.secondaryWeapon===w?'secondary':'primary'),source:w};
}
function _offlineAmmoPickup(unit, w){
  if(unit.isPlayer)return pickAmmoByPreferenceOrOrder(w.def.cal,'explore');
  const pouch=unit.ammoPouch;
  if(pouch&&pouch.count>0){const d=AMMO[pouch.ammoId];if(d&&d.cal===w.def.cal)return{id:pouch.ammoId,rarity:pouch.rarity||d.rarity||'一般',count:pouch.count,def:d,pouch:pouch};}
  for(const pool of unit._publicPool||[]){if(pool.cal===w.def.cal&&pool.count>0)return{id:pool.id,rarity:pool.rarity,count:pool.count,def:AMMO[pool.id],pool:pool};}
  return null;
}
/* 離線戰鬥的等效輸出，不逐秒重放在線步驟。所有輸入仍來自實際武器、彈藥與共用命中／傷害。 */
function _offlineAmmoDescriptor(unit,w){
  if(!unit||!w)return null;
  if(w.support)return{id:null,def:w.def,rarity:'一般'};
  if(w.rpg)return{id:unit.rpgAmmoId,def:AMMO[unit.rpgAmmoId],rarity:unit.rpgAmmoRarity||unit.rarity||'一般'};
  if(w.source&&w.def.cal)return{id:w.source.ammoId,def:AMMO[w.source.ammoId],rarity:w.source.ammoRarity||w.rarity||'一般'};
  return _offlineAmmoPickup(unit,w);
}
function _offlineAmmoAvailable(unit,w){
  if(!unit||!w)return 0;
  if(w.support)return Math.max(0,w.source.current||0);
  if(w.rpg)return Math.max(0,unit.rpgAmmo||0);
  if(!w.def.cal)return Infinity;
  const mag=unit._offlineMag&&unit._offlineMag.weaponId===w.id?Math.max(0,unit._offlineMag.inMag||0):0;
  if(w.source)return Math.max(0,w.source.ammoInMag||0)+Math.max(0,w.source.magsLeft||0)*Math.max(0,w.source.magSize||w.def.mag||0);
  const ammo=_offlineAmmoDescriptor(unit,w);return mag+Math.max(0,ammo&&ammo.count||0);
}
function _offlineConsumeAmmo(unit,w,count){
  let left=Math.max(0,Math.floor(count||0));if(!left)return 0;const requested=left;
  if(w.support){const n=Math.min(left,w.source.current||0);w.source.current-=n;left-=n;}
  else if(w.rpg){const n=Math.min(left,unit.rpgAmmo||0);unit.rpgAmmo-=n;left-=n;}
  else if(w.source&&w.def.cal){
    const source=w.source,inMag=Math.min(left,source.ammoInMag||0);source.ammoInMag-=inMag;left-=inMag;
    while(left>0&&(source.magsLeft||0)>0){const n=Math.min(left,source.magSize||w.def.mag||0);source.magsLeft--;left-=n;}
    if(!(source.ammoInMag>0)&&!(source.magsLeft>0))_enemyDetachWeapon(unit,source);
  }else if(w.def.cal){
    const mag=unit._offlineMag&&unit._offlineMag.weaponId===w.id?unit._offlineMag:null;
    if(mag){const n=Math.min(left,mag.inMag||0);mag.inMag-=n;left-=n;}
    while(left>0){
      const ammo=_offlineAmmoPickup(unit,w);if(!ammo||!(ammo.count>0))break;
      const n=Math.min(left,ammo.count);
      if(ammo.pouch)ammo.pouch.count-=n;else if(ammo.pool){ammo.pool.count-=n;if(ammo.pool._src)ammo.pool._src.count=ammo.pool.count;}else if(!invRemove(ammo.id,ammo.rarity,n))break;
      left-=n;
    }
  }else left=0;
  const used=requested-left;
  if(unit.isGuard&&unit._activeOption){unit._activeOption.ammoUsed=(unit._activeOption.ammoUsed||0)+used;unit.ammoUsed=(unit.ammoUsed||0)+used;}
  return used;
}
function _offlineNormalCdf(x){
  const sign=x<0?-1:1,z=Math.abs(x),t=1/(1+0.2316419*z),p=0.3989422804014327*Math.exp(-z*z/2)*(0.319381530*t-0.356563782*t*t+1.781477937*t*t*t-1.821255978*t*t*t*t+1.330274429*t*t*t*t*t);
  return sign>0?1-p:p;
}
function _offlineNormalMass(lo,hi,mean,sigma){
  const s=Math.max(.001,sigma);return Math.max(0,_offlineNormalCdf((hi-mean)/s)-_offlineNormalCdf((lo-mean)/s));
}
/* 等效命中率與實彈共用 09b 的當下人偶部件；舊 AABB 會把高於 1.7 m 的頭部瞄準判成零命中。
   只在 Y/Z 投影上求部件聯集，重疊的頭／臉與四肢不重複累計。 */
function _offlineHitProbability(target,box,impactY,impactZ,sigmaY,sigmaZ,rigParts){
  const foot=box.yFoot||0,zc=box.zCenter||0,isHuman=target&&!target.isVehicle&&!target.isBoss&&!target.isStructure;
  const rects=[];
  if(isHuman&&rigParts&&rigParts.length){
    for(const p of rigParts){const b=p&&p.bounds;if(b&&b.y1>b.y0&&b.z1>b.z0)rects.push({y0:b.y0,y1:b.y1,z0:b.z0,z1:b.z1});}
  }else if(isHuman){
    const H=box.H>0?box.H:1.7,k=H/1.7;
    for(const b of window._humanSilhouetteBands())if(b.y1>b.y0&&b.hw>0)rects.push({y0:foot+b.y0*k,y1:foot+b.y1*k,z0:zc-b.hw*k,z1:zc+b.hw*k});
  }else rects.push({y0:foot,y1:foot+box.H,z0:zc-box.D/2,z1:zc+box.D/2});
  if(!rects.length)return 0;
  const ys=[];for(const r of rects){ys.push(r.y0,r.y1);}ys.sort(function(a,b){return a-b;});
  let probability=0;
  for(let i=1;i<ys.length;i++){
    const y0=ys[i-1],y1=ys[i];if(!(y1>y0))continue;const mid=(y0+y1)/2,intervals=[];
    for(const r of rects)if(r.y0<=mid&&r.y1>=mid)intervals.push([r.z0,r.z1]);
    intervals.sort(function(a,b){return a[0]-b[0];});let zMass=0,start=NaN,end=NaN;
    function flush(){if(!isFinite(start))return;zMass+=_offlineNormalMass(start,end,impactZ,sigmaZ);start=NaN;end=NaN;}
    for(const interval of intervals){if(!isFinite(start)){start=interval[0];end=interval[1];continue;}if(interval[0]<=end)end=Math.max(end,interval[1]);else{flush();start=interval[0];end=interval[1];}}
    flush();probability+=_offlineNormalMass(y0,y1,impactY,sigmaY)*Math.min(1,zMass);
  }
  return Math.max(0,Math.min(1,probability));
}
function _offlineCombatProfile(attacker,target,worldNow){
  const w=_offlineWeapon(attacker);
  if((!w||!w.def)&&attacker.isPassenger&&!attacker.isGuard&&typeof _retreatPassenger==='function')_retreatPassenger(attacker,attacker._combatSession);
  if(!w)return null;
  const ammo=_offlineAmmoDescriptor(attacker,w),ammoCount=_offlineAmmoAvailable(attacker,w);
  if(!w.def||!(ammoCount>0)){
    if(attacker.isPassenger&&!attacker.isGuard&&typeof _retreatPassenger==='function')_retreatPassenger(attacker,attacker._combatSession);
    return null;
  }
  const range=w.rpg?(typeof RPG_COMBAT_RANGE!=='undefined'?RPG_COMBAT_RANGE:150):_rangeOfWeaponDef(w.def);
  const dist=_unitDistance(attacker,target),detectR=window.getEntityDetectableR(target);
  let engageR=Math.min(range,detectR),coverScale=1;
  if(window.CoverSystem&&CoverSystem.protectingCover(target,attacker)){
    const coverR=CoverSystem.coverRange(attacker,range,target);coverScale=Math.max(.25,Math.min(1,coverR/Math.max(1,range)));engageR=Math.min(engageR,coverR);
  }
  const contactSec=Math.max(0,dist-engageR)/1.4;
  const mag=Math.max(1,w.def.mag||w.source&&w.source.magSize||1),rpm=Math.max(1,w.def.rpm||120);
  const rate=w.def.cal&&!w.support?mag/(mag/(rpm/60)+1):rpm/60;
  let hr=attacker.isSupport?window._vehicleGunnerHitRate(attacker.vehicleId,w.id):(attacker.isPlayer?getHitRate(w.def.type):(attacker.isPassenger?servantHitRate(attacker.srv):Math.round((attacker.hitBase||0.55)*100)));
  const box=_getTargetBox(target);if(!box)return null;
  const rigParts=target&&!target.isVehicle&&!target.isBoss&&!target.isStructure&&typeof window._humanRigParts==='function'?window._humanRigParts(target,box):null;
  const samples=6;let hits=0,loss=0,hitProbability=0;
  const direction=target.worldX>=attacker.worldX?1:-1,startX=target.worldX-direction*Math.min(dist,engageR);
  for(let i=0;i<samples;i++){
    const chain=[1,2,3,5,8,10][i],bf=_getWeaponBurstFactor(w.id,null);
    let aimY=_getWeaponAimY(w.id,ammo&&ammo.id,null,target);
    let shotHr=hr;
    if(typeof _skillAimSolution==='function'){const solved=_skillAimSolution(w.id,ammo&&ammo.id,target,attacker,aimY,shotHr,attacker.isPlayer?'player':(attacker.isPassenger?'ally':'enemy'));aimY=solved.aimY;shotHr=solved.hr;}
    const scatter=_calcWeaponScatter3D(range,shotHr,chain,bf,box,Math.max(.05,(Math.min(dist,engageR)-box.L/2)/Math.max(.001,Math.min(dist,engageR))),{weaponId:w.id,weaponType:w.def.type,scope:w.def.scope||null,grip:w.def.grip||null,platform:'handheld',dist:Math.min(dist,engageR),chainStore:attacker,chainTarget:target,chainShot:i});
    const impactY=(box.yFoot||0)+aimY+(scatter.sy||0)+(scatter.recoilY||0),impactZ=(box.zCenter||0)+(scatter.sz||0)+(scatter.recoilZ||0);
    /* 機率以散佈前的平均彈著為中心；不得把已抽樣的落點再套一次同份散佈。 */
    const probabilityY=(box.yFoot||0)+aimY+(scatter.recoilY||0),probabilityZ=(box.zCenter||0)+(scatter.recoilZ||0);
    const sigmaY=Math.sqrt(Math.pow(scatter.sigmaAim||0,2)+Math.pow(scatter.baseScatter||0,2));
    const sigmaZ=Math.sqrt(Math.pow(scatter.sigmaAim||0,2)+Math.pow(typeof scatter.sigmaRecoilZ==='number'?scatter.sigmaRecoilZ:scatter.baseScatter||0,2));
    hitProbability+=_offlineHitProbability(target,box,probabilityY,probabilityZ,sigmaY,sigmaZ,rigParts);
    const hit=_raySegFrontFace(startX,1.3,_unitWorldZ(attacker),target.worldX,impactY,impactZ,target.worldX,box,target,rigParts);if(!hit)continue;
    hits++;
    const previous=window._hitCtx;window._hitCtx={target:target,attacker:attacker,part:hit.part||'top',armorPart:hit.armorPart||hit.part||'top',x:hit.x,y:hit.y,z:hit.z,isDirect:true};
    try{const r=_resolveSingleAttack({ammoId:ammo&&ammo.id,ammoRarity:ammo&&ammo.rarity||'一般',weaponRarity:w.rarity||attacker.rarity||'一般',penMM:ammo&&ammo.def?ammo.def.penMM||0:w.def.penMM||0,fallbackDmg:w.def.dmg||20},target,{part:hit.part||'top',armorPart:hit.armorPart||hit.part||'top'});loss+=Math.max(0,r.hpLost||0)+Math.max(0,r.armorLost||0);}finally{window._hitCtx=previous;}
  }
  hitProbability/=samples;
  if(!hits){
    const previous=window._hitCtx;window._hitCtx={target:target,attacker:attacker,part:'top',armorPart:'top',x:target.worldX,y:(target.y||0)+_getWeaponAimY(w.id,ammo&&ammo.id,null,target),z:0,isDirect:true};
    try{const r=_resolveSingleAttack({ammoId:ammo&&ammo.id,ammoRarity:ammo&&ammo.rarity||'一般',weaponRarity:w.rarity||attacker.rarity||'一般',penMM:ammo&&ammo.def?ammo.def.penMM||0:w.def.penMM||0,fallbackDmg:w.def.dmg||20},target,{part:'top',armorPart:'top'});loss=r.hpLost+r.armorLost;}finally{window._hitCtx=previous;}
  }else loss=loss/hits;
  const supportCut=attacker.isSupport&&attacker.support?Math.max(0,(attacker.support.endsAt-worldNow)/1000):Infinity;
  return{attacker:attacker,target:target,weapon:w,ammo:ammoCount,rate:rate,contactSec:contactSec,supportCut:supportCut,lossPerShot:loss*hitProbability*coverScale,hitPerShot:hitProbability*coverScale};
}
function _offlineEquivalentDamage(plan,seconds){
  const active=Math.max(0,Math.min(seconds,plan.supportCut)-plan.contactSec),shots=Math.min(plan.ammo,plan.rate*active);
  return shots*plan.lossPerShot;
}
function _offlineEquivalentKillTime(plans,pool,budgetSec){
  if(!(pool>0))return 0;if(!plans.length||!plans.some(p=>p.lossPerShot>0&&p.ammo>0))return Infinity;
  const total=function(t){let n=0;for(const p of plans)n+=_offlineEquivalentDamage(p,t);return n;};
  if(total(budgetSec)<pool)return Infinity;
  let lo=0,hi=budgetSec;for(let i=0;i<22;i++){const mid=(lo+hi)/2;if(total(mid)>=pool)hi=mid;else lo=mid;}return hi;
}
function _offlineApplyEquivalent(plan,seconds,worldNow){
  let shots=Math.min(plan.ammo,plan.rate*Math.max(0,Math.min(seconds,plan.supportCut)-plan.contactSec));
  if(shots<=0||plan.lossPerShot<=0)return 0;
  shots=Math.max(1,Math.round(shots));
  const attacker=plan.attacker,target=plan.target,used=_offlineConsumeAmmo(attacker,plan.weapon,shots);if(!(used>0))return 0;
  let loss=used*plan.lossPerShot;
  /* 與共用 applyDamage 一樣以整數生命／護甲結算，避免小數殘血永遠無法被下一發擊倒。 */
  const armorBefore=Math.max(0,Math.round(target.armor||0)),armorLoss=Math.min(armorBefore,Math.max(0,Math.round(loss)));target.armor=armorBefore-armorLoss;loss=Math.max(0,loss-armorLoss);
  const hpBefore=Math.max(0,Math.round(target.hp||0)),hpLoss=Math.min(hpBefore,Math.max(0,Math.round(loss)));target.hp=hpBefore-hpLoss;
  const actual=armorLoss+hpLoss;
  attacker.dmgDone=(attacker.dmgDone||0)+actual;attacker.hpDone=(attacker.hpDone||0)+hpLoss;attacker.armorDone=(attacker.armorDone||0)+armorLoss;
  if(attacker.isGuard&&attacker._activeOption){const o=attacker._activeOption;o.dmgDone=(o.dmgDone||0)+actual;o.hpDone=(o.hpDone||0)+hpLoss;o.armorDone=(o.armorDone||0)+armorLoss;o.hits=(o.hits||0)+Math.round(used*plan.hitPerShot);}
  if(target.hp<=0){
    target.alive=false;
    if(target.isGuard&&target.srv){target.srv.hp=0;target.srv.injuredUntil=worldNow+seconds*1000+4*3600000;target.srv._injuredDown=true;}
    if(target.isSupport&&target.support){
      target.support.hp=0;
      _markVehicleDestroyedAt(target.vehicleId,worldNow+seconds*1000);
      _finishOfflineSupport();
    }
  }
  if(attacker.isSupport&&target.hp<=0&&!target._offlineSupportKillCounted){target._offlineSupportKillCounted=true;attacker.support.killCount=(attacker.support.killCount||0)+1;attacker.support.kills=attacker.support.kills||{};attacker.support.kills[target.eid||target.id]=(attacker.support.kills[target.eid||target.id]||0)+1;}
  return actual;
}
function _offlineCombatEquivalent(ev,budgetMs,ex,worldNow,providedAllies){
  const enemies=(ev.content||[]).filter(function(e){return e&&e.hp>0;}),allies=providedAllies||_offlineParty(ex,worldNow),initialEnemies=enemies.slice();
  const session={active:true,sceneType:'offline',allies:allies,enemies:enemies,covers:[],coverDefs:(ex.covers||[]).slice(),pendingActions:[]};
  for(const node of ex.nodes||[])for(const event of node.events||[])if(event.cover)session.coverDefs.push(event.cover);
  for(const unit of allies.concat(enemies))Object.defineProperty(unit,'_combatSession',{value:session,writable:true,configurable:true,enumerable:false});
  if(window.CoverSystem)CoverSystem.initialize(session);
  const player=allies.find(a=>a.isPlayer),budgetSec=Math.max(0,budgetMs)/1000;let elapsed=0,cycles=0,lastNext=null;
  const cycleLimit=initialEnemies.length+allies.length+16;
  function plansFor(units,targets,preferPlayer){
    const out=[];for(const a of units){if(!a||a.hp<=0||a._retreating)continue;const alive=targets.filter(t=>t&&t.hp>0&&!t._retreating);if(!alive.length)continue;
      alive.sort(function(x,y){return _unitDistance(x,a)-_unitDistance(y,a);});const target=preferPlayer&&alive.find(t=>t.isPlayer)||alive[0],p=_offlineCombatProfile(a,target,worldNow+elapsed*1000);if(p)out.push(p);}return out;
  }
  /* 每次只求下一個擊倒／支援結束事件；目標倒下後才重算距離與選靶。 */
  while(elapsed<budgetSec){
    if(++cycles>cycleLimit)throw new Error('offline equivalent event cycle did not advance '+JSON.stringify({elapsed:elapsed,lastNext:lastNext,playerHp:player&&player.hp,support:state.support&&state.support.endsAt,allies:allies.map(a=>({hp:a.hp,support:!!a.isSupport,retreat:!!a._retreating,weapon:_offlineWeapon(a)&&_offlineWeapon(a).id})),enemies:initialEnemies.map(e=>({hp:e.hp,armor:e.armor}))}));
    if(player&&player.hp<=0)break;if(!initialEnemies.some(e=>e.hp>0))break;if(!allies.some(a=>a.hp>0&&!a._retreating))break;
    const plans=plansFor(allies,enemies,false).concat(plansFor(enemies,allies,true)),groups=new Map();
    for(const p of plans){if(!groups.has(p.target))groups.set(p.target,[]);groups.get(p.target).push(p);}
    let next=budgetSec-elapsed;
    for(const entry of groups){const target=entry[0],pool=Math.max(0,target.hp||0)+Math.max(0,target.armor||0),t=_offlineEquivalentKillTime(entry[1],pool,budgetSec-elapsed);if(t<next)next=t;}
    for(const a of allies)if(a.isSupport&&a.hp>0&&!a._retreating&&a.support)next=Math.min(next,Math.max(0,(a.support.endsAt-worldNow)/1000-elapsed));
    lastNext=next;
    const dt=Math.max(0,Math.min(next,budgetSec-elapsed));
    for(const p of plans)_offlineApplyEquivalent(p,dt,worldNow+elapsed*1000);
    for(const p of plans){const a=p.attacker,t=p.target,dist=Math.abs(t.worldX-a.worldX),move=Math.min(Math.max(0,dist-.5),Math.min(dt,p.contactSec)*1.4);a.worldX+=Math.sign(t.worldX-a.worldX)*move;}
    elapsed+=dt;
    if(state.support&&state.support.endsAt<=worldNow+elapsed*1000)_finishOfflineSupport();
    for(const a of allies)if(a.isSupport&&(!state.support||a.support!==state.support)){a.hp=0;a._retreating=true;}
    if(next>=budgetSec-(elapsed-dt))break;
  }
  ex.worldX=player?player.worldX:ex.worldX;
  for(const a of allies){if(!a.srv)continue;a.srv.hp=a.hp;if(a.hp<=0){a.srv.injuredUntil=worldNow+elapsed*1000+4*3600000;a.srv._injuredDown=true;}}
  const playerDead=!!(player&&player.hp<=0),enemiesDead=initialEnemies.every(e=>e.hp<=0),alliesDead=!allies.some(a=>a.hp>0&&!a._retreating);
  const win=!playerDead&&enemiesDead,loss=playerDead||alliesDead;
  return{win:win?true:(loss?false:null),unresolved:!win&&!loss,elapsedMs:elapsed*1000,combatNow:elapsed*1000};
}
function _offlineCombatAdvance(ev,budgetMs,ex,worldNow){
  return _offlineCombatEquivalent(ev,budgetMs,ex,worldNow,null);
}
function _handoffOfflineCombat(ev,result){
  const c=window._combat;if(!c||!c.active)return;
  const linked=!!(window._explore&&window._explore.combatEvent===ev)||(c.enemies||[]).some(function(en){return typeof window._getEnemyEvent==='function'&&window._getEnemyEvent(en)===ev;});
  if(!linked)return;
  const player=c.allies&&c.allies[0];
  if(player&&player.isPlayer){player.hp=state.player.hp;player.armor=state.player.armor;player.worldX=_explore.worldX;}
  for(const ally of c.allies||[]){
    if(!ally||!ally.srv)continue;
    ally.hp=ally.srv.hp;ally._retreating=!!ally.srv._retreating;
  }
  /* 離線期間的彈道已包含在等效結果中，不能回到前景後再命中一次。 */
  c.bullets=[];c.tracers=[];c.sparks=[];c.explosions=[];
  if(result===true||state.player.hp<=0){c.active=false;if(typeof window._combatCleanup==='function')window._combatCleanup();}
}
function _offlineAppendMap(ex){
  window._appendExploreMap(ex);
}
function _offlineExploreSettle(now,baseTime){
  const ex=window._explore;if(!ex)return null;
  const region=ex.region||state.activeRegion||getActiveRegions()[0];
  if(!region||!REGIONS[region])return null;
  if(!ex.nodes||!ex.nodes.length){
    const route=ex.routeIdx||0,persisted=_ensureES(region,route);
    ex.region=region;ex.routeIdx=route;ex.nodes=persisted.nodes;ex.covers=persisted.covers||[];ex.totalLen=persisted.totalLen||0;
    ex.worldX=Math.max(ex.worldX||0,persisted.worldX||0);ex.active=true;
  }
  const requestedMs=Math.max(0,now-baseTime);if(requestedMs<=0)return null;
  const startX=ex.worldX||0,speed=Math.max(.1,_getPlayerWalkSpeed());let cursor=baseTime;
  let wins=0,losses=0,unresolved=0,searchCount=0,stealthCount=0,emptyCount=0,processedEvents=0,healCount=0,healAmount=0,healingPending=false;
  const allLoot={},seals={},servants=[];let servant=null;
  function addLoot(items){for(const it of items||[]){if(!it||!it.id)continue;invAdd(it.id,it.rarity,it.count);const k=it.id+'@'+it.rarity;if(!allLoot[k])allLoot[k]={id:it.id,rarity:it.rarity,count:0};allLoot[k].count+=it.count;}}
  /* 治療以世界截止時間推進：未滿 2 秒只縮短剩餘時間，不提前扣物品或生效。 */
  if(ex.mode==='healing'){
    const items=ex._healPending||[];
    const endsAt=ex._healWorldEndsAt||(baseTime+Math.max(0,(ex._healCdUntil||_simNow())-_simNow()));
    if(items.length&&endsAt>now){
      healingPending=true;ex._healWorldEndsAt=endsAt;ex._healCdUntil=_simNow()+(endsAt-now);cursor=now;
      if(typeof window._syncExploreHealingVisual==='function')window._syncExploreHealingVisual(_simNow());
    }else{
      if(items.length){
        if(endsAt>cursor)cursor=Math.min(now,endsAt);
        const applied=window._applyHealItems(items);
        if(applied.used.length){healCount++;healAmount+=applied.hpAfter-applied.hpBefore;}
      }
      ex.mode='walk';ex._healPending=null;ex._healCdUntil=0;ex._healWorldEndsAt=0;
      if(typeof heroAnim!=='undefined'&&heroAnim.name==='heal_melee'){heroAnim.name='idle';heroAnim.frame=0;heroAnim.lastUpdate=_simNow();heroAnim.healItem=null;heroAnim.eqSlot=null;}
    }
  }
  function nextEvent(){let best=null;for(const node of ex.nodes){for(const ev of node.events||[]){if(ev.cleared)continue;if(ev.worldX<ex.worldX-.5)continue;if(ev.type==='combat'&&ev.content&&!ev.content.some(function(e){return e&&e.hp>0;}))continue;if(!best||ev.worldX<best.worldX)best=ev;}}return best;}
  while(cursor<now){
    if(state.player.hp<=0){
      const deadUntil=Math.max(0,state.player.deadUntil||0);
      if(deadUntil>cursor){
        if(deadUntil>=now){cursor=now;break;}
        cursor=deadUntil;
      }
      state.player.hp=state.player.maxHp;state.player.armor=state.player.maxArmor;state.player.deadUntil=0;ex.mode='walk';ex.deadUntil=0;
      if(cursor>=now)break;
    }
    while(state.player.hp>0&&state.player.hp<state.player.maxHp){
      const med=typeof findNextConsumable==='function'?findNextConsumable():null;
      if(!med)break;
      const lv=typeof getBuildingLv==='function'?getBuildingLv('medbay'):0,heal=calcConsumableHeal(med,lv);
      if(!(heal>0)||cursor+2000>now)break;
      /* 等效批次治療：照實扣除物品並推進 2 秒，但不逐件刷新面板、寫日誌及保存世界。 */
      const applied=window._applyHealItems([{id:med.id,rarity:med.rarity,heal:heal}]);
      if(!applied.used.length)break;
      healCount++;healAmount+=applied.hpAfter-applied.hpBefore;cursor+=2000;
    }
    const ev=nextEvent();
    if(!ev){
      const remain=now-cursor,nextX=ex.worldX+speed*remain/1000;
      if(nextX<ex.totalLen){ex.worldX=nextX;cursor=now;break;}
      cursor=Math.min(now,cursor+Math.max(0,ex.totalLen-ex.worldX)/speed*1000);ex.worldX=ex.totalLen;
      if(!_offlineAppendMap(ex,region)){cursor=now;break;}
      continue;
    }
    for(let i=0;i<(ev.content||[]).length;i++)if(ev.content[i]&&ev.content[i].eid)_ensureWorldEnemyPosition(ev.content[i],ev,i);
    let contactX=ev.worldX;
    if(ev.type==='combat'&&ev.content){
      const pd=getEntityDetectableR({isPlayer:true}),pw=_getPW(),range=pw&&pw.def?_rangeOfWeaponDef(pw.def):0;
      contactX=Infinity;
      for(const en of ev.content){if(!en||en.hp<=0)continue;const threshold=Math.max(pd,Math.min(range,getEntityDetectableR(en)));contactX=Math.min(contactX,en.worldX-threshold);}
      if(!isFinite(contactX))contactX=ev.worldX;
    }
    contactX=Math.max(ex.worldX,contactX);
    const travelMs=Math.max(0,contactX-ex.worldX)/speed*1000;
    if(cursor+travelMs>now){ex.worldX+=speed*(now-cursor)/1000;cursor=now;break;}
    cursor+=travelMs;ex.worldX=contactX;processedEvents++;
    if(ev.type==='empty'){ev.cleared=true;emptyCount++;continue;}
    if(ev.type==='search'){
      if(cursor+2000>now){ex._searchEvent={_pendingType:'search',target:ev,ends:cursor+2000};break;}
      cursor+=2000;ev.cleared=true;searchCount++;addLoot(ev.content);continue;
    }
    if(ev.type!=='combat'){ev.cleared=true;continue;}
    if(_isStealthMode()){stealthCount++;_stealthToll(ev);ev.cleared=true;continue;}
    const outcome=_offlineCombatAdvance(ev,now-cursor,ex,cursor);
    _handoffOfflineCombat(ev,outcome.win);
    cursor=Math.min(now,cursor+Math.max(0,outcome.elapsedMs));
    if(outcome.win===true){
      wins++;ev.cleared=true;ex.combatEvent=null;if(ex.mode==='combat')ex.mode='walk';
      addLoot((ev.content||[]).map(function(e){return rollEnemyLoot(e);}).reduce(function(a,b){return a.concat(b);},[]));
      if(Math.random()<0.02&&typeof grantRandomServant==='function'){const srv=grantRandomServant();if(srv){servants.push(srv);servant=servant||srv;}}
      const R=REGIONS[region];if(R.seal&&R.sealRate&&Math.random()<R.sealRate){state.seals[R.seal]=Math.max(0,parseInt(state.seals[R.seal]||0,10))+1;seals[R.seal]=(seals[R.seal]||0)+1;}
    }else if(outcome.win===false){
      losses++;state.player.hp=0;state.player.deadUntil=cursor+60000;ex.mode='dead';ex.deadUntil=state.player.deadUntil;
      ex.combatEvent=null;ex._searchEvent=null;ex._lootingUntil=0;ex._corpseLootTriggered=false;
      for(const corpse of ex.corpses||[]){try{if(corpse.wrap)corpse.wrap.remove();}catch(e){}}
      ex.corpses=[];state.player.armor=state.player.maxArmor;
      if(ex.passengersFollowing&&ex.passengersFollowing.length) _evac();
      if(state.support)_finishOfflineSupport();
      /* 死亡只令世界等待到 deadUntil；若本次離線已越過冷卻，下一圈會復活並重試同一事件。 */
      continue;
    }else{unresolved++;break;}
  }
  const items=Object.keys(allLoot).map(function(k){return allLoot[k];}),exp=wins*3;
  if(exp>0)addExp(exp);
  return{region:region,elapsedMs:cursor-baseTime,requestedMs:requestedMs,simulatedMs:cursor-baseTime,uncappedEvents:processedEvents,cappedByTime:false,cappedByEvents:false,totalDist:Math.max(0,Math.round(ex.worldX-startX)),totalEvents:processedEvents,plannedEvents:processedEvents,wins:wins,losses:losses,unresolved:unresolved,searchCount:searchCount,stealthCount:stealthCount,emptyCount:emptyCount,healCount:healCount,healAmount:healAmount,healingPending:healingPending,items:items,exp:exp,servant:servant,servants:servants,seals:seals};
}

/* 離線報告格式化；只處理呈現，不參與任何結算。 */
function _formatOfflineSummary(elapsed, buildingResults, exploreResult, overtime, pending){
  var summary = '離線 ' + (typeof window !== 'undefined' && typeof window._fmtElapsed === 'function' ? window._fmtElapsed(elapsed) : (elapsed/3600000).toFixed(1)+' h') + '。';
  if(buildingResults.radioCount > 0 || buildingResults.armoryCount > 0){
    var parts = [];
    if(buildingResults.radioCount > 0) parts.push('無線電×' + fmtNum(buildingResults.radioCount));
    if(buildingResults.armoryCount > 0) parts.push('軍械庫×' + fmtNum(buildingResults.armoryCount));
    summary += ' 建築產出：' + parts.join('、') + '。';
  }
  if(exploreResult && (exploreResult.totalEvents > 0 || exploreResult.totalDist > 0 || exploreResult.healCount > 0)){
    var ep = [];
    if(exploreResult.totalDist > 0) ep.push('推進 '+fmtNum(exploreResult.totalDist)+' m');
    if(exploreResult.searchCount > 0) ep.push('搜 ' + fmtNum(exploreResult.searchCount) + ' 次');
    if(exploreResult.stealthCount > 0) ep.push('拾荒通過 ' + fmtNum(exploreResult.stealthCount) + ' 次');
    if(exploreResult.emptyCount > 0) ep.push('無發現 ' + fmtNum(exploreResult.emptyCount) + ' 次');
    if(exploreResult.healCount > 0) ep.push('治療 ' + fmtNum(exploreResult.healCount) + ' 次（恢復 ' + fmtNum(exploreResult.healAmount) + ' 生命）');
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
    const exploreRegionName=(typeof REGIONS!=='undefined'&&REGIONS[exploreResult.region]&&REGIONS[exploreResult.region].name)||exploreResult.region||'探索';
    if(ep.length) summary += ' ' + escapeHtml(exploreRegionName) + '：' + ep.join(' · ') + '。';
  }
  if(!buildingResults.radioCount && !buildingResults.armoryCount && (!exploreResult || (!exploreResult.totalEvents && !exploreResult.totalDist && !exploreResult.healCount))) summary += ' 無探索或建築結算產出。';
  if(exploreResult && exploreResult.cappedByTime) summary += '（探索按 8 小時上限結算）';
  if(exploreResult && exploreResult.cappedByEvents) summary += '（探索按 300 個世界步驟上限結算）';
  if(pending) summary += '（分批結算中）';
  return summary;
}
let _offlineReportSerial = 0;
function _updateOfflineReport(baseTime, now, buildingResults, exploreResult, pending){
  var report = state.offlineReportDraft;
  if(!report || !report.open){
    report = {open:true,reportId:'offline-'+now+'-'+(++_offlineReportSerial),startedAt:baseTime,endedAt:now,buildingResults:{radioCount:0,armoryCount:0,items:[]},exploreResult:null,extraSealInfo:null};
  }
  report.endedAt = now;
  report.buildingResults.radioCount += buildingResults.radioCount || 0;
  report.buildingResults.armoryCount += buildingResults.armoryCount || 0;
  if(!Array.isArray(report.buildingResults.items))report.buildingResults.items=[];
  report.buildingResults.items=uiMergeItemEntries(report.buildingResults.items.concat(buildingResults.items||[]));
  if(exploreResult){
    if(!report.exploreResult) report.exploreResult = {region:exploreResult.region,totalDist:0,totalEvents:0,wins:0,losses:0,unresolved:0,searchCount:0,stealthCount:0,emptyCount:0,healCount:0,healAmount:0,items:[],exp:0,servant:null,servants:[],seals:{},requestedMs:0,simulatedMs:0,uncappedEvents:0,cappedByTime:false,cappedByEvents:false};
    var out = report.exploreResult;
    out.region = exploreResult.region || out.region;
    for(var key of ['totalDist','totalEvents','wins','losses','searchCount','stealthCount','emptyCount','healCount','healAmount','exp','requestedMs','simulatedMs','uncappedEvents']) out[key] = (out[key]||0) + (exploreResult[key]||0);
    /* 進行中是目前世界狀態，不是可累加的歷史場次。 */
    out.unresolved = exploreResult.unresolved || 0;
    out.healingPending = !!exploreResult.healingPending;
    out.cappedByTime = !!(out.cappedByTime || exploreResult.cappedByTime);
    out.cappedByEvents = !!(out.cappedByEvents || exploreResult.cappedByEvents);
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
  report.pending = !!pending;
  var elapsed = Math.max(0, report.endedAt - report.startedAt);
  var html = '<b style="color:#4a90d9">[離線摘要]</b> ' + _formatOfflineSummary(elapsed,report.buildingResults,report.exploreResult,elapsed > 8*3600*1000,report.pending);
  if(report.extraSealInfo) html += ' <span class="win">獲得 ' + report.extraSealInfo.name + ' 信物 ×' + fmtNum(report.extraSealInfo.count) + '</span>';
  var entry = null;
  for(var li = state.logs.length - 1; li >= 0; li--){if(state.logs[li].reportId === report.reportId){entry = state.logs[li];break;}}
  var reportItems = uiMergeItemEntries((report.buildingResults.items||[]).concat(report.exploreResult?report.exploreResult.items:[]));
  if(entry){entry.t = Date.now();entry.html = html;entry.items = reportItems;}
  else {
    pushLog(html,reportItems,'offline',{scene:'explore',reportId:report.reportId});
    if(state.logs.length) state.logs[state.logs.length-1].reportId = report.reportId;
  }
  state.offlineReportDraft = report;
}
function _closeOfflineReportSession(){
  state.offlineReportCloseRequested = false;
  if(state.offlineReportDraft) state.offlineReportDraft.open = false;
  if(typeof window._closeGardenOfflineReport === 'function') window._closeGardenOfflineReport();
}

/* ===== 離線結算總調度：一次等效結算，立即交接持續運行的即時世界 ===== */
function offlineSettle(settleAt,baseOverride){
  const now = typeof settleAt==='number'&&isFinite(settleAt)?settleAt:Date.now();
  /* 兼容舊存檔：分批游標已體現在 lastSeen，舊工作本身不再保留。 */
  if(state.offlineWorldJob) delete state.offlineWorldJob;
  /* lastSeen 是唯一世界時鐘；日誌時間只屬於呈現，不能縮短或延後實際結算區間。 */
  const baseTime = typeof baseOverride==='number'&&isFinite(baseOverride)?baseOverride:(state.lastSeen||0);
  if(now-baseTime <= 0){state.lastSeen = now;return 0;}
  window._offlineSettlementActive = true;
  try {
    var buildingResults = {radioCount:0,armoryCount:0};
    try {if(typeof _offlineBuildingSettle === 'function') buildingResults = _offlineBuildingSettle(now,baseTime);}
    catch(e){console.warn('[offline] building',e);}
    if(typeof _gardenOfflineSettle === 'function'){
      try{_gardenOfflineSettle(now,baseTime);}catch(e){console.warn('[offline] garden',e);}
    }
    var exploreResult = null;
    try{exploreResult = _offlineExploreSettle(now,baseTime);}
    catch(e){console.warn('[offline] explore',e);}
    _updateOfflineReport(baseTime,now,buildingResults,exploreResult,false);
    if(state.support&&state.support.endsAt<=now)_finishOfflineSupport();
    /* 達到事件上限的尾段直接休息，不形成下一幀或下次登入的補算欠帳。 */
    state.lastSeen = now;
    save();
  } finally {
    window._offlineSettlementActive = false;
  }
  return 0;
}

/* 所有宣告就緒後才讀檔與補算；避免冷啟動離線結算進入 let 的暫時性死區。 */
init();


