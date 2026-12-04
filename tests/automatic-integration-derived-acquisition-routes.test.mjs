// Actual builder option and slot-audit observations, not legal acquisitions.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {builderAncestryRouteObservations} from '../scripts/foundry-derived-acquisition-review.mjs';
import {BUILDER_ANCESTRIES,createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {checkFeatEligibility,contextFromCharacter} from '../src/lib/rulesFilter';
import {auditClassFeatSlots} from '../src/lib/classFeatSlots';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const {acquisition,ancestryAccess,archetypeRoutes,dedicationPrerequisites}=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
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

// The native eligibility filter is exercised against a pre-acquisition
// fixture, never a sheet whose candidate feat has already modified ranks.
// Passing this check is not proof of historical or legal acquisition.
const before=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',2),selectedFeats:[],freeArchetypeFeats:[]});
const ctxBase=contextFromCharacter(before);
let eligibleCases=0,negativeCases=0,opaqueCases=0;
for(const r of dedicationPrerequisites.records){
 const f=lookupCompendiumFeat(r.name);
 assert.equal(digest(f),r.printing.compactFingerprint);
 const ctx={...ctxBase,owned:new Set(),skills:Object.fromEntries(Object.keys(ctxBase.skills).map(k=>[k,0])),attributes:{str:0,dex:0,con:0,int:0,wis:0,cha:0}};
 for(const c of r.clauses){
  const s=c.shape;
  if(s.kind==='skill-rank-all')for(const k of s.skills)ctx.skills[k]=s.minRank;
  if(s.kind==='attribute-minimum')ctx.attributes[s.attribute]=s.minimum;
  if(s.kind==='exact-feat-printing-required'){assert.equal(digest(lookupCompendiumFeat(s.name)),s.printing.compactFingerprint);ctx.owned.add(s.name.toLowerCase());}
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
