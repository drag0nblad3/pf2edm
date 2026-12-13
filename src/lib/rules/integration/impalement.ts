import type {Combatant,ConditionInstance,DegreeOfSuccess} from '../../../types/pf2e';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {reconcileConditionDependencies} from './conditionDependencies';
import {explicitConditionImmunity} from './creatureImmunity';
import {mergePersistentCondition} from './persistentDamage';
import type {NumericModifier} from '../resolution/modifiers';
import type {SaveDegree} from '../effects/afflictions';

/** Exact reviewed source policy. Cast rank is retained, not arbitrary
 * damage or Speed data from a checkpoint. Other lodged objects can add
 * reviewed policies here while sharing the same Escape lifecycle. */
export const STONE_LANCE_SOURCE='spells:ECApRjIIxD0JogOa';
export interface ImpalementIdentity {sourceId:string;castRank:number}
const policy=(identity:ImpalementIdentity|undefined)=>{
 if(!identity||Object.keys(identity).length!==2||identity.sourceId!==STONE_LANCE_SOURCE||!Number.isSafeInteger(identity.castRank)||identity.castRank<3||identity.castRank>10)return;
 return {speedPenalty:-10,escapeBleed:identity.castRank,rounds:10};
};
export function impalementGrantValid(c:ConditionInstance):boolean{
 const p=policy(c.impalement);
 return !!p&&c.name==='Impaled'&&typeof c.sourceId==='string'&&!!c.sourceId&&typeof c.applicationId==='string'&&!!c.applicationId&&
 Number.isSafeInteger(c.spellDC)&&c.spellDC!>0&&Number.isSafeInteger(c.durationRounds)&&c.durationRounds!>0&&c.durationRounds!<=p.rounds&&c.expiresOnId===c.sourceId&&c.expiresAt==='start'&&
 !c.affliction&&!c.afflictionGrant&&!c.expiresWithCondition&&!c.expiresWhileCondition;
}
export function linkedImpalementParent(c:ConditionInstance,conditions:readonly ConditionInstance[]):ConditionInstance|undefined{
 const link=c.expiresWithCondition;
 if(c.name!=='Immobilized'||link?.name!=='Impaled')return;
 return conditions.find(k=>impalementGrantValid(k)&&k.sourceId===link.sourceId&&k.applicationId===link.applicationId);
}
export function impalementSpeedModifiers(conditions:readonly ConditionInstance[]):NumericModifier[]{
 return conditions.flatMap(c=>impalementGrantValid(c)?[{source:c.applicationId!,type:'circumstance' as const,value:policy(c.impalement)!.speedPenalty}]:[]);
}
/** Only a settled successful attack may authorize a grant. Grounded is a
 * trusted board fact from the hit, never a saved/user-supplied cast choice.
 * The marker owns the duration; the optional immobilization has an exact
 * dependency so natural expiry and Escape remove both together. */
export function grantImpalement(state:readonly Combatant[],authority:{
 sourceId:string;originId:string;recipientId:string;applicationId:string;castRank:number;dc:number;degree:DegreeOfSuccess;grounded:boolean;
}):Combatant[]|undefined{
 const {sourceId,originId,recipientId,applicationId,castRank,dc,degree,grounded}=authority;
 const identity={sourceId,castRank},p=policy(identity);
 const target=state.find(a=>a.id===recipientId);
 if(!p||!originId||originId===recipientId||!applicationId||!target||target.defeated||!state.some(a=>a.id===originId&&!a.defeated)||new Set(state.map(a=>a.id)).size!==state.length||
  !Number.isSafeInteger(dc)||dc<=0||typeof grounded!=='boolean'||!['success','criticalSuccess'].includes(degree)||target.conditions.some(c=>c.applicationId===applicationId))return;
 const marker:ConditionInstance={name:'Impaled',impalement:identity,sourceId:originId,applicationId,spellDC:dc,durationRounds:p.rounds,expiresOnId:originId,expiresAt:'start'};
 const grants=[marker];
 if(degree==='criticalSuccess'&&grounded)grants.push({name:'Immobilized',sourceId:originId,applicationId:applicationId+':grounded',spellDC:dc,expiresWithCondition:{name:'Impaled',sourceId:originId,applicationId}});
 return settleCombatConditionGrants(state,recipientId,grants);
}
/** Escape damage is applied only on successful removal of this exact live
 * occurrence. No damage on failed checks, expiry or unrelated removal. */
export function releaseImpalement(actor:Combatant,selected:ConditionInstance,degree:SaveDegree):Combatant{
 if(!impalementGrantValid(selected))return actor;
 const matches=actor.conditions.filter(c=>impalementGrantValid(c)&&c.sourceId===selected.sourceId&&c.applicationId===selected.applicationId&&JSON.stringify(c)===JSON.stringify(selected));
 if(matches.length!==1)return actor;
 if(degree==='failure'||degree==='criticalFailure')return degree==='criticalFailure'?{...actor,escapeLockedThisTurn:true}:actor;
 if(degree!=='success'&&degree!=='criticalSuccess')return actor;
 const p=policy(selected.impalement)!;
 let conditions=reconcileConditionDependencies(actor.conditions.filter(c=>c!==matches[0]));
 const bleed:ConditionInstance={name:'Persistent Damage',damageType:'bleed',damageFormula:String(p.escapeBleed),sourceId:selected.sourceId,applicationId:selected.applicationId+':escape-bleed'};
 if(!explicitConditionImmunity(actor,bleed))conditions=mergePersistentCondition(conditions,bleed);
 return {...actor,conditions};
}
