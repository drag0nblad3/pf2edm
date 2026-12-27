import {resolveBargainPurchase} from './campaigns/bargainHunter';
import type { CampaignState, CharacterSheet, DowntimeActivityRecord } from '../types/pf2e';
import { merchantStock, nextMerchantSession, merchantEquipmentLoot } from './merchantStock';
import { addInventoryItem } from './inventoryState';
import { purchaseInventoryItem, readRecordedWallet, walletCopper, copperToWallet } from './characterWallet';
import { lookupEquipment } from './equipmentCompendium';
import {claimedCondition,isLooseRune} from './vaultCarriers';
import {merchantCopper,validMerchantPurchaseId,validMerchantPurchaseIds} from './campaigns/merchantAccounting';
import {reviewedCraftConsumable} from './campaigns/craftConsumables';
import { matchLootToConsumable } from '../data/outfitterCatalog';
export type MerchantFunding='treasury'|'personal';
type Result={ok:true;campaign:CampaignState;summary:string}|{ok:false;reason:string};
function recipient(c:CampaignState,id:string){return c.activePartyIds.includes(id)?c.roster.find(p=>p.id===id):undefined;}
/** Check live session stock and current funds in one campaign transaction. */
export function buyCampaignMerchantItem(c:CampaignState,offerId:string,pcId:string,funding:MerchantFunding,purchaseId:string,timestamp:string):Result{
 return purchaseMerchantItem(c,offerId,pcId,funding,purchaseId,timestamp);
}
/** Discount is private to the native bargain settlement, never a public
 * client-supplied price. List price remains the actual item value. */
function purchaseMerchantItem(c:CampaignState,offerId:string,pcId:string,funding:MerchantFunding,purchaseId:string,timestamp:string,discountCopper=0):Result{
 if(c.activeSessionId)return {ok:false,reason:'Finish the active expedition before using the Lodge merchant.'};
 if(!validMerchantPurchaseId(purchaseId)||!['personal','treasury'].includes(funding)||c.merchantPurchaseIds!==undefined&&!validMerchantPurchaseIds(c.merchantPurchaseIds))return {ok:false,reason:'Invalid merchant transaction.'};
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
 if(listCost===undefined||listCost<=0||!Number.isSafeInteger(discountCopper)||discountCopper<0||discountCopper>listCost||funding==='personal'&&discountCopper!==0)return {ok:false,reason:'Invalid merchant price.'};
 const cost=listCost-discountCopper;
 let updated:CharacterSheet=pc;
 let vault=c.vaultItems;
 if(funding==='personal'){
   const wallet=readRecordedWallet(pc.sheetDetails?.currency);
   if(!wallet)return {ok:false,reason:'Personal balance is not fully recorded.'};
   const balance=walletCopper(wallet)!;
   if(balance<cost)return {ok:false,reason:'Insufficient personal funds.'};
   if(item.kind==='equipment'){
    const result=purchaseInventoryItem(pc,{name:item.name,equipmentSourceId:item.equipment.id,quantity:item.pricePer,carryState:'stowed'});
    if(!result.ok)return result;
    if(walletCopper(readRecordedWallet(result.sheet.sheetDetails?.currency)!)!==balance-cost)return {ok:false,reason:'Merchant and equipment prices disagree.'};
    updated=result.sheet;
   }else updated={...pc,consumables:[...pc.consumables,purchasedSupply!],sheetDetails:{...pc.sheetDetails,currency:copperToWallet(balance-cost)}};
 }else{
   if(treasuryCopper===undefined||treasuryCopper<cost)return {ok:false,reason:'Insufficient treasury funds.'};
   if(item.kind==='supply')updated={...pc,consumables:[...pc.consumables,purchasedSupply!]};
   else vault=[...(vault??[]),{...merchantEquipmentLoot(item,purchaseId,pcId),originSession:c.completedSessions.length,isConsumable:false}];
 }
 const summary=(funding==='personal'?'Purchased with personal funds: ':'Requisitioned from treasury: ')+item.name+' for '+pc.name+'.'+(discountCopper?' Bargain Hunter discount '+discountCopper/100+' gp.':'');
 const entry:DowntimeActivityRecord={id:purchaseId,timestamp,afterSessionNumber:c.completedSessions.length,characterId:pc.id,characterName:pc.name,activityType:'lodge_purchase',summary,goldDeltaGp:funding==='treasury'?-cost/100:0,personalGoldDeltaGp:funding==='personal'?-item.priceGp:undefined};
 return {ok:true,summary,campaign:{...c,roster:c.roster.map(p=>p.id===pcId?updated:p),treasuryGp:funding==='treasury'?(treasuryCopper!-cost)/100:c.treasuryGp,vaultItems:vault,merchantPurchaseIds:[...(c.merchantPurchaseIds??[]),purchaseId],downtimeLog:[entry,...(c.downtimeLog??[])].slice(0,40)}};
}
export {prepareBargainPurchase,bargainPurchaseContext} from './campaigns/bargainHunter';
/** Internal settlement receives the actual Earn Income outcome, not a price from the UI. */
export function settleBargainMerchantPurchase(c:CampaignState,plan:import('./campaigns/bargainHunter').BargainPurchasePlan):CampaignState{
 const settled=resolveBargainPurchase(c,plan);
 if(!settled)return c;
 if(!settled.affordable)return settled.campaign;
 const bought=purchaseMerchantItem(settled.campaign,plan.offerId,plan.actorId,'treasury',plan.purchaseId,plan.timestamp,settled.discountCopper);
 return bought.ok?bought.campaign:c;
}
/** Claim a source-pinned vault lot once. The new owner gets the item as it is
 * now: a weapon or suit keeps the runes still on it, never a mundane or a fresh copy. */
