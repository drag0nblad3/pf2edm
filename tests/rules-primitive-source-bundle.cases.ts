import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import type {ActionDefinition,Json,RuleSource} from '../src/lib/rules/core/contracts';
import {PrimitiveNativeRegistry,type PrimitiveActionReview} from '../src/lib/rules/core/primitiveNativeBinding';
import {bindReviewedSourceBundle,registerBoundSourceActions,type ReviewedSourceBundle,type SourceBundleCandidate} from '../src/lib/rules/core/primitiveSourceBundle';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import {nativePrimitiveHealing,type NativeHealingReview} from '../src/lib/rules/integration/nativePrimitiveHealing';
import {projectReviewedRoll,type ReviewedStandaloneRoot} from '../src/lib/rules/core/reviewedRollProjection';
import {ActionResolver} from '../src/lib/rules/core/actionResolver';
import type {RuleSnapshot} from '../src/lib/rules/core/transactions';
const rules=new RuleRegistry(),source:RuleSource={id:'feats:bundle',name:'Fixture multi-role feat',kind:'feat',origin:'fixture@pinned:bundle'};
const revision='pinned',fingerprint='a'.repeat(64);
const native=nativePrimitiveHealing(id=>rules.action(id),(_s,o,t)=>o==='hero'&&t==='target');
const registry=new PrimitiveNativeRegistry<Combatant[],NativeHealingReview>();
registry.register('vitality.healing',native.contract);
const authority:NativeHealingReview={ordinaryHealing:true,magical:false,rollPolicy:'individual'};
const action=(id:string,amount:string):PrimitiveActionReview=>{
 const steps:Json=[{primitive:'vitality.healing',input:{recipient:'recipient',formula:amount}}];
 const definition:Omit<ActionDefinition,'effects'|'automation'>={id,source,traits:{},costs:[],target:{kind:'single',min:1,max:1}};
 return {sourceId:source.id,sourceFingerprint:fingerprint,fullActionReview:'approved',action:definition,steps};
};
const one=action('bundle:one','2'),two=action('bundle:two','3');
const ruleId=source.id+'/rule:0',rawFingerprint='b'.repeat(64);
const passive:ReviewedStandaloneRoot={source,revision,fingerprint,reviewId:'passive-review',inventory:[{id:ruleId,rawFingerprint}],rows:[
 {id:ruleId,rawFingerprint,disposition:'disjoint',evidence:'native owner reviewed',handoffs:[{status:'native-shape-review',occurrence:{source,revision,path:'system.rules.0'},modifier:{id:ruleId,source,selector:'stealth',type:'status',value:2},reviewRequired:['fixture']}]}]};
const evidenceIds=['span:one','span:two','span:passive',ruleId,'span:lore','span:old-native'];
const candidate:SourceBundleCandidate={source,revision,fingerprint,evidenceIds,actions:[{entryId:'one',steps:one.steps},{entryId:'two',steps:two.steps}]};
const review:ReviewedSourceBundle={source,revision,fingerprint,evidenceIds,inventoryComplete:true,reviewId:'bundle-review',entries:[
 {id:'one',role:'action',evidenceIds:['span:one'],evidence:'reviewed',review:one},
 {id:'two',role:'action',evidenceIds:['span:two'],evidence:'reviewed',review:two},
 {id:'passive',role:'passive',evidenceIds:['span:passive',ruleId],evidence:'prose corroborates same modifier',root:passive},
 {id:'lore',role:'nonmechanical',evidenceIds:['span:lore'],evidence:'description'},
 {id:'old',role:'native-owned',evidenceIds:['span:old-native'],evidence:'already owned native behavior'}
]};
const bind=(c:SourceBundleCandidate=candidate,r:ReviewedSourceBundle=review)=>bindReviewedSourceBundle(c,r,registry,()=>authority);
const bundle=bind();assert.ok(bundle.ok,JSON.stringify(bundle));
assert.equal(bundle.actions.length,2);assert.equal(bundle.passiveRoots.length,1);
assert.equal(rules.action(one.action.id),undefined);
registerBoundSourceActions(bundle,rules);
assert.equal(rules.action(one.action.id)?.effects.length,1);
assert.equal(rules.action(two.action.id)?.effects.length,1);
const actor=(id:string)=>({id,name:id,side:'pc',level:1,currentHp:5,maxHp:20,tempHp:0,conditions:[],defeated:false} as unknown as Combatant);
const initial:RuleSnapshot<Combatant[]>={revision:0,state:[actor('hero'),actor('target')],receipts:[]};
const resolver=new ActionResolver(rules,{...registry.effects.ports(native.mutate),mutate:native.mutate,context:(_s,d,r)=>({actorId:r.actorId,actionId:d.id,source:d.source,targetIds:r.targetIds,traits:{},facts:{},options:[]}),validate:()=>[],pay:()=>[],onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),resolve:()=>{throw Error('Expected native action');}});
for(const [id,hp] of [['bundle:one',7],['bundle:two',8]] as const){
 const result=resolver.execute(initial,{id:'tx:'+id,actionId:id,actorId:'hero',targetIds:['target']},0,{next:()=>{throw Error('Unexpected die');}});
 assert.equal(result.status,'completed',JSON.stringify(result));assert.equal(result.snapshot.state[1].currentHp,hp);
}
const scope={context:{actorId:'hero',targetIds:[],actionId:'skill',source,traits:{},options:[],facts:{},roll:{id:'roll',kind:'skill' as const,selector:'stealth',subjectId:'hero'}},selectors:['stealth'],knownOptions:[],completeTraits:[]};
const acquired={revision,fingerprint,acquisition:{ownerId:'hero',instanceId:'acquisition',documentId:source.id,kind:'intrinsic' as const,activation:'active' as const}};
const projection=projectReviewedRoll(scope,[acquired],bundle.passiveRoots,[],[]);
assert.deepEqual(projection.projection.issues,[]);assert.equal(projection.projection.candidates[0].value,2);
assert.equal(projectReviewedRoll(scope,[],bundle.passiveRoots,[],[]).projection.candidates.length,0);
assert.equal(bind({...candidate,fingerprint:'c'.repeat(64)}).ok,false);
assert.equal(bind({...candidate,actions:candidate.actions.slice(0,1)}).ok,false);
assert.equal(bind(candidate,{...review,entries:review.entries.slice(0,-1)}).ok,false);
assert.equal(bind(candidate,{...review,entries:[...review.entries,{id:'duplicate-evidence',role:'native-owned',evidence:'duplicate',evidenceIds:[ruleId]}]}).ok,false);
assert.equal(bind(candidate,{...review,entries:review.entries.map(e=>e.role==='passive'?{...e,root:{...passive,fingerprint:'c'.repeat(64)}}:e)}).ok,false);
const empty=new RuleRegistry();empty.registerAction(bundle.actions[1]);
assert.throws(()=>registerBoundSourceActions(bundle,empty),/Duplicate action/);
assert.equal(empty.action(one.action.id),undefined);
console.log('One reviewed source binds multiple native actions and separate acquired passive root; exact evidence partition and atomic registration');

import './rules-primitive-source-acquisition.cases';
