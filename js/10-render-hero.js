/* v17.5 hotfix batch applied */

'use strict';

/* PM21 是唯一資料來源；不再另存舊圖層與武器對照表。 */
const _gameLayerDefs = {}, _gameAnimDefs = {}, _gameAnimOverrides = {};
function _gameLayerDef(id){
  if(_gameLayerDefs[id]) return _gameLayerDefs[id];
  const B = window.__PUPPET_BAKE__, bx = B.box, index = B.ids.indexOf(id);
  if(index < 0) return null;
  const d = B.anim.R.idle.f[0].L[index];
  let z = B.order.R.indexOf(id); if(z < 0) z = index;
  return _gameLayerDefs[id] = {id:id,name:id,z:z,color:B.col[id],
    pivot:{x:d[3]?d[5]/d[3]:0,y:d[4]?d[6]/d[4]:0.5},
    x:(d[0]-bx[0])/bx[2],y:(d[1]-bx[1])/bx[3],w:d[3]/bx[2],h:d[4]/bx[3],rot:d[2]};
}
window._gameLayerDef = _gameLayerDef;
function _gameAnimDef(name){
  if(_gameAnimOverrides[name]) return _gameAnimOverrides[name];
  if(_gameAnimDefs[name]) return _gameAnimDefs[name];
  const B = window.__PUPPET_BAKE__, a = B.anim.R[name];
  if(!a) return null;
  const keys = {};
  for(const id of B.ids){keys[id] = Array.from({length:a.fc},()=>({rot:0,dx:0,dy:0}));}
  return _gameAnimDefs[name] = {frameCount:a.fc,fps:a.fps,loop:a.loop,showEq:a.show,keys:keys};
}
const GAME_ANIMS = new Proxy({}, {
  get: (_, name) => _gameAnimDef(name),
  set: (_, name, value) => {_gameAnimOverrides[name] = value;return true;},
  ownKeys: () => Array.from(new Set(Object.keys(window.__PUPPET_BAKE__.anim.R).concat(Object.keys(_gameAnimOverrides)))),
  getOwnPropertyDescriptor: () => ({enumerable:true,configurable:true})
});
const WEAPON_LAYOUT = new Proxy({}, {
  get: (_, id) => {const a = window.__PUPPET_BAKE__.attach[id];return a ? {scale:a.scale,rotation:a.rotation,trim:a.trim} : undefined;},
  ownKeys: () => Object.keys(window.__PUPPET_BAKE__.attach),
  getOwnPropertyDescriptor: () => ({enumerable:true,configurable:true})
});
const HEAD_ARMOR_LAYOUT = new Proxy({}, {
  get: (_, id) => {const a = window.__PUPPET_BAKE__.armor[id];return a ? {layer:a.layer,behind:false,scale:a.scale,ox:a.ox,oy:a.oy,rotation:a.rotation} : undefined;},
  ownKeys: () => Object.keys(window.__PUPPET_BAKE__.armor),
  getOwnPropertyDescriptor: () => ({enumerable:true,configurable:true})
});
const WEAPON_MUZZLE = new Proxy({}, {
  get: (_, id) => window.__PUPPET_BAKE__.muzzle[id],
  ownKeys: () => Object.keys(window.__PUPPET_BAKE__.muzzle),
  getOwnPropertyDescriptor: () => ({enumerable:true,configurable:true})
});

/* rev-fix-mod-source: 改裝圖命名（WEAPON_LAYOUT / WEAPON_MUZZLE）為唯一真相源
 * 掃描 <baseId>_<mag>_<scope>_<grip> 形式的 key，僅提取 mag 段：
 *   x     → 默認彈匣（不擴容），不加入列表
 *   <數字> → 擴容彈匣數
 * 默認彈匣數由 WEAPONS[baseId].mag 定義，getMagOptionsForWeapon 過濾掉小於默認值的項。
 * 不在改裝圖裡的 mag 值 = 死配置，永遠不會返回。 */
var _MOD_OPT_CACHE = {};
function _getModOptionsFromLayout(baseId){
  if(_MOD_OPT_CACHE[baseId] !== undefined) return _MOD_OPT_CACHE[baseId];
  var magSet = {};
  var _empty = { mags: [] };
  if(typeof WEAPON_LAYOUT === 'undefined'){ _MOD_OPT_CACHE[baseId] = _empty; return _empty; }
  function _scan(k){
    if(k.indexOf(baseId + '_') !== 0) return;
    var rest = k.substring(baseId.length + 1);
    var parts = rest.split('_');
    if(parts.length !== 3) return;
    var magSeg = parts[0];
    if(magSeg !== 'x' && /^[0-9]+$/.test(magSeg)) magSet[parseInt(magSeg, 10)] = true;
  }
  for(var k in WEAPON_LAYOUT) _scan(k);
  if(typeof WEAPON_MUZZLE !== 'undefined'){
    for(var k2 in WEAPON_MUZZLE) _scan(k2);
  }
  var result = { mags: Object.keys(magSet).map(Number).sort(function(a, b){ return a - b; }) };
  _MOD_OPT_CACHE[baseId] = result;
  return result;
}
window._getModOptionsFromLayout = _getModOptionsFromLayout;



