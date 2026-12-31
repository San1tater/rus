/* v17.5 hotfix batch applied */

'use strict';

window.computeScreenMetrics = function(W, H){
  const mpp = 1.7 / (H * CHAR_HEIGHT_FACTOR);
  const cw = W * mpp;
  const sr = cw * (1 - EXPLORE_HERO_X_RATIO);
  return { metersPerPixel: mpp, canvasWidthWorld: cw, screenRightWorld: sr, bgPixelsPerMeter: 1 / mpp };
};

window._exploreViewX = function(ex){
  ex = ex || window._explore;
  if(!ex) return 0;
  const tr = ex._cameraTransition;
  return tr && typeof tr.viewX === 'number' ? tr.viewX : ex.worldX;
};

window._explore = {
  active: false, worldX: 0, mode: 'walk', nodes: [], covers: [], totalLen: 0,
  region: null, routeIdx: 0, lastTick: 0, deadUntil: 0,
  combatEvent: null, _curNodeIdx: 0, _bgDirty: false,
  _lastBtrPhase: null, passengersFollowing: [],
  _slot0: 0, _slot1: 1, _lastRotate: 0,
  evacuatingPassengers: false, evacuateStartAt: 0, passengerSupportEnded: false,
  _currentSpeed: 0, corpses: [], _lootingUntil: 0, _corpseLootTriggered: false,
  _lastSaveAt: 0
};

const RADIO_COOLDOWN_MS = 1 * 60 * 1000;

window._isStealthMode = function(){ return !!(state.preferences && state.preferences.stealthMode); };
function _worldEnemyCanvas(){
  const zone = document.getElementById('zone1');
  if(!zone) return null;
  let cv = document.getElementById('explore-world-enemy-canvas');
  if(!cv){
    cv = document.createElement('canvas');cv.id = 'explore-world-enemy-canvas';
    cv.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:5;';
    zone.appendChild(cv);
  }
  const W = _viewW(zone), H = _viewH(zone), dpr = getCanvasDpr(1);
  if(cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)){
    cv.width = Math.round(W * dpr);cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px';cv.style.height = H + 'px';
  }
  return {cv:cv,ctx:cv.getContext('2d'),W:W,H:H,dpr:dpr};
}
window._renderExploreWorldEnemies = function(){
  /* 這是探索中的世界敵人層，不是潛行專屬畫布；顯示與否不得由行為模式切換。 */
  const c=window._combat;
  const enabled = (typeof currentTab === 'undefined' || currentTab === 'explore') && window._explore && window._explore.active && !(c&&c.active&&!c.resolved);
  if(!enabled){
    const old = document.getElementById('explore-world-enemy-canvas');if(old) old.remove();return;
  }
  const view = _worldEnemyCanvas();if(!view) return;
  const ex = window._explore, ctx = view.ctx, W = view.W, H = view.H;
  ctx.setTransform(view.dpr,0,0,view.dpr,0,0);ctx.clearRect(0,0,W,H);
  const sm = computeScreenMetrics(W,H), cameraX = window._exploreViewX(ex), now = _simNow();
  const playerR = getEntityDetectableR({isPlayer:true}), worldEnemies = [];
  for(const node of ex.nodes){
    for(const ev of node.events){
      if(ev.type !== 'combat' || ev.cleared || !ev.content) continue;
      const distance = Math.abs(ev.worldX - ex.worldX);
      for(let j = 0; j < ev.content.length; j++){
        const enemy = ev.content[j];
        if(!enemy || enemy.hp <= 0) continue;
        window._ensureWorldEnemyPosition(enemy,ev,j);
        worldEnemies.push(enemy);
        const enemyR = getEntityDetectableR(enemy);
        if(distance > playerR && distance > enemyR) continue;
        const sx = (EXPLORE_HERO_X_RATIO + ((enemy.worldX - cameraX) / sm.screenRightWorld) * (1 - EXPLORE_HERO_X_RATIO)) * W;
        if(sx < -100 || sx > W + 100) continue;
        const eh = H * CHAR_HEIGHT_FACTOR, fy = H * .95;
        const stateNow = getUnitAnimState(enemy,now), animName = stateNow.name, frame = computeAnimFrame(animName,stateNow.startTime,now);
        const rpg = window._enemyRpgLoadout ? window._enemyRpgLoadout(enemy) : null;
        const active = (enemy.hasRPG && enemy.rpgAmmo > 0 && rpg && rpg.w) ? {id:rpg.w,slot:'primary'} : _pmActiveWeapon(enemy);
        const eq = {head:enemy.helmet || null,top:enemy.body || null}, eqR = {head:enemy.rarity || '一般',top:enemy.rarity || '一般'};
        if(active) eq[active.slot] = active.id;
        const flip = typeof enemy._moveFlipX === 'boolean' ? enemy._moveFlipX : true;
        ctx.save();
        try{(window.drawHumanSprite || _raidDrawHuman)(ctx,sx,fy,eh/386,eq,eqR,animName,frame,active?active.slot:null,'enemy',flip,false,null,null,null,enemy);}catch(e){}
        ctx.restore();
      }
    }
  }
  /* 本函式只畫世界敵人；氣泡由下方統一指示器處理，避免兩層重複寫入。 */
};

/* rev-fix-detect-bubble: 探索（非隱蔽）模式也要有「已發現敵人」的距離氣泡。
   戰鬥進行中由戰鬥層統一渲染（同一份來源），這裡只在非戰鬥時補上，
   否則玩家要等交戰開始（受自身隱蔽半徑限制）才看得到遠處的敵人。 */
window._renderExploreEnemyIndicator = function(){
  const ex = window._explore;
  const _clear = function(){
    const a = document.getElementById('combat-frames'); if(a) a.innerHTML = '';
    const b = document.getElementById('combat-frames-left'); if(b) b.innerHTML = '';
  };
  if(!ex || !ex.active) return;
  if(typeof currentTab !== 'undefined' && currentTab !== 'explore'){ _clear(); return; }
  const c = window._combat;
  if(c && c.active && !c.resolved) return;
  const z1 = document.getElementById('zone1');
  if(!z1) return;
  if(typeof window._ensureCombatFrameLayers === 'function') window._ensureCombatFrameLayers();
  if(typeof computeScreenMetrics !== 'function') return;
  const sm = computeScreenMetrics(_viewW(z1), _viewH(z1));
  window._renderEnemyDistanceFrames([], ex.worldX, window._exploreViewX(ex), sm);
};
function _clearWorldEnemyCombatState(){
  const ex = window._explore, now = _simNow();
  if(!ex || !Array.isArray(ex.nodes)) return;
  for(const node of ex.nodes){
    for(const ev of node.events){
      if(ev.type !== 'combat' || !ev.content) continue;
      for(const enemy of ev.content){
        if(!enemy) continue;
        enemy._fireAnimName = null;enemy._fireAnimStart = 0;enemy._fireAnimUntil = 0;
        enemy._attackTarget = null;enemy._reloadEnd = 0;enemy._nextFireAt = now + 600;
        enemy._vx = 0;enemy._lastWorldX = enemy.worldX;enemy._moveAnimName = 'idle';enemy._moveAnimStart = now;enemy._mode = null;
        enemy._forceRunAnim = false;enemy._standingWait = false;
        if(window._unitAimPointTrack) window._unitAimPointTrack(enemy,null,now);
      }
    }
  }
}
window._setStealthMode = function(enabled){
  const next = !!enabled, ex = window._explore, support = window.BTRSupport;
  if(next===window._isStealthMode())return true;
  if(next){
    if(ex && ex.passengersFollowing && ex.passengersFollowing.length) _evac();
    if(support && support.active){
      if(support.phase === 'wreck' || support.phase === 'wreckPause'){
        if(typeof support._finishSupportAndLog === 'function') support._finishSupportAndLog();
        support._cleanup();support.active = false;
      } else {
        support.enterFastLeave();
      }
    }
  }
  state.preferences.stealthMode = next;
  if(next) _clearWorldEnemyCombatState();
  if(window._combat) window._combatCleanup();
  if(ex){ex.combatEvent = null;if(ex.mode === 'combat') ex.mode = 'walk';}
  save();
  if(typeof currentTab !== 'undefined' && currentTab === 'explore' && typeof renderEquipZone === 'function') renderEquipZone(document.getElementById('zone2'));
  window._renderExploreWorldEnemies();
  window._renderExploreEnemyIndicator();
  return true;
};

function _fallbackEnemy(){
return {
eid: 'raider', rarity: '一般', hp: 45, maxHp: 45, armor: 0, maxArmor: 0, armorLevel: 3,
primaryWeapon: { id: 'aks74u', rarity: '一般', ammoId: '5.45_ps', ammoInMag: 30, magsLeft: 2, magSize: 30, dmg: 56, penMM: 6 },
secondaryWeapon: null,
melee: { id: '6kh2', rarity: '一般' },
grenade: null,
hasRPG: false, rpgAmmo: 0,
helmet: 'ssh68', helmetRarity: '一般', body: 'paca', bodyRarity: '一般',
detectableR: 80, hitBase: 0.55, worldX: 0
};
}

const SEARCH_ANCHOR_ASSETS = new Set(['locker','cable_spool','crate_stack','tire_stack','barrel_cluster','sample_shelf','lab_bench','cage_rack','scrap_metal','mush_cluster','stack_small','generator','valve','extinguisher','dead_tree','tree_pine','twisted_root','cooling_fins','steel_column','rubble','workbench']);
function _searchAnchor(region, pi, worldX){
  if(!window.STRATA || !window.STRATA.ready()) return null;
  const route = window.STRATA.routeOf(region, pi);
  if(!route) return null;
  let best = null;
  for(const el of route.els || []){
    if(el.t !== 'prop' || !SEARCH_ANCHOR_ASSETS.has(el.a) || typeof el.x !== 'number') continue;
    const distance = Math.abs(el.x - worldX);
    if(distance <= 3 && (!best || distance < best.distance)) best = {el:el, distance:distance};
  }
  return best ? {id:best.el.id, asset:best.el.a, worldX:best.el.x} : null;
}

function _genMap(region, pi){
  const rs = ROUTES[region];
  if(!rs || !rs[pi]) return { nodes: [], totalLen: 0 };
  const path = rs[pi];
  const nodes = [];
  let cur = 0;
  const _indoorR = { '廢棄工廠':1, '廢棄實驗室':1, '廢土核心':1 };
  const _outK = /公路|車隊|加油站|收費站|隧道口|集結|小路|農舍|涵洞|山脊|鐵道|信號塔|貨運|灘頭|枯樹林|泥沼|廢船|祭壇|沼心|腐水|孢子|沉沒|外圍|哨塔|高架|通風井|管道區|反應爐|核心|熔爐|卸貨|裝卸|車間|鍋爐|儲油|油罐/;
  const _inK = /室|門|廳|房|庫|間|井|槽|廊|梯|通道|管道|隧道|檢修|排水|維修|動力|主控|樣本|更衣|消毒|觀察|儲藏|冷凍|動物|電梯|接待/;
  const _base = region.replace(/II$/,'');
  const authored = (window.STRATA && window.STRATA.ready()) ? window.STRATA.mapFor(region, pi) : null;
  for(let i = 0; i < path.nodes.length; i++){
    const name = path.nodes[i];
    const authoredNode = authored && authored.nodes[i];
    let indoor = !!_indoorR[_base];
    if(_outK.test(name)) indoor = false;
    if(_inK.test(name)) indoor = true;
    const len = authoredNode ? authoredNode.len : (indoor ? (30 + Math.random() * 20) : (100 + Math.random() * 50));
    const sx = cur, ex = cur + len;
    const evs = [];
    const evCount = authoredNode ? authoredNode.events.length : Math.max(1, Math.round(len / 24.5));
    const margin = 3;
    const span = Math.max(1, len - margin * 2);
    const base = span / evCount;
    for(let k = 0; k < evCount; k++){
      const authoredEvent = authoredNode && authoredNode.events[k];
      let pos, t;
      if(authoredEvent){
        pos = authoredEvent.worldX;
        t = authoredEvent.type;
      } else {
        pos = sx + margin + base * (k + 0.5);
        const jit = Math.max(-Math.abs(base * 0.3), Math.min(Math.abs(base * 0.3), (Math.random() - 0.5) * base * 0.6));
        pos = Math.max(sx + 2, Math.min(ex - 2, pos + jit));
        const r = Math.random();
        t = r < 0.6 ? 'combat' : (r < 0.85 ? 'search' : 'empty');
      }
      const e = { worldX: pos, type: t, cleared: false, content: null, region: region };
      if(t === 'search'){
        const anchor = _searchAnchor(region, pi, pos);
        if(anchor){e.worldX = anchor.worldX;e.searchAnchor = anchor;}
      }
      if(authoredEvent){
        e.id = authoredEvent.id;
        if(authoredEvent.cover) e.cover = Object.assign({}, authoredEvent.cover);
      }
      if(t === 'combat'){
        const tier = region.endsWith('II') ? 2 : 1;
        let n = (window._enemyCountForRegion ? window._enemyCountForRegion(region) : (1 + Math.floor(Math.random() * 3)));
        /* 區域血量倍率接入（原本只定義未使用 → 難度梯度失效）；
           區域人數上限 maxEnemies 同理。 */
        const _regDef = REGIONS[region] || {};
        if(_regDef.maxEnemies && n > _regDef.maxEnemies) n = _regDef.maxEnemies;
        const _hpMult = (typeof _regDef.enemyHpMult === 'number' && _regDef.enemyHpMult > 0) ? _regDef.enemyHpMult : 1;
        e.content = [];
        for(let m = 0; m < n; m++){
          try {
            const inst = (typeof generateEnemyInstance === 'function') ? generateEnemyInstance(pick(REGIONS[region].enemies), tier, _hpMult, region) : null;
            if(inst) e.content.push(inst);
          } catch(x){}
        }
        if(!e.content.length) e.content.push(_fallbackEnemy());
      } else if(t === 'search'){
        e.content = [];
        const n2 = 1 + Math.floor(Math.random() * 3);
        for(let m2 = 0; m2 < n2; m2++){
          const d = rollRegionDrop(region);
          if(d) e.content.push({ id: d.id, rarity: d.rarity, count: 1 + Math.floor(Math.random() * 3) });
        }
      }
      evs.push(e);
    }
    /* rev-fix-map-region: 節點記錄自己的 region / routeIdx */
    nodes.push({ idx: i, name: name, region: region, routeIdx: pi, startX: sx, endX: ex, events: evs });
    cur = ex;
  }
  const covers = authored && authored.covers ? authored.covers.map(function(cover){ return Object.assign({}, cover); }) : [];
  return { nodes: nodes, covers: covers, totalLen: cur, mapRevision: authored ? authored.revision : null };
}

/* 已走過且已結算的節點不再參與每幀掃描或佔用存檔；世界座標與 totalLen 保持不變。
   最後一節始終保留作空間錨點，未結算事件即使落後也不得刪除。 */
function _pruneExploreHistory(ex){
  if(!ex||!Array.isArray(ex.nodes)||ex.nodes.length<2)return false;
  const x=typeof ex.worldX==='number'?ex.worldX:0,last=ex.nodes.length-1;
  const nodes=ex.nodes.filter(function(node,idx){
    if(idx===last)return true;
    if(!node||typeof node.endX!=='number'||node.endX>=x-.5)return true;
    return !(node.events||[]).every(function(ev){return ev&&ev.cleared;});
  });
  if(nodes.length===ex.nodes.length)return false;
  ex.nodes=nodes;return true;
}
window._pruneExploreHistory=_pruneExploreHistory;

/* 世界延伸只由地圖邊界決定；潛行、步戰、載具與離線結算都呼叫同一入口。 */
function _appendExploreMap(ex){
  if(!ex||!Array.isArray(ex.nodes))return false;
  _pruneExploreHistory(ex);
  const regions=typeof getActiveRegions==='function'?getActiveRegions():[state.activeRegion||'廢棄工廠'];
  const valid=regions.filter(function(r){return r&&ROUTES[r]&&ROUTES[r].length;});
  if(!valid.length)return false;
  const region=valid[Math.floor(Math.random()*valid.length)],routes=ROUTES[region],route=Math.floor(Math.random()*routes.length),m=_genMap(region,route);
  if(!m||!m.nodes||!m.nodes.length)return false;
  const off=ex.totalLen||0;
  for(const node of m.nodes){
    node.startX+=off;node.endX+=off;
    for(const ev of node.events||[]){ev.worldX+=off;if(ev.cover)ev.cover.worldX+=off;}
  }
  for(const cover of m.covers||[]){if(typeof cover.worldX==='number')cover.worldX+=off;}
  ex.nodes=ex.nodes.concat(m.nodes);ex.covers=(ex.covers||[]).concat(m.covers||[]);ex.totalLen=off+(m.totalLen||0);
  _syncExploreWorld();return true;
}
window._appendExploreMap=_appendExploreMap;

function _ensureES(region, ri){
  if(!state.explore) state.explore = {};
  const k = region + '#' + ri;
  let ex = state.explore[k];
  const revision = (window.STRATA && window.STRATA.ready() && window.STRATA.map()) ? window.STRATA.map().revision : null;
  if(ex && revision && ex.mapRevision !== revision) ex = null;
  if(!ex || !ex.nodes || !ex.nodes.length){
    const m = _genMap(region, ri);
    ex = { nodes: m.nodes, covers: m.covers, totalLen: m.totalLen, worldX: 0, routeIdx: ri, mapRevision: m.mapRevision };
    state.explore[k] = ex;
  }
  /* 舊存檔事件補回地圖所屬區域，供地區掉落與載具信物判定使用。 */
  if(ex && Array.isArray(ex.nodes)){
    for(var _ni = 0; _ni < ex.nodes.length; _ni++){
      var _nd = ex.nodes[_ni];
      if(!_nd || !Array.isArray(_nd.events)) continue;
      for(var _ei = 0; _ei < _nd.events.length; _ei++){
        var _ev = _nd.events[_ei];
        if(_ev && !_ev.region) _ev.region = _nd.region || region;
      }
    }
  }
  return ex;
}

