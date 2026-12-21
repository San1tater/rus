
'use strict';

const VEHICLES = {
  /* ---------- BTR 線 ---------- */
  btr80: {
    id:'btr80', name:'BTR-80', tier:1, line:'btr',
    weapon:'14.5mm KPVT + 7.62mm PKT', weaponSpecial:'無',
    armorGrid:['10/10/7','10/10/10','—'],
    speedFwd:80, speedRev:20, speedRoad:80, speedOffroad:'40-50',
    supportDuration:30, next:['btr80a','bmp1','t80'],
    researchCost:null
  },
  btr80a: {
    id:'btr80a', name:'BTR-80A', tier:2, line:'btr',
    weapon:'30mm 2A72 + 7.62mm PKT', weaponSpecial:'無',
    armorGrid:['10/10/7','23/10/10','—'],
    speedFwd:87, speedRev:20, speedRoad:87, speedOffroad:'40-50',
    supportDuration:35, next:['btr82'],
    researchCost:{ ammoCal:'5.45x39', ammoCount:2000, liquor:200, exp:1000 }
  },
  btr82: {
    id:'btr82', name:'BTR-82', tier:3, line:'btr',
    weapon:'14.5mm KPVT + 7.62mm PKT', weaponSpecial:'無',
    armorGrid:['10/10/7','10/10/10','—'],
    speedFwd:100, speedRev:20, speedRoad:100, speedOffroad:'50-60',
    supportDuration:35, next:['btr82a'],
    researchCost:{ ammoCal:'7.62x54', ammoCount:1500, liquor:300, exp:2000 }
  },
  btr82a: {
    id:'btr82a', name:'BTR-82A', tier:4, line:'btr',
    weapon:'30mm 2A72 + 7.62mm PKT', weaponSpecial:'無',
    armorGrid:['15/10/7','23/10/10','—'],
    speedFwd:100, speedRev:20, speedRoad:100, speedOffroad:'50-60',
    supportDuration:40, next:['btr90'],
    researchCost:{ ammoCal:'7.62x54', ammoCount:2500, liquor:800, exp:5000 }
  },
  btr90: {
    id:'btr90', name:'BTR-90', tier:5, line:'btr',
    weapon:'30mm 2A42 + 7.62mm PKT + ATGM', weaponSpecial:'9M113 競賽',
    armorGrid:['30/15/10','30/15/10','—'],
    speedFwd:100, speedRev:20, speedRoad:100, speedOffroad:'50-60',
    supportDuration:45, next:[],
    researchCost:{ ammoCal:'12.7x108', ammoCount:1500, liquor:1500, exp:12000 }
  },
  /* ---------- T-80 線 ---------- */
  t80: {
    id:'t80', name:'T-80', tier:2, line:'t80',
    weapon:'125mm 2A46 + 7.62mm PKT + 12.7mm NSVT', weaponSpecial:'無',
    armorGrid:['450/80/60','500/200/80','—'],
    speedFwd:70, speedRev:11, speedRoad:70, speedOffroad:48,
    supportDuration:40, next:['t80b'],
    researchCost:{ ammoCal:'9x39', ammoCount:3000, liquor:1000, exp:5000 }
  },
  t80b: {
    id:'t80b', name:'T-80B', tier:3, line:'t80',
    weapon:'125mm 2A46 + 7.62mm PKT + 12.7mm NSVT', weaponSpecial:'無',
    armorGrid:['480/80/60','500/200/80','—'],
    speedFwd:78, speedRev:11, speedRoad:78, speedOffroad:48,
    supportDuration:42, next:['t80bv'],
    researchCost:{ ammoCal:'7.62x54', ammoCount:3000, liquor:1200, exp:7000 }
  },
  t80bv: {
    id:'t80bv', name:'T-80BV', tier:4, line:'t80',
    weapon:'125mm 2A46 + 7.62mm PKT + 12.7mm NSVT', weaponSpecial:'無',
    armorGrid:['480/80/60','500/200/80','接觸-1'],
    speedFwd:70, speedRev:11, speedRoad:70, speedOffroad:48,
    supportDuration:45, next:['t80u'],
    researchCost:{ ammoCal:'7.62x54', ammoCount:2500, liquor:1800, exp:9000 }
  },
  t80u: {
    id:'t80u', name:'T-80U', tier:5, line:'t80',
    weapon:'125mm 2A46M-1 + 7.62mm PKT + 12.7mm NSVT', weaponSpecial:'無',
    armorGrid:['500/80/60','600/250/80','接觸-5'],
    speedFwd:70, speedRev:11, speedRoad:70, speedOffroad:48,
    supportDuration:48, next:['t80uk','t80um'],
    researchCost:{ ammoCal:'7.62x54', ammoCount:3000, liquor:3000, exp:15000 }
  },
  t80uk: {
    id:'t80uk', name:'T-80UK', tier:6, line:'t80',
    weapon:'125mm 2A46M-1 + 7.62mm PKT + 12.7mm NSVT', weaponSpecial:'無',
    armorGrid:['500/80/60','600/250/80','接觸-5'],
    speedFwd:70, speedRev:11, speedRoad:70, speedOffroad:48,
    supportDuration:50, next:[],
    researchCost:{ ammoCal:'12.7x108', ammoCount:2000, liquor:4000, exp:20000 }
  },
  t80um: {
    id:'t80um', name:'T-80UM', tier:6, line:'t80',
    weapon:'125mm 2A46M-1 + 7.62mm PKT + 12.7mm NSVT', weaponSpecial:'無',
    armorGrid:['500/80/60','600/250/80','接觸-5'],
    speedFwd:70, speedRev:11, speedRoad:70, speedOffroad:48,
    supportDuration:52, next:[],
    researchCost:{ ammoCal:'12.7x108', ammoCount:2500, liquor:5000, exp:22000 }
  },
  /* ---------- BMP 線 ---------- */
  bmp1: {
    id:'bmp1', name:'BMP-1', tier:1, line:'bmp',
    weapon:'73mm 2A28 + 7.62mm PKT', weaponSpecial:'9M14 嬰兒',
    armorGrid:['19/16/6','23/19/13','—'],
    speedFwd:65, speedRev:10, speedRoad:65, speedOffroad:'45-50',
    supportDuration:30, next:['bmp1m'],
    researchCost:{ ammoCal:'5.45x39', ammoCount:1000, liquor:100, exp:500 }
  },
  bmp1m: {
    id:'bmp1m', name:'BMP-1M', tier:2, line:'bmp',
    weapon:'30mm 2A72 + 7.62mm PKT', weaponSpecial:'無',
    armorGrid:['19/16/6','23/19/13','—'],
    speedFwd:65, speedRev:10, speedRoad:65, speedOffroad:'45-50',
    supportDuration:32, next:['bmp2'],
    researchCost:{ ammoCal:'5.45x39', ammoCount:1500, liquor:150, exp:800 }
  },
  bmp2: {
    id:'bmp2', name:'BMP-2', tier:3, line:'bmp',
    weapon:'30mm 2A42 + 7.62mm PKT + ATGM', weaponSpecial:'9M113 競賽',
    armorGrid:['19/16/6','23/19/13','—'],
    speedFwd:65, speedRev:10, speedRoad:65, speedOffroad:'45-50',
    supportDuration:35, next:['bmp3'],
    researchCost:{ ammoCal:'7.62x54', ammoCount:2000, liquor:500, exp:3000 }
  },
  bmp3: {
    id:'bmp3', name:'BMP-3', tier:4, line:'bmp',
    weapon:'100mm 2A70 + 30mm 2A72 + 7.62mm PKT', weaponSpecial:'無',
    armorGrid:['60/43/30','50/40/30','—'],
    speedFwd:70, speedRev:20, speedRoad:70, speedOffroad:'45-50',
    supportDuration:40, next:['bmd4'],
    researchCost:{ ammoCal:'7.62x54', ammoCount:2500, liquor:2500, exp:12000 }
  },
  bmd4: {
    id:'bmd4', name:'BMD-4', tier:5, line:'bmp',
    weapon:'100mm 2A70 + 30mm 2A72 + 7.62mm PKT', weaponSpecial:'無',
    armorGrid:['40/30/20','23/20/15','—'],
    speedFwd:70, speedRev:20, speedRoad:70, speedOffroad:'45-50',
    supportDuration:48, next:['bmp3m'],
    researchCost:{ ammoCal:'7.62x54', ammoCount:3000, liquor:3000, exp:15000 }
  },
  /* ---------- BMP-3M：UTD-32 660hp；掛 Kaktus / 4S24 後戰鬥全重 22.0t
   （Army Recognition；Topwar 21t、wiki 22.2t，來源分歧）。
   ★ 仍可兩棲浮渡 —— Army Recognition 明載水中 10 km/h，需排水泵＋通氣管＋前浪板。
   先前自行推算的增重後重量與「喪失浮渡」說法與來源不符，已撤回。
   公路 70 km/h；越野 40-45 為工程估值。 ---------- */
  bmp3m: {
    id:'bmp3m', name:'BMP-3M', tier:6, line:'bmp',
    weapon:'100mm 2A70 + 30mm 2A72 + 7.62mm PKT', weaponSpecial:'無',
    armorGrid:['70/40/22','65/45/30','Kaktus'],
    speedFwd:70, speedRev:20, speedRoad:70, speedOffroad:'40-45',
    supportDuration:50, next:['bmp3a'],
    researchCost:{ ammoCal:'7.62x54', ammoCount:3500, liquor:3500, exp:18000 }
  },
  bmp3a: {
    id:'bmp3a', name:'BMP-3A', tier:7, line:'bmp',
    weapon:'100mm 2A70 + 30mm 2A72 + 7.62mm PKT', weaponSpecial:'Arena-E 主動防禦',
    armorGrid:['70/42/40','65/45/30','Arena-E'],
    speedFwd:70, speedRev:20, speedRoad:70, speedOffroad:'45-50',
    supportDuration:42, next:[],
    researchCost:{ ammoCal:'7.62x54', ammoCount:4000, liquor:4000, exp:22000 }
  }
};