/* ===== PM: 骨架委派共用 ===== */
function _pmSlot(eq,ov){if(!eq)return null;if(ov==='hidden')return null;if(ov&&eq[ov])return ov;
if(eq.primary)return'primary';if(eq.secondary)return'secondary';if(eq.melee)return'melee';return null;}
function _pmAmmo(id){return typeof AMMO!=='undefined'&&!!AMMO[id];}
function _pmAnim(a){return a==='death'?'dead':(a||'idle');}
var _PM_COL={farmer:{b:'#5a9a48',l:'#3a6a2e'},guard:{b:'#5088bb',l:'#2e4a6a'},foreman:{b:'#e0a830',l:'#d8d0c0'},enemy:{b:'#8b2a2a',l:'#3a1010'}};
function _pmColors(t){var c=_PM_COL[t];if(!c)return null;
return{torso:c.b,front_upper_arm:c.b,front_forearm:c.b,back_upper_arm:c.b,back_forearm:c.b,
right_thigh:c.l,right_shin:c.l,left_thigh:c.l,left_shin:c.l};}
function _pmWorker(t,no){if(no)return null;return t==='foreman'?'#ffffff':(t==='farmer'?'#ff8800':null);}
function _pmFit(px,py){/*PM-STANCE*/return{x:px,y:py};}
function computeWeaponCharLayout(cfg){var R=window.PuppetRig;if(!cfg)return null;
var b=R.boxOf(cfg);if(!b)return null;
return{anchorX:0,anchorY:0,rightX:b.bw,baseW:b.bw,baseH:b.bh,isTrimMode:true};}

/* rev-fix-weapon-muzzle-common: 武器 muzzle 在原圖座標系（400×500）的位置 —— 唯一計算入口
 * 探索 / Boss / 後院三處共用，各調用方自行做 canvas 座標系轉換。
 * 完整考慮三層旋轉：L.rot（靜態）+ key.rot（動畫幀）+ cfg.rotation（武器自身）
 * 返回值：{ x, y } 相對 400×500 原圖左上角的像素坐標；若 weaponId 無效返回 null */
window.getCharWeaponMuzzleLocal=function(weaponSlot,weaponId,animName,frameIdx,flipX){
return window.PuppetRig.muzzle(weaponSlot,weaponId,_pmAnim(animName),frameIdx|0,!!flipX);};

const heroImgCache = new Map();
const _heroImgCacheBytes = new Map();
const HERO_IMAGE_CACHE_BUDGET = 64 * 1024 * 1024;
let _heroImgCacheSize = 0;
function _clearHeroImgCache(){
  heroImgCache.clear();
  _heroImgCacheBytes.clear();
  _heroImgCacheSize = 0;
}
function _clearPuppetDefCaches(){
  for(const key of Object.keys(_gameLayerDefs)) delete _gameLayerDefs[key];
  for(const key of Object.keys(_gameAnimDefs)) delete _gameAnimDefs[key];
  for(const key of Object.keys(_gameAnimOverrides)) delete _gameAnimOverrides[key];
}
window._resetPuppetDerivedData = function(){
  _clearPuppetDefCaches();
  window.PuppetRig = initializePuppetRig();
  _MOD_OPT_CACHE = {};
  _clearHeroImgCache();
  localStorage.removeItem(ASSET_MAP_KEY);
  window._ASSET_VERSIONS = {};
  if(window.AssetStore){
    window.AssetStore.sources = Object.create(null);
    window.AssetStore.manifest = window.AssetStore.baseManifest;
  }
};
function _trimHeroImgCache(protectedKey){
  while(_heroImgCacheSize > HERO_IMAGE_CACHE_BUDGET && heroImgCache.size > 1){
    var keys = heroImgCache.keys();
    var found = null;
    for(var k of keys){ if(k !== protectedKey){ found = k; break; } }
    if(found == null) break;
    _heroImgCacheSize -= _heroImgCacheBytes.get(found) || 0;
    _heroImgCacheBytes.delete(found);
    heroImgCache.delete(found);
  }
}
function getHeroImg(src){
  if(!src) return null;
  /* 所有執行期圖片先登記到唯一的持久化資源清單；這裡僅保存解碼中的 Image，不另存位元資料。 */
  if(window.AssetStore && typeof window.AssetStore.observe === 'function') window.AssetStore.observe(src);
  const v = (typeof assetSuffix === "function") ? assetSuffix(src) : "";
  const cacheKey = src + v;
  if(heroImgCache.has(cacheKey)){
    const cached = heroImgCache.get(cacheKey);
    heroImgCache.delete(cacheKey);
    heroImgCache.set(cacheKey, cached);
    return cached;
  }
  const img = new Image();
  img._fallbackTried = false;
  img.onload = function(){
    _heroImgCacheSize -= _heroImgCacheBytes.get(cacheKey) || 0;
    var bytes = (img.naturalWidth || 0) * (img.naturalHeight || 0) * 4;
    _heroImgCacheBytes.set(cacheKey, bytes);
    _heroImgCacheSize += bytes;
    _trimHeroImgCache(cacheKey);
    /* 圖片晚於恢復首幀完成時，由統一快取重新繪製當前治療動作。 */
    if(typeof heroAnim!=='undefined'&&heroAnim.name==='heal_melee'&&heroAnim.healItem&&typeof currentTab!=='undefined'&&currentTab==='explore'&&!heroAnim._healImageRenderQueued){
      heroAnim._healImageRenderQueued=true;
      requestAnimationFrame(function(){heroAnim._healImageRenderQueued=false;if(heroAnim.name==='heal_melee'&&heroAnim.healItem)renderExploreHeroCanvas();});
    }
  };
  img.onerror = function(){
    if(img._fallbackTried) return;
    img._fallbackTried = true;
    const _fn = src.split('/').pop().replace(/\.png$/i, '');
    const _parts = _fn.split('_');
    if(_parts[0] === 'named' && _parts[1]){
      const _fbPath = window.getItemIconPath(_parts[1]);
      const _fv = (typeof assetSuffix === 'function') ? assetSuffix(_fbPath) : '';
      img.src = _fbPath + _fv;
    }
  };
  img.src = src + v;
  heroImgCache.set(cacheKey, img);
  return img;
}

