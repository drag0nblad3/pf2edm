import assert from 'node:assert/strict';
import { classifyImportedFeat, resolveSpellEntry } from '../src/lib/pf2eCompendium';
import { heightenSpell, buildCastOptions } from '../src/lib/spellcasting';
import { listCompendiumFeats, listCompendiumSpells } from '../src/lib/pf2eRulesCompendium';
import type { SpellcasterProfile } from '../src/types/pf2e';
const spell = (name:string, rank=1, level=1) => resolveSpellEntry(name,rank,'arcane',level);
assert.equal(spell('Daze',0).conditionApplied?.onCriticalFailureOnly,true);
assert.equal(spell('Command').manualOnly,true);
assert.equal(spell('Runic Weapon').manualOnly,true);
assert.equal(spell('Bane').manualOnly,true);
assert.equal(spell('Guidance',0).manualOnly,true);
assert.equal(heightenSpell(spell('Heal'),2).healFormula,'2d8+16');
assert.equal(heightenSpell(spell('Force Barrage'),3).damageFormula,'2d4+2');
const arc=spell('Electric Arc',0);
const caster: SpellcasterProfile={name:'Test',tradition:'arcane',castingType:'spontaneous',ability:'int',attackBonus:7,spellDC:17,slotsMax:{},slotsUsed:{},spells:[arc]};
const options=buildCastOptions({level:3,spellcasters:[caster]});
assert.equal(options[0].spell.damageFormula,'3d4');
const feats=listCompendiumFeats(f=>f.l<=4);
const spells=listCompendiumSpells(s=>s.r<=2);
assert.ok(feats.length>0 && spells.length>0);
for(const f of feats){
 const entry=classifyImportedFeat(f.n,'Class',f.l);
 assert.ok(entry.name && entry.summary);
 assert.notEqual(entry.ruleStatus,'custom',f.n);
}
for(const s of spells){
 const entry=resolveSpellEntry(s.n,s.t.includes('cantrip')?0:s.r,'arcane',4,Boolean(s.fo));
 assert.ok(entry.name && entry.description);
 assert.notEqual(entry.ruleStatus,'custom',s.n);
}
console.log('Low-level import and selected execution-metadata regressions:',feats.length,'feats,',spells.length,'spells.');
