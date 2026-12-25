'use strict';

/* 戰鬥回報：上方播具體結果，右側只列已獲得類別；不產生任何世界飄字。 */
const CF_TYPES = {
  penetration: { cat:'hit', label:'擊穿', priority:20 },
  shatter:     { cat:'hit', label:'碎彈', priority:12 },
  fragment:    { cat:'hit', label:'破片', priority:16 },
  coverHit:    { cat:'hit', label:'掩體', priority:18 },
  splash:      { cat:'hit', label:'濺射', priority:14 },
  trauma:      { cat:'crit', label:'弱點', priority:52 },
  critical:    { cat:'crit', label:'暴擊', priority:50 },
  armorBreak:  { cat:'crit', label:'破甲', priority:48 },
  kill:        { cat:'kill', label:'擊殺', priority:60 },
  annihilation:{ cat:'kill', label:'殲滅', priority:76 },
  blastKill:   { cat:'kill', label:'爆破', priority:70 },
  intercept:   { cat:'intercept', label:'攔截', priority:46 },
  armorBlock:  { cat:'intercept', label:'抵抗', priority:42 }
};
const CF_CATEGORIES = [
  { id:'hit', label:'命中' },
  { id:'kill', label:'擊殺' },
  { id:'intercept', label:'攔截' },
  { id:'crit', label:'弱點' }
];
const CF_STATE = {
  current: null, nextSession: 1, nextAttack: 1, attackIds: new WeakMap(), nextTarget: 1, targetIds: new WeakMap(),
  root: null, live: null, liveUntil: 0, liveStack: [], lastGridSignature: '', zone: null,
  buttons: Object.create(null), armorBefore: new WeakMap()
};

