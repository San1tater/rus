'use strict';

/* ===== rev-box3d: 步兵高度分段（依人偶繪製方塊比例，兩位小數） =====
   other=腿方塊 0.42 / top=軀幹方塊 0.42 / face=臉方塊 0.13 / head=頭-臉 0.04
   總判定高 1.01 歸一化後取兩位小數 */
const HIT_PART_SEGMENTS = [
{ part:'other', lo:0.00, hi:0.42 },
{ part:'top',   lo:0.42, hi:0.83 },
{ part:'face',  lo:0.83, hi:0.96 },
{ part:'head',  lo:0.96, hi:1.00 }
];
window.HIT_PART_SEGMENTS = HIT_PART_SEGMENTS;
function _partFromYRatio(r){
if(!(r >= 0)) return 'other';
if(r >= 1) return 'head';
for(var i = 0; i < HIT_PART_SEGMENTS.length; i++){
if(r < HIT_PART_SEGMENTS[i].hi) return HIT_PART_SEGMENTS[i].part;
}
return 'head';
}
window._partFromYRatio = _partFromYRatio;

function getPlayerArmorMMForPart(part){
  if(part === 'face'){
    var mm = 0, headId = state.player.equipped.head, faceId = state.player.equipped.face;
    if(headId) mm += armorMMForSlot(headId, 'face');
    if(faceId) mm += armorMMForSlot(faceId, 'face');
    return mm;
  }
  if(part === 'head'){
    var id = state.player.equipped.head;
    if(!id) return 0;
    return armorMMForSlot(id, part);
  }
  if(part === 'top'){
    var id2 = state.player.equipped.top;
    if(!id2) return 0;
    return armorMMForSlot(id2, 'top');
  }
  return 0;
}

function getEnemyArmorMMForPart(enemy, part){
  if(!enemy) return 0;
  if(part === 'head' || part === 'face'){
    if(!enemy.helmet) return 0;
    return armorMMForSlot(enemy.helmet, part);
  }
  if(part === 'top'){
    if(!enemy.body) return 0;
    return armorMMForSlot(enemy.body, 'top');
  }
  return 0;
}

function getPassengerArmorMMForPart(passenger, part){
  var eq = passenger && passenger.equipData;
  if(!eq) return 0;
  if(part === 'face'){
    var mm = 0;
    if(eq.head){ var hid = typeof eq.head === 'object' ? eq.head.id : eq.head; mm += armorMMForSlot(hid, 'face'); }
    if(eq.face){ var fid = typeof eq.face === 'object' ? eq.face.id : eq.face; mm += armorMMForSlot(fid, 'face'); }
    return mm;
  }
  if(part === 'head'){
    if(!eq.head) return 0;
    var hid = typeof eq.head === 'object' ? eq.head.id : eq.head;
    return armorMMForSlot(hid, part);
  }
  if(part === 'top'){
    if(!eq.top) return 0;
    var tid = typeof eq.top === 'object' ? eq.top.id : eq.top;
    return armorMMForSlot(tid, 'top');
  }
  return 0;
}

/* rev-veh-faction: 我方單位唯一判準（含載具）。
   逐幀碰撞與飛行結束兜底共用，避免兩處列舉漂移导致載具被敵彈跳過。 */
window._isAllyUnit = function(t){
  return !!(t && (t.isPlayer || t.isPassenger || t.isGuard || t.isVehicle));
};
/* ===== rev-tissue-chain:start =====
   統一穿透／毀傷結算 —— 人與車內人員同一條式子，不按目標類型分支。
     R    = penMM − 部位護甲等效
     path = min(部件弦長, R / 組織阻力)
     HP  -= rawDmg × (path / 參考弦長) × 部位脆弱係數
   rawDmg（呼叫端已乘稀有度倍率與暴擊）＝「對無甲參考軀幹完整貫穿」的傷害，
   是輸入錨不是派生量：無甲滿穿時 path = 參考弦長、係數 1 → 恰好等於 rawDmg。
   舊 ×1.2 無甲加成已移除 —— 無甲不再額外放大。
   穿深與毀傷脫鉤：組織幾乎不擋（TISSUE_F 極小）但極脆弱（係數高）。
   rawDmg（基礎傷害／動能）用於護板損耗；fleshDmg（肉傷）用於扣 HP。
   頭／臉同一部件、同一係數，只有護甲查詢鍵不同（頭盔 vs 面罩）。
   心肺是軀幹的高度子區，共用軀幹護甲，不另立 HP 欄位。
   護甲耐久歸零 → 該部位失效，等同無甲（沿用舊語義）。 */
const TISSUE_F = 0.015;
const REF_CHORD_MM = 240;
const BODY_CHORD_MM = { other:140, top:240, chest:240, face:195, head:195 };
const BODY_VULN     = { other:0.3, top:1.0, chest:3.0, face:4.0, head:4.0 };
const CHEST_RATIO_LO = 0.62, CHEST_RATIO_HI = 0.79;
/* rev-body-ctx-owner: 高度子區只認「屬於該目標」的命中幾何。
   乘員／載員／濺射分支的受損目標不是 ctx.target（ctx 指的是載具），
   舊版把載具命中高度當人體比例 → T-80UM 炮塔帶 y1.74–2.20 被判心肺，傷害 ×3。
   目標不符時一律用呼叫端顯式 part，不從別人的 y 推斷。 */
function _bodyPartKey(part, ctx, target){
  if(part !== 'top') return part;
  if(!ctx || typeof ctx.y !== 'number') return 'top';
/* rev-ctx-is-geom-truth: ctx.target 是幾何唯一真相源，受損物件可以是值代理
   （_resolveSingleAttack 建 {hp,armor}）。舊身分守衛使所有步槍路徑的心肺
   子區永失效；它防的「載具高度當人體比例」在 18 重寫後已不經 applyDamage。 */
  var t = ctx.target || target;
  var ab = (t && typeof window._getTargetAABB === 'function') ? window._getTargetAABB(t) : null;
  var H = (ab && ab.height > 0) ? ab.height : 1.7;
  var foot = (t && typeof t.y === 'number') ? t.y : 0;
  var r = (ctx.y - foot) / H;
  return (r >= CHEST_RATIO_LO && r < CHEST_RATIO_HI) ? 'chest' : 'top';
}
function applyDamage(target, rawDmg, penetration, armorOpts){
let armorLevel = 0, armorMMOverride = null, armorProvider = null, optPart = null, optArmorPart = null;
if(armorOpts && typeof armorOpts === 'object'){
armorProvider = armorOpts.armorProvider || null;
armorMMOverride = (armorOpts.armorMMOverride != null) ? armorOpts.armorMMOverride : null;
armorLevel = armorOpts.armorLevel || 0;
optPart = armorOpts.part || null;
optArmorPart = armorOpts.armorPart || null;
} else {
armorLevel = armorOpts || 0;
}
if(rawDmg == null || isNaN(rawDmg) || !isFinite(rawDmg)) rawDmg = 0;
if(penetration == null || isNaN(penetration) || !isFinite(penetration)) penetration = 0;
const _directCtx = window._hitCtx || null;
if(_directCtx && _directCtx.bullet && typeof _directCtx.bullet._coverPenRemaining === 'number') penetration = _directCtx.bullet._coverPenRemaining;
if(isNaN(armorLevel) || !isFinite(armorLevel)) armorLevel = 0;
/* 肉傷：對軟目標（人體）扣 HP 用「肉傷值」；對護板的損耗仍用「基礎傷害」（動能值）。
   兩者的分工與構型係數見 02-data-items.js「肉傷機制」。 */
const fleshDmg = (armorOpts && typeof armorOpts.fleshDmg === 'number' && isFinite(armorOpts.fleshDmg)) ? armorOpts.fleshDmg : rawDmg;
const result = { armorLost:0, hpLost:0, finalDmg:0, overkill:false, part:null };
const pool = Math.max(0, Math.round(target.armor || 0));
const ctx = window._hitCtx || null;
let armorMM = null, partForCalc = optPart || null;
if(armorProvider){
var _cp = (ctx && typeof ctx.part === 'string') ? ctx.part : null;
if(_cp !== 'head' && _cp !== 'face' && _cp !== 'top' && _cp !== 'other') _cp = null;
var _cap = (ctx && typeof ctx.armorPart === 'string') ? ctx.armorPart : _cp;
if(_cap !== 'head' && _cap !== 'face' && _cap !== 'top' && _cap !== 'other') _cap = null;
const part = optPart || _cp || 'top';
const armorPart = optArmorPart || _cap || part;
result.part = part; partForCalc = part;
const mm = armorProvider(armorPart);
if(mm != null && isFinite(mm)) armorMM = mm;
} else if(armorMMOverride !== null){
armorMM = armorMMOverride;
}
if(armorMM === null) armorMM = ARMOR_LEVEL_TO_MM[armorLevel] || 1;
if(!partForCalc) partForCalc = (ctx && typeof ctx.part === 'string') ? ctx.part : 'top';
if(partForCalc !== 'head' && partForCalc !== 'face' && partForCalc !== 'top' && partForCalc !== 'other') partForCalc = 'top';
const effMM = (pool > 0) ? Math.max(0, armorMM) : 0;
const pen = penetration || 0;
const R = pen - effMM;
if(effMM > 0 && pool > 0){
/* 護板損耗＝基礎傷害 × 消耗穿深比例（與護甲耐久模型同一條規則，見 02-data-items.js）：
   比例＝min(彈藥總穿深, 護板等效) ÷ 彈藥總穿深。
   · 穿過去（R > 0）：只有「用來打穿護板的那段穿深」對應的能量算在護板上；
   · 穿不過去：彈藥全部能量砸在護板上（比例 1）。
   護板被打穿（耐久歸零）即失效，等同無甲。 */
const al = (pen > 0) ? Math.round(rawDmg * Math.min(pen, effMM) / pen) : 0;
const lost = Math.min(pool, Math.max(0, al));
target.armor = Math.max(0, pool - lost);
result.armorLost = lost;
if(target.armor <= 0) result.overkill = true;
}
if(R <= 0){
  result.finalDmg = result.armorLost;
  if(_directCtx && _directCtx.target === target && window.CoverSystem) window.CoverSystem.noteHit(target, result);
  return result;
}
const key = _bodyPartKey(partForCalc, ctx, target);
result.part = key;
const chord = BODY_CHORD_MM[key] || REF_CHORD_MM;
const vuln = BODY_VULN[key] || 1;
const path = Math.min(chord, R / TISSUE_F);
const hpDmg = Math.round(fleshDmg * (path / REF_CHORD_MM) * vuln);
const hpBefore = Math.max(0, Math.round(target.hp || 0));
/* 實際生命損耗不得包含超過剩餘生命的過量傷害；所有場景與戰報共用這個結果。 */
result.hpLost = Math.min(hpBefore, Math.max(0, hpDmg));
target.hp = Math.max(0, hpBefore - result.hpLost);
result.finalDmg = result.hpLost;
if(_directCtx && _directCtx.target === target && window.CoverSystem) window.CoverSystem.noteHit(target, result);
return result;
}
/* ===== rev-tissue-chain:end ===== */

/* rev-fix-armor-provider-unify: 統一按單位類型選部位護甲 */
window._armorProviderFor = function(tgt){
  if(!tgt) return function(){ return 0; };
  if(tgt.isGuard){
    return function(part){
      if(part === 'face'){
        var mm = 0, h = tgt.equipped && tgt.equipped.head, f = tgt.equipped && tgt.equipped.face;
        if(h) mm += armorMMForSlot(h, 'face');
        if(f) mm += armorMMForSlot(f, 'face');
        return mm;
      }
      if(part === 'head'){ const h = tgt.equipped && tgt.equipped.head; return h ? armorMMForSlot(h, part) : 0; }
      if(part === 'top'){ const t = tgt.equipped && tgt.equipped.top; return t ? armorMMForSlot(t, 'top') : 0; }
      return 0;
    };
  }
  if(tgt.isPlayer) return function(part){ return (typeof getPlayerArmorMMForPart === 'function') ? getPlayerArmorMMForPart(part) : 0; };
  if(tgt.isPassenger) return function(part){ return (typeof getPassengerArmorMMForPart === 'function') ? getPassengerArmorMMForPart(tgt, part) : 0; };
  return function(part){ return (typeof getEnemyArmorMMForPart === 'function') ? getEnemyArmorMMForPart(tgt, part) : 0; };
};


/* ============================================================
 * rev-weapon-core: 統一武器發射核心
 * 所有場景（步戰/載具戰/Boss戰/後院）走同一套發射 → 飛行 → 碰撞 → 結算
 * 場景層只負責調用 _weaponFire 與 _tickWeaponBullets
 * ============================================================ */

const _weaponBulletStore = new WeakMap();
function _wbsGet(owner){
  if(!_weaponBulletStore.has(owner)) _weaponBulletStore.set(owner, []);
  return _weaponBulletStore.get(owner);
}

/* 目標 AABB（寬×高，centerY 相對腳底） */
window._getTargetAABB = function(tgt){
  if(!tgt) return null;
  if(tgt._aabbOverride) return tgt._aabbOverride;
  if(tgt.isVehicle){
    return (typeof window.getVehicleAABB === 'function')
      ? window.getVehicleAABB(tgt.vehicleId)
      : { width: 6.0, height: 2.5, centerY: 1.25 };
  }
  return { width: 0.5, height: 1.7, centerY: 0.85 };
}
/* ============================================================
   rev-box3d: 統一長方體 L(X 螢幕水平) × H(Y) × D(Z 垂直螢幕)
   步兵/載員/玩家：2D AABB = 側面，D = 現有寬度
   載具：2D AABB = 純側面，L = 車長，D = 現實正面寬
   Boss：2D AABB = 正面 billboard，D = 螢幕寬，L = 身體深度
   ============================================================ */