/* 首屏治療不能依賴治療開始後才發起的按需圖片請求。 */
function preloadHealingIcons(){
  const pending=[];
  if(typeof CONSUMABLES!=='undefined'){
    for(const id in CONSUMABLES){
      const def=CONSUMABLES[id];if(!def||!(def.heal||def.healPct))continue;
      const im=getHeroImg(window.getItemIconPath(id));if(!im||im.complete&&im.naturalWidth)continue;
      pending.push(new Promise(function(resolve){
        im.addEventListener('load',resolve,{once:true});
        im.addEventListener('error',resolve,{once:true});
      }));
    }
  }
  return Promise.all(pending);
}
window.preloadHealingIcons=preloadHealingIcons;

/* 位元組由 AssetStore 全量預存；這裡只按場景群組建立解碼中的 Image。 */
function preloadStaticAssets(groups, collector){
  var _ok = 0;
  var _groups = groups == null ? ['items','base','garden','boss','vehicle','servants'] : (Array.isArray(groups) ? groups : [groups]);
  var _load = typeof collector === 'function' ? collector : getHeroImg;
  function _on(group){ return _groups.indexOf(group) >= 0; }
  try {
    // 武器
    if(_on('items')){
    if(typeof WEAPONS !== 'undefined'){
      for(var k in WEAPONS){
        if(WEAPONS[k] && WEAPONS[k].slot && !WEAPONS[k].enemyOnly){ /* rev-enemy-only: 敵方專用武器無圖，不預載 */
          _load(window.getItemIconPath(k)); _ok++;
        }
      }
    }
    // 防具
    if(typeof ARMOR !== 'undefined'){
      for(var k in ARMOR){
        _load(window.getItemIconPath(k)); _ok++;
      }
    }
    // 消耗品
    if(typeof CONSUMABLES !== 'undefined'){
      for(var k in CONSUMABLES){
        _load(window.getItemIconPath(k)); _ok++;
      }
    }
    // 彈藥（按口徑映射）
    if(typeof AMMO_ICON_BY_CAL !== 'undefined'){
      for(var cal in AMMO_ICON_BY_CAL){
        _load('icons/ammo/' + AMMO_ICON_BY_CAL[cal]); _ok++;
      }
    }
    // [rev-img-path] 已装备的改装武器
    if(typeof state !== 'undefined' && state.player && state.player.equipped){
      ['primary','secondary','melee'].forEach(function(slot){
        var _id = state.player.equipped[slot];
        if(_id && isNamedWeaponId(_id)) _load(window.getItemIconPath(_id));
      });
    }
    }
    // 建築
    if(_on('base')){
    _load('icons/workbench/workbench_bg.png'); _ok++;
    if(typeof BUILDINGS !== 'undefined'){
      _load('icons/buildings/control.png'); _ok++;
      for(var k in BUILDINGS){
        _load('icons/buildings/' + k + '.png'); _ok++;
      }
    }
    }
    // 種子與後院
    if(_on('garden')){
    if(typeof SEEDS !== 'undefined'){
      for(var k in SEEDS){
        var _img = SEEDS[k].img || k;
        _load('icons/garden/seeds/' + _img + '.png'); _ok++;
      }
    }
    // 作物（成熟 / 幼苗 / 腐爛）
    if(typeof CROPS !== 'undefined'){
      for(var k in CROPS){
        var _img = CROPS[k].img || k;
        _load('icons/garden/crops/' + _img + '.png'); _ok++;
        _load('icons/garden/sprouts/sprout_' + _img + '.png'); _ok++;
        _load('icons/garden/mature/mature_' + _img + '.png'); _ok++;
        _load('icons/garden/rotten/rotten_' + _img + '.png'); _ok++;
      }
    }
    // 花園地塊背景 + 特殊物品
    var _gardenIcons = ['soil','tower_bg','shed_bg','compost_bg','fridge_bg','distillery_bg','black_soil','red_soil','liquor'];
    for(var i = 0; i < _gardenIcons.length; i++){
      _load('icons/garden/' + _gardenIcons[i] + '.png'); _ok++;
    }
    _load('icons/garden/plot_default.png'); _ok++;
    _load('icons/garden/garden_bg.png'); _ok++;
    _load('icons/garden/ammo_pack.png'); _ok++;
    }
    // 敵人武器池（關鍵——修屍體沒武器的根本）
    if(_on('items')){
    if(typeof ENEMY_WEAPON_POOLS !== 'undefined'){
      var _seen = {};
      for(var eid in ENEMY_WEAPON_POOLS){
        var pool = ENEMY_WEAPON_POOLS[eid];
        var _tierKeys = ['t1','t2'];
        for(var ti = 0; ti < _tierKeys.length; ti++){
          var arr = pool[_tierKeys[ti]];
          if(!arr) continue;
          for(var ai = 0; ai < arr.length; ai++){
            var wid = arr[ai];
            if(_seen[wid]) continue;
            _seen[wid] = 1;
            _load(window.getItemIconPath(wid)); _ok++;
          }
        }
      }
    }
    }
    // Boss 圖標
    if(_on('boss')){
    if(typeof BOSSES !== 'undefined'){
      for(var bid in BOSSES){
        var _base = bid.replace(/_ii$/, '');
        _load('icons/bosses/' + _base + '.png'); _ok++;
      }
    }
    }
    // 載具
    if(_on('vehicle')){
    if(typeof VEHICLES !== 'undefined'){
      for(var vid in VEHICLES){
        _load('icons/vehicles/' + vid + '.png'); _ok++;
      }
    }
    _load('icons/vehicles/card_bg.png'); _ok++;
    if(typeof MISSILE_VISUAL !== 'undefined'){
      for(var mid in MISSILE_VISUAL){
        var _roundIcon = MISSILE_VISUAL[mid] && MISSILE_VISUAL[mid].icon;
        if(_roundIcon){ _load('icons/vehicle-ammo/rounds/' + _roundIcon + '.png'); _ok++; }
      }
    }
    }
    // 僕人
    if(_on('servants')){
    if(typeof SERVANT_TYPES !== 'undefined'){
      for(var st in SERVANT_TYPES){
        _load('icons/servants/' + st + '.png'); _ok++;
      }
    }
    }
  } catch(e){ console.warn('[preloadStatic]', e); }
  return _ok;
}