const VEHICLE_LOADOUT = {
  btr80:{kpvt:{belts:10,perBelt:50},pkt:{belts:8,perBelt:250}},
  btr80a:{'2a72':{belts:5,perBelt:100},pkt:{belts:8,perBelt:250}},
  btr82:{kpvt:{belts:10,perBelt:50},pkt:{belts:8,perBelt:250}},
  btr82a:{'2a72':{belts:5,perBelt:100},pkt:{belts:8,perBelt:250}},
  btr90:{'2a42':{belts:4,perBelt:100},pkt:{belts:6,perBelt:250},atgm:{rounds:2,ammoId:'9m113'}},
  bmp1:{'2a28':{rounds:40},pkt:{belts:8,perBelt:250},atgm:{rounds:1,ammoId:'9m14'}},
  bmp1m:{'2a72':{belts:5,perBelt:100},pkt:{belts:8,perBelt:250}},
  bmp2:{'2a42':{belts:5,perBelt:100},pkt:{belts:8,perBelt:250},atgm:{rounds:3,ammoId:'9m113'}},
  bmp3:{'2a70':{rounds:40},'2a72':{belts:5,perBelt:100},pkt:{belts:8,perBelt:250}},
  bmd4:{'2a70':{rounds:40},'2a72':{belts:5,perBelt:100},pkt:{belts:8,perBelt:250}},
  bmp3m:{'2a70':{rounds:40},'2a72':{belts:5,perBelt:100},pkt:{belts:8,perBelt:250}},
  bmp3a: {'2a70':{rounds:40},'2a72':{belts:5,perBelt:100},pkt:{belts:8,perBelt:250}},
  t80:{'2a46':{rounds:40},pkt:{belts:4,perBelt:250},nsvt:{belts:3,perBelt:100}},
  t80b:{'2a46':{rounds:40},pkt:{belts:4,perBelt:250},nsvt:{belts:3,perBelt:100}},
  t80bv:{'2a46':{rounds:40},pkt:{belts:4,perBelt:250},nsvt:{belts:3,perBelt:100}},
  t80u:{'2a46m1':{rounds:40},pkt:{belts:4,perBelt:250},nsvt:{belts:3,perBelt:100}},
  t80uk:{'2a46m1':{rounds:40},pkt:{belts:4,perBelt:250},nsvt:{belts:3,perBelt:100}},
  t80um:{'2a46m1':{rounds:40},pkt:{belts:4,perBelt:250},nsvt:{belts:3,perBelt:100}}
};

const VEHICLE_BELT_COST = { pkt:375, nsvt:300, kpvt:250, '2a42':1000, '2a72':800, '2a28':40, '2a70':80, '2a46':150, '2a46m1':150, '9m14':400, '9m113':400 };
const VEHICLE_BELT_ROUNDS = { pkt:250, nsvt:100, kpvt:50, '2a42':100, '2a72':100 };

const CARRIER_CAPACITY = {
  btr80:7, btr80a:7, btr82:7, btr82a:7, btr90:7,
  t80:0, t80b:0, t80bv:0, t80u:0, t80uk:0, t80um:0,
  bmp1:8, bmp1m:8, bmp2:7, bmp3:7, bmd4:5, bmp3m:7
,
  bmp3a: 7};
window.CARRIER_CAPACITY = CARRIER_CAPACITY;

const CREW_ROLES = ['commander','gunner','driver'];
const CREW_LABELS = { commander:'車長', gunner:'炮手', driver:'駕駛' };

const VEHICLE_RANGE_M = {
  kpvt:200, pkt:200, nsvt:200,
  '2a42':300, '2a72':300, '2a28':400, '2a70':400,
  '2a46':400, '2a46m1':400,
  atgm:500, rpg:150
};

/* 載具武器實際口徑（mm）：只供幾何、穿孔與結構受載使用，不改變傷害公式。 */
const VEHICLE_WEAPON_CALIBER_MM = {
  pkt:7.62,nsvt:12.7,kpvt:14.5,'2a42':30,'2a72':30,
  '2a28':73,'2a70':100,'2a46':125,'2a46m1':125,atgm:120
};

/* 載具彈藥傷害值：與玩家彈藥同一套換算式（全遊戲單一體系，見 02-data-items.js 頂部說明）。
   定義：傷害值＝該彈種命中目標時的總毀傷量，只描述彈藥本身（不含稀有度乘子；
   載具彈藥在戰鬥層統一視為傳奇檔，那是戰鬥層的事）。
   D = K·√E_eff，K = 1394；E_eff：非裝藥 = ½mv²（彈頭整重）／裝藥 = TNT當量×4.184×0.15／聚能 = 戰鬥部裝藥×4.184×0.07。
   本表數值全部由該式算出（各彈種的彈重／初速／裝藥量見下方逐項註解）：
     非裝藥：PKT 7.62×54R gzh 9.4g/855 → 82；T-46M gzh 9.9g/830 → 81；NSVT 12.7×108 B-32 48.3g/840 → 182；
             BZT-44M 48.3g/850 → 184；KPVT 14.5×114 КПС-190 250g/950 → 468；KPVT 高爆曳光 250g/970 → 478；
             30mm 3UBR6 400g/970 → 605；3UBR8 440g/1120 → 732；125mm 3BM42 3.4kg/1500 → 2726。
     裝藥：30mm 3UOF8 裝藥 49g → 244；73mm OG-15VM1 1.05kg → 1132；100mm 3UOF17 1.69kg → 1436；125mm 3OF26（當量 4.85kg）→ 2432。
     聚能：73mm PG-15V 0.9kg → 716；100mm 3UOF4 1.6kg → 806；125mm 3BK29 2.0kg → 1067。
   階梯核對（單調）：9×18 < 9×19 < 5.45×39 < 7.62×39 < 7.62×54R < 9×39 < 12.7×108(182) < 14.5×114(468)
             < 30mm AP(605) < 73mm HE(1132) < 100mm HE(1436) < 125mm HE(2432) < 125mm APFSDS(2726)；
             RPG：PG-18 605 < PG-22 819 < PG-26 924 < PG-7V1 1141 < PG-27V 1353。 */
const VEHICLE_WEAPON_STATS = {
/* 需求整理三：載具武器傷害 + penMM */

  /* 机枪（皆按「非裝藥」統一式：彈頭整重＋槍口初速） */
  /* 同軸 PKT ＝ 7.62×54R gzh：9.4g／855m/s ＝ 3.44kJ → 82；
     T-46M gzh（穿甲版）9.9g／830m/s ＝ 3.41kJ → 81。兩者能量相近，差異表現在穿深
     （PKT 12mm RHA、T-46M 9mm RHA，現實等效）。 */
  pkt:       { dmg: 82,   penMM: 12 },
  pkt_t46m:  { dmg: 81,   penMM: 9 },
  /* 車載 NSVT ＝ 12.7×108：B-32 48.3g／840m/s ＝ 17.0kJ → 182；
     BZT-44M（曳光燃燒）48.3g／850m/s ＝ 17.4kJ → 184。
     穿深是現實 RHA 等效：B-32 約 20mm、BZT-44M 約 18mm。 */
  nsvt:      { dmg: 182,  penMM: 20 },
  nsvt_md:   { dmg: 184,  penMM: 18 },
  /* 車頂 KPVT ＝ 14.5×114（КПВТМД／КПС-190）：250g／950m/s ＝ 112.8kJ → 468；
     高爆曳光型 250g／970m/s ＝ 117.6kJ → 478。
     註：B-32 的彈頭整重是 48.3g（動能 16~18kJ），不是 6.2g —— 6.2g 只是彈芯質量，
     用彈芯算動能會把 12.7×108 低估一個數量級。穿深 32mm 為 КПС-190 的現實 RHA 等效。 */
  kpvt:      { dmg: 468,  penMM: 32 },
  kpvt_mdz:  { dmg: 478,  penMM: 4 },
  /* 30×152：3UBR6 穿甲 400g／970m/s ＝ 188kJ → 605；3UBR8 穿燃 440g／1120m/s ＝ 276kJ → 732；
     3UOF8 高爆（裝藥族）裝藥僅 49g → 244。 */
  '30mm_ap':   { dmg: 605, penMM: 40 },
  '30mm_apds': { dmg: 732, penMM: 65 },
  '30mm_hef':  { dmg: 244, penMM: 4 },
  /* 2A28 73mm */
  /* 73mm：PG-15V 聚能（戰鬥部 0.9kg → 716，穿深 300mm）；OG-15VM1 高爆（裝藥族，TNT 當量 1.05kg → 1132）。 */  '2a28_heat': { dmg: 716, penMM: 300 },
  '2a28_he':   { dmg: 1132, penMM: 20 },
  /* 2A70 100mm：3UOF4 聚能（戰鬥部 1.6kg → 806，穿深 500mm）；3UOF17 高爆（裝藥族，TNT 當量 1.69kg → 1436）。 */
  '2a70_heat': { dmg: 806, penMM: 500 },
  '2a70_he':   { dmg: 1436, penMM: 25 },
  /* 2A46 125mm：3BM42 穿甲（3.4kg／1500m/s ＝ 3825kJ → 2726，穿深 470mm）；
     3BK29 熱壓（戰鬥部 2.0kg → 902，穿深 650mm）；3OF26 高爆（A-IX-2 3.148kg ≈ TNT 當量 4.85kg → 2432）。 */
  '2a46_apfsds': { dmg: 2726,  penMM: 470 },
  '2a46_heat':   { dmg: 1067, penMM: 650 },
  '2a46_he':     { dmg: 2432, penMM: 30 },
};

/* rev-7part: 載具 7 部位裝甲 RHA 等效（不含 ERA，ERA 額外加成見 ERA_TYPES）
 * 部位：hullUpperFront / hullLowerFront / hullSide / hullRear / turretFront / turretSide / turretRear
 * baseKE = 對動能彈等效（mm RHA），baseHEAT = 對化學能彈等效
 * era = 掛載的 ERA 型號（null 表示無），加成查 ERA_TYPES */