window._getTargetBox = function(tgt){
  if(!tgt) return null;
  var a = window._getTargetAABB(tgt);
  if(!a) return null;
  var L = (typeof a.width === 'number' && a.width > 0) ? a.width : 0.5;
  var H = (typeof a.height === 'number' && a.height > 0) ? a.height : 1.7;
  var D = (typeof a.depth === 'number' && a.depth > 0) ? a.depth : 0;
  /* Boss 是正面 billboard，部位由 (u,v) 經 _bossPartFromUV 決定。 */
  if(tgt.isVehicle){
    var vd = (typeof window.VEHICLE_DIM !== 'undefined') ? window.VEHICLE_DIM[tgt.vehicleId] : null;
    if(vd){ if(vd.height > 0) H = vd.height; if(vd.frontWidth > 0) D = vd.frontWidth; }
    if(!(D > 0)) D = 3.0;
    if(typeof window.getVehicleHalfLengthWorld === 'function'){
      L = 2 * window.getVehicleHalfLengthWorld(tgt.vehicleId);
    }
  } else if(tgt.isBoss){
    if(!(D > 0)) D = L;
    L = (typeof a.bodyDepth === 'number' && a.bodyDepth > 0) ? a.bodyDepth : D;
  } else {
    if(!(D > 0)) D = L;
  }
  return { L:L, H:H, D:D, yFoot:(typeof tgt.y === 'number' ? tgt.y : 0),
    /* 未啟用機動時 _ballisticZ 為 0；一般步兵與舊資料也維持原基準。 */
    zCenter:(typeof tgt._ballisticZ === 'number' && isFinite(tgt._ballisticZ)) ? tgt._ballisticZ : ((typeof tgt.worldZ === 'number' && isFinite(tgt.worldZ)) ? tgt.worldZ : 0) };
};
/* ===== rev-aim-model:start =====
   命中幾何分三層，不能再把全部誤差寫成每發獨立高斯：
   1) 整組共有誤差：同一射擊鏈只抽一次，代表瞄準、歸零與環境判讀。
   2) 每發技術散佈：武器機械精度與後續彈後坐，Y／Z 分開計算。
   3) 彈群中心位移：後續彈相對首發的平均 Y／Z 偏移，與隨機散佈分開。

   單位契約：所有角量只用 mrad（1σ）；落點與平台絕對誤差只用米。
   hr 只改變射手相關項；gun 是機械散佈；bf／握把／瞄具只作用於後續彈。
   rangeErr 不混入彈著散佈，另用於移動目標領前與手動抬高修正。 */
var _AIM_PLATFORM = {
  /* aim＝瞄具／安裝的固定零位残差（P.ref 米處的米），不是射手晃動。
     射手晃動由熟練度曲線決定；槍械機械散佈由實際武器資料決定。 */
  handheld:{ ref:50,  aim:0.015, rangeErr:0.20, expert:2.0 },
  tripod:  { ref:150, aim:0.020, rangeErr:0.15, expert:1.0 },
  vehicle: { ref:500, aim:0.010, rangeErr:0.02, expert:1.0 }
};
var _AIM_K_RECOIL = 20;
var _AIM_MEDIAN_TO_SIGMA = 1 / 0.6744897501960817;
/* 固定角量模型：共有瞄準誤差由各平台的熟練標定與固定米制誤差合成。
   first/next：首發與後續彈的中位技術散佈角；delta：後續彈群中心偏移角。
   距離只參與幾何與飛行計算，不能再按距離另設命中率或散佈表。 */
var _AIM_ANGULAR = {
  firstY:0.40, firstZ:0.20,
  nextY:0.60, nextZ:0.80,
  delta:1.10
};
var _AIM_REF_SPEED = 19.4;
/* 僅供射手誤差標定的參考輪廓；實際命中一律使用 09b 的當下人偶部件。 */
window._humanSilhouetteBands = function(){
return (typeof window._humanRigReferenceBands==='function') ? window._humanRigReferenceBands() : [];
};
/* 回傳射手角誤差（mrad）。不再以某距離的目標命中率反推。
   expert 是 hr=75 的射手項：手持 2 mrad，穩定平台 1 mrad；
   hr=50 為其 4 倍。沿用原本高熟練的反平方延伸，專精不會變成零誤差。 */
function _aimShooterSigma(plat,hrN){
var P=_AIM_PLATFORM[plat]||_AIM_PLATFORM.handheld;
var skill=Math.min(.99,Math.max(.05,(typeof hrN==='number'&&isFinite(hrN))?hrN:.5));
return Math.min(12,P.expert*.5625/(skill*skill));
}
window._aimShooterSigmaMrad = _aimShooterSigma;
window._aimPlatformSpec = function(p){ return _AIM_PLATFORM[p]||_AIM_PLATFORM.handheld; };
function _aimGunSigma(o){
var wid=o.weaponId;
if(wid && typeof parseNamedId==='function'){ var p=parseNamedId(wid); if(p&&p.baseId) wid=p.baseId; }
var A=(typeof WEAPON_DISPERSION_MRAD!=='undefined')?WEAPON_DISPERSION_MRAD:null;
if(A&&wid&&typeof A[wid]==='number') return A[wid];
var V=(typeof VEHICLE_WEAPON_DISPERSION_MRAD!=='undefined')?VEHICLE_WEAPON_DISPERSION_MRAD:null;
if(V&&wid&&typeof V[wid]==='number') return V[wid];
var T=(typeof WEAPON_TYPE_DISPERSION_MRAD!=='undefined')?WEAPON_TYPE_DISPERSION_MRAD:null;
var ty=o.weaponType;
if(!ty&&wid&&typeof WEAPONS!=='undefined'&&WEAPONS[wid]) ty=WEAPONS[wid].type;
if(T&&ty&&typeof T[ty]==='number') return T[ty];
return 0.5; }
window._aimGunSigmaMrad = _aimGunSigma;
window._aimMults = function(o){
var am=1, re=1, bm=1;
if(o.scope&&typeof SCOPE_AIM_MULT!=='undefined'&&typeof SCOPE_AIM_MULT[o.scope]==='number') am=SCOPE_AIM_MULT[o.scope];
if(o.scope&&typeof SCOPE_RANGE_ERR_MULT!=='undefined'&&typeof SCOPE_RANGE_ERR_MULT[o.scope]==='number') re=SCOPE_RANGE_ERR_MULT[o.scope];
if(o.scope&&typeof SCOPE_BURST_MULT!=='undefined'&&typeof SCOPE_BURST_MULT[o.scope]==='number') bm*=SCOPE_BURST_MULT[o.scope];
if(o.grip&&typeof GRIP_RECOIL_MULT!=='undefined'&&typeof GRIP_RECOIL_MULT[o.grip]==='number') bm*=GRIP_RECOIL_MULT[o.grip];
return { aim:am, rangeErr:re, burst:bm }; };
window._calcWeaponScatter3D = function(weaponRange, hr, burstCount, burstFactor, box, tFace, opts){
opts = opts || {};
var hrN = Math.min(0.99, Math.max(0.01, (hr||50)/100));
var plat = opts.platform || 'handheld';
var P = _AIM_PLATFORM[plat] || _AIM_PLATFORM.handheld;
var M = window._aimMults(opts);
var sg = _aimShooterSigma(plat,hrN)*M.aim;
var gun = _aimGunSigma(opts);
var bf = (typeof burstFactor==='number') ? burstFactor : 0;
var n = Math.max(1, burstCount||1);
var stab = (typeof opts.stabMrad==='number') ? opts.stabMrad : 0;
var spd = (typeof opts.shooterSpeed==='number') ? Math.abs(opts.shooterSpeed) : 0;
var mv = stab*Math.min(1, spd/_AIM_REF_SPEED);
var dist = (typeof opts.dist==='number'&&opts.dist>0) ? opts.dist : (weaponRange||15);
var tf = (typeof tFace==='number'&&tFace>0.05) ? Math.min(1,tFace) : 1;

/* 同一射擊鏈只抽一次共有誤差；制導更新重用 aimOpts 內同一組樣本。 */
var store=opts.chainStore||null, shared=opts.sharedAim||null;
if(!shared){
  if(store){
    var targetChanged=opts.chainTarget&&store._weaponBurstAimTarget&&store._weaponBurstAimTarget!==opts.chainTarget;
    var shotChanged=opts.chainShot&&store._weaponBurstAimShot!==opts.chainShot;
    /* 共有樣本只屬於當次射擊；制導更新經 sharedAim 沿用同一發，不能跨連射鎖住偏差。 */
    if(n===1||!store._weaponBurstAim||targetChanged||shotChanged){
      store._weaponBurstAim={ y:_gaussRand(), z:_gaussRand() };
      store._weaponBurstAimTarget=opts.chainTarget||null;
      store._weaponBurstAimShot=opts.chainShot||null;
    }
    shared=store._weaponBurstAim;
  }else shared={ y:_gaussRand(), z:_gaussRand() };
  opts.sharedAim=shared;
}

var sharedMradY=0, sharedMradZ=0, techMradY=0, techMradZ=0;
var recoilMradY=0, recoilMradZ=0, sigmaRecoil=0;
/* 三種平台共用同一條基礎瞄準式：射手 mrad 與平台固定米制誤差轉角後合成。 */
var platformMrad=P.aim/Math.max(1,P.ref)*1000*M.aim;
var baseSharedMrad=Math.sqrt(sg*sg+platformMrad*platformMrad);
if(plat==='handheld'){
  var A=_AIM_ANGULAR;
  sharedMradY=sharedMradZ=baseSharedMrad;
  var gunScale=gun/0.5, burstScale=bf*M.burst/0.08;
  var firstY=A.firstY*gunScale, firstZ=A.firstZ*gunScale;
  var addY=Math.sqrt(Math.max(0,A.nextY*A.nextY-A.firstY*A.firstY))*burstScale;
  var addZ=Math.sqrt(Math.max(0,A.nextZ*A.nextZ-A.firstZ*A.firstZ))*burstScale;
  techMradY=Math.sqrt(firstY*firstY+(n>1?addY*addY:0))*_AIM_MEDIAN_TO_SIGMA;
  techMradZ=Math.sqrt(firstZ*firstZ+(n>1?addZ*addZ:0))*_AIM_MEDIAN_TO_SIGMA;
  if(n>1){ recoilMradY=A.delta*burstScale; recoilMradZ=A.delta*burstScale; }
  sigmaRecoil=Math.sqrt((addY*addY+addZ*addZ)/2)*_AIM_MEDIAN_TO_SIGMA;
}else{
  /* 實槍 gun 與平台後座只在技術散佈計一次，不重複進入 baseSharedMrad。 */
  sharedMradY=sharedMradZ=baseSharedMrad;
  var rec=_AIM_K_RECOIL*bf*M.burst*Math.sqrt(n-1);
  techMradY=techMradZ=Math.sqrt(gun*gun+rec*rec+mv*mv);
  sigmaRecoil=rec;
}
var sharedY=shared.y*dist*sharedMradY/1000/tf;
var sharedZ=shared.z*dist*sharedMradZ/1000/tf;
var recoilY=dist*recoilMradY/1000/tf, recoilZ=dist*recoilMradZ/1000/tf;
var sigmaY=Math.sqrt(sharedMradY*sharedMradY+techMradY*techMradY)*dist/1000/tf;
return {
  sx:0,
  sy:sharedY+_gaussRand()*dist*techMradY/1000/tf,
  sz:sharedZ+_gaussRand()*dist*techMradZ/1000/tf,
  recoilY:recoilY, recoilZ:recoilZ,
  sharedErrorY:sharedY, sharedErrorZ:sharedZ,
  baseScatter:dist*techMradY/1000/tf, sigmaPlane:sigmaY, sigmaTheta:sigmaY/dist,
  sigmaAim:dist*sharedMradY/1000/tf, sigmaShooter:sg, sigmaGun:gun,
  sigmaRecoil:sigmaRecoil,
  sigmaRecoilY:dist*techMradY/1000/tf, sigmaRecoilZ:dist*techMradZ/1000/tf,
  sigmaMove:mv, meanRecoilMrad:recoilMradY, meanRecoilMradY:recoilMradY,
  meanRecoilMradZ:recoilMradZ, accum:1, platform:plat,
  rangeErr:(typeof opts.rangeErr==='number' ? opts.rangeErr : P.rangeErr)*M.rangeErr
};
};
/* ===== rev-aim-model:end ===== */


/* 瞄準點 Y（目標局部座標，腳底=0）。
   0.85／0.35 是舊人偶的「身體／腿部」語義，不是永久世界高度。
   有目標時對齊當下人偶的實際部件中心；特殊彈藥與其他自定高度仍保留原值。 */
window._getWeaponAimY = function(weaponId, ammoId, vid, target){
  if(ammoId && typeof AMMO !== 'undefined' && AMMO[ammoId] && typeof AMMO[ammoId].aimY === 'number'){
    return AMMO[ammoId].aimY;
  }
  /* 具名武器 id（base_mag_scope_grip）先解析回 baseId，否則改裝後瞄準參數全部失效 */
  var _wid = weaponId;
  if(_wid && typeof parseNamedId === 'function'){
    var _p = parseNamedId(_wid);
    if(_p && _p.baseId) _wid = _p.baseId;
  }
  var _wd = (_wid && typeof WEAPONS !== 'undefined') ? WEAPONS[_wid] : null;
  var _rawAim = (_wd && typeof _wd.aimY === 'number') ? _wd.aimY : null;
  if(_rawAim === null && _wid && typeof window.getVehicleWeaponAimY === 'function') _rawAim = window.getVehicleWeaponAimY(_wid);
  if(_rawAim === null) _rawAim = 0.85;
  var _isLegDefault = !!(_wd && _wd.type === '霰彈槍' && _rawAim === 0.35);
  if(target && !target.isVehicle && !target.isBoss && !target.isStructure && (_rawAim === 0.85 || _isLegDefault) && typeof window._humanRigAimY === 'function'){
    var _box = window._getTargetBox(target);
    var _rigAim = window._humanRigAimY(target, _box, _isLegDefault ? 'leg' : 'body');
    if(typeof _rigAim === 'number' && isFinite(_rigAim)) return _rigAim;
  }
  return _rawAim;
};

window._skillAimSolution = function(weaponId, ammoId, target, attacker, baseAim, baseHr, skillOwner){
  if(skillOwner !== 'player' && skillOwner !== 'ally') return { aimY:baseAim, hr:baseHr, mode:null };
  if(!target || target.isVehicle || target.isBoss || typeof hasSkillEffect !== 'function') return { aimY:baseAim, hr:baseHr, mode:null };
  let wid = weaponId;
  if(wid && typeof parseNamedId === 'function'){
    const parsed = parseNamedId(wid);
    if(parsed && parsed.baseId) wid = parsed.baseId;
  }
  const wd = (typeof WEAPONS !== 'undefined') ? WEAPONS[wid] : null;
  if(wd && (wd.slot === 'rpg' || wd.slot === 'throwable' || wd.slot === 'melee')) return { aimY:baseAim, hr:baseHr, mode:null };
  const allied = skillOwner === 'ally';
  let mode;
  if(allied){
    mode = hasSkillEffect('passengerAimHead', 'ally') ? 'head' : (hasSkillEffect('passengerAimLeg', 'ally') ? 'leg' : (hasSkillEffect('passengerAimBody', 'ally') ? 'body' : null));
  } else {
    mode = hasSkillEffect('aimAdaptive', 'player') ? 'adaptive' : (hasSkillEffect('aimHead', 'player') ? 'head' : (hasSkillEffect('aimLeg', 'player') ? 'leg' : (hasSkillEffect('aimBody', 'player') ? 'body' : null)));
  }
  if(!mode) return { aimY:baseAim, hr:baseHr, mode:null };
  if(mode === 'adaptive'){
    const ammo = (typeof AMMO !== 'undefined') ? AMMO[ammoId] : null;
    const pen = ammo ? (ammo.penMM || 0) : (wd ? (wd.penMM || 0) : 0);
    const headArmor = (typeof getEnemyArmorMMForPart === 'function') ? getEnemyArmorMMForPart(target, 'head') : 0;
    const bodyArmor = (typeof getEnemyArmorMMForPart === 'function') ? getEnemyArmorMMForPart(target, 'top') : 0;
    if(wd && wd.type === '霰彈槍') mode = 'leg';
    else if(wd && wd.type === '狙擊槍' && pen >= headArmor) mode = 'head';
    else if(pen < bodyArmor && pen >= headArmor) mode = 'head';
    else if(pen < bodyArmor && pen < headArmor) mode = 'leg';
    else mode = 'body';
  }
  const box = window._getTargetBox(target) || { H:1.7 };
  let aimY = (typeof window._humanRigAimY==='function') ? window._humanRigAimY(target,box,mode) : null;
  if(typeof aimY !== 'number'){
    const part = mode === 'head' ? 'face' : (mode === 'leg' ? 'other' : 'top');
    const segment = HIT_PART_SEGMENTS.find(function(s){ return s.part === part; });
    const ratio = segment ? (segment.lo + segment.hi) / 2 : 0.625;
    aimY = box.H * ratio;
  }
  let hr = (typeof baseHr === 'number') ? baseHr : 50;
  if(!allied && ((mode === 'head' && hasSkillEffect('aimHeadFocus', 'player')) || (mode === 'leg' && hasSkillEffect('aimLegFocus', 'player')))) hr = Math.min(99, hr * 1.15);
  return { aimY:aimY, hr:hr, mode:mode };
};

