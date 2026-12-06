import type {Combatant} from '../../../types/pf2e';
import type {PlayerActionKind} from '../../playerRules';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {combatActionRestrictions} from './combatConditionProjection';
import {reconcileOwnedResources,recoverOwnedResources,spendOwnedResources,validateOwnedResourceInventory,type OwnedResourceDefinition,type OwnedResourceEntry} from './ownedSpecialResources';
import type {ResourceCost} from '../resolution/resources';

export type OwnedResourceAuthority=ReadonlyMap<string,readonly OwnedResourceDefinition[]>;
/** Only complete trusted acquisition inventories may initialize or remove pools.
 * Existing spent values survive inventory refresh. Encounter entry must carry
 * campaign-owned resource balances, not reinitialize previously spent pools. */
export function reconcileCombatOwnedResources(actor:Combatant,definitions:readonly OwnedResourceDefinition[]):Combatant{
 const entries=reconcileOwnedResources(actor.ownedResources??[],actor.id,definitions);
 return {...actor,ownedResources:entries.length?entries:undefined};
}
export function combatOwnedResourceIssue(actor:Combatant,authority?:OwnedResourceAuthority):string|undefined{
 try{
  const definitions=authority?.get(actor.id);
  if(!definitions&&actor.ownedResources!==undefined)return 'Owned resources require authoritative acquisition inventory';
  if(definitions)validateOwnedResourceInventory(actor.ownedResources??[],actor.id,definitions);
 }catch(e){return e instanceof Error?e.message:'Malformed owned resources';}
}
/** The already-authorized action supplies its exact resource bundle. Failed
 * action or resource payment never partially mutates either pool. The root
 * transaction is responsible for committing this transition once and for
 * interruption timing; costs are not reconstructed from an arbitrary request. */
export function payCombatOwnedResourceAction(state:readonly Combatant[],actorId:string,authority:OwnedResourceAuthority,request:{actionId:PlayerActionKind;actionCost:0|1|2|3;costs:readonly ResourceCost[];traits:readonly string[]}):
 {ok:true;state:Combatant[]}|{ok:false;reason:string}{
 if(new Set(state.map(a=>a.id)).size!==state.length)return {ok:false,reason:'Duplicate combatant identity'};
 const actor=state.find(a=>a.id===actorId),definitions=authority.get(actorId);
 if(!actor||actor.defeated||!definitions)return {ok:false,reason:'Missing resource action authority'};
 if(![0,1,2,3].includes(request.actionCost))return {ok:false,reason:'Invalid action cost'};
 const restrictions=combatActionRestrictions(actor,{id:request.actionId,traits:request.traits});
 if(restrictions.length)return {ok:false,reason:'Action restricted'};
 const debit=planCombatActionDebit(state,actorId,request.actionCost,0,request.actionId);
 if(!debit)return {ok:false,reason:'Insufficient action resources'};
 try{
  const paid=spendOwnedResources(actor.ownedResources??[],actorId,definitions,request.costs);
  if(!paid.ok)return paid;
  return {ok:true,state:applyCombatActionDebit(state,debit).map(a=>a.id===actorId?{...a,ownedResources:paid.entries.length?paid.entries:undefined}:a)};
 }catch(e){return {ok:false,reason:e instanceof Error?e.message:'Invalid resource payment'};}
}
/** Only the campaign daily-preparation transaction authorizes this boundary.
 * Repeated boundary delivery is prevented by that owner, not by a local clock. */