const VEHICLE_ARMOR_LAYOUT = {
  /* ═══ BTR 系列（輪式，純鋼） ═══ */
  btr80: {
    hullUpperFront:{baseKE:20,baseHEAT:20,era:null}, hullLowerFront:{baseKE:12,baseHEAT:12,era:null},
    hullSide:{baseKE:12,baseHEAT:12,era:null},       hullRear:{baseKE:10,baseHEAT:10,era:null},
    turretFront:{baseKE:12,baseHEAT:12,era:null},    turretSide:{baseKE:8,baseHEAT:8,era:null},    turretRear:{baseKE:8,baseHEAT:8,era:null}
  },
  btr80a: {
    hullUpperFront:{baseKE:20,baseHEAT:20,era:null}, hullLowerFront:{baseKE:12,baseHEAT:12,era:null},
    hullSide:{baseKE:12,baseHEAT:12,era:null},       hullRear:{baseKE:10,baseHEAT:10,era:null},
    turretFront:{baseKE:14,baseHEAT:14,era:null},    turretSide:{baseKE:10,baseHEAT:10,era:null},  turretRear:{baseKE:8,baseHEAT:8,era:null}
  },
  btr82: {
    hullUpperFront:{baseKE:22,baseHEAT:22,era:null}, hullLowerFront:{baseKE:13,baseHEAT:13,era:null},
    hullSide:{baseKE:13,baseHEAT:13,era:null},       hullRear:{baseKE:11,baseHEAT:11,era:null},
    turretFront:{baseKE:15,baseHEAT:15,era:null},    turretSide:{baseKE:10,baseHEAT:10,era:null},  turretRear:{baseKE:9,baseHEAT:9,era:null}
  },
  btr82a: {
    hullUpperFront:{baseKE:22,baseHEAT:22,era:null}, hullLowerFront:{baseKE:13,baseHEAT:13,era:null},
    hullSide:{baseKE:13,baseHEAT:13,era:null},       hullRear:{baseKE:11,baseHEAT:11,era:null},
    turretFront:{baseKE:15,baseHEAT:15,era:null},    turretSide:{baseKE:10,baseHEAT:10,era:null},  turretRear:{baseKE:9,baseHEAT:9,era:null}
  },
  btr90: {
    hullUpperFront:{baseKE:33,baseHEAT:33,era:null}, hullLowerFront:{baseKE:20,baseHEAT:20,era:null},
    hullSide:{baseKE:16,baseHEAT:16,era:null},       hullRear:{baseKE:12,baseHEAT:12,era:null},
    turretFront:{baseKE:35,baseHEAT:35,era:null},    turretSide:{baseKE:25,baseHEAT:25,era:null},  turretRear:{baseKE:20,baseHEAT:20,era:null}
  },
  /* ═══ BMP 系列（履帶步戰，純鋼） ═══ */
  bmp1: {
    hullUpperFront:{baseKE:28,baseHEAT:28,era:null}, hullLowerFront:{baseKE:17,baseHEAT:17,era:null},
    hullSide:{baseKE:20,baseHEAT:20,era:null},       hullRear:{baseKE:16,baseHEAT:16,era:null},
    turretFront:{baseKE:32,baseHEAT:32,era:null},    turretSide:{baseKE:22,baseHEAT:22,era:null},  turretRear:{baseKE:18,baseHEAT:18,era:null}
  },
  bmp1m: {
    hullUpperFront:{baseKE:28,baseHEAT:28,era:null}, hullLowerFront:{baseKE:17,baseHEAT:17,era:null},
    hullSide:{baseKE:20,baseHEAT:20,era:null},       hullRear:{baseKE:16,baseHEAT:16,era:null},
    turretFront:{baseKE:34,baseHEAT:34,era:null},    turretSide:{baseKE:24,baseHEAT:24,era:null},  turretRear:{baseKE:18,baseHEAT:18,era:null}
  },
  bmp2: {
    hullUpperFront:{baseKE:28,baseHEAT:28,era:null}, hullLowerFront:{baseKE:17,baseHEAT:17,era:null},
    hullSide:{baseKE:20,baseHEAT:20,era:null},       hullRear:{baseKE:16,baseHEAT:16,era:null},
    turretFront:{baseKE:32,baseHEAT:32,era:null},    turretSide:{baseKE:22,baseHEAT:22,era:null},  turretRear:{baseKE:18,baseHEAT:18,era:null}
  },
  bmp3: {
    hullUpperFront:{baseKE:70,baseHEAT:70,era:null}, hullLowerFront:{baseKE:42,baseHEAT:42,era:null},
    hullSide:{baseKE:40,baseHEAT:40,era:null},       hullRear:{baseKE:22,baseHEAT:22,era:null},
    turretFront:{baseKE:65,baseHEAT:65,era:null},    turretSide:{baseKE:45,baseHEAT:45,era:null},  turretRear:{baseKE:30,baseHEAT:30,era:null}
  },
  bmd4: {
    hullUpperFront:{baseKE:25,baseHEAT:25,era:null}, hullLowerFront:{baseKE:15,baseHEAT:15,era:null},
    hullSide:{baseKE:18,baseHEAT:18,era:null},       hullRear:{baseKE:14,baseHEAT:14,era:null},
    turretFront:{baseKE:38,baseHEAT:38,era:null},    turretSide:{baseKE:26,baseHEAT:26,era:null},  turretRear:{baseKE:20,baseHEAT:20,era:null}
  },
  /* BMP-3M：Kaktus / 4S24（全車約 150~200 塊，增重 4.2t）。
   base 維持 BMP-3 原值；era 提供 heat 500（模組獨立額定）+ ke 12（背板邊際）。
   eraCoverage = 該部位掛載覆蓋率：炮塔周邊 70%、車側 62%、正面合計 36%
   （首下 0.65 / 首上避開駕駛艙蓋·潛望鏡·航向機槍射界僅 0.14；
   按正面投影權重 32:24 加權回代 = 0.359）。車尾與炮塔尾為格柵，非爆反。 */
  bmp3m: {
    hullUpperFront:{baseKE:70,baseHEAT:70,era:'kaktus',eraCoverage:0.14}, hullLowerFront:{baseKE:42,baseHEAT:42,era:'kaktus',eraCoverage:0.65},
    hullSide:{baseKE:40,baseHEAT:40,era:'kaktus',eraCoverage:0.62},       hullRear:{baseKE:22,baseHEAT:22,era:null},
    turretFront:{baseKE:65,baseHEAT:65,era:'kaktus',eraCoverage:0.70},    turretSide:{baseKE:45,baseHEAT:45,era:'kaktus',eraCoverage:0.70},  turretRear:{baseKE:30,baseHEAT:30,era:null}
  },
  bmp3a: {
    hullUpperFront:{baseKE:70,baseHEAT:70,era:null}, hullLowerFront:{baseKE:42,baseHEAT:42,era:null},
    hullSide:{baseKE:40,baseHEAT:40,era:null},       hullRear:{baseKE:22,baseHEAT:22,era:null},
    turretFront:{baseKE:65,baseHEAT:65,era:null},    turretSide:{baseKE:45,baseHEAT:45,era:null},  turretRear:{baseKE:30,baseHEAT:30,era:null},
    /* Arena-E 雷達罩：薄殼，非裝甲板 */
    arenaRadar:{baseKE:8,baseHEAT:8,era:null}
  },
  /* ═══ T-80 系列（複合 + ERA） ═══ */
  t80: {
    hullUpperFront:{baseKE:425,baseHEAT:475,era:null}, hullLowerFront:{baseKE:90,baseHEAT:90,era:null},
    hullSide:{baseKE:80,baseHEAT:80,era:null},         hullRear:{baseKE:45,baseHEAT:45,era:null},
    turretFront:{baseKE:395,baseHEAT:475,era:null},    turretSide:{baseKE:175,baseHEAT:175,era:null},  turretRear:{baseKE:70,baseHEAT:70,era:null}
  },
  t80b: {
    hullUpperFront:{baseKE:425,baseHEAT:475,era:null}, hullLowerFront:{baseKE:90,baseHEAT:90,era:null},
    hullSide:{baseKE:80,baseHEAT:80,era:null},         hullRear:{baseKE:45,baseHEAT:45,era:null},
    turretFront:{baseKE:395,baseHEAT:475,era:null},    turretSide:{baseKE:175,baseHEAT:175,era:null},  turretRear:{baseKE:70,baseHEAT:70,era:null}
  },
  t80bv: {
    hullUpperFront:{baseKE:425,baseHEAT:475,era:'kontakt_1'}, hullLowerFront:{baseKE:90,baseHEAT:90,era:null},
    hullSide:{baseKE:80,baseHEAT:80,era:'kontakt_1'},         hullRear:{baseKE:45,baseHEAT:45,era:null},
    turretFront:{baseKE:395,baseHEAT:475,era:'kontakt_1'},    turretSide:{baseKE:175,baseHEAT:175,era:'kontakt_1'}, turretRear:{baseKE:70,baseHEAT:70,era:null}
  },
  t80u: {
    hullUpperFront:{baseKE:515,baseHEAT:575,era:'kontakt_5'}, hullLowerFront:{baseKE:90,baseHEAT:90,era:null},
    hullSide:{baseKE:80,baseHEAT:80,era:'kontakt_5_light'},   hullRear:{baseKE:45,baseHEAT:45,era:null},
    turretFront:{baseKE:510,baseHEAT:600,era:'kontakt_5'},    turretSide:{baseKE:210,baseHEAT:225,era:'kontakt_5'}, turretRear:{baseKE:70,baseHEAT:70,era:null}
  },
  t80uk: {
    hullUpperFront:{baseKE:515,baseHEAT:575,era:'kontakt_5'}, hullLowerFront:{baseKE:90,baseHEAT:90,era:null},
    hullSide:{baseKE:80,baseHEAT:80,era:'kontakt_5_light'},   hullRear:{baseKE:45,baseHEAT:45,era:null},
    turretFront:{baseKE:510,baseHEAT:600,era:'kontakt_5'},    turretSide:{baseKE:210,baseHEAT:225,era:'kontakt_5'}, turretRear:{baseKE:70,baseHEAT:70,era:null}
  },
  t80um: {
    hullUpperFront:{baseKE:515,baseHEAT:575,era:'kontakt_5'}, hullLowerFront:{baseKE:90,baseHEAT:90,era:null},
    hullSide:{baseKE:80,baseHEAT:80,era:'kontakt_5_light'},   hullRear:{baseKE:45,baseHEAT:45,era:null},
    turretFront:{baseKE:510,baseHEAT:600,era:'kontakt_5'},    turretSide:{baseKE:210,baseHEAT:225,era:'kontakt_5'}, turretRear:{baseKE:70,baseHEAT:70,era:null}
  }
};

