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
const checks=actionTraitRequirements(actionSet,{onOwnTurn:false,affectedByMAP:true,attackLocked:true,hasPanache:true,finisherRequiresEligibleWeapon:true,finisherWeaponEligible:false,canProduceRequiredSound:true,inEncounter:false});
const results=Object.fromEntries(checks.map(c=>[c.ruleId,c.result]));
assert.deepEqual(results,{'trait:attack:finisher-lock':'not-met','trait:press:own-turn':'not-met','trait:press:map':'met','trait:finisher:panache':'met','trait:finisher:weapon':'not-met','trait:auditory:production':'met','trait:stance:encounter':'not-met','trait:stance:cooldown':'unresolved'});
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

import { weaponTraitProfile } from '../src/lib/rules/traits/weaponProfile.ts';
import type { WeaponTraitFacts, WeaponAttackHistory } from '../src/lib/rules/traits/weaponProfile.ts';
import { incapacitationDirective } from '../src/lib/rules/traits/incapacitation.ts';
const weaponFacts:WeaponTraitFacts={mode:'melee',weaponId:'a',weaponTypeId:'sword',actorId:'pc',targetId:'t2',turnId:'3:pc',onOwnTurn:true,grip:'one-hand',baseDamageType:'slashing',baseDie:6,reachFeet:5};
const weaponHistory:WeaponAttackHistory[]=[
  {actorId:'pc',turnId:'2:pc',weaponId:'a',weaponTypeId:'sword',targetId:'t2',outcome:'success'},
  {actorId:'pc',turnId:'3:pc',weaponId:'a',weaponTypeId:'sword',targetId:'t1',outcome:'failure'},
  {actorId:'enemy',turnId:'3:pc',weaponId:'a',weaponTypeId:'sword',targetId:'t2',outcome:'success'},
  {actorId:'pc',turnId:'3:pc',weaponId:'b',weaponTypeId:'sword',targetId:'t1',outcome:'success'},
];
const weaponTags=['agile','finesse','sweep','forceful','backswing','twin','deadly-2d8','two-hand-d10','versatile-p','trip'];
const w=weaponTraitProfile(weaponTags,weaponFacts,weaponHistory);
assert.equal(w.usable,true);
assert.deepEqual(w.attackAttributes,['str','dex']);
assert.equal(w.damageAttribute,'strength');
assert.equal(w.agile,true);
assert.equal(w.normalDie,6);
assert.deepEqual(w.deadly,{kind:'dice',count:2,sides:8});
assert.deepEqual(w.damageTypes,['slashing','piercing']);
assert.deepEqual(w.history,{sameWeaponAttempts:1,sweep:true,forceful:true,backswing:true,twin:true});
assert.deepEqual(w.maneuverTraits,['trip']);
assert.equal(weaponTraitProfile(weaponTags,{...weaponFacts,grip:'two-hand'},weaponHistory).normalDie,10);
assert.deepEqual(weaponTraitProfile(weaponTags,{...weaponFacts,onOwnTurn:false},weaponHistory).history,{sameWeaponAttempts:0,sweep:false,forceful:false,backswing:false,twin:false});
assert.equal(weaponTraitProfile(weaponTags,{...weaponFacts,targetId:'t1'},weaponHistory).history.sweep,false);
assert.equal(weaponTraitProfile(weaponTags,weaponFacts,[...weaponHistory,{...weaponHistory[1],outcome:'success'}]).history.backswing,false);
assert.equal(weaponTraitProfile(['reach-0'],weaponFacts,[]).reach,0);
assert.equal(weaponTraitProfile(['reach'],{...weaponFacts,reachFeet:undefined},[]).usable,false);
const ranged={...weaponFacts,mode:'ranged' as const,rangeIncrementFeet:60};
assert.deepEqual(weaponTraitProfile(['brutal'],ranged,[]).attackAttributes,['str']);
assert.equal(weaponTraitProfile(['finesse'],ranged,[]).damageAttribute,'none');
assert.equal(weaponTraitProfile(['propulsive'],ranged,[]).damageAttribute,'propulsive-strength');
assert.equal(weaponTraitProfile(['fatal-aim-d12'],ranged,[]).fatalDie,undefined);
assert.equal(weaponTraitProfile(['fatal-aim-d12'],{...ranged,grip:'two-hand'},[]).fatalDie,12);
assert.equal(weaponTraitProfile(['reload-0'],ranged,[]).reloadActions,0);
assert.equal(weaponTraitProfile(['range-30'],{...ranged,rangeIncrementFeet:undefined},[]).fixedRange,30);
assert.equal(weaponTraitProfile(['range-30'],ranged,[]).usable,false);
const thrown=weaponTraitProfile(['thrown-20','finesse'],{...weaponFacts,mode:'thrown'},[]);
assert.deepEqual(thrown.attackAttributes,['dex']);
assert.equal(thrown.damageAttribute,'strength');
assert.equal(thrown.range,20);
assert.equal(weaponTraitProfile(['agile-looking'],weaponFacts,[]).usable,false);
const incap=normalizeTraits(['incapacitation'],'effect');
const cast={source:{kind:'spell' as const,effectiveRank:3},targetLevel:7,checkRole:'target-resisting' as const};
assert.deepEqual(incapacitationDirective(incap,cast),{status:'apply',source:'trait:incapacitation',shift:1,threshold:6});
assert.equal(incapacitationDirective(incap,{...cast,targetLevel:6}).status,'not-applicable');
assert.deepEqual(incapacitationDirective(incap,{...cast,checkRole:'source-incapacitating'}),{status:'apply',source:'trait:incapacitation',shift:-1,threshold:6});
assert.equal(incapacitationDirective(incap,{...cast,checkRole:'unrelated'}).status,'not-applicable');
assert.deepEqual(incapacitationDirective(incap,{...cast,source:{kind:'non-spell',generatingLevel:5},targetLevel:6}),{status:'apply',source:'trait:incapacitation',shift:1,threshold:5});
assert.equal(incapacitationDirective(incap,{...cast,source:{kind:'non-spell',generatingLevel:6},targetLevel:6}).status,'not-applicable');
assert.equal(incapacitationDirective(incap,{...cast,source:{kind:'spell',effectiveRank:NaN}}).status,'unresolved');
assert.equal(incapacitationDirective(normalizeTraits(['fire'],'effect'),cast).status,'not-applicable');
assert.equal(actionTraitRequirements(normalizeTraits(['finisher'],'action'),{hasPanache:true}).length,1);
console.log('Weapon semantics, scoped history, incapacitation and finisher requirement fixtures passed.');

