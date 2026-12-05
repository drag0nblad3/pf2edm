import assert from 'node:assert/strict';
import { projectReviewedGrantInventory, type ReviewedGrantDocument, type ReviewedGrantEdge, type ReviewedGrantTarget } from '../src/lib/rules/core/reviewedGrantInventory';
import type { StampedRuntimeSource } from '../src/lib/rules/core/reviewedRollProjection';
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
const run=(level:number,roots:readonly StampedRuntimeSource[],catalog:readonly ReviewedGrantDocument[],choices:readonly AcquiredChoice[]=[])=>projectReviewedGrantInventory(owner,level,roots,choices,catalog);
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
