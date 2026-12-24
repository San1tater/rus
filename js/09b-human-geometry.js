'use strict';

/* 人形命中與 PuppetRig 繪製共用部件矩形。
   只納入軀幹、頭、臉與左右腿；手臂、武器、載具、Boss billboard 和建築不走這裡。
   世界 X/Y 與渲染使用同一個腳底錨和 PLAYER_HEIGHT_M／386 比例；
   Z 厚度取部件較短邊，不再另設部位寬表。 */
(function(){
var _HUMAN_RIG_CACHE = new WeakMap();
var _REF_BANDS = null, _REF_RIG = null;
var _HIT_IDS = {right_thigh:true,right_shin:true,left_thigh:true,left_shin:true,torso:true,head:true,face:true};
function _rigScale(){ return (typeof PLAYER_HEIGHT_M==='number' ? PLAYER_HEIGHT_M : 1.7)/386; }
function _partName(id){
  if(id==='torso') return 'top';
  if(id==='face') return 'head';
  if(id==='head') return 'head';
  return 'other';
}
function _frameFor(name,start,now,frame){
  if(typeof frame==='number') return frame|0;
  if(typeof computeAnimFrame==='function') return computeAnimFrame(name,start,now);
  var R=window.PuppetRig,A=R&&R.B.anim.R[name];if(!A)return 0;
  var f=Math.floor(Math.max(0,now-start)/(1000/A.fps));
  if(A.loop)f=((f%A.fc)+A.fc)%A.fc;else f=Math.max(0,Math.min(A.fc-1,f));
  return f;
}
function _resolveAnim(tgt,now){
  var name=tgt.animName||'idle', start=(typeof tgt.animStart==='number'?tgt.animStart:now), frame=tgt.animFrame;
  var bossPlayer=!!(tgt.isPlayer&&typeof battle!=='undefined'&&window._combat&&window._combat.sceneType==='boss');
  if(bossPlayer&&typeof battleHeroAnim!=='undefined'){
    name=battleHeroAnim.name||'idle';start=(typeof battleHeroAnim.animStart==='number'?battleHeroAnim.animStart:(battleHeroAnim.lastUpdate||now));frame=battleHeroAnim.frame;
  }else if(tgt.isPlayer&&typeof heroAnim!=='undefined'){
    name=heroAnim.name||'idle';start=(typeof heroAnim.animStart==='number'?heroAnim.animStart:(heroAnim.lastUpdate||now));frame=heroAnim.frame;
  }else if(typeof getUnitAnimState==='function'&&typeof updatePuppetMoveState==='function'){
    var a=getUnitAnimState(tgt,now);name=a.name;start=a.startTime;frame=null;
  }
  if(name==='death')name='dead';
  return {name:name,frame:_frameFor(name,start,now,frame)};
}
function _resolveFlip(tgt){
  var fallback=(typeof tgt._moveFlipX==='boolean')?tgt._moveFlipX:((typeof tgt._facingLeft==='boolean')?tgt._facingLeft:!tgt.isPlayer);
  return (typeof battle!=='undefined'&&typeof window._unitFaceTarget==='function')?window._unitFaceTarget(tgt,fallback):fallback;
}
function _buildParts(tgt,box,anim,flip){
  var R=window.PuppetRig,B=R.B,q=R.fr(flip?'L':'R',anim.name,anim.frame,null);
  if(!q||!q.d||!q.d.L)return[];
  var S=_rigScale(),twx=(typeof tgt.worldX==='number')?tgt.worldX:0;
  var foot=(typeof box.yFoot==='number')?box.yFoot:0,zc=(typeof box.zCenter==='number')?box.zCenter:0;
  var out=[],order=B.order[flip?'L':'R'];
  for(var oi=0;oi<order.length;oi++){
    var id=order[oi];if(!_HIT_IDS[id])continue;
    var d=q.d.L[B.ix[id]];if(!d)continue;
    var m=R.lm(d),w=d[3],h=d[4];if(!(w>0&&h>0))continue;
    var A=[S*m[0],-S*m[1],S*m[2],-S*m[3],
      twx+S*(m[4]-B.foot[0]),foot-S*(m[5]-B.foot[1])];
    var invA=R.inv(A),x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
    var corners=[[0,0],[w,0],[w,h],[0,h]];
    for(var ci=0;ci<corners.length;ci++){
      var x=corners[ci][0],y=corners[ci][1];
      var wx=A[0]*x+A[2]*y+A[4],wy=A[1]*x+A[3]*y+A[5];
      x0=Math.min(x0,wx);x1=Math.max(x1,wx);y0=Math.min(y0,wy);y1=Math.max(y1,wy);
    }
    var cx=A[0]*w/2+A[2]*h/2+A[4],cy=A[1]*w/2+A[3]*h/2+A[5];
    out.push({id:id,part:_partName(id),w:w,h:h,depth:Math.min(w,h),scale:S,zCenter:zc,
      m:A,inv:invA,cx:cx,cy:cy,bounds:{x0:x0,x1:x1,y0:y0,y1:y1,z0:zc-Math.min(w,h)*S/2,z1:zc+Math.min(w,h)*S/2}});
  }
  return out;
}
window._humanRigParts=function(tgt,box,now){
  var R=window.PuppetRig;
  if(!R||!tgt||tgt.isVehicle||tgt.isBoss||tgt.isStructure)return null;
  box=box||window._getTargetBox(tgt);if(!box)return null;
  now=(typeof now==='number')?now:performance.now();
  var anim=_resolveAnim(tgt,now),flip=_resolveFlip(tgt);
  var key=[anim.name,anim.frame,flip,tgt.worldX||0,box.yFoot||0,box.zCenter||0].join('|');
  var cached=_HUMAN_RIG_CACHE.get(tgt);
  if(cached&&cached.key===key)return cached.parts;
  var parts=_buildParts(tgt,box,anim,flip);
  _HUMAN_RIG_CACHE.set(tgt,{key:key,parts:parts});
  return parts;
};
window._humanRigAimY=function(tgt,box,mode){
  var parts=window._humanRigParts(tgt,box);if(!parts||!parts.length)return null;
  var wanted=mode==='body'?{torso:true}:(mode==='head'?{face:true}:{right_thigh:true,right_shin:true,left_thigh:true,left_shin:true});
  var sum=0,weighted=0;
  for(var i=0;i<parts.length;i++){
    var p=parts[i];if(!wanted[p.id])continue;
    var area=p.w*p.h;sum+=area;weighted+=p.cy*area;
  }
  return sum>0?(weighted/sum-(box.yFoot||0)):null;
};
window._humanRigReferenceBands=function(){
  var R=window.PuppetRig;if(!R)return[];
  if(_REF_BANDS&&_REF_RIG===R)return _REF_BANDS;
  var q=R.fr('R','idle',0,null),S=_rigScale(),widths={other:0,top:0,face:0,head:0};
  function add(id){
    var d=q.d.L[R.B.ix[id]];if(!d)return;
    var hw=Math.min(d[3],d[4])*S/2,part=(id==='face'?'face':_partName(id));
    if(part==='other')widths.other+=hw;else widths[part]=hw;
  }
  add('right_thigh');add('left_thigh');add('torso');add('face');add('head');
  var H=(typeof PLAYER_HEIGHT_M==='number'?PLAYER_HEIGHT_M:1.7),segs=(typeof HIT_PART_SEGMENTS!=='undefined')?HIT_PART_SEGMENTS:[];
  _REF_RIG=R;_REF_BANDS=segs.map(function(s){return{part:s.part,y0:s.lo*H,y1:s.hi*H,hw:widths[s.part]||0.20};});
  return _REF_BANDS;
};
})();
