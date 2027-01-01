/** Commander tactics and the actions they grant. No imports: read while modules load. */
/** To Battle! (marshal 8): one action for an ally's reaction Stride, two for a reaction Strike. */
export const TO_BATTLE='feats:cU5NdcwnMkFQNPjh',TO_BATTLE_STRIDE=TO_BATTLE+':stride',TO_BATTLE_STRIKE=TO_BATTLE+':strike';
export const PASSAGE_OF_LINES='actions:BfC5pWAns8PNewW3';
export const GATHER_TO_ME='actions:URxnrN8ji84AoVup';
export const GATHER_STRIDE='basic:stride';
export const PINCER_STEP='basic:step';
export const DEFENSIVE_RETREAT='actions:UJi0VYnhVSdnl9II';
export const PINCER_ATTACK='actions:zLFfwNmmPTND6OMO';
export const NAVAL_TRAINING='actions:zuTNF3UEr0ZNleqR';
export const MOUNTAINEERING_TRAINING='actions:bAXkEXAlnBx78S7t';
export const trainingTacticName=(id:string)=>id===NAVAL_TRAINING?'Naval Training':'Mountaineering Training';
