
'use strict';

const TK_MAG={aks74u:30,aks74un:30,ak74:30,ak74n:30,ak74m:30,akm:30,akms:30,akmn:30,ak103:30,ak104:30,ak105:30,ak12:30,asval:20,'9a91':20,sr3m:30,vss:10,svd:10,sv98:10,rpk16:95,rpd:100,pkm:100,pkp:100,ash12:20,pp19:30,pm:8,pb:8,mp443:17,aps:20,mp133:6,mp153:7,mp155:6,saiga12:8,toz106:2,ks23:3};

const ARMOR={
  ssh68:{name:'SSh-68',slot:'head',level:2},
  sssh94:{name:'SSh-94',slot:'head',level:3},
  kolpak:{name:'Kolpak-1S',slot:'head',level:1,armor:60,subArmor:[{level:1},{level:1}]},
  '6b47':{name:'6B47',slot:'head',level:3},
  '6b47m':{name:'6B47M',slot:'head',level:3},
  altyn:{name:'Altyn',slot:'head',level:5,subArmor:[{level:5},{level:5}]},
  kiver:{name:'Kiver-M',slot:'head',level:3,subArmor:[{level:3},{level:3}]},
  maska:{name:'Maska-1SCh',slot:'head',level:4,subArmor:[{level:4},{level:6}]},
  zsh12m:{name:'ZSh-1-2M',slot:'head',level:4,subArmor:[{level:4},{level:3}]},
  balaclava:{name:'巴拉克拉法面罩',slot:'face',level:1,detectableMult:.90},
  gp7:{name:'GP-7 防毒面具',slot:'face',level:1,detectableMult:.90},
  ballglasses:{name:'彈道眼鏡',slot:'face',level:1,armor:10,subArmor:[{level:1}]},
  paca:{name:'PACA 軟甲',slot:'top',level:3,coverageMult:0.78},
  '6b13':{name:'6B13',slot:'top',level:4,coverageMult:1.22},
  '6b13m':{name:'6B13-M',slot:'top',level:4,coverageMult:1.22},
  '6b23':{name:'6B23',slot:'top',level:4,coverageMult:1.07},
  '6b231':{name:'6B23-1',slot:'top',level:4,coverageMult:1.07},
  '6b232':{name:'6B23-2',slot:'top',level:5,coverageMult:1.07},
  zhuk6a:{name:'Zhuk-6a',slot:'top',level:6,coverageMult:1.0},
  zhuk3:{name:'Zhuk-3',slot:'top',level:3,coverageMult:1.07},
  defender2:{name:'Defender 2',slot:'top',level:5,coverageMult:1.54},
  cargopants:{name:'工裝褲',slot:'pants',level:1},
  workboots:{name:'工作靴',slot:'shoes',level:1},
  tactboots:{name:'戰術靴',slot:'shoes',level:1},
  lowaz:{name:'Lowa Zephyr',slot:'shoes',level:1},
  haix:{name:'Haix 軍靴',slot:'shoes',level:1},
  belleville:{name:'Belleville 軍靴',slot:'shoes',level:1},
  '6b45':{name:'6B45',slot:'top',level:6,coverageMult:1.0},
  redutm:{name:'Redut-M',slot:'top',level:5,coverageMult:1.54},
  bplarge:{name:'探險背包',slot:'backpack',armor:0,fixed:true},
};

const WEAPONS={
  aks74u:{name:'AKS-74U',slot:'primary',type:'突擊步槍',cal:'5.45x39',mag:TK_MAG.aks74u,modes:['掃射','長點射','短點射','點射'],rpm:650,range:0.55},
  aks74un:{name:'AKS-74UN',slot:'primary',type:'突擊步槍',cal:'5.45x39',mag:TK_MAG.aks74un,modes:['掃射','長點射','短點射','點射'],rpm:650,range:0.55},
  ak74:{name:'AK-74',slot:'primary',type:'突擊步槍',cal:'5.45x39',mag:TK_MAG.ak74,modes:['掃射','長點射','短點射','點射'],rpm:650,range:0.65},
  ak74n:{name:'AK-74N',slot:'primary',type:'突擊步槍',cal:'5.45x39',mag:TK_MAG.ak74n,modes:['掃射','長點射','短點射','點射'],rpm:650,range:0.65},
  ak74m:{name:'AK-74M',slot:'primary',type:'突擊步槍',cal:'5.45x39',mag:TK_MAG.ak74m,modes:['掃射','長點射','短點射','點射'],rpm:650,range:0.65},
  akm:{name:'AKM',slot:'primary',type:'突擊步槍',cal:'7.62x39',mag:TK_MAG.akm,modes:['掃射','長點射','短點射','點射'],rpm:600,range:0.65},
  akms:{name:'AKMS',slot:'primary',type:'突擊步槍',cal:'7.62x39',mag:TK_MAG.akms,modes:['掃射','長點射','短點射','點射'],rpm:600,range:0.6},
  akmn:{name:'AKMN',slot:'primary',type:'突擊步槍',cal:'7.62x39',mag:TK_MAG.akmn,modes:['掃射','長點射','短點射','點射'],rpm:600,range:0.65},
  ak103:{name:'AK-103',slot:'primary',type:'突擊步槍',cal:'7.62x39',mag:TK_MAG.ak103,modes:['掃射','長點射','短點射','點射'],rpm:600,range:0.65},
  ak104:{name:'AK-104',slot:'primary',type:'突擊步槍',cal:'7.62x39',mag:TK_MAG.ak104,modes:['掃射','長點射','短點射','點射'],rpm:600,range:0.6},
  ak105:{name:'AK-105',slot:'primary',type:'突擊步槍',cal:'5.45x39',mag:TK_MAG.ak105,modes:['掃射','長點射','短點射','點射'],rpm:650,range:0.55},
  ak12:{name:'AK-12',slot:'primary',type:'突擊步槍',cal:'5.45x39',mag:TK_MAG.ak12,modes:['掃射','長點射','短點射','點射'],rpm:700,range:0.65},
  asval:{name:'AS VAL',slot:'primary',type:'突擊步槍',cal:'9x39',mag:TK_MAG.asval,modes:['掃射','長點射','短點射','點射'],rpm:900,range:0.5},
  '9a91':{name:'9A-91',slot:'primary',type:'突擊步槍',cal:'9x39',mag:TK_MAG['9a91'],modes:['掃射','長點射','短點射','點射'],rpm:700,range:0.5},
  sr3m:{name:'SR-3M',slot:'primary',type:'突擊步槍',cal:'9x39',mag:TK_MAG.sr3m,modes:['掃射','長點射','短點射','點射'],rpm:900,range:0.5},
  vss:{name:'VSS Vintorez',slot:'primary',type:'狙擊槍',cal:'9x39',mag:TK_MAG.vss,modes:['掃射','長點射','短點射','點射'],rpm:900,range:0.55},
  svd:{name:'SVD',slot:'primary',type:'狙擊槍',cal:'7.62x54',mag:TK_MAG.svd,modes:['點射'],rpm:70,range:0.9},
  sv98:{name:'SV-98',slot:'primary',type:'狙擊槍',cal:'7.62x54',mag:TK_MAG.sv98,modes:['點射'],rpm:30,range:0.95},
  rpk16:{name:'RPK-16',slot:'primary',type:'機槍',cal:'5.45x39',mag:TK_MAG.rpk16,modes:['掃射','長點射','短點射','點射'],rpm:650,range:0.65},
  rpd:{name:'RPD',slot:'primary',type:'機槍',cal:'7.62x39',mag:TK_MAG.rpd,modes:['掃射','長點射','短點射'],rpm:700,range:0.7},
  rpdn:{name:'RPDN',slot:'primary',type:'機槍',cal:'7.62x39',mag:TK_MAG.rpd,modes:['掃射','長點射','短點射'],rpm:700,range:0.7},
  pkm:{name:'PKM',slot:'primary',type:'機槍',cal:'7.62x54',mag:TK_MAG.pkm,modes:['掃射','長點射','短點射'],rpm:650,range:0.7},
  pkp:{name:'PKP Pecheneg',slot:'primary',type:'機槍',cal:'7.62x54',mag:TK_MAG.pkp,modes:['掃射','長點射','短點射'],rpm:650,range:0.7},
  ash12:{name:'ASH-12',slot:'primary',type:'突擊步槍',cal:'12.7x55',mag:10,modes:['掃射','點射'],rpm:650,range:0.6},
  pp19:{name:'PP-19-01 Vityaz',slot:'primary',type:'衝鋒槍',cal:'9x19',mag:TK_MAG.pp19,modes:['掃射','長點射','短點射','點射'],rpm:700,range:0.45},
  pm:{name:'PM',slot:'secondary',type:'手槍',cal:'9x18',mag:TK_MAG.pm,modes:['點射'],rpm:120,range:0.35},
  pb:{name:'PB 微聲',slot:'secondary',type:'手槍',cal:'9x18',mag:TK_MAG.pb,modes:['點射'],rpm:120,range:0.35},
  mp443:{name:'MP-443 Grach',slot:'secondary',type:'手槍',cal:'9x19',mag:TK_MAG.mp443,modes:['點射'],rpm:120,range:0.4},
  aps:{name:'APS 斯捷奇金',slot:'secondary',type:'手槍',cal:'9x18',mag:TK_MAG.aps,modes:['掃射','長點射','短點射','點射'],rpm:750,range:0.35},
  mp133:{name:'MP-133',slot:'secondary',type:'霰彈槍',cal:'12x70',mag:TK_MAG.mp133,modes:['點射'],rpm:30,range:0.4},
  mp153:{name:'MP-153',slot:'secondary',type:'霰彈槍',cal:'12x70',mag:TK_MAG.mp153,modes:['點射'],rpm:70,range:0.42},
  mp155:{name:'MP-155',slot:'secondary',type:'霰彈槍',cal:'12x70',mag:TK_MAG.mp155,modes:['點射'],rpm:70,range:0.4},
  saiga12:{name:'Saiga-12',slot:'secondary',type:'霰彈槍',cal:'12x70',mag:5,modes:['掃射','點射'],rpm:450,range:0.45},
  toz106:{name:'TOZ-106',slot:'secondary',type:'霰彈槍',cal:'20x70',mag:TK_MAG.toz106,modes:['點射'],rpm:30,range:0.35,fireMode:'栓動'},
  ks23:{name:'KS-23',slot:'secondary',type:'霰彈槍',cal:'23x75',mag:TK_MAG.ks23,modes:['點射'],rpm:30,range:0.45},
  '6kh2':{name:'6Kh2',slot:'melee',type:'刺刀',dmg:25,penMM:3,modes:['近戰'],rpm:120,range:0.15},
  '6kh5':{name:'6Kh5',slot:'melee',type:'刺刀',dmg:26,penMM:3,modes:['近戰'],rpm:120,range:0.15},
  kukri:{name:'Kukri 彎刀',slot:'melee',type:'刀',dmg:32,penMM:3,modes:['近戰'],rpm:100,range:0.18},
  f1:{name:'F-1',slot:'throwable',type:'手榴彈',dmg:32,fragments:300,fragmentDamage:32,fuze:'delay',penMM:1,modes:['投擲'],rpm:60,range:0.6,explosive:true},
  rgd5:{name:'RGD-5',slot:'throwable',type:'手榴彈',dmg:36,fragments:350,fragmentDamage:36,fuze:'delay',penMM:1,modes:['投擲'],rpm:60,range:0.5,explosive:true},
  rgo:{name:'RGO',slot:'throwable',type:'手榴彈',dmg:22,fragments:600,fragmentDamage:22,fuze:'impact',penMM:1,modes:['投擲'],rpm:60,range:0.6,explosive:true},
  rgn:{name:'RGN',slot:'throwable',type:'手榴彈',dmg:22,fragments:600,fragmentDamage:22,fuze:'impact',penMM:1,modes:['投擲'],rpm:60,range:0.6,explosive:true},
  vog17:{name:'VOG-17',slot:'throwable',type:'手榴彈',dmg:36,fragments:300,fragmentDamage:36,fuze:'impact',penMM:1,modes:['投擲'],rpm:60,range:0.55,explosive:true},
  vog25:{name:'VOG-25',slot:'throwable',type:'手榴彈',dmg:263,fragments:35,fragmentDamage:263,fuze:'impact',penMM:1,modes:['投擲'],rpm:60,range:0.55,explosive:true},

/* ===== rev-rpg-tier: 五級火箭筒（敵方專用） =====
   slot:'rpg' —— 不在 primary/secondary/melee/throwable 任何玩家可裝備欄，
   enemyOnly 供批發枚舉處過濾。穿深／彈速／口徑寫在對應彈頭（AMMO），此表只描述發射器。 */
rpg18:  {name:'RPG-18 Mukha',   slot:'rpg', type:'火箭筒', enemyOnly:true, mag:1, modes:['點射'], rpm:12, range:0.60, aimY:0.85, burstFactor:0},
rpg22:  {name:'RPG-22 Kolos',   slot:'rpg', type:'火箭筒', enemyOnly:true, mag:1, modes:['點射'], rpm:12, range:0.65, aimY:0.85, burstFactor:0},
rpg26:  {name:'RPG-26 Aglen',   slot:'rpg', type:'火箭筒', enemyOnly:true, mag:1, modes:['點射'], rpm:12, range:0.70, aimY:0.85, burstFactor:0},
rpg7v2: {name:'RPG-7V2',        slot:'rpg', type:'火箭筒', enemyOnly:true, mag:1, modes:['點射'], rpm:12, range:0.80, aimY:0.85, burstFactor:0},
rpg27:  {name:'RPG-27 Tavolga', slot:'rpg', type:'火箭筒', enemyOnly:true, mag:1, modes:['點射'], rpm:12, range:0.85, aimY:0.85, burstFactor:0},
};

