import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {compileEffectDuration,buildEffectReport,emitEffectDraft} from '../scripts/foundry-effect-compiler.mjs';
import {buildRecipientEffectPlan} from '../src/lib/rules/integration/recipientEffectPlan.mjs';
test('bounded duration templates retain origin and reject unsupported expiry',()=>{
 assert.deepEqual(compileEffectDuration({unit:'minutes',value:1,expiry:'turn-start',sustained:false}),{template:{kind:'origin-start-or-elapsed',seconds:60,rounds:10}});
 assert.deepEqual(compileEffectDuration({unit:'encounter',value:-1,expiry:null,sustained:false}),{template:{kind:'encounter'}});
 assert.deepEqual(compileEffectDuration({unit:'unlimited',value:-1,expiry:null,sustained:false}),{template:{kind:'until-removed'}});
 for(const d of [{unit:'rounds',value:0,expiry:'turn-end',sustained:false},{unit:'rounds',value:1,expiry:'round-end',sustained:false},{unit:'minutes',value:1,expiry:'turn-start',sustained:true}])assert.ok(compileEffectDuration(d).reason);
});
test('full pinned effects, source occurrence links and exact approvals',()=>{
 const archive=loadArchive(fileURLToPath(new URL('../data/pf2e-source/',import.meta.url))),report=buildEffectReport(archive);
 assert.equal(report.summary.effects,553);
 assert.equal(report.summary.ruleElements,1479);
 assert.ok(report.summary.completeDrafts>0);
 const flames=report.effects.find(e=>e.id==='spell-effects:06zdFoxzuTpPPGyJ');
 assert.ok(flames.draft);
 assert.deepEqual(flames.draft.members[0].selectors,['fortitude']);
 assert.equal(flames.draft.members[0].value,1);
 assert.equal(flames.draft.duration.seconds,60);
 assert.deepEqual(flames.recipientApplicationCandidate.effects,buildRecipientEffectPlan());
 assert.equal(flames.recipientApplicationCandidate.runtimeSupport,'unverified');
 assert.ok(flames.recipientApplicationCandidate.requires.includes('legal recipient and native eligibility'));
 assert.throws(()=>buildRecipientEffectPlan({gateId:'apply'}),/identity/);
 const bless=report.effects.find(e=>e.id==='spell-effects:Gqy7K6FnbLtwGpud');
 assert.equal(bless.draft,undefined);
 assert.equal(bless.recipientApplicationCandidate,undefined);
 assert.ok(bless.blockers.includes('spatial-membership-and-radius'));
 assert.ok(bless.rows.some(r=>r.status==='candidate'&&r.member.value===1));
 const approval={revision:report.revision,effects:[{id:flames.id,fingerprint:flames.sourceFingerprint,reviewed:true}]};
 assert.equal(emitEffectDraft(report,approval).records[0].source.id,flames.id);
 assert.throws(()=>emitEffectDraft(report,{...approval,effects:[{...approval.effects[0],fingerprint:'stale'}]}));
 assert.throws(()=>emitEffectDraft(report,{...approval,effects:[{id:bless.id,fingerprint:bless.sourceFingerprint,reviewed:true}]}));
 console.log('Foundry effect compiler census '+JSON.stringify(report.summary));
 console.log('Low priority effect blockers '+JSON.stringify(report.lowPriorityBlockers.slice(0,15)));
});

import {compileRankValue} from '../scripts/foundry-effect-rank-values.mjs';
test('rank-only expressions compile without executing Foundry expressions',()=>{
 const raw='ternary(gte(@item.level,9),3,ternary(gte(@item.level,6),2,1))';
 assert.deepEqual(compileRankValue(raw).rankValues.map(r=>r.value),[1,1,1,1,1,2,2,2,3,3]);
 assert.deepEqual(compileRankValue(-2),{value:-2});
 for(const bad of ['@actor.level','@item.level','ternary(gte(@item.level,3),1,0)','ternary(gte(@item.level,3),@actor.level,1)','ternary(gte(@item.level,3),2,1)+1','ternary(gte(@item.level,11),2,1)','ternary(gte(@item.level,3),2,1);foo()'])assert.equal(compileRankValue(bad),undefined);
});
test('pinned Heroism source produces complete literal definitions, not a live expression',()=>{
 const report=buildEffectReport(loadArchive(fileURLToPath(new URL('../data/pf2e-source/',import.meta.url))));
 const heroism=report.effects.find(e=>e.id==='spell-effects:l9HRQggofFGIxEse');
 assert.equal(heroism.draft,undefined);
 assert.equal(heroism.rankDrafts.length,10);
 assert.deepEqual(heroism.recipientApplicationCandidate.effects,buildRecipientEffectPlan());
 assert.equal(heroism.recipientApplicationCandidate.runtimeSupport,'unverified');
 assert.deepEqual(heroism.rankDrafts.map(r=>r.definition.members[0].value),[1,1,1,1,1,2,2,2,3,3]);
 assert.ok(heroism.rankDrafts[0].definition.members[0].selectors.includes('attack'));
 assert.ok(heroism.rankDrafts[0].definition.members[0].selectors.includes('will'));
 const approval={revision:report.revision,effects:[{id:heroism.id,fingerprint:heroism.sourceFingerprint,reviewed:true}]};
 assert.throws(()=>emitEffectDraft(report,approval),/rank binding/);
 approval.effects[0].rankBinding='effect-item-level';
 assert.equal(emitEffectDraft(report,approval).records[0].rankDrafts.length,10);
});

