import assert from 'node:assert/strict';
import {auditStarterRosterMigration,createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {getIconicPlan} from '../src/lib/iconicLevelPlans';
import {buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {buildCastOptions} from '../src/lib/rules/spellcasting/castOptions';
import {validateRestrictedSpellCampaign} from '../src/lib/rules/integration/restrictedSpellJournal';
const rows=auditStarterRosterMigration(),roster=createStarterRoster(1);
console.log(JSON.stringify(rows.map(r=>({id:r.presetId,status:r.issues.length?'blocked':'native',issues:r.issues,notes:r.notes})),null,2));
assert.equal(rows.length,14);
assert.equal(new Set(roster.map(pc=>pc.id)).size,14);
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

const talia=rows.find(r=>r.presetId==='iconic-talia')!;
assert.ok(talia.draft&&talia.candidate,JSON.stringify(talia.issues));
assert.equal(Object.values(talia.candidate.attributes).reduce((a,b)=>a+b,0),9);
assert.equal(talia.candidate.attributes.cha,4);
assert.equal(talia.candidate.attributes.wis,0);
const fumbus=rows.find(r=>r.presetId==='iconic-fumbus')!;
assert.ok(fumbus.candidate?.lores.some(l=>l.name==='Cooking Lore'&&l.profRank===2),JSON.stringify(fumbus.issues));
const feiya=rows.find(r=>r.presetId==='iconic-feiya')!;
assert.equal(feiya.draft?.subclassName,'The Resentment (Occult)');
const sajan=rows.find(r=>r.presetId==='iconic-sajan')!;
assert.ok(sajan.candidate?.focusSpells.some(s=>s.name==='Qi Rush'),JSON.stringify(sajan.issues));
assert.equal(sajan.candidate?.weapons.find(w=>w.name==='Temple Sword')?.attackBonus,5);
const seelah=rows.find(r=>r.presetId==='iconic-seelah')!;
assert.equal(seelah.candidate?.sanctification,'Holy');
