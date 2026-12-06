import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import type {ActionDefinition,Json} from '../src/lib/rules/core/contracts';
import type {RuleSnapshot} from '../src/lib/rules/core/transactions';
import {ActionResolver} from '../src/lib/rules/core/actionResolver';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import {PrimitiveNativeRegistry,type PrimitiveActionReview} from '../src/lib/rules/core/primitiveNativeBinding';
import {nativePrimitivePredicate,type NativePredicateReview} from '../src/lib/rules/integration/nativePrimitivePredicate';
import {nativePrimitiveHealing,type NativeHealingReview} from '../src/lib/rules/integration/nativePrimitiveHealing';
import {translateProse} from '../scripts/primitive-prose-translation.mjs';
import {isJson} from '../src/lib/rules/core/predicates';

const rules=new RuleRegistry();
const predicate=nativePrimitivePredicate(id=>rules.action(id),(state,origin,recipient,actionId,source)=>{
 const actor=state.find(a=>a.id===recipient);
 if(!actor)return;
 // Explicit fixture facts, not inference from absence of a creature trait.
 const known=actor.id==='living'?true:actor.id==='undead'?false:undefined;
 const facts:Record<string,Json>={'composition:recipient-id':recipient,'composition:recipient-willing':true};
 if(known!==undefined)facts['composition:recipient-living']=known;
 return {context:{actorId:origin,targetIds:[recipient],actionId,source,traits:{},options:[],facts},selectors:[],knownOptions:[],completeTraits:[]};
});
const heal=nativePrimitiveHealing(id=>rules.action(id),(_s,o,t)=>o==='caster'&&['living','undead','unknown'].includes(t));
const registry=new PrimitiveNativeRegistry<Combatant[],NativePredicateReview&NativeHealingReview>();
registry.register('context.predicate',predicate);registry.register('vitality.healing',heal.contract);
const steps=translateProse('If the target is a willing living creature, you restore 2d6 Hit Points.',{resolveRef:()=>({status:'missing'}),getDocument:()=>undefined})[0]?.steps;
assert.ok(isJson(steps));
const source={id:'fixture-predicate',name:'Predicate fixture',kind:'spell' as const};
const action:Omit<ActionDefinition,'effects'|'automation'>={id:'predicate-heal',source,traits:{},target:{kind:'multi',min:1,max:2},costs:[]};
const review:PrimitiveActionReview={sourceId:source.id,sourceFingerprint:'a'.repeat(64),fullActionReview:'approved',steps,action,targetFanout:'independent'};
const candidate={sourceId:source.id,sourceFingerprint:review.sourceFingerprint,steps};
const authority={recipientPredicates:true as const,ordinaryHealing:true as const,magical:true,rollPolicy:'individual' as const};
const bound=registry.bind(candidate,review,authority);assert.ok(bound.ok,JSON.stringify(bound));rules.registerAction(bound.definition);
const actor=(id:string)=>({id,name:id,level:1,side:'pc',currentHp:5,maxHp:20,tempHp:0,conditions:[],defeated:false} as unknown as Combatant);
const initial:RuleSnapshot<Combatant[]>={revision:0,state:['caster','living','undead','unknown'].map(actor),receipts:[]};
const resolver=new ActionResolver(rules,{...registry.effects.ports(heal.mutate),mutate:heal.mutate,
 context:(_s,d,r)=>({actorId:r.actorId,actionId:d.id,source:d.source,targetIds:r.targetIds,traits:{},facts:{},options:[]}),
 validate:()=>[],pay:()=>[],onStart:()=>({status:'continue',events:[],changes:[],trace:[]}),resolve:()=>{throw Error('Expected native predicate registry');}});
const req={id:'predicate-tx',actionId:action.id,actorId:'caster',targetIds:['living','undead']};
let draws=0;
const result=resolver.execute(initial,req,0,{next:()=>{draws++;return .5;}});
assert.equal(result.status,'completed',JSON.stringify(result));
if(result.status!=='completed')throw Error('Missing predicate result');
assert.equal(draws,2);assert.deepEqual(result.snapshot.state.map(a=>a.currentHp),[5,13,5,5]);
assert.deepEqual(result.receipt.events.filter(e=>e.type==='effect.outcome'&&e.data.effectId===bound.definition.effects[0].id).map(e=>[e.targetIds[0],e.data.outcome]),[['living','match'],['undead','no-match']]);
const noRoll={next:()=>{throw Error('Unexpected die');}};
assert.equal(resolver.execute(result.snapshot,req,0,noRoll).status,'replayed');
assert.equal(resolver.execute(initial,{...req,id:'unknown',targetIds:['unknown']},0,noRoll).status,'rejected');
// Unknown is not false under negation. Both branches share native healing.
const inverted=[{primitive:'composition.branch',input:{when:{not:{recipient:{trait:'living'}}},then:[{primitive:'vitality.healing',input:{recipient:'recipient',formula:'3'}}]}}];
assert.ok(isJson(inverted));
const invReview:PrimitiveActionReview={...review,steps:inverted,action:{...action,id:'predicate-inverse'}};
const inv=registry.bind({...candidate,steps:inverted},invReview,authority);assert.ok(inv.ok,JSON.stringify(inv));rules.registerAction(inv.definition);
const invReq={...req,id:'inverse',actionId:invReview.action.id};
assert.deepEqual(resolver.execute(initial,invReq,0,noRoll).snapshot.state.map(a=>a.currentHp),[5,5,8,5]);
assert.equal(resolver.execute(initial,{...invReq,id:'unknown-inverse',targetIds:['unknown']},0,noRoll).status,'rejected');
console.log('Translated recipient predicates use native authoritative facts, per-target outcomes, zero predicate dice and fail-closed unknowns');
