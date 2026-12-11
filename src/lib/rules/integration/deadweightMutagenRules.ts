import type {ConditionInstance} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {activeReviewedMutagens,reviewedMutagen} from './reviewedMutagenLifecycle';

export const deadweightProfiles={
 'equipment:JPALWW3w4z8STAYV':{level:1,dc:15,seconds:60,value:1,effectId:'equipment-effects:T7C0HaGu1Cn6Pt5j',sizeLimit:1},
 'equipment:qLwwxk1j04rgXSF9':{level:3,dc:18,seconds:600,value:2,effectId:'equipment-effects:xV8fmSn12652usGC',sizeLimit:1},
 'equipment:xanr7nay2UQeR4Ec':{level:11,dc:28,seconds:3600,value:3,effectId:'equipment-effects:IFHqrbQUOT2LzNDB',sizeLimit:2},
 'equipment:Wx5WhSNOmeICgHSC':{level:17,dc:36,seconds:3600,value:4,effectId:'equipment-effects:7eCUXYunzGVEsaKh',sizeLimit:3},
} as const;
export function activeDeadweight(conditions:readonly ConditionInstance[]){
 const matches=activeReviewedMutagens(conditions),c=matches[0];
 if(matches.length!==1||reviewedMutagen(c.sourceId)?.family!=='deadweight'||!Number.isSafeInteger(c.expiresAtSeconds))return;
 return c;
}
const maneuver=(action:string|undefined)=>action==='shove'||action==='trip';
export function deadweightManeuverModifiers(conditions:readonly ConditionInstance[],action:string|undefined):NumericModifier[]{
 const c=activeDeadweight(conditions);
 return c&&maneuver(action)?[{source:c.sourceId!,type:'item',value:c.value!}]:[];
}
export function deadweightSizeLimit(conditions:readonly ConditionInstance[],action:string|undefined):number{
 const c=activeDeadweight(conditions);
 return c&&maneuver(action)?Math.max(1,c.value!-1):1;
}
/** Only an explicit mechanical outcome, not a trait or a damage type,
 * authorizes a save bonus. Check all authored outcome branches pre-roll. */
export type MovementSaveContext={forcedMovement?:boolean;inflictsProne?:boolean};
export function movementSaveContext(outcomes:Readonly<Record<string,{forcedMovement?:unknown;conditions?:readonly {name:string}[]}>>|undefined):MovementSaveContext{
 const branches=Object.values(outcomes??{});
 return {forcedMovement:branches.some(o=>!!o.forcedMovement),inflictsProne:branches.some(o=>o.conditions?.some(c=>c.name==='Prone'))};
}
export function deadweightSaveModifiers(conditions:readonly ConditionInstance[],context:MovementSaveContext|undefined):NumericModifier[]{
 const c=activeDeadweight(conditions);
 return c&&(context?.forcedMovement===true||context?.inflictsProne===true)?[{source:c.sourceId!,type:'item',value:c.value!}]:[];
}
