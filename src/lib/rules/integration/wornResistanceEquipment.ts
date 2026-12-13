import type {Combatant,InventoryItemEntry} from '../../../types/pf2e';
import {lookupEquipment} from '../../equipmentCompendium';
import {resonantStone} from '../../aeonStoneSockets';

/** Worn passive equipment effects use the same physical link and source
 * validation. Triggered activations are intentionally separate. */
const profiles:Readonly<Record<string,{type?:string;value?:number;healingAmplification?:true;persistentResistance?:number;friendlySplashResistance?:number;swarmPhysicalResistance?:number;evidence:string}>>={
 'equipment:99B5wzvBZ8jZ4Ie7':{type:'fire',value:5,evidence:'While wearing this cloak, you have resistance 5 to fire.'},
 'equipment:azZNewz2sEWwZwtZ':{type:'mental',value:5,evidence:'The resolute mind wrap grants you mental resistance 5.'},
 'equipment:vQxQStEySU3IcjE7':{type:'fire',value:5,evidence:'When wearing these gloves, you gain fire resistance 5.'},
 'equipment:Uc88bGfysDAeaAD8':{friendlySplashResistance:3,evidence:'resistance 3 to splash damage from your own alchemical items and those of your allies'},
 'equipment:LD2cFdr3IntL71oP':{friendlySplashResistance:10,evidence:'resistance 10 to splash damage from your own alchemical items and those of your allies'},
 'equipment:dPQhe0tAa5LkPFoW':{swarmPhysicalResistance:10,evidence:'resistance 10 to physical damage from swarm creatures'},
 'equipment:xwX93cp1GiTwgtBj':{persistentResistance:3,evidence:'You gain resistance 3 to persistent damage. At the end of any turn where the persistent damage can\'t overcome this resistance, end that condition.'},
 'equipment:ZtiSyJMXellZRPRB':{healingAmplification:true,evidence:'Whenever you regain Hit Points, you regain an additional 1 Hit Point for each 10 Hit Points regained (minimum 1 additional Hit Point).'},
};
function profile(id:string|undefined){
 if(!id||!Object.hasOwn(profiles,id))return;
 const source=lookupEquipment(id),row=profiles[id];
 if(source?.type!=='equipment'||!source.usage?.startsWith('worn')||!source.t.includes('invested')||!source.d.includes(row.evidence))return;
 return {source,row};
}
export function wornPassiveSource(item:InventoryItemEntry,items:readonly InventoryItemEntry[]){
 const p=profile(item.equipmentSourceId);
 if(!p||item.name!==p.source.n||item.quantity!==1||item.carryState!=='worn'||!item.invested||item.containerId||item.linkedConsumableId||item.linkedWeaponId||item.linkedShield)return;
 const resonant=!!item.aeonSocketId&&resonantStone(items)?.id===item.id;
 if(item.aeonSocketId&&!resonant)return;
 return {id:p.source.id,...(resonant&&p.row.healingAmplification?{resonant:true as const}:{})};
}
type Owner=Partial<Pick<Combatant,'side'|'masterCombatantId'|'carriedItems'|'heldItemHands'>>;
function activePassives(actor:Owner){
 if(actor.side!=='pc'||actor.masterCombatantId)return [];
 const items=actor.carriedItems??[];
 return items.flatMap(i=>{
  const p=profile(i.wornPassiveSourceId);
  return p&&p.source.n===i.name&&!i.drawAllowed&&!i.borrowed&&!i.initialContainerId&&!actor.heldItemHands?.[i.id]&&items.filter(k=>k.id===i.id).length===1?[{...p,resonant:i.wornPassiveResonant===true}]:[];
 });
}
/** Encounter-start links are checked against the actual sheet. Resistance
 * uses the common strongest-value IWR owner. */
export function wornEquipmentResistances(actor:Owner){
 return activePassives(actor).flatMap(({row,source,resonant})=>row.type&&row.value!==undefined?[{type:row.type,value:row.value}]:
  row.healingAmplification&&resonant&&source.d.includes('The resonant power grants you resistance 5 to void damage.')?[{type:'void',value:5}]:[]);
}
/** Only increase actual restored HP, not a rolled amount that exceeded the
 * recipient's healing cap. Repeated copies do not multiply the same effect. */
export function wornHealingAmplification(actor:Owner,restored:number):number{
 return Number.isSafeInteger(restored)&&restored>0&&activePassives(actor).some(p=>p.row.healingAmplification)?Math.max(1,Math.floor(restored/10)):0;
}

/** Applies to persistent ticks only; never project as ordinary damage resistance. */
export function wornPersistentResistance(actor:Owner):number{
 return Math.max(0,...activePassives(actor).map(p=>p.row.persistentResistance??0));
}

/** Scoped damage defenses require the authoritative source and event context. */
export function wornContextualResistances(actor:Owner,source:Pick<Combatant,'side'|'traits'>|undefined,context:{alchemicalSplash?:true;direct:boolean;damageType:string}){
 if(!source||!context.direct)return [];
 const active=activePassives(actor);
 const splash=source.side===actor.side&&context.alchemicalSplash===true?Math.max(0,...active.map(p=>p.row.friendlySplashResistance??0)):0;
 const swarm=source.traits?.some(t=>t.trim().toLowerCase()==='swarm')?Math.max(0,...active.map(p=>p.row.swarmPhysicalResistance??0)):0;
 return [...(splash?[{type:context.damageType,value:splash}]:[]),...(swarm?[{type:'physical',value:swarm}]:[])];
}
