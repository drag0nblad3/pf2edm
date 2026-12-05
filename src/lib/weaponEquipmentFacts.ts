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
