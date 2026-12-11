import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {translateProse} from '../scripts/primitive-prose-translation.mjs';
import {PrimitiveNativeRegistry,type PrimitiveActionReview} from '../src/lib/rules/core/primitiveNativeBinding';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import {ActionResolver} from '../src/lib/rules/core/actionResolver';
import {isJson} from '../src/lib/rules/core/predicates';
import {ctx,base,initial,req} from './rules-primitive-healing.cases';

import {nativePrimitiveCondition,type NativeConditionReview} from '../src/lib/rules/integration/nativePrimitiveCondition';
const conditionRules=new RuleRegistry();
const nativeCondition=nativePrimitiveCondition(id=>conditionRules.action(id),(_state,origin,recipient)=>origin==='caster'&&recipient==='target');
const conditionRegistry=new PrimitiveNativeRegistry<Combatant[],NativeConditionReview>();
conditionRegistry.register('condition.apply',nativeCondition.contract);
const conditionCtx={resolveRef:()=>({status:'exact-source',targetId:'conditions:frightened'}),getDocument:()=>({id:'conditions:frightened',type:'condition',name:'Frightened'})};
const conditionSteps=translateProse('The target is @UUID[fixture]{Frightened 2}.',conditionCtx)[0].steps;
if(!isJson(conditionSteps))throw Error('Expected actual condition translation');
const conditionSource={id:'fixture-fear',name:'Reviewed condition fixture',kind:'spell' as const};
const conditionReview:PrimitiveActionReview={sourceId:conditionSource.id,sourceFingerprint:'c'.repeat(64),fullActionReview:'approved',steps:conditionSteps,action:{...base,id:'fear',source:conditionSource,traits:{spell:[{id:'fear'}]}}};
const conditionCandidate={sourceId:conditionSource.id,sourceFingerprint:conditionReview.sourceFingerprint,steps:conditionSteps};
const conditionAuthority:NativeConditionReview={identities:{'conditions:frightened':'Frightened'},lifetime:'native-recovery'};
const conditionBound=conditionRegistry.bind(conditionCandidate,conditionReview,conditionAuthority);
assert.ok(conditionBound.ok,JSON.stringify(conditionBound));
conditionRules.registerAction(conditionBound.definition);
const conditionResolver=new ActionResolver(conditionRules,{
 ...conditionRegistry.effects.ports(nativeCondition.mutate),mutate:nativeCondition.mutate,
 context:(_state,d,r)=>({actorId:r.actorId,actionId:d.id,source:d.source,targetIds:r.targetIds,traits:d.traits,facts:{},options:[]}),
 validate:()=>[],pay:()=>[],onStart:()=>({status:'continue',events:[],changes:[],trace:[]}),resolve:()=>{throw Error('Expected native registry');}
});
const fearReq={...req,id:'fear-tx',actionId:'fear'};
const noDie={next:()=>{throw Error('Condition must not roll');}};
const fear=conditionResolver.execute(initial,fearReq,0,noDie);
assert.equal(fear.status,'completed',JSON.stringify(fear));
if(fear.status!=='completed')throw Error('Missing condition receipt');
const applied=fear.snapshot.state[1].conditions[0];
assert.equal(applied.name,'Frightened');assert.equal(applied.value,2);assert.equal(applied.sourceId,'caster');
assert.equal(applied.applicationId,JSON.stringify([fearReq.id,conditionBound.definition.effects[0].id,'target']));
assert.equal(initial.state[1].conditions.length,0);
const brave={...initial,state:initial.state.map(a=>a.id==='target'?{...a,hasBravery:true}:a)};
assert.equal(conditionResolver.execute(brave,fearReq,0,noDie).snapshot.state[1].conditions[0].value,1);
for(const immunity of ['fear','frightened']){
 const immune={...initial,state:initial.state.map(a=>a.id==='target'?{...a,immunities:[immunity]}:a)};
 const skipped=conditionResolver.execute(immune,fearReq,0,noDie);
 assert.equal(skipped.status,'completed');assert.equal(skipped.snapshot.state[1].conditions.length,0);
}
assert.equal(conditionResolver.execute(fear.snapshot,fearReq,0,noDie).status,'replayed');
assert.throws(()=>nativeCondition.mutate(initial.state,{...fear.receipt.changes[0],data:{...fear.receipt.changes[0].data,applied:false}}));
assert.equal(conditionRegistry.bind(conditionCandidate,conditionReview,{...conditionAuthority,identities:{}}).ok,false);
const timedSteps=translateProse('The target is @UUID[fixture]{Frightened 2} for 1 minute.',conditionCtx)[0].steps;
if(!isJson(timedSteps))throw Error('Expected timed condition candidate');
assert.equal(conditionRegistry.bind({...conditionCandidate,steps:timedSteps},{...conditionReview,steps:timedSteps},conditionAuthority).ok,false);
console.log('Actual translated condition -> native source-owned grant -> transaction passed');

