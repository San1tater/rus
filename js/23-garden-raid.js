/* v17.5 hotfix batch applied */
/* ============================================================
   23-garden-raid.js — 後院防禦戰（含離線模擬）
   由舊 08-garden-core.js（_gardenRaidShowBattle）與 08b-garden-raid.js（防禦戰部分）重構。
   常量（GARDEN_RAID_INTERVAL_MS / GARDEN_RAID_ENEMY_COUNT_* 等）已在 07-data-garden.js，
   本文件不重複定義。
   ============================================================ */

/* ===== 防禦戰狀態 ===== */
function _gardenRaidInit(){
  const g = _gardenMerchantInit();
  if(!g.raid || typeof g.raid !== 'object') g.raid = { lastAt: 0, count: 0, wins: 0, loses: 0 };
  return g.raid;
}

function _gardenRaidCheck(){
  const raid = _gardenRaidInit();
  const now = Date.now();
  if(raid.lastAt === 0){ raid.lastAt = now; save(); return; }
  if(now - raid.lastAt < GARDEN_RAID_INTERVAL_MS) return;
  raid.lastAt = now;
  raid.count++;
  save();
  const guards = _gardenRaidCollectGuards();
  if(!guards.length) return;
  _gardenRaidStart(guards);
}

/* ===== 離線模擬 ===== */
function _gardenRaidSimulateOffline(guards, region, enemies){
  const guardUnits = [];
  for(const g of guards){
    const s = g.srv;
    const maxHp = servantMaxHp(s);
    let armor = 0, armorLevel = 0;
    const eqCfg = (g.towerCfg && g.towerCfg.eq) || {};
    const eqRar = (g.towerCfg && g.towerCfg.eqRarity) || {};
    for(const slot of ['head','top']){
      const id = eqCfg[slot];
      if(!id) continue;
      const rar = eqRar[slot] || '一般';
      armor += equipArmorValue(id, rar);
      const d = ARMOR[id];
      if(d && d.level) armorLevel = Math.max(armorLevel, d.level);
    }
        const hitRate = servantHitRate(s);
    const ammoId = g.ammoId;
    const ammoRarity = g.ammoRarity || '一般';
    const critRate = servantCritRate(g.weaponRarity, ammoRarity);
    const critMult = servantCritMult(g.weaponRarity, ammoRarity);
    const magCap = (g.weaponDef && g.weaponDef.mag) || 30;
    const stock = ammoId ? invCount(ammoId, ammoRarity) : 0;
    const ms = (g.towerCfg && 'inf') || 'inf';
    let budget;
    if(ms === 'skip') budget = 0;
    else if(ms === 'mag') budget = Math.min(stock, magCap);
    else budget = stock;
    guardUnits.push({
      srv: s, name: servantLabel(s) + ' Lv.' + s.lv,
      rpm: (g.weaponDef && g.weaponDef.rpm) || 600,
      hp: maxHp, maxHp: maxHp,
      armor: armor, maxArmor: armor, armorLevel: armorLevel,
      alive: true, isGuard: true,
      weaponDef: g.weaponDef, weaponRarity: g.weaponRarity,
      weaponId: g.weaponId, towerIdx: g.towerIdx, towerCfg: g.towerCfg,
      ammoId: ammoId, ammoRarity: ammoRarity, ammoStock: stock,
      ammoBudget: budget, ammoUsed: 0, magCap: magCap,
      /* rev-fix-raid-offline-guard-armor: 與步戰一致 — 記錄裝備以計算部位護甲 */
      equipped: { head: (eqCfg && eqCfg.head) || null, top: (eqCfg && eqCfg.top) || null },
      equippedRarity: { head: (eqRar && eqRar.head) || '一般', top: (eqRar && eqRar.top) || '一般' },
      hitRate: hitRate, critRate: critRate, critMult: critMult,
      dmgDone: 0,
      worldX: (typeof g.worldX === 'number' ? g.worldX : null)
    });
    const weaponOptions = [];
    for(const slot of ['primary','secondary','melee']){
      const id = eqCfg[slot], def = id ? itemDef(id) : null;
      if(!def) continue;
      if(def.slot === 'melee'){
        weaponOptions.push({slot:slot,id:id,def:def,ammoId:null,ammoRarity:null,ammoStock:0,ammoBudget:0,ammoUsed:0,magCap:1});
        continue;
      }
      const resolved = _gardenTowerResolveAmmo(g.towerCfg,def);
      if(!resolved) continue;
      const stock = resolved.count || 0;
      weaponOptions.push({slot:slot,id:id,def:def,ammoId:resolved.id,ammoRarity:resolved.rarity,ammoStock:stock,ammoBudget:stock,ammoUsed:0,magCap:def.mag || 30});
    }
    guardUnits[guardUnits.length-1].weaponOptions = weaponOptions;
    guardUnits[guardUnits.length-1]._activeOption = weaponOptions.find(function(o){return o.id === g.weaponId;}) || weaponOptions[0] || null;
  }
  const enemyUnits = enemies.map(function(e){
    const _eid = e.eid || e.id;
    const _ename = e.name || ((typeof ENEMIES !== 'undefined' && ENEMIES[_eid]) ? ENEMIES[_eid].name : _eid);
    const _dmg = e.dmg != null ? e.dmg : (e.primaryWeapon ? (e.primaryWeapon.dmg || 10) : 10);
    const _pen = e.pen != null ? e.pen : (e.primaryWeapon ? (e.primaryWeapon.penMM || 0) : 0);
    return {
      id: _eid, name: _ename,
      dmg: _dmg, pen: _pen, armorLevel: e.armorLevel || 1,
      /* rev-fix-raid-offline-enemy-armor: 與步戰一致 — 記錄裝備以計算部位護甲 */
      helmet: e.helmet || null,
      body: e.body || null,
      helmetRarity: e.helmetRarity || '一般',
      bodyRarity: e.bodyRarity || '一般',
      rarity: e.rarity || '一般',
      ammoId: (e.primaryWeapon && e.primaryWeapon.ammoId) || null,
      /* rev-fix-enemy-3mags: 引用原始武器对象，离线模拟共用弹药状态 */
      primaryWeapon: e.primaryWeapon || null,
      secondaryWeapon: e.secondaryWeapon || null,
      melee: e.melee || null,
      _activeWeapon: null,
      _reloadEnd: 0,
      weaponId: (e.primaryWeapon && e.primaryWeapon.id) || null, rpm: 300, hp: e.maxHp, maxHp: e.maxHp,
      worldX: (typeof e.worldX === 'number' ? e.worldX : null),
      armor: e.armor || 0, maxArmor: e.maxArmor || 0, alive: true, isGuard: false
    };
  });
  function _offlineWeaponClear(shooter,target,option){
    const base = window._offlineMuzzleClearance(shooter,target,option.id,option.slot,0);
    if(!base || base.clear) return true;
    if(option.def.type !== '手槍') return false;
    const compressed = window._offlineMuzzleClearance(shooter,target,option.id,option.slot,1);
    if(compressed && compressed.clear){ shooter._weaponCompression = 1; return true; }
    return false;
  }
  function _offlineDetectRange(target){ return target.isGuard ? SERVANT_DETECTABLE_R : (ENEMY_DETECTABLE_R[target.rarity] || 225); }
  function _offlineGuardOption(g,target){
    for(const option of g.weaponOptions || []){
      const range = _rangeOfWeaponDef(option.def), dist = (typeof g.worldX === 'number' && typeof target.worldX === 'number') ? Math.abs(target.worldX-g.worldX) : Math.max(.5,Math.min(range,_offlineDetectRange(target)));
      if(dist > range) continue;
      const shooterX = typeof g.worldX === 'number' ? g.worldX : -dist;
      if(_offlineWeaponClear({worldX:shooterX},target,option)){ g._activeOption = option; return option; }
    }
    return null;
  }
  function _offlineEnemyOption(e,target){
    const exhausted = e._exhaustedWeapons || {};
    for(const option of [e.primaryWeapon,e.secondaryWeapon,e.melee]){
      if(!option || !option.id || exhausted[option.id]) continue;
      const def = WEAPONS[option.id];if(!def) continue;
      const slot = e.primaryWeapon === option ? 'primary' : (e.secondaryWeapon === option ? 'secondary' : 'melee');
      const range = _rangeOfWeaponDef(def), dist = (typeof e.worldX === 'number' && typeof target.worldX === 'number') ? Math.abs(target.worldX-e.worldX) : Math.max(.5,Math.min(range,_offlineDetectRange(target)));
      if(dist > range) continue;
      if(def.slot === 'melee'){ if(dist <= range){ e._activeWeapon = option; return option; } continue; }
      const shooterX = typeof e.worldX === 'number' ? e.worldX : -dist;
      if(_offlineWeaponClear({worldX:shooterX},target,{id:option.id,slot:slot,def:def})){ e._activeWeapon = option; return option; }
    }
    return null;
  }
  const MODE_CAP = { '點射': 1, '短點射': 3, '長點射': 7, '掃射': 99, '近戰': 1, '投擲': 1 };
  function pickFireMode(g, aliveE){
    const def = g.weaponDef;
    if(!def || !def.modes) return '點射';
    if(aliveE >= 3 && def.modes.indexOf('掃射') !== -1) return '掃射';
    if(aliveE >= 2 && def.modes.indexOf('短點射') !== -1) return '短點射';
    return '點射';
  }
  function guardsAlive(){ return guardUnits.some(function(u){ return u.alive; }); }
  function enemiesAlive(){ return enemyUnits.some(function(u){ return u.alive; }); }
  /* rev-fix-offline-fire-chain: 復用在線 _getFireChainMode 的 _chainShots 狀態機 */
  let _simTime = 0;
  const SIM_SHOT_INTERVAL_MS = 100;
  function guardFireGate(fromU, toU){
    if(!fromU.isGuard || typeof _skillPointCap !== 'function') return true;
    const cap = _skillPointCap(fromU.weaponDef, toU, fromU);
    if(!cap || (fromU._chainShots || 0) < cap) return true;
    if(_simTime - (fromU._chainLast || 0) <= 600){ _simTime += SIM_SHOT_INTERVAL_MS; return false; }
    fromU._chainShots = 0;
    return true;
  }
  function executeShot(fromU, toU, isEnemy){
    if(!toU.alive) return;
    if(fromU.isGuard && fromU._activeOption){
      const option = fromU._activeOption;
      fromU.weaponDef = option.def;fromU.weaponId = option.id;fromU.weaponSlot = option.slot;
      fromU.ammoId = option.ammoId;fromU.ammoRarity = option.ammoRarity;
    }
    if(_simTime - (fromU._chainLast || 0) > 600) fromU._chainShots = 0;
    fromU._chainShots = (fromU._chainShots || 0) + 1;
    fromU._chainLast = _simTime;
    const _cn = fromU._chainShots;
    let _chainMode;
    if(_cn <= 1) _chainMode = '點射';
    else if(_cn <= 3) _chainMode = '短點射';
    else if(_cn <= 7) _chainMode = '長點射';
    else _chainMode = '掃射';
    let _hrVal;
    if(fromU.isGuard){
            _hrVal = (typeof servantHitRate === 'function') ? servantHitRate(fromU.srv) : fromU.hitRate;
    } else {
      /* rev-hr-pure-raid: 模式係數已由 09 burstMult 表達，不再乘。 */
      _hrVal = 55;
    }
    _simTime += SIM_SHOT_INTERVAL_MS;
/* 幾何判定：與線上同一套（aimY + 連射累積 + Y/Z 散佈 → 高度段部位）
   不再用額外 random 判命中 —— scatter3D 已按 hr 標定通過率。 */
var _raidPart = "top";
{
/* rev-raid-offline-geom: 與線上同一條幾何 —— 交戰距離 → 角散佈 → slab 求交，
   部位由實際入射高度決定。舊版三處與線上分歧：
     缺 opts.dist（距離軸恆 15m）、矩形閘門 |z|>D/2（非真實輪廓）、
     部位取 aimY 比例（非 hit.y）。
   離線無 worldX：以目標為原點、攻擊者置於 -交戰距離，幾何等價。
   交戰距離 = min(自身射程, 目標可被發現半徑) —— 來襲方走到自身射程即停。 */
var _boxR = (typeof window._getTargetBox === "function") ? window._getTargetBox(toU) : null;
if(!_boxR) _boxR = { L:0.5, H:1.7, D:0.5, yFoot:0 };
var _widR = fromU.weaponId || (fromU.weaponDef && fromU.weaponDef.id) || null;
var _wdR = fromU.weaponDef || ((typeof WEAPONS !== "undefined" && _widR) ? WEAPONS[_widR] : null);
var _rngR = (typeof _rangeOfWeaponDef === "function" && _wdR) ? _rangeOfWeaponDef(_wdR) : 15;
var _sdR = (typeof SERVANT_DETECTABLE_R === "number") ? SERVANT_DETECTABLE_R : 80;
var _edR = (typeof ENEMY_DETECTABLE_R !== "undefined" && ENEMY_DETECTABLE_R[toU.rarity]) ? ENEMY_DETECTABLE_R[toU.rarity] : 225;
var _detR = toU.isGuard ? _sdR : _edR;
var _distR = (typeof fromU.worldX === 'number' && typeof toU.worldX === 'number') ? Math.max(.5,Math.abs(toU.worldX-fromU.worldX)) : Math.max(0.5, Math.min(_rngR, _detR));
var _bfR = (typeof window._getWeaponBurstFactor === "function") ? window._getWeaponBurstFactor(_widR, null) : 0.08;
if(fromU.isGuard && _cn > 1 && typeof hasSkillEffect === 'function' && hasSkillEffect('passengerShootBurst','ally')) _bfR *= 0.75;
var _aimR = (typeof window._getWeaponAimY === "function") ? window._getWeaponAimY(_widR, fromU.ammoId, null) : 0.85;
if(fromU.isGuard && typeof window._skillAimSolution === 'function'){
  const _aimSkill = window._skillAimSolution(_widR, fromU.ammoId, toU, fromU, _aimR, _hrVal, 'ally');
  _aimR = _aimSkill.aimY;
  _hrVal = _aimSkill.hr;
}
var _tfR = Math.max(0.05, (_distR - _boxR.L/2)/_distR);
var _scR = window._calcWeaponScatter3D(_rngR, _hrVal, _cn, _bfR, _boxR, _tfR,
  { weaponId:_widR, weaponType:(_wdR && _wdR.type) || null, scope:(_wdR && _wdR.scope) || null, platform:"handheld", dist:_distR });
var _footR = (typeof _boxR.yFoot === "number") ? _boxR.yFoot : 0;
var _hitR = (typeof window._raySegFrontFace === "function")
  ? window._raySegFrontFace(-_distR, 1.3, 0, 0, _footR + _aimR + (_scR.sy || 0), (_scR.sz || 0), 0, _boxR, toU)
  : null;
if(!_hitR) return;
if(!toU.isVehicle && !toU.isBoss && typeof window._humanSilhouetteBands === "function"){
  var _sbR = window._humanSilhouetteBands(), _kR = _boxR.H/1.7;
  for(var _biR = 0; _biR < _sbR.length; _biR++){
    if(_hitR.y >= _footR + _sbR[_biR].y0*_kR && _hitR.y < _footR + _sbR[_biR].y1*_kR){ _raidPart = _sbR[_biR].part; break; }
  }
} else if(typeof window._partFromYRatio === "function"){
  _raidPart = window._partFromYRatio((_hitR.y - _footR)/_boxR.H);
}
}
    /* rev-fix-attack-unify: 統一結算 */
    let atkInfo;
    if(fromU.isGuard){
      atkInfo = {
        ammoId: fromU.ammoId,
        ammoRarity: fromU.ammoRarity,
        weaponRarity: fromU.weaponRarity,
        penMM: (fromU.ammoId && AMMO[fromU.ammoId]) ? (AMMO[fromU.ammoId].penMM || 0) : (fromU.weaponDef.penMM || 0),
        fallbackDmg: 20
      };
    } else {
      atkInfo = {
        ammoId: fromU.ammoId,
        ammoRarity: (fromU.ammoId && AMMO[fromU.ammoId]) ? AMMO[fromU.ammoId].rarity : '一般',
        weaponRarity: fromU.rarity || '一般',
        penMM: fromU.pen || 0,
        fallbackDmg: fromU.dmg || 10
      };
    }
    const r = _resolveSingleAttack(atkInfo, toU, { part: _raidPart });
    toU.hp = Math.max(0, toU.hp - r.hpLost);
    toU.armor = Math.max(0, (toU.armor || 0) - r.armorLost);
    const shown = r.totalShown;
    fromU.dmgDone = (fromU.dmgDone || 0) + shown;
    if(fromU.isGuard && fromU.srv) servantAddExp(fromU.srv, 2);
    /* rev-fix-offline-dead-code-removed: 移除 _stopFire 死標記（無讀取點） */
    if(toU.hp <= 0) toU.alive = false;
  }
  let round = 0;
  const maxRounds = 30;
  while(guardsAlive() && enemiesAlive() && round < maxRounds){
    round++;
    for(const g of guardUnits){
      if(!g.alive) continue;
      if(!enemiesAlive()) break;
      const aliveE = enemyUnits.filter(function(e){ return e.alive; }).length;
      const mode = pickFireMode(g, aliveE), shots = Math.min(MODE_CAP[mode] || 1, g._activeOption ? g._activeOption.magCap : 1);
      for(let i = 0; i < shots; i++){
        const aliveTargets = enemyUnits.filter(function(e){ return e.alive; });
        if(!aliveTargets.length) break;
        const target = aliveTargets[Math.floor(Math.random() * aliveTargets.length)], option = _offlineGuardOption(g,target);
        if(!option) break;
        if(option.ammoId && option.ammoUsed >= option.ammoBudget) break;
        if(!guardFireGate(g, target)) break;
        if(option.ammoId){ option.ammoUsed++; g.ammoUsed++; }
        executeShot(g, target, false);
      }
    }
    if(!enemiesAlive()) break;
    if(!guardsAlive()) break;
    for(const e of enemyUnits){
      if(!e.alive) continue;
      const aliveTargets = guardUnits.filter(function(g){ return g.alive; });
      if(!aliveTargets.length) break;
      /* rev-fix-enemy-3mags-offline: 弹药检查 + 换弹 + 切武器 */
      var _simFireRes = (typeof _enemyTryFire === 'function') ? _enemyTryFire(e, _simTime) : null;
      if(!_simFireRes || !_simFireRes.ok) continue;
      const target = aliveTargets[Math.floor(Math.random() * aliveTargets.length)], selected = _offlineEnemyOption(e,target);
      if(!selected) continue;
      _simFireRes.weapon = selected;_simFireRes.melee = _enemyWeaponIsMelee(selected);
      if(_simFireRes.melee){
        /* rev-melee-geom: 與線上同一條幾何。離線無 worldX → 以目標為原點、
           攻擊者置於 -近戰射程，幾何等價。舊版固定 0.55×MODE_ACCURACY 機率。 */
        const _curW = _simFireRes.weapon;
        const _mDef = (typeof WEAPONS !== 'undefined' && _curW.id) ? WEAPONS[_curW.id] : null;
        if(!_mDef) continue;
        const _mRng = (typeof _rangeOfWeaponDef === 'function') ? _rangeOfWeaponDef(_mDef) : 0.75;
        const _mT = aliveTargets[Math.floor(Math.random() * aliveTargets.length)];
        var _msM = (_mT && typeof window._meleeStrike === 'function')
          ? window._meleeStrike(-_mRng, _mT, { weaponId:_curW.id, weaponType:'近戰', hr:55, range:_mRng, dist:_mRng })
          : null;
        if(_msM){
          const _mdmg = Math.round((_mDef.dmg || 25) * ((typeof RARITY_MULT !== 'undefined' && RARITY_MULT[e.rarity]) || 1));
          const _mProxy = { hp: _mT.hp, armor: _mT.armor || 0 };
          var _ctxM = window._hitCtx;
          window._hitCtx = { target:_mProxy, part:_msM.part, face:_msM.face, x:_msM.x, y:_msM.y, z:_msM.z, isDirect:true, melee:true };
          try {
            applyDamage(_mProxy, _mdmg, _mDef.penMM || 3, {
              part: _msM.part,
              armorProvider: function(part){
                if(part === 'head' || part === 'face'){ const h2 = _mT.equipped && _mT.equipped.head; return h2 ? armorMMForSlot(h2, part) : 0; }
                if(part === 'top'){ const t3 = _mT.equipped && _mT.equipped.top; return t3 ? armorMMForSlot(t3, 'top') : 0; }
                return 0;
              }
            });
          } finally { window._hitCtx = _ctxM; }
          _mT.hp = _mProxy.hp;
          if(_mT.armor !== undefined) _mT.armor = _mProxy.armor;
          if(_mT.hp <= 0) _mT.alive = false;
        }
        _simTime += 500;
        continue;
      }
      if(selected && selected.id){ e.weaponId = selected.id; e.ammoId = selected.ammoId || null; e.weaponDef = (typeof WEAPONS !== 'undefined') ? WEAPONS[selected.id] : null; }
executeShot(e, target, true);
    }
  }
  return { guards: guardUnits, enemies: enemyUnits, win: !enemiesAlive() && guardsAlive(), rounds: round };
}