/* rev-fix-speed-unify: 速度計算底層共用 */
window._walkSpeedMs = function(w){
  var _free = (typeof WEIGHT_FREE_KG !== 'undefined') ? WEIGHT_FREE_KG : 20;
  var _pen = (typeof WEIGHT_PENALTY_PER_KG !== 'undefined') ? WEIGHT_PENALTY_PER_KG : 0.05;
  return 1.4 / (1 + Math.max(0, (w || 0) - _free) * _pen);
};
window._vehicleSpeedKmh = function(vid){
  var s = 80;
  if(typeof VEHICLES !== 'undefined' && VEHICLES[vid] && VEHICLES[vid].speedRoad) s = VEHICLES[vid].speedRoad;
  if(typeof hasCrewTalent === 'function' && hasCrewTalent('driver', 'driver_instinct')) s *= 1.10;
  return s;
};
function _getPlayerWalkSpeed(){
  const _w = (typeof getTotalWeight === 'function') ? getTotalWeight() : 0;
  return window._walkSpeedMs(_w);
}

/* rev-fix-position: 从 25-boot.js 移入。 */
window._calcSpeedDisplay = function(){
  /* 面板 = 當下實際速度，不再自己算一套 */
  var ex = window._explore;
  if(ex && ex.active && typeof ex._currentSpeed === 'number'
     && (typeof currentTab === 'undefined' || currentTab === 'explore')){
    return ex._currentSpeed;
  }
  var w = (typeof getTotalWeight === 'function') ? getTotalWeight() : 0;
  return window._walkSpeedMs(w);
};

/* 載具道路速度由 BTRSupport 統一換算並積分。 */

function _computeTS(now){
  /* 載具只發佈實際速度；探索不再建立第二條目標速度或加速度曲線。 */
  const b = window.BTRSupport;
  if(b && b.active && b.phase !== 'wreck' && typeof b._vehicleSpeed === 'number') return b._vehicleSpeed;
  return _getPlayerWalkSpeed();
}

function _curNodeIdx(){
  const ex = window._explore;
  for(let i = 0; i < ex.nodes.length; i++){
    if(ex.worldX >= ex.nodes[i].startX && ex.worldX < ex.nodes[i].endX) return i;
  }
  return Math.max(0, ex.nodes.length - 1);
}

/* [v178 R4] 缺陷C：全域清掃「敵人已全死但 cleared 未置 true」的戰鬥事件。
 * 覆蓋載具撞死、濺射击殺、互炸死等所有死法（步戰由 _resolve(true) 兜底，此處為冗餘防守）。
 * 每幀掃一次，絕大多數事件已 cleared 直接 continue，成本可忽略。 */
function _cleanupDeadEvents(){
  const ex = window._explore;
  if(!ex || !ex.nodes) return;
  for(let _ni = 0; _ni < ex.nodes.length; _ni++){
    const _evs = ex.nodes[_ni].events;
    for(let _ei = 0; _ei < _evs.length; _ei++){
      const _ev = _evs[_ei];
      if(_ev.cleared) continue;
      if(_ev.type !== 'combat') continue;
      if(!_ev.content || !_ev.content.length){ _ev.cleared = true; continue; }
      let _anyAlive = false;
      for(let _k = 0; _k < _ev.content.length; _k++){
        if(_ev.content[_k] && _ev.content[_k].hp > 0){ _anyAlive = true; break; }
      }
      if(!_anyAlive){
        _ev.cleared = true;
        if(typeof _settleCombatEvent === 'function') _settleCombatEvent(_ev);
      }
    }
  }
}

function _nextEvent(){
  const ex = window._explore;
  let best = null;
  for(let i = 0; i < ex.nodes.length; i++){
    for(let j = 0; j < ex.nodes[i].events.length; j++){
      const ev = ex.nodes[i].events[j];
      if(ev.cleared) continue;
      const d = ev.worldX - ex.worldX;
      if(d < -0.5) continue;
      /* [v178 R4] 全死未清的戰鬥事件不再占位 */
      if(ev.type === 'combat' && ev.content && ev.content.length){
        let _allDead178 = true;
        for(let _k = 0; _k < ev.content.length; _k++){
          if(ev.content[_k] && ev.content[_k].hp > 0){ _allDead178 = false; break; }
        }
        if(_allDead178) continue;
      }
      if(!best || d < best._d){ best = ev; best._d = d; }
    }
  }
  return best;
}

/* 可搜索狀態中的下一個到達點；交戰中的位移由還擊與掩體狀態機決定。 */
function _nextSearchStopX(){
  const ex=window._explore;
  if(!ex||!Array.isArray(ex.nodes))return Infinity;
  const x=ex.worldX;
  let stop=Infinity;
  for(const node of ex.nodes){
    for(const ev of node.events){
      if(ev.cleared||ev.type!=='search')continue;
      /* 未搜索的目標必須停在事件點本體：只夾 ±0.5m 窗口會讓大步長或戰鬥推移
         直接越過物資點，導致玩家走過卻沒搜集。屍體用的是同樣的夾法。 */
      if(x<ev.worldX)stop=Math.min(stop,ev.worldX);
      else if(x<=ev.worldX+.5)stop=Math.min(stop,x);
    }
  }
  for(const corpse of ex.corpses||[]){
    if(!corpse.enemy||corpse.looted||corpse.enemy._lootDone)continue;
    const d=corpse.worldX-x;
    if(d>0)stop=Math.min(stop,corpse.worldX);
    else if(d>=-.5)stop=Math.min(stop,x);
  }
  return stop;
}

/* rev-fix-support-search: 支援會話＝步戰會話裡有存活且未撤退的載員（不依賴特定技能）。 */
function _hasLivingPassenger(c){
  if(!c || !c.active || c.resolved) return false;
  const allies = c.allies || [];
  for(let i = 1; i < allies.length; i++){
    const a = allies[i];
    if(!a || !a.isPassenger || a.hp <= 0 || a._retreating) continue;
    return true;
  }
  return false;
}
function _combatHasLiveContact(c){
  if(!c || !c.active || c.resolved) return false;
  if(c.sceneType !== 'foot') return true;
  const now = _simNow();
  if(c._hurtUntil && now < c._hurtUntil) return true;
  if(c.bullets && c.bullets.some(function(b){ return !b._resolved; })) return true;
  const p = c.allies && c.allies[0];if(!p) return true;
  const pw = typeof _getPW === 'function' ? _getPW() : null;
  const playerRange = pw && pw.def && typeof _rangeOfWeaponDef === 'function' ? _rangeOfWeaponDef(pw.def) : 0;
  for(const enemy of c.enemies || []){
    if(!enemy || enemy.hp <= 0) continue;
    const dist = Math.abs(enemy.worldX - p.worldX);
    if(playerRange > 0 && window.canEngage(playerRange,enemy,dist)) return true;
    const enemyRange = typeof _eRange === 'function' ? _eRange(enemy) : 0;
    if(enemyRange > 0 && window.canEngage(enemyRange,p,dist)) return true;
  }
  return false;
}

/* ============== 背景 ============== */
function _renderBg(){
  if(typeof currentTab !== 'undefined' && currentTab !== 'explore') return;
  const ex = window._explore;
  const idx = _curNodeIdx();
  const node = ex.nodes[idx];
  if(!node) return;
  /* rev-fix-map-region: 用節點自己的 region / routeIdx，處理拼接節點 */
  const _region = node.region || ex.region;
  const _ri = (node.routeIdx !== undefined) ? node.routeIdx : (ex.routeIdx || 0);
  if(window.STRATA && window.STRATA.ready()){
    const zone = document.getElementById('zone1');
    if(!window.STRATA.routeReady(_region,_ri)){
      window.STRATA.preloadRoute(_region,_ri);
      return;
    }
    if(zone)zone.style.visibility='';
    window.STRATA.mount(zone);
    window.STRATA.setRoute(_region, _ri);
    window.STRATA.frameNode(zone, node, window._exploreViewX(ex), _region, _ri);
  } else {
    /* 資料未就緒時不替換現有畫布，也不顯示其他地區的佔位圖。 */
    return;
  }
  const t = document.querySelector('#zone1 .zone-title');
  if(t) t.innerHTML = uiStaticIconHtml('nav-explore',14) + ' ' + escapeHtml(_region.replace(/II$/,' II') + ' · ' + node.name);
  ex._bgDirty = false;
}

function _exploreRouteSeam(viewX){
  const ex=window._explore,z1=document.getElementById('zone1');
  if(!ex||!z1||!window.STRATA||!window.STRATA.ready()||!window.STRATA.frameSeam)return null;
  const W=_viewW(z1),H=_viewH(z1),sm=computeScreenMetrics(W,H),hr=EXPLORE_HERO_X_RATIO;
  const left=viewX-hr*W/sm.bgPixelsPerMeter-3,right=viewX+(1-hr)*W/sm.bgPixelsPerMeter+3;
  function region(n){return(n&&n.region)||ex.region;}
  function route(n){return n&&n.routeIdx!==undefined?n.routeIdx:(ex.routeIdx||0);}
  for(let i=0;i<ex.nodes.length-1;i++){
    const a=ex.nodes[i],b=ex.nodes[i+1];
    if(region(a)===region(b)&&route(a)===route(b))continue;
    const x=b.startX;
    if(x<left||x>right)continue;
    if(!window.STRATA.routeReady(region(a),route(a))){window.STRATA.preloadRoute(region(a),route(a));return null;}
    if(!window.STRATA.routeReady(region(b),route(b))){window.STRATA.preloadRoute(region(b),route(b));return null;}
    return{previous:a,next:b,x:x};
  }
  return null;
}
function _updateBgTransform(){
  if(typeof currentTab !== 'undefined' && currentTab !== 'explore') return;
  const z1 = document.getElementById('zone1');
  if(!z1) return;
  const ex = window._explore;
  if(window.STRATA && window.STRATA.ready()){
    const viewX=window._exploreViewX(ex),seam=_exploreRouteSeam(viewX);
    if(seam){
      window.STRATA.frameSeam(z1,seam.previous,seam.next,seam.x,viewX);
      if(window.CoverSystem)window.CoverSystem.render(z1,ex.nodes,viewX);
      return;
    }
    const node = ex.nodes[_curNodeIdx()];
    const region = (node && node.region) || ex.region;
    const routeIdx = (node && node.routeIdx !== undefined) ? node.routeIdx : (ex.routeIdx || 0);
    if(!window.STRATA.routeReady(region,routeIdx)){
      window.STRATA.preloadRoute(region,routeIdx);
      return;
    }
    if(z1.style.visibility) z1.style.visibility='';
    window.STRATA.frameNode(z1, node, viewX, region, routeIdx);
    if(window.CoverSystem) window.CoverSystem.render(z1, ex.nodes, viewX);
    return;
  }
  /* Strata 未就緒時不替換現有畫布，不顯示其他地區的佔位圖。 */
}

const _bgPreloadCache = new Set();
function preloadExploreBackgrounds(){
  const ex = window._explore;
  if(window.STRATA && window.STRATA.ready()){
    if(window.__assetWarm) window.STRATA.preloadAll();
    else window.STRATA.preloadRoute(ex.region, ex.routeIdx || 0);
    return window.STRATA.meta() ? Object.keys(window.STRATA.meta()).length : 0;
  }
  let queued = 0;
  for(const region in REGIONS){
    const key = REGION_KEYS[region.replace(/II$/,'')];
    if(!key) continue;
    const routes = ROUTES[region];
    if(!routes) continue;
    for(let r = 0; r < routes.length; r++){
      const route = routes[r];
      if(!route || !route.nodes) continue;
      for(let n = 0; n < route.nodes.length; n++){
        const _p = 'images/bg/explore/' + key + '_r' + r + '_n' + n + '.png';
        const url = _p + assetSuffix(_p);
        if(_bgPreloadCache.has(url)) continue;
        _bgPreloadCache.add(url);
        /* 探索背景也走同一資源清單與解碼快取，不另建無登錄的 Image。 */
        getHeroImg(_p);
        queued++;
      }
    }
  }
  return queued;
}

/* ============== 伴隨載員 ============== */
function _updatePT(){
  if(!_simCanRender())return;
  const ex = window._explore;
  const l = ex.passengersFollowing || [];
  if(!l.length){ ex._rotationOffset = 0; ex._lastRotateAt = 0; return; }
  const _nowMs = Date.now();
  const _c = window._combat;
  const _inCombat = !!(_c && _c.active);
  const _alliesBySrvId = {};
  if(_inCombat){
    for(let i = 1; i < _c.allies.length; i++){
      const a = _c.allies[i];
      if(a.isPassenger && a.srv) _alliesBySrvId[a.srv.id] = a;
    }
  }
  const aliveIds = [];
  const idToIdx = {};
  for(let i = 0; i < l.length; i++){
    const s = l[i];
    if(!s.srv) continue;
    if(s._retreating) continue;
    if(s.srv._injuredDown) continue;
    if(typeof s.srv.hp === 'number' && s.srv.hp <= 0) continue;
    if(s.srv.injuredUntil && s.srv.injuredUntil > _nowMs) continue;
    if(_inCombat && _alliesBySrvId[s.srv.id]){
      const a = _alliesBySrvId[s.srv.id];
      if(a._injuredDown || a.hp <= 0) continue;
    }
    aliveIds.push(s.srv.id);
    idToIdx[s.srv.id] = i;
  }
  const n = aliveIds.length;
  if(!n){ ex._rotationOffset = 0; ex._lastRotateAt = 0; return; }
  if(typeof ex._rotationOffset !== 'number' || ex._rotationOffset < 0 || ex._rotationOffset >= n){
    ex._rotationOffset = 0;
  }
  /* [v186 H29] 移除 rotate——载员位置固定，不轮换。
     rotate 会导致 targetX 从 0.35 突变到 -0.12，screenX 平滑追新 targetX 滑行 0.47 屏宽。
     用户明示：没要求 rotate。 */
  ex._rotationOffset = 0;
  ex._lastRotateAt = 0;
  for(let j = 0; j < n; j++){
    const id = aliveIds[(j + ex._rotationOffset) % n];
    const idx = idToIdx[id];
    if(idx == null) continue;
    if(j === 0) l[idx].targetX = 0.35;
    else if(j === 1) l[idx].targetX = 0.15;
    else l[idx].targetX = -0.12 - 0.12 * (j - 2);
  }
  for(let i2 = 0; i2 < l.length; i2++){
    if(l[i2]._retreating){
      if(typeof l[i2].targetX !== 'number' || l[i2].targetX < 1.8){
        l[i2].targetX = 1.8 + i2 * 0.05;
      }
    }
  }
}

const DISEMBARK_CLIP_MS = window.DISEMBARK_CLIP_MS || 600;
const DISEMBARK_INTERVAL_MS = 200;
const DISEMBARK_SLOT_GAP = 0.6;
/* 載員一般前進與出艙赴位共用既有步行速度；與上下車淡入時間無關。 */
const PASSENGER_ADVANCE_SPEED = 1.4;
const PASSENGER_RUN_SPEED = 2.8;
/* 乘客屏幕位置只有一條世界投影；出艙裁切不得另換錨點。 */
function _passengerProjectX(worldX, ex, sm){
  const range = (sm && sm.screenRightWorld) || 1;
  return EXPLORE_HERO_X_RATIO + ((worldX - window._exploreViewX(ex)) / range) * (1 - EXPLORE_HERO_X_RATIO);
}

