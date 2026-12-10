import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import type {ActionDefinition} from '../src/lib/rules/core/contracts';
import type {RuleSnapshot} from '../src/lib/rules/core/transactions';
import {translateProse} from '../scripts/primitive-prose-translation.mjs';
import {PrimitiveNativeRegistry,type PrimitiveActionReview} from '../src/lib/rules/core/primitiveNativeBinding';
import {nativePrimitiveHealing,type NativeHealingReview} from '../src/lib/rules/integration/nativePrimitiveHealing';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import {ActionResolver} from '../src/lib/rules/core/actionResolver';
import {isJson} from '../src/lib/rules/core/predicates';
const rules=new RuleRegistry();
const native=nativePrimitiveHealing(id=>rules.action(id),(_state,origin,recipient)=>origin==='caster'&&recipient==='target');
const registry=new PrimitiveNativeRegistry<Combatant[],NativeHealingReview>();
registry.register('vitality.healing',native.contract);
const ctx={resolveRef:()=>({status:'missing'}),getDocument:()=>undefined};
const steps=translateProse('The target regains 2d6 Hit Points.',ctx)[0].steps;
if(!isJson(steps))throw Error('Expected actual translator output');
const source={id:'fixture-heal',name:'Reviewed healing fixture',kind:'spell' as const};
const base:Omit<ActionDefinition,'effects'|'automation'>={id:'heal',source,traits:{},target:{kind:'single',min:1,max:1},costs:[]};
const review:PrimitiveActionReview={sourceId:source.id,sourceFingerprint:'a'.repeat(64),fullActionReview:'approved',steps,action:base};
const candidate={sourceId:source.id,sourceFingerprint:review.sourceFingerprint,steps};
const authority:NativeHealingReview={magical:true,ordinaryHealing:true,rollPolicy:'individual'};
const bound=registry.bind(candidate,review,authority);
assert.ok(bound.ok,JSON.stringify(bound));
rules.registerAction(bound.definition);
const actor=(id:string)=>({id,name:id,level:1,side:'pc',currentHp:5,maxHp:20,tempHp:0,conditions:[],defeated:false} as unknown as Combatant);
const initial:RuleSnapshot<Combatant[]>={revision:0,state:[actor('caster'),actor('target'),actor('other')],receipts:[]};
const resolver=new ActionResolver(rules,{
 ...registry.effects.ports(native.mutate),mutate:native.mutate,
 context:(_state,d,r)=>({actorId:r.actorId,actionId:d.id,source:d.source,targetIds:r.targetIds,traits:{},facts:{},options:[]}),
 validate:()=>[],pay:()=>[],onStart:()=>({status:'continue',events:[],changes:[],trace:[]}),resolve:()=>{throw Error('Expected native registry');}
});
const req={id:'tx',actorId:'caster',actionId:base.id,targetIds:['target']};
let draws=0;
const result=resolver.execute(initial,req,0,{next:()=>{draws++;return 0.5;}});
assert.equal(result.status,'completed',JSON.stringify(result));
assert.equal(draws,2);assert.equal(result.snapshot.state[1].currentHp,13);assert.equal(initial.state[1].currentHp,5);
assert.equal(result.snapshot.state[0].currentHp,5);assert.equal(result.snapshot.state[2].currentHp,5);
assert.equal(resolver.execute(result.snapshot,req,0,{next:()=>{throw Error('Replay die');}}).status,'replayed');
assert.equal(resolver.execute(initial,{...req,id:'invalid',targetIds:['other']},0,{next:()=>{throw Error('Preflight die');}}).status,'rejected');
if(result.status!=='completed')throw Error('Missing receipt');
const change=result.receipt.changes[0];
assert.throws(()=>native.mutate(initial.state,{...change,data:{...change.data,restored:999}}));
assert.throws(()=>native.mutate(initial.state,{...change,entityId:'other'}));
assert.equal(registry.bind({...candidate,sourceFingerprint:'b'.repeat(64)},review,authority).ok,false);
assert.equal(registry.bind(candidate,{...review,action:{...base,target:{kind:'multi',min:1,max:2}}},authority).ok,false);
const unknown=[{primitive:'effect.duration',input:{policy:'end-owning-effect'}}];
assert.equal(registry.bind({...candidate,steps:unknown},{...review,steps:unknown},authority).ok,false);
console.log('Actual translated healing -> compiler -> native EffectRegistry -> transaction passed');
 
// The same native healing leaf serves both energy polarities. A rejected
// physiology cannot draw a die or accept a forged/mis-targeted receipt.
for(const polarity of ['vitality','void'] as const){
 const typedReview:PrimitiveActionReview={...review,action:{...base,id:'heal-'+polarity}};
 const typedBound=registry.bind(candidate,typedReview,{...authority,healingPolarity:polarity});
 assert.ok(typedBound.ok,JSON.stringify(typedBound));
 rules.registerAction(typedBound.definition);
 const request={...req,id:'typed-'+polarity,actionId:typedBound.definition.id};
 for(const physiology of [{traits:['humanoid']},{traits:['undead']},{traits:['humanoid'],voidHealing:true},{traits:['construct']}]){
  const state={...initial,state:initial.state.map(a=>a.id==='target'?{...a,...physiology}:a)};
  const eligible=polarity==='void'?physiology.traits.includes('undead')||physiology.voidHealing===true:!physiology.traits.includes('undead')&&!physiology.traits.includes('construct')&&!physiology.voidHealing;
  let rolls=0;
  const cast=resolver.execute(state,request,0,{next:()=>{rolls++;return 0.5;}});
  assert.equal(cast.status,eligible?'completed':'rejected',JSON.stringify(cast));
  assert.equal(rolls,eligible?2:0);
  if(cast.status==='completed'){
   assert.equal(cast.snapshot.state[1].currentHp,13);
   const incompatible=state.state.map(a=>a.id==='target'?{...a,traits:['construct'],voidHealing:false}:a);
   assert.throws(()=>native.mutate(incompatible,cast.receipt.changes[0]),/physiology/);
  }
 }
}
console.log('Typed vitality and void native healing eligibility and receipt replay passed');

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
import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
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