function _offlineGardenRaidSettle(baseTime, now){
  const raid = _gardenRaidInit();
  if(raid.lastAt === 0){ raid.lastAt = baseTime; }
  let curLast = raid.lastAt;
  if(curLast < baseTime) curLast = baseTime;
  if(now - curLast < GARDEN_RAID_INTERVAL_MS) return 0;
  let count = 0;
  let maxIter = 24;
  while(now - curLast >= GARDEN_RAID_INTERVAL_MS && maxIter > 0){
    maxIter--;
    curLast += GARDEN_RAID_INTERVAL_MS;
    count++;
  }
  if(count === 0) return 0;
  raid.lastAt = curLast;
  raid.count += count;
  for(let i = 0; i < count; i++){
    const guards = _gardenRaidCollectGuards();
    if(!guards.length) continue;
    const gen = _gardenRaidGenEnemies();
    if(!gen.enemies.length) continue;
    const sim = _gardenRaidSimulateOffline(guards, gen.region, gen.enemies);
    try {
      _gardenRaidApplyResult(sim, gen.region);
    } catch(e){
      console.warn('[offline raid]', e);
    }
  }
  return count;
}

/* ===== 收集守衛 / 生成敵人 ===== */
function _gardenRaidCollectGuards(){
  const plots = _gardenGetPlots();
  const servants = state.servants || [];
  const result = [];
  for(let i = 0; i < 20; i++){
    const p = plots[i];
    if(!p || p.type !== 'tower' || p.broken) continue;
    const cfg = _gardenTowerInit(p);
    _gardenTowerNormalizeEq(cfg);
    const weaponId = cfg.eq.primary || cfg.eq.secondary;
    const weaponRarity = cfg.eqRarity.primary || cfg.eqRarity.secondary || '一般';
    if(!weaponId) continue;
    const wDef = itemDef(weaponId);
    if(!wDef) continue;
    const resolved = _gardenTowerResolveAmmo(cfg, wDef);
    if(!resolved) continue;
    for(const s of servants){
      if(s.type !== 'guard') continue;
      if(!s.assignedPlots || s.assignedPlots.indexOf(i) === -1) continue;
      if((s.stamina || 0) <= 0) continue;
if(s.injuredUntil && s.injuredUntil > Date.now()) continue;
if(typeof s.hp === 'number' && s.hp <= 0) continue;
      result.push({
        srv: s,
        towerIdx: i,
        towerCfg: cfg,
        weaponId: weaponId,
        weaponRarity: weaponRarity,
        weaponDef: wDef,
        ammoId: resolved.id,
        ammoRarity: resolved.rarity
      });
    }
  }
  return result;
}

/* rev-fix-raid-tier: 按 spawnWeights 随机 tier */
function _rollTierByWeights(weights){
  if(!weights || typeof weights !== 'object') return 1;
  const keys = Object.keys(weights);
  if(!keys.length) return 1;
  let total = 0;
  for(const k of keys) total += weights[k];
  let r = Math.random() * total;
  for(const k of keys){
    r -= weights[k];
    if(r <= 0) return parseInt(k, 10);
  }
  return parseInt(keys[keys.length - 1], 10);
}

function _gardenRaidGenEnemies(){
  const regions = (typeof getActiveRegions === 'function') ? getActiveRegions() : ['廢棄工廠'];
  const region = (state.activeRegion && regions.indexOf(state.activeRegion) !== -1) ? state.activeRegion : regions[0];
  const R = REGIONS[region];
  if(!R) return { enemies: [], region: region };
  const lv = (state.player && state.player.level) || 1;
  let count = 2 + Math.floor(lv / 5);
  count = Math.min(8, count);
  const enemies = [];
  for(let i = 0; i < count; i++){
    const eid = pick(R.enemies);
    /* rev-fix-raid-tier: 按 spawnWeights 随机 tier（无则默认 1） */
    const _t = _rollTierByWeights(R.spawnWeights);
    const inst = (typeof generateEnemyInstance === 'function') ? generateEnemyInstance(eid, _t) : null;
    if(!inst) continue;
    enemies.push(inst);
  }
  return { enemies: enemies, region: region };
}

/* ===== 清理殘留 ===== */
function _raidCleanupAll(){
  const sels = ['.raid-overlay','.raid-guard','.raid-enemy','.raid-enemy-zone','.raid-side','.raid-unit','.raid-sprite','.raid-proj','.raid-dmg','.raid-float','.raid-banner-win','.raid-banner-lose','.raid-unit-sprite','.raid-unit-hpwrap','.raid-unit-name','.raid-hp-wrap','.raid-name','.raid-hp'];
  for(const sel of sels){
    const all = document.querySelectorAll(sel);
    for(let i = all.length - 1; i >= 0; i--){ try{ all[i].remove(); }catch(e){} }
  }
}

/* ===== 塔彈藥解析（供防禦戰使用） ===== */
function _gardenTowerResolveAmmo(cfg, wDef){
  if(!wDef || !wDef.cal) return null;
  const cal = wDef.cal;
  const setAmmo = cfg.ammoId;
  const validSetAmmo = !!(setAmmo && AMMO[setAmmo] && AMMO[setAmmo].cal === cal);
  const setRarity = validSetAmmo ? (AMMO[setAmmo].rarity || '一般') : null;
  if(validSetAmmo){
    const c = invCount(setAmmo, setRarity);
    if(c > 0) return { id: setAmmo, rarity: setRarity, count: c };
  }
  const list = [];
  for(const k in state.inventory){
    const p = k.split('@');
    const id = p[0], rar = p[1];
    const d = AMMO[id];
    if(!d || d.cal !== cal) continue;
    if(setRarity){
      const idx = RARITY_ORDER.indexOf(rar);
      const sIdx = RARITY_ORDER.indexOf(setRarity);
      if(idx < 0 || sIdx < 0) continue;
      if(idx >= sIdx) continue;
    }
    const cnt = state.inventory[k];
    if(cnt <= 0) continue;
    list.push({ id: id, rarity: rar, count: cnt });
  }
  if(!list.length) return null;
  list.sort(function(a, b){
    const ra = sortByRarityDesc(b, a);
    if(ra !== 0) return ra;
    return b.count - a.count;
  });
  return list[0];
}

