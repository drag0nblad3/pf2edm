import {energyProfiles} from './energyMutagenProfiles';
import {validEnergyGrant} from './energyMutagenRules';
import {deadweightProfiles} from './deadweightMutagenProfiles';
import drakeheartProfiles from '../../../data/compendium/staged-drakeheart-rules.json';
import {validTemporaryMutagenGrant,temporaryMutagenSkillRules} from './temporaryMutagenSkills';
import type {ConditionInstance} from '../../../types/pf2e';
import {counteract} from '../effects/counteract';
import {evaluateCheckDegree} from '../resolution/checks';
import {lookupEquipment} from '../../equipmentCompendium';

/** Pinned Stone Body Mutagen tiers. The counteract numbers are the
 * ordinary item-level DCs, not the imbiber's spell DC or level. */
export const reviewedMutagens:Readonly<Record<string,{level:number;dc:number;seconds:number;value:number;family:'stone-body'|'juggernaut'|'quicksilver'|'ommatophoric'|'cognitive'|'bestial'|'bendy-arm'|'serene'|'silvertongue'|'drakeheart'|'deadweight'|'energy';temporaryHp?:number;speedBonus?:number;fortitudeUpgrade?:'success'|'both'}>>={
 ...Object.fromEntries(Object.entries(energyProfiles).filter(([,p])=>!('burst' in p)).map(([id,p])=>[id,{...p,family:'energy' as const}])),
 ...Object.fromEntries(Object.entries(deadweightProfiles).map(([id,p])=>[id,{...p,family:'deadweight' as const}])),
 ...Object.fromEntries(drakeheartProfiles.items.map(p=>[p.sourceId,{level:p.level,dc:p.dc,seconds:p.seconds,value:p.modifiers.find(m=>m.selector==='perception')!.value,family:'drakeheart' as const}])),
 'equipment:ZGojRKG1yYiVWemR':{level:11,dc:28,seconds:3600,value:3,family:'cognitive'},
 'equipment:VBK9i74dry8yf8f0':{level:17,dc:36,seconds:3600,value:4,family:'cognitive'},
 'equipment:YwRAHWW8yUI07sy9':{level:1,dc:15,seconds:60,value:1,family:'silvertongue'},
 'equipment:lIExlUFBKvBue8hb':{level:3,dc:18,seconds:600,value:2,family:'silvertongue'},
 'equipment:uggpIk6vguWFXVli':{level:11,dc:28,seconds:3600,value:3,family:'silvertongue'},
 'equipment:uD5vRYVOXNJ53sEE':{level:17,dc:36,seconds:3600,value:4,family:'silvertongue'},
 'equipment:bOPQDM54W8ZDoULY':{level:1,dc:15,seconds:60,value:1,family:'serene'},
 'equipment:XEYveTvLH1lJ4jeI':{level:3,dc:18,seconds:600,value:2,family:'serene'},
 'equipment:Yej7lnnDYDZybGqo':{level:11,dc:28,seconds:3600,value:3,family:'serene'},
 'equipment:ccrdVliTNBh2mNZf':{level:17,dc:36,seconds:3600,value:4,family:'serene'},
 'equipment:9F3d43xMDCJNIkDo':{level:1,dc:15,seconds:60,value:1,family:'bendy-arm'},
 'equipment:6VCaHBbUBk4eBlPC':{level:3,dc:18,seconds:600,value:2,family:'bendy-arm'},
 'equipment:RsAoEbp28Za4hlLH':{level:11,dc:28,seconds:3600,value:3,family:'bendy-arm'},
 'equipment:bvIVxDq1wh6IavHP':{level:17,dc:36,seconds:3600,value:4,family:'bendy-arm'},
 'equipment:IQK9N2mEOyAj3iWU':{level:1,dc:15,seconds:60,value:1,family:'bestial'},
 'equipment:VISk5uLPVIvNWovB':{level:3,dc:18,seconds:600,value:2,family:'bestial'},
 'equipment:gDheph8YteBtnyKp':{level:11,dc:28,seconds:3600,value:3,family:'bestial'},
 'equipment:nS75vsM3x5jxlUqn':{level:17,dc:36,seconds:3600,value:4,family:'bestial'},
 'equipment:wbr6rkyaVYnDhdgV':{level:1,dc:15,seconds:60,value:1,family:'cognitive'},
 'equipment:qpzL9UnTi4cDhy6J':{level:3,dc:18,seconds:600,value:2,family:'cognitive'},
 'equipment:I1GapZnTPSlbvX2Z':{level:7,dc:23,seconds:60,value:2,family:'ommatophoric'},
 'equipment:5ftFTiKY0BMvhzL9':{level:5,dc:20,seconds:600,value:5,family:'stone-body'},
 'equipment:FZ6SMwiei6NnEp3e':{level:12,dc:30,seconds:3600,value:5,family:'stone-body'},
 'equipment:cqTCg6C0lvYUKQmx':{level:15,dc:34,seconds:3600,value:10,family:'stone-body'},
 'equipment:xE0EdDrf734l2fQH':{level:1,dc:15,seconds:60,value:1,family:'juggernaut',temporaryHp:5},
 'equipment:mj9i9GeQTADByNPZ':{level:3,dc:18,seconds:600,value:2,family:'juggernaut',temporaryHp:10},
 'equipment:TMtQnY6yvIRCpK9v':{level:11,dc:28,seconds:3600,value:3,family:'juggernaut',temporaryHp:30,fortitudeUpgrade:'success'},
 'equipment:1kNp6yOS0aZPBPzZ':{level:17,dc:36,seconds:3600,value:4,family:'juggernaut',temporaryHp:45,fortitudeUpgrade:'both'},
 'equipment:5MKBwpE401uz4kNN':{level:1,dc:15,seconds:60,value:1,family:'quicksilver',speedBonus:5},
 'equipment:n52BSbZsnx4Vmt2p':{level:3,dc:18,seconds:600,value:2,family:'quicksilver',speedBonus:10},
 'equipment:eQDTsetadI8u8Kc0':{level:11,dc:28,seconds:3600,value:3,family:'quicksilver',speedBonus:15},
 'equipment:4GXzTN6iSDGfYEAi':{level:17,dc:36,seconds:3600,value:4,family:'quicksilver',speedBonus:20},
};
export function reviewedMutagen(sourceId:string|undefined){
 return sourceId&&Object.hasOwn(reviewedMutagens,sourceId)?reviewedMutagens[sourceId]:undefined;
}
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