function _disembark(){/*PM-GATE*/if(window._isBossSweep&&window._isBossSweep())return;var _bG=window.BTRSupport;if(_bG&&_bG._disembarked)return;if(_bG)_bG._disembarked=true;
  const ex = window._explore;
if(window.BTRSupport) window.BTRSupport._disembarked = true;
  if(!ex.passengersFollowing) ex.passengersFollowing = [];
  const _oldList = ex.passengersFollowing.slice();
  for(let i = 0; i < _oldList.length; i++){
    const it = _oldList[i];
    if(!it._retreating){
      it._retreating = true;
      it._retreatSpeed = true;
      it.targetX = 1.8 + i * 0.05;
    }
  }
  const _retreatingList = _oldList.filter(function(it){ return it._retreating; });
  /* rev-bug-disembark-vid: 用 BTRSupport.vehicleId（启动时锁定）而非 garage.currentVehicle。
   * 原逻辑读 garage.currentVehicle：玩家在 T-80U 支援期间把车库切到 BMD-4，
   * 支援结束时读 bmd4（cap=5）→ 把车队配置的乘客塞进 ex.passengersFollowing，
   * 但 T-80U 不能载人，产生幽灵乘客。 */
  const _btrD = window.BTRSupport;
  const vid = (_btrD && _btrD.vehicleId) ? _btrD.vehicleId
            : ((typeof _garageInitState === 'function' && _garageInitState()) ? (_garageInitState().currentVehicle || 'btr80') : 'btr80');
  const cap = (window.CARRIER_CAPACITY && window.CARRIER_CAPACITY[vid]) ? window.CARRIER_CAPACITY[vid] : 0;
  if(cap <= 0){
    /* rev-fix-disembark-cap0: 当前载具无载员容量（T-80 系列等），清空 passengersFollowing。
     * 原逻辑保留 _retreatingList 会全部 _retreating=true 残留 → _tick 无战斗分支跳过 → worldX 冻结。
     * 载员仍在 state.station.passengers 中，下次召唤有容量的载具时 _disembark 会重建。 */
    ex.passengersFollowing = [];
    ex._rotationOffset = 0;
    ex._lastRotateAt = 0;
    return;
  }
  /* rev-fix-disembark-snapshot: 支援中讀快照，車站修改不影響當前乘組/載員 */
  const st = window._getLiveStation();
  if(!st || !Array.isArray(st.passengers)){
    /* rev-fix-disembark-cap0: station 数据异常，清空 passengersFollowing 防御性兜底。
     * 原逻辑保留 _retreatingList 会全部 _retreating=true 残留 → worldX 冻结。 */
    ex.passengersFollowing = [];
    ex._rotationOffset = 0;
    ex._lastRotateAt = 0;
    return;
  }
  const _nowMs = Date.now();
const _rideIds = (window.BTRSupport && Array.isArray(window.BTRSupport._rosterIds)) ? window.BTRSupport._rosterIds : ((typeof window._vehicleRosterIds === 'function') ? window._vehicleRosterIds(vid, st) : null);
  /* rev-fix-disembark-rebuild: 无条件重建，不以 _retreatingList 为起点
   * （避免旧载员 _retreating=true 残留 → _tick 无战斗分支跳过 worldX 更新 → 世界定位冻结） */
  const _livePass = (state.station && Array.isArray(state.station.passengers)) ? state.station.passengers : [];
  const _fxD = document.getElementById('explore-fx');
  const _smD = window.computeScreenMetrics(_viewW(_fxD), _viewH(_fxD));
  /* 出艙事件先完成本幀車體世界採樣，艙口與後續車體投影共用同一位置。 */
  if(_btrD && _btrD.active && typeof _btrD._updateWorldMotion === 'function') _btrD._updateWorldMotion(_simNow());
  /* 先由車體世界位置與實車艙口比例求世界座標，屏幕只負責投影。 */
  const _renderedVehicleLengthM = _btrD && _btrD.targetW > 0 ? _btrD.targetW / _smD.bgPixelsPerMeter : window.SceneModel.vehicleLengthMeters(vid);
  const _hatchWorldX = (_btrD && typeof _btrD.vehicleWorldX === 'number' && typeof _btrD.doorOffsetRatio === 'number')
    ? _btrD.vehicleWorldX + _btrD.doorOffsetRatio * _renderedVehicleLengthM
    : ex.worldX;
  const _newList = [];
  let _newCount = 0;
  const _disembarkBaseAt = _simNow();
  for(let i = 0; i < st.passengers.length; i++){
    if(ex.passengerSupportEnded || _newCount >= cap) break;
    const p = st.passengers[i];
    const srv = state.servants.find(function(s){ return s.id === p.srvId; });
    /* rev-eq-lock: 裝備讀召喚鎖，消耗品綁 live，避免快照釋放後失效 */
    var _lp = null;
    for(var _li = 0; _li < _livePass.length; _li++){
      if(_livePass[_li] && _livePass[_li].srvId === p.srvId){ _lp = _livePass[_li]; break; }
    }
    const _pLive = _lp || p;
    if(!srv) continue;
if(_rideIds && _rideIds.indexOf(srv.id) < 0) continue;
    if(srv.injuredUntil && srv.injuredUntil > _nowMs) continue;
    if(typeof srv.hp === 'number' && srv.hp <= 0) continue;
    if(srv._injuredDown) srv._injuredDown = false;
    const _spawnAt = _disembarkBaseAt + _newCount * DISEMBARK_INTERVAL_MS;
    _newList.push({
      srv: srv, p: _pLive,
      screenX: 0.35,
      targetX: 0.35,
      worldX: _hatchWorldX,
      animFrame: 0, animNext: 0, fadeIn: 1,
      clipH: 0,
      _spawnAt: _spawnAt,
      /* 完整顯示出艙後才允許世界位移；兩個階段共用同一時間基準。 */
      _moveAfter: _spawnAt + DISEMBARK_CLIP_MS
    });
    _newCount++;
  }
  ex.passengersFollowing = _newList;
  if(_btrD && _btrD.active && (_btrD.phase === 'exit' || _btrD.phase === 'wreckPause')){
    /* 記錄真實艙口與載員戰位；載員先排開，玩家最後淡入。 */
    const _slotMap = {};
    for(let i = 0; i < _newList.length; i++){
      _slotMap[_newList[i].srv.id] = _hatchWorldX + (i + 1) * DISEMBARK_SLOT_GAP;
      _newList[i]._disembarkTargetX = _slotMap[_newList[i].srv.id];
    }
    _btrD._disembarkPlan = {
      ids: _newList.map(function(it){ return it.srv.id; }),
      readyIds: new Set(), hatchWorldX: _hatchWorldX,
      slots: _slotMap, playerStartAt: _disembarkBaseAt + _newList.length * DISEMBARK_INTERVAL_MS, playerDone: false
    };
    _btrD.playerClipH = 0;
    /* 玩家世界位置在出艙事件中確定；相機只從舊觀察位置平滑追蹤。 */
    const _cameraFromX = ex.worldX;
    ex.worldX = _hatchWorldX;
    const _combatDisembark = window._combat;
    if(_combatDisembark && _combatDisembark.allies && _combatDisembark.allies[0]) _combatDisembark.allies[0].worldX = _hatchWorldX;
    ex._cameraTransition = {
      fromWorldX: _cameraFromX, toWorldX: _hatchWorldX, viewX: _cameraFromX,
      startAt: _simNow(), duration: DISEMBARK_CLIP_MS
    };
    if(typeof heroAnim !== 'undefined') heroAnim._motionWorldX = _hatchWorldX;
  }
  if(window._combat && window._combat.active && (window._combat.sceneType === 'foot' || window._combat.sceneType === 'vehicle') && typeof window._appendWreckPassengers === 'function'){
    window._appendWreckPassengers(window._combat);
  }
  /* rev-fix-disembark-allies-sync:
   * 场景：wreck 阶段 _resolveVehicleLeave 把 _combat.sceneType 改为 'foot' 但 active 仍为 true。
   * 此时无战斗分支 `if(!window._combat || !window._combat.active)` 不跑；
   * _tickAlliesPositions 会遍历 c.allies，但这些载员在 _evac 时被设为 _retreating=true → 跳过 → worldX 冻结。
   * passengersFollowing 重建后的新对象无法通过同步代码更新 → 世界定位冻结。
   * 修复：清 c.allies 中对应载员的 _retreating，并同步 worldX 到新对象的值。 */
  if(window._combat && window._combat.active && Array.isArray(window._combat.allies)){
    const _newBySrvId = {};
    for(const _it of _newList){
      if(_it.srv) _newBySrvId[_it.srv.id] = _it;
    }
    for(let _ci = 1; _ci < window._combat.allies.length; _ci++){
      const _a = window._combat.allies[_ci];
      if(!_a.isPassenger || !_a.srv) continue;
      const _newIt = _newBySrvId[_a.srv.id];
      if(_newIt){
        _a._retreating = false;
        _a.worldX = _newIt.worldX;
        _a._spawnAt = _newIt._spawnAt;
        _a._moveAfter = _newIt._moveAfter;
        _a._disembarkTargetX = _newIt._disembarkTargetX;
        _a._mode = null;
        _a._lastWorldX = _a.worldX;
      }
    }
  }
  ex._rotationOffset = 0;
  ex._lastRotateAt = 0;
  ex.evacuatingPassengers = false;
_updatePT();
window._ptSyncSlots(ex);
for(let i = 0; i < ex.passengersFollowing.length; i++){
const it = ex.passengersFollowing[i];
if(it._retreating) continue;
it.screenX = _passengerProjectX(it.worldX, ex, _smD);
}
}

function _evac(){
  const ex = window._explore;
  if(!ex.passengersFollowing || !ex.passengersFollowing.length) return;
  /* 任何撤退都終止本次支援；之後切換模式或重建戰鬥不得把載員拉回。 */
  ex.passengerSupportEnded = true;
  if(ex.evacuatingPassengers) return;
  ex.evacuatingPassengers = true;
  ex.evacuateStartAt = _simNow();
  /* rev145: 同步 _combat.allies 的 _retreating，讓 _autoFireFoot 載員循環跳過（停止射擊） */
  const _cEvac145 = window._combat;
  const _alliesBySrvId145 = {};
  if(_cEvac145 && _cEvac145.active && Array.isArray(_cEvac145.allies)){
    for(let _i145 = 1; _i145 < _cEvac145.allies.length; _i145++){
      const _a145 = _cEvac145.allies[_i145];
      if(_a145.isPassenger && _a145.srv) _alliesBySrvId145[_a145.srv.id] = _a145;
    }
  }
  for(let i = 0; i < ex.passengersFollowing.length; i++){
    const it = ex.passengersFollowing[i];
    if(!it._retreating){
      it._retreating = true;
      it._retreatSpeed = true;
    }
    /* [v195d] 清殘留等待標誌，撤離時播 run 而非被 idle 壓住。 */
    it._standingWait = false;
    it._forceRunAnim = true;
    it.targetX = 1.8 + i * 0.05;
    if(it.srv && _alliesBySrvId145[it.srv.id]){
      _alliesBySrvId145[it.srv.id]._retreating = true;
    }
  }
}

function _passengerState(){
  const c = window._combat;
  const inCombat = !!(c && c.active);
  const allies = {};
  if(inCombat && Array.isArray(c.allies)){
    for(let i = 1; i < c.allies.length; i++){
      const a = c.allies[i];
      if(a && a.isPassenger && a.srv) allies[a.srv.id] = a;
    }
  }
  return { combat: c, inCombat: inCombat, allies: allies };
}

function _passengerDown(it, state, nowWall){
  if(!it || !it.srv) return false;
  if(it.srv._injuredDown) return true;
  if(typeof it.srv.hp === 'number' && it.srv.hp <= 0) return true;
  if(it.srv.injuredUntil && it.srv.injuredUntil > nowWall) return true;
  const a = state && state.allies ? state.allies[it.srv.id] : null;
  return !!(a && (a._injuredDown || a.hp <= 0));
}

function _tickPassengerWorld(now){
  const ex = window._explore;
  if(!ex.passengersFollowing) ex.passengersFollowing = [];
  if(ex.passengersFollowing.some(function(it){return it&&it._retreating;})) ex.passengerSupportEnded = true;
  const stationPass = (state.station && Array.isArray(state.station.passengers)) ? state.station.passengers : [];
  ex.passengersFollowing = ex.passengersFollowing.filter(function(it){
    if(!it || !it.srv) return false;
    if(!(state.servants || []).some(function(s){ return s.id === it.srv.id; })) return false;
    return stationPass.some(function(p){ return p.srvId === it.srv.id; });
  });
  const dt = Math.min(0.1, Math.max(0, (now - (ex._lastPassengerWorldTick || now)) / 1000));
  ex._lastPassengerWorldTick = now;
  if(!ex.passengersFollowing.length){ _updatePT(); return; }
  const ps = _passengerState();
  const fx = document.getElementById('explore-fx');
  const sm = fx ? computeScreenMetrics(_viewW(fx),_viewH(fx)) :
    (ps.combat && ps.combat.sm ? ps.combat.sm : computeScreenMetrics(400, 500));
  const nowWall = Date.now();
  for(const it of ex.passengersFollowing){
    const ally = it.srv ? ps.allies[it.srv.id] : null;
    const down = _passengerDown(it, ps, nowWall);
    if(down){
      const stamp = (ally && ally._deathStart) || it.srv._deathStart || it._deathStart || now;
      it._deathStart = stamp;
      it.srv._deathStart = stamp;
      if(ally) ally._deathStart = stamp;
      if(typeof it.srv._corpseWorldX !== 'number') it.srv._corpseWorldX = (ally && typeof ally.worldX === 'number') ? ally.worldX : ((typeof it.worldX === 'number') ? it.worldX : ex.worldX);
      it._corpseWorldX = it.srv._corpseWorldX;
    } else {
      it._deathStart = null;
      it._corpseWorldX = null;
      it.srv._corpseWorldX = null;
      if(it.srv.hp > 0 && !it.srv._injuredDown) it.srv._deathStart = null;
    }
    if(!down && it._retreating){
      const currentX = (typeof it.worldX === 'number') ? it.worldX : ex.worldX;
      it.worldX = currentX + PASSENGER_RUN_SPEED * dt;
      if(ally) ally.worldX = it.worldX;
    }
    const worldX = down ? it._corpseWorldX : (ally && typeof ally.worldX === 'number' ? ally.worldX :
      ((typeof it.worldX === 'number') ? it.worldX : ex.worldX));
    it._renderWorldX = worldX;
    it.screenX = _passengerProjectX(worldX, ex, sm);
  }
  _updatePT();
  window._ptSyncSlots(ex);
}

function _cleanPC(){
  const fx = document.getElementById('explore-fx');
  if(fx && fx._pc){
    for(const k in fx._pc){ try { fx._pc[k].remove(); } catch(e){} }
    fx._pc = {};
  }
  if(fx && fx._passengerCanvasSet){
    try { fx._passengerCanvasSet.alive.remove(); } catch(e){}
    try { fx._passengerCanvasSet.dead.remove(); } catch(e){}
    fx._passengerCanvasSet = null;
  }
  try {
    const _pl = document.getElementById('explore-passengers-layer');
    if(_pl) _pl.innerHTML = '';
    const _cl = document.getElementById('explore-corpses-layer');
    if(_cl) _cl.innerHTML = '';
  } catch(e){}
}

function _passengerCanvasSet(fx){
  const W = _viewW(fx),H = _viewH(fx);
  let set = fx._passengerCanvasSet;
  if(!set){
    const alive = document.createElement('canvas'), dead = document.createElement('canvas');
    alive.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:7;';
    dead.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:21;';
    set = { alive:alive, dead:dead, aliveCtx:alive.getContext('2d'), deadCtx:dead.getContext('2d') };
    fx._passengerCanvasSet = set;
  }
  const pw = Math.max(2, Math.round(W * 2)), ph = Math.max(2, Math.round(H * 2));
  for(const cv of [set.alive, set.dead]){
    if(cv.width !== pw) cv.width = pw;
    if(cv.height !== ph) cv.height = ph;
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';
  }
  set.aliveCtx.setTransform(2,0,0,2,0,0);
  set.deadCtx.setTransform(2,0,0,2,0,0);
  return set;
}

function _drawP(fx, key, px, fxH, item, evac, now, animOverride, legOverride, fallProgress, flipX, record){
/*PM-STANCE*/
var isDead=(animOverride==='dead');
var cw=fxH*(isDead?2.0:1.2),chh=fxH;
var set=_passengerCanvasSet(fx);
if(typeof _raidDrawHuman!=='function')return;
var p=item.p;
var _eqSrc=window._passengerEq(item.srv&&item.srv.id,p);
var eq={head:_eqSrc.helmet||null,top:_eqSrc.body||null,primary:_eqSrc.primaryWeapon||null};
var eqR={head:_eqSrc.helmetRarity||'一般',top:_eqSrc.bodyRarity||'一般',primary:_eqSrc.primaryWeaponRarity||'一般'};
var wps=_eqSrc.primaryWeapon?'primary':null;
var animN=animOverride||'idle';
if(typeof item.animStart!=='number'||item._lastAnimN!==animN){item.animStart=now;item._lastAnimN=animN;}
var fi=(typeof computeAnimFrame==='function')?computeAnimFrame(animN,item.animStart,now):0;
if(isDead){var da=(typeof GAME_ANIMS!=='undefined'&&GAME_ANIMS.dead)?GAME_ANIMS.dead:{frameCount:12,fps:12};
var st=item._deathStart||(item.srv&&item.srv._deathStart);
if(typeof st==='number')fi=Math.min(da.frameCount-1,Math.floor(Math.max(0,now-st)/(1000/da.fps)));
else fi=da.frameCount-1;}
item.animFrame=fi;
var _g=window._passengerSpriteGeom(chh,px),sc=_g.s;
if(item.fadeIn<1)item.fadeIn=Math.min(1,(item.fadeIn||0)+0.03);
if(item.clipH===undefined)item.clipH=1;
else if(item.clipH<1&&typeof item._spawnAt==='number'){var el=now-item._spawnAt;item.clipH=(el>=DISEMBARK_CLIP_MS)?1:(el<=0?0:el/DISEMBARK_CLIP_MS);}
var poseKey='';if(item._combatUnit&&eq.primary&&window._unitWeaponPose)poseKey=window._unitWeaponPose(item._combatUnit,!!flipX,eq.primary,now).worldAngle.toFixed(1);
var frameKey=[px.toFixed(2),animN,fi,!!flipX,eq.head,eq.top,eq.primary,eqR.head,eqR.top,eqR.primary,item.fadeIn,item.clipH,JSON.stringify(legOverride||null),poseKey].join('|');
var paint=function(){
var ctx=isDead?set.deadCtx:set.aliveCtx;
var targetLayer=isDead?(typeof _getCorpseLayer==='function'?_getCorpseLayer():fx):(typeof _getPassengerLayer==='function'?_getPassengerLayer():fx);
var cv=isDead?set.dead:set.alive;
if(targetLayer&&cv.parentNode!==targetLayer)targetLayer.appendChild(cv);
ctx.save();ctx.globalAlpha=item.fadeIn;
if(item.clipH<1&&!isDead){ctx.beginPath();ctx.rect(px-cw/2,0,cw,chh*item.clipH);ctx.clip();}
_raidDrawHuman(ctx,_g.ox,_g.oy,sc,eq,eqR,animN,fi,wps,item.srv?item.srv.type:null,!!flipX,false,null,true,legOverride||null,item._combatUnit||item);
ctx.restore();};
if(record){record.push({dead:isDead,key:frameKey,paint:paint});return;}
paint();}

