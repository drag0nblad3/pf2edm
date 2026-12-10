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

export {ctx,base,initial,req};
