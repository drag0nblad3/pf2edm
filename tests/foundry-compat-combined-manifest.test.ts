import assert from 'node:assert/strict';
import type { RuleSource } from '../src/lib/rules/core/contracts';
import type { ReviewedGrantTarget,ReviewedGrantEdge } from '../src/lib/rules/core/reviewedGrantInventory';
import { projectReviewedGrantInventory } from '../src/lib/rules/core/reviewedGrantInventory';
import { assembleReviewedAcquisitionManifest,assembleReviewedGrantManifest,type CompilerGrantHandoff,type CompilerProgressionRootHandoff,type GrantDraft,type ReviewedGrantManifestApproval } from '../src/lib/rules/integration/reviewedGrantManifest';
import { type ProgressionReviewPacket,type ReviewedProgressionApproval } from '../src/lib/rules/integration/reviewedProgressionGrants';
import { classSourceFacts,characterSourceRevision as revision } from '../src/lib/characterSourceFacts';
const fingerprint='a'.repeat(64),rawFingerprint='b'.repeat(64),owner='owner';
const requirements=['complete-root-inventory','grant-lifecycle-and-level','source-prose','choice-decision','ownership','native-overlap','dependency-root-review'];
const combinedRequirements=[...requirements,'independent-progression-schedule-approval','combined-grant-root-and-target-review'];
const root='classes:8zn3cD6GSmoo1LW4';
const origin='foundryvtt/pf2e@'+revision+':fixture.json';
const literalDraft:GrantDraft={source:{id:root,name:'Fighter',kind:'class',origin},revision,fingerprint,choices:[],edges:[]};
const native=classSourceFacts('Fighter',root)!;
const progressionPacket:ProgressionReviewPacket={id:root,revision,fingerprint,kind:'class',status:'progression-shape-review',inventoryComplete:false,issues:[],
 progression:native.grants.map((g,i)=>{
  const referenceId=root+'/progression:'+g.key;
  const target:ReviewedGrantTarget={documentId:'class-features:Fixture'+i,fingerprint,referenceId,identity:'upstream-compiled-name'};
  return {referenceId,sourcePath:['system','items',g.key],rawFingerprint,raw:{uuid:g.uuid,level:g.level,name:g.name},level:g.level,target,status:'progression-shape-review',issues:[]};
 })};
const structuredEdges:ReviewedGrantEdge[]=progressionPacket.progression.map(r=>({occurrenceId:r.referenceId,sourcePath:r.sourcePath,rawFingerprint:r.rawFingerprint,minLevel:r.level,lifecycle:'derived-cascade-no-duplicates',target:r.target}));
const packet:CompilerProgressionRootHandoff={status:'native-progression-root-shape-review',literalDraft,progressionPacket,structuredEdges,
 inventoryComplete:false,reviewRequired:combinedRequirements,siblingIds:[],otherDependencyIds:structuredEdges.map(e=>e.occurrenceId)};
const approval:ReviewedGrantManifestApproval={documentId:root,revision,fingerprint,reviewId:'independent-root-fixture',
 expectedDraft:{...literalDraft,edges:[...structuredEdges].sort((a,b)=>a.occurrenceId.localeCompare(b.occurrenceId))},
 reviewedSiblingIds:[],reviewedDependencyIds:[...packet.otherDependencyIds],satisfiedRequirements:combinedRequirements,
 progressionApproval:{documentId:root,revision,fingerprint,reviewId:'independent-schedule-fixture',rows:progressionPacket.progression.map(r=>({referenceId:r.referenceId,rawFingerprint:r.rawFingerprint,target:{...r.target},level:r.level,raw:{...r.raw}}))}};
const terminal=(id:string):CompilerGrantHandoff=>({status:'native-grant-shape-review',draft:{source:{id,name:id,kind:'feat',origin},revision,fingerprint,choices:[],edges:[]},
 inventoryComplete:false,reviewRequired:requirements,siblingIds:[],otherDependencyIds:[]});
const terminalApproval=(h:CompilerGrantHandoff):ReviewedGrantManifestApproval=>({documentId:h.draft.source.id,revision,fingerprint,reviewId:'independent-terminal-fixture',
 expectedDraft:h.draft,reviewedSiblingIds:[],reviewedDependencyIds:[],satisfiedRequirements:requirements});
const terminals=progressionPacket.progression.map(r=>terminal(r.target.documentId));
const approvals=terminals.map(terminalApproval);
const run=(p:CompilerProgressionRootHandoff=packet,a:ReviewedGrantManifestApproval=approval)=>assembleReviewedAcquisitionManifest([p,...terminals],[a,...approvals]);
const good=run();assert.deepEqual(good.issues,[]);assert.equal(good.catalog.length,terminals.length+1);
assert.equal(good.catalog.find(d=>d.source.id===root)?.edges.length,native.grants.length);
assert.ok(assembleReviewedGrantManifest([packet as unknown as CompilerGrantHandoff,...terminals],[approval,...approvals]).issues.length);
assert.ok(run(packet,{...approval,progressionApproval:undefined}).issues.length);
assert.ok(run({...packet,structuredEdges:structuredEdges.slice(1)}).issues.some(i=>i.code==='incomplete-progression-manifest'));
assert.ok(run({...packet,structuredEdges:structuredEdges.map((e,i)=>i===0?{...e,minLevel:20}:e)}).issues.some(i=>i.code==='incomplete-progression-manifest'));
const omitted={...packet,otherDependencyIds:packet.otherDependencyIds.slice(1)};
assert.ok(run(omitted,{...approval,reviewedDependencyIds:omitted.otherDependencyIds}).issues.some(i=>i.code==='incomplete-progression-manifest'));
const extra={...packet,otherDependencyIds:[...packet.otherDependencyIds,root+'/progression:bogus']};
assert.ok(run(extra,{...approval,reviewedDependencyIds:extra.otherDependencyIds}).issues.some(i=>i.code==='incomplete-progression-manifest'));
assert.ok(run(packet,{...approval,expectedDraft:literalDraft}).issues.some(i=>i.code==='stale-grant-manifest-review'));
assert.ok(assembleReviewedAcquisitionManifest([packet,...terminals.slice(1)],[approval,...approvals.slice(1)]).issues.some(i=>i.code==='unclosed-grant-manifest'));
const stamp={acquisition:{ownerId:owner,instanceId:'class-instance',documentId:root,kind:'intrinsic' as const,activation:'active' as const},revision,fingerprint};
const first=projectReviewedGrantInventory(owner,1,[stamp],[],good.catalog),third=projectReviewedGrantInventory(owner,3,[stamp],[],good.catalog);
assert.deepEqual(first.issues,[]);assert.equal(first.grants.length,2);assert.deepEqual(third.issues,[]);assert.equal(third.grants.length,3);
assert.deepEqual(projectReviewedGrantInventory(owner,3,[],[],good.catalog).grants,[]);
assert.deepEqual(run({...packet,structuredEdges:[...structuredEdges].reverse()}).catalog,good.catalog);
console.log('Combined compiler progression manifest: exact native schedule, independent complete approval, closed targets and acquisition separation');