window.preloadStaticAssets = preloadStaticAssets;

const heroAnim = { name:'walk', frame:0, lastUpdate:0, forcedEnd:0, eqSlot:null };
const battleHeroAnim = { name:'idle', frame:0, lastUpdate:0, forcedEnd:0 };
/* rev-eqslot: 哪些動畫「擁有」eqSlot / healItem。
   原本各處守衛寫死 name !== 'heal_melee' 就清 eqSlot，
   導致投擲（attack_melee）想隱藏武器也立刻被清掉 → 手上仍畫步槍。
   改為通用集合：動作動畫期間保留，切回 walk / idle 才清。 */
window._HERO_EQ_HOLD = ['heal_melee','attack_melee','fire_primary','fire_secondary','reload','switch_secondary','switch_melee','hurt'];
window._heroEqHolds = function(name){ return window._HERO_EQ_HOLD.indexOf(name) >= 0; };

/* rev-fix-hero-death-anim: 玩家倒地动画统一入口。记录 _deathStart 供渲染端计算 fallProgress。
 * 幂等：已在 dead 状态则不动，避免重生后立刻死亡时误重置。 */
window._playHeroDeath = function(){
/* rev-arm45: forcedEnd=Infinity + updateHeroAnim 的 dead 分支 → 停末幀，絕不自動回 walk */
if(typeof heroAnim === 'undefined') return;
if(heroAnim.name === 'dead') return;
heroAnim._deathFlip=window._unitCorpseFlip(window._combat&&window._combat.allies?window._combat.allies[0]:null,false);
heroAnim.name = 'dead';
heroAnim.frame = 0;
heroAnim.lastUpdate = _simNow();
heroAnim._deathStart = _simNow();
heroAnim.forcedEnd = Infinity;
heroAnim.eqSlot = null;
heroAnim.healItem = null;
};

function computeAnimFrame(animName, startAt, now){
  const a = GAME_ANIMS[animName] || GAME_ANIMS.idle;
  const interval = 1000 / a.fps;
  const elapsed = Math.max(0, now - startAt);
  let f = Math.floor(elapsed / interval);
  if(a.loop){ f = f % a.frameCount; }
  else if(f > a.frameCount - 1){ f = a.frameCount - 1; }
  return f;
}

/* 動畫切換只處理時鐘，不改變各系統原有的動作／移動判定。 */
function _puppetStateStart(previousName, previousStart, nextName, now){
  if(previousName === nextName && typeof previousStart === 'number') return previousStart;
  const fromGait = previousName === 'walk' || previousName === 'run';
  const toGait = nextName === 'walk' || nextName === 'run';
  if(fromGait && toGait && typeof previousStart === 'number'){
    const from = GAME_ANIMS[previousName], to = GAME_ANIMS[nextName];
    if(from && to){
      const cycles = Math.max(0, now - previousStart) * from.fps / (1000 * from.frameCount);
      const phase = cycles - Math.floor(cycles);
      return now - phase * (1000 * to.frameCount / to.fps);
    }
  }
  return now;
}

function updatePuppetMoveState(unit, moveName, now){
  const start = _puppetStateStart(unit._moveAnimName, unit._moveAnimStart, moveName, now);
  unit._moveAnimName = moveName;
  unit._moveAnimStart = start;
  return { name:moveName, startTime:start };
}

function setPuppetAnimState(target, nextName, now){
  if(!target) return;
  let previousStart = typeof target.animStart === 'number' ? target.animStart : target.lastUpdate;
  if(typeof target.lastUpdate === 'number' && typeof previousStart === 'number') previousStart = Math.max(previousStart, target.lastUpdate);
  const start = _puppetStateStart(target.name, previousStart, nextName, now);
  target.name = nextName;
  target.animStart = start;
  target.lastUpdate = start;
  target.frame = computeAnimFrame(nextName, start, now);
}

