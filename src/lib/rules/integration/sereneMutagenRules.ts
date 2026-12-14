import type {ConditionInstance,DegreeOfSuccess,SaveKey} from '../../../types/pf2e';
import {reviewedMutagens} from './reviewedMutagenProfiles';
import {activeReviewedMutagens} from './reviewedMutagenLifecycle';
import type {NumericModifier} from '../resolution/modifiers';
import {perDieDamageModifier,damageFormulaDice,damageFormulaWithPerDiePenalty,adjustRolledDamagePerDie} from '../resolution/damagePerDie';

/** The shared polymorph table is the sole source of tier and duration authority. */
export const sereneMutagenTiers:Readonly<Record<string,{value:number;seconds:number}>>=Object.fromEntries(
 Object.entries(reviewedMutagens).filter(([,d])=>d.family==='serene').map(([id,d])=>[id,{value:d.value,seconds:d.seconds}])
);
export function sereneGrant(c:ConditionInstance){
 const source=c.sourceId;
 if(!source||!Object.hasOwn(sereneMutagenTiers,source)||c.name!=='Consumable Effect'||c.applicationId!=='activation:preventive-dose')return;
 const d=sereneMutagenTiers[source];
 if(c.value!==d.value||!Number.isSafeInteger(c.expiresAtSeconds)||c.expiresAtSeconds!<0||c.durationRounds!==undefined||c.expiresOnId!==undefined||c.expiresAt!==undefined)return;
 return d;
}
function active(conditions:readonly ConditionInstance[]){
 const matches=activeReviewedMutagens(conditions);
 return matches.length===1&&sereneGrant(matches[0])?matches[0]:undefined;
}
export function sereneAttackModifiers(conditions:readonly ConditionInstance[]):NumericModifier[]{
 const c=active(conditions);
 return c?[{source:c.sourceId!,type:'untyped',value:-1}]:[];
}
export function sereneSkillModifiers(conditions:readonly ConditionInstance[],skill:string):NumericModifier[]{
 const c=active(conditions);
 return c&&['medicine','nature','religion','survival','perception'].includes(skill)?[{source:c.sourceId!,type:'item',value:c.value!}]:[];
}
export function sereneWillModifiers(conditions:readonly ConditionInstance[],save:SaveKey,traits?:readonly string[]):NumericModifier[]{
 const c=active(conditions);
 return c&&save==='will'?[{source:c.sourceId!,type:'item',value:Math.min(4,c.value!+(traits?.some(t=>t.trim().toLowerCase()==='mental')?1:0))}]:[];
}
export function sereneSaveDegree(conditions:readonly ConditionInstance[],save:SaveKey,degree:DegreeOfSuccess,traits?:readonly string[]):DegreeOfSuccess{
 const c=active(conditions);
 if(!c||save!=='will'||!traits?.some(t=>t.trim().toLowerCase()==='mental'))return degree;
 return c.value!>=3&&degree==='success'?'criticalSuccess':c.value===4&&degree==='criticalFailure'?'failure':degree;
}
/** Only explicit offensive context may alter a spell DC; never healing DC
 * or a generic sheet statistic. */
export function sereneOffensiveSpellDCModifiers(conditions:readonly ConditionInstance[],offensive:boolean):NumericModifier[]{
 return offensive?sereneAttackModifiers(conditions):[];
}
export function sereneStrikeDamageModifiers(conditions:readonly ConditionInstance[],count:number):NumericModifier[]{
 const c=active(conditions);
 return c?[perDieDamageModifier(c.sourceId!,'untyped',-1,count)]:[];
}
export function sereneSpellDamageFormula(conditions:readonly ConditionInstance[],formula:string):string{
 return active(conditions)?damageFormulaWithPerDiePenalty(formula,1):formula;
}
export function sereneSharedSpellDamage(conditions:readonly ConditionInstance[],amount:number,formula:string|undefined):number{
 if(!active(conditions))return amount;
 if(formula===undefined)throw Error('Missing original shared spell damage dice provenance');
 return adjustRolledDamagePerDie(amount,damageFormulaDice(formula),1);
}
