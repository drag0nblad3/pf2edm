import assert from 'node:assert/strict';
import {runFoundryActorPreparationCases} from './foundry-compat-d-actor-preparation.cases.mjs';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {readPack} from '../scripts/foundry-subclass-resource-review.mjs';
import {bindReviewedDerivedRoots} from '../src/lib/rules/core/reviewedDerivedRoots';
import {projectOwnedDerived} from '../src/lib/rules/core/ownedDerivedAlterations';
import {applyReviewedFeatAcquisitions,collectStampedFeatSources,featSelectionKey} from '../src/lib/rules/integration/persistedFeatSources';
import {applyReviewedChoices,collectReviewedChoices} from '../src/lib/rules/integration/reviewedChoiceSelections';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';

const packet=JSON.parse(readFileSync(process.argv[2],'utf8')),policy=packet.derivedPolicy;
const rootDir=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)),archive=loadArchive(rootDir);
const raw=new Map(readPack(rootDir,archive,'feats').map(r=>[r.id,r]));
const canonical=x=>Array.isArray(x)?x.map(canonical):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
assert.equal(policy.revision,archive.manifest.revision);
for(const k of ['runtimeBound','executable','verified'])assert.equal(policy.summary[k],0);
const isolated=policy.isolated.records.filter(r=>r.status==='isolated-derived-shadow-draft');
const floors=policy.rankFloors.records.filter(r=>r.status==='rank-floor-composition-shadow-draft');
const roots=new Set([...isolated,...floors].map(r=>r.id));
assert.equal(roots.size,policy.summary.uniqueShadowDraftRoots);
assert.ok(roots.size>=35);
// Real native builder supplies fresh *fixture* skill ranks before attaching
// any candidate. This is not a claim that the Fighter legally owns these
// ancestry/archetype feats; no legal acquisition is inferred from a name.
const drafts=[1,3,5].map(level=>createRecommendedDraft('Fighter',level));
const sheets=drafts.map(d=>buildCharacterSheetFromDraft({...d,selectedFeats:[],freeArchetypeFeats:[],reviewedGeneralChoices:[]}));
const nativeBase=sheet=>({...Object.fromEntries(Object.entries(sheet.skills).map(([k,v])=>['rank:'+k,v.profRank])),
 // Saves and Perception in current builder are constructed directly from
 // attribute + level + rank (no feat adjustments at this construction step).
 'rank:perception':sheet.perception-sheet.attributes.wis-sheet.level,
 'rank:fortitude':sheet.saves.fortitude-sheet.attributes.con-sheet.level,
 'rank:reflex':sheet.saves.reflex-sheet.attributes.dex-sheet.level,
 'rank:will':sheet.saves.will-sheet.attributes.wis-sheet.level});