function _advancePuppetAnim(target, now){
  if(!target || !GAME_ANIMS[target.name]) return;
  let start = typeof target.animStart === 'number' ? target.animStart : target.lastUpdate;
  if(typeof start !== 'number') start = now;
  if(typeof target.lastUpdate === 'number' && target.lastUpdate > start) start = target.lastUpdate;
  target.animStart = start;
  target.frame = computeAnimFrame(target.name, start, now);
}

function updateHeroAnim(now){ _advancePuppetAnim(heroAnim, now); }
function updateBattleHeroAnim(now){ _advancePuppetAnim(battleHeroAnim, now); }

function getWeaponCfg(slot,id){return window.PuppetRig.weaponCfg(slot,id);}
function getTopCfg(id){return window.PuppetRig.topCfg(id);}

function _explorePlayerUnit(){
  var c=window._combat;if(c&&c.allies&&c.allies[0])return c.allies[0];
  var ex=window._explore;if(!ex)return null;
  if(!ex._playerUnit)ex._playerUnit={isPlayer:true};
  ex._playerUnit.hp=(typeof state!=='undefined'&&state.player)?state.player.hp:100;
  ex._playerUnit.worldX=ex.worldX||0;return ex._playerUnit;
}
function getExploreWeaponRightEdge(canvasW,canvasH){var R=window.PuppetRig;
var s=(canvasH*CHAR_HEIGHT_FACTOR)/386,gy=canvasH*0.95,cx=canvasW*EXPLORE_HERO_X_RATIO;
var eq=(typeof state!=='undefined'&&state.player&&state.player.equipped)||{};
var sl=_pmSlot(eq,heroAnim.eqSlot),id=sl?eq[sl]:null;
if(!id)return{x:cx,y:gy};
var unit=_explorePlayerUnit(),flip=window._unitFaceTarget(unit,false);
var m=window._withUnitWeaponPose(unit,flip,sl,id,function(){return R.muzzle(sl,id,_pmAnim(heroAnim.name),heroAnim.frame,flip);});
return m?{x:cx+s*(m.x-200),y:gy+s*(m.y-515)}:{x:cx,y:gy};}

function getPlayerMuzzlePos(){var R=window.PuppetRig;
var fx=document.getElementById('battle-fx');
var W=_viewW(fx),H=_viewH(fx);
var bt=(typeof battle!=='undefined')?battle:null;
var sw=(bt&&bt.playerCanvasW)?bt.playerCanvasW:220;
var sh=(bt&&bt.playerCanvasH)?bt.playerCanvasH:((typeof BATTLE_HERO_SPRITE_H==='number')?BATTLE_HERO_SPRITE_H:118);
var s=(sh*CHAR_HEIGHT_FACTOR)/386,gy=sh*0.95,cx=sw/2;
var eq=(typeof state!=='undefined'&&state.player&&state.player.equipped)||{};
var sl=_pmSlot(eq,bt?bt.weaponSlot:null),id=sl?eq[sl]:null;
var lx=cx,ly=gy-sh*0.4;
if(id){var flip=window._unitFaceTarget(bt,false),m=window._withUnitWeaponPose(bt,flip,sl,id,function(){return R.muzzle(sl,id,_pmAnim(battleHeroAnim.name),battleHeroAnim.frame,flip);});
if(m){lx=cx+s*(m.x-200);ly=gy+s*(m.y-515);}}
var px=bt?bt.px:0.15;return{x:(px*W-sw/2+lx)/W,y:ly/H};}

/* ===== rev-arm45: 兩手角色互換 + 右手持槍（唯一真相源） =====
前側手＝近側小臂；後側手＝遠側小臂。
面向右：右手 = front_arm；面向左：右手 = back_arm。
面向左時兩手互換角色（幾何 + 動畫 keys 同步互換）：
  front_arm 長度不變，遠端對齊原 back_arm 遠端；
  back_arm  w/h/pivot 同步 front_arm，近端＝原 front_arm 近端，上緣＝原 back_arm 上緣。
武器/物品沿用原 ox/oy 綁在右手方塊 → 等價錨點，不需任何抵肩補償。 */












/* rev-corpse-fit: 倒地包圍盒防裁切 —— 僅在會被畫布邊緣裁切時最小位移（所有渲染器同一規則）。
   +90° 面朝右：頭/盔向右伸 ~500 原圖單位、盔下緣向地面下伸 ~82；flip 鏡像。 */
window._corpseFit=function(px,py){/*PM-STANCE*/return{x:px,y:py};};
function drawBlockHero(ctx,canvasW,canvasH,animName,frameIdx,weaponSlotOverride,charHFactor,centerXRatio,legOverride,healItemId,fallProgress,flipXArg,throwItemId,poseUnit){
var R=window.PuppetRig;
var eq=(typeof state!=='undefined'&&state.player&&state.player.equipped)||{};
var s=(canvasH*(charHFactor||CHAR_HEIGHT_FACTOR))/386,gy=canvasH*0.95;
var cx=canvasW*((centerXRatio!=null)?centerXRatio:0.5);
var an=_pmAnim(animName),flip=!!flipXArg;
var sl=_pmSlot(eq,weaponSlotOverride),id=sl?eq[sl]:null,poseThrow=an==='attack_melee'&&throwItemId,poseSlot=poseThrow?'throwable':sl,poseId=poseThrow?throwItemId:id;

window._withUnitWeaponPose(poseUnit,flip,poseSlot,poseId,function(){R.draw(ctx,cx,gy,s,{anim:an,frame:frameIdx|0,flip:flip,slot:sl,weaponId:id,
head:eq.head,top:eq.top,healId:healItemId,throwId:throwItemId,ammoBox:_pmAmmo(id)});});}

