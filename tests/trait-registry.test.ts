import assert from 'node:assert/strict';
import { normalizeTrait, normalizeTraits, hasTrait, traitCapabilities, flourishFrequency, TRAIT_REGISTRY } from '../src/lib/rules/traits/traitRegistry.ts';

assert.deepEqual(normalizeTrait('  Deadly 2d8 ','weapon').parameter,{kind:'dice',count:2,sides:8});
assert.deepEqual(normalizeTrait('Fatal Aim d12','weapon').parameter,{kind:'dice',count:1,sides:12});
assert.deepEqual(normalizeTrait('Two-Hand d10','weapon').parameter,{kind:'dice',count:1,sides:10});
assert.deepEqual(normalizeTrait('Reach 15 ft.','weapon').parameter,{kind:'feet',value:15});
assert.deepEqual(normalizeTrait('range-increment-60','weapon').parameter,{kind:'feet',value:60});
assert.deepEqual(normalizeTrait('range-30','weapon').parameter,{kind:'feet',value:30});
assert.deepEqual(normalizeTrait('reload-0','weapon').parameter,{kind:'count',value:0});
assert.deepEqual(normalizeTrait('Versatile P','weapon').parameter,{kind:'damage-type',value:'piercing'});
assert.equal(normalizeTrait('reach','weapon').status,'recognized');
assert.equal(normalizeTrait('fatal','weapon').status,'invalid-parameter');
assert.equal(normalizeTrait('fatal-2d8','weapon').status,'invalid-parameter');
assert.equal(normalizeTrait('thrown-0','weapon').status,'invalid-parameter');
assert.equal(normalizeTrait('deadly-d20','weapon').status,'invalid-parameter');
assert.equal(normalizeTrait('versatile-fire','weapon').status,'invalid-parameter');
assert.equal(normalizeTrait('not-agile','weapon').status,'unknown');
assert.equal(normalizeTrait('agile-looking','weapon').status,'unknown');
assert.equal(normalizeTrait('agile','action').status,'wrong-scope');
assert.equal(normalizeTrait('attack','creature').status,'wrong-scope');
assert.equal(normalizeTrait('spellshape','action').id,'spellshape');
assert.equal(normalizeTrait('metamagic','action').id,'metamagic'); // editions remain distinct
const duplicate = normalizeTraits(['AGILE','agile','Deadly d8','deadly-1d8'],'weapon');
assert.equal(duplicate.inputs.length,4);
assert.equal(duplicate.active.length,2);
assert.equal(traitCapabilities(duplicate).filter(c=>c.id==='agile-map').length,1);
assert.ok(hasTrait(duplicate,'agile'));
const conflict = normalizeTraits(['reach-10','reach-15','fatal-d10','fatal-d20','finesse'],'weapon');
assert.deepEqual(conflict.conflicts,['reach','fatal']);
assert.deepEqual(conflict.active.map(t=>t.id),['finesse']);
assert.equal(traitCapabilities(conflict).length,1);
assert.ok(!hasTrait(normalizeTraits(['agile'],'spell'),'agile'));
assert.ok(traitCapabilities(normalizeTraits(['attack','manipulate','flourish'],'action')).some(c=>c.id==='attack-history'));
assert.ok(traitCapabilities(normalizeTraits(['incapacitation'],'spell')).some(c=>c.id==='incapacitation-degree'));
assert.ok(traitCapabilities(normalizeTraits(['incapacitation'],'effect')).some(c=>c.id==='incapacitation-degree'));
assert.equal(traitCapabilities(normalizeTraits(['fighter','rare'],'feat')).length,0);
assert.equal(flourishFrequency('legacy'),'turn');
assert.equal(flourishFrequency('remaster'),'round');
for (const id of ['attack','manipulate','concentrate','move','agile','incapacitation','flourish','finesse','press','finisher','rage','auditory','visual','mental','emotion','fear','fortune','misfortune','linguistic','stance','sweep','forceful','deadly','fatal','poison','disease','bravado']) {
  assert.ok(TRAIT_REGISTRY.get(id)?.capabilities.length,id);
}
console.log('Trait normalization, scope, conflict, capability and edition fixtures passed.');

import { planTraitInheritance } from '../src/lib/rules/traits/traitInheritance.ts';
const plan=planTraitInheritance([
  {sourceId:'strike',scope:'action',traits:['attack','agile']},
  {sourceId:'sword',scope:'weapon',traits:['agile','AGILE','deadly-d8']},
  {sourceId:'fear-effect',scope:'effect',traits:['fear','mental','emotion']},
  {sourceId:'second-effect',scope:'effect',traits:['mental']},
  {sourceId:'special-action',scope:'action',traits:['flourish']},
], 'remaster');
assert.equal(plan.dispatch.filter(d=>d.capability==='agile-map').length,1);
assert.equal(plan.dispatch.find(d=>d.capability==='agile-map')?.sourceId,'sword');
assert.equal(plan.dispatch.filter(d=>d.capability==='effect-immunity').length,2);
assert.equal(plan.dispatch.find(d=>d.sourceId==='fear-effect')?.causes.length,3);
assert.equal(plan.dispatch.find(d=>d.capability==='flourish-frequency')?.frequency,'round');
assert.equal(plan.diagnostics[0].rejected[0].status,'wrong-scope');
assert.throws(()=>planTraitInheritance([
  {sourceId:'a',scope:'action',traits:['attack']},
  {sourceId:'a',scope:'action',traits:['move']},
], 'remaster'),/Duplicate trait subject/);
console.log('Trait dispatch grouping and source isolation fixtures passed.');

