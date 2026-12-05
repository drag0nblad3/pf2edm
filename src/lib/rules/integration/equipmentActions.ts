import { equipImplement } from './thaumaturge';
import {refreshEidolonWeaponLinks} from '../imports/eidolonWeaponLink';
import { createReactionDriver } from '../resolution/reactions.mjs';
import { applyChanges, type MutationPort } from '../core/transactions';
import { beginStrikePhase, resumeStrikePhase, defensiveCandidates, applyDefensiveReaction } from './strikeWindows';
import { STRIKE, strikePilotIssues } from './atomicStrike';
import type { PreparedAction } from '../core/actionResolver';
import type { EffectInvocation } from '../core/effectRegistry';
import type { EventResolution, Json, RandomSource, ReactionChoice, ReactionDecision, RuleEvent } from '../core/contracts';
import type { Combatant } from '../../../types/pf2e';
import type { ActionDefinition, RuleIssue, StateChange } from '../core/contracts';
import type { EffectHandler } from '../core/effectRegistry';
import { actionDisruption } from '../effects/conditionChecks';
import { dieRollerFromRandom, resolveFlatCheck } from '../resolution/checks';
import { canReloadWeapon, equipWeapon, equipShield, changeWeaponGrip, weaponGripTraits, duelingParryBonus } from '../../playerRules';
import { checkLineAndCover, hasCondition, removeCondition } from '../../combatEngine';
import { combatActionRestrictions, projectCombatConditions } from './combatConditionProjection';
import { reactiveStrikeCandidates } from './legacyReactiveStrike';
import type { GroundGeometry } from './groundMovement';

