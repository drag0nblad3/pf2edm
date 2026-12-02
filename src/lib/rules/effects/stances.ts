/** Stances are mutually exclusive, encounter-only and cannot be entered
 * again for one round after using a stance action. Use actor turn sequence,
 * not global round number, to represent the one-round lockout. */
export interface StanceState { active?: {id:string;effectIds:readonly string[]}; lastEnteredTurn?:number }
export function enterStance(state:StanceState,id:string,effectIds:readonly string[],turnSequence:number,inEncounter:boolean,requirementsMet:boolean):
  {ok:true;state:StanceState;removeEffectIds:readonly string[]}|{ok:false;reason:string} {
  if(!inEncounter)return {ok:false,reason:'Stance requires encounter mode'};
  if(!requirementsMet)return {ok:false,reason:'Stance requirements not met'};
  if(state.lastEnteredTurn!==undefined&&turnSequence<=state.lastEnteredTurn)return {ok:false,reason:'Stance action used within one round'};
  return {ok:true,state:{active:{id,effectIds},lastEnteredTurn:turnSequence},removeEffectIds:state.active?.effectIds??[]};
}
export function leaveStance(state:StanceState,encounterEnded=false) {
  return {state:encounterEnded?{}:{lastEnteredTurn:state.lastEnteredTurn},removeEffectIds:state.active?.effectIds??[]};
}