/* 連發累積係數 */
window._getWeaponBurstFactor = function(weaponId, vid){
  var _wid = weaponId;
  if(_wid && typeof parseNamedId === 'function'){
    var _p = parseNamedId(_wid);
    if(_p && _p.baseId) _wid = _p.baseId;
  }
  if(_wid && typeof WEAPONS !== 'undefined' && WEAPONS[_wid] && typeof WEAPONS[_wid].burstFactor === 'number'){
    return WEAPONS[_wid].burstFactor;
  }
  if(_wid && vid && typeof window.getVehicleWeaponBurst === 'function'){
    return window.getVehicleWeaponBurst(vid, _wid);
  }
  return 0.08;
};

/* 標準正態隨機（Box-Muller，clip 3σ） */
function _gaussRand(){
  /* 1-random 直接落在 (0,1]，不以拒絕採樣循環等待非零值。 */
  var u = 1 - Math.random(), v = Math.random();
  var g = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  return Math.max(-3, Math.min(3, g));
}



/* 預判點 */
window._predictTargetPoint = function(tgtWorldX, tgtVx, flightSec){
  return (tgtWorldX || 0) + (tgtVx || 0) * (flightSec || 0);
};

/* Boss 的彈道擁有者是 battle，但玩家代理與相機資料在編組 combat；
   探索與後院仍沿用原有 owner，避免把不存在的 owner.allies 當成世界原點。 */
function _ballisticScene(owner){
  if(owner&&owner._squad&&owner._squad.combat)return owner._squad.combat;
  return owner||window._combat;
}

/* 發射一次 */
/* ===== rev-fire-aim:start ===== */
/* 發射一次 —— 命中層唯一入口。
   平台／瞄具／握把／模式／炮架由 cfg 或裝備定義推導，呼叫端不需改。
   測距誤差只進「預測飛行時間」→ 表現為領前誤差；實際飛行仍用真幾何。
   高速彈此項可忽略，慢彈對快目標才顯著（RPG 打行進載具）。 */
window._weaponFire = function(cfg){
if(!cfg || !cfg.owner || !cfg.target) return null;
/* ===== rev-incoming-inline: 來襲彈道正規化（原包裝層併入本體）=====
   1. slot==='rpg' → isRPG：火箭本體＋尾煙＋命中爆炸，不畫成曳光線。
   2. 目標為載具且未指定 aimY → 判定盒幾何中心 H/2（世界米）。
      視覺落點由 _hitCtx.y → _vehicleHitScreenPos 決定，與瞄準點解耦。
   原靠 monkey-patch 注入，核心行為分散兩處；此處為唯一來源。 */
if(cfg.weaponId && typeof WEAPONS !== 'undefined' && WEAPONS[cfg.weaponId] && WEAPONS[cfg.weaponId].slot === 'rpg' && !cfg.isRPG) cfg.isRPG = true;
if(cfg.target && cfg.target.isVehicle && typeof cfg.aimY !== 'number'){
var _bxA = (typeof window._getTargetBox === 'function') ? window._getTargetBox(cfg.target) : null;
if(_bxA && _bxA.H > 0){ cfg.aimY = _bxA.H / 2; }
else {
var ay = (typeof window._vehicleAimWorldY === 'function') ? window._vehicleAimWorldY() : null;
if(ay != null) cfg.aimY = ay;
}
}
var _t = cfg.target;
var _twx = (typeof cfg.targetWorldX==='number') ? cfg.targetWorldX : (_t.worldX||0);
var _tvx = (typeof cfg.targetVx==='number') ? cfg.targetVx : (_t._vx||0);
var _ty  = (typeof cfg.targetY==='number') ? cfg.targetY : (_t.y||0);
var _startZ = (typeof cfg.startZ==='number') ? cfg.startZ : 0;
var _tz = (typeof cfg.targetWorldZ==='number') ? cfg.targetWorldZ : (typeof _t._ballisticZ==='number' ? _t._ballisticZ : ((typeof _t.worldZ==='number') ? _t.worldZ : 0));
var _dist = Math.hypot(_twx-(cfg.startX||0),_tz-_startZ);
var _aabb = window._getTargetAABB(_t);
var _box  = window._getTargetBox(_t);
var _rngGate = (typeof cfg.weaponRange==='number'&&cfg.weaponRange>0) ? cfg.weaponRange : Infinity;
var _halfL = (_box&&_box.L>0) ? _box.L/2 : 0;
if(_dist - _halfL > _rngGate) return null;
var _spd = cfg.flightSpeed || 800;
var _dx0 = _twx - (cfg.startX||0);
var _dz0 = _tz - _startZ;
var _tvx0 = (typeof _tvx==='number'&&isFinite(_tvx)) ? _tvx : 0;
var _tvz0 = (typeof cfg.targetVz==='number'&&isFinite(cfg.targetVz)) ? cfg.targetVz : ((typeof _t._vz==='number'&&isFinite(_t._vz)) ? _t._vz : 0);
/* 飛行時間使用同一個 X／Z 世界平面；靜止 X 目標保留原速度公式。 */
var _qa=_tvx0*_tvx0+_tvz0*_tvz0-_spd*_spd,_qb=2*(_dx0*_tvx0+_dz0*_tvz0),_qc=_dist*_dist;
var _qd=_qb*_qb-4*_qa*_qc,_flightSec=_dist/_spd;
if(_qc>0&&_qd>=0&&Math.abs(_qa)>1e-9){
  var _root=Math.sqrt(_qd),_t1=(-_qb-_root)/(2*_qa),_t2=(-_qb+_root)/(2*_qa);
  var _positive=[_t1,_t2].filter(function(t){return t>0&&isFinite(t);});
  if(_positive.length)_flightSec=Math.min.apply(Math,_positive);
}else if(Math.abs(_qb)>1e-9){_flightSec=Math.max(_flightSec,-_qc/_qb);}
_flightSec=Math.max(0.016,_flightSec);
var _bf = (typeof cfg.burstFactor==='number') ? cfg.burstFactor : window._getWeaponBurstFactor(cfg.weaponId, cfg.vid);
if((cfg.skillOwner === 'player' || cfg.skillOwner === 'ally') && (cfg.burstCount || 1) > 1 && typeof hasSkillEffect === 'function'){
  const allied = cfg.skillOwner === 'ally';
  const mastered = allied ? hasSkillEffect('passengerShootBurst', 'ally') : hasSkillEffect('shootBurstMastery', 'player');
  if(mastered) _bf *= (!allied && hasSkillEffect('shootBurstMasteryII', 'player')) ? 0.60 : 0.75;
}
var _o = { weaponId:cfg.weaponId, weaponType:cfg.weaponType, scope:cfg.scope, grip:cfg.grip,
platform:cfg.platform, rangeErr:cfg.rangeErr, stabMrad:cfg.stabMrad, shooterSpeed:cfg.shooterSpeed, dist:_dist,
chainStore:(cfg.skillOwner==='player' ? cfg.owner : cfg.attacker), chainTarget:cfg.target, chainShot:cfg };
if((!_o.weaponType||!_o.scope||!_o.grip) && typeof itemDef==='function'){
var _d = itemDef(cfg.weaponId);
if(_d){ if(!_o.weaponType) _o.weaponType=_d.type;
if(!_o.scope) _o.scope=_d.scope; if(!_o.grip) _o.grip=_d.grip; } }
if(cfg.vid && typeof window._vehFcs==='function'){
var _f = window._vehFcs(cfg.vid);
if(_f){ if(!_o.platform) _o.platform=_f.platform;
if(_o.rangeErr==null){
var _wr = (typeof window._vehRangeErr==='function') ? window._vehRangeErr(cfg.vid, cfg.weaponId) : _f.rangeErr;
if(typeof _wr==='number') _o.rangeErr=_wr; }
if(_o.stabMrad==null) _o.stabMrad=_f.stabMrad; } }
if(!_o.platform) _o.platform='handheld';
if(_o.shooterSpeed==null){
_o.shooterSpeed = cfg.vid ? ((typeof window._currentWorldSpeed==='function') ? window._currentWorldSpeed() : 0) : 0; }
var _aimYLocal = (typeof cfg.aimY==='number') ? cfg.aimY : window._getWeaponAimY(cfg.weaponId, cfg.ammoId, cfg.vid, _t);
let _hrSkill = cfg.hr || 50;
if(typeof cfg.aimY !== 'number' && typeof window._skillAimSolution === 'function'){
  const _aimSkill = window._skillAimSolution(cfg.weaponId, cfg.ammoId, _t, cfg.attacker, _aimYLocal, _hrSkill, cfg.skillOwner);
  _aimYLocal = _aimSkill.aimY;
  _hrSkill = _aimSkill.hr;
}
var _tFace = 1;
if(_box && _dist>0.01) _tFace = Math.max(0.05, (_dist-_box.L/2)/_dist);
var _scat = window._calcWeaponScatter3D(cfg.weaponRange||15, _hrSkill, cfg.burstCount||1, _bf, _box, _tFace, _o);
if(cfg.attacker)cfg.attacker._shotRecoil={mrad:_scat.sigmaRecoil,at:_simNow(),resetMs:cfg.attacker._chainResetMs||600,chain:cfg.burstCount||1};
var _re = (typeof _scat.rangeErr==='number') ? _scat.rangeErr : 0;
var _dR = (_re>0) ? (_gaussRand()*_re*_dist) : 0;
var _flightEst = _dist>0 ? Math.max(0.016,_flightSec*Math.max(0,_dist+_dR)/_dist) : _flightSec;
var _predictX = window._predictTargetPoint(_twx, _tvx0, _flightEst);
var _tvz = _tvz0;
var _predictZ = window._predictTargetPoint(_tz, _tvz, _flightEst);
/* 手動抬高只修正「估計距離／分劃」與實際距離之間的落點差。
   主炮自動抬高不在此路徑內；這裡使用本次射擊的同一個測距樣本，避免 X／Y 各自抽一個距離。 */
var _manualDropError = 0;
if(cfg.manualElevation && _dist > 0 && _spd > 0){
  var _estimatedRange = Math.max(0, _dist + _dR);
  var _stepM = (typeof cfg.elevationStepM === 'number' && cfg.elevationStepM > 0) ? cfg.elevationStepM : 0;
  var _sightRange = _stepM > 0 ? Math.max(0, Math.round(_estimatedRange / _stepM) * _stepM) : _estimatedRange;
  _manualDropError = 0.5 * 9.81 * (Math.pow(_sightRange / _spd, 2) - Math.pow(_dist / _spd, 2));
}
var _bullet = {
owner: cfg.owner,
attacker: cfg.attacker || null,
weaponId: cfg.weaponId,
ammoId: cfg.ammoId,
/* 在飛途中換匣不得改寫這一發；人物與掩體都讀同一份實彈資料。 */
ammoRarity: cfg.ammoRarity || null,
coverDamage: (typeof cfg.coverDamage === 'number' && isFinite(cfg.coverDamage)) ? Math.max(0, cfg.coverDamage) : null,
coverBaseDamage: (typeof cfg.coverBaseDamage === 'number' && isFinite(cfg.coverBaseDamage)) ? Math.max(0, cfg.coverBaseDamage) : null,
/* 場景層確認的本發穿深；掩體不能反查車載武器與彈種，必須隨實彈保存。 */
penMM: (typeof cfg.penMM === 'number' && isFinite(cfg.penMM)) ? Math.max(0, cfg.penMM) : null,
isGrenade: !!cfg.isGrenade,
startX: cfg.startX||0,
startY: (typeof cfg.startY==='number') ? cfg.startY : 1.5,
startZ: (typeof cfg.startZ==='number') ? cfg.startZ : 0,
/* rev-wf-base-y: 沉積線兩端的螢幕腳底（可選）。世界座標系無單一地平線的場景
   （後院每列不同）由此提供，供尾煙粒子保存自己的腳底錨。 */
baseFromY: (typeof cfg.baseFromY==='number') ? cfg.baseFromY : undefined,
baseToY: (typeof cfg.baseToY==='number') ? cfg.baseToY : undefined,
impactX: _predictX,
impactY: _ty + _aimYLocal + _scat.sy + (_scat.recoilY || 0) + _manualDropError,
recoilY: _scat.recoilY || 0,
manualDropError: _manualDropError,
impactZ: ((typeof cfg.aimZ==='number') ? cfg.aimZ : _predictZ) + _scat.sz + (_scat.recoilZ || 0),
recoilZ: _scat.recoilZ || 0,
flightTimeSec: _flightSec,
startTime: _simNow(),
targetSnapshotX: _twx,
targetSnapshotVx: _tvx0,
targetSnapshotY: _ty,
targetSnapshotZ: _tz,
targetSnapshotVz: _tvz,
guidanceMode: cfg.guidanceMode || 'none',
guidanceUpdateMs: cfg.guidanceUpdateMs || 0,
lastGuidanceAt: _simNow(),
hr: _hrSkill,
burstCount: cfg.burstCount||1,
burstFactor: _bf,
weaponRange: cfg.weaponRange||15,
flightSpeed: _spd,
target: _t,
targetAABB: _aabb,
targetBox: _box,
aimOpts: _o,
onHit: cfg.onHit,
onMiss: cfg.onMiss,
onTracer: cfg.onTracer || null,
muzzleN: cfg.muzzleN || null,
tracerColor: cfg.tracerColor || ((cfg.ammoId&&typeof AMMO!=='undefined'&&AMMO[cfg.ammoId]&&typeof window._rarityBulletColor==='function')?window._rarityBulletColor(AMMO[cfg.ammoId].rarity):null),
tracerRarity: cfg.tracerRarity || ((cfg.ammoId&&typeof AMMO!=='undefined'&&AMMO[cfg.ammoId])?AMMO[cfg.ammoId].rarity:null),
isRPG: !!cfg.isRPG,
isEnemyBullet: !!cfg.isEnemyBullet,
_resolved: false,
_hitDetected: false
};
/* 敵人曳光在發射當下建立，使用與實彈相同的槍口與預定撞點。 */
if(_bullet.isEnemyBullet && !_bullet.isRPG){
  var _ccF = _ballisticScene(cfg.owner);
  if(_ccF && _ccF.sm && _ccF.tracers){
    var _pWXf = (_ccF.allies && _ccF.allies[0]) ? _ccF.allies[0].worldX : 0;
    var _chff = (typeof CHAR_HEIGHT_FACTOR === 'number') ? CHAR_HEIGHT_FACTOR : 0.58;
    var _phmf = (typeof PLAYER_HEIGHT_M === 'number') ? PLAYER_HEIGHT_M : 1.7;
    var _srcXf = (_bullet.muzzleN && typeof _bullet.muzzleN.x === 'number') ? _bullet.muzzleN.x : EXPLORE_HERO_X_RATIO + ((_bullet.startX || 0) - _pWXf) / _ccF.sm.screenRightWorld * (1 - EXPLORE_HERO_X_RATIO);
    var _srcYf = (_bullet.muzzleN && typeof _bullet.muzzleN.y === 'number') ? _bullet.muzzleN.y : 0.95 - (_bullet.startY || 1.3) * (_chff / _phmf);
    var _tipXf = EXPLORE_HERO_X_RATIO + (_bullet.impactX - _pWXf) / _ccF.sm.screenRightWorld * (1 - EXPLORE_HERO_X_RATIO);
    var _tipYf = 0.95 - _bullet.impactY * (_chff / _phmf);
    _ccF.tracers.push({ sx:_srcXf, sy:_srcYf, tx:_tipXf, ty:_tipYf, born:_simNow(), dur:Math.max(200, _bullet.flightTimeSec * 1000), color:(_bullet.tracerColor || '#ffb300'), hit:true, _target:cfg.target, _bullet:_bullet });
    _bullet._tracerCreated = true;
  }
}
_wbsGet(cfg.owner).push(_bullet);
return _bullet;
};
/* ===== rev-fire-aim:end ===== */


