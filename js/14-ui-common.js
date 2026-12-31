
'use strict';

const ROMAN_NUM = ['','I','II','III','IV','V','VI'];

function armorBreakdownText(id, rarity){
  const def = ARMOR[id];
  if(!def || def.armor == null) return '';
  /* rev-fix-armor-class-whitelist: 只有 head/top 顯示護甲等級；面罩/褲子/鞋子只顯示護甲值 */
  if(def.slot !== 'head' && def.slot !== 'top'){
    const total = equipArmorValue(id, rarity);
    if(def.slot === 'face' && def.subArmor && def.subArmor.length){
      const lv = Math.min.apply(null, def.subArmor.map(function(s){ return s.level || 0; }));
      return total + (lv ? '（' + (ROMAN_NUM[lv] || '') + '級）' : '');
    }
    return total > 0 ? String(total) : '';
  }
  const mult = RARITY_MULT[rarity] || 1;
  if(def.slot === 'head' && def.subArmor && def.subArmor.length){
    return def.subArmor.map(function(s){
      const partValue = s.level === 1 ? def.armor / def.subArmor.length : armorPartDurability(s.level);
      const v = Math.round(partValue * mult);
      const r = ROMAN_NUM[s.level] || '';
      return v + '（' + r + '級）';
    }).join('+');
  }
  const total = equipArmorValue(id, rarity);
  const lv = def.level || 1;
  const ac = ROMAN_NUM[lv] || '';
  return total + (ac ? '（' + ac + '級）' : '');
}



function _armorClassWithSub(def){
  /* 等級徽標只對應真實防彈等級；褲鞋與無 subArmor 的面罩不補級。 */
  if(!def || def.armor == null || !def.level) return '';
  if(def.slot === 'face'){
    if(!def.subArmor || !def.subArmor.length) return '';
    let faceLevel = 0;
    for(const part of def.subArmor) faceLevel = Math.max(faceLevel,part.level || 0);
    return faceLevel > 0 ? armorClass(faceLevel) : '';
  }
  if(def.slot !== 'head' && def.slot !== 'top') return '';
  const main = armorClass(def.level);
  if(!def.subArmor || !def.subArmor.length) return main;
  let maxSub = 0;
  for(let i = 0; i < def.subArmor.length; i++){
    const lv = def.subArmor[i].level || 0;
    if(lv > maxSub) maxSub = lv;
  }
  if(maxSub <= 0) return main;
  return main + '+' + armorClass(maxSub);
}

let _inventoryScrollPos = 0;
const ARMOR_SLOT_ORDER = { head:0, face:1, top:2, pants:3, shoes:4, backpack:5 };
const WEAPON_TYPE_ORDER = { '突擊步槍':0, '機槍':1, '衝鋒槍':2, '狙擊槍':3, '手槍':4, '霰彈槍':5, '刺刀':6, '刀':7, '手榴彈':8 };
function _subCatOrder(it){
  const d = it.def;
  if(!d) return 99;
  if(d.slot && ARMOR_SLOT_ORDER[d.slot] !== undefined) return ARMOR_SLOT_ORDER[d.slot];
  if(d.type && WEAPON_TYPE_ORDER[d.type] !== undefined) return WEAPON_TYPE_ORDER[d.type];
  return 99;
}

const modalLayer = document.getElementById('modal-layer');
const modalEl = modalLayer.querySelector('.modal');
let modalSerial = 0;

function openModal(opts){
  const serial = ++modalSerial;
  opts = opts || {};
  const title = opts.title;
  const body = opts.body;
  const footer = opts.footer;
  const full = opts.full;
  const onClose = opts.onClose;
  modalEl.className = 'modal' + (full ? ' full' : '');
  modalEl.innerHTML = '';
  if(title !== false){
    let _title = title;
    if(typeof _title !== 'string'){
      if(_title && _title.nodeType === 1) _title = _title.textContent || '';
      else if(_title == null) _title = '';
      else _title = String(_title);
    }
    const hd = el('div', 'modal-hd');
    hd.innerHTML = '<div>' + _title + '</div><div class="x">✕</div>';
    hd.querySelector('.x').onclick = function(){
      if(typeof onClose === 'function'){
        try { onClose(); } catch(e){ console.warn('[onClose]', e); }
      }
      /* 回調已關閉或另開彈窗時，代次會改變；否則必須關閉目前彈窗。 */
      if(serial === modalSerial) closeModal();
    };
    modalEl.appendChild(hd);
  }
  const bd = el('div', 'modal-bd-inner');
  if(typeof body === 'string') bd.innerHTML = body;
  else if(body) bd.appendChild(body);
  modalEl.appendChild(bd);
  if(footer){
    const _hasFt = (typeof footer === 'string') ? (footer.trim().length > 0) : ((footer.innerHTML || '').trim().length > 0);
    if(_hasFt){
      if(typeof footer === 'string'){
        const ft = el('div', 'modal-ft');ft.innerHTML = footer;modalEl.appendChild(ft);
      }else{
        /* 呼叫端已建立 modal-ft 時直接使用，不再生成第二層同類容器。 */
        modalEl.appendChild(footer);
      }
    }
  }
  modalLayer.classList.add('on');
  return bd;
}

function closeModal(){
  modalSerial++;
  if(window._modQueueTimer){ clearInterval(window._modQueueTimer); window._modQueueTimer = null; }
  modalLayer.classList.remove('on');
  modalEl.innerHTML = '';
}
modalLayer.querySelector('.modal-bd').onclick = function(){
  _inventoryScrollPos = 0;
  closeModal();
};

/* 彈窗與列表共用的內容組件；只生成既有樣式，不另造視覺層級。 */
function uiStatLine(label, value, opts){
  opts = opts || {};
  const content = opts.html ? String(value) : escapeHtml(value == null ? '' : String(value));
  const style = opts.valueStyle ? ' style="' + escapeHtml(opts.valueStyle) + '"' : '';
  return '<div class="stat-line"><span class="k">' + escapeHtml(String(label)) + '</span><span class="v"' + style + '>' + content + '</span></div>';
}
/* 所有彈藥傷害顯示共用：先求肉傷，再乘該實物的稀有度；不修改戰鬥數值。 */
function ammoDisplayDamage(id,rarity){
  if(typeof AMMO==='undefined'||!id)return 0;
  const parts=String(id).split('@'),ammoId=parts[0],def=AMMO[ammoId];
  if(!def)return 0;
  const rar=rarity||parts[1]||'一般';
  const flesh=typeof window.ammoFleshDamage==='function'?window.ammoFleshDamage(ammoId,def.dmg||0):(def.dmg||0);
  return Math.round(flesh*(RARITY_MULT[rar]||1));
}
window.ammoDisplayDamage=ammoDisplayDamage;
/* 彈藥小字：全遊戲只有這一個實作 —— 一律走 uiItemFields（同一套欄位）與
   ammoShortName（同一套簡稱），不再有第二套「傷害／穿深」寫法。 */
function uiAmmoStatLine(def,count,countLabel){
  if(!def) return '';
  const id = (typeof AMMO !== 'undefined') ? (Object.keys(AMMO).find(function(k){ return AMMO[k] === def; }) || '') : '';
  let text = uiItemFieldsText(id, def, { rarity: def.rarity }, ' · ');
  if(count !== null && count !== undefined) text += ' · ' + (countLabel || '庫存') + ' ' + fmtNum(count);
  return text;
}
function uiEmptyHint(text, style){
  return '<div class="empty-hint"' + (style ? ' style="' + escapeHtml(style) + '"' : '') + '>' + escapeHtml(String(text)) + '</div>';
}
/* 戰報直接輸出實體分類卡，不再獨立成行重複「獲得／掠奪／戰利品」。 */
function uiReportItems(items,opts){
  opts = Object.assign({namespace:'report',empty:'無'},opts || {});
  const groups = uiItemGroups(items,{namespace:opts.namespace,itemClickable:opts.itemClickable});
  return groups || uiEmptyHint(opts.empty);
}
/* 生產詳情共用「資源圖標＋數量」與「投入 → 產出」模型；名稱只在明確需要時顯示。 */
function uiResourceChipHtml(entry,opts){
  const e=typeof entry==='string'?{id:entry}:Object.assign({},entry||{});opts=opts||{};
  const id=e.id||'',rarity=e.rarity||'一般',size=e.size||opts.size||16;
  let icon=e.iconHtml;
  if(icon==null&&EQUIVALENT_ICON_PATHS[id])icon=equivalentIconHtml(id,size);
  if(icon==null&&id)icon=itemIcon(id,size);
  const label=e.label!=null?String(e.label):'';
  const count=e.countText!=null?String(e.countText):(e.count!=null?'×'+fmtNum(e.count):'');
  const cls='ui-resource-chip'+(opts.plain||e.plain?' plain':'');
  const title=e.title||label||id;
  return '<span class="'+cls+'" title="'+escapeHtml(title)+'">'+icon+(label?'<span>'+escapeHtml(label)+'</span>':'')+(count?'<b>'+escapeHtml(count)+'</b>':'')+'</span>';
}
function uiResourceChipListHtml(entries,opts){
  return (entries||[]).map(function(e){return uiResourceChipHtml(e,opts);}).join('');
}
function uiProductionFlowHtml(inputs,outputs,opts){
  opts=opts||{};
  const left=uiResourceChipListHtml(inputs,{plain:opts.plain}),right=uiResourceChipListHtml(outputs,{plain:opts.plain});
  return '<div class="ui-production-flow"><div class="ui-production-side">'+(left||'<span class="ui-production-empty">—</span>')+'</div><span class="ui-production-arrow">→</span><div class="ui-production-side">'+right+'</div></div>';
}
/* 所有可分類彈窗共用同一狀態、箭頭與點擊行為；內容仍由各頁自己的資料生成。 */
function uiCategoryCollapsed(key){ return !!window._collapseStates[key]; }
function uiCategoryHeader(key, label, count){
  const collapsed = uiCategoryCollapsed(key);
  const amount = count === null || count === undefined ? '' : ' (' + fmtNum(count) + ')';
  return '<div class="cat-header" data-ui-cat="' + escapeHtml(key) + '"><span>' + label + amount + '</span><span>' + (collapsed ? '▶' : '▼') + '</span></div>';
}
function uiBindCategoryHeaders(bd, onChange){
  if(!bd) return;
  bd.querySelectorAll('.cat-header[data-ui-cat]').forEach(function(header){
    if(typeof onChange === 'function') header._uiCatOnChange = onChange;
    if(header._uiCatBound) return;
    header._uiCatBound = true;
    header.onclick = function(){
      const key = header.getAttribute('data-ui-cat');
      window._collapseStates[key] = !uiCategoryCollapsed(key);
      const group = header.parentNode;
      const body = group && group.hasAttribute('data-ui-group') ? group.querySelector('[data-ui-cat-body]') : null;
      if(body){
        body.hidden = uiCategoryCollapsed(key);
        const arrow = header.querySelector('span:last-child'); if(arrow) arrow.textContent = body.hidden ? '▶' : '▼';
      } else if(typeof header._uiCatOnChange === 'function') {
        /* 舊列表沒有獨立內容容器，直接重繪內容；不得先關閉整個彈窗。 */
        header._uiCatOnChange();
      }
    };
  });
}
/* 圖標與底色始終一起描述同一實體；底色不再另配一段稀有度文字。 */
function uiItemIconBadge(id,rarity,size,iconHtml){
  const px = size || 30;
  const content = uiFitIconMarkup(id,iconHtml,px);
  return '<span class="ui-fit-box" style="position:relative;display:inline-flex;align-items:center;justify-content:center;width:' + px + 'px;height:' + px + 'px;border-radius:5px;background:' + escapeHtml(rarityBg(rarity || '一般')) + ';flex:0 0 auto">' + content + '</span>';
}
function uiServantIconBadge(srv,size){
  const px = size || 30, type = srv && srv.type || 'farmer', rarity = srv && srv.rarity || '一般';
  const src = 'icons/servants/' + type + '.png';
  return '<span style="display:inline-flex;align-items:center;justify-content:center;width:' + px + 'px;height:' + px + 'px;border-radius:5px;background:' + escapeHtml(rarityBg(rarity)) + ';flex:0 0 auto">' + itemIconImage(src,px) + '</span>';
}
/* 彈藥簡稱（卡片用）：去掉口徑前綴；剩下的超過兩段時取彈種簡稱
   （例：9×18mm PM PBM gzh → PBM；7.62×39mm MAI AP → MAI AP；23×75mmR Shrapnel-10 → Shrapnel-10）。 */
