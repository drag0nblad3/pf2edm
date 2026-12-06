import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import type {ActionInstance,RuleEvent} from '../src/lib/rules/core/contracts';
import type {RuntimeContext} from '../src/lib/rules/core/runtimeOwnership';
import type {ReviewedEventBinding,EventBindingAuthority} from '../src/lib/rules/integration/reviewedEventBinding';
import {settleReviewedCompiledExpiry,settleReviewedRecurringHealing} from '../src/lib/rules/integration/reviewedLifecycleEffects';
import {activateCompiledEffect,emptyCompiledEffects,type CompiledEffectDefinition} from '../src/lib/rules/effects/compiledEffects';
const actor=(id:string)=>({id,name:id,currentHp:5,maxHp:20,tempHp:0,conditions:[],level:1,defeated:false,side:'pc'} as unknown as Combatant);
const origin=actor('origin'),target=actor('target');
const definition=(id:string):CompiledEffectDefinition=>({
 source:{id,kind:'spell',name:id,origin:'fixture'},
 duration:{kind:'origin-start-or-elapsed',seconds:60,rounds:10},
 members:[{id:id+'/rule:0',kind:'modifier',selectors:['will'],type:'status',value:1,predicate:{all:[]},requiresEffectTraits:false}]
});
const apply=(state:ReturnType<typeof emptyCompiledEffects>,source:string,group:string)=>activateCompiledEffect(state,definition(source),{
 id:group,originId:origin.id,recipientId:target.id,clock:{kind:'combat',encounterId:'fixture',turnOwnerId:origin.id,phase:'during-turn'}
});
const compiled=apply(apply(emptyCompiledEffects(),'source-a','group-a'),'source-b','group-b');
const state=[origin,{...target,compiledEffects:compiled}];
const context:RuntimeContext={context:{actorId:'origin',targetIds:['target'],source:definition('source-a').source,actionId:'cast',traits:{},options:[],facts:{}},selectors:[],knownOptions:[],completeTraits:[]};
const instance:ActionInstance={id:'cast-1',rootId:'cast-1',actorId:'origin',actionId:'cast',mode:'ordinary'};
const save:RuleEvent={id:'save-1',type:'check.degree',transactionId:'cast-1',actorId:'origin',actionId:'cast',targetIds:['target'],data:{subjectId:'target',degree:'success'}};
const base={clock:{encounterId:'fixture'},eventContext:context,consumed:new Set<string>()};
const expiry:ReviewedEventBinding={groupId:'group-a',sourceId:'source-a',originId:'origin',recipientId:'target',subscriptionId:'expiry',trigger:{kind:'save-result',degrees:['success','criticalSuccess']}};
const authority={...base,save:{groupId:'group-a',sourceId:'source-a',eventId:'save-1',instance}};
const removal=settleReviewedCompiledExpiry(state,expiry,save,authority);
assert.equal(removal.status,'removed');
if(removal.status==='removed'){
 assert.deepEqual(removal.state[1].compiledEffects?.groups.map(g=>g.id),['group-b']);
 assert.deepEqual(removal.state[1].compiledEffects?.modifiers.map(m=>m.groupId),['group-b']);
 assert.deepEqual(removal.removedOccurrenceIds,compiled.groups[0].members.map(m=>m.occurrenceId));
 assert.equal(settleReviewedCompiledExpiry(removal.state,expiry,save,authority).status,'no-match');
 assert.equal(settleReviewedCompiledExpiry(state,expiry,save,{...authority,consumed:new Set([removal.consumptionKey])}).status,'no-match');
}
assert.equal(state[1].compiledEffects?.groups.length,2);
assert.equal(settleReviewedCompiledExpiry(state,expiry,{...save,data:{subjectId:'target',degree:'failure'}},authority).status,'no-match');
assert.throws(()=>settleReviewedCompiledExpiry(state,{...expiry,sourceId:'source-b'},save,authority),/ownership mismatch/);
const turn:RuleEvent={id:'start-1',type:'turn.start',transactionId:'turn-1',actorId:'target',actionId:'turn-start',targetIds:[],data:{}};
const healing=(sourceId:string,groupId:string,amount:number,familyId='fast-healing')=>({
 binding:{sourceId,groupId,originId:'origin',recipientId:'target',subscriptionId:'healing',trigger:{kind:'turn' as const,subject:'recipient' as const,boundary:'start' as const,occurrence:'each-matching' as const,optional:false}},
 amount,familyId,suppression:'clear' as const
});
const rows=[healing('source-a','group-a',2),healing('source-b','group-b',4)];
const healAuthority:EventBindingAuthority={...base,groups:compiled.groups};
const healed=settleReviewedRecurringHealing(state,turn,rows,healAuthority);
assert.equal(healed.state[1].currentHp,9,'strongest grant in one family');
assert.equal(healed.consumptionKeys.length,2);
assert.equal(state[1].currentHp,5);
assert.equal(settleReviewedRecurringHealing(healed.state,turn,rows,{...healAuthority,consumed:new Set(healed.consumptionKeys)}).state[1].currentHp,9);
assert.throws(()=>settleReviewedRecurringHealing(state,turn,rows,{...healAuthority,consumed:new Set(healed.consumptionKeys.slice(0,1))}),/Partial recurring healing replay/);
assert.equal(settleReviewedRecurringHealing(state,turn,[rows[0],{...rows[1],familyId:'different'}],healAuthority).state[1].currentHp,11);
assert.equal(settleReviewedRecurringHealing(state,turn,[rows[0],{...rows[1],suppression:'suppressed'}],healAuthority).state[1].currentHp,7);
assert.equal(settleReviewedRecurringHealing(state,{...turn,actorId:'origin'},rows,healAuthority).state[1].currentHp,5);
assert.throws(()=>settleReviewedRecurringHealing(state,turn,[rows[0],rows[0]],healAuthority),/Duplicate recurring healing subscription/);
console.log('Native conditional expiry and recurring healing fixtures passed');