// Actual translated activation cost plus condition, paid by the root exactly once.
const activation=translateProse('<p><strong>Activate</strong> <span class="action-glyph">2</span> (concentrate)</p>',ctx)[0].steps;
const paidSteps=[...activation,...conditionSteps as readonly import('../src/lib/rules/core/contracts').Json[]];
if(!isJson(paidSteps))throw Error('Expected translated cost and condition');
const paidReview:PrimitiveActionReview={...conditionReview,steps:paidSteps,activationCostId:'native-actions',
 action:{...conditionReview.action,id:'paid-fear',traits:{...conditionReview.action.traits,action:[{id:'concentrate'}]},costs:[{id:'native-actions',resource:'actions',amount:2}]}};
const paidCandidate={...conditionCandidate,steps:paidSteps};
const paidBound=conditionRegistry.bind(paidCandidate,paidReview,conditionAuthority);
assert.ok(paidBound.ok,JSON.stringify(paidBound));conditionRules.registerAction(paidBound.definition);
assert.equal(paidBound.definition.effects.length,1);assert.equal(paidBound.definition.costs.length,1);
assert.equal(conditionRegistry.bind(paidCandidate,{...paidReview,activationCostId:'other'},conditionAuthority).ok,false);
assert.equal(conditionRegistry.bind(paidCandidate,{...paidReview,action:{...paidReview.action,costs:[{id:'native-actions',resource:'actions',amount:1}]}},conditionAuthority).ok,false);
const paidMutate:import('../src/lib/rules/core/transactions').MutationPort<Combatant[]>=(state,change)=>change.type==='fixture.pay'
 ?state.map(a=>a.id===change.entityId?{...a,actionsRemaining:a.actionsRemaining-Number(change.data.amount)}:a)
 :nativeCondition.mutate(state,change);
const paidResolver=new ActionResolver(conditionRules,{
 ...conditionRegistry.effects.ports(paidMutate),mutate:paidMutate,
 context:(_state,d,r)=>({actorId:r.actorId,actionId:d.id,source:d.source,targetIds:r.targetIds,traits:d.traits,facts:{},options:[]}),
 validate:()=>[],pay:(_state,a)=>a.costs.map(c=>({id:c.id,source:a.definition.source,entityId:a.context.actorId,type:'fixture.pay',data:{amount:c.amount}})),
 onStart:()=>({status:'continue',events:[],changes:[],trace:[]}),resolve:()=>{throw Error('Expected native registry');}
});
const paidInitial={...initial,state:initial.state.map(a=>({...a,actionsRemaining:3}))};
const paid=paidResolver.execute(paidInitial,{...fearReq,id:'paid-tx',actionId:'paid-fear'},0,noDie);
assert.equal(paid.status,'completed',JSON.stringify(paid));assert.equal(paid.snapshot.state[0].actionsRemaining,1);
assert.equal(paid.snapshot.state[1].conditions[0].value,2);
console.log('Translated activation corroborates one existing native action cost');

