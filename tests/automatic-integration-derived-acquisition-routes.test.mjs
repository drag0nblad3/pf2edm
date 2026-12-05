// Actual builder option and slot-audit observations, not legal acquisitions.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {builderAncestryRouteObservations} from '../scripts/foundry-derived-acquisition-review.mjs';
import {BUILDER_ANCESTRIES,createRecommendedDraft,buildCharacterSheetFromDraft,auditDraftArchetypes} from '../src/lib/pf2eBuilderData';
import {checkFeatEligibility,contextFromCharacter} from '../src/lib/rulesFilter';
import {auditClassFeatSlots} from '../src/lib/classFeatSlots';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
 // Review reports fingerprint the immutable compact snapshot. Runtime lookups
 // enrich that exact record with a separately verified source-ID supplement.
 const compactFeats=JSON.parse(fs.readFileSync(new URL('../src/data/compendium/feats.json',import.meta.url),'utf8'));
 const featLinks=JSON.parse(fs.readFileSync(new URL('../src/data/compendium/feats-source-links.json',import.meta.url),'utf8'));
 function assertPrinting(runtime,printing){
  assert.ok(runtime);
  assert.ok(Object.hasOwn(compactFeats,printing.compactKey),'Missing reviewed compact key '+printing.compactKey);
  const raw=compactFeats[printing.compactKey];
  assert.equal(digest(raw),printing.compactFingerprint,'Immutable printing fingerprint '+printing.compactKey);
  const sourceId=raw.sourceId??(Object.hasOwn(featLinks.matches,printing.compactKey)?featLinks.matches[printing.compactKey]:undefined);
  assert.deepEqual(runtime,sourceId?{...raw,sourceId}:raw,'Runtime printing and source identity '+printing.compactKey);
  if(sourceId)assert.ok(printing.matchingIds.includes(sourceId),'Source identity is not in the independently reviewed printing candidates '+printing.compactKey);
 }

const {acquisition,ancestryAccess,archetypeRoutes,dedicationPrerequisites,derivedPolicy}=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const observations=builderAncestryRouteObservations(ancestryAccess,BUILDER_ANCESTRIES);
assert.equal(observations.summary.inputRoots,ancestryAccess.summary.inputRoots);
const byId=new Map(acquisition.records.map(r=>[r.id,r]));
let printingMatches=0,slotCases=0,materialized=0,prerequisiteBlocked=0;
for(const r of [...observations.records,...archetypeRoutes.records]){
 const a=byId.get(r.id),f=lookupCompendiumFeat(r.name);
 assertPrinting(f,a.printing);printingMatches++;
}
for(const r of archetypeRoutes.records){
 for(const level of [1,2,3,4,5]){
  const d={...createRecommendedDraft('Fighter',level),selectedFeats:[r.name],freeArchetypeFeats:[]};
  const audit=auditClassFeatSlots(d),slot=audit.assigned.get(0);
  if(r.skill||level<r.level)assert.equal(slot,undefined);
  else {assert.ok(slot);assert.ok(slot.level>=r.level&&slot.level<=level);}
  slotCases++;
  if(slot){
   // A slot is not an acquisition: the shared archetype audit must also accept the pick
   // (prerequisites, dedication lock). Blocked picks never materialize.
   const accepted=auditDraftArchetypes(d).accepted.some(p=>p.route==='class'&&p.index===0);
   const sheet=buildCharacterSheetFromDraft(d),feat=sheet.feats.find(x=>x.name===r.name&&x.slot===slot.label);
   if(accepted){assert.ok(feat);assert.equal(feat.category,'Archetype');materialized++;}
   else {assert.equal(feat,undefined);prerequisiteBlocked++;}
  }
 }
}
console.log('Native derived acquisition route observations '+JSON.stringify({ancestry:observations.summary,observedAncestryRoots:observations.records.filter(r=>r.status==='builder-option-observed').map(r=>({id:r.id,name:r.name,direct:r.direct.map(x=>x.builderOption).filter(Boolean),heritage:r.heritage.flatMap(x=>x.builderOptions)})),archetype:archetypeRoutes.summary,printingMatches,slotCases,materialized,prerequisiteBlocked,authority:'fixture-observation-only'}));

