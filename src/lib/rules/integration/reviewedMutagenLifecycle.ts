import {reviewedMutagen} from './reviewedMutagenProfiles';
export {reviewedMutagens,reviewedMutagen} from './reviewedMutagenProfiles';
import {validEnergyGrant} from './energyMutagenRules';
import {validTemporaryMutagenGrant} from './temporaryMutagenSkills';
import {temporaryMutagenSkillRules} from './temporaryMutagenSkillRules';
import type {ConditionInstance} from '../../../types/pf2e';
import {counteract} from '../effects/counteract';
import {evaluateCheckDegree} from '../resolution/checks';
import {lookupEquipment} from '../../equipmentCompendium';

/** The exact catalog trait prevents unsupported mutagens from falling through
 * to generic healing or legacy consume-only settlement. */
export function isPublishedMutagen(sourceId:string|undefined):boolean{
 return !!sourceId&&lookupEquipment(sourceId)?.t.includes('mutagen')===true;
}
/** One validated source-owned effect. No inference from the item display name. */
export function activeReviewedMutagens(conditions:readonly ConditionInstance[]){
 return conditions.filter(c=>{
  const d=reviewedMutagen(c.sourceId);
  return !!d&&(d.family!=='energy'||validEnergyGrant(c))&&(!c.sourceId||!Object.hasOwn(temporaryMutagenSkillRules,c.sourceId)||validTemporaryMutagenGrant(c))&&c.name==='Consumable Effect'&&c.applicationId==='activation:preventive-dose'&&c.value===d.value&&
   (Number.isSafeInteger(c.expiresAtSeconds)&&c.expiresAtSeconds!>=0&&c.durationRounds===undefined&&c.expiresAt===undefined&&c.expiresOnId===undefined||
    !['drakeheart','deadweight','energy'].includes(d.family)&&c.expiresAtSeconds===undefined&&Number.isSafeInteger(c.durationRounds)&&c.durationRounds!>0&&c.durationRounds!<=d.seconds/6&&c.expiresAt==='start'&&!!c.expiresOnId);
 });
}
/** An overlapping mutagen must counteract the existing polymorph, even when
 * the same item is used again. A failed check consumes the dose but not the
 * existing effect. Receipt replay supplies the same natural die. */
export function planReviewedMutagenReplacement(conditions:readonly ConditionInstance[],incoming:ConditionInstance,natural?:number){
 const source=reviewedMutagen(incoming.sourceId);
 if(!source||activeReviewedMutagens([incoming]).length!==1)throw Error('Invalid mutagen application');
 const active=activeReviewedMutagens(conditions);
 if(active.length>1)throw Error('Multiple mutagens require an explicitly supported exception');
 if(!active.length){
  if(natural!==undefined)throw Error('Unexpected mutagen counteract die');
  return {conditions:[...conditions],apply:true};
 }
 if(!Number.isSafeInteger(natural)||natural!<1||natural!>20)throw Error('Missing mutagen counteract die');
 const prior=active[0],target=reviewedMutagen(prior.sourceId)!;
 const total=natural!+source.dc-10,degree=evaluateCheckDegree(natural!,total,target.dc);
 const result=counteract(Math.ceil(source.level/2),{kind:'nonspell',level:target.level,dc:target.dc},degree);
 return {conditions:result.counteracted?conditions.filter(c=>c!==prior):[...conditions],apply:result.counteracted,outcome:{natural:natural!,total,degree,...result}};
}

/** Unknown equipment polymorphs are not silently cleared or stacked. */
export function hasUnreviewedEquipmentPolymorph(conditions:readonly ConditionInstance[]):boolean{
 return conditions.some(c=>!!c.sourceId&&lookupEquipment(c.sourceId)?.t.includes('polymorph')===true&&!activeReviewedMutagens([c]).length);
}

/** Lock only the actual loss from the paid activation, not nominal damage,
 * temporary HP absorbed, or the damage from unrelated events. */
export function reviewedRecoveryLock(conditions:readonly ConditionInstance[]):number{
 return activeReviewedMutagens(conditions).reduce((max,c)=>{
  if(reviewedMutagen(c.sourceId)?.family!=='quicksilver'||!Number.isSafeInteger(c.unrecoverableHp)||c.unrecoverableHp!<0)return max;
  return Math.max(max,c.unrecoverableHp!);
 },0);
}
export function isReviewedQuicksilverGrant(c:ConditionInstance):boolean{
 return reviewedMutagen(c.sourceId)?.family==='quicksilver'&&activeReviewedMutagens([c]).length===1;
}

/** A capacity effect modifies thresholds, not actual carried Bulk. */
export function reviewedMutagenBulkReduction(conditions:readonly ConditionInstance[]){
 return activeReviewedMutagens(conditions).some(c=>reviewedMutagen(c.sourceId)?.family==='cognitive')?{encumbered:2,maximum:4}:{encumbered:0,maximum:0};
}