function ammoShortName(id, def){
  const nm = String((def && def.name) || id || '');
  /* 口徑前綴一律剝掉：9×18mm／7.62×54mmR／23×75mmR（公制）＋ 12/70、20/70（霰彈鉛徑）。 */
  let t = nm.replace(/^(?:[^\s]*mmR?|\d+\/\d+|\d+\s*ga)\s+/i, '').trim();
  if(!t) t = String(id || '');
  /* 霰彈統一術語與語序：鹿彈一律寫 Buckshot；粒徑放在彈種後面，不許出現在開頭。 */
  if(/鹿彈|buckshot|express|magnum|devastator|slug/i.test(t)){
    const sizeM = t.match(/(\d+(?:\.\d+)?)\s*mm/i);
    const size = sizeM ? sizeM[1] : '';
    let kind = '';
    if(/鹿彈|buckshot/i.test(t)) kind = 'Buckshot';
    else if(/express/i.test(t)) kind = 'Express';
    else if(/magnum/i.test(t)) kind = 'Magnum';
    else if(/devastator/i.test(t)) kind = 'Devastator';
    else if(/slug/i.test(t)) kind = 'Slug';
    if(kind) return kind + (size ? ' ' + size : '');
  }
  const parts = t.split(/\s+/);
  if(parts.length > 2){
    const sid = String(id || '').split('_').slice(1).join('_');
    const seg = sid.split('_')[0];
    if(seg) t = seg.toUpperCase();
  }
  return t;
}
/* 統一顯示名稱：彈藥用簡稱，其他物品用單行型號；卡片、清單與詳情共用。 */
/* 卡片與清單只顯示單行型號；內部改造 id、描述性別名不暴露給玩家。 */
const UI_ITEM_SHORT_NAMES={
  asval:'AS VAL',maska:'Maska',balaclava:'Balaclava',gp7:'GP-7',ballglasses:'6B50',
  defender2:'Defender 2',lowaz:'Lowa',ifak:'IFAK',salewa:'Salewa',surv12:'Surv12',ai2:'AI-2'
};
function uiItemDisplayName(id, def){
  const _id = String(id || '').split('@')[0];
  const d = def || (_id && typeof itemDef === 'function' ? itemDef(_id) : null);
  if(_id.startsWith('mod_')&&typeof window.modPartDisplayName==='function')return window.modPartDisplayName(_id);
  /* 改造版本沿用基礎武器型號；紫色背景與圖片已表達改造與配件。 */
  if(d&&d.named&&d.baseId){
    const base=typeof itemDef==='function'?itemDef(d.baseId):null;
    return uiItemDisplayName(d.baseId,base);
  }
  if(UI_ITEM_SHORT_NAMES[_id])return UI_ITEM_SHORT_NAMES[_id];
  if(_id && typeof AMMO !== 'undefined' && AMMO[_id]) return ammoShortName(_id, AMMO[_id]);
  let name=(d&&d.name)||_id||'';
  const simple=(typeof WEAPONS!=='undefined'&&WEAPONS[_id])||(typeof ARMOR!=='undefined'&&ARMOR[_id]);
  if(simple)name=name.split(/\s+/)[0];
  return name;
}
/* 統一物品欄位：倉庫、配置、儲備、商人、詳情全部共用同一套欄位定義與詞彙。
   規則：
   · 彈藥的「傷害」一律顯示肉傷（對軟目標的毀傷），基礎傷害只存在於彈藥表本身；
   · 稀有度只用底色表達，不另印文字；
   · 欄位一律是「名稱 + 值」的結構化資料，讓列表與矩陣可以排版同一種資訊。 */
/* 統一的物品顯示資訊：每種物品只有一種排法 —— 主數值（卡片上放大顯示）＋次要欄位。
     武器    主＝射程        次＝重量（彈匣數圖上已有，不重複）
     投擲物  主＝傷害×破片數 次＝破片穿甲
     彈藥    主＝傷害（肉傷） 次＝穿深
     護甲    主＝防護值      次＝等級
     消耗品  主＝治療量      次＝傷害
     其他    主＝傷害/價值   次＝說明 */
function uiItemMainStat(id, def, opts){
  opts = opts || {};
  if(!def) return null;
  /* 背包這類沒有戰鬥數值的裝備：卡片上不顯示任何主數值（不再出現沒意義的 0）。 */
  if(def.slot === 'backpack') return null;
  const rar = opts.rarity || '一般';
  if(id && typeof AMMO !== 'undefined' && AMMO[id]){
    return { label:'傷害', value:fmtNum(ammoDisplayDamage(id,rar)) };
  }
  if(def.slot === 'throwable'){
    /* rev-fix-throw-stat: 主數值＝單發傷害 × 破片數（不是總傷），與使用者指定一致。 */
    const per = Math.round(def.fragmentDamage || def.dmg || 0);
    const frags = Math.max(1, def.fragments || 1);
    return { label:'傷害', value:fmtNum(per) + '×' + fmtNum(frags) };
  }
  if(def.detectableMult != null){
    /* rev-fix-stealth-stat: 隱蔽裝備（巴拉克拉瓦／防毒面具…）大字直接給隱蔽加成，
       不再只顯示防護值；加成隨稀有度，與實際生效的 getItemDetectableMult 同一條式子。 */
    const mult = (typeof window.getItemDetectableMult === 'function') ? window.getItemDetectableMult(def, rar) : def.detectableMult;
    const pct = Math.round((1 - mult) * 100);
    return { label:'隱蔽', value:(pct > 0 ? '−' + pct : '+' + Math.abs(pct)) + '%' };
  }
  if(def.slot === 'primary' || def.slot === 'secondary' || def.slot === 'melee'){
    const r = (typeof getDisplayStat === 'function') ? getDisplayStat(id, rar, 'range') : (def.range != null ? Math.round(def.range * 100) + ' m' : null);
    /* 手機沒有懸停：主數值必須自帶單位，否則「30」到底是射程還是傷害分不出來。 */
    return { label:'射程', value:(r != null ? String(r) + ' m' : '—') };
  }
  if(def.armor != null && def.armor > 0){
    const av = (typeof equipArmorValue === 'function') ? equipArmorValue(id, rar) : (def.armor || 0);
    return { label:'防護值', value:fmtNum(av) };
  }
  if(def.heal != null){
    return { label:'治療', value:fmtNum(Math.round(def.heal * (RARITY_MULT[rar] || 1))) };
  }
  if(def.dmg != null) return { label:'傷害', value:fmtNum(def.dmg) };
  return null;
}
function uiItemFields(id, def, opts){
  opts = opts || {};
  const out = [];
  if(!def) return out;
  const rar = opts.rarity || '一般';
  const isArmor = def.slot === 'head' || def.slot === 'face' || def.slot === 'top' || def.slot === 'pants' || def.slot === 'shoes';
  /* 背包沒有可比較的戰鬥數值：不顯示任何欄位。 */
  if(def.slot === 'backpack') return out;
  if(id && typeof AMMO !== 'undefined' && AMMO[id]){
    const ad = AMMO[id];
    if(ad.penMM) out.push(['穿深', fmtNum(ad.penMM) + ' mm']);
    return out;
  }
  if(def.slot === 'throwable'){
    if(def.penMM) out.push(['破片穿甲', fmtNum(def.penMM) + ' mm']);
    return out;
  }
  if(def.slot === 'primary' || def.slot === 'secondary' || def.slot === 'melee'){
    const w = (typeof getItemWeight === 'function') ? getItemWeight(id, rar) : 0;
    out.push(['重量', w.toFixed(1) + ' kg']);
    return out;
  }
  if(isArmor){
    /* rev-fix-armor-fields: 小字＝重量；防護等級已由名稱旁的等級標示承載，不再重複印 Lv.N。 */
    const w = (typeof getItemWeight === 'function') ? getItemWeight(id, rar) : 0;
    out.push(['重量', w.toFixed(1) + ' kg']);
    return out;
  }
  if(def.heal != null){
    /* 消耗品小字＝重量（與武器／裝備同一套次要欄位）。 */
    const w = (typeof getItemWeight === 'function') ? getItemWeight(id, rar) : 0;
    out.push(['重量', w.toFixed(1) + ' kg']);
    return out;
  }
  if(def.dmg != null) out.push(['傷害', fmtNum(def.dmg)]);
  if(!isArmor && def.penMM) out.push(['穿深', fmtNum(def.penMM) + ' mm']);
  if(def.mag) out.push(['彈匣', fmtNum(def.mag)]);
  return out;
}
function uiItemFieldsText(id, def, opts, sep){
  const f = (opts && opts.fields) || uiItemFields(id, def, opts);
  if(!f.length) return '';
  const s = sep || ' · ';
  return f.map(function(x){ return escapeHtml(String(x[0])) + ' ' + escapeHtml(String(x[1])); }).join(s);
}
/* 卡片與槽位共用同一個圖標出口：移除 itemIcon 的固定 px，保留靜態幾何變數。 */
function uiFitIconMarkup(id,iconHtml,size){
  let icon=iconHtml!=null?String(iconHtml):(id?itemIcon(id,size||44):'');
  /* 只移除 <img> 自己的固定尺寸；外層 span 的尺寸是行內圖標的佈局依據，不能誤刪。 */
  return icon?icon.replace(/<img\b[^>]*>/g,function(img){return img.replace(/width:\s*\d+(?:\.\d+)?px\s*;\s*height:\s*\d+(?:\.\d+)?px\s*;?/g,'');}):'';
}
/* 統一物品卡：全遊戲的物品列表／選擇器都用它（手機為主，不靠懸停）。
   版式：名稱左上、圖標居中放大、欄位左下、存量右下、稀有度靠底色。 */
