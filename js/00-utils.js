/* rev-remove-named-prefix-fix: 具名武器 id 无前缀，兼容旧存档 */
function parseNamedId(id){
  if(!id) return null;
  if(typeof WEAPONS === "undefined") return null;
  var p = id.split("_");
  if(p.length !== 4 || !WEAPONS[p[0]]) return null;
  return { baseId: p[0], mag: p[1] === "x" ? null : parseInt(p[1],10), scope: p[2] === "x" ? null : p[2], grip: p[3] === "x" ? null : p[3] };
}
function isNamedWeaponId(id){ return parseNamedId(id) !== null; }
function passengerGrenadeRefs(passenger){
  const out = [];
  if(!passenger || !Array.isArray(passenger.grenades)) return out;
  for(let i = 0; i < passenger.grenades.length; i++){
    let grenade = passenger.grenades[i];
    if(!grenade) continue;
    if(typeof grenade === 'string'){
      grenade = { id:grenade, rarity:'一般', held:false };
      passenger.grenades[i] = grenade;
    }
    if(!grenade.id) continue;
    if(typeof grenade.held !== 'boolean') grenade.held = false;
    out.push(grenade);
  }
  return out;
}
/* 槽位顯示名稱的唯一來源；新增槽位只需在這裡登記。 */
window.SLOT_LABELS = Object.freeze({
  primary:'主武器', secondary:'副武器', melee:'近戰武器', throwable:'投擲物', ammo:'彈藥',
  head:'頭盔', face:'面罩', top:'護甲', backpack:'背包', pants:'褲子', shoes:'鞋子',
  primaryWeapon:'主武器', helmet:'頭盔', body:'護甲', ammoPouch:'彈掛', ammoBox:'彈藥箱'
});
window.slotLabel = function(s){
  if(!s) return '';
  return window.SLOT_LABELS[s] || s;
};

/* ═══════════════════════════════════════════════════════════
 * 【術語鎖】本項目所有 *_DETECTABLE_R 一律讀作「該實體的可被發現半徑 R」。
 * 本項目沒有「主動探測距離」。
 * 開火條件（唯一一條）：dist ≤ R_目標 且 dist ≤ 自身射程
 * 由 window.canEngage(range, target, dist) 統一判定。
 * ═══════════════════════════════════════════════════════════ */

'use strict';
window.escapeHtml = function(s){
  if (s == null) return '';
  return String(s).replace(/[&<>"']/g, function(c){
    return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c];
  });
};
window.sortByRarityDesc = function(a, b){
  if (typeof RARITY_ORDER === 'undefined') return 0;
  return RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity);
};
/* 物品列表共用排序：稀有度降序 → 顯示名稱 → 資料 id。
   服務狀態、當前配置等其他主鍵由呼叫端先行處理，不在物品規則中混寫。 */
window.itemEntryName = function(entry){
  if(!entry) return '';
  if(entry.def && entry.def.name) return String(entry.def.name);
  if(entry.name) return String(entry.name);
  const id = entry.id || entry.cropId || entry.seedId || '';
  const currencyNames={food:'食物',liquor:'私酒',ammo:'彈藥',crop:'作物'};
  if(currencyNames[id]) return currencyNames[id];
  const def = id && typeof itemDef === 'function' ? itemDef(id) : null;
  if(def && def.name) return String(def.name);
  if(typeof CROPS !== 'undefined' && CROPS[id]) return String(CROPS[id].name || id);
  if(typeof SEEDS !== 'undefined' && SEEDS[id]) return String(SEEDS[id].name || id);
  if(typeof GARDEN_EXTRAS !== 'undefined' && GARDEN_EXTRAS[id]) return String(GARDEN_EXTRAS[id].name || id);
  return String(id);
};
window.sortItemEntries = function(a, b){
  const rarity = window.sortByRarityDesc(a, b);
  if(rarity !== 0) return rarity;
  const name = window.itemEntryName(a).localeCompare(window.itemEntryName(b), 'zh-Hant');
  if(name !== 0) return name;
  return String((a && (a.id || a.cropId || a.seedId)) || '').localeCompare(String((b && (b.id || b.cropId || b.seedId)) || ''));
};
window._collapseStates = window._collapseStates || {};
window.hasCrewTalent = function(role, talentId){
  if(typeof state === 'undefined' || !state.station || !state.station.crew) return false;
  var sid = state.station.crew[role];
  if(!sid) return false;
  var servants = state.servants || [];
  for(var i = 0; i < servants.length; i++){
    if(servants[i].id === sid){
      return Array.isArray(servants[i].talents) && servants[i].talents.indexOf(talentId) >= 0;
    }
  }
  return false;
};

/* 隱蔽加成與稀有度共用同一條換算：傳奇面罩 80m × (1 − 0.1 × 5) = 40m。 */
window.getItemDetectableMult = function(def,rarity){
  if(!def || typeof def.detectableMult !== 'number' || def.detectableMult <= 0) return 1;
  var mult = (typeof RARITY_MULT !== 'undefined' && RARITY_MULT[rarity || '一般']) || 1;
  return Math.max(.05,1 - (1 - def.detectableMult) * mult);
};

/* rev142: 統一的「可被發現半徑 R」查詢入口 */
window.getEntityDetectableR = function(entity){
  if(!entity) return 80;
  /* rev-known-target: 已選定的既有目標（掃蕩清單來自 defeatedBosses）沒有隱蔽性。
     術語鎖不變：A 對 B 開火 <=> dist <= R_B 且 dist <= A 自身射程；
     這裡只讓「已知目標」的 R_B = Infinity，武器射程閘門完全保留。 */
  if(entity._known) return Infinity;
  if(entity.isBoss){
    return (typeof window._bossDetectableR === 'function') ? window._bossDetectableR(entity.bossId) : 70;
  }
  if(entity.isVehicle){
    return (typeof window.getVehicleDetectableR === 'function') ? window.getVehicleDetectableR(entity.vehicleId) : 80;
  }
  /* 後院守衛同時是戰鬥載員，但使用自己的 40m 隱蔽；必須先於一般載員判定。 */
  if(entity.isGuard){
    return (typeof GARDEN_GUARD_DETECTABLE_R !== 'undefined') ? GARDEN_GUARD_DETECTABLE_R : 40;
  }
  if(entity.isPassenger){
    return (typeof SERVANT_DETECTABLE_R !== 'undefined') ? SERVANT_DETECTABLE_R : 80;
  }
  if(entity.isPlayer){
    var r = (typeof PLAYER_DETECTABLE_R === 'number') ? PLAYER_DETECTABLE_R : 80;
    var eq = (typeof state !== 'undefined' && state.player && state.player.equipped) ? state.player.equipped : {};
    var slots = ['head','face','top','pants','shoes','backpack'];
    for(var i = 0; i < slots.length; i++){
      var def = eq[slots[i]] && typeof itemDef === 'function' ? itemDef(eq[slots[i]]) : null;
      if(def && typeof def.detectableMult === 'number' && def.detectableMult > 0){
        var rarity = state.player.equippedRarity[slots[i]] || '一般';
        r *= window.getItemDetectableMult(def,rarity);
      }
    }
    return r;
  }
  if(entity.rarity && typeof ENEMY_DETECTABLE_R !== 'undefined'){
    return ENEMY_DETECTABLE_R[entity.rarity] || 225;
  }
  if(typeof entity.detectableR === 'number') return entity.detectableR;
  return 80;
};

/* 事件敵人的世界座標只有這一個初始化入口，索敵、氣泡與戰鬥名單共用。 */
window._ensureWorldEnemyPosition = function(enemy,ev,index){
  if(!enemy)return null;
  if(typeof enemy._initWorldX!=='number'||!isFinite(enemy._initWorldX)){
    var count=ev&&ev.content?ev.content.length:1,i=typeof index==='number'?index:0;
    enemy.worldX=(ev&&typeof ev.worldX==='number'?ev.worldX:0)+(i-(count-1)/2)*1.5;
    enemy._initWorldX=enemy.worldX;
  }
  return enemy.worldX;
};
/* rev-fix-detect-bubble: 「已發現的敵人」收集器（探索世界）。
   氣泡＝發現指示器，距離門檻一律取敵人自身的可被發現半徑
   （ENEMY_DETECTABLE_R：稀有度越高越難被發現，精品 90m、傳奇 45m），
   不再被玩家自身的隱蔽半徑截短 —— 玩家穿傳奇面罩時原本會把 90m 的敵人壓到 40m 才出現氣泡。
   交火（可射擊／可接戰）仍由 canEngage 與武器射程把關，發現與交火是兩件事。 */
