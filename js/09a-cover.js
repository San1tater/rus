/* 共享戰鬥掩體：世界槽位、方向遮蔽、接戰決策、彈道與結構損傷。
   所有距離為公尺、穿深為 mm RHA 等效、時間為 _simNow() 的毫秒。 */

const COVER_MATERIALS = {
  /* 沙包與沙填油桶共用沙質主體；金屬外殼不是空桶薄板。 */
  sand:    { eq: 18, resistance: 60000,  color: '#73634a' },
  wood:    { eq: 7,  resistance: 26000,  color: '#62452e' },
  rubber:  { eq: 5,  resistance: 40000,  color: '#292827' },
  sheet:   { eq: 10, resistance: 42000,  color: '#555b5b' },
  wreck:   { eq: 20, resistance: 65000,  color: '#494c48' },
  concrete:{ eq: 45, resistance: 110000, color: '#77736a' },
  slag:    { eq: 38, resistance: 95000,  color: '#4e4a43' },
  steel:   { eq: 80, resistance: 180000, color: '#50595b' },
  organic: { eq: 2,  resistance: 9000,   color: '#4d4933' },
  bone:    { eq: 4,  resistance: 18000,  color: '#8a806b' }
};

const COVER_ASSET_MATERIAL = {
  sandbags: 'sand', crate_stack: 'wood', barrel_cluster: 'sand',
  tire_stack: 'rubber', jersey: 'concrete', jersey_barrier: 'concrete', car_wreck: 'wreck',
  lab_cart: 'sheet', gurney: 'sheet', sample_shelf: 'sheet', locker: 'sheet', scrap_metal: 'sheet',
  twisted_root: 'wood', reed_clump: 'organic', bone_pile: 'bone',
  sunken_boat: 'wood', slag_heap: 'slag', steel_column: 'steel'
};

const COVER_SLOT_GAP = 0.55;
const COVER_SLOT_OFFSET = 0.45;
const COVER_APPROACH_SPEED = 2.8;
const COVER_IDLE_RELEASE_MS = 3000;
const COVER_DRIVE_FRACTION = 0.20;
const COVER_MIN_DRIVE_HP = 10;

function _coverMaterial(asset){
  const key = COVER_ASSET_MATERIAL[asset] || 'wood';
  return COVER_MATERIALS[key];
}

const COVER_RUNTIME = new WeakMap();

function _coverRuntimeUnit(unit){
  if(!unit) return;
  const fields = {
    _coverBinding: null,
    _coverHpLoss: 0,
    _coverNoReturn: false,
    _coverDislodged: false,
    _coverApproachTarget: null,
    _coverTrial: null
  };
  for(const key of Object.keys(fields)){
    const descriptor = Object.getOwnPropertyDescriptor(unit, key);
    if(descriptor && !descriptor.configurable) continue;
    Object.defineProperty(unit, key, {
      value: descriptor ? descriptor.value : fields[key],
      writable: true,
      configurable: true,
      enumerable: false
    });
  }
}

function _coverState(def){
  const cached = COVER_RUNTIME.get(def);
  if(cached){
    cached.worldX = def.worldX;
    return cached;
  }
  const material = _coverMaterial(def.asset);
  const slotCount = Math.max(1, Math.min(5, Math.floor(Math.max(0.6, def.width) / COVER_SLOT_GAP + 1e-9)));
  const state = {
    id: def.id,
    def: def,
    worldX: def.worldX,
    width: def.width,
    height: def.height,
    material: material,
    sections: [1, 1, 1],
    slots: { '-1': new Array(slotCount).fill(null), '1': new Array(slotCount).fill(null) },
    active: true,
    hits: 0,
    _drawKey: '',
    _drawCanvas: null
  };
  COVER_RUNTIME.set(def, state);
  return state;
}

function _coverIntegrity(cover){
  return cover.sections.reduce(function(sum, value){ return sum + value; }, 0) / 3;
}

function _coverRefresh(c){
  const wasActive = c.active;
  c.active = c.sections[0] > 0 && c.sections.some(function(v){ return v > 0.001; });
  if(wasActive && !c.active){
    for(const side of [-1, 1]){
      const slots = c.slots[String(side)];
      for(let i = 0; i < slots.length; i++){
        const unit = slots[i];
        if(unit) CoverSystem.release(unit, true);
      }
    }
  }
}

function _coverEquivalent(cover, section){
  const integrity = cover.sections[section];
  if(!cover.active || integrity <= 0) return 0;
  return cover.material.eq * Math.pow(integrity, 1.25);
}

function _coverSectionAt(cover, y){
  if(y < 0 || y > cover.height) return -1;
  return Math.max(0, Math.min(2, 2 - Math.floor(y / Math.max(0.001, cover.height) * 3)));
}

function _coverThreat(c, unit){
  const opponents = unit && (unit.isPlayer || unit.isPassenger) ? c.enemies : c.allies;
  let best = null, dist = Infinity;
  for(const other of opponents || []){
    if(!other || other.hp <= 0) continue;
    const d = Math.abs(other.worldX - unit.worldX);
    if(d < dist){ dist = d; best = other; }
  }
  return best;
}

