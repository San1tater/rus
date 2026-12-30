
'use strict';

window.BUILDINGS = {
  workbench:{name:'工作台',desc:'改造傳奇武器',cost:{wood:20,metal:10,screws:5},maxLv:50},
  toilet:{name:'厠所',desc:'熟練度加成',cost:{wood:10,cloth:5},maxLv:50},
  rest:{name:'休息室',desc:'生命值成長加成',cost:{wood:20,cloth:10},maxLv:50},
  generator:{name:'發電機',desc:'加速製造與冷卻',cost:{metal:20,gears:5,electronics:3},maxLv:50},
  medbay:{name:'醫療站',desc:'加強消耗品恢復',cost:{wood:15,cloth:10,metal:5},maxLv:50},
  radio:{name:'無線電',desc:'定期資源補給',cost:{electronics:5,metal:10,gears:3},maxLv:50},
  armory:{name:'軍械庫',desc:'產出主副彈藥',cost:{metal:25,gears:8,screws:10},maxLv:50},
  station:{name:'車站',desc:'車組 / 載員 / 彈鏈',cost:{wood:100,metal:200,screws:50,gears:20},maxLv:1},
  forge:{name:'護甲車間',desc:'護甲值加成',cost:{metal:250,gears:80,screws:100},maxLv:50},
  garage:{name:'車場',desc:'載具支援 / 載具研發',cost:{metal:500,gears:100,screws:200},maxLv:50},
  /* 商人：預設提供、不可拆除（slot 1 固定），等級＝好感度，每 10 級解一檔稀有度 */
  merchant:{name:'商人',desc:'好感等級解鎖稀有物資；每 10 級一檔稀有度',cost:{wood:60,metal:60,cloth:20},maxLv:50,preset:true}
};

const SAVE_KEY = 'wasteland_save_v17_5';

