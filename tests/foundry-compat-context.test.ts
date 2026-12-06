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
const lifecycleDispatch:RuntimeDispatchContext={...dispatch,phase:'turn-start',lifecycle:{phase:'turn-start',event,boundaryActorId:'defender'},
 scope:{...dispatch.scope,context:{...dispatch.scope.context,roll:undefined}},domains:{event:['turn.start']}};
const lifecycleRow:RuntimeContribution={...row,phase:'turn-start',scope:{domain:'event',selectors:['turn.start'],ownerRole:'subject'}};
assert.equal(collectDeferredContributions(lifecycleDispatch,[lifecycleRow]).deferred.length,1);
assert.equal(collectDeferredContributions({...lifecycleDispatch,lifecycle:{phase:'turn-start',event:{...event,type:'turn.end'},boundaryActorId:'defender'}},[lifecycleRow]).issues[0].code,'invalid-dispatch-context');
assert.equal(collectDeferredContributions(dispatch,[{...row,scope:{...row.scope,domain:'item'}}]).issues[0].code,'unknown-selector-domain');
assert.equal(ids([{...row,scope:{...row.scope,itemScope:'source-item'},acquisition:{...row.acquisition,itemInstanceId:'other'}}]).length,0);
assert.equal(ids([{...row,scope:{...row.scope,itemScope:'source-item'},acquisition:{...row.acquisition,itemInstanceId:'selected'}}]).length,1);
// Unknown predicate remains deferred, never marked applied. The native
// projector evaluates it after option dependency resolution.
const pending=collectDeferredContributions(dispatch,[{...row,predicate:{not:{option:'unmapped'}}}]);
assert.equal(pending.trace[0].outcome,'observed');
assert.equal(pending.deferred.length,1);
console.log('Foundry compatibility: deferred contribution scope, phase, provenance, ownership and deterministic order passed.');

const itemRow:RuntimeContribution={...row,scope:{...row.scope,domain:'item'}};
assert.equal(collectDeferredContributions({...dispatch,domains:{item:[]}},[itemRow]).issues.length,0);
assert.equal(collectDeferredContributions({...dispatch,domains:{item:[]}},[itemRow]).deferred.length,0);
assert.equal(collectDeferredContributions(dispatch,[itemRow]).issues[0].code,'unknown-selector-domain');
assert.equal(collectDeferredContributions({...lifecycleDispatch,lifecycle:{phase:'turn-start',event,boundaryActorId:'other'}},[lifecycleRow]).issues[0].code,'invalid-dispatch-context');
assert.equal(collectDeferredContributions({...lifecycleDispatch,lifecycle:{phase:'turn-start',event}},[lifecycleRow]).issues[0].code,'invalid-dispatch-context');
assert.equal(collectDeferredContributions({...lifecycleDispatch,domains:{event:['not-the-event']}},[{...lifecycleRow,scope:{...lifecycleRow.scope,selectors:['not-the-event']}}]).issues[0].code,'invalid-event-domain');
assert.equal(collectDeferredContributions(dispatch,[{...row,kind:'unknown'} as unknown as RuntimeContribution]).issues[0].code,'invalid-contribution-payload');
assert.equal(collectDeferredContributions(dispatch,[{...row,payload:{type:'status',value:Infinity}}]).issues[0].code,'invalid-contribution-payload');
assert.equal(collectDeferredContributions(dispatch,[{...row,kind:'roll-option',payload:{option:'fixture',toggle:'constant',suboptions:[{value:'x'}]}}]).issues[0].code,'invalid-contribution-payload');

import { projectBeforeRollContributions } from '../src/lib/rules/core/beforeRollContributions';
const optionRow:RuntimeContribution={...later,kind:'roll-option',payload:{option:'fixture:enabled',toggle:'constant'}};
const dependentRow:RuntimeContribution={...row,predicate:{option:'fixture:enabled'}};
const beforeRoll=projectBeforeRollContributions(dispatch.scope,[dependentRow,optionRow],['fixture:enabled'],[]);
assert.deepEqual(beforeRoll.projection.issues,[]);
assert.equal(beforeRoll.projection.candidates.length,1);
assert.ok(beforeRoll.scope.context.options.includes('fixture:enabled'));
assert.deepEqual(projectBeforeRollContributions(dispatch.scope,[optionRow,dependentRow],['fixture:enabled'],[]),beforeRoll);
const failedRoll=projectBeforeRollContributions(dispatch.scope,[optionRow,{...dependentRow,predicate:{option:'unknown'}}],['fixture:enabled'],[]);
assert.equal(failedRoll.projection.issues[0].code,'unknown-predicate');
assert.equal(failedRoll.scope,dispatch.scope);
assert.equal(failedRoll.projection.candidates.length,0);
const opposingRow:RuntimeContribution={...row,scope:{...row.scope,ownerRole:'opposing'},acquisition:{...row.acquisition,ownerId:'attacker'}};
assert.equal(projectBeforeRollContributions(dispatch.scope,[opposingRow],[],[]).projection.issues[0].code,'unsupported-before-roll-role');
assert.equal(projectBeforeRollContributions(dispatch.scope,[{...optionRow,acquisition:{...optionRow.acquisition,activation:'inactive'}},dependentRow],['fixture:enabled'],[]).projection.candidates.length,0);
assert.equal(projectBeforeRollContributions(dispatch.scope,[optionRow,dependentRow],[],[]).projection.issues[0].code,'invalid-option-producer');

