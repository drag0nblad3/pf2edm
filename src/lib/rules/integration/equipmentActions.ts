import type { Combatant } from '../../../types/pf2e';
import type { ActionDefinition, RuleIssue, StateChange } from '../core/contracts';
import type { EffectHandler } from '../core/effectRegistry';
import { actionDisruption } from '../effects/conditionChecks';
import { dieRollerFromRandom, resolveFlatCheck } from '../resolution/checks';
import { canReloadWeapon, equipWeapon, equipShield } from '../../playerRules';
import { checkLineAndCover, hasCondition, removeCondition } from '../../combatEngine';
import { combatActionRestrictions, projectCombatConditions } from './combatConditionProjection';
import { reactiveStrikeCandidates } from './legacyReactiveStrike';
import type { GroundGeometry } from './groundMovement';

export const equipmentActionIds=['basic:draw','basic:stow','basic:reload'] as const;
export type EquipmentActionId=typeof equipmentActionIds[number];
export type EquipmentSelection={kind:'shield'}|{kind:'weapon';weaponId:string};
const label=(id:EquipmentActionId)=>id==='basic:draw'?'Draw':id==='basic:stow'?'Stow':'Reload';
const source=(id:EquipmentActionId)=>({id,kind:'basic' as const,name:label(id)});
const definition=(id:EquipmentActionId):ActionDefinition=>({
 id,source:source(id),automation:'automated',traits:{action:[{id:'manipulate'}]},
 costs:[{id:id+':action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},
 effects:[{id:id+':effect',type:'equipment.interact',data:{}}]
});
export const equipmentActionDefinitions=equipmentActionIds.map(definition);
type Plan={route:'rejected'|'legacy';reason:string}|{route:'resolver';selection:EquipmentSelection;name:string};
export function planEquipmentAction(state:readonly Combatant[],actorId:string,id:EquipmentActionId,selection:EquipmentSelection,geometry?:GroundGeometry):Plan{
 const actor=state.find(c=>c.id===actorId);
 if(!actor||!equipmentActionIds.includes(id)||!actor.heldWeaponHands)return {route:'rejected',reason:'Explicit held equipment state is required'};
 if(combatActionRestrictions(actor,{id:'interact',traits:['manipulate']}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))
   return {route:'rejected',reason:'Actor cannot voluntarily Interact'};
 const weapon=selection.kind==='weapon'?actor.weapons.find(w=>w.id===selection.weaponId):undefined;
 if(selection.kind==='weapon'&&!weapon||selection.kind==='shield'&&!actor.shield)return {route:'rejected',reason:'Selected equipment is unavailable'};
 if(id==='basic:reload'){
   if(!weapon||!weapon.isRanged||weapon.loaded!==false||!canReloadWeapon(actor,weapon)||weapon.reload<1)
     return {route:'rejected',reason:'Requires a held unloaded weapon and available hands'};
   if(weapon.reload!==1)return {route:'legacy',reason:'Multi-action reload not migrated'};
 }else if(!(weapon?equipWeapon(actor,weapon,id==='basic:draw'):equipShield(actor,id==='basic:draw')))
   return {route:'rejected',reason:'Equipment cannot be drawn or stowed with current hands'};
 if(!geometry)return {route:'rejected',reason:'Encounter geometry is required'};
 if(reactiveStrikeCandidates(actor,actor,state,'manipulate',(r,point)=>!checkLineAndCover(r.x,r.y,point.x,point.y,geometry.tileMap).blocked).length)
   return {route:'legacy',reason:'Manipulate reaction window not migrated'};
 return {route:'resolver',selection,name:weapon?.name??actor.shield!.name};
}
export function applyEquipmentChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId);
 if(!actor)throw Error('Missing equipment owner');
 const id=change.data.actionId as EquipmentActionId;
 if(!equipmentActionIds.includes(id))throw Error('Unknown equipment action');
 const selection=change.data.kind==='shield'?{kind:'shield' as const}:change.data.kind==='weapon'&&typeof change.data.weaponId==='string'?{kind:'weapon' as const,weaponId:change.data.weaponId}:null;
 if(!selection)throw Error('Invalid equipment selection');
 const weapon=selection.kind==='weapon'?actor.weapons.find(w=>w.id===selection.weaponId):undefined;
 if(selection.kind==='weapon'&&!weapon||selection.kind==='shield'&&!actor.shield)throw Error('Missing equipment');
 if(id==='basic:reload'){
   if(!weapon||!weapon.isRanged||weapon.reload!==1||weapon.loaded!==false||!canReloadWeapon(actor,weapon))throw Error('Reload unavailable');
   return state.map(c=>c.id===actor.id?{...c,weapons:c.weapons.map(w=>w.id===weapon.id?{...w,loaded:true}:w)}:c);
 }
 const next=weapon?equipWeapon(actor,weapon,id==='basic:draw'):equipShield(actor,id==='basic:draw');
 if(!next)throw Error('Equipment change unavailable');
 return state.map(c=>c.id===actor.id?{...c,...next,conditions:!weapon&&id==='basic:stow'?removeCondition(c.conditions,'Shield Raised'):c.conditions}:c);
}
export function createEquipmentHandler(geometry?:GroundGeometry):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],invocation:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>{
   const context=invocation.action.context,id=context.actionId as EquipmentActionId,f=context.facts;
   const selection:EquipmentSelection|null=f['equipment.kind']==='shield'?{kind:'shield'}:f['equipment.kind']==='weapon'&&typeof f['equipment.weaponId']==='string'?{kind:'weapon',weaponId:f['equipment.weaponId']}:null;
   return selection?planEquipmentAction(state,context.actorId,id,selection,geometry):{route:'rejected' as const,reason:'Missing equipment selection'};
 };
 return {type:'equipment.interact',
 validate(state,invocation):RuleIssue[]{
   const plan=read(state,invocation);
   return plan.route==='resolver'?[]:[{code:'unsupported-equipment',ruleId:invocation.action.definition.id,message:plan.reason}];
 },
 begin(state,invocation,random){
   const plan=read(state,invocation),context=invocation.action.context;
   if(plan.route!=='resolver'||!context.instance)throw Error('Equipment action unavailable');
   const actor=state.find(c=>c.id===context.actorId)!;
   const check=actionDisruption(projectCombatConditions(actor),{id:'interact',traits:['manipulate']});
   if(check){
     const result=resolveFlatCheck(check.dc,dieRollerFromRandom(random));
     const event={id:invocation.occurrenceId+':flat',type:'check.after' as const,transactionId:context.instance.rootId,actorId:actor.id,actionId:context.actionId,targetIds:[],instance:context.instance,data:{kind:'flat',natural:result.natural,dc:result.dc,success:result.success}};
     if(!result.success)return {status:'disrupted',changes:[],events:[event],trace:[]};
     return {status:'continue',changes:[{id:invocation.occurrenceId,type:'equipment.change',entityId:actor.id,source:context.source,data:{actionId:context.actionId,...plan.selection,name:plan.name}}],events:[event],trace:[]};
   }
   return {status:'continue',changes:[{id:invocation.occurrenceId,type:'equipment.change',entityId:actor.id,source:context.source,data:{actionId:context.actionId,...plan.selection,name:plan.name}}],events:[],trace:[]};
 }};
}
