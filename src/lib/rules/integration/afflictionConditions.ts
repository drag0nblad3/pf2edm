import {doseSaveModifiers} from '../imports/playerInjuryPoisons';
import {creatureTemplateAdjustment,templateDC,validCreatureTemplate,type CreatureTemplate} from '../core/creatureTemplate';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';
import {grantDiseaseInoculation,INOCULATION_SOURCE} from '../effects/diseaseInoculation';
import {resolveAfflictionTreatment,afflictionTreatmentModifiers,afflictionTreatmentDegree,type AfflictionTreatment,type TreatmentWork} from '../effects/afflictionTreatment';
import type {NumericModifier} from '../resolution/modifiers';
import type {ConditionInstance,Combatant} from '../../../types/pf2e';
import {publishedAfflictionByItem} from '../imports/publishedAfflictions';
import {afflictionSaveContext,afflictionBoundaryRequiresSave,planAfflictionStageOperations,rollAfflictionStageDamage,type AfflictionOccurrence,type AfflictionBoundary,type AfflictionPartyMember} from './afflictionComposition';
import type {EffectGroup} from '../effects/effectGroups';
import type {SaveDegree} from '../effects/afflictions';
import type {DieRoller} from '../resolution/checks';

/** One existing condition-list carrier owns each infection. Other records
 * are exact condition grants, not another stage clock or infection store.
 * The exposing monster need not remain in the encounter or campaign. */
export interface PersistentAffliction {
 sourceItemId:string;
 /** Exposure-time template, retained by the recipient even when the source leaves combat. Omitted means normal (legacy). */
 sourceTemplate?:Exclude<CreatureTemplate,'none'>;
 occurrence:AfflictionOccurrence;
 /** Exact next-save treatment receipt, consumed with that boundary. */
 treatment?:AfflictionTreatment;
 /** A successfully completed owned Inoculation treatment survives stage changes. */
 inoculation?:{practitionerId:string;completedAt:number};
 /** Stage-owned reductions, keyed by exact source effect. Cleared on stage transition. */
 stageConditionReductions?:Record<string,number>;
}
export interface AfflictionConditionGrant {
 instanceId:string;
 effectId:string;
 recoveryLocked?:true;
}
type Binding=NonNullable<ReturnType<typeof publishedAfflictionByItem>>;
/** Resolve numbers from the pinned base profile, not user-supplied DCs or a
 * live source actor. The same transform is used for initial and later saves. */
export function effectiveAfflictionSource<T extends {dc:number;sourceLevel:number}>(base:T,template:CreatureTemplate):T{
 if(!validCreatureTemplate(template))throw Error('Invalid affliction source template');
 return {...base,dc:templateDC(template,base.dc),sourceLevel:creatureTemplateAdjustment(template,base.sourceLevel).level};
}
type Carrier=ConditionInstance&{name:'Affliction';affliction:PersistentAffliction};
const isCarrier=(c:ConditionInstance):c is Carrier=>c.name==='Affliction'&&!!c.affliction;
export const persistentAfflictionCondition=(c:ConditionInstance)=>isCarrier(c)||!!c.afflictionGrant;
/** "Goblin Pox", for the log. */
export const afflictionTitle=(sourceItemId:string)=>(publishedAfflictionByItem(sourceItemId)?.review.definition.id.split(':')[1]??'').split('-').map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(' ');
/** Whether this condition carries a poison, a disease or another affliction. */
export const afflictionKind=(c:ConditionInstance)=>isCarrier(c)?publishedAfflictionByItem(c.affliction.sourceItemId)?.review.definition.kind:undefined;
export const afflictionRecoveryLocked=(c:ConditionInstance)=>c.afflictionGrant?.recoveryLocked===true;
const penalty=(op:object):Pick<ConditionInstance,'conditionSpeedPenaltyFt'|'penalizesAllSpeeds'|'bleedRecoveryIncrease'>=>'bleedDC' in op?{bleedRecoveryIncrease:Number(op.bleedDC)}:'feet' in op?{conditionSpeedPenaltyFt:-Number(op.feet),...('speeds' in op&&op.speeds==='all'?{penalizesAllSpeeds:true as const}:{})}:{};
const validId=(s:unknown):s is string=>typeof s==='string'&&s.trim().length>0&&s===s.trim();
const time=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;

