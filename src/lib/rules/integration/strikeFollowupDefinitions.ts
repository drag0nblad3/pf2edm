import type {EffectDefinition} from '../core/contracts';
import {ATHLETICS_MANEUVER_OUTCOMES} from '../combat/athleticsOutcomeDefinitions';

/** A subordinate Athletics check with the printed no-MAP exception.
 * The parent action owns the ordinary action cost. */
export const STRIKE_FOLLOWUP='check.strike-followup';
export const IMPROVED_GRAB='creature:reviewed-improved-grab';
export const IMPROVED_KNOCKDOWN='creature:reviewed-improved-knockdown',IMPROVED_PUSH='creature:reviewed-improved-push';
/** Improved versions are free actions triggered by the hit that carries them. */
export const isFreeStrikeFollowup=(id:string)=>id===IMPROVED_GRAB||id===IMPROVED_KNOCKDOWN||id===IMPROVED_PUSH;
type Outcome='Grabbed'|'Restrained'|'Prone'|'none';
export interface FollowupPolicy {
 save:'fortitude'|'reflex';
 success:Outcome;
 criticalSuccess:Outcome;
 criticalFailureSelf:'Prone'|'none';
 holdRounds:number;
 renewHold:boolean;
 criticalDamageDie:0|6;
}
export const holdPolicy:FollowupPolicy={...ATHLETICS_MANEUVER_OUTCOMES.grapple,
 criticalFailureSelf:'none',renewHold:true,criticalDamageDie:0};
export const pronePolicy:FollowupPolicy={...ATHLETICS_MANEUVER_OUTCOMES.trip,holdRounds:0,renewHold:false};
export function strikeFollowupEffect(id:string,policy:FollowupPolicy):EffectDefinition{
 return {id,type:STRIKE_FOLLOWUP,data:{...policy}};
}