import {bindReviewedRecurringPrimitive,type RecurringPrimitiveReview} from '../src/lib/rules/integration/reviewedRecurringPrimitive';
import {translateProse} from '../scripts/primitive-prose-translation.mjs';
import {isJson} from '../src/lib/rules/core/predicates';
const translated=translateProse('A monster with this ability regains the given number of Hit Points each round at the beginning of its turn.',{resolveRef:()=>({status:'missing'}),getDocument:()=>undefined})[0]?.steps;
assert.ok(isJson(translated));
const recurringReview:RecurringPrimitiveReview={sourceId:'source-a',sourceFingerprint:'a'.repeat(64),steps:translated,approval:'reviewed-periodic-healing',originId:'target',recipientId:'target',groupId:'group-self',subscriptionId:'heal',familyId:'fast-healing',amount:4,suppression:'clear'};
const values={runtime:{...context,context:{...context.context,actorId:'target',facts:{'application:id':'group-self','source:amount':4}}},bindings:{'source-instance-listed-value':'source:amount'}};
const grant=bindReviewedRecurringPrimitive(recurringReview,recurringReview,values);assert.ok(grant.ok,JSON.stringify(grant));
const own=activateCompiledEffect(emptyCompiledEffects(),definition('source-a'),{id:'group-self',originId:'target',recipientId:'target',clock:{kind:'combat',encounterId:'fixture',turnOwnerId:'target',phase:'during-turn'}});
const native=settleReviewedRecurringHealing([origin,{...target,compiledEffects:own}],turn,[grant.grant],{...healAuthority,groups:own.groups});
assert.equal(native.state[1].currentHp,9);
assert.equal(bindReviewedRecurringPrimitive(recurringReview,recurringReview,{...values,bindings:{}}).ok,false);
assert.equal(bindReviewedRecurringPrimitive(recurringReview,{...recurringReview,amount:5},values).ok,false);
assert.equal(bindReviewedRecurringPrimitive(recurringReview,{...recurringReview,originId:'origin'},values).ok,false);
console.log('Translated recurring healing reuses existing source-value binding and native boundary settlement');