function renderExploreHeroCanvas(){
  if(typeof currentTab === 'undefined' || currentTab !== 'explore') return;
  /* [v187 H33] 渲染层兜底：非 heal_melee 时清 eqSlot / healItem。
     即使 H32 因某种原因没跑（比如 tick 循环挂了），渲染层也保证不残留。 */
  if(typeof heroAnim !== 'undefined' && !(window._heroEqHolds && window._heroEqHolds(heroAnim.name))){
    if(heroAnim.eqSlot === '__hidden__') heroAnim.eqSlot = null;
    if(heroAnim.healItem) heroAnim.healItem = null;
  }
  const canvas = document.getElementById('hero-canvas');
  if(!canvas) return;
  const zone = document.getElementById('zone1');
  if(!zone) return;
  const w = _viewW(zone), h = _viewH(zone);
  /* 與載員一致使用至少 2× 背板；身體、武器與裝備共用同一繪製座標系。 */
  const _dpr = Math.max(2, window.getCanvasDpr ? window.getCanvasDpr(2) : 2);
  const _bw = Math.round(w * _dpr), _bh = Math.round(h * _dpr);
  if(canvas.width !== _bw || canvas.height !== _bh){ canvas.width = _bw; canvas.height = _bh; }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(_dpr, 0, 0, _dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const btr = window.BTRSupport;
  const clipH = (btr && btr.active) ? btr.playerClipH : 1.0;
  /* rev-fix-wreck-render-offset: wreck 阶段玩家已下车，offset 强制 0，兜底防 12px 跳变。 */
  const _isWreckPhaseRO = !!(btr && btr.active && (btr.phase === 'wreck' || btr.phase === 'wreckPause'));
  const offsetX = (btr && btr.active && !_isWreckPhaseRO) ? btr.playerXOffset : 0;
  if(clipH > 0.001){
    if(clipH < 1.0){
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, h * clipH);
      ctx.clip();
    }
    /* [v180 F6e] 只在 heal_melee 動畫時傳 healItem，避免其他動畫狀態渲染治療圖標 */
    /* [v184b H19-C] 只在 heal_melee 时传 eqSlot / healItem。
       v180 F6e 只改了 healItem，没改 eqSlot——healing 被打断后
       eqSlot='__hidden__' 残留，导致武器一直不显示。 */
    const _eqSlotH19 = heroAnim.eqSlot || null; /* rev-eqslot */
    const _healItemH19 = heroAnim.healItem || null; /* rev-eqslot */
    /* rev-fix-hero-death-progress: dead 状态基于 _deathStart 计算倒地进度 0→1（350ms） */
    let _fallProgressH = 1;
    if(heroAnim.name === 'dead' && heroAnim._deathStart){
      _fallProgressH = Math.min(1, (_simNow() - heroAnim._deathStart) / 350);
    }
    const _playerUnit = _explorePlayerUnit();
    const _attackAnim = heroAnim.name === 'fire_primary' || heroAnim.name === 'fire_secondary' || heroAnim.name === 'attack_melee';
    const _playerFlip = heroAnim.name==='dead' ? window._unitCorpseFlip(heroAnim,false) : window._unitFaceTarget(_playerUnit, (typeof heroAnim._moveFlipX==='boolean'?heroAnim._moveFlipX:false));
    const _doorPinned = !!(btr && btr.active && (btr.phase === 'arrive' ||
      (btr._disembarkPlan && !btr._disembarkPlan.playerDone && (btr.phase === 'exit' || btr.phase === 'wreckPause'))));
    const _doorRatio = _doorPinned && typeof window._vehicleDoorScreenRatio === 'function' ? window._vehicleDoorScreenRatio() : null;
    const _heroCenterRatio = _doorRatio !== null && typeof _doorRatio === 'number' ? _doorRatio : EXPLORE_HERO_X_RATIO + offsetX;
    if(heroAnim.name !== 'attack_melee') heroAnim.throwId = null;
    drawBlockHero(ctx, w, h, heroAnim.name, heroAnim.frame, _eqSlotH19, CHAR_HEIGHT_FACTOR, _heroCenterRatio, null, _healItemH19, _fallProgressH, _playerFlip, heroAnim.throwId || null, _playerUnit);
    if(clipH < 1.0) ctx.restore();
  }
}