export function claimCampaignVaultItem(c:CampaignState,id:string,pcId:string):Result{
 if(c.activeSessionId)return {ok:false,reason:'Finish the active expedition before claiming vault items.'};
 const pc=recipient(c,pcId),matches=(c.vaultItems??[]).filter(v=>v.id===id),item=matches.length===1&&!matches[0].sold&&!matches[0].claimedByPcId?matches[0]:undefined;
 if(!pc||!item)return {ok:false,reason:'Item or active recipient unavailable.'};
 if(item.assignedToPcId&&item.assignedToPcId!==pcId)return {ok:false,reason:'Assign the vault item to the intended recipient first.'};
 let updated:CharacterSheet;
 if(item.equipmentSourceId){
   const source=lookupEquipment(item.equipmentSourceId);
   const quantity=item.quantity??(source?.pricePer===1?1:source&&item.name===source.n+' (lot of '+source.pricePer+')'?source.pricePer:undefined);
   if(!source||!quantity||!Number.isSafeInteger(quantity)||quantity<1)return {ok:false,reason:'This vault lot needs manual ownership review.'};
   if(isLooseRune(source))return {ok:false,reason:'Etch this rune onto a weapon, armor or shield instead of carrying it.'};
   const craftedDose=item.isConsumable?reviewedCraftConsumable(source,'vault-'+item.id):undefined;
   if(craftedDose){
    const remaining=item.remainingQuantity??quantity;
    if(!Number.isSafeInteger(remaining)||remaining<1||remaining>quantity||c.roster.some(p=>p.consumables?.some(i=>i.id===craftedDose.id)))return {ok:false,reason:'Invalid or already claimed consumable stock.'};
    updated={...pc,consumables:[...(pc.consumables??[]),{...craftedDose,quantity:remaining}]};
   }else{
    const result=addInventoryItem(pc,{name:source.n,equipmentSourceId:source.id,quantity,carryState:'stowed'});
    if(!result.ok)return result;
    const owned=claimedCondition(pc,result.sheet,item);
    if(!owned.ok)return owned;
    updated=owned.sheet;
   }
 }else{
   const consumable=item.isConsumable?matchLootToConsumable(item.name,'vault-'+item.id):null;
   if(!consumable)return {ok:false,reason:'Vault item has no verified equipment identity.'};
   const quantity=item.remainingQuantity??item.quantity??consumable.quantity;
   if(!Number.isSafeInteger(quantity)||quantity<1||quantity>consumable.quantity)return {ok:false,reason:'Invalid remaining consumable quantity.'};
   if(c.roster.some(p=>p.consumables.some(i=>i.id===consumable.id)))return {ok:false,reason:'Vault consumable already has a recorded owner.'};
   updated={...pc,consumables:[...pc.consumables,{...consumable,quantity}]};
 }
 return {ok:true,summary:'Claimed '+item.name+' for '+pc.name+'.',campaign:{...c,roster:c.roster.map(p=>p.id===pcId?updated:p),vaultItems:c.vaultItems!.map(v=>v.id===id?{...v,sold:true,claimedByPcId:pcId}:v)}};
}