var _spottedCache = { ex: null, px: NaN, pz: NaN, t: 0, list: [] };
window._collectSpottedEnemies = function(ex, px){
  var out = [];
  if(!ex || !Array.isArray(ex.nodes)) return out;
  var base = (typeof px === 'number' && isFinite(px)) ? px : ex.worldX, observerZ = _unitWorldZ(ex);
  /* 每幀都掃整張地圖太浪費：位移小於 0.5m 或 250ms 內直接沿用上一次結果。 */
  var _now = _simNow();
  if(_spottedCache.ex === ex && Math.abs(base - _spottedCache.px) < 0.5 && Math.abs(observerZ - _spottedCache.pz) < 0.5 && (_now - _spottedCache.t) < 250) return _spottedCache.list;
  for(var i = 0; i < ex.nodes.length; i++){
    var node = ex.nodes[i];
    if(!node || !Array.isArray(node.events)) continue;
    for(var j = 0; j < node.events.length; j++){
      var ev = node.events[j];
      if(!ev || ev.type !== 'combat' || ev.cleared || !ev.content || !ev.content.length) continue;
      for(var k = 0; k < ev.content.length; k++){
        var enemy = ev.content[k];
        if(!enemy || enemy.hp <= 0) continue;
        window._ensureWorldEnemyPosition(enemy,ev,k);
        var R = window.getEntityDetectableR(enemy);
        if(_unitDistance(enemy,{worldX:base,worldZ:observerZ}) > R) continue;
        out.push(enemy);
      }
    }
  }
  _spottedCache = { ex: ex, px: base, pz: observerZ, t: _now, list: out };
  return out;
};

/* rev142: 統一交戰判定——目標須在「自身的可被發現距離」內、且在自己的射程內 */
/* 車站與車載彈藥的讀取入口；支援快照規則在下方唯一實現。 */
/* rev-fix-charlayer-common: 角色 layer 任意角點 → canvas 歸一化座標
 * 供探索手部、Boss 釋放幀手部、後院長官槍口等共用；
 * 調用方傳入自己的 canvas 尺寸、scale、centerX/groundY 像素，函數內部做「pivot + key 旋轉」再映射。
 * u/v: 0..1，在 layer 本地矩形上的相對位置（右上頂點 = u:1, v:0）
 * opts: {
 *   animName, frameIdx,
 *   canvasW, canvasH,           // 歸一化基準（screen px）
 *   scale,                      // 角色繪製縮放比 = spriteH * CHAR_HEIGHT_FACTOR(_BATTLE) / 386
 *   centerX_px, groundY_px,     // 角色中心 / 腳底在 screen 的 px（角色 pivot 對齊處）
 *   layerOverride               // 可選，直接傳 layer 定義，跳過 _gameLayerDef 查找
 * }
 * 回傳 { x, y } 歸一化到 [0..1]，以 canvasW/canvasH 為單位 */
window.getCharLayerCornerN = function(layerId, u, v, opts){
  opts = opts || {};
  const cw = opts.canvasW || 400, ch = opts.canvasH || 500;
  if(!cw || !ch) return { x: 0.25, y: 0.5 };
  if(window.PuppetRig && typeof window.PuppetRig.point === 'function'){
    const rp = window.PuppetRig.point(layerId, opts.flip ? 1 - u : u, v, opts.animName || 'idle', opts.frameIdx || 0, !!opts.flip);
    if(rp){
      const rs = opts.scale || 1, rx = (opts.centerX_px || cw * 0.25) + rs * (rp.x - 200), ry = (opts.groundY_px || ch * 0.95) + rs * (rp.y - 515);
      return { x: rx / cw, y: ry / ch };
    }
  }
  const L = opts.layerOverride || (typeof window._gameLayerDef === 'function'
    ? window._gameLayerDef(layerId)
    : null);
  if(!L) return { x: 0.25, y: 0.5 };
  const anim = (typeof GAME_ANIMS !== 'undefined' && GAME_ANIMS[opts.animName || 'idle']) || null;
  const fc = anim ? anim.frameCount : 1;
  const fi = anim ? (((opts.frameIdx || 0) % fc) + fc) % fc : 0;
  const key = (anim && anim.keys && anim.keys[L.id] && anim.keys[L.id][fi]) || { rot:0, dx:0, dy:0 };

  const B = { x: 30, y: 30, w: 340, h: 460 };
  const ORIG_FOOT_X = 200, ORIG_FOOT_Y = 515;
  const scale = opts.scale || 1;
  const cx = B.x + B.w * (L.x + (key.dx || 0) * 0.01);
  const cy = B.y + B.h * (L.y + (key.dy || 0) * 0.01);
  const w = B.w * L.w, h = B.h * L.h;
  const px = w * L.pivot.x, py = h * L.pivot.y;

  const offX = w * u - px;
  const offY = h * v - py;
  const rot = ((L.rot || 0) + (key.rot || 0)) * Math.PI / 180;
  const cR = Math.cos(rot), sR = Math.sin(rot);
  const rOffX = offX * cR - offY * sR;
  const rOffY = offX * sR + offY * cR;

  const canvasX = (cx + rOffX) - ORIG_FOOT_X;
  const canvasY = (cy + rOffY) - ORIG_FOOT_Y;

  const screenX = (opts.centerX_px || cw * 0.25) + scale * canvasX;
  const screenY = (opts.groundY_px || ch * 0.95) + scale * canvasY;
  return { x: screenX / cw, y: screenY / ch };
};
/* 支援期間讀出車快照；平時讀車站與彈藥庫。全項目只有這一組定義。 */
window._getLiveStation = function(){
  const support = window.BTRSupport;
  if(support && support.active && support._snap) return support._snap;
  return state.station || { crew:{}, passengers:[] };
};
window._getLiveVehicleAmmo = function(vid){
  const support = window.BTRSupport;
  if(support && support.active && support._ammoSnap && support._ammoSnap[vid]) return support._ammoSnap[vid];
  return state.vehicleAmmo && state.vehicleAmmo[vid];
};

/* Boss 掃蕩上車後不得下車；所有相位與戰鬥模組共用同一個模式判定。 */
window._isBossSweep = function(){
  return !!(window.BossModule && window.BossModule.battle && window.BossModule.battle.sweep);
};
/* 日誌場景讀實際會話，不由「載具／探索」外觀或呼叫頁面猜測。 */
window._combatLogScene = function(session){
  const c=session||window._combat;
  return (window._isBossSweep()||(c&&(c.sweep||c._sweep||c.sceneType==='boss')))?'combat':'explore';
};

/* 世界推進速度唯一出口：載具活動時讀它的實際動力學速度；
   探索與掃蕩只把同一份速度用於各自座標積分。車毀且玩家已下車後才回到步行速度。 */
window._currentWorldSpeed = function(){
  var support = window.BTRSupport;
  if(support && support.active && support.phase !== 'wreck' && typeof support._vehicleSpeed === 'number'){
    return support._vehicleSpeed;
  }
  var b = (window.BossModule && window.BossModule.battle) ? window.BossModule.battle : null;
  if(b && b.active && b.sweep && typeof b._worldSpeed === 'number') return b._worldSpeed;
  if(b && b.active && !b.sweep && b.moveDir){
    var step = (typeof PLAYER_MOVE_SPEED_MPS !== 'undefined') ? PLAYER_MOVE_SPEED_MPS : 5;
    return Math.abs(step);
  }
  return (window._explore && window._explore._currentSpeed) || 0;
};
window.canEngage = function(attackerRange, targetOrR, dist){
  var R;
  if(typeof targetOrR === 'number') R = targetOrR;
  else R = window.getEntityDetectableR(targetOrR);
  return dist <= R && dist <= attackerRange;
};

/* rev-fix-position: 从 16-combat.js 移入。纯函数，无依赖，供 16（_renderTracers）与 23（防御战 tracer）共用。 */
window._hexToRgba = function(hex, a){
  if(!hex) return 'rgba(255,255,255,' + a + ')';
  if(hex.indexOf('rgb') === 0) return hex.replace(')', ', ' + a + ')').replace('rgb(', 'rgba(');
  const h = hex.replace('#','');
  const r = parseInt(h.substring(0,2),16);
  const g = parseInt(h.substring(2,4),16);
  const b = parseInt(h.substring(4,6),16);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
};


/* ===== rev-unify:start ===== */
/* ============================================================
   rev-unify: 距離數字唯一格式化器。
   規則完全照探索 _renderFrames 現行：< 1m 保留一位小數，否則整數。
   探索右側氣泡 / 左側載員氣泡 / 後院氣泡 / Boss 氣泡 / Boss 虛影標籤
   一律呼叫此函式，任何一处改規則不會再造成场景間不一致。
   ============================================================ */
window._fmtDistN = function(d){
  var v = (typeof d === "number" && isFinite(d)) ? Math.abs(d) : 0;
  return v < 1 ? v.toFixed(1) : String(Math.round(v));
};
window._fmtElapsed = function(ms){
  var seconds=Math.max(0,Math.floor((Number(ms)||0)/1000)),hours=Math.floor(seconds/3600),minutes=Math.floor((seconds%3600)/60),secs=seconds%60;
  if(hours>0)return hours+' 小時'+(minutes?' '+minutes+' 分':'');
  if(minutes>0)return minutes+' 分'+(secs?' '+secs+' 秒':'');
  return secs+' 秒';
};
/* ===== rev-unify:end ===== */

