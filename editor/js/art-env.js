/* ══════════ art-env.js ══════════ */
/* ═══════════════════════════════════════════════════════════════════════════
   STRATA WORLD · 02 · 環境素材：天穹 / 遠景 / 中遠景 / 墙面磚 / 地面磚 / 前景
   全部程序繪製；水平無縫者標 tile:true，單拿出來也是完整個體。
   ═══════════════════════════════════════════════════════════════════════════ */
(function (G) {
  'use strict';
  var K = G.STRATA_KIT, C = G.STRATA_CONST, REG = C.REG;
  var al = K.al, sh = K.sh, mix = K.mix, lg = K.lg, box = K.box, poly = K.poly, ell = K.ell,
    line = K.line, metal = K.metal, grime = K.grime, speck = K.speck, crack = K.crack,
    diag = K.diag, rr = K.rr, ri = K.ri, pick = K.pick, glow = K.glow, rrect = K.rrect;

  var A = {};
  function def(id, o) { o.id = id; A[id] = o; return o; }

  /* ══════════ 天穹：全幅拉伸，永遠補滿 y=0 ══════════ */
  function sky(id, reg, mood) {
    var R = REG[reg];
    def(id, {
      kind: 'sky', pw: 300, ph: 512, name: R.short + '天穹' + (mood || ''),
      draw: function (c, W, H, u, rnd) {
        var st = R.sky;
        lg(c, 0, 0, W, H, [[0, st[0]], [.44, st[1]], [.82, st[2]], [1, st[3]]]);
        /* 高空雲帶 */
        for (var i = 0; i < 16; i++) {
          var y = H * rr(rnd, .04, .70), h = H * rr(rnd, .012, .05), a = rr(rnd, .04, .14);
          var g = c.createLinearGradient(0, y, 0, y + h);
          g.addColorStop(0, al(mix(R.haze, '#ffffff', .3), 0)); g.addColorStop(.5, al(mix(R.haze, '#ffffff', .25), a)); g.addColorStop(1, al(R.haze, 0));
          c.fillStyle = g; c.fillRect(0, y, W, h);
        }
        if (R.sun) { glow(c, W * R.sun.x, H * R.sun.y, H * R.sun.r * 4.0, R.sun.c, .22); ell(c, W * R.sun.x, H * R.sun.y, H * R.sun.r * .55, H * R.sun.r * .55, al(R.sun.c, .55)); }
        /* 地平霧：與地面遠端線接合 */
        lg(c, 0, H * .74, W, H * .26, [[0, al(R.haze, 0)], [1, al(R.haze, .34)]]);
        K.grain(c, W, H, 2200, rnd, .05);
      }
    });
  }
  sky('sky_factory', 'factory'); sky('sky_lab', 'lab'); sky('sky_road', 'road');
  sky('sky_swamp', 'swamp'); sky('sky_core', 'core');

  def('sky_under', {
    kind: 'sky', pw: 300, ph: 512, name: '地下穹頂',
    draw: function (c, W, H, u, rnd) {
      lg(c, 0, 0, W, H, [[0, '#08070a'], [.55, '#12100f'], [1, '#221c17']]);
      for (var i = 0; i < 9; i++) { var y = H * (.06 + i * .085); box(c, 0, y, W, H * .012, al('#000', .35)); box(c, 0, y, W, 1, al('#5a4a38', .18)); }
      K.grain(c, W, H, 2600, rnd, .07);
    }
  });
  def('sky_hall', {
    kind: 'sky', pw: 300, ph: 512, name: '廠房屋頂',
    draw: function (c, W, H, u, rnd) {
      lg(c, 0, 0, W, H, [[0, '#0c0b0c'], [.45, '#1a1714'], [1, '#2e2620']]);
      for (var i = 0; i < 7; i++) {
        var y = H * (.05 + i * .10);
        poly(c, [[0, y], [W, y + H * .012], [W, y + H * .030], [0, y + H * .018]], al('#000', .30));
        line(c, 0, y, W, y + H * .012, al('#7a6448', .16), 1.4);
      }
      K.grain(c, W, H, 2400, rnd, .06);
    }
  });

  /* ══════════ 遠景天際線（p=0.16）：底緣咬地平線，橫向無縫 ══════════ */
  function vista(id, reg, name, hFrac, painter) {
    def(id, {
      kind: 'vista', pw: 1536, ph: 512, hFrac: hFrac, tileM: 46, name: name, tile: true,
      draw: function (c, W, H, u, rnd) { painter(c, W, H, REG[reg], rnd); }
    });
  }
  function silh(R, t) { return mix(R.sky[2], R.pal.soot, t); }
  function bldg(c, x, y, w, h, col, rnd, wins) {
    box(c, x, y - h, w, h, col);
    box(c, x, y - h, w, Math.max(1, h * .012), al('#ffffff', .10));
    if (wins) for (var i = 0; i < wins; i++) {
      var wx = x + w * rr(rnd, .1, .82), wy = y - h * rr(rnd, .12, .9);
      box(c, wx, wy, w * .07, h * .04, al('#ffcf8a', rr(rnd, .05, .3)));
    }
  }
  vista('vista_factory', 'factory', '工廠天際線', .66, function (c, W, H, R, rnd) {
    var far = silh(R, .60), near = silh(R, .80);
    lg(c, 0, H * .55, W, H * .45, [[0, al(R.haze, 0)], [1, al(R.haze, .18)]]);
    for (var i = 0; i < 14; i++) bldg(c, W * (.02 + i * .07), H, W * rr(rnd, .04, .075), H * rr(rnd, .24, .62), far, rnd, 3);
    /* 煙囪 */
    [0.14, 0.42, 0.71].forEach(function (fx, i) {
      var x = W * fx, w = W * .022, h = H * (.72 + i * .08);
      poly(c, [[x, H], [x + w * .28, H - h], [x + w * .72, H - h], [x + w, H]], near);
      box(c, x + w * .2, H - h, w * .6, H * .02, al('#ff8a3c', .25));
      for (var s = 0; s < 5; s++) ell(c, x + w * .5 + s * W * .012, H - h - s * H * .06 - H * .03, W * (.018 + s * .012), H * (.022 + s * .012), al(R.haze, .16 - s * .025));
    });
    /* 煤氣櫃 */
    [0.26, 0.86].forEach(function (fx) {
      var x = W * fx, w = W * .10, h = H * .46;
      rrect(c, x, H - h, w, h, w * .12); c.fillStyle = near; c.fill();
      for (var k = 1; k < 5; k++) line(c, x, H - h + h * k / 5, x + w, H - h + h * k / 5, al('#000', .25), 2);
    });
    /* 龍門吊 */
    [0.55, 0.95].forEach(function (fx) {
      var x = W * fx, w = W * .13, h = H * .60;
      box(c, x, H - h, w, H * .022, near); box(c, x + w * .08, H - h, W * .012, h, near); box(c, x + w * .86, H - h, W * .012, h, near);
      line(c, x + w * .3, H - h, x + w * .3, H - h * .55, near, 2);
    });
    lg(c, 0, H * .74, W, H * .26, [[0, al(R.haze, 0)], [1, al(R.haze, .34)]]);
  });
  vista('vista_lab', 'lab', '園區天際線', .64, function (c, W, H, R, rnd) {
    var far = silh(R, .56), near = silh(R, .76);
    for (var i = 0; i < 12; i++) bldg(c, W * (.03 + i * .082), H, W * rr(rnd, .05, .085), H * rr(rnd, .22, .54), far, rnd, 4);
    [0.20, 0.62].forEach(function (fx) {
      var x = W * fx, w = W * .11, h = H * .74;
      c.beginPath(); c.moveTo(x, H); c.quadraticCurveTo(x + w * .30, H - h * .55, x + w * .16, H - h);
      c.lineTo(x + w * .84, H - h); c.quadraticCurveTo(x + w * .70, H - h * .55, x + w, H); c.closePath();
      c.fillStyle = near; c.fill();
      for (var s = 0; s < 4; s++) ell(c, x + w * .5 + s * W * .008, H - h - s * H * .05 - H * .02, W * (.03 + s * .014), H * (.02 + s * .012), al('#dff3f0', .13 - s * .026));
    });
    ell(c, W * .42, H - H * .26, W * .07, H * .26, near);
    box(c, W * .35, H - H * .26, W * .14, H * .26, near);
    [0.78, 0.90].forEach(function (fx) {
      var x = W * fx, h = H * .82; line(c, x, H, x, H - h, near, 3);
      for (var k = 0; k < 5; k++) line(c, x - W * .012, H - h * (.2 + k * .16), x + W * .012, H - h * (.2 + k * .16), near, 2);
      ell(c, x, H - h, 3, 3, al('#ff4d6d', .8));
    });
    lg(c, 0, H * .74, W, H * .26, [[0, al(R.haze, 0)], [1, al(R.haze, .32)]]);
  });
  vista('vista_road', 'road', '郊野天際線', .56, function (c, W, H, R, rnd) {
    var far = silh(R, .52), near = silh(R, .72);
    c.beginPath(); c.moveTo(0, H);
    for (var x = 0; x <= W; x += W / 24) c.lineTo(x, H - H * (.28 + .13 * Math.sin(x / W * 6.1) + .06 * Math.sin(x / W * 17)));
    c.lineTo(W, H); c.closePath(); c.fillStyle = far; c.fill();
    c.beginPath(); c.moveTo(0, H);
    for (var x2 = 0; x2 <= W; x2 += W / 24) c.lineTo(x2, H - H * (.15 + .08 * Math.sin(x2 / W * 9.3 + 2)));
    c.lineTo(W, H); c.closePath(); c.fillStyle = near; c.fill();
    [0.12, 0.34, 0.58, 0.80].forEach(function (fx) {
      var x = W * fx, h = H * .64, w = W * .028;
      line(c, x, H - H * .12, x, H - H * .12 - h, near, 2.4);
      line(c, x - w, H - H * .12 - h * .72, x + w, H - H * .12 - h * .72, near, 2.4);
      line(c, x - w * .7, H - H * .12 - h * .90, x + w * .7, H - H * .12 - h * .90, near, 2);
      line(c, x - w, H - H * .12 - h * .72, x, H - H * .12 - h, near, 1.6);
      line(c, x + w, H - H * .12 - h * .72, x, H - H * .12 - h, near, 1.6);
    });
    var wx = W * .70, wy = H - H * .22;
    poly(c, [[wx - W * .018, wy], [wx - W * .010, wy - H * .32], [wx + W * .010, wy - H * .32], [wx + W * .018, wy]], near);
    ell(c, wx, wy - H * .36, W * .028, H * .065, near);
    lg(c, 0, H * .72, W, H * .28, [[0, al(R.haze, 0)], [1, al(R.haze, .32)]]);
  });
  vista('vista_swamp', 'swamp', '枯林天際線', .62, function (c, W, H, R, rnd) {
    var far = silh(R, .58), near = silh(R, .78);
    for (var i = 0; i < 46; i++) {
      var x = W * rr(rnd, .01, .99), h = H * rr(rnd, .28, .76), col = i % 3 ? far : near;
      line(c, x, H, x + rr(rnd, -6, 6), H - h, col, rr(rnd, 1.4, 3.4));
      for (var b = 0; b < 3; b++) {
        var by = H - h * rr(rnd, .55, .95);
        line(c, x, by, x + rr(rnd, -18, 18), by - h * rr(rnd, .08, .22), col, 1.4);
      }
    }
    var cx = W * .46;
    box(c, cx - W * .035, H - H * .44, W * .07, H * .44, near);
    poly(c, [[cx - W * .040, H - H * .44], [cx, H - H * .66], [cx + W * .040, H - H * .44]], near);
    line(c, cx, H - H * .66, cx, H - H * .76, near, 2.4);
    line(c, cx - W * .012, H - H * .73, cx + W * .012, H - H * .73, near, 2.4);
    for (var f = 0; f < 5; f++) lg(c, 0, H * (.52 + f * .10), W, H * .07, [[0, al('#cfe0a0', 0)], [.5, al('#cfe0a0', .06)], [1, al('#cfe0a0', 0)]]);
    lg(c, 0, H * .74, W, H * .26, [[0, al(R.haze, 0)], [1, al(R.haze, .34)]]);
  });
  vista('vista_core', 'core', '巨構天際線', .72, function (c, W, H, R, rnd) {
    var far = silh(R, .62), near = silh(R, .84);
    for (var i = 0; i < 10; i++) {
      var x = W * (.02 + i * .10), w = W * rr(rnd, .05, .095), h = H * rr(rnd, .42, .90);
      poly(c, [[x, H], [x + w * .12, H - h], [x + w * .88, H - h], [x + w, H]], i % 2 ? far : near);
      for (var k = 0; k < 6; k++) box(c, x + w * .2, H - h * (.15 + k * .13), w * .6, H * .006, al('#ff7a2f', rr(rnd, .10, .45)));
    }
    glow(c, W * .5, H * 1.0, H * .70, '#ff5a1f', .35);
    glow(c, W * .18, H * 1.0, H * .40, '#ffb03a', .22);
    [0.30, 0.74].forEach(function (fx) {
      var x = W * fx, h = H * .95;
      poly(c, [[x - W * .012, H], [x - W * .006, H - h], [x + W * .006, H - h], [x + W * .012, H]], near);
      glow(c, x, H - h, H * .05, '#ffb03a', .5);
    });
    lg(c, 0, H * .76, W, H * .24, [[0, al(R.haze, 0)], [1, al(R.haze, .30)]]);
  });

  /* ══════════ 中遠景（p=0.38）：窗與開口後的第一層實體 ══════════ */
  function farL(id, reg, name, hFrac, tileM, painter) {
    def(id, {
      kind: 'far', pw: 1280, ph: 448, hFrac: hFrac, tileM: tileM, name: name, tile: true,
      draw: function (c, W, H, u, rnd) { painter(c, W, H, REG[reg], rnd); }
    });
  }
  farL('far_factory', 'factory', '廠區中景', .46, 44, function (c, W, H, R, rnd) {
    var col = mix('#4a4238', R.sky[2], .30), dark = mix(col, '#000', .40);
    [0.06, 0.40, 0.74].forEach(function (fx) {
      var x = W * fx, w = W * .20, h = H * .86;
      rrect(c, x, H - h, w, h, w * .06); c.fillStyle = col; c.fill();
      ell(c, x + w / 2, H - h, w / 2, h * .07, mix(col, '#fff', .12));
      for (var k = 1; k < 4; k++) line(c, x, H - h + h * k / 4, x + w, H - h + h * k / 4, al('#000', .22), 2);
      box(c, x + w * .82, H - h, w * .05, h, al('#000', .18));
      line(c, x + w * .1, H - h * .9, x + w * .1, H, al('#000', .2), 3);
    });
    box(c, 0, H - H * .30, W, H * .30, dark);
    for (var i = 0; i < 9; i++) box(c, W * (.02 + i * .11), H - H * .30, W * .07, H * .04, mix(dark, '#fff', .07));
    lg(c, 0, H * .62, W, H * .38, [[0, al(R.haze, 0)], [1, al(R.haze, .22)]]);
  });
  farL('far_lab', 'lab', '園區中景', .44, 42, function (c, W, H, R, rnd) {
    var col = mix('#3e4a50', R.sky[2], .30);
    for (var i = 0; i < 5; i++) {
      var x = W * (.03 + i * .20), w = W * .16, h = H * rr(rnd, .52, .88);
      box(c, x, H - h, w, h, col);
      for (var r2 = 0; r2 < 5; r2++) for (var q = 0; q < 4; q++)
        box(c, x + w * (.10 + q * .22), H - h + h * (.10 + r2 * .17), w * .13, h * .08, al('#0b1416', .55));
    }
    box(c, 0, H - H * .16, W, H * .16, mix(col, '#000', .45));
    for (var t = 0; t < 14; t++) { var tx = W * (.02 + t * .072); ell(c, tx, H - H * .18, W * .022, H * .10, mix(R.pal.deep, '#000', .2)); }
    lg(c, 0, H * .66, W, H * .34, [[0, al(R.haze, 0)], [1, al(R.haze, .22)]]);
  });
  farL('far_road', 'road', '路側中景', .48, 46, function (c, W, H, R, rnd) {
    var col = mix('#2e3a24', R.sky[2], .20);
    /* 林相：叢聚而非均勻撒點，遠近三層明度分離 */
    var clumps = [.05, .19, .33, .48, .63, .78, .92];
    for (var ci = 0; ci < clumps.length; ci++) {
      var n = 4 + Math.floor(rnd() * 4);
      for (var k = 0; k < n; k++) {
        var depth = rnd();
        var x = W * (clumps[ci] + rr(rnd, -.045, .045));
        var h = H * rr(rnd, .34, .96) * (.72 + depth * .34);
        var cw = W * rr(rnd, .012, .028) * (.8 + depth * .5);
        var tc = mix(mix(col, '#1e2418', rr(rnd, .05, .45)), R.sky[2], (1 - depth) * .30);
        line(c, x, H - h * .30, x, H, mix(tc, '#000', .5), Math.max(1.5, cw * .24));
        if (rnd() < .52) {
          for (var t2 = 0; t2 < 4; t2++) {
            var ty = H - h * (.18 + t2 * .21), tw = cw * (1.65 - t2 * .34);
            poly(c, [[x, ty - h * .25], [x - tw, ty], [x + tw, ty]], tc);
          }
        } else {
          ell(c, x, H - h * .64, cw * 1.6, h * .34, tc);
          ell(c, x - cw * .9, H - h * .48, cw * 1.05, h * .23, tc);
          ell(c, x + cw * 1.0, H - h * .53, cw * .95, h * .21, tc);
        }
      }
    }
    /* 路側護欄：橫向連續，強化「這是一條路」 */
    var gy = H - H * .085;
    box(c, 0, gy, W, Math.max(1.5, H * .012), mix('#6a6660', R.sky[2], .35));
    for (var gp = 0; gp < 26; gp++) box(c, W * (gp / 26 + .01), gy, Math.max(1, W * .0035), H * .085, mix('#4c4c48', R.sky[2], .3));
    var bx = W * .58; box(c, bx, H - H * .30, W * .11, H * .30, mix(R.pal.rust, col, .55));
    poly(c, [[bx - W * .008, H - H * .30], [bx + W * .055, H - H * .42], [bx + W * .118, H - H * .30]], mix(col, '#000', .45));
    box(c, bx + W * .04, H - H * .17, W * .032, H * .17, al('#000', .5));
    lg(c, 0, H * .58, W, H * .42, [[0, al(R.haze, 0)], [1, al(R.haze, .26)]]);
  });
  farL('far_swamp', 'swamp', '近林中景', .56, 40, function (c, W, H, R, rnd) {
    var col = mix('#2e3a24', R.sky[2], .22);
    for (var i = 0; i < 16; i++) {
      var x = W * rr(rnd, .01, .99), h = H * rr(rnd, .55, 1.0), lw = rr(rnd, 3, 8);
      line(c, x, H, x + rr(rnd, -14, 14), H - h, col, lw);
      for (var b = 0; b < 4; b++) {
        var by = H - h * rr(rnd, .45, .95), dx = rr(rnd, -40, 40);
        line(c, x, by, x + dx, by - h * rr(rnd, .1, .25), col, lw * .5);
      }
    }
    lg(c, 0, H * .6, W, H * .4, [[0, al('#cfe0a0', 0)], [1, al('#cfe0a0', .18)]]);
  });
  farL('far_core', 'core', '鋼構中景', .54, 44, function (c, W, H, R, rnd) {
    var col = mix('#3a2e2e', R.sky[2], .24);
    for (var i = 0; i < 7; i++) {
      var x = W * (.02 + i * .14), w = W * .10, h = H * rr(rnd, .6, 1.0);
      box(c, x, H - h, w, h, col);
      for (var k = 0; k < 7; k++) box(c, x, H - h + h * k / 7, w, H * .008, al('#000', .3));
      box(c, x + w * .3, H - h * .5, w * .4, h * .06, al('#ff5a1f', .55));
    }
    glow(c, W * .35, H, H * .55, '#ff5a1f', .30);
    lg(c, 0, H * .66, W, H * .34, [[0, al(R.haze, 0)], [1, al(R.haze, .22)]]);
  });
  farL('far_rock', 'core', '岩盤中景', .50, 18, function (c, W, H, R, rnd) {
    lg(c, 0, 0, W, H, [[0, '#191512'], [.6, '#241d18'], [1, '#120e0b']]);
    for (var i = 0; i < 40; i++) {
      var x = W * rnd(), y = H * rnd(), w = W * rr(rnd, .03, .12), h = H * rr(rnd, .04, .16);
      poly(c, [[x, y], [x + w, y + h * .2], [x + w * .8, y + h], [x - w * .1, y + h * .7]], al(rnd() < .5 ? '#3a2f26' : '#0d0a08', rr(rnd, .2, .5)));
    }
    K.grain(c, W, H, 3000, rnd, .10);
  });
  farL('far_room', 'lab', '室內纵深', .52, 16, function (c, W, H, R, rnd) {
    lg(c, 0, 0, W, H, [[0, '#101617'], [.55, '#1b2426'], [1, '#0c1112']]);
    for (var i = 0; i < 6; i++) {
      var x = W * (.04 + i * .16), w = W * .11, h = H * .62;
      box(c, x, H - h, w, h, al('#2c3a3c', .9));
      for (var k = 1; k < 4; k++) box(c, x, H - h + h * k / 4, w, H * .012, al('#000', .5));
    }
    box(c, W * .2, H * .12, W * .18, H * .03, al('#bff2ea', .35));
    box(c, W * .62, H * .12, W * .18, H * .03, al('#bff2ea', .22));
    glow(c, W * .29, H * .16, H * .3, '#7fe3d4', .12);
  });

  /* ══════════ 垂直墙面磚（水平無縫，由底部裁切使用） ══════════ */
  function wall(id, name, wM, hM, base, painter) {
    def(id, { kind: 'tile', w: wM, h: hM, name: name, tile: true, base: base, draw: painter });
  }
  wall('wall_corrugated', '鏽蝕浪板牆', 2.0, 4.4, '#5b5147', function (c, W, H, u, R) {
    metal(c, 0, 0, W, H, '#5b5147', R, { tile: true, ribs: true, ribStep: W / 8, streak: false });
    for (var i = 0; i < 3; i++) { var y = H * (.18 + i * .30); box(c, 0, y, W, H * .012, al('#000', .30)); box(c, 0, y + H * .012, W, 1.5, al('#fff', .07)); }
    K.streaks(c, 0, 0, W, H, 14, '#8a3a12', R);
    speck(c, 0, H * .4, W, H * .6, 260, ['#7c2d12', '#c2410c', '#2a2118'], R, 3);
    grime(c, 0, 0, W, H, '#100c08', .55);
    K.grain(c, W, H, 1600, R, .07);
  });
  wall('wall_concrete', '污漬混凝土牆', 2.4, 4.4, '#6a6258', function (c, W, H, u, R) {
    metal(c, 0, 0, W, H, '#6a6258', R, { tile: true, streak: false });
    for (var i = 1; i < 4; i++) line(c, 0, H * i / 4, W, H * i / 4, al('#000', .22), 2);
    for (var j = 0; j < 8; j++) { var bx = W * rr(R, .08, .92), by = H * rr(R, .06, .94); ell(c, bx, by, u * .022, u * .022, al('#3a332c', .7)); ell(c, bx - 1, by - 1, u * .012, u * .012, al('#8a8074', .5)); }
    for (var k = 0; k < 4; k++) crack(c, W * R(), H * R(), H * .22, rr(R, 1, 2.4), 1.6, al('#241d16', .6), R, 1);
    K.streaks(c, 0, 0, W, H, 12, '#3a3226', R);
    grime(c, 0, 0, W, H, '#141009', .6);
    K.grain(c, W, H, 2400, R, .08);
  });
  wall('wall_brick', '工業磚牆', 2.0, 4.4, '#6b4a3a', function (c, W, H, u, R) {
    box(c, 0, 0, W, H, '#4a3a30');
    var bh = H / 22, bw = W / 5;
    for (var r2 = 0; r2 < 22; r2++) for (var q = -1; q < 6; q++) {
      var off = (r2 % 2) * bw / 2, x = q * bw + off, y = r2 * bh;
      var col = mix('#6b4a3a', R() < .3 ? '#3a2a22' : '#8a6244', R() * .7);
      box(c, x + 1, y + 1, bw - 2, bh - 2, col);
      box(c, x + 1, y + 1, bw - 2, 1.2, al('#fff', .06));
    }
    K.streaks(c, 0, 0, W, H, 10, '#241a12', R);
    speck(c, 0, 0, W, H, 200, ['#2a1e16', '#8a7a5a'], R, 3);
    grime(c, 0, 0, W, H, '#0e0a06', .62);
    K.grain(c, W, H, 2000, R, .08);
  });
  wall('wall_lab', '實驗室瓷磚牆', 2.0, 4.4, '#8d9a99', function (c, W, H, u, R) {
    box(c, 0, 0, W, H, '#5d6b6a');
    var th = H / 16, tw = W / 8;
    for (var r2 = 0; r2 < 16; r2++) for (var q = 0; q < 8; q++) {
      var x = q * tw, y = r2 * th, t = R();
      var col = t < .12 ? '#6f8079' : mix('#a8b6b2', '#cfe0da', t * .8);
      box(c, x + 1, y + 1, tw - 2, th - 2, col);
      box(c, x + 1, y + 1, tw - 2, 1.4, al('#fff', .18));
      if (t < .06) crack(c, x + tw * .5, y + th * .5, tw, rr(R, 0, 6), 1, al('#3a4644', .8), R, 0);
    }
    box(c, 0, H * .62, W, H * .022, al('#3f7f78', .5));
    K.streaks(c, 0, H * .3, W, H * .7, 12, '#4a5a3a', R);
    speck(c, 0, H * .55, W, H * .45, 220, ['#5a6a4a', '#2a3430'], R, 3);
    grime(c, 0, 0, W, H, '#0b1416', .62);
    K.grain(c, W, H, 1800, R, .06);
  });
  wall('wall_pipe', '管線壁', 2.4, 4.4, '#4a4239', function (c, W, H, u, R) {
    metal(c, 0, 0, W, H, '#3e382f', R, { tile: true, streak: false });
    var ys = [.14, .26, .40, .70, .82];
    ys.forEach(function (fy, i) {
      var r2 = u * (.055 + (i % 3) * .022);
      K.pipeH(c, 0, H * fy, W, r2, i % 2 ? '#6a5a44' : '#5a5a52');
      box(c, W * .46, H * fy - r2 * 1.4, W * .08, r2 * 2.8, al('#2a241c', .9));
    });
    for (var k = 0; k < 3; k++) { var x = W * (.12 + k * .34); K.pipeV(c, x, H * .10, u * .07, H * .80, '#55503f'); }
    box(c, 0, H * .52, W, H * .05, al('#1a1610', .8));
    for (var w2 = 0; w2 < 5; w2++) line(c, 0, H * (.53 + w2 * .008), W, H * (.535 + w2 * .008), al(['#c2410c', '#3fd0e8', '#b6f24a', '#e8a33d', '#ff4d9d'][w2], .35), 2);
    grime(c, 0, 0, W, H, '#0c0a06', .6);
    K.grain(c, W, H, 1600, R, .07);
  });
  wall('wall_rock', '隧道襯砌', 2.4, 4.4, '#3f382f', function (c, W, H, u, R) {
    lg(c, 0, 0, W, H, [[0, '#4a4238'], [.5, '#3a332b'], [1, '#241f19']]);
    for (var i = 0; i < 46; i++) {
      var x = W * R(), y = H * R(), w = W * rr(R, .05, .2), h = H * rr(R, .02, .07);
      poly(c, [[x, y], [x + w, y + h * .3], [x + w * .85, y + h], [x - w * .05, y + h * .6]], al(R() < .5 ? '#57493c' : '#1c1712', rr(R, .25, .6)));
    }
    for (var a = 0; a < 3; a++) { var ay = H * (.2 + a * .3); box(c, 0, ay, W, H * .022, al('#2a241c', .8)); for (var b = 0; b < 5; b++) ell(c, W * (.1 + b * .2), ay + H * .011, u * .02, u * .02, al('#6a5a44', .6)); }
    K.streaks(c, 0, 0, W, H, 16, '#2a3a2a', R);
    grime(c, 0, 0, W, H, '#080604', .68);
    K.grain(c, W, H, 3200, R, .11);
  });
  wall('wall_core', '核心鋼壁', 2.0, 4.4, '#3a3238', function (c, W, H, u, R) {
    metal(c, 0, 0, W, H, '#3a3238', R, { tile: true, hbands: true, hStep: H / 6, streak: false });
    for (var i = 0; i < 6; i++) {
      var y = H * (i / 6 + .04);
      box(c, W * .1, y, W * .8, H * .006, al('#ff5a1f', rr(R, .25, .7)));
      glow(c, W * .5, y, W * .5, '#ff5a1f', .07);
    }
    for (var k = 0; k < 4; k++) { var x = W * (.08 + k * .28); box(c, x, 0, W * .035, H, al('#241e22', .9)); box(c, x, 0, W * .008, H, al('#6a5a5a', .3)); }
    K.streaks(c, 0, 0, W, H, 12, '#7a1f0e', R);
    grime(c, 0, 0, W, H, '#0a0506', .6);
    K.grain(c, W, H, 2000, R, .08);
  });
  wall('wall_moss', '苔蘚混凝土', 2.4, 4.4, '#4e5238', function (c, W, H, u, R) {
    metal(c, 0, 0, W, H, '#5a5a44', R, { tile: true, streak: false });
    for (var i = 1; i < 4; i++) line(c, 0, H * i / 4, W, H * i / 4, al('#000', .25), 2);
    for (var m = 0; m < 120; m++) {
      var x = W * R(), y = H * rr(R, .25, 1), r2 = u * rr(R, .02, .09);
      ell(c, x, y, r2, r2 * .6, al(pick(R, ['#4a6a2a', '#6a8a3a', '#2a3a1a', '#b6f24a']), rr(R, .08, .35)));
    }
    K.streaks(c, 0, 0, W, H, 14, '#2a3a1a', R);
    grime(c, 0, 0, W, H, '#0a0e06', .66);
    K.grain(c, W, H, 2600, R, .09);
  });
  wall('wall_wood', '農舍木板牆', 2.0, 4.4, '#4e3c28', function (c, W, H, u, R) {
    var pw = W / 7;
    for (var i = 0; i < 7; i++) {
      var col = mix('#4e3c28', R() < .4 ? '#2a1f14' : '#6a5438', R() * .8);
      lg(c, i * pw, 0, pw, H, [[0, sh(col, .12)], [.5, col], [1, sh(col, -.3)]]);
      line(c, i * pw, 0, i * pw, H, al('#000', .4), 2);
      for (var g = 0; g < 6; g++) line(c, i * pw + pw * rr(R, .1, .9), 0, i * pw + pw * rr(R, .1, .9), H, al('#2a1e14', .18), 1);
    }
    box(c, 0, H * .30, W, H * .03, al('#3a2c1e', .8));
    box(c, 0, H * .72, W, H * .03, al('#3a2c1e', .8));
    grime(c, 0, 0, W, H, '#0e0a06', .6);
    K.grain(c, W, H, 2000, R, .09);
  });
  wall('wall_container', '貨櫃側板', 2.4, 2.6, '#7a4a2a', function (c, W, H, u, R) {
    metal(c, 0, 0, W, H, '#8a4a24', R, { tile: true, ribs: true, ribStep: W / 6, streak: false });
    box(c, 0, 0, W, H * .06, al('#5a2e14', .9)); box(c, 0, H * .94, W, H * .06, al('#5a2e14', .9));
    K.streaks(c, 0, 0, W, H, 12, '#6a2a10', R);
    K.text(c, 'СКС-7', W * .5, H * .30, u * .22, al('#d8c8a8', .35));
    grime(c, 0, 0, W, H, '#140a06', .5);
    K.grain(c, W, H, 1400, R, .08);
  });
  wall('wall_shutter', '捲門', 2.4, 3.4, '#5a5248', function (c, W, H, u, R) {
    metal(c, 0, 0, W, H, '#5a5248', R, { tile: true, streak: false });
    for (var i = 0; i < 26; i++) {
      var y = H * i / 26;
      lg(c, 0, y, W, H / 26, [[0, al('#fff', .10)], [.45, al('#fff', .02)], [.55, al('#000', .22)], [1, al('#000', .05)]]);
    }
    K.streaks(c, 0, 0, W, H, 14, '#7c2d12', R);
    grime(c, 0, 0, W, H, '#100c08', .55);
    K.grain(c, W, H, 1400, R, .07);
  });
  /* 鐵絲網：透明，後面看得到遠景 */
  def('wall_fence', {
    kind: 'tile', w: 2.0, h: 2.4, name: '鐵絲網片', tile: true, alpha: true,
    draw: function (c, W, H, u, R) {
      c.save(); c.strokeStyle = al('#8a8478', .55); c.lineWidth = Math.max(1, u * .008);
      var s = W / 8;
      for (var k = -8; k <= 16; k++) { c.beginPath(); c.moveTo(k * s, 0); c.lineTo(k * s + H, H); c.stroke(); c.beginPath(); c.moveTo(k * s, 0); c.lineTo(k * s - H, H); c.stroke(); }
      c.restore();
      K.pipeV(c, W * .02, 0, u * .07, H, '#6a6258');
      K.pipeH(c, 0, u * .05, W, u * .035, '#6a6258');
      for (var b = 0; b < 5; b++) { var x = W * rr(R, .1, .9), y = H * rr(R, .2, .9); ell(c, x, y, u * .05, u * .03, al('#7c2d12', .35)); }
    }
  });

  /* ══════════ 地面磚：2×2m 正方、雙軸無縫、紋理向右斜 45° ══════════ */
  function ground(id, name, base, painter) {
    def(id, { kind: 'ground', w: 2, h: 2, name: name, tile: true, base: base, draw: painter });
  }
  ground('gnd_concrete', '碎裂混凝土', '#4a4238', function (c, W, H, u, R) {
    box(c, 0, 0, W, H, '#4a4238');
    speck(c, 0, 0, W, H, 900, ['#5a5248', '#3a332c', '#6a6258'], R, 3);
    diag(c, W, W / 2, '#241d16', Math.max(2, u * .022), .75);
    diag(c, W, W / 2, '#6a6258', Math.max(1, u * .008), .22);
    for (var i = 0; i < 5; i++) crack(c, W * R(), H * R(), W * .35, rr(R, 0, 6.28), 1.6, al('#1c1610', .55), R, 1);
    for (var s = 0; s < 6; s++) ell(c, W * R(), H * R(), W * rr(R, .04, .13), H * rr(R, .03, .10), al('#2a2318', rr(R, .1, .3)));
    K.grain(c, W, H, 2600, R, .10);
  });
  ground('gnd_asphalt', '破裂柏油', '#3e3d39', function (c, W, H, u, R) {
    box(c, 0, 0, W, H, '#3e3d39');
    speck(c, 0, 0, W, H, 1500, ['#504f49', '#2e2d27', '#605e54'], R, 2.6);
    diag(c, W, W / 3, '#1a1916', Math.max(2, u * .02), .55);
    diag(c, W, W / 3, '#4a4842', Math.max(1, u * .006), .20);
    for (var i = 0; i < 7; i++) crack(c, W * R(), H * R(), W * .4, rr(R, -.9, .9) + .78, 2, al('#141310', .7), R, 1);
    c.save(); c.globalAlpha = .35; diag(c, W, W / 1.5, '#141310', Math.max(3, u * .05), .5); c.restore();
    K.grain(c, W, H, 3000, R, .11);
  });
  ground('gnd_grate', '鋼格柵', '#3e3a34', function (c, W, H, u, R) {
    box(c, 0, 0, W, H, '#22201c');
    c.save(); c.strokeStyle = '#5a544a'; c.lineWidth = Math.max(2, u * .028);
    var s = W / 6;
    for (var k = -6; k <= 12; k++) { c.beginPath(); c.moveTo(k * s, 0); c.lineTo(k * s + H, H); c.stroke(); }
    c.strokeStyle = '#4a443c'; c.lineWidth = Math.max(1.5, u * .018);
    for (var j = -6; j <= 12; j++) { c.beginPath(); c.moveTo(j * s, 0); c.lineTo(j * s - H, H); c.stroke(); }
    c.restore();
    speck(c, 0, 0, W, H, 400, ['#7c2d12', '#141210'], R, 3);
    K.grain(c, W, H, 1600, R, .09);
  });
  ground('gnd_labtile', '環氧地磚', '#6a7472', function (c, W, H, u, R) {
    box(c, 0, 0, W, H, '#4a5452');
    var s = W / 4;
    c.save(); c.translate(W / 2, H / 2); c.rotate(Math.PI / 4); c.translate(-W / 2, -H / 2);
    for (var r2 = -4; r2 < 9; r2++) for (var q = -4; q < 9; q++) {
      var t = ((r2 + q) & 1) ? '#7a8886' : '#66736f';
      box(c, q * s + 1.5, r2 * s + 1.5, s - 3, s - 3, t);
      box(c, q * s + 1.5, r2 * s + 1.5, s - 3, 1.5, al('#fff', .10));
    }
    c.restore();
    speck(c, 0, 0, W, H, 500, ['#3a4644', '#8a9a94', '#4a5a3a'], R, 3);
    for (var i = 0; i < 4; i++) crack(c, W * R(), H * R(), W * .25, rr(R, 0, 6.28), 1.4, al('#2a3432', .6), R, 0);
    K.grain(c, W, H, 1800, R, .07);
  });
  ground('gnd_dirt', '車轍土路', '#4a3e2e', function (c, W, H, u, R) {
    box(c, 0, 0, W, H, '#4a3e2e');
    speck(c, 0, 0, W, H, 1400, ['#5a4c38', '#3a3024', '#6a5a42'], R, 3.4);
    c.save(); c.globalAlpha = .5; diag(c, W, W / 2.5, '#2e2519', Math.max(4, u * .07), .6); c.restore();
    diag(c, W, W / 2.5, '#6a5a42', Math.max(1, u * .01), .22);
    for (var i = 0; i < 30; i++) ell(c, W * R(), H * R(), u * rr(R, .01, .04), u * rr(R, .008, .03), al(pick(R, ['#6a6258', '#2a2318']), rr(R, .2, .6)));
    K.grain(c, W, H, 2800, R, .11);
  });
  ground('gnd_mud', '腐水泥濘', '#33351f', function (c, W, H, u, R) {
    box(c, 0, 0, W, H, '#33351f');
    speck(c, 0, 0, W, H, 1100, ['#44462a', '#22240f', '#5a5c34'], R, 3.6);
    c.save(); c.globalAlpha = .45; diag(c, W, W / 2, '#1a1c0c', Math.max(4, u * .06), .6); c.restore();
    for (var i = 0; i < 10; i++) {
      var x = W * R(), y = H * R(), rx = W * rr(R, .06, .2);
      ell(c, x, y, rx, rx * .7, al('#2a3a2a', .55));
      ell(c, x - rx * .2, y - rx * .2, rx * .5, rx * .3, al('#b6f24a', .10));
    }
    K.grain(c, W, H, 2600, R, .12);
  });
  ground('gnd_gravel', '碎石道肩', '#4c4842', function (c, W, H, u, R) {
    box(c, 0, 0, W, H, '#3c3833');
    for (var i = 0; i < 700; i++) {
      var x = W * R(), y = H * R(), r2 = u * rr(R, .012, .045);
      ell(c, x, y, r2, r2 * .8, al(pick(R, ['#6a645a', '#57514a', '#7a746a', '#2e2a26']), rr(R, .5, .95)));
      ell(c, x - r2 * .25, y - r2 * .25, r2 * .4, r2 * .3, al('#9a948a', .25));
    }
    c.save(); c.globalAlpha = .25; diag(c, W, W / 2, '#241f1a', Math.max(3, u * .05), .6); c.restore();
    K.grain(c, W, H, 2000, R, .10);
  });
  ground('gnd_steel', '菱形鋼板', '#4a4640', function (c, W, H, u, R) {
    box(c, 0, 0, W, H, '#4a4640');
    var s = W / 4;
    for (var r2 = 0; r2 < 4; r2++) for (var q = 0; q < 4; q++) {
      var x = q * s + s * .5 + ((r2 & 1) ? s * .5 : 0), y = r2 * s + s * .5;
      c.save(); c.translate(x % W, y); c.rotate(Math.PI / 4);
      box(c, -s * .30, -s * .09, s * .60, s * .18, '#6a645a');
      box(c, -s * .30, -s * .09, s * .60, s * .05, '#8a8478');
      box(c, -s * .30, s * .04, s * .60, s * .05, '#2a2620');
      c.restore();
    }
    speck(c, 0, 0, W, H, 400, ['#7c2d12', '#22201c'], R, 3);
    K.grain(c, W, H, 1600, R, .08);
  });
  ground('gnd_ballast', '道砟枕木', '#464038', function (c, W, H, u, R) {
    box(c, 0, 0, W, H, '#3a352e');
    for (var i = 0; i < 800; i++) {
      var x = W * R(), y = H * R(), r2 = u * rr(R, .014, .05);
      ell(c, x, y, r2, r2 * .8, al(pick(R, ['#5c564c', '#46403a', '#6e6659', '#2a2620']), rr(R, .5, .95)));
    }
    c.save(); c.globalAlpha = .5; diag(c, W, W / 2, '#2a241c', Math.max(5, u * .09), .7); c.restore();
    K.grain(c, W, H, 2200, R, .11);
  });
  ground('gnd_slag', '熔渣硬殼', '#302624', function (c, W, H, u, R) {
    box(c, 0, 0, W, H, '#302624');
    for (var i = 0; i < 60; i++) {
      var x = W * R(), y = H * R(), w = W * rr(R, .04, .16), h = H * rr(R, .03, .12);
      poly(c, [[x, y], [x + w, y + h * .3], [x + w * .8, y + h], [x - w * .1, y + h * .6]], al(pick(R, ['#463a36', '#1c1614', '#5a4a44']), rr(R, .4, .85)));
    }
    c.save(); c.globalAlpha = .55; diag(c, W, W / 2, '#ff5a1f', Math.max(1.5, u * .012), .30); c.restore();
    for (var g = 0; g < 8; g++) glow(c, W * R(), H * R(), W * .09, '#ff5a1f', .16);
    K.grain(c, W, H, 2600, R, .12);
  });
  ground('gnd_wood', '木地板', '#5a4630', function (c, W, H, u, R) {
    box(c, 0, 0, W, H, '#4a3826');
    c.save(); c.translate(W / 2, H / 2); c.rotate(Math.PI / 4); c.translate(-W / 2, -H / 2);
    var ph = H / 5;
    for (var i = -5; i < 11; i++) {
      var col = mix('#5a4630', R() < .4 ? '#33261a' : '#7a6244', R() * .8);
      box(c, -W, i * ph + 1, W * 3, ph - 2, col);
      for (var g = 0; g < 5; g++) line(c, -W, i * ph + ph * rr(R, .1, .9), W * 2, i * ph + ph * rr(R, .1, .9), al('#2a1e14', .2), 1);
    }
    c.restore();
    grime(c, 0, 0, W, H, '#140e08', .3);
    K.grain(c, W, H, 2000, R, .09);
  });
  ground('gnd_water', '淺水浮渣', '#2a3a2e', function (c, W, H, u, R) {
    box(c, 0, 0, W, H, '#2a3a2e');
    lg(c, 0, 0, W, H, [[0, al('#4a6a4a', .4)], [1, al('#1a2418', .5)]]);
    for (var i = 0; i < 16; i++) {
      var y = H * R(); c.save(); c.globalAlpha = .25;
      diag(c, W, W / 3, '#9ac07a', Math.max(1, u * .008), .3); c.restore();
    }
    for (var f = 0; f < 26; f++) ell(c, W * R(), H * R(), u * rr(R, .02, .07), u * rr(R, .01, .04), al(pick(R, ['#6a8a3a', '#b6f24a', '#3a4a2a']), rr(R, .15, .45)));
    K.grain(c, W, H, 1800, R, .09);
  });

  /* ══════════ 前景：貼視窗下緣 + 自然裁切（底部延伸出畫面） ══════════ */
  function fore(id, name, wM, hM, painter, opts) {
    var d = { kind: 'fore', w: wM, h: hM, name: name, fore: true, draw: painter };
    if (opts) for (var k in opts) d[k] = opts[k];
    def(id, d);
  }
  /* 堆體輪廓：左右端點收束到接地面，不是一張硬裁切的長條。 */
  function mound(c, W, H, R, top, fill) {
    var n = 24, x0 = W * .01, ww = W * .98;
    c.beginPath(); c.moveTo(x0, H);
    for (var i = 0; i <= n; i++) {
      var t = i / n, envelope = Math.pow(Math.sin(Math.PI * t), .62);
      var y = H - H * top * envelope * (.88 + R() * .16);
      c.lineTo(x0 + ww * t, y);
    }
    c.lineTo(x0 + ww, H); c.closePath(); c.fillStyle = fill; c.fill();
  }
  fore('fore_rubble', '前景瓦礫堆', 3.0, .38, function (c, W, H, u, R) {
    var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#77736a'); g.addColorStop(.38, '#4c4941'); g.addColorStop(1, '#171613');
    mound(c, W, H, R, .88, g); c.save(); c.clip();
    for (var k = 0; k < 560; k++) {
      var x2 = W * R(), y2 = H * rr(R, .12, 1), w2 = W * rr(R, .0035, .021), h2 = w2 * rr(R, .32, .95);
      poly(c, [[x2, y2], [x2 + w2 * rr(R, .65, 1), y2 + h2 * .18], [x2 + w2 * .72, y2 + h2], [x2 - w2 * .16, y2 + h2 * .62]], al(pick(R, ['#a29b8b', '#736e63', '#4b4841', '#b0a694', '#5c5750']), rr(R, .48, .96)));
      if (R() < .48) line(c, x2, y2, x2 + w2 * .82, y2 + h2 * .18, al('#e4dcc9', rr(R, .12, .32)), rr(R, .45, 1));
    }
    speck(c, 0, H * .12, W, H * .88, 950, ['#c5bcaa', '#272622', '#777269'], R, 1.15);
    c.restore(); K.surface(c, W, H, R, { rust: 0, grain: .46 });
  }, { pile: true, overlapM: .55 });
  fore('fore_grass', '前景枯草', 2.2, .34, function (c, W, H, u, R) {
    for (var i = 0; i < 420; i++) {
      var x = W * rr(R, .025, .975), h = H * rr(R, .26, 1.0), bend = rr(R, -.42, .42) * W * .08;
      c.strokeStyle = al(pick(R, ['#504a36', '#615b43', '#35372a', '#77705a', '#403d30']), rr(R, .42, .90));
      c.lineWidth = rr(R, .40, 1.45); c.beginPath(); c.moveTo(x, H);
      c.quadraticCurveTo(x + bend * .35, H - h * .58, x + bend, H - h); c.stroke();
      if (R() < .16) line(c, x + bend * .35, H - h * .58, x + bend * .65 - rr(R, 1, 4), H - h * .72, al('#8b8268', .32), .55);
    }
  }, { pile: true, overlapM: .35 });
  fore('fore_pipe', '前景法蘭管段', 4.0, .34, function (c, W, H, u, R) {
    /* 完整重畫，不沿用舊素材貼片。所有表面由同一個水平圓管的三維側視投影生成：
       相機位於軸向右側，右端內壁可見；左端背面只留實體弧邊，不出現展示用孔洞。
       左右軸心投影為 14、626，重複節距 612，次段左端精確覆合前段右端。 */
    var S = W / 640, SY = H / 54, yaw = Math.PI / 6, cy = Math.cos(yaw), ty = Math.tan(yaw);
    var tris = [], light = [.45 / 1.0, .45 / 1.0, .76 / 1.0];
    function hash(a, b, c0) { var q = Math.sin(a * 12.9898 + b * 78.233 + c0 * 37.719) * 43758.5453; return q - Math.floor(q); }
    function V(a, r, th) {
      var co = Math.cos(th);
      return { x: a - r * .5 * co, z: r * Math.sin(th), d: a * ty + r * cy * co };
    }
    function P(v) { return [v.x * S, 27 * SY - v.z * SY]; }
    function color(base, n) {
      var dot = Math.max(0, n[0] * light[0] + n[1] * light[1] + n[2] * light[2]);
      var q = .43 + .67 * dot;
      return 'rgb(' + base.map(function (v) { return Math.max(0, Math.min(255, Math.round(v * q))); }).join(',') + ')';
    }
    function tri(a, b, d, col) { tris.push({ p: [P(a), P(b), P(d)], d: (a.d + b.d + d.d) / 3, c: col }); }
    function tube(a, b, r, base, inner, rust) {
      var na = Math.max(1, Math.ceil((b - a) / 24)), n = 72;
      for (var j = 0; j < na; j++) {
        var a0 = a + (b - a) * j / na, a1 = a + (b - a) * (j + 1) / na;
        for (var i = 0; i < n; i++) {
          var t0 = i * Math.PI * 2 / n, t1 = (i + 1) * Math.PI * 2 / n, tm = (t0 + t1) * .5;
          var sg = inner ? -1 : 1, norm = [0, sg * Math.cos(tm), sg * Math.sin(tm)];
          var col = color(base, norm, i * 91 + j * 17 + (inner ? 500 : 0), rust);
          var v00 = V(a0, r, t0), v01 = V(a0, r, t1), v10 = V(a1, r, t0), v11 = V(a1, r, t1);
          tri(v00, v10, v11, col); tri(v00, v11, v01, col);
        }
      }
    }
    function ring(a, ro, ri, base, dir, seed) {
      var n = 96;
      for (var i = 0; i < n; i++) {
        var t0 = i * Math.PI * 2 / n, t1 = (i + 1) * Math.PI * 2 / n;
        var col = color(base, [dir, 0, 0], seed + i, false);
        if (ri > 0) {
          tri(V(a, ro, t0), V(a, ro, t1), V(a, ri, t1), col);
          tri(V(a, ro, t0), V(a, ri, t1), V(a, ri, t0), col);
        } else {
          var center = { x: a, z: 0, d: a * ty };
          tri(center, V(a, ro, t0), V(a, ro, t1), col);
        }
      }
    }

    function noise2(x, y) {
      var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf);
      var a = hash(xi, yi, 1), b = hash(xi + 1, yi, 1), d = hash(xi, yi + 1, 1), e = hash(xi + 1, yi + 1, 1);
      return (a * (1 - xf) + b * xf) * (1 - yf) + (d * (1 - xf) + e * xf) * yf;
    }
    function fbm(x, y) { return noise2(x, y) * .57 + noise2(x * 2.03, y * 2.03) * .28 + noise2(x * 4.11, y * 4.11) * .15; }
    function weather() {
      /* 材質不是額外圖片貼片：在同一新幾何的像素上，依多尺度侵蝕場改變金屬顏色。
         大塊鏽蝕、垂直流鏽、綠色氧化與細顆粒分層，不再用規則色塊假装舊化。 */
      var im = c.getImageData(0, 0, W, H), d = im.data;
      for (var yy = 0; yy < H; yy++) for (var xx = 0; xx < W; xx++) {
        var q = (yy * W + xx) * 4;
        if (d[q + 3] < 16) continue;
        var lum = (d[q] + d[q + 1] + d[q + 2]) / 3;
        if (lum < 22) continue;
        var x = xx / S, y = yy / SY;
        var broad = fbm(x * .050, y * .105), drip = fbm(x * .19 + 21, y * .025 + 7);
        var fine = noise2(x * .72 + 9, y * .83 + 3), rust = Math.max(0, Math.min(1, (broad * .67 + drip * .33 - .46) * 4.8));
        var oxide = Math.max(0, Math.min(.72, (fbm(x * .066 + 43, y * .12 + 19) - .51) * 4.2));
        var shade = Math.max(.32, Math.min(1.45, lum / 67)), grain = .78 + fine * .38;
        var base = [d[q] * grain, d[q + 1] * grain, d[q + 2] * grain];
        var rc = [116 * shade, 57 * shade, 29 * shade], oc = [49 * shade, 72 * shade, 53 * shade];
        for (var k = 0; k < 3; k++) {
          var v = base[k] * (1 - rust * .68) + rc[k] * rust * .68;
          v = v * (1 - oxide) + oc[k] * oxide;
          if (fine > .86 && lum > 55) v += (fine - .86) * 105;
          d[q + k] = Math.max(0, Math.min(255, Math.round(v)));
        }
      }
      c.putImageData(im, 0, 0);
    }

    /* 連續主管、內壁與深藏內底；左端沒有端面，右端才由實際內壁形成可見內孔。 */
    tube(526, 626, 14, [34, 31, 25], true, false);
    ring(526, 14, 0, [12, 12, 10], 1, 800);
    tube(14, 626, 20, [91, 82, 65], false, true);

    /* 接套與 H 的兩片高法蘭；沒有任何中段法蘭或法蘭外短管。 */
    tube(38, 75, 21.5, [91, 88, 78], false, true);
    tube(565, 602, 21.5, [91, 88, 78], false, true);
    tube(14, 38, 25, [99, 79, 55], false, true);
    tube(602, 626, 25, [99, 79, 55], false, true);
    [[14, 17], [35, 38], [602, 605], [623, 626]].forEach(function (q) {
      tube(q[0], q[1], 25.35, [61, 48, 35], false, false);
    });

    /* 同一右端平面上的法蘭環與管壁唇緣；內孔由真實內壁／內底遮蔽形成，
       不再額外貼同心黑橢圓。 */
    ring(626, 25, 14, [104, 87, 65], 1, 900);
    ring(626.25, 20, 14, [135, 119, 91], 1, 1000);

    tris.sort(function (a, b) { return a.d - b.d; });
    tris.forEach(function (t) {
      poly(c, t.p, t.c);
      /* 相鄰三角面的同色細描邊只消除 Canvas 抗鋸齒裂縫，不改變幾何邊界。 */
      c.strokeStyle = t.c; c.lineWidth = Math.max(.18, S * .28); c.stroke();
    });

    weather();

    /* 沿管軸的拉絲、刮痕與局部流鏽只落在既有金屬表面；不改管口與透明背景。 */
    c.save(); c.globalCompositeOperation = 'source-atop';
    for (var s = 0; s < 150; s++) {
      var sx0 = rr(R, 75, 552) * S, sy0 = rr(R, 8, 46) * SY, sl = rr(R, 2, 18) * S;
      line(c, sx0, sy0, Math.min(565 * S, sx0 + sl), sy0 + rr(R, -.22, .22) * SY,
        al(R() < .56 ? '#d2c5a7' : '#211a14', rr(R, .06, .20)), rr(R, .35, .85) * SY);
    }
    for (var ds = 0; ds < 24; ds++) {
      var dx = rr(R, 82, 558) * S, dy = rr(R, 9, 29) * SY, dl = rr(R, 3, 15) * SY;
      var dg = c.createLinearGradient(0, dy, 0, dy + dl);
      dg.addColorStop(0, al('#6f321b', rr(R, .12, .28))); dg.addColorStop(1, al('#6f321b', 0));
      c.fillStyle = dg; c.fillRect(dx, dy, rr(R, .5, 1.8) * S, dl);
    }
    c.restore();

    /* 鉚釘位於法蘭朝向相機的外柱面，避開右端內孔，並隨次段法蘭自然覆合。 */
    [26, 614].forEach(function (a) {
      [-.86, 0, .86].forEach(function (th) {
        var v = V(a, 25.45, th);
        K.dot3(c, v.x * S, (27 - v.z) * SY, Math.max(1.2, 1.55 * S), '#9b805c');
      });
    });
  }, { joinM: .175 });
  fore('fore_rail', '前景圓管欄杆', 3.0, .52, function (c, W, H, u, R) {
    /* 透明空隙 + 三根立柱 + 上下橫桿 + 底板，明確是欄杆而非地層。 */
    for (var i = 0; i < 3; i++) {
      var x = W * (.10 + i * .40), pw = W * .022;
      K.pipeV(c, x - pw / 2, H * .12, pw, H * .84, '#504b43');
      box(c, x - pw, H * .91, pw * 2, H * .07, '#36312b');
      for (var b = -1; b <= 1; b += 2) ell(c, x + b * pw * .55, H * .925, 1.6, 1.6, '#a39782');
    }
    var x0 = W * .016, x1 = W - x0;
    /* 橫桿只呈現連續側面；端部圓角屬於同一外輪廓，沒有封帽圓片、暗孔或同心亮環。 */
    [H * .16, H * .56].forEach(function (yy, j) {
      var rr2 = H * (j ? .038 : .055), col = j ? '#474139' : '#5c554a';
      c.save(); rrect(c, x0, yy - rr2, x1 - x0, rr2 * 2, rr2); c.clip();
      lg(c, x0, yy - rr2, x1 - x0, rr2 * 2,
        [[0, K.sh(col, .34)], [.28, K.sh(col, .12)], [.62, K.sh(col, -.22)], [1, K.sh(col, -.44)]]);
      box(c, x0, yy - rr2, x1 - x0, Math.max(1, rr2 * .12), al('#fff', .16));
      K.streaks(c, x0, yy - rr2, x1 - x0, rr2 * 2, j ? 8 : 10, '#7c2d12', R);
      c.restore();
    });
    K.surface(c, W, H, R, { rust: .24, oxide: .03, grain: .42 });
  }, { joinM: .14 });
  fore('fore_reeds', '前景蘆葦', 2.6, .46, function (c, W, H, u, R) {
    for (var i = 0; i < 260; i++) {
      var x = W * rr(R, .025, .975), h = H * rr(R, .34, 1.0), bend = rr(R, -.34, .34) * W * .08;
      c.strokeStyle = al(pick(R, ['#454735', '#5b5a40', '#30352a', '#716b50', '#3d4031']), rr(R, .45, .90));
      c.lineWidth = rr(R, .45, 1.65); c.beginPath(); c.moveTo(x, H);
      c.quadraticCurveTo(x + bend * .4, H - h * .6, x + bend, H - h); c.stroke();
      if (R() < .27) ell(c, x + bend, H - h, rr(R, 1.0, 1.9), rr(R, 3.5, 6.5), al('#514735', .78));
      if (R() < .13) line(c, x + bend * .35, H - h * .58, x + bend * .7 + rr(R, -5, 5), H - h * .74, al('#847a5d', .30), .55);
    }
  }, { pile: true, overlapM: .45 });
  fore('fore_slag', '前景熔渣堆', 3.0, .38, function (c, W, H, u, R) {
    var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#48433f'); g.addColorStop(.42, '#1c1c1b'); g.addColorStop(1, '#080909');
    mound(c, W, H, R, .88, g); c.save(); c.clip();
    for (var k = 0; k < 7; k++) glow(c, W * R(), H * rr(R, .58, 1), W * .025, '#e56b27', .17);
    for (var q = 0; q < 430; q++) {
      var qx = W * R(), qy = H * rr(R, .15, 1), qw = W * rr(R, .003, .020), qh = qw * rr(R, .35, .9);
      poly(c, [[qx, qy], [qx + qw, qy + qh * .25], [qx + qw * .62, qy + qh], [qx - qw * .12, qy + qh * .65]], al(pick(R, ['#77736c', '#484944', '#242625', '#9a623c', '#5d5550']), rr(R, .48, .94)));
      if (R() < .24) line(c, qx, qy, qx + qw * .8, qy + qh * .25, al('#c5b9a4', .20), .7);
    }
    speck(c, 0, H * .15, W, H * .85, 700, ['#8b857b', '#171918', '#9a4d29'], R, 1.1);
    c.restore(); K.surface(c, W, H, R, { rust: .025, grain: .48 });
  }, { pile: true, overlapM: .55 });
  fore('fore_grate', '前景鋼格柵板', 3.0, .34, function (c, W, H, u, R) {
    /* 單片有完整外框及透明邊距；拼接時重合的是兩片端框，不是裁切中的柵格。 */
    var e = W * .008, ww = W - e * 2;
    box(c, e, 0, ww, H * .10, '#696258'); box(c, e, H * .90, ww, H * .10, '#292622');
    box(c, e, 0, W * .012, H, '#514b43'); box(c, W - e - W * .012, 0, W * .012, H, '#302c27');
    for (var i = 1; i < 24; i++) {
      var x = e + ww * i / 24;
      lg(c, x - W * .004, H * .08, W * .008, H * .84, [[0, '#776e60'], [.35, '#49443d'], [1, '#24211e']], true);
      line(c, x - W * .004, H * .10, x - W * .004, H * .88, al('#c7b99e', .20), 1);
    }
    for (var j = 1; j < 4; j++) K.pipeH(c, e, H * j / 4, ww, H * .018, '#494239');
    K.streaks(c, e, 0, ww, H, 10, '#7c2d12', R);
    K.surface(c, W, H, R, { rust: .28, oxide: .04, grain: .42 });
  }, { joinM: .12 });
  fore('fore_debris', '前景碎屑堆', 2.6, .34, function (c, W, H, u, R) {
    var g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#68635b'); g.addColorStop(.38, '#383733'); g.addColorStop(1, '#11110f');
    mound(c, W, H, R, .82, g); c.save(); c.clip();
    for (var k = 0; k < 460; k++) {
      var x = W * R(), y = H * rr(R, .18, 1), w = W * rr(R, .003, .023), h = w * rr(R, .25, .8);
      poly(c, [[x, y], [x + w, y + h * .18], [x + w * .80, y + h], [x - w * .12, y + h * .65]], al(pick(R, ['#8d877c', '#625e56', '#383733', '#a09887', '#72584b']), rr(R, .50, .96)));
      if (R() < .42) line(c, x, y, x + w, y + h * .18, al('#ddd2bc', rr(R, .12, .28)), .75);
    }
    for (var r = 0; r < 34; r++) {
      var rx = W * R(), ry = H * rr(R, .30, .92), rl = W * rr(R, .015, .07);
      line(c, rx, ry, rx + rl, ry + rr(R, -3, 3), al('#8b4e37', .55), rr(R, .7, 1.5));
    }
    speck(c, 0, H * .18, W, H * .82, 620, ['#b1a795', '#2c2b28', '#785144'], R, 1.1);
    c.restore(); K.surface(c, W, H, R, { rust: .045, grain: .48 });
  }, { pile: true, overlapM: .48 });


  G.STRATA_ART_ENV = A;
})(typeof globalThis !== 'undefined' ? globalThis : window);