/* rev-veh-length: 載具半車長（世界米），供投擲/濺射落點部位判定 */
const VEHICLE_HALF_LENGTH_WORLD = {
  btr80:3.85, btr80a:3.85, btr82:3.85, btr82a:3.85, btr90:3.82,
  bmp1:3.37, bmp1m:3.37, bmp2:3.36, bmp3:3.57, bmp3m:3.57,
  bmp3a: 3.57, bmd4:3.05,
  t80:3.5, t80b:3.7, t80bv:3.7, t80u:3.5, t80uk:3.5, t80um:3.5
};
window.getVehicleHalfLengthWorld = function(vid){
  return VEHICLE_HALF_LENGTH_WORLD[vid] || 3.6;
};

/* rev-veh-weapon-aim: 载具武器瞄準點 Y（米，相對目標腳底） */
const VEHICLE_WEAPON_AIM_Y = {
  pkt: 0.85, kpvt: 0.85, nsvt: 0.85,
  '2a42': 0.85, '2a72': 0.85, '2a28': 0.85, '2a70': 0.85,
  '2a46': 0.85, '2a46m1': 0.85,
  atgm: 0.85
};
window.getVehicleWeaponAimY = function(wid){
  return VEHICLE_WEAPON_AIM_Y[wid] || 0.85;
};

/* rev-veh-weapon-burst: 载具武器連發累積係數，按 (vid, wid) 分檔
 * 30mm 機炮：BMP-3/BMD-4 剛性連接 0.15；BMP-1M/BMP-2 0.20；BTR-90 0.25；BTR-80A/82A 遙控炮塔 0.30
 * 主炮（2a46/2a46m1/2a28/2a70）：單發，0
 * 機槍（pkt/kpvt/nsvt）：支架穩固，0.15 */
const VEHICLE_WEAPON_BURST = {
  btr80:  { kpvt: 0.15, pkt: 0.15 },
  btr80a: { '2a72': 0.30, pkt: 0.15 },
  btr82:  { kpvt: 0.15, pkt: 0.15 },
  btr82a: { '2a72': 0.30, pkt: 0.15 },
  btr90:  { '2a42': 0.25, pkt: 0.15 },
  bmp1:   { '2a28': 0, pkt: 0.15 },
  bmp1m:  { '2a72': 0.20, pkt: 0.15 },
  bmp2:   { '2a42': 0.20, pkt: 0.15 },
  bmp3:   { '2a70': 0, '2a72': 0.15, pkt: 0.15 },
  bmd4:   { '2a70': 0, '2a72': 0.15, pkt: 0.15 },
  bmp3m:  { '2a70': 0, '2a72': 0.15, pkt: 0.15 },
  bmp3a: { '2a70': 0, '2a72': 0.15, pkt: 0.15 },
  t80:    { '2a46': 0, pkt: 0.15 },
  t80b:   { '2a46': 0, pkt: 0.15 },
  t80bv:  { '2a46': 0, pkt: 0.15 },
  t80u:   { '2a46m1': 0, pkt: 0.15 },
  t80uk:  { '2a46m1': 0, pkt: 0.15 },
  t80um:  { '2a46m1': 0, pkt: 0.15 }
};
window.getVehicleWeaponBurst = function(vid, wid){
  var row = VEHICLE_WEAPON_BURST[vid];
  if(!row) return 0.15;
  return (typeof row[wid] === 'number') ? row[wid] : 0.15;
};

/* 載具基礎命中率（百分比） */
/* rev-fix-atgm-ammo: 導彈彈藥表（與 VEHICLE_MAIN_AMMO_POOL 平級）*/
/* 反裝甲導彈：傷害值模擬「命中目標的總毀傷能量」，不是單看彈藥本身。
   現實戰鬥部（烏克蘭國防部 2022 戰鬥部手冊 / Bulletpicker / Shephard）：
     9M14M 裝藥 2.2kg、聚能、穿透 400mm → 毀傷最小
     9M113 聚能戰鬥部 3.0kg、穿透 650mm
     9M117M1 串聯聚能 7.4kg、穿透 950mm → 能量大但主要作用在射流
     9M119M 聚能 800g ＋ OKFOL 主裝藥 2250g（帶破片）、穿透約 900mm → 對人員毀傷明顯
     9M120／9M114Φ 熱壓戰鬥部 7.4kg（TNT 當量 6kg）、穿透 950mm → 爆炸效應最大
   穿深取現實值；傷害值由統一換算式算出（聚能族：戰鬥部裝藥量 × 4.184 MJ/kg × 0.05，再套 D = K·√E_eff），
   與 RPG、聚能炮彈同一條式 —— 戰鬥部最小的不能反而傷害最高。 */
const VEHICLE_ATGM_AMMO = {
  '9m14':   { name:'9M14 嬰兒',    dmg:1119, penMM:400, speed:120, caliberMM:125, hrBonus:3,  guidanceMode:'radio', guidanceUpdateMs:500 },
  '9m113':  { name:'9M113 競賽',   dmg:1307, penMM:650, speed:200, caliberMM:120, hrBonus:8,  guidanceMode:'laser', guidanceUpdateMs:250 },
  '9m112':  { name:'9M112 眼鏡蛇', dmg:1687,  penMM:950, speed:350, caliberMM:125, isGL:true, hrBonus:5,  guidanceMode:'radio', guidanceUpdateMs:500 },
  '9m119m': { name:'9M119M 殷鋼',  dmg:1318,  penMM:900, speed:350, caliberMM:125, isGL:true, hrBonus:10, guidanceMode:'laser', guidanceUpdateMs:250 },
  '9m117m1':{ name:'9M117M1 阿爾坎', dmg:2052, penMM:950, speed:320, caliberMM:100, isGL:true, hrBonus:8,  guidanceMode:'laser', guidanceUpdateMs:250 }
};
/* rev-gl-atgm: 每車 GL-ATGM 硬上限（不做 UI 强制，供 _stOpenMainAmmoPicker 校驗） */
const GL_ATGM_MAX_CARRY = {
  t80b:  { '9m112': 6 },   t80bv:{ '9m112': 6 },
  t80u:  { '9m119m': 6 },  t80uk:{ '9m119m': 6 }, t80um:{ '9m119m': 6 },
  bmp3:  { '9m117m1': 8 },
  bmd4:  { '9m117m1': 4 },
  bmp3m: { '9m117m1': 8 },
  bmp3a: { '9m117m1': 8 }
};
/* rev-gl-atgm: GL-ATGM 按車型的裝填時間（ms）；主炮裝填查 MUZZLE_PROFILES[wid].pauseMs */
const GL_ATGM_RELOAD_MS = {
  t80b: 7500, t80bv: 7500,
  t80u: 7500, t80uk: 7500, t80um: 7500,
  bmp3: 15000,
  bmd4: 4000,
  bmp3m: 15000
,
  bmp3a: 15000};
/* rev-fix-features: 車輛特性開關，新車只加表不改邏輯 */
const VEHICLE_FEATURES = {
  t80uk: { ainet: true,  arena: false },
  t80um: { ainet: false, arena: true, arenaAmmo: 22 },
  bmp3a: { ainet: false, arena: true, arenaAmmo: 22 }
};
/* rev-fix-era: 爆炸反應裝甲等效（對 KE / HEAT） */
/* ===== rev-height-bands: 現實高度分段（公尺，離地） =====
   h1 = 最小離地間隙（車體底緣）→ 以下判定為履帶／輪組
   h2 = 首上／首下交界（車首折角）＝ 兩板延長線交點：
        h2 = h1 + (h3-h1) × tanθ上/(tanθ上+tanθ下)，θ 為與垂直面夾角（от вертикали）
        角度來源：BTR-80 60/48、BTR-90 64/45（圖量）、T-80 68/61、
                  BMP-1/2 80/57、BMP-3 75/55、BMD-4 75/45
   h3 = 車體頂甲板／炮塔座圈平面（BTR-80 1920、BTR-82 1950、BTR-90 2280、
        T-80 系 1470、BMP-1 1630、BMP-2 1680、BMP-3 1680、BMD-4 1480）
   h4 = 炮塔頂（不含車頂武器）；null = 無獨立車頂武器 → h4 = 全高，車頂段寬 0
   全高不存此表：執行期讀 VEHICLE_REAL_HEIGHTS（渲染縮放唯一真相源）。 */
const VEHICLE_HEIGHT_BANDS = {
btr80:  { h1:0.475, h2:1.355, h3:1.920, h4:null },
btr80a: { h1:0.475, h2:1.355, h3:1.920, h4:null },
btr82:  { h1:0.475, h2:1.374, h3:1.950, h4:null },
btr82a: { h1:0.475, h2:1.374, h3:1.950, h4:null },
btr90:  { h1:0.510, h2:1.700, h3:2.280, h4:2.980 },
t80:    { h1:0.450, h2:1.040, h3:1.470, h4:2.190 },
t80b:   { h1:0.450, h2:1.040, h3:1.470, h4:2.200 },
t80bv:  { h1:0.450, h2:1.040, h3:1.470, h4:2.200 },
t80u:   { h1:0.450, h2:1.040, h3:1.470, h4:2.200 },
t80uk:  { h1:0.450, h2:1.040, h3:1.470, h4:2.200 },
t80um:  { h1:0.450, h2:1.040, h3:1.470, h4:2.200 },
bmp1:   { h1:0.370, h2:1.361, h3:1.630, h4:1.920 },
bmp1m:  { h1:0.370, h2:1.361, h3:1.630, h4:null },
bmp2:   { h1:0.420, h2:1.411, h3:1.680, h4:2.250 },
bmp3:   { h1:0.450, h2:1.340, h3:1.680, h4:null },
bmp3m:  { h1:0.450, h2:1.340, h3:1.680, h4:null },
  bmp3a: { h1:0.450, h2:1.340, h3:1.680, h4:2.300 },
bmd4:   { h1:0.450, h2:1.262, h3:1.480, h4:null }
};
window.VEHICLE_HEIGHT_BANDS = VEHICLE_HEIGHT_BANDS;

