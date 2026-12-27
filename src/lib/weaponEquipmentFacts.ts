import {lookupEquipment,offeredEquipmentNamed,equipmentWeaponRange,equipmentWeaponReload} from './equipmentCompendium';
import type {Combatant,WeaponAttack} from '../types/pf2e';

type EquipmentLinkedWeapon=WeaponAttack&{equipmentSourceId?:string};
export function weaponEquipmentSource(weapon:EquipmentLinkedWeapon){
 if(weapon.equipmentSourceId){
  const source=lookupEquipment(weapon.equipmentSourceId);
  return source?.type==='weapon'?source:undefined;
 }
 const label=(weapon.name.replace(/^\+[1-3]\s+/,'').replace(/^(?:(?:major|greater)\s+)?striking\s+/i,'')).trim();
 if(!label)return undefined;
 const matches=offeredEquipmentNamed(label,'weapon');
 const preferred=matches.filter(e=>e.rm);
 const candidates=preferred.length?preferred:matches;
 return candidates.length===1?candidates[0]:undefined;
}
export function weaponUsageHands(w:EquipmentLinkedWeapon):{held:1|2;attack:1|2}|undefined{
 const usage=weaponEquipmentSource(w)?.usage;
 if(usage==='held-in-one-hand')return {held:1,attack:1};
 if(usage==='held-in-one-plus-hands')return {held:1,attack:2};
 if(usage==='held-in-two-hands')return {held:2,attack:2};
 return undefined;
}
export function weaponAttachedToShield(w:EquipmentLinkedWeapon):boolean{
 const attached=(t:string)=>t.trim().toLowerCase().replace(/[ _]+/g,'-')==='attached-to-shield';
 return !w.isRanged&&(w.traits.some(attached)||!!weaponEquipmentSource(w)?.t.some(attached));
}

/** A mounted grip exception belongs to an exact two-handed published weapon,
 * not a free-form trait added to an unrelated item. */
export function publishedJoustingDie(w:WeaponAttack):number|undefined{
 const source=w.equipmentSourceId?lookupEquipment(w.equipmentSourceId):undefined;
 if(source?.type!=='weapon'||source.l!==0||source.usage!=='held-in-two-hands'||source.group!==w.group||source.category!==w.weaponCategory||w.isRanged||w.reload!==0||w.handsRequired!==2||w.attackHands!==2)return;
 const dice=(traits:readonly string[])=>traits.flatMap(t=>{const m=/^jousting[- ]d(4|6|8|10|12)$/i.exec(t.trim());return m?[Number(m[1])]:[];});
 const expected=dice(source.t),actual=dice(w.traits);
 return expected.length===1&&actual.length===1&&expected[0]===actual[0]?actual[0]:undefined;
}

/** Exact instance/type ownership for the published object-damage trait.
 * A forged trait, a duplicate occurrence or an unowned source cannot grant it.
 * Object damage is separate from the creature's Strike packet. */
export function ownedRazingWeapon(actor:Combatant,w:WeaponAttack):boolean{
 if(actor.side!=='pc'||!w.equipmentSourceId)return false;
 const source=lookupEquipment(w.equipmentSourceId),owned=actor.weapons.filter(v=>v.id===w.id);
 const razing=(v:WeaponAttack)=>v.traits.filter(t=>t.trim().toLowerCase()==='razing').length===1;
 return !!source&&source.type==='weapon'&&['ORC','OGL'].includes(source.license)&&source.t.includes('razing')&&source.n===w.name&&w.isRanged===(equipmentWeaponRange(source)!==undefined)&&w.rangeIncrementFt===equipmentWeaponRange(source)&&w.reload===equipmentWeaponReload(source)&&
  !source.t.includes('combination')&&source.group===w.group&&source.category===w.weaponCategory&&
  owned.length===1&&owned[0].equipmentSourceId===source.id&&owned[0].group===w.group&&owned[0].weaponCategory===w.weaponCategory&&
  owned[0].isRanged===w.isRanged&&owned[0].rangeIncrementFt===w.rangeIncrementFt&&owned[0].reload===w.reload&&razing(w)&&razing(owned[0])&&Number.isSafeInteger(w.damageDice)&&w.damageDice>=1&&w.damageDice<=4&&owned[0].damageDice===w.damageDice;
}
export function razingObjectDamage(actor:Combatant,w:WeaponAttack):number{
 return ownedRazingWeapon(actor,w)?2*w.damageDice:0;
}
/** Razing only increases actual damage dealt to the shield, after the ordinary
 * Shield Block prevention. A fully absorbed attack has not damaged the object. */
export function razingShieldDamage(actor:Combatant,w:WeaponAttack|undefined,blockableDamage:number,hardness:number):number|undefined{
 const remaining=Math.max(0,blockableDamage-hardness),bonus=w?razingObjectDamage(actor,w):0;
 return remaining>0&&bonus>0?remaining+bonus:undefined;
}


/** A fan held in one hand: a weapon that is a fighting fan, or a lasting item
 * published as a fan. A Fan Buckler is a shield once it is any use. */