import {nativePrimitiveSave,type NativeSaveReview} from '../src/lib/rules/integration/nativePrimitiveSave';
const outcomeRules=new RuleRegistry();
const grants=nativePrimitiveCondition(id=>outcomeRules.action(id),(_state,origin,recipient)=>origin==='caster'&&recipient==='target');
const saves=nativePrimitiveSave(id=>outcomeRules.action(id),(_state,origin,recipient)=>origin.id==='caster'&&recipient.id==='target'?{ordinaryRollAuthorized:true,dc:18}:undefined);
const outcomeRegistry=new PrimitiveNativeRegistry<Combatant[],NativeConditionReview&NativeSaveReview>();
outcomeRegistry.register('condition.apply',grants.contract);outcomeRegistry.register('check.save',saves);
const outcomeSteps=translateProse('The target must attempt a Will save or become @UUID[fixture]{Frightened 2}.',conditionCtx)[0].steps;
if(!isJson(outcomeSteps))throw Error('Expected actual translated outcome composition');
const outcomeReview:PrimitiveActionReview={...conditionReview,steps:outcomeSteps,action:{...conditionReview.action,id:'outcome-fear'}};
const outcomeCandidate={...conditionCandidate,steps:outcomeSteps};
const outcomeAuthority:NativeConditionReview&NativeSaveReview={...conditionAuthority,normalSpellSave:true,castRank:1};
const outcomeBound=outcomeRegistry.bind(outcomeCandidate,outcomeReview,outcomeAuthority);
assert.ok(outcomeBound.ok,JSON.stringify(outcomeBound));outcomeRules.registerAction(outcomeBound.definition);
assert.equal(outcomeBound.definition.effects.length,3);
assert.deepEqual(outcomeBound.definition.effects.slice(1).map(e=>e.when?.outcomes),[['criticalFailure'],['failure']]);
const outcomeResolver=new ActionResolver(outcomeRules,{
 ...outcomeRegistry.effects.ports(grants.mutate),mutate:grants.mutate,
 context:(_state,d,r)=>({actorId:r.actorId,actionId:d.id,source:d.source,targetIds:r.targetIds,traits:d.traits,facts:{},options:[]}),
 validate:()=>[],pay:()=>[],onStart:()=>({status:'continue',events:[],changes:[],trace:[]}),resolve:()=>{throw Error('Expected native outcome registry');}
});
const outcomeInitial={...initial,state:initial.state.map(a=>({...a,saves:{fortitude:5,reflex:5,will:5},feats:[],weapons:[],traits:[]}))};
for(const [natural,degree,frightened] of [[2,'criticalFailure',2],[10,'failure',2],[13,'success',0],[20,'criticalSuccess',0]] as const){
 let count=0;
 const tx={...fearReq,id:'outcome-'+natural,actionId:'outcome-fear'};
 const result=outcomeResolver.execute(outcomeInitial,tx,0,{next:()=>{count++;return (natural-0.5)/20;}});
 assert.equal(result.status,'completed',JSON.stringify(result));
 if(result.status!=='completed')throw Error('Missing outcome receipt');
 assert.equal(count,1);
 assert.equal(result.snapshot.state[1].conditions[0]?.value??0,frightened);
 assert.equal(result.receipt.events.find(e=>e.type==='check.degree')?.data.degree,degree);
 assert.equal(result.receipt.events.filter(e=>e.type==='effect.outcome'&&e.data.status==='skipped').length,frightened?1:2);
 assert.equal(outcomeResolver.execute(result.snapshot,tx,0,noDie).status,'replayed');
}
console.log('Actual translated four-degree condition composition executes through existing target outcome registry');

 // Same canonical source name and identity, no hand-written recovery review.
const namedCtx={resolveRef:()=>({status:'name-review',targetId:'conditions:frightened'}),getDocument:()=>({id:'conditions:frightened',type:'condition',name:'Frightened'})};
const namedSteps=translateProse('The target is @UUID[Compendium.pf2e.conditionitems.Item.Frightened]{Frightened 2}.',namedCtx)[0].steps;
if(!isJson(namedSteps))throw Error('Expected named condition candidate');
const namedReview:PrimitiveActionReview={...conditionReview,steps:namedSteps,action:{...conditionReview.action,id:'named-fear'}};
const namedCandidate={...conditionCandidate,steps:namedSteps};
const intrinsicAuthority:NativeConditionReview={identities:conditionAuthority.identities};
const named=conditionRegistry.bind(namedCandidate,namedReview,intrinsicAuthority);
assert.ok(named.ok,JSON.stringify(named));
conditionRules.registerAction(named.definition);
const namedResult=conditionResolver.execute(initial,{...fearReq,id:'named-fear-tx',actionId:'named-fear'},0,noDie);
assert.equal(namedResult.status,'completed');assert.equal(namedResult.snapshot.state[1].conditions[0].value,2);
assert.equal(conditionRegistry.bind(namedCandidate,namedReview,{identities:{...intrinsicAuthority.identities,'conditions:duplicate':'Frightened'}}).ok,false);
const wrongRef=translateProse('The target is @UUID[Compendium.other.Item.Frightened]{Frightened 2}.',namedCtx)[0].steps;
if(!isJson(wrongRef))throw Error('Expected candidate');
assert.equal(conditionRegistry.bind({...namedCandidate,steps:wrongRef},{...namedReview,steps:wrongRef},intrinsicAuthority).ok,false);
const sickCtx={resolveRef:()=>({status:'name-review',targetId:'conditions:sickened'}),getDocument:()=>({id:'conditions:sickened',type:'condition',name:'Sickened'})};
const sickSteps=translateProse('The target is @UUID[Compendium.pf2e.conditionitems.Item.Sickened]{Sickened 1}.',sickCtx)[0].steps;
if(!isJson(sickSteps))throw Error('Expected Sickened candidate');
const sickReview:PrimitiveActionReview={...conditionReview,steps:sickSteps,action:{...conditionReview.action,id:'sickened-fixture'}};
const sickCandidate={...conditionCandidate,steps:sickSteps};
const sickAuthority:NativeConditionReview={identities:{'conditions:sickened':'Sickened'}};
assert.equal(conditionRegistry.bind(sickCandidate,sickReview,sickAuthority).ok,false);
const sick=conditionRegistry.bind(sickCandidate,sickReview,{...sickAuthority,recoveryDC:19});
assert.ok(sick.ok,JSON.stringify(sick));conditionRules.registerAction(sick.definition);
const sickResult=conditionResolver.execute(initial,{...fearReq,id:'sickened-tx',actionId:'sickened-fixture'},0,noDie);
assert.equal(sickResult.status,'completed');assert.equal(sickResult.snapshot.state[1].conditions[0].spellDC,19);
console.log('Unique canonical condition names, intrinsic recovery and original Sickened DC bind without redundant review');

