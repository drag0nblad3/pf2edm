import type {Combatant,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange,RuleIssue} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import {abilityResourceIssue,spendAbilityResource,type AbilityClock,type AbilityFrequency} from './abilityResources';
import {combatActionRestrictions} from './combatConditionProjection';
import {hasCondition,addOrUpdateCondition} from '../combat/conditionState';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {checkLineAndCover} from '../combat/visibility';
import type {StrikeGeometry} from './atomicStrike';

export const dockhandRootId='pathfinder-npc-core:Wv4jaiD6X8negvH2';
export const DOCKHAND_SWIG='creature:dockhand-swig';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const source={id:DOCKHAND_SWIG,kind:'creature' as const,name:'Swig'};
// The pinned Dockhand carries exactly one Whiskey consumable (alcohol).
// This is an inventory-backed encounter limit, not a printed frequency.
// Picking up unattended alcohol is not automated.
const bottleKey=dockhandRootId+'/item:z1TGYF24OzHmgdjp';
const inventory:AbilityFrequency={kind:'scope',scope:'encounter',limit:1};
const text="Published rule (manual unless separately automated): The dockhand Interacts to either draw a bottle of @UUID[Compendium.pf2e.equipment-srd.Item.Alcohol] or pick up a nearby unattended bottle of alcohol, then drinks the whole thing. For 1 minute, the dockhand gains a +2 item bonus to melee damage rolls and saving throws against fear but is @UUID[Compendium.pf2e.conditionitems.Item.Off-Guard].";
function ownsSwig(actor:Combatant):boolean{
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
export const dockhandSwigDefinition:ActionDefinition={id:DOCKHAND_SWIG,source,automation:'automated',traits:{action:[{id:'manipulate'}]},costs:[{id:DOCKHAND_SWIG+':cost',resource:'actions',amount:2}],target:{min:0,max:0,kind:'self'},effects:[{id:DOCKHAND_SWIG+':effect',type:DOCKHAND_SWIG,data:{}}]};
export function dockhandSwigRequest(id:string,actorId:string):ActionRequest{return {id,actorId,actionId:DOCKHAND_SWIG,targetIds:[]};}
export function createDockhandSwigHandler(geometry:StrikeGeometry):EffectHandler<Combatant[]>{
 const clock={encounterId:geometry.encounter.id,round:geometry.round};
 const validate=(state:readonly Combatant[],actorId:string)=>{
  const actor=state.find(c=>c.id===actorId);
  return !actor||geometry.turnOwnerId!==actorId?'Not the acting Dockhand':dockhandSwigIssue(actor,state,clock,geometry.tileMap);
 };
 return {type:DOCKHAND_SWIG,validate(state,i):RuleIssue[]{const issue=validate(state,i.action.context.actorId);return issue?[{code:'swig-unavailable',ruleId:DOCKHAND_SWIG,message:issue,source}]:[];},
  begin(state,i){
   const actorId=i.action.context.actorId,issue=validate(state,actorId);
   if(issue)throw Error(issue);
   return {status:'continue',changes:[{id:i.occurrenceId,type:'dockhand.swig',entityId:actorId,source,data:{...clock}}],events:[],trace:[{phase:'effect',ruleId:DOCKHAND_SWIG,outcome:'applied',detail:'+2 item to melee damage and fear saves; off-guard for 1 minute',source}]};
  }};
}
export function applyDockhandSwigChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),d=change.data;
 if(change.type!=='dockhand.swig'||!actor||!ownsSwig(actor)||typeof d.encounterId!=='string'||typeof d.round!=='number')throw Error('Invalid Swig mutation');
 const abilityResources=spendAbilityResource(actor.abilityResources,actor.id,bottleKey,inventory,{encounterId:d.encounterId,round:d.round});
 return state.map(c=>c.id===actor.id?{...c,abilityResources,conditions:addOrUpdateCondition(c.conditions,{name:'Dockhand Swig',durationRounds:10,expiresOnId:c.id,expiresAt:'start'})}:c);
}