export function publishedHandFan(equipmentId:string|undefined):boolean{
 const source=equipmentId?lookupEquipment(equipmentId):undefined;
 return source?.usage==='held-in-one-hand'&&(source.type==='weapon'?source.baseItem==='fighting-fan':source.type==='equipment'&&/\bfan\b(?! buckler)/i.test(source.n));
}
/** Physically worn free-hand weapons do not occupy a grip, but a Strike
 * still requires an available hand. Source and trait must agree. */
export function publishedFreeHandWeapon(w:WeaponAttack):boolean{
 const source=w.equipmentSourceId&&lookupEquipment(w.equipmentSourceId);
 return !!source&&source.type==='weapon'&&source.usage==='held-in-one-hand'&&source.t.includes('free-hand')&&source.n===w.name&&w.traits.some(t=>/^free[- ]hand$/i.test(t));
}
export function publishedRangedTrip(w:WeaponAttack):number|undefined{
 const source=w.equipmentSourceId&&lookupEquipment(w.equipmentSourceId);
 if(!source||source.type!=='weapon'||source.n!==w.name||!source.t.includes('ranged-trip')||!w.traits.some(t=>/^ranged[- ]trip$/i.test(t))||w.reload!==0)return;
 const thrown=source.t.find(t=>/^thrown-\d+$/.test(t));
 return thrown?Number(thrown.slice(7)):w.isRanged&&source.t.includes('thrown')?w.rangeIncrementFt:undefined;
}


/** Reviewed one/two-handed reach mode. Its paid grip action is the activation;
 * the source's extended profile removes Thrown and does not change its die. */
export function publishedLengthMode(w:WeaponAttack):boolean{
 const source=w.equipmentSourceId&&lookupEquipment(w.equipmentSourceId);
 return !!source&&source.type==='weapon'&&source.n===w.name&&source.d.includes("extend or shorten the trident's haft")&&
  source.d.includes('requires two hands to wield and gains the reach trait')&&source.d.includes("loses the trident's normal thrown trait");
}
export function projectOwnedLengthMode(actor:Pick<Combatant,'heldWeaponHands'>,w:WeaponAttack):WeaponAttack{
 if(!publishedLengthMode(w)||actor.heldWeaponHands?.[w.id]!==2)return w;
 return {...w,handsRequired:2,attackHands:2,reachFt:10,traits:[...w.traits.filter(t=>!/^thrown(?:[- ]|$)/i.test(t)&&t.toLowerCase()!=='reach'),'Reach']};
}


export const modularPhysicalDamageTypes=['bludgeoning','piercing','slashing'] as const;
export type ModularDamageType=typeof modularPhysicalDamageTypes[number];
/** Modular is a persistent weapon mode, not the free Versatile Strike choice. */
export function publishedModularWeapon(w:WeaponAttack):boolean{
 const source=w.equipmentSourceId&&lookupEquipment(w.equipmentSourceId);
 return !!source&&source.type==='weapon'&&source.t.includes('modular')&&source.n===w.name&&
  source.group===w.group&&!w.isRanged&&!w.damageComponents?.length&&w.traits.filter(t=>/^modular$/i.test(t.trim())).length===1&&modularPhysicalDamageTypes.some(t=>t===w.damageType);
}
export function ownedModularWeapon(actor:Combatant,w:WeaponAttack):boolean{
 const owned=actor.weapons.filter(v=>v.id===w.id);
 return actor.side==='pc'&&!actor.masterCombatantId&&owned.length===1&&owned[0].equipmentSourceId===w.equipmentSourceId&&owned[0].damageType===w.damageType&&publishedModularWeapon(w)&&publishedModularWeapon(owned[0]);
}
export function changeModularWeaponMode(actor:Combatant,w:WeaponAttack|undefined,type:ModularDamageType){
 if(!w||!ownedModularWeapon(actor,w)||!actor.heldWeaponHands?.[w.id]||type===w.damageType||!modularPhysicalDamageTypes.includes(type))return null;
 return {weapons:actor.weapons.map(v=>v.id===w.id?{...v,damageType:type}:v)};
}

/** Pinned Tearing: an on-hit persistent bleed rider, independent of the
 * selected Versatile damage type. No trait invented on another weapon. */
export function ownedTearingBleed(a:Combatant,w:WeaponAttack):number{
 const source=w.equipmentSourceId&&lookupEquipment(w.equipmentSourceId);
 const owned=a.weapons.filter(v=>v.id===w.id);
 const tearing=(v:WeaponAttack)=>v.traits.filter(t=>t.trim().toLowerCase()==='tearing').length===1;
 if(a.side!=='pc'||!source||source.type!=='weapon'||!source.t.includes('tearing')||source.group!==w.group||source.category!==w.weaponCategory||
    owned.length!==1||owned[0].equipmentSourceId!==source.id||!tearing(owned[0])||!tearing(w)||w.isRanged)return 0;
 return (w.striking??0)>=2?2:1;
}