// Independent fanout is a source-reviewed policy, not an inferred area or
// a shared damage roll. The native registry must isolate producer outcomes.
const multiRules=new RuleRegistry();
const multiGrant=nativePrimitiveCondition(id=>multiRules.action(id),(_state,origin,recipient)=>origin==='caster'&&['target','other'].includes(recipient));
const multiSave=nativePrimitiveSave(id=>multiRules.action(id),(_state,origin,recipient)=>origin.id==='caster'&&['target','other'].includes(recipient.id)?{ordinaryRollAuthorized:true,dc:18}:undefined);
const multiRegistry=new PrimitiveNativeRegistry<Combatant[],NativeConditionReview&NativeSaveReview>();
multiRegistry.register('check.save',multiSave);multiRegistry.register('condition.apply',multiGrant.contract);
const multiReview:PrimitiveActionReview={...outcomeReview,targetFanout:'independent',action:{...outcomeReview.action,id:'multi-outcome-fear',target:{kind:'multi',min:1,max:2}}};
assert.equal(multiRegistry.bind(outcomeCandidate,{...multiReview,targetFanout:undefined},outcomeAuthority).ok,false);
const multiBound=multiRegistry.bind(outcomeCandidate,multiReview,outcomeAuthority);
assert.ok(multiBound.ok,JSON.stringify(multiBound));multiRules.registerAction(multiBound.definition);
const multiResolver=new ActionResolver(multiRules,{
 ...multiRegistry.effects.ports(multiGrant.mutate),mutate:multiGrant.mutate,
 context:(_state,d,r)=>({actorId:r.actorId,actionId:d.id,source:d.source,targetIds:r.targetIds,traits:d.traits,facts:{},options:[]}),
 validate:()=>[],pay:()=>[],onStart:()=>({status:'continue',events:[],changes:[],trace:[]}),resolve:()=>{throw Error('Expected native fanout');}
});
const multiReq={...fearReq,id:'multi-fear',actionId:multiReview.action.id,targetIds:['target','other']};
let multiDraws=0;const multiDice=[0.075,0.975];
const multiResult=multiResolver.execute(outcomeInitial,multiReq,0,{next:()=>{const next=multiDice[multiDraws++];if(next===undefined)throw Error('Unexpected fanout draw');return next;}});
assert.equal(multiResult.status,'completed',JSON.stringify(multiResult));
if(multiResult.status!=='completed')throw Error('Missing fanout receipt');
assert.equal(multiDraws,2);assert.equal(multiResult.snapshot.state[1].conditions[0]?.value,2);assert.equal(multiResult.snapshot.state[2].conditions.length,0);
assert.deepEqual(multiResult.receipt.events.filter(e=>e.type==='check.degree').map(e=>[e.targetIds[0],e.data.degree]),[['target','criticalFailure'],['other','criticalSuccess']]);
assert.equal(multiResult.receipt.changes.length,1);
assert.equal(multiResolver.execute(multiResult.snapshot,multiReq,0,noDie).status,'replayed');
assert.equal(multiResolver.execute(outcomeInitial,{...multiReq,id:'multi-duplicate',targetIds:['target','target']},0,noDie).status,'rejected');
assert.equal(multiResolver.execute(outcomeInitial,{...multiReq,id:'multi-invalid',targetIds:['target','caster']},0,noDie).status,'rejected');
assert.equal(multiResolver.execute(outcomeInitial,{...multiReq,id:'multi-empty',targetIds:[]},0,noDie).status,'rejected');
const noFanoutRegistry=new PrimitiveNativeRegistry<Combatant[],NativeConditionReview&NativeSaveReview>();
noFanoutRegistry.register('check.save',{...multiSave,fanout:undefined});noFanoutRegistry.register('condition.apply',multiGrant.contract);
assert.equal(noFanoutRegistry.bind(outcomeCandidate,multiReview,outcomeAuthority).ok,false);
console.log('Reviewed independent fanout preserves native recipient outcome isolation and replay');