import {composeReviewedBoundary} from '../src/lib/rules/integration/reviewedBoundaryComposition';
import {ActionResolver} from '../src/lib/rules/core/actionResolver';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import type {RuleSnapshot} from '../src/lib/rules/core/transactions';
const boundaryRequest={id:turn.transactionId,actorId:turn.actorId,actionId:turn.actionId,targetIds:[]};
const healEntry={id:'heal-family',order:1,kind:'recurring-healing' as const,grants:rows,authority:()=>base};
const boundarySource={id:'boundary',name:'Turn start',kind:'basic' as const};
const composition=composeReviewedBoundary(boundaryRequest,turn,boundarySource,[healEntry]);
const registry=new RuleRegistry();registry.registerAction(composition.definition);
const resolver=new ActionResolver<Combatant[]>(registry,{...composition.ports,context:(_s,d,r)=>({actorId:r.actorId,actionId:d.id,source:d.source,targetIds:r.targetIds,traits:{},options:[],facts:{}}),validate:()=>[],pay:()=>[],resolve:()=>{throw Error('Expected native boundary dispatch');}});
const initial:RuleSnapshot<Combatant[]>={revision:0,state,receipts:[]};
const noDraw={next:()=>{throw Error('Unexpected dice');}};
const settled=resolver.execute(initial,boundaryRequest,0,noDraw);
assert.equal(settled.status,'completed',JSON.stringify(settled));
if(settled.status!=='completed')throw Error('Expected recurring commit');
assert.equal(settled.snapshot.state[1].currentHp,9);assert.equal(settled.receipt.changes.length,1);
assert.deepEqual(settled.receipt.changes[0].data.consumptionKeys,healed.consumptionKeys);
assert.equal(resolver.execute(settled.snapshot,boundaryRequest,0,noDraw).status,'replayed');
assert.throws(()=>composition.ports.mutate(state,{...settled.receipt.changes[0],data:{...settled.receipt.changes[0].data,hp:[]}}));
assert.throws(()=>composeReviewedBoundary(boundaryRequest,turn,boundarySource,[healEntry,{...healEntry,id:'other',order:2}]));
console.log('Recurring healing composition uses native transaction, complete family arbitration, exact consumption and replay');

import {parseConditionRecurringHealing,projectConditionRecurringHealing,settleConditionRecurringHealing} from '../src/lib/rules/integration/conditionRecurringHealing';
import {applyLifeBoostAtTurnStart,lifeBoostCondition} from '../src/lib/rules/integration/witchHexEffects';
import {startHymnTurn} from '../src/lib/rules/integration/bardHymn';
import type {ConditionInstance} from '../src/types/pf2e';
const legacyConditions:ConditionInstance[]=[lifeBoostCondition(1,'origin'),lifeBoostCondition(2,'origin'),
 {name:'Hymn of Healing',value:2,sourceId:'origin'},{name:'Hymn of Healing',value:6,sourceId:'origin'}];
const liveState=[origin,{...target,conditions:legacyConditions}];
assert.equal(projectConditionRecurringHealing(liveState,['target'],'before-duration').length,2);
assert.equal(projectConditionRecurringHealing(liveState,['target'],'after-duration').length,2);
const before=settleConditionRecurringHealing(liveState,['target'],'before-duration');
assert.equal(before[1].currentHp,9);
assert.deepEqual(before,applyLifeBoostAtTurnStart(liveState,['target']));
assert.equal(settleConditionRecurringHealing(before,['target'],'after-duration')[1].currentHp,15);
assert.equal(startHymnTurn(before,['target'])[1].currentHp,15);
assert.equal(settleConditionRecurringHealing(liveState,['origin'],'before-duration')[1].currentHp,5);
const construct=[origin,{...liveState[1],traits:['construct']}];
assert.equal(settleConditionRecurringHealing(construct,['target'],'before-duration')[1].currentHp,5);
assert.equal(settleConditionRecurringHealing(construct,['target'],'after-duration')[1].currentHp,11);
const undead=[origin,{...liveState[1],traits:['undead']}];
assert.equal(settleConditionRecurringHealing(undead,['target'],'before-duration')[1].currentHp,5);
assert.equal(settleConditionRecurringHealing(undead,['target'],'after-duration')[1].currentHp,5);
assert.equal(settleConditionRecurringHealing([liveState[1]],['target'],'after-duration')[0].currentHp,5);
const recurringDef={condition:'fixture',familyId:'fixture',phase:'before-duration',eligibility:'living',source:'present-origin'};
assert.throws(()=>parseConditionRecurringHealing({schemaVersion:1,entries:[recurringDef,recurringDef]}));
assert.throws(()=>parseConditionRecurringHealing({schemaVersion:1,entries:[{...recurringDef,phase:'guess'}]}));
console.log('Live native condition healing uses one data-driven grant projection and existing phase ordering');

