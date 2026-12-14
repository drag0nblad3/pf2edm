import type {SceneHazardPlacement} from '../../../types/pf2e';
import {readHazardCheckEvidence,resolveHazardCheck,type HazardCheckActor} from './hazardChecks';
import type {DegreeAdjustment} from '../resolution/checks';
import type {DieRoller} from '../resolution/checks';
import {validRearmCooldown,type RearmCooldown} from '../effects/rearmLifecycle';

type Evidence=NonNullable<ReturnType<typeof readHazardCheckEvidence>>;
export type SimpleHazardBinding={
 sourceId:string;
 /** Reviewed exact source action and strike, not a name/prose search. */
 triggerItemId:string;strikeItemId:string;triggerDescription:string;disableClause:string;
};
type SourceShape={id?:unknown;type?:unknown;system?:{details?:{isComplex?:unknown;reset?:unknown;routine?:unknown}};items?:Array<{id?:unknown;type?:unknown;system?:{actionType?:{value?:unknown};description?:{value?:unknown};bonus?:{value?:unknown};damageRolls?:Record<string,{damage?:unknown;damageType?:unknown}>;traits?:{value?:unknown};rules?:unknown;attackEffects?:{value?:unknown;custom?:unknown}}}>};
export type BoundSimpleHazard={placementId:string;sourceId:string;detection:NonNullable<Evidence['initialDetection']>;disable:Evidence['disable'][number];strike:{sourceId:string;triggerId:string;bonus:number;formula:string;damageType:string}};
const isId=(id:unknown):id is string=>typeof id==='string'&&id.length>0&&id.length<=256;
const finiteInt=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v);
/** A deliberately narrow composition admission: one reaction, one unadorned
 * Strike, one disable check, no reset or routine. Anything else remains
 * unsupported. The explicit reviewed binding pins the source prose. */
export function bindSimpleStrikeHazard(placement:SceneHazardPlacement,record:unknown,binding:SimpleHazardBinding):BoundSimpleHazard|undefined{
 if(!record||typeof record!=='object'||placement.complex||!isId(placement.id)||placement.sourceId!==binding.sourceId)return;
 const raw=record as SourceShape;
 const evidence=readHazardCheckEvidence(record,binding.sourceId);
 if(!evidence?.initialDetection||evidence.additionalDetection.length||evidence.disable.length!==1||
  evidence.rawDisable!==binding.disableClause||raw.system?.details?.isComplex!==false||
  raw.system.details.reset!==''||raw.system.details.routine!==''||raw.items?.length!==2)return;
 const trigger=raw.items.find(i=>i.id===binding.triggerItemId&&i.type==='action');
 const weapon=raw.items.find(i=>i.id===binding.strikeItemId&&i.type==='melee');
 if(!trigger||!weapon||trigger.system?.actionType?.value!=='reaction'||
  trigger.system.description?.value!==binding.triggerDescription||
  !Array.isArray(trigger.system.rules)||trigger.system.rules.length||
  JSON.stringify(trigger.system.traits?.value)!=='["attack"]'||
  !Array.isArray(weapon.system?.rules)||weapon.system.rules.length||
  !Array.isArray(weapon.system.traits?.value)||weapon.system.traits.value.length||
  JSON.stringify(weapon.system.attackEffects?.value)!=='[]'||weapon.system.attackEffects?.custom!=='')return;
 const bonus=weapon.system.bonus?.value,rolls=Object.values(weapon.system.damageRolls??{});
 if(!finiteInt(bonus)||rolls.length!==1)return;
 const {damage:formula,damageType}=rolls[0];
 if(typeof formula!=='string'||!/^[1-9]\d*d[1-9]\d*(?:\+[0-9]+)?$/.test(formula)||
  !['bludgeoning','piercing','slashing'].includes(String(damageType)))return;
 return {placementId:placement.id,sourceId:binding.sourceId,detection:evidence.initialDetection,disable:evidence.disable[0],
  strike:{sourceId:binding.strikeItemId,triggerId:binding.triggerItemId,bonus,formula,damageType:String(damageType)}};
}
type Identity={placementId:string;sourceId:string};
export type SimpleHazardState=Identity&(
 {phase:'hidden'|'discovered'|'disabled'}|
 ({phase:'cooldown'}&RearmCooldown)|
 {phase:'trigger-pending';targetId:string;transactionId:string;failedThieveryDisable?:true}|
 {phase:'spent';targetId:string;transactionId:string}
);
export type HazardTransition={state:SimpleHazardState;check?:NonNullable<ReturnType<typeof resolveHazardCheck>>};
const matches=(state:SimpleHazardState,hazard:Identity)=>state.placementId===hazard.placementId&&state.sourceId===hazard.sourceId;
export function initialSimpleHazardState(hazard:Identity):SimpleHazardState{
 return {placementId:hazard.placementId,sourceId:hazard.sourceId,phase:'hidden'};
}
export function detectSimpleHazard(hazard:Pick<BoundSimpleHazard,'placementId'|'sourceId'|'detection'>,state:SimpleHazardState,actor:HazardCheckActor,eligible:boolean,roll:DieRoller,degreeAdjustments:readonly DegreeAdjustment[]=[]):HazardTransition|undefined{
 if(!matches(state,hazard)||state.phase!=='hidden')return;
 const check=resolveHazardCheck(hazard.detection,actor,eligible,roll,degreeAdjustments);if(!check)return;
 return {state:check.degree==='success'||check.degree==='criticalSuccess'?{...state,phase:'discovered'}:state,check};
}
/** The native owner must establish tile entry or a critical disable failure.
 * This reserves the one-use trigger BEFORE any effect roll. The pending
 * transaction identity is retained across serialization; only the effect
 * owner can settle it, never a fresh click or a second check. */
