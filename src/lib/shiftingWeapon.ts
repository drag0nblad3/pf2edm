import type {Combatant,WeaponAttack} from '../types/pf2e';
import type {WeaponCatalogItem} from '../data/characterBuilder/types';
import {WEAPON_CATALOG} from '../data/characterBuilder/equipment';
import {nativeAncestryWeaponRank} from './ancestryFeatEffects';
import {resolveEquipmentReference} from './equipmentCompendium';
import {mundaneWeaponProfile} from './inventoryWeapon';
import {rogueRacketName} from './rules/integration/sneakAttack';

export const SHIFT_WEAPON='basic:shift-weapon' as const;
/** equipment:roeYtwlIe65BPMJ1, by its rune name. */
export const hasShiftingRune=(w:Pick<WeaponAttack,'propertyRunes'>):boolean=>w.propertyRunes.some(r=>/^shifting$/i.test(r.name.trim()));
const blades=():WeaponCatalogItem[]=>WEAPON_CATALOG.filter(w=>!w.isRanged&&w.category!=='unarmed'&&!w.favoredOnly);
const current=(w:WeaponAttack)=>blades().find(i=>i.name===w.name);
/** The shapes a shifting weapon can take: other melee weapons whose own Hands
 * entry matches, whatever grip is in use now. */
export function shiftingForms(w:WeaponAttack):WeaponCatalogItem[]{
 const now=!w.isRanged&&hasShiftingRune(w)?current(w):undefined;
 return now?blades().filter(i=>i.id!==now.id&&i.hands===now.hands).sort((a,b)=>a.name.localeCompare(b.name)):[];
}
export const shiftingFormName=(id:unknown)=>blades().find(i=>i.id===id)?.name;
/** Activate — Shift Weapon. Runes, materials and other owned bonuses stay on
 * the weapon: only the difference between the two base profiles moves. */
export function shiftWeapon(actor:Combatant,weaponId:string,formId:unknown):Pick<Combatant,'weapons'>|undefined{
 const [w,...twice]=actor.weapons.filter(v=>v.id===weaponId);
 if(!w||twice.length||!actor.heldWeaponHands?.[weaponId]||!actor.playerAttributes||!actor.className)return;
 const from=current(w),to=shiftingForms(w).find(i=>i.id===formId),mods=actor.playerAttributes;
 if(!from||!to)return;
 const profile=(item:WeaponCatalogItem)=>{
  const sourceId=item.sourceId??resolveEquipmentReference(undefined,[item.name],'weapon')?.id;
  const rank=nativeAncestryWeaponRank(actor.className!,actor.level,{...item,...(sourceId?{equipmentSourceId:sourceId}:{})},actor.feats??[],actor.playerFighterWeaponGroup,actor.playerSubclass);
  const thief=actor.className==='Rogue'&&rogueRacketName(actor.playerSubclass??'')==='thief';
  return {...mundaneWeaponProfile(item,w.id,actor.className!,actor.level,mods,rank,thief),equipmentSourceId:sourceId};
 };
 const before=profile(from),after=profile(to);
 const shifted:WeaponAttack={...w,name:after.name,group:after.group,weaponCategory:after.weaponCategory,equipmentSourceId:after.equipmentSourceId,
  attackAttribute:after.attackAttribute,handsRequired:after.handsRequired,attackHands:after.attackHands,damageDie:after.damageDie,damageType:after.damageType,
  reachFt:after.reachFt,rangeIncrementFt:after.rangeIncrementFt,traits:after.traits,
  attackBonus:w.attackBonus+after.attackBonus-before.attackBonus,damageBonus:w.damageBonus+after.damageBonus-before.damageBonus};
 return {weapons:actor.weapons.map(v=>v.id===w.id?shifted:v)};
}