function _coverGetUnitState(unit){
  const binding = unit && unit._coverBinding;
  if(!binding) return null;
  return binding.cover && binding.cover.active ? binding.cover : null;
}

function _coverInUse(cover){
  for(const side of [-1, 1]){
    const slots = cover.slots[String(side)];
    for(const unit of slots){
      if(unit && unit.hp > 0 && unit._coverBinding && unit._coverBinding.cover === cover && unit._coverBinding.arrived) return true;
    }
  }
  return false;
}

function _coverSlotWorld(cover, side, index){
  return cover.worldX + side * (COVER_SLOT_OFFSET + index * COVER_SLOT_GAP);
}

function _coverReleaseOnly(unit){
  _coverRuntimeUnit(unit);
  const binding = unit && unit._coverBinding;
  if(!binding) return;
  const slots = binding.cover.slots[String(binding.side)];
  if(slots[binding.index] === unit) slots[binding.index] = null;
  unit._coverBinding = null;
}

function _coverInterruptHealing(){
  const ex = window._explore;
  if(ex && ex.mode === 'healing' && typeof window._exHealInterrupt === 'function'){
    window._exHealInterrupt(_simNow(), true);
  }
}

function _coverAdvanceSign(unit){
  return unit && !unit.isPlayer && !unit.isPassenger ? -1 : 1;
}

function _coverWeaponRange(unit){
  if(unit && unit.isPlayer){
    const weapon = typeof _getPW === 'function' ? _getPW() : null;
    return weapon && weapon.def && typeof _rangeOfWeaponDef === 'function' ? _rangeOfWeaponDef(weapon.def) : 0;
  }
  if(unit && unit.isPassenger){
    return unit.weapon && unit.weapon.def && typeof _rangeOfWeaponDef === 'function' ? _rangeOfWeaponDef(unit.weapon.def) : 0;
  }
  return typeof _eRange === 'function' ? _eRange(unit) : 0;
}


function _coverCanEngage(unit, threat){
  if(!unit||!threat||threat.hp<=0)return false;
  const range=_coverWeaponRange(unit),distance=Math.abs(threat.worldX-unit.worldX);
  if(!(range>0))return false;
  return typeof window.canEngage==='function'?window.canEngage(range,threat,distance):distance<=range;
}

function _coverCanOccupy(unit, cover, side, index){
  const x = _coverSlotWorld(cover, side, index);
  return (x - unit.worldX) * _coverAdvanceSign(unit) >= -0.001;
}

function _coverFindSlot(unit, cover, threat){
  if(!unit || !cover || !cover.active || !threat) return null;
  const side = threat.worldX < cover.worldX ? 1 : -1;
  const slots = cover.slots[String(side)];
  for(let i = 0; i < slots.length; i++){
    if(slots[i] || !_coverCanOccupy(unit, cover, side, i)) continue;
    const x = _coverSlotWorld(cover, side, i);
    return { cover:cover, side:side, index:i, worldX:x, distance:Math.abs(x - unit.worldX) };
  }
  return null;
}

function _coverPenFor(attacker){
  if(attacker && attacker.isPlayer && window._combat && window._combat._playerMag){
    const ref = window._combat._playerMag.ammoRef;
    if(ref && ref.def && typeof ref.def.penMM === 'number') return ref.def.penMM;
  }
  if(attacker && attacker._magazine && attacker._magazine.def){
    return attacker._magazine.def.penMM || 0;
  }
  if(attacker && attacker._activeWeapon && typeof AMMO !== 'undefined'){
    const ammo = AMMO[attacker._activeWeapon.ammoId];
    if(ammo) return ammo.penMM || 0;
  }
  return 0;
}

function _coverTrial(attacker, target){
  _coverRuntimeUnit(attacker);
  const cover = CoverSystem.protectingCover(target, attacker);
  if(!cover){
    attacker._coverTrial = null;
    attacker._coverApproachTarget = null;
    return null;
  }
  if(attacker._coverApproachTarget === target) return cover;
  return cover;
}

function _coverMoveBound(unit, dt){
  const binding = unit._coverBinding;
  if(!binding || binding.arrived || unit.hp <= 0) return;
  const now = _simNow();
  if((unit._reloadEnd && unit._reloadEnd > now) || (unit._fireAnimUntil && unit._fireAnimUntil > now)) return;
  const targetX = _coverSlotWorld(binding.cover, binding.side, binding.index);
  const direction = _coverAdvanceSign(unit);
  if((targetX - unit.worldX) * direction < -0.01){
    CoverSystem.release(unit, true);
    return;
  }
  const nextX = unit.worldX + direction * COVER_APPROACH_SPEED * dt;
  unit.worldX = direction > 0 ? Math.min(targetX, nextX) : Math.max(targetX, nextX);
  unit._mode = 'advancing';
  if((targetX - unit.worldX) * direction <= 0.001){
    unit.worldX = targetX;
    binding.arrived = true;
    unit._mode = 'firing';
    unit._coverHpLoss = 0;
  }
}

function _coverUpdateApproach(attacker){
  _coverRuntimeUnit(attacker);
  const target = attacker._coverApproachTarget;
  if(!target) return;
  if(target.hp <= 0 || !CoverSystem.protectingCover(target, attacker)){
    attacker._coverApproachTarget = null;
    attacker._coverTrial = null;
  }
}

