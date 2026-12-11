import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionInstance,ActionRequest,RandomSource,RuleEvent,ResolutionOutput} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {bindPostResolutionEvent,selectReviewedFollowUp} from './postResolutionEvents';
import {resolveEffectSave,resolveRolledEffectSave} from '../combat/statistics';
import {checkedDie,dieRollerFromRandom} from '../resolution/checks';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {campaignElapsedEvent} from '../../campaigns/campaignElapsedTime';
import {prepareReviewedAfflictionExposure} from './reviewedAfflictionCheckpoint';
import type {ReviewedAfflictionClock} from './reviewedAfflictionTransactions';
import {equalJson,isJson} from '../core/predicates';
import type {ReviewedStrikeRiderAuthority,ReviewedStrikeRiderPart} from './reviewedStrikeRiders';
import {settleReviewedAfflictionStage,validateReviewedAfflictionStageProfile,type ReviewedAfflictionStageProfile} from './reviewedAfflictionStages';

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
 const preflight=resolveEffectSave(recipient,'fortitude',traits,[],authority.originTraits,undefined,{nowSeconds:clock.nowSeconds},{kind:'exposure'});
 if(preflight.issues.length||!Number.isSafeInteger(preflight.total))throw Error('Unresolved native exposure save');
 const roll=dieRollerFromRandom(random),natural=checkedDie(roll,20);
 const check=resolveRolledEffectSave(recipient,'fortitude',natural,profile.save.dc,traits,[],authority.originTraits,{effectClock:{nowSeconds:clock.nowSeconds},affliction:{kind:'exposure'}});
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

/** Independently bound source ownership. The provider supplies complete
 * exact source/weapon/placement authority and ordinary save policy, not a
 * lookup by name, and must reject already infected recipients when required.
 * The existing Strike trait, geometry, payment and specialization gates remain. */
export interface ReviewedAfflictionStrikeOwner {
 readonly profile:ReviewedAfflictionStageProfile;
 readonly binding:ReviewedStrikeExposureBinding;
 readonly clock:ReviewedAfflictionClock;
 readonly owns:(state:readonly Combatant[],actor:Combatant,weapon:WeaponAttack,target:Combatant)=>boolean;
 readonly authorize:StrikeExposureAuthority;
}
const eq=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
function bindAfflictionAuthority(owner:ReviewedAfflictionStrikeOwner,part:boolean):ReviewedStrikeRiderAuthority{
 const {profile,binding,clock,owns,authorize}=owner;
 validateReviewedAfflictionStageProfile(profile);
 if(binding.sourceId!==profile.sourceId||binding.sourceFingerprint!==profile.sourceFingerprint||
    binding.trigger!=='ordinary-strike-hit'||!binding.weaponId.startsWith(binding.parentId+'/item:')||
    !binding.sourceId.startsWith(binding.parentId+'/item:')||!fingerprint(binding.parentFingerprint)||!fingerprint(binding.weaponFingerprint)||
    !campaignElapsedEvent(clock.campaign,clock.active,clock.previousSeconds))throw Error('Invalid affliction Strike owner');
 const supports=(state:readonly Combatant[],actor:Combatant,weapon:WeaponAttack,target:Combatant)=>
   actor.side==='enemy'&&target.side==='pc'&&!weapon.isRanged&&binding.weaponId===binding.parentId+'/item:'+weapon.id&&
   (part?weapon.attackEffects?.includes(binding.effectSlug):weapon.attackEffects?.length===1&&weapon.attackEffects[0]===binding.effectSlug)===true&&owns(state,actor,weapon,target);
 const empty=():ResolutionOutput=>({changes:[],events:[],trace:[]});
 return {
  supports,
  ownsChange:change=>change.type==='affliction.exposure'&&change.source.id===profile.sourceId,
  apply(state,change){
   const d=change.data;
   if(change.source.id!==profile.sourceId||d.sourceFingerprint!==profile.sourceFingerprint||typeof d.applicationKey!=='string'||typeof d.nowSeconds!=='number')
    throw Error('Unbound native exposure mutation');
   const parts=JSON.parse(d.applicationKey);
   if(!Array.isArray(parts)||parts.length!==4||parts[0]!==profile.sourceId||parts[3]!==change.entityId||
      !parts.every(v=>typeof v==='string'&&v.length)||!['success','criticalSuccess','failure','criticalFailure'].includes(String(d.degree)))
    throw Error('Invalid native exposure occurrence');
   const next=settleReviewedAfflictionStage(profile,state,{kind:'expose',originId:parts[2],recipientId:parts[3],instanceId:parts[1],
    nowSeconds:d.nowSeconds,degree:d.degree as import('../effects/afflictions').SaveDegree,...(d.onsetRoll===null?{}:{onsetRoll:Number(d.onsetRoll)})});
   if(!eq(next.application,d.after))throw Error('Native exposure mutation differs from prepared application');
   return next.combatants;
  },
  settle(state,request,history,context){
   if(request.actionId!=='basic:strike'||context.status!=='completed')return empty();
   const origin=context.snapshot.state.find(a=>a.id===request.actorId),target=context.snapshot.state.find(a=>a.id===request.targetIds[0]);
   const weapon=origin?.weapons.find(w=>w.id===request.choices?.weaponId);
   if(!origin||!target||!weapon||!supports(context.snapshot.state,origin,weapon,target))return empty();
   if(context.snapshot.pending)throw Error('Affliction Strike continuation requires independent frozen rider authority');
   const hits=history.events.filter(e=>e.type==='check.after'&&e.data.kind==='attack'&&e.actorId===origin.id&&e.data.weaponId===weapon.id&&e.targetIds.length===1&&e.targetIds[0]===target.id);
   if(hits.length!==1||!hits[0].instance)throw Error('Missing exact native attack result');
   const checks=history.changes.filter(c=>c.type==='strike.check'&&c.entityId===origin.id&&c.data.weaponId===weapon.id&&c.data.targetId===target.id);
   if(checks.length!==1||checks[0].data.degree!==hits[0].data.degree)throw Error('Native attack evidence differs');
   // Defeated recipients need no new application. Existing continuing
   // afflictions are handled by the external eligibility/clock owner.
   if(state.find(a=>a.id===target.id)?.defeated)return empty();
   const prepared=prepareReviewedStrikeExposure(profile,binding,{before:context.snapshot,workingState:[...state],request,
    instance:hits[0].instance,attackEvent:hits[0],recipientId:target.id,runtimeWeaponId:weapon.id,clock,consumed:new Set()},authorize,context.random);
   return prepared?{changes:[prepared.change],events:[prepared.event],trace:[]}:empty();
  }
 };
}

/** Complete single-rider authority, retaining the original strict gate. */
export function bindReviewedAfflictionStrikeOwner(owner:ReviewedAfflictionStrikeOwner):ReviewedStrikeRiderAuthority{return bindAfflictionAuthority(owner,false);}
/** Only for an exhaustive composite; the owner still validates the full weapon. */
export function bindReviewedAfflictionStrikePart(owner:ReviewedAfflictionStrikeOwner):ReviewedStrikeRiderPart{return {effectSlugs:[owner.binding.effectSlug],authority:bindAfflictionAuthority(owner,true)};}
