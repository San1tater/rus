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
/* 後院即時與離線唯一的單位建立、戰鬥會話與結果狀態來源。 */
function _gardenRaidActivateGuardOption(g, option){
  if(!g || !option) return false;
  if(option.def.slot !== 'melee' && (!(option.ammoPouch && option.ammoPouch.count > 0) && !(g._activeOption === option && g._magazine && g._magazine.inMag > 0))) return false;
  const changed = g._activeOption !== option || !g.weapon || g.weapon.id !== option.id;
  g._activeOption = option;
  g.weapon = { id:option.id, def:option.def, rarity:option.weaponRarity || g.weaponRarity || '一般', slot:option.slot };
  g.weaponId = option.id; g.weaponDef = option.def; g.weaponSlot = option.slot;
  g.ammoId = option.ammoId; g.ammoRarity = option.ammoRarity || '一般';
  g.ammoPouch = option.ammoPouch || null;
  if(changed){ g._magazine = { weaponId:option.id, inMag:0 }; g._magInit = false; g._reloadEnd = 0; }
  return true;
}
function _gardenRaidDepth(screenY,wrapH,ppm){
  const offset=(screenY||0)-wrapH/2;
  return window.SceneModel&&typeof SceneModel.groundZFromOffset==='function'?SceneModel.groundZFromOffset(offset,ppm):offset/Math.max(.001,ppm);
}
function _gardenRaidBuildUnits(guards, enemies, layout, startAt){
  layout = layout || {}; startAt = startAt || 0;
  const wrapW = layout.wrapW || 320, wrapH = layout.wrapH || 320;
  const charPx = layout.charPx || window.GARDEN_CHAR_PX || 64;
  const ppm = charPx / 1.7, grid = layout.grid || null, wrapRect = layout.wrapRect || {left:0,top:0};
  const guardUnits = [];
  for(const src of guards || []){
    const ammoPools = {};
    const s = src.srv, cfg = src.towerCfg || {}, eq = cfg.eq || {}, eqRar = cfg.eqRarity || {};
    const maxHp = servantMaxHp(s); let armor = 0, armorLevel = 0;
    for(const slot of ['head','top']){
      const id = eq[slot]; if(!id) continue;
      armor += equipArmorValue(id,eqRar[slot] || '一般');
      const d = ARMOR[id]; if(d && d.level) armorLevel = Math.max(armorLevel,d.level);
    }
    const plotEl = grid && grid.querySelector('.gp-plot[data-idx="' + src.towerIdx + '"]');
    const pr = plotEl && plotEl.getBoundingClientRect();
    const x = pr ? pr.left - wrapRect.left + pr.width / 2 : wrapW / 2 + (((src.towerIdx || 0) % 5) - 2) * ppm * 1.5;
    const screenY = pr ? pr.top - wrapRect.top + pr.height - 4 : wrapH * 0.72;
    const g = {
      srv:s, id:s.id, name:servantLabel(s), x:x, screenY:screenY, y:0,
      worldX:typeof src.worldX === 'number' ? src.worldX : (pr ? (x - wrapW / 2) / ppm : (((src.towerIdx || 0) % 5) - 2) * 1.5),
      worldZ:_gardenRaidDepth(screenY,wrapH,ppm),
      hp:maxHp, maxHp:maxHp, armor:armor, maxArmor:armor, armorLevel:armorLevel,
      alive:true, isGuard:true, isPassenger:true, isPlayer:false,
      towerIdx:src.towerIdx, towerCfg:cfg, weaponRarity:src.weaponRarity || '一般',
      equipped:{head:eq.head || null,face:eq.face || null,top:eq.top || null,primary:eq.primary || null,secondary:eq.secondary || null,melee:eq.melee || null},
      equippedRarity:eqRar, hitRate:servantHitRate(s), ammoUsed:0, dmgDone:0, hpDone:0, armorDone:0,
      animName:'idle', animFrame:0, _nextFireAt:startAt + 300 + Math.random() * 500,
      weaponOptions:[], _activeOption:null
    };
    for(const slot of ['primary','secondary','melee']){
      const id = eq[slot], def = id ? itemDef(id) : null; if(!def) continue;
      if(def.slot === 'melee'){
        g.weaponOptions.push({slot:slot,id:id,def:def,weaponRarity:eqRar[slot] || '一般',ammoId:null,ammoRarity:null,ammoStock:0,ammoBudget:0,ammoUsed:0,dmgDone:0,hpDone:0,armorDone:0,hits:0,magCap:1,ammoPouch:null});
        continue;
      }
      const resolved = _gardenTowerResolveAmmo(cfg,def); if(!resolved) continue;
      const stock = resolved.count || 0, poolKey = resolved.id + '@' + resolved.rarity;
      /* 同一守衛的同彈種只有一份庫存；主副武器不得各自複製一整份彈藥. */
      const pouch = ammoPools[poolKey] || (ammoPools[poolKey] = {ammoId:resolved.id,rarity:resolved.rarity,count:stock});
      g.weaponOptions.push({slot:slot,id:id,def:def,weaponRarity:eqRar[slot] || src.weaponRarity || '一般',ammoId:resolved.id,ammoRarity:resolved.rarity,ammoStock:stock,ammoBudget:stock,ammoUsed:0,dmgDone:0,hpDone:0,armorDone:0,hits:0,magCap:def.mag || 30,ammoPouch:pouch});
    }
    const active = g.weaponOptions.find(function(o){return o.id === src.weaponId;}) || g.weaponOptions[0];
    if(active) _gardenRaidActivateGuardOption(g,active);
    guardUnits.push(g);
  }
  const enemyUnits = [], n = (enemies || []).length;
  const cols = n <= 3 ? 1 : (n <= 6 ? 2 : 3), rowsPerCol = Math.ceil(n / Math.max(1,cols));
  const rowGap = Math.min(78,Math.max(52,Math.floor((wrapH - 80) / Math.max(1,rowsPerCol))));
  for(let i = 0; i < n; i++){
    const src = enemies[i], eid = src.eid || src.id, col = i % cols, row = Math.floor(i / cols);
    const rows = col === cols - 1 ? n - col * rowsPerCol : rowsPerCol;
    const jx = Math.sin((i + 1) * 12.9898) * 8, jy = Math.sin((i + 1) * 7.13) * 7;
    const homeX = wrapW - 30 - col * 50 + jx, topY = Math.max(60,wrapH / 2 - rowGap * rows / 2 + 30);
    const sy = topY + row * rowGap + jy;
    enemyUnits.push({
      id:eid, eid:eid, name:src.name || ((typeof ENEMIES !== 'undefined' && ENEMIES[eid]) ? ENEMIES[eid].name : eid),
      primaryWeapon:src.primaryWeapon || null, secondaryWeapon:src.secondaryWeapon || null, melee:src.melee || null,
      dmg:src.dmg != null ? src.dmg : (src.primaryWeapon && src.primaryWeapon.dmg) || 10,
      pen:src.pen != null ? src.pen : (src.primaryWeapon && src.primaryWeapon.penMM) || 0,
      hitBase:src.hitBase || 0.55, armorLevel:src.armorLevel || 1,
      helmet:src.helmet || null, body:src.body || null, helmetRarity:src.helmetRarity || '一般', bodyRarity:src.bodyRarity || '一般', rarity:src.rarity || '一般',
      ammoId:(src.primaryWeapon && src.primaryWeapon.ammoId) || null, weaponId:(src.primaryWeapon && src.primaryWeapon.id) || 'ak74',
      homeX:homeX, homeY:sy, x:wrapW, targetX:homeX, targetY:sy, screenY:sy, y:0,
      /* 後院使用自己的來襲距離；generateEnemyInstance 的探索 worldX=0 不得帶入。 */
      worldX:50, worldZ:_gardenRaidDepth(sy,wrapH,ppm), hp:src.maxHp, maxHp:src.maxHp,
      armor:src.armor || 0, maxArmor:src.maxArmor || 0, alive:true, isGuard:false, isPassenger:false,
      walkSpeed:1.4, hasRPG:!!src.hasRPG, rpgAmmo:src.rpgAmmo || 0, rpgRarity:src.rpgRarity || null,
      rpgWeaponId:src.rpgWeaponId || null, rpgAmmoId:src.rpgAmmoId || null, rpgDmg:src.rpgDmg || 0, rpgPenMM:src.rpgPenMM || 0,
      grenade:src.grenade || null, animName:'idle', animFrame:0, _nextFireAt:startAt + 800 + Math.random() * 500,
      destroyUntil:0, targetFieldIdx:-1, gone:false
    });
  }
  return {guards:guardUnits,enemies:enemyUnits};
}
function _gardenRaidTickUnitAnimation(u,now){
  if(!u || u.gone) return;
  let desired, start;
  if(u.hp <= 0 || u.alive === false){ desired = 'death'; start = u._deathStart || now; }
  else {
    let action;
    if(typeof getUnitAnimState === 'function' && typeof updatePuppetMoveState === 'function') action = getUnitAnimState(u,now);
    else if(u._reloadEnd && now < u._reloadEnd) action = {name:'reload',startTime:u._reloadStart || u._reloadAnimStart || now};
    else if(u._fireAnimUntil && now < u._fireAnimUntil) action = {name:u._fireAnimName || 'fire_primary',startTime:u._fireAnimStart || now};
    else if(u._hurtUntil && now < u._hurtUntil) action = {name:'hurt',startTime:u._hurtStart || now};
    else action = {name:'idle',startTime:now};
    if(action.name !== 'idle'){ desired = action.name === 'death' ? 'dead' : action.name; start = action.startTime; }
    else { desired = Math.abs(u._vx || 0) > 0.001 ? 'walk' : 'idle'; start = u._animStart; }
  }
  if(u._lastAnimName !== desired || typeof start !== 'number'){ start = typeof start === 'number' ? start : now; u._lastAnimName = desired; }
  u.animName = desired; u._animStart = start;
  const anim = typeof GAME_ANIMS !== 'undefined' ? (GAME_ANIMS[desired] || GAME_ANIMS.idle) : null; if(!anim) return;
  let frame = Math.floor(Math.max(0,now-start)/(1000/anim.fps));
  if(anim.loop) frame %= anim.frameCount; else frame = Math.min(anim.frameCount-1,frame);
  u.animFrame = frame;
}
function _gardenRaidCreateSession(units, hooks){
  hooks = hooks || {};
  const c = {
    active:true, resolved:false, sceneType:'raid', visualEffects:false, allies:units.guards, enemies:units.enemies,
    bullets:[], rpgSmoke:[], sparks:[], explosions:[], covers:[], pendingActions:[], tracers:null,
    sm:{screenRightWorld:50,bgPixelsPerMeter:(window.GARDEN_CHAR_PX || 64) / 1.7},
    tickAnimations:function(now){for(const unit of c.allies.concat(c.enemies))_gardenRaidTickUnitAnimation(unit,now);},
    getEnemyAnchor:function(e){
      let best = null, dist = Infinity;
      for(const g of c.allies){ if(g.hp <= 0) continue; const d = _unitDistance(g,e); if(d < dist){best = g;dist = d;} }
      return best;
    },
    prepareAllyWeapon:function(g){
      if(!g._activeOption || (g._activeOption.def.slot !== 'melee' && (!(g.ammoPouch && g.ammoPouch.count > 0) && !(g._magazine && g._magazine.inMag > 0)))){
        const next = (g.weaponOptions || []).find(function(o){return o.def.slot === 'melee' || (o.ammoPouch && o.ammoPouch.count > 0);});
        if(next) _gardenRaidActivateGuardOption(g,next);
      }
    },
    onAllyAmmoEmpty:function(g){
      const next = (g.weaponOptions || []).find(function(o){return o !== g._activeOption && (o.def.slot === 'melee' || (o.ammoPouch && o.ammoPouch.count > 0));});
      return next ? _gardenRaidActivateGuardOption(g,next) : false;
    },
    chooseAllyTarget:function(g, candidates, range){
      const usable = candidates.filter(function(t){return window.canEngage(range,t,_unitDistance(g,t)) && (!window.CoverSystem || window.CoverSystem.canFireAt(g,t,range));});
      if(!usable.length) return null;
      const rpg = usable.filter(function(t){return t.hasRPG && t.rpgAmmo > 0;});
      return window.CoverSystem ? window.CoverSystem.chooseTarget(g,rpg.length ? rpg : usable,range,false) : usable.sort(function(a,b){return _unitDistance(g,a)-_unitDistance(g,b);})[0];
    },
    onAmmoConsumed:function(g,w,am){
      const option = g._activeOption; if(option) option.ammoUsed++;
      g.ammoUsed = (g.ammoUsed || 0) + 1;
      if(typeof hooks.onAmmoConsumed === 'function') hooks.onAmmoConsumed(g,w,am);
    },
    getShotContext:function(attacker,target,w,isEnemy){
      return typeof hooks.getShotContext === 'function' ? hooks.getShotContext(attacker,target,w,isEnemy) : {muzzleN:{x:0.5,y:0.5},startY:1.3};
    },
    getMuzzleClearance:function(attacker,target,w,useCompression){
      if(typeof hooks.getMuzzleClearance === 'function') return hooks.getMuzzleClearance(attacker,target,w,useCompression);
      return window._offlineMuzzleClearance(attacker,target,w.id,w.slot,useCompression ? 1 : 0) || {clear:false,compression:0};
    },
    onShotVisual:function(attacker,target,w,shot,isEnemy){ if(typeof hooks.onShotVisual === 'function') hooks.onShotVisual(attacker,target,w,shot,isEnemy); },
    handleCombatHit:function(event){
      const attacker = event.attacker, target = event.target, r = event.result;
      const hpDamage = Math.max(0,r.hpLost || 0), armorDamage = Math.max(0,r.armorLost || 0);
      const damage = hpDamage + armorDamage;
      attacker.dmgDone = (attacker.dmgDone || 0) + damage;
      attacker.hpDone = (attacker.hpDone || 0) + hpDamage;
      attacker.armorDone = (attacker.armorDone || 0) + armorDamage;
      /* 傷害屬於發射時的彈種，不屬於子彈落地時恰好切換到的武器。 */
      if(attacker.isGuard && attacker.weaponOptions){
        const option = attacker.weaponOptions.find(function(o){
          return event.weapon && o.id === event.weapon.id && (event.ammoId ? o.ammoId === event.ammoId && (o.ammoRarity || '一般') === (event.ammoRarity || '一般') : o.def.slot === 'melee');
        });
        if(option){
          option.dmgDone = (option.dmgDone || 0) + damage;
          option.hpDone = (option.hpDone || 0) + hpDamage;
          option.armorDone = (option.armorDone || 0) + armorDamage;
          option.hits = (option.hits || 0) + 1;
        }
      }
      if(attacker.isGuard && attacker.srv && event.kind === 'bullet') servantAddExp(attacker.srv,2);
      if(target.hp > 0){
        const def = typeof GAME_ANIMS !== 'undefined' ? GAME_ANIMS.hurt : null, duration = def ? Math.round(def.frameCount / def.fps * 1000) : 180;
        target._hurtStart = _simNow(); target._hurtUntil = target._hurtStart + duration;
      } else {
        target.hp = 0; target.alive = false; target._deathStart = _simNow();
        if(target.isGuard && target.srv){ target.srv.hp = 0; target.srv.injuredUntil = (typeof window._worldTimestamp==='function'?window._worldTimestamp():Date.now()) + 4 * 3600 * 1000; target.srv._injuredDown = true; }
        if(typeof hooks.onUnitDown === 'function') hooks.onUnitDown(target,attacker,event);
      }
      if(typeof hooks.onCombatHit === 'function') hooks.onCombatHit(event);
    }
  };
  for(const unit of c.allies.concat(c.enemies)) unit._combatSession = c;
  return c;
}
function _gardenRaidSimulateOffline(guards, region, enemies){
  const units = _gardenRaidBuildUnits(guards,enemies,null,0),initialEnemies=units.enemies.slice();
  const worldNow=typeof window._worldTimestamp==='function'?window._worldTimestamp():Date.now();
  const result=typeof window._offlineCombatEquivalent==='function'
    ?window._offlineCombatEquivalent({content:units.enemies},180000,{covers:[],nodes:[]},worldNow,units.guards)
    :{win:null,elapsedMs:0};
  return {guards:units.guards,enemies:units.enemies,initialEnemies:initialEnemies,win:result.win,durationMs:result.elapsedMs||0,initialEnemyCount:initialEnemies.length};
}