/* RPG 與載具 ATGM 同一族（聚能彈）：射流穿透與初速無關，對人員的毀傷來自背板剝落，按戰鬥部裝藥量定序，
   數值由統一換算式算出（見下方彈藥傷害體系說明）；檔位另由穿深表達。 */
/* ===== 全遊戲彈藥傷害值：單一換算體系 =====
   定義：dmg ＝ 該彈種命中單一目標時的總毀傷量。只描述彈藥本身：不含稀有度乘子、
   不含命中部位／護甲的分配機制（那些由戰鬥層負責）。
   統一換算式：D = K·√E_eff ，K = 1394，E_eff 以 MJ 計；三族只差 E_eff 的取法：
     ① 非裝藥（步槍／機槍／機炮穿甲彈／反器材）：E_eff = ½·m·v²（m 為彈頭整重，v 為槍口初速）
     ② 裝藥（高爆破片／熱壓）：E_eff = TNT 當量(kg) × 4.184 MJ/kg × 0.15
        （單一目標只能吃到破片雲的一小部分能量，其餘散失）
     ③ 聚能（RPG／ATGM／聚能炮彈）：E_eff = 戰鬥部裝藥量(kg) × 4.184 MJ/kg × 0.07
        （能量主要用於形成射流與穿深，而非破片殺傷）
   定標點：12.7×108mm B-32（48.3g／840m/s＝17.0kJ）→182；7.62×54mmR BT（9.6g／820m/s＝3.23kJ）→79。
   與塔科夫數值不同處，是因為塔科夫並非能量序（例：其 9×39 低於 7.62×54）；此處一律以現實彈道能量為準，
   塔科夫只作梯度參照。散彈的 dmg 為「每片彈丸」的傷害，命中時按 pellets 逐片結算。 */
const AMMO=/* rev-enemy-only: 敵方專用彈頭 —— 不進商人補給池、不進掉落、不預載圖示。
   cal 獨立（rpgXX），與任何玩家槍械口徑零交集。 */
{
  '9x18_pst':{name:'9×18mm PSt',cal:'9x18',dmg:27,penMM:1,rarity:'破舊'},
  '9x18_ps':{name:'9×18mm PS',cal:'9x18',dmg:27,penMM:2,rarity:'一般'},
  '9x18_pmm':{name:'9×18mm PMM',cal:'9x18',dmg:33,penMM:3,rarity:'庫存'},
  '9x18_psv':{name:'9×18mm PSV',cal:'9x18',dmg:26,penMM:1,rarity:'精品'},
  '9x18_sp7':{name:'9×18mm SP7',cal:'9x18',dmg:37,penMM:2,rarity:'傳奇'},
  '9x18_pbm_gzh':{name:'9×18mm PM PBM gzh',cal:'9x18',dmg:38,penMM:4,rarity:'傳奇'},
  '9x19_pbp':{name:'9×19mm PBP',cal:'9x19',dmg:36,penMM:6,rarity:'破舊'},
  '9x19_ap63':{name:'9×19mm AP 6.3',cal:'9x19',dmg:35,penMM:5,rarity:'一般'},
  '9x19_pst':{name:'9×19mm PSt',cal:'9x19',dmg:37,penMM:4,rarity:'庫存'},
  '9x19_pso':{name:'9×19mm PSO',cal:'9x19',dmg:40,penMM:2,rarity:'精品'},
  '9x19_cci':{name:'9×19mm Luger CCI',cal:'9x19',dmg:36,penMM:1,rarity:'傳奇'},
  '5.45_hp':{name:'5.45×39mm HP',cal:'5.45x39',dmg:51,penMM:3,rarity:'破舊'},
  '5.45_ps':{name:'5.45×39mm PS',cal:'5.45x39',dmg:88,penMM:6,rarity:'一般'},
  '5.45_bt':{name:'5.45×39mm BT',cal:'5.45x39',dmg:84,penMM:9,rarity:'庫存'},
  '5.45_bp':{name:'5.45×39mm BP',cal:'5.45x39',dmg:86,penMM:11,rarity:'精品'},
  '5.45_7n39':{name:'5.45×39mm 7N39',cal:'5.45x39',dmg:51,penMM:15,rarity:'傳奇'},
  '7.62_hp':{name:'7.62×39mm HP',cal:'7.62x39',dmg:64,penMM:3,rarity:'破舊'},
  '7.62_fmj':{name:'7.62×39mm FMJ',cal:'7.62x39',dmg:64,penMM:5,rarity:'一般'},
  '7.62_ps':{name:'7.62×39mm PS',cal:'7.62x39',dmg:64,penMM:7,rarity:'庫存'},
  '7.62_bp':{name:'7.62×39mm BP',cal:'7.62x39',dmg:64,penMM:11,rarity:'精品'},
  '7.62_ma':{name:'7.62×39mm MAI AP',cal:'7.62x39',dmg:62,penMM:13,rarity:'傳奇'},
  '7.62x54_hp':{name:'7.62×54mmR HP BT',cal:'7.62x54',dmg:83,penMM:5,rarity:'破舊'},
  '7.62x54_fmj':{name:'7.62×54mmR FMJ',cal:'7.62x54',dmg:79,penMM:6,rarity:'一般'},
  '7.62x54_ps':{name:'7.62×54mmR PS',cal:'7.62x54',dmg:79,penMM:8,rarity:'庫存'},
  '7.62x54_bt':{name:'7.62×54mmR BT',cal:'7.62x54',dmg:79,penMM:10,rarity:'精品'},
  '7.62x54_bs':{name:'7.62×54mmR BS',cal:'7.62x54',dmg:81,penMM:18,rarity:'傳奇'},
  '9x39_fmj':{name:'9×39mm FMJ',cal:'9x39',dmg:113,penMM:5,rarity:'破舊'},
  '9x39_sp5':{name:'9×39mm SP-5',cal:'9x39',dmg:113,penMM:6,rarity:'一般'},
  '9x39_pab9':{name:'9×39mm PAB-9',cal:'9x39',dmg:90,penMM:9,rarity:'精品'},
  '9x39_spp':{name:'9×39mm SPP',cal:'9x39',dmg:110,penMM:8,rarity:'庫存'},
  '9x39_sp6':{name:'9×39mm SP-6',cal:'9x39',dmg:110,penMM:10,rarity:'傳奇'},
  '12ga_buck':{name:'12/70 5.25mm 鹿彈',cal:'12x70',dmg:24,penMM:1,rarity:'破舊',pellets:8},
  '12ga_7mm':{name:'12/70 7mm 鹿彈',cal:'12x70',dmg:25,penMM:1,rarity:'一般',pellets:8},
  '12ga_express':{name:'12/70 6.5mm Express',cal:'12x70',dmg:24,penMM:1,rarity:'庫存',pellets:9},
  '12ga_magnum':{name:'12/70 8.5mm Magnum',cal:'12x70',dmg:27,penMM:2,rarity:'傳奇',pellets:8},
  '12.7_ps12':{name:'12.7×55mm PS12',cal:'12.7x55',dmg:54,penMM:7,rarity:'庫存',pellets:1},
  '12.7_ps12b':{name:'12.7×55mm PS12B',cal:'12.7x55',dmg:40,penMM:13,rarity:'傳奇',pellets:1},
  '12.7_ps12a':{name:'12.7×55mm PS12A',cal:'12.7x55',dmg:72,penMM:2,rarity:'傳奇',pellets:1},
  '20x70_5.6':{name:'20/70 5.6mm Buckshot',cal:'20x70',dmg:22,penMM:1,rarity:'破舊',pellets:8},
  '20x70_6.2':{name:'20/70 6.2mm Buckshot',cal:'20x70',dmg:24,penMM:1,rarity:'一般',pellets:8},
  '20x70_7.3':{name:'20/70 7.3mm Buckshot',cal:'20x70',dmg:25,penMM:1,rarity:'庫存',pellets:9},
  '20x70_7.5':{name:'20/70 7.5mm Buckshot',cal:'20x70',dmg:25,penMM:1,rarity:'精品',pellets:8},
  '20x70_devastator':{name:'20/70 Devastator',cal:'20x70',dmg:56,penMM:1,rarity:'傳奇',pellets:1},
  '23x75_shrapnel25':{name:'23×75mmR Shrapnel-25',cal:'23x75',dmg:21,penMM:1,rarity:'庫存',pellets:8},
  '23x75_shrapnel10':{name:'23×75mmR Shrapnel-10',cal:'23x75',dmg:19,penMM:1,rarity:'精品',pellets:8},
  /* 23x75_shrapnel10_legend 與 23x75_shrapnel10 是同一款彈（只差一個稀有度欄位）。
     稀有度現在由區域分布獨立擲出，不再需要「一彈種綁一稀有度」的重複 id：
     此 id 只為舊存檔相容保留，不進任何地區掉落池，避免同一款彈在池裡出現兩次。 */
  '23x75_shrapnel10_legend':{name:'23×75mmR Shrapnel-10',cal:'23x75',dmg:19,penMM:1,rarity:'傳奇',pellets:8},
  '23x75_barrikada':{name:'23×75mmR Barrikada',cal:'23x75',dmg:117,penMM:11,rarity:'傳奇',pellets:1},

/* ===== rev-rpg-tier: 五級火箭彈頭 =====
   penMM = 最高穿深（無 ERA 之 RHA 貫穿值）；裝甲側 base+ERA 為總等效，直接比較。
   dmg 依「統一換算式」計算（聚能族：戰鬥部裝藥量 × 4.184 MJ/kg × 0.07，再套 D = K·√E_eff）：
   PG-18 0.9kg→716、PG-22 1.65kg→969、PG-26 2.1kg→1093、PG-7V1 3.2kg→1350、PG-27V 4.5kg→1600。
   （係數 0.07 的依據：聚能彈對軟目標是射流＋背板崩落，射流本身約 0.5kg／1000m/s，實際帶走 250~270kJ。）
   梯度只由戰鬥部裝藥量決定（與載具 ATGM 同一族、同一條式）。cal 獨立（rpgXX），
   不與任何玩家槍械口徑重疊。speed 供彈道與 APS 閘門；caliberMM 供 APS 口徑閘門（>=40 通過）。 */
'pg18':  {name:'PG-18 破甲彈',   cal:'rpg64',  dmg:716, penMM:300, rarity:'破舊', caliberMM:64,   speed:114, enemyOnly:true },
'pg22':  {name:'PG-22 破甲彈',   cal:'rpg72',  dmg:969, penMM:400, rarity:'一般', caliberMM:72.5, speed:133, enemyOnly:true },
'pg26':  {name:'PG-26 破甲彈',   cal:'rpg72b', dmg:1093, penMM:440, rarity:'庫存', caliberMM:72.5, speed:144, enemyOnly:true },
'pg7v1': {name:'PG-7V1 破甲彈',  cal:'rpg93',  dmg:1350, penMM:500, rarity:'精品', caliberMM:93,   speed:300, enemyOnly:true },
'pg27':  {name:'PG-27V 串聯破甲彈', cal:'rpg105', dmg:1600, penMM:750, rarity:'傳奇', caliberMM:105, speed:130, enemyOnly:true },
}

