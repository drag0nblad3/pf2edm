import {reviewFirstDedicationRequest,firstDedicationFixtureRequest} from '../scripts/foundry-dedication-history-review.mjs';
import {buildDerivedAcquisitionReview,acquisitionPolicyKind,buildDerivedAncestryAccessReview,ancestryAccessCandidates,builderAncestryRouteObservations,buildDerivedArchetypeRouteReview,buildDerivedDedicationPrerequisiteReview,dedicationPrerequisiteShape} from '../scripts/foundry-derived-acquisition-review.mjs';
import {buildItemConsumerReview,indexTagPredicateConsumers,tagOptionToken,describeDescriptionShape} from '../scripts/foundry-passive-item-consumer-review.mjs';
import {buildTraitMutationReview} from '../scripts/foundry-passive-trait-mutation-review.mjs';
import * as nativeTraitRegistry from '../src/lib/rules/traits/traitRegistry.ts';
import {buildItemSetReview,classifyLiteralItemSet,setMembershipFixture} from '../scripts/foundry-passive-item-set-review.mjs';
import {itemFixtureCases,itemCandidateIdsFromComposition,buildIsolatedItemPolicyReview} from '../scripts/foundry-passive-item-policy-review.mjs';
import {buildPassiveBatch} from '../scripts/build-passive-batch.mjs';
import {buildCompositionBatch} from '../scripts/build-passive-composition.mjs';
import {buildIsolatedDerivedPolicyReview,candidateIdsFromComposition,buildRankFloorCompositionReview,planRankFloorScenarios,buildDerivedPolicyFromComposition} from '../scripts/foundry-passive-derived-policy-review.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {projectCompactFeat} from '../scripts/foundry-compact-feat-projection.mjs';
import {buildFleetSourceReview} from '../scripts/foundry-fleet-source-review.mjs';
import {buildGeneralFeatSourceReview,comparePrinting} from '../scripts/foundry-general-feat-source-review.mjs';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {compileArchive} from '../scripts/foundry-unified-compiler.mjs';
import {buildStructuredClassReview,structuredProficiencyFields,tagGrantShape,classSuppressionReview} from '../scripts/foundry-structured-class-review.mjs';
import {buildSubclassResourceReview} from '../scripts/foundry-subclass-resource-review.mjs';
import {reviewOptionDependencies} from '../scripts/foundry-class-option-dependencies.mjs';
import {reviewConditionalGrants} from '../scripts/foundry-class-conditional-grants.mjs';
import {buildClassGrantGraph,literalClassGrantShape} from '../scripts/foundry-class-grant-graph.mjs';
import {buildClassFeatureHandoff} from '../scripts/foundry-class-feature-handoff.mjs';
test('pinned class feature handoff on actual licensed archive',()=>{
 const root=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
 const a=loadArchive(root);
 const r=compileArchive(a),h=buildClassFeatureHandoff(a,r);
 assert.equal(h.summary.classes,18);assert.equal(h.summary.levelViews,90);assert.equal(h.summary.drafts,29);
 assert.ok(h.summary.unreviewedEdges>0);
 assert.deepEqual([h.summary.runtimeBound,h.summary.executable,h.summary.verified],[0,0,0]);
 const cls=name=>h.classes.find(x=>x.name===name);
 const fighter=cls('Fighter').drafts.find(x=>x.operation.kind==='weapon-group-choice-floor');
 assert.equal(fighter.minLevel,5);assert.equal(fighter.operation.choice.count,1);
 assert.deepEqual(fighter.operation.floors.map(x=>x.rank),[3,2]);
 assert.ok(!cls('Fighter').levels[3].draftIds.includes(fighter.id));
 assert.ok(cls('Fighter').levels[4].draftIds.includes(fighter.id));
 assert.ok(cls('Summoner').drafts.some(x=>x.operation.requires?.includes('eidolon-acquisition-and-eligibility')));
 const font=cls('Cleric').drafts.find(x=>x.operation.pool==='divine-font');
 assert.deepEqual(font.operation.dailyCapacity,[{minLevel:1,count:4},{minLevel:5,count:5}]);
 assert.equal(font.operation.choice.alternatives.length,2);
 const school=cls('Wizard').drafts.find(x=>x.operation.pool==='wizard-curriculum');
 assert.ok(school.operation.requires.includes('selected-non-unified-school'));
 assert.ok(h.classes.every(c=>!c.inventoryComplete&&c.drafts.every(d=>!d.inventoryComplete)));
 assert.deepEqual(buildClassFeatureHandoff(a,r),h);
 const structured=buildStructuredClassReview(root,a,r);
 assert.equal(structured.summary.classes,29);
 assert.equal(structured.summary.structuredFeatures,31);
 assert.equal(structured.summary.structuredFields,58);
 assert.equal(structured.summary.supportedFields,57);
 assert.ok(structured.summary.shapeCompatibleChoices>=15);
 assert.ok(structured.summary.flagRoutes>=4);
 const ruffian=structured.structured.find(x=>x.source.id==='class-features:3KPZ7svIO6kmmEKH');
 assert.equal(ruffian.fields[0].slot,'medium');assert.equal(ruffian.directRoutes.length,0);
 const racket=structured.choiceRoutes.find(x=>x.shape.tag==='rogue-racket'&&x.shape.status==='tag-grant-shape-review');
 assert.ok(racket.candidates.some(c=>c.target.id===ruffian.source.id));
 assert.equal(racket.queryComplete,false);
 assert.ok(structured.flagRoutes.some(x=>x.target.target.id==='class-features:xxkszluN9icAiTO4'));
 assert.ok(structured.flagRoutes.some(x=>x.target.target.id==='class-features:sa7BWfnyCswAvBVa'));
 assert.ok(structured.flagRoutes.every(x=>!x.inventoryComplete));
 assert.equal(structured.suppression.summary.relationships,18);
 assert.equal(structured.suppression.summary.blockedSources,0);
 assert.ok(structured.suppression.records.every(x=>!x.inventoryComplete&&x.source.id.startsWith('class-features:')));
 assert.deepEqual([structured.suppression.summary.runtimeBound,structured.suppression.summary.executable,structured.suppression.summary.verified],[0,0,0]);
 const expectedSuppression=r.dependencies.filter(e=>e.kind==='suppressed-feature').map(e=>e.id).sort();
 assert.deepEqual(structured.suppression.records.flatMap(x=>x.relationships.map(y=>y.id)).sort(),expectedSuppression);
 assert.ok(structured.grantGraph.summary.seeds>0);
 assert.ok(structured.grantGraph.summary.externalTargets>0);
 assert.ok(structured.grantGraph.externalTargets.some(t=>t.id==='feats:jM72TjJ965jocBV8'));
 for(const t of structured.grantGraph.externalTargets){
  const d=r.documents.find(d=>d.id===t.id);
  assert.equal(t.fingerprint,d.sourceFingerprint);assert.equal(t.archiveFingerprint,d.archiveFingerprint);
  assert.deepEqual(t.sourceRuleIds,d.occurrenceIds);assert.deepEqual(t.dependencyIds,d.dependencyIds);
 }
 for(const n of structured.grantGraph.nodes)for(const e of n.boundaryEdges){
  assert.notEqual(e.target.type,'feat');assert.ok(n.issues.some(i=>i.code==='typed-external-grant-review-required'&&i.targetId===e.target.id));
 }
 assert.ok(structured.grantGraph.closures.every(c=>!c.inventoryComplete));
 assert.ok(structured.grantGraph.seeds.every(s=>structured.grantGraph.closures.some(c=>c.rootId===s.targetId)));
 assert.deepEqual([structured.grantGraph.summary.runtimeBound,structured.grantGraph.summary.executable,structured.grantGraph.summary.verified],[0,0,0]);
 for(const n of structured.grantGraph.nodes)for(const e of n.edges){
  const actual=r.dependencies.find(d=>d.id===e.id);
  assert.equal(actual.kind,'grant');assert.equal(actual.sourceId,n.source.id);assert.equal(actual.targetId,e.target.id);
 }
 assert.ok(structured.conditionalGrants.summary.sources>0);
 assert.deepEqual([structured.conditionalGrants.summary.runtimeBound,structured.conditionalGrants.summary.executable,structured.conditionalGrants.summary.verified],[0,0,0]);
 for(const record of structured.conditionalGrants.records){
  assert.equal(record.inventoryComplete,false);
  for(const edge of [...record.conditionalGrants.flatMap(x=>x.target?[x.target]:[]),...record.choices.flatMap(x=>x.alternatives.flatMap(a=>a.target?[a.target]:[]))]){
   const actual=r.dependencies.find(d=>d.id===edge.id);
   assert.equal(actual.sourceId,record.source.id);assert.equal(actual.targetId,edge.target.id);
  }
 }
 assert.ok(structured.optionDependencies.summary.consumers>0);
 assert.ok(structured.optionDependencies.summary.matchingProducers>0);
 assert.deepEqual([structured.optionDependencies.summary.runtimeBound,structured.optionDependencies.summary.executable,structured.optionDependencies.summary.verified],[0,0,0]);
 const producerMap=new Map(structured.optionDependencies.producers.map(p=>[p.occurrenceId,p]));
 for(const c of structured.optionDependencies.consumers)for(const requirement of c.requirements)for(const match of requirement.matches){
  assert.equal(producerMap.get(match.occurrenceId).option,requirement.option);
 }
 const passiveCompact=JSON.parse(fs.readFileSync(new URL('../src/data/compendium/feats.json',import.meta.url),'utf8'));
 const baseline=buildPassiveBatch(root,a,r,passiveCompact);
 const composition=buildCompositionBatch(root,a,r,passiveCompact,baseline);
 const itemSets=buildItemSetReview(a,r,composition);
 assert.ok(itemSets.summary.occurrences>0);
 assert.equal(itemSets.summary.runtimeBound,0);
 assert.equal(itemSets.summary.executable,0);
 assert.equal(itemSets.summary.verified,0);
 console.log('Item set source review '+JSON.stringify(itemSets.summary));
 const itemConsumers=buildItemConsumerReview(a,r,composition,itemSets);
 assert.equal(itemConsumers.summary.tagOccurrences,itemSets.summary.properties.find(p=>p.property==='other-tags').occurrences);
 assert.equal(itemConsumers.summary.descriptionOccurrences,composition.itemGaps.properties.find(p=>p.property==='description').uniqueOccurrences);
 assert.equal(itemConsumers.summary.mechanicallyInertApproved,0);
 assert.equal(itemConsumers.summary.runtimeBound,0);
 for(const tag of itemConsumers.tags)for(const link of tag.links)assert.equal(tagOptionToken(link.option).token,tag.token);
 console.log('Item consumer review '+JSON.stringify({summary:itemConsumers.summary,descriptionShapes:itemConsumers.descriptionShapes.map(({shape,uniqueOccurrences,uniqueRoots})=>({shape,uniqueOccurrences,uniqueRoots}))}));
 const traitMutations=buildTraitMutationReview(itemSets,nativeTraitRegistry);
 assert.equal(traitMutations.summary.traitOccurrences,itemSets.summary.properties.find(p=>p.property==='traits').occurrences);
 assert.ok(traitMutations.summary.recognizedOccurrences<=itemSets.summary.properties.find(p=>p.property==='traits').candidateOccurrences);
 assert.deepEqual([traitMutations.summary.runtimeBound,traitMutations.summary.executable,traitMutations.summary.verified],[0,0,0]);
 for(const cap of traitMutations.capabilityRequirements){
  const linked=traitMutations.records.filter(r=>r.capabilities.some(c=>c.id===cap.id&&c.scope===cap.scope&&c.owner===cap.owner&&c.transition===cap.transition));
  assert.deepEqual(cap.occurrenceIds,linked.map(r=>r.id).sort());
  assert.equal(cap.uniqueRoots,new Set(linked.flatMap(r=>r.rootIds)).size);
 }
 console.log('Native trait mutation review '+JSON.stringify({summary:traitMutations.summary,capabilities:traitMutations.capabilityRequirements.map(({id,scope,owner,transition,uniqueRoots})=>({id,scope,owner,transition,uniqueRoots}))}));
 const policy=buildDerivedPolicyFromComposition(a,r,composition);
 const acquisition=buildDerivedAcquisitionReview(root,a,r,passiveCompact,policy);
 const ancestryAccess=buildDerivedAncestryAccessReview(root,a,r,acquisition);
 const archetypeRoutes=buildDerivedArchetypeRouteReview(acquisition);
 const dedicationPrerequisites=buildDerivedDedicationPrerequisiteReview(root,a,r,passiveCompact,archetypeRoutes);
 let historyCandidates=0,historyRejected=0;
 for(const record of dedicationPrerequisites.records){
  const request=firstDedicationFixtureRequest(record),result=reviewFirstDedicationRequest(record,request);
  if(record.status==='bounded-prerequisite-fixture-review'){assert.equal(result.status,'first-dedication-history-fixture-candidate',record.name);historyCandidates++;}
  else {assert.equal(result.status,'blocked-history-review');historyRejected++;}
  assert.equal(result.readiness.runtimeBound,false);
 }
 console.log('First dedication historical evidence '+JSON.stringify({historyCandidates,historyRejected,authority:'fixture-only'}));
 assert.equal(dedicationPrerequisites.summary.inputRoots,archetypeRoutes.summary.inputRoots);
 assert.ok(dedicationPrerequisites.summary.boundedPrerequisiteRoots>0);
 assert.ok(dedicationPrerequisites.summary.unresolvedRoots>0);
 assert.ok(dedicationPrerequisites.records.every(x=>!x.readiness.runtimeBound&&!x.readiness.executable&&!x.readiness.verified));
 console.log('Derived dedication prerequisite evidence '+JSON.stringify({summary:dedicationPrerequisites.summary,records:dedicationPrerequisites.records.map(x=>({id:x.id,name:x.name,source:x.source,printing:x.printing,clauses:x.clauses,status:x.status}))}));
 assert.equal(archetypeRoutes.summary.inputRoots,acquisition.records.filter(x=>x.route==='archetype-slot-and-dedication').length);
 assert.equal(archetypeRoutes.summary.exactPrintingRoots,archetypeRoutes.summary.inputRoots);
 assert.ok(archetypeRoutes.records.every(x=>x.requires.includes('dedication-lock-and-acquisition-history')));
 // CI passes the path to a temporary fixture artifact to a native Bun test.
 if(process.env.DERIVED_ACQUISITION_REVIEW_OUT)fs.writeFileSync(process.env.DERIVED_ACQUISITION_REVIEW_OUT,JSON.stringify({acquisition,ancestryAccess,archetypeRoutes,dedicationPrerequisites,derivedPolicy:policy}),{flag:'wx'});
 console.log('Derived archetype route review '+JSON.stringify({summary:archetypeRoutes.summary,records:archetypeRoutes.records.map(x=>({id:x.id,name:x.name,level:x.level,dedication:x.dedication,skill:x.skill,prerequisites:x.prerequisites}))}));
 assert.equal(ancestryAccess.summary.inputRoots,acquisition.records.filter(x=>x.route==='ancestry-or-heritage-slot').length);
 assert.ok(ancestryAccess.summary.directAncestryDrafts>0);
 assert.ok(ancestryAccess.records.every(x=>!x.readiness.runtimeBound&&!x.readiness.executable&&!x.readiness.verified));
 const android=ancestryAccess.records.find(x=>x.id==='feats:1r514EjD9YrZJ5rk');
 assert.equal(android.direct.length,1);assert.equal(android.direct[0].source.name,'Android');
 console.log('Derived ancestry access review '+JSON.stringify({summary:ancestryAccess.summary,routes:ancestryAccess.records.map(x=>({id:x.id,name:x.name,status:x.status,direct:x.direct.map(a=>a.source.name),heritage:x.heritage.map(h=>h.source.name),unconfirmed:x.unconfirmed.map(a=>a.source.name)}))}));
 assert.equal(acquisition.summary.inputRoots,policy.summary.uniqueShadowDraftRoots);
 assert.ok(acquisition.records.every(x=>!x.readiness.runtimeBound&&!x.readiness.executable&&!x.readiness.verified));
 const diehardAcq=acquisition.records.find(x=>x.id==='feats:I0BhPWqYf1bbzEYg');
 assert.equal(diehardAcq.route,'ordinary-general-slot');
 assert.equal(diehardAcq.printing.ownMatch,true);
 assert.equal(diehardAcq.generalSlotDraft.documentId,diehardAcq.id);
 assert.equal(diehardAcq.generalSlotDraft.slotSchedules.length,29);
 assert.equal(Object.hasOwn(diehardAcq,'reviewId'),false);
 console.log('Derived acquisition review '+JSON.stringify({summary:acquisition.summary,generalDrafts:acquisition.records.filter(x=>x.generalSlotDraft).map(x=>({id:x.id,name:x.name,source:x.source,printing:x.printing}))}));
 assert.equal(policy.summary.inputRoots,composition.summary.additionalShapeCandidates);
 assert.ok(policy.summary.inputRoots>=39);
 assert.equal(policy.summary.runtimeBound,0);
 // Reuse the unified item review candidates on the merged archive; #160
 // item operations are not yet landed on this branch.
 const itemIds=new Set(r.itemReview.filter(e=>e.candidates.length).map(e=>e.id));
 const itemCandidates=itemCandidateIdsFromComposition(composition);
 assert.ok(itemCandidates.every(id=>itemIds.has(id)));
 const itemPolicy=buildIsolatedItemPolicyReview(a,r,itemCandidates);
 assert.equal(itemPolicy.summary.inputRoots,itemCandidates.length);
 assert.ok(itemPolicy.records.every(x=>!x.readiness.runtimeBound&&!x.readiness.executable&&!x.readiness.verified));
 console.log('Isolated item policy review '+JSON.stringify({summary:itemPolicy.summary,drafts:itemPolicy.records.filter(x=>x.status==='isolated-item-shadow-draft').map(x=>({id:x.id,name:x.name,property:x.fixtureHandoff.property,mode:x.fixtureHandoff.mode}))}));
 const derivedPolicy=policy.isolated;
 console.log('Combined derived policy review '+JSON.stringify({summary:policy.summary,isolated:policy.isolated.summary,rankFloors:policy.rankFloors.summary}));
 assert.ok(derivedPolicy.summary.shadowDrafts>0);
 const floors=policy.rankFloors;
 assert.ok(floors.summary.shadowDrafts>0);
 assert.ok(floors.records.every(x=>!x.readiness.runtimeBound&&!x.readiness.executable&&!x.readiness.verified));
 console.log('Rank floor composition review '+JSON.stringify({summary:floors.summary,drafts:floors.records.filter(x=>x.status==='rank-floor-composition-shadow-draft').map(x=>({id:x.id,name:x.name,scenarios:x.scenarios.length,operations:x.rows.filter(r=>r.binding).length}))}));
 const diehard=derivedPolicy.records.find(x=>x.id==='feats:I0BhPWqYf1bbzEYg');
 assert.equal(diehard.status,'isolated-derived-shadow-draft');assert.equal(diehard.slot,'dying:max');assert.equal(diehard.fixtureCases[0].expected,5);
 assert.ok(derivedPolicy.records.every(x=>!x.readiness.runtimeBound&&!x.readiness.executable&&!x.readiness.verified));
 console.log('Derived isolated policy review '+JSON.stringify({summary:derivedPolicy.summary,drafts:derivedPolicy.records.filter(x=>x.status==='isolated-derived-shadow-draft').map(x=>({id:x.id,name:x.name,slot:x.slot,fixtureCases:x.fixtureCases}))}));
 assert.deepEqual(buildStructuredClassReview(root,a,r),structured);
 const structuredRow=r.occurrences.find(x=>x.id===racket.choice.id);
 const priorHash=structuredRow.rawFingerprint;
 structuredRow.rawFingerprint='0'.repeat(64);
 assert.throws(()=>buildStructuredClassReview(root,a,r),/Stale occurrence/);
 structuredRow.rawFingerprint=priorHash;
 assert.throws(()=>buildStructuredClassReview(root,a,{...r,occurrences:[...r.occurrences,structuredRow]}),/Duplicate or invalid occurrence identity/);
 const wrapper=r.documents.find(x=>x.id===structuredRow.sourceId);
 const priorInventory=wrapper.occurrenceIds;
 wrapper.occurrenceIds=priorInventory.filter(id=>id!==structuredRow.id);
 assert.throws(()=>buildStructuredClassReview(root,a,r),/Inconsistent source inventory/);
 wrapper.occurrenceIds=priorInventory;
 assert.throws(()=>buildStructuredClassReview(root,a,{...r,occurrences:r.occurrences.filter(x=>x.id!==structuredRow.id)}),/Inconsistent source inventory/);
 const sub=buildSubclassResourceReview(root,a,r);
 assert.deepEqual([sub.summary.doctrineBranches,sub.summary.shieldRoutes,sub.summary.reviewedCurricula,sub.summary.schoolCandidates,sub.summary.fontProviders],[2,8,6,19,476]);
 assert.equal(sub.shieldBlock.feat.id,sub.doctrine.branches[1].shieldGrant.target.id);
 assert.deepEqual(sub.doctrine.branches[0].stages[1].proficiencyFloors,{fortitude:{rank:2}});
 assert.deepEqual(sub.doctrine.branches[1].stages[0].proficiencyFloors,{fortitude:{rank:2},light:{rank:1},medium:{rank:1}});
 assert.deepEqual(sub.doctrine.branches[1].stages[1].proficiencyFloors,{martial:{rank:1}});
 const battle=sub.wizard.schools.find(s=>s.school.id==='class-features:E4GZDMn4DYk6qSEV');
 assert.deepEqual(battle.rankLists.map(x=>x.spells.length),[2,3,2,2]);
 assert.ok(battle.rankLists[3].spells.some(x=>x.id==='spells:sxQZ6yqTn0czJxVd'));
 assert.equal(sub.wizard.schools.find(s=>s.school.id==='class-features:xYYhJtGhFSWNifcO').status,'explicit-no-curriculum');
 assert.ok(sub.wizard.schools.filter(s=>s.status==='unreviewed-school').every(s=>!s.rankLists.length));
 const deity=sub.divineFont.options.find(d=>d.deity.id==='deities:0BH54ZVR8NcrGlMu');
 assert.deepEqual(deity.choices.map(x=>x.value),['heal']);
 assert.ok(sub.divineFont.options.filter(d=>d.status==='excluded-provider').every(d=>d.choices.length===0));
 assert.deepEqual(buildSubclassResourceReview(root,a,r),sub);
 const compact=JSON.parse(fs.readFileSync(new URL('../src/data/compendium/feats.json',import.meta.url),'utf8'));
 const general=buildGeneralFeatSourceReview(root,a,r,compact);
 assert.equal(general.summary.pinnedPilotPrintings,2);
 assert.equal(general.summary.classSchedules,29);
 assert.ok(general.summary.generalTraitRecords>2);
 const initiative=general.records.find(x=>x.source.documentId==='feats:2kwXTUjYYhoAGySr');
 assert.ok(initiative.printing.ownMatch&&initiative.ordinaryGeneralShape);
 assert.equal(initiative.source.fingerprint,r.documents.find(d=>d.id===initiative.source.documentId).sourceFingerprint);
 assert.deepEqual(general.classSchedules.find(c=>c.name==='Fighter').lowLevelSlots,[3]);
 assert.ok(general.records.every(x=>!Object.hasOwn(x,'sourceLink')));
 assert.deepEqual(buildGeneralFeatSourceReview(root,a,r,compact),general);
 const fleet=buildFleetSourceReview(root,a,r,compact);
 assert.equal(fleet.source.documentId,'feats:Ux73dmoF8KnavyUD');
 assert.deepEqual(fleet.readiness,{runtimeBound:0,executable:0,verified:0});
 assert.equal(fleet.modifierDraft.modifier.selector,'land-speed');
 assert.equal(fleet.modifierDraft.modifier.type,'untyped');assert.equal(fleet.modifierDraft.modifier.value,5);
 assert.equal(fleet.printing.ownMatch,true);
 assert.equal(fleet.classSchedules.length,29);
 assert.ok(!Object.hasOwn(fleet,'sourceLink')&&!Object.hasOwn(fleet,'reviewId'));
 assert.deepEqual(buildFleetSourceReview(root,a,r,compact),fleet);
 console.log('Fleet exact review pins '+JSON.stringify({source:fleet.source,printing:fleet.printing,occurrences:fleet.occurrences}));
 const key=fleet.printing.compactKey;
 assert.throws(()=>buildFleetSourceReview(root,a,r,{...compact,[key]:{...compact[key],d:'changed'}}),/Fleet source review: exact printing/);
 assert.throws(()=>buildFleetSourceReview(root,a,r,{...compact,'duplicate fleet':compact[key]}),/Fleet source review: exact printing/);
 const fleetRow=r.occurrences.find(x=>x.id===fleet.occurrences[0].id);
 const fleetHash=fleetRow.rawFingerprint;fleetRow.rawFingerprint='0'.repeat(64);
 assert.throws(()=>buildFleetSourceReview(root,a,r,compact),/Fleet source review: rule or dependency/);
 fleetRow.rawFingerprint=fleetHash;
 const stale={...compact,'incredible initiative':{...compact['incredible initiative'],d:'modified'}};
 assert.throws(()=>buildGeneralFeatSourceReview(root,a,r,stale),/Pinned pilot printing changed/);
 const duplicate={...compact,'duplicate initiative':compact['incredible initiative']};
 assert.throws(()=>buildGeneralFeatSourceReview(root,a,r,duplicate),/Pinned pilot printing changed/);
 const shield=r.dependencies.find(d=>d.id===sub.shieldBlock.directRoutes[0].featureGrant.id);
 const target=shield.targetId;shield.targetId='wrong';
 assert.throws(()=>buildSubclassResourceReview(root,a,r),/Shield Block feat target missing/);shield.targetId=target;
 const edge=r.dependencies.find(d=>d.id===fighter.id);
 const old=edge.targetId;edge.targetId='wrong';
 assert.throws(()=>buildClassFeatureHandoff(a,r),/unresolved reviewed progression edge/);edge.targetId=old;
 const fingerprint=a.documentFingerprints.get(fighter.featureId);
 a.documentFingerprints.set(fighter.featureId,'0'.repeat(64));
 assert.throws(()=>buildClassFeatureHandoff(a,r),/Stale pinned class review source/);
 a.documentFingerprints.set(fighter.featureId,fingerprint);
 assert.throws(()=>buildClassFeatureHandoff({...a,integrityVerified:false},r),/revision mismatch/);
});

