import type {Combatant} from '../../../types/pf2e';
import {refreshScopedEffect,scopedInventoryIssue} from '../effects/sourceScopedEffects';
import {applyCombatHealing} from './combatHealing';

/** Exact reviewed source policy; never infer a grant from its display name,
 * a bleed condition, or an arbitrary healing amount in saved state. */
const review={
 sourceId:'spells:NVeN6RrFu12HnTne',
 fingerprint:'b1eda175cee738937343e1593bef67d4c49ec633921ab8519f6c2653fbe70124',
 minimumRank:2,rounds:10,damageType:'bleed'
} as const;
export interface DamageHealingMarkReview {sourceId:string;fingerprint:string;rank:number}
const validRank=(rank:number)=>Number.isSafeInteger(rank)&&rank>=review.minimumRank&&rank<=10;
export function reviewedDamageHealingMark(sourceId:string,fingerprint:string,rank:number):DamageHealingMarkReview|undefined{
 return sourceId===review.sourceId&&fingerprint===review.fingerprint&&validRank(rank)?{sourceId,fingerprint,rank}:undefined;
}
const option=(rank:number)=>'damage-healing:bleed:rank:'+rank;
function markRank(value:string):number|undefined{
 const rank=Number(value.slice('damage-healing:bleed:rank:'.length));
 return validRank(rank)&&value===option(rank)?rank:undefined;
}
/** A successful native hit admits the source-owned finite mark. Recasting
 * the same rank refreshes its clock; distinct ranks retain their own clocks.
 * At a damage occurrence only the strongest active copy per caster applies. */
export function grantDamageHealingMark(state:readonly Combatant[],originId:string,targetId:string,grant:DamageHealingMarkReview,turnOwnerId:string):Combatant[]{
 if(!reviewedDamageHealingMark(grant.sourceId,grant.fingerprint,grant.rank)||originId!==turnOwnerId||originId===targetId||new Set(state.map(a=>a.id)).size!==state.length)throw Error('Invalid damage healing mark authority');
 const origin=state.find(a=>a.id===originId),target=state.find(a=>a.id===targetId);
 if(!origin||!target||origin.defeated)throw Error('Missing damage healing mark actors');
 if(target.defeated)return [...state];
 const effects=origin.sourceScopedEffects??[];
 if(scopedInventoryIssue(effects,originId))throw Error('Invalid scoped damage healing inventory');
 const next=refreshScopedEffect(effects,{ownerId:originId,sourceId:grant.sourceId,targetId,option:option(grant.rank)},{kind:'turns',actorId:originId,boundary:'start',remaining:review.rounds});
 return state.map(a=>a.id===originId?{...a,sourceScopedEffects:next}:a);
}
/** Called inside the existing settled damage transaction, once per actual
 * damage occurrence. The mark belongs to the caster, not the persistent
 * damage application or the actor dealing the triggering damage. */
export function settleDamageTriggeredHealing(state:Combatant[],targetId:string,settledTypes:readonly string[],nowSeconds?:number):Combatant[]{
 if(!settledTypes.includes(review.damageType)||!state.some(a=>a.id===targetId))return state;
 let next=state;
 for(const owner of state){
  if(owner.id===targetId||owner.defeated||!owner.sourceScopedEffects?.length||scopedInventoryIssue(owner.sourceScopedEffects,owner.id))continue;
  const ranks=owner.sourceScopedEffects.flatMap(e=>{
   if(e.sourceId!==review.sourceId||e.targetId!==targetId||e.duration.kind!=='turns'||e.duration.actorId!==owner.id||e.duration.boundary!=='start'||e.duration.remaining>review.rounds)return [];
   const rank=markRank(e.option);return rank===undefined?[]:[rank];
  });
  if(ranks.length)next=applyCombatHealing(next,owner.id,Math.max(2,...ranks),{magical:true,nowSeconds}).state;
 }
 return next;
}
