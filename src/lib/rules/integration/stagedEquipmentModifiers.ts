import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import {composeArmorClass,verifiedArmorClassBasis,type DexterityCap} from '../resolution/armorClass';
import type {NumericModifier,NumericModifierAdjustment} from '../resolution/modifiers';
import {activeReviewedMutagens} from './reviewedMutagenLifecycle';
import {activeClassStance,isMonkStance,MONK_STANCES} from '../../earlyClassFeatures';
import {createdArmor,createdArmorBasis} from '../effects/createdArmor';
import {coatedArmorTier} from '../effects/compiledCoatings';
import {compiledMutagen} from '../effects/compiledMutagens';

/** Source data is admitted through the native drink owner's independent gates.
 * These adapters consume only the exact reviewed effect shape. The existing
 * elapsed-condition lifecycle removes expired grants before normal checks. */
export function stagedEquipmentProfile(conditions:readonly ConditionInstance[]){
 const matches=conditions.filter(c=>compiledMutagen(c.sourceId)?.family==='drakeheart');
 if(matches.length!==1||activeReviewedMutagens(conditions).some(c=>c!==matches[0]))return;
 const c=matches[0],profile=compiledMutagen(c.sourceId)!;
 if(c.name!=='Consumable Effect'||c.applicationId!=='activation:preventive-dose'||c.value!==profile.value||
    !Number.isSafeInteger(c.expiresAtSeconds)||c.expiresAtSeconds!<0||c.durationRounds!==undefined||c.expiresAt!==undefined||c.expiresOnId!==undefined)return;
 return {condition:c,sourceId:c.sourceId!,profile};
}
export function stagedEquipmentModifiers(conditions:readonly ConditionInstance[],selector:string,action?:string):NumericModifier[]{
 const active=stagedEquipmentProfile(conditions);
 if(!active)return [];
 const {sourceId:source,profile}=active;
 if(selector==='ac')return [{source,type:'item',value:profile.armorBonus!}];
 if(selector==='perception')return [{source,type:'item',value:profile.value}];
 return selector==='reflex'||selector==='will'||selector==='skill-check'&&action==='recall-knowledge'?[{source,type:'untyped',value:-1}]:[];
}
export function stagedEquipmentDexterityCaps(conditions:readonly ConditionInstance[]):DexterityCap[]{
 const active=stagedEquipmentProfile(conditions);
 return active?[{source:active.sourceId,value:active.profile.dexterityCap!}]:[];
}
export function actorVerifiedArmorClassBasis(actor:Combatant){
 const b=actor.armorClassBasis;
 if(!b||actor.side!=='pc'||!actor.sourceCharacterId||actor.masterCombatantId||actor.companionKind||
    b.ownerId!==actor.sourceCharacterId||b.level!==actor.level||b.dexterity!==actor.playerAttributes?.dex)return;
 return verifiedArmorClassBasis(b,actor.ac);
}
export const COATED_ARMOR='Item Coating (armor potency)';
/** A potency rune is part of the armor's own item bonus, so a temporary one
 * raises that bonus by the difference and never stacks beside it. */
export function coatedArmorModifiers(actor:Combatant):NumericModifier[]{
 const tier=coatedArmorTier(actor),basis=tier?actorVerifiedArmorClassBasis(actor):undefined;
 return basis&&tier>basis.potency?[{source:COATED_ARMOR,type:'untyped',value:tier-basis.potency}]:[];
}
/** Rebuild the entire item candidate pool, not a delta that could stack
 * with potency or other item bonuses. Unsupported alternative stat bases
 * are excluded at future activation admission. */
export function stagedEquipmentArmorClass(actor:Combatant,candidates:readonly NumericModifier[],adjustments?:readonly NumericModifierAdjustment[],worn:{readonly competing:readonly NumericModifier[];readonly caps:readonly DexterityCap[]}={competing:[],caps:[]},live?:{readonly caps:readonly DexterityCap[];readonly unarmored:boolean}){
 const caps=[...stagedEquipmentDexterityCaps(actor.conditions),...worn.caps,...live?.caps??[]],verified=actorVerifiedArmorClassBasis(actor);
 if(!caps.length&&!worn.competing.length&&!live&&!createdArmor(actor)||!verified)return;
 const basis={...createdArmorBasis(actor,verified),...(live?.unarmored&&verified.unarmoredRank!==undefined?{rank:verified.unarmoredRank}:{}),potency:Math.max(verified.potency,coatedArmorTier(actor))};
 const stance=activeClassStance(actor),def=stance&&isMonkStance(stance)?MONK_STANCES[stance]:undefined;
 const numeric=candidates.filter(m=>m.source!=='Stance (item AC, Dex cap)'&&m.source!==COATED_ARMOR);
 if(def?.acItemBonus!==undefined)numeric.push({source:def.sourceId,type:'item',value:def.acItemBonus});
 if(def?.dexCap!==undefined)caps.push({source:def.sourceId,value:def.dexCap});
 return composeArmorClass(basis,[...stagedEquipmentModifiers(actor.conditions,'ac'),...worn.competing,...numeric],caps,adjustments);
}
