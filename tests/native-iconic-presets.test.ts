import assert from 'node:assert/strict';
import {auditStarterRosterMigration,createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {getIconicPlan} from '../src/lib/iconicLevelPlans';
import {buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {buildCastOptions} from '../src/lib/rules/spellcasting/castOptions';
import {validateRestrictedSpellCampaign} from '../src/lib/rules/integration/restrictedSpellJournal';
const rows=auditStarterRosterMigration(),roster=createStarterRoster(1);
console.log(JSON.stringify(rows.map(r=>({id:r.presetId,status:r.issues.length?'blocked':'native',issues:r.issues,notes:r.notes})),null,2));
assert.ok(rows.length>0);
assert.deepEqual(roster.map(pc=>pc.id).sort(),rows.map(row=>row.presetId).sort());
assert.equal(new Set(roster.map(pc=>pc.id)).size,roster.length);
for(const row of rows){
 const hero=roster.find(pc=>pc.id===row.presetId)!;
 assert.ok(hero&&getIconicPlan(hero));
 if(!row.issues.length){
  assert.ok(row.draft&&row.candidate);
  assert.equal(hero.source,'builder');
  assert.equal(hero.iconicPresetId,hero.id);
  assert.equal(hero.creationRecord?.source,'builder');
  const custom=buildCharacterSheetFromDraft(row.draft);
  assert.deepEqual(hero.attributes,custom.attributes);
  assert.deepEqual(hero.saves,custom.saves);
  assert.equal(hero.ac,custom.ac);
  assert.deepEqual(hero.feats.map(f=>[f.name,f.slot,f.publishedFeatSourceId]),custom.feats.map(f=>[f.name,f.slot,f.publishedFeatSourceId]));
  assert.equal(getIconicPlan(custom),undefined);
 }else assert.equal(hero.source,'iconic','blocked preset remains explicitly legacy');
}
assert.ok(validateRestrictedSpellCampaign({id:'preset-fixture',roster}).ok,'initial roster must not fabricate a restricted journal');
const wizard=rows.find(r=>r.presetId==='iconic-ezren')!;
assert.ok(wizard.draft&&wizard.candidate,'wizard uses native materialization');
assert.equal(wizard.candidate.source,'builder');
assert.equal(wizard.candidate.spellcasters[0].slotsMax[1],2);
assert.ok(wizard.candidate.daily?.arcaneBond);
assert.ok(buildCastOptions(wizard.candidate).some(o=>o.spell.name==='Force Barrage'&&o.usable));

// Restricted acquisitions must still require the actual campaign approval.
const kyra=rows.find(r=>r.presetId==='iconic-kyra')!;
assert.ok(kyra.candidate&&kyra.restrictedApproval,JSON.stringify(kyra.issues));
assert.ok(validateRestrictedSpellCampaign({id:'kyra-native',roster:[kyra.candidate],restrictedSpellJournal:{version:1,campaignId:'kyra-native',approvals:[kyra.restrictedApproval]}}).ok);
assert.equal(validateRestrictedSpellCampaign({id:'kyra-unapproved',roster:[kyra.candidate]}).ok,false);

// Regional access is an ordinary choice permission, not a free grant.
import {ancestryLanguagePlan,multilingualAllowance,advancementLanguageOptions} from '../src/lib/ancestryFeatSlots';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
const baseLanguages=ancestryLanguagePlan('Human','Versatile Human',0,['Kelish']);
assert.equal(baseLanguages.selected.length,0);
const kelish=ancestryLanguagePlan('Human','Versatile Human',0,['Kelish','Goblin'],{access:['kelesh']});
assert.deepEqual(kelish.languages,['Common','Kelish']);
assert.equal(ancestryLanguagePlan('Goblin','Charhide Goblin',4,['Draconic','Jotun','Orcish','Osiriani'],{access:['osirion']}).selected.length,4);
assert.equal(ancestryLanguagePlan('Human','Versatile Human',0,['Taldane','Goblin']).languages.length,2);
assert.ok(advancementLanguageOptions('Human','Versatile Human',['Common'],['kelesh']).includes('Kelish'));
const source=lookupCompendiumFeat('Multilingual')!;
const owned={id:'test-multilingual',name:'Multilingual',category:'Skill' as const,level:1,slot:'Background grant',publishedFeatSourceId:source.sourceId} as typeof roster[number]['feats'][number];
assert.equal(multilingualAllowance([owned],2,1),2);
assert.equal(multilingualAllowance([owned],6,7),3);
assert.equal(multilingualAllowance([owned],8,15),4);
assert.equal(multilingualAllowance([{...owned,slot:undefined}],2,1),0);
assert.deepEqual(ancestryLanguagePlan('Human','Versatile Human',0,['Aklo','Diabolic','Kelish','Goblin'],{multilingual:2}).languages,['Common','Aklo','Diabolic','Goblin']);
for(const row of rows){assert.ok(row.candidate,JSON.stringify(row.issues));assert.ok(!row.issues.some(i=>i.startsWith('parity:language:')),JSON.stringify(row.issues));}

{
 // Kyra's Versatile Human Armor Proficiency trains light armor, so her Chain
 // Shirt binds as worn armor with explicit (empty) runes and her AC grows with level.
 const {createStarterRoster:roster}=await import('../src/lib/pathbuilderParser');
 const {applyPf2eLevelUp:levelUp}=await import('../src/lib/campaigns/characterAdvancement');
 const kyra=roster(1).find(pc=>pc.id==='iconic-kyra')!;
 const armorProficiency=kyra.feats.find(f=>f.name==='Armor Proficiency');
 if(armorProficiency?.slot!=='Versatile Human')throw Error('Armor Proficiency must record its heritage slot');
 if(kyra.armorPotency!==0||kyra.armorResilient!==0)throw Error('Kyra armor runes must be bound explicitly');
 if(kyra.sheetDetails?.proficiencies?.armor?.light!==2)throw Error('Kyra must be trained in light armor');
 if(levelUp(structuredClone(kyra)).ac!==kyra.ac+1)throw Error('Trained armor AC must grow with level');
 console.log('Kyra Armor Proficiency: heritage slot, light armor training, bound Chain Shirt and level-two AC passed.');
}
