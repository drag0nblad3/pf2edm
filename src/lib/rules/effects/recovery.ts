import {conditionSources,removeCondition,reduceCondition,type ConditionEffect} from './conditions';
import type {SaveDegree} from './afflictions';
/** An effect's original DC is retained; never invent one from actor level.
 * Ties between equally strong sources with differing DCs need explicit choice. */
export function sickenedRecovery(effects:readonly ConditionEffect[],sourceId?:string):
  {kind:'none'}|{kind:'unresolved';sourceIds:string[]}|{kind:'save';dc:number;sourceId:string}{
  const sources=conditionSources(effects,'sickened');
  if(!sources.length)return {kind:'none'};
  const max=Math.max(...sources.map(e=>e.value??0));
  const strongest=sources.filter(e=>e.value===max);
  const selected=sourceId?strongest.find(e=>e.id===sourceId):strongest[0];
  if(!selected||selected.recoveryDC===undefined||(!sourceId&&strongest.some(e=>e.recoveryDC!==selected.recoveryDC)))
    return {kind:'unresolved',sourceIds:strongest.map(e=>e.id)};
  return {kind:'save',dc:selected.recoveryDC,sourceId:selected.id};
}
/** The save has been resolved and the retch action spent by the caller. */
export function resolveRetch(effects:readonly ConditionEffect[],sourceId:string,degree:SaveDegree):ConditionEffect[]{
  if(sickenedRecovery(effects,sourceId).kind!=='save')throw new Error('Retch source/DC unresolved');
  return reduceCondition(effects,'sickened',degree==='criticalSuccess'?2:degree==='success'?1:0);
}
export function resolveStand(effects:readonly ConditionEffect[],completed:boolean){
  return completed?removeCondition(effects,'prone'):[...effects];
}
/** Escape removes the chosen restraint, never a separate grab or spell.
 * Linked applications are explicitly identified by the effect author. */
export function resolveEscape(effects:readonly ConditionEffect[],applicationIds:readonly string[],degree:SaveDegree){
  if(degree==='failure'||degree==='criticalFailure')return {effects:[...effects],mayStride:false,escapeLockedThisTurn:degree==='criticalFailure'};
  const chosen=new Set(applicationIds);
  return {effects:effects.filter(e=>!chosen.has(e.id)||!['grabbed','restrained','immobilized'].includes(e.name)),mayStride:degree==='criticalSuccess',escapeLockedThisTurn:false};
}
