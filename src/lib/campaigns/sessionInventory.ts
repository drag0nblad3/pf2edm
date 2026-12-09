import type {CharacterSheet,ConsumableItem,CampaignVaultItem,SessionCompletionExtras} from '../../types/pf2e';
import {matchLootToConsumable} from '../../data/outfitterCatalog';

type Drop=SessionCompletionExtras['lootFound'][number];
/** Legacy encounter logs name the consumed supply, not its instance. Use one
 * stable allocation (carried pack, purchased pack, then found loot) everywhere.
 * Exact instance tokens, when supplied, take priority over the legacy label. */
export function sessionInventory(pc:Pick<CharacterSheet,'id'|'consumables'>,purchased:readonly ConsumableItem[],loot:readonly Drop[],used:readonly string[]){
 const sources=[
  ...(pc.consumables??[]).map(item=>({item,kind:'carried' as const})),
  ...purchased.map(item=>({item,kind:'purchased' as const})),
  ...loot.filter(drop=>drop.assignedToPcId===pc.id&&!drop.equipmentSourceId).flatMap(drop=>{
   const item=matchLootToConsumable(drop.name,drop.id);
   return item?[{item,kind:'loot' as const,dropId:drop.id}]:[];
  }),
 ];
 const rows=sources.map(row=>({...row,item:{...row.item,usedThisSession:Math.min(row.item.quantity,Math.max(0,row.item.usedThisSession??0))}}));
 const spend=(row:typeof rows[number])=>{row.item.usedThisSession++;};
 const available=(row:typeof rows[number])=>row.item.usedThisSession<row.item.quantity;
 for(const token of used){
  const row=rows.find(r=>available(r)&&r.item.id===token)??rows.find(r=>available(r)&&r.item.name===token);
  if(row)spend(row);
 }
 return rows;
}
export function remainingConsumable(item:ConsumableItem):ConsumableItem{
 return {...item,quantity:Math.max(0,item.quantity-item.usedThisSession),usedThisSession:0};
}
export function vaultConsumable(item:CampaignVaultItem):ConsumableItem|null{
 if(item.sold||item.equipmentSourceId)return null;
 const supply=matchLootToConsumable(item.name,'vault-'+item.id);
 if(!supply)return null;
 const quantity=item.remainingQuantity??supply.quantity;
 return Number.isSafeInteger(quantity)&&quantity>0&&quantity<=supply.quantity?{...supply,quantity}:null;
}
export function refundEligible(pc:Pick<CharacterSheet,'id'|'consumables'>,purchased:readonly ConsumableItem[],loot:readonly Drop[],used:readonly string[],itemId:string){
 const row=sessionInventory(pc,purchased,loot,used).find(r=>r.kind==='purchased'&&r.item.id===itemId);
 return !!row&&row.item.usedThisSession===0;
}

/** Keep historical chronicles human-readable; only active inventory accounting
 * needs instance identifiers. Unresolved legacy labels remain unchanged. */
export function consumableUseLabels(pc:Pick<CharacterSheet,'id'|'consumables'>,purchased:readonly ConsumableItem[],loot:readonly Drop[],used:readonly string[]){
 const rows=sessionInventory(pc,purchased,loot,[]);
 return used.map(token=>rows.find(row=>row.item.id===token)?.item.name??token);
}
