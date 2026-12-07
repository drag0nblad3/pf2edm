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
  assert.equal(reviewedAtomicDirectSaveSource({...spell,damageComponents:[{formula:'99d6',type:patch.damageType}]},rank*2),undefined);
  validated++;
 }
 const approval=primitiveBasicSaveApprovals.find(a=>a.id===record.id)!;
 assert.throws(()=>generateReviewedBasicSaveProfile({...source,system:{...source.system,description:{value:'Changed rule'}}},approval),/fingerprint/);
 assert.throws(()=>generateReviewedBasicSaveProfile(source,{...approval,increment:'99d6'}),/Heightening|Unsupported approved profile/);
 if(approval.explicitConditions){
  assert.throws(()=>generateReviewedBasicSaveProfile(source,{...approval,explicitConditions:{failure:[{id:'conditions:forged',name:'Prone'}]}}),/Unknown condition/);
  assert.throws(()=>generateReviewedBasicSaveProfile(source,{...approval,explicitConditions:undefined}),/Unsupported source mechanics|Unsupported approved profile/);
 }
}
assert.equal(validated,90);
console.log('S2 primitive-to-canonical production profiles: '+validated+' rank rows verified, exact all-rank gateway admissions and acquisition');

 // Source-specific policy now lives entirely in reviewed data. A different
 // approved source can be added without modifying any runtime TypeScript.
import {parseReviewedDirectSaveAdmissions,directSaveAdmissionMatches,reviewedAtomicDirectSaveRanks} from '../src/lib/rules/integration/reviewedDirectSaveRanks';
import admissionData from '../src/data/compendium/reviewed-direct-save-admission.json';
const admissions=parseReviewedDirectSaveAdmissions(admissionData);
assert.equal(admissions.size,20);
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
