import {exposeAffliction,advanceAffliction,repeatPoisonExposure,type AfflictionDefinition,type AfflictionState,type AfflictionTransition,type SaveDegree} from '../effects/afflictions';
import {validateEffectGroups,type EffectGroup} from '../effects/effectGroups';
import type {CharacterSheet} from '../../../types/pf2e';
import {isReviewedAmountFormula,rollReviewedFormula} from './reviewedPrimitiveValues';
import {validSpellOutcomeCondition} from './spellSaveOutcomes';
import type {DieRoller} from '../resolution/checks';
import {ancestryIdentity} from '../../ancestryFeatSlots';

/** An exact reviewed mapping, not a new affliction store. The existing
 * lifecycle owns stages and timers; the caller owns checks, source acquisition,
 * stage effect execution and commit. Never infer effect lifetime from prose. */
export interface AfflictionEffectBinding {
 effectId:string;
 lifetime:'instant'|'stage-bound'|'independent';
}
export interface ReviewedAffliction {
 definition:AfflictionDefinition;
 effects:readonly AfflictionEffectBinding[];
}
export interface AfflictionOccurrence {
 ownerId:string;
 recipientId:string;
 lifecycle:AfflictionState;
 /** Exact active group for stage-bound effects; independent effects are not
  * members of this group. The authoritative occurrence inventory supplies it. */
 stageGroupId?:string;
}
export type AfflictionBoundary =
 | {kind:'expose';instanceId:string;ownerId:string;recipientId:string;nowSeconds:number}
 | {kind:'advance';nowSeconds:number;occurrence:AfflictionOccurrence}
 | {kind:'repeat-poison';nowSeconds:number;occurrence:AfflictionOccurrence};
export interface AfflictionBoundaryPlan {
 next:AfflictionOccurrence|null;
 reason:AfflictionTransition['reason'];
 removeGroup?:{groupId:string;ownerId:string};
 apply:readonly AfflictionEffectBinding[];
 /** Only needed when the applying transaction creates stage-bound members.
  * It must register the group and all members atomically and bind this ID. */
 stageGroupId?:string;
}
const id=(x:unknown):x is string=>typeof x==='string'&&x.trim()===x&&x.length>0;
const time=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const positive=(x:unknown):x is number=>time(x)&&x>0;
const degrees:readonly SaveDegree[]=['criticalSuccess','success','failure','criticalFailure'];
const stageIds=(d:AfflictionDefinition,stage:number)=>d.stages[stage-1].effectIds;
const groupId=(instanceId:string,nowSeconds:number,kind:string)=>JSON.stringify(['affliction-stage',instanceId,nowSeconds,kind]);
function validateDefinition(review:ReviewedAffliction):void{
 const d=review?.definition;
 if(!d||!id(d.id)||!['poison','disease','curse','other'].includes(d.kind)||!Array.isArray(d.stages)||!d.stages.length||d.stages.length>20||
   d.onsetSeconds!==undefined&&!time(d.onsetSeconds)||d.maximumSeconds!==undefined&&!positive(d.maximumSeconds)||
   d.virulent!==undefined&&typeof d.virulent!=='boolean'||!Array.isArray(review.effects))throw Error('Invalid reviewed affliction');
 const effects=review.effects as readonly AfflictionEffectBinding[];
 if(effects.some(e=>!e||!id(e.effectId)||!['instant','stage-bound','independent'].includes(e.lifetime))||new Set(effects.map(e=>e.effectId)).size!==effects.length)throw Error('Invalid affliction effect binding');
 const known=new Set(effects.map(e=>e.effectId));
 const used=new Set<string>();
 for(const stage of d.stages as readonly AfflictionDefinition['stages'][number][]){
   if(!stage||!positive(stage.intervalSeconds)||!Array.isArray(stage.effectIds)||new Set(stage.effectIds).size!==stage.effectIds.length||stage.effectIds.some((e:string)=>!known.has(e)))throw Error('Incomplete stage effects');
   for(const e of stage.effectIds)used.add(e);
 }
 if(used.size!==known.size)throw Error('Unused stage effect binding');
}
function validateOccurrence(review:ReviewedAffliction,occ:AfflictionOccurrence,groups:readonly EffectGroup[]){
 const d=review.definition,s=occ?.lifecycle;
 if(!id(occ?.ownerId)||!id(occ?.recipientId)||!s||!id(s.instanceId)||s.definitionId!==d.id||!positive(s.stage)||s.stage>d.stages.length||
   typeof s.onsetPending!=='boolean'||!time(s.startedAt)||!positive(s.nextSaveAt)||s.nextSaveAt<=s.startedAt||
   ![0,1].includes(s.consecutiveSuccesses)||!d.virulent&&s.consecutiveSuccesses!==0||
   s.onsetPending&&(!d.onsetSeconds||s.nextSaveAt!==s.startedAt+d.onsetSeconds||s.consecutiveSuccesses!==0))throw Error('Invalid affliction occurrence');
 const stageBound=!s.onsetPending&&stageIds(d,s.stage).some(e=>review.effects.find(b=>b.effectId===e)!.lifetime==='stage-bound');
 if(stageBound!==!!occ.stageGroupId)throw Error('Missing or unexpected stage group');
 if(occ.stageGroupId){
   const g=groups.find(g=>g.id===occ.stageGroupId);
   if(!g||g.ownerId!==occ.ownerId||g.sourceId!==d.id||!g.members.length||g.members.some(m=>m.entityId!==occ.recipientId))throw Error('Unbound affliction stage group');
 }
}
function prepare(review:ReviewedAffliction,command:AfflictionBoundary,groups:readonly EffectGroup[]){
 validateDefinition(review);
 const groupIssue=validateEffectGroups(groups);
 if(groupIssue)throw Error(groupIssue);
 if(!time(command.nowSeconds))throw Error('Invalid affliction boundary clock');
 const d=review.definition,now=command.nowSeconds;
 if(command.kind==='expose'){
   if(![command.instanceId,command.ownerId,command.recipientId].every(id))throw Error('Invalid exposure binding');
   return {requiresSave:true};
 }
 if(command.kind!=='advance'&&command.kind!=='repeat-poison')throw Error('Unknown affliction boundary');
 validateOccurrence(review,command.occurrence,groups);
 const s=command.occurrence.lifecycle;
 if(now<s.startedAt)throw Error('Reversed affliction clock');
 const expires=d.maximumSeconds===undefined?Infinity:s.startedAt+(d.onsetSeconds??0)+d.maximumSeconds;
 const nextBoundary=Math.min(expires,s.nextSaveAt);
 if(now>nextBoundary)throw Error('Earlier affliction boundary must settle first');
 if(command.kind==='repeat-poison'){
   if(d.kind!=='poison'||now>=nextBoundary)throw Error('Resolve scheduled boundary before repeat exposure');
   return {requiresSave:true};
 }
 return {requiresSave:now===nextBoundary&&now<expires&&!s.onsetPending};
}
/** Check whether the trusted scheduled boundary requires a save before drawing
 * randomness. Overdue boundaries reject rather than skipping stage ticks.
 * The scheduler must process missed boundaries in chronological order. */
