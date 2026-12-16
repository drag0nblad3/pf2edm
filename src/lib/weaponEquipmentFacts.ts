import {lookupEquipment,searchEquipment} from './equipmentCompendium';
import type {WeaponAttack} from '../types/pf2e';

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