export const equipmentActionIds=['basic:draw','basic:stow','basic:reload','basic:grip-two','basic:grip-one','basic:release-grip'] as const;
export type EquipmentActionId=typeof equipmentActionIds[number];
export type EquipmentSelection={kind:'shield'}|{kind:'implement'}|{kind:'weapon';weaponId:string};
const label=(id:EquipmentActionId)=>id==='basic:draw'?'Draw':id==='basic:stow'?'Stow':id==='basic:reload'?'Reload':id==='basic:grip-two'?'Grip with two hands':id==='basic:grip-one'?'Grip with one hand':'Release one hand';
export const isGripAction=(id:EquipmentActionId)=>id==='basic:grip-two'||id==='basic:grip-one'||id==='basic:release-grip';
const isRelease=(id:EquipmentActionId)=>id==='basic:release-grip';
function gripChange(actor:Combatant,weapon:Combatant['weapons'][number]|undefined,id:EquipmentActionId){
 if(!weapon)return null;
 const fatal=weaponGripTraits(weapon).fatalAim;
 if(id==='basic:grip-one'&&!fatal||id==='basic:release-grip'&&fatal)return null;
 return changeWeaponGrip(actor,weapon,id==='basic:grip-two'?2:1);
}
const source=(id:EquipmentActionId)=>({id,kind:'basic' as const,name:label(id)});
const definition=(id:EquipmentActionId):ActionDefinition=>({
 id,source:source(id),automation:'automated',traits:{action:[{id:'manipulate'}]},
 costs:isRelease(id)?[]:[{id:id+':action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},
 effects:[{id:id+':effect',type:'equipment.interact',data:{}}]
});
export const equipmentActionDefinitions=equipmentActionIds.map(definition);
type Plan={route:'rejected'|'legacy';reason:string}|{route:'resolver';selection:EquipmentSelection;name:string};
export function planEquipmentAction(state:readonly Combatant[],actorId:string,id:EquipmentActionId,selection:EquipmentSelection,geometry?:GroundGeometry):Plan{
 const actor=state.find(c=>c.id===actorId);
 if(!actor||!equipmentActionIds.includes(id))return {route:'rejected',reason:'Equipment owner unavailable'};
 if(combatActionRestrictions(actor,{id:'interact',traits:['manipulate']}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))
   return {route:'rejected',reason:'Actor cannot voluntarily Interact'};
 const weapon=selection.kind==='weapon'?actor.weapons.find(w=>w.id===selection.weaponId):undefined;
 if(selection.kind==='weapon'&&!weapon||selection.kind==='shield'&&!actor.shield)return {route:'rejected',reason:'Selected equipment is unavailable'};
 if(!actor.heldWeaponHands)return id==='basic:reload'&&weapon&&weapon.isRanged&&weapon.loaded===false&&weapon.reload>0?{route:'legacy',reason:'Legacy save without explicit hand state'}:{route:'rejected',reason:'Explicit held equipment state is required'};
 if(isGripAction(id)){
   if(!gripChange(actor,weapon,id))return {route:'rejected',reason:'Grip change unavailable'};
 }else if(id==='basic:reload'){
   if(!weapon||!weapon.isRanged||weapon.loaded!==false||!canReloadWeapon(actor,weapon)||weapon.reload<1)
     return {route:'rejected',reason:'Requires a held unloaded weapon and available hands'};
   if(weapon.reload!==1)return {route:'legacy',reason:'Multi-action reload not migrated'};
 }else if(!(selection.kind==='implement'?equipImplement(actor,id==='basic:draw'):weapon?equipWeapon(actor,weapon,id==='basic:draw'):equipShield(actor,id==='basic:draw')))
   return {route:'rejected',reason:'Equipment cannot be drawn or stowed with current hands'};
 if(!geometry)return {route:'rejected',reason:'Encounter geometry is required'};
 const threats=isRelease(id)?[]:manipulateThreats(state,actor,geometry);
 if(threats.length&&(!geometry.strike||threats.some(({reactor,weapon})=>strikePilotIssues(state,reactor.id,actor.id,weapon.id,geometry.strike!,'reaction',0).length)))
   return {route:'legacy',reason:'Unsupported Manipulate reaction'};
 return {route:'resolver',selection,name:selection.kind==='implement'?actor.thaumaturgeImplement+' implement':weapon?.name??actor.shield!.name};
}
export function applyEquipmentChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId);
 if(!actor)throw Error('Missing equipment owner');
 const id=change.data.actionId as EquipmentActionId;
 if(!equipmentActionIds.includes(id))throw Error('Unknown equipment action');
 const selection=change.data.kind==='implement'?{kind:'implement' as const}:change.data.kind==='shield'?{kind:'shield' as const}:change.data.kind==='weapon'&&typeof change.data.weaponId==='string'?{kind:'weapon' as const,weaponId:change.data.weaponId}:null;
 if(!selection)throw Error('Invalid equipment selection');
 if(selection.kind==='implement'&&id!=='basic:draw'&&id!=='basic:stow')throw Error('Invalid implement action');
 const weapon=selection.kind==='weapon'?actor.weapons.find(w=>w.id===selection.weaponId):undefined;
 if(selection.kind==='weapon'&&!weapon||selection.kind==='shield'&&!actor.shield)throw Error('Missing equipment');
 if(id==='basic:reload'){
   if(!weapon||!weapon.isRanged||weapon.reload!==1||weapon.loaded!==false||!canReloadWeapon(actor,weapon))throw Error('Reload unavailable');
   return state.map(c=>c.id===actor.id?{...c,weapons:c.weapons.map(w=>w.id===weapon.id?{...w,loaded:true}:w)}:c);
 }
 const next=selection.kind==='implement'?equipImplement(actor,id==='basic:draw'):isGripAction(id)?gripChange(actor,weapon,id):weapon?equipWeapon(actor,weapon,id==='basic:draw'):equipShield(actor,id==='basic:draw');
 if(!next)throw Error('Equipment change unavailable');
 return refreshEidolonWeaponLinks(state.map(c=>{
   if(c.id!==actor.id)return c;
   const updated={...c,...next,conditions:selection.kind==='shield'&&id==='basic:stow'?removeCondition(c.conditions,'Shield Raised'):c.conditions};
   return duelingParryBonus(updated)===0?{...updated,conditions:removeCondition(updated.conditions,'Dueling Parry')}:updated;
 }));
}
export function manipulateThreats(state:readonly Combatant[],actor:Combatant,geometry:GroundGeometry){
 return reactiveStrikeCandidates(actor,actor,state,'manipulate',(r,p)=>!checkLineAndCover(r.x,r.y,p.x,p.y,geometry.tileMap).blocked);
}
const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Json;
type ReactionPhase=ReturnType<typeof beginStrikePhase>;
/** A crit can precede a nested Shield Block window. Preserve disruption across
 * all nested phases rather than trying to infer it from the final damage. */
