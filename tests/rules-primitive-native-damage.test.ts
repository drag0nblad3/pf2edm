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
const rules=new RuleRegistry();
const save=nativePrimitiveSave(id=>rules.action(id),(_state,origin,target)=>origin.id==='caster'&&target.id==='target'?{ordinaryRollAuthorized:true,dc:18}:undefined);
const damage=nativePrimitiveDamage(id=>rules.action(id),(_state,origin,target)=>origin.id==='caster'&&target.id==='target'?{ordinarySettlementAuthorized:true,turnOwnerId:'caster'}:undefined);
const registry=new PrimitiveNativeRegistry<Combatant[],NativeDamageReview&NativeSaveReview>();
registry.register('check.save',save);registry.register('damage.apply',damage.contract);
const ctx={resolveRef:()=>({status:'missing'}),getDocument:()=>undefined};
const translated=translateProse('The target takes 1d6 fire damage (basic Reflex save).',ctx)[0]?.steps;
assert.ok(isJson(translated));const steps=translated as readonly Json[];
const source={id:'fixture-basic-damage',name:'Reviewed basic damage',kind:'spell' as const};
const action:Omit<ActionDefinition,'effects'|'automation'>={id:'basic-damage',source,traits:{spell:[{id:'fire'}]},target:{kind:'single',min:1,max:1},costs:[]};
const review:PrimitiveActionReview={sourceId:source.id,sourceFingerprint:'f'.repeat(64),steps,fullActionReview:'approved',action};
const candidate={sourceId:source.id,sourceFingerprint:review.sourceFingerprint,steps};
const authority:NativeDamageReview&NativeSaveReview={ordinaryDamage:true,rollPolicy:'individual',magical:true,normalSpellSave:true,castRank:1};
assert.equal(compilePrimitiveSteps(steps).status,'compiled-unbound');
const bound=registry.bind(candidate,review,authority);assert.ok(bound.ok,JSON.stringify(bound));rules.registerAction(bound.definition);
assert.equal(bound.definition.effects.length,5);
assert.deepEqual(bound.definition.effects.slice(1).map(e=>e.when?.outcomes),[['criticalFailure'],['failure'],['success'],['criticalSuccess']]);
const actor=(id:string)=>({id,name:id,level:1,side:id==='caster'?'pc':'enemy',currentHp:30,maxHp:30,tempHp:1,conditions:[],defeated:false,actionsRemaining:3,reactionAvailable:true,saves:{fortitude:5,reflex:5,will:5},feats:[],weapons:[],traits:[]} as unknown as Combatant);
const initial:RuleSnapshot<Combatant[]>={revision:0,state:[actor('caster'),{...actor('target'),resistances:[{type:'fire',value:1}]},actor('other')],receipts:[]};
const resolver=new ActionResolver(rules,{...registry.effects.ports(damage.mutate),mutate:damage.mutate,context:(_state,d,r)=>({actorId:r.actorId,actionId:d.id,source:d.source,targetIds:r.targetIds,traits:d.traits,facts:{},options:[]}),validate:()=>[],pay:()=>[],onStart:()=>({status:'continue',events:[],changes:[],trace:[]}),resolve:()=>{throw Error('Expected native registry');}});
const req={id:'basic',actorId:'caster',actionId:action.id,targetIds:['target']};
for(const [natural,degree,hp,draws] of [[2,'criticalFailure',24,2],[10,'failure',28,2],[13,'success',30,2],[20,'criticalSuccess',30,1]] as const){
 let count=0;
 const tx={...req,id:'basic-'+natural};
 const r=resolver.execute(initial,tx,0,{next:()=>++count===1?(natural-.5)/20:0.5});
 assert.equal(r.status,'completed',JSON.stringify(r));if(r.status!=='completed')throw Error('Missing receipt');
 assert.equal(count,draws);assert.equal(r.snapshot.state[1].currentHp,hp);assert.equal(initial.state[1].currentHp,30);
 assert.equal(r.receipt.events.find(e=>e.type==='check.degree')?.data.degree,degree);
 assert.equal(r.receipt.changes.length,1);
 assert.equal(resolver.execute(r.snapshot,tx,0,{next:()=>{throw Error('Replay die');}}).status,'replayed');
 assert.throws(()=>damage.mutate(initial.state,{...r.receipt.changes[0],data:{...r.receipt.changes[0].data,scaled:999}}));
}
const multiReview={...review,targetFanout:'independent' as const,action:{...action,target:{kind:'multi',min:1,max:2}}};
assert.equal(registry.bind(candidate,{...multiReview,targetFanout:undefined},authority).ok,false);
assert.equal(registry.bind(candidate,multiReview,authority).ok,true);
const duplicate=[...steps,steps[1]];
assert.ok(isJson(duplicate));assert.equal(registry.bind({...candidate,steps:duplicate},{...review,steps:duplicate},authority).ok,false);
const direct=translateProse('The target takes 1d6 fire damage.',ctx)[0]?.steps;
assert.ok(isJson(direct));assert.equal(compilePrimitiveSteps(direct).status,'compiled-unbound');
assert.equal(registry.bind({...candidate,steps:direct},{...review,steps:direct},authority).ok,true);
console.log('Native single-packet basic-save degree binding, IWR, temp HP, replay, source and shared-damage guards passed');

 // Four explicitly different outcomes are a composition of the existing save
 // and damage primitives, not a new bespoke damage handler. At most one
 // packet is possible for a recipient on this producer.