/* ===== rev-internal-reach: 內部部件可達部位（依實車縱向佈局） =====
   代碼：LF 首下 / UF 首上 / HS 車側 / HR 車尾 / TF 炮塔正 / TS 炮塔側 / TR 炮塔尾
   空字串 = 該車無此部件（T-80 無載員艙）。
   履帶與車頂武器不在此表：由命中段直接決定，100% 只破壞自己。
   權重仍讀 _VEHICLE_INTERNAL_WEIGHTS，此表只做遮罩後歸一化。
   要點：BTR-80/82 車長在車體前部右側；BTR-80A/82A/BMP-1M 無人炮塔 → 炮手在車體；
         BTR-90 雙人炮塔（炮手左／車長右）；BMP-1/1M 車長在駕駛後方、引擎前置右側；
         BMP-3/3M 車尾有備彈與飛彈架、引擎後置地板下；BMD-4 彈藥集中吊籃。
   限制：高度帶不含縱向，車側帶無法區分前置／後置引擎。 */
/* rev-pen-chain: VEHICLE_INTERNAL_REACH 已廢 —— 該表把高度帶當縱向分區，
   後置平置引擎其實首下也打得到。可達性改由部件盒與射線求交決定。 */
const ERA_TYPES = {
  kontakt_1:       { ke: 20,  heat: 300 },
  kontakt_5:       { ke: 135, heat: 525 },
  kontakt_5_light: { ke: 65,  heat: 350 },
/* Kaktus / 4S24：結構鋼背板 + 間隙裝甲 + 軟殼爆反磚的複合模組。
   heat 500 = 模組自身抗破額定（NII Stali / Kalashnikov 公開：Alabino 靶場
   以 PG-7VS（>400mm RHA）90° 法線射擊模組＋模擬車體板，射流完全切斷、
   背板未穿、僅 2~5mm 彈坑，確認不低於 500mm RHA）。
   ★ 此值是模組獨立性能，不是 BMP-3 整車實測 —— 舊註解「base+470 回代
   500~550」建立在錯誤前提上，已撤回。
   ke 12 = 結構鋼背板／間隙裝甲的邊際貢獻（工程估值，非公開值）。
   上限由「不抵禦 APDS」反推：base<65 的面（最大炮塔側 45）加 ke 後
   仍須 <65（30mm APDS）→ ke < 20。首上 70／炮塔正 65 本就 ≥65，與 ERA 無關。
   B-32(32) / 23mm API-T / 3UBR6(40) 已由 base 40~70 涵蓋，不需 ERA 增益。
   <30mm 不引爆的免疫閾值不另實作：該級威脅穿深 ≤32，早被 base 擋掉。 */
kaktus: { ke: 12, heat: 500 }
};

/* [v206] 載具武器真實彈速（m/s） */
const VEHICLE_AMMO_SPEED_MS = {
  // 主炮
  '3bm42': 1700, '3of26': 850, '3bk29': 915,
  '3uof17': 250,
  'pg15v': 665, 'og15v': 290,
  // 机炮与机枪
  '2a42': 960, '2a72': 960,
  '30mm_ap': 960, '30mm_apds': 1120, '30mm_hef': 960,
  'kpvt': 1000, 'nsvt': 845, 'pkt': 825,
  // 导弹
  '9m14': 120, '9m113': 200,
  '9m112': 350, '9m119m': 350, '9m117m1': 320
};

const VEHICLE_BASE_HR = {
  btr80:50,btr80a:50,btr82:50,btr82a:50,btr90:50,
  bmp1:55,bmp1m:55,bmp2:55,bmp3:60,bmd4:60,bmp3m:65,
  bmp3a: 60,
  t80:65,t80b:65,t80bv:65,t80u:65,t80uk:65,t80um:65
};

/* 主炮默認彈種配比 */
const VEHICLE_AMMO_DEFAULT_BREAKDOWN = {
  '2a46':   {'3bm42':20,'3of26':10,'3bk29':4,'9m112':6},
  '2a46m1': {'3bm42':20,'3of26':10,'3bk29':4,'9m119m':6},
  '2a70':   {'3uof17':32,'9m117m1':8},
  '2a28':   {'pg15v':25,'og15v':15}
};
/* rev-gl-atgm: BMD-4 与 BMP-3 共用 2a70，但 BMD-4 只带 4 发 GL-ATGM */
const VEHICLE_AMMO_DEFAULT_BREAKDOWN_BY_VEHICLE = {
  bmd4: { '2a70': {'3uof17':36,'9m117m1':4} }
};

/* 主炮彈種池 */
const VEHICLE_MAIN_AMMO_POOL = {
  '2a46':   [{id:'3bm42',name:'3BM42 穿甲',type:'ap'},{id:'3of26',name:'3OF26 高爆',type:'he'},{id:'3bk29',name:'3BK29 破甲',type:'heat'},{id:'9m112',name:'9M112 眼鏡蛇',type:'gl_atgm'}],
  '2a46m1': [{id:'3bm42',name:'3BM42 穿甲',type:'ap'},{id:'3of26',name:'3OF26 高爆',type:'he'},{id:'3bk29',name:'3BK29 破甲',type:'heat'},{id:'9m119m',name:'9M119M 殷鋼',type:'gl_atgm'}],
  '2a70':   [{id:'3uof17',name:'3UOF17 高爆',type:'he'},{id:'9m117m1',name:'9M117M1 阿爾坎',type:'gl_atgm'}],
  '2a28':   [{id:'pg15v',name:'PG-15V 破甲',type:'heat'},{id:'og15v',name:'OG-15V 高爆',type:'he'}]
};

function _buildLoadoutFallback(vid){
  if(typeof VEHICLES==='undefined'||!VEHICLES[vid]) return null;
  var v=VEHICLES[vid];
  var wp=(v.weapon||'').toUpperCase();
  var lo={};
  if(wp.indexOf('2A46M1')>=0) lo['2a46m1']={rounds:40};
  else if(wp.indexOf('2A46')>=0) lo['2a46']={rounds:40};
  if(wp.indexOf('2A70')>=0) lo['2a70']={rounds:40};
  if(wp.indexOf('2A28')>=0) lo['2a28']={rounds:40};
  if(wp.indexOf('2A42')>=0) lo['2a42']={belts:5,perBelt:100};
  if(wp.indexOf('2A72')>=0) lo['2a72']={belts:5,perBelt:100};
  if(wp.indexOf('KPVT')>=0) lo['kpvt']={belts:10,perBelt:50};
  if(wp.indexOf('NSVT')>=0) lo['nsvt']={belts:3,perBelt:100};
  if(wp.indexOf('PKT')>=0) lo['pkt']={belts:8,perBelt:250};
  if(wp.indexOf('ATGM')>=0||wp.indexOf('9M')>=0) lo['atgm']={rounds:2};
  return Object.keys(lo).length ? lo : null;
}

function _getLoadout(vid){
  if(typeof VEHICLE_LOADOUT!=='undefined' && VEHICLE_LOADOUT && VEHICLE_LOADOUT[vid]) return VEHICLE_LOADOUT[vid];
  var built = _buildLoadoutFallback(vid);
  if(built) return built;
  return {};
}

function vcAmmoEquivTotal(){
  var eq=0;
  for(var k in state.inventory){
    var p=k.split('@');
    if(!AMMO[p[0]])continue;
    eq+=(state.inventory[k]||0)*(RARITY_MULT[p[1]]||1);
  }
  return eq;
}

function vcConsumeAmmoEquiv(t){
  var rem=t;
  var ord=['破舊','一般','庫存','精品','傳奇'];
  for(var oi=0;oi<ord.length;oi++){
    if(rem<=0.01)break;
    var rar=ord[oi];
    var ks=[];
    for(var k in state.inventory){
      var p=k.split('@');
      if(p[1]===rar&&AMMO[p[0]])ks.push(k);
    }
    ks.sort();
    for(var ki=0;ki<ks.length;ki++){
      if(rem<=0.01)break;
      var cnt=state.inventory[ks[ki]]||0;
      if(cnt<=0)continue;
      var mult=RARITY_MULT[rar]||1;
      var use=Math.min(cnt,Math.ceil(rem/mult));
      state.inventory[ks[ki]]-=use;
      if(state.inventory[ks[ki]]<=0)delete state.inventory[ks[ki]];
      rem-=use*mult;
    }
  }
  return rem<=0.01;
}

function vcEnsureAmmo(v){
  var lo=VEHICLE_LOADOUT[v];
  if(!lo)return;
  if(!state.vehicleAmmo)state.vehicleAmmo={};
  if(!state.vehicleAmmo[v])state.vehicleAmmo[v]={};
  for(var wid in lo){
    var c=lo[wid];
    var tot=c.belts?c.belts*c.perBelt:(c.rounds||0);
    var a=state.vehicleAmmo[v][wid];
    if(!a||typeof a!=="object"){
      state.vehicleAmmo[v][wid]={current:tot,max:tot,preset:"穿燃"};
    } else {
      a.max=tot;
      if(typeof a.current!=="number")a.current=tot;
    }
  }
}

function vcEstimateCallCost(v){
  var lo=_getLoadout(v);
  if(!lo||!Object.keys(lo).length) return {full:0,have:0,diff:0};
  var full=0, have=0;
  for(var wid in lo){
    var c=lo[wid];
    var per=VEHICLE_BELT_ROUNDS[wid]||1;
    var unit;
    if(wid === 'atgm' && c.ammoId){ unit = VEHICLE_BELT_COST[c.ammoId] || 0; }
    else { unit = VEHICLE_BELT_COST[wid] || 0; }
    var a=state.vehicleAmmo&&state.vehicleAmmo[v]&&state.vehicleAmmo[v][wid];
    var fr;
    if(c.belts){ fr=c.belts*c.perBelt; }
    else if(a&&a.presetBreakdown){
      var sum=0;
      for(var k in a.presetBreakdown) sum+=(a.presetBreakdown[k]||0);
      fr=sum;
    }
    else if(a&&a.breakdown){
      var sum2=0;
      for(var k2 in a.breakdown) sum2+=(a.breakdown[k2]||0);
      fr=sum2;
    }
    else { fr=c.rounds||0; }
    full+=(fr/per)*unit;
    if(a) have+=(a.current/per)*unit;
  }
  return {full:Math.round(full), have:Math.round(have), diff:Math.round(Math.max(0,full-have))};
}