// The native eligibility filter is exercised against a pre-acquisition
// fixture, never a sheet whose candidate feat has already modified ranks.
// Passing this check is not proof of historical or legal acquisition.
const before=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',2),selectedFeats:[],freeArchetypeFeats:[]});
const ctxBase=contextFromCharacter(before);
let eligibleCases=0,negativeCases=0,opaqueCases=0;
for(const r of dedicationPrerequisites.records){
 const f=lookupCompendiumFeat(r.name);
 assertPrinting(f,r.printing);
 const ctx={...ctxBase,owned:new Set(),skills:Object.fromEntries(Object.keys(ctxBase.skills).map(k=>[k,0])),attributes:{str:0,dex:0,con:0,int:0,wis:0,cha:0}};
 for(const c of r.clauses){
  const s=c.shape;
  if(s.kind==='skill-rank-all')for(const k of s.skills)ctx.skills[k]=s.minRank;
  if(s.kind==='attribute-minimum')ctx.attributes[s.attribute]=s.minimum;
  if(s.kind==='exact-feat-printing-required'){assertPrinting(lookupCompendiumFeat(s.name),s.printing);ctx.owned.add(s.name.toLowerCase());}
 }
 if(r.status==='unresolved-prerequisite-prose'){
  assert.notEqual(checkFeatEligibility(f,ctx,{slotLevel:r.level}).status,'ok');opaqueCases++;continue;
 }
 assert.equal(checkFeatEligibility(f,ctx,{slotLevel:r.level}).status,'ok',r.name);eligibleCases++;
 assert.equal(checkFeatEligibility(f,{...ctx,owned:new Set([...ctx.owned,r.name.toLowerCase()])},{slotLevel:r.level}).status,'blocked');negativeCases++;
 assert.equal(checkFeatEligibility(f,ctx,{slotLevel:r.level-1}).status,'blocked');negativeCases++;
 const previous=r.name==='Medic Dedication'?'runescarred dedication':'medic dedication';
 assert.equal(checkFeatEligibility(f,{...ctx,owned:new Set([...ctx.owned,previous])},{slotLevel:r.level}).status,'blocked');negativeCases++;
 for(const c of r.clauses){
  const s=c.shape;
  if(s.kind==='skill-rank-all')for(const k of s.skills){
   assert.equal(checkFeatEligibility(f,{...ctx,skills:{...ctx.skills,[k]:s.minRank-2}},{slotLevel:r.level}).status,'blocked',r.name+' '+k);negativeCases++;
  }
  if(s.kind==='attribute-minimum'){
   assert.equal(checkFeatEligibility(f,{...ctx,attributes:{...ctx.attributes,[s.attribute]:s.minimum-1}},{slotLevel:r.level}).status,'blocked');negativeCases++;
  }
  if(s.kind==='exact-feat-printing-required'){
   assert.equal(checkFeatEligibility(f,{...ctx,owned:new Set([...ctx.owned].filter(x=>x!==s.name.toLowerCase()))},{slotLevel:r.level}).status,'blocked');negativeCases++;
  }
 }
}
assert.equal(eligibleCases,dedicationPrerequisites.summary.boundedPrerequisiteRoots);
assert.equal(opaqueCases,dedicationPrerequisites.summary.unresolvedRoots);
const vandal=observations.records.find(r=>r.id==='feats:7ZwXUlnqjj9zEYbO');
assert.ok(vandal?.direct.some(x=>x.builderOption==='Goblin'));
const vf=lookupCompendiumFeat(vandal.name);
const goblin={...ctxBase,level:5,ancestry:'Goblin',heritage:'Snow Goblin',owned:new Set()};
assert.equal(checkFeatEligibility(vf,goblin,{slotLevel:4}).status,'blocked');
assert.equal(checkFeatEligibility(vf,{...goblin,ancestry:'Human',heritage:'Versatile Human'},{slotLevel:5}).status,'blocked');
console.log('Native dedication prerequisite fixtures '+JSON.stringify({eligibleCases,negativeCases,opaqueCases,vandalSource:vandal.source,vandalPrinting:vandal.printing,authority:'fixture-only-no-legal-acquisition'}));

