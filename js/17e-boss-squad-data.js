'use strict';

/* 真人 Boss 編組：人物、裝備大類、初始站位與行為資料。
   I／II 階保留各自的人員與裝備梯度，不再把整隊統一為傳奇；戰後掉落品級另行隨機。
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
      rarity:(behavior && behavior.gearRarity) || '一般',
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
    /* 裝備跟隨原版解鎖鏈：每場戰鬥使用當時可建立的編組，並讓原版 Boss 掉落真正由場上人物攜帶。 */
    factory_king: [
      member('leader','鐵匠','leader',95,gun('rpk16','精品','5.45_bp',3),gun('mp443','一般','9x19_ap63',2),'sssh94','6b23',behavior(B.leader,'精品'),{ grenade:{id:'rgd5',rarity:'一般',count:1}, meds:[{id:'ai2',rarity:'一般',count:1}] }),
      member('rifle','謝廖沙','sniper',91.5,gun('svd','一般','7.62x54_ps',3),gun('pm','一般','9x18_ps',1),'ssh68','6b231',behavior(B.sniper,'一般'),{ routeId:'branch' }),
      member('guard','果科夫','guard',98,gun('aks74u','一般','5.45_bt',3),gun('saiga12','庫存','12ga_express',3),'sssh94','6b23',behavior(B.guard,'庫存'))
    ],
    lab_queen: [
      member('leader','醫師','medic',95,gun('asval','精品','9x39_spp',3),gun('pb','一般','9x18_pmm',2),'zsh12m','6b232',behavior(B.medic,'精品'),{ routeId:'branch', meds:[{id:'ifak',rarity:'一般',count:1},{id:'bandage',rarity:'一般',count:2}] }),
      member('rifle','瓦西里','support',91,gun('rpk16','庫存','5.45_bt',3),gun('pm','一般','9x18_ps',1),'6b47m','6b232',behavior(B.support,'庫存'),{ meds:[{id:'bandage',rarity:'一般',count:1}] }),
      member('assault','格里沙','guard',98,gun('sr3m','精品','9x39_pab9',3),null,'sssh94','6b231',behavior(Object.assign({},B.guard,{preferred:8,support:10}),'精品'))
    ],
    road_tyrant: [
      member('leader','鉗子','leader',95,gun('pkp','精品','7.62x54_bt',3),gun('aps','庫存','9x18_pmm',2),'maska','redutm',behavior(B.leader,'精品'),{ shoes:'belleville', grenade:{id:'rgd5',rarity:'一般',count:2}, meds:[{id:'bandage',rarity:'一般',count:2}] }),
      member('rifle','維佳','sniper',90,gun('svd','一般','7.62x54_ps',3),gun('pm','一般','9x18_ps',1),'sssh94','zhuk6a',behavior(B.sniper,'一般')),
      member('support','科斯佳','support',99,gun('rpk16','庫存','5.45_bt',3),null,'6b47m','6b232',behavior(B.support,'庫存'),{routeId:'branch'}),
      /* Zhuk-3 是公路拾荒護衛的拼湊裝備；不再分給醫療兵或狙擊手。 */
      member('guard','伊戈爾','guard',93.5,gun('akmn','一般','7.62_ps',3),gun('mp155','一般','12ga_7mm',3),'ssh68','zhuk3',behavior(B.guard,'一般'))
    ],
    swamp_hydra: [
      member('leader','蝮蛇','sniper',95,gun('svd','精品','7.62x54_bt',4),gun('pb','一般','9x18_pmm',2),'altyn','zhuk6a',behavior(B.sniper,'精品'),{ meds:[{id:'ai2',rarity:'一般',count:1}] }),
      member('observer','奧列格','recon',82,gun('pkp','庫存','7.62x54_ps',3),gun('pm','一般','9x18_ps',1),'maska','redutm',behavior(B.recon,'庫存'),{ routeId:'branch', meds:[{id:'bandage',rarity:'一般',count:1}] })
    ],
    core_omega: [
      member('leader','熔爐','leader',95,gun('pkp','精品','7.62x54_bt',3),gun('mp443','庫存','9x19_pst',2),'altyn','6b45',behavior(B.leader,'精品'),{ shoes:'belleville', grenade:{id:'rgn',rarity:'精品',count:1}, meds:[{id:'ifak',rarity:'一般',count:1}] }),
      member('support','尼基塔','support',91,gun('pkm','精品','7.62x54_bt',3),null,'maska','defender2',behavior(B.support,'精品')),
      member('rifle','丹尼斯','rifle',97.5,gun('ash12','精品','12.7_ps12b',3),gun('mp443','一般','9x19_ap63',1),'maska','zhuk6a',behavior(B.rifle,'精品')),
      member('sniper','斯捷潘','sniper',82,gun('svd','庫存','7.62x54_ps',4),gun('pb','一般','9x18_pmm',1),'altyn','redutm',behavior(B.sniper,'庫存'),{routeId:'branch'}),
      member('guard','阿爾喬姆','guard',99,gun('ak105','庫存','5.45_bt',3),gun('mp155','庫存','12ga_express',3),'maska','6b23',behavior(B.guard,'庫存'))
    ]
  };

  const II_EXTRA = {
    factory_king:[
      member('misha','米沙','guard',96.5,gun('ak105','精品','5.45_bt',3),gun('mp155','庫存','12ga_express',2),'altyn','redutm',behavior(Object.assign({},B.guard,{flank:true}),'精品'),{routeId:'branch'})
    ],
    lab_queen:[
      member('dima','季馬','guard',96.5,gun('sr3m','精品','9x39_pab9',3),null,'altyn','6b45',behavior(Object.assign({},B.guard,{flank:true}),'精品'),{routeId:'branch'})
    ],
    road_tyrant:[
      member('pavel','帕維爾','support',96.5,gun('rpd','精品','7.62_ps',3),null,'maska','6b45',behavior(Object.assign({},B.support,{flank:true}),'精品'),{routeId:'branch'})
    ],
    swamp_hydra:[
      member('alyosha','阿廖沙','recon',88,gun('ak105','精品','5.45_bt',3),gun('pm','一般','9x18_ps',1),'altyn','redutm',behavior(Object.assign({},B.recon,{flank:true}),'精品'),{routeId:'branch',meds:[{id:'bandage',rarity:'一般',count:1}]})
    ],
    core_omega:[
      member('gleb','格列布','guard',96.5,gun('ak105','精品','5.45_bt',3),gun('mp155','庫存','12ga_express',2),'maska','6b45',behavior(Object.assign({},B.guard,{flank:true}),'精品'),{routeId:'branch'})
    ]
  };

  /* II 階提升裝備品級與防護型號，但不替換各編組的標誌性武器。 */
  const II_GEAR = {
    'factory_king|leader':{helmet:'altyn',body:'redutm'},'factory_king|guard':{helmet:'maska'},
    'lab_queen|leader':{helmet:'altyn',body:'6b45'},'lab_queen|assault':{helmet:'maska'},
    'road_tyrant|leader':{body:'6b45'},'road_tyrant|support':{body:'6b45'},
    'swamp_hydra|leader':{body:'defender2'},'swamp_hydra|observer':{body:'6b45'}
  };
  const II_AMMO = {
    '5.45x39':'5.45_bp', '7.62x39':'7.62_bp', '7.62x54':'7.62x54_bt',
    '9x39':'9x39_spp', '9x18':'9x18_psv', '9x19':'9x19_pso', '12x70':'12ga_express'
  };
  function tier2Rarity(rarity){
    const order=['破舊','一般','庫存','精品'];
    if(rarity==='傳奇'||rarity==='具名')return '精品';
    const index=order.indexOf(rarity);
    return index<0?'一般':order[Math.min(order.length-1,index+1)];
  }
  function tier2Member(source){
    const m = JSON.parse(JSON.stringify(source));
    const gear = II_GEAR[(GROUPS._current || '') + '|' + m.id];
    if(gear){if(gear.helmet)m.helmet=gear.helmet;if(gear.body)m.body=gear.body;if(gear.shoes)m.shoes=gear.shoes;}
    const cal = WEAPONS[m.primary.id].cal;
    if(II_AMMO[cal]) m.primary.ammo = II_AMMO[cal];
    m.primary.rarity = tier2Rarity(m.primary.rarity);
    m.primary.mags = Math.min(5, m.primary.mags + 1);
    if(m.secondary){
      m.secondary.rarity = tier2Rarity(m.secondary.rarity);
      const secondaryCal = WEAPONS[m.secondary.id].cal;
      if(II_AMMO[secondaryCal]) m.secondary.ammo = II_AMMO[secondaryCal];
    }
    m.helmetRarity = tier2Rarity(m.helmetRarity); m.bodyRarity = tier2Rarity(m.bodyRarity); m.rarity = tier2Rarity(m.rarity);
    if(m.shoes)m.shoesRarity = tier2Rarity(m.shoesRarity);
    m.behavior.gearRarity = m.rarity;
    m.behavior.hitBase = Math.min(.88, m.behavior.hitBase + .06);
    m.behavior.preferred = Math.max(3, m.behavior.preferred - 1.5);
    m.behavior.advance = (m.behavior.advance || 1.4) * 1.12;
    if(['guard','rifle','assault','support'].indexOf(m.role)>=0)m.behavior.flank = true;
    m.worldX += (m.id === 'observer' || m.id === 'sniper') ? -3 : 1.5;
    return m;
  }

  window.BOSS_SQUAD_DATA = {};
  Object.keys(GROUPS).forEach(function(bid){
    GROUPS._current = bid;
    const one = GROUPS[bid];
    window.BOSS_SQUAD_DATA[bid] = { members:one };
    window.BOSS_SQUAD_DATA[bid + '_ii'] = { members:one.map(tier2Member).concat((II_EXTRA[bid]||[]).map(tier2Member)) };
  });
  delete GROUPS._current;
})();
