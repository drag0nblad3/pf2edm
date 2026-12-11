import type {ConditionInstance} from '../../../types/pf2e';
import {counteract} from '../effects/counteract';
import {evaluateCheckDegree} from '../resolution/checks';
import {lookupEquipment} from '../../equipmentCompendium';

/** Pinned Stone Body Mutagen tiers. The counteract numbers are the
 * ordinary item-level DCs, not the imbiber's spell DC or level. */
export const reviewedMutagens:Readonly<Record<string,{level:number;dc:number;seconds:number;resistance:number}>>={
 'equipment:5ftFTiKY0BMvhzL9':{level:5,dc:20,seconds:600,resistance:5},
 'equipment:FZ6SMwiei6NnEp3e':{level:12,dc:30,seconds:3600,resistance:5},
 'equipment:cqTCg6C0lvYUKQmx':{level:15,dc:34,seconds:3600,resistance:10},
};
export function reviewedMutagen(sourceId:string|undefined){
 return sourceId&&Object.hasOwn(reviewedMutagens,sourceId)?reviewedMutagens[sourceId]:undefined;
}
/** One validated source-owned effect. No inference from the item display name. */
export function activeReviewedMutagens(conditions:readonly ConditionInstance[]){
 return conditions.filter(c=>{
  const d=reviewedMutagen(c.sourceId);
  return !!d&&c.name==='Consumable Effect'&&c.applicationId==='activation:preventive-dose'&&c.value===d.resistance&&
   (Number.isSafeInteger(c.expiresAtSeconds)&&c.expiresAtSeconds!>=0&&c.durationRounds===undefined&&c.expiresAt===undefined&&c.expiresOnId===undefined||
    c.expiresAtSeconds===undefined&&Number.isSafeInteger(c.durationRounds)&&c.durationRounds!>0&&c.durationRounds!<=d.seconds/6&&c.expiresAt==='start'&&!!c.expiresOnId);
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
 return {conditions:result.counteracted?conditions.filter(c=>c!==prior):[...conditions],apply:result.counteracted,outcome:{natural,total,degree,...result}};
}

/** Unknown equipment polymorphs are not silently cleared or stacked. */
export function hasUnreviewedEquipmentPolymorph(conditions:readonly ConditionInstance[]):boolean{
 return conditions.some(c=>!!c.sourceId&&lookupEquipment(c.sourceId)?.t.includes('polymorph')===true&&!activeReviewedMutagens([c]).length);
}