function _renderPass(now){
  const ex = window._explore;
  if(!ex.passengersFollowing) ex.passengersFollowing = [];
  const ps = _passengerState();
  const _c = ps.combat;
  const _inCombat = ps.inCombat;
  const _alliesBySrvId = ps.allies;
  const _nowMsCheck = Date.now();
  const _checkDown = function(it){ return _passengerDown(it, ps, _nowMsCheck); };
  window._checkDownFn = _checkDown;
  const list = ex.passengersFollowing;
  const fx = document.getElementById('explore-fx');
  if(!fx) return;
  if(!list.length){ _cleanPC(); return; }
  const fxW = _viewW(fx),fxH = _viewH(fx);
  const canvasSet = _passengerCanvasSet(fx);
  const commands = [];
  const sm = computeScreenMetrics(fxW, fxH);
  for(let k = 0; k < list.length; k++){
    const s = list[k];
    /* rev-fix-allies-flag-mode-sync: 交战中按 _mode 每帧校正 _forceRunAnim / _standingWait。
     * 根因：_forceRunAnim 只在 _tick 的无战斗分支更新。c.active=true 时该分支跳过，
     * 进战斗前若为 chasing 则残留 true → 后续 _mode 变 following/waiting/firing 时
     * worldX 不再前进，但 _renderPass 仍命中 _forceRunAnim=true → 原地播 run。
     * 交战中按 _mode 校正：chasing→run；waiting/firing→站定；其他→非 run。
     * 无战斗时不校正（由 _tick 无战斗分支维护）。 */
    s._combatUnit=(_inCombat&&s.srv)?(_alliesBySrvId[s.srv.id]||null):null;
    if(_inCombat && s.srv && _alliesBySrvId[s.srv.id]){
      const _aModeS = _alliesBySrvId[s.srv.id]._mode;
      s._forceRunAnim = (_aModeS === 'chasing');
      s._standingWait = (_aModeS === 'waiting' || _aModeS === 'firing');
    }
    /* 世界位置與倒地時間已由 _tickPassengerWorld 推進；這裡只做投影。 */
    const _isDownS = _checkDown(s);
    var _wxS = _isDownS ? s._corpseWorldX : ((typeof s.worldX === 'number') ? s.worldX : ex.worldX);
    if(!_isDownS && _inCombat && s.srv && _alliesBySrvId[s.srv.id]){
      _wxS = _alliesBySrvId[s.srv.id].worldX;
    }
    s._renderWorldX = _wxS;
    s.screenX = _passengerProjectX(_wxS, ex, sm);
}
const _nowRp = Date.now();
  for(let d = 0; d < list.length; d++){
    const it = list[d];
    const _isDown = _checkDown(it);
    if(_isDown){
      /* 倒地時間在實際傷亡時記錄；進入鏡頭只讀取，不重新播放。 */
      const _allyDeath = (_inCombat && it.srv && _alliesBySrvId[it.srv.id]) ? _alliesBySrvId[it.srv.id]._deathStart : null;
      const _deathAt = it._deathStart || _allyDeath || (it.srv && it.srv._deathStart);
      const _fpD = (typeof _deathAt === 'number') ? Math.min(1, (now - _deathAt) / 350) : 1;
      _drawP(fx, 'p' + d, it.screenX * fxW, fxH, it, false, now, 'dead', null, _fpD, it._flipX, commands);
      continue;
    }
    let _animO = null;
    let _legO = null;
    let _animStartOverride = null;
    const _perfNow = _simNow();

    /* 所有活載員共用實際世界位移閘門；跑步旗標只決定 gait，不能憑旗標原地播放。 */
    const _curWX228 = (typeof it._renderWorldX === 'number') ? it._renderWorldX : ((typeof it.worldX === 'number') ? it.worldX : ex.worldX);
    const _prevWX228 = it._renderPrevWX;
    const _deltaWX228 = (_prevWX228 != null) ? _curWX228 - _prevWX228 : 0;
    it._renderPrevWX = _curWX228;
    const _moving228 = Math.abs(_deltaWX228) > 0.0001;
    if(_moving228) it._flipX = _deltaWX228 < 0;
    const _coverRunning228 = !!(_inCombat && it.srv && _alliesBySrvId[it.srv.id] && _alliesBySrvId[it.srv.id]._coverBinding && !_alliesBySrvId[it.srv.id]._coverBinding.arrived);
    const _moveState = updatePuppetMoveState(it, _moving228 ? ((_coverRunning228 || it._retreating || it._forceRunAnim) ? 'run' : 'walk') : 'idle', _perfNow);
    _animO = _moveState.name;

    /* 靜止時才切到動作動畫；移動中不得用開火／換彈動畫造成滑行。 */
    if(!_moving228 && !it._retreating && _inCombat && it.srv && _alliesBySrvId[it.srv.id]){
      const a = _alliesBySrvId[it.srv.id];
      if(a._injuredDown || a.hp <= 0){
        _animO = 'dead';
      } else if(a._reloadEnd && _perfNow < a._reloadEnd){
        _animO = 'reload';
        _animStartOverride = a._reloadAnimStart || _perfNow;
      } else if(a._fireAnimUntil && a._fireAnimUntil > _perfNow && a.weapon && a.weapon.id){
        _animO = 'fire_primary';
        _animStartOverride = a._fireAnimStart || _perfNow;
      }
    }

    if(_animStartOverride === null) _animStartOverride = _moveState.startTime;
    it.animStart = _animStartOverride;
    it._lastAnimN = _animO;
    if(_animO === 'fire_primary' && it.srv && _alliesBySrvId[it.srv.id]){
      it._flipX = window._unitFaceTarget(_alliesBySrvId[it.srv.id], it._flipX);
    }
    const _evac = it._retreating || ex.evacuatingPassengers;
    _drawP(fx, 'p' + d, it.screenX * fxW, fxH, it, _evac, now, _animO, _legO, null, it._flipX, commands);
  }
  let hasAlive = false, hasDead = false;
  for(const command of commands){ if(command.dead) hasDead = true; else hasAlive = true; }
  const disconnected = (hasAlive && !canvasSet.alive.isConnected) || (hasDead && !canvasSet.dead.isConnected);
  const frameKey = [fxW,fxH,hasAlive,hasDead,Math.floor(now / 250),commands.map(function(c){ return c.key; }).join(';')].join('::');
  if(frameKey !== canvasSet._frameKey || disconnected){
    canvasSet.aliveCtx.clearRect(0, 0, fxW, fxH);
    canvasSet.deadCtx.clearRect(0, 0, fxW, fxH);
    if(!hasAlive){ try { canvasSet.alive.remove(); } catch(e){} }
    if(!hasDead){ try { canvasSet.dead.remove(); } catch(e){} }
    for(const command of commands) command.paint();
    canvasSet._frameKey = frameKey;
  }
}

/* ============== 屍體 ============== */
/* 屍體直接掛在 #zone1：屍體在載具與玩家後方，僅實體前景在更上層。 */
function _getCorpseLayer(){
  if(typeof currentTab !== 'undefined' && currentTab !== 'explore') return null;
  const z1 = document.getElementById('zone1');
  if(!z1) return null;
  let layer = document.getElementById('explore-corpses-layer');
  if(!layer){
    layer = document.createElement('div');
    layer.id = 'explore-corpses-layer';
    layer.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:' + window.SceneModel.actorZ.corpse + ';overflow:hidden;';
  }
  layer.style.zIndex = String(window.SceneModel.actorZ.corpse);
  if(!layer.parentNode) window.SceneModel.worldRoot(z1).appendChild(layer);
  return layer;
}
window._getCorpseLayer = _getCorpseLayer;
/* 活載員獨立層：在玩家之上、屍體之下，層級由 SceneModel 統一決定。 */
function _getPassengerLayer(){
  if(typeof currentTab !== 'undefined' && currentTab !== 'explore') return null;
  const z1 = document.getElementById('zone1');
  if(!z1) return null;
  let layer = document.getElementById('explore-passengers-layer');
  if(!layer){
    layer = document.createElement('div');
    layer.id = 'explore-passengers-layer';
    layer.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:' + window.SceneModel.actorZ.passenger + ';overflow:hidden;';
    window.SceneModel.worldRoot(z1).appendChild(layer);
  }
  return layer;
}
window._getPassengerLayer = _getPassengerLayer;

/* ===== rev-eq-lock: 載員裝備召喚鎖定 =====
   電台召喚瞬间捕獲裝備快照，壽命跟隨整段載員支援（跨 BTRSupport._cleanup 存活）。
   裝備（主武器 / 頭盔 / 上衣）讀鎖；消耗品（彈掛 / 彈藥箱 / 手榴彈）永遠綁 live 車站物件，
   消耗即時寫穿，因此不需要支援結束的延遲回寫與重綁。下次召喚重新捕獲。 */
window._passengerEqLock = null;
window._passengerEqLockCapture = function(st){
  var m = {};
  var ps = (st && Array.isArray(st.passengers)) ? st.passengers : [];
  for(var i = 0; i < ps.length; i++){
    var p = ps[i];
    if(!p || !p.srvId) continue;
    m[p.srvId] = {
      primaryWeapon: p.primaryWeapon || null,
      primaryWeaponRarity: p.primaryWeaponRarity || '一般',
      helmet: p.helmet || null,
      helmetRarity: p.helmetRarity || '一般',
      body: p.body || null,
      bodyRarity: p.bodyRarity || '一般'
    };
  }
  window._passengerEqLock = m;
  return m;
};
window._passengerEq = function(srvId, liveP){
  var L = window._passengerEqLock;
  if(L && srvId && L[srvId]) return L[srvId];
  var p = liveP || {};
  return {
    primaryWeapon: p.primaryWeapon || null,
    primaryWeaponRarity: p.primaryWeaponRarity || '一般',
    helmet: p.helmet || null,
    helmetRarity: p.helmetRarity || '一般',
    body: p.body || null,
    bodyRarity: p.bodyRarity || '一般'
  };
};

/* ===== rev-passenger-geom: 載員精靈幾何唯一出口 =====
   _drawP 繪製與 16 的載員槍口投影共用同一條換算，避免兩處各抄錨點常數。
   載員腳底錨定 0.98（玩家 / 敵人為 0.95），scale = 畫布高 × CHAR_HEIGHT_FACTOR / 386。
   h = 精靈畫布高（= 場景高），cx = 精靈中心 X（px）。 */
window._passengerSpriteGeom = function(h, cx){
  var chf = (typeof CHAR_HEIGHT_FACTOR === "number") ? CHAR_HEIGHT_FACTOR : 0.58;
  return { ox: cx, oy: h * 0.98, s: h * chf / 386 };
};

function _corpseDeathFrame(corpse, now){
  const anim = (typeof GAME_ANIMS !== 'undefined' && GAME_ANIMS.dead) ? GAME_ANIMS.dead : { frameCount:12, fps:12 };
  const last = Math.max(0, anim.frameCount - 1);
  const at = corpse && typeof corpse.deathAt === 'number' ? corpse.deathAt : null;
  if(at === null) return last;
  return Math.min(last, Math.floor(Math.max(0, now - at) / (1000 / anim.fps)));
}

function _corpseLeft(corpse){
  const fx=document.getElementById('explore-fx'),ex=window._explore;
  if(!fx||!ex)return 0;
  const sm=computeScreenMetrics(_viewW(fx),_viewH(fx));
  return _viewW(fx)*EXPLORE_HERO_X_RATIO+(corpse.worldX-_exploreViewX(ex))*sm.bgPixelsPerMeter-corpse.footX;
}

function _ensureCorpseVisual(corpse){
  if(!corpse || !corpse.enemy) return false;
  if(typeof currentTab !== 'undefined' && currentTab !== 'explore') return false;
  const fx = document.getElementById('explore-fx');
  if(!fx) return false;
  const layer = (typeof _getCorpseLayer === 'function') ? _getCorpseLayer() : null;
  if(!layer) return false;
  if(corpse.wrap){
    if(!corpse.wrap.isConnected) layer.appendChild(corpse.wrap);
    return true;
  }
  let r = null;
  const frame = _corpseDeathFrame(corpse, _simNow());
  try { r = (typeof _renderEnemyCorpseCanvas === 'function') ? _renderEnemyCorpseCanvas(corpse.enemy,_viewH(fx),frame) : null; }
  catch(e){ r = null; }
  if(!r) return false;
  corpse.drawW = r.drawW;
  corpse.drawH = r.drawH;
  corpse.footX = (typeof r.footX === 'number' ? r.footX : r.drawW / 2);
  corpse._drawDeathFrame = r.draw || null;
  corpse._lastDeathFrame = frame;
  const w = document.createElement('div');
  w.style.cssText = 'position:absolute;bottom:0;pointer-events:none;will-change:left;width:' + r.drawW + 'px;height:' + r.drawH + 'px;';
  w.style.left = _corpseLeft(corpse) + 'px';
  r.canvas.style.cssText = 'width:100%;height:100%;display:block;';
  w.appendChild(r.canvas);
  layer.appendChild(w);
  corpse.wrap = w;
  corpse.enemy._corpseRendered = true;
  return true;
}

function _generateEnemyCorpse(en, ev){
  const ex = window._explore;
  /* 這裡只接收敵方；共用死亡回報也會回報玩家、載員與載具。 */
  if(!ex || !en || en.isPlayer || en.isPassenger || en.isVehicle || !en.eid) return;
  if(en.hp > 0 || en.gone || en._corpseCreated) return;
  if(typeof en.worldX !== 'number' || !isFinite(en.worldX)) return;
  if(typeof en._deathStart !== 'number') en._deathStart = _simNow();
  en._corpseCreated = true;
  const corpse = {
    worldX: en.worldX, enemy: en, looted: !!en._lootDone, deathAt: en._deathStart,
    region: ev && ev.region ? ev.region : ex.region,
    wrap: null, drawW: 0, drawH: 0, footX: 0
  };
  ex.corpses.push(corpse);
  /* 視覺可立即建立，但建立失敗不影響世界屍體與後續搜刮。 */
  _ensureCorpseVisual(corpse);
}

function _updateCorpsesLayout(){
  const ex = window._explore;
  if(!ex.corpses || !ex.corpses.length) return;
  const z1 = document.getElementById('zone1'), fx = document.getElementById('explore-fx');
  if(!z1 || !fx) return;
  const now = _simNow();
  for(let i = ex.corpses.length - 1; i >= 0; i--){
    const c = ex.corpses[i];
    if(!_ensureCorpseVisual(c)) continue;
    const frame = _corpseDeathFrame(c, now);
    if(c._drawDeathFrame && c._lastDeathFrame !== frame){
      c._drawDeathFrame(frame);
      c._lastDeathFrame = frame;
    }
    const left = _corpseLeft(c);
    c.wrap.style.left = left + 'px';
    if((!c.enemy || c.looted || c.enemy._lootDone) && left + c.drawW < -50){
      try { c.wrap.remove(); } catch(e){}
      ex.corpses.splice(i, 1);
    }
  }
}

function _lootSearch(ev){
  if(!ev.content)return;
  for(var i=0;i<ev.content.length;i++){var it=ev.content[i];if(it&&it.id)invAdd(it.id,it.rarity,it.count);}
  if(typeof pushLog==='function')pushLog('<span class="pl">玩家</span> 搜獲 '+ev.content.map(function(l){return fmtItemSpan(l.id,l.rarity,l.count);}).join('、'),ev.content,'explore');
}

const CORPSE_LOOT_BATCH_RADIUS = 3;

function _beginLootPending(type,target,duration,now){
  const ex=window._explore;
  ex._searchEvent={_pendingType:type,target:target,ends:now+duration};
  ex._lootingUntil=ex._searchEvent.ends;
}
function _cancelLootPending(){
  const ex=window._explore;if(!ex)return;
  ex._searchEvent=null;ex._lootingUntil=0;
}
function _finishLootPending(now){
  const ex=window._explore,pending=ex&&ex._searchEvent;
  if(!pending||now<pending.ends)return;
  if(pending._pendingType==='corpses') _lootCorpses(pending.target);
  else {pending.target.cleared=true;_lootSearch(pending.target);}
  ex._searchEvent=null;ex._lootingUntil=0;
}

function _lootCorpses(corpses){
  if(!corpses || !corpses.length) return 0;
  const ex = window._explore;
  const got = [];
  const regions = {};
  const sealsGot = {};
  const sealsRegion = {};
  let looted = 0;
  for(let i = 0; i < corpses.length; i++){
    const corpse = corpses[i];
    const en = corpse && corpse.enemy;
    if(!en || en._lootDone){ if(corpse) corpse.looted = true; continue; }
    en._lootDone = true;
    corpse.looted = true;
    looted++;
    const drops = (typeof rollEnemyLoot === 'function') ? rollEnemyLoot(en) : [];
    for(let j = 0; j < drops.length; j++){
      invAdd(drops[j].id, drops[j].rarity, drops[j].count);
      got.push(drops[j]);
    }
    if(typeof addExp === 'function') addExp(3);
    const region = corpse.region || (ex && ex.region);
    if(region) regions[region] = true;
  }
  /* 信物沿用地區掉落，但每次搜刮、每個地區只判定一次，不再按事件結算。 */
  for(const region in regions){
    const R = (typeof REGIONS !== 'undefined') ? REGIONS[region] : null;
    if(R && R.sealRate && R.seal && Math.random() < R.sealRate){
      state.seals[R.seal] = Math.max(0, parseInt(state.seals[R.seal] || 0, 10)) + 1;
      sealsGot[R.seal] = (sealsGot[R.seal] || 0) + 1;
      sealsRegion[R.seal] = R.name || region;
    }
  }
  if(got.length && typeof pushLog === 'function'){
    pushLog('<span class="pl">玩家</span> 拾取 ' + got.map(function(l){ return fmtItemSpan(l.id, l.rarity, l.count); }).join('、'), got, 'explore');
  }
  for(const seal in sealsGot){
    if(typeof pushLog === 'function'){
      pushLog('<span class="win">獲得 ' + (sealsRegion[seal] || seal) + ' 信物 ×' + fmtNum(sealsGot[seal]) + '</span>', [], 'explore');
    }
  }
  return looted;
}

/* ============== 死亡洗牌 ============== */
function _shuffle(){
  const ex = window._explore;
  const pool = [];
  for(let i = 0; i < ex.nodes.length; i++){
    for(let j = 0; j < ex.nodes[i].events.length; j++){
      const ev = ex.nodes[i].events[j];
      if(!ev.cleared && ev.content){
        for(let k = 0; k < ev.content.length; k++) pool.push(ev.content[k]);
        ev.content = null;
      }
    }
  }
  for(let a = pool.length - 1; a > 0; a--){
    const b = Math.floor(Math.random() * (a + 1));
    const t = pool[a]; pool[a] = pool[b]; pool[b] = t;
  }
  let pi = 0;
  for(let n = 0; n < ex.nodes.length; n++){
    for(let m = 0; m < ex.nodes[n].events.length; m++){
      const e = ex.nodes[n].events[m];
      if(e.cleared) continue;
      if(e.content && e.content.length) continue;
      if(pi >= pool.length) continue;
      const cnt = 1 + Math.floor(Math.random() * 2);
      const arr = [];
      for(let x = 0; x < cnt && pi < pool.length; x++) arr.push(pool[pi++]);
      if(arr.length) e.content = arr;
    }
  }
}

/* ============== 戰鬥觸發 ============== */
function _stealthToll(ev){
  if(ev._stealthTollDone) return;
  ev._stealthTollDone = true;
  const candidates = [];
  for(const key in state.inventory){
    const parts = key.split('@'), id = parts[0], rarity = parts[1], count = state.inventory[key], cat = itemCat(id);
    if(count > 0 && (cat === 'material' || cat === 'ammo')) candidates.push({id:id,rarity:rarity,count:count,cat:cat});
  }
  if(!candidates.length) return;
  const item = pick(candidates), cap = item.cat === 'ammo' ? 15 : 5, rate = item.cat === 'ammo' ? .10 : .05;
  const amount = Math.min(item.count, Math.max(1, Math.min(cap, Math.round(item.count * rate))));
  if(amount > 0 && invRemove(item.id,item.rarity,amount) && typeof pushLog === 'function'){
    pushLog('<span class="pl">玩家</span> 遭遇打劫，損失 ' + fmtItemSpan(item.id,item.rarity,amount) + '。',[],'explore');
  }
}