/* ===== 肉傷機制：對軟目標（人體）的毀傷 =====
   同一發彈藥、同一次命中，兩個傷害值分工：
     dmg  基礎傷害＝動能／裝藥換算出的總毀傷量 → 只用於「護板損耗」（護甲耐久消耗）
     肉傷 對人體的毀傷量 ＝ dmg × F_構型 × 稀有度倍率 × 暴擊倍率 → 用於 HP 結算
   剩餘穿深 R ＝ penMM − 部位護甲等效，決定彈丸能在體內走多深
   （path ＝ min(部位弦長, R / 組織阻力)，見 09-damage.js applyDamage）；
   走完之後扣的 HP 用「肉傷」計算，護板消耗仍用「基礎傷害」計算。
   F_構型（依彈藥構型；現實依據是能量去向、彈芯變形與空腔效應，塔科夫梯度作參照）：
     標準被甲（鋼芯）  1.00  基準
     軟芯全被甲（鉛芯）1.10  命中後變形膨脹、把能量留在組織裡 → 組織毀傷更大；
                             塔科夫 9×18 PS/PSt ≈ 1.10、9×39 FMJ/SP-5 ≈ 1.06
     雙金屬芯軟彈      1.15  塔科夫 7.62×54 FMJ/BT ≈ 1.15（同彈道同口徑，靠構型分開）
     高爆/燃燒/曳光    1.30  破片與燃燒造成額外組織毀傷；塔科夫 HP/FMJ ≈ 1.27～1.31
     穿甲/硬芯        0.85  能量轉為穿深、留在體內的少；塔科夫 BP/FMJ ≈ 0.85～0.92、MAI/FMJ ≈ 0.84
     高速小口徑硬芯    1.20  暫時空腔大、毀傷面積大；塔科夫 SP7/PS ≈ 1.40（取保守值）
     空尖/獨頭        1.05  不翻滾，能量集中傳遞
     亞音速重彈        1.35  低速大質量彈在體內沉積能量多
     散彈/破片        1.00  每片是獨立傷口，總量由 pellets 決定
     炮彈/ATGM/RPG   1.00  對軟目標是爆炸毀傷，基礎傷害即總毀傷
   說明：基礎傷害相同但構型不同者，肉傷必須分開（例如 9×39 FMJ 與 SP-5：同彈重同初速，
   但 FMJ 是鉛芯球形彈、SP-5 是鋼芯彈 → 留在體內的能量不同 → 肉傷不同）。
   同構型同彈道者維持同值；塔科夫在此處的差異屬其自身平衡。 */
const FLESH_FACTOR = {
  /* 高爆／燃燒／曳光 */
  '5.45_hp':1.30, '7.62_hp':1.30, '7.62x54_hp':1.30,
  /* 軟芯全被甲（鉛芯變形、能量留在體內）與雙金屬芯軟彈 */
  '9x18_ps':1.10, '9x18_pmm':1.15, '9x19_pst':1.10, '9x19_cci':1.10,
  '7.62_fmj':1.10, '7.62_ps':1.07, '7.62x54_ps':1.10, '7.62x54_fmj':1.15,
  '9x39_fmj':1.10, '9x39_spp':1.10,
  /* 散彈：同動能不同構型（Express 破片較細） */
  '12ga_express':0.95,
  /* 穿甲／硬芯 */
  '9x18_pbm_gzh':0.85, '9x19_pbp':0.85, '9x19_ap63':0.85, '9x19_pso':0.85,
  '5.45_bp':0.85, '5.45_7n39':0.85, '7.62_bp':0.85, '7.62_ma':0.85, '7.62x54_bs':0.85,
  '9x39_pab9':0.85, '9x39_sp6':0.85, '12.7_ps12b':0.85, '23x75_barrikada':0.85,
  /* 高速小口徑硬芯 */
  '9x18_sp7':1.20, '12.7_ps12a':1.20,
  /* 空尖／獨頭 */
  '20x70_devastator':1.05,
  /* 亞音速重彈 */
  '12.7_ps12':1.35
};
function ammoFleshFactor(id){
  return (id && Object.prototype.hasOwnProperty.call(FLESH_FACTOR, id)) ? FLESH_FACTOR[id] : 1.00;
}
/* 肉傷值（未乘稀有度／暴擊）：基礎傷害 × 構型係數 */
function ammoFleshDamage(id, baseDmg){
  var def = (id && typeof AMMO !== 'undefined' && AMMO[id]) ? AMMO[id] : null;
  var base = (typeof baseDmg === 'number' && isFinite(baseDmg)) ? baseDmg : (def ? def.dmg : 0);
  return Math.round(base * ammoFleshFactor(id));
}
window.ammoFleshFactor = ammoFleshFactor;
window.ammoFleshDamage = ammoFleshDamage;

/* 遊戲 1～6 級直接對應 GOST Br1～Br6，不調整任何裝備的既有 level。
   護甲耐久＝參考彈的「單發護板消耗 × 現實抗彈發數」：
   - 參考彈＝該級護甲在現實中對應的典型威脅彈種，全部取遊戲內既有彈種，
     傷害值與彈藥表同一套換算（Br6 的 12.7×108 是車載 NSVT 的口徑，參照 B-32：
     48.3g／840m/s＝17.0kJ → 傷害 182；穿透 88 點（有效防彈等級 6）→ 現實 RHA 等效 20mm）。
   - 單發護板消耗與戰鬥結算同一條規則（見 09-damage.js applyDamage）：
     護板損耗＝基礎傷害 × 消耗穿深比例，比例＝min(總穿深, 護板等效) ÷ 總穿深；
     穿過去時只有打穿護板的那段穿深算在護板上，穿不過去時整發能量砸在護板上。
   - 護甲等級的耐久錨點使用一般稀有度參考彈的未加成傷害，避免把稀有度變體混入防具等級定義；
     實戰彈藥則一律按實際稀有度放大基礎傷害與肉傷，倉庫／配置介面仍只顯示未加成基礎值。
   - 可承受發數依現實抗彈發數取整，耐久＝單發護板消耗 × 可承受發數，逐級單調遞增：
     L1 270、L2 420、L3 560、L4 680、L5 810、L6 980（六級不再跳躍過大）。 */