import { contributeActionTraits, flourishUse, actionFactsFromCore } from '../src/lib/rules/traits/coreContributions.ts';
const rageChecks=actionTraitRequirements(normalizeTraits(['concentrate','rage'],'action'),{raging:true});
assert.deepEqual(rageChecks.map(r=>[r.ruleId,r.result]),[['trait:rage:active','met']]);
assert.equal(actionTraitRequirements(normalizeTraits(['rage'],'action'),{raging:false})[0].result,'not-met');
assert.equal(actionTraitRequirements(normalizeTraits(['concentrate'],'action'),{raging:true})[0].result,'not-met');
assert.equal(actionTraitRequirements(normalizeTraits(['concentrate'],'action'),{raging:false})[0].result,'met');
assert.equal(actionTraitRequirements(normalizeTraits(['flourish'],'action'),{flourishAvailable:false})[0].result,'not-met');
assert.equal(actionTraitRequirements(normalizeTraits(['stance'],'action'),{inEncounter:true,stanceAvailable:false})[1].result,'not-met');
assert.deepEqual(actionFactsFromCore({'trait.raging':'false','trait.flourishAvailable':false}),{flourishAvailable:false});
const source={id:'feat:example',kind:'feat' as const,name:'Example'};
const ctx={source,traits:{action:[{id:'concentrate'},{id:'flourish'}]},facts:{'trait.raging':true,'trait.flourishAvailable':true}};
const contribution=contributeActionTraits(ctx,'validation');
assert.deepEqual(contribution.requirements.map(r=>[r.id,r.predicate]),[['trait:concentrate:rage',{any:[]}],['trait:flourish:frequency',{all:[]}]]);
assert.equal(contribution.issues.length,0);
assert.deepEqual(contributeActionTraits(ctx,'resolution'),{requirements:[],issues:[]});
const missing=contributeActionTraits({...ctx,facts:{}},'validation');
assert.ok(missing.requirements.every(r=>'any' in r.predicate&&r.message.startsWith('Required trait fact unavailable')));
assert.equal(contributeActionTraits({...ctx,traits:{action:[{id:'agile'}]}},'validation').issues[0].code,'trait-wrong-scope');
const scope={actorId:'pc',encounterId:'battle',turnId:'turn-1',roundId:'round-1'};
const legacy=flourishUse('legacy',scope),remaster=flourishUse('remaster',scope);
assert.notEqual(legacy.frequency.scopeId,remaster.frequency.scopeId);
assert.deepEqual(flourishUse('remaster',{...scope,turnId:'turn-2'}),remaster);
assert.notEqual(flourishUse('legacy',{...scope,turnId:'turn-2'}).frequency.scopeId,legacy.frequency.scopeId);
assert.notEqual(flourishUse('remaster',{...scope,actorId:'other'}).key,remaster.key);
assert.notEqual(flourishUse('remaster',{...scope,encounterId:'other'}).key,remaster.key);
assert.throws(()=>flourishUse('remaster',{...scope,roundId:''}),/Missing Flourish/);
console.log('Inherited Rage, Flourish, Stance and core contribution fixtures passed.');

