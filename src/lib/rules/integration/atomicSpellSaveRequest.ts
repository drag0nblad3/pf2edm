import type {Combatant,SpellEntry} from '../../../types/pf2e';
import type {ActionRequest} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import type {CastExecutionSelection} from './spellCastResources';
import {planAtomicSaveTargets} from './atomicSpellTargetPlan';

export const costs=[1,2,3] as const;
type Cost=typeof costs[number];
export const actionId=(cost:Cost,area=false)=>'spell:direct-save:'+(area?'area:':'')+cost;
export const gustingActionId=(cost:1|2)=>'spell:direct-save:gusting:'+cost;
export function gustingChoiceFor(request:ActionRequest):import('./directGustingSpell').GustingChoice|undefined{
 const choices=request.choices;
 if(![gustingActionId(1),gustingActionId(2)].includes(request.actionId)||!choices||
  (choices.gustingOrder!=='before'&&choices.gustingOrder!=='after')||typeof choices.gustingX!=='number'||!Number.isSafeInteger(choices.gustingX)||typeof choices.gustingY!=='number'||!Number.isSafeInteger(choices.gustingY)||
  Object.keys(choices).some(k=>!['optionKey','rank','gustingOrder','gustingX','gustingY'].includes(k)))return;
 return {order:choices.gustingOrder,x:choices.gustingX,y:choices.gustingY};
}

export const isAreaRequest=(r:ActionRequest)=>costs.some(c=>r.actionId===actionId(c,true));
export function targetPlan(state:readonly Combatant[],request:ActionRequest,spell:SpellEntry,g:StrikeGeometry){
 const area=isAreaRequest(request);
 const x=request.choices?.aimX,y=request.choices?.aimY;
 const planned=planAtomicSaveTargets(state,request.actorId,spell,area?{kind:'area',aim:typeof x==='number'&&typeof y==='number'?{x,y}:undefined}:{kind:'direct',targetIds:request.targetIds},g.encounter,g.tileMap);
 if(planned.ok&&(planned.plan.targets.length!==request.targetIds.length||planned.plan.targets.some((t,i)=>t.id!==request.targetIds[i])))return {ok:false as const,reason:'Area recipients changed or incomplete'};
 return planned;
}
export function selectionFor(request:ActionRequest):CastExecutionSelection|undefined{
 const gusting=gustingChoiceFor(request);
 if(gusting){
  const actionCost=([1,2] as const).find(c=>gustingActionId(c)===request.actionId),key=request.choices?.optionKey,rank=request.choices?.rank;
  return actionCost&&typeof key==='string'&&typeof rank==='number'?{actorId:request.actorId,optionKey:key,rank,actionCost}:undefined;
 }
 const area=isAreaRequest(request),actionCost=costs.find(c=>actionId(c,area)===request.actionId),key=request.choices?.optionKey,rank=request.choices?.rank;
 if(!actionCost||typeof key!=='string'||typeof rank!=='number'||Object.keys(request.choices??{}).some(k=>!(area?['optionKey','rank','aimX','aimY']:['optionKey','rank','bloodMagic']).includes(k))||(area&&!(request.choices?.aimX===undefined&&request.choices?.aimY===undefined)&&(!Number.isSafeInteger(request.choices?.aimX)||!Number.isSafeInteger(request.choices?.aimY)))||(request.choices?.bloodMagic!==undefined&&typeof request.choices.bloodMagic!=='string'))return;
 return {actorId:request.actorId,optionKey:key,rank,actionCost};
}