/* 制導更新（無線指令 / 激光駕束） */
/* ===== rev-guid-aim:start ===== */
/* 制導更新：每次更新重新量測目標狀態 → 領前誤差被制導吃掉。
   散佈仍走同一條角量模型，瞄準基準與首發一致。 */
window._updateGuidedBullet = function(b, now){
if(!b || b._resolved || b.guidanceMode==='none') return;
if(!b.guidanceUpdateMs) return;
if(now - b.lastGuidanceAt < b.guidanceUpdateMs) return;
var _t=b.target;
if(!_t || _t.hp<=0) return;
b.lastGuidanceAt = now;
var _elapsed=(now-b.startTime)/1000;
var _remain=Math.max(0, b.flightTimeSec-_elapsed);
var _curVx=(typeof _t._vx==='number')?_t._vx:b.targetSnapshotVx;
var _predictX=window._predictTargetPoint(_t.worldX,_curVx,_remain);
var _curZ=(typeof _t._ballisticZ==='number')?_t._ballisticZ:((typeof _t.worldZ==='number')?_t.worldZ:(b.targetSnapshotZ||0));
var _curVz=(typeof _t._vz==='number')?_t._vz:(b.targetSnapshotVz||0);
var _predictZ=window._predictTargetPoint(_curZ,_curVz,_remain);
var _box=window._getTargetBox(_t)||b.targetBox;
var _dist=Math.hypot((_t.worldX||0)-(b.startX||0),_curZ-(b.startZ||0));
var _tFace=1;
if(_box&&_dist>0.01) _tFace=Math.max(0.05,(_dist-_box.L/2)/_dist);
var _o=b.aimOpts||{}; _o.dist=_dist;
var _scat=window._calcWeaponScatter3D(b.weaponRange,b.hr,b.burstCount,b.burstFactor,_box,_tFace,_o);
var _aimYLocal=(_t.isVehicle&&_box&&_box.H>0)?_box.H/2:window._getWeaponAimY(b.weaponId,b.ammoId,null,_t);
var _ty=(typeof _t.y==='number')?_t.y:b.targetSnapshotY;
b.targetBox=_box;
b.impactX=_predictX;
b.impactY=_ty+_aimYLocal+_scat.sy+(_scat.recoilY||0);
b.recoilY=_scat.recoilY||0;
b.impactZ=_predictZ+_scat.sz+(_scat.recoilZ||0);
b.recoilZ=_scat.recoilZ||0;
};
/* ===== rev-guid-aim:end ===== */


/* 線段 vs AABB（2D slab 法）；返回 {hit: bool, t: 交點參數 [0,1]} */
function _raySegAABB(x1, y1, x2, y2, ax, ay, aw, ah){
  var dx = x2 - x1, dy = y2 - y1;
  var tmin = 0, tmax = 1;
  if(Math.abs(dx) < 1e-9){
    if(x1 < ax || x1 > ax + aw) return { hit: false, t: -1 };
  } else {
    var tx1 = (ax - x1) / dx, tx2 = (ax + aw - x1) / dx;
    tmin = Math.max(tmin, Math.min(tx1, tx2));
    tmax = Math.min(tmax, Math.max(tx1, tx2));
    if(tmin > tmax) return { hit: false, t: -1 };
  }
  if(Math.abs(dy) < 1e-9){
    if(y1 < ay || y1 > ay + ah) return { hit: false, t: -1 };
  } else {
    var ty1 = (ay - y1) / dy, ty2 = (ay + ah - y1) / dy;
    tmin = Math.max(tmin, Math.min(ty1, ty2));
    tmax = Math.min(tmax, Math.max(ty1, ty2));
    if(tmin > tmax) return { hit: false, t: -1 };
  }
  if(tmax < 0 || tmin > 1) return { hit: false, t: -1 };
  return { hit: true, t: Math.max(0, tmin) };
}
/* 線段 vs 近邊緣 Y-Z 平面（rev-box3d）。dir>0 → x1；dir<0 → x2
   回傳 {t,x,y,z,face}；face x2=正面（車頭朝右）, x1=後面 */
/* ===== rev-ray-slab:start ===== */
/* 命中 = 射線與目標實體相交，六面皆可入射。
   人形使用 09b 當下繪製部件的有向盒，部位直接來自實際相交部件；
   載具/Boss 仍用原包圍盒六面。
   回傳契約不變：{t,x,y,z,face}；face 新增 y1/y2/z1/z2。 */
function _raySlab(sx,sy,sz,dx,dy,dz,x0,x1,y0,y1,z0,z1){
var tmin=0, tmax=1, ax=-1, sg=0;
function axis(p,d,lo,hi,id){
if(Math.abs(d)<1e-9){ return !(p<lo||p>hi); }
var t1=(lo-p)/d, t2=(hi-p)/d, s=-1;
if(t1>t2){ var tt=t1; t1=t2; t2=tt; s=1; }
if(t1>tmin){ tmin=t1; ax=id; sg=s; }
if(t2<tmax) tmax=t2;
return tmin<=tmax; }
if(!axis(sx,dx,x0,x1,0)) return null;
if(!axis(sy,dy,y0,y1,1)) return null;
if(!axis(sz,dz,z0,z1,2)) return null;
if(tmax<0||tmin>1||tmin<0) return null;
return { t:tmin, axis:ax, sgn:sg }; }
window._raySegFrontFace = function(sx,sy,sz,ex,ey,ez,twx,box,tgt,rigParts){
if(!box) return null;
var dx=ex-sx, dy=ey-sy, dz=ez-sz;
if(Math.abs(dx)<1e-9&&Math.abs(dy)<1e-9&&Math.abs(dz)<1e-9) return null;
var best=null;
function take(r,part,partId){
if(!r) return;
/* 同一入射面重疊時由後繪製的具體部件優先（例如臉覆於頭）。 */
if(best&&r.t>best.t+1e-9) return;
var f = r.axis===0 ? (r.sgn<0?'x1':'x2') : r.axis===1 ? (r.sgn<0?'y1':'y2') : (r.sgn<0?'z1':'z2');
if(r.axis<0) f = dx>0?'x1':'x2';
best={ t:r.t, x:sx+dx*r.t, y:sy+dy*r.t, z:sz+dz*r.t, face:f, part:part||null, partId:partId||null, armorPart:(partId==='face'?'face':part)||part||null }; }
var isHuman = tgt && !tgt.isVehicle && !tgt.isBoss && !tgt.isStructure;
if(isHuman){
var parts=rigParts||((typeof window._humanRigParts==='function')?window._humanRigParts(tgt,box):null);
if(parts&&parts.length){
for(var pi=0;pi<parts.length;pi++){
var p=parts[pi],a=p.inv;
var lx=a[0]*sx+a[2]*sy+a[4],ly=a[1]*sx+a[3]*sy+a[5];
var ldx=a[0]*dx+a[2]*dy,ldy=a[1]*dx+a[3]*dy;
var lz=(sz-p.zCenter)/p.scale,ldz=dz/p.scale;
take(_raySlab(lx,ly,lz,ldx,ldy,ldz,0,p.w,0,p.h,-p.depth/2,p.depth/2),p.part,p.id);
}
}else{
var B=window._humanSilhouetteBands();
var foot=(typeof box.yFoot==='number')?box.yFoot:0;
var H=(box.H>0)?box.H:1.7, L=(box.L>0)?box.L:0.5, k=H/1.7;
var zc=(typeof box.zCenter==='number')?box.zCenter:0;
for(var i=0;i<B.length;i++){ var b=B[i];
take(_raySlab(sx,sy,sz,dx,dy,dz, twx-L/2,twx+L/2, foot+b.y0*k,foot+b.y1*k, zc-b.hw*k,zc+b.hw*k),b.part,null); }
}
} else {
var f0=(typeof box.yFoot==='number')?box.yFoot:0;
var zc=(typeof box.zCenter==='number')?box.zCenter:0;
take(_raySlab(sx,sy,sz,dx,dy,dz, twx-box.L/2,twx+box.L/2, f0,f0+box.H, zc-box.D/2,zc+box.D/2)); }
return best; };
/* ===== rev-ray-slab:end ===== */

/* 面 → 高度帶。載具查 _vGetFaceBands（由現有正面權重推導），步兵四段 */
function _bandsForTarget(tgt, box, face){
if(tgt && tgt.isVehicle && typeof window._vGetFaceBands === 'function'){
var facing = (face === 'x2') ? 'front' : ((face === 'x1') ? 'rear' : 'side');
var b = window._vGetFaceBands(tgt.vehicleId, facing);
if(b && b.length) return b;
}
return HIT_PART_SEGMENTS;
}

function _partFromHit(tgt, box, r, face, z){
/* rev-bossbox: Boss 的 2D AABB 是正面 billboard，部位由 (u,v) 決定 */
if(tgt && tgt.isBoss){
if(typeof window._bossPartFromUV === 'function'){
var u = (box.D > 0) ? (((typeof z === 'number') ? z : 0) / box.D + 0.5) : 0.5;
return window._bossPartFromUV(tgt, u, r);
}
return 'body';
}
if(tgt && tgt.isVehicle){
var bands = _bandsForTarget(tgt, box, face);
for(var i = 0; i < bands.length; i++){ if(r < bands[i].hi) return bands[i].part; }
return bands[bands.length - 1].part;
}
return _partFromYRatio(r);
}


