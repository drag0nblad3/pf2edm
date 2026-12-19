import type {Combatant,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest} from '../core/contracts';
import {conditionTransition} from './conditionTransitionDefinitions';
import {abilityResourceIssue,abilitySpendEffect,type AbilityClock} from './abilityResources';
import {npcStockKey,npcStockPolicy} from './npcCombatInventory';
import {combatActionRestrictions} from './combatConditionProjection';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {checkLineAndCover} from '../combat/visibility';
import {looseConsumableSequenceEffect,manipulateSequenceEffect} from './manipulateSequenceDefinitions';
import {rootManipulateReactionIssue} from './manipulateReactionDriver';
import {looseConsumableAvailable,planLooseItem,PICKUP_ITEM} from './unattendedItems';
import type {GroundGeometry} from './groundMovement';

export const dockhandRootId='pathfinder-npc-core:Wv4jaiD6X8negvH2';
export const DOCKHAND_SWIG='creature:dockhand-swig';
export const DOCKHAND_SWIG_LOOSE='creature:dockhand-swig-loose';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const source={id:DOCKHAND_SWIG,kind:'creature' as const,name:'Swig'};
// The pinned Dockhand carries exactly one Whiskey consumable (alcohol).
// This is an inventory-backed encounter limit, not a printed frequency.

const bottleKey=npcStockKey('whiskey');
const inventory=npcStockPolicy('whiskey');
const text="Published rule (manual unless separately automated): The dockhand Interacts to either draw a bottle of @UUID[Compendium.pf2e.equipment-srd.Item.Alcohol] or pick up a nearby unattended bottle of alcohol, then drinks the whole thing. For 1 minute, the dockhand gains a +2 item bonus to melee damage rolls and saving throws against fear but is @UUID[Compendium.pf2e.conditionitems.Item.Off-Guard].";
export function ownsSwig(actor:Combatant):boolean{
 const root=actor.monsterSaveRoot;
 return actor.side==='enemy'&&!actor.defeated&&root?.parentId===dockhandRootId&&root.revision===revision&&root.actorId===actor.id&&root.placementId===actor.sourceEnemyId&&actor.abilities?.filter(a=>a.name==='Swig'&&a.actions===2&&a.description===text&&a.traits?.length===1&&a.traits[0]==='manipulate').length===1;
}
export function dockhandSwigIssue(actor:Combatant,state:readonly Combatant[],clock:AbilityClock,tileMap:Map<string,GridTile>,geometry?:GroundGeometry,groundItemId?:string):string|undefined{
 if(!ownsSwig(actor))return 'Exact Dockhand Swig source unavailable';
 if(combatActionRestrictions(actor,{id:DOCKHAND_SWIG,traits:['manipulate'],willinglyIngests:true}).length||
    actor.conditions.some(c=>['Grabbed','Confused','Fleeing','Controlled'].includes(c.name)))return 'Cannot safely draw and drink';
 // AI and native execution share admission. A geometry-free caller may
 // still use the carried branch only when no reaction can be provoked.
 if(geometry){
  const issue=rootManipulateReactionIssue(state,actor,{...geometry,tileMap});if(issue)return issue;
 }else if(reactiveStrikeCandidates(actor,actor,state,'manipulate',(r,p)=>!checkLineAndCover(r.x,r.y,p.x,p.y,tileMap).blocked).length)return 'Native Manipulate reaction geometry unavailable';
 if(groundItemId!==undefined)return looseConsumableAvailable(actor,groundItemId,'alcohol',geometry)?undefined:'Reachable unattended alcohol requires a free hand';
 return abilityResourceIssue(actor.abilityResources,actor.id,bottleKey,inventory,clock);
}
export const dockhandSwigDefinition:ActionDefinition={id:DOCKHAND_SWIG,source,automation:'automated',traits:{action:[{id:'manipulate'}]},costs:[{id:DOCKHAND_SWIG+':cost',resource:'actions',amount:2}],target:{min:0,max:0,kind:'self'},effects:[manipulateSequenceEffect(DOCKHAND_SWIG+':interactions',['draw-carried-consumable','consume-carried-consumable']),conditionTransition(DOCKHAND_SWIG+':effect',{operation:'apply',name:'Dockhand Swig',rounds:10}),abilitySpendEffect(DOCKHAND_SWIG+':stock',bottleKey,inventory)]};
export const dockhandLooseSwigDefinition:ActionDefinition={...dockhandSwigDefinition,id:DOCKHAND_SWIG_LOOSE,effects:[looseConsumableSequenceEffect(DOCKHAND_SWIG_LOOSE+':interactions','alcohol'),conditionTransition(DOCKHAND_SWIG_LOOSE+':effect',{operation:'apply',name:'Dockhand Swig',rounds:10})]};
export function chooseLooseSwig(actor:Combatant,g?:GroundGeometry){
 return g?.unattendedItemLocations?.find(l=>l.item.consumableTag==='alcohol'&&planLooseItem(actor,PICKUP_ITEM,{kind:'ground-item',groundItemId:l.item.id},g))?.item.id;
}
export function chooseDockhandSwig(actor:Combatant,state:readonly Combatant[],clock:AbilityClock,tileMap:Map<string,GridTile>,g?:GroundGeometry){
 if(!dockhandSwigIssue(actor,state,clock,tileMap,g))return {type:'swig' as const};
 const groundItemId=chooseLooseSwig(actor,g);
 if(groundItemId&&!dockhandSwigIssue(actor,state,clock,tileMap,g,groundItemId))return {type:'swig' as const,groundItemId};
}
export function dockhandSwigRequest(id:string,actorId:string,groundItemId?:string):ActionRequest{return {id,actorId,actionId:groundItemId?DOCKHAND_SWIG_LOOSE:DOCKHAND_SWIG,targetIds:[],...(groundItemId?{choices:{kind:'ground-item',groundItemId}}:{})};}
