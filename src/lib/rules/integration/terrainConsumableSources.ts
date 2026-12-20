import type {ConsumableItem} from '../../../types/pf2e';
import {lookupEquipment,type EquipmentRecord} from '../../equipmentCompendium';

export const TERRAIN_CONSUMABLE='basic:activate-terrain-consumable',TERRAIN_CONSUMABLE_EFFECT='equipment.terrain-consumable';
const radii:Readonly<Record<string,number>>={'equipment:MoBlVd36uD9xVvZC':5,'equipment:ehss8yPTXxiUdVlJ':20};
export function smokeBallRadius(id:unknown){
 if(typeof id!=='string'||!Object.hasOwn(radii,id))return;
 const s=lookupEquipment(id),radius=radii[id];
 if(s?.category==='other'&&s.type==='consumable'&&s.usage==='held-in-two-hands'&&s.t.includes('consumable')&&(s.stats.uses as {max?:number})?.max===1&&s.d.startsWith('Activate 1 (manipulate)\n')&&s.d.includes('@Template[burst|distance:'+radius+']'))return radius;
}
export function smokeBallStock(s:EquipmentRecord|undefined,id:string,quantity:number):ConsumableItem|undefined{
 if(!s||!smokeBallRadius(s.id)||!Number.isSafeInteger(quantity)||quantity<1)return;
 return {id,name:s.n,equipmentSourceId:s.id,category:'other',quantity,usedThisSession:0,itemLevel:s.l,traits:s.t};
}
