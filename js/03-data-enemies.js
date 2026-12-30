/* v17.5 hotfix batch applied */

'use strict';

const ENEMIES={
  raider:{name:'掠奪者',hp:175,dmg:22,pen:3,armorLevel:3},
  raider_vet:{name:'掠奪者老兵',hp:175,dmg:38,pen:4,armorLevel:4},
  rocket_gunner:{name:'火箭筒手',hp:175,dmg:30,pen:4,armorLevel:3}
};

const PISTOL_POOL = ['pm','pb','mp443','aps'];
/* 普通敵人也會攜帶地區池中的醫療品；高稀有度敵人更有可能攜帶。
   這裡只分配實際持有，擊殺後能否取得仍由 rollEnemyLoot 統一決定。 */
const ENEMY_MED_CARRY_CHANCE={'破舊':.12,'一般':.20,'庫存':.30,'精品':.42,'傳奇':.55};
const ENEMY_WEAPON_POOLS = {
  raider:{t1:['pp19','aks74u','aks74un','ak74','ak74n','ak74m','ak105','akm','akms','akmn','mp133','mp153','mp155','saiga12','toz106','pm','mp443'],t2:['ak103','ak104','rpk16','rpd','rpdn','ak12']},
  raider_vet:{t1:['ak74m','ak103','ak104','ak105','ak12','rpk16','svd','vss','asval'],t2:['pkm','pkp','svd','sv98','rpk16']},
  rocket_gunner:{t1:['pp19','aks74u','aks74un','ak74','ak105','mp133','toz106'],t2:[]}
};

function rollEnemyRarity(t){
  var r=Math.random();
  if(t===1){
    if(r<0.40)return '破舊';
    if(r<0.72)return '一般';
    if(r<0.90)return '庫存';
    if(r<0.99)return '精品';
    return '傳奇';
  }
  if(r<0.05)return '破舊';
  if(r<0.20)return '一般';
  if(r<0.50)return '庫存';
  if(r<0.85)return '精品';
  return '傳奇';
}

function _regionModelPool(region,table,accept){
  const R=typeof REGIONS!=='undefined'?REGIONS[region]:null,out=[];
  if(!R||!Array.isArray(R.loot))return out;
  for(const id of R.loot)if(table[id]&&accept(table[id],id))out.push(id);
  return out;
}
function pickEnemyWeapon(e,region,t){
  const p=ENEMY_WEAPON_POOLS[e]||ENEMY_WEAPON_POOLS.raider,tier=t||1;
  const t2Chance=Math.min(1,0.5+(tier-1)*0.15+(e==='raider_vet'?0.15:0));
  const preferred=(Math.random()<t2Chance&&p.t2.length)?p.t2:p.t1;
  const regional=_regionModelPool(region,WEAPONS,()=>true),overlap=preferred.filter(id=>regional.indexOf(id)>=0);
  if(overlap.length)return pick(overlap);
  if(regional.length)return pick(regional);
  return preferred.length?pick(preferred):pick(PISTOL_POOL);
}

function _getAmmoDmg(ammoId){
  var d=AMMO[ammoId];
  return d ? d.dmg : 0;
}
function _getAmmoPenMM(ammoId){
  var d=AMMO[ammoId];
  return d ? (d.penMM||0) : 0;
}
function _pickArmorBySlot(slot,region){
  /* 型號／防護等級只由地區池限制與加權；敵人稀有度不參與型號過濾。 */
  const regional=_regionModelPool(region,ARMOR,d=>d.slot===slot);
  if(regional.length)return pick(regional);
  const keys=[];for(const k in ARMOR)if(ARMOR[k].slot===slot)keys.push(k);
  return keys.length?pick(keys):null;
}

