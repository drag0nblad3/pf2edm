import {verifiedOwnedRecord} from '../imports/ownedRuleAdmission';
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
/** Armor Specialist and Unshaken in Iron cover every armor the sheet is
 * trained in. Hellknight Preferment names its own suits and is not here. */
const specialistFeats=new Set(['feats:7NdMHszAiiveihoW','feats:d4B8uKyffvnkzUOw']);
const trainedArmor=(pc:CharacterSheet,category:string):boolean=>(pc.sheetDetails?.proficiencies?.armor?.[category as 'medium'|'heavy']??0)>0;
function specializedArmor(pc:CharacterSheet){
 if(pc.source!=='builder')return;
 const champion=pc.className==='Champion'&&pc.level>=7&&acquiredClassFeatureEdges(pc.className,pc.level).some(e=>e.id==='class-features:x5jaCJxsmD5sx3KB'&&e.level===7);
 const specialist=pc.feats.some(f=>{const found=specialistFeats.has(f.publishedFeatSourceId??'')&&verifiedOwnedRecord({...pc,side:'pc'},f);return !!found&&!('code' in found);});
 if(!champion&&!specialist)return;
 const carrier=verifiedWornRuneCarrier(pc);
 if(!carrier?.equipmentSourceId||!carrier.armorRunes)return;
 const record=resolveEquipmentReference(carrier.equipmentSourceId,[],'armor');
 if(!record||!mundaneArmorRecord(record)||!champion&&!trainedArmor(pc,record.category??''))return;
 return {group:record.group,category:record.category,potency:carrier.armorRunes.potency};
}
export function ownedArmorSpecializationResistances(pc:CharacterSheet){
 const armor=specializedArmor(pc);
 return armor?armorSpecializationResistance(armor.group,armor.category,armor.potency):[];
}
/** Chain specialization is a critical-damage reduction, not a resistance. */
export function chainSpecializationLimit(group:string|undefined,category:string|undefined,potency:number):number{
 if(group!=='chain'||!Number.isInteger(potency)||potency<0||potency>3)return 0;
 return category==='medium'?4+potency:category==='heavy'?6+potency:0;
}
export function ownedChainSpecialization(pc:CharacterSheet):number|undefined{
 const armor=specializedArmor(pc);
 return armor?chainSpecializationLimit(armor.group,armor.category,armor.potency)||undefined:undefined;
}