import { auditTraitBindings } from '../src/lib/rules/traits/bindingAudit.ts';
import type { BoundTraitCapability,TraitPhaseRequirement } from '../src/lib/rules/traits/bindingAudit.ts';
const bindingPlan=planTraitInheritance([{sourceId:'strike',scope:'action',traits:['attack']}],'remaster');
const expected:TraitPhaseRequirement[]=[{capability:'attack-history',scope:'action',phases:['completion']},{capability:'attack-permission',scope:'action',phases:['validation']}];
const bound:BoundTraitCapability[]=[{capability:'attack-history',scope:'action',phase:'completion',handlerId:'C:track-attempt'},{capability:'attack-permission',scope:'action',phase:'validation',handlerId:'B:attack-lock'}];
assert.equal(auditTraitBindings(bindingPlan,expected,bound).complete,true);
assert.equal(auditTraitBindings(bindingPlan,expected,[]).issues.length,2);
assert.equal(auditTraitBindings(bindingPlan,expected,[...bound,{...bound[0],handlerId:'legacy:track'}]).issues[0].code,'duplicate-trait-handler');
assert.equal(auditTraitBindings(bindingPlan,expected,[{...bound[0],phase:'start'},bound[1]]).complete,false);
assert.equal(auditTraitBindings(planTraitInheritance([{sourceId:'strike',scope:'action',traits:['unknown-tag']}],'remaster'),[],[]).complete,false);
console.log('Phase-specific handler binding and duplicate-application guards passed.');

import { conditionalActionTraits } from '../src/lib/rules/traits/conditionalTraits.ts';
const holyCast=conditionalActionTraits(['sanctified','fire'],'spell',{sanctification:'holy'});
assert.equal(holyCast.issues.length,0);
assert.deepEqual(holyCast.traits.active.map(t=>t.id),['sanctified','fire','holy']);
assert.equal(holyCast.traits.active.find(t=>t.id==='holy')?.impliedBy,'sanctified');
assert.equal(holyCast.traits.inputs.length,2);
assert.deepEqual(conditionalActionTraits(['sanctified'],'action',{sanctification:'none'}).traits.active.map(t=>t.id),['sanctified']);
assert.deepEqual(conditionalActionTraits(['attack'],'action',{sanctification:'holy'}).traits.active.map(t=>t.id),['attack']);
assert.equal(conditionalActionTraits(['sanctified'],'action',{}).issues[0].code,'unresolved-sanctification');
assert.equal(conditionalActionTraits(['sanctified','holy'],'spell',{sanctification:'unholy'}).issues[0].code,'conflicting-sanctification');
assert.equal(conditionalActionTraits(['holy','unholy'],'action',{sanctification:'none'}).issues[0].code,'conflicting-sanctification');
assert.equal(conditionalActionTraits(['sanctified','holy'],'spell',{sanctification:'holy'}).traits.active.filter(t=>t.id==='holy').length,1);
console.log('Conditional sanctification and scope fixtures passed.');
