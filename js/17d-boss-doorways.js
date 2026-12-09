'use strict';

/* 工廠閉合路網：三個實際門洞 × main／branch 兩條路線。
   門洞是 Y 形交叉點；任一门都可進可出，兩條路線與前後世界路徑形成閉環。
   通行只改連續 worldX／worldZ，不切場景、不傳送，也不關閉傷害流程。 */
(function(){
  const INTERACT_RANGE_M=7,MIN_CLEARANCE_M=.25,EPS=.000001,BRANCH_Z=2.4;
  function primary(b){return b&&b._doorway?b._doorway:null;}
  function states(b){return b&&b._doorwayGraph?b._doorwayGraph.doors:(primary(b)?[primary(b)]:[]);}
  function stateOf(b){return primary(b);}
  function byId(b,id){return states(b).find(function(s){return s.id===id;})||null;}
  function enabled(b,s){return!!(s&&b.active&&!b.sweep);}
  function actorOf(b,id){return id&&b._squad&&b._squad.byId?b._squad.byId[id]:null;}
  function liveActors(b){return b._squad&&Array.isArray(b._squad.actors)?b._squad.actors.filter(function(a){return a.hp>0;}):[];}
  function xOf(b,key,actorId){if(key==='player')return b.playerWorldX;const a=actorOf(b,actorId);return a?a.worldX:b.bossWorldX;}
  function setX(b,key,value,actorId){if(key==='player')b.playerWorldX=value;else{const a=actorOf(b,actorId);if(a)a.worldX=value;else b.bossWorldX=value;}}
  function laneOf(b,key,actorId){const a=key==='boss'?actorOf(b,actorId):null;const z=key==='player'?(b.playerWorldZ||0):(a?a.worldZ||0:0);return Math.abs(z-BRANCH_Z)<Math.abs(z)?'branch':'main';}
  function zOf(b,key,actorId){const a=key==='boss'?actorOf(b,actorId):null;return key==='player'?(b.playerWorldZ||0):(a?a.worldZ||0:0);}
  function setZ(b,key,value,actorId){if(key==='player')b.playerWorldZ=value;else{const a=actorOf(b,actorId);if(a)a.worldZ=value;}}
  function other(key){return key==='player'?'boss':'player';}
  function minGap(){return typeof BOSS_MIN_GAP_M==='number'?BOSS_MIN_GAP_M:2.5;}
  function sideAt(s,key,x,actorId,b){
    if(x<s.worldX-EPS)return-1;if(x>s.worldX+EPS)return 1;
    const a=key==='boss'&&b?actorOf(b,actorId):null;
    const remembered=key==='player'?s.playerSide:(a&&typeof a._doorSide==='number'?a._doorSide:s.bossSide);
    return remembered||(key==='player'?-1:1);
  }
  function remember(b,s){
    if(Math.abs(b.playerWorldX-s.worldX)>EPS){s.playerSide=b.playerWorldX<s.worldX?-1:1;s.playerNode=laneOf(b,'player');}
    for(const a of liveActors(b)){
      if(Math.abs(a.worldX-s.worldX)<=EPS)continue;
      a._doorSide=a.worldX<s.worldX?-1:1;a._doorNode=laneOf(b,'boss',a.id);
    }
    const active=s.plans.boss&&actorOf(b,s.plans.boss.actorId);if(active)s.bossSide=active._doorSide;
  }
  function makeState(e,sceneWorldX,index){
    const meta=window.STRATA_META&&window.STRATA_META[e.a]||{w:1.7,h:2.45};
    const entry=Math.max(1.3,(meta.w||1.7)*.5+.45);
    return{
      id:['factory-door-A','boss-doorway','factory-door-C'][index],asset:e.a,
      worldX:e.x-sceneWorldX,sceneWorldX:e.x,width:meta.w||1.7,height:meta.h||2.45,
      entryOffset:entry,holdOffset:entry+minGap()+MIN_CLEARANCE_M,
      nodes:{main:{id:'main',links:['branch','world-forward','world-backward']},branch:{id:'branch',links:['main','world-forward','world-backward']}},
      playerNode:'main',bossNode:'branch',occupant:null,sequence:0,playerSide:-1,bossSide:1,
      plans:{player:null,boss:null},stats:{requested:0,acquired:0,completed:0,cancelled:0,released:0,maxStep:0}
    };
  }
  function init(b){
    if(!b)return null;
    b._doorway=null;b._doorwayGraph=null;
    if(b.sweep||String(b.bossId||'').replace(/_ii$/,'')!=='factory_king'||typeof getBossStrataScene!=='function')return null;
    const scene=getBossStrataScene(b.bossId);if(!scene||!scene.route)return null;
    const start=typeof BOSS_WORLD_START==='number'?BOSS_WORLD_START:95;
    const candidates=scene.route.els.filter(function(e){
      if(!e||e.t!=='frame'||e.a!=='door_factory'||typeof e.x!=='number')return false;
      const x=e.x-scene.worldX;return x>-180&&x<start+220;
    }).sort(function(a,c){return a.x-c.x;});
    if(candidates.length<3)return null;
    const doors=candidates.slice(0,3).map(function(e,i){return makeState(e,scene.worldX,i);});
    b._doorwayGraph={doors:doors,lanes:{main:0,branch:BRANCH_Z},sequence:0};
    b._doorway=doors[1];b.playerWorldZ=b.playerWorldZ||0;
    return b._doorwayGraph;
  }
  function makePlan(b,s,key,speed,actorId){
    const x=xOf(b,key,actorId),originSide=sideAt(s,key,x,actorId,b),dir=-originSide;
    const fromLane=laneOf(b,key,actorId),toLane=fromLane==='main'?'branch':'main';
    const fallback=key==='player'?(typeof PLAYER_MOVE_SPEED_MPS==='number'?PLAYER_MOVE_SPEED_MPS:5):1.4;
    const maxSpeed=typeof PLAYER_MOVE_SPEED_MPS==='number'?PLAYER_MOVE_SPEED_MPS:5;
    return{
      key:key,actorId:actorId||null,originSide:originSide,dir:dir,
      fromNode:fromLane,toNode:toLane,originX:x,fromZ:zOf(b,key,actorId),toZ:toLane==='main'?0:BRANCH_Z,
      holdX:s.worldX+originSide*s.holdOffset,exitX:s.worldX-originSide*s.entryOffset,
      speed:Math.max(.4,Math.min(maxSpeed,Math.abs(speed)||fallback)),stage:'approach',sequence:++s.sequence,
      requestedAt:performance.now(),inputFreeUntil:performance.now()+160,hurtPauseUntil:0,nextHurtPauseAt:0
    };
  }
  function cancelOtherPlayerPlans(b,except){
    for(const s of states(b))if(s!==except&&s.plans.player)release(b,s,'player',true);
  }
  function cancelOtherActorPlans(b,actorId,except){
    for(const s of states(b))if(s!==except&&s.plans.boss&&s.plans.boss.actorId===actorId)release(b,s,'boss',true);
  }
  function requestPlayer(b,stateId){
    const s=stateId?byId(b,stateId):primary(b);if(!enabled(b,s)||b.settling||b.playerHp<=0)return false;
    if(s.plans.player)return true;
    if(Math.abs(b.playerWorldX-s.worldX)>INTERACT_RANGE_M||b.consuming||b.reloading)return false;
    const now=performance.now();if(typeof window._battleMoveLock==='function'&&window._battleMoveLock(now)===2)return false;
    cancelOtherPlayerPlans(b,s);s.plans.player=makePlan(b,s,'player',typeof PLAYER_MOVE_SPEED_MPS==='number'?PLAYER_MOVE_SPEED_MPS:5,null);
    s.stats.requested++;if(typeof stopBattleMovement==='function')stopBattleMovement();return true;
  }
  function requestBoss(b,speed,actor,stateId){
    const s=stateId?byId(b,stateId):primary(b);if(!enabled(b,s)||b.settling||b.bossHp<=0)return false;
    if(s.plans.boss||b.bossDash||(b._atkTL&&b._atkTL.active))return false;
    const actorId=actor&&actor.id?actor.id:null;if(actor&&actor.hp<=0)return false;
    cancelOtherActorPlans(b,actorId,s);s.plans.boss=makePlan(b,s,'boss',speed,actorId);s.stats.requested++;return true;
  }
  function release(b,s,key,cancelled){
    const p=s.plans[key];if(!p)return false;
    if(s.occupant===key){s.occupant=null;s.stats.released++;}
    s.plans[key]=null;if(cancelled)s.stats.cancelled++;
    if(key==='boss'&&b._a3ai)b._a3ai.vel=0;
    if(key==='boss'&&p.actorId){const a=actorOf(b,p.actorId);if(a)a._vx=0;}
    return true;
  }
  function cancel(b,key){const s=stateOf(b);return s?release(b,s,key,true):false;}
  function finish(b){
    for(const s of states(b)){
      s.plans.player=null;s.plans.boss=null;
      if(s.occupant){s.occupant=null;s.stats.released++;}
      const el=document.getElementById(s.id);if(el)el.classList.remove('on','active','busy');
    }
  }
  function crosses(b,s,key,fromX,toX){
    if(!s||!isFinite(fromX)||!isFinite(toX)||fromX===toX)return false;
    if(Math.abs(fromX-s.worldX)<=EPS)return(toX-s.worldX)*sideAt(s,key,fromX,null,b)<0;
    return(fromX<s.worldX&&toX>=s.worldX)||(fromX>s.worldX&&toX<=s.worldX);
  }
  function constrainOtherExit(b,s,key,fromX,toX){
    const p=s.plans[other(key)];if(!p||p.stage!=='cross')return toX;
    if(p.dir*(fromX-s.worldX)<=0)return toX;
    const boundary=p.exitX+p.dir*minGap(),violates=function(x){return p.dir*(x-boundary)<-EPS;};
    if(!violates(toX))return toX;
    if(violates(fromX)){const improves=p.dir*(toX-fromX)>0;return improves?toX:fromX;}
    return boundary;
  }
  function constrainOrder(b,s,key,fromX,toX){
    const gap=minGap(),bossPlan=s.plans.boss,otherX=xOf(b,'boss',bossPlan&&bossPlan.actorId);
    if(key==='player'){
      const limit=otherX-gap;if(toX<=limit)return toX;if(fromX>limit)return toX<fromX?toX:fromX;return limit;
    }
    const limit=b.playerWorldX+gap;if(toX>=limit)return toX;if(fromX<limit)return toX>fromX?toX:fromX;return limit;
  }
  function constrain(b,key,fromX,toX,speed,autoPlan,actor){
    if(!isFinite(toX))return toX;
    let next=toX;
    for(const s of states(b)){
      if(!enabled(b,s))continue;
      if(!s.plans[key]&&crosses(b,s,key,fromX,next)){
        next=s.worldX;if(autoPlan!==false&&key==='boss')requestBoss(b,speed,actor,s.id);
      }
      next=constrainOtherExit(b,s,key,fromX,next);
    }
    return next;
  }
  function canAcquire(b,s,p){
    if(s.occupant)return false;
    const otherPlan=s.plans[other(p.key)],otherX=xOf(b,other(p.key),otherPlan&&otherPlan.actorId);
    if(Math.abs(otherX-s.worldX)<s.entryOffset+.05)return false;
    const gap=minGap();
    if(p.key==='player'&&p.exitX+gap>otherX+EPS)return false;
    if(p.key==='boss'&&p.exitX<b.playerWorldX+gap-EPS)return false;
    if(p.dir*(otherX-s.worldX)>0&&p.dir*(otherX-p.exitX)<gap-.05)return false;
    for(const a of liveActors(b)){
      if(a.id===p.actorId)continue;
      if(Math.abs(a.worldX-s.worldX)<s.entryOffset+.05)return false;
    }
    return true;
  }
  function paused(b,s,p,now){
    if(p.key==='player'){
      if(b._hurtUntil&&now<b._hurtUntil&&now>=p.nextHurtPauseAt){p.nextHurtPauseAt=now+450;p.hurtPauseUntil=now+Math.min(120,Math.max(0,b._hurtUntil-now));}
      if(now<p.hurtPauseUntil||b.consuming||b.reloading)return true;
      return typeof window._battleMoveLock==='function'&&window._battleMoveLock(now)===2;
    }
    const a=actorOf(b,p.actorId);
    if(a)return!!((a._reloadEnd&&now<a._reloadEnd)||(a._hurtUntil&&now<a._hurtUntil)||(a._healUntil&&now<a._healUntil));
    return!!((b._atkTL&&b._atkTL.active)||b.bossDash||(typeof battleBossAnim!=='undefined'&&battleBossAnim.name==='hurt'));
  }
  function stepToward(current,target,speed,dt){const dx=target-current,step=Math.max(0,speed*dt);return Math.abs(dx)<=step?target:current+(dx>0?step:-step);}
  function setBossMotion(b,p,actualDx,dt){
    const velocity=dt>0?actualDx/dt:0,a=actorOf(b,p.actorId);if(a){a._vx=velocity;return;}
    if(!b._a3ai&&typeof _bossAIState==='function')_bossAIState(b);if(b._a3ai)b._a3ai.vel=velocity;
    if(Math.abs(actualDx)>EPS){const P=typeof _bossFinalParams==='function'?_bossFinalParams(b.bossId):{stalk:1.2};b.bossAnimRate=Math.max(.4,Math.min(2.6,Math.abs(velocity)/Math.max(.6,P.stalk||1.2)));if(typeof _bossSetAnim==='function')_bossSetAnim('walk');}
    else{b.bossAnimRate=1;if(typeof battleBossAnim!=='undefined'&&battleBossAnim.name==='walk'&&typeof _bossSetAnim==='function')_bossSetAnim('idle');}
  }
  function advance(b,s,p,dt,now){
    if(s.plans[p.key]!==p)return;
    const before=xOf(b,p.key,p.actorId);
    if(paused(b,s,p,now)){if(p.key==='boss')setBossMotion(b,p,0,dt);return;}
    if(p.stage==='approach'){
      let next=stepToward(before,p.holdX,p.speed,dt);next=constrainOtherExit(b,s,p.key,before,next);next=constrainOrder(b,s,p.key,before,next);setX(b,p.key,next,p.actorId);
      if(Math.abs(next-p.holdX)<=.025)p.stage='wait';
    }
    if(p.stage==='wait'&&canAcquire(b,s,p)){s.occupant=p.key;p.stage='cross';s.stats.acquired++;}
    if(p.stage==='cross'){
      const crossBefore=xOf(b,p.key,p.actorId);let next=stepToward(crossBefore,p.exitX,p.speed,dt);
      next=constrainOtherExit(b,s,p.key,crossBefore,next);next=constrainOrder(b,s,p.key,crossBefore,next);
      const ratio=Math.max(0,Math.min(1,(next-p.holdX)/(p.exitX-p.holdX)));
      setX(b,p.key,next,p.actorId);setZ(b,p.key,p.fromZ+(p.toZ-p.fromZ)*ratio,p.actorId);
      if(Math.abs(next-p.exitX)<=EPS){
        setX(b,p.key,p.exitX,p.actorId);setZ(b,p.key,p.toZ,p.actorId);
        if(p.key==='player'){s.playerNode=p.toNode;s.playerSide=-p.originSide;}
        else{s.bossNode=p.toNode;s.bossSide=-p.originSide;const a=actorOf(b,p.actorId);if(a){a._doorNode=p.toNode;a._doorSide=-p.originSide;}}
        s.stats.completed++;release(b,s,p.key,false);
      }
    }
    const after=xOf(b,p.key,p.actorId),actualDx=after-before;s.stats.maxStep=Math.max(s.stats.maxStep,Math.abs(actualDx));if(p.key==='boss')setBossMotion(b,p,actualDx,dt);
  }
  function tick(b,dt,now){
    for(const s of states(b)){
      if(!b.active||b.settling){finish(b);return;}
      remember(b,s);s._bossTickActive=!!s.plans.boss;
      const playerPlan=s.plans.player;if(playerPlan&&b.moveDir!==0&&now>=playerPlan.inputFreeUntil)release(b,s,'player',true);
      const plans=[s.plans.player,s.plans.boss].filter(Boolean).sort(function(a,c){return a.sequence-c.sequence;});
      for(const p of plans)advance(b,s,p,Math.max(0,dt),now);
    }
  }
  function mount(b,s){
    const scene=document.querySelector('.battle-scene');if(!scene)return null;
    let el=document.getElementById(s.id);
    if(!el){
      el=document.createElement('div');el.id=s.id;el.className='boss-doorway';
      el.innerHTML='<div class="bub" id="'+s.id+'-bub"><div class="in"><span>門</span></div></div>';scene.appendChild(el);
      document.getElementById(s.id+'-bub').addEventListener('pointerdown',function(e){
        if(e.button!==undefined&&e.button!==0)return;e.preventDefault();e.stopPropagation();if(typeof battle!=='undefined'&&battle)requestPlayer(battle,s.id);
      },{passive:false});
    }
    return el;
  }
  function updateUI(b){
    for(const s of states(b)){
      const el=document.getElementById(s.id)||mount(b,s);if(!el)continue;
      if(!enabled(b,s)||b.settling){el.classList.remove('on');continue;}
      const fx=document.getElementById('battle-fx'),H=fx?fx.clientHeight:500,px=typeof b.px==='number'?b.px:.25,srw=b.sm&&b.sm.screenRightWorld>0?b.sm.screenRightWorld:4.2;
      const xN=px+(s.worldX-b.playerWorldX)/srw*(1-px);let yN=.62;const GEO=window.STRATA_CONST&&window.STRATA_CONST.GEO;
      if(GEO&&H>0){const k=GEO.ppmSizeOf(H)*GEO.S_FAR;yN=GEO.GT-s.height*.52*k/H;}
      const show=Math.abs(b.playerWorldX-s.worldX)<=INTERACT_RANGE_M&&xN>.035&&xN<.965;
      el.classList.toggle('on',show);el.classList.toggle('active',!!s.plans.player);el.classList.toggle('busy',!!(s.occupant&&s.occupant!=='player'));
      el.style.left=(xN*100)+'%';el.style.top=(yN*100)+'%';
    }
  }
  window.BossDoorways={
    init:init,tick:tick,finish:finish,cancel:cancel,
    requestPlayer:requestPlayer,requestBoss:requestBoss,
    requestActor:function(b,actor,speed,stateId){return requestBoss(b,speed,actor,stateId);},
    constrain:function(b,key,fromX,toX,speed){return constrain(b,key,fromX,toX,speed,true,null);},
    constrainActor:function(b,actor,fromX,toX,speed){return constrain(b,'boss',fromX,toX,speed,true,actor);},
    clip:function(b,key,fromX,toX){return constrain(b,key,fromX,toX,0,false,null);},
    crosses:function(b,key,fromX,toX){return crosses(b,stateOf(b),key,fromX,toX);},
    updateUI:updateUI,
    hasPlan:function(b,key){const s=stateOf(b);return!!(s&&s.plans[key]);},
    hasActorPlan:function(b,actor){return states(b).some(function(s){return s.plans.boss&&actor&&s.plans.boss.actorId===actor.id;});},
    controlsBoss:function(b){return states(b).some(function(s){return s.plans.boss||s._bossTickActive;});},
    interactRange:INTERACT_RANGE_M,
    branchZ:BRANCH_Z
  };
})();
