import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import {CONSECUTIVE_STRIDES,type BoundStrideGrant,type ConsecutiveStrideBinding} from './consecutiveStrideActivity';
import {stagedEquipmentProfile,actorVerifiedArmorClassBasis} from './stagedEquipmentModifiers';
import data from '../../../data/compendium/staged-drakeheart-rules.json';

export const FINAL_SURGE=data.items[0].grantedAction.sourceId;
export const EXPIRE_BOUND_DOSE='equipment.expire-bound-dose';
const source={id:FINAL_SURGE,kind:'item',name:'Final Surge'} as const;
export const finalSurgeDefinition:ActionDefinition={id:FINAL_SURGE,source,automation:'automated',traits:{action:[]},
 costs:[{id:FINAL_SURGE+':action',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},
 effects:[{id:FINAL_SURGE+':movement',type:CONSECUTIVE_STRIDES,data:{}}]};
export function finalSurgeRequest(id:string,actorId:string,first:{x:number;y:number},second:{x:number;y:number}):ActionRequest{
 return {id,actorId,actionId:FINAL_SURGE,targetIds:[],choices:{firstX:first.x,firstY:first.y,secondX:second.x,secondY:second.y}};
}
function grant(actor:Combatant,nowSeconds:number|undefined):BoundStrideGrant|undefined{
 const match=stagedEquipmentProfile(actor.conditions);
 if(!match||match.profile.grantedAction.sourceId!==FINAL_SURGE||!actorVerifiedArmorClassBasis(actor)||
    !Number.isSafeInteger(nowSeconds)||nowSeconds!<0||match.condition.expiresAtSeconds!<=nowSeconds!)return;
 return {sourceId:match.profile.sourceId,applicationId:match.condition.applicationId!,expiresAtSeconds:match.condition.expiresAtSeconds!};
}
function matching(actor:Combatant,sourceId:unknown,applicationId:unknown,expiresAtSeconds:unknown){
 const m=stagedEquipmentProfile(actor.conditions);
 return m&&m.profile.grantedAction.sourceId===FINAL_SURGE&&m.condition.sourceId===sourceId&&
   m.condition.applicationId===applicationId&&m.condition.expiresAtSeconds===expiresAtSeconds?m.condition:undefined;
}
export const finalSurgeBinding:ConsecutiveStrideBinding={definition:finalSurgeDefinition,grant,
 finish(state,actorId,bound,rootId){
  const actor=state.find(a=>a.id===actorId);
  if(!actor||!matching(actor,bound.sourceId,bound.applicationId,bound.expiresAtSeconds))return [];
  return [{id:rootId+':expire-dose',entityId:actorId,type:EXPIRE_BOUND_DOSE,source,data:{...bound}}];
 }};
 /** Exact application expiry, not removal by condition name. Replaying a
  * receipt cannot expire a different polymorph or a later dose. */
export function applyBoundDoseExpiration(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(a=>a.id===change.entityId);
 const d=change.data;
 const owned=actor&&matching(actor,d.sourceId,d.applicationId,d.expiresAtSeconds);
 if(!actor||!owned||change.source.id!==FINAL_SURGE||change.source.kind!=='item'||!change.id.endsWith(':expire-dose'))throw Error('Invalid bound dose expiry');
 return state.map(a=>a.id===actor.id?{...a,conditions:a.conditions.filter(c=>c!==owned)}:a);
}
