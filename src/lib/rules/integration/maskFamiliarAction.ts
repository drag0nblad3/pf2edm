import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {equalJson,isJson} from '../core/predicates';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {maskFamiliarOwned,transitionFamiliarSpace} from './familiarSpace';

const source={id:'feats:GByIIkeHN3JWkZIZ',name:'Mask Familiar',kind:'feat' as const};
export const MASK_TRANSFORM=source.id+':transform';
export const MASK_TRANSFORM_EFFECT='familiar.mask-transform';
export const maskTransformDefinition:ActionDefinition={id:MASK_TRANSFORM,source,automation:'automated',traits:{action:[]},
 costs:[{id:MASK_TRANSFORM+':cost',resource:'actions',amount:2}],target:{kind:'self',min:0,max:0},
 effects:[{id:MASK_TRANSFORM+':apply',type:MASK_TRANSFORM_EFFECT,data:{}}]};
export function maskTransformRequest(id:string,ownerId:string):ActionRequest{return {id,actorId:ownerId,actionId:MASK_TRANSFORM,targetIds:[]};}
function plan(state:readonly Combatant[],ownerId:string,g?:StrikeGeometry){
 const owner=state.find(c=>c.id===ownerId);
 if(!g||!owner||owner.id!==g.turnOwnerId||!maskFamiliarOwned(owner)||cannotAct(owner)||hasCondition(owner,'Confused')||hasCondition(owner,'Fleeing')||g.regeneration?.grants.length||g.legacyDynamicStrike)return;
 const familiars=state.filter(c=>c.masterCombatantId===ownerId&&c.companionKind==='familiar'&&!c.isSummoned);
 if(familiars.length!==1)return;
 const copy=[...state],next=transitionFamiliarSpace(copy,ownerId,familiars[0].id,g.encounter,g.tileMap);
 return next!==copy?{next,familiar:familiars[0]}:undefined;
}
const same=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
export function createMaskTransformHandler(g?:StrikeGeometry):EffectHandler<Combatant[]>{
 function check(state:readonly Combatant[],i:EffectInvocation){
  const {context,definition}=i.action;
  if(!same(definition,maskTransformDefinition)||!same(i.effect,maskTransformDefinition.effects[0])||context.instance?.mode!=='ordinary'||context.targetIds.length)return;
  return plan(state,context.actorId,g);
 }
 return {type:MASK_TRANSFORM_EFFECT,validate(state,i){return check(state,i)?[]:[{code:'mask-transform-unavailable',ruleId:MASK_TRANSFORM,message:'Requires the owned Mask Familiar feat, a free adjacent familiar or legal shared-space placement, and your turn',source}];},
 begin(state,i){
  const p=check(state,i);if(!p)throw Error('Mask transformation unavailable');
  return {status:'continue',changes:[{id:i.occurrenceId,type:MASK_TRANSFORM_EFFECT,entityId:i.action.context.actorId,source,data:{familiarId:p.familiar.id,wasMerged:!!p.familiar.mergedFamiliar,instanceId:i.action.context.instance!.id}}],events:[],trace:[]};
 }};
}
export function applyMaskTransformChange(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry):Combatant[]{
 const {familiarId,wasMerged,instanceId}=change.data;
 if(change.type!==MASK_TRANSFORM_EFFECT||!same(change.source,source)||Object.keys(change.data).length!==3||typeof familiarId!=='string'||typeof wasMerged!=='boolean'||typeof instanceId!=='string'||change.id!==JSON.stringify([instanceId,maskTransformDefinition.effects[0].id]))throw Error('Invalid mask transformation receipt');
 const p=plan(state,change.entityId,g);
 if(!p||p.familiar.id!==familiarId||!!p.familiar.mergedFamiliar!==wasMerged)throw Error('Mask transformation changed');
 return p.next;
}