function bind(carrier:Carrier,recipientId:string):Binding{
 const a=carrier.affliction,o=a.occurrence,base=publishedAfflictionByItem(a.sourceItemId);
 if(a.sourceTemplate!==undefined&&a.sourceTemplate!=='weak'&&a.sourceTemplate!=='elite')throw Error('Invalid persisted affliction template');
 const b=base&&effectiveAfflictionSource(base,a.sourceTemplate??'none');
 if(!b||!o||!o.lifecycle||o.recipientId!==recipientId||carrier.sourceId!==b.review.definition.id||
  carrier.applicationId!==o.lifecycle.instanceId||o.lifecycle.definitionId!==b.review.definition.id)
  throw Error('Unbound persistent affliction carrier');
 if(carrier.value!==undefined||carrier.durationRounds!==undefined||carrier.expiresAtSeconds!==undefined||carrier.afflictionGrant)
  throw Error('Unexpected affliction carrier fields');
 if(a.treatment)afflictionTreatmentModifiers(treatmentTarget(b,o),a.treatment);
 if(a.inoculation&&(b.review.definition.kind!=='disease'||!validId(a.inoculation.practitionerId)||!time(a.inoculation.completedAt)||a.inoculation.completedAt<o.lifecycle.startedAt||a.inoculation.completedAt>=o.lifecycle.nextSaveAt))throw Error('Invalid disease inoculation history');
 return b;
}
const treatmentTarget=(b:Binding,o:AfflictionOccurrence)=>({definition:b.review.definition,state:o.lifecycle,recipientId:o.recipientId,originId:o.ownerId,dc:b.dc});
function groupsFor(conditions:readonly ConditionInstance[],carrier:Carrier,b:Binding):EffectGroup[]{
 const o=carrier.affliction.occurrence,instanceId=o.lifecycle.instanceId,d=b.review;
 const grants=conditions.filter(c=>c.afflictionGrant?.instanceId===instanceId);
 const reductions=carrier.affliction.stageConditionReductions??{};
 const reducedEffects=new Set<string>();
 if(carrier.affliction.stageConditionReductions!==undefined&&(!Object.keys(reductions).length||!o.stageGroupId||Array.isArray(reductions)))throw Error('Unbound stage condition reductions');
 const groups:EffectGroup[]=[];
 const expected=new Map<string,{effectId:string;locked:boolean}[]>();
 if(o.stageGroupId){
  const stage=d.definition.stages[o.lifecycle.stage-1];
  if(!stage)throw Error('Unknown affliction stage');
  expected.set(o.stageGroupId,stage.effectIds.filter(id=>d.effects.some(e=>e.effectId===id&&e.lifetime==='stage-bound')).map(effectId=>({effectId,locked:false})));
 }
 for(const [effectId,groupId] of Object.entries(o.afflictionGroupIds??{})){
  if(expected.has(groupId))throw Error('Duplicate affliction group');
  expected.set(groupId,[{effectId,locked:true}]);
 }
 for(const [groupId,effects] of expected){
  if(!effects.length)throw Error('Empty affliction group');
  const members=grants.filter(c=>c.applicationId===groupId);
  let materialized=0;
  for(const e of effects){
   const op=d.operations.find(v=>v.effectId===e.effectId);
   const rows=members.filter(c=>c.afflictionGrant?.effectId===e.effectId);
   if(op?.kind!=='condition')throw Error('Unbound affliction grant');
   const reduction=Object.hasOwn(reductions,e.effectId)?reductions[e.effectId]:undefined;
   let value=op.value;
   // Damage woke the victim. The stage goes on without the sleep.
   if(reduction!==undefined&&op.name==='Unconscious'){
    if(e.locked||groupId!==o.stageGroupId||reduction!==1||rows.length)throw Error('Invalid waking from an affliction');
    reducedEffects.add(e.effectId);continue;
   }
   if(reduction!==undefined){
    if(e.locked||groupId!==o.stageGroupId||!['Clumsy','Enfeebled','Stupefied','Drained'].includes(op.name)||typeof value!=='number'||!Number.isSafeInteger(reduction)||reduction<1||reduction>value)throw Error('Invalid stage condition reduction');
    reducedEffects.add(e.effectId);value-=reduction;
    if(value===0){if(rows.length)throw Error('Suppressed affliction grant still present');continue;}
   }
   if(rows.length!==1)throw Error('Unbound affliction grant');
   materialized++;
   const c=rows[0];
   if(c.name!==op.name||c.value!==value||c.sourceId!==d.definition.id||
      afflictionRecoveryLocked(c)!==e.locked||c.durationRounds!==undefined||c.expiresAtSeconds!==undefined||c.affliction||
      op.name==='Sickened'&&c.spellDC!==b.dc||c.conditionSpeedPenaltyFt!==penalty(op).conditionSpeedPenaltyFt||c.penalizesAllSpeeds!==penalty(op).penalizesAllSpeeds||c.bleedRecoveryIncrease!==penalty(op).bleedRecoveryIncrease)
    throw Error('Affliction grant differs from source');
  }
  if(members.length!==materialized)throw Error('Missing or duplicate affliction grants');
  groups.push({id:groupId,ownerId:o.ownerId,sourceId:d.definition.id,duration:{kind:'until-removed'},
   members:effects.map(e=>({kind:'condition',entityId:o.recipientId,occurrenceId:JSON.stringify([instanceId,e.effectId])}))});
 }
 if(Object.keys(reductions).some(id=>!reducedEffects.has(id)))throw Error('Foreign stage reduction');
 if(grants.some(c=>!c.applicationId||!expected.has(c.applicationId)))throw Error('Foreign affliction grant');
 return groups;
}

