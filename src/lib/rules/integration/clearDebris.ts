import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {PreparedAction} from '../core/actionResolver';
import type {EffectHandler} from '../core/effectRegistry';
import type {GroundGeometry} from './groundMovement';
import {CLEAR_DEBRIS,DEBRIS_CLEAR_CHANGE,debrisClearSource,clearDebrisTerrain} from './battlefieldObjects';
import {getPf2eDistanceFt,footprintCells} from '../combat/gridGeometry';
import {checkLineAndCover} from '../combat/visibility';
import {combatActionRestrictions} from './combatConditionProjection';
import {rootManipulateReactionIssue} from './manipulateReactionDriver';
import {availableHands} from '../../playerEquipmentRules';

/** One ordinary Interact clears one reachable square of loose debris.
 * The source says "until cleared" without specifying a cost; this is the
 * board's bounded adjudication, shared by all actors and debris producers. */
export const clearDebrisDefinition:ActionDefinition={id:CLEAR_DEBRIS,source:debrisClearSource,automation:'automated',traits:{action:[{id:'manipulate'}]},costs:[{id:CLEAR_DEBRIS+':action',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},effects:[{id:CLEAR_DEBRIS+':terrain',type:DEBRIS_CLEAR_CHANGE,data:{}}]};
export function clearDebrisRequest(id:string,actorId:string,x:number,y:number):ActionRequest{return {id,actorId,actionId:CLEAR_DEBRIS,targetIds:[],choices:{x,y}};}
function plan(state:readonly Combatant[],actorId:string,x:unknown,y:unknown,g:GroundGeometry|undefined){
 const actor=state.find(a=>a.id===actorId);
 if(!g?.strike||g.strike.turnOwnerId!==actorId||!actor||actor.defeated||actor.currentHp<=0||actor.zFt!==0||actor.mountedOnId||actor.mountedRiderId||availableHands(actor)<1||
  actor.conditions.some(c=>['Grabbed','Confused','Fleeing','Controlled'].includes(c.name))||combatActionRestrictions(actor,{id:'interact',traits:['manipulate']}).length||
  typeof x!=='number'||typeof y!=='number'||!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||!clearDebrisTerrain(g.tileMap,x,y)||rootManipulateReactionIssue(state,actor,g))return;
 const origin=footprintCells(actor).find(p=>getPf2eDistanceFt(p.x,p.y,x,y)<=5&&!checkLineAndCover(p.x,p.y,x,y,g.tileMap).blocked);
 if(origin)return {x,y,originX:origin.x,originY:origin.y,originZFt:actor.zFt};
}
export function clearDebrisChoices(actor:Combatant,state:readonly Combatant[],g:GroundGeometry){
 return [...g.tileMap.values()].filter(t=>t.clearableDebris&&plan(state,actor.id,t.x,t.y,g)).map(t=>({x:t.x,y:t.y}));
}
export function clearDebrisReady(state:readonly Combatant[],action:PreparedAction,g:GroundGeometry|undefined){
 const c=action.context;return c.actionId===CLEAR_DEBRIS&&!!read(state,action,g);
}
function read(state:readonly Combatant[],action:PreparedAction,g:GroundGeometry|undefined){
 return plan(state,action.context.actorId,action.context.facts['debris.x'],action.context.facts['debris.y'],g);
}
export function createClearDebrisHandler(g:GroundGeometry|undefined):EffectHandler<Combatant[]>{
 return {type:DEBRIS_CLEAR_CHANGE,validate(state,i){return clearDebrisReady(state,i.action,g)?[]:[{code:'debris-unavailable',ruleId:CLEAR_DEBRIS,message:'Requires reachable uncleared debris and a free hand'}];},begin(state,i){
  const p=read(state,i.action,g);if(!p)throw Error('Debris unavailable');
  return {status:'continue',changes:[{id:i.occurrenceId,type:DEBRIS_CLEAR_CHANGE,entityId:i.action.context.actorId,source:debrisClearSource,data:p}],events:[],trace:[]};
 }};
}
export function applyClearDebrisChange(state:readonly Combatant[],change:StateChange,g:GroundGeometry|undefined):Combatant[]{
 const p=plan(state,change.entityId,change.data.x,change.data.y,g);
 if(!p||JSON.stringify(change.source)!==JSON.stringify(debrisClearSource)||JSON.stringify(p)!==JSON.stringify(change.data))throw Error('Invalid clear debris change');
 return [...state]; // the committed battlefield journal owns the terrain
}