function generateEnemyInstance(e,t, hpMult, region){
  var b=ENEMIES[e];
  if(!b) return null;
  var rarity = rollEnemyRarity(t||1);
  var m = RARITY_MULT[rarity] || 1;
  var hp = Math.max(1, Math.round(b.hp * m));

  var helmet = _pickArmorBySlot('head', region);
  var body = _pickArmorBySlot('top', region);

  var armorTotal = 0;
  var armorLevel = 0;
  if(helmet){
    armorTotal += equipArmorValue(helmet, rarity);
    var _hl = getHelmetTotalLevel(helmet);
    if(_hl > armorLevel) armorLevel = _hl;
  }
  if(body){
    armorTotal += equipArmorValue(body, rarity);
    var _bl = (ARMOR[body] && ARMOR[body].level) || 0;
    if(_bl > armorLevel) armorLevel = _bl;
  }

  var primaryWeapon = null;
  var secondaryWeapon = null;
  var grenade = null;
  var meds = [];
  var hasRPG = false;
  var rpgAmmo = 0;
  var rpgRarity = null;
  var rpgAmmoRarity = null;
  var rpgPenMM = 0;
  var rpgDmg = 0;
var rpgWeaponId = null;
var rpgAmmoId = null;

  /* rev-fix-enemy-melee-all: 所有敵人（含 rocket_gunner）都配近戰武器 */
  var _meleePool=_regionModelPool(region,WEAPONS,d=>d.slot==='melee');
  var _meleeId = _meleePool.length?pick(_meleePool):pick(['6kh2','6kh5','kukri']);
  var _meleeDef = WEAPONS[_meleeId];
  var melee = _meleeDef ? { id: _meleeId, rarity: rarity } : null;

  if(e === 'rocket_gunner'){
    /* rev-rpg-fail-closed: 表缺失時不配 RPG —— 舊版退回 rpg27 會讓所有稀有度都拿傳奇筒。
   寧可不配，也不誤配；穿深／傷害一律從彈藥表推，不再有 600 殘留。 */
var _rpgKeys=(typeof RPG_TIERS!=='undefined')?Object.keys(RPG_TIERS):[];
var _rpgMax=(t||1)>=2?_rpgKeys.length:Math.min(3,_rpgKeys.length);
var _rpgTier=_rpgMax>0?RPG_TIERS[_rpgKeys[Math.floor(Math.random()*_rpgMax)]]:null;
var _rpgAId = _rpgTier ? _rpgTier.a : null;
var _rpgADef = (_rpgAId && typeof AMMO !== 'undefined' && AMMO[_rpgAId]) ? AMMO[_rpgAId] : null;
if(_rpgTier && _rpgADef){
hasRPG = true;
rpgAmmo = 1;
rpgRarity = rarity;
rpgAmmoRarity = rarity;
rpgWeaponId = _rpgTier.w;
rpgAmmoId = _rpgAId;
rpgPenMM = _rpgADef.penMM || 0;
rpgDmg = Math.round(_rpgADef.dmg || 100);
}

    var w = pickEnemyWeapon(e, region, t);
    var wd = WEAPONS[w];
    if(wd){
      var ai = (getRegionAmmoId(region, wd.cal) || getDefaultAmmo(wd.cal));
      primaryWeapon = {
        id: w, rarity: rarity, ammoId: ai, ammoRarity: rarity,
        ammoInMag: wd.mag, magsLeft: 2, magSize: wd.mag,
        dmg: _getAmmoDmg(ai), penMM: _getAmmoPenMM(ai)
      };
    }
  } else {
    var w2 = pickEnemyWeapon(e, region, t);
    var wd2 = WEAPONS[w2];
    /* rev-fix-enemy-3mags: 枪上 1 个弹匣 + 身上 2 个 */
    if(wd2){
      var _magSize2 = wd2.mag;
      var ai2 = (getRegionAmmoId(region, wd2.cal) || getDefaultAmmo(wd2.cal));
      if(wd2.slot === 'secondary'){
        secondaryWeapon = {
          id: w2, rarity: rarity, ammoId: ai2, ammoRarity: rarity,
          ammoInMag: _magSize2, magsLeft: 2, magSize: _magSize2,
          dmg: _getAmmoDmg(ai2), penMM: _getAmmoPenMM(ai2)
        };
      } else {
        primaryWeapon = {
          id: w2, rarity: rarity, ammoId: ai2, ammoRarity: rarity,
          ammoInMag: _magSize2, magsLeft: 2, magSize: _magSize2,
          dmg: _getAmmoDmg(ai2), penMM: _getAmmoPenMM(ai2)
        };
        if(Math.random() < 0.4){
          var _pistolPool=_regionModelPool(region,WEAPONS,d=>d.slot==='secondary');
          var pi = _pistolPool.length?pick(_pistolPool):pick(PISTOL_POOL);
          var pd = WEAPONS[pi];
          if(pd){
            var _magSizeP = pd.mag;
            var pai = (getRegionAmmoId(region, pd.cal) || getDefaultAmmo(pd.cal));
            secondaryWeapon = {
              id: pi, rarity: rarity, ammoId: pai, ammoRarity: rarity,
              ammoInMag: _magSizeP, magsLeft: 2, magSize: _magSizeP,
              dmg: _getAmmoDmg(pai), penMM: _getAmmoPenMM(pai)
            };
          }
        }
      }
    }
  }

  if(Math.random() < 0.15){
    var _grenadePool=_regionModelPool(region,WEAPONS,d=>d.slot==='throwable');
    var gid = _grenadePool.length?pick(_grenadePool):pick(['f1','rgd5','rgo','rgn']);
    grenade = { id: gid, count: 1, rarity: rarity };
  }
  const medPool=_regionModelPool(region,CONSUMABLES,()=>true);
  if(medPool.length&&Math.random()<(ENEMY_MED_CARRY_CHANCE[rarity]||.20)){
    meds.push({id:pick(medPool),rarity:rollRarity(),count:1});
  }

  /* 區域血量倍率：難度梯度靠它成立（enemyHpMult）。 */
  if(typeof hpMult === 'number' && hpMult > 0 && hpMult !== 1) hp = Math.max(1, Math.round(hp * hpMult));

  return {
    eid: e,
    rarity: rarity,
    hp: hp, maxHp: hp,
    armor: armorTotal, maxArmor: armorTotal,
    armorLevel: armorLevel,
    primaryWeapon: primaryWeapon,
    secondaryWeapon: secondaryWeapon,
    melee: melee,
    grenade: grenade,
    meds: meds,
    hasRPG: hasRPG,
    rpgAmmo: rpgAmmo,
    rpgRarity: rpgRarity,
    rpgAmmoRarity: rpgAmmoRarity,
    rpgPenMM: rpgPenMM,
    rpgDmg: rpgDmg,
rpgWeaponId: rpgWeaponId,
rpgAmmoId: rpgAmmoId,
    helmet: helmet,
    helmetRarity: rarity,
    body: body,
    bodyRarity: rarity,
    detectableR: ENEMY_DETECTABLE_R[rarity] || 80,
    hitBase: ENEMY_HIT_BASE,
    worldX: 0
  };
}