let cases=0,realBases=0,negatives=0,roundTrips=0,traceRows=0;
function attach(d,baseSheet,selection){
 const rawDoc=raw.get(d.id);assert.ok(rawDoc);assert.equal(d.archiveFingerprint,archive.documentFingerprints.get(d.id));
 assert.deepEqual(d.inventory,rawDoc.system.rules.map((r,i)=>({id:d.id+'/rule:'+i,rawFingerprint:digest(r)})));
 const feat={id:'fixture:'+d.id,name:rawDoc.name,category:'Feature',level:rawDoc.system.level.value,slot:'fixture only',actions:'passive',summary:'Fixture acquisition only',sourceBook:rawDoc.publication.title,ruleStatus:'resolved'};
 const sheet={...baseSheet,id:'fixture:'+d.id+':'+baseSheet.id,feats:[feat]};
 const approval={documentId:d.id,revision:d.revision,fingerprint:d.fingerprint,ownerId:sheet.id,acquisitionId:'fixture-acquisition:'+d.id,selectionKey:featSelectionKey(feat)};
 const linked=applyReviewedFeatAcquisitions(sheet,[approval]);assert.ok(linked.ok);
 const choices=selection.map(s=>({...approval,occurrenceId:s.occurrenceId,rawFingerprint:d.inventory.find(i=>i.id===s.occurrenceId).rawFingerprint,value:s.value}));
 const chosen=applyReviewedChoices(linked.sheet,[approval],choices);assert.ok(chosen.ok);
 const restored=JSON.parse(JSON.stringify({...linked.sheet,feats:chosen.feats}));
 const stamps=collectStampedFeatSources(restored,[approval]);assert.deepEqual(stamps.issues,[]);assert.equal(stamps.sources.length,1);
 const decisions=collectReviewedChoices(restored,[approval],choices);assert.deepEqual(decisions.issues,[]);assert.equal(decisions.choices.length,selection.length);roundTrips++;
 const root={source:d.source,revision:d.revision,fingerprint:d.fingerprint,reviewId:'fixture-only:'+d.id,inventory:d.inventory,
 rows:d.rows.map(r=>({id:r.id,rawFingerprint:r.rawFingerprint,evidence:'Fixture-only archive policy exercise; not production review',
 ...(r.disposition==='disabled'?{disposition:'disabled'}:r.choiceDraft?{disposition:'choice',flag:r.choiceDraft.flag,alternatives:r.choiceDraft.alternatives}:{disposition:'disjoint',binding:r.binding})}))};
 const bound=bindReviewedDerivedRoots(restored.id,stamps.sources,decisions.choices,[root]);assert.deepEqual(bound.issues,[],d.name);
 assert.equal(bound.rows.length,d.rows.filter(r=>r.binding).length);
 const scope={context:{actorId:restored.id,targetIds:[],source:root.source,actionId:'fixture:derived',traits:{},options:[],facts:{}},selectors:[],knownOptions:[],completeTraits:[]};
 // Independent negative paths: copied sheet, removed feat, no review,
 // stale stamp, incomplete inventory, and absent choice.
 assert.ok(collectStampedFeatSources({...restored,id:'foreign'},[approval]).issues.length);negatives++;
 assert.equal(collectStampedFeatSources({...restored,feats:[]},[approval]).sources.length,0);negatives++;
 assert.ok(collectStampedFeatSources(restored,[]).issues.length);negatives++;
 assert.ok(bindReviewedDerivedRoots(restored.id,[{...stamps.sources[0],fingerprint:'0'.repeat(64)}],decisions.choices,[root]).issues.length);negatives++;
 assert.ok(bindReviewedDerivedRoots(restored.id,stamps.sources,decisions.choices,[{...root,rows:root.rows.slice(1)}]).issues.length);negatives++;
 if(selection.length){assert.ok(bindReviewedDerivedRoots(restored.id,stamps.sources,[],[root]).issues.length);negatives++;
  assert.ok(collectReviewedChoices(restored,[approval],[]).issues.length);negatives++;}
 return {root,bound,scope,ownerId:restored.id};
}
function project(ctx,values,expected){
 const snapshot={ownerId:ctx.ownerId,phase:'applyAEs',provenance:'fresh-native',values};
 const result=projectOwnedDerived(snapshot,ctx.scope,ctx.bound.rows);
 assert.deepEqual(result.issues,[],ctx.root.source.name+' '+JSON.stringify(values));assert.deepEqual(result.values,expected);
 assert.equal(result.trace.length,ctx.bound.rows.length);
 assert.equal(new Set(result.trace.map(r=>r.occurrenceId)).size,result.trace.length);
 assert.deepEqual(snapshot.values,values);traceRows+=result.trace.length;cases++;
 for(const provenance of ['unknown','baked']){const rejected=projectOwnedDerived({...snapshot,provenance},ctx.scope,ctx.bound.rows);assert.ok(rejected.issues.length);assert.deepEqual(rejected.values,values);assert.deepEqual(rejected.trace,[]);negatives++;}
 const duplicate=projectOwnedDerived(snapshot,ctx.scope,[...ctx.bound.rows,ctx.bound.rows[0]]);assert.ok(duplicate.issues.length);assert.deepEqual(duplicate.trace,[]);negatives++;
 const unresolved=projectOwnedDerived(snapshot,ctx.scope,ctx.bound.rows.map(r=>({...r,ownership:'unresolved'})));assert.ok(unresolved.issues.length);assert.deepEqual(unresolved.trace,[]);negatives++;
 const reordered=projectOwnedDerived(snapshot,ctx.scope,[...ctx.bound.rows].reverse());assert.deepEqual(reordered,result);
}
for(const d of isolated){
 const ctx=attach(d,sheets[0],[]);
 for(const x of d.fixtureCases)project(ctx,{[d.slot]:x.base},{[d.slot]:x.expected});
 if(d.slot.startsWith('rank:')){
  for(const sheet of sheets){const base=nativeBase(sheet),ctx=attach(d,sheet,[]);
   const operand=ctx.bound.rows[0].binding.value*2,mode=ctx.bound.rows[0].binding.mode,b=base[d.slot];
   const result=mode==='upgrade'?Math.max(b,operand):mode==='downgrade'?Math.min(b,operand):mode==='override'?operand:NaN;
   assert.ok(Number.isSafeInteger(result));project(ctx,base,{...base,[d.slot]:result});realBases++;}
 }
}
for(const d of floors)for(const scenario of d.scenarios){
 const ctx=attach(d,sheets[0],scenario.selection);
 for(const rank of [0,2,4,6,8]){
  const values=Object.fromEntries(scenario.slots.map(s=>[s.slot,rank]));
  const expected=Object.fromEntries(scenario.slots.map(s=>[s.slot,s.fixtureCases.find(c=>c.base===rank).expected]));
  project(ctx,values,expected);
 }
 for(const sheet of sheets){const base=nativeBase(sheet),ctx=attach(d,sheet,scenario.selection);
  const expected={...base};for(const s of scenario.slots)expected[s.slot]=Math.max(base[s.slot],s.floor);
  project(ctx,base,expected);realBases++;}
}

runFoundryActorPreparationCases(sheets);
assert.ok(cases>0&&realBases>0&&roundTrips>0);
console.log(JSON.stringify({uniqueRuntimeShadowRoots:roots.size,isolatedDrafts:isolated.length,rankFloorDrafts:floors.length,projectorCases:cases,nativeBuilderFixtureBases:realBases,acquisitionChoiceRoundTrips:roundTrips,negativeChecks:negatives,traceRows,readinessPromotion:false}));
