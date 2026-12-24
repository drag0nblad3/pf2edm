import type {CharacterSheet,WeaponAttack} from '../../../types/pf2e';
import {getClassWeaponRank,getWeaponSpecializationBonus} from '../../pf2eClassProgression';

export const OVERSIZED_THROW='feats:tIE2umG4rQOxm8D8';
type Sheet=Pick<CharacterSheet,'className'|'subclass'|'feats'|'attributes'|'level'>;
/** Attacks a class feat makes with something that is not equipment. They
 * join the character's attacks for the fight, but only their own action uses them. */
export function classFeatAttacks(pc:Sheet):WeaponAttack[]{
 const className=pc.className.trim().toLowerCase();
 const owns=(name:string,owner:string)=>className===owner&&pc.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()===name&&f.level<=pc.level);
 const out:WeaponAttack[]=[];
 if(owns('oversized throw','barbarian')){
  const rank=getClassWeaponRank(pc.className,pc.level,'simple','other',undefined,pc.subclass),specialization=getWeaponSpecializationBonus(pc.className,pc.level,rank);
  // Barbarians gain weapon specialization at 7th level and the greater version at 15th.
  const dice=!specialization?1:pc.level>=15?3:2;
  out.push({id:'class-feat-oversized-throw',name:'Oversized Throw',group:'other',onlyForAction:OVERSIZED_THROW,weaponCategory:'simple',attackAttribute:'dex',
   attackBonus:pc.attributes.dex+(rank>0?rank+pc.level:0),damageDice:dice,damageDie:10,damageBonus:pc.attributes.str+specialization,damageType:'bludgeoning',
   traits:['Thrown 20'],isRanged:true,rangeIncrementFt:20,reachFt:0,reload:0,loaded:true,handsRequired:0,attackHands:0,propertyRunes:[],potency:0,striking:0,
   damageSourceInventory:{materials:[],propertyRunesKnown:true}});
 }
 return out;
}
