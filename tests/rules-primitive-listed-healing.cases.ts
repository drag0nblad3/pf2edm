import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import type {ActionDefinition,Json} from '../src/lib/rules/core/contracts';
import type {RuleSnapshot} from '../src/lib/rules/core/transactions';
import {ActionResolver} from '../src/lib/rules/core/actionResolver';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import {PrimitiveNativeRegistry,type PrimitiveActionReview} from '../src/lib/rules/core/primitiveNativeBinding';
import {nativePrimitiveHealing,type NativeHealingReview,type NativeHealingValueScope} from '../src/lib/rules/integration/nativePrimitiveHealing';
const rules=new RuleRegistry();
const scope:NativeHealingValueScope=(state,b)=>{
 const recipient=state.find(a=>a.id===b.recipientId);
 if(!recipient||recipient.id==='unknown')return;
 const facts:Record<string,Json>={'source:listed':recipient.level};
 return {runtime:{context:{actorId:b.originId,actionId:b.action.id,source:b.action.source,targetIds:[b.recipientId],traits:{},options:[],facts,
  instance:{id:b.rootId,rootId:b.rootId,mode:'ordinary',actorId:b.originId,actionId:b.action.id}},selectors:[],knownOptions:[],completeTraits:[]},
  bindings:{'source-instance-listed-value':'source:listed'}};
};
const native=nativePrimitiveHealing(id=>rules.action(id),(_s,o,t)=>o==='caster'&&t!=='caster',scope);
const registry=new PrimitiveNativeRegistry<Combatant[],NativeHealingReview>();registry.register('vitality.healing',native.contract);
const source={id:'fixture-listed-healing',name:'Reviewed instance amount',kind:'spell' as const};
const steps:Json=[{primitive:'vitality.healing',input:{recipient:'each-recipient',valueBinding:'source-instance-listed-value'}}];
const action:Omit<ActionDefinition,'effects'|'automation'>={id:'listed-heal',source,traits:{},target:{kind:'multi',min:1,max:2},costs:[]};
const review:PrimitiveActionReview={sourceId:source.id,sourceFingerprint:'a'.repeat(64),fullActionReview:'approved',steps,action,targetFanout:'independent'};
const candidate={sourceId:source.id,sourceFingerprint:review.sourceFingerprint,steps};
const authority:NativeHealingReview={ordinaryHealing:true,magical:false,rollPolicy:'individual',sourceListedAmount:true};
assert.equal(registry.bind(candidate,review,{...authority,sourceListedAmount:undefined}).ok,false);
const bound=registry.bind(candidate,review,authority);assert.ok(bound.ok,JSON.stringify(bound));rules.registerAction(bound.definition);
const actor=(id:string,level:number)=>({id,name:id,level,currentHp:5,maxHp:20,tempHp:0,conditions:[],defeated:false,side:'pc'} as unknown as Combatant);
const initial:RuleSnapshot<Combatant[]>={revision:0,state:[actor('caster',1),actor('a',2),actor('b',4),actor('unknown',3)],receipts:[]};
const resolver=new ActionResolver(rules,{...registry.effects.ports(native.mutate),mutate:native.mutate,
 context:(_s,d,r)=>({actorId:r.actorId,actionId:d.id,source:d.source,targetIds:r.targetIds,traits:{},options:[],facts:{}}),validate:()=>[],pay:()=>[],
 onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),resolve:()=>{throw Error('Expected native instance amount');}});
const req={id:'listed',actionId:action.id,actorId:'caster',targetIds:['a','b']};
const noDie={next:()=>{throw Error('Unexpected die');}};
const result=resolver.execute(initial,req,0,noDie);
assert.equal(result.status,'completed',JSON.stringify(result));
if(result.status!=='completed')throw Error('Missing listed value receipt');
assert.deepEqual(result.snapshot.state.map(a=>a.currentHp),[5,7,9,5]);
assert.deepEqual(result.receipt.changes.map(c=>c.data.amount),[2,4]);
assert.equal(resolver.execute(result.snapshot,req,0,noDie).status,'replayed');
assert.equal(resolver.execute(initial,{...req,id:'missing',targetIds:['a','unknown']},0,noDie).status,'rejected');
assert.throws(()=>native.mutate(initial.state,{...result.receipt.changes[0],data:{...result.receipt.changes[0].data,amount:5,restored:5}}));
console.log('Instance-listed numeric healing uses exact native scope and fact alias; independent recipients, no dice, stale evidence rejected');
