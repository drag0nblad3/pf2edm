import type {CharacterSheet,CombatEncounterData} from '../../../types/pf2e';
import {computeInventorySummary,setInventoryItemInvested} from '../../inventoryState';
import {initializeCombatants} from '../combat/encounterInitialization';
import {itemSpellActivations,itemSpellKey} from '../spellcasting/itemSpellActivation';
import {probeCasterSpells} from './spellGreenlight';

export interface ItemActivationProbe {sourceId:string;name:string;verified:boolean;issues:string[]}
/** Owned items with a reviewed spell activation: invest them the way the
 * player does at daily preparations (the ordinary inventory mutation, which
 * enforces the investiture limit), project the party member into an encounter
 * and settle each activation through its native cast route. */
export function probePartyItemActivations(sheet:CharacterSheet,arena:CombatEncounterData):ItemActivationProbe[]{
 const out:ItemActivationProbe[]=[];
 for(const item of computeInventorySummary(sheet).items){
  for(const [index,review] of itemSpellActivations(item.equipmentSourceId).entries()){
  if(review.recipient==='utility')continue;
  const issues:string[]=[],result:ItemActivationProbe={sourceId:review.equipmentId,name:item.name,verified:false,issues};
  out.push(result);
  let owner=sheet;
  if(review.invested&&!item.invested){
   const invested=setInventoryItemInvested(sheet,item.id,true);
   if(!invested.ok){issues.push('probe:item-activation-investment:'+invested.reason);continue;}
   owner=invested.sheet;
  }
  const actor=initializeCombatants([owner],arena,[]).find(c=>c.side==='pc'&&c.sourceCharacterId===sheet.id);
  if(!actor){issues.push('probe:item-activation-actor-unavailable');continue;}
  // Without investment the same item must offer no activation.
  if(review.invested&&!item.invested){
   const plain=initializeCombatants([sheet],arena,[]).find(c=>c.side==='pc'&&c.sourceCharacterId===sheet.id);
   if(plain?.carriedItems?.some(i=>i.id===item.id&&i.spellActivation?.equipmentId===review.equipmentId))issues.push('probe:item-activation-without-investment');
  }
  const casts=probeCasterSpells(actor,undefined,o=>o.kind==='item'&&o.key===itemSpellKey(item.id,index,review));
  if(casts.length!==1){issues.push('probe:item-activation-option-unavailable');continue;}
  for(const issue of casts[0].issues)issues.push('probe:item-activation:'+issue);
  if(!casts[0].testedModes?.length)issues.push('probe:item-activation-untested');
  result.verified=!issues.length;
  }
 }
 return out;
}
