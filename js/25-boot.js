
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

function renderCurrentTab(){
  if(currentTab === 'explore') renderExplore();
  else if(currentTab === 'combat') renderCombat();
  else if(currentTab === 'base') renderBase();
  _applySceneFadeIn();
}

/* ===== tab 切換 ===== */
$$('.tab').forEach(t=>{
  t.onclick = () => {
    if(window._sweepLock) return;
if(BossModule.isActive()){
      if(!confirm('戰鬥尚未結束，確定要離開嗎？')) return;
      BossModule.battle.active = false;
      BossModule.battle.settling = false;
      if(window.CombatFeedback && typeof window.CombatFeedback.finish === 'function') window.CombatFeedback.finish();
      BossModule.battle = null;
    }
    const _prevTab = currentTab;
    const _nextTab = t.dataset.tab;
    if(_prevTab === 'garden' && _nextTab !== 'garden'){
      if(typeof closeGarden === 'function') closeGarden();
    }
    if(typeof closeGaragePage === 'function'){ closeGaragePage(); }
    if(typeof closeStationPage === 'function'){ closeStationPage(); }
    if(typeof closeWorkbenchPage === 'function'){ closeWorkbenchPage(); }
    currentTab = _nextTab;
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
         tgt.closest('#station-page') || tgt.closest('#garage-page')){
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

/* ===== 每 30 秒建築 tick ===== */
setInterval(function(){ buildingTick(); }, 30000);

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
/* rev-fix-tickHeroWalkSwitch: 探索模式下根據移動速度切換 walk/idle */
window._tickHeroWalkSwitch = function(now){
/* rev-weapon-restore: 全域武器可見性看門狗 —— 治療 / 手雷 / 換彈 / 切槍視窗過期後
   強制清 eqSlot='hidden' 與 healItem，並復位卡住的非循環動作動畫。 */
const ex = window._explore;
if(!ex || !ex.active) return;
if(typeof heroAnim === 'undefined') return;
const _c = window._combat;
const _healing = (ex.mode === 'healing') || (heroAnim.name === 'heal_melee' && !!heroAnim.healItem);
if(!_healing){
if(heroAnim.eqSlot === 'hidden') heroAnim.eqSlot = null;
if(heroAnim.healItem) heroAnim.healItem = null;
}
if(ex.mode === 'dead' || heroAnim.name === 'dead') return;
if(_healing) return;
const _coverApproach = !!(window._combat && window._combat.allies && window._combat.allies[0] && window._combat.allies[0]._coverBinding && !window._combat.allies[0]._coverBinding.arrived && ex._currentSpeed > 0.000001);
if(_coverApproach){
if(heroAnim.name !== 'run'){
heroAnim.name = 'run'; heroAnim.frame = 0; heroAnim.lastUpdate = now; heroAnim.healItem = null;
if(heroAnim.eqSlot === 'hidden') heroAnim.eqSlot = null;
}
return;
}
/* 動作動畫過期復位（手雷 / 近戰 / 換彈 / 切槍 / 受擊） */
const _acts = ['attack_melee','heal_melee','hurt','reload','fire_primary','fire_secondary','switch_secondary','switch_melee'];
if(_acts.indexOf(heroAnim.name) >= 0){
const _a = (typeof GAME_ANIMS !== 'undefined') ? GAME_ANIMS[heroAnim.name] : null;
const _dur = _a ? Math.round(_a.frameCount / _a.fps * 1000) : 600;
const _t0 = (typeof heroAnim.animStart === 'number') ? heroAnim.animStart
: (typeof heroAnim.lastUpdate === 'number' ? heroAnim.lastUpdate : now);
const _winEnd = Math.max(heroAnim.forcedEnd || 0, _t0 + _dur);
const _busy = !!(_c && _c.active && (
now < (_c._playerAnimUntil || 0) ||
now < (_c._playerReloadEnd || 0) ||
now < (_c._playerSwitchEnd || 0) ||
now < (_c._hurtUntil || 0)));
if(!_busy && now > _winEnd + 60){
heroAnim.eqSlot = null;
heroAnim.healItem = null;
heroAnim.animStart = null;
heroAnim.forcedEnd = 0;
heroAnim.name = (ex._currentSpeed > 0.5) ? 'walk' : 'idle';
heroAnim.frame = 0;
heroAnim.lastUpdate = now;
}
return;
}
if(ex.mode === 'combat' || ex.mode === 'vehicle' || window._combatActive){
if(ex._currentSpeed > 0.5) return;
if(heroAnim.name === 'walk'){
heroAnim.name = 'idle';
heroAnim.frame = 0;
heroAnim.lastUpdate = now;
heroAnim.healItem = null;
if(heroAnim.eqSlot === 'hidden') heroAnim.eqSlot = null;
}
return;
}
const want = (ex._currentSpeed > 0.5) ? 'walk' : 'idle';
if(heroAnim.name !== want){
heroAnim.name = want;
heroAnim.frame = 0;
heroAnim.lastUpdate = now;
heroAnim.healItem = null;
if(heroAnim.eqSlot === 'hidden') heroAnim.eqSlot = null;
}
};

function heroLoop(now){
  if(typeof window._tickHeroWalkSwitch === 'function') window._tickHeroWalkSwitch(now);
  updateHeroAnim(now);
  /* rev-tab-explore-continue: 探索 tick 无条件跑（世界推进/事件触发/combat 触发） */
  if(typeof window._exploreTick === 'function'){
    try { window._exploreTick(now); } catch(e){ console.warn('[exploreTick]', e); }
  }
  if(window.CombatFeedback) window.CombatFeedback.tick(now);
  /* 视觉渲染只在 explore tab 跑 */
  if(currentTab === 'explore'){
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
  requestAnimationFrame(heroLoop);
}
requestAnimationFrame(heroLoop);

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
  else { offlineSettle(); refreshPlayerStats(); save(); renderCurrentTab(); }
});
window.addEventListener('beforeunload', save);

/* ===== 初始化 ===== */
function init(){
  const loaded = load();
  if(loaded){
    if(state.garden && Array.isArray(state.garden.battleLog)) state.garden.battleLog = [];
    const elapsed = Date.now() - (state.lastSeen || Date.now());
    if(elapsed > 60000){
      offlineSettle();
    }
  } else {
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
  save();
  renderCurrentTab();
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

/* ===== 後院診斷 ===== */
window.__gpDiag = function(){
  const gp = document.getElementById('garden-page');
  const ct = document.getElementById('content');
  const tb = document.getElementById('tabbar');
  console.group('[rev563 garden diag]');
  if(gp){
    const cs = getComputedStyle(gp);
    const r = gp.getBoundingClientRect();
    console.log('%c garden-page', 'color:#e8a33d;font-weight:bold');
    console.log('  position:', cs.position);
    console.log('  rect: top=' + r.top + ' bottom=' + r.bottom + ' height=' + r.height);
    console.log('  offsetHeight:', gp.offsetHeight);
    console.log('  z-index:', cs.zIndex);
    console.log('  display:', cs.display);
  } else console.log('%c garden-page: NOT FOUND', 'color:#e05252');
  if(ct){
    const cs = getComputedStyle(ct);
    const r = ct.getBoundingClientRect();
    console.log('%c content', 'color:#4a90d9;font-weight:bold');
    console.log('  position:', cs.position);
    console.log('  rect: top=' + r.top + ' bottom=' + r.bottom + ' height=' + r.height);
    console.log('  clientHeight:', ct.clientHeight);
  }
  if(tb){
    const r = tb.getBoundingClientRect();
    console.log('%c tabbar', 'color:#a45ede;font-weight:bold');
    console.log('  rect: top=' + r.top + ' bottom=' + r.bottom + ' height=' + r.height);
  }
  if(gp && ct && tb){
    const gr = gp.getBoundingClientRect();
    const cr = ct.getBoundingClientRect();
    const tr = tb.getBoundingClientRect();
    console.log('%c 對比', 'color:#4caf50;font-weight:bold');
    console.log('  garden 底 = ' + gr.bottom.toFixed(1));
    console.log('  content 底 = ' + cr.bottom.toFixed(1));
    console.log('  tabbar 頂 = ' + tr.top.toFixed(1));
    console.log('  garden 底 vs content 底 差 = ' + (gr.bottom - cr.bottom).toFixed(2) + 'px（應 ≈ 0）');
    console.log('  content 底 vs tabbar 頂 差 = ' + (cr.bottom - tr.top).toFixed(2) + 'px（應 ≈ 0）');
  }
  console.groupEnd();
};

/* ===== 全局暴露 ===== */
window.WastelandGame = {
  VERSION,
  get state(){ return state; },
  save,
  renderCurrentTab,
  addProf,
  notify,
  offlineSettle,
  getMeleeHits,
  getOrCreateNamedItem,
  BossModule,
  probeAssetVersion,
  get assetVersion(){ return ASSET_VERSION; }
};

function _offlinePlayerScore(){
    var score = 0;
    var eq = state.player.equipped;
    for(var slot in eq){
      if(!eq[slot]) continue;
      var d = itemDef(eq[slot]);
      if(!d) continue;
      var rar = state.player.equippedRarity[slot] || '一般';
      var m = RARITY_MULT[rar] || 1;
      if(d.cal && typeof getDefaultAmmo === 'function' && typeof AMMO !== 'undefined'){
        var _defAmmoId = getDefaultAmmo(d.cal);
        if(_defAmmoId && AMMO[_defAmmoId] && AMMO[_defAmmoId].dmg){
          score += AMMO[_defAmmoId].dmg * m * 2;
        }
      }
      if(d.dmg != null) score += d.dmg * m * 2;
      if(d.rpm) score += d.rpm * 0.05;
      if(typeof equipArmorValue === 'function'){
        if(d.slot === 'head' || d.slot === 'top' || d.slot === 'pants' || d.slot === 'shoes'){
          score += equipArmorValue(eq[slot], rar) * 1.2;
        }
      }
    }
    var lvMult = 1 + (state.player.level - 1) * 0.1;
    return Math.max(10, score * lvMult);
  }

/* ===== 離線探索結算 ===== */
function _offlineStaticScore(){
    var _s = 0;
    var _eq = state.player.equipped;
    for(var _slot in _eq){
      if(!_eq[_slot]) continue;
      var _d = itemDef(_eq[_slot]);
      if(!_d) continue;
      var _r = state.player.equippedRarity[_slot] || '一般';
      var _m = RARITY_MULT[_r] || 1;
      if(_d.dmg != null) _s += _d.dmg * _m * 2;
      if(_d.rpm) _s += _d.rpm * 0.05;
      if(typeof equipArmorValue === 'function'){
        if(_d.slot === 'head' || _d.slot === 'top' || _d.slot === 'pants' || _d.slot === 'shoes'){
          _s += equipArmorValue(_eq[_slot], _r) * 1.2;
        }
      }
    }
    var _lvM = 1 + (state.player.level - 1) * 0.1;
    return Math.max(10, _s * _lvM);
  }

function _offlineExploreSettle(now, baseTime){
  var region = state.activeRegion || ((typeof getActiveRegions === 'function') ? getActiveRegions()[0] : '廢棄工廠');
  if(!region || !REGIONS[region]) return null;
  var R = REGIONS[region];
  var elapsedMs = Math.min(now - baseTime, 8 * 3600 * 1000);
  if(elapsedMs < 60000) return null;
  var walkSpeed = 1.4;
  var totalDist = (elapsedMs / 1000) * walkSpeed;
  var avgInterval = 24.5;
  var totalEvents = Math.floor(totalDist / avgInterval);
  var MAX_EVENTS = 300;
  if(totalEvents > MAX_EVENTS) totalEvents = MAX_EVENTS;
  if(totalEvents <= 0) return null;
  var regionTier = region.endsWith('II') ? 2 : 1;
  var _playerScore = _offlinePlayerScore();
  var _enemyScore = function(inst){
    var _dmg = (inst.dmg != null) ? inst.dmg
             : (inst.primaryWeapon && inst.primaryWeapon.dmg != null) ? inst.primaryWeapon.dmg
             : (inst.secondaryWeapon && inst.secondaryWeapon.dmg != null) ? inst.secondaryWeapon.dmg
             : 10;
    var _hp = inst.maxHp || 0;
    var _ar = inst.maxArmor || 0;
    return Math.max(1, _hp * 0.8 + _ar * 1.5 + _dmg * 3);
  };
  var wins = 0, losses = 0;
var _sealsGot = {};
  var offlineServantGained = null;
  var allLoot = {};
  var searchCount = 0;
  var emptyCount = 0;
  var _lootAdd = function(loot){
    for(var li = 0; li < loot.length; li++){
      if(!loot[li] || !loot[li].id) continue;
      var k = loot[li].id + '@' + loot[li].rarity;
      if(!allLoot[k]) allLoot[k] = { id: loot[li].id, rarity: loot[li].rarity, count: 0 };
      allLoot[k].count += loot[li].count;
    }
  };
  /* rev-fix-offline-ammo: 靜態裝備分數（不含彈藥）+ 主武器口徑 */
  var _staticScore = _offlineStaticScore();
  var _mainCal = null;
  var _pw = state.player.equipped.primary;
  var _sw = state.player.equipped.secondary;
  if(_pw){ var _pd = itemDef(_pw); if(_pd && _pd.cal) _mainCal = _pd.cal; }
  if(!_mainCal && _sw){ var _sd = itemDef(_sw); if(_sd && _sd.cal) _mainCal = _sd.cal; }

  for(var i = 0; i < totalEvents; i++){
    var r = Math.random();
    if(r < 0.60){
      var n=(window._enemyCountForRegion?window._enemyCountForRegion(region):(1+Math.floor(Math.random()*3)));
      var eventScore = 0;
      var eventEnemies = [];
      for(var ei = 0; ei < n; ei++){
        var eid = pick(R.enemies);
        var inst = (typeof generateEnemyInstance === 'function') ? generateEnemyInstance(eid, regionTier) : null;
        if(!inst) continue;
        eventScore += _enemyScore(inst);
        eventEnemies.push(inst);
      }
      if(!eventEnemies.length) continue;
      if(!isFinite(eventScore) || eventScore <= 0) eventScore = 100;
      /* [v309] 按单敌平均分对比 + 数量惩罚，避免 1vN 胜率过低 */
      const _avgEnemyScore = eventScore / eventEnemies.length;
      /* rev-fix-offline-ammo: 用偏好彈藥計算戰力 */
      var _ammoRef = null;
      if(_mainCal && typeof pickAmmoByPreferenceOrOrder === 'function'){
        _ammoRef = pickAmmoByPreferenceOrOrder(_mainCal, 'explore');
      }
      /* rev-fix-offline-ammo-ratio: 先算彈藥覆蓋率，不足時戰力打折 + 近戰補足 */
      var _needAmmo = Math.ceil(n * 5);
      var _haveAmmo = _ammoRef ? _ammoRef.count : 0;
      var _ammoRatio = (_needAmmo > 0) ? Math.min(1, _haveAmmo / _needAmmo) : 1;
      var _eventPlayerScore = _staticScore;
      var _mDef = null, _mMult = 1;
      if(state.player.equipped.melee){
        _mDef = itemDef(state.player.equipped.melee);
        if(_mDef){
          var _mRar = state.player.equippedRarity.melee || '一般';
          _mMult = RARITY_MULT[_mRar] || 1;
        }
      }
      if(_ammoRef && _ammoRef.def){
        var _aM = RARITY_MULT[_ammoRef.rarity] || 1;
        var _remoteScore = _ammoRef.def.dmg * _aM * 2 + (_ammoRef.def.penMM || 0) * 5;
        _eventPlayerScore += _remoteScore * _ammoRatio;
        if(_ammoRatio < 1 && _mDef){
          _eventPlayerScore += (_mDef.dmg || 25) * _mMult * 2 * (1 - _ammoRatio);
        }
      } else if(_mDef){
        _eventPlayerScore += (_mDef.dmg || 25) * _mMult * 2;
      }
      var winRate = _eventPlayerScore / (_eventPlayerScore + _avgEnemyScore);
      winRate *= Math.pow(0.85, eventEnemies.length - 1);
      if(!isFinite(winRate)) winRate = 0.5;
      if(winRate < 0.05) winRate = 0.05;
      if(winRate > 0.95) winRate = 0.95;
      if(Math.random() < winRate){
        wins++;
        /* rev-fix-offline-ammo-ratio: 按實際持有扣彈（不足時不超過持有量） */
        if(_ammoRef){
          if(_haveAmmo > 0) invRemove(_ammoRef.id, _ammoRef.rarity, Math.min(_haveAmmo, _needAmmo));
        }
        /* rev-fix-offline-servant: 2% 掉僕人（與在線一致） */
        if(Math.random() < 0.02 && typeof grantRandomServant === 'function'){
          var _srv = grantRandomServant();
          if(_srv && !offlineServantGained) offlineServantGained = _srv;
        }
        /* 離線戰鬥事件與在線同語義：每個事件 roll 一次區域信物（I / II 皆適用） */
if(R.seal && R.sealRate && Math.random() < R.sealRate){
state.seals[R.seal] = Math.max(0, parseInt(state.seals[R.seal] || 0, 10)) + 1;
_sealsGot[R.seal] = (_sealsGot[R.seal] || 0) + 1;
}
for(var ei2 = 0; ei2 < eventEnemies.length; ei2++){
          var loot = (typeof rollEnemyLoot === 'function') ? rollEnemyLoot(eventEnemies[ei2]) : [];
          _lootAdd(loot);
        }
      } else {
        losses++;
      }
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
    elapsedMs: elapsedMs,
    totalDist: Math.round(totalDist),
    totalEvents: totalEvents,
    wins: wins,
    losses: losses,
    searchCount: searchCount,
    emptyCount: emptyCount,
    items: items,
    exp: exp,
    servant: offlineServantGained,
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

/* ===== 離線結算總調度 ===== */
function offlineSettle(){
  var now = Date.now();
  var lastLogTime = state.logs.length ? state.logs[state.logs.length-1].t : 0;
  var baseTime = Math.max(state.lastSeen || 0, lastLogTime);
  var elapsed = now - baseTime;
  if(elapsed < 60000){ state.lastSeen = now; return 0; }
  var maxMs = 8 * 3600 * 1000;
  var effMs = Math.min(elapsed, maxMs);
  var buildingResults = { radioCount: 0, armoryCount: 0 };
  try {
    if(typeof _offlineBuildingSettle === 'function') buildingResults = _offlineBuildingSettle(now, baseTime);
  } catch(e){ console.warn('[offline] building', e); }
  if(typeof _gardenOfflineSettle === 'function'){
    try{ _gardenOfflineSettle(now, baseTime); }catch(e){ console.warn('[offline] garden', e); }
  }
  var exploreResult = null;
  try {
    exploreResult = _offlineExploreSettle(now, baseTime);
  } catch(e){ console.warn('[offline] explore', e); }
  var overtime = elapsed > maxMs;
  var summary = '離線 ' + (elapsed/3600000).toFixed(1) + ' 小時。';
  if(buildingResults.radioCount > 0 || buildingResults.armoryCount > 0){
    var parts = [];
    if(buildingResults.radioCount > 0) parts.push('無線電×' + buildingResults.radioCount);
    if(buildingResults.armoryCount > 0) parts.push('軍械庫×' + buildingResults.armoryCount);
    summary += ' 建築產出：' + parts.join('、') + '。';
  }
  if(exploreResult && exploreResult.totalEvents > 0){
    var _ep = [];
    if(exploreResult.wins + exploreResult.losses > 0) _ep.push('戰 ' + exploreResult.wins + '勝/' + exploreResult.losses + '敗');
    if(exploreResult.searchCount > 0) _ep.push('搜 ' + exploreResult.searchCount + ' 次');
    if(exploreResult.items.length > 0){
      var _cnt = 0;
      for(var _i = 0; _i < exploreResult.items.length; _i++) _cnt += exploreResult.items[_i].count;
      _ep.push('獲 ' + _cnt + ' 件');
    }
    if(exploreResult.exp > 0) _ep.push('經驗 +' + exploreResult.exp);
if(exploreResult.seals){
var _rNameS = (typeof REGIONS !== 'undefined' && REGIONS[exploreResult.region]) ? REGIONS[exploreResult.region].name : exploreResult.region;
for(var _skS in exploreResult.seals){
_ep.push('<b class="win">' + _rNameS + ' 信物 ×' + exploreResult.seals[_skS] + '</b>');
}
}
    if(exploreResult.servant){
      var _sdef = (typeof SERVANT_TYPES !== 'undefined' && SERVANT_TYPES[exploreResult.servant.type]) ? SERVANT_TYPES[exploreResult.servant.type] : null;
      _ep.push('招募了 <b class="r-' + exploreResult.servant.rarity + '">' + (_sdef ? _sdef.name : '僕人') + '</b>');
    }
    if(_ep.length) summary += ' ' + exploreResult.region + '：' + _ep.join(' · ') + '。';
  }
  if(overtime) summary += '（超過 8 小時，已進入休息模式）';
  state.logs.push({ t: now, html: '<b style="color:#4a90d9">[離線摘要]</b> ' + summary, items: exploreResult ? exploreResult.items : [], type: 'offline' });
  state.lastSeen = now;
  save();
  if(exploreResult && exploreResult.extraSealInfo && state.logs.length){
    var info = exploreResult.extraSealInfo;
    var last = state.logs[state.logs.length - 1];
    if(last && last.type === 'offline'){
      last.html += ' <span class="win">獲得 ' + info.name + ' 信物 ×' + info.count + '</span>';
    }
  }
  return 0;
}


