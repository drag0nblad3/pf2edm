import assert from 'node:assert/strict';
import { projectReviewedGrantInventory, type ReviewedGrantDocument, type ReviewedGrantEdge, type ReviewedGrantTarget } from '../src/lib/rules/core/reviewedGrantInventory';
import type { StampedRuntimeSource } from '../src/lib/rules/core/reviewedRollProjection';
import type { RuntimeContext } from '../src/lib/rules/core/runtimeOwnership';
import type { AcquiredChoice } from '../src/lib/rules/integration/reviewedChoiceSelections';

const owner='hero', revision='pinned-archive', fingerprint='a'.repeat(64), rawFingerprint='b'.repeat(64);
const target=(id:string):ReviewedGrantTarget=>({documentId:id,fingerprint,identity:'exact-id',referenceId:'uuid:'+id});
const edge=(id:string,index:number,to:ReviewedGrantEdge['target'],preselectChoices?:ReviewedGrantEdge['preselectChoices'],minLevel=1):ReviewedGrantEdge=>({
 occurrenceId:id+'/rule:'+index,rawFingerprint,minLevel,lifecycle:'derived-cascade-no-duplicates',target:to,...(preselectChoices?{preselectChoices}:{})
});
const document=(id:string,edges:ReviewedGrantDocument['edges']=[],choices:ReviewedGrantDocument['choices']=[]):ReviewedGrantDocument=>({
 source:{id,name:id,kind:'feat',origin:'fixture'},revision,fingerprint,reviewId:'review:'+id,inventoryComplete:true,edges,choices
});
const root=(id:string,instanceId=id):StampedRuntimeSource=>({acquisition:{ownerId:owner,instanceId,documentId:id,kind:'intrinsic',activation:'active'},revision,fingerprint});
const choice={occurrenceId:'child/rule:0',rawFingerprint,flag:'specialty',alternatives:[{value:'a',target:target('leaf-a')},{value:'b',target:target('leaf-b')}]};
const child=document('child',[edge('child',1,{choiceOccurrenceId:choice.occurrenceId})],[choice]);
const a=document('root-a',[edge('root-a',0,target('child'),[{flag:'specialty',value:'a'}],2)]);
const b=document('root-b',[edge('root-b',0,target('child'),[{flag:'specialty',value:'a'}])]);
const disagree=document('root-b',[edge('root-b',0,target('child'),[{flag:'specialty',value:'b'}])]);
const leaves=[document('leaf-a'),document('leaf-b')];
const run=(level:number,roots:readonly StampedRuntimeSource[],catalog:readonly ReviewedGrantDocument[],choices:readonly AcquiredChoice[]=[],scope?:RuntimeContext)=>projectReviewedGrantInventory(owner,level,roots,choices,catalog,scope);
const ids=(r:ReturnType<typeof run>)=>r.grants.map(g=>g.acquisition.documentId);
const catalog=[a,b,child,...leaves];
const result=run(2,[root('root-a'),root('root-b')],catalog);
assert.deepEqual(result.issues,[]);
assert.deepEqual(ids(result),['child','leaf-a']);
assert.equal(result.grants[0].paths.length,2);
assert.deepEqual(result.grants[0].choiceSelections,[{flag:'specialty',occurrenceId:choice.occurrenceId,rawFingerprint,value:'a'}]);
const one=run(1,[root('root-a'),root('root-b')],catalog);
assert.deepEqual(one.issues,[]);
assert.deepEqual(ids(one),['child','leaf-a']);
assert.equal(one.grants[0].paths.length,1);
assert.equal(one.grants[0].acquisition.instanceId,result.grants[0].acquisition.instanceId);
assert.deepEqual(ids(run(1,[root('root-a')],catalog)),[]);
const changed=run(2,[root('root-b')],[a,disagree,child,...leaves]);
assert.deepEqual(ids(changed),['child','leaf-b']);
const conflict=run(2,[root('root-a'),root('root-b')],[a,disagree,child,...leaves]);
assert.deepEqual(conflict.grants,[]);
assert.ok(conflict.issues.some(i=>i.code==='conflicting-grant-preselection'));
for(const pre of [undefined, [{flag:'unknown',value:'a'}], [{flag:'specialty',value:'invalid'}], [{flag:'specialty',value:'a'},{flag:'specialty',value:'a'}]] as const){
 const bad=run(2,[root('root-a')],[document('root-a',[edge('root-a',0,target('child'),pre)]),child,...leaves]);
 assert.deepEqual(bad.grants,[]);
 assert.ok(bad.issues.length>0);
}
// Same nested choice reached along two paths must not depend on traversal order.
const middle=document('middle',[edge('middle',0,target('child'),[{flag:'specialty',value:'b'}])]);
const fork=document('root-a',[edge('root-a',0,target('child'),[{flag:'specialty',value:'a'}]),edge('root-a',1,target('middle'))]);
const forkResult=run(2,[root('root-a')],[fork,middle,child,...leaves]);
assert.deepEqual(forkResult.grants,[]);
assert.ok(forkResult.issues.some(i=>i.code==='conflicting-grant-preselection'));
// A nested selection never accepts an independent root's saved hint.
const forged:AcquiredChoice={ownerId:owner,acquisitionId:'root-a',documentId:'child',occurrenceId:choice.occurrenceId,rawFingerprint,value:'b'};
assert.ok(run(2,[root('root-a')],catalog,[forged]).issues.length);
console.log('Foundry acquisition preselection regression passed');

