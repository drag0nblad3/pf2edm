import type {ConsumableItem,CharacterSheet,Combatant} from '../../types/pf2e';
import {matchLootToConsumable} from '../../data/outfitterCatalog';

/** Versioned strings retain compatibility with existing string-array progress
 * and backup schemas. Raw legacy names are never interpreted as exact IDs. */
const prefix='@pf2edm:consumable:v1:';
export function exactConsumableUse(item:Pick<ConsumableItem,'id'|'name'>):string{
 return prefix+JSON.stringify([item.id,item.name]);
}
function exactUse(value:string):{id:string;name:string}|undefined{
 if(!value.startsWith(prefix))return;
 try{const v=JSON.parse(value.slice(prefix.length));if(Array.isArray(v)&&v.length===2&&v.every(x=>typeof x==='string'&&x.length>0))return {id:v[0],name:v[1]};}catch{}
}
export function consumableUseLabel(value:string):string{return exactUse(value)?.name??value;}
export function consumableWasUsed(item:Pick<ConsumableItem,'id'|'name'>,ledger:readonly string[]):boolean{
 return ledger.some(v=>{const exact=exactUse(v);return exact?exact.id===item.id&&exact.name===item.name:v===item.name;});
}

/** Exact stock changes are independently corroborated by the existing combat
 * use log. Ambiguous old logs are preserved, not given invented identities. */
export function bindEncounterConsumableUses(party:readonly CharacterSheet[],actors:readonly Combatant[],logs:Readonly<Record<string,string[]>>):Record<string,string[]>{
 const result:Record<string,string[]>={};
 // An item spent by an action that writes no log line is still spent.
 const spenders=party.filter(p=>!Object.hasOwn(logs,p.id)&&actors.some(a=>a.sourceCharacterId===p.id&&!a.masterCombatantId)).map(p=>[p.id,[] as string[]] as const);
 for(const [owner,names] of [...Object.entries(logs),...spenders]){
  const sheet=party.find(p=>p.id===owner),matches=actors.filter(a=>a.side==='pc'&&!a.masterCombatantId&&a.sourceCharacterId===owner);
  if(!sheet||matches.length!==1){result[owner]=[...names];continue;}
  const source=sheet.consumables??[],current=matches[0].consumables??[],byName=new Map<string,string[]>(),daily=new Set<string>();
  if(new Set(source.map(i=>i.id)).size!==source.length){result[owner]=[...names];continue;}
  for(const before of source){
   const after=current.filter(i=>i.id===before.id);
   if(after.length!==1)continue;
   const item=after[0],delta=item.usedThisSession-before.usedThisSession;
   if(item.name!==before.name||item.quantity!==before.quantity||!Number.isSafeInteger(delta)||delta<0||item.usedThisSession>item.quantity)continue;
   if(delta){if(item.infused||item.quickAlchemyExpiry)daily.add(exactConsumableUse(item));const uses=byName.get(item.name)??[];for(let i=0;i<delta;i++)uses.push(exactConsumableUse(item));byName.set(item.name,uses);}
  }
  result[owner]=[...names];
  // Match all occurrences as one group; never assign one identity repeatedly.
  for(const [name,entries] of byName)if(entries.length>=names.filter(n=>n===name).length){
   let index=0;result[owner]=result[owner].map((value,i)=>names[i]===name?entries[index++]:value).concat(entries.slice(index).filter(use=>!daily.has(use)));
  }
  if(!result[owner].length&&!names.length&&!Object.hasOwn(logs,owner))delete result[owner];
 }
 return result;
}
type Loot={id:string;name:string;assignedToPcId:string;equipmentSourceId?:string};
export function sessionLootConsumables(owner:string,loot:readonly Loot[]):ConsumableItem[]{
 return loot.filter(l=>l.assignedToPcId===owner&&!l.equipmentSourceId).map(l=>matchLootToConsumable(l.name,l.id)).filter((c):c is ConsumableItem=>!!c);
}
/** Reserve exact expenditures before applying old name-only entries in their
 * historical stock order. Unknown/malformed exact receipts cannot spend a
 * same-named replacement. Baseline use is counted once. */
export function projectSessionConsumables(items:readonly ConsumableItem[],ledger:readonly string[]):ConsumableItem[]{
 const stock=items.map(i=>({...i}));
 const ids=new Map<string,number>();for(const i of stock)ids.set(i.id,(ids.get(i.id)??0)+1);
 for(const value of ledger){
  const use=exactUse(value);
  if(!use||ids.get(use.id)!==1)continue;
  const item=stock.find(i=>i.id===use.id&&i.name===use.name);
  if(item&&item.usedThisSession<item.quantity)item.usedThisSession++;
 }
 for(const value of ledger){
  if(value.startsWith(prefix))continue;
  const item=stock.find(i=>i.name===value&&i.usedThisSession<i.quantity);
  if(item)item.usedThisSession++;
 }
 return stock;
}
export function remainingSessionConsumables(items:readonly ConsumableItem[]):ConsumableItem[]{
 return items.map(i=>({...i,quantity:Math.max(0,i.quantity-i.usedThisSession),usedThisSession:0})).filter(i=>i.quantity>0);
}

export const decodeConsumableUse=exactUse;
