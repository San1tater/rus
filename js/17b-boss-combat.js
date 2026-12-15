'use strict';

/* 真人編組共用結算介面；傷害、AI 與舊科幻技能已移至 17f。 */
function defaultAimPartForBoss(){ return 'top'; }
function finishBattleSettle(){
  if(battle&&battle.sweep&&typeof window._finishSweepBattle==='function')window._finishSweepBattle(battle);
}
function showBattleResult(bossDef,b,loot){
  if(window.CombatFeedback&&typeof window.CombatFeedback.finish==='function')window.CombatFeedback.finish();
  let body='';
  /* outcome 是結算語義的唯一來源；不再讓另一個 victory 布林值覆蓋實際結果。 */
  const outcome=b&&b.resultData&&b.resultData.outcome;
  const cleared=outcome==='cleared';
  const title=cleared?'⚔️ 勝利':(outcome==='extracted'?'撤離完成':(outcome==='ammo'?'彈盡離場':'💀 失敗'));
  body+='<div class="detail-title '+(cleared||outcome==='extracted'?'r-傳奇':'r-破舊')+'">'+title+'</div>';
  body+='<div class="detail-sub">'+bossDef.name+'</div>';
  body+=uiStatLine('造成傷害',Math.round(b.damageDealt));
  body+=uiStatLine('剩餘生命',Math.max(0,Math.round(b.playerHp)));
  if(b.resultData&&typeof b.resultData.progress==='number'&&!cleared)body+=uiStatLine('清除進度',Math.round(b.resultData.progress*100)+'%');
  body+='<div class="divider"></div><div style="font-size:11px;color:#e8a33d;margin-bottom:6px">戰利品</div>';
  if(loot.length){
    for(const l of loot){
      if(!itemDef(l.id))continue;
      body+=uiItemRow({id:l.id,rarity:l.rarity,sub:l.rarity,count:l.count});
    }
  }else body+=uiEmptyHint('無');
  const ft=document.createElement('div');ft.className='modal-ft';ft.innerHTML='<button class="btn primary" id="m-ok">確認</button>';
  const bd=openModal({title:'戰鬥結算',body:body,footer:ft,onClose:window._sweepReturnToCombat});
  ft.querySelector('#m-ok').onclick=function(){window._sweepReturnToCombat();save();};
  bd.querySelectorAll('.item-row').forEach(function(r){r.onclick=function(){openItemDetail(r.dataset.iid,r.dataset.irar,function(){showBattleResult(bossDef,b,loot);});};});
}
const BossModule={
  get battle(){return battle;},
  set battle(v){battle=v;},
  isActive(){return!!(battle&&battle.active);}
};
window.BossModule=BossModule;