import { nativeRollSelectors, nativeIdentityDomains } from '../src/lib/rules/core/runtimeSelectors';
const trustedRoll=dispatch.scope.context.roll!;
assert.deepEqual(nativeRollSelectors(trustedRoll),['will','saving-throw','check']);
assert.deepEqual(nativeRollSelectors({...trustedRoll,kind:'flat',selector:'flat-check'}),['flat-check']);
assert.deepEqual(nativeRollSelectors({...trustedRoll,kind:'damage',selector:'damage'}),['damage']);
assert.equal(nativeRollSelectors({...trustedRoll,kind:'other',selector:'all'}),undefined);
assert.equal(nativeRollSelectors({...trustedRoll,kind:'attack',selector:'spell-attack'}),undefined);
assert.deepEqual(nativeIdentityDomains('defender','strike'),{actor:['actor:defender'],action:['action:strike']});
assert.deepEqual(nativeIdentityDomains('defender','strike','selected'),{actor:['actor:defender'],action:['action:strike'],item:['item:selected']});

import { collectNativeEventContributions } from '../src/lib/rules/core/runtimeSelectors';
const boundaryBinding={transactionId:event.transactionId,subjectId:'defender',phase:'turn-start' as const,event,boundaryActorId:'defender'};
assert.equal(collectNativeEventContributions(lifecycleDispatch.scope,boundaryBinding,[lifecycleRow]).deferred.length,1);
assert.equal(collectNativeEventContributions(lifecycleDispatch.scope,{...boundaryBinding,transactionId:'stale'},[lifecycleRow]).issues[0].code,'invalid-native-event-binding');
assert.equal(collectNativeEventContributions(lifecycleDispatch.scope,{...boundaryBinding,phase:'expiration'},[lifecycleRow]).issues[0].code,'invalid-native-event-binding');
assert.equal(collectNativeEventContributions(dispatch.scope,boundaryBinding,[lifecycleRow]).issues[0].code,'invalid-native-event-binding');
const checkEvent={...event,id:'check-event',type:'check.before' as const,actorId:'attacker',actionId:'strike',targetIds:['defender']};
const checkBinding={transactionId:event.transactionId,subjectId:'defender',phase:'before-roll' as const,event:checkEvent};
const eventRow:RuntimeContribution={...row,scope:{domain:'event',selectors:['check.before'],ownerRole:'subject'}};
assert.equal(collectNativeEventContributions(dispatch.scope,checkBinding,[eventRow]).deferred.length,1);
assert.equal(collectNativeEventContributions(dispatch.scope,{...checkBinding,phase:'degree-outcome'},[eventRow]).issues[0].code,'invalid-native-event-binding');
const instance={id:'child:1',rootId:event.transactionId,actionId:'strike',actorId:'attacker',mode:'subordinate' as const,parentId:'parent:1'};
const childScope={...dispatch.scope,context:{...dispatch.scope.context,instance}};
assert.equal(collectNativeEventContributions(childScope,{...checkBinding,event:{...checkEvent,instance}},[eventRow]).deferred.length,1);
assert.equal(collectNativeEventContributions(childScope,{...checkBinding,event:{...checkEvent,instance:{...instance,id:'other-child'}}},[eventRow]).issues[0].code,'invalid-native-event-binding');

assert.equal(collectNativeEventContributions(dispatch.scope,{...checkBinding,event:{...checkEvent,actorId:'other'}},[eventRow]).issues[0].code,'invalid-native-event-binding');
assert.equal(collectNativeEventContributions(dispatch.scope,{...checkBinding,event:{...checkEvent,targetIds:['unrelated']}},[eventRow]).issues[0].code,'invalid-native-event-binding');
assert.equal(collectNativeEventContributions(dispatch.scope,{...checkBinding,event:{...checkEvent,data:{subjectId:'other'}}},[eventRow]).issues[0].code,'invalid-native-event-binding');
assert.equal(collectNativeEventContributions(childScope,{...checkBinding,event:{...checkEvent,instance:{...instance,rootId:'other-root'}}},[eventRow]).issues[0].code,'invalid-native-event-binding');

assert.equal(projectBeforeRollContributions(dispatch.scope,[{...optionRow,acquisition:{...optionRow.acquisition,activation:'inactive'}}],[],[]).projection.issues[0].code,'invalid-option-producer');
