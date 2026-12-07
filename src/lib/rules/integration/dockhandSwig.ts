import type {Combatant,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest} from '../core/contracts';
import {conditionTransition} from './conditionTransitionDefinitions';
import {abilityResourceIssue,abilitySpendEffect,type AbilityClock} from './abilityResources';
import {npcStockKey,npcStockPolicy} from './npcCombatInventory';
import {combatActionRestrictions} from './combatConditionProjection';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {checkLineAndCover} from '../combat/visibility';

export const dockhandRootId='pathfinder-npc-core:Wv4jaiD6X8negvH2';
export const DOCKHAND_SWIG='creature:dockhand-swig';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const source={id:DOCKHAND_SWIG,kind:'creature' as const,name:'Swig'};
// The pinned Dockhand carries exactly one Whiskey consumable (alcohol).
// This is an inventory-backed encounter limit, not a printed frequency.
// Picking up unattended alcohol is not automated.
const bottleKey=npcStockKey('whiskey');
const inventory=npcStockPolicy('whiskey');
const text="Published rule (manual unless separately automated): The dockhand Interacts to either draw a bottle of @UUID[Compendium.pf2e.equipment-srd.Item.Alcohol] or pick up a nearby unattended bottle of alcohol, then drinks the whole thing. For 1 minute, the dockhand gains a +2 item bonus to melee damage rolls and saving throws against fear but is @UUID[Compendium.pf2e.conditionitems.Item.Off-Guard].";
export function ownsSwig(actor:Combatant):boolean{
 const root=actor.monsterSaveRoot;
 return actor.side==='enemy'&&!actor.defeated&&root?.parentId===dockhandRootId&&root.revision===revision&&root.actorId===actor.id&&root.placementId===actor.sourceEnemyId&&actor.abilities?.filter(a=>a.name==='Swig'&&a.actions===2&&a.description===text&&a.traits?.length===1&&a.traits[0]==='manipulate').length===1;
}
export function dockhandSwigIssue(actor:Combatant,state:readonly Combatant[],clock:AbilityClock,tileMap:Map<string,GridTile>):string|undefined{
 if(!ownsSwig(actor))return 'Exact Dockhand and carried alcohol source unavailable';
 if(combatActionRestrictions(actor,{id:DOCKHAND_SWIG,traits:['manipulate'],willinglyIngests:true}).length||
    actor.conditions.some(c=>['Grabbed','Confused','Fleeing','Controlled'].includes(c.name)))return 'Cannot safely draw and drink';
 // Both subordinate manipulations must respect the existing reaction
 // architecture. Until a nested two-Interact plan is available, defer cases
 // with a potential hostile reaction instead of bypassing it.
 if(reactiveStrikeCandidates(actor,actor,state,'manipulate',(r,p)=>!checkLineAndCover(r.x,r.y,p.x,p.y,tileMap).blocked).length)return 'Nested Interact reaction window not supported';
 return abilityResourceIssue(actor.abilityResources,actor.id,bottleKey,inventory,clock);
}
export const dockhandSwigDefinition:ActionDefinition={id:DOCKHAND_SWIG,source,automation:'automated',traits:{action:[{id:'manipulate'}]},costs:[{id:DOCKHAND_SWIG+':cost',resource:'actions',amount:2}],target:{min:0,max:0,kind:'self'},effects:[conditionTransition(DOCKHAND_SWIG+':effect',{operation:'apply',name:'Dockhand Swig',rounds:10}),abilitySpendEffect(DOCKHAND_SWIG+':stock',bottleKey,inventory)]};
export function dockhandSwigRequest(id:string,actorId:string):ActionRequest{return {id,actorId,actionId:DOCKHAND_SWIG,targetIds:[]};}