function cfEsc(value){
  return String(value == null ? '' : value).replace(/[&<>"']/g, function(ch){
    return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch];
  });
}
function cfNow(){ return _simNow(); }
function cfBossActive(){
  return typeof battle !== 'undefined' && !!battle && !!(battle.active || battle.settling);
}
function cfResolveScene(opts){
  if(opts && opts.scene) return opts.scene;
  const c = window._combat;
  /* 一般 Boss 回報明確帶 scene；無場景且非掃蕩戰鬥只可能來自探索。 */
  return c && c._sweep ? 'boss' : 'explore';
}
function cfSceneAccepted(scene){
  return scene === 'boss' ? cfBossActive() : !cfBossActive();
}
function cfSceneVisible(scene){
  if(typeof currentTab === 'undefined') return true;
  return scene === 'boss' ? currentTab === 'combat' : currentTab === 'explore';
}
function cfSyncVisibility(){
  if(!CF_STATE.root) return false;
  const session = CF_STATE.current;
  const visible = !!session && cfSceneVisible(session.scene);
  CF_STATE.root.style.display = visible ? 'block' : 'none';
  return visible;
}
function cfAttackKey(opts){
  const value = opts && (opts.attackId || opts.attack || (window._hitCtx && window._hitCtx.bullet) || window._lastBullet);
  if(!value) return '';
  if(typeof value === 'object'){
    if(!CF_STATE.attackIds.has(value)) CF_STATE.attackIds.set(value, CF_STATE.nextAttack++);
    return 'o' + CF_STATE.attackIds.get(value);
  }
  return 'i' + String(value);
}
function cfTargetKey(target, opts){
  if(opts && opts.targetId) return String(opts.targetId);
  if(target && target.id) return String(target.id);
  if(target && target.srv && target.srv.id) return String(target.srv.id);
  if(target && target.bossId) return 'boss:' + target.bossId;
  /* 同種敵人不是同一目標；無公開 id 時以物件身份分配穩定鍵。 */
  if(target && (typeof target === 'object' || typeof target === 'function')){
    if(!CF_STATE.targetIds.has(target)) CF_STATE.targetIds.set(target, CF_STATE.nextTarget++);
    return 'object:' + CF_STATE.targetIds.get(target);
  }
  return target ? String(target) : 'unknown';
}
function cfIcon(kind){
  const common = 'viewBox="0 0 32 32" aria-hidden="true" focusable="false"';
  /* 實心主輪廓在小尺寸仍保留辨識度；叉、勾與裂紋使用 evenodd 負形，而非細線描邊。 */
  const paths = {
    hit:'<circle cx="16" cy="16" r="9" fill="none" stroke="currentColor" stroke-width="2.3"/><path d="M16 1v7m0 16v7M1 16h7m16 0h7" fill="none" stroke="currentColor" stroke-width="2.3"/><path d="m16 11 5 5-5 5-5-5Z"/>',
    penetration:'<path d="M2 13h19V7l9 9-9 9v-6H2Z"/><path d="M7 3h4v7H7ZM7 22h4v7H7ZM14 3h3v4h-3ZM14 25h3v4h-3Z"/>',
    shatter:'<path d="M13 2h6l2 11-5 7-5-7Z"/><path d="m5 6 6 4-5 5-5-4Zm21-1-5 5 5 4 5-5ZM4 20l7 1-2 7-7-2Zm19 1 7-2 2 7-7 3ZM14 24h5l-1 7h-4Z"/>',
    fragment:'<path d="m5 5 8 3-4 8-8-4Zm17-3 8 6-6 7-7-8Zm-4 18 10-3 3 9-9 5ZM3 21l8-2 3 9-8 3Z"/><path d="m14 12 5-2 2 5-5 3Z"/>',
    coverHit:'<path d="M3 20h26v7H3ZM5 13h9v6H5Zm11 0h11v6H16ZM10 6h12v6H10Z"/>',
    splash:'<path d="M3 28a13 13 0 0 1 26 0h-6a7 7 0 0 0-14 0Z"/><path d="M16 2c-2 5-6 8-6 12a6 6 0 0 0 12 0c0-4-4-7-6-12ZM5 8C4 11 1 13 1 16a4 4 0 0 0 8 0c0-3-3-5-4-8Zm22 0c-1 3-4 5-4 8a4 4 0 0 0 8 0c0-3-3-5-4-8Z"/>',
    kill:'<path d="m16 3 11 6v14l-11 6-11-6V9Z" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="m11 11 10 10m0-10L11 21" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    annihilation:'<path d="m10 2 7 4v8l-7 4-7-4V6Z" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="m22 8 7 4v8l-7 4-7-4v-8Z" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="m16 16 8 5v9l-8 4-8-4v-9Z" fill="none" stroke="currentColor" stroke-width="2.1"/>',
    blastKill:'<path d="m16 1 4 8 8-5-2 9 6 3-8 4 4 8-9-2-3 7-4-8-9 5 3-10-6-3 9-3-3-9 8 4Z"/><path d="M16 10a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z"/>',
    intercept:'<path d="m16 2 12 5v9c0 8-5 12-12 14C9 28 4 24 4 16V7Zm-5 13 4 4 8-9 3 3-11 12-7-7Z"/>',
    armorBlock:'<path d="m16 2 12 5v9c0 8-5 12-12 14C9 28 4 24 4 16V7Zm-5 8v12h10V10Zm3 3h4v6h-4Z"/>',
    crit:'<path d="m16 1 4 9 9-4-4 9 7 5-10 1 1 10-7-7-7 7 1-10-10-1 7-5-4-9 9 4Z"/>',
    trauma:'<circle cx="16" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M7 28c1-7 4-10 9-10s8 3 9 10" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="m18 3-4 8 5 3-4 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    critical:'<path d="m16 1 5 10 10 5-10 5-5 10-5-10-10-5 10-5Zm0 12 2 3-2 3-2-3Z"/>',
    armorBreak:'<path d="m16 2 12 5v9c0 8-5 12-12 14C9 28 4 24 4 16V7Zm2 4-8 11 6 1-5 10 11-14-6-1Z"/>'
  };
  return '<svg ' + common + '><g fill-rule="evenodd" clip-rule="evenodd">' + (paths[kind] || paths.hit) + '</g></svg>';
}
function cfTypeCounts(session){
  const counts = Object.assign({}, session.typeCounts || {});
  /* 相容舊日誌：只從舊快照推導小類總數，不再保存或展示事件明細。 */
  if(!Object.keys(counts).length && Array.isArray(session.events)){
    for(const evt of session.events){
      if(evt && CF_TYPES[evt.type]) counts[evt.type] = (counts[evt.type] || 0) + (evt.count || 1);
    }
  }
  return counts;
}
function cfSessionTotal(session){
  return CF_CATEGORIES.reduce(function(total, cat){ return total + ((session.counts && session.counts[cat.id]) || 0); }, 0);
}
function cfPublicSession(session){
  return {
    id: session.id, scene: session.scene, startedAt: session.startedAt, endedAt: session.endedAt,
    counts: Object.assign({}, session.counts), typeCounts: cfTypeCounts(session)
  };
}
function cfCountText(counts){
  return CF_CATEGORIES.filter(function(c){ return (counts[c.id] || 0) > 0; }).map(function(c){ return c.label + '×' + fmtNum(counts[c.id]); }).join(' · ');
}
function cfFinalize(session){
  if(!session || session.finalized) return;
  session.finalized = true; session.endedAt = Date.now();
  if(cfSessionTotal(session) > 0 && typeof pushLog === 'function'){
    pushLog('戰績 · ' + cfCountText(session.counts), [], 'ribbons', { ribbon:cfPublicSession(session),scene:session.scene });
    if(typeof save === 'function') save();
  }
}
function cfFinish(){
  if(CF_STATE.current) cfFinalize(CF_STATE.current);
  CF_STATE.current = null; CF_STATE.live = null; CF_STATE.liveUntil = 0; CF_STATE.liveStack = [];
  CF_STATE.lastGridSignature = ''; CF_STATE.buttons = Object.create(null);
  if(CF_STATE.root && CF_STATE.root.parentNode) CF_STATE.root.parentNode.removeChild(CF_STATE.root);
  CF_STATE.root = null; CF_STATE.zone = null;
}
function cfBegin(scene){
  if(CF_STATE.current) cfFinalize(CF_STATE.current);
  CF_STATE.live = null; CF_STATE.liveUntil = 0; CF_STATE.liveStack = [];
  if(CF_STATE.root) cfRenderLive();
  const now = Date.now();
  CF_STATE.current = {
    id: CF_STATE.nextSession++, scene: scene || 'explore', startedAt: now, startedPerf: cfNow(), endedAt: 0,
    lastEventAt: cfNow(), finalized: false, counts: { hit:0, kill:0, intercept:0, crit:0 }, typeCounts: Object.create(null),
    events: [], reported: Object.create(null)
  };
  CF_STATE.lastGridSignature = '';
  if(CF_STATE.root){ cfRenderGrid(); cfSyncVisibility(); }
  return CF_STATE.current;
}