import { fromCoreTraitRefs, toCoreTraitRefs, projectActionTraits } from '../src/lib/rules/traits/coreProjection.ts';
import { actionTraitRequirements, effectTraitRequirements } from '../src/lib/rules/traits/applicability.ts';
assert.deepEqual(normalizeTrait('reach-0','weapon').parameter,{kind:'feet',value:0});
assert.equal(normalizeTrait('thrown','weapon').status,'recognized');
assert.equal(normalizeTrait('range-0','weapon').status,'invalid-parameter');
assert.equal(normalizeTrait('propulsive','weapon').status,'recognized');
assert.equal(normalizeTrait('mental','weapon').status,'recognized');
assert.equal(traitCapabilities(normalizeTraits(['mental','poison'],'weapon')).length,0);
assert.equal(traitCapabilities(normalizeTraits(['fear','flourish'],'feat')).length,0);
const typed=normalizeTraits(['deadly-2d8','reach-0','reload-0','versatile-s','thrown'],'weapon');
const wire=toCoreTraitRefs(typed);
assert.deepEqual(wire,[{id:'deadly',parameter:'2d8'},{id:'reach',parameter:0},{id:'reload',parameter:0},{id:'versatile',parameter:'slashing'},{id:'thrown'}]);
assert.deepEqual(toCoreTraitRefs(fromCoreTraitRefs(wire,'weapon')),wire);
assert.throws(()=>toCoreTraitRefs(normalizeTraits(['agile','unknown-tag'],'weapon')),/requires review/);
assert.throws(()=>toCoreTraitRefs(normalizeTraits(['reach-0','reach-15'],'weapon')),/requires review/);
assert.equal(fromCoreTraitRefs([{id:'agile',parameter:1}],'weapon').inputs[0].status,'unknown');
const spell=projectActionTraits(['attack','manipulate','fire','incapacitation','cantrip'],'spell');
assert.deepEqual(spell.action.active.map(t=>t.id),['attack','manipulate']);
assert.equal(spell.source.active.length,5);
const actionSet=normalizeTraits(['attack','press','finisher','auditory','stance'],'action');
const checks=actionTraitRequirements(actionSet,{onOwnTurn:false,affectedByMAP:true,attackLocked:true,hasPanache:true,finisherWeaponEligible:false,canProduceRequiredSound:true,inEncounter:false});
const results=Object.fromEntries(checks.map(c=>[c.ruleId,c.result]));
assert.deepEqual(results,{'trait:attack:finisher-lock':'not-met','trait:press:own-turn':'not-met','trait:press:map':'met','trait:finisher:panache':'met','trait:finisher:weapon':'not-met','trait:auditory:production':'met','trait:stance:encounter':'not-met'});
assert.equal(actionTraitRequirements(normalizeTraits(['press'],'action'),{})[0].result,'unresolved');
assert.deepEqual(effectTraitRequirements(normalizeTraits(['auditory','visual','linguistic'],'effect'),{targetCanHearEffect:false,targetCanSeeEffect:true}).map(r=>r.result),['not-met','met','unresolved']);
assert.equal(effectTraitRequirements(normalizeTraits(['sonic'],'effect'),{targetCanHearEffect:false}).length,0);
assert.equal(effectTraitRequirements(normalizeTraits(['visual'],'effect'),{targetCanSeeEffect:true,targetCanHearEffect:false})[0].result,'met');
console.log('Core projection, applicability, inventory-derived trait fixtures passed.');

const fear=normalizeTraits(['fear'],'effect');
assert.equal(fear.inputs.length,1);
assert.deepEqual(fear.active.map(t=>t.id),['fear','emotion','mental']);
assert.equal(fear.active.find(t=>t.id==='mental')?.impliedBy,'fear');
assert.deepEqual(normalizeTraits(['emotion'],'effect').active.map(t=>t.id),['emotion','mental']);
assert.deepEqual(normalizeTraits(['fear'],'weapon').active.map(t=>t.id),['fear']);
assert.deepEqual(normalizeTraits(['fear'],'feat').active.map(t=>t.id),['fear']);
assert.equal(planTraitInheritance([{sourceId:'fear',scope:'effect',traits:['fear']}],'remaster').dispatch.find(d=>d.capability==='effect-immunity')?.causes.length,3);
assert.equal(normalizeTraits(['frightened'],'effect').active.length,0); // condition name is not an effect trait
console.log('RAW same-subject trait implications passed.');