function _coverApplyLoss(cover, section, loss){
  if(!cover.active || cover.sections[section] <= 0) return;
  cover.sections[section] = Math.max(0, cover.sections[section] - Math.max(0, loss));
  /* 下段是支撐；其餘截面仍會保留自身損傷，失效由 _coverRefresh 統一處理。 */
  _coverRefresh(cover);
}

function _coverProjectileEnergy(bullet){
  /* 02-data-items／05-data-vehicles 共用 D = 1394·√E_eff(MJ)。
     先由「未加成」傷害還原該彈種的有效能量，再按實際傷害／基礎傷害線性縮放；
     倍率不能在開平方的反推中再平方一次，也不把人物弱點暴擊拿來破壞掩體。 */
  const ammo = typeof AMMO !== 'undefined' ? AMMO[bullet.ammoId] : null;
  let baseDamage = typeof bullet.coverBaseDamage === 'number' ? bullet.coverBaseDamage : (ammo && ammo.dmg);
  const actualDamage = typeof bullet.coverDamage === 'number' ? bullet.coverDamage : null;
  if(!(baseDamage > 0) && actualDamage > 0) baseDamage = actualDamage;
  if(baseDamage > 0){
    const rarity = bullet.ammoRarity || (ammo && ammo.rarity) || '一般';
    const mult = actualDamage != null ? actualDamage / baseDamage
      : (typeof RARITY_MULT !== 'undefined' ? (RARITY_MULT[rarity] || 1) : 1);
    return Math.pow(baseDamage / 1394, 2) * 1e6 * Math.max(0, mult);
  }
  /* 未知彈體的相容後備；正式彈藥與所有車載武器都應在上方取得明確資料。 */
  const cal = ammo && ammo.cal ? ammo.cal : (typeof WEAPONS !== 'undefined' && WEAPONS[bullet.weaponId] ? WEAPONS[bullet.weaponId].cal : '7.62x39');
  const massByCal = { '9x18':0.0061, '9x19':0.008, '5.45x39':0.0034, '7.62x39':0.0079, '7.62x54':0.0096, '9x39':0.0161, '12.7x55':0.017, '12.7x108':0.0483, '14.5x114':0.064 };
  const mass = massByCal[cal] || 0.0096;
  const speed = bullet.flightSpeed || (typeof _ammoSpeedForCal === 'function' ? _ammoSpeedForCal(cal) : 700);
  return 0.5 * mass * speed * speed;
}

function _coverBulletPen(bullet){
  if(typeof bullet._coverPenRemaining === 'number') return bullet._coverPenRemaining;
  /* 車載武器沒有對應的手持 AMMO／WEAPONS 條目；優先讀發射時保存的真實穿深。 */
  if(typeof bullet.penMM === 'number' && isFinite(bullet.penMM)) return Math.max(0, bullet.penMM);
  const ammo = typeof AMMO !== 'undefined' ? AMMO[bullet.ammoId] : null;
  if(ammo && typeof ammo.penMM === 'number') return ammo.penMM;
  const weapon = typeof WEAPONS !== 'undefined' ? WEAPONS[bullet.weaponId] : null;
  return weapon && weapon.penMM ? weapon.penMM : 0;
}