/* ===== 守衛槍口世界座標 ===== */
/*PM23*/
window._raidGuardAimProjection = function(u,scale){
var R=window.PuppetRig;
if(!R||!u||!u.equipped||!u.weaponSlot)return null;
var wpId=u.equipped[u.weaponSlot];if(!wpId)return null;
var act=u._actor||null,px=(act&&typeof act.x==='number')?act.x:u.x,py=(act&&typeof act.y==='number')?act.y:u.y;
if(typeof px!=='number'||typeof py!=='number')return null;
var sc=(typeof window._gardenActorCharPx==='number'&&window._gardenActorCharPx>0)?(window._gardenActorCharPx/386):scale;
if(!(sc>0))return null;
var an,fi=0,now=performance.now(),flip=window._unitFaceTarget(u,!!u._facingLeft),target=u._attackTarget||null;
var point=_unitAutoAimPoint(u,target,wpId);
_unitAimPointTrack(u,point,now);
if(u.alive===false){an='dead';fi=u.animFrame|0;}
else if(typeof getUnitAnimState==='function'){
  var stateNow=getUnitAnimState(u,now);an=(stateNow.name==='death')?'dead':stateNow.name;
  fi=Math.floor(Math.max(0,now-stateNow.startTime)/(1000/R.fps(an)));
}else{an=(u.animName==='death')?'dead':(u.animName||'idle');fi=u.animFrame|0;}
function sample(angle){
  u._aimWorldAngleOverride=(typeof angle==='number'&&isFinite(angle))?angle:null;
  return window._withUnitWeaponPose(u,flip,u.weaponSlot,wpId,function(){var m=R.muzzle(u.weaponSlot,wpId,an,fi,flip);return m?{x:px+sc*(m.x-200),y:py+sc*(m.y-515)}:null;});
}
if(!target||typeof target.x!=='number'||typeof target.y!=='number'){
  /* rev-fix-guard-aim-idle: 沒有目標時保留最後一次朝向，不要瞬間回到平舉。 */
  u._raidAimCache=null;
  return sample((typeof u._aimWorldAngleOverride==='number'&&isFinite(u._aimWorldAngleOverride))?u._aimWorldAngleOverride:null);
}
/* rev-fix-guard-aim-screen: 後院是螢幕座標場景，敵人沒有 worldX 時 _unitAutoAimPoint 會回 null，
   舊版因此直接 sample(null) → 守衛無論敵人在哪裡都平舉。
   這裡給一個軀幹高度的預設瞄準點，讓後續的 atan2 旋轉照常運作。 */
if(!point) point={x:target.x,y:0.85,z:0};
var ppm=sc*386/((typeof PLAYER_HEIGHT_M==='number')?PLAYER_HEIGHT_M:1.7),shoulder=_unitShoulderReference(flip);
var tx=target.x,ty=target.y-point.y*ppm,sx=px+ppm*shoulder.x,sy=py-ppm*shoulder.y;
var rec=u._shotRecoil,key=[wpId,an,fi,flip,px,py,tx,ty,point.x,point.y,point.z||0,rec?rec.at:0].join('|'),cached=u._raidAimCache;
if(cached&&cached.key===key){u._aimWorldAngleOverride=cached.angle;return cached.muzzle;}
var angle=Math.atan2(ty-sy,tx-sx)/(Math.PI/180),m=null;
for(var i=0;i<32;i++){
  m=sample(angle);if(!m)break;
  var next=Math.atan2(ty-m.y,tx-m.x)/(Math.PI/180);
  if(Math.abs(_engageAngleDelta(next,angle))<0.005){angle=next;break;}
  angle=next;
}
m=sample(angle);
var settled=(now-(u._aimStartAt||now))>=_engageAimDuration()&&!(rec&&rec.mrad>0&&(now-rec.at)<(rec.resetMs||u._chainResetMs||600));
u._raidAimCache=(settled&&m)?{key:key,angle:angle,muzzle:m}:null;
return m;
};

function _getRaidMuzzleWorld(u,scale){
  return window._raidGuardAimProjection(u,scale);
}

/* ===== 啟動防禦戰 ===== */
function _gardenRaidStart(guards){
  const gen = _gardenRaidGenEnemies();
  if(!gen.enemies.length) return;
  _gardenRaidShowBattle(guards, gen.enemies, gen.region);
}

/* ===== 套用結果 ===== */
function _gardenRaidApplyResult(sim, region){
  for(const g of sim.guards){
    if(g.weaponOptions && g.weaponOptions.length){
      for(const option of g.weaponOptions){
        const used = Math.min(option.ammoUsed, option.ammoBudget);
        if(used > 0) invRemove(option.ammoId, option.ammoRarity, used);
      }
    } else {
      if(!g.ammoId) continue;
      const used = Math.min(g.ammoUsed, g.ammoBudget);
      if(used > 0) invRemove(g.ammoId, g.ammoRarity, used);
    }
  }
  /* rev-fix-guard-injured-keep: 守卫死亡不删除，走重伤路径 */
  const died = sim.guards.filter(function(g){ return !g.alive; });
  for(const g of died){
    if(g.srv && !g.srv.injuredUntil){
      g.srv.hp = 0;
      g.srv.injuredUntil = Date.now() + 4 * 3600 * 1000;
      g.srv._injuredDown = true;
    }
  }
  if(!sim.win){
    if(sim.brokenPlots === undefined){
    const plots = _gardenGetPlots();
    /* rev-fix-offline-broken-count: 與在線「活敵數決定破壞程度」對齊 */
    const _aliveEnemiesP11 = (sim.enemies ? sim.enemies.filter(function(e){ return e.alive; }).length : 0);
    let n;
    if(sim.guards.filter(function(g){ return g.alive; }).length === 0){
      n = Math.max(1, Math.min(_aliveEnemiesP11 || 1, 3));
    } else {
      n = 1;
    }
    const candidates = [];
    for(let i = 0; i < 20; i++){
      const p = plots[i];
      if(!p || !p.type) continue;
      if(p.broken) continue;
      candidates.push(i);
    }
    const broken = [];
    for(let k = 0; k < n && candidates.length; k++){
      const pos = Math.floor(Math.random() * candidates.length);
      const idx = candidates.splice(pos, 1)[0];
      const p = plots[idx];
      p.broken = true;
      if(p.crop) p.crop = null;
      broken.push(idx);
    }
    sim.brokenPlots = broken;
    }
    const storage = _gardenStorageInit();
    const stolen = [];
    const cropKeys = [];
    for(const k in storage){
      if(storage[k] <= 0) continue;
      const id = k.split('@')[0];
      if(CROPS[id]) cropKeys.push(k);
    }
    const stealN = Math.min(3, cropKeys.length);
    for(let k = 0; k < stealN; k++){
      const pos = Math.floor(Math.random() * cropKeys.length);
      const key = cropKeys.splice(pos, 1)[0];
      const parts = key.split('@');
      const amount = Math.max(1, Math.floor(storage[key] * 0.3));
      storage[key] -= amount;
      if(storage[key] <= 0) delete storage[key];
      stolen.push({ id: parts[0], rarity: parts[1], count: amount });
    }
    sim.stolen = stolen;
    const raid = _gardenRaidInit();
    raid.loses++;
  } else {
    const raid = _gardenRaidInit();
    raid.wins++;
    const pool = ['wood','metal','screws','cloth','gears','electronics'];
    const loot = [];
    const n = 5 + Math.floor(Math.random() * 6);
    for(let i = 0; i < n; i++){
      const id = pool[Math.floor(Math.random() * pool.length)];
      const rar = rollRarity();
      invAdd(id, rar, 1);
      loot.push({ id: id, rarity: rar, count: 1 });
    }
    sim.loot = loot;
  }
  _gardenRaidLogBattle(sim, region);
  save();
  renderGardenGrid();
  renderGardenContent();
}

/* ===== 戰鬥日誌記錄 ===== */
function _gardenRaidLogBattle(sim, region){
  const g = _gardenMerchantInit();
  if(!Array.isArray(g.battleLog)) g.battleLog = [];
  const ammoMap = {};
  const guardAmmoList = [];
  for(const gd of sim.guards){
    const used = gd.ammoId ? Math.min(gd.ammoUsed, gd.ammoBudget) : 0;
    guardAmmoList.push({
      name: gd.name,
      alive: !!gd.alive,
      ammoName: gd.ammoId ? (AMMO[gd.ammoId] ? AMMO[gd.ammoId].name : gd.ammoId) : '無彈藥',
      ammoRarity: gd.ammoRarity || '一般',
      count: used,
      dmg: gd.dmgDone || 0
    });
    if(used > 0){
      const key = gd.ammoId + '@' + gd.ammoRarity;
      if(!ammoMap[key]) ammoMap[key] = { id: gd.ammoId, rarity: gd.ammoRarity, name: (AMMO[gd.ammoId] ? AMMO[gd.ammoId].name : gd.ammoId), count: 0 };
      ammoMap[key].count += used;
    }
  }
  let totalDmg = 0;
  for(const gd of sim.guards) totalDmg += (gd.dmgDone || 0);
  const _summary = {
    rounds: sim.rounds,
    /* rev-fix-raid-initial-count: 用初始敵人數，避免戰鬥中 splice 後為 0 */
    enemyCount: sim.initialEnemyCount || sim.enemies.length,
    guardTotal: sim.guards.length,
    guardAlive: sim.guards.filter(function(x){ return x.alive; }).length,
    ammoUsed: Object.keys(ammoMap).reduce(function(s, k){ return s + ammoMap[k].count; }, 0),
    ammoDetail: Object.keys(ammoMap).map(function(k){ return ammoMap[k]; }),
    guardAmmoList: guardAmmoList,
    totalDmg: totalDmg,
    broken: sim.brokenPlots ? sim.brokenPlots.slice() : [],
    stolen: sim.stolen ? sim.stolen.map(function(x){ return { id: x.id, rarity: x.rarity || '一般', name: (CROPS[x.id] ? CROPS[x.id].name : x.id), count: x.count }; }) : [],
    loot: sim.loot ? sim.loot.map(function(x){ const d = itemDef(x.id); return { id: x.id, rarity: x.rarity || '一般', name: d ? d.name : x.id, count: x.count }; }) : []
  };
  /* rev-fix-raid-battleLog: 有活動 entry 則更新，否則新建（離線模擬） */
  var _entry = window._raidActiveBattleEntry;
  if(!_entry){
    _entry = { t: Date.now(), win: sim.win, region: region, kills: [], status: [], summary: null };
    if(!Array.isArray(g.battleLog)) g.battleLog = [];
    g.battleLog.push(_entry);
    if(g.battleLog.length > 30) g.battleLog.splice(0, g.battleLog.length - 30);
  }
  _entry.win = sim.win;
  _entry.summary = _summary;
  window._raidActiveBattleEntry = null;
}

/* ===== 戰鬥中狀態（僅標記，不再收集實時日誌） ===== */
window._raidLiveActive = false;
const _RARITY_COLOR = { '破舊':'#b87333', '一般':'#e0e0e0', '庫存':'#4caf50', '精品':'#2196f3', '傳奇':'#ffb300', '具名':'#a45ede' };


