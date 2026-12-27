import {skillGuidanceBonus} from '../../playerRules';
import {oracleCurseTreatmentModifiers} from '../../oracleClass';
import {CRYSTAL_HEALING,combatToolkitCheck} from '../integration/combatToolkits';
import type {Combatant} from '../../../types/pf2e';
import type {AfflictionDefinition,AfflictionState,SaveDegree} from './afflictions';
import type {NumericModifier} from '../resolution/modifiers';
import {evaluateCheckDegree} from '../resolution/checks';
import {ownsActionSource} from '../exploration/authoredSkillActions';
import {effectiveCombatSkillRank} from '../integration/temporaryMutagenSkills';
import {canAttemptSkillAction} from '../exploration/skillActionAccess';
import {resolveCombatSkillCheck,resolveCombatPerceptionDC} from '../combat/statistics';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {combatActionRestrictions} from '../integration/combatConditionProjection';

export type TreatmentKind='poison'|'disease';
export const treatmentPolicy={poison:{actionId:'basic:treat-poison',actions:1,seconds:0},disease:{actionId:'downtime:treat-disease',actions:0,seconds:28800}} as const;
type Target={definition:AfflictionDefinition;state:AfflictionState;recipientId:string;originId:string;dc:number};
/** Independently authorized completed work. The activity owner must prove
 * held/worn-ready healer's toolkit, lawful targeting and action/time debit;
 * a submitted action or stored receipt is not independent authority. */
export interface TreatmentWork {
 practitionerId:string;startedAt:number;completedAt:number;natural?:number;assuranceTotal?:number;
 /** Actual independently rolled Performance follow-up, only on an eligible critical failure. */
 performerNatural?:number;
 toolkit:{sourceId:string;itemId:string;ownerId:string;bonus:number};
 activityAuthorized:true;
}
export interface AfflictionTreatment {
 kind:TreatmentKind;definitionId:string;instanceId:string;recipientId:string;originId:string;nextSaveAt:number;
 practitionerId:string;startedAt:number;completedAt:number;degree:SaveDegree;total:number;natural?:number;value:-2|0|2|4;
 performerNatural?:number;
 /** Exact treatment-bound benefit; present only after a successful owned treatment. */
 robustRecoveryOwner?:string;
}
const validTime=(n:number)=>Number.isSafeInteger(n)&&n>=0;
const toolkitSources=new Map([['equipment:s1vB3HdXjMigYAnY',0],['equipment:SGkOHFyBbzWdBk8D',1]]);
const robustSource='feats:3ZerjLH8ls3JT6cD';
const successfulTreatment=(degree:SaveDegree)=>degree==='success'||degree==='criticalSuccess';
const robustOwner=(actor:Combatant|undefined)=>!!actor&&actor.side==='pc'&&(effectiveCombatSkillRank(actor,'medicine')??0)>=4&&ownsActionSource(actor,robustSource,2);
export const treatmentValue=(d:SaveDegree,robust=false):AfflictionTreatment['value']=>d==='criticalSuccess'||d==='success'&&robust?4:d==='success'?2:d==='criticalFailure'?-2:0;
export function matchesTreatmentBoundary(t:AfflictionTreatment,target:Target){
 return t.kind===target.definition.kind&&t.definitionId===target.definition.id&&t.instanceId===target.state.instanceId&&
 t.recipientId===target.recipientId&&t.originId===target.originId&&t.nextSaveAt===target.state.nextSaveAt;
}
/** One completed attempt per exact continuing instance/save. A failure is
 * still an attempt. This conservative single attempt is shared by medics. */
