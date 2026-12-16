import {lookupEquipment,searchEquipment} from './equipmentCompendium';
import type {Combatant,WeaponAttack} from '../types/pf2e';

type EquipmentLinkedWeapon=WeaponAttack&{equipmentSourceId?:string};
const normalize=(s:string)=>s.trim().toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ');
export function weaponEquipmentSource(weapon:EquipmentLinkedWeapon){
 if(weapon.equipmentSourceId){
  const source=lookupEquipment(weapon.equipmentSourceId);
  return source?.type==='weapon'?source:undefined;
 }
 const label=normalize(weapon.name.replace(/^\+[1-3]\s+/,'').replace(/^(?:(?:major|greater)\s+)?striking\s+/i,''));
 if(!label)return undefined;
 const matches=searchEquipment({type:'weapon',query:label}).filter(e=>normalize(e.n)===label);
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
 if(actor.side!=='pc'||w.isRanged||!w.equipmentSourceId||w.reload!==0)return false;
 const source=lookupEquipment(w.equipmentSourceId),owned=actor.weapons.filter(v=>v.id===w.id);
 const razing=(v:WeaponAttack)=>v.traits.filter(t=>t.trim().toLowerCase()==='razing').length===1;
 return !!source&&source.type==='weapon'&&source.l===0&&source.license==='ORC'&&source.t.includes('razing')&&
  !source.t.includes('combination')&&source.group===w.group&&source.category===w.weaponCategory&&
  owned.length===1&&owned[0].equipmentSourceId===source.id&&owned[0].group===w.group&&owned[0].weaponCategory===w.weaponCategory&&
  !owned[0].isRanged&&razing(w)&&razing(owned[0])&&Number.isSafeInteger(w.damageDice)&&w.damageDice>=1&&w.damageDice<=4&&owned[0].damageDice===w.damageDice;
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