/* 技能只保存解鎖 ID；點數由人物等級與已消耗點數衍生，避免雙份狀態。 */
const SKILL_GROUPS = { shooting:'射擊', aiming:'瞄準', logistics:'後勤', vehicle:'載具', passenger:'載員' };
const SKILL_DEFS = {
  vehicleShortStopFire:{
    name:'短停射擊', icon:'short-stop-fire.png', requires:[], excludes:[], group:'vehicle', choice:'vehicleFire', default:true,
    detail:'車輛接敵後先停穩，再使用車載武器射擊。'
  },
  vehicleSpallLiner:{
    name:'防崩落內襯', icon:'spall-liner.png', requires:['vehicleShortStopFire'], excludes:[], group:'vehicle',
    detail:'車輛被擊穿後，乘員與內部部件受到的傷害降低 25%。'
  },
  vehicleLowSpeedFire:{
    name:'低速移動射擊', icon:'low-speed-fire.png', requires:['vehicleShortStopFire'], overrides:['vehicleShortStopFire'], excludes:[], group:'vehicle', choice:'vehicleFire',
    detail:'接敵時以本車道路最高速的四分之一前進並開火；沒有穩定器的車輛更容易受行進影響。'
  },
  vehicleSManeuver:{
    name:'S形機動', icon:'s-maneuver.png', requires:[], requiresAny:['vehicleShortStopFire','vehicleLowSpeedFire'], excludes:[], group:'vehicle',
    detail:'支援時沿 S 形路線改變前後位置，干擾敵人持續瞄準。'
  },
  vehicleAmmoRackService:{
    name:'彈藥架整備', icon:'ammo-rack-service.png', requires:['vehicleSpallLiner'], excludes:[], group:'vehicle',
    detail:'所有車輛的彈藥架耐久提高 25%。'
  },
  passengerFollow:{
    name:'隨行作戰', icon:'passenger-follow.png', requires:[], excludes:['passengerAutonomous'], group:'passenger', choice:'passengerDoctrine', default:true,
    detail:'載員跟隨玩家行動，不獨自離開隊形向前推進。'
  },
  passengerAutonomous:{
    name:'自主清掃', icon:'passenger-autonomous.png', requires:['passengerFollow'], excludes:['passengerFollow'], group:'passenger', choice:'passengerDoctrine',
    detail:'載員下車後主動向前搜索並攻擊敵人。'
  },
  passengerShootBasic:{
    name:'基礎訓練', icon:'basic-training.png', requires:[], excludes:[], group:'passenger', choice:'passengerShooting', default:true,
    detail:'連續射擊會依次進入點射、短點射、長點射與掃射；停火約 0.6 s後重新從點射開始。'
  },
  passengerShootBurst:{
    name:'連發精通', icon:'burst-mastery.png', requires:['passengerShootBasic'], overrides:['passengerShootBasic'], excludes:[], group:'passenger', choice:'passengerShooting',
    detail:'載員與守衛連續射擊時，後座影響降低 25%。'
  },
  passengerShootControlled:{
    name:'點射精通', icon:'controlled-burst.png', tier:3, requires:['passengerShootBurst'], overrides:['passengerShootBurst'], excludes:[], group:'passenger', choice:'passengerShooting',
    detail:'載員與守衛依武器能力使用短點射或長點射，每組射擊後等待準星回正。'
  },
  passengerAimBody:{
    name:'身體中心', icon:'aim-body.png', requires:[], excludes:[], group:'passenger', choice:'passengerAiming', default:true,
    detail:'載員與守衛優先瞄準目標的身體中心。'
  },
  passengerAimHead:{
    name:'頭部中心', icon:'aim-head.png', requires:['passengerAimBody'], overrides:['passengerAimBody'], excludes:[], group:'passenger', choice:'passengerAiming',
    detail:'載員與守衛優先瞄準面部，目標區域更小。'
  },
  passengerAimLeg:{
    name:'腿部中心', icon:'aim-leg.png', tier:3, requires:['passengerAimHead'], overrides:['passengerAimHead'], excludes:[], group:'passenger', choice:'passengerAiming',
    detail:'載員與守衛優先瞄準腿部，用於限制行動或避開軀幹防護。'
  },
  shootBasicTraining:{
    name:'基礎訓練', icon:'basic-training.png', requires:[], excludes:['shootBurstMastery','shootControlledBurst'], group:'shooting', choice:'shootingDoctrine', default:true,
    detail:'連續射擊會依次進入點射、短點射、長點射與掃射；停火約 0.6 s後重新從點射開始。'
  },
  shootBurstMastery:{
    name:'連發精通', icon:'burst-mastery.png', requires:['shootBasicTraining'], excludes:['shootControlledBurst','shootBasicTraining'], group:'shooting', choice:'shootingDoctrine',
    detail:'玩家連續射擊時，後座影響降低 25%；單發、射速與傷害不變。'
  },
  shootBurstMasteryII:{
    name:'連發精通Ⅱ', icon:'burst-mastery-ii.png', requires:['shootBurstMastery'], excludes:[], group:'shooting',
    detail:'玩家連續射擊的後座影響降至原本的 60%。'
  },
  shootControlledBurst:{
    name:'點射精通', icon:'controlled-burst.png', requires:['shootBasicTraining'], excludes:['shootBurstMastery','shootBasicTraining'], group:'shooting', choice:'shootingDoctrine',
    detail:'玩家依武器能力使用短點射或長點射，每組射擊後等待準星回正。'
  },
  shootEmergency:{
    name:'應急射擊', icon:'emergency-fire.png', requires:['shootControlledBurst'], excludes:['shootPrecision'], group:'shooting',
    detail:'目標在 15 m內時可連續射擊，不受點射節奏限制。'
  },
  shootPrecision:{
    name:'精確射擊', icon:'precision-fire.png', requires:['shootControlledBurst'], excludes:['shootEmergency'], group:'shooting',
    detail:'每次只射出一發，下一發必須等待準星回正。'
  },
  aimBody:{
    name:'身體中心', icon:'aim-body.png', requires:[], excludes:['aimHead','aimLeg'], group:'aiming', choice:'aimPreset', default:true,
    detail:'玩家優先瞄準目標的身體中心。'
  },
  aimHead:{
    name:'頭部中心', icon:'aim-head.png', requires:['aimBody'], excludes:['aimBody','aimLeg'], group:'aiming', choice:'aimPreset',
    detail:'優先瞄準面部以提高致命攻擊機會，但目標區域更小。'
  },
  aimLeg:{
    name:'腿部中心', icon:'aim-leg.png', requires:['aimBody'], excludes:['aimBody','aimHead'], group:'aiming', choice:'aimPreset',
    detail:'優先瞄準腿部，適合限制行動或避開軀幹防護。'
  },
  aimAdaptive:{
    name:'適配瞄準', icon:'aim-adaptive.png', tier:3, requires:['aimBody'], requiresEffective:['aimBody'], extends:'aimBody', excludes:[], group:'aiming', choice:'aimPreset',
    detail:'依武器、彈藥穿深與目標防護，自動選擇頭部、身體或腿部。'
  },
  aimHeadFocus:{
    name:'頭部專精', icon:'aim-head-focus.png', requires:['aimHead'], excludes:[], group:'aiming',
    detail:'瞄準頭部時，有效命中率提高 15%。'
  },
  aimLegFocus:{
    name:'腿部專精', icon:'aim-leg-focus.png', requires:['aimLeg'], excludes:[], group:'aiming',
    detail:'瞄準腿部時，有效命中率提高 15%。'
  },
  logisticsElite:{
    name:'精銳後勤', icon:'logistics-elite.png', requires:['logisticsFrugal'], excludes:['logisticsFrugal','logisticsReady'], group:'logistics', choice:'logistics',
    detail:'按傳奇、精品、庫存、一般、破舊順序使用彈藥與投擲物；Boss 手動指定順序優先，留空才自動分配。'
  },
  logisticsFrugal:{
    name:'節約後勤', icon:'logistics-frugal.png', requires:[], excludes:['logisticsElite','logisticsReady'], group:'logistics', choice:'logistics', default:true,
    detail:'按破舊、一般、庫存順序使用彈藥與投擲物，保留精品與傳奇；Boss 手動指定順序優先，留空才自動分配。'
  },
  logisticsReady:{
    name:'戰備後勤', icon:'logistics-ready.png', requires:['logisticsFrugal'], excludes:['logisticsElite','logisticsFrugal'], group:'logistics', choice:'logistics',
    detail:'保留傳奇，其餘按精品、庫存、一般、破舊順序使用；Boss 手動指定順序優先，留空才自動分配。'
  },
  logisticsTactical:{
    name:'戰術配置', icon:'tactical-config.png', tier:3, requiresAny:['logisticsFrugal','logisticsReady','logisticsElite'], excludes:[], group:'logistics', choice:'logisticsTactical',
    detail:'按主武器、副武器與投擲物配置探索用彈藥；未設定或用罄時沿用上級後勤策略。'
  }
};
/* 層級與成本唯一來源：第一層 0，第二層 2，第三層 4，即 2×(層級−1)。 */
function skillTier(id, seen){
  const def = SKILL_DEFS[id];
  if(!def) return 1;
  if(def.tier) return def.tier;
  seen = seen || new Set();
  if(seen.has(id)) return 1;
  seen.add(id);
  const parents = (def.requires || []).concat(def.requiresAny || []);
  if(!parents.length) return 1;
  return 1 + Math.max.apply(null,parents.map(function(parent){ return skillTier(parent,new Set(seen)); }));
}
function skillCost(id){ return Math.max(0,2 * (skillTier(id) - 1)); }
/* extends 只延續所屬路線；研發身份、前置與生效仍由各關係分別判定。 */
function skillLineage(id){
  const lineage = new Set();
  let current = id;
  while(current && SKILL_DEFS[current] && !lineage.has(current)){
    lineage.add(current);
    current = SKILL_DEFS[current].extends;
  }
  return lineage;
}
function skillDependsOn(id, ancestor){
  const seen = new Set(), pending = [id];
  while(pending.length){
    const current = pending.pop();
    if(seen.has(current)) continue;
    seen.add(current);
    const def = SKILL_DEFS[current];
    if(!def) continue;
    const parents = (def.requires || []).concat(def.requiresAny || []);
    if(def.extends) parents.push(def.extends);
    for(const parent of parents){
      if(parent === ancestor) return true;
      if(!seen.has(parent)) pending.push(parent);
    }
  }
  return false;
}
function skillsExclude(a, b){
  const aLine = skillLineage(a), bLine = skillLineage(b);
  for(const source of aLine){
    const excludes = SKILL_DEFS[source].excludes || [];
    for(const target of bLine) if(excludes.indexOf(target) !== -1) return true;
  }
  return false;
}
/* 研發、生效與作用對象是三個獨立問題；UI 不再反推其中任何一項。 */
function isResearched(id){
  if(!SKILL_DEFS[id]) return false;
  if(skillTier(id) === 1) return true;
  return !!(state.player && Array.isArray(state.player.skills) && state.player.skills.indexOf(id) !== -1);
}
function isEffective(id){
  const def = SKILL_DEFS[id];
  if(!def || !isResearched(id)) return false;
  for(const req of def.requiresEffective || []){
    if(!isEffective(req)) return false;
  }
  if(def.default && def.choice){
    const replaced = state.player.skills.some(function(sid){
      const other = SKILL_DEFS[sid];
      return sid !== id && other && other.choice === def.choice && !skillLineage(sid).has(id);
    });
    if(replaced) return false;
  }
  for(const sid of state.player.skills){
    const other = SKILL_DEFS[sid];
    if(other && (other.overrides || []).indexOf(id) !== -1) return false;
  }
  return true;
}
function skillScope(id){
  const def = SKILL_DEFS[id];
  return def && def.scope ? def.scope : (def && def.group === 'passenger' ? 'ally' : 'player');
}
function hasSkillEffect(id, scope){ return skillScope(id) === scope && isEffective(id); }
function activePolicy(scope){
  const active = new Set();
  for(const id in SKILL_DEFS) if(hasSkillEffect(id, scope)) active.add(id);
  return active;
}
function getSkillPoints(){
  if(!state.player || !Array.isArray(state.player.skills)) return 0;
  let spent = 0;
  for(const id of state.player.skills) spent += skillCost(id);
  return Math.max(0, (state.player.level || 1) - 1 - spent);
}
function canResearch(id){
  const def = SKILL_DEFS[id];
  if(!def || isResearched(id)) return false;
  for(const req of def.requiresEffective || []) if(!isEffective(req)) return false;
  if(def.requiresAny && def.requiresAny.length && !def.requiresAny.some(function(req){ return isResearched(req); })) return false;
  for(const req of def.requires || []) if(!isResearched(req)) return false;
  /* 前置路線不與自身互斥；進階項沿 extends 承繼所屬路線的互斥關係。 */
  for(const otherId in SKILL_DEFS){
    if(otherId === id || !isResearched(otherId) || !isEffective(otherId)) continue;
    if(skillDependsOn(id, otherId) || skillDependsOn(otherId, id)) continue;
    if(skillsExclude(id, otherId) || skillsExclude(otherId, id)) return false;
  }
  return getSkillPoints() >= skillCost(id);
}
function canRefund(id){ return skillTier(id) > 1 && isResearched(id); }
function _skillRemovalSet(id){
  const remove = new Set([id]);
  let changed = true;
  while(changed){
    changed = false;
    for(const sid of state.player.skills){
      const def = SKILL_DEFS[sid];
      if(!def) continue;
      let invalid = (def.requires || []).some(function(req){ return remove.has(req); });
      if(!invalid && def.requiresAny && def.requiresAny.length){
        const remaining = def.requiresAny.filter(function(req){ return isResearched(req) && !remove.has(req); });
        invalid = remaining.length === 0;
      }
      if(invalid && !remove.has(sid)){ remove.add(sid); changed = true; }
    }
  }
  return remove;
}
function unlockSkill(id){
  if(!canResearch(id)) return false;
  state.player.skills.push(id);
  save();
  return true;
}
function refundSkill(id){
  if(!canRefund(id)) return false;
  const remove = _skillRemovalSet(id);
  state.player.skills = state.player.skills.filter(function(sid){ return !remove.has(sid); });
  save();
  return true;
}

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
      deadUntil:0,
      skills:[]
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
      regions:['廢棄工廠'],
      stealthMode:false,
      ammoOrder:{primary:[],secondary:[],throwable:[]},
      tacticalAmmoOrder:{}
    },
    exploreDelayUntil:0,
    pendingHealFull:false,
    regionProgress:{},
    activeRegion:null,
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
    vehicleDamage:{},
    support:null
  };
}

