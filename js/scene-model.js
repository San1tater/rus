/* 共用場景模型：遊戲與編輯器只從這裡取得支撐、投影、遮擋及運動規則。 */
function initSceneModel(G) {
  'use strict';

  var WALLMOUNT = {
    wall_stain: 1, poster: 1, graffiti: 1, wall_num: 1, extinguisher: 1,
    conduit: 1, duct: 1, cable_tray: 1, lamp_cage: 1, ceiling_lamp: 1,
    rad_sign: 1, biohazard: 1, ladder: 1, vent_fan: 1, pipe_run: 1,
    reactor_pipe: 1, catwalk: 1, monitor_bank: 1
  };
  var HANG = { chain_hook: 1, crane_hook: 1, ceiling_lamp: 1, lamp_cage: 1 };
  var ACTOR_Z = { back: 1, cover: 4, player: 5, near: 6, passenger: 6, corpse: 8, front: 10 };
  var BOSS_ACTOR_Z = { back: 1, cover: 4, corpse: 8, player: 5, near: 6, passenger: 6, front: 10, fx: 11 };
  var ACTOR_BOTTOM = { player: .95, passenger: .98, corpse: 1, foreground: 1.055 };
  var GROUND_LINE = .94; // 原始 groundline 標記；實際遮蔽由各地面深度平面決定。

  function planeTable(GEO) {
    return {
      far: { id: 'far', scale: GEO.S_FAR, contactY: GEO.GT },
      walk: { id: 'walk', scale: 1, contactY: GEO.WALK },
      near: { id: 'near', scale: GEO.S_NEAR, contactY: GEO.NEAR },
      wall: { id: 'wall', scale: GEO.S_FAR, contactY: GEO.GT },
      foreground: { id: 'foreground', scale: GEO.S_FORE, contactY: 1 + GEO.FORE_CROP }
    };
  }

  function plane(GEO, id) {
    var table = planeTable(GEO);
    return table[id] || table.far;
  }

  /* 所有世界內容共用一個相機容器；HUD 留在容器外，不參與開火衝量。 */
  function worldRoot(zone) {
    if (!zone) return null;
    return zone.querySelector('.world-camera') || zone;
  }

  var WORLD_SCROLL_SCALE = 1;
  function projectX(planeDef, worldX, cameraX, heroPx, ppm) {
    return heroPx + (worldX - cameraX) * ppm * WORLD_SCROLL_SCALE;
  }

  /* 地面 z（公尺，正值向畫面前方）與屏幕 y 的唯一換算。 */
  function groundZFromOffset(offset, ppm) {
    return ppm > 0 ? (offset || 0) / ppm : 0;
  }
  function groundScreenY(z, baseY, ppm) {
    return baseY + (z || 0) * ppm;
  }
  function groundYRatio(z, baseRatio, ppm, height) {
    return baseRatio + (z || 0) * ppm / Math.max(1, height || 1);
  }

  /* 屏幕底邊越低，圖層越靠上。所有角色與上下車共用同一套底邊閾值，
     不以登車、掃蕩、開火或玩家是否隱藏建立另一套深度。 */
  function layerForBottom(bottom) {
    if (!isFinite(bottom)) bottom = ACTOR_BOTTOM.player;
    if (bottom <= ACTOR_BOTTOM.player) return ACTOR_Z.player - 1;
    if (bottom <= ACTOR_BOTTOM.passenger) return ACTOR_Z.passenger;
    if (bottom <= ACTOR_BOTTOM.corpse) return ACTOR_Z.corpse - 1;
    /* 到達實體前景後封頂在下一層；車體永遠低於前景、效果與 UI。 */
    return ACTOR_Z.front - 1;
  }

  function vehicleLayer(btr) {
    var height = btr && btr.height > 0 ? btr.height : 1;
    var ppm = height * .58 / 1.7;
    var z = btr ? groundZFromOffset(btr.yOffset || 0, ppm) : 0;
    /* 所有上下車都共用同一底邊排序；視覺晃動不構成物理深度。 */
    return layerForBottom(groundYRatio(z, ACTOR_BOTTOM.player, ppm, height));
  }

  /* 接觸模型只決定物理位置與遮蔽平面；渲染器不再按素材或快取群組另猜規則。 */
  function compileProp(p, pm, GEO, H, ph) {
    var planeDef = plane(GEO, p.d);
    var baseY = planeDef.contactY * H;
    var contact = pm.c == null ? 1 : pm.c;
    var raised = !!p.y;
    var embedRatio = 0;
    if (p.sink != null) embedRatio = p.sink;
    else if (!raised && contact >= 1) {
      if (pm.embed != null) embedRatio = pm.embed;
      else {
        embedRatio = pm.h >= 3 ? .06 : (pm.h >= 2 ? .04 : .025);
        embedRatio = Math.max(embedRatio, 2 / Math.max(1, ph));
      }
    }
    var lift = (p.y || 0) * ph / Math.max(.0001, pm.h);
    var contactY = baseY - lift + embedRatio * ph;
    return {
      plane: planeDef,
      support: raised ? (p.mount ? 'host' : (WALLMOUNT[p.a] ? 'wall' : 'ceiling')) : 'ground',
      contactY: contactY,
      top: contactY - contact * ph,
      embedRatio: embedRatio,
      supportY: baseY
    };
  }

  function motionStep(input) {
    var elapsed = Math.max(0, input.elapsed || 0);
    var width = Math.max(0, input.width || 0), ppm = Math.max(0, input.ppm || 0);
    var screenDelta = ppm > 0 ? ((input.screenX - input.previousScreenX) * width / ppm) : 0;
    var worldDelta = screenDelta + (input.cameraSpeed || 0) * elapsed;
    var worldVelocity = elapsed > 0 ? worldDelta / elapsed : 0;
    var depthDelta = input.depthDelta || 0;
    var travelDelta = Math.hypot(worldDelta, depthDelta);
    if (worldDelta < 0 || (worldDelta === 0 && depthDelta < 0)) travelDelta = -travelDelta;
    var travelVelocity = elapsed > 0 ? travelDelta / elapsed : 0;
    var maxSpeed = Math.max(0, input.maxSpeed || 0);
    var ratio = maxSpeed > 0 ? Math.min(1, Math.abs(travelVelocity) / maxSpeed) : 0;
    return {
      worldDelta: worldDelta,
      worldVelocity: worldVelocity,
      depthDelta: depthDelta,
      travelDelta: travelDelta,
      travelVelocity: travelVelocity,
      ratio: ratio,
      phaseDelta: Math.min(.05, elapsed) * ratio
    };
  }

  /* 速度由載具動力學狀態直接發佈，不再使用相位目標速度表。 */

  function speedStep(current, target, dt, dynamics) {
    current = current || 0;
    target = target || 0;
    if (!dynamics) {
      var k = Math.min(1, Math.max(0, dt || 0) * 8);
      var next = current + (target - current) * k;
      return Math.abs(next - target) < .01 ? target : next;
    }
    var sameDirection = !current || !target || Math.sign(current) === Math.sign(target);
    var accelerating = sameDirection && Math.abs(target) > Math.abs(current);
    var rate = accelerating ? dynamics.accel : dynamics.brake;
    var delta = rate * Math.max(0, dt || 0);
    return target > current ? Math.min(target, current + delta) : Math.max(target, current - delta);
  }

  /* 以可加減速運動接近固定位置；巡航速度受剩餘剎車距離限制，不靠 easing 寫位置。 */
  function moveAxis(position, speed, target, dt, maxSpeed, dynamics) {
    var elapsed = Math.max(0, dt || 0);
    var brake = Math.max(.0001, dynamics && dynamics.brake || 1);
    var distance = target - position;
    var direction = Math.sign(distance);
    var cruise = direction * Math.min(Math.abs(maxSpeed || 0), Math.sqrt(2 * brake * Math.abs(distance)));
    var nextSpeed = speedStep(speed, cruise, elapsed, dynamics);
    var nextPosition = position + ((speed || 0) + nextSpeed) * .5 * elapsed;
    var crossed = direction > 0 ? nextPosition >= target : (direction < 0 ? nextPosition <= target : true);
    if (crossed && Math.abs(distance) <= Math.max(.0001, Math.abs(maxSpeed || 0) * elapsed + .0001)) {
      nextPosition = target;
      if (Math.abs(nextSpeed) <= Math.sqrt(2 * brake * .0001) + brake * elapsed) nextSpeed = 0;
    }
    return {
      position: nextPosition,
      speed: nextSpeed,
      done: Math.abs(target - nextPosition) <= .0001 && Math.abs(nextSpeed) <= .01
    };
  }

  function vehicleDynamics(def) {
    var road = def && def.speedRoad || 80, reverse = def && def.speedRev || Math.max(5, road / 4);
    var accel = def && (def.accel || def.acceleration) || road / 5;
    return {
      accel: accel,
      brake: def && (def.brake || def.braking) || Math.max(reverse / 2, accel * 2)
    };
  }

  /* 載具唯一的相位／動力學狀態機。呼叫者提供目前狀態，函式只積分與回報完成條件。 */
  function driveStep(state, cfg) {
    var dt = Math.min(.1, Math.max(0, cfg.dt || 0));
    var next = {
      phase: state.phase,
      phaseT: state.phaseT + dt,
      x: state.x,
      yOffset: state.yOffset,
      vehicleSpeed: state.vehicleSpeed,
      xSpeed: state.xSpeed,
      zSpeed: state.zSpeed
    };
    var road = Math.max(0, cfg.roadSpeed || 0), walk = Math.max(0, cfg.walkSpeed || 0);
    var engagement = cfg.engagementFactor == null ? 1 : cfg.engagementFactor;
    var inSweep = !!cfg.inSweep, phase = state.phase;
    var targetSpeed = 0;
    if (phase === 'leave') targetSpeed = walk;
    else if (phase === 'sink' || phase === 'center' || phase === 'support') targetSpeed = road * engagement;
    else if (phase === 'sweepOut') targetSpeed = road;
    next.vehicleSpeed = speedStep(next.vehicleSpeed, targetSpeed, dt, cfg.dynamics);

    var ppm = Math.max(.0001, cfg.ppm || 1), width = Math.max(1, cfg.width || 1);
    var screenScale = ppm / width;
    var xDynamics = { accel: cfg.dynamics.accel * screenScale, brake: cfg.dynamics.brake * screenScale };
    var zDynamics = { accel: cfg.dynamics.accel * ppm, brake: cfg.dynamics.brake * ppm };
    var xMax = Math.max(.01, road * screenScale);
    var zMax = Math.max(.12, Math.min(.8, road * .03)) * ppm;
    function moveX(target) {
      var step = moveAxis(next.x, next.xSpeed, target, dt, xMax, xDynamics);
      next.x = step.position; next.xSpeed = step.speed; return step.done;
    }
    function moveZ(target) {
      var step = moveAxis(next.yOffset, next.zSpeed, target, dt, zMax, zDynamics);
      next.yOffset = step.position; next.zSpeed = step.speed; return step.done;
    }
    function stopped(value) { return Math.abs(value) <= .01; }

    var result = { state: next, nextPhase: null, finished: false };
    if (phase === 'enter') {
      var entered = moveX(cfg.doorX); moveZ(0);
      if (entered && stopped(next.vehicleSpeed)) result.nextPhase = 'arrive';
    } else if (phase === 'arrive') {
      moveX(cfg.doorX); moveZ(0);
      if (next.phaseT >= cfg.arriveDur) result.nextPhase = 'sink';
    } else if (phase === 'sink') {
      moveX(cfg.doorX);
      if (moveZ(cfg.sinkOffset)) result.nextPhase = 'center';
    } else if (phase === 'center') {
      var centered = moveX(cfg.centerPX); moveZ(cfg.sinkOffset);
      if (centered) result.nextPhase = 'support';
    } else if (phase === 'support') {
      moveX(cfg.centerPX); moveZ(cfg.sinkOffset);
      if (next.phaseT >= cfg.supportDur && !inSweep) result.nextPhase = 'lift';
    } else if (phase === 'lift') {
      var atDoor = moveX(cfg.doorX), raised = moveZ(0);
      if (atDoor && raised && stopped(next.vehicleSpeed)) result.nextPhase = 'exit';
    } else if (phase === 'exit') {
      moveX(cfg.doorX); moveZ(0);
      if (next.phaseT >= cfg.exitDur) result.nextPhase = 'leave';
    } else if (phase === 'leave') {
      var left = moveX(1.5); moveZ(0);
      if (left) result.finished = true;
    } else if (phase === 'wreckPause') {
      var oldXSpeed = next.xSpeed;
      next.xSpeed = speedStep(oldXSpeed, 0, dt, xDynamics);
      next.x += (oldXSpeed + next.xSpeed) * .5 * dt;
      var wreckRaised = moveZ(0);
      if (!inSweep && next.phaseT >= 2 && wreckRaised && stopped(next.vehicleSpeed) && stopped(next.xSpeed)) result.nextPhase = 'wreck';
    } else if (phase === 'sweepOut') {
      var oldSweepSpeed = next.xSpeed;
      next.xSpeed = speedStep(oldSweepSpeed, xMax, dt, xDynamics);
      next.x += (oldSweepSpeed + next.xSpeed) * .5 * dt;
      if (next.x * width > width + 24) result.finished = true;
    }
    return result;
  }

  function steeringRatio(yOffset, previousYOffset, elapsed, sinkOffset) {
    if (elapsed <= 0 || sinkOffset <= 0) return 0;
    return Math.min(1, Math.abs(yOffset - previousYOffset) / sinkOffset * 2);
  }

  function vehicleLengthMeters(vid) {
    var ann = G.VEHICLE_ANNOTATIONS && G.VEHICLE_ANNOTATIONS[vid];
    var realH = G.VEHICLE_REAL_HEIGHTS && G.VEHICLE_REAL_HEIGHTS[vid] || 2.5;
    if (!ann || !ann.imageSize || !ann.imageSize.h) return realH * 2.5;
    return realH * ann.imageSize.w / ann.imageSize.h;
  }

  function wheelRadiusMeters(vid, wheel) {
    return (wheel && wheel.r || 0) * vehicleLengthMeters(vid);
  }

  function rollingRotation(vid, wheel, distance) {
    var radius = wheelRadiusMeters(vid, wheel);
    return radius > 0 ? distance / radius : 0;
  }

  function validateWorld(data, meta) {
    var issues = [], stats = { props: 0, raised: 0, frames: 0, lamps: 0 };
    function nodeAt(rt, x) {
      for (var i = 0; i < rt.nodes.length; i++) {
        var n = rt.nodes[i]; if (x >= n.x0 - .01 && x <= n.x1 + .01) return n;
      }
      return null;
    }
    function hasGround(rt, x) {
      for (var i = 0; i < rt.els.length; i++) {
        var e = rt.els[i]; if (e.t === 'ground' && x >= e.x0 - .05 && x <= e.x1 + .05) return true;
      }
      return false;
    }
    function wallAt(rt, x) {
      var best = null;
      for (var i = 0; i < rt.els.length; i++) {
        var e = rt.els[i]; if (e.t !== 'wall' || e.a === 'wall_fence') continue;
        if (x >= e.x0 - .01 && x <= e.x1 + .01 && (!best || e.h > best.h)) best = e;
      }
      return best;
    }
    function issue(rt, e, reason, extra) {
      issues.push({ region: rt.region, route: rt.route, asset: e.a, x: e.x == null ? e.x0 : e.x, reason: reason, detail: extra || null });
    }
    for (var rg in data) {
      var routes = data[rg];
      for (var r = 0; r < routes.length; r++) {
        var rt = routes[r];
        for (var i = 0; i < rt.els.length; i++) {
          var e = rt.els[i], m = meta[e.a];
          if (e.t === 'prop') {
            stats.props++;
            if (!m) { issue(rt, e, 'missing-meta'); continue; }
            var actorDepth = !e.combatCover && (e.d === 'near' || m.st || (m.c != null && m.c < 1));
            if (actorDepth && e.d !== 'far') { issue(rt, e, 'actor-depth-prop'); continue; }
            if (!e.y && !hasGround(rt, e.x)) issue(rt, e, 'no-ground');
            if (e.y) {
              stats.raised++;
              if (e.mount) {
                var host = null;
                for (var h = 0; h < rt.els.length; h++) {
                  var q = rt.els[h];
                  if (q.t === 'prop' && q.a === e.mount && Math.abs(q.x + (e.mdx || 0) - e.x) < .02) { host = q; break; }
                }
                if (!host) issue(rt, e, 'missing-mount');
              } else if (WALLMOUNT[e.a]) {
                var w = wallAt(rt, e.x), need = e.y + m.h * .5;
                if (!w || Math.max(w.h, w.h1) < need - .1) issue(rt, e, 'insufficient-wall', need);
              } else if (HANG[e.a]) {
                var n = nodeAt(rt, e.x); if (!n || !n.env || !n.env.ceil) issue(rt, e, 'no-ceiling');
              } else issue(rt, e, 'unclassified-raised');
            }
          } else if (e.t === 'frame') {
            stats.frames++;
            var fw = wallAt(rt, e.x);
            if (!m || !hasGround(rt, e.x) || !fw || Math.max(fw.h, fw.h1) < m.h - .1) issue(rt, e, 'unsupported-frame');
          } else if (e.t === 'lamp') {
            stats.lamps++;
            var ln = nodeAt(rt, e.x); if (!ln || !ln.env || !ln.env.ceil) issue(rt, e, 'unsupported-lamp');
          }

        }
      }
    }
    return { ok: issues.length === 0, issues: issues, stats: stats };
  }

  G.SceneModel = {
    actorZ: ACTOR_Z,
    bossActorZ: BOSS_ACTOR_Z,
    actorBottom: ACTOR_BOTTOM,
    layerForBottom: layerForBottom,
    groundLine: GROUND_LINE,
    planes: planeTable,
    plane: plane,
    worldRoot: worldRoot,
    projectX: projectX,
    groundZFromOffset: groundZFromOffset,
    groundScreenY: groundScreenY,
    groundYRatio: groundYRatio,
    worldScrollScale: WORLD_SCROLL_SCALE,
    vehicleLayer: vehicleLayer,
    compileProp: compileProp,
    motionStep: motionStep,
    speedStep: speedStep,
    moveAxis: moveAxis,
    vehicleDynamics: vehicleDynamics,
    driveStep: driveStep,
    steeringRatio: steeringRatio,
    vehicleLengthMeters: vehicleLengthMeters,
    wheelRadiusMeters: wheelRadiusMeters,
    rollingRotation: rollingRotation,
    validateWorld: validateWorld
  };
}
initSceneModel(typeof window !== 'undefined' ? window : globalThis);
