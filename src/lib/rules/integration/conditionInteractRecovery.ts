import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import type {GroundGeometry} from './groundMovement';
import {manipulateSequenceEffect} from './manipulateSequenceDefinitions';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';
import {cannotAct,hasCondition,removeLiveConditionSource} from '../combat/conditionState';
import {settleCombatConditionList} from './combatConditionGrants';
import {isElapsedRecoveryLocked} from '../effects/elapsedRecoveryLock';

export const RECOVER_CONDITION_INTERACT='basic:recover-condition-interact';
export const CONDITION_INTERACT_EFFECT='condition.recover-interact';
const source={id:RECOVER_CONDITION_INTERACT,kind:'basic' as const,name:'Wipe away condition'};
export const conditionInteractDefinition:ActionDefinition={
 id:RECOVER_CONDITION_INTERACT,source,automation:'automated',traits:{action:[{id:'manipulate'}]},
 costs:[{id:RECOVER_CONDITION_INTERACT+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
 effects:[manipulateSequenceEffect(RECOVER_CONDITION_INTERACT+':interact',['recover-penalty']),{id:RECOVER_CONDITION_INTERACT+':recover',type:CONDITION_INTERACT_EFFECT,data:{}}]
};
export function conditionInteractGrantValid(c:ConditionInstance):boolean{
 return c.interactRecovery==='self'&&['Blinded','Dazzled'].includes(c.name)&&
 typeof c.sourceId==='string'&&!!c.sourceId&&typeof c.applicationId==='string'&&!!c.applicationId&&
 !c.affliction&&!c.afflictionGrant&&!isElapsedRecoveryLocked(c);
}
export function conditionInteractChoices(actor:Combatant):ConditionInstance[]{
 return actor.conditions.filter(c=>conditionInteractGrantValid(c)&&actor.conditions.filter(k=>k.applicationId===c.applicationId).length===1);
}
export function conditionInteractRequest(id:string,actorId:string,applicationId:string):ActionRequest{
 return {id,actorId,actionId:RECOVER_CONDITION_INTERACT,targetIds:[actorId],choices:{applicationId}};
}
function plan(state:readonly Combatant[],actorId:string,applicationId:unknown,g:StrikeGeometry|undefined){
 if(!g||g.turnOwnerId!==actorId||typeof applicationId!=='string'||!applicationId)return;
 const actor=state.find(c=>c.id===actorId);
 if(!actor||cannotAct(actor)||actor.currentHp<=0||actor.masterCombatantId||actor.companionKind||
 hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')||combatActionRestrictions(actor,{id:'interact',traits:['manipulate']}).length)return;
 const condition=conditionInteractChoices(actor).find(c=>c.applicationId===applicationId);
 if(condition)return {actor,condition};
}
export function conditionInteractEligible(state:readonly Combatant[],i:EffectInvocation,g:StrikeGeometry|undefined):boolean{
 const c=i.action.context;
 return i.action.definition.id===RECOVER_CONDITION_INTERACT&&c.targetIds.length===1&&c.targetIds[0]===c.actorId&&i.targetId===undefined&&c.instance?.mode==='ordinary'&&!!plan(state,c.actorId,c.facts['condition.interactApplicationId'],g);
}
export function createConditionInteractHandler(g:GroundGeometry|undefined):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],i:EffectInvocation)=>conditionInteractEligible(state,i,g?.strike)?plan(state,i.action.context.actorId,i.action.context.facts['condition.interactApplicationId'],g?.strike):undefined;
 return {type:CONDITION_INTERACT_EFFECT,
  validate(state,i){return read(state,i)?[]:[{code:'condition-interact-unavailable',ruleId:i.effect.id,message:'No eligible source-owned self Interact grant'}];},
  begin(state,i,random){
   const p=read(state,i),c=i.action.context;
   if(!p)return {status:'disrupted',changes:[],events:[],trace:[]};
   const disruption=actionDisruption(projectCombatConditions(p.actor),{id:'interact',traits:['manipulate']});
   const check=disruption?resolveFlatCheck(disruption.dc,dieRollerFromRandom(random)):undefined;
   const events=check?[{id:i.occurrenceId+':flat',type:'check.after' as const,transactionId:c.instance!.rootId,actorId:c.actorId,actionId:RECOVER_CONDITION_INTERACT,targetIds:[c.actorId],instance:c.instance,data:{kind:'flat',natural:check.natural,dc:check.dc,success:check.success}}]:[];
   if(check&&!check.success)return {status:'disrupted',changes:[],events,trace:[]};
   return {status:'continue',changes:[{id:i.occurrenceId,type:CONDITION_INTERACT_EFFECT,entityId:c.actorId,source,data:{applicationId:p.condition.applicationId!,sourceId:p.condition.sourceId!,name:p.condition.name}}],events,trace:[]};
  }
 };
}
export function applyConditionInteractChange(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined):Combatant[]{
 const {applicationId,sourceId,name}=change.data;
 if(change.type!==CONDITION_INTERACT_EFFECT||Object.keys(change.data).length!==3||JSON.stringify(change.source)!==JSON.stringify(source))throw Error('Invalid Interact recovery receipt');
 const p=plan(state,change.entityId,applicationId,g);
 if(!p||p.condition.sourceId!==sourceId||p.condition.name!==name)throw Error('Stale or unbound Interact recovery');
 return state.map(a=>a.id===p.actor.id?settleCombatConditionList(a,removeLiveConditionSource(a.conditions,p.condition.name,p.condition.sourceId!,p.condition.applicationId)):a);
}
