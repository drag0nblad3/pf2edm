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