/** Check the existing persistent condition list independently of a live
 * monster. Each carrier has one source and recipient, and its groups must
 * correspond to real condition records. No orphaned grants are accepted. */
export function persistentAfflictionIssue(conditions:readonly ConditionInstance[],recipientId:string):string|undefined{
 try{
  const carriers=conditions.filter(isCarrier);
  if(conditions.some(c=>c.name==='Affliction'&&!isCarrier(c)||c.name!=='Affliction'&&c.affliction))throw Error('Malformed affliction carrier');
  const instances=new Set<string>(),definitions=new Set<string>();
  for(const c of carriers){
   const b=bind(c,recipientId),o=c.affliction.occurrence;
   if(!validId(o.lifecycle.instanceId)||instances.has(o.lifecycle.instanceId)||definitions.has(o.lifecycle.definitionId))throw Error('Duplicate infection');
   instances.add(o.lifecycle.instanceId);definitions.add(o.lifecycle.definitionId);
   const groups=groupsFor(conditions,c,b);
   afflictionBoundaryRequiresSave(b.review,{kind:'advance',occurrence:o,nowSeconds:o.lifecycle.startedAt},groups);
  }
  if(conditions.some(c=>c.afflictionGrant&&!instances.has(c.afflictionGrant.instanceId)))throw Error('Orphaned affliction grant');
 }catch(e){return e instanceof Error?e.message:String(e);}
}
const requireState=(conditions:readonly ConditionInstance[],recipientId:string)=>{
 const issue=persistentAfflictionIssue(conditions,recipientId);if(issue)throw Error(issue);
};
/** Reduce eligible stage-bound values without curing the affliction or altering its clock.
 * The condition record is the live projection; the stage owner retains source evidence even at zero. */
export function reduceAfflictionStageCondition(conditions:readonly ConditionInstance[],recipientId:string,name:ConditionInstance['name'],amount:number):ConditionInstance[]{
 requireState(conditions,recipientId);
 if(!['Clumsy','Enfeebled','Stupefied','Drained'].includes(name)||!Number.isSafeInteger(amount)||amount<1||amount>2)throw Error('Invalid stage condition reduction request');
 const byInstance=new Map<string,Record<string,number>>();
 const next=conditions.flatMap(c=>{
  const g=c.afflictionGrant;
  if(c.name!==name||!g||g.recoveryLocked||typeof c.value!=='number'||c.value<1)return [c];
  const carrier=conditions.find((v):v is Carrier=>isCarrier(v)&&v.affliction.occurrence.lifecycle.instanceId===g.instanceId);
  if(!carrier||carrier.affliction.occurrence.stageGroupId!==c.applicationId)return [c];
  const reductions=byInstance.get(g.instanceId)??{...carrier.affliction.stageConditionReductions};
  const step=Math.min(c.value,amount);reductions[g.effectId]=(reductions[g.effectId]??0)+step;byInstance.set(g.instanceId,reductions);
  const value=c.value-step;return value?[{...c,value}]:[];
 }).map(c=>isCarrier(c)&&byInstance.has(c.affliction.occurrence.lifecycle.instanceId)?{...c,affliction:{...c.affliction,stageConditionReductions:byInstance.get(c.affliction.occurrence.lifecycle.instanceId)!}}:c);
 requireState(next,recipientId);return next;
}
type Plan=ReturnType<typeof planAfflictionStageOperations>;
export type AfflictionStageDamage={sourceItemId:string;ownerId:string;recipientId:string;nowSeconds:number;traits:readonly string[];packets:ReturnType<typeof rollAfflictionStageDamage>;
 /** Conditions with their own recovery, granted once on entering the stage. */
 lasting:readonly ConditionInstance[]};
