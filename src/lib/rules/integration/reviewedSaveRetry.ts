import type {ActionInstance} from '../core/contracts';
import type {TransactionReceipt} from '../core/transactions';
import {isNonemptyString} from '../core/predicates';
import {bindPostResolutionEvent} from './postResolutionEvents';
import {bindReviewedSaveRequest,type SaveStatistic,type ReviewedValueScope} from './reviewedPrimitiveValues';

/** The original application identity, effect source and save statistic are
 * independently reviewed, not recovered from a display name or current DC.
 * This bounded adapter uses the native atomic spell save-outcome change as
 * DC evidence. Other check families need their own typed evidence adapter. */
export interface OriginalSpellSaveAuthority {
 readonly applicationId:string;
 readonly sourceId:string;
 readonly instance:ActionInstance;
 readonly recipientId:string;
 readonly statistic:SaveStatistic;
 readonly eventId:string;
 readonly changeId:string;
}
export type OriginalSaveBinding={ok:true;applicationId:string;sourceId:string;recipientId:string;originId:string;statistic:SaveStatistic;dc:number}|{ok:false;reason:string};
const id=isNonemptyString;
export function bindOriginalSpellSave(receipt:TransactionReceipt,authority:OriginalSpellSaveAuthority):OriginalSaveBinding{
 const reject=(reason:string):OriginalSaveBinding=>({ok:false,reason});
 if(!receipt||receipt.status!=='completed'||!authority||
  ![authority.applicationId,authority.sourceId,authority.recipientId,authority.eventId,authority.changeId].every(id)||
  !['fortitude','reflex','will'].includes(authority.statistic)||authority.instance?.rootId!==receipt.request.id||
  authority.instance.actorId!==receipt.request.actorId||authority.instance.actionId!==receipt.request.actionId||
  !receipt.request.targetIds.includes(authority.recipientId))return reject('Unbound original save');
 const events=receipt.events.filter(e=>e.id===authority.eventId);
 const changes=receipt.changes.filter(c=>c.id===authority.changeId);
 if(events.length!==1||changes.length!==1)return reject('Missing or duplicate original save evidence');
 const scope=bindPostResolutionEvent(events[0],{instance:authority.instance,recipientId:authority.recipientId,kind:'save-result'});
 const change=changes[0];
 if(!scope||scope.kind!=='save-result'||change.type!=='spell.save-outcome'||change.entityId!==authority.recipientId||change.source.id!==authority.sourceId||
  change.data.degree!==scope.degree||typeof change.data.dc!=='number'||!Number.isSafeInteger(change.data.dc))return reject('Original save receipt mismatch');
 return {ok:true,applicationId:authority.applicationId,sourceId:authority.sourceId,recipientId:authority.recipientId,originId:authority.instance.actorId,statistic:authority.statistic,dc:change.data.dc};
}
/** Bind a new native roll scope for a retry. Its DC comes from the original
 * save; its target statistic/modifiers come from the current roll owner.
 * No die, resource cost, action, damage or effect removal is performed here. */
export function bindReviewedSaveRetry(original:OriginalSaveBinding,application:{id:string;sourceId:string;originId:string;recipientId:string},scope:ReviewedValueScope){
 if(!original.ok||original.applicationId!==application.id||original.sourceId!==application.sourceId||original.originId!==application.originId||
  original.recipientId!==application.recipientId||scope.runtime.context.roll?.opposingId!==application.originId)
  return {ok:false as const,reason:'Retry differs from original application'};
 return bindReviewedSaveRequest({statistic:original.statistic,dc:{kind:'literal',value:original.dc},basic:false,actor:'recipient'},scope,application.recipientId);
}

import type {Combatant,ConditionInstance,DegreeOfSuccess,SaveKey} from '../../../types/pf2e';
import {validEffectSaveOrigin} from '../effects/effectSaveOrigin';
import {resolveRolledEffectSave} from '../combat/statistics';
import {applyIncapacitation,type DieRoller} from '../resolution/checks';
import {settleCombatConditionList} from './combatConditionGrants';
import {originScopedCheckModifiers} from './combatConditionModifiers';
const stubborn='class-features:Wpdeh6EkcAKA60oH';
function ownsControlRetry(actor:Combatant){
 return actor.side==='pc'&&!actor.masterCombatantId&&actor.className?.trim().toLowerCase()==='gunslinger'&&actor.level>=3&&actor.feats?.some(f=>f.category==='Feature'&&f.level===3&&f.name.trim().toLowerCase()==='stubborn'&&(!f.sourceLink||f.sourceLink.documentId===stubborn)&&(f.publishedFeatSourceId?f.publishedFeatSourceId===stubborn:f.id.startsWith('class-features:')?f.id===stubborn:true));
}
/** Only a newly imposed Controlled grant from a noncritical failed Will
 * save receives the one-shot recovery authority. Never infer from a DC
 * or an existing unaffiliated Controlled condition. */