test('full compact projection comparison distinguishes duplicate printings and metadata drift',()=>{
 const row={id:'feats:one',type:'feat',name:'Example',system:{category:'general',level:{value:1},actionType:{value:'passive'},traits:{value:['general'],rarity:'common'},description:{value:'<p>Example.</p>'},publication:{title:'Book',remaster:true},prerequisites:{value:[]}}};
 const compact=projectCompactFeat(row);
 assert.equal(comparePrinting(compact,[row]).status,'unique-projection-candidate');
 assert.equal(comparePrinting(compact,[row,{...row,id:'feats:two'}]).status,'ambiguous-projection');
 assert.equal(comparePrinting({...compact,src:'Other'},[row]).status,'projection-mismatch');
 assert.equal(comparePrinting({...compact,n:'Legacy Alias'},[row]).status,'projection-mismatch');
});

 test('structured rank and tag grant shape reject unknown semantics',()=>{
 const row={system:{subfeatures:{proficiencies:{fortitude:{rank:2},medium:{attribute:null,rank:1},cleric:{rank:2},reflex:{rank:2,attribute:'dex'},will:{rank:5}}}}};
 const fields=structuredProficiencyFields(row);
 assert.deepEqual(fields.filter(x=>x.status==='structured-rank-review').map(x=>x.slot),['fortitude','medium']);
 assert.equal(fields.filter(x=>x.status==='blocked').length,3);
 const choice={key:'ChoiceSet',flag:'racket',choices:{filter:['item:tag:rogue-racket']}};
 const grant={key:'GrantItem',uuid:'{item|flags.system.rulesSelections.racket}'};
 assert.equal(tagGrantShape([choice,grant],0).status,'tag-grant-shape-review');
 for(const rules of [[choice],[choice,grant,grant],[{...choice,predicate:['class:rogue']},grant],[choice,{...grant,predicate:['self:level:1']}],[choice,grant,choice],[{...choice,choices:{filter:['item:tag:rogue-racket','item:level:1']}},grant]])
  assert.equal(tagGrantShape(rules,0).status,'blocked');
 });

