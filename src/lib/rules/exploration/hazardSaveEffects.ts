import {classFeatSpatialSaveModifiers} from '../combat/classFeatPassives';
import {checkCreatureLine} from '../combat/visibility';
import type {GridTile} from '../../../types/pf2e';
import {classFeatHazardDefense} from '../combat/classFeatPassives';
import {waryDisarmamentModifiers,premonitionOfAvoidance} from './hazardDefenseFeats';
import type {NumericModifier} from '../resolution/modifiers';
import archive from '../../../data/compendium/source-databases/hazards-001.json';
import type {Combatant,ConditionInstance,DegreeOfSuccess,SaveKey,SceneHazardPlacement} from '../../../types/pf2e';
import {readHazardCheckEvidence} from './hazardChecks';
import {resolveRolledEffectSave} from '../combat/statistics';
import {checkedDie,type DieRoller} from '../resolution/checks';
import {avoidsSaveDamage,scaleDamage} from '../resolution/damage';
import {movementSaveContext} from '../integration/deadweightMutagenRules';
import {rollReviewedFormula,isReviewedAmountFormula} from '../integration/reviewedPrimitiveValues';
import {settleSaveOutcome} from '../integration/saveOutcomeSettlement';
import {spellEffectImmunity} from '../integration/spellDisruption';
import {bindEnvironmentalSaveProfile} from '../integration/environmentalSaveBinding';
import type {EnvironmentalConditionGrant} from '../integration/environmentalSaveCompilation';
import {bindDurationTemplate} from '../effects/durationBinding';

export interface PublishedHazardBinding{
 sourceId:string;triggerId:string;triggerDescription:string;routine:string;disableClause:string;reset:string;complex:boolean;
}
export function bindPublishedHazard(p:SceneHazardPlacement,record:unknown,b:PublishedHazardBinding){
 if(!record||typeof record!=='object'||p.sourceId!==b.sourceId||p.complex!==b.complex)return;
 const s=record as {system?:{details?:{routine?:unknown;reset?:unknown;isComplex?:unknown};attributes?:{stealth?:{value?:unknown}}};items?:{id?:unknown;type?:unknown;system?:{description?:{value?:unknown};actionType?:{value?:unknown};rules?:unknown}}[]};
 const e=readHazardCheckEvidence(record,b.sourceId),d=s.system?.details,t=s.items?.[0],initiative=s.system?.attributes?.stealth?.value;
 if(!e?.initialDetection||e.rawDisable!==b.disableClause||d?.routine!==b.routine||d.reset!==b.reset||d.isComplex!==b.complex||
    s.items?.length!==1||t?.id!==b.triggerId||t.type!=='action'||t.system?.actionType?.value!=='reaction'||t.system.description?.value!==b.triggerDescription||
    !Array.isArray(t.system.rules)||t.system.rules.length||typeof initiative!=='number'||!Number.isSafeInteger(initiative))return;
 return {placementId:p.id,sourceId:p.sourceId,level:p.level,initiative,evidence:e,triggerId:b.triggerId};
}
export type BoundPublishedHazard=NonNullable<ReturnType<typeof bindPublishedHazard>>;
export interface SaveEffectRow{multiplier:0|0.5|1|2;persistent?:{formula:string;type:string};increase?:{name:'Wounded'|'Drained';amount:number|string};prone?:true;conditions?:readonly EnvironmentalConditionGrant[]}
export interface HazardSaveEffect{
 sourceId:string;spellSourceId?:string;
 /** Traits of an authored hazard that isn't in the published archive. */
 originTraits?:readonly string[];save:SaveKey;dc:number;formula:string;damageType:string;traits:readonly string[];magical:boolean;extraPackets?:readonly {formula:string;type:string}[];rows:Readonly<Record<DegreeOfSuccess,SaveEffectRow>>;
}
export type HazardSaveReaction='premonition-of-avoidance';
export interface HazardArea{
 recipients:readonly {actorId:string;coverBonus:0|2|4}[];
 allRecipientsAndResponsesAuthorized:true;
 /** Only a spatial owner can establish a true geometric area and adjacency. */
 spatialAreaTiles?:Map<string,GridTile>;
 /** Asks the recipient's player, just before their save, whether to spend a
  * hazard-save reaction. Absent: the reaction is never used. */
 chooseReaction?:(actorId:string,reaction:HazardSaveReaction)=>boolean;
 /** Authoritative game clock for elapsed grants and active save defenses. */
 nowSeconds?:number;
}
export function validHazardArea(state:readonly Combatant[],area:HazardArea){
 return (area.nowSeconds===undefined||Number.isSafeInteger(area.nowSeconds)&&area.nowSeconds>=0)&&area.allRecipientsAndResponsesAuthorized===true&&new Set(state.map(a=>a.id)).size===state.length&&new Set(area.recipients.map(r=>r.actorId)).size===area.recipients.length&&area.recipients.every(r=>{
  const a=state.find(c=>c.id===r.actorId);
  return !!a&&!a.defeated&&!a.regenerationState&&!a.masterCombatantId&&!a.companionKind&&!state.some(c=>c.masterCombatantId===a.id&&c.companionKind==='eidolon')&&[0,2,4].includes(r.coverBonus);
 });
}
/** Shared native saves, damage and condition grants; outcomes need not use
 * basic-save multipliers. Geometry, response windows and commit belong to
 * the caller. All recipients are validated before any dice are consumed. */
