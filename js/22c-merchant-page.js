/* ===== 商人全屏頁（獨立頁，控制中心旁、預設提供、不可拆除） =====
   版面（沿用其他全屏頁的共用邏輯：頁面本身不滾動，滾動發生在內容區）：
     頂部  商人等級標籤（可切換等級，篩選當前等級的貨品）
     左側  貨品分類標籤（SVG 圖示）
     中間  商品區（可滾動；只顯示已解鎖檔位，未解鎖的不顯示）
     底部  固定交易區（點商品後顯示詳情與交易；兌換收在此區，不另佔版面）
   等級＝好感度：每 10 級解一檔稀有度（Lv1 起為「一般」，滿級 50 共五檔）。
   三種主要通貨：食物 / 私酒 / 彈藥；可互相兌換，在商人處要交手續費。
*/
(function (G) {
  'use strict';

  var FILTERS = [
    { id: 'all', name: '全部', svg: '<circle cx="8" cy="8" r="3"/><rect x="2" y="2" width="12" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/>' },
    { id: '種子', name: '種子', svg: '<path d="M8 14c0-4 2-6 5-7-1 4-3 6-5 7zM8 14C8 9 5 7 2 6c1 4 3 7 6 8z" fill="currentColor"/>' },
    { id: '特殊地塊', name: '地塊', svg: '<path d="M2 11l4-4 3 3 3-4 4 5v3H2z" fill="currentColor"/>' },
    { id: '彈藥', name: '彈藥', svg: '<path d="M3 8h10v3H3z" fill="currentColor"/><path d="M13 9l3-2v6l-3-2z" fill="currentColor"/>' },
    { id: '消耗品', name: '消耗品', svg: '<path d="M6 2h4v3l2 2v7H4V7l2-2z" fill="currentColor"/>' },
    { id: '配件', name: '配件', svg: '<circle cx="8" cy="8" r="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8" cy="8" r="1.6" fill="currentColor"/>' },
    { id: '交換', name: '交換', svg: '<path d="M2 5h9l-2-2M14 11H5l2 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' }
  ];
  var RARITY_ORDER = ['破舊', '一般', '庫存', '精品', '傳奇', '具名'];
  var SVG = function (inner, size) {
    return '<svg class="mch-ic-svg" viewBox="0 0 16 16" width="' + (size || 20) + '" height="' + (size || 16) + '" fill="currentColor">' + inner + '</svg>';
  };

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
  function xpNeed(lv) { return 100 + (lv - 1) * 60; }
  function addXp(n) {
    const s = shop();
    if (s.lv >= 50) { s.xp = 0; return; }
    s.xp += Math.max(0, Math.round(n));
    while (s.lv < 50 && s.xp >= xpNeed(s.lv)) { s.xp -= xpNeed(s.lv); s.lv++; }
  }
  /* 等級可選檔位（商人等級＝可購買的稀有度檔位；每 10 級一檔） */
  function levelTiers() {
    const MS = G.MerchantShop;
    if (!MS) return ['一般'];
    return MS.LEVEL.unlockedRarities(level());
  }

  /* ── 商品 ── */
  function allItems() {
    ensureMerchantGoodsRegistered();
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
    return it.category || 'all';
  }
  function rarityOf(it) { return it.rarity || '一般'; }
  function price(it) {
    const MS = G.MerchantShop;
    return MS ? MS.priceOf(it, level()) : (it.price || 0);
  }
  /* 只顯示「當前等級可售」的檔位；未解鎖的不顯示。 */
  function sellableTiers() { return levelTiers(); }
  function unlocked(it) { return sellableTiers().indexOf(rarityOf(it)) >= 0; }

  /* ── 通貨 ── */
  function currencyCount(cur) {
    const g = (typeof _gardenMerchantInit === 'function') ? _gardenMerchantInit() : null;
    if (cur === 'food') return (g && g.food) ? g.food : 0;
    if (cur === 'liquor') {
      const st = state.garden && state.garden.storage ? state.garden.storage : {};
      let n = 0;
      for (const k in st) if (k.indexOf('liquor') === 0) n += st[k];
      return n;
    }
    if (cur === 'ammo') {
      let n = 0;
      const inv = state.inventory || {};
      for (const k in inv) if (/^(9x|7\.62|5\.45|12|20x|23x|12\.7)/.test(k)) n += inv[k];
      return n;
    }
    return 0;
  }
  function exchangeCost(from, to, amount) {
    const MS = G.MerchantShop;
    return MS ? MS.exchangeCost(from, to, amount) : 0;
  }

  /* ── 交易區（固定在下） ── */
  function tradePanelHtml() {
    const MS = G.MerchantShop;
    const tid = G._merchantSelectedId;
    const it = tid ? (allItems().find(function (x) { return x.id === tid; }) || null) : null;
    const cur = it ? (it.currency || 'food') : 'food';
    const curName = (MS && MS.CURRENCY && MS.CURRENCY[cur]) ? MS.CURRENCY[cur].name : '食物';
    let html = '';
    if (!it) {
      html += '<div class="mch-trade-empty">選擇上方商品查看交易詳情</div>';
    } else {
      const owned = (typeof _isTradeOwned === 'function') ? _isTradeOwned(it) : false;
      const p = price(it);
      const qty = G._merchantQty || 1;
      const total = p * qty;
      const have = currencyCount(it.currency || cur);
      html += '<div class="mch-trade-head">';
      html += '<div class="mch-trade-ic ui-fit-box" style="background:' + rarityBg(rarityOf(it)) + '">' + (typeof _tradeItemIconHtml === 'function' ? uiFitIconMarkup(null,_tradeItemIconHtml(it, 34),34) : '') + '</div>';
      html += '<div class="mch-trade-info"><div class="mch-trade-name">' + escapeHtml(it.name || it.id) + '</div>';
      html += '<div class="mch-trade-desc">' + escapeHtml(it.desc || '') + '</div></div>';
      /* 稀有度已由商品卡底色表達，交易區不再多一條無意義的色條（mch-trade-rar 移除）。 */
      html += '</div>';
      if (owned) {
        html += '<div class="mch-trade-owned">✓ 已擁有</div>';
      } else {
        html += '<div class="mch-trade-row">';
        html += '<button class="btn" data-mq="dec">−</button><span class="mch-trade-qty">' + qty + '</span><button class="btn" data-mq="inc">＋</button>';
        html += '<div class="mch-trade-total">' + (MS && MS.CURRENCY && MS.CURRENCY[it.currency || cur] ? MS.CURRENCY[it.currency || cur].icon : '🍲') + ' ' + fmtNum(total) + '</div>';
        html += '</div>';
        if (it.cost) {
          html += '<div class="mch-trade-cost">額外需求：';
          for (const k in it.cost) {
            const ok = materialEquivalent(k) >= it.cost[k];
            html += '<span class="' + (ok ? 'cost-ok' : 'cost-no') + '">' + (MATERIALS[k] ? MATERIALS[k].name : k) + ' ' + materialEquivalent(k) + '/' + it.cost[k] + '</span> ';
          }
          html += '</div>';
        }
        const canBuy = have >= total;
        html += '<button class="btn primary mch-buy" data-tid="' + escapeHtml(it.id) + '"' + (canBuy ? '' : ' disabled') + '>'
          + (have < total ? curName + '不足' : '確認交易') + '</button>';
      }
    }
    return html;
  }

    /* ── 頁面 ── */
  function pageHtml() {
    const s = shop(), MS = G.MerchantShop;
    const cat = G._merchantCat || 'all';
    const tier = G._merchantTier || '';
    const tiers = sellableTiers();
    const useTier = (tier && tiers.indexOf(tier) >= 0) ? tier : '';

    let html = '<div class="mch-wrap">';
    /* 頂部：I–V 檔位篩選鈕永遠全數顯示（未解鎖＝灰階不可點），右邊關閉叉。
       這排鈕本身就是等級進度的呈現，不再只寫「好感 Lv.N」。 */
    const TIER_LABEL = { '破舊':'I', '一般':'II', '庫存':'III', '精品':'IV', '傳奇':'V' };
    html += '<div class="mch-top"><div class="mch-top-lv">';
    for (const t of ['破舊','一般','庫存','精品','傳奇']) {
      const unlockedTier = tiers.indexOf(t) >= 0;
      const on = (useTier === t) ? ' on' : '';
      const lock = unlockedTier ? '' : ' locked';
      html += '<button class="mch-tier' + on + lock + '" data-mtier="' + t + '"'
        + (unlockedTier ? '' : ' disabled') + ' aria-label="' + t + '">' + TIER_LABEL[t] + '</button>';
    }
    html += '</div><span class="mch-top-sp"></span>';
    if(window.PageShell) html += window.PageShell.closeBtn('mch-close');
    html += '</div>';

    html += '<div class="mch-body">';
    /* 左側：分類標籤（SVG） */
    html += '<div class="mch-side">';
    for (const f of FILTERS) {
      const on = (cat === f.id) ? ' on' : '';
      html += '<button class="mch-cat' + on + '" data-mcat="' + escapeHtml(f.id) + '" title="' + escapeHtml(f.name) + '">' + SVG(f.svg, 32) + '</button>';
    }
    html += '</div>';
    /* 中間：商品區 */
    html += '<div class="mch-main">';
    html += '<div class="mch-goods">';
    let any = false;
    for (const it of allItems()) {
      if (cat !== 'all' && itemFilter(it) !== cat) continue;
      if (!unlocked(it)) continue;                       /* 未解鎖檔位不顯示 */
      if (useTier && rarityOf(it) !== useTier) continue; /* 檔位篩選 */
      any = true;
      const owned = (typeof _isTradeOwned === 'function') ? _isTradeOwned(it) : false;
      const MS2 = MS;
      const curIcon = (MS2 && MS2.CURRENCY[it.currency || 'food']) ? MS2.CURRENCY[it.currency || 'food'].icon : '🍲';
      html += uiItemCard({
        id:null, rarity:rarityOf(it), on:(G._merchantSelectedId === it.id), className:'ui-card-sq',
        attrs:{'data-mt':it.id},
        nameHtml:escapeHtml(it.name || it.id),
        iconHtml:(typeof _tradeItemIconHtml === 'function') ? _tradeItemIconHtml(it, 40) : '',
        main:{label:owned?'已擁有':'價格',value:(owned?'已擁有':curIcon+fmtNum(price(it)))},
        fields:[],
        countText:''
      });
    }
    if (!any) html += '<div class="empty-hint">沒有可選項</div>';
    html += '</div>';
    html += '</div>';
    html += '</div>';   /* mch-body 結束 */
    /* 底部：固定交易區（滿頁面寬度，是 mch-body 的兄弟節點，不是橫排裡的第三欄） */
    html += '<div class="mch-trade" id="mch-trade">' + tradePanelHtml() + '</div>';
    html += '</div>';
    return html;
  }

  function bind(el) {
    const q = function (sel) { return Array.prototype.slice.call(el.querySelectorAll(sel)); };
    q('[data-mcat]').forEach(function (b) {
      b.onclick = function () { G._merchantCat = b.getAttribute('data-mcat'); refresh(); };
    });
    q('[data-mtier]').forEach(function (b) {
      b.onclick = function () {
        const t = b.getAttribute('data-mtier');
        G._merchantTier = (G._merchantTier === t) ? '' : t;
        refresh();
      };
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
        if (it && it.exchange) { doExchange(it.exchange.from, it.exchange.to, it.exchange.amount || 1); }
        else if (it && it.modPart) { unlockPart(id); }
        else if (typeof buyTradeItem === 'function') { buyTradeItem(id, G._merchantQty || 1); }
        refresh();
      };
    }
    q('[data-ex]').forEach(function (b) {
      b.onclick = function () { doExchange(b.getAttribute('data-ex'), b.getAttribute('data-ex2'), 1); refresh(); };
    });
    if(window.PageShell) window.PageShell.bindClose(el, 'mch-close', 'merchant');
  }

  function refresh() {
    const el = document.getElementById('merchant-page');
    if (!el) return;
    el.innerHTML = pageHtml();
    bind(el);
  }

  /* ── 配件解鎖 / 兌換 ── */
  function unlockPart(id) {
    const s = shop(), MS = G.MerchantShop;
    if (s.unlockedParts[id]) return false;
    const it = MS && MS.ITEMS ? MS.ITEMS.find(function (x) { return x.id === id; }) : null;
    if (!it) return false;
    const p = price(it);
    if (currencyCount(it.currency || 'food') < p) return false;
    s.unlockedParts[id] = true;
    addXp(p / 10);
    return true;
  }
  function doExchange(from, to, amount) {
    const cost = exchangeCost(from, to, amount);
    if (cost <= 0) return false;
    const g = (typeof _gardenMerchantInit === 'function') ? _gardenMerchantInit() : null;
    if (currencyCount(from) < cost) return false;
    if (from === 'food') { g.food -= cost; } else { /* 其他通貨扣除由各自庫存處理 */ }
    if (to === 'food') { g.food += amount; }
    return true;
  }

  /* ── 補貨 ── */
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

  /* ── 改裝配件註冊（來源：武器的 mags/scopes/grips） ── */
  function registerExchangeItems() {
    const MS = G.MerchantShop;
    if (!MS) return;
    for (const from in MS.CURRENCY) {
      for (const to in MS.CURRENCY) {
        if (from === to) continue;
        const cost = MS.exchangeCost(from, to, 1);
        MS.register({
          id: 'ex_' + from + '_' + to, category: '交換',
          exchange: { from: from, to: to, amount: 1 },
          name: MS.CURRENCY[from].icon + ' → ' + MS.CURRENCY[to].icon,
          desc: '以 ' + MS.CURRENCY[from].name + ' 兌換 ' + MS.CURRENCY[to].name + '（含手續費）',
          icon: '⇄', rarity: '破舊', price: cost, currency: from
        });
      }
    }
  }

  function registerModParts() {
    const MS = G.MerchantShop;
    if (!MS) return;
    const seen = Object.create(null);
    const W = (typeof WEAPON_MOD_RULES !== 'undefined') ? WEAPON_MOD_RULES : ((typeof WEAPONS !== 'undefined') ? WEAPONS : {});
    for (const wid in W) {
      const w = W[wid];
      if (!w) continue;
      const add = function (kind, id, name) {
        if (!id || seen[kind + ':' + id]) return;
        seen[kind + ':' + id] = true;
        MS.register({
          id: 'mod_' + kind + '_' + id, category: '配件', modPart: true,
          partKind: kind, partId: id,
          name: (name || id) + '（改裝配件）', desc: '解鎖後可在工作台改裝使用',
          icon: kind === 'scope' ? '🔭' : (kind === 'grip' ? '✊' : '🔋'),
          rarity: '一般', price: kind === 'scope' ? 120 : (kind === 'grip' ? 60 : 40), currency: 'food'
        });
      };
      for (const g of (w.grips || [])) add('grip', g, g);
      for (const s2 of (w.scopes || [])) add('scope', s2, s2);
      for (const mm of (w.mags || [])) add('mag', String(mm), mm + ' 發彈匣');
    }
  }

  /* 逐項補給：隨機包之外，玩家可直接選擇彈種、消耗品與手榴彈。
     全部仍是普通商品，使用同一個 findTradeItem／buyTradeItem 流程。 */
  function registerDirectSupplies() {
    const MS = G.MerchantShop;
    if (!MS) return;
    const tiers = ['破舊','一般','庫存','精品','傳奇'];
    if (typeof AMMO !== 'undefined') {
      for (const id of Object.keys(AMMO)) {
        const d = AMMO[id];
        if (!d || !d.cal || d.enemyOnly) continue;
        const rarity = tiers.indexOf(d.rarity) >= 0 ? d.rarity : '一般';
        const tier = tiers.indexOf(rarity);
        MS.register({
          id:'supply_ammo_'+id, category:'彈藥', itemIconId:id,
          name:(typeof ammoShortName==='function'?ammoShortName(id,d):d.name),
          desc:d.name+'，每組 10 發', rarity:rarity, grantRarity:rarity, grantCount:10,
          price:30+50*tier, currency:'food', stackable:true
        });
      }
    }
    if (typeof CONSUMABLES !== 'undefined') {
      for (const id of Object.keys(CONSUMABLES)) {
        const d=CONSUMABLES[id];if(!d)continue;
        const heal=Number(d.heal)||0;
        const rarity=heal<=30?'破舊':(heal<=70?'一般':(heal<=120?'庫存':(heal<=180?'精品':'傳奇')));
        const tier=tiers.indexOf(rarity);
        MS.register({id:'supply_consumable_'+id,category:'消耗品',itemIconId:id,
          name:d.name,desc:d.name+'×1',rarity:rarity,grantRarity:rarity,grantCount:1,
          price:Math.max(10,Math.round(heal*(tier+1))),currency:'food',stackable:true});
      }
    }
    if (typeof WEAPONS !== 'undefined') {
      const throwTier={f1:'一般',rgd5:'一般',rgo:'庫存',rgn:'庫存',vog17:'精品',vog25:'精品'};
      for (const id of Object.keys(WEAPONS)) {
        const d=WEAPONS[id];if(!d||d.slot!=='throwable'||d.enemyOnly)continue;
        const rarity=throwTier[id]||'一般',tier=tiers.indexOf(rarity);
        MS.register({id:'supply_throwable_'+id,category:'消耗品',itemIconId:id,
          name:d.name,desc:d.name+'×1',rarity:rarity,grantRarity:rarity,grantCount:1,
          price:120+100*Math.max(0,tier),currency:'food',stackable:true});
      }
    }
  }
  /* 商品只註冊一次；若腳本順序錯置，模型出現後由 allItems/open 自動補上。 */
  var merchantGoodsRegistered=false;
  function ensureMerchantGoodsRegistered(){
    if(merchantGoodsRegistered||!G.MerchantShop)return;
    merchantGoodsRegistered=true;
    registerExchangeItems();
    registerModParts();
    registerDirectSupplies();
  }
  ensureMerchantGoodsRegistered();

  function openMerchantPage() {
    ensureMerchantGoodsRegistered();
    /* 關閉叉與車站／控制中心共用 .st-x 樣式，必須先確保這份樣式已注入。 */
    if (typeof _stEnsureStyles === 'function') _stEnsureStyles();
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
