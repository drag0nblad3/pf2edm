import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {compileEffectDuration,buildEffectReport,emitEffectDraft} from '../scripts/foundry-effect-compiler.mjs';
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
 const bless=report.effects.find(e=>e.id==='spell-effects:Gqy7K6FnbLtwGpud');
 assert.equal(bless.draft,undefined);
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
 assert.deepEqual(heroism.rankDrafts.map(r=>r.definition.members[0].value),[1,1,1,1,1,2,2,2,3,3]);
 assert.ok(heroism.rankDrafts[0].definition.members[0].selectors.includes('attack'));
 assert.ok(heroism.rankDrafts[0].definition.members[0].selectors.includes('will'));
 const approval={revision:report.revision,effects:[{id:heroism.id,fingerprint:heroism.sourceFingerprint,reviewed:true}]};
 assert.throws(()=>emitEffectDraft(report,approval),/rank binding/);
 approval.effects[0].rankBinding='effect-item-level';
 assert.equal(emitEffectDraft(report,approval).records[0].rankDrafts.length,10);
});