function markManipulateReaction(result:ReactionPhase,alreadyCritical=false){
 const critical=alreadyCritical||result.changes.some(c=>c.type==='strike.check'&&c.data.degree==='criticalSuccess');
 return result.status==='window'?{...result,continuation:json({kind:'manipulate-strike-v1',critical,inner:result.continuation})}:
   {...result,disruptsTrigger:critical};
}
export function createManipulateReactionDriver(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>){
 const choices=(state:readonly Combatant[],event:RuleEvent)=>{
   const actor=state.find(c=>c.id===event.actorId);
   if(!geometry?.strike||!actor||combatActionRestrictions(actor,{id:'interact',traits:['manipulate']}).length)return [];
   return manipulateThreats(state,actor,geometry).filter(({reactor,weapon})=>!strikePilotIssues(state,reactor.id,actor.id,weapon.id,geometry.strike!,'reaction',0).length)
     .map(({reactor,weapon})=>({weapon,choice:{id:JSON.stringify([event.id,reactor.id,weapon.id]),eventId:event.id,reactorId:reactor.id,actionId:'reaction:reactive-strike'} as ReactionChoice}));
 };
 const driver=createReactionDriver({
   candidates:(state:Combatant[],_action:PreparedAction,event:RuleEvent)=>event.data.window==='equipment-manipulate'?choices(state,event).map(x=>x.choice):geometry?.strike?defensiveCandidates(state,event,geometry.strike):[],
   beginReaction:(state:Combatant[],_action:PreparedAction,choice:ReactionChoice,event:RuleEvent,random:RandomSource)=>{
     if(!geometry?.strike)throw Error('Reaction geometry unavailable');
     if(event.data.window!=='equipment-manipulate')return applyDefensiveReaction(state,choice,event,geometry.strike);
     const selected=choices(state,event).find(x=>x.choice.id===choice.id);
     if(!selected||!event.instance)throw Error('Invalid Manipulate reaction choice');
     const instance={id:choice.id,rootId:event.instance.rootId,parentId:event.instance.id,actionId:STRIKE,actorId:choice.reactorId,mode:'reaction' as const};
     return markManipulateReaction(beginStrikePhase(state,{instance,targetId:event.actorId,weaponId:selected.weapon.id,parentEventId:event.id},geometry.strike,random));
   },
   resumeReaction:(state:Combatant[],_action:PreparedAction,_choice:ReactionChoice,value:Json,outcome:{event:RuleEvent;disrupted:boolean},random:RandomSource)=>{
     const saved=value as unknown as {kind:string;critical:boolean;inner:Json};
     if(saved?.kind!=='manipulate-strike-v1'||typeof saved.critical!=='boolean'||!geometry?.strike)throw Error('Invalid Manipulate continuation');
     if(outcome.disrupted)return {status:'finished',disruptsTrigger:saved.critical,changes:[],events:[],trace:[]};
     return markManipulateReaction(resumeStrikePhase(state,saved.inner,outcome.event,geometry.strike,random),saved.critical);
   },
   mutate,
 });
 return driver;
}
export function createEquipmentHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],invocation:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>{
   const context=invocation.action.context,id=context.actionId as EquipmentActionId,f=context.facts;
   const selection:EquipmentSelection|null=f['equipment.kind']==='implement'?{kind:'implement'}:f['equipment.kind']==='shield'?{kind:'shield'}:f['equipment.kind']==='weapon'&&typeof f['equipment.weaponId']==='string'?{kind:'weapon',weaponId:f['equipment.weaponId']}:null;
   return selection?planEquipmentAction(state,context.actorId,id,selection,geometry):{route:'rejected' as const,reason:'Missing equipment selection'};
 };
 const driver=createManipulateReactionDriver(geometry,mutate);
 function settle(state:readonly Combatant[],invocation:EffectInvocation,random:RandomSource,resolution:EventResolution,trigger?:RuleEvent):EventResolution{
   const changes=[...resolution.changes??[]],events=[...(trigger?[trigger]:[]),...resolution.events??[]],trace=[...resolution.trace??[]];
   if(resolution.status==='pending')return {...resolution,changes,events,trace,continuation:json({kind:'equipment-window-v1',occurrenceId:invocation.occurrenceId,inner:resolution.continuation})};
   const working=applyChanges([...state],changes,mutate,new Set());
   const plan=read(working,invocation),context=invocation.action.context;
   if(resolution.status==='disrupted'||plan.route!=='resolver'||!context.instance)return {status:'disrupted',changes,events,trace};
   const actor=working.find(c=>c.id===context.actorId)!;
   const check=actionDisruption(projectCombatConditions(actor),{id:'interact',traits:['manipulate']});
   if(check){
     const result=resolveFlatCheck(check.dc,dieRollerFromRandom(random));
     events.push({id:invocation.occurrenceId+':flat',type:'check.after',transactionId:context.instance.rootId,actorId:actor.id,actionId:context.actionId,targetIds:[],instance:context.instance,data:{kind:'flat',natural:result.natural,dc:result.dc,success:result.success}});
     if(!result.success)return {status:'disrupted',changes,events,trace};
   }
   changes.push({id:invocation.occurrenceId,type:'equipment.change',entityId:actor.id,source:context.source,data:{actionId:context.actionId,...plan.selection,name:plan.name}});
   return {status:'continue',changes,events,trace};
 }
 return {type:'equipment.interact',
 validate(state,invocation):RuleIssue[]{
   const plan=read(state,invocation);
   return plan.route==='resolver'?[]:[{code:'unsupported-equipment',ruleId:invocation.action.definition.id,message:plan.reason}];
 },
 begin(state,invocation,random){
   const plan=read(state,invocation),context=invocation.action.context;
   if(plan.route!=='resolver'||!context.instance)throw Error('Equipment action unavailable');
   const trigger:RuleEvent={id:invocation.occurrenceId+':manipulate',type:'action.started',transactionId:context.instance.rootId,actorId:context.actorId,actionId:context.actionId,targetIds:[],instance:context.instance,data:{window:'equipment-manipulate'}};
   // Release is still Manipulate (including Grabbed checks) but specifically does not provoke Manipulate reactions.
   if(isRelease(context.actionId as EquipmentActionId))return settle(state,invocation,random,{status:'continue',changes:[],events:[],trace:[]});
   return settle(state,invocation,random,driver.open(state,invocation.action,trigger,random).resolution as EventResolution,trigger);
 },
 resume(state,invocation,value,decision:ReactionDecision,random){
   const saved=value as unknown as {kind:string;occurrenceId:string;inner:Json};
   if(saved?.kind!=='equipment-window-v1'||saved.occurrenceId!==invocation.occurrenceId)throw Error('Invalid equipment continuation');
   return settle(state,invocation,random,driver.resume(state,invocation.action,saved.inner,decision,random).resolution as EventResolution);
 }};
}