import {reviewFirstDedicationRequest,firstDedicationFixtureRequest} from '../scripts/foundry-dedication-history-review.mjs';
let historyCases=0,historyNegative=0;
for(const r of dedicationPrerequisites.records.filter(r=>r.status==='bounded-prerequisite-fixture-review')){
 const req=firstDedicationFixtureRequest(r),result=reviewFirstDedicationRequest(r,req);
 assert.equal(result.status,'first-dedication-history-fixture-candidate');historyCases++;
 const mutations=[
  x=>{x.source={...x.source,fingerprint:'0'.repeat(64)}},
  x=>{x.before.ownerId='other'},
  x=>{x.before.sequence=x.sequence},
  x=>{x.before.complete=false},
  x=>{x.before.provenance='current-sheet'},
  x=>{x.before.variant='free-archetype'},
  x=>{x.slot.kind='free-archetype'},
  x=>{x.slot.restriction='class'},
  x=>{x.before.usedSlotIds=[x.slot.slotId]},
  x=>{x.slot.level=1},
  x=>{x.before.access={status:'unknown'}},
  x=>{x.before.owned.push({source:r.source,compactFingerprint:r.printing.compactFingerprint,acquisitionId:'duplicate',sequence:0,dedication:true})}
 ];
 for(const c of r.clauses){
  const q=c.shape;
  if(q.kind==='skill-rank-all')for(const k of q.skills){mutations.push(x=>{delete x.before.skills[k]});mutations.push(x=>{x.before.skills[k]=q.minRank-2});}
  if(q.kind==='attribute-minimum'){mutations.push(x=>{delete x.before.attributes[q.attribute]});mutations.push(x=>{x.before.attributes[q.attribute]=q.minimum-1});}
  if(q.kind==='exact-feat-printing-required'){mutations.push(x=>{x.before.owned=[]});mutations.push(x=>{x.before.owned[0].source={...x.before.owned[0].source,fingerprint:'0'.repeat(64)}});}
 }
 for(const mutate of mutations){const x=JSON.parse(JSON.stringify(req));mutate(x);const y=reviewFirstDedicationRequest(r,x);assert.equal(y.status,'blocked-history-review',r.name);assert.ok(y.issues.length);assert.equal(y.readiness.runtimeBound,false);historyNegative++;}
 const restored=JSON.parse(JSON.stringify(req));assert.deepEqual(reviewFirstDedicationRequest(r,restored),result);
}
console.log('First dedication history fixtures '+JSON.stringify({historyCases,historyNegative,authority:'fixture-only-no-legal-acquisition'}));

// Native builder-derived pre-acquisition fixtures. Do not pass fabricated
// numeric facts into this layer. Only the independent fixture review can
// supply exact source authority; builder name matching alone cannot.
import {applyReviewedFeatAcquisitions,collectStampedFeatSources,featSelectionKey} from '../src/lib/rules/integration/persistedFeatSources';
import {bindReviewedDerivedRoots} from '../src/lib/rules/core/reviewedDerivedRoots';
import {projectOwnedDerived} from '../src/lib/rules/core/ownedDerivedAlterations';
const rankDrafts=new Map(derivedPolicy.rankFloors.records.filter(r=>r.status==='rank-floor-composition-shadow-draft').map(r=>[r.id,r]));
const rankBase=sheet=>({...Object.fromEntries(Object.entries(sheet.skills).map(([k,v])=>['rank:'+k,v.profRank])),
 'rank:perception':sheet.perception-sheet.attributes.wis-sheet.level,
 'rank:fortitude':sheet.saves.fortitude-sheet.attributes.con-sheet.level,
 'rank:reflex':sheet.saves.reflex-sheet.attributes.dex-sheet.level,
 'rank:will':sheet.saves.will-sheet.attributes.wis-sheet.level});
