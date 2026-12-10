import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lookupCompendiumSpell,reviewedAtomicDirectSaveSource} from '../src/lib/pf2eRulesCompendium';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {heightenSpell} from '../src/lib/spellcasting';
import {generateApprovedBasicSaveProfiles,generateReviewedBasicSaveProfile,primitiveBasicSaveApprovals} from '../scripts/primitive-reviewed-basic-save-profiles';
import catalog from '../src/data/compendium/runtime-spell-save-rules.json';
const archive=new Map(readFileSync(new URL('../data/pf2e-source/spells-001.jsonl',import.meta.url),'utf8').trim().split('\n').map(line=>{const s=JSON.parse(line);return [s.id,s] as const;}));
const profiles=generateApprovedBasicSaveProfiles(archive);
let validated=0;
for(const record of profiles){
 const published=catalog.records.find(r=>r.id===record.id);assert.ok(published);
 assert.deepEqual(published,record,'Committed profile differs from generated approved primitives');
 const source=archive.get(record.id),hit=lookupCompendiumSpell(source.name)!;assert.equal(hit.sourceId,record.id);
 const acquired=resolveSpellEntry(source.name,record.baseRank,source.system.traits.traditions.includes('arcane')?'arcane':'primal',record.baseRank*2);
 for(let rank=record.baseRank;rank<=10;rank++){
  const patch=record.ranks[String(rank)],spell=heightenSpell(acquired,rank);
  assert.deepEqual(spell.damageComponents,patch.damageComponents);assert.deepEqual(spell.saveOutcomes,patch.saveOutcomes);
  assert.equal(spell.rangeFt,record.rangeFt);assert.equal(spell.areaRadiusFt,record.area?.v);
  assert.equal(reviewedAtomicDirectSaveSource(spell,rank*2),record.id);
  assert.equal(reviewedAtomicDirectSaveSource({...spell,damageComponents:[{formula:'99d6',type:patch.damageType??'fire'}]},rank*2),undefined);
  validated++;
 }
 const approval=primitiveBasicSaveApprovals.find(a=>a.id===record.id)!;
 assert.throws(()=>generateReviewedBasicSaveProfile({...source,system:{...source.system,description:{value:'Changed rule'}}},approval),/fingerprint/);
 assert.throws(()=>generateReviewedBasicSaveProfile(source,{...approval,increment:'99d6'}),/Heightening|Unsupported approved profile/);
 if(approval.explicitConditions){
  assert.throws(()=>generateReviewedBasicSaveProfile(source,{...approval,explicitConditions:{...approval.explicitConditions,failure:[{id:'conditions:forged',name:'Prone'}]}}),/Unknown condition/);
  if(!approval.basicWithRiders&&!approval.rankedPersistent&&!approval.explicitPersistent)assert.throws(()=>generateReviewedBasicSaveProfile(source,{...approval,explicitConditions:undefined}),/Unsupported source mechanics|Unsupported approved profile/);
  else assert.notDeepEqual(generateReviewedBasicSaveProfile(source,{...approval,explicitConditions:undefined}),record,'Omitted riders cannot match the independent committed profile');
 }
 const flat=approval.basicFlatPersistent;
 if(flat){
  assert.throws(()=>generateReviewedBasicSaveProfile(source,{...approval,basicFlatPersistent:{...flat,increment:'2'}}),/Heightening differs/);
  assert.throws(()=>generateReviewedBasicSaveProfile(source,{...approval,basicFlatPersistent:undefined}),/Heightening differs/);
  assert.throws(()=>generateReviewedBasicSaveProfile(source,{...approval,basicFlatPersistent:{...flat,packetId:approval.packetId!}}),/Unsupported independently reviewed flat persistent packet/);
 }
 if(approval.additionalInitial){
  assert.throws(()=>generateReviewedBasicSaveProfile(source,{...approval,additionalInitial:[]}),/Heightening differs/);
  assert.throws(()=>generateReviewedBasicSaveProfile(source,{...approval,additionalInitial:[{packetId:approval.packetId!,type:approval.type!,baseFormula:approval.baseFormula!,increment:approval.increment!}]}),/Unsupported or duplicate/);
  assert.throws(()=>generateReviewedBasicSaveProfile(source,{...approval,emptyHeighteningKeys:[]}),/Heightening differs/);
  assert.throws(()=>generateReviewedBasicSaveProfile(source,{...approval,emptyHeighteningKeys:['0','2','3']}),/Unsupported or duplicate/);
 }
 if(approval.rankedPersistent){
  assert.notDeepEqual(generateReviewedBasicSaveProfile(source,{...approval,rankedPersistent:{}}),record,'Omitted rank-scaled rider cannot match committed profile');
  assert.throws(()=>generateReviewedBasicSaveProfile(source,{...approval,rankedPersistent:{criticalSuccess:[{formula:'1d4',type:'fire',increment:'1d4'}]}}),/Unsupported persistent rider/);
 }
 if(approval.explicitPersistent){
  assert.throws(()=>generateReviewedBasicSaveProfile(source,{...approval,explicitPersistent:{...approval.explicitPersistent,criticalSuccess:[{formula:'1',type:'bleed'}]}}),/Unsupported persistent rider/);
  assert.notDeepEqual(generateReviewedBasicSaveProfile(source,{...approval,explicitPersistent:{}}),record,'Omitted persistent riders cannot match committed profile');
 }
}
assert.equal(validated,125);
console.log('S2 primitive-to-canonical production profiles: '+validated+' rank rows verified, exact all-rank gateway admissions and acquisition');

 // Source-specific policy now lives entirely in reviewed data. A different
 // approved source can be added without modifying any runtime TypeScript.
