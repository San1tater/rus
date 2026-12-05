/* ══════════ art-props.js ══════════ */
/* ═══════════════════════════════════════════════════════════════════════════
   STRATA WORLD · 03 · 物件素材：景物 / 貼地貼花 / 開口框
   每一個都是完整個體（有自己的輪廓、受光、接地暗部），不是裁切碎片。
   ═══════════════════════════════════════════════════════════════════════════ */
(function (G) {
  'use strict';
  var K = G.STRATA_KIT;
  var al = K.al, sh = K.sh, mix = K.mix, lg = K.lg, box = K.box, poly = K.poly, ell = K.ell,
    line = K.line, metal = K.metal, grime = K.grime, speck = K.speck, crack = K.crack,
    rr = K.rr, ri = K.ri, pick = K.pick, glow = K.glow, rrect = K.rrect, ao = K.ao;

  var A = {};
  function P(id, name, w, h, draw, opt) {
    var o = { id: id, kind: 'prop', name: name, w: w, h: h, contact: 1, draw: draw };
    if (opt) for (var k in opt) o[k] = opt[k];
    A[id] = o; return o;
  }
  function F(id, name, w, l, draw, opt) {
    var o = { id: id, kind: 'flat', name: name, w: w, h: l, draw: draw };
    if (opt) for (var k in opt) o[k] = opt[k];
    A[id] = o; return o;
  }

  /* ── 共用构件 ── */
  function drum(c, x, y, w, h, col, R, label) {
    lg(c, x, y, w, h, [[0, sh(col, -.3)], [.22, sh(col, .22)], [.55, col], [1, sh(col, -.42)]], true);
    ell(c, x + w / 2, y, w / 2, w * .13, sh(col, .3));
    ell(c, x + w / 2, y, w * .40, w * .10, sh(col, .05));
    [.22, .5, .78].forEach(function (f) { box(c, x, y + h * f, w, h * .045, al('#000', .28)); box(c, x, y + h * f, w, h * .012, al('#fff', .12)); });
    if (label) { c.save(); c.globalAlpha = .5; K.text(c, label, x + w / 2, y + h * .36, w * .22, '#e8dcc0'); c.restore(); }
    K.streaks(c, x, y, w, h, 5, '#7c2d12', R);
    ell(c, x + w / 2, y + h, w / 2, w * .10, al('#000', .5));
  }
  function crate(c, x, y, w, h, col, R) {
    metal(c, x, y, w, h, col, R, { streak: false });
    line(c, x, y, x + w, y + h, al('#000', .25), Math.max(1.5, w * .03));
    line(c, x + w, y, x, y + h, al('#000', .25), Math.max(1.5, w * .03));
    box(c, x, y, w, h * .10, al(sh(col, .3), .5));
    box(c, x, y + h * .90, w, h * .10, al('#000', .35));
    speck(c, x, y, w, h, 40, ['#2a1e14', '#8a7050'], R, 2);
  }
  function wheel(c, x, y, r, R) {
    ell(c, x, y, r, r, '#141210'); ell(c, x, y, r * .62, r * .62, '#2a2622');
    ell(c, x, y, r * .34, r * .34, '#4a443c'); ell(c, x - r * .1, y - r * .1, r * .18, r * .18, '#6a6258');
    for (var i = 0; i < 6; i++) { var a = i * 1.047; ell(c, x + Math.cos(a) * r * .48, y + Math.sin(a) * r * .48, r * .07, r * .07, '#1a1814'); }
  }
  function legs(c, x, y, w, h, col) { box(c, x, y, w * .08, h, col); box(c, x + w * .92, y, w * .08, h, col); }
  function tarps(c, x, y, w, h, col, R) {
    c.beginPath(); c.moveTo(x, y + h);
    for (var i = 0; i <= 8; i++) c.lineTo(x + w * i / 8, y + h * (.1 + .3 * Math.abs(Math.sin(i * 1.3))));
    c.lineTo(x + w, y + h); c.closePath(); c.fillStyle = col; c.fill();
  }

  /* ══════════ 工廠 ══════════ */
  P('barrel', '油桶', .62, .92, function (c, W, H, u, R) { drum(c, W * .06, H * .06, W * .88, H * .92, '#7c4a1e', R, 'ОИЛ'); ao(c, 0, 0, W, H); });
  P('barrel_cluster', '油桶群', 1.55, .96, function (c, W, H, u, R) {
    drum(c, W * .02, H * .10, W * .30, H * .88, '#6a5a2a', R);
    drum(c, W * .34, H * .04, W * .30, H * .94, '#7c4a1e', R, 'А-7');
    drum(c, W * .66, H * .12, W * .32, H * .86, '#4a5a3a', R);
    ao(c, 0, 0, W, H);
  });
  P('barrel_tipped', '倒地油桶', 1.0, .64, function (c, W, H, u, R) {
    c.save(); c.translate(W * .5, H * .62); c.rotate(-.08);
    lg(c, -W * .44, -H * .30, W * .88, H * .60, [[0, sh('#6a4a22', -.3)], [.25, sh('#6a4a22', .2)], [1, sh('#6a4a22', -.4)]]);
    ell(c, W * .44, 0, H * .12, H * .30, sh('#6a4a22', .18));
    ell(c, -W * .44, 0, H * .12, H * .30, sh('#6a4a22', -.35));
    [-.2, .1].forEach(function (f) { box(c, W * f, -H * .30, W * .04, H * .60, al('#000', .3)); });
    c.restore();
    ell(c, W * .72, H * .88, W * .26, H * .10, al('#14100a', .75));
    ao(c, 0, 0, W, H);
  }, { contact: .95 });
  P('crate_stack', '木箱堆', 1.6, 1.5, function (c, W, H, u, R) {
    crate(c, W * .04, H * .52, W * .58, H * .46, '#6a5238', R);
    crate(c, W * .62, H * .60, W * .36, H * .38, '#5a4630', R);
    crate(c, W * .16, H * .06, W * .52, H * .46, '#7a6244', R);
    K.text(c, 'ЗАПЧАСТИ', W * .42, H * .29, W * .07, al('#2a1e14', .6));
    ao(c, 0, 0, W, H);
  });
  P('pallet', '棧板', 1.2, .16, function (c, W, H, u, R) {
    box(c, 0, H * .1, W, H * .35, '#6a5238');
    for (var i = 0; i < 5; i++) box(c, W * i / 5 + 2, 0, W / 5 - 4, H * .35, '#7a6244');
    for (var j = 0; j < 3; j++) box(c, W * (.05 + j * .42), H * .45, W * .12, H * .55, '#4a3826');
    ao(c, 0, 0, W, H);
  });
  P('cable_spool', '電纜盤', 1.1, 1.1, function (c, W, H, u, R) {
    ell(c, W * .5, H * .5, W * .48, H * .48, '#6a5238');
    ell(c, W * .5, H * .5, W * .40, H * .40, '#4a3826');
    ell(c, W * .5, H * .5, W * .32, H * .32, '#2a2620');
    for (var i = 0; i < 16; i++) { var a = i * .3927; line(c, W * .5 + Math.cos(a) * W * .18, H * .5 + Math.sin(a) * H * .18, W * .5 + Math.cos(a) * W * .31, H * .5 + Math.sin(a) * H * .31, al('#4a443c', .8), 3); }
    ell(c, W * .5, H * .5, W * .12, H * .12, '#7a6244');
    ell(c, W * .36, H * .34, W * .10, H * .06, al('#fff', .07));
    ao(c, 0, 0, W, H);
  });
  P('locker', '置物櫃', .95, 1.9, function (c, W, H, u, R) {
    metal(c, 0, 0, W, H, '#4a5a52', R, {});
    line(c, W * .5, 0, W * .5, H, al('#000', .5), 2);
    for (var s = 0; s < 2; s++) {
      var x = W * (.06 + s * .5);
      for (var i = 0; i < 4; i++) box(c, x + W * .06, H * (.06 + i * .035), W * .30, H * .012, al('#000', .45));
      box(c, x + W * .30, H * .42, W * .05, H * .10, '#2a2620');
    }
    poly(c, [[W * .52, H * .30], [W * .96, H * .34], [W * .96, H * .98], [W * .52, H * .96]], al('#0a0806', .8));
    grime(c, 0, 0, W, H, '#0a0806', .5);
  });
  P('shelf', '貨架單元', 2.0, 2.2, function (c, W, H, u, R) {
    box(c, 0, 0, W * .06, H, '#4a4238'); box(c, W * .94, 0, W * .06, H, '#4a4238');
    for (var i = 0; i < 4; i++) {
      var y = H * (.12 + i * .26);
      box(c, 0, y, W, H * .035, '#5a5248'); box(c, 0, y, W, H * .010, al('#fff', .12));
      var n = ri(R, 1, 3);
      for (var k = 0; k < n; k++) { var bx = W * rr(R, .08, .70), bw = W * rr(R, .12, .24), bh = H * rr(R, .07, .16); crate(c, bx, y - bh, bw, bh, pick(R, ['#6a5238', '#4a5a52', '#7c4a1e']), R); }
    }
    grime(c, 0, 0, W, H, '#0a0806', .45);
  });
  P('workbench', '工作台', 1.6, 1.8, function (c, W, H, u, R) {
    box(c, 0, H * .18, W, H * .12, '#6a5238'); box(c, 0, H * .18, W, H * .03, al('#fff', .12));
    legs(c, W * .04, H * .30, W * .92, H * .70, '#3e382f');
    box(c, W * .10, H * .55, W * .80, H * .06, '#4a4238');
    box(c, W * .62, H * .02, W * .22, H * .17, '#3a4a4a');
    ell(c, W * .22, H * .13, W * .07, H * .05, '#7c2d12');
    box(c, W * .34, H * .08, W * .16, H * .10, '#5a5248');
    ao(c, 0, 0, W, H);
  });
  P('lathe', '車床殘骸', 2.6, 1.75, function (c, W, H, u, R) {
    metal(c, W * .04, H * .52, W * .92, H * .46, '#3e4a44', R, {});
    metal(c, W * .06, H * .22, W * .30, H * .34, '#4a5a52', R, {});
    box(c, W * .36, H * .40, W * .52, H * .12, '#5a5248');
    ell(c, W * .40, H * .40, W * .06, H * .09, '#6a6258');
    for (var i = 0; i < 3; i++) ell(c, W * (.14 + i * .07), H * .32, W * .022, H * .035, '#2a2620');
    box(c, W * .70, H * .18, W * .12, H * .24, '#4a4238');
    line(c, W * .82, H * .22, W * .94, H * .10, '#6a6258', 4);
    K.streaks(c, 0, H * .3, W, H * .7, 10, '#7c2d12', R);
    grime(c, 0, 0, W, H, '#0a0806', .5);
  });
  P('boiler', '鍋爐', 2.4, 2.9, function (c, W, H, u, R) {
    rrect(c, W * .08, H * .06, W * .84, H * .92, W * .12);
    var g = c.createLinearGradient(W * .08, 0, W * .92, 0);
    g.addColorStop(0, '#3a332c'); g.addColorStop(.28, '#6a5a48'); g.addColorStop(.7, '#4a4238'); g.addColorStop(1, '#241d18');
    c.fillStyle = g; c.fill();
    for (var i = 1; i < 5; i++) { var y = H * (.06 + i * .18); line(c, W * .08, y, W * .92, y, al('#000', .35), 3); for (var b = 0; b < 8; b++) K.dot3(c, W * (.12 + b * .108), y, u * .018, '#6a5a48'); }
    ell(c, W * .5, H * .52, W * .20, H * .13, '#2a231c'); ell(c, W * .5, H * .52, W * .16, H * .10, '#14100c');
    glow(c, W * .5, H * .52, W * .22, '#ff7a2f', .18);
    K.pipeH(c, W * .0, H * .16, W * .3, u * .06, '#5a5248');
    ell(c, W * .78, H * .26, W * .07, H * .045, '#c8b48a');
    K.streaks(c, 0, 0, W, H, 14, '#7c2d12', R);
    grime(c, 0, 0, W, H, '#0a0806', .55);
  });
  P('generator', '發電機', 1.8, 1.3, function (c, W, H, u, R) {
    metal(c, W * .04, H * .28, W * .92, H * .68, '#4a5a3a', R, { ribs: true, ribStep: W / 8 });
    K.pipeH(c, W * .12, H * .18, W * .5, u * .07, '#5a5248');
    ell(c, W * .80, H * .50, W * .12, H * .17, '#2a2620');
    for (var i = 0; i < 6; i++) { var a = i * 1.047; line(c, W * .80, H * .50, W * .80 + Math.cos(a) * W * .11, H * .50 + Math.sin(a) * H * .16, al('#6a6258', .7), 2); }
    box(c, W * .10, H * .40, W * .18, H * .16, '#1a1814');
    box(c, W * .12, H * .43, W * .05, H * .04, al('#b6f24a', .6));
    grime(c, 0, 0, W, H, '#0a0806', .5);
  });
  P('transformer', '變壓器箱', 1.25, 1.65, function (c, W, H, u, R) {
    metal(c, W * .06, H * .12, W * .88, H * .86, '#4a4a44', R, {});
    for (var i = 0; i < 7; i++) box(c, W * .10, H * (.20 + i * .09), W * .80, H * .03, al('#000', .35));
    for (var k = 0; k < 3; k++) { var x = W * (.24 + k * .26); box(c, x, H * .02, W * .07, H * .12, '#6a6258'); ell(c, x + W * .035, H * .02, W * .05, H * .022, '#8a8478'); }
    K.warnStripes(c, W * .30, H * .52, W * .40, H * .14, '#e8a33d', '#1a1610', W * .06);
    K.text(c, '⚡', W * .5, H * .80, W * .22, al('#e8a33d', .5));
    grime(c, 0, 0, W, H, '#0a0806', .5);
  });
  P('valve', '管閥組', .95, 1.45, function (c, W, H, u, R) {
    K.pipeV(c, W * .34, 0, W * .32, H, '#5a5248');
    K.flange(c, W * .34, H * .18, W * .32, u * .07, '#5a5248');
    K.flange(c, W * .34, H * .82, W * .32, u * .07, '#5a5248');
    ell(c, W * .5, H * .46, W * .44, H * .12, 'none', '#8a4a24', u * .035);
    for (var i = 0; i < 4; i++) { var a = i * .785; line(c, W * .5 - Math.cos(a) * W * .42, H * .46 - Math.sin(a) * H * .11, W * .5 + Math.cos(a) * W * .42, H * .46 + Math.sin(a) * H * .11, '#8a4a24', u * .022); }
    ell(c, W * .5, H * .46, W * .07, H * .022, '#6a3a1a');
    grime(c, 0, 0, W, H, '#0a0806', .45);
  });
  P('tank', '儲油罐', 3.9, 4.9, function (c, W, H, u, R) {
    lg(c, 0, 0, W, H, [[0, '#3e3830'], [.16, '#7a6e5c'], [.46, '#5c5346'], [.82, '#3a332b'], [1, '#241d18']], true);
    for (var i = 1; i < 7; i++) { var y = H * i / 7; line(c, 0, y, W, y, al('#000', .30), 3); line(c, 0, y + 3, W, y + 3, al('#fff', .05), 1.5); }
    for (var b = 0; b < 26; b++) K.dot3(c, W * (b + .5) / 26, H * .286, u * .02, '#6a5f4e');
    box(c, W * .74, 0, W * .035, H, al('#000', .28));
    K.pipeV(c, W * .78, H * .1, W * .04, H * .9, '#5a5248');
    for (var s = 0; s < 12; s++) box(c, W * .76, H * (.14 + s * .07), W * .08, H * .008, '#6a6258');
    K.text(c, 'Т-04', W * .34, H * .46, W * .09, al('#d8c8a8', .28));
    K.streaks(c, 0, 0, W, H, 26, '#7c2d12', R);
    speck(c, 0, H * .5, W, H * .5, 300, ['#7c2d12', '#2a2118'], R, 4);
    grime(c, 0, 0, W, H, '#0a0806', .6);
    K.grain(c, W, H, 2400, R, .07);
  });
  P('tank_small', '小型油槽', 2.7, 3.2, function (c, W, H, u, R) {
    rrect(c, W * .06, H * .04, W * .88, H * .94, W * .18);
    var g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#3a332c'); g.addColorStop(.3, '#6e6252'); g.addColorStop(.75, '#4a4238'); g.addColorStop(1, '#241d18');
    c.fillStyle = g; c.fill();
    ell(c, W * .5, H * .06, W * .44, H * .05, '#7a6e5c');
    for (var i = 1; i < 4; i++) line(c, W * .06, H * (.04 + i * .24), W * .94, H * (.04 + i * .24), al('#000', .3), 2.5);
    K.pipeV(c, W * .84, H * .2, W * .05, H * .7, '#5a5248');
    ell(c, W * .3, H * .35, W * .07, H * .05, '#2a231c');
    K.streaks(c, 0, 0, W, H, 14, '#7c2d12', R);
    grime(c, 0, 0, W, H, '#0a0806', .55);
  });
  P('sandbags', '沙包掩體', 2.0, .78, function (c, W, H, u, R) {
    for (var row = 0; row < 4; row++) {
      var n = 5 - (row % 2), y = H * (.72 - row * .21);
      for (var i = 0; i < n; i++) {
        var x = W * (.02 + (i + (row % 2) * .5) * (0.96 / n)), w = W * (0.96 / n) * .98, h = H * .22;
        rrect(c, x, y, w, h, h * .45); c.fillStyle = mix('#6a6248', R() < .5 ? '#4a4430' : '#8a8060', R() * .8); c.fill();
        line(c, x + w * .5, y + h * .1, x + w * .5, y + h * .9, al('#000', .18), 1.5);
        box(c, x + w * .1, y + h * .08, w * .5, h * .12, al('#fff', .06));
      }
    }
    ao(c, 0, 0, W, H);
  }, { contact: .97, step: true });
  P('jersey', '混凝土路障', 2.0, .85, function (c, W, H, u, R) {
    poly(c, [[W * .02, H], [W * .16, H * .34], [W * .28, 0], [W * .72, 0], [W * .84, H * .34], [W * .98, H]], '#7a746a');
    poly(c, [[W * .02, H], [W * .16, H * .34], [W * .28, 0], [W * .40, 0], [W * .30, H * .36], [W * .22, H]], al('#fff', .08));
    poly(c, [[W * .72, 0], [W * .84, H * .34], [W * .98, H], [W * .78, H], [W * .70, H * .34]], al('#000', .22));
    K.warnStripes(c, W * .30, H * .30, W * .40, H * .16, '#c2410c', '#d8d0c0', W * .07);
    speck(c, 0, 0, W, H, 160, ['#4a443c', '#9a948a'], R, 3);
    crack(c, W * .5, H * .1, H * .6, 1.6, 1.6, al('#3a352e', .7), R, 1);
    ao(c, 0, 0, W, H);
  });
  P('gate_post', '門柱', .75, 3.5, function (c, W, H, u, R) {
    metal(c, W * .18, H * .06, W * .64, H * .94, '#6a6258', R, { hbands: true, hStep: H / 12 });
    box(c, W * .06, 0, W * .88, H * .07, '#7a746a');
    box(c, W * .06, 0, W * .88, H * .015, al('#fff', .16));
    K.warnStripes(c, W * .18, H * .70, W * .64, H * .12, '#e8a33d', '#1a1610', W * .18);
    crack(c, W * .5, H * .3, H * .4, 1.5, 2, al('#2a231c', .6), R, 1);
    grime(c, 0, 0, W, H, '#0a0806', .55);
  });
  P('booth', '警衛亭', 2.2, 2.7, function (c, W, H, u, R) {
    metal(c, W * .06, H * .12, W * .88, H * .86, '#5a5a52', R, {});
    box(c, 0, H * .04, W, H * .10, '#4a4238'); box(c, 0, H * .04, W, H * .02, al('#fff', .12));
    box(c, W * .14, H * .24, W * .50, H * .30, '#0e1418');
    K.glass(c, W * .14, H * .24, W * .50, H * .30, '#3fd0e8', R, true);
    box(c, W * .14, H * .24, W * .50, H * .30, 'none');
    c.strokeStyle = '#3e382f'; c.lineWidth = u * .03; c.strokeRect(W * .14, H * .24, W * .50, H * .30);
    box(c, W * .70, H * .30, W * .22, H * .68, '#3a332c');
    ell(c, W * .74, H * .62, W * .02, H * .015, '#8a8478');
    K.text(c, 'КПП', W * .38, H * .17, W * .07, al('#e8a33d', .45));
    grime(c, 0, 0, W, H, '#0a0806', .5);
  });
  P('truck_wreck', '卡車殘骸', 5.2, 2.5, function (c, W, H, u, R) {
    box(c, W * .30, H * .30, W * .68, H * .40, '#4a4a42');
    metal(c, W * .30, H * .30, W * .68, H * .40, '#5a5a4a', R, { ribs: true, ribStep: W / 14 });
    poly(c, [[W * .04, H * .70], [W * .06, H * .34], [W * .18, H * .18], [W * .30, H * .18], [W * .30, H * .70]], '#6a5a3a');
    poly(c, [[W * .08, H * .36], [W * .17, H * .24], [W * .27, H * .24], [W * .27, H * .42], [W * .08, H * .42]], '#101418');
    K.glass(c, W * .08, H * .36, W * .19, H * .06, '#3fd0e8', R, true);
    box(c, W * .02, H * .66, W * .96, H * .10, '#2a2620');
    wheel(c, W * .16, H * .80, H * .19, R); wheel(c, W * .62, H * .80, H * .19, R); wheel(c, W * .78, H * .80, H * .19, R);
    poly(c, [[W * .40, H * .30], [W * .52, H * .12], [W * .62, H * .30]], al('#2a231c', .8));
    K.streaks(c, 0, 0, W, H, 18, '#7c2d12', R);
    speck(c, 0, H * .4, W, H * .6, 200, ['#7c2d12', '#1a1610'], R, 3);
    grime(c, 0, 0, W, H, '#0a0806', .5);
  });
  P('container', '貨櫃', 6.0, 2.6, function (c, W, H, u, R) {
    metal(c, 0, H * .06, W, H * .90, '#8a4a24', R, { ribs: true, ribStep: W / 20, streak: false });
    box(c, 0, 0, W, H * .08, '#5a2e14'); box(c, 0, H * .94, W, H * .06, '#5a2e14');
    box(c, 0, 0, W, H * .02, al('#fff', .12));
    K.text(c, 'СКС-7  ·  22G1', W * .5, H * .30, W * .045, al('#d8c8a8', .32));
    K.streaks(c, 0, 0, W, H, 20, '#6a2a10', R);
    grime(c, 0, 0, W, H, '#140a06', .5);
  });
  P('stairs', '鐵梯階', 3.0, 2.6, function (c, W, H, u, R) {
    var n = 8;
    for (var i = 0; i < n; i++) {
      var x = W * (i / n), y = H * (1 - (i + 1) / n), w = W / n + 2, h = H / n;
      box(c, x, y, w, h * .18, '#5a5248'); box(c, x, y, w, h * .05, al('#fff', .14));
      box(c, x, y + h * .18, w * .12, h * .82, '#3a332c');
    }
    line(c, 0, H, W, H * .06, '#4a4238', u * .05);
    line(c, W * .02, H * .74, W * .98, H * -.20, '#6a6258', u * .035);
    for (var k = 0; k < 5; k++) { var px = W * (.06 + k * .22), py = H * (1 - (.06 + k * .22)); line(c, px, py, px, py - H * .26, '#5a5248', u * .025); }
    grime(c, 0, 0, W, H, '#0a0806', .4);
  });
  P('ladder', '直梯', .62, 3.4, function (c, W, H, u, R) {
    box(c, W * .10, 0, W * .12, H, '#5a5248'); box(c, W * .78, 0, W * .12, H, '#5a5248');
    for (var i = 0; i < 11; i++) box(c, W * .10, H * (i + .5) / 11, W * .80, H * .018, '#6a6258');
    K.streaks(c, 0, 0, W, H, 5, '#7c2d12', R);
  });
  P('catwalk', '貓道', 3.2, .55, function (c, W, H, u, R) {
    /* 單一正交側視投影：軸向 334 px、景深 40、左上光源。
       右端只露踏板側厚度；左端不顯示反向端面。兩端柱同向，絕不鏡像成中心透視。
       重複節距 334 px，次段左端柱與前段右端柱重合，欄杆和踏板均止於端柱。 */
    var sx = W / 358, sy = H / 62;
    function P3(x, y, z) { return [(10 + x - y * .22) * sx, (53 - z - y * .18) * sy]; }
    function face(a, col) { poly(c, a.map(function (v) { return P3(v[0], v[1], v[2]); }), col); }
    function rail(y, z, col) {
      face([[0, y, z], [334, y, z], [334, y, z - 2.4], [0, y, z - 2.4]], col);
      line(c, 10 * sx, (53 - z - y * .18) * sy, 344 * sx, (53 - z - y * .18) * sy, al('#d9c8a9', .25), Math.max(.55, sx));
    }
    function post(x, y, col) {
      face([[x, y, 5], [x + 3, y, 5], [x + 3, y, 43], [x, y, 43]], col);
      face([[x + 3, y, 5], [x + 3, y + 3, 5], [x + 3, y + 3, 43], [x + 3, y, 43]], al('#171511', .58));
    }
    /* 遠側欄杆先畫，與近側共用完全相同的投影，不另造一個視角。 */
    [0, 334 / 3, 668 / 3, 334].forEach(function (x) { post(x, 40, '#3b3933'); });
    rail(40, 43, '#504c43'); rail(40, 26, '#3f3c35');

    /* 踏板頂面是真實格柵框架與空隙，不是一整塊填黑矩形。 */
    face([[0, 0, 10], [334, 0, 10], [334, 3, 10], [0, 3, 10]], '#625345');
    face([[0, 37, 10], [334, 37, 10], [334, 40, 10], [0, 40, 10]], '#443b32');
    for (var i = 0; i <= 24; i++) {
      var x = i * 334 / 24;
      face([[x, 0, 10], [x + 1.8, 0, 10], [x + 1.8, 40, 10], [x, 40, 10]], i % 3 ? '#54483b' : '#6a5745');
    }
    [12, 24].forEach(function (y) { face([[0, y, 10.1], [334, y, 10.1], [334, y + 1.3, 10.1], [0, y + 1.3, 10.1]], '#3d352d'); });

    /* 只有右端的踏板厚度可見；左側不補一個面向觀察者的端面。 */
    face([[334, 0, 5], [334, 40, 5], [334, 40, 10], [334, 0, 10]], '#362b23');
    face([[0, 0, 5], [334, 0, 5], [334, 0, 10], [0, 0, 10]], '#4e3c30');
    line(c, 10 * sx, 48 * sy, 344 * sx, 48 * sy, al('#130f0c', .65), 1.4 * sy);

    /* 近側端柱與欄杆最後畫；單件有完整收邊，接合時共享同一根端柱。 */
    [0, 334 / 3, 668 / 3, 334].forEach(function (x) {
      post(x, 0, '#5d5549');
      var p = P3(x + 1.5, 0, 8); K.dot3(c, p[0], p[1], Math.max(1, sx * 1.25), '#8d7c62');
    });
    rail(0, 43, '#655c4f'); rail(0, 26, '#50493f');
  }, { contact: .88, step: true, joinM: .214525 });
  P('chain_hook', '吊鉤鏈', .45, 2.0, function (c, W, H, u, R) {
    for (var i = 0; i < 14; i++) { var y = H * i / 14; ell(c, W * .5 + (i % 2 ? W * .04 : -W * .04), y, W * .12, H * .035, 'none', al('#6a6258', .9), u * .022); }
    c.strokeStyle = '#7a746a'; c.lineWidth = u * .05; c.beginPath();
    c.arc(W * .5, H * .90, W * .28, Math.PI * .15, Math.PI * 1.75); c.stroke();
  });
  P('tire_stack', '輪胎堆', .95, .92, function (c, W, H, u, R) {
    for (var i = 0; i < 3; i++) {
      var y = H * (.78 - i * .28), rx = W * (.46 - i * .02);
      ell(c, W * .5, y, rx, H * .14, '#1a1814'); ell(c, W * .5, y - H * .02, rx * .96, H * .12, '#2a2622');
      ell(c, W * .5, y - H * .02, rx * .45, H * .055, '#0e0c0a');
    }
    ao(c, 0, 0, W, H);
  }, { contact: .96, step: true });
  P('rubble', '瓦礫堆', 2.4, .68, function (c, W, H, u, R) {
    c.beginPath(); c.moveTo(0, H * .96);
    c.quadraticCurveTo(W * .18, H * .30, W * .42, H * .22);
    c.quadraticCurveTo(W * .62, H * .12, W * .80, H * .38);
    c.quadraticCurveTo(W * .94, H * .58, W, H * .96);
    c.quadraticCurveTo(W * .5, H * 1.14, 0, H * .96); c.closePath();
    var g = c.createLinearGradient(0, H * .1, 0, H); g.addColorStop(0, '#6a6258'); g.addColorStop(.5, '#4a4238'); g.addColorStop(1, '#241d18');
    c.fillStyle = g; c.fill(); c.save(); c.clip();
    for (var i = 0; i < 46; i++) {
      var x = W * R(), y = H * rr(R, .15, 1), w = W * rr(R, .03, .12), h = w * rr(R, .3, .8);
      poly(c, [[x, y], [x + w, y + h * .3], [x + w * .8, y + h], [x - w * .1, y + h * .6]], al(pick(R, ['#7a746a', '#3a332c', '#5a5248', '#8a4a24']), rr(R, .4, .9)));
      line(c, x, y, x + w, y + h * .3, al('#c8b48a', .18), 1);
    }
    for (var k = 0; k < 5; k++) { var rx = W * rr(R, .15, .85), ry = H * rr(R, .2, .5); line(c, rx, ry, rx + rr(R, -20, 20), ry - H * rr(R, .2, .5), '#6a4a2a', 2); }
    c.restore();
    K.grain(c, W, H, 900, R, .10);
  }, { contact: .88, step: true });
  P('rubble_small', '碎礫小堆', 1.3, .38, function (c, W, H, u, R) {
    c.beginPath(); c.moveTo(0, H * .95);
    c.quadraticCurveTo(W * .3, H * .22, W * .55, H * .30);
    c.quadraticCurveTo(W * .8, H * .38, W, H * .95);
    c.quadraticCurveTo(W * .5, H * 1.16, 0, H * .95); c.closePath();
    c.fillStyle = '#4a4238'; c.fill(); c.save(); c.clip();
    for (var i = 0; i < 26; i++) { var x = W * R(), y = H * rr(R, .2, 1), w = W * rr(R, .04, .14); poly(c, [[x, y], [x + w, y + w * .3], [x + w * .7, y + w * .7], [x - w * .2, y + w * .4]], al(pick(R, ['#6a6258', '#332c24']), rr(R, .5, .95))); }
    c.restore();
  }, { contact: .86, step: true });
  P('rebar', '鋼筋叢', 1.7, 1.35, function (c, W, H, u, R) {
    poly(c, [[W * .05, H], [W * .2, H * .72], [W * .8, H * .76], [W * .96, H]], '#5a5248');
    for (var i = 0; i < 9; i++) {
      var x = W * rr(R, .12, .88), y0 = H * rr(R, .70, .85), h = H * rr(R, .35, .78);
      c.strokeStyle = al('#8a4a24', .9); c.lineWidth = u * .022; c.beginPath(); c.moveTo(x, y0);
      c.quadraticCurveTo(x + rr(R, -14, 14), y0 - h * .6, x + rr(R, -26, 26), y0 - h); c.stroke();
    }
    speck(c, 0, H * .6, W, H * .4, 90, ['#3a332c', '#7a746a'], R, 3);
    ao(c, 0, 0, W, H);
  });
  P('pillar', 'H 型鋼柱', .68, 4.4, function (c, W, H, u, R) {
    lg(c, 0, 0, W, H, [[0, '#3a332c'], [.2, '#6a6258'], [.5, '#4a4238'], [.8, '#5a5248'], [1, '#241d18']], true);
    box(c, W * .30, 0, W * .40, H, al('#000', .25));
    for (var i = 0; i < 14; i++) { var y = H * (i + .5) / 14; K.dot3(c, W * .16, y, u * .018, '#6a6258'); K.dot3(c, W * .84, y, u * .018, '#6a6258'); }
    K.warnStripes(c, 0, H * .82, W, H * .08, '#e8a33d', '#1a1610', W * .22);
    K.streaks(c, 0, 0, W, H, 6, '#7c2d12', R);
    grime(c, 0, 0, W, H, '#0a0806', .5);
  });
  P('wall_stub', '斷牆殘段', 1.9, 2.3, function (c, W, H, u, R) {
    c.beginPath(); c.moveTo(0, H); c.lineTo(0, H * .18);
    c.lineTo(W * .18, H * .10); c.lineTo(W * .34, H * .26); c.lineTo(W * .52, H * .14);
    c.lineTo(W * .68, H * .34); c.lineTo(W * .84, H * .28); c.lineTo(W, H * .52); c.lineTo(W, H); c.closePath();
    var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#7a746a'); g.addColorStop(.6, '#5a5248'); g.addColorStop(1, '#2e2820');
    c.fillStyle = g; c.fill(); c.save(); c.clip();
    for (var i = 1; i < 6; i++) line(c, 0, H * i / 6, W, H * i / 6, al('#000', .22), 2);
    for (var k = 0; k < 6; k++) crack(c, W * R(), H * R(), H * .3, rr(R, 0, 6), 1.6, al('#241d16', .6), R, 1);
    speck(c, 0, 0, W, H, 200, ['#3a332c', '#8a8478'], R, 3);
    grime(c, 0, 0, W, H, '#0a0806', .5);
    c.restore();
    for (var r2 = 0; r2 < 5; r2++) { var x = W * (.1 + r2 * .19), y = H * (.12 + r2 * .07); line(c, x, y, x + rr(R, -8, 8), y - H * rr(R, .08, .2), '#8a4a24', 2.4); }
  });
  P('sign_warn', '警告牌', .78, 1.0, function (c, W, H, u, R) {
    box(c, W * .44, H * .40, W * .10, H * .60, '#4a4238');
    poly(c, [[W * .5, H * .02], [W * .96, H * .46], [W * .04, H * .46]], '#e8a33d');
    poly(c, [[W * .5, H * .10], [W * .86, H * .41], [W * .14, H * .41]], '#1a1610');
    K.text(c, '!', W * .5, H * .30, W * .26, '#e8a33d');
    K.streaks(c, 0, 0, W, H * .5, 4, '#7c2d12', R);
    grime(c, 0, 0, W, H, '#0a0806', .4);
  });
  P('floodlight', '探照燈桿', .55, 4.2, function (c, W, H, u, R) {
    K.pipeV(c, W * .38, H * .12, W * .24, H * .88, '#4a4238');
    box(c, W * .10, H * .04, W * .80, H * .09, '#3a332c');
    poly(c, [[W * .12, H * .05], [W * .88, H * .05], [W * .74, H * .12], [W * .26, H * .12]], '#ffe0a8');
    glow(c, W * .5, H * .10, W * 1.6, '#ffd08a', .30);
    grime(c, 0, 0, W, H, '#0a0806', .4);
  });
  P('vent_fan', '排風扇', 1.25, 1.25, function (c, W, H, u, R) {
    metal(c, 0, 0, W, H, '#4a4238', R, {});
    ell(c, W * .5, H * .5, W * .42, H * .42, '#141210');
    for (var i = 0; i < 5; i++) {
      var a = i * 1.2566; c.save(); c.translate(W * .5, H * .5); c.rotate(a);
      poly(c, [[0, 0], [W * .36, -H * .10], [W * .34, H * .12]], '#3e382f'); c.restore();
    }
    ell(c, W * .5, H * .5, W * .08, H * .08, '#6a6258');
    for (var k = 0; k < 6; k++) line(c, W * .06, H * (.1 + k * .16), W * .94, H * (.1 + k * .16), al('#2a2620', .5), 2);
  });
  P('pipe_run', '橫向管排', 3.2, .9, function (c, W, H, u, R) {
    /* 與寫實外掛圖同構：五根平行管、兩道固定鞍架及落地底座。
       管件只露自然側緣，不套用前景管的法蘭孔洞模板。 */
    var e = W * .028, ww = W - e * 2;
    box(c, W * .12, H * .89, W * .76, H * .07, '#302b25');
    box(c, W * .18, H * .84, W * .055, H * .14, '#39332b');
    box(c, W * .765, H * .84, W * .055, H * .14, '#39332b');
    [[.16, .052, '#696355'], [.29, .052, '#625f54'], [.42, .052, '#6b6252'],
      [.58, .055, '#5b5b52'], [.75, .057, '#655c4e']].forEach(function (q) {
      K.pipeH(c, e, H * q[0], ww, H * q[1], q[2]);
      ell(c, e, H * q[0], W * .009, H * q[1], K.sh(q[2], -.04));
      ell(c, W - e, H * q[0], W * .009, H * q[1], K.sh(q[2], -.20));
    });
    [.17, .83].forEach(function (f) {
      var x = W * f;
      box(c, x - W * .012, H * .07, W * .024, H * .84, '#39332c');
      box(c, x - W * .021, H * .07, W * .042, H * .055, '#4b4236');
      box(c, x - W * .021, H * .86, W * .042, H * .055, '#2d2923');
      K.dot3(c, x, H * .095, Math.max(1, W * .004), '#81725c');
    });
    K.streaks(c, e, 0, ww, H, 8, '#69503a', R);
  }, { contact: .96, step: true, joinM: .18 });
  P('scrap_metal', '鈑金殘片', 1.5, .85, function (c, W, H, u, R) {
    c.save(); c.translate(W * .5, H * .6); c.rotate(-.22);
    poly(c, [[-W * .42, H * .3], [-W * .3, -H * .5], [W * .34, -H * .42], [W * .44, H * .3]], '#6a5a48');
    for (var i = 0; i < 6; i++) line(c, -W * .4 + i * W * .14, -H * .45, -W * .4 + i * W * .14, H * .3, al('#000', .22), 2);
    K.streaks(c, -W * .42, -H * .5, W * .88, H * .8, 6, '#7c2d12', R);
    c.restore(); ao(c, 0, 0, W, H);
  }, { contact: .96, step: true });

  /* ══════════ 實驗室 ══════════ */
  P('lab_bench', '實驗台', 1.5, 1.4, function (c, W, H, u, R) {
    box(c, 0, H * .16, W, H * .12, '#9aa8a4'); box(c, 0, H * .16, W, H * .03, al('#fff', .25));
    metal(c, W * .04, H * .28, W * .92, H * .70, '#5d6b70', R, {});
    for (var i = 0; i < 3; i++) box(c, W * (.08 + i * .30), H * .36, W * .26, H * .24, al('#000', .25));
    ell(c, W * .22, H * .10, W * .05, H * .06, al('#b6f24a', .5));
    box(c, W * .60, H * .02, W * .16, H * .15, '#2a3436');
    box(c, W * .62, H * .05, W * .12, H * .08, al('#7fe3d4', .45));
    grime(c, 0, 0, W, H, '#0b1416', .5);
  });
  P('culture_tank', '培養槽', 1.45, 2.7, function (c, W, H, u, R) {
    metal(c, W * .10, H * .88, W * .80, H * .12, '#4a5458', R, {});
    metal(c, W * .10, 0, W * .80, H * .10, '#4a5458', R, {});
    box(c, W * .16, H * .10, W * .68, H * .78, al('#0e2a24', .55));
    lg(c, W * .16, H * .10, W * .68, H * .78, [[0, al('#b6f24a', .28)], [.6, al('#3fd0e8', .16)], [1, al('#0e2a24', .5)]]);
    for (var i = 0; i < 7; i++) ell(c, W * rr(R, .25, .75), H * rr(R, .2, .8), W * rr(R, .03, .09), H * rr(R, .02, .05), al('#d6ff6b', rr(R, .1, .3)));
    glow(c, W * .5, H * .55, W * .7, '#b6f24a', .16);
    crack(c, W * .62, H * .30, H * .4, 1.4, 1.6, al('#dff6ff', .45), R, 1);
    box(c, W * .16, H * .10, W * .06, H * .78, al('#fff', .10));
    K.pipeV(c, W * .84, H * .1, W * .06, H * .8, '#5a6468');
    grime(c, 0, 0, W, H, '#0b1416', .45);
  });
  P('cryo_pod', '冷凍艙', 1.25, 2.3, function (c, W, H, u, R) {
    rrect(c, W * .08, H * .02, W * .84, H * .96, W * .22);
    var g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#3e4a50'); g.addColorStop(.35, '#7a8a90'); g.addColorStop(1, '#2a3438');
    c.fillStyle = g; c.fill();
    rrect(c, W * .22, H * .12, W * .56, H * .52, W * .16); c.fillStyle = al('#0e1a20', .8); c.fill();
    K.glass(c, W * .22, H * .12, W * .56, H * .52, '#7fe3d4', R, false);
    glow(c, W * .5, H * .38, W * .5, '#7fe3d4', .18);
    box(c, W * .24, H * .70, W * .52, H * .08, '#1a2226');
    for (var i = 0; i < 4; i++) box(c, W * (.28 + i * .12), H * .72, W * .06, H * .04, al(i < 2 ? '#b6f24a' : '#ff4d9d', .6));
    speck(c, W * .1, H * .1, W * .8, H * .8, 120, ['#dff6ff', '#9ab0b4'], R, 2);
    grime(c, 0, 0, W, H, '#0b1416', .45);
  });
  P('server_rack', '機櫃', .95, 2.05, function (c, W, H, u, R) {
    metal(c, 0, 0, W, H, '#3a4448', R, {});
    for (var i = 0; i < 12; i++) {
      var y = H * (.04 + i * .078);
      box(c, W * .08, y, W * .84, H * .06, '#1a2226');
      for (var k = 0; k < 5; k++) box(c, W * (.14 + k * .14), y + H * .02, W * .05, H * .018, al(R() < .4 ? '#b6f24a' : (R() < .5 ? '#7fe3d4' : '#2a3436'), rr(R, .3, .9)));
    }
    box(c, W * .08, H * .95, W * .84, H * .03, al('#000', .5));
    grime(c, 0, 0, W, H, '#0b1416', .4);
  });
  P('monitor_bank', '螢幕牆', 1.7, 1.25, function (c, W, H, u, R) {
    metal(c, 0, 0, W, H, '#3a4448', R, {});
    for (var r2 = 0; r2 < 2; r2++) for (var q = 0; q < 3; q++) {
      var x = W * (.05 + q * .31), y = H * (.07 + r2 * .46), w = W * .27, h = H * .38;
      box(c, x, y, w, h, '#0a1014');
      if (R() < .6) { lg(c, x, y, w, h, [[0, al('#7fe3d4', .3)], [1, al('#0a1014', .1)]]); for (var i = 0; i < 5; i++) box(c, x + w * .1, y + h * (.15 + i * .16), w * rr(R, .2, .7), h * .05, al('#b6f24a', .35)); }
      else crack(c, x + w * .5, y + h * .5, w * .8, rr(R, 0, 6), 1.2, al('#dff6ff', .3), R, 1);
      c.strokeStyle = '#2a3436'; c.lineWidth = 2; c.strokeRect(x, y, w, h);
    }
    grime(c, 0, 0, W, H, '#0b1416', .4);
  });
  P('gurney', '推床', 1.95, .88, function (c, W, H, u, R) {
    box(c, W * .04, H * .22, W * .92, H * .14, '#8a9a98');
    box(c, W * .04, H * .22, W * .92, H * .04, al('#fff', .18));
    tarps(c, W * .10, H * .04, W * .62, H * .20, al('#c8d0cc', .55), R);
    legs(c, W * .10, H * .36, W * .80, H * .48, '#5d6b70');
    wheel(c, W * .16, H * .90, H * .09, R); wheel(c, W * .84, H * .90, H * .09, R);
    box(c, W * .10, H * .60, W * .80, H * .04, '#4a5458');
    ell(c, W * .40, H * .28, W * .10, H * .03, al('#7a1f1a', .5));
    grime(c, 0, 0, W, H, '#0b1416', .4);
  });
  P('sample_shelf', '樣本架', 1.65, 2.05, function (c, W, H, u, R) {
    metal(c, 0, 0, W, H, '#4a5458', R, {});
    for (var i = 0; i < 4; i++) {
      var y = H * (.14 + i * .22);
      box(c, W * .04, y, W * .92, H * .025, '#6a7478');
      for (var k = 0; k < 7; k++) {
        var x = W * (.08 + k * .125), h = H * .13;
        box(c, x, y - h, W * .085, h, al('#9ab0b4', .35));
        box(c, x, y - h * .6, W * .085, h * .6, al(pick(R, ['#b6f24a', '#7fe3d4', '#ff4d9d', '#e8a33d']), .35));
        box(c, x, y - h, W * .085, H * .012, '#6a7478');
      }
    }
    grime(c, 0, 0, W, H, '#0b1416', .45);
  });
  P('cage_rack', '動物籠架', 1.85, 1.9, function (c, W, H, u, R) {
    metal(c, 0, 0, W, H, '#4a5458', R, {});
    for (var r2 = 0; r2 < 3; r2++) for (var q = 0; q < 3; q++) {
      var x = W * (.04 + q * .32), y = H * (.05 + r2 * .32), w = W * .28, h = H * .27;
      box(c, x, y, w, h, '#141c1e');
      for (var b = 0; b < 5; b++) line(c, x + w * (b + .5) / 5, y, x + w * (b + .5) / 5, y + h, al('#8a9a98', .6), 1.6);
      box(c, x, y + h * .82, w, h * .18, al('#3a3226', .8));
      if (R() < .35) ell(c, x + w * .5, y + h * .72, w * .18, h * .16, al('#2a2620', .9));
    }
    grime(c, 0, 0, W, H, '#0b1416', .5);
  });
  P('decon_arch', '消毒拱門', 2.4, 2.9, function (c, W, H, u, R) {
    metal(c, 0, H * .04, W * .16, H * .96, '#6a7478', R, {});
    metal(c, W * .84, H * .04, W * .16, H * .96, '#6a7478', R, {});
    metal(c, 0, 0, W, H * .12, '#7a8488', R, {});
    for (var i = 0; i < 5; i++) { var x = W * (.22 + i * .14); ell(c, x, H * .12, W * .022, H * .012, '#9ab0b4'); glow(c, x, H * .18, W * .07, '#7fe3d4', .12); }
    box(c, W * .16, H * .12, W * .68, H * .76, al('#7fe3d4', .05));
    K.warnStripes(c, 0, H * .88, W * .16, H * .10, '#e8a33d', '#1a1610', W * .05);
    K.warnStripes(c, W * .84, H * .88, W * .16, H * .10, '#e8a33d', '#1a1610', W * .05);
    grime(c, 0, 0, W, H, '#0b1416', .4);
  });
  P('lab_cart', '實驗推車', 1.05, .92, function (c, W, H, u, R) {
    box(c, W * .06, H * .18, W * .88, H * .08, '#8a9a98');
    box(c, W * .06, H * .58, W * .88, H * .07, '#7a8488');
    legs(c, W * .10, H * .26, W * .80, H * .58, '#5d6b70');
    wheel(c, W * .16, H * .90, H * .08, R); wheel(c, W * .84, H * .90, H * .08, R);
    ell(c, W * .30, H * .12, W * .07, H * .06, al('#b6f24a', .4));
    box(c, W * .55, H * .04, W * .18, H * .14, al('#9ab0b4', .5));
    grime(c, 0, 0, W, H, '#0b1416', .4);
  });
  P('specimen', '標本罐組', .85, .55, function (c, W, H, u, R) {
    for (var i = 0; i < 3; i++) {
      var x = W * (.06 + i * .32), w = W * .26, h = H * rr(R, .6, .95);
      box(c, x, H - h, w, h, al('#9ab0b4', .28));
      box(c, x, H - h * .72, w, h * .72, al('#b6f24a', .28));
      ell(c, x + w * .5, H - h * .45, w * .26, h * .2, al('#3a4a2a', .7));
      box(c, x, H - h, w, H * .05, '#6a7478');
      box(c, x + w * .1, H - h * .9, w * .16, h * .8, al('#fff', .10));
    }
    ao(c, 0, 0, W, H);
  });
  P('biohazard', '生物危害牌', .72, .72, function (c, W, H, u, R) {
    box(c, W * .02, H * .02, W * .96, H * .96, '#e8dcc0');
    box(c, W * .02, H * .02, W * .96, H * .96, al('#ff4d9d', .18));
    c.strokeStyle = '#1a1610'; c.lineWidth = u * .02; c.strokeRect(W * .02, H * .02, W * .96, H * .96);
    for (var i = 0; i < 3; i++) {
      var a = i * 2.094 - 1.5708;
      ell(c, W * .5 + Math.cos(a) * W * .19, H * .5 + Math.sin(a) * H * .19, W * .15, H * .15, 'none', '#1a1610', u * .045);
    }
    ell(c, W * .5, H * .5, W * .09, H * .09, '#1a1610');
    K.streaks(c, 0, 0, W, H, 5, '#7a6a3a', R);
  });
  P('ceiling_lamp', '吊頂燈具', 1.5, .3, function (c, W, H, u, R) {
    box(c, W * .04, 0, W * .92, H * .42, '#5d6b70');
    box(c, W * .08, H * .42, W * .84, H * .30, al('#dff6ff', .55));
    glow(c, W * .5, H * .6, W * .55, '#bff2ea', .35);
    box(c, W * .2, 0, W * .04, H * .1, '#3a4448'); box(c, W * .76, 0, W * .04, H * .1, '#3a4448');
  });
  P('duct', '風管段', 2.2, .62, function (c, W, H, u, R) {
    var e = W * .016, ww = W - e * 2;
    metal(c, e, H * .1, ww, H * .7, '#6a7478', R, { streak: false });
    for (var i = 0; i < 4; i++) {
      var fx = e + (ww - W * .03) * (i / 3);
      lg(c, fx, H * .06, W * .03, H * .78, [[0, '#777a73'], [.28, '#51554f'], [1, '#292c29']], true);
      line(c, fx, H * .06, fx, H * .84, al('#d4ccb8', .24), 1);
    }
    box(c, e, H * .1, ww, H * .08, al('#fff', .12));
    box(c, e, H * .76, ww, H * .04, al('#171713', .38));
    K.streaks(c, e, H * .3, ww, H * .5, 12, '#69503a', R);
    for (var b = 0; b < 4; b++) { var bx = e + (ww - W * .03) * (b / 3) + W * .015; K.dot3(c, bx, H * .13, Math.max(1, W * .005), '#9a9688'); K.dot3(c, bx, H * .73, Math.max(1, W * .005), '#716b60'); }
    /* 獨立風管段也有可辨識的檢修把手與底座，不再只是三塊灰色面板。 */
    box(c, W * .19, H * .47, W * .045, H * .16, '#34342e');
    box(c, W * .31, H * .47, W * .045, H * .16, '#34342e');
    K.pipeH(c, W * .205, H * .50, W * .135, H * .025, '#77756a');
    line(c, W * .215, H * .61, W * .34, H * .61, al('#151411', .65), 2);
    /* 受壓蒙皮的折面共用面板平面；不是另貼一塊不同視角的補丁。 */
    poly(c, [[W*.53,H*.23],[W*.68,H*.18],[W*.61,H*.42],[W*.49,H*.51]], al('#d4d5ca', .16));
    poly(c, [[W*.68,H*.18],[W*.82,H*.27],[W*.70,H*.44],[W*.61,H*.42]], al('#202622', .22));
    poly(c, [[W*.49,H*.51],[W*.61,H*.42],[W*.70,H*.44],[W*.58,H*.66]], al('#e0ded0', .13));
    poly(c, [[W*.70,H*.44],[W*.82,H*.27],[W*.79,H*.61],[W*.58,H*.66]], al('#252a26', .17));
    line(c, W*.53, H*.23, W*.61, H*.42, al('#e3e0d2', .24), .8);
    line(c, W*.61, H*.42, W*.58, H*.66, al('#1e231f', .28), 1);
    K.crack(c, W * .62, H * .24, W * .20, .28, 1.1, al('#d4d8d0', .25), R, 1);
    for (var s = 0; s < 38; s++) {
      var sx = rr(R, e, W - e), sy = rr(R, H * .18, H * .70);
      line(c, sx, sy, Math.min(W - e, sx + rr(R, 2, 13)), sy + rr(R, -.4, .4), al(R() < .5 ? '#d7d4c7' : '#343834', .13), .6);
    }
  }, { contact: .96, step: true, joinM: .04 });

  /* ══════════ 公路 ══════════ */
  P('car_wreck', '轎車殘骸', 4.0, 1.45, function (c, W, H, u, R) {
    poly(c, [[W * .02, H * .82], [W * .06, H * .52], [W * .26, H * .46], [W * .36, H * .16], [W * .66, H * .14], [W * .78, H * .46], [W * .96, H * .54], [W * .98, H * .82]], '#6a5a4a');
    poly(c, [[W * .30, H * .44], [W * .39, H * .20], [W * .52, H * .19], [W * .52, H * .44]], '#0e1418');
    poly(c, [[W * .56, H * .19], [W * .64, H * .20], [W * .72, H * .44], [W * .56, H * .44]], '#0e1418');
    K.glass(c, W * .30, H * .20, W * .22, H * .24, '#4f9fd0', R, true);
    box(c, W * .02, H * .70, W * .96, H * .10, al('#000', .35));
    wheel(c, W * .22, H * .84, H * .17, R); wheel(c, W * .78, H * .84, H * .17, R);
    line(c, W * .52, H * .46, W * .52, H * .78, al('#000', .35), 2);
    K.streaks(c, 0, H * .3, W, H * .7, 16, '#b4441f', R);
    speck(c, 0, H * .5, W, H * .5, 160, ['#b4441f', '#1a1610'], R, 3);
    grime(c, 0, 0, W, H, '#141210', .5);
  });
  P('car_flipped', '翻覆轎車', 3.8, 1.35, function (c, W, H, u, R) {
    c.save(); c.translate(W * .5, H * .55); c.rotate(Math.PI * .97); c.translate(-W * .5, -H * .5);
    poly(c, [[W * .02, H * .82], [W * .06, H * .52], [W * .26, H * .46], [W * .36, H * .16], [W * .66, H * .14], [W * .78, H * .46], [W * .96, H * .54], [W * .98, H * .82]], '#5a5a52');
    poly(c, [[W * .30, H * .44], [W * .39, H * .20], [W * .52, H * .19], [W * .52, H * .44]], '#0e1418');
    wheel(c, W * .22, H * .84, H * .17, R); wheel(c, W * .78, H * .84, H * .17, R);
    K.streaks(c, 0, H * .3, W, H * .7, 14, '#b4441f', R);
    c.restore();
    ell(c, W * .5, H * .92, W * .42, H * .08, al('#0a0806', .6));
    grime(c, 0, 0, W, H, '#141210', .4);
  }, { contact: .96 });
  P('bus_wreck', '公車殘骸', 7.0, 2.7, function (c, W, H, u, R) {
    rrect(c, W * .02, H * .10, W * .96, H * .70, W * .02);
    var g = c.createLinearGradient(0, H * .1, 0, H * .8); g.addColorStop(0, '#8a7a3a'); g.addColorStop(.5, '#6a5c2c'); g.addColorStop(1, '#3a3220');
    c.fillStyle = g; c.fill();
    for (var i = 0; i < 8; i++) {
      var x = W * (.06 + i * .115), y = H * .20, w = W * .09, h = H * .24;
      box(c, x, y, w, h, '#0e1418'); K.glass(c, x, y, w, h, '#4f9fd0', R, R() < .6);
      c.strokeStyle = '#2a2620'; c.lineWidth = 2; c.strokeRect(x, y, w, h);
    }
    box(c, W * .02, H * .52, W * .96, H * .05, al('#b4441f', .5));
    box(c, W * .02, H * .74, W * .96, H * .08, '#2a2620');
    wheel(c, W * .18, H * .84, H * .16, R); wheel(c, W * .80, H * .84, H * .16, R);
    K.streaks(c, 0, 0, W, H, 22, '#b4441f', R);
    K.text(c, 'Маршрут 12', W * .5, H * .64, W * .028, al('#d8c8a8', .25));
    grime(c, 0, 0, W, H, '#141210', .5);
  });
  P('guardrail', '護欄', 3.2, .82, function (c, W, H, u, R) {
    for (var i = 0; i < 3; i++) box(c, W * (.10 + i * .38), H * .34, W * .045, H * .66, '#4a4a44');
    lg(c, 0, H * .22, W, H * .26, [[0, '#8a8478'], [.35, '#6a645a'], [.5, '#4a443c'], [.65, '#6a645a'], [1, '#3a352e']]);
    line(c, 0, H * .35, W, H * .35, al('#000', .3), 2);
    K.streaks(c, 0, H * .2, W, H * .4, 10, '#b4441f', R);
    grime(c, 0, 0, W, H, '#141210', .4);
  });
  P('road_sign', '路牌', 1.5, 2.7, function (c, W, H, u, R) {
    box(c, W * .44, H * .34, W * .06, H * .66, '#4a4a44');
    box(c, W * .52, H * .34, W * .06, H * .66, '#3a3a34');
    rrect(c, W * .04, H * .04, W * .92, H * .30, W * .03); c.fillStyle = '#2f6f4e'; c.fill();
    c.strokeStyle = '#d8d0c0'; c.lineWidth = u * .015; c.stroke();
    K.text(c, 'КИЕВ  47', W * .5, H * .14, W * .10, '#e8e4d8');
    K.text(c, '→', W * .82, H * .25, W * .12, al('#e8e4d8', .8));
    for (var i = 0; i < 4; i++) ell(c, W * rr(R, .1, .9), H * rr(R, .06, .32), u * .012, u * .012, al('#0a0806', .8));
    K.streaks(c, 0, 0, W, H * .4, 6, '#b4441f', R);
    grime(c, 0, 0, W, H, '#141210', .4);
  });
  P('gas_pump', '加油機', .78, 1.75, function (c, W, H, u, R) {
    metal(c, W * .10, H * .06, W * .80, H * .92, '#b4441f', R, {});
    box(c, W * .20, H * .14, W * .60, H * .22, '#141a1c');
    box(c, W * .24, H * .18, W * .52, H * .10, al('#b6f24a', .25));
    box(c, W * .20, H * .42, W * .60, H * .16, al('#000', .3));
    c.strokeStyle = '#2a2620'; c.lineWidth = u * .03; c.beginPath();
    c.moveTo(W * .82, H * .40); c.quadraticCurveTo(W * 1.02, H * .62, W * .74, H * .74); c.stroke();
    box(c, W * .06, 0, W * .88, H * .07, '#8a3a16');
    grime(c, 0, 0, W, H, '#141210', .5);
  });
  P('canopy_col', '加油站立柱', .55, 3.8, function (c, W, H, u, R) {
    metal(c, W * .22, 0, W * .56, H, '#8a8478', R, {});
    box(c, W * .10, H * .94, W * .80, H * .06, '#5a5a52');
    K.warnStripes(c, W * .22, H * .74, W * .56, H * .10, '#e8a33d', '#1a1610', W * .2);
    grime(c, 0, 0, W, H, '#141210', .5);
  });
  P('toll_booth', '收費亭', 2.1, 2.7, function (c, W, H, u, R) {
    metal(c, W * .08, H * .14, W * .84, H * .84, '#6a6a5e', R, {});
    box(c, 0, H * .04, W, H * .12, '#4a4a44'); box(c, 0, H * .04, W, H * .025, al('#fff', .14));
    box(c, W * .16, H * .26, W * .68, H * .28, '#0e1418');
    K.glass(c, W * .16, H * .26, W * .68, H * .28, '#4f9fd0', R, true);
    c.strokeStyle = '#3a3a34'; c.lineWidth = u * .03; c.strokeRect(W * .16, H * .26, W * .68, H * .28);
    box(c, W * .16, H * .58, W * .68, H * .06, '#3a3a34');
    K.text(c, 'PLATA', W * .5, H * .10, W * .08, al('#e8a33d', .5));
    grime(c, 0, 0, W, H, '#141210', .5);
  });
  P('traffic_light', '號誌桿', .48, 3.3, function (c, W, H, u, R) {
    K.pipeV(c, W * .38, H * .2, W * .24, H * .8, '#4a4a44');
    rrect(c, W * .16, H * .02, W * .68, H * .22, W * .1); c.fillStyle = '#2a2e28'; c.fill();
    ell(c, W * .5, H * .07, W * .16, H * .035, al('#e0446a', .55));
    ell(c, W * .5, H * .13, W * .16, H * .035, '#3a3226');
    ell(c, W * .5, H * .19, W * .16, H * .035, '#2a3226');
    grime(c, 0, 0, W, H, '#141210', .4);
  });
  P('culvert', '涵洞管節', 3.0, 2.3, function (c, W, H, u, R) {
    poly(c, [[0, H], [0, H * .34], [W * .12, H * .10], [W * .88, H * .10], [W, H * .34], [W, H]], '#6a645a');
    ell(c, W * .5, H * .58, W * .34, H * .40, '#0a0c0a');
    ell(c, W * .5, H * .58, W * .34, H * .40, 'none', '#4a443c', u * .06);
    lg(c, W * .16, H * .3, W * .68, H * .6, [[0, al('#1a2418', .2)], [1, al('#000', .8)]]);
    for (var i = 0; i < 4; i++) line(c, 0, H * (.2 + i * .2), W, H * (.2 + i * .2), al('#000', .18), 2);
    speck(c, 0, 0, W, H, 200, ['#3a352e', '#8a8478'], R, 3);
    for (var m = 0; m < 30; m++) ell(c, W * rr(R, .02, .98), H * rr(R, .1, .5), u * rr(R, .02, .06), u * rr(R, .01, .04), al('#4a6a2a', rr(R, .1, .3)));
    grime(c, 0, 0, W, H, '#0a0c08', .55);
  });
  P('tunnel_portal', '隧道洞口', 6.0, 4.4, function (c, W, H, u, R) {
    poly(c, [[0, H], [0, H * .22], [W * .1, H * .06], [W * .9, H * .06], [W, H * .22], [W, H]], '#5a544a');
    c.save(); c.beginPath(); c.moveTo(W * .16, H); c.lineTo(W * .16, H * .40);
    c.quadraticCurveTo(W * .5, H * .10, W * .84, H * .40); c.lineTo(W * .84, H); c.closePath();
    c.fillStyle = '#070808'; c.fill(); c.clip();
    lg(c, 0, H * .3, W, H * .7, [[0, al('#1a1a18', .6)], [1, al('#000', .95)]]);
    glow(c, W * .5, H * .95, W * .3, '#e8a33d', .06);
    c.restore();
    c.strokeStyle = '#7a746a'; c.lineWidth = u * .08; c.beginPath();
    c.moveTo(W * .16, H); c.lineTo(W * .16, H * .40); c.quadraticCurveTo(W * .5, H * .10, W * .84, H * .40); c.lineTo(W * .84, H); c.stroke();
    for (var i = 0; i < 8; i++) { var a = Math.PI * (1 + i / 7); ell(c, W * .5 + Math.cos(a) * W * .34, H * .40 + Math.sin(a) * H * .30, u * .03, u * .03, al('#3a352e', .8)); }
    K.text(c, 'ТУНнель  1968', W * .5, H * .16, W * .028, al('#d8c8a8', .22));
    K.streaks(c, 0, 0, W, H, 20, '#3a3226', R);
    grime(c, 0, 0, W, H, '#0a0806', .55);
  });
  P('rail_signal', '鐵路信號', .55, 3.1, function (c, W, H, u, R) {
    K.pipeV(c, W * .40, H * .18, W * .20, H * .82, '#4a4a44');
    box(c, W * .12, H * .02, W * .76, H * .18, '#2a2e28');
    ell(c, W * .34, H * .08, W * .16, H * .045, al('#8fd14f', .5));
    ell(c, W * .66, H * .08, W * .16, H * .045, '#3a2626');
    box(c, W * .2, H * .24, W * .6, H * .06, '#e8dcc0');
    for (var i = 0; i < 6; i++) box(c, W * .3, H * (.34 + i * .09), W * .4, H * .02, al('#6a645a', .6));
    grime(c, 0, 0, W, H, '#141210', .45);
  });
  P('freight_car', '貨運車廂', 8.0, 3.3, function (c, W, H, u, R) {
    metal(c, W * .02, H * .08, W * .96, H * .66, '#5a4a3a', R, { ribs: true, ribStep: W / 24, streak: false });
    box(c, W * .02, H * .08, W * .96, H * .04, al('#fff', .10));
    box(c, W * .30, H * .20, W * .22, H * .44, '#3a2e24');
    box(c, W * .30, H * .20, W * .22, H * .03, al('#fff', .08));
    K.text(c, 'СССР  2741', W * .70, H * .30, W * .032, al('#d8c8a8', .28));
    box(c, W * .02, H * .74, W * .96, H * .10, '#2a2620');
    for (var i = 0; i < 4; i++) wheel(c, W * (.14 + i * .24), H * .88, H * .10, R);
    K.streaks(c, 0, 0, W, H, 24, '#b4441f', R);
    grime(c, 0, 0, W, H, '#141210', .5);
  });
  P('telegraph', '電線桿', .55, 4.4, function (c, W, H, u, R) {
    lg(c, W * .38, 0, W * .24, H, [[0, '#6a5238'], [.5, '#4a3826'], [1, '#2a2018']], true);
    box(c, W * .06, H * .10, W * .88, H * .022, '#5a4630');
    box(c, W * .14, H * .18, W * .72, H * .020, '#5a4630');
    for (var i = 0; i < 4; i++) ell(c, W * (.12 + i * .25), H * .095, W * .04, H * .012, '#8a9a98');
    grime(c, 0, 0, W, H, '#141210', .45);
  });
  P('crossing_gate', '平交道柵', 3.2, 1.25, function (c, W, H, u, R) {
    box(c, W * .02, H * .30, W * .10, H * .70, '#4a4a44');
    c.save(); c.translate(W * .07, H * .34); c.rotate(-.12);
    K.warnStripes(c, 0, -H * .05, W * .92, H * .10, '#e0446a', '#e8dcc0', W * .07);
    c.restore();
    ell(c, W * .07, H * .34, W * .05, H * .10, '#3a3a34');
    grime(c, 0, 0, W, H, '#141210', .4);
  });
  P('rails', '鐵軌段', 4.0, .22, function (c, W, H, u, R) {
    /* 單獨也是一段完整軌道：道床在兩端作幾何收束，六根枕木完整，
       兩根鋼軌两端均有接合板；不是把無限長條在畫布邊界直接裁斷。 */
    var e = W * .013, ww = W - e * 2;
    poly(c, [[0, H], [0, H * .78], [W * .025, H * .42], [W * .06, H * .34],
      [W * .94, H * .34], [W * .975, H * .42], [W, H * .78], [W, H]], '#38362f');
    speck(c, 0, H * .34, W, H * .66, 260, ['#5b584e', '#272722', '#777064'], R, 2);
    for (var i = 0; i < 6; i++) {
      var x = e + ww * (i / 6) + 2, sw = ww / 6 - 6;
      poly(c, [[x, H * .32], [x + sw, H * .32], [x + sw - W * .008, H * .88], [x - W * .008, H * .88]], '#242521');
      line(c, x, H * .34, x + sw, H * .34, al('#aaa496', .34), 1);
      line(c, x - W * .006, H * .86, x + sw - W * .008, H * .86, al('#11120f', .55), 1);
    }
    lg(c, e, H * .18, ww, H * .16, [[0, '#a39b89'], [.35, '#766e60'], [1, '#413b33']]);
    lg(c, e, H * .70, ww, H * .16, [[0, '#7d766a'], [.45, '#5b554b'], [1, '#302c27']]);
    /* 左右兩端、上下兩軌都有独立接合板與小型螺栓。 */
    [e + W * .006, W - e - W * .048].forEach(function (x) {
      [H * .16, H * .68].forEach(function (y) {
        box(c, x, y, W * .042, H * .22, '#403a32');
        line(c, x, y, x + W * .042, y, al('#b8aa90', .34), 1);
        K.dot3(c, x + W * .011, y + H * .11, Math.max(1, W * .0025), '#8d785d');
        K.dot3(c, x + W * .031, y + H * .11, Math.max(1, W * .0025), '#8d785d');
      });
    });
    K.streaks(c, e, 0, ww, H, 8, '#75452e', R);
  }, { contact: .9, step: true, joinM: .10 });
  P('windmill', '風車塔', 2.4, 4.4, function (c, W, H, u, R) {
    poly(c, [[W * .30, H], [W * .42, H * .18], [W * .58, H * .18], [W * .70, H]], '#5a544a');
    for (var i = 1; i < 6; i++) line(c, W * (.30 + i * .02), H * (1 - i * .14), W * (.70 - i * .02), H * (1 - i * .14), al('#000', .25), 2);
    ell(c, W * .5, H * .16, W * .10, H * .05, '#6a645a');
    for (var k = 0; k < 8; k++) { var a = k * .785; c.save(); c.translate(W * .5, H * .16); c.rotate(a); poly(c, [[0, 0], [W * .40, -H * .022], [W * .40, H * .022]], al('#8a8478', .8)); c.restore(); }
    grime(c, 0, 0, W, H, '#141210', .45);
  });
  P('farm_chunk', '農舍殘牆', 3.2, 2.9, function (c, W, H, u, R) {
    c.beginPath(); c.moveTo(0, H); c.lineTo(0, H * .28); c.lineTo(W * .34, H * .06);
    c.lineTo(W * .58, H * .20); c.lineTo(W * .74, H * .12); c.lineTo(W, H * .40); c.lineTo(W, H); c.closePath();
    var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#8a7a62'); g.addColorStop(1, '#3a3226');
    c.fillStyle = g; c.fill(); c.save(); c.clip();
    for (var i = 0; i < 9; i++) line(c, W * i / 9, 0, W * i / 9, H, al('#000', .2), 2);
    box(c, W * .18, H * .40, W * .22, H * .28, '#141a1c');
    c.strokeStyle = '#4a3826'; c.lineWidth = u * .04; c.strokeRect(W * .18, H * .40, W * .22, H * .28);
    line(c, W * .29, H * .40, W * .29, H * .68, '#4a3826', u * .03);
    speck(c, 0, 0, W, H, 220, ['#3a3226', '#a89878'], R, 3);
    grime(c, 0, 0, W, H, '#141008', .5);
    c.restore();
  });

  /* ══════════ 沼澤 ══════════ */
  P('dead_tree', '枯樹', 2.8, 4.2, function (c, W, H, u, R) {
    function branch(x, y, a, len, lw, d) {
      var x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      c.strokeStyle = al('#3a3226', .95); c.lineWidth = lw; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a + .3) * len * .6, y + Math.sin(a + .3) * len * .6, x2, y2); c.stroke();
      if (d > 0) { branch(x2, y2, a - rr(R, .25, .7), len * .66, lw * .6, d - 1); branch(x2, y2, a + rr(R, .25, .7), len * .62, lw * .58, d - 1); }
    }
    branch(W * .48, H, -1.57, H * .40, u * .13, 3);
    poly(c, [[W * .30, H], [W * .40, H * .82], [W * .58, H * .82], [W * .72, H]], '#2e2820');
    for (var m = 0; m < 20; m++) ell(c, W * rr(R, .35, .62), H * rr(R, .3, .95), u * rr(R, .01, .04), u * rr(R, .01, .03), al('#6a8a3a', rr(R, .15, .4)));
    ao(c, 0, H * .7, W, H * .3);
  });
  P('twisted_root', '扭曲根盤', 1.9, .95, function (c, W, H, u, R) {
    for (var i = 0; i < 7; i++) {
      var x = W * (.15 + i * .11);
      c.strokeStyle = al(pick(R, ['#3a3226', '#4a4230', '#2a2418']), .95); c.lineWidth = u * rr(R, .03, .08); c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, H); c.quadraticCurveTo(x + rr(R, -30, 30), H * .4, x + rr(R, -50, 50), H * rr(R, .05, .4)); c.stroke();
    }
    ell(c, W * .5, H * .92, W * .45, H * .12, al('#1a1c10', .7));
    ao(c, 0, 0, W, H);
  }, { contact: .94, step: true });
  P('reed_clump', '蘆葦叢', 1.7, 1.5, function (c, W, H, u, R) {
    for (var i = 0; i < 34; i++) {
      var x = W * rr(R, .08, .92), h = H * rr(R, .45, 1), bend = rr(R, -.2, .2) * W;
      c.strokeStyle = al(pick(R, ['#5a6a2a', '#4a5a22', '#7a8a3a', '#3a4a1a']), rr(R, .6, 1));
      c.lineWidth = rr(R, 1.4, 3.4); c.beginPath(); c.moveTo(x, H);
      c.quadraticCurveTo(x + bend * .3, H - h * .6, x + bend, H - h); c.stroke();
      if (R() < .45) ell(c, x + bend, H - h, 2.6, 8, al('#4a3a22', .95));
    }
    ao(c, 0, H * .7, W, H * .3);
  });
  P('mush_cluster', '菌菇叢', 1.1, .78, function (c, W, H, u, R) {
    for (var i = 0; i < 6; i++) {
      var x = W * (.14 + i * .14), h = H * rr(R, .35, .9), r2 = W * rr(R, .07, .13);
      box(c, x - r2 * .22, H - h, r2 * .44, h, al('#c8d0a0', .6));
      ell(c, x, H - h, r2, r2 * .62, al('#b6f24a', .75));
      ell(c, x - r2 * .2, H - h - r2 * .18, r2 * .5, r2 * .26, al('#e8ffb0', .5));
      glow(c, x, H - h, r2 * 2.6, '#b6f24a', .18);
    }
    ao(c, 0, H * .6, W, H * .4);
  }, { contact: .95, step: true });
  P('altar', '祭壇石砌', 2.5, 2.1, function (c, W, H, u, R) {
    poly(c, [[W * .06, H], [W * .12, H * .52], [W * .88, H * .52], [W * .94, H]], '#4a4a3c');
    box(c, W * .02, H * .40, W * .96, H * .14, '#5a5a48');
    box(c, W * .02, H * .40, W * .96, H * .03, al('#fff', .10));
    box(c, W * .30, H * .06, W * .40, H * .36, '#3e3e32');
    ell(c, W * .5, H * .24, W * .12, H * .10, al('#b6f24a', .35));
    glow(c, W * .5, H * .24, W * .45, '#b6f24a', .22);
    for (var i = 0; i < 5; i++) { var x = W * (.16 + i * .17); box(c, x, H * .30, W * .03, H * .10, '#c8c0a0'); glow(c, x + W * .015, H * .29, W * .06, '#ffb03a', .35); }
    for (var m = 0; m < 40; m++) ell(c, W * rr(R, .05, .95), H * rr(R, .45, 1), u * rr(R, .01, .05), u * rr(R, .01, .03), al('#4a6a2a', rr(R, .1, .35)));
    grime(c, 0, 0, W, H, '#0a0e06', .5);
  });
  P('bone_pile', '骸骨堆', 1.5, .55, function (c, W, H, u, R) {
    for (var i = 0; i < 12; i++) {
      var x = W * rr(R, .1, .9), y = H * rr(R, .4, .9), l = W * rr(R, .1, .25), a = rr(R, -.6, .6);
      c.save(); c.translate(x, y); c.rotate(a);
      box(c, -l / 2, -H * .04, l, H * .08, al('#c8c4a8', .8));
      ell(c, -l / 2, 0, H * .06, H * .06, al('#c8c4a8', .8)); ell(c, l / 2, 0, H * .06, H * .06, al('#c8c4a8', .8));
      c.restore();
    }
    ell(c, W * .62, H * .52, W * .10, H * .18, al('#d8d4b8', .85));
    ell(c, W * .59, H * .48, W * .025, H * .05, '#1a1c10'); ell(c, W * .66, H * .48, W * .025, H * .05, '#1a1c10');
    ao(c, 0, H * .5, W, H * .5);
  }, { contact: .9, step: true });
  P('sunken_boat', '沉船', 4.6, 1.8, function (c, W, H, u, R) {
    c.save(); c.translate(W * .5, H * .72); c.rotate(-.10); c.translate(-W * .5, -H * .72);
    c.beginPath(); c.moveTo(W * .02, H * .48); c.quadraticCurveTo(W * .5, H * .30, W * .98, H * .44);
    c.lineTo(W * .88, H * .86); c.quadraticCurveTo(W * .5, H * .98, W * .12, H * .84); c.closePath();
    var g = c.createLinearGradient(0, H * .3, 0, H); g.addColorStop(0, '#6a5a3a'); g.addColorStop(.5, '#4a3e28'); g.addColorStop(1, '#22200f');
    c.fillStyle = g; c.fill();
    for (var i = 1; i < 5; i++) line(c, W * .05, H * (.48 + i * .09), W * .95, H * (.44 + i * .09), al('#000', .25), 2);
    box(c, W * .34, H * .18, W * .26, H * .30, '#5a4a30');
    box(c, W * .38, H * .24, W * .08, H * .12, '#141a10');
    line(c, W * .70, H * .44, W * .74, H * .04, '#4a3e28', u * .05);
    c.restore();
    for (var m = 0; m < 40; m++) ell(c, W * rr(R, .05, .95), H * rr(R, .55, 1), u * rr(R, .01, .05), u * rr(R, .01, .03), al('#4a6a2a', rr(R, .15, .45)));
    lg(c, 0, H * .78, W, H * .22, [[0, al('#2a3a2a', 0)], [1, al('#2a3a2a', .85)]]);
  }, { contact: .93 });
  P('church_frag', '教堂殘立面', 3.6, 3.8, function (c, W, H, u, R) {
    poly(c, [[W * .10, H], [W * .10, H * .28], [W * .5, H * .04], [W * .90, H * .28], [W * .90, H]], '#5a5a4a');
    poly(c, [[W * .10, H * .28], [W * .5, H * .04], [W * .90, H * .28], [W * .90, H * .33], [W * .5, H * .10], [W * .10, H * .33]], '#6a6a58');
    c.save(); c.beginPath(); c.moveTo(W * .36, H * .78); c.lineTo(W * .36, H * .44);
    c.quadraticCurveTo(W * .5, H * .26, W * .64, H * .44); c.lineTo(W * .64, H * .78); c.closePath();
    c.fillStyle = '#0e1410'; c.fill(); c.clip();
    lg(c, 0, H * .3, W, H * .5, [[0, al('#b6f24a', .12)], [1, al('#000', .6)]]);
    c.restore();
    c.strokeStyle = '#3e3e32'; c.lineWidth = u * .04; c.stroke();
    line(c, W * .5, H * .04, W * .5, H * -.06, '#4a4a3c', u * .05);
    line(c, W * .44, H * -.02, W * .56, H * -.02, '#4a4a3c', u * .04);
    for (var i = 1; i < 7; i++) line(c, W * .10, H * (.33 + i * .095), W * .90, H * (.33 + i * .095), al('#000', .2), 2);
    for (var m = 0; m < 70; m++) ell(c, W * rr(R, .1, .9), H * rr(R, .3, 1), u * rr(R, .01, .06), u * rr(R, .01, .04), al('#4a6a2a', rr(R, .1, .4)));
    lg(c, 0, H * .80, W, H * .20, [[0, al('#2a3a2a', 0)], [1, al('#2a3a2a', .8)]]);
  }, { contact: .96 });
  P('buoy', '浮標', .62, 1.05, function (c, W, H, u, R) {
    poly(c, [[W * .2, H * .78], [W * .3, H * .26], [W * .7, H * .26], [W * .8, H * .78]], '#b4441f');
    box(c, W * .26, H * .44, W * .48, H * .10, al('#e8dcc0', .7));
    line(c, W * .5, H * .26, W * .5, H * .06, '#4a4a44', u * .03);
    ell(c, W * .5, H * .06, W * .1, H * .05, al('#b6f24a', .5));
    lg(c, 0, H * .72, W, H * .28, [[0, al('#2a3a2a', 0)], [1, al('#2a3a2a', .9)]]);
  }, { contact: .9 });
  P('plank_bridge', '棧板橋', 3.2, .48, function (c, W, H, u, R) {
    for (var i = 0; i < 9; i++) {
      var x = W * i / 9, col = mix('#5a4630', R() < .4 ? '#33261a' : '#7a6244', R() * .8);
      box(c, x + 1, H * .22 + rr(R, -2, 2), W / 9 - 3, H * .22, col);
    }
    box(c, W * .08, H * .44, W * .06, H * .56, '#3a2e1e'); box(c, W * .86, H * .44, W * .06, H * .56, '#3a2e1e');
    lg(c, 0, H * .6, W, H * .4, [[0, al('#2a3a2a', 0)], [1, al('#2a3a2a', .8)]]);
  }, { contact: .92, step: true });
  P('spore_pod', '孢子柄', 0.82, 1.15, function (c, W, H, u, R) {
    for (var i = 0; i < 3; i++) {
      var x = W * (.24 + i * .26), h = H * rr(R, .55, .95), r2 = W * rr(R, .10, .16);
      c.strokeStyle = al('#8a9a5a', .9); c.lineWidth = u * .05; c.beginPath();
      c.moveTo(x, H); c.quadraticCurveTo(x + rr(R, -10, 10), H - h * .6, x, H - h); c.stroke();
      ell(c, x, H - h, r2, r2 * 1.25, al('#d6ff6b', .55));
      ell(c, x - r2 * .25, H - h - r2 * .3, r2 * .45, r2 * .5, al('#f0ffd0', .45));
      glow(c, x, H - h, r2 * 3.2, '#b6f24a', .20);
    }
    ao(c, 0, H * .7, W, H * .3);
  });
  P('stilt_hut', '高腳棚屋', 3.4, 2.9, function (c, W, H, u, R) {
    for (var i = 0; i < 4; i++) box(c, W * (.12 + i * .25), H * .55, W * .05, H * .45, '#3a2e1e');
    box(c, W * .06, H * .26, W * .88, H * .32, '#5a4630');
    for (var k = 0; k < 8; k++) line(c, W * (.06 + k * .11), H * .26, W * (.06 + k * .11), H * .58, al('#000', .25), 2);
    poly(c, [[W * .0, H * .28], [W * .5, H * .04], [W * 1.0, H * .28]], '#4a3e28');
    box(c, W * .38, H * .34, W * .22, H * .24, '#141a10');
    glow(c, W * .49, H * .46, W * .2, '#ffb03a', .18);
    lg(c, 0, H * .74, W, H * .26, [[0, al('#2a3a2a', 0)], [1, al('#2a3a2a', .85)]]);
  }, { contact: .95 });
  P('submerged_car', '沒頂轎車', 2.75, 0.9, function (c, W, H, u, R) {
    poly(c, [[W * .06, H * .70], [W * .12, H * .40], [W * .34, H * .34], [W * .44, H * .12], [W * .66, H * .12], [W * .76, H * .34], [W * .94, H * .42], [W * .96, H * .70]], '#4a4a3a');
    poly(c, [[W * .38, H * .32], [W * .46, H * .16], [W * .62, H * .16], [W * .68, H * .32]], '#0e1410');
    for (var m = 0; m < 50; m++) ell(c, W * rr(R, .05, .95), H * rr(R, .2, .8), u * rr(R, .01, .05), u * rr(R, .01, .03), al('#4a6a2a', rr(R, .15, .5)));
    lg(c, 0, H * .48, W, H * .52, [[0, al('#2a3a2a', .3)], [1, al('#2a3a2a', .95)]]);
  }, { contact: .9 });

  /* ══════════ 核心 ══════════ */
  P('furnace_door', '熔爐門', 2.7, 3.1, function (c, W, H, u, R) {
    metal(c, 0, 0, W, H, '#3a3238', R, { hbands: true, hStep: H / 8 });
    rrect(c, W * .18, H * .22, W * .64, H * .56, W * .06); c.fillStyle = '#1a0c08'; c.fill();
    lg(c, W * .18, H * .22, W * .64, H * .56, [[0, al('#ffb03a', .8)], [.5, al('#ff5a1f', .9)], [1, al('#7a1f0e', .9)]]);
    glow(c, W * .5, H * .5, W * .8, '#ff5a1f', .35);
    for (var i = 0; i < 5; i++) box(c, W * .18, H * (.26 + i * .11), W * .64, H * .022, al('#1a0c08', .55));
    c.strokeStyle = '#5a4a44'; c.lineWidth = u * .05; c.strokeRect(W * .18, H * .22, W * .64, H * .56);
    ell(c, W * .88, H * .5, W * .07, H * .06, '#6a5a54');
    K.warnStripes(c, 0, H * .90, W, H * .08, '#ffb03a', '#1a0c08', W * .09);
    grime(c, 0, 0, W, H, '#0a0505', .5);
  });
  P('reactor_pipe', '反應爐管', 3.2, 1.5, function (c, W, H, u, R) {
    /* 三根深灰綠反應爐管；每根都有自己的接套、封閉側緣與流鏽。
       與外掛圖同樣是管束，不再以兩根發亮矩形色塊代替。 */
    var e = W * .038, ww = W - e * 2;
    [[.19, .15, '#626557'], [.51, .15, '#585e52'], [.83, .145, '#50574c']].forEach(function (q, pi) {
      var y = H * q[0], r = H * q[1], base = q[2];
      K.pipeH(c, e, y, ww, r, base);
      ell(c, e, y, W * .018, r, K.sh(base, -.02));
      ell(c, W - e, y, W * .018, r, K.sh(base, -.20));
      [.09, .31, .70, .89].forEach(function (f, fi) {
        var x = W * f, fw = W * (fi === 0 || fi === 3 ? .032 : .025);
        lg(c, x - fw * .5, y - r * 1.05, fw, r * 2.1,
          [[0, K.sh(base, .20)], [.35, K.sh(base, -.02)], [1, K.sh(base, -.34)]], true);
        line(c, x - fw * .35, y - r, x - fw * .35, y + r, al('#c4c0aa', .16), 1);
      });
      for (var s = 0; s < 5; s++) {
        var sx = rr(R, e + 8, W - e - 8), sy = y - r * rr(R, .45, .85);
        line(c, sx, sy, sx + rr(R, -2, 2), Math.min(y + r, sy + rr(R, 5, 19)), al('#b8b5a2', .20), .8);
      }
      /* 舊漆沿接套與上緣成片剝落；碎片有不規則輪廓，不是均勻白噪點。 */
      for (var chip = 0; chip < 14; chip++) {
        var cx = rr(R, e + 5, W - e - 12), cy = y - r * rr(R, .45, .95), cw = rr(R, 3, 13), ch = rr(R, 2, 7);
        poly(c, [[cx,cy],[cx+cw*.72,cy-1],[cx+cw,cy+ch*.35],[cx+cw*.61,cy+ch],[cx-1,cy+ch*.62]], al('#c2c1ae', rr(R, .14, .32)));
      }
    });
    K.streaks(c, e, 0, ww, H, 10, '#69503a', R);
  }, { contact: .88, step: true, joinM: .24 });
  P('giant_gear', '巨型齒輪', 2.4, 2.4, function (c, W, H, u, R) {
    c.save(); c.translate(W * .5, H * .55);
    for (var i = 0; i < 14; i++) { c.save(); c.rotate(i * .4488); box(c, -W * .05, -H * .50, W * .10, H * .12, '#4a4046'); c.restore(); }
    ell(c, 0, 0, W * .42, H * .42, '#3a3238'); ell(c, 0, 0, W * .36, H * .36, '#4a4046');
    ell(c, 0, 0, W * .14, H * .14, '#241e22');
    for (var k = 0; k < 6; k++) { var a = k * 1.047; ell(c, Math.cos(a) * W * .26, Math.sin(a) * H * .26, W * .06, H * .06, '#241e22'); }
    ell(c, -W * .12, -H * .14, W * .16, H * .08, al('#fff', .05));
    c.restore();
    K.streaks(c, 0, 0, W, H, 12, '#7a1f0e', R);
    ao(c, 0, H * .6, W, H * .4);
  });
  P('slag_heap', '熔渣堆', 2.9, .88, function (c, W, H, u, R) {
    c.beginPath(); c.moveTo(0, H * .95);
    c.quadraticCurveTo(W * .22, H * .28, W * .48, H * .18);
    c.quadraticCurveTo(W * .74, H * .26, W, H * .95);
    c.quadraticCurveTo(W * .5, H * 1.15, 0, H * .95); c.closePath();
    var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#4a3e3a'); g.addColorStop(.6, '#2a2220'); g.addColorStop(1, '#140c0a');
    c.fillStyle = g; c.fill(); c.save(); c.clip();
    for (var i = 0; i < 40; i++) { var x = W * R(), y = H * rr(R, .15, 1), w = W * rr(R, .03, .12); poly(c, [[x, y], [x + w, y + w * .3], [x + w * .7, y + w * .7], [x - w * .2, y + w * .4]], al(pick(R, ['#5a4a44', '#1c1412']), rr(R, .4, .9))); }
    for (var k = 0; k < 9; k++) glow(c, W * R(), H * rr(R, .4, .95), W * .07, '#ff5a1f', .35);
    c.restore();
  }, { contact: .88, step: true });
  P('steel_column', '鋼柱', 1.05, 4.4, function (c, W, H, u, R) {
    lg(c, 0, 0, W, H, [[0, '#2a2228'], [.22, '#5a4e52'], [.5, '#3a3238'], [.8, '#4a4046'], [1, '#1a1418']], true);
    for (var i = 0; i < 10; i++) { var y = H * (i + .5) / 10; box(c, W * .1, y, W * .8, H * .012, al('#000', .4)); K.dot3(c, W * .18, y, u * .022, '#5a4e52'); K.dot3(c, W * .82, y, u * .022, '#5a4e52'); }
    box(c, W * .35, H * .30, W * .30, H * .06, al('#ff5a1f', .5));
    glow(c, W * .5, H * .33, W * .8, '#ff5a1f', .12);
    grime(c, 0, 0, W, H, '#0a0505', .5);
  });
  P('totem', '警示圖騰', .85, 2.7, function (c, W, H, u, R) {
    box(c, W * .38, H * .3, W * .24, H * .7, '#3a3238');
    for (var i = 0; i < 3; i++) {
      var y = H * (.06 + i * .16);
      poly(c, [[W * .1, y + H * .12], [W * .5, y], [W * .9, y + H * .12]], i === 0 ? '#ffb03a' : '#4a4046');
      if (i === 0) { glow(c, W * .5, y + H * .06, W * .8, '#ffb03a', .22); K.text(c, '☢', W * .5, y + H * .08, W * .3, '#1a0c08'); }
    }
    K.streaks(c, 0, 0, W, H, 8, '#7a1f0e', R);
    grime(c, 0, 0, W, H, '#0a0505', .5);
  });
  P('cooling_fins', '散熱鰭片', 2.5, 2.3, function (c, W, H, u, R) {
    metal(c, 0, 0, W, H, '#3a3238', R, {});
    for (var i = 0; i < 14; i++) {
      var x = W * (.04 + i * .068);
      lg(c, x, H * .06, W * .045, H * .88, [[0, '#5a4e52'], [.5, '#2a2228'], [1, '#4a4046']], true);
    }
    box(c, 0, 0, W, H * .06, '#4a4046'); box(c, 0, H * .94, W, H * .06, '#2a2228');
    glow(c, W * .5, H * .5, W * .5, '#ff5a1f', .10);
    grime(c, 0, 0, W, H, '#0a0505', .5);
  });
  P('blast_door', '防爆門', 2.5, 3.1, function (c, W, H, u, R) {
    metal(c, 0, 0, W, H, '#4a4046', R, {});
    ell(c, W * .5, H * .48, W * .34, H * .28, '#3a3238');
    ell(c, W * .5, H * .48, W * .30, H * .25, 'none', '#5a4e52', u * .04);
    for (var i = 0; i < 6; i++) { var a = i * 1.047; line(c, W * .5, H * .48, W * .5 + Math.cos(a) * W * .30, H * .48 + Math.sin(a) * H * .25, '#5a4e52', u * .03); }
    ell(c, W * .5, H * .48, W * .07, H * .06, '#6a5a54');
    for (var k = 0; k < 10; k++) { var a2 = k * .6283; K.dot3(c, W * .5 + Math.cos(a2) * W * .42, H * .48 + Math.sin(a2) * H * .36, u * .025, '#5a4e52'); }
    K.warnStripes(c, 0, H * .92, W, H * .07, '#ffb03a', '#1a0c08', W * .08);
    grime(c, 0, 0, W, H, '#0a0505', .5);
  });
  P('crane_hook', '吊車鉤組', .9, 2.5, function (c, W, H, u, R) {
    box(c, W * .3, 0, W * .4, H * .3, '#3a3238');
    for (var i = 0; i < 8; i++) ell(c, W * .5, H * (.32 + i * .07), W * .12, H * .03, 'none', al('#5a4e52', .9), u * .025);
    c.strokeStyle = '#6a5a54'; c.lineWidth = u * .07; c.beginPath(); c.arc(W * .5, H * .90, W * .3, Math.PI * .15, Math.PI * 1.8); c.stroke();
    glow(c, W * .5, H * .1, W * .6, '#ff5a1f', .10);
  });
  P('rad_sign', '輻射標誌', .75, .75, function (c, W, H, u, R) {
    box(c, 0, 0, W, H, '#ffb03a');
    c.fillStyle = '#1a0c08';
    ell(c, W * .5, H * .5, W * .10, H * .10, '#1a0c08');
    for (var i = 0; i < 3; i++) {
      var a = i * 2.094 - 1.5708;
      c.beginPath(); c.moveTo(W * .5, H * .5);
      c.arc(W * .5, H * .5, W * .42, a - .52, a + .52); c.closePath(); c.fill();
    }
    ell(c, W * .5, H * .5, W * .16, H * .16, '#ffb03a');
    ell(c, W * .5, H * .5, W * .09, H * .09, '#1a0c08');
    K.streaks(c, 0, 0, W, H, 6, '#7a1f0e', R);
  });

  /* ══════════ 貼地貼花（透視壓扁） ══════════ */
  F('oil_patch', '油漬', 1.9, 1.2, function (c, W, H, u, R) {
    c.beginPath();
    for (var i = 0; i <= 18; i++) { var a = i / 18 * 6.2832, r2 = .40 + .10 * Math.sin(a * 3.1) + rr(R, -.04, .04); c.lineTo(W * .5 + Math.cos(a) * W * r2, H * .5 + Math.sin(a) * H * r2); }
    c.closePath(); c.fillStyle = al('#0e0c08', .78); c.fill();
    ell(c, W * .42, H * .42, W * .16, H * .12, al('#3a4a5a', .25));
    ell(c, W * .62, H * .58, W * .08, H * .06, al('#7c5a2a', .2));
  });
  F('puddle', '積水窪', 1.7, 1.1, function (c, W, H, u, R) {
    c.beginPath();
    for (var i = 0; i <= 18; i++) { var a = i / 18 * 6.2832, r2 = .40 + .09 * Math.sin(a * 2.3); c.lineTo(W * .5 + Math.cos(a) * W * r2, H * .5 + Math.sin(a) * H * r2); }
    c.closePath();
    var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, al('#5a6a72', .55)); g.addColorStop(1, al('#1a2024', .7));
    c.fillStyle = g; c.fill();
    c.save(); c.clip();
    for (var k = 0; k < 5; k++) line(c, 0, H * (.2 + k * .16), W, H * (.24 + k * .16), al('#c8d8e0', .12), 2);
    c.restore();
  });
  F('blood', '血跡', 1.5, .9, function (c, W, H, u, R) {
    c.beginPath();
    for (var i = 0; i <= 16; i++) { var a = i / 16 * 6.2832, r2 = .34 + .14 * Math.sin(a * 4.1); c.lineTo(W * .5 + Math.cos(a) * W * r2, H * .5 + Math.sin(a) * H * r2); }
    c.closePath(); c.fillStyle = al('#4a1010', .72); c.fill();
    for (var k = 0; k < 9; k++) ell(c, W * rr(R, .1, .9), H * rr(R, .1, .9), W * rr(R, .01, .05), H * rr(R, .01, .05), al('#4a1010', .6));
  });
  F('gravel_patch', '碎礫簇', 1.4, .9, function (c, W, H, u, R) {
    for (var i = 0; i < 46; i++) {
      var x = W * rr(R, .1, .9), y = H * rr(R, .15, .85), r2 = W * rr(R, .012, .045);
      ell(c, x, y, r2, r2 * .7, al(pick(R, ['#6a6258', '#4a4238', '#7a746a']), rr(R, .5, .95)));
    }
  });
  F('scrap_flat', '金屬碎片', 1.5, .8, function (c, W, H, u, R) {
    for (var i = 0; i < 10; i++) {
      var x = W * rr(R, .1, .85), y = H * rr(R, .2, .8), w = W * rr(R, .05, .16), h = w * rr(R, .2, .5);
      c.save(); c.translate(x, y); c.rotate(rr(R, 0, 3.14));
      poly(c, [[0, 0], [w, h * .2], [w * .8, h], [-w * .1, h * .6]], al(pick(R, ['#6a5a48', '#4a4238', '#8a4a24']), .9));
      line(c, 0, 0, w, h * .2, al('#c8b48a', .2), 1); c.restore();
    }
  });
  F('leaf_litter', '腐葉堆', 1.6, 1.0, function (c, W, H, u, R) {
    for (var i = 0; i < 40; i++) {
      var x = W * rr(R, .08, .92), y = H * rr(R, .15, .85), w = W * rr(R, .03, .08);
      c.save(); c.translate(x, y); c.rotate(rr(R, 0, 6.28));
      ell(c, 0, 0, w, w * .4, al(pick(R, ['#5a4a22', '#4a3a1a', '#6a5a2a', '#3a4a1a']), rr(R, .5, .9))); c.restore();
    }
  });
  F('grass_low', '矮草簇', 1.5, .8, function (c, W, H, u, R) {
    for (var i = 0; i < 30; i++) {
      var x = W * rr(R, .1, .9), y = H * rr(R, .3, .9), h = H * rr(R, .2, .55);
      c.strokeStyle = al(pick(R, ['#5a6a2a', '#4a5a22', '#3a4a1a']), rr(R, .5, .9)); c.lineWidth = rr(R, 1, 2.4);
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + rr(R, -6, 6), y - h * .6, x + rr(R, -10, 10), y - h); c.stroke();
    }
  });
  F('mud_patch', '泥漿斑', 1.7, 1.1, function (c, W, H, u, R) {
    c.beginPath();
    for (var i = 0; i <= 16; i++) { var a = i / 16 * 6.2832, r2 = .38 + .1 * Math.sin(a * 3.3); c.lineTo(W * .5 + Math.cos(a) * W * r2, H * .5 + Math.sin(a) * H * r2); }
    c.closePath(); c.fillStyle = al('#2e2a18', .7); c.fill();
    for (var k = 0; k < 8; k++) ell(c, W * rr(R, .2, .8), H * rr(R, .2, .8), W * rr(R, .02, .07), H * rr(R, .02, .05), al('#4a4628', .5));
  });
  F('fungus', '菌毯', 1.5, .9, function (c, W, H, u, R) {
    for (var i = 0; i < 22; i++) {
      var x = W * rr(R, .1, .9), y = H * rr(R, .15, .85), r2 = W * rr(R, .03, .10);
      ell(c, x, y, r2, r2 * .6, al('#b6f24a', rr(R, .12, .35)));
    }
    glow(c, W * .5, H * .5, W * .45, '#b6f24a', .10);
  });
  F('ember', '餘燼', 1.4, .8, function (c, W, H, u, R) {
    for (var i = 0; i < 24; i++) {
      var x = W * rr(R, .1, .9), y = H * rr(R, .15, .85), r2 = W * rr(R, .01, .04);
      ell(c, x, y, r2, r2 * .7, al(pick(R, ['#ff5a1f', '#ffb03a', '#7a1f0e']), rr(R, .4, .95)));
      glow(c, x, y, r2 * 3, '#ff5a1f', .18);
    }
  });
  F('frost', '霜斑', 1.5, .9, function (c, W, H, u, R) {
    for (var i = 0; i < 26; i++) {
      var x = W * rr(R, .1, .9), y = H * rr(R, .15, .85), r2 = W * rr(R, .02, .09);
      ell(c, x, y, r2, r2 * .6, al('#dff6ff', rr(R, .08, .25)));
    }
  });
  F('rail_ballast', '道砟帶', 3.0, 1.2, function (c, W, H, u, R) {
    for (var i = 0; i < 120; i++) {
      var x = W * R(), y = H * R(), r2 = W * rr(R, .006, .022);
      ell(c, x, y, r2, r2 * .7, al(pick(R, ['#5c564c', '#46403a', '#6e6659']), rr(R, .4, .9)));
    }
  });

  /* ══════════ 開口框（挖穿墙面，後面露出遠景） ══════════ */
  function frame(id, name, w, h, yOff, cut, draw, opt) {
    var o = { id: id, kind: 'frame', name: name, w: w, h: h, yOff: yOff, cut: cut, draw: draw };
    if (opt) for (var k in opt) o[k] = opt[k];
    A[id] = o; return o;
  }
  frame('win_factory', '廠房鐵窗', 1.7, 1.25, 1.35, { x: .09, y: .10, w: .82, h: .80 }, function (c, W, H, u, R) {
    K.glass(c, W * .09, H * .10, W * .82, H * .80, '#8fb4c8', R, true);
    metal(c, 0, 0, W, H * .10, '#4a4238', R, { streak: false });
    metal(c, 0, H * .90, W, H * .10, '#4a4238', R, { streak: false });
    metal(c, 0, 0, W * .09, H, '#4a4238', R, { streak: false });
    metal(c, W * .91, 0, W * .09, H, '#4a4238', R, { streak: false });
    for (var i = 1; i < 3; i++) box(c, W * (.09 + i * .273), H * .10, W * .022, H * .80, '#3e382f');
    box(c, W * .09, H * .48, W * .82, H * .022, '#3e382f');
    box(c, 0, H * .96, W, H * .06, al('#000', .45));
    K.streaks(c, 0, H * .9, W, H * .1, 6, '#7c2d12', R);
  });
  frame('win_broken', '破窗', 1.6, 1.2, 1.30, { x: .08, y: .09, w: .84, h: .82 }, function (c, W, H, u, R) {
    c.save(); c.beginPath(); c.rect(W * .08, H * .09, W * .84, H * .82); c.clip();
    poly(c, [[W * .08, H * .09], [W * .34, H * .09], [W * .18, H * .38], [W * .08, H * .30]], al('#8fb4c8', .22));
    poly(c, [[W * .70, H * .09], [W * .92, H * .09], [W * .92, H * .34], [W * .78, H * .26]], al('#8fb4c8', .18));
    poly(c, [[W * .08, H * .72], [W * .26, H * .91], [W * .08, H * .91]], al('#8fb4c8', .2));
    c.restore();
    metal(c, 0, 0, W, H * .09, '#4a4238', R, { streak: false });
    metal(c, 0, H * .91, W, H * .09, '#4a4238', R, { streak: false });
    metal(c, 0, 0, W * .08, H, '#4a4238', R, { streak: false });
    metal(c, W * .92, 0, W * .08, H, '#4a4238', R, { streak: false });
    box(c, W * .48, H * .09, W * .022, H * .82, '#3e382f');
    line(c, W * .3, H * .09, W * .22, H * .5, al('#3e382f', .8), u * .02);
    K.streaks(c, 0, H * .88, W, H * .12, 8, '#7c2d12', R);
  });
  frame('win_obs', '觀察窗', 2.6, 1.5, 1.20, { x: .06, y: .08, w: .88, h: .84 }, function (c, W, H, u, R) {
    K.glass(c, W * .06, H * .08, W * .88, H * .84, '#7fe3d4', R, false);
    metal(c, 0, 0, W, H * .08, '#6a7478', R, { streak: false });
    metal(c, 0, H * .92, W, H * .08, '#6a7478', R, { streak: false });
    metal(c, 0, 0, W * .06, H, '#6a7478', R, { streak: false });
    metal(c, W * .94, 0, W * .06, H, '#6a7478', R, { streak: false });
    box(c, W * .49, H * .08, W * .02, H * .84, '#4a5458');
    box(c, W * .06, H * .08, W * .88, H * .02, al('#dff6ff', .18));
  }, { interior: true });
  frame('win_lab', '實驗室側窗', 1.9, 1.3, 1.40, { x: .08, y: .10, w: .84, h: .80 }, function (c, W, H, u, R) {
    K.glass(c, W * .08, H * .10, W * .84, H * .80, '#9fc8c4', R, true);
    metal(c, 0, 0, W, H * .10, '#7a8488', R, { streak: false });
    metal(c, 0, H * .90, W, H * .10, '#7a8488', R, { streak: false });
    metal(c, 0, 0, W * .08, H, '#7a8488', R, { streak: false });
    metal(c, W * .92, 0, W * .08, H, '#7a8488', R, { streak: false });
    box(c, W * .08, H * .49, W * .84, H * .02, '#5d6b70');
  });
  frame('door_factory', '廠房鐵門', 1.7, 2.45, 0, { x: .10, y: .06, w: .80, h: .94 }, function (c, W, H, u, R) {
    metal(c, 0, 0, W, H * .06, '#4a4238', R, { streak: false });
    metal(c, 0, 0, W * .10, H, '#4a4238', R, { streak: false });
    metal(c, W * .90, 0, W * .10, H, '#4a4238', R, { streak: false });
    c.save(); c.beginPath(); c.rect(W * .10, H * .06, W * .80, H * .94); c.clip();
    lg(c, W * .10, H * .06, W * .80, H * .94, [[0, al('#0a0806', .88)], [1, al('#0a0806', .62)]]);
    c.restore();
    poly(c, [[W * .10, H * .06], [W * .46, H * .10], [W * .46, H], [W * .10, H]], '#3e382f');
    for (var i = 0; i < 5; i++) box(c, W * .13, H * (.16 + i * .17), W * .30, H * .02, al('#000', .35));
    ell(c, W * .40, H * .52, W * .025, H * .018, '#8a8478');
    K.warnStripes(c, W * .10, H * .94, W * .80, H * .06, '#e8a33d', '#1a1610', W * .1);
  }, { dark: true });
  frame('door_open', '敞開門洞', 1.8, 2.5, 0, { x: .08, y: .05, w: .84, h: .95 }, function (c, W, H, u, R) {
    metal(c, 0, 0, W, H * .05, '#4a4238', R, { streak: false });
    metal(c, 0, 0, W * .08, H, '#4a4238', R, { streak: false });
    metal(c, W * .92, 0, W * .08, H, '#4a4238', R, { streak: false });
    box(c, W * .08, H * .05, W * .84, H * .04, al('#000', .5));
    poly(c, [[W * .92, H * .05], [W * .70, H * .12], [W * .70, H], [W * .92, H]], '#3a332c');
    K.streaks(c, 0, H * .8, W, H * .2, 8, '#7c2d12', R);
  }, { interior: true });
  frame('door_lab', '氣密門', 1.8, 2.5, 0, { x: .09, y: .06, w: .82, h: .94 }, function (c, W, H, u, R) {
    metal(c, 0, 0, W, H * .06, '#7a8488', R, { streak: false });
    metal(c, 0, 0, W * .09, H, '#7a8488', R, { streak: false });
    metal(c, W * .91, 0, W * .09, H, '#7a8488', R, { streak: false });
    metal(c, W * .09, H * .06, W * .82, H * .94, '#5d6b70', R, { streak: false });
    ell(c, W * .5, H * .32, W * .18, H * .12, '#0e1a20');
    K.glass(c, W * .32, H * .22, W * .36, H * .20, '#7fe3d4', R, false);
    box(c, W * .18, H * .55, W * .64, H * .04, al('#000', .35));
    box(c, W * .74, H * .48, W * .10, H * .10, '#2a3436');
    box(c, W * .76, H * .50, W * .06, H * .03, al('#ff4d9d', .7));
    K.warnStripes(c, W * .09, H * .94, W * .82, H * .06, '#e8a33d', '#1a1610', W * .09);
  }, { dark: true });
  frame('hole_blast', '爆破缺口', 2.2, 1.9, .55, { x: .06, y: .06, w: .88, h: .88, jag: true }, function (c, W, H, u, R) {
    c.save();
    c.strokeStyle = al('#241d16', .9); c.lineWidth = u * .05;
    c.beginPath();
    for (var i = 0; i <= 16; i++) { var a = i / 16 * 6.2832, r2 = .44 + rr(R, -.07, .07); var x = W * .5 + Math.cos(a) * W * r2, y = H * .5 + Math.sin(a) * H * r2; if (i === 0) c.moveTo(x, y); else c.lineTo(x, y); }
    c.closePath(); c.stroke(); c.restore();
    for (var k = 0; k < 7; k++) { var a2 = rr(R, 0, 6.28), r3 = .42; line(c, W * .5 + Math.cos(a2) * W * r3, H * .5 + Math.sin(a2) * H * r3, W * .5 + Math.cos(a2) * W * (r3 + .12), H * .5 + Math.sin(a2) * H * (r3 + .14), '#8a4a24', u * .022); }
  });
  frame('grate_open', '通風柵口', 1.3, 1.05, 1.6, { x: .10, y: .12, w: .80, h: .76 }, function (c, W, H, u, R) {
    metal(c, 0, 0, W, H * .12, '#4a4238', R, { streak: false });
    metal(c, 0, H * .88, W, H * .12, '#4a4238', R, { streak: false });
    metal(c, 0, 0, W * .10, H, '#4a4238', R, { streak: false });
    metal(c, W * .90, 0, W * .10, H, '#4a4238', R, { streak: false });
    for (var i = 0; i < 6; i++) box(c, W * .10, H * (.16 + i * .12), W * .80, H * .045, al('#3e382f', .85));
  }, { dark: true });
  frame('arch_culvert', '涵洞拱口', 3.0, 2.4, 0, { x: .10, y: .12, w: .80, h: .88, arch: true }, function (c, W, H, u, R) {
    c.strokeStyle = '#6a645a'; c.lineWidth = u * .16;
    c.beginPath(); c.moveTo(W * .10, H); c.lineTo(W * .10, H * .52);
    c.quadraticCurveTo(W * .5, H * .06, W * .90, H * .52); c.lineTo(W * .90, H); c.stroke();
    c.strokeStyle = al('#000', .35); c.lineWidth = u * .04; c.stroke();
    for (var i = 0; i < 9; i++) { var a = Math.PI * (1 + i / 8); ell(c, W * .5 + Math.cos(a) * W * .40, H * .52 + Math.sin(a) * H * .40, u * .03, u * .03, al('#3a352e', .7)); }
    for (var m = 0; m < 24; m++) ell(c, W * rr(R, .05, .95), H * rr(R, .3, 1), u * rr(R, .02, .05), u * rr(R, .01, .03), al('#4a6a2a', rr(R, .1, .3)));
  }, { dark: true });

  ['container','tank','bus_wreck','freight_car','road_sign','toll_booth','booth','tunnel_portal','wall_num'].forEach(function(id){ if(A[id]) A[id].noFlip = 1; });
  F('road_dash', '路面標線', 1.6, .22, function (c, W, H, u, R) {
    box(c, 0, H * .30, W * .62, H * .40, al('#d8d0b8', .55));
    speck(c, 0, H * .3, W * .62, H * .4, 40, ['#3a3a38', '#d8d0b8'], R, 2);
  });
  F('road_edge', '路肩實線', 3.2, .18, function (c, W, H, u, R) {
    box(c, 0, H * .34, W, H * .32, al('#d8d0b8', .38));
  });
  G.STRATA_ART_PROPS = A;
})(typeof globalThis !== 'undefined' ? globalThis : window);
