import type {CharacterSheet,Combatant,ImportedFeat,InventoryItemEntry} from '../../../types/pf2e';
import {ownsClassChoice} from '../imports/classChoiceAuthority';
import type {NumericModifier} from '../resolution/modifiers';
import {lookupEquipment,mundaneArmorRecord} from '../../equipmentCompendium';

export const ARMOR_INNOVATION='class-features:fpwtpm8pdwO1I6MO';
export const HARMONIC_OSCILLATOR='class-features:dsy2w4LfjMIWgy5D';
const parent='class-features:jIAgXe2FetAKBwt7';
export const innovationSuits=[
 {id:'equipment:N42lmp3Ft6EsSvzg',name:'Power Suit'},
 {id:'equipment:56CTZheeNhNPpLo1',name:'Subterfuge Suit'},
] as const;
/** Exact level-one choices, with data for the already supported resistance
 * and typed-statistic primitives. Restricted suits are explicit. */
type ArmorModification={id:string;name:string;suit?:string;resistance?:{types:string[];base:number;overdriveBonus?:number;otherworldly?:true};modifier?:{selector:string;type:'status'|'circumstance';base:number;overdrive:number;master?:number}};
export const armorModifications:readonly ArmorModification[]=[
 {id:HARMONIC_OSCILLATOR,name:'Harmonic Oscillator',resistance:{types:['force','sonic'],base:3,overdriveBonus:2}},
 {id:'class-features:xndlv9T3JgYYUtf8',name:'Metallic Reactance',resistance:{types:['acid','electricity'],base:3,overdriveBonus:2}},
 {id:'class-features:5Xj38QeMKcFdrzqH',name:'Phlogistonic Regulator',resistance:{types:['cold','fire'],base:0,overdriveBonus:2}},
 {id:'class-features:sTWY6PLqr1X7icgZ',name:'Speed Boosters',modifier:{selector:'land-speed',type:'status',base:5,overdrive:10}},
 {id:'class-features:OkxoJWrOXhM25mhi',name:'Muscular Exoskeleton',suit:innovationSuits[0].id,modifier:{selector:'athletics',type:'circumstance',base:0,overdrive:1,master:2}},
 {id:'class-features:X3TtVdNhrydeQ3SX',name:'Subtle Dampeners',suit:innovationSuits[1].id,modifier:{selector:'stealth',type:'circumstance',base:0,overdrive:1,master:2}},
 {id:'class-features:jHE4fPwU0sSIAjMo',name:'Otherworldly Protection',resistance:{types:['spirit'],base:3,otherworldly:true}},
];
type Owner={id:string;className?:string;level:number;feats?:readonly ImportedFeat[]};
function chosenSuit(a:Owner){
 const picks=a.feats?.filter(f=>f.publishedFeatSourceId===ARMOR_INNOVATION&&f.level===1&&f.actions==='passive')??[];
 const suit=picks.length===1?innovationSuits.find(s=>s.id===picks[0].extra):undefined;
 if(!suit)return;
 const mods=armorModifications.filter(m=>ownsClassChoice(a,{className:'Inventor',level:1,parentId:parent,choiceId:ARMOR_INNOVATION,action:{id:m.id,cost:'passive'}}));
 if(mods.length!==1||mods[0].suit&&mods[0].suit!==suit.id)return;
 return {suit,modification:mods[0]};
}
export function innovationArmorCatalog(a:Owner){
 const suit=chosenSuit(a)?.suit,record=suit&&lookupEquipment(suit.id);
 return record?.l===0&&record.ra==='unique'&&record.category==='medium'?mundaneArmorRecord(record):undefined;
}
export function initialArmorInnovation(pc:CharacterSheet):CharacterSheet{
 if(pc.source!=='builder')return pc;
 const suit=innovationArmorCatalog(pc);
 if(!suit)return pc;
 const rows=pc.inventory?.filter(i=>i.category==='armor'&&i.equipmentSourceId===suit.id&&i.carryState==='worn'&&i.quantity===1)??[];
 if(rows.length!==1)return pc;
 return {...pc,armorInnovationItemId:rows[0].id,inventory:pc.inventory?.map(i=>i.id===rows[0].id?{...i,armorRunes:{potency:0,resilient:0}}:i)};
}
export function ownedArmorInnovation(pc:CharacterSheet):InventoryItemEntry|undefined{
 const suit=innovationArmorCatalog(pc),rows=pc.inventory?.filter(i=>i.id===pc.armorInnovationItemId)??[];
 return suit&&rows.length===1&&rows[0].equipmentSourceId===suit.id&&rows[0].quantity===1&&rows[0].category==='armor'&&rows[0].carryState!=='dropped'?rows[0]:undefined;
}
export function wornArmorInnovationId(a:Combatant):string|undefined{
 const suit=innovationArmorCatalog(a);
 return a.side==='pc'&&!a.masterCombatantId&&suit&&a.armorCheck?.sourceId===suit.id&&a.armorCheck.grantedItemId?a.armorCheck.grantedItemId:undefined;
}
export function innovationArmorResistances(a:Combatant,overdriveActive=false):{type:string;value:number}[]{
 if(!wornArmorInnovationId(a))return [];
 const resistance=chosenSuit(a)?.modification.resistance;
 if(!resistance)return [];
 const value=resistance.base+Math.floor(a.level/2)+(overdriveActive?(resistance.overdriveBonus??0):0);
 const types=[...resistance.types];
 if(resistance.otherworldly){
  types.push(a.voidHealing?'vitality':'void');
  // Positive wearer facts are captured from the owning sheet, never inferred
  // from the source of an incoming sanctified attack or a feat name.
  const sanctification=a.armorCheck?.wearerSanctification;
  if(sanctification==='holy')types.push('unholy');
  if(sanctification==='unholy')types.push('holy');
 }
 return value>0?types.map(type=>({type,value})):[];
}
/** Same typed modifier pipeline as other live statistic contributions. */
export function innovationArmorModifiers(a:Combatant,selector:string,overdriveActive=false):NumericModifier[]{
 if(!wornArmorInnovationId(a))return [];
 const m=chosenSuit(a)?.modification,rule=m?.modifier;
 if(!m||!rule||rule.selector!==selector)return [];
 const value=overdriveActive?(rule.master!==undefined&&(a.skillRanks?.crafting??0)>=6?rule.master:rule.overdrive):rule.base;
 return value?[{source:m.id,type:rule.type,value}]:[];
}
