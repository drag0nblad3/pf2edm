import type {ActionDefinition,RuleCost} from './contracts';
import type {ChildPreparation,ResolverPorts} from './resolverContracts';
import {isNonemptyString} from './predicates';
/** A paid activity can grant an ally an ordinary one-action activity as a
 * free action or reaction. This is explicit conversion of its action cost,
 * not a blanket waiver of other costs or permission to invent a grant.
 * Actual recipient consent, grant provenance, resource and trigger checks
 * are mandatory native authority ports; the root resolver owns commits. */
export function delegatedChildCost<S>(state:Readonly<S>,invocation:ChildPreparation,definition:ActionDefinition,ports:Pick<ResolverPorts<S>,'authorizeDelegatedChild'>):{issue?:string;costs?:readonly RuleCost[]}{
 const d=invocation.delegation;
 if(!d)return {};
 if(!isNonemptyString(d.grantId)||!isNonemptyString(d.recipientId)||d.recipientId!==invocation.request.actorId||
  d.recipientId===invocation.parent.actorId||!(d.payment==='free'&&invocation.mode==='subordinate'||d.payment==='reaction'&&invocation.mode==='reaction')||
  !ports.authorizeDelegatedChild)return {issue:'Delegated child requires explicit grant, recipient and payment authority'};
 const ordinary=definition.costs.filter(c=>c.resource==='actions'),covered=invocation.coveredActionCostIds??[];
 if(ordinary.length!==1||ordinary[0].amount!==1||covered.length!==1||covered[0]!==ordinary[0].id||
  definition.costs.some(c=>c.resource==='reaction'||c.resource==='reactions'))
  return {issue:'Delegation converts only one exact ordinary action cost'};
 const issues=ports.authorizeDelegatedChild(structuredClone(state),structuredClone(invocation));
 if(issues.length)return {issue:issues.map(i=>i.message).join('; ')};
 return {costs:d.payment==='reaction'?[{id:invocation.request.id+':delegated-reaction',resource:'reaction',amount:1}]:[]};
}