const packet=(formula:string)=>({primitive:'damage.combat-application',input:{recipient:'recipient',formula,type:'fire'}});
const explicit=[{primitive:'check.roll',input:{kind:'save',statistic:'reflex',actor:'recipient',basic:false,dc:18}},
 {primitive:'composition.branch',input:{on:'recipient-save-degree',branches:{criticalFailure:[packet('2d6')],failure:[packet('1d6')],success:[],criticalSuccess:[]}}}];
assert.ok(isJson(explicit));
const explicitReview:PrimitiveActionReview={...review,steps:explicit,action:{...action,id:'explicit-damage'}};
const explicitCandidate={...candidate,steps:explicit};
const explicitBound=registry.bind(explicitCandidate,explicitReview,authority);
assert.ok(explicitBound.ok,JSON.stringify(explicitBound));
rules.registerAction(explicitBound.definition);
assert.deepEqual(explicitBound.definition.effects.slice(1).map(e=>e.when?.outcomes),[['criticalFailure'],['failure']]);
for(const [natural,hp,draws] of [[2,24,3],[10,28,2],[13,30,1],[20,30,1]] as const){
 let count=0;
 const tx={...req,id:'explicit-'+natural,actionId:'explicit-damage'};
 const r=resolver.execute(initial,tx,0,{next:()=>++count===1?(natural-.5)/20:0.5});
 assert.equal(r.status,'completed',JSON.stringify(r));
 if(r.status!=='completed')throw Error('Missing explicit damage receipt');
 assert.equal(count,draws);assert.equal(r.snapshot.state[1].currentHp,hp);
 assert.equal(r.receipt.changes.length,draws===1?0:1);
 assert.equal(resolver.execute(r.snapshot,tx,0,{next:()=>{throw Error('Replay die');}}).status,'replayed');
}
// Two overlapping packets still require a common native packet settlement.
const overlap=[explicit[0],{primitive:'composition.branch',input:{on:'recipient-save-degree',branches:{criticalFailure:[packet('2d6')],failure:[packet('1d6'),packet('1d6')],success:[],criticalSuccess:[]}}}];
assert.ok(isJson(overlap));
const rejected=registry.bind({...candidate,steps:overlap},{...explicitReview,steps:overlap},authority);
assert.equal(rejected.ok,false);
if(rejected.ok===false)assert.ok(rejected.issues.some(i=>i.code==='unsupported-effect-batching'));
console.log('Exclusive degree branches reuse singleton native damage; overlapping packets reject');

 // Two independently named native checks: the second occurs only if the
 // first fails. The existing dispatcher records and skips exact occurrences.
const chained=[
 {primitive:'check.roll',result:'first-save',input:{kind:'save',statistic:'will',actor:'recipient',basic:false,dc:18}},
 {primitive:'composition.branch',input:{on:'first-save',when:{degreeAtMost:'failure'},then:[
  {primitive:'check.roll',result:'second-save',input:{kind:'save',statistic:'reflex',actor:'recipient',basic:false,dc:18}},
  {primitive:'composition.branch',input:{on:'second-save',when:{degreeAtMost:'failure'},then:[packet('1d6')]}}
 ]}}
];
assert.ok(isJson(chained));
const chainReview:PrimitiveActionReview={...review,steps:chained,action:{...action,id:'chained-save'}};
const chainBound=registry.bind({...candidate,steps:chained},chainReview,authority);
assert.ok(chainBound.ok,JSON.stringify(chainBound));rules.registerAction(chainBound.definition);
assert.equal(chainBound.definition.effects[1].when?.effectId,chainBound.definition.effects[0].id);
assert.equal(chainBound.definition.effects[2].when?.effectId,chainBound.definition.effects[1].id);
for(const [rolls,hp] of [[[20],30],[[10,20],30],[[10,10,11],28]] as const){
 let count=0;
 const tx={...req,id:'chain-'+rolls.join('-'),actionId:'chained-save'};
 const result=resolver.execute(initial,tx,0,{next:()=>{assert.ok(count<rolls.length);return (rolls[count++]-.5)/20;}});
 assert.equal(result.status,'completed',JSON.stringify(result));
 if(result.status!=='completed')throw Error('Missing chained receipt');
 assert.equal(count,rolls.length);assert.equal(result.snapshot.state[1].currentHp,hp);
 assert.equal(result.receipt.events.filter(e=>e.type==='check.degree').length,Math.min(2,rolls.length));
 assert.equal(resolver.execute(result.snapshot,tx,0,{next:()=>{throw Error('Replay die');}}).status,'replayed');
}
console.log('Nested dependent saves execute via native gates without custom ability logic');

 // Independent checks can both contribute to a single degree-scaled effect.
 // The named value is the SECOND check, never the first one.
