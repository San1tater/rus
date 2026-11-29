
'use strict';

window.BUILDINGS = {
  workbench:{name:'工作台',desc:'改造傳奇武器',cost:{wood:20,metal:10,screws:5},maxLv:50},
  storage:{name:'倉庫',desc:'掉落物數量加成',cost:{wood:15,metal:5},maxLv:50},
  toilet:{name:'厠所',desc:'熟練度加成',cost:{wood:10,cloth:5},maxLv:50},
  rest:{name:'休息室',desc:'生命值成長加成',cost:{wood:20,cloth:10},maxLv:50},
  generator:{name:'發電機',desc:'加速製造與冷卻',cost:{metal:20,gears:5,electronics:3},maxLv:50},
  medbay:{name:'醫療站',desc:'加強消耗品恢復',cost:{wood:15,cloth:10,metal:5},maxLv:50},
  radio:{name:'無線電',desc:'定期資源補給',cost:{electronics:5,metal:10,gears:3},maxLv:50},
  armory:{name:'軍械庫',desc:'產出主副彈藥',cost:{metal:25,gears:8,screws:10},maxLv:50},
  station:{name:'車站',desc:'車組 / 載員 / 彈鏈',cost:{wood:100,metal:200,screws:50,gears:20},maxLv:1},
  forge:{name:'護甲車間',desc:'護甲值加成',cost:{metal:250,gears:80,screws:100},maxLv:50},
  garage:{name:'車場',desc:'載具支援 / 載具研發',cost:{metal:500,gears:100,screws:200},maxLv:50}
};

const SAVE_KEY = 'wasteland_save_v17_5';

function defaultState(){
  return {
    station:{crew:{commander:null,gunner:null,driver:null},passengers:[]},
    player:{
      level:1,exp:0,hp:100,maxHp:100,armor:0,maxArmor:0,armorLevel:0,
      equipped:{
        head:null,face:null,top:null,pants:null,shoes:null,
        backpack:'bplarge',primary:null,secondary:null,melee:null,throwable:null
      },
      equippedRarity:{backpack:'傳奇'},
      throwableStock:0,
      deadUntil:0
    },
    inventory:{},logs:[],pendingSalvageEquipped:{},
    proficiency:{
      primary:0,secondary:0,melee:0,throwable:0,
      '突擊步槍':0,'機槍':0,'衝鋒槍':0,'狙擊槍':0,'手槍':0,'霰彈槍':0,
      '刺刀':0,'刀':0,'手榴彈':0,
      craft:0,salvage:0,drop:0
    },
    preferences:{
      ammoExplore:{priority:'一般',fallback:'desc',exclude:[]},
      ammoCombat:{priority:'傳奇',fallback:'desc',exclude:[]},
      consume:{priority:'一般',fallback:'desc',exclude:[]},
      throwableExplore:{priority:'破舊',fallback:'asc',exclude:['精品','傳奇']},
      throwableCombat:{priority:'傳奇',fallback:'desc',exclude:[]},
      actionMode:'attack',
      regions:['廢棄工廠'],
      ammoOrder:{primary:[],secondary:[],throwable:[]}
    },
    exploreDelayUntil:0,
    pendingHealFull:false,
    regionProgress:{},
    activeRegion:null,
    stashedWeapons:{},
    base:{slots:new Array(12).fill(null).map(function(_,i){return i===0?{id:'control',lv:1}:null;})},
    garden:{plots:new Array(20).fill(null),storage:{}},
    servants:[],
    unlockedEquip:{},
    seals:{},
    defeatedBosses:[],
    unlockedRegions:['廢棄工廠'],
    radioUses:0,radioLastResetDate:'',radioCooldownUntil:0,
    lastSeen:Date.now(),
    radioLastTick:0,armoryLastTick:0,
    crafting:[],
    stats:{kills:0,deaths:0,bossKills:0},
    explore:{},
    garage:{
      currentVehicle:'btr80',ownedVehicles:['btr80'],
      vehicleExp:{btr80:0},researchTarget:null,researchProgress:{},
      globalExp:0,camo:{},extraExp:{}
    },
    vehicleAmmo:{},
    vehicleDamage:{}
  };
}

let state = defaultState();

/* rev-fix-position: 从 15-explore.js 移入（state 层，REGIONS 加载于 04） */
window.getActiveRegions = function(){
  const l = state.preferences.regions.filter(function(r){
    return REGIONS[r] && (!REGIONS[r].needUnlock || state.unlockedRegions.includes(r));
  });
  if(l.length) return l;
  for(const k in REGIONS){
    if(!REGIONS[k].needUnlock || state.unlockedRegions.includes(k)) return [k];
  }
  return ['廢棄工廠'];
};

function save(){
  state.lastSeen = Date.now();
  /* rev-save-quota-heal: 配額滿時逐級自愈，不再靜默失敗。
     舊版 catch(e){} 讓研發／選車／換裝備／彈藥配置全部無聲不保存。
     順序：清自家舊版存檔鍵 → 無損合併批次 → 日誌上限 → 每步重試。 */
  function _put(){ localStorage.setItem(SAVE_KEY, JSON.stringify(state)); }
  try { _put(); return; } catch(e){}
  try {
    var _pre = String(SAVE_KEY).replace(/v[0-9_]+$/, "");
    var _dead = [];
    for(var i = 0; i < localStorage.length; i++){
      var k = localStorage.key(i);
      if(k && k !== SAVE_KEY && _pre && k.indexOf(_pre) === 0) _dead.push(k);
    }
    for(var j = 0; j < _dead.length; j++) localStorage.removeItem(_dead[j]);
  } catch(e){}
  try { _put(); return; } catch(e){}
  try { _saveCompactBatches(); } catch(e){}
  try { _put(); return; } catch(e){}
  try { _saveTrimLogs(); } catch(e){}
  try { _put(); return; } catch(e){}
}
/* 無損合併：除 count 外所有欄位完全相同才併（保鮮／ rarity 等語義不變） */
function _saveCompactBatches(){
  var g = state.garden; if(!g || !g.storageBatches) return;
  var SB = g.storageBatches, out = {};
  for(var k in SB){
    var arr = SB[k];
    if(!Array.isArray(arr)){ out[k] = arr; continue; }
    var map = {}, order = [];
    for(var i = 0; i < arr.length; i++){
      var b = arr[i];
      if(!b || typeof b !== "object"){ continue; }
      var rest = {}, keys = Object.keys(b).sort();
      for(var m = 0; m < keys.length; m++){ if(keys[m] !== "count") rest[keys[m]] = b[keys[m]]; }
      var sig = JSON.stringify(rest);
      if(!(sig in map)){ map[sig] = { base: rest, n: 0 }; order.push(sig); }
      map[sig].n += (b.count || 0);
    }
    var merged = [];
    for(var o = 0; o < order.length; o++){
      var e = map[order[o]], obj = {};
      for(var kk in e.base) obj[kk] = e.base[kk];
      obj.count = e.n; merged.push(obj);
    }
    out[k] = merged;
  }
  g.storageBatches = out;
}
/* 有界修剪：只砍日誌，不動裝備／研發／車庫／彈藥 */
function _saveTrimLogs(){
  if(Array.isArray(state.logs) && state.logs.length > 400) state.logs = state.logs.slice(-400);
  var g = state.garden;
  if(g && Array.isArray(g.log) && g.log.length > 200) g.log = g.log.slice(-200);
  if(g && Array.isArray(g.battleLog) && g.battleLog.length > 30) g.battleLog = g.battleLog.slice(-30);
}

