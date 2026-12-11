import type {ConditionInstance} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {activeReviewedMutagens,reviewedMutagen} from './reviewedMutagenLifecycle';

export {deadweightProfiles} from './deadweightMutagenProfiles';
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
export type MovementSaveContext={forcedMovement?:boolean;inflictsProne?:boolean;inflictedConditions?:readonly string[]};
export function movementSaveContext(outcomes:Readonly<Record<string,{forcedMovement?:unknown;conditions?:readonly {name:string}[]}>>|undefined):MovementSaveContext{
 const branches=Object.values(outcomes??{});
 const inflictedConditions=[...new Set(branches.flatMap(o=>(o.conditions??[]).map(c=>c.name)))].sort();
 return {forcedMovement:branches.some(o=>!!o.forcedMovement),inflictsProne:inflictedConditions.includes('Prone'),inflictedConditions};
}
export function deadweightSaveModifiers(conditions:readonly ConditionInstance[],context:MovementSaveContext|undefined):NumericModifier[]{
 const c=activeDeadweight(conditions);
 return c&&(context?.forcedMovement===true||context?.inflictsProne===true)?[{source:c.sourceId!,type:'item',value:c.value!}]:[];
}