function _offlineGardenRaidSettle(baseTime, now){
  const raid = _gardenRaidInit();
  const results = [];
  window._gardenOfflineRaidResults = results;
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
    const eventAt=curLast-(count-1-i)*GARDEN_RAID_INTERVAL_MS;
    const previousWorldTime=window._offlineSettlementNow;
    window._offlineSettlementNow=eventAt;
    try {
      const guards = _gardenRaidCollectGuards(eventAt);
      if(!guards.length) continue;
      const gen = _gardenRaidGenEnemies();
      if(!gen.enemies.length) continue;
      const sim = _gardenRaidSimulateOffline(guards, gen.region, gen.enemies);
      const entry = _gardenRaidApplyResult(sim,gen.region,{deferPresentation:true});
      if(entry) results.push(entry);
    } catch(e){
      console.warn('[offline raid]', e);
    } finally {
      if(typeof previousWorldTime==='number')window._offlineSettlementNow=previousWorldTime;
      else delete window._offlineSettlementNow;
    }
  }
  return count;
}

/* ===== 收集守衛 / 生成敵人 ===== */
function _gardenRaidCollectGuards(worldNow){
  worldNow=typeof worldNow==='number'?worldNow:(typeof window._worldTimestamp==='function'?window._worldTimestamp():Date.now());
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
if(s.injuredUntil && s.injuredUntil > worldNow) continue;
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
  window._raidCombatSession = null;
  window._raidRenderScene = null;
  window._raidLiveUseActorCanvas = false;
  const sels = ['.raid-guard','.raid-enemy','.raid-enemy-zone','.raid-side','.raid-unit','.raid-sprite','.raid-proj','.raid-dmg','.raid-float','.raid-banner-win','.raid-banner-lose','.raid-unit-sprite','.raid-unit-hpwrap','.raid-unit-name','.raid-hp-wrap','.raid-name','.raid-hp'];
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
  const setRarity = validSetAmmo ? (cfg.ammoRarity || AMMO[setAmmo].rarity || '一般') : null;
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
  list.sort(_gardenTowerAmmoCompare);
  return list[0];
}

