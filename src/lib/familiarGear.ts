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
  if(new Set(loans.map(l=>JSON.stringify([l.item,l.dose]))).size!==loans.length||loans.some(l=>!actor.carriedItems?.some(i=>lendable(i,l))||
    l.dose===undefined&&actor.heldItemHands?.[l.item]||actor.reservedDose==='gear:'+l.item||!state.some(c=>c.id===l.to&&c.id!==actor.id&&c.side==='pc'&&!c.masterCombatantId)))
   return 'Invalid equipment loan.';
  if(actor.reservedDose){
   const link=actor.carriedItems?.find(i=>i.deliveryGear&&actor.reservedDose==="gear:"+i.id||i.consumableId===actor.reservedDose&&i.lightDose);
   if(!link||actor.heldItemHands?.[link.id]||state.filter(f=>f.masterCombatantId===actor.id&&f.deliveringItem===actor.reservedDose).length!==1)
    return 'Invalid familiar delivery reservation.';
  }
  if(actor.deliveringItem&&(actor.companionKind!=='familiar'||actor.mergedFamiliar||!actor.itemDelivery||
     !state.some(c=>c.id===actor.masterCombatantId&&c.reservedDose===actor.deliveringItem)))return 'Missing familiar delivery owner.';
}

type Loan=NonNullable<Combatant['gearLoans']>[number];
const lendable=(item:CombatCarriedItem,loan:Loan)=>item.id===loan.item&&(loan.sent?(loan.dose!==undefined)===!!item.consumableId:!!item.deliveryGear);
/** What lies in a square is drawn from there once, by whoever it was sent to. */
const GROUND='ground:';
export const lyingAt=(item:CombatCarriedItem):{x:number;y:number}|undefined=>{const at=item.borrowed&&item.initialContainerId?.startsWith(GROUND)?item.initialContainerId.slice(GROUND.length).split(',').map(Number):undefined;return at&&{x:at[0],y:at[1]};};
/** An encounter loan preserves the original inventory owner at settlement. */
export function loanLink(owner:string,item:CombatCarriedItem,loan?:Loan):CombatCarriedItem{
 const id=JSON.stringify(['loan',owner,item.id,...(loan?.dose===undefined?[]:[loan.dose])]);
 return {id,name:item.name,hands:1,drawAllowed:true,borrowed:true,...(loan?.dose===undefined?{}:{consumableId:id,...(item.preparedDoseQuantity===undefined?{}:{preparedDoseQuantity:1})}),
  ...(loan?.at?{initialContainerId:GROUND+loan.at.x+','+loan.at.y}:{})};
}
export function loanLinks(state:readonly Combatant[],recipient:string){
 return state.flatMap(owner=>(owner.gearLoans??[]).flatMap(l=>{
  const item=owner.carriedItems?.find(i=>lendable(i,l));
  return item&&l.to===recipient?[loanLink(owner.id,item,l)]:[];
 })).sort((a,b)=>a.id.localeCompare(b.id));
}
/** After the fight an unused lent dose is its owner's again, and a used one is their expense. */
export function returnLentDoses(state:readonly Combatant[],logs:Readonly<Record<string,string[]>>):{state:Combatant[];logs:Record<string,string[]>}{
 const next={...logs},lent=new Set<string>(),unused=new Map<string,number>();
 for(const owner of state)for(const l of owner.gearLoans??[]){
  const item=l.dose===undefined?undefined:owner.carriedItems?.find(i=>lendable(i,l));
  if(!item?.consumableId)continue;
  const id=loanLink(owner.id,item,l).id,holder=state.find(c=>c.id===l.to),dose=holder?.consumables?.find(c=>c.id===id);
  lent.add(id);
  const stack=JSON.stringify([owner.id,item.consumableId]);
  if(dose&&dose.usedThisSession===0){unused.set(stack,(unused.get(stack)??0)+1);continue;}
  const pc=holder?.sourceCharacterId,at=pc?(next[pc]??[]).lastIndexOf(item.name):-1;
  if(at>=0)next[pc!]=next[pc!].filter((_,i)=>i!==at);
 }
 if(!lent.size)return {state:[...state],logs:next};
 return {logs:next,state:state.map(c=>!c.consumables?c:{...c,consumables:c.consumables.filter(i=>!lent.has(i.id)).map(i=>{const back=unused.get(JSON.stringify([c.id,i.id]));return back?{...i,usedThisSession:i.usedThisSession-back}:i;})})};
}
