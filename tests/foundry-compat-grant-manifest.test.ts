import assert from 'node:assert/strict';
import type { ReviewedGrantTarget } from '../src/lib/rules/core/reviewedGrantInventory';
import { projectReviewedGrantInventory } from '../src/lib/rules/core/reviewedGrantInventory';
import { assembleReviewedGrantManifest,type CompilerGrantHandoff,type GrantDraft,type ReviewedGrantManifestApproval } from '../src/lib/rules/integration/reviewedGrantManifest';
import { characterSourceRevision as revision } from '../src/lib/characterSourceFacts';
const fingerprint='a'.repeat(64),rawFingerprint='b'.repeat(64),root='feats:FixtureRoot',child='feats:FixtureChild',owner='owner';
const requirements=['complete-root-inventory','grant-lifecycle-and-level','source-prose','choice-decision','ownership','native-overlap','dependency-root-review'];
const target:ReviewedGrantTarget={documentId:child,fingerprint,referenceId:root+'/rule:1/ref:["uuid"]',identity:'exact-id'};
const draft=(id:string):GrantDraft=>({source:{id,name:id,kind:'feat',origin:'foundryvtt/pf2e@'+revision+':fixture.json'},revision,fingerprint,choices:[],
 edges:id===root?[{occurrenceId:root+'/rule:1',rawFingerprint,minLevel:2,lifecycle:'derived-cascade-no-duplicates',target}]:[]});
const packet=(id:string):CompilerGrantHandoff=>({status:'native-grant-shape-review',draft:draft(id),inventoryComplete:false,reviewRequired:requirements,
 siblingIds:id===root?[root+'/rule:0']:[],otherDependencyIds:[]});
const review=(h:CompilerGrantHandoff):ReviewedGrantManifestApproval=>({documentId:h.draft.source.id,revision,fingerprint,reviewId:'independent-fixture',
 expectedDraft:JSON.parse(JSON.stringify(h.draft)),reviewedSiblingIds:[...h.siblingIds],reviewedDependencyIds:[...h.otherDependencyIds],satisfiedRequirements:[...requirements]});
const handoffs=[packet(root),packet(child)],approvals=handoffs.map(review);
const bound=assembleReviewedGrantManifest(handoffs,approvals);
assert.deepEqual(bound.issues,[]);assert.equal(bound.catalog.length,2);
assert.ok(bound.catalog.every(d=>d.inventoryComplete&&d.reviewId==='independent-fixture'));
assert.deepEqual(assembleReviewedGrantManifest([...handoffs].reverse(),[...approvals].reverse()),bound);
assert.ok(assembleReviewedGrantManifest(handoffs,[]).issues.length);
assert.ok(assembleReviewedGrantManifest([handoffs[0]],[approvals[0]]).issues.some(i=>i.code==='unclosed-grant-manifest'));
assert.ok(assembleReviewedGrantManifest(handoffs,[{...approvals[0],reviewedSiblingIds:[]},approvals[1]]).issues.length);
assert.ok(assembleReviewedGrantManifest(handoffs,[{...approvals[0],satisfiedRequirements:requirements.slice(1)},approvals[1]]).issues.length);
assert.ok(assembleReviewedGrantManifest([{...handoffs[0],draft:{...handoffs[0].draft,edges:handoffs[0].draft.edges.map(e=>({...e,minLevel:1}))}},handoffs[1]],approvals).issues.length);
assert.ok(assembleReviewedGrantManifest([{...handoffs[0],draft:{...handoffs[0].draft,reviewId:'self-approved'} as GrantDraft},handoffs[1]],approvals).issues.length);
const wrongPath:CompilerGrantHandoff={...handoffs[0],draft:{...handoffs[0].draft,edges:handoffs[0].draft.edges.map(e=>({...e,target:{...target,referenceId:root+'/rule:0/ref:["uuid"]'}}))}};
assert.ok(assembleReviewedGrantManifest([wrongPath,handoffs[1]],[review(wrongPath),approvals[1]]).issues.some(i=>i.code==='invalid-grant-handoff-target'));
const mutable=JSON.parse(JSON.stringify(handoffs)) as CompilerGrantHandoff[];
const isolated=assembleReviewedGrantManifest(mutable,mutable.map(review));
(mutable[0].draft.edges[0] as {minLevel:number}).minLevel=1;
assert.equal(isolated.catalog.find(d=>d.source.id===root)?.edges[0].minLevel,2);
const roots=[{acquisition:{ownerId:owner,instanceId:'root-instance',documentId:root,kind:'intrinsic' as const,activation:'active' as const},revision,fingerprint}];
assert.deepEqual(projectReviewedGrantInventory(owner,1,roots,[],bound.catalog).grants,[]);
const eligible=projectReviewedGrantInventory(owner,2,roots,[],bound.catalog);
assert.deepEqual(eligible.issues,[]);assert.deepEqual(eligible.grants.map(g=>g.acquisition.documentId),[child]);
assert.deepEqual(projectReviewedGrantInventory(owner,2,[],[],bound.catalog).grants,[]);
console.log('Compiler handoff: independently reviewed exact normalized operations, closed catalog and native acquisition separation');