export function recoverCombatOwnedResources(actor:Combatant,authority:OwnedResourceAuthority,event:{kind:'daily-preparations';actorId:string}):Combatant{
 const definitions=authority.get(actor.id);
 if(!definitions)throw Error('Missing owned resource recovery authority');
 const entries=recoverOwnedResources(actor.ownedResources??[],actor.id,definitions,event);
 return {...actor,ownedResources:entries.length?entries:undefined};
}
export interface OwnedResourceCheckpointAuthority{
 definitions:OwnedResourceAuthority;
 committed:ReadonlyMap<string,readonly OwnedResourceEntry[]>;
 pending?:ReadonlyMap<string,readonly OwnedResourceEntry[]>;
}
const canonical=(entries:readonly OwnedResourceEntry[])=>JSON.stringify(entries.map(e=>[e.id,e.ownerId,e.instanceId,e.sourceId,e.slug,e.maximum,e.current]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
export function ownedResourceCheckpointIssue(actors:readonly Combatant[],authority?:OwnedResourceCheckpointAuthority,pending=false):string|undefined{
 try{
  if(!authority)return actors.some(a=>a.ownedResources!==undefined)?'Owned resource checkpoint requires authoritative acquisition and balance state':undefined;
  const expected=pending?authority.pending:authority.committed;
  if(!expected)return 'Pending owned resources require working balance authority';
  const ids=new Set(actors.map(a=>a.id));
  if([...authority.definitions.keys(),...expected.keys()].some(id=>!ids.has(id)))return 'Missing owned resource owner';
  for(const actor of actors){
   const issue=combatOwnedResourceIssue(actor,authority.definitions);if(issue)return issue;
   const actual=actor.ownedResources??[],wanted=expected.get(actor.id)??[];
   validateOwnedResourceInventory(wanted,actor.id,authority.definitions.get(actor.id)??[]);
   if(canonical(actual)!==canonical(wanted))return 'Owned resource checkpoint balance differs from authority';
  }
 }catch(e){return e instanceof Error?e.message:'Malformed owned resource checkpoint';}
}

/** Bridge to the existing resolver's pay/mutate ports. The caller creates it
 * from an independently reviewed action definition and acquired pool inventory.
 * The resolver still owns restrictions, event windows, revision and replay. */
export function ownedResourcePaymentPort(authority:OwnedResourceAuthority){
 const type='combat.owned-resource-debit';
 const plan=(state:readonly Combatant[],action:import('../core/actionResolver').PreparedAction)=>{
  const {context,definition,costs}=action;
  if(definition.id!==context.actionId||definition.automation!=='automated')throw Error('Invalid owned resource action definition');
  const definitions=authority.get(context.actorId);
  if(!definitions)throw Error('Missing owned resource action authority');
  const ids=new Set(definitions.map(d=>JSON.stringify([d.ownerId,d.instanceId,d.sourceId,d.slug])));
  const actionCost=costs.filter(c=>c.resource==='actions').reduce((n,c)=>n+c.amount,0);
  const resources=costs.filter(c=>c.resource!=='actions');
  const declared=definition.costs.filter(c=>c.resource!=='actions');
  // A reviewed exception may suppress every special cost or replace it with
  // zero. Still require the underlying declared pool to be acquired.
  if(![0,1,2,3].includes(actionCost)||!declared.length||declared.some(c=>!ids.has(c.resource))||resources.some(c=>!declared.some(d=>d.id===c.id&&d.resource===c.resource)||!Number.isSafeInteger(c.amount)||c.amount<0))
   throw Error('Unsupported owned resource action costs');
  const request={actionId:definition.id,actionCost:actionCost as 0|1|2|3,costs:resources.filter(c=>c.amount>0).map(c=>({id:c.resource,amount:c.amount})),traits:(context.traits.action??[]).map(t=>t.id)};
  const result=payCombatOwnedResourceAction(state,context.actorId,authority,request);
  if(!result.ok)throw Error(result.reason);
  return {request,result};
 };
 return {
  /** Bind a unique change identity to the resolver request, not a pool ID. */
  pay(state:readonly Combatant[],action:import('../core/actionResolver').PreparedAction,changeId:string):import('../core/contracts').StateChange{
   const {request}=plan(state,action);
   if(!changeId.trim())throw Error('Missing payment change identity');
   return {id:changeId,type,entityId:action.context.actorId,source:action.definition.source,data:{actionId:request.actionId,actionCost:request.actionCost,costs:request.costs,traits:request.traits}};
  },
  /** Recompute against the reviewed prepared action; never trust receipt data
   * to change the amount, pool, payer, traits or action cost. */
  mutate(state:readonly Combatant[],action:import('../core/actionResolver').PreparedAction,change:import('../core/contracts').StateChange):Combatant[]{
   const {request,result}=plan(state,action);
   if(change.type!==type||change.entityId!==action.context.actorId||change.source.id!==action.definition.source.id||
    change.data.actionId!==request.actionId||change.data.actionCost!==request.actionCost||
    JSON.stringify(change.data.costs)!==JSON.stringify(request.costs)||JSON.stringify(change.data.traits)!==JSON.stringify(request.traits))
    throw Error('Owned resource payment differs from prepared action');
   return result.state;
  }
 };
}
