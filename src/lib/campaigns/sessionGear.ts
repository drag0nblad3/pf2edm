import type {CharacterSheet,InventoryItemEntry,SessionNode} from '../../types/pf2e';
import {carryOptions} from '../inventoryCarryOptions';
import {computeInventorySummary,setInventoryItemCarryState,setInventoryItemInvested,type InventoryMutationResult} from '../inventoryState';
import {resolveEquipmentReference} from '../equipmentCompendium';
import {stripItemRunes} from '../inventorySynthesis';

/** Changing gear between fights. The inventory rules decide what is legal; this adds the time it takes and
 * makes room in the way a player would, so one tap swaps a weapon or a suit of armor. */
export type GearChange={state:'held';hands:1|2}|{state:'worn'|'stowed'}|{state:'invested'};
/** One Interact action. */
const INTERACT_MINUTES=.1;
/** Player Core, "Donning and Removing Armor": 1 minute for light armor, 5 for medium or heavy, 1 to take any off. */
const ARMOR_OFF_MINUTES=1;
const donMinutes=(item:InventoryItemEntry)=>['medium','heavy'].includes(resolveEquipmentReference(item.equipmentSourceId,[stripItemRunes(item.name)],'armor')?.category??'')?5:1;

/** Scenes with time to change: not a chase, a parley against the clock, a break-in, or a fight still going on. */
export const canChangeGear=(node:Pick<SessionNode,'type'>,fightOver:boolean)=>['exploration','hub','conversation','downtime'].includes(node.type)||node.type==='combat'&&fightOver;

export interface GearRow {item:InventoryItemEntry;place:'held'|'worn'|'stowed';changes:{label:string;change:GearChange}[]}
/** Everything the hero can take in hand, put on or put away. Supplies are used from the pack, so they are left out. */
export function gearRows(pc:CharacterSheet):GearRow[]{
 const {items}=computeInventorySummary(pc);
 return items.flatMap((item):GearRow[]=>{
  if(item.category==='consumable'||item.category==='container'||item.carryState==='dropped'||item.quantity<=0)return [];
  const o=carryOptions(pc,item,items),held=item.carryState==='held',worn=item.carryState==='worn',changes:GearRow['changes']=[];
  if(o.canHold&&o.hands>0){
   const grips:(1|2)[]=o.eitherGrip?[1,2]:[o.hands as 1|2];
   for(const hands of grips)if(!held||(item.hands??1)!==hands)changes.push({label:held?(hands===2?'Use both hands':'Use one hand'):hands===2?'Hold in both hands':'Hold',change:{state:'held',hands}});
  }
  if(o.canWear&&!worn)changes.push({label:'Wear',change:{state:'worn'}});
  if(o.canInvest&&(worn||!!item.linkedWeaponId)&&!item.invested)changes.push({label:'Invest',change:{state:'invested'}});
  if(held||worn)changes.push({label:worn?'Take off':'Put away',change:{state:'stowed'}});
  // Ropes and rations never leave the pack; only gear that does something in hand or worn is worth a row.
  if(!changes.length||item.category==='adventuring'&&!held&&!worn&&!item.wornRuleSourceId)return [];
  return [{item,place:held?'held':worn?'worn':'stowed',changes}];
 });
}

export type GearPlan={ok:true;sheet:CharacterSheet;minutes:number;note:string}|{ok:false;reason:string};
export function planGearChange(pc:CharacterSheet,itemId:string,change:GearChange):GearPlan{
 const row=gearRows(pc).find(r=>r.item.id===itemId);
 if(!row||!row.changes.some(c=>JSON.stringify(c.change)===JSON.stringify(change)))return {ok:false,reason:'That is not possible with this item now.'};
 const {item}=row,armor=item.category==='armor',put:string[]=[];
 let sheet=pc,minutes=0;
 const away=(other:InventoryItemEntry):InventoryMutationResult=>{
  const result=setInventoryItemCarryState(sheet,other.id,'stowed');
  if(result.ok){sheet=result.sheet;minutes+=other.category==='armor'?ARMOR_OFF_MINUTES:INTERACT_MINUTES;put.push(other.name);}
  return result;
 };
 const others=computeInventorySummary(pc).items.filter(i=>i.id!==itemId);
 // Only one shield is in use, so taking up another puts the first away.
 const shield=change.state==='held'&&item.category==='shield'?others.find(i=>i.linkedShield&&i.carryState==='held'):undefined;
 if(shield){const result=away(shield);if(!result.ok)return result;others.splice(others.indexOf(shield),1);}
 if(change.state==='held'){
  const held=others.filter(i=>i.carryState==='held'&&(i.hands??1)>0),used=held.reduce((n,i)=>n+(i.hands??1),0);
  if(used+change.hands>2){
   if(change.hands===1&&held.length>1)return {ok:false,reason:`Both hands are full. Put away ${held.map(i=>i.name).join(' or ')} first.`};
   for(const other of held){const result=away(other);if(!result.ok)return result;}
  }
 }
 if(change.state==='worn'&&armor)for(const other of others.filter(i=>i.category==='armor'&&i.carryState==='worn')){const result=away(other);if(!result.ok)return result;}
 const result=change.state==='invested'?setInventoryItemInvested(sheet,itemId,true):change.state==='held'?setInventoryItemCarryState(sheet,itemId,'held',change.hands):setInventoryItemCarryState(sheet,itemId,change.state);
 if(!result.ok)return result;
 minutes+=armor?change.state==='worn'?donMinutes(item):change.state==='stowed'?ARMOR_OFF_MINUTES:INTERACT_MINUTES:INTERACT_MINUTES;
 const verb=change.state==='held'?change.hands===2?'holds '+item.name+' in both hands':'holds '+item.name:change.state==='worn'?'puts on '+item.name:change.state==='invested'?'invests '+item.name:(row.place==='worn'?'takes off ':'puts away ')+item.name;
 return {ok:true,sheet:result.sheet,minutes:Math.round(minutes*10)/10,note:pc.name+' '+verb+(put.length?' and puts away '+put.join(', '):'')};
}