function renderBattleHeroCanvas(){
  /* rev-hands: 治療 / 投擲不畫武器；上車依 playerClipH 裁切，完全登車則連 HUD 整塊隱藏 */
  const canvas = document.getElementById('hero-battle-canvas');
  if(typeof battle === 'undefined' || !battle){
    /* 結算後不得留下最後一幀玩家像素。 */
    if(canvas){
      const oldCtx = canvas.getContext('2d');
      oldCtx.setTransform(1, 0, 0, 1, 0, 0);
      oldCtx.clearRect(0, 0, canvas.width, canvas.height);
    }
    const oldHp = document.querySelector('.hero-f .hpbar-wrap');
    if(oldHp) oldHp.style.display = 'none';
    return;
  }
  if(!canvas) return;
  /* rev-hero-canvas-dpr: 背板對齊裝置像素，邏輯座標不變（drawBlockHero 仍收 w/h）。
     clientWidth 取整與 CSS 實寬有亞像素差，1:1 背板會再被縮放一次 → 邊緣糊。 */
  const w = _viewW(canvas,220);
  const h = _viewH(canvas,118);
  const _dpr = Math.max(2, window.getCanvasDpr ? window.getCanvasDpr(2) : 2);
  const _bw = Math.round(w * _dpr), _bh = Math.round(h * _dpr);
  if(canvas.width !== _bw || canvas.height !== _bh){ canvas.width = _bw; canvas.height = _bh; }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(_dpr, 0, 0, _dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const btr = window.BTRSupport;
  const _onBoard = !!(btr && btr.active);
  const _isWreck = !!(_onBoard && (btr.phase === 'wreck' || btr.phase === 'wreckPause'));
  /* 掃蕩越界後，載具會先停止渲染，Boss 要到下一幀才結算；
     這段期間仍是車內收尾，不是下車，禁止回退成完整玩家。 */
  const _bossSweep = window._isBossSweep && window._isBossSweep();
  const clipH = _onBoard ? btr.playerClipH : (_bossSweep ? 0 : 1.0);
  const _hpw = document.querySelector('.hero-f .hpbar-wrap');
  if(_hpw) _hpw.style.display = (clipH <= 0.01) ? 'none' : '';
  if(clipH <= 0.001) return;
  const offsetX = (_onBoard && !_isWreck) ? (btr.playerXOffset || 0) : 0;
  const overrideSlot = (battle.consuming || (battleHeroAnim.name === 'attack_melee' && battleHeroAnim.throwId)
    || battle.weaponSlot === 'throwable' || battleHeroAnim.eqSlot === 'hidden') ? 'hidden' : (battleHeroAnim.eqSlot || battle.weaponSlot);
  /* rev-grenade-hand-state:start —— 手上內容由狀態推導，消耗品與手雷互斥。
     手雷是武器：走 throwId（尺寸同飛行彈），不走消耗品的 healId。
     投擲欄＋有庫存 → 手上就是那顆；釋放後庫存遞減，自動換下一顆。 */
  var _handHealId = battle.consuming ? (battleHeroAnim.healItem || null) : null;
  if(battleHeroAnim.name !== 'attack_melee') battleHeroAnim.throwId = null;
  var _handThrowId = battleHeroAnim.throwId || ((!battle.consuming && battle.weaponSlot === 'throwable'
    && typeof getThrowableCount === 'function' && getThrowableCount() > 0)
    ? ((state.player.equipped && state.player.equipped.throwable) || null) : null);
  /* rev-grenade-hand-state:end */
  if(clipH < 1.0){
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h * clipH);
    ctx.clip();
  }
  const _attackAnimB = battleHeroAnim.name === 'fire_primary' || battleHeroAnim.name === 'fire_secondary' || battleHeroAnim.name === 'attack_melee';
  const _bossPlayerFlip = battleHeroAnim.name==='dead' ? window._unitCorpseFlip(battleHeroAnim,false) : window._unitFaceTarget(battle,(typeof battleHeroAnim._moveFlipX==='boolean'?battleHeroAnim._moveFlipX:false));
  drawBlockHero(ctx, w, h, battleHeroAnim.name, battleHeroAnim.frame, overrideSlot,
    CHAR_HEIGHT_FACTOR, 0.5 + offsetX, battleHeroAnim.legOverride || null, _handHealId, undefined, _bossPlayerFlip, _handThrowId, battle);
  if(clipH < 1.0) ctx.restore();
}


/* rev-fix-render-move: 從 23-garden-raid.js 搬移的繪製函數 */



function drawBucketUnit(ctx, u){
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(u.bx - u.topHalf, u.topY);
  ctx.lineTo(u.bx + u.topHalf, u.topY);
  ctx.lineTo(u.bx + u.botHalf, u.botY);
  ctx.lineTo(u.bx - u.botHalf, u.botY);
  ctx.closePath();
  ctx.fillStyle = '#9aa2aa';
  ctx.fill();
  ctx.strokeStyle = '#464d55';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}


