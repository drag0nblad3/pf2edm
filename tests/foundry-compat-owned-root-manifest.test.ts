import { createHash } from 'node:crypto';
import { compileArchive } from '../scripts/foundry-unified-compiler.mjs';
import { buildOwnedWeaponChoiceRootHandoff } from '../scripts/foundry-choice-root-review.mjs';
function sortKeys(v:unknown):unknown {
 if(Array.isArray(v))return v.map(sortKeys);
 if(v!==null&&typeof v==='object')return Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,x])=>[k,sortKeys(x)]));
 return v;
}
import assert from 'node:assert/strict';
import type { CompilerGrantHandoff,GrantDraft,ReviewedGrantManifestApproval } from '../src/lib/rules/integration/reviewedGrantManifest';
import { assembleReviewedAcquisitionManifest,assembleReviewedGrantManifest } from '../src/lib/rules/integration/reviewedGrantManifest';
import type { CompilerOwnedChoiceRootHandoff,ReviewedOwnedChoiceRootApproval } from '../src/lib/rules/integration/reviewedOwnedChoiceManifest';
import { applyReviewedFeatGrantAcquisitions,collectReviewedFeatGrants } from '../src/lib/rules/integration/reviewedFeatGrants';
import { ownedWeaponChoiceValue } from '../src/lib/rules/integration/reviewedOwnedWeaponChoices';
import { featSelectionKey } from '../src/lib/rules/integration/persistedFeatSources';
import { characterSourceRevision as revision } from '../src/lib/characterSourceFacts';
import { buildCharacterSheetFromDraft,createRecommendedDraft } from '../src/lib/pf2eBuilderData';
import { searchEquipment } from '../src/lib/equipmentCompendium';
import type { ImportedFeat,WeaponAttack } from '../src/types/pf2e';
const fingerprint='a'.repeat(64),raw='b'.repeat(64),id='feats:OwnedRootFixture',origin='foundryvtt/pf2e@'+revision+':fixture.json';
const requirements=['complete-root-inventory','grant-lifecycle-and-level','source-prose','choice-decision','ownership','native-overlap','dependency-root-review'];
const queryRequirements=['exact-native-weapon-inventory','pending-and-nested-inventory-parity','source-choice-value-parity','choice-consumer-binding'];
const occurrence=(i:number)=>id+'/rule:'+i;
const literalDraft:GrantDraft={source:{id,name:'Owned root fixture',kind:'feat',origin},revision,fingerprint,
 choices:[{occurrenceId:occurrence(1),rawFingerprint:raw,flag:'other',alternatives:[{value:'one'}]}],edges:[]};
const packet:CompilerOwnedChoiceRootHandoff={status:'native-owned-weapon-root-shape-review',literalDraft,queryChoices:[{
 occurrenceId:occurrence(0),rawFingerprint:raw,flag:'weapon',predicate:{all:[]},catalogFilter:{kind:'owned-weapon-cohort',revision,categories:['martial']}}],
 occurrenceInventory:[{id:occurrence(0),key:'ChoiceSet',rawFingerprint:raw,disabled:false},{id:occurrence(1),key:'ChoiceSet',rawFingerprint:raw,disabled:false},
 {id:occurrence(2),key:'FlatModifier',rawFingerprint:raw,disabled:false},{id:occurrence(3),key:'Unknown',rawFingerprint:raw,disabled:true}],
 dependencyInventory:[],siblingIds:[occurrence(2)],otherDependencyIds:[],inventoryComplete:false,reviewRequired:[...requirements,...queryRequirements]};
const proof:ReviewedOwnedChoiceRootApproval={documentId:id,revision,fingerprint,reviewId:'independent-native-fixture',occurrenceInventory:packet.occurrenceInventory,
 dependencyInventory:[],choices:packet.queryChoices,satisfiedRequirements:queryRequirements};
const approval:ReviewedGrantManifestApproval={documentId:id,revision,fingerprint,reviewId:'independent-root-fixture',
 expectedDraft:{...literalDraft,choices:[...literalDraft.choices,...packet.queryChoices]},reviewedSiblingIds:[occurrence(2)],reviewedDependencyIds:[],
 satisfiedRequirements:packet.reviewRequired,ownedChoiceApproval:proof};
