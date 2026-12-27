import {decodeConsumableUse,consumableUseLabel} from './sessionConsumables';
import type {CharacterSheet,ConsumableItem,CampaignVaultItem,SessionCompletionExtras} from '../../types/pf2e';
import {lootConsumable,matchLootToConsumable} from '../../data/outfitterCatalog';

type Drop=SessionCompletionExtras['lootFound'][number];
/** Legacy encounter logs name the consumed supply, not its instance. Use one
 * stable allocation (carried pack, purchased pack, then found loot) everywhere.
 * Exact instance tokens, when supplied, take priority over the legacy label. */
export function sessionInventory(pc:Pick<CharacterSheet,'id'|'consumables'>,purchased:readonly ConsumableItem[],loot:readonly Drop[],used:readonly string[]){
 const sources=[
  ...(pc.consumables??[]).map(item=>({item,kind:'carried' as const})),
  ...purchased.map(item=>({item,kind:'purchased' as const})),
  ...loot.filter(drop=>!drop.delivered&&drop.assignedToPcId===pc.id).flatMap(drop=>{
   const item=lootConsumable(drop);
   return item?[{item:{...item,quantity:drop.quantity??item.quantity},kind:'loot' as const,dropId:drop.id}]:[];
  }),
 ];
 const rows=sources.map(row=>({...row,item:{...row.item,usedThisSession:Math.min(row.item.quantity,Math.max(0,row.item.usedThisSession??0))}}));
 const spend=(row:typeof rows[number])=>{row.item.usedThisSession++;};
 const available=(row:typeof rows[number])=>row.item.usedThisSession<row.item.quantity;
 for(const token of used){
  const exact=decodeConsumableUse(token);
  const row=exact?rows.find(r=>available(r)&&r.item.id===exact.id&&r.item.name===exact.name):token.startsWith('@pf2edm:consumable:')?undefined:rows.find(r=>available(r)&&r.item.id===token)??rows.find(r=>available(r)&&r.item.name===token);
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
 const quantity=item.remainingQuantity??item.quantity??supply.quantity;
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
 return used.map(token=>rows.find(row=>row.item.id===token)?.item.name??consumableUseLabel(token));
}

/** Preserve existing authored cash-denominated rewards. Only the reward
 * sources that formerly paid a numeric gp label use this compatibility rule;
 * a merchant price or a loot description is not itself a cash payment. */
export function rewardCashGp(drop:Pick<Drop,'name'|'gpValue'|'equipmentSourceId'>):number{
 if(drop.equipmentSourceId||!Number.isFinite(drop.gpValue)||drop.gpValue<=0)return 0;
 const match=drop.name.match(/(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*gp\b/i);
 return match?Math.round(Math.min(Number(match[1].replace(/,/g,'')),drop.gpValue)*100)/100:0;
}
export function vaultRewardValue(drop:Drop):number|null{
 const value=Number.isFinite(drop.gpValue)?Math.max(0,drop.gpValue):0;
 // Older active checkpoints already received these three payouts. Do not
 // credit them again; match the historical integer parsing on legacy rows.
 const legacyPaid=!drop.equipmentSourceId&&/^(drop-|puzzle-loot-|infil-loot-)/.test(drop.id)
   ? Number(drop.name.match(/(\d+)\s*gp/i)?.[1]??0):0;
 const paid=drop.creditedGoldGp===undefined?legacyPaid:Number.isFinite(drop.creditedGoldGp)?Math.max(0,drop.creditedGoldGp):0;
 const remainder=Math.round(Math.max(0,value-paid)*100)/100;
 return paid>0&&remainder===0?null:remainder;
}