/* 每幀檢測碰撞 + 結算 */
window._tickWeaponBullets = function(owner, dt, allTargets){
  var _bullets = _wbsGet(owner);
  if(!_bullets.length) return;
  var now = _simNow();
  function _settle(b, tgt, box, hit){
    b._resolved = true; b._hitDetected = true;
    var _r = (hit.y - box.yFoot) / box.H;
    var _part = hit.part || _partFromHit(tgt, box, _r, hit.face, hit.z);
    window._hitCtx = { target:tgt, attacker:(b.attacker || null), part:_part, armorPart:hit.armorPart||_part, x:hit.x, y:hit.y, z:hit.z, face:hit.face, isDirect:true, bullet:b };
    var _vh = (typeof window._getTargetHitVisualWorld === 'function') ? window._getTargetHitVisualWorld(tgt) : null;
    var _dxT = b.impactX - b.startX;
    var _tC = 0.5;
    if(Math.abs(_dxT) > 1e-6){
      _tC = ((typeof tgt.worldX === 'number' ? tgt.worldX : hit.x) - b.startX) / _dxT;
      if(!isFinite(_tC)) _tC = 0.5;
      if(_tC < 0) _tC = 0; if(_tC > 3) _tC = 3;
    }
    var _tracerX = _vh ? _vh.wx : (b.startX + _dxT * _tC);
    var _tracerY = _vh ? _vh.wy : (b.startY + (b.impactY - b.startY) * _tC);
    window._hitCtx = { target:tgt, attacker:(b.attacker || null), part:_part, armorPart:hit.armorPart||_part, x:hit.x, y:hit.y, z:hit.z, face:hit.face, isDirect:true, bullet:b };
    if(typeof b.onTracer === 'function'){
      try { b.onTracer(_tracerX, _tracerY, tgt, _part); } catch(e){ console.warn('[wpTrace]', e); }
    }
    if(b.isEnemyBullet && !b.isRPG){
      var _ccE = _ballisticScene(owner);
      if(_ccE && _ccE.sm && _ccE.tracers){
        var _pWXe = (_ccE.allies && _ccE.allies[0]) ? _ccE.allies[0].worldX : 0;
        var _chfe = (typeof CHAR_HEIGHT_FACTOR === 'number') ? CHAR_HEIGHT_FACTOR : 0.58;
        var _phme = (typeof PLAYER_HEIGHT_M === 'number') ? PLAYER_HEIGHT_M : 1.7;
        var _srcXe = (b.muzzleN && typeof b.muzzleN.x === 'number') ? b.muzzleN.x : EXPLORE_HERO_X_RATIO + ((b.startX || 0) - _pWXe) / _ccE.sm.screenRightWorld * (1 - EXPLORE_HERO_X_RATIO);
        var _srcYe = (b.muzzleN && typeof b.muzzleN.y === 'number') ? b.muzzleN.y : 0.95 - (b.startY || 1.3) * (_chfe / _phme);
        var _tipXe;
        if(tgt && tgt.isPassenger && tgt.srv){
          var _pfArrE = (window._explore && window._explore.passengersFollowing) || [];
          var _foundE = false;
          for(var _iE = 0; _iE < _pfArrE.length; _iE++){
            if(_pfArrE[_iE].srv && _pfArrE[_iE].srv.id === tgt.srv.id){ _tipXe = _pfArrE[_iE].screenX; _foundE = true; break; }
          }
          if(!_foundE){ _tipXe = EXPLORE_HERO_X_RATIO + (_tracerX - _pWXe) / _ccE.sm.screenRightWorld * (1 - EXPLORE_HERO_X_RATIO); }
        } else {
          _tipXe = EXPLORE_HERO_X_RATIO + (_tracerX - _pWXe) / _ccE.sm.screenRightWorld * (1 - EXPLORE_HERO_X_RATIO);
        }
        var _tipYe = 0.95 - _tracerY * (_chfe / _phme);
        var _trE = _ccE.tracers.find(function(t){ return t._bullet === b; });
        if(_trE){ _trE.tx=_tipXe; _trE.ty=_tipYe; _trE.hit=true; _trE._target=tgt; }
        else _ccE.tracers.push({ sx:_srcXe, sy:_srcYe, tx:_tipXe, ty:_tipYe, born:_simNow(), dur:200, color:(b.tracerColor || '#ffb300'), hit:true, _target:tgt, _bullet:b });
      }
    }
    if(typeof b.onHit === 'function'){
      try { b.onHit(_tracerX, _tracerY, tgt, _part, { x:hit.x, y:hit.y, z:hit.z, face:hit.face, armorPart:hit.armorPart||_part }); }
      catch(e){ console.warn('[wpHit]', e); }
    }
    if(window.CoverSystem) window.CoverSystem.applyDeferred(b);
    window._hitCtx = null;
  }
  for(var i = _bullets.length - 1; i >= 0; i--){
    var b = _bullets[i];
    if(b._resolved){ _bullets.splice(i, 1); continue; }
    if(b.guidanceMode !== 'none') window._updateGuidedBullet(b, now);
    var _elapsed = (now - b.startTime) / 1000;
    var _progress = Math.min(1, _elapsed / b.flightTimeSec);
    var _sz = (typeof b.startZ === 'number') ? b.startZ : 0;
    var _ez = (typeof b.impactZ === 'number') ? b.impactZ : 0;
    /* rev-aps-pre-decide: 幾何相交（與 progress 無關）即決策，結果快取在彈體 */
    var _rayHit = null, _rayTgt = null, _rayBox = null;
    if(!b.isGrenade){
      var _cand = [];
      if(allTargets && allTargets.length){
        for(var ti = 0; ti < allTargets.length; ti++) _cand.push(allTargets[ti]);
      }
      if(b.target && _cand.indexOf(b.target) < 0) _cand.push(b.target);
      for(var ci = 0; ci < _cand.length; ci++){
        var tgt = _cand[ci];
        if(!tgt || tgt.hp <= 0) continue;
        var _tgtIsAlly = window._isAllyUnit(tgt);
        if(b.isEnemyBullet){ if(!_tgtIsAlly) continue; } else { if(_tgtIsAlly) continue; }
        var box = (tgt === b.target && b.targetBox) ? b.targetBox : window._getTargetBox(tgt);
        if(!box) continue;
        var twx = (typeof tgt.worldX === 'number') ? tgt.worldX : 0;
        var hit = _raySegFrontFace(b.startX, b.startY, _sz, b.impactX, b.impactY, _ez, twx, box, tgt);
        if(hit && (!_rayHit || hit.t < _rayHit.t)){ _rayHit = hit; _rayTgt = tgt; _rayBox = box; }
      }
    }
    if(window.CoverSystem){
      var _coverHit = window.CoverSystem.findBulletHit(owner, b, _rayHit ? _rayHit.t : 1);
      if(_coverHit && _progress >= _coverHit.t){
        var _coverResult = window.CoverSystem.hitBullet(_coverHit, b);
        if(_coverResult.stopped){
          window.CoverSystem.stopBulletAtCover(b, _coverHit, _coverResult);
          continue;
        }
      }
    }
    var _aps = null;
    if(_rayHit && _rayTgt === b.target && _rayTgt.isVehicle){
      if(b._apsDone){ _aps = b._apsHit ? { t:b._apsT, wx:b._apsWX, wy:b._apsWY } : null; }
      else if(typeof window._apsDecide === 'function'){
        try { _aps = window._apsDecide(b, _rayHit); } catch(e){ _aps = null; }
      }
    }
    var _best = (_rayHit && _progress >= _rayHit.t) ? _rayHit : null;
    /* rev-trail-visual-end: 尾煙沿「起點→視覺終點」沉積，與爆炸同點。
       人形=中軸+命中高（每幀跟隨移動目標）；載具=實繪邊緣；APS=攔截面實繪高；
       射失=(impactX,0)，與 _rpgGroundBurst 完全同點。上限 t 沿用 T1/APS 夾止。 */
    var _mvD = (window.MISSILE_VISUAL && b.ammoId) ? window.MISSILE_VISUAL[b.ammoId] : null;
    if(_mvD && b.ammoId !== '9m14'){
      var _ccT = _ballisticScene(owner);
      if(_ccT && _ccT.sm){
        var _t0T = (typeof b._trailT === 'number') ? b._trailT : 0;
        var _tEnd = _progress, _lineB = b;
        if(_aps && typeof _aps.t === 'number'){
          _tEnd = Math.min(_progress, _aps.t);
          var _ayA = (typeof _aps.wy === 'number') ? _aps.wy : (b.startY + (b.impactY - b.startY) * _aps.t);
          _lineB = { startX:b.startX, startY:b.startY, impactX:_aps.wx, impactY:_ayA, baseFromY:b.baseFromY, baseToY:b.baseToY };
        } else if(_rayHit){
          _tEnd = Math.min(_progress, _rayHit.t);
          var _prevCtx = window._hitCtx;
          window._hitCtx = { target:_rayTgt, part:null, x:_rayHit.x, y:_rayHit.y, z:_rayHit.z, face:_rayHit.face, isDirect:true, bullet:b };
          var _vhE = (typeof window._getTargetHitVisualWorld === 'function') ? window._getTargetHitVisualWorld(_rayTgt) : null;
          window._hitCtx = _prevCtx;
          _lineB = { startX:b.startX, startY:b.startY, impactX:(_vhE ? _vhE.wx : _rayHit.x), impactY:(_vhE ? _vhE.wy : _rayHit.y), baseFromY:b.baseFromY, baseToY:b.baseToY };
        } else if(b.guidanceMode === 'none'){
          _lineB = { startX:b.startX, startY:b.startY, impactX:b.impactX, impactY:0, baseFromY:b.baseFromY, baseToY:b.baseToY };
        }
        var _PD = (_mvD.smoke === 'tracer') ? window._RPG27 : window.MISSILE_TRAIL;
/* rev-smoke-caliber: 羽流尺度按實際口徑 —— visual 條目有 r0 就覆寫尺度三項，
   壽命 / 濃度 / 上升仍沿用參數組。未標 r0 者（ATGM / 舊 rpg）行為不變。 */
if(_PD && typeof _mvD.r0 === 'number'){
_PD = { r0: _mvD.r0,
grow: (typeof _mvD.grow === 'number') ? _mvD.grow : _PD.grow,
spacing: (typeof _mvD.spacing === 'number') ? _mvD.spacing : _PD.spacing,
life: _PD.life, alpha: _PD.alpha, rise: _PD.rise };
}
/* rev-trail-param-domain: hit.t／aps.t 是彈道線（start→impact）的參數；
   沉積線（start→視覺爆點）長度不同，同一 t 落在不同物理點。
   _trailT 續存彈道域（跨幀可比），沉積時除以終端 t 歸一化到沉積線自身域 ——
   終端幀恰好 t=1，煙鋪到爆點；射失 _tTerm=1，行為不變。 */
var _tTermD = (_aps && typeof _aps.t === 'number') ? _aps.t : (_rayHit ? _rayHit.t : 1);
if(!(_tTermD > 1e-6)) _tTermD = 1e-6;
var _dnD = (_lineB === b) ? 1 : _tTermD;
var _v0D = Math.min(1, _t0T / _dnD), _v1D = Math.min(1, _tEnd / _dnD);
if(_v1D > _v0D && typeof window._rpgTrailDeposit === 'function') window._rpgTrailDeposit(_ccT, _lineB, _v0D, _v1D, _PD, ((!_aps && _rayHit && _rayTgt && _rayTgt.isVehicle) ? _rayTgt : null));
b._trailT = _tEnd;
      }
    }
    if(_aps && typeof _aps.t === 'number' && _progress >= _aps.t){
      var _ftA = _aps.t;
      _settle(b, _rayTgt, _rayBox, {
        t: _ftA, x: _aps.wx,
        y: b.startY + (b.impactY - b.startY) * _ftA,
        z: _sz + (_ez - _sz) * _ftA,
        face: _rayHit.face
      });
      _bullets.splice(i, 1); continue;
    }
    if(_best){ _settle(b, _rayTgt, _rayBox, _best); _bullets.splice(i, 1); continue; }
    if(_progress >= 1){
      if(window.CoverSystem) window.CoverSystem.applyDeferred(b);
      b._resolved = true;
      window._hitCtx = { target:b.target, part:null, x:b.impactX, y:b.impactY, z:_ez, isDirect:false, bullet:b };
      var _groundX = b.impactX, _groundY = b.impactY;
      var _sxM = (typeof b.startX === 'number') ? b.startX : 0;
      var _syM = (typeof b.startY === 'number') ? b.startY : 1.3;
      var _dxM2 = b.impactX - _sxM, _dyM2 = b.impactY - _syM;
      var _ccMM = _ballisticScene(owner);
      var _pWXMM = (_ccMM && _ccMM.allies && _ccMM.allies[0]) ? _ccMM.allies[0].worldX : 0;
      var _srwMM = (_ccMM && _ccMM.sm) ? _ccMM.sm.screenRightWorld : 2;
      var _hrMM = (typeof EXPLORE_HERO_X_RATIO === 'number') ? EXPLORE_HERO_X_RATIO : 0.25;
      var _rightWX = _pWXMM + _srwMM;
      var _leftWX = _pWXMM - _srwMM * _hrMM / Math.max(0.05, 1 - _hrMM);
      var _tEdge = 200;
      if(Math.abs(_dxM2) > 1e-6){
        _tEdge = (_dxM2 > 0) ? ((_rightWX - _sxM) / _dxM2) : ((_leftWX - _sxM) / _dxM2);
        if(!isFinite(_tEdge) || _tEdge < 1) _tEdge = 200;
        if(_tEdge > 200) _tEdge = 200;
      }
      var _tGround2 = Infinity;
      if(_dyM2 < -1e-6 && _syM > 0) _tGround2 = _syM / (-_dyM2);
      var _tAct = Math.min(_tEdge, _tGround2);
      _groundX = _sxM + _dxM2 * _tAct;
      _groundY = Math.max(0, _syM + _dyM2 * _tAct);
      var _groundZ = _sz + (_ez - _sz) * _tAct;
      if(b.isEnemyBullet && !b.isRPG){
        var _ccM = _ballisticScene(owner);
        if(_ccM && _ccM.sm && _ccM.tracers){
          var _pWXm = (_ccM.allies && _ccM.allies[0]) ? _ccM.allies[0].worldX : 0;
          var _chfm = (typeof CHAR_HEIGHT_FACTOR === 'number') ? CHAR_HEIGHT_FACTOR : 0.58;
          var _phmm = (typeof PLAYER_HEIGHT_M === 'number') ? PLAYER_HEIGHT_M : 1.7;
          var _srcXm = (b.muzzleN && typeof b.muzzleN.x === 'number') ? b.muzzleN.x : EXPLORE_HERO_X_RATIO + ((b.startX || 0) - _pWXm) / _ccM.sm.screenRightWorld * (1 - EXPLORE_HERO_X_RATIO);
          var _srcYm = (b.muzzleN && typeof b.muzzleN.y === 'number') ? b.muzzleN.y : 0.95 - (b.startY || 1.3) * (_chfm / _phmm);
          var _tipXm = EXPLORE_HERO_X_RATIO + (_groundX - _pWXm) / _ccM.sm.screenRightWorld * (1 - EXPLORE_HERO_X_RATIO);
          var _groundPpm = (_ccM.sm && _ccM.sm.bgPixelsPerMeter) || 1;
          var _groundH = window._viewH(_ccM.playerCanvas, 500) || 500;
          var _tipYm = window.SceneModel.groundScreenY(_groundZ, .95, _groundPpm / _groundH);
          var _trM = _ccM.tracers.find(function(t){ return t._bullet === b; });
        if(_trM){ _trM.tx=_tipXm; _trM.ty=_tipYm; _trM.hit=false; _trM._target=null; _trM.depth=_groundZ; }
        else _ccM.tracers.push({ sx:_srcXm, sy:_srcYm, tx:_tipXm, ty:_tipYm, born:_simNow(), dur:200, color:(b.tracerColor || '#ffb300'), hit:false, _target:null, depth:_groundZ, _bullet:b });
        }
      }
      /* 視覺終點與射失回調共用同一個截斷後落點。 */
      if(typeof b.onMiss === 'function'){
        try { b.onMiss(_groundX, _groundY, _groundZ, b); } catch(e){ console.warn('[wpMiss]', e); }
      }
      window._hitCtx = null;
      _bullets.splice(i, 1);
    }
  }
};;

/* 清空子彈（場景切換用） */
window._clearWeaponBullets = function(owner){
  if(!_weaponBulletStore.has(owner)) return;
  _weaponBulletStore.set(owner, []);
};

/* 讀取 owner 的在途子彈（渲染用） */
window._getWeaponBullets = function(owner){
  return _wbsGet(owner);
};


/* rev-hit-visual-world: 目标的「躯干中心」世界坐标（曳光和火花统一落点）
 * 人偶在 386 高原图中，torso layer 中心相对脚底的 Y = 264.2 * 1.7 / 386 ≈ 1.163m */