/* 整組戰鬥事件的接觸判定：逐個敵人讀實際位置與自身可被發現半徑。
   第一個敵人的稀有度不得代表整組，否則同組其他敵人會延遲到更近才接戰。 */
window._eventCombatContact = function(ev,ex,playerDetectR){
  const out={canStart:false,canPlayer:false,noticed:false,distance:Infinity};
  if(!ev||!ex||!ev.content)return out;
  const pw=(typeof _getPW==='function')?_getPW():null;
  const range=(pw&&pw.def&&typeof _rangeOfWeaponDef==='function')?_rangeOfWeaponDef(pw.def):0;
  for(let i=0;i<ev.content.length;i++){
    const en=ev.content[i];if(!en||en.hp<=0)continue;
    window._ensureWorldEnemyPosition(en,ev,i);
    const d=Math.abs(en.worldX-ex.worldX);
    if(d<out.distance)out.distance=d;
    if(d<=playerDetectR)out.noticed=true;
    if(range>0&&window.canEngage(range,en,d))out.canPlayer=true;
  }
  out.canStart=out.noticed||out.canPlayer;
  return out;
};
function _trigger(ev){
  var ex=window._explore;if(ev.cleared)return;
  if(ev.type==='combat'){
    if(window._isStealthMode()) return;
    var pd=(typeof window.getEntityDetectableR==='function')?window.getEntityDetectableR({isPlayer:true}):80;
    const contact=window._eventCombatContact(ev,ex,pd);
    if(!contact.canStart)return;
    /* 先後手也讀實際敵人位置，不再讓事件原點或首名敵人的稀有度代表整組。 */
    var first='player';
    if(contact.noticed&&contact.canPlayer)first=Math.random()<0.5?'player':'enemy';
    else if(contact.noticed)first='enemy';
    ex.mode='combat';ex.combatEvent=ev;_startCombat(ev,first);
    /* [v178 R1] 缺陷A：若 _startCombat 空跑（敵人全死 / combatStart 缺失），
       復位 ex 狀態——否則 _tick 觸發分支永久失效（Bug 2 / Bug 4 主因）。 */
    if(!window._combatActive){
      var _isV178 = (typeof window._isPlayerMounted === 'function' ? window._isPlayerMounted() : false);
      if(ex.mode==='combat')ex.mode=_isV178?'vehicle':'walk';
      if(ex.combatEvent===ev)ex.combatEvent=null;
    }
    return;
  }
  if(ev.type==='search'){
    /* 搜索是可中止動作：完成前不入庫，受到實際攻擊就放棄。 */
    _beginLootPending('search',ev,2000,_simNow());
    if(typeof heroAnim!=='undefined'){heroAnim.name='idle';heroAnim.frame=0;heroAnim.lastUpdate=_simNow();}
  } else if(ev.type==='empty') ev.cleared = true;
}


function _startCombat(ev, first){
  const ex = window._explore;
  /* [v192 F2] 車戰判定改白名單。
     原：phase !== 'wreck' → wreckPause / enter / leave 都被當成在車上。
     修：只認 arrive/sink/center/support/lift/exit（玩家實際在車上的階段），
     與 _computeTS 的 center/support 及 _onPhaseEnter('arrive') 的
     c.sceneType='vehicle' 一致。wreckPause 不再被誤判。 */
  const isV = (typeof window._isPlayerMounted === 'function' ? window._isPlayerMounted() : false);
  const allies = [];
  let sceneType = 'foot';
  const _pWX = ex.worldX;

  if(isV){
    sceneType = 'vehicle';
    const vid = window._activeVehicleId();
    const vdef = (typeof VEHICLES !== 'undefined') ? VEHICLES[vid] : null;
    const vh = (vdef && vdef.hp) ? vdef.hp : 500;
    allies.push({ isVehicle: true, vehicleId: vid, hp: vh, maxHp: vh, armorGrid: [30,20,15], armorLevel: 5, worldX: _pWX });
  } else {
    const w = _getPW();
    allies.push({
      isPlayer:true,hp:state.player.hp, maxHp: state.player.maxHp,
      armor: state.player.armor, maxArmor: state.player.maxArmor,
      armorLevel: state.player.armorLevel || 0,
      worldX: _pWX, weapon: w
    });
    const fw = ex.passengerSupportEnded ? [] : (ex.passengersFollowing || []).filter(function(it){return it&&!it._retreating;});
    const _publicPool = [];
    for(let _pi0 = 0; _pi0 < fw.length; _pi0++){
      const _p0 = fw[_pi0].p;
      if(!_p0.ammoBox || !_p0.ammoBox.ammoId) continue;
      var _adef = (typeof AMMO !== 'undefined') ? AMMO[_p0.ammoBox.ammoId] : null;
      if(!_adef || !_adef.cal) continue;
      _publicPool.push({
        cal: _adef.cal,
        id: _p0.ammoBox.ammoId,
        rarity: _p0.ammoBox.rarity || '一般',
        count: _p0.ammoBox.count || 0,
        _src: _p0.ammoBox
      });
    }
  /* rev-fix-ammo-handler-supply: 彈藥手主武器欄彈藥箱進公共池，供同口徑隊友消耗 */
  for(let _pi1 = 0; _pi1 < fw.length; _pi1++){
    const _p1 = fw[_pi1].p;
    const _e1 = window._passengerEq(fw[_pi1].srv && fw[_pi1].srv.id, _p1);
    if(!_e1.primaryWeapon || typeof AMMO === 'undefined' || !AMMO[_e1.primaryWeapon]) continue;
    if(!(_p1.primaryWeaponBoxCount > 0)) continue;
    const _adef2 = AMMO[_e1.primaryWeapon];
    if(!_adef2 || !_adef2.cal) continue;
    _publicPool.push({
      cal: _adef2.cal,
      id: _e1.primaryWeapon,
      rarity: _e1.primaryWeaponRarity || '一般',
      count: _p1.primaryWeaponBoxCount,
      _isAmmoHandlerBox: true,
      _ownerP: _p1
    });
  }
    for(let fi = 0; fi < fw.length; fi++){
      const f2 = fw[fi], srv = f2.srv, p = f2.p;
      if(srv.injuredUntil && Date.now() < srv.injuredUntil) continue;
      /* rev-eq-lock: 裝備讀召喚鎖，消耗品仍讀 live p */
      const _e = window._passengerEq(srv.id, p);
      const pw = _e.primaryWeapon ? itemDef(_e.primaryWeapon) : null;
      const wO = pw ? { id: _e.primaryWeapon, rarity: _e.primaryWeaponRarity || '一般', def: pw, slot: 'primary' } : null;
      /* rev-fix-passenger-armor: 依裝備初始化護甲，避免 armor=0 時 1.2 倍傷害 */
      let _armor = 0, _armorLevel = 0;
      for(const _slot of ['head','top']){
        const _id = (_slot === 'head') ? _e.helmet : _e.body;
        const _rar = (_slot === 'head') ? (_e.helmetRarity || '一般') : (_e.bodyRarity || '一般');
        if(!_id) continue;
        _armor += (typeof equipArmorValue === 'function') ? (equipArmorValue(_id, _rar) || 0) : 0;
        const _d = ARMOR[_id];
        if(_d && _d.level) _armorLevel = Math.max(_armorLevel, _d.level);
      }
      allies.push({
        isPassenger: true, srv: srv,
        hp: (typeof srv.hp==='number'?srv.hp:servantMaxHp(srv)), maxHp: servantMaxHp(srv),
        armor: _armor, maxArmor: _armor, armorLevel: _armorLevel,
        /* 途中觸發戰鬥時保留真實位置與個人出艙進度，不瞬移回玩家戰位。 */
        worldX: (typeof f2.worldX === 'number') ? f2.worldX : (_pWX + (f2._slotDX || 0)),
        _slotDX: (f2._slotDX || 0),
        _spawnAt: f2._spawnAt || null,
        _moveAfter: f2._moveAfter || null,
        _disembarkTargetX: (typeof f2._disembarkTargetX === 'number') ? f2._disembarkTargetX : null,
weapon: wO,
        equipData: {
          head: _e.helmet || null,
          top: _e.body || null,
          primary: _e.primaryWeapon || null
        },
        ammoPouch: p.ammoPouch || null,
        ammoBox: p.ammoBox || null,
        _publicPool: _publicPool,
        /* rev-grenade-one: 傳 live 欄位引用（與 ammoPouch 同慣例）—— 消耗 held 才能寫回車站。
   舊版 .map() 产生複本，快照扣了車站沒扣 → 憑空多顆。 */
grenades: passengerGrenadeRefs(p)
      });
    }
  }

  /* 跨事件收集：所有被發現的敵人（引用不複製） */
  const enemies = [];
  for(const _node of ex.nodes){
    for(const _e of _node.events){
      if(_e.cleared || _e.type !== 'combat' || !_e.content || !_e.content.length) continue;
      for(let _j = 0; _j < _e.content.length; _j++){
        const _en = _e.content[_j];
        if(!_en || _en.hp <= 0 || enemies.indexOf(_en) !== -1) continue;
        window._ensureWorldEnemyPosition(_en,_e,_j);
        /* rev-fix-concealment-not-fire: 開戰收集＝玩家當前能接戰的敵人（武器射程 ∧ 敵人自身可被發現半徑），
           或近到已經會注意到玩家的敵人。玩家隱蔽（面罩）只用於「敵人多近才發現玩家」，
           絕不反過來縮短玩家能開火的距離。 */
        const _distC = Math.abs(_en.worldX - ex.worldX);
        const _pdC = (typeof window.getEntityDetectableR === 'function') ? window.getEntityDetectableR({isPlayer:true}) : 80;
        const _pwC = (typeof _getPW === 'function') ? _getPW() : null;
        const _pRangeC = (_pwC && _pwC.def && typeof _rangeOfWeaponDef === 'function') ? _rangeOfWeaponDef(_pwC.def) : 0;
        const _canEngC = (_pRangeC > 0 && typeof window.canEngage === 'function') ? window.canEngage(_pRangeC, _en, _distC) : false;
        if(!(_distC <= _pdC || _canEngC)) continue;
        window._setEnemyEvent(_en, _e);
        enemies.push(_en);
      }
    }
  }
  if(!enemies.length){
    /* 射程／發現條件暫不滿足不等於事件不存在；只有全滅才可清除。 */
    ev.cleared = !(ev.content||[]).some(function(en){return en&&en.hp>0;});
    ex.mode = isV ? 'vehicle' : 'walk'; ex.combatEvent = null; return;
  }
  if(typeof window._combatStart !== 'function'){
    ev.cleared = !(ev.content||[]).some(function(en){return en&&en.hp>0;});
    ex.mode = isV ? 'vehicle' : 'walk'; ex.combatEvent = null; return;
  }
  /* 接戰優先於搜索：真正建立交戰時取消搜索，不讓兩者並行。 */
  ex._searchEvent = null;
  ex._lootingUntil = 0;
  window._combatStart({
    sceneType: sceneType,
    firstSide: first,
    allies: allies,
    enemies: enemies,
    onResolve: function(win){
    /* [v240] 殉爆时 state.player.hp 已为 0，不覆盖失败 */
    if(!win && isV && window._isPlayerMounted() && state.player.hp > 0){ win = true; }
    if(win && ex.combatEvent) ex.combatEvent.cleared = true;
    if(win){
      for(const _rnode of ex.nodes){
        for(const _rev of _rnode.events){
          if(_rev.cleared) continue;
          if(_rev.type !== 'combat') continue;
          if(!_rev.content || !_rev.content.length) continue;
          if(_rev.content.every(function(en){ return en.hp <= 0; })){
            _rev.cleared = true;
          }
        }
      }
    }
    ex.combatEvent = null;
    var _isVNow = (typeof window._isPlayerMounted === 'function' ? window._isPlayerMounted() : false);
    if(win){
      const _btrActiveNow = window._isPlayerMounted(); /* 上車中才維持 vehicle 模式 */
      ex.mode = _btrActiveNow ? 'vehicle' : 'walk';
      /* rev-fix-heal-after-win: 勝利後若受傷，自動使用醫療包補血，等待治療過程 1200ms（參考 Boss 戰 manualHeal） */
      /* [v240] 殉爆时 hp=0，不补血 */
      if(!_isVNow && state.player.hp > 0 && state.player.hp < state.player.maxHp){
/* rev-combatfix: 勝利後不再瞬間補滿 —— 交由 _tick 治療觸發逐次 2s 治療 */
var _hcW = (typeof findNextConsumable === 'function') ? findNextConsumable() : null;
if(!_hcW && typeof pushLog === 'function'){
pushLog('<span class="pl">玩家</span> <span class="lose">受傷</span>（無醫療包），生命 ' + fmtNum(state.player.hp) + '/' + fmtNum(state.player.maxHp), [], 'explore');
}
}
      if(typeof save === 'function') save();
      return;
    }
    // rev-fix-no-heal-on-fail: 失敗 = 倒地，不使用醫療包，直接進入 60s CD
    if(state.player.hp > 0) state.player.hp = 0;
    state.player.deadUntil = Date.now() + 60000;
    ex.mode = 'dead';
    ex.deadUntil = _simNow() + 60000;
    for(var ci2 = ex.corpses.length - 1; ci2 >= 0; ci2--){ try{ ex.corpses[ci2].wrap.remove(); }catch(e){} }
    ex.corpses = [];
    ex._corpseLootTriggered = false;
    if(ex.passengersFollowing && ex.passengersFollowing.length && typeof _evac === 'function' && !ex.evacuatingPassengers){
      try { _evac(); } catch(e){}
    }
    if(!isV){
      state.player.armor = state.player.maxArmor;
    }
    if(typeof window._playHeroDeath === 'function') window._playHeroDeath(); /* rev-fix-resolve-death */
    if(typeof pushLog === 'function'){
      /* rev-fix-player-killer-onResolve: 顯示被誰擊倒 */
      var _pk = ex._pendingPlayerKiller;
      ex._pendingPlayerKiller = null;
      if(_pk && _pk.weapon){
        var _wClsPK = (typeof rarityClass === 'function') ? rarityClass(_pk.wRarity || '一般') : '';
        var _eClsPK = (typeof rarityClass === 'function') ? rarityClass(_pk.aRarity || '一般') : '';
        pushLog('<span class="pl">玩家</span> 被 <span class="' + _eClsPK + '">' + _pk.name + '</span> 用 <span class="' + _wClsPK + '">' + _pk.weapon + '</span> <span class="lose">擊倒</span>，60 s後恢復', [], 'explore');
      } else {
        pushLog('<span class="pl">玩家</span> <span class="lose">重傷倒地</span>，60 s後恢復', [], 'explore');
      }
    }
    if(typeof save === 'function') save();
    if(typeof renderZone3Log === 'function') renderZone3Log();
  }
  });
}

/* ============== 主循環 ============== */
/* 載員獨立位置狀態機：
 * firing    — 射程內有敵人，站定開火
 * advancing — 發現敵人但射程外，前進到射程
 * chasing   — 清空後落後玩家，跑步追趕
 * waiting   — 清空後超過玩家，原地等待
 * following — 清空後在玩家 ±0.5m 內，跟隨玩家
 */
function _advanceDisembarkUnit(a, ex, dt, now){
  if(!a._spawnAt) return false;
  a._mode = 'disembarking';
  if(now < a._spawnAt){ a._lastWorldX = a.worldX; return true; }
  const _moveAfter = (typeof a._moveAfter === 'number') ? a._moveAfter : a._spawnAt + DISEMBARK_CLIP_MS;
  /* 尚未完整出艙時只恢復人偶顯示，不推進世界位置。 */
  if(now < _moveAfter){ a._lastWorldX = a.worldX; return true; }
  const _plan = window.BTRSupport && window.BTRSupport._disembarkPlan;
  const _targetWX = (typeof a._disembarkTargetX === 'number')
    ? a._disembarkTargetX
    : (_plan
      ? ((_plan.slots && typeof _plan.slots[a.srv.id] === 'number')
        ? _plan.slots[a.srv.id]
        : _plan.hatchWorldX + (a._slotDX || 0))
      : ex.worldX + (a._slotDX || 0));
  const _dir = Math.sign(_targetWX - a.worldX);
  if(_dir){
    const _next = a.worldX + _dir * PASSENGER_ADVANCE_SPEED * dt;
    a.worldX = _dir > 0 ? Math.min(_targetWX, _next) : Math.max(_targetWX, _next);
    a._lastWorldX = a.worldX;
    return true;
  }
  a._spawnAt = null;
  a._moveAfter = null;
  a._disembarkTargetX = null;
  if(a.srv && ex.passengersFollowing){
    for(const item of ex.passengersFollowing){
      if(item !== a && item.srv && item.srv.id === a.srv.id){
        item.worldX = a.worldX;
        item._spawnAt = null;
        item._moveAfter = null;
        item._disembarkTargetX = null;
      }
    }
  }
  a._mode = _plan ? 'waiting' : null;
  return false;
}

