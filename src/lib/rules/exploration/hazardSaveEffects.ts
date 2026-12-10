import type {Combatant,ConditionInstance,DegreeOfSuccess,SaveKey,SceneHazardPlacement} from '../../../types/pf2e';
import {readHazardCheckEvidence} from './hazardChecks';
import {resolveRolledEffectSave} from '../combat/statistics';
import {checkedDie,type DieRoller} from '../resolution/checks';
import {scaleDamage} from '../resolution/damage';
import {rollReviewedFormula,isReviewedAmountFormula} from '../integration/reviewedPrimitiveValues';
import {applyCombatDamage} from '../integration/combatDamage';
import {settleCombatConditionGrants} from '../integration/combatConditionGrants';
import {getConditionValue} from '../combat/conditionState';
import {spellEffectImmunity} from '../integration/spellDisruption';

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
export interface SaveEffectRow{multiplier:0|0.5|1|2;persistent?:{formula:string;type:string};increase?:{name:'Wounded'|'Drained';amount:number|string}}
export interface HazardSaveEffect{
 sourceId:string;spellSourceId?:string;save:SaveKey;dc:number;formula:string;damageType:string;traits:readonly string[];magical:boolean;rows:Readonly<Record<DegreeOfSuccess,SaveEffectRow>>;
}
export interface HazardArea{
 recipients:readonly {actorId:string;coverBonus:0|2|4}[];
 allRecipientsAndResponsesAuthorized:true;
}
export function validHazardArea(state:readonly Combatant[],area:HazardArea){
 return area.allRecipientsAndResponsesAuthorized===true&&new Set(state.map(a=>a.id)).size===state.length&&new Set(area.recipients.map(r=>r.actorId)).size===area.recipients.length&&area.recipients.every(r=>{
  const a=state.find(c=>c.id===r.actorId);
  return !!a&&!a.defeated&&!a.regenerationState&&!a.masterCombatantId&&!a.companionKind&&!state.some(c=>c.masterCombatantId===a.id&&c.companionKind==='eidolon')&&[0,2,4].includes(r.coverBonus);
 });
}
/** Shared native saves, damage and condition grants; outcomes need not use
 * basic-save multipliers. Geometry, response windows and commit belong to
 * the caller. All recipients are validated before any dice are consumed. */
export function resolveHazardSaveEffect(d:HazardSaveEffect,state:readonly Combatant[],area:HazardArea,applicationId:string,roll:DieRoller){
 if(!applicationId||!d.sourceId||!validHazardArea(state,area)||!Number.isSafeInteger(d.dc)||d.dc<=0||!isReviewedAmountFormula(d.formula)||
    Object.values(d.rows).some(r=>![0,.5,1,2].includes(r.multiplier)||r.persistent&&!isReviewedAmountFormula(r.persistent.formula)||r.increase&&(typeof r.increase.amount==='string'?!isReviewedAmountFormula(r.increase.amount):!Number.isSafeInteger(r.increase.amount)||r.increase.amount<=0)))return;
 const base=area.recipients.length?rollReviewedFormula(d.formula,roll):0;
 let actors=structuredClone([...state]);
 const outcomes:{actorId:string;degree:DegreeOfSuccess|'immune';amount:number;hpLost:number}[]=[];
 for(const row of area.recipients){
  const target=actors.find(a=>a.id===row.actorId)!;
  if(spellEffectImmunity(target,{id:d.spellSourceId??d.sourceId,publishedSpellSourceId:d.spellSourceId,traits:[...d.traits],isSpellAttack:false}).length){outcomes.push({actorId:target.id,degree:'immune',amount:0,hpLost:0});continue;}
  const check=resolveRolledEffectSave(target,d.save,checkedDie(roll,20),d.dc,[...d.traits,'trap'],d.save==='reflex'&&row.coverBonus?[{source:'Area cover',type:'circumstance',value:row.coverBonus}]:[]);
  const rule=d.rows[check.degree],amount=scaleDamage(base,rule.multiplier);
  // A zero-damage outcome must never trigger weakness or damage reactions.
  if(amount===0&&!rule.persistent&&!rule.increase){outcomes.push({actorId:target.id,degree:check.degree,amount:0,hpLost:0});continue;}
  const result=applyCombatDamage(actors,{targetId:target.id,rawDamage:amount,damageType:d.damageType,isCrit:check.degree==='criticalFailure',extra:{magical:d.magical,spell:!!d.spellSourceId,damageSource:{magical:d.magical,ghostTouch:false}}},target.id,roll);
  actors=result.state;
  const after=actors.find(a=>a.id===target.id)!,grants:ConditionInstance[]=[];
  if(rule.persistent)grants.push({name:'Persistent Damage',damageFormula:rule.persistent.formula,damageType:rule.persistent.type});
  if(rule.increase){const delta=typeof rule.increase.amount==='number'?rule.increase.amount:rollReviewedFormula(rule.increase.amount,roll);grants.push({name:rule.increase.name,value:getConditionValue(after,rule.increase.name)+delta});}
  actors=settleCombatConditionGrants(actors,target.id,grants,{sourceId:d.sourceId,applicationId});
  outcomes.push({actorId:target.id,degree:check.degree,amount:result.damage,hpLost:Math.max(0,target.currentHp-actors.find(a=>a.id===target.id)!.currentHp)});
 }
 return {state:actors,base,outcomes};
}