let state = defaultState();
/* 保留現行裝備收斂時機：全新遊戲首次讀檔前暫停；已有存檔（含無效 JSON）則啟用。 */
let _equipmentCanonicalizationActive = false;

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

/* 存檔只保留世界資料；掩體槽位、彈道代理等運行期側表不得進入 JSON 物件圖。 */
const SAVE_TRANSIENT_KEYS = new Set(['wrap','canvas','sprite','_coverBinding','_coverTrial','_coverApproachTarget','_wpProxy','_combatSession']);
function _saveCopy(value, path){
  if(!value || typeof value!=='object') return value;
  if(path.has(value)) return undefined;
  const out=Array.isArray(value)?[]:{};
  path.add(value);
  for(const key of Object.keys(value)){
    if(SAVE_TRANSIENT_KEYS.has(key)) continue;
    const item=value[key];
    if(typeof item==='function') continue;
    const copy=_saveCopy(item,path);
    if(copy!==undefined) out[key]=copy;
  }
  path.delete(value);
  return out;
}

function save(){
  /* 結算已指定世界截止時點時不得再由保存覆蓋；其他即時保存仍記錄當下。 */
  if(!window._offlineSettlementActive)state.lastSeen = Date.now();
  /* rev-save-quota-heal: 配額滿時逐級自愈，不再靜默失敗。
     舊版 catch(e){} 讓研發／選車／換裝備／彈藥配置全部無聲不保存。
     順序：清自家舊版存檔鍵 → 無損合併批次 → 日誌上限 → 每步重試。 */
  function _put(){
    if(typeof window._captureSupportWorldState==='function')window._captureSupportWorldState();
    const persistent=_saveCopy(state,new WeakSet());
    /* 探索世界座標、路線、事件與資源後果屬於持續世界，必須保存。 */
    localStorage.setItem(SAVE_KEY, JSON.stringify(persistent));
  }
  let lastError=null;
  try { _put(); return true; } catch(e){lastError=e;}
  try {
    var _pre = String(SAVE_KEY).replace(/v[0-9_]+$/, "");
    var _dead = [];
    for(var i = 0; i < localStorage.length; i++){
      var k = localStorage.key(i);
      if(k && k !== SAVE_KEY && _pre && k.indexOf(_pre) === 0) _dead.push(k);
    }
    for(var j = 0; j < _dead.length; j++) localStorage.removeItem(_dead[j]);
  } catch(e){lastError=e;}
  try { _put(); return true; } catch(e){lastError=e;}
  try { _saveCompactBatches(); } catch(e){}
  try { _put(); return true; } catch(e){lastError=e;}
  try { _saveTrimLogs(); } catch(e){}
  try { _put(); return true; } catch(e){lastError=e;}
  console.warn('[save] 存檔寫入失敗',lastError);
  return false;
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
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if(!raw) return false;
    _equipmentCanonicalizationActive = true;
    const saved = JSON.parse(raw);
    const defaults = defaultState();
    state = Object.assign(defaults, saved);
    state.logs = (Array.isArray(state.logs) ? state.logs : []).map(normalizeLogEntry);
    /* 有效地區與路線由探索存檔恢復，不在讀檔時另選。 */

    state.player = Object.assign(defaults.player, saved.player || {});
    state.player.equipped = Object.assign(defaults.player.equipped, (saved.player && saved.player.equipped) || {});
    if(!Array.isArray(state.player.skills)) state.player.skills = [];
    state.player.skills = state.player.skills.filter(function(id, index, arr){
      return !!SKILL_DEFS[id] && arr.indexOf(id) === index;
    });
    state.player.throwableStock = parseInt(state.player.throwableStock || 0, 10);
    if(typeof state.player.deadUntil !== 'number') state.player.deadUntil = 0;

    state.proficiency = Object.assign(defaults.proficiency, saved.proficiency || {});

    state.preferences = Object.assign(defaults.preferences, saved.preferences || {});
    state.preferences.regions = (state.preferences.regions || []).filter(function(r){ return !!REGIONS[r]; });
    if(!Array.isArray(state.unlockedRegions)) state.unlockedRegions = defaults.unlockedRegions.slice();
    state.unlockedRegions = state.unlockedRegions.filter(function(r){ return !!REGIONS[r]; });
    if(state.unlockedRegions.indexOf('廢棄工廠') === -1) state.unlockedRegions.push('廢棄工廠');

    /* 解鎖記錄是唯一依據；擊敗歷史不反向刪除已解鎖地區或玩家的地區池。 */
    if(!Array.isArray(state.defeatedBosses)) state.defeatedBosses = [];

    state.base = Object.assign(defaults.base, saved.base || {});
    if(!Array.isArray(state.base.slots)) state.base.slots = [];
    while(state.base.slots.length < 12) state.base.slots.push(null);
    if(state.base.slots.length > 12) state.base.slots.length = 12;
    if(!state.base.slots[0] || state.base.slots[0].id !== 'control') state.base.slots[0] = {id:'control',lv:1};
    /* rev-remove-storage: 倉庫建築已移除（掉落數量加成從未實作），舊存檔的倉庫槽位直接清空。 */
    for(var _bst = 1; _bst < state.base.slots.length; _bst++){
      if(state.base.slots[_bst] && state.base.slots[_bst].id === 'storage') state.base.slots[_bst] = null;
    }
    /* rev-merchant-slot: 商人固定在控制中心旁（slot 1），預設提供、不可拆除；
       舊存檔該位置若是其他建築 → 直接拆掉換成商人，不做補償。 */
    if(!state.base.slots[1] || state.base.slots[1].id !== 'merchant') state.base.slots[1] = {id:'merchant', lv:1};
    if(!state.merchantShop || typeof state.merchantShop !== 'object') state.merchantShop = { lv:1, xp:0, stock:{}, unlockedParts:{}, lastTick:0 };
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
    /* 無效僕人不保留、不補血：缺少合法 HP 的記錄直接剔除。
       車站綁定由後續 station 清理；地塊反向 owner 在這裡同步移除。 */
    const _invalidServantIds = new Set();
    let _hasInvalidServants = false;
    function _servantRecordValid(_srv){
      return !!(_srv && typeof _srv.id === 'string' && _srv.id &&
        typeof _srv.hp === 'number' && isFinite(_srv.hp) && _srv.hp >= 0);
    }
    for(const _srvInvalid of state.servants){
      if(_servantRecordValid(_srvInvalid)) continue;
      _hasInvalidServants = true;
      if(_srvInvalid && _srvInvalid.id) _invalidServantIds.add(_srvInvalid.id);
    }
    if(_hasInvalidServants){
      state.servants = state.servants.filter(_servantRecordValid);
      if(state.garden && Array.isArray(state.garden.plots)){
        for(const _plotInvalid of state.garden.plots){
          if(_plotInvalid && _invalidServantIds.has(_plotInvalid.assignedServant)){
            delete _plotInvalid.assignedServant;
          }
        }
      }
    }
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

    if(!state.pendingSalvageEquipped) state.pendingSalvageEquipped = {};
    if(!state.seals || typeof state.seals !== 'object') state.seals = {};
    for(var sk in state.seals){ state.seals[sk] = Math.max(0, parseInt(state.seals[sk] || 0, 10)); }
    if(!state.stats) state.stats = {kills:0, deaths:0, bossKills:0};


    removeInvalidInventoryItems();
    consolidateInventoryDuplicates();
    _cleanGardenStorageRarity();
    /* 現行結構的必要還原：具名武器定義只存在於執行期，裝備持有位則共用引用。 */
    _restoreEquipmentState();
    _initUnlockedFrom();

    if(state.weaponCanonAt && typeof state.weaponCanonAt === 'object'){
      for(const key in state.weaponCanonAt) _weaponCanonAt[key] = state.weaponCanonAt[key];
    }
    _sanitizeState();
    return true;
  } catch(e){
    console.warn('[load] 現行存檔無法載入：', e);
    return false;
  }
}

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
    const owners = (state.servants || []).filter(function(s){ return s.type === 'guard' && (s.assignedPlots || []).indexOf(i) >= 0; }).map(function(s){ return servantLabel(s); });
    const ownerText = owners.length ? ' ' + owners.join('、') : '';
    ['primary','secondary','head','top'].forEach(function(s){
      if(!tc.eq[s]) return;
      out.push({ label:'守衛' + ownerText + '·' + window.slotLabel(s), id:tc.eq[s], rar:(tc.eqRarity && tc.eqRarity[s]) || '一般',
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
  if(_unifyBusy || !baseId || !_equipmentCanonicalizationActive) return;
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
      const filtered = order.filter(function(entry){
        if(!entry) return false;
        /* 條目格式：'彈種' 或 '彈種@稀有度'（彈藥配置矩陣寫的是後者）。 */
        const aid = String(entry).split('@')[0];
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

  /* 9. 裝備檢視、稀有度與探索戰術配置殘留 */
  if(state.unlockedEquip && typeof state.unlockedEquip === 'object'){
    for(const key in state.unlockedEquip){
      const id = key.split('@')[0];
      const invalid = (isNamedWeaponId(id) && !_isNamedWeaponComboValid(id)) || (!isNamedWeaponId(id) && !ALL_ITEMS[id]);
      if(invalid){ removed.push('unlockedEquip.' + key); delete state.unlockedEquip[key]; }
    }
  }
  if(state.player && state.player.equippedRarity && state.player.equipped){
    for(const slot in state.player.equippedRarity){
      if(!state.player.equipped[slot]){ removed.push('equippedRarity.' + slot); delete state.player.equippedRarity[slot]; }
    }
  }
  if(state.preferences && state.preferences.tacticalAmmoOrder){
    for(const key in state.preferences.tacticalAmmoOrder){
      const order = state.preferences.tacticalAmmoOrder[key];
      if(!Array.isArray(order)){ removed.push('tacticalAmmoOrder.' + key); delete state.preferences.tacticalAmmoOrder[key]; continue; }
      const filtered = order.filter(function(aid){
        if(!aid) return false;
        /* rev-fix-sanitize-ammo-at: 後勤條目允許 '彈種@稀有度'；校驗必須先剝掉 @後綴，
           否則所有帶稀有度的配置會在讀檔時被整條刪掉。 */
        const pure = String(aid).split('@')[0];
        if(typeof AMMO !== 'undefined' && AMMO[pure]) return true;
        if(typeof WEAPONS !== 'undefined' && WEAPONS[pure] && WEAPONS[pure].slot === 'throwable') return true;
        return false;
      });
      if(!filtered.length){ removed.push('tacticalAmmoOrder.' + key); delete state.preferences.tacticalAmmoOrder[key]; continue; }
      if(filtered.length !== order.length){
        removed.push('tacticalAmmoOrder.' + key + ':' + (order.length - filtered.length));
        state.preferences.tacticalAmmoOrder[key] = filtered;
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
  var out = [];
  if(slot === 'throwable'){
    for(var k in state.inventory){
      var p = k.split('@');
      if(p.length !== 2) continue;
      if((state.inventory[k] || 0) <= 0) continue;
      var d = itemDef(p[0]);
      if(!d || d.slot !== 'throwable') continue;
      out.push({ id:p[0], rarity:p[1], def:d, count:state.inventory[k] });
    }
    out.sort(sortItemEntries);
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
  out.sort(sortItemEntries);
  return out;
};
/* 從現行庫存與持有位還原執行期定義，並維持每個型號的唯一 canonical。 */
function _restoreEquipmentState(){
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
  var n = 0;
  for(var b3 in seen){ _unifyWeaponBase(b3); n++; }
  return n;
}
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
/* 實彈稀有度以攜帶／裝填記錄為準；舊存檔若缺欄位，才沿用單位自身的裝備稀有度。
   AMMO[id].rarity 只是型號的顯示與生成預設，不能覆蓋同一彈種的其他稀有度變體。 */
function _ammoRarityForUnit(unit, ammoId){
  if(unit && unit.ammoRarity) return unit.ammoRarity;
  if(unit && unit._magazine && unit._magazine.ammoRarity && (!ammoId || !unit._magazine.ammoId || unit._magazine.ammoId === ammoId)) return unit._magazine.ammoRarity;
  for(const slot of ['primaryWeapon','secondaryWeapon']){
    const w = unit && unit[slot];
    if(w && w.ammoRarity && (!ammoId || !w.ammoId || w.ammoId === ammoId)) return w.ammoRarity;
  }
  if(unit && unit.rarity) return unit.rarity;
  const def = ammoId && typeof AMMO !== 'undefined' ? AMMO[ammoId] : null;
  return (def && def.rarity) || '一般';
}
window._ammoRarityForUnit = _ammoRarityForUnit;
/* rev-fix-calc-attack: 伤害计算唯一入口（探索/Boss/后院共用） */
function _calcAttackDamage(atk){
  var ammoDef = (atk.ammoId && typeof AMMO !== "undefined" && AMMO[atk.ammoId]) ? AMMO[atk.ammoId] : null;
  var aRar = atk.ammoRarity || (ammoDef ? ammoDef.rarity : "一般");
  var wRar = atk.weaponRarity || "一般";
  var baseDmg, fleshDmg;
  if(ammoDef){
    /* 實戰與顯示都使用實彈的實際稀有度；顯示函式不得反向影響這裡。 */
    baseDmg = Math.round(ammoDef.dmg * (RARITY_MULT[aRar] || 1));
    /* 肉傷＝加成後基礎傷害 × 彈種構型係數（對軟目標用；見 02-data-items.js 肉傷機制） */
    fleshDmg = (typeof window.ammoFleshDamage === 'function') ? window.ammoFleshDamage(atk.ammoId, baseDmg) : baseDmg;
  } else {
    baseDmg = atk.fallbackDmg || 10;
    fleshDmg = baseDmg;
  }
  var penMM = (atk.penMM != null) ? atk.penMM : ((ammoDef && ammoDef.penMM) || 0);
  var crit = false;
  if(!atk.noCrit){
    var cr = (typeof calcCritRate === "function") ? calcCritRate(wRar, aRar) : 0.1;
    var cm = (typeof calcCritMult === "function") ? calcCritMult(wRar, aRar) : 1.5;
    if(Math.random() < cr){ baseDmg = Math.round(baseDmg * cm); fleshDmg = Math.round(fleshDmg * cm); crit = true; }
  }
  return { baseDmg: baseDmg, fleshDmg: fleshDmg, crit: crit, aRar: aRar, wRar: wRar, penMM: penMM };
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
function consolidateInventoryDuplicates(){
  var _keep = {};
  for(var k in state.inventory){
    var parts = k.split('@');
    var id = parts[0], rar = parts[1];
    if(!id || isNamedWeaponId(id)) continue;
    var cat = itemCat(id);
    if(cat !== 'weapon' && cat !== 'armor') continue;
    /* 投擲物與彈藥同屬消耗品：不是唯一裝備，不同稀有度可並存，不做分解。 */
    var _dThrow = ALL_ITEMS[id];
    if(_dThrow && _dThrow.slot === 'throwable') continue;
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
  var base = (typeof def.armor === 'number' && isFinite(def.armor)) ? def.armor : armorItemDurability(id);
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
   後續彈後坐由 09 處理，瞄具改走 aimMult/rangeErrMult。 */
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
      var t = m < 60 ? (m + ' min') : (Math.round(m / 60) + ' h');
      return '改造所需：' + t + '/件';
    }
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
function _bossAmmoManualContext(){
  const bossBattle = (typeof battle !== 'undefined' && battle) ? battle : (window.BossModule ? window.BossModule.battle : null);
  return !!(bossBattle && (bossBattle.active || (typeof currentTab !== 'undefined' && currentTab === 'combat')));
}
function _skillLogisticsPolicy(context, throwable){
  const combat = context === 'combat';
  let base;
  if(throwable){
    base = combat
      ? (state.preferences.throwableCombat || {priority:'傳奇',fallback:'desc',exclude:[]})
      : (state.preferences.throwableExplore || {priority:'破舊',fallback:'asc',exclude:['精品','傳奇']});
  } else {
    base = combat
      ? (state.preferences.ammoCombat || {priority:'傳奇',fallback:'desc',exclude:[]})
      : (state.preferences.ammoExplore || {priority:'一般',fallback:'desc',exclude:[]});
  }
  const mode = isEffective('logisticsElite') ? 'elite' : (isEffective('logisticsReady') ? 'ready' : 'frugal');
  if(mode === 'elite') return {priority:'傳奇',fallback:'desc',exclude:[]};
  if(mode === 'ready') return {priority:'精品',fallback:'desc',exclude:['傳奇']};
  return {priority:'破舊',fallback:'asc',exclude:['精品','傳奇']};
}

function pickAmmoByPreferenceOrOrder(cal, context){
  const bossManual = _bossAmmoManualContext();
  const tactical = !bossManual && isEffective('logisticsTactical');
  const allOrders = bossManual
    ? (state.preferences.ammoOrder || {})
    : (tactical ? (state.preferences.tacticalAmmoOrder || {}) : {});
  const combatExclude = (state.preferences.ammoCombat && state.preferences.ammoCombat.exclude) || [];
  const slots = ['primary','secondary'];
  for(var i = 0; i < slots.length; i++){
    var s = slots[i];
    var wid = state.player.equipped[s];
    if(!wid) continue;
    var key = s + ':' + wid;
    var order = Array.isArray(allOrders[key]) ? allOrders[key] : (bossManual && Array.isArray(allOrders[s]) ? allOrders[s] : []);
    for(var j = 0; j < order.length; j++){
      var entry = order[j];
      var ep = String(entry).split('@');
      var aid = ep[0], wantRar = ep[1] || null;
      var d = AMMO[aid];
      if(!d || d.cal !== cal) continue;
      var rar = wantRar || d.rarity;
      if(bossManual && combatExclude.indexOf(rar) !== -1) continue;
      var cnt = invCount(aid, rar);
      if(cnt > 0) return {id:aid, rarity:rar, count:cnt, def:d};
    }
  }
  /* 未配置、配置不適用或指定彈藥用罄，都回到原本的後勤策略。 */
  return pickAmmoByPreference(cal, context);
}
function pickThrowableByPreferenceOrOrder(context){
  const bossManual = _bossAmmoManualContext();
  const tactical = !bossManual && isEffective('logisticsTactical');
  const tacticalOrders = state.preferences.tacticalAmmoOrder || {};
  const throwableId = state.player.equipped.throwable;
  const tacticalOrder = throwableId && Array.isArray(tacticalOrders['throwable:' + throwableId])
    ? tacticalOrders['throwable:' + throwableId] : [];
  const order = bossManual ? getThrowableOrder() : (tactical ? tacticalOrder : []);
  const combatExclude = (state.preferences.throwableCombat && state.preferences.throwableCombat.exclude) || [];
  if(order.length){
    for(var i = 0; i < order.length; i++){
      var tid = order[i];
      var d = WEAPONS[tid];
      if(!d || d.slot !== 'throwable') continue;
      for(var j = 0; j < RARITY_ORDER.length; j++){
        var rar = RARITY_ORDER[j];
        if(bossManual && combatExclude.indexOf(rar) !== -1) continue;
        var cnt = invCount(tid, rar);
        if(cnt > 0) return {id:tid, rarity:rar, count:cnt, def:d};
      }
    }
  }
  return pickThrowableByPreference(context);
}
/* 自動選彈：候選是庫存裡的（彈種 × 稀有度）組合。
   優先級：稀有度（後勤策略指定的優先檔 → 後備方向）→ 同稀有度時庫存量多的優先
   → 庫存量相同時取列表排序靠後的。 */
function pickAmmoByPreference(cal, context){
  var ctx = _skillLogisticsPolicy(context, false);
  var ex = ctx.exclude || [];
  var pri = ctx.priority || '一般';
  var fb = ctx.fallback || 'desc';
  var order = (fb === 'asc')
    ? ['破舊','一般','庫存','精品','傳奇']
    : ['傳奇','精品','庫存','一般','破舊'];
  /* 候選（列表順序：稀有度由高到低、同檔按名稱） */
  var cands = [];
  var inv = state.inventory || {};
  for(var k in inv){
    var p = k.split('@'), id = p[0], rar = p[1];
    var d = AMMO[id];
    if(!d || d.cal !== cal) continue;
    if(ex.indexOf(rar) !== -1) continue;
    var cnt = inv[k] || 0;
    if(cnt > 0) cands.push({id:id,rarity:rar,count:cnt,def:d});
  }
  if(!cands.length) return null;
  cands.sort(function(a,b){
    var ra = RARITY_ORDER.indexOf(a.rarity), rb = RARITY_ORDER.indexOf(b.rarity);
    if(ra !== rb) return rb - ra;
    return String(a.def.name||a.id).localeCompare(String(b.def.name||b.id));
  });
  var seq = [];
  if(ex.indexOf(pri) === -1) seq.push(pri);
  for(var i = 0; i < order.length; i++) if(order[i] !== pri) seq.push(order[i]);
  for(var s = 0; s < seq.length; s++){
    var group = cands.filter(function(c){ return c.rarity === seq[s]; });
    if(!group.length) continue;
    /* 同稀有度：庫存量多的優先；數量相同 → 列表裡靠後的優先 */
    var best = group[0];
    for(var j = 1; j < group.length; j++){
      if(group[j].count >= best.count) best = group[j];
    }
    return best;
  }
  return cands[0];
}
function pickThrowableByPreference(context){
  var ctx = _skillLogisticsPolicy(context, true);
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
    var _bossActive = (typeof battle !== 'undefined' && battle && battle.active);
    if(_z2 && _bossActive && typeof renderBattleJoystick === 'function'){
      /* Boss 戰更新投擲物時也只能重繪戰鬥操縱區，不得蓋成探索裝備面板。 */
      renderBattleJoystick(_z2);
    }else if(_z2 && currentTab === 'explore' && typeof window.renderEquipZone === 'function'){
      window.renderEquipZone(_z2);
    }else if(_z2 && currentTab === 'combat' && typeof window.renderCombatEquipZone === 'function'){
      window.renderCombatEquipZone(_z2);
    }
    if(_bossActive && typeof refreshBattleControlsLive === 'function'){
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
function canAutoUseThrowable(context){
  var id = state.player.equipped.throwable;
  var rarity = state.player.equippedRarity.throwable || '一般';
  var def = id && (typeof WEAPONS !== 'undefined') ? WEAPONS[id] : null;
  if(!def || def.slot !== 'throwable' || getThrowableCount() <= 0) return false;
  var ctx = _skillLogisticsPolicy(context, true);
  return (ctx.exclude || []).indexOf(rarity) === -1;
}
function ensureThrowableFromBackpack(context){
  /* rev-grenade-one: 用完補 1 —— 優先同款，同款沒了才按偏好換下一種。
     舊版把整疊搬走（delete inventory[k]），载員因此選不到同款。 */
  if((state.player.throwableStock || 0) > 0) return true;
  var _ctx = context || 'combat';
  var _cur = state.player.equipped.throwable;
  var _cr = state.player.equippedRarity.throwable || '一般';
  var t = null;
  if(_cur && canAutoUseThrowable(_ctx) && invCount(_cur, _cr) > 0) t = { id:_cur, rarity:_cr };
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
function normalizeLogEntry(entry){
  const l = Object.assign({},entry || {});
  let scene = l.scene;
  if(!scene){
    if(l.type === 'combat') scene = 'combat';
    else if(l.type === 'ribbons') scene = (l.ribbon && l.ribbon.scene) || 'explore';
    else scene = 'explore';
  }
  l.scene = scene === 'boss' ? 'combat' : scene;
  return l;
}
function pushLog(html, items, type, data){
  html = _safeMsgText(html);
  const entry = {t: Date.now(), html: html, items: items || [], type: type || 'explore'};
  if(data) Object.assign(entry, data);
  state.logs.push(normalizeLogEntry(entry));
  if(state.logs.length > 500) state.logs.splice(0, state.logs.length - 500);
  if(typeof currentTab !== 'undefined' && currentTab === 'explore' && typeof renderZone3Log === 'function') renderZone3Log();
}

// ===== 建築 tick / 製造 / 離線建築結算（rev-fix-position: 从 25-boot.js 移入） =====
/* 軍械庫唯一生產計畫：預覽、線上 tick、離線結算共用選彈與數量。
   彈種優先讀玩家對目前武器的戰術配置；否則使用該口徑的標準一般型號。
   數量使用 Lv^0.35 的連續遞減收益曲線：每級都成長，但不設硬上限，也不再每五級跳倍。 */
window.getArmoryProductionPlan = function(level){
  const armoryLv=Math.max(0,Math.min(50,(typeof level==='number'?level:getBuildingLv('armory'))|0));
  if(armoryLv<=0)return null;
  const genLv=getBuildingLv('generator'),genMult=1+genLv*.2;
  const intervalMs=3*60*1000/genMult;
  const targetRarity=armoryLv<=10?'破舊':(armoryLv<=20?'一般':(armoryLv<=35?'庫存':'精品'));
  const pw=equippedWeapon('primary'),sw=equippedWeapon('secondary'),cals=[];
  if(pw&&pw.def.cal)cals.push(pw.def.cal);
  if(sw&&sw.def.cal&&(!pw||sw.def.cal!==pw.def.cal))cals.push(sw.def.cal);
  if(!cals.length)cals.push('9x19');
  const mult=Math.pow(armoryLv,0.35),items=[];
  const orders=state.preferences&&state.preferences.tacticalAmmoOrder||{};
  for(let i=0;i<cals.length;i++){
    const cal=cals[i],slot=i===0&&pw?'primary':(sw?'secondary':(pw?'primary':'secondary'));
    const weapon=i===0&&pw?pw:(sw||pw),order=weapon?(orders[slot+':'+weapon.id]||[]):[];
    let ammoId='';
    for(const entry of order){
      const id=String(entry||'').split('@')[0];
      if(AMMO[id]&&AMMO[id].cal===cal&&!AMMO[id].enemyOnly){ammoId=id;break;}
    }
    const candidates=Object.keys(AMMO).filter(function(id){return AMMO[id]&&AMMO[id].cal===cal&&!AMMO[id].enemyOnly;});
    candidates.sort(function(a,b){
      const ar=RARITY_ORDER.indexOf(AMMO[a].rarity),br=RARITY_ORDER.indexOf(AMMO[b].rarity),general=RARITY_ORDER.indexOf('一般');
      return Math.abs(ar-general)-Math.abs(br-general)||(AMMO[a].penMM||0)-(AMMO[b].penMM||0)||a.localeCompare(b);
    });
    if(!ammoId)ammoId=candidates[0]||'';
    if(!ammoId)continue;
    const perPeriodMin=Math.max(1,Math.round(5*mult)),perPeriodMax=Math.max(perPeriodMin,Math.round(10*mult));
    items.push({cal:cal,ammoId:ammoId,name:AMMO[ammoId].name,rarity:targetRarity,
      perPeriodMin:perPeriodMin,perPeriodMax:perPeriodMax,
      perHourMin:Math.round(3600000/intervalMs*perPeriodMin),
      perHourMax:Math.round(3600000/intervalMs*perPeriodMax),
      intervalMs:intervalMs,intervalSec:Math.round(intervalMs/1000)});
  }
  return{armoryLv:armoryLv,targetRarity:targetRarity,intervalMs:intervalMs,items:items};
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
        _d.arenaRadarHp = 40;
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
    var plan=window.getArmoryProductionPlan(armoryLv),aLast=state.armoryLastTick||0,aInt=plan.intervalMs;
    if(now-aLast>=aInt){
      var times=Math.floor((now-aLast)/aInt);
      for(var t=0;t<times;t++)for(const item of plan.items){
        invAdd(item.ammoId,item.rarity,rndInt(item.perPeriodMin,item.perPeriodMax));
      }
      state.armoryLastTick=aLast+times*aInt;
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
  const produced={};
  function recordOutput(id,rarity,count){const key=id+'@'+rarity;produced[key]={id:id,rarity:rarity,count:(produced[key]?produced[key].count:0)+count};}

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
        invAdd(m, '一般', cnt);recordOutput(m,'一般',cnt);
      }
      radioCount = times;
      state.radioLastTick = last + times * interval;
    }
  }

  const armoryLv = getBuildingLv('armory');
  if(armoryLv > 0){
    const plan=window.getArmoryProductionPlan(armoryLv),interval=plan.intervalMs;
    const last=Math.max(state.armoryLastTick||0,baseTime);
    if(now-last>=interval){
      const times=Math.floor((now-last)/interval);
      for(let i=0;i<times;i++)for(const item of plan.items){
        const count=rndInt(item.perPeriodMin,item.perPeriodMax);invAdd(item.ammoId,item.rarity,count);recordOutput(item.ammoId,item.rarity,count);
      }
      armoryCount=times;
      state.armoryLastTick=last+times*interval;
    }
  }
  processCrafting();
  return { radioCount, armoryCount, items:Object.keys(produced).map(function(k){return produced[k];}) };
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
function _servantHealBlocked(srv){return !!(window._raidLiveActive&&srv&&srv.type==='guard');}
function _stHealServantByValue(srv, targetHp){
  if(!srv||_servantHealBlocked(srv)) return { healed: 0, used: [] };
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