// Reviewed conditional grants are recomputed from the current authoritative level.
const conditional=document('conditional',[{...edge('conditional',0,target('leaf-a')),predicate:{numeric:{operator:'gte',left:{fact:'self:level'},right:{constant:3}}}}]);
const conditionalCatalog=[conditional,...leaves];
const conditionalRoots=[root('conditional')];
assert.deepEqual(ids(run(2,conditionalRoots,conditionalCatalog)),[]);
const level3=run(3,conditionalRoots,conditionalCatalog);
assert.deepEqual(level3.issues,[]);
assert.deepEqual(ids(level3),['leaf-a']);
assert.deepEqual(ids(run(2,conditionalRoots,conditionalCatalog)),[]);
assert.equal(run(3,conditionalRoots,conditionalCatalog).grants[0].acquisition.instanceId,level3.grants[0].acquisition.instanceId);
// Unknown under negation is not false: no activation until the native snapshot certifies the option.
const conditionalOption=document('conditional',[{...edge('conditional',0,target('leaf-a')),predicate:{not:{option:'self:feature:chosen'}}}]);
const optionCatalog=[conditionalOption,...leaves];
const unknown=run(3,conditionalRoots,optionCatalog);
assert.deepEqual(unknown.grants,[]);
assert.ok(unknown.issues.some(i=>i.code==='unknown-grant-predicate'));
const scope:RuntimeContext={context:{actorId:owner,targetIds:[],source:conditional.source,actionId:'acquisition',traits:{},options:[],facts:{'self:level':3}},selectors:[],knownOptions:['self:feature:chosen'],completeTraits:[]};
assert.deepEqual(ids(run(3,conditionalRoots,optionCatalog,[],scope)),['leaf-a']);
const chosen={...scope,context:{...scope.context,options:['self:feature:chosen']}};
assert.deepEqual(ids(run(3,conditionalRoots,optionCatalog,[],chosen)),[]);
assert.ok(run(2,conditionalRoots,optionCatalog,[],scope).issues.some(i=>i.code==='invalid-grant-context'));
assert.ok(run(3,conditionalRoots,optionCatalog,[],{...scope,context:{...scope.context,actorId:'another'}}).issues.some(i=>i.code==='invalid-grant-context'));
assert.ok(run(3,conditionalRoots,optionCatalog,[],{...scope,context:{...scope.context,targetIds:['another']}}).issues.some(i=>i.code==='invalid-grant-context'));
// A preselected alternative is still subject to its own reviewed predicate.
const restrictedChild=document('child',child.edges,[{...choice,alternatives:[{...choice.alternatives[0],predicate:{numeric:{operator:'gte',left:{fact:'self:level'},right:{constant:3}}}},choice.alternatives[1]]}]);
const restrictedCatalog=[a,restrictedChild,...leaves];
const invalidChoice=run(2,[root('root-a')],restrictedCatalog);
assert.deepEqual(invalidChoice.grants,[]);
assert.ok(invalidChoice.issues.some(i=>i.code==='ineligible-grant-choice'));
assert.deepEqual(ids(run(3,[root('root-a')],restrictedCatalog)),['child','leaf-a']);
console.log('Conditional acquisition and eligibility regressions passed');
