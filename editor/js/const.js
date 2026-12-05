/* ══════════ const.js ══════════ */
/* ═══════════════════════════════════════════════════════════════════════════
   STRATA WORLD · 00 · 幾何契約與色彩系統
   與遊戲 15-explore.js / computeScreenMetrics 完全對齊的唯一真相。
   ═══════════════════════════════════════════════════════════════════════════ */
(function (G) {
  'use strict';

  /* ---- 世界 ↔ 像素：完全照抄遊戲原始碼，兩條換算不可混用 ----
     ① 位置 ppm（worldX → 螢幕 px）＝ computeScreenMetrics.bgPixelsPerMeter
        = H * CHAR_HEIGHT_FACTOR / 1.7。事件點 screenX 用的就是這條，
        所以景物的「水平位置」必須用它，否則事件與景物會漂移。
     ② 尺寸 ppm（公尺 → 繪製 px）＝ 人偶「實際視覺高」/ 1.7
        人偶視覺高 = H * CHAR_HEIGHT_FACTOR * (455.74/386) = H * 0.684828
        （13-render-vehicle.js _vehScaleH 為唯一真相源；
          0.95 - 0.684828 = 0.265172 ＝ CSS 註解的「人偶裸頭頂 26.52%」）
        故尺寸 ppm = H * 0.402840，比位置 ppm 大 18.07%。
     過去把两者當成同一條 → 所有物件相對人偶小了 18%，這正是比例誤解的根因。 */
  var CHAR_HEIGHT_FACTOR = 0.58;   // 遊戲常數（位置換算用）
  var HUMAN_M = 1.7;               // 人偶代表的真實身高
  var RIG_K = 455.74 / 386;        // 精靈 rigs 視覺高 / 名義高
  var PUPPET_H = CHAR_HEIGHT_FACTOR * RIG_K;   // 0.684828 × H
  var FEET = 0.95;                 // 玩家 / 敵人腳底錨點（遊戲硬常數）

  /* ---- 垂直定位契約（比例 of H）----
     GT   地面「上邊緣」＝水平透視平面的遠端線。所有背景景物的底緣落在這裡。
     WALK 玩家腳底＝遊戲 FEET 0.95（唯一真相，非估值）＝可踩瓦礫的接觸線。
     NEAR 玩家之前的近景物件接觸線。
     VEH  載具可見內容底緣＝遊戲 basePy 的 0.95，與腳底同線。
     FORE 前景锚定「視窗下緣再往下 CROP」→ 天然裁切，載具下調也不會浮空。 */
  var GT = 0.860, WALK = FEET, NEAR = 0.965, VEH = FEET;
  var FORE_CROP = 0.055;
  var HERO_X = 0.25;               // EXPLORE_HERO_X_RATIO
  var PERSP_K = 0.62;              // 透視收斂係數
  var FLAT_SQUASH = 0.26;          // 貼地貼花的縱向壓縮（平面透視）

  function dOf(y) { return (y - GT) / (1 - GT); }
  var D_WALK = dOf(WALK), D_NEAR = dOf(NEAR), D_VEH = dOf(VEH);
  var S0 = 1 - PERSP_K * D_WALK;   // 讓走道線上的縮放恰好 = 1.0
  function scaleAt(d) { return S0 / (1 - PERSP_K * d); }
  function yOf(d) { return GT + d * (1 - GT); }
  function ppmOf(H) { return H * CHAR_HEIGHT_FACTOR / HUMAN_M; }
  function ppmSizeOf(H) { return H * PUPPET_H / HUMAN_M; }

  var GEO = {
    CHAR_HEIGHT_FACTOR: CHAR_HEIGHT_FACTOR, HUMAN_M: HUMAN_M,
    RIG_K: RIG_K, PUPPET_H: PUPPET_H, FEET: FEET, SIZE_K: RIG_K,
    GT: GT, WALK: WALK, NEAR: NEAR, VEH: VEH, FORE_CROP: FORE_CROP,
    HERO_X: HERO_X, PERSP_K: PERSP_K, FLAT_SQUASH: FLAT_SQUASH,
    D_WALK: D_WALK, D_NEAR: D_NEAR, D_VEH: D_VEH,
    S_FAR: scaleAt(0), S_WALK: 1, S_NEAR: scaleAt(D_NEAR), S_FORE: scaleAt(1),
    dOf: dOf, scaleAt: scaleAt, yOf: yOf, ppmOf: ppmOf, ppmSizeOf: ppmSizeOf,
    metrics: function (W, H) {
      var mpp = HUMAN_M / (H * CHAR_HEIGHT_FACTOR);
      return { metersPerPixel: mpp, canvasWidthWorld: W * mpp, bgPixelsPerMeter: 1 / mpp, screenRightWorld: W * mpp * (1 - HERO_X) };
    }
  };

  /* ---- 圖層：由遠而近；地圖內容共用世界平移 1，深度只影響尺寸與接觸 ---- */
  var LAYERS = [
    { k: 'sky', n: '天穹', p: 0.05, d: '全幅拉伸，永遠補滿 y=0，杜絕頂部留白' },
    { k: 'vista', n: '遠景', p: 1.00, d: '天際線剪影，底緣咬在地平線；窗後可见' },
    { k: 'far', n: '中遠景', p: 1.00, d: '廠區／林相／樓體，窗與開口後的第一層實體' },
    { k: 'wall', n: '垂直墙面', p: 1.00, d: '無縫磚／浪板／襯砌，可挖開口，帶高度剖面' },
    { k: 'ground', n: '水平地面', p: 1.00, d: '0.860 起的透視平面，紋理向右斜 45°' },
    { k: 'flat', n: '貼地貼花', p: 1.00, d: '油漬／積水／血跡，依透視壓扁' },
    { k: 'prop', n: '景物', p: 1.00, d: '底緣＝地面上邊緣；可踩者落在走道線' },
    { k: 'actor', n: '玩家 / 載具', p: 1.00, d: '腳底 / 車底 0.950（遊戲硬常數）' },
    { k: 'near', n: '近景物件', p: 1.00, d: '玩家之前，接觸線 0.965' },
    { k: 'fore', n: '前景', p: 1.00, d: '貼視窗下緣並自然裁切，永不浮空' },
    { k: 'atmos', n: '氛圍', p: 1.00, d: '光柱／暗角／調色' }
  ];

  /* ---- 區域色彩系統：每區 8 色相 + 暖冷中性，各自屬於該主題 ---- */
  var REG = {
    factory: {
      key: 'factory', name: '廢棄工廠', short: '工廠',
      pal: { key: '#e8a33d', rust: '#c2410c', deep: '#7c2d12', iron: '#4a4239', soot: '#171310', acid: '#b6f24a', cyan: '#3fd0e8', mag: '#ff4d9d' },
      sky: ['#140d15', '#331d2b', '#7a3a20', '#d08a48'],
      sun: { x: 0.74, y: 0.30, r: 0.055, c: '#ffcf8a' },
      haze: '#c07a3c', gnd: '#3d342a', wall: '#5b5147',
      light: '#ffc46b', lightA: 0.16, dust: '#d8b184', dustN: 26,
      routes: ['東線', '西線', '地下線']
    },
    lab: {
      key: 'lab', name: '廢棄實驗室', short: '實驗室',
      pal: { key: '#7fe3d4', rust: '#3f7f78', deep: '#123338', iron: '#5d6b70', soot: '#0b1416', acid: '#b6f24a', cyan: '#3fd0e8', mag: '#ff4d9d' },
      sky: ['#0d1a20', '#1d3540', '#4a6f78', '#9dbcbf'],
      sun: { x: 0.28, y: 0.24, r: 0.045, c: '#dff3f0' },
      haze: '#6f9aa0', gnd: '#4a5257', wall: '#8d9a99',
      light: '#bff2ea', lightA: 0.13, dust: '#cfe8e4', dustN: 20,
      routes: ['主樓', '側翼', '地下']
    },
    road: {
      key: 'road', name: '郊區公路', short: '公路',
      pal: { key: '#ffb347', rust: '#b4441f', deep: '#5c2a16', iron: '#4c4c48', soot: '#161514', acid: '#8fd14f', cyan: '#4f9fd0', mag: '#e0446a' },
      sky: ['#1b2836', '#3c5670', '#8fa8b6', '#dcd4c2'],
      sun: { x: 0.62, y: 0.22, r: 0.05, c: '#fff0c8' },
      haze: '#a8b4b8', gnd: '#3a3a38', wall: '#6a6660',
      light: '#ffe0a8', lightA: 0.14, dust: '#cfc7b4', dustN: 22,
      routes: ['主幹道', '繞行路', '鐵軌']
    },
    swamp: {
      key: 'swamp', name: '輻射沼澤', short: '沼澤',
      pal: { key: '#b6f24a', rust: '#7a6a3a', deep: '#3b4226', iron: '#464a34', soot: '#10140e', acid: '#d6ff6b', cyan: '#4fd0a8', mag: '#9b7bf0' },
      sky: ['#0e1410', '#22301e', '#4c5c30', '#93a060'],
      sun: { x: 0.40, y: 0.28, r: 0.06, c: '#e6ff9a' },
      haze: '#7d8f4a', gnd: '#33351f', wall: '#4e5238',
      light: '#d8ff8a', lightA: 0.15, dust: '#c8f07a', dustN: 34,
      routes: ['淺灘', '深沼']
    },
    core: {
      key: 'core', name: '廢土核心', short: '核心',
      pal: { key: '#ff7a2f', rust: '#ff5a1f', deep: '#7a1f0e', iron: '#3a3238', soot: '#0d0708', acid: '#ffb03a', cyan: '#9b7bf0', mag: '#ff2d6f' },
      sky: ['#170a0d', '#40161a', '#8a2a1e', '#e0663a'],
      sun: { x: 0.50, y: 0.34, r: 0.07, c: '#ffb066' },
      haze: '#c05a2a', gnd: '#302624', wall: '#4a3e3c',
      light: '#ff9a4a', lightA: 0.20, dust: '#ff9a5a', dustN: 40,
      routes: ['外環', '內環']
    }
  };

  /* ---- 節點表：與 04-data-regions.js 的 ROUTES 逐字對齊 ---- */
  var ROUTE_NODES = {
    factory: [
      ['東門', '休息室一樓', '休息室二樓', '回廊', '檢修通道', '儲油罐', '車床', '經理室'],
      ['西側卸貨區', '倉庫', '裝卸平台', '車間', '鍋爐房', '經理室'],
      ['地下入口', '排水管道', '維修隧道', '動力室', '經理室']
    ],
    lab: [
      ['正門大廳', '接待處', '電梯井', 'B1 實驗區', '樣本室', '主控室'],
      ['側門', '更衣室', '消毒通道', '培養槽區', '觀察室', '主控室'],
      ['貨梯', '儲藏間', '冷凍庫', '動物房', '主控室']
    ],
    road: [
      ['收費站', '翻覆車隊', '加油站', '休息區', '隧道口', '集結點'],
      ['小路', '廢棄農舍', '涵洞', '山脊', '集結點'],
      ['鐵道口', '信號塔', '貨運列車', '集結點']
    ],
    swamp: [
      ['灘頭', '枯樹林', '泥沼', '廢船', '祭壇', '沼心'],
      ['腐水區', '孢子林', '沉沒教堂', '沼心']
    ],
    core: [
      ['外圍防線', '哨塔', '斷裂高架', '中央熔爐', '核心'],
      ['通風井', '管道區', '反應爐', '核心']
    ]
  };
  var REGION_ORDER = ['factory', 'lab', 'road', 'swamp', 'core'];

  /* ---- 事件槽：與遊戲 _genMap 同密度（len/24.5，margin 3），但位置寫死 ---- */
  function eventSlots(len, seedFn) {
    var n = Math.max(1, Math.round(len / 24.5));
    var margin = 3, span = Math.max(1, len - margin * 2), base = span / n;
    var out = [];
    for (var k = 0; k < n; k++) {
      var pos = margin + base * (k + 0.5);
      var jit = (seedFn() - 0.5) * base * 0.6, lim = Math.abs(base * 0.3);
      if (jit > lim) jit = lim; else if (jit < -lim) jit = -lim;
      pos = Math.max(2, Math.min(len - 2, pos + jit));
      var r = seedFn(), t = r < 0.6 ? 'combat' : (r < 0.85 ? 'search' : 'empty');
      out.push({ x: Math.round(pos * 100) / 100, type: t });
    }
    return out;
  }

  G.STRATA_CONST = {
    GEO: GEO, LAYERS: LAYERS, REG: REG, ROUTE_NODES: ROUTE_NODES,
    REGION_ORDER: REGION_ORDER, eventSlots: eventSlots
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
