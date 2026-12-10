import type { CharacterSheet, WeaponAttack } from '../../../types/pf2e';
export type RuneTier=0|1|2|3;
export function explicitRuneTier(value:unknown):RuneTier|undefined{
 return typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=3?value as RuneTier:undefined;
}
export function resilientTier(value:unknown):RuneTier|undefined{
 const n=explicitRuneTier(value);if(n!==undefined)return n;
 if(typeof value!=='string')return undefined;
 switch(value.trim().toLowerCase().replace(/[\s_-]/g,'')){
   case '':case 'none':case '0':return 0;
   case '1':case 'resilient':return 1;
   case '2':case 'greaterresilient':return 2;
   case '3':case 'majorresilient':return 3;
   default:return undefined;
 }
}
/** Decode the recorded rune fields for a single physical armor record. */
export function importedArmorRuneTiers(record:Record<string,unknown>){
 const invalid=(record.pot!==undefined&&explicitRuneTier(record.pot)===undefined)||(record.res!==undefined&&resilientTier(record.res)===undefined);
 return {potency:explicitRuneTier(record.pot)??0,resilient:resilientTier(record.res)??0,invalid};
}
export function importedArmorRunes(armor:unknown){
 // Pathbuilder lists armor separately from equipment; only a worn armor
 // record contributes. An absent rune field is not a level-based rune.
 const records=Array.isArray(armor)?armor.filter((x):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x)&&!String(x.prof??'').toLowerCase().includes('shield')):[];
 const equipped=records.filter(x=>x.worn!==false);
 const worn=equipped.length===1?equipped[0]:undefined;
 // Compatibility totals can still be estimated for old exports, but an
 // explicitly invalid field must not establish rune ownership or save provenance.
 const tiers=worn?importedArmorRuneTiers(worn):{potency:0 as const,resilient:0 as const,invalid:false};
 const invalid=tiers.invalid||records.some(r=>r.worn!==undefined&&typeof r.worn!=='boolean');
 return {records,worn,potency:tiers.potency,resilient:tiers.resilient,ambiguous:equipped.length>1,invalid};
}
export const weaponPotency=(w:WeaponAttack):RuneTier=>explicitRuneTier(w.potency)??(Number(w.name.trim().match(/^\+([1-3])\b/)?.[1]??0) as RuneTier);
export const weaponStriking=(w:WeaponAttack):RuneTier=>explicitRuneTier(w.striking)??(/\bmajor striking\b/i.test(w.name)?3:/\bgreater striking\b/i.test(w.name)?2:/\bstriking\b/i.test(w.name)?1:0);
export function baseWeaponName(w:WeaponAttack){return w.name.trim().toLowerCase().replace(/^\+[1-3]\s+/,'').replace(/^(?:(?:major|greater)\s+)?striking\s+/,'');}
/** Import statistics can contain item bonuses already; replace the known
 * contribution rather than adding it a second time. No inferred rune tiers. */
export function replaceIncludedItemBonus(total:number,included:RuneTier,owned:RuneTier){return total-included+owned;}
export function preserveOwnedWeapon(old:WeaponAttack,planned:WeaponAttack):WeaponAttack{
 return {...old,attackBonus:replaceIncludedItemBonus(planned.attackBonus,weaponPotency(planned),weaponPotency(old)),
   attackAttribute:planned.attackAttribute,damageBonus:planned.damageBonus};
}
/** Explicit metadata lets us preserve owned armor runes when refreshing
 * proficiency. Unknown legacy bonuses cannot safely be decomposed. */
export function preserveArmorRuneStatistics(old:CharacterSheet,next:CharacterSheet){
 const oldPot=explicitRuneTier(old.armorPotency),newPot=explicitRuneTier(next.armorPotency);
 const oldRes=explicitRuneTier(old.armorResilient),newRes=explicitRuneTier(next.armorResilient);
 return {armorPotency:oldPot,armorResilient:oldRes,
   ac:oldPot===undefined||newPot===undefined?old.ac:replaceIncludedItemBonus(next.ac,newPot,oldPot),
   saves:oldRes===undefined||newRes===undefined?old.saves:{
     fortitude:replaceIncludedItemBonus(next.saves.fortitude,newRes,oldRes),
     reflex:replaceIncludedItemBonus(next.saves.reflex,newRes,oldRes),
     will:replaceIncludedItemBonus(next.saves.will,newRes,oldRes)}};
}
