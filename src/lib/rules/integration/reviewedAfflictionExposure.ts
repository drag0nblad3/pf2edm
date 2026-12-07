import type {Combatant} from '../../../types/pf2e';
import type {ActionInstance,ActionRequest,RandomSource,RuleEvent} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {bindPostResolutionEvent,selectReviewedFollowUp} from './postResolutionEvents';
import {resolveEffectSave,resolveRolledEffectSave} from '../combat/statistics';
import {checkedDie,dieRollerFromRandom} from '../resolution/checks';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {campaignElapsedEvent} from '../../campaigns/campaignElapsedTime';
import {prepareReviewedAfflictionExposure} from './reviewedAfflictionCheckpoint';
import type {ReviewedAfflictionClock} from './reviewedAfflictionTransactions';
import {validateReviewedAfflictionStageProfile,type ReviewedAfflictionStageProfile} from './reviewedAfflictionStages';

/** Materialized from reviewed exact source/weapon links. No runtime name match. */
export interface ReviewedStrikeExposureBinding{
 sourceId:string;sourceFingerprint:string;parentId:string;parentFingerprint:string;
 weaponId:string;weaponFingerprint:string;trigger:'ordinary-strike-hit';effectSlug:string;
}
export interface ReviewedStrikeExposureInput{
 before:RuleSnapshot<Combatant[]>;workingState:Combatant[];request:ActionRequest;instance:ActionInstance;
 attackEvent:RuleEvent;recipientId:string;runtimeWeaponId:string;clock:ReviewedAfflictionClock;
 consumed:ReadonlySet<string>;
}
/** The native parent owns exact source/weapon instance acquisition, ordinary
 * save preflight and duplicate-disease/re-exposure eligibility. No fallback
 * to matching names or automatically accepting a generated candidate. */
export type StrikeExposureAuthority=(binding:ReviewedStrikeExposureBinding,input:ReviewedStrikeExposureInput)=>
 {ordinaryRollAuthorized:true;originTraits:readonly string[]}|undefined;
const fingerprint=(s:string)=>/^[a-f0-9]{64}$/.test(s);
/** Prepare a single private hit rider using existing post-resolution event
 * selection, native save and stage settlement. The caller must append the
 * marker and event to the same parent transaction and consume the key once. */
export function prepareReviewedStrikeExposure(profile:ReviewedAfflictionStageProfile,binding:ReviewedStrikeExposureBinding,
 input:ReviewedStrikeExposureInput,authorize:StrikeExposureAuthority,random:RandomSource){
 validateReviewedAfflictionStageProfile(profile);
 const {before,workingState,request,instance,attackEvent,recipientId,runtimeWeaponId}=input;
 if(binding.sourceId!==profile.sourceId||binding.sourceFingerprint!==profile.sourceFingerprint||binding.trigger!=='ordinary-strike-hit'||
   !binding.sourceId.startsWith(binding.parentId+'/item:')||!binding.weaponId.startsWith(binding.parentId+'/item:')||
   !fingerprint(binding.parentFingerprint)||!fingerprint(binding.weaponFingerprint)||!binding.effectSlug||before.pending||
   request.id!==instance.rootId||request.actorId!==instance.actorId||request.actionId!==instance.actionId||
   request.targetIds.length!==1||request.targetIds[0]!==recipientId||attackEvent.data.weaponId!==runtimeWeaponId||
   new Set(workingState.map(a=>a.id)).size!==workingState.length)throw Error('Unbound affliction Strike exposure');
 const scope=bindPostResolutionEvent(attackEvent,{instance,recipientId,kind:'attack-result'});
 if(!scope||instance.mode!=='ordinary')throw Error('Unbound affliction attack result');
 const key=selectReviewedFollowUp(scope,{sourceId:binding.sourceId,occurrenceId:binding.weaponId,ownerId:instance.actorId,
  ownerRole:'origin',actionId:request.actionId,allowedModes:['ordinary'],trigger:{kind:'attack-result',degrees:['success','criticalSuccess']}},input.consumed);
 if(!key)return null;
 const origin=workingState.find(a=>a.id===instance.actorId),recipient=workingState.find(a=>a.id===recipientId);
 if(!origin||origin.defeated||!origin.weapons.some(w=>w.id===runtimeWeaponId)||!recipient||recipient.defeated)throw Error('Missing exposure actor or weapon');
 const clock=campaignElapsedEvent(input.clock.campaign,input.clock.active,input.clock.previousSeconds);
 if(!clock)throw Error('Missing exposure clock');
 const authority=authorize(binding,input);
 if(!authority||authority.ordinaryRollAuthorized!==true||!Array.isArray(authority.originTraits))throw Error('Missing native exposure authority');
 if(explicitEffectTraitImmunities(recipient,['disease']).length)return null;
 const traits=['disease',...(profile.definition.virulent?['virulent']:[])];
 if(!Number.isSafeInteger(recipient.saves?.fortitude))throw Error('Missing native Fortitude statistic');
 const preflight=resolveEffectSave(recipient,'fortitude',traits,[],authority.originTraits);
 if(preflight.issues.length||!Number.isSafeInteger(preflight.total))throw Error('Unresolved native exposure save');
 const roll=dieRollerFromRandom(random),natural=checkedDie(roll,20);
 const check=resolveRolledEffectSave(recipient,'fortitude',natural,profile.save.dc,traits,[],authority.originTraits);
 if(check.issues.length||!Number.isSafeInteger(check.rollTotal))throw Error('Unresolved native exposure outcome');
 const resisted=check.degree==='success'||check.degree==='criticalSuccess';
 const onsetRoll=profile.rolledOnset&&!resisted?checkedDie(roll,profile.rolledOnset.dieSides):undefined;
 const evidence={request,before,workingState,trigger:attackEvent,originId:origin.id,recipientId,instanceId:key,nowSeconds:clock.nowSeconds,
  degree:check.degree,...(onsetRoll===undefined?{}:{onsetRoll})};
 const prepared=prepareReviewedAfflictionExposure(profile,evidence);
 const event:RuleEvent={id:key+':save',transactionId:request.id,type:'check.degree',actorId:origin.id,actionId:request.actionId,
  targetIds:[recipientId],parentEventId:attackEvent.id,instance,data:{subjectId:recipientId,statistic:'fortitude',natural,total:check.rollTotal,dc:profile.save.dc,degree:check.degree,sourceId:profile.sourceId}};
 return {...prepared,key,event,evidence};
}
