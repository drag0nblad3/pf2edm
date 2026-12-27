import {lookupEquipment} from '../../equipmentCompendium';
import {lookupStaff} from '../../pf2eRulesCompendium';
import type {Combatant,InventoryItemEntry} from '../../../types/pf2e';

/** Any spellcaster can prepare a staff; only a bard can prepare a coda instrument. */
export const canPrepareStaff=(pc:{className?:string},staff:{coda?:1}):boolean=>!staff.coda||pc.className==='Bard';
/** Exact staff identity, not an arbitrary weapon or a label containing "staff". */
export function staffEquipmentSource(id:string|undefined){
 const e=id?lookupEquipment(id):undefined;
 return e?.t.includes('staff')&&/^held-in-(?:one-hand|two-hands)$/.test(e.usage??'')&&(e.type==='weapon'&&e.t.includes('magical')||e.type==='equipment'&&e.t.includes('coda'))&&lookupStaff(e.n)?e:undefined;
}
type StaffOwner=Partial<Pick<Combatant,'carriedItems'|'weapons'|'heldWeaponHands'|'heldItemHands'|'unpackedItemIds'>>;
/** Every staff on the character, carried as an item or as a weapon, and whether it is in hand. */
export function staffPossessions(pc:StaffOwner):{id:string;sourceId:string;name:string;held:boolean}[]{
 return [
  ...(pc.carriedItems??[]).flatMap(i=>{
   const e=staffEquipmentSource(i.staffSourceId);
   return e&&i.name===e.n?[{id:i.id,sourceId:e.id,name:e.n,held:!!pc.heldWeaponHands&&pc.heldItemHands?.[i.id]===i.hands&&(!i.initialContainerId||pc.unpackedItemIds?.includes(i.id)===true)}]:[];
  }),
  ...(pc.weapons??[]).flatMap(w=>{
   const e=staffEquipmentSource(w.equipmentSourceId),hands=pc.heldWeaponHands?.[w.id];
   return e?[{id:w.id,sourceId:e.id,name:e.n,held:hands===1||hands===2}]:[];
  })
 ];
}
export function ordinaryStaffSource(i:InventoryItemEntry){
 const e=staffEquipmentSource(i.equipmentSourceId);
 return e&&i.quantity===1&&!i.linkedWeaponId&&!i.linkedShield&&!i.linkedConsumableId&&!i.invested&&i.name===e.n?e:undefined;
}