function _coverHash(text){
  let h = 2166136261;
  for(let i = 0; i < text.length; i++){ h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function _coverRand(seed){
  let x = seed >>> 0;
  return function(){
    x += 0x6D2B79F5;
    let t = x;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function _coverCanvas(zone){
  let canvas = zone.querySelector('canvas.cover-layer');
  if(!canvas){
    canvas = document.createElement('canvas');
    canvas.className = 'cover-layer';
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:4;pointer-events:none;';
    window.SceneModel.worldRoot(zone).appendChild(canvas);
  }
  const W = _viewW(zone,0) | 0, H = _viewH(zone,0) | 0;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if(canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)){
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  return { canvas:canvas, ctx:ctx, W:W, H:H };
}

function _coverJaggedHole(ctx, x, y, radius, rand){
  const points = 9;
  ctx.beginPath();
  for(let i = 0; i < points; i++){
    const angle = i / points * Math.PI * 2;
    const r = radius * (0.58 + rand() * 0.58);
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r * (0.68 + rand() * 0.35);
    if(i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
}

function _coverRubble(ctx, image, W, H, cover){
  /* 完全失效後保留原材質的斷片，而不是把整張圖垂直壓扁。
     每片有獨立來源區域、多邊形斷口、旋轉與落地位置；同一 ID 可重現。 */
  const rand = _coverRand(_coverHash(cover.id + ':rubble'));
  ctx.save();
  ctx.fillStyle = 'rgba(12,10,8,.38)';
  ctx.beginPath(); ctx.ellipse(W * .5, H * .975, W * .44, Math.max(2, H * .035), 0, 0, Math.PI * 2); ctx.fill();
  const count = Math.max(9, Math.round(W / 15));
  for(let i = 0; i < count; i++){
    const lane = (i + .5) / count;
    const fw = W * (0.09 + rand() * 0.13);
    const fh = H * (0.065 + rand() * 0.12);
    const x = W * (0.06 + lane * .88) + (rand() - .5) * W * .07;
    const y = H * (.96 - rand() * .045);
    const angle = (rand() - .5) * .72;
    const sw = image.width * (.13 + rand() * .18);
    const sh = image.height * (.07 + rand() * .11);
    const sx = rand() * Math.max(1, image.width - sw);
    const sy = image.height * (.48 + rand() * .30);
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(-fw * .48, -fh * .12);
    ctx.lineTo(-fw * .34, -fh * (.68 + rand() * .25));
    ctx.lineTo(-fw * .05, -fh * (.82 + rand() * .18));
    ctx.lineTo(fw * .18, -fh * (.62 + rand() * .26));
    ctx.lineTo(fw * .47, -fh * (.36 + rand() * .25));
    ctx.lineTo(fw * .42, 0); ctx.lineTo(-fw * .45, 0); ctx.closePath();
    ctx.clip();
    ctx.drawImage(image, sx, sy, sw, sh, -fw / 2, -fh, fw, fh);
    ctx.restore();
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    ctx.strokeStyle = 'rgba(24,20,16,.68)'; ctx.lineWidth = Math.max(.55, W * .003);
    ctx.beginPath(); ctx.moveTo(-fw * .34, -fh * .75); ctx.lineTo(-fw * .05, -fh);
    ctx.lineTo(fw * .18, -fh * .76); ctx.lineTo(fw * .47, -fh * .48); ctx.stroke();
    ctx.restore();
  }
  for(let i = 0; i < count * 2; i++){
    const x = W * (.04 + rand() * .92), y = H * (.94 + rand() * .055);
    const size = Math.max(1, Math.min(W, H) * (.008 + rand() * .018));
    ctx.fillStyle = rand() > .45 ? 'rgba(61,52,42,.86)' : 'rgba(34,30,25,.9)';
    ctx.beginPath(); ctx.moveTo(x - size, y); ctx.lineTo(x - size * .25, y - size * .8);
    ctx.lineTo(x + size, y - size * .15); ctx.lineTo(x + size * .55, y + size * .18); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function _coverSprite(cover, image, W, H){
  const key = [W, H, cover.sections.map(function(v){ return Math.round(v * 20); }).join(','), cover.active].join(':');
  if(cover._drawKey === key && cover._drawCanvas) return cover._drawCanvas;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.round(W)); canvas.height = Math.max(2, Math.round(H));
  const ctx = canvas.getContext('2d');
  if(!cover.active){
    _coverRubble(ctx, image, W, H, cover);
  } else {
    ctx.drawImage(image, 0, 0, W, H);
    ctx.globalCompositeOperation = 'destination-out';
    for(let section = 0; section < 3; section++){
      const loss = 1 - cover.sections[section];
      const count = Math.floor(loss * 18);
      const rand = _coverRand(_coverHash(cover.id + ':' + section));
      const bandTop = H * (2 - section) / 3;
      for(let i = 0; i < count; i++){
        const px = W * (0.10 + rand() * 0.80);
        const py = bandTop + H * (0.035 + rand() * 0.27);
        const radius = Math.max(1, Math.min(W, H) * (0.014 + loss * 0.042) * (0.65 + rand()));
        _coverJaggedHole(ctx, px, py, radius, rand);
      }
      /* 高損傷從外輪廓與段界咬入，保留殘存截面，而非整份統一裁高。 */
      const edgeCount = Math.floor(Math.max(0, loss - .18) * 5);
      for(let i = 0; i < edgeCount; i++){
        const fromLeft = rand() > .5;
        const px = fromLeft ? W * .025 : W * .975;
        const py = bandTop + H * (.04 + rand() * .27);
        _coverJaggedHole(ctx, px, py, Math.min(W, H) * (.035 + loss * .07), rand);
      }
      if(section === 2 && loss > .28){
        const topNotches = Math.floor(loss * 4);
        for(let i = 0; i < topNotches; i++){
          _coverJaggedHole(ctx, W * (.12 + rand() * .76), H * .008, Math.min(W, H) * (.025 + loss * .055), rand);
        }
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = 'rgba(20,17,14,.72)'; ctx.lineWidth = Math.max(0.7, W * 0.006);
    for(let section = 0; section < 3; section++){
      const loss = 1 - cover.sections[section];
      if(loss < 0.12) continue;
      const rand = _coverRand(_coverHash(cover.id + ':crack:' + section));
      const cracks = Math.floor(loss * 5);
      for(let i = 0; i < cracks; i++){
        let px = W * (0.2 + rand() * 0.6), py = H * ((2 - section) / 3 + rand() / 3);
        ctx.beginPath(); ctx.moveTo(px, py);
        for(let j = 0; j < 4; j++){ px += (rand() - 0.5) * W * 0.12; py += rand() * H * 0.055; ctx.lineTo(px, py); }
        ctx.stroke();
      }
    }
  }
  cover._drawKey = key; cover._drawCanvas = canvas;
  return canvas;
}

const CoverSystem = {
  materials: COVER_MATERIALS,

  ensureCombat: function(c){
    if(!c) return [];
    /* Boss 掃蕩不是探索事件：不得把探索節點掩體帶進彈道，提前攔截開場射擊。 */
    if(c.sweep || c._sweep){ c.covers = []; return c.covers; }
    if(c.sceneType === 'raid'){ if(!c.covers) c.covers = []; return c.covers; }
    /* 真人編組戰只使用 Boss 場景明確建立的掩體，不混入探索舊節點。 */
    if(c.sceneType === 'boss'){ if(!c.covers) c.covers = []; return c.covers; }
    /* 等效戰鬥在建立會話時提供同一批掩體定義；不得每一秒重掃整張地圖。 */
    if(c.coverDefs){
      if(c._coverDefsSource !== c.coverDefs){
        c.covers = c.coverDefs.map(function(def){return _coverState(def);});
        c._coverDefsSource = c.coverDefs;
      }
      return c.covers;
    }
    if(!c.covers) c.covers = [];
    const known = new Set(c.covers.map(function(cover){ return cover.id; }));
    const ex = window._explore;
    for(const def of (ex && ex.covers) || []){
      const cover = _coverState(def);
      if(!known.has(cover.id)){ c.covers.push(cover); known.add(cover.id); }
    }
    for(const node of (ex && ex.nodes) || []){
      for(const event of node.events || []){
        if(!event.cover) continue;
        const cover = _coverState(event.cover);
        if(!known.has(cover.id)){ c.covers.push(cover); known.add(cover.id); }
      }
    }
    return c.covers;
  },

  isBound: function(unit){
    return !!_coverGetUnitState(unit);
  },

  isInCover: function(unit, threat){
    const binding = unit && unit._coverBinding;
    if(!binding || !binding.arrived || !binding.cover.active || unit.hp <= 0) return false;
    if(!threat && window._combat) threat = _coverThreat(window._combat, unit);
    if(!threat) return false;
    return CoverSystem.protectingCover(unit, threat) === binding.cover;
  },

  protectingCover: function(unit, threat){
    const cover = _coverGetUnitState(unit);
    const binding = unit && unit._coverBinding;
    if(!cover || !binding || !binding.arrived || !threat) return null;
    const unitSide = unit.worldX - cover.worldX;
    const threatSide = threat.worldX - cover.worldX;
    if(unitSide * threatSide >= 0) return null;
    if(Math.sign(unitSide) !== binding.side) return null;
    return cover;
  },

  findCover: function(c, unit, threat){
    let best = null;
    for(const cover of c.covers || []){
      const slot = _coverFindSlot(unit, cover, threat);
      if(slot && (!best || slot.distance < best.distance)) best = slot;
    }
    return best;
  },

  reserve: function(c, unit, cover, threat){
    _coverRuntimeUnit(unit);
    if(!unit || !cover || !cover.active || unit._coverBinding || unit._coverNoReturn || unit.hp <= 0) return false;
    const slot = _coverFindSlot(unit, cover, threat);
    if(!slot) return false;
    cover.slots[String(slot.side)][slot.index] = unit;
    unit._coverBinding = { cover:cover, side:slot.side, index:slot.index, threat:threat, arrived:false, idleSince:0, lastThreatDistance:Infinity };
    unit._coverHpLoss = 0;
    unit._coverApproachTarget = null;
    unit._coverTrial = null;
    return true;
  },

  release: function(unit, dislodged){
    if(!unit || !unit._coverBinding) return;
    _coverReleaseOnly(unit);
    unit._coverHpLoss = 0;
    if(dislodged){
      unit._coverNoReturn = true;
      unit._coverDislodged = true;
      _coverInterruptHealing();
    }
  },

  initialize: function(c){
    if(c) this.ensureCombat(c);
  },

  tick: function(c, dt, now){
    if(!c) return;
    this.ensureCombat(c);
    const units = c.allies.concat(c.enemies);
    if(!units.some(function(unit){return !!(unit && (unit._coverBinding || unit._coverApproachTarget));})){
      c._coverOccupied = false;return;
    }
    for(const unit of units){
      if(!unit) continue;
      if(unit.hp <= 0){ this.release(unit, false); continue; }
      _coverUpdateApproach(unit);
      const binding = unit._coverBinding;
      if(binding && (!binding.threat || binding.threat.hp <= 0 || _coverCanEngage(unit,binding.threat))) this.release(unit, false);
      else if(binding && binding.arrived){
        /* 只有持續無法交戰且敵人沒有接近時才離開；實際受擊會重新計時。 */
        const distance = Math.abs(binding.threat.worldX - unit.worldX);
        if(!binding.idleSince || distance < binding.lastThreatDistance - 0.001) binding.idleSince = now;
        binding.lastThreatDistance = distance;
        if(now - binding.idleSince >= COVER_IDLE_RELEASE_MS) this.release(unit, false);
      }
      if(unit.isPlayer || unit.isVehicle) continue;
      if(unit._coverBinding) _coverMoveBound(unit, dt);
    }
    c._coverOccupied = c.allies.concat(c.enemies).some(function(unit){
      return !!(unit && unit.hp > 0 && unit._coverBinding && unit._coverBinding.arrived && unit._coverBinding.cover && unit._coverBinding.cover.active);
    });
  },

  playerSpeed: function(c, player, normalSpeed, dt){
    if(!c || !player || player.hp <= 0) return normalSpeed;
    if(typeof heroAnim !== 'undefined'){
      const busyNames = [
        'fire_primary', 'fire_secondary', 'reload', 'heal_melee',
        'attack_melee', 'hurt', 'switch_secondary', 'switch_melee'
      ];
      if(busyNames.indexOf(heroAnim.name) !== -1) return null;
    }
    _coverUpdateApproach(player);
    const binding = player._coverBinding;
    if(binding && binding.cover.active){
      const targetX = _coverSlotWorld(binding.cover, binding.side, binding.index);
      if(!binding.arrived){
        /* 速度只決定本幀可走距離，不把人物吸附到槽位。 */
        const remaining = targetX - player.worldX;
        if(remaining <= 0.0001){
          binding.arrived = true;
          player._coverHpLoss = 0;
          return 0;
        }
        const approachSpeed = Math.max(normalSpeed, COVER_APPROACH_SPEED);
        return dt > 0 ? Math.min(approachSpeed, remaining / dt) : approachSpeed;
      }
      if(binding.arrived) return 0;
    }
    if(this.shouldAdvance(player)) return normalSpeed;
    for(const enemy of c.enemies){
      if(enemy.hp > 0 && this.hasExplosiveTarget(player, enemy)) return 0;
    }
    const weapon = typeof _getPW === 'function' ? _getPW() : null;
    const range = weapon && typeof _rangeOfWeaponDef === 'function' ? _rangeOfWeaponDef(weapon.def) : 30;
    for(const enemy of c.enemies){
      if(enemy.hp <= 0 || this.protectingCover(enemy, player)) continue;
      const d = Math.abs(enemy.worldX - player.worldX);
      const engage = typeof window.canEngage === 'function' ? window.canEngage(range, enemy, d) : d <= range;
      if(engage) return null;
    }
    for(const enemy of c.enemies){
      if(enemy.hp <= 0 || !this.protectingCover(enemy, player)) continue;
      const d = Math.abs(enemy.worldX - player.worldX);
      if(d > this.coverRange(player, range, enemy)) return normalSpeed;
    }
    return null;
  },

  shouldAdvance: function(unit){
    const target = unit && unit._coverApproachTarget;
    return !!(target && target.hp > 0 && this.protectingCover(target, unit));
  },

  coverRange: function(attacker, originalRange, target){
    target = target || (attacker && attacker._coverTrial ? attacker._coverTrial.target : null);
    const cover = target ? this.protectingCover(target, attacker) : null;
    let eq = cover ? _coverEquivalent(cover, 1) : 10;
    if(!cover){
      const session = attacker && attacker._combatSession ? attacker._combatSession : window._combat;
      for(const enemy of (session && session.enemies) || []){
        const candidate = this.protectingCover(enemy, attacker);
        if(candidate){ eq = _coverEquivalent(candidate, 1); break; }
      }
    }
    const pen = _coverPenFor(attacker);
    const penetrationFactor = Math.max(0, Math.min(1, pen / Math.max(1, eq * 2)));
    return originalRange * (0.25 + 0.75 * penetrationFactor);
  },

  explosiveRange: function(attacker){
    if(!attacker) return 0;
    if(attacker.isPlayer){
      if(typeof canAutoUseThrowable !== 'function' || !canAutoUseThrowable('explore') || typeof equippedWeapon !== 'function') return 0;
      const throwable = equippedWeapon('throwable');
      return throwable && throwable.def && typeof _getGrenadePhysics === 'function' ? _getGrenadePhysics(throwable.id).maxRange : 0;
    }
    if(attacker.isPassenger){
      let range = 0;
      for(const grenade of attacker.grenades || []){
        const def = grenade && typeof WEAPONS !== 'undefined' ? WEAPONS[grenade.id] : null;
        if(def && def.slot === 'throwable') range = Math.max(range, typeof _rangeOfWeaponDef === 'function' ? _rangeOfWeaponDef(def) : 30);
      }
      return range;
    }
    let range = 0;
    if(attacker.grenade && attacker.grenade.count > 0 && typeof _getGrenadePhysics === 'function') range = _getGrenadePhysics(attacker.grenade.id).maxRange;
    if(attacker.hasRPG && attacker.rpgAmmo > 0) range = Math.max(range, typeof RPG_COMBAT_RANGE !== 'undefined' ? RPG_COMBAT_RANGE : 150);
    return range;
  },

  hasExplosiveTarget: function(attacker, target){
    return !!(target && this.protectingCover(target, attacker) && Math.abs(target.worldX - attacker.worldX) <= this.explosiveRange(attacker));
  },

  canFireAt: function(attacker, target, range){
    const cover = this.protectingCover(target, attacker);
    if(!cover) return true;
    if(attacker._coverApproachTarget === target) return false;
    return Math.abs(target.worldX - attacker.worldX) <= this.coverRange(attacker, range, target);
  },

  chooseTarget: function(attacker, targets, range, preferCovered){
    const candidates = targets.filter((target) => {
      if(!target || target.hp <= 0) return false;
      const d = Math.abs(target.worldX - attacker.worldX);
      const explosive = this.hasExplosiveTarget(attacker, target);
      if(d > range && !explosive) return false;
      return this.canFireAt(attacker, target, range) || explosive;
    });
    candidates.sort((a, b) => {
      if(preferCovered){
        const ac = this.protectingCover(a, attacker) ? 0 : 1;
        const bc = this.protectingCover(b, attacker) ? 0 : 1;
        if(ac !== bc) return ac - bc;
      }
      return Math.abs(a.worldX - attacker.worldX) - Math.abs(b.worldX - attacker.worldX);
    });
    return candidates[0] || null;
  },

  noteShot: function(attacker, target, magazineBeforeShot){
    /* 對方沒有已到位掩體時，本發不需要建立試射或接近狀態。 */
    if(!target || !target._coverBinding || !target._coverBinding.arrived || !target._coverBinding.cover || !target._coverBinding.cover.active){
      if(attacker){attacker._coverTrial = null;attacker._coverApproachTarget = null;}
      return;
    }
    const cover = _coverTrial(attacker, target);
    if(!cover) return;
    let trial = attacker._coverTrial;
    if(!trial || trial.target !== target || trial.cover !== cover){
      trial = attacker._coverTrial = { target:target, cover:cover, shotsLeft:Math.max(1, magazineBeforeShot | 0) };
    }
    trial.shotsLeft--;
    if(trial.shotsLeft <= 0 && this.protectingCover(target, attacker)){
      if(attacker._coverBinding) _coverReleaseOnly(attacker);
      attacker._coverApproachTarget = target;
      attacker._coverTrial = null;
    }
  },

  noteHit: function(target, result){
    if(!target || !result) return;
    if(target.isPlayer) _coverInterruptHealing();
    const c = (target&&target._combatSession)||window._combat, ctx = window._hitCtx;
    const attacker = ctx && ctx.attacker;
    /* 受擊且無法攻擊威脅時走同一既有掩體路徑；canEngage 已同時涵蓋射程不足與未發現。
       玩家與 NPC 共用此判斷，位移仍由各自世界積分器執行。 */
    const damaged=(result.hpLost>0||result.armorLost>0);
    if(c && attacker && attacker !== target && damaged && !target._coverBinding && target.hp > 0 && !_coverCanEngage(target,attacker)){
      const candidate = this.findCover(c, target, attacker);
      if(candidate) this.reserve(c, target, candidate.cover, attacker);
    }
    const binding = target._coverBinding;
    if(binding && binding.arrived && (result.hpLost > 0 || result.armorLost > 0)) binding.idleSince = _simNow();
    if(binding && binding.arrived && result.hpLost > 0){
      target._coverHpLoss = (target._coverHpLoss || 0) + result.hpLost;
      const threshold = Math.max(COVER_MIN_DRIVE_HP, (target.maxHp || 100) * COVER_DRIVE_FRACTION);
      if(target.hp > 0 && target._coverHpLoss >= threshold) this.release(target, true);
    }
  },

  noteExplosionHit: function(attacker, target, result){
    if(!target || !result) return;
    const previous = window._hitCtx;
    window._hitCtx = { target:target, attacker:(attacker || null), isDirect:false };
    try { this.noteHit(target, result); }
    finally { window._hitCtx = previous; }
  },

  findBulletHit: function(c, bullet, limitT){
    if(!c || !c.covers || bullet.isGrenade || c._coverOccupied === false) return null;
    const dx = bullet.impactX - bullet.startX;
    if(Math.abs(dx) < 1e-9) return null;
    let best = null;
    for(const cover of c.covers){
      if(!cover.active || !_coverInUse(cover) || (bullet._coverHitIds && bullet._coverHitIds.has(cover.id))) continue;
      const t = (cover.worldX - bullet.startX) / dx;
      if(t <= 0 || t >= Math.min(1, limitT == null ? 1 : limitT)) continue;
      const y = bullet.startY + (bullet.impactY - bullet.startY) * t;
      const section = _coverSectionAt(cover, y);
      if(section < 0 || cover.sections[section] <= 0) continue;
      if(!best || t < best.t) best = { cover:cover, t:t, x:cover.worldX, y:y, section:section };
    }
    return best;
  },

  hitBullet: function(hit, bullet){
    const cover = hit.cover;
    const pen = _coverBulletPen(bullet);
    const equivalent = _coverEquivalent(cover, hit.section);
    const remaining = pen - equivalent;
    if(!bullet._coverHitIds) bullet._coverHitIds = new Set();
    bullet._coverHitIds.add(cover.id);
    if(!bullet._coverDeferred) bullet._coverDeferred = [];
    const energy = _coverProjectileEnergy(bullet);
    const penetrationRatio = Math.min(4, pen / Math.max(1, cover.material.eq));
    const loss = energy / cover.material.resistance * (0.35 + 0.65 * penetrationRatio);
    const event = { cover:cover, section:hit.section, loss:loss, applied:false };
    bullet._coverDeferred.push(event);
    bullet._coverPenRemaining = Math.max(0, remaining);
    /* 撞到掩體也是實體命中；每發彈對同一掩體只記一次，穿透與停彈共用。 */
    if(window.CombatFeedback && typeof window.CombatFeedback.legacyOutcome === 'function'){
      window.CombatFeedback.legacyOutcome(cover, remaining > 0 ? '' : 'armor', {
        attackId:bullet, result:{ coverHit:true, penetrated:remaining > 0 }
      });
    }
    return { stopped:remaining <= 0, remaining:Math.max(0, remaining), equivalent:equivalent, event:event };
  },

  applyDeferred: function(bullet){
    for(const event of bullet._coverDeferred || []){
      if(event.applied) continue;
      event.applied = true;
      _coverApplyLoss(event.cover, event.section, event.loss);
    }
    bullet._coverDeferred = [];
  },

  stopBulletAtCover: function(bullet, hit, result){
    bullet.impactX = hit.x; bullet.impactY = hit.y;
    bullet._resolved = true; bullet._hitDetected = true;
    result.event.applied = true;
    _coverApplyLoss(hit.cover, hit.section, result.event.loss);
    bullet._coverDeferred = (bullet._coverDeferred || []).filter(function(event){ return !event.applied; });
    this.applyDeferred(bullet);
    if(typeof bullet.onMiss === 'function'){
      const previous = window._hitCtx;
      window._hitCtx = { target:null, cover:hit.cover, x:hit.x, y:hit.y, z:0, isDirect:false, bullet:bullet };
      try { bullet.onMiss(hit.x, hit.y, 0, bullet); } finally { window._hitCtx = previous; }
    }
  },

  explosionAt: function(c, P, chargeKg){
    if(!c || !P || !(chargeKg > 0)) return;
    this.ensureCombat(c);
    for(const cover of c.covers){
      if(!cover.active || !_coverInUse(cover)) continue;
      const d = Math.abs(cover.worldX - P.x);
      const maxR = Math.max(2, chargeKg * 8);
      if(d >= maxR) continue;
      const impulse = chargeKg * 42000 * (1 - d / maxR);
      for(let section = 0; section < 3; section++){
        _coverApplyLoss(cover, section, impulse / (cover.material.resistance * 3));
      }
    }
  },

  blastScale: function(target, P){
    const c = (target&&target._combatSession)||window._combat;
    if(!c || !target || !P || target.isVehicle || target.isBoss) return 1;
    const binding = target._coverBinding;
    if(!binding || !binding.arrived || !binding.cover.active) return 1;
    const cover = binding.cover;
    /* 爆心常恰好落在掩體平面；此時仍屬於掩體的來爆側，不能因乘積為零而漏掉遮蔽。 */
    if((P.x - cover.worldX) * binding.side > 0) return 1;
    const eq = _coverEquivalent(cover, 1);
    return 1 / (1 + eq / 18);
  },

  render: function(zone, nodes, cameraX){
    if(!zone || !window.STRATA || !window.STRATA.ready()) return;
    const view = _coverCanvas(zone);
    if(view.W < 8 || view.H < 8) return;
    const images = window.STRATA.assets();
    const ppm = view.H * 0.58 / 1.7;
    const ppmSize = ppm * (455.74 / 386);
    const definitions = ((window._explore && window._explore.covers) || []).slice();
    for(const node of nodes || []){
      for(const event of node.events || []) if(event.cover) definitions.push(event.cover);
    }
    const drawn = new Set();
    for(const def of definitions){
      if(drawn.has(def.id)) continue;
      drawn.add(def.id);
      const cover = _coverState(def);
      let image = images[cover.def.asset];
      if(!image && typeof getHeroImg === 'function') image = getHeroImg('images/strata/' + cover.def.asset + '.png');
      if(!image || !(image.naturalWidth || image.width)) continue;
      const W = cover.width * ppmSize, H = cover.height * ppmSize;
      const x = view.W * 0.25 + (cover.worldX - cameraX) * ppm;
      if(x + W / 2 < 0 || x - W / 2 > view.W) continue;
      const sprite = _coverSprite(cover, image, W, H);
      view.ctx.drawImage(sprite, x - W / 2, view.H * window.SceneModel.plane(STRATA_CONST.GEO, 'walk').contactY - H, W, H);
    }
    for(const node of nodes || []){
      for(const ev of node.events || []){
        if(ev.type !== 'search' || ev.cleared) continue;
        const anchorX = ev.searchAnchor && typeof ev.searchAnchor.worldX === 'number' ? ev.searchAnchor.worldX : ev.worldX;
        const x = view.W * 0.25 + (anchorX - cameraX) * ppm;
        if(x < -12 || x > view.W + 12) continue;
        const y = view.H * window.SceneModel.plane(STRATA_CONST.GEO, 'walk').contactY - 5;
        view.ctx.save();view.ctx.translate(x,y);view.ctx.rotate(Math.PI / 4);
        view.ctx.strokeStyle = '#e8a33d';view.ctx.lineWidth = 1.5;view.ctx.strokeRect(-5,-5,10,10);
        view.ctx.fillStyle = '#e8a33d';view.ctx.fillRect(-1.5,-1.5,3,3);view.ctx.restore();
      }
    }
  }
};

window.CoverSystem = CoverSystem;
