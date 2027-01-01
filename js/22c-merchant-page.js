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
    { id: '訂閱', name: '訂閱計劃', svg: '<rect x="2" y="3" width="12" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 1v4M11 1v4M5 8h6M5 11h4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>' },
    { id: '種子', name: '種子', svg: '<path d="M8 14c0-4 2-6 5-7-1 4-3 6-5 7zM8 14C8 9 5 7 2 6c1 4 3 7 6 8z" fill="currentColor"/>' },
    { id: '特殊地塊', name: '地塊', svg: '<rect x="2" y="2" width="12" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 2v12M2 8h12" fill="none" stroke="currentColor" stroke-width="1.8"/>' },
    { id: '彈藥', name: '彈藥', svg: '<path d="M8 1c2.1 2.1 3 4.1 3 6.4V12H5V7.4C5 5.1 5.9 3.1 8 1z" fill="currentColor"/><path d="M4.5 13h7v2h-7z" fill="currentColor"/>' },
    { id: '投擲物', name: '投擲物', svg: '<path d="M8 5c3.1 0 5 2 5 5s-1.9 5-5 5-5-2-5-5 1.9-5 5-5z" fill="currentColor"/><path d="M6 1h4v4H6z" fill="currentColor"/>' },
    { id: '消耗品', name: '消耗品', svg: '<path d="M6 2h4v4h4v4h-4v4H6v-4H2V6h4z" fill="currentColor"/>' },
    { id: '配件', name: '配件', svg: '<circle cx="8" cy="8" r="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8" cy="8" r="1.6" fill="currentColor"/>' },
    { id: '通貨', name: '通貨', svg: '<path d="M12 4.2C10.8 3.2 9.6 3 8 3 5.5 3 4 4.2 4 6s1.4 2.5 4 3c2.6.5 4 1.2 4 3s-1.5 3-4 3c-1.8 0-3.1-.4-4-1.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M8 0v16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' }
  ];
  var RARITY_ORDER = ['破舊', '一般', '庫存', '精品', '傳奇', '具名'];
  var SVG = function (inner, size) {
    return '<svg class="mch-ic-svg" viewBox="0 0 16 16" width="' + (size || 20) + '" height="' + (size || 16) + '" fill="currentColor">' + inner + '</svg>';
  };
  var SUBSCRIPTION_BG = '#252a22';
  var CATEGORY_ORDER = ['訂閱','種子','特殊地塊','彈藥','投擲物','消耗品','配件','通貨'];
  var SUBSCRIPTION_ORDER = ['food','seed','throw','ammo'];
  function tradeOwned(it){
    return !!(it&&((typeof _isTradeOwned==='function'&&_isTradeOwned(it))||(it.modPart&&shop().unlockedParts[it.id])));
  }
  function compareTradeItems(a,b){
    const owned=Number(tradeOwned(a))-Number(tradeOwned(b));
    if(owned)return owned;
    const ca=CATEGORY_ORDER.indexOf(itemFilter(a)),cb=CATEGORY_ORDER.indexOf(itemFilter(b));
    const cat=(ca<0?CATEGORY_ORDER.length:ca)-(cb<0?CATEGORY_ORDER.length:cb);
    if(cat)return cat;
    if(a.subscriptionLine||b.subscriptionLine){
      const sa=SUBSCRIPTION_ORDER.indexOf(a.subscriptionLine),sb=SUBSCRIPTION_ORDER.indexOf(b.subscriptionLine);
      const sub=(sa<0?SUBSCRIPTION_ORDER.length:sa)-(sb<0?SUBSCRIPTION_ORDER.length:sb);
      if(sub)return sub;
    }
    /* 品類內：稀有度降序 → 物品全稱 → ID；卡片簡稱只負責顯示，不參與排序。 */
    const rarity=(typeof sortByRarityDesc==='function')?sortByRarityDesc(a,b):0;
    if(rarity)return rarity;
    function fullName(it){
      const id=it.itemIconId||it.id,def=id&&typeof itemDef==='function'?itemDef(id):null;
      return String(it.fullName||(def&&def.name)||it.name||id||'');
    }
    return fullName(a).localeCompare(fullName(b),'zh-Hant')||String(a.id).localeCompare(String(b.id));
  }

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
    if (!s.currencyPools || typeof s.currencyPools !== 'object') s.currencyPools = {};
    for(const cur of ['ammo','liquor']){
      if(typeof s.currencyPools[cur] !== 'number' || !Number.isFinite(s.currencyPools[cur]) || s.currencyPools[cur] < 0)s.currencyPools[cur] = 0;
    }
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
    return out.sort(compareTradeItems);
  }
  function itemFilter(it) {
    if (!it) return 'all';
    if (it.modPart || it.category === '配件') return '配件';
    return it.category || 'all';
  }
  function tradeCardCat(it){
    if(it.subscriptionLine)return 'subscription';
    if(it.modPart)return 'mod';
    if(it.ammoPack)return 'ammo';
    const id=it.itemIconId,d=id&&typeof itemDef==='function'?itemDef(id):null;
    if(id&&typeof AMMO!=='undefined'&&AMMO[id])return 'ammo';
    return (d&&d.slot)||(id&&typeof itemCat==='function'?itemCat(id):'');
  }
  function rarityOf(it) { return it.rarity || '一般'; }
  function price(it) {
    if (it && it.exchange) return exchangeCost(it.exchange.from,it.exchange.to,it.exchange.amount||1);
    const MS = G.MerchantShop;
    return MS ? MS.priceOf(it, level()) : (it.price || 0);
  }
  /* 只顯示「當前等級可售」的檔位；未解鎖的不顯示。 */
  function sellableTiers() { return levelTiers(); }
  function unlocked(it) {
    const MS=G.MerchantShop;
    return MS&&typeof MS.canBuy==='function'?MS.canBuy(it,level()):sellableTiers().indexOf(rarityOf(it))>=0&&level()>=(it.minLv||1);
  }

  /* ── 通貨：私酒／彈藥以「一般稀有度＝1」計等值；入庫媒介與估值分開 ── */
  function _currencyPhysicalValue(cur) {
    const g = (typeof _gardenMerchantInit === 'function') ? _gardenMerchantInit() : null;
    if (cur === 'food') return Math.max(0, Number(g && g.food) || 0);
    let n=0;
    if (cur === 'liquor') {
      const st = state.garden && state.garden.storage ? state.garden.storage : {};
      for (const k in st) {
        const p=k.split('@');
        if(p[0]==='liquor')n+=Math.max(0,Number(st[k])||0)*(RARITY_MULT[p[1]]||1);
      }
    } else if (cur === 'ammo') {
      const inv = state.inventory || {};
      for (const k in inv) {
        const p=k.split('@'),id=p[0];
        const isAmmo = (typeof AMMO !== 'undefined') ? !!AMMO[id] : /^(9x|7\.62|5\.45|12|20x|23x|12\.7)/.test(k);
        if(isAmmo)n+=Math.max(0,Number(inv[k])||0)*(RARITY_MULT[p[1]]||1);
      }
    }
    return n;
  }
  function currencyCount(cur) {
    const physical=_currencyPhysicalValue(cur);
    if(cur==='ammo'||cur==='liquor')return physical+(shop().currencyPools[cur]||0);
    return physical;
  }
  function _currencyRank(rarity) {
    const i = RARITY_ORDER.indexOf(rarity);
    return i < 0 ? RARITY_ORDER.length : i;
  }
  function _currencyDebit(cur, amount) {
    amount = Math.max(0, Math.floor(Number(amount) || 0));
    if (!amount) return true;
    if (currencyCount(cur)+0.001 < amount) return false;
    const g = (typeof _gardenMerchantInit === 'function') ? _gardenMerchantInit() : null;
    if (cur === 'food') {
      if (!g) return false;
      g.food -= amount;
      return true;
    }
    if(cur!=='ammo'&&cur!=='liquor')return false;
    const pools=shop().currencyPools,pool=pools[cur]||0;
    let left=amount;
    const fromPool=Math.min(pool,left);left-=fromPool;
    let entries = [];
    if (cur === 'liquor') {
      const st = (typeof _gardenStorageInit === 'function') ? _gardenStorageInit() : (state.garden.storage || {});
      for (const k in st) {
        const p = k.split('@');
        if (p[0] === 'liquor' && st[k] > 0) entries.push({ key:k, id:'liquor', rarity:p[1], count:st[k] });
      }
    } else {
      const inv = state.inventory || {};
      for (const k in inv) {
        const p = k.split('@');
        if (typeof AMMO !== 'undefined' && AMMO[p[0]] && inv[k] > 0) entries.push({ key:k, id:p[0], rarity:p[1], count:inv[k] });
      }
    }
    /* 低檔先用只是支付順序；每一枚的價值仍由一般＝1 的 RARITY_MULT 決定。 */
    entries.sort(function(a,b){ return _currencyRank(a.rarity)-_currencyRank(b.rarity) || a.key.localeCompare(b.key); });
    const plan = [];
    for (const e of entries) {
      if(left<=0.001)break;
      const mult=RARITY_MULT[e.rarity]||1;
      const use = Math.min(e.count,Math.max(0,Math.ceil((left-0.001)/mult)));
      if(use>0){plan.push({entry:e,count:use});left-=use*mult;}
    }
    if (left > 0.001) return false;
    const overpay=Math.max(0,-left);
    for (const p of plan) {
      const e = p.entry;
      if (cur === 'liquor' && typeof gardenStorageRemove === 'function') {
        if (!gardenStorageRemove(e.id, e.rarity, p.count)) return false;
      } else {
        const box = cur === 'liquor' ? state.garden.storage : state.inventory;
        box[e.key] -= p.count;
        if (box[e.key] <= 0) delete box[e.key];
      }
    }
    /* 高稀有度實物只能整枚扣除；多付的一般等值找零進池，不得蒸發。 */
    pools[cur]=Math.max(0,pool-fromPool+overpay);
    return true;
  }
  function _currencyCredit(cur, amount) {
    amount = Math.max(0, Math.floor(Number(amount) || 0));
    if (!amount) return true;
    const g = (typeof _gardenMerchantInit === 'function') ? _gardenMerchantInit() : null;
    if (cur === 'food') {
      if (!g) return false;
      g.food = (Number(g.food) || 0) + amount;
      return true;
    }
    if (cur === 'liquor') {
      const rarity=G.MerchantShop&&G.MerchantShop.CURRENCY.liquor.grantRarity||'一般';
      if (typeof gardenStorageAdd === 'function') gardenStorageAdd('liquor',rarity,amount);
      else {
        const st = (typeof _gardenStorageInit === 'function') ? _gardenStorageInit() : (state.garden.storage || {});
        st['liquor@'+rarity] = (st['liquor@'+rarity] || 0) + amount;
      }
      return true;
    }
    if (cur === 'ammo') {
      const meta=(G.MerchantShop&&G.MerchantShop.CURRENCY.ammo)||{},id=meta.grantItemId||'5.45_ps',rarity=meta.grantRarity||'一般';
      if (typeof invAdd === 'function') invAdd(id,rarity,amount);
      else state.inventory[id+'@'+rarity] = (state.inventory[id+'@'+rarity] || 0) + amount;
      return true;
    }
    return false;
  }
  function currencyDisplay(value){
    const n=Math.round((Number(value)||0)*100)/100;
    return Math.abs(n)<10000?String(n):fmtNum(n);
  }
  function balancesHtml(){
    let html='<div class="mch-balances">';
    for(const cur of ['food','liquor','ammo']){
      const meta=G.MerchantShop&&G.MerchantShop.CURRENCY[cur],name=meta?meta.name:cur;
      const title=name+(meta&&meta.baseRarity?'等值 · 一般=1':'');
      html+='<div class="mch-balance" title="'+title+'">'+equivalentIconHtml(cur,18)+'<span>'+currencyDisplay(currencyCount(cur))+'</span></div>';
    }
    return html+'</div>';
  }
  function exchangeCost(from, to, amount) {
    const MS = G.MerchantShop;
    return MS ? MS.exchangeCost(from, to, amount) : 0;
  }
  function tradeUnitCount(it){
    if(!it)return 0;
    if(it.exchange)return Math.max(1,it.exchange.amount||1);
    if(it.seedPack)return Math.max(1,it.seedPack.count||1);
    if(it.ammoPack)return Math.max(1,it.ammoPack.count||1);
    if(it.itemIconId)return Math.max(1,it.grantCount||1);
    return 0;
  }
  function tradeCountText(it){
    if(it.ammoPack||it.seedPack)return '1 包';
    const n=tradeUnitCount(it);
    return n&&(it.stackable||n>1)?'×'+fmtNum(n):'';
  }
  function tradeBadgeText(it,qty){
    if(it.ammoPack||it.seedPack)return fmtNum(qty)+' 包';
    if(it.modPart||it.oneTime)return '';
    const n=tradeUnitCount(it)*qty;
    return n?'×'+fmtNum(n):'';
  }
  function tradePlainText(value){
    /* 土地資料在後院使用 HTML 色碼；交易詳情只取文字，不能顯示原始標籤。 */
    return String(value||'').replace(/<[^>]*>/g,'');
  }
  function tradeDescription(it){
    if(it.oneTime)return tradePlainText(it.desc);
    if(it.modPart)return it.partKind==='mag'?'':'解鎖後可在工作台使用';
    if(it.seedPack)return '隨機種子 · 每包 '+fmtNum(it.seedPack.count||0)+' 份';
    if(it.ammoPack)return '隨機彈種 · 每包 '+fmtNum(it.ammoPack.count||0)+' 發';
    /* 名稱、單組數量與真實物品屬性已分別顯示，不再重複「名稱×N／每組N發」。 */
    if(it.exchange||it.itemIconId)return '';
    return tradePlainText(it.desc);
  }

  function subscriptionState(it){
    if(!it||!it.subscriptionLine||typeof _gardenMerchantLineMeta!=='function')return null;
    const meta=_gardenMerchantLineMeta(it.subscriptionLine);
    if(!meta)return null;
    const m=_gardenMerchantInit().merchant,lv=m[meta.lvKey]||0;
    return {meta:meta,lv:lv,cfg:meta.table[Math.max(1,lv)],cancelling:!!(m.cancelAfter&&m.cancelAfter[it.subscriptionLine]),status:lv>0&&typeof _gardenMerchantLineStatus==='function'?_gardenMerchantLineStatus(it.subscriptionLine):null};
  }

  /* ── 交易區（固定在下） ── */
  function tradeStatsHtml(it){
    if(it.exchange){
      const MS=G.MerchantShop,to=MS.CURRENCY[it.exchange.to],amount=it.exchange.amount||1,unitCost=price(it);
      let physical='';
      if(it.exchange.to==='ammo'){
        const meta=MS.CURRENCY.ammo,id=meta.grantItemId||'5.45_ps',rarity=meta.grantRarity||'一般';
        physical=uiItemIconBadge(id,rarity,22,itemIcon(id,16));
      }else if(it.exchange.to==='liquor'){
        const rarity=to.grantRarity||'一般';physical=uiItemIconBadge('liquor',rarity,22,itemIcon('liquor',16));
      }
      return '<div class="mch-trade-stats mch-exchange-stats"><span class="mch-exchange-line">每組獲得 '+equivalentIconHtml(it.exchange.to,14)+' ×'+fmtNum(amount)+(physical?' · 入庫 '+physical:'')+'</span>'
        +'<span title="每組支付">'+equivalentIconHtml(it.exchange.from,14)+' ×'+fmtNum(unitCost)+'</span></div>';
    }
    if(it.modPart){
      const kind={scope:'瞄具',grip:'握把',mag:'彈匣'}[it.partKind]||'配件',desc=tradeDescription(it);
      return '<div class="mch-trade-stats"><span>'+kind+'</span>'+(it.cal?'<span>適用口徑 '+escapeHtml(it.cal)+'</span>':'')+(desc?'<span>'+escapeHtml(desc)+'</span>':'')+'</div>';
    }
    const id=it.itemIconId,def=id&&typeof itemDef==='function'?itemDef(id):null,desc=tradeDescription(it);
    if(!def)return desc?'<div class="mch-trade-stats"><span>'+escapeHtml(desc)+'</span></div>':'';
    const rarity=it.grantRarity||rarityOf(it),main=uiItemMainStat(id,def,{rarity:rarity}),fields=uiItemFields(id,def,{rarity:rarity}),parts=[];
    if(main)parts.push(escapeHtml(main.label)+' '+escapeHtml(main.value));
    for(const f of fields)parts.push(escapeHtml(f[0])+' '+escapeHtml(f[1]));
    if(desc)parts.push(escapeHtml(desc));
    return parts.length?'<div class="mch-trade-stats"><span>'+parts.join('</span><span>')+'</span></div>':'';
  }
  function merchantCostAvailable(cost,line){
    if(cost.id==='food')return Number(_gardenMerchantInit().food)||0;
    if(cost.id==='crop'){
      const m=_gardenMerchantInit().merchant,poolKey=typeof _gardenMerchantCropPoolKey==='function'?_gardenMerchantCropPoolKey(line):null;
      return (poolKey?(Number(m[poolKey])||0):0)+(typeof _gardenTotalCropValue==='function'?_gardenTotalCropValue():0);
    }
    return materialEquivalent(cost.id);
  }
  function subscriptionPanelHtml(it){
    const sub=subscriptionState(it);if(!sub)return '<div class="mch-trade-empty">產線資料尚未載入</div>';
    const line=it.subscriptionLine,cd=typeof _gardenMerchantLineCountdown==='function'?_gardenMerchantLineCountdown(line,Date.now()):null;
    const rarity=merchantRarityForLevel(sub.lv),levelText=sub.lv>0?'Lv.'+sub.lv:'未訂閱';
    const costs=typeof _gardenMerchantCostEntries==='function'?_gardenMerchantCostEntries(sub.cfg,line):[];
    const output=_gardenMerchantProduceStr(sub.cfg,line);
    const countdown=sub.lv<=0?'—':(cd&&cd.ready?'0 s':(cd?cd.remain+' s':'—'));
    let html='<div class="mch-trade-content"><div class="mch-trade-head"><div class="mch-trade-ic ui-fit-box" style="background:'+SUBSCRIPTION_BG+'">'
      +(typeof _tradeItemIconHtml==='function'?uiFitIconMarkup(null,_tradeItemIconHtml(it,34),34):'')+'</div>'
      +'<div class="mch-trade-info"><div class="mch-trade-name">'+escapeHtml(it.name)+'</div>'
      +'<div class="mch-subscription-level">'+uiStatusDotHtml(sub.lv<=0?'warning':(cd?cd.tone:'warning'),levelText)+'<span class="r-'+rarity+'">'+levelText+'</span></div></div></div>'
      +'<div class="mch-trade-stats"><span>預計產出</span><span>'+output+'</span></div>'
      +'<div class="mch-trade-row" data-sub-countdown="'+escapeHtml(line)+'"><strong class="mch-countdown-value">'+escapeHtml(countdown)+'</strong></div></div>';
    html+='<div class="mch-trade-side"><div class="mch-trade-costs">';
    for(const cost of costs){const available=merchantCostAvailable(cost,line),ok=available+0.001>=cost.count;html+='<div class="tech-detail-row"><span class="k" title="'+escapeHtml(cost.label)+'">'+cost.icon+'</span><span class="v '+(ok?'ok':'bad')+'">'+fmtNum(available)+'/'+fmtNum(cost.count)+'</span></div>';}
    html+='</div><button class="btn primary mch-buy" data-tid="'+escapeHtml(it.id)+'">選擇訂閱等級</button></div>';
    return html;
  }
  function tradePanelHtml() {
    const MS = G.MerchantShop;
    const tid = G._merchantSelectedId;
    const it = tid ? (allItems().find(function (x) { return x.id === tid; }) || null) : null;
    const cur = it ? (it.currency || 'food') : 'food';
    const curName = (MS && MS.CURRENCY && MS.CURRENCY[cur]) ? MS.CURRENCY[cur].name : '食物';
    if(!it)return '<div class="mch-trade-empty">選擇上方商品查看交易詳情</div>';
    if(it.subscriptionLine)return subscriptionPanelHtml(it);
    const owned=tradeOwned(it);
    const qty=it.stackable?(G._merchantQty||1):1,p=price(it);
    const total=it.exchange?exchangeCost(it.exchange.from,it.exchange.to,(it.exchange.amount||1)*qty):p*qty;
    const have=currencyCount(cur),badge=tradeBadgeText(it,qty);
    let html='<div class="mch-trade-content"><div class="mch-trade-item"><div class="mch-trade-ic ui-fit-box" style="background:'+rarityBg(rarityOf(it))+'">'
      +(typeof _tradeItemIconHtml==='function'?uiFitIconMarkup(null,_tradeItemIconHtml(it,40),40):'')
      +(badge?'<span class="mch-trade-pack-count">'+escapeHtml(badge)+'</span>':'')+'</div>'
      +'<div class="mch-trade-info"><div class="mch-trade-name">'+escapeHtml(it.fullName||it.name||it.id)+'</div></div></div>';
    /* 已擁有只移除購買操作，不移除商品屬性與說明。 */
    html+=tradeStatsHtml(it);
    if(owned)return html+'</div><div class="mch-trade-side"><div class="mch-trade-owned">'+uiCheckMark()+' 已擁有</div></div>';
    html+='<div class="mch-trade-row">';
    if(it.stackable)html+='<div class="mch-qty-control">'
      +'<button class="btn" data-mq="-10" aria-label="減少 10">−10</button><button class="btn" data-mq="-1" aria-label="減少 1">−</button>'
      +'<span class="mch-trade-qty">'+qty+'</span>'
      +'<button class="btn" data-mq="1" aria-label="增加 1">＋</button><button class="btn" data-mq="10" aria-label="增加 10">＋10</button></div>';
    html+='</div></div>';
    const canBuy=total>0&&have+0.001>=total;
    html+='<div class="mch-trade-side"><div class="mch-trade-costs"><div class="tech-detail-row"><span class="k">'+equivalentIconHtml(cur,18)+'</span><span class="v '+(canBuy?'ok':'bad')+'">'+fmtNum(have)+'/'+fmtNum(total)+'</span></div>';
    if(it.cost)for(const k in it.cost){
      const ok=materialEquivalent(k)>=it.cost[k],name=MATERIALS[k]?MATERIALS[k].name:k;
      html+='<div class="tech-detail-row"><span class="k" title="'+escapeHtml(name)+'">'+itemIcon(k,16)+'</span><span class="v '+(ok?'ok':'bad')+'">'+materialEquivalent(k)+'/'+it.cost[k]+'</span></div>';
    }
    html+='</div><button class="btn primary mch-buy" data-tid="'+escapeHtml(it.id)+'"'+(canBuy?'':' disabled')+'>'+(canBuy?'確認交易':curName+'不足')+'</button></div>';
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
    html += '<div class="mch-top">';
    html += balancesHtml();
    if(window.PageShell) html += window.PageShell.closeBtn('mch-close');
    html += '<div class="mch-top-lv">';
    for (const t of ['破舊','一般','庫存','精品','傳奇']) {
      const unlockedTier = tiers.indexOf(t) >= 0;
      const on = (useTier === t) ? ' on' : '';
      const lock = unlockedTier ? '' : ' locked';
      html += '<button class="mch-tier' + on + lock + '" data-mtier="' + t + '"'
        + (unlockedTier ? '' : ' disabled') + ' aria-label="' + t + '">' + TIER_LABEL[t] + '</button>';
    }
    html += '</div></div>';

    html += '<div class="mch-body">';
    /* 左側：分類標籤（SVG） */
    html += '<div class="mch-side">';
    for (const f of FILTERS) {
      const on = (cat === f.id) ? ' on' : '';
      html += '<button class="mch-cat' + on + '" data-mcat="' + escapeHtml(f.id) + '" title="' + escapeHtml(f.name) + '">'
        + (f.iconPath?uiIconHtml('subscription',32,f.iconPath,'ui'):SVG(f.svg, 32)) + '</button>';
    }
    html += '</div>';
    /* 中間：商品區 */
    html += '<div class="mch-main">';
    html += '<div class="mch-goods ui-cards">';
    let any = false;
    for (const it of allItems()) {
      if (cat !== 'all' && itemFilter(it) !== cat) continue;
      if(it.subscriptionLine){
        if(useTier&&cat==='all')continue; /* 訂閱沒有稀有度；全部＋檔位篩選時不混入。 */
      }else{
        if (!unlocked(it)) continue;                       /* 未解鎖檔位不顯示 */
        if (useTier && rarityOf(it) !== useTier) continue; /* 檔位篩選 */
      }
      any = true;
      const owned = !it.subscriptionLine&&tradeOwned(it);
      const isSub=!!it.subscriptionLine,sub=subscriptionState(it),curIcon = equivalentIconHtml(it.currency || 'food',14);
      const subText=sub?(sub.lv===0?'4 檔可選':(sub.cancelling?'本期後停止':(sub.status&&sub.status.paused?'缺資源':'運作中'))):'資料載入中';
      const subLevel=sub?(sub.lv?'Lv.'+sub.lv:'未訂閱'):'載入中';
      const subTone=!sub||sub.lv===0||sub.cancelling?'warning':(sub.status&&sub.status.paused?'error':'running');
      html += uiItemCard({
        id:null, rarity:(isSub&&sub&&sub.lv>0?merchantRarityForLevel(sub.lv):rarityOf(it)), on:(G._merchantSelectedId === it.id), className:(owned?'mch-owned':'')+((it.name||it.id||'').length>10?(owned?' ':'')+'mch-name-long':''),
        attrs:{'data-mt':it.id,'data-cat':tradeCardCat(it),title:subText},
        nameHtml:escapeHtml(it.name || it.id),
        iconHtml:(typeof _tradeItemIconHtml === 'function') ? _tradeItemIconHtml(it, 40) : '',
        main:{label:isSub?'目前等級':(owned?'已擁有':'價格'),value:isSub?subLevel:(owned?'已擁有':fmtNum(price(it)))},
        mainHtml:isSub?(sub?('<span class="mch-sub-status">'+uiStatusDotHtml(subTone,subText)+'<span class="r-'+merchantRarityForLevel(sub.lv)+'">'+escapeHtml(subLevel)+'</span>'+'</span>'):'<span>'+escapeHtml(subLevel)+'</span>'):(owned?null:(curIcon+'<span class="mch-price-num">'+fmtNum(price(it))+'</span>')),
        iconBackground:isSub?SUBSCRIPTION_BG:'',
        fields:[],
        countText:tradeCountText(it)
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

  function refreshTradePanel(){
    const page=document.getElementById('merchant-page');
    const panel=page&&page.querySelector('#mch-trade');
    if(!panel)return;
    panel.innerHTML=tradePanelHtml();
    bindTrade(page);
  }
  function bindTrade(el){
    const q=function(sel){return Array.prototype.slice.call(el.querySelectorAll(sel));};
    q('#mch-trade [data-mq]').forEach(function(b){
      b.onclick=function(){
        const delta=parseInt(b.getAttribute('data-mq'),10)||0;
        G._merchantQty=Math.max(1,Math.min(99,(G._merchantQty||1)+delta));
        refreshTradePanel();
      };
    });
    const buy=el.querySelector('#mch-trade .mch-buy');
    if(buy)buy.onclick=function(){
      const id=buy.getAttribute('data-tid');
      const MS=G.MerchantShop;
      const it=MS&&MS.ITEMS?MS.ITEMS.find(function(x){return x.id===id;}):null;
      if(it&&it.subscriptionLine){
        if(typeof _gardenMerchantShowPlans==='function')_gardenMerchantShowPlans(it.subscriptionLine);
      }else if(it&&it.exchange){
        const qty=G._merchantQty||1;
        doExchange(it.exchange.from,it.exchange.to,(it.exchange.amount||1)*qty);
      }else if(it&&it.modPart){unlockPart(id);}
      else if(typeof buyTradeItem==='function'){buyTradeItem(id,G._merchantQty||1);}
      refresh();
    };
  }
  function bind(el) {
    const q = function (sel) { return Array.prototype.slice.call(el.querySelectorAll(sel)); };
    const goods=el.querySelector('.mch-goods');
    if(goods&&!goods._mchScrollBound){
      goods._mchScrollBound=true;
      if(G.PageShell)G.PageShell.bindScroll('merchant',goods);
      else{
        goods.scrollTop=G._merchantGoodsScroll||0;
        goods.addEventListener('scroll',function(){G._merchantGoodsScroll=goods.scrollTop;},{passive:true});
      }
    }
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
    bindTrade(el);
    if(window.PageShell) window.PageShell.bindClose(el, 'mch-close', 'merchant');
  }

  function refresh() {
    const el = document.getElementById('merchant-page');
    if (!el) return;
    const oldGoods=el.querySelector('.mch-goods');
    if(oldGoods){
      if(G.PageShell)G.PageShell.setScrollTop('merchant',oldGoods.scrollTop||0);
      else G._merchantGoodsScroll=oldGoods.scrollTop||0;
    }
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
    if (currencyCount(it.currency || 'food')+0.001 < p) return false;
    if(!_currencyDebit(it.currency||'food',p))return false;
    s.unlockedParts[id] = true;
    addXp(p / 10);
    save();
    return true;
  }
  function doExchange(from, to, amount) {
    amount = Math.max(1, Math.floor(Number(amount) || 1));
    const cost = exchangeCost(from, to, amount);
    if (cost <= 0 || from === to || currencyCount(from)+0.001 < cost) return false;
    /* 先確認整筆可付，再一次扣除與入帳；批量兌換不走多次單筆交易。 */
    if (!_currencyDebit(from,cost)) return false;
    if (!_currencyCredit(to,amount)) return false;
    save();
    try { if(typeof _gardenUpdateFoodInfo === 'function') _gardenUpdateFoodInfo(); } catch(e){ console.warn('[exchange foodinfo]',e); }
    return true;
  }

  /* ── 補貨 ── */
  function tickRestock() {
    const s = shop(), MS = G.MerchantShop;
    if (!MS) return;
    const now = Date.now();
    const iv = MS.restockIntervalMs(s.lv);
    if (!s.lastTick) { s.lastTick = now; s.stock = MS.restock(s.lv, allItems().filter(function(it){return !it.subscriptionLine;})); return; }
    if (now - s.lastTick < iv) return;
    s.lastTick = now;
    s.stock = MS.restock(s.lv, allItems().filter(function(it){return !it.subscriptionLine;}));
  }

  /* ── 改裝配件註冊（來源：武器的 mags/scopes/grips） ── */
  function registerSubscriptionItems(){
    const MS=G.MerchantShop;if(!MS)return;
    const defs=[
      {line:'food',name:'食物產線'},
      {line:'seed',name:'種子產線'},
      {line:'throw',name:'投擲產線'},
      {line:'ammo',name:'彈藥產線'}
    ];
    for(const d of defs)MS.register({
      id:'subscription_'+d.line,category:'訂閱',name:d.name,desc:'',
      subscriptionLine:d.line,iconPath:'icons/merchant/lines/'+d.line+'.png',currency:'food'
    });
  }
  function registerExchangeItems() {
    const MS = G.MerchantShop;
    if (!MS) return;
    for (const from in MS.CURRENCY) {
      for (const to in MS.CURRENCY) {
        if (from === to) continue;
        const amount=(MS.EXCHANGE.bundle&&MS.EXCHANGE.bundle[from+'_'+to])||1;
        const cost = MS.exchangeCost(from, to, amount);
        const iconPath={food:'icons/currency/food.png',liquor:'icons/currency/liquor.png',ammo:'icons/currency/ammo.png'};
        MS.register({
          id: 'ex_' + from + '_' + to, category: '通貨',
          exchange: { from: from, to: to, amount: amount },
          name: MS.CURRENCY[to].name,
          desc: '', stackable:true,
          iconPath: iconPath[to], rarity: '一般', price: cost, currency: from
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
      const add = function (kind, id, name, cal) {
        /* 原廠彈匣不是改造商品；與離線配件清單共用同一排除規則。 */
        const stockMag=(typeof WEAPONS!=='undefined'&&WEAPONS[wid]&&WEAPONS[wid].mag)||(typeof TK_MAG!=='undefined'&&TK_MAG[wid]);
        if(kind==='mag'&&String(stockMag)===String(id))return;
        const rawCal=kind==='mag'?String(cal||''):'';
        const calKey=rawCal.replace(/[^a-zA-Z0-9]+/g,'_');
        const key=kind+':'+calKey+':'+id;
        if (!id || seen[key]) return;
        seen[key] = true;
        const calText=rawCal.replace(/x/g,'×');
        const itemId=window.modPartKey(kind,rawCal,id);
        const rarity=window.modPartRarity(kind,id),tier=['破舊','一般','庫存','精品','傳奇'].indexOf(rarity);
        const partIcon='icons/items/'+itemId+'.png';
        const hasPartIcon=window.WASTELAND_ASSET_MANIFEST&&window.WASTELAND_ASSET_MANIFEST.assets[partIcon];
        MS.register({
          id: itemId,
          category: '配件', modPart: true,
          partKind: kind, partId: id, cal:calText,
          name: window.modPartDisplayName(itemId),
          desc: kind==='mag'?id+' 發彈匣':'解鎖後可在工作台使用',
          iconPath:hasPartIcon?partIcon:'icons/workbench/'+kind+'.png',
          rarity: rarity, price: (kind === 'scope' ? 80 : (kind === 'grip' ? 60 : 40)) + Math.max(0,tier) * (kind === 'mag' ? 30 : 40), currency: 'food'
        });
      };
      const base=(typeof WEAPONS!=='undefined'&&WEAPONS[wid])||{};
      for (const g of (w.grips || [])) add('grip', g, g);
      for (const s2 of (w.scopes || [])) add('scope', s2, s2);
      /* 與工作台共用實際彈匣選項，不能讓舊 WEAPON_MOD_RULES 重新引入 45 發等無效商品。 */
      const magOptions=typeof getMagOptionsForWeapon==='function'?getMagOptionsForWeapon(wid):(w.mags||[]);
      for (const mm of magOptions) add('mag', String(mm), '', base.cal||w.cal||'');
    }
  }

  /* 逐項補給採明確供應清單：同一彈種只開放列出的稀有度，沒有列出的
     彈種／稀有度組合保持掉落限定。不能再用 AMMO[id].rarity 代表整個彈種。 */
  function registerDirectSupplies() {
    const MS = G.MerchantShop;
    if (!MS) return;
    const tiers = ['破舊','一般','庫存','精品','傳奇'];
    if (typeof AMMO !== 'undefined') {
      const ammoOffers={
        '9x18_pst':['破舊','一般'],'9x18_ps':['一般','庫存'],'9x18_pmm':['庫存'],
        '9x18_psv':['精品'],'9x18_sp7':['傳奇'],
        '9x19_pbp':['破舊','一般'],'9x19_ap63':['一般'],'9x19_pst':['庫存'],
        '9x19_pso':['精品'],'9x19_cci':['傳奇'],
        '5.45_hp':['破舊'],'5.45_ps':['破舊','一般','庫存'],
        '5.45_bt':['一般','庫存'],'5.45_bp':['精品','傳奇'],'5.45_7n39':['傳奇'],
        '7.62_hp':['破舊'],'7.62_fmj':['破舊','一般'],'7.62_ps':['一般'],
        '7.62_bp':['精品','傳奇'],'7.62_ma':['傳奇'],
        '7.62x54_hp':['破舊'],'7.62x54_fmj':['一般'],'7.62x54_ps':['庫存'],
        '7.62x54_bt':['精品'],'7.62x54_bs':['傳奇'],
        '9x39_fmj':['破舊'],'9x39_sp5':['一般','庫存'],'9x39_spp':['庫存'],
        '9x39_pab9':['精品'],'9x39_sp6':['傳奇'],
        '12ga_buck':['破舊','一般'],'12ga_7mm':['一般'],'12ga_express':['庫存'],'12ga_magnum':['傳奇'],
        '12.7_ps12':['庫存'],'12.7_ps12b':['精品','傳奇'],'12.7_ps12a':['傳奇'],
        '20x70_5.6':['破舊'],'20x70_6.2':['一般'],'20x70_7.3':['庫存'],
        '20x70_7.5':['精品'],'20x70_devastator':['傳奇'],
        '23x75_shrapnel25':['庫存'],'23x75_shrapnel10':['精品','傳奇'],'23x75_barrikada':['傳奇']
      };
      for(const id of Object.keys(ammoOffers)){
        const d=AMMO[id];if(!d||!d.cal||d.enemyOnly)continue;
        for(const rarity of ammoOffers[id]){
          const tier=tiers.indexOf(rarity);if(tier<0)continue;
          MS.register({
            id:'supply_ammo_'+id+'_'+rarity,category:'彈藥',itemIconId:id,
            name:(typeof ammoShortName==='function'?ammoShortName(id,d):d.name),fullName:d.name,
            desc:d.name+'，每組 10 發',rarity:rarity,grantRarity:rarity,grantCount:10,
            price:30+50*tier,currency:'food',stackable:true
          });
        }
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
      const throwOffers={
        f1:['一般','庫存','精品','傳奇'],rgd5:['破舊','一般','庫存'],
        rgo:['庫存','精品','傳奇'],rgn:['一般','庫存','精品'],
        vog17:['精品','傳奇'],vog25:['精品']
      };
      for(const id of Object.keys(throwOffers)){
        const d=WEAPONS[id];if(!d||d.slot!=='throwable'||d.enemyOnly)continue;
        for(const rarity of throwOffers[id]){
          const tier=tiers.indexOf(rarity);if(tier<0)continue;
          MS.register({id:'supply_throwable_'+id+'_'+rarity,category:'投擲物',itemIconId:id,
            name:d.name,desc:d.name+'×1',rarity:rarity,grantRarity:rarity,grantCount:1,
            price:120+100*tier,currency:'food',stackable:true});
        }
      }
    }
  }
  /* 商品只註冊一次；若腳本順序錯置，模型出現後由 allItems/open 自動補上。 */
  var merchantGoodsRegistered=false;
  function ensureMerchantGoodsRegistered(){
    if(merchantGoodsRegistered||!G.MerchantShop)return;
    merchantGoodsRegistered=true;
    registerSubscriptionItems();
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
      G.PageShell.mount('merchant-page', pageHtml(), bind);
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
    currencyCount: currencyCount, exchangeCost: exchangeCost, unlockPart: unlockPart, refresh: refresh, exchange: doExchange,
    refreshSubscription: function(){
      const it=allItems().find(function(x){return x.id===G._merchantSelectedId;});
      if(it&&it.subscriptionLine)refreshTradePanel();
    },
    unlockedParts: function () { return shop().unlockedParts; }
  };
  if (G.PageShell) {
    G.PageShell.register('merchant', { open: openMerchantPage, close: closeMerchantPage, scrollKey: 'merchant' });
  }
})(typeof window !== 'undefined' ? window : globalThis);