/* ===== 事件歸屬（執行期索引，不進存檔物件圖） =====
   敵人 → 事件 的反向參考掛在敵人身上會與 event.content 形成 JSON 循環，
   使 JSON.stringify(state) 拋錯、存檔靜默失敗。改以 WeakMap 側表保存。 */
const _enemyEventRef = new WeakMap();
window._setEnemyEvent = function(en, ev){
  if(!en || typeof en !== 'object') return;
  if(ev) _enemyEventRef.set(en, ev); else _enemyEventRef.delete(en);
};
window._getEnemyEvent = function(en){
  if(!en || typeof en !== 'object') return null;
  return _enemyEventRef.get(en) || null;
};

/* ===== 載員戰位（世界米，唯一真相源） =====
   顯式戰位表：前兩名拉開大空隙讓出玩家（+0.7 / -0.8，中間 1.5m），
   其後每名間距 0.6m（>= 身體寬 0.5m，不重疊）。
   螢幕外的載員不硬塞進畫面 —— 由左側氣泡 + 倒地補位機制補償。
   targetX 一律回到玩家錨點，screenX 完全由 worldX 決定；
   追趕 / 補位 / 氣泡距離全讀同一表。 */
window._PT_SLOT_DX = [0.7, -0.8, -1.4, -2.0, -2.6, -3.2, -3.8, -4.4];
window._ptSyncSlots = function(ex){
  if(!ex || !Array.isArray(ex.passengersFollowing)) return;
  var hr = (typeof EXPLORE_HERO_X_RATIO === 'number') ? EXPLORE_HERO_X_RATIO : 0.25;
  var T = window._PT_SLOT_DX;
  var L = ex.passengersFollowing;
  for(var i = 0; i < L.length; i++){
    var it = L[i];
    if(!it || it._retreating) continue;
    var tx = (typeof it.targetX === 'number') ? it.targetX : hr;
    /* targetX 由 _updatePT 按存活順位寫入：0.35→0、0.15→1、-0.12-0.12*(j-2)→j。
       倒地者 targetX 停在 hr，rank=-1 → 保留原戰位（屍體随背景左移）。 */
    var rank = -1;
    if(Math.abs(tx - 0.35) < 1e-6) rank = 0;
    else if(Math.abs(tx - 0.15) < 1e-6) rank = 1;
    else if(tx < -0.12 + 1e-6) rank = 2 + Math.round((-0.12 - tx) / 0.12);
    if(rank >= 0){
      it._slotDX = (rank < T.length) ? T[rank] : (T[T.length-1] - 0.6 * (rank - T.length + 1));
    } else if(typeof it._slotDX !== 'number'){
      it._slotDX = 0;
    }
    it.targetX = hr;
  }
  var c = window._combat;
  if(c && Array.isArray(c.allies)){
    for(var j = 1; j < c.allies.length; j++){
      var a = c.allies[j];
      if(!a || !a.isPassenger || !a.srv) continue;
      for(var q = 0; q < L.length; q++){
        if(L[q].srv && L[q].srv.id === a.srv.id){ a._slotDX = L[q]._slotDX || 0; break; }
      }
    }
  }
};

/* 上下車只共用淡入淡出完成時間；世界位移由各自的正常移動狀態機負責。 */
window.DISEMBARK_CLIP_MS = 600;

/* ===== 瞄準點建立／更新 → 完成對準 → 允許射擊 =====
   只有瞄準點的建立與更新會啟動對準；目標分類、武器分類與動作分類都不重置它。 */
window.ENGAGE_AIM_DURATION_MS = 800;
window.ENGAGE_AIM_REACQUIRE_DEG = 6;
window.ENGAGE_AIM_REACQUIRE_DEPTH_M = 1;
window.READY_WEAPON_ELEVATION = 25;
window.RECOIL_VISUAL_GAIN = 6;
window.PUPPET_DEPTH_PX_PER_M = 24;
function _engageAimDuration(){var v=Number(window.ENGAGE_AIM_DURATION_MS);return isFinite(v)&&v>0?Math.max(50,Math.min(5000,v)):800;}
function _engageNow(now){return typeof now==='number'?now:_simNow();}
function _engageEase(t){t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);}
function _engageAngleDelta(a,b){var d=a-b;while(d>180)d-=360;while(d<=-180)d+=360;return d;}
function _unitWorldX(unit){
  if(!unit)return 0;
  if(typeof unit.worldX==='number')return unit.worldX;
  return typeof unit.playerWorldX==='number'?unit.playerWorldX:0;
}
function _unitWorldZ(unit){
  if(!unit)return 0;
  /* worldZ 是唯一絕對深度；_ballisticZ 只作舊資料後備，不得覆蓋它。 */
  if(typeof unit.worldZ==='number')return unit.worldZ;
  if(typeof unit.playerWorldZ==='number')return unit.playerWorldZ;
  if(typeof unit._ballisticZ==='number')return unit._ballisticZ;
  return unit.z||0;
}
window._unitDistance = function(a,b){
  if(!a||!b)return Infinity;
  return Math.hypot(_unitWorldX(a)-_unitWorldX(b),_unitWorldZ(a)-_unitWorldZ(b));
};
function _unitShoulderReference(flip){
  var fallback={x:0,y:1.3},R=window.PuppetRig,B=R&&R.B;
  if(!B)return fallback;
  var face=flip?'L':'R',anim=B.anim[face]&&B.anim[face].idle,frame=anim&&anim.f&&anim.f[0];
  if(!frame)return fallback;
  var arm=R.armInfo(frame.L[B.ix.front_upper_arm],frame.L[B.ix.front_forearm],B.uv[face]);
  if(!arm||!arm.S)return fallback;
  var scale=(typeof PLAYER_HEIGHT_M==='number'?PLAYER_HEIGHT_M:1.7)/386;
  /* 只讀現版骨架的肩部旋轉樞紐，不以動作、技能或場景推導角度。 */
  return{x:(arm.S.x-B.foot[0])*scale,y:(B.foot[1]-arm.S.y)*scale};
}
window._unitAutoAimPoint = function(unit,target,weaponId){
  if(_unitPoseDead(unit)||_unitPoseDead(target)||!target||typeof target.worldX!=='number')return null;
  if(typeof battle!=='undefined'&&unit===battle&&typeof window._bossAimMeters==='function'){
    var bossAim=window._bossAimMeters();if(bossAim&&typeof bossAim.aimWX==='number'&&typeof bossAim.aimY==='number')return{x:bossAim.aimWX,y:bossAim.aimY,z:bossAim.aimZ||0,target:target};
  }
  var aimY=.85;
  try{if(typeof window._getWeaponAimY==='function')aimY=window._getWeaponAimY(weaponId||null,null,null,target);}catch(e){}
  try{if(typeof window._skillAimSolution==='function'){
    var owner=unit.isPlayer?'player':(unit.isPassenger?'ally':'enemy');
    var solved=window._skillAimSolution(weaponId||null,null,target,unit,aimY,30,owner);if(solved&&typeof solved.aimY==='number')aimY=solved.aimY;
  }}catch(e){}
  return{x:target.worldX,y:aimY,z:_unitWorldZ(target),target:target};
};
function _unitPoseDead(unit){return !!(unit&&(unit.hp<=0||unit.playerHp<=0||unit.alive===false||unit._injuredDown||unit._deathStart||unit.animName==='dead'||unit.animName==='death'));}
/* 重瞄起點只保存武器對準的基礎角度。後座是本次射擊的暫態偏移，
   若把含後座的畫面角度寫回起點，同一幀多次查槍口／切換目標就會反覆累加。 */
