import { lookupEquipment, lookupEquipmentByName } from '../equipmentCompendium';
/** Reference linkage does not establish equipment ownership or grant mechanics. */
export function linkLootReference<T extends {name:string;equipmentSourceId?:string;equipmentCompendiumId?:string}>(item:T):T & {equipmentCompendiumId?:string}{
 const explicit=item.equipmentCompendiumId??item.equipmentSourceId;
 const hit=explicit?lookupEquipment(explicit):lookupEquipmentByName(item.name);
 return hit?{...item,equipmentCompendiumId:hit.id}:item;
}
