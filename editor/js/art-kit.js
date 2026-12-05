/* ══════════ art-kit.js ══════════ */
/* ═══════════════════════════════════════════════════════════════════════════
   STRATA WORLD · 01 · 繪圖工具箱（編輯器與烘焙器共用的唯一筆刷）
   光源統一：左上 35° 主光 + 右下環境遮蔽 + 底部接地暗化。
   ═══════════════════════════════════════════════════════════════════════════ */
(function (G) {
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
})(typeof globalThis !== 'undefined' ? globalThis : window);
