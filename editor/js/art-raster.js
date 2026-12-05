/* ══════════ art-raster.js ══════════ */
/* ═══════════════════════════════════════════════════════════════════════════
   STRATA WORLD · 04b · 寫實點陣素材覆寫
   art/png/*.png 由 tools/raster.mjs 產生；這裡把真實長寬比 / 像素尺寸寫回素材定義，
   世界編排與遊戲輸出便完全對齊同一組 PNG。（沒有覆寫時退回程序烘焙）
   ═══════════════════════════════════════════════════════════════════════════ */
(function (G) {
  'use strict';
  var RM = G.STRATA_RASTER_META;
  if (!RM || !G.STRATA_ART) return;
  var D = G.STRATA_ART.defs, n = 0;
  for (var id in RM) {
    var d = D[id]; if (!d) continue;
    var o = RM[id];
    if (o.w != null) d.w = o.w;
    if (o.h != null) d.h = o.h;
    if (o.pw) d.pw = o.pw;
    if (o.ph) d.ph = o.ph;
    /* 弧底接地線：由 PNG 輪廓量出的橢圓中心（tools/contact.mjs），
       不可用最低像素對齊地面，否則柱體底緣會整顆浮在地面線之上。 */
    if (o.c != null) d.contact = o.c;
    d.raster = 1; n++;
  }
  G.STRATA_RASTER_N = n;
})(typeof globalThis !== 'undefined' ? globalThis : window);