function rollEnemyLoot(en, opts){
  if(!en) return [];
  var L = [];
  /* Boss 戰鬥中的傳奇品級不直接複製到戰利品；結算時才逐件重擲，模擬實戰損耗。 */
  var degrade=!!(opts&&opts.degrade),boss=!!(opts&&opts.boss);
  function dropRarity(fallback,wearKey){
    if(!degrade)return fallback||'一般';
    const base=rollRarity(),wear=wearKey&&en._lootWear?(en._lootWear[wearKey]||0):0;
    /* 結算時只做一次 O(1) 品級偏移，不在彈道熱迴圈重算掉落。 */
    const shift=wear>=.75?2:(wear>=.30?1:0),list=RARITY_ORDER.slice(0,5);
    return list[Math.min(list.length-1,list.indexOf(base)+shift)]||base;
  }
  /* rev-fix-loot-random: 掉落加入隨機性，稀有度越高裝備越容易被打壞 */
  var rar = en.rarity || '一般';
  var rarIdx = RARITY_ORDER.indexOf(rar);
  var baseChance = rarIdx >= 0 ? Math.max(0.55, 0.85 - rarIdx * 0.08) : 0.85;
  const primaryChance=boss?Math.min(.95,baseChance+.35):baseChance*.90;
  const secondaryChance=boss?Math.min(.80,baseChance+.25):baseChance*.60;
  const remainingAmmoChance=boss?.80:.60;

  /* rev-fix-enemy-loot-ammo: 武器本身掉落与弹药状态解耦
   * - 武器：始终按原概率掉
   * - 弹药：仅在还有剩余弹时掉（打光不掉），掉落量按剩余估算 */
  if(en.primaryWeapon){
    var _pwL = en.primaryWeapon;
    if(Math.random() < primaryChance)L.push({id: _pwL.id, rarity: dropRarity(_pwL.rarity), count: 1});
    var _pwRemain = (_pwL.ammoInMag || 0) + (_pwL.magsLeft || 0) * (_pwL.magSize || 0);
    if(_pwRemain > 0 && _pwL.ammoId && Math.random() < remainingAmmoChance){
      /* rev-fix-loot-ammo-rarity: 掉落彈藥的稀有度跟「攜帶它的敵人」走，不再讀彈種定義裡的固定檔位。
         這樣同一款彈藥可由不同稀有度的敵人掉落不同稀有度，與物資點（區域稀有度分布）一致。 */
      L.push({id: _pwL.ammoId, rarity: degrade ? dropRarity(rar) : rar, count: Math.max(1,Math.round(_pwRemain*rnd(.55,.95)))});
    }
  }
  if(en.secondaryWeapon){
    var _swL = en.secondaryWeapon;
    if(Math.random() < secondaryChance)L.push({id: _swL.id, rarity: dropRarity(_swL.rarity), count: 1});
    var _swRemain = (_swL.ammoInMag || 0) + (_swL.magsLeft || 0) * (_swL.magSize || 0);
    if(_swRemain > 0 && _swL.ammoId && Math.random() < remainingAmmoChance){
      L.push({id: _swL.ammoId, rarity: degrade ? dropRarity(rar) : rar, count: Math.max(1,Math.round(_swRemain*rnd(.55,.95)))});
    }
  }
  /* 裝備欄位共用同一入池入口；Boss 的限定軍靴不再只存在於資料而無法掉落。 */
  const gearSlots = [
    { key:'helmet', rarityKey:'helmetRarity', wearKey:'helmet', chance:boss?.65:.40 },
    { key:'body', rarityKey:'bodyRarity', wearKey:'body', chance:boss?.60:.35 },
    { key:'shoes', rarityKey:'shoesRarity', wearKey:null, chance:boss?.55:.35 }
  ];
  for(const slot of gearSlots){
    const id=en[slot.key],chance=boss?slot.chance:baseChance*slot.chance;
    if(id && Math.random()<chance)L.push({id:id,rarity:dropRarity(en[slot.rarityKey]||rar,slot.wearKey),count:1});
  }
  if(en.melee && Math.random() < (boss?.55:baseChance*.35))L.push({id:en.melee.id,rarity:dropRarity(en.melee.rarity),count:1});
  if(en.grenade && en.grenade.count > 0 && Math.random() < (boss?.85:.70)){
    L.push({id: en.grenade.id, rarity: en.grenade.rarity || '一般', count: en.grenade.count});
  }
  if(Array.isArray(en.meds)){
    for(const med of en.meds){
      if(med && med.count > 0 && Math.random() < (boss?.70:.55))L.push({id:med.id,rarity:med.rarity || '一般',count:med.count});
    }
  }
  if(!L.length){
    const fw=en.primaryWeapon||en.secondaryWeapon||en.melee;
    if(fw)L.push({id:fw.id,rarity:dropRarity(fw.rarity),count:1});
    else if(en.helmet)L.push({id:en.helmet,rarity:dropRarity(en.helmetRarity),count:1});
    else if(en.body)L.push({id:en.body,rarity:dropRarity(en.bodyRarity),count:1});
    else if(en.shoes)L.push({id:en.shoes,rarity:dropRarity(en.shoesRarity),count:1});
    else if(en.grenade && en.grenade.count > 0)L.push({id:en.grenade.id,rarity:en.grenade.rarity || '一般',count:en.grenade.count});
    else if(Array.isArray(en.meds)){
      const med=en.meds.find(function(m){return m && m.count > 0;});
      if(med)L.push({id:med.id,rarity:med.rarity || '一般',count:med.count});
    }
  }
  return L;
}

