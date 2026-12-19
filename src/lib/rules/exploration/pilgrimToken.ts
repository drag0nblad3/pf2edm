import type {CharacterSheet,InventoryItemEntry} from '../../../types/pf2e';
import {ensureCharacterInventory} from '../../inventorySynthesis';
import {ownsLowLevelSource} from './lowLevelSkillFeats';

export const PILGRIM_TOKEN_SOURCE='feats:BqceQIKE0lwIS98s';
const SYMBOL_SOURCE='equipment:plplsXJsqrdqNQVI';
const tokenId=(pc:Pick<CharacterSheet,'id'>)=>'pilgrim-token:'+pc.id;

/** Acquisition only: never recreate a lost symbol on refresh or encounter start.
 * The exact granted instance, not any ordinary religious symbol, is attuned. */
export function grantPilgrimToken(pc:CharacterSheet):CharacterSheet{
 if(!ownsLowLevelSource(pc,PILGRIM_TOKEN_SOURCE,1,'Skill')||pc.skills.religion.profRank<2)return pc;
 const inventory=ensureCharacterInventory(pc),id=tokenId(pc);
 if(inventory.some(item=>item.id===id))return pc;
 const token:InventoryItemEntry={id,name:'Religious Symbol (Wooden)',equipmentSourceId:SYMBOL_SOURCE,
  category:'adventuring',quantity:1,carryState:'stowed',itemLevel:0,priceGp:.1,bulk:.1,bulkVerified:true,
  notes:"Attuned Pilgrim's Token"};
 return {...pc,inventory:[...inventory,token],equipment:[...pc.equipment,token.name]};
}

/** Possession is evaluated at initiative time, including dropped containers. */
export function pilgrimTokenInitiativePriority(pc:CharacterSheet):boolean{
 if(!ownsLowLevelSource(pc,PILGRIM_TOKEN_SOURCE,1,'Skill'))return false;
 const inventory=pc.inventory??[],id=tokenId(pc);
 const tokens=inventory.filter(i=>i.id===id);
 if(tokens.length!==1)return false;
 const token=tokens[0];
 if(token.equipmentSourceId!==SYMBOL_SOURCE||token.quantity<1||token.carryState==='dropped')return false;
 const seen=new Set([id]);
 let containerId=token.containerId;
 while(containerId){
  if(seen.has(containerId))return false;
  seen.add(containerId);
  const container=inventory.filter(i=>i.id===containerId);
  if(container.length!==1||container[0].quantity<1||container[0].carryState==='dropped')return false;
  containerId=container[0].containerId;
 }
 return true;
}