function cfEmit(type, opts){
  const def = CF_TYPES[type];
  if(!def) return null;
  opts = opts || {};
  const now = cfNow(), scene = cfResolveScene(opts);
  /* 只接收當前實際場景：探索殘餘不得切走 Boss，結束後的 Boss 殘餘也不得復活勛帶。 */
  if(!cfSceneAccepted(scene)) return null;
  let session = CF_STATE.current;
  if(!session || session.scene !== scene || now - session.lastEventAt > 10000) session = cfBegin(scene);
  session.lastEventAt = now;
  const attackKey = cfAttackKey(opts), targetKey = cfTargetKey(opts.target, opts);
  const dedup = attackKey && def.cat !== 'kill' ? attackKey + '|' + targetKey + '|' + type : '';
  if(dedup && session.reported[dedup]) return session.reported[dedup];
  const evt = {
    id: session.id + ':' + (session.events.length + 1), type: type, cat: def.cat, label: def.label,
    at: Date.now(), elapsed: Math.max(0, now - session.startedPerf), target: opts.targetName || targetKey,
    attack: attackKey, count: 1, detail: opts.detail || '', explosive: !!opts.explosive
  };
  session.events.push(evt);
  /* 殲滅是編組結果事件，不再把最後一名死者重複計入擊殺總數。 */
  if(type !== 'annihilation') session.counts[def.cat]++;
  session.typeCounts[type] = (session.typeCounts[type] || 0) + 1;
  if(dedup) session.reported[dedup] = evt;
  if(session.events.length > 100) session.events.splice(0, session.events.length - 100);
  cfPresent(evt, def.priority);
  return evt;
}
function cfKill(opts){
  opts = opts || {};
  const scene = cfResolveScene(opts);
  if(!cfSceneAccepted(scene)) return null;
  opts.scene = scene;
  const target = opts.target, session = CF_STATE.current;
  const deathId = target && (target.bossMemberId || target.id);
  if(deathId && session && session.reported['death|' + deathId]) return null;
  const emitted = cfEmit(opts.explosive ? 'blastKill' : 'kill', opts);
  if(deathId && session) session.reported['death|' + deathId] = true;
  /* 殲滅是編組結果：同一戰鬥事件至少有兩名敵人，且已全部死亡。
     最後一名敵人死亡時額外記一次，與攻擊方式及時間間隔無關。 */
  const ev = target && typeof window._getEnemyEvent === 'function' ? window._getEnemyEvent(target) : null;
  if(ev && !ev._cfAnnihilated && Array.isArray(ev.content) && ev.content.length >= 2 && ev.content.every(function(enemy){ return enemy && enemy.hp <= 0; })){
    ev._cfAnnihilated = true;
    cfEmit('annihilation', opts);
  }
  return emitted;
}
function cfOutcome(target, result, opts){
  opts = opts || {}; result = result || {};
  opts.target = target;
  const hpLost = result.hpLost || 0, armorLost = result.armorLost || 0;
  const previousArmor = target && typeof target.armor === 'number' && CF_STATE.armorBefore.has(target) ? CF_STATE.armorBefore.get(target) : null;
  const friendly = target && (target.isPlayer || target.isPassenger || target.isVehicle || target.isGuard);
  if(target && typeof target.armor === 'number') CF_STATE.armorBefore.set(target, target.armor);
  if(result.intercepted) cfEmit('intercept', opts);
  if(result.hits === 0) return;
  if(friendly){
    if(result.penetrated === false || (hpLost <= 0 && armorLost > 0)) cfEmit('armorBlock', opts);
    return;
  }
  /* 掩體是實體命中目標，不是人物 miss；沿用同一發彈與同一掩體的去重。 */
  if(result.coverHit){ cfEmit('coverHit', opts); return; }

  /* 每個成立條件獨立入帳；致死不再吞掉弱點、暴擊、破甲、破片或濺射。 */
  const part = result.part || opts.part || (window._hitCtx && window._hitCtx.part);
  const weak = opts.weakPoint || part === 'head' || part === 'face' || part === 'chest' || part === 'torso' || part === 'vitals' || part === 'core';
  /* 弱點提示必須真的造成傷害才成立：被護甲完全吸收的命中不算傷害，也就不該掛弱點標記。 */
  const _hpLost = (result && typeof result.hpLost === 'number') ? result.hpLost
    : (typeof opts.hpLost === 'number' ? opts.hpLost : 0);
  if(opts.moduleDestroyed || result.moduleDestroyed || (weak && _hpLost > 0)) cfEmit('trauma', opts);
  if(opts.crit || result.crit) cfEmit('critical', opts);
  if(target && typeof target.armor === 'number' && target.armor <= 0 && ((previousArmor !== null && previousArmor > 0) || armorLost > 0)) cfEmit('armorBreak', opts);
  if(opts.fragment || result.fragments > 0) cfEmit('fragment', opts);
  if(opts.splash || result.blastHp > 0) cfEmit('splash', opts);
  if(result.penetrated === true || hpLost > 0) cfEmit('penetration', opts);
  else if(result.penetrated === false || hpLost <= 0) cfEmit('shatter', opts);

  if(target && target.hp <= 0 && !target._cfDeathReported){
    target._cfDeathReported = true;
    opts.targetName = opts.targetName || target.name || target.bossName || target.eid;
    cfKill(opts);
  }
}
function cfLegacyOutcome(target, cls, opts){
  opts = opts || {};
  if(cls === 'miss' || cls === 'heal') return;
  const result = opts.result ? Object.assign({}, opts.result) : {};
  if(!opts.result){
    if(cls === 'armor') result.penetrated = false;
    else if(cls !== 'crit') result.penetrated = true;
  }
  opts.crit = opts.crit || cls === 'crit';
  cfOutcome(target, result, opts);
}
function cfPresent(evt, priority){
  const scene = CF_STATE.current ? CF_STATE.current.scene : 'explore';
  if(!cfSceneVisible(scene)) return;
  cfMount(); cfRenderGrid();
  const now = cfNow(), ttl = priority >= 60 ? 1200 : 800;
  let item = null;
  for(const candidate of CF_STATE.liveStack){
    if(candidate.event.type === evt.type){ item = candidate; break; }
  }
  if(item){
    /* 同類事件只續時與加數；原始事件仍逐筆入帳，不能為了少一條勛帶少算命中。 */
    item.event.count += evt.count || 1;
    item.event.elapsed = evt.elapsed;
    item.event.at = evt.at;
    item.until = now + ttl;
  } else {
    item = { event:Object.assign({}, evt, { count:evt.count || 1 }), priority:priority, until:now + ttl, node:null };
    CF_STATE.liveStack.push(item);
  }
  /* 優先級只改變即時展示順序，不影響任何事件的入帳與統計。 */
  CF_STATE.liveStack.sort(function(a,b){ return a.priority - b.priority || a.event.elapsed - b.event.elapsed; });
  CF_STATE.live = CF_STATE.liveStack[CF_STATE.liveStack.length - 1]; CF_STATE.liveUntil = CF_STATE.live.until;
  cfRenderLive();
}
function cfTick(now){
  now = typeof now === 'number' ? now : cfNow();
  const before = CF_STATE.liveStack.length;
  CF_STATE.liveStack = CF_STATE.liveStack.filter(function(item){ return now < item.until; });
  if(CF_STATE.liveStack.length !== before){
    CF_STATE.live = CF_STATE.liveStack[CF_STATE.liveStack.length - 1] || null;
    CF_STATE.liveUntil = CF_STATE.live ? CF_STATE.live.until : 0;
    cfRenderLive();
  }
  const session = CF_STATE.current;
  if(session && now - session.lastEventAt > 10000){
    cfFinish();
  } else if(session) {
    cfMount(); cfRenderGrid(); cfSyncVisibility();
  }
}
function cfSnapshot(){
  const s = CF_STATE.current;
  return {
    current: s ? cfPublicSession(s) : null,
    live: CF_STATE.live ? { type: CF_STATE.live.event.type, label: CF_STATE.live.event.label, count: CF_STATE.live.event.count } : null,
    liveUntil: CF_STATE.liveUntil, liveCount: CF_STATE.liveStack.length,
    gridSignature: CF_STATE.lastGridSignature
  };
}