test('class suppression census retains malformed, unresolved and duplicate references without granting authority',()=>{
 const a='class-features:a',b='class-features:b',ref='Compendium.pf2e.class-features.Item.B';
 const feature=(id,value)=>({id,system:{level:{value:3},subfeatures:{suppressedFeatures:value}}});
 const path=i=>['system','subfeatures','suppressedFeatures',i];
 const edge=i=>({id:a+'/relationship:'+JSON.stringify(path(i)),sourceId:a,targetId:b,kind:'suppressed-feature'});
 const stamp=id=>({id,fingerprint:'test'});
 const pinEdge=(id,source,target,path,reference)=>({id,source:stamp(source),target:stamp(target),path});
 const review=classSuppressionReview([feature(a,[ref,ref,'not-a-reference']),feature(b,null)],{stamp,pinEdge,dependencies:[edge(0),edge(1),edge(4)],progression:[],choiceRoutes:[],flagRoutes:[]});
 assert.equal(review.summary.relationships,2);
 assert.equal(review.summary.blockedSources,2);
 assert.deepEqual(review.records[0].issues.map(x=>x.code),['self-or-duplicate-class-suppression-target','unresolved-class-suppression-target','unmatched-class-suppression-edge']);
 assert.equal(review.records[1].issues[0].code,'malformed-suppression-inventory');
 assert.equal(review.inventoryComplete,false);
});

