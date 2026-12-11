'use strict';

/* 僅保留地區入口、信物與解鎖資料。
   人物裝備與編組見 17e-boss-squad-data.js；不再保存科幻技能、階段或倍率。 */
const BOSSES = {
  factory_king:{ name:'鐵匠', region:'廢棄工廠', hp:175, armor:0, seal:'seal_factory', unlock:'廢棄實驗室', drops:[] },
  lab_queen:{ name:'醫師', region:'廢棄實驗室', hp:175, armor:0, seal:'seal_lab', unlock:'郊區公路', drops:[] },
  road_tyrant:{ name:'鉗子', region:'郊區公路', hp:175, armor:0, seal:'seal_road', unlock:'輻射沼澤', drops:[] },
  swamp_hydra:{ name:'蝮蛇', region:'輻射沼澤', hp:175, armor:0, seal:'seal_swamp', unlock:'廢土核心', drops:[] },
  core_omega:{ name:'熔爐', region:'廢土核心', hp:175, armor:0, seal:'seal_core', unlock:null, unlockTier2:'廢棄工廠', drops:[] },
  factory_king_ii:{ name:'鐵匠 II', region:'廢棄工廠', tier:2, hp:175, armor:0, seal:'seal_factory_ii', unlock:'廢棄實驗室', drops:[] },
  lab_queen_ii:{ name:'醫師 II', region:'廢棄實驗室', tier:2, hp:175, armor:0, seal:'seal_lab_ii', unlock:'郊區公路', drops:[] },
  road_tyrant_ii:{ name:'鉗子 II', region:'郊區公路', tier:2, hp:175, armor:0, seal:'seal_road_ii', unlock:'輻射沼澤', drops:[] },
  swamp_hydra_ii:{ name:'蝮蛇 II', region:'輻射沼澤', tier:2, hp:175, armor:0, seal:'seal_swamp_ii', unlock:'廢土核心', drops:[] },
  core_omega_ii:{ name:'熔爐 II', region:'廢土核心', tier:2, hp:175, armor:0, seal:'seal_core_ii', unlock:null, drops:[] }
};
for(const bid in BOSSES){ if(!BOSSES[bid].tier) BOSSES[bid].tier=1; }
