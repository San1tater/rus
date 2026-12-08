/* ══════════ world.js ══════════ */
/* ═══════════════════════════════════════════════════════════════════════════
   STRATA WORLD · 05 · 已授權世界腳本
   節點名稱 / 順序與遊戲 ROUTES 逐字一致；長度落在遊戲 _genMap 的同一區間，
   但由雜湊寫死（不隨機輪換）。所有元素以「世界公尺」定位，匯出後遊戲直接讀。
   ═══════════════════════════════════════════════════════════════════════════ */
(function (G) {
  'use strict';
  var C = G.STRATA_CONST, K = G.STRATA_KIT, GEO = C.GEO;
  var RN = C.ROUTE_NODES, REG = C.REG;

  var INDOOR_REGIONS = { factory: 1, lab: 1, core: 1 };
  var OUT_K = /公路|車隊|加油站|收費站|隧道口|集結|小路|農舍|涵洞|山脊|鐵道|信號塔|貨運|灘頭|枯樹林|泥沼|廢船|祭壇|沼心|腐水|孢子|沉沒|外圍|哨塔|高架|通風井|管道區|反應爐|核心|熔爐|卸貨|裝卸|車間|鍋爐|儲油|油罐/;
  var IN_K = /室|門|廳|房|庫|間|井|槽|廊|梯|通道|管道|隧道|檢修|排水|維修|動力|主控|樣本|更衣|消毒|觀察|儲藏|冷凍|動物|電梯|接待/;
  function classify(rk, name) {
    var indoor = !!INDOOR_REGIONS[rk];
    if (OUT_K.test(name)) indoor = false;
    if (IN_K.test(name)) indoor = true;
    return indoor;
  }

  /* ── 節點构建器：全部用節點內公尺座標 ── */
  function B(x0, L, R, els, node) {
    this.x0 = x0; this.L = L; this.R = R; this.els = els; this.node = node;
    this.beats = [];
  }
  B.prototype.at = function (f) { return f * this.L; };
  B.prototype.env = function (sky, vista, far, dust) {
    var ceil = (sky === 'sky_hall' || sky === 'sky_under') ? sky : null;
    var ext = (vista && vista.length) ? ('sky_' + this.node.region) : (ceil || sky);
    this.node.env = { sky: ext, ceil: ceil, vista: vista || [], far: far || [], dust: dust == null ? 1 : dust };
  };
  B.prototype.wall = function (a, z, tile, h, h1) {
    this.els.push({ t: 'wall', x0: this.x0 + a, x1: this.x0 + z, a: tile, h: h, h1: h1 == null ? h : h1, cl: this.node.kind !== 'open' ? 1 : 0 });
  };
  B.prototype.wallAll = function (tile, h) { this.wall(0, this.L, tile, h); };
  B.prototype.gnd = function (a, z, tile) { this.els.push({ t: 'ground', x0: this.x0 + a, x1: this.x0 + z, a: tile }); };
  B.prototype.gndAll = function (tile) { this.gnd(0, this.L, tile); };
  B.prototype.p = function (id, x, d, o) {
    var e = { t: 'prop', x: this.x0 + x, a: id, d: d || 'far' };
    if (o) for (var k in o) e[k] = o[k];
    this.els.push(e); return e;
  };
  B.prototype.row = function (id, a, z, step, d, o) {
    for (var x = a; x <= z + .001; x += step) this.p(id, x, d, o);
  };
  B.prototype.fr = function (id, x, o) {
    var e = { t: 'frame', x: this.x0 + x, a: id };
    if (o) for (var k in o) e[k] = o[k];
    this.els.push(e); return e;
  };
  B.prototype.winRow = function (id, a, z, step) { for (var x = a; x <= z + .001; x += step) this.fr(id, x); };
  B.prototype.flat = function (id, x, d) { this.els.push({ t: 'flat', x: this.x0 + x, a: id, d: d == null ? .34 : d }); };
  B.prototype.foreRow = function (id, a, z, step, mode) {
    this.els.push({ t: 'fore', x0: this.x0 + a, x1: this.x0 + z, a: id, step: step || 0, mode: mode || (step > 0 ? 'scatter' : 'continuous') });
  };
  B.prototype.scat = function (ids, a, z, step, d) {
    var R = this.R, i = 0;
    for (var x = a; x <= z + .001; x += step) {
      var id = ids[Math.floor(R() * ids.length) % ids.length];
      var nf = G.STRATA_ART.defs[id] && G.STRATA_ART.defs[id].noFlip;
      this.p(id, x + (R() - .5) * step * .35, d || 'far', { flip: !nf && R() < .4 });
      i++;
    }
  };
  B.prototype.lampRow = function (a, z, step) { for (var x = a; x <= z + .001; x += step) this.els.push({ t: 'lamp', x: this.x0 + x, a: 'ceiling_lamp' }); };
  B.prototype.beat = function (x, s) { this.beats.push({ x: Math.round((this.x0 + x) * 10) / 10, s: s }); };
  B.prototype.scatterFlat = function (ids, a, z, step) {
    var R = this.R;
    for (var x = a; x <= z + .001; x += step) this.flat(ids[Math.floor(R() * ids.length) % ids.length], x + (R() - .5) * step * .4, .18 + R() * .62);
  };

  /* ═════════ 場景腳本 ═════════ */
  var S = {};

  /* ───────── 工廠 · 東線 ───────── */
  S.factory0 = [
    {
      k: 'open', s: '東門被撞開的那一天，卡車就停在門柱前。警衛亭的鋼盔還在椅背上，人再也沒回來。',
      b: function (b) {
        b.env('sky_factory', ['vista_factory'], ['far_factory']);
        b.gndAll('gnd_concrete'); b.gnd(b.at(.62), b.L, 'gnd_gravel');
        b.wall(0, b.at(.42), 'wall_fence', 2.4);
        b.p('gate_post', b.at(.40), 'far'); b.p('gate_post', b.at(.52), 'far');
        b.p('booth', b.at(.30), 'far'); b.p('truck_wreck', b.at(.46), 'far');
        b.wall(b.at(.72), b.L, 'wall_corrugated', 3.2, 4.4);
        b.p('sandbags', b.at(.36), 'walk'); b.p('barrel_cluster', b.at(.20), 'far');
        b.p('sign_warn', b.at(.58), 'far'); b.p('jersey', b.at(.66), 'walk');
        b.scat(['rubble_small', 'scrap_metal', 'tire_stack'], b.at(.10), b.at(.92), 7.5, 'walk');
        b.scatterFlat(['oil_patch', 'gravel_patch', 'scrap_flat'], 2, b.L - 2, 5.5);
        b.foreRow('fore_rubble', 1, b.L - 1, 9);
        b.beat(b.at(.30), '警衛亭'); b.beat(b.at(.46), '衝撞的卡車'); b.beat(b.at(.78), '進入廠區');
      }
    },
    {
      k: 'wall', s: '一樓休息室的置物櫃全被撬開。有人把長椅推去堵門，然後從窗戶離開。',
      b: function (b) {
        b.env('sky_hall', ['vista_factory'], ['far_factory']);
        b.wallAll('wall_brick', 4.4); b.gndAll('gnd_concrete');
        b.winRow('win_factory', 4, b.L - 4, 8.5);
        b.row('locker', 2.5, b.at(.45), 1.05);
        b.p('workbench', b.at(.55), 'far'); b.p('crate_stack', b.at(.68), 'far');
        b.p('shelf', b.at(.84), 'far'); b.p('rubble', b.at(.30), 'walk');
        b.p('barrel', b.at(.48), 'walk'); b.lampRow(3, b.L - 3, 7);
        b.scatterFlat(['scrap_flat', 'gravel_patch'], 2, b.L - 2, 6);
        b.foreRow('fore_debris', 2, b.L - 2, 11);
        b.beat(2.5, '被撬開的櫃列'); b.beat(b.at(.30), '堵門的瓦礫');
      }
    },
    {
      k: 'wall', s: '二樓的窗全碎了。風把巡檢表吹得滿地都是，欄杆上還掛著半截安全繩。',
      b: function (b) {
        b.env('sky_hall', ['vista_factory'], ['far_factory']);
        b.wallAll('wall_concrete', 4.4); b.gndAll('gnd_concrete');
        b.winRow('win_broken', 3.5, b.L - 3.5, 6.5);
        b.row('pillar', 5, b.L - 3, 9);
        b.p('catwalk', b.at(.30), 'far', { y: 2.6 });
        b.p('locker', b.at(.62), 'far'); b.p('rubble', b.at(.44), 'walk');
        b.p('rebar', b.at(.76), 'far'); b.p('chain_hook', b.at(.18), 'far', { y: 2.2 });
        b.scatterFlat(['scrap_flat', 'gravel_patch', 'puddle'], 2, b.L - 2, 4.5);
        b.foreRow('fore_rail', 1, b.L - 1, 13);
        b.beat(b.at(.44), '坍塌的樓板'); b.beat(b.at(.76), '外露鋼筋');
      }
    },
    {
      k: 'wall', s: '回廊的柱列一路延伸到看不見的地方。管線還在滴油，節拍一樣地打在格柵上。',
      b: function (b) {
        b.env('sky_hall', ['vista_factory'], ['far_factory']);
        b.wallAll('wall_corrugated', 4.4); b.gndAll('gnd_grate');
        b.row('pillar', 3, b.L - 2, 5.2);
        b.winRow('win_factory', 5.6, b.L - 4, 10.4);
        b.p('pipe_run', b.at(.20), 'far', { y: 3.0 }); b.p('pipe_run', b.at(.62), 'far', { y: 3.0 });
        b.p('valve', b.at(.40), 'far'); b.p('chain_hook', b.at(.55), 'far', { y: 2.4 });
        b.p('barrel_cluster', b.at(.72), 'far'); b.p('rubble_small', b.at(.34), 'walk');
        b.lampRow(2, b.L - 2, 6);
        b.scatterFlat(['oil_patch', 'puddle'], 2, b.L - 2, 5);
        b.foreRow('fore_pipe', 2, b.L - 2, 16);
        b.beat(b.at(.40), '滴油的閥組'); b.beat(b.at(.72), '暫存的油桶');
      }
    },
    {
      k: 'wall', s: '檢修通道只剩應急燈。牆上的管排被人拆走了一段，切口还很新。',
      b: function (b) {
        b.env('sky_under', ['vista_factory'], ['far_rock']);
        b.wallAll('wall_pipe', 3.2); b.gndAll('gnd_grate');
        b.row('valve', 3, b.L - 3, 6.5);
        b.fr('grate_open', b.at(.30)); b.fr('grate_open', b.at(.74));
        b.p('ladder', b.at(.52), 'far'); b.p('transformer', b.at(.66), 'far');
        b.p('rubble_small', b.at(.42), 'walk'); b.p('scrap_metal', b.at(.20), 'walk');
        b.scatterFlat(['oil_patch', 'puddle', 'scrap_flat'], 1.5, b.L - 1.5, 4);
        b.foreRow('fore_grate', 1, b.L - 1, 12);
        b.beat(b.at(.52), '通往上層的直梯'); b.beat(b.at(.66), '被拆走的管段');
      }
    },
    {
      k: 'open', s: '四座儲油罐之間的空地長滿了草。有人在这里搭過帳篷，灰燼還是溫的顏色。',
      b: function (b) {
        b.env('sky_factory', ['vista_factory'], ['far_factory']);
        b.gndAll('gnd_gravel'); b.gnd(b.at(.28), b.at(.40), 'gnd_concrete');
        /* 罐列：每 13m 一座，罐與罐之間留 9m 空地給管架與作業痕跡 */
        var ti = 0;
        for (var tx = 9; tx < b.L - 6; tx += 13) {
          b.p(ti % 3 === 2 ? 'tank_small' : 'tank', tx, 'far');
          b.p('pipe_rack', tx + 5.4, 'far');
          b.p('valve', tx + 3.6, 'far');
          b.p('barrel_cluster', tx + 7.4, 'walk');
          b.wall(tx + 8.6, tx + 11.4, 'wall_fence', 2.2);
          b.p('sign_warn', tx + 9.2, 'far');
          if (ti % 2 === 0) b.p('floodlight', tx + 6.6, 'far');
          if (ti % 3 === 1) b.p('pump_shed', tx + 10.2, 'far');
          b.beat(tx, 'T-0' + (ti + 1) + ' 儲油罐');
          ti++;
        }
        b.p('tent', b.at(.50), 'far'); b.p('campfire', b.at(.53), 'walk');
        b.p('tire_stack', b.at(.47), 'walk'); b.p('rubble', b.at(.58), 'walk');
        b.scat(['rubble_small', 'scrap_metal'], b.at(.08), b.at(.94), 11, 'walk');
        b.scatterFlat(['grass_low', 'oil_patch', 'gravel_patch', 'puddle'], 2, b.L - 2, 3.6);
        b.foreRow('fore_grass', 1, b.L - 1, 7);
        b.beat(b.at(.50), '有人搭過帳篷');
      }
    },
    {
      k: 'wall', s: '車床區的鐵屑堆到腳踝。最後一個工件還夾在夾頭上，圖紙壓在虎鉗下。',
      b: function (b) {
        b.env('sky_hall', ['vista_factory'], ['far_factory']);
        b.wallAll('wall_corrugated', 4.4); b.gndAll('gnd_concrete');
        b.winRow('win_factory', 4, b.L - 4, 9);
        /* 機床不是無限等距複製：四台車床交錯鉗工桌 / 發電機 / 線纜盤，間距刻意不均 */
        b.p('lathe', b.at(.10), 'far');
        b.p('workbench', b.at(.20), 'far');
        b.p('lathe', b.at(.30), 'far', { flip: true });
        b.p('cable_spool', b.at(.42), 'far');
        b.p('lathe', b.at(.55), 'far');
        b.p('generator', b.at(.66), 'far');
        b.p('lathe', b.at(.78), 'far', { flip: true });
        b.p('workbench', b.at(.88), 'far'); b.p('shelf', b.at(.95), 'far');
        b.p('chain_hook', b.at(.48), 'far', { y: 2.9 });
        b.p('barrel', b.at(.50), 'walk');
        b.p('scrap_metal', b.at(.62), 'walk'); b.lampRow(3, b.L - 3, 6.5);
        b.scatterFlat(['scrap_flat', 'oil_patch', 'gravel_patch'], 2, b.L - 2, 3.6);
        b.foreRow('fore_debris', 1, b.L - 1, 9);
        b.beat(b.at(.30), '未完成的工件'); b.beat(b.at(.80), '壓著圖紙的虎鉗');
      }
    },
    {
      k: 'wall', s: '經理室的保險櫃開著，裡面只有一張全家福。窗外的廠區已經沒有燈了。',
      b: function (b) {
        b.env('sky_hall', ['vista_factory'], ['far_factory']);
        b.wallAll('wall_wood', 3.4); b.gndAll('gnd_wood');
        b.fr('win_obs', b.at(.55));
        b.p('workbench', b.at(.30), 'far'); b.p('locker', b.at(.16), 'far');
        b.p('shelf', b.at(.74), 'far'); b.p('crate_stack', b.at(.88), 'far');
        b.p('rubble_small', b.at(.44), 'walk');
        b.scatterFlat(['leaf_litter', 'scrap_flat'], 2, b.L - 2, 5);
        b.foreRow('fore_debris', 2, b.L - 2, 14);
        b.beat(b.at(.30), '經理的辦公桌'); b.beat(b.at(.55), '開著的保險櫃');
      }
    }
  ];

  /* ───────── 工廠 · 西線 ───────── */
  S.factory1 = [
    {
      k: 'open', s: '西側卸貨區的月台边缘塌了一角。堆高機停在斜坡上，貨叉還插著半個棧板。',
      b: function (b) {
        b.env('sky_factory', ['vista_factory'], ['far_factory']);
        b.gndAll('gnd_concrete'); b.gnd(b.at(.70), b.L, 'gnd_gravel');
        b.wall(b.at(.10), b.at(.58), 'wall_corrugated', 3.6);
        b.fr('door_factory', b.at(.24)); b.fr('door_factory', b.at(.44));
        b.p('container', b.at(.66), 'far'); b.p('crate_stack', b.at(.18), 'walk');
        b.p('pallet', b.at(.34), 'walk'); b.p('pallet', b.at(.38), 'walk');
        b.p('truck_wreck', b.at(.86), 'far'); b.p('jersey', b.at(.60), 'walk');
        b.scat(['barrel', 'rubble_small', 'tire_stack'], b.at(.06), b.at(.96), 9, 'walk');
        b.scatterFlat(['oil_patch', 'gravel_patch', 'scrap_flat'], 2, b.L - 2, 4.5);
        b.foreRow('fore_rubble', 1, b.L - 1, 8.5);
        b.beat(b.at(.24), '卸貨捲門'); b.beat(b.at(.66), '未卸完的貨櫃');
      }
    },
    {
      k: 'wall', s: '倉庫的貨架倒成一排骨牌。最深處那排還沒倒，標籤上寫著「醫療」。',
      b: function (b) {
        b.env('sky_hall', ['vista_factory'], ['far_factory']);
        b.wallAll('wall_corrugated', 4.4); b.gndAll('gnd_concrete');
        b.row('shelf', 2.5, b.at(.62), 3.2);
        b.p('rubble', b.at(.34), 'walk'); b.p('crate_stack', b.at(.50), 'walk');
        b.p('shelf', b.at(.80), 'far'); b.p('cable_spool', b.at(.90), 'far');
        b.winRow('win_factory', 6, b.L - 6, 12);
        b.lampRow(3, b.L - 3, 7);
        b.scatterFlat(['scrap_flat', 'gravel_patch', 'leaf_litter'], 2, b.L - 2, 3.8);
        b.foreRow('fore_debris', 1, b.L - 1, 10);
        b.beat(b.at(.34), '倒塌的貨架'); b.beat(b.at(.80), '醫療物資區');
      }
    },
    {
      k: 'open', s: '裝卸平台的雨棚只剩骨架。雨水從破洞灌下來，在地上積成一面鏡子。',
      b: function (b) {
        b.env('sky_factory', ['vista_factory'], ['far_factory']);
        b.gndAll('gnd_concrete');
        b.wall(0, b.at(.30), 'wall_concrete', 3.0);
        b.row('pillar', b.at(.34), b.at(.90), 6);
        b.p('catwalk', b.at(.50), 'far', { y: 3.2 });
        b.p('container', b.at(.44), 'far'); b.p('crate_stack', b.at(.62), 'walk');
        b.p('barrel_cluster', b.at(.78), 'far'); b.p('rubble', b.at(.24), 'walk');
        b.scatterFlat(['puddle', 'puddle', 'oil_patch', 'gravel_patch'], 2, b.L - 2, 3.4);
        b.foreRow('fore_rail', 1, b.L - 1, 12);
        b.beat(b.at(.50), '雨棚骨架'); b.beat(b.at(.62), '積水的平台');
      }
    },
    {
      k: 'wall', s: '生產車間的輸送帶停在一半。掛鉤上還掛著沒噴完漆的車殼。',
      b: function (b) {
        b.env('sky_hall', ['vista_factory'], ['far_factory']);
        b.wallAll('wall_corrugated', 4.4); b.gndAll('gnd_steel');
        b.row('pillar', 4, b.L - 3, 7);
        b.p('catwalk', b.at(.24), 'far', { y: 3.0 }); b.p('catwalk', b.at(.66), 'far', { y: 3.0 });
        b.row('chain_hook', b.at(.16), b.at(.86), 4.5, 'far', { y: 2.0 });
        b.p('generator', b.at(.36), 'far'); b.p('transformer', b.at(.58), 'far');
        b.p('lathe', b.at(.80), 'far'); b.p('barrel_cluster', b.at(.48), 'walk');
        b.winRow('win_factory', 7, b.L - 5, 14);
        b.lampRow(2, b.L - 2, 5.5);
        b.scatterFlat(['oil_patch', 'scrap_flat'], 2, b.L - 2, 4);
        b.foreRow('fore_pipe', 1, b.L - 1, 14);
        b.beat(b.at(.40), '停住的輸送帶'); b.beat(b.at(.80), '最後一台車床');
      }
    },
    {
      k: 'wall', s: '鍋爐房的壓力錶停在紅線。爐門縫裡透出的光，是這栋建築唯一還在動的東西。',
      b: function (b) {
        b.env('sky_under', ['vista_factory'], ['far_rock']);
        b.wallAll('wall_brick', 4.0); b.gndAll('gnd_concrete');
        b.p('boiler', b.at(.26), 'far'); b.p('boiler', b.at(.64), 'far');
        b.row('valve', b.at(.10), b.at(.90), 5.5);
        b.p('pipe_run', b.at(.44), 'far', { y: 2.6 });
        b.p('transformer', b.at(.86), 'far'); b.p('rubble_small', b.at(.46), 'walk');
        b.fr('grate_open', b.at(.52));
        b.scatterFlat(['oil_patch', 'gravel_patch', 'scrap_flat'], 2, b.L - 2, 4);
        b.foreRow('fore_pipe', 1, b.L - 1, 13);
        b.beat(b.at(.26), '一號鍋爐'); b.beat(b.at(.64), '二號鍋爐');
      }
    },
    S.factory0[7]
  ];

  /* ───────── 工廠 · 地下線 ───────── */
  S.factory2 = [
    {
      k: 'wall', s: '地下入口的鐵梯往下三層。牆上的粉筆箭頭指向動力室，字跡被水沖淡了。',
      b: function (b) {
        b.env('sky_under', null, ['far_rock']);
        b.wallAll('wall_concrete', 3.6); b.gndAll('gnd_concrete');
        b.p('stairs', b.at(.30), 'far'); b.p('ladder', b.at(.70), 'far');
        b.fr('door_factory', b.at(.52));
        b.p('sign_warn', b.at(.16), 'far'); b.p('rubble', b.at(.44), 'walk');
        b.p('barrel', b.at(.84), 'walk');
        b.scatterFlat(['puddle', 'gravel_patch'], 2, b.L - 2, 4.5);
        b.foreRow('fore_grate', 1, b.L - 1, 11);
        b.beat(b.at(.30), '往下的鐵梯'); b.beat(b.at(.52), '粉筆箭頭');
      }
    },
    {
      k: 'tunnel', s: '排水管道的淤泥沒過腳踝。上游那截涵洞一次只容一個人通過。',
      b: function (b) {
        b.env('sky_under', null, ['far_rock']);
        b.wallAll('wall_rock', 3.0); b.gndAll('gnd_mud');
        b.fr('arch_culvert', b.at(.34)); b.fr('arch_culvert', b.at(.78));
        b.row('valve', b.at(.12), b.at(.90), 8);
        b.p('pipe_run', b.at(.50), 'far', { y: 1.9 });
        b.p('rubble_small', b.at(.22), 'walk'); b.p('scrap_metal', b.at(.60), 'walk');
        b.scatterFlat(['puddle', 'mud_patch', 'puddle'], 1.5, b.L - 1.5, 3);
        b.foreRow('fore_pipe', 1, b.L - 1, 10);
        b.beat(b.at(.34), '第一道涵洞'); b.beat(b.at(.78), '第二道涵洞');
      }
    },
    {
      k: 'tunnel', s: '維修隧道的支撐架每隔幾公尺就有一道。有人把工具留在架子上，像還要回來。',
      b: function (b) {
        b.env('sky_under', null, ['far_rock']);
        b.wallAll('wall_rock', 3.2); b.gndAll('gnd_grate');
        b.row('pillar', 3, b.L - 2, 6.5);
        b.p('pipe_run', b.at(.30), 'far', { y: 2.2 }); b.p('pipe_run', b.at(.72), 'far', { y: 2.2 });
        b.p('workbench', b.at(.46), 'far'); b.p('crate_stack', b.at(.62), 'far');
        b.p('rubble_small', b.at(.36), 'walk'); b.p('barrel', b.at(.86), 'walk');
        b.fr('grate_open', b.at(.55));
        b.scatterFlat(['puddle', 'oil_patch', 'scrap_flat'], 2, b.L - 2, 4);
        b.foreRow('fore_grate', 1, b.L - 1, 12);
        b.beat(b.at(.46), '留下的工具'); b.beat(b.at(.62), '備料箱');
      }
    },
    {
      k: 'wall', s: '動力室的配電盤全數跳脫。只有最左邊那顆指示燈，還在固執地閃。',
      b: function (b) {
        b.env('sky_under', null, ['far_rock']);
        b.wallAll('wall_pipe', 3.4); b.gndAll('gnd_steel');
        b.row('transformer', 3, b.at(.72), 4.2);
        b.p('generator', b.at(.82), 'far'); b.p('valve', b.at(.50), 'far');
        b.p('cable_spool', b.at(.30), 'far'); b.p('rubble_small', b.at(.58), 'walk');
        b.fr('grate_open', b.at(.40)); b.fr('grate_open', b.at(.66));
        b.scatterFlat(['oil_patch', 'scrap_flat'], 2, b.L - 2, 4.5);
        b.foreRow('fore_pipe', 1, b.L - 1, 12);
        b.beat(b.at(.20), '跳脫的配電盤'); b.beat(b.at(.82), '備用發電機');
      }
    },
    S.factory0[7]
  ];

  /* ───────── 實驗室 · 主樓 ───────── */
  S.lab0 = [
    {
      k: 'wall', s: '正門大廳的旋轉門卡死了。接待牌倒在地上，指向 B1 的箭頭被人用血重新描過。',
      b: function (b) {
        b.env('sky_hall', ['vista_lab'], ['far_lab']);
        b.wallAll('wall_lab', 4.4); b.gndAll('gnd_labtile');
        b.fr('door_lab', b.at(.22)); b.winRow('win_lab', b.at(.40), b.L - 4, 7);
        b.p('lab_bench', b.at(.52), 'far'); b.p('gurney', b.at(.66), 'walk');
        b.p('sample_shelf', b.at(.84), 'far'); b.p('biohazard', b.at(.34), 'far', { y: 1.6 });
        b.lampRow(2.5, b.L - 2.5, 6);
        b.p('rubble_small', b.at(.46), 'walk');
        b.scatterFlat(['blood', 'scrap_flat', 'frost'], 2, b.L - 2, 5);
        b.foreRow('fore_debris', 1, b.L - 1, 12);
        b.beat(b.at(.22), '卡死的氣密門'); b.beat(b.at(.66), '血描的箭頭');
      }
    },
    {
      k: 'wall', s: '接待處的螢幕還亮著待機畫面。訪客登記簿停在同一天，之後全是空白。',
      b: function (b) {
        b.env('sky_hall', ['vista_lab'], ['far_lab']);
        b.wallAll('wall_lab', 3.6); b.gndAll('gnd_labtile');
        b.p('lab_bench', b.at(.30), 'far'); b.p('monitor_bank', b.at(.44), 'far', { y: 1.0 });
        b.fr('win_obs', b.at(.66));
        b.p('server_rack', b.at(.84), 'far'); b.p('lab_cart', b.at(.56), 'walk');
        b.lampRow(2, b.L - 2, 5.5);
        b.scatterFlat(['scrap_flat', 'frost', 'blood'], 2, b.L - 2, 5.5);
        b.foreRow('fore_debris', 2, b.L - 2, 13);
        b.beat(b.at(.44), '待機的螢幕'); b.beat(b.at(.66), '觀察窗');
      }
    },
    {
      k: 'wall', s: '電梯井的門開著，轎廂不在這一層。纜繩垂進黑裡，偶爾晃一下。',
      b: function (b) {
        b.env('sky_under', ['vista_lab'], ['far_room']);
        b.wallAll('wall_concrete', 4.4); b.gndAll('gnd_concrete');
        b.fr('door_open', b.at(.36)); b.fr('door_open', b.at(.72));
        b.p('chain_hook', b.at(.36), 'far', { y: 1.2 });
        b.p('rebar', b.at(.54), 'far'); b.p('rubble', b.at(.44), 'walk');
        b.p('sign_warn', b.at(.20), 'far'); b.p('crate_stack', b.at(.88), 'far');
        b.scatterFlat(['scrap_flat', 'gravel_patch', 'blood'], 2, b.L - 2, 4.5);
        b.foreRow('fore_rubble', 1, b.L - 1, 11);
        b.beat(b.at(.36), '空電梯井'); b.beat(b.at(.54), '外露鋼筋');
      }
    },
    {
      k: 'wall', s: 'B1 實驗區的工作台被推倒當路障。培養液從破裂的槽裡流出來，在地磚上結成綠色的殼。',
      b: function (b) {
        b.env('sky_hall', ['vista_lab'], ['far_room']);
        b.wallAll('wall_lab', 4.4); b.gndAll('gnd_labtile');
        b.row('lab_bench', 3, b.at(.66), 4.6);
        b.p('culture_tank', b.at(.76), 'far'); b.p('culture_tank', b.at(.88), 'far');
        b.fr('win_obs', b.at(.44));
        b.p('gurney', b.at(.34), 'walk'); b.p('lab_cart', b.at(.58), 'walk');
        b.p('biohazard', b.at(.20), 'far', { y: 1.7 });
        b.lampRow(2, b.L - 2, 6);
        b.scatterFlat(['fungus', 'blood', 'scrap_flat', 'puddle'], 2, b.L - 2, 3.8);
        b.foreRow('fore_debris', 1, b.L - 1, 10);
        b.beat(b.at(.34), '推倒的工作台'); b.beat(b.at(.76), '破裂的培養槽');
      }
    },
    {
      k: 'wall', s: '樣本室的架子按編號排到 47 號。48 號的位置空著，玻璃碎片還在架上。',
      b: function (b) {
        b.env('sky_hall', ['vista_lab'], ['far_room']);
        b.wallAll('wall_lab', 3.4); b.gndAll('gnd_labtile');
        b.row('sample_shelf', 2.5, b.at(.80), 3.0);
        b.p('specimen', b.at(.30), 'walk'); b.p('lab_cart', b.at(.52), 'walk');
        b.p('cryo_pod', b.at(.90), 'far');
        b.fr('win_lab', b.at(.62));
        b.lampRow(2, b.L - 2, 5);
        b.scatterFlat(['scrap_flat', 'frost', 'fungus'], 2, b.L - 2, 4.2);
        b.foreRow('fore_debris', 1, b.L - 1, 12);
        b.beat(b.at(.30), '47 號樣本'); b.beat(b.at(.90), '空著的 48 號');
      }
    },
    {
      k: 'wall', s: '主控室的螢幕牆還在跑最後一段錄影。畫面裡的人轉過頭，然後訊號就斷了。',
      b: function (b) {
        b.env('sky_hall', ['vista_lab'], ['far_room']);
        b.wallAll('wall_lab', 4.0); b.gndAll('gnd_grate');
        b.p('monitor_bank', b.at(.30), 'far', { y: .9 }); b.p('monitor_bank', b.at(.52), 'far', { y: .9 });
        b.row('server_rack', b.at(.64), b.at(.92), 1.15);
        b.p('lab_bench', b.at(.18), 'far'); b.p('lab_cart', b.at(.44), 'walk');
        b.fr('win_obs', b.at(.40));
        b.lampRow(2, b.L - 2, 5.5);
        b.scatterFlat(['scrap_flat', 'frost'], 2, b.L - 2, 5);
        b.foreRow('fore_grate', 1, b.L - 1, 12);
        b.beat(b.at(.30), '最後一段錄影'); b.beat(b.at(.78), '機櫃列');
      }
    }
  ];

  /* ───────── 實驗室 · 側翼 ───────── */
  S.lab1 = [
    {
      k: 'open', s: '側門外的警衛哨空了。門禁讀卡機亮著紅燈，一遍一遍地拒絕沒有人遞出的卡。',
      b: function (b) {
        b.env('sky_lab', ['vista_lab'], ['far_lab']);
        b.gndAll('gnd_concrete');
        b.wall(b.at(.24), b.L, 'wall_lab', 3.4);
        b.fr('door_lab', b.at(.46));
        b.wall(0, b.at(.18), 'wall_fence', 2.4);
        b.p('booth', b.at(.14), 'far'); b.p('jersey', b.at(.34), 'walk');
        b.p('sign_warn', b.at(.60), 'far'); b.p('rubble_small', b.at(.70), 'walk');
        b.p('biohazard', b.at(.80), 'far', { y: 1.6 });
        b.scatterFlat(['puddle', 'gravel_patch', 'scrap_flat'], 2, b.L - 2, 5);
        b.foreRow('fore_grass', 1, b.at(.30), 8); b.foreRow('fore_debris', b.at(.4), b.L - 1, 11);
        b.beat(b.at(.14), '空警衛哨'); b.beat(b.at(.46), '紅燈門禁');
      }
    },
    {
      k: 'wall', s: '更衣室的櫃門全開著。有一件防護服還掛在架上，袖子裡塞滿了紙條。',
      b: function (b) {
        b.env('sky_hall', ['vista_lab'], ['far_room']);
        b.wallAll('wall_lab', 3.2); b.gndAll('gnd_labtile');
        b.row('locker', 2, b.at(.72), 1.05);
        b.p('lab_bench', b.at(.84), 'far'); b.p('lab_cart', b.at(.40), 'walk');
        b.fr('win_lab', b.at(.56));
        b.lampRow(2, b.L - 2, 5);
        b.scatterFlat(['scrap_flat', 'leaf_litter', 'frost'], 2, b.L - 2, 4);
        b.foreRow('fore_debris', 1, b.L - 1, 12);
        b.beat(b.at(.30), '塞滿紙條的防護服'); b.beat(b.at(.84), '更衣長椅');
      }
    },
    {
      k: 'wall', s: '消毒通道的噴頭還在週期性噴霧。地面永遠是濕的，腳印走過去就消失。',
      b: function (b) {
        b.env('sky_hall', ['vista_lab'], ['far_room']);
        b.wallAll('wall_lab', 3.0); b.gndAll('gnd_grate');
        b.row('decon_arch', 3.5, b.L - 3, 7.5);
        b.p('biohazard', b.at(.20), 'far', { y: 1.7 });
        b.p('lab_cart', b.at(.48), 'walk'); b.p('rubble_small', b.at(.66), 'walk');
        b.fr('door_lab', b.at(.90));
        b.lampRow(2, b.L - 2, 4.5);
        b.scatterFlat(['puddle', 'puddle', 'frost'], 1.5, b.L - 1.5, 3);
        b.foreRow('fore_grate', 1, b.L - 1, 11);
        b.beat(b.at(.30), '仍在噴霧的噴頭'); b.beat(b.at(.90), '通往培養區');
      }
    },
    {
      k: 'wall', s: '培養槽區的綠光把整條走道照成水族箱。第七號槽裡的東西，比上週又大了一圈。',
      b: function (b) {
        b.env('sky_hall', ['vista_lab'], ['far_room']);
        b.wallAll('wall_lab', 4.4); b.gndAll('gnd_labtile');
        b.row('culture_tank', 3, b.L - 3, 3.4);
        b.fr('win_obs', b.at(.50));
        b.p('lab_bench', b.at(.22), 'far'); b.p('gurney', b.at(.62), 'walk');
        b.p('specimen', b.at(.38), 'walk');
        b.lampRow(2, b.L - 2, 6);
        b.scatterFlat(['fungus', 'puddle', 'blood'], 2, b.L - 2, 3.6);
        b.foreRow('fore_debris', 1, b.L - 1, 10);
        b.beat(b.at(.35), '七號培養槽'); b.beat(b.at(.62), '拖行痕跡');
      }
    },
    {
      k: 'wall', s: '觀察室的玻璃後是一間空房。椅子擺成一個圓，中間的地板上有燒過的痕跡。',
      b: function (b) {
        b.env('sky_hall', ['vista_lab'], ['far_room']);
        b.wallAll('wall_lab', 3.6); b.gndAll('gnd_labtile');
        b.winRow('win_obs', 3, b.L - 3, 5.2);
        b.p('monitor_bank', b.at(.44), 'far', { y: .9 });
        b.p('lab_cart', b.at(.30), 'walk'); b.p('server_rack', b.at(.86), 'far');
        b.lampRow(2, b.L - 2, 5.5);
        b.scatterFlat(['scrap_flat', 'frost', 'blood'], 2, b.L - 2, 4.5);
        b.foreRow('fore_debris', 1, b.L - 1, 12);
        b.beat(b.at(.44), '觀察窗後的空房'); b.beat(b.at(.86), '記錄機櫃');
      }
    },
    S.lab0[5]
  ];

  /* ───────── 實驗室 · 地下 ───────── */
  S.lab2 = [
    {
      k: 'wall', s: '貨梯的鐵柵門半開。載重牌寫著 2000kg，纜繩上卻掛著三個人的重量。',
      b: function (b) {
        b.env('sky_under', null, ['far_rock']);
        b.wallAll('wall_concrete', 4.0); b.gndAll('gnd_concrete');
        b.fr('door_open', b.at(.40));
        b.p('crate_stack', b.at(.20), 'far'); b.p('pallet', b.at(.30), 'walk');
        b.p('chain_hook', b.at(.40), 'far', { y: 1.4 });
        b.p('rubble', b.at(.62), 'walk'); b.p('sign_warn', b.at(.78), 'far');
        b.scatterFlat(['scrap_flat', 'gravel_patch', 'blood'], 2, b.L - 2, 4.5);
        b.foreRow('fore_rubble', 1, b.L - 1, 11);
        b.beat(b.at(.40), '半開的貨梯'); b.beat(b.at(.62), '超載的痕跡');
      }
    },
    {
      k: 'wall', s: '儲藏間的紙箱堆到天花板。有人在中間挖出一條只能側身通過的路。',
      b: function (b) {
        b.env('sky_under', null, ['far_rock']);
        b.wallAll('wall_concrete', 3.6); b.gndAll('gnd_concrete');
        b.row('crate_stack', 2.5, b.at(.88), 2.6);
        b.p('shelf', b.at(.50), 'far'); b.p('rubble_small', b.at(.36), 'walk');
        b.p('pallet', b.at(.66), 'walk');
        b.fr('door_factory', b.at(.94));
        b.scatterFlat(['leaf_litter', 'scrap_flat', 'gravel_patch'], 2, b.L - 2, 3.6);
        b.foreRow('fore_debris', 1, b.L - 1, 9);
        b.beat(b.at(.50), '側身才能過的路'); b.beat(b.at(.94), '通往冷凍庫');
      }
    },
    {
      k: 'wall', s: '冷凍庫的霜結了十公分厚。門把上凍著一隻手套，裡面還是手的形狀。',
      b: function (b) {
        b.env('sky_under', null, ['far_rock']);
        b.wallAll('wall_lab', 3.4); b.gndAll('gnd_steel');
        b.row('cryo_pod', 3, b.at(.80), 2.8);
        b.fr('door_lab', b.at(.90));
        b.p('gurney', b.at(.46), 'walk'); b.p('sample_shelf', b.at(.88), 'far');
        b.lampRow(2, b.L - 2, 5);
        b.scatterFlat(['frost', 'frost', 'scrap_flat'], 1.5, b.L - 1.5, 3);
        b.foreRow('fore_grate', 1, b.L - 1, 11);
        b.beat(b.at(.46), '凍住的手套'); b.beat(b.at(.90), '冷凍庫門');
      }
    },
    {
      k: 'wall', s: '動物房的籠子全被從裡面推開。飼料槽是滿的，水盆是乾的。',
      b: function (b) {
        b.env('sky_under', null, ['far_room']);
        b.wallAll('wall_lab', 3.2); b.gndAll('gnd_labtile');
        b.row('cage_rack', 2.5, b.at(.82), 2.6);
        b.p('lab_cart', b.at(.40), 'walk'); b.p('gurney', b.at(.60), 'walk');
        b.p('biohazard', b.at(.22), 'far', { y: 1.7 });
        b.fr('win_obs', b.at(.52));
        b.scatterFlat(['blood', 'fungus', 'scrap_flat', 'leaf_litter'], 2, b.L - 2, 3.4);
        b.foreRow('fore_debris', 1, b.L - 1, 10);
        b.beat(b.at(.30), '從裡面推開的籠'); b.beat(b.at(.60), '乾涸的水盆');
      }
    },
    S.lab0[5]
  ];

  /* ───────── 公路 · 主幹道 ───────── */
  S.road0 = [
    {
      k: 'open', s: '收費站的欄杆永遠停在舉起的位置。最後一輛車沒有繳費就衝過去了，輪胎痕還在。',
      b: function (b) {
        b.env('sky_road', ['vista_road'], ['far_road']);
        b.gndAll('gnd_asphalt'); b.gnd(b.at(.78), b.L, 'gnd_gravel');
        b.p('toll_booth', b.at(.28), 'far'); b.p('toll_booth', b.at(.52), 'far');
        b.p('crossing_gate', b.at(.34), 'far'); b.p('crossing_gate', b.at(.58), 'far');
        b.row('jersey', b.at(.10), b.at(.72), 6.5, 'walk');
        b.p('car_wreck', b.at(.66), 'far'); b.p('road_sign', b.at(.84), 'far');
        b.p('traffic_light', b.at(.20), 'far');
        b.scatterFlat(['oil_patch', 'scrap_flat', 'gravel_patch'], 2, b.L - 2, 4.5);
        b.foreRow('fore_rubble', 1, b.L - 1, 9);
        b.beat(b.at(.28), '收費亭'); b.beat(b.at(.66), '衝卡的車');
      }
    },
    {
      k: 'open', s: '翻覆車隊排了兩百公尺。有人把公車當成屋頂，在車底生了火，煙燻黑了整片鈑金。',
      b: function (b) {
        b.env('sky_road', ['vista_road'], ['far_road']);
        b.gndAll('gnd_asphalt');
        b.p('bus_wreck', b.at(.22), 'far'); b.p('car_flipped', b.at(.42), 'far');
        b.p('car_wreck', b.at(.58), 'far'); b.p('truck_wreck', b.at(.78), 'far');
        b.row('guardrail', b.at(.06), b.at(.94), 8, 'far');
        b.p('tire_stack', b.at(.30), 'walk'); b.p('barrel_cluster', b.at(.48), 'walk');
        b.p('jersey', b.at(.66), 'walk'); b.p('rubble_small', b.at(.86), 'walk');
        b.p('road_sign', b.at(.14), 'far');
        b.scatterFlat(['oil_patch', 'scrap_flat', 'blood', 'gravel_patch'], 2, b.L - 2, 3.6);
        b.foreRow('fore_debris', 1, b.L - 1, 7);
        b.beat(b.at(.22), '翻覆的公車'); b.beat(b.at(.48), '車底的營火');
      }
    },
    {
      k: 'open', s: '加油站的油槍還掛在機上。地下油槽的液位計顯示零，但空氣裡全是油味。',
      b: function (b) {
        b.env('sky_road', ['vista_road'], ['far_road']);
        b.gndAll('gnd_concrete'); b.gnd(0, b.at(.16), 'gnd_asphalt'); b.gnd(b.at(.84), b.L, 'gnd_asphalt');
        b.row('canopy_col', b.at(.24), b.at(.76), 6.5);
        b.row('gas_pump', b.at(.32), b.at(.68), 7);
        b.wall(b.at(.80), b.at(.96), 'wall_concrete', 3.0);
        b.fr('door_factory', b.at(.88));
        b.p('car_wreck', b.at(.18), 'far'); b.p('sign_warn', b.at(.50), 'far');
        b.p('barrel', b.at(.44), 'walk'); b.p('tire_stack', b.at(.62), 'walk');
        b.scatterFlat(['oil_patch', 'oil_patch', 'puddle', 'scrap_flat'], 2, b.L - 2, 3.4);
        b.foreRow('fore_rubble', 1, b.L - 1, 10);
        b.beat(b.at(.32), '加油機'); b.beat(b.at(.88), '便利店');
      }
    },
    {
      k: 'open', s: '休息區的野餐桌翻了一半。烤肉架裡的炭早就冷了，旁邊的帳篷卻拉得很整齊。',
      b: function (b) {
        b.env('sky_road', ['vista_road'], ['far_road']);
        b.gndAll('gnd_dirt'); b.gnd(0, b.at(.20), 'gnd_asphalt');
        b.wall(b.at(.56), b.at(.86), 'wall_wood', 2.8);
        b.fr('door_open', b.at(.66)); b.fr('win_broken', b.at(.78));
        b.p('car_wreck', b.at(.24), 'far'); b.p('workbench', b.at(.40), 'far');
        b.p('barrel_cluster', b.at(.46), 'walk'); b.p('crate_stack', b.at(.34), 'walk');
        b.p('telegraph', b.at(.14), 'far'); b.p('road_sign', b.at(.92), 'far');
        b.scat(['rubble_small', 'tire_stack'], b.at(.10), b.at(.94), 11, 'walk');
        b.scatterFlat(['grass_low', 'leaf_litter', 'gravel_patch', 'oil_patch'], 2, b.L - 2, 4);
        b.foreRow('fore_grass', 1, b.L - 1, 7);
        b.beat(b.at(.40), '翻倒的野餐桌'); b.beat(b.at(.66), '拉得整齊的帳篷');
      }
    },
    {
      k: 'open', s: '隧道口的招牌寫著限速四十。洞裡的燈只剩三盞，一盞在閃。',
      b: function (b) {
        b.env('sky_road', ['vista_road'], ['far_road']);
        b.gndAll('gnd_asphalt'); b.gnd(b.at(.62), b.L, 'gnd_concrete');
        b.p('tunnel_portal', b.at(.52), 'far');
        b.row('guardrail', b.at(.06), b.at(.40), 4.2);
        b.p('road_sign', b.at(.20), 'far'); b.p('jersey', b.at(.34), 'walk');
        b.p('car_flipped', b.at(.14), 'far');
        b.wall(b.at(.74), b.L, 'wall_rock', 4.4);
        b.p('rubble', b.at(.66), 'walk'); b.p('sign_warn', b.at(.86), 'far');
        b.scatterFlat(['scrap_flat', 'gravel_patch', 'puddle'], 2, b.L - 2, 4.5);
        b.foreRow('fore_rubble', 1, b.L - 1, 9);
        b.beat(b.at(.20), '限速四十'); b.beat(b.at(.52), '隧道口'); b.beat(b.at(.86), '洞內');
      }
    },
    {
      k: 'open', s: '集結點用貨櫃圍成一個口字。中間的旗桿上掛的不是旗，是一件外套。',
      b: function (b) {
        b.env('sky_road', ['vista_road'], ['far_road']);
        b.gndAll('gnd_gravel');
        b.p('container', b.at(.20), 'far'); b.p('container', b.at(.48), 'far');
        b.p('container', b.at(.76), 'far');
        b.p('floodlight', b.at(.34), 'far'); b.p('floodlight', b.at(.64), 'far');
        b.p('sandbags', b.at(.30), 'walk'); b.p('sandbags', b.at(.60), 'walk');
        b.p('barrel_cluster', b.at(.42), 'walk'); b.p('crate_stack', b.at(.86), 'walk');
        b.p('telegraph', b.at(.54), 'far');
        b.scatterFlat(['gravel_patch', 'scrap_flat', 'grass_low'], 2, b.L - 2, 4);
        b.foreRow('fore_rubble', 1, b.L - 1, 8);
        b.beat(b.at(.34), '貨櫃圍牆'); b.beat(b.at(.54), '掛著外套的旗桿');
      }
    }
  ];

  /* ───────── 公路 · 繞行路 ───────── */
  S.road1 = [
    {
      k: 'open', s: '小路的路面被樹根頂裂。里程碑歪在草裡，數字被苔蘚吃掉了一半。',
      b: function (b) {
        b.env('sky_road', ['vista_road'], ['far_road']);
        b.gndAll('gnd_dirt'); b.gnd(b.at(.30), b.at(.52), 'gnd_asphalt');
        b.row('telegraph', b.at(.10), b.at(.90), 14);
        b.scat(['dead_tree', 'twisted_root'], b.at(.08), b.at(.94), 12, 'far');
        b.p('road_sign', b.at(.44), 'far'); b.p('rubble_small', b.at(.60), 'walk');
        b.p('guardrail', b.at(.72), 'far');
        b.scatterFlat(['grass_low', 'leaf_litter', 'gravel_patch', 'puddle'], 2, b.L - 2, 3.2);
        b.foreRow('fore_grass', 1, b.L - 1, 6);
        b.beat(b.at(.44), '歪掉的里程碑'); b.beat(b.at(.72), '樹根裂面');
      }
    },
    {
      k: 'open', s: '農舍的門廊塌了一半。屋裡餐桌上還擺著四副碗筷，窗台上的收音機開著靜電。',
      b: function (b) {
        b.env('sky_road', ['vista_road'], ['far_road']);
        b.gndAll('gnd_dirt');
        b.p('farm_chunk', b.at(.34), 'far'); b.p('windmill', b.at(.72), 'far');
        b.wall(b.at(.24), b.at(.50), 'wall_wood', 2.9);
        b.fr('door_open', b.at(.32)); b.fr('win_broken', b.at(.44));
        b.p('workbench', b.at(.56), 'far'); b.p('crate_stack', b.at(.62), 'walk');
        b.p('barrel', b.at(.20), 'walk'); b.p('rubble', b.at(.48), 'walk');
        b.row('guardrail', b.at(.80), b.at(.96), 4);
        b.scatterFlat(['grass_low', 'leaf_litter', 'gravel_patch'], 2, b.L - 2, 3.4);
        b.foreRow('fore_grass', 1, b.L - 1, 6.5);
        b.beat(b.at(.32), '四副碗筷'); b.beat(b.at(.72), '風車');
      }
    },
    {
      k: 'open', s: '涵洞下面積著半尺深的水。牆上的水位線一道一道，最高的那道比人還高。',
      b: function (b) {
        b.env('sky_road', ['vista_road'], ['far_road']);
        b.gndAll('gnd_mud'); b.gnd(0, b.at(.22), 'gnd_dirt'); b.gnd(b.at(.80), b.L, 'gnd_dirt');
        b.wall(b.at(.26), b.at(.74), 'wall_concrete', 3.2);
        b.fr('arch_culvert', b.at(.38)); b.fr('arch_culvert', b.at(.62));
        b.p('culvert', b.at(.50), 'far');
        b.p('rubble', b.at(.24), 'walk'); b.p('scrap_metal', b.at(.78), 'walk');
        b.p('guardrail', b.at(.12), 'far'); b.p('sign_warn', b.at(.86), 'far');
        b.scatterFlat(['puddle', 'puddle', 'mud_patch', 'leaf_litter'], 1.5, b.L - 1.5, 3);
        b.foreRow('fore_reeds', 1, b.L - 1, 8);
        b.beat(b.at(.38), '第一道涵洞'); b.beat(b.at(.62), '水位線');
      }
    },
    {
      k: 'open', s: '山脊上能看見整條公路。望遠鏡架在石堆上，鏡筒朝著集結點的方向。',
      b: function (b) {
        b.env('sky_road', ['vista_road'], ['far_road']);
        b.gndAll('gnd_gravel'); b.gnd(b.at(.40), b.at(.66), 'gnd_dirt');
        b.wall(b.at(.52), b.at(.88), 'wall_rock', 3.6);
        b.scat(['rubble', 'rubble_small', 'scrap_metal'], b.at(.10), b.at(.94), 8, 'walk');
        b.p('dead_tree', b.at(.22), 'far'); b.p('dead_tree', b.at(.34), 'far');
        b.p('sign_warn', b.at(.46), 'far'); b.p('sandbags', b.at(.60), 'walk');
        b.p('telegraph', b.at(.16), 'far');
        b.scatterFlat(['gravel_patch', 'grass_low', 'scrap_flat'], 2, b.L - 2, 3.6);
        b.foreRow('fore_rubble', 1, b.L - 1, 7);
        b.beat(b.at(.46), '石堆上的望遠鏡'); b.beat(b.at(.60), '觀測掩體');
      }
    },
    S.road0[5]
  ];

  /* ───────── 公路 · 鐵軌 ───────── */
  S.road2 = [
    {
      k: 'open', s: '平交道的警鈴早就啞了。柵欄卡在半舉，一輛轎車正好停在軌道中央。',
      b: function (b) {
        b.env('sky_road', ['vista_road'], ['far_road']);
        b.gndAll('gnd_ballast'); b.gnd(0, b.at(.24), 'gnd_asphalt'); b.gnd(b.at(.76), b.L, 'gnd_asphalt');
        b.p('crossing_gate', b.at(.30), 'far'); b.p('crossing_gate', b.at(.66), 'far');
        b.p('car_wreck', b.at(.48), 'far');
        b.row('rails', b.at(.26), b.at(.74), 4.0, 'walk');
        b.p('rail_signal', b.at(.36), 'far'); b.p('road_sign', b.at(.18), 'far');
        b.p('jersey', b.at(.60), 'walk'); b.p('rubble_small', b.at(.84), 'walk');
        b.scatterFlat(['gravel_patch', 'oil_patch', 'scrap_flat'], 2, b.L - 2, 4);
        b.foreRow('fore_rubble', 1, b.L - 1, 9);
        b.beat(b.at(.30), '啞掉的警鈴'); b.beat(b.at(.48), '軌道上的車');
      }
    },
    {
      k: 'open', s: '信號塔的控制箱被打開過。裡面的繼電器被拆走，只剩一排空插座。',
      b: function (b) {
        b.env('sky_road', ['vista_road'], ['far_road']);
        b.gndAll('gnd_ballast');
        b.p('rail_signal', b.at(.24), 'far'); b.p('rail_signal', b.at(.58), 'far');
        b.p('transformer', b.at(.40), 'far'); b.p('telegraph', b.at(.72), 'far');
        b.row('rails', b.at(.10), b.at(.90), 4.0, 'walk');
        b.p('crate_stack', b.at(.34), 'walk'); b.p('rubble_small', b.at(.66), 'walk');
        b.wall(b.at(.80), b.at(.94), 'wall_concrete', 2.6);
        b.scatterFlat(['gravel_patch', 'scrap_flat', 'grass_low'], 2, b.L - 2, 3.6);
        b.foreRow('fore_grass', 1, b.L - 1, 8);
        b.beat(b.at(.40), '被拆空的繼電器'); b.beat(b.at(.58), '信號塔');
      }
    },
    {
      k: 'open', s: '貨運列車停在彎道上，車廂門開著。裡面不是貨，是幾十張排好的行軍床。',
      b: function (b) {
        b.env('sky_road', ['vista_road'], ['far_road']);
        b.gndAll('gnd_ballast');
        b.p('freight_car', b.at(.24), 'far'); b.p('freight_car', b.at(.56), 'far');
        b.p('freight_car', b.at(.86), 'far');
        b.row('rails', b.at(.06), b.at(.96), 4.0, 'walk');
        b.p('barrel_cluster', b.at(.40), 'walk'); b.p('crate_stack', b.at(.70), 'walk');
        b.p('rail_signal', b.at(.14), 'far'); b.p('rubble_small', b.at(.50), 'walk');
        b.scatterFlat(['gravel_patch', 'scrap_flat', 'oil_patch'], 2, b.L - 2, 3.6);
        b.foreRow('fore_debris', 1, b.L - 1, 8);
        b.beat(b.at(.24), '開著的車廂門'); b.beat(b.at(.56), '行軍床');
      }
    },
    S.road0[5]
  ];

  /* ───────── 沼澤 · 淺灘 ───────── */
  S.swamp0 = [
    {
      k: 'open', s: '灘頭的泥上有一排腳印，只有去的方向。盡頭插著一根綁了布條的桿子。',
      b: function (b) {
        b.env('sky_swamp', ['vista_swamp'], ['far_swamp']);
        b.gndAll('gnd_mud'); b.gnd(b.at(.56), b.L, 'gnd_water');
        b.scat(['dead_tree', 'twisted_root'], b.at(.08), b.at(.92), 10, 'far');
        b.p('buoy', b.at(.42), 'walk'); b.p('plank_bridge', b.at(.62), 'walk');
        b.p('reed_clump', b.at(.30), 'far'); b.p('reed_clump', b.at(.78), 'far');
        b.p('submerged_car', b.at(.86), 'far');
        b.scatterFlat(['mud_patch', 'puddle', 'leaf_litter', 'grass_low'], 1.5, b.L - 1.5, 3);
        b.foreRow('fore_reeds', 1, b.L - 1, 6);
        b.beat(b.at(.42), '綁布條的桿子'); b.beat(b.at(.62), '棧板橋');
      }
    },
    {
      k: 'open', s: '枯樹林裡每棵樹都朝著同一個方向歪。樹皮上刻滿了計數的橫線，最多的一棵有兩百道。',
      b: function (b) {
        b.env('sky_swamp', ['vista_swamp'], ['far_swamp']);
        b.gndAll('gnd_mud');
        b.row('dead_tree', b.at(.06), b.at(.94), 6.5);
        b.scat(['twisted_root', 'reed_clump'], b.at(.10), b.at(.90), 8, 'far');
        b.p('bone_pile', b.at(.38), 'walk'); b.p('rubble_small', b.at(.66), 'walk');
        b.p('mush_cluster', b.at(.52), 'walk');
        b.scatterFlat(['leaf_litter', 'mud_patch', 'fungus', 'puddle'], 1.5, b.L - 1.5, 2.8);
        b.foreRow('fore_reeds', 1, b.L - 1, 5.5);
        b.beat(b.at(.38), '骸骨'); b.beat(b.at(.52), '兩百道刻痕');
      }
    },
    {
      k: 'open', s: '泥沼中央陷著一輛裝甲車，只剩砲塔露在外面。艙蓋是從裡面鎖上的。',
      b: function (b) {
        b.env('sky_swamp', ['vista_swamp'], ['far_swamp']);
        b.gndAll('gnd_mud'); b.gnd(b.at(.34), b.at(.70), 'gnd_water');
        b.p('submerged_car', b.at(.30), 'far'); b.p('truck_wreck', b.at(.54), 'far', { sink: .35 });
        b.p('sunken_boat', b.at(.80), 'far');
        b.p('reed_clump', b.at(.18), 'far'); b.p('dead_tree', b.at(.68), 'far');
        b.p('twisted_root', b.at(.44), 'walk'); b.p('bone_pile', b.at(.62), 'walk');
        b.scatterFlat(['mud_patch', 'puddle', 'puddle', 'fungus'], 1.5, b.L - 1.5, 2.6);
        b.foreRow('fore_reeds', 1, b.L - 1, 5);
        b.beat(b.at(.54), '陷住的裝甲車'); b.beat(b.at(.80), '沉船');
      }
    },
    {
      k: 'open', s: '廢船的甲板上長出一棵樹。船艙裡有燈，光是綠的，而且會呼吸。',
      b: function (b) {
        b.env('sky_swamp', ['vista_swamp'], ['far_swamp']);
        b.gndAll('gnd_water'); b.gnd(0, b.at(.20), 'gnd_mud');
        b.p('sunken_boat', b.at(.40), 'far'); b.p('stilt_hut', b.at(.74), 'far');
        b.p('dead_tree', b.at(.40), 'far', { on: 'sunken_boat', onFrac: .62 });
        b.p('plank_bridge', b.at(.58), 'walk'); b.p('buoy', b.at(.28), 'walk');
        b.p('reed_clump', b.at(.16), 'far'); b.p('mush_cluster', b.at(.66), 'walk');
        b.p('spore_pod', b.at(.88), 'far');
        b.scatterFlat(['puddle', 'fungus', 'mud_patch'], 1.5, b.L - 1.5, 2.8);
        b.foreRow('fore_reeds', 1, b.L - 1, 5);
        b.beat(b.at(.40), '甲板上的樹'); b.beat(b.at(.74), '會呼吸的綠光');
      }
    },
    {
      k: 'open', s: '祭壇的石階上擺著七個碗。每個碗裡都是不同的東西，沒有一樣是食物。',
      b: function (b) {
        b.env('sky_swamp', ['vista_swamp'], ['far_swamp']);
        b.gndAll('gnd_mud'); b.gnd(b.at(.36), b.at(.68), 'gnd_concrete');
        b.p('altar', b.at(.50), 'far');
        b.p('dead_tree', b.at(.22), 'far'); b.p('dead_tree', b.at(.78), 'far');
        b.row('spore_pod', b.at(.30), b.at(.70), 5.5);
        b.p('bone_pile', b.at(.42), 'walk'); b.p('bone_pile', b.at(.60), 'walk');
        b.p('mush_cluster', b.at(.36), 'walk');
        b.scatterFlat(['fungus', 'blood', 'leaf_litter', 'mud_patch'], 1.5, b.L - 1.5, 2.8);
        b.foreRow('fore_reeds', 1, b.L - 1, 5.5);
        b.beat(b.at(.50), '七個碗'); b.beat(b.at(.60), '祭壇前的骸骨');
      }
    },
    {
      k: 'open', s: '沼心沒有底。水面浮著一層會發光的膜，膜下面的東西正在慢慢往上浮。',
      b: function (b) {
        b.env('sky_swamp', ['vista_swamp'], ['far_swamp']);
        b.gndAll('gnd_water');
        b.row('spore_pod', b.at(.10), b.at(.90), 7);
        b.p('altar', b.at(.52), 'far'); b.p('church_frag', b.at(.84), 'far');
        b.p('dead_tree', b.at(.26), 'far'); b.p('twisted_root', b.at(.44), 'walk');
        b.p('mush_cluster', b.at(.62), 'walk'); b.p('bone_pile', b.at(.72), 'walk');
        b.scatterFlat(['fungus', 'fungus', 'puddle', 'mud_patch'], 1.5, b.L - 1.5, 2.4);
        b.foreRow('fore_reeds', 1, b.L - 1, 4.5);
        b.beat(b.at(.52), '沼心祭壇'); b.beat(b.at(.84), '上浮的東西');
      }
    }
  ];

  /* ───────── 沼澤 · 深沼 ───────── */
  S.swamp1 = [
    {
      k: 'open', s: '腐水區的水是溫的。踩下去會冒出氣泡，氣泡破裂時有鐵鏽的味道。',
      b: function (b) {
        b.env('sky_swamp', ['vista_swamp'], ['far_swamp']);
        b.gndAll('gnd_water'); b.gnd(0, b.at(.18), 'gnd_mud');
        b.scat(['dead_tree', 'twisted_root', 'reed_clump'], b.at(.08), b.at(.92), 7, 'far');
        b.p('submerged_car', b.at(.36), 'far'); b.p('buoy', b.at(.54), 'walk');
        b.p('plank_bridge', b.at(.70), 'walk'); b.p('bone_pile', b.at(.84), 'walk');
        b.scatterFlat(['puddle', 'fungus', 'mud_patch'], 1.5, b.L - 1.5, 2.6);
        b.foreRow('fore_reeds', 1, b.L - 1, 5);
        b.beat(b.at(.36), '溫水下的車'); b.beat(b.at(.70), '鐵鏽味的氣泡');
      }
    },
    {
      k: 'open', s: '孢子林在夜裡會亮。走過的人身上會沾一層粉，洗不掉，也不痛。',
      b: function (b) {
        b.env('sky_swamp', ['vista_swamp'], ['far_swamp']);
        b.gndAll('gnd_mud'); b.gnd(b.at(.40), b.at(.64), 'gnd_water');
        b.row('spore_pod', b.at(.06), b.at(.94), 4.5);
        b.row('mush_cluster', b.at(.14), b.at(.90), 6, 'walk');
        b.p('dead_tree', b.at(.30), 'far'); b.p('dead_tree', b.at(.66), 'far');
        b.p('stilt_hut', b.at(.86), 'far');
        b.scatterFlat(['fungus', 'fungus', 'leaf_litter'], 1.5, b.L - 1.5, 2.4);
        b.foreRow('fore_reeds', 1, b.L - 1, 4.5);
        b.beat(b.at(.30), '發光的孢子'); b.beat(b.at(.86), '林中的高腳屋');
      }
    },
    {
      k: 'open', s: '沉沒教堂的鐘樓還露在水面上。鐘舌被拆走了，但風大的時候它還是會響。',
      b: function (b) {
        b.env('sky_swamp', ['vista_swamp'], ['far_swamp']);
        b.gndAll('gnd_water'); b.gnd(0, b.at(.22), 'gnd_mud');
        b.p('church_frag', b.at(.42), 'far'); b.p('church_frag', b.at(.78), 'far');
        b.p('plank_bridge', b.at(.30), 'walk'); b.p('plank_bridge', b.at(.60), 'walk');
        b.p('dead_tree', b.at(.16), 'far'); b.p('buoy', b.at(.52), 'walk');
        b.p('bone_pile', b.at(.68), 'walk'); b.p('reed_clump', b.at(.90), 'far');
        b.scatterFlat(['puddle', 'fungus', 'leaf_litter'], 1.5, b.L - 1.5, 2.8);
        b.foreRow('fore_reeds', 1, b.L - 1, 5);
        b.beat(b.at(.42), '露出水面的鐘樓'); b.beat(b.at(.78), '沒有鐘舌的鐘');
      }
    },
    S.swamp0[5]
  ];

  /* ───────── 核心 · 外環 ───────── */
  S.core0 = [
    {
      k: 'open', s: '外圍防線的拒馬繞了三圈。最內圈的鐵絲上掛著身份牌，風一吹就一起響。',
      b: function (b) {
        b.env('sky_core', ['vista_core'], ['far_core']);
        b.gndAll('gnd_slag'); b.gnd(b.at(.30), b.at(.46), 'gnd_concrete');
        b.wall(b.at(.16), b.at(.34), 'wall_fence', 2.6);
        b.wall(b.at(.56), b.at(.74), 'wall_fence', 2.6);
        b.row('jersey', b.at(.08), b.at(.92), 7, 'walk');
        b.p('sandbags', b.at(.26), 'walk'); b.p('sandbags', b.at(.64), 'walk');
        b.p('totem', b.at(.44), 'far'); b.p('rad_sign', b.at(.50), 'far', { y: 1.4 });
        b.p('steel_column', b.at(.80), 'far'); b.p('slag_heap', b.at(.88), 'walk');
        b.scatterFlat(['ember', 'gravel_patch', 'scrap_flat'], 2, b.L - 2, 3.4);
        b.foreRow('fore_slag', 1, b.L - 1, 7);
        b.beat(b.at(.26), '三圈拒馬'); b.beat(b.at(.44), '身份牌');
      }
    },
    {
      k: 'open', s: '哨塔的探照燈每十二秒掃一次。塔下堆著空彈殼，踩上去像踩碎石。',
      b: function (b) {
        b.env('sky_core', ['vista_core'], ['far_core']);
        b.gndAll('gnd_slag');
        b.p('steel_column', b.at(.30), 'far'); b.p('steel_column', b.at(.38), 'far');
        b.p('catwalk', b.at(.34), 'far', { y: 3.2 });
        b.p('floodlight', b.at(.34), 'far'); b.p('floodlight', b.at(.72), 'far');
        b.wall(b.at(.52), b.at(.70), 'wall_core', 3.2);
        b.fr('door_factory', b.at(.60));
        b.p('sandbags', b.at(.24), 'walk'); b.p('barrel_cluster', b.at(.46), 'walk');
        b.p('slag_heap', b.at(.80), 'walk'); b.p('rad_sign', b.at(.86), 'far', { y: 1.5 });
        b.scatterFlat(['ember', 'scrap_flat', 'gravel_patch'], 2, b.L - 2, 3.2);
        b.foreRow('fore_slag', 1, b.L - 1, 7);
        b.beat(b.at(.34), '十二秒一掃'); b.beat(b.at(.80), '空彈殼堆');
      }
    },
    {
      k: 'open', s: '斷裂高架的橋面停在半空。鋼筋垂下來，像一排沒有彈奏的琴弦。',
      b: function (b) {
        b.env('sky_core', ['vista_core'], ['far_core']);
        b.gndAll('gnd_slag'); b.gnd(b.at(.44), b.at(.62), 'gnd_concrete');
        b.p('catwalk', b.at(.24), 'far', { y: 3.4 }); b.p('catwalk', b.at(.40), 'far', { y: 3.4 });
        b.p('rebar', b.at(.48), 'far'); b.p('rebar', b.at(.56), 'far');
        b.p('steel_column', b.at(.20), 'far'); b.p('steel_column', b.at(.72), 'far');
        b.wall(b.at(.78), b.L, 'wall_core', 3.6);
        b.p('slag_heap', b.at(.34), 'walk'); b.p('rubble', b.at(.62), 'walk');
        b.p('crane_hook', b.at(.50), 'far', { y: 1.6 });
        b.scatterFlat(['ember', 'scrap_flat', 'gravel_patch'], 2, b.L - 2, 3.2);
        b.foreRow('fore_rubble', 1, b.L - 1, 8);
        b.beat(b.at(.48), '垂下的鋼筋'); b.beat(b.at(.62), '斷橋正下方');
      }
    },
    {
      k: 'wall', s: '中央熔爐的觀火窗是橘色的。溫度計的指針已經彎了，貼在刻度盤最右邊。',
      b: function (b) {
        b.env('sky_under', ['vista_core'], ['far_core']);
        b.wallAll('wall_core', 4.4); b.gndAll('gnd_slag');
        b.p('furnace_door', b.at(.30), 'far'); b.p('furnace_door', b.at(.68), 'far');
        b.row('steel_column', b.at(.10), b.at(.92), 8);
        b.p('reactor_pipe', b.at(.48), 'far', { y: 2.6 });
        b.p('cooling_fins', b.at(.86), 'far'); b.p('slag_heap', b.at(.50), 'walk');
        b.p('rad_sign', b.at(.20), 'far', { y: 1.6 });
        b.scatterFlat(['ember', 'ember', 'scrap_flat'], 1.5, b.L - 1.5, 2.8);
        b.foreRow('fore_slag', 1, b.L - 1, 8);
        b.beat(b.at(.30), '一號觀火窗'); b.beat(b.at(.68), '彎掉的指針');
      }
    },
    {
      k: 'wall', s: '核心沒有門。牆自己會打開，然後在你身後合上。這裡的空氣是甜的。',
      b: function (b) {
        b.env('sky_under', ['vista_core'], ['far_core']);
        b.wallAll('wall_core', 4.4); b.gndAll('gnd_steel');
        b.p('blast_door', b.at(.46), 'far');
        b.row('steel_column', b.at(.10), b.at(.90), 6);
        b.p('giant_gear', b.at(.24), 'far'); b.p('giant_gear', b.at(.72), 'far');
        b.p('reactor_pipe', b.at(.50), 'far', { y: 2.8 });
        b.p('totem', b.at(.36), 'far'); b.p('slag_heap', b.at(.60), 'walk');
        b.scatterFlat(['ember', 'ember', 'scrap_flat'], 1.5, b.L - 1.5, 2.4);
        b.foreRow('fore_slag', 1, b.L - 1, 7);
        b.beat(b.at(.24), '巨型齒輪'); b.beat(b.at(.46), '會自己打開的牆');
      }
    }
  ];

  /* ───────── 核心 · 內環 ───────── */
  S.core1 = [
    {
      k: 'tunnel', s: '通風井的葉片還在轉，但沒有風。聲音是從下面傳上來的，規律得像呼吸。',
      b: function (b) {
        b.env('sky_under', null, ['far_rock']);
        b.wallAll('wall_core', 3.6); b.gndAll('gnd_grate');
        b.row('vent_fan', b.at(.14), b.at(.86), 7);
        b.p('steel_column', b.at(.30), 'far'); b.p('steel_column', b.at(.66), 'far');
        b.fr('grate_open', b.at(.44)); b.fr('grate_open', b.at(.78));
        b.p('ladder', b.at(.56), 'far'); b.p('slag_heap', b.at(.38), 'walk');
        b.scatterFlat(['ember', 'scrap_flat', 'gravel_patch'], 2, b.L - 2, 3.4);
        b.foreRow('fore_grate', 1, b.L - 1, 10);
        b.beat(b.at(.30), '無風的葉片'); b.beat(b.at(.56), '往下的直梯');
      }
    },
    {
      k: 'wall', s: '管道區的每一根管都標著流向。有幾根的箭頭被重新漆過，指向相反的方向。',
      b: function (b) {
        b.env('sky_under', null, ['far_core']);
        b.wallAll('wall_pipe', 4.0); b.gndAll('gnd_steel');
        b.row('valve', b.at(.10), b.at(.90), 5);
        b.p('reactor_pipe', b.at(.26), 'far', { y: 2.4 }); b.p('reactor_pipe', b.at(.64), 'far', { y: 2.4 });
        b.p('cooling_fins', b.at(.46), 'far'); b.p('transformer', b.at(.82), 'far');
        b.p('slag_heap', b.at(.34), 'walk'); b.p('barrel', b.at(.58), 'walk');
        b.scatterFlat(['ember', 'oil_patch', 'scrap_flat'], 2, b.L - 2, 3.2);
        b.foreRow('fore_pipe', 1, b.L - 1, 11);
        b.beat(b.at(.26), '反漆的箭頭'); b.beat(b.at(.64), '高壓管排');
      }
    },
    {
      k: 'wall', s: '反應爐的外殼在震動。震動的間隔和人的心跳一樣，久了會分不出來是哪一個。',
      b: function (b) {
        b.env('sky_under', ['vista_core'], ['far_core']);
        b.wallAll('wall_core', 4.4); b.gndAll('gnd_steel');
        b.p('cooling_fins', b.at(.24), 'far'); b.p('cooling_fins', b.at(.56), 'far');
        b.p('blast_door', b.at(.80), 'far');
        b.row('steel_column', b.at(.10), b.at(.92), 7);
        b.p('reactor_pipe', b.at(.40), 'far', { y: 2.8 });
        b.p('giant_gear', b.at(.68), 'far'); b.p('slag_heap', b.at(.48), 'walk');
        b.p('rad_sign', b.at(.16), 'far', { y: 1.6 });
        b.scatterFlat(['ember', 'ember', 'scrap_flat'], 1.5, b.L - 1.5, 2.6);
        b.foreRow('fore_slag', 1, b.L - 1, 8);
        b.beat(b.at(.24), '震動的外殼'); b.beat(b.at(.80), '防爆門');
      }
    },
    S.core0[4]
  ];

  /* ═════════ 事件配景：依事件型別補上敘事道具（固定，不隨機） ═════════ */
  var COVER = {
    factory: ['barrel_cluster', 'crate_stack', 'sandbags', 'tire_stack'],
    lab: ['sample_shelf', 'crate_stack', 'locker'],
    road: ['jersey', 'tire_stack', 'sandbags', 'barrel_cluster'],
    swamp: ['twisted_root', 'reed_clump', 'scrap_metal', 'sandbags'],
    core: ['sandbags', 'slag_heap', 'steel_column', 'barrel_cluster']
  };
  var CACHE = {
    factory: ['crate_stack', 'locker', 'cable_spool'],
    lab: ['lab_cart', 'specimen', 'sample_shelf'],
    road: ['crate_stack', 'barrel_cluster', 'tire_stack'],
    swamp: ['bone_pile', 'mush_cluster', 'crate_stack'],
    core: ['crate_stack', 'barrel_cluster', 'cooling_fins']
  };

  /* ═════════ 組裝：把腳本烘焙成寫死的世界資料 ═════════ */
  function buildRoute(rk, ri) {
    var names = RN[rk][ri], rec = S[rk + ri], els = [], nodes = [], cur = 0;
    for (var i = 0; i < names.length; i++) {
      var name = names[i], id = rk + '_r' + ri + '_n' + i;
      var h = K.hash(id), indoor = classify(rk, name);
      var len = indoor ? 30 + (h % 21) : 100 + (h % 51);
      var rp = rec[i];
      var node = {
        id: id, i: i, name: name, region: rk, route: ri,
        x0: cur, x1: cur + len, len: len, kind: rp.k, story: rp.s, indoor: indoor,
        env: { sky: 'sky_' + rk, ceil: null, vista: ['vista_' + rk], far: ['far_' + rk], dust: 1 }
      };
      var R = K.mul(h ^ 0x9e3779b9);
      var b = new B(cur, len, R, els, node);
      rp.b(b);
      /* 事件槽（與遊戲同密度）＋ 配景 */
      var evs = C.eventSlots(len, K.mul(h ^ 0x51ed2701));
      for (var e = 0; e < evs.length; e++) {
        var ev = evs[e]; ev.x = Math.round((cur + ev.x) * 100) / 100;
        ev.id = id + '_e' + e;
        var lr = K.mul(h + e * 7919);
        if (ev.type === 'combat') {
          var cv = COVER[rk][Math.floor(lr() * COVER[rk].length) % COVER[rk].length];
          ev.coverId = ev.id + '_cover';
          els.push({ t: 'prop', id: ev.coverId, eventId: ev.id, combatCover: 1, x: ev.x - 1.35, a: cv, d: 'walk' });
          els.push({ t: 'flat', x: ev.x - .4, a: 'blood', d: .46 });
          els.push({ t: 'prop', x: ev.x - 1.9, a: 'rubble_small', d: 'walk' });
          ev.tag = '交戰 · 掩體';
        } else if (ev.type === 'search') {
          var ca = CACHE[rk][Math.floor(lr() * CACHE[rk].length) % CACHE[rk].length];
          els.push({ t: 'prop', x: ev.x + .9, a: ca, d: 'far' });
          els.push({ t: 'flat', x: ev.x - .6, a: 'scrap_flat', d: .5 });
          ev.tag = '搜索 · 補給點';
        } else { ev.tag = '空場 · 過場'; }
      }
      node.events = evs;
      node.beats = b.beats;
      nodes.push(node);
      cur += len;
    }
    /* 常設世界掩體與戰鬥事件無關；在編輯階段寫入固定世界座標。 */
    var worldCoverIndex = 0;
    for (var wx = 9; wx < cur - 4; wx += 8) {
      var wr = K.mul(K.hash(rk + ':world-cover:' + ri + ':' + worldCoverIndex));
      var wa = COVER[rk][Math.floor(wr() * COVER[rk].length) % COVER[rk].length];
      els.push({ t: 'prop', id: rk + '_r' + ri + '_world_cover_' + worldCoverIndex,
        combatCover: 1, worldCover: 1, x: Math.round((wx + wr() * 1.5) * 100) / 100, a: wa, d: 'walk' });
      worldCoverIndex++;
    }
    stitch(rk, nodes, els);
    wallEnds(rk, els);             /* 節點內的墙端也要實體收頭 */
    groundSeams(els);              /* 所有地面材質接縫 */
    sanitize(rk, nodes, els);      /* 淘汰非寫實 / 浮空 / 室内外錯置 / 無地面 */
    dress(rk, nodes, els);         /* 依節點室內外補密度 */
    thin(els);                     /* 同類最小間距：基礎設施不排籬笆 */
    groundRule(els);               /* 先定深度，否則鬆弛完又被換車道 */
    relax(rk, nodes, els);         /* 重疊鬆弛 */
    fillWindows(rk, nodes, els);   /* 保證每個可視窗都有內容（pickOk 已守最小間距） */
    relax(rk, nodes, els);
    /* 鬆弛會把同類物件又推近 → 最後再疏化一次，再補空窗。
       thin 只刪、fillWindows 只加且守間距，兩者都不移動座標，所以一定收斂：
       最小間距 ✓（thin 保證，fillWindows 的 pickOk 不破壞）
       無空窗 ✓（fillWindows 保證）
       無互插 ✓（fillWindows 只在「窗內沒有任何 ≥0.5 m 物件」時才加） */
    thin(els);
    fillWindows(rk, nodes, els);
    syncMounts(els);
    laneMarks(rk, nodes, els);
    padEnds(rk, nodes, els);       /* 端點外延伸，鏡頭不會看到虛空 */
    /* 掩體以穩定 ID 綁定事件；座標只從最終元素讀取，絕不由距離猜測。 */
    var combatCovers = {};
    for (var ci = 0; ci < els.length; ci++) {
      var ce = els[ci];
      if (ce.combatCover) combatCovers[ce.id] = ce;
    }
    for (var ni = 0; ni < nodes.length; ni++) {
      for (var ei = 0; ei < nodes[ni].events.length; ei++) {
        var nev = nodes[ni].events[ei];
        if (nev.type === 'combat' && (!nev.coverId || !combatCovers[nev.coverId]))
          throw new Error('Combat event cover missing: ' + nev.id);
      }
    }
    els.sort(function (a, b2) { return (a.x != null ? a.x : a.x0) - (b2.x != null ? b2.x : b2.x0); });
    return { region: rk, route: ri, name: REG[rk].routes[ri], len: cur, nodes: nodes, els: els };
  }

  /* ═════════ 接縫：開闊 ↔ 垂直墙面 的實體過渡（不是淡入） ═════════ */
  function wallAt(els, x) {
    var best = null;
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      if (e.t !== 'wall' || e.a === 'wall_fence') continue;
      if (x >= e.x0 - .01 && x <= e.x1 + .01) { if (!best || e.h > best.h) best = e; }
    }
    return best;
  }
  function gndAt(els, x) {
    for (var i = 0; i < els.length; i++) { var e = els[i]; if (e.t === 'ground' && x >= e.x0 && x < e.x1) return e.a; }
    return 'gnd_concrete';
  }
  function stitch(rk, nodes, els) {
    var RUB = { factory: 'rubble', lab: 'rubble_small', road: 'rubble', swamp: 'twisted_root', core: 'slag_heap' };
    for (var i = 0; i < nodes.length - 1; i++) {
      var A = nodes[i], Bn = nodes[i + 1], bx = Bn.x0;
      var wa = wallAt(els, bx - .6), wb = wallAt(els, bx + .6);
      var ha = wa ? wa.h : 0, hb = wb ? wb.h : 0;
      A.trans = A.trans || {}; Bn.trans = Bn.trans || {};
      if (ha < 1 && hb >= 1) {
        /* 開闊 → 牆：不再凭空降坡；牆由原生牆段與地面碎料收頭，背後仍是連續世界。 */
        els.push({ t: 'prop', x: bx - 2.4, a: RUB[rk], d: 'walk' });
        els.push({ t: 'prop', x: bx - 1.0, a: 'rubble_small', d: 'walk' });
        els.push({ t: 'flat', x: bx - 2.4, a: 'gravel_patch', d: .3 });
        els.push({ t: 'flat', x: bx - .8, a: 'scrap_flat', d: .52 });
        A.trans.out = '實體墻收頭 → 廠體'; Bn.trans.in = '實體墻收頭 ← 開闊';
        A.beats.push({ x: bx, s: '過渡：實體墻收頭' });
      } else if (ha >= 1 && hb < 1) {
        /* 牆 → 開闊：同樣以原生牆段與門楣收頭，而不是把牆降成不自然的矮條。 */
        els.push({ t: 'prop', x: bx + 1.8, a: RUB[rk], d: 'walk' });
        els.push({ t: 'prop', x: bx + 3.4, a: 'rubble_small', d: 'walk' });
        els.push({ t: 'flat', x: bx + .8, a: 'gravel_patch', d: .34 });
        A.trans.out = '實體墻收頭 → 開闊'; Bn.trans.in = '實體墻收頭 ← 廠體';
        A.beats.push({ x: bx, s: '過渡：實體墻收頭' });
      } else if (Math.abs(ha - hb) > .8) {
        /* 墙 ↔ 墙：房高不同 → 墙高斜坡 + 門楣框 + 門柱，避免垂直硬切 */
        var mid = (ha + hb) / 2, a0 = bx - 3.2;
        if (ha > hb) {
          /* 由高降低：把左側墙裁到斜坡起點，否則 max() 會盖掉斜坡 */
          for (var q = 0; q < els.length; q++) {
            var wq = els[q];
            if (wq.t !== 'wall' || wq.x1 < bx - .02 || wq.x1 > bx + .02 || wq.x0 >= a0) continue;
            var tq = (a0 - wq.x0) / Math.max(.001, wq.x1 - wq.x0);
            wq.h1 = wq.h + (wq.h1 - wq.h) * tq; wq.x1 = a0;
          }
        }
        els.push({ t: 'wall', x0: a0, x1: bx, a: wa.a, h: ha, h1: hb, tr: 1, cl: wa.cl || wb.cl || 0 });
        var DOOR = { factory: 'door_factory', lab: 'door_lab', road: 'door_open', swamp: 'door_open', core: 'door_factory' };
        var COL = { factory: 'pillar', lab: 'steel_column', road: 'wall_stub', swamp: 'church_frag', core: 'steel_column' };
        els.push({ t: 'frame', x: bx, a: DOOR[rk] });
        els.push({ t: 'prop', x: bx - 1.35, a: COL[rk], d: 'far' });
        els.push({ t: 'prop', x: bx + 1.35, a: COL[rk], d: 'far', flip: true });
        els.push({ t: 'prop', x: bx + 2.1, a: 'rubble_small', d: 'walk' });
        els.push({ t: 'flat', x: bx - .9, a: 'gravel_patch', d: .3 });
        els.push({ t: 'flat', x: bx + .5, a: 'scrap_flat', d: .5 });
        A.trans.out = '牆高斜坡 → 門楣'; Bn.trans.in = '門柱 ← 墙高斜坡';
        A.beats.push({ x: bx - 1.6, s: '過渡：' + (ha > hb ? '墙高降階' : '墙高升階') + ' + 門楣' });
      }
      /* 地面材質切換：鋪一條碎石帶，避免硬切 */
      var ga = gndAt(els, bx - .5), gb = gndAt(els, bx + .5);
      if (ga !== gb) {
        els.push({ t: 'flat', x: bx - .8, a: 'gravel_patch', d: .22 });
        els.push({ t: 'flat', x: bx + .6, a: 'gravel_patch', d: .62 });
        els.push({ t: 'flat', x: bx, a: 'scrap_flat', d: .42 });
      }
    }
    /* 端點封邊：路線起訖的墙給一個端柱，避免憑空截斷 */
    var last = nodes[nodes.length - 1];
    els.push({ t: 'prop', x: last.x1 - 1.2, a: 'wall_stub', d: 'far', flip: true });
  }

  /* ═════════ 排布總體修正：不是只修使用者點名的那幾項 ═════════════════════
     ① 非寫實造物（骷髏圖騰 / 骨堆 / 燭台祭壇 / 巨型孢子球）全面淘汰並替換
     ② 浮空：地面型不許有 y；壁掛型下方必須真的有墙；掛載型必須有宿主物件
     ③ 室內節點不出現野外景物，室外節點不出現室內器材
     ④ 脚下沒有 ground 區段的景物一律移除
     ⑤ 同深度大件互相插穿 → 鬆弛推開（尺寸用 SIZE_K，與玩家同尺度）        */
  var RETIRED = { totem: 1, bone_pile: 1, altar: 1, spore_pod: 1 };
  var RETIRE_SUB = {
    totem: { swamp: 'dead_tree', core: 'steel_column', factory: 'pylon', lab: 'pylon', road: 'telegraph' },
    bone_pile: { swamp: 'scrap_metal', core: 'slag_heap', factory: 'scrap_metal', lab: 'rubble_small', road: 'rubble' },
    altar: { swamp: 'church_frag', core: 'wall_stub', factory: 'wall_stub', lab: 'wall_stub', road: 'church_frag' },
    spore_pod: { swamp: 'mush_cluster', core: 'slag_heap', factory: 'rubble', lab: 'rubble_small', road: 'reed_clump' }
  };
  /* 壁掛型：必须有墙托住 */
  var WALLMOUNT = {
    wall_stain: 1, poster: 1, graffiti: 1, wall_num: 1, extinguisher: 1, conduit: 1, duct: 1,
    cable_tray: 1, lamp_cage: 1, ceiling_lamp: 1, rad_sign: 1, biohazard: 1, ladder: 1,
    vent_fan: 1, pipe_run: 1, reactor_pipe: 1, catwalk: 1, monitor_bank: 1
  };
  /* 吊掛型：必須掛在宿主（屋頂 / 桁架）上，且節點必須有頂 */
  var HANG = { chain_hook: 1, crane_hook: 1, ceiling_lamp: 1, lamp_cage: 1 };
  /* 有機堆叢：本來就可以互相疊压，只有剛體互插才算缺陷 */
  var SOFT = {
    reed_clump: 1, mush_cluster: 1, twisted_root: 1, grass_low: 1, rubble: 1, rubble_small: 1,
    scrap_metal: 1, slag_heap: 1, sandbags: 1, hay_bale: 1, leaf_litter: 1, tire_stack: 1,
    barrel_cluster: 1, rebar: 1, dead_tree: 1, tree_pine: 1
  };
  /* 連續帶：本來就該首尾相接，不參與重疊判定 */
  var CONT = {
    rails: 1, guardrail: 1, catwalk: 1, cable_tray: 1, pipe_run: 1, reactor_pipe: 1,
    plank_bridge: 1, conduit: 1, duct: 1, pallet: 1
  };
  /* 只該出現在戶外的景物 */
  var OUT_ONLY = {
    dead_tree: 1, tree_pine: 1, twisted_root: 1, reed_clump: 1, mush_cluster: 1, windmill: 1,
    water_tower: 1, pylon: 1, telegraph: 1, stilt_hut: 1, sunken_boat: 1, submerged_car: 1,
    hay_bale: 1, farm_chunk: 1, church_frag: 1, tent: 1, buoy: 1, stack_small: 1,
    traffic_light: 1, rail_signal: 1, crossing_gate: 1, road_sign: 1, billboard: 1,
    gas_pump: 1, toll_booth: 1, canopy_col: 1, pump_shed: 1, fence_gate: 1, gate_post: 1,
    culvert: 1, tunnel_portal: 1, car_wreck: 1, car_flipped: 1, truck_wreck: 1, bus_wreck: 1,
    freight_car: 1, rails: 1, jersey: 1, guardrail: 1, plank_bridge: 1
  };
  /* 只該出現在室內的器材 */
  var IN_ONLY = {
    lab_bench: 1, lab_cart: 1, sample_shelf: 1, server_rack: 1, cage_rack: 1, cryo_pod: 1,
    culture_tank: 1, gurney: 1, monitor_bank: 1, specimen: 1, decon_arch: 1, lathe: 1,
    locker: 1, shelf: 1, workbench: 1, ceiling_lamp: 1, lamp_cage: 1, catwalk: 1,
    chain_hook: 1, crane_hook: 1, blast_door: 1, furnace_door: 1
  };

  function nodeOf(nodes, x) {
    for (var i = 0; i < nodes.length; i++) if (x >= nodes[i].x0 - .01 && x <= nodes[i].x1 + .01) return nodes[i];
    return null;
  }
  function hasGround(els, x) {
    for (var i = 0; i < els.length; i++) { var e = els[i]; if (e.t === 'ground' && x >= e.x0 - .05 && x <= e.x1 + .05) return true; }
    return false;
  }

  /* 同类物件的最小間距（公尺）：基礎設施不可能每 2 m 一根。
     沒有這條，自動補密度會把電桿 / 探照燈 / 號誌排成一片籬笆——正是「突兀、莫名其妙」的來源。 */
  var MIN_GAP = {
    telegraph: 18, pylon: 42, floodlight: 15, traffic_light: 26, rail_signal: 30,
    water_tower: 65, windmill: 55, stack_small: 48, billboard: 36, road_sign: 13,
    sign_warn: 11, crossing_gate: 42, toll_booth: 65, gas_pump: 7, canopy_col: 6,
    gate_post: 9, fence_gate: 26, church_frag: 65, stilt_hut: 42, pump_shed: 36,
    farm_chunk: 48, tent: 22, tank: 13, tank_small: 11, transformer: 12, boiler: 15,
    generator: 13, lathe: 9, workbench: 9, server_rack: 4, locker: 3, cryo_pod: 7,
    culture_tank: 7, gurney: 11, lab_bench: 9, monitor_bank: 9, decon_arch: 26,
    blast_door: 22, furnace_door: 19, giant_gear: 26, cable_spool: 11, container: 13,
    freight_car: 15, truck_wreck: 19, bus_wreck: 26, car_wreck: 13, car_flipped: 19,
    submerged_car: 22, sunken_boat: 48, tunnel_portal: 90, culvert: 32, stairs: 22,
    plank_bridge: 26, buoy: 13, booth: 30, pillar: 0, steel_column: 0, pipe_rack: 12,
    cooling_fins: 14, valve: 0, vent_fan: 8, ladder: 14, catwalk: 16, specimen: 6,
    sample_shelf: 0, cage_rack: 0, shelf: 0, lab_cart: 7, pallet: 0,
    campfire: 18, wall_stub: 0,
    /* 散落物 / 自然堆叢：本來就該成堆成片，不設最小間距（0＝不約束） */
    dead_tree: 0, tree_pine: 0, twisted_root: 0, reed_clump: 0, mush_cluster: 0,
    barrel_cluster: 0, barrel: 0, barrel_tipped: 0, crate_stack: 0, tire_stack: 0,
    sandbags: 0, jersey: 0, rubble: 0, rubble_small: 0, scrap_metal: 0,
    slag_heap: 0, rebar: 0, hay_bale: 0, guardrail: 0, rails: 0, grass_low: 0, leaf_litter: 0
  };
  function gapOf(id) { var g = MIN_GAP[id]; return g == null ? 3 : g; }
  /* 依最小間距疏化：保留先到者，移除後到的重複基礎設施 */
  function thin(els) {
    var last = {}, ps = [];
    for (var i = 0; i < els.length; i++) if (els[i].t === 'prop' && !els[i].y && !els[i].mount) ps.push(els[i]);
    ps.sort(function (a, b) { return a.x - b.x; });
    /* 用物件身分標記，不能用索引：els 此刻尚未排序，索引對不上 */
    var drop = [];
    for (var j = 0; j < ps.length; j++) {
      var e = ps[j], g = gapOf(e.a);
      if (g > 0 && last[e.a] != null && e.x - last[e.a] < g) {
        if (e.combatCover) { last[e.a] = e.x; continue; }
        drop.push(e); continue;
      }
      last[e.a] = e.x;
    }
    if (!drop.length) return 0;
    var keep = [];
    for (var k = 0; k < els.length; k++) { if (drop.indexOf(els[k]) >= 0) continue; keep.push(els[k]); }
    els.length = 0;
    for (var m = 0; m < keep.length; m++) els.push(keep[m]);
    return drop.length;
  }
  /* 補密度時過濾：候選 id 若在最小間距內已有同類，換下一個 */
  function pickOk(els, pool, x, R) {
    var n = pool.length;
    for (var t = 0; t < n; t++) {
      var id = pool[(Math.floor(R() * n) + t) % n], g = gapOf(id), ok = true;
      for (var i = 0; i < els.length; i++) {
        var e = els[i];
        if (e.t === 'prop' && e.a === id && Math.abs(e.x - x) < g) { ok = false; break; }
      }
      if (ok) return id;
    }
    return null;
  }

  function sanitize(rk, nodes, els) {
    var D = G.STRATA_ART.defs, base = rk.replace(/2$/, '');
    var keep = [];
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      if (e.t !== 'prop') { keep.push(e); continue; }
      /* ① 淘汰非寫實 */
      if (RETIRED[e.a]) {
        var sub = RETIRE_SUB[e.a] && RETIRE_SUB[e.a][base];
        if (!sub || !D[sub]) continue;
        e.a = sub; delete e.y;
      }
      var d = D[e.a]; if (!d) continue;
      var nd = nodeOf(nodes, e.x);
      /* ② 浮空 / 掛載 */
      if (e.y || e.on) {
        if (e.on) {
          /* 明確掛載：找出宿主物件，底緣貼在宿主頂部比例處 */
          var host = null;
          for (var q = 0; q < els.length; q++) {
            var hq = els[q];
            if (hq.t === 'prop' && hq.a === e.on && Math.abs(hq.x - e.x) < 3.2) { host = hq; break; }
          }
          if (host && D[host.a]) {
            e.x = host.x + (e.dx || 0);
            e.y = Math.round(D[host.a].h * (e.onFrac == null ? .7 : e.onFrac) * 100) / 100;
            e.mount = host.a;                 /* 留下掛載依據，稽核可驗證不是憑空浮空 */
            e.mdx = Math.round((e.x - host.x) * 100) / 100;
          } else { delete e.y; }
          delete e.on; delete e.onFrac; delete e.dx;
        } else if (WALLMOUNT[e.a]) {
          var wl = wallAt(els, e.x);
          var need = e.y + d.h * .5;
          if (!wl || Math.max(wl.h, wl.h1) < need - .1) continue;   /* 無墙可掛 → 移除 */
        } else if (HANG[e.a]) {
          if (!nd || !nd.env || !nd.env.ceil) continue;             /* 無屋頂可吊 → 移除 */
        } else {
          delete e.y;                                              /* 地面型被抬升 → 落地 */
        }
      }
      /* ③ 室內 / 室外錯置 */
      if (nd) {
        if (nd.indoor && OUT_ONLY[e.a]) continue;
        if (!nd.indoor && IN_ONLY[e.a]) continue;
      }
      /* ④ 無地面 */
      if (!e.y && !hasGround(els, e.x)) continue;
      keep.push(e);
    }
    els.length = 0;
    for (var k = 0; k < keep.length; k++) els.push(keep[k]);
  }

  /* 掛載跟隨：宿主被鬆弛推開後，掛在它上面的景物必須一起走 */
  function syncMounts(els) {
    for (var i = 0; i < els.length; i++) {
      var e = els[i]; if (e.t !== 'prop' || !e.mount) continue;
      var best = null, bd = 1e9;
      for (var j = 0; j < els.length; j++) {
        var q = els[j]; if (q.t !== 'prop' || q.a !== e.mount) continue;
        var dd = Math.abs(q.x + (e.mdx || 0) - e.x);
        if (dd < bd) { bd = dd; best = q; }
      }
      if (best && bd < 6) e.x = Math.round((best.x + (e.mdx || 0)) * 100) / 100;
      else { delete e.y; delete e.mount; delete e.mdx; }
    }
  }

  /* 重疊鬆弛：以「玩家同尺度」的實際繪製寬度判定，大件互相插穿就推開 */
  function relax(rk, nodes, els) {
    var D = G.STRATA_ART.defs, SK = GEO.SIZE_K;
    var len = nodes.length ? nodes[nodes.length - 1].x1 : 0;
    var lanes = { far: [], walk: [], near: [] };
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      if (e.t !== 'prop' || e.y || e.mount || CONT[e.a]) continue;
      var d = D[e.a]; if (!d || d.w < .8) continue;
      (lanes[e.d || 'far'] || lanes.far).push(e);
    }
    for (var ln in lanes) {
      var arr = lanes[ln];
      arr.sort(function (a, b) { return a.x - b.x; });
      for (var pass = 0; pass < 28; pass++) {
        var moved = 0;
        for (var j = 1; j < arr.length; j++) {
          var a = arr[j - 1], b = arr[j];
          var wa = D[a.a].w * SK, wb = D[b.a].w * SK;
          var soft = SOFT[a.a] || SOFT[b.a];
          var big = soft ? .55 : ((wa >= 3.4 && wb >= 3.4) ? .80 : .88);
          var need = (wa + wb) * .5 * big * 1.03;   /* 3% 餘裕，避免收斂在判定邊界上 */
          var gap = b.x - a.x;
          if (gap >= need) continue;
          var push = (need - gap) * .5;
          /* 小的讓大的：位移按寬度反比分配 */
          var fa = wb / (wa + wb), fb = wa / (wa + wb);
          var lim = 4.0;
          a.x = Math.max(.4, a.x - Math.min(lim, push * 2 * fa));
          b.x = Math.min(len - .4, b.x + Math.min(lim, push * 2 * fb));
          moved++;
        }
        if (!moved) break;
      }
      for (var m = 0; m < arr.length; m++) arr[m].x = Math.round(arr[m].x * 100) / 100;
    }
    syncMounts(els);
  }

  /* 空窗保證：任何一個可視窗（≈4.8 m）都不該完全沒有內容。
     有墙 + 墙面掛飾 / 開口的窗不算空；其餘補一件區域語彙的中景。 */
  function fillWindows(rk, nodes, els) {
    var D = G.STRATA_ART.defs;
    var win = 390 / (GEO.ppmOf(396) * GEO.S_FAR);
    var len = nodes.length ? nodes[nodes.length - 1].x1 : 0;
    /* 整條路線連續掃描（不逐節點），否則節點交界處會留下空窗 */
    for (var x = 0; x < len - .3; x += win * .5) {
      var lo = x, hi = x + win, n2 = 0, dressed = 0, framed = 0, walled = 0;
      for (var i = 0; i < els.length; i++) {
        var e = els[i];
        if (e.t === 'prop') {
          if (e.x < lo || e.x >= hi) continue;
          var dd = D[e.a]; if (!dd) continue;
          if (e.y) dressed++;
          else if (e.d !== 'near' && dd.w * GEO.SIZE_K >= .5) n2++;
        } else if (e.t === 'frame') { if (e.x >= lo && e.x < hi) framed++; }
        else if (e.t === 'wall') { if (e.x1 > lo && e.x0 < hi && Math.max(e.h, e.h1) > 1.2) walled = 1; }
      }
      if (n2 > 0 || (walled && dressed + framed > 0)) continue;
      var cx = Math.min(lo + win * .5, len - .8);
      if (cx < lo) continue;                 /* 尾端夾位若落在窗外就跳過，否則多窗疊在同一點 */
      cx = Math.round(cx * 10) / 10;
      var nd = nodeOf(nodes, cx); if (!nd) continue;
      if (!hasGround(els, cx)) continue;
      var R3 = K.mul(K.hash(nd.id) ^ Math.round(cx * 10));
      var pool = poolFor({ IN: MID_IN, OUT: MID_OUT }, rk, nd.indoor);
      var id = pickOk(els, pool, cx, R3) || pickOk(els, CLUTTER[rk.replace(/2$/, '')], cx, R3);
      if (!id) continue;
      els.push({ t: 'prop', x: cx, a: id, d: 'far', flip: !(D[id] && D[id].noFlip) && R3() < .4 });
    }
  }

  /* ═════════ 墙端 / 地面材質接縫：節點「內部」的墙起訖也要實體收頭 ═════════
     stitch() 只處理節點交界；但腳本裡 b.wall(a,z,...) 會在節點內開始 / 結束，
     那些端點原本是一刀切的垂直邊 + 天空，正是「突兀、莫名其妙」的另一個來源。 */
  function wallEnds(rk, els) {
    var ws = els.filter(function (e) { return e.t === 'wall' && e.a !== 'wall_fence'; });
    function hAt(x) {
      var b = 0;
      for (var i = 0; i < ws.length; i++) { var w = ws[i]; if (x >= w.x0 && x <= w.x1) b = Math.max(b, w.h, w.h1); }
      return b;
    }
    var RUB = { factory: 'rubble', lab: 'rubble_small', road: 'rubble', swamp: 'twisted_root', core: 'slag_heap' };
    var add = [];
    for (var i = 0; i < ws.length; i++) {
      var w = ws[i]; if (w.tr) continue;
      var span = w.x1 - w.x0; if (span < 3) continue;
      /* 左端：原生牆段直接收頭；瓦礫只負責接地，不再伪造矮牆斜坡。 */
      if (w.h - hAt(w.x0 - .4) > .8 && hAt(w.x0 - 2.6) < .4) {
        add.push({ t: 'prop', x: w.x0 - 1.7, a: RUB[rk] || 'rubble', d: 'far' });
        add.push({ t: 'flat', x: w.x0 - 1.2, a: 'gravel_patch', d: .3 });
      }
      /* 右端 */
      if (w.h1 - hAt(w.x1 + .4) > .8 && hAt(w.x1 + 2.6) < .4) {
        add.push({ t: 'prop', x: w.x1 + 1.7, a: RUB[rk] || 'rubble', d: 'far' });
        add.push({ t: 'flat', x: w.x1 + 1.2, a: 'gravel_patch', d: .3 });
      }
    }
    for (var j = 0; j < add.length; j++) els.push(add[j]);
    return add.length;
  }

  /* 地面材質切換：每一處（不只節點交界）都鋪碎石帶，避免一條垂直硬接縫 */
  function groundSeams(els) {
    var gs = els.filter(function (e) { return e.t === 'ground'; }).sort(function (a, b) { return a.x0 - b.x0; });
    var n = 0;
    for (var i = 1; i < gs.length; i++) {
      var a = gs[i - 1], b = gs[i];
      if (a.a === b.a) continue;
      var bx = Math.max(a.x0, Math.min(a.x1, b.x0));
      if (Math.abs(a.x1 - b.x0) > .6) continue;
      els.push({ t: 'flat', x: bx - .7, a: 'gravel_patch', d: .24 });
      els.push({ t: 'flat', x: bx + .5, a: 'gravel_patch', d: .60 });
      els.push({ t: 'flat', x: bx, a: 'scrap_flat', d: .42 });
      n++;
    }
    return n;
  }

  /* ═════════ 自動配景：墙面掛飾 + 開闊地垂直資訊補密度（規則寫死） ═════════ */
  /* 補密度用的池：只挑「窄而高」與「窄而中」的素材。
     視窗一次只看到 ~2.9 m，寬物件（貨櫃 6 m / 廣告牌 3.6 m）會整幅遮死，
     所以那些只由腳本在地標位置放置，不進自動補密度池。 */
  var TALL_IN = {
    factory: ['pillar', 'steel_column', 'locker', 'shelf', 'tank_small', 'boiler'],
    lab: ['culture_tank', 'cryo_pod', 'server_rack', 'locker', 'sample_shelf', 'cage_rack', 'pillar'],
    core: ['steel_column', 'pillar', 'tank_small', 'boiler', 'pipe_rack', 'transformer']
  };
  var TALL_OUT = {
    factory: ['stack_small', 'pylon', 'floodlight', 'gate_post', 'canopy_col', 'water_tower'],
    lab: ['pylon', 'stack_small', 'floodlight', 'water_tower', 'telegraph'],
    road: ['tree_pine', 'pylon', 'telegraph', 'traffic_light', 'road_sign', 'rail_signal'],
    swamp: ['dead_tree', 'dead_tree', 'tree_pine', 'floodlight', 'telegraph'],
    core: ['steel_column', 'pylon', 'stack_small', 'water_tower', 'floodlight']
  };
  var MID_IN = {
    factory: ['barrel_cluster', 'crate_stack', 'cable_spool', 'transformer', 'valve', 'tire_stack', 'rebar', 'workbench', 'lathe'],
    lab: ['crate_stack', 'server_rack', 'lab_cart', 'sample_shelf', 'specimen', 'gurney', 'lab_bench'],
    core: ['barrel_cluster', 'slag_heap', 'giant_gear', 'rebar', 'sandbags', 'valve']
  };
  var MID_OUT = {
    factory: ['barrel_cluster', 'crate_stack', 'cable_spool', 'tire_stack', 'rebar', 'scrap_metal'],
    lab: ['crate_stack', 'barrel_cluster', 'pallet', 'tire_stack', 'rubble', 'scrap_metal'],
    road: ['guardrail', 'hay_bale', 'tire_stack', 'jersey', 'barrel_tipped', 'sign_warn', 'scrap_metal'],
    swamp: ['reed_clump', 'twisted_root', 'mush_cluster', 'buoy', 'barrel_tipped', 'scrap_metal'],
    core: ['barrel_cluster', 'slag_heap', 'giant_gear', 'rebar', 'sandbags', 'scrap_metal']
  };
  /* 小型散落物備援池：當池裡每個候選都違反最小間距時用它，寧可多一堆瓦礫也不要一排電桿 */
  var CLUTTER = {
    factory: ['rubble', 'scrap_metal', 'barrel_cluster', 'rebar', 'tire_stack', 'crate_stack', 'pallet'],
    lab: ['rubble_small', 'crate_stack', 'pallet', 'lab_cart', 'scrap_metal'],
    road: ['rubble', 'scrap_metal', 'tire_stack', 'barrel_tipped', 'hay_bale', 'jersey'],
    swamp: ['reed_clump', 'twisted_root', 'mush_cluster', 'rubble', 'scrap_metal', 'barrel_tipped'],
    core: ['slag_heap', 'scrap_metal', 'rubble', 'rebar', 'barrel_cluster', 'sandbags']
  };
  function poolFor(tab, rk, indoor) {
    var base = rk.replace(/2$/, '');
    var t = indoor ? tab.IN : tab.OUT;
    return t[base] || t[Object.keys(t)[0]];
  }
  function dress(rk, nodes, els) {
    var D = G.STRATA_ART.defs;
    var frames = els.filter(function (e) { return e.t === 'frame'; });
    function nearFrame(x) { for (var i = 0; i < frames.length; i++) if (Math.abs(frames[i].x - x) < 1.45) return true; return false; }
    var walls = els.filter(function (e) { return e.t === 'wall' && e.a !== 'wall_fence'; });
    /* 1. 墙面掛飾 */
    for (var i = 0; i < walls.length; i++) {
      var w = walls[i], seed = K.mul(K.hash(w.a + w.x0.toFixed(1)));
      var span = w.x1 - w.x0; if (span < 4) continue;
      var hAt = function (xx) { var t = (xx - w.x0) / span; return w.h + (w.h1 - w.h) * t; };
      for (var x = w.x0 + 2.4; x < w.x1 - 1.6; x += 6.2) {
        var hh = hAt(x); if (hh < 2.5 || nearFrame(x)) continue;
        els.push({ t: 'prop', x: x, a: 'wall_stain', d: 'far', y: Math.max(.1, hh - 2.4) });
      }
      for (var x2 = w.x0 + 4.1; x2 < w.x1 - 2; x2 += 7.4) {
        var h2 = hAt(x2); if (h2 < 2.9 || nearFrame(x2)) continue;
        els.push({ t: 'prop', x: x2, a: 'conduit', d: 'far', y: Math.min(h2 - .55, 2.75) });
      }
      if (w.cl) {
        for (var x3 = w.x0 + 3.3; x3 < w.x1 - 2; x3 += 8.6) {
          if (hAt(x3) < 2.8 || nearFrame(x3)) continue;
          els.push({ t: 'prop', x: x3, a: 'lamp_cage', d: 'far', y: 2.35 });
        }
        for (var x4 = w.x0 + 9.5; x4 < w.x1 - 2; x4 += 19) {
          if (hAt(x4) < 2.2 || nearFrame(x4)) continue;
          els.push({ t: 'prop', x: x4, a: 'extinguisher', d: 'far', y: .95 });
        }
      }
      for (var x5 = w.x0 + 6.7; x5 < w.x1 - 2; x5 += 12.3) {
        if (hAt(x5) < 2.3 || nearFrame(x5)) continue;
        var pickId = ['poster', 'wall_num', 'graffiti'][Math.floor(seed() * 3) % 3];
        els.push({ t: 'prop', x: x5, a: pickId, d: 'far', y: 1.25 + seed() * .35 });
      }
    }
    /* 2. 開闊地：補高物件與中景，避免长空檔 */
    for (var n = 0; n < nodes.length; n++) {
      var nd = nodes[n], R2 = K.mul(K.hash(nd.id) ^ 0x2545f491);
      var tall = [], mid = [];
      for (var e2 = 0; e2 < els.length; e2++) {
        var el = els[e2]; if (el.t !== 'prop' || el.d === 'near' || el.y) continue;
        if (el.x < nd.x0 - 1 || el.x > nd.x1 + 1) continue;
        var dd = D[el.a]; if (!dd) continue;
        if (dd.h >= 2.4) tall.push(el.x);
        if (dd.h >= .6) mid.push(el.x);
      }
      tall.sort(function (a, b) { return a - b; }); mid.sort(function (a, b) { return a - b; });
      function gapAt(list, xx) {
        var prev = nd.x0 - 4, next = nd.x1 + 4;
        for (var q = 0; q < list.length; q++) { if (list[q] <= xx) prev = list[q]; else { next = list[q]; break; } }
        return { prev: prev, next: next, gap: next - prev };
      }
      var pool = poolFor({ IN: TALL_IN, OUT: TALL_OUT }, rk, nd.indoor);
      var pool2 = poolFor({ IN: MID_IN, OUT: MID_OUT }, rk, nd.indoor);
      for (var xx2 = nd.x0 + 4; xx2 < nd.x1 - 3; xx2 += 1.6) {
        var wq2 = wallAt(els, xx2); if (wq2 && wq2.h > 1.2) continue;
        var g = gapAt(tall, xx2);
        if (g.gap > 6.2 && xx2 - g.prev > 3.2 && g.next - xx2 > 2.6) {
          var id = pickOk(els, pool, xx2, R2) || pickOk(els, CLUTTER[rk.replace(/2$/, '')], xx2, R2);
          if (!id) continue;
          els.push({ t: 'prop', x: Math.round(xx2 * 10) / 10, a: id, d: 'far', flip: !(D[id] && D[id].noFlip) && R2() < .4 });
          tall.push(xx2); tall.sort(function (a, b) { return a - b; });
        }
      }
      for (var xx3 = nd.x0 + 3; xx3 < nd.x1 - 2; xx3 += 1.2) {
        var wq3 = wallAt(els, xx3); if (wq3 && wq3.h > 1.2) continue;
        var g2 = gapAt(mid, xx3);
        if (g2.gap > 3.3 && xx3 - g2.prev > 1.7 && g2.next - xx3 > 1.5) {
          var id2 = pickOk(els, pool2, xx3, R2) || pickOk(els, CLUTTER[rk.replace(/2$/, '')], xx3, R2);
          if (!id2) continue;
          els.push({ t: 'prop', x: Math.round(xx3 * 10) / 10, a: id2, d: 'far', flip: !(D[id2] && D[id2].noFlip) && R2() < .4 });
          mid.push(xx3); mid.sort(function (a, b) { return a - b; });
        }
      }
    }
  }

  /* ═════════ 落地規則：非可踩景物的底緣一律咬在地面上邊緣 ═════════
     只有瓦礫／沙包／傾倒桶這類「可踩」或弧底素材允許落在走道線。 */
  function groundRule(els) {
    var D = G.STRATA_ART.defs;
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      if (e.t !== 'prop' || e.combatCover || e.y || e.sink) continue;
      var d = D[e.a]; if (!d) continue;
      if (e.d === 'near' || d.step || (d.contact != null && d.contact < 1)) e.d = 'far';
    }
  }

  function laneMarks(rk, nodes, els) {
    if (rk !== 'road') return;
    for (var i = 0; i < els.length; i++) {
      var g = els[i]; if (g.t !== 'ground' || g.a !== 'gnd_asphalt') continue;
      for (var x = g.x0 + 1.2; x < g.x1 - .6; x += 4.2) els.push({ t: 'flat', x: Math.round(x * 10) / 10, a: 'road_dash', d: .30 });
      for (var x2 = g.x0 + 1.6; x2 < g.x1 - 1.6; x2 += 3.2) els.push({ t: 'flat', x: Math.round(x2 * 10) / 10, a: 'road_edge', d: .07 });
    }
  }

  /* ═════════ 端點延伸：鏡頭永远看得到路线端點之外 ~4 m ═════════════════════
     不補這段，路線最後幾公尺會露出「世界外的天空 + 沒有地面」的虛空。
     延伸段不屬於任何節點，不影響節點長度 / 事件座標。 */
  function padEnds(rk, nodes, els) {
    if (!nodes.length) return;
    var PAD = 7;
    var first = nodes[0], last = nodes[nodes.length - 1];
    function gndAt2(x) { for (var i = 0; i < els.length; i++) { var e = els[i]; if (e.t === 'ground' && x >= e.x0 && x < e.x1) return e.a; } return null; }
    function wallAt2(x) {
      var best = null;
      for (var i = 0; i < els.length; i++) { var e = els[i]; if (e.t === 'wall' && x >= e.x0 && x <= e.x1) { if (!best || e.h > best.h) best = e; } }
      return best;
    }
    var g0 = gndAt2(first.x0 + .2) || 'gnd_concrete', g1 = gndAt2(last.x1 - .2) || 'gnd_concrete';
    els.push({ t: 'ground', x0: first.x0 - PAD, x1: first.x0 + .02, a: g0, pad: 1 });
    els.push({ t: 'ground', x0: last.x1 - .02, x1: last.x1 + PAD, a: g1, pad: 1 });
    var w0 = wallAt2(first.x0 + .2), w1 = wallAt2(last.x1 - .2);
    if (w0) els.push({ t: 'wall', x0: first.x0 - PAD, x1: first.x0 + .02, a: w0.a, h: w0.h, h1: w0.h, cl: w0.cl, pad: 1 });
    if (w1) els.push({ t: 'wall', x0: last.x1 - .02, x1: last.x1 + PAD, a: w1.a, h: w1.h1, h1: w1.h1, cl: w1.cl, pad: 1 });
    /* 端點外再補一點散落物，避免延伸段像空走廊 */
    var RUB = { factory: 'rubble', lab: 'rubble_small', road: 'rubble', swamp: 'twisted_root', core: 'slag_heap' };
    var id = RUB[rk.replace(/2$/, '')] || 'rubble';
    for (var k = 1; k <= 3; k++) {
      els.push({ t: 'prop', x: first.x0 - k * 2.1, a: id, d: 'walk', pad: 1 });
      els.push({ t: 'prop', x: last.x1 + k * 2.1, a: id, d: 'walk', pad: 1 });
    }
  }

  function buildAll() {
    var out = {};
    for (var i = 0; i < C.REGION_ORDER.length; i++) {
      var rk = C.REGION_ORDER[i]; out[rk] = [];
      for (var r = 0; r < RN[rk].length; r++) out[rk].push(buildRoute(rk, r));
    }
    return out;
  }

  G.STRATA_WORLD = {
    build: buildAll, buildRoute: buildRoute, classify: classify,
    SANITIZE_WALL: WALLMOUNT, SANITIZE_HANG: HANG, SANITIZE_RETIRED: RETIRED, MIN_GAP: MIN_GAP,
    recipes: S, cover: COVER, cache: CACHE
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