function _unitAimTransitionElevation(unit){
  if(unit&&typeof unit._aimBaseElevation==='number'&&isFinite(unit._aimBaseElevation))return unit._aimBaseElevation;
  if(unit&&typeof unit._aimVisualElevation==='number'&&isFinite(unit._aimVisualElevation))return unit._aimVisualElevation;
  return window.READY_WEAPON_ELEVATION;
}
window._unitAimPointTrack = function(unit,point,now,forceReacquire){
  if(!unit)return false;now=_engageNow(now);
  if(_unitPoseDead(unit)){
    if(!unit._aimDeathHandled){
      if(unit._aimPoint||typeof unit._aimVisualElevation==='number'){
        unit._aimFromElevation=_unitAimTransitionElevation(unit);
        unit._aimStartAt=now;
      }
      unit._aimDeathHandled=true;
    }
    unit._aimPoint=null;unit._aimTarget=null;unit._aimReadyAt=0;return false;
  }
  unit._aimDeathHandled=false;
  if(!point||!isFinite(point.x)||!isFinite(point.y)||(typeof point.z==='number'&&!isFinite(point.z))){
    /* 只有「原有瞄準點被清除」的那一幀啟動退戒備；後續空點更新不得重設時間。 */
    if(unit._aimPoint){
      unit._aimFromElevation=_unitAimTransitionElevation(unit);
      unit._aimStartAt=now;
    }
    unit._aimPoint=null;unit._aimTarget=null;unit._aimReadyAt=0;return false;
  }
  var old=unit._aimPoint,oldTarget=unit._aimTarget||null,newTarget=point.target||null,next={x:point.x,y:point.y,z:point.z||0},reacquire=!!forceReacquire||!old||oldTarget!==newTarget;
  if(!reacquire){
    var before=window._unitAimPointElevation(unit,old),after=window._unitAimPointElevation(unit,next),angleLimit=Number(window.ENGAGE_AIM_REACQUIRE_DEG),depthLimit=Number(window.ENGAGE_AIM_REACQUIRE_DEPTH_M);
    if(!isFinite(angleLimit)||angleLimit<=0)angleLimit=6;if(!isFinite(depthLimit)||depthLimit<=0)depthLimit=1;
    var ux=_unitWorldX(unit);reacquire=Math.abs(_engageAngleDelta(after,before))>=angleLimit||Math.abs((next.z||0)-(old.z||0))>=depthLimit||((old.x<ux)!==(next.x<ux));
  }
  if(reacquire){
    unit._aimFromElevation=_unitAimTransitionElevation(unit);
    unit._aimStartAt=now;
  }
  unit._aimPoint=next;unit._aimTarget=newTarget;unit._aimReadyAt=unit._aimStartAt+_engageAimDuration();return true;
};
window._unitAimReady = function(unit,point,now){
  now=_engageNow(now);if(!window._unitAimPointTrack(unit,point,now))return false;
  return now-unit._aimStartAt>=_engageAimDuration();
};
window._unitAimPointElevation = function(unit,point,flip){
  if(!unit||!point)return window.READY_WEAPON_ELEVATION;
  /* 目標高度以向上為正；畫布旋轉以向下為正，兩者必須反號換算。 */
  var shoulder=_unitShoulderReference(flip),ux=_unitWorldX(unit)+shoulder.x,uz=_unitWorldZ(unit),dx=Math.abs(point.x-ux),dz=Math.abs((point.z||0)-uz),distance=Math.max(.05,Math.hypot(dx,dz)),angle=-Math.atan2(point.y-shoulder.y,distance)/(Math.PI/180);
  return Math.max(-65,Math.min(65,angle));
};
window._unitWeaponPose = function(unit,flip,weaponId,now){
  now=_engageNow(now);var ready=window.READY_WEAPON_ELEVATION,elevation=ready,progress=1,depth=0,recoilDeg=0;
  if(unit){
    if(_unitPoseDead(unit))window._unitAimPointTrack(unit,null,now);
    var point=unit._aimPoint,from=typeof unit._aimFromElevation==='number'?unit._aimFromElevation:ready;
    var projected=unit._aimWorldAngleOverride;
    var targetElevation=(typeof projected==='number'&&isFinite(projected))?(flip?_engageAngleDelta(180,projected):projected):(point?window._unitAimPointElevation(unit,point,flip):ready);
    progress=Math.max(0,Math.min(1,(now-(unit._aimStartAt||now))/_engageAimDuration()));
    elevation=from+(targetElevation-from)*_engageEase(progress);
    if(point){depth=((point.z||0)-_unitWorldZ(unit))*window.PUPPET_DEPTH_PX_PER_M;}
    /* 對準進度與後座分層保存：重瞄只讀 base，顯示角度仍完整包含後座。 */
    unit._aimBaseElevation=elevation;
    var rec=unit._shotRecoil;
    if(rec&&rec.mrad>0){var rt=Math.max(0,Math.min(1,(now-rec.at)/(rec.resetMs||unit._chainResetMs||600)));recoilDeg=Math.min(18,rec.mrad*.0572958*window.RECOIL_VISUAL_GAIN)*(1-_engageEase(rt));elevation-=recoilDeg;}
    unit._aimVisualElevation=elevation;
  }
  return{worldAngle:(flip?180-elevation:elevation),elevation:elevation,depth:depth,recoilDeg:recoilDeg,progress:progress,ready:!!(unit&&unit._aimPoint&&progress>=1)};
};
window._withUnitWeaponPose = function(unit,flip,slot,weaponId,fn){
  var R=window.PuppetRig;if(!R||typeof R.setPose!=='function')return fn();
  var pose=null;if(unit){
    if(!weaponId||!R.weaponCfg(slot,weaponId)){slot='melee';weaponId='6kh2';}
    var p=window._unitWeaponPose(unit,flip,weaponId);pose={worldAngle:p.worldAngle,depth:p.depth,slot:slot,weaponId:weaponId,compression:Math.max(0,Math.min(1,unit._weaponCompression||0))};
  }
  R.setPose(pose);try{return fn();}finally{R.setPose(null);}
};

/* ===== 所有單位共用的武器選擇與槍口淨空 =====
   目標盒、瞄準姿態與槍口世界座標由同一入口判定；模式只提供目標與裝備狀態。 */
function _muzzleClearOfTarget(unit,target,w,useCompression){
  if(!w||!w.def||w.def.slot==='melee') return {clear:true,compression:0};
  const previous = unit._weaponCompression || 0;
  const session = unit._combatSession;
  if(session && typeof session.getMuzzleClearance === 'function') return session.getMuzzleClearance(unit,target,w,useCompression);
  if(!useCompression) unit._weaponCompression = 0;
  let mz = null;
  if(typeof battle !== 'undefined' && unit === battle) mz = getPlayerMuzzlePos();
  else if(unit.isPlayer) mz = _getPlayerMuzzlePosFoot();
  else if(unit.isPassenger) mz = _getPassengerMuzzlePos(unit);
  else mz = _getEnemyMuzzlePos(unit,target);
  const bossScene = window.BossModule && window.BossModule.battle && (unit === battle || unit.isSquadMember || (typeof currentTab !== 'undefined' && currentTab === 'combat'));
  const world = mz ? (bossScene && window._bossMuzzleWorldFromN ? window._bossMuzzleWorldFromN(unit,mz) : _exploreMuzzleWorldFromN(unit,mz)) : null;
  const result = world ? window._muzzleTargetClearance(_unitWorldX(unit),world.x,target) : null;
  unit._weaponCompression = result && !useCompression ? result.compression : previous;
  if(result) result.world = world;
  return result || {clear:false,compression:0};
}
function _muzzleShotOption(unit,target,w){
  if(!w||!w.def||w.def.slot==='melee') return true;
  if(_muzzleClearOfTarget(unit,target,w).clear) return true;
  if(w.def.type!=='手槍') return false;
  unit._weaponCompression = 1;
  return _muzzleClearOfTarget(unit,target,w,true).clear;
}
function _updateWeaponCompression(unit,target){
  if(!unit) return;
  if(!target || typeof target.worldX !== 'number' || _unitDistance(target,unit) > 2){ unit._weaponCompression = 0; return; }
  let w = null;
  if(unit.isPlayer) w = _getPW();
  else if(unit.isPassenger) w = unit.weapon;
  else { const active = _pmActiveWeapon(unit), id = active && active.id, def = id && ((typeof WEAPONS !== 'undefined') ? WEAPONS[id] : null); if(def) w = {id:id,slot:active.slot,def:def}; }
  if(w) _muzzleClearOfTarget(unit,target,w);
}
function _playerTargetForWeapon(p,w,alive){
  const range = _rangeOfWeaponDef(w.def), candidates = [];
  for(const target of alive || []){
    /* 射程內先建立攻擊目標；掩體是否擋住、能否穿透由實彈碰撞結算。
       不得用縮短後的 coverRange 延遲選靶，否則 120m 武器會繼續前進。 */
    if(window.canEngage(range,target,_unitDistance(target,p))) candidates.push(target);
  }
  candidates.sort(function(a,b){return _unitDistance(a,p)-_unitDistance(b,p);});
  return candidates[0] || null;
}
/* 選定槽位：戰鬥中手動點選的槽位優先（且該槽仍裝備武器），否則取
   主武器 → 副武器 → 近戰 中第一個裝備了武器的格子。
   每次都由當前裝備狀態推導：解除裝備或切換點選，最高優先級立刻跟著變。 */
