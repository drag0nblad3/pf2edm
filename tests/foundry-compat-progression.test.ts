import assert from 'node:assert/strict';
import type { RuleSource } from '../src/lib/rules/core/contracts';
import type { ReviewedGrantDocument, ReviewedGrantTarget } from '../src/lib/rules/core/reviewedGrantInventory';
import type { StampedRuntimeSource } from '../src/lib/rules/core/reviewedRollProjection';
import { projectReviewedGrantInventory } from '../src/lib/rules/core/reviewedGrantInventory';
import { diffReviewedGrantInventories } from '../src/lib/rules/core/reviewedGrantTransitions';
import { bindReviewedProgressionEdges,attachReviewedProgression,type ProgressionReviewPacket,type ReviewedProgressionApproval } from '../src/lib/rules/integration/reviewedProgressionGrants';
import { classSourceFacts,characterSourceRevision } from '../src/lib/characterSourceFacts';

// Actual pinned Fighter schedule keys, levels and UUIDs, independently
// read from existing source facts. Target IDs and fingerprints are
// synthetic: this proves schedule/ownership semantics, not content RAW.
const source:RuleSource={id:'classes:8zn3cD6GSmoo1LW4',kind:'class',name:'Fighter',origin:'fixture'};
const native=classSourceFacts(source.name,source.id)!;
const fingerprint='a'.repeat(64),rawFingerprint='b'.repeat(64),revision=characterSourceRevision,owner='owner';
const packet:ProgressionReviewPacket={id:source.id,revision,fingerprint,kind:'class',status:'progression-shape-review',inventoryComplete:false,issues:[],
 progression:native.grants.map((g,i)=>{
  const referenceId=source.id+'/progression:'+g.key;
  const target:ReviewedGrantTarget={documentId:'class-features:Fixture'+i,fingerprint,referenceId,identity:'upstream-compiled-name'};
  return {referenceId,sourcePath:['system','items',g.key],rawFingerprint,raw:{uuid:g.uuid,level:g.level,name:g.name},level:g.level,target,status:'progression-shape-review',issues:[]};
 })};
const approval:ReviewedProgressionApproval={documentId:source.id,revision,fingerprint,reviewId:'independent-fixture',
 rows:packet.progression.map(({referenceId,rawFingerprint,target,level,raw})=>({referenceId,rawFingerprint,target,level,raw:{...raw}}))};
const root:ReviewedGrantDocument={source,revision,fingerprint,reviewId:'complete-fixture',inventoryComplete:true,choices:[],edges:[]};
const bind=bindReviewedProgressionEdges(source,packet,approval);
assert.deepEqual(bind.issues,[]);assert.equal(bind.edges.length,native.grants.length);
assert.equal(bind.edges.find(e=>e.occurrenceId.endsWith(':lakjk'))?.minLevel,3);
assert.ok(bindReviewedProgressionEdges(source,{...packet,progression:packet.progression.slice(1)},{...approval,rows:approval.rows.slice(1)}).issues.length);
const wrongLevel={...packet,progression:packet.progression.map(r=>r.referenceId.endsWith(':lakjk')?{...r,level:1,raw:{...r.raw,level:1}}:r)};
const wrongApproval={...approval,rows:wrongLevel.progression.map(({referenceId,rawFingerprint,target,level,raw})=>({referenceId,rawFingerprint,target,level,raw:{...raw}}))};
assert.equal(bindReviewedProgressionEdges(source,wrongLevel,wrongApproval).issues[0].code,'stale-native-progression');
assert.ok(bindReviewedProgressionEdges(source,packet,{...approval,rows:approval.rows.map((r,i)=>i===0?{...r,rawFingerprint:'c'.repeat(64)}:r)}).issues.length);
assert.ok(bindReviewedProgressionEdges(source,packet,{...approval,rows:[]}).issues.length);
const changedRaw={...packet,progression:packet.progression.map((r,i)=>i===0?{...r,raw:{...r.raw,name:'Changed name'}}:r)};
assert.equal(bindReviewedProgressionEdges(source,changedRaw,approval).issues[0].code,'stale-progression-review');
const doc=attachReviewedProgression(root,packet,approval);assert.ok(doc.document);
assert.ok(attachReviewedProgression(doc.document,packet,approval).issues.length);
const catalog=[doc.document,...packet.progression.map(r=>({...root,source:{id:r.target.documentId,kind:'feat' as const,name:r.raw.name??r.target.documentId,origin:'fixture'}}))];
const stamp:StampedRuntimeSource={acquisition:{ownerId:owner,instanceId:'class-instance',documentId:source.id,kind:'intrinsic',activation:'active'},revision,fingerprint};
const project=(level:number,docs=catalog)=>projectReviewedGrantInventory(owner,level,[stamp],[],docs);
const level1=project(1),level3=project(3);
assert.deepEqual(level1.issues,[]);assert.deepEqual(level3.issues,[]);
assert.equal(level1.grants.length,2);assert.equal(level3.grants.length,3);
const bravery=level3.grants.find(g=>g.paths.some(p=>p.occurrences.includes(source.id+'/progression:lakjk')))!;
assert.ok(bravery);assert.deepEqual(bravery.paths[0].documents,[source.id,bravery.acquisition.documentId]);
const down=diffReviewedGrantInventories(owner,level3,level1);
assert.deepEqual(down.issues,[]);assert.deepEqual(down.deactivated.map(g=>g.acquisition.documentId),[bravery.acquisition.documentId]);
assert.equal(down.retained.length,2);
for(const edge of [
 {...bind.edges[0],sourcePath:undefined},
 {...bind.edges[0],sourcePath:['system','wrong','x'] as unknown as typeof bind.edges[0]['sourcePath']},
 {...bind.edges[0],target:{...packet.progression[0].target,referenceId:'wrong'}}
]){
 const invalid={...doc.document,edges:[edge,...bind.edges.slice(1)]};
 assert.ok(project(1,[invalid,...catalog.slice(1)]).issues.length);
}
console.log('Reviewed progression: pinned native schedule, distinct path, independent row approval and level transitions');