window._getTargetHitVisualWorld = function(target){
  if(!target) return null;
  var _footY = (typeof target.y === 'number') ? target.y : 0;
  var _wx = (typeof target.worldX === 'number') ? target.worldX : 0;
  if(target.isBoss){
    var _c = window._hitCtx;
    var _box = (typeof window._getTargetBox === 'function') ? window._getTargetBox(target) : null;
    var _hz = (_c && typeof _c.z === 'number') ? _c.z : 0;
    var _hy = (_c && typeof _c.y === 'number') ? _c.y : (_footY + ((_box && _box.H > 0) ? _box.H * 0.5 : 1.0));
    return { wx: _wx + _hz, wy: _hy };
  }
  if(target.isVehicle){
    var _hpV = (typeof window._vehicleHitScreenPos === 'function')
      ? window._vehicleHitScreenPos(target.vehicleId, (window._hitCtx && typeof window._hitCtx.y === 'number') ? window._hitCtx.y : null)
      : null;
    if(_hpV){
      var _cV = window._combat;
      var _camV = (_cV && _cV.allies && _cV.allies[0] && typeof _cV.allies[0].worldX === 'number') ? _cV.allies[0].worldX : _wx;
      var _srV = (_cV && _cV.sm && _cV.sm.screenRightWorld) || 2;
      var _hrV = (typeof EXPLORE_HERO_X_RATIO === 'number') ? EXPLORE_HERO_X_RATIO : 0.25;
      var _chfV = (typeof CHAR_HEIGHT_FACTOR === 'number') ? CHAR_HEIGHT_FACTOR : 0.58;
      var _phmV = (typeof PLAYER_HEIGHT_M === 'number') ? PLAYER_HEIGHT_M : 1.7;
      return {
        wx: _camV + (_hpV.nx - _hrV) / Math.max(0.05, 1 - _hrV) * _srV,
        wy: _footY + (0.95 - _hpV.ny) * _phmV / _chfV
      };
    }
    var _ay = (typeof window._vehicleAimWorldY === 'function') ? window._vehicleAimWorldY() : null;
    if(_ay != null) return { wx: _wx, wy: _footY + _ay };
    var _aabb = (typeof window.getVehicleAABB === 'function') ? window.getVehicleAABB(target.vehicleId) : null;
    return { wx: _wx, wy: _footY + ((_aabb && _aabb.centerY) ? _aabb.centerY : 1.2) };
  }
  /* rev-human-center-x: 人形視覺終點 x 固定中軸 —— 包圍盒含武器輪廓與透明邊，
     不全是人體，但中軸線一定在身體上。y 用實際命中高度，不再固定軀幹中心。 */
  var _hcH = window._hitCtx;
  var _hyH = (_hcH && typeof _hcH.y === 'number') ? _hcH.y : (_footY + 1.163);
  return { wx: _wx, wy: _hyH };
};;
;

/* ============================================================
   rev-box3d: 統一爆炸覆蓋引擎（手雷 / 載具 HE / RPG 濺射 / 未來載具受濺射）
   每個暴露面獨立算：可達 u/v 範圍用 maxR 球裁剪 → 張角占比 fu / fv
   帶分配 = fu × (該高度帶張角 / 全 v 張角)，Σ帶 = fu·fv = 覆蓋率
   falloff = 1 - (dNear/maxR)²，dNear = P 到該面矩形最近點距離（邊緣距離）
   多面總量封頂 totalDmg。n=0（正下方）時 atan2 自然退化 → 全額進最低帶
   ============================================================ */
window._applyExplosionToBox = function(tgt, P, opts){
if(!tgt || !P || !opts) return null;
var box = window._getTargetBox(tgt);
if(!box) return null;
if(window.CoverSystem && !P._coverProcessed){
  P._coverProcessed = true;
  window.CoverSystem.explosionAt(tgt._combatSession || window._combat,P,opts.chargeKg||0);
}
/* rev-frag-rays: 破片模式 —— 每片一次穿透事件（自帶完整破片穿深），
   不是「一發爆炸拆成 N 帶、每帶各拿完整穿深」。帶模式保留給未轉換的呼叫端。 */
if(opts.fragments > 0 && opts.fragEff > 0) return window._applyFragmentsToTarget(tgt, P, opts, box);
if(tgt.isBoss && typeof window._bossExplode === 'function') return window._bossExplode(tgt, P, opts, box);
var maxR = (typeof opts.maxR === 'number' && opts.maxR > 0) ? opts.maxR : 8;
var total = (typeof opts.totalDmg === 'number' && opts.totalDmg > 0) ? opts.totalDmg : 0;
if(total <= 0) return null;
if(window.CoverSystem) total *= window.CoverSystem.blastScale(tgt, P);
var twx = (typeof tgt.worldX === 'number') ? tgt.worldX : 0;
var x1 = twx - box.L / 2, x2 = twx + box.L / 2;
var v0 = box.yFoot, v1 = box.yFoot + box.H, hz = box.D / 2;
var px = (typeof P.x === 'number') ? P.x : twx;
var py = (typeof P.y === 'number') ? P.y : 0;
var pz = (typeof P.z === 'number') ? P.z : 0;
var dx = (px < x1) ? (x1 - px) : ((px > x2) ? (px - x2) : 0);
var dz = (pz < -hz) ? (-hz - pz) : ((pz > hz) ? (pz - hz) : 0);
var fx = (px > x2) ? 'x2' : 'x1';
var fz = (pz > 0) ? 'z2' : 'z1';
var faces = [];
if(dx > 1e-6) faces.push({ face:fx, n:dx, u0:-hz, u1:hz, pu:pz });
if(dz > 1e-6) faces.push({ face:fz, n:dz, u0:x1, u1:x2, pu:px });
if(!faces.length) faces.push({ face:fz, n:0, u0:x1, u1:x2, pu:px });
var raw = [], sum = 0, minNear = Infinity;
for(var fi = 0; fi < faces.length; fi++){
var F = faces[fi], n = F.n;
if(n >= maxR) continue;
var rho = Math.sqrt(Math.max(0, maxR * maxR - n * n));
var ua = Math.max(F.u0, F.pu - rho), ub = Math.min(F.u1, F.pu + rho);
var va = Math.max(v0, py - rho), vb = Math.min(v1, py + rho);
if(ub <= ua || vb <= va) continue;
var thU = Math.atan2(F.u1 - F.pu, n) - Math.atan2(F.u0 - F.pu, n);
var thV = Math.atan2(v1 - py, n) - Math.atan2(v0 - py, n);
if(!(thU > 1e-9) || !(thV > 1e-9)) continue;
var fu = (Math.atan2(ub - F.pu, n) - Math.atan2(ua - F.pu, n)) / thU;
if(!(fu > 0)) continue;
var du = Math.max(F.u0 - F.pu, 0, F.pu - F.u1);
var dv = Math.max(v0 - py, 0, py - v1);
var dNear = Math.sqrt(n * n + du * du + dv * dv);
if(dNear >= maxR) continue;
if(dNear < minNear) minNear = dNear;
var falloff = 1 - (dNear / maxR) * (dNear / maxR);
if(falloff <= 0) continue;
var bands = _bandsForTarget(tgt, box, F.face);
for(var bi = 0; bi < bands.length; bi++){
var B = bands[bi];
var ba = Math.max(va, v0 + B.lo * box.H), bb = Math.min(vb, v0 + B.hi * box.H);
if(bb <= ba) continue;
var frac = fu * (Math.atan2(bb - py, n) - Math.atan2(ba - py, n)) / thV;
if(!(frac > 0)) continue;
var amt = total * frac * falloff;
if(amt <= 0) continue;
raw.push({ part:B.part, face:F.face, frac:frac, falloff:falloff, dNear:dNear, dmg:amt, yLo:ba, yHi:bb });
sum += amt;
}
}
if(!raw.length) return { hpLost:0, armorLost:0, bands:[], dNear:minNear, coverage:0 };
var scale = (sum > total) ? (total / sum) : 1;
var out = { hpLost:0, armorLost:0, bands:[], dNear:minNear, coverage:sum / total };
for(var ri = 0; ri < raw.length; ri++){
var R = raw[ri];
var dmg = R.dmg * scale;
if(dmg < 0.5) continue;
var pen = (typeof opts.penFor === 'function') ? opts.penFor(R.part, R.dNear, R.falloff, R.face) : (opts.pen || 0);
var r = (typeof opts.applyBand === 'function') ? opts.applyBand(R.part, dmg, pen, R) : null;
var hl = (r && r.hpLost) || 0, al = (r && r.armorLost) || 0;
out.bands.push({ part:R.part, face:R.face, dmg:dmg, pen:pen, hpLost:hl, armorLost:al });
out.hpLost += hl; out.armorLost += al;
}
return out;
};


/* ===== rev-pen-chain:start ===== */
/* 統一穿透遍歷 —— 人與載具同一條式子，不按目標類型分支。
     path = min(部件弦長, R / f)
     R   -= path × f
     傷害 = eff × (path / 240mm) × 脆弱係數
   eff 是「對無甲參考軀幹完整貫穿」的傷害（呼叫端已含稀有度與暴擊）。
   穿深與毀傷脫鉤：組織 f 極小但脆弱係數高，鋼件 f 大但係數低。
   重疊部件全部遍歷（不取最前、不抽籤）；穿深耗盡即停，
   所以「勉強穿孔只傷前段」「乾淨貫穿把能量帶出體外」都自然成立。
   弦長沿實際射線方向算 → 同一顆引擎正面 1540mm、側面 1008mm。
   排序用 tEnter 而非硬編 x，正面／背面／左右／頂底同一條路徑。
   crew 盒的個人護甲是盒前一層：先吃穿深，再進組織。

   ★ 參數化契約：所有求交函式的 t ∈ [0,1] 是「射線段比例」，
     因此方向必須是「整段位移向量」= 單位方向 × segLen，不是單位向量。
     v1 傳單位向量卻把 t 夾在 [0,1]，等於把 1 米當段尾 ——
     駕駛盒 980mm 被算成 9916mm，1 米外的部件全被丟棄。 */
var _PEN_REF_CHORD = 240;
function _penSlab(px,py,pz,dx,dy,dz,x0,x1,y0,y1,z0,z1){
  var t0 = 0, t1 = 1;
  function ax(p,d,lo,hi){
    if(Math.abs(d) < 1e-12) return !(p < lo || p > hi);
    var a = (lo-p)/d, b = (hi-p)/d;
    if(a > b){ var t = a; a = b; b = t; }
    if(a > t0) t0 = a;
    if(b < t1) t1 = b;
    return t0 <= t1;
  }
  if(!ax(px,dx,x0,x1)) return null;
  if(!ax(py,dy,y0,y1)) return null;
  if(!ax(pz,dz,z0,z1)) return null;
  if(t1 <= t0 || t1 < 0 || t0 > 1) return null;
  return [t0,t1];
}
function _penCircle(px,pz,dx,dz,r){
  var a = dx*dx + dz*dz;
  if(a < 1e-12) return (px*px + pz*pz <= r*r) ? [0,1] : null;
  var b = 2*(px*dx + pz*dz), c = px*px + pz*pz - r*r;
  var disc = b*b - 4*a*c;
  if(disc < 0) return null;
  var q = Math.sqrt(disc);
  return [(-b-q)/(2*a), (-b+q)/(2*a)];
}
/* 環形彈盤：外圓區間扣掉內圓區間 → 最多兩段弧，兩段都穿。 */
function _penRing(px,py,pz,dx,dy,dz,ring,y0,y1){
  var out = [];
  var ys = _penSlab(px,py,pz,0,dy,0,-1e9,1e9,y0,y1,-1e9,1e9);
  if(!ys) return out;
  var o = _penCircle(px,pz,dx,dz,ring.ro);
  if(!o) return out;
  var inner = (ring.ri > 0) ? _penCircle(px,pz,dx,dz,ring.ri) : null;
  var segs = [];
  if(inner && inner[1] > o[0] && inner[0] < o[1]){
    if(inner[0] > o[0]) segs.push([o[0], Math.min(o[1], inner[0])]);
    if(inner[1] < o[1]) segs.push([Math.max(o[0], inner[1]), o[1]]);
  } else segs.push([o[0], o[1]]);
  for(var i=0;i<segs.length;i++){
    var a = Math.max(segs[i][0], ys[0], 0), b = Math.min(segs[i][1], ys[1], 1);
    if(b > a) out.push([a,b]);
  }
  return out;
}
/* boxes：米空間、目標局部座標。ox/oy/oz：射線起點（局部）。
   dx/dy/dz：單位方向。segLen：整段米數（t=1 對應）。R0：剩餘穿深 mm。
   occupantOf(box, hitPoint) → { alive, part, damagePart, armorMM, armorTake(usedMM, penetrationBeforeMM) }。
   hitPoint 是進入座位的實際局部座標；先判人員部位，再查該部位護甲與組織係數。
   armorTake 只負責把本次消耗的穿深交給部位耐久池；耐久損耗按原彈傷害比例計算。 */
window._penChain = function(boxes, ox,oy,oz, dx,dy,dz, segLen, R0, eff, occupantOf){
  if(!boxes || !boxes.length || !(segLen>0) || !(eff>0) || !(R0>0)) return [];
  /* 單位方向 → 整段位移，使 t 成為段比例（見上方契約） */
  var sx = dx*segLen, sy = dy*segLen, sz = dz*segLen;
  var segs = [];
  for(var i=0;i<boxes.length;i++){
    var b = boxes[i];
    if(b.ring){
      var rs = _penRing(ox,oy,oz,sx,sy,sz,b.ring,b.y0,b.y1);
      for(var j=0;j<rs.length;j++) segs.push({ b:b, t0:rs[j][0], t1:rs[j][1] });
    } else {
      var r = _penSlab(ox,oy,oz,sx,sy,sz,b.x0,b.x1,b.y0,b.y1,b.z0,b.z1);
      if(r) segs.push({ b:b, t0:r[0], t1:r[1] });
    }
  }
  if(!segs.length) return [];
  segs.sort(function(a,c){ return a.t0 - c.t0; });
  var R = R0, hits = [], crewSeen = Object.create(null);
  for(var k=0;k<segs.length;k++){
    if(R <= 1e-6) break;
    var bb = segs[k].b;
    var chord = (segs[k].t1 - segs[k].t0) * segLen * 1000;
    if(!(chord > 0)) continue;
    var armorLost = 0, oc = null, damagePart = null;
    if(bb.comp === 'crew'){
      var crewKey=bb.seat+':'+bb.seatIdx;
      if(crewSeen[crewKey])continue;
      var hitPoint={x:ox+sx*segs[k].t0,y:oy+sy*segs[k].t0,z:oz+sz*segs[k].t0,t:segs[k].t0};
      oc = (typeof occupantOf === 'function') ? occupantOf(bb,hitPoint) : null;
      if(!oc || !oc.alive) continue;
      crewSeen[crewKey]=true;
      damagePart=oc.damagePart||oc.part||'top';
      var mm = Math.max(0, oc.armorMM || 0);
      if(mm > 0){
        var penetrationBefore = R, take = Math.min(mm, R);
        R -= take; armorLost = take;
        if(typeof oc.armorTake === 'function') oc.armorTake(take, penetrationBefore);
        if(R <= 1e-6){
          hits.push({ comp:'crew', internal:'crew', seat:bb.seat, seatIdx:bb.seatIdx, part:oc.part||null, damagePart:damagePart, armorPart:oc.armorPart||null,
            weaponId:null, dmg:0, path:0, chord:Math.round(chord), armorLost:armorLost });
          break;
        }
      }
    }
    var path, used, vulnerability=bb.v;
    if(bb.comp === 'crew'){
      vulnerability*=((typeof BODY_VULN!=='undefined'&&BODY_VULN[damagePart])||1);
    }
    if(bb.eqFix > 0){
      used = Math.min(R, bb.eqFix);
      path = (bb.pathFix || chord) * (used / bb.eqFix);
    } else {
      var f = (bb.f > 0) ? bb.f : 0.1;
      var chordLimit=(bb.comp==='crew'&&typeof BODY_CHORD_MM!=='undefined')?(BODY_CHORD_MM[damagePart]||_PEN_REF_CHORD):chord;
      path = Math.min(chordLimit, R / f);
      used = path * f;
    }
    R -= used;
    var dmg = (bb.comp === 'obstacle') ? 0 : Math.round(eff * (path / _PEN_REF_CHORD) * vulnerability);
    hits.push({ comp:bb.comp, internal:bb.internal, seat:bb.seat, seatIdx:bb.seatIdx, part:(oc&&oc.part)||null, damagePart:damagePart, armorPart:(oc&&oc.armorPart)||null,
      weaponId:bb.weaponId, dmg:dmg, path:Math.round(path), chord:Math.round(chord), armorLost:armorLost });
  }
  return hits;
};
/* ===== rev-pen-chain:end ===== */