function _slotHasWeapon(slot){
  const id = state.player.equipped[slot];
  return !!(id && typeof itemDef === 'function' && itemDef(id));
}
function _preferredWeaponSlot(){
  const manual = (typeof battle !== 'undefined' && battle && battle.manualSlot) ? battle.manualSlot : null;
  if(manual && _slotHasWeapon(manual)) return manual;
  const order = ['primary','secondary','melee'];
  for(let i = 0; i < order.length; i++) if(_slotHasWeapon(order[i])) return order[i];
  return 'primary';
}
function _playerWeaponForTargets(p,alive,now){
  const boss = typeof battle !== 'undefined' && p === battle, c = boss ? null : window._combat;
  const previousSlot = boss ? p.weaponSlot : (c && c._activeSlot) || 'primary';
  /* 選定槽位（玩家手動／預設）與當前生效槽位是兩件事：
     應急鏈（無彈、槍口受阻）只改生效槽位；應急結束後自動回到選定槽位。 */
  const preferredSlot = _preferredWeaponSlot();
  const previousWeapon = boss ? p.weapon : null, previousRange = boss ? p.playerWeaponRangeM : null;
  const previousEq = !boss && typeof heroAnim !== 'undefined' ? heroAnim.eqSlot : null, previousCompression = p._weaponCompression || 0;
  function attempt(slot){
    let w;
    if(boss){
      if(!slotCanFire(slot)) return null;
      w = equippedWeapon(slot);
      p.weapon = w;p.weaponSlot = slot;p.playerWeaponRangeM = _rangeOfWeaponDef(w.def);
      /* 選定槽位超出射程只停火，不把「打不到」當成自動切槍理由。 */
      if(!isAimPartInRange()) return slot === preferredSlot ? {weapon:w,target:null} : null;
    } else {
      w = _getPW(slot);if(!w) return null;
      if(typeof heroAnim !== 'undefined') heroAnim.eqSlot = slot;
    }
    const target = boss ? p.bossTarget : _playerTargetForWeapon(p,w,alive);
    if(!target) return slot === preferredSlot ? {weapon:w,target:null} : null;
    return _muzzleShotOption(p,target,w) ? {weapon:w,target:target} : null;
  }
  let selected = null;
  /* 選定槽位優先；只有它真的無法接戰時才按備用順序切換（應急鏈）。 */
  const slotOrder = [preferredSlot || 'primary'];
  for(const slot of ['primary','secondary','melee']) if(slotOrder.indexOf(slot) < 0) slotOrder.push(slot);
  for(const slot of slotOrder){
    selected = attempt(slot);
    if(selected){if(slot !== previousSlot){if(boss) switchBattleWeapon(slot);else _playSwitch(now,selected.weapon.slot !== 'melee');}break;}
  }
  if(!selected){
    if(boss){p.weapon = previousWeapon;p.weaponSlot = previousSlot;p.playerWeaponRangeM = previousRange;}
    else {c._activeSlot = previousSlot;if(typeof heroAnim !== 'undefined') heroAnim.eqSlot = previousEq;}
    p._weaponCompression = previousCompression;
    selected = boss ? null : {weapon:_getPW(previousSlot),target:null};
  }
  return selected;
}
function _enemyWeaponForTarget(e,p){
  const previous = e._activeWeapon, previousCompression = e._weaponCompression || 0, exhausted = e._exhaustedWeapons || {};
  for(const w of [e.primaryWeapon,e.secondaryWeapon,e.melee]){
    if(!w || !w.id || exhausted[w.id]) continue;
    const def = (typeof WEAPONS !== 'undefined') ? WEAPONS[w.id] : null;
    if(!def) continue;
    e._activeWeapon = w;
    const range = _rangeOfWeaponDef(def);
    if(!window.canEngage(range,p,_unitDistance(p,e))) continue;
    if(def.slot === 'melee') return w;
    if(_muzzleShotOption(e,p,{id:w.id,slot:(e.primaryWeapon===w?'primary':'secondary'),def:def})) return w;
  }
  e._activeWeapon = previous;
  e._weaponCompression = previousCompression;
  return null;
}

/* ===== 所有單位共用的攻擊朝向 =====
   攻擊時只認本次目標的世界座標；位移方向由各自的移動狀態機處理，
   不再按玩家、載員、守衛或敵方分別推導射擊朝向。 */
window._unitSetAttackTarget = function(unit, target){
  if(unit && target && typeof target.worldX === 'number') unit._attackTarget = target;
  return target || null;
};
window._battleCanPlayerMove = function(unit, now){
  if(!unit||unit!==battle||typeof unit.moveDir!=='number'||unit.moveDir===0)return false;
  now=typeof now==='number'?now:_simNow();
  const lock=typeof window._battleMoveLock==='function'?window._battleMoveLock(now):0;
  /* hitstop 期間雙向都停止實際位移，但保留本次搖桿輸入；時間到自然恢復。 */
  if(typeof unit._hurtMoveLockUntil==='number'&&now<unit._hurtMoveLockUntil)return false;
  return !unit.consuming&&!unit.reloading&&lock<2&&
    (unit.moveDir<0||(!unit.firing&&now>=(unit.shotLockUntil||0)&&lock===0));
};
window._bossHurtPlayer = function(b,duration){
  if(!b)return;
  const now=_simNow(),ms=Math.max(0,duration||500);
  b._hurtUntil=now+ms;
  b._hurtStart=now;
  /* 受擊只造成短暫 hitstop，與受擊動畫及本次搖桿輸入分離。 */
  b._hurtMoveLockUntil=now+Math.min(120,ms);
};
window._unitShotDirection = function(attacker, target, fallback){
  const ax=attacker&&(typeof attacker.worldX==='number'?attacker.worldX:
    (attacker===battle&&typeof attacker.playerWorldX==='number'?attacker.playerWorldX:null));
  const tx=target&&typeof target.worldX==='number'?target.worldX:null;
  if(ax!==null&&tx!==null&&Math.abs(tx-ax)>1e-9)return tx<ax?-1:1;
  return fallback===true?-1:1;
};
window._muzzleTargetClearance = function(shooterWorldX, muzzleWorldX, target){
  const box = target && typeof window._getTargetBox === 'function' ? window._getTargetBox(target) : null;
  if(!box || typeof shooterWorldX !== 'number' || typeof muzzleWorldX !== 'number' || typeof target.worldX !== 'number') return null;
  const dir = target.worldX >= shooterWorldX ? 1 : -1;
  const along = (muzzleWorldX - shooterWorldX) * dir;
  const relative = (target.worldX - shooterWorldX) * dir;
  const near = relative - box.L / 2, far = relative + box.L / 2;
  const compression = along <= near ? 0 : Math.max(0, Math.min(1, (along - near) / Math.max(.001, far - near)));
  return { clear:along < near, compression:compression, along:along, near:near, far:far, dir:dir };
};
window._offlineMuzzleClearance = function(attacker,target,weaponId,slot,compression){
  const R=window.PuppetRig;
  if(!R||!attacker||!target||!weaponId)return null;
  const flip=target.worldX<attacker.worldX;
  attacker._attackTarget=target;attacker._weaponCompression=compression||0;
  const point=window._unitAutoAimPoint(attacker,target,weaponId);
  window._unitAimPointTrack(attacker,point,1000);
  const m=window._withUnitWeaponPose(attacker,flip,slot||'primary',weaponId,function(){return R.muzzle(slot||'primary',weaponId,'idle',0,flip);});
  if(!m)return null;
  const scale=(typeof PLAYER_HEIGHT_M==='number'?PLAYER_HEIGHT_M:1.7)/386;
  return window._muzzleTargetClearance(attacker.worldX,attacker.worldX+(m.x-200)*scale,target);
};
/* 座標解析：戰鬥單位用 worldX，後院人偶用 x —— 兩種都得認，
   否則守衛會因為取不到自己的位置而維持舊朝向（身體背向敵人、手臂反著轉）。 */
function _unitX(u){
  if(!u)return null;
  if(typeof u.worldX==='number')return u.worldX;
  if(typeof u.x==='number')return u.x;
  return null;
}
window._unitX = _unitX;
window._unitFaceTarget = function(unit, fallback){
  if(!unit)return !!fallback;
  if(typeof unit._deathFlip === 'boolean')return unit._deathFlip;
  const dead=(typeof unit.hp==='number'&&unit.hp<=0)||(unit===battle&&unit.playerHp<=0);
  if(dead)return window._unitCorpseFlip(unit,fallback);
  let target=unit._attackTarget||unit._aimTarget||null;
  if(unit===battle&&!unit.sweep&&typeof window._bossSquadSelected==='function')target=window._bossSquadSelected(unit)||target;
  if(target&&typeof target.hp==='number'&&target.hp<=0)target=null;
  if(!target&&unit.isPlayer){
    const c=window._combat;
    if(c&&Array.isArray(c.enemies)){
      let best=null,bestDist=Infinity;
      for(const e of c.enemies){
        if(!e||e.hp<=0||typeof e.worldX!=='number')continue;
        const d=_unitDistance(e,unit);
        if(d>window.getEntityDetectableR(e))continue;
        if(d<bestDist){best=e;bestDist=d;}
      }
      target=best;
    }
  }
  /* 實際可成立的搖桿位移優先於瞄準；開火使位移不能成立時才回到目標方向。 */
  if(unit===battle&&window._battleCanPlayerMove(unit,_simNow())){
    unit._lastFaceFlip=unit.moveDir<0;return unit._lastFaceFlip;
  }
  const attacking=unit===battle&&(unit.firing||unit.fireHeld||unit.burstLeft>0||
    (typeof battleHeroAnim!=='undefined'&&['fire_primary','fire_secondary','attack_melee'].indexOf(battleHeroAnim.name)>=0));
  const _tx=_unitX(target);
  if(attacking&&_tx!==null){
    const ux=_unitX(unit)!=null?_unitX(unit)
      :((typeof battle!=='undefined'&&unit===battle&&typeof battle.playerWorldX==='number')?battle.playerWorldX:null);
    if(ux!==null){unit._lastFaceFlip=_tx<ux;return unit._lastFaceFlip;}
  }
  if(_tx!==null){
    const ux=_unitX(unit)!=null?_unitX(unit)
      :((typeof battle!=='undefined'&&unit===battle&&typeof battle.playerWorldX==='number')?battle.playerWorldX:null);
    if(ux!==null){unit._lastFaceFlip=_tx<ux;return unit._lastFaceFlip;}
  }
  if(typeof unit._moveFlipX==='boolean'){unit._lastFaceFlip=unit._moveFlipX;return unit._lastFaceFlip;}
  if(typeof unit._lastFaceFlip==='boolean')return unit._lastFaceFlip;
  unit._lastFaceFlip=!!fallback;return unit._lastFaceFlip;
};
window._bossBubbleIcon = function(kind){
  const file=kind==='door'?'extraction-door':(kind==='branch'?'branch-route':(kind==='main'?'main-route':null));
  if(!file)return '';
  const path='icons/ui/'+file+'.png',suffix=typeof assetSuffix==='function'?assetSuffix(path):'';
  return '<img class="boss-bubble-icon" src="'+path+suffix+'" alt="">';
};
window._unitCorpseFlip = function(unit,fallback){
  if(!unit)return!!fallback;
  if(typeof unit._deathFlip==='boolean')return unit._deathFlip;
  if(typeof unit._lastFaceFlip==='boolean')return unit._lastFaceFlip;
  const target=unit._attackTarget;
  if(target&&typeof target.worldX==='number'&&typeof unit.worldX==='number')return target.worldX<unit.worldX;
  if(typeof unit._moveFlipX==='boolean')return unit._moveFlipX;
  return!!fallback;
};

