'use strict';

/* Boss 場景、真人投影與共用命中回報。
   多頭、機械臂、科幻骨架與舊攻擊時間軸已全部移除。 */
const battleBossAnim = { name:'idle', frame:0, lastUpdate:0, forcedEnd:0 };
const _BOSS_STRATA_SCENE_CACHE = {};

function _buildBossRouteEnvironment(route){
  const els=route.els||[],nodes=route.nodes||[];
  const openings=els.filter(function(e){return e.t==='frame'&&/win|door|arch/.test(e.a||'')&&typeof e.x==='number';});
  function nodeAt(x){for(const n of nodes){if(x>=n.x0&&x<n.x1)return n;}return null;}
  function wallHeightAt(x){const w=els.find(function(e){return e.t==='wall'&&x>=e.x0&&x<e.x1;});return w?Math.max(w.h||0,w.h1||0):0;}
  const copy=Object.assign({},route,{_cacheVariant:(route._cacheVariant||'')+'/env-v1'});
  copy.els=els.map(function(e){
    if(e.t==='wall'){
      const node=nodeAt(e.x0),openH=2.2;
      if(node&&node.indoor===false){
        const index=nodes.indexOf(node),next=nodes[index+1];
        if(e.cl||Math.max(e.h||0,e.h1||0)>openH){
          const endH=next&&next.indoor?Math.min(e.h1,wallHeightAt(e.x1+.25)||e.h1):Math.min(e.h1,openH);
          return Object.assign({},e,{h:Math.min(e.h,openH),h1:endH,cl:0});
        }
      }
      const nextNode=nodeAt(e.x1);
      if(node&&node.indoor&&nextNode&&nextNode.indoor===false)return Object.assign({},e,{h1:Math.min(e.h1,openH)});
    }
    if(e.t!=='flat'||e.a!=='leaf_litter')return e;
    const node=nodeAt(e.x);
    if(!node||!node.indoor)return e;
    const nearOpening=openings.some(function(o){return Math.abs(o.x-e.x)<=4;});
    return nearOpening?e:Object.assign({},e,{a:null,_bossSkipped:'leaf_litter'});
  });
  return copy;
}
function _bossExtendRoute(route){
  const len=route.len,out=Object.assign({},route,{nodes:[],els:[],len:route.len*5,_cacheVariant:(route._cacheVariant||'')+'/extended-v1',_manifestRoute:route});
  for(let cycle=-2;cycle<=2;cycle++){
    const offset=cycle*len,tag='@boss'+cycle;
    for(const source of route.nodes){const node=Object.assign({},source);node.id=source.id+tag;node.x0=source.x0+offset;node.x1=source.x1+offset;out.nodes.push(node);}
    for(const source of route.els){const el=Object.assign({},source);if(source.id)el.id=source.id+tag;if(source.eventId)el.eventId=source.eventId+tag;if(typeof source.x==='number')el.x=source.x+offset;if(typeof source.x0==='number')el.x0=source.x0+offset;if(typeof source.x1==='number')el.x1=source.x1+offset;out.els.push(el);}
  }
  return out;
}
function getBossStrataScene(bossId,routeId){
  const branch=routeId==='branch',cacheKey=bossId+(branch?':branch':':main');
  if(_BOSS_STRATA_SCENE_CACHE[cacheKey])return _BOSS_STRATA_SCENE_CACHE[cacheKey];
  const def=BOSSES[bossId];if(!def||!window.STRATA||!window.STRATA.ready())return null;
  const region=def.region,routes=window.STRATA.data()[window.STRATA.keyOf(region)]||[];if(!routes.length)return null;
  let routeIdx=routes.length-1;
  if(branch){const main=getBossStrataScene(bossId);routeIdx=(main.routeIdx-1+routes.length)%routes.length;}
  const route=routes[routeIdx],node=route.nodes[route.nodes.length-1];
  const worldX=node.x0+Math.min(6,node.len*.2);
  const scene={region:region,routeIdx:routeIdx,worldX:worldX,baseWorldX:worldX,tier:/_ii$/.test(bossId)?2:1,route:_buildBossRouteEnvironment(_bossExtendRoute(route)),routeId:branch?'branch':'main'};
  _BOSS_STRATA_SCENE_CACHE[cacheKey]=scene;return scene;
}
function prepareBossStrata(z1,bossId){
  const scene=getBossStrataScene(bossId);if(!scene||!z1)return null;
  window.STRATA.mount(z1);window.STRATA.preloadRoute(scene.region,scene.routeIdx);return scene;
}
function renderBossStrata(z1,b,now){
  const scene=(b.playerRouteId==='branch'&&b._branchScene)?b._branchScene:getBossStrataScene(b.bossId);if(!scene||!z1)return;
  window.STRATA.frame({zone:z1,region:scene.region,routeIdx:scene.routeIdx,route:scene.route,worldX:scene.worldX+(b.playerWorldX||0),tier:scene.tier,t:(now||performance.now())/1000});
}
function updateFighterPos(){
  if(typeof battle==='undefined'||!battle)return;
  const h=document.getElementById('fighter-hero'),b=document.getElementById('fighter-boss');
  if(h)h.style.left=(battle.px*100)+'%';if(b)b.style.left=(battle.bx*100)+'%';
}
function _cleanBossFxCanvases(){
  ['boss-fx-canvas','boss-aimhit-canvas','boss-bullets-canvas','boss-squad-canvas','boss-corpse-canvas'].forEach(function(id){const el=document.getElementById(id);if(el&&el.parentNode)el.parentNode.removeChild(el);});
}
window._bossScreenMetrics=function(){
  const b=typeof battle!=='undefined'?battle:null,fx=document.getElementById('battle-fx'),W=fx?fx.clientWidth:400,H=fx?fx.clientHeight:500;
  const ppm=b&&b.bgPixelsPerMeter>0?b.bgPixelsPerMeter:H*CHAR_HEIGHT_FACTOR/PLAYER_HEIGHT_M;
  const px=typeof EXPLORE_HERO_X_RATIO==='number'?EXPLORE_HERO_X_RATIO:.25,srw=b&&b.sm&&b.sm.screenRightWorld>0?b.sm.screenRightWorld:4.2;
  return{W:W,H:H,ppm:ppm,px:px,srw:srw};
};
window._bossWorldToScreenN=function(wx,wy,wz){
  const b=typeof battle!=='undefined'?battle:null;if(!b)return{x:.75,y:.6};const m=window._bossScreenMetrics();
  const ground=(typeof wz==='number'&&window.SceneModel&&SceneModel.groundYRatio)
    ? SceneModel.groundYRatio(wz,.95,m.ppm,m.H) : .95;
  return{x:m.px+(wx-b.playerWorldX)/m.srw*(1-m.px),y:ground-wy*m.ppm/m.H};
};
/* 玩家與敵人共用：把 PuppetRig 的槍口位置反算為世界錨點。 */
window._bossMuzzleWorldFromN=function(unit,mz){
  const b=typeof battle!=='undefined'?battle:null;
  if(!b||!unit||!mz)return null;
  const m=window._bossScreenMetrics(),isPlayer=unit===b;
  const ux=isPlayer?b.playerWorldX:unit.worldX;
  if(typeof ux!=='number')return null;
  const centerN=isPlayer?m.px:m.px+(ux-b.playerWorldX)/m.srw*(1-m.px);
  const wz=(typeof unit.worldZ==='number')?unit.worldZ:0;
  const ground=(window.SceneModel&&SceneModel.groundYRatio)?SceneModel.groundYRatio(wz,.95,m.ppm,m.H):.95;
  return{x:ux+(mz.x-centerN)*m.srw/(1-m.px),y:(ground-mz.y)*m.H/m.ppm,z:wz};
};
window._bossAimMeters=function(){
  const b=typeof battle!=='undefined'?battle:null;if(!b)return{aimY:.85,aimZ:0,aimWX:0};
  const t=getAimTargetPos(),m=window._bossScreenMetrics();
  let aimWX=b.playerWorldX+(t.x-m.px)/(1-m.px)*m.srw,aimY=(.95-t.y)*m.H/m.ppm;
  const box=b.bossTarget&&window._getTargetBox?window._getTargetBox(b.bossTarget):null,Hm=box&&box.H>0?box.H:1.7,Dm=box&&box.D>0?box.D:.5;
  aimY=Math.max(0,Math.min(Hm,aimY));
  const aimZ=Math.max(-Dm/2,Math.min(Dm/2,aimWX-b.bossWorldX));
  return{aimY:aimY,aimZ:aimZ,aimWX:aimWX};
};
function spawnHitFx(x,y,txt,cls,sparkX,sparkY){
  const layer=document.getElementById('battle-fx');if(!layer)return;
  const b=typeof battle!=='undefined'?battle:null,isMiss=String(txt).toUpperCase()==='MISS';
  const target=b?(x==='boss'?b.bossTarget:(x==='player'?((b._squad&&b._squad.combat.allies[0])||{isPlayer:true,hp:b.playerHp,armor:b.playerArmor}):null)):null;
  if(!isMiss&&cls!=='miss'&&cls!=='heal'&&typeof window._spawnHitSpark==='function'){
    const sx=typeof sparkX==='number'?sparkX:(typeof x==='number'?x:null),sy=typeof sparkY==='number'?sparkY:(typeof y==='number'?y:null);
    if(sx!==null&&sy!==null&&b)window._spawnHitSpark(b,sx*(layer.clientWidth||400),sy*(layer.clientHeight||500),cls==='crit',cls,false,target);
  }
  if(!b)return;
  if(window.CombatFeedback&&!isMiss){
    window.CombatFeedback.legacyOutcome(target,cls,{scene:'boss',weakPoint:cls==='weak',attackId:window._hitCtx&&window._hitCtx.bullet});
  }
}