const ARMOR_REFERENCE_ROUNDS={
  /* 參考彈＝該級護甲在現實中對應的典型威脅（口徑逐級變大），
     可承受發數依現實抗彈發數取整（參考彈越重、單發毀傷越大，能扛的發數越少），
     兩者相乘後總耐久隨等級遞增 —— 低等級不是「更耐用」，
     而是它承受的是威力小得多的彈種。 */
  1:[{name:'9×18mm PSt',dmg:27,penMM:1,rarity:'一般',hits:10}],
  2:[{name:'9×19mm AP 6.3',dmg:35,penMM:5,rarity:'一般',hits:15}],
  3:[{name:'5.45×39mm BP',dmg:86,penMM:11,rarity:'一般',hits:12}],
  4:[{name:'7.62×39mm BP',dmg:64,penMM:11,rarity:'一般',hits:13}],
  5:[{name:'7.62×54mmR BS',dmg:81,penMM:18,rarity:'一般',hits:15}],
  6:[{name:'12.7×108mm B-32',dmg:182,penMM:20,rarity:'一般',hits:6}]
};
function armorRoundConsumption(round,mm){
  if(!round||!mm)return 0;
  const penetration=round.penMM||0;
  if(penetration<=0)return 0;
  const dmg=Math.round(round.dmg);
  /* 與 09-damage.js applyDamage 同一條護板損耗規則：
     消耗穿深比例＝min(總穿深, 護板等效) ÷ 總穿深，再乘基礎傷害。
     穿不過去（總穿深 ≤ 護板等效）時彈藥全部能量砸在護板上 → 比例 1。 */
  return Math.round(dmg*Math.min(penetration,mm)/penetration);
}
function armorPartDurability(level){
  const rounds=ARMOR_REFERENCE_ROUNDS[level]||[],mm=ARMOR_LEVEL_TO_MM[level]||0;
  if(!mm)return 0;
  let durability=0;
  for(const round of rounds){
    const perShot=armorRoundConsumption(round,mm);
    if(perShot>durability) durability=perShot*(round.hits||1);
  }
  /* 部件耐久取整十：護板是結構件，不該出現零碎數值 */
  return Math.round(durability/10)*10;
}
function armorItemDurability(id){
  const def=ARMOR[id];
  if(!def||def.slot==='backpack')return 0;
  if(def.slot==='head'){
    if(def.subArmor&&def.subArmor.length){
      let total=0;
      for(const part of def.subArmor)total+=armorPartDurability(part.level);
      return total;
    }
    return armorPartDurability(def.level);
  }
  if(def.slot==='top')return Math.round(armorPartDurability(def.level)*(def.coverageMult||1));
  if(def.slot==='face'&&def.subArmor&&def.subArmor.length){
    let total=0;
    for(const part of def.subArmor)total+=armorPartDurability(part.level);
    return total;
  }
  return 0;
}
for(const _armorId in ARMOR){
  if(_armorId!=='bplarge')ARMOR[_armorId].armor=armorItemDurability(_armorId);
}

/* ===== rev-rpg-tier: 稀有度 → 發射器／彈頭（1:1） =====
   敵人產生端按此派發；發射器稀有度＝敵人稀有度（精度），彈頭稀有度＝AMMO.rarity（殺傷力）。 */
const RPG_TIERS = {
'破舊': { w:'rpg18',  a:'pg18'  },
'一般': { w:'rpg22',  a:'pg22'  },
'庫存': { w:'rpg26',  a:'pg26'  },
'精品': { w:'rpg7v2', a:'pg7v1' },
'傳奇': { w:'rpg27',  a:'pg27'  },
'具名': { w:'rpg27',  a:'pg27'  }
};
window.RPG_TIERS = RPG_TIERS;

/* 火箭筒操作時間：備便 → 測距 → 瞄準 → 擊發。
   每名火箭筒手只有 rpgAmmo = 1 的一次射擊；沒有後續準備或第二次發射。 */
const RPG_HANDLING = {
  _default:{ readyMs:1800, rangeMs:1500, aimMs:2000 },
  rpg18:    { readyMs:1800, rangeMs:1500, aimMs:2000 },
  rpg22:    { readyMs:1800, rangeMs:1500, aimMs:2000 },
  rpg26:    { readyMs:1800, rangeMs:1500, aimMs:2000 },
  rpg27:    { readyMs:1800, rangeMs:1500, aimMs:2000 },
  rpg7v2:   { readyMs:2000, rangeMs:1800, aimMs:2200 }
};
window.RPG_HANDLING = RPG_HANDLING;
;

const CONSUMABLES={bandage:{name:'繃帶',heal:25,healPct:0.10},water:{name:'瓶裝水',heal:15,healPct:0.05},painkiller:{name:'止痛藥',heal:20,healPct:0.08},splint:{name:'夾板',heal:20,healPct:0.08},tushonka:{name:'燉肉罐頭',heal:30,healPct:0.12},ai2:{name:'AI-2',heal:70,healPct:0.25},ifak:{name:'IFAK',heal:120,healPct:0.35},salewa:{name:'Salewa',heal:180,healPct:0.50},surv12:{name:'Surv12',heal:250,healPct:0.70}};
function calcConsumableHeal(item, medbayLv){
  if(!item || !item.id) return 0;
  const c = CONSUMABLES[item.id];
  if(!c) return 0;
  const rarityMult = RARITY_MULT[item.rarity] || 1;
  const maxHp = state.player.maxHp || 100;
  const base = (c.heal || 0) + (c.healPct || 0) * maxHp;
  const medbayMult = 1 + (medbayLv || 0) * 0.03;
  return Math.round(base * rarityMult * medbayMult);
}

const MATERIALS={wood:{name:'木材'},metal:{name:'金屬廢料'},screws:{name:'螺絲'},cloth:{name:'布料'},gears:{name:'齒輪'},electronics:{name:'電子零件'}};

const ITEM_WEIGHT = {
  aks74u:2.694,aks74un:2.735,ak74:3.3,ak74n:3.3,ak74m:3.605,akm:3.495,akms:3.495,akmn:3.495,
  ak103:3.605,ak104:3.605,ak105:3.2,ak12:3.606,asval:2.5,'9a91':2.452,sr3m:2.5,
  vss:2.6,svd:4.386,sv98:5.188,
  rpk16:3.017,rpd:7.4,rpdn:7.4,pkm:8.994,pkp:8.2,
  ash12:6.17,pp19:2.858,
  pm:0.73,pb:0.952,mp443:0.95,aps:1.021,
  mp133:3.54,mp153:3.6,mp155:3.4,saiga12:5.659,toz106:2.715,ks23:3.76,
  '6kh2':0.4,'6kh5':0.4,kukri:0.5,
  f1:0.6,rgd5:0.5,rgo:0.53,rgn:0.53,vog17:0.35,vog25:0.28,
  ssh68:1.5,sssh94:3.5,kolpak:1.9,'6b47':1.3,'6b47m':1.3,altyn:2.5,kiver:1.2,maska:2.6,zsh12m:3.7,
  balaclava:0.1,gp7:0.5,ballglasses:0.1,
  paca:3.5,'6b13':10.6,'6b13m':9.15,'6b23':7.9,'6b231':7.9,'6b232':10.5,zhuk6a:11.5,zhuk3:5.2,defender2:11.5,'6b45':13.5,redutm:9.5,
  cargopants:0.4,workboots:0.6,tactboots:0.7,lowaz:0.8,haix:0.75,belleville:0.8,
  bplarge:1.6,
  bandage:0.05,water:0.6,ai2:0.2,painkiller:0.1,tushonka:0.5,splint:0.1,salewa:1.0,ifak:0.5,surv12:1.5,
  wood:1.5,metal:2.5,screws:0.05,cloth:0.5,gears:0.3,electronics:0.4,
};
const AMMO_UNIT_WEIGHT = {
  '9x18':0.007,'9x19':0.009,'5.45x39':0.0105,'7.62x39':0.0165,'7.62x54':0.021,
  '9x39':0.017,'12x70':0.045,'12.7x55':0.068,'20x70':0.030,'23x75':0.08
};
const AMMO_ICON_BY_CAL = {
  '9x18':'918.png', '9x19':'919.png', '5.45x39':'545.png',
  '7.62x39':'76239.png', '7.62x54':'76254.png', '9x39':'939.png',
  '12x70':'12ga.png', '12.7x55':'12755.png',
  '23x75':'2375.png',
  '20x70':'2070.png'
};

const WEAPON_MOD_RULES={
  aks74u:{mags:[60],scopes:[],grips:['RK-1']},aks74un:{mags:[60],scopes:['1P87','PSO-1'],grips:['RK-1']},
  ak74:{mags:[60,95],scopes:[],grips:['RK-1']},
  ak74n:{mags:[60,95],scopes:['1P87','PSO-1'],grips:['RK-1']},ak74m:{mags:[60,95],scopes:['1P87','PSO-1'],grips:['RK-1']},
  akm:{mags:[75],scopes:[],grips:['RK-1']},akms:{mags:[75],scopes:[],grips:['RK-1']},akmn:{mags:[75],scopes:['1P87','PSO-1'],grips:['RK-1']},
  ak103:{mags:[75],scopes:['1P87','PSO-1'],grips:['RK-1']},ak104:{mags:[75],scopes:['1P87','PSO-1'],grips:['RK-1']},
  ak105:{mags:[60,95],scopes:['1P87','PSO-1'],grips:['RK-1']},ak12:{mags:[60,95],scopes:['1P87','PS320'],grips:['RK-1']},
  asval:{mags:[30],scopes:['PSO-1','1P87'],grips:['RK-1']},'9a91':{mags:[],scopes:['1P87','PSO-1'],grips:[]},sr3m:{mags:[],scopes:['1P87','PSO-1'],grips:[]},
  vss:{mags:[20,30],scopes:['1P87','PSO-1'],grips:['RK-1']},svd:{mags:[20],scopes:['1P87','PSO-1'],grips:[]},sv98:{mags:[],scopes:['1P59'],grips:[]},
  rpk16:{mags:[95],scopes:['1P87','PS320'],grips:['RK-1']},rpd:{mags:[],scopes:[],grips:[]},
  rpdn:{mags:[],scopes:['1P87','PSO-1'],grips:[]},
  pkm:{mags:[],scopes:[],grips:['RK-1']},
  pkp:{mags:[],scopes:['1P87','PSO-1'],grips:['RK-1']},ash12:{mags:[10,20],scopes:['1P87','PS320'],grips:['RK-1']},pp19:{mags:[],scopes:[],grips:[]},
  pm:{mags:[],scopes:[],grips:[]},pb:{mags:[],scopes:[],grips:[]},mp443:{mags:[],scopes:[],grips:[]},aps:{mags:[],scopes:[],grips:[]},saiga12:{mags:[5,10,20],scopes:['1P87'],grips:[]},
};
/* 商店商品與工作台使用同一配件鍵；口徑只作鍵值正規化，不改變顯示文字。 */
window.modPartKey=function(kind,cal,id){
  const calKey=String(cal||'').replace(/[^a-zA-Z0-9]+/g,'_');
  return kind==='mag'?'mod_mag_'+calKey+'_'+id:'mod_'+kind+'_'+id;
};
/* 稀有度同時考慮通用性、平台本體與加成；不再把所有配件壓成「一般」。 */
window.modPartRarity=function(kind,id){
  if(kind==='scope')return({'1P87':'一般','PSO-1':'庫存','PS320':'精品','1P59':'傳奇'})[id]||'庫存';
  if(kind==='grip')return id==='RK-1'?'庫存':'一般';
  if(kind!=='mag')return '一般';
  let best=0;
  for(const wid in WEAPON_MOD_RULES){
    const rules=WEAPON_MOD_RULES[wid],options=typeof getMagOptionsForWeapon==='function'?getMagOptionsForWeapon(wid):(rules.mags||[]);
    if(options.map(String).indexOf(String(id))<0)continue;
    const def=WEAPONS[wid],stock=def&&def.mag;
    if(!def||!(stock>0))continue;
    const ratio=Number(id)/stock;
    let score=ratio>=3?3:(ratio>=2?2:(ratio>=1.5?1:0));
    /* 高基準射程、機槍平台與大口徑平台，會放大同一件彈匣的實戰收益。 */
    if(def.range>=.65||def.type==='機槍'||def.cal==='12.7x55')score++;
    best=Math.max(best,score);
  }
  return ['一般','一般','庫存','精品','傳奇'][Math.min(4,best)];
};
window.modPartUnlocked=function(kind,baseId,id){
  const def=WEAPONS[baseId];
  if(!def)return false;
  const key=window.modPartKey(kind,def.cal,id);
  let unlocked=null;
  if(window.merchantShopModel&&typeof window.merchantShopModel.unlockedParts==='function')unlocked=window.merchantShopModel.unlockedParts();
  else if(typeof state!=='undefined'&&state.merchantShop)unlocked=state.merchantShop.unlockedParts;
  return !!(unlocked&&unlocked[key]);
};
/* rev-mod-truth: 瞄具距離加成（命中加成已廢，見 _modEffects） */
const SCOPE_RANGE_BONUS = { '1P87': 0.20, 'PSO-1': 0.50, 'PS320': 0.50, '1P59': 0.80 };
/* rev-scope-sort: 瞄具排序唯一真相源 —— 一律按「射程增益」由小到大。
   同值時以顯示名稱穩定排序，避免不同槍枝的選單順序不一致。 */