function calcPassengerMaxWeight(srv){
  if(!srv)return 0;
  var rm=RARITY_MULT[srv.rarity]||1,lv=srv.lv||1;
  var tb=(srv.talents||[]).indexOf('strongman')>=0?6:0;
  return Math.round(12*(0.5+0.5*rm)+lv*0.08+tb);
}

function calcAmmoBoxWeight(aid){
  var cal=AMMO[aid]&&AMMO[aid].cal;
  var t={'9x18':5.3,'9x19':6.3,'5.45x39':7.05,'7.62x39':10.05,'7.62x54':12.3,'9x39':10.3,'12x70':24.3,'12.7x55':35.8,'20x70':16.8,'23x75':41.8};
  return t[cal]||AMMOBOX_CONTAINER_WEIGHT;
}

/* ===== rev-fcs-data:start ===== */
/* 載具火控／觀瞄／炮架 —— 平台品質不是事後乘數，而是標定基準本身。
   platform 決定 R_ref 與 σ_aim（見 09）；
   rangeErr = 測距相對誤差（無測距 0.20 / 光學 0.10 / 雷射 0.02；T-80U 系 1A45 取 0.01，BMP-1M 按 Shkval 取 0.02）；
   stabMrad = 滿速行進間炮口擾動（無穩定 8 / 單軸 3 / 雙軸 0.8）。
   BTR-80/80A 為手動槍塔 → 三腳檔；其餘為炮塔式車載。 */
const VEHICLE_FCS = {
  btr80:  { platform:'tripod',  rangeErr:0.20, stabMrad:8.0, computer:false, sightMag:2.5 },
  btr80a: { platform:'tripod',  rangeErr:0.10, stabMrad:8.0, computer:false, sightMag:2.5 },
  btr82:  { platform:'vehicle', rangeErr:0.02, stabMrad:3.0, computer:true,  sightMag:4 },
  btr82a: { platform:'vehicle', rangeErr:0.02, stabMrad:3.0, computer:true,  sightMag:4 },
  btr90:  { platform:'vehicle', rangeErr:0.10, stabMrad:3.0, computer:true,  sightMag:4 },
  bmp1:   { platform:'vehicle', rangeErr:0.10, stabMrad:8.0, computer:false, sightMag:2.5 },
  bmp1m:  { platform:'vehicle', rangeErr:0.02, stabMrad:8.0, computer:false, sightMag:2.5 },
  bmp2:   { platform:'vehicle', rangeErr:0.10, stabMrad:3.0, computer:false, sightMag:4 },
  bmp3:   { platform:'vehicle', rangeErr:0.02, stabMrad:0.8, computer:true,  sightMag:4 },
  bmp3m:  { platform:'vehicle', rangeErr:0.02, stabMrad:0.8, computer:true,  sightMag:8 },
  bmp3a: { platform:'vehicle', rangeErr:0.02, stabMrad:0.8, computer:true, sightMag:4 },
  bmd4:   { platform:'vehicle', rangeErr:0.02, stabMrad:0.8, computer:true,  sightMag:4 },
  t80:    { platform:'vehicle', rangeErr:0.10, stabMrad:0.8, computer:false, sightMag:8 },
  t80b:   { platform:'vehicle', rangeErr:0.02, stabMrad:0.8, computer:true,  sightMag:8 },
  t80bv:  { platform:'vehicle', rangeErr:0.02, stabMrad:0.8, computer:true,  sightMag:8 },
  t80u:   { platform:'vehicle', rangeErr:0.01, stabMrad:0.8, computer:true,  sightMag:8 },
  t80uk:  { platform:'vehicle', rangeErr:0.01, stabMrad:0.8, computer:true,  sightMag:8 },
  t80um:  { platform:'vehicle', rangeErr:0.01, stabMrad:0.8, computer:true,  sightMag:8 }
};
const VEHICLE_WEAPON_DISPERSION_MRAD = {
  pkt:0.6, pkt_t46m:0.6, kpvt:0.6, nsvt:0.6, nsvt_md:0.6,
  '2a42':1.0, '2a72':1.0, '2a28':0.5, '2a70':0.3, '2a46':0.3, '2a46m1':0.3, atgm:0.3, rpg:5.0
};
/* 武器射擊通道的測距差異：車頂高射機槍不使用主炮測距。
   同軸武器可共享車輛測距，但只用於距離估計與 X 提前量；主炮表尺不得自動套用到機槍。 */
const VEHICLE_WEAPON_RANGE_ERR = { nsvt:0.20 };
/* 手動抬高：PKT 使用 100m 彈道分劃；NSVT 使用獨立、非穩定瞄具，按估計距離手動修正。
   stepM > 0 時取最近分劃；stepM = 0 時按估計距離連續修正。 */
const VEHICLE_WEAPON_SIGHT = {
  pkt:  { stepM:100 },
  nsvt: { stepM:0, platform:'tripod', stabMrad:8.0 }
};
window.VEHICLE_FCS = VEHICLE_FCS;
window.VEHICLE_WEAPON_RANGE_ERR = VEHICLE_WEAPON_RANGE_ERR;
window.VEHICLE_WEAPON_SIGHT = VEHICLE_WEAPON_SIGHT;
window.VEHICLE_WEAPON_DISPERSION_MRAD = VEHICLE_WEAPON_DISPERSION_MRAD;
window._vehFcs = function(vid){ return (vid && VEHICLE_FCS[vid]) ? VEHICLE_FCS[vid] : null; };
window._vehRangeErr = function(vid, wid){
  if(wid && Object.prototype.hasOwnProperty.call(VEHICLE_WEAPON_RANGE_ERR, wid)) return VEHICLE_WEAPON_RANGE_ERR[wid];
  const f = window._vehFcs(vid);
  return (f && typeof f.rangeErr === 'number') ? f.rangeErr : null;
};
/* ===== rev-fcs-data:end ===== */

/* ===== rev-part-boxes:start ===== */
/* 載具內部部件盒 —— 命中誰由幾何決定，不再抽籤。
   座標：車體中心為原點，x 前為正、y 離地、z 右為正。
     x / z 用車長 L / 車寬 D 的比例（同一佈局跨車型通用）
     y 用絕對離地米（各車實高不同，比例會失真）
     ring 為環形彈盤，單位米，中心在 x=z=0
   f = 每 mm 行程消耗的穿深（mm RHA / mm）。
     公開質量÷外形體積÷7850 取整：GTD 0.10 / UTD-29 與 2V-06 0.15 /
     UTD-20 0.12 / KamAZ 0.09。BPK 0.17、彈盤 0.17、炮尾 0.50、
     吊籃 0.08、柴油 0.11 為工程估值（無公開總成規格）。
     組織 0.015 由「同彈明膠侵徹 ÷ 鋼板穿深」量級推得，非密度比。
   v = 脆弱係數（相對無甲參考軀幹 240mm）。
   eqFix / pathFix：定值部件（履帶總成、車頂武器本體）——
     不論射線方向都吃固定穿深、走固定路徑，履帶要嘛斷要嘛不斷。
   comp 決定後果（見 18 _vApplyComponentHit），不是目標類型：
     crew / ammoRack / engine / tracks / turret / weapon / obstacle
   BPK 側傳動歸 tracks：驅動失效即癱瘓，語義與履帶相同。
   obstacle（油箱等）只消耗穿深，不計損傷 —— parts 沒有對應欄位。
   player 席位是遊戲抽象（實車 T-80 三人制），置於炮塔前中，工程預設。 */