export type AfflictionDamagePort=(damage:AfflictionStageDamage,conditions:ConditionInstance[])=>{conditions:ConditionInstance[];dead:boolean};
function settle(conditions:readonly ConditionInstance[],sourceItemId:string,b:Binding,command:AfflictionBoundary,plan:Plan,roll:DieRoller,damagePort?:AfflictionDamagePort,sourceTemplate:CreatureTemplate='none'){
 const old=command.kind==='expose'?undefined:command.occurrence;
 const instanceId=command.kind==='expose'?command.instanceId:command.occurrence.lifecycle.instanceId;
 const groups=new Set([...(plan.removeGroup?[plan.removeGroup.groupId]:[]),...(plan.removeAfflictionGroups??[]).map(g=>g.groupId)]);
 const next=conditions.filter(c=>!(isCarrier(c)&&c.affliction.occurrence.lifecycle.instanceId===instanceId)&&
  !(c.afflictionGrant?.instanceId===instanceId&&c.applicationId&&groups.has(c.applicationId)));
 let dead=false;
 const lasting:ConditionInstance[]=[];
 for(const op of plan.operations){
  if(op.kind==='death'){dead=true;continue;}
  if(op.kind==='damage')continue;
  if(op.lasting&&op.name==='Persistent Damage'){
   // One bleed for each application, so a worse stage's takes over what the milder one held.
   const bleed={sourceId:b.review.definition.id,applicationId:instanceId+':bleed'};
   lasting.push({name:op.name,damageFormula:op.formula,damageType:op.damageType,...bleed});
   if(op.holdsSickened)lasting.push({name:'Sickened',value:1,conditionFloor:true,spellDC:b.dc,sourceId:b.review.definition.id,applicationId:instanceId+':bleeding',expiresWithCondition:{name:op.name,damageType:op.damageType,...bleed}});
   continue;
  }
  if(op.lasting){lasting.push({name:op.name,...(op.value===undefined?{}:{value:op.value}),sourceId:b.review.definition.id,...(op.name==='Sickened'?{spellDC:b.dc}:{}),...(op.name==='Blinded'?{durationRounds:op.rounds}:{})});continue;}
  const locked=plan.afflictionGroups?.find(g=>g.effectId===op.effectId);
  const groupId=locked?.groupId??plan.stageGroupId;
  if(!groupId)throw Error('Missing affliction grant group');
  next.push({name:op.name,...(op.value===undefined?{}:{value:op.value}),sourceId:b.review.definition.id,applicationId:groupId,
   ...penalty(op),...(op.name==='Sickened'?{spellDC:b.dc}:{}),afflictionGrant:{instanceId,effectId:op.effectId,...(locked?{recoveryLocked:true}:{})}});
 }
 const previous=command.kind!=='expose'?conditions.find((c):c is Carrier=>isCarrier(c)&&c.applicationId===instanceId)?.affliction:undefined;
 if(plan.next){
  const prior=command.kind==='repeat-poison'?previous?.treatment:undefined;
  next.push({name:'Affliction',sourceId:b.review.definition.id,applicationId:instanceId,affliction:{sourceItemId,occurrence:plan.next,...(sourceTemplate!=='none'?{sourceTemplate}:{}),...(prior?{treatment:prior}:{}),...(previous?.inoculation?{inoculation:previous.inoculation}:{}),...(previous?.stageConditionReductions&&old?.stageGroupId&&plan.next.stageGroupId===old.stageGroupId&&!plan.removeGroup?{stageConditionReductions:previous.stageConditionReductions}:{})}});
 }else if(previous?.inoculation&&b.review.definition.kind==='disease'&&!dead&&(plan.reason==='recovered'||plan.reason==='expired')){
  next.splice(0,next.length,...grantDiseaseInoculation(next,b.review.definition.id,command.nowSeconds));
 }
 requireState(next,command.kind==='expose'?command.recipientId:old!.recipientId);
 const packets=rollAfflictionStageDamage(plan.operations,roll,sourceTemplate);
 if(packets.length||lasting.length){
  if(!damagePort)throw Error('Missing affliction stage damage authority');
  const applied=damagePort({sourceItemId,ownerId:command.kind==='expose'?command.ownerId:old!.ownerId,recipientId:command.kind==='expose'?command.recipientId:old!.recipientId,nowSeconds:command.nowSeconds,traits:b.traits,packets,lasting},next);
  requireState(applied.conditions,command.kind==='expose'?command.recipientId:old!.recipientId);
  return {conditions:applied.conditions,dead:dead||applied.dead,reason:plan.reason};
 }
 return {conditions:next,dead,reason:plan.reason};
}

