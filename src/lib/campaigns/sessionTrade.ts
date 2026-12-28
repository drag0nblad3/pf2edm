import type {CharacterSheet,ConsumableItem,SessionCompletionExtras} from '../../types/pf2e';
import {ensureCharacterInventory} from '../inventorySynthesis';
import {giveItem,movedItemUses,transferable,transferIssue} from '../inventoryTransfer';
import {sessionInventory} from './sessionInventory';

/** What the expedition knows beyond the heroes' sheets: supplies bought on the
 * way and what has been used since setting out. */
export interface SessionPacks {
 purchases:Readonly<Record<string,ConsumableItem[]>>;
 loot:SessionCompletionExtras['lootFound'];
 used:Readonly<Record<string,string[]>>;
}
const usedNow=(pc:CharacterSheet,p:SessionPacks)=>{
 const rows=sessionInventory(pc,p.purchases[pc.id]??[],p.loot,p.used[pc.id]??[]);
 return (id:string)=>rows.find(r=>r.item.id===id)?.item.usedThisSession??0;
};
export interface TradableItem {id:string;name:string;max:number}
/** Everything a hero can hand over now, with how many. */
export function tradableItems(pc:CharacterSheet,packs:SessionPacks):TradableItem[]{
 const used=usedNow(pc,packs);
 return [...ensureCharacterInventory(pc).flatMap(item=>transferIssue(pc,item)?[]:[{id:item.id,name:item.name,max:transferable(pc,item,used)}]),
  ...(packs.purchases[pc.id]??[]).map(item=>({id:item.id,name:item.name,max:item.quantity-used(item.id)}))].filter(i=>i.max>0);
}
export type SessionTrade={ok:true;from:CharacterSheet;to:CharacterSheet;purchases?:Record<string,ConsumableItem[]>;note:string}|{ok:false;reason:string};
/** Hand something over between fights. The sheets carry the expedition's own
 * daily uses and shield damage, and so do the ones returned. */
export function tradeInSession(from:CharacterSheet,to:CharacterSheet,itemId:string,quantity:number,packs:SessionPacks):SessionTrade{
 const mine=packs.purchases[from.id]??[],bought=mine.find(i=>i.id===itemId);
 if(!bought){
  const plan=giveItem(from,to,itemId,quantity,usedNow(from,packs));
  return plan.ok?{ok:true,from:plan.from,to:{...plan.to,daily:movedItemUses(from.daily,plan.to.daily,itemId,plan.newId)},note:plan.note}:plan;
 }
 const left=bought.quantity-usedNow(from,packs)(itemId);
 if(from.id===to.id||!Number.isSafeInteger(quantity)||quantity<1||quantity>left)return {ok:false,reason:'They do not have that many to give.'};
 const taken=new Set(Object.values(packs.purchases).flat().map(i=>i.id)),all=quantity===bought.quantity;
 let id=itemId,n=2;
 while(!all&&taken.has(id))id=itemId+'-part'+n++;
 return {ok:true,from,to,note:`${from.name} gives ${bought.name}${quantity>1?' (×'+quantity+')':''} to ${to.name}`,purchases:{...packs.purchases,
  [from.id]:all?mine.filter(i=>i!==bought):mine.map(i=>i===bought?{...i,quantity:i.quantity-quantity,priceGp:i.priceGp===undefined?undefined:Math.round(i.priceGp*(i.quantity-quantity)/i.quantity*100)/100}:i),
  [to.id]:[...packs.purchases[to.id]??[],{...bought,id,quantity,priceGp:all||bought.priceGp===undefined?bought.priceGp:Math.round(bought.priceGp*quantity/bought.quantity*100)/100}]}};
}