function uiItemCard(opts){
  opts = opts || {};
  const id = opts.id || '';
  const rarity = opts.rarity || '一般';
  const def = id && typeof itemDef === 'function' ? itemDef(id) : null;
  const attrs = Object.assign({}, opts.attrs || {});
  /* data-cat 只標記物品層級；所有圖標共用同一套靜態幾何。 */
  if(!attrs['data-cat']){
    const cat=(id&&typeof AMMO!=='undefined'&&AMMO[id])?'ammo':((def&&def.slot)||(id&&typeof itemCat==='function'?itemCat(id):''));
    if(cat)attrs['data-cat']=cat;
  }
  if(opts.clickable !== false && id){
    if(!attrs['data-iid']) attrs['data-iid'] = id;
    if(!attrs['data-irar']) attrs['data-irar'] = rarity;
  }
  const attrText = Object.keys(attrs).map(function(k){ return ' ' + k + '="' + escapeHtml(String(attrs[k])) + '"'; }).join('');
  let icon = uiFitIconMarkup(id,opts.iconHtml,44);
  const bg = opts.iconBackground === false ? '' : (opts.iconBackground || rarityBg(rarity));
  const name = opts.name != null ? opts.name : uiItemDisplayName(id, def);
  const nameHtml = opts.nameHtml != null ? String(opts.nameHtml) : escapeHtml(String(name));
  /* 卡片欄位：只放數值（不加中文字），口徑不重複（圖標與詳情已有）。 */
  const main = opts.main || uiItemMainStat(id, def, opts);
  const _f = opts.fields || uiItemFields(id, def, opts);
  let subHtml = '';
  for(let _i = 0; _i < _f.length; _i++){
    const f = _f[_i];
    const v = (f[1] === '' || f[1] == null) ? f[0] : f[1];
    subHtml += '<span class="ui-card-f">' + escapeHtml(String(v)) + '</span>';
  }
  const count = opts.countText != null ? opts.countText : (opts.count != null ? '×' + fmtNum(opts.count) : '');
  const cls = 'ui-card' + (opts.className ? ' ' + opts.className : '') + (opts.on ? ' on' : '') + (count ? ' has-cnt' : '');
  /* 底部資訊區：主數值一行；次要欄位 + 存量同一行（存量靠右）。不再用絕對定位互壓。 */
  let foot = '';
  if(main){
    const content=opts.mainHtml!=null?String(opts.mainHtml):escapeHtml(String(main.value));
    foot += '<span class="ui-card-f ui-card-dmg">' + content + '</span>';
  }
  if(subHtml || count){
    foot += '<div class="ui-card-fsub">' + subHtml
      + (count ? '<span class="ui-card-cnt">' + escapeHtml(String(count)) + '</span>' : '') + '</div>';
  }
  return '<div class="' + cls + '"' + attrText + (bg ? ' style="background:' + escapeHtml(bg) + '"' : '') + '>'
    + '<div class="ui-card-nm">' + nameHtml + '</div>'
    + '<div class="ui-card-ic ui-fit-box">' + icon + '</div>'
    + (foot ? '<div class="ui-card-fl">' + foot + '</div>' : '')
    + '</div>';
}

/* 動作卡（卸下／清空／空槽）：與物品卡同一個容器與尺寸，文字說明保留，不再只有一個叉。 */
function uiActionCard(label, iconText, attrs, className){
  const attrText = Object.keys(attrs || {}).map(function(k){ return ' ' + k + '="' + escapeHtml(String(attrs[k])) + '"'; }).join('');
  return '<div class="ui-card ui-card-action' + (className ? ' ' + className : '') + '"' + attrText + '>'
    + '<div class="ui-card-nm">' + escapeHtml(String(label || '')) + '</div>'
    + '<div class="ui-card-ic"><span class="ui-card-action-ic">' + escapeHtml(String(iconText || '')) + '</span></div>'
    + '</div>';
}
/* 統一「槽位」層級（與主武器詳情裡的彈藥槽同一款）：小方格、槽位名左上、圖標居中、存量右下。
   這是 uiItemCard（列表／商人用詳情卡）的姊妹層級 —— 同一套邏輯、兩種層級，
   車站載員、哨塔守衛、後院配置都從這裡出，不要再各寫一套。 */
function uiItemSlot(opts){
  opts = opts || {};
  const id = opts.id || '';
  const rar = opts.rarity || '一般';
  const attrs = Object.assign({}, opts.attrs || {});
  const attrText = Object.keys(attrs).map(function(k){ return ' ' + k + '="' + escapeHtml(String(attrs[k])) + '"'; }).join('');
  const bg = id ? rarityBg(rar) : '';
  let inner = '<div class="st-pd-slot-lbl">' + escapeHtml(String(opts.label || '')) + '</div>';
  if(opts.locked) inner += '<div class="st-pd-slot-icon empty">' + uiStaticIconHtml('lock',18) + '</div>';
  else if(id) inner += '<div class="st-pd-slot-icon ui-fit-box" style="background:' + bg + '">' + uiFitIconMarkup(id,null,60) + '</div>';
  else inner += '<div class="st-pd-slot-icon empty">＋</div>';
  if(opts.countText) inner += '<div class="st-pd-slot-wt">' + escapeHtml(String(opts.countText)) + '</div>';
  return '<div class="st-pd-slot' + (id ? ' filled' : '') + (opts.locked ? ' fp26-locked' : '') + (opts.className ? ' ' + opts.className : '') + '"'
    + attrText + (id ? ' style="border-color:' + bg + '"' : '') + '>' + inner + '</div>';
}
function uiItemRow(opts){
  opts = opts || {};
  const id = opts.id || '';
  const rarity = opts.rarity || '一般';
  const def = id && typeof itemDef === 'function' ? itemDef(id) : null;
  const clickable = opts.clickable !== false && !!id;
  const attrs = Object.assign({}, opts.attrs || {});
  if(clickable){
    if(!attrs['data-iid']) attrs['data-iid'] = id;
    if(!attrs['data-irar']) attrs['data-irar'] = rarity;
  }
  const attrText = Object.keys(attrs).map(function(k){ return ' ' + k + '="' + escapeHtml(String(attrs[k])) + '"'; }).join('');
  const icon = uiFitIconMarkup(id,opts.iconHtml,30);
  const background = opts.iconBackground === false ? '' : (opts.iconBackground || rarityBg(rarity));
  const iconStyle = opts.iconBackground === false
    ? ' style="background:transparent;border:0;border-radius:0"'
    : (background ? ' style="background:' + escapeHtml(background) + '"' : '');
  const name = opts.name != null ? opts.name : uiItemDisplayName(id,def);
  const nameHtml = opts.nameHtml != null ? String(opts.nameHtml) : escapeHtml(String(name));
  const sub = opts.subHtml != null ? '' : (opts.sub != null ? opts.sub : uiItemFieldsText(id, def, opts));
  const subHtml = opts.subHtml != null ? String(opts.subHtml) : '';
  const countHtml = opts.countHtml != null ? String(opts.countHtml) : null;
  const count = opts.countText != null ? opts.countText : (opts.count != null ? '×' + fmtNum(opts.count) : '');
  const className = 'item-row' + (opts.className ? ' ' + opts.className : '');
  const style = opts.style ? ' style="' + escapeHtml(opts.style) + '"' : '';
  return '<div class="' + className + '"' + attrText + style + '>'
    + (opts.showIcon === false ? '' : '<div class="icon ui-fit-box"' + iconStyle + '>' + icon + '</div>')
    + '<div class="info"><div class="nm ' + rarityClass(rarity) + '">' + nameHtml + '</div>'
    + (subHtml ? '<div class="sub">' + subHtml + '</div>' : (sub ? '<div class="sub">' + escapeHtml(String(sub)) + '</div>' : ''))
    + (opts.extraHtml || '') + '</div>'
    + (countHtml !== null ? '<div class="cnt">' + countHtml + '</div>' : (count ? '<div class="cnt">' + escapeHtml(String(count)) + '</div>' : ''))
    + '</div>';
}

/* 物品報告共用模型：合併、分類、排序、收合與詳情返回只實現一次。
   分類已有文字，不重複附加圖標；實體圖標與稀有度由物品卡負責。 */