test('nested literal grant closure keeps alternatives separate and diagnoses cycles, shared children and external boundaries',()=>{
 const a='class-features:a',b='class-features:b',c='class-features:c',d='class-features:d',x='feats:x';
 const grant=id=>({key:'GrantItem',uuid:'Compendium.test.Item.'+id});
 const records=[[a,[grant(b),grant(c)]],[b,[grant(d)]],[c,[grant(d)]],[d,[grant(a),grant(x),{...grant(b),predicate:['self:level:3']}]]].map(([id,rules])=>({id,system:{rules}}));
 const stamp=id=>({id}),occurrence=(id,index)=>({id:id+'/rule:'+index,rawFingerprint:'fixture'});
 const dependencies=records.flatMap(r=>r.system.rules.map((g,i)=>({id:occurrence(r.id,i).id+'/ref:'+JSON.stringify(['uuid']),sourceId:r.id,targetId:g.uuid.slice('Compendium.test.Item.'.length),kind:'grant'})));
 const pinEdge=(id,source,target,path)=>({id,source:stamp(source),target:stamp(target),path});
 const progression=[{id:'scheduled',source:stamp('classes:z'),target:stamp(a),minLevel:1}];
 const choiceRoutes=[{shape:{status:'tag-grant-shape-review'},progression:progression[0],choice:{id:'choice'},candidates:[{target:stamp(b)},{target:stamp(c)}]}];
 const graph=buildClassGrantGraph(records,{stamp,occurrence,pinEdge,dependencies,progression,choiceRoutes,flagRoutes:[]});
 assert.equal(graph.summary.seeds,3);assert.equal(graph.summary.closures,3);
 const root=graph.closures.find(r=>r.rootId===a);
 assert.deepEqual(root.documentIds,[a,b,c,d]);assert.equal(root.edgeIds.length,5);
 for(const code of ['potential-grant-cycle','potential-multiple-parent-grant','external-grant-boundary','conditional-dynamic-or-lifecycle-grant'])assert.ok(root.issues.some(i=>i.code===code));
 assert.ok(!literalClassGrantShape({...grant(b),reevaluateOnUpdate:true}));
 assert.equal(root.inventoryComplete,false);
});

