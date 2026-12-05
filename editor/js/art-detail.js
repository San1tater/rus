/* ══════════ art-detail.js ══════════ */
/* ═══════════════════════════════════════════════════════════════════════════
   STRATA WORLD · 03b · 墙面掛飾與開闊地高物件（補足垂直資訊密度）
   ═══════════════════════════════════════════════════════════════════════════ */
(function (G) {
  'use strict';
  var K = G.STRATA_KIT;
  var al = K.al, sh = K.sh, mix = K.mix, lg = K.lg, box = K.box, poly = K.poly, ell = K.ell,
    line = K.line, metal = K.metal, grime = K.grime, speck = K.speck, crack = K.crack,
    rr = K.rr, ri = K.ri, pick = K.pick, glow = K.glow, rrect = K.rrect, ao = K.ao;
  var A = G.STRATA_ART_PROPS;
  function P(id, name, w, h, draw, opt) {
    var o = { id: id, kind: 'prop', name: name, w: w, h: h, contact: 1, draw: draw };
    if (opt) for (var k in opt) o[k] = opt[k];
    A[id] = o; return o;
  }

  /* ── 墙面掛飾：全部掛在墙上（y 由腳本指定），不落地 ── */
  P('poster', '撕毀的海報', .62, .88, function (c, W, H, u, R) {
    c.beginPath(); c.moveTo(0, 0); c.lineTo(W, H * .03); c.lineTo(W * .94, H * .72);
    c.lineTo(W * .62, H * .80); c.lineTo(W * .40, H * .66); c.lineTo(W * .12, H * .90); c.lineTo(0, H * .60); c.closePath();
    lg(c, 0, 0, W, H, [[0, '#c8b48a'], [.6, '#a89468'], [1, '#7a6a48']]);
    c.save(); c.clip();
    box(c, W * .08, H * .08, W * .84, H * .18, al('#8a2a1a', .8));
    K.text(c, 'ТРУД', W * .5, H * .17, W * .18, '#e8dcc0');
    for (var i = 0; i < 6; i++) box(c, W * .10, H * (.34 + i * .06), W * rr(R, .3, .78), H * .022, al('#3a2e1e', .55));
    ell(c, W * .62, H * .52, W * .18, H * .14, al('#8a2a1a', .35));
    speck(c, 0, 0, W, H, 90, ['#4a3a22', '#e8dcc0'], R, 2.4);
    c.restore();
    K.streaks(c, 0, 0, W, H, 5, '#4a3a22', R);
  }, { wall: 1 });
  P('wall_stain', '壁面水漬', 1.8, 2.4, function (c, W, H, u, R) {
    for (var i = 0; i < 9; i++) {
      var x = W * rr(R, .1, .9), w = W * rr(R, .06, .22), h = H * rr(R, .35, .95);
      var g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, al('#1a1408', rr(R, .18, .40))); g.addColorStop(.7, al('#2a2410', .12)); g.addColorStop(1, al('#2a2410', 0));
      c.fillStyle = g; c.fillRect(x, 0, w, h);
    }
    for (var k = 0; k < 26; k++) ell(c, W * R(), H * rr(R, .1, .8), W * rr(R, .02, .09), H * rr(R, .01, .05), al('#2a3418', rr(R, .05, .18)));
  }, { wall: 1 });
  P('conduit', '電管與接線盒', 2.4, .42, function (c, W, H, u, R) {
    K.pipeH(c, 0, H * .30, W, H * .10, '#5a5248');
    K.pipeH(c, 0, H * .62, W, H * .07, '#4a4a44');
    for (var i = 0; i < 3; i++) {
      var x = W * (.14 + i * .36);
      metal(c, x, H * .12, W * .09, H * .46, '#3e382f', R, { streak: false });
      box(c, x + W * .02, H * .22, W * .05, H * .10, al('#b6f24a', .35));
    }
    for (var k = 0; k < 5; k++) box(c, W * (.06 + k * .2), H * .22, W * .012, H * .48, al('#2a241c', .8));
    K.streaks(c, 0, 0, W, H, 6, '#7c2d12', R);
  }, { wall: 1 });
  P('wall_num', '艙位編號', .95, .62, function (c, W, H, u, R) {
    box(c, 0, 0, W, H, al('#1a1610', .35));
    c.strokeStyle = al('#e8a33d', .5); c.lineWidth = u * .02; c.strokeRect(W * .04, H * .06, W * .92, H * .88);
    K.text(c, 'B-07', W * .5, H * .5, W * .30, al('#e8a33d', .62));
    speck(c, 0, 0, W, H, 70, ['#000', '#e8a33d'], R, 2);
  }, { wall: 1 });
  P('extinguisher', '滅火器', .28, .64, function (c, W, H, u, R) {
    rrect(c, W * .18, H * .18, W * .64, H * .78, W * .2);
    lg(c, W * .18, 0, W * .64, 0, [[0, '#8a1a12'], [.4, '#c22a16'], [1, '#5a1008']], true);
    c.fill();
    box(c, W * .34, H * .06, W * .32, H * .14, '#3a332c');
    line(c, W * .66, H * .10, W * .92, H * .30, '#2a2620', u * .03);
    box(c, W * .22, H * .44, W * .56, H * .16, al('#e8dcc0', .5));
    ao(c, 0, 0, W, H);
  }, { wall: 1 });
  P('graffiti', '噴漆箭頭', 1.9, 1.05, function (c, W, H, u, R) {
    c.save(); c.globalAlpha = .72;
    c.strokeStyle = '#b6f24a'; c.lineWidth = u * .07; c.lineCap = 'round';
    c.beginPath(); c.moveTo(W * .08, H * .62); c.lineTo(W * .78, H * .52); c.stroke();
    c.beginPath(); c.moveTo(W * .60, H * .30); c.lineTo(W * .84, H * .52); c.lineTo(W * .58, H * .74); c.stroke();
    c.strokeStyle = al('#ff4d9d', .8); c.lineWidth = u * .045;
    c.beginPath(); c.moveTo(W * .12, H * .86); c.quadraticCurveTo(W * .34, H * .70, W * .52, H * .88); c.stroke();
    c.restore();
    for (var i = 0; i < 20; i++) ell(c, W * rr(R, .05, .9), H * rr(R, .3, .95), u * rr(R, .004, .014), u * rr(R, .004, .014), al('#b6f24a', rr(R, .1, .4)));
  }, { wall: 1 });
  P('lamp_cage', '罩式壁燈', .42, .52, function (c, W, H, u, R) {
    box(c, W * .30, 0, W * .40, H * .18, '#3e382f');
    ell(c, W * .5, H * .46, W * .34, H * .30, al('#ffd88a', .85));
    glow(c, W * .5, H * .46, W * 1.5, '#ffc46b', .40);
    c.strokeStyle = al('#2a2620', .9); c.lineWidth = u * .022;
    for (var i = 0; i < 5; i++) { var a = -.4 + i * .4; c.beginPath(); c.ellipse(W * .5, H * .46, W * .34, H * .30, 0, 0, 6.2832); c.stroke(); }
    for (var k = 0; k < 4; k++) line(c, W * (.2 + k * .2), H * .18, W * (.24 + k * .18), H * .74, al('#2a2620', .85), u * .02);
    ell(c, W * .5, H * .74, W * .30, H * .06, al('#2a2620', .8));
  }, { wall: 1 });
  P('cable_tray', '電纜橋架', 3.0, .46, function (c, W, H, u, R) {
    box(c, 0, H * .40, W, H * .10, '#4a4238');
    for (var i = 0; i < 16; i++) box(c, W * i / 16, H * .40, W / 32, H * .10, '#241d18');
    for (var k = 0; k < 5; k++) {
      c.strokeStyle = al(['#7c2d12', '#3a4a5a', '#4a4a3a', '#5a3a4a', '#2a3a3a'][k], .9);
      c.lineWidth = H * .07; c.beginPath(); c.moveTo(0, H * (.30 + k * .022));
      c.bezierCurveTo(W * .3, H * (.24 + k * .03), W * .7, H * (.38 + k * .02), W, H * (.30 + k * .022)); c.stroke();
    }
    for (var j = 0; j < 3; j++) box(c, W * (.1 + j * .38), 0, W * .02, H * .42, '#3e382f');
  }, { wall: 1 });

  /* ── 開闊地：高物件，補足垂直資訊 ── */
  P('pipe_rack', '管架', 3.6, 3.2, function (c, W, H, u, R) {
    box(c, W * .06, H * .10, W * .07, H * .90, '#4a4238');
    box(c, W * .87, H * .10, W * .07, H * .90, '#4a4238');
    box(c, 0, H * .08, W, H * .07, '#5a5248');
    box(c, 0, H * .08, W, H * .02, al('#fff', .12));
    K.pipeH(c, 0, H * .26, W, H * .075, '#6a5a44');
    K.pipeH(c, 0, H * .46, W, H * .055, '#5a5a52');
    K.pipeH(c, 0, H * .62, W, H * .040, '#7c4a1e');
    for (var i = 0; i < 3; i++) box(c, W * (.2 + i * .3), H * .16, W * .03, H * .52, al('#3a332c', .9));
    K.streaks(c, 0, 0, W, H, 12, '#7c2d12', R);
    grime(c, 0, H * .5, W, H * .5, '#0a0806', .45);
  });
  P('pump_shed', '泵房', 2.5, 2.3, function (c, W, H, u, R) {
    metal(c, W * .04, H * .16, W * .92, H * .84, '#5a5a52', R, { ribs: true, ribStep: W / 8 });
    poly(c, [[0, H * .18], [W * .5, H * .02], [W, H * .18]], '#4a4238');
    box(c, W * .16, H * .34, W * .28, H * .26, '#141a1c');
    c.strokeStyle = '#3a332c'; c.lineWidth = u * .03; c.strokeRect(W * .16, H * .34, W * .28, H * .26);
    box(c, W * .58, H * .40, W * .30, H * .60, '#3e382f');
    ell(c, W * .62, H * .70, W * .02, H * .014, '#8a8478');
    K.pipeV(c, W * .90, H * .10, W * .06, H * .5, '#6a5a44');
    K.text(c, 'P-3', W * .30, H * .26, W * .09, al('#e8a33d', .45));
    grime(c, 0, 0, W, H, '#0a0806', .5);
  });
  P('pylon', '電塔', 1.9, 4.4, function (c, W, H, u, R) {
    c.strokeStyle = '#4a4a44'; c.lineWidth = u * .035;
    var lx = function (t) { return W * (.5 - .40 * (1 - t)); }, rx = function (t) { return W * (.5 + .40 * (1 - t)); };
    c.beginPath(); c.moveTo(lx(1), H); c.lineTo(lx(0), H * .06); c.moveTo(rx(1), H); c.lineTo(rx(0), H * .06); c.stroke();
    for (var i = 0; i < 9; i++) {
      var t0 = i / 9, t1 = (i + 1) / 9, y0 = H * (1 - t0 * .94), y1 = H * (1 - t1 * .94);
      line(c, lx(t0), y0, rx(t1), y1, al('#4a4a44', .9), u * .022);
      line(c, rx(t0), y0, lx(t1), y1, al('#4a4a44', .9), u * .022);
      line(c, lx(t0), y0, rx(t0), y0, al('#5a5a52', .9), u * .022);
    }
    box(c, W * .04, H * .14, W * .92, H * .022, '#4a4a44');
    box(c, W * .16, H * .26, W * .68, H * .020, '#4a4a44');
    for (var k = 0; k < 3; k++) ell(c, W * (.12 + k * .38), H * .17, W * .03, H * .012, '#8a9a98');
    grime(c, 0, H * .6, W, H * .4, '#141210', .4);
  });
  P('billboard', '破損廣告牌', 3.6, 3.4, function (c, W, H, u, R) {
    box(c, W * .22, H * .52, W * .07, H * .48, '#4a4238');
    box(c, W * .71, H * .52, W * .07, H * .48, '#4a4238');
    box(c, W * .02, H * .04, W * .96, H * .50, '#3e382f');
    c.save(); c.beginPath();
    c.moveTo(W * .05, H * .07); c.lineTo(W * .95, H * .07); c.lineTo(W * .95, H * .40);
    c.lineTo(W * .70, H * .44); c.lineTo(W * .52, H * .34); c.lineTo(W * .30, H * .48); c.lineTo(W * .05, H * .42); c.closePath();
    lg(c, 0, H * .07, W, H * .4, [[0, '#b4441f'], [.55, '#8a3a16'], [1, '#5a2a10']]);
    c.clip();
    K.text(c, 'СЛАВА', W * .42, H * .18, W * .11, al('#e8dcc0', .62));
    K.text(c, 'ТРУДУ', W * .46, H * .30, W * .09, al('#e8dcc0', .42));
    ell(c, W * .80, H * .22, W * .10, H * .09, al('#e8a33d', .35));
    speck(c, 0, 0, W, H * .5, 160, ['#2a1e14', '#d8c8a8'], R, 3);
    c.restore();
    for (var i = 0; i < 5; i++) line(c, W * (.1 + i * .2), H * .07, W * (.1 + i * .2), H * .5, al('#000', .22), 2);
    K.streaks(c, 0, 0, W, H, 12, '#7c2d12', R);
    grime(c, 0, H * .5, W, H * .5, '#141210', .45);
  });
  P('tent', '帳篷', 2.7, 1.85, function (c, W, H, u, R) {
    poly(c, [[W * .02, H], [W * .5, H * .06], [W * .98, H]], '#4a5a3a');
    poly(c, [[W * .02, H], [W * .5, H * .06], [W * .5, H]], al('#000', .18));
    poly(c, [[W * .38, H], [W * .5, H * .30], [W * .62, H]], '#1a1c14');
    line(c, W * .5, H * .06, W * .5, H * .30, al('#2a2e1e', .9), u * .02);
    line(c, W * .5, H * .06, W * .96, H * .96, al('#8a8478', .5), u * .012);
    line(c, W * .5, H * .06, W * .04, H * .96, al('#8a8478', .5), u * .012);
    for (var i = 0; i < 5; i++) line(c, W * (.1 + i * .18), H * (.9 - i * .02), W * (.14 + i * .18), H * .5, al('#000', .12), 2);
    speck(c, 0, H * .4, W, H * .6, 90, ['#2a3418', '#6a7a4a'], R, 3);
    ao(c, 0, 0, W, H);
  });
  P('campfire', '營火餘燼', 1.0, .42, function (c, W, H, u, R) {
    for (var i = 0; i < 9; i++) {
      var a = i / 9 * 6.2832;
      ell(c, W * .5 + Math.cos(a) * W * .34, H * .78 + Math.sin(a) * H * .16, W * .09, H * .12, al('#5a544a', .95));
    }
    for (var k = 0; k < 4; k++) {
      c.save(); c.translate(W * .5, H * .72); c.rotate(-.6 + k * .42);
      box(c, -W * .26, -H * .05, W * .52, H * .10, '#2a2018'); c.restore();
    }
    glow(c, W * .5, H * .70, W * .55, '#ff7a2f', .30);
    ell(c, W * .5, H * .74, W * .16, H * .10, al('#ff5a1f', .55));
  }, { contact: .92, step: true });
  P('water_tower', '水塔', 3.0, 4.4, function (c, W, H, u, R) {
    for (var i = 0; i < 4; i++) {
      var x0 = W * (.16 + i * .22), x1 = W * (.28 + i * .14);
      line(c, x0, H, x1, H * .38, '#4a4238', u * .045);
    }
    for (var k = 1; k < 4; k++) { var y = H * (1 - k * .16); line(c, W * (.16 + k * .03), y, W * (.84 - k * .03), y, al('#4a4238', .8), u * .025); }
    rrect(c, W * .10, H * .06, W * .80, H * .34, W * .06);
    var g = c.createLinearGradient(W * .1, 0, W * .9, 0);
    g.addColorStop(0, '#3a332c'); g.addColorStop(.3, '#6e6252'); g.addColorStop(1, '#2a241e');
    c.fillStyle = g; c.fill();
    poly(c, [[W * .08, H * .08], [W * .5, H * -.02], [W * .92, H * .08]], '#4a4238');
    for (var j = 1; j < 3; j++) line(c, W * .10, H * (.06 + j * .11), W * .90, H * (.06 + j * .11), al('#000', .3), 2);
    K.text(c, 'ВОДА', W * .5, H * .22, W * .10, al('#d8c8a8', .3));
    K.streaks(c, 0, 0, W, H * .45, 12, '#7c2d12', R);
    grime(c, 0, H * .5, W, H * .5, '#0a0806', .4);
  });
  P('fence_gate', '柵門', 2.6, 2.5, function (c, W, H, u, R) {
    K.pipeV(c, W * .02, 0, W * .06, H, '#5a5248');
    K.pipeV(c, W * .92, 0, W * .06, H, '#5a5248');
    K.pipeH(c, 0, H * .06, W, H * .035, '#5a5248');
    K.pipeH(c, 0, H * .92, W, H * .035, '#5a5248');
    c.save(); c.strokeStyle = al('#8a8478', .5); c.lineWidth = Math.max(1, u * .008);
    var s = W / 10;
    for (var k = -10; k <= 20; k++) { c.beginPath(); c.moveTo(k * s, H * .06); c.lineTo(k * s + H * .86, H * .92); c.stroke(); c.beginPath(); c.moveTo(k * s, H * .06); c.lineTo(k * s - H * .86, H * .92); c.stroke(); }
    c.restore();
    box(c, W * .44, H * .40, W * .12, H * .16, '#3e382f');
    K.warnStripes(c, W * .06, H * .70, W * .88, H * .07, '#e8a33d', '#1a1610', W * .08);
    K.streaks(c, 0, 0, W, H, 8, '#7c2d12', R);
  });
  P('stack_small', '小型煙囪', 1.3, 4.4, function (c, W, H, u, R) {
    poly(c, [[W * .22, H], [W * .34, H * .04], [W * .66, H * .04], [W * .78, H]], '#6a4a3a');
    for (var i = 1; i < 9; i++) line(c, W * (.22 + i * .014), H * (1 - i * .107), W * (.78 - i * .014), H * (1 - i * .107), al('#000', .25), 2);
    box(c, W * .30, H * .02, W * .40, H * .03, '#3a2a22');
    K.pipeV(c, W * .74, H * .10, W * .05, H * .88, '#4a4238');
    for (var k = 0; k < 10; k++) box(c, W * .70, H * (.14 + k * .085), W * .13, H * .008, '#5a5248');
    K.streaks(c, 0, 0, W, H, 10, '#7c2d12', R);
    grime(c, 0, 0, W, H, '#0a0806', .5);
  });
  P('tree_pine', '枯松', 2.2, 4.4, function (c, W, H, u, R) {
    box(c, W * .44, H * .30, W * .12, H * .70, '#3a2e22');
    for (var i = 0; i < 7; i++) {
      var y = H * (.12 + i * .11), w = W * (.16 + i * .055);
      poly(c, [[W * .5, y - H * .07], [W * .5 - w, y + H * .05], [W * .5 + w, y + H * .05]], al(i % 2 ? '#2e3a24' : '#3a4630', .95));
    }
    for (var k = 0; k < 6; k++) line(c, W * .5, H * rr(R, .3, .9), W * rr(R, .1, .9), H * rr(R, .25, .8), al('#3a2e22', .8), u * .02);
    ao(c, 0, H * .7, W, H * .3);
  });
  P('hay_bale', '乾草捆', 1.4, 1.1, function (c, W, H, u, R) {
    ell(c, W * .5, H * .55, W * .46, H * .44, '#8a7a44');
    ell(c, W * .5, H * .55, W * .40, H * .38, '#9a8a50');
    for (var i = 0; i < 30; i++) { var a = rr(R, 0, 6.28), r2 = rr(R, .1, .4); line(c, W * .5 + Math.cos(a) * W * r2, H * .55 + Math.sin(a) * H * r2, W * .5 + Math.cos(a) * W * (r2 + .06), H * .55 + Math.sin(a) * H * (r2 + .05), al('#6a5a2a', .5), 1.4); }
    ell(c, W * .36, H * .40, W * .12, H * .07, al('#fff', .07));
    ao(c, 0, 0, W, H);
  }, { contact: .96, step: true });
  ['billboard', 'water_tower', 'pump_shed', 'wall_num', 'poster'].forEach(function (id) { if (A[id]) A[id].noFlip = 1; });
})(typeof globalThis !== 'undefined' ? globalThis : window);