function _tickAlliesPositions(now){
  const c = window._combat;
  const ex = window._explore;
  if(!c || !ex) return;
  const p = c.allies[0];
  if(!p) return;
  const _followDoctrine = typeof hasSkillEffect === 'function' && isEffective('passengerFollow');
  const _autonomousDoctrine = typeof hasSkillEffect === 'function' && isEffective('passengerAutonomous');
  const dt = Math.min(0.1, Math.max(0, (now - (c._lastAlliesTick || now)) / 1000));
  c._lastAlliesTick = now;
  for(let i = 1; i < c.allies.length; i++){
    const a = c.allies[i];
    if(a.hp <= 0){ a._lastWorldX = a.worldX; continue; }
    if(_advanceDisembarkUnit(a, ex, dt, now) || a._spawnAt) continue;
    if(window.CoverSystem && window.CoverSystem.isBound(a)){ a._lastWorldX = a.worldX; continue; }
    if(a._retreating){ a._lastWorldX = a.worldX; continue; }
    if(!a.weapon || !a.weapon.def){ a._lastWorldX = a.worldX; continue; }
    /* rev-fix-ah-retreat: 弹药手，场上无幸存载员使用其弹药 → 主动撤退 */
    if(typeof _isAmmoHandler === 'function' && _isAmmoHandler(a)){
      const _ahrR = (typeof _getAmmoHandlerRange === 'function') ? _getAmmoHandlerRange(a, c) : null;
      if(_ahrR === null){
        if(typeof _retreatPassenger === 'function') _retreatPassenger(a, c);
        a._lastWorldX = a.worldX;
        continue;
      }
    }
    /* [v181 G1] 记录更新前位置，供 _renderPass 判本帧实际位移 */
    a._lastWorldX = a.worldX;
    let _nearest = null, _nearestDist = Infinity;
    const _servantR = (typeof SERVANT_DETECTABLE_R !== 'undefined') ? SERVANT_DETECTABLE_R : 80;
    for(let j = 0; j < c.enemies.length; j++){
      const e = c.enemies[j];
      if(e.hp <= 0) continue;
      const dist = Math.abs(e.worldX - a.worldX);
      if(dist > _servantR) continue;
      if(dist < _nearestDist){ _nearestDist = dist; _nearest = e; }
    }
    /* [v185 H22] 探索模式只向前，不后退。用户明示：没有任何单位需要后退。
       - firing：敌人在射程内（前后都可）→ 站定开火
       - advancing：敌人只在前方且超射程 → 向前推进
       - 敌人在后方超射程 → 不追（视为没发现，走 following 逻辑）
       - following：载员略超前玩家（_dxF181d < 0）→ 不后退，保持原位 */
    let _handled = false;
    if(window.CoverSystem && window.CoverSystem.shouldAdvance(a) && _nearest && !_followDoctrine){
      a._mode = _autonomousDoctrine ? 'chasing' : 'advancing';
      a.worldX += (_autonomousDoctrine ? PASSENGER_RUN_SPEED : PASSENGER_ADVANCE_SPEED) * dt;
      _handled = true;
    }
    /* rev-fix-allies-busy-stationary: 换弹 / 射击动画期间，载员相对世界静止。
       动画结束（_reloadEnd / _fireAnimUntil 过期）后，再进入 advancing / chasing / waiting / following。
       注意：_mode 仍设 'firing'，让 _autoFireFoot 的载员分支继续处理射击（_firePassenger 内部
       会用 _reloadEnd 自拦截换弹，连射逻辑用 _fireAnimUntil 正常推进）。 */
    const _busyA = (a._reloadEnd && a._reloadEnd > now) || (a._fireAnimUntil && a._fireAnimUntil > now);
    if(_busyA){
      a._mode = 'firing';
      /* rev-fix-busy-freeze-hard: 开火/装弹动画播放期间，worldX 绝对冻结。
       * 无论射程内有无敌人，载员都不移动——避免「开火动画 + 世界移动」造成视觉滑行。
       * busy 过期后由 _nearest 分支重新判定 firing/advancing/following。 */
      a._lastExWXForBusy = ex.worldX;
      _handled = true;
    } else if(_nearest){
      /* rev-fix-ah-range: 弹药手射程 = 场上幸存使用者最大射程（撤退检查已确保有使用者）；普通载员 = 自身武器射程。 */
      let _r;
      if(typeof _isAmmoHandler === 'function' && _isAmmoHandler(a)){
        const _ahrF = (typeof _getAmmoHandlerRange === 'function') ? _getAmmoHandlerRange(a, c) : null;
        _r = _ahrF !== null ? _ahrF : 15;
      } else {
        _r = (typeof _rangeOfWeaponDef === 'function') ? _rangeOfWeaponDef(a.weapon.def) : 15;
      }
      let _fireTarget = null;
      if(window.CoverSystem){
        const _detectable = c.enemies.filter(function(enemy){
          if(enemy.hp <= 0) return false;
          const distance = Math.abs(enemy.worldX - a.worldX);
          const enemyRange = (typeof ENEMY_DETECTABLE_R !== 'undefined' && ENEMY_DETECTABLE_R[enemy.rarity]) ? ENEMY_DETECTABLE_R[enemy.rarity] : 225;
          return distance <= enemyRange;
        });
        _fireTarget = window.CoverSystem.chooseTarget(a, _detectable, _r, !!(a.grenades && a.grenades.length));
      } else if(_nearestDist <= _r) {
        _fireTarget = _nearest;
      }
      if(_fireTarget){
        a._mode = 'firing';
        _handled = true;
      } else if(_nearest.worldX > a.worldX && !_followDoctrine){
        a._mode = _autonomousDoctrine ? 'chasing' : 'advancing';
        const advanceRange = window.CoverSystem ? window.CoverSystem.coverRange(a, _r, _nearest) : _r;
        const advanceSpeed = _autonomousDoctrine ? PASSENGER_RUN_SPEED : PASSENGER_ADVANCE_SPEED;
        const step = Math.max(0, Math.min(advanceSpeed * dt, _nearestDist - advanceRange));
        a.worldX += step;
        _handled = true;
      }
    }
    if(!_handled && _autonomousDoctrine && !(typeof _isAmmoHandler === 'function' && _isAmmoHandler(a))){
      a.worldX += PASSENGER_RUN_SPEED * dt;
      a._mode = 'chasing';
      _handled = true;
    }
    if(_handled){
      if(a.srv && ex.passengersFollowing){
        for(let _piSync = 0; _piSync < ex.passengersFollowing.length; _piSync++){
          const _itSync = ex.passengersFollowing[_piSync];
          if(_itSync.srv && _itSync.srv.id === a.srv.id){
            _itSync.worldX = a.worldX;
            break;
          }
        }
      }
      continue;
    }
    const _tgtWX = ex.worldX + (typeof a._slotDX === 'number' ? a._slotDX : 0);
if(a.worldX < _tgtWX - 0.5){
      a._mode = 'chasing';
      a.worldX = Math.min(_tgtWX, a.worldX + 2.8 * dt);
    } else if(a.worldX > _tgtWX + 0.5){
      a._mode = 'waiting';
    } else {
      a._mode = 'following';
      /* [v185 H22] following 只向前追，不向回挪。
         载员略微超前玩家（following 范围内，_dxF181d < 0）→ 不后退，等玩家追上来。 */
      const _dxF181d = _tgtWX - a.worldX;
      if(_dxF181d > 0.01){
        const _absDxH12 = _dxF181d;
        const _chaseSpeedH12 = Math.max(1.6, 2.8 * Math.min(1, _absDxH12 / 2.0));
        a.worldX += Math.min(_absDxH12, _chaseSpeedH12 * dt);
      } else if(_dxF181d < -0.01){
        /* 载员超前玩家 → 不动 */
      } else if(a.worldX < _tgtWX){ a.worldX = _tgtWX; } /* rev-no-backstep-follow: 只前進 */
    }
    if(a.srv && ex.passengersFollowing){
      for(let _piSync = 0; _piSync < ex.passengersFollowing.length; _piSync++){
        const _itSync = ex.passengersFollowing[_piSync];
        if(_itSync.srv && _itSync.srv.id === a.srv.id){
          _itSync.worldX = a.worldX;
          break;
        }
      }
    }
  }
}

function _updateExploreCameraTransition(now){
  const ex = window._explore, tr = ex && ex._cameraTransition;
  if(!tr) return;
  const p = Math.max(0, Math.min(1, (now - tr.startAt) / tr.duration));
  const eased = p * p * (3 - 2 * p);
  tr.viewX = tr.fromWorldX + (tr.toWorldX - tr.fromWorldX) * eased;
  if(window._syncVehicleCameraProjection) window._syncVehicleCameraProjection(tr.viewX);
  if(p >= 1){
    tr.viewX = tr.toWorldX;
    if(window._syncVehicleCameraProjection) window._syncVehicleCameraProjection(tr.viewX);
    ex._cameraTransition = null;
  }
}

function _tick(now){
  const ex = window._explore;
  if(!ex.active) return;
  _updateExploreCameraTransition(now);
if(window._sweepLock) return; /* rev-sweep-freeze */
if(window.BossModule && window.BossModule.battle && window.BossModule.battle.sweep) return; /* rev-sweep-bossfix2 */
  const _fg = _simCanRender() && ((typeof currentTab === 'undefined') || currentTab === 'explore');
  _tickPassengerWorld(now);
  if(typeof _cleanupDeadEvents === 'function') _cleanupDeadEvents();
  /* 背景 dirty 與人物治療分開處理；治療只鎖移動，不凍結世界渲染。 */
  if(_fg && ex._bgDirty) _renderBg();
  /* 治療期間完全停止，不執行任何移動/載員邏輯 */
  if(ex.mode === 'healing'){
/* rev-combatfix: 觸發戰鬥（敵人進入被發現距離）或受擊 -> 打斷，CD 重置，不消耗 */
var _cH = window._combat;
var _hurtH = !!(_cH && _cH._hurtUntil && now < _cH._hurtUntil);
var _engageH = false;
if(_cH && _cH.active && !_cH.resolved && _cH.sceneType === 'foot' && _cH.allies && _cH.allies[0]){
var _pH = _cH.allies[0];
var _rH = (typeof window.getEntityDetectableR === 'function') ? window.getEntityDetectableR(_pH) : 80;
for(var _eiH = 0; _eiH < _cH.enemies.length; _eiH++){
var _enH = _cH.enemies[_eiH];
if(_enH && _enH.hp > 0 && Math.abs(_enH.worldX - _pH.worldX) <= _rH && !(window.CoverSystem && window.CoverSystem.isInCover(_pH))){ _engageH = true; break; }
}
}
if(_hurtH || _engageH){
window._exHealInterrupt(now, _hurtH);
/* fallthrough 到下方正常移動 / 戰鬥邏輯 */
} else {
ex._currentSpeed = 0;
window._syncExploreHealingVisual(now);
if(now >= (ex._healCdUntil || 0)){
window._exHealComplete(now);
}
if(window._combat && window._combat.active && window._combat.sceneType === 'foot'){
_tickAlliesPositions(now);
}
if(_fg){
if(ex.passengersFollowing && ex.passengersFollowing.length) _renderPass(now);
_updateBgTransform();
_updateCorpsesLayout();
}
return;
}
}

  const b = window.BTRSupport;
  const ph = (b && b.active) ? b.phase : null;

  if(b && b.active && ph === 'enter' && ex.passengersFollowing && ex.passengersFollowing.length > 0 && !ex.evacuatingPassengers){
    _evac();
  }
  if(ex._lastBtrPhase !== ph){
    /* 下車由 13 的相位機統一驅動 */
if(ph === 'wreck' && ex._lastBtrPhase !== 'wreck') _disembark();
    ex._lastBtrPhase = ph;
  }
  if(window._isPlayerMounted()){
    if(ex.mode !== 'combat' && ex.mode !== 'dead') ex.mode = 'vehicle';
  } else {
    if(ex.mode === 'vehicle') ex.mode = 'walk';
  }

  /* 無交戰：清除載員 _mode，worldX 回到跟隨玩家 */
  /* [v179 F3] 只在「完全沒戰鬥」時清載員 _mode。若 c.active 為真，保留載員模式。 */
  if(!window._combat || !window._combat.active){
    if(window._combat && window._combat.allies){
      for(let _ai = 1; _ai < window._combat.allies.length; _ai++){
        window._combat.allies[_ai]._mode = null;
      }
    }
  }
  /* 步戰交戰中：載員獨立位置狀態機 */
  /* [v179 F3] 只看 c.active，不依賴 _combatActive */
  if(window._combat && window._combat.active && window._combat.sceneType === 'foot'){
    _tickAlliesPositions(now);
  }

  if(ex.mode === 'dead'){
    /* rev-fix-tick-hero-death: 统一走 _playHeroDeath（含 _deathStart 记录） */
    if(typeof window._playHeroDeath === 'function') window._playHeroDeath();
    const _deadUntilMs = (state.player && state.player.deadUntil) ? state.player.deadUntil : 0;
    const _deadRemain = _deadUntilMs - Date.now();
    if(_deadRemain > 0){
      ex._currentSpeed = 0;
      if(_fg){
        if(ex.passengersFollowing && ex.passengersFollowing.length) _renderPass(now);
        _updateBgTransform();
        _updateCorpsesLayout();
      }
      return;
    }
    ex.mode = 'walk';
    ex.deadUntil = 0;
    if(state.player){ state.player.deadUntil = 0; state.player.hp = state.player.maxHp; state.player.armor = state.player.maxArmor; }
    if(typeof refreshPlayerStats === 'function') refreshPlayerStats();
    if(typeof heroAnim !== 'undefined'){ heroAnim.name = 'walk'; heroAnim.frame = 0; heroAnim._deathStart = null; }
    /* [v201] 徹底清理殘留狀態，強制復活 */
    window._combatActive = false;
    window._combat = null;
    ex._currentSpeed = _getPlayerWalkSpeed();
    if(_fg && ex.passengersFollowing && ex.passengersFollowing.length) _renderPass(now);
    _updateBgTransform();
    return;
  }

  /* 治療：玩家被發現半徑內無敵人 + 不滿血 + 有醫療品 → 治療 2s */
  const _playerRH = (typeof window.getEntityDetectableR === 'function') ? window.getEntityDetectableR({isPlayer:true}) : 80;
  let _inEngageH = false;
  if(window._combat && window._combat.active && !window._combat.resolved && window._combat.sceneType === 'foot'){
    const _c = window._combat;
    const _p = _c.allies[0];
    if(_p){
      for(let _ei = 0; _ei < _c.enemies.length; _ei++){
        const _en = _c.enemies[_ei];
        if(_en.hp <= 0) continue;
        if(Math.abs(_en.worldX - _p.worldX) <= _playerRH && !(window.CoverSystem && window.CoverSystem.isInCover(_p))){ _inEngageH = true; break; }
      }
    }
  }
  const _btrActiveH = window._isPlayerMounted();
  const _healMode = (ex.mode === 'walk' || ex.mode === 'combat') && !_btrActiveH;
  if(_healMode && !_inEngageH && now >= (ex._healBlockedUntil || 0) && state.player.hp > 0 && state.player.hp < state.player.maxHp){
/* rev-combatfix: 先進入治療，2s CD 完整結束才消耗 + 生效 */
const _hc = (typeof findNextConsumable === 'function') ? findNextConsumable() : null;
if(_hc){
const _medbayLv = (typeof getBuildingLv === 'function') ? getBuildingLv('medbay') : 0;
const _heal = (typeof calcConsumableHeal === 'function') ? calcConsumableHeal(_hc, _medbayLv) : 0;
if(_heal > 0){
window._exHealBegin([{ id:_hc.id, rarity:_hc.rarity, heal:_heal }], now);
return;
}
}
}

  const dt = Math.min(0.1, Math.max(0, (now - (ex.lastTick || now)) / 1000));
  ex.lastTick = now;

  const _btrOwnsSpeed = !!(b && b.active && b.phase !== 'wreck');
  const _inVehCombat = !!(window._combat && window._combat.active && window._combat.sceneType === 'vehicle');
  const _passengerSupport = !!(window._combat && window._combat.active && !window._combat.resolved && window._combat.sceneType === 'foot' && _passengerAutonomousActive(window._combat));
  /* rev-fix-support-search: 載員支援會話＝步戰中且有存活載員在場（不只是「自主清掃」技能）。
     舊判定要求 playerAutonomous 技能，沒有該技能的玩家在載員支援時
     會被 _liveContact 判定為「正在交火」，物資點搜索被整段封鎖 → 走過不搜集。 */
  const _supportSession = !!(window._combat && window._combat.active && !window._combat.resolved && window._combat.sceneType === 'foot' && _hasLivingPassenger(window._combat));
  const _liveContact = _combatHasLiveContact(window._combat);
  /* 發現不等於實際交火；射程、命中或未落地彈道才阻塞搜索。
     rev-fix-support-search: 載員在場時（支援會話），玩家可以照常搜刮物資點——
     交火由載員分擔，搜索只要求玩家本人走到物資點。 */
  const _searchCombatBlocked = _liveContact && !_passengerSupport && !_supportSession;
  /* 搜刮要求玩家親自步行到達；支援會話不建立搜索動作，也不能讓搜索點鎖住車輛。 */
  const _searchWorldBlocked = _searchCombatBlocked || _btrOwnsSpeed;
  if(_searchWorldBlocked){ ex._lootingUntil = 0; ex._searchEvent = null; }
  /* rev-fix-support-search: 搜索期間玩家受傷＝放棄搜索（與既有註解一致，此前未實作）。 */
  if(ex._searchEvent && window._combat && window._combat.active && !window._combat.resolved && window._combat._hurtUntil && now < window._combat._hurtUntil){
    _cancelLootPending();
  }
  let ts = _getPlayerWalkSpeed();
  if(ex._lootingUntil > 0 && now < ex._lootingUntil && !_inVehCombat) ts = 0;
  else if(window._combat && window._combat.active && window._combat.sceneType === 'foot'){
    const _cc = window._combat;
    if(_cc._hurtUntil && now < _cc._hurtUntil) ts = 0;
    else {
      const _walkSpeed = _getPlayerWalkSpeed();
      /* 共用站定判定優先於掩體推進速度：已進武器射程就停步射擊，
         不得由 playerSpeed 把玩家繼續往前送並觸發移動禁射。 */
      if(typeof window._playerShouldStandStill === 'function' && window._playerShouldStandStill()) ts=0;
      else {
        const _coverSpeed = window.CoverSystem ? window.CoverSystem.playerSpeed(_cc, _cc.allies[0], _walkSpeed, dt) : null;
        ts = (_coverSpeed !== null && _coverSpeed !== undefined) ? _coverSpeed : _walkSpeed;
      }
    }
  }
  const _searchStopX = _searchWorldBlocked ? Infinity : _nextSearchStopX();
  if(isFinite(_searchStopX) && ex.worldX + Math.max(0,ex._currentSpeed)*dt >= _searchStopX) ts=0;
  /* 車速由載具相位機統一發佈。世界延伸不在這裡按潛行／戰鬥另寫生成規則。 */
  const _vehCombatActive178 = !!(window._combatActive && window._combat
    && window._combat.sceneType === 'vehicle' && !window._combat.resolved);
  if((!ex.combatEvent || _vehCombatActive178) && !_nextEvent()) _appendExploreMap(ex);

  let _delta = 0;
  if(_btrOwnsSpeed){
    /* 乘車世界位移只由 BTRSupport._updateWorldMotion 寫入，這裡不得再積分。 */
    ex._currentSpeed = _computeTS(now);
  } else {
    ex._currentSpeed = window.SceneModel.speedStep(ex._currentSpeed, ts, dt, window.SceneModel.vehicleDynamics(VEHICLES[window._activeVehicleId()]));
    _delta = ex._currentSpeed * dt;
    if(isFinite(_searchStopX))_delta=Math.min(_delta,Math.max(0,_searchStopX-ex.worldX));
    ex.worldX += _delta;
  }
  if(window._combat && window._combat.allies){
    if(window._combat.allies[0]){
      window._combat.allies[0].worldX = ex.worldX;
    }
    /* [v191 H38] 战斗结束后载员 worldX 不再强制 = ex.worldX。
       原代码把 _mode = null 的载员 worldX 设成玩家位置 → 载员瞬移。
       改为：只前进、不后退，追向玩家（2.8 m/s，chasing → run 动画）。
       如果载员在玩家前方（worldX > ex.worldX），不动。
       如果已在 ±0.5m 内，worldX = ex.worldX（跟玩家同步）。 */
    for(let _ai = 1; _ai < window._combat.allies.length; _ai++){
      const _a = window._combat.allies[_ai];
      if(_a.hp <= 0 || _a._retreating) continue;
      if(typeof hasSkillEffect === 'function' && isEffective('passengerAutonomous')) continue;
      if(!_a._mode){
const _aTgt = ex.worldX + (typeof _a._slotDX === 'number' ? _a._slotDX : 0);
if(_a.worldX < _aTgt - 0.5){ _a._mode = 'chasing'; _a.worldX = Math.min(_aTgt, _a.worldX + 2.8 * dt); }
else if(_a.worldX > _aTgt + 0.5){ /* 超前戰位：原地等玩家 */ }
else if(_a.worldX < _aTgt){ _a.worldX = Math.min(_aTgt, _a.worldX + Math.max(0, _delta)); } /* 只按實際位移跟隨，不吸附到戰位 */
}
    }
  }
  if(_delta > 0.001 && typeof window._combatPlayerAdvance === 'function') window._combatPlayerAdvance(_delta);
  if(_fg) _updateCorpsesLayout();

  /* [v194 3] 無戰鬥時載員 worldX 三態：超前等待、落後追趕、到位跟隨。 */
  if(!window._combat || !window._combat.active){
    const _pfNC = ex.passengersFollowing || [];
    if(_pfNC.length){
      const _dtNC = Math.min(0.1, Math.max(0, (now - (ex._lastNoCombatTick || now)) / 1000));
      ex._lastNoCombatTick = now;
      for(let _piNC = 0; _piNC < _pfNC.length; _piNC++){
        const _itNC = _pfNC[_piNC];
        if(_itNC._retreating) continue;
        if(typeof _itNC.worldX !== 'number') _itNC.worldX = ex.worldX;
        if(_advanceDisembarkUnit(_itNC, ex, _dtNC, now)){
          _itNC._standingWait = false;
          _itNC._forceRunAnim = false;
          continue;
        }
        if(typeof hasSkillEffect === 'function' && isEffective('passengerAutonomous') && !(typeof _isAmmoHandler === 'function' && _isAmmoHandler(_itNC))){
          _itNC.worldX += PASSENGER_RUN_SPEED * _dtNC;
          _itNC._standingWait = false;
          _itNC._forceRunAnim = true;
          continue;
        }
        const _slotTgtNC = ex.worldX + (typeof _itNC._slotDX === 'number' ? _itNC._slotDX : 0);
const _relWXNC = _itNC.worldX - _slotTgtNC;
        /* rev-fix-notick-sync: 阈值 0.5m；中间区间以玩家速度 1.4 m/s 同步，不吸附。 */
        if(_relWXNC > 0.5){
          /* 超前战位 0.5m+，停下等 */
          _itNC._standingWait = true;
          _itNC._forceRunAnim = false;
        } else if(_relWXNC < -0.5){
          /* 落后战位 0.5m+，跑步追赶（2.8 m/s） */
          _itNC.worldX = Math.min(_slotTgtNC, _itNC.worldX + 2.8 * _dtNC);
          _itNC._standingWait = false;
          _itNC._forceRunAnim = true;
        } else {
          /* rev-fix-notick-sync-v4: 中间区间直接用 _delta（玩家本帧位移），载员每帧位移与玩家完全相同。
           * 旧版 1.4 * _dtNC 与 _delta = _currentSpeed * dt 在浮点误差下略小，载员逐帧累积落后
           * 至 -0.5m 触发追赶 → run，追上 → walk，循环闪烁。 */
          _itNC.worldX += _delta;
          _itNC._standingWait = false;
          _itNC._forceRunAnim = false;
        }
      }
    } else {
      ex._lastNoCombatTick = now;
    }
  }

  /* 玩家抵達一具屍體後，一次搜刮身邊 3m 內的其他屍體。
     每具屍體只結算自己的敵人；事件、勝利與頁面切換均不參與。 */
  if(!_searchWorldBlocked && !ex._searchEvent && ex.corpses.length > 0 && !(ex._lootingUntil > 0 && now < ex._lootingUntil)){
    let reachedCorpse = false;
    for(let ci = 0; ci < ex.corpses.length; ci++){
      const corpse = ex.corpses[ci];
      if(!corpse.enemy || corpse.looted || corpse.enemy._lootDone) continue;
      const rel = corpse.worldX - ex.worldX;
      if(rel <= 0 && Math.abs(rel) <= 0.5){ reachedCorpse = true; break; }
    }
    if(reachedCorpse){
      const batch = ex.corpses.filter(function(corpse){
        return corpse.enemy && !corpse.looted && !corpse.enemy._lootDone &&
          Math.abs(corpse.worldX - ex.worldX) <= CORPSE_LOOT_BATCH_RADIUS;
      });
      if(batch.length) _beginLootPending('corpses',batch,1000,now);
    }
  }

  const prev = ex._curNodeIdx || 0;
  const curr = _curNodeIdx();
  if(prev !== curr){ ex._curNodeIdx = curr; ex._bgDirty = true; }
  /* 載員與背景必須使用本幀已更新完成的同一個 ex.worldX；
     不得在玩家位移前投影載員、位移後才滾動背景。 */
  if(_fg && ex.passengersFollowing && ex.passengersFollowing.length) _renderPass(now);
  if(_fg) _updateBgTransform();

  _finishLootPending(now);
  const _searching = ex._lootingUntil > 0 && now < ex._lootingUntil;
  const _normalEventScan = !ex.combatEvent && (ex.mode === 'walk' || ex.mode === 'vehicle') && !(window._combat && window._combat.active);
  /* 自主清掃或尚未形成實際接觸的 session 只讀取非戰鬥事件。 */
  const _supportEventScan = _passengerSupport || _supportSession || ((ex.mode === 'walk' || ex.mode === 'combat' || ex.mode === 'vehicle') && !!(window._combat && window._combat.active) && !_liveContact);
  if(_normalEventScan || _supportEventScan){
    const pd = (typeof window.getEntityDetectableR === 'function') ? window.getEntityDetectableR({isPlayer:true}) : 80;
    const _isVMode = (ex.mode === 'vehicle');
    let _maxRange = Infinity;
    if(!_isVMode){
      /* rev-sweep-bossfix2: 觸發＝發現判定，與武器射程無關 */
      _maxRange = Infinity; /* 射程閘門留给 canEngage */
    }
    let _bestEv = null, _bestD = Infinity;
    for(let _ni = 0; _ni < ex.nodes.length; _ni++){
      const _nd = ex.nodes[_ni];
      for(let _ei = 0; _ei < _nd.events.length; _ei++){
        const _ev = _nd.events[_ei];
        if(_ev.cleared || (_supportEventScan && _ev.type === 'combat') || (_searching && _ev.type !== 'combat')) continue;
        const _d = _ev.worldX - ex.worldX;
        if(_ev.type === 'combat'){
          const _contactT=window._eventCombatContact(_ev,ex,pd);
          if(_contactT.canStart&&_contactT.distance<=_maxRange&&_contactT.distance<_bestD){_bestEv=_ev;_bestD=_contactT.distance;}
        } else {
          /* 非戰鬥事件只在本體抵達時處理。正常步行已由 _nextSearchStopX 停在點上；
             載具／交戰期間越過的資源點就是錯過，不得在支援結束後原地補搜一整串舊點。 */
          const _reach = Math.abs(_d) <= 0.5;
          if(!_searchWorldBlocked && _reach && Math.abs(_d) < _bestD){ _bestEv = _ev; _bestD = Math.abs(_d); }
        }
      }
    }
    if(_bestEv) _trigger(_bestEv);
  }

  if(window._isStealthMode() && !_btrActiveH){
    for(const node of ex.nodes){
      for(const ev of node.events){
        if(ev.cleared || ev.type !== 'combat') continue;
        if(Math.abs(ev.worldX - ex.worldX) <= .5) _stealthToll(ev);
      }
    }
  }
  if(_fg){
    window._renderExploreWorldEnemies();
    window._renderExploreEnemyIndicator();
  }
  if(!ex._lastSaveAt || now - ex._lastSaveAt > 500){
    ex._lastSaveAt = now;
    _syncExploreWorld();
  }
}

