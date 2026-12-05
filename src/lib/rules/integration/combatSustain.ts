import type {Combatant,ConditionInstance,ConditionName} from '../../../types/pf2e';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {planCombatActionDebit} from './combatActionDebit';
import {renewTurnSustainClock,type TurnSustainClock} from '../effects/durations';

/** Universal action gateway. Special benefits belong to source adapters. */
export function canSustainCombatEffect(actor:Combatant,turnOwnerId:string):boolean{
 return (actor.id===turnOwnerId||actor.companionKind==='eidolon'&&actor.masterCombatantId===turnOwnerId)&&
  !cannotAct(actor)&&!hasCondition(actor,'Confused')&&!hasCondition(actor,'Fleeing')&&!hasCondition(actor,'Raging')&&
  !combatActionRestrictions(actor,{id:'sustain',traits:['concentrate']}).length;
}
export function planSustainDebit(state:readonly Combatant[],actorId:string,turnOwnerId:string){
 const actor=state.find(c=>c.id===actorId);
 return actor&&canSustainCombatEffect(actor,turnOwnerId)?planCombatActionDebit(state,actorId,1,0,'basic:sustain'):null;
}

/** These two existing storage projections share one clock and renewal rule.
 * The persisted fields are not separate timers; each projection is read and
 * written together. An invalid or missing source cannot authorize Sustain. */
export function conditionSustainClock(c:ConditionInstance):TurnSustainClock|undefined{
 const maximum=c.hexSustainRemaining??c.hymnRoundsRemaining;
 if(maximum===undefined||!c.sourceId||c.expiresOnId!==c.sourceId||c.expiresAt!=='end'||(c.durationRounds!==1&&c.durationRounds!==2))return;
 return {ownerId:c.sourceId,remainingEnds:c.durationRounds,maximumEndsRemaining:maximum};
}
export function writeConditionSustainClock(c:ConditionInstance,clock:TurnSustainClock):ConditionInstance{
 return {...c,durationRounds:clock.remainingEnds,
  ...(c.hexSustainRemaining!==undefined?{hexSustainRemaining:clock.maximumEndsRemaining,hexSustainedThisTurn:clock.remainingEnds===2}:{}),
  ...(c.hymnRoundsRemaining!==undefined?{hymnRoundsRemaining:clock.maximumEndsRemaining,hymnSustainedThisTurn:clock.remainingEnds===2}:{})};
}
export function renewConditionSustain(c:ConditionInstance,sourceId:string):ConditionInstance|null{
 const clock=conditionSustainClock(c);
 if(!clock||clock.remainingEnds!==1)return null;
 const renewed=renewTurnSustainClock(clock,sourceId);
 return renewed?writeConditionSustainClock(c,renewed):null;
}

export interface SustainConditionChoice {
 targetId:string;targetName:string;name:ConditionName;applicationId?:string;key:string;
}
type SustainPredicate=(c:ConditionInstance)=>boolean;
const defaultPredicate:SustainPredicate=c=>c.hexSustainRemaining!==undefined;
const selectionKey=(targetId:string,name:ConditionName,applicationId?:string)=>JSON.stringify([targetId,name,applicationId??null]);
/** Exact source + application identity. Anonymous slots are selectable only
 * when unique; same-name independently identified grants are separate choices. */
export function sustainConditionChoices(state:readonly Combatant[],sourceId:string,predicate:SustainPredicate=defaultPredicate):SustainConditionChoice[]{
 return state.flatMap(target=>{
  if(target.defeated)return [];
  const candidates=target.conditions.filter(c=>predicate(c)&&c.sourceId===sourceId&&renewConditionSustain(c,sourceId)!==null);
  return candidates.filter(c=>candidates.filter(k=>k.name===c.name&&k.applicationId===c.applicationId).length===1)
   .map(c=>({targetId:target.id,targetName:target.name,name:c.name,applicationId:c.applicationId,key:selectionKey(target.id,c.name,c.applicationId)}));
 });
}
export function selectedSustainCondition(target:Combatant,sourceId:string,name:ConditionName,applicationId?:string,predicate:SustainPredicate=defaultPredicate):ConditionInstance|undefined{
 const candidates=target.conditions.filter(c=>predicate(c)&&c.name===name&&c.sourceId===sourceId&&renewConditionSustain(c,sourceId)!==null);
 const matches=applicationId===undefined?candidates:candidates.filter(c=>c.applicationId===applicationId);
 return matches.length===1?matches[0]:undefined;
}
export function refreshSelectedSustain(target:Combatant,sourceId:string,name:ConditionName,applicationId?:string,predicate:SustainPredicate=defaultPredicate):Combatant|null{
 if(target.defeated)return null;
 const selected=selectedSustainCondition(target,sourceId,name,applicationId,predicate);
 if(!selected)return null;
 const renewed=renewConditionSustain(selected,sourceId);
 return renewed?{...target,conditions:target.conditions.map(c=>c===selected?renewed:c)}:null;
}