window._scopeRangeBonus = function(id){
  return (typeof SCOPE_RANGE_BONUS !== 'undefined' && SCOPE_RANGE_BONUS[id]) || 0;
};
window._sortScopesAsc = function(a, b){
  var ra = window._scopeRangeBonus(a), rb = window._scopeRangeBonus(b);
  if(ra !== rb) return ra - rb;
  var na = (typeof SCOPE_NAME !== 'undefined' && SCOPE_NAME[a]) || String(a);
  var nb = (typeof SCOPE_NAME !== 'undefined' && SCOPE_NAME[b]) || String(b);
  return String(na).localeCompare(String(nb), 'zh-Hant');
};

const GRIP_NAME = { 'RK-1': 'RK-1 戰術握把' };
/* rev-fix-grip-map: id 短碼映射（display 用原名，id 用短碼） */
const GRIP_ID_SHORT = { 'RK-1': 'g' };

const SCOPE_NAME={'1P87':'1P87 全息','PSO-1':'PSO-1 光學','PS320':'PS320 光學','EKP-8-02':'EKP-8-02 紅點','PK-06':'PK-06 紅點','1P59':'1P59 Hyperion 高倍鏡'};
window.modPartDisplayName=function(id){
  const key=String(id||'');
  if(key.startsWith('mod_scope_')){const part=key.slice(10);return (typeof SCOPE_NAME!=='undefined'&&SCOPE_NAME[part])||part;}
  if(key.startsWith('mod_grip_')){const part=key.slice(9);return (typeof GRIP_NAME!=='undefined'&&GRIP_NAME[part])||part;}
  if(key.startsWith('mod_mag_')){
    const parts=key.slice(8).split('_'),count=parts.pop(),cal=parts.join('_').replace(/x/g,'×').replace(/_/g,'.');
    return cal+' '+count+' 發彈匣';
  }
  return key;
};

const SEEDS = {
  seed_potato: { name:'馬鈴薯種子', cropId:'crop_potato', growMs:1200000, baseYield:3, rotMs:1800000, autoCleanMs:600000, cleanupMs:5000, img:'seed_potato' },
  seed_carrot: { name:'胡蘿蔔種子', cropId:'crop_carrot', growMs:2100000, baseYield:2, rotMs:1800000, autoCleanMs:600000, cleanupMs:5000, img:'seed_carrot' },
  seed_cabbage:{ name:'捲心菜種子', cropId:'crop_cabbage',growMs:1500000, baseYield:2, rotMs:1800000, autoCleanMs:600000, cleanupMs:5000, img:'seed_cabbage' },
  seed_beet:   { name:'甜菜種子',   cropId:'crop_beet',   growMs:1800000, baseYield:3, rotMs:1800000, autoCleanMs:600000, cleanupMs:5000, img:'seed_beet' },
  seed_wheat:  { name:'小麥種子',   cropId:'crop_wheat',  growMs:2700000, baseYield:4, rotMs:1800000, autoCleanMs:600000, cleanupMs:5000, img:'seed_wheat' }
};
const CROP_BASE_FOOD = { crop_potato:2, crop_carrot:3, crop_cabbage:3, crop_beet:4, crop_wheat:5 };
function cropFoodValue(cropId, rarity){
  const base = CROP_BASE_FOOD[cropId] || 1;
  const mult = RARITY_MULT[rarity] || 1;
  return Math.max(1, Math.round(base * mult));
}
const CROPS = {
  crop_potato: { name:'馬鈴薯', img:'crop_potato' },
  crop_carrot: { name:'胡蘿蔔', img:'crop_carrot' },
  crop_cabbage:{ name:'捲心菜', img:'crop_cabbage' },
  crop_beet:   { name:'甜菜',   img:'crop_beet' },
  crop_wheat:  { name:'小麥',   img:'crop_wheat' }
};
const GARDEN_EXTRAS = {
  liquor: { name: '私酒', img: 'liquor', desc: '由蒸餾室釀造' }
};
function _gardenStorageKind(id){
  if(typeof SEEDS !== 'undefined' && SEEDS[id]) return 'seed';
  if(typeof CROPS !== 'undefined' && CROPS[id]) return 'crop';
  if(typeof GARDEN_EXTRAS !== 'undefined' && GARDEN_EXTRAS[id]) return 'crop';
  return null;
}
function _gardenStorageItemIcon(id, size, fallbackIcon){
  if(typeof SEEDS !== 'undefined' && SEEDS[id]) return seedImgHtml(id, size);
  if(typeof CROPS !== 'undefined' && CROPS[id]) return cropImgHtml(id, size);
  if(typeof GARDEN_EXTRAS !== 'undefined' && GARDEN_EXTRAS[id]){
    return itemIconImage('icons/garden/' + GARDEN_EXTRAS[id].img + '.png',size);
  }
  return fallbackIcon || '?';
}

const LEGEND_AMMO_POOL = [
  '5.45_7n39','7.62_ma','7.62x54_bs','9x39_sp6','9x18_sp7',
  '9x19_cci','12ga_magnum','12.7_ps12b','20x70_devastator','23x75_barrikada'
];
const LEGEND_THROW_POOL = ["f1","rgd5","rgo","rgn","vog17","vog25"];

const ALL_ITEMS={};
Object.assign(ALL_ITEMS,ARMOR,WEAPONS,AMMO,CONSUMABLES,MATERIALS,SEEDS,CROPS);
/* 商店配件與一般物品共用唯一定義入口；詳情、圖標和名稱不再各自判斷。 */
function _modPartItemDef(id){
  const key=String(id||'');
  let kind='',partId='',cal='';
  if(key.startsWith('mod_scope_')){kind='scope';partId=key.slice(10);}
  else if(key.startsWith('mod_grip_')){kind='grip';partId=key.slice(9);}
  else if(key.startsWith('mod_mag_')){
    kind='mag';const parts=key.slice(8).split('_');partId=parts.pop()||'';
    cal=parts.join('_').replace(/x/g,'×').replace(/_/g,'.');
  }else return null;
  if(!partId)return null;
  return {id:key,name:window.modPartDisplayName(key),modPart:true,partKind:kind,partId:partId,cal:cal,rarity:window.modPartRarity(kind,partId)};
}
function itemDef(id){
  if(ALL_ITEMS[id])return ALL_ITEMS[id];
  const def=_modPartItemDef(id);
  if(def)ALL_ITEMS[id]=def;
  return def||null;
}
/* 所有模式的物品顯示名唯一出口；戰鬥核心不依賴 UI 文件載入。 */
const UI_ITEM_SHORT_NAMES={
  asval:'AS VAL',maska:'Maska',balaclava:'Balaclava',gp7:'GP-7',ballglasses:'6B50',
  defender2:'Defender 2',lowaz:'Lowa',ifak:'IFAK',salewa:'Salewa',surv12:'Surv12',ai2:'AI-2'
};
function uiItemDisplayName(id, def){
  const _id = String(id || '').split('@')[0];
  const d = def || (_id && typeof itemDef === 'function' ? itemDef(_id) : null);
  if(_id.startsWith('mod_')&&typeof window.modPartDisplayName==='function')return window.modPartDisplayName(_id);
  if(d&&d.named&&d.baseId){
    const base=typeof itemDef==='function'?itemDef(d.baseId):null;
    return uiItemDisplayName(d.baseId,base);
  }
  if(UI_ITEM_SHORT_NAMES[_id])return UI_ITEM_SHORT_NAMES[_id];
  if(_id && typeof AMMO !== 'undefined' && AMMO[_id] && typeof ammoShortName==='function') return ammoShortName(_id, AMMO[_id]);
  let name=(d&&d.name)||_id||'';
  const simple=(typeof WEAPONS!=='undefined'&&WEAPONS[_id])||(typeof ARMOR!=='undefined'&&ARMOR[_id]);
  if(simple)name=name.split(/\s+/)[0];
  return name;
}

function resolveIconId(id){
  if(!id) return '';
  /* rev-fix-id-suffix: 清理误加的 .png 后缀（导出数据问题） */
  id = String(id).replace(/\.png$/i, '');
  if(isNamedWeaponId(id)){
    const _p = parseNamedId(id);
    if(_p) return _p.baseId;
  }
  /* rev-fix-ammo-icon-redirect: AMMO id → 口徑圖標名（去掉 .png）。
   * 載員帶 ammo_handler 天賦可裝備彈藥箱，primaryWeapon 為 AMMO id，
   * 渲染需走口徑圖標（76239.png 而非 7.62_ma.png），避免 404。 */
  if(typeof AMMO !== 'undefined' && AMMO[id] && AMMO[id].cal){
    const f = AMMO_ICON_BY_CAL[AMMO[id].cal];
    if(f) return f.replace(/\.png$/i, '');
  }
  return id;
}