export function resolveHazardSaveEffect(review:HazardSaveEffect,state:readonly Combatant[],area:HazardArea,applicationId:string,roll:DieRoller,failedDisableActorId?:string){
 // Source/trigger admission and transaction ownership remain with the
 // existing hazard caller. Bind the compiler's normalized group before
 // any dice or mutation, then use the same atomic native settlement.
 const d=bindEnvironmentalSaveProfile(review);
 if(!d||!applicationId||!d.sourceId||!validHazardArea(state,area)||!Number.isSafeInteger(d.dc)||d.dc<=0||!isReviewedAmountFormula(d.formula)||
    Object.values(d.rows).some(r=>![0,.5,1,2].includes(r.multiplier)||r.persistent&&!isReviewedAmountFormula(r.persistent.formula)||r.increase&&(typeof r.increase.amount==='string'?!isReviewedAmountFormula(r.increase.amount):!Number.isSafeInteger(r.increase.amount)||r.increase.amount<=0)))return;
 const timed=Object.values(d.rows).flatMap(row=>row.conditions??[]).filter(g=>g.name==='Fleeing');
 if(timed.length&&(typeof area.nowSeconds!=='number'||!Number.isSafeInteger(area.nowSeconds)||area.nowSeconds<0||timed.some(g=>!Number.isSafeInteger(area.nowSeconds!+g.durationRounds*6))))return;
 const damaging=Object.values(d.rows).some(row=>row.multiplier>0||!!row.persistent);
 // The bound outcome rows are the pre-roll authority for condition-specific
 // defenses. Supply the same context as spell and creature ability saves.
 const movement=movementSaveContext(Object.fromEntries(Object.entries(d.rows).map(([degree,row])=>[degree,{conditions:[
  ...(row.prone?[{name:'Prone'}]:[]),...(row.conditions??[]),...(row.increase?[{name:row.increase.name}]:[]),...(row.persistent?[{name:'Persistent Damage'}]:[])
 ]}])));
 const originTraits=archive.records[d.sourceId as keyof typeof archive.records]?.system.traits.value as readonly string[]|undefined??review.originTraits;
 const rolled=[{formula:d.formula,type:d.damageType},...(d.extraPackets??[])].map(p=>({type:p.type,amount:area.recipients.length?rollReviewedFormula(p.formula,roll):0}));
 const base=rolled.reduce((sum,p)=>sum+p.amount,0);
 let actors=structuredClone([...state]);
 const outcomes:{actorId:string;degree:DegreeOfSuccess|'immune';amount:number;hpLost:number;reaction?:'premonition-of-avoidance'}[]=[];
 for(const row of area.recipients){
  const target=actors.find(a=>a.id===row.actorId)!;
  if(spellEffectImmunity(target,{id:d.spellSourceId??d.sourceId,publishedSpellSourceId:d.spellSourceId,traits:[...d.traits],isSpellAttack:false}).length){outcomes.push({actorId:target.id,degree:'immune',amount:0,hpLost:0});continue;}
  const modifiers:NumericModifier[]=d.save==='reflex'&&row.coverBonus?[{source:'Area cover',type:'circumstance',value:row.coverBonus}]:[];
  // Wary Disarmament: only the actual failed disabler, on this immediate
  // hazard response. Ordinary entry and later routine effects omit the ID.
  if(area.spatialAreaTiles)modifiers.push(...classFeatSpatialSaveModifiers(actors,target,d.save,d.traits,true,(a,b)=>!checkCreatureLine(a,b,area.spatialAreaTiles!).blocked));
  modifiers.push(...waryDisarmamentModifiers(target,failedDisableActorId),...classFeatHazardDefense(target));
  // Premonition of Avoidance spends the reaction before the die is rolled.
  const offered=premonitionOfAvoidance(target);
  const premonition=offered&&area.chooseReaction?.(target.id,'premonition-of-avoidance')===true?offered:undefined;
  if(premonition){modifiers.push(premonition);target.reactionAvailable=false;}
  const check=resolveRolledEffectSave(target,d.save,checkedDie(roll,20),d.dc,[...new Set([...d.traits,...(originTraits?.includes('trap')?['trap']:[])])],modifiers,originTraits,{damaging,magical:d.magical,movement,effectClock:{nowSeconds:area.nowSeconds}});
  const rule=d.rows[check.degree],packets=avoidsSaveDamage(target,d.save,check.degree)?[]:rolled.map(p=>({...p,amount:scaleDamage(p.amount,rule.multiplier)})).filter(p=>p.amount>0);
  const conditions:ConditionInstance[]=rule.persistent?[{name:'Persistent Damage',damageFormula:rule.persistent.formula,damageType:rule.persistent.type}]:[];
  if(rule.prone)conditions.push({name:'Prone'});
  for(const grant of rule.conditions??[]){
   if(grant.name==='Frightened')conditions.push({name:grant.name,value:grant.value});
   else{
    const duration=bindDurationTemplate({kind:'elapsed',seconds:grant.durationRounds*6},{originId:d.sourceId,recipientId:target.id,clock:{kind:'elapsed',nowSeconds:area.nowSeconds!}});
    if(duration.kind!=='elapsed')throw Error('Unexpected environmental condition lifetime');
    conditions.push({name:grant.name,expiresAtSeconds:duration.expiresAtSeconds});
   }
  }
  const conditionIncreases=rule.increase?[{name:rule.increase.name,amount:typeof rule.increase.amount==='number'?rule.increase.amount:rollReviewedFormula(rule.increase.amount,roll)}]:[];
  const result=settleSaveOutcome(actors,{packets,conditions,persistent:[],conditionIncreases},{
    originKind:'environment',originId:d.sourceId,applicationId,targetId:target.id,turnOwnerId:target.id,nowSeconds:area.nowSeconds,
    fallbackDamageType:d.damageType,criticalDamage:check.degree==='criticalFailure',magical:d.magical,spell:!!d.spellSourceId,
    damageSource:{magical:d.magical,ghostTouch:false,directEffectTraits:d.traits}},roll);
  actors=result.state;
  outcomes.push({actorId:target.id,degree:check.degree,amount:result.damage,hpLost:Math.max(0,target.currentHp-actors.find(a=>a.id===target.id)!.currentHp),...(premonition?{reaction:'premonition-of-avoidance' as const}:{})});
 }
 return {state:actors,base,outcomes};
}
