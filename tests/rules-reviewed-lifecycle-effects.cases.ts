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