function cfMount(){
  const scene = CF_STATE.current ? CF_STATE.current.scene : 'explore';
  if(!cfSceneVisible(scene)) return;
  const zone = document.getElementById('zone1');
  if(!zone) return;
  if(CF_STATE.root && CF_STATE.root.isConnected && CF_STATE.zone === zone){
    cfSyncVisibility(); return;
  }
  const root = document.createElement('div');
  root.id = 'combat-feedback'; root.setAttribute('aria-live', 'polite');
  root.innerHTML = '<div class="cf-live" id="combat-feedback-live"></div><div class="cf-grid" id="combat-feedback-grid"></div>';
  zone.appendChild(root); CF_STATE.root = root; CF_STATE.zone = zone;
  CF_STATE.buttons = Object.create(null);
  for(const category of CF_CATEGORIES){
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'cf-ribbon cf-cell'; btn.dataset.cat = category.id;
    btn.dataset.type = category.id;
    btn.setAttribute('aria-label', category.label + '戰績詳情');
    btn.innerHTML = '<span class="cf-icon">' + cfIcon(btn.dataset.type) + '</span><span class="cf-cat">' + category.label + '</span><span class="cf-count">0</span>';
    btn.addEventListener('click', function(){ cfOpenCategory(category.id); });
    CF_STATE.buttons[category.id] = btn;
  }
  cfRenderLive(); CF_STATE.lastGridSignature = ''; cfRenderGrid();
}
function cfRenderLive(){
  if(!CF_STATE.root) return;
  const el = CF_STATE.root.querySelector('#combat-feedback-live'), stack = CF_STATE.liveStack;
  if(!stack.length){
    el.style.display = 'none';
    while(el.firstChild) el.removeChild(el.firstChild);
    return;
  }
  const keep = new Set();
  for(let index = 0; index < stack.length; index++){
    const item = stack[index], evt = item.event;
    let node = item.node;
    if(!node){
      /* 建立一次，之後只改文字與位置；高幀率或連射都不重播進場動畫。 */
      node = document.createElement('div');
      node.className = 'cf-ribbon cf-live-ribbon cf-live-item cf-live-new';
      node.dataset.type = evt.type;
      node.innerHTML = '<span class="cf-icon">' + cfIcon(evt.type) + '</span><span class="cf-live-label">' + cfEsc(evt.label) + '</span><span class="cf-live-count"></span>';
      node._cfCount = node.querySelector('.cf-live-count');
      item.node = node;
    }
    keep.add(node);
    const count = evt.count || 1;
    if(node._cfCountValue !== count){
      node._cfCountValue = count;
      node._cfCount.textContent = count > 1 ? '×' + fmtNum(count) : '';
    }
    const depth = stack.length - 1 - index;
    node.style.setProperty('--cf-shift', (-depth * 7) + 'px');
    node.style.setProperty('--cf-opacity', Math.max(.42, 1 - depth * .14).toFixed(2));
    node.style.zIndex = String(index + 1);
    node.setAttribute('aria-label', evt.label + (count > 1 ? '×' + count : ''));
    /* 同父節點內調整順序，不移除再建立；同類加數時通常連這一步也不需要。 */
    if(el.children[index] !== node) el.insertBefore(node, el.children[index] || null);
  }
  Array.from(el.children).forEach(function(node){ if(!keep.has(node)) el.removeChild(node); });
  el.dataset.type = stack[stack.length - 1].event.type;
  el.style.display = 'block';
}
function cfRenderGrid(){
  if(!CF_STATE.root) return;
  const session = CF_STATE.current;
  if(!session){ CF_STATE.root.style.display = 'none'; return; }
  CF_STATE.root.dataset.scene = session.scene; cfSyncVisibility();
  const signature = session.id + '|' + cfCountText(session.counts);
  if(signature === CF_STATE.lastGridSignature) return;
  CF_STATE.lastGridSignature = signature;
  const grid = CF_STATE.root.querySelector('#combat-feedback-grid');
  if(!grid) return;
  for(const category of CF_CATEGORIES){
    const btn = CF_STATE.buttons[category.id], count = session.counts[category.id] || 0;
    if(!btn) continue;
    btn.querySelector('.cf-count').textContent = '×' + fmtNum(count);
    if(count > 0){
      btn.hidden = false;
      /* 每次依固定大類順序重排；後獲得的大類不能插亂 2×2 的格位順序。 */
      grid.appendChild(btn);
    } else {
      btn.hidden = true;
      if(btn.parentNode === grid) btn.remove();
    }
  }
}
function cfSummaryRibbons(session, category){
  const typeCounts = cfTypeCounts(session), counts = session.counts || {};
  let body = '';
  for(const cat of CF_CATEGORIES){
    if(category && cat.id !== category) continue;
    const count = counts[cat.id] || 0;
    if(count <= 0) continue;
    const type = cat.id;
    body += '<div class="cf-stat-group" data-cat="' + cat.id + '">'
      + '<div class="cf-ribbon cf-stat-ribbon cf-stat-category" data-type="' + type + '"><span class="cf-stat-icon">' + cfIcon(cat.id) + '</span><span class="cf-stat-label">' + cat.label + '</span><span class="cf-stat-count">×' + fmtNum(count) + '</span></div>'
      + '<div class="cf-stat-subtypes">';
    for(const subtype in CF_TYPES){
      const def = CF_TYPES[subtype], subCount = typeCounts[subtype] || 0;
      if(def.cat !== cat.id || subCount <= 0) continue;
      body += '<div class="cf-ribbon cf-stat-ribbon cf-stat-subtype" data-type="' + subtype + '"><span class="cf-stat-icon">' + cfIcon(subtype) + '</span><span class="cf-stat-label">' + def.label + '</span><span class="cf-stat-count">×' + fmtNum(subCount) + '</span></div>';
    }
    body += '</div></div>';
  }
  return body || '<div class="empty-hint">暫無勛帶</div>';
}
function cfOpenCategory(category){
  const session = CF_STATE.current;
  if(session) cfOpenSession(session, category, null);
}
function cfOpenSession(session, category, onReturn){
  if(!session) return;
  const cat = category ? CF_CATEGORIES.find(function(c){ return c.id === category; }) : null;
  const title = cat ? '戰績 · ' + cat.label : '戰績';
  const body = '<div class="cf-detail cf-stats">' + cfSummaryRibbons(session, category) + '</div>';
  openModal({ title: title, body: body, onClose: function(){
    if(typeof onReturn === 'function') onReturn(); else closeModal();
  }});
}
window.CombatFeedback = {
  begin: cfBegin,
  finish: cfFinish,
  emit: cfEmit,
  outcome: cfOutcome,
  legacyOutcome: cfLegacyOutcome,
  tick: cfTick,
  snapshot: cfSnapshot,
  openSession: cfOpenSession,
  openCategory: cfOpenCategory
};