const _PB_ENGINE_F = {
  t80:0.10, t80b:0.10, t80bv:0.10, t80u:0.10, t80uk:0.10, t80um:0.10,
  bmp1:0.12, bmp1m:0.12, bmp2:0.12,
  bmp3:0.15, bmp3m:0.15,
  bmp3a: 0.15, bmd4:0.15,
  btr80:0.09, btr80a:0.09, btr82:0.09, btr82a:0.09, btr90:0.15
};
/* 武器席位由 loadout 推導：主炮優先序 → 同軸 pkt → 車頂 nsvt/atgm → 並列 */
function _pbWeaponSlots(vid){
  var ld = (typeof _getLoadout === 'function') ? _getLoadout(vid) : null;
  var out = { main:null, coax:null, roof:null, secondary:null };
  if(!ld) return out;
  var pri = ['2a46m1','2a46','2a70','2a28','2a42','2a72','kpvt'];
  for(var i=0;i<pri.length;i++){ if(ld[pri[i]]){ out.main = pri[i]; break; } }
  for(var k in ld){
    if(k === out.main) continue;
    if(k.indexOf('pkt') === 0){ if(!out.coax) out.coax = k; continue; }
    if(k === 'nsvt' || k === 'nsvt_md' || k === 'atgm'){ if(!out.roof) out.roof = k; continue; }
    if(!out.secondary) out.secondary = k;
  }
  return out;
}
/* T-80：駕駛前中半躺、彈盤吊籃下方環形、燃氣渦輪後置平置、BPK 分置兩側 */
function _pbTank(vid,H){
  var _b=(typeof VEHICLE_HEIGHT_BANDS!=='undefined')?VEHICLE_HEIGHT_BANDS[vid]:null;
  /* 組件按實高就位：F=h1 車底；D=h3 車體頂(炮塔環基)；R=h4 炮塔頂；H 含車頂武器。
     車體組件高度＝該組件自身實高（引擎＝機組高），不填滿車體。 */
  var F=_b?_b.h1:0.45, D=_b?_b.h3:1.47, R=(_b&&_b.h4!=null)?Math.min(_b.h4,H):H;
  var a = [
    { comp:'crew', seat:'driver', x:[0.27,0.41], y:[F,F+0.60], z:[-0.10,0.10], f:0.015, v:1.0 },
    { comp:'obstacle', x:[0.41,0.47], y:[F,F+0.75], z:[0.14,0.42], f:0.11 },
    { comp:'obstacle', x:[0.41,0.47], y:[F,F+0.75], z:[-0.42,-0.14], f:0.11 },
    { comp:'ammoRack', ring:{ro:0.95,ri:0.55}, y:[F,F+0.50], f:0.17, v:0.2 },
    /* GTD-1000T/1250 燃氣渦輪機組高 0.89 */
    { comp:'engine', x:[-0.43,-0.21], y:[F,F+0.89], z:[-0.14,0.14], f:'ENG', v:0.25 },
    { comp:'tracks', x:[-0.43,-0.33], y:[F,F+0.60], z:[-0.50,-0.375], f:0.17, v:0.25 },
    { comp:'tracks', x:[-0.43,-0.33], y:[F,F+0.60], z:[0.375,0.50], f:0.17, v:0.25 },
    { comp:'turret', x:[-0.13,0.13], y:[D,R], z:[-0.25,0.25], f:0.08, v:0.25 },
    { comp:'weapon', slot:'main', x:[-0.07,0.00], y:[D+0.08,R-0.20], z:[-0.063,0.063], f:0.50, v:0.25 },
    { comp:'weapon', slot:'coax', x:[0.00,0.06], y:[D+0.08,R-0.40], z:[0.06,0.12], f:0.30, v:0.5 },
    { comp:'crew', seat:'gunner', x:[-0.043,0.043], y:[D,R-0.10], z:[-0.25,-0.083], f:0.015, v:1.0 },
    { comp:'crew', seat:'commander', x:[-0.043,0.043], y:[D,R-0.10], z:[0.083,0.25], f:0.015, v:1.0 },
    { comp:'crew', seat:'player', x:[0.05,0.13], y:[D,R-0.10], z:[-0.08,0.08], f:0.015, v:1.0 },
    { comp:'tracks', x:[-0.50,0.50], y:[0,F], z:[-0.50,-0.375], eqFix:20, pathFix:100, v:5 },
    { comp:'tracks', x:[-0.50,0.50], y:[0,F], z:[0.375,0.50], eqFix:20, pathFix:100, v:5 }
  ];
  if(H-R>0.01) a.push({ comp:'weapon', slot:'roof', x:[-0.03,0.03], y:[R,H], z:[0.083,0.194], eqFix:8, pathFix:40, v:10 });
  return a;
}/* BMP-1/2：引擎前置右側、駕駛前置左側、單／雙人炮塔、後部載員艙 */
function _pbIFVFront(vid,H,twoMan){
  var _b=(typeof VEHICLE_HEIGHT_BANDS!=='undefined')?VEHICLE_HEIGHT_BANDS[vid]:null;
  /* 組件按實高就位：F=h1 車底；D=h3 車體頂(炮塔環基)；R=h4 炮塔頂；H 含車頂武器。
     車體組件高度＝該組件自身實高（引擎＝機組高），不填滿車體。 */
  var F=_b?_b.h1:0.40, D=_b?_b.h3:1.63, R=(_b&&_b.h4!=null)?Math.min(_b.h4,H):H;
  var a = [
    { comp:'crew', seat:'driver', x:[0.30,0.44], y:[F,F+0.70], z:[-0.30,-0.06], f:0.015, v:1.0 },
    /* UTD-20 機組高 0.76；前置右側，與駕駛左右相鄰 */
    { comp:'engine', x:[0.24,0.42], y:[F,F+0.76], z:[0.06,0.34], f:'ENG', v:0.25 },
    { comp:'tracks', x:[0.24,0.36], y:[F,F+0.60], z:[-0.50,-0.375], f:0.17, v:0.25 },
    { comp:'tracks', x:[0.24,0.36], y:[F,F+0.60], z:[0.375,0.50], f:0.17, v:0.25 },
    { comp:'ammoRack', x:[-0.16,0.10], y:[F,F+0.55], z:[-0.34,-0.10], f:0.17, v:0.2 },
    { comp:'turret', x:[-0.10,0.14], y:[D,R], z:[-0.22,0.22], f:0.08, v:0.25 },
    { comp:'weapon', slot:'main', x:[0.00,0.08], y:[D+0.04,R-0.09], z:[-0.05,0.05], f:0.50, v:0.25 },
    { comp:'weapon', slot:'coax', x:[0.00,0.06], y:[D+0.04,R-0.23], z:[0.06,0.12], f:0.30, v:0.5 },
    { comp:'crew', seat:'gunner', x:[-0.06,0.06], y:[D,R-0.045], z:[-0.20,-0.04], f:0.015, v:1.0 },
    { comp:'crew', seat:'player', x:[-0.20,-0.10], y:[F+0.05,F+0.90], z:[-0.10,0.10], f:0.015, v:1.0 },
    { comp:'obstacle', x:[-0.42,-0.20], y:[F,F+0.50], z:[-0.30,0.30], f:0.11 }
  ];
  if(twoMan) a.push({ comp:'crew', seat:'commander', x:[-0.06,0.06], y:[D,R-0.045], z:[0.04,0.20], f:0.015, v:1.0 });
  else a.push({ comp:'crew', seat:'commander', x:[0.16,0.28], y:[F,F+0.70], z:[-0.30,-0.06], f:0.015, v:1.0 }); /* BMP-1：車長在駕駛後方車體內 */
  for(var i=0;i<3;i++){
    a.push({ comp:'crew', seat:'passenger', seatIdx:i*2,   x:[-0.40+i*0.13,-0.30+i*0.13], y:[F+0.05,F+0.90], z:[-0.36,-0.14], f:0.015, v:1.0 });
    a.push({ comp:'crew', seat:'passenger', seatIdx:i*2+1, x:[-0.40+i*0.13,-0.30+i*0.13], y:[F+0.05,F+0.90], z:[0.14,0.36], f:0.015, v:1.0 });
  }
  if(H-R>0.01) a.push({ comp:'weapon', slot:'roof', x:[-0.03,0.03], y:[R,H], z:[0.06,0.17], eqFix:8, pathFix:40, v:10 });
  a.push({ comp:'tracks', x:[-0.50,0.50], y:[0,F], z:[-0.50,-0.375], eqFix:20, pathFix:100, v:5 });
  a.push({ comp:'tracks', x:[-0.50,0.50], y:[0,F], z:[0.375,0.50], eqFix:20, pathFix:100, v:5 });
  return a;
}/* BMP-3 / BMD-4：引擎後置扁平、駕駛前中、彈盤戰鬥室地板、前側與後部載員 */
function _pbIFVRear(vid,H){
  var _b=(typeof VEHICLE_HEIGHT_BANDS!=='undefined')?VEHICLE_HEIGHT_BANDS[vid]:null;
  /* 組件按實高就位：F=h1 車底；D=h3 車體頂(炮塔環基)；R=h4 炮塔頂；H 含車頂武器。
     車體組件高度＝該組件自身實高（引擎＝機組高），不填滿車體。 */
  var F=_b?_b.h1:0.45, D=_b?_b.h3:1.68, R=(_b&&_b.h4!=null)?Math.min(_b.h4,H):H;
  return [
    { comp:'crew', seat:'driver', x:[0.32,0.44], y:[F,F+0.65], z:[-0.10,0.10], f:0.015, v:1.0 },
    { comp:'crew', seat:'passenger', seatIdx:0, x:[0.28,0.40], y:[F,F+0.75], z:[-0.36,-0.14], f:0.015, v:1.0 },
    { comp:'crew', seat:'passenger', seatIdx:1, x:[0.28,0.40], y:[F,F+0.75], z:[0.14,0.36], f:0.015, v:1.0 },
    { comp:'ammoRack', ring:{ro:0.85,ri:0.45}, y:[F,F+0.55], f:0.17, v:0.2 },
    { comp:'turret', x:[-0.10,0.12], y:[D,R], z:[-0.24,0.24], f:0.08, v:0.25 },
    { comp:'weapon', slot:'main', x:[-0.02,0.06], y:[D+0.06,R-0.15], z:[-0.06,0.06], f:0.50, v:0.25 },
    { comp:'weapon', slot:'secondary', x:[-0.02,0.06], y:[D+0.06,R-0.20], z:[0.07,0.13], f:0.30, v:0.5 },
    { comp:'weapon', slot:'coax', x:[-0.02,0.05], y:[D+0.04,R-0.36], z:[-0.13,-0.07], f:0.30, v:0.5 },
    { comp:'crew', seat:'gunner', x:[-0.06,0.05], y:[D,R-0.05], z:[-0.22,-0.05], f:0.015, v:1.0 },
    { comp:'crew', seat:'commander', x:[-0.06,0.05], y:[D,R-0.05], z:[0.05,0.22], f:0.015, v:1.0 },
    { comp:'crew', seat:'player', x:[-0.26,-0.14], y:[F,F+0.70], z:[-0.08,0.08], f:0.015, v:1.0 },
    { comp:'crew', seat:'passenger', seatIdx:2, x:[-0.26,-0.14], y:[F,F+0.70], z:[-0.30,-0.08], f:0.015, v:1.0 },
    { comp:'crew', seat:'passenger', seatIdx:3, x:[-0.26,-0.14], y:[F,F+0.70], z:[0.08,0.30], f:0.015, v:1.0 },
    /* UTD-29/32 扁平機組高 0.60，後置 */
    { comp:'engine', x:[-0.46,-0.28], y:[F,F+0.60], z:[-0.20,0.20], f:'ENG', v:0.25 },
    { comp:'tracks', x:[-0.46,-0.36], y:[F,F+0.55], z:[-0.50,-0.375], f:0.17, v:0.25 },
    { comp:'tracks', x:[-0.46,-0.36], y:[F,F+0.55], z:[0.375,0.50], f:0.17, v:0.25 },
    { comp:'tracks', x:[-0.50,0.50], y:[0,F], z:[-0.50,-0.375], eqFix:20, pathFix:100, v:5 },
    { comp:'tracks', x:[-0.50,0.50], y:[0,F], z:[0.375,0.50], eqFix:20, pathFix:100, v:5 }
  ];
}/* BTR：引擎後置、駕駛前左／車長前右、中部載員側壁對坐、頂部槍塔 */
function _pbWheeled(vid,H){
  var _b=(typeof VEHICLE_HEIGHT_BANDS!=='undefined')?VEHICLE_HEIGHT_BANDS[vid]:null;
  /* 組件按實高就位：F=h1 車底；D=h3 車體頂(炮塔環基)；R=h4 炮塔頂；H 含車頂武器。
     車體組件高度＝該組件自身實高（引擎＝機組高），不填滿車體。 */
  var F=_b?_b.h1:0.48, D=_b?_b.h3:1.92, R=(_b&&_b.h4!=null)?Math.min(_b.h4,H):H;
  var a = [
    { comp:'crew', seat:'driver', x:[0.32,0.45], y:[F,F+0.775], z:[-0.30,-0.06], f:0.015, v:1.0 },
    { comp:'crew', seat:'commander', x:[0.32,0.45], y:[F,F+0.775], z:[0.06,0.30], f:0.015, v:1.0 },
    { comp:'ammoRack', x:[-0.06,0.14], y:[F,F+0.72], z:[-0.40,-0.24], f:0.17, v:0.2 },
    { comp:'ammoRack', x:[-0.06,0.14], y:[F,F+0.72], z:[0.24,0.40], f:0.17, v:0.2 },
    { comp:'turret', x:[-0.02,0.16], y:[D,R], z:[-0.20,0.20], f:0.08, v:0.25 },
    { comp:'weapon', slot:'main', x:[0.04,0.12], y:[D+0.06,R-0.11], z:[-0.05,0.05], f:0.50, v:0.25 },
    { comp:'weapon', slot:'coax', x:[0.04,0.10], y:[D+0.04,R-0.27], z:[0.06,0.12], f:0.30, v:0.5 },
    { comp:'crew', seat:'gunner', x:[0.00,0.12], y:[D,R-0.055], z:[-0.16,0.16], f:0.015, v:1.0 },
    { comp:'crew', seat:'player', x:[-0.04,0.05], y:[F+0.02,F+0.875], z:[-0.10,0.10], f:0.015, v:1.0 },
    /* KamAZ-7403 機組高 1.10，後置 */
    { comp:'engine', x:[-0.46,-0.26], y:[F,F+1.10], z:[-0.24,0.24], f:'ENG', v:0.25 },
    { comp:'obstacle', x:[-0.24,-0.10], y:[F,F+0.52], z:[-0.42,-0.28], f:0.11 },
    { comp:'obstacle', x:[-0.24,-0.10], y:[F,F+0.52], z:[0.28,0.42], f:0.11 }
  ];
  for(var i=0;i<3;i++){
    a.push({ comp:'crew', seat:'passenger', seatIdx:i*2,   x:[-0.04+i*0.11,0.05+i*0.11], y:[F+0.02,F+0.875], z:[-0.40,-0.20], f:0.015, v:1.0 });
    a.push({ comp:'crew', seat:'passenger', seatIdx:i*2+1, x:[-0.04+i*0.11,0.05+i*0.11], y:[F+0.02,F+0.875], z:[0.20,0.40], f:0.015, v:1.0 });
  }
  if(H-R>0.01) a.push({ comp:'weapon', slot:'roof', x:[-0.03,0.03], y:[R,H], z:[0.06,0.17], eqFix:8, pathFix:40, v:10 });
  /* 輪位：五台 BTR annotation cx 一致量得間距比 0.307/0.390/0.303、跨距 0.562L、
     跨距中心略偏後 0.015L；輪半徑 annotation r≈0.58m → 0.075L。舊等距 0.22L 是錯的。 */
  var _wx=[0.266,0.094,-0.126,-0.296];
  for(var w=0;w<4;w++){
    var wx=_wx[w];
    a.push({ comp:'tracks', x:[wx-0.075,wx+0.075], y:[0,F], z:[-0.50,-0.36], eqFix:20, pathFix:100, v:5 });
    a.push({ comp:'tracks', x:[wx-0.075,wx+0.075], y:[0,F], z:[0.36,0.50], eqFix:20, pathFix:100, v:5 });
  }
  return a;
}const VEHICLE_PART_BOXES = {
  t80:'tank', t80b:'tank', t80bv:'tank', t80u:'tank', t80uk:'tank', t80um:'tank',
  bmp1:'ifvFront1', bmp1m:'ifvFront1', bmp2:'ifvFront2',
  bmp3:'ifvRear', bmp3m:'ifvRear',
  bmp3a: 'ifvRear', bmd4:'ifvRear',
  btr80:'wheeled', btr80a:'wheeled', btr82:'wheeled', btr82a:'wheeled', btr90:'wheeled'
};
var _PB_CACHE = {};
/* 展開為米空間盒（車體局部座標）。尺寸表啟動後不變，按 vid 快取。 */
window._vehPartBoxes = function(vid){
  if(_PB_CACHE[vid]) return _PB_CACHE[vid];
  var fam = VEHICLE_PART_BOXES[vid];
  if(!fam) return null;
  var H = (typeof VEHICLE_REAL_HEIGHTS !== 'undefined' && VEHICLE_REAL_HEIGHTS[vid]) ? VEHICLE_REAL_HEIGHTS[vid] : 0;
  if(!(H>0)) return null;
  var L = (typeof window.getVehicleHalfLengthWorld === 'function') ? 2*window.getVehicleHalfLengthWorld(vid) : 0;
  if(!(L>0)) L = 7.0;
  var D = (typeof window.VEHICLE_DIM !== 'undefined' && window.VEHICLE_DIM[vid] && window.VEHICLE_DIM[vid].frontWidth > 0) ? window.VEHICLE_DIM[vid].frontWidth : 3.0;
  var raw;
  if(fam === 'tank') raw = _pbTank(vid, H);
  else if(fam === 'ifvFront1') raw = _pbIFVFront(vid, H, false);
  else if(fam === 'ifvFront2') raw = _pbIFVFront(vid, H, true);
  else if(fam === 'ifvRear') raw = _pbIFVRear(vid, H);
  else raw = _pbWheeled(vid, H);
  var slots = _pbWeaponSlots(vid);
  var ef = _PB_ENGINE_F[vid] || 0.12;
  var out = [];
  for(var i=0;i<raw.length;i++){
    var r = raw[i];
    var b = {
      comp: r.comp,
      seat: r.seat || null,
      seatIdx: (typeof r.seatIdx === 'number') ? r.seatIdx : -1,
      weaponId: null,
      internal: r.comp,
      v: r.v || 0,
      f: (r.f === 'ENG') ? ef : (r.f || 0.1),
      eqFix: r.eqFix || 0,
      pathFix: r.pathFix || 0,
      ring: null,
      y0: Math.max(0, r.y[0]),
      y1: Math.min(H, r.y[1])
    };
    if(b.y1 <= b.y0) continue;
    if(r.comp === 'weapon'){
      b.weaponId = slots[r.slot] || null;
      if(!b.weaponId) continue;
      b.internal = (r.slot === 'roof') ? 'roofWeapon' : 'gun';
    }
    if(r.ring) b.ring = { ro:r.ring.ro, ri:r.ring.ri };
    else { b.x0 = r.x[0]*L; b.x1 = r.x[1]*L; b.z0 = r.z[0]*D; b.z1 = r.z[1]*D; }
    out.push(b);
  }
  /* Arena-E 都卜勒雷達：炮塔後上方桅杆，2.30 → 實車總高。擊毀 → APS 失效。 */
  if(vid === 'bmp3a' && VEHICLE_HEIGHT_BANDS[vid] && VEHICLE_HEIGHT_BANDS[vid].h4 != null && H > VEHICLE_HEIGHT_BANDS[vid].h4){
  out.push({ comp:'arenaRadar', seat:null, seatIdx:-1, weaponId:null, internal:'arenaRadar',
  v:0.5, f:0.1, eqFix:8, pathFix:40, ring:null,
  x0:-0.12*L, x1:0.00*L, z0:-0.08*D, z1:0.08*D, y0:VEHICLE_HEIGHT_BANDS[vid].h4, y1:H });
  }
  _PB_CACHE[vid] = out;
  return out;
};
window.VEHICLE_PART_BOXES = VEHICLE_PART_BOXES;
/* ===== rev-part-boxes:end ===== */

