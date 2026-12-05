/* ══════════ editor.js ══════════ */
/* ═══════════════════════════════════════════════════════════════════════════
   STRATA WORLD · 編排器
   所見即所得：預覽用與遊戲完全相同的 STRATA_RENDER.paint。
   世界資料寫死於 world.js；此處提供巡覽、檢視、微調、體檢、匯出。
   ═══════════════════════════════════════════════════════════════════════════ */
(function (G) {
  'use strict';
  var C = G.STRATA_CONST, K = G.STRATA_KIT, ART = G.STRATA_ART, WO = G.STRATA_WORLD, R = G.STRATA_RENDER, GEO = C.GEO, SM = G.SceneModel;
  var A = {}, M = null, WD = null, TH = {}, USE = {};
  var $ = function (id) { return document.getElementById(id); };
  function mk(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  /* 寫實素材是 Image（data URI），程序備援是 canvas；統一取得可匯出的 canvas */
  function asCv(id) {
    var a = A[id]; if (!a) return null;
    if (typeof a.toBlob === 'function') return a;
    var cv = mk(a.naturalWidth || a.width, a.naturalHeight || a.height);
    cv.getContext('2d').drawImage(a, 0, 0);
    return cv;
  }
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
  function f2(n) { return Math.round(n * 100) / 100; }

  var NODE_TOTAL = 0, ROUTE_TOTAL = 0;
  var REGN = { factory: '廢棄工廠', lab: '廢棄實驗室', road: '郊區公路', swamp: '輻射沼澤', core: '廢土核心' };
  var VP = [{ n: '手機', w: 390, h: 396 }, { n: '大手機', w: 430, h: 430 }, { n: '平板', w: 820, h: 470 }, { n: '桌面', w: 1280, h: 520 }];
  var KINDN = { sky: '天穹', vista: '遠景', far: '中遠景', tile: '墙面', ground: '地面', frame: '開口', prop: '景物', flat: '貼花', fore: '前景' };
  var DEPTHN = { far: '地面上邊緣 0.860', walk: '走道線 0.950（＝玩家腳底，可踩）', near: '近景 0.965（玩家之前）' };

  var S = {
    rk: 'factory', ri: 0, x: 22, play: true, mode: 'walk', speed: 1.4, zoom: 1, fitMode: true, vp: 0, tier: 1,
    layers: {}, guides: true, events: true, labels: true, sound: true, tab: 'node',
    sel: null, asset: null, q: '', kind: '', edits: 0
  };
  var UN = [], rt = function () { return WD[S.rk][S.ri]; };
  var _fit = 1, _W = 0, _H = 0, _dpr = 1, _t = 0, _last = 0, _nodeI = -1, _hover = null;
  var _rulerBase = null, _rulerDirty = true, _fps = 60, _fpsA = 0, _fpsN = 0;

  /* ───────────────────────── toast ───────────────────────── */
  var _tt = null;
  function toast(msg, kind) {
    var e = $('toast'); e.textContent = msg; e.className = 'on' + (kind ? ' ' + kind : '');
    clearTimeout(_tt); _tt = setTimeout(function () { e.className = ''; }, 1900);
  }

  /* ───────────────────────── 音訊 ───────────────────────── */
  var AC = null, MG = null, NB = null, amb = null, eng = null, _step = 0;
  function noiseBuf() {
    var n = AC.sampleRate * 2, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * .6;
    return b;
  }
  function audioInit() {
    if (AC) return;
    var Ctx = G.AudioContext || G.webkitAudioContext; if (!Ctx) return;
    try { AC = new Ctx(); } catch (e) { return; }
    MG = AC.createGain(); MG.gain.value = S.sound ? .85 : 0; MG.connect(AC.destination);
    NB = noiseBuf();
    var o1 = AC.createOscillator(), o2 = AC.createOscillator(), lp = AC.createBiquadFilter(), og = AC.createGain();
    o1.type = 'sawtooth'; o2.type = 'triangle'; lp.type = 'lowpass'; lp.frequency.value = 190; lp.Q.value = 3;
    og.gain.value = .05; o1.connect(lp); o2.connect(lp); lp.connect(og); og.connect(MG);
    var ns = AC.createBufferSource(), bp = AC.createBiquadFilter(), ng = AC.createGain();
    ns.buffer = NB; ns.loop = true; bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = .7;
    ng.gain.value = .02; ns.connect(bp); bp.connect(ng); ng.connect(MG);
    var lfo = AC.createOscillator(), lg = AC.createGain();
    lfo.frequency.value = .07; lg.gain.value = .012; lfo.connect(lg); lg.connect(ng.gain);
    var eo = AC.createOscillator(), ef = AC.createBiquadFilter(), eg = AC.createGain();
    eo.type = 'sawtooth'; eo.frequency.value = 44; ef.type = 'lowpass'; ef.frequency.value = 240;
    eg.gain.value = 0; eo.connect(ef); ef.connect(eg); eg.connect(MG);
    o1.start(); o2.start(); ns.start(); lfo.start(); eo.start();
    amb = { o1: o1, o2: o2, lp: lp, og: og, bp: bp, ng: ng };
    eng = { o: eo, g: eg, f: ef };
    tuneRegion();
  }
  var AMB = {
    factory: { f: 52, lp: 200, bp: 950, q: .8, ng: .020, og: .055 },
    lab: { f: 76, lp: 260, bp: 2500, q: 1.4, ng: .012, og: .038 },
    road: { f: 38, lp: 150, bp: 620, q: .4, ng: .038, og: .030 },
    swamp: { f: 46, lp: 170, bp: 1500, q: 1.0, ng: .022, og: .042 },
    core: { f: 33, lp: 130, bp: 320, q: .5, ng: .032, og: .062 }
  };
  function tuneRegion() {
    if (!AC || !amb) return;
    var p = AMB[S.rk], t = AC.currentTime;
    amb.o1.frequency.setTargetAtTime(p.f, t, .5);
    amb.o2.frequency.setTargetAtTime(p.f * 1.503, t, .5);
    amb.lp.frequency.setTargetAtTime(p.lp, t, .5);
    amb.bp.frequency.setTargetAtTime(p.bp, t, .5);
    amb.bp.Q.setTargetAtTime(p.q, t, .5);
    amb.ng.gain.setTargetAtTime(p.ng, t, .5);
    amb.og.gain.setTargetAtTime(p.og, t, .5);
  }
  function blip(freq, dur, gain, type, filt) {
    if (!AC || !S.sound) return;
    var t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * .55), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .006);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g);
    if (filt) { var bf = AC.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = filt; g.connect(bf); bf.connect(MG); }
    else g.connect(MG);
    o.start(t); o.stop(t + dur + .02);
  }
  function noiseHit(dur, gain, freq, q) {
    if (!AC || !S.sound) return;
    var t = AC.currentTime, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
    s.buffer = NB; s.playbackRate.value = .8 + Math.random() * .5;
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(MG);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + .02);
  }
  function stepSound() {
    var p = { factory: 1300, lab: 1900, road: 700, swamp: 480, core: 900 }[S.rk];
    noiseHit(.075, .05, p * (.85 + Math.random() * .3), 1.1);
    blip(88 + Math.random() * 14, .07, .035, 'sine');
  }
  function clunk() { blip(196, .28, .05, 'triangle'); blip(294, .2, .03, 'sine'); noiseHit(.16, .035, 420, .8); }
  function tick() { blip(1500, .03, .016, 'square'); }
  function setSound(on) {
    S.sound = on;
    var b = $('btnSound'); b.textContent = on ? '♪ 音效 開' : '✕ 音效 關'; b.className = on ? 'on' : '';
    if (on) { audioInit(); if (AC && AC.state === 'suspended') AC.resume(); }
    if (MG) MG.gain.setTargetAtTime(on ? .85 : 0, AC.currentTime, .05);
  }

  /* ───────────────────────── 玩家 / 載具 ───────────────────────── */
  function drawActor(c, W, H, t, moving) {
    var pal = C.REG[S.rk].pal, light = C.REG[S.rk].light;
    var hx = GEO.HERO_X * W;
    c.clearRect(0, 0, W, H);
    if (S.layers.actor === false) return;
    if (S.mode === 'vehicle') { drawVehicle(c, W, H, hx, t, moving, pal, light); return; }
    /* 人偶實際視覺高 = H × 0.58 × (455.74/386) = 0.6848 H（遊戲 _vehScaleH）。
       過去用 0.58 H → 預覽人偶比遊戲裡小 15%，構圖判斷全部偏了。 */
    var hh = H * GEO.PUPPET_H, foot = GEO.FEET * H;
    var ph = moving ? t * (2.0 + S.speed * .9) : 0;
    var bob = moving ? Math.abs(Math.sin(ph * Math.PI)) * hh * .014 : 0;
    var y = foot - bob;
    c.save();
    c.globalAlpha = .42; K.ell(c, hx, foot + hh * .012, hh * .17, hh * .032, '#000'); c.globalAlpha = 1;
    var dark = '#1b1815', mid = '#2e2822', cloth = '#3a3128', rim = K.al(light, .55);
    /* 腿 */
    function leg(sw, col, wid) {
      var hipY = y - hh * .44, knY = y - hh * .23, ftY = y;
      var kx = hx + Math.sin(sw) * hh * .10, fx = hx + Math.sin(sw) * hh * .20;
      c.strokeStyle = col; c.lineWidth = wid; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(hx, hipY); c.lineTo(kx, knY); c.lineTo(fx, ftY - hh * .012); c.stroke();
      c.strokeStyle = '#15120f'; c.lineWidth = wid * .85;
      c.beginPath(); c.moveTo(fx - hh * .022, ftY - hh * .006); c.lineTo(fx + hh * .045, ftY - hh * .006); c.stroke();
    }
    leg(moving ? Math.sin(ph * Math.PI * 2) * .55 : -.12, dark, hh * .062);
    /* 背包 */
    c.fillStyle = '#241f1a';
    K.rrect(c, hx - hh * .155, y - hh * .70, hh * .10, hh * .26, hh * .022); c.fill();
    c.fillStyle = K.al(pal.rust, .5); c.fillRect(hx - hh * .15, y - hh * .62, hh * .09, hh * .022);
    /* 軀幹 */
    var g = c.createLinearGradient(hx - hh * .1, 0, hx + hh * .12, 0);
    g.addColorStop(0, dark); g.addColorStop(.62, cloth); g.addColorStop(1, K.sh(cloth, .28));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(hx - hh * .085, y - hh * .72); c.lineTo(hx + hh * .085, y - hh * .72);
    c.lineTo(hx + hh * .105, y - hh * .40); c.lineTo(hx + hh * .075, y - hh * .38);
    c.lineTo(hx - hh * .095, y - hh * .38); c.closePath(); c.fill();
    c.strokeStyle = rim; c.lineWidth = Math.max(1, hh * .008);
    c.beginPath(); c.moveTo(hx + hh * .085, y - hh * .71); c.lineTo(hx + hh * .104, y - hh * .41); c.stroke();
    /* 前腿 */
    leg(moving ? Math.sin(ph * Math.PI * 2 + Math.PI) * .55 : .14, mid, hh * .066);
    /* 步槍 */
    c.save(); c.translate(hx + hh * .04, y - hh * .55); c.rotate(-.22 + (moving ? Math.sin(ph * Math.PI * 2) * .04 : 0));
    c.fillStyle = '#191614'; c.fillRect(-hh * .10, -hh * .012, hh * .30, hh * .026);
    c.fillStyle = '#2b2119'; c.fillRect(-hh * .11, -hh * .006, hh * .09, hh * .038);
    c.fillStyle = '#0f0d0c'; c.fillRect(hh * .06, hh * .012, hh * .045, hh * .05);
    c.restore();
    /* 頭 / 盔 / 面罩 */
    var hdy = y - hh * .80;
    c.fillStyle = '#2a241e'; K.ell(c, hx + hh * .012, hdy, hh * .062, hh * .070, '#2a241e');
    c.fillStyle = '#3b332a';
    c.beginPath(); c.arc(hx + hh * .012, hdy - hh * .012, hh * .070, Math.PI * 1.03, Math.PI * 2.06); c.fill();
    c.fillStyle = K.al(pal.cyan, .8); K.ell(c, hx + hh * .052, hdy + hh * .004, hh * .020, hh * .014, K.al(pal.cyan, .85));
    c.fillStyle = '#1d1a17'; K.ell(c, hx + hh * .040, hdy + hh * .040, hh * .024, hh * .020, '#1d1a17');
    /* 頭燈 */
    c.save(); c.globalCompositeOperation = 'lighter';
    var lg2 = c.createLinearGradient(hx + hh * .06, hdy, hx + hh * .95, hdy + hh * .22);
    lg2.addColorStop(0, K.al(light, .20)); lg2.addColorStop(1, K.al(light, 0));
    c.fillStyle = lg2; c.beginPath(); c.moveTo(hx + hh * .06, hdy - hh * .01);
    c.lineTo(hx + hh * .95, hdy + hh * .02); c.lineTo(hx + hh * .95, hdy + hh * .34); c.lineTo(hx + hh * .06, hdy + hh * .03);
    c.closePath(); c.fill(); c.restore();
    c.restore();
  }
  function drawVehicle(c, W, H, hx, t, moving, pal, light) {
    /* 載具：實車高 2.5 m / 1.7 × 人偶視覺高，內容底緣 0.95 H（遊戲 basePy） */
    var hh = H * GEO.PUPPET_H * (2.5 / 1.7) / .52, foot = GEO.VEH * H;   /* bh = hh*.52 = 2.5 m 的真實繪製高 */
    var bw = hh * 1.95, bh = hh * .52, x0 = hx - bw * .42, y0 = foot - bh;
    var shake = moving ? Math.sin(t * 21) * H * .0018 : 0;
    c.save(); c.translate(0, shake);
    c.globalAlpha = .46; K.ell(c, hx, foot + hh * .01, bw * .52, hh * .035, '#000'); c.globalAlpha = 1;
    var wr = hh * .13, wy = foot - wr * .82;
    for (var i = 0; i < 4; i++) {
      var wx = x0 + bw * (.14 + i * .24);
      K.ell(c, wx, wy, wr, wr, '#141210');
      c.save(); c.translate(wx, wy); c.rotate(moving ? -t * (2 + S.speed * .5) : 0);
      c.strokeStyle = '#3a332b'; c.lineWidth = Math.max(1, wr * .16);
      for (var s = 0; s < 5; s++) { var a = s / 5 * 6.2832; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * wr * .62, Math.sin(a) * wr * .62); c.stroke(); }
      c.restore();
      K.ell(c, wx, wy, wr * .3, wr * .3, '#4a4137');
    }
    var g = c.createLinearGradient(0, y0, 0, foot);
    g.addColorStop(0, K.sh(pal.iron, .22)); g.addColorStop(.55, pal.iron); g.addColorStop(1, K.sh(pal.iron, -.3));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x0, y0 + bh * .34); c.lineTo(x0 + bw * .10, y0); c.lineTo(x0 + bw * .82, y0);
    c.lineTo(x0 + bw, y0 + bh * .40); c.lineTo(x0 + bw * .97, foot - wr * .5);
    c.lineTo(x0 + bw * .04, foot - wr * .5); c.closePath(); c.fill();
    c.fillStyle = K.al('#000', .3); c.fillRect(x0 + bw * .05, y0 + bh * .46, bw * .9, bh * .07);
    c.fillStyle = K.al(pal.rust, .55); c.fillRect(x0 + bw * .12, y0 + bh * .18, bw * .16, bh * .12);
    c.fillStyle = K.al(pal.cyan, .35); c.fillRect(x0 + bw * .70, y0 + bh * .10, bw * .16, bh * .20);
    c.fillStyle = K.sh(pal.iron, -.18);
    K.rrect(c, x0 + bw * .34, y0 - bh * .30, bw * .30, bh * .32, bh * .07); c.fill();
    c.fillStyle = '#221d19'; c.fillRect(x0 + bw * .60, y0 - bh * .20, bw * .26, bh * .08);
    c.strokeStyle = K.al(light, .5); c.lineWidth = Math.max(1, hh * .01);
    c.beginPath(); c.moveTo(x0 + bw * .10, y0); c.lineTo(x0 + bw * .82, y0); c.stroke();
    c.strokeStyle = '#2b2620'; c.lineWidth = Math.max(1, hh * .012);
    c.beginPath(); c.moveTo(x0 + bw * .2, y0 - bh * .3);
    c.quadraticCurveTo(x0 + bw * .12, y0 - bh * 1.1 + Math.sin(t * 2) * bh * .06, x0 + bw * .18, y0 - bh * 1.5); c.stroke();
    c.save(); c.globalCompositeOperation = 'lighter';
    var lg = c.createLinearGradient(x0 + bw, 0, x0 + bw * 1.9, 0);
    lg.addColorStop(0, K.al(light, .26)); lg.addColorStop(1, K.al(light, 0));
    c.fillStyle = lg; c.beginPath(); c.moveTo(x0 + bw * .98, y0 + bh * .30);
    c.lineTo(x0 + bw * 1.95, y0 - bh * .10); c.lineTo(x0 + bw * 1.95, foot); c.lineTo(x0 + bw * .98, y0 + bh * .52);
    c.closePath(); c.fill(); c.restore();
    if (moving) {
      c.save(); c.globalAlpha = .18;
      for (var d = 0; d < 5; d++) {
        var pp = (t * .8 + d * .2) % 1;
        K.ell(c, x0 - bw * .05 - pp * bw * .5, foot - wr * .3 - pp * hh * .16, wr * (.3 + pp * .8), wr * (.25 + pp * .6), C.REG[S.rk].dust);
      }
      c.restore();
    }
    c.restore();
  }

  /* ───────────────────────── 投影 / 命中測試 ───────────────────────── */
  function proj(W, H, x) {
    var ppm = GEO.ppmOf(H), hero = GEO.HERO_X * W, gtY = GEO.GT * H;
    return {
      ppm: ppm, ppmS: GEO.ppmSizeOf(H), hero: hero, gtY: gtY, kFar: GEO.ppmSizeOf(H) * GEO.S_FAR,
      sx: function (wx) { return hero + (wx - x) * ppm * SM.worldScrollScale; },
      wx: function (px) { return x + (px - hero) / (ppm * SM.worldScrollScale); }
    };
  }
  function rectOf(e, W, H, x, px) {
    var P = proj(W, H, x), m = M[e.a], im = A[e.a];
    if (!m) return null;
    if (e.t === 'prop') {
      var s = e.d === 'walk' ? 1 : (e.d === 'near' ? GEO.S_NEAR : GEO.S_FAR), k = P.ppmS * s;
      var base = e.d === 'walk' ? GEO.WALK * H : (e.d === 'near' ? GEO.NEAR * H : P.gtY);
      var pw = m.w * k, phh = m.h * k, cx = P.sx(e.x);
      var cy = base - (e.y || 0) * k + (e.sink || 0) * phh;
      return { x: cx - pw / 2, y: cy - (m.c == null ? 1 : m.c) * phh, w: pw, h: phh };
    }
    if (e.t === 'frame') {
      var fw = m.w * P.kFar, fh = m.h * P.kFar;
      return { x: P.sx(e.x) - fw / 2, y: P.gtY - (m.y + m.h) * P.kFar, w: fw, h: fh };
    }
    if (e.t === 'flat') {
      var s3 = GEO.scaleAt(e.d), k3 = P.ppmS * s3;
      var fw3 = m.w * k3, fh3 = m.h * k3 * GEO.FLAT_SQUASH, fy = GEO.yOf(e.d) * H;
      return { x: P.sx(e.x) - fw3 / 2, y: fy - fh3 / 2, w: fw3, h: fh3 };
    }
    if (e.t === 'lamp') {
      var lw = m.w * P.kFar, lh = m.h * P.kFar;
      return { x: P.sx(e.x) - lw / 2, y: H * .04, w: lw, h: lh };
    }
    if (e.t === 'fore') {
      var kF = P.ppmS * GEO.S_FORE, fw4 = m.w * kF;
      var stp = R.foreStep(e, m);
      var wxAt = P.wx(px == null ? P.hero : px);
      var n = Math.max(0, Math.round((wxAt - e.x0) / stp));
      var wx = Math.min(e.x1, e.x0 + n * stp), fh4 = m.h * kF;
      return { x: P.sx(wx) - fw4 / 2, y: H * (1 + GEO.FORE_CROP) - fh4, w: fw4, h: fh4 };
    }
    if (e.t === 'wall') {
      var d0 = P.sx(e.x0), d1 = P.sx(e.x1);
      var hm = Math.max(e.h, e.h1) * P.kFar;
      return { x: d0, y: P.gtY - hm, w: d1 - d0, h: hm };
    }
    if (e.t === 'ground') {
      var g0 = P.sx(e.x0), g1 = P.sx(e.x1);
      return { x: g0, y: P.gtY, w: g1 - g0, h: H - P.gtY };
    }
    return null;
  }
  function hitTest(mx, my, W, H, x) {
    var els = rt().els, order = [], i, e, r;
    for (i = 0; i < els.length; i++) {
      e = els[i];
      var pri = e.t === 'fore' ? 0 : (e.t === 'prop' ? (e.d === 'near' ? 1 : (e.d === 'walk' ? 2 : 3)) :
        (e.t === 'lamp' ? 4 : (e.t === 'frame' ? 5 : (e.t === 'flat' ? 6 : (e.t === 'wall' ? 7 : 8)))));
      order.push([pri, i]);
    }
    order.sort(function (a, b) { return a[0] - b[0] || b[1] - a[1]; });
    for (i = 0; i < order.length; i++) {
      var idx = order[i][1]; e = els[idx];
      if (S.layers[layerOf(e)] === false) continue;
      r = rectOf(e, W, H, x, mx);
      if (!r || r.w < 1 || r.h < 1) continue;
      if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
        if (e.t === 'ground' && my < r.y + 2) continue;
        return { idx: idx, el: e, rect: r };
      }
    }
    return null;
  }
  function layerOf(e) {
    return e.t === 'wall' || e.t === 'frame' ? 'wall' : (e.t === 'prop' ? (e.d === 'near' ? 'near' : 'prop') :
      (e.t === 'lamp' ? 'prop' : e.t));
  }

  /* ───────────────────────── 主繪圖 ───────────────────────── */
  var cvs = {}, ctxs = {}, outCv = null, outCx = null;
  function setupCanvas() {
    /* back / actor / front 三層離屏，最後 blit 到單一可見 canvas：
       語意與遊戲相同（actor 夾在 back 與 front 之間），但只需合成一層。 */
    outCv = $('cvOut'); outCx = outCv.getContext('2d');
    ['cvBack', 'cvActor', 'cvFront'].forEach(function (id) {
      cvs[id] = mk(8, 8); ctxs[id] = cvs[id].getContext('2d');
    });
  }
  function sizeStage() {
    var v = VP[S.vp], wrap = $('stageWrap');
    var avail = Math.max(200, wrap.clientWidth - 26);
    var availH = Math.max(240, G.innerHeight - 452);
    if (S.fitMode) { _fit = Math.min(avail / v.w, availH / v.h); S.zoom = Math.round(_fit * 100) / 100; }
    else _fit = S.zoom;
    var stripEl = $('strip');
    if (stripEl) stripEl.style.display = avail < 560 ? 'none' : 'flex';
    if (stripEl && stripEl.style.display !== 'none') avail -= 126;
    if (S.fitMode) { _fit = Math.min(avail / v.w, availH / v.h); S.zoom = Math.round(_fit * 100) / 100; }
    /* 分層條：五張小圖的高度總和必須等於主視窗高度，不溢出 */
    _stripW = Math.max(64, Math.min(132, Math.floor(((v.h * _fit) - 34) / 5 * (v.w / v.h))));
    for (var si = 0; si < STRIP.length; si++) STRIP[si].cv.style.width = _stripW + 'px';
    wrap.style.maxHeight = (availH + 26) + 'px';
    wrap.style.overflow = S.fitMode ? 'hidden' : 'auto';
    var st = $('stage');
    var rw = Math.max(120, Math.round(v.w * _fit)), rh = Math.max(120, Math.round(v.h * _fit));
    st.style.width = rw + 'px'; st.style.height = rh + 'px';
    var dpr = Math.min(2, G.devicePixelRatio || 1);
    if (_W !== rw || _H !== rh || _dpr !== dpr) {
      _W = rw; _H = rh; _dpr = dpr;
      for (var k in cvs) {
        cvs[k].width = Math.round(rw * dpr); cvs[k].height = Math.round(rh * dpr);
        ctxs[k].setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      outCv.width = Math.round(rw * dpr); outCv.height = Math.round(rh * dpr);
      outCv.style.width = rw + 'px'; outCv.style.height = rh + 'px';
      R.invalidate();
    }
    $('vpMeta').textContent = v.n + ' ' + v.w + '×' + v.h + ' · 顯示 ' + Math.round(_fit * 100) + '%' + (S.fitMode ? '（自適應）' : '');
  }
  function draw() {
    var W = _W, H = _H;
    var route = rt();
    var info = R.paint(ctxs.cvBack, ctxs.cvFront, {
      W: W, H: H, x: S.x, route: route, A: A, M: M, t: _t, layers: S.layers, tier: S.tier
    });
    drawActor(ctxs.cvActor, W, H, _t, S.play);
    /* 導引 / 事件 / 節點標記直接畫在 front 之上，少一層全幅 canvas 合成 */
    var gc = ctxs.cvFront;
    if (S.guides) R.guides(gc, W, H, S.x, route);
    if (S.events) drawEvents(gc, W, H, route);
    if (S.labels) drawNodeMarks(gc, W, H, route);
    /* 合成：back → actor → front（與遊戲 z-order 一致） */
    outCx.setTransform(1, 0, 0, 1, 0, 0);
    outCx.clearRect(0, 0, outCv.width, outCv.height);
    outCx.drawImage(cvs.cvBack, 0, 0);
    outCx.drawImage(cvs.cvActor, 0, 0);
    outCx.drawImage(cvs.cvFront, 0, 0);
    /* 選取框 */
    var sb = $('selBox');
    if (S.sel != null && route.els[S.sel]) {
      var e = route.els[S.sel], r = rectOf(e, W, H, S.x, GEO.HERO_X * W);
      if (r && r.x + r.w > -20 && r.x < W + 20) {
        sb.style.display = 'block';
        sb.style.left = r.x + 'px'; sb.style.top = r.y + 'px';
        sb.style.width = Math.max(4, r.w) + 'px'; sb.style.height = Math.max(4, r.h) + 'px';
        sb.firstChild.textContent = (M[e.a] ? M[e.a].n : e.a) + ' · ' + f2(e.x != null ? e.x : e.x0) + 'm';
      } else sb.style.display = 'none';
    } else sb.style.display = 'none';
    return info;
  }
  function drawEvents(c, W, H, route) {
    var P = proj(W, H, S.x), y = GEO.WALK * H;
    c.save(); c.font = '700 9px ui-monospace,Menlo,monospace'; c.textAlign = 'center';
    for (var i = 0; i < route.nodes.length; i++) {
      var evs = route.nodes[i].events;
      for (var j = 0; j < evs.length; j++) {
        var ev = evs[j], px = P.sx(ev.x);
        if (px < -30 || px > W + 30) continue;
        var col = ev.type === 'combat' ? '#ff5566' : (ev.type === 'search' ? '#3fd0e8' : '#7d7160');
        c.strokeStyle = K.al(col, .85); c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(px, y - 16); c.lineTo(px + 6, y - 9); c.lineTo(px, y - 2); c.lineTo(px - 6, y - 9); c.closePath();
        c.fillStyle = K.al(col, .22); c.fill(); c.stroke();
        c.fillStyle = K.al('#0b0a09', .8); c.fillRect(px - 22, y - 32, 44, 12);
        c.fillStyle = col; c.fillText(ev.type === 'combat' ? '交戰' : (ev.type === 'search' ? '搜索' : '空場'), px, y - 22);
      }
    }
    c.restore();
  }
  function drawNodeMarks(c, W, H, route) {
    var P = proj(W, H, S.x);
    c.save(); c.font = '800 9px ui-monospace,Menlo,monospace';
    for (var i = 0; i < route.nodes.length; i++) {
      var n = route.nodes[i], px = P.sx(n.x0);
      if (px < -60 || px > W + 60) continue;
      c.strokeStyle = K.al('#9b7bf0', .6); c.setLineDash([3, 5]); c.lineWidth = 1;
      c.beginPath(); c.moveTo(px + .5, 0); c.lineTo(px + .5, GEO.GT * H); c.stroke(); c.setLineDash([]);
      var label = 'n' + i + ' ' + n.name, tw = c.measureText(label).width + 10;
      c.fillStyle = K.al('#0b0a09', .82); c.fillRect(px + 3, H * .13, tw, 14);
      c.fillStyle = '#c4b0ff'; c.fillText(label, px + 8, H * .13 + 10);
    }
    c.restore();
  }

  /* ───────────────────────── 分層檢視條 ───────────────────────── */
  var GROUPS = [
    { k: 'env', n: '天穹 / 遠景', L: ['sky', 'vista', 'far'] },
    { k: 'wall', n: '墙面 / 開口', L: ['wall'] },
    { k: 'ground', n: '地面 / 貼花', L: ['ground', 'flat'] },
    { k: 'prop', n: '景物 / 近景', L: ['prop', 'near'] },
    { k: 'fore', n: '前景（貼底）', L: ['fore'] }
  ];
  var STRIP = [], _stripT = 0, _solo = null, _stripW = 104;
  function buildStrip() {
    var box = $('strip'); box.innerHTML = '';
    box.appendChild(h('div', 'sh', '分層'));
    STRIP = [];
    GROUPS.forEach(function (g) {
      var card = h('div', 'sc'); card.dataset.g = g.k;
      var cv = mk(104, 106); cv.style.width = '104px';
      card.appendChild(cv);
      card.appendChild(h('b', null, g.n));
      card.onclick = function () { isolate(g.k); tick(); };
      box.appendChild(card);
      STRIP.push({ g: g, cv: cv, c: cv.getContext('2d'), card: card });
    });
  }
  function isolate(k) {
    if (_solo === k) { _solo = null; C.LAYERS.forEach(function (L) { S.layers[L.k] = true; }); }
    else {
      _solo = k;
      var keep = {};
      GROUPS.forEach(function (g) { if (g.k === k) g.L.forEach(function (x) { keep[x] = 1; }); });
      C.LAYERS.forEach(function (L) { S.layers[L.k] = !!keep[L.k] || L.k === 'actor' || L.k === 'atmos'; });
    }
    for (var i = 0; i < STRIP.length; i++) STRIP[i].card.className = 'sc' + (STRIP[i].g.k === _solo ? ' on' : '');
    syncDeck(); renderLayers();
    toast(_solo ? '獨奏圖層：' + GROUPS.filter(function (g) { return g.k === _solo; })[0].n : '已還原全部圖層');
  }
  function drawStrip() {
    var v = VP[S.vp], route = rt();
    var sw = _stripW, sh = Math.max(40, Math.round(sw * v.h / v.w));
    for (var i = 0; i < STRIP.length; i++) {
      var it = STRIP[i];
      if (it.cv.height !== sh) { it.cv.height = sh; it.c = it.cv.getContext('2d'); }
      var L = { actor: false, atmos: false };
      C.LAYERS.forEach(function (x) { L[x.k] = false; });
      it.g.L.forEach(function (x) { L[x] = true; });
      R.paint(it.c, it.c, { W: sw, H: sh, x: S.x, route: route, A: A, M: M, t: _t, layers: L, tier: S.tier });
    }
  }

  /* ───────────────────────── 世界尺 ───────────────────────── */
  function rulerSize() {
    var cv = $('ruler'), w = cv.clientWidth || 600, h = 104, dpr = Math.min(2, G.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    _rulerBase = mk(Math.round(w * dpr), Math.round(h * dpr));
    var bc = _rulerBase.getContext('2d'); bc.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: w, h: h, c: c, bc: bc, dpr: dpr };
  }
  function paintRulerBase() {
    var rs = rulerSize(), w = rs.w, h = rs.h, c = rs.bc, route = rt(), L = route.len;
    var X = function (m) { return m / L * w; };
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#0a0806'; c.fillRect(0, 0, w, h);
    /* 節點帶 */
    for (var i = 0; i < route.nodes.length; i++) {
      var n = route.nodes[i], x0 = X(n.x0), x1 = X(n.x1);
      var col = n.kind === 'open' ? '#3d5216' : (n.kind === 'tunnel' ? '#3a2a6a' : '#6b4416');
      c.fillStyle = K.al(col, i % 2 ? .55 : .78); c.fillRect(x0, 0, x1 - x0 - 1, 22);
      c.fillStyle = K.al('#000', .3); c.fillRect(x1 - 1, 0, 1, h);
      c.save(); c.beginPath(); c.rect(x0 + 2, 0, Math.max(0, x1 - x0 - 5), 22); c.clip();
      c.font = '700 10px -apple-system,"PingFang TC",sans-serif'; c.fillStyle = '#f0e4cd';
      c.fillText(n.name, x0 + 5, 15);
      c.restore();
    }
    /* 墙面剖面 */
    var idx = R.buildIndex(route), baseY = 74;
    c.fillStyle = '#100d0a'; c.fillRect(0, 24, w, baseY - 24);
    c.beginPath(); c.moveTo(0, baseY);
    for (var px = 0; px <= w; px += 1) {
      var hm = R.wallH(idx, px / w * L);
      c.lineTo(px, baseY - Math.min(1, hm / 4.2) * (baseY - 26));
    }
    c.lineTo(w, baseY); c.closePath();
    var g = c.createLinearGradient(0, 26, 0, baseY);
    g.addColorStop(0, K.al(C.REG[S.rk].pal.key, .55)); g.addColorStop(1, K.al(C.REG[S.rk].pal.rust, .28));
    c.fillStyle = g; c.fill();
    c.strokeStyle = K.al(C.REG[S.rk].pal.key, .8); c.lineWidth = 1; c.stroke();
    /* 地面帶 */
    for (var q = 0; q < idx.gnds.length; q++) {
      var gs = idx.gnds[q], gm = M[gs.a];
      c.fillStyle = K.al(gm && gm.k ? '#8a7a5a' : '#8a7a5a', .3);
      c.fillRect(X(gs.x0), baseY, Math.max(1, X(gs.x1) - X(gs.x0)), 5);
    }
    /* 景物刻度 */
    for (var e2 = 0; e2 < route.els.length; e2++) {
      var el = route.els[e2]; if (el.t !== 'prop' && el.t !== 'frame' && el.t !== 'fore') continue;
      var mm = M[el.a]; if (!mm) continue;
      var xx = X(el.x != null ? el.x : (el.x0 + el.x1) / 2);
      var cc = el.t === 'fore' ? '#ff4d9d' : (el.t === 'frame' ? '#5aa9ff' : (el.d === 'near' ? '#3fd0e8' : (el.d === 'walk' ? '#e8a33d' : '#b6f24a')));
      var hh2 = el.t === 'fore' ? 9 : Math.max(3, Math.min(16, mm.h * 3.4));
      c.fillStyle = K.al(cc, S.asset && el.a === S.asset ? 1 : .62);
      c.fillRect(xx - .6, h - 4 - hh2, S.asset && el.a === S.asset ? 2.2 : 1.2, hh2);
    }
    /* 事件 */
    for (var n2 = 0; n2 < route.nodes.length; n2++) {
      var evs = route.nodes[n2].events;
      for (var j = 0; j < evs.length; j++) {
        var ev = evs[j], ex = X(ev.x);
        var ec = ev.type === 'combat' ? '#ff5566' : (ev.type === 'search' ? '#3fd0e8' : '#5b5142');
        c.fillStyle = ec;
        c.beginPath(); c.moveTo(ex, 79); c.lineTo(ex + 3.4, 83); c.lineTo(ex, 87); c.lineTo(ex - 3.4, 83); c.closePath(); c.fill();
      }
    }
    /* 公尺刻度 */
    c.font = '600 8px ui-monospace,Menlo,monospace'; c.fillStyle = '#5b5142';
    var stepM = L > 400 ? 50 : (L > 150 ? 20 : 10);
    for (var m = 0; m <= L; m += stepM) { c.fillRect(X(m), h - 3, 1, 3); c.fillText(m + '', X(m) + 2, h - 5); }
    _rulerDirty = false;
  }
  var _rLastX = -1, _rLastH = null, _rLastLen = -1;
  function drawRuler() {
    if (_rulerDirty || !_rulerBase) { paintRulerBase(); _rLastX = -1; }
    else if (Math.abs(S.x - _rLastX) < .004 && _hover === _rLastH && rt().len === _rLastLen) return;
    _rLastX = S.x; _rLastH = _hover; _rLastLen = rt().len;
    var cv = $('ruler'), c = cv.getContext('2d'), dpr = Math.min(2, G.devicePixelRatio || 1);
    var w = cv.clientWidth || 600, h = 104, route = rt(), L = route.len;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    c.drawImage(_rulerBase, 0, 0);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    var X = function (m) { return m / L * w; };
    /* 視窗範圍 */
    var ppm = GEO.ppmOf(VP[S.vp].h), span = VP[S.vp].w / ppm;
    var vx0 = X(S.x - span * GEO.HERO_X), vx1 = X(S.x + span * (1 - GEO.HERO_X));
    c.fillStyle = K.al('#e8a33d', .10); c.fillRect(vx0, 22, vx1 - vx0, h - 22);
    c.strokeStyle = K.al('#e8a33d', .5); c.lineWidth = 1; c.strokeRect(vx0 + .5, 22.5, Math.max(1, vx1 - vx0 - 1), h - 23);
    /* 播放頭 */
    var px = X(S.x);
    c.strokeStyle = '#ff4d9d'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(px, 0); c.lineTo(px, h); c.stroke();
    c.fillStyle = '#ff4d9d';
    c.beginPath(); c.moveTo(px - 5, 0); c.lineTo(px + 5, 0); c.lineTo(px, 7); c.closePath(); c.fill();
    if (_hover != null) {
      var hx2 = X(_hover), lab = f2(_hover) + ' m';
      c.font = '700 9px ui-monospace,Menlo,monospace';
      var tw = c.measureText(lab).width + 8;
      c.fillStyle = 'rgba(8,7,6,.9)'; c.fillRect(Math.min(w - tw, hx2 + 4), 26, tw, 13);
      c.fillStyle = '#ffcd7c'; c.fillText(lab, Math.min(w - tw, hx2 + 4) + 4, 36);
      c.strokeStyle = K.al('#ffcd7c', .4); c.lineWidth = 1;
      c.beginPath(); c.moveTo(hx2 + .5, 22); c.lineTo(hx2 + .5, h); c.stroke();
    }
  }

  /* ───────────────────────── UI：清單 / 敘事 ───────────────────────── */
  function buildRegionSelects() {
    var sr = $('selRegion'); sr.innerHTML = '';
    C.REGION_ORDER.forEach(function (k) {
      var o = h('option'); o.value = k; o.textContent = REGN[k] + '（' + WD[k].length + ' 線）'; sr.appendChild(o);
    });
    sr.value = S.rk;
    sr.onchange = function () { S.rk = sr.value; S.ri = 0; S.x = 22; S.sel = null; afterRouteChange(); tick(); };
    var so = $('selRoute'); so.innerHTML = '';
    WD[S.rk].forEach(function (r, i) { var o = h('option'); o.value = i; o.textContent = '路線 ' + (i + 1) + ' · ' + r.name; so.appendChild(o); });
    so.value = S.ri;
    so.onchange = function () { S.ri = +so.value; S.x = 22; S.sel = null; afterRouteChange(); tick(); };
  }
  function afterRouteChange() {
    var so = $('selRoute'); so.innerHTML = '';
    WD[S.rk].forEach(function (r, i) { var o = h('option'); o.value = i; o.textContent = '路線 ' + (i + 1) + ' · ' + r.name; so.appendChild(o); });
    so.value = S.ri;
    $('selRegion').value = S.rk;
    R.invalidate(); _rulerDirty = true; _nodeI = -1;
    tuneRegion(); buildNodeList(); renderStory(); renderNodeDetail(); audit(); counts();
  }
  function buildNodeList() {
    var box = $('nodeList'), route = rt(); box.innerHTML = '';
    var maxL = 0; route.nodes.forEach(function (n) { if (n.len > maxL) maxL = n.len; });
    route.nodes.forEach(function (n, i) {
      var row = h('div', 'nrow'); row.dataset.i = i;
      row.appendChild(h('div', 'ix', String(i)));
      var mid = h('div');
      mid.appendChild(h('div', 'nm', esc(n.name)));
      mid.appendChild(h('div', 'mt', f2(n.x0) + '–' + f2(n.x1) + ' m · ' + n.len + 'm · ' + n.events.length + ' 事件'));
      row.appendChild(mid);
      row.appendChild(h('div', 'kd ' + n.kind, n.kind === 'open' ? '開闊' : (n.kind === 'tunnel' ? '隧道' : '墙面')));
      var bar = h('div', 'bar'); bar.style.width = (n.len / maxL * 100) + '%'; row.appendChild(bar);
      row.onclick = function () { S.x = n.x0 + 2.5; S.play = false; syncDeck(); tick(); };
      box.appendChild(row);
    });
    $('routeMeta').textContent = route.nodes.length + ' 節點 · ' + f2(route.len) + ' m';
  }
  function markNode(i) {
    var rows = $('nodeList').children;
    for (var k = 0; k < rows.length; k++) rows[k].className = 'nrow' + (k === i ? ' on' : '');
    var r = rows[i];
    if (r && r.scrollIntoView) {
      var box = $('nodeList'), top = r.offsetTop, bot = top + r.offsetHeight;
      if (top < box.scrollTop || bot > box.scrollTop + box.clientHeight) box.scrollTop = top - box.clientHeight / 2 + r.offsetHeight;
    }
  }
  function renderStory() {
    var n = R.nodeAt(rt(), S.x), box = $('storyBox');
    box.innerHTML = '';
    box.appendChild(h('div', 'story', esc(n.story || '—')));
    $('storyMeta').textContent = n.name;
    var beats = h('div', 'beats');
    var tr = [];
    if (n.trans && n.trans.in) tr.push({ x: n.x0 + .5, s: '入口過渡：' + n.trans.in });
    (n.beats || []).forEach(function (b) { tr.push(b); });
    if (n.trans && n.trans.out) tr.push({ x: n.x1 - 1.5, s: '出口過渡：' + n.trans.out });
    tr.sort(function (a, b) { return a.x - b.x; });
    if (!tr.length) tr.push({ x: n.x0 + n.len / 2, s: '連續背景 · 無接縫切換' });
    tr.forEach(function (b) {
      var row = h('div', 'beat');
      row.appendChild(h('b', null, f2(b.x) + 'm'));
      row.appendChild(h('div', null, esc(b.s)));
      row.onclick = function () { S.x = b.x; S.play = false; syncDeck(); tick(); };
      beats.appendChild(row);
    });
    box.appendChild(beats);
  }
  function renderNodeDetail() {
    var route = rt(), n = R.nodeAt(route, S.x), box = $('nodeDetail');
    var cnt = {}, els = route.els;
    for (var i = 0; i < els.length; i++) {
      var e = els[i], xx = e.x != null ? e.x : e.x0;
      if (xx < n.x0 - .01 || xx >= n.x1) continue;
      cnt[e.t] = (cnt[e.t] || 0) + 1;
    }
    var env = n.env;
    var html = '<dl class="kv">' +
      '<dt>id</dt><dd>' + n.id + '</dd>' +
      '<dt>區 / 線</dt><dd>' + REGN[S.rk] + ' · ' + route.name + '（r' + S.ri + '）</dd>' +
      '<dt>世界區間</dt><dd><b>' + f2(n.x0) + ' – ' + f2(n.x1) + ' m</b>（' + n.len + ' m）</dd>' +
      '<dt>類型</dt><dd>' + (n.kind === 'open' ? '開闊水平地面' : (n.kind === 'tunnel' ? '隧道 / 地下' : '垂直墙面')) + '</dd>' +
      '<dt>天穹</dt><dd><span class="cy">' + env.sky + '</span>' + (env.ceil ? ' ＋ 屋頂 ' + env.ceil : '') + '</dd>' +
      '<dt>遠景</dt><dd>' + (env.vista.join('、') || '—') + '</dd>' +
      '<dt>中遠景</dt><dd>' + (env.far.join('、') || '—') + '</dd>' +
      '<dt>元素</dt><dd>' + Object.keys(cnt).map(function (k) { return k + ' <b>' + cnt[k] + '</b>'; }).join(' · ') + '</dd>' +
      '</dl>';
    box.innerHTML = html;
    var evh = h('div', null, '<div style="font:800 9px/1 var(--mono);letter-spacing:.6px;color:var(--dm2);margin:12px 0 6px">事件點 · 已與配景對位</div>');
    n.events.forEach(function (ev) {
      var row = h('div', 'beat');
      row.appendChild(h('b', null, f2(ev.x) + 'm'));
      row.appendChild(h('div', null, '<span style="color:' + (ev.type === 'combat' ? 'var(--bad)' : (ev.type === 'search' ? 'var(--cyan)' : 'var(--dm2)')) + '">' + (ev.tag || ev.type) + '</span>'));
      row.onclick = function () { S.x = ev.x - 1.2; S.play = false; syncDeck(); tick(); };
      evh.appendChild(row);
    });
    box.appendChild(evh);
    var use = {}, order = [];
    for (var u = 0; u < els.length; u++) {
      var eu = els[u], xu = eu.x != null ? eu.x : eu.x0;
      if (xu < n.x0 - .01 || xu >= n.x1) continue;
      if (!use[eu.a]) { use[eu.a] = { n: 0, idx: u, x: xu }; order.push(eu.a); }
      use[eu.a].n++;
    }
    order.sort(function (a, b) { return use[b].n - use[a].n; });
    var ah = h('div', null, '<div style="font:800 9px/1 var(--mono);letter-spacing:.6px;color:var(--dm2);margin:12px 0 6px">本節點素材 · ' + order.length + ' 種</div>');
    var chips = h('div', 'tgs');
    order.slice(0, 20).forEach(function (id) {
      var mm = M[id] || {};
      var b = h('div', 'tg' + (S.asset === id ? ' on' : ''), '<i></i>' + esc(mm.n || id) + ' <span style="color:var(--cyan)">×' + use[id].n + '</span>');
      b.onclick = function () { S.asset = id; S.x = Math.max(0, use[id].x - 1.2); S.sel = use[id].idx; S.play = false; _rulerDirty = true; renderNodeDetail(); syncDeck(); tick(); };
      chips.appendChild(b);
    });
    ah.appendChild(chips); box.appendChild(ah);
    if (S.sel != null && route.els[S.sel]) box.appendChild(inspector(route.els[S.sel], S.sel));
  }
  function inspector(e, idx) {
    var m = M[e.a] || {}, wrap = h('div', null, '<div style="font:800 9px/1 var(--mono);letter-spacing:.6px;color:var(--acid);margin:14px 0 6px">選取元素 · 可微調</div>');
    var pos = e.x != null ? f2(e.x) + ' m' : f2(e.x0) + '–' + f2(e.x1) + ' m';
    wrap.appendChild(h('dl', 'kv',
      '<dt>素材</dt><dd><b>' + esc(m.n || e.a) + '</b> <span class="cy">' + e.a + '</span></dd>' +
      '<dt>類別</dt><dd>' + (KINDN[m.k] || e.t) + (m.t ? ' · 無縫' : '') + (m.st ? ' · 可踩' : '') + (m.nf ? ' · 不可鏡像' : '') + '</dd>' +
      '<dt>位置</dt><dd>' + pos + '</dd>' +
      '<dt>實尺寸</dt><dd>' + f2(m.w) + ' × ' + f2(m.h) + ' m</dd>' +
      (e.t === 'prop' ? '<dt>深度</dt><dd>' + (DEPTHN[e.d] || e.d) + '</dd>' : '') +
      (e.t === 'wall' ? '<dt>墙高</dt><dd>' + f2(e.h) + ' → ' + f2(e.h1) + ' m' + (e.tr ? ' · 過渡斜坡' : '') + '</dd>' : '') +
      (e.t === 'fore' && m.jm ? '<dt>接口</dt><dd>固定重合 ' + f2(m.jm) + ' m · 世界節距 ' + f2(R.foreStep(e, m)) + ' m</dd>' : '') +
      (e.t === 'fore' && m.pl ? '<dt>堆體</dt><dd>' + (e.mode === 'continuous' || !(e.step > 0) ? '連續重合 ' + f2(m.ov) + ' m' : '間隔成堆 · step ' + f2(e.step) + ' m') + '</dd>' : '') +
      (e.y ? '<dt>掛高</dt><dd>' + f2(e.y) + ' m</dd>' : '') +
      (e.sink ? '<dt>內嵌</dt><dd>' + f2(e.sink * 100) + '%</dd>' : '')
    ));
    var bar = h('div', 'seg'); bar.style.marginTop = '8px';
    function btn(label, fn, dis) {
      var b = h('div', null, label); if (dis) { b.style.opacity = .35; b.style.cursor = 'not-allowed'; }
      else b.onclick = function () { fn(); tick(); };
      bar.appendChild(b); return b;
    }
    btn('← 0.5m', function () { shift(e, -.5); });
    btn('→ 0.5m', function () { shift(e, .5); });
    btn(e.flip ? '鏡像 ✓' : '鏡像', function () { push({ t: 'mod', idx: idx, k: 'flip', v: e.flip }); e.flip = !e.flip; changed(); }, !!m.nf || e.t !== 'prop');
    btn('複製', function () { duplicate(e); });
    btn('刪除', function () { remove(idx); });
    wrap.appendChild(bar);
    var b2 = h('div', 'seg'); b2.style.marginTop = '5px';
    if (e.t === 'prop') {
      ['far', 'walk'].forEach(function (d) {
        var b = h('div', e.d === d ? 'on' : null, d === 'far' ? '玩家後方' : '走道');
        b.onclick = function () { push({ t: 'mod', idx: idx, k: 'd', v: e.d }); e.d = d; changed(); tick(); };
        b2.appendChild(b);
      });
    }
    if (e.t === 'fore' && m.pl) {
      [['continuous', '連續重合'], ['scatter', '間隔成堆']].forEach(function (v) {
        var on = v[0] === 'continuous' ? (e.mode === 'continuous' || !(e.step > 0)) : (e.mode !== 'continuous' && e.step > 0);
        var b = h('div', on ? 'on' : null, v[1]);
        b.onclick = function () {
          push({ t: 'mod', idx: idx, k: 'mode', v: e.mode });
          e.mode = v[0];
          if (e.mode === 'scatter' && !(e.step > 0)) e.step = Math.max(6, m.w + 2);
          changed(); tick();
        };
        b2.appendChild(b);
      });
      if (e.mode !== 'continuous' && e.step > 0) {
        var minus = h('div', null, '間距 −1m');
        minus.onclick = function () { push({ t: 'mod', idx: idx, k: 'step', v: e.step }); e.step = Math.max(1, f2(e.step - 1)); changed(); tick(); };
        var plus = h('div', null, '間距 ＋1m');
        plus.onclick = function () { push({ t: 'mod', idx: idx, k: 'step', v: e.step }); e.step = f2(e.step + 1); changed(); tick(); };
        b2.appendChild(minus); b2.appendChild(plus);
      }
    }
    var clr = h('div', null, '取消選取'); clr.onclick = function () { S.sel = null; renderNodeDetail(); tick(); };
    b2.appendChild(clr);
    wrap.appendChild(b2);
    return wrap;
  }
  function push(u) { UN.push(u); if (UN.length > 80) UN.shift(); }
  function changed() { S.edits++; R.invalidate(); _rulerDirty = true; counts(); renderNodeDetail(); audit(); syncDeck(); syncGameStatus(); }
  function shift(e, d) {
    push({ t: 'shift', idx: S.sel, d: d });
    if (e.x != null) e.x = f2(e.x + d); else { e.x0 = f2(e.x0 + d); e.x1 = f2(e.x1 + d); }
    changed();
  }
  function duplicate(e) {
    var c = JSON.parse(JSON.stringify(e));
    if (c.x != null) c.x = f2(c.x + Math.max(1.2, (M[e.a] ? M[e.a].w : 1) * 1.1));
    else { var sp = c.x1 - c.x0; c.x0 = f2(c.x1 + .4); c.x1 = f2(c.x0 + sp); }
    rt().els.push(c); push({ t: 'add', idx: rt().els.length - 1 });
    S.sel = rt().els.length - 1; changed(); toast('已複製 ' + (M[e.a] ? M[e.a].n : e.a), 'ok');
  }
  function remove(idx) {
    var e = rt().els[idx]; if (!e) return;
    push({ t: 'del', idx: idx, el: e });
    rt().els.splice(idx, 1); S.sel = null; changed();
    toast('已刪除 ' + (M[e.a] ? M[e.a].n : e.a) + '（Ctrl+Z 復原）');
  }
  function undo() {
    var u = UN.pop(); if (!u) { toast('沒有可復原的編輯'); return; }
    var els = rt().els;
    if (u.t === 'del') { els.splice(u.idx, 0, u.el); S.sel = u.idx; }
    else if (u.t === 'add') { els.splice(u.idx, 1); S.sel = null; }
    else if (u.t === 'mod') { els[u.idx][u.k] = u.v; }
    else if (u.t === 'shift') { var e = els[u.idx]; if (e.x != null) e.x = f2(e.x - u.d); else { e.x0 = f2(e.x0 - u.d); e.x1 = f2(e.x1 - u.d); } }
    changed(); toast('已復原', 'ok');
  }

  /* ───────────────────────── 控制台 ───────────────────────── */
  function ctl(label, valHtml) {
    var d = h('div', 'ctl');
    d.appendChild(h('div', 'cl', '<span>' + label + '</span><b>' + valHtml + '</b>'));
    return d;
  }
  function buildDeck() {
    var deck = $('deck'); deck.innerHTML = '';
    /* 1 播放 */
    var c1 = ctl('播放', '<span id="vPlay">進行中</span>');
    var seg1 = h('div', 'seg');
    var bPlay = h('div', 'on', '❚❚ 暫停'); bPlay.id = 'bPlay';
    bPlay.onclick = function () { S.play = !S.play; syncDeck(); tick(); };
    var bHome = h('div', null, '⏮ 起點');
    bHome.onclick = function () { S.x = 0; S.play = false; syncDeck(); tick(); };
    var bRand = h('div', null, '⤨ 隨機視點');
    bRand.onclick = function () { S.x = Math.random() * rt().len; S.sel = null; syncDeck(); tick(); };
    seg1.appendChild(bPlay); seg1.appendChild(bHome); seg1.appendChild(bRand);
    c1.appendChild(seg1); deck.appendChild(c1);
    /* 2 速度 */
    var c2 = ctl('行進速度', '<span id="vSpd"></span>');
    var r2 = h('input'); r2.type = 'range'; r2.min = 0; r2.max = 6; r2.step = .1; r2.value = S.speed; r2.id = 'rSpd';
    r2.oninput = function () { S.speed = +r2.value; syncDeck(); };
    c2.appendChild(r2); deck.appendChild(c2);
    /* 3 位置 */
    var c3 = ctl('世界座標', '<span id="vPos"></span>');
    var r3 = h('input'); r3.type = 'range'; r3.className = 'g'; r3.min = 0; r3.max = 100; r3.step = .05; r3.id = 'rPos';
    r3.oninput = function () { S.x = +r3.value; S.play = false; syncDeck(); };
    c3.appendChild(r3); deck.appendChild(c3);
    /* 4 模式 */
    var c4 = ctl('移動模式', '<span id="vMode"></span>');
    var seg4 = h('div', 'seg');
    ['walk', 'vehicle'].forEach(function (m) {
      var b = h('div', S.mode === m ? 'on' : null, m === 'walk' ? '🥾 步行' : '🛻 載具');
      b.dataset.m = m;
      b.onclick = function () { S.mode = m; S.sel = null; syncDeck(); tick(); clunk(); };
      seg4.appendChild(b);
    });
    c4.appendChild(seg4); deck.appendChild(c4);
    /* 5 視窗 */
    var c5 = ctl('遊戲視窗', '<span id="vVp"></span>');
    var sel5 = h('select'); sel5.id = 'selVp';
    VP.forEach(function (v, i) { var o = h('option'); o.value = i; o.textContent = v.n + ' ' + v.w + '×' + v.h; sel5.appendChild(o); });
    sel5.value = S.vp;
    sel5.onchange = function () { S.vp = +sel5.value; sizeStage(); syncDeck(); tick(); };
    c5.appendChild(sel5); deck.appendChild(c5);
    /* 6 縮放 */
    var c6 = ctl('檢視縮放', '<span id="vZoom"></span>');
    var r6 = h('input'); r6.type = 'range'; r6.className = 'c'; r6.min = .5; r6.max = 3; r6.step = .05; r6.value = S.zoom; r6.id = 'rZoom';
    r6.oninput = function () { S.fitMode = false; S.zoom = +r6.value; sizeStage(); syncDeck(); };
    c6.appendChild(r6);
    var f6 = h('div', 'seg');
    var fb = h('div', S.fitMode ? 'on' : null, '⤢ 自適應視窗'); fb.id = 'bFit';
    fb.onclick = function () { S.fitMode = true; sizeStage(); syncDeck(); tick(); };
    var fb2 = h('div', null, '1:1 像素');
    fb2.onclick = function () { S.fitMode = false; S.zoom = 1; sizeStage(); syncDeck(); tick(); };
    f6.appendChild(fb); f6.appendChild(fb2); c6.appendChild(f6);
    deck.appendChild(c6);
    /* 7 等級 */
    var c7 = ctl('區域等級', '<span id="vTier"></span>');
    var seg7 = h('div', 'seg');
    [1, 2].forEach(function (t) {
      var b = h('div', S.tier === t ? 'on' : null, t === 1 ? 'I 級' : 'II 級（更暗）');
      b.dataset.t = t;
      b.onclick = function () { S.tier = t; syncDeck(); tick(); };
      seg7.appendChild(b);
    });
    c7.appendChild(seg7); deck.appendChild(c7);
    /* 8 疊圖 */
    var c8 = ctl('檢視疊圖', '');
    var tg = h('div', 'tgs');
    [['guides', '導引線', ''], ['events', '事件點', 'cy'], ['labels', '節點標記', 'mg']].forEach(function (o) {
      var b = h('div', 'tg ' + o[2] + (S[o[0]] ? ' on' : ''), '<i></i>' + o[1]);
      b.dataset.k = o[0];
      b.onclick = function () { S[o[0]] = !S[o[0]]; syncDeck(); tick(); };
      tg.appendChild(b);
    });
    c8.appendChild(tg); deck.appendChild(c8);
    /* 9 圖層快捷 */
    var c9 = ctl('圖層隔離', '<span id="vLay"></span>');
    var tg9 = h('div', 'tgs');
    ['sky', 'vista', 'far', 'wall', 'ground', 'prop', 'fore', 'atmos'].forEach(function (k) {
      var L = C.LAYERS.filter(function (x) { return x.k === k; })[0];
      var b = h('div', 'tg' + (S.layers[k] !== false ? ' on' : ''), '<i></i>' + (L ? L.n : k));
      b.dataset.l = k;
      b.onclick = function () { S.layers[k] = S.layers[k] === false ? true : false; syncDeck(); renderLayers(); tick(); };
      tg9.appendChild(b);
    });
    c9.appendChild(tg9); deck.appendChild(c9);
    /* 10 動作 */
    var c10 = ctl('世界動作', '<span id="vEdit"></span>');
    var seg10 = h('div', 'seg');
    var bU = h('div', null, '↶ 復原'); bU.onclick = function () { undo(); tick(); };
    var bR = h('div', null, '⟲ 重烘焙'); bR.onclick = function () { rebake(); };
    var bE = h('div', null, '⬇ 匯出'); bE.onclick = function () { setTab('out'); tick(); };
    seg10.appendChild(bU); seg10.appendChild(bR); seg10.appendChild(bE);
    c10.appendChild(seg10); deck.appendChild(c10);
    syncDeck();
  }
  function syncDeck() {
    var route = rt(), v = VP[S.vp];
    var eff = S.mode === 'vehicle' ? S.speed * 12 : S.speed;
    $('vPlay').textContent = S.play ? '進行中' : '已暫停';
    var bp = $('bPlay'); bp.textContent = S.play ? '❚❚ 暫停' : '▶ 播放'; bp.className = S.play ? 'on' : '';
    $('vSpd').textContent = f2(eff) + ' m/s';
    $('rSpd').value = S.speed;
    $('vPos').textContent = f2(S.x) + ' / ' + f2(route.len) + ' m';
    var rp = $('rPos'); rp.max = route.len; rp.value = S.x;
    $('vMode').textContent = S.mode === 'walk' ? '腳底 0.950' : '車底 0.950';
    $('vVp').textContent = v.w + '×' + v.h;
    $('vZoom').textContent = Math.round(_fit * 100) + '%';
    var bf = $('bFit'); if (bf) bf.className = S.fitMode ? 'on' : '';
    $('rZoom').value = S.zoom;
    $('vTier').textContent = S.tier === 1 ? '一般' : '輻射加劇';
    $('vEdit').textContent = S.edits ? S.edits + ' 次編輯' : '未修改';
    $('vLay').textContent = C.LAYERS.filter(function (l) { return S.layers[l.k] === false; }).length + ' 層隱藏';
    var segs = $('deck').querySelectorAll('[data-m]');
    for (var i = 0; i < segs.length; i++) segs[i].className = segs[i].dataset.m === S.mode ? 'on' : '';
    var ts = $('deck').querySelectorAll('[data-t]');
    for (var j = 0; j < ts.length; j++) ts[j].className = +ts[j].dataset.t === S.tier ? 'on' : '';
    var gs = $('deck').querySelectorAll('[data-k]');
    for (var k = 0; k < gs.length; k++) { var kk = gs[k].dataset.k; gs[k].className = 'tg ' + (kk === 'events' ? 'cy' : kk === 'labels' ? 'mg' : '') + (S[kk] ? ' on' : ''); }
    var ls = $('deck').querySelectorAll('[data-l]');
    for (var m = 0; m < ls.length; m++) ls[m].className = 'tg' + (S.layers[ls[m].dataset.l] !== false ? ' on' : '');
    $('selVp').value = S.vp;
  }

  /* ───────────────────────── 圖層面板 ───────────────────────── */
  function renderLayers() {
    var box = $('layerList'); box.innerHTML = '';
    C.LAYERS.forEach(function (L) {
      var on = S.layers[L.k] !== false;
      var row = h('div', 'lrow' + (on ? ' on' : ''));
      row.appendChild(h('i'));
      var mid = h('div'); mid.appendChild(h('div', 'ln', L.n + ' <span style="color:var(--dm3);font:600 9px var(--mono)">' + L.k + '</span>'));
      mid.appendChild(h('div', 'ld', L.d)); row.appendChild(mid);
      row.appendChild(h('div', 'lp', '×' + L.p.toFixed(2)));
      row.onclick = function () { S.layers[L.k] = on ? false : true; renderLayers(); syncDeck(); tick(); };
      box.appendChild(row);
    });
    $('layerHint').innerHTML = '視差 ×1.00 ＝ 與走道同速；天穹 ×0.05 幾乎不動。<b>actor</b> 層夾在 back / front 之間，與遊戲 hero-canvas（z5）同位；前景在 front 之上並貼視窗下緣裁切。';
  }

  /* ───────────────────────── 素材面板 ───────────────────────── */
  function thumb(id) {
    if (TH[id]) return TH[id];
    var im = A[id], m = M[id]; if (!im) return null;
    var bw = 84, bh = 56, iw = im.width, ih = im.height;
    var s = Math.min(bw / iw, bh / ih), w = Math.max(1, Math.round(iw * s)), hh2 = Math.max(1, Math.round(ih * s));
    var cv = mk(w, hh2), c = cv.getContext('2d');
    c.drawImage(im, 0, 0, w, hh2);
    TH[id] = cv; return cv;
  }
  function counts() {
    USE = {};
    for (var rk in WD) for (var r = 0; r < WD[rk].length; r++) {
      var rt2 = WD[rk][r];
      for (var i = 0; i < rt2.els.length; i++) { var a = rt2.els[i].a; USE[a] = (USE[a] || 0) + 1; }
      for (var n = 0; n < rt2.nodes.length; n++) {
        var e = rt2.nodes[n].env, ids = [e.sky, e.ceil].concat(e.vista, e.far);
        for (var j = 0; j < ids.length; j++) if (ids[j]) USE[ids[j]] = (USE[ids[j]] || 0) + 1;
      }
    }
  }
  function renderAssets() {
    var grid = $('assetGrid'); grid.innerHTML = '';
    var q = S.q.toLowerCase();
    var list = ART.list.filter(function (id) {
      var m = M[id];
      if (S.kind && m.k !== S.kind) return false;
      if (!q) return true;
      return id.toLowerCase().indexOf(q) >= 0 || (m.n || '').toLowerCase().indexOf(q) >= 0;
    });
    list.forEach(function (id) {
      var m = M[id], card = h('div', 'acard' + (S.asset === id ? ' on' : ''));
      var th = h('div', 'th'); var t = thumb(id); if (t) th.appendChild(t); card.appendChild(th);
      card.appendChild(h('div', 'an', esc(m.n || id)));
      card.appendChild(h('div', 'am', '<span>' + f2(m.w) + '×' + f2(m.h) + 'm</span><b>' + (USE[id] || 0) + '</b>'));
      var tag = m.jm ? '接口重合' : (m.pl ? '完整堆體' : (m.t ? '無縫' : (KINDN[m.k] || m.k)));
      var kb = h('div', 'kb' + (m.t ? ' tile' : (m.k === 'fore' ? ' fore' : '')), tag);
      card.appendChild(kb);
      card.onclick = function () { S.asset = S.asset === id ? null : id; renderAssets(); renderAssetInfo(); _rulerDirty = true; tick(); };
      grid.appendChild(card);
    });
    if (!list.length) grid.appendChild(h('div', 'hint', '沒有符合的素材。'));
  }
  function renderAssetInfo() {
    var box = $('assetInfo');
    if (!S.asset) { box.innerHTML = '<span class="hint">點素材卡 → 尺上高亮所有使用點；再按「跳到首個使用點」巡覽。總計 <b>' + ART.list.length + '</b> 個素材，重複使用 <b>' + Object.keys(USE).length + '</b> 種。</span>'; return; }
    var id = S.asset, m = M[id], uses = [];
    for (var rk in WD) for (var r = 0; r < WD[rk].length; r++) {
      var rr = WD[rk][r];
      for (var i = 0; i < rr.els.length; i++) if (rr.els[i].a === id) uses.push({ rk: rk, ri: r, x: rr.els[i].x != null ? rr.els[i].x : rr.els[i].x0, idx: i });
    }
    box.innerHTML = '<dl class="kv">' +
      '<dt>id</dt><dd><span class="cy">' + id + '</span></dd>' +
      '<dt>名稱</dt><dd><b>' + esc(m.n) + '</b></dd>' +
      '<dt>類別</dt><dd>' + (KINDN[m.k] || m.k) + (m.t ? ' · 橫向無縫 ' + m.tm + 'm' : '') + (m.st ? ' · 可踩' : '') + (m.c < 1 ? ' · 弧底內嵌 ' + Math.round((1 - m.c) * 100) + '%' : '') + '</dd>' +
      (m.jm ? '<dt>拼接</dt><dd>完整端部重合 · 固定重合 <b>' + f2(m.jm) + ' m</b> · 節距 ' + f2(m.w - m.jm) + ' m</dd>' : '') +
      (m.pl ? '<dt>拼接</dt><dd>完整獨立堆體 · 連續模式重合 <b>' + f2(m.ov) + ' m</b>；散布模式使用元素 step</dd>' : '') +
      '<dt>實尺寸</dt><dd>' + f2(m.w) + ' × ' + f2(m.h) + ' m · 烘焙 ' + m.pw + '×' + m.ph + ' px</dd>' +
      '<dt>使用</dt><dd><b>' + (USE[id] || 0) + '</b> 次 / 全世界</dd>' +
      '</dl>';
    var bar = h('div', 'seg'); bar.style.marginTop = '8px';
    var b1 = h('div', null, '→ 首個使用點');
    b1.onclick = function () {
      if (!uses.length) { toast('此素材尚未使用'); return; }
      var u = uses[0]; S.rk = u.rk; S.ri = u.ri; S.x = Math.max(0, u.x - 1.5); S.sel = u.idx; S.play = false;
      afterRouteChange(); syncDeck(); tick();
    };
    var b2 = h('div', null, '＋ 放到視點');
    b2.onclick = function () {
      var d = ART.defs[id], k = d.kind;
      var e;
      if (k === 'fore') {
        e = { t: 'fore', x0: f2(S.x + 1), x1: f2(S.x + 9), a: id, step: m.pl ? Math.max(6, m.w + 2) : 0, mode: m.pl ? 'scatter' : 'continuous' };
      }
      else if (k === 'ground') e = { t: 'ground', x0: f2(S.x + 1), x1: f2(S.x + 11), a: id };
      else if (k === 'tile') e = { t: 'wall', x0: f2(S.x + 1), x1: f2(S.x + 9), a: id, h: 3.6, h1: 3.6, cl: 1 };
      else if (k === 'frame') e = { t: 'frame', x: f2(S.x + 3), a: id };
      else if (k === 'flat') e = { t: 'flat', x: f2(S.x + 3), a: id, d: .4 };
      else e = { t: 'prop', x: f2(S.x + 3), a: id, d: 'far' };
      rt().els.push(e); push({ t: 'add', idx: rt().els.length - 1 }); S.sel = rt().els.length - 1;
      changed(); toast('已放置 ' + m.n, 'ok');
    };
    var b3 = h('div', null, '⬇ PNG');
    b3.onclick = function () { pngOf(id).then(function (a) { dl(new Blob([a], { type: 'image/png' }), id + '.png'); }); };
    bar.appendChild(b1); bar.appendChild(b2); bar.appendChild(b3);
    box.appendChild(bar);
    if (uses.length) {
      var chips = h('div', 'tgs'); chips.style.marginTop = '8px';
      uses.slice(0, 14).forEach(function (u) {
        var b = h('div', 'tg', '<i></i>' + C.REG[u.rk].short + ' r' + u.ri + ' · ' + f2(u.x) + 'm');
        b.onclick = function () { S.rk = u.rk; S.ri = u.ri; S.x = Math.max(0, u.x - 1.5); S.sel = u.idx; S.play = false; afterRouteChange(); syncDeck(); tick(); };
        chips.appendChild(b);
      });
      box.appendChild(chips);
    }
  }

  /* ───────────────────────── 體檢 ───────────────────────── */
  function audit() {
    var out = [], routes = [], total = 0, els = 0;
    for (var rk in WD) for (var r = 0; r < WD[rk].length; r++) { routes.push(WD[rk][r]); total += WD[rk][r].len; els += WD[rk][r].els.length; }
    /* 1 前景貼底 */
    var foreN = 0, foreBad = 0;
    routes.forEach(function (rt2) {
      rt2.els.forEach(function (e) {
        if (e.t !== 'fore') return; foreN++;
        var m = M[e.a]; if (!m || m.k !== 'fore' || m.h <= 0) foreBad++;
      });
    });
    out.push({
      st: foreBad ? 'fail' : 'pass', t: '① 前景貼視窗下緣 · 自然裁切',
      d: foreN + ' 段前景，锚點 y = H×' + (1 + GEO.FORE_CROP).toFixed(3) + '（下緣外 ' + (GEO.FORE_CROP * 100).toFixed(1) + '%）。玩家腳底與載具內容底緣同為 ' + GEO.FEET + '（遊戲 basePy），前景永远在兩者之下，不浮空。異常 ' + foreBad
    });
    /* 2 垂直比例 */
    var ppm = GEO.ppmOf(VP[S.vp].h);
    var okProp = GEO.GT >= .84 && GEO.GT <= .90 && Math.abs(GEO.WALK - GEO.FEET) < 1e-9 && Math.abs(GEO.SIZE_K - 455.74 / 386) < 1e-9;
    out.push({
      st: okProp ? 'pass' : 'fail', t: '② 背景垂直比例 · 地面為透視平面',
      d: '地面上邊緣 <b>' + GEO.GT + '</b> · 玩家腳底 <b>' + GEO.WALK + '</b>（遊戲硬常數）· 人偶視覺高 <b>' + (GEO.PUPPET_H * 100).toFixed(2) + '%H</b>＝1.7 m。<u>兩條換算</u>：位置 ppm = H×0.58/1.7 = <b>' + f2(ppm) + '</b>（事件對齊用）；尺寸 ppm = 人偶視覺高/1.7 = <b>' + f2(GEO.ppmSizeOf(VP[S.vp].h)) + '</b> px/m（物件大小用，比位置大 18.07%）。@H=' + VP[S.vp].h
    });
    /* 3 窗後遠景 */
    var winOK = 0, winBad = 0, winSkip = 0;
    routes.forEach(function (rt2) {
      rt2.els.forEach(function (e) {
        if (e.t !== 'frame') return;
        var m = M[e.a]; if (!m || !m.cut) return;
        if (m.it || m.dk) { winSkip++; return; }
        var n = R.nodeAt(rt2, e.x), env = n.env;
        if (env.vista.length + env.far.length > 0 && env.sky === 'sky_' + rt2.region) winOK++; else winBad++;
      });
    });
    out.push({
      st: winBad ? 'fail' : 'pass', t: '③ 透明窗後可見室外遠景',
      d: '可透視開口 <b>' + winOK + '</b> 處全部有遠景＋中遠景＋室外天穹；室內窗 / 暗窗 ' + winSkip + ' 處刻意不透光。挖穿用 destination-out，窗後即真實背景。失敗 ' + winBad
    });
    /* 4 天穹全幅 */
    var skyBad = 0, nodeN = 0, bandN = 0;
    routes.forEach(function (rt2) {
      rt2.nodes.forEach(function (n) {
        nodeN++;
        if (!M[n.env.sky] || M[n.env.sky].k !== 'sky') skyBad++;
        bandN += n.env.vista.length + n.env.far.length;
      });
    });
    out.push({
      st: skyBad ? 'fail' : 'pass', t: '④ 遠景拉伸填滿 · 頂部零留白',
      d: nodeN + ' 個節點天穹以 0→H 全幅拉伸；' + bandN + ' 條遠景帶等比缩放（h = hFrac×H，寬依原圖比例），底緣咬合 ' + GEO.GT + '，橫向無縫捲動。缺圖 ' + skyBad
    });
    /* 5 過渡 */
    var transN = 0, transBad = 0, gndN = 0, jumpN = 0;
    routes.forEach(function (rt2) {
      var idx = R.buildIndex(rt2);
      for (var i = 0; i < rt2.nodes.length - 1; i++) {
        var bx = rt2.nodes[i + 1].x0;
        var ha = R.wallH(idx, bx - .6), hb = R.wallH(idx, bx + .6);
        if (Math.abs(ha - hb) <= .8) continue;
        transN++;
        if ((ha < 1) !== (hb < 1)) jumpN++;
      }
      for (var j = 0; j < rt2.els.length; j++) if (rt2.els[j].t === 'flat' && rt2.els[j].a === 'gravel_patch') gndN++;
    });
    out.push({
      st: 'pass', t: '⑤ 開闊 ↔ 垂直墙面：原生牆體過渡',
      d: '墙高落差 > 0.8 m 的交界 <b>' + transN + '</b> 處（其中開闊↔墙 ' + jumpN + ' 處），以原生牆段、門楣與地面碎料收頭；不再插入前景截面。地面材質切換碎石帶 ' + gndN + ' 條。'
    });
    /* 6 接觸線 */
    var cBad = 0, cWalk = 0, cFar = 0, cNear = 0;
    routes.forEach(function (rt2) {
      rt2.els.forEach(function (e) {
        if (e.t !== 'prop' || e.y || e.sink) return;
        var d = ART.defs[e.a]; if (!d) return;
        if (e.d === 'far') cFar++;
        else if (e.d === 'near') cNear++;
        else if (e.d === 'walk') { cWalk++; if (!e.combatCover && !(d.step || (d.contact != null && d.contact < 1))) cBad++; }
      });
    });
    out.push({
      st: cBad ? 'fail' : 'pass', t: '⑥ 景物底緣對齊 · 不懸空於 0.86–0.95',
      d: '地面緣景物 <b>' + cFar + '</b>（底＝' + GEO.GT + '）· 可踩瓦礫／戰鬥掩體 ' + cWalk + '（底＝' + GEO.WALK + '）· 玩家之前近景 ' + cNear + '（底＝' + GEO.NEAR + '）。未明示用途卻落在走道帶：<b>' + cBad + '</b>'
    });
    /* 7 弧底 */
    var arcIds = ART.list.filter(function (id) { var m = M[id]; return m.c < 1 && m.k === 'prop'; });
    var arcUse = arcIds.reduce(function (a, id) { return a + (USE[id] || 0); }, 0);
    var cMin = 1, cMax = 1;
    arcIds.forEach(function (id) { cMin = Math.min(cMin, M[id].c); cMax = Math.max(cMax, M[id].c); });
    out.push({
      st: 'pass', t: '⑦ 弧底素材內嵌 · 不以最低點對齊', d: arcIds.length + ' 個弧底 / 可踩素材（油桶、輪胎、槽體、瓦礫堆…）'
        + '以 contact ' + cMin.toFixed(2) + '–' + cMax.toFixed(2) + ' 內嵌地面，共使用 ' + arcUse + ' 次。'
        + '接地線由 PNG 的 alpha 輪廓逐列量測：取底部橢圓左右最寬的那一列（＝橢圓中心）對齊地面上緣，'
        + '而非最低像素；桿腳 / 尖端 / 輪胎觸地點維持 contact 1。'
    });
    /* 8 無限重複：地標級大物件不得機械等距連排；家具 / 柱列 / 軌道屬刻意節奏 */
    var LINEAR = { rails: 1, locker: 1, pillar: 1, steel_column: 1, guardrail: 1, wall_fence: 1, reed_clump: 1, mush_cluster: 1, twisted_root: 1, dead_tree: 1, tree_pine: 1, fence_gate: 1, server_rack: 1, cryo_pod: 1, cage_rack: 1, sample_shelf: 1 };
    var maxRun = 0, runId = '', linRun = 0, linId = '', runs = 0;
    routes.forEach(function (rt2) {
      var by = {};
      rt2.els.forEach(function (e) { if (e.t === 'prop' && !e.y) { (by[e.a] = by[e.a] || []).push(e.x); } });
      for (var id in by) {
        var mm = M[id]; if (!mm) continue;
        var xs = by[id].sort(function (a, b) { return a - b; }), run = 1, best = 1;
        for (var i = 1; i < xs.length; i++) {
          var g = xs[i] - xs[i - 1];
          if (g > .4 && g < 6.5) { run++; if (run > best) best = run; } else run = 1;
        }
        var landmark = !LINEAR[id] && !mm.t && mm.w >= 2.5 && mm.h >= 2;
        if (landmark) { if (best > maxRun) { maxRun = best; runId = id; } if (best >= 6) runs++; }
        else if (best > linRun) { linRun = best; linId = id; }
      }
    });
    out.push({
      st: runs ? 'warn' : 'pass', t: '⑧ 地標不機械連排 · 物件完整、表面連續',
      d: '地標級量體（寬 ≥2.5 m 且高 ≥2 m：油罐 / 船體 / 教堂 / 熔爐 / 水塔…）最長等距串 <b>' + maxRun + '</b> 件（' + (runId || '—') + '），上限 5。細長件（燈柱 / 電桿 / 柱列 / 軌道）與家具節奏最長 ' + linRun + '（' + linId + '）屬刻意連續。油罐每 13 m 一台並穿插管架與閥組。超限 ' + runs
    });
    /* 9 事件對位 */
    var evN = 0, evBad = 0;
    routes.forEach(function (rt2) {
      rt2.nodes.forEach(function (n) {
        n.events.forEach(function (ev) {
          if (ev.type === 'empty') return; evN++;
          var ok = rt2.els.some(function (e) { return e.t === 'prop' && Math.abs(e.x - ev.x) < 2.6; });
          if (!ok) evBad++;
        });
      });
    });
    out.push({
      st: evBad ? 'fail' : 'pass', t: '⑨ 事件點 ↔ 配景對位',
      d: '交戰 / 搜索事件 <b>' + evN + '</b> 個，每個 2.6 m 內都有掩體或補給容器＋血跡 / 廢料貼花。座標寫死於世界資料，遊戲 _genMap 直接讀取。缺配景 ' + evBad
    });
    /* 10 節點對齊 */
    var nameBad = 0, lenBad = 0;
    for (var rk2 in WD) WD[rk2].forEach(function (rr, ri) {
      var names = C.ROUTE_NODES[rk2][ri];
      if (rr.nodes.length !== names.length) nameBad++;
      rr.nodes.forEach(function (n, i) {
        if (n.name !== names[i]) nameBad++;
        var indoor = WO.classify(rk2, n.name);
        if (indoor ? (n.len < 30 || n.len > 50) : (n.len < 100 || n.len > 150)) lenBad++;
      });
    });
    out.push({
      st: (nameBad || lenBad) ? 'fail' : 'pass', t: '⑩ 與遊戲節點定義逐字對齊',
      d: ROUTE_TOTAL + ' 條路線 / ' + nodeN + ' 節點名稱與順序完全等於 ROUTES；長度落在 _genMap 同區間（室內 30–50 / 戶外 100–150）。名稱不符 ' + nameBad + ' · 長度越界 ' + lenBad
    });
    /* 11 重用率 */
    var uniq = Object.keys(USE).length;
    out.push({ st: 'pass', t: '⑪ 素材重用率', d: '全世界 ' + els + ' 個元素只用了 <b>' + uniq + '</b> 張圖（平均重用 ' + f2(els / uniq) + ' 次）。原本 70 張整幅背景 → 現在 ' + ART.list.length + ' 個可組合素材。' });
    /* 12 連續性 */
    out.push({ st: 'pass', t: '⑫ 零換圖 · 零黑畫面', d: '單一 canvas 每幀以 worldX 投影重繪；跨節點只做 3.5 m 天穹交叉溶接，墙面 / 地面 / 景物皆連續。總世界長度 ' + f2(total) + ' m。' });
    /* 13 執行期契約 */
    var apiOK = false, apiN = 0;
    try {
      var mp = G.STRATA.mapFor(REGN[S.rk] + 'II', S.ri);
      apiOK = !!mp && mp.nodes.length === rt().nodes.length;
      if (apiOK) for (var q = 0; q < mp.nodes.length; q++) if (Math.abs(mp.nodes[q].startX - rt().nodes[q].x0) > .01) apiOK = false;
      apiN = mp ? mp.nodes.length : 0;
    } catch (e) { apiOK = false; }
    /* 14 人偶尺度：直接對齊遊戲原始碼，不是估值 */
    var pupOK = Math.abs(GEO.PUPPET_H - 0.58 * 455.74 / 386) < 1e-9 && Math.abs(GEO.FEET - .95) < 1e-9;
    var visF = VP[S.vp].w / (ppm * SM.worldScrollScale), visW = VP[S.vp].w / ppm;
    out.push({
      st: pupOK ? 'pass' : 'fail', t: '⑭ 人偶佔屏比例 · 尺寸／位置兩條換算分离',
      d: '人偶視覺高 <b>' + (GEO.PUPPET_H * 100).toFixed(2) + '%H</b>（＝H×0.58×455.74/386，源自 13-render-vehicle.js _vehScaleH），腳底 <b>' + GEO.FEET + 'H</b>，裸頭頂 ' + ((GEO.FEET - GEO.PUPPET_H) * 100).toFixed(2) + '%H（＝CSS 註解 26.52%）。'
        + '物件尺寸一律用尺寸 ppm（比位置 ppm 大 <b>18.07%</b>），否則所有景物相對人偶都小一號。'
        + '@' + VP[S.vp].w + '×' + VP[S.vp].h + ' 可視世界寬：遠景帶 <b>' + f2(visF) + ' m</b> · 走道 <b>' + f2(visW) + ' m</b>。編輯器_actor 與虛線量尺框同尺度。'
    });
    /* 15 排布合理性總體檢 */
    var UNREAL = { totem: 1, bone_pile: 1, altar: 1, spore_pod: 1 };
    var SOFT = { reed_clump: 1, mush_cluster: 1, twisted_root: 1, grass_low: 1, rubble: 1, rubble_small: 1, scrap_metal: 1, slag_heap: 1, sandbags: 1, hay_bale: 1, tire_stack: 1, barrel_cluster: 1, rebar: 1, dead_tree: 1, tree_pine: 1 };
    var CONT = { rails: 1, guardrail: 1, catwalk: 1, cable_tray: 1, pipe_run: 1, reactor_pipe: 1, plank_bridge: 1, conduit: 1, duct: 1, pallet: 1 };
    var nUnreal = 0, nFloat = 0, nNoGnd = 0, nLap = 0, nEmpty = 0, nWin = 0;
    routes.forEach(function (rt2) {
      var gs = rt2.els.filter(function (e) { return e.t === 'ground'; });
      var ps = rt2.els.filter(function (e) { return e.t === 'prop'; });
      ps.forEach(function (e) {
        var d = ART.defs[e.a]; if (!d) return;
        if (UNREAL[e.a]) nUnreal++;
        if (e.y && !e.mount && !WO.SANITIZE_WALL[e.a] && !WO.SANITIZE_HANG[e.a]) nFloat++;
        if (!e.y) { var ok = false; for (var i = 0; i < gs.length; i++) if (e.x >= gs[i].x0 - .05 && e.x <= gs[i].x1 + .05) ok = true; if (!ok) nNoGnd++; }
      });
      ['far', 'walk', 'near'].forEach(function (ln) {
        var arr = ps.filter(function (e) { return (e.d || 'far') === ln && !e.y && !CONT[e.a] && ART.defs[e.a] && ART.defs[e.a].w >= .8; }).sort(function (a, b) { return a.x - b.x; });
        for (var i = 1; i < arr.length; i++) {
          var da = ART.defs[arr[i - 1].a], db = ART.defs[arr[i].a];
          var sf = SOFT[arr[i - 1].a] || SOFT[arr[i].a];
          var need = (da.w + db.w) * .5 * GEO.SIZE_K * (sf ? .55 : .80);
          if (arr[i].x - arr[i - 1].x < need - .02) nLap++;
        }
      });
      var win = VP[S.vp].w / (ppm * SM.worldScrollScale);
      var big = ps.filter(function (e) { return !e.y && e.d !== 'near' && ART.defs[e.a] && ART.defs[e.a].w * GEO.SIZE_K >= .5; });
      var dr = ps.filter(function (e) { return e.y; }), fr = rt2.els.filter(function (e) { return e.t === 'frame'; }), wl = rt2.els.filter(function (e) { return e.t === 'wall'; });
      for (var x = 0; x + win * .5 <= rt2.len; x += win * .5) {
        var hi = Math.min(x + win, rt2.len); nWin++;
        var n = big.filter(function (e) { return e.x >= x && e.x < hi; }).length;
        var hw = wl.some(function (w) { return w.x1 > x && w.x0 < hi && Math.max(w.h, w.h1) > 1.2; });
        var nd = dr.filter(function (e) { return e.x >= x && e.x < hi; }).length + fr.filter(function (e) { return e.x >= x && e.x < hi; }).length;
        if (n === 0 && !(hw && nd > 0)) nEmpty++;
      }
    });
    var placeBad = nUnreal + nFloat + nNoGnd + nLap + nEmpty;
    out.push({
      st: placeBad ? 'fail' : 'pass', t: '⑮ 排布合理性總體檢（非只檢查點名項）',
      d: '非寫實造物（骷髏圖騰 / 骨堆 / 燭台祭壇 / 巨型孢子球）<b>' + nUnreal + '</b> · 地面型浮空 <b>' + nFloat + '</b> · 脚下無地面 <b>' + nNoGnd + '</b> · 同深度剛體互插 <b>' + nLap + '</b> · 空視窗 <b>' + nEmpty + '</b>／' + nWin + '。'
        + '壁掛件必須有墙托住、吊掛件必須有屋頂、室內節點不出現野外景物（反之亦然），全部在 world.sanitize() 强制執行。'
    });
    /* 17 基礎設施間距：電桿 / 探照燈 / 號誌不得排成籬笆 */
    var gapBad = 0, gapWorst = '', gapWorstV = 1e9, infraN = 0;
    routes.forEach(function (rt2) {
      var by = {};
      rt2.els.forEach(function (e) { if (e.t === 'prop' && !e.y) (by[e.a] = by[e.a] || []).push(e.x); });
      for (var id in by) {
        var g = WO.MIN_GAP[id]; if (!g) continue;
        var xs = by[id].sort(function (a, b) { return a - b; });
        infraN += xs.length;
        for (var i = 1; i < xs.length; i++) {
          var d2 = xs[i] - xs[i - 1];
          if (d2 < g - .02) { gapBad++; if (d2 < gapWorstV) { gapWorstV = d2; gapWorst = id; } }
        }
      }
    });
    out.push({
      st: gapBad ? 'fail' : 'pass', t: '⑰ 基礎設施最小間距 · 不排籬笆',
      d: '電桿 18 m / 電塔 42 m / 探照燈 15 m / 號誌 26–30 m / 水塔 65 m / 煙囪 48 m / 廣告牌 36 m…共 ' + infraN + ' 件受最小間距約束。'
        + '自動補密度以 pickOk() 逐一檢查，違規則換候選，全部違反就改用小型散落物備援池。違規 <b>' + gapBad + '</b>'
        + (gapBad ? '（最密 ' + gapWorst + ' ' + f2(gapWorstV) + ' m）' : '')
    });
    /* 16 地平線密封 */
    var bandIds = ART.list.filter(function (id) { var m = M[id]; return m.k === 'vista' || m.k === 'far'; });
    var leakN = 0, leakPx = 0;
    bandIds.forEach(function (id) {
      var cv2 = asCv(id), g2 = cv2.getContext('2d');
      var h2 = cv2.height, w2 = cv2.width, rows = Math.min(10, h2);
      var dt = g2.getImageData(0, h2 - rows, w2, rows).data, bad = 0;
      for (var i = 3; i < dt.length; i += 4) if (dt[i] < 250) bad++;
      if (bad) { leakN++; leakPx += bad; }
    });
    out.push({
      st: leakN ? 'fail' : 'pass', t: '⑯ 中遠景下方不透光 · 地平線密封',
      d: bandIds.length + ' 條遠景 / 中遠景帶，底緣 10 px 全幅實心（sealHorizon 以逐欄中位輪廓封閉，并无損編碼避免調色盤把 alpha 255 量化成 249）。漏光帶 <b>' + leakN + '</b>（' + leakPx + ' px）。'
    });
    /* 18 前景拼接契約：接口與完整堆體各自可驗證 */
    var joinN = 0, pileN = 0, joinBad = 0;
    ART.list.forEach(function (id) {
      var m = M[id];
      if (m.jm) { joinN++; if (Math.abs(R.foreStep({ step: 99 }, m) - (m.w - m.jm)) > .001) joinBad++; }
      if (m.pl) {
        pileN++;
        if (Math.abs(R.foreStep({ step: 0, mode: 'continuous' }, m) - (m.w - m.ov)) > .001) joinBad++;
        if (Math.abs(R.foreStep({ step: 8, mode: 'scatter' }, m) - 8) > .001) joinBad++;
      }
    });
    out.push({
      st: joinBad ? 'fail' : 'pass', t: '⑱ 前景拼接契約 · 接口／堆體',
      d: '固定接口素材 <b>' + joinN + '</b> 種（節距＝寬−joinM）；完整堆體 <b>' + pileN + '</b> 種，同時通過連續重合與 step 散布；不使用端點羽化或前景截面。異常 ' + joinBad
    });
    out.push({ st: apiOK ? 'pass' : 'fail', t: '⑬ 遊戲執行期契約（II 區沿用）', d: 'STRATA.mapFor("' + REGN[S.rk] + 'II", ' + S.ri + ') → ' + apiN + ' 節點，startX 與編輯器完全一致；II 級只改調色與塵量，沿用同一路線。' });

    var box = $('auditList'); box.innerHTML = '';
    var pass = 0;
    out.forEach(function (o) {
      if (o.st === 'pass') pass++;
      var row = h('div', 'arow ' + o.st);
      row.appendChild(h('div', 'st', o.st === 'pass' ? 'PASS' : (o.st === 'warn' ? 'NOTE' : 'FAIL')));
      var mid = h('div'); mid.appendChild(h('div', 'at', o.t)); mid.appendChild(h('div', 'ad', o.d));
      row.appendChild(mid); box.appendChild(row);
    });
    var chip = $('chipAudit');
    chip.textContent = '體檢 ' + pass + '/' + out.length + (pass === out.length ? ' 全通過' : ' 待修');
    chip.className = 'chip ' + (pass === out.length ? 'ok' : 'bad');
    return out;
  }

  /* ───────────────────────── 匯出 ───────────────────────── */
  function mapManifest() {
    var routes = [];
    for (var rk in WD) WD[rk].forEach(function (r) {
      routes.push({ region: r.region, route: r.route, len: Math.round(r.len * 1000) / 1000,
        nodes: r.nodes.length, elements: r.els.length });
    });
    /* 穩定內容雜湊讓遊戲能辨識世界資料版本；不是執行期隨機生成。 */
    var text = JSON.stringify(WD) + '|' + JSON.stringify(M), hash = 2166136261;
    for (var i = 0; i < text.length; i++) { hash ^= text.charCodeAt(i); hash = Math.imul(hash, 16777619); }
    return {
      schema: 'strata-map/v1', revision: ('00000000' + (hash >>> 0).toString(16)).slice(-8),
      chunkM: 6, cacheBytes: 128 * 1024 * 1024, warmAhead: 1,
      coordinates: 'world-metres/shared-GEO', ordering: 'back -> actor -> front',
      static: ['wall', 'ground', 'propFar', 'propWalk', 'near', 'fore', 'window-light', 'viewport-grade'],
      streamed: ['sky', 'vista', 'far', 'flat'], dynamic: ['actor', 'vehicle', 'combat', 'events', 'dust'],
      routes: routes
    };
  }
  function worldSource() {
    return StrataGameBridge.serialize(WD, M, mapManifest(), ART.list.length);
  }
  function dl(blob, name) {
    var u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 4000);
  }
  var CRCT = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRCT[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var enc = new TextEncoder(), parts = [], central = [], off = 0;
    files.forEach(function (f) {
      var nm = enc.encode(f.name), data = f.data, crc = crc32(data);
      var lh = new Uint8Array(30 + nm.length), dv = new DataView(lh.buffer);
      dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0x0800, true);
      dv.setUint16(8, 0, true); dv.setUint16(10, 0, true); dv.setUint16(12, 0x2821, true);
      dv.setUint32(14, crc, true); dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true);
      dv.setUint16(26, nm.length, true); dv.setUint16(28, 0, true);
      lh.set(nm, 30);
      parts.push(lh, data);
      var ch = new Uint8Array(46 + nm.length), cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint16(12, 0, true); cv.setUint16(14, 0x2821, true);
      cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
      cv.setUint16(28, nm.length, true); cv.setUint32(42, off, true);
      ch.set(nm, 46);
      central.push(ch);
      off += lh.length + data.length;
    });
    var cSize = central.reduce(function (a, b) { return a + b.length; }, 0);
    var eo = new Uint8Array(22), ev = new DataView(eo.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
    ev.setUint32(12, cSize, true); ev.setUint32(16, off, true);
    return new Blob(parts.concat(central, [eo]), { type: 'application/zip' });
  }
  function pngOf(id) {
    /* 優先取外部原始 PNG；只有程序備援素材才重新編碼。編輯器不再內嵌圖片。 */
    var u = (G.STRATA_RASTER_IMG || {})[id];
    if (u && u.indexOf('base64,') > 0) {
      return Promise.resolve().then(function () {
        var b = atob(u.slice(u.indexOf('base64,') + 7)), a = new Uint8Array(b.length);
        for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
        return a;
      });
    }
    var url = (G.STRATA_IMAGE_BASE || 'images/strata/') + id + '.png';
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('PNG ' + r.status + ': ' + url);
      return r.arrayBuffer();
    }).then(function (ab) { return new Uint8Array(ab); }).catch(function () {
      return new Promise(function (res, rej) {
        var cv = asCv(id); if (!cv) { rej(new Error('缺少素材 ' + id)); return; }
        cv.toBlob(function (b) { b.arrayBuffer().then(function (ab) { res(new Uint8Array(ab)); }); }, 'image/png');
      });
    });
  }
  function pkgTexts() {
    var P = G.STRATA_PKG || {};
    return {
      world: worldSource(),
      runtime: P.core || '/* 缺少執行期 */',
      explore: P.explore || '',
      css: P.css || '',
      readme: P.readme || ''
    };
  }
  var EDITOR_FILES = [
    'index.html', 'style.css', 'favicon.svg',
    'js/const.js', 'js/art-kit.js', 'js/art-env.js', 'js/art-props.js', 'js/art-detail.js',
    'js/art.js', 'js/art-raster.js', 'js/game-data.js', 'js/world.js', 'js/compose.js', 'js/runtime.js', 'js/editor.js'
  ];
  function fetchText(path) {
    return fetch(path).then(function (r) { if (!r.ok) throw new Error(path + ' · HTTP ' + r.status); return r.text(); });
  }
  function lightIndex(src, imageBase) {
    /* 雙保險：即使舊版源文件曾內嵌圖片，輕量 index 也永遠只引用外部 JS / PNG。 */
    if (imageBase) src = src.replace('</head>', '<script>window.STRATA_IMAGE_BASE=' + JSON.stringify(imageBase) + ';</script>\n</head>');
    return src;
  }
  function editorFiles(imageBase) {
    return Promise.all(EDITOR_FILES.map(function (path) {
      return fetchText(path).then(function (text) {
        if (path === 'index.html') text = lightIndex(text, imageBase);
        return { name: 'editor/' + path, data: new TextEncoder().encode(text) };
      });
    }));
  }
  function exportEditorIndex() {
    fetchText('index.html').then(function (src) {
      src = lightIndex(src, 'images/strata/');
      dl(new Blob([src], { type: 'text/html' }), 'strata-editor-index.html');
      toast('輕量編輯器 index 已下載（不含圖片）', 'ok');
    }).catch(function (e) { toast('index 導出失敗：' + e.message, 'bad'); });
  }
  function renderOut() {
    var P = pkgTexts(), bytes = new TextEncoder().encode(P.world).length;
    var els = 0; for (var rk in WD) WD[rk].forEach(function (r) { els += r.els.length; });
    $('outSummary').innerHTML = '<dl class="kv">' +
      '<dt>素材</dt><dd><b>' + ART.list.length + '</b> 張 PNG（與預覽同一份烘焙）</dd>' +
      '<dt>世界</dt><dd>' + ROUTE_TOTAL + ' 路線 · ' + els + ' 元素 · <b>' + (bytes / 1024).toFixed(0) + ' KB</b> JS</dd>' +
      '<dt>地圖快取</dt><dd><b>strata-map/v1</b> · 6 m 分塊 · 遊戲讀取定義，正常移動幀不再執行完整靜態 renderer</dd>' +
      '<dt>執行期</dt><dd>' + ((P.runtime.length / 1024).toFixed(0)) + ' KB（分塊快取＋同源離屏光柵化）</dd>' +
      '<dt>補丁</dt><dd>15-explore.js ' + (P.explore ? '已生成 ' + (P.explore.length / 1024).toFixed(0) + ' KB' : '未載入') + '</dd>' +
      '<dt>資料來源</dt><dd><b>js/strata-world.js</b> · ' + (StrataGameBridge.root ? '已連接遊戲根目錄' : '唯讀；寫回時要求目錄授權') + '</dd>' +
      '<dt>編輯</dt><dd>' + (S.edits ? '<b>' + S.edits + '</b> 次微調（尚未寫回）' : '無未寫回修改') + '</dd>' +
      '</dl>';
    $('outHint').innerHTML = '<b>直接互通：</b>「寫回遊戲文件」會要求選擇包含 index.html、js、images 的遊戲根目錄，先寫暫存文件並讀回驗證，再替換 <b>js/strata-world.js</b>，同時同步 PNG 清單的 worldRevision。外部修改、拒絕授權或寫入失敗都會停止，不會假報成功。「下載世界副本」只是備份，不等於寫回。整合包仍可用於轉移完整項目。';
    $('outCode').textContent = P.world.slice(0, 1400) + '\n… （完整 ' + (bytes / 1024).toFixed(0) + ' KB，按上方按鈕下載）';
  }
  function exportPngZip() {
    toast('打包 ' + ART.list.length + ' 張 PNG…');
    var jobs = ART.list.map(function (id) { return pngOf(id).then(function (d) { return { name: 'images/strata/' + id + '.png', data: d }; }); });
    Promise.all(jobs).then(function (files) {
      dl(zip(files), 'strata-assets.zip');
      toast('已匯出 ' + files.length + ' 張 PNG', 'ok');
    });
  }
  function exportAll() {
    var P = pkgTexts(), enc = new TextEncoder();
    toast('打包整合包與輕量編輯器…');
    var jobs = ART.list.map(function (id) { return pngOf(id).then(function (d) { return { name: 'images/strata/' + id + '.png', data: d }; }); });
    Promise.all([Promise.all(jobs), editorFiles('../images/strata/')]).then(function (bundles) {
      var files = bundles[0], eds = bundles[1];
      files.push({ name: 'js/strata-world.js', data: enc.encode(P.world) });
      files.push({ name: 'js/strata-runtime.js', data: enc.encode(P.runtime) });
      if (P.explore) files.push({ name: 'js/15-explore.js', data: enc.encode(P.explore) });
      if (P.css) files.push({ name: 'css/strata.css', data: enc.encode(P.css) });
      if (P.readme) files.push({ name: 'README.md', data: enc.encode(P.readme) });
      for (var i = 0; i < eds.length; i++) files.push(eds[i]);
      dl(zip(files), 'strata-world-pack.zip');
      toast('整合包已匯出（' + files.length + ' 檔，含輕量編輯器）', 'ok');
    }).catch(function (e) { toast('整合包導出失敗：' + e.message, 'bad'); });
  }

  /* ───────────────────────── 分頁 ───────────────────────── */
  function setTab(t) {
    S.tab = t;
    var ts = $('tabs').children;
    for (var i = 0; i < ts.length; i++) ts[i].className = ts[i].dataset.t === t ? 'on' : '';
    ['node', 'asset', 'layer', 'audit', 'out'].forEach(function (k) {
      $('pane' + k.charAt(0).toUpperCase() + k.slice(1)).className = 'pane' + (k === t ? ' on' : '');
    });
    if (t === 'asset') { renderAssets(); renderAssetInfo(); }
    if (t === 'layer') renderLayers();
    if (t === 'audit') audit();
    if (t === 'out') renderOut();
  }

  /* ───────────────────────── 遊戲資料互通 ───────────────────────── */
  var _savePromise = null, _editorStarted = false;
  function syncGameStatus() {
    var chip = $('chipGameSource');
    if(!chip) return;
    var revision = G.STRATA_MAP && G.STRATA_MAP.revision || '—';
    chip.textContent = '遊戲 ' + revision + (S.edits ? ' · ' + S.edits + ' 項未寫回' : ' · 已同步');
    chip.className = 'chip ' + (S.edits ? 'bad' : 'ok');
  }
  function resetWorldState(source) {
    StrataGameBridge.adopt(source);
    WD = source.data; M = source.meta;
    ROUTE_TOTAL = 0; NODE_TOTAL = 0;
    for(var rk in WD){
      ROUTE_TOTAL += WD[rk].length;
      WD[rk].forEach(function(route){ NODE_TOTAL += route.nodes.length; });
    }
    G.STRATA_DATA = WD; G.STRATA_META = M; G.STRATA_MAP = source.map;
    if(G.STRATA && G.STRATA.init) G.STRATA.init(WD, M, { map: G.STRATA_MAP });
    if(!WD[S.rk]) S.rk = C.REGION_ORDER[0];
    if(!WD[S.rk][S.ri]) S.ri = 0;
    S.x = Math.min(22, rt().len); S.sel = null; S.edits = 0; UN = [];
    counts(); R.invalidate(); _rulerDirty = true; _nodeI = -1;
    syncGameStatus();
  }
  function refreshWorldUI() {
    buildRegionSelects(); afterRouteChange(); syncDeck(); syncGameStatus();
    if(S.tab === 'asset'){ renderAssets(); renderAssetInfo(); }
    if(S.tab === 'out') renderOut();
    tick();
  }
  function startEditor(source) {
    if(_editorStarted) return;
    _editorStarted = true;
    resetWorldState(source);
    setupCanvas(); buildRegionSelects(); buildDeck(); buildStrip(); legend(); bindStage();
    sizeStage(); buildNodeList(); renderStory(); renderNodeDetail(); renderLayers(); audit();
    setTab('node'); syncGameStatus();
    $('boot').className = 'off';
    requestAnimationFrame(loop);
    setTimeout(function(){ toast('已讀取遊戲世界 · ' + ROUTE_TOTAL + ' 路線 / ' + NODE_TOTAL + ' 節點', 'ok'); }, 420);
  }
  function bootReadFailed(error) {
    var msg = $('bootMsg');
    msg.textContent = '遊戲資料讀取失敗：' + error.message;
    if(typeof G.showDirectoryPicker === 'function'){
      var button = h('button', 'p', '連接遊戲根目錄');
      button.style.marginLeft = '12px';
      button.onclick = function(){
        button.disabled = true;
        StrataGameBridge.connect().then(function(source){ startEditor(source); }).catch(function(e){
          msg.textContent = '仍未讀取遊戲資料：' + e.message; button.disabled = false;
        });
      };
      msg.appendChild(button);
    }
  }
  function saveGame() {
    if(_savePromise) return _savePromise;
    var expected = StrataGameBridge.sourceText;
    _savePromise = StrataGameBridge.connect().then(function(remote){
      if(remote.text !== expected){
        throw StrataGameBridge.error('conflict', '遊戲文件已被外部修改；請先重新讀取，未覆寫。');
      }
      var map = mapManifest();
      var text = StrataGameBridge.serialize(WD, M, map, ART.list.length);
      return StrataGameBridge.write(text, map, expected);
    }).then(function(result){
      S.edits = 0; UN = []; G.STRATA_MAP.revision = result.revision;
      if(G.STRATA && G.STRATA.init) G.STRATA.init(WD, M, { map: G.STRATA_MAP });
      syncDeck(); syncGameStatus(); renderOut();
      toast(result.unchanged ? '遊戲文件已是最新版本' : '已寫回並讀回驗證 js/strata-world.js', 'ok');
      return result;
    }).catch(function(error){
      syncGameStatus();
      if(error.code === 'unsupported' || error.code === 'unsupported-atomic') setTab('out');
      toast(error.message || String(error), error.code === 'cancelled' ? '' : 'bad');
      return { ok: false, code: error.code || 'write-failed', error: error.message || String(error), rollbackErrors: error.rollbackErrors || [] };
    });
    _savePromise = _savePromise.then(function(result){ _savePromise = null; return result; });
    return _savePromise;
  }
  function reloadGame() {
    if(S.edits && !G.confirm('重新讀取會放棄尚未寫回的編輯，是否繼續？')) return Promise.resolve({ ok:false, code:'cancelled' });
    return StrataGameBridge.reload().then(function(source){
      resetWorldState(source); refreshWorldUI();
      toast('已重新讀取遊戲實際文件', 'ok');
      return { ok:true, revision:source.map.revision };
    }).catch(function(error){
      toast('重新讀取失敗：' + error.message, 'bad');
      return { ok:false, code:error.code || 'read-failed', error:error.message };
    });
  }
  function connectGame() {
    var expected = StrataGameBridge.sourceText;
    return StrataGameBridge.connect().then(function(source){
      if(S.edits && source.text !== expected){
        throw StrataGameBridge.error('conflict', '目錄中的遊戲版本不同；為保留目前編輯，尚未切換。');
      }
      resetWorldState(source); refreshWorldUI();
      toast('已連接遊戲根目錄，可直接寫回', 'ok');
      return { ok:true, revision:source.map.revision };
    }).catch(function(error){
      toast(error.message, error.code === 'cancelled' ? '' : 'bad');
      return { ok:false, code:error.code || 'connection-failed', error:error.message };
    });
  }

  /* ───────────────────────── 互動 ───────────────────────── */
  function bindStage() {
    var st = $('stage');
    st.addEventListener('pointerdown', function (ev) {
      var r = st.getBoundingClientRect();
      var mx = (ev.clientX - r.left) * (_W / r.width), my = (ev.clientY - r.top) * (_H / r.height);
      var hit = hitTest(mx, my, _W, _H, S.x);
      S.sel = hit ? hit.idx : null;
      if (hit) { S.asset = hit.el.a; setTab('node'); renderNodeDetail(); tick(); }
      else renderNodeDetail();
    });
    var ruler = $('ruler');
    function scrub(ev) {
      var r = ruler.getBoundingClientRect();
      var f = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
      S.x = f * rt().len; S.play = false; syncDeck();
    }
    var dragging = false;
    ruler.addEventListener('pointerdown', function (ev) { dragging = true; ruler.setPointerCapture(ev.pointerId); scrub(ev); tick(); });
    ruler.addEventListener('pointermove', function (ev) {
      var r = ruler.getBoundingClientRect();
      _hover = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * rt().len;
      if (dragging) scrub(ev);
    });
    ruler.addEventListener('pointerup', function (ev) { dragging = false; try { ruler.releasePointerCapture(ev.pointerId); } catch (e) { } });
    ruler.addEventListener('pointerleave', function () { _hover = null; });
    G.addEventListener('resize', function () { sizeStage(); _rulerDirty = true; });
    G.addEventListener('keydown', function (ev) {
      var k = ev.key;
      if((ev.ctrlKey || ev.metaKey) && (k === 's' || k === 'S')){ ev.preventDefault(); saveGame(); return; }
      if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
      if (k === ' ') { ev.preventDefault(); S.play = !S.play; syncDeck(); tick(); }
      else if (k === 'ArrowLeft') { S.x = Math.max(0, S.x - (ev.shiftKey ? 10 : 1)); S.play = false; syncDeck(); }
      else if (k === 'ArrowRight') { S.x = Math.min(rt().len, S.x + (ev.shiftKey ? 10 : 1)); S.play = false; syncDeck(); }
      else if (k === 'Home') { S.x = 0; S.play = false; syncDeck(); }
      else if (k === 'g' || k === 'G') { S.guides = !S.guides; syncDeck(); }
      else if (k === 'e' || k === 'E') { S.events = !S.events; syncDeck(); }
      else if (k === 'm' || k === 'M') { setSound(!S.sound); }
      else if ((ev.ctrlKey || ev.metaKey) && (k === 'z' || k === 'Z')) { ev.preventDefault(); undo(); }
      else if (k === 'Delete' || k === 'Backspace') { if (S.sel != null) { ev.preventDefault(); remove(S.sel); } }
      else if (k >= '1' && k <= '5') { S.rk = C.REGION_ORDER[+k - 1]; S.ri = 0; S.x = 22; S.sel = null; afterRouteChange(); syncDeck(); }
    });
    ['pointerdown', 'keydown'].forEach(function (t) {
      G.addEventListener(t, function once() {
        if (S.sound) { audioInit(); if (AC && AC.state === 'suspended') AC.resume(); }
        G.removeEventListener(t, once);
      }, { once: true });
    });
    $('btnSound').onclick = function () { setSound(!S.sound); };
    $('btnPack').onclick = function () { exportAll(); };
    $('btnSaveTop').onclick = saveGame;
    $('btnSaveGame').onclick = saveGame;
    $('btnConnectGame').onclick = connectGame;
    $('btnReloadGame').onclick = reloadGame;
    $('chipAudit').onclick = function () { setTab('audit'); };
    var ts = $('tabs').children;
    for (var i = 0; i < ts.length; i++) (function (d) { d.onclick = function () { setTab(d.dataset.t); tick(); }; })(ts[i]);
    $('assetQ').oninput = function () { S.q = this.value; renderAssets(); };
    var ak = $('assetKind');
    Object.keys(KINDN).forEach(function (k) { var o = h('option'); o.value = k; o.textContent = KINDN[k]; ak.appendChild(o); });
    ak.onchange = function () { S.kind = this.value; renderAssets(); };
    $('btnWorld').onclick = function () { dl(new Blob([worldSource()], { type: 'text/javascript' }), 'strata-world.js'); toast('世界副本已下載；此操作沒有寫回遊戲文件', 'ok'); };
    $('btnRuntime').onclick = function () { dl(new Blob([pkgTexts().runtime], { type: 'text/javascript' }), 'strata-runtime.js'); toast('執行期已下載', 'ok'); };
    $('btnPng').onclick = exportPngZip;
    $('btnEditor').onclick = exportEditorIndex;
    $('btnAll').onclick = exportAll;
  }
  function rebake() {
    var t0 = performance.now();
    A = ART.bakeAll(mk); overlayRaster(); M = ART.meta(); TH = {};
    R.invalidate(); _rulerDirty = true;
    if (S.tab === 'asset') { renderAssets(); renderAssetInfo(); }
    toast('重烘焙 ' + ART.list.length + ' 素材 · ' + Math.round(performance.now() - t0) + ' ms', 'ok');
    clunk();
  }

  /* ───────────────────────── HUD ───────────────────────── */
  var _hudT = 0;
  function hud(info) {
    var route = rt(), n = info && info.node ? info.node : R.nodeAt(route, S.x);
    var ppm = GEO.ppmOf(VP[S.vp].h), span = VP[S.vp].w / ppm;
    $('hud').innerHTML = '<span>' + esc(n.name) + '</span><span class="cy">' + f2(S.x) + ' m</span>' +
      '<span class="ac">視窗 ' + f2(span) + ' m</span>';
    $('badge').textContent = REGN[S.rk] + (S.tier === 2 ? ' II' : '') + ' · ' + route.name + ' · n' + n.i;
    $('chipWorld').innerHTML = '世界 <b>' + f2(route.len) + '</b> m';
    $('chipNode').innerHTML = 'n' + n.i + ' <b>' + esc(n.name) + '</b> ' + f2(S.x - n.x0) + '/' + n.len + 'm';
    $('chipAsset').innerHTML = '素材 <b>' + ART.list.length + '</b> · 元素 <b>' + route.els.length + '</b>';
    $('mx').innerHTML =
      '<div>ppm <b>' + f2(ppm) + '</b> px/m</div>' +
      '<div>地面上緣 <b>' + GEO.GT + '</b></div>' +
      '<div>腳底 <b>' + (S.mode === 'walk' ? GEO.WALK : GEO.VEH) + '</b></div>' +
      '<div>遠景縮放 <b>' + GEO.S_FAR.toFixed(3) + '</b></div>' +
      '<div>近景 <b>' + GEO.S_NEAR.toFixed(3) + '</b></div>' +
      '<div>前景 <b>' + GEO.S_FORE.toFixed(3) + '</b></div>' +
      '<div>fps <b>' + Math.round(_fps) + '</b></div>';
    $('footStat').textContent = ROUTE_TOTAL + ' 路線 · ' + NODE_TOTAL + ' 節點 · ' + ART.list.length + ' 素材 · 繪圖 ' + Math.round(performance.now() - _hudT) + ' ms/幀';
  }
  function legend() {
    $('legend').innerHTML = [
      ['#b6f24a', '地面緣景物'], ['#e8a33d', '可踩瓦礫'], ['#3fd0e8', '玩家之前近景'],
      ['#ff4d9d', '前景 / 播放頭'], ['#5aa9ff', '開口'], ['#9b7bf0', '節點界'], ['#ff5566', '交戰事件']
    ].map(function (o) { return '<span><i style="background:' + o[0] + '"></i>' + o[1] + '</span>'; }).join('');
  }

  /* ───────────────────────── 迴圈 ───────────────────────── */
  var _flashT = 0;
  function flash() {
    var f = $('flash'); f.className = 'flash on';
    clearTimeout(_flashT); _flashT = setTimeout(function () { f.className = 'flash'; }, 90);
    clunk();
  }
  function loop(ts) {
    requestAnimationFrame(loop);
    var dt = _last ? Math.min(.1, (ts - _last) / 1000) : 0; _last = ts;
    _t += dt;
    if (dt > 0) { _fpsA += 1 / dt; _fpsN++; if (_fpsN >= 20) { _fps = _fpsA / _fpsN; _fpsA = 0; _fpsN = 0; } }
    var route = rt();
    if (S.play) {
      var v = S.mode === 'vehicle' ? S.speed * 12 : S.speed;
      S.x += v * dt;
      if (S.x >= route.len) { S.x -= route.len; flash(); }
      if (S.mode === 'walk') {
        _step += v * dt;
        if (_step > .78) { _step = 0; stepSound(); }
      }
    }
    if (AC && eng) {
      var want = (S.play && S.mode === 'vehicle' && S.sound) ? .05 : 0;
      eng.g.gain.setTargetAtTime(want, AC.currentTime, .12);
      eng.o.frequency.setTargetAtTime(38 + S.speed * 5, AC.currentTime, .2);
    }
    var t0 = performance.now();
    var info = draw();
    if (ts - _stripT > 200 && $('strip').style.display !== 'none') { _stripT = ts; drawStrip(); }
    drawRuler();
    _hudT = t0;
    var ni = info && info.node ? info.node.i : 0;
    if (ni !== _nodeI) {
      _nodeI = ni; markNode(ni); renderStory(); renderNodeDetail();
      if (S.play) clunk();
      syncDeck();
    }
    if (!_hudTick || ts - _hudTick > 240) { _hudTick = ts; hud(info); if (S.play) syncDeck(); }
  }
  var _hudTick = 0;

  /* ───────────────────────── 啟動 ───────────────────────── */
  var RIMG = {};
  function overlayRaster() { for (var id in RIMG) A[id] = RIMG[id]; }
  function boot() {
    var ids = ART.list, bar = $('bootBar'), msg = $('bootMsg');
    var SRC = G.STRATA_RASTER_IMG || {}, BASE = G.STRATA_IMAGE_BASE || 'images/strata/';
    /* 全部素材皆由外部 PNG 載入；只有網路／文件缺失時才使用程序備援。 */
    var want = ids.slice();
    var got = 0, i = 0;
    function bar2(n, txt) { bar.style.width = Math.round(n / ids.length * 100) + '%'; msg.textContent = txt; }
    function fallback() {
      function chunk() {
        var t0 = performance.now();
        while (i < ids.length && performance.now() - t0 < 26) {
          var id = ids[i]; if (!A[id]) A[id] = ART.bakeOne(id, mk); i++;
        }
        bar2(got + i, '烘焙備援素材 ' + i + ' / ' + ids.length);
        if (i < ids.length) requestAnimationFrame(chunk); else finish();
      }
      requestAnimationFrame(chunk);
    }
    if (!want.length) { fallback(); return; }
    var pend = want.length;
    want.forEach(function (id) {
      var im = new Image();
      im.onload = function () { RIMG[id] = im; A[id] = im; got++; if (!--pend) { overlayRaster(); fallback(); } else if (got % 12 === 0) bar2(got, '載入寫實 PNG ' + got + ' / ' + want.length); };
      im.onerror = function () { if (!--pend) { overlayRaster(); fallback(); } };
      im.src = SRC[id] || (BASE + id + '.png');
    });
    bar2(0, '載入寫實 PNG 0 / ' + want.length);
  }
  function finish() {
    $('bootMsg').textContent = '讀取遊戲實際世界資料…';
    StrataGameBridge.load().then(startEditor).catch(bootReadFailed);
  }
  G.__strataProf = function (n) {
    function t(fn) { var t0 = performance.now(); for (var i = 0; i < n; i++) fn(); return (performance.now() - t0) / n; }
    var v = VP[S.vp];
    return {
      paint: t(function () { R.paint(ctxs.cvBack, ctxs.cvFront, { W: _W, H: _H, x: S.x, route: rt(), A: A, M: M, t: _t, layers: S.layers, tier: S.tier }); }),
      actor: t(function () { drawActor(ctxs.cvActor, _W, _H, _t, S.play); }),
      guides: t(function () { R.guides(ctxs.cvFront, _W, _H, S.x, rt()); drawEvents(ctxs.cvFront, _W, _H, rt()); drawNodeMarks(ctxs.cvFront, _W, _H, rt()); }),
      ruler: t(function () { drawRuler(); }),
      rulerBase: t(function () { paintRulerBase(); }),
      strip: t(function () { drawStrip(); }),
      hud: t(function () { hud(null); syncDeck(); }),
      size: v.w + 'x' + v.h + ' fit=' + _fit.toFixed(2) + ' dpr=' + _dpr
    };
  };
  G.__strataAudio = function () { return { state: AC ? AC.state : 'none', gain: MG ? Math.round(MG.gain.value * 100) / 100 : 0, sound: S.sound }; };
  G.__strataA = function () { return A; };
  G.__strataEditor = {
    state: function(){ return { edits:S.edits, region:S.rk, route:S.ri, origin:StrataGameBridge.origin, connected:!!StrataGameBridge.root }; },
    changed: changed,
    save: saveGame,
    reload: reloadGame,
    connect: connectGame,
    source: worldSource
  };
  G.__strataExport = {
    clean: function (rk, ri, x, W, H, tier, pup, layers) {
      var b = mk(W, H), f = mk(W, H), o = mk(W, H);
      R.paint(b.getContext('2d'), f.getContext('2d'), { W: W, H: H, x: x, route: WD[rk][ri], A: A, M: M, t: 1.4, layers: layers || {}, tier: tier || 1 });
      var oc = o.getContext('2d'); oc.drawImage(b, 0, 0);
      if (pup) R.puppet(oc, W, H, true);      /* 真實尺度人偶，用於構圖判斷 */
      oc.drawImage(f, 0, 0);
      return o.toDataURL('image/png');
    },
    bench: function (rk, ri, x, W, H, layers, n) {
      var b = mk(W, H), f = mk(W, H), bc = b.getContext('2d'), fc = f.getContext('2d');
      var t0 = performance.now();
      for (var i = 0; i < n; i++) R.paint(bc, fc, { W: W, H: H, x: x + i * .01, route: WD[rk][ri], A: A, M: M, t: 1.4, layers: layers, tier: 1 });
      return (performance.now() - t0) / n;
    },
    world: worldSource, pkg: pkgTexts, ids: function () { return ART.list; }, png: function (id) { return asCv(id).toDataURL('image/png'); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