/* ===== 守衛槍口世界座標 ===== */
/*PM23*/
window._raidGuardAimProjection = function(u,scale){
var R=window.PuppetRig;
if(!R||!u||!u.equipped||!u.weaponSlot)return null;
var wpId=u.equipped[u.weaponSlot];if(!wpId)return null;
var act=u._actor||null,px=(act&&typeof act.x==='number')?act.x:u.x,py=(act&&typeof act.y==='number')?act.y:u.screenY;
if(typeof px!=='number'||typeof py!=='number')return null;
var sc=(typeof window._gardenActorCharPx==='number'&&window._gardenActorCharPx>0)?(window._gardenActorCharPx/386):scale;
if(!(sc>0))return null;
var an,fi=0,now=_simNow(),flip=window._unitFaceTarget(u,!!u._facingLeft),target=u._attackTarget||u._aimTarget||null;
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
if(!target||typeof target.x!=='number'||typeof target.screenY!=='number'){
  /* rev-fix-guard-aim-idle: 沒有目標時保留最後一次朝向，不要瞬間回到平舉。 */
  u._raidAimCache=null;
  return sample((typeof u._aimWorldAngleOverride==='number'&&isFinite(u._aimWorldAngleOverride))?u._aimWorldAngleOverride:null);
}
/* rev-fix-guard-aim-screen: 後院是螢幕座標場景，敵人沒有 worldX 時 _unitAutoAimPoint 會回 null，
   舊版因此直接 sample(null) → 守衛無論敵人在哪裡都平舉。
   這裡給一個軀幹高度的預設瞄準點，讓後續的 atan2 旋轉照常運作。 */
if(!point) point={x:target.x,y:0.85,z:0};
var ppm=sc*386/((typeof PLAYER_HEIGHT_M==='number')?PLAYER_HEIGHT_M:1.7),shoulder=_unitShoulderReference(flip);
var tx=target.x,ty=target.screenY-point.y*ppm,sx=px+ppm*shoulder.x,sy=py-ppm*shoulder.y;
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
function _gardenRaidApplyResult(sim, region, options){
  options=options||{};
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
    if(g.srv){
      g.srv.hp = 0;
      g.srv.injuredUntil = (typeof window._worldTimestamp==='function'?window._worldTimestamp():Date.now()) + 4 * 3600 * 1000;
      g.srv._injuredDown = true;
    }
  }
  if(sim.win===false){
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
  } else if(sim.win===true) {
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
  const entry = _gardenRaidLogBattle(sim,region);
  if(!options.deferPresentation){
    save();
    renderGardenGrid();
    renderGardenContent();
  }
  return entry;
}

/* ===== 戰鬥日誌記錄 ===== */
function _gardenRaidLogBattle(sim, region){
  const g = _gardenMerchantInit();
  if(!Array.isArray(g.battleLog)) g.battleLog = [];
  const ammoMap = {};
  const guardAmmoList = [];
  for(const gd of sim.guards){
    const options = gd.weaponOptions && gd.weaponOptions.length ? gd.weaponOptions : [gd];
    let hasPerformance = false;
    for(const option of options){
      const used = option.ammoId ? Math.min(option.ammoUsed || 0,option.ammoBudget || 0) : 0;
      const damage = option.dmgDone || 0;
      if(option.ammoId && used > 0){
        const key = option.ammoId + '@' + option.ammoRarity;
        if(!ammoMap[key]) ammoMap[key] = {id:option.ammoId,rarity:option.ammoRarity,name:AMMO[option.ammoId]?AMMO[option.ammoId].name:option.ammoId,count:0};
        ammoMap[key].count += used;
      }
      if(!(used > 0) && !(damage > 0)) continue;
      hasPerformance = true;
      guardAmmoList.push({
        name:gd.name, rarity:(gd.srv&&gd.srv.rarity)||'一般', alive:!!gd.alive,
        ammoName:option.ammoId?(AMMO[option.ammoId]?AMMO[option.ammoId].name:option.ammoId):((option.def&&option.def.name)||'近戰'),
        ammoRarity:option.ammoRarity||option.weaponRarity||'一般', count:used, hits:option.hits||0, dmg:damage, hpDmg:option.hpDone||0, armorDmg:option.armorDone||0
      });
    }
    if(!hasPerformance) guardAmmoList.push({
      name:gd.name, rarity:(gd.srv&&gd.srv.rarity)||'一般', alive:!!gd.alive,
      ammoName:gd.ammoId?(AMMO[gd.ammoId]?AMMO[gd.ammoId].name:gd.ammoId):'無彈藥',
      ammoRarity:gd.ammoRarity||'一般', count:0, dmg:0
    });
  }
  let totalDmg = 0, totalHpDmg = 0, totalArmorDmg = 0;
  for(const gd of sim.guards){
    totalDmg += (gd.dmgDone || 0);
    totalHpDmg += (gd.hpDone || 0);
    totalArmorDmg += (gd.armorDone || 0);
  }
  /* 即時核心會移除死亡敵人；擊殺與來襲數必須讀同一初始名單，不能讀剩餘工作陣列。 */
  const initialEnemies = Array.isArray(sim.initialEnemies) ? sim.initialEnemies : sim.enemies;
  const _summary = {
    durationMs: typeof sim.durationMs === 'number' ? sim.durationMs : null,
    kills: initialEnemies.filter(function(e){return e.hp <= 0;}).length,
    enemyCount: typeof sim.initialEnemyCount === 'number' ? sim.initialEnemyCount : initialEnemies.length,
    guardTotal: sim.guards.length,
    guardAlive: sim.guards.filter(function(x){ return x.alive; }).length,
    ammoUsed: Object.keys(ammoMap).reduce(function(s, k){ return s + ammoMap[k].count; }, 0),
    ammoDetail: Object.keys(ammoMap).map(function(k){ return ammoMap[k]; }),
    guardAmmoList: guardAmmoList,
    totalDmg: totalDmg,
    hpDmg: totalHpDmg,
    armorDmg: totalArmorDmg,
    broken: sim.brokenPlots ? sim.brokenPlots.slice() : [],
    stolen: sim.stolen ? sim.stolen.map(function(x){ return { id: x.id, rarity: x.rarity || '一般', name: (CROPS[x.id] ? CROPS[x.id].name : x.id), count: x.count }; }) : [],
    loot: sim.loot ? sim.loot.map(function(x){ const d = itemDef(x.id); return { id: x.id, rarity: x.rarity || '一般', name: d ? d.name : x.id, count: x.count }; }) : []
  };
  /* rev-fix-raid-battleLog: 有活動 entry 則更新，否則新建（離線模擬） */
  var _entry = window._raidActiveBattleEntry;
  if(!_entry){
    if(window._gardenEnsureLogIds) window._gardenEnsureLogIds(g);
    _entry = { logId: ++g.nextLogId, t: (typeof window._worldTimestamp==='function'?window._worldTimestamp():Date.now()), win: sim.win, region: region, kills: [], status: [], summary: null };
    if(!Array.isArray(g.battleLog)) g.battleLog = [];
    g.battleLog.push(_entry);
    if(g.battleLog.length > 30) g.battleLog.splice(0, g.battleLog.length - 30);
  }
  _entry.win = sim.win;
  _entry.summary = _summary;
  window._raidActiveBattleEntry = null;
  return _entry;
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

    /* 戰鬥直接接入正常後院角色畫布，不建立第二個覆蓋層。 */

    /* rev-fix-garden-realscale: 螢幕外敵人氣泡容器（探索模式同款） */
    let _enemyBubbles = page.querySelector('#raid-enemy-bubbles');
    if(!_enemyBubbles){
      _enemyBubbles = document.createElement('div');
      _enemyBubbles.id = 'raid-enemy-bubbles';
      _enemyBubbles.style.cssText = 'position:absolute;top:36px;right:8px;width:48px;pointer-events:none;z-index:23;display:flex;flex-direction:column;gap:5px;';
      wrap.appendChild(_enemyBubbles);
    }

    const canvas = _gardenGetActorCanvas();
    if(!canvas){window._raidLiveActive=false;return;}
    let ctx = null;
    window._raidLiveUseActorCanvas = true;
    /* 尺寸、DPR 與採樣由正常後院渲染器統一管理。 */
    if(typeof _gardenStartActorCanvasLoop==='function')_gardenStartActorCanvasLoop();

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
       下游 SCALE / px-per-meter / MUZZLE_* / 火花 / 屍體全由此推導。 */
    const CHAR_PX = window.GARDEN_CHAR_PX;
    const SCALE = CHAR_PX / 386;
    /* rev-raid-world-scale: 世界→像素唯一換算（人高 1.7m）。
       特效與世界座標一律走此源，不再各自用 wrapW 或重複算式。 */
    const _RAID_PX_PER_M = CHAR_PX / 1.7;
    const MUZZLE_X_RIGHT = CHAR_PX * 0.60;
    const MUZZLE_X_LEFT = CHAR_PX * 0.60;
    const MUZZLE_Y_UP = CHAR_PX * 0.85;

    const _t0 = _simNow();
    const _raidUnits = _gardenRaidBuildUnits(guards,enemies,{wrapW:wrapW,wrapH:wrapH,grid:grid,wrapRect:wrapRect,charPx:CHAR_PX},_t0);
    const guardUnits = _raidUnits.guards, enemyUnits = _raidUnits.enemies;
    const initialEnemies = enemyUnits.slice();
    /* rev-fix-raid-guard-pos: actor 只提供螢幕投影；世界座標與彈道 y 不被像素覆寫。 */
    if(typeof _gardenActors !== 'undefined' && _gardenActors && _gardenActors.length){
      for(const _gu of guardUnits){
        if(!_gu.srv) continue;
        for(const _ga of _gardenActors){
          if(_ga.id === _gu.srv.id){
            if(typeof _ga.x === 'number') _gu.x = _ga.x;
            if(typeof _ga.y === 'number') _gu.screenY = _ga.y;
            _ga._combatUnit = _gu; _gu._actor = _ga; break;
          }
        }
      }
    }
    window._raidGuardUnits = guardUnits;
    window._raidEnemyUnits = enemyUnits;

    const corpses = [];
    let _raidVisualSeed = ((Date.now() ^ Math.floor(_t0)) >>> 0) || 1;
    function _raidVisualCall(fn){
      const original = Math.random;
      Math.random = function(){_raidVisualSeed = (_raidVisualSeed * 1664525 + 1013904223) >>> 0; return _raidVisualSeed / 4294967296;};
      try { return fn(); } finally { Math.random = original; }
    }
    function _raidUnitScreen(u){const a=u&&u._actor;return{x:a&&typeof a.x==='number'?a.x:(u&&u.x)||0,y:a&&typeof a.y==='number'?a.y:(u&&u.screenY)||0};}
    const raidSession = _gardenRaidCreateSession(_raidUnits,{
      getShotContext:function(attacker,target,w,isEnemy){
        let sx, sy;
        if(attacker.isGuard){
          const muzzle = _getRaidMuzzleWorld(attacker,SCALE);
          sx = muzzle ? muzzle.x : attacker.x + MUZZLE_X_RIGHT;
          sy = muzzle ? muzzle.y : attacker.screenY - MUZZLE_Y_UP;
        } else {
          sx = wrapW * 0.5 + attacker.worldX * _RAID_PX_PER_M - MUZZLE_X_LEFT;
          sy = attacker.screenY - MUZZLE_Y_UP;
        }
        return {muzzleN:{x:sx/wrapW,y:sy/wrapH},startY:1.3,screenX:sx,screenY:sy,angle:window._unitWeaponPose(attacker,window._unitFaceTarget(attacker,target),w.id).worldAngle};
      },
      onShotVisual:function(attacker,target,w,shot,isEnemy){
        _raidVisualCall(function(){if(window.MuzzleFX)window.MuzzleFX.spawn(shot.screenX,shot.screenY,w.def&&w.def.type==='機槍'?1.2:1,isEnemy,'raid',window._unitShotDirection(attacker,target),null,shot.angle);});
      },
      onCombatHit:function(event){
        _raidVisualCall(function(){
        const target = event.target, attacker = event.attacker, tp = _raidUnitScreen(target), ap = _raidUnitScreen(attacker);
        if(typeof _spawnHitSpark === 'function') _spawnHitSpark(raidSession,tp.x,tp.y-CHAR_PX*.5,event.result.crit,event.result.hpLost>0?'':'armor');
        if(!window._raidTracers) window._raidTracers = [];
        window._raidTracers.push({sx:ap.x,sy:ap.y-MUZZLE_Y_UP,tx:tp.x,ty:tp.y-event.hitY*_RAID_PX_PER_M,born:_simNow(),dur:200,color:'#ffb300',hit:true});
        });
      },
      onUnitDown:function(target,attacker,event){
        if(target.isGuard){
          if(window._raidActiveBattleEntry){
            const weapon=event.weapon?'<span class="'+rarityClass(event.weapon.rarity||'一般')+'">'+escapeHtml(uiItemDisplayName(event.weapon.id,event.weapon.def)||'武器')+'</span>':'武器';
            const html='<b class="'+rarityClass(target.srv&&target.srv.rarity||'一般')+'">'+escapeHtml(target.name)+'</b> 被 '+escapeHtml(attacker.name)+' 用 '+weapon+' <span class="lose">擊倒</span>';
            window._raidActiveBattleEntry.kills.push({t:Date.now(),html:html});
            if(typeof _gardenRefreshBattleLogNow==='function')_gardenRefreshBattleLogNow();
          }
          return;
        }
        corpses.push({x:target.x,y:target.screenY,id:target.id,animStart:Date.now(),fadeStartAt:0,fadeDuration:1000,unit:target});
        if(window._raidActiveBattleEntry){
          const from = '<span class="'+rarityClass((attacker.srv&&attacker.srv.rarity)||'一般')+'">'+escapeHtml(attacker.name)+'</span>';
          const weapon = event.weapon?'<span class="'+rarityClass(event.weapon.rarity||'一般')+'">'+escapeHtml(uiItemDisplayName(event.weapon.id,event.weapon.def)||'武器')+'</span>':'武器';
          const html = from+' 用 '+weapon+' 擊殺 <b class="'+rarityClass(target.rarity||'一般')+'">'+escapeHtml(target.name)+'</b>';
          window._raidActiveBattleEntry.kills.push({t:Date.now(),html:html});
          if(typeof window._gardenTrimBattleEntryLog==='function')window._gardenTrimBattleEntryLog(window._raidActiveBattleEntry);
          if(typeof _gardenRefreshBattleLogNow==='function')_gardenRefreshBattleLogNow();
        }
      }
    });
    window._raidCombatSession = raidSession;
    let battleState = 'combat';
    let lastTickTime = _t0;
    const brokenPlots = [];

    function drawUnit(u, now){
      if(u.gone) return;
      if(!u.alive && u.animName !== 'death'){
        u.animName = 'death'; u.animFrame = 0; u.animNext = 0;
      }
      let ox = 0;
      if(now < (u._hurtUntil || 0)){
        const t = 1 - (u._hurtUntil - now) / 220;
        ox += Math.sin(t * Math.PI * 5) * 3;
      }
      ctx.save();
      /* 朝向由實際世界速度或攻擊目標決定，不再為撤退另做一次反向翻轉。 */
      const firing=u._fireAnimUntil&&_simNow()<u._fireAnimUntil;
      const _fireFlip = firing ? window._unitFaceTarget(u, true) : (Math.abs(u._vx||0)>0.001?u._vx<0:window._unitFaceTarget(u,true));
      _raidDrawEnemy(ctx,u.x+ox,u.screenY,SCALE,u.animName,u.animFrame,u.id,_fireFlip,u);
      ctx.restore();
    }

    function guardsAlive(){ return guardUnits.some(function(u){ return u.alive; }); }
    /* rev-fix-garden-walk: walking_in 也算在場，避免開局誤判勝利 */
    function enemiesAlive(){ return enemyUnits.some(function(u){ return u.alive; }); }

    function triggerSurrender(){
      window._raidSurrenderWorkers = true;
      addLog(uiStaticIconHtml('surrender',14) + ' 工作僕人投降', 'lose');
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
            e.targetY = e.screenY;
          }
        } else {
          e.state = 'running_away';
          e.targetWorldX = null;
          e.targetX = wrapW + 200;
          e.targetY = e.screenY;
        }
      }
      addLog(uiStaticIconHtml('nav-combat',14) + ' 敵人開始破壞田地', 'kill');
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
            e.targetY = e.screenY;
            continue;
          }
          const _dxWX = e.targetWorldX - e.worldX;
          /* rev-fix-raid-destroy-worldx: 用 worldX 移動 */
          if(Math.abs(_dxWX) < 0.3){
            e.worldX = e.targetWorldX;
            e.x = wrapW * 0.5 + e.worldX * _PXPM;
            e.screenY = e.targetY;
            e.worldZ = _gardenRaidDepth(e.screenY,wrapH,_PXPM);
            e.state = 'destroying';
            e.destroyUntil = now + 2000;
            e.animName = 'idle'; e.animFrame = 0; e.animNext = 0;
            addLog(e.name + ' 開始破壞田地', 'kill');
          } else {
            const _stepM = Math.min(Math.abs(_dxWX), _walkSpeedM * dt);
            e.worldX += Math.sign(_dxWX) * _stepM;
            e.x = wrapW * 0.5 + e.worldX * _PXPM;
            /* y 也慢慢走向目標 */
            const _dy = e.targetY - e.screenY;
            if(Math.abs(_dy) > 0.5) e.screenY += Math.sign(_dy) * Math.min(Math.abs(_dy), 180 * dt);
            e.worldZ = _gardenRaidDepth(e.screenY,wrapH,_PXPM);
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
            e.targetY = e.screenY;
          }
        } else if(e.state === 'running_away'){
          const dx = e.targetX - e.x;
          const d = Math.abs(dx);
          if(d < 6){
            e.gone = true;
            e.alive = false;
          } else {
            const step=Math.min(d,180*dt*1.6),dir=Math.sign(dx);
            e.x+=dir*step;
            /* 撤退同樣先推進世界座標，不能只留下螢幕位移。 */
            e.worldX+=dir*step/_PXPM;
            e.animName = 'walk';
          }
        }
      }
      /* 與即時接戰共用「世界位移 → 速度」入口，破壞與撤退才會產生正確行走動畫。 */
      if(typeof _updateEnemyVx==='function')_updateEnemyVx(raidSession,dt);
    }

    function tickCombat(now, dt){
      if(battleState === 'combat'){
        _advanceCombatCore(raidSession,dt,now);
        if(!enemiesAlive()){
          battleState = 'ending'; raidSession.active = false;
          setTimeout(function(){endBattle(true);},4000); return;
        }
        if(!guardsAlive()){
          battleState = 'destroying'; raidSession.active = false;
          addLog(uiStaticIconHtml('skull',14) + ' 後院失守','lose'); startDestroyPhase(); return;
        }
      } else if(battleState === 'destroying') tickDestroyPhase(now,dt);
    }

    function endBattle(win){
      if(battleState === 'ended') return;
      battleState = 'ended';
      window._raidLiveActive = false;
      window._raidLiveUseActorCanvas = false;
      window._raidRenderScene = null;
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
        var _bbs = document.querySelectorAll('#raid-enemy-bubbles');
        for(var _bi = 0; _bi < _bbs.length; _bi++){ try{ _bbs[_bi].remove(); }catch(_e){} }
      } catch(e){ console.warn('[endBattle remove ov]', e); }
      try {
        const sim = { log: logEntries, guards: guardUnits, enemies: enemyUnits, initialEnemies: initialEnemies, win: win, durationMs: Math.max(0,_simNow()-_t0), brokenPlots: brokenPlots.slice(), initialEnemyCount: _initialEnemyCount };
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
function renderLoop(now, fixedDt){
  if(!window._raidLiveActive) return;
  /* DOM 只決定是否呈現；overlay 被移除或頁面切換時，世界仍須推進並生成結果。 */
  if(!renderLoop._simDriving){
    renderLoop._simDriving=true;
    /* 建立畫布時已有 lastTickTime；第一次背景心跳也包含建立後的完整一秒。 */
    if(typeof renderLoop._lastSimAt!=='number')renderLoop._lastSimAt=lastTickTime;
    try {
      _advanceSimulation(typeof now==='number'?now:_simNow(),renderLoop,'_lastSimAt',50,function(stepNow,stepDt){renderLoop(stepNow,stepDt);});
    } finally { renderLoop._simDriving=false; }
    if(window._raidLiveActive&&!window._backgroundSimulationTick)requestAnimationFrame(renderLoop);
    return;
  }
  var nowP = typeof now==='number'?now:_simNow();
  var dt = typeof fixedDt==='number'?fixedDt:Math.min(0.05,(nowP-lastTickTime)/1000);
  lastTickTime = nowP;
  tickCombat(nowP, dt);
  var _PX_PER_METER = _RAID_PX_PER_M;
  if(battleState === 'combat'){
    for(const u of enemyUnits){
      if(!u.alive || typeof u.worldX !== 'number') continue;
      u.x = wrapW * 0.5 + u.worldX * _PX_PER_METER;
    }
  }
  /* 動畫是命中輪廓的一部分，不是裝飾；背景也必須按同一時間推進。
     drawUnit 只讀這裡已更新的狀態，不能在可見時另算一套。 */
  if(battleState !== 'combat') for(const u of enemyUnits) _gardenRaidTickUnitAnimation(u,nowP);
  /* 模擬到這裡完成；呈現由正常後院畫布在同一幀接手。 */
  if(_simCanRender()&&!window._raidLiveUseActorCanvas&&ctx)_drawRaidScene(ctx,nowP);
}
function _drawRaidScene(context,nowP){
  ctx=context;
  if(!_simCanRender())return;
  if(typeof nowP!=='number')nowP=_simNow();
  var nowD=Date.now();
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
  if(window.MuzzleFX) window.MuzzleFX.render(ctx,'raid');
  var _owner = raidSession;
  if(_owner && typeof _renderBattleFX === 'function') _renderBattleFX(ctx,_owner);
  for(const b of raidSession.bullets){
    if(!b.isGrenade) continue;
    const t = Math.max(0,Math.min(1,b.t || 0)), elapsed = t * b.T;
    const wx = b.worldStartX + (b.dir === -1 ? -1 : 1) * b.vx * elapsed;
    const wy = b.H0 + b.vy * elapsed - 0.5 * (typeof GRENADE_G === 'number' ? GRENADE_G : 9.8) * elapsed * elapsed;
    const ground = b._target && typeof b._target.screenY === 'number' ? b._target.screenY : wrapH * 0.95;
    ctx.save();ctx.fillStyle='#ffb300';ctx.beginPath();ctx.arc(wrapW*0.5+wx*_RAID_PX_PER_M,ground-wy*_RAID_PX_PER_M,4,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  if (window._raidTracers) {
     const _trNow = _simNow();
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
}
window._raidRenderScene=_drawRaidScene;
    window._raidLiveTick=function(now){renderLoop(now);};

    /* rev-fix-raid-remove-noise: 戰鬥開始日誌移除（無意義） */
    requestAnimationFrame(renderLoop);
  });
}

/* rev-fix-anim-ref-unify: 暴露繪製函數為 window 別名，供其他模組調用 */
window.drawHumanSprite = _raidDrawHuman;
window.drawEnemySprite = _raidDrawEnemy;