// Reuse the preexisting reviewed duration binder and native condition clock.
import {tickConditionDurations,removeLiveConditionSource} from '../src/lib/rules/combat/conditionState';
import {reconcileConditionDependencies} from '../src/lib/rules/integration/conditionDependencies';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
const timedRules=new RuleRegistry();
const timedNative=nativePrimitiveCondition(id=>timedRules.action(id),(_state,origin,recipient)=>origin==='caster'&&recipient==='target',()=>({kind:'combat',encounterId:'enc',turnOwnerId:'caster',phase:'during-turn',turnCapOnly:true}));
const timedRegistry=new PrimitiveNativeRegistry<Combatant[],NativeConditionReview>();
timedRegistry.register('condition.apply',timedNative.contract);
const offGuardCtx={resolveRef:()=>({status:'exact-source',targetId:'conditions:off-guard'}),getDocument:()=>({id:'conditions:off-guard',type:'condition',name:'Off-Guard'})};
const offGuardSteps=translateProse('The target is @UUID[fixture]{Off-Guard} for 1 round.',offGuardCtx)[0]?.steps;
assert.ok(isJson(offGuardSteps));
const timedReview:PrimitiveActionReview={...conditionReview,steps:offGuardSteps,action:{...conditionReview.action,id:'timed-condition'}};
const timedCandidate={...conditionCandidate,steps:offGuardSteps};
const timedPlan=compilePrimitiveSteps(offGuardSteps,{namespace:timedReview.action.id});
assert.equal(timedPlan.status,'compiled-unbound');
const durationId=timedPlan.operations[0].id;
const timedAuthority:NativeConditionReview={identities:{'conditions:off-guard':'Off-Guard'},durations:{[durationId]:{kind:'explicit',policy:{roundPolicy:'origin-start-or-elapsed'}}}};
assert.equal(timedRegistry.bind(timedCandidate,timedReview,{identities:timedAuthority.identities}).ok,false);
const timedBound=timedRegistry.bind(timedCandidate,timedReview,timedAuthority);assert.ok(timedBound.ok,JSON.stringify(timedBound));timedRules.registerAction(timedBound.definition);
const timedResolver=new ActionResolver(timedRules,{...timedRegistry.effects.ports(timedNative.mutate),mutate:timedNative.mutate,context:(_state,d,r)=>({actorId:r.actorId,actionId:d.id,source:d.source,targetIds:r.targetIds,traits:d.traits,facts:{},options:[]}),validate:()=>[],pay:()=>[],onStart:()=>({status:'continue',events:[],changes:[],trace:[]}),resolve:()=>{throw Error('Expected native timed condition');}});
const timedReq={...fearReq,id:'timed-tx',actionId:timedReview.action.id};
const timedResult=timedResolver.execute(outcomeInitial,timedReq,0,noDie);assert.equal(timedResult.status,'completed',JSON.stringify(timedResult));
const timedGrant=timedResult.snapshot.state[1].conditions[0];
assert.equal(timedGrant.durationRounds,1);assert.equal(timedGrant.expiresOnId,'caster');assert.equal(timedGrant.expiresAt,'start');
const otherSource={...timedGrant,sourceId:'other',applicationId:'unrelated',durationRounds:2,expiresOnId:'other'};
const withOther=timedResult.snapshot.state.map(a=>a.id==='target'?{...a,conditions:[...a.conditions,otherSource]}:a);
const afterOther=tickConditionDurations(withOther,['target'],'start').combatants;
assert.equal(afterOther.find(a=>a.id==='target')!.conditions.length,2);
const expired=tickConditionDurations(afterOther,['caster'],'start').combatants;
assert.deepEqual(expired.find(a=>a.id==='target')!.conditions,[otherSource]);
assert.equal(timedResolver.execute(timedResult.snapshot,timedReq,0,noDie).status,'replayed');
console.log('Translated finite condition uses existing duration binder, native tick and exact source slots');