import {parseReviewedDirectSaveAdmissions,directSaveAdmissionMatches,reviewedAtomicDirectSaveRanks} from '../src/lib/rules/integration/reviewedDirectSaveRanks';
import admissionData from '../src/data/compendium/reviewed-direct-save-admission.json';
const admissions=parseReviewedDirectSaveAdmissions(admissionData);
assert.equal(directSaveAdmissionMatches(admissions,'spells:4koZzrnMXhhosn0D',3),true);
assert.deepEqual(reviewedAtomicDirectSaveRanks['spells:b5BQbwmuBhgPXTyi'],[1,2,3]);
assert.deepEqual(reviewedAtomicDirectSaveRanks['spells:Ru9v8U9IRk3LtWx8'],[2,3]);
for(const a of primitiveBasicSaveApprovals){
 assert.equal(directSaveAdmissionMatches(admissions,a.id,a.baseRank,a.fingerprint),true);
 assert.equal(directSaveAdmissionMatches(admissions,a.id,a.baseRank,'0'.repeat(64)),false);
 assert.equal(directSaveAdmissionMatches(admissions,a.id,a.baseRank),false);
 assert.deepEqual(reviewedAtomicDirectSaveRanks[a.id],Array.from({length:11-a.baseRank},(_,i)=>a.baseRank+i));
}
const fixture={id:'spells:FixtureOnly',ranks:[1,3],kind:'primitive-reviewed-profile',profileFingerprint:'a'.repeat(64)};
const parsed=parseReviewedDirectSaveAdmissions({schemaVersion:1,records:[fixture]});
assert.equal(directSaveAdmissionMatches(parsed,fixture.id,3,fixture.profileFingerprint),true);
assert.equal(directSaveAdmissionMatches(parsed,fixture.id,2,fixture.profileFingerprint),false);
assert.equal(directSaveAdmissionMatches(parsed,'spells:Other',3,fixture.profileFingerprint),false);
for(const records of [[fixture,fixture],[{...fixture,ranks:[0]}],[{...fixture,ranks:[1,1]}],[{...fixture,profileFingerprint:'stale'}],[{...fixture,kind:'legacy-reviewed-profile'}]])
 assert.throws(()=>parseReviewedDirectSaveAdmissions({schemaVersion:1,records}));
console.log('Direct-save gateway reads validated independent data admission, rejecting stale fingerprints and unauthorized ranks');

import './rules-primitive-heightened-save.cases';

import {reconcileReviewedSaveWiring} from '../scripts/primitive-reviewed-save-wiring';
const exact=reconcileReviewedSaveWiring(catalog,admissionData,profiles);
assert.ok(exact.report.every(r=>r.status==='unchanged'));
assert.deepEqual(exact.catalog,catalog);assert.deepEqual(exact.admissions,admissionData);
const candidateProfile=profiles[0],id=candidateProfile.id;
const legacyCatalog={...catalog,records:catalog.records.map(r=>r.id===id?Object.fromEntries(Object.entries(r).filter(([k])=>k!=='primitiveReviewFingerprint')):r)};
const legacyAdmissions={...admissionData,records:admissionData.records.map(r=>r.id===id?{id,ranks:[candidateProfile.baseRank],kind:'legacy-reviewed-profile'}:r)};
const original=JSON.stringify([legacyCatalog,legacyAdmissions]);
const staged=reconcileReviewedSaveWiring(legacyCatalog,legacyAdmissions,[candidateProfile]);
assert.equal(staged.report[0].status,'ready-to-stage');assert.equal(staged.report[0].additionalRanks,10-candidateProfile.baseRank);
assert.deepEqual(staged.catalog,catalog);assert.deepEqual(staged.admissions,admissionData);
assert.equal(JSON.stringify([legacyCatalog,legacyAdmissions]),original);
const collision={...legacyCatalog,records:legacyCatalog.records.map(r=>r.id===id?{...r,rangeFt:999}:r)};
const blocked=reconcileReviewedSaveWiring(collision,legacyAdmissions,[candidateProfile]);
assert.equal(blocked.report[0].status,'blocked');assert.deepEqual(blocked.catalog,collision);assert.deepEqual(blocked.admissions,legacyAdmissions);
const newCatalog={...catalog,records:catalog.records.filter(r=>r.id!==id)};
const newAdmissions={...admissionData,records:admissionData.records.filter(r=>r.id!==id)};
const added=reconcileReviewedSaveWiring(newCatalog,newAdmissions,[candidateProfile]);
assert.equal(added.report[0].status,'ready-to-stage');assert.equal(added.catalog.records.length,catalog.records.length);
assert.equal(added.report[0].additionalRanks,11-candidateProfile.baseRank);
assert.equal(reconcileReviewedSaveWiring(added.catalog,added.admissions,[candidateProfile]).report[0].status,'unchanged');
assert.throws(()=>reconcileReviewedSaveWiring(catalog,admissionData,[candidateProfile,candidateProfile]),/Duplicate/);
console.log('Staged reviewed wiring is deterministic, idempotent, fail-closed on conflicting payloads and preserves unrelated records');