export function bindControlSaveRetry(actor:Combatant,conditions:readonly ConditionInstance[],degree:DegreeOfSuccess|undefined,applicationId:string|undefined):ConditionInstance[]{
 if(degree!=='failure'||!applicationId||!ownsControlRetry(actor))return [...conditions];
 return conditions.map(c=>c.name==='Controlled'&&validEffectSaveOrigin(c.effectSave)&&c.effectSave.save==='will'?{...c,effectSave:{...c.effectSave,retryAtNextStart:true}}:c);
}
/** Effects whose holder saves again at the end of each of its turns. A success
 * ends the effect; anything else leaves it as it is. */
export function repeatTurnEndSaves(state:Combatant[],recipientId:string,roll:DieRoller,onSave:(name:string,save:SaveKey,natural:number,total:number,dc:number,degree:DegreeOfSuccess)=>void,nowSeconds?:number):Combatant[]{
 return state.map(actor=>{
  if(actor.id!==recipientId||actor.defeated||!actor.conditions.some(c=>c.effectSave?.retryEachEnd))return actor;
  return settleCombatConditionList(actor,actor.conditions.filter(c=>{
   const save=c.effectSave;
   if(!validEffectSaveOrigin(save)||!save.retryEachEnd)return true;
   const source=state.find(a=>a.id===c.sourceId),natural=roll(20);
   const check=resolveRolledEffectSave(actor,save.save,natural,save.dc,save.traits,originScopedCheckModifiers(actor,save.save,c.sourceId,save.traits,true),source?.traits,{effectClock:{nowSeconds},originId:c.sourceId,allCombatants:state,magical:true});
   onSave(c.name,save.save,natural,check.rollTotal,save.dc,check.degree);
   return check.degree!=='success'&&check.degree!=='criticalSuccess';
  }));
 });
}
/** A start-boundary retry uses the stored originating DC, current Will
 * statistic, and normal save degree adjustments. Consume the entitlement
 * regardless of the outcome; retain independent conditions and sources. */
export function recoverControlSaveRetries(state:Combatant[],recipientId:string,roll:DieRoller,onSave:(natural:number,total:number,dc:number,degree:DegreeOfSuccess)=>void,nowSeconds?:number):Combatant[]{
 return state.map(actor=>{
  if(actor.id!==recipientId||actor.defeated||!actor.conditions.some(c=>c.effectSave?.retryAtNextStart))return actor;
  const conditions=actor.conditions.flatMap(c=>{
   const save=c.effectSave;
   if(!validEffectSaveOrigin(save)||!save.retryAtNextStart)return [c];
   const {retryAtNextStart:_,...originSave}=save;
   const consumed={...c,effectSave:originSave};
   if(c.name!=='Controlled'||save.save!=='will'||!c.sourceId||!c.applicationId||!ownsControlRetry(actor))return [consumed];
   const source=state.find(a=>a.id===c.sourceId),authority=c.counteractTarget;
   if(save.traits.includes('incapacitation')&&!authority&&!source)return [consumed];
   const natural=roll(20),check=resolveRolledEffectSave(actor,'will',natural,save.dc,save.traits,[],source?.traits,{effectClock:{nowSeconds},originId:source?.id,allCombatants:state,magical:authority?.kind==='spell'||save.traits.some(t=>['magical','arcane','divine','occult','primal'].includes(t))});
   const degree=applyIncapacitation({source:authority?.kind==='spell'?{kind:'spell',effectiveRank:authority.rank}:{kind:'non-spell',generatingLevel:authority?.kind==='nonspell'?authority.level:source?.level??actor.level},targetLevel:actor.level,checkRole:'target-resisting',traits:save.traits},check.degree).degree;
   onSave(natural,check.rollTotal,save.dc,degree);
   return degree==='success'||degree==='criticalSuccess'?[]:[consumed];
  });
  return settleCombatConditionList(actor,conditions);
 });
}