import './rules-primitive-predicate.cases';

import './rules-primitive-listed-healing.cases';
import './rules-authored-forced-movement.cases';

 // A dependent condition uses the exact earlier grant, not a same-name
 // condition already present on the recipient.
 {
  const steps=[{primitive:'condition.apply',result:'parent',input:{recipient:'recipient',conditionId:'conditions:frightened',name:'Frightened',value:2}},
   {primitive:'condition.apply',using:'parent',input:{recipient:'recipient',conditionId:'conditions:slowed',name:'Slowed',value:1,lifetimeBinding:{kind:'prior-condition',conditionId:'conditions:frightened',name:'Frightened'}}}];
  assert.ok(isJson(steps));
  const review:PrimitiveActionReview={...conditionReview,steps,action:{...conditionReview.action,id:'condition-dependent'}};
  const authority:NativeConditionReview={identities:{'conditions:frightened':'Frightened','conditions:slowed':'Slowed'}};
  const bound=conditionRegistry.bind({...conditionCandidate,steps},review,authority);
  assert.ok(bound.ok,JSON.stringify(bound));conditionRules.registerAction(bound.definition);
  const tx={...fearReq,id:'linked-condition-tx',actionId:review.action.id};
  const result=conditionResolver.execute(initial,tx,0,noDie);
  assert.equal(result.status,'completed',JSON.stringify(result));
  const target=result.snapshot.state[1],parent=target.conditions.find(c=>c.name==='Frightened')!,child=target.conditions.find(c=>c.name==='Slowed')!;
  assert.ok(parent&&child);
  assert.deepEqual(child.expiresWithCondition,{name:'Frightened',sourceId:'caster',applicationId:parent.applicationId});
  const other={...parent,sourceId:'other',applicationId:'other-fear'};
  assert.deepEqual(removeLiveConditionSource([...target.conditions,other],'Frightened','caster',parent.applicationId),[other]);
  const immune={...initial,state:initial.state.map(a=>a.id==='target'?{...a,conditions:[other],immunities:['frightened']}:a)};
  const skipped=conditionResolver.execute(immune,tx,0,noDie);
  assert.equal(skipped.status,'completed');assert.equal(skipped.snapshot.state[1].conditions.some(c=>c.name==='Slowed'),false);
  assert.equal(conditionResolver.execute(result.snapshot,tx,0,noDie).status,'replayed');
 }

 // Effective lifetime survives another source's active parent, but expires
 // permanently at the first boundary where the last parent is gone.
 {
  const steps=[{primitive:'condition.apply',result:'parent',input:{recipient:'recipient',conditionId:'conditions:frightened',name:'Frightened',value:2}},
   {primitive:'condition.apply',using:'parent',input:{recipient:'recipient',conditionId:'conditions:slowed',name:'Slowed',value:1,lifetimeBinding:{kind:'effective-condition',conditionId:'conditions:frightened',name:'Frightened'}}}];
  assert.ok(isJson(steps));
  const review:PrimitiveActionReview={...conditionReview,steps,action:{...conditionReview.action,id:'effective-condition'}};
  const authority:NativeConditionReview={identities:{'conditions:frightened':'Frightened','conditions:slowed':'Slowed'}};
  const bound=conditionRegistry.bind({...conditionCandidate,steps},review,authority);
  assert.ok(bound.ok,JSON.stringify(bound));conditionRules.registerAction(bound.definition);
  const tx={...fearReq,id:'effective-condition-tx',actionId:review.action.id};
  const result=conditionResolver.execute(initial,tx,0,noDie);
  assert.equal(result.status,'completed',JSON.stringify(result));
  const target=result.snapshot.state[1],parent=target.conditions.find(c=>c.name==='Frightened')!,child=target.conditions.find(c=>c.name==='Slowed')!;
  assert.ok(parent&&child);assert.equal(child.expiresWhileCondition,'Frightened');assert.equal(child.expiresWithCondition,undefined);
  const other={...parent,sourceId:'other',applicationId:'other-fear'};
  const retained=removeLiveConditionSource([...target.conditions,other],'Frightened','caster',parent.applicationId);
  assert.ok(retained.includes(child));assert.ok(retained.includes(other));
  assert.deepEqual(removeLiveConditionSource(retained,'Frightened','other',other.applicationId),[]);
  assert.deepEqual(reconcileConditionDependencies([child,{...other,value:0}]),[{...other,value:0}]);
  const cycleParent={...parent,expiresWhileCondition:'Slowed' as const};
  assert.deepEqual(reconcileConditionDependencies([cycleParent,child]),[]);
  assert.deepEqual(reconcileConditionDependencies([cycleParent,child,other]),[cycleParent,child,other]);
  assert.equal(conditionResolver.execute(result.snapshot,tx,0,noDie).status,'replayed');
 }

