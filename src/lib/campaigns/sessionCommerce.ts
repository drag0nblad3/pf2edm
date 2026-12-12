import type {CharacterSheet,ConsumableItem,SessionCompletionExtras} from '../../types/pf2e';
import {merchantEquipmentLoot,type MerchantOffer} from '../merchantStock';
import {refundEligible} from './sessionInventory';

type Loot=SessionCompletionExtras['lootFound'];
export interface SessionCommerce {
 gold:number;purchases:Record<string,ConsumableItem[]>;loot:Loot;
}
function copper(gp:number):number|undefined{
 const cents=Math.round(gp*100);
 return Number.isSafeInteger(cents)&&cents>=0&&Math.abs(gp*100-cents)<0.000001?cents:undefined;
}
/** The controller supplies the current authored merchant stock and access gate.
 * Each transaction returns the entire next purse/pack/vault state or nothing. */
export function buyExpeditionSupply(state:SessionCommerce,stock:readonly MerchantOffer[],offerId:string,party:readonly Pick<CharacterSheet,'id'|'consumables'>[],pcId:string,id:string,ammunitionTracking=false):SessionCommerce|undefined{
 const offer=stock.find(i=>i.id===offerId),pc=party.find(p=>p.id===pcId);
 if(!offer||!pc||!id||state.loot.some(l=>l.id===id)||party.some(p=>p.consumables.some(c=>c.id===id))||Object.values(state.purchases).some(items=>items.some(c=>c.id===id)))return;
 const balance=copper(state.gold),price=copper(offer.priceGp);
 if(balance===undefined||price===undefined||price<=0||price>balance)return;
 const gold=(balance-price)/100;
 // Ammo Tracking campaigns pack bought ammunition at once, as one batch stack
 // of the published sale quantity, so ranged Strikes can spend it this session.
 if(offer.kind==='equipment'&&ammunitionTracking&&offer.equipment.type==='ammo'&&offer.equipment.baseItem&&Number.isSafeInteger(offer.pricePer)&&offer.pricePer>0){
  const e=offer.equipment,item:ConsumableItem={id,name:e.n,equipmentSourceId:e.id,quantity:offer.pricePer,usedThisSession:0,category:'other',priceGp:offer.priceGp,itemLevel:e.l,traits:e.t};
  return {...state,gold,purchases:{...state.purchases,[pcId]:[...(state.purchases[pcId]??[]),item]}};
 }
 if(offer.kind==='equipment')return {...state,gold,loot:[...state.loot,merchantEquipmentLoot(offer,id,pcId)]};
 const item:ConsumableItem={...offer.supply.template,id,quantity:1,usedThisSession:0,priceGp:offer.priceGp};
 return {...state,gold,purchases:{...state.purchases,[pcId]:[...(state.purchases[pcId]??[]),item]}};
}
export function refundExpeditionSupply(state:SessionCommerce,party:readonly Pick<CharacterSheet,'id'|'consumables'>[],pcId:string,itemId:string,used:readonly string[]):SessionCommerce|undefined{
 const pc=party.find(p=>p.id===pcId),items=state.purchases[pcId]??[],item=items.find(i=>i.id===itemId);
 if(!pc||!item||items.filter(i=>i.id===itemId).length!==1||!refundEligible(pc,items,state.loot,used,itemId))return;
 const balance=copper(state.gold),price=copper(item.priceGp??0);
 if(balance===undefined||price===undefined||price<=0||!Number.isSafeInteger(balance+price))return;
 return {...state,gold:(balance+price)/100,purchases:{...state.purchases,[pcId]:items.filter(i=>i.id!==itemId)}};
}
