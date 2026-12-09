import { occupiedItemHands } from '../../playerEquipmentRules';
import type {Combatant} from '../../../types/pf2e';
import {availableHands,isShieldAttachment,everstandGrip,weaponHands} from '../../playerRules';
import {hasCondition} from '../../combatEngine';
import {combatActionRestrictions} from './combatConditionProjection';
import {manipulateThreats} from './manipulateReactionDriver';
import {strikePilotIssues} from './atomicStrike';
import type {GroundGeometry} from './groundMovement';
export const LIGHTNING_SWAP='feat:lightning-swap';
export type LightningSwapSelection={kind:'swap';weaponIds:string[];shield:boolean};
export function lightningSwapLoadout(actor:Combatant,selection:LightningSwapSelection){
 if(!actor.heldWeaponHands||selection.weaponIds.length>2||new Set(selection.weaponIds).size!==selection.weaponIds.length||
    selection.shield&&(!actor.shield||selection.weaponIds.length>1))return null;
 const heldWeaponHands:Record<string,number>={};
 for(const id of selection.weaponIds){
   const weapon=actor.weapons.find(w=>w.id===id);
   if(!weapon||weaponHands(weapon)===0||actor.shield&&isShieldAttachment(weapon))return null;
   heldWeaponHands[id]=actor.heldWeaponHands[id]??weaponHands(weapon);
   if(![1,2].includes(heldWeaponHands[id]))return null;
 }
 const used=(selection.shield&&everstandGrip(actor)?2:Number(selection.shield))+Object.values(heldWeaponHands).reduce((n,h)=>n+h,0)+(actor.combatGrabHands??0)+occupiedItemHands(actor);
 if(used>2)return null;
 if(selection.shield===!!actor.shieldHeld&&Object.keys(actor.heldWeaponHands).length===selection.weaponIds.length&&selection.weaponIds.every(id=>actor.heldWeaponHands?.[id]===heldWeaponHands[id]))return null;
 return {heldWeaponHands,shieldHeld:selection.shield,freeHands:availableHands({...actor,heldWeaponHands,shieldHeld:selection.shield})};
}
export function lightningSwapChoices(actor:Combatant):{selection:LightningSwapSelection;label:string}[]{
 const weapons=actor.weapons.filter(w=>weaponHands(w)>0&&!(actor.shield&&isShieldAttachment(w)));
 const options:LightningSwapSelection[]=[{kind:'swap',weaponIds:[],shield:false}];
 if(actor.shield)options.push({kind:'swap',weaponIds:[],shield:true});
 for(let i=0;i<weapons.length;i++){
   options.push({kind:'swap',weaponIds:[weapons[i].id],shield:false});
   if(actor.shield)options.push({kind:'swap',weaponIds:[weapons[i].id],shield:true});
   for(let j=i+1;j<weapons.length;j++)options.push({kind:'swap',weaponIds:[weapons[i].id,weapons[j].id],shield:false});
 }
 return options.filter(s=>!!lightningSwapLoadout(actor,s)).map(selection=>({selection,label:[...selection.weaponIds.map(id=>actor.weapons.find(w=>w.id===id)!.name),...(selection.shield?[actor.shield!.name]:[])].join(' + ')||'Stow all held equipment'}));
}
export function lightningSwapAcquired(actor:Combatant):boolean{
 return actor.side==='pc'&&actor.level>=2&&!!actor.feats?.some(f=>f.name.trim().toLowerCase()==='lightning swap'&&f.level<=actor.level);
}
export function planLightningSwap(state:readonly Combatant[],actorId:string,selection:LightningSwapSelection,geometry?:GroundGeometry){
 const actor=state.find(c=>c.id===actorId);
 if(!actor||!lightningSwapAcquired(actor)||actor.flourishUsed||geometry?.strike?.turnOwnerId!==actor.id||!lightningSwapLoadout(actor,selection))
   return {route:'rejected' as const,reason:'Requires acquired Lightning Swap, unused Flourish, own turn and a changed legal loadout'};
 if(combatActionRestrictions(actor,{id:'interact',traits:['manipulate']}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))
   return {route:'rejected' as const,reason:'Actor cannot voluntarily Interact'};
 const threats=manipulateThreats(state,actor,geometry);
 if(threats.some(({reactor,weapon})=>strikePilotIssues(state,reactor.id,actor.id,weapon.id,geometry.strike!,'reaction',0).length))
   return {route:'legacy' as const,reason:'Unsupported Manipulate reaction'};
 return {route:'resolver' as const,selection,name:'Lightning Swap'};
}
export function lightningSwapRequest(id:string,actorId:string,selection:LightningSwapSelection){
 return {id,actorId,actionId:LIGHTNING_SWAP,targetIds:[],choices:{weaponIds:selection.weaponIds,shield:selection.shield}};
}