import {nativePrimitiveTerrain,type NativeTerrainReview} from '../src/lib/rules/integration/nativePrimitiveTerrain';
import {combatTerrainRoster,planTemporaryTerrainDamage,advanceCombatTerrain,validateCombatTerrainHistory} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
{
 const encounter={id:'terrain-test',gridWidth:8,gridHeight:8} as import('../src/types/pf2e').CombatEncounterData;
 const tileMap=new Map<string,import('../src/types/pf2e').GridTile>();
 const rules=new RuleRegistry(),native=nativePrimitiveTerrain(id=>rules.action(id),(_s,o,t)=>o==='caster'&&t==='target',{encounter,tileMap,turnOwnerId:'caster'});
 const registry=new PrimitiveNativeRegistry<Combatant[],NativeTerrainReview>();registry.register('terrain.zone',native.contract);
 const steps=[{primitive:'effect.terrain-zone',input:{anchor:'target-space',difficult:false,duration:{boundary:'end',owner:'recipient',turn:'next'},damage:{formula:'2d6',type:'fire',trigger:'end-turn'}}}];
 assert.ok(isJson(steps));
 const review:PrimitiveActionReview={...conditionReview,steps,action:{...conditionReview.action,id:'terrain-test'}};
 const bound=registry.bind({...conditionCandidate,steps},review,{ordinaryTargetTerrain:true});assert.ok(bound.ok,JSON.stringify(bound));rules.registerAction(bound.definition);
 const resolver=new ActionResolver(rules,{...registry.effects.ports(native.mutate),mutate:native.mutate,context:(_s,d,r)=>({actorId:r.actorId,actionId:d.id,source:d.source,targetIds:r.targetIds,traits:d.traits,options:[],facts:{}}),validate:()=>[],pay:()=>[],onStart:()=>({status:'continue',events:[],changes:[],trace:[]}),resolve:()=>{throw Error('Expected native terrain');}});
 const snapshot={...initial,state:initial.state.map((a,i)=>({...a,x:i+1,y:2,zFt:0}))};
 const tx={...req,id:'terrain-cast',actionId:review.action.id};
 const result=resolver.execute(snapshot,tx,0,noDie);assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Terrain cast failed');
 const zones=combatTerrainRoster(result.snapshot.state,encounter);assert.equal(zones.length,1);assert.deepEqual(zones[0].cells,[{x:2,y:2,elevationFt:0}]);
 validateCombatTerrainHistory(result.snapshot.state,result.snapshot.receipts,encounter);
 const moved=result.snapshot.state.map(a=>a.id==='caster'?{...a,x:5,y:5,defeated:true}:a);
 assert.equal(planTemporaryTerrainDamage(combatTerrainRoster(moved,encounter),encounter,tileMap,{kind:'turn-end',actor:moved[1]}).length,1);
 assert.equal(planTemporaryTerrainDamage(zones,encounter,tileMap,{kind:'turn-end',actor:{...moved[1],x:4}}).length,0);
 const expired=advanceCombatTerrain(moved,encounter,[{kind:'turn',actorId:'target',boundary:'end'}]);
 assert.equal(combatTerrainRoster(expired,encounter).length,0);
 assert.equal(resolver.execute(result.snapshot,tx,0,noDie).status,'replayed');
 assert.throws(()=>validateCombatTerrainHistory(expired,result.snapshot.receipts,encounter));
}
