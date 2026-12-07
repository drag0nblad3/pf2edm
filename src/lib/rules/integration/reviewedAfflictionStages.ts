// Bridge a reviewed condition-only disease profile to existing stage and
// combat condition owners. The enclosing transaction owns exposure, saves,
// clock authority, source/recipient eligibility and persistent state.
import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import {advanceAffliction,exposeAffliction,type AfflictionDefinition,type AfflictionState,type SaveDegree} from '../effects/afflictions';
import {settleCombatConditionGrants,settleCombatConditionList} from './combatConditionGrants';
import {settleLinkedVitality} from './dyingState';
import {validSpellOutcomeCondition} from './spellSaveOutcomes';

type StageCondition={conditionId:string;name:'Clumsy'|'Enfeebled'|'Stupefied';value:number};
export interface ReviewedAfflictionStageProfile {
 readonly sourceId:string;
 readonly sourceFingerprint:string;
 readonly save:{statistic:'fortitude';dc:number};
 readonly definition:AfflictionDefinition;
 readonly grants:readonly (readonly StageCondition[])[];
}
export interface ReviewedAfflictionApplication {
 readonly originId:string;
 readonly recipientId:string;
 readonly state:AfflictionState;
}
const supported=new Set(['Clumsy','Enfeebled','Stupefied']);
const nonempty=(s:unknown):s is string=>typeof s==='string'&&s.trim().length>0;
const degrees=new Set(['criticalSuccess','success','failure','criticalFailure']);
const effectId=(sourceId:string,stage:number,conditionId:string)=>JSON.stringify([sourceId,stage,conditionId]);
export function stageEffectIds(sourceId:string,stage:number,grants:readonly StageCondition[]):string[]{
 return grants.map(g=>effectId(sourceId,stage,g.conditionId));
}
export function validateReviewedAfflictionStageProfile(profile:ReviewedAfflictionStageProfile):void{
 const {definition,grants}=profile;
 if(!nonempty(profile.sourceId)||! /^[a-f0-9]{64}$/.test(profile.sourceFingerprint)||
    profile.save.statistic!=='fortitude'||!Number.isSafeInteger(profile.save.dc)||profile.save.dc<=0||
    definition.id!==profile.sourceId||definition.kind!=='disease'||definition.virulent!==undefined||
    definition.onsetSeconds!==undefined||definition.maximumSeconds!==undefined||
    !definition.stages.length||definition.stages.length!==grants.length)throw Error('Unsupported reviewed disease profile');
 for(const [i,stage] of definition.stages.entries()){
  const conditions=grants[i];
  if(!Number.isSafeInteger(stage.intervalSeconds)||stage.intervalSeconds<=0||
    new Set(conditions.map(g=>g.conditionId)).size!==conditions.length||
    new Set(conditions.map(g=>g.name)).size!==conditions.length||
    conditions.some(g=>!nonempty(g.conditionId)||!supported.has(g.name)||!validSpellOutcomeCondition({name:g.name,value:g.value}))||
    JSON.stringify(stage.effectIds)!==JSON.stringify(stageEffectIds(profile.sourceId,i+1,conditions)))
   throw Error('Invalid stage-owned condition grants');
 }
}
type Request=
 | {kind:'expose';originId:string;recipientId:string;instanceId:string;nowSeconds:number;degree:SaveDegree}
 | {kind:'advance';application:ReviewedAfflictionApplication;nowSeconds:number;degree?:SaveDegree};
export function settleReviewedAfflictionStage(
 profile:ReviewedAfflictionStageProfile,combatants:readonly Combatant[],request:Request
):{combatants:Combatant[];application:ReviewedAfflictionApplication|null;reason:string}{
 validateReviewedAfflictionStageProfile(profile);
 const originId=request.kind==='expose'?request.originId:request.application.originId;
 const recipientId=request.kind==='expose'?request.recipientId:request.application.recipientId;
 const instanceId=request.kind==='expose'?request.instanceId:request.application.state.instanceId;
 if(![originId,recipientId,instanceId].every(nonempty)||!Number.isSafeInteger(request.nowSeconds)||request.nowSeconds<0||
   request.degree!==undefined&&!degrees.has(request.degree)||
   new Set(combatants.map(a=>a.id)).size!==combatants.length||!combatants.some(a=>a.id===recipientId))
  throw Error('Invalid affliction stage request');
 const applicationId=JSON.stringify(['affliction-stage',profile.sourceId,instanceId,recipientId]);
 const recipient=combatants.find(a=>a.id===recipientId)!;
 const owns=(c:ConditionInstance)=>c.sourceId===originId&&c.applicationId===applicationId;
 const owned=recipient.conditions.filter(owns);
 if(owned.some(c=>!supported.has(c.name))||request.kind==='expose'&&owned.length)throw Error('Stage application identity collision');
 if(request.kind==='advance'){
  const prior=request.application.state;
  if(prior.definitionId!==profile.definition.id||!Number.isSafeInteger(prior.stage)||prior.stage<1||prior.stage>profile.grants.length||
    prior.onsetPending||request.nowSeconds<prior.startedAt||
    owned.some(c=>!profile.grants[prior.stage-1].some(g=>g.name===c.name&&g.value===c.value)))
   throw Error('Mismatched affliction application');
 }
 const transition=request.kind==='expose'?
  exposeAffliction(profile.definition,instanceId,request.nowSeconds,request.degree):
  advanceAffliction(profile.definition,request.application.state,request.nowSeconds,request.degree);
 let next=[...combatants];
 if(transition.removeStageEffects)
  next=settleLinkedVitality(next,recipientId,(actor,peer)=>settleCombatConditionList(actor,actor.conditions.filter(c=>!owns(c)),peer));
 if(transition.applyStage!==undefined){
  const conditions=profile.grants[transition.applyStage-1].map(g=>({name:g.name,value:g.value}));
  next=settleCombatConditionGrants(next,recipientId,conditions,{sourceId:originId,applicationId});
 }
 return {combatants:next,application:transition.state?{originId,recipientId,state:transition.state}:null,reason:transition.reason};
}
