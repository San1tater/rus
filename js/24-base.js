
/* ============================================================
   24-base.js — 基地（控制中心 / 建築 / 區域 / 統計 / 偏好 / 軍械庫）
   由舊 09-base.js 重構。車場邏輯（VEHICLES / _garage* / _techNodeHtml 等）已於 19-garage.js。
   _gardenMerchantLineStatus / _openMerchantLineDetail → 22-garden-merchant.js
   _gardenLiquorRatePerHour / _openLiquorDetail → 21-garden.js
   _consumeLiquorByValue / _consumeAmmoByValue → 19-garage.js
   ============================================================ */

/* ============================================================
   熟練度顯示 + 控制中心
   ============================================================ */
function profDisplay(v){
  v = v || 0;
  if(v >= MAX_PROF_LEVEL) return 'Lv.' + MAX_PROF_LEVEL + '（最高級）';
  const capped = Math.min(MAX_PROF_LEVEL, v);
  const lv = Math.floor(capped), pct = Math.round((capped - lv) * 100);
  return 'Lv.' + lv + ' (' + pct + '%)';
}

function _bindPrefEvents(container){
  const getCtx = function(k){
    if(k === 'exp') return state.preferences.ammoExplore;
    if(k === 'cmb') return state.preferences.ammoCombat;
    if(k === 'con') return state.preferences.consume;
    if(k === 'texp') return state.preferences.throwableExplore;
    if(k === 'tcmb') return state.preferences.throwableCombat;
    return null;
  };
  for(const prefix of ['exp','texp']){
    const ctx = getCtx(prefix);
    if(!ctx) continue;
    const pri = container.querySelector('#' + prefix + '-pri');
    if(pri) pri.onchange = () => { ctx.priority = pri.value; save(); };
    const fb = container.querySelector('#' + prefix + '-fb');
    if(fb) fb.onchange = () => { ctx.fallback = fb.value; save(); };
  }
  container.addEventListener('change', function(e){
    const t = e.target;
    if(!t || !t.classList || !t.classList.contains('excl-cb')) return;
    const ctx = getCtx(t.dataset.prefix);
    if(!ctx) return;
    const r = t.dataset.r;
    if(!ctx.exclude) ctx.exclude = [];
    const idx = ctx.exclude.indexOf(r);
    if(t.checked){ if(idx < 0) ctx.exclude.push(r); }
    else { if(idx >= 0) ctx.exclude.splice(idx, 1); }
    const label = t.closest('label');
    if(label){
      if(t.checked){ label.style.borderColor = '#e05252'; label.style.background = '#3a1a1a'; label.style.color = '#e05252'; }
      else { label.style.borderColor = '#3a2f25'; label.style.background = '#241d16'; label.style.color = '#a89a85'; }
    }
    save();
  });
  container.addEventListener('click', function(e){
    const t = e.target;
    if(!t) return;
    if(t.tagName === 'INPUT') return;
    const label = t.closest ? t.closest('.excl-label') : null;
    if(!label) return;
    e.preventDefault();
    const cb = label.querySelector('.excl-cb');
    if(!cb) return;
    cb.checked = !cb.checked;
    cb.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function skillNodeHTML(id){
  const def = SKILL_DEFS[id];
  const researched = isResearched(id), effective = isEffective(id), available = canResearch(id);
  const excluded = !effective && (def.excludes || []).some(function(sid){ return isEffective(sid); });
  const stateClass = effective ? 'unlocked' : (available ? 'available' : 'locked');
  const covered = researched && !effective;
  const actionable = effective || available || (researched && canRefund(id));
  const stateText = effective ? '生效中' : (covered ? '已被覆蓋' : (excluded ? '路線互斥' : (available ? '可研發' : '不可研發')));
  return '<div class="skill-node ' + stateClass + (skillCost(id) === 0 ? ' default' : '') + '" data-skill-node="' + id + '" role="button" tabindex="' + (actionable ? '0' : '-1') + '" aria-disabled="' + (!actionable) + '" aria-label="' + def.name + '，' + stateText + '，長按檢視詳情">'
    + '<div class="skill-node-main"><img class="skill-node-icon" src="icons/skills/' + def.icon + '" alt="">'
    + '<div class="skill-node-name">' + def.name + '</div>'
    + '</div></div>';
}

function openSkillDetail(id){
  const def = SKILL_DEFS[id];
  if(!def) return;
  openModal({ title:def.name, body:'<div class="skill-detail-body"><div class="skill-detail-text">' + def.detail + '</div></div>' });
}

function _bindSkillNode(node, page){
  const id = node.getAttribute('data-skill-node');
  let timer = null, startX = 0, startY = 0, longPressed = false;
  const clearTimer = function(){ if(timer){ clearTimeout(timer); timer = null; } };
  const activate = function(){
    if(node._suppressClickUntil && performance.now() < node._suppressClickUntil) return;
    const changed = isResearched(id) ? refundSkill(id) : unlockSkill(id);
    if(changed) _renderControlCenterPage(page);
  };
  node.onclick = activate;
  node.onpointerdown = function(e){
    if(e.button !== undefined && e.button !== 0) return;
    clearTimer(); longPressed = false; startX = e.clientX; startY = e.clientY;
    try { node.setPointerCapture(e.pointerId); } catch(err){}
    timer = setTimeout(function(){
      timer = null; longPressed = true;
    }, 480);
  };
  node.onpointermove = function(e){
    if(!timer) return;
    if(Math.hypot(e.clientX - startX, e.clientY - startY) > 9) clearTimer();
  };
  node.onpointerup = function(e){
    clearTimer();
    if(longPressed){
      node._suppressClickUntil = performance.now() + 500;
      e.preventDefault();
      setTimeout(function(){ openSkillDetail(id); }, 0);
    }
  };
  node.onpointercancel = clearTimer;
  node.onlostpointercapture = clearTimer;
  node.oncontextmenu = function(e){ e.preventDefault(); };
  node.onkeydown = function(e){
    if(e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault(); activate();
  };
}

function _skillTierOf(id){ return skillTier(id); }

let _skillActiveGroup = 'shooting';

function skillGroupTreeHTML(group){
  const tiers = {};
  for(const id in SKILL_DEFS){
    if(SKILL_DEFS[id].group !== group) continue;
    const tier = _skillTierOf(id);
    if(!tiers[tier]) tiers[tier] = [];
    tiers[tier].push(id);
  }
  let html = '<div class="skill-tech-track" data-group="' + group + '">';
  for(const tier of Object.keys(tiers).sort(function(a,b){ return Number(a) - Number(b); })){
    const ids = tiers[tier];
    html += '<div class="skill-tier-row" data-tier="' + tier + '">';
    for(const id of ids) html += '<div class="skill-tier-node">' + skillNodeHTML(id) + '</div>';
    html += '</div>';
  }
  return html + '</div>';
}

function skillTreeHTML(){
  if(!SKILL_GROUPS[_skillActiveGroup]) _skillActiveGroup = Object.keys(SKILL_GROUPS)[0];
  let html = '<div class="st-section skill-tech"><div class="skill-category-nav" role="tablist">';
  for(const group in SKILL_GROUPS){
    const active = group === _skillActiveGroup;
    html += '<div class="skill-category-tab ' + (active ? 'active' : '') + '" data-skill-group="' + group + '" role="tab" tabindex="0" aria-selected="' + active + '">' + SKILL_GROUPS[group] + '</div>';
  }
  return html + '</div>' + skillGroupTreeHTML(_skillActiveGroup) + '</div>';
}

function _proficiencyTile(label, value){
  const raw = value || 0, capped = Math.min(raw, MAX_PROF_LEVEL);
  const lv = Math.floor(capped), pct = capped >= MAX_PROF_LEVEL ? 100 : Math.round((capped - lv) * 100);
  const level = capped >= MAX_PROF_LEVEL ? 'MAX' : ('Lv.' + lv);
  return '<div class="prof-tile"><div class="prof-tile-head"><span>' + label + '</span><b>' + level + '</b></div>'
    + '<div class="prof-bar"><i style="width:' + pct + '%"></i></div></div>';
}

function _proficiencyGroup(title, items){
  const rows = Math.ceil(items.length / 3);
  let html = '<div class="cc-prof-group" style="--prof-rows:' + rows + '"><div class="cc-prof-title">' + title + '</div><div class="cc-prof-grid">';
  for(const item of items) html += _proficiencyTile(item[0], item[1]);
  return html + '</div></div>';
}

function getControlCenterBody(){
  const p = state.proficiency;
  let html = skillTreeHTML() + '<div class="cc-proficiency">';
  html += _proficiencyGroup('欄位熟練度', [
    ['主武器',p.primary],['副武器',p.secondary],['近戰武器',p.melee],['投擲物',p.throwable]
  ]);
  const types = ['突擊步槍','機槍','衝鋒槍','狙擊槍','手槍','霰彈槍','刀','手榴彈'];
  html += _proficiencyGroup('武器熟練度', types.map(function(t){ return [t,p[t]]; }));
  html += _proficiencyGroup('其他熟練度', [['物品製造',p.craft],['物品拆解',p.salvage],['物品掉落',p.drop]]);
  return html + '</div>';
}

function _layoutSkillTree(page){
  const track = page.querySelector('.skill-tech-track');
  if(!track || !(track.clientWidth > 0)) return;
  const width = track.clientWidth;
  const size = parseFloat(getComputedStyle(track).getPropertyValue('--skill-size')) || 72;
  const minGap = (size + 8) / width * 100;
  const minCenter = size / (2 * width) * 100, maxCenter = 100 - minCenter;
  const rows = Array.from(track.querySelectorAll('.skill-tier-row'));
  const bypassEdges = [], children = {};
  for(const row of rows){
    const childTier = Number(row.dataset.tier);
    for(const holder of row.querySelectorAll('.skill-tier-node')){
      const id = holder.querySelector('[data-skill-node]').getAttribute('data-skill-node');
      const def = SKILL_DEFS[id], parents = def.chain ? [def.chain] : (def.requires || []).concat(def.requiresAny || []);
      for(const parentId of parents){
        const parent = track.querySelector('[data-skill-node="' + parentId + '"]'), parentRow = parent && parent.closest('.skill-tier-row');
        if(!parentRow) continue;
        const parentTier = Number(parentRow.dataset.tier);
        if(childTier > parentTier + 1) bypassEdges.push({ parentId:parentId, parentTier:parentTier, childTier:childTier });
        if(childTier === parentTier + 1){
          if(!children[parentId]) children[parentId] = [];
          children[parentId].push(id);
        }
      }
    }
  }
  const weightMemo = {};
  function branchWeight(id){
    if(weightMemo[id] != null) return weightMemo[id];
    let total = 0;
    for(const child of children[id] || []) total += branchWeight(child);
    weightMemo[id] = Math.max(1, total);
    return weightMemo[id];
  }
  for(const row of rows){
    const nodes = Array.from(row.querySelectorAll('.skill-tier-node'));
    const tier = Number(row.dataset.tier);
    const items = nodes.map(function(el, index){
      const id = el.querySelector('[data-skill-node]').getAttribute('data-skill-node');
      let x, left, right;
      if(tier === 1){
        left = index / nodes.length * 100; right = (index + 1) / nodes.length * 100;
        x = (left + right) / 2;
      } else {
        const def = SKILL_DEFS[id], parents = def.chain ? [def.chain] : (def.requires || []).concat(def.requiresAny || []);
        const parentInfo = parents.map(function(parentId){
          const p = track.querySelector('[data-skill-node="' + parentId + '"]'), holder = p && p.closest('.skill-tier-node');
          const row = p && p.closest('.skill-tier-row');
          if(!holder || !row || typeof holder._treeX !== 'number') return null;
          return { x:holder._treeX, left:holder._treeL == null ? holder._treeX : holder._treeL,
            right:holder._treeR == null ? holder._treeX : holder._treeR, tier:Number(row.dataset.tier) };
        }).filter(function(p){ return p !== null; });
        const bypassXs = parentInfo.filter(function(p){ return p.tier < tier - 1; }).map(function(p){ return p.x; });
        if(parents.length === 1 && parentInfo.length){
          const siblings = children[parents[0]] || [id], total = siblings.reduce(function(s,child){ return s + branchWeight(child); },0);
          const index = Math.max(0, siblings.indexOf(id)), before = siblings.slice(0,index).reduce(function(s,child){ return s + branchWeight(child); },0), weight = branchWeight(id);
          /* 同一父級的兄弟按後置數量分配空間，避免碰撞回推把主鏈推歪。 */
          if(siblings.length === 1){
            left = parentInfo[0].x; right = parentInfo[0].x; x = parentInfo[0].x;
          } else {
            left = parentInfo[0].left + (parentInfo[0].right - parentInfo[0].left) * before / total;
            right = parentInfo[0].left + (parentInfo[0].right - parentInfo[0].left) * (before + weight) / total;
            x = (left + right) / 2;
          }
        } else {
          x = parentInfo.length ? parentInfo.reduce(function(s,p){ return s + p.x; },0) / parentInfo.length : width / 2;
          left = parentInfo.length ? Math.min.apply(null,parentInfo.map(function(p){ return p.left; })) : x;
          right = parentInfo.length ? Math.max.apply(null,parentInfo.map(function(p){ return p.right; })) : x;
        }
        /* 有跨級父級時以它作為直線通道；相鄰的被讓位分支再用一次折線匯入。 */
        if(bypassXs.length) x = bypassXs.reduce(function(a,b){ return a+b; },0) / bypassXs.length;
      }
      return { el:el, x:x, left:left, right:right };
    });
    items.sort(function(a,b){ return a.x - b.x; });
    for(const item of items) item.x = Math.max(minCenter, Math.min(maxCenter, item.x));
    for(let i = 1; i < items.length; i++) items[i].x = Math.max(items[i].x, items[i-1].x + minGap);
    if(items.length && items[items.length-1].x > maxCenter){
      items[items.length-1].x = maxCenter;
      for(let i = items.length - 2; i >= 0; i--) items[i].x = Math.min(items[i].x, items[i+1].x - minGap);
    }
    /* 跨級線經過的中間層主動讓位；一級根節點與匯接點不被迫跟著偏移。 */
    for(const item of items){
      for(const edge of bypassEdges){
        if(edge.parentTier >= tier || edge.childTier <= tier) continue;
        const parent = track.querySelector('[data-skill-node="' + edge.parentId + '"]'), holder = parent && parent.closest('.skill-tier-node');
        if(!holder || typeof holder._treeX !== 'number') continue;
        const px = holder._treeX;
        if(Math.abs(item.x - px) >= minGap) continue;
        if(item.x >= px && px + minGap <= maxCenter) item.x = px + minGap;
        else if(item.x < px && px - minGap >= minCenter) item.x = px - minGap;
        else if(px + minGap <= maxCenter) item.x = px + minGap;
        else if(px - minGap >= minCenter) item.x = px - minGap;
      }
    }
    items.sort(function(a,b){ return a.x - b.x; });
    for(let i = 1; i < items.length; i++) items[i].x = Math.max(items[i].x, items[i-1].x + minGap);
    if(items.length && items[items.length-1].x > maxCenter){
      items[items.length-1].x = maxCenter;
      for(let i = items.length - 2; i >= 0; i--) items[i].x = Math.min(items[i].x, items[i+1].x - minGap);
    }
    for(const item of items){
      item.el._treeX = item.x;
      item.el._treeL = item.left;
      item.el._treeR = item.right;
      item.el.style.left = item.x + '%';
    }
  }
}

function _drawSkillTreeLinks(page){
  const track = page.querySelector('.skill-tech-track');
  if(!track) return;
  _layoutSkillTree(page);
  const old = track.querySelector('.skill-tree-links');
  if(old) old.remove();
  const nodes = Array.from(track.querySelectorAll('.skill-tier-node [data-skill-node]'));
  if(!nodes.length) return;
  const rect = track.getBoundingClientRect();
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class','skill-tree-links');
  svg.setAttribute('viewBox','0 0 ' + rect.width + ' ' + rect.height);
  const color = getComputedStyle(track).getPropertyValue('--branch').trim() || '#8a5f18';
  for(const node of nodes){
    const def = SKILL_DEFS[node.getAttribute('data-skill-node')];
    const target = node.getBoundingClientRect();
    const parents = def.chain ? [def.chain] : (def.requires || []).concat(def.requiresAny || []);
    for(const parentId of parents){
      const parent = track.querySelector('[data-skill-node="' + parentId + '"]');
      if(!parent) continue;
      const source = parent.getBoundingClientRect();
      const inactive = parent.classList.contains('locked') || node.classList.contains('locked');
      const linkColor = inactive ? '#3a2f25' : color;
      const x1 = source.left + source.width / 2 - rect.left;
      const y1 = source.bottom - rect.top;
      const x2 = target.left + target.width / 2 - rect.left;
      const y2 = target.top - rect.top;
      let midY = y1 + (y2 - y1) / 2;
      const nodeTier = Number(node.closest('.skill-tier-row').dataset.tier);
      const parentTier = Number(parent.closest('.skill-tier-row').dataset.tier);
      if(nodeTier > parentTier + 1){
        /* 跨級線先在父級後的層間空隙轉折，不穿過中間層節點。 */
        const nextRow = track.querySelector('.skill-tier-row[data-tier="' + (parentTier + 1) + '"]');
        if(nextRow){
          const nextTop = nextRow.getBoundingClientRect().top - rect.top;
          midY = y1 + Math.max(4, (nextTop - y1) / 2);
        }
      }
      const path = document.createElementNS('http://www.w3.org/2000/svg','path');
      path.setAttribute('d','M ' + x1 + ' ' + y1 + ' V ' + midY + ' H ' + x2 + ' V ' + y2);
      path.setAttribute('fill','none');
      path.setAttribute('stroke',linkColor);
      path.setAttribute('stroke-width','2');
      path.dataset.from = parentId;
      path.dataset.to = node.getAttribute('data-skill-node');
      path.dataset.x1 = x1; path.dataset.y1 = y1;
      path.dataset.x2 = x2; path.dataset.y2 = y2;
      /* 平行父線可在共同後置上方共用末段；失效線先畫，避免灰線蓋住有效線。 */
      if(inactive) svg.insertBefore(path, svg.firstChild);
      else svg.appendChild(path);
    }
  }
  track.appendChild(svg);
}

function _mountSkillTreeLinks(page){
  if(page._skillLinkObserver){ page._skillLinkObserver.disconnect(); page._skillLinkObserver = null; }
  _drawSkillTreeLinks(page);
  const track = page.querySelector('.skill-tech-track');
  if(track && typeof ResizeObserver !== 'undefined'){
    const observer = new ResizeObserver(function(){ _drawSkillTreeLinks(page); });
    observer.observe(track);
    page._skillLinkObserver = observer;
  }
}

function _renderControlCenterPage(page){
  const previous = document.getElementById('cc-body-scroll');
  const scrollTop = previous ? previous.scrollTop : 0;
  let html = '<div class="st-header"><div class="st-title">控制中心</div>'
    + '<div class="st-veh"><span class="skill-points">可用技能點：<b>' + getSkillPoints() + '</b></span>'
    + '<div class="st-x" id="cc-close">✕</div></div></div>'
    + '<div class="st-body" id="cc-body-scroll">' + getControlCenterBody() + '</div>';
  page.innerHTML = html;
  const next = document.getElementById('cc-body-scroll');
  if(next) next.scrollTop = scrollTop;
  page.querySelector('#cc-close').onclick = closeControlCenter;
  page.querySelectorAll('[data-skill-group]').forEach(function(tab){
    const activate = function(){
      _skillActiveGroup = tab.getAttribute('data-skill-group');
      _renderControlCenterPage(page);
      const body = document.getElementById('cc-body-scroll');
      if(body) body.scrollTop = 0;
    };
    tab.onclick = activate;
    tab.onkeydown = function(e){
      if(e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault(); activate();
    };
  });
  page.querySelectorAll('[data-skill-node]').forEach(function(node){ _bindSkillNode(node, page); });
  _mountSkillTreeLinks(page);
}

function openControlCenter(){
  if(typeof _stEnsureStyles === 'function') _stEnsureStyles();
  let page = document.getElementById('skill-page');
  if(!page){
    page = document.createElement('div');
    page.id = 'skill-page';
    (document.getElementById('content') || document.body).appendChild(page);
  }
  _renderControlCenterPage(page);
  page.classList.add('on');
}

function closeControlCenter(){
  const page = document.getElementById('skill-page');
  if(page){
    page.classList.remove('on');
    if(page._skillLinkObserver){ page._skillLinkObserver.disconnect(); page._skillLinkObserver = null; }
  }
  if(typeof renderBase === 'function' && typeof currentTab !== 'undefined' && currentTab === 'base') renderBase();
}

function openPreference(){
  const p = state.preferences;
  let body = '';
  body += rarityPolicyBlockHTML('exp', '🎯 探索模式彈藥', p.ammoExplore, true);
  body += rarityPolicyBlockHTML('texp', '💣 探索模式手雷', p.throwableExplore, true);
  const bd = openModal({title:'偏好設定', body});
  _bindPrefEvents(bd);
}

/* ============================================================
   軍械庫
   ============================================================ */
function _getArmoryProduction(){
  const armoryLv = getBuildingLv('armory');
  if(armoryLv <= 0) return null;
  const genLv = getBuildingLv('generator');
  const genMult = 1 + genLv * 0.2;
  const intervalMs = 3 * 60 * 1000 / genMult;
  let targetRarity = '一般';
  if(armoryLv <= 10) targetRarity = '破舊';
  else if(armoryLv <= 20) targetRarity = '一般';
  else if(armoryLv <= 35) targetRarity = '庫存';
  else targetRarity = '精品';
  const _targetIdx = RARITY_ORDER.indexOf(targetRarity);
  const pw = equippedWeapon('primary');
  const sw = equippedWeapon('secondary');
  const cals = [];
  if(pw && pw.def.cal) cals.push(pw.def.cal);
  if(sw && sw.def.cal && (!pw || sw.def.cal !== pw.def.cal)) cals.push(sw.def.cal);
  if(!cals.length) cals.push('9x19');
  const cntMult = Math.max(1, Math.ceil(armoryLv / 8));
  const items = [];
  for(const cal of cals){
    const ammos = Object.keys(AMMO).filter(function(k){ return AMMO[k].cal === cal; });
    if(!ammos.length) continue;
    const _cands = [];
    let _minDiff = 999;
    for(const a of ammos){
      const aIdx = RARITY_ORDER.indexOf(AMMO[a].rarity);
      if(aIdx < 0) continue;
      const d = Math.abs(aIdx - _targetIdx);
      if(d < _minDiff){ _minDiff = d; _cands.length = 0; _cands.push(a); }
      else if(d === _minDiff){ _cands.push(a); }
    }
    if(_cands.length){
      const chosen = _cands[0];
      const perPeriodMin = 3 * cntMult;
      const perPeriodMax = 6 * cntMult;
      const perHourMin = Math.round(3600000 / intervalMs * perPeriodMin);
      const perHourMax = Math.round(3600000 / intervalMs * perPeriodMax);
      items.push({
        cal: cal,
        ammoId: chosen,
        name: AMMO[chosen].name,
        rarity: targetRarity, /* 展示與實際入庫一致：稀有度跟建築等級走 */
        perPeriodMin: perPeriodMin,
        perPeriodMax: perPeriodMax,
        perHourMin: perHourMin,
        perHourMax: perHourMax,
        intervalSec: Math.round(intervalMs / 1000)
      });
    }
  }
  return { armoryLv: armoryLv, targetRarity: targetRarity, items: items };
}

function openArmoryInfo(){
  const p = _getArmoryProduction();
  if(!p){ return; }
  let body = '';
  body += '<div class="detail-sub">Lv.' + p.armoryLv + ' · 目標稀有度：' + p.targetRarity + '</div>';
  body += '<div class="divider"></div>';
  if(!p.items.length){
    body += uiEmptyHint('無可用彈藥（檢查主副武器口徑）');
  } else {
    for(const it of p.items){
      body += uiItemRow({
        id:it.ammoId,rarity:it.rarity,name:it.name,clickable:false,style:'cursor:default',
        sub:'每 ' + it.intervalSec + ' s：' + it.perPeriodMin + '～' + it.perPeriodMax + ' 發',
        extraHtml:'<div class="sub">' + it.perHourMin + '～' + it.perHourMax + ' 發/h</div>'
      });
    }
  }
  const ft = document.createElement('div');
  ft.className = 'modal-ft';
  ft.innerHTML = '';
  openModal({ title: '軍械庫生產', body: body, footer: ft });
}

function _getArmorySummary(){
  const p = _getArmoryProduction();
  if(!p) return null;
  if(!p.items.length) return { text: '無彈藥', hasItems: false };
  let total = 0;
  let mn = 0, mx = 0;
  for(const it of p.items){
    total++;
    mn += it.perHourMin;
    mx += it.perHourMax;
  }
  const avgMid = Math.round((mn + mx) / 2 / Math.max(1, total));
  return { text:'約 ' + avgMid + '/h',hasItems:true };
}

/* ============================================================
   基地統計
   ============================================================ */
function _gardenSoilFoodPerHour(){
  const plots = _gardenGetPlots();
  let ratePerHour = 0;
  let planted = 0;
  for(const p of plots){
    if(!p || !_isSoilType(p.type) || !p.crop) continue;
    planted++;
    const seed = SEEDS[p.crop.seedId];
    if(!seed) continue;
    const mult = RARITY_MULT[p.crop.rarity] || 1;
    const yieldPerCycle = seed.baseYield * mult;
    const foodPerCycle = yieldPerCycle * cropFoodValue(seed.cropId, p.crop.rarity);
    const growMs = seed.growMs || 1;
    ratePerHour += foodPerCycle * 3600000 / growMs;
  }
  return { ratePerHour: ratePerHour, planted: planted };
}

function renderBaseStats(){
  const rows = [];
  const genLv = getBuildingLv('generator');
  const genMult = 1 + genLv * 0.2;
  const radioLv = getBuildingLv('radio');
  if(radioLv > 0){
    const mh = Math.round(12 * genMult * 5.5 * radioLv);
    rows.push({ key: 'radio', label: '無線電', value: '+' + mh + '/h' });
  }
  const armoryLv = getBuildingLv('armory');
  if(armoryLv > 0){
    const sum = _getArmorySummary();
    rows.push({ key: 'armory', label: '軍械庫', value: sum ? sum.text : '—' });
  }
  const g = _gardenMerchantInit();
  const m = g.merchant;
  const _totalFoodConsume = (typeof _gardenFoodConsumePerHour === 'function') ? _gardenFoodConsumePerHour() : 0;
  const _foodProd = m.foodLv > 0 ? MERCHANT_FOOD_TABLE[m.foodLv].cropValue * 12 : 0;
  if(_foodProd > 0 || _totalFoodConsume > 0){
    const net = _foodProd - _totalFoodConsume;
    const st = _gardenMerchantLineStatus('food');
    rows.push({ key: 'food', label: '食物', value: (net >= 0 ? '+' : '') + net + '/h', paused: st && st.paused });
  }
  if(m.seedLv > 0){
    const st = _gardenMerchantLineStatus('seed');
    rows.push({ key: 'seed', label: '種子', value: '+' + (MERCHANT_SEED_TABLE[m.seedLv].count * 12) + '/h', paused: st && st.paused });
  }
  if(m.throwLv > 0){
    const st = _gardenMerchantLineStatus('throw');
    const _tRow = MERCHANT_THROW_TABLE[m.throwLv];
    const _tVal = _tRow.legend ? ('+' + (_tRow.count * 12) + ' 傳奇/h') : ('+' + (_tRow.count * 12) + '/h');
    rows.push({ key: 'throw', label: '投擲', value: _tVal, paused: st && st.paused });
  }
  if(m.ammoLv > 0){
    const st = _gardenMerchantLineStatus('ammo');
    const _aRow = MERCHANT_AMMO_TABLE[m.ammoLv];
    rows.push({ key: 'ammo', label: '傳奇彈藥', value: '+' + (_aRow.count * 12) + '/h', paused: st && st.paused });
  }
  const soil = _gardenSoilFoodPerHour();
  if(soil.planted > 0){
    rows.push({ key: 'soil', label: '田地', value: '+' + Math.round(soil.ratePerHour) + '/h' });
  }
  if(typeof _gardenLiquorRatePerHour === 'function'){
    const _liquorRate = Math.round(_gardenLiquorRatePerHour());
    if(_liquorRate > 0){
      rows.push({ key: 'liquor', label: '\u79C1\u9152', value: '+' + _liquorRate + '/h' });
    }
  }
  if(!rows.length){
    return '<div class="empty-hint">尚無生產活動</div>';
  }
  let html = '';
  for(const r of rows){
    html += '<div class="stat-row" data-stat-key="' + r.key + '">';
    html += '<span class="stat-label">' + r.label + '</span>';
    html += '<span class="stat-value">' + r.value + '</span>';
    html += '<span class="stat-status">' + (r.paused ? '暫停' : '') + '</span>';
    html += '</div>';
  }
  return html;
}

function _rebindStatsClick(container){
  if(!container) return;
  const rows = container.querySelectorAll('.stat-row[data-stat-key]');
  Array.from(rows).forEach(function(el, i){
      el.onclick = function(){ openStatsDetail(el.getAttribute('data-stat-key')); };
    });
}

function openStatsDetail(key){
  if(key === 'armory'){ openArmoryInfo(); return; }
  if(key === 'radio'){ _openRadioDetail(); return; }
  if(key === 'food' || key === 'seed' || key === 'throw' || key === 'ammo'){ _openMerchantLineDetail(key); return; }
  if(key === 'soil'){ _openSoilDetail(); return; }
  if(key === 'liquor'){ _openLiquorDetail(); return; }
}

function _openRadioDetail(){
  const lv = getBuildingLv('radio');
  if(lv <= 0){ return; }
  const genLv = getBuildingLv('generator');
  const genMult = 1 + genLv * 0.2;
  const intervalMs = 5 * 60 * 1000 / genMult;
  const perHour = Math.round(3600000 / intervalMs);
  let body = '';
  body += '<div class="detail-sub">Lv.' + lv + '</div>';
  body += '<div class="divider"></div>';
  body += uiStatLine('週期',Math.round(intervalMs / 1000) + ' s');
  body += uiStatLine('產出','隨機材料 ×' + fmtNum(3 * lv) + '～' + fmtNum(8 * lv) + '（' + fmtNum(perHour) + ' 次/h）');
  body += '<div class="divider"></div>';
  body += '<div style="font-size:11px;color:#7a6f60">可能產出：木材、金屬、螺絲、布料、齒輪、電子零件</div>';
  const ft = document.createElement('div');
  ft.className = 'modal-ft';
  ft.innerHTML = '';
  openModal({ title: '無線電', body: body, footer: ft });
}

function _openSoilDetail(){
  const plots = _gardenGetPlots();
  const list = [];
  const now = Date.now();
  for(let i = 0; i < plots.length; i++){
    const p = plots[i];
    if(!p || !_isSoilType(p.type) || !p.crop) continue;
    const seed = SEEDS[p.crop.seedId];
    if(!seed) continue;
    const mult = RARITY_MULT[p.crop.rarity] || 1;
    const yieldPerCycle = seed.baseYield * mult;
    const foodPerCycle = yieldPerCycle * cropFoodValue(seed.cropId, p.crop.rarity);
    const growMs = seed.growMs || 1;
    const ratePerHour = foodPerCycle * 3600000 / growMs;
    const remainMs = Math.max(0, p.crop.matureAt - now);
    list.push({
      idx: i,
      seedId: p.crop.seedId,
      seedName: seed.name,
      rarity: p.crop.rarity,
      cropName: (CROPS[seed.cropId] || {}).name || '',
      ratePerHour: Math.round(ratePerHour),
      remainSec: Math.ceil(remainMs / 1000)
    });
  }
  let body = '';
  body += '<div class="detail-sub">共 ' + list.length + ' 塊種植中</div>';
  body += '<div class="divider"></div>';
  for(const it of list){
    body += '<div style="padding:6px 0;border-bottom:1px dashed #2a231c">';
    body += '<div class="' + rarityClass(it.rarity) + '" style="font-size:12px;font-weight:bold;display:flex;align-items:center;gap:6px">' + uiItemIconBadge(it.seedId,it.rarity,24) + '<span>' + it.seedName + '</span></div>';
    body += '<div style="font-size:10px;color:#a89a85;margin-top:2px">產出 ' + it.cropName + ' · +' + it.ratePerHour + '/h · 剩餘 ' + it.remainSec + ' s</div>';
    body += '</div>';
  }
  const ft = document.createElement('div');
  ft.className = 'modal-ft';
  ft.innerHTML = '';
  openModal({ title: '田地', body: body, footer: ft });
}

function _bindBaseSwipe(z2){
  if(!z2) return;
  if(z2._baseSwipeAbort) z2._baseSwipeAbort.abort();
  z2._baseSwipeAbort = new AbortController();
  const sig = z2._baseSwipeAbort.signal;
  const TABS = ['stats', 'room'];
  let sx = 0, sy = 0, active = false;
  z2.addEventListener('touchstart', function(e){
    if(!e.touches || e.touches.length !== 1){ active = false; return; }
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
    active = true;
  }, {passive: true, signal: sig});
  z2.addEventListener('touchcancel', function(){
    active = false;
  }, {signal: sig});
  z2.addEventListener('touchend', function(e){
    if(!active) return;
    active = false;
    if(!e.changedTouches || !e.changedTouches[0]) return;
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    if(Math.abs(dx) < 50) return;
    if(Math.abs(dy) > Math.abs(dx) * 0.6) return;
    const cur = z2.querySelector('.subnav-tab.on');
    if(!cur) return;
    const curIdx = TABS.indexOf(cur.dataset.tab);
    if(curIdx < 0) return;
    const nextIdx = dx < 0 ? curIdx + 1 : curIdx - 1;
    if(nextIdx < 0 || nextIdx >= TABS.length) return;
    const target = z2.querySelector('.subnav-tab[data-tab="' + TABS[nextIdx] + '"]');
    if(target) target.click();
  }, {passive: true, signal: sig});
}

/* ============================================================
   基地主渲染
   ============================================================ */
function renderBase(){
  if(typeof preloadStaticAssets === 'function') preloadStaticAssets('base');
  const z1=$('#zone1'),z2=$('#zone2'),z3=$('#zone3');
  let html='<div class="build-grid">';
  for(let i=0;i<12;i++){
    const slot=state.base.slots[i];
    if(i===0)html+='<div class="cell core" data-i="'+i+'"><div class="cico">'+buildingIcon('control')+'</div><div class="cnm">控制中心</div></div>';
    else if(i===1){const _mlv=(state.merchantShop&&state.merchantShop.lv)||1;html+='<div class="cell built merchant-cell" data-i="'+i+'"><div class="cico">'+buildingIcon('merchant')+'</div><div class="cnm">商人</div><div class="clv">Lv.'+_mlv+'</div></div>';}
    else if(slot){const b=BUILDINGS[slot.id]||{name:'未知'};html+='<div class="cell built" data-i="'+i+'"><div class="cico">'+buildingIcon(slot.id)+'</div><div class="cnm">'+b.name+'</div><div class="clv">Lv.'+slot.lv+'</div></div>';}
    else html+='<div class="cell" data-i="'+i+'"><div class="cico">＋</div><div class="cnm">空地</div></div>';
  }
  html+='</div>';z1.innerHTML=html;
  $$('.cell',z1).forEach(c=>{c.onclick=()=>onBuildCell(parseInt(c.dataset.i));});
  z2.innerHTML=
    '<div class="subnav">' +
      '<div class="subnav-tab on" data-tab="stats">📊 統計</div>' +
      '<div class="subnav-tab" data-tab="room">🚪 房間</div>' +
    '</div>' +
    '<div class="subnav-body" id="subnav-body">' +
      renderBaseStats() +
    '</div>';
  $$('.subnav-tab',z2).forEach(tab=>{
    tab.onclick=()=>{
      const _tid=tab.dataset.tab;
      if(_tid==='stats'){
        $$('.subnav-tab',z2).forEach(x=>x.classList.toggle('on',x===tab));
        const _b=$('#subnav-body');
        if(_b){ _b.innerHTML=renderBaseStats(); _rebindStatsClick(_b); }
      } else if(_tid==='room'){
        // room tab 未實現，點擊無反應
      }
    };
  });

  _bindBaseSwipe(z2);

  renderRegionArea(z3);

  if(!window._baseStatsTimer){
    window._baseStatsTimer = setInterval(function(){
      if(currentTab !== 'base') return;
      const _b = document.getElementById('subnav-body');
      if(!_b) return;
      const _activeTab = document.querySelector('.subnav-tab.on');
      if(!_activeTab || _activeTab.dataset.tab !== 'stats') return;
      _b.innerHTML = renderBaseStats();
      _rebindStatsClick(_b);
    }, 1500);
  }
}

let _regionScrollPos=0;

function getSelectedRegionTier(baseName){
  for(const id of state.preferences.regions){
    if(id===baseName)return 1;
    if(id===baseName+'II')return 2;
  }
  return 0;
}

function setRegionTier(baseName,tier){
  state.preferences.regions=state.preferences.regions.filter(id=>id!==baseName&&id!==baseName+'II');
  if(tier===1)state.preferences.regions.push(baseName);
  else if(tier===2)state.preferences.regions.push(baseName+'II');
}

function ensureAtLeastOneRegion(){
  if(state.preferences.regions.length>0)return;
  for(const k in REGIONS){
    if(!REGIONS[k].needUnlock||state.unlockedRegions.includes(k)){state.preferences.regions.push(k);return;}
  }
  state.preferences.regions.push('廢棄工廠');
}

function renderRegionArea(z3){
  const _ra=z3.querySelector('.region-area');
  if(_ra) _regionScrollPos=_ra.scrollTop;
  ensureAtLeastOneRegion();
  let html='<div class="z3-head"><div class="z3-title">🗺️ 探索區域</div></div>' +
    '<div class="region-area">';
  const _baseKeys=['廢棄工廠','廢棄實驗室','郊區公路','輻射沼澤','廢土核心'];
  for(const baseName of _baseKeys){
    const r1=REGIONS[baseName];
    if(!r1)continue;
    if(r1.needUnlock && !state.unlockedRegions.includes(baseName)){
      html+='<div class="reg-item locked" style="opacity:.45;cursor:not-allowed"><div class="ri"><div class="rn">🔒 '+r1.name+'</div><div class="rd" style="color:#e05252">'+(r1.unlockHint||'未解鎖')+'</div></div></div>';
      continue;
    }
    const iiName=baseName+'II';
    const r2=REGIONS[iiName];
    const t2Exists=!!r2;
    const t2Unlocked=t2Exists&&(!r2.needUnlock||state.unlockedRegions.includes(iiName));
    const selTier=getSelectedRegionTier(baseName);
    html+='<div class="reg-item" data-sel-tier="'+selTier+'">' +
      '<div class="ri"><div class="rn">'+r1.name+'</div></div>' +
      '<div class="tier-selector">' +
        '<div class="tier-btn '+(selTier===1?'on':'')+'" data-key="'+baseName+'" data-tier="1">I</div>' +
        (t2Exists?'<div class="tier-btn '+(selTier===2?'on':'')+' '+(t2Unlocked?'':'locked')+'" data-key="'+baseName+'" data-tier="2">'+(t2Unlocked?'II':'🔒')+'</div>':'') +
      '</div>' +
    '</div>';
  }
  html+='</div>';
  z3.innerHTML=html;
  const _ra2=z3.querySelector('.region-area');
  if(_ra2) _ra2.scrollTop=_regionScrollPos;
  $$('.tier-btn',z3).forEach(btn=>{
    btn.onclick=(e)=>{
      e.stopPropagation();
      const key=btn.dataset.key;
      const tier=parseInt(btn.dataset.tier,10);
      if(tier===2&&!state.unlockedRegions.includes(key+'II')){return;}
      const cur=getSelectedRegionTier(key);
      setRegionTier(key,cur===tier?0:tier);
      ensureAtLeastOneRegion();
      save();renderRegionArea(z3);
    };
  });
}

function onBuildCell(i){
  if(i===0){openControlCenter();return;}
  /* 商人：固定位、預設提供、不可拆除；點擊先看建築詳情與升級（與其他建築一致）。 */
  if(i===1){ openMerchantDetail(i); return; }
  const slot=state.base.slots[i];
  if(slot){
    if(slot.id==='garage'){ if(typeof _openGarageInfoModal === 'function') _openGarageInfoModal(i); return; }
    if(slot.id==='station'){ if(typeof openStationPage === 'function') openStationPage(); return; }
    const b=BUILDINGS[slot.id];
    const upCost=(slot.id==='forge')?{metal:150*slot.lv,screws:50*slot.lv}:{wood:15*slot.lv,metal:15*slot.lv,screws:5*slot.lv};
    const curBonus=buildingBonusText(slot.id,slot.lv);
    const nextBonus=buildingBonusText(slot.id,slot.lv+1);
    const _isMax = b.maxLv && slot.lv >= b.maxLv;
    let body='<div class="detail-title">'+buildingIcon(slot.id)+' '+b.name+' Lv.'+slot.lv+(_isMax ? '（最高級）' : '')+'</div>' +
      '<div class="detail-sub">'+b.desc+'</div>' + uiStatLine('當前效果',curBonus);
    if(!_isMax){
      body += uiStatLine('升級後',nextBonus);
      body += '<div class="divider"></div>';
      body += '<div style="font-size:11px;color:#e8a33d;margin-bottom:4px">升級需求（等值一般）</div>';
      for(const [k,v] of Object.entries(upCost)){
        const have=materialEquivalent(k),ok=have>=v;
        body+=uiStatLine(MATERIALS[k].name,have+'/'+v,{valueStyle:ok?'color:#4caf50':'color:#e05252'});
      }
    }
    const ft=el('div','modal-ft');
    const isWorkbench=slot.id==='workbench';
    ft.innerHTML = (_isMax
      ? '<button class="btn" id="m-up" disabled style="white-space:nowrap">最高級</button>'
      : '<button class="btn primary" id="m-up">升級</button>')
      + (isWorkbench ? '<button class="btn" id="m-craft" style="background:#e8a33d;color:#0e0c0a;border-color:#e8a33d;font-weight:bold">改造</button>' : '');
    openModal({title:b.name,body,footer:ft});
    ft.querySelector('#m-up').onclick=()=>{
      if(b.maxLv && slot.lv >= b.maxLv){return;}
      for(const [k,v] of Object.entries(upCost))if(materialEquivalent(k)<v){return;}
      for(const [k,v] of Object.entries(upCost))consumeMaterial(k,v);
      slot.lv++;refreshPlayerStats();save();renderBase();
      closeModal(); onBuildCell(i);
    };
    const craftBtn=ft.querySelector('#m-craft');
    if(craftBtn)craftBtn.onclick=()=>{closeModal();openWorkbenchPage();};
    return;
  }
  const builtSet=new Set();
  state.base.slots.forEach((s,idx)=>{if(s&&idx!==i)builtSet.add(s.id);});
  const available=[],taken=[];
  for(const bid in BUILDINGS){if(builtSet.has(bid))taken.push(bid);else available.push(bid);}
  let body='<div style="font-size:11px;color:#e8a33d;margin-bottom:6px">選擇要建造的設施</div>';
  for(const bid of available){
    const b=BUILDINGS[bid];
    const needGarage = (bid === 'station' && getBuildingLv('garage') <= 0);
    let costHtml='';
    for(const [k,v] of Object.entries(b.cost)){const have=materialEquivalent(k);const ok=have>=v;costHtml+='<span class="'+(ok?'cost-ok':'cost-no')+'">'+MATERIALS[k].name+' '+have+'/'+v+'</span>';}
    let prereqHtml = '';
    if(needGarage) prereqHtml = '<div class="sub" style="color:#e05252">⚠ 需先建造車場</div>';
    body+=uiItemRow({
      id:null, nameHtml:escapeHtml(b.name), className:needGarage ? 'disabled' : '',
      attrs:{'data-bid':bid},
      iconHtml:buildingIcon(bid),
      fields:[[escapeHtml(b.desc),''],[costHtml,''],['效果：'+escapeHtml(buildingBonusText(bid,1)),'']],
      extraHtml:prereqHtml
    });
  }
  if(taken.length){
    body+='<div class="divider"></div><div style="color:#5a5040;font-size:10px;margin:4px 0 6px">已建造（不可重複）</div>';
    for(const bid of taken){const b=BUILDINGS[bid];body+=uiItemRow({ id:null, nameHtml:escapeHtml(b.name), className:'muted', iconHtml:'<span style="filter:grayscale(1)">'+buildingIcon(bid)+'</span>', fields:[['已建造','']] });}
  }
  const bd=openModal({title:'建造設施',body});
  $$('.item-row[data-bid]',bd).forEach(r=>{
    r.onclick=()=>{
      if(r.classList.contains('disabled')) return;
      const bid=r.dataset.bid;const b=BUILDINGS[bid];
      if(bid === 'station' && getBuildingLv('garage') <= 0){
        return;
      }
      for(const [k,v] of Object.entries(b.cost))if(materialEquivalent(k)<v){return;}
      for(const [k,v] of Object.entries(b.cost))consumeMaterial(k,v);
      state.base.slots[i]={id:bid,lv:1};addProf('craft',1);refreshPlayerStats();save();closeModal();renderBase();
    };
  });
}

/* 商人詳情：與其他建築同一結構（當前效果／升級後／升級需求），另給「進入商店」。 */
function openMerchantDetail(i){
  const slot=state.base.slots[i];
  if(!slot) return;
  const MS=(typeof window.MerchantShop!=='undefined')?window.MerchantShop:null;
  const lv=(state.merchantShop&&state.merchantShop.lv)||1;
  const upCost={wood:60*lv,metal:60*lv,cloth:20*lv};
  let body='<div class="detail-title">'+buildingIcon('merchant')+' 商人 Lv.'+lv+'</div>'

  if(MS){
    const _topRar = function(l){ const _u = MS.LEVEL.unlockedRarities(l); return _u.length ? _u[_u.length-1] : '一般'; };
    body+=uiStatLine('當前效果','最高可售 ' + _topRar(lv) + ' · 折扣 ' + Math.round(MS.LEVEL.discount(lv)*100) + '%');
    if(lv < 50) body+=uiStatLine('升級後','最高可售 ' + _topRar(Math.min(50,lv+1)));
  }
  /* 最高級建築不再顯示升級需求（與其他建築的 _isMax 邏輯一致）。 */
  if(lv < 50){
    body+='<div class="divider"></div><div style="font-size:11px;color:#e8a33d;margin-bottom:4px">升級需求（等值一般）</div>';
    for(const k in upCost){
      const v=upCost[k],have=materialEquivalent(k),ok=have>=v;
      body+=uiStatLine(MATERIALS[k].name,have+'/'+v,{valueStyle:ok?'color:#4caf50':'color:#e05252'});
    }
  }
  const ft=el('div','modal-ft');
  const isMax=lv>=50;
  /* 按鈕順序沿用既有設定：升級按鈕永遠在最左邊（與其他建築的詳情彈窗一致）。 */
  ft.innerHTML=(isMax?'<button class="btn" disabled>最高級</button>':'<button class="btn primary" id="m-up">升級</button>')
    +'<button class="btn" id="m-shop" style="background:#e8a33d;color:#0e0c0a;border-color:#e8a33d;font-weight:bold">進入商店</button>';
  openModal({title:'商人',body:body,footer:ft});
  const shopBtn=ft.querySelector('#m-shop');
  if(shopBtn) shopBtn.onclick=function(){ closeModal(); if(typeof openMerchantPage==='function') openMerchantPage(); };
  const up=ft.querySelector('#m-up');
  if(up) up.onclick=function(){
    if(lv>=50) return;
    for(const k in upCost) if(materialEquivalent(k)<upCost[k]) return;
    for(const k in upCost) consumeMaterial(k,upCost[k]);
    if(!state.merchantShop) state.merchantShop={lv:1,xp:0,stock:{},unlockedParts:{},lastTick:0};
    state.merchantShop.lv=Math.min(50,lv+1);
    slot.lv=state.merchantShop.lv;
    save(); closeModal(); refreshPlayerStats(); renderBase(); openMerchantDetail(i);
  };
}
function rarityPolicyBlockHTML(prefix, title, ctx, showExclude){
  if(showExclude === undefined) showExclude = true;
  const pri = ctx.priority || '一般';
  const fb = ctx.fallback || 'desc';
  const ex = ctx.exclude || [];
  let h = '<div style="color:#e8a33d;font-weight:bold;font-size:11px;margin:10px 0 6px">'+title+'</div>';
  h += '<div style="display:flex;align-items:center;gap:8px;padding:4px 0"><span style="flex:0 0 60px;color:#7a6f60;font-size:11px">優先使用</span><select id="'+prefix+'-pri" style="flex:1;background:#151210;color:#ddd;border:1px solid #2a231c;border-radius:4px;padding:4px 6px;font-size:11px">';
  for(const r of RARITY_ORDER){h += '<option value="'+r+'" '+(pri===r?'selected':'')+'>'+r+'</option>';}
  h += '</select></div>';
  if(showExclude){
    h += '<div style="display:flex;align-items:flex-start;gap:8px;padding:4px 0"><span style="flex:0 0 60px;color:#7a6f60;font-size:11px;padding-top:4px">不使用</span><div style="flex:1;display:flex;flex-wrap:wrap;gap:4px">';
    for(const r of UI_RARITY_LIST){
      const on = ex.includes(r);
      const bc = on ? '#e05252' : '#3a2f25';
      const bg = on ? '#3a1a1a' : '#241d16';
      const tc = on ? '#e05252' : '#a89a85';
      h += '<label class="excl-label" data-prefix="'+prefix+'" data-r="'+r+'" style="cursor:pointer;font-size:10px;padding:3px 8px;border-radius:4px;border:1px solid '+bc+';background:'+bg+';color:'+tc+';user-select:none;display:flex;align-items:center;gap:4px;line-height:1.2"><input type="checkbox" class="excl-cb" data-prefix="'+prefix+'" data-r="'+r+'" '+(on?'checked':'')+' style="accent-color:#e05252;margin:0;width:auto;flex:0 0 auto">'+r+'</label>';
    }
    h += '</div></div>';
  }
  h += '<div style="display:flex;align-items:center;gap:8px;padding:4px 0"><span style="flex:0 0 60px;color:#7a6f60;font-size:11px">用罄後</span><select id="'+prefix+'-fb" style="flex:1;background:#151210;color:#ddd;border:1px solid #2a231c;border-radius:4px;padding:4px 6px;font-size:11px">';
  h += '<option value="desc" '+(fb==='desc'?'selected':'')+'>降序（傳奇→破舊）</option>';
  h += '<option value="asc" '+(fb==='asc'?'selected':'')+'>升序（破舊→傳奇）</option>';
  h += '</select></div>';
  return h;
}


/* ═══════════════════════════════════════════════════════════════
 * rev-workbench-v4: 工作台全屏頁面（對齊車庫設計語言）
 * ═══════════════════════════════════════════════════════════════ */
function _wkEnsureStyles(){
  var old = document.getElementById('workbench-styles');
  if(old) return;
  var st = document.createElement('style');
  st.id = 'workbench-styles';
  st.textContent = [
    '#workbench-page{position:fixed;top:0;left:0;right:0;bottom:calc(54px + env(safe-area-inset-bottom,0px));background:#0e0c0a;z-index:9300;display:none;flex-direction:column;overflow:hidden;padding:6px 8px;gap:5px}',
    '#workbench-page.on{display:flex}',
    '.wk-header{flex:0 0 auto;display:flex;align-items:center;gap:10px;padding:4px 6px;background:#17140f;border:1px solid #2a231c;border-radius:6px}',
    '.wk-title{font-size:13px;color:#e8a33d;font-weight:bold}',
    '.wk-x{font-size:14px;color:#fff;padding:4px 10px;background:#6a2a2a;border-radius:5px;cursor:pointer;margin-left:auto;font-weight:bold}',
    '.wk-main{flex:1;min-height:0;display:flex;flex-direction:column;gap:5px;overflow:hidden}',
    '.wk-showcase{flex:0 0 22vh;background:#1a1510 url("icons/workbench/workbench_bg.png") center/cover no-repeat;border:2px solid #2a231c;border-radius:8px;display:flex;align-items:center;justify-content:center;cursor:pointer;position:relative;min-height:0;overflow:hidden;padding:6px;box-sizing:border-box;transition:border-color 0.15s}',
    
    '.wk-showcase img{max-width:100%;max-height:100%;object-fit:contain;pointer-events:none}',
    '.wk-showcase .wname{position:absolute;top:5px;left:7px;font-size:13px;font-weight:bold;background:rgba(14,12,10,0.78);padding:3px 10px;border-radius:4px;pointer-events:none;max-width:calc(100% - 14px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.wk-showcase .switch{position:absolute;bottom:5px;right:7px;font-size:10px;color:#a89a85;background:rgba(14,12,10,0.78);padding:2px 8px;border-radius:4px;pointer-events:none}',
    '.wk-showcase.empty{cursor:default;justify-content:center;color:#5a5040;font-size:12px;border-color:#2a231c !important}',
    
    '.wk-slots{flex:0 0 auto;display:grid;grid-template-columns:repeat(3,1fr);gap:5px}',
    '.wk-slot{background:#1a1510;border:1.5px solid #3a2f25;border-radius:6px;padding:8px 4px;min-height:56px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;cursor:pointer;position:relative;text-align:center}',
    '.wk-slot:hover{border-color:#8a5f18}',
    '.wk-slot.filled{border-color:#8a5f18;background:#241d16}',
    '.wk-slot.disabled{opacity:0.35;cursor:not-allowed}',
    '.wk-slot.disabled:hover{border-color:#3a2f25}',
    '.wk-slot .lbl{font-size:9px;color:#7a6f60;font-weight:bold}',
    '.wk-slot .val{font-size:10px;color:#e8a33d;font-weight:bold;line-height:1.3;word-break:break-all;padding:0 2px}',
    '.wk-stats{flex:0 0 auto;background:#1a1510;border:1px solid #2a231c;border-radius:6px;padding:6px 10px;display:flex;flex-direction:column;gap:1px;font-size:11px}',
    '.wk-stat-row{display:flex;justify-content:space-between;gap:6px;padding:1px 0;align-items:baseline}',
    '.wk-stat-row .k{flex:0 0 56px;color:#7a6f60}',
    '.wk-stat-row .v-cur{flex:1;color:#a89a85;text-align:right;font-family:Menlo,Consolas,monospace}',
    '.wk-stat-row .v-arrow{flex:0 0 auto;color:#5a5040;padding:0 3px}',
    '.wk-stat-row .v-new{flex:1;color:#e8a33d;font-weight:bold;text-align:right;font-family:Menlo,Consolas,monospace}',
    '.wk-stat-row .v-new.up{color:#4caf50}',
    '.wk-stat-row .v-new.down{color:#e05252}',
    '.wk-stat-row .v-new.same{color:#7a6f60}',
    '.wk-mats{flex:0 0 auto;background:#1a1510;border:1px solid #2a231c;border-radius:6px;padding:6px 10px;display:grid;grid-template-columns:1fr 1fr;gap:1px 12px;font-size:11px}',
    '.wk-mat-row{display:flex;justify-content:space-between;gap:6px;padding:1px 0;min-width:0}',
    '.wk-mat-row .k{color:#7a6f60;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}',
    '.wk-mat-row .v{color:#a89a85;font-weight:bold;text-align:right;font-family:Menlo,Consolas,monospace;flex:0 0 auto}',
    '.wk-mat-row.ok .v{color:#4caf50}',
    '.wk-mat-row.bad .v{color:#e05252}',
    '.wk-mat-row.none .v{color:#5a5040}',
    '.wk-actions{flex:0 0 auto;display:flex;gap:6px}',
    '.wk-actions .btn{flex:1;padding:9px;font-size:12px;border-radius:5px}',
    '.wk-dock{flex:1;min-height:0;background:#1a1510;border:1px solid #2a231c;border-radius:6px;display:flex;flex-direction:column;overflow:hidden}',
    '.wk-dock-title{flex:0 0 auto;padding:5px 10px;font-size:11px;color:#e8a33d;font-weight:bold;border-bottom:1px solid #2a231c;background:#17140f;display:flex;justify-content:space-between;align-items:center}',
    '.wk-dock-title .cnt{font-size:10px;color:#7a6f60;font-weight:normal}',
    '.wk-dock-list{flex:1;min-height:0;overflow-x:auto;overflow-y:hidden;display:flex;flex-wrap:nowrap;gap:6px;padding:5px;scrollbar-width:none;touch-action:pan-x;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch}',
    '.wk-dock-list::-webkit-scrollbar{display:none}',
    '#workbench-page img,.wk-picker-overlay img{-webkit-user-drag:none;-khtml-user-drag:none;-moz-user-drag:none;-o-user-drag:none;user-drag:none;pointer-events:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}',
    '.wk-dock-list,.wk-dock-card,.wk-showcase,.wk-picker-bd,.wk-picker-bd .item-row{user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}',
    '.wk-dock-card,.wk-dock-card *{cursor:default}',
    '.wk-dock-card{flex:0 0 140px;background:#1a1510 url("icons/workbench/workbench_bg.png") center/cover no-repeat;border:1px solid #3a2f25;border-radius:5px;padding:5px 8px;display:flex;flex-direction:column;gap:3px;box-sizing:border-box;overflow:hidden}',
    '.wk-dock-card .nm{font-size:10px;color:#e8a33d;font-weight:bold;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.wk-dock-card .bar{height:4px;background:#0e0c0a;border-radius:2px;overflow:hidden;border:1px solid #2a231c}',
    '.wk-dock-card .bar .fill{height:100%;background:linear-gradient(90deg,#8a5f18,#e8a33d);transition:width 0.3s linear}',
    '.wk-dock-card .remain{font-size:9px;color:#7a6f60;text-align:right}',
    '.wk-dock-empty{flex:1;display:flex;align-items:center;justify-content:center;color:#5a5040;font-size:11px;padding:10px}',
    '.wk-picker-overlay{position:fixed;inset:0;z-index:9400;background:rgba(0,0,0,0.7);display:flex;align-items:center;justify-content:center;padding:20px}',
    '.wk-picker{background:#1e1813;border:1px solid #3a2f25;border-radius:10px;width:100%;max-width:460px;max-height:82vh;display:flex;flex-direction:column;overflow:hidden}',
    '.wk-picker-hd{padding:10px 12px;border-bottom:1px solid #2a231c;font-size:13px;color:#e8a33d;font-weight:bold;display:flex;justify-content:space-between;align-items:center}',
    '.wk-picker-hd .x{font-size:15px;color:#fff;background:#6a2a2a;padding:3px 10px;border-radius:4px;cursor:pointer}',
    '.wk-filter-row{display:flex;gap:6px;padding:8px 10px;flex-wrap:wrap;border-bottom:1px solid #2a231c}',
    '.wk-filter{flex:0 0 auto;padding:8px 16px;font-size:12px;border-radius:5px;background:#241d16;border:1px solid #3a2f25;color:#a89a85;cursor:pointer;min-height:32px;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;user-select:none}',
    '.wk-filter:hover{border-color:#8a5f18}',
    '.wk-filter.on{background:#8a5f18;border-color:#e8a33d;color:#fff;font-weight:bold}',
    '.wk-picker-bd{flex:1;min-height:0;overflow-y:auto;padding:8px}',
    '.wk-picker-bd::-webkit-scrollbar{width:4px}',
    '.wk-picker-bd::-webkit-scrollbar-thumb{background:#3a2f25;border-radius:2px}',
    '.wk-picker-ft{padding:8px;border-top:1px solid #2a231c;display:flex;gap:6px}'
  ].join('');
  document.head.appendChild(st);
}

function _wkRarityColor(r){
  var map = { '破舊':'#b87333', '一般':'#e0e0e0', '庫存':'#4caf50', '精品':'#2196f3', '傳奇':'#ffb300', '具名':'#a45ede' };
  return map[r] || '#3a2f25';
}

function _wkGetCandidates(){
  /* rev-eq-canon: 改造目錄按型號去重 —— 一個型號只有一列。
     玩家 / 載員 / 守衛只是「這把武器現在被誰使用」，位置合併成標籤；
     庫存不是位置（擁有權記錄），沒有持有位時顯示「未裝備」。 */
  var out = [], byBase = {};
  var _busy = {};
  (state.crafting || []).forEach(function(c){ if(c.type === 'mod' && c.modInfo && c.modInfo.baseId) _busy[c.modInfo.baseId] = true; });
  var _gs = (typeof GRIP_ID_SHORT !== 'undefined') ? GRIP_ID_SHORT : { 'RK-1':'g' };
  var _gl = {}; for(var gk in _gs) _gl[_gs[gk]] = gk;
  var _ss = (typeof SCOPE_ID_SHORT !== 'undefined') ? SCOPE_ID_SHORT : { '1P87':'c','PSO-1':'l','PS320':'l','1P59':'l' };
  var _sl = {}; for(var sk in _ss){ if(!_sl[_ss[sk]]) _sl[_ss[sk]] = []; _sl[_ss[sk]].push(sk); }
  function _parse(nid){
    var p = String(nid).split('_');
    if(p.length < 4) return { mag:null, scope:null, grip:null };
    var rules = WEAPON_MOD_RULES[p[0]] || {};
    var valid = rules.scopes || [];
    /* 改裝配件需先在商人處解鎖（未解鎖者不出現在選項裡）。 */
    if(typeof window.merchantShopModel === 'function'){
      const _un = (window.merchantShopModel.unlockedParts) ? window.merchantShopModel.unlockedParts() : null;
      if(_un) valid = valid.filter(function(sc){ return _un['mod_scope_' + sc]; });
    }
    var sc = p[2], long = null;
    if(sc !== 'x'){
      if(valid.indexOf(sc) >= 0) long = sc;
      else {
        var cd = _sl[sc] || [];
        for(var i = 0; i < cd.length; i++){ if(valid.indexOf(cd[i]) >= 0){ long = cd[i]; break; } }
        if(!long && cd.length) long = cd[0];
      }
    }
    return { mag:(p[1] === 'x' ? null : parseInt(p[1], 10)), scope:long, grip:(p[3] === 'x' ? null : (_gl[p[3]] || p[3])) };
  }
  function _tag(slot){ return slot === 'secondary' ? '·副' : (slot === 'primary' ? '·主' : ''); }
  function _add(rawId, rar, loc, locData, slot){
    var def = itemDef(rawId); if(!def) return;
    if(def.slot !== 'primary' && def.slot !== 'secondary') return;
    var baseId = def.named ? def.baseId : rawId;
    if(!baseId || !WEAPONS[baseId]) return;
    var rules = WEAPON_MOD_RULES[baseId]; if(!rules) return;
    var lm = (typeof _getModOptionsFromLayout === 'function') ? _getModOptionsFromLayout(baseId).mags : [];
    if(!(lm.length || (rules.scopes && rules.scopes.length) || (rules.grips && rules.grips.length))) return;
    var cur = def.named ? _parse(rawId) : { mag:null, scope:null, grip:null };
    var pri = (rar === '具名') ? 3 : ((rar === '傳奇') ? 2 : 1);
    var lp = (loc === 'equipped') ? 3 : ((loc === 'guard' || loc === 'passenger') ? 2 : 0);
    var lbl = null;
    if(loc === 'equipped') lbl = '玩家' + _tag(slot);
    else if(loc === 'passenger') lbl = '載員#' + ((locData && locData.passengerIdx != null) ? (locData.passengerIdx + 1) : '?') + _tag(slot);
    else if(loc === 'guard'){
      var ti = (locData && locData.towerIdx != null) ? locData.towerIdx : -1;
      lbl = '守衛' + _tag(slot);
    }
    var prev = byBase[baseId];
    if(prev){
      if(lbl && prev.locs.indexOf(lbl) < 0) prev.locs.push(lbl);
      prev.locationLabel = prev.locs.length ? prev.locs.join(' · ') : '未裝備';
      if(pri > prev._pri || (pri === prev._pri && lp > prev._lp)){
        prev.rawId = rawId; prev.rarity = rar; prev._pri = pri; prev._lp = lp;
        prev.curMag = cur.mag; prev.curScope = cur.scope; prev.curGrip = cur.grip;
        prev.isNamed = !!def.named; prev.location = loc; prev.locData = locData || null;
        prev.slot = slot || prev.slot;
      }
      return;
    }
    var rec = { rawId:rawId, baseId:baseId, rarity:rar, _pri:pri, _lp:lp,
      location:loc, locData:locData || null, locs:(lbl ? [lbl] : []), locationLabel:(lbl || '未裝備'),
      type:(WEAPONS[baseId] && WEAPONS[baseId].type) || '',
      curMag:cur.mag, curScope:cur.scope, curGrip:cur.grip,
      isNamed:!!def.named, busy:!!_busy[baseId], slot:slot || null, count:1 };
    byBase[baseId] = rec; out.push(rec);
  }
  ['primary','secondary'].forEach(function(slot){
    var id = state.player.equipped[slot]; if(!id) return;
    var rar = state.player.equippedRarity[slot] || '一般';
    if(rar !== '傳奇' && rar !== '具名') return;
    _add(id, rar, 'equipped', { slot:slot }, slot);
  });
  var ps = (state.station && state.station.passengers) || [];
  for(var i = 0; i < ps.length; i++){
    var pp = ps[i]; if(!pp) continue;
    if(pp.primaryWeapon && (pp.primaryWeaponRarity === '傳奇' || pp.primaryWeaponRarity === '具名'))
      _add(pp.primaryWeapon, pp.primaryWeaponRarity, 'passenger', { passengerIdx:i, slot:'primary' }, 'primary');
    if(pp.secondaryWeapon && (pp.secondaryWeaponRarity === '傳奇' || pp.secondaryWeaponRarity === '具名'))
      _add(pp.secondaryWeapon, pp.secondaryWeaponRarity, 'passenger', { passengerIdx:i, slot:'secondary' }, 'secondary');
  }
  var pl = (state.garden && state.garden.plots) || [];
  for(var j = 0; j < pl.length; j++){
    var tc = pl[j] && pl[j].towerConfig;
    if(!tc || !tc.eq) continue;
    var er = tc.eqRarity || {};
    if(tc.eq.primary && (er.primary === '傳奇' || er.primary === '具名'))
      _add(tc.eq.primary, er.primary, 'guard', { towerIdx:j, slot:'primary' }, 'primary');
    if(tc.eq.secondary && (er.secondary === '傳奇' || er.secondary === '具名'))
      _add(tc.eq.secondary, er.secondary, 'guard', { towerIdx:j, slot:'secondary' }, 'secondary');
  }
  for(var k in state.inventory){
    var p = k.split('@');
    if(p.length !== 2) continue;
    if(p[1] !== '傳奇' && p[1] !== '具名') continue;
    if((state.inventory[k] || 0) <= 0) continue;
    _add(p[0], p[1], 'inventory', null, null);
  }
  return out;
}

/* 計算改造前後的屬性 */
function _wkCalcStats(baseId, draftMag, draftScope, draftGrip){
  /* rev-mod-truth: 摘要改列實際生效係數。
     舊 baseRecoil/newRecoil 讀 GRIP_HIT_BONUS，那是已廢的「命中 +6%」。
     後坐取「握把 × 瞄具連射」淨值 —— 只報握把 +20% 會隱瞞高倍鏡的代價：
       PSO-1 + RK-1 = 0.80 × 1.30 = 1.04 → 淨 −4%（比無配件更差）。 */
  var wdef = WEAPONS[baseId] || {};
  var baseMag = wdef.mag || 0;
  var newMag = draftMag || baseMag;
  var baseRange = (typeof WEAPON_COMBAT_RANGE !== 'undefined' && WEAPON_COMBAT_RANGE[wdef.type]) ? WEAPON_COMBAT_RANGE[wdef.type] : 0;
  var scopeMult = draftScope ? (1 + ((typeof SCOPE_RANGE_BONUS !== 'undefined' && SCOPE_RANGE_BONUS[draftScope]) || 0)) : 1;
  var newRange = baseRange * scopeMult;
  var rm = (draftGrip && typeof GRIP_RECOIL_MULT !== 'undefined' && typeof GRIP_RECOIL_MULT[draftGrip] === 'number') ? GRIP_RECOIL_MULT[draftGrip] : 1;
  var bm = (draftScope && typeof SCOPE_BURST_MULT !== 'undefined' && typeof SCOPE_BURST_MULT[draftScope] === 'number') ? SCOPE_BURST_MULT[draftScope] : 1;
  var am = (draftScope && typeof SCOPE_AIM_MULT !== 'undefined' && typeof SCOPE_AIM_MULT[draftScope] === 'number') ? SCOPE_AIM_MULT[draftScope] : 1;
  return {
    baseMag: baseMag, newMag: newMag,
    baseRange: baseRange, newRange: newRange,
    baseRecoil: 0, newRecoil: Math.round((1 - rm * bm) * 100),
    baseAim: 0, newAim: Math.round((1 - am) * 100),
    effectText: (typeof window._modEffectText === 'function') ? window._modEffectText(draftScope, draftGrip) : ''
  };
}function _wkRender(p){
  var wbLv = getBuildingLv('workbench');
  var s = window._wkState;
  var candidates = _wkGetCandidates();

  if(s.selectedRawId){
    var _found = false;
    for(var _i = 0; _i < candidates.length; _i++){
      if(candidates[_i].rawId === s.selectedRawId){ _found = true; s.selectedBaseId = candidates[_i].baseId; s.selectedRarity = candidates[_i].rarity; break; }
    }
    if(!_found){ s.selectedRawId = null; s.selectedBaseId = null; s.selectedRarity = null; }
  }
  if(!s.selectedRawId && candidates.length > 0){
    /* rev-fix-render-c0: 自动选中跳过 busy 项 */
    var c0 = null;
    for(var _ci0 = 0; _ci0 < candidates.length; _ci0++){
      if(!candidates[_ci0].busy){ c0 = candidates[_ci0]; break; }
    }
    if(c0){
      s.selectedRawId = c0.rawId;
      s.selectedBaseId = c0.baseId;
      s.selectedRarity = c0.rarity;
      s.draftMag = c0.curMag || null;
      s.draftScope = c0.curScope || null;
      s.draftGrip = c0.curGrip || null;
    }
  }

  var html = '';
  html += '<div class="wk-header"><div class="wk-title">🛠 工作台 · Lv.' + wbLv + '</div><div class="wk-x" id="wk-close">✕</div></div>';
  html += '<div class="wk-main">';

  if(!s.selectedBaseId){
    html += '<div class="wk-showcase empty">暫無可改造武器</div>';
    html += '<div class="wk-dock"><div class="wk-dock-title"><span>改造隊列</span><span class="cnt">0/' + wbLv + '</span></div><div class="wk-dock-list" id="wk-queue-body"><div class="wk-dock-empty">暫無改造任務</div></div></div>';
    html += '</div>';
    p.innerHTML = html;
    _wkBind(p);
    return;
  }

  var baseId = s.selectedBaseId;
  var rarity = s.selectedRarity;
  var rarityColor = _wkRarityColor(rarity);
  var previewId = getNamedId(baseId, s.draftMag, s.draftScope, s.draftGrip);
  var _hasDraft = !!(s.draftMag || s.draftScope || s.draftGrip);
  var _imgPath = _hasDraft ? window.getItemIconPath(previewId) : window.getItemIconPath(baseId);
  var _fbPath = window.getItemIconPath(baseId);
  var _wname = (WEAPONS[baseId] && WEAPONS[baseId].name) || baseId;

  html += '<div class="wk-showcase" id="wk-showcase" style="border-color:' + rarityColor + '">';
  html += '<div class="wname" style="color:' + rarityColor + '">' + _wname + '</div>';
  html += '<img src="' + _imgPath + assetSuffix(_imgPath) + '" onerror="this.onerror=null;this.src=&quot;' + _fbPath + assetSuffix(_fbPath) + '&quot;" alt="">';
  html += '<div class="switch">▼ 點擊切換</div>';
  html += '</div>';

  var rules = WEAPON_MOD_RULES[baseId] || {};
  var _layoutMagsR = (typeof _getModOptionsFromLayout === 'function') ? _getModOptionsFromLayout(baseId).mags : [];
  var _hasMags = _layoutMagsR.length > 0;
  var _hasScopes = rules.scopes && rules.scopes.length;
  var _hasGrips = rules.grips && rules.grips.length;

  html += '<div class="wk-slots">';
  var magDisp = s.draftMag ? (s.draftMag + ' 發') : ('原 ' + WEAPONS[baseId].mag + ' 發');
  html += '<div class="wk-slot ' + (s.draftMag ? 'filled' : '') + (_hasMags ? '' : ' disabled') + '" data-slot="mag"><div class="lbl">彈匣</div><div class="val">' + magDisp + '</div></div>';
  var scopeDisp = s.draftScope ? (SCOPE_NAME[s.draftScope] || s.draftScope) : '無';
  html += '<div class="wk-slot ' + (s.draftScope ? 'filled' : '') + (_hasScopes ? '' : ' disabled') + '" data-slot="scope"><div class="lbl">瞄具</div><div class="val">' + scopeDisp + '</div></div>';
  var gripDisp = s.draftGrip ? (GRIP_NAME[s.draftGrip] || s.draftGrip) : '無';
  html += '<div class="wk-slot ' + (s.draftGrip ? 'filled' : '') + (_hasGrips ? '' : ' disabled') + '" data-slot="grip"><div class="lbl">握把</div><div class="val">' + gripDisp + '</div></div>';
  html += '</div>';

  /* 數據對比（4 行：彈匣／射程／後坐改善／瞄準改善） */
  var st = _wkCalcStats(baseId, s.draftMag, s.draftScope, s.draftGrip);
  var _magUp = st.newMag > st.baseMag ? 'up' : (st.newMag < st.baseMag ? 'down' : 'same');
  var _rangeUp = st.newRange > st.baseRange + 0.001 ? 'up' : (st.newRange < st.baseRange - 0.001 ? 'down' : 'same');
  var _recoilUp = st.newRecoil > st.baseRecoil ? 'up' : (st.newRecoil < st.baseRecoil ? 'down' : 'same');
  var _aimUp = st.newAim > st.baseAim ? 'up' : (st.newAim < st.baseAim ? 'down' : 'same');
  html += '<div class="wk-stats" style="height:auto;min-height:0">';
  html += '<div class="wk-stat-row"><span class="k">彈匣</span><span class="v-cur">' + st.baseMag + ' 發</span><span class="v-arrow">→</span><span class="v-new ' + _magUp + '">' + st.newMag + ' 發</span></div>';
  html += '<div class="wk-stat-row"><span class="k">射程</span><span class="v-cur">' + st.baseRange.toFixed(1) + ' m</span><span class="v-arrow">→</span><span class="v-new ' + _rangeUp + '">' + st.newRange.toFixed(1) + ' m</span></div>';
  html += '<div class="wk-stat-row"><span class="k">後坐改善</span><span class="v-cur">' + (st.baseRecoil>0?'+':'') + st.baseRecoil + '%</span><span class="v-arrow">→</span><span class="v-new ' + _recoilUp + '">' + (st.newRecoil>0?'+':'') + st.newRecoil + '%</span></div>';
  html += '<div class="wk-stat-row"><span class="k">瞄準改善</span><span class="v-cur">+' + st.baseAim + '%</span><span class="v-arrow">→</span><span class="v-new ' + _aimUp + '">+' + st.newAim + '%</span></div>';
  html += '</div>';

  /* 材料需求（固定 5 行，2 列網格） */
  var totalCost = {};
  if(s.draftMag){ var c1 = calcModCost(baseId, s.draftMag, null, null); for(var k in c1) totalCost[k] = (totalCost[k] || 0) + c1[k]; }
  if(s.draftScope){ var c2 = calcModCost(baseId, null, s.draftScope, null); for(var k2 in c2) totalCost[k2] = (totalCost[k2] || 0) + c2[k2]; }
  if(s.draftGrip){ var c3 = calcModCost(baseId, null, null, s.draftGrip); for(var k3 in c3) totalCost[k3] = (totalCost[k3] || 0) + c3[k3]; }

  var MAT_LIST = ['metal', 'screws', 'gears', 'electronics'];
  html += '<div class="wk-mats">';
  for(var mi = 0; mi < MAT_LIST.length; mi++){
    var mk = MAT_LIST[mi];
    var mName = (MATERIALS[mk] && MATERIALS[mk].name) || mk;
    var need = totalCost[mk] || 0;
    var have = materialEquivalent(mk);
    if(need === 0){
      html += '<div class="wk-mat-row none"><span class="k">' + mName + '</span><span class="v">—</span></div>';
    } else {
      var cls = have >= need ? 'ok' : 'bad';
      html += '<div class="wk-mat-row ' + cls + '"><span class="k">' + mName + '</span><span class="v">' + have + '/' + need + '</span></div>';
    }
  }
  html += '</div>';

  /* 時間與隊列狀態 */
  var totalTime = 0;
  if(s.draftMag || s.draftScope || s.draftGrip){
    /* rev-fix-mod-time-display: 按钮显示时间与队列一致——除以发电机加速 sm */
    var _rawT = calcModTime(baseId, s.draftMag, s.draftScope, s.draftGrip);
    var _genLvBtn = (typeof getBuildingLv === 'function') ? getBuildingLv('generator') : 0;
    var _smBtn = 1 + _genLvBtn * 0.2;
    totalTime = _rawT / _smBtn;
  }
  var _canCraft = !!(s.draftMag || s.draftScope || s.draftGrip);
  if(_canCraft){
    for(var ck in totalCost){
      if(materialEquivalent(ck) < totalCost[ck]){ _canCraft = false; break; }
    }
  }
  var _modQ = (state.crafting || []).filter(function(c){ return c.type === 'mod'; });
  var _queueFull = _modQ.length >= wbLv;
  if(_queueFull) _canCraft = false;

  var _btnLabel = '確認改造';
  if(!s.draftMag && !s.draftScope && !s.draftGrip) _btnLabel = '請選擇配件';
  else if(_queueFull) _btnLabel = '隊列已滿 (' + _modQ.length + '/' + wbLv + ')';
  else if(!_canCraft) _btnLabel = '材料不足';
  else if(totalTime > 0){
    var _tStr;
    if(totalTime >= 3600) _tStr = Math.round(totalTime / 3600) + ' h';
    else if(totalTime >= 60) _tStr = Math.round(totalTime / 60) + ' min';
    else _tStr = Math.round(totalTime) + ' s';
    _btnLabel = '改造（' + _tStr + '）';
  }

  html += '<div class="wk-actions">';
  html += '<button class="btn" id="wk-craft" style="background:#e8a33d;color:#0e0c0a;border-color:#e8a33d;font-weight:bold"' + (_canCraft ? '' : ' disabled') + '>' + _btnLabel + '</button>';
  html += '<button class="btn ghost" id="wk-reset">重置</button>';
  html += '</div>';

  html += '<div class="wk-dock">';
  html += '<div class="wk-dock-title"><span>改造隊列</span><span class="cnt">' + _modQ.length + '/' + wbLv + '</span></div>';
  html += '<div class="wk-dock-list" id="wk-queue-body"></div>';
  html += '</div>';
  html += '</div>';

  p.innerHTML = html;
  _wkBind(p);
  _wkRenderQueue();
}

function _wkRenderQueue(){
  var body = document.getElementById('wk-queue-body');
  if(!body) return;
  var queue = (state.crafting || []).filter(function(c){ return c.type === 'mod'; });
  if(queue.length === 0){
    body.innerHTML = '<div class="wk-dock-empty">暫無改造任務</div>';
    return;
  }
  var now = Date.now();
  var genLv = (typeof getBuildingLv === 'function') ? getBuildingLv('generator') : 0;
  var sm = 1 + genLv * 0.2;
  var wbLv = Math.min(50, Math.max(1, (typeof getBuildingLv === 'function' ? getBuildingLv('workbench') : 1) || 1));
  var wbBaseSec = 86400 * Math.pow(300/86400, (wbLv-1)/49);
  var html = '';
  for(var i = 0; i < queue.length; i++){
    var c = queue[i], info = c.modInfo;
    var name = namedWeaponName(info.baseId, info.mag, info.scope, info.grip);
    var _nid = getNamedId(info.baseId, info.mag, info.scope, info.grip);
    var _imgPath = window.getItemIconPath(_nid);
    var _fbPath = window.getItemIconPath(info.baseId);
    var _totalSec = (typeof c.extra === 'number') ? (wbBaseSec * (1 + c.extra)) : c.time;
    var total = _totalSec * 1000 / sm;
    var elapsed = now - c.startTime;
    var pct = Math.min(100, Math.max(0, elapsed / total * 100));
    var remain = Math.max(0, Math.ceil((total - elapsed) / 1000));
    html += '<div class="wk-dock-card" data-qi="' + i + '">'
          + '<div class="nm" style="color:#a45ede">' + name + '</div>'
          + '<div style="flex:1 1 auto;min-height:28px;display:flex;align-items:center;justify-content:center;background:transparent;border-radius:3px;overflow:hidden"><img src="' + _imgPath + assetSuffix(_imgPath) + '" onerror="this.onerror=null;this.src=&quot;' + _fbPath + assetSuffix(_fbPath) + '&quot;" style="max-width:100%;max-height:100%;object-fit:contain" alt=""></div>'
          + '<div class="bar"><div class="fill" style="width:' + pct + '%"></div></div>'
          + '<div class="remain">剩 ' + remain + ' s</div>'
          + '</div>';
  }
  body.innerHTML = html;
}

function _wkUpdateQueueProgress(){
  var body = document.getElementById('wk-queue-body');
  if(!body) return;
  var queue = (state.crafting || []).filter(function(c){ return c.type === 'mod'; });
  var cards = body.querySelectorAll('[data-qi]');
  if(cards.length !== queue.length){ _wkRenderQueue(); return; }
  var now = Date.now();
  var genLv = (typeof getBuildingLv === 'function') ? getBuildingLv('generator') : 0;
  var sm = 1 + genLv * 0.2;
  var wbLv = Math.min(50, Math.max(1, (typeof getBuildingLv === 'function' ? getBuildingLv('workbench') : 1) || 1));
  var wbBaseSec = 86400 * Math.pow(300/86400, (wbLv-1)/49);
  var _hasDone = false;
  for(var i = 0; i < queue.length; i++){
    var c = queue[i];
    var _totalSec = (typeof c.extra === 'number') ? (wbBaseSec * (1 + c.extra)) : c.time;
    var total = _totalSec * 1000 / sm;
    var elapsed = now - c.startTime;
    var pct = Math.min(100, Math.max(0, elapsed / total * 100));
    var remain = Math.max(0, Math.ceil((total - elapsed) / 1000));
    if(remain <= 0) _hasDone = true;
    var el = cards[i];
    var fill = el.querySelector('.fill');
    var rem = el.querySelector('.remain');
    if(fill) fill.style.width = pct + '%';
    if(rem) rem.textContent = '剩 ' + fmtNum(remain) + ' s';
  }
  /* rev-fix-craft-tick-via-ui: UI 看到完成时立即调 processCrafting，不等 buildingTick */
  if(_hasDone && typeof processCrafting === 'function'){
    try { processCrafting(); } catch(e){ console.warn('[processCrafting via UI]', e); }
    if((state.crafting || []).filter(function(c){ return c.type === 'mod'; }).length !== queue.length){
      _wkRender(document.getElementById('workbench-page'));
    }
  }
}

function _wkBind(p){
  var close = p.querySelector('#wk-close');
  if(close) close.onclick = closeWorkbenchPage;
  var showcase = p.querySelector('#wk-showcase');
  if(showcase && !showcase.classList.contains('empty')) showcase.onclick = _wkOpenWeaponPicker;
  p.querySelectorAll('.wk-slot').forEach(function(el){
    if(el.classList.contains('disabled')) return;
    el.onclick = function(){ _wkOpenPicker(el.getAttribute('data-slot')); };
  });
  var craft = p.querySelector('#wk-craft');
  if(craft && !craft.disabled) craft.onclick = _wkConfirmCraft;
  var reset = p.querySelector('#wk-reset');
  if(reset) reset.onclick = function(){
    window._wkState.draftMag = null;
    window._wkState.draftScope = null;
    window._wkState.draftGrip = null;
    _wkRender(p);
  };
}

function _wkOpenWeaponPicker(){
  /* rev-wk-noloc: 選擇武器只顯示型號/類型 —— 裝備位置對「選哪把來改」毫無意義，移除。 */
  var candidates = _wkGetCandidates();
  if(!candidates.length) return;
  var s = window._wkState;
  var filterType = '全部';
  var TYPES = ['全部','突擊步槍','機槍','狙擊槍','衝鋒槍','霰彈槍'];
  var bodyEl = document.createElement('div');
  function _buildHTML(){
    var filtered = candidates.filter(function(c){
      if(filterType !== '全部' && c.type !== filterType) return false;
      return true;
    });
    filtered.sort(function(a, b){
      var an = (WEAPONS[a.baseId] && WEAPONS[a.baseId].name) || a.baseId;
      var bn = (WEAPONS[b.baseId] && WEAPONS[b.baseId].name) || b.baseId;
      return an.localeCompare(bn, 'zh-Hant');
    });
    var filterHtml = '<div class="wk-filter-row">';
    TYPES.forEach(function(t){
      filterHtml += '<div class="wk-filter' + (filterType === t ? ' on' : '') + '" data-ft="' + t + '">' + t + '</div>';
    });
    filterHtml += '</div>';
    var listHtml = '';
    if(filtered.length === 0){
      listHtml = uiEmptyHint('沒有符合條件的武器');
    } else {
      for(var i = 0; i < filtered.length; i++){
        var c = filtered[i];
        var nm = (WEAPONS[c.baseId] && WEAPONS[c.baseId].name) || c.baseId;
        nm = String(nm).toUpperCase();
        var _subType = c.type || ((WEAPONS[c.baseId] && WEAPONS[c.baseId].type) || '?');
        var isCur = c.rawId === s.selectedRawId;
        var _c = _wkRarityColor(c.rarity);
        var _isBusy = !!c.busy;
        var _styleAttr;
        if(_isBusy){ _styleAttr = 'opacity:0.4;cursor:not-allowed;'; }
        else if(isCur){ _styleAttr = 'border-color:' + _c + ';background:#2a1f10;'; }
        else { _styleAttr = 'border-left:3px solid ' + _c + ';'; }
        var _badge;
        if(_isBusy){ _badge = '<div class="cnt" style="color:#e8a33d;font-size:9px">改造中</div>'; }
        else if(isCur){ _badge = '<div class="cnt">✓</div>'; }
        else { _badge = ''; }
        listHtml += '<div class="item-row' + (_isBusy ? ' disabled' : '') + '" data-rawid="' + c.rawId + '" data-busy="' + (_isBusy ? '1' : '0') + '" style="' + _styleAttr + '">'
          + '<div class="info"><div class="nm" style="color:' + _c + '">' + nm + '</div>'
          + '<div class="sub">' + _subType + '</div></div>' + _badge + '</div>';
      }
    }
    return filterHtml + listHtml;
  }
  bodyEl.innerHTML = _buildHTML();
  var bd = openModal({ title: '選擇武器', body: bodyEl });
  function _bind(){
    bd.querySelectorAll('[data-ft]').forEach(function(el){
      el.onclick = function(){ filterType = el.getAttribute('data-ft'); bodyEl.innerHTML = _buildHTML(); _bind(); };
    });
    bd.querySelectorAll('[data-rawid]').forEach(function(el){
      el.onclick = function(){
        if(el.getAttribute('data-busy') === '1'){
          return;
        }
        var rawId = el.getAttribute('data-rawid');
        var c = null;
        for(var i = 0; i < candidates.length; i++){ if(candidates[i].rawId === rawId){ c = candidates[i]; break; } }
        if(!c) return;
        if(s.selectedRawId !== rawId){
          s.draftMag = c.curMag || null;
          s.draftScope = c.curScope || null;
          s.draftGrip = c.curGrip || null;
        }
        s.selectedRawId = rawId;
        s.selectedBaseId = c.baseId;
        s.selectedRarity = c.rarity;
        closeModal();
        _wkRender(document.getElementById('workbench-page'));
      };
    });
  }
  _bind();
}

function _magLabel(n){
  if(n >= 100) return n + ' 發彈箱';
  if(n >= 75) return n + ' 發彈鼓';
  return n + ' 發彈匣';
}
function _wkOpenPicker(slot){
  var s = window._wkState;
  var baseId = s.selectedBaseId;
  if(!baseId) return;
  var rules = WEAPON_MOD_RULES[baseId] || {};
  var options = [];
  if(slot === 'mag'){
    var _defMag = WEAPONS[baseId].mag;
    options.push({ label: '保持原彈匣（' + _defMag + ' 發）', val: null });
    var _allMags = getMagOptionsForWeapon(baseId).slice().sort(function(a,b){ return a - b; });
    for(var i = 0; i < _allMags.length; i++){
      if(_allMags[i] === _defMag) continue;
      options.push({ label: _magLabel(_allMags[i]), val: _allMags[i] });
    }
  } else if(slot === 'scope'){
    options.push({ label: '不安裝瞄具', val: null });
    var scopes = (rules.scopes || []).slice().sort(function(a, b){
      return (typeof window._sortScopesAsc === "function") ? window._sortScopesAsc(a, b) : 0; /* rev-scope-sort */
    });
    for(var j = 0; j < scopes.length; j++){
      options.push({ label: (SCOPE_NAME[scopes[j]] || scopes[j]) + '（' + (typeof window._modEffectText === 'function' ? window._modEffectText(scopes[j], null) : '') + '）', val: scopes[j] });
    }
  } else if(slot === 'grip'){
    options.push({ label: '不安裝握把', val: null });
    var grips = rules.grips || [];
    for(var k = 0; k < grips.length; k++){
      options.push({ label: (GRIP_NAME[grips[k]] || grips[k]) + '（' + (typeof window._modEffectText === 'function' ? window._modEffectText(null, grips[k]) : '') + '）', val: grips[k] });
    }
  }
  var cur = slot === 'mag' ? s.draftMag : slot === 'scope' ? s.draftScope : s.draftGrip;
  var html = '';
  for(var oi = 0; oi < options.length; oi++){
    var o = options[oi];
    var isSel = (o.val === cur);
    html += '<div class="item-row" data-val="' + (o.val === null ? '__null__' : o.val) + '" style="' + (isSel ? 'border-color:#e8a33d;background:#2a1f10;' : '') + '"><div class="info"><div class="nm">' + o.label + '</div></div>' + (isSel ? '<div class="cnt">✓</div>' : '') + '</div>';
  }
  var bodyEl = document.createElement('div');
  bodyEl.innerHTML = html;
  var title = slot === 'mag' ? '彈匣' : slot === 'scope' ? '瞄具' : '握把';
  var bd = openModal({ title: title, body: bodyEl });
  bd.querySelectorAll('[data-val]').forEach(function(row){
    row.onclick = function(){
      var v = row.getAttribute('data-val');
      if(v === '__null__') v = null;
      else if(slot === 'mag') v = parseInt(v, 10);
      if(slot === 'mag') s.draftMag = v;
      else if(slot === 'scope') s.draftScope = v;
      else if(slot === 'grip') s.draftGrip = v;
      closeModal();
      _wkRender(document.getElementById('workbench-page'));
    };
  });
}

function _wkConfirmCraft(){
  var _ck = _wkGetCandidates();
  var _found = false;
  /* rev-fix-confirm-busy: 选中项若为 busy 则拒绝 */
  for(var _ki = 0; _ki < _ck.length; _ki++){
    if(_ck[_ki].rawId === window._wkState.selectedRawId){
      if(_ck[_ki].busy){
        return;
      }
      _found = true; break;
    }
  }
  if(!_found) return;
  var s = window._wkState;
  if(!s.selectedRawId) return;
  if(!s.draftMag && !s.draftScope && !s.draftGrip) return;
  var cands = _wkGetCandidates();
  var c = null;
  for(var i = 0; i < cands.length; i++){ if(cands[i].rawId === s.selectedRawId){ c = cands[i]; break; } }
  if(!c) return;
  var wbLv = getBuildingLv('workbench');
  if(wbLv <= 0) return;
  var cost = calcModCost(c.baseId, s.draftMag, s.draftScope, s.draftGrip);
  for(var ck in cost){
    if(materialEquivalent(ck) < cost[ck]) return;
  }
  var queue = (state.crafting || []).filter(function(x){ return x.type === 'mod'; });
  if(queue.length >= wbLv) return;
  for(var ck2 in cost) consumeMaterial(ck2, cost[ck2]);
  var source;
  if(c.location === 'equipped') source = { type: 'player', slot: c.locData.slot };
  else if(c.location === 'passenger') source = { type: 'passenger', slot: c.locData.slot, passengerIdx: c.locData.passengerIdx };
  else if(c.location === 'guard') source = { type: 'guard', slot: c.locData.slot, towerIdx: c.locData.towerIdx };
  else source = { type: 'inventory', rawKey: c.rawId + '@' + c.rarity };
  _removeWeaponFromSource(source, c.rawId);
  state.crafting.push({
    type: 'mod',
    modInfo: {
      baseId: c.baseId, baseRarity: c.rarity,
      mag: s.draftMag, scope: s.draftScope, grip: s.draftGrip,
      source: source,
      originalRarity: c.rarity,
      _consumedAtStart: true
    },
    time: calcModTime(c.baseId, s.draftMag, s.draftScope, s.draftGrip),
    extra: (typeof calcModExtra === 'function' ? calcModExtra(c.baseId, s.draftMag, s.draftScope, s.draftGrip) : 0),
    startTime: Date.now()
  });
  if(typeof save === 'function') save();
  window._wkState.selectedRawId = null;
  window._wkState.selectedBaseId = null;
  window._wkState.selectedRarity = null;
  window._wkState.draftMag = null;
  window._wkState.draftScope = null;
  window._wkState.draftGrip = null;
  _wkRender(document.getElementById('workbench-page'));
}

function openWorkbenchPage(){
  if(typeof preloadStaticAssets === 'function') preloadStaticAssets('base');
  _wkEnsureStyles();
  var p = document.getElementById('workbench-page');
  if(!p){
    p = document.createElement('div');
    p.id = 'workbench-page';
    (document.getElementById('content') || document.body).appendChild(p);
  }
  if(!window._wkState){
    window._wkState = { selectedRawId: null, selectedBaseId: null, selectedRarity: null, draftMag: null, draftScope: null, draftGrip: null };
  }
  _wkRender(p);
  p.classList.add('on');
  /* rev-fix-dock-scroll-delegate: 事件委托到 p，_wkRender 重建 DOM 后依然生效 */
  if(!p._wkScrollBound){
    p._wkScrollBound = true;
    var _ss = { active: false, drag: false, sx: 0, sy: 0, sl: 0, list: null };
    function _findDockList(e){
      var t = e.target;
      while(t && t !== p){
        if(t.classList && t.classList.contains('wk-dock-list')) return t;
        t = t.parentElement;
      }
      return null;
    }
    p.addEventListener('touchstart', function(e){
      var list = _findDockList(e);
      if(!list || !e.touches[0]) return;
      _ss.active = true; _ss.drag = false;
      _ss.sx = e.touches[0].clientX;
      _ss.sy = e.touches[0].clientY;
      _ss.sl = list.scrollLeft;
      _ss.list = list;
    }, { passive: true });
    p.addEventListener('touchmove', function(e){
      if(!_ss.active || !e.touches[0]) return;
      var dx = e.touches[0].clientX - _ss.sx;
      var dy = e.touches[0].clientY - _ss.sy;
      if(!_ss.drag && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) _ss.drag = true;
      if(_ss.drag){
        if(e.cancelable) e.preventDefault();
        _ss.list.scrollLeft = _ss.sl - dx;
      }
    }, { passive: false });
    p.addEventListener('touchend', function(){ _ss.active = false; _ss.drag = false; });
    p.addEventListener('touchcancel', function(){ _ss.active = false; _ss.drag = false; });
    p.addEventListener('mousedown', function(e){
      if(e.button !== 0) return;
      var list = _findDockList(e);
      if(!list) return;
      _ss.active = true; _ss.drag = false;
      _ss.sx = e.clientX; _ss.sy = e.clientY;
      _ss.sl = list.scrollLeft;
      _ss.list = list;
    });
    document.addEventListener('mousemove', function(e){
      if(!_ss.active) return;
      var dx = e.clientX - _ss.sx;
      var dy = e.clientY - _ss.sy;
      if(!_ss.drag && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) _ss.drag = true;
      if(_ss.drag){
        e.preventDefault();
        _ss.list.scrollLeft = _ss.sl - dx;
      }
    });
    document.addEventListener('mouseup', function(){ _ss.active = false; _ss.drag = false; });
  }
  /* rev-fix-dragstart: 兜底阻止 img 拖动 */
  if(!p._wkDragBound){
    p._wkDragBound = true;
    p.addEventListener('dragstart', function(e){
      if(e.target && e.target.tagName === 'IMG') e.preventDefault();
    });
  }
  if(window._wkTimer) clearInterval(window._wkTimer);
  window._wkTimer = setInterval(function(){
    var _p = document.getElementById('workbench-page');
    if(!_p || !_p.classList.contains('on')){ clearInterval(window._wkTimer); window._wkTimer = null; return; }
    _wkUpdateQueueProgress();
  }, 1000);
}

function closeWorkbenchPage(){
  var p = document.getElementById('workbench-page');
  if(p) p.classList.remove('on');
  if(window._wkTimer){ clearInterval(window._wkTimer); window._wkTimer = null; }
}

window.openWorkbenchPage = openWorkbenchPage;
window.closeWorkbenchPage = closeWorkbenchPage;

/* rev-fix-pageshell: 全屏頁一律註冊到 page-shell，
   分頁切換時由 PageShell.closeAllExcept 統一關閉（此前控制中心／工作台沒註冊，
   點底部導航不會退出頁面 —— 每次新增頁面都要補一份清單的坑就此消除）。 */
if(window.PageShell){
  window.PageShell.register('control', { open: openControlCenter, close: closeControlCenter, scrollKey: 'control' });
  window.PageShell.register('workbench', { open: openWorkbenchPage, close: closeWorkbenchPage, scrollKey: 'workbench' });
}