function load(){
  window.__eqLoading = true; /* rev-eq-load */
  window.__stateLoading = true; /* rev-uniq-safe */
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if(!raw) return false;
    const s = JSON.parse(raw);
    const d = defaultState();
    state = Object.assign(d, s);

    state.player = Object.assign(d.player, s.player || {});
    state.player.equipped = Object.assign(d.player.equipped, (s.player && s.player.equipped) || {});
    state.player.throwableStock = parseInt(state.player.throwableStock || 0, 10);
    /* rev-grenade-one: 遷移到「欄位持有 1 顆」模型（冪等）。
       口袋多於 1 → 差額歸還倉庫；載員舊框無 held → 各補扣 1，不足標待補。 */
    try{
      var _ps = state.player.throwableStock || 0;
      var _pid = state.player.equipped && state.player.equipped.throwable;
      if(_pid && _ps > 1){
        var _pr = (state.player.equippedRarity && state.player.equippedRarity.throwable) || '一般';
        var _pk = _pid + "@" + _pr;
        state.inventory[_pk] = (state.inventory[_pk] || 0) + (_ps - 1);
        state.player.throwableStock = 1;
      } else if(_ps > 1){ state.player.throwableStock = 1; }
      var _psg = (state.station && Array.isArray(state.station.passengers)) ? state.station.passengers : [];
      for(var _pi = 0; _pi < _psg.length; _pi++){
        var _pp = _psg[_pi];
        if(!_pp || !Array.isArray(_pp.grenades)) continue;
        for(var _gj = 0; _gj < _pp.grenades.length; _gj++){
          var _g = _pp.grenades[_gj];
          if(!_g) continue;
          if(typeof _g === 'string'){ _g = { id:_g, rarity:'一般' }; _pp.grenades[_gj] = _g; }
          if(!_g.id){ _pp.grenades[_gj] = null; continue; }
          if(!_g.rarity) _g.rarity = '一般';
          if(typeof _g.held === "boolean") continue;
          var _gk = _g.id + "@" + _g.rarity;
          if((state.inventory[_gk] || 0) > 0){ state.inventory[_gk]--; if(state.inventory[_gk] <= 0) delete state.inventory[_gk]; _g.held = true; }
          else { _g.held = false; }
        }
      }
    }catch(_eMig){ console.warn("[grenade-one migrate]", _eMig); }
    if(typeof state.player.deadUntil !== 'number') state.player.deadUntil = 0;
    /* ===== rev-pg7v1-rename: 彈藥 id 更正 pg7vl → pg7v1 =====
       實際型號與磁碟圖檔皆為 pg7v1（數字 1），代碼原誤用字母 l。
       代碼已全域改名；舊存檔的 rpgAmmoId / 持有位 key / 日誌文字仍帶舊 id，
       不更正則 AMMO 查表落空 → 穿深退回 600 fallback。
       本塊內的舊 id 字串為刻意保留，改名 pass 會跳過本塊。 */
    try {
      var _pgSeen = [];
      var _pgFix = function(o, d){
        if(!o || typeof o !== 'object' || d > 8 || _pgSeen.indexOf(o) >= 0) return;
        _pgSeen.push(o);
        var _ks = Object.keys(o);
        for(var _i = 0; _i < _ks.length; _i++){
          var _k = _ks[_i], _v = o[_k];
          if(typeof _v === 'string'){
            if(_v.indexOf('pg7vl') >= 0) o[_k] = _v.split('pg7vl').join('pg7v1');
            if(o[_k].indexOf('PG-7VL') >= 0) o[_k] = o[_k].split('PG-7VL').join('PG-7V1');
          } else if(_v && typeof _v === 'object') _pgFix(_v, d + 1);
          if(_k === 'pg7vl'){ if(!('pg7v1' in o)) o['pg7v1'] = o[_k]; delete o[_k]; }
          else if(_k.indexOf('pg7vl@') === 0){ var _nk = 'pg7v1' + _k.slice(5); if(!(_nk in o)) o[_nk] = o[_k]; delete o[_k]; }
        }
      };
      _pgFix(state, 0);
    } catch(_ePg){ console.warn("[pg7v1 rename]", _ePg); }
    /* ===== rev-vd-report-removed: 擊毀報告已拆除 =====
       舊日誌仍帶「點擊查看詳情」後綴與 vehicleDestroyed 資料，但開啟器已不存在，
       留著就是謊言。清掉後綴與欄位，保留摘要文字（陣亡人數仍有用）。 */
    try {
      if(Array.isArray(state.logs)){
        for(var _liVd = 0; _liVd < state.logs.length; _liVd++){
          var _lgVd = state.logs[_liVd];
          if(!_lgVd || _lgVd.type !== 'vehicle_destroyed') continue;
          if(typeof _lgVd.html === 'string'){
            _lgVd.html = _lgVd.html.replace('，<span class="log-link">點擊查看詳情</span>', '');
          }
          if(_lgVd.vehicleDestroyed) delete _lgVd.vehicleDestroyed;
        }
      }
    } catch(_eVd){ console.warn("[vd-report migrate]", _eVd); }

    state.proficiency = Object.assign(d.proficiency, s.proficiency || {});

    state.preferences = Object.assign(d.preferences, s.preferences || {});
    state.preferences.regions = (state.preferences.regions || []).filter(function(r){ return !!REGIONS[r]; });
    if(!Array.isArray(state.unlockedRegions)) state.unlockedRegions = d.unlockedRegions.slice();
    state.unlockedRegions = state.unlockedRegions.filter(function(r){ return !!REGIONS[r]; });
    if(state.unlockedRegions.indexOf('廢棄工廠') === -1) state.unlockedRegions.push('廢棄工廠');

    if(!Array.isArray(state.defeatedBosses)) state.defeatedBosses = [];
    {
      var _map = [
        {region:'廢棄實驗室', boss:'factory_king'},
        {region:'郊區公路', boss:'lab_queen'},
        {region:'輻射沼澤', boss:'road_tyrant'},
        {region:'廢土核心', boss:'swamp_hydra'}
      ];
      for(var mi = 0; mi < _map.length; mi++){
        var m = _map[mi];
        if(state.defeatedBosses.indexOf(m.boss) === -1){
          state.unlockedRegions = state.unlockedRegions.filter(function(x){ return x !== m.region && x !== m.region + 'II'; });
          state.preferences.regions = state.preferences.regions.filter(function(x){ return x !== m.region && x !== m.region + 'II'; });
        }
      }
    }

    state.base = Object.assign(d.base, s.base || {});
    if(!Array.isArray(state.base.slots)) state.base.slots = [];
    while(state.base.slots.length < 12) state.base.slots.push(null);
    if(state.base.slots.length > 12) state.base.slots.length = 12;
    if(!state.base.slots[0] || state.base.slots[0].id !== 'control') state.base.slots[0] = {id:'control',lv:1};
    /* rev-fix-building-lv-cap: load 時立即 clamp，避免超 50 的值在 _sanitizeState 前被讀 */
    for(var _bli = 0; _bli < state.base.slots.length; _bli++){
      var _bls = state.base.slots[_bli];
      if(_bls && typeof _bls.lv === 'number' && _bls.lv > 50) _bls.lv = 50;
    }

    if(!state.garden || typeof state.garden !== 'object') state.garden = {plots:new Array(20).fill(null), storage:{}};
    if(!Array.isArray(state.garden.plots)) state.garden.plots = new Array(20).fill(null);
    if(!Array.isArray(state.garden.battleLog)) state.garden.battleLog = [];
    if(!Array.isArray(state.garden.log)) state.garden.log = [];
    if(typeof state.garden.lastMealAt !== 'number') state.garden.lastMealAt = Math.floor(Date.now() / 3600000) * 3600000;
    while(state.garden.plots.length < 20) state.garden.plots.push(null);
    if(state.garden.plots.length > 20) state.garden.plots.length = 20;
    if(!state.garden.storage || typeof state.garden.storage !== 'object') state.garden.storage = {};
    if(typeof state.garden.food !== 'number') state.garden.food = 0;
    if(!state.garden.merchant || typeof state.garden.merchant !== 'object') state.garden.merchant = { foodLv:0, seedLv:0, throwLv:0, ammoLv:0, lastFood:0, lastSeed:0, lastThrow:0, lastAmmo:0, lastFeed:0 };
    if(typeof state.garden.nextServantTag !== 'number') state.garden.nextServantTag = 1;

    if(!Array.isArray(state.servants)) state.servants = [];
    for(var si = 0; si < state.servants.length; si++){
      var srv = state.servants[si];
      if(typeof srv.stamina !== 'number') srv.stamina = servantEffectiveMaxStamina(srv);
      if(!srv.foodPolicy) srv.foodPolicy = 'normal';
      if(typeof srv.resting !== 'boolean') srv.resting = false;
      if(typeof srv._starve !== 'boolean') srv._starve = false;
      if(!Array.isArray(srv.assignedPlots)) srv.assignedPlots = [];
      if(!Array.isArray(srv.talents)) srv.talents = [];
    }

    if(!state.explore || typeof state.explore !== 'object') state.explore = {};

    if(!state.garage || typeof state.garage !== 'object') state.garage = {};
    if(!Array.isArray(state.garage.ownedVehicles)) state.garage.ownedVehicles = ['btr80'];
    if(!state.garage.vehicleExp || typeof state.garage.vehicleExp !== 'object') state.garage.vehicleExp = {btr80:0};
    if(!state.garage.currentVehicle || !VEHICLES[state.garage.currentVehicle]) state.garage.currentVehicle = 'btr80';
    if(!state.garage.camo || typeof state.garage.camo !== 'object') state.garage.camo = {};
    if(!state.garage.researchProgress || typeof state.garage.researchProgress !== 'object') state.garage.researchProgress = {};
    if(typeof state.garage.globalExp !== 'number') state.garage.globalExp = 0;

    if(!state.vehicleAmmo || typeof state.vehicleAmmo !== 'object') state.vehicleAmmo = {};
    if(!state.vehicleDamage || typeof state.vehicleDamage !== 'object') state.vehicleDamage = {};

    if(!state.stashedWeapons) state.stashedWeapons = {};
    if(!state.pendingSalvageEquipped) state.pendingSalvageEquipped = {};
    if(!state.seals || typeof state.seals !== 'object') state.seals = {};
    for(var sk in state.seals){ state.seals[sk] = Math.max(0, parseInt(state.seals[sk] || 0, 10)); }
    if(!state.stats) state.stats = {kills:0, deaths:0, bossKills:0};

    /* rev-fix-named-id-normalize: 统一具名 id 为 baseId_mag_scope_grip 4 段 */
    (function(){
      function _normalize(id){
        if(!id || typeof id !== 'string') return id;
        /* a. 去掉 named_ 前缀（旧格式 named_xxx → xxx） */
        if(id.indexOf('named_') === 0) id = id.substring(6);
        var p = id.split('_');
        /* b. 5 段且 parts[0] 是 baseId → 之前 _migrateNamed 破坏的，截成 4 段 */
        if(p.length === 5 && typeof WEAPONS !== 'undefined' && WEAPONS[p[0]]){
          return p[0] + '_' + p[1] + '_' + p[2] + '_' + p[3];
        }
        /* c. 其他不动 */
        return id;
      }
      /* 迁移 inventory */
      var _ni = {};
      for(var _k in state.inventory){
        var _p = _k.split('@');
        if(_p.length !== 2){ delete state.inventory[_k]; continue; }
        var _nk = _normalize(_p[0]) + '@' + _p[1];
        _ni[_nk] = (_ni[_nk] || 0) + state.inventory[_k];
      }
      state.inventory = _ni;
      /* 迁移 equipped */
      for(var _s in state.player.equipped){
        if(state.player.equipped[_s]) state.player.equipped[_s] = _normalize(state.player.equipped[_s]);
      }
      /* 迁移 ALL_ITEMS */
      var _toDel = [];
      for(var _iid in ALL_ITEMS){
        var _nid = _normalize(_iid);
        if(_nid !== _iid){ _toDel.push(_iid); if(!ALL_ITEMS[_nid]) ALL_ITEMS[_nid] = ALL_ITEMS[_iid]; }
      }
      for(var _di = 0; _di < _toDel.length; _di++) delete ALL_ITEMS[_toDel[_di]];
    })();
    removeInvalidInventoryItems();
    consolidateInventoryDuplicates();
    _cleanupAmmoRarity();
    _cleanGardenStorageRarity();

    for(var slot in state.player.equipped){
      var id = state.player.equipped[slot];
      if(id && !ALL_ITEMS[id] && !isNamedWeaponId(id)){
        state.player.equipped[slot] = null;
        delete state.player.equippedRarity[slot];
      }
    }

        var _regen = function(id){
      if(!id || !isNamedWeaponId(id)) return;
      var parts = id.split('_');
      var _off = (parts.length === 5) ? 1 : 0;
      if(parts.length < 4) return;
      var baseId = parts[_off];
      if(!WEAPONS[baseId]) return;
      var mag = parts[_off + 1] === 'x' ? null : parseInt(parts[_off + 1], 10);
      var scopeShort = parts[_off + 2] === 'x' ? null : parts[_off + 2];
      var gripShort = parts[_off + 3] === 'x' ? null : parts[_off + 3];
      /* 短码→长名 */
      var _sMap = (typeof SCOPE_ID_SHORT !== 'undefined') ? SCOPE_ID_SHORT : { '1P87':'c','PSO-1':'l','PS320':'l','1P59':'l' };
      var _sLongMap = {};
      for(var _sk in _sMap){ if(!_sLongMap[_sMap[_sk]]) _sLongMap[_sMap[_sk]] = []; _sLongMap[_sMap[_sk]].push(_sk); }
      var _gMap = (typeof GRIP_ID_SHORT !== 'undefined') ? GRIP_ID_SHORT : { 'RK-1':'g' };
      var _gLongMap = {};
      for(var _gk in _gMap){ _gLongMap[_gMap[_gk]] = _gk; }
      var rules = WEAPON_MOD_RULES[baseId] || {};
      var validScopes = rules.scopes || [];
      var scopeLong = null;
      if(scopeShort){
        var cands = _sLongMap[scopeShort] || [];
        for(var ci = 0; ci < cands.length; ci++){
          if(validScopes.indexOf(cands[ci]) >= 0){ scopeLong = cands[ci]; break; }
        }
        if(!scopeLong && cands.length > 0) scopeLong = cands[0];
      }
      var gripLong = gripShort ? (_gLongMap[gripShort] || gripShort) : null;
      getOrCreateNamedItem(baseId, mag, scopeLong, gripLong);
    };
    for(var ik in state.inventory) _regen(ik.split('@')[0]);
    for(var sk2 in state.player.equipped) _regen(state.player.equipped[sk2]);

    /* rev-fix-named-migrate-all */
    (function(){
      var _seen = {};
      var _gs = (typeof GRIP_ID_SHORT !== 'undefined') ? GRIP_ID_SHORT : { 'RK-1': 'g' };
      var _gl = {};
      for(var _gk in _gs) _gl[_gs[_gk]] = _gk;
      function _patch(nid){
        if(_seen[nid]) return;
        _seen[nid] = 1;
        var _d = ALL_ITEMS[nid];
        if(!_d || !_d.named) return;
        if(typeof _d.combatRange !== 'number' || _d.combatRange <= 0){
          var _br = (typeof WEAPON_COMBAT_RANGE !== 'undefined' && WEAPON_COMBAT_RANGE[_d.type]) || 15;
          var _sm = _d.scope ? ((typeof SCOPE_RANGE_BONUS !== 'undefined' && SCOPE_RANGE_BONUS[_d.scope]) || 0) : 0;
          _d.combatRange = Math.round(_br * (1 + _sm) * 100) / 100;
        }
        if(typeof _d.grip === 'undefined'){
          var _p = nid.split('_');
          _d.grip = (_p.length === 5 && _p[4] !== 'x') ? (_gl[_p[4]] || _p[4]) : null;
        }
        /* rev-mod-truth: scopeBonus 已廢（hr 不再平加配件），清除舊存檔殘留 */
        if(typeof _d.scopeBonus !== 'undefined') delete _d.scopeBonus;
        if(typeof _d.detectBonus !== 'undefined') delete _d.detectBonus;
      }
      for(var _k in state.inventory) _patch(_k.split('@')[0]);
      for(var _s in state.player.equipped) if(state.player.equipped[_s]) _patch(state.player.equipped[_s]);
    })();
    /* rev-fix-named-name-dash: 重算具名武器显示名，保留 - */
    (function(){
      var _seen = {};
      var _gs = (typeof GRIP_ID_SHORT !== 'undefined') ? GRIP_ID_SHORT : { 'RK-1': 'g' };
      var _gl = {};
      for(var _gk in _gs) _gl[_gs[_gk]] = _gk;
      function _recalc(nid){
        if(_seen[nid]) return;
        _seen[nid] = 1;
        var _d = ALL_ITEMS[nid];
        if(!_d || !_d.named) return;
        var _p = nid.split('_');
        var _off = (_p.length === 5) ? 1 : 0;
        if(_p.length < 4) return;
        var _baseId = _p[_off];
        if(!WEAPONS[_baseId]) return;
        var _mag = _p[_off + 1] === 'x' ? null : parseInt(_p[_off + 1], 10);
        /* 用 _d.scope / _d.grip（已由 _regen 修复为长名） */
        _d.name = namedWeaponName(_baseId, _mag, _d.scope, _d.grip);
      }
      for(var _k in state.inventory) _recalc(_k.split('@')[0]);
      for(var _s in state.player.equipped) if(state.player.equipped[_s]) _recalc(state.player.equipped[_s]);
      for(var _nid in ALL_ITEMS){ if(isNamedWeaponId(_nid)) _recalc(_nid); }
    })();
    /* rev-fix-named-id-migrate: 老具名 id scope/grip 短码规范化 */
    (function(){
      var _sMap = (typeof SCOPE_ID_SHORT !== 'undefined') ? SCOPE_ID_SHORT : { '1P87': 'c', 'PSO-1': 'l', 'PS320': 'l', '1P59': 'l' };
      var _gMap = (typeof GRIP_ID_SHORT !== 'undefined') ? GRIP_ID_SHORT : { 'RK-1': 'g' };
      function _normId(oldId){
        if(!oldId || !isNamedWeaponId(oldId)) return oldId;
        var p = oldId.split('_');
        if(p.length !== 5) return oldId;
        var ns = _sMap[p[3]] || p[3];
        var ng = _gMap[p[4]] || p[4];
        if(ns === p[3] && ng === p[4]) return oldId;
        return p[1] + '_' + p[2] + '_' + ns + '_' + ng;
      }
      function _ensureItem(oldId, newId){
        if(ALL_ITEMS[newId]) return;
        if(!ALL_ITEMS[oldId]) return;
        ALL_ITEMS[newId] = Object.assign({}, ALL_ITEMS[oldId]);
      }
      var _inventoryMigrated = 0;
      var _keys = Object.keys(state.inventory);
      for(var _i = 0; _i < _keys.length; _i++){
        var k = _keys[_i];
        var parts = k.split('@');
        if(parts.length !== 2) continue;
        var oldId = parts[0];
        var newId = _normId(oldId);
        if(newId === oldId) continue;
        var newKey = newId + '@' + parts[1];
        _ensureItem(oldId, newId);
        state.inventory[newKey] = (state.inventory[newKey] || 0) + state.inventory[k];
        delete state.inventory[k];
        _inventoryMigrated++;
      }
      var _equippedMigrated = 0;
      for(var _slot in state.player.equipped){
        var _eid = state.player.equipped[_slot];
        if(!_eid) continue;
        var _newEid = _normId(_eid);
        if(_newEid === _eid) continue;
        _ensureItem(_eid, _newEid);
        state.player.equipped[_slot] = _newEid;
        _equippedMigrated++;
      }
      if(_inventoryMigrated > 0 || _equippedMigrated > 0){
        console.log('[rev-fix-named-id-migrate] 背包 ' + _inventoryMigrated + ' 件，装备 ' + _equippedMigrated + ' 件');
      }
    })();
    /* rev-fix-named-scope-validity: 具名武器 scope 不合法时自动纠正（rpdn PS320 → PSO-1） */
    (function(){
      var _sMap = (typeof SCOPE_ID_SHORT !== 'undefined') ? SCOPE_ID_SHORT : { '1P87':'c','PSO-1':'l','PS320':'l','1P59':'l' };
      var _seen = {};
      function _fixScope(nid){
        if(_seen[nid]) return;
        _seen[nid] = 1;
        var _d = ALL_ITEMS[nid];
        if(!_d || !_d.named || !_d.scope) return;
        var _baseId = _d.baseId;
        if(!_baseId || !WEAPON_MOD_RULES[_baseId]) return;
        var _rules = WEAPON_MOD_RULES[_baseId];
        var _validScopes = _rules.scopes || [];
        if(_validScopes.indexOf(_d.scope) >= 0) return;
        /* scope 不合法，从 id 短码反查 */
        var _p = nid.split('_');
        var _off = (_p.length === 5) ? 1 : 0;
        if(_p.length < 4) return;
        var _short = _p[_off + 2];
        if(_short === 'x') return;
        var _oldScope = _d.scope;
        var _newScope = null;
        for(var _long in _sMap){
          if(_sMap[_long] === _short && _validScopes.indexOf(_long) >= 0){ _newScope = _long; break; }
        }
        if(!_newScope) return;
        _d.scope = _newScope;
        /* 重算 combatRange */
        var _baseRange = (typeof WEAPON_COMBAT_RANGE !== 'undefined' && WEAPON_COMBAT_RANGE[_d.type]) || 15;
        var _rangeMult = (typeof SCOPE_RANGE_BONUS !== 'undefined' && SCOPE_RANGE_BONUS[_newScope]) || 0;
        _d.combatRange = Math.round(_baseRange * (1 + _rangeMult) * 100) / 100;
        console.log('[fix-named-scope]', nid, _oldScope, '→', _newScope);
      }
      for(var _k in state.inventory) _fixScope(_k.split('@')[0]);
      for(var _s in state.player.equipped) if(state.player.equipped[_s]) _fixScope(state.player.equipped[_s]);
      for(var _nid in ALL_ITEMS){ if(isNamedWeaponId(_nid)) _fixScope(_nid); }
    })();
    /* rev-fix-named-name-2: 具名武器 scope 从短码/非法值修正为长名，并重算 name */
    (function(){
      var _sShort = (typeof SCOPE_ID_SHORT !== 'undefined') ? SCOPE_ID_SHORT : { '1P87':'c','PSO-1':'l','PS320':'l','1P59':'l' };
      var _sLong = {};
      for(var _sk in _sShort){ if(!_sLong[_sShort[_sk]]) _sLong[_sShort[_sk]] = []; _sLong[_sShort[_sk]].push(_sk); }
      var _gShort = (typeof GRIP_ID_SHORT !== 'undefined') ? GRIP_ID_SHORT : { 'RK-1':'g' };
      var _gLong = {};
      for(var _gk in _gShort){ _gLong[_gShort[_gk]] = _gk; }
      var _seen = {};
      function _resolveScope(baseId, shortOrLong){
        if(!shortOrLong) return null;
        var rules = WEAPON_MOD_RULES[baseId] || {};
        var valid = rules.scopes || [];
        /* 已经是合法长名 */
        if(valid.indexOf(shortOrLong) >= 0) return shortOrLong;
        /* 是短码 → 从 valid 里找映射到该短码的长名 */
        var candidates = _sLong[shortOrLong] || [];
        for(var i = 0; i < candidates.length; i++){
          if(valid.indexOf(candidates[i]) >= 0) return candidates[i];
        }
        /* 都不合法，返回 null（视为无瞄具） */
        return null;
      }
      function _fix(nid){
        if(_seen[nid]) return;
        _seen[nid] = 1;
        var d = ALL_ITEMS[nid];
        if(!d || !d.named) return;
        var baseId = d.baseId;
        if(!baseId || !WEAPONS[baseId]) return;
        var p = nid.split('_');
        var _off = (p.length === 5) ? 1 : 0;
        if(p.length < 4) return;
        var mag = p[_off + 1] === 'x' ? null : parseInt(p[_off + 1], 10);
        var idScope = p[_off + 2] === 'x' ? null : p[_off + 2];
        var idGrip = p[_off + 3] === 'x' ? null : (_gLong[p[_off + 3]] || p[_off + 3]);
        /* 2. d.scope 如果非法，用 id 短码解析 */
        var oldScope = d.scope;
        var newScope = _resolveScope(baseId, d.scope);
        if(!newScope && idScope){
          newScope = _resolveScope(baseId, idScope);
        }
        if(newScope !== oldScope){
          d.scope = newScope;
          console.log('[fix-named-name-2]', nid, 'scope:', oldScope, '→', newScope);
        }
        /* 3. 修 grip */
        if(typeof d.grip === 'undefined' || d.grip === null || d.grip === ''){
          if(idGrip) d.grip = idGrip;
        }
        /* 4. 重算 name */
        var newName = namedWeaponName(baseId, mag, d.scope, d.grip);
        if(newName !== d.name){
          console.log('[fix-named-name-2]', nid, 'name:', d.name, '→', newName);
          d.name = newName;
        }
        /* 5. 重算 combatRange */
        var baseRange = (typeof WEAPON_COMBAT_RANGE !== 'undefined' && WEAPON_COMBAT_RANGE[d.type]) || 15;
        var rMult = (d.scope && typeof SCOPE_RANGE_BONUS !== 'undefined' && SCOPE_RANGE_BONUS[d.scope]) || 0;
        d.combatRange = Math.round(baseRange * (1 + rMult) * 100) / 100;
      }
      for(var _k in state.inventory) _fix(_k.split('@')[0]);
      for(var _s in state.player.equipped) if(state.player.equipped[_s]) _fix(state.player.equipped[_s]);
      for(var _nid in ALL_ITEMS){ if(isNamedWeaponId(_nid)) _fix(_nid); }
    })();
    /* rev-fix-grip-long-name: d.grip 是短码(g)时反查为长名(RK-1)，并重算 name */
    (function(){
      var _gShort = (typeof GRIP_ID_SHORT !== 'undefined') ? GRIP_ID_SHORT : { 'RK-1':'g' };
      var _gLongMap = {};
      for(var _k in _gShort) _gLongMap[_gShort[_k]] = _k;
      var _seen = {};
      function _fix(nid){
        if(_seen[nid]) return; _seen[nid] = 1;
        var d = ALL_ITEMS[nid];
        if(!d || !d.named) return;
        if(!d.grip) return;
        if(!_gLongMap[d.grip]) return;
        var oldGrip = d.grip;
        d.grip = _gLongMap[d.grip];
        var p = nid.split('_');
        var _off = (p.length === 5) ? 1 : 0;
        var mag = (p[_off + 1] === 'x') ? null : parseInt(p[_off + 1], 10);
        var newName = namedWeaponName(d.baseId, mag, d.scope, d.grip);
        console.log('[fix-grip]', nid, 'grip:', oldGrip, '→', d.grip, 'name:', d.name, '→', newName);
        d.name = newName;
      }
      for(var _kk in state.inventory) _fix(_kk.split('@')[0]);
      for(var _s in state.player.equipped) if(state.player.equipped[_s]) _fix(state.player.equipped[_s]);
      for(var _nid in ALL_ITEMS){ if(isNamedWeaponId(_nid)) _fix(_nid); }
    })();
    /* rev-remove-named-prefix-migrate: 去掉旧存档 named_ 前缀 */
    (function(){
      function _strip(id){ return (id && id.indexOf("named_") === 0) ? id.substring(6) : id; }
      var _ni = {};
      for(var _k in state.inventory){
        var _p = _k.split("@");
        var _nk = _strip(_p[0]) + "@" + _p[1];
        _ni[_nk] = (_ni[_nk] || 0) + state.inventory[_k];
      }
      state.inventory = _ni;
      for(var _s in state.player.equipped){
        if(state.player.equipped[_s]) state.player.equipped[_s] = _strip(state.player.equipped[_s]);
      }
      for(var _iid in ALL_ITEMS){
        if(_iid.indexOf("named_") === 0){
          var _nid = _iid.substring(6);
          ALL_ITEMS[_nid] = ALL_ITEMS[_iid];
          delete ALL_ITEMS[_iid];
        }
      }
    })();
    window.__stateLoading = false; /* rev-uniq-safe */
  window.__stateLoading = false; /* rev-load-clear */
  _initUnlockedFrom();
  /* rev-canon-persist: 還原「最後改裝」註冊表（跨 reload 生效） */
  if(state.weaponCanonAt && typeof state.weaponCanonAt === 'object'){
    for(var _ck in state.weaponCanonAt){ _weaponCanonAt[_ck] = state.weaponCanonAt[_ck]; }
  }
  /* rev-eq-loadorder: 先解除 __eqLoading 守衛，再跑遷移。
     舊順序在守衛仍為 true 時呼叫 _eqMigrateAll → _unifyWeaponBase 全部空跑，
     遷移從未在 load 生效。 */
  window.__eqLoading = false;
  try{ window._eqMigrateAll(); }catch(e){ console.warn('[eq migrate]', e); }
  /* rev-weapon-single-migrate 已移除：它是引用模型之前的舊遷移，會把
     「持有位已引用」的庫存 canonical（擁有權記錄）當重複副本刪除 —— 語義相反。
     新模型：canonical 恆存在且為 1；玩家 / 載員 / 守衛是它的引用，兩者共存。 *//* rev-fix-sanitize-state: 通用存檔自檢 */
    _sanitizeState();

    return true;
  } catch(e){
    window.__stateLoading = false; /* rev-uniq-safe */
    window.__stateLoading = false; /* rev-load-flag-catch */
    window.__eqLoading = false;
    console.warn('[load] err:', e);
    return false;
  }
}

