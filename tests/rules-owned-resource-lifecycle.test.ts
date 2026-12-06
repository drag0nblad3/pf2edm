import assert from 'node:assert/strict';

import {abilityResourceIssue,spendAbilityResource,abilityResourceCheckpointIssue,type AbilityFrequency} from '../src/lib/rules/integration/abilityResources';
const abilityClock={encounterId:'fixture',round:4,actorTurnIndex:8};
const scopedFrequency:AbilityFrequency={kind:'scope',scope:'round',limit:1};
const fixedFrequency:AbilityFrequency={kind:'recharge',delay:{kind:'fixed',rounds:2}};
const usedScoped=spendAbilityResource(undefined,'owner','a',scopedFrequency,abilityClock);
assert.equal(abilityResourceIssue(usedScoped,'owner','b',scopedFrequency,{...abilityClock,round:3}),'Reversed encounter resource clock');
assert.throws(()=>spendAbilityResource(usedScoped,'owner','b',scopedFrequency,{...abilityClock,round:3}));
const usedRecharge=spendAbilityResource(usedScoped,'owner','b',fixedFrequency,abilityClock,2);
assert.equal(abilityResourceIssue(usedRecharge,'owner','c',fixedFrequency,{...abilityClock,actorTurnIndex:7}),'Reversed encounter resource clock');
assert.equal(abilityResourceIssue(usedRecharge,'owner','c',scopedFrequency,{...abilityClock,actorTurnIndex:-1}),'Invalid ability resource binding');
assert.equal(abilityResourceIssue(usedRecharge,'owner','b',fixedFrequency,{...abilityClock,round:5,actorTurnIndex:10}),undefined);
assert.equal(abilityResourceIssue(usedRecharge,'owner','a',scopedFrequency,{encounterId:'fixture',round:5}),undefined);
assert.equal(abilityResourceCheckpointIssue(usedRecharge,'owner',3,'fixture'),'Ability resource debit is after the checkpoint round');
assert.equal(abilityResourceCheckpointIssue(usedRecharge,'owner',4,'other'),'Ability resource encounter differs from authoritative checkpoint');
assert.equal(abilityResourceCheckpointIssue(JSON.parse(JSON.stringify(usedRecharge)),'owner',4,'fixture'),undefined);

// Special resource pools are exact acquisition-owned occurrences, not slugs.
import {ownedResourceId,reconcileOwnedResources,spendOwnedResources,recoverOwnedResources,validateOwnedResources,type OwnedResourceDefinition} from '../src/lib/rules/integration/ownedSpecialResources';
const specialA:OwnedResourceDefinition={ownerId:'special-owner',instanceId:'instance-a',sourceId:'feat:resource',slug:'fixture',maximum:3,recovery:'daily-preparations'};
const specialB:OwnedResourceDefinition={...specialA,instanceId:'instance-b',recovery:'none'};
const specialDefs=[specialA,specialB],specialId=ownedResourceId(specialA),specialIdB=ownedResourceId(specialB);
const specialInitial=reconcileOwnedResources([],specialA.ownerId,specialDefs);
assert.equal(specialInitial.length,2);
assert.notEqual(specialId,specialIdB);
assert.equal(spendOwnedResources(specialInitial,specialA.ownerId,specialDefs,[{id:specialId,amount:2},{id:specialId,amount:2}]).ok,false);
assert.equal(specialInitial[0].current,3);
const specialSpent=spendOwnedResources(specialInitial,specialA.ownerId,specialDefs,[{id:specialId,amount:2},{id:specialIdB,amount:1}]);
assert.ok(specialSpent.ok);
const specialCurrent=(entries:typeof specialInitial,id:string)=>entries.find(e=>e.id===id)?.current;
assert.equal(specialCurrent(specialSpent.entries,specialId),1);
assert.equal(specialCurrent(specialSpent.entries,specialIdB),2);
const specialRestored=recoverOwnedResources(JSON.parse(JSON.stringify(specialSpent.entries)),specialA.ownerId,specialDefs,{kind:'daily-preparations',actorId:specialA.ownerId});
assert.equal(specialCurrent(specialRestored,specialId),3);
assert.equal(specialCurrent(specialRestored,specialIdB),2);
assert.throws(()=>recoverOwnedResources(specialSpent.entries,specialA.ownerId,specialDefs,{kind:'daily-preparations',actorId:'foreign'}));
const specialExpanded=reconcileOwnedResources(specialSpent.entries,specialA.ownerId,[{...specialA,maximum:5},specialB]);
assert.equal(specialCurrent(specialExpanded,specialId),1);
assert.equal(reconcileOwnedResources(specialExpanded,specialA.ownerId,[{...specialA,maximum:0}])[0].current,0);
assert.deepEqual(reconcileOwnedResources(specialSpent.entries,specialA.ownerId,[specialB]),specialSpent.entries.filter(e=>e.id===specialIdB));
assert.throws(()=>spendOwnedResources(specialSpent.entries,specialA.ownerId,[specialB],[{id:specialId,amount:1}]));
assert.throws(()=>validateOwnedResources([...specialInitial,specialInitial[0]],specialA.ownerId));
assert.throws(()=>validateOwnedResources([{...specialInitial[0],id:'forged'}],specialA.ownerId));