const both=[
 {primitive:'check.roll',result:'first',input:{kind:'save',statistic:'will',actor:'recipient',basic:false,dc:18}},
 {primitive:'check.roll',result:'second',input:{kind:'save',statistic:'reflex',actor:'recipient',basic:true,dc:18}},
 {primitive:'composition.branch',input:{on:'first',when:{degreeAtMost:'failure'},then:[
  {...packet('1d6'),using:'second',input:{...packet('1d6').input,multiplierBinding:'basic-save-degree'}}
 ]}}
];
assert.ok(isJson(both));
const bothReview:PrimitiveActionReview={...review,steps:both,action:{...action,id:'both-saves'}};
const bothBound=registry.bind({...candidate,steps:both},bothReview,authority);
assert.ok(bothBound.ok,JSON.stringify(bothBound));rules.registerAction(bothBound.definition);
assert.equal(bothBound.definition.effects[2].when?.and?.[0].effectId,bothBound.definition.effects[0].id);
for(const [rolls,hp] of [[[20,10],30],[[10,20],30],[[10,10,11],28],[[10,2,11],24]] as const){
 let count=0;
 const tx={...req,id:'both-'+rolls.join('-'),actionId:'both-saves'};
 const result=resolver.execute(initial,tx,0,{next:()=>{assert.ok(count<rolls.length);return (rolls[count++]-.5)/20;}});
 assert.equal(result.status,'completed',JSON.stringify(result));
 if(result.status!=='completed')throw Error('Missing conjunction receipt');
 assert.equal(count,rolls.length);assert.equal(result.snapshot.state[1].currentHp,hp);
 assert.equal(resolver.execute(result.snapshot,tx,0,{next:()=>{throw Error('Replay die');}}).status,'replayed');
}
console.log('Independent outcome conjunction and named prior degree reuse existing transaction dispatch');

 // Unrelated mixed-scope composition: origin heals once, then each recipient
 // independently saves and takes their own packet. The existing schedule
 // owns effect-major ordering and the root owns payment/replay.
import {nativePrimitiveHealing,type NativeHealingReview} from '../src/lib/rules/integration/nativePrimitiveHealing';
const mixedRules=new RuleRegistry();
const mixedSave=nativePrimitiveSave(id=>mixedRules.action(id),(_s,o,t)=>o.id==='caster'&&['target','other'].includes(t.id)?{ordinaryRollAuthorized:true,dc:18}:undefined);
const mixedDamage=nativePrimitiveDamage(id=>mixedRules.action(id),(_s,o,t)=>o.id==='caster'&&['target','other'].includes(t.id)?{ordinarySettlementAuthorized:true,turnOwnerId:'caster'}:undefined);
const mixedHeal=nativePrimitiveHealing(id=>mixedRules.action(id),(_s,o,t)=>o==='caster'&&t==='caster');
const mixedRegistry=new PrimitiveNativeRegistry<Combatant[],NativeDamageReview&NativeSaveReview&NativeHealingReview>();
mixedRegistry.register('check.save',mixedSave);mixedRegistry.register('damage.apply',mixedDamage.contract);mixedRegistry.register('vitality.healing',mixedHeal.contract);
const mixedSteps=[{primitive:'vitality.healing',input:{recipient:'origin',formula:'3'}},
 {primitive:'check.roll',input:{kind:'save',statistic:'reflex',actor:'each-recipient',basic:true,dc:18}},
 {primitive:'damage.combat-application',input:{recipient:'each-recipient',formula:'1d6',type:'fire',multiplierBinding:'basic-save-degree'}}];