export function reserveSimpleHazardTrigger(hazard:Identity,state:SimpleHazardState,targetId:string,transactionId:string,eligible:boolean):Extract<SimpleHazardState,{phase:'trigger-pending'}>|undefined{
 if(!matches(state,hazard)||!['hidden','discovered'].includes(state.phase)||!eligible||!isId(targetId)||!isId(transactionId))return;
 return {placementId:hazard.placementId,sourceId:hazard.sourceId,phase:'trigger-pending',targetId,transactionId};
}
export function disableSimpleHazard(hazard:Pick<BoundSimpleHazard,'placementId'|'sourceId'|'disable'>,state:SimpleHazardState,actor:HazardCheckActor,eligible:boolean,transactionId:string,roll:DieRoller):HazardTransition|undefined{
 if(!matches(state,hazard)||state.phase!=='discovered'||!isId(transactionId))return;
 const check=resolveHazardCheck(hazard.disable,actor,eligible,roll);if(!check)return;
 const next=check.degree==='success'||check.degree==='criticalSuccess'?{...state,phase:'disabled' as const}:
  check.degree==='criticalFailure'?{...reserveSimpleHazardTrigger(hazard,state,actor.id,transactionId,true)!,...(actor.statistic==='thievery'?{failedThieveryDisable:true as const}:{})}:state;
 return {state:next,check};
}
/** DTO validation for a future session checkpoint owner; old saves have
 * no hazard state. Unknown/malformed values fail closed, not rearm. */
export function restoreSimpleHazardState(hazard:Identity,value:unknown):SimpleHazardState|undefined{
 if(!value||typeof value!=='object')return;
 const v=value as Record<string,unknown>;
 if(v.placementId!==hazard.placementId||v.sourceId!==hazard.sourceId)return;
 const identity={placementId:hazard.placementId,sourceId:hazard.sourceId};
 if(v.phase==='hidden'||v.phase==='discovered'||v.phase==='disabled')return {...identity,phase:v.phase};
 if(v.phase==='cooldown'&&typeof v.endedAtSeconds==='number'&&typeof v.readyAtSeconds==='number'&&validRearmCooldown({endedAtSeconds:v.endedAtSeconds,readyAtSeconds:v.readyAtSeconds}))
  return {...identity,phase:'cooldown',endedAtSeconds:v.endedAtSeconds,readyAtSeconds:v.readyAtSeconds};
 if((v.phase==='trigger-pending'||v.phase==='spent')&&isId(v.targetId)&&isId(v.transactionId)){
  if(v.failedThieveryDisable!==undefined&&(v.phase!=='trigger-pending'||v.failedThieveryDisable!==true))return;
  return v.phase==='trigger-pending'?{...identity,phase:v.phase,targetId:v.targetId,transactionId:v.transactionId,...(v.failedThieveryDisable===true?{failedThieveryDisable:true as const}:{})}:{...identity,phase:v.phase,targetId:v.targetId,transactionId:v.transactionId};
 }
}
