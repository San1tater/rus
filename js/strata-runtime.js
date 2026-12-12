/* STRATA RUNTIME · 幾何契約 + 繪圖核心 + 分塊快取執行期（與編輯器同源） */
/* ══════════ const.js ══════════ */
/* ═══════════════════════════════════════════════════════════════════════════
   STRATA WORLD · 00 · 幾何契約與色彩系統
   與遊戲 15-explore.js / computeScreenMetrics 完全對齊的唯一真相。
   ═══════════════════════════════════════════════════════════════════════════ */
function initStrataConstants(G) {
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
}
initStrataConstants(typeof globalThis !== 'undefined' ? globalThis : window);

/* ══════════ art-kit.js ══════════ */
/* ═══════════════════════════════════════════════════════════════════════════
   STRATA WORLD · 01 · 繪圖工具箱（編輯器與烘焙器共用的唯一筆刷）
   光源統一：左上 35° 主光 + 右下環境遮蔽 + 底部接地暗化。
   ═══════════════════════════════════════════════════════════════════════════ */
function initStrataKit(G) {
  'use strict';

  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mul(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function rng(id) { return mul(hash(String(id))); }
  function rr(R, a, b) { return a + R() * (b - a); }
  function ri(R, a, b) { return Math.floor(a + R() * (b - a + 1)); }
  function pick(R, arr) { return arr[Math.floor(R() * arr.length) % arr.length]; }

  /* --- 色彩 --- */
  function hx(c) { c = c.replace('#', ''); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]; return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)]; }
  function toHex(r, g, b) { return '#' + [r, g, b].map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function mix(a, b, t) { var A = hx(a), B = hx(b); return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }
  function sh(c, t) { return t >= 0 ? mix(c, '#fff6e2', t) : mix(c, '#08060a', -t); }
  function al(c, a) { var A = hx(c); return 'rgba(' + A[0] + ',' + A[1] + ',' + A[2] + ',' + a + ')'; }

  /* --- 基本形 --- */
  function lg(c, x, y, w, h, stops, horiz) {
    var g = horiz ? c.createLinearGradient(x, y, x + w, y) : c.createLinearGradient(x, y, x, y + h);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    c.fillStyle = g; c.fillRect(x, y, w, h); return g;
  }
  function box(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }
  function rrect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2); c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  function poly(c, pts, fill, stroke, lw) {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }
  }
  function ell(c, x, y, rx, ry, fill, stroke, lw) {
    c.beginPath(); c.ellipse(x, y, Math.abs(rx), Math.abs(ry), 0, 0, 6.2832);
    if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }
  }
  function line(c, x0, y0, x1, y1, col, lw) { c.strokeStyle = col; c.lineWidth = lw || 1; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }

  /* --- 材質：金屬板（左上受光 / 右下暗部 / 邊緣倒角） --- */
  function metal(c, x, y, w, h, base, R, opt) {
    opt = opt || {};
    lg(c, x, y, w, h, [[0, sh(base, .16)], [.42, base], [1, sh(base, -.30)]]);
    if (!opt.tile) lg(c, x, y, w, h, [[0, al('#fff2d8', .10)], [.30, al('#fff2d8', 0)], [1, al('#000000', .22)]], true);
    if (opt.ribs) {
      var st = opt.ribStep || w / 6;
      for (var i = 0; i * st < w; i++) {
        var rx = x + i * st;
        lg(c, rx, y, st, h, [[0, al('#ffffff', .07)], [.30, al('#ffffff', .02)], [.55, al('#000000', .16)], [1, al('#000000', .04)]], true);
        line(c, rx, y, rx, y + h, al('#000', .22), Math.max(1, w * .004));
      }
    }
    if (opt.hbands) {
      var hs = opt.hStep || h / 5;
      for (var j = 1; j * hs < h; j++) line(c, x, y + j * hs, x + w, y + j * hs, al('#000', .18), Math.max(1, h * .004));
    }
    edge(c, x, y, w, h, base, opt.tile);
    if (opt.bolts) bolts(c, x, y, w, h, opt.bolts, base, R);
    if (opt.streak !== false) streaks(c, x, y, w, h, Math.max(3, Math.round(w / 26)), mix(base, '#7c2d12', .55), R);
    return base;
  }
  function edge(c, x, y, w, h, base, tile) {
    var t = Math.max(1, Math.min(w, h) * .012);
    box(c, x, y, w, t, al(sh(base, .45), .55));
    box(c, x, y + h - t, w, t, al('#000', .40));
    if (tile) return;
    box(c, x, y, t, h, al(sh(base, .32), .40));
    box(c, x + w - t, y, t, h, al('#000', .28));
  }
  function bolts(c, x, y, w, h, n, base, R) {
    var r = Math.max(1.1, Math.min(w, h) * .012);
    for (var i = 0; i < n; i++) {
      var bx = x + w * (.06 + .88 * (i + .5) / n), by = y + h * .07;
      dot3(c, bx, by, r, base); dot3(c, bx, y + h * .93, r, base);
    }
  }
  function dot3(c, x, y, r, base) {
    ell(c, x, y, r, r, sh(base, -.35));
    ell(c, x - r * .25, y - r * .25, r * .55, r * .55, sh(base, .30));
  }
  function streaks(c, x, y, w, h, n, col, R) {
    for (var i = 0; i < n; i++) {
      var sw = Math.max(1, w * rr(R, .006, .028)), sx = x + R() * Math.max(1, w - sw), sy = y + R() * h * .55, sh2 = Math.min(h * rr(R, .18, .62), h - (y + R() * 0));
      var g = c.createLinearGradient(0, sy, 0, sy + sh2);
      g.addColorStop(0, al(col, rr(R, .10, .30))); g.addColorStop(1, al(col, 0));
      c.fillStyle = g; c.fillRect(sx, sy, sw, sh2);
    }
  }
  function speck(c, x, y, w, h, n, cols, R, sz) {
    for (var i = 0; i < n; i++) {
      c.fillStyle = al(pick(R, cols), rr(R, .05, .30));
      var s = rr(R, .4, 1) * (sz || 2);
      c.fillRect(x + R() * w, y + R() * h, s, s);
    }
  }
  function grime(c, x, y, w, h, col, amt) {
    var g = c.createLinearGradient(0, y + h * .45, 0, y + h);
    g.addColorStop(0, al(col, 0)); g.addColorStop(1, al(col, amt));
    c.fillStyle = g; c.fillRect(x, y + h * .45, w, h * .55);
  }
  function grain(c, w, h, n, R, a) {
    for (var i = 0; i < n; i++) {
      var v = R() < .5 ? '#000' : '#fff';
      c.fillStyle = al(v, rr(R, .01, a || .07));
      c.fillRect(R() * w, R() * h, 1 + R() * 1.6, 1 + R() * 1.6);
    }
  }
  function surface(c, w, h, R, opt) {
    /* 烘焙素材用的多尺度表面侵蝕：保留既有明暗，只改變材質顏色與微觀對比。
       不用大色塊或均勻白點冒充寫實材質；透明孔洞始終保持透明。 */
    opt = opt || {}; var seed = Math.floor(R() * 100000), im = c.getImageData(0, 0, w, h), d = im.data;
    function h2(x, y) { var q = Math.sin(x * 127.1 + y * 311.7 + seed * .013) * 43758.5453; return q - Math.floor(q); }
    function n2(x, y) {
      var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf);
      return (h2(xi, yi) * (1 - xf) + h2(xi + 1, yi) * xf) * (1 - yf) + (h2(xi, yi + 1) * (1 - xf) + h2(xi + 1, yi + 1) * xf) * yf;
    }
    function fbm(x, y) { return n2(x, y) * .58 + n2(x * 2.07, y * 2.07) * .28 + n2(x * 4.13, y * 4.13) * .14; }
    var rustAmt = opt.rust == null ? .28 : opt.rust, oxideAmt = opt.oxide || 0, grainAmt = opt.grain == null ? .28 : opt.grain;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var q = (y * w + x) * 4; if (d[q + 3] < 16) continue;
      var r = d[q], g = d[q + 1], b = d[q + 2], lum = (r + g + b) / 3;
      var broad = fbm(x * .055, y * .085), drip = fbm(x * .21 + 17, y * .025 + 9), fine = n2(x * .91, y * .87);
      var shade = .93 + (broad - .5) * grainAmt * 1.35 + (fine - .5) * grainAmt * .85;
      var rust = Math.max(0, Math.min(1, (broad * .66 + drip * .34 - .48) * 5.4)) * rustAmt;
      var oxide = Math.max(0, Math.min(1, (fbm(x * .072 + 39, y * .11 + 23) - .51) * 4)) * oxideAmt;
      var rc = [108, 61, 36], oc = [48, 70, 52];
      d[q] = Math.max(0, Math.min(255, (r * shade * (1 - rust) + rc[0] * rust) * (1 - oxide) + oc[0] * oxide));
      d[q + 1] = Math.max(0, Math.min(255, (g * shade * (1 - rust) + rc[1] * rust) * (1 - oxide) + oc[1] * oxide));
      d[q + 2] = Math.max(0, Math.min(255, (b * shade * (1 - rust) + rc[2] * rust) * (1 - oxide) + oc[2] * oxide));
      if (fine > .94 && lum > 75) { var chip = (fine - .94) * 42; d[q] += chip; d[q + 1] += chip * .92; d[q + 2] += chip * .72; }
    }
    c.putImageData(im, 0, 0);
  }
  function crack(c, x, y, len, ang, lw, col, R, depth) {
    c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x, y);
    var cx = x, cy = y, a = ang, steps = Math.max(3, Math.round(len / 8));
    for (var i = 0; i < steps; i++) {
      a += rr(R, -.5, .5); cx += Math.cos(a) * len / steps; cy += Math.sin(a) * len / steps; c.lineTo(cx, cy);
    }
    c.stroke();
    if (depth > 0 && len > 20) crack(c, x + (cx - x) * .5, y + (cy - y) * .5, len * .45, ang + rr(R, -1.2, 1.2), lw * .7, col, R, depth - 1);
  }
  /* 45° 向右斜、雙軸無縫的線族：x - y = k*(T/n) */
  function diag(c, T, step, col, lw, alpha) {
    c.save(); c.strokeStyle = al(col, alpha == null ? 1 : alpha); c.lineWidth = lw;
    var n = Math.max(1, Math.round(T / step)), s = T / n;
    for (var k = -n; k <= n * 2; k++) { c.beginPath(); c.moveTo(k * s, 0); c.lineTo(k * s + T, T); c.stroke(); }
    c.restore();
  }
  function pipeH(c, x, y, w, r, base) {
    lg(c, x, y - r, w, r * 2, [[0, sh(base, .34)], [.28, sh(base, .12)], [.62, sh(base, -.22)], [1, sh(base, -.44)]]);
    box(c, x, y - r, w, Math.max(1, r * .12), al('#fff', .16));
  }
  function pipeV(c, x, y, w, h, base) {
    lg(c, x, y, w, h, [[0, sh(base, -.34)], [.24, sh(base, .20)], [.60, base], [1, sh(base, -.40)]], true);
  }
  function flange(c, x, y, w, r, base) { metal(c, x - w * .12, y - r * 1.25, w * 1.24, r * 2.5, sh(base, -.12), mul(9), { streak: false }); }
  function glass(c, x, y, w, h, tint, R, broken) {
    lg(c, x, y, w, h, [[0, al(tint, .30)], [.5, al(tint, .12)], [1, al(tint, .26)]]);
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    poly(c, [[x, y + h * .7], [x + w * .55, y], [x + w * .78, y], [x + w * .18, y + h]], al('#ffffff', .07));
    poly(c, [[x + w * .84, y], [x + w, y], [x + w * .42, y + h], [x + w * .26, y + h]], al('#ffffff', .045));
    if (broken) {
      for (var i = 0; i < 5; i++) crack(c, x + w * rr(R, .2, .8), y + h * rr(R, .2, .8), w * .5, rr(R, 0, 6.28), 1.2, al('#dff6ff', .5), R, 1);
    }
    c.restore();
  }
  function glow(c, x, y, r, col, a) {
    var g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, al(col, a)); g.addColorStop(.45, al(col, a * .35)); g.addColorStop(1, al(col, 0));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill();
  }
  function contact(c, x, y, w, h) { grime(c, x, y, w, h, '#000000', .40); }
  function ao(c, x, y, w, h) { /* 底部接地暗化 */
    var g = c.createLinearGradient(0, y + h * .82, 0, y + h);
    g.addColorStop(0, al('#000', 0)); g.addColorStop(1, al('#000', .5));
    c.fillStyle = g; c.fillRect(x, y + h * .82, w, h * .18);
  }
  function warnStripes(c, x, y, w, h, a, b, step) {
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    box(c, x, y, w, h, a);
    c.fillStyle = b;
    for (var i = -h; i < w + h; i += step * 2) { c.beginPath(); c.moveTo(x + i, y + h); c.lineTo(x + i + step, y + h); c.lineTo(x + i + step + h, y); c.lineTo(x + i + h, y); c.closePath(); c.fill(); }
    c.restore();
  }
  function text(c, s, x, y, size, col, weight) {
    c.fillStyle = col; c.font = (weight || 800) + ' ' + size + 'px ui-monospace,Menlo,Consolas,monospace';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y);
  }

  G.STRATA_KIT = {
    hash: hash, mul: mul, rng: rng, rr: rr, ri: ri, pick: pick,
    hx: hx, mix: mix, sh: sh, al: al, lg: lg, box: box, rrect: rrect, poly: poly, ell: ell, line: line,
    metal: metal, edge: edge, bolts: bolts, dot3: dot3, streaks: streaks, speck: speck, grime: grime,
    grain: grain, surface: surface, crack: crack, diag: diag, pipeH: pipeH, pipeV: pipeV, flange: flange, glass: glass,
    glow: glow, contact: contact, ao: ao, warnStripes: warnStripes, text: text
  };
}
initStrataKit(typeof globalThis !== 'undefined' ? globalThis : window);

