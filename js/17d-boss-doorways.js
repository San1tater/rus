
'use strict';

/* 工廠單門洞原型。
   門洞取 STRATA 已存在的 frame 世界座標；玩家與 Boss 共用同一個通行計畫。
   通行只改連續 worldX，不切場景、不傳送，也不關閉任何傷害流程。 */
(function(){
  const INTERACT_RANGE_M = 7;
  const MIN_CLEARANCE_M = 0.25;
  const EPS = 0.000001;

  function stateOf(b){ return b && b._doorway ? b._doorway : null; }
  function enabled(b){
    const s = stateOf(b);
    return !!(s && b.active && !b.sweep);
  }
  function actorOf(b, actorId){
    return actorId && b._squad && b._squad.byId ? b._squad.byId[actorId] : null;
  }
  function xOf(b, key, actorId){
    if(key === 'player') return b.playerWorldX;
    const a = actorOf(b, actorId);
    return a ? a.worldX : b.bossWorldX;
  }
  function setX(b, key, value, actorId){
    if(key === 'player') b.playerWorldX = value;
    else {
      const a = actorOf(b, actorId);
      if(a) a.worldX = value;
      else b.bossWorldX = value;
    }
  }
  function other(key){ return key === 'player' ? 'boss' : 'player'; }
  function minGap(){
    return (typeof BOSS_MIN_GAP_M === 'number') ? BOSS_MIN_GAP_M : 2.5;
  }
  function sideAt(s, key, x, actorId, b){
    if(x < s.worldX - EPS) return -1;
    if(x > s.worldX + EPS) return 1;
    const a = key === 'boss' && b ? actorOf(b, actorId) : null;
    const remembered = key === 'player' ? s.playerSide : (a && typeof a._doorSide === 'number' ? a._doorSide : s.bossSide);
    return remembered || (key === 'player' ? -1 : 1);
  }
  function rememberSides(b, s){
    if(Math.abs(b.playerWorldX - s.worldX) > EPS){
      s.playerSide = b.playerWorldX < s.worldX ? -1 : 1;
      s.playerNode = s.playerSide < 0 ? 'main' : 'branch';
    }
    if(b._squad && Array.isArray(b._squad.actors)){
      for(const a of b._squad.actors){
        if(a.hp <= 0 || Math.abs(a.worldX - s.worldX) <= EPS) continue;
        a._doorSide = a.worldX < s.worldX ? -1 : 1;
        a._doorNode = a._doorSide < 0 ? 'main' : 'branch';
      }
      const active = s.plans.boss && actorOf(b, s.plans.boss.actorId);
      if(active) s.bossSide = active._doorSide;
      return;
    }
    if(Math.abs(b.bossWorldX - s.worldX) > EPS){
      s.bossSide = b.bossWorldX < s.worldX ? -1 : 1;
      s.bossNode = s.bossSide < 0 ? 'main' : 'branch';
    }
  }

  function init(b){
    if(!b) return null;
    b._doorway = null;
    if(b.sweep || String(b.bossId || '').replace(/_ii$/, '') !== 'factory_king') return null;
    if(typeof getBossStrataScene !== 'function') return null;
    const scene = getBossStrataScene(b.bossId);
    if(!scene || !scene.route || !Array.isArray(scene.route.els)) return null;
    const start = (typeof BOSS_WORLD_START === 'number') ? BOSS_WORLD_START : 95;
    const candidates = scene.route.els.filter(function(e){
      if(!e || e.t !== 'frame' || e.a !== 'door_factory' || typeof e.x !== 'number') return false;
      const x = e.x - scene.worldX;
      return x > 10 && x < start - 8;
    }).map(function(e){
      return { element:e, worldX:e.x - scene.worldX };
    }).sort(function(a, c){ return a.worldX - c.worldX; });
    if(!candidates.length) return null;
    const chosen = candidates[candidates.length - 1];
    const meta = (window.STRATA_META && window.STRATA_META[chosen.element.a]) || { w:1.7, h:2.45, y:0 };
    const entry = Math.max(1.3, (meta.w || 1.7) * 0.5 + 0.45);
    b._doorway = {
      id:'factory-door-prototype',
      asset:chosen.element.a,
      nodes:{ main:{ id:'main', side:-1 }, branch:{ id:'branch', side:1 } },
      playerNode:'main',
      bossNode:'branch',
      worldX:chosen.worldX,
      sceneWorldX:chosen.element.x,
      width:meta.w || 1.7,
      height:meta.h || 2.45,
      entryOffset:entry,
      holdOffset:entry + minGap() + MIN_CLEARANCE_M,
      occupant:null,
      sequence:0,
      playerSide:-1,
      bossSide:1,
      plans:{ player:null, boss:null },
      stats:{ requested:0, acquired:0, completed:0, cancelled:0, released:0, maxStep:0 }
    };
    return b._doorway;
  }

  function makePlan(b, s, key, speed, actorId){
    const x = xOf(b, key, actorId);
    const originSide = sideAt(s, key, x, actorId, b);
    const dir = -originSide;
    const fallback = key === 'player'
      ? ((typeof PLAYER_MOVE_SPEED_MPS === 'number') ? PLAYER_MOVE_SPEED_MPS : 5)
      : 1.4;
    const maxSpeed = (typeof PLAYER_MOVE_SPEED_MPS === 'number') ? PLAYER_MOVE_SPEED_MPS : 5;
    return {
      key:key,
      actorId:actorId || null,
      originSide:originSide,
      dir:dir,
      fromNode:originSide < 0 ? 'main' : 'branch',
      toNode:originSide < 0 ? 'branch' : 'main',
      holdX:s.worldX + originSide * s.holdOffset,
      exitX:s.worldX - originSide * s.entryOffset,
      speed:Math.max(0.4, Math.min(maxSpeed, Math.abs(speed) || fallback)),
      stage:'approach',
      sequence:++s.sequence,
      requestedAt:performance.now(),
      inputFreeUntil:performance.now() + 160,
      hurtPauseUntil:0,
      nextHurtPauseAt:0
    };
  }

  function requestPlayer(b){
    if(!enabled(b) || b.settling || b.playerHp <= 0) return false;
    const s = stateOf(b);
    if(s.plans.player) return true;
    if(Math.abs(b.playerWorldX - s.worldX) > INTERACT_RANGE_M) return false;
    const now = performance.now();
    if(b.consuming || b.reloading) return false;
    if(typeof window._battleMoveLock === 'function' && window._battleMoveLock(now) === 2) return false;
    s.plans.player = makePlan(b, s, 'player', (typeof PLAYER_MOVE_SPEED_MPS === 'number') ? PLAYER_MOVE_SPEED_MPS : 5);
    s.stats.requested++;
    if(typeof stopBattleMovement === 'function') stopBattleMovement();
    return true;
  }

  function requestBoss(b, speed, actor){
    if(!enabled(b) || b.settling || b.bossHp <= 0) return false;
    const s = stateOf(b);
    if(s.plans.boss) return true;
    if(b.bossDash || (b._atkTL && b._atkTL.active)) return false;
    const actorId = actor && actor.id ? actor.id : null;
    if(actor && actor.hp <= 0) return false;
    s.plans.boss = makePlan(b, s, 'boss', speed, actorId);
    s.stats.requested++;
    return true;
  }

  function release(b, s, key, cancelled){
    const p = s.plans[key];
    if(!p) return false;
    if(s.occupant === key){
      s.occupant = null;
      s.stats.released++;
    }
    s.plans[key] = null;
    if(cancelled) s.stats.cancelled++;
    if(key === 'boss' && b._a3ai) b._a3ai.vel = 0;
    if(key === 'boss' && p.actorId){ const a = actorOf(b, p.actorId); if(a) a._vx = 0; }
    return true;
  }

  function cancel(b, key){
    const s = stateOf(b);
    if(!s) return false;
    return release(b, s, key, true);
  }

  function finish(b){
    const s = stateOf(b);
    if(!s) return;
    s.plans.player = null;
    s.plans.boss = null;
    if(s.occupant){ s.occupant = null; s.stats.released++; }
    const el = document.getElementById('boss-doorway');
    if(el) el.classList.remove('on', 'active', 'busy');
  }

  function crosses(b, key, fromX, toX){
    const s = stateOf(b);
    if(!s || !isFinite(fromX) || !isFinite(toX) || fromX === toX) return false;
    if(Math.abs(fromX - s.worldX) <= EPS){
      /* 到門線後可以折返原側；只有繼續進入另一側才需要通行計畫。 */
      return (toX - s.worldX) * sideAt(s, key, fromX, null, b) < 0;
    }
    return (fromX < s.worldX && toX >= s.worldX) || (fromX > s.worldX && toX <= s.worldX);
  }

  /* 另一方正在通行時，只限制「繼續進入出口淨空區」的位移；
     已站在淨空區內時允許離開，不為了满足邊界而反向瞬移。 */
  function constrainOtherExit(b, s, key, fromX, toX){
    const p = s.plans[other(key)];
    if(!p || p.stage !== 'cross') return toX;
    if(p.dir * (fromX - s.worldX) <= 0) return toX;
    const boundary = p.exitX + p.dir * minGap();
    const violates = function(x){ return p.dir * (x - boundary) < -EPS; };
    if(!violates(toX)) return toX;
    if(violates(fromX)){
      const improves = p.dir * (toX - fromX) > 0;
      return improves ? toX : fromX;
    }
    return boundary;
  }

  function constrainOrder(b, key, fromX, toX){
    const gap = minGap(), s = stateOf(b);
    const bossPlan = s && s.plans.boss;
    const otherX = xOf(b, 'boss', bossPlan && bossPlan.actorId);
    if(key === 'player'){
      const limit = otherX - gap;
      if(toX <= limit) return toX;
      if(fromX > limit) return toX < fromX ? toX : fromX;
      return limit;
    }
    const limit = b.playerWorldX + gap;
    if(toX >= limit) return toX;
    if(fromX < limit) return toX > fromX ? toX : fromX;
    return limit;
  }

  function constrain(b, key, fromX, toX, speed, autoPlan, actor){
    const s = stateOf(b);
    if(!enabled(b) || !isFinite(toX)) return toX;
    let next = toX;
    const actorId = actor && actor.id ? actor.id : null;
    if(!s.plans[key] && crosses(b, key, fromX, next)){
      next = s.worldX;
      if(autoPlan !== false && key === 'boss') requestBoss(b, speed, actor);
    }
    next = constrainOtherExit(b, s, key, fromX, next);
    return next;
  }

  function canAcquire(b, s, p){
    if(s.occupant) return false;
    const otherKey = other(p.key);
    const otherPlan = s.plans[otherKey];
    const otherX = xOf(b, otherKey, otherPlan && otherPlan.actorId);
    if(Math.abs(otherX - s.worldX) < s.entryOffset + 0.05) return false;
    const gap = minGap();
    if(p.key === 'player' && p.exitX + gap > b.bossWorldX + EPS) return false;
    if(p.key === 'boss' && p.exitX < b.playerWorldX + gap - EPS) return false;
    if(p.dir * (otherX - s.worldX) > 0 && p.dir * (otherX - p.exitX) < gap - 0.05) return false;
    return true;
  }

  function paused(b, key, now, plan){
    if(key === 'player'){
      if(b._hurtUntil && now < b._hurtUntil && plan && now >= plan.nextHurtPauseAt){
        plan.nextHurtPauseAt = now + 450;
        plan.hurtPauseUntil = now + Math.min(120, Math.max(0, b._hurtUntil - now));
      }
      if(plan && now < plan.hurtPauseUntil) return true;
      if(b.consuming || b.reloading) return true;
      return typeof window._battleMoveLock === 'function' && window._battleMoveLock(now) === 2;
    }
    const a = plan && actorOf(b, plan.actorId);
    if(a) return !!((a._reloadEnd && now < a._reloadEnd) || (a._hurtUntil && now < a._hurtUntil) || (a._healUntil && now < a._healUntil));
    return !!((b._atkTL && b._atkTL.active) || b.bossDash ||
      (typeof battleBossAnim !== 'undefined' && battleBossAnim.name === 'hurt'));
  }

  function stepToward(current, target, speed, dt){
    const dx = target - current;
    const step = Math.max(0, speed * dt);
    if(Math.abs(dx) <= step) return target;
    return current + (dx > 0 ? step : -step);
  }

  function setBossMotion(b, actualDx, dt, actorId){
    const velocity = dt > 0 ? actualDx / dt : 0;
    const actor = actorOf(b, actorId);
    if(actor){ actor._vx = velocity; return; }
    if(!b._a3ai && typeof _bossAIState === 'function') _bossAIState(b);
    if(b._a3ai) b._a3ai.vel = velocity;
    if(Math.abs(actualDx) > EPS){
      const P = typeof _bossFinalParams === 'function' ? _bossFinalParams(b.bossId) : { stalk:1.2 };
      b.bossAnimRate = Math.max(0.4, Math.min(2.6, Math.abs(velocity) / Math.max(0.6, P.stalk || 1.2)));
      if(typeof _bossSetAnim === 'function') _bossSetAnim('walk');
    } else {
      b.bossAnimRate = 1;
      if(typeof battleBossAnim !== 'undefined' && battleBossAnim.name === 'walk' && typeof _bossSetAnim === 'function') _bossSetAnim('idle');
    }
  }

  function advance(b, s, p, dt, now){
    if(s.plans[p.key] !== p) return;
    const before = xOf(b, p.key, p.actorId);
    if(paused(b, p.key, now, p)){
      if(p.key === 'boss') setBossMotion(b, 0, dt, p.actorId);
      return;
    }

    if(p.stage === 'approach'){
      let next = stepToward(before, p.holdX, p.speed, dt);
      next = constrainOtherExit(b, s, p.key, before, next);
      next = constrainOrder(b, p.key, before, next);
      setX(b, p.key, next, p.actorId);
      if(Math.abs(next - p.holdX) <= 0.025) p.stage = 'wait';
    }
    if(p.stage === 'wait' && canAcquire(b, s, p)){
      s.occupant = p.key;
      p.stage = 'cross';
      s.stats.acquired++;
    }
    if(p.stage === 'cross'){
      const crossBefore = xOf(b, p.key, p.actorId);
      let next = stepToward(crossBefore, p.exitX, p.speed, dt);
      next = constrainOtherExit(b, s, p.key, crossBefore, next);
      next = constrainOrder(b, p.key, crossBefore, next);
      setX(b, p.key, next, p.actorId);
      if(Math.abs(next - p.exitX) <= EPS){
        setX(b, p.key, p.exitX, p.actorId);
        if(p.key === 'player'){
          s.playerNode = p.toNode;
          s.playerSide = -p.originSide;
        } else {
          s.bossNode = p.toNode;
          s.bossSide = -p.originSide;
          const a = actorOf(b, p.actorId);
          if(a){ a._doorNode = p.toNode; a._doorSide = -p.originSide; }
        }
        s.stats.completed++;
        release(b, s, p.key, false);
      }
    }

    const after = xOf(b, p.key, p.actorId);
    const actualDx = after - before;
    s.stats.maxStep = Math.max(s.stats.maxStep, Math.abs(actualDx));
    if(p.key === 'boss') setBossMotion(b, actualDx, dt, p.actorId);
  }

  function tick(b, dt, now){
    const s = stateOf(b);
    if(!s) return;
    if(!b.active || b.settling){ finish(b); return; }
    rememberSides(b, s);
    s._bossTickActive = !!s.plans.boss;
    const playerPlan = s.plans.player;
    if(playerPlan && b.moveDir !== 0 && now >= playerPlan.inputFreeUntil){
      release(b, s, 'player', true);
    }
    const plans = [s.plans.player, s.plans.boss].filter(Boolean).sort(function(a, c){ return a.sequence - c.sequence; });
    for(const p of plans) advance(b, s, p, Math.max(0, dt), now);
  }

  function mount(b){
    const scene = document.querySelector('.battle-scene');
    if(!scene) return null;
    let el = document.getElementById('boss-doorway');
    if(!el){
      el = document.createElement('div');
      el.id = 'boss-doorway';
      el.className = 'boss-doorway';
      el.innerHTML = '<div class="bub" id="boss-doorway-bub"><div class="in"><span>門</span></div></div>';
      scene.appendChild(el);
      const btn = document.getElementById('boss-doorway-bub');
      btn.addEventListener('pointerdown', function(e){
        if(e.button !== undefined && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        if(typeof battle !== 'undefined' && battle) requestPlayer(battle);
      }, { passive:false });
    }
    return el;
  }

  function updateUI(b){
    const s = stateOf(b);
    const el = document.getElementById('boss-doorway') || (s ? mount(b) : null);
    if(!el) return;
    if(!enabled(b) || b.settling){ el.classList.remove('on'); return; }
    const fx = document.getElementById('battle-fx');
    const H = fx ? fx.clientHeight : 500;
    const px = (typeof b.px === 'number') ? b.px : 0.25;
    const srw = b.sm && b.sm.screenRightWorld > 0 ? b.sm.screenRightWorld : 4.2;
    const xN = px + (s.worldX - b.playerWorldX) / srw * (1 - px);
    let yN = 0.62;
    const GEO = window.STRATA_CONST && window.STRATA_CONST.GEO;
    if(GEO && H > 0){
      const k = GEO.ppmSizeOf(H) * GEO.S_FAR;
      yN = GEO.GT - s.height * 0.52 * k / H;
    }
    const show = Math.abs(b.playerWorldX - s.worldX) <= INTERACT_RANGE_M && xN > 0.035 && xN < 0.965;
    el.classList.toggle('on', show);
    el.classList.toggle('active', !!s.plans.player);
    el.classList.toggle('busy', !!(s.occupant && s.occupant !== 'player'));
    el.style.left = (xN * 100) + '%';
    el.style.top = (yN * 100) + '%';
  }

  window.BossDoorways = {
    init:init,
    tick:tick,
    finish:finish,
    cancel:cancel,
    requestPlayer:requestPlayer,
    requestBoss:requestBoss,
    constrain:function(b, key, fromX, toX, speed){ return constrain(b, key, fromX, toX, speed, true, null); },
    constrainActor:function(b, actor, fromX, toX, speed){ return constrain(b, 'boss', fromX, toX, speed, true, actor); },
    requestActor:function(b, actor, speed){ return requestBoss(b, speed, actor); },
    hasActorPlan:function(b, actor){ const s = stateOf(b); return !!(s && s.plans.boss && actor && s.plans.boss.actorId === actor.id); },
    clip:function(b, key, fromX, toX){ return constrain(b, key, fromX, toX, 0, false, null); },
    crosses:function(b, key, fromX, toX){ return crosses(b, key, fromX, toX); },
    updateUI:updateUI,
    hasPlan:function(b, key){ const s = stateOf(b); return !!(s && s.plans[key]); },
    controlsBoss:function(b){ const s = stateOf(b); return !!(s && (s.plans.boss || s._bossTickActive)); },
    interactRange:INTERACT_RANGE_M
  };
})();
