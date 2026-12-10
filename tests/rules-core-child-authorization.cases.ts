import { ActionResolver, type ResolverPorts } from '../src/lib/rules/core/actionResolver';
import type { RuleRegistry } from '../src/lib/rules/core/ruleRegistry';
import type { ActionRequest } from '../src/lib/rules/core/contracts';
import type { RuleSnapshot } from '../src/lib/rules/core/transactions';

function assert(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }

export function checkChildAuthorization<S>(registry: RuleRegistry, ports: ResolverPorts<S>, initial: RuleSnapshot<S>, parent: Parameters<ActionResolver<S>['prepareChild']>[1]['parent'], childRequest: ActionRequest): void {
 const resolver = new ActionResolver(registry, ports);
 const delegateResolver=new ActionResolver(registry,{...ports,authorizeDelegatedChild:(_state,inv)=>inv.delegation?.grantId==='active-tactic'&&inv.request.actorId==='b'?[]:[{code:'no-grant',ruleId:inv.request.actionId,message:'No active consented grant'}]});
 const delegatedRequest={...childRequest,id:'delegated-child',actorId:'b',targetIds:['c']};
 const delegated={parent,request:delegatedRequest,coveredActionCostIds:['child-actions'],delegation:{grantId:'active-tactic',recipientId:'b',payment:'free' as const},mode:'subordinate' as const};
 assert(!resolver.prepareChild(initial.state,delegated).allowed,'delegation requires independent opt-in');
 const delegatedFree=delegateResolver.prepareChild(initial.state,delegated);
 assert(delegatedFree.allowed&&delegatedFree.action?.costs.length===1&&delegatedFree.action.costs[0].id==='child-item','free allied child preserves item cost');
 const delegatedReaction=delegateResolver.prepareChild(initial.state,{...delegated,mode:'reaction',delegation:{...delegated.delegation,payment:'reaction'}});
 assert(delegatedReaction.allowed&&delegatedReaction.action?.costs.some(c=>c.resource==='reaction'&&c.amount===1)&&delegatedReaction.action.costs.some(c=>c.resource==='consumable')&&!delegatedReaction.action.costs.some(c=>c.resource==='actions'),'reaction replaces only the one action');
 assert(!delegateResolver.prepareChild(initial.state,{...delegated,delegation:{...delegated.delegation,grantId:'forged'}}).allowed,'forged grant rejected');


 const deniedChild = new ActionResolver(registry, { ...ports, authorizeChild: undefined });
 assert(!deniedChild.prepareChild(initial.state, { parent, mode: 'subordinate', request: childRequest }).allowed, 'missing child authorization fails closed');
 const restrictedChild = new ActionResolver(registry, { ...ports, authorizeChild: () => [{ code: 'not-a-step', ruleId: 'test:child', message: 'Not an active step' }] });
 assert(restrictedChild.prepareChild(initial.state, { parent, mode: 'subordinate', request: childRequest }).issues[0].code === 'not-a-step', 'activity authorization rejects unlisted step');
}
