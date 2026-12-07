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
 /** A reviewed single-die onset; the authoritative exposure caller supplies
  * the actual rolled face. The bridge never rolls or guesses a duration. */
 readonly rolledOnset?:{dieSides:number;unitSeconds:number};
 readonly grants:readonly (readonly StageCondition[])[];
}
export interface ReviewedAfflictionApplication {
 readonly originId:string;
 readonly recipientId:string;
 readonly state:AfflictionState;
 readonly onsetRoll?:number;
}
const validOnset=(v:{dieSides:number;unitSeconds:number})=>[4,6,8,10,12,20].includes(v.dieSides)&&[60,3600,86400,604800].includes(v.unitSeconds);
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
    definition.id!==profile.sourceId||definition.kind!=='disease'||definition.virulent!==undefined&&typeof definition.virulent!=='boolean'||
    definition.onsetSeconds!==undefined&&(!Number.isSafeInteger(definition.onsetSeconds)||definition.onsetSeconds<=0)||
    profile.rolledOnset!==undefined&&(!validOnset(profile.rolledOnset)||definition.onsetSeconds!==undefined)||definition.maximumSeconds!==undefined||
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
 | {kind:'expose';originId:string;recipientId:string;instanceId:string;nowSeconds:number;degree:SaveDegree;onsetRoll?:number}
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
    typeof prior.onsetPending!=='boolean'||!Number.isSafeInteger(prior.startedAt)||prior.startedAt<0||!Number.isSafeInteger(prior.nextSaveAt)||prior.nextSaveAt<=prior.startedAt||
    ![0,1].includes(prior.consecutiveSuccesses)||!profile.definition.virulent&&prior.consecutiveSuccesses!==0||request.nowSeconds<prior.startedAt||prior.onsetPending&&owned.length>0||
    owned.some(c=>!profile.grants[prior.stage-1].some(g=>g.name===c.name&&g.value===c.value)))
   throw Error('Mismatched affliction application');
 }
 const onsetRoll=request.kind==='expose'?request.onsetRoll:request.application.onsetRoll;
 const rolled=profile.rolledOnset;
 const resisted=request.kind==='expose'&&(request.degree==='success'||request.degree==='criticalSuccess');
 if(rolled){
  if(resisted?onsetRoll!==undefined:typeof onsetRoll!=='number'||!Number.isSafeInteger(onsetRoll)||onsetRoll<1||onsetRoll>rolled.dieSides)
   throw Error('Missing or invalid authoritative onset roll');
 }else if(onsetRoll!==undefined)throw Error('Unexpected onset roll');
 const definition:AfflictionDefinition=rolled&&!resisted?{...profile.definition,onsetSeconds:onsetRoll!*rolled.unitSeconds}:profile.definition;
 if(request.kind==='advance'){
  const prior=request.application.state,onset=definition.onsetSeconds??0;
  if(prior.onsetPending&&(onset<=0||prior.nextSaveAt!==prior.startedAt+onset||prior.stage>2||prior.consecutiveSuccesses!==0||request.degree!==undefined)||
    !prior.onsetPending&&(prior.nextSaveAt<=prior.startedAt+onset||request.nowSeconds<prior.nextSaveAt&&request.degree!==undefined))
   throw Error('Mismatched onset or save timing');
 }
 const transition=request.kind==='expose'?
  exposeAffliction(definition,instanceId,request.nowSeconds,request.degree):
  advanceAffliction(definition,request.application.state,request.nowSeconds,request.degree);
 let next=[...combatants];
 if(transition.removeStageEffects)
  next=settleLinkedVitality(next,recipientId,(actor,peer)=>settleCombatConditionList(actor,actor.conditions.filter(c=>!owns(c)),peer));
 if(transition.applyStage!==undefined){
  const conditions=profile.grants[transition.applyStage-1].map(g=>({name:g.name,value:g.value}));
  next=settleCombatConditionGrants(next,recipientId,conditions,{sourceId:originId,applicationId});
 }
 return {combatants:next,application:transition.state?{originId,recipientId,state:transition.state,...(onsetRoll!==undefined?{onsetRoll}:{})}:null,reason:transition.reason};
}
