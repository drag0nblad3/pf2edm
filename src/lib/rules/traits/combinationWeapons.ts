import {lookupEquipment,lookupEquipmentSourceMechanics} from '../../equipmentCompendium';
import type {Combatant,WeaponAttack,WeaponGroup} from '../../../types/pf2e';
import type {WeaponCatalogItem} from '../../../data/characterBuilder/types';

/** The melee form a combination weapon publishes (Foundry `meleeUsage`).
 * Critical Fusion only changes a melee critical specialization effect and is
 * not applied. */
type MeleeUsage={damage?:{die?:string;type?:string};group?:string;traits?:readonly string[]};
function meleeUsage(sourceId:string|undefined):MeleeUsage|undefined{
 if(!sourceId||!lookupEquipment(sourceId)?.t.includes('combination'))return;
 return lookupEquipmentSourceMechanics(sourceId)?.system.meleeUsage as MeleeUsage|undefined;
}
export const isCombinationWeapon=(sourceId:string|undefined)=>!!meleeUsage(sourceId);
/** Published trait slugs in the catalog's spelling. */
export const catalogWeaponTrait=(t:string,range?:number)=>t==='thrown'?`Thrown ${range}`:/^thrown-\d+$/.test(t)?`Thrown ${t.slice(7)}`:/^volley-\d+$/.test(t)?`Volley ${t.slice(7)} ft`:t==='attached-to-shield'?'Attached to Shield':t.replace(/-(?=d\d|[bps]$)/,' ');
/** The catalog entry of the melee form, from the ranged one. */
export function combinationMeleeItem(item:WeaponCatalogItem):WeaponCatalogItem|undefined{
 const usage=meleeUsage(item.sourceId),die=/^d(4|6|8|10|12)$/.exec(usage?.damage?.die??'')?.[1];
 if(!usage||!die||!usage.group||!usage.damage?.type)return;
 const traits=usage.traits??[];
 return {...item,group:usage.group as WeaponGroup,die:Number(die),damageType:usage.damage.type,isRanged:false,rangeIncrementFt:undefined,reachFt:traits.includes('reach')?10:5,reload:0,traits:['combination',...traits.map(t=>catalogWeaponTrait(t))]};
}
const FORM_FIELDS=['group','isRanged','rangeIncrementFt','reachFt','reload','damageDie','damageType','traits','attackAttribute','attackBonus','damageBonus'] as const;
type Form=NonNullable<WeaponAttack['otherForm']>;
const formOf=(w:WeaponAttack):Form=>Object.fromEntries(FORM_FIELDS.map(k=>[k,w[k]])) as unknown as Form;
/** Gives a carried combination weapon its melee form. Runes and other owned
 * bonuses are kept: only the difference between the two base profiles moves. */
export function withMeleeForm(w:WeaponAttack,ranged:WeaponAttack,inMelee:WeaponAttack):WeaponAttack{
 return {...w,otherForm:{...formOf(inMelee),attackBonus:w.attackBonus+inMelee.attackBonus-ranged.attackBonus,damageBonus:w.damageBonus+inMelee.damageBonus-ranged.damageBonus}};
}
/** Interact to change between the ranged and the melee form. What is loaded
 * (or jammed) stays so. */
export function switchWeaponForm(actor:Combatant,weaponId:string):Pick<Combatant,'weapons'>|undefined{
 const owned=actor.weapons.filter(w=>w.id===weaponId);
 if(owned.length!==1||!owned[0].otherForm||!actor.heldWeaponHands?.[weaponId])return;
 return {weapons:actor.weapons.map(w=>w.id===weaponId?{...w,...w.otherForm!,otherForm:formOf(w)}:w)};
}
