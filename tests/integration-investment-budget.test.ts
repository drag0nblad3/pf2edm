import assert from 'node:assert/strict';
import catalog from '../src/data/compendium/runtime-worn-item-rules.json';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {activeWornItems,setWornItemRule,reviewedInvestmentUsage,setEidolonInvestment} from '../src/lib/rules/imports/wornItemModifiers';
import {expectedEidolonWeaponLinks} from '../src/lib/rules/imports/eidolonWeaponLink';
import type {CharacterSheet} from '../src/types/pf2e';
const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Summoner',5),subclassName:'Dragon Eidolon',attachCompanion:true,companionKind:'eidolon'});
const id='comb-comp-'+base.companions!.find(c=>c.kind==='eidolon')!.id;
const wrap='+1 Striking Handwraps of Mighty Blows';
const weapon={...base.weapons[0],id:'fixture-weapon',handsRequired:1 as const,potency:1,striking:1 as const,damageDice:2};
const seen=new Set<string>();
const generic=catalog.records.filter(i=>i.invested&&i.usage==='worn'&&!seen.has(i.name.toLowerCase())&&!!seen.add(i.name.toLowerCase())).slice(0,10);
assert.equal(generic.length,10);
const glove=catalog.records.find(i=>i.invested&&i.usage==='worngloves')!;
assert.ok(glove);
const sheet:CharacterSheet={...base,weapons:[weapon],equipment:[...generic.map(i=>i.name),glove.name,wrap],passiveItemBase:'pathbuilder-skill-perception-v1',wornItemRules:[]};
const fill=(count:number)=>generic.slice(0,count).reduce((pc,i)=>setWornItemRule(pc,i.id,true),sheet);
for(const kind of ['weapon','handwraps'] as const){
 const choice=kind==='weapon'?weapon.id:wrap;
 for(let n=0;n<=10;n++){
  const before=fill(n),selected=setEidolonInvestment(before,kind,choice);
  assert.equal(reviewedInvestmentUsage(selected).count,n<10?n+1:10);
  assert.equal(expectedEidolonWeaponLinks([selected]).has(id),n<10);
  if(n<10){
   const restored=JSON.parse(JSON.stringify(selected));
   assert.ok(expectedEidolonWeaponLinks([restored]).has(id));
   const cleared=setEidolonInvestment(selected,kind,undefined);
   assert.equal(reviewedInvestmentUsage(cleared).count,n);
   assert.ok(!expectedEidolonWeaponLinks([cleared]).has(id));
  }
 }
 const atLimit=setEidolonInvestment(fill(9),kind,choice);
 assert.strictEqual(setWornItemRule(atLimit,generic[9].id,true),atLimit);
 const stale={...atLimit,wornItemRules:[...atLimit.wornItemRules!,{sourceId:generic[9].id,invested:true}]};
 assert.equal(activeWornItems(stale).active.length,10);
 assert.equal(reviewedInvestmentUsage(stale).eidolonActive,false);
 assert.ok(reviewedInvestmentUsage(stale).issues.some(i=>i.includes('Investment limit')));
 assert.ok(!expectedEidolonWeaponLinks([stale]).has(id));
}
const withGlove=setWornItemRule(sheet,glove.id,true);
assert.strictEqual(setEidolonInvestment(withGlove,'handwraps',wrap),withGlove);
const withWrap=setEidolonInvestment(sheet,'handwraps',wrap);
assert.strictEqual(setWornItemRule(withWrap,glove.id,true),withWrap);
const staleGlove={...withWrap,wornItemRules:withGlove.wornItemRules};
assert.ok(reviewedInvestmentUsage(staleGlove).issues.some(i=>i.includes('Conflicting worn slot')));
assert.ok(!expectedEidolonWeaponLinks([staleGlove]).has(id));
assert.ok(expectedEidolonWeaponLinks([setEidolonInvestment(withGlove,'weapon',weapon.id)]).has(id));
const invalid={...fill(9),wornItemRules:[...fill(9).wornItemRules!,{sourceId:'unknown',invested:true}]};
assert.equal(reviewedInvestmentUsage(setEidolonInvestment(invalid,'weapon',weapon.id)).count,10);
console.log('Reviewed investment budget: 22 occupancy cases, symmetric activation, stale save, unknown item and glove slot conflicts passed.');

// Removing an item never refunds a daily investment, including reviewed sources.
const spentTen=fill(10);
const uninvested=setWornItemRule(spentTen,generic[0].id,false);
assert.equal(reviewedInvestmentUsage(uninvested).count,9);
assert.equal(uninvested.daily?.investmentsUsed,10);
assert.strictEqual(setEidolonInvestment(uninvested,'weapon',weapon.id),uninvested);
assert.strictEqual(setWornItemRule(uninvested,generic[0].id,true),uninvested);