test('cross-pack feat closure traverses only explicit reviewed feat targets and preserves typed terminal boundaries',()=>{
 const a='class-features:a',b='feats:b',c='actions:c';
 const grant=id=>({key:'GrantItem',uuid:'Compendium.test.Item.'+id});
 const records=new Map([[a,{id:a,system:{rules:[grant(b)]}}],[b,{id:b,system:{rules:[grant(c)]}}]]);
 const stamp=id=>({id}),occurrence=(id,index)=>({id:id+'/rule:'+index,rawFingerprint:'fixture'});
 const dependencies=[...records.values()].flatMap(r=>r.system.rules.map((g,i)=>({id:occurrence(r.id,i).id+'/ref:'+JSON.stringify(['uuid']),sourceId:r.id,targetId:g.uuid.slice('Compendium.test.Item.'.length),kind:'grant'})));
 const externalTarget=(id,source,target,path)=>({id,source:stamp(source),target:{id:target,type:target===b?'feat':'action'},path});
 const graph=buildClassGrantGraph([records.get(a)],{stamp,occurrence,pinEdge:()=>null,dependencies,
  progression:[{id:'p',source:stamp('classes:z'),target:stamp(a),minLevel:1}],choiceRoutes:[],flagRoutes:[],externalTarget,externalRecord:id=>records.get(id)});
 assert.equal(graph.summary.externalFeatNodes,1);assert.equal(graph.summary.externalTargets,2);
 const closure=graph.closures[0];assert.deepEqual(closure.documentIds,[a,b]);assert.equal(closure.edgeIds.length,1);assert.equal(closure.boundaryEdgeIds.length,1);
 assert.equal(closure.status,'blocked');assert.ok(closure.issues.some(x=>x.code==='typed-external-grant-review-required'&&x.targetId===c));
 assert.equal(graph.inventoryComplete,false);
});

