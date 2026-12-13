import {lookupEquipment} from '../../equipmentCompendium';
import {lookupStaff} from '../../pf2eRulesCompendium';
import type {InventoryItemEntry} from '../../../types/pf2e';

/** Exact staff identity, not an arbitrary weapon or a label containing "staff". */
export function staffEquipmentSource(id:string|undefined){
 const e=id?lookupEquipment(id):undefined;
 return e?.type==='weapon'&&e.t.includes('staff')&&e.t.includes('magical')&&e.usage==='held-in-one-hand'&&lookupStaff(e.n)?e:undefined;
}
export function ordinaryStaffSource(i:InventoryItemEntry){
 const e=staffEquipmentSource(i.equipmentSourceId);
 return e&&i.quantity===1&&!i.linkedWeaponId&&!i.linkedShield&&!i.linkedConsumableId&&!i.invested&&i.name===e.n?e:undefined;
}