import {readFileSync} from 'node:fs';
import {compileSelectedDefenseRules,compileSelectedDefenseSpell,selectedDefenseProgramRow} from '../scripts/foundry-selected-defense.mjs';
test('linked typed defense choice compiles fixed alternatives at each reviewed rank',()=>{
 const effects=readFileSync(new URL('../data/pf2e-source/spell-effects-001.jsonl',import.meta.url),'utf8').trim().split('\n').map(JSON.parse);
 const source=effects.find(e=>e.id==='spell-effects:con2Hzt47JjpuUej');
 const plan=compileSelectedDefenseRules(source.system.rules,2);
 assert.equal(plan.rankSource,'effect-item-level');
 assert.deepEqual(plan.alternatives.map(c=>c.key),['acid','cold','electricity','fire','sonic']);
 assert.deepEqual(Object.keys(plan.profiles),['2','3','4','5','6','7','8','9','10']);
 assert.deepEqual(plan.profiles[2].fire,{defense:'resistance',damageType:'fire',value:5});
 assert.deepEqual(plan.profiles[4].cold,{defense:'resistance',damageType:'cold',value:10});
 assert.deepEqual(plan.profiles[7].sonic,{defense:'resistance',damageType:'sonic',value:15});
 assert.equal(plan.profiles[2].force,undefined);
 const [choice,defense]=source.system.rules;
 const weakness=compileSelectedDefenseRules([{...defense,key:'Weakness',value:3},choice],1);
 assert.deepEqual(weakness.profiles[1].acid,{defense:'weakness',damageType:'acid',value:3});
 assert.equal(weakness.rankSource,'fixed');
 for(const rules of [[choice,{...defense,type:'fire'}],[choice,{...defense,value:0}],[choice,{...defense,value:'@actor.level'}],[choice,{...defense,predicate:['self:foo']}],[choice,{...defense,key:'Immunity'}],[{...choice,choices:[choice.choices[0],choice.choices[0]]},defense],[{...choice,choices:[...choice.choices,{label:'PF2E.TraitAir',value:'air'}]},defense],[choice,defense,{key:'RollOption'}]])assert.equal(compileSelectedDefenseRules(rules,2),undefined);
});

test('selected defense spell source uses cumulative exact target layers and existing primitive',()=>{
 const records=(pack)=>readFileSync(new URL('../data/pf2e-source/'+pack+'-001.jsonl',import.meta.url),'utf8').trim().split('\n').map(JSON.parse);
 const spell=records('spells').find(s=>s.id==='spells:Fr58LDSrbndgld9n');
 const effect=records('spell-effects').find(e=>e.id==='spell-effects:con2Hzt47JjpuUej');
 const plan=compileSelectedDefenseSpell(spell,effect);
 assert.deepEqual(Object.values(plan.targetRanks),[1,1,2,2,2,5,5,5,5]);
 assert.deepEqual(plan.profiles[7].fire,[{primitive:'effect.damage-defense',input:{recipient:'recipient',defenses:[{defense:'resistance',damageType:'fire',value:15}],duration:{value:10,unit:'minute'}}}]);
 assert.equal(plan.profiles[7].force,undefined);
 const change=f=>{const copy=structuredClone(spell);f(copy.system);return copy;};
 for(const source of [
  change(s=>s.heightening.levels[4].range={value:'30 feet'}),
  change(s=>s.heightening.levels[7].target.value='1 creature'),
  change(s=>s.heightening.levels['04']={target:{value:'2 creatures'}}),
  change(s=>s.duration.value='1 minute'),
  change(s=>s.description.value='no effect'),
  change(s=>s.requirements='Something')
 ])assert.equal(compileSelectedDefenseSpell(source,effect),undefined);
});

import {primitiveProgramChoices,selectPrimitiveSpellProgram,primitiveRankTargetMaximum} from '../src/lib/rules/core/primitiveSpellProgramChoice.mjs';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
test('selected defense profiles require an explicit cast choice before native compilation',()=>{
 const records=pack=>readFileSync(new URL('../data/pf2e-source/'+pack+'-001.jsonl',import.meta.url),'utf8').trim().split('\n').map(JSON.parse);
 const spell=records('spells').find(s=>s.id==='spells:Fr58LDSrbndgld9n');
 const effect=records('spell-effects').find(e=>e.id==='spell-effects:con2Hzt47JjpuUej');
 const row=selectedDefenseProgramRow(compileSelectedDefenseSpell(spell,effect),compilePrimitiveSteps);
 assert.ok(row);
 assert.deepEqual(primitiveProgramChoices(row,7).map(x=>x.key),['acid','cold','electricity','fire','sonic']);
 assert.equal(primitiveRankTargetMaximum(row,7),5);
 const steps=selectPrimitiveSpellProgram(row,7,'fire'),compiled=compilePrimitiveSteps(steps);
 assert.equal(compiled.status,'compiled-unbound');
 assert.equal(compiled.operations[0].type,'defense.timed');
 assert.deepEqual(compiled.operations[0].data.defenses,[{defense:'resistance',damageType:'fire',value:15}]);
 assert.equal(compiled.operations[0].data.rounds,100);
 for(const key of [undefined,'force','constructor','__proto__'])assert.equal(selectPrimitiveSpellProgram(row,7,key),undefined);
 assert.equal(selectPrimitiveSpellProgram(row,1,'fire'),undefined);
 const fixed={profiles:{'7':steps}};
 assert.deepEqual(selectPrimitiveSpellProgram(fixed,7,undefined),steps);
 assert.equal(selectPrimitiveSpellProgram(fixed,7,'fire'),undefined);
 const malformed=structuredClone(row);malformed.targetRanks['7']=0;
 assert.equal(primitiveRankTargetMaximum(malformed,7),undefined);
});
