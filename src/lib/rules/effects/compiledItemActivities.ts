import {lookupEquipment,type EquipmentRecord} from '../../equipmentCompendium';
import type {ConsumableItem} from '../../../types/pf2e';
import type {CompiledEntry} from '../core/contracts';
import {itemEntries} from '../imports/compiledEntries';
import type {OwnedSaveAbility} from '../integration/reviewedSaveAbilityDefinition';

/** Prefix of a save activity that uses its item up; the item's ID follows. */
export const ITEM_ACTIVITY='item:activity:';
/** What the item is, rather than what its effect does. */
const makings=new Set(['consumable','alchemical','expandable','gadget','potion','elixir','splash']);
const magic=['arcane','divine','occult','primal','magical'];
type ItemActivity=Omit<OwnedSaveAbility,'owner'|'consumeItem'>;
function activityOf(entry:CompiledEntry):[string,ItemActivity][]{
 const action=entry.actions.find(a=>a.automation==='automated'),effect=action?.effects[0];
 // A lasting item's power is one of its uses (wornUses.ts), not the item spent.
 if(!action||effect?.type!=='save.activity'||action.id!==entry.sourceId+'/action')return [];
 const id=ITEM_ACTIVITY+entry.sourceId,traits=(action.traits.action??[]).map(t=>t.id).filter(t=>!makings.has(t));
 return [[entry.sourceId,{id,source:{id,kind:'item',name:action.source.name,origin:entry.sourceId},
  actions:action.costs.find(c=>c.resource==='actions')!.amount as 1|2|3,traits,magical:traits.some(t=>magic.includes(t)),
  // Checked in full by the live definition validator before any use.
  ...effect.data as unknown as Omit<ItemActivity,'id'|'source'|'actions'|'traits'|'magical'>}]];
}
/** Eggs, ampoules and beads: one save against an area, and the item is gone. */
const compiled:ReadonlyMap<string,ItemActivity>=new Map(itemEntries.flatMap(activityOf));
export const itemSaveActivity=(sourceId:string|undefined):ItemActivity|undefined=>sourceId===undefined?undefined:compiled.get(sourceId);
export const isActivityItem=(item:ConsumableItem|undefined):boolean=>!!item&&item.category==='other'&&!!itemSaveActivity(item.equipmentSourceId)&&!item.infused&&!item.healFormula&&!item.damageFormula;
export function activityItemStock(record:EquipmentRecord|undefined,id:string,quantity:number):ConsumableItem|undefined{
 if(!record||lookupEquipment(record.id)!==record||!itemSaveActivity(record.id)||!Number.isSafeInteger(quantity)||quantity<1)return;
 return {id,name:record.n,equipmentSourceId:record.id,category:'other',quantity,usedThisSession:0,itemLevel:record.l,traits:record.t};
}
/** It surrounds a square it was thrown to, not its user. */
export const thrownEmanation=(t:OwnedSaveAbility['target']):boolean=>t.kind==='area'&&t.shape==='emanation'&&t.rangeFt!==t.sizeFt;
