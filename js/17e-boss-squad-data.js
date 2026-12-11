'use strict';

/* 真人 Boss 編組：人物、裝備、初始站位與行為資料。
   不保存科幻技能、護盾、階段回血或 Boss 專用血量倍率。 */
(function(){
  function gun(id, rarity, ammo, mags){ return { id:id, rarity:rarity, ammo:ammo, mags:mags }; }
  function member(id, name, role, x, primary, secondary, helmet, body, behavior, extra){
    return Object.assign({
      id:id, name:name, role:role, worldX:x,
      primary:primary, secondary:secondary,
      helmet:helmet, body:body,
      helmetRarity:(behavior && behavior.gearRarity) || '一般',
      bodyRarity:(behavior && behavior.gearRarity) || '一般',
      behavior:behavior || {},
      grenade:null, meds:[], hasRPG:false, rpgAmmo:0, melee:{ id:'6kh2', rarity:'一般' }
    }, extra || {});
  }
  const B = {
    rifle:{ preferred:16, support:12, cover:true, advance:1.4, hitBase:.62 },
    leader:{ preferred:18, support:12, cover:true, advance:1.35, hitBase:.70 },
    guard:{ preferred:10, support:9, cover:true, advance:1.45, hitBase:.66 },
    medic:{ preferred:15, support:10, cover:true, advance:1.25, hitBase:.64, medic:true },
    support:{ preferred:22, support:14, cover:true, advance:1.25, hitBase:.68 },
    recon:{ preferred:32, support:34, cover:true, advance:1.35, hitBase:.68, recon:true },
    sniper:{ preferred:42, support:30, cover:true, advance:1.1, hitBase:.74 }
  };
  function behavior(base, gearRarity, extra){
    return Object.assign({}, base, { gearRarity:gearRarity || '一般' }, extra || {});
  }

  const GROUPS = {
    factory_king: [
      member('leader','鐵匠','leader',95,gun('rpk16','精品','5.45_bp',3),gun('mp443','一般','9x19_ap63',2),'zsh12m','zhuk6a',behavior(B.leader,'精品'),{ grenade:{id:'rgd5',rarity:'一般',count:1}, meds:[{id:'ai2',rarity:'一般',count:1}] }),
      member('rifle','AK-74M 護衛','rifle',91.5,gun('ak74m','一般','5.45_bt',3),gun('pm','一般','9x18_ps',1),'sssh94','6b232',behavior(B.rifle,'一般'),{ routeId:'branch' }),
      member('guard','Saiga-12 護衛','guard',98,gun('aks74u','一般','5.45_bt',3),gun('saiga12','庫存','12ga_express',3),'ssh68','6b23',behavior(B.guard,'庫存'))
    ],
    lab_queen: [
      member('leader','醫師','medic',95,gun('asval','精品','9x39_spp',3),gun('pb','一般','9x18_pmm',2),'zsh12m','zhuk3',behavior(B.medic,'精品'),{ routeId:'branch', meds:[{id:'ifak',rarity:'一般',count:1},{id:'bandage',rarity:'一般',count:2}] }),
      member('rifle','AK-105 護衛','rifle',91,gun('ak105','庫存','5.45_bt',3),gun('pm','一般','9x18_ps',1),'sssh94','6b232',behavior(B.rifle,'庫存'),{ meds:[{id:'bandage',rarity:'一般',count:1}] }),
      member('assault','SR-3M 護衛','guard',98,gun('sr3m','精品','9x39_pab9',3),null,'zsh12m','6b232',behavior(Object.assign({},B.guard,{preferred:8,support:10}),'精品'))
    ],
    road_tyrant: [
      member('leader','鉗子','leader',95,gun('ak103','精品','7.62_bp',3),gun('aps','庫存','9x18_pmm',2),'zsh12m','redutm',behavior(B.leader,'精品'),{ grenade:{id:'rgd5',rarity:'一般',count:2}, meds:[{id:'bandage',rarity:'一般',count:2}] }),
      member('rifle','AKM 車隊成員','rifle',90,gun('akm','一般','7.62_ps',3),gun('pm','一般','9x18_ps',1),'sssh94','6b23',behavior(B.rifle,'一般')),
      member('support','RPD 車隊成員','support',99,gun('rpd','庫存','7.62_ps',3),null,'6b47m','6b232',behavior(B.support,'庫存')),
      member('guard','MP-155 車隊成員','guard',93.5,gun('akmn','一般','7.62_ps',3),gun('mp155','一般','12ga_7mm',3),'ssh68','6b23',behavior(B.guard,'一般'))
    ],
    swamp_hydra: [
      member('leader','蝮蛇','sniper',95,gun('svd','精品','7.62x54_bt',4),gun('pb','一般','9x18_pmm',2),'ssh68','zhuk3',behavior(B.sniper,'精品'),{ meds:[{id:'ai2',rarity:'一般',count:1}] }),
      member('observer','觀察員','recon',82,gun('aks74un','庫存','5.45_bt',3),gun('pm','一般','9x18_ps',1),'sssh94','6b23',behavior(B.recon,'庫存'),{ meds:[{id:'bandage',rarity:'一般',count:1}] })
    ],
    core_omega: [
      member('leader','熔爐','leader',95,gun('pkp','精品','7.62x54_bt',3),gun('mp443','庫存','9x19_pst',2),'altyn','6b45',behavior(B.leader,'精品'),{ grenade:{id:'rgn',rarity:'精品',count:1}, meds:[{id:'ifak',rarity:'一般',count:1}] }),
      member('support','RPK-16 壓制手','support',91,gun('rpk16','精品','5.45_bp',3),null,'zsh12m','zhuk6a',behavior(B.support,'精品')),
      member('rifle','AK-12 步槍手','rifle',97.5,gun('ak12','精品','5.45_bp',3),gun('mp443','一般','9x19_ap63',1),'zsh12m','6b232',behavior(B.rifle,'精品')),
      member('sniper','SVD 射手','sniper',82,gun('svd','庫存','7.62x54_ps',4),gun('pb','一般','9x18_pmm',1),'sssh94','zhuk3',behavior(B.sniper,'庫存')),
      member('guard','MP-155 近衛','guard',99,gun('ak105','庫存','5.45_bt',3),gun('mp155','庫存','12ga_express',3),'zsh12m','6b23',behavior(B.guard,'庫存'))
    ]
  };

  const II_WEAPON = {
    'factory_king|rifle':'ak12', 'lab_queen|rifle':'ak12',
    'road_tyrant|rifle':'ak103', 'swamp_hydra|observer':'ak105',
    'core_omega|sniper':'sv98'
  };
  const II_AMMO = {
    '5.45':'5.45_7n39', '7.62':'7.62_ma', '7.62x54':'7.62x54_bs',
    '9x39':'9x39_sp6', '9x18':'9x18_sp7', '9x19':'9x19_cci', '12ga':'12ga_magnum'
  };
  function tier2Member(source){
    const m = JSON.parse(JSON.stringify(source));
    const def = WEAPONS[m.primary.id];
    const iiId = II_WEAPON[(GROUPS._current || '') + '|' + m.id];
    if(iiId && WEAPONS[iiId]) m.primary.id = iiId;
    const cal = WEAPONS[m.primary.id].cal;
    if(II_AMMO[cal]) m.primary.ammo = II_AMMO[cal];
    m.primary.rarity = '傳奇';
    m.primary.mags = Math.min(5, m.primary.mags + 1);
    if(m.secondary){
      m.secondary.rarity = '傳奇';
      const secondaryCal = WEAPONS[m.secondary.id].cal;
      if(II_AMMO[secondaryCal]) m.secondary.ammo = II_AMMO[secondaryCal];
    }
    m.helmetRarity = '傳奇'; m.bodyRarity = '傳奇';
    m.behavior.hitBase = Math.min(.88, m.behavior.hitBase + .06);
    m.behavior.preferred = Math.max(3, m.behavior.preferred - 1.5);
    m.worldX += (m.id === 'observer' || m.id === 'sniper') ? -3 : 1.5;
    return m;
  }

  window.BOSS_SQUAD_DATA = {};
  Object.keys(GROUPS).forEach(function(bid){
    GROUPS._current = bid;
    const one = GROUPS[bid];
    window.BOSS_SQUAD_DATA[bid] = { members:one };
    window.BOSS_SQUAD_DATA[bid + '_ii'] = { members:one.map(tier2Member) };
  });
  delete GROUPS._current;
})();