export function afflictionBoundaryRequiresSave(review:ReviewedAffliction,command:AfflictionBoundary,groups:readonly EffectGroup[]):boolean{
 return prepare(review,command,groups).requiresSave;
}
/** Given an already-resolved save degree (when required), return a private
 * transition plan. No action resources, RNG, effects or clocks are committed.
 * Remove only the exact previous stage group; independent effects survive. */
type AfflictionPartyMember=Pick<CharacterSheet,'id'|'ancestry'|'heritage'|'level'>;
/** Trusted party inventory is supplied by the scheduler, never by a serialized
 * action or affliction definition. Resolve the affected PC rather than the
 * source of the poison. Missing or ambiguous authority fails closed. */
function strongBloodedRecipient(recipientId:string,party:readonly AfflictionPartyMember[]):boolean{
 const matches=party.filter(p=>!!p.id&&recipientId==='comb-pc-'+p.id);
 if(matches.length!==1)return false;
 const p=matches[0];
 return Number.isSafeInteger(p.level)&&p.level>=1&&p.level<=20&&
   ancestryIdentity(p.ancestry)==='dwarf'&&ancestryIdentity(p.heritage)==='strong blooded dwarf';
}
export function planAfflictionBoundary(review:ReviewedAffliction,command:AfflictionBoundary,groups:readonly EffectGroup[],degree?:SaveDegree,authoritativeParty:readonly AfflictionPartyMember[]=[]):AfflictionBoundaryPlan{
 const {requiresSave}=prepare(review,command,groups);
 if(requiresSave?(degree===undefined||!degrees.includes(degree)):degree!==undefined)throw Error('Unexpected or missing affliction save degree');
 const d=review.definition;
 const previous=command.kind==='expose'?undefined:command.occurrence;
 const ownerId=command.kind==='expose'?command.ownerId:command.occurrence.ownerId;
 const recipientId=command.kind==='expose'?command.recipientId:command.occurrence.recipientId;
 const result=command.kind==='expose'?exposeAffliction(d,command.instanceId,command.nowSeconds,degree!):
   command.kind==='repeat-poison'?repeatPoisonExposure(d,command.occurrence.lifecycle,degree!):
   advanceAffliction(d,command.occurrence.lifecycle,command.nowSeconds,degree,
     strongBloodedRecipient(recipientId,authoritativeParty)?'strong-blooded-dwarf':undefined);
 const apply=result.applyStage===undefined?[]:stageIds(d,result.applyStage).map(e=>({...review.effects.find(b=>b.effectId===e)!}));
 const newGroup=result.state&&apply.some(e=>e.lifetime==='stage-bound')?groupId(result.state.instanceId,command.nowSeconds,command.kind):undefined;
 if(newGroup&&groups.some(g=>g.id===newGroup))throw Error('Duplicate affliction boundary application');
 const keptGroup=result.removeStageEffects?undefined:previous?.stageGroupId;
 const next=result.state?{ownerId,recipientId,lifecycle:result.state,...(newGroup??keptGroup?{stageGroupId:newGroup??keptGroup}:{})}:null;
 return {next,reason:result.reason,apply,...(result.removeStageEffects&&previous?.stageGroupId?{removeGroup:{groupId:previous.stageGroupId,ownerId}}:{}),...(newGroup?{stageGroupId:newGroup}:{})};
}