test('conditional grant source review keeps explicit alternatives and producer requirements separate',()=>{
 const id='class-features:a',a='Compendium.test.Item.A',b='Compendium.test.Item.B';
 const choice={key:'ChoiceSet',flag:'school',choices:[{value:a,label:'A'},b]};
 const consumer={key:'GrantItem',uuid:'{item|flags.system.rulesSelections.school}'};
 const conditional={key:'GrantItem',uuid:a,predicate:['class:wizard']};
 const rules=[choice,consumer,conditional];
 const run=rules=>reviewConditionalGrants([id],{stamp:id=>({id}),ruleList:()=>rules,
  occurrence:(id,i)=>({id:id+'/rule:'+i,rawFingerprint:'fixture'}),
  dependency:id=>({id,kind:id.includes('choices')?'choice':'grant',targetId:id.includes('1]')?'feats:b':'feats:a'}),
  typedTarget:(id,source,target,path)=>({id,source:{id:source},target:{id:target},path}),
  predicateEvidence:(id,i,p)=>p===undefined?{status:'absent'}:Array.isArray(p)?{status:'syntax-only',requiredOptions:p}:{status:'blocked'}});
 const packet=run(rules),r=packet.records[0];
 assert.equal(r.choices[0].status,'explicit-choice-source-review');
 assert.equal(r.consumers[0].status,'explicit-choice-grant-source-review');
 assert.deepEqual(r.consumers[0].alternativeTargetIds,['feats:a','feats:b']);
 assert.equal(r.conditionalGrants[0].status,'conditional-literal-source-review');
 assert.deepEqual(r.conditionalGrants[0].predicate.requiredOptions,['class:wizard']);
 assert.equal(run([choice,consumer,{...choice}]).records[0].consumers[0].status,'blocked');
 assert.equal(run([consumer,choice]).records[0].consumers[0].status,'blocked');
 assert.equal(run([{...choice,choices:[a,a]},consumer]).records[0].consumers[0].status,'blocked');
 assert.equal(run([{...conditional,reevaluateOnUpdate:true}]).records[0].conditionalGrants[0].status,'blocked');
 assert.equal(packet.inventoryComplete,false);
});

test('option producer census preserves source, ordering, domain and unresolved requirements',()=>{
 const rows=[
  {sourceId:'a',index:0,raw:{key:'RollOption',option:'ready',domain:'all',toggleable:true}},
  {sourceId:'a',index:1,raw:{key:'GrantItem',predicate:['ready','missing']},syntax:{predicate:{status:'syntax-only',requiredOptions:['ready','missing'],requiredNumericDomains:['self:level']}}},
  {sourceId:'a',index:2,raw:{key:'RollOption',option:'ready',domain:'attack-roll'}},
  {sourceId:'b',index:0,raw:{key:'RollOption',option:'ready',predicate:['ready']},syntax:{predicate:{status:'syntax-only',requiredOptions:['ready']}}},
  {sourceId:'c',index:0,raw:{key:'RollOption',option:'ready',ignored:true}},
  {sourceId:'d',index:0,raw:{key:'RollOption',option:'{actor|dynamic}'}},
  {sourceId:'e',index:0,raw:{key:'ChoiceSet',rollOption:'ready'}}
 ].map(r=>({...r,id:r.sourceId+'/rule:'+r.index,key:r.raw.key,rawFingerprint:'fixture',reviewOperation:{status:'lowered-review'}}));
 const p=reviewOptionDependencies(['a'],rows,{verify:r=>({id:r.sourceId}),closures:[{rootId:'a',documentIds:['a','b']}]});
 const c=p.consumers[0],ready=c.requirements.find(x=>x.option==='ready');
 assert.deepEqual(ready.matches.map(x=>x.relation),['same-source-earlier','same-source-later','shared-literal-closure']);
 assert.equal(c.requirements.find(x=>x.option==='missing').status,'no-literal-producer-observed');
 assert.deepEqual(c.numericDomains,['self:level']);assert.equal(c.status,'context-requirements-unresolved');
 assert.ok(p.producers[0].issues.includes('explicit-toggle-state-required'));
 assert.equal(p.summary.disabledProducers,1);assert.equal(p.summary.dynamicOrMalformedProducers,1);
 assert.equal(p.summary.otherPotentialProducerOccurrences,1);assert.equal(p.inventoryComplete,false);
});

