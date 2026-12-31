'use strict';

/* 真人編組戰：沿用現有 Boss 操作介面與統一武器核心。
   每名成員獨立承傷、耗彈、治療、移動與掉落；沒有科幻技能或階段狀態。 */
(function(){
  const legacy = {
    start:window.startBossBattle,
    playerShoot:window.playerShoot,
    updateBossBullets:window.updateBossBullets,
    offscreenMount:window._bossOffscreenMount
  };
  const PARTS = ['other','top','face','head'];
  const HUMAN_BOX = { width:.5, height:1.7, centerY:.85, depth:.5, bodyDepth:.5 };

  /* 發現是唯一的目標入口。路線只參與感知，不在下游彈道、動畫或碰撞各層另設禁令。 */
  const Contacts={
    init:function(b){
      const s=squadOf(b);if(!s)return;
      s.contacts={player:new Map(),squad:new Map(),lastSquad:new Map()};
      this.refresh(b,_simNow());
    },
    refresh:function(b,now){
      const s=squadOf(b);if(!s||!s.contacts)return;
      now=typeof now==='number'?now:_simNow();
      const px=b.playerWorldX,pr=b.playerRouteId||'main',previousRoute=s.contacts.playerRoute||pr,previousSquad=s.contacts.squad;
      if(previousRoute!==pr){
        for(const entry of previousSquad.entries()){
          s.contacts.lastSquad.set(entry[0],Object.assign({},entry[1],{routeId:pr,x:px,z:b.playerWorldZ||0,seenAt:now,sourceId:'route-transition'}));
        }
      }
      const player=new Map(),squad=new Map();
      for(const a of actorsOf(b)){
        if(a.hp<=0)continue;
        const dist=Math.abs(a.worldX-px);
        if(b.sweep||((a.routeId||'main')===pr&&dist<=window.getEntityDetectableR(a))){
          a._seenByPlayer=true;
          player.set(a.id,{target:a,routeId:a.routeId||'main',x:a.worldX,z:a.worldZ||0,seenAt:now,sourceId:'player'});
        }
        if(!b.sweep&&(a.routeId||'main')===pr&&dist<=b.engagedRange){
          squad.set(a.id,{target:s.combat.allies[0],routeId:pr,x:px,z:b.playerWorldZ||0,seenAt:now,sourceId:a.id,shared:false});
        }
      }
      if(!b.sweep){
        const scout=actorsOf(b).find(function(a){return a.hp>0&&a._behavior.recon&&Math.abs(a.worldX-px)<=b.engagedRange;});
        s.sharedPlayerSeen=!!scout;
        if(scout){
          for(const a of actorsOf(b)){
            if(a.hp<=0||squad.has(a.id))continue;
            squad.set(a.id,{target:s.combat.allies[0],routeId:pr,x:px,z:b.playerWorldZ||0,seenAt:now,sourceId:scout.id,shared:true});
          }
        }
      }
      for(const entry of squad.entries())s.contacts.lastSquad.set(entry[0],entry[1]);
      s.contacts.player=player;s.contacts.squad=squad;s.contacts.playerRoute=pr;
      b.engaged=squad.size>0;
    },
    playerRouteChanged:function(b,from,to){
      const s=squadOf(b);if(!s||!s.contacts)return;
      const now=_simNow();
      /* 玩家穿過門洞時保留最後已知路線；否則支路 AI 永遠以為玩家仍在原路線。 */
      for(const entry of s.contacts.lastSquad.values()){
        if(entry.routeId!==from)continue;
        entry.routeId=to;entry.x=b.playerWorldX;entry.z=b.playerWorldZ||0;entry.seenAt=now;entry.shared=true;
      }
    },
    playerHas:function(b,a){return!!(a&&a.hp>0&&squadOf(b)&&squadOf(b).contacts&&squadOf(b).contacts.player.has(a.id));},
    squadHas:function(b,a){return!!(a&&a.hp>0&&squadOf(b)&&squadOf(b).contacts&&squadOf(b).contacts.squad.has(a.id));},
    squadContact:function(b,a){return a&&squadOf(b)&&squadOf(b).contacts?squadOf(b).contacts.squad.get(a.id)||null:null;},
    lastSquadContact:function(b,a){
      const entry=a&&squadOf(b)&&squadOf(b).contacts?squadOf(b).contacts.lastSquad.get(a.id)||null:null;
      return entry&&_simNow()-entry.seenAt<=8000?entry:null;
    },
    targets:function(b){
      const self=this,s=squadOf(b),active=b&&b.sweep&&s&&s.combat?new Set(s.combat.enemies):null;
      /* 掃蕩已知全員位置，但眼前可選、可見的人員必須屬於目前實彈階段；
         支路仍由門洞坍塌結算，不能作為主路的無效人偶穿場。 */
      return aliveActors(b).filter(function(a){return self.playerHas(b,a)&&(!active||active.has(a));});
    }
  };
  window.BossContacts=Contacts;

  window.bossIcon=function(id){
    const base=String(id||'').replace(/_ii$/,''),path='icons/bosses/'+base+'.png';
    const suffix=typeof assetSuffix==='function'?assetSuffix(path):'';
    const tier=String(id||'').indexOf('_ii')>=0?' boss-ii-tint':'';
    return '<img class="boss-person-badge'+tier+'" src="'+path+suffix+'" alt="">';
  };

  function squadOf(b){ return b && b._squad ? b._squad : null; }
  function actorsOf(b){ const s=squadOf(b); return s ? s.actors : []; }
  function aliveActors(b){ return actorsOf(b).filter(function(a){ return a.hp > 0; }); }
  function selected(b){
    const s=squadOf(b); if(!s) return null;
    if(b.aimSource==='manual'){
      const manual=s.byId[s.selectedId];
      if(Contacts.playerHas(b,manual))return manual;
      b.aimSource='auto';
    }
    const a=Contacts.targets(b).slice().sort(function(x,y){
      return Math.abs(x.worldX-b.playerWorldX)-Math.abs(y.worldX-b.playerWorldX);
    })[0]||null;
    s.selectedId=a?a.id:null;
    return a;
  }
  function groupOf(bid){ return window.BOSS_SQUAD_DATA && window.BOSS_SQUAD_DATA[bid]; }
  function baseBossId(bid){ return String(bid || '').replace(/_ii$/,''); }
  function ammoFor(id, rarity){
    const d=AMMO[id];if(!d)throw new Error('Unknown squad ammo: '+id);
    /* 型號不由定義稀有度改寫；實際彈藥稀有度只跟隨這名敵人的全身裝備檔位。 */
    return { id:id, rarity:rarity || '一般', def:d };
  }
  function makeWeapon(spec){
    if(!spec) return null;
    const def=WEAPONS[spec.id]; if(!def) throw new Error('Unknown squad weapon: '+spec.id);
    const ammo=ammoFor(spec.ammo, spec.rarity);
    return { id:spec.id, rarity:spec.rarity || '一般', ammoId:ammo.id, ammoRarity:ammo.rarity,
      ammoInMag:def.mag, magsLeft:spec.mags, magSize:def.mag,
      dmg:ammo.def.dmg, penMM:ammo.def.penMM || 0 };
  }
  function makeActor(source, bid, index){
    source=JSON.parse(JSON.stringify(source));
    const a=Object.assign({}, source);
    a.rarity=source.rarity || (source.behavior && source.behavior.gearRarity) || '一般';
    a.helmetRarity=a.rarity; a.bodyRarity=a.rarity;
    a.eid='raider_vet'; a.bossMemberId=source.id; a.id=source.id; a.bossId=bid;
    a.name=source.name; a.isBoss=false; a.isSquadMember=true; a.isPlayer=false;
    a.hp=Math.max(1,Math.round(ENEMIES[a.eid].hp*(RARITY_MULT[a.rarity]||1))); a.maxHp=a.hp;
    a.primaryWeapon=makeWeapon(source.primary?Object.assign({},source.primary,{rarity:a.rarity}):null);
    a.secondaryWeapon=makeWeapon(source.secondary?Object.assign({},source.secondary,{rarity:a.rarity}):null);
    a._activeWeapon=null; a._exhaustedWeapons={};
    a.helmet=source.helmet; a.body=source.body; a.shoes=source.shoes||null;
    a.shoesRarity=a.rarity;
    if(a.grenade)a.grenade.rarity=a.rarity;
    if(a.melee)a.melee.rarity=a.rarity;
    const headArmor=a.helmet ? equipArmorValue(a.helmet,a.helmetRarity) : 0;
    const bodyArmor=a.body ? equipArmorValue(a.body,a.bodyRarity) : 0;
    const shoesArmor=a.shoes ? equipArmorValue(a.shoes,a.shoesRarity) : 0;
    a.armor=Math.round(headArmor+bodyArmor+shoesArmor); a.maxArmor=a.armor;
    a.armorLevel=Math.max(a.helmet ? getHelmetTotalLevel(a.helmet) : 0, a.body && ARMOR[a.body] ? ARMOR[a.body].level : 0);
    a._aabbOverride=Object.assign({},HUMAN_BOX);
    a.worldZ=0;
    Object.defineProperty(a,'_ballisticZ',{ configurable:true, get:function(){return this.worldZ||0;}, set:function(v){this.worldZ=v;} });
    a._vx=0; a._lastWorldX=a.worldX;
    a._nextFireAt=_simNow()+600+index*170;
    a._nextRepositionAt=_simNow()+1500+index*300;a._patrolAnchorX=a.worldX;a._patrolStage=index%2;
    a._moveAnimName='idle'; a._moveAnimStart=_simNow();
    a._behavior=Object.assign({},source.behavior,{gearRarity:a.rarity});
    a.hitBase=a._behavior.hitBase;
    a.detectableR=window.getEntityDetectableR(a);
    a._known=false;
    return a;
  }
  function makePlayerTarget(b){
    return {
      isPlayer:true, y:0, _known:true, detectableR:b.engagedRange,
      get worldX(){ return battle ? battle.playerWorldX : 0; },
      set worldX(v){ if(battle)battle.playerWorldX=v; },
      get worldZ(){ return battle ? (battle.playerWorldZ || 0) : 0; },
      set worldZ(v){ if(battle)battle.playerWorldZ=v; },
      get _ballisticZ(){ return battle ? (battle.playerWorldZ || 0) : 0; },
      set _ballisticZ(v){ if(battle)battle.playerWorldZ=v; },
      get hp(){ return battle ? battle.playerHp : 0; },
      set hp(v){ if(battle){battle.playerHp=Math.max(0,v);state.player.hp=battle.playerHp;} },
      get armor(){ return battle ? battle.playerArmor : 0; },
      set armor(v){ if(battle){battle.playerArmor=Math.max(0,v);state.player.armor=battle.playerArmor;} }
    };
  }
  function sceneCovers(b){
    if(typeof getBossStrataScene!=='function') return [];
    const scene=getBossStrataScene(b.bossId); if(!scene) return [];
    const out=[];
    for(const e of scene.route.els){
      if(!e || typeof e.x!=='number') continue;
      const asset=e.a, meta=window.STRATA_META && window.STRATA_META[asset];
      if(!meta || (!e.combatCover && !(window.COVER_ASSET_MATERIAL && window.COVER_ASSET_MATERIAL[asset]))) continue;
      out.push({ id:e.id || ('boss-cover-'+asset+'@'+e.x), asset:asset,
        worldX:e.x-scene.worldX, width:meta.w || 1, height:meta.h || 1 });
    }
    return out;
  }
  function ensureMapEnd(b){
    if(typeof b.worldMaxX==='number')return;
    if(typeof getBossStrataScene!=='function')return;
    const scene=getBossStrataScene(b.bossId);if(!scene||!scene.route||!Array.isArray(scene.route.nodes)||!scene.route.nodes.length)return;
    let end=NaN;
    const start=typeof BOSS_WORLD_START==='number'?BOSS_WORLD_START:95;
    const sceneStart=scene.worldX+start;
    const arena=scene.route.nodes.find(function(n){return sceneStart>=n.x0&&sceneStart<n.x1;});
    if(arena)end=arena.x1-scene.worldX;
    if(!isFinite(end))end=scene.route.nodes[scene.route.nodes.length-1].x1-scene.worldX;
    /* 不把實際門洞截在可行走區外；若最近的連接點在下一節點，撤離終點才延伸到該節點。 */
    if(b._doorwayGraph&&Array.isArray(b._doorwayGraph.doors)){
      const usable=b._doorwayGraph.doors.some(function(d){return d.worldX>=0&&d.worldX<=end-.5;});
      if(!usable){
        const next=b._doorwayGraph.doors.filter(function(d){return d.worldX>=0&&d.worldX>end-.5;}).sort(function(x,y){return x.worldX-y.worldX;})[0];
        if(next){const node=scene.route.nodes.find(function(n){return next.sceneWorldX>=n.x0&&next.sceneWorldX<n.x1;});if(node)end=node.x1-scene.worldX;}
      }
    }
    const minEnd=start+5;
    b.worldMaxX=Math.max(minEnd,end-.5);
    /* 撤離點是地圖終點的獨立出口，與分岔門洞分開。 */
    b.extractionX=b.worldMaxX;
  }
  function selectActor(b,a,keepAim,manual){
    if(!a||!Contacts.playerHas(b,a))return false;
    const s=squadOf(b); if(!s) return false;
    s.selectedId=a.id;
    b.bossTarget=a;
    b.aimSource=manual===true?'manual':'auto';
    if(!keepAim){ b.aimPart='top'; b.aimLocal={part:'top',u:.5,v:.65}; }
    syncSelected(b);
    return true;
  }
  function syncPlayerDepth(b){
    const sprite=document.querySelector('.hero-f .sprite'),fx=document.getElementById('battle-fx');
    if(!sprite||!fx||!window.SceneModel||!SceneModel.groundYRatio)return;
    const ppm=b.bgPixelsPerMeter||_viewH(fx)*CHAR_HEIGHT_FACTOR/PLAYER_HEIGHT_M;
    const offset=(SceneModel.groundYRatio(b.playerWorldZ||0,.95,ppm,_viewH(fx))-.95)*_viewH(fx);
    sprite.style.transform='translateX(-50%) translateY('+offset+'px)';
  }
  function syncSelected(b){
    const s=squadOf(b); if(!s) return;
    const a=selected(b);
    if(!a){b.bossTarget=null;window._unitAimPointTrack(b,null,_simNow());const fighter=document.getElementById('fighter-boss');if(fighter)fighter.style.display='none';syncPlayerDepth(b);return;}
    b.bossTarget=a; b.bossName=a.name;
    b.bossHp=Math.max(0,a.hp); b.bossMaxHp=a.maxHp;
    b.bossArmor=Math.max(0,a.armor); b.bossMaxArmor=a.maxArmor;
    b.bossWorldX=a.worldX;
    b.shieldMaxHp=0; b.shieldHp=0;
    if(s.combat) s.combat.sm=b.sm;
    const aimKey=a.id+'|'+(b.aimSource||'auto')+'|'+(b.aimLocal?(b.aimLocal.part+','+b.aimLocal.u+','+b.aimLocal.v):'');
    const forceReacquire=b.aimSource==='manual'&&b._aimManualKey!==aimKey;b._aimManualKey=aimKey;
    window._unitAimPointTrack(b,window._unitAutoAimPoint(b,a,b.weapon&&b.weapon.id),_simNow(),forceReacquire);
    syncPlayerDepth(b);
  }
  function mountSquadCanvas(b){
    const fx=document.getElementById('battle-fx');
    const world=(window.SceneModel&&typeof SceneModel.worldRoot==='function')?SceneModel.worldRoot(document.getElementById('zone1')):null;
    if(!fx||!world) return null;
    let cv=document.getElementById('boss-squad-canvas');
    if(!cv){
      cv=document.createElement('canvas'); cv.id='boss-squad-canvas';
      cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:'+window.SceneModel.bossActorZ.player+';pointer-events:auto;touch-action:none;';
      world.appendChild(cv);
      cv.addEventListener('pointerdown',function(e){
        if(e.button!==undefined && e.button!==0) return;
        if(!battle || !squadOf(battle)) return;
        e.preventDefault(); e.stopPropagation();
        const r=cv.getBoundingClientRect(), x=e.clientX-r.left, y=e.clientY-r.top;
        const list=Contacts.targets(battle).slice().sort(function(a,c){ return Math.abs(a.worldX-battle.playerWorldX)-Math.abs(c.worldX-battle.playerWorldX); });
        for(const a of list){
          const hit=actorPointerRect(battle,a),rect=hit.aim;
          if(x<hit.x || x>hit.x+hit.w || y<hit.y || y>hit.y+hit.h) continue;
          selectActor(battle,a,false,true);
          const u=Math.max(0,Math.min(1,(x-rect.x)/rect.w));
          const v=Math.max(0,Math.min(1,1-(y-rect.y)/rect.h));
          battle.aimLocal={part:window._partFromYRatio(v),u:u,v:v};
          battle.aimPart=battle.aimLocal.part;
          placeAimMarker(cv,x,y);
          syncSelected(battle);
          break;
        }
      },{passive:false});
    }
    /* 與探索一致：活體在 player 層，屍體在 corpse 層，近景與前景只按世界深度遮擋。 */
    let dead=document.getElementById('boss-corpse-canvas');
    if(!dead){
      dead=document.createElement('canvas');dead.id='boss-corpse-canvas';
      dead.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:'+window.SceneModel.bossActorZ.corpse+';pointer-events:none;';
      world.appendChild(dead);
    }
    cv._corpseCanvas=dead;
    return cv;
  }
  function placeAimMarker(parent,x,y){
    /* canvas 的子節點只是後備內容，不能用作可見圖層。 */
    const host=parent&&parent.tagName==='CANVAS'?parent.parentNode:parent;
    let mk=document.getElementById('aim-marker');
    if(!mk){ mk=document.createElement('div');mk.id='aim-marker';mk.className='aim-marker'; }
    if(host&&mk.parentNode!==host)host.appendChild(mk);
    mk.style.left=x+'px';mk.style.top=y+'px';
    if(mk._timer)clearTimeout(mk._timer);
    mk._timer=setTimeout(function(){if(mk.parentNode)mk.parentNode.removeChild(mk);},1000);
  }
  function actorRect(b,a){
    const m=window._bossScreenMetrics();
    const xN=m.px+(a.worldX-b.playerWorldX)/m.srw*(1-m.px);
    const spriteH=m.H*CHAR_HEIGHT_FACTOR*(455.74/386);
    const groundY=window.SceneModel&&SceneModel.groundYRatio?SceneModel.groundYRatio(a.worldZ||0,.95,m.ppm,m.H)*m.H:m.H*.95;
    const w=Math.max(24,HUMAN_BOX.width*m.ppm), h=spriteH;
    return { x:xN*m.W-w/2, y:groundY-h, w:w, h:h, xN:xN, groundY:groundY };
  }
  function actorAnim(a,now){
    if(a.hp<=0) return {name:'dead',startTime:a._deathStart||now};
    if(a._healUntil && now<a._healUntil) return {name:'heal_melee',startTime:a._healStart||now};
    return getUnitAnimState(a,now);
  }
  /* 輸入命中使用實際人偶與武器邊界；瞄準幾何仍沿用原 actorRect。 */
  function actorPointerRect(b,a){
    const r=actorRect(b,a),now=_simNow(),an=actorAnim(a,now),frame=computeAnimFrame(an.name,an.startTime,now);
    const m=window._bossScreenMetrics(),eq=equipForRender(a),w=(typeof _enemyActiveWeapon==='function')?_enemyActiveWeapon(a):a.primaryWeapon;
    const slot=w?(a.primaryWeapon===w?'primary':(a.secondaryWeapon===w?'secondary':'melee')):null;
    const flip=window._unitFaceTarget(a,a.worldX>=b.playerWorldX);
    const cfg=slot&&window.PuppetRig?PuppetRig.weaponCfg(slot,eq[slot]):null;
    const bb=window.PuppetRig?window._withUnitWeaponPose(a,flip,slot,eq[slot],function(){return PuppetRig.bbox(an.name,frame,flip,cfg,{head:eq.head,top:eq.top});}):null;
    if(!bb)return{x:r.x,y:r.y,w:r.w,h:r.h,aim:r};
    const s=m.H*CHAR_HEIGHT_FACTOR/386,cx=r.x+r.w/2;
    return{x:cx+s*(bb.x0-200),y:r.groundY+s*(bb.y0-515),w:s*bb.w,h:s*bb.h,aim:r};
  }
  function equipForRender(a){
    const w=(typeof _enemyActiveWeapon==='function') ? _enemyActiveWeapon(a) : a.primaryWeapon;
    const eq={head:a.helmet||null,top:a.body||null};
    if(w){ const slot=a.primaryWeapon===w?'primary':(a.secondaryWeapon===w?'secondary':'melee');eq[slot]=w.id; }
    return eq;
  }
  function corpseVisual(b,a){
    const m=window._bossScreenMetrics(),r=actorRect(b,a),frame=computeAnimFrame('dead',a._deathStart||_simNow(),_simNow());
    if(!a._corpseVisual)a._corpseVisual=_renderEnemyCorpseCanvas(a,m.H,frame);
    const v=a._corpseVisual;if(!v)return null;
    if(typeof v.draw==='function')v.draw(frame);
    return{v:v,r:r};
  }
  function drawActor(ctx,b,a,ghost){
    if(a.hp<=0&&!ghost){
      const visual=corpseVisual(b,a);if(!visual)return;
      const v=visual.v,r=visual.r,left=r.x+r.w/2-v.footX,top=r.groundY-v.footY;
      if(left+v.drawW<-80||left>_viewW(ctx.canvas)+80||top+v.drawH<-80||top>_viewH(ctx.canvas)+80)return;
      /* 背板為 2×，輸出必須使用邏輯尺寸；不得把屍體放大兩倍。 */
      ctx.drawImage(v.canvas,left,top,v.drawW,v.drawH);return;
    }
    const now=_simNow(), an=actorAnim(a,now), frame=computeAnimFrame(an.name,an.startTime,now);
    const m=window._bossScreenMetrics(), r=actorRect(b,a);
    const eq=equipForRender(a), w=(typeof _enemyActiveWeapon==='function')?_enemyActiveWeapon(a):a.primaryWeapon;
    const slot=w?(a.primaryWeapon===w?'primary':(a.secondaryWeapon===w?'secondary':'melee')):null;
    const flip=window._unitFaceTarget(a,a.worldX>=b.playerWorldX);
    if(ghost){
      const W=_viewW(ctx.canvas),H=_viewH(ctx.canvas);
      _raidDrawHuman(ctx,W/2,H*.95,H*CHAR_HEIGHT_FACTOR/386,eq,{},an.name,frame,slot,'enemy',flip,false,a._healUntil?((a.meds[0]||{}).id||null):null,null,null,a);
    } else {
      _raidDrawHuman(ctx,r.x+r.w/2,r.groundY,m.H*CHAR_HEIGHT_FACTOR/386,eq,{},an.name,frame,slot,'enemy',flip,false,a._healUntil?((a.meds[0]||{}).id||null):null,null,null,a);
    }
  }

  function initSquad(b,bid){
    const group=groupOf(bid); if(!group) return null;
    const actors=group.members.map(function(m,i){return makeActor(m,bid,i);});
    const byId={};actors.forEach(function(a){byId[a.id]=a;});
    const event={type:'combat',bossId:bid,content:actors,cleared:false};
    actors.forEach(function(a){window._setEnemyEvent(a,event);});
    const combat={active:true,resolved:false,sceneType:'boss',sweep:false,
      allies:[makePlayerTarget(b)],enemies:actors,bullets:b.bullets,tracers:b.tracers,
      sparks:b.sparks||(b.sparks=[]),explosions:b.explosions||(b.explosions=[]),
      sm:b.sm,covers:sceneCovers(b),playerCanvas:null,playerFirst:true};
    b._squad={bid:bid,actors:actors,byId:byId,event:event,combat:combat,selectedId:'leader',lastPlayerX:b.playerWorldX};
    ensureMapEnd(b);
    b.bossTarget=actors[0]; b.aimPart='top';b.aimLocal={part:'top',u:.5,v:.65};
    b._atkTL=null;b.bossDash=null;b.bossCast=null;b.skillCds={};
    window._combat=combat;
    if(window.CoverSystem)window.CoverSystem.initialize(combat);
    Contacts.init(b);
    const oldSprite=document.getElementById('boss-sprite');if(oldSprite)oldSprite.style.display='none';
    ['boss-battle-canvas','boss-ghost','boss-offscreen'].forEach(function(id){const el=document.getElementById(id);if(el)el.remove();});
    mountSquadCanvas(b);
    selectActor(b,Contacts.targets(b)[0],false);
    window._bossOffscreenMount();
    return b._squad;
  }

  /* 結構 HP = 總承載力超出路綫恆載的安全餘量（N）。彈藥公式不改寫；
     槍彈只移除局部截面，爆炸由現有超壓造成支座破裂，超載才會整段失穩。 */
  const CONCRETE={
    compressivePa:30e6,tensileKPa:3500,rhaEquivalentMM:30,
    supportAreaM2:.18,supportSpacingM:1.5,deadLoadN:10.75e6,
    /* 支座斷面：截面面積 0.18 m²、寬 0.3 m → 高 0.6 m（推定值，用於受彎截面削弱）。 */
    supportWidthM:.3,supportHeightM:.6,
    /* 動能穿孔：小於此口徑只是表面崩落（承載力影響極小），大於則削弱截面。 */
    spallHoleMM:20,
    /* 結構完整度（統一傷害值尺度）：手榴彈約 4 發、RPG/ATGM/炮彈 1～2 發破門。 */
    integrityHp:3000,
    /* 結構被命中時破片能擋住的立體角比例（期望命中片數係數）。 */
    fragHitFrac:0.0676
  };
  function newRouteSupports(){
    return[-1,0,1].map(function(n){return{id:'support-'+n,localX:n*CONCRETE.supportSpacingM,
      areaM2:CONCRETE.supportAreaM2,fracture:0};});
  }
  /* 結構完整度 = 統一傷害值尺度（不再是 MN 承載力）。 */
  function routeMaxHp(){return CONCRETE.integrityHp;}
  function makeSweepStructures(b){
    if(!b._doorwayGraph)return[];
    return b._doorwayGraph.doors.map(function(d){
      return{id:d.id+'-structure',eid:'doorway',name:'鋼筋混凝土路綫段',isStructure:true,isBoss:false,isSquadMember:false,
        routeId:'branch',_doorway:d,worldX:d.worldX,worldZ:0,_ballisticZ:0,y:0,
        material:'reinforced_concrete',thicknessMM:250,integrityModel:'route_segment',supports:newRouteSupports(),deadLoadN:CONCRETE.deadLoadN,
        hp:routeMaxHp(),maxHp:routeMaxHp(),armor:0,maxArmor:0,_known:true,detectableR:Infinity,targetable:true,
        _aabbOverride:{width:d.width||1.7,height:d.height||2.45,centerY:(d.height||2.45)/2,depth:d.width||1.7,bodyDepth:d.width||1.7}};
    });
  }
  function doorDisplayName(a){const d=a&&a._doorway,meta=d&&window.STRATA_META&&window.STRATA_META[d.asset];return(meta&&meta.n)||(d&&d.label)||'門洞';}
  /* 混凝土唯一受載入口。這裡不讀取或修改彈藥的 baseDmg：
     既有口徑／穿深只決定穿孔面積；既有裝藥與超壓只決定各支座的破裂。 */
  function routeCapacity(a){
    return(a.supports||[]).reduce(function(sum,s){
      return sum+Math.max(0,s.areaM2)*CONCRETE.compressivePa*Math.max(0,1-s.fracture);
    },0);
  }
  function nextStructureSupport(a){
    if(!a||!Array.isArray(a.supports)||!a.supports.length)return null;
    return a.supports.slice().sort(function(x,y){
      const cx=x.areaM2*(1-x.fracture),cy=y.areaM2*(1-y.fracture);
      return cy-cx||Math.abs(x.localX)-Math.abs(y.localX);
    })[0]||null;
  }
  window._bossStructureNextSupport=nextStructureSupport;
  function structureAimX(a){
    const next=nextStructureSupport(a);if(!next)return a&&a.worldX;
    const width=a._aabbOverride&&a._aabbOverride.width||1.7;
    /* 只瞄準實際門洞內的位置；支路內部不成為目標。 */
    return a.worldX+next.localX/(CONCRETE.supportSpacingM*3)*width;
  }
  window._bossStructureAimX=structureAimX;
  function concreteDamage(a,shot){
    shot=shot||{};
    const before=a.hp;
    const bound=shot.supportId?a.supports.find(function(s){return s.id===shot.supportId;}):null;
    /* 實彈綁定的支座才是結算位置；包圍盒近緣不能取代支座。 */
    const impactX=bound?a.worldX+bound.localX:(typeof shot.hitX==='number'&&isFinite(shot.hitX)?shot.hitX:a.worldX);
    let kineticLoss=0,blastLoss=0,maxPressure=0;
    /* 動能命中：統一傷害模型 ——
       穿過混凝土等效厚度（RHA 30mm）→ 結構傷害＝彈藥傷害值；
       未穿透 → 只是表面崩落：彈藥傷害值 ×（孔洞面積 ÷ 支座截面積）。 */
    if(shot.caliberMM>0){
      const target=bound||a.supports.slice().sort(function(x,y){return Math.abs(a.worldX+x.localX-impactX)-Math.abs(a.worldX+y.localX-impactX);})[0];
      const dmgBase=(shot.dmg>0&&isFinite(shot.dmg))?shot.dmg:0;
      const holeM2=Math.PI/4*Math.pow(shot.caliberMM/1000,2)*Math.min(1,Math.max(0,shot.penMM||0)/CONCRETE.rhaEquivalentMM);
      if((shot.penMM||0)>CONCRETE.rhaEquivalentMM){
        kineticLoss=dmgBase;
        target.fracture=1;                       /* 貫通：該支座失效 */
      } else {
        kineticLoss=dmgBase*(holeM2/Math.max(1e-6,target.areaM2));
      }
      target.areaM2=Math.max(0,target.areaM2-holeM2);
    }
    /* 爆炸影響所有支座，壓力按各自與爆心的實際距離衰減。 */
    let kg=window._blastChargeKg(shot.blastKey||shot.ammoId);
    if(!(kg>0)&&shot.mixIsHE===true)kg=shot.wid==='kpvt'?.008:(shot.wid==='nsvt'?.006:0);
    if(!(kg>0)&&shot.preset==='高爆'&&(shot.wid==='kpvt'||shot.wid==='nsvt'))kg=shot.wid==='kpvt'?.008:.006;
    if(kg>0){
      for(const s of a.supports){
        const dist=Math.max(.5,Math.abs(a.worldX+s.localX-impactX)),kPa=window._blastKPa(kg,dist,true);
        maxPressure=Math.max(maxPressure,kPa);
        if(kPa<=CONCRETE.tensileKPa)continue;
        const failed=Math.max(0,Math.min(1,(kPa-CONCRETE.tensileKPa)/(CONCRETE.compressivePa/1000-CONCRETE.tensileKPa)));
        s.fracture=Math.min(1,s.fracture+(1-s.fracture)*failed);
      }
      /* 統一傷害通道：超壓傷害 × 衰減（衰減與裝甲厚度綁定，規則同載具）＋ 破片投送傷害 */
      const dist2=Math.max(.5,Math.abs(a.worldX-impactX));
      const att=(typeof window._blastAttenuation==='function')
        ? window._blastAttenuation(CONCRETE.rhaEquivalentMM, shot.directPenMM||0) : 1;
      const mult=(typeof shot.blastMult==='number'&&shot.blastMult>0)?shot.blastMult:1;
      const od=window._blastDamage(kg,dist2,true,mult);
      if(od>0)blastLoss+=od*att;
      if(shot.fragEff>0&&shot.fragments>0){
        const rays=shot.fragments*(shot.hitFrac!=null?shot.hitFrac:CONCRETE.fragHitFrac);
        blastLoss+=rays*shot.fragEff;
      }
    }
    a.hp=Math.max(0,before-kineticLoss-blastLoss);
    const lost=Math.min(before,kineticLoss+blastLoss);
    const state=a._structureDamage||(a._structureDamage={kinetic:0,blast:0,hits:0});
    state.kinetic+=kineticLoss;state.blast+=blastLoss;state.hits++;
    a._lastStructureEffect={hpLost:lost,kinetic:kineticLoss,blast:blastLoss,remaining:a.hp,peakKPa:maxPressure,integrityMax:routeMaxHp()};
    return a._lastStructureEffect;
  }
  window._bossConcreteDamage=concreteDamage;
  window.BOSS_STRUCTURE_INTEGRITY=routeMaxHp();
  function sweepStructureHit(a){
    if(!a||typeof window._sweepLog!=='function')return;
    const fx=a._lastStructureEffect;
    if(!a._hitLogged){
      a._hitLogged=true;
      const kind=fx&&fx.blast>0?'爆破損壞':'表層剝落';
      window._sweepLog('命中 '+doorDisplayName(a)+'，'+kind+(fx?' −'+fmtNum(fx.hpLost):''));
    }
    const ratio=a.hp/a.maxHp,stage=ratio<=.25?3:(ratio<=.5?2:(ratio<=.75?1:0));
    if(stage>(a._structureLogStage||0)&&a.hp>0){a._structureLogStage=stage;window._sweepLog(doorDisplayName(a)+'結構完整度 '+Math.ceil(ratio*100)+'%');}
  }
  window._bossSweepStructureHit=sweepStructureHit;
  function syncSweepStructures(b){
    const s=squadOf(b);if(!s||!s.structures)return;
    const mainAlive=aliveActors(b).some(function(a){return(a.routeId||'main')==='main';});
    const hasBranch=aliveActors(b).some(function(a){return(a.routeId||'main')==='branch';});
    s._mainWasAlive=mainAlive;
    for(const d of s.structures)d.targetable=!!(!mainAlive&&hasBranch&&!d._doorway.destroyed&&d.worldX>b.playerWorldX);
    /* 目標集同時供索敵、彈道碰撞與濺射使用：主路階段不含支路人物；
       主路清空後只攻擊可達門洞，支路人物由坍塌結算，不被流彈跨階段擊殺。 */
    const enemies=mainAlive?actorsOf(b).filter(function(a){return(a.routeId||'main')==='main';}):[];
    if(!mainAlive&&hasBranch){for(const d of s.structures){if(d.targetable)enemies.push(d);}}
    s.combat.enemies=enemies;
    s.stage=mainAlive?'main':(hasBranch?'doors':'done');
  }
  function logSweepStage(b){
    const s=squadOf(b);if(!s||s._loggedStage===s.stage||typeof window._sweepLog!=='function')return;
    s._loggedStage=s.stage;
    if(s.stage==='main')window._sweepLog('索敵：主路 '+aliveActors(b).filter(function(a){return(a.routeId||'main')==='main';}).length+' 名敵人');
    if(s.stage==='doors'){
      window._sweepLog('主路已清空，轉攻支路連接點');
      const next=s.structures.filter(function(d){return d.targetable;}).sort(function(x,y){return x.worldX-y.worldX;})[0];
      if(next)window._sweepLog('索敵：支路有敵，轉攻 '+doorDisplayName(next));
    }
  }
  window._bossSweepFilterTargets=function(wid,list){
    const b=battle;if(!b||!b.sweep||!squadOf(b))return list;
    const mainAlive=aliveActors(b).some(function(a){return(a.routeId||'main')==='main';});
    if(mainAlive)return list.filter(function(t){return!t.isStructure&&(t.routeId||'main')==='main';});
    return list.filter(function(t){return t.isStructure&&t.targetable;});
  };
  window._bossSweepNoteTarget=function(target,wid){
    const b=battle;if(!b||!b.sweep||!target)return;
    const s=b._squad;if(!s.targetLog)s.targetLog={};
    const key=(target.isStructure?'structure:':'person:')+target.id;if(s.targetLog[key])return;
    s.targetLog[key]=true;
    const wn=typeof window._vehicleWeaponDisplayName==='function'?window._vehicleWeaponDisplayName(wid,b.sweep.vid):wid;
    if(target.isStructure)window._sweepLog('索敵：'+doorDisplayName(target)+'，'+wn+' 開始攻擊');
    else window._sweepLog('主路索敵：'+target.name+'，'+wn+' 開火');
  };
  function initSweepSquad(b,bid){
    const group=groupOf(bid);if(!group)return null;
    const actors=group.members.map(function(m,i){return makeActor(m,bid,i);}),byId={};
    actors.forEach(function(a){a._known=true;byId[a.id]=a;});
    const event={type:'combat',bossId:bid,content:actors,cleared:false};actors.forEach(function(a){window._setEnemyEvent(a,event);});
    const combat=window._combat,structures=makeSweepStructures(b);
    combat.enemies=actors.slice();combat.sweep=true;combat.covers=[];
    b._squad={bid:bid,actors:actors,byId:byId,event:event,combat:combat,structures:structures,selectedId:'leader',lastPlayerX:b.playerWorldX,sweep:true};
    window._lastSweepSquad=b._squad;
    syncSweepStructures(b);
    Contacts.init(b);
    if(typeof window._sweepLog==='function'){
      const main=actors.filter(a=>(a.routeId||'main')==='main').length,branch=actors.length-main;
      window._sweepLog('發現主路敵人 ×'+fmtNum(main)+(branch?'；其他路線敵人 ×'+fmtNum(branch):''));
    }
    if(window.BossDoorways)window.BossDoorways.tick(b);
    mountSquadCanvas(b);selectActor(b,actors[0],false);
    return b._squad;
  }
  window.startBossBattle=function(bid,opts){
    opts=opts||{};
    if(!groupOf(bid)) return legacy.start(bid,opts);
    if(window.SceneFX)SceneFX.activate('combat');
    const support=window.BTRSupport;
    if(support&&support.active&&support.sessionOwner==='explore'&&typeof support._suspend==='function')support._suspend();
    if(battle&&window._bossSquadAbort)window._bossSquadAbort();
    if(window._combatCleanup)window._combatCleanup();
    if(window.MuzzleFX)window.MuzzleFX.clearOwner('boss');
    const exploreWasActive=!!(window._explore&&window._explore.active);
    if(window._explore)window._explore.active=false;
    const result=legacy.start(bid,opts);
    if(!battle) return result;
    /* Boss 場景只暫停探索；返回時以此恢復原世界，不得讓渲染器重新隨機地圖。 */
    battle._exploreWasActive=exploreWasActive;
    /* 首個 AI 幀之前建立屏幕度量，確保首發實彈也有曳光。 */
    const _fxStart=document.getElementById('battle-fx');
    if(_fxStart){
      battle.sm=computeScreenMetrics(_fxStart.clientWidth,_fxStart.clientHeight);
      battle.bgPixelsPerMeter=battle.sm.bgPixelsPerMeter;
    }
    if(battle.sweep)initSweepSquad(battle,bid);else initSquad(battle,bid);
    return result;
  };
  window._bossSquadOf=squadOf;
  window._bossSquadActors=actorsOf;
  window._bossSquadSelected=selected;
  window._bossSquadSelect=selectActor;
  window._bossSquadSync=syncSelected;
  window._bossSquadRect=actorRect;
  window._bossSquadDrawActor=drawActor;
  window._bossSquadInit=initSquad;

  /* 後半部：瞄準、實彈、AI、渲染與結算。 */

  /* ===== 手動瞄準與虛影 ===== */
  window._bossDetectableR=function(){
    const a=selected(battle);return a?a.detectableR:70;
  };
  window.isAimPartInRange=function(){
    if(typeof battle==='undefined'||!battle)return false;
    const a=selected(battle);if(!a||a.hp<=0)return false;
    const dist=Math.abs(a.worldX-battle.playerWorldX);
    const range=(battle.playerWeaponRangeM||30)+HUMAN_BOX.width/2;
    return dist<=range;
  };
  window._bossAABB=function(){return Object.assign({},HUMAN_BOX);};
  window._bossWeakMap=function(){return[];};
  window._bossPartFromUV=function(tgt,u,v){return window._partFromYRatio(v);};
  window._bossLiveAimPart=function(part){return PARTS.indexOf(part)>=0;};
  window._bossDefaultAimPart=function(){return'top';};
  window._bossResetAimIfInvalid=function(){
    if(!battle)return false;
    const a=selected(battle);if(!a)return false;
    battle.aimPart='top';battle.aimLocal={part:'top',u:.5,v:.65};return true;
  };
  function pickAimPartFromClick(canvasX,canvasY){
    if(!battle)return null;
    const a=selected(battle);if(!a)return null;
    const r=actorRect(battle,a);
    if(canvasX<r.x||canvasX>r.x+r.w||canvasY<r.y||canvasY>r.y+r.h)return null;
    return window._partFromYRatio(1-(canvasY-r.y)/r.h);
  }
  window.pickAimPartFromClick=pickAimPartFromClick;
  window._bossSetAimFromCanvas=function(part,canvasX,canvasY){
    if(!battle||PARTS.indexOf(part)<0)return false;
    const a=selected(battle);if(!a)return false;
    const r=actorRect(battle,a);
    battle.aimPart=part;battle.aimSource='manual';
    battle.aimLocal={part:part,u:Math.max(0,Math.min(1,(canvasX-r.x)/r.w)),v:Math.max(0,Math.min(1,1-(canvasY-r.y)/r.h))};
    syncSelected(battle);
    return true;
  };
  window.getAimTargetPos=function(){
    if(!battle)return{x:.75,y:.6};
    const a=selected(battle);if(!a)return{x:battle.bx,y:.6};
    const r=actorRect(battle,a),m=window._bossScreenMetrics();
    const local=battle.aimLocal||{u:.5,v:.65};
    return{x:(r.x+local.u*r.w)/m.W,y:(r.y+(1-local.v)*r.h)/m.H};
  };
  window._bossAimMeters=function(){
    if(!battle)return{aimY:.85,aimZ:0,aimWX:0};
    const a=selected(battle);if(!a)return{aimY:.85,aimZ:0,aimWX:battle.playerWorldX};
    const local=battle.aimLocal||{u:.5,v:.65};
    const aimZ=(a.worldZ||0)+(local.u-.5)*HUMAN_BOX.width;
    return{aimY:Math.max(0,Math.min(HUMAN_BOX.height,local.v*HUMAN_BOX.height)),aimZ:aimZ,aimWX:a.worldX+(local.u-.5)*HUMAN_BOX.width};
  };
  window._bossOffscreenMount=function(){
    const scene=document.querySelector('.battle-scene');if(!scene)return null;
    let bub=document.getElementById('boss-offscreen');
    if(!bub){
      bub=document.createElement('div');bub.id='boss-offscreen';bub.className='boss-offscreen';
      bub.innerHTML='<div class="bub" id="boss-offscreen-bub"><div class="in"><span class="d" id="boss-offscreen-d">0</span></div></div>';
      scene.appendChild(bub);
      document.getElementById('boss-offscreen-bub').addEventListener('pointerdown',function(e){
        if(e.button!==undefined&&e.button!==0)return;e.preventDefault();e.stopPropagation();
        if(!battle)return;battle.ghostOpen=!battle.ghostOpen;window._bossOffscreenUpdate();
      },{passive:false});
    }
    let gh=document.getElementById('boss-ghost');
    if(!gh){
      gh=document.createElement('div');gh.id='boss-ghost';gh.className='boss-ghost';
      gh.innerHTML='<div class="lbl" id="boss-ghost-lbl">虛影</div><canvas id="boss-ghost-canvas"></canvas><div class="scan"></div>';
      scene.appendChild(gh);
      gh.addEventListener('pointerdown',function(e){
        if(e.button!==undefined&&e.button!==0)return;e.preventDefault();e.stopPropagation();
        if(!battle)return;
        const cv=document.getElementById('boss-ghost-canvas'),r=cv.getBoundingClientRect();
        const a=selected(battle);if(!a)return;
        const localRect=actorRect(battle,a),W=r.width,H=r.height;
        const bodyW=Math.max(24,W*HUMAN_BOX.width/1.7),bodyH=H*(455.74/386)*CHAR_HEIGHT_FACTOR;
        const rect={x:(W-bodyW)/2,y:H*.95-bodyH,w:bodyW,h:bodyH};
        const x=e.clientX-r.left,y=e.clientY-r.top;
        if(x<rect.x||x>rect.x+rect.w||y<rect.y||y>rect.y+rect.h)return;
        const u=(x-rect.x)/rect.w,v=1-(y-rect.y)/rect.h;
        battle.aimLocal={part:window._partFromYRatio(v),u:u,v:v};battle.aimPart=battle.aimLocal.part;battle.aimSource='manual';
        placeAimMarker(gh,x,y);syncSelected(battle);window._bossGhostRender();
      },{passive:false});
    }
    return{bub:bub,gh:gh};
  };
  window._bossGhostRender=function(){
    if(!battle)return;
    const gh=document.getElementById('boss-ghost'),cv=document.getElementById('boss-ghost-canvas'),fx=document.getElementById('battle-fx');
    if(!gh||!cv||!fx)return;
    const H=battle.playerCanvasH||_viewH(fx)||281,W=battle.playerCanvasW||Math.round(H*1.2);
    gh.style.width=W+'px';gh.style.height=H+'px';
    const dpr=window.getCanvasDpr(2);cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
    const ctx=cv.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
    const a=selected(battle);if(!a)return;
    ctx.save();ctx.globalAlpha=.48;drawActor(ctx,battle,a,true);ctx.restore();
    const lbl=document.getElementById('boss-ghost-lbl');if(lbl)lbl.textContent='虛影 · '+window._fmtDistN(Math.abs(a.worldX-battle.playerWorldX))+'m · '+a.name;
  };
  window._bossOffscreenUpdate=function(){
    if(!battle||!squadOf(battle))return;
    const m=window._bossOffscreenMount();if(!m)return;
    const a=selected(battle);
    if(!a){m.bub.classList.remove('on');m.gh.classList.remove('on');return;}
    const dist=Math.abs(a.worldX-battle.playerWorldX),off=battle.bx>1.02||battle.bx<-.02;
    const show=off&&dist<=a.detectableR&&!battle.settling&&battle.active;
    m.bub.classList.toggle('on',show);if(!show)battle.ghostOpen=false;
    m.bub.classList.toggle('open',!!battle.ghostOpen);
    const targetLeft=battle.bx<-.02;
    m.bub.style.left=targetLeft?'8px':'auto';m.bub.style.right=targetLeft?'auto':'8px';
    m.gh.style.left=targetLeft?'0':'auto';m.gh.style.right=targetLeft?'auto':'0';
    const dEl=document.getElementById('boss-offscreen-d');if(dEl)dEl.textContent=window._fmtDistN(dist);
    const bEl=document.getElementById('boss-offscreen-bub');
    if(bEl){const tot=Math.max(1,a.maxHp+a.maxArmor),cur=Math.max(0,a.hp+a.armor),arc=Math.round(Math.max(0,Math.min(1,cur/tot))*360);bEl.style.background='conic-gradient(#e05252 0deg '+arc+'deg, rgba(20,18,16,.95) '+arc+'deg 360deg)';}
    const open=!!battle.ghostOpen&&show;m.gh.classList.toggle('on',open);if(open)window._bossGhostRender();
  };

  /* ===== 編組與彈道渲染 ===== */
  window.renderBossBattleCanvas=function(){
    if(!battle||!squadOf(battle))return;
    const cv=mountSquadCanvas(battle);if(!cv)return;
    const W=_viewW(cv),H=_viewH(cv),dpr=window.getCanvasDpr(2);
    const bw=Math.max(1,Math.round(W*dpr)),bh=Math.max(1,Math.round(H*dpr));
    const dead=cv._corpseCanvas||mountSquadCanvas(battle)._corpseCanvas;
    if(cv.width!==bw||cv.height!==bh){cv.width=bw;cv.height=bh;}
    if(dead&&(dead.width!==bw||dead.height!==bh)){dead.width=bw;dead.height=bh;}
    const ctx=cv.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
    const deadCtx=dead.getContext('2d');deadCtx.setTransform(dpr,0,0,dpr,0,0);deadCtx.clearRect(0,0,W,H);
    /* 活體與屍體分層，不互相覆蓋；屍體也只屬於自己的世界路線。 */
    const corpseRoute=battle.playerRouteId||'main';
    for(const a of actorsOf(battle)){
      if(a.hp>0)continue;
      if((a.routeId||'main')!==corpseRoute)continue;
      if(!battle.sweep&&!a._seenByPlayer)continue;
      drawActor(deadCtx,battle,a,false);
    }
    const visibleActors=battle.sweep?Contacts.targets(battle):aliveActors(battle).filter(function(a){return Contacts.playerHas(battle,a);});
    for(const a of visibleActors){
      const r=actorRect(battle,a);if(r.x+r.w<-80||r.x>W+80||r.groundY<-80||r.y>H+80)continue;
      drawActor(ctx,battle,a,false);
    }
    if(window.MuzzleFX)window.MuzzleFX.render(ctx,'boss',function(w){
      const q=window._bossWorldToScreenN(w.x,w.y,w.z);return{x:q.x*W,y:q.y*H};
    });
    if(window._renderTracers)_renderTracers(battle,ctx,W,H,'bottom');
    if(typeof _renderBattleFX==='function')_renderBattleFX(ctx,battle);
    const selectedActor=selected(battle),fighter=document.getElementById('fighter-boss');
    if(fighter)fighter.style.display=selectedActor&&battle.bx>-.05&&battle.bx<1.05?'':'none';
  };
  window.updateBattleBossAnim=function(){ /* 各成員動畫由自身世界狀態計算。 */ };

  /* ===== 玩家實彈 → 指定成員 ===== */
  function lootForActor(a){if(!a._pendingLoot)a._pendingLoot=rollEnemyLoot(a,{degrade:true,boss:true});return a._pendingLoot;}
  function bossClearAmmoReward(){
    const equipped=state.player&&state.player.equipped||{};
    for(const slot of ['primary','secondary']){
      const weapon=equipped[slot]&&itemDef(equipped[slot]);
      if(!weapon||!weapon.cal)continue;
      const candidates=Object.keys(AMMO).filter(function(id){
        const def=AMMO[id];return def.cal===weapon.cal&&def.rarity==='傳奇'&&!def.enemyOnly;
      }).sort(function(a,b){
        return (AMMO[b].penMM||0)-(AMMO[a].penMM||0)||(AMMO[b].dmg||0)-(AMMO[a].dmg||0);
      });
      if(candidates.length)return[{id:candidates[0],rarity:'傳奇',count:Math.max(1,weapon.mag||30)}];
    }
    return[];
  }
  function collectDeadLoot(b,commit){
    const loot=[];
    for(const a of actorsOf(b)){
      if(a.hp>0)continue;
      const drops=lootForActor(a);for(const d of drops){loot.push(d);if(commit)invAdd(d.id,d.rarity,d.count);}
    }
    const s=squadOf(b);
    /* 全滅獎勵只在同一條結算入口生成；撤離、彈盡與部分擊殺都不會取得。 */
    if(s&&actorsOf(b).length>0&&aliveActors(b).length===0){
      if(!s._clearAmmoReward)s._clearAmmoReward=bossClearAmmoReward();
      for(const d of s._clearAmmoReward){loot.push(d);if(commit)invAdd(d.id,d.rarity,d.count);}
    }
    return loot;
  }
  function collapseDoorway(b,a){
    const state=a._doorway;if(!state||state.destroyed)return;
    b._collapseInProgress=true;
    state.destroyed=true;a._deathReported=true;a.hp=0;a.targetable=false;
    if(typeof window._sweepLog==='function')window._sweepLog(doorDisplayName(a)+'坍塌，支路敵人全滅');
    if(state.source){const el=state.source;el._bossOriginalAsset=el._bossOriginalAsset||el.a;el._bossOriginalType=el._bossOriginalType||el.t;el.a='rubble';el.t='prop';}
    if(typeof window._bossWorldToScreenN==='function'&&typeof _spawnExplosionSmoke==='function'){
      const fx=document.getElementById('battle-fx'),W=fx?_viewW(fx):400,H=fx?_viewH(fx):500,sp=window._bossWorldToScreenN(state.worldX,1);
      const ppm=b.bgPixelsPerMeter||H*CHAR_HEIGHT_FACTOR/PLAYER_HEIGHT_M;
      _spawnExplosionSmoke(b,sp.x*W,sp.y*H,2.2*ppm);
    }
    for(const member of actorsOf(b)){
      if((member.routeId||'main')==='branch'&&member.hp>0){member.hp=0;actorDeath(b,member);}
    }
    syncSweepStructures(b);b._collapseInProgress=false;
  }
  function actorDeath(b,a){
    if(a&&a.isStructure){collapseDoorway(b,a);return;}
    if(!a || a._deathReported) return;
    a._deathReported=true;a._deathStart=_simNow();a._healUntil=0;a._vx=0;a._deathFlip=window._unitCorpseFlip(a,a.worldX>=b.playerWorldX);
    /* 死亡當下只記錄狀態；掉落品級等到全滅、撤離或彈盡結算時才隨機。 */
    if(window.CoverSystem)window.CoverSystem.release(a,false);
    const s=squadOf(b);if(!s)return;
    if(b.sweep&&!b._collapseInProgress&&(a.routeId||'main')==='main'&&typeof window._sweepLog==='function')window._sweepLog(a.name+' 被擊殺');
    if(typeof pushLog==='function')pushLog('<span class="pl">玩家</span> 擊殺 <b>'+a.name+'</b>。',[],'combat');
    if(aliveActors(b).length===0){s.event.cleared=true;endBattle(true);return;}
    if(s.selectedId===a.id){const next=aliveActors(b)[0];if(next)selectActor(b,next,false);}
    if(b.sweep)syncSweepStructures(b);
    syncSelected(b);
  }
  window.applyBossDamage=function(dmg,isCrit,penMM,isThrowable,skipHitFx,forceNonWeak,part,fleshDmg){
    if(!battle||!squadOf(battle))return null;
    const b=battle,ctx=window._hitCtx&&window._hitCtx.target;
    const a=ctx&&ctx.isSquadMember?ctx:selected(b);if(!a||a.hp<=0)return null;
    a._hurtUntil=_simNow()+250;a._hurtStart=_simNow();a._alertUntil=_simNow()+5000;a._alertX=b.playerWorldX;
    const proxy={hp:a.hp,armor:a.armor},actualHp0=a.hp,actualArmor0=a.armor;
    const res=applyDamage(proxy,dmg,penMM||0,{armorProvider:window._armorProviderFor(a),part:part||null,fleshDmg:(typeof fleshDmg==='number'&&isFinite(fleshDmg))?fleshDmg:null});
    a.hp=proxy.hp;a.armor=proxy.armor;
    const wearSlot=(part==='head'||part==='face')?'helmet':(part==='top'?'body':null);
    if(wearSlot){
      const wear=Math.max(0,res.hpLost)+Math.max(0,res.armorLost),total=Math.max(1,a.maxHp+a.maxArmor);
      if(!a._lootWear)a._lootWear={};
      a._lootWear[wearSlot]=Math.min(1,(a._lootWear[wearSlot]||0)+wear/total);
    }
    b.damageDealt+=(actualHp0-a.hp)+(actualArmor0-a.armor);
    if(!skipHitFx){
      const shown=res.hpLost>0?res.hpLost:res.armorLost;
      const hv=(typeof window._getTargetHitVisualWorld==='function')?window._getTargetHitVisualWorld(a):null;
      const pos=hv?window._bossWorldToScreenN(hv.wx,hv.wy,a.worldZ||0):getAimTargetPos();
      spawnHitFx('boss',0,'-'+Math.round(shown)+(isCrit?'!':''),(res.hpLost>0?(isCrit?'crit':''):'armor'),pos.x,pos.y);
    }
    syncSelected(b);if(a.hp<=0)actorDeath(b,a);
    return res;
  };
  window.playerShoot=function(){
    if(!battle||battle.settling)return false;
    const b=battle,w=window._bossPlayerWeaponForTarget();if(!w||b.reloading||b.consuming)return false;
    const def=w.def;if(!def.cal)return legacy.playerShoot();
    window._unitSetAttackTarget(b,b.bossTarget);
    if(!isAimPartInRange())return false;
    const _aimNow=_simNow();if(!window._unitAimReady(b,window._unitAutoAimPoint(b,b.bossTarget,w.id),_aimNow))return null;
    if(b.ammoInMag<=0){
      if(!(b.ammoRef&&b.ammoRef.count>0)){const switched=autoSwitchOnNoAmmo();if(!switched){b.firing=false;b.burstLeft=0;}return false;}
      triggerReload();return false;
    }
    b.shotLockUntil=_simNow()+350;
    battleHeroAnim.name=b.weaponSlot==='secondary'?'fire_secondary':'fire_primary';battleHeroAnim.frame=0;battleHeroAnim.lastUpdate=_simNow();battleHeroAnim.forcedEnd=_simNow()+350;
    b.ammoInMag--;
    const mz=getPlayerMuzzlePos(),fx=document.getElementById('battle-fx');
    const mw=(typeof window._bossMuzzleWorldFromN==='function')?window._bossMuzzleWorldFromN(b,mz):null;
    if(window.MuzzleFX)window.MuzzleFX.spawn(mz.x*(fx?_viewW(fx):400),mz.y*(fx?_viewH(fx):500),def.type==='機槍'?1.2:1,false,'boss',window._unitShotDirection(b,b.bossTarget),mw,window._unitWeaponPose(b,window._unitFaceTarget(b,false),w.id).worldAngle);
    const spd=(window.AMMO_SPEED_MS&&window.AMMO_SPEED_MS[def.cal])||800,hitRate=getHitRate(def.type),ref=b.ammoRef;
    const pen=ref?(AMMO[ref.id].penMM||0):0,pellets=ref?(AMMO[ref.id].pellets||1):1;
    const ammoId=ref?ref.id:null,ammoRarity=ref?ref.rarity:'一般',weaponRarity=w.rarity,weaponId=w.id,fbDmg=def.dmg||20;
    const chain=(b._chainShots||1),range=b.playerWeaponRangeM||30,aim=(typeof window._bossAimMeters==='function')?window._bossAimMeters():{aimY:.85,aimZ:0};
    for(let pi=0;pi<pellets;pi++){
      window._weaponFire({owner:b,weaponId:weaponId,ammoId:ammoId,ammoRarity:ammoRarity,penMM:pen,target:b.bossTarget,attacker:b,
        startX:b.playerWorldX,startY:1.3,startZ:b.playerWorldZ||0,targetWorldX:b.bossTarget.worldX,targetVx:0,targetY:0,
        flightSpeed:spd,hr:hitRate,burstCount:chain,weaponRange:range,aimY:aim.aimY,aimZ:aim.aimZ,
        guidanceMode:'none',isEnemyBullet:false,
        onHit:function(hx,hy,tgt,part){
          if(!battle||battle.settling||!tgt||tgt.hp<=0)return;
          const d=(typeof _calcAttackDamage==='function')?_calcAttackDamage({ammoId:ammoId,ammoRarity:ammoRarity,weaponRarity:weaponRarity,penMM:pen,fallbackDmg:fbDmg}):{baseDmg:fbDmg,crit:false};
          applyBossDamage(d.baseDmg,d.crit,pen,false,false,false,part||'top',d.fleshDmg);
        },
        onMiss:function(ix,iy){if(!battle)return;const sp=window._bossWorldToScreenN(ix,Math.max(0,iy));spawnHitFx('boss',0,'MISS','miss',sp.x,sp.y);}
      });
    }
    addProf(b.weaponSlot,.01);if(def.type)addProf(def.type,.01);refreshBattleControlsLive();return true;
  };

  /* ===== 敵方實彈 → 玩家 ===== */
  function squadEnemyFire(a,now){
    const b=battle;if(!b||!squadOf(b))return;
    const c=b._squad.combat,p=c.allies[0],dist=Math.abs(a.worldX-p.worldX);
    const range=_eRange(a);
    const contact=Contacts.squadContact(b,a);
    if(contact)window._unitSetAttackTarget(a,p);
    else if(a._attackTarget===p)a._attackTarget=null;
    if(!contact||(a.routeId||'main')!==(contact.routeId||'main')||a._healUntil||a._reloadEnd&&now<a._reloadEnd||dist>range)return;
    if(window.CoverSystem&&!window.CoverSystem.canFireAt(a,p,range)&&!window.CoverSystem.hasExplosiveTarget(a,p))return;
    if(a.grenade&&a.grenade.count>0&&(window.CoverSystem&&window.CoverSystem.protectingCover(p,a)||Math.random()<.08)){
      const grenadeRange=_getGrenadePhysics(a.grenade.id).maxRange;
      if(dist<=grenadeRange){a.grenade.count--;_enemyThrowGrenade(a,p,now);a._nextFireAt=now+1500;return;}
    }
    const fire=_enemyTryFire(a,now);if(!fire.ok)return;
    const w=_enemyWeaponForTarget(a,p);if(!w)return;
    fire.melee=_enemyWeaponIsMelee(w);
    const wd=WEAPONS[w.id];if(!wd)return;
    if(fire.melee){
      a._fireAnimName='attack_melee';a._fireAnimStart=now;a._fireAnimUntil=now+571;a._nextFireAt=now+Math.max(500,60000/(wd.rpm||120));
      setTimeout(function(){
        if(!battle||battle.settling||a.hp<=0||p.hp<=0||Math.abs(a.worldX-p.worldX)>_eRange(a))return;
        const ms=window._meleeStrike(a.worldX,p,{weaponId:w.id,weaponType:'近戰',hr:Math.round(a._behavior.hitBase*100),range:_eRange(a)});if(!ms)return;
        const prev=window._hitCtx;window._hitCtx={target:p,attacker:a,part:ms.part,x:ms.x,y:ms.y,z:ms.z,isDirect:true,melee:true};
        try{const r=_resolveSingleAttack({ammoId:null,ammoRarity:'一般',weaponRarity:a.rarity,penMM:wd.penMM||3,fallbackDmg:wd.dmg||25},p,{part:ms.part});p.hp=Math.max(0,p.hp-r.hpLost);p.armor=Math.max(0,p.armor-r.armorLost);spawnHitFx('player',0,'-'+r.totalShown,r.crit?'crit':'',battle.px,battle.py);window._bossHurtPlayer(battle,500);c._hurtUntil=battle._hurtUntil;if(p.hp<=0)endBattle(false);}finally{window._hitCtx=prev;}
      },357);return;
    }
    if(!window._unitAimReady(a,window._unitAutoAimPoint(a,p,w.id),now))return;
    _enemyCommitFire(a,w);
    a._fireAnimName=a.primaryWeapon===w?'fire_primary':(a.secondaryWeapon===w?'fire_secondary':'attack_melee');a._fireAnimStart=now;a._fireAnimUntil=now+250;
    a._nextFireAt=now+Math.max(200,60000/(wd.rpm||600));
    const ammo=ammoFor(w.ammoId,w.rarity),hr=Math.round(a._behavior.hitBase*100*.8),muzzle=_getEnemyMuzzlePos(a,p),fx=document.getElementById('battle-fx');
    const muzzleWorld=(typeof window._bossMuzzleWorldFromN==='function')?window._bossMuzzleWorldFromN(a,muzzle):null;
    if(window.MuzzleFX)window.MuzzleFX.spawn(muzzle.x*(fx?_viewW(fx):400),muzzle.y*(fx?_viewH(fx):500),wd.type==='機槍'?1.2:1,true,'boss',window._unitShotDirection(a,p),muzzleWorld,window._unitWeaponPose(a,window._unitFaceTarget(a,true),w.id).worldAngle);
    if(window.CoverSystem)window.CoverSystem.noteShot(a,p,(w.ammoInMag||0)+1);
    window._weaponFire({owner:b,weaponId:w.id,ammoId:ammo.id,ammoRarity:ammo.rarity,penMM:ammo.def.penMM||0,target:p,attacker:a,startX:a.worldX,startY:1.3,startZ:a.worldZ||0,
      flightSpeed:_ammoSpeedForCal(wd.cal),hr:hr,burstCount:(a._chainShots||1),weaponRange:_rangeOfWeaponDef(wd),guidanceMode:'none',isEnemyBullet:true,muzzleN:muzzle,
      onHit:function(hx,hy,tgt){
        if(!battle||battle.settling||!tgt||tgt.hp<=0)return;
        const r=_resolveSingleAttack({ammoId:ammo.id,ammoRarity:ammo.rarity,weaponRarity:w.rarity,penMM:ammo.def.penMM||0,fallbackDmg:ammo.def.dmg},tgt);
        tgt.hp=Math.max(0,tgt.hp-r.hpLost);tgt.armor=Math.max(0,tgt.armor-r.armorLost);
        const hv=(typeof window._getTargetHitVisualWorld==='function')?window._getTargetHitVisualWorld(tgt):null;
        const sp=hv?window._bossWorldToScreenN(hv.wx,hv.wy,tgt.worldZ||0):{x:battle.px,y:battle.py};
        spawnHitFx('player',0,'-'+r.totalShown+(r.crit?'!':''),r.crit?'crit':(r.hpLost>0?'enemy':'armor'),sp.x,sp.y);
        window._bossHurtPlayer(battle,500);c._hurtUntil=battle._hurtUntil;
        if(tgt.hp<=0)endBattle(false);
      },
      onMiss:function(ix,iy){if(battle){const sp=window._bossWorldToScreenN(ix,Math.max(0,iy));spawnHitFx('player',0,'MISS','armor',sp.x,sp.y);}}
    });
  }

  window.updateBossBullets=function(dt){
    const b=battle;if(!b||!squadOf(b))return;
    const now=_simNow();
    for(let i=b.bullets.length-1;i>=0;i--){
      const bullet=b.bullets[i];if(bullet.startTime&&bullet.duration)bullet.t=(now-bullet.startTime)/bullet.duration;else bullet.t=(bullet.t||0)+dt*3.5;
      if(bullet.t>=1){
        if(bullet.isGrenade&&typeof bullet.worldStartX==='number'){
          const fx=document.getElementById('battle-fx'),W=fx?_viewW(fx):400,H=fx?_viewH(fx):500;
          const landWX=bullet.worldStartX+(bullet.dir===-1?-1:1)*bullet.vx*bullet.T,sp=window._bossWorldToScreenN(landWX,0);
          const ppm=b.bgPixelsPerMeter||H*CHAR_HEIGHT_FACTOR/PLAYER_HEIGHT_M;
          if(typeof _spawnExplosionSmoke==='function')_spawnExplosionSmoke(b,sp.x*W,sp.y*H,4.5*ppm);
        }
        b.bullets.splice(i,1);if(bullet._onHit){window._lastBullet=bullet;try{bullet._onHit();}catch(e){console.error(e);}window._lastBullet=null;}if(battle!==b)return;
      }
    }
    /* 碰撞沿用同一目標入口：挑戰讀有效接觸，掃蕩讀目前階段目標集；
       已發射彈的指定目標仍由共用彈道核心保留，不另設路線補丁。 */
    const discovered=b.sweep?b._squad.combat.enemies.slice():Contacts.targets(b);
    const targets=discovered.concat(b._squad.combat.allies);
    window._tickWeaponBullets(b,dt,targets);
  };

  function moveActor(a,target,speed,dt){
    const old=a.worldX,dx=target-old,step=Math.min(Math.abs(dx),Math.max(0,speed*dt));if(step<=0)return;
    let next=old+(dx>0?step:-step);const dir=dx>0?1:-1,gap=.65,b=battle,c=b._squad.combat;
    /* 門洞沒有占用或容量；機動到連接點時，玩家不能把門洞永久堵死。 */
    const obstacles=aliveActors(b).filter(function(o){return o!==a;});
    if(!a._routeTarget)obstacles.push.apply(obstacles,c.allies);
    for(const o of obstacles){
      if(Math.abs((a.worldZ||0)-(o.worldZ||0))>.55)continue;
      if(dir>0&&old<=o.worldX-gap&&next>o.worldX-gap&&target<=o.worldX)next=Math.min(next,o.worldX-gap);
      if(dir<0&&old>=o.worldX+gap&&next<o.worldX+gap&&target>=o.worldX)next=Math.max(next,o.worldX+gap);
    }
    if(window.BossDoorways&&typeof window.BossDoorways.constrainActor==='function') next=window.BossDoorways.constrainActor(b,a,old,next,dir*speed);
    a.worldX=next;
  }
  function healAmount(a,med){const d=CONSUMABLES[med.id];return d?Math.round((d.heal+(d.healPct||0)*a.maxHp)*(RARITY_MULT[med.rarity]||1)):0;}
  function tickHeal(a,now){
    if(!a._healUntil)return false;
    if(a._hurtUntil&&now<a._hurtUntil){a._healUntil=0;return false;}
    if(now<a._healUntil)return true;
    const med=a._healItem;if(med&&med.count>0){med.count--;a.hp=Math.min(a.maxHp,a.hp+healAmount(a,med));}
    a._healUntil=0;a._healItem=null;return false;
  }
  function perhapsHeal(a,now,dist){
    if(a._healUntil||!a.meds||!a.meds.length||a.hp>=a.maxHp*.58)return false;
    const med=a.meds.find(function(m){return m.count>0;});if(!med)return false;
    const safe=dist>(a._behavior.medic?7:10);if(!safe)return false;
    a._healItem=med;a._healStart=now;a._healUntil=now+2000;a._nextFireAt=a._healUntil;return true;
  }
  function patrolActor(b,a,now,dt){
    if(a.role==='sniper'||a._behavior.recon)return;
    if(a._alertUntil&&now<a._alertUntil&&typeof a._alertX==='number'){
      a._patrolTargetX=null;
      if(Math.abs(a.worldX-a._alertX)>2)moveActor(a,a._alertX,chaseSpeed(a),dt);
      return;
    }
    /* 巡邏目的地跨帧保存；計時器只決定何時選下一段，不把移動壓成單帧位移。 */
    if(typeof a._patrolTargetX==='number'){
      moveActor(a,a._patrolTargetX,a._behavior.advance||1.4,dt);
      if(Math.abs(a.worldX-a._patrolTargetX)>.06&&now<a._patrolTargetUntil)return;
      a._patrolTargetX=null;
    }
    if(now<a._nextRepositionAt)return;
    a._nextRepositionAt=now+2500;a._patrolStage=(a._patrolStage+1)%2;
    a._patrolTargetX=a._patrolAnchorX+(a._patrolStage?2:-2);a._patrolTargetUntil=now+1800;
    moveActor(a,a._patrolTargetX,a._behavior.advance||1.4,dt);
  }
  function combatReposition(b,a,contact,now,dt){
    if(!contact||a._coverBinding||a._reloadEnd){a._combatTargetX=null;return false;}
    /* 側移同樣保存目的地；完成或逾時後才允許距離控制接管。 */
    if(typeof a._combatTargetX==='number'){
      moveActor(a,a._combatTargetX,a._behavior.advance||1.4,dt);
      const arrived=Math.abs(a.worldX-a._combatTargetX)<=.06;
      if(!arrived&&now<a._combatTargetUntil)return true;
      a._combatTargetX=null;
      return arrived;
    }
    if(now<a._nextRepositionAt)return false;
    a._nextRepositionAt=now+2200;
    const offset=a.id.length%2?1.5:-1.5;
    a._combatTargetX=a.worldX+offset;a._combatTargetUntil=now+1100;
    moveActor(a,a._combatTargetX,a._behavior.advance||1.4,dt);
    return true;
  }
  function routeDoorFor(b,a,contact){
    if(!b._doorwayGraph||!contact)return null;
    const doors=b._doorwayGraph.doors.filter(function(d){return!d.destroyed;});
    doors.sort(function(x,y){
      const sx=Math.abs(a.worldX-x.worldX)+.25*Math.abs(contact.x-x.worldX);
      const sy=Math.abs(a.worldX-y.worldX)+.25*Math.abs(contact.x-y.worldX);
      return sx-sy;
    });
    return doors[0]||null;
  }
  function chaseSpeed(a){return Math.max(3.6,a._behavior.advance||1.4);}
  window.updateBossAI=function(dt,now){
    const b=battle;if(!b||!squadOf(b)||b.settling||b.sweep)return;
    const s=b._squad,c=s.combat;c.sm=b.sm;window._combat=c;
    Contacts.refresh(b,now);
    if(window.CoverSystem)window.CoverSystem.tick(c,dt,now);
    for(const a of actorsOf(b)){
      if(a.hp<=0)continue;
      const oldX=a.worldX,contact=Contacts.squadContact(b,a),last=contact||Contacts.lastSquadContact(b,a);
      const targetX=contact?contact.x:(last?last.x:b.playerWorldX),dist=Math.abs(a.worldX-targetX);
      if(a._hurtUntil&&now<a._hurtUntil){a._vx=0;continue;}
      if(a._behavior.flank&&contact&&dist<=10&&!a._ambushDone){a._ambushDone=true;a._ambushUntil=now+450;}
      if(a._ambushUntil){if(now<a._ambushUntil){a._vx=0;continue;}a._ambushUntil=0;}
      if(tickHeal(a,now)){a._vx=0;continue;}
      if(last&&b._doorwayGraph&&(a.routeId||'main')!==last.routeId&&!a._routeTarget){
        const range=_eRange(a),sameRoute=(a.routeId||'main')===last.routeId;
        const canFire=!!contact&&sameRoute&&dist<=range&&(!window.CoverSystem||window.CoverSystem.canFireAt(a,c.allies[0],range));
        const ambush=(a._behavior.flank&&dist>6)||(a.role==='guard'&&dist>10),needsPosition=!canFire&&a.role!=='sniper'&&!a._behavior.recon;
        /* 追出支路必須使用玩家換路後的最後已知路線；狙擊／偵察保留原位。 */
        const lostPursuit=!contact&&now-last.seenAt<12000&&a.role!=='sniper'&&!a._behavior.recon;
        const contactPursuit=!!contact&&a._behavior.flank&&dist<=20;
        if(ambush||needsPosition||lostPursuit||contactPursuit){const door=routeDoorFor(b,a,last);if(door){a._routeTarget=last.routeId;a._routeTargetDoor=door.id;}}
      }
      let movingToDoor=false;
      if(a._routeTarget){
        const door=b._doorwayGraph&&b._doorwayGraph.doors.find(function(d){return d.id===a._routeTargetDoor&&!d.destroyed;});
        if(door){moveActor(a,door.worldX,chaseSpeed(a),dt);movingToDoor=true;}
        else{a._routeTarget=null;a._routeTargetDoor=null;}
      }
      const didReposition=movingToDoor?false:combatReposition(b,a,contact,now,dt);
      if(!movingToDoor&&contact&&!perhapsHeal(a,now,dist)){
        const behavior=a._behavior,binding=a._coverBinding;
        if(behavior.cover&&!binding&&(a._reloadEnd||a._hurtUntil)){
          const cover=window.CoverSystem&&window.CoverSystem.findCover(c,a,c.allies[0]);if(cover)window.CoverSystem.reserve(c,a,cover,c.allies[0]);
        }
        if(!didReposition&&!binding&&!a._reloadEnd){
          const preferred=behavior.preferred||16;
          if(dist>preferred+1.5){a._retreatTargetX=null;moveActor(a,contact.x+(a.worldX<contact.x?-preferred:preferred),chaseSpeed(a),dt);}
          else if(dist<preferred*.48){
            /* 同一次退後保留目標，穿越接觸點時不得重新翻轉目標側。 */
            const retreat=Math.max(.75,preferred*.65);
            if(typeof a._retreatTargetX!=='number')a._retreatTargetX=contact.x+(a.worldX<contact.x?retreat:-retreat);
            moveActor(a,a._retreatTargetX,behavior.advance||1.4,dt);
            if(Math.abs(a.worldX-a._retreatTargetX)<=.06)a._retreatTargetX=null;
          }
        }
        const anchor=aliveActors(b).find(function(x){return x.id==='leader';})||aliveActors(b)[0];
        if(anchor&&anchor!==a&&Math.abs(a.worldX-anchor.worldX)>(behavior.support||12)){
          moveActor(a,anchor.worldX+(a.worldX<anchor.worldX?-2:2),(behavior.advance||1.4)*1.15,dt);
        }
      }
      if(!movingToDoor&&!contact){
        a._retreatTargetX=null;
        if(last&&Math.abs(a.worldX-last.x)>1.2)moveActor(a,last.x,chaseSpeed(a),dt);
        else patrolActor(b,a,now,dt);
      }
      if(contact&&now>=a._nextFireAt)squadEnemyFire(a,now);
      a._vx=dt>0?(a.worldX-oldX)/dt:0;a._moveGait=Math.abs(a._vx)>=2.8?'run':'walk';if(Math.abs(a._vx)>.0001)a._moveFlipX=a._vx<0;a._lastWorldX=a.worldX;
    }
    if(b.playerHp<=0){endBattle(false);return;}
    s.lastPlayerX=b.playerWorldX;syncSelected(b);
  };

  /* 地圖終點撤離：地點氣泡只負責讀秒，普通受擊不重置，離開範圍或死亡才中止。 */
  const EXTRACTION_MS=5000;
  function removeExtraction(){const el=document.getElementById('boss-extraction');if(el)el.remove();const smoke=document.getElementById('boss-extraction-smoke');if(smoke)smoke.remove();}
  function mountExtractionSmoke(b){
    if(typeof b.extractionX!=='number')return null;
    let el=document.getElementById('boss-extraction-smoke');
    if(!el){
      el=document.createElement('div');el.id='boss-extraction-smoke';el.className='boss-extraction-smoke';
      el.innerHTML='<i></i><i></i><i></i>';const scene=document.querySelector('.battle-scene');if(!scene)return null;scene.appendChild(el);
    }
    return el;
  }
  function mountExtraction(b){
    if(typeof b.extractionX!=='number')return null;
    let el=document.getElementById('boss-extraction');
    if(!el){
      el=document.createElement('div');el.id='boss-extraction';el.className='boss-doorway boss-extraction';
      el.innerHTML='<div class="bub" id="boss-extraction-bub"><div class="in"><span id="boss-extraction-text">'+window._bossBubbleIcon('door')+'</span></div></div>';
      const scene=document.querySelector('.battle-scene');if(!scene)return null;scene.appendChild(el);
      document.getElementById('boss-extraction-bub').addEventListener('pointerdown',function(e){
        if(e.button!==undefined&&e.button!==0)return;e.preventDefault();e.stopPropagation();
        if(!battle||battle.sweep||battle.settling||battle._extraction||Math.abs(battle.playerWorldX-battle.extractionX)>1)return;
        battle._extraction={startAt:_simNow(),duration:EXTRACTION_MS};
      },{passive:false});
    }
    return el;
  }
  window._bossExtractionTick=function(now){
    const b=battle;if(!b||b.sweep||b.settling||typeof b.extractionX!=='number'){removeExtraction();return;}
    const el=mountExtraction(b);if(!el)return;
    if(b._extraction&&Math.abs(b.playerWorldX-b.extractionX)>1)b._extraction=null;
    const show=Math.abs(b.playerWorldX-b.extractionX)<=1;
    el.classList.toggle('on',show);
    const fx=document.getElementById('battle-fx'),H=fx?_viewH(fx):500,px=typeof b.px==='number'?b.px:.25,srw=b.sm&&b.sm.screenRightWorld>0?b.sm.screenRightWorld:4.2;
    const xN=px+(b.extractionX-b.playerWorldX)/srw*(1-px);let yN=.68;const GEO=window.STRATA_CONST&&window.STRATA_CONST.GEO;
    if(GEO&&H>0)yN=GEO.GT-1.15*GEO.ppmSizeOf(H)*GEO.S_FAR/H;
    const smoke=mountExtractionSmoke(b);
    if(smoke){smoke.classList.toggle('on',Math.abs(b.playerWorldX-b.extractionX)<=20);smoke.style.left=(xN*100)+'%';smoke.style.top=(yN*100)+'%';}
    if(!show)return;
    el.style.left=(xN*100)+'%';el.style.top=(yN*100)+'%';
    const text=document.getElementById('boss-extraction-text'),bub=document.getElementById('boss-extraction-bub');
    if(b._extraction){
      const elapsed=now-b._extraction.startAt,remaining=Math.max(0,b._extraction.duration-elapsed),progress=Math.max(0,Math.min(1,elapsed/b._extraction.duration));
      if(text)text.textContent=String(Math.ceil(remaining/1000));
      if(bub)bub.style.background='conic-gradient(#e8a33d 0deg '+Math.round(progress*360)+'deg, rgba(20,18,16,.95) '+Math.round(progress*360)+'deg 360deg)';
      if(remaining<=0){b._extraction=null;endBattle(false,'extracted');}
    }else{
      if(text)text.innerHTML=window._bossBubbleIcon('door');if(bub)bub.style.background='';
    }
  };

  /* 掃蕩：載具主循環只負責運動、投影與實際接觸；擊殺全由現有彈道或接觸產生。 */
  window._sweepBattleTick=function(now,dt){
    const b=battle;if(!b||!squadOf(b))return;
    const s=b._squad,c=s.combat,btr=window.BTRSupport,ph=btr&&btr.active?btr.phase:null;
    if(btr&&btr.active&&typeof btr._vehicleSpeed==='number')b._worldSpeed=btr._vehicleSpeed;
    b.playerRouteId='main';b.playerWorldZ=0;if(btr)btr._routeDepthOffset=0;
    syncSweepStructures(b);
    const ahead=aliveActors(b).filter(function(a){return(a.routeId||'main')==='main'&&a.worldX>b.playerWorldX;}).sort(function(x,y){return x.worldX-y.worldX;})[0];
    let nextX=b.playerWorldX+b._worldSpeed*dt;
    if(ahead){
      const half=typeof window.getVehicleHalfLengthWorld==='function'?window.getVehicleHalfLengthWorld(b.sweep.vid):3.6;
      nextX=Math.min(nextX,ahead.worldX-half-.25);
    }
    b.playerWorldX=nextX;
    if(c&&c.allies&&c.allies[0])c.allies[0].worldX=b.playerWorldX;
    if(window.BossDoorways)window.BossDoorways.tick(b);
    const fx=document.getElementById('battle-fx'),W=fx?_viewW(fx):400,H=fx?_viewH(fx):500;
    if(!b.settling){
      const clip=btr&&btr.active?btr.playerClipH:0,dx=b.playerWorldX-(typeof b._sweepPrevPlayerX==='number'?b._sweepPrevPlayerX:b.playerWorldX),speed=dt>0?Math.abs(dx)/dt:0;
      const want=clip>0.01&&Math.abs(dx)>0.000001?(speed>3.3?'run':'walk'):'idle';
      if(battleHeroAnim.name!==want){battleHeroAnim.name=want;battleHeroAnim.frame=0;battleHeroAnim.lastUpdate=now;battleHeroAnim.forcedEnd=0;}
      b._sweepPrevPlayerX=b.playerWorldX;
    }
    b.sm=computeScreenMetrics(W,H);b.px=EXPLORE_HERO_X_RATIO;b.bgPixelsPerMeter=b.sm.bgPixelsPerMeter;
    if(c)c.sm=b.sm;
    syncSelected(b);
    b.bx=b.px+(b.bossWorldX-b.playerWorldX)/b.sm.screenRightWorld*(1-b.px);
    updateBattleHeroAnim(now);updateBattleBossAnim(now);
    if(_simCanRender()){
      renderBossStrata(document.getElementById('zone1'),b,now);
      updateFighterPos();renderBattleHeroCanvas();renderBossBattleCanvas();
    }
    if(window.MuzzleFX)window.MuzzleFX.update(dt);
    const dist=Math.abs(b.bossWorldX-b.playerWorldX),tot=actorsOf(b).reduce(function(n,a){return n+a.maxHp+a.maxArmor;},0),cur=aliveActors(b).reduce(function(n,a){return n+Math.max(0,a.hp)+Math.max(0,a.armor||0);},0),pct=Math.round(cur/Math.max(1,tot)*100);
    const key=(b.sweepOut?'sweepOut':(ph||'idle')),ammoOut=!!(b.resultData&&b.resultData.outcome==='ammo'),txt={enter:'載具出擊',arrive:'準備登車',sink:'登車完成',center:'前往目標',support:'交戰中',sweepOut:ammoOut?'彈藥耗盡，正在返回':'編組已清除，正在返回',idle:'待命'}[key]||key;
    const lp=document.getElementById('sweep-live-phase');if(lp)lp.textContent=txt;
    const nums=document.getElementById('sweep-live-nums');if(nums)nums.textContent='距離 '+window._fmtDistN(dist)+' m · '+Math.round(b._worldSpeed*3.6)+' km/h · ×'+fmtNum(b.sweep.total);
    const bar=document.getElementById('sweep-boss-bar');if(bar)bar.style.width=pct+'%';
    const bp=document.getElementById('sweep-boss-pct');if(bp)bp.textContent=pct+'%';
    if(b._lastPh!==key){b._lastPh=key;const evt={enter:'載具出擊，前往接應玩家',arrive:'車門開啟，準備登車',sink:'玩家登車完畢',center:'載具前往目標',support:'開始交戰，車載武器開火',sweepOut:ammoOut?'彈藥耗盡，載具正在返回':'編組已清除，載具正在返回'}[key];if(evt&&window._sweepLog)window._sweepLog(evt);}
    if(!b.settling){
      const half=typeof window.getVehicleHalfLengthWorld==='function'?window.getVehicleHalfLengthWorld(b.sweep.vid):3.6;
      const dim=(typeof VEHICLE_DIM!=='undefined'&&VEHICLE_DIM[b.sweep.vid])?VEHICLE_DIM[b.sweep.vid]:{frontWidth:3};
      const halfDepth=(dim.frontWidth||3)/2,vehicleZ=btr&&typeof btr.vehicleWorldZ==='number'?btr.vehicleWorldZ:0;
      for(const a of actorsOf(b)){
        const zOverlap=(a.routeId||'main')==='main'&&Math.abs((a.worldZ||0)-vehicleZ)<=halfDepth;
        if(a.hp>0&&zOverlap&&a.worldX-HUMAN_BOX.width/2<=b.playerWorldX+half){a.hp=0;}
        if(a.hp<=0&&!a._deathReported)actorDeath(b,a);
      }
    }
    if(!b.settling&&ph==='support'&&typeof window._vehicleAllAmmoExpended==='function'&&window._vehicleAllAmmoExpended(b.sweep.vid)){
      const pending=typeof window._getWeaponBullets==='function'?window._getWeaponBullets(c).some(function(bullet){return!bullet._resolved;}):false;
      if(!pending)endBattle(false,'ammo');
    }
    logSweepStage(b);
    if(b.settling&&b.sweepOut&&(!btr||!btr.active)&&typeof window._completeSweepBattle==='function')window._completeSweepBattle(b);
  };
  window._bossVehicleRoadkill=function(){
    const b=battle;if(!b||!squadOf(b))return;
    const half=typeof window.getVehicleHalfLengthWorld==='function'?window.getVehicleHalfLengthWorld(b.sweep.vid):3.6;
    const btr=window.BTRSupport,dim=(typeof VEHICLE_DIM!=='undefined'&&VEHICLE_DIM[b.sweep.vid])?VEHICLE_DIM[b.sweep.vid]:{frontWidth:3};
    const halfDepth=(dim.frontWidth||3)/2,vehicleZ=btr&&typeof btr.vehicleWorldZ==='number'?btr.vehicleWorldZ:0;
    const a=aliveActors(b).filter(function(x){return(x.routeId||'main')==='main'&&Math.abs((x.worldZ||0)-vehicleZ)<=halfDepth&&x.worldX-HUMAN_BOX.width/2<=b.playerWorldX+half;}).sort(function(x,y){return x.worldX-y.worldX;})[0];
    if(a){a.hp=0;actorDeath(b,a);}
  };

  window._rollSweepLoot=function(bid){
    const s=window._lastSweepSquad;if(!s||s.bid!==bid)return[];
    const b=battle&&battle._squad===s?battle:{_squad:s};
    /* 每一輪都重新抽一次：實體死亡時只記狀態，不把第一輪的
       _pendingLoot 複製成 N 份。全滅彈藥獎勵仍走原 collectDeadLoot。 */
    for(const a of actorsOf(b))if(a.hp<=0)delete a._pendingLoot;
    const result=collectDeadLoot(b,false).slice();
    for(const d of result)invAdd(d.id,d.rarity,d.count);
    return result;
  };

  /* 玩家手雷：同一破片引擎逐成員結算，不把全編組傷害塞進單一血條。 */
  window._bossGrenadeBurst=function(gDef,gRar,hitRate,landWX,w,pdB,burstPt){
    const b=battle;if(!b||!squadOf(b)||b.settling)return;
    const gid=(w&&w.id)||gDef.id,phys=_getGrenadePhysics(gid),targets=aliveActors(b),before=targets.map(function(a){return{a:a,hp:a.hp,armor:a.armor||0};});
    const results=_applyGrenadeToTargets(targets,gDef,gRar,hitRate,gDef.penMM||0,function(a){return function(part){return getEnemyArmorMMForPart(a,part);};},landWX,phys.casualtyRadius,burstPt);
    for(const r of results){
      if(battle!==b)return;
      b.bossTarget=r.target;
      if(r.hits===0){spawnHitFx('boss',0,'MISS','miss');continue;}
      const shown=r.hpLost>0?r.hpLost:r.armorLost,prev=before.find(function(x){return x.a===r.target;});
      if(prev)b.damageDealt+=(prev.hp-r.target.hp)+(prev.armor-(r.target.armor||0));
      const rect=actorRect(b,r.target),m=window._bossScreenMetrics();
      spawnHitFx('boss',0,'-'+Math.round(shown),r.hpLost>0?'weak':'armor',(rect.x+rect.w/2)/m.W,(rect.y+rect.h*.45)/m.H);
      syncSelected(b);if(r.target.hp<=0)actorDeath(b,r.target);
    }
    if(battle===b)selectActor(b,selected(b),true);
  };

  /* ===== 全滅、掉落與結算 ===== */
  function endBattle(victory,reason){
    const b=battle;if(!b||b.settling)return;
    const outcome=reason||(victory?'cleared':'dead');
    if(outcome==='dead'&&typeof battleHeroAnim!=='undefined')battleHeroAnim._deathFlip=window._unitCorpseFlip(b,false);
    b.settling=true;b._extraction=null;removeExtraction();
    const bossDef=BOSSES[b.bossId],dead=actorsOf(b).filter(function(a){return a.hp<=0;}),total=actorsOf(b).length;
    if(b.sweep){
      b.resultData={victory:outcome==='cleared',outcome:outcome,squad:actorsOf(b).map(function(a){return{id:a.id,hp:a.hp};}),progress:total?dead.length/total:0};
      if(outcome!=='cleared'){
        b.sweep.failed=true;
        b.sweep.onDone=function(){
          const loot=outcome==='ammo'?window._rollSweepLoot(b.bossId):[];
          b.resultData.loot=loot;
          const text=outcome==='ammo'?'彈藥耗盡，按實際擊殺結算':'未全滅，無額外獎勵';
          if(typeof pushLog==='function')pushLog('<span class="pl">玩家</span> 掃蕩 <b>'+bossDef.name+'</b>：'+text+'（'+fmtNum(dead.length)+'/'+fmtNum(total)+'）。',loot,'combat');
          if(typeof save==='function')save();
          showBattleResult(bossDef,b,loot);
        };
      }
      if(typeof window._finishSweepBattle==='function')window._finishSweepBattle(b);
      return;
    }
    if(window.BossDoorways)window.BossDoorways.finish(b);
    const loot=outcome==='dead'?[]:collectDeadLoot(b,true);
    state.player.hp=Math.max(1,Math.round(b.playerHp));state.player.armor=Math.max(0,Math.round(b.playerArmor));
    addProf(b.weaponSlot,3);if(b.weapon&&b.weapon.def&&b.weapon.def.type)addProf(b.weapon.def.type,3);
    if(outcome==='cleared'){
      state.stats.bossKills++;if(state.defeatedBosses.indexOf(b.bossId)<0)state.defeatedBosses.push(b.bossId);
      if(bossDef.unlock){const next=bossDef.tier===2?bossDef.unlock+'II':bossDef.unlock;if(state.unlockedRegions.indexOf(next)<0)state.unlockedRegions.push(next);}
      if(bossDef.unlockTier2){const next=bossDef.unlockTier2+'II';if(state.unlockedRegions.indexOf(next)<0)state.unlockedRegions.push(next);}
      addExp(50);
    }else if(outcome==='dead')state.stats.deaths++;
    b.resultData={bossDef:bossDef,victory:outcome==='cleared',outcome:outcome,extracted:outcome==='extracted',loot:loot,squad:dead.map(function(a){return a.id;}),progress:total?dead.length/total:0};
    const resultText=outcome==='cleared'?'<span class="win">編組全滅</span>':(outcome==='extracted'?'<span class="win">已撤離</span>':'<span class="lose">失敗</span>');
    if(typeof pushLog==='function')pushLog('<span class="pl">玩家</span> 挑戰 <b>'+bossDef.name+'</b>：'+resultText+'，擊殺 '+fmtNum(dead.length)+'/'+fmtNum(total)+'，造成傷害 '+fmtNum(b.damageDealt)+'。',loot,'combat');
    save();
    if(window._combatCleanup)window._combatCleanup();
    b.active=false;
    /* 結算必須等最後一個倒地動畫播完，不得提前移除實體畫布。 */
    const deathDef=(typeof GAME_ANIMS!=='undefined'&&GAME_ANIMS.dead)||{frameCount:12,fps:12};
    const deathMs=Math.max(0,Math.ceil(deathDef.frameCount/deathDef.fps*1000));
    let corpseUntil=_simNow();
    for(const a of actorsOf(b)){
      if(typeof a._deathStart==='number')corpseUntil=Math.max(corpseUntil,a._deathStart+deathMs);
    }
    b._corpseAnimUntil=corpseUntil;
    b._pendingResult={bossDef:bossDef,victory:outcome==='cleared',loot:loot};
    renderBossBattleCanvas();
  }
  window.endBattle=endBattle;
  window._restoreBossExplore=function(b){
    if(b&&b._exploreWasActive&&window._explore){window._explore.active=true;b._exploreWasActive=false;}
  };
  window._bossSquadAbort=function(){
    const b=battle;if(!b)return;
    window._restoreBossExplore(b);
    b._pendingResult=null;
    if(window.BossDoorways)window.BossDoorways.finish(b);
    b._extraction=null;removeExtraction();
    if(window._combatCleanup)window._combatCleanup();
    const support=window.BTRSupport;
    if(support&&support.active&&support.sessionOwner==='boss')support.stop();
    const cv=document.getElementById('boss-squad-canvas');if(cv)cv.remove();
    const deadCv=document.getElementById('boss-corpse-canvas');if(deadCv)deadCv.remove();
    const ghost=document.getElementById('boss-ghost');if(ghost)ghost.remove();
    const bub=document.getElementById('boss-offscreen');if(bub)bub.remove();
    if(window.CombatFeedback&&typeof window.CombatFeedback.finish==='function')window.CombatFeedback.finish();
  };
  window._bossSquadActorDeath=actorDeath;
  window._bossSquadEnemyFire=squadEnemyFire;
})();