/* 探索是連續世界；不能只保存初始地圖與一個世界座標。 */
function _syncExploreWorld(){
  const ex=window._explore;
  if(!ex||!ex.region||!Array.isArray(ex.nodes))return;
  _pruneExploreHistory(ex);
  const key=ex.region+'#'+ex.routeIdx;
  if(!state.explore)state.explore={};
  let saved=state.explore[key];
  if(!saved){
    saved={worldX:0,routeIdx:ex.routeIdx,mapRevision:ex.mapRevision};
    state.explore[key]=saved;
  }
  saved.worldX=ex.worldX;
  saved.nodes=ex.nodes;
  saved.covers=ex.covers||[];
  saved.totalLen=ex.totalLen;
  saved.routeIdx=ex.routeIdx;
  saved.mapRevision=ex.mapRevision;
  saved.passengerSupportEnded=!!ex.passengerSupportEnded;
}
window._syncExploreWorld=_syncExploreWorld;

/* ============== 進入地圖 ============== */
function _startMap(region, ri){
  const ex = window._explore;
  if(!region) region = state.activeRegion || (getActiveRegions()[0] || '廢棄工廠');
  const rs = ROUTES[region];
  if(!rs) return;
  if(ri === undefined || ri === null) ri = Math.floor(Math.random() * rs.length);
  if(!rs[ri]) ri = 0;
  state.activeRegion=region;
  /* 只有仍在運行的同一條世界線才恢復。刷新、重新進圖與換線必須建立新事件，
     不得把 worldX 歸零後又沿用一張已結算到數萬公尺外的舊地圖. */
  const _sameRegion = (ex.region === region && ex.routeIdx === ri && ex.active === true);
  let persisted;
  if(_sameRegion){
    persisted = _ensureES(region, ri);
  }else{
    const fresh=_genMap(region,ri);
    persisted={nodes:fresh.nodes,covers:fresh.covers||[],totalLen:fresh.totalLen,worldX:0,routeIdx:ri,mapRevision:fresh.mapRevision};
    if(!state.explore)state.explore={};
    state.explore[region+'#'+ri]=persisted;
  }
  ex.region = region;
  ex.routeIdx = ri;
  ex.nodes = persisted.nodes;
  ex.covers = persisted.covers || [];
  ex.mapRevision = persisted.mapRevision;
  ex.totalLen = persisted.totalLen;
  if(_sameRegion){
    ex.passengerSupportEnded = !!persisted.passengerSupportEnded;
    ex.worldX = Math.max(ex.worldX || 0, persisted.worldX || 0);
    ex._bgDirty = true;
    _cleanPC();
    return;
  }
  /* 刷新／切線沿用既定的滿狀態新探索；不把舊路線座標帶入新隨機路線。 */
  ex.worldX = 0;
  /* 切換地圖：舊地圖的交戰單位不屬於新座標系，必須先結束。
   否則殘留敵人會被 _combatPlayerAdvance 拉到玩家前方 0.5m（貼臉）。 */
if(window._combat){ try { window._combatCleanup(); } catch(e){} }
ex.mode = 'walk';
ex.active = true;
ex._healPending=null;ex._healWorldEndsAt=0;ex._healCdUntil=0;
if(typeof heroAnim!=='undefined'&&heroAnim.name==='heal_melee'){heroAnim.name='walk';heroAnim.healItem=null;heroAnim.eqSlot=null;heroAnim.frame=0;}
ex.passengerSupportEnded = false;
ex.deadUntil = 0;
ex.combatEvent = null;
  ex._curNodeIdx = 0;
  ex._bgDirty = true;
  if(!_sameRegion){
    ex.corpses = [];
    ex._lootingUntil = 0;
    ex._corpseLootTriggered = false;
  }
  if(!ex.passengersFollowing) ex.passengersFollowing = [];
  const _n = ex.passengersFollowing.length;
  if(_n > 0){ if(ex._slot0 >= _n) ex._slot0 = 0; if(ex._slot1 >= _n) ex._slot1 = (_n > 1 ? 1 : 0); }
  else { ex._slot0 = 0; ex._slot1 = 0; }
  ex._lastRotate = 0;
  ex._currentSpeed = _getPlayerWalkSpeed();
  _cleanPC();
}

/* ============== 電台系統 ============== */
function _radioEnsureInit(){
  const max = (typeof getBuildingLv === 'function') ? getBuildingLv('garage') : 0;
  const _d = new Date();
  const today = _d.getFullYear() + '-' + (_d.getMonth() + 1) + '-' + _d.getDate();
  if(typeof state.radioUses !== 'number' || !isFinite(state.radioUses)) state.radioUses = max;
  if(typeof state.radioLastResetDate !== 'string' || !state.radioLastResetDate) state.radioLastResetDate = today;
  if(typeof state.radioCooldownUntil !== 'number' || !isFinite(state.radioCooldownUntil)) state.radioCooldownUntil = 0;
  let _changed = false;
  if(state.radioLastResetDate !== today){
    state.radioUses = max;
    state.radioLastResetDate = today;
    _changed = true;
  }
  if(state.radioUses > max){ state.radioUses = max; _changed = true; }
  if(state.radioUses < 0){ state.radioUses = 0; _changed = true; }
  if(_changed && typeof save === 'function') save();
}

function _radioGetStatus(){
  _radioEnsureInit();
  const now = Date.now();
  const cdUntil = state.radioCooldownUntil || 0;
  if(now < cdUntil){
    return { state: 'cooldown', remain: Math.ceil((cdUntil - now) / 1000) };
  }
  if(state.radioUses <= 0){
    return { state: 'empty', uses: 0 };
  }
  return { state: 'ready', uses: state.radioUses };
}

function _radioTryConsume(){
  _radioEnsureInit();
  const st = _radioGetStatus();
  if(st.state !== 'ready') return false;
  state.radioUses -= 1;
  state.radioCooldownUntil = Date.now() + RADIO_COOLDOWN_MS;
  if(typeof save === 'function') save();
  return true;
}

function _hasAnyHealingConsumable(){
    for(const _mk in state.inventory){
      const _mp = _mk.split('@');
      if(!CONSUMABLES[_mp[0]] || !CONSUMABLES[_mp[0]].heal) continue;
      if(state.inventory[_mk] > 0) return true;
    }
    return false;
  }