const run=(p:CompilerOwnedChoiceRootHandoff=packet,a:ReviewedGrantManifestApproval=approval)=>assembleReviewedAcquisitionManifest([p],[a]);
const good=run();assert.deepEqual(good.issues,[]);assert.equal(good.catalog[0].choices.length,2);
assert.ok(assembleReviewedGrantManifest([packet as unknown as CompilerGrantHandoff],[approval]).issues.length);
assert.ok(run(packet,{...approval,ownedChoiceApproval:undefined}).issues.some(i=>i.code==='unreviewed-owned-choice-root'));
assert.ok(run({...packet,occurrenceInventory:packet.occurrenceInventory.slice(0,-1)}).issues.some(i=>i.code==='stale-owned-choice-review'));
const gap={...packet,occurrenceInventory:packet.occurrenceInventory.filter(r=>r.id!==occurrence(1))};
assert.ok(run(gap,{...approval,ownedChoiceApproval:{...proof,occurrenceInventory:gap.occurrenceInventory}}).issues.some(i=>i.code==='incomplete-owned-choice-census'));
const disabled={...packet,occurrenceInventory:packet.occurrenceInventory.map(r=>r.id===occurrence(0)?{...r,disabled:true}:r)};
assert.ok(run(disabled,{...approval,ownedChoiceApproval:{...proof,occurrenceInventory:disabled.occurrenceInventory}}).issues.some(i=>i.code==='invalid-owned-choice-census'));
const changed={...packet,queryChoices:packet.queryChoices.map(c=>({...c,flag:'other'}))};
assert.ok(run(changed,{...approval,ownedChoiceApproval:{...proof,choices:changed.queryChoices}}).issues.some(i=>i.code==='invalid-owned-choice-census'));
assert.ok(run(packet,{...approval,expectedDraft:literalDraft}).issues.some(i=>i.code==='stale-grant-manifest-review'));
assert.ok(run(packet,{...approval,ownedChoiceApproval:{...proof,satisfiedRequirements:queryRequirements.slice(1)}}).issues.some(i=>i.code==='unreviewed-owned-choice-root'));
assert.deepEqual(run({...packet,occurrenceInventory:[...packet.occurrenceInventory].reverse()}).catalog,good.catalog);
const dep={id:occurrence(0)+'/ref:fixture',kind:'choice',targetId:'feats:Elsewhere',identity:'exact-id'};
const badDep={...packet,dependencyInventory:[dep],otherDependencyIds:[dep.id]};
assert.ok(run(badDep,{...approval,reviewedDependencyIds:[dep.id],ownedChoiceApproval:{...proof,dependencyInventory:[dep]}}).issues.some(i=>i.code==='owned-choice-cannot-grant-item'));
// A real native builder owner and exact physical source; synthetic root
// approval is only a regression fixture, not published content certification.
const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
const record=searchEquipment({type:'weapon',maxLevel:1}).find(e=>e.category==='martial'&&e.t.includes('finesse'))!;
assert.ok(record);
const weapon:WeaponAttack={...sheet.weapons[0],id:'fixture-weapon',equipmentSourceId:record.id,weaponCategory:'martial',traits:record.t,isRanged:false};
const feat:ImportedFeat={id:'owned-root-fixture',name:'Fixture',category:'Class',level:1,summary:'fixture',ruleStatus:'custom'};
const candidate={...sheet,weapons:[weapon],feats:[feat]};
const acquisition={ownerId:sheet.id,documentId:id,acquisitionId:'fixture-instance',revision,fingerprint,selectionKey:featSelectionKey(feat)};
const decisions=[{...acquisition,occurrenceId:occurrence(0),rawFingerprint:raw,value:ownedWeaponChoiceValue(candidate,weapon)!},
 {...acquisition,occurrenceId:occurrence(1),rawFingerprint:raw,value:'one'}];
const tx=applyReviewedFeatGrantAcquisitions(candidate,[acquisition],decisions,good.catalog);
assert.ok(tx.ok);assert.deepEqual(tx.inventory.grants,[]);
assert.equal(tx.inventory.rootSelections?.[0].selections.length,2);
assert.ok(collectReviewedFeatGrants({...tx.sheet,weapons:[]},[acquisition],decisions,good.catalog).issues.some(i=>i.code==='invalid-grant-choice-value'));
assert.equal(applyReviewedFeatGrantAcquisitions(candidate,[acquisition],decisions.slice(1),good.catalog).ok,false);
console.log('Owned weapon root manifest: complete exact census, independent consumer proof, builder choice and no duplicate item grants');

