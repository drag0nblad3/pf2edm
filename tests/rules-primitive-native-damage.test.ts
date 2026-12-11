import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import type {ActionDefinition,Json} from '../src/lib/rules/core/contracts';
import type {RuleSnapshot} from '../src/lib/rules/core/transactions';
import {PrimitiveNativeRegistry,type PrimitiveActionReview} from '../src/lib/rules/core/primitiveNativeBinding';
import {nativePrimitiveSave,type NativeSaveReview} from '../src/lib/rules/integration/nativePrimitiveSave';
import {nativePrimitiveDamage,type NativeDamageReview} from '../src/lib/rules/integration/nativePrimitiveDamage';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import {ActionResolver} from '../src/lib/rules/core/actionResolver';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
import {isJson} from '../src/lib/rules/core/predicates';
import {translateProse} from '../scripts/primitive-prose-translation.mjs';
import type {NativeHealingReview} from '../src/lib/rules/integration/nativePrimitiveHealing';
import {review,action,registry,candidate,authority,rules,req,resolver,initial,packet,mixedRules,mixedDamage,mixedHeal,mixedAuthority,mixedMutate,mixedInitial} from './rules-primitive-native-damage-base.cases';
// Several damage components constitute one damage event, including a separately
// scaled persistent rider. One temp-HP absorption, one owned application.
const grouped=[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula:'1d6',type:'fire'},{formula:'1d6',type:'electricity'}],multiplier:2,rounding:'whole-roll',persistent:[{formula:'1d4',type:'electricity'}]}}];
assert.ok(isJson(grouped));
const groupReview:PrimitiveActionReview={...review,steps:grouped,action:{...action,id:'grouped-damage'}};
const group=registry.bind({...candidate,steps:grouped},groupReview,authority);assert.ok(group.ok,JSON.stringify(group));rules.registerAction(group.definition);
let groupDice=0;
const groupTx={...req,id:'grouped-tx',actionId:groupReview.action.id};
const groupResult=resolver.execute(initial,groupTx,0,{next:()=>{groupDice++;return .5;}});
assert.equal(groupResult.status,'completed',JSON.stringify(groupResult));if(groupResult.status!=='completed')throw Error('Missing grouped receipt');
assert.equal(groupDice,2);assert.equal(groupResult.snapshot.state[1].currentHp,16);
assert.equal(groupResult.receipt.changes.length,1);
assert.equal(groupResult.receipt.events.filter(e=>e.type==='damage.after').length,1);
const persistent=groupResult.snapshot.state[1].conditions.find(c=>c.name==='Persistent Damage');
assert.equal(persistent?.damageFormula,'1d4');assert.equal(persistent?.sourceId,'caster');assert.ok(persistent?.applicationId);
assert.equal(resolver.execute(groupResult.snapshot,groupTx,0,{next:()=>{throw Error('Replay rolled');}}).status,'replayed');

import {planPersistentDamageBatch,planPersistentDamageTicks,settlePersistentRecovery} from '../src/lib/rules/integration/persistentDamage';
// A deferred-only save result creates a condition without rolling damage at
// cast time, spending temporary HP or inventing an immediate damage event.
{
 const steps=[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[],multiplier:1,rounding:'whole-roll',persistent:[{formula:'1d6',type:'cold',persistentMultiplier:.5}]}}];
 assert.ok(isJson(steps));
 const reviewed:PrimitiveActionReview={...review,steps,action:{...action,id:'persistent-only'}};
 const bound=registry.bind({...candidate,steps},reviewed,authority);
 assert.ok(bound.ok,JSON.stringify(bound));rules.registerAction(bound.definition);
 const result=resolver.execute(initial,{...req,id:'persistent-only-tx',actionId:reviewed.action.id},0,{next:()=>{throw Error('Deferred damage rolled at application');}});
 assert.equal(result.status,'completed',JSON.stringify(result));
 if(result.status!=='completed')throw Error('Missing deferred receipt');
 const foe=result.snapshot.state[1],grant=foe.conditions.find(c=>c.name==='Persistent Damage');
 assert.ok(grant);assert.equal(grant.persistentMultiplier,.5);assert.equal(grant.damageFormula,'1d6');
 assert.equal(foe.currentHp,30);assert.equal(foe.tempHp,1);
 assert.equal(result.receipt.events.some(e=>e.type==='damage.after'),false);
 assert.equal(planPersistentDamageBatch(foe.conditions,()=>5)[0].rawDamage,2);
 assert.equal(planPersistentDamageTicks(foe.conditions,s=>s===20?20:5,foe)[0].rawDamage,2);
 assert.equal(settlePersistentRecovery(foe,[grant],()=>20).actor.conditions.length,0);
}