/* ===== rev-rpg27-trail: RPG-27（105mm 一次性反坦克火箭）尾煙物理參數 =====
   口徑 0.105m；尾流初始直徑 ≈ 2×口徑，随湍流線性擴散。
   沉積採固定世界間距（不是按幀、也不是按飛行進度比例）：
   間距 0.12m < 直徑 0.21m → 相鄰煙團恆重疊 → 連續煙柱而非分離點。
   半徑 / 高度一律存世界米，渲染時經 ppm 換算 → 任何裝置物理尺寸一致。
   煙留在空氣裡：世界座標固定，由相機前進把它掃入畫面。 */
/* rev-rpg27-plume-v2: 尾流 = 發動機排焰羽流，初始直徑 ~0.5m（r0 0.25），
   非 2×口徑。間距 0.12 < 有效半徑 → 連續煙柱。alpha 0.18 配合壓平漸變。 */
/* rev-rpg27-data: RPG-27「Tavolga」/ PG-27 唯一數據源。
   105mm 拋棄式無後座筒 —— 發射藥在筒內燃盡，飛行段無續燃發動機，
   所以沒有排焰羽流；可見尾跡是曳光煙，尺度回到口徑級。
   speed 供彈道與 APS 閘門；caliberMM 供 APS 口徑閘門（>=40 通過）。
   r0 = 1×口徑半徑（直徑 2×口徑）；grow 收斂，1.2s 末約 3.4×口徑。
   間距 0.12m < 有效直徑 → 連續；alpha 由沉積端再乘隨機，製造斑駁。 */
/* rev-missile-rpg27: RPG-27 唯一數據源（105mm/130m/s，筒內燃盡無續燃→曳光煙） */
window._RPG27 = {
  caliber: 0.105, caliberMM: 105, speed: 130,
  r0: 0.105, grow: 0.06, spacing: 0.12, life: 1.2, alpha: 0.30, rise: 0.10
};
window._rpg27Spd = function(){ return (window._RPG27 && window._RPG27.speed) || 130; };
window._rpg27Cal = function(){ return (window._RPG27 && window._RPG27.caliberMM) || 105; };

/* 世界錨定粒子的螢幕投影（爆炸 / 尾煙共用，避免各處各寫一份） */
window._fxProjectPx = function(q, W){
  if(!q) return null;
  if(!q._ft && q._wx === undefined) return (typeof q.x === 'number') ? q.x : null;
  var c = window._combat;
  var cam = (c && c.allies && c.allies[0] && typeof c.allies[0].worldX === 'number') ? c.allies[0].worldX : 0;
  var sr = (c && c.sm && c.sm.screenRightWorld) || 2;
  var hr = (typeof EXPLORE_HERO_X_RATIO === 'number') ? EXPLORE_HERO_X_RATIO : 0.25;
  var awx = q._ft ? ((q._ft.worldX || 0) + (q._fdx || 0)) : q._wx;
  return (hr + (awx - cam) / sr * (1 - hr)) * W;
};

/* 沿本幀飛過的路徑沉積尾煙。只沉積「壽命內有機會進入畫面」的區段：
   相機在 life 秒內前進 spd*life，加上可視右半窗 srw，即為可達距離。
   更遠的煙在相機抵達前就已消散，沉積它們只是浪費。 */
window._rpgTrailDeposit = function(owner, b, t0, t1, P, plowTgt){
  if(!owner || owner.visualEffects === false || !b || !(t1 > t0)) return;
  P = P || window._RPG27; if(!P) return;
  if(!owner.rpgSmoke) owner.rpgSmoke = [];
  if(owner.rpgSmoke.length > 900) return;
  /* rev-trail-no-reach: 移除 reach 過濾器 —— 全速時它把「連到爆點的最後一段煙」
     整段丟掉（reach≈27m 但爆點在 30m 外），造成煙與爆炸分離。上限 900 + 渲染裁切已足夠。 */
  var dx = b.impactX - b.startX, dy = b.impactY - b.startY;
  var pathLen = Math.abs(dx);
  if(!(pathLen > 0.01)) return;
  var spacing = P.spacing || 0.12;
  var steps = Math.ceil(pathLen * (t1 - t0) / spacing);
  if(steps < 1) steps = 1; if(steps > 400) steps = 400;
  for(var i = 1; i <= steps; i++){
    var t = t0 + (t1 - t0) * (i / steps);
    var wx = b.startX + dx * t;
    var wy = b.startY + dy * t;
    owner.rpgSmoke.push({
      _wx: wx, _wy: wy + (Math.random() - 0.5) * 0.06,
      /* rev-trail-base-y: 沉積線兩端若帶螢幕腳底，逐粒子插值保存。
         探索不帶 → undefined → 渲染端沿用單一地平線。 */
      _by: (typeof b.baseFromY === 'number' && typeof b.baseToY === 'number')
        ? (b.baseFromY + (b.baseToY - b.baseFromY) * t) : undefined,
      age: 0, life: P.life * (0.7 + Math.random() * 0.6), /* rev-smoke-life-jitter: 壽命離散，斷裂同生同死的剛體柱 */
      r0: P.r0 * (0.85 + Math.random() * 0.3),
      grow: P.grow * (0.8 + Math.random() * 0.5),
      vy: (P.rise || 0.10) * (0.5 + Math.random()),
      alpha: P.alpha * (0.7 + Math.random() * 0.6),
      /* rev-plow-hit-only: 命中目標 ＋ 命中點相對車心的偏移。
         b.impactX 已是該命中高度的實繪邊緣（_getTargetHitVisualWorld 查表一次）。 */
      _plowTgt: plowTgt || null,
      _plowOff: (plowTgt && typeof b.impactX === 'number' && typeof plowTgt.worldX === 'number')
        ? (b.impactX - plowTgt.worldX) : 0
    });
  }
};

/* 所有畫布與場景共用的邏輯尺寸入口。
   ResizeObserver 負責尺寸變更；背板屬性改變或重新掛接時立即重讀。
   隐藏元素可由调用端傳入 0 作為回退，不強制變成 400×500。 */
const _viewSizes = new WeakMap();
let _viewObserver = null;
function _viewAttr(el,key){
  return el && typeof el[key] === 'number' ? el[key] : null;
}
function _readView(el,state){
  state.cssW = el ? el.clientWidth : 0;
  state.cssH = el ? el.clientHeight : 0;
  state.attrW = _viewAttr(el,'width');
  state.attrH = _viewAttr(el,'height');
}
function _viewState(el){
  if(!el) return null;
  let state = _viewSizes.get(el);
  if(!state){
    state = { cssW:0,cssH:0,attrW:-1,attrH:-1,observed:false };
    _viewSizes.set(el,state);
  }
  if(typeof ResizeObserver !== 'undefined'){
    if(!_viewObserver){
      _viewObserver = new ResizeObserver(function(entries){
        for(const entry of entries){
          const current = _viewSizes.get(entry.target);
          if(current) _readView(entry.target,current);
        }
      });
    }
    if(!state.observed && el.isConnected){
      _viewObserver.observe(el);
      state.observed = true;
    } else if(state.observed && !el.isConnected){
      _viewObserver.unobserve(el);
      state.observed = false;
    }
  }
  if(state.attrW !== _viewAttr(el,'width') || state.attrH !== _viewAttr(el,'height') || !el.isConnected || !state.observed){
    _readView(el,state);
  }
  return state;
}
window._viewW = function(el,fallback){
  const state = _viewState(el);
  if(!state) return fallback == null ? 400 : fallback;
  return state.cssW || state.attrW || (fallback == null ? 400 : fallback);
};
window._viewH = function(el,fallback){
  const state = _viewState(el);
  if(!state) return fallback == null ? 500 : fallback;
  return state.cssH || state.attrH || (fallback == null ? 500 : fallback);
};

