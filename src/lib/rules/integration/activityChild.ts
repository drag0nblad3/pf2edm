import type { ActionDefinition, ActionInstance, Json } from '../core/contracts';
import type { EffectInvocation } from '../core/effectRegistry';
import type { GroundPlan } from './groundMovement';
/** Internal child context for existing registered handlers. Only the parent
 * pays ordinary actions. Selections are bound by the activity implementation. */
export function activityChildInvocation(parent:ActionInstance,id:string,definition:ActionDefinition,facts:Record<string,Json>,options:readonly string[]=[]):EffectInvocation{
 const child:ActionInstance={id,rootId:parent.rootId,parentId:parent.id,actorId:parent.actorId,actionId:definition.id,mode:'subordinate'};
 return {index:0,occurrenceId:JSON.stringify([id,definition.effects[0].id]),effect:definition.effects[0],action:{
   definition,costs:[],modifiers:[],exceptions:[],context:{actorId:child.actorId,targetIds:[],source:definition.source,actionId:definition.id,traits:definition.traits,options,facts,instance:child,parentActionId:parent.actionId}
 }};
}
export function movementChildFacts(move:Extract<GroundPlan,{route:'resolver'}>):Record<string,Json>{
 return {'movement.route':'resolver','movement.path':move.path,'movement.cost':move.cost,'movement.suppressReactions':move.suppressReactions};
}
