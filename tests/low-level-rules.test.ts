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
assert.equal(spell('Harm').actions,'variable');
assert.equal(spell('Hydraulic Push').damageFormula,'3d6');
assert.equal(spell('Caustic Blast',0,3).damageFormula,'1d8');
assert.equal(spell('Needle Darts',0,3).persistentDamage?.formula,'2');
assert.equal(spell('Thunderstrike').damageComponents?.length,2);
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

import {basicDamage,scaleBasicPackets,vitalSpellMode} from '../src/lib/spellEffects';
assert.equal(basicDamage(5,'success'),2);
assert.deepEqual(scaleBasicPackets([{amount:5,type:'electricity'},{amount:3,type:'sonic'}],'success').map(p=>p.amount),[2,1]);
assert.equal(vitalSpellMode('heal',{traits:['undead']},false),'damage');
assert.equal(vitalSpellMode('harm',{traits:['undead']},true),'heal');
assert.equal(vitalSpellMode('heal',{traits:['construct']},true),'none');
