import type {EffectDefinition} from '../core/contracts';

/** A subordinate Athletics check with the printed no-MAP exception.
 * The parent action owns the ordinary action cost. */
export const STRIKE_FOLLOWUP='check.strike-followup';
export const IMPROVED_GRAB='creature:reviewed-improved-grab';
export const isFreeStrikeFollowup=(id:string)=>id===IMPROVED_GRAB;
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
export const holdPolicy:FollowupPolicy={save:'fortitude',success:'Grabbed',criticalSuccess:'Restrained',
 criticalFailureSelf:'none',holdRounds:2,renewHold:true,criticalDamageDie:0};
export const pronePolicy:FollowupPolicy={save:'reflex',success:'Prone',criticalSuccess:'Prone',
 criticalFailureSelf:'Prone',holdRounds:0,renewHold:false,criticalDamageDie:6};
export function strikeFollowupEffect(id:string,policy:FollowupPolicy):EffectDefinition{
 return {id,type:STRIKE_FOLLOWUP,data:{...policy}};
}