/** Caller already established a legal exposure and disease immunity.
 * Repeated disease exposures do not worsen an existing infection. The
 * source-bound transaction caller owns the save and interval dice tape. */
export function settlePersistentAfflictionExposure(conditions:readonly ConditionInstance[],sourceItemId:string,command:Extract<AfflictionBoundary,{kind:'expose'}>,degree:SaveDegree,roll:DieRoller,damagePort?:AfflictionDamagePort,sourceTemplate:CreatureTemplate='none'){
 requireState(conditions,command.recipientId);
 const base=publishedAfflictionByItem(sourceItemId),b=base&&effectiveAfflictionSource(base,sourceTemplate);
 if(!b||!['disease','poison'].includes(b.review.definition.kind))throw Error('Unsupported persistent exposure');
 const existing=conditions.find((c):c is Carrier=>isCarrier(c)&&c.affliction.occurrence.lifecycle.definitionId===b.review.definition.id);
 if(existing){
  if(b.review.definition.kind==='disease'||b.review.definition.repeatExposure==='ignored')return {conditions:[...conditions],dead:false,reason:'unchanged' as const};
  const repeat:AfflictionBoundary={kind:'repeat-poison',occurrence:existing.affliction.occurrence,nowSeconds:command.nowSeconds};
  // A later dose changes the existing stage, not the original infection's
  // source, DC, damage or duration authority.
  const original=bind(existing,command.recipientId);
  return settle(conditions,existing.affliction.sourceItemId,original,repeat,planAfflictionStageOperations(original.review,repeat,groupsFor(conditions,existing,original),degree,[],roll),roll,damagePort,existing.affliction.sourceTemplate??'none');
 }
 const plan=planAfflictionStageOperations(b.review,command,[],degree,[],roll);
 return settle(conditions,sourceItemId,b,command,plan,roll,damagePort,sourceTemplate);
}
/** The activity owner independently proves legal targeting, toolkit and full
 * time debit. Store the resolved attempt on the one persistent carrier. */