/* ===== 防禦戰主演出 ===== */
function _gardenRaidShowBattle(guards, enemies, region){
  if(window._raidLiveActive){ console.warn('[raid] raid 已在進行中，忽略重複觸發'); return; }
  /* rev-fix-raid-initial-count: 開戰時記錄敵人總數，供總結用 */
  const _initialEnemyCount = (enemies && enemies.length) || 0;
  const page = document.getElementById('garden-page');
  if(!page) return;
  const wrap = page.querySelector('.gp-grid-wrap');
  const grid = page.querySelector('#gp-grid');
  if(!wrap || !grid) return;
  _raidCleanupAll();
  wrap.style.position = 'relative';
  /* rev-fix-raid-log-unify: 不再初始化 _raidLiveLog */
  window._raidLiveActive = true;
  window._raidSurrenderWorkers = false;
  _gardenActiveTab = 'log';
  if(typeof renderGardenTabs === 'function') renderGardenTabs();
  if(typeof renderGardenContent === 'function') renderGardenContent();

  requestAnimationFrame(function(){
    const wrapRect = wrap.getBoundingClientRect();
    let wrapW = wrapRect.width || 320;
    let wrapH = wrapRect.height || 320;

    const overlay = document.createElement('div');
    overlay.id = 'raid-overlay';
    overlay.className = 'raid-overlay';
    overlay.innerHTML = '<canvas class="raid-canvas" id="raid-canvas"></canvas>';
    wrap.appendChild(overlay);

    /* rev-fix-garden-realscale: 螢幕外敵人氣泡容器（探索模式同款） */
    let _enemyBubbles = page.querySelector('#raid-enemy-bubbles');
    if(!_enemyBubbles){
      _enemyBubbles = document.createElement('div');
      _enemyBubbles.id = 'raid-enemy-bubbles';
      _enemyBubbles.style.cssText = 'position:absolute;top:36px;right:8px;width:48px;pointer-events:none;z-index:23;display:flex;flex-direction:column;gap:5px;';
      wrap.appendChild(_enemyBubbles);
    }

    const canvas = overlay.querySelector('#raid-canvas');
    const dpr = window.getCanvasDpr(2);
    canvas.width = Math.max(1, Math.floor(wrapW * dpr));
    canvas.height = Math.max(1, Math.floor(wrapH * dpr));
    canvas.style.width = wrapW + 'px';
    canvas.style.height = wrapH + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;

    /* rev-fix-raid-log-unify: 改用 pushLog 寫入 state.logs */
    const logEntries = [];
    /* rev-fix-raid-battleLog: 每次戰鬥創建一個 battleLog entry */
    var _battleEntry = { t: Date.now(), win: null, region: region, kills: [], status: [], summary: null };
    window._raidActiveBattleEntry = _battleEntry;
    var _gBL = (typeof _gardenMerchantInit === 'function') ? _gardenMerchantInit() : null;
    if(_gBL){
      if(!Array.isArray(_gBL.battleLog)) _gBL.battleLog = [];
      _gBL.battleLog.push(_battleEntry);
      if(_gBL.battleLog.length > 30) _gBL.battleLog.splice(0, _gBL.battleLog.length - 30);
    }
    function addLog(text, cls){
      /* rev-fix-raid-battleLog: 寫入當前 entry.status（狀態日誌） */
      if(window._raidActiveBattleEntry){
        window._raidActiveBattleEntry.status.push({ t: Date.now(), html: text, cls: cls || '' });
        if(typeof window._gardenTrimBattleEntryLog === 'function') window._gardenTrimBattleEntryLog(window._raidActiveBattleEntry);
        /* rev-fix-raid-realtime-log: 實時刷新日誌欄 */
        if(typeof _gardenRefreshBattleLogNow === 'function') _gardenRefreshBattleLogNow();
      }
    }

    /* rev-raid-char-scale: 與守衛共用 21c 的標稱身高，敵人不再自算一套尺度。
       下游 SCALE / px-per-meter / MUZZLE_* / 火花 / 飄字 / 屍體全由此推導。 */
    const CHAR_PX = window.GARDEN_CHAR_PX;
    const SCALE = CHAR_PX / 386;
    /* rev-raid-world-scale: 世界→像素唯一換算（人高 1.7m）。
       特效與世界座標一律走此源，不再各自用 wrapW 或重複算式。 */
    const _RAID_PX_PER_M = CHAR_PX / 1.7;
    const MUZZLE_X_RIGHT = CHAR_PX * 0.60;
    const MUZZLE_X_LEFT = CHAR_PX * 0.60;
    const MUZZLE_Y_UP = CHAR_PX * 0.85;

    const guardUnits = [];
    for(const g of guards){
      const plotEl = grid.querySelector('.gp-plot[data-idx="' + g.towerIdx + '"]');
      if(!plotEl) continue;
      const pr = plotEl.getBoundingClientRect();
      const equipped = { head: null, top: null, primary: null, secondary: null, melee: null };
      const equippedRarity = {};
      const cfg = g.towerCfg || {};
      const eqCfg = cfg.eq || {};
      const eqRar = cfg.eqRarity || {};
      for(const s of ['head','top','primary','secondary']){
        if(eqCfg[s]){ equipped[s] = eqCfg[s]; equippedRarity[s] = eqRar[s] || '一般'; }
      }
      const weaponSlot = equipped.primary ? 'primary' : (equipped.secondary ? 'secondary' : null);
      const s = g.srv;
      const maxHp = (typeof servantMaxHp === 'function') ? servantMaxHp(s) : (100 + s.lv * 20);
      let armor = 0, armorLevel = 0;
      for(const slot of ['head','top']){
        const id = eqCfg[slot];
        if(!id) continue;
        const rar = eqRar[slot] || '一般';
        armor += (typeof equipArmorValue === 'function') ? equipArmorValue(id, rar) : 0;
        const d = ARMOR[id];
        if(d && d.level) armorLevel = Math.max(armorLevel, d.level);
      }
            const hitRate = (typeof servantHitRate === 'function') ? servantHitRate(s) : 20;
      const ammoId = g.ammoId || cfg.ammoId;
      const ammoRarity = g.ammoRarity || (ammoId ? ((AMMO[ammoId] && AMMO[ammoId].rarity) || '一般') : '一般');
      const critRate = (typeof servantCritRate === 'function') ? servantCritRate(g.weaponRarity, ammoRarity) : 0.1;
      const critMult = (typeof servantCritMult === 'function') ? servantCritMult(g.weaponRarity, ammoRarity) : 1.5;
      const magCap = g.weaponDef.mag || 30;
      const stock = ammoId ? invCount(ammoId, ammoRarity) : 0;
      const ms = 'inf' || 'inf';
      let budget;
      if(ms === 'skip') budget = 0;
      else if(ms === 'mag') budget = Math.min(stock, magCap);
      else budget = stock;
      guardUnits.push({
        /* rev-fix-raid-guard-name: name 只用 servantLabel，去掉 Lv.N */
        srv: s, name: servantLabel(s),
        rpm: g.weaponDef.rpm || 600,
        x: pr.left - wrapRect.left + pr.width / 2,
        y: pr.top - wrapRect.top + pr.height - 4,
        /* rev-fix-raid-worldx: 守衛 worldX 由塔螢幕位置換算 */
        worldX: ((pr.left - wrapRect.left + pr.width / 2) - wrapW / 2) / (_RAID_PX_PER_M),
        hp: maxHp, maxHp: maxHp,
        armor: armor, maxArmor: armor, armorLevel: armorLevel,
        alive: true, isGuard: true,
        weaponDef: g.weaponDef, weaponRarity: g.weaponRarity,
        weaponId: g.weaponId, towerCfg: g.towerCfg, towerIdx: g.towerIdx,
        equipped: equipped, equippedRarity: equippedRarity, weaponSlot: weaponSlot,
        ammoId: ammoId, ammoRarity: ammoRarity, ammoStock: stock,
        ammoBudget: budget, ammoUsed: 0, magCap: magCap,
        _magazine: { inMag: Math.min(magCap, budget) },
        _reloadEnd: 0, _reloadStart: 0,
        hitRate: hitRate, critRate: critRate, critMult: critMult,
        animName: 'idle', animFrame: 0, animNext: 0,
        nextFireAt: 0
      });
    }
    /* rev-fix-raid-guard-pos: 從 _gardenActors 同步守衛當前位置 + 關聯 _combatUnit */
    if(typeof _gardenActors !== 'undefined' && _gardenActors && _gardenActors.length){
      for(const _gu of guardUnits){
        if(!_gu.srv) continue;
        for(const _ga of _gardenActors){
          if(_ga.id === _gu.srv.id){
            if(typeof _ga.x === 'number' && typeof _ga.y === 'number'){
              _gu.x = _ga.x;
              _gu.y = _ga.y;
            }
            _ga._combatUnit = _gu;
            _gu._actor = _ga;
            break;
          }
        }
      }
    }
    window._raidGuardUnits = guardUnits;

    const enemyUnits = [];
    const _n = enemies.length;
    let _cols;
    if(_n <= 3) _cols = 1;
    else if(_n <= 6) _cols = 2;
    else _cols = 3;
    const _colGap = 50;
    const _rightBase = wrapW - 30;
    const _rowsPerCol = Math.ceil(_n / _cols);
    const _rowGap = Math.min(78, Math.max(52, Math.floor((wrapH - 80) / Math.max(1, _rowsPerCol))));
    for(let i = 0; i < _n; i++){
      const e = enemies[i];
      const _col = i % _cols;
      const _row = Math.floor(i / _cols);
      const _jx = (Math.random() - 0.5) * 16;
      const _jy = (Math.random() - 0.5) * 14;
      const _colX = _rightBase - _col * _colGap + _jx;
      const _rowsInThisCol = (_col === _cols - 1) ? (_n - _col * _rowsPerCol) : _rowsPerCol;
      const _totalH = _rowGap * _rowsInThisCol;
      const _topY = Math.max(60, wrapH / 2 - _totalH / 2 + 30);
      const _y = _topY + _row * _rowGap + _jy;
      const _eid = e.eid || e.id;
      const _ename = e.name || ((typeof ENEMIES !== 'undefined' && ENEMIES[_eid]) ? ENEMIES[_eid].name : _eid);
      const _dmg = e.dmg != null ? e.dmg : (e.primaryWeapon ? (e.primaryWeapon.dmg || 10) : 10);
      const _pen = e.pen != null ? e.pen : (e.primaryWeapon ? (e.primaryWeapon.penMM || 0) : 0);
      enemyUnits.push({
        id: _eid, name: _ename,
        /* rev-fix-enemy-3mags: 引用原始武器对象，共用弹药状态 */
        primaryWeapon: e.primaryWeapon || null,
        secondaryWeapon: e.secondaryWeapon || null,
        melee: e.melee || null,
        _activeWeapon: null,
        _reloadEnd: 0,
        _reloadStart: 0,
        dmg: _dmg, pen: _pen, armorLevel: e.armorLevel || 1,
        /* rev-fix-raid-online-enemy-armor: 與步戰一致 — 記錄裝備以計算部位護甲 */
        helmet: e.helmet || null,
        body: e.body || null,
        helmetRarity: e.helmetRarity || '一般',
        bodyRarity: e.bodyRarity || '一般',
        rarity: e.rarity || '一般',
        ammoId: (e.primaryWeapon && e.primaryWeapon.ammoId) || null,
        rpm: 300,
        homeX: _colX, homeY: _y,
        x: wrapW, targetX: _colX, targetY: _y,
        worldX: 50,
        y: _y,
        hp: e.maxHp, maxHp: e.maxHp,
        armor: e.armor || 0, maxArmor: e.maxArmor || 0,
        alive: true, isGuard: false,
        /* rev-fix-raid-no-state: 移除 walking_in 狀態機 */
        walkSpeed: 1.4,
        weaponId: (e.primaryWeapon && e.primaryWeapon.id) || 'ak74',
        /* rev-fix-raid-rpg-data: 拷貝 RPG / 手榴彈字段 */
        hasRPG: !!e.hasRPG,
        rpgAmmo: e.rpgAmmo || 0,
        rpgRarity: e.rpgRarity || null,
     rpgWeaponId: e.rpgWeaponId || null,
     rpgAmmoId: e.rpgAmmoId || null,
        rpgDmg: e.rpgDmg || 0,
        rpgPenMM: e.rpgPenMM || 0,
        grenade: e.grenade || null,
        animName: 'idle', animFrame: 0, animNext: 0,
        nextFireAt: 0,
        destroyUntil: 0,
        targetFieldIdx: -1,
        gone: false
      });
    }
    window._raidEnemyUnits = enemyUnits;

    const bullets = [];
    const damageTexts = [];
    const raidOwner = { sparks: [], explosions: [] };
    /* rev-fix-raid-rpg-trail: 后院 RPG 尾烟粒子容器（与探索 c.rpgSmoke 等价） */
    const raidRpgSmoke = [];

    /* rev-fix-corpse-timing: 獨立屍體數組 */
    const corpses = [];
    const MAX_DMG_AGE = 900;
    let battleState = 'combat';
    let lastTickTime = performance.now();
    const brokenPlots = [];
    const _t0 = performance.now();
    for(const g of guardUnits) g.nextFireAt = _t0 + 300 + Math.random() * 500;
    for(const e of enemyUnits) e.nextFireAt = _t0 + 800 + Math.random() * 500;

    function tickAnim(u, now){
      /* rev-fix-tickanim-walk: 不覆盖 u.animName（保留移动循环/tickDestroyPhase 设的 walk） */
      const _as = (typeof getUnitAnimState === 'function') ? getUnitAnimState(u, now) : { name: 'idle', startTime: now };
      let _animName, _animStart;
      if(_as.name !== 'idle'){
        /* action 动画（hurt/reload/fire）覆盖 */
        _animName = _as.name;
        _animStart = _as.startTime;
        u.animName = _animName;
        u._animStart = _animStart;
        u._lastAnimName = _animName;
      } else {
        /* 无 action → 保留 u.animName（walk / idle） */
        _animName = u.animName || 'idle';
        if(!u._lastAnimName || u._lastAnimName !== _animName){
          u._animStart = now;
          u._lastAnimName = _animName;
        }
        _animStart = u._animStart || now;
      }
      let anim = GAME_ANIMS[_animName] || GAME_ANIMS.idle;
      if(!anim) return;
      const interval = 1000 / anim.fps;
      const elapsed = Math.max(0, now - _animStart);
      let f = Math.floor(elapsed / interval);
      if(anim.loop){ f = f % anim.frameCount; }
      else if(f > anim.frameCount - 1){ f = anim.frameCount - 1; }
      u.animFrame = f;
    }

    function drawUnit(u, now){
      if(u.gone) return;
      if(!u.alive && u.animName !== 'death'){
        u.animName = 'death'; u.animFrame = 0; u.animNext = 0;
      }
      tickAnim(u, now);
      let ox = 0;
      if(now < (u._hurtUntil || 0)){
        const t = 1 - (u._hurtUntil - now) / 220;
        ox += Math.sin(t * Math.PI * 5) * 3;
      }
      ctx.save();
      /* rev-raid-draw-enemy-only: drawUnit 只餵 enemyUnits，守衛由 21c actor 層繪製。
         原 isGuard 分支不可達，已移除；running_away 翻轉只適用敵人。 */
      if(u.state === 'running_away'){
        ctx.translate(u.x + ox, 0);
        ctx.scale(-1, 1);
        ctx.translate(-(u.x + ox), 0);
      }
      const _fireFlip = (u._fireAnimUntil && performance.now() < u._fireAnimUntil) ? window._unitFaceTarget(u, true) : true;
      _raidDrawEnemy(ctx, u.x + ox, u.y, SCALE, u.animName, u.animFrame, u.id, _fireFlip, u);
      ctx.restore();
    }

function drawBullet(b){
      /* rev-fix-bullet-v103: 从 BULLET_VISUAL_RADIUS 常量读 */
      const _br = (typeof BULLET_VISUAL_RADIUS !== 'undefined') ? BULLET_VISUAL_RADIUS : { normal: 3, grenade: 5, missile: 6 };
      const _chf = (typeof CHAR_HEIGHT_FACTOR !== 'undefined') ? CHAR_HEIGHT_FACTOR : 0.15;
      const _z1 = document.getElementById('zone1');
      const _ehExpl = window._viewH(_z1, 500) * _chf;
      const _scale = Math.max(0.1, CHAR_PX / _ehExpl);
      let _baseR = _br.normal;
      /* rev-fix-raid-rpg-bullet: RPG 用 rpg 半径（6px），兼容旧 missile 常量 */
      if(b.isRPG){ _baseR = _br.rpg || _br.missile || 6; }
      else if(b.big || b.isGrenade){ _baseR = _br.grenade; }
      const _r = _baseR * _scale;
      ctx.save();
      const _bcol = b.isEnemy ? '#ff6060' : (_RARITY_COLOR[b.rarity] || '#ffd680');
      ctx.fillStyle = _bcol;
      ctx.shadowColor = _bcol;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(b.x, b.y, _r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }    function drawDamage(d, now){
      const age = now - d.startTime;
      if(age > MAX_DMG_AGE) return;
      const t = age / MAX_DMG_AGE;
      let alpha, scale, offY;
      if(t < 0.15){ alpha = t / 0.15; scale = 0.6 + t / 0.15 * 0.7; offY = -t * 10; }
      else { alpha = Math.max(0, 1 - (t - 0.15) / 0.85); scale = 1.3 - (t - 0.15) * 0.4; offY = -10 - (t - 0.15) * 60; }
      ctx.save();
      ctx.globalAlpha = alpha;
      const size = d.crit ? 20 : 15;
      ctx.font = 'bold ' + Math.round(size * scale) + 'px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = d.crit ? '#ff3030' : (d.isEnemy ? '#ff8080' : '#ffd680');
      if(d.text === 'MISS') ctx.fillStyle = '#a89a85';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 3;
      ctx.strokeText(d.text, d.x, d.y + offY);
      ctx.fillText(d.text, d.x, d.y + offY);
      ctx.restore();
    }

    function guardsAlive(){ return guardUnits.some(function(u){ return u.alive; }); }
    /* rev-fix-garden-walk: walking_in 也算在場，避免開局誤判勝利 */
    function enemiesAlive(){ return enemyUnits.some(function(u){ return u.alive; }); }

    function spawnBullet(fromU, toU, hr, isEnemy){
  window._unitSetAttackTarget(fromU, toU);
  const _pn = performance.now(), _wid = fromU.weaponId || (fromU.weaponDef && fromU.weaponDef.id) || null;
  if(!_unitAimReady(fromU, _unitAutoAimPoint(fromU, toU, _wid), _pn)) return false;
  /* rev-unify: 走統一武器核心 —— 預判 + 3D 散佈 + 近邊緣 Y-Z 平面判定。
     與探索 / Boss / 載具同一條鏈；部位由引擎幾何判定後傳回 onBulletHit。
     守衛（我方）不推曳光，維持「我方只有槍口焰/煙」的設計。 */
  const _PX_PER_M = _RAID_PX_PER_M;
  /* rev-raid-muzzle-pose: 先寫入開火動畫狀態，再算槍口 —— 與玩家鏈同序。
     原本寫在函式尾，槍口取樣時 _fireAnim* 尚未就绪，讀到的是開火前姿勢。 */
  const wAnim = (fromU.weaponSlot === "secondary") ? "fire_secondary" : "fire_primary";
  const _animDef = (typeof GAME_ANIMS !== "undefined" && GAME_ANIMS[wAnim]) ? GAME_ANIMS[wAnim] : null;
  const _animDur = _animDef ? Math.round(_animDef.frameCount / _animDef.fps * 1000) : 250;
  fromU._fireAnimName = wAnim;
  fromU._fireAnimStart = performance.now();
  fromU._fireAnimUntil = performance.now() + _animDur;

  let _mzPos = null;
  if(fromU.isGuard && typeof _getRaidMuzzleWorld === "function"){
    _mzPos = _getRaidMuzzleWorld(fromU, SCALE);
  }
  const sx = _mzPos ? _mzPos.x : (fromU.x + (isEnemy ? -MUZZLE_X_LEFT : MUZZLE_X_RIGHT));
  const sy = _mzPos ? _mzPos.y : (fromU.y - MUZZLE_Y_UP);

  let _cal = null;
  if(fromU.weaponDef && fromU.weaponDef.cal) _cal = fromU.weaponDef.cal;
  else if(fromU.ammoId && typeof AMMO !== "undefined" && AMMO[fromU.ammoId]) _cal = AMMO[fromU.ammoId].cal;
  let _spd = 500;
  if(_cal && typeof AMMO_SPEED_MS !== "undefined" && AMMO_SPEED_MS[_cal]) _spd = AMMO_SPEED_MS[_cal];

  const _wDefForRange = fromU.weaponDef || ((_wid && typeof WEAPONS !== "undefined") ? WEAPONS[_wid] : null);
  const _rangeM = (typeof _rangeOfWeaponDef === "function" && _wDefForRange) ? _rangeOfWeaponDef(_wDefForRange) : 15;

  let _rar;
  if(fromU.isGuard){ _rar = fromU.ammoRarity || "一般"; }
  else {
    const _ammoDef = (fromU.ammoId && typeof AMMO !== "undefined" && AMMO[fromU.ammoId]) ? AMMO[fromU.ammoId] : null;
    _rar = _ammoDef ? _ammoDef.rarity : (fromU.rarity || "一般");
  }
  const _color = (typeof window._rarityBulletColor === "function") ? window._rarityBulletColor(_rar) : "#ffd680";

  const _fromWX = (typeof fromU.worldX === "number") ? fromU.worldX : 0;
  const _toWX = (typeof toU.worldX === "number") ? toU.worldX : 0;
  let _b = null;
  if(typeof window._weaponFire === "function" && typeof window._raidWpProxy === "function"){
    _b = window._weaponFire({
      owner: raidOwner,
      skillOwner: fromU.isGuard ? 'ally' : null,
      weaponId: _wid,
      ammoId: fromU.ammoId || null,
      target: window._raidWpProxy(toU),
      startX: _fromWX,
      startY: 1.3,
      targetWorldX: _toWX,
      targetVx: toU._vx || 0,
      targetY: 0,
      flightSpeed: _spd,
      hr: hr,
      burstCount: fromU._chainShots || 1,
      weaponRange: _rangeM,
      guidanceMode: "none",
      isEnemyBullet: !!isEnemy,
      onHit: function(wx, wy, proxy, part){
        onBulletHit({ fromU: fromU, toU: (proxy && proxy._raidUnit) || toU, hit: true, isEnemy: !!isEnemy, _part: part });
      },
      onMiss: function(){
        onBulletHit({ fromU: fromU, toU: toU, hit: false, isEnemy: !!isEnemy });
      }
    });
  }

  if(_b){
    if(isEnemy){
      const _tx = wrapW * 0.5 + _b.impactX * _PX_PER_M;
      const _ty = toU.y - _b.impactY * _PX_PER_M;
      const _box = (typeof window._getTargetBox === "function") ? window._getTargetBox(window._raidWpProxy(toU)) : null;
      let _pred = true;
      if(_box){
        _pred = (_b.impactY >= _box.yFoot && _b.impactY <= _box.yFoot + _box.H && Math.abs(_b.impactZ || 0) <= _box.D / 2);
      }
      if(!window._raidTracers) window._raidTracers = [];
      window._raidTracers.push({ sx: sx, sy: sy, tx: _tx, ty: _ty, born: performance.now(), dur: 200, color: _color, hit: _pred });
    }
  }

  {
    const _wDefP12 = fromU.isGuard ? fromU.weaponDef : ((fromU.weaponId && typeof WEAPONS !== "undefined") ? WEAPONS[fromU.weaponId] : null);
    const _wTypeP12 = _wDefP12 ? _wDefP12.type : null;
    /* rev-fix-raid-muzzle-angle: 槍口特效帶上實際射擊方向與武器姿態角，
       不再只有位置而沒有旋轉（這是守衛槍口焰不跟武器轉的原因）。 */
    if(window.MuzzleFX){
      const _flipR = (typeof window._unitFaceTarget === 'function') ? window._unitFaceTarget(fromU, false) : false;
      const _angR = (typeof window._unitWeaponPose === 'function') ? window._unitWeaponPose(fromU, _flipR, _wid).worldAngle : 0;
      const _dirR = (typeof window._unitShotDirection === 'function') ? window._unitShotDirection(fromU, toU) : null;
      window.MuzzleFX.spawn(sx, sy, _wTypeP12 === "機槍" ? 1.2 : 1.0, isEnemy, "raid", _dirR, null, _angR);
    }
  }
  return true;
}

    /* rev-fix-raid-rpg-fire: 後院版 RPG，走 applyDamage + 濺射 */
    function _raidEnemyFireRPG(e, target, now){
  window._unitSetAttackTarget(e, target);
  /* rev-raid-rpg-boundary: 原本函式在 bullets.push 後就過早閉合，
     曳光 / 槍口焰落在函式外的戰鬥初始化作用域 → sx 未定義（ReferenceError）。
     此處把視覺段收攏回函式內，行為與參數完全原樣。 */
  if(!e || !target) return;
  /* rev-rpg-tier: 與探索同一條 —— 發射器／彈頭分離，穿深查彈藥表 */
const _rpgLR = (typeof window._enemyRpgLoadout === 'function') ? window._enemyRpgLoadout(e) : null;
const _aId = (_rpgLR && _rpgLR.a) || 'pg18';
const _aDef = (typeof AMMO !== 'undefined' && AMMO[_aId]) ? AMMO[_aId] : null;
const _rar = e.rpgRarity || e.rarity || '一般';
const _aRar = _aDef ? (_aDef.rarity || '一般') : _rar;
const _baseDmg = _aDef ? Math.round((_aDef.dmg || 100) * ((typeof RARITY_MULT !== 'undefined' && RARITY_MULT[_aRar]) || 1)) : (e.rpgDmg || Math.round(100 * ((typeof RARITY_MULT !== 'undefined' && RARITY_MULT[_rar]) || 1)));
const _penMM = (typeof e.rpgPenMM === 'number' && e.rpgPenMM > 0) ? e.rpgPenMM : (_aDef ? (_aDef.penMM || 0) : 600);
  /* rev-raid-rpg-geom: 廢除 flat 0.6 —— 與探索／離線同一條幾何：
     角散佈（hr → σ）→ 對目標盒發射線 → 相交才算命中。 */
  var _rpgProxyR = (typeof window._raidWpProxy === 'function') ? window._raidWpProxy(target) : target;
  var _rpgBoxR = (typeof window._getTargetBox === 'function') ? window._getTargetBox(_rpgProxyR) : null;
  var _rpgDistR = Math.max(0.5, Math.abs((typeof target.worldX === 'number' ? target.worldX : 0) - (typeof e.worldX === 'number' ? e.worldX : 0)));
  var _rpgScR = (typeof window._calcWeaponScatter3D === 'function' && _rpgBoxR)
  ? window._calcWeaponScatter3D(150, Math.round((e.hitBase || 0.6) * 100), 1, 0, _rpgBoxR, 1,
  { weaponId: ((_rpgLR && _rpgLR.w) || 'rpg18'), platform: 'handheld', dist: _rpgDistR })
  : null;
  var _rpgHitR = (_rpgBoxR && _rpgScR && typeof window._raySegFrontFace === 'function')
  ? window._raySegFrontFace((typeof e.worldX === 'number' ? e.worldX : 0), 1.3, 0,
  (typeof target.worldX === 'number' ? target.worldX : 0),
  (_rpgBoxR.yFoot || 0) + 0.85 + (_rpgScR.sy || 0), (_rpgScR.sz || 0),
  (typeof target.worldX === 'number' ? target.worldX : 0), _rpgBoxR, _rpgProxyR)
  : null;
  const hit = !!_rpgHitR;
  const sx = e.x;
  const sy = e.y - 20;
  const tx = hit ? target.x : (target.x + (Math.random() - 0.5) * 80);
  const ty = target.y - 20;
  const _fpAnimDefR = (typeof GAME_ANIMS !== 'undefined' && GAME_ANIMS.fire_primary) ? GAME_ANIMS.fire_primary : null;
  const _fpDurR = _fpAnimDefR ? Math.round(_fpAnimDefR.frameCount / _fpAnimDefR.fps * 1000) : 400;
  e._fireAnimName = 'fire_primary';
  e._fireAnimStart = now;
  e._fireAnimUntil = now + _fpDurR;
  const _rpgDurMs = 400;
  bullets.push({
    sx: sx, sy: sy, tx: tx, ty: ty, x: sx, y: sy, t: 0,
    startTime: performance.now(), duration: _rpgDurMs,
    hit: hit, isEnemy: true, big: true, isRPG: true,
    fromU: e, toU: target, rarity: _rar,
    _onHit: function(){
      if(!hit || !target.alive) return;
      const _cm = (typeof calcCritMult === 'function') ? calcCritMult(_rar, _aRar) : 1.5;
      const r = _resolveSingleAttack({
        ammoId: _aId, ammoRarity: _aRar, weaponRarity: _rar,
        penMM: _penMM, fallbackDmg: _baseDmg
      }, target);
      target.hp = Math.max(0, target.hp - r.hpLost);
      target.armor = Math.max(0, (target.armor || 0) - r.armorLost);
      const crit = r.crit;
      const dmg = Math.round(_baseDmg * (crit ? _cm : 1));
      const shown = r.totalShown;
      damageTexts.push({ x: target.x, y: target.y - CHAR_PX - 18, text: '-' + shown + (crit ? '!' : ''), crit: crit, isEnemy: true, startTime: Date.now() });
      const _hurtAt = performance.now();
      target._hurtStart = _hurtAt;
      target._hurtUntil = _hurtAt + 180;
      target.animName = 'hurt'; target.animFrame = 0;
      const _tg = target;
      setTimeout(function(){
        if(_tg.alive && _tg.animName === 'hurt'){ _tg.animName = 'idle'; _tg.animFrame = 0; }
      }, 180);
      if(target.hp <= 0){
        target.alive = false;
        target.animName = 'idle'; target.animFrame = 0;
      }
      const _rpgWX = (typeof target.worldX === 'number') ? target.worldX : 0;
      const _nearbyList = [];
      for(const g of guardUnits){
        if(g === target) continue;
        if(!g.alive) continue;
        _nearbyList.push({ target: g, worldX: (typeof g.worldX === 'number') ? g.worldX : 0 });
      }
      window._raidRpgSplash(target, _rpgWX, _nearbyList, dmg, CHAR_PX, {
        maxR: 8, ammoId: _aId,
crit: { rate: (typeof calcCritRate === 'function') ? calcCritRate(_rar, _aRar) : 0.1, mult: (typeof calcCritMult === 'function') ? calcCritMult(_rar, _aRar) : 1.5 },
        armorProviderFn: function(g){
          return function(part){
            if(part === 'head' || part === 'face'){
              const h2 = g.equipped && g.equipped.head;
              return h2 ? armorMMForSlot(h2, part) : 0;
            }
            if(part === 'top'){
              const t3 = g.equipped && g.equipped.top;
              return t3 ? armorMMForSlot(t3, 'top') : 0;
            }
            return 0;
          };
        },
        onHit: function(g, hpLost, armorLost){
          const _sShown = hpLost > 0 ? hpLost : armorLost;
          if(_sShown > 0){
            damageTexts.push({ x: g.x, y: g.y - CHAR_PX - 18, text: '-' + _sShown, crit: false, isEnemy: true, startTime: Date.now() });
          }
          if(g.hp <= 0){
            g.alive = false;
            g.animName = 'idle'; g.animFrame = 0;
            if(g.srv){
              g.srv.hp = 0;
              g.srv.injuredUntil = Date.now() + 4 * 3600 * 1000;
              g.srv._injuredDown = true;
            }
          }
        }
      });
    }
  });
  if(!window._raidTracers) window._raidTracers = [];
  window._raidTracers.push({
    sx: sx, sy: sy, tx: tx, ty: ty,
    born: performance.now(), dur: _rpgDurMs,
    color: (typeof window._rarityBulletColor === 'function') ? window._rarityBulletColor(_rar) : '#ff6060',
    hit: hit
  });
  if(window.MuzzleFX) window.MuzzleFX.spawn(sx, sy, 1.2, true, 'raid');
}
/* ===== rev-raid-rpg-miss-burst: 射失落地破片（與探索對齊）=====
   原 raid 射失只推 MISS 文字、零傷害；探索 _rpgGroundBurst 有破片實傷。
   此處复用 raid 既有 _raidRpgSplash（直擊已在用同一條），落點高度指定 0，
   不新增平行結算。落點世界 x 由螢幕 px 反算：px = wrapW/2 + worldX × px-per-meter。 */
function _raidRpgGroundBurst(b){
  if(!b || !b.fromU) return;
  var _eM = b.fromU;
  var _ldM = (typeof window._enemyRpgLoadout === 'function') ? window._enemyRpgLoadout(_eM) : null;
  var _aM = (_ldM && _ldM.a) || _eM.rpgAmmoId || null;
  if(!_aM || typeof AMMO === 'undefined' || !AMMO[_aM]) return;
  var _aDefM = AMMO[_aM];
  var _rarM = b.rarity || _eM.rpgRarity || _eM.rarity || '一般';
  var _aRarM = _aDefM.rarity || '一般';
  var _wxM = (b.tx - wrapW * 0.5) / _RAID_PX_PER_M;
  var _nearM = [];
  for(var _giM = 0; _giM < guardUnits.length; _giM++){
    var _gM = guardUnits[_giM];
    if(!_gM || !_gM.alive) continue;
    _nearM.push({ target:_gM, worldX:(typeof _gM.worldX === 'number' ? _gM.worldX : 0) });
  }
  if(!_nearM.length) return;
  if(typeof window._raidRpgSplash !== 'function') return;
  window._raidRpgSplash({ worldX:_wxM }, _wxM, _nearM, 0, CHAR_PX, {
    maxR: 8, ammoId: _aM, hitY: 0,
    crit: { rate:(typeof calcCritRate === 'function' ? calcCritRate(_rarM,_aRarM) : 0.1),
            mult:(typeof calcCritMult === 'function' ? calcCritMult(_rarM,_aRarM) : 1.5) },
    armorProviderFn: function(g){
      return function(part){
        if(part === 'head' || part === 'face'){ var _hM = g.equipped && g.equipped.head; return _hM ? armorMMForSlot(_hM, part) : 0; }
        if(part === 'top'){ var _tM = g.equipped && g.equipped.top; return _tM ? armorMMForSlot(_tM, 'top') : 0; }
        return 0;
      };
    },
    onHit: function(g, hpLost, armorLost){
      var _shownM = hpLost > 0 ? hpLost : armorLost;
      if(_shownM > 0) damageTexts.push({ x:g.x, y:g.y - CHAR_PX - 18, text:'-' + _shownM, crit:false, isEnemy:true, startTime:Date.now() });
      if(g.hp <= 0){
        g.alive = false;
        g._deathStart = performance.now();
        if(g.srv){ g.srv.hp = 0; g.srv.injuredUntil = Date.now() + 4 * 3600 * 1000; g.srv._injuredDown = true; }
      }
    }
  });
}
function updateBullets(dt){
/* rev-unify: 槍彈在統一武器核心，這裡每幀推進；RPG 仍走下方 bullets 陣列 */
if(typeof window._tickWeaponBullets === "function" && typeof window._raidWpProxy === "function"){
if(!raidOwner.tracers) raidOwner.tracers = [];
var _wpT = [];
for(var _gi = 0; _gi < guardUnits.length; _gi++){ _wpT.push(window._raidWpProxy(guardUnits[_gi])); }
for(var _ei = 0; _ei < enemyUnits.length; _ei++){ _wpT.push(window._raidWpProxy(enemyUnits[_ei])); }
window._tickWeaponBullets(raidOwner, dt, _wpT);
raidOwner.tracers.length = 0;
}
      const nowMs = performance.now();
      for(let i = bullets.length - 1; i >= 0; i--){
        const b = bullets[i];
        const _prevT = (typeof b.t === 'number') ? b.t : 0;
        b.t = (nowMs - b.startTime) / b.duration;
        if(b.t >= 1){
          b.x = b.tx; b.y = b.ty;
          /* rev-fix-raid-rpg-fx: 后院 RPG 命中点生成独立特效（用 isRPG 判据） */
          if(b.isRPG && typeof window._spawnRPGImpactFx === 'function'){
            var _rR = 1.2 * _RAID_PX_PER_M;
            window._spawnRPGImpactFx(raidOwner, b.tx, b.ty, _rR);
          }
          if(b.isRPG && !b.hit) _raidRpgGroundBurst(b);
          onBulletHit(b);
          bullets.splice(i, 1);
          continue;
        }
        /* rev-fix-raid-rpg-trail: 后院 RPG 尾烟（与探索 _tickBullets 一致）
         * 按本帧飞过的距离插值生成粒子，300 步/单位，不按帧计数 */
        if(b.isRPG){
          const _startT = Math.max(0, _prevT);
          const _endT = Math.min(1, b.t);
          const _span = _endT - _startT;
          if(_span > 0){
            const _steps = Math.max(1, Math.ceil(_span * 300));
            for(let _k = 0; _k < _steps; _k++){
              const _kt = _startT + _span * (_k / _steps);
              const _bx = b.sx + (b.tx - b.sx) * _kt;
              const _by = b.sy + (b.ty - b.sy) * _kt;
              raidRpgSmoke.push({ x: _bx, y: _by, age: 0, size: 0.12 + Math.random() * 0.06 });
            }
          }
        }
        b.x = b.sx + (b.tx - b.sx) * b.t;
        b.y = b.sy + (b.ty - b.sy) * b.t;
      }
      /* rev-fix-raid-rpg-trail: 尾烟衰老与清理（1.2s 生命周期，与探索一致） */
      for(let k = raidRpgSmoke.length - 1; k >= 0; k--){
        raidRpgSmoke[k].age += dt;
        if(raidRpgSmoke[k].age > 1.2) raidRpgSmoke.splice(k, 1);
      }
    }

    function onBulletHit(b){
/* rev-unify: 部位由統一武器核心幾何判定傳入（b._part）；
   舊路徑（RPG 等仍在 bullets 陣列）退回 impactWY 高度換算 */
var _raidPart = (typeof b._part === "string" && b._part) ? b._part : "top";
if(!b._part){
try{
var _tR = b && b.toU;
if(_tR && typeof b.impactWY === "number" && typeof window._partFromYRatio === "function"){
var _abR = (typeof window._getTargetAABB === "function") ? window._getTargetAABB(_tR) : null;
var _hR = (_abR && _abR.height > 0) ? _abR.height : 1.7;
_raidPart = window._partFromYRatio(b.impactWY / _hR);
}
}catch(e){}
}
      const toU = b.toU;
      if(!toU || !toU.alive){
        /* [v207] 目標已死，靜默丟棄子彈，防止鞭屍 */
        return;
      }
      if(!b.hit){
        damageTexts.push({ x: toU.x, y: toU.y - CHAR_PX - 18, text: 'MISS', crit: false, isEnemy: b.isEnemy, startTime: Date.now() });
        return;
      }
      /* rev-fix-attack-unify: 調用 _resolveSingleAttack 統一結算 */
      let atkInfo;
      /* rev-atk-override: 呼叫端可顯式給定結算參數。RPG 的彈頭／穿深與發射者
         步槍彈藥不同，不能讀 fromU.ammoId。未提供者行為不變。 */
      if(b._atk){ atkInfo = b._atk; }
      else if(b.fromU.isGuard){
        atkInfo = {
          ammoId: b.fromU.ammoId,
          ammoRarity: b.fromU.ammoRarity,
          weaponRarity: b.fromU.weaponRarity,
          penMM: (b.fromU.ammoId && AMMO[b.fromU.ammoId]) ? (AMMO[b.fromU.ammoId].penMM || 0) : (b.fromU.weaponDef.penMM || 0),
          fallbackDmg: 20
        };
      } else {
        atkInfo = {
          ammoId: b.fromU.ammoId,
          ammoRarity: (b.fromU.ammoId && AMMO[b.fromU.ammoId]) ? AMMO[b.fromU.ammoId].rarity : '一般',
          weaponRarity: b.fromU.rarity || '一般',
          penMM: b.fromU.pen || 0,
          fallbackDmg: b.fromU.dmg || 10
        };
      }
      const r = _resolveSingleAttack(atkInfo, toU, { part: _raidPart });
      toU.hp = Math.max(0, toU.hp - r.hpLost);
      toU.armor = Math.max(0, (toU.armor || 0) - r.armorLost);
      const shown = r.totalShown;
      b.fromU.dmgDone = (b.fromU.dmgDone || 0) + shown;
      if(b.fromU.isGuard && b.fromU.srv) servantAddExp(b.fromU.srv, 2);
      if(typeof _spawnHitSpark === 'function'){
        /* rev-fix-spark-color-v2: 颜色规则集中在 _spawnHitSpark，只传 cls（击穿 '' / 未击穿 'armor'） */
        _spawnHitSpark(raidOwner, toU.x, toU.y - CHAR_PX * 0.5, r.crit, r.hpLost > 0 ? '' : 'armor');
      }
      /* rev-fix-anim-state-unified: 受伤时长从 GAME_ANIMS 计算，同时设两套时间戳 */
      const _hurtAnimDef = (typeof GAME_ANIMS !== 'undefined' && GAME_ANIMS.hurt) ? GAME_ANIMS.hurt : null;
      const _hurtDurVal = _hurtAnimDef ? Math.round(_hurtAnimDef.frameCount / _hurtAnimDef.fps * 1000) : 180;
      toU._hurtStart = performance.now();
      toU._hurtUntil = toU._hurtStart + _hurtDurVal;
      damageTexts.push({ x: toU.x, y: toU.y - CHAR_PX - 18, text: '-' + shown + (r.crit ? '!' : ''), crit: r.crit, isEnemy: b.isEnemy, startTime: Date.now() });
      if(toU.hp <= 0){
        toU.alive = false;
        // [v208] 移除 animName = 'idle' 的強制覆蓋，保留死亡動畫狀態機
        toU._deathStart = performance.now();
        damageTexts.push({ x: toU.x, y: toU.y - CHAR_PX - 30, text: b.isEnemy ? '☠' : '✖', crit: false, isEnemy: b.isEnemy, startTime: Date.now() });
        /* rev-fix-raid-kill-vs-down: 守卫击杀敌人 →「擊殺」，敌人击杀守卫 →「被 X 用 Y 擊倒」 */
        if(window._raidActiveBattleEntry && b.fromU && b.toU){
          var _fromHtml, _wHtml, _toHtml, _logText;
          if(b.fromU.isGuard){
            _fromHtml = '<span class="r-' + ((b.fromU.srv && b.fromU.srv.rarity) || '一般') + '">' + b.fromU.name + '</span>';
            _wHtml = '<span class="' + (typeof rarityClass === 'function' ? rarityClass(b.fromU.weaponRarity || '一般') : 'r-一般') + '">' + ((b.fromU.weaponDef && b.fromU.weaponDef.name) || '武器') + '</span>';
            _toHtml = '<b class="r-' + (b.toU.rarity || '一般') + '">' + b.toU.name + '</b>';
            _logText = _fromHtml + ' 用 ' + _wHtml + ' 擊殺 ' + _toHtml;
          } else {
            _fromHtml = '<span class="r-' + (b.fromU.rarity || '一般') + '">' + b.fromU.name + '</span>';
            _wHtml = '<span class="r-' + (b.fromU.rarity || '一般') + '">' + ((b.fromU.weaponId && WEAPONS[b.fromU.weaponId] && WEAPONS[b.fromU.weaponId].name) || '武器') + '</span>';
            _toHtml = '<b class="r-' + ((b.toU.srv && b.toU.srv.rarity) || '一般') + '">' + b.toU.name + '</b>';
            if(b.toU.isGuard){
              _logText = _toHtml + ' 被 ' + _fromHtml + ' 用 ' + _wHtml + ' <span class="lose">擊倒</span>';
            } else {
              _logText = _fromHtml + ' 用 ' + _wHtml + ' 擊殺 ' + _toHtml;
            }
          }
          window._raidActiveBattleEntry.kills.push({ t: Date.now(), html: _logText });
          if(typeof window._gardenTrimBattleEntryLog === 'function') window._gardenTrimBattleEntryLog(window._raidActiveBattleEntry);
          /* rev-fix-raid-realtime-log: 實時刷新日誌欄 */
          if(typeof _gardenRefreshBattleLogNow === 'function') _gardenRefreshBattleLogNow();
        }
        /* rev-fix-raid-guard-injured: 守衛被擊殺 → 重傷 4h */
        if(toU.isGuard && toU.srv){
          toU.srv.hp = 0;
          toU.srv.injuredUntil = Date.now() + 4 * 3600 * 1000;
          toU.srv._injuredDown = true;
        }
        /* rev-fix-corpse-timing: 敵人屍體移入獨立數組，不計時 */
        if(!toU.isGuard){
          corpses.push({ x: toU.x, y: toU.y, id: toU.id, animStart: Date.now(), fadeStartAt: 0, fadeDuration: 1000, unit: toU });
          const _idx = enemyUnits.indexOf(toU);
          if(_idx >= 0) enemyUnits.splice(_idx, 1);
        }
      }
    }

    function triggerSurrender(){
      window._raidSurrenderWorkers = true;
      addLog('🚩 工作僕人投降', 'lose');
      /* rev-fix-guard-corpse-in-raid: 不删除死亡守卫的 actor，保留尸体 */
      /* rev-fix-raid-no-force-end: 移除 8 秒強制結束 */
    }

    function startDestroyPhase(){
      triggerSurrender();
      const plots = _gardenGetPlots();
      for(const e of enemyUnits){
        if(e.gone) continue;
        if(!e.alive){ e.gone = true; e.state = 'dead_before_destroy'; continue; }
      }
      const alive = enemyUnits.filter(function(e){ return e.alive && !e.gone; });
      const candidates = [];
      for(let i = 0; i < plots.length; i++){
        const p = plots[i];
        if(!p || !p.type) continue;
        if(p.broken) continue;
        candidates.push(i);
      }
      const _PXPM = _RAID_PX_PER_M;
      let _ci = 0;
      for(const e of alive){
        e.state = 'walk_to_field';
        if(candidates.length){
          const idx = candidates[_ci % candidates.length];
          _ci++;
          e.targetFieldIdx = idx;
          const plotEl = grid.querySelector('.gp-plot[data-idx="' + idx + '"]');
          if(plotEl){
            const pr = plotEl.getBoundingClientRect();
            /* rev-fix-raid-destroy-worldx: 用 worldX 而非像素 */
            e.targetX = pr.left - wrapRect.left + pr.width / 2;
            e.targetY = pr.top - wrapRect.top + pr.height - 4;
            e.targetWorldX = ((pr.left - wrapRect.left + pr.width / 2) - wrapW / 2) / _PXPM;
          } else {
            e.state = 'running_away';
            e.targetWorldX = null;
            e.targetX = wrapW + 200;
            e.targetY = e.y;
          }
        } else {
          e.state = 'running_away';
          e.targetWorldX = null;
          e.targetX = wrapW + 200;
          e.targetY = e.y;
        }
      }
      addLog('⚔️ 敵人開始破壞田地', 'kill');
    }

    function tickDestroyPhase(now, dt){
      const liveEnemies = enemyUnits.filter(function(e){ return !e.gone; });
      if(!liveEnemies.length){
        if(battleState === 'destroying'){
          battleState = 'ending';
          setTimeout(function(){ endBattle(false); }, 400);
        }
        return;
      }
      const _PXPM = _RAID_PX_PER_M;
      const _walkSpeedM = 1.4;
      for(const e of liveEnemies){
        if(e.state === 'walk_to_field'){
          if(typeof e.targetWorldX !== 'number'){
            /* 無格子 → 跑走 */
            e.state = 'running_away';
            e.targetX = wrapW + 200;
            e.targetY = e.y;
            continue;
          }
          const _dxWX = e.targetWorldX - e.worldX;
          /* rev-fix-raid-destroy-worldx: 用 worldX 移動 */
          if(Math.abs(_dxWX) < 0.3){
            e.worldX = e.targetWorldX;
            e.x = wrapW * 0.5 + e.worldX * _PXPM;
            e.y = e.targetY;
            e.state = 'destroying';
            e.destroyUntil = now + 2000;
            e.animName = 'idle'; e.animFrame = 0; e.animNext = 0;
            addLog(e.name + ' 開始破壞田地', 'kill');
          } else {
            const _stepM = Math.min(Math.abs(_dxWX), _walkSpeedM * dt);
            e.worldX += Math.sign(_dxWX) * _stepM;
            e.x = wrapW * 0.5 + e.worldX * _PXPM;
            /* y 也慢慢走向目標 */
            const _dy = e.targetY - e.y;
            if(Math.abs(_dy) > 0.5) e.y += Math.sign(_dy) * Math.min(Math.abs(_dy), 180 * dt);
            e.animName = 'walk';
          }
        } else if(e.state === 'destroying'){
          if(now >= e.destroyUntil){
            if(e.targetFieldIdx >= 0){
              const plots = _gardenGetPlots();
              const plot = plots[e.targetFieldIdx];
              if(plot && !plot.broken){
                plot.broken = true;
                if(plot.crop) plot.crop = null;
                brokenPlots.push(e.targetFieldIdx);
                addLog(((GARDEN_PLOT_TYPES[plot.type] || {}).name || '設施') + ' 被破壞', 'kill');
              }
            }
            e.state = 'running_away';
            e.targetX = wrapW + 200;
            e.targetY = e.y;
          }
        } else if(e.state === 'running_away'){
          const dx = e.targetX - e.x;
          const d = Math.abs(dx);
          if(d < 6){
            e.gone = true;
            e.alive = false;
          } else {
            /* rev-fix-spd-undef: spd 未定義 → 用 180 * dt */
            e.x += Math.sign(dx) * Math.min(d, 180 * dt * 1.6);
            e.animName = 'walk';
          }
        }
      }
    }

    function tickCombat(now, dt){
      updateBullets(dt);
      if(battleState === 'combat'){
        for(const g of guardUnits){
          if(!g.alive) continue;
          if(now < g.nextFireAt) continue;
          const _guardRangeM = (typeof _rangeOfWeaponDef === 'function' ? _rangeOfWeaponDef(g.weaponDef) : 15);
          const _gWX = (typeof g.worldX === 'number') ? g.worldX : 0;
          /* rev-fix-raid-detect: 已發現 + 射程內 */
          const alive = enemyUnits.filter(function(e){
            if(!e.alive) return false;
            const _eWX = (typeof e.worldX === 'number') ? e.worldX : 0;
            return window.canEngage(_guardRangeM, e, Math.abs(_eWX - _gWX));
          });
          if(!alive.length) continue;
          let target = null;
          const _rpgTargets = alive.filter(function(e){ return e.hasRPG && e.rpgAmmo > 0; });
          if(_rpgTargets.length){
            _rpgTargets.sort(function(a, b){ return Math.abs(a.worldX - _gWX) - Math.abs(b.worldX - _gWX); });
            target = _rpgTargets[0];
          } else {
            alive.sort(function(a, b){ return Math.abs(a.worldX - _gWX) - Math.abs(b.worldX - _gWX); });
            target = alive[0];
          }
          window._unitSetAttackTarget(g,target);
          if(!_unitAimReady(g,_unitAutoAimPoint(g,target,g.weaponId),now)){g.nextFireAt=now;continue;}
          const _gCap = (typeof _skillPointCap === 'function') ? _skillPointCap(g.weaponDef, target, g) : 0;
          if(typeof _skillFireGate === 'function' && !_skillFireGate(g, _gCap, now)){
            g.nextFireAt = (g._chainLast || 0) + (g._chainResetMs || 600);
            continue;
          }
          if(g.ammoId){
            if(g._reloadEnd && now < g._reloadEnd) continue;
            if(!g._magazine) g._magazine = { inMag: 0 };
            if(g._magazine.inMag <= 0){
              const _remaining = g.ammoBudget - g.ammoUsed;
              if(_remaining <= 0) continue;
              const _fill = Math.min(g.magCap, _remaining);
              g._magazine.inMag = _fill;
              g._reloadEnd = now + 1000;
              g._reloadStart = now;
              continue;
            }
            g._magazine.inMag--;
            g.ammoUsed++;
          }
          const _gMode = (typeof _getFireChainMode === 'function') ? _getFireChainMode(g, now) : '點射';
          const _gHitRate = (typeof servantHitRate === 'function')
            ? servantHitRate(g.srv)
            : (g.hitRate || 20);
          spawnBullet(g, target, _gHitRate, false);
          if(_gCap && (g._chainShots || 0) >= _gCap) g.nextFireAt = (g._chainLast || 0) + (g._chainResetMs || 600);
          else g.nextFireAt = now + Math.max(120, 60000 / g.rpm);
        }
        for(const e of enemyUnits){
          if(!e.alive) continue;
          if(now < e.nextFireAt) continue;
          const _eWX = (typeof e.worldX === 'number') ? e.worldX : 0;
          /* rev-fix-raid-detect: 敵人先發現守衛（40 米） */
          const _detectDistE = (typeof GARDEN_GUARD_DETECTABLE_R !== 'undefined') ? GARDEN_GUARD_DETECTABLE_R : 40;
          const _detected = guardUnits.filter(function(g){
            if(!g.alive) return false;
            const _gWX = (typeof g.worldX === 'number') ? g.worldX : 0;
            return Math.abs(_gWX - _eWX) <= _detectDistE;
          });
          if(!_detected.length) continue;
          if(e.hasRPG && e.rpgAmmo > 0){
            const _RPG_RANGE = (typeof RPG_COMBAT_RANGE !== 'undefined') ? RPG_COMBAT_RANGE : 150;
            const _rpgInRange = guardUnits.filter(function(g){
              if(!g.alive) return false;
              const _gWX = (typeof g.worldX === 'number') ? g.worldX : 0;
              return window.canEngage(_RPG_RANGE, g, Math.abs(_gWX - _eWX));
            });
            if(_rpgInRange.length){
              const target = _rpgInRange[0];
              window._unitSetAttackTarget(e,target);
              if(!_unitAimReady(e,_unitAutoAimPoint(e,target,e.weaponId),now)){e.nextFireAt=now;continue;}
              e.rpgAmmo--;
              _rpgInRange.sort(function(a, b){ return Math.abs(a.worldX - _eWX) - Math.abs(b.worldX - _eWX); });
              _raidEnemyFireRPG(e, target, now);
              e.nextFireAt = now + 5000;
              continue;
            }
          }
          /* rev-fix-enemy-3mags: 弹药检查 + 换弹 + 切武器 */
          var _eFireRes = (typeof _enemyTryFire === 'function') ? _enemyTryFire(e, now) : null;
          if(!_eFireRes || !_eFireRes.ok) continue;
          var _curW = _eFireRes.weapon;
if(_curW && _curW.id){ e.weaponId = _curW.id; e.ammoId = _curW.ammoId || null; e.weaponDef = (typeof WEAPONS !== 'undefined') ? WEAPONS[_curW.id] : null; }
          if(!_curW) continue;
          if(_eFireRes.melee){
            /* rev-melee-geom: 與探索同一條幾何（09 _meleeStrike）。
               舊版固定 0.55×MODE_ACCURACY 機率、且完全無射程閘門 ——
               敵人可對 40m 外的守衛揮刀。此處補閘門並改幾何判定。 */
            var _mDef = (typeof WEAPONS !== 'undefined' && _curW.id) ? WEAPONS[_curW.id] : null;
            if(!_mDef) continue;
            var _mTargets = guardUnits.filter(function(g){ return g.alive; });
            _mTargets.sort(function(a, b){ return Math.abs(a.worldX - _eWX) - Math.abs(b.worldX - _eWX); });
            var _mT = _mTargets[0] || null;
            window._unitSetAttackTarget(e, _mT);
            var _mRng = (typeof _rangeOfWeaponDef === 'function') ? _rangeOfWeaponDef(_mDef) : 0.75;
            var _msM = (_mT && Math.abs(_mT.worldX - _eWX) <= _mRng && typeof window._meleeStrike === 'function')
              ? window._meleeStrike(e.worldX, _mT, { weaponId:_curW.id, weaponType:'近戰', hr:55, range:_mRng })
              : null;
            if(_msM){
              const _mdmg = Math.round((_mDef.dmg || 25) * ((typeof RARITY_MULT !== 'undefined' && RARITY_MULT[e.rarity]) || 1));
              const _mpen = _mDef.penMM || 3;
              var _mProxy = { hp: _mT.hp, armor: _mT.armor || 0 };
              var _ctxM = window._hitCtx;
              window._hitCtx = { target:_mProxy, part:_msM.part, face:_msM.face, x:_msM.x, y:_msM.y, z:_msM.z, isDirect:true, melee:true };
              var _mRes;
              try {
                _mRes = applyDamage(_mProxy, _mdmg, _mpen, {
                  part: _msM.part,
                  armorProvider: function(part){
                    if(part === 'head' || part === 'face'){ const h2 = _mT.equipped && _mT.equipped.head; return h2 ? armorMMForSlot(h2, part) : 0; }
                    if(part === 'top'){ const t3 = _mT.equipped && _mT.equipped.top; return t3 ? armorMMForSlot(t3, 'top') : 0; }
                    return 0;
                  }
                });
              } finally { window._hitCtx = _ctxM; }
              _mT.hp = _mProxy.hp;
              if(_mT.armor !== undefined) _mT.armor = _mProxy.armor;
              var _mShown = _mRes.hpLost > 0 ? _mRes.hpLost : _mRes.armorLost;
              if(_mShown > 0){
                damageTexts.push({ x: _mT.x, y: _mT.y - CHAR_PX - 18, text: '-' + _mShown, crit: false, isEnemy: true, startTime: Date.now() });
              }
              if(_mT.hp <= 0){
                _mT.alive = false;
                if(_mT.srv){ _mT.srv.hp = 0; _mT.srv.injuredUntil = Date.now() + 4 * 3600 * 1000; _mT.srv._injuredDown = true; }
              }
            }
            e.animName = 'walk';
            e.nextFireAt = now + Math.max(500, 60000 / (_mDef.rpm || 120));
            continue;
          }
          const _eWeaponDef = (typeof WEAPONS !== 'undefined' && _curW.id) ? WEAPONS[_curW.id] : null;
          const _enemyRangeM = (typeof _rangeOfWeaponDef === 'function' && _eWeaponDef) ? _rangeOfWeaponDef(_eWeaponDef) : 15;
          const alive = guardUnits.filter(function(g){
            if(!g.alive) return false;
            const _gWX = (typeof g.worldX === 'number') ? g.worldX : 0;
            return window.canEngage(_enemyRangeM, g, Math.abs(_gWX - _eWX));
          });
          if(!alive.length) continue;
          alive.sort(function(a, b){ return Math.abs(a.worldX - _eWX) - Math.abs(b.worldX - _eWX); });
          const target = alive[0];
          window._unitSetAttackTarget(e,target);
          if(!_unitAimReady(e,_unitAutoAimPoint(e,target,e.weaponId),now)){e.nextFireAt=now;continue;}
          const _effMode = _getFireChainMode(e);
          const _hb = 0.55;
          /* rev-hr-pure-raid: 同上，模式係數不再於此乘。 */
const hc = _hb;
          spawnBullet(e, target, hc * 100, true);
          e.nextFireAt = now + Math.max(200, 60000 / e.rpm);
        }
        if(!enemiesAlive()){
          battleState = 'ending';
          /* rev-fix-raid-remove-noise: 防禦成功日誌移除（總結行已顯示） */
          /* rev-fix-corpse-timing: 延時 4000ms，讓 3 秒停留 + 1 秒淡出完整播放 */
          setTimeout(function(){ endBattle(true); }, 4000);
          return;
        }
        if(!guardsAlive()){
          battleState = 'destroying';
          addLog('💀 後院失守', 'lose');
          startDestroyPhase();
          return;
        }
      } else if(battleState === 'destroying'){
        tickDestroyPhase(now, dt);
      }
    }

    function endBattle(win){
      if(battleState === 'ended') return;
      battleState = 'ended';
      window._raidLiveActive = false;
      try { window._raidSurrenderWorkers = false; } catch(e){}
      /* rev-fix-raid-actor-cleanup: 清空守衛 actor 的 _combatUnit 引用 */
      if(typeof _gardenActors !== 'undefined' && _gardenActors){
        for(const _ga of _gardenActors){ _ga._combatUnit = null; }
      }
      try {
        if(typeof _gardenActors !== 'undefined' && _gardenActors.length){
          for(const a of _gardenActors){ if(a.state === 'surrender') a.state = 'idle'; }
        }
      } catch(e){}
      try {
        var _ovs = document.querySelectorAll('#raid-overlay');
        for(var _oi = 0; _oi < _ovs.length; _oi++){ try{ _ovs[_oi].remove(); }catch(_e){} }
        var _bbs = document.querySelectorAll('#raid-enemy-bubbles');
        for(var _bi = 0; _bi < _bbs.length; _bi++){ try{ _bbs[_bi].remove(); }catch(_e){} }
      } catch(e){ console.warn('[endBattle remove ov]', e); }
      try {
        const sim = { log: logEntries, guards: guardUnits, enemies: enemyUnits, win: win, rounds: 1, brokenPlots: brokenPlots.slice(), initialEnemyCount: _initialEnemyCount };
        _gardenRaidApplyResult(sim, region);
      } catch(e){ console.warn('[raid apply]', e); }
      try { _gardenActiveTab = 'log'; } catch(e){}
      try { if(typeof renderGardenTabs === 'function') renderGardenTabs(); } catch(e){}
      /* rev-fix-raid-double-render: renderGardenContent/Grid 已由 _gardenRaidApplyResult 内部调用，此处不重复 */
      try { if(typeof _gardenStartActorLoop === 'function') _gardenStartActorLoop(); } catch(e){ console.warn('[start actor loop]', e); }
      try { if(typeof _gardenStartActorCanvasLoop === 'function') _gardenStartActorCanvasLoop(); } catch(e){ console.warn('[start actor canvas]', e); }
      setTimeout(function(){
        try { if(typeof _gardenSyncActors === 'function') _gardenSyncActors(); } catch(e){}
        try {
          var _acs = document.querySelectorAll('#gp-actor-canvas');
          for(var _ai = 0; _ai < _acs.length; _ai++){
            var _ac = _acs[_ai];
            var _c2 = _ac.getContext('2d');
            if(_c2) _c2.clearRect(0, 0, _ac.width, _ac.height);
          }
        } catch(e){ console.warn('[endBattle clear actor canvas]', e); }
      }, 100);
    }

    /* rev-worldsweep: renderLoop 重寫 — 修復自由變量 sx（ReferenceError）。曳光座標一律帶 tr. 前綴。 */
function renderLoop(){
  if(!window._raidLiveActive) return;
  if(!page.querySelector('#raid-overlay')) return;
  var nowP = performance.now();
  var dt = Math.min(0.05, (nowP - lastTickTime) / 1000);
  lastTickTime = nowP;
  tickCombat(nowP, dt);
  var nowD = Date.now();
  ctx.clearRect(0, 0, wrapW, wrapH);
  var _PX_PER_METER = _RAID_PX_PER_M;
  if(battleState === 'combat'){
    for(var ui = 0; ui < enemyUnits.length; ui++){
      var u = enemyUnits[ui];
      if(!u.alive) continue;
      if(typeof u.worldX !== 'number') continue;
      var _nearestG = null, _nearestDist = Infinity;
      for(var gi = 0; gi < guardUnits.length; gi++){
        var g = guardUnits[gi]; if(!g.alive) continue;
        var _gWX = (typeof g.worldX === 'number') ? g.worldX : 0;
        var _d = Math.abs(_gWX - u.worldX);
        if(_d < _nearestDist){ _nearestDist = _d; _nearestG = g; }
      }
      var _isMoving = false; u._vx = 0;
      if(_nearestG){
        var _eWeaponDef = (typeof WEAPONS !== 'undefined' && u.weaponId) ? WEAPONS[u.weaponId] : null;
        var _uRange = (typeof _rangeOfWeaponDef === 'function' && _eWeaponDef) ? _rangeOfWeaponDef(_eWeaponDef) : 15;
        var _detectDist = (typeof GARDEN_GUARD_DETECTABLE_R !== 'undefined') ? GARDEN_GUARD_DETECTABLE_R : 40;
        if(_nearestDist > _detectDist || _nearestDist > _uRange){
          var _gWX2 = (typeof _nearestG.worldX === 'number') ? _nearestG.worldX : 0;
          var _dir = _gWX2 > u.worldX ? 1 : -1;
          var _spdU = (u.walkSpeed || 1.4);
          u.worldX += _dir * _spdU * dt; u._vx = _dir * _spdU; _isMoving = true;
        }
      }
      u.x = wrapW * 0.5 + u.worldX * _PX_PER_METER;
      var _isActionAnim = (u.animName === 'fire_primary' || u.animName === 'fire_secondary' || u.animName === 'hurt' || u.animName === 'death');
      if(!_isActionAnim) u.animName = _isMoving ? 'walk' : 'idle';
    }
  }
  for(var di = damageTexts.length - 1; di >= 0; di--){
    if(nowD - damageTexts[di].startTime > MAX_DMG_AGE) damageTexts.splice(di, 1);
  }
  var _corpses = (typeof corpses !== 'undefined') ? corpses : [];
  if(_corpses.length > 0 && enemyUnits.length === 0){
    for(var ci0 = 0; ci0 < _corpses.length; ci0++){ if(_corpses[ci0].fadeStartAt === 0) _corpses[ci0].fadeStartAt = nowD + 3000; }
  }
  for(var ci = _corpses.length - 1; ci >= 0; ci--){
    var cc = _corpses[ci], _alpha = 1;
    if(cc.fadeStartAt > 0){ var _age = nowD - cc.fadeStartAt; if(_age > 0) _alpha = Math.max(0, 1 - _age / cc.fadeDuration);
      if(_alpha <= 0){ _corpses.splice(ci, 1); continue; } }
    var _deathAnim = (typeof GAME_ANIMS !== 'undefined' && GAME_ANIMS.dead) ? GAME_ANIMS.dead : null;
var _fps = _deathAnim ? _deathAnim.fps : 12, _frameCount = _deathAnim ? _deathAnim.frameCount : 12;
    var _elapsed = (nowD - cc.animStart) / 1000;
    var _fi = Math.min(_frameCount - 1, Math.floor(_elapsed * _fps));
    ctx.save(); ctx.globalAlpha = _alpha;
    window._pmCorpseAt(ctx, cc.x, cc.y, SCALE, cc.id, _fi, cc.unit);
    ctx.restore();
  }
  for(var ei = 0; ei < enemyUnits.length; ei++) drawUnit(enemyUnits[ei], nowP);
  var _smoke = (typeof raidRpgSmoke !== 'undefined') ? raidRpgSmoke : [];
  if(_smoke.length){
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for(var si = 0; si < _smoke.length; si++){
      var s = _smoke[si]; var sa = 1 - s.age / 1.2; if(sa <= 0) continue;
      var sr = s.size * _RAID_PX_PER_M * (1 + s.age * 1.5);
      ctx.globalAlpha = sa * 0.15;
      var sg = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, sr);
      sg.addColorStop(0, 'rgba(230,230,235,0.9)'); sg.addColorStop(0.6, 'rgba(200,200,210,0.2)'); sg.addColorStop(1, 'rgba(180,180,190,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(s.x, s.y, sr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  if(window.MuzzleFX){ window.MuzzleFX.update(dt); window.MuzzleFX.render(ctx, 'raid'); }
  var _owner = (typeof raidOwner !== 'undefined') ? raidOwner : null;
  if(_owner && typeof _tickBattleFX === 'function') _tickBattleFX(_owner, dt);
  if(_owner && typeof _renderBattleFX === 'function') _renderBattleFX(ctx, _owner);
  for(var bi = 0; bi < bullets.length; bi++){ if(!bullets[bi].isFast) drawBullet(bullets[bi]); }
  if (window._raidTracers) {
     const _trNow = performance.now();
     for (let i = window._raidTracers.length - 1; i >= 0; i--) {
       const tr = window._raidTracers[i];
       const age = _trNow - tr.born;
       if (age >= tr.dur) { window._raidTracers.splice(i, 1); continue; }
       const alpha = (1 - age / tr.dur) * (tr.hit ? 0.95 : 0.65);
       const grad = ctx.createLinearGradient(tr.sx, tr.sy, tr.tx, tr.ty);
       grad.addColorStop(0, (typeof _hexToRgba === 'function') ? _hexToRgba(tr.color, 0) : 'rgba(255,255,255,0)');
       grad.addColorStop(0.5, (typeof _hexToRgba === 'function') ? _hexToRgba(tr.color, alpha * 0.5) : 'rgba(255,255,255,' + (alpha * 0.5) + ')');
       grad.addColorStop(0.92, (typeof _hexToRgba === 'function') ? _hexToRgba(tr.color, alpha) : 'rgba(255,255,255,' + alpha + ')');
       grad.addColorStop(1, 'rgba(255,255,255,' + alpha + ')');
       ctx.strokeStyle = grad;
       ctx.lineWidth = 2.2;
       ctx.lineCap = 'round';
       ctx.beginPath();
       ctx.moveTo(tr.sx, tr.sy);
       ctx.lineTo(tr.tx, tr.ty);
       ctx.stroke();
     }
   }
  for(var dd = 0; dd < damageTexts.length; dd++) drawDamage(damageTexts[dd], nowD);
  var _bub = (typeof _enemyBubbles !== 'undefined') ? _enemyBubbles : null;
  if(_bub){
    var _bh = '';
    for(var qi = 0; qi < enemyUnits.length; qi++){
      var _be = enemyUnits[qi];
      if(!_be.alive) continue;
      if(_be.x <= wrapW - 10) continue;
      var _bd = Math.abs(_be.worldX || 0);
      var _brc = { '破舊':'#b87333', '一般':'#e0e0e0', '庫存':'#4caf50', '精品':'#2196f3', '傳奇':'#ffb300' }[_be.rarity] || '#e0e0e0';
      var _barc = Math.round(Math.max(0, _be.hp / _be.maxHp) * 360);
      var _bdt = _bd < 1 ? _bd.toFixed(1) : Math.round(_bd);
      _bh += '<div style="width:44px;height:44px;border-radius:50%;border:2px solid ' + _brc + ';background:conic-gradient(#e05252 0deg ' + _barc + 'deg, rgba(20,18,16,0.95) ' + _barc + 'deg 360deg);box-sizing:border-box;position:relative"><div style="position:absolute;inset:4px;border-radius:50%;background:rgba(14,12,10,0.95);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:bold;color:#ffb300">' + _bdt + '</div></div>';
    }
    if(_bub.innerHTML !== _bh) _bub.innerHTML = _bh;
  }
  requestAnimationFrame(renderLoop);
}

    /* rev-fix-raid-remove-noise: 戰鬥開始日誌移除（無意義） */
    requestAnimationFrame(renderLoop);
  });
}

/* rev-fix-anim-ref-unify: 暴露繪製函數為 window 別名，供其他模組調用 */
window.drawHumanSprite = _raidDrawHuman;
window.drawEnemySprite = _raidDrawEnemy;

/* ===== rev-unify:start ===== */
/* ============================================================
   rev-unify: 後院接入統一武器核心所需的兩個轉接件。
   _raidWpProxy: 後院單位的 y 是螢幕 px，引擎需要世界米（腳底 0）。
   用同一個常駐 proxy（hp / worldX 用 getter 保持同步），
   避免每幀建新物件造成 b.target 身分不一致。
   isGuard -> 引擎陣營過濾視為我方；其餘視為敵方。
   ============================================================ */
window._raidWpProxy = function(u){
  if(!u) return null;
  if(u._wpProxy) return u._wpProxy;
  u._wpProxy = {
    isGuard: !!u.isGuard,
    isPlayer: false,
    isPassenger: false,
    y: 0,
    _raidUnit: u,
    get hp(){ return u.hp; },
    get armor(){ return u.armor || 0; },
    get worldX(){ return (typeof u.worldX === "number") ? u.worldX : 0; }
  };
  return u._wpProxy;
};

/* RPG 濺射：帶真實爆點 _hitCtx 進共用引擎，結束後還原，
   避免 stale ctx 讓下一次 _applySplashDamage 誤判為直擊。
   爆點高度 = 火箭命中點（螢幕 ty = target.y - 20）換算回米。 */
window._raidRpgSplash = function(target, wx, nearby, dmg, charPx, opts){
  var prev = window._hitCtx;
  var ppm = (typeof charPx === "number" && charPx > 0) ? (charPx / 1.7) : 33;
  window._hitCtx = {
    target: target, part: null,
    x: (typeof target.worldX === "number") ? target.worldX : wx,
    y: ((typeof opts.hitY === "number") ? opts.hitY : 20) / ppm, z: ((typeof opts.impactZ === "number") ? opts.impactZ : 0), isDirect: true
  };
  try { return _applySplashDamage(target, wx, nearby, dmg, opts); }
  finally { window._hitCtx = prev; }
};
/* ===== rev-unify:end ===== */
