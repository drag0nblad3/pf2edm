import assert from 'node:assert/strict';
import type { RuleSource } from '../src/lib/rules/core/contracts';
import { collectDeferredContributions, sourceOccurrenceId, type RuntimeContribution, type RuntimeDispatchContext } from '../src/lib/rules/core/runtimeOwnership';

const source:RuleSource={id:'feat:fixture',kind:'feat',name:'Fixture',origin:'archive@pinned'};
const dispatch:RuntimeDispatchContext={phase:'before-roll',subjectId:'defender',domains:{},
 scope:{context:{actorId:'attacker',actionId:'strike',targetIds:['defender','other'],source,traits:{},options:[],facts:{},
 roll:{id:'save:1',kind:'save',selector:'will',subjectId:'defender',opposingId:'attacker'}},
 selectors:['will','saving-throw'],knownOptions:[],completeTraits:[],itemInstanceId:'selected'}};
const row:RuntimeContribution={kind:'modifier',phase:'before-roll',priority:10,
 occurrence:{source,revision:'pinned',path:'rule:0',fingerprint:'a'.repeat(64)},
 acquisition:{ownerId:'defender',instanceId:'acquisition:1',documentId:source.id,kind:'grant',activation:'active'},
 ownership:'disjoint',scope:{domain:'roll',selectors:['will','saving-throw'],ownerRole:'subject'},
 payload:{type:'status',value:1}};
const later:RuntimeContribution={...row,priority:20,occurrence:{...row.occurrence,path:'rule:1'}};
const ids=(rows:readonly RuntimeContribution[])=>collectDeferredContributions(dispatch,rows).deferred.map(r=>r.id);
assert.deepEqual(ids([later,row]),[sourceOccurrenceId(row.occurrence,row.acquisition),sourceOccurrenceId(later.occurrence,later.acquisition)]);
assert.deepEqual(collectDeferredContributions(dispatch,[later,row]),collectDeferredContributions(dispatch,[row,later]));
assert.equal(ids([row]).length,1); // two matching aliases, one occurrence
assert.equal(ids([{...row,phase:'damage-assembly'}]).length,0);
assert.equal(ids([{...row,acquisition:{...row.acquisition,ownerId:'other'}}]).length,0);
assert.equal(ids([{...row,acquisition:{...row.acquisition,ownerId:'attacker'},scope:{...row.scope,ownerRole:'opposing'}}]).length,1);
assert.equal(ids([{...row,acquisition:{...row.acquisition,activation:'inactive'}}]).length,0);
assert.equal(collectDeferredContributions(dispatch,[row,{...later,ownership:'native-owned'}]).deferred.length,0);
assert.equal(collectDeferredContributions(dispatch,[row,row]).issues[0].code,'duplicate-occurrence');
assert.equal(collectDeferredContributions(dispatch,[{...row,occurrence:{...row.occurrence,fingerprint:''}}]).issues[0].code,'invalid-contribution');
assert.equal(collectDeferredContributions({...dispatch,subjectId:'other'},[row]).issues[0].code,'invalid-dispatch-context');
assert.equal(collectDeferredContributions({...dispatch,phase:'turn-start'},[]).issues[0].code,'invalid-dispatch-context');
const event={id:'event:1',type:'turn.start' as const,transactionId:'tx:1',actorId:'defender',actionId:'turn',targetIds:[],data:{}};
const lifecycleDispatch:RuntimeDispatchContext={...dispatch,phase:'turn-start',lifecycle:{phase:'turn-start',event},
 scope:{...dispatch.scope,context:{...dispatch.scope.context,roll:undefined}},domains:{event:['turn.start']}};
const lifecycleRow:RuntimeContribution={...row,phase:'turn-start',scope:{domain:'event',selectors:['turn.start'],ownerRole:'subject'}};
assert.equal(collectDeferredContributions(lifecycleDispatch,[lifecycleRow]).deferred.length,1);
assert.equal(collectDeferredContributions({...lifecycleDispatch,lifecycle:{phase:'turn-start',event:{...event,type:'turn.end'}}},[lifecycleRow]).issues[0].code,'invalid-dispatch-context');
assert.equal(collectDeferredContributions(dispatch,[{...row,scope:{...row.scope,domain:'item'}}]).issues[0].code,'unknown-selector-domain');
assert.equal(ids([{...row,scope:{...row.scope,itemScope:'source-item'},acquisition:{...row.acquisition,itemInstanceId:'other'}}]).length,0);
assert.equal(ids([{...row,scope:{...row.scope,itemScope:'source-item'},acquisition:{...row.acquisition,itemInstanceId:'selected'}}]).length,1);
// Unknown predicate remains deferred, never marked applied. The native
// projector evaluates it after option dependency resolution.
const pending=collectDeferredContributions(dispatch,[{...row,predicate:{not:{option:'unmapped'}}}]);
assert.equal(pending.trace[0].outcome,'observed');
assert.equal(pending.deferred.length,1);
console.log('Foundry compatibility: deferred contribution scope, phase, provenance, ownership and deterministic order passed.');
