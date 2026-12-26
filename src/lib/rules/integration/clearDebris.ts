import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {PreparedAction} from '../core/actionResolver';
import type {EffectHandler} from '../core/effectRegistry';
import type {GroundGeometry} from './groundMovement';
import {CLEAR_DEBRIS,DEBRIS_CLEAR_CHANGE,debrisClearSource,clearDebrisTerrain} from './battlefieldObjects';
import {hasBarriers,clearBarriers} from './temporaryBattlefieldTerrain';
import {getPf2eDistanceFt,footprintCells,getTileElevationFt} from '../combat/gridGeometry';
import {checkLineAndCover} from '../combat/visibility';
import {combatActionRestrictions} from './combatConditionProjection';
import {rootManipulateReactionIssue} from './manipulateReactionDriver';
import {availableHands} from '../../playerEquipmentRules';

/** One ordinary Interact clears one reachable square: of the barriers a spell
 * raised there (Earthworks), or else of loose debris.
 * For debris the source says "until cleared" without specifying a cost; this is the
 * board's bounded adjudication, shared by all actors and debris producers. */
export const clearDebrisDefinition:ActionDefinition={id:CLEAR_DEBRIS,source:debrisClearSource,automation:'automated',traits:{action:[{id:'manipulate'}]},costs:[{id:CLEAR_DEBRIS+':action',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},effects:[{id:CLEAR_DEBRIS+':terrain',type:DEBRIS_CLEAR_CHANGE,data:{}}]};
export function clearDebrisRequest(id:string,actorId:string,x:number,y:number):ActionRequest{return {id,actorId,actionId:CLEAR_DEBRIS,targetIds:[],choices:{x,y}};}
function plan(state:readonly Combatant[],actorId:string,x:unknown,y:unknown,g:GroundGeometry|undefined){
 const actor=state.find(a=>a.id===actorId);
 if(!g?.strike||g.strike.turnOwnerId!==actorId||!actor||actor.defeated||actor.currentHp<=0||actor.mountedOnId||actor.mountedRiderId||availableHands(actor)<1||
  actor.conditions.some(c=>['Grabbed','Confused','Fleeing','Controlled'].includes(c.name))||combatActionRestrictions(actor,{id:'interact',traits:['manipulate']}).length||
  typeof x!=='number'||typeof y!=='number'||!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||rootManipulateReactionIssue(state,actor,g))return;
 const barriers=hasBarriers(state,x,y),zFt=actor.zFt??getTileElevationFt(actor.x,actor.y,g.tileMap);
 if(barriers?Math.abs(zFt-getTileElevationFt(x,y,g.tileMap))>5:actor.zFt!==0||!clearDebrisTerrain(g.tileMap,x,y))return;
 const origin=footprintCells(actor).find(p=>getPf2eDistanceFt(p.x,p.y,x,y)<=5&&!checkLineAndCover(p.x,p.y,x,y,g.tileMap).blocked);
 if(origin)return {x,y,originX:origin.x,originY:origin.y,originZFt:zFt,...(barriers?{barriers}:{})};
}
export function clearDebrisChoices(actor:Combatant,state:readonly Combatant[],g:GroundGeometry){
 const near=footprintCells(actor).flatMap(p=>[-1,0,1].flatMap(dy=>[-1,0,1].map(dx=>({x:p.x+dx,y:p.y+dy}))));
 return near.filter((p,i)=>near.findIndex(q=>q.x===p.x&&q.y===p.y)===i).flatMap(p=>{const found=plan(state,actor.id,p.x,p.y,g);return found?[{...p,label:found.barriers?'Clear barriers':'Clear debris'}]:[];});
}
export function clearDebrisReady(state:readonly Combatant[],action:PreparedAction,g:GroundGeometry|undefined){
 const c=action.context;return c.actionId===CLEAR_DEBRIS&&!!read(state,action,g);
}
function read(state:readonly Combatant[],action:PreparedAction,g:GroundGeometry|undefined){
 return plan(state,action.context.actorId,action.context.facts['debris.x'],action.context.facts['debris.y'],g);
}
export function createClearDebrisHandler(g:GroundGeometry|undefined):EffectHandler<Combatant[]>{
 return {type:DEBRIS_CLEAR_CHANGE,validate(state,i){return clearDebrisReady(state,i.action,g)?[]:[{code:'debris-unavailable',ruleId:CLEAR_DEBRIS,message:'Requires a reachable square to clear and a free hand'}];},begin(state,i){
  const p=read(state,i.action,g);if(!p)throw Error('Debris unavailable');
  return {status:'continue',changes:[{id:i.occurrenceId,type:DEBRIS_CLEAR_CHANGE,entityId:i.action.context.actorId,source:debrisClearSource,data:p}],events:[],trace:[]};
 }};
}
export function applyClearDebrisChange(state:readonly Combatant[],change:StateChange,g:GroundGeometry|undefined):Combatant[]{
 const p=plan(state,change.entityId,change.data.x,change.data.y,g);
 if(!p||JSON.stringify(change.source)!==JSON.stringify(debrisClearSource)||JSON.stringify(p)!==JSON.stringify(change.data))throw Error('Invalid clear debris change');
 if(p.barriers)return clearBarriers(state,p.x,p.y);
 return [...state]; // the committed battlefield journal owns the terrain
}