import {bindReviewedSourceBundle,type SourceBundleCandidate,type ReviewedSourceBundle} from '../src/lib/rules/core/primitiveSourceBundle';
import {PrimitiveNativeRegistry} from '../src/lib/rules/core/primitiveNativeBinding';
import {bindSourceRecurringInstance} from '../src/lib/rules/integration/boundSourceRecurring';
const recurringSource=definition('source-a').source;
const template={sourceId:recurringSource.id,sourceFingerprint:recurringReview.sourceFingerprint,steps:recurringReview.steps,approval:'reviewed-periodic-healing' as const,familyId:'fast-healing'};
const sourceCandidate:SourceBundleCandidate={source:recurringSource,revision:'fixture',fingerprint:template.sourceFingerprint,evidenceIds:['span:healing'],actions:[],recurring:[{entryId:'periodic',steps:template.steps}]};
const sourceReview:ReviewedSourceBundle={source:sourceCandidate.source,revision:sourceCandidate.revision,fingerprint:sourceCandidate.fingerprint,evidenceIds:sourceCandidate.evidenceIds,reviewId:'source-review',inventoryComplete:true,entries:[{id:'periodic',role:'recurring-healing',template,evidence:'independently reviewed periodic source',evidenceIds:['span:healing']}]};
const sourceRegistry=new PrimitiveNativeRegistry<Combatant[],undefined>();
const bindSource=(candidate:SourceBundleCandidate=sourceCandidate,review:ReviewedSourceBundle=sourceReview)=>bindReviewedSourceBundle(candidate,review,sourceRegistry,()=>undefined);
const sourceBundle=bindSource();assert.ok(sourceBundle.ok,JSON.stringify(sourceBundle));
assert.equal(sourceBundle.recurringTemplates.length,1);assert.deepEqual(sourceBundle.actions,[]);
const appliedState=[origin,{...target,compiledEffects:own}];
const live=bindSourceRecurringInstance(sourceBundle,'periodic',appliedState,recurringReview,values);
assert.ok(live.ok,JSON.stringify(live));assert.deepEqual(live.grant,grant.grant);
assert.equal(bindSourceRecurringInstance(sourceBundle,'periodic',[origin,target],recurringReview,values).ok,false);
assert.equal(bindSourceRecurringInstance(sourceBundle,'periodic',appliedState,{...recurringReview,groupId:'absent'},values).ok,false);
assert.equal(bindSourceRecurringInstance(sourceBundle,'periodic',appliedState,{...recurringReview,originId:'origin'},values).ok,false);
assert.equal(bindSourceRecurringInstance(sourceBundle,'periodic',appliedState,recurringReview,{...values,bindings:{}}).ok,false);
assert.equal(bindSource({...sourceCandidate,recurring:[]}).ok,false);
assert.equal(bindSource({...sourceCandidate,recurring:[{entryId:'periodic',steps:[]}]}).ok,false);
const sourceBoundary=composeReviewedBoundary(boundaryRequest,turn,boundarySource,[{...healEntry,grants:[live.grant]}]);
const sourceRules=new RuleRegistry();sourceRules.registerAction(sourceBoundary.definition);
const sourceResolver=new ActionResolver<Combatant[]>(sourceRules,{...sourceBoundary.ports,context:(_s,d,r)=>({actorId:r.actorId,actionId:d.id,source:d.source,targetIds:r.targetIds,traits:{},options:[],facts:{}}),validate:()=>[],pay:()=>[],resolve:()=>{throw Error('Expected source boundary dispatch');}});
const sourceSettled=sourceResolver.execute({revision:0,state:appliedState,receipts:[]},boundaryRequest,0,noDraw);
assert.equal(sourceSettled.status,'completed',JSON.stringify(sourceSettled));
assert.equal(sourceSettled.snapshot.state[1].currentHp,9);
assert.equal(sourceResolver.execute(sourceSettled.snapshot,boundaryRequest,0,noDraw).status,'replayed');
console.log('Source bundle recurring template -> exact live application -> native boundary -> replay passed');
