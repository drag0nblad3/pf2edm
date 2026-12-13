import type {CharacterSheet,Combatant,InventoryItemEntry} from '../types/pf2e';
import type {CombatCarriedItem} from './combatCarriedItems';
import {ordinaryItemDrawable} from './inventoryContainers';
import {projectCombatToolkit} from './rules/integration/combatToolkits';
export function projectFamiliarGear(pc:CharacterSheet,inventory:InventoryItemEntry[],physical:CombatCarriedItem[]){
 // Worn, loose one-handed gear is distinct from packed or stowed stock.
 const picks=pc.companions?.find(c=>c.kind==='familiar')?.dailyAbilities??[];
 const light=(i:InventoryItemEntry)=>i.bulkVerified!==false&&(i.bulk===0||i.bulk===0.1);
 for(const i of inventory){
  if(!light(i))continue;
  const link=physical.find(p=>p.id===i.id);
  if(link?.consumableId&&picks.includes('Item Delivery')&&picks.includes('Manual Dexterity'))link.lightDose=true;
  if(link&&picks.includes('Item Delivery')&&picks.includes('Manual Dexterity')&&link.hands===1&&!i.containerId&&
    ['adventuring','held','other'].includes(i.category)&&ordinaryItemDrawable(i)&&!projectCombatToolkit(pc,i))link.deliveryGear=true;
  if(picks.includes('Valet')&&i.carryState==='worn'&&!i.containerId&&!i.wornRuleSourceId&&!i.investable&&i.hands!==2&&
    ['adventuring','held','other'].includes(i.category)&&ordinaryItemDrawable(i)&&!projectCombatToolkit(pc,i))
   physical.push({id:i.id,name:i.name,hands:1,drawAllowed:true,valetEligible:true});
 }
}
export function deliveryIssue(actor:Combatant,state:readonly Combatant[]){
  const loans=actor.gearLoans??[];
  if(new Set(loans.map(l=>l.item)).size!==loans.length||loans.some(l=>!actor.carriedItems?.some(i=>i.deliveryGear&&i.id===l.item)||
    actor.heldItemHands?.[l.item]||actor.reservedDose==='gear:'+l.item||!state.some(c=>c.id===l.to&&c.id!==actor.id&&c.side==='pc'&&!c.masterCombatantId)))
   return 'Invalid equipment loan.';
  if(actor.reservedDose){
   const link=actor.carriedItems?.find(i=>i.deliveryGear&&actor.reservedDose==="gear:"+i.id||i.consumableId===actor.reservedDose&&i.lightDose);
   if(!link||actor.heldItemHands?.[link.id]||state.filter(f=>f.masterCombatantId===actor.id&&f.deliveringItem===actor.reservedDose).length!==1)
    return 'Invalid familiar delivery reservation.';
  }
  if(actor.deliveringItem&&(actor.companionKind!=='familiar'||actor.mergedFamiliar||!actor.itemDelivery||
     !state.some(c=>c.id===actor.masterCombatantId&&c.reservedDose===actor.deliveringItem)))return 'Missing familiar delivery owner.';
}

// An encounter loan preserves the original inventory owner at settlement.
export function loanLink(owner:string,item:CombatCarriedItem):CombatCarriedItem{
 return {id:JSON.stringify(['loan',owner,item.id]),name:item.name,hands:1,drawAllowed:true,borrowed:true};
}
export function loanLinks(state:readonly Combatant[],recipient:string){
 return state.flatMap(owner=>(owner.gearLoans??[]).flatMap(l=>{
  const item=owner.carriedItems?.find(i=>i.id===l.item&&i.deliveryGear);
  return item&&l.to===recipient?[loanLink(owner.id,item)]:[];
 })).sort((a,b)=>a.id.localeCompare(b.id));
}