/* ===== rev-rpg-loadout-src: 敵人 RPG 型號唯一解析出口 =====
   優先讀敵人身上的 rpgWeaponId / rpgAmmoId（生成端 03 已寫入）。
   舊存檔敵人只有 hasRPG / rpgAmmo，缺欄位時查 RPG_TIERS[e.rarity] —— 與生成端同一張表。
   最後退回最低階（破舊），不退回傳奇：原 || 'rpg27' 會讓所有舊敵人白拿傳奇筒。 */
window._enemyRpgLoadout = function(e){
  var T = (typeof RPG_TIERS !== 'undefined') ? RPG_TIERS : null;
  var t = (T && e && e.rarity) ? T[e.rarity] : null;
  var lo = T ? T['破舊'] : null;
  var w = (e && e.rpgWeaponId) || (t && t.w) || (lo && lo.w) || null;
  var a = (e && e.rpgAmmoId) || (t && t.a) || (lo && lo.a) || null;
  return { w: w, a: a };
};

/* ===== rev-canvas-dpr: 畫布背板密度唯一出口 =====
   getCanvasDpr(cap)：cap>0 取 min(cap, dpr)，省略則回傳裝置原值。
   dpr<1（瀏覽器縮放）一律歸 1，避免背板小於 CSS 造成模糊。
   呼叫端契約：背板 = CSS × dpr，且必須 ctx.setTransform(dpr,0,0,dpr,0,0)；
   繪製 / 裁切 / 投影一律用邏輯 CSS 座標，逻辑尺寸走 _viewW/_viewH。 */
window.getCanvasDpr = function(cap){
  var d = window.devicePixelRatio || 1;
  if(!isFinite(d) || d < 1) d = 1;
  return (cap > 0) ? Math.min(cap, d) : d;
};


