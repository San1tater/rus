/* ══════════ art.js ══════════ */
/* ═══════════════════════════════════════════════════════════════════════════
   STRATA WORLD · 04 · 烘焙器：把素材定義畫成可重用的點陣資源
   ═══════════════════════════════════════════════════════════════════════════ */
(function (G) {
  'use strict';
  var K = G.STRATA_KIT;
  var DEFS = {};
  function merge(src) { for (var k in src) DEFS[k] = src[k]; }
  merge(G.STRATA_ART_ENV); merge(G.STRATA_ART_PROPS); merge(G.STRATA_ART_PROPS);

  var PPM = 112, PPM_FORE = 160, PPM_GROUND = 144;
  function sizeOf(d) {
    if (d.pw) return [d.pw, d.ph];
    var p = d.kind === 'fore' ? PPM_FORE : (d.kind === 'ground' ? PPM_GROUND : PPM);
    return [Math.max(8, Math.round(d.w * p)), Math.max(8, Math.round(d.h * p))];
  }
  var ORDER = ['sky', 'vista', 'far', 'tile', 'ground', 'frame', 'prop', 'flat', 'fore'];
  var LIST = Object.keys(DEFS).sort(function (a, b) {
    var d = ORDER.indexOf(DEFS[a].kind) - ORDER.indexOf(DEFS[b].kind);
    return d !== 0 ? d : (a < b ? -1 : 1);
  });

  function bakeOne(id, make) {
    var d = DEFS[id]; if (!d) return null;
    var s = sizeOf(d), cv = make(s[0], s[1]);
    var c = cv.getContext('2d');
    c.clearRect(0, 0, s[0], s[1]);
    c.save();
    try { d.draw(c, s[0], s[1], s[0] / (d.w || 1), K.rng(id)); }
    catch (e) { if (typeof console !== 'undefined') console.warn('[bake]', id, e); }
    c.restore();
    /* 這批可重複物件的程序備援不能只有漸層色塊。依材質類別補上多尺度侵蝕；
       外掛寫實 PNG 不經此步驟，fore_pipe 已由自身三維模型生成專用材質。 */
    var SURFACE = {
      fore_rail: { rust: .52, oxide: .08, grain: .55 }, fore_grate: { rust: .48, oxide: .06, grain: .58 },
      duct: { rust: .28, oxide: .04, grain: .46 }, catwalk: { rust: .56, oxide: .07, grain: .60 },
      pipe_run: { rust: .34, oxide: .10, grain: .52 }, reactor_pipe: { rust: .22, oxide: .18, grain: .60 },
      rails: { rust: .20, oxide: .03, grain: .42 },
      fore_rubble: { rust: 0, grain: .68 }, fore_debris: { rust: .10, grain: .66 }, fore_slag: { rust: .16, grain: .70 },
      fore_grass: { rust: 0, grain: .58 }, fore_reeds: { rust: 0, grain: .58 }
    };
    if (SURFACE[id]) K.surface(c, s[0], s[1], K.rng(id + '/surface'), SURFACE[id]);
    cv._sw = s[0]; cv._sh = s[1];
    return cv;
  }

  G.STRATA_ART = {
    defs: DEFS, list: LIST, sizeOf: sizeOf, bakeOne: bakeOne,
    ppm: { prop: PPM, fore: PPM_FORE, ground: PPM_GROUND },
    meta: function () {
      var out = {};
      for (var i = 0; i < LIST.length; i++) {
        var d = DEFS[LIST[i]], s = sizeOf(d);
        out[d.id] = {
          k: d.kind, n: d.name, w: d.w || 0, h: d.h || 0, pw: s[0], ph: s[1],
          c: d.contact == null ? 1 : d.contact, st: 0, t: d.tile ? 1 : 0,
          y: d.yOff || 0, cut: d.cut || null, hf: d.hFrac || 0, tm: d.tileM || 0,
          nf: d.noFlip ? 1 : 0, it: d.interior ? 1 : 0, dk: d.dark ? 1 : 0, al: d.alpha ? 1 : 0,
          base: d.base || null, jm: d.joinM || 0, ov: d.overlapM || 0,
          pl: d.pile ? 1 : 0, sec: d.section ? 1 : 0
        };
      }
      return out;
    },
    bakeAll: function (make, onp) {
      var out = {};
      for (var i = 0; i < LIST.length; i++) { out[LIST[i]] = bakeOne(LIST[i], make); if (onp) onp(i + 1, LIST.length, LIST[i]); }
      return out;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);


/* ══════════ __raster__ ══════════ */
/* 寫實 PNG 全部由 images/strata/<id>.png 外部載入；此文件只保留尺寸 metadata。 */
window.STRATA_RASTER_META={"barrel":{"w":0.511,"h":0.92,"pw":57,"ph":103,"c":0.937},"barrel_cluster":{"w":0.915,"h":0.96,"pw":102,"ph":108,"c":0.894},"barrel_tipped":{"w":0.6,"h":0.64,"pw":67,"ph":72,"c":0.91},"sandbags":{"w":0.842,"h":0.78,"pw":94,"ph":87,"c":0.86},"hay_bale":{"w":1.15,"h":1.1,"pw":129,"ph":123,"c":0.9},"rubble_small":{"w":0.507,"h":0.38,"pw":57,"ph":43,"c":0.86},"rubble":{"w":0.894,"h":0.68,"pw":100,"ph":76,"c":0.86},"scrap_metal":{"w":1.019,"h":0.85,"pw":114,"ph":95,"c":0.871},"rebar":{"w":1.314,"h":1.35,"pw":147,"ph":151},"slag_heap":{"w":1.124,"h":0.88,"pw":126,"ph":99,"c":0.875},"steel_column":{"w":1.681,"h":4.4,"pw":188,"ph":493},"pillar":{"w":1.409,"h":4.4,"pw":158,"ph":493},"canopy_col":{"w":1.293,"h":3.8,"pw":145,"ph":426},"gate_post":{"w":0.868,"h":3.5,"pw":97,"ph":392},"ladder":{"w":0.716,"h":3.4,"pw":80,"ph":381},"chain_hook":{"w":0.29,"h":2,"pw":32,"ph":224},"lamp_cage":{"w":0.243,"h":0.52,"pw":27,"ph":58},"ceiling_lamp":{"w":1.075,"h":0.3,"pw":120,"ph":34},"floodlight":{"w":1.403,"h":4.2,"pw":157,"ph":470},"extinguisher":{"w":0.266,"h":0.64,"pw":30,"ph":72},"valve":{"w":0.71,"h":1.45,"pw":80,"ph":162},"vent_fan":{"w":1.096,"h":1.25,"pw":123,"ph":140,"c":0.953},"boiler":{"w":1.689,"h":2.9,"pw":189,"ph":325},"furnace_door":{"w":2.601,"h":3.1,"pw":291,"ph":347},"blast_door":{"w":2.988,"h":3.1,"pw":335,"ph":347},"tank_small":{"w":2.308,"h":3.2,"pw":258,"ph":358,"c":0.966},"tank":{"w":3.072,"h":4.9,"pw":344,"ph":549,"c":0.978},"road_sign":{"w":1.106,"h":2.7,"pw":124,"ph":302},"traffic_light":{"w":0.783,"h":3.3,"pw":88,"ph":370},"telegraph":{"w":1.716,"h":4.4,"pw":192,"ph":493},"rail_signal":{"w":1.059,"h":3.1,"pw":119,"ph":347},"pylon":{"w":2.31,"h":4.4,"pw":259,"ph":493},"stack_small":{"w":1.118,"h":4.4,"pw":125,"ph":493},"windmill":{"w":1.812,"h":4.4,"pw":203,"ph":493},"water_tower":{"w":1.989,"h":4.4,"pw":223,"ph":493},"billboard":{"w":2.397,"h":3.4,"pw":268,"ph":381},"sunken_boat":{"w":2.237,"h":1.8,"pw":251,"ph":202,"c":0.93},"specimen":{"w":0.631,"h":0.55,"pw":71,"ph":62,"c":0.927},"dead_tree":{"w":2.643,"h":4.2,"pw":296,"ph":470},"reed_clump":{"w":0.982,"h":1.5,"pw":110,"ph":168},"bone_pile":{"w":0.835,"h":0.55,"pw":94,"ph":62,"c":0.86},"tree_pine":{"w":2.216,"h":4.4,"pw":248,"ph":493},"stilt_hut":{"w":2.833,"h":2.9,"pw":317,"ph":325,"c":0.95},"tent":{"w":2.873,"h":1.85,"pw":322,"ph":207},"buoy":{"w":0.573,"h":1.05,"pw":64,"ph":118,"c":0.9},"altar":{"w":2.893,"h":2.1,"pw":324,"ph":235},"wall_num":{"w":0.436,"h":0.62,"pw":49,"ph":69},"totem":{"w":0.847,"h":2.7,"pw":95,"ph":302},"church_frag":{"w":2.072,"h":3.8,"pw":232,"ph":426,"c":0.96},"tunnel_portal":{"w":5.882,"h":4.4,"pw":659,"ph":493},"culvert":{"w":3.443,"h":2.3,"pw":386,"ph":258},"fence_gate":{"w":3.172,"h":2.5,"pw":355,"ph":280},"farm_chunk":{"w":3.368,"h":2.9,"pw":377,"ph":325},"crane_hook":{"w":0.747,"h":2.5,"pw":84,"ph":280},"scrap_flat":{"w":1.5,"h":0.8,"pw":168,"ph":90},"gravel_patch":{"w":1.4,"h":0.9,"pw":157,"ph":101},"puddle":{"w":1.7,"h":1.1,"pw":190,"ph":123},"blood":{"w":1.5,"h":0.9,"pw":168,"ph":101},"fungus":{"w":1.5,"h":0.9,"pw":168,"ph":101},"leaf_litter":{"w":1.6,"h":1,"pw":179,"ph":112},"mud_patch":{"w":1.7,"h":1.1,"pw":190,"ph":123},"oil_patch":{"w":1.9,"h":1.2,"pw":213,"ph":134},"grass_low":{"w":1.5,"h":0.8,"pw":168,"ph":90},"rail_ballast":{"w":3,"h":1.2,"pw":336,"ph":134},"sky_core":{"pw":300,"ph":512},"sky_factory":{"pw":300,"ph":512},"sky_hall":{"pw":300,"ph":512},"sky_lab":{"pw":300,"ph":512},"sky_road":{"pw":300,"ph":512},"sky_swamp":{"pw":300,"ph":512},"sky_under":{"pw":300,"ph":512},"wall_brick":{"w":2,"h":4.4,"pw":224,"ph":493},"wall_concrete":{"w":2.4,"h":4.4,"pw":269,"ph":493},"wall_container":{"w":2.4,"h":2.6,"pw":269,"ph":291},"wall_core":{"w":2,"h":4.4,"pw":224,"ph":493},"wall_corrugated":{"w":2,"h":4.4,"pw":224,"ph":493},"wall_fence":{"w":2,"h":2.4,"pw":224,"ph":269},"wall_moss":{"w":2.4,"h":4.4,"pw":269,"ph":493},"wall_pipe":{"w":2.4,"h":4.4,"pw":269,"ph":493},"wall_rock":{"w":2.4,"h":4.4,"pw":269,"ph":493},"wall_shutter":{"w":2.4,"h":3.4,"pw":269,"ph":381},"wall_wood":{"w":2,"h":4.4,"pw":224,"ph":493},"gnd_asphalt":{"w":2,"h":2,"pw":288,"ph":288},"gnd_ballast":{"w":2,"h":2,"pw":288,"ph":288},"gnd_concrete":{"w":2,"h":2,"pw":288,"ph":288},"gnd_grate":{"w":2,"h":2,"pw":288,"ph":288},"gnd_gravel":{"w":2,"h":2,"pw":288,"ph":288},"gnd_mud":{"w":2,"h":2,"pw":288,"ph":288},"gnd_slag":{"w":2,"h":2,"pw":288,"ph":288},"gnd_steel":{"w":2,"h":2,"pw":288,"ph":288},"gnd_water":{"w":2,"h":2,"pw":288,"ph":288},"gnd_wood":{"w":2,"h":2,"pw":288,"ph":288},"arch_culvert":{"w":3,"h":2.4,"pw":336,"ph":269},"door_factory":{"w":1.7,"h":2.45,"pw":190,"ph":274},"door_lab":{"w":1.8,"h":2.5,"pw":202,"ph":280},"door_open":{"w":1.8,"h":2.5,"pw":202,"ph":280},"grate_open":{"w":1.3,"h":1.05,"pw":146,"ph":118},"hole_blast":{"w":2.2,"h":1.9,"pw":246,"ph":213},"win_broken":{"w":1.6,"h":1.2,"pw":179,"ph":134},"win_factory":{"w":1.7,"h":1.25,"pw":190,"ph":140},"win_lab":{"w":1.9,"h":1.3,"pw":213,"ph":146},"win_obs":{"w":2.6,"h":1.5,"pw":291,"ph":168},"rails":{"w":4,"h":0.22,"pw":448,"ph":25,"c":0.9},"wall_stain":{"w":1.763,"h":2.4,"pw":197,"ph":269},"fore_debris":{"w":2.6,"h":0.34,"pw":416,"ph":54,"c":1},"fore_grass":{"w":2.2,"h":0.34,"pw":352,"ph":54,"c":1},"fore_grate":{"w":3.0,"h":0.34,"pw":480,"ph":54,"c":1},"fore_pipe":{"w":4.0,"h":0.34,"pw":640,"ph":54,"c":1},"fore_rail":{"w":3.0,"h":0.52,"pw":480,"ph":83,"c":1},"fore_reeds":{"w":2.6,"h":0.46,"pw":416,"ph":74,"c":1},"fore_rubble":{"w":3.0,"h":0.38,"pw":480,"ph":61,"c":1},"fore_slag":{"w":3.0,"h":0.38,"pw":480,"ph":61,"c":1},"spore_pod":{"w":0.771,"h":1.15,"pw":86,"ph":129},"submerged_car":{"w":2.757,"h":0.9,"pw":309,"ph":101,"c":0.9},"pallet":{"w":1.2,"h":0.16,"pw":134,"ph":18},"crate_stack":{"w":1.026,"h":1.5,"pw":115,"ph":168},"shelf":{"w":1.415,"h":2.2,"pw":158,"ph":246},"locker":{"w":1.026,"h":1.9,"pw":115,"ph":213},"jersey":{"w":1.194,"h":0.85,"pw":134,"ph":95,"c":0.974},"transformer":{"w":1.479,"h":1.65,"pw":166,"ph":185},"lathe":{"w":3.042,"h":1.75,"pw":341,"ph":196},"generator":{"w":1.266,"h":1.3,"pw":142,"ph":146},"pump_shed":{"w":2.286,"h":2.3,"pw":256,"ph":258},"pipe_rack":{"w":3.966,"h":3.2,"pw":444,"ph":358},"cooling_fins":{"w":3.406,"h":2.3,"pw":381,"ph":258},"decon_arch":{"w":2.028,"h":2.9,"pw":227,"ph":325},"cable_tray":{"w":3,"h":0.46,"pw":336,"ph":52},"duct":{"w":2.2,"h":0.62,"pw":246,"ph":69},"guardrail":{"w":3.2,"h":0.82,"pw":358,"ph":92},"car_wreck":{"w":3.83,"h":1.45,"pw":429,"ph":162},"car_flipped":{"w":3.361,"h":1.35,"pw":376,"ph":151,"c":0.96},"truck_wreck":{"w":4.996,"h":2.5,"pw":560,"ph":280},"bus_wreck":{"w":6.668,"h":2.7,"pw":747,"ph":302},"freight_car":{"w":6.959,"h":3.3,"pw":779,"ph":370},"container":{"w":3.958,"h":2.6,"pw":443,"ph":291},"lab_cart":{"w":0.553,"h":0.92,"pw":62,"ph":103},"sample_shelf":{"w":1.352,"h":2.05,"pw":151,"ph":230},"cage_rack":{"w":1.389,"h":1.9,"pw":156,"ph":213},"server_rack":{"w":1.124,"h":2.05,"pw":126,"ph":230},"monitor_bank":{"w":1.538,"h":1.25,"pw":172,"ph":140},"gurney":{"w":1.475,"h":0.88,"pw":165,"ph":99},"booth":{"w":2.532,"h":2.7,"pw":284,"ph":302},"toll_booth":{"w":1.709,"h":2.7,"pw":191,"ph":302},"gas_pump":{"w":0.993,"h":1.75,"pw":111,"ph":196},"catwalk":{"w":3.2,"h":0.55,"pw":358,"ph":62},"conduit":{"w":2.4,"h":0.42,"pw":269,"ph":47},"plank_bridge":{"w":3.2,"h":0.48,"pw":358,"ph":54,"c":0.92},"workbench":{"w":1.615,"h":1.8,"pw":181,"ph":202},"crossing_gate":{"w":2.623,"h":1.25,"pw":294,"ph":140},"lab_bench":{"w":1.474,"h":1.4,"pw":165,"ph":157},"far_core":{"pw":712,"ph":448},"far_lab":{"pw":568,"ph":448},"far_road":{"pw":614,"ph":448},"far_rock":{"pw":758,"ph":448},"far_room":{"pw":787,"ph":448},"far_swamp":{"pw":727,"ph":448},"vista_core":{"pw":867,"ph":512},"vista_factory":{"pw":884,"ph":512},"vista_lab":{"pw":939,"ph":512},"vista_road":{"pw":712,"ph":512},"vista_swamp":{"pw":718,"ph":512},"far_factory":{"pw":906,"ph":448},"cable_spool":{"w":1.014,"h":1.1,"pw":114,"ph":123},"giant_gear":{"w":2.207,"h":2.4,"pw":247,"ph":269},"biohazard":{"w":0.657,"h":0.72,"pw":74,"ph":81},"rad_sign":{"w":0.683,"h":0.75,"pw":76,"ph":84},"twisted_root":{"w":1.081,"h":0.95,"pw":121,"ph":106,"c":0.94},"mush_cluster":{"w":0.941,"h":0.78,"pw":105,"ph":87,"c":0.86},"campfire":{"w":0.499,"h":0.42,"pw":56,"ph":47,"c":0.86},"sign_warn":{"w":1.072,"h":1,"pw":120,"ph":112},"poster":{"w":0.767,"h":0.88,"pw":86,"ph":99},"graffiti":{"w":0.824,"h":1.05,"pw":92,"ph":118},"tire_stack":{"w":0.962,"h":0.92,"pw":108,"ph":103,"c":0.898},"pipe_run":{"w":3.2,"h":0.9,"pw":358,"ph":101},"reactor_pipe":{"w":3.2,"h":1.5,"pw":358,"ph":168},"cryo_pod":{"w":1.134,"h":2.3,"pw":127,"ph":258,"c":0.967},"culture_tank":{"w":1.542,"h":2.7,"pw":173,"ph":302},"stairs":{"w":2.629,"h":2.6,"pw":294,"ph":291},"ember":{"w":1.4,"h":0.8,"pw":157,"ph":90},"road_edge":{"w":3.2,"h":0.18,"pw":358,"ph":20},"road_dash":{"w":1.6,"h":0.22,"pw":179,"ph":25},"frost":{"w":1.5,"h":0.9,"pw":168,"ph":101},"wall_lab":{"w":2,"h":4.4,"pw":224,"ph":493},"gnd_dirt":{"w":2,"h":2,"pw":288,"ph":288},"gnd_labtile":{"w":2,"h":2,"pw":288,"ph":288},"wall_stub":{"w":1.929,"h":2.3,"pw":216,"ph":258}};
