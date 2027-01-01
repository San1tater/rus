/* ===== 商人商店模型（22b） =====
   與後院內的產線（產線訂閱）並存，但升級為獨立全屏頁：
   · 等級＝好感度：1～50 級，每 10 級解鎖一檔稀有度（破舊→一般→庫存→精品→傳奇）
   · 每級加成：補貨速度 +2%、支付折扣 +1%（上限 20%）
   · 三種主要通貨：食物 / 私酒 / 彈藥；可互相兌換，在商人處兌換要交手續費（15%）
   · 定時補貨：週期隨等級加快；每次補貨含隨機稀有貨
   · 限定商品：可要求特定資源（更苛刻的兌換條件）、更高價格、限時限量（三者可並存）
   · 改装配件：在商人處解鎖（解鎖＝配方永久可用），工作台製作時再扣額外材料
   不賣武器與裝備（唯一性物品只保留最高稀有度，開放購買沒有意義）。 */
(function (G) {
  'use strict';

  var RARITY_ORDER = ['破舊', '一般', '庫存', '精品', '傳奇', '具名'];

  /* ── 等級曲線 ── */
  var LEVEL = {
    max: 50,
    /* 每 10 級解鎖一檔稀有度 */
    unlockedRarities: function (lv) {
      /* 每 10 級解一檔：Lv1-10 破舊、11-20 一般、21-30 庫存、31-40 精品、41-50 傳奇。
         五檔＝五種真實稀有度（商人沒有「具名」檔），對應頁面上方的 I–V 篩選鈕。 */
      var TIERS = ['破舊', '一般', '庫存', '精品', '傳奇'];
      var n = Math.min(TIERS.length, Math.floor((Math.max(1, lv | 0) - 1) / 10) + 1);
      return TIERS.slice(0, n);
    },
    canSellRarity: function (lv, rarity) {
      return LEVEL.unlockedRarities(lv).indexOf(rarity) >= 0;
    },
    /* 補貨速度：每級 +2% */
    restockSpeed: function (lv) { return 1 + (Math.max(1, lv | 0) - 1) * 0.02; },
    /* 支付折扣：每級 +1%，上限 20% */
    discount: function (lv) { return Math.min(0.20, (Math.max(1, lv | 0) - 1) * 0.01); }
  };

  /* ── 通貨與兌換 ── */
  var CURRENCY = {
    food:   { id: 'food',   name: '食物' },
    liquor: { id: 'liquor', name: '私酒', baseRarity: '一般', grantRarity: '一般' },
    ammo:   { id: 'ammo',   name: '彈藥', baseRarity: '一般', grantItemId: '5.45_ps', grantRarity: '一般' }
  };
  /* 每「一般稀有度等值」單位的食物等值：一般私酒＝60 食物、一般彈藥＝4 食物。
     食物沒有稀有度；私酒／彈藥的實物一律先乘 RARITY_MULT，不能以最低檔或枚數當基準。 */
  var EXCHANGE = {
    fee: 0.15,
    foodValue: { food: 1, liquor: 60, ammo: 4 },
    /* 一組採用可合理兌換的數量，避免 1 私酒只能買 1 發彈藥之類的取整陷阱。 */
    bundle: { food_liquor: 1, food_ammo: 1, liquor_food: 60, liquor_ammo: 15, ammo_food: 4, ammo_liquor: 1 }
  };

  /* ── 商品條目（種子／地塊／彈藥／消耗品／盲盒包／改装配件） ──
     price     : 基礎價格（以食物計）
     cost      : 額外需要的特定資源（更苛刻的兌換條件，可與 price 並存）
     limit     : 限時限量（每次補貨的件數上限）
     rarity    : 商品顯示／補貨檔位（受等級解鎖限制）
     minLv     : 單品的實際商人解鎖等級；與玩法強度無關
     blind     : 盲盒包（便宜，隨機內容）
     modPart   : 改装配件 id（解鎖後工作台可用） */
  var ITEMS = [];

  /* ── 價格計算：折扣、條件、限時限量 ── */
  function priceOf(item, lv) {
    var p = (item && typeof item.price === 'number') ? item.price : 0;
    p = Math.round(p * (1 - LEVEL.discount(lv)));
    if (item && item.priceMult) p = Math.round(p * item.priceMult);
    return Math.max(1, p);
  }

  function canBuy(item, lv) {
    if (!item) return false;
    if (item.minLv && lv < item.minLv) return false;
    if (item.rarity && !LEVEL.canSellRarity(lv, item.rarity)) return false;
    return true;
  }

  /* ── 補貨週期（毫秒）：等級越高補得越快 ── */
  function restockIntervalMs(lv) {
    var base = 6 * 60 * 1000;         /* 基礎 6 分鐘 */
    return Math.max(30 * 1000, Math.round(base / LEVEL.restockSpeed(lv)));
  }

  /* ── 隨機稀有貨：每次補貨按稀有度權重抽少量稀有貨 ── */
  function rollRareStock(lv, rng) {
    var unlocked = LEVEL.unlockedRarities(lv);
    var out = [];
    var rand = rng || Math.random;
    var rare = unlocked.length >= 3 ? unlocked[unlocked.length - 1] : (unlocked[0] || '一般');
    if (unlocked.length >= 2) {
      var mid = unlocked[unlocked.length - 2];
      if (rand() < 0.25) out.push({ rarity: mid, count: 1 + Math.floor(rand() * 2) });
      if (rand() < 0.10) out.push({ rarity: rare, count: 1 });
    }
    return out;
  }

  /* 補貨：本期進貨（限時限量）——從已解鎖稀有度的商品裡抽一小批，
     賣完即止，下次補貨才有。 */
  function restock(lv, catalog, rng) {
    var rand = rng || Math.random;
    var unlocked = LEVEL.unlockedRarities(lv);
    var maxTier = unlocked.length - 1;
    var out = [];
    var pool = (catalog || []).filter(function (it) {
      return it && it.rarity && canBuy(it,lv);
    });
    if (!pool.length) return out;
    var n = 1 + Math.floor(rand() * 3);
    for (var i = 0; i < n; i++) {
      var it = pool[Math.floor(rand() * pool.length)];
      if (!it) continue;
      var tier = unlocked.indexOf(it.rarity);
      /* 稀有度越高越少見 */
      var qty = tier >= 3 ? 1 : (tier >= 2 ? (1 + Math.floor(rand() * 2)) : (2 + Math.floor(rand() * 3)));
      out.push({ id: it.id, rarity: it.rarity, count: qty });
    }
    return out;
  }

  /* 兌換：以食物為基準的比率表 + 手續費（在商人處最貴）。 */
  function exchangeCost(from, to, amount) {
    var values = EXCHANGE.foodValue || {};
    if (!values[from] || !values[to] || from === to) return 0;
    var n = Math.max(1, Math.floor(Number(amount) || 1));
    var gross = n * values[to] / values[from];
    return Math.max(1, Math.round(gross * (1 + EXCHANGE.fee)));
  }

  G.MerchantShop = {
    RARITY_ORDER: RARITY_ORDER,
    LEVEL: LEVEL,
    CURRENCY: CURRENCY,
    EXCHANGE: EXCHANGE,
    ITEMS: ITEMS,
    priceOf: priceOf,
    canBuy: canBuy,
    restockIntervalMs: restockIntervalMs,
    rollRareStock: rollRareStock,
    restock: restock,
    exchangeCost: exchangeCost,
    register: function (item) { if (item && item.id) ITEMS.push(item); return item; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