// ===== 通用工具 =====
function $(s, e){ return (e || document).querySelector(s); }
function $$(s, e){ return Array.from((e || document).querySelectorAll(s)); }
function el(t, c, h){ var e = document.createElement(t); if(c) e.className = c; if(h != null) e.innerHTML = h; return e; }
function pick(a){ return a[Math.floor(Math.random() * a.length)]; }
function pickN(a, n){ var c = a.slice(), r = []; for(var i = 0; i < n && c.length; i++){ r.push(c.splice(Math.floor(Math.random() * c.length), 1)[0]); } return r; }
function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }
function rnd(a, b){ return a + Math.random() * (b - a); }
function rndInt(a, b){ return Math.floor(rnd(a, b + 1)); }
function fmtTime(ts){ var d = new Date(ts); return String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0') + ':' + String(d.getSeconds()).padStart(2,'0'); }
function rarityClass(r){ return 'r-' + r; }

// ===== 背包 =====
function invKey(id, r){ return id + '@' + r; }
/* rev-unique-weapon: 同 baseId 主副武器唯一，保留优先级最高的 */
function _weaponPriority(id, rarity){
  /* rev-eq-coexist: 型號唯一適用於 主/副/近戰 + 護甲；投擲物 / 背包不適用 */
  if(!id) return -1;
  var d = ALL_ITEMS[id];
  if(!d) return -1;
  if(!d.slot || d.slot === 'throwable' || d.slot === 'backpack') return -1;
  var r = RARITY_ORDER.indexOf(rarity);
  if(r < 0) return -1;
  return r + (d.named ? 0.5 : 0);
}
function _weaponBaseId(id){
  /* rev-eq-coexist: 型號 key */
  if(!id) return null;
  var d = ALL_ITEMS[id];
  if(!d) return null;
  if(!d.slot || d.slot === 'throwable' || d.slot === 'backpack') return null;
  if(d.named) return d.baseId || null;
  if(d.slot === 'primary' || d.slot === 'secondary' || d.slot === 'melee') return WEAPONS[id] ? id : null;
  return id;
}
/* 同型號主副武器唯一化：玩家 / 載員 / 守衛塔 / 背包合計只保留一把。
   優先序 = 稀有度（具名 > 傳奇 > …），同為具名時以最後改裝為準。
   落敗的持有位直接換成 canonical（自動更新，不卸下）；背包多餘分解為材料。 */
var _weaponCanonAt = {};
var _unifyBusy = false;
function _weaponRefs(){
  /* rev-eq-coexist: 所有持有位。每個持有位都是「同一把武器的引用」，
     可以與其它持有位同時存在，互不排斥。 */
  var out = [];
  var eq = state.player.equipped || {};
  var er = state.player.equippedRarity || {};
  ['primary','secondary','melee','head','face','top','pants','shoes'].forEach(function(s){
    if(!eq[s]) return;
    out.push({ label:'玩家·' + window.slotLabel(s), id:eq[s], rar:er[s] || '一般',
      set:function(id, r){ eq[s] = id; if(id) er[s] = r; else delete er[s]; } });
  });
  var ps = (state.station && state.station.passengers) || [];
  ps.forEach(function(p, i){
    if(!p) return;
    [['primary','primaryWeapon','primaryWeaponRarity'],
     ['secondary','secondaryWeapon','secondaryWeaponRarity'],
     ['head','helmet','helmetRarity'],
     ['top','body','bodyRarity']].forEach(function(t){
      if(!p[t[1]]) return;
      out.push({ label:'載員#' + (i + 1) + '·' + window.slotLabel(t[0]), id:p[t[1]], rar:p[t[2]] || '一般',
        set:function(id, r){ p[t[1]] = id; p[t[2]] = id ? r : ''; } });
    });
  });
  var plots = (state.garden && state.garden.plots) || [];
  plots.forEach(function(pl, i){
    var tc = pl && pl.towerConfig;
    if(!tc || !tc.eq) return;
    ['primary','secondary','head','top'].forEach(function(s){
      if(!tc.eq[s]) return;
      var nm = (typeof plotCoordName === 'function') ? plotCoordName(i) : ('#' + (i + 1));
      out.push({ label:'守衛' + nm + '·' + window.slotLabel(s), id:tc.eq[s], rar:(tc.eqRarity && tc.eqRarity[s]) || '一般',
        set:function(id, r){ tc.eq[s] = id; tc.eqRarity = tc.eqRarity || {}; if(id) tc.eqRarity[s] = r; else delete tc.eqRarity[s]; } });
    });
  });
  return out;
}
function _weaponScore(baseId, id, rar){
  var pri = _weaponPriority(id, rar);
  if(pri < 0) return -1;
  var reg = _weaponCanonAt[baseId];
  var t = (reg && reg.id === id) ? (reg.at || 0) : 0;
  return pri * 1e15 + t;
}
function _weaponBest(baseId){
  var best = null, bs = -1;
  var refs = _weaponRefs();
  for(var i = 0; i < refs.length; i++){
    var r = refs[i];
    if(_weaponBaseId(r.id) !== baseId) continue;
    var s = _weaponScore(baseId, r.id, r.rar);
    if(s > bs){ bs = s; best = { id:r.id, rar:r.rar }; }
  }
  var keys = Object.keys(state.inventory);
  for(var j = 0; j < keys.length; j++){
    var p = keys[j].split('@');
    if(p.length !== 2 || (state.inventory[keys[j]] || 0) <= 0) continue;
    if(_weaponBaseId(p[0]) !== baseId) continue;
    var s2 = _weaponScore(baseId, p[0], p[1]);
    if(s2 > bs){ bs = s2; best = { id:p[0], rar:p[1] }; }
  }
  return best;
}
function _unifyWeaponBase(baseId){
  /* rev-eq-coexist: 一個型號只保留最高稀有度那一份。
     庫存那一份 = 擁有權記錄；玩家 / 載員 / 守衛是它的「引用」，可同時存在。
       · 持有位一律升級為 canonical —— 絕不清空
       · canonical 庫存 key 恆存在且為 1 —— 絕不刪除
       · 只分解「較低稀有度」與「同鍵多餘」
       · unlockedEquip 收斂到 canonical
       · 全程靜默；存檔載入期間不執行 */
  if(_unifyBusy || !baseId || window.__eqLoading) return;
  _unifyBusy = true;
  try{
    var best = _weaponBest(baseId);
    if(!best || !ALL_ITEMS[best.id]) return;
    var bestRar = best.rar || '一般';
    var bestKey = best.id + '@' + bestRar;
    var refs = _weaponRefs();
    for(var r = 0; r < refs.length; r++){
      var ref = refs[r];
      if(_weaponBaseId(ref.id) !== baseId) continue;
      if(ref.id === best.id && (ref.rar || '一般') === bestRar) continue;
      ref.set(best.id, bestRar);
    }
    var keys = Object.keys(state.inventory);
    for(var i = 0; i < keys.length; i++){
      var k = keys[i];
      var p = k.split('@');
      if(p.length !== 2) continue;
      if(_weaponBaseId(p[0]) !== baseId) continue;
      var n = state.inventory[k] || 0;
      if(k === bestKey){
        if(n <= 0){ state.inventory[k] = 1; continue; }
        if(n > 1){ state.inventory[k] = 1; salvageToMaterials(p[0], p[1], n - 1); }
        continue;
      }
      delete state.inventory[k];
      if(n > 0) salvageToMaterials(p[0], p[1], n);
    }
    if(!state.inventory[bestKey]) state.inventory[bestKey] = 1;
    if(!state.unlockedEquip) state.unlockedEquip = {};
    for(var uk in state.unlockedEquip){
      var up = uk.split('@');
      if(up.length !== 2) continue;
      if(_weaponBaseId(up[0]) !== baseId) continue;
      if(uk !== bestKey) delete state.unlockedEquip[uk];
    }
    state.unlockedEquip[bestKey] = true;
  } finally { _unifyBusy = false; }
}
/* true = 新武器優先級低於現有同型號，應該分解 */
function _resolveWeaponUniqueness(newId, newRarity){
  /* rev-eq-coexist: 只有「嚴格低於」現有 canonical 才在入手時直接分解。
     等於（同 id 同稀有度）放行 → 交由 _unifyWeaponBase 收斂為 1。 */
  var baseId = _weaponBaseId(newId);
  if(!baseId) return false;
  var best = _weaponBest(baseId);
  if(!best) return false;
  if(newId === best.id && (newRarity || '一般') === (best.rar || '一般')) return false;
  return _weaponScore(baseId, newId, newRarity) < _weaponScore(baseId, best.id, best.rar);
}
function invAddRaw(id, r, c){
  if(c <= 0) return;
  if(!ALL_ITEMS[id] && !isNamedWeaponId(id)){ console.warn('[invAddRaw] 非法物品', id); return; }
  if(_resolveWeaponUniqueness(id, r)){ salvageToMaterials(id, r, c); return; }
  var k = invKey(id, r);
  state.inventory[k] = (state.inventory[k] || 0) + c;
  if(ALL_ITEMS[id] && ALL_ITEMS[id].slot){
    if(!state.unlockedEquip) state.unlockedEquip = {};
    state.unlockedEquip[id + '@' + r] = true;
  }
  var _b = _weaponBaseId(id);
  if(_b) _unifyWeaponBase(_b);
}
function invRemove(id, r, c){
  if(typeof SEEDS !== 'undefined' && SEEDS[id]){ return gardenStorageRemove(id, r, c); }
  var k = invKey(id, r);
  if(!state.inventory[k] || state.inventory[k] < c) return false;
  state.inventory[k] -= c;
  if(state.inventory[k] <= 0) delete state.inventory[k];
  return true;
}
function invCount(id, r){ return state.inventory[invKey(id, r)] || 0; }
function invList(){
  var l = [];
  for(var k in state.inventory){
    var p = k.split('@');
    if(p.length !== 2) continue;
    var id = p[0], r = p[1];
    var def = itemDef(id);
    if(!def && !isNamedWeaponId(id)) continue;
    l.push({id:id, rarity:r, count:state.inventory[k], def:def});
  }
  return l;
}
function _sanitizeState(){
  /* rev-fix-sanitize-state: 通用存檔自檢，移除不符合當前定義的條目 */
  const removed = [];
  const fixed = [];

  /* 1. vehicleAmmo */
  if(state.vehicleAmmo && typeof state.vehicleAmmo === 'object'){
    for(const vid in state.vehicleAmmo){
      if(typeof VEHICLES !== 'undefined' && !VEHICLES[vid]){
        removed.push('vehicleAmmo:' + vid);
        delete state.vehicleAmmo[vid];
        continue;
      }
      const ld = (typeof _getLoadout === 'function') ? _getLoadout(vid) : null;
      if(!ld) continue;
      const validWeapons = Object.keys(ld);
      const ammoState = state.vehicleAmmo[vid];
      for(const wid in ammoState){
        if(validWeapons.indexOf(wid) < 0){
          removed.push('vehicleAmmo:' + vid + '.' + wid);
          delete ammoState[wid];
          continue;
        }
        const a = ammoState[wid];
        if(!a || typeof a !== 'object') continue;
        const defs = (typeof VEHICLE_MAIN_AMMO_POOL !== 'undefined' && VEHICLE_MAIN_AMMO_POOL[wid]) || [];
        const validIds = defs.map(function(x){ return x.id; });
        if(validIds.length === 0) continue;
        let changed = false;
        if(a.breakdown){
          for(const bid in a.breakdown){
            if(validIds.indexOf(bid) < 0){
              removed.push('vehicleAmmo:' + vid + '.' + wid + '.breakdown.' + bid);
              delete a.breakdown[bid];
              changed = true;
            }
          }
        }
        if(a.presetBreakdown){
          for(const bid in a.presetBreakdown){
            if(validIds.indexOf(bid) < 0){
              removed.push('vehicleAmmo:' + vid + '.' + wid + '.presetBreakdown.' + bid);
              delete a.presetBreakdown[bid];
              changed = true;
            }
          }
        }
        if(changed && a.breakdown){
          let sum = 0;
          for(const k in a.breakdown) sum += (a.breakdown[k] || 0);
          if((a.current || 0) > sum){
            fixed.push('vehicleAmmo:' + vid + '.' + wid + '.current');
            a.current = sum;
          }
        }
      }
    }
  }

  /* 2. station */
  if(state.station){
    const srvIds = new Set((state.servants || []).map(function(s){ return s.id; }));
    if(state.station.crew){
      for(const r of ['commander','gunner','driver']){
        if(state.station.crew[r] && !srvIds.has(state.station.crew[r])){
          removed.push('station.crew.' + r);
          state.station.crew[r] = null;
        }
      }
    }
    if(Array.isArray(state.station.passengers)){
      const before = state.station.passengers.length;
      state.station.passengers = state.station.passengers.filter(function(p){
        return p && p.srvId && srvIds.has(p.srvId);
      });
      if(state.station.passengers.length < before){
        removed.push('station.passengers:' + (before - state.station.passengers.length));
      }
    }
  }

  /* 3. explore region */
  if(state.explore && typeof state.explore === 'object'){
    for(const k in state.explore){
      const r = k.split('#')[0];
      if(typeof REGIONS !== 'undefined' && !REGIONS[r]){
        removed.push('explore.' + k);
        delete state.explore[k];
      }
    }
  }

  /* 4. ammoOrder */
  if(state.preferences && state.preferences.ammoOrder){
    for(const k in state.preferences.ammoOrder){
      const order = state.preferences.ammoOrder[k];
      if(!Array.isArray(order)){ delete state.preferences.ammoOrder[k]; continue; }
      const filtered = order.filter(function(aid){
        if(!aid) return false;
        if(typeof AMMO !== 'undefined' && AMMO[aid]) return true;
        if(typeof WEAPONS !== 'undefined' && WEAPONS[aid] && WEAPONS[aid].slot === 'throwable') return true;
        return false;
      });
      if(filtered.length !== order.length){
        removed.push('ammoOrder.' + k + ':' + (order.length - filtered.length));
        state.preferences.ammoOrder[k] = filtered;
      }
    }
  }

  /* 5. crafting */
  if(Array.isArray(state.crafting)){
    const before = state.crafting.length;
    state.crafting = state.crafting.filter(function(c){
      if(!c || c.type !== 'mod') return false;
      if(!c.modInfo || typeof WEAPONS === 'undefined' || !WEAPONS[c.modInfo.baseId]) return false;
      return true;
    });
    if(state.crafting.length < before){
      removed.push('crafting:' + (before - state.crafting.length));
    }
  }

  /* 6. garden.storageBatches */
  if(state.garden && state.garden.storageBatches && typeof state.garden.storageBatches === 'object'){
    for(const k in state.garden.storageBatches){
      const idx = k.lastIndexOf('@');
      if(idx < 0){ delete state.garden.storageBatches[k]; continue; }
      const id = k.slice(0, idx);
      const kind = (typeof _gardenStorageKind === 'function') ? _gardenStorageKind(id) : null;
      if(!kind){
        removed.push('garden.storageBatches.' + k);
        delete state.garden.storageBatches[k];
      }
    }
  }

  /* 7. servants.assignedPlots */
  if(Array.isArray(state.servants) && state.garden && Array.isArray(state.garden.plots)){
    const plots = state.garden.plots;
    for(const srv of state.servants){
      if(!Array.isArray(srv.assignedPlots)) continue;
      const before = srv.assignedPlots.length;
      srv.assignedPlots = srv.assignedPlots.filter(function(idx){
        return typeof idx === 'number' && idx >= 0 && idx < plots.length && !!plots[idx];
      });
      if(srv.assignedPlots.length < before){
        removed.push('servant.' + srv.id + '.assignedPlots:' + (before - srv.assignedPlots.length));
      }
    }
  }

  /* 8. garden.plots crop */
  if(state.garden && Array.isArray(state.garden.plots)){
    for(let i = 0; i < state.garden.plots.length; i++){
      const p = state.garden.plots[i];
      if(!p || !p.crop) continue;
      if(typeof SEEDS !== 'undefined' && !SEEDS[p.crop.seedId]){
        removed.push('plot[' + i + '].crop');
        p.crop = null;
      }
    }
  }

  /* rev-fix-sanitize-garage: 清理 garage 中無效 vid */
  if(state.garage && typeof state.garage === 'object'){
    if(Array.isArray(state.garage.ownedVehicles)){
      const _ovB = state.garage.ownedVehicles.length;
      state.garage.ownedVehicles = state.garage.ownedVehicles.filter(function(vid){
        return (typeof VEHICLES !== 'undefined') && !!VEHICLES[vid];
      });
      if(state.garage.ownedVehicles.length < _ovB) removed.push('garage.ownedVehicles:'+(_ovB-state.garage.ownedVehicles.length));
      if((typeof VEHICLES !== 'undefined') && VEHICLES.btr80 && state.garage.ownedVehicles.indexOf('btr80') < 0){
        state.garage.ownedVehicles.unshift('btr80'); removed.push('garage.ownedVehicles:restore_btr80');
      }
    }
    if(state.garage.vehicleExp){
      for(const _v in state.garage.vehicleExp){
        if((typeof VEHICLES === 'undefined') || !VEHICLES[_v]){ delete state.garage.vehicleExp[_v]; removed.push('garage.vehicleExp:'+_v); }
      }
    }
    if(state.garage.researchProgress){
      for(const _v in state.garage.researchProgress){
        if((typeof VEHICLES === 'undefined') || !VEHICLES[_v]){ delete state.garage.researchProgress[_v]; removed.push('garage.researchProgress:'+_v); }
      }
    }
    if(state.garage.researchTarget && ((typeof VEHICLES === 'undefined') || !VEHICLES[state.garage.researchTarget])){
      removed.push('garage.researchTarget:'+state.garage.researchTarget); state.garage.researchTarget = null;
    }
  }

  /* rev-fix-building-lv-cap: 建築等級超過 50 一律重置為 50 */
  if(state.base && Array.isArray(state.base.slots)){
    for(let _bi = 0; _bi < state.base.slots.length; _bi++){
      const _bs = state.base.slots[_bi];
      if(_bs && typeof _bs.lv === 'number' && _bs.lv > 50){
        fixed.push('base.slots[' + _bi + '].lv=' + _bs.lv + '->50');
        _bs.lv = 50;
      }
    }
  }
  /* rev-6b43-retire: 6B43 已從定義移除 —— 清掉存檔各處殘留（背包 / 玩家裝備 /
     解鎖記錄 / 載員護甲 / 守衛塔）。只針對此 id：通用「定義不存在就刪」會誤刪
     需要 _eqMigrateAll 重建的具名武器。冪等。 */
  try{
    var _rid = '6b43';
    for(var _rk in state.inventory){
      if(_rk.split('@')[0] === _rid){ removed.push('inventory:' + _rk); delete state.inventory[_rk]; }
    }
    if(state.player && state.player.equipped){
      for(var _rs in state.player.equipped){
        if(state.player.equipped[_rs] === _rid){
          removed.push('player.equipped.' + _rs);
          state.player.equipped[_rs] = null;
          if(state.player.equippedRarity) delete state.player.equippedRarity[_rs];
        }
      }
    }
    if(state.unlockedEquip){
      for(var _ru in state.unlockedEquip){
        if(_ru.split('@')[0] === _rid){ removed.push('unlockedEquip:' + _ru); delete state.unlockedEquip[_ru]; }
      }
    }
    var _rps = (state.station && Array.isArray(state.station.passengers)) ? state.station.passengers : [];
    for(var _ri = 0; _ri < _rps.length; _ri++){
      var _rp = _rps[_ri]; if(!_rp) continue;
      if(_rp.body === _rid){ removed.push('passenger[' + _ri + '].body'); _rp.body = null; _rp.bodyRarity = ''; }
      if(_rp.helmet === _rid){ removed.push('passenger[' + _ri + '].helmet'); _rp.helmet = null; _rp.helmetRarity = ''; }
    }
    var _rpl = (state.garden && Array.isArray(state.garden.plots)) ? state.garden.plots : [];
    for(var _rj = 0; _rj < _rpl.length; _rj++){
      var _rtc = _rpl[_rj] && _rpl[_rj].towerConfig;
      if(!_rtc || !_rtc.eq) continue;
      for(var _rt in _rtc.eq){
        if(_rtc.eq[_rt] === _rid){
          removed.push('tower[' + _rj + '].eq.' + _rt);
          _rtc.eq[_rt] = null;
          if(_rtc.eqRarity) delete _rtc.eqRarity[_rt];
        }
      }
    }
  }catch(_eRetire){ console.warn('[6b43 retire]', _eRetire); }
  if(removed.length > 0 || fixed.length > 0){
    console.warn('[sanitize] removed=' + removed.length + ' fixed=' + fixed.length);
    if(removed.length > 0) console.warn('[sanitize] removed:', removed.slice(0, 30));
    if(fixed.length > 0) console.warn('[sanitize] fixed:', fixed.slice(0, 30));
  }
  return { removed: removed, fixed: fixed };
}

function _initUnlockedFrom(){
  /* rev-eq-permission: 權限來源 = 背包 + 所有持有位（玩家 / 載員 / 守衛塔）。
     裝備給守衛或載員不會留在背包，但權限必須保留，否則玩家選單會看不到。 */
  if(!state.unlockedEquip || typeof state.unlockedEquip !== 'object') state.unlockedEquip = {};
  var _reg = function(id, rar){
    if(!id) return;
    var d = ALL_ITEMS[id];
    if(d && d.slot) state.unlockedEquip[id + '@' + (rar || '一般')] = true;
  };
  for(var k in state.inventory){
    var p = k.split('@');
    if(p.length !== 2) continue;
    _reg(p[0], p[1]);
  }
  for(var slot in state.player.equipped){
    _reg(state.player.equipped[slot], state.player.equippedRarity[slot]);
  }
  var _ps = (state.station && state.station.passengers) || [];
  for(var i = 0; i < _ps.length; i++){
    var pp = _ps[i]; if(!pp) continue;
    _reg(pp.primaryWeapon, pp.primaryWeaponRarity);
    _reg(pp.secondaryWeapon, pp.secondaryWeaponRarity);
    _reg(pp.helmet, pp.helmetRarity);
    _reg(pp.body, pp.bodyRarity);
  }
  var _plots = (state.garden && state.garden.plots) || [];
  for(var j = 0; j < _plots.length; j++){
    var tc = _plots[j] && _plots[j].towerConfig;
    if(!tc || !tc.eq) continue;
    var tr = tc.eqRarity || {};
    var slots = ['head','top','primary','secondary'];
    for(var s = 0; s < slots.length; s++){ _reg(tc.eq[slots[s]], tr[slots[s]]); }
  }
}
/* rev-eq-canon: 所有裝備選單的唯一候選來源。
   每個型號一列，只顯示最高稀有度；來源 = 庫存（擁有權）∪ 所有持有位。
   絕不讀 unlockedEquip —— 那是「每個 id@稀有度」的永久log，會把所有稀有度都列出來。
   投擲物是消耗品，仍按庫存逐稀有度列出。 */
window._equipCandidates = function(slot){
  /* rev-eq-coexist: 三個選單（玩家 / 載員 / 守衛）的唯一候選來源。
     每型號一列，只顯示最高稀有度；來源 = 庫存（擁有權）∪ 所有持有位。
     絕不讀 unlockedEquip（那是全稀有度 log）。投擲物仍按庫存逐稀有度列出。 */
  if(!window.__eqMigrated){
    window.__eqMigrated = true;
    try{ if(typeof window._eqMigrateAll === 'function') window._eqMigrateAll(); }catch(e){ console.warn('[eq migrate]', e); }
  }
  var out = [];
  var _sort = function(a, b){
    var ra = sortByRarityDesc(a, b);
    if(ra !== 0) return ra;
    return String((a.def && a.def.name) || '').localeCompare(String((b.def && b.def.name) || ''), 'zh-Hant');
  };
  if(slot === 'throwable'){
    for(var k in state.inventory){
      var p = k.split('@');
      if(p.length !== 2) continue;
      if((state.inventory[k] || 0) <= 0) continue;
      var d = itemDef(p[0]);
      if(!d || d.slot !== 'throwable') continue;
      out.push({ id:p[0], rarity:p[1], def:d, count:state.inventory[k] });
    }
    out.sort(_sort);
    return out;
  }
  var byBase = {};
  function consider(id, rar){
    if(!id) return;
    var d = itemDef(id);
    if(!d || d.slot !== slot) return;
    var b = _weaponBaseId(id) || id;
    var sc = _weaponScore(b, id, rar || '一般');
    var prev = byBase[b];
    if(!prev || sc > prev._sc) byBase[b] = { id:id, rarity:rar || '一般', def:d, _sc:sc };
  }
  for(var k2 in state.inventory){
    var p2 = k2.split('@');
    if(p2.length !== 2) continue;
    if((state.inventory[k2] || 0) <= 0) continue;
    consider(p2[0], p2[1]);
  }
  _weaponRefs().forEach(function(r){ consider(r.id, r.rar); });
  for(var b2 in byBase){
    var e = byBase[b2];
    out.push({ id:e.id, rarity:e.rarity, def:e.def, count:1 });
  }
  out.sort(_sort);
  return out;
};;
/* 一次性遷移：持有位引用但庫存缺記錄 → 補回；同型號收斂到最高稀有度 */
window._eqMigrateAll = function(){
  /* rev-eq-regen: 具名武器定義自愈。ALL_ITEMS 是執行期物件，reload 後靠
     load 的 _regen 從「庫存 + 玩家裝備」重建；舊遷移刪掉庫存擁有權記錄後，
     只被載員 / 守衛持有的具名武器永遠重建不出來 → itemDef=null → 視同被移除。
     此處從 持有位 / 庫存 / 潛行收槍 的 id 本身重建（id 編碼 baseId_mag_scope_grip）。 */
  function _regenFromId(id){
    if(!id || ALL_ITEMS[id] || !isNamedWeaponId(id)) return;
    var p = parseNamedId(id);
    if(!p || !WEAPONS[p.baseId]) return;
    var _sMap = (typeof SCOPE_ID_SHORT !== 'undefined') ? SCOPE_ID_SHORT : { '1P87':'c','PSO-1':'l','PS320':'l','1P59':'l' };
    var _sLong = {};
    for(var sk in _sMap){ if(!_sLong[_sMap[sk]]) _sLong[_sMap[sk]] = []; _sLong[_sMap[sk]].push(sk); }
    var _gMap = (typeof GRIP_ID_SHORT !== 'undefined') ? GRIP_ID_SHORT : { 'RK-1':'g' };
    var _gLong = {};
    for(var gk in _gMap){ _gLong[_gMap[gk]] = gk; }
    var rules = WEAPON_MOD_RULES[p.baseId] || {};
    var valid = rules.scopes || [];
    var scopeLong = null;
    if(p.scope){
      if(valid.indexOf(p.scope) >= 0){ scopeLong = p.scope; }
      else {
        var cands = _sLong[p.scope] || [];
        for(var ci = 0; ci < cands.length; ci++){ if(valid.indexOf(cands[ci]) >= 0){ scopeLong = cands[ci]; break; } }
        if(!scopeLong && cands.length > 0) scopeLong = cands[0];
      }
    }
    var gripLong = p.grip ? (_gLong[p.grip] || p.grip) : null;
    getOrCreateNamedItem(p.baseId, p.mag, scopeLong, gripLong);
  }
  var seen = {};
  _weaponRefs().forEach(function(r){
    _regenFromId(r.id);
    var b = _weaponBaseId(r.id); if(b) seen[b] = 1;
  });
  for(var k in state.inventory){
    var p = k.split('@');
    if(p.length !== 2) continue;
    _regenFromId(p[0]);
    var b2 = _weaponBaseId(p[0]);
    if(b2) seen[b2] = 1;
  }
  if(state.stashedWeapons){
    for(var ss in state.stashedWeapons){
      var st = state.stashedWeapons[ss];
      if(st && st.id){ _regenFromId(st.id); var sb = _weaponBaseId(st.id); if(sb) seen[sb] = 1; }
    }
  }
  var n = 0;
  for(var b3 in seen){ _unifyWeaponBase(b3); n++; }
  return n;
};
function _isNamedWeaponComboValid(id){
  var _p2 = parseNamedId(id);
  if(!_p2) return false;
  var baseId = _p2.baseId;
  if(!WEAPONS[baseId]) return false;
  var base = WEAPONS[baseId];
  var mag = _p2.mag;
  var scopeRaw = _p2.scope;
  var gripRaw = _p2.grip;

  /* rev-fix-combo-valid-shortcode: 短码反查长名 */
  var _sMap = (typeof SCOPE_ID_SHORT !== 'undefined') ? SCOPE_ID_SHORT : { '1P87': 'c', 'PSO-1': 'l', 'PS320': 'l', '1P59': 'l' };
  var _gMap = (typeof GRIP_ID_SHORT !== 'undefined') ? GRIP_ID_SHORT : { 'RK-1': 'g' };

  var scopeCandidates = [];
  if(scopeRaw){
    if(_sMap[scopeRaw]){
      scopeCandidates.push(scopeRaw);
    } else {
      for(var _sk in _sMap){ if(_sMap[_sk] === scopeRaw) scopeCandidates.push(_sk); }
    }
  }
  var gripCandidates = [];
  if(gripRaw){
    if(_gMap[gripRaw]){
      gripCandidates.push(gripRaw);
    } else {
      for(var _gk in _gMap){ if(_gMap[_gk] === gripRaw) gripCandidates.push(_gk); }
    }
  }

  if(mag === null && scopeRaw === null && gripRaw === null) return false;

  var rules = WEAPON_MOD_RULES[baseId] || {};
  if(mag !== null && mag !== base.mag){
    if(mag < base.mag) return false;
    var magOpts = (typeof getMagOptionsForWeapon === 'function') ? getMagOptionsForWeapon(baseId) : [];
    if(magOpts.indexOf(mag) < 0) return false;
  }
  if(scopeCandidates.length > 0){
    var _sRules = rules.scopes || [];
    var _sOk = false;
    for(var _si = 0; _si < scopeCandidates.length; _si++){
      if(_sRules.indexOf(scopeCandidates[_si]) >= 0){ _sOk = true; break; }
    }
    if(!_sOk) return false;
  }
  if(gripCandidates.length > 0){
    var _gRules = rules.grips || [];
    var _gOk = false;
    for(var _gi = 0; _gi < gripCandidates.length; _gi++){
      if(_gRules.indexOf(gripCandidates[_gi]) >= 0){ _gOk = true; break; }
    }
    if(!_gOk) return false;
  }
  return true;
}
/* rev-fix-weapon-source: 武器来源位置抽象 —— 改造流程唯一真相源 */
function _removeWeaponFromSource(source, rawId){
  if(!source) return;
  if(source.type === 'player'){
    state.player.equipped[source.slot] = null;
    delete state.player.equippedRarity[source.slot];
  } else if(source.type === 'passenger'){
    var p = state.station && state.station.passengers ? state.station.passengers[source.passengerIdx] : null;
    if(p){
      if(source.slot === 'primary'){ p.primaryWeapon = null; p.primaryWeaponRarity = ''; p.primaryWeaponBoxCount = 0; }
      else if(source.slot === 'secondary'){ p.secondaryWeapon = null; p.secondaryWeaponRarity = ''; }
    }
  } else if(source.type === 'guard'){
    var plot = state.garden && state.garden.plots ? state.garden.plots[source.towerIdx] : null;
    if(plot && plot.towerConfig && plot.towerConfig.eq){
      plot.towerConfig.eq[source.slot] = null;
      if(plot.towerConfig.eqRarity) delete plot.towerConfig.eqRarity[source.slot];
    }
  } else if(source.type === 'inventory'){
    /* rev-fix-remove-inventory: 优先用 source.rawKey（含 '@rarity'），回退 rawId */
    var _key = source.rawKey || rawId;
    if(_key){
      var parts = _key.split('@');
      if(parts.length === 2){
        invRemove(parts[0], parts[1], 1);
      }
    }
  }
}
function _putWeaponToSource(source, namedId){
  if(!source) return false;
  if(source.type === "player"){
    if(state.player.equipped[source.slot]) return false;
    state.player.equipped[source.slot] = namedId;
    state.player.equippedRarity[source.slot] = "具名";
    return true;
  } else if(source.type === "passenger"){
    var p = state.station && state.station.passengers ? state.station.passengers[source.passengerIdx] : null;
    if(!p) return false;
    if(source.slot === "primary"){
      if(p.primaryWeapon) return false;
      p.primaryWeapon = namedId; p.primaryWeaponRarity = "具名"; p.primaryWeaponBoxCount = 0;
    } else if(source.slot === "secondary"){
      if(p.secondaryWeapon) return false;
      p.secondaryWeapon = namedId; p.secondaryWeaponRarity = "具名";
    } else return false;
    return true;
  } else if(source.type === "guard"){
    var plot = state.garden && state.garden.plots ? state.garden.plots[source.towerIdx] : null;
    if(!plot || !plot.towerConfig || !plot.towerConfig.eq) return false;
    if(plot.towerConfig.eq[source.slot]) return false;
    plot.towerConfig.eq[source.slot] = namedId;
    if(!plot.towerConfig.eqRarity) plot.towerConfig.eqRarity = {};
    plot.towerConfig.eqRarity[source.slot] = "具名";
    return true;
  }
  return false;
}
/* rev-fix-calc-attack: 伤害计算唯一入口（探索/Boss/后院共用） */
function _calcAttackDamage(atk){
  var ammoDef = (atk.ammoId && typeof AMMO !== "undefined" && AMMO[atk.ammoId]) ? AMMO[atk.ammoId] : null;
  var aRar = atk.ammoRarity || (ammoDef ? ammoDef.rarity : "一般");
  var wRar = atk.weaponRarity || "一般";
  var baseDmg;
  if(ammoDef){
    baseDmg = Math.round(ammoDef.dmg * (RARITY_MULT[aRar] || 1));
  } else {
    baseDmg = atk.fallbackDmg || 10;
  }
  var penMM = (atk.penMM != null) ? atk.penMM : ((ammoDef && ammoDef.penMM) || 0);
  var crit = false;
  if(!atk.noCrit){
    var cr = (typeof calcCritRate === "function") ? calcCritRate(wRar, aRar) : 0.1;
    var cm = (typeof calcCritMult === "function") ? calcCritMult(wRar, aRar) : 1.5;
    if(Math.random() < cr){ baseDmg = Math.round(baseDmg * cm); crit = true; }
  }
  return { baseDmg: baseDmg, crit: crit, aRar: aRar, wRar: wRar, penMM: penMM };
}
function removeInvalidInventoryItems(){
  var removed = [];
  /* 掃背包 */
  for(var k in state.inventory){
    var id = k.split('@')[0];
    if(isNamedWeaponId(id)){
      if(!_isNamedWeaponComboValid(id)){
        removed.push({id:id, cnt:state.inventory[k]});
        delete state.inventory[k];
        if(ALL_ITEMS[id]) delete ALL_ITEMS[id];
      }
      continue;
    }
    if(!ALL_ITEMS[id]){
      removed.push({id:id, cnt:state.inventory[k]});
      delete state.inventory[k];
    }
  }
  /* 掃已裝備槽位 */
  for(var slot in state.player.equipped){
    var eqId = state.player.equipped[slot];
    if(!eqId) continue;
    if(isNamedWeaponId(eqId) && !_isNamedWeaponComboValid(eqId)){
      removed.push({id:eqId, cnt:1});
      state.player.equipped[slot] = null;
      delete state.player.equippedRarity[slot];
      if(ALL_ITEMS[eqId]) delete ALL_ITEMS[eqId];
      continue;
    }
    if(!isNamedWeaponId(eqId) && !ALL_ITEMS[eqId]){
      removed.push({id:eqId, cnt:1});
      state.player.equipped[slot] = null;
      delete state.player.equippedRarity[slot];
    }
  }
  return removed;
}
function _cleanupAmmoRarity(){
  var toRemove = [], toAdd = {};
  for(var k in state.inventory){
    var p = k.split('@');
    if(p.length !== 2) continue;
    var id = p[0], rar = p[1];
    var d = AMMO[id];
    if(!d) continue;
    if(rar !== d.rarity){
      toRemove.push(k);
      var nk = id + '@' + d.rarity;
      toAdd[nk] = (toAdd[nk] || 0) + state.inventory[k];
    }
  }
  for(var i = 0; i < toRemove.length; i++) delete state.inventory[toRemove[i]];
  for(var k2 in toAdd) state.inventory[k2] = (state.inventory[k2] || 0) + toAdd[k2];
}
function consolidateInventoryDuplicates(){
  var _keep = {};
  for(var k in state.inventory){
    var parts = k.split('@');
    var id = parts[0], rar = parts[1];
    if(!id || isNamedWeaponId(id)) continue;
    var cat = itemCat(id);
    if(cat !== 'weapon' && cat !== 'armor') continue;
    var m = RARITY_MULT[rar] || 1;
    if(!_keep[id] || m > _keep[id].m){ _keep[id] = {m:m, k:k}; }
  }
  var _toSalvage = [];
  for(var k2 in state.inventory){
    var p2 = k2.split('@');
    var id2 = p2[0], rar2 = p2[1];
    if(!id2 || isNamedWeaponId(id2)) continue;
    if(!_keep[id2]) continue;
    if(k2 === _keep[id2].k) continue;
    _toSalvage.push({id:id2, rar:rar2, cnt:state.inventory[k2], k:k2});
  }
  for(var i = 0; i < _toSalvage.length; i++){
    var s = _toSalvage[i];
    delete state.inventory[s.k];
    salvageToMaterials(s.id, s.rar, s.cnt);
  }
  return _toSalvage;
}
function salvageToMaterials(id, rarity, count){
  var cat = itemCat(id);
  var mult = { '破舊':1, '一般':2, '庫存':3, '精品':5, '傳奇':8, '具名':8 }[rarity] || 1;
  var mats = [];
  if(cat === 'armor') mats = [['cloth', mult], ['metal', mult]];
  else if(cat === 'weapon'){
    mats = [['metal', mult], ['screws', mult]];
    var def = itemDef(id);
    if(def && def.cal){
      var mag = def.mag || 10;
      var ammos = Object.keys(AMMO).filter(function(k){ return AMMO[k].cal === def.cal; });
      if(ammos.length){
        var aid = pick(ammos);
        invAddRaw(aid, AMMO[aid].rarity, mag * count);
      }
    }
  }
  else if(cat === 'ammo') mats = [['metal', Math.max(1, Math.floor(mult / 2))]];
  else if(cat === 'consume') mats = [['cloth', mult]];
  else return false;
  for(var i = 0; i < mats.length; i++){
    invAddRaw(mats[i][0], '一般', mats[i][1] * count);
  }
  addProf('salvage', 0.5 * count);
  /* 拆掉舊槍後，仍指向它的守衛塔 / 載員 / 玩家自動換成現存最高版本 */
  if(cat === 'weapon'){
    var _b = _weaponBaseId(id);
    if(_b) _unifyWeaponBase(_b);
  }
  return true;
}
function invAdd(id, rarity, count){
  /* rev-eq-canon: 唯一化統一交给 invAddRaw / _unifyWeaponBase。
     舊版護甲分支會標記 pendingSalvageEquipped，配合引用模型會誤拆新裝備，已移除。 */
  if(count <= 0) return;
  if(typeof SEEDS !== 'undefined' && SEEDS[id]){ gardenStorageAdd(id, rarity, count); return; }
  invAddRaw(id, rarity, count);
}

// ===== 材料 =====
function materialEquivalent(id){
  var eq = 0;
  for(var k in state.inventory){
    var p = k.split('@');
    if(p[0] !== id) continue;
    eq += state.inventory[k] * (RARITY_MULT[p[1]] || 1);
  }
  return Math.round(eq);
}
function consumeMaterial(id, amount){
  var order = ['破舊','一般','庫存','精品','傳奇'];
  var remaining = amount;
  for(var i = 0; i < order.length; i++){
    if(remaining <= 0) break;
    var rar = order[i];
    var k = invKey(id, rar);
    var have = state.inventory[k] || 0;
    if(have <= 0) continue;
    var mult = RARITY_MULT[rar];
    var need = Math.ceil(remaining / mult);
    var use = Math.min(have, need);
    if(use > 0){
      state.inventory[k] -= use;
      if(state.inventory[k] <= 0) delete state.inventory[k];
      remaining -= use * mult;
    }
  }
  return remaining <= 0.01;
}

// ===== 重量 =====
const HELMET_MASK_WEIGHT = { altyn:1.4, kiver:1.2, maska:1.1, zsh12m:1.0 };
function getItemWeight(id, rarity){
  if(!id) return 0;
  var def = itemDef(id);
  var baseId = id;
  if(def && def.named && def.baseId) baseId = def.baseId;
  var w = ITEM_WEIGHT[baseId] || 0;
  if(def && def.slot === 'head' && HELMET_MASK_WEIGHT[baseId]){
    w += HELMET_MASK_WEIGHT[baseId];
  }
  if(def && def.mag && def.cal){
    var aw = AMMO_UNIT_WEIGHT[def.cal] || 0;
    w += def.mag * aw;
  }
  return w;
}
function getTotalWeight(){
  /* rev-weight-per-slot: 每個裝備框算一件 —— 投擲框亦然，堆疊幾顆都不影響負重。
     舊版此迴圈已把 throwable 計過一次，尾段又 (ITEM_WEIGHT[tid]||0.5)*tcount
     再加一次 → 實算 (1+N) 顆，且 fallback 與 getItemWeight 的 ||0 不一致。
     根修：刪除重複實作，重量一律由 getItemWeight 決定。 */
  var w = 0;
  for(var slot in state.player.equipped){
    var id = state.player.equipped[slot];
    if(!id) continue;
    w += getItemWeight(id, state.player.equippedRarity[slot] || '一般');
  }
  return Math.round(w * 100) / 100;
}function getWeightColor(w){
  if(w < WEIGHT_FREE_KG) return '#4caf50';
  var excess = w - WEIGHT_FREE_KG;
  var ratio = Math.min(1, excess / 30);
  var r = Math.round(232 + (224 - 232) * ratio);
  var g = Math.round(163 - (163 - 82) * ratio);
  var b = Math.round(61 - (61 - 82) * ratio);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

// ===== 玩家屬性 =====
function calcMaxHp(){
  var rl = getBuildingLv('rest');
  var base = 1 + 0.1 * Math.pow(1.02, rl);
  return Math.round(100 * Math.pow(base, state.player.level - 1));
}
function equipArmorValue(id, rarity){
  var def = ARMOR[id];
  if(!def) return 0;
  if(def.slot === 'backpack') return 0;
  var base = 0;
  if(def.slot === 'head'){
    base = 10 * getHelmetTotalLevel(id);
  } else if(def.slot === 'top'){
    base = 10 * (def.level || 1) * 1.5;
  } else {
    base = 10 * (def.level || 1);
  }
  return Math.round(base * (RARITY_MULT[rarity] || 1));
}
function refreshPlayerStats(){
  var prevMaxArmor = state.player.maxArmor || 0;
  state.player.maxHp = calcMaxHp();
  var armor = 0;
  var slots = ['head','face','top','pants','shoes'];
  for(var i = 0; i < slots.length; i++){
    var slot = slots[i];
    var id = state.player.equipped[slot];
    if(id){
      var rar = state.player.equippedRarity[slot] || '一般';
      armor += equipArmorValue(id, rar);
    }
  }
  var forgeLv = getBuildingLv('forge');
  if(forgeLv > 0) armor = Math.round(armor * (1 + forgeLv * 0.03));
  state.player.maxArmor = armor;
  state.player.armorLevel = getPlayerArmorLevel();
  var prevLoss = Math.max(0, prevMaxArmor - (state.player.armor || 0));
  if(armor !== prevMaxArmor){
    state.player.armor = Math.max(0, armor - prevLoss);
  }
  if(state.player.hp > state.player.maxHp) state.player.hp = state.player.maxHp;
  if(state.player.armor > state.player.maxArmor) state.player.armor = state.player.maxArmor;
  if(state.player.armor < 0) state.player.armor = 0;
  if(typeof updatePlayerStatPanel === 'function') updatePlayerStatPanel();
}
function addExp(n){
  state.player.exp += n;
  var need = Math.round(50 * Math.pow(1.15, state.player.level - 1));
  while(state.player.exp >= need){
    state.player.exp -= need;
    state.player.level++;
    refreshPlayerStats();
    state.player.hp = state.player.maxHp;
    pushLog('<span class="pl">玩家</span> 升級至 <b>Lv.' + state.player.level + '</b>，最大生命 ' + state.player.maxHp + '。', [], 'explore');
    need = Math.round(50 * Math.pow(1.15, state.player.level - 1));
  }
}
function addProf(cat, n){
  var tl = getBuildingLv('toilet');
  var m = 1 + tl * 0.02;
  state.proficiency[cat] = Math.min(MAX_PROF_RAW, (state.proficiency[cat] || 0) + n * m);
}
function getHitRate(weaponType){
  var base = 10, p = 0;
  var w = state.player.equipped.primary;
  var s = state.player.equipped.secondary;
  var m = state.player.equipped.melee;
  var t = state.player.equipped.throwable;
  var _wd = itemDef(w), _sd = itemDef(s), _md = itemDef(m), _td = itemDef(t);
  if(_wd && _wd.type === weaponType) p += Math.floor(state.proficiency.primary || 0);
  if(_sd && _sd.type === weaponType) p += Math.floor(state.proficiency.secondary || 0);
  if(_md && _md.type === weaponType) p += Math.floor(state.proficiency.melee || 0);
  if(_td && _td.type === weaponType) p += Math.floor(state.proficiency.throwable || 0);
  p += Math.floor(state.proficiency[weaponType] || 0);
  /* rev-hr-pure: hr = 射手熟練指數，不再平加瞄具/握把、不再乘模式係數。
   模式與握把改走後坐累積（09），瞄具改走 aimMult/rangeErrMult。 */
return clamp(Math.round(base + p), 5, 75);
}
function calcCritRate(wr, ar){
  /* rev-fix-crit-separate: 暴率只讀武器稀有度（精度）；ar 參數保留以兼容調用點 */
  const wm = RARITY_MULT[wr] || 1;
  return clamp(0.10 + 0.15 * (wm - 1), 0.05, 0.60);
}
function calcCritMult(wr, ar){
  /* rev-fix-crit-separate: 暴傷只讀彈藥稀有度（殺傷力）；wr 參數保留以兼容調用點 */
  const am = RARITY_MULT[ar] || 1;
  return 1.5 + 1.5 * (am - 1);
}

// ===== 装备 / 建築 =====
function equippedWeapon(slot){
  var id = state.player.equipped[slot];
  if(!id) return null;
  var rar = state.player.equippedRarity[slot] || '一般';
  var def = itemDef(id);
  if(!def) return null;
  return {id:id, rarity:rar, def:def, slot:slot};
}
function getBuildingLv(id){
  for(var i = 0; i < state.base.slots.length; i++){
    var s = state.base.slots[i];
    if(s && s.id === id){
      var raw = s.lv || 1;
      var mx = (BUILDINGS[id] && BUILDINGS[id].maxLv) || 999;
      /* rev-fix-building-lv-cap: 全局上限 50，即使 maxLv 配置錯也不超過 */
      var cap = (typeof BUILDING_LV_MAX !== 'undefined') ? BUILDING_LV_MAX : 50;
      return Math.min(raw, mx, cap);
    }
  }
  return 0;
}
function buildingBonusText(bid, lv){
  switch(bid){
    case 'workbench':{
      var c = Math.min(50, Math.max(1, lv));
      var s = Math.round(86400 * Math.pow(300 / 86400, (c - 1) / 49));
      var m = Math.round(s / 60);
      var t = m < 60 ? (m + ' 分鐘') : (Math.round(m / 60) + ' 小時');
      return '改造所需：' + t + '/件';
    }
    case 'storage': return '掉落數量 +' + (lv * 2) + '%';
    case 'toilet': return '熟練度獲取 +' + (lv * 2) + '%';
    case 'rest': return '生命成長率 ' + (0.1 * Math.pow(1.02, lv) * 100).toFixed(2) + '%';
    case 'generator': return '製造/冷卻加速 +' + (lv * 4) + '%';
    case 'medbay': return '消耗品恢復 +' + (lv * 3) + '%';
    case 'forge': return '護甲值 +' + (lv * 3) + '%';
    case 'radio': return '補給量 ×' + (1 + lv * 0.3).toFixed(1);
    case 'armory':{
      var r = '一般';
      if(lv <= 10) r = '破舊';
      else if(lv <= 20) r = '一般';
      else if(lv <= 35) r = '庫存';
      else r = '精品';
      return '產出主副彈藥（當前稀有度：' + r + '）';
    }
    case 'station': return '車組 / 載員 / 彈鏈';
    case 'garage': return '電台次數上限 ' + lv;
    default: return '';
  }
}

// ===== 彈藥 =====
function getAmmoByCal(cal){
  var l = [];
  for(var k in state.inventory){
    var p = k.split('@');
    if(p.length !== 2) continue;
    var id = p[0], r = p[1];
    var d = AMMO[id];
    if(!d || d.cal !== cal) continue;
    var cnt = state.inventory[k];
    if(!cnt || cnt <= 0) continue;
    l.push({id:id, rarity:r, count:cnt, def:d});
  }
  return l;
}
function _ammoOrderKey(slot){
  var id = state.player.equipped[slot];
  if(!id) return slot;
  return slot + ':' + id;
}
function getAmmoOrder(slot){
  var o = state.preferences.ammoOrder || {};
  var key = _ammoOrderKey(slot);
  if(Array.isArray(o[key])) return o[key];
  if(Array.isArray(o[slot])) return o[slot];
  return [];
}
function setAmmoOrder(slot, order){
  var o = state.preferences.ammoOrder = state.preferences.ammoOrder || {};
  var key = _ammoOrderKey(slot);
  o[key] = order.slice();
  delete o[slot];
  save();
}
function getThrowableOrder(){
  var o = state.preferences.ammoOrder || {};
  var id = state.player.equipped.throwable;
  var key = id ? ('throwable:' + id) : 'throwable';
  if(Array.isArray(o[key])) return o[key];
  if(Array.isArray(o['throwable'])) return o['throwable'];
  return [];
}
function setThrowableOrder(order){
  var o = state.preferences.ammoOrder = state.preferences.ammoOrder || {};
  var id = state.player.equipped.throwable;
  var key = id ? ('throwable:' + id) : 'throwable';
  o[key] = order.slice();
  delete o['throwable'];
  save();
}
function pickAmmoByPreferenceOrOrder(cal, context){
  var allOrders = state.preferences.ammoOrder || {};
  var _ctx = (context === 'combat')
    ? (state.preferences.ammoCombat || {exclude:[]})
    : (state.preferences.ammoExplore || {exclude:[]});
  var _ex = _ctx.exclude || [];
  var slots = ['primary','secondary'];
  for(var i = 0; i < slots.length; i++){
    var s = slots[i];
    var wid = state.player.equipped[s];
    if(!wid) continue;
    var key = s + ':' + wid;
    var order = Array.isArray(allOrders[key]) ? allOrders[key] : (Array.isArray(allOrders[s]) ? allOrders[s] : []);
    for(var j = 0; j < order.length; j++){
      var aid = order[j];
      var d = AMMO[aid];
      if(!d || d.cal !== cal) continue;
      if(_ex.indexOf(d.rarity) !== -1) continue;
      var cnt = invCount(aid, d.rarity);
      if(cnt > 0) return {id:aid, rarity:d.rarity, count:cnt, def:d};
    }
  }
  return pickAmmoByPreference(cal, context);
}
function pickThrowableByPreferenceOrOrder(context){
  var order = getThrowableOrder();
  var _ctx = (context === 'combat')
    ? (state.preferences.throwableCombat || {exclude:[]})
    : (state.preferences.throwableExplore || {exclude:['精品','傳奇']});
  var _ex = _ctx.exclude || [];
  if(order.length){
    for(var i = 0; i < order.length; i++){
      var tid = order[i];
      var d = WEAPONS[tid];
      if(!d || d.slot !== 'throwable') continue;
      for(var j = 0; j < RARITY_ORDER.length; j++){
        var rar = RARITY_ORDER[j];
        if(_ex.indexOf(rar) !== -1) continue;
        var cnt = invCount(tid, rar);
        if(cnt > 0) return {id:tid, rarity:rar, count:cnt, def:d};
      }
    }
  }
  return pickThrowableByPreference(context);
}
function pickAmmoByPreference(cal, context){
  var l = getAmmoByCal(cal);
  if(!l.length) return null;
  var ctx = (context === 'combat')
    ? (state.preferences.ammoCombat || {priority:'傳奇',fallback:'desc',exclude:[]})
    : (state.preferences.ammoExplore || {priority:'一般',fallback:'desc',exclude:[]});
  var ex = ctx.exclude || [];
  var filtered = l.filter(function(a){ return ex.indexOf(a.rarity) === -1; });
  if(!filtered.length) return null;
  var pri = ctx.priority || '一般';
  if(ex.indexOf(pri) === -1){
    var primary = filtered.filter(function(a){ return a.rarity === pri; });
    if(primary.length) return pick(primary);
  }
  var fb = ctx.fallback || 'desc';
  var order = (fb === 'asc')
    ? ['破舊','一般','庫存','精品','傳奇']
    : ['傳奇','精品','庫存','一般','破舊'];
  for(var i = 0; i < order.length; i++){
    var rar = order[i];
    var s = filtered.filter(function(a){ return a.rarity === rar; });
    if(s.length) return pick(s);
  }
  return pick(filtered);
}
function pickThrowableByPreference(context){
  var ctx = (context === 'combat')
    ? (state.preferences.throwableCombat || {priority:'傳奇',fallback:'desc',exclude:[]})
    : (state.preferences.throwableExplore || {priority:'破舊',fallback:'asc',exclude:['精品','傳奇']});
  var ex = ctx.exclude || [];
  var items = [];
  for(var k in state.inventory){
    var p = k.split('@');
    var id = p[0], rar = p[1];
    var d = WEAPONS[id];
    if(!d || d.slot !== 'throwable') continue;
    var cnt = state.inventory[k];
    if(!cnt || cnt <= 0) continue;
    if(ex.indexOf(rar) !== -1) continue;
    items.push({id:id, rarity:rar, count:cnt, def:d});
  }
  if(!items.length) return null;
  var pri = ctx.priority || '一般';
  var primary = items.filter(function(a){ return a.rarity === pri; });
  if(primary.length) return pick(primary);
  var fb = ctx.fallback || 'desc';
  var order = (fb === 'asc')
    ? ['破舊','一般','庫存','精品','傳奇']
    : ['傳奇','精品','庫存','一般','破舊'];
  for(var i = 0; i < order.length; i++){
    var rar = order[i];
    var s = items.filter(function(a){ return a.rarity === rar; });
    if(s.length) return pick(s);
  }
  return pick(items);
}
function findNextConsumable(){
  var ctx = state.preferences.consume || {priority:'一般',fallback:'desc',exclude:[]};
  var ex = ctx.exclude || [];
  var items = [];
  for(var k in state.inventory){
    var p = k.split('@');
    var id = p[0], r = p[1];
    if(!CONSUMABLES[id]) continue;
    if(ex.indexOf(r) !== -1) continue;
    items.push({id:id, rarity:r, count:state.inventory[k]});
  }
  if(!items.length) return null;
  var pri = ctx.priority;
  if(ex.indexOf(pri) === -1){
    var p2 = items.filter(function(a){ return a.rarity === pri; });
    if(p2.length) return p2[0];
  }
  var fb = ctx.fallback || 'desc';
  var order = (fb === 'asc')
    ? ['破舊','一般','庫存','精品','傳奇']
    : ['傳奇','精品','庫存','一般','破舊'];
  for(var i = 0; i < order.length; i++){
    var r = order[i];
    var s = items.filter(function(a){ return a.rarity === r; });
    if(s.length) return s[0];
  }
  return items[0];
}

// ===== 投擲物 =====
/* rev-throw-slot-refresh: 投擲欄唯一刷新入口。
   equipThrowable / unequipThrowable / ensureThrowableFromBackpack 三處早就呼叫它，
   但全專案從未定義 → typeof 守衛讓三個入口全是死呼叫，換彈種後圖示不更新。
   這裡定義一次，三處同時生效；重入守衛防止 renderEquipZone 內的自動遞補回呼造成遞迴。 */
function _refreshThrowableSlot(){
  if(_refreshThrowableSlot._busy) return;
  _refreshThrowableSlot._busy = true;
  try{
    var _z2 = (typeof document !== 'undefined') ? document.getElementById('zone2') : null;
    if(_z2 && typeof window.renderEquipZone === 'function') window.renderEquipZone(_z2);
    if(typeof battle !== 'undefined' && battle && typeof refreshBattleControlsLive === 'function'){
      refreshBattleControlsLive();
    }
  }catch(e){}
  finally{ _refreshThrowableSlot._busy = false; }
}
function equipThrowable(id, rarity){
  /* rev-grenade-one: 欄位只持有 1 顆，倉庫保有剩餘 —— 玩家與載員因此可選同款。
     舊版 delete inventory[k] 把整疊搬進口袋，invCount 歸零 → 載員被判缺料；
     換裝時直接覆蓋 throwableStock，舊那疊（可能 400+）憑空消失。 */
  var _r = rarity || '一般';
  var _oid = state.player.equipped.throwable;
  var _orar = state.player.equippedRarity.throwable || '一般';
  var _oheld = (state.player.throwableStock || 0) > 0;
  if(_oid === id && _orar === _r && _oheld){
    if(typeof _refreshThrowableSlot === 'function') _refreshThrowableSlot();
    return true;
  }
  if(_oid && _oheld) invAddRaw(_oid, _orar, 1);
  if(!invRemove(id, _r, 1)){
    if(_oid && _oheld) invRemove(_oid, _orar, 1);
    if(typeof notify === 'function') notify('庫存不足，無法取用', 'warn');
    return false;
  }
  state.player.equipped.throwable = id;
  state.player.equippedRarity.throwable = _r;
  state.player.throwableStock = 1;
  if(typeof _refreshThrowableSlot === 'function') _refreshThrowableSlot();
  return true;
}function unequipThrowable(){
  /* rev-grenade-one: 归還手上那 1 顆（不是整疊）。 */
  var id = state.player.equipped.throwable;
  if(!id) return;
  var rarity = state.player.equippedRarity.throwable || '一般';
  if((state.player.throwableStock || 0) > 0) invAddRaw(id, rarity, 1);
  state.player.throwableStock = 0;
  state.player.equipped.throwable = null;
  delete state.player.equippedRarity.throwable;
  if(typeof _refreshThrowableSlot === 'function') _refreshThrowableSlot();
}
function getThrowableCount(){ return parseInt(state.player.throwableStock || 0, 10); }
function ensureThrowableFromBackpack(context){
  /* rev-grenade-one: 用完補 1 —— 優先同款，同款沒了才按偏好換下一種。
     舊版把整疊搬走（delete inventory[k]），载員因此選不到同款。 */
  if((state.player.throwableStock || 0) > 0) return true;
  var _ctx = context || 'combat';
  var _cur = state.player.equipped.throwable;
  var _cr = state.player.equippedRarity.throwable || '一般';
  var t = null;
  if(_cur && invCount(_cur, _cr) > 0) t = { id:_cur, rarity:_cr };
  if(!t){
    t = (_ctx === 'combat')
      ? pickThrowableByPreferenceOrOrder(_ctx)
      : pickThrowableByPreference(_ctx);
  }
  if(!t) return false;
  if(!invRemove(t.id, t.rarity, 1)) return false;
  state.player.equipped.throwable = t.id;
  state.player.equippedRarity.throwable = t.rarity;
  state.player.throwableStock = 1;
  if(typeof _refreshThrowableSlot === 'function') _refreshThrowableSlot();
  return true;
}

// ===== 花園倉庫 =====
function _gardenStorageInit(){
  if(!state.garden || typeof state.garden !== 'object') state.garden = {plots:new Array(20).fill(null), storage:{}};
  if(!Array.isArray(state.garden.plots)) state.garden.plots = new Array(20).fill(null);
  if(!state.garden.storage || typeof state.garden.storage !== 'object') state.garden.storage = {};
  return state.garden.storage;
}
function _cleanGardenStorageRarity(){
  if(typeof state === 'undefined' || !state.garden || !state.garden.storage) return;
  var validRar = ['破舊','一般','庫存','精品','傳奇'];
  var toDel = [];
  var stor = state.garden.storage;
  for(var k in stor){
    var idx = k.lastIndexOf('@');
    if(idx < 0){ toDel.push(k); continue; }
    var id = k.slice(0, idx);
    var rar = k.slice(idx + 1);
    var validId = (typeof _gardenStorageKind === 'function')
      ? !!_gardenStorageKind(id)
      : ((typeof SEEDS !== 'undefined' && SEEDS[id]) || (typeof CROPS !== 'undefined' && CROPS[id]));
    if(!validId){ toDel.push(k); continue; }
    if(validRar.indexOf(rar) === -1){ toDel.push(k); continue; }
  }
  for(var i = 0; i < toDel.length; i++) delete stor[toDel[i]];
}
function gardenStorageAdd(id, rarity, count){
  if(count <= 0) return;
  var _validRar = ['破舊','一般','庫存','精品','傳奇'];
  if(_validRar.indexOf(rarity) === -1){ console.warn('[gardenStorageAdd] 非法稀有度', id, rarity); return; }
  var s = _gardenStorageInit();
  var k = id + '@' + rarity;
  s[k] = (s[k] || 0) + count;
  if(!state.garden.storageBatches || typeof state.garden.storageBatches !== 'object') state.garden.storageBatches = {};
  if(!Array.isArray(state.garden.storageBatches[k])) state.garden.storageBatches[k] = [];
  state.garden.storageBatches[k].push({count:count, addedAt:Date.now()});
}
function gardenStorageRemove(id, rarity, count){
  var s = _gardenStorageInit();
  var k = id + '@' + rarity;
  if(!s[k] || s[k] < count) return false;
  s[k] -= count;
  if(s[k] <= 0) delete s[k];
  if(state.garden && state.garden.storageBatches && Array.isArray(state.garden.storageBatches[k])){
    var batches = state.garden.storageBatches[k];
    var remain = count;
    while(remain > 0 && batches.length){
      var b = batches[0];
      if(b.count <= remain){ remain -= b.count; batches.shift(); }
      else { b.count -= remain; remain = 0; }
    }
    if(!batches.length) delete state.garden.storageBatches[k];
  }
  return true;
}
function gardenStorageCount(id, rarity){
  var s = _gardenStorageInit();
  return s[id + '@' + rarity] || 0;
}

// ===== 日誌 =====
function _safeMsgText(msg){
  try {
    if(msg == null) return '';
    if(typeof msg === 'string') return msg;
    if(typeof msg === 'number' || typeof msg === 'boolean') return String(msg);
    if(typeof msg === 'object'){
      if(typeof msg.nodeType === 'number') return msg.textContent != null ? String(msg.textContent) : '';
      if(typeof msg.message === 'string') return msg.message;
      return '';
    }
    return String(msg);
  } catch(e){ return ''; }
}
function pushLog(html, items, type){
  html = _safeMsgText(html);
  state.logs.push({t: Date.now(), html: html, items: items || [], type: type || 'explore'});
  if(state.logs.length > 500) state.logs.splice(0, state.logs.length - 500);
  if(typeof currentTab !== 'undefined' && currentTab === 'explore' && typeof renderZone3Log === 'function') renderZone3Log();
}

// ===== notify（禁用） =====
const toastSlotSet = new Set();
function notify(msg, type){ /* disabled */ }

// ===== 建築 tick / 製造 / 離線建築結算（rev-fix-position: 从 25-boot.js 移入） =====
window._diagnosePS320 = function(){
  var scopeMap = { '1P87':'1P87', 'PSO-1':'PSO-1', 'PS320':'PS320', '1P59':'1P59' };
  var _sMap = (typeof SCOPE_ID_SHORT !== 'undefined') ? SCOPE_ID_SHORT : {};
  var scopeLong = {};
  for(var sk in _sMap){ scopeLong[_sMap[sk]] = sk; }
  var result = {};
  for(var wid in WEAPON_MOD_RULES){
    var scopes = WEAPON_MOD_RULES[wid].scopes || [];
    if(scopes.indexOf('PS320') >= 0) result[wid] = scopes;
  }
  console.log('=== 含 PS320 瞄具的武器 ===');
  for(var k in result) console.log('  ' + k + ': ' + JSON.stringify(result[k]));
  return result;
};
window._diagnoseNamedIds = function(){
  var all = [];
  Object.keys(state.inventory).forEach(function(k){
    var id = k.split('@')[0];
    if(isNamedWeaponId(id)) all.push({ where:'inv', id:id, count:state.inventory[k] });
  });
  Object.keys(state.player.equipped).forEach(function(s){
    var id = state.player.equipped[s];
    if(id && isNamedWeaponId(id)) all.push({ where:'eq', slot:s, id:id });
  });
  var _sMap = (typeof SCOPE_ID_SHORT !== 'undefined') ? SCOPE_ID_SHORT : { '1P87':'c','PSO-1':'l','PS320':'l','1P59':'l' };
  var _gMap = (typeof GRIP_ID_SHORT !== 'undefined') ? GRIP_ID_SHORT : { 'RK-1':'g' };
  var _validScopes = ['x']; var _validGrips = ['x'];
  for(var _sk in _sMap){ if(_validScopes.indexOf(_sMap[_sk]) < 0) _validScopes.push(_sMap[_sk]); }
  for(var _gk in _gMap){ if(_validGrips.indexOf(_gMap[_gk]) < 0) _validGrips.push(_gMap[_gk]); }
  var _good = 0, _bad = 0;
  all.forEach(function(x){
    var p = x.id.split('_');
    var valid = p.length === 5 && WEAPONS[p[1]] && (p[2] === 'x' || /^\d+$/.test(p[2])) && _validScopes.indexOf(p[3]) >= 0 && _validGrips.indexOf(p[4]) >= 0;
    if(valid) _good++; else _bad++;
    console.log((valid ? '✓' : '✗') + ' ' + x.where + ' ' + x.id + (x.count ? ' ×' + x.count : ''));
  });
  console.log('---');
  console.log('总计：好 ' + _good + ' / 坏 ' + _bad);
  return { good:_good, bad:_bad, all:all };
};
window.buildingTick = function(){
  var now = Date.now();
  /* rev-fix-auto-recover: 載員重傷 / 載具維修到期後自動恢復滿血。
   * 之前只清 injuredUntil / repairUntil 時間戳，不清 hp / parts，導致永久 0 HP。 */
  if(typeof state !== 'undefined' && state.servants){
    for(var _si = 0; _si < state.servants.length; _si++){
      var _srv = state.servants[_si];
      if(_srv.injuredUntil && _srv.injuredUntil <= now && (_srv.hp <= 0 || _srv._injuredDown)){
        _srv.hp = (typeof servantMaxHp === 'function') ? servantMaxHp(_srv) : 100;
        _srv._injuredDown = false;
        _srv.injuredUntil = 0;
      }
    }
  }
  if(typeof state !== 'undefined' && state.vehicleDamage){
    for(var _vid in state.vehicleDamage){
      var _d = state.vehicleDamage[_vid];
      if(_d.repairUntil && _d.repairUntil <= now && (_d.destroyed || _d.disabled || (_d.parts && _d.parts.engine <= 0))){
        _d.repairUntil = 0;
        _d.destroyed = false;
        _d.disabled = false;
        _d.parts = { engine: 800, tracks: 1000, turret: 400 };
        if(_d.weapons){ for(var _wid in _d.weapons) _d.weapons[_wid].hp = _d.weapons[_wid].max; }
        _d.members = { driver: 1, gunner: 1, commander: 1, player: 1 };
        _d.ammoRackDamage = 0;
      }
    }
  }
  var genLv = getBuildingLv("generator");
  var genMult = 1 + genLv * 0.2;
  var radioLv = getBuildingLv("radio");
  if(radioLv > 0){
    var rLast = state.radioLastTick || 0;
    var rInt = 5 * 60 * 1000 / genMult;
    if(now - rLast >= rInt){
      var times = Math.floor((now - rLast) / rInt);
      var mats = ["wood","metal","screws","cloth","gears","electronics"];
      for(var i=0; i<times; i++){
        var m = pick(mats);
        var cnt = rndInt(3, 8) * radioLv;
        invAdd(m, "一般", cnt);
      }
      state.radioLastTick = rLast + times * rInt;
    }
  }
  var armoryLv = getBuildingLv("armory");
  if(armoryLv > 0){
    var aLast = state.armoryLastTick || 0;
    var aInt = 3 * 60 * 1000 / genMult;
    if(now - aLast >= aInt){
      var times = Math.floor((now - aLast) / aInt);
      var tRar = "一般";
      if(armoryLv <= 10) tRar = "破舊"; else if(armoryLv <= 20) tRar = "一般"; else if(armoryLv <= 35) tRar = "庫存"; else tRar = "精品";
      var _ti = RARITY_ORDER.indexOf(tRar);
      var pw = equippedWeapon("primary");
      var sw = equippedWeapon("secondary");
      var cals = [];
      if(pw && pw.def.cal) cals.push(pw.def.cal);
      if(sw && sw.def.cal && (!pw || sw.def.cal !== pw.def.cal)) cals.push(sw.def.cal);
      if(!cals.length) cals.push("9x19");
      for(var t=0; t<times; t++){
        for(var ci=0; ci<cals.length; ci++){
          var cal = cals[ci];
          var ammos = Object.keys(AMMO).filter(function(k){ return AMMO[k].cal === cal; });
          if(!ammos.length) continue;
          var cands = [];
          var minD = 999;
          for(var ai=0; ai<ammos.length; ai++){
            var aIdx = RARITY_ORDER.indexOf(AMMO[ammos[ai]].rarity);
            if(aIdx < 0) continue;
            var dd = Math.abs(aIdx - _ti);
            if(dd < minD){ minD = dd; cands.length = 0; cands.push(ammos[ai]); }
            else if(dd === minD){ cands.push(ammos[ai]); }
          }
          if(cands.length){
            var chosen = cands[0];
            var acnt = rndInt(5, 10) * Math.max(1, Math.ceil(armoryLv / 5));
            invAdd(chosen, AMMO[chosen].rarity, acnt);
          }
        }
      }
      state.armoryLastTick = aLast + times * aInt;
    }
  }
  /* rev-fix-craft-independent: 优先跑 processCrafting，任何异常不影响 */
  if(typeof processCrafting === "function"){ try { processCrafting(); } catch(e){ console.warn('[processCrafting]', e); } }
  if(typeof _gardenMealTick === "function"){ try{ _gardenMealTick(now); }catch(e){} }
  if(typeof _gardenFarmBackgroundTick === "function"){ try{ _gardenFarmBackgroundTick(now); }catch(e){} }
  if(typeof _gardenStorageRotCheck === "function"){ try{ _gardenStorageRotCheck(); }catch(e){} }
};

function processCrafting(){
  if(!state.crafting || !state.crafting.length) return;
  const now = Date.now();
  const genLv = (typeof getBuildingLv === 'function') ? getBuildingLv('generator') : 0;
  const sm = 1 + genLv * 0.2;
  const wbLv = Math.min(50, Math.max(1, (typeof getBuildingLv === 'function' ? getBuildingLv('workbench') : 1) || 1));
  const wbBaseSec = 86400 * Math.pow(300 / 86400, (wbLv - 1) / 49);
  for(let i = state.crafting.length - 1; i >= 0; i--){
    const c = state.crafting[i];
    if(c.type === 'mod'){
      const _totalSec = (typeof c.extra === 'number') ? (wbBaseSec * (1 + c.extra)) : c.time;
      const t = _totalSec * 1000 / sm;
      if(now - c.startTime >= t){
        const info = c.modInfo;
        const namedId = getOrCreateNamedItem(info.baseId, info.mag, info.scope, info.grip || null);
        /* 註冊為該型號的最新版本；守衛塔 / 載員 / 玩家若仍持有改造前版本，統一換成它 */
        _weaponCanonAt[info.baseId] = { id: namedId, at: Date.now() };
        if(info.source && info.source.type !== 'inventory' && _putWeaponToSource(info.source, namedId)){
          /* 放回原位 */
        } else {
          invAddRaw(namedId, '具名', 1);
          if(info.source && info.source.type !== 'inventory'){
            pushLog('<span class="pl">系統</span> 改造完成：<b class="r-具名">' + itemDef(namedId).name + '</b> 已放入背包（原位置已被佔用）。', [], 'explore');
          }
        }
        _unifyWeaponBase(info.baseId);
        pushLog('<span class="pl">玩家</span> 完成改造：<b class="r-具名">' + itemDef(namedId).name + '</b>。', [], 'explore');
        state.crafting.splice(i, 1);
        if(typeof addProf === 'function') addProf('craft', 1);
        if(typeof refreshPlayerStats === 'function') refreshPlayerStats();
        if(typeof save === 'function') save();
      }
    }
  }
}

function _offlineBuildingSettle(now, baseTime){
  const genLv = getBuildingLv('generator');
  const genMult = 1 + genLv * 0.2;
  let radioCount = 0;
  let armoryCount = 0;

  const radioLv = getBuildingLv('radio');
  if(radioLv > 0){
    const interval = 5 * 60 * 1000 / genMult;
    const last = Math.max(state.radioLastTick || 0, baseTime);
    if(now - last >= interval){
      const times = Math.floor((now - last) / interval);
      const mats = ['wood','metal','screws','cloth','gears','electronics'];
      for(let i = 0; i < times; i++){
        const m = pick(mats);
        const cnt = rndInt(3, 8) * radioLv;
        invAdd(m, '一般', cnt);
      }
      radioCount = times;
      state.radioLastTick = last + times * interval;
    }
  }

  const armoryLv = getBuildingLv('armory');
  if(armoryLv > 0){
    const interval = 3 * 60 * 1000 / genMult;
    const last = Math.max(state.armoryLastTick || 0, baseTime);
    if(now - last >= interval){
      const times = Math.floor((now - last) / interval);
      let targetRarity = '一般';
      if(armoryLv<=10)targetRarity='破舊'; else if(armoryLv<=20)targetRarity='一般'; else if(armoryLv<=35)targetRarity='庫存'; else targetRarity='精品';
      const _targetIdx = RARITY_ORDER.indexOf(targetRarity);
      const pw = equippedWeapon('primary'), sw = equippedWeapon('secondary');
      const cals = [];
      if(pw && pw.def.cal) cals.push(pw.def.cal);
      if(sw && sw.def.cal && (!pw || sw.def.cal !== pw.def.cal)) cals.push(sw.def.cal);
      if(!cals.length) cals.push('9x19');
      for(let i = 0; i < times; i++){
        for(const cal of cals){
          const ammos = Object.keys(AMMO).filter(k => AMMO[k].cal === cal);
          if(!ammos.length) continue;
          const _cands = [];
          let _minDiff = 999;
          for(const a of ammos){
            const aIdx = RARITY_ORDER.indexOf(AMMO[a].rarity);
            if(aIdx < 0) continue;
            const d = Math.abs(aIdx - _targetIdx);
            if(d < _minDiff){ _minDiff = d; _cands.length = 0; _cands.push(a); }
            else if(d === _minDiff){ _cands.push(a); }
          }
          if(_cands.length){
            const chosen = _cands[0];
            const cnt = rndInt(5, 10) * Math.max(1, Math.ceil(armoryLv / 5));
            invAdd(chosen, AMMO[chosen].rarity, cnt);
          }
        }
      }
      armoryCount = times;
      state.armoryLastTick = last + times * interval;
    }
  }
  processCrafting();
  return { radioCount, armoryCount };
}

/* rev-fix-med-position: _stConsumeLowestMed 移至通用库存层 */
function _stConsumeLowestMed(){
  const _rl = ['破舊','一般','庫存','精品','傳奇','具名'];
  for(let ri = 0; ri < _rl.length; ri++){
    for(const k in state.inventory){
      const p = k.split('@');
      if(p[1] !== _rl[ri]) continue;
      if(state.inventory[k] <= 0) continue;
      const c = CONSUMABLES[p[0]];
      if(!c || !c.heal) continue;
      invRemove(p[0], p[1], 1);
      return { id: p[0], rarity: p[1] };
    }
  }
  return null;
}

/* rev-fix-heal-by-value: 用載員自己的 maxHp 算 healPct 部分
 * 玩家自身治療仍用 calcConsumableHeal（玩家 maxHp），此函數專治載員 */
function _calcConsumableHealForServant(item, medbayLv, srvMaxHp){
  if(!item || !item.id) return 0;
  const c = CONSUMABLES[item.id];
  if(!c) return 0;
  const rarityMult = RARITY_MULT[item.rarity] || 1;
  const base = (c.heal || 0) + (c.healPct || 0) * (srvMaxHp || 100);
  const medbayMult = 1 + (medbayLv || 0) * 0.03;
  return Math.round(base * rarityMult * medbayMult);
}

/* rev-fix-heal-by-value: 庫存消耗品的估算總治療值（用於 UI 判斷「能否治癒」）
 * avgMaxHp 由調用方傳入（傷員平均 maxHp），估算更準 */
function _stTotalMedValue(avgMaxHp){
  const _medbayLv = (typeof getBuildingLv === 'function') ? getBuildingLv('medbay') : 0;
  const _mh = (typeof avgMaxHp === 'number' && avgMaxHp > 0) ? avgMaxHp : 100;
  let total = 0;
  for(const k in state.inventory){
    const p = k.split('@');
    if(!CONSUMABLES[p[0]] || !CONSUMABLES[p[0]].heal) continue;
    if(state.inventory[k] <= 0) continue;
    total += _calcConsumableHealForServant({ id: p[0], rarity: p[1] }, _medbayLv, _mh) * state.inventory[k];
  }
  return total;
}

/* rev-fix-heal-by-value: 按等值醫療值消耗消耗品，從最低稀有度 + 同稀有度字母序開始
 * 返回 { healed: 實際恢復 HP, used: [{id, rarity}, ...] } */
function _stHealServantByValue(srv, targetHp){
  if(!srv) return { healed: 0, used: [] };
  const _medbayLv = (typeof getBuildingLv === 'function') ? getBuildingLv('medbay') : 0;
  const _maxHp = (typeof servantMaxHp === 'function') ? servantMaxHp(srv) : 100;
  const _curHp = (typeof srv.hp === 'number') ? srv.hp : _maxHp;
  const _targetHp = (typeof targetHp === 'number') ? Math.min(targetHp, _maxHp) : _maxHp;
  let _needHp = _targetHp - _curHp;
  if(_needHp <= 0){ if(_curHp > 0){ srv.injuredUntil = 0; srv._injuredDown = false; } return { healed: 0, used: [] }; }
  const order = ['破舊','一般','庫存','精品','傳奇','具名'];
  const used = [];
  let healed = 0;
  while(_needHp > 0.01){
    let picked = null;
    for(const r of order){
      const cands = [];
      for(const k in state.inventory){
        const p = k.split('@');
        if(p[1] !== r) continue;
        if(state.inventory[k] <= 0) continue;
        const c = CONSUMABLES[p[0]];
        if(!c || !c.heal) continue;
        cands.push({ id: p[0], rarity: p[1], name: c.name || p[0] });
      }
      if(!cands.length) continue;
      cands.sort(function(a, b){ return (a.name || '').localeCompare(b.name || '', 'zh-Hant'); });
      picked = cands[0];
      break;
    }
    if(!picked) break;
    invRemove(picked.id, picked.rarity, 1);
    const _heal = _calcConsumableHealForServant({ id: picked.id, rarity: picked.rarity }, _medbayLv, _maxHp);
    if(_heal <= 0) continue;
    healed += _heal;
    _needHp -= _heal;
    used.push(picked);
  }
  srv.hp = Math.min(_targetHp, _curHp + healed);
if(srv.hp > 0){ srv.injuredUntil = 0; srv._injuredDown = false; }
  return { healed: Math.min(healed, _targetHp - _curHp), used: used };
}