/* ===== rev-missile-visual: 導彈/火箭 icon 渲染數據（彈體長=飛行部分，不含藥筒/發射筒） ===== */
window.MISSILE_VISUAL = /* rev-smoke-caliber: 羽流尺度按實際口徑 —— r0=口徑(m)，grow 沿用 _RPG27 的 grow/r0 比例，
   spacing=min(原間距, 1.6×r0) 保證沉積連續（最小直徑 2×0.85×r0 > spacing）。
   09 選參數組時合併這三個欄位；未標者（ATGM / 舊 rpg）沿用參數組預設。 */
{
  'rpg':     { icon:'pg27',    len:0.90,  smoke:'tracer' },
  '9m112':   { icon:'9m112',   len:0.96,  smoke:'rocket' },
  '9m119m':  { icon:'9m119m',  len:0.695, smoke:'rocket' },
  '9m117m1': { icon:'9m117m1', len:1.11,  smoke:'rocket' },
  '9m113':   { icon:'9m113',   len:1.165, smoke:'rocket' },
  '9m14':    { icon:null,      len:null,  smoke:'rocket', crop:true }
,
/* ===== rev-rpg-tier: 五級火箭 visual =====
   四款無圖 → icon:null，_drawMissileIcon 回 false → 不畫彈體（只有尾煙）。
   smoke:'tracer' 沿用已認可的 _RPG27 羽流參數（此旗標只是參數組選擇器）。
   len = 真實彈體長（m），供鼻端錨定與掃描段裁切。 */
'pg18':  { icon:null,   len:0.60, smoke:'tracer', r0:0.064, grow:0.0366, spacing:0.1024 },
'pg22':  { icon:null,   len:0.66, smoke:'tracer', r0:0.0725, grow:0.0414, spacing:0.116 },
'pg26':  { icon:null,   len:0.72, smoke:'tracer', r0:0.0725, grow:0.0414, spacing:0.116 },
'pg7v1': { icon:null,   len:0.89, smoke:'tracer', r0:0.093, grow:0.0531, spacing:0.12 },
'pg27':  { icon:'pg27', len:0.90, smoke:'tracer', r0:0.105, grow:0.06, spacing:0.12 },
};
/* 火箭排焰煙（續燃/排氣）與曳光煙（RPG-27）分參數；間距統一 */
window.MISSILE_TRAIL = { r0:0.12, grow:0.25, spacing:0.12, life:2.0, alpha:0.30, rise:0.15 };
window._mvIconCache = window._mvIconCache || {};
window._missileIconInfo = function(id){
  /* 自帶 loader：getHeroImg 不載 rounds/ 路徑（實測 214 次呼叫全回 null）。
     結果快取（含失敗），避免每幀重建 canvas + getImageData。
     量測失敗（tainted canvas 等）退回整圖矩形，icon 仍然畫得出來。 */
  var v = window.MISSILE_VISUAL && window.MISSILE_VISUAL[id];
  if(!v || !v.icon) return null;
  var C = window._mvIconCache;
  if(C[id] === null) return null;
  var e = C[id];
  if(!e){
    var path = 'icons/vehicle-ammo/rounds/' + v.icon + '.png';
    if(window.AssetStore && typeof window.AssetStore.observe === 'function') window.AssetStore.observe(path);
    var suf = (typeof assetSuffix === 'function') ? assetSuffix(path) : '';
    var img = new Image();
    e = C[id] = { img: img, ready: false, bounds: null };
    img.onerror = function(){ C[id] = null; };
    img.src = path + suf;
  }
  if(e.ready) return e.bounds;
  var im = e.img;
  if(!im.complete || !im.naturalWidth) return null;
  var w = im.naturalWidth, h = im.naturalHeight;
  var b = { img: im, sx: 0, sy: 0, sw: w, sh: h };
  try{
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var cx = cv.getContext('2d'); cx.drawImage(im, 0, 0);
    var d = cx.getImageData(0, 0, w, h).data;
    var minX = w, maxX = -1, minY = h, maxY = -1;
    for(var y = 0; y < h; y++){
      var off = y * w * 4;
      for(var x = 0; x < w; x++){
        if(d[off + x * 4 + 3] > 10){
          if(x < minX) minX = x;
          if(x > maxX) maxX = x;
          if(y < minY) minY = y;
          if(y > maxY) maxY = y;
        }
      }
    }
    if(maxX >= 0){ b.sx = minX; b.sy = minY; b.sw = maxX - minX + 1; b.sh = maxY - minY + 1; }
  }catch(err){}
  e.bounds = b; e.ready = true;
  return b;
}
/* 鼻端朝上 icon：內容高→lenPx，旋轉 ang=atan2(ux,-uy) 使鼻端對準速度向量 */
window._drawMissileIcon = function(ctx, id, px, py, ang, lenPx, alpha, noseAnchor){
  /* 鼻端朝上 icon：內容高 → lenPx。noseAnchor=true 時鼻端對齊 (px,py)，
     彈體向後延伸 —— 配合炮口半平面裁切即為「從不可見到完整出現」。 */
  var info = window._missileIconInfo(id);
  if(!info || !(lenPx > 0) || !(info.sh > 0)) return false;
  var sc = lenPx / info.sh, dw = info.sw * sc, dh = lenPx;
  ctx.save();
  ctx.globalAlpha = (alpha == null ? 1 : alpha);
  ctx.translate(px, py);
  ctx.rotate(ang);
  ctx.drawImage(info.img, info.sx, info.sy, info.sw, info.sh, -dw / 2, noseAnchor ? 0 : -dh / 2, dw, dh);
  ctx.restore();
  return true;
}
/* 統一尾煙渲染：世界米 + source-over + 壓平漸變 + 拖影 */
window._renderTrailSmoke = function(ctx,c,W,H){
  if(!c||!c.rpgSmoke||!c.rpgSmoke.length)return;
  var ppm=(c.sm&&c.sm.bgPixelsPerMeter)?c.sm.bgPixelsPerMeter:(H*0.58/1.7);
  /* rev-trail-scene-proj: 投影與腳底錨由場景提供，渲染公式只有一份。
     探索＝相機相對 x ＋ 單一地平線；後院＝固定中心 x ＋ 每列腳底。
     未提供者沿用原行為，探索路徑零變更。 */
  var _pjT=(c.sm&&typeof c.sm.projectPx==='function')?c.sm.projectPx:window._fxProjectPx;
  var _fyT=(c.sm&&typeof c.sm.footPx==='function')?c.sm.footPx:null;
  ctx.save();ctx.globalCompositeOperation='source-over';
  for(var i=0;i<c.rpgSmoke.length;i++){
    var s=c.rpgSmoke[i];
    var lf=(typeof s.life==='number'&&s.life>0)?s.life:1.2;
    var raw=1-s.age/lf;if(raw<=0)continue;
    var sa=Math.pow(raw,0.7);
    var rM=(typeof s.r0==='number')?(s.r0+(s.grow||0)*s.age):((s.size||0.02)*W/ppm);
    var sr=Math.max(0.5,rM*ppm);
/* rev-smoke-density: 質量守恆 —— 膨脹時投影光學厚度按 (r0/r)² 稀釋，
   否則半徑長大而濃度不變，煙柱永不變淡。 */
if(typeof s.r0==='number'&&rM>s.r0){var _dR=s.r0/rM;sa*=_dR*_dR;}
    var sy=(typeof s._wy==='number')?((_fyT?_fyT(s,H):H*0.95)-s._wy*ppm):(s.y*H);
    var sx=(typeof s._wx==='number')?_pjT(s,W):(s.x*W);
    var pv=(typeof s._pvPx==='number')?s._pvPx:null;s._pvPx=sx;
    if(!isFinite(sx)||sx<-W*0.5||sx>W*1.5)continue;
    var tdx=(pv!=null)?(sx-pv):0, trx=sr+Math.abs(tdx)*0.5;
    ctx.save();
    ctx.globalAlpha=sa*(typeof s.alpha==='number'?s.alpha:0.30);
    ctx.translate(sx-tdx*0.5,sy);ctx.scale(trx/Math.max(0.001,sr),1);
    var g=ctx.createRadialGradient(0,0,0,0,0,sr);
    g.addColorStop(0,'rgba(238,238,242,0.92)');
    g.addColorStop(0.7,'rgba(198,198,206,0.55)');
    g.addColorStop(1,'rgba(170,170,180,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,sr,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }
  ctx.restore();
};
/* ===== rev-smoke-plow: 命中平面犁過尾煙 =====
   爆炸煙歸屬目標、被命中平面推著走；尾煙若留在世界靜止，就會越過爆炸平面
   掃到車體後方 —— 物理上不成立。
   平面 = 實繪車頭前緣（與 _getTargetHitVisualWorld 同一換算），隨車體前進。
   被犁到的煙：① 歸屬轉為跟車（與爆炸煙同一套 _ft/_fdx）
             ② 貼齊平面後獲得前向散射衝量（係數讀實際推進速度；靜止車無衝量）
             ③ 上浮 ×3、剩餘壽命壓到原壽命的 1/4 → 快速離散
   摩擦 0.95 與爆炸粒子 _wvx 同一條慣例。
   尚未被犁到的煙壽命與行為不變（自由空氣中的滯留是對的）。
   射失落地的煙同樣會被車體犁過 —— 地面不是推進面，但車體是。
   我方飛出的彈（GL-ATGM / ATGM）尾煙在車頭前方，永遠不會被犁到。 */
window._plowTrailSmoke = function(c, dt){
  /* rev-plow-hit-only: 只推擠「命中載具」的尾煙；未命中／APS 攔截自由飄散。
     推擠平面 = 沉積時記下的命中點偏移，此處不查表、不重算高度 ——
     命中點在哪，煙就在哪被推。 */
  if(!c || !c.rpgSmoke || !c.rpgSmoke.length) return;
  var vAdv = (typeof window._currentWorldSpeed === 'function') ? window._currentWorldSpeed() : 0;
  var fr = Math.pow(0.95, dt * 60);
  for(var i = 0; i < c.rpgSmoke.length; i++){
    var s = c.rpgSmoke[i];
    if(s._ft){
      s._fdx += (s._wvx || 0) * dt;
      s._wvx = (s._wvx || 0) * fr;
      s._wx = ((typeof s._ft.worldX === 'number') ? s._ft.worldX : 0) + s._fdx;
      continue;
    }
    var tg = s._plowTgt;
    if(!tg || typeof tg.worldX !== 'number') continue;
    if(typeof s._wx !== 'number') continue;
    var off = (typeof s._plowOff === 'number') ? s._plowOff : 0;
    var planeX = tg.worldX + off;
    if(s._wx > planeX) continue;
    s._ft = tg;
    s._fdx = off;
    s._wx = planeX;
    s._wvx = vAdv * (0.10 + Math.random() * 0.15);
    s.vy = (typeof s.vy === 'number' ? s.vy : 0.10) * 3;
    var lf = (typeof s.life === 'number' && s.life > 0) ? s.life : 1.2;
    s.life = s.age + lf * 0.25;
  }
};

/* ===== rev-grenade-is-weapon:start ===== */
/* 手雷圖標尺寸唯一真相（螢幕 CSS px）。手雷是武器，不是消耗品：
   消耗品在 rig 走 healId 的 140 rig 單位；手雷手持與飛行必須同一尺寸，
   否則釋放瞬間會大小跳變。rig 端以 GRENADE_ICON_PX / rigScale 換算 rig 單位。 */
window.GRENADE_ICON_PX = 20;
/* ===== rev-grenade-is-weapon:end ===== */

/* 場景與短暫視覺效果的唯一生命週期。切頁同時清理快取與舊效果，
   新場景未就緒前不得建立粒子或治療標記。 */
window.SceneFX = (function(){
  const OWNERS={explore:'explore',combat:'boss',garden:'raid',base:'base'};
  let active=null;
  function activate(tab){
    const next=OWNERS[tab]||tab;
    if(active===next)return;
    if(window.MuzzleFX)window.MuzzleFX.clearOwner(active);
    document.querySelectorAll('.heal-plus').forEach(function(el){el.remove();});
    if(window.STRATA&&typeof STRATA.invalidate==='function')STRATA.invalidate();
    active=next;
  }
  function isActive(owner){return active===owner;}
  function healPlus(){
    if(active!=='explore'&&active!=='boss')return;
    if(active==='boss'&&(!battle||!battle.active))return;
    const zone=document.getElementById('zone1');if(!zone)return;
    const W=zone.clientWidth,H=zone.clientHeight;if(!W||!H)return;
    const chf=typeof CHAR_HEIGHT_FACTOR==='number'?CHAR_HEIGHT_FACTOR:.58;
    const px=typeof EXPLORE_HERO_X_RATIO==='number'?EXPLORE_HERO_X_RATIO:.25;
    const el=document.createElement('div');el.className='heal-plus';el.textContent='+';
    el.style.left=(W*px)+'px';el.style.top=(H*(.95-(455.74/386)*chf)-8)+'px';
    zone.appendChild(el);setTimeout(function(){if(el.parentNode)el.parentNode.removeChild(el);},1000);
  }
  return{activate:activate,isActive:isActive,healPlus:healPlus};
})();
window._spawnHealPlus = function(){window.SceneFX.healPlus();};

/* 即時世界讀現實時間；離線回放只在本區段執行期間暫用該事件的絕對世界時點。
   維修、死亡與支援結束等持久後果共用此入口，避免把歷史事件蓋上回前景當下的時間。 */
window._worldTimestamp = function(){
  return typeof window._offlineSettlementNow === 'number' ? window._offlineSettlementNow : Date.now();
};

/* 戰鬥與探索共用的模擬時鐘。
   背景每次最多 64 步且不渲染；恢復前景時雖可連續補齊，
   但只有抵達真實現在的最後一步可繪製，歷史步驟不會出現在攝像機中。 */
(function(){
  let simulationTime = null, stepping = 0, finalStep = true;
  function _simNow(){ return simulationTime === null ? performance.now() : simulationTime; }
  function _realNow(){ return performance.now(); }
  function _simCanRender(){ return !document.hidden && (stepping === 0 || finalStep); }
  function _advanceSimulation(now, state, key, stepMs, fn, maxSteps){
    if(!state || typeof fn !== 'function') return {steps:0,done:true,pendingMs:0};
    stepMs = Math.max(1, stepMs || 50);
    if(maxSteps == null) maxSteps = document.hidden ? 64 : Infinity;
    else maxSteps = Math.max(1, maxSteps);
    now = Number(now); if(!isFinite(now)) now = performance.now();
    let cursor = state[key];
    if(typeof cursor !== 'number' || !isFinite(cursor) || cursor > now){
      state[key] = now;
      const previous = simulationTime; simulationTime = now; stepping++; finalStep = true;
      try { fn(now, 0, true); } finally { stepping--; simulationTime = previous; finalStep = true; }
      return {steps:1,done:true,pendingMs:0};
    }
    let steps = 0, stopped = false;
    while(now - cursor > 0.000001 && steps < maxSteps && !stopped){
      const dtMs = Math.min(stepMs, now - cursor);
      cursor += dtMs;
      const done = now - cursor <= 0.000001;
      const previous = simulationTime;
      simulationTime = cursor; stepping++; finalStep = done;
      try { if(fn(cursor, dtMs / 1000, done) === false) stopped = true; }
      finally { stepping--; simulationTime = previous; finalStep = true; }
      state[key] = cursor; steps++;
    }
    /* 結束、清場或切換場景不需要追趕一個已失效的會話。 */
    if(stopped){ state[key] = now; return {steps:steps,done:true,pendingMs:0}; }
    return {steps:steps,done:now - cursor <= 0.000001,pendingMs:Math.max(0, now - cursor)};
  }
  window._simNow = _simNow;
  window._realNow = _realNow;
  window._simCanRender = _simCanRender;
  window._advanceSimulation = _advanceSimulation;
})();
