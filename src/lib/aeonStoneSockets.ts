import type {InventoryItemEntry} from '../types/pf2e';
import {lookupEquipment} from './equipmentCompendium';

/** A socket links two unique physical instances, not names or stacks. */
export function isAeonStone(item:InventoryItemEntry):boolean{
 const source=item.equipmentSourceId&&lookupEquipment(item.equipmentSourceId);
 return !!source&&source.type==='equipment'&&source.t.includes('invested')&&source.n.startsWith('Aeon Stone (')&&source.n===item.name;
}
export function isWayfinder(item:InventoryItemEntry):boolean{
 return item.equipmentSourceId==='equipment:gbwr57aT9ou8yKWT'&&item.name==='Wayfinder';
}
export function socketPairs(items:readonly InventoryItemEntry[]){
 return items.flatMap(stone=>{
  if(!stone.aeonSocketId||!isAeonStone(stone)||stone.quantity!==1||stone.containerId||stone.carryState!=='worn'||items.filter(i=>i.id===stone.id).length!==1)return [];
  const matches=items.filter(i=>i.id===stone.aeonSocketId),host=matches[0];
  if(matches.length!==1||!isWayfinder(host)||host.quantity!==1||host.containerId||host.carryState!=='worn'||items.filter(i=>i.aeonSocketId===host.id).length!==1)return [];
  return [{stone,host}];
 });
}
export function investedSocketPairs(items:readonly InventoryItemEntry[]){
 return socketPairs(items).filter(({stone,host})=>stone.invested&&host.invested);
}
export function resonantStone(items:readonly InventoryItemEntry[]):InventoryItemEntry|undefined{
 const pairs=investedSocketPairs(items);
 return pairs.length===1?pairs[0].stone:undefined;
}
export function wayfinderInterference(items:readonly InventoryItemEntry[],id:string):boolean{
 const pairs=investedSocketPairs(items);
 return pairs.length>1&&pairs.some(p=>p.host.id===id);
}
