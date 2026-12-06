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
assert.equal(registry.bind(candidate,multiReview,authority).ok,false);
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
