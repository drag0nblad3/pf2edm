// Actual builder option and slot-audit observations, not legal acquisitions.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {builderAncestryRouteObservations} from '../scripts/foundry-derived-acquisition-review.mjs';
import {BUILDER_ANCESTRIES,createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {auditClassFeatSlots} from '../src/lib/classFeatSlots';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const {acquisition,ancestryAccess,archetypeRoutes}=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const observations=builderAncestryRouteObservations(ancestryAccess,BUILDER_ANCESTRIES);
assert.equal(observations.summary.inputRoots,ancestryAccess.summary.inputRoots);
const byId=new Map(acquisition.records.map(r=>[r.id,r]));
let printingMatches=0,slotCases=0,materialized=0;
for(const r of [...observations.records,...archetypeRoutes.records]){
 const a=byId.get(r.id),f=lookupCompendiumFeat(r.name);
 assert.ok(f);assert.equal(digest(f),a.printing.compactFingerprint);printingMatches++;
}
for(const r of archetypeRoutes.records){
 for(const level of [1,2,3,4,5]){
  const d={...createRecommendedDraft('Fighter',level),selectedFeats:[r.name],freeArchetypeFeats:[]};
  const audit=auditClassFeatSlots(d),slot=audit.assigned.get(0);
  if(r.skill||level<r.level)assert.equal(slot,undefined);
  else {assert.ok(slot);assert.ok(slot.level>=r.level&&slot.level<=level);}
  slotCases++;
  if(slot){
   const sheet=buildCharacterSheetFromDraft(d),feat=sheet.feats.find(x=>x.name===r.name&&x.slot===slot.label);
   assert.ok(feat);assert.equal(feat.category,'Archetype');materialized++;
  }
 }
}
console.log('Native derived acquisition route observations '+JSON.stringify({ancestry:observations.summary,observedAncestryRoots:observations.records.filter(r=>r.status==='builder-option-observed').map(r=>({id:r.id,name:r.name,direct:r.direct.map(x=>x.builderOption).filter(Boolean),heritage:r.heritage.flatMap(x=>x.builderOptions)})),archetype:archetypeRoutes.summary,printingMatches,slotCases,materialized,authority:'fixture-observation-only'}));