/* 內容雜湊是已納管 PNG 的唯一版本；舊 map 僅保留給尚未進清單的外部資源。 */
function assetSuffix(path){
  if(!path) return "";
  if(window.AssetStore){
    window.AssetStore.observe(path);
    var contentSuffix = window.AssetStore.suffix(path);
    if(contentSuffix) return contentSuffix;
  }
  var v = (window._ASSET_VERSIONS && window._ASSET_VERSIONS[path]) || "";
  return v ? ("?v=" + v) : "";
}
function _loadAssetMap(){
  try {
    var raw = localStorage.getItem(ASSET_MAP_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch(e){ return {}; }
}
window._ASSET_VERSIONS = window._ASSET_VERSIONS || _loadAssetMap();
function rarityBg(rarity){return RARITY_BG[rarity]||'#151210';}

function fmtNum(n){
  if(n == null || isNaN(n)) return "0";
  const v = Math.floor(Math.abs(n));
  const sign = n < 0 ? "-" : "";
  if(v < 10000) return sign + v;
  if(v < 1000000) return sign + Math.round(v / 1000) + "K";
  if(v < 10000000) return sign + (v / 1000000).toFixed(1) + "M";
  return sign + Math.round(v / 1000000) + "M";
}

window.getItemIconPathForSide = function(id, flip){
  var base = window.getItemIconPath(id);
  if(!flip || !base) return base;
  var match = /^icons\/weapons\/(named\/)?([^/]+)\.png$/i.exec(base);
  if(!match) return base;
  var left = 'icons/weapons/' + (match[1] || '') + 'left/' + match[2] + '.png';
  var assets = window.WASTELAND_ASSET_MANIFEST && window.WASTELAND_ASSET_MANIFEST.assets;
  return assets && assets[left] ? left : base;
};

window.getItemIconPath = function(id){
  /* rev-fix-iconpath: 具名武器路径 */
  var _pn_ic = (typeof parseNamedId === "function") ? parseNamedId(id) : null;
  if(_pn_ic){
    var _nid_ic = _pn_ic.baseId + "_" + (_pn_ic.mag === null ? "x" : _pn_ic.mag) + "_" + (_pn_ic.scope === null ? "x" : _pn_ic.scope) + "_" + (_pn_ic.grip === null ? "x" : _pn_ic.grip);
    return "icons/weapons/named/" + _nid_ic + ".png";
  }

  if(!id) return '';
  /* rev-fix-id-suffix: 清理误加的 .png 后缀 */
  id = String(id).replace(/\.png$/i, '');
  /* 後勤配置條目可能是 '彈種@稀有度' → 圖標路徑必須用純 id，否則拼出 404。 */
  if(id.indexOf('@') >= 0) id = id.split('@')[0];
  if(typeof SEEDS !== 'undefined' && SEEDS[id]){
    var _img = SEEDS[id].img || id;
    return 'icons/garden/seeds/' + _img + '.png';
  }
  if(typeof CROPS !== 'undefined' && CROPS[id]){
    var _img2 = CROPS[id].img || id;
    return 'icons/garden/crops/' + _img2 + '.png';
  }
  if(typeof GARDEN_EXTRAS !== 'undefined' && GARDEN_EXTRAS[id]){
    return 'icons/garden/' + GARDEN_EXTRAS[id].img + '.png';
  }
  if(typeof AMMO !== 'undefined' && AMMO[id] && AMMO[id].cal){
    var f = (typeof AMMO_ICON_BY_CAL !== 'undefined') ? AMMO_ICON_BY_CAL[AMMO[id].cal] : null;
    if(f) return 'icons/ammo/' + f;
  }
  if(typeof WEAPONS !== 'undefined' && WEAPONS[id]) return 'icons/weapons/' + id + '.png';
  if(typeof ARMOR !== 'undefined' && ARMOR[id]) return 'icons/armor/' + id + '.png';
  if(typeof CONSUMABLES !== 'undefined' && CONSUMABLES[id]) return 'icons/consumables/' + id + '.png';
  if(isNamedWeaponId(id)){
    var parts = id.split('_');
    if(parts.length >= 2 && WEAPONS[parts[1]]){
      /* rev-fix-scope-short: scope → c/l 短碼；grip → g 短碼 */
      var _scopeShort = { '1P87': 'c', 'PSO-1': 'l', 'PS320': 'l', '1P59': 'l' };
      var _gripShort = { 'RK-1': 'g' };
      var _normId = id;
      if(parts.length === 5){
        var _base = parts[1], _mag = parts[2], _scope = parts[3], _grip = parts[4];
        var _newScope = _scopeShort[_scope] || _scope;
        var _newGrip = _gripShort[_grip] || _grip;
        if(_newScope !== _scope || _newGrip !== _grip){
          _normId = _base + '_' + _mag + '_' + _newScope + '_' + _newGrip;
        }
      }
      return 'icons/weapons/named/' + _normId + '.png';
    }
  }
  return 'icons/items/' + id + '.png';
};

/* 所有 PNG（物品、通貨、功能圖）共用同一份離線幾何；運行時不再各寫縮放公式。 */
function itemIconSizeAttrs(path,size){
  const s=size||24,g=window.ITEM_ICON_GEOMETRY&&window.ITEM_ICON_GEOMETRY[path];
  /* 百分比尺寸：跟著容器（後院地塊）縮放，不寫死 px。 */
  if(typeof s==='string'&&s.charAt(s.length-1)==='%') return ' style="width:'+s+';height:'+s+';object-fit:contain"';
  const base='width:'+s+'px;height:'+s+'px;object-fit:contain';
  if(!g)return ' style="'+base+'"';
  return ' data-icon-fit style="--ui-iw:min('+g[2]+'cqw,'+g[3]+'cqh);--ui-hh:calc(var(--ui-iw)*'+g[6]+'/2);--ui-tx:'+(-g[0])+'%;--ui-ty:'+(-g[1])+'%;'+base+'"';
}
function itemIconImage(path,size,fallbackPath){
  const s=size||24;
  const suffix=assetSuffix(path),revision=path.indexOf('icons/consumables/')===0?((suffix?'&':'?')+'v=20261223-original'):'';
  const fallback=fallbackPath ? ' onerror="this.onerror=null;this.src=\''+fallbackPath+assetSuffix(fallbackPath)+'\'"' : '';
  return `<img src="${path}${suffix}${revision}"${itemIconSizeAttrs(path,s)}${fallback} alt="">`;
}
function uiIconHtml(key,size,path,kind){
  const p=path||('icons/ui/'+key+'.png'),s=size||16,type=kind||'ui';
  const slot=(typeof s==='string'&&s.charAt(s.length-1)==='%')?('width:'+s+';height:'+s):('width:'+s+'px;height:'+s+'px');
  return '<span class="ui-icon-slot '+type+'-icon-slot" data-icon-key="'+key+'" style="'+slot+'"><img class="ui-icon '+type+'-icon" src="'+p+assetSuffix(p)+'"'+itemIconSizeAttrs(p,s)+' alt=""></span>';
}
window.uiIconHtml=uiIconHtml;
const UI_GARDEN_STATUS_PATHS = {
  fertilized:'icons/garden/ui/fertilized.png',
  cleaning:'icons/garden/ui/cleaning.png',
  working:'icons/garden/ui/working.png',
  resting:'icons/garden/ui/resting.png',
  surrender:'icons/garden/ui/surrender.png',
  'station-assigned':'icons/garden/ui/station-assigned.png'
};
function uiStaticIconHtml(key,size){
  const path=UI_GARDEN_STATUS_PATHS[key]||('icons/ui/'+key+'.png');
  return uiIconHtml(key,size,path,'ui-static');
}
window.uiStaticIconHtml=uiStaticIconHtml;
function uiStatusDotHtml(tone,label){
  const allowed=['running','warning','error'],kind=allowed.indexOf(tone)>=0?tone:'warning';
  return '<span class="ui-status-dot '+kind+'" title="'+escapeHtml(label||'')+'" aria-label="'+escapeHtml(label||'')+'"></span>';
}
window.uiStatusDotHtml=uiStatusDotHtml;
/* 完成、已擁有與目前選中都使用清晰的 selected PNG，不再退回舊深綠描邊版本。 */
function uiCheckMark(size){return uiStaticIconHtml('check-selected',size||14);}
window.uiCheckMark=uiCheckMark;
/* 圖標語義只有三類：itemIcon＝實物；equivalentIconHtml＝等值通貨；categoryIconHtml＝通用類別。
   類別不是商品入口，實物也不能因名稱相同而改走等值圖。 */
const EQUIVALENT_ICON_PATHS={food:'icons/currency/food.png',liquor:'icons/currency/liquor.png',ammo:'icons/currency/ammo.png',crop:'icons/currency/crop.png'};
const CATEGORY_ICON_PATHS={seed:'icons/ui/seed.png',grenade:'icons/ui/grenade.png'};
function equivalentIconHtml(id,size){
  const path=EQUIVALENT_ICON_PATHS[id];
  return path?uiIconHtml(id,size,path,'equivalent'):'';
}
function categoryIconHtml(id,size){
  const path=CATEGORY_ICON_PATHS[id];
  return path?uiIconHtml(id,size,path,'category'):'';
}
window.equivalentIconHtml=equivalentIconHtml;
window.categoryIconHtml=categoryIconHtml;
const UI_TEXT_ICON_RENDERERS={
  '{seed}':function(size){return categoryIconHtml('seed',size);},
  '{grenade}':function(size){return categoryIconHtml('grenade',size);},
  '{food}':function(size){return equivalentIconHtml('food',size);},
  '{ammo}':function(size){return equivalentIconHtml('ammo',size);},
  /* 摘要混合各稀有度產物，必須用抽象等值圖；實物卡仍由 itemIcon 顯示產品。 */
  '{liquor}':function(size){return equivalentIconHtml('liquor',size);},
  '{crop}':function(size){return equivalentIconHtml('crop',size);}
};
const UI_LEGACY_EMOJI_RE=/\p{Extended_Pictographic}|[\uFE0E\uFE0F\u200D]/gu;
function stripLegacyEmojiText(value){ return String(value==null?'':value).replace(UI_LEGACY_EMOJI_RE,''); }
window.stripLegacyEmojiText=stripLegacyEmojiText;
const LOG_INLINE_ICON_SIZE=14;
function uiTextWithIcons(text){
  const src=String(text==null?'':text),re=/\{seed\}|\{grenade\}|\{food\}|\{ammo\}|\{liquor\}|\{crop\}/g;
  let out='',last=0,m;
  while((m=re.exec(src))){
    out+=escapeHtml(src.slice(last,m.index));
    out+=UI_TEXT_ICON_RENDERERS[m[0]](LOG_INLINE_ICON_SIZE);
    last=m.index+m[0].length;
  }
  return out+escapeHtml(src.slice(last));
}
window.uiTextWithIcons=uiTextWithIcons;
function itemIcon(id,size){
  const s=size||24;
  if(!id) return "";
  if(typeof SEEDS!=="undefined" && SEEDS[id]){
    const _img = SEEDS[id].img || id;
    return itemIconImage("icons/garden/seeds/" + _img + ".png",s);
  }
  if(typeof CROPS!=="undefined" && CROPS[id]){
    const _img = CROPS[id].img || id;
    return itemIconImage("icons/garden/crops/" + _img + ".png",s);
  }
  const ammoDef=AMMO[id];
  if(ammoDef && ammoDef.cal){
    const f=AMMO_ICON_BY_CAL[ammoDef.cal];
    if(f)return itemIconImage("icons/ammo/" + f,s);
  }
  return itemIconImage(window.getItemIconPath(id),s);
}
function seedImgHtml(seedId, size){
  const s = (typeof SEEDS !== 'undefined') ? SEEDS[seedId] : null;
  if(!s) return categoryIconHtml('seed',size||16);
  const img = s.img || seedId;
  return itemIconImage("icons/garden/seeds/" + img + ".png",size||24);
}
function cropImgHtml(cropId, size){
  const c = (typeof CROPS !== 'undefined') ? CROPS[cropId] : null;
  if(!c) return '?';
  const img = c.img || cropId;
  return itemIconImage("icons/garden/crops/" + img + ".png",size||24);
}
function cropStageImgHtml(cropId, stage, size){
  const c = (typeof CROPS !== 'undefined') ? CROPS[cropId] : null;
  if(!c) return '?';
  const img = c.img || cropId;
  let folder, file;
  if(stage === 'sprout'){ folder = 'sprouts'; file = 'sprout_' + img; }
  else if(stage === 'rotten'){ folder = 'rotten'; file = 'rotten_' + img; }
  else { folder = 'mature'; file = 'mature_' + img; }
  const _p = "icons/garden/" + folder + "/" + file + ".png";
  const fallback = stage === 'mature' ? 'icons/garden/crops/' + img + '.png' : null;
  return itemIconImage(_p,size||24,fallback);
}
function buildingIcon(id){
  const _p="icons/buildings/"+id+".png";
  /* 建築圖示用於建築場景與一般列表，不套用物品卡片像素幾何。 */
  return `<img src="${_p}${assetSuffix(_p)}" alt="">`;
}

/* rev-fix-fmt-item-span: 正式定义，不再依赖 25-boot 底部兜底。
 * 所有 fmtItemSpan(...) 调用方（pushLog、_gardenLog、_gardenRaidLogBattle 等）都期望它一直存在。 */
function fmtItemSpan(id, r, c){
  var d = (typeof itemDef === 'function') ? itemDef(id) : null;
  var nm = d ? d.name : id;
  var rc = (typeof rarityClass === 'function') ? rarityClass(r) : ('r-' + r);
  return '<span class="' + rc + ' itm" data-iid="' + id + '" data-irar="' + r + '">' + nm + '×' + fmtNum(c) + '</span>';
}

async function probeAssetVersion(force){
  if(location.protocol === "file:" || !window.AssetStore) return false;
  var result = await (window.AssetStore.fullReady || window.AssetStore.ready);
  if(!result || !result.ok) return false;
  var changed = !!(result.previousVersion && result.previousVersion !== result.version);
  if(!changed) return false;
  if(typeof _clearHeroImgCache === "function") _clearHeroImgCache();
  else if(typeof heroImgCache !== "undefined") heroImgCache.clear();
  if(typeof _imgCache !== "undefined"){ try { _imgCache.clear(); } catch(e){} }
  return true;
}

function itemCat(id){if(typeof SEEDS!=='undefined'&&SEEDS[id])return 'seed';if(typeof CROPS!=='undefined'&&CROPS[id])return 'crop';if(ARMOR[id])return 'armor';if(WEAPONS[id])return 'weapon';if(AMMO[id])return 'ammo';if(CONSUMABLES[id])return 'consume';if(MATERIALS[id])return 'material';const d=ALL_ITEMS[id];if(d&&d.named)return 'weapon';if(d&&d.modPart)return 'mod';return 'misc';}
function hasVariableRarity(id){const d=ALL_ITEMS[id];if(d&&d.named)return false;const c=itemCat(id);return c==='armor'||c==='weapon'||c==='consume'||c==='material';}
function rollRarity(){const r=Math.random();if(r<0.35)return '破舊';if(r<0.65)return '一般';if(r<0.85)return '庫存';if(r<0.97)return '精品';return '傳奇';}
function isFixedItem(id){const d=ARMOR[id];return d&&d.fixed===true;}
function getDefaultAmmo(cal){for(const k in AMMO){if(AMMO[k].cal===cal&&AMMO[k].rarity==='一般')return k;}for(const k in AMMO){if(AMMO[k].cal===cal)return k;}return null;}
function getAmmoByRarity(cal, targetRarity){
  if(!cal) return null;
  var tIdx = RARITY_ORDER.indexOf(targetRarity);
  if(tIdx < 0) return getDefaultAmmo(cal);
  var best = null, bestDiff = 999;
  for(const k in AMMO){
    if(AMMO[k].cal !== cal) continue;
    var dIdx = RARITY_ORDER.indexOf(AMMO[k].rarity);
    if(dIdx < 0 || dIdx < tIdx) continue;
    var diff = dIdx - tIdx;
    if(diff === 0) return k;
    if(diff < bestDiff){ best = k; bestDiff = diff; }
  }
  if(best) return best;
  var bestIdx2 = -1;
  for(const k in AMMO){
    if(AMMO[k].cal !== cal) continue;
    var dIdx2 = RARITY_ORDER.indexOf(AMMO[k].rarity);
    if(dIdx2 < 0) continue;
    if(dIdx2 > bestIdx2){ best = k; bestIdx2 = dIdx2; }
  }
  return best;
}
function getMeleeHits(rpm){return Math.max(1,Math.round((rpm||60)*MELEE_DURATION/60));}

function namedWeaponName(baseId,mag,scope,grip){
  const base=WEAPONS[baseId]||ALL_ITEMS[baseId];
  if(!base)return '未知';
  const parts=[base.name];
  if(mag && mag!==base.mag) parts.push(mag);
  if(scope) parts.push(scope);
  if(grip) parts.push(grip);
  return parts.join('_');
}
/* rev-fix-scope-id-short: 瞄具 id 短码映射（與 getItemIconPath 一致） */
const SCOPE_ID_SHORT = { '1P87': 'c', 'PSO-1': 'l', 'PS320': 'l', '1P59': 'l' };
function getNamedId(baseId,mag,scope,grip){
  const base=WEAPONS[baseId];
  const normMag = (mag && base && mag !== base.mag) ? mag : 'x';
  const normScope = scope ? ((typeof SCOPE_ID_SHORT!=='undefined' && SCOPE_ID_SHORT[scope]) || scope) : 'x';
  const normGrip = grip ? ((typeof GRIP_ID_SHORT!=='undefined' && GRIP_ID_SHORT[grip]) || grip) : 'x';
  return baseId + '_' + normMag + '_' + normScope + '_' + normGrip;
}
function getOrCreateNamedItem(baseId,mag,scope,grip){
  const id=getNamedId(baseId,mag,scope,grip);
  if(!ALL_ITEMS[id]){
    const base=WEAPONS[baseId];
    const name=namedWeaponName(baseId,mag,scope,grip);
    const effMag=(mag&&mag>base.mag)?mag:base.mag;
    const baseRange=(typeof WEAPON_COMBAT_RANGE!=='undefined'&&WEAPON_COMBAT_RANGE[base.type])||15;
    const scopeRangeMult=scope?((typeof SCOPE_RANGE_BONUS!=='undefined'&&SCOPE_RANGE_BONUS[scope])||0):0;
    const combatRange=Math.round(baseRange*(1+scopeRangeMult)*100)/100;
    ALL_ITEMS[id]={name:name,slot:base.slot,type:base.type,cal:base.cal,mag:effMag,modes:base.modes,rpm:base.rpm,range:base.range,named:true,scope:scope||null,baseId:baseId,grip:grip||null,combatRange:combatRange};
  }
  return id;
}
function isProfMaxed(weaponType){return Math.floor(state.proficiency[weaponType]||0)>=MAX_PROF_LEVEL;}
function calcModCost(baseId,mag,scope,grip){
  const cost={};
  const baseMag=WEAPONS[baseId].mag;
  if(mag && mag>baseMag){
    cost.metal=(cost.metal||0)+50+Math.ceil((mag-baseMag)/2)*10;
    cost.screws=(cost.screws||0)+30;
    cost.gears=(cost.gears||0)+15;
  }
  if(scope){
    cost.electronics=(cost.electronics||0)+80;
    cost.metal=(cost.metal||0)+30;
    cost.gears=(cost.gears||0)+25;
    cost.screws=(cost.screws||0)+20;
  }
  /* rev-fix-grip-cost-v2: 握把 RK-1 = 金屬 + 螺絲 + 齒輪 */
  if(grip){
    cost.metal=(cost.metal||0)+15;
    cost.screws=(cost.screws||0)+20;
    cost.gears=(cost.gears||0)+10;
  }
  return cost;
}
/* rev-wk-live-wb: 配件加成（與工作台等級無關），供動態計時 */
function calcModExtra(baseId,mag,scope,grip){
  const bm = WEAPONS[baseId].mag;
  let extra = 0;
  if(mag && mag > bm) extra += 0.05 + (mag-bm) * 0.002;
  if(scope) extra += 0.10;
  if(grip) extra += 0.05;
  return extra;
}
function calcModTime(baseId,mag,scope,grip){
  const wbLv = Math.min(50, Math.max(1, getBuildingLv('workbench') || 1));
  const ratio = Math.pow(300/86400, (wbLv-1)/49);
  let baseSec = 86400 * ratio;
  const bm = WEAPONS[baseId].mag;
  let extra = 0;
  if(mag && mag > bm) extra += 0.05 + (mag-bm) * 0.002;
  if(scope) extra += 0.10;
  if(grip) extra += 0.05;
  return Math.round(baseSec * (1 + extra));
}
function getMagOptionsForWeapon(weaponId){
  const def = WEAPONS[weaponId];
  if(!def) return [];
  const cal = def.cal;
  const type = def.type;
  const defaultMag = def.mag;
  let candidates = [];
  if(cal === '5.45x39' && (type === '突擊步槍' || type === '機槍')){
    candidates = [30, 60, 95];
  } else if(cal === '7.62x39' && type === '突擊步槍'){
    candidates = [30, 75];
  } else if(cal === '9x39'){
    if(weaponId === '9a91') candidates = [];
    else candidates = [20, 30];
  } else if(cal === '7.62x54'){
    /* rev-fix-mag-options-76254: svd 固定 [20]；pkm/pkp 走 WEAPON_MOD_RULES */
    if(weaponId === 'svd') candidates = [20];
    else if(weaponId === 'sv98') candidates = [];
    else {
      const rules = WEAPON_MOD_RULES[weaponId];
      if(rules && rules.mags) candidates = rules.mags.slice();
    }
  } else {
    const rules = WEAPON_MOD_RULES[weaponId];
    if(rules && rules.mags) candidates = rules.mags.slice();
  }
  return candidates.filter(m => m >= defaultMag);
}

function armorClass(level){if(!level||level<=0)return '';const lv=Math.min(6,Math.max(1,Math.floor(level)));return ['','I','II','III','IV','V','VI'][lv]||'';}
function getHelmetTotalLevel(id){const def=ARMOR[id];if(!def||def.slot!=='head')return 0;if(def.subArmor&&def.subArmor.length){let s=0;for(const el of def.subArmor)s+=(el.level||0);return s;}return def.level||0;}
function getPlayerArmorLevel(){
  const headId=state.player.equipped.head;const topId=state.player.equipped.top;
  const hl=headId?getHelmetTotalLevel(headId):0;
  const tl=topId?((ARMOR[topId]&&ARMOR[topId].level)||0):0;
  return Math.round((hl+tl)/3);
}

function armorMMForItem(id){
  const def = ARMOR[id];
  if(!def) return 0;
  const lv = Math.min(7, Math.max(0, Math.floor(def.level || 0)));
  return ARMOR_LEVEL_TO_MM[lv] || 0;
}
function armorMMForSlot(id, slot){
  const def = ARMOR[id];
  if(!def) return 0;
  if(slot === 'head'){
    const lv = Math.min(7, Math.max(0, Math.floor(def.level || 0)));
    return ARMOR_LEVEL_TO_MM[lv] || 0;
  }
  if(slot === 'face'){
    if((def.slot !== 'head' && def.slot !== 'face') || !def.subArmor || !def.subArmor.length) return 0;
    let sum = 0;
    for(const el of def.subArmor) sum += (el.level || 0);
    const lv = Math.min(7, Math.max(0, Math.floor(sum)));
    return ARMOR_LEVEL_TO_MM[lv] || 0;
  }
  if(slot === 'top'){
    const lv = Math.min(7, Math.max(0, Math.floor(def.level || 0)));
    return ARMOR_LEVEL_TO_MM[lv] || 0;
  }
  return 0;
}

const SHORT_RANGE_ASSAULT_WEAPONS = ['aks74u','aks74un','ak105','ak104','pp19','sr3m','9a91'];
for(const id of SHORT_RANGE_ASSAULT_WEAPONS){
  if(WEAPONS[id] && WEAPONS[id].type === '突擊步槍') WEAPONS[id]._shortRange = true;
}

/* rev-weapon-aim-burst: 統一瞄准點 Y 與連發累積係數
 * aimY = 目標局部 Y（腳底=0）瞄准位置，單位米
 * burstFactor = 連發第 N 發的偏移乘數增量（0 = 無累積） */
function initializeWeaponAimAndBurst(){
  var _DEF_AIM = 0.85, _DEF_BURST = 0.08;
  for(var _wid in WEAPONS){
    var _w = WEAPONS[_wid];
    if(!_w) continue;
    if(typeof _w.aimY !== 'number') _w.aimY = _DEF_AIM;
    if(typeof _w.burstFactor !== 'number') _w.burstFactor = _DEF_BURST;
  }
  /* 霰彈類：低穿深，瞄腿（無甲區） */
  var _shotguns = ['mp133','mp153','mp155','saiga12','toz106','ks23'];
  for(var _si = 0; _si < _shotguns.length; _si++){
    var _sid = _shotguns[_si];
    if(WEAPONS[_sid]){ WEAPONS[_sid].aimY = 0.35; WEAPONS[_sid].burstFactor = 0; }
  }
  /* 單發精確武器：無連發累積 */
  var _single = ['svd','sv98'];
  for(var _i1 = 0; _i1 < _single.length; _i1++){
    if(WEAPONS[_single[_i1]]) WEAPONS[_single[_i1]].burstFactor = 0;
  }
  /* 衝鋒槍：略高於半自動 */
  if(WEAPONS['pp19']) WEAPONS['pp19'].burstFactor = 0.12;
  /* 手槍：低累積 */
  var _pistols = ['pm','pb','mp443'];
  for(var _i2 = 0; _i2 < _pistols.length; _i2++){
    if(WEAPONS[_pistols[_i2]]) WEAPONS[_pistols[_i2]].burstFactor = 0.05;
  }
  /* APS 手槍全自動：高累積 */
  if(WEAPONS['aps']) WEAPONS['aps'].burstFactor = 0.35;
  /* 近戰：無累積，瞄胸 */
  var _melee = ['6kh2','6kh5','kukri'];
  for(var _i3 = 0; _i3 < _melee.length; _i3++){
    if(WEAPONS[_melee[_i3]]){ WEAPONS[_melee[_i3]].aimY = 0.85; WEAPONS[_melee[_i3]].burstFactor = 0; }
  }
  /* 投擲物：不瞄準，拋物線 */
  var _throw = ['f1','rgd5','rgo','rgn','vog17','vog25'];
  for(var _i4 = 0; _i4 < _throw.length; _i4++){
    if(WEAPONS[_throw[_i4]]){ WEAPONS[_throw[_i4]].aimY = 0; WEAPONS[_throw[_i4]].burstFactor = 0; }
  }
}
initializeWeaponAimAndBurst();


/* ===== rev-aim-data:start ===== */
/* 命中模型資料 —— 誤差源拆分，不再全部壓成 hr。
   機械散佈：武器自身精度，與射手熟練無關（mrad, 1σ）。
   瞄具：aimMult 同時改善瞄準點與角精度；rangeErrMult 改善測距；
         burstMult 高倍鏡連射恢復更差。握把：只降後坐，第一發不變。
   舊 SCOPE_BONUS / GRIP_HIT_BONUS / SCOPE_MODE_PENALTY / MODE_ACCURACY
   不再進入命中路徑（保留供存檔遷移與 UI 顯示）。 */
const WEAPON_DISPERSION_MRAD = {
  'sv98':0.10, 'svd':0.25, 'asval':0.40, 'vss':0.40, 'ak74':0.50, 'aks74':0.55,
  'ak74m':0.45, 'ak12':0.40, 'rpk16':0.55, 'rpk':0.70, 'rpd':0.80, 'pkm':0.75,
  'pkp':0.70, 'aps':1.00, 'ash12':0.60, 'saiga':0.50
};
const WEAPON_TYPE_DISPERSION_MRAD = {
  '手槍':1.0, '衝鋒槍':0.7, '突擊步槍':0.5, '機槍':0.8, '狙擊槍':0.25,
  '霰彈槍':0.5, '火箭筒':5.0, '近戰':0, '投擲':2.0
};
const SCOPE_AIM_MULT      = { '1P87':0.85, 'EKP-8-02':0.85, 'PK-06':0.85, 'PSO-1':0.70, 'PS320':0.70, '1P59':0.55 };
const SCOPE_RANGE_ERR_MULT= { '1P87':1.00, 'EKP-8-02':1.00, 'PK-06':1.00, 'PSO-1':0.60, 'PS320':0.60, '1P59':0.40 };
const SCOPE_BURST_MULT    = { '1P87':1.00, 'EKP-8-02':1.00, 'PK-06':1.00, 'PSO-1':1.30, 'PS320':1.30, '1P59':1.80 };
const GRIP_RECOIL_MULT    = { 'RK-1':0.80 };
window.WEAPON_DISPERSION_MRAD = WEAPON_DISPERSION_MRAD;
window.WEAPON_TYPE_DISPERSION_MRAD = WEAPON_TYPE_DISPERSION_MRAD;
window.SCOPE_AIM_MULT = SCOPE_AIM_MULT;
window.SCOPE_RANGE_ERR_MULT = SCOPE_RANGE_ERR_MULT;
window.SCOPE_BURST_MULT = SCOPE_BURST_MULT;
window.GRIP_RECOIL_MULT = GRIP_RECOIL_MULT;
/* ===== rev-aim-data:end ===== */

/* ===== rev-mod-truth:start ===== */
/* 配件效果唯一真相源 —— 面板列出的每一項都對應 09 命中模型實際讀取的係數。
   舊制 SCOPE_BONUS（值全 0）與 GRIP_HIT_BONUS（+6）經 scopeBonus 傳進
   getHitRate 第 3 參數，但 hr 純化後該參數已被忽略 —— 面板顯示的加成不存在。
   真正生效的是下列係數（見 09 _aimMults / _calcWeaponScatter3D）：
     SCOPE_RANGE_BONUS    → 可交戰距離（_rangeOfWeaponDef）
     SCOPE_AIM_MULT       → σ_aim 與 σ_shooter 同乘（放大倍率的物理作用）
     SCOPE_RANGE_ERR_MULT → 測距誤差 → 領前誤差
     SCOPE_BURST_MULT     → 後坐累積（>1 = 連射恢復更差，是高倍鏡的代價）
     GRIP_RECOIL_MULT     → 後坐累積（<1 = 連射更穩，第一發不變）
   只列實際生效者：係數等於 1 的項目不出現，避免「+0%」這種假資訊。
   查表 lexical 優先 —— 這些是 02 的頂層 const，不掛 window。 */
window._modEffects = function(scope, grip){
  var out = [];
  var RB = (typeof SCOPE_RANGE_BONUS !== 'undefined') ? SCOPE_RANGE_BONUS : window.SCOPE_RANGE_BONUS;
  var AM = (typeof SCOPE_AIM_MULT !== 'undefined') ? SCOPE_AIM_MULT : window.SCOPE_AIM_MULT;
  var RE = (typeof SCOPE_RANGE_ERR_MULT !== 'undefined') ? SCOPE_RANGE_ERR_MULT : window.SCOPE_RANGE_ERR_MULT;
  var BM = (typeof SCOPE_BURST_MULT !== 'undefined') ? SCOPE_BURST_MULT : window.SCOPE_BURST_MULT;
  var GR = (typeof GRIP_RECOIL_MULT !== 'undefined') ? GRIP_RECOIL_MULT : window.GRIP_RECOIL_MULT;
  if(scope){
    var rb = (RB && typeof RB[scope] === 'number') ? RB[scope] : 0;
    if(rb > 0) out.push('射程 +' + Math.round(rb*100) + '%');
    var am = (AM && typeof AM[scope] === 'number') ? AM[scope] : 1;
    if(am < 1) out.push('瞄準 −' + Math.round((1-am)*100) + '%');
    var re = (RE && typeof RE[scope] === 'number') ? RE[scope] : 1;
    if(re < 1) out.push('測距 −' + Math.round((1-re)*100) + '%');
    var bm = (BM && typeof BM[scope] === 'number') ? BM[scope] : 1;
    if(bm > 1) out.push('連射恢復 +' + Math.round((bm-1)*100) + '%');
  }
  if(grip){
    var gr = (GR && typeof GR[grip] === 'number') ? GR[grip] : 1;
    if(gr < 1) out.push('後坐 −' + Math.round((1-gr)*100) + '%');
  }
  return out;
};
window._modEffectText = function(scope, grip){
  var a = window._modEffects(scope, grip);
  return a.length ? a.join(' · ') : '無加成';
};
/* ===== rev-mod-truth:end ===== */