/* ===== rev-frag-rays:start ===== */
/* 破片 = 一組徑向射線，不是一份預算。
   期望命中數 E = N × Ω/4π，Ω 是目標輪廓對爆心張開的立體角。
   1/d² 由 Ω 自然給出 —— 不需要 falloff 曲線，也不需要 splashRatio。
   命中數泊松抽樣（破片獨立、稀疏），每片一條射線走既有穿透鏈。

   矩形立體角用精確式，不用兩角寬相乘（後者只在小角度成立，
   2m 處高估 8.6%、10m 處低估 12%）：
     F(u,v) = atan( u·v / (d·√(d²+u²+v²)) )
     Ω = F(u1,v1) − F(u0,v1) − F(u1,v0) + F(u0,v0)
   從外部一點可見 1~3 個面，各面 Ω 相加即總張角（投影不重疊）。
   爆心在盒內 → Ω=4π（接觸引爆，全部破片命中）。
   d 下限 0.05m 只是公式在 d→0 的數值守衛；真正的 d=0 走 inside 分支。

   採樣預算：命中數超過 _FRAG_MAX_RAYS 時改用重要性採樣 ——
   取 _FRAG_MAX_RAYS 條射線，每條代表 n/_FRAG_MAX_RAYS 片，eff 同倍放大。
   期望值完全相同、變異更小，是數值取樣預算不是物理近似。 */
var _FRAG_MAX_RAYS = 48;
var _FRAG_4PI = 4*Math.PI;
function _fragRectOmega(d, u0,u1, v0,v1){
  function F(u,v){ return Math.atan(u*v/(d*Math.sqrt(d*d+u*u+v*v))); }
  return F(u1,v1) - F(u0,v1) - F(u1,v0) + F(u0,v0);
}
function _fragPoisson(E){
  if(!(E>0)) return 0;
  if(E > 30){
    var g = (typeof _gaussRand === 'function') ? _gaussRand() : 0;
    return Math.max(0, Math.round(E + Math.sqrt(E)*g));
  }
  var L = Math.exp(-E), k = 0, p = 1;
  do { k++; p *= Math.random(); } while(p > L && k < 200);
  return k-1;
}
/* 幾何：回傳各可見面的帶（含 Ω）與最近距離。
   人形使用當下繪製部件的外接面取樣，實際入射仍由有向盒決定；
   載具／Boss／建築維持原包圍盒。 */
window._fragGeometry = function(tgt, box, P){
  var twx=(typeof tgt.worldX==='number')?tgt.worldX:0,foot=(typeof box.yFoot==='number')?box.yFoot:0;
  var px=(typeof P.x==='number')?P.x:twx,py=(typeof P.y==='number')?P.y:0,pz=(typeof P.z==='number')?P.z:0;
  var isHuman=tgt&&!tgt.isVehicle&&!tgt.isBoss&&!tgt.isStructure;
  var parts=isHuman&&((typeof window._humanRigParts==='function')?window._humanRigParts(tgt,box):null);
  var bands=[],omega=0,dNear=Infinity,inside=false;
  function push(d,u0,u1,v0,v1,part,face,ax,bounds){
    if(!(d>0))return;
    var w=Math.max(0,_fragRectOmega(Math.max(0.05,d),u0,u1,v0,v1));if(!(w>0))return;
    bands.push({d:d,u0:u0,u1:u1,v0:v0,v1:v1,part:part,face:face,axis:ax,omega:w,bounds:bounds||null});omega+=w;
  }
  function addBox(b,part){
    var dx=(px<b.x0)?(b.x0-px):((px>b.x1)?(px-b.x1):0);
    var dy=(py<b.y0)?(b.y0-py):((py>b.y1)?(py-b.y1):0);
    var dz=(pz<b.z0)?(b.z0-pz):((pz>b.z1)?(pz-b.z1):0);
    dNear=Math.min(dNear,Math.sqrt(dx*dx+dy*dy+dz*dz));
    if(dx<=0&&dy<=0&&dz<=0){inside=true;return;}
    if(dx>0)push(dx,b.z0,b.z1,b.y0-py,b.y1-py,part,(px<b.x0)?'x1':'x2','x',b);
    if(dz>0)push(dz,b.x0,b.x1,b.y0-py,b.y1-py,part,(pz<b.z0)?'z1':'z2','z',b);
    if(dy>0)push(dy,b.x0,b.x1,b.z0,b.z1,part,(py<b.y1)?'y2':'y1','y',b);
  }
  if(parts&&parts.length){for(var i=0;i<parts.length;i++)addBox(parts[i].bounds,parts[i].part);}
  else addBox({x0:twx-box.L/2,x1:twx+box.L/2,y0:foot,y1:foot+box.H,z0:-box.D/2,z1:box.D/2},null);
  if(inside)return{bands:[],omega:_FRAG_4PI,dNear:0,twx:twx,inside:true,parts:parts};
  return{bands:bands,omega:Math.min(_FRAG_4PI,omega),dNear:dNear,twx:twx,inside:false,parts:parts};
};
/* 採樣射線：先按 Ω 選帶，再於帶內均勻取 (u,v)。
   ★ 部位歸屬由實際 hit 點決定，不是取樣帶 —— 地面爆心射向頭部的射線
     會先穿過腿／軀幹，slab 回傳的 hit.y 才是真實入射高度。
     取樣帶只用來分配「射往哪個方向」的權重。 */
window._fragRays = function(tgt, P, N, maxR){
  var box = (typeof window._getTargetBox === 'function') ? window._getTargetBox(tgt) : null;
  if(!box || !(N>0)) return [];
  var g = window._fragGeometry(tgt, box, P);
  if(!(g.omega>0)) return [];
  if(typeof maxR === 'number' && maxR > 0 && g.dNear >= maxR) return [];
  var E = N * g.omega / _FRAG_4PI;
  var n = _fragPoisson(E);
  if(n <= 0) return [];
  var weight = 1;
  if(n > _FRAG_MAX_RAYS){ weight = n/_FRAG_MAX_RAYS; n = _FRAG_MAX_RAYS; }
  var twx = g.twx, foot = (typeof box.yFoot==='number')?box.yFoot:0;
  var px = P.x, py = (typeof P.y==='number')?P.y:0, pz = (typeof P.z==='number')?P.z:0;
  var out = [], i;
  var isBoss = !!tgt.isBoss;
  function partAtHit(hit){
    if(hit&&hit.part) return hit.part;
    if(isBoss && typeof window._bossPartFromUV === 'function'){
      var u = (hit.z + box.D/2) / box.D;
      var v = (hit.y - foot) / box.H;
      if(u >= 0 && u <= 1 && v >= 0 && v <= 1) return window._bossPartFromUV(tgt, u, v);
      return 'body';
    }
    return null;
  }
  if(g.inside){
    for(var q=0;q<n;q++){
      if(g.parts&&g.parts.length){
        var az=Math.random()*2*Math.PI,cy=Math.random()*2-1,sr=Math.sqrt(Math.max(0,1-cy*cy));
        var hitIn=_raySegFrontFace(px,py,pz,px+sr*Math.cos(az),py+cy,pz+sr*Math.sin(az),twx,box,tgt,g.parts);
        if(hitIn)out.push({part:partAtHit(hitIn),armorPart:hitIn.armorPart||null,face:hitIn.face,x:hitIn.x,y:hitIn.y,z:hitIn.z,weight:weight,dNear:0});
      }else{
        var yy = foot + box.H*(0.25+0.5*Math.random());
        var zz = box.D*(Math.random()-0.5)*0.8;
        out.push({ part:partAtHit({y:yy,z:zz}), face:(px>=twx?'x2':'x1'), x:px, y:yy, z:zz, weight:weight, dNear:0 });
      }
    }
    return out;
  }
  var tot = 0;
  for(i=0;i<g.bands.length;i++) tot += g.bands[i].omega;
  if(!(tot>0)) return [];
  for(var k=0;k<n;k++){
    var r = Math.random()*tot, b = g.bands[0];
    for(i=0;i<g.bands.length;i++){ r -= g.bands[i].omega; b = g.bands[i]; if(r<=0) break; }
    var u = b.u0 + (b.u1-b.u0)*Math.random();
    var v = b.v0 + (b.v1-b.v0)*Math.random();
    var ex, ey, ez, bb=b.bounds;
    if(b.axis === 'x'){ ex = bb ? (b.face==='x1'?bb.x0:bb.x1) : ((b.face==='x1') ? twx-box.L/2 : twx+box.L/2); ey = py+v; ez = u; }
    else if(b.axis === 'z'){ ex = bb ? u : twx+u; ey = py+v; ez = bb ? (b.face==='z1'?bb.z0:bb.z1) : ((b.face==='z1') ? -box.D/2 : box.D/2); }
    else { ex = bb ? u : twx+u; ey = bb ? (b.face==='y1'?bb.y0:bb.y1) : ((b.face==='y1') ? foot : foot+box.H); ez = v; }
    /* 由爆心經採樣點延伸，交給既有 slab 判真實入射（輪廓縫隙自然 miss） */
    var hit = (typeof window._raySegFrontFace === 'function')
      ? window._raySegFrontFace(px,py,pz, px+(ex-px)*3, py+(ey-py)*3, pz+(ez-pz)*3, twx, box, tgt, g.parts)
      : null;
    if(!hit) continue;
    out.push({ part:partAtHit(hit), armorPart:hit.armorPart||null, face:hit.face,
      x:hit.x, y:hit.y, z:hit.z, weight:weight, dNear:g.dNear });
  }
  return out;
};
/* 破片結算：每片一次穿透事件（自帶完整破片穿深），依部位聚合回報。
   applyBand(part, eff, pen, ctx) 沿用既有回呼契約。 */
window._applyFragmentsToTarget = function(tgt, P, opts, box){
  var out = { hpLost:0, armorLost:0, bands:[], dNear:Infinity, coverage:0, fragments:0, blastHp:0 };
  var N = opts.fragments, eff0 = opts.fragEff;
  /* 先取幾何：破片數可能抽到 0，但超壓仍要結算，不能因無射線提早返回。 */
  var geo = window._fragGeometry(tgt, box, P);
  out.dNear = geo.dNear;
  var inRange = !(typeof opts.maxR === 'number' && opts.maxR > 0 && geo.dNear >= opts.maxR);
  var rays = inRange ? window._fragRays(tgt, P, N, opts.maxR) : [];
  var agg = {}, order = [];
  var cr = (opts.crit && typeof opts.crit.rate === 'number') ? opts.crit.rate : 0;
  var cm = (opts.crit && typeof opts.crit.mult === 'number') ? opts.crit.mult : 1;
  for(var i=0;i<rays.length;i++){
    var R = rays[i];
    var eff = eff0 * R.weight;
    if(cr > 0 && Math.random() < cr) eff *= cm;
    var pen = (typeof opts.penFor === 'function') ? opts.penFor(R.part, R.dNear, 1, R.face) : (opts.pen || 0);
    /* rev-frag-ctx-owner: ctx 由引擎擁有。呼叫端若已為同一目標建立 ctx
       （載具濺射帶 _batch / _noArena），保留；否則以本片實際入射幾何建立。
       舊版不建立 → applyDamage 讀到上一個直擊目標的 stale ctx，
       心肺子區用錯高度；而 _bodyPartKey 的身分守衛正是在補償這件事。 */
    var ctx = { target:tgt, part:R.part, armorPart:R.armorPart||R.part, face:R.face, x:R.x, y:R.y, z:R.z,
      isDirect:false, frag:true, weight:R.weight, dNear:R.dNear };
    var _prevCtx = window._hitCtx;
    if(!_prevCtx || _prevCtx.target !== tgt) window._hitCtx = ctx;
    var r;
    try { r = (typeof opts.applyBand === 'function') ? opts.applyBand(R.part, eff, pen, ctx) : null; }
    finally { window._hitCtx = _prevCtx; }
    var hl = (r && r.hpLost) || 0, al = (r && r.armorLost) || 0;
    out.hpLost += hl; out.armorLost += al;
    out.fragments += R.weight;
    var key = R.part || R.face;
    if(!agg[key]){ agg[key] = { part:R.part, face:R.face, dmg:0, hpLost:0, armorLost:0, n:0 }; order.push(key); }
    agg[key].dmg += eff; agg[key].hpLost += hl; agg[key].armorLost += al; agg[key].n += R.weight;
  }
  for(var k=0;k<order.length;k++){
    var a = agg[order[k]];
    out.bands.push({ part:a.part, face:a.face, dmg:a.dmg, hpLost:a.hpLost, armorLost:a.armorLost, frags:a.n });
  }
  out.coverage = out.fragments / Math.max(1, N);
  /* 超壓通道：封閉殼（載具）免疫；其餘全額，不經護甲、不擲暴擊。 */
  if(inRange && opts.chargeKg > 0 && !tgt.isVehicle && typeof opts.applyBlast === 'function'){
    var bd = window._blastDamage(opts.chargeKg, geo.dNear, (P.y || 0) <= 0.2, opts.blastMult);
    if(bd > 0){ opts.applyBlast(bd); out.hpLost += bd; out.blastHp = bd; }
  }
  return out;
};/* ===== rev-frag-rays:end ===== */

