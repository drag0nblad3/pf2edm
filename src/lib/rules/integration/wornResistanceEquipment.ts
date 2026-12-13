import type {Combatant,InventoryItemEntry} from '../../../types/pf2e';
import {lookupEquipment} from '../../equipmentCompendium';

/** Passive resistance only. Triggered item activations remain separate. */
const profiles:Readonly<Record<string,{type:string;value:number;evidence:string}>>={
 'equipment:99B5wzvBZ8jZ4Ie7':{type:'fire',value:5,evidence:'While wearing this cloak, you have resistance 5 to fire.'},
 'equipment:azZNewz2sEWwZwtZ':{type:'mental',value:5,evidence:'The resolute mind wrap grants you mental resistance 5.'},
};
function profile(id:string|undefined){
 if(!id||!Object.hasOwn(profiles,id))return;
 const source=lookupEquipment(id),row=profiles[id];
 if(source?.type!=='equipment'||!source.usage?.startsWith('worn')||!source.t.includes('invested')||!source.d.includes(row.evidence))return;
 return {source,row};
}
export function wornResistanceSource(item:InventoryItemEntry){
 const p=profile(item.equipmentSourceId);
 return p&&item.name===p.source.n&&item.quantity===1&&item.carryState==='worn'&&item.invested&&!item.containerId&&!item.linkedConsumableId&&!item.linkedWeaponId&&!item.linkedShield?p.source.id:undefined;
}
/** Encounter-start carried links are checked against the actual sheet, not
 * names or persisted damage totals. Stacking stays with the common IWR owner. */
export function wornEquipmentResistances(actor:Partial<Pick<Combatant,'side'|'masterCombatantId'|'carriedItems'|'heldItemHands'>>){
 if(actor.side!=='pc'||actor.masterCombatantId)return [];
 const items=actor.carriedItems??[];
 return items.flatMap(i=>{
  const p=profile(i.wornResistanceSourceId);
  return p&&p.source.n===i.name&&!i.drawAllowed&&!i.borrowed&&!i.initialContainerId&&!actor.heldItemHands?.[i.id]&&items.filter(k=>k.id===i.id).length===1?[{type:p.row.type,value:p.row.value}]:[];
 });
}
