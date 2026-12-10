import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import {recoverCompiledPenalty} from '../effects/compiledPenaltyRecovery';
import {manipulateSequenceEffect} from './manipulateSequenceDefinitions';
import {bindPublishedPenaltySave,FILTH_WAVE_ACTION,filthWavePenalty} from './publishedPenaltySave';
import {validateLiveCompiledEffects} from './liveCompiledEffects';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';
import {withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {hasCondition} from '../combat/conditionState';
import type {StrikeGeometry} from './atomicStrike';
import type {GroundGeometry} from './groundMovement';

export const CLEAN_PENALTY='basic:clean-penalty';
export const RECOVER_PENALTY='compiled-effect.recover-penalty';
const source={id:CLEAN_PENALTY,kind:'basic' as const,name:'Clean off penalty'};
export const cleanPenaltyDefinition:ActionDefinition={
 id:CLEAN_PENALTY,source,automation:'automated',traits:{action:[{id:'manipulate'}]},
 costs:[{id:CLEAN_PENALTY+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
 effects:[manipulateSequenceEffect(CLEAN_PENALTY+':interact',['recover-penalty']),{id:CLEAN_PENALTY+':recover',type:RECOVER_PENALTY,data:{}}]
};
export function cleanPenaltyRequest(id:string,actorId:string,targetId:string):ActionRequest{
 return {id,actorId,actionId:CLEAN_PENALTY,targetIds:[targetId]};
}
/** Source-derived recovery policy; saved values and request data do not
 * authorize arbitrary modifier edits. */
function plan(state:readonly Combatant[],actorId:string,targetId:string|undefined,g:StrikeGeometry|undefined){
 if(!g||g.turnOwnerId!==actorId||!targetId)return;
 const actor=state.find(a=>a.id===actorId),target=state.find(a=>a.id===targetId);
 if(!actor||actor.defeated||actor.currentHp<=0||!target||target.defeated||!target.compiledEffects||
  actor.masterCombatantId||actor.companionKind||actor.mountedOnId||actor.mountedRiderId||
  target.masterCombatantId||target.companionKind||target.mountedOnId||target.mountedRiderId||
  combatActionRestrictions(actor,{id:'interact',traits:['manipulate']}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return;
 if(actorId!==targetId&&(!withinCreatureReach(actor,target,5)||checkCreatureLine(actor,target,g.tileMap,5,true).blocked))return;
 const inventory=target.compiledEffects;
 if(validateLiveCompiledEffects(inventory,target.id,new Set(state.map(a=>a.id))))return;
 const groups=inventory.groups.filter(group=>group.sourceId===filthWavePenalty.source.id);
 if(groups.length!==1)return;
 const group=groups[0],origin=state.find(a=>a.id===group.ownerId);
 const bound=origin&&bindPublishedPenaltySave(origin,FILTH_WAVE_ACTION,g);
 if(!bound?.timedPenalty)return;
 const binding={groupId:group.id,originId:group.ownerId,recipientId:target.id,definition:bound.timedPenalty.definition,step:5};
 try{return {actor,target,binding,next:recoverCompiledPenalty(inventory,binding,{nowSeconds:g.nowSeconds,encounterId:g.encounter.id})};}catch{return;}
}
export function cleanPenaltyEligible(state:readonly Combatant[],actorId:string,targetId:string|undefined,g:StrikeGeometry|undefined):boolean{
 return !!plan(state,actorId,targetId,g);
}
export function createPenaltyRecoveryHandler(g:GroundGeometry|undefined):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>
  i.action.definition.id===CLEAN_PENALTY&&i.action.context.targetIds.length===1&&i.targetId===undefined&&i.action.context.instance?.mode==='ordinary'?
  plan(state,i.action.context.actorId,i.action.context.targetIds[0],g?.strike):undefined;
 return {type:RECOVER_PENALTY,
  validate(state,i){return read(state,i)?[]:[{code:'penalty-recovery-unavailable',ruleId:i.effect.id,message:'No reachable source-owned recoverable penalty'}];},
  begin(state,i,random){
   const p=read(state,i),context=i.action.context;
   if(!p)return {status:'disrupted',changes:[],events:[],trace:[]};
   const check=actionDisruption(projectCombatConditions(p.actor),{id:'interact',traits:['manipulate']});
   const result=check?resolveFlatCheck(check.dc,dieRollerFromRandom(random)):undefined;
   const events=result?[{id:i.occurrenceId+':flat',type:'check.after' as const,transactionId:context.instance!.rootId,actorId:p.actor.id,actionId:CLEAN_PENALTY,targetIds:[p.target.id],instance:context.instance,data:{kind:'flat',natural:result.natural,dc:result.dc,success:result.success}}]:[];
   if(result&&!result.success)return {status:'disrupted',changes:[],events,trace:[]};
   return {status:'continue',changes:[{id:i.occurrenceId,type:RECOVER_PENALTY,entityId:p.target.id,source,data:{actorId:p.actor.id,groupId:p.binding.groupId}}],events,trace:[]};
  }};
}
export function applyPenaltyRecoveryChange(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined):Combatant[]{
 const {actorId,groupId}=change.data;
 if(change.type!==RECOVER_PENALTY||typeof actorId!=='string'||typeof groupId!=='string'||Object.keys(change.data).length!==2||JSON.stringify(change.source)!==JSON.stringify(source))throw Error('Invalid penalty recovery receipt');
 const p=plan(state,actorId,change.entityId,g);
 if(!p||p.binding.groupId!==groupId)throw Error('Unbound penalty recovery');
 return state.map(a=>a.id===p.target.id?{...a,compiledEffects:p.next.groups.length?p.next:undefined}:a);
}