const UI_ITEM_GROUP_DEFS = [
  {id:'weapon',label:'武器'},{id:'armor',label:'裝備'},{id:'ammo',label:'彈藥'},
  {id:'consume',label:'消耗品'},{id:'material',label:'材料'},{id:'seed',label:'種子'},
  {id:'crop',label:'作物'},{id:'food',label:'食物'},{id:'liquor',label:'私酒'},{id:'misc',label:'其他'}
];
function uiMergeItemEntries(items){
  const merged = {};
  for(const src of items || []){
    if(!src) continue;
    const id = src.id || src.cropId || '';
    if(!id) continue;
    /* 抽象等值沒有實物稀有度，統一以一般呈現；真正的物品仍保留自身檔位。 */
    const rarity = EQUIVALENT_ICON_PATHS[id] && id !== 'liquor' ? '一般' : (src.rarity || '一般'), key = id + '@' + rarity;
    if(!merged[key]) merged[key] = Object.assign({},src,{id:id,rarity:rarity,count:0});
    merged[key].count += Math.max(0,Number(src.count) || 0);
  }
  return Object.values(merged).filter(function(it){
    const isCurrency=it.id==='food'||it.id==='liquor'||it.id==='ammo'||it.id==='crop';
    return it.count > 0 && !!(it.name || isCurrency || (it.def && it.def.name) || itemDef(it.id) || SEEDS[it.id] || CROPS[it.id] || (typeof GARDEN_EXTRAS !== 'undefined' && GARDEN_EXTRAS[it.id]));
  });
}
/* 單層物品卡與分類物品報告共用同一張卡，不在產線結算另造列表樣式。 */
function uiItemCardList(items,opts){
  opts = opts || {};
  const list = uiMergeItemEntries(items);
  list.sort(sortItemEntries);
  let html = '<div class="ui-cards ui-report-cards">';
  for(const it of list){
    const id = it.id || it.cropId, d = itemDef(id), extra = typeof GARDEN_EXTRAS !== 'undefined' && GARDEN_EXTRAS[id];
    let iconHtml = it.iconHtml;
    if(iconHtml == null && it.imgSrc) iconHtml = itemIconImage(it.imgSrc,30);
    if(iconHtml == null && (id === 'food' || id === 'ammo' || id === 'crop')) iconHtml = equivalentIconHtml(id,30);
    if(iconHtml == null && (SEEDS[id] || CROPS[id] || extra)) iconHtml = _gardenStorageItemIcon(id,30);
    const clickable = opts.itemClickable !== false && it.clickable !== false && !!d;
    html += uiItemCard({
      id:id,rarity:it.rarity,name:d?uiItemDisplayName(id,d):itemEntryName(it),iconHtml:iconHtml,
      count:it.count,countText:it.countText,clickable:clickable,attrs:it.attrs,
      fields:it.sub?[['說明',it.sub]]:undefined
    });
  }
  return html+'</div>';
}
function uiItemGroups(items,opts){
  opts = opts || {};
  const namespace = opts.namespace || 'items', groups = {};
  for(const it of uiMergeItemEntries(items)){
    const currencyCategories={food:'food',liquor:'liquor',ammo:'ammo',crop:'crop'};
    let cat = it.category || currencyCategories[it.id] || itemCat(it.id);
    if(!UI_ITEM_GROUP_DEFS.some(function(x){ return x.id === cat; })) cat = 'misc';
    (groups[cat] || (groups[cat] = [])).push(it);
  }
  let html = '';
  for(const def of UI_ITEM_GROUP_DEFS){
    const list = groups[def.id];
    if(!list || !list.length) continue;
    const key = namespace + '.' + def.id, collapsed = uiCategoryCollapsed(key);
    html += '<section data-ui-group="' + key + '">'
      + uiCategoryHeader(key,def.label,list.length)
      + '<div data-ui-cat-body' + (collapsed ? ' hidden' : '') + '>'
      + uiItemCardList(list,opts) + '</div></section>';
  }
  return html;
}
function uiBindItemGroups(bd,opts){
  opts = opts || {};
  if(!bd) return;
  uiBindCategoryHeaders(bd);
  bd.querySelectorAll('.ui-card[data-iid], .item-row[data-iid]').forEach(function(row){
    row.onclick = function(){
      const id = row.dataset.iid, rarity = row.dataset.irar || '一般';
      if(typeof opts.onItem === 'function') opts.onItem(id,rarity,row);
      else if(typeof openItemDetail === 'function') openItemDetail(id,rarity,opts.returnFn);
    };
  });
}

