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
export function resolveRetch(effects:readonly ConditionEffect[],sourceId:string,degree:SaveDegree,minimum=0,extraSuccessReduction=0):ConditionEffect[]{
  if(!Number.isSafeInteger(minimum)||minimum<0)throw new Error('Invalid Sickened recovery floor');
  if(sickenedRecovery(effects,sourceId).kind!=='save')throw new Error('Retch source/DC unresolved');
  if(!Number.isSafeInteger(extraSuccessReduction)||extraSuccessReduction<0)throw new Error('Invalid extra Sickened recovery');
  const amount=degree==='criticalSuccess'?2+extraSuccessReduction:degree==='success'?1+extraSuccessReduction:0;
  const reduced=reduceCondition(effects,'sickened',amount);
  if(!minimum||conditionSources(reduced,'sickened').some(e=>(e.value??0)>=minimum))return reduced;
  const selected=effects.find(e=>e.id===sourceId)!;
  const value=Math.min(selected.value??0,minimum);
  return value>0?[...reduced.filter(e=>e.id!==sourceId),{...selected,value}]:reduced;
}
export function resolveStand(effects:readonly ConditionEffect[],completed:boolean){
  return completed?removeCondition(effects,'prone'):[...effects];
}
/** Escape removes the chosen restraint, never a separate grab or spell.
 * Linked applications are explicitly identified by the effect author. */
export function resolveEscape(effects:readonly ConditionEffect[],applicationIds:readonly string[],degree:SaveDegree){
  if(degree==='failure'||degree==='criticalFailure')return {effects:[...effects],mayStride:false,escapeLockedThisTurn:degree==='criticalFailure'};
  const chosen=new Set(applicationIds);
  return {effects:effects.filter(e=>!chosen.has(e.id)||!['grabbed','restrained','immobilized','escape-bound-speed-penalty','item-effect','slowed','persistent-damage','attached-larva'].includes(e.name)),mayStride:degree==='criticalSuccess',escapeLockedThisTurn:false};
}
