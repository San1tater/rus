'use strict';

/* 人形敵人裝備與屍體繪製。只有文末公開接口供其他模組調用。 */
(function(){
  const _EQI = {
    human_raider:{
      head:['ssh68','sssh94','kolpak'],
      top:['paca','6b23','zhuk3'],
      primary:['aks74u','aks74un','ak74','akms','akm','akmn']
    },
    human_raider_vet:{
      head:['6b47','6b47m','kiver','maska'],
      top:['6b13','6b13m','6b231','6b232'],
      primary:['ak74m','ak103','ak104','ak105','ak12']
    },
    human_rocket_gunner:{
      head:['6b47','6b47m'],
      top:['6b23','6b231'],
      primary:['ak74','akms','akmn']
    }
  };
  const _pmReq = Object.create(null);

  function _pickR(list){
    return list && list.length ? list[Math.floor(Math.random() * list.length)] : null;
  }

  function _getRandomEquipForEnemy(id){
    const pool = _EQI[id];
    if(!pool) return null;
    return {
      head:_pickR(pool.head),
      top:_pickR(pool.top),
      primary:_pickR(pool.primary)
    };
  }

  function _resolveEnemyPoolId(id){
    if(typeof HUMAN_ENEMY_DATA === 'undefined') return null;
    if(HUMAN_ENEMY_DATA[id]) return id;
    const humanId = 'human_' + id;
    return HUMAN_ENEMY_DATA[humanId] ? humanId : null;
  }

  function _pmWeapon(unit){
    if(!unit) return null;
    let weapon = null;
    if(typeof _enemyActiveWeapon === 'function'){
      try { weapon = _enemyActiveWeapon(unit); } catch(e){}
    }
    if(!weapon){
      const exhausted = unit._exhaustedWeapons || {};
      weapon = unit._activeWeapon
        || (unit.primaryWeapon && !exhausted[unit.primaryWeapon.id] && unit.primaryWeapon)
        || (unit.secondaryWeapon && !exhausted[unit.secondaryWeapon.id] && unit.secondaryWeapon)
        || (unit.melee && !exhausted[unit.melee.id] && unit.melee)
        || null;
    }
    if(!weapon || !weapon.id) return null;
    const slot = unit.primaryWeapon && unit.primaryWeapon.id === weapon.id
      ? 'primary'
      : (unit.secondaryWeapon && unit.secondaryWeapon.id === weapon.id ? 'secondary' : 'melee');
    return {id:weapon.id,slot:slot};
  }

  function _pmEquip(unit,id){
    if(!unit._corpseEquip){
      const pool = _EQI[id] || _EQI.human_raider;
      const activeWeapon = _pmWeapon(unit);
      const equipment = {
        head:unit.helmet || _pickR(pool.head),
        top:unit.body || _pickR(pool.top)
      };
      if(activeWeapon) equipment[activeWeapon.slot] = activeWeapon.id;
      else equipment.primary = _pickR(pool.primary);
      unit._corpseEquip = equipment;
      unit._corpseSlot = activeWeapon ? activeWeapon.slot : 'primary';
    }
    return unit._corpseEquip;
  }

  /* 屍體畫布與活體共用比例；腳底錨點固定在 0.98，底部由窗格自然裁切。 */
  function _renderEnemyCorpseCanvas(enemy,fxH,frame){
    const rig = window.PuppetRig;
    if(!rig || !enemy || !(fxH > 0)) return null;
    const enemyId = enemy.eid || enemy.id;
    if(!enemyId) return null;
    const poolId = _resolveEnemyPoolId(enemyId) || 'human_raider';
    const equipment = _pmEquip(enemy,poolId);
    const slot = enemy._corpseSlot || 'primary';
    const weaponId = equipment[slot] || null;
    const drawW = fxH * 2;
    const drawH = fxH;
    const anchorX = drawW / 2;
    const anchorY = drawH * .98;
    const flip = window._unitCorpseFlip(enemy,true);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(2,Math.round(drawW * 2));
    canvas.height = Math.max(2,Math.round(drawH * 2));
    const context = canvas.getContext('2d');

    function draw(frameIdx){
      context.setTransform(2,0,0,2,0,0);
      context.clearRect(0,0,drawW,drawH);
      window._withUnitWeaponPose(enemy,flip,slot,weaponId,function(){rig.draw(context,anchorX,anchorY,(fxH * CHAR_HEIGHT_FACTOR) / 386,{
        anim:'dead',
        frame:frameIdx == null ? 9999 : frameIdx,
        flip:flip,
        slot:slot,
        weaponId:weaponId,
        head:equipment.head,
        top:equipment.top,
        colors:_pmColors('enemy'),
        ammoBox:_pmAmmo(weaponId)
      });});
    }

    draw(frame);
    return {canvas:canvas,drawW:drawW,drawH:drawH,footX:anchorX,footY:anchorY,draw:draw};
  }

  function _pmCorpseAt(context,x,y,scale,enemyId,frame,unit){
    const rig = window.PuppetRig;
    if(!rig || !context || !(scale > 0)) return;
    const poolId = _resolveEnemyPoolId(enemyId) || 'human_raider';
    let equipment = null;
    let slot = null;
    let weaponId = null;

    if(unit){
      const activeWeapon = _pmWeapon(unit);
      equipment = {head:unit.helmet || null,top:unit.body || null};
      if(activeWeapon){
        equipment[activeWeapon.slot] = activeWeapon.id;
        slot = activeWeapon.slot;
        weaponId = activeWeapon.id;
      }
    }
    if(!weaponId){
      if(!_pmReq[poolId]){
        _pmReq[poolId] = _getRandomEquipForEnemy(poolId) || {
          head:'ssh68',top:'6b231',primary:'ak74'
        };
      }
      equipment = _pmReq[poolId];
      slot = equipment.primary ? 'primary' : (equipment.secondary ? 'secondary' : (equipment.melee ? 'melee' : null));
      weaponId = slot ? equipment[slot] : null;
    }

    var flip=window._unitCorpseFlip(unit,true);window._withUnitWeaponPose(unit,flip,slot,weaponId,function(){rig.draw(context,x,y,scale,{
      anim:'dead',
      frame:frame == null ? 9999 : frame,
      flip:flip,
      slot:slot,
      weaponId:weaponId,
      head:equipment.head,
      top:equipment.top,
      colors:_pmColors('enemy'),
      ammoBox:_pmAmmo(weaponId)
    });});
  }

  function preloadEnemyEquipmentIcons(){
    const ids = Object.create(null);
    for(const key in _EQI){
      const pool = _EQI[key];
      if(pool.head) pool.head.forEach(id => { ids[id] = true; });
      if(pool.top) pool.top.forEach(id => { ids[id] = true; });
      if(pool.primary) pool.primary.forEach(id => { ids[id] = true; });
    }
    /* 圖標仍在首次使用時按需載入；這裡只維持既有的延遲預載入口。 */
    setTimeout(function(){
      for(const id in ids){
        try { getHeroImg(window.getItemIconPath(id)); } catch(e){}
      }
    },200);
  }

  window._getRandomEquipForEnemy = _getRandomEquipForEnemy;
  window._pmCorpseAt = _pmCorpseAt;
  window._renderEnemyCorpseCanvas = _renderEnemyCorpseCanvas;
  window.preloadEnemyEquipmentIcons = preloadEnemyEquipmentIcons;
})();
