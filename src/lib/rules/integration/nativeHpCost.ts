import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,RuleCost,RuleSource,StateChange} from '../core/contracts';
import type {PreparedAction} from '../core/actionResolver';
import {equalJson,isJson} from '../core/predicates';
import type {RegenerationDamageAuthority} from './regeneration';
import {nativeRegenerationIssue,settleRegenerationHpLoss} from './nativeRegenerationAuthority';

/** Explicit reviewed cost policy. A source that can reduce its owner to zero,
 * spends a different HP pool, or takes damage instead is NOT this resource.
 * No implicit conversion of generic "HP" prose or legacy damage requests. */
export const HP_RETAIN_ONE_RESOURCE='hp:retain-one';
export const HP_COST_CHANGE='resource.pay-hp';
type ActionLookup=(id:string)=>ActionDefinition|undefined;
type Eligibility=(actor:Combatant,source:RuleSource)=>boolean;
export interface HpCostAuthority {
 encounterId:string;turnOwnerId:string;
 lookup:ActionLookup;
 eligible:Eligibility;
 regeneration?:RegenerationDamageAuthority;
}
const id=(v:unknown):v is string=>typeof v==='string'&&v.trim()===v&&v.length>0;
const positive=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
const same=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
export function retainedHpCost(costId:string,amount:number):RuleCost{
 if(!id(costId)||!positive(amount))throw Error('Invalid reviewed HP cost');
 return {id:costId,resource:HP_RETAIN_ONE_RESOURCE,amount};
}
function boundCost(authority:HpCostAuthority,actionId:string,source:RuleSource):RuleCost{
 const action=authority.lookup(actionId);
 const costs=action?.costs.filter(c=>c.resource===HP_RETAIN_ONE_RESOURCE)??[];
 if(!action||!same(action.source,source)||costs.length!==1||!id(costs[0].id)||!positive(costs[0].amount))throw Error('Unbound reviewed HP cost');
 return costs[0];
}
function ownerFor(state:readonly Combatant[],ownerId:string,cost:RuleCost,source:RuleSource,g:HpCostAuthority):Combatant{
 const issue=nativeRegenerationIssue(state,g.encounterId,g.regeneration);
 if(issue)throw Error(issue);
 const actor=state.find(a=>a.id===ownerId);
 if(!id(g.encounterId)||!id(ownerId)||g.turnOwnerId!==ownerId||new Set(state.map(a=>a.id)).size!==state.length||!actor||actor.defeated||
    actor.masterCombatantId||actor.companionKind||actor.mountedOnId||actor.mountedRiderId||state.some(a=>a.masterCombatantId===ownerId)||
    !g.eligible(actor,source))throw Error('HP cost owner unavailable');
 if(!positive(actor.currentHp)||actor.currentHp<=cost.amount)throw Error('Insufficient actual HP to retain one');
 return actor;
}
const changeId=(instanceId:string,costId:string)=>JSON.stringify([instanceId,costId,'hp-cost']);
/** Pure preflight/plan for the ordinary ActionResolver payment port. The
 * complete prepared cost list still belongs to its existing action owner.
 * Unreviewed cost replacement and suppression fail closed. */
export function planNativeHpCost(state:readonly Combatant[],action:PreparedAction,g:HpCostAuthority):StateChange{
 const {definition,context}=action,instance=context.instance;
 if(!instance||instance.mode!=='ordinary'||instance.actorId!==context.actorId||instance.actionId!==definition.id||
    !id(instance.id)||!same(definition,g.lookup(definition.id)))throw Error('Unbound HP cost action');
 const cost=boundCost(g,definition.id,definition.source);
 const prepared=action.costs.filter(c=>c.resource===HP_RETAIN_ONE_RESOURCE);
 if(prepared.length!==1||!same(prepared[0],cost))throw Error('Unsupported HP cost adjustment');
 const actor=ownerFor(state,context.actorId,cost,definition.source,g);
 return {id:changeId(instance.id,cost.id),entityId:actor.id,type:HP_COST_CHANGE,source:definition.source,
  data:{actionId:definition.id,costId:cost.id,instanceId:instance.id,encounterId:g.encounterId,amount:cost.amount}};
}
export function nativeHpCostIssue(state:readonly Combatant[],action:PreparedAction,g:HpCostAuthority):string|undefined{
 try{planNativeHpCost(state,action,g);}catch(e){return e instanceof Error?e.message:String(e);}
}
/** Re-bind the reviewed cost on mutation, not an amount supplied by UI,
 * an effect payload, or a saved receipt. Native root transaction owns
 * duplicate detection and atomic publication. */
export function applyNativeHpCost(state:readonly Combatant[],change:StateChange,g:HpCostAuthority):Combatant[]{
 const d=change.data;
 if(change.type!==HP_COST_CHANGE||Object.keys(d).length!==5||!id(d.actionId)||!id(d.costId)||!id(d.instanceId)||d.encounterId!==g.encounterId||!positive(d.amount)||
    change.id!==changeId(d.instanceId,d.costId))throw Error('Invalid HP cost receipt');
 const cost=boundCost(g,d.actionId,change.source);
 if(cost.id!==d.costId||cost.amount!==d.amount)throw Error('Changed HP cost receipt');
 const actor=ownerFor(state,change.entityId,cost,change.source,g);
 const result=settleRegenerationHpLoss(state,actor.id,cost.amount,g.turnOwnerId,g.regeneration);
 const after=result.state.find(a=>a.id===actor.id);
 if(result.hpLost!==cost.amount||!after||after.currentHp!==actor.currentHp-cost.amount||after.currentHp<1||after.tempHp!==actor.tempHp||after.defeated!==actor.defeated)
  throw Error('Invalid HP cost settlement');
 return result.state;
}
