'use strict';

/* 真人編組共用結算介面；傷害、AI 與舊科幻技能已移至 17f。 */
function defaultAimPartForBoss(){ return 'top'; }
function finishBattleSettle(){
  if(battle&&battle.sweep&&typeof window._finishSweepBattle==='function')window._finishSweepBattle(battle);
}
function showBattleResult(bossDef,b,victory,loot){
  if(window.CombatFeedback&&typeof window.CombatFeedback.finish==='function')window.CombatFeedback.finish();
  let body='';
  const outcome=b&&b.resultData&&b.resultData.outcome;
  const title=victory?'⚔️ 勝利':(outcome==='extracted'?'撤離完成':(outcome==='ammo'?'彈盡離場':'💀 失敗'));
  body+='<div class="detail-title '+(victory||outcome==='extracted'?'r-傳奇':'r-破舊')+'">'+title+'</div>';
  body+='<div class="detail-sub">'+bossDef.name+'</div>';
  body+='<div class="stat-line"><span class="k">造成傷害</span><span class="v">'+Math.round(b.damageDealt)+'</span></div>';
  body+='<div class="stat-line"><span class="k">剩餘 HP</span><span class="v">'+Math.max(0,Math.round(b.playerHp))+'</span></div>';
  if(b.resultData&&typeof b.resultData.progress==='number'&&!victory)body+='<div class="stat-line"><span class="k">清除進度</span><span class="v">'+Math.round(b.resultData.progress*100)+'%</span></div>';
  body+='<div class="divider"></div><div style="font-size:11px;color:#e8a33d;margin-bottom:6px">戰利品</div>';
  if(loot.length){
    for(const l of loot){
      const dd=itemDef(l.id);if(!dd)continue;
      body+='<div class="item-row" data-iid="'+l.id+'" data-irar="'+l.rarity+'"><div class="icon" style="background:'+rarityBg(l.rarity)+'">'+itemIcon(l.id,30)+'</div><div class="info"><div class="nm '+rarityClass(l.rarity)+'">'+dd.name+'</div><div class="sub">'+l.rarity+'</div></div><div class="cnt">×'+l.count+'</div></div>';
    }
  }else body+='<div class="empty-hint">無</div>';
  const ft=document.createElement('div');ft.className='modal-ft';ft.innerHTML='<button class="btn primary" id="m-ok">確認</button>';
  const bd=openModal({title:'戰鬥結算',body:body,footer:ft,onClose:window._sweepReturnToCombat});
  ft.querySelector('#m-ok').onclick=function(){window._sweepReturnToCombat();save();};
  bd.querySelectorAll('.item-row').forEach(function(r){r.onclick=function(){openItemDetail(r.dataset.iid,r.dataset.irar,function(){showBattleResult(bossDef,b,victory,loot);});};});
}
const BossModule={
  get battle(){return battle;},
  set battle(v){battle=v;},
  isActive(){return!!(battle&&battle.active);}
};
window.BossModule=BossModule;