assert.ok(isJson(mixedSteps));
const mixedReview:PrimitiveActionReview={...review,steps:mixedSteps,targetFanout:'independent',targetOrder:'effect-major',action:{...action,id:'mixed-saves',target:{kind:'multi',min:1,max:2}}};
const mixedAuthority={...authority,ordinaryHealing:true as const};
const mixedCandidate={...candidate,steps:mixedSteps};
assert.equal(mixedRegistry.bind(mixedCandidate,{...mixedReview,targetOrder:undefined},mixedAuthority).ok,false);
assert.equal(mixedRegistry.bind(mixedCandidate,{...mixedReview,targetFanout:undefined},mixedAuthority).ok,false);
const mixedBound=mixedRegistry.bind(mixedCandidate,mixedReview,mixedAuthority);
assert.ok(mixedBound.ok,JSON.stringify(mixedBound));mixedRules.registerAction(mixedBound.definition);
const mixedMutate:import('../src/lib/rules/core/transactions').MutationPort<Combatant[]>=(state,change)=>change.type==='primitive.native-healing'?mixedHeal.mutate(state,change):mixedDamage.mutate(state,change);
const mixedResolver=new ActionResolver(mixedRules,{...mixedRegistry.effects.ports(mixedMutate),mutate:mixedMutate,context:(_s,d,r)=>({actorId:r.actorId,actionId:d.id,source:d.source,targetIds:r.targetIds,traits:d.traits,facts:{},options:[]}),validate:()=>[],pay:()=>[],onStart:()=>({status:'continue',events:[],changes:[],trace:[]}),resolve:()=>{throw Error('Expected native mixed registry');}});
const mixedInitial={...initial,state:initial.state.map(a=>a.id==='caster'?{...a,currentHp:20}:a)};
const mixedReq={...req,id:'mixed-tx',actionId:mixedReview.action.id,targetIds:['target','other']};
let mixedDraws=0;const mixedDice=[.475,.975,.5];
const mixedResult=mixedResolver.execute(mixedInitial,mixedReq,0,{next:()=>{assert.ok(mixedDraws<mixedDice.length);return mixedDice[mixedDraws++];}});
assert.equal(mixedResult.status,'completed',JSON.stringify(mixedResult));
if(mixedResult.status!=='completed')throw Error('Missing mixed receipt');
assert.equal(mixedDraws,3);assert.deepEqual(mixedResult.snapshot.state.map(a=>a.currentHp),[23,28,30]);
assert.equal(mixedResult.receipt.changes.filter(c=>c.type==='primitive.native-healing').length,1);
assert.deepEqual(mixedResult.receipt.events.filter(e=>e.type==='check.degree').map(e=>e.targetIds[0]),['target','other']);
assert.equal(mixedResolver.execute(mixedResult.snapshot,mixedReq,0,{next:()=>{throw Error('Replay die');}}).status,'replayed');
console.log('Mixed scopes execute origin once and individual target damage without custom runtime logic');

// Damage and HP loss are separate native values: resistance and temporary HP
// are applied before the dependent healing reads the exact prior occurrence.
for(const [measure,expected] of [['prior-damage',23],['prior-hp-lost',22]] as const){
 const drainSteps=[{...packet('1d6'),result:'settled'},{primitive:'vitality.healing',using:'settled',input:{recipient:'origin',valueBinding:measure}}];
 assert.ok(isJson(drainSteps));
 const drainReview:PrimitiveActionReview={...review,steps:drainSteps,action:{...action,id:'drain-'+measure}};
 const drain=mixedRegistry.bind({...candidate,steps:drainSteps},drainReview,mixedAuthority);
 assert.ok(drain.ok,JSON.stringify(drain));mixedRules.registerAction(drain.definition);
 const tx={...req,id:'drain-tx-'+measure,actionId:drainReview.action.id};
 let dice=0;
 const result=mixedResolver.execute(mixedInitial,tx,0,{next:()=>{dice++;return .5;}});
 assert.equal(result.status,'completed',JSON.stringify(result));
 if(result.status!=='completed')throw Error('Missing value receipt');
 assert.equal(dice,1);assert.equal(result.snapshot.state[0].currentHp,expected);
 assert.equal(result.snapshot.state[1].currentHp,28);
 assert.deepEqual(result.receipt.events.find(e=>e.type==='effect.outcome'&&e.data.effectId===drain.definition.effects[0].id)?.data.values,{damage:3,'hp-lost':2,'capped-damage':3});
 assert.equal(mixedResolver.execute(result.snapshot,tx,0,{next:()=>{throw Error('Replay die');}}).status,'replayed');
 assert.equal(mixedRegistry.bind({...candidate,steps:drainSteps},{...drainReview,targetFanout:'independent',targetOrder:'effect-major',action:{...drainReview.action,target:{kind:'multi',min:1,max:2}}},mixedAuthority).ok,false);
}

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