test('passive batch gap review counts unique roots and co-blockers without promoting readiness',async()=>{
 const {analyzePassiveGaps}=await import('../scripts/foundry-passive-gap-review.mjs');
 const readiness={runtimeBound:false,executable:false,verified:false};
 const records=[['a',['no-compatible-handoff','unsupported-family:GrantItem','dependent-root']],['b',['no-compatible-handoff','unsupported-family:GrantItem']],['c',['unmapped-selector-domain']],['d',[]],['e',['no-compatible-handoff','no-structured-rule-evidence']]].map(([id,blockers])=>({id,blockers,readiness,status:blockers.length?'blocked':'complete-structured-handoff-candidate'}));
 const map=new Map();for(const r of records)for(const b of r.blockers)map.set(b,(map.get(b)??0)+1);
 const batch={schemaVersion:1,revision:'a'.repeat(40),records,summary:{passiveRoots:5,completeStructuredHandoffCandidates:1,blockedRoots:4,runtimeBound:0,executable:0,verified:0,blockers:[...map].map(([key,uniqueRoots])=>({key,uniqueRoots}))}};
 const report=analyzePassiveGaps(batch),grant=report.ranked.find(x=>x.key==='unsupported-family:GrantItem');
 assert.equal(grant.uniqueRoots,2);assert.equal(grant.soleSubstantiveBlockerRoots,1);
 assert.deepEqual(grant.coBlockers,[{key:'dependent-root',uniqueRoots:1}]);
 assert.ok(!report.ranked.some(x=>x.key==='no-compatible-handoff'));
 assert.equal(report.bundles.reduce((n,x)=>n+x.uniqueRoots,0),4);
 assert.equal(report.summary.executable,0);
 assert.throws(()=>analyzePassiveGaps({...batch,records:[...records,records[0]]}),/Invalid passive root/);
 assert.throws(()=>analyzePassiveGaps({...batch,summary:{...batch.summary,blockers:[]}}),/Blocker census/);
});

test('composition candidate adapter rejects mismatched counts and does not accept baseline candidates',()=>{
 const packet={schemaVersion:1,summary:{runtimeBound:0,executable:0,verified:0,additionalShapeCandidates:1},records:[{id:'a',status:'complete-operation-shape-candidate',baselineStatus:'blocked'},{id:'b',status:'complete-operation-shape-candidate',baselineStatus:'complete-structured-handoff-candidate'}]};
 assert.deepEqual(candidateIdsFromComposition(packet),['a']);assert.throws(()=>candidateIdsFromComposition({...packet,summary:{...packet.summary,additionalShapeCandidates:2}}),/census mismatch/);
});

test('rank floor composition keeps explicit choices separate and floors commute',()=>{
 const choice={occurrenceId:'c',alternatives:['system.skills.arcana.rank','system.skills.nature.rank']};
 const fixed={path:{literal:'system.skills.arcana.rank'},slots:['rank:arcana'],mode:'upgrade',value:1};
 const selected={path:{choiceOccurrenceId:'c'},slots:['rank:arcana','rank:nature'],mode:'upgrade',value:2};
 const p=planRankFloorScenarios([fixed,selected],[choice]);
 assert.equal(p.status,'commuting-rank-floor-shadow-review');assert.equal(p.scenarios.length,2);
 assert.deepEqual(p.scenarios[0].slots.map(s=>[s.slot,s.floor]),[['rank:arcana',4]]);
 assert.deepEqual(p.scenarios[1].slots.map(s=>[s.slot,s.floor]),[['rank:arcana',2],['rank:nature',4]]);
 assert.deepEqual(planRankFloorScenarios([selected,fixed],[choice]),p);
 assert.equal(planRankFloorScenarios([{...fixed,mode:'override'},selected],[choice]).status,'blocked');
 assert.equal(planRankFloorScenarios([selected],[choice],{maxScenarios:1}).code,'choice-scenario-budget');
 assert.equal(planRankFloorScenarios([fixed],[choice]).code,'unused-choice');
 assert.equal(planRankFloorScenarios([{...selected,slots:['rank:nature','rank:arcana']}],[choice]).code,'unresolved-choice-slot');
 assert.equal(planRankFloorScenarios([{...fixed,slots:['rank:nature']}],[]).code,'invalid-literal-slot');
});

test('isolated item fixtures retain typed bounds and distinguish rejection from sign clamp',()=>{
 assert.equal(itemFixtureCases('check-penalty','weapon','upgrade',0),null);
 assert.equal(itemFixtureCases('runes-potency','weapon','upgrade',4),null);
 const p=itemFixtureCases('check-penalty','armor','add',2);
 assert.equal(p.find(x=>x.base===-1).expected,0);
 assert.equal(itemFixtureCases('dex-cap','armor','subtract',2)[0].expected,0);
 assert.equal(itemFixtureCases('speed-penalty','shield','subtract',5)[0].expectedRejection,'invalid-item-result');
 assert.equal(itemFixtureCases('runes-potency','weapon','upgrade',2).find(x=>x.base===3).expected,3);
 const packet={schemaVersion:1,summary:{runtimeBound:0,executable:0,verified:0},records:[{id:'a'},{id:'b'}],nodes:[{id:'a',operations:[{kind:'item'}]},{id:'b',operations:[{kind:'grant'}]},{id:'c',operations:[{kind:'item'}]}]};
 assert.deepEqual(itemCandidateIdsFromComposition(packet),['a']);
});

test('literal item sets preserve conditional selection and reject unknown set semantics',()=>{
 const raw={key:'ItemAlteration',property:'traits',itemType:'weapon',mode:'add',value:'agile',predicate:['item:trait:unarmed']};
 const row={raw,syntax:{predicate:{status:'syntax-only',requiredOptions:['item:trait:unarmed']}}};
 const shape=classifyLiteralItemSet(row);
 assert.equal(shape.status,'literal-item-set-source-review');
 assert.deepEqual(shape.selection.predicate.requiredOptions,['item:trait:unarmed']);
 assert.equal(shape.selection.fromEquipment,null);
 assert.equal(classifyLiteralItemSet({...row,raw:{...raw,value:['agile']}}).status,'blocked');
 assert.equal(classifyLiteralItemSet({...row,raw:{...raw,itemId:'{item|flags.system.rulesSelections.weapon}'}}).status,'blocked');
 assert.equal(classifyLiteralItemSet({...row,raw:{...raw,property:'description'}}).status,'out-of-scope');
 assert.deepEqual(setMembershipFixture(['agile'],'add','agile'),['agile']);
 assert.deepEqual(setMembershipFixture(['agile','finesse'],'remove','agile'),['finesse']);
 assert.deepEqual(setMembershipFixture([],'remove','agile'),[]);
 assert.equal(setMembershipFixture(['agile','agile'],'add','finesse'),null);
});

