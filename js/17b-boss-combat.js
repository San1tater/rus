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
  const resultStats=[
    {label:'造成傷害',value:Math.round(b.damageDealt)},
    {label:'剩餘生命',value:Math.max(0,Math.round(b.playerHp)),tone:b.playerHp>0?'ok':'warn'}
  ];
  if(b.resultData&&typeof b.resultData.progress==='number'&&!cleared)resultStats.push({label:'清除進度',value:Math.round(b.resultData.progress*100)+'%'});
  body+=uiSettlementStats(resultStats);
  body+=uiReportItems('戰利品',loot,{namespace:'battle.loot'});
  const ft=document.createElement('div');ft.className='modal-ft';ft.innerHTML='<button class="btn primary" id="m-ok">確認</button>';
  const bd=openModal({title:'戰鬥結算',body:body,footer:ft,onClose:window._sweepReturnToCombat});
  ft.querySelector('#m-ok').onclick=function(){window._sweepReturnToCombat();save();};
  uiBindItemGroups(bd,{returnFn:function(){showBattleResult(bossDef,b,loot);}});
}
const BossModule={
  get battle(){return battle;},
  set battle(v){battle=v;},
  isActive(){return!!(battle&&battle.active);}
};
window.BossModule=BossModule;
