'use strict';

/* 門洞是路網連接點，不是通道：沒有內部距離、通行時間、占用或容量。
   main／branch 在連接點共用位置；離開連接點後，路線才在世界 z 上分開。 */
(function(){
  const CONNECT_RANGE_M=.8;
  const DOOR_RULES={
    factory_king:{assets:['door_factory','arch_culvert','grate_open'],types:['frame'],ids:['factory-door-A','boss-doorway','factory-door-C'],label:'門'},
    lab_queen:{assets:['door_lab','door_open','door_factory'],types:['frame'],ids:['lab-door-A','lab-doorway','lab-door-C'],label:'門'},
    road_tyrant:{assets:['rail_signal','crossing_gate'],types:['prop'],ids:['road-path-A','road-pathway','road-path-C'],label:'徑'},
    swamp_hydra:{assets:['buoy','plank_bridge'],types:['prop'],ids:['swamp-path-A','swamp-pathway','swamp-path-C'],label:'徑'},
    core_omega:{assets:['grate_open'],types:['frame'],ids:['core-door-A','core-doorway','core-door-C'],label:'門'}
  };
  function primary(b){return b&&b._doorway?b._doorway:null;}
  function states(b){return b&&b._doorwayGraph?b._doorwayGraph.doors:(primary(b)?[primary(b)]:[]);}
  function stateOf(b){return primary(b);}
  function byId(b,id){return states(b).find(function(s){return s.id===id;})||null;}
  function enabled(b,s){return!!(s&&b.active&&!s.destroyed);}
  function actors(b){return b._squad&&Array.isArray(b._squad.actors)?b._squad.actors:[];}
  function actorOf(b,id){return id&&b._squad&&b._squad.byId?b._squad.byId[id]:null;}
  function routeOf(b,key,actorId){if(key==='player')return b.playerRouteId||'main';const a=actorOf(b,actorId);return a?(a.routeId||'main'):'main';}
  function setRoute(b,key,actorId,route){if(key==='player'){b.playerRouteId=route;if(b._doorway)b._doorway.playerNode=route;}else{const a=actorOf(b,actorId);if(a){a.routeId=route;a._doorNode=route;}}}
  function worldX(b,key,actorId){if(key==='player')return b.playerWorldX;const a=actorOf(b,actorId);return a?a.worldX:b.bossWorldX;}
  function routeZ(b,route,x){
    /* 門洞只是連接點，支路不是坡道；沒有實際高度資料時一律維持原地面平面。 */
    return 0;
  }
  function syncDepth(b){
    b.playerWorldZ=routeZ(b,b.playerRouteId||'main',b.playerWorldX);
    if(b._doorway)b._doorway.playerNode=b.playerRouteId||'main';
    for(const a of actors(b)){a.worldZ=routeZ(b,a.routeId||'main',a.worldX);a._doorNode=a.routeId||'main';}
  }
  function init(b){
    if(!b)return null;
    b._doorway=null;b._doorwayGraph=null;
    const rule=DOOR_RULES[String(b.bossId||'').replace(/_ii$/,'')];if(!rule||typeof getBossStrataScene!=='function')return null;
    const scene=getBossStrataScene(b.bossId);if(!scene||!scene.route)return null;
    for(const e of scene.route.els){
      if(e._bossOriginalAsset){e.a=e._bossOriginalAsset;e.t=e._bossOriginalType;delete e._bossOriginalAsset;delete e._bossOriginalType;}
    }
    const start=typeof BOSS_WORLD_START==='number'?BOSS_WORLD_START:95;
    const candidates=scene.route.els.filter(function(e){
      if(!e||rule.types.indexOf(e.t)<0||rule.assets.indexOf(e.a)<0||typeof e.x!=='number')return false;
      const x=e.x-scene.worldX;return x>-320&&x<start+300;
    }).sort(function(a,c){return a.x-c.x;});
    if(candidates.length<3)return null;
    let begin=-1;
    for(let i=0;i<candidates.length-2;i++){
      /* 取最後一組跨越 Boss 起點的三門，避免把下一個可用連接點截掉。 */
      if(candidates[i].x-scene.worldX<start&&candidates[i+2].x-scene.worldX>start)begin=i;
    }
    if(begin<0)begin=Math.max(0,candidates.length-3);
    const doors=candidates.slice(begin,begin+3).map(function(e,i){
      const meta=window.STRATA_META&&window.STRATA_META[e.a]||{w:1.7,h:2.45};
      return{id:rule.ids[i],asset:e.a,worldX:e.x-scene.worldX,sceneWorldX:e.x,width:meta.w||1.7,height:meta.h||2.45,source:e,label:rule.label||'門',
        links:['main','branch'],playerNode:'main'};
    });
    b._doorwayGraph={doors:doors,routes:{main:{id:'main'},branch:{id:'branch'}}};
    const primaryDoor=doors.filter(function(d){return d.worldX>=0;}).sort(function(x,y){return Math.abs(x.worldX-start)-Math.abs(y.worldX-start);})[0]||doors[1];
    b._doorway=primaryDoor;b.playerRouteId=b.playerRouteId||'main';b.playerWorldZ=0;
    /* 岔路是真正的另一條通道；只對齊共用門洞，不改變門洞內外距離。 */
    const branch=getBossStrataScene(b.bossId,'branch');
    if(branch&&branch.routeIdx!==scene.routeIdx){
      const branchAssets=rule.assets.concat(['door_factory','door_open','door_lab','grate_open']);
      const branchDoors=branch.route.els.filter(function(e){return e&&rule.types.indexOf(e.t)>=0&&branchAssets.indexOf(e.a)>=0&&typeof e.x==='number';});
      if(branchDoors.length){
        const ref=primaryDoor,baseX=typeof branch.baseWorldX==='number'?branch.baseWorldX:branch.worldX;
        const target=branchDoors.slice().sort(function(x,y){return Math.abs(x.x-(baseX+start))-Math.abs(y.x-(baseX+start));})[0];
        branch.worldX=baseX+ref.sceneWorldX-target.x;b._branchScene=branch;
        if(window.STRATA&&typeof window.STRATA.preloadRoute==='function')window.STRATA.preloadRoute(branch.region,branch.routeIdx);
      }
    }
    for(const a of actors(b)){a.routeId=a.routeId||'main';a.worldZ=0;}
    return b._doorwayGraph;
  }
  function use(b,key,actor,stateId){
    const s=stateId?byId(b,stateId):primary(b);if(!enabled(b,s)||b.settling)return false;
    const actorId=key==='boss'?(actor&&actor.id?actor.id:actor):null,x=worldX(b,key,actorId);
    if(Math.abs(x-s.worldX)>CONNECT_RANGE_M)return false;
    if(key==='player'&&b.playerHp<=0)return false;
    const a=key==='boss'?actorOf(b,actorId):null;if(a&&a.hp<=0)return false;
    const current=routeOf(b,key,actorId),next=current==='main'?'branch':'main';
    setRoute(b,key,actorId,next);
    /* 連接點沒有內部位移；只改路線，位置與深度由路線資料保持連續。 */
    if(key==='player'&&window.BossContacts&&typeof window.BossContacts.playerRouteChanged==='function')window.BossContacts.playerRouteChanged(b,current,next);
    if(key==='player')b.playerWorldZ=routeZ(b,next,b.playerWorldX);else if(a)a.worldZ=routeZ(b,next,a.worldX);
    if(a){a._routeTarget=null;a._routeTargetDoor=null;}
    return next;
  }
  function requestPlayer(b,stateId){if(b.sweep)return false;return use(b,'player',null,stateId);}
  function requestActor(b,actor,speed,stateId){
    const result=use(b,'boss',actor,stateId);if(result)return result;
    if(actor){actor._routeTarget=(actor.routeId||'main')==='main'?'branch':'main';actor._routeTargetDoor=stateId||(primary(b)&&primary(b).id);}
    return false;
  }
  function tick(b){
    if(!b.active||b.settling)return;
    for(const a of actors(b)){
      if(a.hp<=0||!a._routeTarget)continue;
      const targetDoor=a._routeTargetDoor?byId(b,a._routeTargetDoor):states(b).slice().sort(function(s,c){return Math.abs(s.worldX-a.worldX)-Math.abs(c.worldX-a.worldX);})[0];
      if(!targetDoor||Math.abs(a.worldX-targetDoor.worldX)>CONNECT_RANGE_M)continue;
      if((a.routeId||'main')!==a._routeTarget)setRoute(b,'boss',a.id,a._routeTarget);
      a._routeTarget=null;a._routeTargetDoor=null;
    }
    syncDepth(b);
    const btr=window.BTRSupport;
    if(btr&&btr.active)btr._routeDepthOffset=b.sweep?0:(b.playerWorldZ||0);
  }
  function finish(b){for(const s of states(b)){const el=document.getElementById(s.id);if(el)el.classList.remove('on','active');}}
  function mount(b,s){
    const scene=document.querySelector('.battle-scene');if(!scene)return null;
    let el=document.getElementById(s.id);
    if(!el){
      el=document.createElement('div');el.id=s.id;el.className='boss-doorway';
      el.innerHTML='<div class="bub" id="'+s.id+'-bub"><div class="in"><span>'+window._bossBubbleIcon('branch')+'</span></div></div>';scene.appendChild(el);
      document.getElementById(s.id+'-bub').addEventListener('pointerdown',function(e){
        if(e.button!==undefined&&e.button!==0)return;e.preventDefault();e.stopPropagation();if(typeof battle!=='undefined'&&battle)requestPlayer(battle,s.id);
      },{passive:false});
    }
    return el;
  }
  function updateUI(b){
    for(const s of states(b)){
      const el=document.getElementById(s.id)||mount(b,s);if(!el)continue;
      const targetRoute=(b.playerRouteId||'main')==='branch'?'main':'branch';
      if(el._targetRoute!==targetRoute){
        el._targetRoute=targetRoute;
        const icon=el.querySelector('.bub .in span');if(icon)icon.innerHTML=window._bossBubbleIcon(targetRoute);
      }
      if(!enabled(b,s)||b.settling||b.sweep){el.classList.remove('on');continue;}
      const fx=document.getElementById('battle-fx'),H=fx?fx.clientHeight:500,px=typeof b.px==='number'?b.px:.25,srw=b.sm&&b.sm.screenRightWorld>0?b.sm.screenRightWorld:4.2;
      const xN=px+(s.worldX-b.playerWorldX)/srw*(1-px);let yN=.62;const GEO=window.STRATA_CONST&&window.STRATA_CONST.GEO;
      if(GEO&&H>0){const k=GEO.ppmSizeOf(H)*GEO.S_FAR;yN=GEO.GT-s.height*.52*k/H;}
      const show=Math.abs(b.playerWorldX-s.worldX)<=CONNECT_RANGE_M&&xN>.035&&xN<.965;
      el.classList.toggle('on',show);el.classList.toggle('active',(b.playerRouteId||'main')==='branch');el.style.left=(xN*100)+'%';el.style.top=(yN*100)+'%';
    }
  }
  window.BossDoorways={
    init:init,tick:tick,finish:finish,
    requestPlayer:requestPlayer,requestActor:requestActor,requestBoss:requestActor,
    use:use,routeZ:routeZ,
    constrain:function(b,key,fromX,toX){return toX;},
    constrainActor:function(b,actor,fromX,toX){return toX;},
    clip:function(b,key,fromX,toX){return toX;},
    crosses:function(){return false;},updateUI:updateUI,
    hasPlan:function(){return false;},hasActorPlan:function(){return false;},controlsBoss:function(){return false;},
    interactRange:CONNECT_RANGE_M
  };
})();
