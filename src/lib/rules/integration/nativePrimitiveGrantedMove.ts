import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,Json} from '../core/contracts';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {equalJson,isJson,isNonemptyString,isRecord} from '../core/predicates';
import type {DieRoller} from '../resolution/checks';
import {answerEvents,grantedMoveOptions,playGrantedMove,recordedDice,replayedDice} from './delegatedTacticMovement';

export const GRANTED_MOVE='movement.granted-reaction',GRANTED_MOVE_CHANGE='primitive.native-granted-move';
export type GrantedMove={mode:'step'|'stride';x:number;y:number};
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid granted move evidence');return v;};
export const grantsMove=(steps:readonly unknown[]|undefined):boolean=>!!steps?.some(s=>isRecord(s)&&s.primitive===GRANTED_MOVE);
export function grantedMoveChoice(v:unknown):GrantedMove|undefined{
 return exact(v,['mode','x','y'])&&(v.mode==='step'||v.mode==='stride')&&Number.isSafeInteger(v.x)&&Number.isSafeInteger(v.y)?{mode:v.mode,x:Number(v.x),y:Number(v.y)}:undefined;
}
/** Every Step and Stride the target could take, for the player to pick from. */
export const grantedMoveChoices=(state:readonly Combatant[],recipientId:string,g:StrikeGeometry):GrantedMove[]=>
 (['step','stride'] as const).flatMap(mode=>grantedMoveOptions(state,recipientId,g,mode).map(({x,y})=>({mode,x,y})));
/** The target spends its reaction to Step or Stride at once. With no square chosen it stays put and keeps its reaction. */
export function nativePrimitiveGrantedMove(lookup:(id:string)=>ActionDefinition|undefined,eligible:(state:readonly Combatant[],originId:string,targetId:string)=>boolean,g:StrikeGeometry,chosen:GrantedMove|undefined):{contract:PrimitiveNativeContract<Combatant[],object>;mutate:MutationPort<Combatant[]>}{
 function settle(state:readonly Combatant[],originId:string,targetId:string,move:GrantedMove,roll:DieRoller){
  const next=eligible(state,originId,targetId)?playGrantedMove(state,targetId,move.x,move.y,g,move.mode,roll,GRANTED_MOVE+':'+targetId):undefined;
  if(!next)throw Error('The target cannot safely go there with its reaction');
  return next;
 }
 return {contract:{maxPlanOccurrences:1,fanout:'independent',handler:{type:GRANTED_MOVE_CHANGE,targetScoped:true,
  validate(state,v){try{
   const registered=lookup(v.action.definition.id);
   if(!registered||!equalJson(json(registered),json(v.action.definition))||!v.targetId||!v.action.context.targetIds.includes(v.targetId))throw Error('Unbound granted move');
   if(chosen)settle(state,v.action.context.actorId,v.targetId,chosen,sides=>sides);
   return [];
  }catch(e){return [{code:'granted-move-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v,random){
   const instance=v.action.context.instance;
   if(!instance||!v.targetId)throw Error('Unbound granted move');
   if(!chosen)return {status:'continue',events:[],trace:[],changes:[]};
   const live=recordedDice(random),met=settle(state,v.action.context.actorId,v.targetId,chosen,live.roll);
   return {status:'continue',events:answerEvents(v.occurrenceId,instance.rootId,instance.actionId,met.told),trace:[],changes:[{id:v.occurrenceId+':move',type:GRANTED_MOVE_CHANGE,entityId:v.targetId,source:v.action.definition.source,data:{actionId:instance.actionId,effectId:v.effect.id,originId:v.action.context.actorId,move:{...chosen},dice:live.dice}}]};
  }
 },bind:(op,review)=>review.action.source.kind==='spell'&&op.scope==='target'&&exact(op.data,['recipient'])&&op.data.recipient==='recipient'?{ok:true,data:op.data}:{ok:false,reason:'Reviewed granted move required'}},mutate(state,change){
  const d=change.data,move=grantedMoveChoice(d.move);
  if(change.type!==GRANTED_MOVE_CHANGE||!exact(d,['actionId','effectId','originId','move','dice'])||![d.actionId,d.effectId,d.originId].every(isNonemptyString)||!move||!chosen||!equalJson(json(d.move),json({...chosen})))throw Error('Invalid granted move receipt');
  const action=lookup(String(d.actionId));
  if(!action?.effects.some(e=>e.id===d.effectId&&e.type===GRANTED_MOVE_CHANGE)||!equalJson(json(action.source),json(change.source)))throw Error('Unbound granted move receipt');
  const tape=replayedDice(d.dice),met=settle(state,String(d.originId),change.entityId,move,tape.roll);tape.done();
  return met.state;
 }};
}