/* ===== rev-roof-armor:start ===== */
/* 屋頂裝甲 —— 舊 VEHICLE_ARMOR_LAYOUT 只有首上/首下/側/尾/炮塔三面，
   沒有頂面鍵。頂部入射（HE 空爆、攻頂彈、破片自上方落下）因此落回 hullSide：
   T-80 拿到 80mm 側甲，而實際車體頂甲約 20mm。Ainet 空爆因此失效。

   數值為工程估值（實車頂甲量級）：輪式 8~10、BMP 12~16、
   T-80 車體頂 20 / 炮塔頂 40。炮塔頂單獨給鍵，因為它明顯厚於車體頂，
   用單一均值會使攻頂彈對炮塔過強、對車體過弱。
   頂面無爆反掛載（實車頂部為格柵或裸甲板）。 */
const VEHICLE_ROOF_ARMOR = {
  btr80:  { hull:8,  turret:10 },
  btr80a: { hull:8,  turret:10 },
  btr82:  { hull:8,  turret:10 },
  btr82a: { hull:8,  turret:10 },
  btr90:  { hull:10, turret:12 },
  bmp1:   { hull:12, turret:16 },
  bmp1m:  { hull:12, turret:16 },
  bmp2:   { hull:12, turret:16 },
  bmp3:   { hull:16, turret:20 },
  bmp3m:  { hull:16, turret:20 },
  bmp3a: { hull:16, turret:20 },
  bmd4:   { hull:10, turret:12 },
  t80:    { hull:20, turret:40 },
  t80b:   { hull:20, turret:40 },
  t80bv:  { hull:20, turret:40 },
  t80u:   { hull:20, turret:40 },
  t80uk:  { hull:20, turret:40 },
  t80um:  { hull:20, turret:40 }
};
for(const vid of Object.keys(VEHICLE_ROOF_ARMOR)){
  const layout = VEHICLE_ARMOR_LAYOUT[vid];
  if(!layout) continue;
  const roof = VEHICLE_ROOF_ARMOR[vid];
  if(!layout.hullRoof) layout.hullRoof = { baseKE:roof.hull, baseHEAT:roof.hull, era:null };
  if(!layout.turretRoof) layout.turretRoof = { baseKE:roof.turret, baseHEAT:roof.turret, era:null };
}

window.VEHICLE_ROOF_ARMOR = VEHICLE_ROOF_ARMOR;
/* ===== rev-roof-armor:end ===== */