import type {Combatant} from '../src/types/pf2e';
import {reconcileCombatOwnedResources,payCombatOwnedResourceAction,recoverCombatOwnedResources,ownedResourceCheckpointIssue,type OwnedResourceCheckpointAuthority} from '../src/lib/rules/integration/combatOwnedResources';
const nativeOwner={id:specialA.ownerId,name:'Resource fixture',side:'pc',defeated:false,conditions:[],weapons:[],actionsRemaining:2,quickenedAction:false,reactionAvailable:true,attacksThisTurn:0} as unknown as Combatant;
const nativeAuthority=new Map([[nativeOwner.id,specialDefs]]);
const acquired=reconcileCombatOwnedResources(nativeOwner,specialDefs);
const cost={actionId:'ordinary' as const,actionCost:1 as const,traits:[],costs:[{id:specialId,amount:2}]};
const paid=payCombatOwnedResourceAction([acquired],acquired.id,nativeAuthority,cost);
assert.ok(paid.ok);
const after=paid.state[0];
assert.equal(after.actionsRemaining,1);
assert.equal(specialCurrent(after.ownedResources!,specialId),1);
assert.equal(acquired.actionsRemaining,2);
assert.equal(specialCurrent(acquired.ownedResources!,specialId),3);
assert.equal(payCombatOwnedResourceAction([after],after.id,nativeAuthority,cost).ok,false);
assert.equal(after.actionsRemaining,1);
assert.equal(payCombatOwnedResourceAction([{...after,actionsRemaining:0}],after.id,nativeAuthority,{...cost,costs:[{id:specialId,amount:1}]}).ok,false);
assert.equal(payCombatOwnedResourceAction([after],after.id,new Map(),cost).ok,false);
assert.equal(payCombatOwnedResourceAction([{...acquired,defeated:true}],acquired.id,nativeAuthority,cost).ok,false);
assert.equal(specialCurrent(reconcileCombatOwnedResources(after,[{...specialA,maximum:6},specialB]).ownedResources!,specialId),1);
assert.deepEqual(reconcileCombatOwnedResources(after,[specialB]).ownedResources,after.ownedResources!.filter(e=>e.id===specialIdB));
const recovered=recoverCombatOwnedResources(after,nativeAuthority,{kind:'daily-preparations',actorId:after.id});
assert.equal(specialCurrent(recovered.ownedResources!,specialId),3);
assert.equal(recovered.actionsRemaining,1);
const checkpointAuthority:OwnedResourceCheckpointAuthority={definitions:nativeAuthority,committed:new Map([[after.id,after.ownedResources!]]),pending:new Map([[after.id,acquired.ownedResources!]])};
assert.equal(ownedResourceCheckpointIssue(JSON.parse(JSON.stringify([after])),checkpointAuthority),undefined);
assert.equal(ownedResourceCheckpointIssue([acquired],checkpointAuthority,true),undefined);
assert.equal(ownedResourceCheckpointIssue([acquired],checkpointAuthority),'Owned resource checkpoint balance differs from authority');
assert.equal(ownedResourceCheckpointIssue([after]),'Owned resource checkpoint requires authoritative acquisition and balance state');
assert.equal(ownedResourceCheckpointIssue([after],{...checkpointAuthority,pending:undefined},true),'Pending owned resources require working balance authority');
assert.ok(ownedResourceCheckpointIssue([{...after,ownedResources:undefined}],checkpointAuthority));
assert.equal(ownedResourceCheckpointIssue([],checkpointAuthority),'Missing owned resource owner');

