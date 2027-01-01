import type {Combatant,SpellEntry} from '../../../types/pf2e';
import type {ActionRequest} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import type {CastExecutionSelection} from './spellCastResources';
import {planAtomicSaveTargets} from './atomicSpellTargetPlan';
import {warpPoint} from './warpSpace';
import {spellshapeKind,spellshapeCost} from './spellshapes';

export const costs=[1,2,3] as const;
type Cost=typeof costs[number];
export const actionId=(cost:Cost,area=false)=>'spell:direct-save:'+(area?'area:':'')+cost;
export const gustingActionId=(cost:1|2)=>'spell:direct-save:gusting:'+cost;
/** A spellshape and the cast it shapes, debited together (cost + 1, or cost for a free shape). */
export const shapedActionId=(cost:Cost,area=false,free=false)=>'spell:direct-save:'+(area?'area:':'')+(free?'free-shaped:':'shaped:')+cost;
const shapedCost=(actionId:string)=>[false,true].flatMap(area=>[false,true].flatMap(free=>costs.map(cost=>({cost,area,free})))).find(s=>shapedActionId(s.cost,s.area,s.free)===actionId);
export function spellshapeFor(request:ActionRequest){
 const shaped=shapedCost(request.actionId);
 return shaped&&shaped.free===(spellshapeCost(request.choices?.spellshape)===0)?spellshapeKind(request.choices?.spellshape):undefined;
}
export function gustingChoiceFor(request:ActionRequest):import('./directGustingSpell').GustingChoice|undefined{
 const choices=request.choices;
 if(![gustingActionId(1),gustingActionId(2)].includes(request.actionId)||!choices||
  (choices.gustingOrder!=='before'&&choices.gustingOrder!=='after')||typeof choices.gustingX!=='number'||!Number.isSafeInteger(choices.gustingX)||typeof choices.gustingY!=='number'||!Number.isSafeInteger(choices.gustingY)||
  Object.keys(choices).some(k=>!['optionKey','rank','gustingOrder','gustingX','gustingY'].includes(k)))return;
 return {order:choices.gustingOrder,x:choices.gustingX,y:choices.gustingY};
}

/** Spell Relay: the ally's space this spell comes from. */
export function relayFor(request:ActionRequest){const from=warpPoint(request.choices?.warpFrom);return from?.relayId===undefined?undefined:from;}
export const isAreaRequest=(r:ActionRequest)=>costs.some(c=>r.actionId===actionId(c,true))||shapedCost(r.actionId)?.area===true;
export function targetPlan(state:readonly Combatant[],request:ActionRequest,spell:SpellEntry,g:StrikeGeometry){
 const area=isAreaRequest(request);
 const x=request.choices?.aimX,y=request.choices?.aimY;
 const planned=planAtomicSaveTargets(state,request.actorId,spell,area?{kind:'area',aim:typeof x==='number'&&typeof y==='number'?{x,y}:undefined}:{kind:'direct',targetIds:request.targetIds},g.encounter,g.tileMap,undefined,relayFor(request));
 if(planned.ok&&(planned.plan.targets.length!==request.targetIds.length||planned.plan.targets.some((t,i)=>t.id!==request.targetIds[i])))return {ok:false as const,reason:'Area recipients changed or incomplete'};
 return planned;
}
export function selectionFor(request:ActionRequest):CastExecutionSelection|undefined{
 const gusting=gustingChoiceFor(request);
 if(gusting){
  const actionCost=([1,2] as const).find(c=>gustingActionId(c)===request.actionId),key=request.choices?.optionKey,rank=request.choices?.rank;
  return actionCost&&typeof key==='string'&&typeof rank==='number'?{actorId:request.actorId,optionKey:key,rank,actionCost}:undefined;
 }
 const area=isAreaRequest(request),shaped=shapedCost(request.actionId);
 const actionCost=shaped?.cost??costs.find(c=>actionId(c,area)===request.actionId),key=request.choices?.optionKey,rank=request.choices?.rank;
 if(shaped&&!spellshapeFor(request))return;
 if(!actionCost||typeof key!=='string'||typeof rank!=='number'||Object.keys(request.choices??{}).some(k=>!(area?['optionKey','rank','aimX','aimY']:shaped?['optionKey','rank']:['optionKey','rank','bloodMagic','bloodMove']).concat(shaped?['spellshape']:['warpFrom']).includes(k))||(area&&!(request.choices?.aimX===undefined&&request.choices?.aimY===undefined)&&(!Number.isSafeInteger(request.choices?.aimX)||!Number.isSafeInteger(request.choices?.aimY)))||(request.choices?.bloodMagic!==undefined&&typeof request.choices.bloodMagic!=='string'))return;
 const warpFrom=relayFor(request);
 if(request.choices?.warpFrom!==undefined&&!warpFrom)return;
 return {actorId:request.actorId,optionKey:key,rank,actionCost,...(warpFrom?{warpFrom}:{})};
}
