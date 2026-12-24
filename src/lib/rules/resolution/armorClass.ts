import {proficiencyBonus,stackModifiers,type NumericModifier,type NumericModifierAdjustment} from './modifiers';

/** Independently established, ordinary worn armor components. The potency
 * tier is part of the armor's item bonus, not a second stacking bonus. */
export interface ArmorClassBasis {
 ownerId:string; level:number; rank:0|2|4|6|8; dexterity:number;
 armorSource:string; armorItemBonus:number; potency:number; dexterityCap:number;
 /** For an effect that has Armor Class use unarmored proficiency whatever is worn, and the resilient rune's part
  * of the saves. Fights saved earlier lack both. */
 unarmoredRank?:ArmorClassBasis['rank']; resilient?:0|1|2|3;
}
export interface DexterityCap {source:string;value:number}
export function validArmorClassBasis(b:ArmorClassBasis):boolean{
 return !!b.ownerId&&!!b.armorSource&&Number.isSafeInteger(b.level)&&b.level>=1&&b.level<=20&&[b.rank,b.unarmoredRank??0].every(r=>[0,2,4,6,8].includes(r))&&
 [b.dexterity,b.armorItemBonus,b.potency,b.dexterityCap].every(Number.isSafeInteger)&&b.armorItemBonus>=0&&b.potency>=0&&b.potency<=4&&b.dexterityCap>=0;
}
/** Reconstruct the stat from independent components before stacking external
 * item bonuses. Cap sources are separate from numeric modifier sources.
 * Neither an alternative item bonus nor a cap changes armor proficiency. */
export function composeArmorClass(b:ArmorClassBasis,candidates:readonly NumericModifier[]=[],caps:readonly DexterityCap[]=[],adjustments:readonly NumericModifierAdjustment[]=[]){
 if(!validArmorClassBasis(b)||caps.some(c=>!c.source||!Number.isSafeInteger(c.value)||c.value<0))return;
 const cap=Math.min(b.dexterityCap,...caps.map(c=>c.value));
 const proficiency=proficiencyBonus(b.level,b.rank),dexterity=Math.min(b.dexterity,cap);
 const base=10+proficiency+dexterity;
 const result=stackModifiers([{source:b.armorSource,type:'item',value:b.armorItemBonus+b.potency},...candidates],adjustments);
 return {ac:base+result.total,base,proficiency,dexterity,cap,...result};
}
/** Bind only a total which agrees with the complete ordinary decomposition.
 * Never infer a missing item contribution by subtracting from an opaque AC. */
export function verifiedArmorClassBasis(b:ArmorClassBasis,observed:number):ArmorClassBasis|undefined{
 return Number.isSafeInteger(observed)&&composeArmorClass(b)?.ac===observed?{...b}:undefined;
}
