import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {compileSimpleSaveOutcomes,explicitCreatureCount} from '../scripts/foundry-spell-outcome-translation.mjs';
import {scaleLiteralFormula,materializeSourceRank,descriptionHints,buildSpellReport,emitSpellDraft} from '../scripts/foundry-spell-compiler.mjs';

const damage=(formula,type='fire')=>({formula,type,category:null,materials:[],applyMod:false,kinds:['damage']});
const source={id:'spells:fixture',name:'Synthetic Spell',file:'spells/fixture.json',pack:'spells',sourceId:'fixture',parentId:null,type:'spell',license:'ORC',publication:{title:'Fixture',license:'ORC',remaster:true},system:{
 level:{value:1},traits:{value:['manipulate'],traditions:['arcane']},area:{type:'burst',value:10},range:{value:'30 feet'},target:{value:''},time:{value:'2'},duration:{value:'',sustained:false},
 damage:{fire:damage('2d6'),cold:damage('1d4','cold')},defense:{save:{statistic:'reflex',basic:true}},rules:[],description:{value:'<p>Fixture.</p>'},requirements:'',cost:{value:''},counteraction:false
}};
test('literal scaling is additive, component-specific and bounded',()=>{
 assert.equal(scaleLiteralFormula('2d6+1','1d6+2',3),'5d6+7');
 assert.equal(scaleLiteralFormula('1d4+2d6','1d6',2),'1d4+4d6');
 assert.equal(scaleLiteralFormula('0'),'0');
 for(const bad of ['@actor.level','2d6*2','2d6-1','101d6','0d6','2d7','1d6 garbage','(1d6)'])assert.equal(scaleLiteralFormula(bad),undefined,bad);
 assert.equal(scaleLiteralFormula('95d6','2d6',3),undefined);
 const interval={...source,system:{...source.system,heightening:{type:'interval',interval:2,area:5,damage:{fire:'1d6',cold:'1d4+1'}}}};
 const first=materializeSourceRank(interval,1);
 assert.deepEqual(first.damage.map(x=>x.formula),['2d6','1d4']);
 const fourth=materializeSourceRank(interval,4);
 assert.deepEqual(fourth.damage.map(x=>x.formula),['3d6','2d4+1']);
 assert.equal(fourth.system.area.value,15);
 assert.equal(interval.system.area.value,10);
 assert.throws(()=>materializeSourceRank(interval,0),/invalid-rank/);
 assert.throws(()=>materializeSourceRank({...interval,system:{...interval.system,heightening:{...interval.system.heightening,damage:{unknown:'1d6'}}}},2),/unbound-damage-scaling-id/);
});
test('override then cumulative original fixed layers, without source mutation',()=>{
 const layered={...source,system:{...source.system,
  overlays:{quick:{overlayType:'override',sort:1,system:{time:{value:'1'},damage:{fire:{formula:'1d6'}}}}},
  heightening:{type:'fixed',levels:{3:{damage:{fire:{formula:'5d6'}},area:{value:15}},5:{damage:{cold:{formula:'3d4'}},range:{value:'60 feet'}}}}
 }};
 const low=materializeSourceRank(layered,1,'quick');
 assert.equal(low.system.time.value,'1');assert.equal(low.damage[0].formula,'1d6');
 const higher=materializeSourceRank(layered,5,'quick');
 assert.equal(higher.system.time.value,'1');assert.equal(higher.system.range.value,'60 feet');
 assert.deepEqual(higher.damage.map(x=>x.formula),['5d6','3d4']);
 assert.equal(higher.system.area.value,15);
 assert.equal(layered.system.damage.fire.formula,'2d6');
 assert.throws(()=>materializeSourceRank({...layered,system:{...layered.system,heightening:{type:'fixed',levels:{3:{damage:{'-=fire':null}}}}}},3),/unsupported-patch-key/);
 assert.throws(()=>materializeSourceRank(layered,3,'missing'),/unsupported-overlay/);
});
test('inline rolls and outcome-local links are not flattened into a universal effect',()=>{
 const hints=descriptionHints('<p>@Damage[2d6[fire]] and @Check[reflex|basic]</p><p><strong>Failure</strong> @UUID[Compendium.pf2e.conditionitems.Item.Frightened]{frightened} [[/act escape]]</p><p><strong>Critical Failure</strong> @Damage[1d6[persistent,fire],2d6[fire]]</p><hr /><p>Heightened @Damage[3d6[fire]]</p>');
 assert.deepEqual(hints.rolls.map(r=>[r.kind,r.expression,r.outcome]),[['Damage','2d6[fire]',null],['Check','reflex|basic',null],['Damage','1d6[persistent,fire],2d6[fire]','critical-failure'],['Damage','3d6[fire]',null]]);
 assert.equal(hints.references[0].outcome,'failure');
 assert.equal(hints.actions[0].outcome,'failure');
 assert.equal(hints.outcomes.length,2);
 assert.ok(!hints.outcomes[1].html.includes('Heightened'));
});
test('draft emission validates full ranks and explicitly selected modes',()=>{
 const archive={manifest:{revision:'a'.repeat(40)},spellSources:[source],spellEffectSources:[],collections:new Map(),docs:new Map(),nameIndex:new Map()};
 const report=buildSpellReport(archive),entry=report.spells[0];
 assert.equal(report.summary.lowRankFullDraftSpells,1);
 assert.equal(entry.draftRankProfiles.length,10);
 assert.deepEqual(entry.rows[0].variant.damageComponents,[{formula:'2d6',type:'fire'},{formula:'1d4',type:'cold'}]);
 assert.equal(entry.rows[0].variant.saveOutcomes.success.damageMultiplier,.5);
 const approval={revision:report.revision,spells:[{id:source.id,fingerprint:entry.sourceFingerprint,modes:[null],reviewed:true}]};
 assert.equal(emitSpellDraft(report,approval).records[0].rankProfiles.length,10);
 assert.throws(()=>emitSpellDraft(report,{...approval,spells:[{...approval.spells[0],fingerprint:'stale'}]}));
 assert.throws(()=>emitSpellDraft(report,{...approval,spells:[{...approval.spells[0],reviewed:false}]}));
 const special=buildSpellReport({...archive,spellSources:[{...source,system:{...source.system,defense:{save:{statistic:'will',basic:false}}}}]});
 assert.equal(special.spells[0].draftRankProfiles,undefined);
 assert.ok(special.spells[0].rows[0].blockers.includes('nonbasic-outcomes-required'));
 const overlay={...source,system:{...source.system,overlays:{quick:{overlayType:'override',sort:1,system:{time:{value:'1'}}},same:{overlayType:'override',sort:2,system:{damage:{fire:{formula:'1d8'}}}}}}};
 const variants=buildSpellReport({...archive,spellSources:[overlay]}),fingerprint=variants.spells[0].sourceFingerprint;
 const select=modes=>emitSpellDraft(variants,{revision:variants.revision,spells:[{id:source.id,fingerprint,modes,reviewed:true}]});
 assert.deepEqual(select([null,'quick']).records[0].rankProfiles[0].variants.map(v=>v.actions),[1,2]);
 assert.throws(()=>select([null,'same']),/ambiguous/);
});
test('strict outcome grammar resolves actual conditions and rejects unconsumed clauses',()=>{
 const docs=new Map(),nameIndex=new Map(),collections=new Map([['pf2e.conditionitems','conditions']]);
 for(const name of ['Frightened','Fleeing']){
  const id='conditions:'+name;
  const record={id,name,pack:'conditions',type:'condition',parentId:null};
  docs.set(id,record);nameIndex.set(JSON.stringify(['conditions',name]),[record]);
 }
 const archive={docs,nameIndex,collections};
 const fear='<p><strong>Critical Success</strong> The target is unaffected.</p><p><strong>Success</strong> The target is @UUID[Compendium.pf2e.conditionitems.Item.Frightened]{Frightened 1}.</p><p><strong>Failure</strong> The target is @UUID[Compendium.pf2e.conditionitems.Item.Frightened]{Frightened 2}.</p><p><strong>Critical Failure</strong> The target is @UUID[Compendium.pf2e.conditionitems.Item.Frightened]{Frightened 3} and @UUID[Compendium.pf2e.conditionitems.Item.Fleeing] for 1 round.</p>';
 const result=compileSimpleSaveOutcomes(descriptionHints(fear),archive,false);
 assert.deepEqual(result.table.criticalFailure,{damageMultiplier:0,conditions:[{name:'Frightened',value:3},{name:'Fleeing',durationRounds:1,expiresOn:'caster',expiresAt:'start'}]});
 assert.equal(result.refs.length,4);
 assert.equal(compileSimpleSaveOutcomes(descriptionHints(fear.replace('for 1 round.','for 1 round or until it Escapes.')),archive,false),undefined);
 assert.equal(compileSimpleSaveOutcomes(descriptionHints(fear.replace('Frightened 2','Frightened')),archive,false),undefined);
 assert.equal(compileSimpleSaveOutcomes(descriptionHints(fear.replace('Frightened 2','Frightened 2 for 1 round')),archive,false),undefined);
 assert.equal(compileSimpleSaveOutcomes(descriptionHints(fear.replace('Frightened 2','Frightened 2')+'<p>It also takes damage.</p>'),archive,false),undefined);
 assert.equal(compileSimpleSaveOutcomes(descriptionHints(fear),archive,true),undefined);
 assert.deepEqual(explicitCreatureCount('1 or 2 creatures'),{min:1,max:2,basis:'explicit-range'});
 assert.equal(explicitCreatureCount('1 or 3 creatures'),undefined);
 assert.deepEqual(explicitCreatureCount('5 creatures'),{count:5,basis:'count-review'});
 assert.deepEqual(explicitCreatureCount('5 creatures','<p><strong>Heightened (3rd)</strong> You can target up to five creatures.</p>',3),{min:1,max:5,basis:'explicit-heightened-target-clause'});
 assert.deepEqual(explicitCreatureCount('5 creatures','<p><strong>Heightened (3rd)</strong> You can target up to five creatures.</p>',2),{count:5,basis:'count-review'});
});
test('real pinned spell and effect archive compiles complete source census',()=>{
 const archive=loadArchive(fileURLToPath(new URL('../data/pf2e-source/',import.meta.url))),report=buildSpellReport(archive);
 const spellPack=archive.manifest.packs.find(p=>p.pack==='spells'),effectPack=archive.manifest.packs.find(p=>p.pack==='spell-effects');
 assert.equal(report.summary.spells,spellPack.rootDocuments);
 assert.equal(report.summary.effects,effectPack.rootDocuments);
 assert.equal(report.summary.effectRuleElements,effectPack.ruleElements);
 assert.ok(report.summary.lowRankFullDraftSpells>0);
 assert.ok(report.summary.spellsWithEffectLinks>0);
 const quench=report.spells.find(s=>s.id==='spells:02J0rDTk37KN2sjt');
 assert.equal(quench.rows.find(r=>r.rank===4).damage[0].formula,'8d8');
 assert.ok(quench.rows[0].blockers.includes('ongoing-lifecycle'));
 const cry=report.spells.find(s=>s.id==='spells:0H1ozccQGGFLUwFI');
 const heightenedCry=cry.rows.find(r=>r.overlayId==='azfSYp1fUjbQR6RN'&&r.rank===cry.baseRank+1);
 assert.equal(heightenedCry.damage[0].formula,'2d12');
 const blessEffect=report.effects.find(e=>e.id==='spell-effects:Gqy7K6FnbLtwGpud');
 assert.ok(blessEffect.rules.some(r=>r.raw.key==='Aura'));
 assert.ok(blessEffect.rules.some(r=>r.raw.key==='FlatModifier'&&r.raw.value===1));
 assert.ok(report.spells.some(s=>s.effectLinks.some(l=>l.effectId===blessEffect.id)));
 const fear=report.spells.find(s=>s.id==='spells:4koZzrnMXhhosn0D');
 assert.ok(fear.draftRankProfiles,JSON.stringify(fear.rows.slice(0,3)));
 assert.equal(fear.draftRankProfiles[0].variants[0].saveOutcomes.success.conditions[0].value,1);
 assert.deepEqual(fear.draftRankProfiles[2].variants[0].targetCount,{min:1,max:5});
 assert.deepEqual(fear.draftRankProfiles[2].variants[0].saveOutcomes.criticalFailure.conditions[1],{name:'Fleeing',durationRounds:1,expiresOn:'caster',expiresAt:'start'});
 const arc=report.spells.find(s=>s.id==='spells:kBhaPuzLUSwS6vVf');
 assert.ok(arc.draftRankProfiles);
 assert.deepEqual(arc.draftRankProfiles[0].variants[0].targetCount,{min:1,max:2});
 assert.equal(arc.draftRankProfiles[2].variants[0].damageComponents[0].formula,'4d4');
 const fireball=report.spells.find(s=>s.id==='spells:sxQZ6yqTn0czJxVd');
 assert.ok(fireball.draftRankProfiles);
 assert.equal(fireball.draftRankProfiles[1].variants[0].damageComponents[0].formula,'8d6');
 console.log('Foundry spell compiler census '+JSON.stringify(report.summary));
 console.log('Low-rank spell translation blockers '+JSON.stringify(report.lowRankBlockers.slice(0,12)));
});