let projectionCases=0,projectionChanged=0,projectionNegatives=0;
let builderHistoryCases=0,builderStampCases=0,builderRejections=0;
for(const r of dedicationPrerequisites.records.filter(r=>r.status==='bounded-prerequisite-fixture-review')){
 const d=createRecommendedDraft(r.name==='Necromancer Dedication'?'Wizard':'Fighter',2);
 d.name='Historical acquisition fixture';d.selectedFeats=[];d.freeArchetypeFeats=[];d.reviewedGeneralChoices=[];
 const requiredSkills=r.clauses.flatMap(c=>c.shape.kind==='skill-rank-all'?c.shape.skills:[]);
 d.trainedSkills=[...new Set([...d.trainedSkills,...requiredSkills])];
 if(r.name==='Medic Dedication'){d.backgroundName='Field Medic';d.backgroundFixedBoost='con';d.backgroundFreeBoost='wis';}
 const pre=buildCharacterSheetFromDraft(d);
 assert.ok(!pre.feats.some(f=>f.name===r.name||/ dedication$/i.test(f.name)));
 const candidate=lookupCompendiumFeat(r.name);
 assertPrinting(candidate,r.printing);
 const req=firstDedicationFixtureRequest(r);
 req.ownerId=pre.id;req.before.ownerId=pre.id;req.slot.ownerId=pre.id;
 req.before.skills=Object.fromEntries(Object.entries(pre.skills).map(([k,v])=>[k,v.profRank]));
 req.before.attributes={...pre.attributes};
 const preApprovals=[];
 for(const c of r.clauses.filter(c=>c.shape.kind==='exact-feat-printing-required')){
  const q=c.shape, matches=pre.feats.filter(f=>f.name===q.name);
  assert.equal(matches.length,1);
  assertPrinting(lookupCompendiumFeat(q.name),q.printing);
  const owned=req.before.owned.find(o=>o.source.documentId===q.source.documentId);
  preApprovals.push({...q.source,ownerId:pre.id,acquisitionId:owned.acquisitionId,selectionKey:featSelectionKey(matches[0])});
 }
 const preLinked=applyReviewedFeatAcquisitions(pre,preApprovals);assert.ok(preLinked.ok);
 const preStamps=collectStampedFeatSources(preLinked.sheet,preApprovals);assert.equal(preStamps.issues.length,0);
 assert.equal(preStamps.sources.length,preApprovals.length);
 // Explicit fixture authorization only: observed prerequisite rows are
 // stamped through the existing trusted boundary, not auto-approved by it.
 const withCandidate={...d,selectedFeats:[r.name]};
 const audit=auditClassFeatSlots(withCandidate);
 const slot=audit.assigned.get(0);assert.ok(slot&&slot.level===2&&!slot.restriction);
 assert.ok(!auditClassFeatSlots(d).assigned.size);
 req.slot.slotId=slot.label;
 req.before.usedSlotIds=[];
 const reviewed=reviewFirstDedicationRequest(r,req);
 assert.equal(reviewed.status,'first-dedication-history-fixture-candidate',r.name+' '+reviewed.issues.join(','));
 builderHistoryCases++;
 const post={...buildCharacterSheetFromDraft(withCandidate),id:pre.id};
 const matches=post.feats.filter(f=>f.name===r.name&&f.category==='Archetype'&&f.slot===slot.label);
 assert.equal(matches.length,1);
 const approval={...r.source,ownerId:pre.id,acquisitionId:req.acquisitionId,selectionKey:featSelectionKey(matches[0])};
 const linked=applyReviewedFeatAcquisitions(post,[...preApprovals,approval]);assert.ok(linked.ok);
 const saved=JSON.parse(JSON.stringify(linked.sheet));
 const stamped=collectStampedFeatSources(saved,[...preApprovals,approval]);assert.equal(stamped.issues.length,0);
 assert.equal(stamped.sources.filter(x=>x.acquisition.documentId===r.id&&x.fingerprint===r.source.fingerprint).length,1);
 builderStampCases++;
 // The same actual builder selection and serialized acquisition are consumed
 // by the existing projector, rather than inventing a second dummy feat.
 const draft=rankDrafts.get(r.id);
 assert.ok(draft,r.name);
 assert.equal(draft.fingerprint,r.source.fingerprint);
 assert.equal(draft.archiveFingerprint,r.source.archiveFingerprint);
 assert.deepEqual(draft.inventory,byId.get(r.id).inventory);
 assert.equal(draft.scenarios.length,1);
 const scenario=draft.scenarios[0];assert.deepEqual(scenario.selection,[]);
 const root={source:draft.source,revision:draft.revision,fingerprint:draft.fingerprint,
  reviewId:'fixture-only:historical:'+r.id,inventory:draft.inventory,
  rows:draft.rows.map(row=>({id:row.id,rawFingerprint:row.rawFingerprint,evidence:'Historical native builder fixture; not production ownership review',
   ...(row.disposition==='disabled'?{disposition:'disabled'}:{disposition:'disjoint',binding:row.binding})}))};
 assert.ok(draft.rows.every(row=>row.disposition==='disabled'||row.binding));
 const own=stamped.sources.filter(x=>x.acquisition.documentId===r.id);
 const bound=bindReviewedDerivedRoots(saved.id,own,[],[root]);
 assert.deepEqual(bound.issues,[],r.name);
 const scope={context:{actorId:saved.id,targetIds:[],source:root.source,actionId:'fixture:historical-derived',traits:{},options:[],facts:{}},selectors:[],knownOptions:[],completeTraits:[]};
 const values=rankBase(pre),expected={...values};
 for(const s of scenario.slots){assert.ok([0,2,4,6,8].includes(values[s.slot]),s.slot);expected[s.slot]=Math.max(values[s.slot],s.floor);}
 const snapshot={ownerId:saved.id,phase:'applyAEs',provenance:'fresh-native',values};
 const projected=projectOwnedDerived(snapshot,scope,bound.rows);
 assert.deepEqual(projected.issues,[],r.name);assert.deepEqual(projected.values,expected);
 assert.deepEqual(snapshot.values,rankBase(pre));assert.equal(projected.trace.length,bound.rows.length);
 projectionCases++;if(digest(values)!==digest(expected))projectionChanged++;
 // A missing selection must not produce any mechanics. A baked or unknown
 // base must fail atomically instead of granting the feat twice.
 const removed=collectStampedFeatSources({...saved,feats:saved.feats.filter(f=>f.name!==r.name)},[...preApprovals,approval]);
 assert.equal(removed.sources.filter(x=>x.acquisition.documentId===r.id).length,0);projectionNegatives++;
 for(const provenance of ['baked','unknown']){
  const reject=projectOwnedDerived({...snapshot,provenance},scope,bound.rows);
  assert.ok(reject.issues.length);assert.deepEqual(reject.values,values);assert.deepEqual(reject.trace,[]);projectionNegatives++;
 }
 const foreign=bindReviewedDerivedRoots('foreign',own,[],[root]);
 // Shared binder deliberately filters acquisitions from other actors without error.
 assert.deepEqual(foreign.issues,[]);assert.deepEqual(foreign.rows,[]);assert.deepEqual(foreign.nativeOwnedOccurrenceIds,[]);projectionNegatives++;
 for(const approvals of [preApprovals,[...preApprovals,{...approval,ownerId:'foreign'}],[...preApprovals,{...approval,fingerprint:'0'.repeat(64)}]]){
  const rejected=collectStampedFeatSources(saved,approvals);assert.ok(rejected.issues.length);assert.equal(rejected.sources.length,0);builderRejections++;
 }
}
assert.equal(builderHistoryCases,dedicationPrerequisites.summary.boundedPrerequisiteRoots);
console.log('Native builder historical acquisition fixtures '+JSON.stringify({builderHistoryCases,builderStampCases,builderRejections,authority:'fixture-only-not-legal-acquisition'}));

assert.equal(projectionCases,builderHistoryCases);
console.log('Historical dedication derived projection '+JSON.stringify({projectionCases,projectionChanged,projectionNegatives,authority:'fixture-only-no-production-overlap-review'}));
