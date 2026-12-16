import type {CharacterSheet} from '../../../types/pf2e';
import {acquiredClassFeatureEdges} from '../../compendium/classFeatureIdentity';
import {verifiedWornRuneCarrier} from '../../inventoryArmor';
import {resolveEquipmentReference,mundaneArmorRecord} from '../../equipmentCompendium';

/** Ordinary armor specialization resistance. Use the actual worn suit and
 * its owned potency, never a class's default armor or an inferred rune. 
 * Chain's critical-only reduction has a pre-doubling floor and is not IWR. */
export function armorSpecializationResistance(group:string|undefined,category:string|undefined,potency:number){
 if(!['medium','heavy'].includes(category??'')||!Number.isInteger(potency)||potency<0||potency>3)return [];
 const type=group==='plate'?'slashing':group==='leather'?'bludgeoning':group==='composite'?'piercing':undefined;
 return type?[{type,value:(category==='heavy'?2:1)+potency}]:[];
}
export function championArmorSpecializationResistances(pc:CharacterSheet){
 if(pc.source!=='builder'||pc.className!=='Champion'||pc.level<7||
 !acquiredClassFeatureEdges(pc.className,pc.level).some(e=>e.id==='class-features:x5jaCJxsmD5sx3KB'&&e.level===7))return [];
 const carrier=verifiedWornRuneCarrier(pc);
 if(!carrier?.equipmentSourceId||!carrier.armorRunes)return [];
 const record=resolveEquipmentReference(carrier.equipmentSourceId,[],'armor');
 if(!mundaneArmorRecord(record))return [];
 return armorSpecializationResistance(record?.group,record?.category,carrier.armorRunes.potency);
}
