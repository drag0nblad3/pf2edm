import assert from 'node:assert/strict';
import type {Combatant,ImportedFeat} from '../src/types/pf2e';
import type {Json} from '../src/lib/rules/core/contracts';
import {PrimitiveNativeRegistry,type PrimitiveActionReview} from '../src/lib/rules/core/primitiveNativeBinding';
import {nativePrimitiveSave,type NativeSaveReview} from '../src/lib/rules/integration/nativePrimitiveSave';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import {ActionResolver} from '../src/lib/rules/core/actionResolver';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
import {initial} from './rules-primitive-healing.cases';

// The save leaves of Fling Magic (Reflex, basic) and Captivating Charm
// (Will, nonbasic), not complete action reviews. Their source-specific
// requirements, spark/implement and outcome effects still need binding.
const rules=new RuleRegistry(),native=new PrimitiveNativeRegistry<Combatant[],NativeSaveReview>();
const classSave=nativePrimitiveSave(id=>rules.action(id),(_state,origin,recipient,source)=>origin.id==='caster'&&recipient.id==='target'&&origin.feats?.some(f=>f.publishedFeatSourceId===source.id)?{ordinaryRollAuthorized:true,dc:origin.classDC!}:undefined);
native.register('check.save',classSave);
const profiles=[
 {id:'actions:04VQuQih77pxX06q',name:'Fling Magic',stat:'reflex',basic:true,traits:['manipulate','magical'],damaging:true},
 {id:'actions:jTfJzj1yfmPLsxmj',name:'Captivating Charm',stat:'will',basic:false,traits:['concentrate','emotion','mental','visual'],damaging:false},
 {id:'fixture:incapacitation',name:'Nonspell incapacitation fixture',stat:'will',basic:false,traits:['incapacitation'],damaging:false},
];
const actions=profiles.map(p=>{
 const steps:Json=[{primitive:'check.roll',input:{kind:'save',actor:'recipient',statistic:p.stat,basic:p.basic,dcBinding:'class-dc'}}];
 const candidate={sourceId:p.id,sourceFingerprint:'b'.repeat(64),steps};
 const review:PrimitiveActionReview={...candidate,fullActionReview:'approved',action:{id:p.id,source:{id:p.id,kind:'class',name:p.name},traits:{action:p.traits.map(id=>({id}))},target:{kind:'single',min:1,max:1},costs:[]}};
 assert.deepEqual(compilePrimitiveSteps(steps,{namespace:p.id}).operations[0].data.dc,{kind:'class-dc'});
 assert.equal(native.bind(candidate,review,{normalSpellSave:true,castRank:1}).ok,false);
 const bound=native.bind(candidate,review,{normalClassSave:true,damaging:p.damaging});
 assert.ok(bound.ok,JSON.stringify(bound));rules.registerAction(bound.definition);
 return bound.definition;
});
const mutate=(s:Readonly<Combatant[]>)=>[...s];
const resolver=new ActionResolver(rules,{...native.effects.ports(mutate),mutate,context:(_state,d,r)=>({actorId:r.actorId,actionId:d.id,source:d.source,targetIds:r.targetIds,traits:d.traits,facts:{},options:[]}),validate:()=>[],pay:()=>[],onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),resolve:()=>{throw Error('Expected native save');}});
const snapshot={...initial,state:initial.state.map(a=>({...a,level:a.id==='target'?5:3,classDC:18,saves:{fortitude:5,reflex:5,will:5},feats:a.id==='caster'?profiles.map((p):ImportedFeat=>({id:p.id,publishedFeatSourceId:p.id,name:p.name,category:'Feature',level:1,summary:'Save-leaf fixture',ruleStatus:'resolved'})):[],weapons:[],traits:[]}))};
for(const action of actions){
 const req={id:action.id+':tx',actorId:'caster',actionId:action.id,targetIds:['target']};
 const result=resolver.execute(snapshot,req,0,{next:()=>0.475});
 assert.equal(result.status,'completed',JSON.stringify(result));
 if(result.status!=='completed')throw Error('Expected native check');
 const event=result.receipt.events.find(e=>e.type==='check.degree');
 assert.equal(event?.data.dc,18);
 assert.equal(event?.data.statistic,profiles.find(p=>p.id===action.id)!.stat);
 assert.equal(event?.data.degree,action.id==='fixture:incapacitation'?'success':'failure');
 const unowned={...snapshot,state:snapshot.state.map(a=>a.id==='caster'?{...a,feats:[]}:a)};
 assert.equal(resolver.execute(unowned,req,0,{next:()=>{throw Error('Unowned save drew a die');}}).status,'rejected');
}
console.log('Shared class DC check leaves use the native save registry and nonspell incapacitation');
