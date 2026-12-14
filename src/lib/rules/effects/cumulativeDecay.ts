import type {ConditionInstance} from '../../../types/pf2e';
/** One source-family slot, independently stacked against unrelated conditions.
 * Store the next decrement deadline, not one expiry per stack. A committed
 * game-time boundary catches up all elapsed intervals deterministically. */
export interface CumulativeDecayPolicy {sourceId:string;applicationId:string;name:ConditionInstance['name'];maximum:number;intervalSeconds:number}
const validTime=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
export function matchesCumulativeDecay(c:ConditionInstance,p:CumulativeDecayPolicy):boolean{
 return c.sourceId===p.sourceId&&c.applicationId===p.applicationId&&c.name===p.name&&Number.isSafeInteger(c.value)&&c.value!>=1&&c.value!<=p.maximum&&validTime(c.expiresAtSeconds)&&c.durationRounds===undefined&&c.expiresOnId===undefined&&c.expiresAt===undefined;
}
export function advanceCumulativeDecay(c:ConditionInstance,p:CumulativeDecayPolicy,now:number):ConditionInstance|undefined{
 if(!matchesCumulativeDecay(c,p)||!validTime(now)||now<c.expiresAtSeconds!)return c;
 const ticks=1+Math.floor((now-c.expiresAtSeconds!)/p.intervalSeconds),value=c.value!-ticks;
 return value>0?{...c,value,expiresAtSeconds:c.expiresAtSeconds!+ticks*p.intervalSeconds}:undefined;
}
export function incrementCumulativeDecay(conditions:readonly ConditionInstance[],p:CumulativeDecayPolicy,now:number):ConditionInstance|undefined{
 if(!validTime(now)||!validTime(now+p.intervalSeconds))return;
 const rows=conditions.filter(c=>c.sourceId===p.sourceId&&c.applicationId===p.applicationId);
 if(rows.length>1||rows.some(c=>!matchesCumulativeDecay(c,p)))return;
 const active=rows[0]&&advanceCumulativeDecay(rows[0],p,now);
 return {name:p.name,sourceId:p.sourceId,applicationId:p.applicationId,value:Math.min(p.maximum,(active?.value??0)+1),expiresAtSeconds:active?.expiresAtSeconds??now+p.intervalSeconds,refreshValue:'replace'};
}
export const shadowEnfeeblementPolicy:CumulativeDecayPolicy={sourceId:'pathfinder-monster-core:VotlWUsFKdOrHWF6/steal-shadow',applicationId:'shadow-enfeeblement',name:'Enfeebled',maximum:4,intervalSeconds:3600};
export const shadowEnfeeblement=(c:ConditionInstance)=>matchesCumulativeDecay(c,shadowEnfeeblementPolicy);
export function shadowEnfeeblementIssue(conditions:readonly ConditionInstance[]):string|undefined{
 const rows=conditions.filter(c=>c.sourceId===shadowEnfeeblementPolicy.sourceId||c.applicationId===shadowEnfeeblementPolicy.applicationId);
 if(rows.length>1||rows.some(c=>!shadowEnfeeblement(c)))return 'Invalid cumulative Shadow enfeeblement';
}
