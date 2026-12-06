import assert from 'node:assert/strict';
import type {ActionDefinition,ActionRequest,RuleEvent,ReactionDecision} from '../src/lib/rules/core/contracts';
import {ActionResolver,type ResolverPorts} from '../src/lib/rules/core/actionResolver';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import type {RuleSnapshot} from '../src/lib/rules/core/transactions';
import type {RuntimeContext} from '../src/lib/rules/core/runtimeOwnership';
import {deriveReviewedOptionalConsumption,planReviewedOptionalDecision,resolveReviewedOptionalDecision,type ReviewedOptionalDecision} from '../src/lib/rules/integration/reviewedOptionalDecision';
import type {EventBindingAuthority} from '../src/lib/rules/integration/reviewedEventBinding';
import {checkedDie,dieRollerFromRandom} from '../src/lib/rules/resolution/checks';
const source={id:'source',kind:'spell' as const,name:'Optional fixture'};
const definition:ActionDefinition={id:'boundary',source,automation:'automated',traits:{},costs:[],target:{kind:'self',min:0,max:0},effects:[]};
const registry=new RuleRegistry();registry.registerAction(definition);
const request:ActionRequest={id:'turn-1',actorId:'target',actionId:definition.id,targetIds:[]};
const event:RuleEvent={id:'turn-end',type:'turn.end',transactionId:request.id,actorId:'target',actionId:definition.id,targetIds:[],data:{}};
const runtime:RuntimeContext={context:{actorId:'target',actionId:definition.id,source,targetIds:[],traits:{},options:[],facts:{}},selectors:[],knownOptions:[],completeTraits:[]};
const review:ReviewedOptionalDecision={operationId:'reviewed-retry',decisionActorId:'target',binding:{subscriptionId:'retry',groupId:'group',sourceId:source.id,originId:'origin',recipientId:'target',trigger:{kind:'turn',boundary:'end',subject:'recipient',occurrence:'each-matching',optional:true}}};
const group={id:'group',ownerId:'origin',sourceId:source.id,duration:{kind:'elapsed' as const,expiresAtSeconds:100},members:[{kind:'condition' as const,entityId:'target',occurrenceId:'condition'}]};
type State={paid:number;consumed:string[];result:number|null};
const authority=(state:Readonly<State>):EventBindingAuthority=>({groups:[group],clock:{nowSeconds:30},eventContext:runtime,consumed:new Set(state.consumed)});
const initial:RuleSnapshot<State>={revision:0,state:{paid:0,consumed:[],result:null},receipts:[]};
const makeResolver=()=>{
 const ports:ResolverPorts<State>={
  context:()=>runtime.context,validate:()=>[],
  pay:()=>[{id:'boundary-paid',source,entityId:'target',type:'boundary-paid',data:{}}],
  mutate:(state,change)=>{
   if(change.type==='boundary-paid')return {...state,paid:state.paid+1};
   if(change.type==='decision-consumed'){
    if(typeof change.data.key!=='string'||state.consumed.includes(change.data.key))throw Error('Repeated fixture decision');
    return {...state,consumed:[...state.consumed,change.data.key],result:change.data.result as number|null};
   }
   throw Error('Unknown fixture change');
  },
  onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),
  resolve:()=>{throw Error('Phased resolver required');},
  resolvePhased:state=>{
   const plan=planReviewedOptionalDecision(review,request,event,authority(state));
   if(plan.status!=='pending')throw Error('Expected offer');
   return {...plan.window,events:[event]};
  },
  resumeResolution:(state,_action,continuation,decision,random)=>{
   const result=resolveReviewedOptionalDecision(review,request,event,authority(state),continuation,decision);
   const rolled=result.accepted?checkedDie(dieRollerFromRandom(random),20):null;
   return {status:'continue',events:[],trace:[],changes:[{id:'consume:'+result.consumptionKey,type:'decision-consumed',entityId:'target',source,data:{key:result.consumptionKey,result:rolled}}]};
  }
 };
 return new ActionResolver(registry,ports);
};
const noDraw={next:()=>{throw Error('Unexpected random draw');}};
const pending=makeResolver().execute(initial,request,0,noDraw);
assert.equal(pending.status,'pending');
if(pending.status!=='pending')throw Error('Expected pending decision');
assert.equal(pending.snapshot.state.paid,0);
assert.equal(pending.pending.workingState.paid,1);
assert.equal(pending.pending.random.draws.length,0);
const saved:RuleSnapshot<State>=JSON.parse(JSON.stringify(pending.snapshot));
const decision:ReactionDecision={id:'decision-1',transactionId:request.id,windowId:pending.pending.windowId,choiceId:pending.pending.choices[0].id};
assert.equal(makeResolver().resume(saved,{...decision,windowId:'stale'},saved.revision,noDraw).status,'rejected');
assert.equal(makeResolver().resume(saved,{...decision,choiceId:'foreign'},saved.revision,noDraw).status,'rejected');
let draws=0;
const accepted=makeResolver().resume(saved,decision,saved.revision,{next:()=>{draws++;return 0.5;}});
assert.equal(accepted.status,'completed',JSON.stringify(accepted));
assert.equal(draws,1);
assert.equal(accepted.snapshot.state.paid,1);
assert.equal(accepted.snapshot.state.result,11);
assert.equal(accepted.snapshot.state.consumed.length,1);
assert.equal(makeResolver().resume(accepted.snapshot,decision,0,noDraw).status,'replayed');
assert.equal(planReviewedOptionalDecision(review,request,event,authority(accepted.snapshot.state)).status,'no-match');
const declined=makeResolver().resume(saved,{...decision,id:'decline',choiceId:null},saved.revision,noDraw);
assert.equal(declined.status,'completed');
assert.equal(declined.snapshot.state.paid,1);
assert.equal(declined.snapshot.state.result,null);
assert.equal(declined.snapshot.state.consumed.length,1);
assert.throws(()=>resolveReviewedOptionalDecision(review,request,event,authority(initial.state),{kind:'forged'},decision));
assert.throws(()=>planReviewedOptionalDecision({...review,decisionActorId:'origin'},request,event,authority(initial.state)));
console.log('Reviewed optional decision native continuation fixtures passed');

if(accepted.status!=='completed'||declined.status!=='completed')throw Error('Missing native committed receipts');
const historic=authority(initial.state);
assert.deepEqual(deriveReviewedOptionalConsumption(review,accepted.receipt,event,historic),{accepted:true,consumptionKey:accepted.snapshot.state.consumed[0]});
assert.deepEqual(deriveReviewedOptionalConsumption(review,declined.receipt,event,historic),{accepted:false,consumptionKey:declined.snapshot.state.consumed[0]});
assert.throws(()=>deriveReviewedOptionalConsumption(review,{...accepted.receipt,decisions:[]},event,historic));
assert.throws(()=>deriveReviewedOptionalConsumption(review,{...accepted.receipt,decisions:[decision,decision]},event,historic));
assert.throws(()=>deriveReviewedOptionalConsumption(review,{...accepted.receipt,events:[]},event,historic));
assert.throws(()=>deriveReviewedOptionalConsumption(review,accepted.receipt,{...event,actorId:'origin'},historic));
