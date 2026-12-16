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
function championSpecializedArmor(pc:CharacterSheet){
 if(pc.source!=='builder'||pc.className!=='Champion'||pc.level<7||
 !acquiredClassFeatureEdges(pc.className,pc.level).some(e=>e.id==='class-features:x5jaCJxsmD5sx3KB'&&e.level===7))return;
 const carrier=verifiedWornRuneCarrier(pc);
 if(!carrier?.equipmentSourceId||!carrier.armorRunes)return;
 const record=resolveEquipmentReference(carrier.equipmentSourceId,[],'armor');
 if(!record||!mundaneArmorRecord(record))return;
 return {group:record.group,category:record.category,potency:carrier.armorRunes.potency};
}
export function championArmorSpecializationResistances(pc:CharacterSheet){
 const armor=championSpecializedArmor(pc);
 return armor?armorSpecializationResistance(armor.group,armor.category,armor.potency):[];
}
/** Chain specialization is a critical-damage reduction, not a resistance. */
export function chainSpecializationLimit(group:string|undefined,category:string|undefined,potency:number):number{
 if(group!=='chain'||!Number.isInteger(potency)||potency<0||potency>3)return 0;
 return category==='medium'?4+potency:category==='heavy'?6+potency:0;
}
export function championChainSpecialization(pc:CharacterSheet):number|undefined{
 const armor=championSpecializedArmor(pc);
 return armor?chainSpecializationLimit(armor.group,armor.category,armor.potency)||undefined:undefined;
}