function initializeHumanEnemyData(){
  'use strict';

  function _baseLayers(){
/* rev-arm45: 敵人恆面朝左（骨架已鏡像）→ back_arm = 右手（持槍），front_arm = 左手（支撐）。
   front_arm 長度不變，遠端（左緣）對齊原 back_arm 左緣；
   back_arm  w/h/pivot 同步 front_arm，近端（右緣）＝原 front_arm 右緣，上緣＝原 back_arm 上緣。
   武器 ox/oy 不變即落在等價錨點。 */
return [
{id:"right_leg",name:"右腿",x:0.4,y:0.562,w:0.13,h:0.42,color:"#2a2a2a",pivot:{x:0.5,y:0.05},z:18},
{id:"torso",name:"躯干",x:0.5,y:0.232,w:0.3,h:0.42,color:"#4a6741",pivot:{x:0.5,y:0.1},z:30},
{id:"head",name:"头",x:0.47,y:0.182,w:0.2,h:0.17,color:"#c89870",pivot:{x:0.5,y:0.92},z:45},
{id:"face",name:"面部",x:0.43,y:0.192,w:0.14,h:0.13,color:"#b88860",pivot:{x:0.5,y:0.92},z:48},
{id:"left_leg",name:"左腿",x:0.56,y:0.582,w:0.14,h:0.44,color:"#3a3a3a",pivot:{x:0.5,y:0.05},z:52},
{id:"back_arm",name:"后臂",x:0.73,y:0.312,w:0.4,h:0.08,color:"#3d3020",pivot:{x:0.95,y:0.5},z:55},
{id:"front_arm",name:"前臂",x:0.525,y:0.342,w:0.4,h:0.08,color:"#5a4a35",pivot:{x:0.95,y:0.5},z:62}
];
}

  function _baseAnims(){
/* rev-arm45: back_arm = 右手（動作手），front_arm = 左手（支撐）。
   death 與玩家同構：12f 向後倒，rootDy 末幀 -0.136 背貼地。
   back_arm 末幀 rot -110° → 槍斜向下；dx -3.5 → 向身體中軸線偏移。 */
return {
idle:{frameCount:4,fps:4,loop:true,rootPivot:{x:0.5,y:0.95},rootRot:[0,0,0,0],rootDy:[0,-0.008,0,0.008],
keys:{right_leg:[{rot:0},{rot:1.5},{rot:0},{rot:-1.5}],left_leg:[{rot:0},{rot:-1.5},{rot:0},{rot:1.5}]}},
walk:{frameCount:4,fps:8,loop:true,rootPivot:{x:0.5,y:0.95},rootRot:[0,0,0,0],rootDy:[0,-0.01,0,-0.01],
keys:{right_leg:[{rot:10},{rot:0},{rot:-10},{rot:0}],left_leg:[{rot:-10},{rot:0},{rot:10},{rot:0}]}},
attack:{frameCount:4,fps:12,loop:false,rootPivot:{x:0.5,y:0.95},rootRot:[0,0,0,0],rootDy:[0,0,0,0],
keys:{
right_leg:[{rot:0},{rot:2},{rot:3.5},{rot:0}],
torso:[{rot:0},{rot:3},{rot:1.5},{rot:0}],
head:[{rot:0},{rot:2},{rot:1},{rot:0}],
face:[{rot:0},{rot:2},{rot:1},{rot:0}],
left_leg:[{rot:0},{rot:-1},{rot:-1.75},{rot:0}],
back_arm:[{rot:0},{rot:6,dx:-3},{rot:3,dx:-1.5},{rot:0}],
front_arm:[{rot:0},{rot:2,dx:-1},{rot:1,dx:-0.5},{rot:0}]}},
hurt:{frameCount:4,fps:12,loop:false,rootPivot:{x:0.5,y:0.95},rootRot:[0,0,0,0],rootDy:[0,0,0,0],
keys:{torso:[{rot:0},{rot:-3},{rot:-1.5},{rot:0}],head:[{rot:0},{rot:-3},{rot:-1.5},{rot:0}],face:[{rot:0},{rot:-3},{rot:-1.5},{rot:0}]}},
death:{frameCount:12,fps:12,loop:false,rootPivot:{x:0.48,y:1},
rootRot:[0,2,5,3,1,6,20,40,60,76,87,90],
rootDy:[0,0,0.0027,0.008,0.016,0.0213,0.008,-0.0213,-0.0587,-0.096,-0.1253,-0.136],
keys:{
torso:[0,3,6,4,2,5,6,4,2,1,0,0].map(function(r){return {rot:r};}),
head:[0,5,9,6,3,7,10,8,6,5,6,6].map(function(r){return {rot:r};}),
face:[0,5,9,6,3,7,10,8,6,5,6,6].map(function(r){return {rot:r};}),
back_arm:[0,-3,-6,-5,-2,-8,-26,-50,-74,-94,-107,-110].map(function(r,i){return {rot:r,dx:[0,0,0,0,0,-0.4,-0.8,-1.3,-1.8,-2.3,-2.8,-3.5][i]};}),
front_arm:[0,-1,-2,-2,-1,-2,-4,-6,-8,-9,-10,-10].map(function(r){return {rot:r};}),
right_leg:[0,4,10,16,22,26,20,12,6,4,5,6].map(function(r){return {rot:r};}),
left_leg:[0,-4,-10,-16,-22,-26,-18,-10,-5,-3,-4,-4].map(function(r){return {rot:r};})
}}
};
}

  var D = window.HUMAN_ENEMY_DATA = window.HUMAN_ENEMY_DATA || {};
  D.human_raider={
    kind:"human",canvas:{w:400,h:500},layers:_baseLayers(),enemyType:"human_gun",
    colors:{right_leg:"#3a1a1a",left_leg:"#3a1a1a",torso:"#7a2828",head:"#a07878",face:"#906868",back_arm:"#4a2020",front_arm:"#5a2828"},
    anims:_baseAnims()
  };
  D.human_raider_vet={
    kind:"human",canvas:{w:400,h:500},layers:_baseLayers(),enemyType:"human_gun",
    colors:{right_leg:"#2a0a0a",left_leg:"#2a0a0a",torso:"#5a1010",head:"#805858",face:"#704848",back_arm:"#3a0808",front_arm:"#4a1010"},
    anims:_baseAnims()
  };
  D.human_rocket_gunner={
    kind:"human",canvas:{w:400,h:500},layers:_baseLayers(),enemyType:"human_gun",
    colors:{right_leg:"#2a1a0a",left_leg:"#2a1a0a",torso:"#4a3a1a",head:"#a08868",face:"#907850",back_arm:"#3a2a10",front_arm:"#4a3a1a"},
    anims:_baseAnims()
  };

  window.BEAST_LAYERS = window.BEAST_LAYERS || {};
  window.BEAST_ANIMS = window.BEAST_ANIMS || {};

}
initializeHumanEnemyData();