function drawHandItemUnit(ctx, u){
  if(u.handItemType === 'sack'){
    const cx = u.bagX;
    const cy = u.bagY;
    ctx.save();
    ctx.fillStyle = '#ede4d3';
    ctx.strokeStyle = '#464d55';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    const topW = 42, topH = 31;
    ctx.beginPath();
    ctx.moveTo(cx - topW/2, cy - topH);
    ctx.lineTo(cx + topW/2, cy - topH);
    ctx.lineTo(cx, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const botW = 87, botH = 87;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + botW/2, cy + botH);
    ctx.lineTo(cx - botW/2, cy + botH);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if(u.handItemType === 'shovel'){
    const ax = u.anchorX;
    const ay = u.anchorY;
    const D_W = 30, D_H = 36;
    const HANDLE_LEN = 148, HANDLE_W = 6;
    const HEAD_W = 45, HEAD_H = 57;
    const forkY = ay + D_H;
    const handleBot = forkY + HANDLE_LEN;
    const headBot = handleBot + HEAD_H;
    ctx.save();
    ctx.strokeStyle = '#9a9a9a';
    ctx.lineWidth = HANDLE_W;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ax, forkY);
    ctx.lineTo(ax - D_W/2, ay);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ax, forkY);
    ctx.lineTo(ax + D_W/2, ay);
    ctx.stroke();
    ctx.lineWidth = HANDLE_W + 2;
    ctx.beginPath();
    ctx.moveTo(ax - D_W/2, ay);
    ctx.lineTo(ax + D_W/2, ay);
    ctx.stroke();
    ctx.lineWidth = HANDLE_W;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(ax, forkY);
    ctx.lineTo(ax, handleBot);
    ctx.stroke();
    ctx.fillStyle = '#8a8f95';
    ctx.strokeStyle = '#464d55';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ax - HEAD_W/2, handleBot);
    ctx.lineTo(ax + HEAD_W/2, handleBot);
    ctx.lineTo(ax + HEAD_W/2 + 2, headBot);
    ctx.lineTo(ax - HEAD_W/2 - 2, headBot);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#5a6068';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ax, handleBot + 5);
    ctx.lineTo(ax, headBot - 8);
    ctx.stroke();
    ctx.restore();
  } else if(u.handItemType === 'clipboard'){
    const w = 90, h = 110;
    const cx = u.armMidX;
    const cy = u.armMidY + 7;
    ctx.save();
    ctx.fillStyle = '#3a78c8';
    ctx.fillRect(cx - w/2, cy - h/2, w, h);
    ctx.restore();
  } else if(u.handItemType === 'flask'){
    const positions = u.flaskPositions || [];
    const R = 37;
    const NECK_W = 26;
    const NECK_H = 52;
    const halfNeck = NECK_W / 2;
    const BODY_OFFSET = R + NECK_H/2 - 3;
    for(const pos of positions){
      const cx = pos.x;
      const cy = pos.y + BODY_OFFSET;
      const neckTopY = cy - R - NECK_H;
      const neckBottomY = cy - R + 5;
      const _dy = neckBottomY - cy;
      const _angleRight = Math.atan2(_dy, halfNeck);
      const _angleLeft = Math.atan2(_dy, -halfNeck);
      ctx.save();
      ctx.fillStyle = 'rgba(80,138,100,0.92)';
      ctx.strokeStyle = '#1f3a2a';
      ctx.lineWidth = 8;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - halfNeck, neckTopY);
      ctx.lineTo(cx - halfNeck, neckBottomY);
      ctx.arc(cx, cy, R, _angleLeft, _angleRight, true);
      ctx.lineTo(cx + halfNeck, neckTopY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - halfNeck - 8, neckTopY);
      ctx.lineTo(cx + halfNeck + 8, neckTopY);
      ctx.stroke();
      ctx.fillStyle = 'rgba(180,230,200,0.55)';
      ctx.beginPath();
      ctx.ellipse(cx - R*0.32, cy - R*0.25, R*0.32, R*0.14, -0.4, 0, Math.PI*2);
      ctx.fill();
      ctx.restore();
    }
  }
}


function _raidDrawHuman(ctx,px,py,scale,equipped,equippedRarity,animName,frameIdx,weaponSlotOverride,servantType,flipX,hasBucket,handItem,noWorkerHelmet,legOverride,poseUnit){
var R=window.PuppetRig;var eq=equipped||{};
var an=_pmAnim(animName),flip=!!flipX;
var sl=_pmSlot(eq,weaponSlotOverride),id=sl?eq[sl]:null;
var wk=_pmWorker(servantType,noWorkerHelmet);

window._withUnitWeaponPose(poseUnit,flip,sl,id,function(){R.draw(ctx,px,py,scale,{anim:an,frame:frameIdx|0,flip:flip,slot:sl,weaponId:id,
head:eq.head,top:eq.top,colors:_pmColors(servantType),
bucket:!!hasBucket,handItem:handItem,worker:wk,ammoBox:_pmAmmo(id)});});}





function _raidDrawEnemy(ctx,px,py,scale,animName,frameIdx,enemyId,flipOverride,poseUnit){
var rid=enemyId;
if(typeof HUMAN_ENEMY_DATA!=='undefined'){
if(!HUMAN_ENEMY_DATA[enemyId]&&HUMAN_ENEMY_DATA['human_'+enemyId])rid='human_'+enemyId;
if(HUMAN_ENEMY_DATA[rid]){
if(!window._pmEqC)window._pmEqC={};
if(!window._pmEqC[rid]){var e=null;
try{if(typeof _getRandomEquipForEnemy==='function')e=_getRandomEquipForEnemy(rid);}catch(x){}
window._pmEqC[rid]=e||{head:'ssh68',top:'6b231',primary:'ak74'};}
var eq=window._pmEqC[rid]||{};
_raidDrawHuman(ctx,px,py,scale,eq,{},_pmAnim(animName),frameIdx|0,
_pmSlot(eq,null),'enemy',(typeof flipOverride==='boolean'?flipOverride:true),false,null,true,null,poseUnit);
return;}}
_raidDrawHuman(ctx,px,py,scale,{head:'ssh68',top:'6b231',primary:'ak74'},{},
_pmAnim(animName),frameIdx|0,'primary','enemy',(typeof flipOverride==='boolean'?flipOverride:true),false,null,true,null,poseUnit);}