/* ══════════ compose.js ══════════ */
/* ═══════════════════════════════════════════════════════════════════════════
   STRATA WORLD · 06 · 合成器（編輯器預覽與遊戲執行期共用同一份）
   back = 玩家/載具之下的所有層；front = 玩家/載具之上的所有層。
   一切以世界公尺定位，跨節點連續，沒有任何黑畫面切換。
   ═══════════════════════════════════════════════════════════════════════════ */
function initStrataComposer(G) {
  'use strict';
  var C = G.STRATA_CONST, K = G.STRATA_KIT, GEO = C.GEO, SM = G.SceneModel;
  if(!SM) throw new Error('SceneModel must load before Strata composer');
  var GT = GEO.GT, WALK = GEO.WALK, NEAR = GEO.NEAR, HERO_X = GEO.HERO_X;
  var S_FAR = GEO.S_FAR, S_NEAR = GEO.S_NEAR, S_FORE = GEO.S_FORE;
  var PERSP_K = GEO.PERSP_K, FLAT = GEO.FLAT_SQUASH;

  var _wcMap = {}, _wpMap = {}, _rowsMap = {}, _idx = null, _idxRoute = null;

  function mkCanvas(w, h) {
    if (G.__strataMakeCanvas) return G.__strataMakeCanvas(w, h);
    if (typeof document !== 'undefined') { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
    return null;
  }
  function buildIndex(route) {
    if (_idxRoute === route && _idx) return _idx;
    var walls = [], gnds = [], frames = [], props = [], flats = [], fores = [], lamps = [];
    for (var i = 0; i < route.els.length; i++) {
      var e = route.els[i];
      if (e.t === 'wall') walls.push(e);
      else if (e.t === 'ground') gnds.push(e);
      else if (e.t === 'frame') frames.push(e);
      else if (e.t === 'prop') props.push(e);
      else if (e.t === 'flat') flats.push(e);
      else if (e.t === 'fore') fores.push(e);
      else if (e.t === 'lamp') lamps.push(e);
    }
    _idx = { walls: walls, gnds: gnds, frames: frames, props: props, flats: flats, fores: fores, lamps: lamps };
    _idxRoute = route; return _idx;
  }
  function wallH(idx, x) {
    var m = 0;
    for (var i = 0; i < idx.walls.length; i++) {
      var w = idx.walls[i]; if (w.a === 'wall_fence') continue;
      if (x >= w.x0 && x <= w.x1) { var t = (x - w.x0) / Math.max(.001, w.x1 - w.x0); var h = w.h + (w.h1 - w.h) * t; if (h > m) m = h; }
    }
    return m;
  }
  /* 所有前景間距都以世界公尺表示；渲染、命中框與編輯器共用此契約。 */
  function foreStep(fo, m) {
    if (!m) return 0;
    var w = Math.max(.05, m.w || 1);
    if (m.jm > 0) return Math.max(.05, w - m.jm);
    if (m.pl) {
      if (fo.mode === 'continuous' || !(fo.step > 0)) return Math.max(.05, w - (m.ov || 0));
      return Math.max(.05, fo.step);
    }
    return Math.max(.05, w - (m.ov || 0));
  }
  /* 單一實際尺寸紋理磚。createPattern 由瀏覽器連續填充，避免逐片取整閃縫。 */
  function wallTile(id, im, m, k) {
    var w = Math.max(2, Math.round(m.w * k)), h = Math.max(2, Math.round(m.h * k));
    var key = id + '@' + w + 'x' + h;
    if (_wpMap[key]) return _wpMap[key];
    var cv = mkCanvas(w, h); if (!cv) return null;
    var cx = cv.getContext('2d');
    cx.imageSmoothingEnabled = true;
    cx.drawImage(im, 0, 0, im.width || im._sw, im.height || im._sh, 0, 0, w, h);
    _wpMap[key] = cv; return cv;
  }
  function rowsFor(H) {
    var key = H + '';
    if (_rowsMap[key]) return _rowsMap[key];
    var gtY = GT * H, span = H - gtY;
    var step = Math.max(1, Math.ceil(span / 96));
    var arr = [], pzMax = 1 / (1 - PERSP_K);
    for (var y = Math.floor(gtY); y < H; y += step) {
      var d = Math.max(0, (y - gtY) / span), d2 = Math.min(1, Math.max(0, (y + step - gtY) / span));
      var pz = 1 / (1 - PERSP_K * d), pz2 = 1 / (1 - PERSP_K * d2);
      arr.push({ y: y, h: step, d: d, s: GEO.scaleAt(d), v: (pz - 1) / (pzMax - 1), v2: (pz2 - 1) / (pzMax - 1) });
    }
    _rowsMap[key] = arr; return arr;
  }
  /* 元素依 x 排序 → 二分搜尋可視區間，避免每幀掃描整條路線 */
  function lb(arr, x) {
    var lo = 0, hi = arr.length;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (arr[mid].x < x) lo = mid + 1; else hi = mid; }
    return lo;
  }
  function nodeAt(route, x) {
    var ns = route.nodes;
    for (var i = 0; i < ns.length; i++) if (x >= ns[i].x0 && x < ns[i].x1) return ns[i];
    return x < ns[0].x0 ? ns[0] : ns[ns.length - 1];
  }
  function envAt(route, x) {
    var n = nodeAt(route, x), a = n.env, b = a, t = 0, BL = 3.5;
    var i = route.nodes.indexOf(n);
    if (x - n.x0 < BL && i > 0) { b = route.nodes[i - 1].env; t = 1 - (x - n.x0) / BL; }
    else if (n.x1 - x < BL && i < route.nodes.length - 1) { b = route.nodes[i + 1].env; t = 1 - (n.x1 - x) / BL; }
    return { a: a, b: b, t: Math.max(0, Math.min(1, t)) * .999, node: n };
  }

  /* 貼地貼花的尺寸深度各自不同，執行期只投影可見命令；水平速度仍與地面統一。 */
  function drawFlats(back, o) {
    var W = o.W, H = o.H, x = o.x, route = o.route, A = o.A, M = o.M;
    if (!route || !A || !M) return;
    var ppm = GEO.ppmOf(H), ppmS = GEO.ppmSizeOf(H), heroPx = HERO_X * W;
    var idx = buildIndex(route), wl = x - heroPx / (ppm * SM.worldScrollScale), wr = wl + W / (ppm * SM.worldScrollScale);
    function sx(wx) { return heroPx + (wx - x) * ppm * SM.worldScrollScale; }
    var fLo = lb(idx.flats, wl - 5), fHi = Math.min(idx.flats.length, lb(idx.flats, wr + 5) + 1);
    for (var i = fLo; i < fHi; i++) {
      var fl = idx.flats[i], fa = A[fl.a], fm = M[fl.a]; if (!fa || !fm) continue;
      var s = GEO.scaleAt(fl.d), k = ppmS * s;
      var fx = sx(fl.x); if (fx < -200 || fx > W + 200) continue;
      var fw = fm.w * k, fh = fm.h * k * FLAT, fy = GEO.yOf(fl.d) * H;
      back.drawImage(fa, 0, 0, fa.width || fa._sw, fa.height || fa._sh, fx - fw / 2, fy - fh / 2, fw, fh);
    }
  }

  /* 遠景帶只在環境過渡時重畫；其餘時間沿用同一組低成本共享命令。 */
  function drawBands(back, o, env, kind) {
    var W = o.W, H = o.H, x = o.x, A = o.A, M = o.M;
    var ppm = GEO.ppmOf(H), gtY = GT * H, reg = C.REG[o.route.region];
    function band(list, p, alpha, hazeA) {
      if (!list) return;
      for (var i = 0; i < list.length; i++) {
        var im = A[list[i]], mm = M[list[i]]; if (!im || !mm) continue;
        var iw = im.width || im._sw, ih = im.height || im._sh;
        var hPx = Math.max(8, mm.hf * H), wPx = hPx * (iw / ih);
        var off = -((x * ppm * p) % wPx); if (off > 0) off -= wPx;
        var y = gtY - hPx + 1;
        back.globalAlpha = alpha;
        /* 目的 x 保留次像素，讓低速滾動連續；固定寬度只負責遮住相鄰貼圖接縫。 */
        for (var dx = off; dx < W; dx += wPx) back.drawImage(im, 0, 0, iw, ih, dx, y, Math.ceil(wPx) + 1, hPx);
        if (hazeA > 0) {
          var hg = back.createLinearGradient(0, y, 0, gtY);
          hg.addColorStop(0, K.al(reg.haze, 0));
          hg.addColorStop(.55, K.al(reg.haze, hazeA * alpha * .45));
          hg.addColorStop(1, K.al(reg.haze, hazeA * alpha));
          back.fillStyle = hg; back.fillRect(0, y, W, hPx);
        }
        back.globalAlpha = 1;
      }
    }
    var p = SM.worldScrollScale, haze = kind === 'vista' ? .30 : .17;
    var a = env.a[kind], b = env.b[kind];
    if ((a || []).join(',') === (b || []).join(',')) { band(a, p, 1, haze); return; }
    band(a, p, 1 - env.t, haze);
    if (env.t > .01) band(b, p, env.t, haze);
  }

  function paint(back, front, o) {
    var W = o.W, H = o.H, x = o.x, route = o.route, A = o.A, M = o.M, t = o.t || 0;
    if (!route || !A || !W || !H) return;
    var L = o.layers || {};
    var nearCtx = o.nearCtx || front;
    function on(k) { return L[k] !== false; }
    /* ppm＝位置換算（事件對齊）；ppmS＝尺寸換算（對齊人偶視覺高）。兩者不可互換。 */
    var ppm = GEO.ppmOf(H), ppmS = GEO.ppmSizeOf(H), gtY = GT * H, walkY = WALK * H, nearY = NEAR * H;
    /* 離屏快取可擴寬，但世界投影仍使用原視窗錨點與統一水平速度。 */
    var heroPx = o.heroPx == null ? HERO_X * W : o.heroPx;
    var idx = buildIndex(route);
    var kFar = ppmS * S_FAR, kFarP = ppm * SM.worldScrollScale;   /* 尺寸保留深度；水平裁剪與世界平移統一。 */
    function sx(wx) { return heroPx + (wx - x) * ppm * SM.worldScrollScale; }
    /* 牆體、地面與景物共用同一世界水平投影。 */
    var env = o.envOverride || envAt(route, x + (W * .5 - heroPx) / ppm);
    var reg = C.REG[route.region], pal = reg.pal;

    back.clearRect(0, 0, W, H);
    front.clearRect(0, 0, W, H);
    nearCtx.clearRect(0, 0, W, H);
    back.imageSmoothingEnabled = true; front.imageSmoothingEnabled = true;

    /* ── 1. 天穹：全幅拉伸，永遠補滿頂部 ── */
    if (on('sky')) {
      var sa = A[env.a.sky], sb = A[env.b.sky], sameSky = env.a.sky === env.b.sky;
      if (sa) { back.globalAlpha = sameSky ? 1 : 1 - env.t; back.drawImage(sa, 0, 0, sa.width || sa._sw, sa.height || sa._sh, 0, 0, W, H); back.globalAlpha = 1; }
      else { back.fillStyle = '#0d0b0a'; back.fillRect(0, 0, W, H); }
      if (!sameSky && env.t > .01 && sb) { back.globalAlpha = env.t; back.drawImage(sb, 0, 0, sb.width || sb._sw, sb.height || sb._sh, 0, 0, W, H); back.globalAlpha = 1; }
    } else if (!o.transparentBase) { back.fillStyle = '#0b0a09'; back.fillRect(0, 0, W, H); }

    /* ── 2/3. 遠景 + 中遠景：低成本共享命令；交叉溶接不在離屏快取中凍結。 ── */
    if (on('vista')) drawBands(back, o, env, 'vista');
    if (on('far')) drawBands(back, o, env, 'far');

    /* ── 4. 垂直墙面（含開口挖穿）── */
    var wl = x - heroPx / kFarP, wr = wl + W / kFarP;
    var visWalls = [], visFrames = [];
    var i, e;
    for (i = 0; i < idx.walls.length; i++) { e = idx.walls[i]; if (e.x1 > wl - 2 && e.x0 < wr + 2) visWalls.push(e); }
    for (i = 0; i < idx.frames.length; i++) { e = idx.frames[i]; if (e.x > wl - 4 && e.x < wr + 4) visFrames.push(e); }

    if (on('wall') && visWalls.length) {
      var ck = W + 'x' + H, slot = _wcMap[ck];
      if (!slot) { var ncv = mkCanvas(W, H); slot = _wcMap[ck] = { cv: ncv, cx: ncv ? ncv.getContext('2d') : null }; }
      var _wc = slot.cv, wc = slot.cx;
      if (wc) {
        wc.clearRect(0, 0, W, H);
        for (i = 0; i < visWalls.length; i++) {
          var w = visWalls[i], tile = A[w.a], tm = M[w.a]; if (!tile || !tm) continue;
          var d0 = sx(w.x0), d1 = sx(w.x1);
          var ramp = Math.abs(w.h1 - w.h) > .02;
          var wh0 = Math.min(w.h, tm.h), wh1 = Math.min(w.h1, tm.h);
          var top0 = gtY - wh0 * kFar, top1 = gtY - wh1 * kFar;
          /* 室內屋頂：開闊地不補 ceiling；a/b 環境在過渡區依 env.t 交叉溶接。 */
          if (w.cl && on('ceiling')) {
            var topY = gtY - (ramp ? Math.min(wh0, wh1) : Math.max(wh0, wh1)) * kFar;
            var cx0 = Math.max(-2, d0), cx1 = Math.min(W + 2, d1);
            function drawCeil(cim, alpha) {
              if (!cim || alpha <= 0 || topY <= 0 || cx1 <= cx0) return;
              wc.save(); wc.globalAlpha = alpha;
              wc.drawImage(cim, 0, 0, cim.width || cim._sw, cim.height || cim._sh, cx0, 0, cx1 - cx0, topY + 1);
              wc.restore();
            }
            drawCeil(env.a.ceil ? (A[env.a.ceil] || A['sky_hall']) : null, env.b.ceil !== env.a.ceil ? 1 - env.t : 1);
            if (env.t > .01 && env.b.ceil !== env.a.ceil) drawCeil(env.b.ceil ? (A[env.b.ceil] || A['sky_hall']) : null, env.t);
          }
          if (!on('wallBody')) continue;
          /* 牆身是一個連續多邊形：先填不透明基底，再以同一 pattern 填紋理。
             不再逐片 Math.round / +1px，也不再將斜牆拆成 3px 取樣條。 */
          wc.beginPath(); wc.moveTo(d0, top0); wc.lineTo(d1, top1);
          wc.lineTo(d1, gtY + 1); wc.lineTo(d0, gtY + 1); wc.closePath();
          if (!tm.al) { wc.fillStyle = tm.base || '#5a5248'; wc.fill(); }
          var wtc = wallTile(w.a, tile, tm, kFar);
          if (wtc) {
            var pat = wc.createPattern(wtc, 'repeat');
            if (pat) {
              wc.save(); wc.clip(); wc.translate(d0, gtY - wtc.height);
              wc.fillStyle = pat;
              wc.fillRect(Math.max(-2, d0) - d0, 0, Math.min(W + 2, d1) - Math.max(-2, d0), wtc.height + 2);
              wc.restore();
            }
          }
          /* 壓頂沿真實牆頂繪製；斜牆也只是同一條連續邊，不產生逐幀抖動。 */
          var capH = Math.max(2, .10 * kFar);
          wc.save(); wc.lineCap = 'butt'; wc.lineWidth = capH;
          wc.strokeStyle = K.al(K.sh(tm.base || '#5a5248', .30), tm.al ? .45 : .85);
          wc.beginPath(); wc.moveTo(d0, top0); wc.lineTo(d1, top1); wc.stroke();
          wc.restore();
          /* 端 faces：全高前景截面會遮住開闊界面的硬邊，這裡只保留接觸陰影。 */
          var hL = wallH(idx, w.x0 - .25), hR = wallH(idx, w.x1 + .25);
          if (hL < wh0 - .15 && d0 > -20 && d0 < W + 20) {
            var eW = Math.max(3, .16 * kFar);
            var gL = wc.createLinearGradient(d0, 0, d0 + eW, 0);
            gL.addColorStop(0, K.al('#000', .55)); gL.addColorStop(1, K.al('#000', 0));
            wc.fillStyle = gL; wc.fillRect(d0, top0, eW, wh0 * kFar);
            wc.fillStyle = K.al(K.sh(tm.base || '#5a5248', .42), .5); wc.fillRect(d0 - 1, top0, 2, wh0 * kFar);
          }
          if (hR < wh1 - .15 && d1 > -20 && d1 < W + 20) {
            var eW2 = Math.max(3, .16 * kFar);
            var gR = wc.createLinearGradient(d1 - eW2, 0, d1, 0);
            gR.addColorStop(0, K.al('#000', 0)); gR.addColorStop(1, K.al('#000', .55));
            wc.fillStyle = gR; wc.fillRect(d1 - eW2, top1, eW2, wh1 * kFar);
          }
        }
        /* 開口框也先畫進牆體離屏層；接著統一挖空，避免框素材的不透明窗心重新封住洞口。 */
        if (on('wallBody')) for (i = 0; i < visFrames.length; i++) {
          var f2 = visFrames[i], fa = A[f2.a], fm2 = M[f2.a]; if (!fa || !fm2) continue;
          var fw2 = fm2.w * kFar, fh2 = fm2.h * kFar;
          var fx2 = sx(f2.x) - fw2 / 2, fy2 = gtY - (fm2.y + fm2.h) * kFar;
          if (fx2 > W || fx2 + fw2 < 0) continue;
          wc.drawImage(fa, 0, 0, fa.width || fa._sw, fa.height || fa._sh, fx2, fy2, fw2, fh2);
        }
        /* 牆體與框體完成後才挖開口；背景層因此能真正穿過窗洞／門洞。 */
        wc.globalCompositeOperation = 'destination-out';
        for (i = 0; i < visFrames.length; i++) {
          var f = visFrames[i], fm = M[f.a]; if (!fm || !fm.cut) continue;
          var fw = fm.w * kFar, fh = fm.h * kFar;
          var fx = sx(f.x) - fw / 2, fy = gtY - (fm.y + fm.h) * kFar;
          var cx = fx + fm.cut.x * fw, cy = fy + fm.cut.y * fh, cw = fm.cut.w * fw, ch = fm.cut.h * fh;
          wc.fillStyle = '#000';
          if (fm.cut.arch) {
            wc.beginPath(); wc.moveTo(cx, cy + ch); wc.lineTo(cx, cy + ch * .45);
            wc.quadraticCurveTo(cx + cw / 2, cy - ch * .12, cx + cw, cy + ch * .45); wc.lineTo(cx + cw, cy + ch); wc.closePath(); wc.fill();
          } else if (fm.cut.jag) {
            wc.beginPath();
            for (var q = 0; q <= 16; q++) {
              var a = q / 16 * 6.2832, rj = .5 + .07 * Math.sin(q * 2.7 + f.x);
              var jx = cx + cw / 2 + Math.cos(a) * cw * rj, jy = cy + ch / 2 + Math.sin(a) * ch * rj;
              if (q === 0) wc.moveTo(jx, jy); else wc.lineTo(jx, jy);
            }
            wc.closePath(); wc.fill();
          } else wc.fillRect(cx, cy, cw, ch);
        }
        wc.globalCompositeOperation = 'source-over';
        back.drawImage(_wc, 0, 0);
      }
    }
    var pLo = lb(idx.props, wl - 9), pHi = Math.min(idx.props.length, lb(idx.props, wr + 9) + 1);
    /* 遠景本體先於地面；入土部分由後面的透視地面自然遮住。 */
    if (on('prop') && on('propFar')) {
      for (i = pLo; i < pHi; i++) {
        var fp = idx.props[i];
        if (fp.d === 'far' && !(fp.combatCover && G.CoverSystem)) drawProp(back, fp, false, 'skip');
      }
    }

    /* ── 5. 水平地面：透視平面，紋理向右斜 45° ── */
    if (on('ground')) {
      var rows = rowsFor(H);
      var gtop = x - heroPx / (ppm * SM.worldScrollScale), gbot = gtop + W / (ppm * SM.worldScrollScale);
      var vg = [];
      for (i = 0; i < idx.gnds.length; i++) { e = idx.gnds[i]; if (e.x1 > gtop - 2 && e.x0 < gbot + 2) vg.push(e); }
      for (var r = 0; r < rows.length; r++) {
        var row = rows[r], k = ppmS * SM.worldScrollScale, kp = ppm * SM.worldScrollScale;
        for (i = 0; i < vg.length; i++) {
          var gs = vg[i], gt2 = A[gs.a], gm = M[gs.a]; if (!gt2 || !gm) continue;
          var giw = gt2.width || gt2._sw, gih = gt2.height || gt2._sh;
          var twPx = gm.w * k, endX = Math.min(W, sx(gs.x1));
          if (endX <= 0) continue;
          var sy3 = (row.v * gih * 1.35) % gih, sh3 = Math.max(1, (row.v2 - row.v) * gih * 1.35);
          if (sy3 + sh3 > gih) sh3 = gih - sy3;
          var wl2 = x + (0 - heroPx) / kp;
          var n0b = Math.floor((wl2 - gs.x0) / gm.w);
          for (var n2 = n0b; ; n2++) {
            var dx2 = sx(gs.x0 + n2 * gm.w);
            if (dx2 >= endX) break;
            if (dx2 + twPx < 0) continue;
            back.drawImage(gt2, 0, sy3, giw, sh3, Math.floor(dx2), row.y, Math.ceil(twPx) + 1, row.h);
          }
        }
      }
      /* 遠端接縫陰影 */
      var gsh = back.createLinearGradient(0, gtY, 0, gtY + Math.max(4, H * .022));
      gsh.addColorStop(0, K.al('#000', .55)); gsh.addColorStop(1, K.al('#000', 0));
      back.fillStyle = gsh; back.fillRect(0, gtY, W, Math.max(4, H * .022));
    }

    /* ── 6. 貼地貼花：尺寸深度各自不同，水平投影與地面統一。 ── */
    if (on('flat')) drawFlats(back, o);

    /* ── 7. 景物：位置與接觸來自 SceneModel，遮蔽由實際繪製順序完成 ── */
    function drawPropShadow(c, p, pm, pw, ph, cx4) {
      if (p.y || p.sink) return;
      var model = SM.compileProp(p, pm, GEO, H, ph);
      c.save(); c.globalAlpha = .38;
      K.ell(c, cx4, model.supportY + Math.max(1, ph * .012), pw * .52, Math.max(2, pw * .055), '#000');
      c.restore();
    }
    function drawProp(c, p, forceFront, shadowMode) {
      var pa = A[p.a], pm = M[p.a]; if (!pa || !pm) return;
      var isNear = p.d === 'near';
      if (!!forceFront !== isNear) return;
      var planeDef = SM.plane(GEO, p.d), k4 = ppmS * planeDef.scale;
      var pw = pm.w * k4, ph = pm.h * k4;
      var cx4 = SM.projectX(planeDef, p.x, x, heroPx, ppm);
      if (cx4 + pw / 2 < -40 || cx4 - pw / 2 > W + 40) return;
      var mode = shadowMode || o.propShadowMode;
      if (mode === 'only') { drawPropShadow(c, p, pm, pw, ph, cx4); return; }
      if (mode !== 'skip') drawPropShadow(c, p, pm, pw, ph, cx4);
      var model = SM.compileProp(p, pm, GEO, H, ph);
      c.save();
      if (p.flip) { c.translate(cx4, 0); c.scale(-1, 1); c.translate(-cx4, 0); }
      c.drawImage(pa, 0, 0, pa.width || pa._sw, pa.height || pa._sh, cx4 - pw / 2, model.top, pw, ph);
      c.restore();
    }
    if (on('prop') && on('propFar')) {
      for (i = pLo; i < pHi; i++) {
        var sp = idx.props[i];
        if (sp.d === 'far' && !(sp.combatCover && G.CoverSystem)) drawPropShadow(back, sp, M[sp.a], M[sp.a].w * ppmS * S_FAR, M[sp.a].h * ppmS * S_FAR, SM.projectX(SM.plane(GEO, 'far'), sp.x, x, heroPx, ppm));
      }
    }
    if (on('prop') && on('propWalk')) {
      for (i = pLo; i < pHi; i++) {
        var bp = idx.props[i]; if (bp.d !== 'walk' || (bp.combatCover && G.CoverSystem)) continue;
        drawProp(back, bp, false);
      }
    }
    /* 吊頂燈 */
    if (on('prop') && on('lamp')) {
      for (i = 0; i < idx.lamps.length; i++) {
        var lp = idx.lamps[i], la = A[lp.a], lm = M[lp.a]; if (!la || !lm) continue;
        var lx = sx(lp.x); if (lx < -120 || lx > W + 120) continue;
        var lw = lm.w * kFar, lh = lm.h * kFar;
        back.drawImage(la, 0, 0, la.width || la._sw, la.height || la._sh, lx - lw / 2, H * .04, lw, lh);
      }
    }

    /* ── 8. 玩家之前的近景 ── */
    if (on('near') && on('propNear')) for (i = pLo; i < pHi; i++) if (idx.props[i].d === 'near') drawProp(nearCtx, idx.props[i], true);

    /* ── 9. 前景：貼視窗下緣 + 自然裁切（載具下調也不浮空） ── */
    if (on('fore')) {
      var kF = ppmS * S_FORE, foreBase = H * (1 + GEO.FORE_CROP);
      var kFP = ppm * SM.worldScrollScale, fwl = x - heroPx / kFP, fwr = fwl + W / kFP;
      for (i = 0; i < idx.fores.length; i++) {
        var fo = idx.fores[i];
        var fim = A[fo.a], fmm = M[fo.a]; if (!fim || !fmm) continue;
        var fw4 = fmm.w * kF, fh4 = fmm.h * kF;
        if (fo.x1 < fwl - 3 || fo.x0 > fwr + 3) continue;
        /* join：接口固定重合；pile：完整堆體可連續重合，也可按 step 離散成堆。
           不再強制把間距壓成條帶，也不以端點 alpha 羽化掩蓋裁切。 */
        var stp = foreStep(fo, fmm);
        var n0c = Math.floor((fwl - fo.x0) / stp); if (n0c < 0) n0c = 0;
        for (var n3 = n0c; ; n3++) {
          var wx3 = fo.x0 + n3 * stp; if (wx3 > fo.x1 + .0001) break;
          var dx3 = sx(wx3);
          if (dx3 + fw4 / 2 < 0) continue;
          if (dx3 - fw4 / 2 > W) break;
          front.drawImage(fim, 0, 0, fim.width || fim._sw, fim.height || fim._sh, dx3 - fw4 / 2, foreBase - fh4, fw4, fh4);
        }
      }
    }

    /* ── 10. 氛圍只作用於場景，不覆蓋玩家、載員或載具。
       實體近景仍在 front；光、暗角與調色統一沉到 back。 ── */
    if (on('atmos')) {
      /* 窗光柱 */
      if (on('light') && (on('wall') || o.lightOnly) && env.a.sky !== 'sky_under') {
        back.save(); back.globalCompositeOperation = 'lighter';
        for (i = 0; i < visFrames.length; i++) {
          var f3 = visFrames[i], fm4 = M[f3.a]; if (!fm4 || fm4.it || fm4.dk || !fm4.cut) continue;
          var fw5 = fm4.w * kFar, fh5 = fm4.h * kFar;
          var fx5 = sx(f3.x) - fw5 / 2, fy5 = gtY - (fm4.y + fm4.h) * kFar;
          var cx5 = fx5 + fm4.cut.x * fw5, cy5 = fy5 + fm4.cut.y * fh5, cw5 = fm4.cut.w * fw5, ch5 = fm4.cut.h * fh5;
          if (cx5 > W + 60 || cx5 + cw5 < -60) continue;
          var spread = cw5 * 1.5, drop = walkY + H * .02;
          var g5 = back.createLinearGradient(0, cy5, 0, drop);
          g5.addColorStop(0, K.al(reg.light, reg.lightA)); g5.addColorStop(1, K.al(reg.light, 0));
          back.fillStyle = g5;
          back.beginPath(); back.moveTo(cx5, cy5); back.lineTo(cx5 + cw5, cy5);
          back.lineTo(cx5 + cw5 + spread * .9, drop); back.lineTo(cx5 + spread * .35, drop); back.closePath(); back.fill();
        }
        back.restore();
      }
      /* 塵 / 孢子 / 餘燼：唯一保留的每幀程序效果。 */
      /* 暗角與區域調色只依視窗／tier，執行期可整幅快取。 */
      if (on('vignette')) {
        var vg2 = back.createRadialGradient(W * .42, H * .48, Math.min(W, H) * .28, W * .5, H * .5, Math.max(W, H) * .78);
        vg2.addColorStop(0, 'rgba(0,0,0,0)'); vg2.addColorStop(1, 'rgba(0,0,0,' + (o.tier === 2 ? .62 : .48) + ')');
        back.fillStyle = vg2; back.fillRect(0, 0, W, H);
      }
      if (on('grade')) {
        back.save(); back.globalCompositeOperation = 'overlay'; back.globalAlpha = o.tier === 2 ? .20 : .13;
        var gg = back.createLinearGradient(0, 0, 0, H);
        gg.addColorStop(0, pal.cyan); gg.addColorStop(.52, pal.iron); gg.addColorStop(1, pal.key);
        back.fillStyle = gg; back.fillRect(0, 0, W, H); back.restore();
        if (o.tier === 2) { back.save(); back.globalAlpha = .10; back.fillStyle = '#1a0508'; back.fillRect(0, 0, W, H); back.restore(); }
      }
    }
    return { env: env, node: env.node, ppm: ppm };
  }

  /* 導引線（編輯器限定） */
  function guides(c, W, H, x, route) {
    var ppm = GEO.ppmOf(H), ppmS = GEO.ppmSizeOf(H), heroPx = HERO_X * W;
    c.save();
    c.font = '600 9px ui-monospace,Menlo,Consolas,monospace'; c.textBaseline = 'middle';
    var lines = [[GT, '#b6f24a', '地面上邊緣 0.860'], [WALK, '#e8a33d', '玩家腳底／載具 0.950'], [NEAR, '#3fd0e8', '近景 0.965']];
    for (var i = 0; i < lines.length; i++) {
      var y = lines[i][0] * H;
      c.strokeStyle = K.al(lines[i][1], .75); c.lineWidth = 1; c.setLineDash([5, 4]);
      c.beginPath(); c.moveTo(0, y + .5); c.lineTo(W, y + .5); c.stroke(); c.setLineDash([]);
      c.fillStyle = K.al('#0b0a09', .8); c.fillRect(4, y - 7, c.measureText(lines[i][2]).width + 8, 13);
      c.fillStyle = lines[i][1]; c.fillText(lines[i][2], 8, y);
    }
    /* 公尺網格 */
    var s = 1, k = ppm;   /* 公尺網格＝位置換算 */
    var wl = x - heroPx / k;
    var n0 = Math.floor(wl);
    c.strokeStyle = K.al('#e8a33d', .18);
    for (var n = n0; ; n++) {
      var dx = heroPx + (n - x) * k; if (dx > W) break;
      if (dx < 0) continue;
      c.beginPath(); c.moveTo(dx + .5, GT * H); c.lineTo(dx + .5, H); c.stroke();
      if (n % 5 === 0) { c.fillStyle = K.al('#e8a33d', .55); c.fillText(n + 'm', dx + 3, H - 8); }
    }
    c.strokeStyle = K.al('#ff4d9d', .5); c.beginPath(); c.moveTo(heroPx + .5, 0); c.lineTo(heroPx + .5, H); c.stroke();
    c.restore();
    puppet(c, W, H, false);
  }

  /* ── 人偶比例參考 ─────────────────────────────────────────────────────────
     遊戲人偶：腳底 0.95H、視覺高 0.684828H（＝1.7 m）、中心 x = 0.25W。
     方塊輪廓只存在於人偶本身；這裡畫它是為了讓構圖有正確的量尺依據。
     outline=true → 編輯器：虛線外框＋量尺，不填色，避免被誤認為素材。
     outline=false → QA：實心方塊人偶，直接判斷遮擋與比例。 */
  function puppet(c, W, H, solid) {
    var hP = GEO.PUPPET_H * H, feet = GEO.FEET * H, cx = GEO.HERO_X * W;
    var top = feet - hP;
    /* 方塊人偶的節塊比例（頭 / 軀幹 / 腿），以 1.7 m 為 1 */
    var headH = hP * .155, torsoH = hP * .400, legH = hP - headH - torsoH;
    var bw = hP * .290, hw = hP * .215;
    var blocks = [
      [cx - hw / 2, top, hw, headH],                              // 頭＋盔
      [cx - bw / 2, top + headH, bw, torsoH],                     // 軀幹＋裝備
      [cx - bw / 2, top + headH + torsoH, bw * .42, legH],        // 左腿
      [cx + bw * .08, top + headH + torsoH, bw * .42, legH]       // 右腿
    ];
    c.save();
    if (solid) {
      c.globalAlpha = .92;
      for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i];
        c.fillStyle = i === 0 ? '#6d6a52' : (i === 1 ? '#4a4f3a' : '#3c4030');
        c.fillRect(b[0], b[1], b[2], b[3]);
        c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 1; c.strokeRect(b[0] + .5, b[1] + .5, b[2] - 1, b[3] - 1);
      }
    } else {
      c.setLineDash([4, 3]); c.lineWidth = 1;
      c.strokeStyle = K.al('#ff4d9d', .85);
      c.strokeRect(cx - bw / 2 + .5, top + .5, bw, hP);
      c.strokeStyle = K.al('#ff4d9d', .38);
      c.beginPath();
      c.moveTo(cx - bw / 2, top + headH); c.lineTo(cx + bw / 2, top + headH);
      c.moveTo(cx - bw / 2, top + headH + torsoH); c.lineTo(cx + bw / 2, top + headH + torsoH);
      c.stroke(); c.setLineDash([]);
      var lbl = '人偶 1.7m = ' + (GEO.PUPPET_H * 100).toFixed(1) + '%H';
      c.font = '600 9px ui-monospace,Menlo,Consolas,monospace'; c.textBaseline = 'middle';
      var tw = c.measureText(lbl).width + 8;
      c.fillStyle = K.al('#0b0a09', .82); c.fillRect(cx + bw / 2 + 4, top + 2, tw, 13);
      c.fillStyle = '#ff4d9d'; c.fillText(lbl, cx + bw / 2 + 8, top + 8.5);
    }
    c.restore();
  }

  G.STRATA_RENDER = {
    paint: paint, bands: drawBands, flats: drawFlats, rowsFor: rowsFor,
    guides: guides, puppet: puppet, nodeAt: nodeAt, envAt: envAt, buildIndex: buildIndex, wallH: wallH, foreStep: foreStep,
    invalidate: function () { _idx = null; _idxRoute = null; _wcMap = {}; _wpMap = {}; _rowsMap = {}; }
  };
}
initStrataComposer(typeof globalThis !== 'undefined' ? globalThis : window);