import {nativePrimitiveCondition,type NativeConditionReview} from '../src/lib/rules/integration/nativePrimitiveCondition';
// A condition can consume an exact prior HP-loss receipt and publish both
// its own vitality loss and the cumulative total, without a damage event.
{
 const condition=nativePrimitiveCondition(id=>mixedRules.action(id),(_s,o,t)=>o==='caster'&&t==='target');
 const chain=new PrimitiveNativeRegistry<Combatant[],NativeDamageReview&NativeHealingReview&NativeConditionReview>();
 chain.register('damage.apply',mixedDamage.contract);chain.register('condition.apply',condition.contract);chain.register('vitality.healing',mixedHeal.contract);
 const steps=[{...packet('1d6'),result:'damage-loss'},
  {primitive:'condition.apply',using:'damage-loss',result:'condition-loss',input:{recipient:'recipient',conditionId:'conditions:4D2KBtexWXa6oUMR',name:'Drained',value:1,valueBinding:'prior-hp-lost'}},
  {primitive:'vitality.healing',using:'condition-loss',input:{recipient:'origin',valueBinding:'prior-hp-lost'}}];
 assert.ok(isJson(steps));
 const reviewed:PrimitiveActionReview={...review,steps,action:{...action,id:'condition-hp-loss'}};
 const bound=chain.bind({...candidate,steps},reviewed,{...mixedAuthority,identities:{'conditions:4D2KBtexWXa6oUMR':'Drained'}});
 assert.ok(bound.ok,JSON.stringify(bound));mixedRules.registerAction(bound.definition);
 const mutate:import('../src/lib/rules/core/transactions').MutationPort<Combatant[]>=(state,change)=>change.type==='primitive.native-condition'?condition.mutate(state,change):mixedMutate(state,change);
 const execute=new ActionResolver(mixedRules,{...chain.effects.ports(mutate),mutate,context:(_s,d,r)=>({actorId:r.actorId,actionId:d.id,source:d.source,targetIds:r.targetIds,traits:d.traits,facts:{},options:[]}),validate:()=>[],pay:()=>[],onStart:()=>({status:'continue',events:[],changes:[],trace:[]}),resolve:()=>{throw Error('Expected native HP-loss registry');}});
 const tx={...req,id:'condition-loss-tx',actionId:reviewed.action.id};
 let draws=0;const result=execute.execute(mixedInitial,tx,0,{next:()=>{draws++;return .5;}});
 assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing HP-loss receipt');
 assert.equal(draws,1);assert.deepEqual(result.snapshot.state.map(a=>a.currentHp),[21,27,30]);
 assert.equal(result.receipt.events.filter(e=>e.type==='damage.after').length,1);
 const receipt=result.receipt.changes.find(c=>c.type==='primitive.native-condition')!;
 assert.equal(receipt.data.priorHpLost,2);assert.equal(receipt.data.hpLost,1);assert.equal(receipt.data.totalHpLost,3);
 assert.deepEqual(result.receipt.events.find(e=>e.type==='effect.outcome'&&e.data.effectId===bound.definition.effects[1].id)?.data.values,{'hp-lost':1,'total-hp-lost':3});
 assert.equal(execute.execute(result.snapshot,tx,0,{next:()=>{throw Error('Replay rolled');}}).status,'replayed');
}

import './rules-primitive-native-damage-temporary-hp.cases';

 // Conditional extra damage remains one native settlement. Missing traits
 // fail closed; a known nonmatching trait set does not consume extra dice.
 {
  const steps=[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula:'1d6',type:'cold'},{formula:'1d6',type:'spirit',recipientTrait:'holy'}],multiplier:2,rounding:'whole-roll'}}];
  assert.ok(isJson(steps));
  const reviewed:PrimitiveActionReview={...review,steps,action:{...action,id:'conditional-packet'}};
  const bound=registry.bind({...candidate,steps},reviewed,authority);
  assert.ok(bound.ok,JSON.stringify(bound));rules.registerAction(bound.definition);
  for(const holy of [false,true]){
   const snapshot={...initial,state:initial.state.map(a=>a.id==='target'?{...a,tempHp:0,traits:holy?['holy']:[],resistances:[{type:'cold',value:1}]}:a)};
   const tx={...req,id:'conditional:'+holy,actionId:reviewed.action.id};
   let draws=0;const result=resolver.execute(snapshot,tx,0,{next:()=>{draws++;return .01;}});
   assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing conditional damage receipt');
   assert.equal(draws,holy?2:1);assert.equal(result.snapshot.state[1].currentHp,holy?27:29);
   assert.equal(result.receipt.changes.length,1);assert.equal(result.receipt.events.filter(e=>e.type==='damage.after').length,1);
   assert.deepEqual(result.receipt.events.find(e=>e.type==='damage.after')?.data.damageTypes,holy?['cold','spirit']:undefined);
   assert.equal(resolver.execute(result.snapshot,tx,0,{next:()=>{throw Error('Replayed dice');}}).status,'replayed');
  }
  const unknown={...initial,state:initial.state.map(a=>a.id==='target'?{...a,traits:undefined}:a)};
  assert.equal(resolver.execute(unknown,{...req,id:'conditional-unknown',actionId:reviewed.action.id},0,{next:()=>{throw Error('Missing traits rolled');}}).status,'rejected');
 }