test('native trait mutation review retains scope, parameters, removals and unsupported tags',()=>{
 const record=(id,value,itemType,mode='add',property='traits')=>({id,rootIds:['root:'+id],shape:{property,value,mode,status:'literal-item-set-source-review',selection:{itemType},issues:[]}});
 const fixture={revision:'fixture',summary:{runtimeBound:0,executable:0,verified:0},records:[
  record('a','agile','weapon'),record('b','agile','armor'),record('c','deadly-d8','weapon','remove'),
  record('d','fear','spell'),record('e','fear','weapon'),record('f','agile','weapon','add','other-tags'),
  record('g','unmapped-trait','weapon'),record('h','fatal-d7','weapon'),record('i','fire','mystery')
 ]};
 const result=buildTraitMutationReview(fixture,nativeTraitRegistry),byId=new Map(result.records.map(r=>[r.id,r]));
 assert.equal(byId.get('a').capabilities[0].id,'agile-map');
 assert.equal(byId.get('b').status,'blocked');
 assert.deepEqual(byId.get('c').normalized.parameter,{kind:'dice',count:1,sides:8});
 assert.equal(byId.get('c').capabilities[0].transition,'membership-remove-review');
 assert.ok(byId.get('d').impliedTraits.some(t=>t.id==='mental'));
 assert.equal(byId.get('e').capabilities.length,0);
 assert.ok(byId.get('e').excludedDefinitionCapabilities.some(c=>c.id==='effect-immunity'));
 assert.ok(!byId.has('f'));
 for(const id of ['g','h','i'])assert.equal(byId.get(id).status,'blocked');
 assert.equal(result.summary.runtimeBound,0);
});

test('tag consumer lexical links preserve namespace and unsupported predicate evidence',()=>{
 const fixture=[{id:'a',sourceId:'one',raw:{predicate:['item:tag:foo']},syntax:{predicate:{status:'syntax-only',requiredOptions:['item:tag:foo']}}},
 {id:'b',sourceId:'two',raw:{predicate:[{unsupported:'target:other-tag:foo'}]}},{id:'c',raw:{predicate:['item:trait:foo']}},
 {id:'d',raw:{ignored:true,predicate:['item:tag:foo']}}];
 const result=indexTagPredicateConsumers(fixture);
 assert.deepEqual(result.get('foo').map(x=>[x.id,x.evidence]),[['a','compiled-predicate-option'],['b','unparsed-predicate-string']]);
 assert.equal(tagOptionToken('item:tag:foobar').token,'foobar');
 assert.equal(tagOptionToken('item:trait:foo'),null);
 assert.equal(tagOptionToken('item:tag:{item|id}'),null);
 const d=describeDescriptionShape({mode:'add',itemType:'action',value:[{text:'<p>@Check[reflex] @UUID[Compendium.foo] @actor.level</p>'}]});
 assert.deepEqual(d.indicators,['contextual-interpolation','inline-directive','markup','source-reference']);
 assert.equal(d.mechanicallyInert,false);
 assert.deepEqual(d.entryFields,['text']);
});

test('derived acquisition routing does not treat skill or dedication feats as ordinary general slots',()=>{
 assert.equal(acquisitionPolicyKind('general',['general'],[],'common'),'ordinary-general-slot');
 assert.equal(acquisitionPolicyKind('general',['general','skill'],[],'common'),'skill-slot-and-proficiency');
 assert.equal(acquisitionPolicyKind('general',['general'],[{value:'Expert in a skill'}],'common'),'explicit-acquisition-policy-required');
 assert.equal(acquisitionPolicyKind('ancestry',['elf'],[],'common'),'ancestry-or-heritage-slot');
 assert.equal(acquisitionPolicyKind('archetype',['archetype','dedication'],[],'common'),'archetype-slot-and-dedication');
});

test('ancestry access evidence cannot use shared traits or silently approve heritage routes',()=>{
 const ancestry=(id,name,traits)=>({id,name,system:{traits:{value:traits}}});
 const heritage={id:'h',name:'Dragonblood',system:{traits:{value:['dragonblood']},ancestry:null}};
 const a=[ancestry('a','Elf',['elf','humanoid']),ancestry('b','Human',['human','humanoid']),ancestry('c','Poppet',['construct','humanoid'])];
 assert.deepEqual(ancestryAccessCandidates(['humanoid'],a,[heritage]).direct,[]);
 assert.deepEqual(ancestryAccessCandidates(['elf'],a,[heritage]).direct,[{tag:'elf',documentId:'a'}]);
 assert.equal(ancestryAccessCandidates(['poppet'],a,[heritage]).unconfirmed[0].reason,'ancestry-name-slug-only');
 assert.deepEqual(ancestryAccessCandidates(['dragonblood'],a,[heritage]).heritage,[{tag:'dragonblood',documentId:'h',parentReference:null,parentName:null}]);
});

test('builder option observations never infer source approval or unsupported heritage aliases',()=>{
 const source={name:'Goblin'},access={summary:{runtimeBound:0,executable:0,verified:0},records:[
  {id:'a',direct:[{source}],heritage:[],unconfirmed:[]},
  {id:'b',direct:[],heritage:[{source:{name:'Aiuvarin'},parentSource:null}],unconfirmed:[]}
 ]};
 const result=builderAncestryRouteObservations(access,[{name:'Goblin',heritages:[]},{name:'Human',heritages:[{name:'Aiuvarin (Half-Elf)'}]}]);
 assert.equal(result.summary.rootsWithBuilderOption,1);
 assert.equal(result.records[1].status,'no-exact-builder-option-observed');
 assert.equal(result.records[0].readiness.runtimeBound,false);
});

test('dedication prerequisite evidence accepts only bounded conjunctive skills and ability thresholds',()=>{
 assert.deepEqual(dedicationPrerequisiteShape('trained in Nature and Religion'),{kind:'skill-rank-all',skills:['nature','religion'],minRank:2});
 assert.deepEqual(dedicationPrerequisiteShape('Intelligence +2'),{kind:'attribute-minimum',attribute:'int',minimum:2});
 for(const clause of ['trained in Nature or Religion','trained in Unknown Skill','trained in Nature, Religion','evil alignment','way of the spellshot'])assert.equal(dedicationPrerequisiteShape(clause).kind,'unresolved');
});