export function resolveAfflictionTreatment(target:Target,practitioner:Combatant,work:TreatmentWork,
 previous:readonly AfflictionTreatment[]=[],recipient?:Combatant):AfflictionTreatment|undefined{
 const kind=target.definition.kind;
 if(kind!=='poison'&&kind!=='disease')return;
 const policy=treatmentPolicy[kind],state=target.state;
 // Crystal Healing treats with Occultism, on the word of the crystals the practitioner carries.
 const crystals=work.toolkit.sourceId===CRYSTAL_HEALING,skill=crystals?'occultism' as const:'medicine' as const;
 const carriedKit=practitioner.carriedItems?.find(i=>i.id===work.toolkit.itemId)?.toolkit;
 if(state.definitionId!==target.definition.id||state.onsetPending||!state.instanceId||!target.recipientId||
  !target.originId||!Number.isSafeInteger(target.dc)||target.dc<=0||
  !validTime(state.startedAt)||!validTime(state.nextSaveAt)||!validTime(work.startedAt)||!validTime(work.completedAt)||
  work.startedAt<state.startedAt||work.completedAt<work.startedAt||work.completedAt>=state.nextSaveAt||
  work.completedAt-work.startedAt!==policy.seconds||
  work.activityAuthorized!==true||work.practitionerId!==practitioner.id||practitioner.side!=='pc'||cannotAct(practitioner)||
  hasCondition(practitioner,'Confused')||hasCondition(practitioner,'Fleeing')||
  combatActionRestrictions(practitioner,{id:policy.actionId,traits:['manipulate']}).length||
  !canAttemptSkillAction(practitioner,effectiveCombatSkillRank(practitioner,skill),2)||
  !work.toolkit.itemId||work.toolkit.ownerId!==practitioner.sourceCharacterId||
  (crystals?carriedKit?.kind!=='crystals'||carriedKit.bonus!==work.toolkit.bonus||work.assuranceTotal!==undefined:toolkitSources.get(work.toolkit.sourceId)!==work.toolkit.bonus)||
  previous.some(t=>matchesTreatmentBoundary(t,target)))return;
 const assured=work.assuranceTotal!==undefined;
 if(assured?work.natural!==undefined:!Number.isSafeInteger(work.natural)||work.natural!<1||work.natural!>20)return;
 const scope=kind==='poison'?'treat-poison':'treat-disease';
 // The hour-long Guidance immunity is not an authorization to retain a
 // one-round status bonus through eight hours of disease treatment.
 const patient=recipient?.id===target.recipientId?recipient:practitioner.id===target.recipientId?practitioner:undefined;
 const extras:NumericModifier[]=[...(kind==='poison'?[{source:'guidance',type:'status' as const,value:skillGuidanceBonus(practitioner.conditions)}]:[]),
  ...(!assured&&patient?oracleCurseTreatmentModifiers(patient):[])];
 const mod=resolveCombatSkillCheck(practitioner,skill,[...extras,...(work.toolkit.bonus?[{source:work.toolkit.sourceId,type:'item' as const,value:work.toolkit.bonus}]:[])],'rolled-skill',scope);
 // Only the existing carried toolkit authority can establish a verified
 // native unmodified base. External/opaque work keeps the normal gate.
 const carried=carriedKit;
 const rolledModifier=(carried?.kind==='healing'||carried?.kind==='crystals')&&carried.sourceId===work.toolkit.sourceId&&carried.bonus===work.toolkit.bonus?
   combatToolkitCheck(practitioner,skill,carried,extras,scope):mod.total;
 // Fixed Assurance is independently validated by the activity owner and must
 // equal the actual selected Medicine Assurance result, not a supplied bonus.
 const fixed=assured?resolveSkillAssurance(practitioner,'medicine',target.dc)?.total:undefined;
 if(assured&&(fixed===undefined||fixed!==work.assuranceTotal))return;
 const total=assured?fixed!:work.natural!+rolledModifier;
 if(!Number.isSafeInteger(total)||mod.issues.length)return;
 const initialDegree=evaluateCheckDegree(assured?10:work.natural!,total,target.dc);
 const medicineRank=effectiveCombatSkillRank(practitioner,'medicine')??0,performanceRank=effectiveCombatSkillRank(practitioner,'performance')??0;
 let degree=initialDegree;
 if(work.performerNatural!==undefined){
  if(!patient||crystals||!performerTreatmentEligible(practitioner,initialDegree,medicineRank,performanceRank)||!Number.isSafeInteger(work.performerNatural)||work.performerNatural<1||work.performerNatural>20)return;
  const performance=resolveCombatSkillCheck(practitioner,'performance',[],'rolled-skill','performer-treatment',{traits:patient.traits});
  const dc=resolveCombatPerceptionDC(patient,practitioner.id).dc;
  if(performance.issues.length||!Number.isSafeInteger(performance.total)||!Number.isSafeInteger(dc)||dc<=0)return;
  degree=performerTreatmentDegree(practitioner,initialDegree,medicineRank,performanceRank,()=>({modifier:performance.total,dc}),()=>work.performerNatural!);
 }
 const robustRecoveryOwner=successfulTreatment(degree)?robustOwner(practitioner)?practitioner.id:recipient?.id===target.recipientId&&robustOwner(recipient)?recipient.id:undefined:undefined;
 return {kind,definitionId:target.definition.id,instanceId:state.instanceId,recipientId:target.recipientId,originId:target.originId,
 nextSaveAt:state.nextSaveAt,practitionerId:practitioner.id,startedAt:work.startedAt,completedAt:work.completedAt,
 degree,total,...(assured?{}:{natural:work.natural}),...(work.performerNatural===undefined?{}:{performerNatural:work.performerNatural}),...(robustRecoveryOwner?{robustRecoveryOwner}:{}),value:treatmentValue(degree,!!robustRecoveryOwner)};
}
import {resolveSkillAssurance,performerTreatmentEligible,performerTreatmentDegree} from '../exploration/medicineFeats';
/** Only the identified scheduled save consumes this contribution. It is never
 * a general Fortitude buff or an exposure modifier. The subsequent boundary
 * has a new nextSaveAt, so the same treatment cannot carry forward. */