/* ===== rev-ammo-frag:start ===== */
/* 爆炸彈頭的破片物理 —— 與手雷同一條結算路徑（09 _applyFragmentsToTarget）。
   frags：破片數；eff：單片對無甲參考軀幹完整貫穿的傷害（與 AMMO.dmg 同語義）；
   pen：單片穿深（定值，不隨距離衰減 —— 距離衰減由命中片數變少表達）。

   舊制三處各自掛著沒有物理依據的旋鈕：
     載具濺射 baseDmg × splashRatio(0.35~0.5) × ratioMult，射失再 × 0.6
     RPG 落地 baseDmg × 0.35 × 0.6
     通用濺射 baseDmg × splashRatio(0.35)
   全部廢除。破片數與單片傷害是彈頭屬性，命中率由目標對爆心張開的立體角給出。

   數值來源（統一式，全部由彈體鋼重與破片初速算得，與主彈藥同一條動能換算）：
     單片質量＝彈體鋼重 ÷ 破片數；單片動能 E＝½mv²（v＝700 m/s）；
     單片傷害 eff ＝ K·√E（K＝1394，E 以 MJ 計）—— 破片就是小口徑動能彈；
     單片穿深 pen ＝ clamp(round(1.6·√E[kJ]), 1, 8)：破片是不規則鋼片、沒有硬芯，
       穿透能力遠低於同口徑步槍彈（舊值 8~15mm 是拍的，會讓破片比步槍彈還能穿甲）。
     能量預算校核：Σ 單片動能 ≤ 裝藥能量 × 0.30（破片只帶走三成，剩下的走衝擊波與熱）。
   破片數沿用既有設定（遊戲內數量）。
     單片傷害 eff 改用「漿射補償」標定：eff ＝ 該彈總毀傷值 × 0.65 ÷ (0.0676 × 破片數)
     —— 0.0676 是 1 m 處一個 0.5×1.7 m 人體擋住的立體角比例（ω/4π ≈ 6.8%），
     因此 1 m 處破片投送 ≈ 0.65 × 總毀傷值，剩下的 0.35 由超壓（衝擊波）通道負責，
     兩條通道合計 ≈ 該彈的總毀傷值（漿射與肉傷同構的補償機制）。
     單片穿深 pen ＝ 高爆 4mm／聚能 3mm：破片是不規則鋼片、無硬芯，穿透遠低於步槍彈。 */
const AMMO_FRAG = {
  '3of26':    { frags:1000,  eff:23, pen:4 },
  '3uof17':   { frags:600,  eff:23, pen:4 },
  'og15v':    { frags:250,  eff:44, pen:4 },
  '30mm_hef': { frags:40,  eff:59, pen:4 },
  'pg15v':    { frags:120,  eff:69, pen:3 },
  '3bk29':    { frags:150,  eff:82, pen:3 },
  '9m14':     { frags:200,  eff:65, pen:3 },
  '9m113':    { frags:200,  eff:75, pen:3 },
  '9m112':    { frags:180,  eff:108, pen:3 },
  '9m119m':   { frags:200,  eff:76, pen:3 },
  '9m117m1':  { frags:200,  eff:118, pen:3 },
  'pg18':     { frags:100,  eff:83, pen:3 },
  'pg22':     { frags:120,  eff:93, pen:3 },
  'pg26':     { frags:120,  eff:105, pen:3 },
  'pg7v1':    { frags:150,  eff:104, pen:3 },
  'pg27':     { frags:200,  eff:92, pen:3 },
};
window.AMMO_FRAG = AMMO_FRAG;
window._ammoFrag = function(id){ return (id && AMMO_FRAG[id]) ? AMMO_FRAG[id] : null; };
/* ===== rev-ammo-frag:end ===== */

/* ===== rev-blast-op:start ===== */
/* HE 超壓 —— 與破片同一爆心、同一裝藥，但是獨立通道：
   破片是「穿孔」，受護甲阻擋、由立體角決定命中數；
   超壓是「體積」，不消耗穿深、不經護甲，由峰值壓力決定損傷。

   Brode 自由空氣峰值超壓（公開經驗式，Z 單位 m/kg^⅓，Ps 單位 bar）：
     Z  = R / W^(1/3)
     Ps = 0.975/Z + 1.455/Z² + 5.85/Z³ − 0.019
   地面爆為半球反射，有效當量 ×1.8（surface）。

   損傷映射（工程預設）：(Ps_kPa − 35) / 2。
   35 kPa 是耳膜閾值，100 kPa 起肺損傷 —— 手雷超壓不致死，破片才是殺傷源；
   大口徑 HE 在 2~3m 內超壓致死，更遠由破片主導。兩者相加，不重複計帳。

   封閉殼係數：載具有裝甲殼 → 內部乘員不受外部超壓（艙內引爆另計）。
   人形無封閉殼 → 全額；護甲擋破片不擋超壓，這是物理事實。

   接觸爆距下限 0.5m：裝藥貼在外表面時，軀體有效中心仍在半米外。
   沒有下限會讓 dNear=0（爆心落在包圍盒內）算出無限大壓力。

   裝藥質量為公開值；TNT 當量 A-IX-1 取 1.20、A-IX-2 取 1.30（工程估值）。
   聚能裝藥（HEAT／ATGM）不列 —— 能量歸射流，爆壓份額另論。 */
const BLAST_CHARGE = {
  'f1':       { kgTNT:0.06, dmg:271 },
  'rgd5':     { kgTNT:0.11, dmg:366 },
  'rgo':      { kgTNT:0.108, dmg:363 },
  'rgn':      { kgTNT:0.1164, dmg:377 },
  'vog17':    { kgTNT:0.0828, dmg:318 },
  'vog25':    { kgTNT:0.0576, dmg:265 },
  '3of26':    { kgTNT:4.42, dmg:2432, leg:1 },
  '3uof17':   { kgTNT:1.885, dmg:1436, leg:1 },
  'og15v':    { kgTNT:1.17, dmg:1132, leg:1 },
  '30mm_hef': { kgTNT:0.039, dmg:244, leg:1 },
  'pg15v':    { kgTNT:0.9, dmg:716, leg:1 },
  '3bk29':    { kgTNT:2.0, dmg:1067, leg:1 },
  '9m14':     { kgTNT:2.2, dmg:1119, leg:1 },
  '9m113':    { kgTNT:3.0, dmg:1307, leg:1 },
  '9m112':    { kgTNT:5.0, dmg:1687, leg:1 },
  '9m119m':   { kgTNT:3.05, dmg:1318, leg:1 },
  '9m117m1':  { kgTNT:7.4, dmg:2052, leg:1 },
  'pg18':     { kgTNT:0.9, dmg:716 },
  'pg22':     { kgTNT:1.65, dmg:969 },
  'pg26':     { kgTNT:2.1, dmg:1093 },
  'pg7v1':    { kgTNT:3.2, dmg:1350 },
  'pg27':     { kgTNT:4.5, dmg:1600 },
};
/* kgTNT ＝ TNT 當量千克（物理裝藥 × 當量係數）：超壓 kPa 計算直接用它，
   舊版用物理裝藥 kg、把 tnt 當量漏在表裡，超壓被系統性低估。
   dmg ＝ 該彈的裝藥族總毀傷值（與彈藥表同一條換算）：漿射補償的基準。 */
const BLAST_KG_TO_DMG = {};
for(var _bk in BLAST_CHARGE){ BLAST_KG_TO_DMG[BLAST_CHARGE[_bk].kgTNT] = BLAST_CHARGE[_bk].dmg; }
var _BLAST_MIN_R = 0.5;
/* 漿射補償用的裝藥族總毀傷值（找不到對應裝藥時的兜底：η=0.15 的裝藥族） */
const K_FALLBACK_TOTAL = 1394 * Math.sqrt(4.184 * 0.15);
function _blastKPa(chargeKg, distM, surface){
  if(!(chargeKg > 0)) return 0;
  var W = chargeKg * (surface ? 1.8 : 1.0);
  var R = Math.max(_BLAST_MIN_R, (typeof distM === 'number' && isFinite(distM)) ? distM : 0);
  var Z = R / Math.pow(W, 1/3);
  if(!(Z > 0)) return 0;
  var bar = 0.975/Z + 1.455/(Z*Z) + 5.85/(Z*Z*Z) - 0.019;
  return Math.max(0, bar * 100);
}
window._blastKPa = _blastKPa;
/* 超壓衰減：與裝甲厚度綁定（載具與人員共用同一條）
     衰減 = 基礎衰減(完整裝甲厚度) + (1 − 基礎衰減) × min(1, 直擊穿深 ÷ 裝甲厚度)
   · 直擊且穿深 ≥ 裝甲厚度 → 剩餘厚度 0 → 衰減 = 1（不衰減）
   · 近失彈（只有濺射，直擊穿深視為 0）→ 衰減 = 基礎衰減(完整裝甲厚度)
   · 部分穿透 → 線性插值
   基礎衰減(厚度) = 1 ÷ (1 + 厚度 ÷ 10)：厚裝甲削弱更多。
   裝甲厚度為 0（無甲目標）→ 不衰減。 */
window._blastAttenuation = function(armorMM, directPenMM){
  var mm = Math.max(0, armorMM || 0);
  var base = (mm > 0) ? 1 / (1 + mm / 10) : 1;
  var pen = Math.max(0, directPenMM || 0);
  var ratio = (mm > 0) ? Math.min(1, pen / mm) : (pen > 0 ? 1 : 0);
  return base + (1 - base) * ratio;
};
/* 載具用彈（炮彈／ATGM）在戰鬥層統一視為傳奇檔 → 整條濺射鏈（破片、超壓、車內結算）
   都乘同一個 ×5；手雷與敵方 RPG 走各自的稀有度乘子，不在此表。 */
window._blastMult = function(ammoId){
  if(ammoId && typeof BLAST_CHARGE !== 'undefined' && BLAST_CHARGE[ammoId] && BLAST_CHARGE[ammoId].leg){
    return (typeof RARITY_MULT !== 'undefined' && RARITY_MULT['傳奇']) ? RARITY_MULT['傳奇'] : 5;
  }
  return 1;
};
window._blastDamage = function(chargeKg, distM, surface, mult){
  /* 漿射補償：超壓＝該彈總毀傷值 × 0.35 × 距離衰減（以 1 m 的 kPa 為 1，35 kPa 以下無傷）。
     舊版 (kPa−35)/2 是與彈藥傷害體系脫節的獨立刻度，也沒有上限。 */
  var kpa = _blastKPa(chargeKg, distM, surface);
  if(!(kpa > 35)) return 0;
  var total = (typeof BLAST_KG_TO_DMG !== 'undefined' && BLAST_KG_TO_DMG[chargeKg] != null)
    ? BLAST_KG_TO_DMG[chargeKg] : Math.round(K_FALLBACK_TOTAL * Math.sqrt(chargeKg));
  var kpa1 = _blastKPa(chargeKg, 1, surface);
  var decay = (kpa1 > 35) ? Math.min(1, (kpa - 35) / (kpa1 - 35)) : 1;
  var m = (typeof mult === 'number' && isFinite(mult) && mult > 0) ? mult : 1;
  return Math.max(0, Math.round(total * 0.35 * decay * m));
};
/* id 字串或武器定義物件皆可 —— 定義物件可能沒有 id（itemDef 回傳副本），
   退回 WEAPONS 身分比對，再退回名稱比對（手雷名稱唯一）。 */
window._blastChargeKg = function(idOrDef){
  var id = null;
  if(typeof idOrDef === 'string') id = idOrDef;
  else if(idOrDef && typeof idOrDef === 'object'){
    if(idOrDef.id && BLAST_CHARGE[idOrDef.id]) id = idOrDef.id;
    else if(typeof WEAPONS !== 'undefined'){
      for(var k in WEAPONS){
        if(WEAPONS[k] === idOrDef){ id = k; break; }
        if(WEAPONS[k] && idOrDef.name && WEAPONS[k].name === idOrDef.name){ id = k; break; }
      }
    }
  }
  var e = id ? BLAST_CHARGE[id] : null;
  return e ? e.kgTNT : 0;   /* kgTNT 已是 TNT 當量千克（含當量係數） */
};
window.BLAST_CHARGE = BLAST_CHARGE;
/* ===== rev-blast-op:end ===== */
/* ===== rev-melee-geometry:start ===== */
/* 近戰 = 接觸幀的一條短射線，與射擊同一條幾何模型。
   舊制兩套尺度並存：玩家擲 random*100 < hr（hr 是熟練指數），
   敵人擲 random < 0.55×MODE_ACCURACY（flat 機率）—— 同一動作兩種語義。
   此處統一：瞄準點 + 散佈 → slab 求交，揮空（未相交）就是 miss。
   部位由實際入射部件決定：人形讀相交的繪製部件、Boss 按 billboard (u,v)、
   載具 null（交由部件盒鏈解析），與破片／射擊完全一致。

   fromWX：攻擊者世界 x。to：目標物件（_getTargetBox 可解析）。
   opts：{ weaponId, weaponType, hr, range, aimY, aimZ, dist, strikeY }
     dist 可覆寫 —— 離線模擬無 worldX，以交戰距離直接給定。
     aimY/aimZ 可覆寫 —— Boss 戰用玩家選定瞄準點（_bossAimMeters）。

   ★ 已知代價：近距 R·σ_θ 極小（0.75m × 3.7mrad ≈ 3mm），σ_aim=0.15m 主導
     → 命中率約 79% 且幾乎不隨 hr 變化。近戰技能無鑑別度是幾何化的必然結果。 */
var _MELEE_STRIKE_Y = 1.2;
window._meleeStrike = function(fromWX, to, opts){
  if(!to) return null;
  opts = opts || {};
  var box = (typeof window._getTargetBox === 'function') ? window._getTargetBox(to) : null;
  if(!box) return null;
  var tx = (typeof to.worldX === 'number') ? to.worldX : 0;
  var fx = (typeof fromWX === 'number') ? fromWX : 0;
  var dist = (typeof opts.dist === 'number' && opts.dist > 0) ? opts.dist : Math.abs(tx - fx);
  if(!(dist > 0)) dist = 0.3;
  var sgn = (tx >= fx) ? 1 : -1;
  var sx = tx - sgn*dist;
  var foot = (typeof box.yFoot === 'number') ? box.yFoot : 0;
  var aimY = (typeof opts.aimY === 'number') ? opts.aimY
    : ((typeof window._getWeaponAimY === 'function') ? window._getWeaponAimY(opts.weaponId, null, null, to) : 0.85);
  var aimZ = (typeof opts.aimZ === 'number') ? opts.aimZ : 0;
  var rng = (typeof opts.range === 'number' && opts.range > 0) ? opts.range : Math.max(0.75, dist);
  var hr = (typeof opts.hr === 'number') ? opts.hr : 50;
  var tf = Math.max(0.05, (dist - box.L/2)/dist);
  var sc = window._calcWeaponScatter3D(rng, hr, 1, 0, box, tf,
    { weaponId:opts.weaponId, weaponType:(opts.weaponType || '近戰'), platform:'handheld', dist:dist });
  var iy = foot + aimY + (sc.sy || 0);
  var iz = aimZ + (sc.sz || 0);
  var sy = (typeof opts.strikeY === 'number') ? opts.strikeY : _MELEE_STRIKE_Y;
  var h = (typeof window._raySegFrontFace === 'function')
    ? window._raySegFrontFace(sx, sy, 0, tx, iy, iz, tx, box, to) : null;
  if(!h) return null;
  var part = null;
  if(!to.isVehicle && !to.isBoss){
    part = h.part || 'top';
  } else if(to.isBoss && typeof window._bossPartFromUV === 'function'){
    var u = (h.z + box.D/2)/box.D, v = (h.y - foot)/box.H;
    part = (u>=0 && u<=1 && v>=0 && v<=1) ? window._bossPartFromUV(to, u, v) : 'body';
  }
  return { x:h.x, y:h.y, z:h.z, face:h.face, part:part, armorPart:h.armorPart||part, dist:dist };
};
/* ===== rev-melee-geometry:end ===== */