/* ══════════ runtime.js ══════════ */
/* ═══════════════════════════════════════════════════════════════════════════
   STRATA WORLD · 資料驅動遊戲執行期
   編輯器輸出世界資料與 STRATA_MAP 分塊契約。靜態牆體、地面、物件與前景只在
   素材就緒／分塊未命中時光柵化；正常移動幀只裁切快取、投影貼花與動態塵粒。
   動態 actor / 載具 / 戰鬥仍由原遊戲在 back 與 front 之間繪製。
   ═══════════════════════════════════════════════════════════════════════════ */
function initStrataRuntime(G) {
  'use strict';
  var C = G.STRATA_CONST, R = G.STRATA_RENDER, GEO = C.GEO, SM = G.SceneModel;
  if(!SM) throw new Error('SceneModel must load before Strata runtime');
  var BASE = G.STRATA_IMAGE_BASE || 'images/strata/';
  var VALIDATION = null;
  var IMG = {}, MISS = {}, PEND = {}, DATA = null, META = null, MAP = null, ASSETS = {}, MAP_OK = {};
  var CN = { '廢棄工廠': 'factory', '廢棄實驗室': 'lab', '郊區公路': 'road', '輻射沼澤': 'swamp', '廢土核心': 'core' };
  var _back = null, _front = null, _near = null, _bctx = null, _fctx = null, _nctx = null, _z = null;
  var _route = null, _rk = 'factory', _ri = 0, _W = 0, _H = 0, _dpr = 1, _x = 0, MC = {};
  var CACHE = {}, CACHE_BYTES = 0, CLOCK = 0, IN_FRAME = false, IDLE = 0, MISS_KEYS = [], WARM_SIG = '';
  var CFG = { chunkM: 6, budget: 192 * 1024 * 1024, warmAhead: 1 };
  var STATS = { frames: 0, cachedFrames: 0, legacyFrames: 0, cacheHits: 0, cacheMisses: 0,
    cacheBuilds: 0, coldFrameBuilds: 0, cacheBlits: 0, groundRows: 0, lastFrameMs: 0,
    totalFrameMs: 0, maxFrameMs: 0, lastBuildMs: 0, totalBuildMs: 0, evictions: 0 };

  function keyOf(region) {
    var r = String(region || '').replace(/II$/, '');
    if (G.REGION_KEYS && G.REGION_KEYS[r]) return G.REGION_KEYS[r];
    return CN[r] || r;
  }
  function routeOf(region, ri) {
    if (!DATA) return null;
    var k = keyOf(region), list = DATA[k];
    if (!list || !list.length) return null;
    return list[Math.max(0, Math.min(list.length - 1, ri | 0))];
  }
  function suffix(u) { return (typeof G.assetSuffix === 'function') ? G.assetSuffix(u) : ''; }
  function routeKey(rt) { return rt.region + '/' + rt.route + (rt._cacheVariant || ''); }
  function now() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }

  function loadOne(id) {
    if (IMG[id]) return Promise.resolve(IMG[id]);
    if (PEND[id]) return PEND[id];
    var u = BASE + id + '.png';
    PEND[id] = new Promise(function (res) {
      var im = new Image();
      im.onload = function () { IMG[id] = im; delete PEND[id]; res(im); };
      im.onerror = function () { MISS[id] = 1; delete PEND[id]; res(null); };
      im.src = u + suffix(u);
    });
    return PEND[id];
  }
  function load(ids) {
    var out = [];
    for (var i = 0; i < ids.length; i++) if (!IMG[ids[i]]) out.push(loadOne(ids[i]));
    return Promise.all(out);
  }
  function assetsOfRoute(rt) {
    var rk = routeKey(rt); if (ASSETS[rk]) return ASSETS[rk];
    var s = {};
    function add(id) { if (id) s[id] = 1; }
    for (var i = 0; i < rt.nodes.length; i++) {
      var e = rt.nodes[i].env;
      add(e.sky); add(e.ceil);
      for (var a = 0; a < e.vista.length; a++) add(e.vista[a]);
      for (var b = 0; b < e.far.length; b++) add(e.far[b]);
    }
    for (var j = 0; j < rt.els.length; j++) add(rt.els[j].a);
    return (ASSETS[rk] = Object.keys(s));
  }
  function assetsOfRegion(rk) {
    var s = {}, list = DATA[rk] || [];
    for (var i = 0; i < list.length; i++) {
      var ids = assetsOfRoute(list[i]);
      for (var j = 0; j < ids.length; j++) s[ids[j]] = 1;
    }
    return Object.keys(s);
  }
  function assetsReady(rt) {
    var ids = assetsOfRoute(rt);
    for (var i = 0; i < ids.length; i++) if (!IMG[ids[i]] && !MISS[ids[i]]) return false;
    return true;
  }

  /* allOff 讓離屏光柵化只產生指定靜態層；未指定的舊呼叫仍維持原 renderer 預設。 */
  var ALL = ['sky','vista','far','wall','wallBody','ceiling','ground','flat','prop','near','fore','atmos',
    'propFar','propWalk','propNear','lamp','light','vignette','grade'];
  function layerSet(on) {
    var l = {}; for (var i = 0; i < ALL.length; i++) l[ALL[i]] = false;
    for (var k in on) l[k] = on[k]; return l;
  }
  var GROUPS = {
    wall:     { side: 'back',  scale: SM.worldScrollScale, layers: { wall: true, wallBody: true, ceiling: false } },
    ceiling:  { side: 'back',  scale: SM.worldScrollScale, env: 1, layers: { wall: true, wallBody: false, ceiling: true } },
    ground:   { side: 'back',  scale: SM.worldScrollScale,          ground: 1, layers: { ground: true } },
    propFar:  { side: 'back',  scale: SM.worldScrollScale, layers: { prop: true, propFar: true, lamp: true }, shadowMode: 'skip' },
    propFarShadow: { side: 'back', scale: SM.worldScrollScale, layers: { prop: true, propFar: true }, shadowMode: 'only' },
    propWalk: { side: 'back',  scale: SM.worldScrollScale, layers: { prop: true, propWalk: true } },
    near:     { side: 'front', scale: SM.worldScrollScale, layers: { near: true, propNear: true } },
    fore:     { side: 'front', scale: SM.worldScrollScale, layers: { fore: true } },
    light:    { side: 'back',  scale: SM.worldScrollScale,  env: 1, lightOnly: 1,
                layers: { atmos: true, light: true } },
    grade:    { side: 'back',  scale: SM.worldScrollScale,          fixed: 1,
                layers: { atmos: true, vignette: true, grade: true } }
  };
  function mk(w, h, dpr) {
    var cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w * dpr)); cv.height = Math.max(1, Math.round(h * dpr));
    var cx = cv.getContext('2d'); cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.imageSmoothingEnabled = true;
    return { cv: cv, cx: cx };
  }
  function envOf(rt, x, W, H) {
    return R.envAt(rt, x + (W * .5 - GEO.HERO_X * W) / GEO.ppmOf(H));
  }
  function envKey(e, group) {
    if (!e) return '-';
    if (group === 'ceiling') return e.ceil || '';
    if (group === 'light') return e.sky || '';
    return '';
  }
  function trimCache() {
    var keys = Object.keys(CACHE);
    if (CACHE_BYTES <= CFG.budget && keys.length <= 144) return;
    keys.sort(function (a, b) { return CACHE[a].used - CACHE[b].used; });
    for (var i = 0; i < keys.length && (CACHE_BYTES > CFG.budget || Object.keys(CACHE).length > 144); i++) {
      var k = keys[i], e = CACHE[k]; if (!e) continue;
      CACHE_BYTES -= e.bytes; delete CACHE[k]; STATS.evictions++;
    }
  }
  function dropCaches() { CACHE = {}; CACHE_BYTES = 0; WARM_SIG = ''; R.invalidate(); }
  var EMPTY_GROUP_FLAGS = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function emptyGroup(rt, name, env) {
    if (name === 'light' && env.sky === 'sky_under') return true;
    if (name === 'ceiling' && !env.ceil) return true;
    if (name === 'grade' || name === 'ground') return false;
    if (!EMPTY_GROUP_FLAGS) return false;
    var f = EMPTY_GROUP_FLAGS.get(rt);
    if (!f) {
      f = { wall: true, ceiling: true, propFar: true, propWalk: true, near: true, fore: true };
      for (var i = 0; i < rt.els.length; i++) {
        var e = rt.els[i];
        if (e.t === 'wall') f.wall = false;
        if (e.t === 'wall' && e.cl) f.ceiling = false;
        if (e.t === 'lamp') f.propFar = false;
        if (e.t === 'prop' && !e.combatCover) {
          if (e.d === 'far') f.propFar = false;
          if (e.d === 'walk') f.propWalk = false;
          if (e.d === 'near') f.near = false;
        }
        if (e.t === 'fore') f.fore = false;
      }
      EMPTY_GROUP_FLAGS.set(rt, f);
    }
    if (name === 'propFarShadow') return f.propFar;
    return !!f[name];
  }

  function getCache(rt, chunk, name, env, W, H, dpr, tier) {
    if (emptyGroup(rt, name, env)) return null;
    var def = GROUPS[name], origin = def.fixed ? 0 : chunk * CFG.chunkM;
    var ek = def.env ? envKey(env, name) : '-';
    var key = [routeKey(rt), def.fixed ? 'screen' : chunk, name, ek, W, H, dpr, tier].join('@');
    var hit = CACHE[key];
    if (hit) { hit.used = ++CLOCK; STATS.cacheHits++; return hit; }
    STATS.cacheMisses++; STATS.cacheBuilds++; if (IN_FRAME) { STATS.coldFrameBuilds++; if (MISS_KEYS.length < 24) MISS_KEYS.push(key); }
    var ppm = GEO.ppmOf(H), maxScale = def.scale;
    var W2 = def.fixed ? W : Math.ceil(W + CFG.chunkM * ppm * maxScale + 8);
    var hero = GEO.HERO_X * W, hero2 = GEO.HERO_X * W2;
    var cx = def.fixed ? 0 : origin;
    var cacheDpr = Math.min(1, dpr);
    var target = mk(W2, H, cacheDpr), dummy = mk(1 / cacheDpr, 1 / cacheDpr, cacheDpr);
    var back = def.side === 'back' ? target : dummy, front = def.side === 'front' ? target : dummy;
    var t0 = now();
    R.paint(back.cx, front.cx, {
      W: W2, H: H, x: cx, route: rt, A: IMG, M: META, t: 0, tier: tier,
      layers: layerSet(def.layers), lightOnly: !!def.lightOnly, transparentBase: true, heroPx: hero,
      propShadowMode: def.shadowMode,
      envOverride: { a: env, b: env, t: 0, node: env && env.node }
    });
    var dt = now() - t0; STATS.lastBuildMs = dt; STATS.totalBuildMs += dt;
    var cachedImage = target.cv;
    if (target.cv.transferToImageBitmap) {
      try { cachedImage = target.cv.transferToImageBitmap(); } catch (ignored) {}
    }
    hit = { cv: cachedImage, w: W2, h: H, origin: origin, scale: def.scale,
      ground: !!def.ground, fixed: !!def.fixed, dpr: cacheDpr,
      bytes: target.cv.width * target.cv.height * 4, used: ++CLOCK };
    CACHE[key] = hit; CACHE_BYTES += hit.bytes; trimCache(); return hit;
  }
  function blit(cx, e, x, W, H, ppm, alpha) {
    if (!e) return;
    var previousAlpha = cx.globalAlpha;
    cx.globalAlpha = alpha == null ? 1 : alpha;
    if (e.fixed) { cx.drawImage(e.cv, 0, 0, e.cv.width, e.cv.height, 0, 0, W, H); STATS.cacheBlits++; cx.globalAlpha = previousAlpha; return; }
    var delta = (x - e.origin) * ppm;
    if (e.ground) {
      var rows = R.rowsFor(H);
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i], sx = delta * e.scale * e.dpr, sy = r.y * e.dpr;
        cx.drawImage(e.cv, sx, sy, W * e.dpr, r.h * e.dpr, 0, r.y, W, r.h);
        STATS.cacheBlits++; STATS.groundRows++;
      }
    } else {
      var dx = delta * e.scale * e.dpr;
      cx.drawImage(e.cv, dx, 0, W * e.dpr, H * e.dpr, 0, 0, W, H); STATS.cacheBlits++;
    }
    cx.globalAlpha = previousAlpha;
  }
  function manifestOK(rt) {
    var rk = routeKey(rt); if (Object.prototype.hasOwnProperty.call(MAP_OK, rk)) return MAP_OK[rk];
    var ok = false, source = rt._manifestRoute || rt;
    if (MAP && MAP.schema === 'strata-map/v1') {
      var list = MAP.routes || [];
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (m.region === source.region && m.route === source.route) {
          ok = Math.abs(m.len - source.len) < .02 && m.nodes === source.nodes.length && m.elements === source.els.length; break;
        }
      }
    }
    return (MAP_OK[rk] = ok);
  }
  function ensureScene(rt, x, W, H, dpr, tier) {
    if (!assetsReady(rt)) return false;
    var env = envOf(rt, x, W, H), chunk = Math.floor(x / CFG.chunkM);
    for (var k in GROUPS) getCache(rt, chunk, k, env.a, W, H, dpr, tier);
    return true;
  }
  var WARM_JOBS = [], WARM_RESOLVE = null;
  function pumpWarm() {
    var job = WARM_JOBS.shift();
    if (!job) {
      if (WARM_RESOLVE) WARM_RESOLVE();
      WARM_RESOLVE = null; IDLE = 0; return;
    }
    getCache(job.rt, job.chunk, job.name, job.env, job.W, job.H, job.dpr, job.tier);
    if (WARM_JOBS.length) setTimeout(pumpWarm, 0);
    else { if (WARM_RESOLVE) WARM_RESOLVE(); WARM_RESOLVE = null; IDLE = 0; }
  }
  function queueWarm(rt, x, W, H, dpr, tier) {
    if (!rt || !W || !H || !assetsReady(rt)) return Promise.resolve(false);
    var baseChunk = Math.floor(x / CFG.chunkM);
    for (var c = 0; c <= CFG.warmAhead; c++) {
      var chunk = baseChunk + c;
      if (chunk * CFG.chunkM > rt.len + CFG.chunkM) continue;
      var env = envOf(rt, chunk * CFG.chunkM, W, H);
      for (var name in GROUPS) WARM_JOBS.push({ rt: rt, chunk: chunk, name: name, env: env.a, W: W, H: H, dpr: dpr, tier: tier });
    }
    if (!WARM_JOBS.length) return Promise.resolve(true);
    return new Promise(function (resolve) {
      WARM_RESOLVE = resolve;
      if (!IDLE) IDLE = setTimeout(pumpWarm, 0);
    });
  }
  function scheduleWarm(rt) {
    if (IDLE || !rt || rt !== _route || !_W || !assetsReady(rt)) return;
    var speed = (typeof G._currentWorldSpeed === 'function') ? Math.abs(G._currentWorldSpeed()) : 0;
    var ahead = speed > 8 ? 4 : 1;
    if (CFG.warmAhead !== ahead) { CFG.warmAhead = ahead; WARM_SIG = ''; }
    var tier = /II$/.test(_rk) ? 2 : 1;
    var sig = [routeKey(rt), Math.floor(_x / CFG.chunkM), _W, _H, _dpr, tier, ahead].join('@');
    if (sig === WARM_SIG) return; WARM_SIG = sig;
    IDLE = setTimeout(function () {
      IDLE = 0;
      queueWarm(rt, _x, _W, _H, _dpr, tier).catch(function (error) {
        console.warn('[strata warm]', error); IDLE = 0;
      });
    }, 0);
  }

  function paintCached(bctx, fctx, o) {
    var W = o.W, H = o.H, x = o.x, rt = o.route, tier = o.tier || 1, dpr = o.dpr || 1;
    var ppm = GEO.ppmOf(H), env = envOf(rt, x, W, H), chunk = Math.floor(x / CFG.chunkM);
    var L = o.layers || {}; function on(k) { return L[k] !== false; }
    var nearCtx = o.nearCtx || fctx;
    bctx.clearRect(0, 0, W, H); fctx.clearRect(0, 0, W, H); nearCtx.clearRect(0, 0, W, H);
    bctx.imageSmoothingEnabled = true; fctx.imageSmoothingEnabled = true;
    function group(name, cx, envDef, alpha) { blit(cx, getCache(rt, chunk, name, envDef || env.a, W, H, dpr, tier), x, W, H, ppm, alpha); }
    function groundAndCeilingInTransition(cx) {
      /* 快取只保存單一環境，不能把 3.5m 交叉淡入凍結成突變。 */
      var target = mk(W, H, dpr), dummy = mk(1, 1, dpr);
      R.paint(target.cx, dummy.cx, {
        W: W, H: H, x: x, route: rt, A: IMG, M: META, t: 0, tier: tier,
        layers: { ground: true, ceiling: true, atmos: true, light: true }, transparentBase: true, heroPx: GEO.HERO_X * W
      });
      cx.drawImage(target.cv, 0, 0, W, H);
    }
    if (on('sky')) {
      var sa = IMG[env.a.sky], sb = IMG[env.b.sky], sameSky = env.a.sky === env.b.sky;
      if (sa) { bctx.globalAlpha = sameSky ? 1 : 1 - env.t; bctx.drawImage(sa, 0, 0, sa.width || sa._sw, sa.height || sa._sh, 0, 0, W, H); bctx.globalAlpha = 1; }
      else { bctx.fillStyle = '#0d0b0a'; bctx.fillRect(0, 0, W, H); }
      if (!sameSky && env.t > .01 && sb) { bctx.globalAlpha = env.t; bctx.drawImage(sb, 0, 0, sb.width || sb._sw, sb.height || sb._sh, 0, 0, W, H); bctx.globalAlpha = 1; }
    } else { bctx.fillStyle = '#0b0a09'; bctx.fillRect(0, 0, W, H); }
    if (on('vista')) R.bands(bctx, { W: W, H: H, x: x, route: rt, A: IMG, M: META }, env, 'vista');
    if (on('far')) R.bands(bctx, { W: W, H: H, x: x, route: rt, A: IMG, M: META }, env, 'far');
    if (on('wall')) {
      var ceilingChanged = envKey(env.a, 'ceiling') !== envKey(env.b, 'ceiling');
      if (env.t > .01) {
        group('wall', bctx);
        groundAndCeilingInTransition(bctx);
      } else {
        if (on('ceiling')) group('ceiling', bctx, env.a, 1);
        group('wall', bctx);
      }
    }
    if (on('prop') && (on('propFar') || on('lamp'))) group('propFar', bctx);
    if (on('ground') && env.t <= .01) group('ground', bctx);
    if (on('flat')) R.flats(bctx, { W: W, H: H, x: x, route: rt, A: IMG, M: META });
    if (on('prop')) {
      if (on('propFar')) group('propFarShadow', bctx);
      if (on('propWalk')) group('propWalk', bctx);
    }
    if (on('near') && on('propNear')) group('near', nearCtx);
    if (on('fore')) group('fore', fctx);
    if (on('atmos')) {
      if (on('light') && env.a.sky !== 'sky_under' && env.t <= .01) {
        var lightChanged = envKey(env.a, 'light') !== envKey(env.b, 'light');
        group('light', bctx, env.a, lightChanged ? 1 - env.t : 1);
        if (env.t > .01 && lightChanged) group('light', bctx, env.b, env.t);
      }
      if (on('vignette') || on('grade')) group('grade', bctx);
    }
    return { env: env, node: env.node, ppm: ppm };
  }

  var API = {
    version: '2.0.0',
    init: function (data, meta, opts) {
      var nextMap = (opts && opts.map) || G.STRATA_MAP || null;
      VALIDATION = SM.validateWorld(data, meta);
      if(nextMap && nextMap.revision && !VALIDATION.ok){
        var first = VALIDATION.issues[0];
        throw new Error('Invalid published world: ' + first.reason + ' at ' + first.region + '/' + first.route + ' ' + first.asset);
      }
      DATA = data; META = meta; MAP = nextMap;
      if (opts && opts.base) BASE = opts.base;
      if (MAP && MAP.chunkM > 0) CFG.chunkM = MAP.chunkM;
      if (MAP && MAP.cacheBytes > 0) CFG.budget = Math.max(CFG.budget, MAP.cacheBytes);
      if (MAP && MAP.warmAhead >= 0) CFG.warmAhead = MAP.warmAhead;
      MC = {}; ASSETS = {}; MAP_OK = {}; dropCaches(); return API;
    },
    ready: function () { return !!(DATA && META); },
    data: function () { return DATA; }, meta: function () { return META; }, map: function () { return MAP; },
    validation: function () { return VALIDATION; },
    keyOf: keyOf, routeOf: routeOf,
    mapFor: function (region, ri) {
      var ck = keyOf(region) + '#' + (ri | 0);
      if (MC[ck]) return MC[ck];
      var rt = routeOf(region, ri); if (!rt) return null;
      var nodes = [], covers = {}, worldCovers = [];
      for (var c = 0; c < rt.els.length; c++) {
        var ce = rt.els[c]; if (ce.combatCover) covers[ce.id] = ce;
      }
      function coverDefinition(cover) {
        var def = META[cover.a];
        return { id: cover.id, asset: cover.a, worldX: cover.x,
          width: def.w * GEO.SIZE_K, height: def.h * GEO.SIZE_K, depth: 'walk' };
      }
      for (var i = 0; i < rt.nodes.length; i++) {
        var n = rt.nodes[i], evs = [];
        for (var j = 0; j < n.events.length; j++) {
          var ev = n.events[j], out = { id: ev.id, worldX: ev.x, type: ev.type };
          if (ev.coverId) {
            var cover = covers[ev.coverId];
            if (!cover) throw new Error('Combat event cover missing: ' + ev.id);
            out.cover = coverDefinition(cover);
          }
          evs.push(out);
        }
        nodes.push({ idx: i, name: n.name, startX: n.x0, endX: n.x1, len: n.len, kind: n.kind, events: evs });
      }
      for (var id in covers) if (covers[id].worldCover) worldCovers.push(coverDefinition(covers[id]));
      return (MC[ck] = { nodes: nodes, covers: worldCovers, totalLen: rt.len, region: keyOf(region), routeIdx: ri | 0, revision: MAP && MAP.revision });
    },
    preloadRegion: function (region) { return DATA ? load(assetsOfRegion(keyOf(region))) : Promise.resolve([]); },
    preloadRoute: function (region, ri) {
      var rt = typeof region === 'object' ? region : routeOf(region, ri);
      if (!rt) return Promise.resolve([]);
      return load(assetsOfRoute(rt)).then(function (a) { scheduleWarm(rt); return a; });
    },
    preloadAll: function () {
      if (!DATA) return Promise.resolve([]);
      var ids = [];
      for (var k in DATA) { var a = assetsOfRegion(k); for (var i = 0; i < a.length; i++) ids.push(a[i]); }
      return load(ids);
    },
    loadedCount: function () { return Object.keys(IMG).length; }, missing: function () { return Object.keys(MISS); },
    assets: function () { return IMG; },
    mount: function (z1) {
      if (!z1) return null;
      if (_z === z1 && _back && _front && _near && z1.contains(_back) && z1.contains(_front) && z1.contains(_near)) return _back;
      _z = z1;
      var world = z1.querySelector('.world-camera');
      var scroll = z1.querySelector('.bg-scroll') || world || z1.querySelector('.battle-scene') || z1, track = z1.querySelector('.bg-track');
      if (track) { track.style.animation = 'none'; track.style.transform = 'none'; track.style.display = 'none'; }
      var b = z1.querySelector('canvas.strata-back');
      if (!b) { b = document.createElement('canvas'); b.className = 'strata-back'; scroll.appendChild(b); }
      var f = z1.querySelector('canvas.strata-front');
      var frontHost = world || z1.querySelector('.scene') || z1.querySelector('.battle-scene') || scroll;
      var n = z1.querySelector('canvas.strata-near');
      if (!n) { n = document.createElement('canvas'); n.className = 'strata-near'; frontHost.appendChild(n); }
      if (!f) { f = document.createElement('canvas'); f.className = 'strata-front'; frontHost.appendChild(f); }
      _back = b; _front = f; _near = n; _bctx = b.getContext('2d'); _fctx = f.getContext('2d'); _nctx = n.getContext('2d'); _W = 0; _H = 0;
      return b;
    },
    setRoute: function (region, ri) {
      var rt = routeOf(region, ri); _rk = keyOf(region); _ri = ri | 0;
      if (rt && rt !== _route) { _route = rt; API.preloadRoute(region, ri); }
      return rt;
    },
    frame: function (o) {
      if (!DATA || !META) return;
      var t0 = now(), z1 = o.zone || _z; if (!z1) return;
      API.mount(z1);
      var rt = o.route || routeOf(o.region, o.routeIdx) || _route; if (!rt) return;
      if (rt !== _route) { _route = rt; API.preloadRoute(rt.region, rt.route); }
      var W = z1.clientWidth | 0, H = z1.clientHeight | 0; if (W < 8 || H < 8) return;
      var dpr = Math.min(1, G.devicePixelRatio || 1);
      if (W !== _W || H !== _H || dpr !== _dpr) {
        _W = W; _H = H; _dpr = dpr;
        _back.width = Math.round(W * dpr); _back.height = Math.round(H * dpr);
        _front.width = _back.width; _front.height = _back.height;
        _near.width = _back.width; _near.height = _back.height;
        _back.style.width = W + 'px'; _back.style.height = H + 'px';
        _front.style.width = W + 'px'; _front.style.height = H + 'px';
        _near.style.width = W + 'px'; _near.style.height = H + 'px'; dropCaches();
      }
      _x = o.worldX || 0; _bctx.setTransform(dpr, 0, 0, dpr, 0, 0); _fctx.setTransform(dpr, 0, 0, dpr, 0, 0); _nctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      STATS.frames++;
      var out;
      if (manifestOK(rt)) {
        IN_FRAME = true;
        if (assetsReady(rt)) { out = paintCached(_bctx, _fctx, { W: W, H: H, x: _x, route: rt, t: o.t || 0, tier: o.tier || 1, layers: o.layers || {}, dpr: dpr, nearCtx: _nctx }); STATS.cachedFrames++; }
        IN_FRAME = false; scheduleWarm(rt);
      } else {
        STATS.legacyFrames++;
        out = R.paint(_bctx, _fctx, { W: W, H: H, x: _x, route: rt, A: IMG, M: META, t: o.t || 0, tier: o.tier || 1, layers: o.layers || {}, nearCtx: _nctx });
      }
      var dt = now() - t0; STATS.lastFrameMs = dt; STATS.totalFrameMs += dt; if (dt > STATS.maxFrameMs) STATS.maxFrameMs = dt;
      return out;
    },
    warm: function (region, ri, x, W, H, tier) {
      var rt = routeOf(region, ri); if (!rt) return Promise.resolve(false);
      return API.preloadRoute(region, ri).then(function () {
        IN_FRAME = false; return queueWarm(rt, x || 0, W || _W, H || _H, _dpr || 1, tier || 1);
      });
    },
    stats: function () {
      var s = {}; for (var k in STATS) s[k] = STATS[k];
      s.mode = MAP && MAP.schema === 'strata-map/v1' ? 'precomputed-chunk-cache' : 'legacy-direct';
      s.cacheEntries = Object.keys(CACHE).length; s.cacheBytes = CACHE_BYTES; s.cacheMiB = CACHE_BYTES / 1048576;
      s.averageFrameMs = STATS.frames ? STATS.totalFrameMs / STATS.frames : 0; s.chunkM = CFG.chunkM; s.coldMissKeys = MISS_KEYS.slice(); return s;
    },
    resetStats: function () { for (var k in STATS) STATS[k] = 0; MISS_KEYS = []; },
    invalidate: function () { _W = 0; _H = 0; dropCaches(); },
    localX: function (node, worldX) {
      if (!node) return worldX;
      var mp = API.mapFor(node.region, node.routeIdx);
      if (!mp || !mp.nodes.length) return worldX;
      var an = mp.nodes[node.idx];
      if (an) return worldX - (node.startX - an.startX);
      /* 後續生成節點沿用同一路線的完整透視與素材，不得回退到路線外世界座標。 */
      var cycle = Math.floor(node.idx / mp.nodes.length), idx = node.idx % mp.nodes.length;
      an = mp.nodes[idx];
      return worldX - node.startX + an.startX + cycle * mp.totalLen;
    },
    frameNode: function (z1, node, worldX, region, ri) {
      var rg = (node && node.region) || region;
      var rIdx = (node && node.routeIdx !== undefined) ? node.routeIdx : (ri || 0);
      return API.frame({ zone: z1, worldX: API.localX(node, worldX), region: rg, routeIdx: rIdx,
        tier: /II$/.test(String(rg)) ? 2 : 1, t: now() / 1000 });
    },
    /* 相容／驗證入口：只有明確呼叫才直接執行舊完整 renderer；正常遊戲 frame 不走這裡。 */
    paintTo: function (bctx, fctx, o) { o.A = IMG; o.M = META; return R.paint(bctx, fctx, o); }
  };
  G.STRATA = API;
}
initStrataRuntime(typeof window !== 'undefined' ? window : globalThis);

if(window.STRATA_DATA&&window.STRATA)window.STRATA.init(window.STRATA_DATA,window.STRATA_META,{map:window.STRATA_MAP});
