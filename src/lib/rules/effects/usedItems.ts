import type {InventoryItemEntry} from '../../../types/pf2e';
/** An item used in the hand, rather than one worn, inked or strapped on. */
export const usedInHand=(usage:string):boolean=>usage.startsWith('held-in-');
/** Whether the item is where its owner can activate it. Outside an encounter
 * there is always time to take a stowed item in hand first; in one, the held
 * item's own link says whether it is in hand. */
export function carriedForUse(item:Pick<InventoryItemEntry,'carryState'|'category'>,usage:string):boolean{
 if(usedInHand(usage))return item.carryState==='held'||item.carryState==='stowed';
 return item.carryState==='worn'&&(usage==='worn armor')===(item.category==='armor');
}