function _radioShowConfirm(opts){
  opts = opts || {};
  const sweep = opts.sweep === true;
  if(!sweep){
    _radioEnsureInit();
    const st = _radioGetStatus();
    if(st.state === 'cooldown') return;
    if(st.state === 'empty') return;
  }

  const g = (typeof _garageInitState === 'function') ? _garageInitState() : null;
  const vid = g ? g.currentVehicle : 'btr80';
  const cost = (typeof vcEstimateCallCost === 'function') ? vcEstimateCallCost(vid) : { full: 0, have: 0, diff: 0 };
  const avail = (typeof vcAmmoEquivTotal === 'function') ? vcAmmoEquivTotal() : 0;
  const deployment = sweep && typeof window._sweepDeploymentReady === 'function' ? window._sweepDeploymentReady(vid) : null;
  const dmg = (state.vehicleDamage && state.vehicleDamage[vid]) || null;
  const repairing = dmg && dmg.repairUntil > Date.now();

  const _isInjuredSrv = function(s){
    if(!s) return false;
    if(s.injuredUntil && s.injuredUntil > Date.now()) return true;
    if(typeof s.hp === 'number' && s.hp <= 0) return true;
    if(s._injuredDown) return true;
    return false;
  };

  const stS = state.station || {};
  const crew = stS.crew || {};
  const crewIssues = [];
  const crewInjuredSrv = [];
  for(let i = 0; i < CREW_ROLES.length; i++){
    const role = CREW_ROLES[i];
    const sid = crew[role];
    if(!sid){ crewIssues.push({ role: role, label: CREW_LABELS[role], reason: '空缺' }); continue; }
    const srv = (state.servants || []).find(function(s){ return s.id === sid; });
    if(!srv){ crewIssues.push({ role: role, label: CREW_LABELS[role], reason: '僕人不存在' }); continue; }
    if(_isInjuredSrv(srv)){
      crewIssues.push({ role: role, label: CREW_LABELS[role], reason: '重傷' });
      crewInjuredSrv.push(srv);
    }
  }

  const _stPass = (state.station && state.station.passengers) || [];
  let _injuredPassCount = 0;
  const _injuredPass = [];
  for(let _pi = 0; _pi < _stPass.length; _pi++){
    const _ps = (state.servants || []).find(function(s){ return s.id === _stPass[_pi].srvId; });
    if(_isInjuredSrv(_ps)){
      _injuredPassCount++;
      _injuredPass.push(_ps);
    }
  }

  const canSummon = !repairing && crewIssues.length === 0 && (sweep ? (deployment && deployment.ok) : avail + 0.01 >= cost.diff);

  const _fmt = function(n){
    if(n == null || isNaN(n)) return '0';
    const v = Math.floor(Math.abs(n));
    if(v < 10000) return String(v);
    if(v < 1000000) return Math.round(v / 1000) + 'K';
    return (v / 1000000).toFixed(1) + 'M';
  };

  let body = '';
  if(!sweep){
    body += '<div style="font-size:11px;color:#e8a33d;font-weight:bold;margin-bottom:6px">彈藥消耗</div>';
    body += '<div style="display:flex;justify-content:space-between;font-size:11px;color:#a89a85;padding:2px 0"><span>需要</span><span>' + _fmt(cost.diff) + ' 等值</span></div>';
    body += '<div style="display:flex;justify-content:space-between;font-size:11px;color:#a89a85;padding:2px 0"><span>可用</span><span style="color:' + (avail >= cost.diff ? '#4caf50' : '#e05252') + '">' + _fmt(avail) + ' 等值</span></div>';
    body += '<div class="divider"></div>';
  }
  body += '<div style="font-size:11px;color:#e8a33d;font-weight:bold;margin-bottom:4px">車組</div>';
  for(let ci = 0; ci < CREW_ROLES.length; ci++){
    const cr = CREW_ROLES[ci];
    const sid = crew[cr];
    const srv = sid ? (state.servants || []).find(function(s){ return s.id === sid; }) : null;
    const txt = srv ? ((typeof servantLabel === 'function' ? servantLabel(srv) : srv.id) + ' Lv.' + srv.lv) : '（未指派）';
    let issue = null;
    for(let ii = 0; ii < crewIssues.length; ii++){ if(crewIssues[ii].role === cr){ issue = crewIssues[ii]; break; } }
    const status = issue ? '<span style="color:#e05252">' + issue.reason + '</span>' : '<span style="color:#4caf50">正常</span>';
    body += '<div style="display:flex;justify-content:space-between;font-size:11px;padding:2px 0"><span>' + CREW_LABELS[cr] + ' ' + txt + '</span>' + status + '</div>';
  }
  if(_stPass.length > 0){
    const _pInfo = _stPass.length + ' 人' + (_injuredPassCount > 0 ? '（重傷 ' + _injuredPassCount + '）' : '');
    body += '<div style="display:flex;justify-content:space-between;font-size:11px;padding:2px 0"><span>載員</span><span style="color:' + (_injuredPassCount > 0 ? '#e05252' : '#4caf50') + '">' + _pInfo + '</span></div>';
  }
  if(crewIssues.length > 0) body += '<div style="font-size:11px;color:#e05252;padding:6px 0">車組不完整，無法召喚</div>';
  if(repairing) body += '<div style="font-size:11px;color:#e05252;padding:0 0 6px">載具維修中，無法召喚</div>';
  if(sweep && deployment && !repairing && (deployment.health.destroyed || deployment.health.pct < 100)) body += '<div style="font-size:11px;color:#e05252;padding:0 0 6px">載具受損，無法召喚</div>';
  if(!sweep && avail < cost.diff) body += '<div style="font-size:11px;color:#e05252;padding:0 0 6px">彈藥不足，無法召喚</div>';

  const sweepRepair = sweep && typeof _stVehicleRepairCost === 'function' ? _stVehicleRepairCost(vid) : null;
  const repairCost = sweepRepair ? sweepRepair.cost : { metal: 50, gears: 20, screws: 20 };
  const needsRepair = sweepRepair
    ? sweepRepair.health.repairing || sweepRepair.health.destroyed || sweepRepair.health.pct < 100
    : repairing;
  const canRepair = needsRepair && (typeof _gardenMerchantCanPay === 'function' ? _gardenMerchantCanPay(repairCost) : false);
  const _hasInjured = (crewInjuredSrv.length + _injuredPass.length) > 0;
  const _hasAnyMed = _hasAnyHealingConsumable();
  const _canHeal = _hasInjured && _hasAnyMed;
  body += '<div style="display:flex;gap:6px;margin:8px 0">';
  body += '<button class="btn" id="_p37_repair" ' + (canRepair ? '' : 'disabled') + ' style="flex:1;padding:8px;font-size:12px;background:#e8a33d;color:#0e0c0a;border-color:#e8a33d;font-weight:bold">維修</button>';
  body += '<button class="btn" id="_p37_heal" ' + (_canHeal ? '' : 'disabled') + ' style="flex:1;padding:8px;font-size:12px;background:#4caf50;color:#fff;border-color:#4caf50;font-weight:bold">治療</button>';
  body += '</div>';
  body += '<div class="divider"></div>';

  const ft = document.createElement('div');
  ft.className = 'modal-ft';
  ft.innerHTML = '<button class="btn primary" id="_radio_confirm" ' + (canSummon ? '' : 'disabled') + '>召喚</button>';
  const bd = openModal({ title: '召喚載具', body: body, footer: ft, onClose: opts.onClose });
  const confirmBtn = ft.querySelector('#_radio_confirm');
  if(confirmBtn) confirmBtn.onclick = function(){
    if(!canSummon) return;
    if(sweep){
      closeModal();
      if(typeof opts.onConfirm === 'function') opts.onConfirm();
      return;
    }
    if(typeof _radioTryConsume !== 'function') return;
    if(!_radioTryConsume()) return;
    closeModal();
    if(typeof window._radioBTRTrigger !== 'function'){
      state.radioUses = (state.radioUses || 0) + 1;
      state.radioCooldownUntil = 0;
      if(typeof save === 'function') save();
      return;
    }
    /* rev-fix-radio-refund: 触发失败退还次数与 cooldown（_radioGetStatus 下次返回 ready）*/
    const ok = window._radioBTRTrigger();
    if(ok === false){
      state.radioUses = (state.radioUses || 0) + 1;
      state.radioCooldownUntil = 0;
      if(typeof save === 'function') save();
    }
  };
  const _p37repairBtn = bd.querySelector('#_p37_repair');
  if(_p37repairBtn) _p37repairBtn.onclick = function(){
    if(!canRepair) return;
    if(typeof _gardenMerchantTryPay === 'function' && !_gardenMerchantTryPay(repairCost)) return;
    if(typeof window._vRepairVehicle==='function')window._vRepairVehicle(vid);
    save();
    closeModal();
    window._radioShowConfirm(opts);
  };
  const _p37healBtn = bd.querySelector('#_p37_heal');
  if(_p37healBtn) _p37healBtn.onclick = function(){
    if(!_canHeal) return;
    const _allInjured = crewInjuredSrv.concat(_injuredPass);
    for(let i = 0; i < _allInjured.length; i++){
      const s = _allInjured[i];
      if(typeof _stHealServantByValue === 'function'){
        _stHealServantByValue(s, (typeof servantMaxHp === 'function') ? servantMaxHp(s) : 100);
      }
    }
    save();
    closeModal();
    window._radioShowConfirm(opts);
  };
}

/* ============== 頁面渲染 ============== */
function renderZone3Log(){
  if(typeof currentTab !== 'undefined' && currentTab !== 'explore') return;
  const box = document.getElementById('logbox');
  if(!box) return;
  box.innerHTML = '';
  const logs = state.logs.filter(function(l){ return normalizeLogEntry(l).scene === 'explore'; }).slice(-60);
  for(const l of logs) box.appendChild(renderLogLine(l));
  box.scrollTop = box.scrollHeight;
}window.renderZone3Log = renderZone3Log;

window.renderExplore = function(){
  if(typeof currentTab !== 'undefined' && currentTab !== 'explore') return;
  const z1 = document.getElementById('zone1');
  if(!z1) return;
  z1.style.setProperty('--scene-ground-line', ((1 - window.SceneModel.groundLine) * 100) + '%');
  const b = window.BTRSupport;
  if(b && !b.active && b._suspended && typeof b._resume === 'function') b._resume();
  if(!b || !b.active){
    /* 當前地區恢復與下一張圖的激活清單分開，統一由啟動入口判定。 */
    const region = _effectiveExploreRegion();
    const ex = window._explore;
    const _needStart = (!ex.active) || (ex.region !== region);
    if(_needStart || !z1.querySelector('.scene')){
      z1.innerHTML = '<div class="world-camera" id="world-camera"><div class="scene"><div class="bg-scroll" style="--spd:10s"><div class="bg-track"><div class="bg-layer"></div><div class="bg-layer"></div></div></div><div class="bg-fade" id="explore-bg-fade" style="opacity:0"></div><div class="groundline"></div><div class="explore-fx" id="explore-fx"></div><canvas id="hero-canvas" class="hero-canvas"></canvas></div></div><div class="zone-title">' + uiStaticIconHtml('nav-explore',14) + ' ' + region.replace(/II$/,' II') + '</div>';
    }
    if(_needStart){
      try { _startMap(region); } catch(e){ console.warn('[explore startMap]', e); }
    } else {
      ex._bgDirty = true;
      if(!ex.passengersFollowing) ex.passengersFollowing = [];
    }
    requestAnimationFrame(function(){
      if(typeof renderExploreHeroCanvas === 'function') renderExploreHeroCanvas();
      _updateBgTransform();
    });
  } else if(!z1.querySelector('.scene')){
    const rgs2 = (typeof getActiveRegions === 'function') ? getActiveRegions() : ['廢棄工廠'];
    const region2 = state.activeRegion || rgs2[0] || '廢棄工廠';
    z1.innerHTML = '<div class="world-camera" id="world-camera"><div class="scene"><div class="bg-scroll" style="--spd:10s"><div class="bg-track"><div class="bg-layer"></div><div class="bg-layer"></div></div></div><div class="bg-fade" id="explore-bg-fade" style="opacity:0"></div><div class="groundline"></div><div class="explore-fx" id="explore-fx"></div><canvas id="hero-canvas" class="hero-canvas"></canvas></div></div><div class="zone-title">' + uiStaticIconHtml('nav-explore',14) + ' ' + region2.replace(/II$/,' II') + '</div>';
    try { if(b._setupCanvas) b._setupCanvas(); } catch(e){ console.warn('[btr remount]', e); }
    requestAnimationFrame(function(){
      if(typeof renderExploreHeroCanvas === 'function') renderExploreHeroCanvas();
    });
  }
  /* ===== rev-scene-bg-restore: 場景骨架還原唯一點 =====
     兩條分支都建骨架，但 remount 分支原本不呼叫 _renderBg，
     背景與節點名會空到下次跨節點（22 m/s 下約 1.4~7s）。
     此處統一還原，正常分支的重複呼叫已移除；呼叫形式與原呼叫相同。 */
  try { _renderBg(); } catch(e){ console.warn("[scene bg restore]", e); }
  /* ===== rev-corpse-reattach: 孤兒屍體重新掛載 =====
     z1.innerHTML 重建會連帶銷毀 corpse-layer 與其下所有 wrap，
     ex.corpses 仍持有孤兒節點；_updateCorpsesLayout 只改 left，從不重掛，
     屍體永久消失但拾取照樣成立（走 worldX）。此處把孤兒掛回圖層。 */
  try {
    const _exC = window._explore;
    if(_exC && Array.isArray(_exC.corpses) && _exC.corpses.length && typeof _getCorpseLayer === 'function'){
      const _clR = _getCorpseLayer();
      if(_clR){
        for(let _ciR = 0; _ciR < _exC.corpses.length; _ciR++){
          const _wR = _exC.corpses[_ciR] && _exC.corpses[_ciR].wrap;
          if(_wR && !_wR.isConnected) _clR.appendChild(_wR);
        }
      }
    }
  } catch(e){ console.warn("[corpse reattach]", e); }
  const z2 = document.getElementById('zone2');
  if(z2 && typeof renderEquipZone === 'function') renderEquipZone(z2);
  const z3 = document.getElementById('zone3');
  if(z3){
    z3.innerHTML = '<div class="z3-head"><div class="z3-title">' + uiStaticIconHtml('log',14) + ' 日誌</div><div class="z3-btn" id="log-history-btn">檢視記錄</div></div><div class="logbox" id="logbox"></div>';
    renderZone3Log();
    const bb = document.getElementById('log-history-btn');
    if(bb && typeof openLogHistory === 'function') bb.onclick = function(){ openLogHistory(); };
  }
};

window._exploreStartMap = _startMap;
window._exploreTick = _tick;
window._exploreSetVehicleMode = function(on){
  if(on) window._explore.mode = 'vehicle';
  else if(window._explore.mode !== 'combat' && window._explore.mode !== 'dead') window._explore.mode = 'walk';
};
window._exploreEvacuatePassengers = _evac;

window.preloadExploreBackgrounds = preloadExploreBackgrounds;
window._radioEnsureInit = _radioEnsureInit;
window._radioGetStatus = _radioGetStatus;
window._radioTryConsume = _radioTryConsume;
window._radioShowConfirm = _radioShowConfirm;

window._enemyCountWeights = {
  '廢棄工廠':     [40, 35, 25],
  '廢棄實驗室':   [40, 35, 25],
  '郊區公路':     [25, 30, 25, 15, 5],
  '輻射沼澤':     [15, 20, 22, 20, 13, 7, 3],
  '廢土核心':     [5, 8, 12, 20, 22, 20, 13],
  '廢棄工廠II':   [15, 20, 22, 20, 13, 7, 3],
  '廢棄實驗室II': [10, 15, 20, 22, 18, 10, 5],
  '郊區公路II':   [8, 12, 18, 22, 20, 13, 7],
  '輻射沼澤II':   [5, 8, 12, 20, 22, 20, 13],
  '廢土核心II':   [3, 5, 8, 15, 22, 25, 22]
};
window._enemyCountForRegion = function(region){
  const w = window._enemyCountWeights[region] || [30, 40, 30];
  let total = 0;
  for(let i = 0; i < w.length; i++) total += w[i];
  let r = Math.random() * total;
  for(let i = 0; i < w.length; i++){
    r -= w[i];
    if(r <= 0) return i + 1;
  }
  return w.length;
};

/* ===== rev-combatfix:start ===== */
/* 治療動作與手上物品只從同一個世界狀態還原；首屏、離線恢復與圖片晚載入共用。 */
window._syncExploreHealingVisual = function(now){
  const ex=window._explore, items=ex&&ex._healPending;
  if(!ex||ex.mode!=='healing'||!items||!items.length||typeof heroAnim==='undefined')return false;
  now=typeof now==='number'?now:_simNow();
  if(heroAnim.name!=='heal_melee'){
    heroAnim.name='heal_melee';heroAnim.frame=0;heroAnim.lastUpdate=now;heroAnim.animStart=null;
  }
  heroAnim.eqSlot='hidden';heroAnim.healItem=items[0].id;
  const worldEnd=ex._healWorldEndsAt||0;
  heroAnim.forcedEnd=now+Math.max(50,worldEnd>0?worldEnd-Date.now():((ex._healCdUntil||now)-now));
  if(typeof getHeroImg==='function')getHeroImg(window.getItemIconPath(items[0].id));
  return true;
};
/* rev-combatfix: 探索治療統一 —— 效果只在 CD 完整結束後套用；
   觸發戰鬥 / 受擊立即打斷，CD 重置、物品不消耗；
   完成時同步戰鬥代理 hp，避免「補滿了卻被打倒」。 */
window._exHealBegin = function(items, now){
var ex = window._explore;
if(!ex || !items || !items.length) return false;
ex._healToken = (ex._healToken || 0) + 1;
ex._healPending = items.slice();
ex._healCdUntil = now + 2000;
ex._healWorldEndsAt = (typeof window._worldTimestamp==='function'?window._worldTimestamp():Date.now()) + 2000;
ex._currentSpeed = 0;
ex.mode = 'healing';
window._syncExploreHealingVisual(now);
return true;
};
window._exHealInterrupt = function(now, hurt){
var ex = window._explore;
if(!ex || ex.mode !== 'healing') return false;
ex._healToken = (ex._healToken || 0) + 1;
ex._healPending = null;
ex._healCdUntil = 0;
ex._healWorldEndsAt = 0;
ex._healBlockedUntil = now + 600;
ex.mode = 'walk';
if(typeof heroAnim !== 'undefined'){
heroAnim.healItem = null;
heroAnim.eqSlot = null;
heroAnim.animStart = null;
if(hurt){
heroAnim.name = 'hurt';
heroAnim.frame = 0;
heroAnim.lastUpdate = now;
heroAnim.forcedEnd = (window._combat && window._combat._hurtUntil) || (now + 300);
} else {
heroAnim.name = 'walk';
heroAnim.frame = 0;
heroAnim.lastUpdate = now;
heroAnim.forcedEnd = 0;
}
}
return true;
};
/* 治療效果的唯一實作：物品消耗、生命與戰鬥代理同步。
   前景只加動畫／日誌，離線只加時間推進與彙總，禁止各寫一套扣藥加血。 */
window._applyHealItems = function(items){
var used = [], total = 0, hpBefore = state.player.hp;
for(var i = 0; i < (items || []).length; i++){
var it = items[i];
if(typeof invCount === 'function' && invCount(it.id, it.rarity) <= 0) continue;
if(typeof invRemove === 'function') invRemove(it.id, it.rarity, 1);
used.push(it);
total += it.heal || 0;
}
if(total > 0){
state.player.hp = Math.min(state.player.maxHp, state.player.hp + total);
var c = window._combat;
if(c && c.active && c.allies && c.allies[0] && c.allies[0].isPlayer) c.allies[0].hp = state.player.hp;
}
return {used:used,total:total,hpBefore:hpBefore,hpAfter:state.player.hp};
};
window._exHealComplete = function(now){
var ex = window._explore;
if(!ex || ex.mode !== 'healing' || !ex._healPending) return;
var items = ex._healPending;
ex._healPending = null;
ex._healCdUntil = 0;
ex._healWorldEndsAt = 0;
ex._healToken = (ex._healToken || 0) + 1;
var applied = window._applyHealItems(items), used = applied.used;
if(applied.total > 0){
if(typeof refreshPlayerStats === 'function') refreshPlayerStats();
if(typeof pushLog === 'function' && used.length){
pushLog('<span class="pl">玩家</span> 使用 ' + used.map(function(u){ return fmtItemSpan(u.id, u.rarity, 1); }).join('、') + ' 恢復至 ' + fmtNum(state.player.hp) + ' 生命', [], 'explore');
}
}
ex.mode = 'walk';
if(typeof heroAnim !== 'undefined'){
heroAnim.name = 'walk';
heroAnim.frame = 0;
heroAnim.lastUpdate = now;
heroAnim.eqSlot = null;
heroAnim.forcedEnd = 0;
heroAnim.animStart = null;
heroAnim.healItem = null;
}
if(typeof save === 'function') save();
};
/* 已移除 rev-follow-anim-rig */
/* 已移除 rev-follow-invariant：每幀改回載員狀態的補丁層 */