export function settlePersistentAfflictionTreatment(conditions:readonly ConditionInstance[],recipientId:string,instanceId:string,practitioner:Combatant,work:TreatmentWork,recipient?:Combatant){
 requireState(conditions,recipientId);
 const carrier=conditions.find((c):c is Carrier=>isCarrier(c)&&c.affliction.occurrence.lifecycle.instanceId===instanceId);
 if(!carrier||conditions.some(c=>c.name==='Dead'))return;
 const b=bind(carrier,recipientId),o=carrier.affliction.occurrence;
 const stage=b.review.definition.stages[o.lifecycle.stage-1];
 // A rolled short interval cannot authorize eight hours of treatment.
 if(!stage||work.completedAt>=dueAt(carrier)||b.review.definition.kind==='disease'&&(stage.intervalDie!==undefined||work.startedAt<o.lifecycle.nextSaveAt-stage.intervalSeconds))return;
 const treatment=resolveAfflictionTreatment(treatmentTarget(b,o),practitioner,work,carrier.affliction.treatment?[carrier.affliction.treatment]:[],recipient);
 if(!treatment)return;
 const inoculation=b.review.definition.kind==='disease'&&(treatment.degree==='success'||treatment.degree==='criticalSuccess')&&(effectiveCombatSkillRank(practitioner,'medicine')??0)>=2&&ownsLowLevelSource(practitioner,INOCULATION_SOURCE,1,'Skill')?{practitionerId:practitioner.id,completedAt:treatment.completedAt}:carrier.affliction.inoculation;
 const next=conditions.map(c=>c===carrier?{...carrier,affliction:{...carrier.affliction,treatment,...(inoculation?{inoculation}:{})}}:c);
 requireState(next,recipientId);
 return {conditions:next,treatment};
}
export function persistentPoisonChoices(conditions:readonly ConditionInstance[],recipientId:string,nowSeconds:number|undefined){
 if(!time(nowSeconds)||persistentAfflictionIssue(conditions,recipientId))return [];
 return conditions.filter(isCarrier).flatMap(c=>{
  const b=bind(c,recipientId),o=c.affliction.occurrence;
  if(b.review.definition.kind!=='poison'||o.lifecycle.onsetPending||o.lifecycle.startedAt>nowSeconds||dueAt(c)<=nowSeconds||c.affliction.treatment)return [];
  return [{id:o.lifecycle.instanceId,source:b.review.definition.id,dc:b.dc}];
 });
}
const dueAt=(c:Carrier)=>{const b=bind(c,c.affliction.occurrence.recipientId),s=c.affliction.occurrence.lifecycle,d=b.review.definition;return Math.min(s.nextSaveAt,d.maximumSeconds===undefined?Infinity:s.startedAt+(d.onsetSeconds??0)+d.maximumSeconds);};
type SaveAtBoundary=(input:{sourceItemId:string;sourceLevel:number;conditions:readonly ConditionInstance[];save:'fortitude'|'will';dc:number;traits:readonly string[];originTraits:readonly string[];nowSeconds:number;modifiers:readonly NumericModifier[];affliction:import('./timedConsumableEffects').AfflictionSaveContext;movement:ReturnType<typeof afflictionSaveContext>})=>SaveDegree;
/** Settle each due boundary against the CURRENT conditions, in chronological
 * order. The enclosing campaign or encounter transaction commits the result
 * atomically, including the returned terminal vitality intent. An encounter
 * settles all but what can kill outright, which the campaign's clock owns. */
export function advancePersistentAfflictions(conditions:readonly ConditionInstance[],recipientId:string,nowSeconds:number,save:SaveAtBoundary,roll:DieRoller,kind?:'poison'|'disease'|'in-combat',damagePort?:AfflictionDamagePort,authoritativeParty:readonly AfflictionPartyMember[]=[]){
 requireState(conditions,recipientId);
 if(!time(nowSeconds))throw Error('Invalid affliction campaign clock');
 let next=[...conditions],dead=false,settled=0;
 for(;;){
  const carriers=next.filter(isCarrier).filter(c=>{const d=!kind||bind(c,recipientId).review.definition;return d===true||(kind==='in-combat'?!d.stages.some(s=>s.terminal):d.kind===kind);});
  if(carriers.some(c=>c.affliction.occurrence.lifecycle.startedAt>nowSeconds))throw Error('Reversed affliction campaign clock');
  const carrier=carriers.sort((a,b)=>dueAt(a)-dueAt(b))[0];
  if(!carrier||dead||dueAt(carrier)>nowSeconds)break;
  const b=bind(carrier,recipientId),occurrence=carrier.affliction.occurrence;
  const command:AfflictionBoundary={kind:'advance',occurrence,nowSeconds:dueAt(carrier)};
  const groups=groupsFor(next,carrier,b),needsSave=afflictionBoundaryRequiresSave(b.review,command,groups);
  const modifiers=[...afflictionTreatmentModifiers(treatmentTarget(b,occurrence),carrier.affliction.treatment),...doseSaveModifiers(b)];
  const stage=b.review.definition.stages[occurrence.lifecycle.stage-1];
  const degree=needsSave?save({sourceItemId:carrier.affliction.sourceItemId,conditions:next,save:b.save,dc:b.dc,traits:b.traits,originTraits:b.originTraits,sourceLevel:b.sourceLevel,nowSeconds:command.nowSeconds,modifiers,movement:afflictionSaveContext(b.review),affliction:{kind:'stage',intervalSeconds:stage.intervalSeconds*(stage.intervalDie??1)}}):undefined;
  const plan=planAfflictionStageOperations(b.review,command,groups,afflictionTreatmentDegree(treatmentTarget(b,occurrence),carrier.affliction.treatment,degree),authoritativeParty,roll);
  const result=settle(next,carrier.affliction.sourceItemId,b,command,plan,roll,damagePort,carrier.affliction.sourceTemplate??'none');
  next=result.conditions;dead=result.dead;settled++;
 }
 return {conditions:next,dead,settled};
}
