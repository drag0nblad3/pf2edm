import {resolveBargainPurchase} from './campaigns/bargainHunter';
import type { CampaignState, DowntimeActivityRecord } from '../types/pf2e';
import { merchantStock, nextMerchantSession, merchantEquipmentLoot } from './merchantStock';
import {receiveItem} from './inventoryTransfer';
import {deliverVaultItems} from './campaigns/itemDelivery';
import {merchantCopper,validMerchantPurchaseId,validMerchantPurchaseIds} from './campaigns/merchantAccounting';
import { matchLootToConsumable } from '../data/outfitterCatalog';
type Result={ok:true;campaign:CampaignState;summary:string}|{ok:false;reason:string};
function recipient(c:CampaignState,id:string){return c.activePartyIds.includes(id)?c.roster.find(p=>p.id===id):undefined;}
/** Check live session stock and current funds in one campaign transaction. */
export function buyCampaignMerchantItem(c:CampaignState,offerId:string,pcId:string,purchaseId:string,timestamp:string):Result{
 return purchaseMerchantItem(c,offerId,pcId,purchaseId,timestamp);
}
/** Discount is private to the native bargain settlement, never a public
 * client-supplied price. List price remains the actual item value. */
function purchaseMerchantItem(c:CampaignState,offerId:string,pcId:string,purchaseId:string,timestamp:string,discountCopper=0):Result{
 if(c.activeSessionId)return {ok:false,reason:'Finish the active expedition before using the Lodge merchant.'};
 if(!validMerchantPurchaseId(purchaseId)||c.merchantPurchaseIds!==undefined&&!validMerchantPurchaseIds(c.merchantPurchaseIds))return {ok:false,reason:'Invalid merchant transaction.'};
 const pc=recipient(c,pcId);
 if(!pc)return {ok:false,reason:'Choose a current party member.'};
 const level=Math.max(1,...c.roster.filter(p=>c.activePartyIds.includes(p.id)).map(p=>p.level));
 const item=merchantStock(c.id,nextMerchantSession(c),level).find(i=>i.id===offerId);
 if(!item)return {ok:false,reason:'Item is not in current merchant stock.'};
 if(c.merchantPurchaseIds?.includes(purchaseId)||c.downtimeLog?.some(l=>l.id===purchaseId)||c.vaultItems?.some(v=>v.id===purchaseId)||c.roster.some(p=>p.consumables.some(s=>s.id===purchaseId)))return {ok:false,reason:'Purchase already recorded.'};
 const treasury=c.treasuryGp??24;
 const treasuryCopper=merchantCopper(treasury);
 const listCost=merchantCopper(item.priceGp);
 // Purchased and recovered supplies share the same native acquisition path.
 const supply=item.kind==='supply'?matchLootToConsumable(item.name,purchaseId,item.supply.catalogId):null;
 if(item.kind==='supply'&&!supply)return {ok:false,reason:'Supply acquisition unavailable.'};
 const purchasedSupply=supply?{...supply,id:purchaseId,priceGp:item.priceGp}:null;
 if(listCost===undefined||listCost<=0||!Number.isSafeInteger(discountCopper)||discountCopper<0||discountCopper>listCost)return {ok:false,reason:'Invalid merchant price.'};
 const cost=listCost-discountCopper;
 if(treasuryCopper===undefined||treasuryCopper<cost)return {ok:false,reason:'Insufficient party gold.'};
 const paid:CampaignState={...c,treasuryGp:(treasuryCopper-cost)/100};
 // Gear goes straight to its owner; what they cannot carry waits in the vault.
 const held:CampaignState=item.kind==='supply'?{...paid,roster:c.roster.map(p=>p.id===pcId?{...pc,consumables:[...pc.consumables,purchasedSupply!]}:p)}
  :deliverVaultItems({...paid,vaultItems:[...(c.vaultItems??[]),{...merchantEquipmentLoot(item,purchaseId,pcId),originSession:c.completedSessions.length,isConsumable:false}]});
 const summary='Bought '+item.name+' for '+pc.name+'.'+(discountCopper?' Bargain Hunter discount '+discountCopper/100+' gp.':'');
 const entry:DowntimeActivityRecord={id:purchaseId,timestamp,afterSessionNumber:c.completedSessions.length,characterId:pc.id,characterName:pc.name,activityType:'lodge_purchase',summary,goldDeltaGp:-cost/100};
 return {ok:true,summary,campaign:{...held,merchantPurchaseIds:[...(c.merchantPurchaseIds??[]),purchaseId],downtimeLog:[entry,...(c.downtimeLog??[])].slice(0,40)}};
}
export {prepareBargainPurchase,bargainPurchaseContext} from './campaigns/bargainHunter';
/** Internal settlement receives the actual Earn Income outcome, not a price from the UI. */
export function settleBargainMerchantPurchase(c:CampaignState,plan:import('./campaigns/bargainHunter').BargainPurchasePlan):CampaignState{
 const settled=resolveBargainPurchase(c,plan);
 if(!settled)return c;
 if(!settled.affordable)return settled.campaign;
 const bought=purchaseMerchantItem(settled.campaign,plan.offerId,plan.actorId,plan.purchaseId,plan.timestamp,settled.discountCopper);
 return bought.ok?bought.campaign:c;
}
/** Claim a source-pinned vault lot once. The new owner gets the item as it is
 * now: a weapon or suit keeps the runes still on it, never a mundane or a fresh copy. */
export function claimCampaignVaultItem(c:CampaignState,id:string,pcId:string):Result{
 if(c.activeSessionId)return {ok:false,reason:'Finish the active expedition before claiming vault items.'};
 const pc=recipient(c,pcId),matches=(c.vaultItems??[]).filter(v=>v.id===id),item=matches.length===1&&!matches[0].sold&&!matches[0].claimedByPcId?matches[0]:undefined;
 if(!pc||!item)return {ok:false,reason:'Item or active recipient unavailable.'};
 const doseId=item.isConsumable?'vault-'+item.id:undefined;
 if(doseId&&c.roster.some(p=>p.consumables?.some(i=>i.id===doseId||i.id.startsWith(doseId+'-'))))return {ok:false,reason:'Vault consumable already has a recorded owner.'};
 const received=receiveItem(pc,item);
 if(!received.ok)return received;
 return {ok:true,summary:'Claimed '+item.name+' for '+pc.name+'.',campaign:{...c,roster:c.roster.map(p=>p.id===pcId?received.sheet:p),vaultItems:c.vaultItems!.map(v=>v.id===id?{...v,sold:true,claimedByPcId:pcId}:v)}};
}
