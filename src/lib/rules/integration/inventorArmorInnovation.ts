import type {CharacterSheet,Combatant,ImportedFeat,InventoryItemEntry} from '../../../types/pf2e';
import {ownsClassChoice} from '../imports/classChoiceAuthority';
import {lookupEquipment,mundaneArmorRecord} from '../../equipmentCompendium';
import {activeOverdrive} from './inventorOverdrive';

export const ARMOR_INNOVATION='class-features:fpwtpm8pdwO1I6MO';
export const HARMONIC_OSCILLATOR='class-features:dsy2w4LfjMIWgy5D';
const parent='class-features:jIAgXe2FetAKBwt7';
export const innovationSuits=[
 {id:'equipment:N42lmp3Ft6EsSvzg',name:'Power Suit'},
 {id:'equipment:56CTZheeNhNPpLo1',name:'Subterfuge Suit'},
] as const;
type Owner={id:string;className?:string;level:number;feats?:readonly ImportedFeat[]};
function chosenSuit(a:Owner){
 if(!ownsClassChoice(a,{className:'Inventor',level:1,parentId:parent,choiceId:ARMOR_INNOVATION,action:{id:HARMONIC_OSCILLATOR,cost:'passive'}}))return;
 const picks=a.feats?.filter(f=>f.publishedFeatSourceId===ARMOR_INNOVATION&&f.level===1&&f.actions==='passive')??[];
 return picks.length===1?innovationSuits.find(s=>s.id===picks[0].extra):undefined;
}
export function innovationArmorCatalog(a:Owner){
 const suit=chosenSuit(a),record=suit&&lookupEquipment(suit.id);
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
export function innovationArmorResistances(a:Combatant):{type:string;value:number}[]{
 if(!wornArmorInnovationId(a))return [];
 const active=activeOverdrive(a);
 const value=3+Math.floor(a.level/2)+(active&&active.option!=='failure'?2:0);
 return ['force','sonic'].map(type=>({type,value}));
}
