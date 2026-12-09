import type {CharacterSheet,InventoryItemEntry} from '../../types/pf2e';
import {ensureCharacterInventory} from '../inventorySynthesis';
import {lookupEquipment} from '../equipmentCompendium';

export type RecoveryToolkit='healing'|'repair';
// Exact published standard and improved equipment records, not display-name
// permission. Bonus projection for improved tools is separately scoped.
const sources:Record<RecoveryToolkit,readonly string[]>={
 healing:['equipment:s1vB3HdXjMigYAnY','equipment:SGkOHFyBbzWdBk8D'],
 repair:['equipment:vLGDUFrg4yGzpTQX','equipment:aDsdYMPpVc8hOnM5'],
};
function accessible(items:readonly InventoryItemEntry[],item:InventoryItemEntry):boolean{
 if(item.carryState==='dropped'||!Number.isSafeInteger(item.quantity)||item.quantity<1)return false;
 // Recovery is outside combat: a worn, held or stowed toolkit can be used,
 // including a tool packed inside an accessible carried container.
 const visited=new Set([item.id]);
 let parent=item.containerId;
 while(parent){
  if(visited.has(parent))return false;
  visited.add(parent);
  const matches=items.filter(i=>i.id===parent),container=matches[0];
  if(matches.length!==1||container.category!=='container'||container.carryState==='dropped'||container.quantity!==1)return false;
  parent=container.containerId;
 }
 return true;
}
/** The expedition can share its actual carried tools during a recovery
 * activity. This never creates, spends or transfers permanent ownership. */
export function partyRecoveryToolkit(party:readonly CharacterSheet[],kind:RecoveryToolkit){
 for(const owner of party){
  const items=ensureCharacterInventory(owner);
  for(const item of items){
   const id=item.equipmentSourceId;
   if(!id||!sources[kind].includes(id)||lookupEquipment(id)?.type!=='equipment'||!accessible(items,item))continue;
   if(items.filter(i=>i.id===item.id).length!==1)continue;
   return {ownerId:owner.id,itemId:item.id,sourceId:id};
  }
 }
 return undefined;
}