/** Typed operations for the EXISTING affliction planner. No second stage
 * clock, exposure policy or condition store. The native transaction owner
 * still proves acquisition, damage/reaction authority and persistent groups. */
export type AfflictionStageOperation=
 | {effectId:string;kind:'damage';formula:string;damageType:'poison'}
 | {effectId:string;kind:'condition';conditionId:string;name:'Clumsy'|'Enfeebled'|'Stupefied'|'Slowed';value:number};
export interface ReviewedAfflictionOperations extends ReviewedAffliction {
 readonly operations:readonly AfflictionStageOperation[];
}
export function bindAfflictionStageOperations(review:ReviewedAfflictionOperations){
 validateDefinition(review);
 if(!Array.isArray(review.operations)||review.operations.length!==review.effects.length||
    new Set(review.operations.map(o=>o.effectId)).size!==review.operations.length)throw Error('Incomplete affliction stage operations');
 const byId=new Map(review.operations.map(o=>[o.effectId,o]));
 for(const e of review.effects){
  const o=byId.get(e.effectId);
  if(!o||o.kind==='damage'&&(e.lifetime!=='instant'||o.damageType!=='poison'||!isReviewedAmountFormula(o.formula))||
    o.kind==='condition'&&(e.lifetime!=='stage-bound'||!id(o.conditionId)||!['Clumsy','Enfeebled','Stupefied','Slowed'].includes(o.name)||!validSpellOutcomeCondition({name:o.name,value:o.value}))||
    !['damage','condition'].includes(o.kind))throw Error('Unsupported affliction operation binding');
 }
 return byId;
}
export function planAfflictionStageOperations(review:ReviewedAfflictionOperations,command:AfflictionBoundary,groups:readonly EffectGroup[],degree?:SaveDegree,party:readonly AfflictionPartyMember[]=[]){
 const byId=bindAfflictionStageOperations(review);
 const plan=planAfflictionBoundary(review,command,groups,degree,party);
 return {...plan,operations:plan.apply.map(e=>({...byId.get(e.effectId)!}))};
}
/** Roll stage-entry damage only after the native clock/save owner accepts
 * the boundary. The calling damage transaction records dice and settles
 * ordinary IWR; damage never becomes a persistent stage group member. */
export function rollAfflictionStageDamage(operations:readonly AfflictionStageOperation[],roll:DieRoller){
 const damages=operations.filter((o):o is Extract<AfflictionStageOperation,{kind:'damage'}>=>o.kind==='damage');
 if(new Set(damages.map(o=>o.effectId)).size!==damages.length||damages.some(o=>o.damageType!=='poison'||!isReviewedAmountFormula(o.formula)))throw Error('Invalid affliction damage operation');
 const amount=damages.reduce((n,o)=>n+rollReviewedFormula(o.formula,roll),0);
 return damages.length?[{type:'poison' as const,amount}]:[];
}