export function afflictionTreatmentModifiers(target:Target,treatment:AfflictionTreatment|undefined):NumericModifier[]{
 if(!treatment)return [];
 if(!matchesTreatmentBoundary(treatment,target)||!validTime(treatment.startedAt)||!validTime(treatment.completedAt)||
  treatment.completedAt>=target.state.nextSaveAt||treatment.completedAt<treatment.startedAt||
  !['criticalSuccess','success','failure','criticalFailure'].includes(treatment.degree)||
  treatment.performerNatural!==undefined&&(!Number.isSafeInteger(treatment.performerNatural)||treatment.performerNatural<1||treatment.performerNatural>20||!['failure','criticalFailure'].includes(treatment.degree))||
  treatment.robustRecoveryOwner!==undefined&&(!successfulTreatment(treatment.degree)||![treatment.practitionerId,target.recipientId].includes(treatment.robustRecoveryOwner))||
  treatment.value!==treatmentValue(treatment.degree,treatment.robustRecoveryOwner!==undefined))throw Error('Invalid affliction treatment contribution');
 return treatment.value?[{source:treatmentPolicy[treatment.kind].actionId,type:'circumstance',value:treatment.value}]:[];
}

/** The same validated receipt upgrades only its own next scheduled save. */
export function afflictionTreatmentDegree(target:Target,treatment:AfflictionTreatment|undefined,degree:SaveDegree):SaveDegree;
export function afflictionTreatmentDegree(target:Target,treatment:AfflictionTreatment|undefined,degree:SaveDegree|undefined):SaveDegree|undefined;
export function afflictionTreatmentDegree(target:Target,treatment:AfflictionTreatment|undefined,degree:SaveDegree|undefined):SaveDegree|undefined{
 if(treatment)afflictionTreatmentModifiers(target,treatment);
 return degree==='success'&&treatment?.robustRecoveryOwner!==undefined?'criticalSuccess':degree;
}