// Cross-worker contract: actual offline compiler producer, independent fixture
// expectations, and the same native acquisition transaction. This is synthetic
// source evidence only; it cannot certify a published feat.
{
 const rules=[
  {key:'ChoiceSet',flag:'weapon',choices:{ownedItems:true,types:['weapon'],predicate:['item:category:martial']}},
  {key:'ChoiceSet',flag:'other',choices:['one']},
  {key:'Unknown',ignored:true}
 ];
 const meta={id:'feats:CompiledOwner',sourceId:'CompiledOwner',name:'Compiled owner',pack:'feats',type:'feat',parentId:null,priorityLevel:1,level:1,publication:{remaster:true},file:'compiled.json'};
 const archive={manifest:{revision,totals:{ruleElements:rules.length}},docs:new Map([[meta.id,meta]]),collections:new Map([['pf2e.feats-srd','feats']]),nameIndex:new Map(),rules:[{meta,record:{...meta,system:{actionType:{value:'passive'},rules}}}],spellSources:[],spellEffectSources:[]};
 const compiled=compileArchive(archive);
 const doc=compiled.documents.find(d=>d.id===meta.id)!;
 const entry=compiled.grantReview.find(e=>e.id===meta.id)!;
 const rows=compiled.occurrences.filter(row=>row.sourceId===meta.id);
 const deps=compiled.dependencies.filter(row=>row.sourceId===meta.id);
 const binding={sourceFingerprint:doc.sourceFingerprint,edgePolicies:new Map(),queryBindings:new Map([[meta.id+'/rule:0',{rawFingerprint:rows[0].rawFingerprint,options:new Map()}]])};
 const produced=buildOwnedWeaponChoiceRootHandoff(doc,entry,rows,deps,binding);
 assert.equal(produced.status,'native-owned-weapon-root-shape-review',JSON.stringify(produced));
 const p=produced as unknown as CompilerOwnedChoiceRootHandoff;
 const expectedRows=rules.map((rule,i)=>({id:meta.id+'/rule:'+i,key:rule.key,rawFingerprint:createHash('sha256').update(JSON.stringify(sortKeys(rule))).digest('hex'),disabled:i===2}));
 const expectedChoices:CompilerOwnedChoiceRootHandoff['queryChoices']=[{occurrenceId:expectedRows[0].id,rawFingerprint:expectedRows[0].rawFingerprint,flag:'weapon',predicate:{all:[]},catalogFilter:{kind:'owned-weapon-cohort',revision,categories:['martial']}}];
 const expectedDraft:GrantDraft={source:{id:meta.id,name:meta.name,kind:'feat',origin:'foundryvtt/pf2e@'+revision+':'+meta.file,edition:'remaster'},revision,fingerprint:doc.sourceFingerprint,choices:[{occurrenceId:expectedRows[1].id,rawFingerprint:expectedRows[1].rawFingerprint,flag:'other',alternatives:[{value:'one'}]},...expectedChoices],edges:[]};
 assert.deepEqual(p.occurrenceInventory,expectedRows);
 assert.deepEqual(p.dependencyInventory,[]);
 assert.deepEqual(p.queryChoices,expectedChoices);
 assert.deepEqual(p.siblingIds,[]);
 assert.equal(p.inventoryComplete,false);
 const independent:ReviewedGrantManifestApproval={documentId:meta.id,revision,fingerprint:doc.sourceFingerprint,reviewId:'compiler-runtime-fixture',expectedDraft,reviewedSiblingIds:[],reviewedDependencyIds:[],satisfiedRequirements:[...requirements,...queryRequirements],ownedChoiceApproval:{documentId:meta.id,revision,fingerprint:doc.sourceFingerprint,reviewId:'native-fixture',occurrenceInventory:expectedRows,dependencyInventory:[],choices:expectedChoices,satisfiedRequirements:queryRequirements}};
 const linked=assembleReviewedAcquisitionManifest([p],[independent]);
 assert.deepEqual(linked.issues,[]);
 const root={...acquisition,documentId:meta.id,fingerprint:doc.sourceFingerprint};
 const selected=[{...root,occurrenceId:expectedRows[0].id,rawFingerprint:expectedRows[0].rawFingerprint,value:ownedWeaponChoiceValue(candidate,weapon)!},{...root,occurrenceId:expectedRows[1].id,rawFingerprint:expectedRows[1].rawFingerprint,value:'one'}];
 const result=applyReviewedFeatGrantAcquisitions(candidate,[root],selected,linked.catalog);
 assert.ok(result.ok);
 assert.equal(result.inventory.rootSelections?.[0].selections.length,2);
 assert.deepEqual(result.inventory.grants,[]);
 assert.equal(applyReviewedFeatGrantAcquisitions(candidate,[root],selected.slice(1),linked.catalog).ok,false);
 assert.ok(assembleReviewedAcquisitionManifest([{...p,occurrenceInventory:p.occurrenceInventory.slice(0,-1)}],[independent]).issues.length);
 assert.equal(buildOwnedWeaponChoiceRootHandoff(doc,entry,rows.slice(0,-1),deps,binding).status,'blocked');
 console.log('Actual compiler → native acquisition: independent source census, required decisions and rejection of incomplete packets');
}
