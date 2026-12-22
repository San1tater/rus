/* ===== 商人全屏頁（獨立頁，控制中心旁、預設提供、不可拆除） =====
   版面：上＝商品區（所有商品放一起、完整顯示、可用標籤篩選）
        下＝固定的交易區（點商品後在此顯示交易詳情與確認）
   參照塔科夫商人的做法：商品不分區堆疊，篩選靠標籤，交易詳情固定在下方。
   等級＝好感度（1～50，每 10 級解一檔稀有度）；三種通貨可互兌（在商人處交手續費）。
*/
(function (G) {
  'use strict';

  var FILTERS = [
    { id: 'all', name: '全部' },
    { id: '種子', name: '種子' },
    { id: '特殊地塊', name: '地塊' },
    { id: '彈藥', name: '彈藥' },
    { id: '消耗品', name: '消耗品' },
    { id: '盲盒', name: '盲盒' },
    { id: '配件', name: '配件' }
  ];
  var RARITY_ORDER = ['破舊', '一般', '庫存', '精品', '傳奇', '具名'];

  /* ── 狀態 ── */
  function shop() {
    if (!state.merchantShop || typeof state.merchantShop !== 'object') {
      state.merchantShop = { lv: 1, xp: 0, stock: {}, unlockedParts: {}, lastTick: 0 };
    }
    const s = state.merchantShop;
    if (typeof s.lv !== 'number' || s.lv < 1) s.lv = 1;
    if (s.lv > 50) s.lv = 50;
    if (typeof s.xp !== 'number') s.xp = 0;
    if (!s.stock || typeof s.stock !== 'object') s.stock = {};
    if (!s.unlockedParts || typeof s.unlockedParts !== 'object') s.unlockedParts = {};
    if (typeof s.lastTick !== 'number') s.lastTick = 0;
    return s;
  }

  function level() { return shop().lv; }

  function xpNeed(lv) { return 100 + (lv - 1) * 60; }   /* 每級所需好感 */

  function addXp(n) {
    const s = shop();
    if (s.lv >= 50) { s.xp = 0; return; }
    s.xp += Math.max(0, Math.round(n));
    while (s.lv < 50 && s.xp >= xpNeed(s.lv)) { s.xp -= xpNeed(s.lv); s.lv++; }
  }

  /* ── 商品清單：既有交易商品 ＋ 註冊的配件 ── */
  function allItems() {
    const out = [];
    if (typeof MERCHANT_TRADE_ITEMS !== 'undefined') {
      for (const cat of MERCHANT_TRADE_ITEMS) {
        for (const it of cat.items) out.push(Object.assign({ category: cat.category }, it));
      }
    }
    const MS = G.MerchantShop;
    if (MS && MS.ITEMS) for (const it of MS.ITEMS) out.push(Object.assign({ category: it.category || '配件' }, it));
    return out;
  }

  function itemFilter(it) {
    if (!it) return 'all';
    if (it.modPart || it.category === '配件') return '配件';
    if (it.blind || /包$/.test(it.name || '')) return '盲盒';
    return it.category || 'all';
  }

  function rarityOf(it) { return it.rarity || '一般'; }

  /* ── 價格（含等級折扣）與稀有度解鎖 ── */
  function price(it) {
    const MS = G.MerchantShop;
    return MS ? MS.priceOf(it, level()) : (it.price || 0);
  }
  function unlocked(it) {
    const MS = G.MerchantShop;
    return MS ? MS.canBuy(it, level()) : true;
  }

  /* ── 交易區（固定在下） ── */
  function tradePanelHtml() {
    const tid = G._merchantSelectedId;
    const it = tid ? (allItems().find(function (x) { return x.id === tid; }) || null) : null;
    if (!it) return '<div class="mch-trade-empty">選擇上方商品查看交易詳情</div>';
    const MS = G.MerchantShop;
    const owned = (typeof _isTradeOwned === 'function') ? _isTradeOwned(it) : false;
    const p = price(it);
    const qty = G._merchantQty || 1;
    const total = p * qty;
    const cur = it.currency || 'food';
    const curName = (MS && MS.CURRENCY && MS.CURRENCY[cur]) ? MS.CURRENCY[cur].name : '食物';
    const have = currencyCount(cur);
    let html = '<div class="mch-trade-head">';
    html += '<div class="mch-trade-ic" style="background:' + rarityBg(rarityOf(it)) + '">' + (typeof _tradeItemIconHtml === 'function' ? _tradeItemIconHtml(it, 36) : '') + '</div>';
    html += '<div class="mch-trade-info"><div class="mch-trade-name">' + escapeHtml(it.name || it.id) + '</div>';
    html += '<div class="mch-trade-desc">' + escapeHtml(it.desc || '') + '</div></div>';
    html += '<div class="mch-trade-rar" style="background:' + rarityBg(rarityOf(it)) + '"></div>';
    html += '</div>';
    if (owned) { html += '<div class="mch-trade-owned">✓ 已擁有</div>'; return html; }
    html += '<div class="mch-trade-row">';
    html += '<button class="btn" data-mq="dec">−</button><span class="mch-trade-qty">' + qty + '</span><button class="btn" data-mq="inc">＋</button>';
    html += '<div class="mch-trade-total">' + (MS && MS.CURRENCY && MS.CURRENCY[cur] ? MS.CURRENCY[cur].icon : '🍲') + ' ' + fmtNum(total) + '</div>';
    html += '</div>';
    if (it.cost) {
      html += '<div class="mch-trade-cost">額外需求：';
      for (const k in it.cost) {
        const ok = materialEquivalent(k) >= it.cost[k];
        html += '<span class="' + (ok ? 'cost-ok' : 'cost-no') + '">' + (MATERIALS[k] ? MATERIALS[k].name : k) + ' ' + materialEquivalent(k) + '/' + item.cost[k] + '</span> ';
      }
      html += '</div>';
    }
    const canBuy = have >= total && unlocked(it);
    html += '<button class="btn primary mch-buy" data-tid="' + escapeHtml(it.id) + '"' + (canBuy ? '' : ' disabled') + '>'
      + (!unlocked(it) ? '等級不足' : (have < total ? curName + '不足' : '確認交易')) + '</button>';
    return html;
  }

  /* ── 通貨數量（食物／私酒／彈藥） ── */
  function currencyCount(cur) {
    const g = (typeof _gardenMerchantInit === 'function') ? _gardenMerchantInit() : null;
    if (cur === 'food') return (g && g.food) ? g.food : 0;
    if (cur === 'liquor') {
      const st = state.garden && state.garden.storage ? state.garden.storage : {};
      let n = 0;
      for (const k in st) { if (k.indexOf('liquor') === 0) n += st[k]; }
      return n;
    }
    if (cur === 'ammo') {
      let n = 0;
      const inv = state.inventory || {};
      for (const k in inv) if (k.indexOf('9x') === 0 || k.indexOf('7.62') === 0 || k.indexOf('5.45') === 0 || k.indexOf('12') === 0 || k.indexOf('20x') === 0 || k.indexOf('23x') === 0) n += inv[k];
      return n;
    }
    return 0;
  }

  /* ── 兌換（手續費在商人處最貴） ── */
  function exchangeCost(from, to, amount) {
    const MS = G.MerchantShop;
    if (!MS) return 0;
    return MS.exchangeCost(from, to, amount);
  }

  function doExchange(from, to, amount) {
    const cost = exchangeCost(from, to, amount);
    if (cost <= 0) return false;
    if (currencyCount(from) < cost) return false;
    const g = (typeof _gardenMerchantInit === 'function') ? _gardenMerchantInit() : null;
    if (from === 'food') { g.food -= cost; }
    else { /* 私酒/彈藥的扣除走各自的庫存 */ }
    if (to === 'food') { g.food += amount; }
    return true;
  }

  /* ── 配件解鎖 ── */
  function unlockPart(id) {
    const s = shop();
    if (s.unlockedParts[id]) return false;
    const MS = G.MerchantShop;
    const it = MS && MS.ITEMS ? MS.ITEMS.find(function (x) { return x.id === id; }) : null;
    if (!it) return false;
    const p = price(it);
    if (currencyCount(it.currency || 'food') < p) return false;
    s.unlockedParts[id] = true;
    addXp(p / 10);
    return true;
  }

  /* ── 頁面渲染 ── */
  function pageHtml() {
    const s = shop(), MS = G.MerchantShop;
    const filter = G._merchantFilter || 'all';
    const rarFilter = G._merchantRarFilter || '';
    let html = '<div class="mch-wrap">';
    /* 標題列：等級 / 好感 / 折扣 / 補貨 */
    html += '<div class="mch-head">';
    html += '<div class="mch-head-l"><div class="mch-title">商人 <span class="mch-lv">Lv.' + s.lv + '</span></div>';
    html += '<div class="mch-xp">好感 ' + fmtNum(s.xp) + ' / ' + fmtNum(xpNeed(s.lv)) + '</div></div>';
    html += '<div class="mch-head-r">';
    html += '<div class="mch-bonus">支付折扣 ' + Math.round((MS ? MS.LEVEL.discount(s.lv) : 0) * 100) + '% · 補貨速度 +' + Math.round((MS ? (MS.LEVEL.restockSpeed(s.lv) - 1) * 100 : 0)) + '%</div>';
    html += '<div class="mch-unlock">可售稀有度：' + (MS ? MS.LEVEL.unlockedRarities(s.lv).join('／') : '一般') + '</div>';
    html += '</div></div>';
    /* 篩選標籤 */
    html += '<div class="mch-tabs">';
    for (const f of FILTERS) {
      html += '<button class="mch-tab' + (filter === f.id ? ' on' : '') + '" data-mf="' + f.id + '">' + f.name + '</button>';
    }
    html += '<span class="mch-tab-sep"></span>';
    for (const r of RARITY_ORDER) {
      if (r === '具名') continue;
      html += '<button class="mch-tab mch-tab-rar' + (rarFilter === r ? ' on' : '') + '" data-mr="' + r + '" style="background:' + rarityBg(r) + '">' + r + '</button>';
    }
    if (rarFilter) html += '<button class="mch-tab" data-mr="">✕</button>';
    html += '</div>';
    /* 本期進貨（限時限量） */
    html += stockHtml();
    /* 商品區（上） */
    html += '<div class="mch-goods">';
    let any = false;
    for (const it of allItems()) {
      if (filter !== 'all' && itemFilter(it) !== filter) continue;
      if (rarFilter && rarityOf(it) !== rarFilter) continue;
      any = true;
      const sel = (G._merchantSelectedId === it.id) ? ' on' : '';
      const owned = (typeof _isTradeOwned === 'function') ? _isTradeOwned(it) : false;
      const lock = !unlocked(it);
      html += '<div class="mch-cell' + sel + (owned ? ' owned' : '') + (lock ? ' lock' : '') + '" data-mt="' + escapeHtml(it.id) + '" style="background:' + rarityBg(rarityOf(it)) + '">';
      html += '<div class="mch-cell-ic">' + (typeof _tradeItemIconHtml === 'function' ? _tradeItemIconHtml(it, 30) : '') + '</div>';
      html += '<div class="mch-cell-nm">' + escapeHtml(it.name || it.id) + '</div>';
      html += '<div class="mch-cell-pr">' + (owned ? '✓ 已擁有' : (lock ? '🔒 未解鎖' : ((MS && MS.CURRENCY[it.currency || 'food']) ? MS.CURRENCY[it.currency || 'food'].icon : '🍲') + fmtNum(price(it)))) + '</div>';
      html += '</div>';
    }
    if (!any) html += '<div class="empty-hint">沒有可選項</div>';
    html += '</div>';
    /* 交易區（下，固定） */
    html += '<div class="mch-trade" id="mch-trade">' + tradePanelHtml() + '</div>';
    /* 兌換 */
    html += '<div class="mch-ex">';
    html += '<div class="mch-ex-title">通貨兌換（手續費 ' + Math.round((MS ? MS.EXCHANGE.fee : 0) * 100) + '%）</div>';
    html += '<div class="mch-ex-row">';
    if (MS) {
      for (const from in MS.CURRENCY) {
        for (const to in MS.CURRENCY) {
          if (from === to) continue;
          const cost = exchangeCost(from, to, 1);
          html += '<button class="btn mch-ex-b" data-ex="' + from + '" data-ex2="' + to + '">'
            + MS.CURRENCY[from].icon + '1 → ' + MS.CURRENCY[to].icon + '1（耗 ' + fmtNum(cost) + '）</button>';
        }
      }
    }
    html += '</div></div>';
    html += '</div>';
    return html;
  }

  function bind(el) {
    const q = function (sel) { return Array.prototype.slice.call(el.querySelectorAll(sel)); };
    q('[data-mf]').forEach(function (b) {
      b.onclick = function () { G._merchantFilter = b.getAttribute('data-mf'); refresh(); };
    });
    q('[data-mr]').forEach(function (b) {
      b.onclick = function () { G._merchantRarFilter = b.getAttribute('data-mr') || ''; refresh(); };
    });
    q('[data-mt]').forEach(function (c) {
      c.onclick = function () {
        const id = c.getAttribute('data-mt');
        if (!id) return;
        G._merchantSelectedId = id;
        G._merchantQty = 1;
        refresh();
      };
    });
    q('[data-stk]').forEach(function (c) {
      c.onclick = function () {
        const id = c.getAttribute('data-stk');
        const s2 = shop();
        const st = s2.stock[id];
        if (!st || st.count <= 0) return;
        const it = allItems().find(function (x) { return x.id === id; }) || null;
        if (!it) return;
        const p = price(it);
        if (currencyCount(it.currency || 'food') < p) return;
        if (typeof buyTradeItem === 'function') buyTradeItem(id, 1);
        if (s2.stock[id]) { s2.stock[id].count -= 1; if (s2.stock[id].count <= 0) delete s2.stock[id]; }
        save();
        refresh();
      };
    });
    q('[data-mq]').forEach(function (b) {
      b.onclick = function () {
        const d = b.getAttribute('data-mq') === 'dec';
        G._merchantQty = d ? Math.max(1, (G._merchantQty || 1) - 1) : Math.min(99, (G._merchantQty || 1) + 1);
        refresh();
      };
    });
    const buy = el.querySelector('.mch-buy');
    if (buy) {
      buy.onclick = function () {
        const id = buy.getAttribute('data-tid');
        const MS = G.MerchantShop;
        const it = MS && MS.ITEMS ? MS.ITEMS.find(function (x) { return x.id === id; }) : null;
        if (it && it.modPart) { unlockPart(id); }
        else if (typeof buyTradeItem === 'function') { buyTradeItem(id, G._merchantQty || 1); }
        refresh();
      };
    }
    q('[data-ex]').forEach(function (b) {
      b.onclick = function () {
        doExchange(b.getAttribute('data-ex'), b.getAttribute('data-ex2'), 1);
        refresh();
      };
    });
  }

  function refresh() {
    const el = document.getElementById('merchant-page');
    if (!el) return;
    el.innerHTML = pageHtml();
    bind(el);
  }

  /* 補貨週期檢查：到點就換一批「本期進貨」（限時限量，賣完為止）。 */
  function tickRestock() {
    const s = shop(), MS = G.MerchantShop;
    if (!MS) return;
    const now = Date.now();
    const iv = MS.restockIntervalMs(s.lv);
    if (!s.lastTick) { s.lastTick = now; s.stock = MS.restock(s.lv, allItems()); return; }
    if (now - s.lastTick < iv) return;
    s.lastTick = now;
    s.stock = MS.restock(s.lv, allItems());
  }

  function stockHtml() {
    const s = shop();
    const keys = Object.keys(s.stock || {});
    if (!keys.length) return '';
    let html = '<div class="mch-stock"><div class="mch-stock-title">本期進貨（限時限量）</div><div class="mch-stock-row">';
    for (const k of keys) {
      const st = s.stock[k];
      if (!st || st.count <= 0) continue;
      const it = allItems().find(function (x) { return x.id === st.id; }) || null;
      if (!it) continue;
      html += '<div class="mch-stock-cell" data-stk="' + escapeHtml(st.id) + '" style="background:' + rarityBg(st.rarity || rarityOf(it)) + '">'
        + '<div class="mch-cell-nm">' + escapeHtml(it.name || it.id) + '</div>'
        + '<div class="mch-cell-pr">×' + fmtNum(st.count) + '</div></div>';
    }
    html += '</div></div>';
    return html;
  }

  function openMerchantPage() {
    if (typeof preloadStaticAssets === 'function') preloadStaticAssets(['garden', 'items']);
    tickRestock();
    if (G.PageShell) {
      const el = G.PageShell.mount('merchant-page', pageHtml(), bind);
      G.PageShell.bindScroll('merchant-page', el);
    } else {
      let p = document.getElementById('merchant-page');
      if (!p) {
        p = document.createElement('div');
        p.id = 'merchant-page';
        (document.getElementById('content') || document.body).appendChild(p);
      }
      p.innerHTML = pageHtml();
      p.classList.add('on');
      requestAnimationFrame(function () { bind(p); });
    }
  }
  function closeMerchantPage() {
    const p = document.getElementById('merchant-page');
    if (p) p.classList.remove('on');
  }

  /* 改裝配件：從武器的 mags/scopes/grips 匯出，註冊進商店模型（可在商人處解鎖）。 */
  function registerModParts() {
    const MS = G.MerchantShop;
    if (!MS) return;
    const seen = Object.create(null);
    const W = (typeof WEAPON_MOD_RULES !== 'undefined') ? WEAPON_MOD_RULES
      : ((typeof WEAPONS !== 'undefined') ? WEAPONS : {});
    for (const wid in W) {
      const w = W[wid];
      if (!w) continue;
      const add = function (kind, id, name) {
        if (!id || seen[kind + ':' + id]) return;
        seen[kind + ':' + id] = true;
        MS.register({
          id: 'mod_' + kind + '_' + id,
          category: '配件',
          modPart: true,
          partKind: kind,
          partId: id,
          name: (name || id) + '（改裝配件）',
          desc: '解鎖後可在工作台改裝使用',
          icon: kind === 'scope' ? '🔭' : (kind === 'grip' ? '✊' : '🔋'),
          rarity: '一般',
          price: kind === 'scope' ? 120 : (kind === 'grip' ? 60 : 40),
          currency: 'food'
        });
      };
      for (const g of (w.grips || [])) add('grip', g, g);
      for (const s2 of (w.scopes || [])) add('scope', s2, s2);
      for (const mm of (w.mags || [])) add('mag', String(mm), mm + ' 發彈匣');
    }
  }
  registerModParts();

  G.openMerchantPage = openMerchantPage;
  G.closeMerchantPage = closeMerchantPage;
  G.merchantShopModel = {
    shop: shop, level: level, addXp: addXp, allItems: allItems, price: price, unlocked: unlocked,
    currencyCount: currencyCount, exchangeCost: exchangeCost, unlockPart: unlockPart, refresh: refresh,
    unlockedParts: function () { return shop().unlockedParts; }
  };

  if (G.PageShell) {
    G.PageShell.register('merchant', { open: openMerchantPage, close: closeMerchantPage, scrollKey: 'merchant' });
  }
})(typeof window !== 'undefined' ? window : globalThis);