import {ownedResourcePaymentPort} from '../src/lib/rules/integration/combatOwnedResources';
import {ActionResolver,type PreparedAction,type ResolverPorts} from '../src/lib/rules/core/actionResolver';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import type {ActionDefinition,ActionRequest} from '../src/lib/rules/core/contracts';
const resourceAction:ActionDefinition={id:'test:resource-action',source:{id:'feat:resource',kind:'feat',name:'Synthetic resource fixture'},automation:'automated',traits:{},costs:[
 {id:'action-cost',resource:'actions',amount:1},{id:'resource-cost',resource:specialId,amount:2}
],target:{kind:'self',min:0,max:0},effects:[]};
const registry=new RuleRegistry();
registry.registerAction(resourceAction);
const port=ownedResourcePaymentPort(nativeAuthority);
const request:ActionRequest={id:'resource-tx',actionId:resourceAction.id,actorId:acquired.id,targetIds:[]};
const makeResolver=(disrupt:boolean,waive=false)=>{
 // Fixture has no pending continuation; production callers reconstruct
 // reviewed prepared action from the authoritative resolver context.
 let prepared:PreparedAction|undefined;
 const ports:ResolverPorts<Combatant[]>={
  context:(_state,d,r)=>({actorId:r.actorId,targetIds:r.targetIds,actionId:d.id,source:d.source,traits:d.traits,options:[],facts:{}}),
  validate:()=>[],
  contribute:(_state,d,context)=>waive?projectReviewedCostExceptions(d,{context,selectors:[],knownOptions:[],completeTraits:[]},[{occurrenceId:'waiver',ownerId:context.actorId,source:resourceAction.source,actionId:d.id,costId:'resource-cost',resource:specialId,activation:'active',priority:1,operation:{type:'suppress'}}]):{},
  pay:(state,action)=>{prepared=action;return [port.pay(state,action,request.id+':debit')];},
  mutate:(state,change)=>{if(!prepared)throw Error('Missing prepared fixture');return port.mutate(state,prepared,change);},
  onStart:()=>({status:disrupt?'disrupted':'continue',changes:[],events:[],trace:[]}),
  resolve:()=>({changes:[],events:[],trace:[]})
 };
 return new ActionResolver(registry,ports);
};
const initial={revision:0,state:[acquired],receipts:[]};
const rng={next:()=>{throw Error('Unexpected random draw');}};
const resolver=makeResolver(false);
const completed=resolver.execute(initial,request,0,rng);
assert.equal(completed.status,'completed',JSON.stringify(completed));
assert.equal(completed.snapshot.state[0].actionsRemaining,1);
assert.equal(specialCurrent(completed.snapshot.state[0].ownedResources!,specialId),1);
const replay=resolver.execute(completed.snapshot,request,0,rng);
assert.equal(replay.status,'replayed');
assert.deepEqual(replay.snapshot.state,completed.snapshot.state);
const interrupted=makeResolver(true).execute(initial,request,0,rng);
assert.equal(interrupted.status,'disrupted');
assert.equal(interrupted.snapshot.state[0].actionsRemaining,1);
assert.equal(specialCurrent(interrupted.snapshot.state[0].ownedResources!,specialId),1);
const prepared:PreparedAction={definition:resourceAction,context:{actorId:acquired.id,targetIds:[],actionId:resourceAction.id,source:resourceAction.source,traits:{},options:[],facts:{}},costs:resourceAction.costs,modifiers:[],exceptions:[]};
const change=port.pay([acquired],prepared,'fixture:payment');
assert.throws(()=>port.mutate([acquired],prepared,{...change,data:{...change.data,costs:[{id:specialId,amount:1}]}}),/differs from prepared action/);

import {projectReviewedCostExceptions} from '../src/lib/rules/integration/reviewedCostExceptions';
const waived=makeResolver(false,true).execute(initial,{...request,id:'waived-tx'},0,rng);
assert.equal(waived.status,'completed',JSON.stringify(waived));
assert.equal(waived.snapshot.state[0].actionsRemaining,1);
assert.equal(specialCurrent(waived.snapshot.state[0].ownedResources!,specialId),3);