/* ============== 裝備詳情 / 比較 ============== */
/* 後勤配置條目格式：'彈種' 或 '彈種@稀有度'（彈藥配置矩陣寫的是後者）。 */
function _tacticalParse(entry){
  const p = String(entry || '').split('@');
  return { id:p[0] || '', rarity:p[1] || null };
}
function _tacticalSelection(slot){
  const wid = state.player.equipped[slot], orders = state.preferences.tacticalAmmoOrder || {};
  const raw = ((wid && orders[slot + ':' + wid]) || [])[0] || '';
  /* rev-fix-tactical-at: id 一律回傳純彈種 id（'@稀有度' 只留在 entry 裡）。
     之前把整串 'id@稀有度' 當 id 用 → itemDef 查不到 → 憑空生成數值全 0、名字帶 @ 的假物品、圖標 404。 */
  const entry = _tacticalParse(raw);
  return { weaponId:wid, id:entry.id, entry:entry, raw:raw };
}
function _tacticalStock(slot,entry){
  const e = (typeof entry === 'string') ? _tacticalParse(entry) : (entry || {});
  if(!e.id) return 0;
  if(e.rarity) return invCount(e.id, e.rarity);
  if(slot !== 'throwable') return (AMMO[e.id] ? invCount(e.id, AMMO[e.id].rarity) : 0);
  let count = 0;
  for(const rarity of RARITY_ORDER) count += invCount(e.id,rarity);
  return count;
}
function _tacticalRarity(slot,entry){
  const e = (typeof entry === 'string') ? _tacticalParse(entry) : (entry || {});
  if(!e.id) return '一般';
  if(e.rarity) return e.rarity;
  if(slot !== 'throwable') return (AMMO[e.id] ? AMMO[e.id].rarity : '一般');
  for(const rarity of RARITY_ORDER) if(invCount(e.id,rarity) > 0) return rarity;
  return state.player.equippedRarity.throwable || '一般';
}
function _ammoConfigHtml(slot){
  if(!isEffective('logisticsTactical') || ['primary','secondary','throwable'].indexOf(slot) < 0) return '';
  const selection = _tacticalSelection(slot), def = selection.weaponId && itemDef(selection.weaponId);
  if(!def) return '';
  const _selEntry = selection.entry;
  if(typeof _stEnsureStyles === 'function') _stEnsureStyles();
  const id = selection.id, rarity = _tacticalRarity(slot,_selEntry), count = _tacticalStock(slot,_selEntry);
  /* 標籤寫有資訊量的：已選彈藥就顯示該彈種（短名），不寫「彈藥」這種空話。 */
  let label = '後勤';
  if(id){
    if(slot === 'throwable'){
      label = '投擲';
    } else {
      /* 條目可能是 '彈種@稀有度' → 一律取純 id（否則會建出數值全 0 的假物品、圖標也 404） */
      const _pid = String(id || '').split('@')[0];
      const _d = (typeof AMMO !== 'undefined' && AMMO[_pid]) ? AMMO[_pid] : (typeof itemDef === 'function' ? itemDef(_pid) : null);
      label = ammoShortName(_pid, _d) || '彈藥';
    }
  }
  let html = '<div id="m-ammo-config" class="st-pd-slot' + (id ? ' filled' : '') + '" role="button" tabindex="0" aria-label="探索彈藥配置" style="margin-left:auto;flex:0 0 auto' + (id ? ';border-color:' + rarityBg(rarity) : '') + '">';
  html += '<div class="st-pd-slot-lbl">' + label + '</div>';
  if(id){
    html += '<div class="st-pd-slot-icon" style="background:' + rarityBg(rarity) + '">' + itemIcon(id,60) + '</div>';
    html += '<div class="st-pd-slot-wt">' + (count > 0 ? '×' + fmtNum(count) : '缺貨') + '</div>';
  } else {
    html += '<div class="st-pd-slot-icon empty">＋</div>';
  }
  return html + '</div>';
}
function openTacticalAmmoPicker(slot){
  const selection = _tacticalSelection(slot), weapon = selection.weaponId && itemDef(selection.weaponId);
  if(!weapon) return;
  const current = selection.id, currentEntry = selection.entry, currentRarity = _tacticalRarity(slot,currentEntry), list = [], seen = {};
  function add(id,rarity,count,isCurrent){
    const key = id + '@' + rarity;
    if(seen[key]) return;
    seen[key] = true;
    list.push({id:id,rarity:rarity,count:count,isCurrent:!!isCurrent,def:itemDef(id)});
  }
  if(current) add(current,currentRarity,_tacticalStock(slot,currentEntry),true);
  for(const key in state.inventory){
    const parts = key.split('@'), id = parts[0], rarity = parts[1], def = itemDef(id), count = state.inventory[key];
    if(!def || count <= 0) continue;
    if(slot === 'throwable'){
      if(def.slot !== 'throwable') continue;
    } else if(!AMMO[id] || def.cal !== weapon.cal) continue;
    add(id,rarity,count,id === current && rarity === currentRarity);
  }
  list.sort(function(a,b){
    if(a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
    return sortItemEntries(a,b);
  });
  let body = '<div class="item-row" data-tactical-default="1"><div class="icon">↩</div><div class="info"><div class="nm">沿用上級後勤配置</div></div></div>';
  if(!list.length) body += '<div class="empty-hint">沒有可選項</div>';
  /* 密集格子：每格＝一個（彈種 × 稀有度）選項，格內直接給出傷害／穿深／庫存，
     不依賴懸停（主機為手機）；數量沿用既有數字角標，稀有度由底色表達。
     rev-fix-ammo-picker-sort: 排序＝當前選中 → 稀有度由高到低（傳奇在前）→ 同稀有度庫存多者在前。
     不再輸出 I–V 欄標題（這是平鋪格子，不是矩陣，多了只會誤導）。 */
  const _RORDER = ['具名','傳奇','精品','庫存','一般','破舊'];
  const _sorted = list.slice().sort(function(a,b){
    if(a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
    const ra=_RORDER.indexOf(a.rarity), rb=_RORDER.indexOf(b.rarity);
    if(ra!==rb) return ra-rb;
    if((a.count||0)!==(b.count||0)) return (b.count||0)-(a.count||0);
    return 0;
  });
  if(_sorted.length){
    body += '<div class="ui-cards ui-cards-3">';
    for(const it of _sorted){
      /* 欄位完全交給統一渲染器：彈藥＝肉傷／穿深，投擲物＝單發×破片數／破片穿甲。
         舊版在這裡自己算 flesh/pen，投擲物查不到 AMMO → 全部顯示 0。 */
      body += uiItemCard({
        id:it.id, rarity:it.rarity, on:it.isCurrent,
        attrs:{'data-tactical-id':it.id,'data-tactical-rar':it.rarity},
        count:it.count > 0 ? it.count : null
      });
    }
    body += '</div>';
  }
  const bd = openModal({title:'探索彈藥配置',body:body,onClose:function(){closeModal();openSlotDetail(slot);}});
  bd.querySelectorAll('[data-tactical-default]').forEach(function(row){
    row.onclick = function(){
      const orders = state.preferences.tacticalAmmoOrder = state.preferences.tacticalAmmoOrder || {};
      delete orders[slot + ':' + selection.weaponId];
      save(); closeModal(); openSlotDetail(slot);
    };
  });
  bd.querySelectorAll('[data-tactical-id]').forEach(function(row){
    row.onclick = function(){
      const orders = state.preferences.tacticalAmmoOrder = state.preferences.tacticalAmmoOrder || {};
      const key = slot + ':' + selection.weaponId, id = row.getAttribute('data-tactical-id');
      const rar = row.getAttribute('data-tactical-rar');
      if(id) orders[key] = rar ? [id + '@' + rar] : [id]; else delete orders[key];
      save();
      closeModal();
      openSlotDetail(slot);
    };
  });
}
/* 彈藥詳情與卡片共用稀有度乘算後的肉傷。 */
function ammoDamageText(id,rarity){
  if(typeof AMMO==='undefined'||!id||!AMMO[String(id).split('@')[0]])return null;
  return String(ammoDisplayDamage(id,rarity));
}
function openSlotDetail(slot){
  const id = state.player.equipped[slot];
  const def = id ? itemDef(id) : null;
  const rar = state.player.equippedRarity[slot] || '一般';
  let body = '';
  if(def){
    const ac = _armorClassWithSub(def);
    const isArmor = slot === 'head' || slot === 'face' || slot === 'top' || slot === 'pants' || slot === 'shoes';
    const dVal = def.dmg != null ? Math.round(def.dmg) : null;
    const dTxt = ammoDamageText(id,rar);
    body += '<div class="detail-title ' + rarityClass(rar) + '">' + uiItemIconBadge(id,rar,30) + ' ' + uiItemDisplayName(id,def) + (ac ? ' <span class="armor-class">' + ac + '</span>' : '') + _ammoConfigHtml(slot) + '</div>';
    /* 口徑→攻擊屬性→護甲→重量→特性→固定→庫存。 */
    if(def.cal) body += uiStatLine('口徑',def.cal);
    if(def.slot === 'throwable'){
      body += uiStatLine('破片數',def.fragments || 1);
      body += uiStatLine('每片傷害',Math.round(def.fragmentDamage || def.dmg || 0));
    } else {
      if(dTxt) body += uiStatLine('傷害',dTxt);
      else if(dVal != null) body += uiStatLine('傷害',dVal);
      if(def.mag) body += uiStatLine('彈匣',def.mag);
      if(!isArmor && def.rpm) body += uiStatLine('射速',def.rpm + ' RPM');
      var _rangeMS = getDisplayStat(id, rar, 'range');
      if(_rangeMS != null) body += uiStatLine('射程',_rangeMS + ' m');
      if(def.modes) body += uiStatLine('射擊模式',_fireModeLabel(def));
    }
    if(slot === 'melee') body += uiStatLine('每輪攻擊',getMeleeHits(def.rpm) + ' 次');
    /* 只有真正帶護甲值的部位才顯示（褲子／鞋子／部分面罩沒有護甲值，不再空掛一欄）。 */
    if(def.armor != null && armorBreakdownText(id, rar)) body += uiStatLine('護甲值',armorBreakdownText(id, rar));
    if(def.detectableMult != null) body += uiStatLine('被發現距離',formatDetectableMult(getDisplayStat(id,rar,'detectableMult')));
    body += uiStatLine('重量',getItemWeight(id, rar).toFixed(2) + ' kg');
    if(def.explosive) body += uiStatLine('特性',slot === 'throwable' ? '爆炸群傷' : '爆炸（群傷）',{valueStyle:'color:#e05252'});
    if(def.fixed) body += uiStatLine('固定','不可卸下',{valueStyle:'color:#4a90d9'});
    if(slot === 'throwable') body += uiStatLine('庫存',(typeof invCount === 'function') ? invCount(id, rar) : 0);
  } else {
    body = '<div class="detail-title">空槽位</div><div class="detail-sub">' + slotLabel(slot) + ' 尚未裝備任何物品</div>';
  }
  const ft = el('div', 'modal-ft');
  if(slot === 'backpack' || isFixedItem(id)){
    ft.innerHTML = '<button class="btn primary" id="m-open">打開</button><button class="btn" id="m-tidy">整理</button>';
  } else if(def){
    ft.innerHTML = '<button class="btn" id="m-change">更換</button><button class="btn danger" id="m-unequip">卸下</button>';
  } else {
    ft.innerHTML = '<button class="btn primary" id="m-change">裝備</button>';
  }
  openModal({ title: slotLabel(slot) + ' 詳情', body: body, footer: ft });
  const ammoConfig = document.getElementById('m-ammo-config');
  if(ammoConfig){
    ammoConfig.onclick = function(){ openTacticalAmmoPicker(slot); };
    ammoConfig.onkeydown = function(event){
      if(event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      openTacticalAmmoPicker(slot);
    };
  }

  const op = ft.querySelector('#m-open');
  if(op) op.onclick = function(){ closeModal(); openInventory(); };

  const tidy = ft.querySelector('#m-tidy');
  if(tidy) tidy.onclick = function(){
    let rpt = '';
    if(typeof window._resetPuppetDerivedData === 'function'){
      window._resetPuppetDerivedData();
      rpt += '<div style="color:#e8a33d;font-weight:bold;font-size:12px;margin-bottom:6px">已重建人偶資料</div>';
    }
    const invalid = removeInvalidInventoryItems();
    const merged = consolidateInventoryDuplicates();
    const sync = _sanitizeState();
    const legacyCleared = _stripLegacyEmojiLogs();
    save();
    if(!rpt && !invalid.length && !merged.length && !sync.removed.length && !sync.fixed.length && !legacyCleared){
      rpt = '<div class="empty-hint">背包乾淨，無需整理</div>';
    } else {
      if(legacyCleared){
        rpt += '<div style="color:#e8a33d;font-weight:bold;font-size:12px;margin-bottom:6px">清除舊圖形符號 ' + legacyCleared + ' 處</div>';
      }
      if(invalid.length){
        rpt += '<div style="color:#e8a33d;font-weight:bold;font-size:12px;margin-bottom:6px">' + uiStaticIconHtml('trash',14) + ' 移除無效物品 ' + invalid.length + ' 項</div>';
        /* 無效物品的內部 ID 不展示；類別與總數已足夠說明整理結果。 */
      }
      if(sync.removed.length){
        rpt += '<div style="color:#e8a33d;font-weight:bold;font-size:12px;margin-bottom:6px">同步移除舊資料 ' + sync.removed.length + ' 項</div>';
      }
      if(sync.fixed.length){
        rpt += '<div style="color:#e8a33d;font-weight:bold;font-size:12px;margin-bottom:6px">同步修正資料 ' + sync.fixed.length + ' 項</div>';
      }
      if(merged.length){
        rpt += '<div style="color:#e8a33d;font-weight:bold;font-size:12px;margin-top:10px;margin-bottom:6px">' + uiStaticIconHtml('merge',14) + ' 合併重複物品 ' + merged.length + ' 項</div>';
        for(const it of merged){
          const name = itemEntryName(it);
          rpt += '<div style="font-size:10px;color:#a89a85;margin-bottom:2px;display:flex;align-items:center;gap:5px">' + uiItemIconBadge(it.id,it.rar,20) + '<span>' + escapeHtml(name) + ' ×' + fmtNum(it.cnt) + ' 已分解為材料</span></div>';
        }
      }
    }
    closeModal();
    const _ft = el('div', 'modal-ft');
    _ft.innerHTML = '<button class="btn primary" id="m-ok">確定</button>';
    openModal({ title: '整理結果', body: rpt, footer: _ft });
    _ft.querySelector('#m-ok').onclick = function(){ closeModal(); openSlotDetail(slot); };
  };

  const ch = ft.querySelector('#m-change');
  if(ch) ch.onclick = function(){ closeModal(); openSlotPicker(slot, function(){ openSlotDetail(slot); }); };

  const un = ft.querySelector('#m-unequip');
  if(un) un.onclick = function(){
  /* rev-eq-coexist: 卸下只清自己的持有位，不回填庫存、不影響其它持有位。 */
  if(slot === 'throwable'){
    unequipThrowable();
  } else {
    state.player.equipped[slot] = null;
    delete state.player.equippedRarity[slot];
  }
  refreshPlayerStats(); save(); closeModal(); renderCurrentTab();
};;
}

function openSlotPicker(slot, returnFn){
  /* rev-eq-coexist: 與載員 / 守衛同源；每型號一列最高稀有度。 */
  const list = (typeof window._equipCandidates === 'function') ? window._equipCandidates(slot) : [];
  let body = '';
  if(!list.length){
    body = '<div class="empty-hint">尚未擁有可裝備於此槽位的物品</div>';
  } else {
    for(const it of list){
      const _ac = (it.def.armor != null && it.def.level) ? _armorClassWithSub(it.def) : '';
      const _acHtml = _ac ? ' <span class="armor-class">' + _ac + '</span>' : '';
      const _w = (typeof getItemWeight === 'function') ? getItemWeight(it.id, it.rarity).toFixed(1) + ' kg' : '';
      const _extra = [];
      if(it.def.armor != null) _extra.push(armorBreakdownText(it.id,it.rarity));
      if(it.def.detectableMult != null) _extra.push(formatDetectableMult(getDisplayStat(it.id,it.rarity,'detectableMult')));
      const _sub = [_w].concat(_extra).filter(function(x){return !!x;}).join(' · ');
      const _now = (state.player.equipped[slot] === it.id && (state.player.equippedRarity[slot] || '一般') === it.rarity);
      body += uiItemCard({
        id:it.id,rarity:it.rarity,
        nameHtml:escapeHtml(uiItemDisplayName(it.id,it.def)) + _acHtml,
        fields:[[_sub,'']],
        count:slot === 'throwable' ? it.count : null,
        countText:slot === 'throwable' ? null : (_now ? '使用中' : '')
      });
    }
    body = '<div class="ui-cards">' + body + '</div>';
  }
  const _onClose = (typeof returnFn === 'function') ? returnFn : closeModal;
  const bd = openModal({ title: '選擇 ' + window.slotLabel(slot) + ' 裝備', body: body, onClose: _onClose });
  bd.querySelectorAll('.ui-card').forEach(function(row){
    row.onclick = function(){
      const iid = row.dataset.iid, irar = row.dataset.irar;
      closeModal();
      openEquipmentCompare(slot, iid, irar, null, function(){ openSlotPicker(slot, returnFn); });
    };
  });
}

/* rev-fix-firemode-label: 武器射擊模式顯示為全自動/半自動/栓動/泵動 */
function _fireModeLabel(def){
  if(!def) return '—';
  if(def.slot === 'melee') return '近戰';
  if(def.slot === 'throwable') return '投擲';
  if(def.fireMode) return def.fireMode;
  const rpm = def.rpm || 600;
  if(def.type === '霰彈槍'){
    if(rpm < 50) return '泵動';
    return '半自動';
  }
  const modes = def.modes || [];
  if(modes.indexOf('掃射') >= 0) return '全自動';
  if(rpm < 50){
    if(def.type === '狙擊槍') return '栓動';
    return '手動';
  }
  return '半自動';
}

function getDisplayStat(id, rarity, key){
  const d = itemDef(id);
  if(!d) return null;
  const mult = RARITY_MULT[rarity] || 1;
  if(key === 'dmg' && d.dmg != null) return AMMO[id]?ammoDisplayDamage(id,rarity):Math.round(d.dmg);
  if(key === 'armor' && d.armor != null && d.armor > 0) return equipArmorValue(id, rarity);
  if(key === 'heal' && d.heal != null) return Math.round(d.heal * mult);
  if(key === 'detectableMult' && d.detectableMult != null) return window.getItemDetectableMult(d,rarity);
  if(key === 'range'){
    if(d.slot === 'melee') return 2;
    if(typeof d.combatRange === 'number' && d.combatRange > 0) return d.combatRange;
    if(d._shortRange) return (typeof FOOT_RANGE_SHORT === 'number') ? FOOT_RANGE_SHORT : 20;
    return (typeof WEAPON_COMBAT_RANGE !== 'undefined' && WEAPON_COMBAT_RANGE[d.type]) || null;
  }
  return d[key] != null ? d[key] : null;
}

function formatDetectableMult(value){
  const pct = Math.round((1 - value) * 100), meters = Math.round((typeof PLAYER_DETECTABLE_R === 'number' ? PLAYER_DETECTABLE_R : 80) * value);
  return meters + ' m（' + (pct > 0 ? '−' : '+') + Math.abs(pct) + '%）';
}

function openEquipmentCompare(slot, newId, newRarity, onConfirm, onCancel){
  const oldId = state.player.equipped[slot];
  const oldRarity = state.player.equippedRarity[slot] || '一般';
  const newDef = itemDef(newId);
  const oldDef = oldId ? itemDef(oldId) : null;
  const isArmorSlot = slot === 'head' || slot === 'face' || slot === 'top' || slot === 'pants' || slot === 'shoes';
  let body = '';

  if(oldDef){
    body += '<div class="cmp-header"><div class="cmp-name old">' + oldDef.name + '<br>（' + oldRarity + '）</div><div class="cmp-name new">' + newDef.name + '<br>（' + newRarity + '）</div></div>';
    body += '<div class="cmp-title">← 舊裝備 &nbsp;|&nbsp; 屬性 &nbsp;|&nbsp; 新裝備 →</div>';
    const stats = [{key:'dmg',label:'傷害'},{key:'armor',label:'護甲值'},{key:'mag',label:'彈匣'},{key:'rpm',label:'射速'},{key:'range',label:'射程'},{key:'heal',label:'治療'},{key:'detectableMult',label:'被發現距離',detect:true}];
    for(const st of stats){
      if(isArmorSlot && (st.key === 'rpm' || st.key === 'mag' || st.key === 'range')) continue;
      const oldVal = oldDef ? getDisplayStat(oldId, oldRarity, st.key) : null;
      const newVal = getDisplayStat(newId, newRarity, st.key);
      if(oldVal == null && newVal == null) continue;
      let deltaClass = '';
      let arrow = '';
      if(oldVal != null && newVal != null){
        if(newVal > oldVal){ deltaClass = st.detect ? 'down' : 'up'; arrow = ' ▲'; }
        else if(newVal < oldVal){ deltaClass = st.detect ? 'up' : 'down'; arrow = ' ▼'; }
      }
      const oldText = oldVal != null ? (st.detect ? formatDetectableMult(oldVal) : oldVal) : '—';
      const newText = newVal != null ? (st.detect ? formatDetectableMult(newVal) : newVal) : '—';
      body += '<div class="cmp-row"><div class="cmp-val old">' + oldText + '</div><div class="cmp-lbl">' + st.label + '</div><div class="cmp-val new ' + deltaClass + '">' + newText + arrow + '</div></div>';
    }
    {
      const oldW = oldId ? getItemWeight(oldId, oldRarity) : 0;
      const newW = getItemWeight(newId, newRarity);
      let dClass = '', arrow = '';
      if(newW > oldW){ dClass = 'down'; arrow = ' ▲'; }
      else if(newW < oldW){ dClass = 'up'; arrow = ' ▼'; }
      body += '<div class="cmp-row"><div class="cmp-val old">' + oldW.toFixed(2) + '</div><div class="cmp-lbl">重量（kg）</div><div class="cmp-val new ' + dClass + '">' + newW.toFixed(2) + arrow + '</div></div>';
    }
    if((newDef.slot === 'melee' || (oldDef && oldDef.slot === 'melee')) && !isArmorSlot){
      const oldHits = oldDef && oldDef.slot === 'melee' ? getMeleeHits(oldDef.rpm) : null;
      const newHits = newDef.slot === 'melee' ? getMeleeHits(newDef.rpm) : null;
      if(oldHits != null || newHits != null){
        let dClass = '', arrow3 = '';
        if(oldHits != null && newHits != null){
          if(newHits > oldHits){ dClass = 'up'; arrow3 = ' ▲'; }
          else if(newHits < oldHits){ dClass = 'down'; arrow3 = ' ▼'; }
        }
        body += '<div class="cmp-row"><div class="cmp-val old">' + (oldHits != null ? oldHits + ' 次' : '—') + '</div><div class="cmp-lbl">每輪攻擊</div><div class="cmp-val new ' + dClass + '">' + (newHits != null ? newHits + ' 次' : '—') + arrow3 + '</div></div>';
      }
    }
  } else {
    const ac = _armorClassWithSub(newDef);
    const dVal = (newDef.dmg != null) ? Math.round(newDef.dmg) : null;
    body += '<div class="detail-title ' + rarityClass(newRarity) + '">' + newDef.name + (ac ? ' <span class="armor-class">' + ac + '</span>' : '') + '</div>';
    /* rev-fix-unify-order-equiv: 統一順序 */
    if(newDef.cal) body += '<div class="stat-line"><span class="k">口徑</span><span class="v">' + newDef.cal + '</span></div>';
    if(newDef.slot === 'throwable'){
      body += '<div class="stat-line"><span class="k">破片數</span><span class="v">' + (newDef.fragments || 1) + '</span></div>';
      body += '<div class="stat-line"><span class="k">每片傷害</span><span class="v">' + Math.round(newDef.fragmentDamage || newDef.dmg || 0) + '</span></div>';
    } else {
      if(dVal != null) body += '<div class="stat-line"><span class="k">傷害</span><span class="v">' + dVal + '</span></div>';
      if(newDef.mag) body += '<div class="stat-line"><span class="k">彈匣</span><span class="v">' + newDef.mag + '</span></div>';
      if(newDef.rpm && !isArmorSlot) body += '<div class="stat-line"><span class="k">射速</span><span class="v">' + newDef.rpm + ' RPM</span></div>';
      var _rangeEQ = getDisplayStat(newId, newRarity, 'range');
      if(_rangeEQ != null) body += '<div class="stat-line"><span class="k">射程</span><span class="v">' + _rangeEQ + ' m</span></div>';
      if(newDef.modes) body += '<div class="stat-line"><span class="k">射擊模式</span><span class="v">' + _fireModeLabel(newDef) + '</span></div>';
    }
    if(newDef.slot === 'melee') body += '<div class="stat-line"><span class="k">每輪攻擊</span><span class="v">' + getMeleeHits(newDef.rpm) + ' 次</span></div>';
    if(newDef.armor != null) body += '<div class="stat-line"><span class="k">護甲值</span><span class="v">' + armorBreakdownText(newId, newRarity) + '</span></div>';
    if(newDef.detectableMult != null) body += '<div class="stat-line"><span class="k">被發現距離</span><span class="v">' + formatDetectableMult(getDisplayStat(newId,newRarity,'detectableMult')) + '</span></div>';
    body += '<div class="stat-line"><span class="k">重量</span><span class="v">' + getItemWeight(newId, newRarity).toFixed(2) + ' kg</span></div>';
    if(newDef.explosive) body += '<div class="stat-line"><span class="k">特性</span><span class="v" style="color:#e05252">' + (newDef.slot === 'throwable' ? '爆炸群傷' : '爆炸（群傷）') + '</span></div>';
  }

  const ft = el('div', 'modal-ft');
  ft.innerHTML = '<button class="btn primary" id="m-confirm">確定</button>';
  openModal({ title: '更換 ' + slotLabel(slot), body: body, footer: ft, onClose: function(){ closeModal(); if(onCancel) onCancel(); else renderCurrentTab(); } });

  ft.querySelector('#m-confirm').onclick = function(){
  /* rev-eq-coexist: 裝備 = 寫引用。不扣庫存、不回填庫存 ——
     載員 / 守衛持有同一把不影響玩家，反之亦然。投擲物是消耗品，仍走庫存。 */
  if(slot === 'throwable'){
    if(state.player.equipped.throwable) unequipThrowable();
    equipThrowable(newId, newRarity);
  } else {
    const oldId2 = state.player.equipped[slot];
    if(oldId2 && state.pendingSalvageEquipped && state.pendingSalvageEquipped[slot]){
      salvageToMaterials(oldId2, state.player.equippedRarity[slot] || '一般', 1);
      delete state.pendingSalvageEquipped[slot];
    }
    const rar = newRarity || '一般';
    state.player.equipped[slot] = newId;
    state.player.equippedRarity[slot] = rar;
    if(!state.unlockedEquip) state.unlockedEquip = {};
    state.unlockedEquip[newId + '@' + rar] = true;
    if(!state.inventory[newId + '@' + rar]) state.inventory[newId + '@' + rar] = 1;
  }
  refreshPlayerStats(); save(); closeModal(); renderCurrentTab();
  if(onConfirm) onConfirm();
};;
}

/* 舊存檔的圖形符號只在玩家主動整理背包時清除，不做載入遷移。 */
function _stripLegacyEmojiLogs(){
  let changed = 0;
  function clean(value){
    if(typeof value === 'string'){
      const next = stripLegacyEmojiText(value);
      if(next !== value) changed++;
      return next;
    }
    if(Array.isArray(value)){
      for(let i = 0; i < value.length; i++) value[i] = clean(value[i]);
      return value;
    }
    if(value && typeof value === 'object'){
      for(const key in value) value[key] = clean(value[key]);
    }
    return value;
  }
  if(Array.isArray(state.logs)) clean(state.logs);
  if(state.garden){
    if(Array.isArray(state.garden.log)) clean(state.garden.log);
    if(Array.isArray(state.garden.battleLog)) clean(state.garden.battleLog);
  }
  return changed;
}

/* ============== 倉庫 ============== */
function openInventory(){
  const list = invList().sort(function(a, b){
    const so = _subCatOrder(a) - _subCatOrder(b);
    return so !== 0 ? so : sortItemEntries(a, b);
  });
  let body = '';
  if(!list.length){
    body += '<div class="empty-hint">倉庫空空如也</div>';
  } else {
    const groups = { weapon:[], armor:[], ammo:[], consume:[], material:[], misc:[] };
    for(const it of list){
      /* rev-fix-inventory-cat: 種子／作物等類別沒有對應分組時退回 misc，
         不再對 undefined 調 push；分組計數只算真正會渲染的條目（有 def）。 */
      const g = groups[itemCat(it.id)] || groups.misc;
      g.push(it);
    }
    const names = { weapon:'武器', armor:'裝備', ammo:'彈藥', consume:'消耗品', material:'材料', misc:'其他' };
    for(const g in groups){
      const _items = groups[g].filter(function(it){ return !!it.def; });
      if(!_items.length) continue;
      const collapsed = uiCategoryCollapsed('inventory.' + g);
      body += uiCategoryHeader('inventory.' + g, names[g], _items.length);
      if(!collapsed){
        body += '<div class="ui-cards">';
        for(const it of _items){
          const ac = _armorClassWithSub(it.def);
          /* 欄位統一由 uiItemFields 產生（彈藥顯示肉傷，不再自建一套）。 */
          body += uiItemCard({
            id:it.id,rarity:it.rarity,count:it.count,
            nameHtml:escapeHtml(uiItemDisplayName(it.id, it.def)) + (ac ? ' <span class="armor-class">' + ac + '</span>' : '')
          });
        }
        body += '</div>';
      }
    }
  }
  const bd = openModal({ title: '物品倉庫', body: body });
  if(_inventoryScrollPos > 0) bd.scrollTop = _inventoryScrollPos;
  bd.onscroll = function(){ _inventoryScrollPos = bd.scrollTop; };
  uiBindCategoryHeaders(bd, openInventory);
  bd.querySelectorAll('.ui-card').forEach(function(row){
    row.onclick = function(){ openItemDetail(row.dataset.iid, row.dataset.irar, openInventory); };
  });
}

function openItemDetail(id, rarity, returnFn){
  const d = itemDef(id);
  if(!d) return;
  const ac = _armorClassWithSub(d);
  const dVal = (d.dmg != null) ? Math.round(d.dmg) : null;
  const dTxt = ammoDamageText(id,rarity);
  const isArmorDef = d.slot === 'head' || d.slot === 'face' || d.slot === 'top' || d.slot === 'pants' || d.slot === 'shoes';
  const iconBox = uiItemIconBadge(id,rarity,34,itemIcon(id,30));
  let body = '<div class="detail-title ' + rarityClass(rarity) + '">' + iconBox + ' ' + d.name + (ac ? ' <span class="armor-class">' + ac + '</span>' : '') + '</div>';

  if(d.modPart){
    body += uiStatLine('類型',({scope:'瞄具',grip:'握把',mag:'彈匣'})[d.partKind]||'配件');
    if(d.cal) body += uiStatLine('適用口徑',d.cal);
    const unlocked=!!(state.merchantShop&&state.merchantShop.unlockedParts&&state.merchantShop.unlockedParts[id]);
    body += uiStatLine('狀態',unlocked?'已在商店解鎖':'尚未解鎖',{valueStyle:unlocked?'color:#4caf50':'color:#a89a85'});
  } else if(d.cal) body += uiStatLine('口徑',d.cal);
  if(d.slot === 'throwable'){
    body += uiStatLine('破片數',d.fragments || 1);
    body += uiStatLine('每片傷害',Math.round(d.fragmentDamage || d.dmg || 0));
  } else {
    if(dTxt) body += uiStatLine('傷害',dTxt);
    else if(dVal != null) body += uiStatLine('傷害',dVal);
    if(!isArmorDef && d.penMM) body += uiStatLine('穿深',d.penMM + ' mm');
    if(d.pellets) body += uiStatLine('彈丸數',d.pellets);
    if(d.mag) body += uiStatLine('彈匣',d.mag);
    if(!isArmorDef && d.rpm) body += uiStatLine('射速',d.rpm + ' RPM');
    var _rangeMI = getDisplayStat(id, rarity, 'range');
    if(_rangeMI != null) body += uiStatLine('射程',_rangeMI + ' m');
    if(d.modes) body += uiStatLine('射擊模式',_fireModeLabel(d));
    if(d.heal) body += uiStatLine('治療',Math.round(d.heal * (RARITY_MULT[rarity] || 1)));
  }
  if(d.slot === 'melee') body += uiStatLine('每輪攻擊',getMeleeHits(d.rpm) + ' 次');
  if(d.armor != null) body += uiStatLine('護甲值',armorBreakdownText(id,rarity));
  if(d.detectableMult != null) body += uiStatLine('被發現距離',formatDetectableMult(getDisplayStat(id,rarity,'detectableMult')));
  if(!AMMO[id] && !d.modPart) body += uiStatLine('重量',getItemWeight(id,rarity).toFixed(2) + ' kg');
  if(d.explosive) body += uiStatLine('特性','爆炸群傷',{valueStyle:'color:#e05252'});
  if(d.fixed) body += uiStatLine('固定','不可卸下',{valueStyle:'color:#4a90d9'});
  /* 可堆疊物品顯示庫存；唯一裝備實例不顯示數量。 */
  var _stackable = !d.modPart && (!d.slot || d.slot === 'throwable');
  if(_stackable) body += uiStatLine('庫存',invCount(id,rarity));
  const ft = el('div', 'modal-ft');
  if(d.slot && !d.fixed) ft.innerHTML = '<button class="btn primary" id="m-equip">裝備</button>';
  openModal({ title: '物品詳情', body: body, footer: ft, onClose: function(){ if(typeof returnFn === 'function'){ returnFn(); } else { closeModal(); } } });
  const eqb = ft.querySelector('#m-equip');
  if(eqb) eqb.onclick = function(){
    const slot = d.slot;
    closeModal();
    openEquipmentCompare(slot, id, rarity, returnFn, function(){ openItemDetail(id, rarity, returnFn); });
  };
}

function openOfflineDetail(log,onReturn){
  const items = (log && log.items) || [];
  let body = '<div style="font-size:11px;color:#7a6f60;margin-bottom:8px;line-height:1.5">' + (log.html || '') + '</div>';
  if(!items.length) body += '<div class="empty-hint">無獲得物資</div>';
  else body += uiItemGroups(items,{namespace:'offline'});
  const bd = openModal({ title: '離線摘要', body: body, onClose:function(){
    if(typeof onReturn === 'function') onReturn(); else closeModal();
  }});
  uiBindItemGroups(bd,{returnFn:function(){ openOfflineDetail(log,onReturn); }});
}

/* 通用日誌的詳情能力按事件類型登記；新增類型不需修改列表與點擊流程。 */
const LOG_DETAIL_HANDLERS = {
  offline:{
    title:'點擊檢視離線摘要',
    available:function(){ return typeof openOfflineDetail === 'function'; },
    open:function(l,onReturn){ openOfflineDetail(l,onReturn); }
  },
  btr:{
    title:'點擊檢視支援報告',
    available:function(){ return typeof window._openBTRSupportDetail === 'function'; },
    open:function(l,onReturn){ window._openBTRSupportDetail(l,onReturn); }
  },
  ribbons:{
    title:'點擊檢視戰績',
    available:function(){ return !!(window.CombatFeedback && typeof window.CombatFeedback.openSession === 'function'); },
    open:function(l,onReturn){ window.CombatFeedback.openSession(l.ribbon,null,onReturn); }
  }
};
function _logDetailHandler(l){
  return (l && LOG_DETAIL_HANDLERS[l.type]) || null;
}
function _logActionable(l){
  const handler = _logDetailHandler(l);
  return !!(handler && (!handler.available || handler.available(l)));
}
function _logOpenDetail(l,onReturn){
  const handler = _logDetailHandler(l);
  if(handler && _logActionable(l)) handler.open(l,onReturn);
}
function _logTitle(l){
  const handler = _logDetailHandler(l);
  return handler ? handler.title || '' : '';
}
let _logItemNamePairs=null,_logItemNameSourceCount=-1;
function _normalizeLogItemNames(root){
  const ids=typeof ALL_ITEMS!=='undefined'?Object.keys(ALL_ITEMS):[];
  if(!_logItemNamePairs||_logItemNameSourceCount!==ids.length){
    _logItemNameSourceCount=ids.length;
    _logItemNamePairs=ids.filter(function(id){return id.includes('_')&&uiItemDisplayName(id)!==id;})
      .map(function(id){return[id,uiItemDisplayName(id)];})
      .sort(function(a,b){return b[0].length-a[0].length;});
  }
  if(!_logItemNamePairs.length)return;
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),nodes=[];
  while(walker.nextNode())if(walker.currentNode.nodeValue.includes('_'))nodes.push(walker.currentNode);
  for(const node of nodes)for(const pair of _logItemNamePairs){
    if(!node.nodeValue.includes(pair[0]))continue;
    node.nodeValue=node.nodeValue.split(pair[0]).join(pair[1]);
  }
}
/* 探索、Boss、掃蕩與後院共用同一列；舊記錄中的內部物品 ID 也只在顯示層轉名。 */
function renderLogLine(l,opts){
  opts = opts || {};
  const actionable = opts.actionable === true || _logActionable(l);
  const line = document.createElement('div');
  line.className = 'logline' + (opts.className ? ' ' + opts.className : '') + (actionable ? ' clickable' : '');
  for(const key of Object.keys(opts.data || {})) line.setAttribute('data-' + key,String(opts.data[key]));
  if(opts.title) line.title=opts.title;
  const ts = opts.showTime === false ? '' : (typeof fmtTime === 'function' ? fmtTime(l.t) : '');
  line.innerHTML = (ts ? '<span class="tm">' + ts + '</span> ' : '') + (l.html == null ? '' : l.html);
  _normalizeLogItemNames(line);
  if(actionable){
    line.title = _logTitle(l);
    line.onclick = function(event){
      if(event.target && event.target.closest && event.target.closest('.itm')) return;
      _logOpenDetail(l,opts.onReturn);
    };
  }
  return line;
}
function openLogHistory(scene){
  const scope = typeof scene === 'string' && scene ? scene : 'explore';
  const logs = state.logs.filter(function(l){ return normalizeLogEntry(l).scene === scope; }).reverse();
  const body = el('div');
  body.style.fontSize = '10px';
  if(!logs.length) body.innerHTML = uiEmptyHint('暫無記錄');
  for(const l of logs){
    const line = renderLogLine(l,{onReturn:function(){ openLogHistory(scope); }});
    body.appendChild(line);
  }
  openModal({title:'歷史記錄',body:body,full:true});
}
/* ============== 控制中心 / 偏好 ============== */

/* rev-fix-position: renderEquipZone 是唯一实现，去掉 if(typeof) 包裹 */
function _renderEquipZoneImpl(z2){
    if(!z2) return;
    /* 電台按鈕每秒倒數（只在探索頁生效） */
    if(!window._radioTickTimer){
      window._radioTickTimer = setInterval(function(){
        if(typeof currentTab === 'undefined' || currentTab !== 'explore') return;
        const _rb = document.querySelector('#zone2 #radio-btn');
        if(!_rb) return;
        if(typeof _radioGetStatus !== 'function') return;
        const _st = _radioGetStatus();
        let _txt, _cls;
        if(_st.state === 'cooldown'){ _txt = uiStaticIconHtml('radio',14) + ' ' + _st.remain + ' s'; _cls = 'radio-btn cooldown'; }
        else if(_st.state === 'empty'){ _txt = uiStaticIconHtml('radio',14) + ' 用盡'; _cls = 'radio-btn empty'; }
        else { _txt = uiStaticIconHtml('radio',14) + ' ' + _st.uses; _cls = 'radio-btn ready'; }
        _rb.innerHTML = _txt;
        _rb.className = _cls;
        _rb.setAttribute('data-state', _st.state);
      }, 1000);
    }

    const W = z2.clientWidth;
    const H = z2.clientHeight;
    if(!W || !H){
      requestAnimationFrame(function(){ _renderEquipZoneImpl(z2); });
      return;
    }

    const pad = 6;
    const availW = W - pad * 2;
    const availH = H - pad * 2;

    const cellByHeight = Math.floor((availH / 5) * 0.92);
    const cellByWidth  = Math.floor((availW / 3) * 0.98);
    const cellSize = Math.min(cellByHeight, cellByWidth);
    if(cellSize < 20) return;

    const gapX = (W - cellSize * 3) / 4;
    const gapY = (H - cellSize * 5) / 6;

    const colX = [
      gapX,
      gapX + cellSize + gapX,
      gapX + (cellSize + gapX) * 2
    ];
    const rowY = [
      gapY,
      gapY + cellSize + gapY,
      gapY + (cellSize + gapY) * 2,
      gapY + (cellSize + gapY) * 3,
      gapY + (cellSize + gapY) * 4
    ];

    const fontSize = Math.max(7, Math.floor(cellSize * 0.12));

    /* 自動遞補投擲物 */
    if(typeof ensureThrowableFromBackpack === 'function' && getThrowableCount() <= 0){
      try { ensureThrowableFromBackpack('explore'); } catch(e){}
    }
    const slotLayout = {
      head:      { col: 1, row: 0 },
      face:      { col: 1, row: 1 },
      top:       { col: 1, row: 2 },
      pants:     { col: 1, row: 3 },
      shoes:     { col: 1, row: 4 },
      backpack:  { col: 0, row: 2 },
      primary:   { col: 2, row: 0 },
      secondary: { col: 2, row: 1 },
      melee:     { col: 2, row: 2 },
      throwable: { col: 2, row: 3 }
    };

    let html = '';
    for(const key in slotLayout){
      const L = slotLayout[key];
      const x = colX[L.col];
      const y = rowY[L.row];
      let id = state.player.equipped[key];
      let def = id ? itemDef(id) : null;
      if(key === 'throwable' && id && getThrowableCount() <= 0){
        state.player.equipped.throwable = null;
        delete state.player.equippedRarity.throwable;
        state.player.throwableStock = 0;
        id = null;
        def = null;
      }
      const isFixed = def && def.fixed;
      let inner = '';
      /* 裝備區（人偶位）是「槽位」層級，不是物品詳情卡：只放圖標＋槽位名，維持原樣。 */
      if(def){
        inner = '<img class="slot-img" src="' + window.getItemIconPath(id) + assetSuffix(window.getItemIconPath(id)) + '" alt=""><div class="lbl">' + slotLabel(key) + '</div>';
      } else {
        inner = '<div class="nm">' + slotLabel(key) + '</div>';
      }
      const rar = def ? (state.player.equippedRarity[key] || '一般') : '';
      const bgStyle = def ? 'background:' + rarityBg(rar) + ';' : '';
      const style = 'left:' + x + 'px;top:' + y + 'px;width:' + cellSize + 'px;height:' + cellSize + 'px;font-size:' + fontSize + 'px;' + bgStyle;
      html += '<div class="slot ' + (def ? 'filled' : 'empty') + ' ' + (isFixed ? 'fixed' : '') + '" style="' + style + '" data-slot="' + key + '">' + inner + '</div>';
    }
    if(currentTab === 'explore'){
      const _stealth = !!(state.preferences && state.preferences.stealthMode);
      const _stealthStyle = 'left:' + colX[2] + 'px;top:' + rowY[4] + 'px;width:' + cellSize + 'px;height:' + cellSize + 'px;font-size:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;';
      const _stealthIcon = _stealth
        ? '<svg class="mode-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6l1 4c3 2 5 6 5 11 0 3-3 4-9 4s-9-1-9-4c0-5 2-9 5-11z" fill="currentColor" stroke="none"/><path d="M8 7h8" stroke="#17140f"/><path d="M10 3 7 1M14 3l3-2"/><path d="M7 12c-1 2-1 4 0 6" stroke="#17140f"/></svg>'
        : '<svg class="mode-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g transform="rotate(45 12 12)"><path d="M12 .8C14.5 4.5 15.5 9 15.2 13H8.8C8.5 9 9.5 4.5 12 .8Z" fill="currentColor" stroke="none"/><path d="M6 14h12" stroke-width="2.4"/><path d="M12 16v5" stroke-width="3.2"/><path d="M10.5 22h3" stroke-width="2.2"/></g></svg>';
      html += '<div class="radio-btn mode-slot' + (_stealth ? '' : ' on') + '" style="' + _stealthStyle + '" data-stealth-toggle="1" data-mode="' + (_stealth ? 'sweep' : 'challenge') + '" aria-pressed="' + (_stealth ? 'true' : 'false') + '">' + _stealthIcon + '<span class="mode-label" style="display:block;font-weight:600">' + (_stealth ? '拾荒' : '襲擊') + '</span></div>';
    }

    const _fmt = fmtNum;
    const statH = cellSize * 2 + gapY;
    const _statFont = Math.max(9, fontSize);
    html += '<div class="player-stat-panel" style="left:' + colX[0] + 'px;top:' + rowY[0] + 'px;width:' + cellSize + 'px;height:' + statH + 'px;font-size:' + _statFont + 'px;text-align:right;display:flex;flex-direction:column;justify-content:space-around;padding:4px 6px">'
      + '<div class="row lv-row" style="justify-content:flex-end"><b class="lv-v">Lv.' + state.player.level + '</b></div>'
      + '<div class="row" style="justify-content:flex-end"><span class="stat-pair"><span>' + uiStaticIconHtml('hp',14) + '</span><b class="hp-v">' + _fmt(state.player.hp) + '</b></span><b class="hp-m" style="color:#7a6f60">/ ' + _fmt(state.player.maxHp) + '</b></div>'
      + '<div class="row" style="justify-content:flex-end"><span class="stat-pair"><span>' + uiStaticIconHtml('armor-stat',14) + '</span><b class="ap-v">' + _fmt(state.player.armor) + '</b></span><b class="ap-m" style="color:#7a6f60">/ ' + _fmt(state.player.maxArmor) + '</b></div>'
      + '</div>';

    const wt = getTotalWeight();
    html += '<div class="weight-display" style="left:' + colX[0] + 'px;top:' + rowY[3] + 'px;width:' + cellSize + 'px;height:' + cellSize + 'px;font-size:' + Math.max(9, fontSize) + 'px">'
      + '<div>' + uiStaticIconHtml('weight',14) + ' <b style="color:' + getWeightColor(wt) + '">' + Math.round(wt) + ' kg</b></div>'
      + '<div><b id="speed-display">' + ((typeof window._calcSpeedDisplay === 'function') ? window._calcSpeedDisplay().toFixed(1) : '1.4') + ' m/s</b></div>'
      + '</div>';

    if(typeof getBuildingLv === 'function' && getBuildingLv('garage') > 0){
      if(typeof _radioEnsureInit === 'function') _radioEnsureInit();
      if(currentTab === 'combat'){
        const _mode = state.preferences.bossMode || 'challenge';
        const _label = _mode === 'challenge' ? '挑戰' : '掃蕩';
        html += '<div class="radio-btn" id="radio-btn" data-mode="' + _mode + '" style="left:' + colX[0] + 'px;top:' + rowY[4] + 'px;width:' + cellSize + 'px;height:' + cellSize + 'px;font-size:' + fontSize + 'px">' + uiStaticIconHtml('radio',14) + ' ' + _label + '</div>';
      } else {
        const _st = (typeof _radioGetStatus === 'function') ? _radioGetStatus() : { state: 'empty', uses: 0 };
        let _radioLabel = '';
        let _radioCls = '';
        if(_st.state === 'cooldown'){ _radioLabel = _st.remain + ' s'; _radioCls = 'cooldown'; }
        else if(_st.state === 'empty'){ _radioLabel = '用盡'; _radioCls = 'empty'; }
        else { _radioLabel = String(_st.uses); _radioCls = 'ready'; }
        html += '<div class="radio-btn ' + _radioCls + '" id="radio-btn" data-state="' + _st.state + '" style="left:' + colX[0] + 'px;top:' + rowY[4] + 'px;width:' + cellSize + 'px;height:' + cellSize + 'px;font-size:' + fontSize + 'px">' + uiStaticIconHtml('radio',14) + ' ' + _radioLabel + '</div>';
      }
    }

    z2.innerHTML = html;

    $$('.slot[data-slot]', z2).forEach(function(e){ e.onclick = function(){ openSlotDetail(e.dataset.slot); }; });
    const _stealthBtn = z2.querySelector('[data-stealth-toggle]');
    if(_stealthBtn){
      /* 載具支援期間按鈕禁用：不能在此時切潛行。 */
      const _veh = !!(window.BTRSupport && window.BTRSupport.active);
      _stealthBtn.classList.toggle('disabled', _veh);
      _stealthBtn.style.opacity = _veh ? '.4' : '';
      _stealthBtn.onclick = function(){
        if(window.BTRSupport && window.BTRSupport.active) return;
        if(typeof window._setStealthMode === 'function') window._setStealthMode(!state.preferences.stealthMode);
      };
    }

    const _rb = z2.querySelector('#radio-btn');
    if(_rb){
      _rb.onclick = function(){
        if(currentTab === 'combat'){
          const _cur = state.preferences.bossMode || 'challenge';
          state.preferences.bossMode = _cur === 'challenge' ? 'sweep' : 'challenge';
          save();
          renderCombat();
        } else {
          if(typeof _radioShowConfirm === 'function') _radioShowConfirm();
        }
      };
    }

    if(!window._zone2ResizeBound){
      window._zone2ResizeBound = true;
      let _resizeTimer = null;
      window.addEventListener('resize', function(){
        if(_resizeTimer) clearTimeout(_resizeTimer);
        _resizeTimer = setTimeout(function(){
          const _z2 = document.getElementById('zone2');
          if(!_z2) return;
          if(currentTab === 'explore') renderEquipZone(_z2);
          else if(currentTab === 'combat') renderCombatEquipZone(_z2);
        }, 200);
      });
    }
  };

/* 探索與 Boss 選擇頁可共用版面產生器，但更新入口必須分開。
   探索刷新只能進探索區域二；Boss 選擇頁只能由戰鬥專用入口刷新。 */
window.renderEquipZone = function(z2){
  if(typeof currentTab === 'undefined' || currentTab !== 'explore') return;
  _renderEquipZoneImpl(z2);
};
window.renderCombatEquipZone = function(z2){
  if(typeof currentTab === 'undefined' || currentTab !== 'combat') return;
  const _bossActive = (typeof battle !== 'undefined' && battle && battle.active);
  if(_bossActive) return;
  _renderEquipZoneImpl(z2);
};
