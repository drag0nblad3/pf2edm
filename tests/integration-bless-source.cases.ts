import assert from 'node:assert/strict';
import {loadArchive,resolveReference} from '../scripts/foundry-content-automation.mjs';
import {auraOf} from '../src/lib/compendium/compiledSpells';
import {compiledAuraSources} from '../src/lib/rules/imports/compiledEntries';
/** Every spell aura names the pinned documents it was read from. */
export function verifySpellAuraSources(archive:ReturnType<typeof loadArchive>){
 for(const id of compiledAuraSources){
  const {data:a,action}=auraOf(id)!,spell=archive.spellSources.find(x=>x.id===id)!,effect=archive.spellEffectSources.find(x=>x.id===a.effect.id)!;
  for(const [document,fingerprint] of [[id,a.spell],[a.source.id,a.source.fingerprint],[a.effect.id,a.effect.fingerprint]])assert.equal(archive.documentFingerprints.get(document),fingerprint,document);
  assert.deepEqual([spell.name,spell.publication.remaster,spell.system.area.value],[action.source.name,true,a.radiusFt]);
  assert.equal(effect.name,a.effect.name);
  // What the spell links leads to the effect its members get, directly or through the aura.
  const links=[...String(spell.system.description.value).matchAll(/@UUID\[(Compendium\.pf2e\.spell-effects\.[^\]]+)\]/g)].map(m=>resolveReference(m[1],archive).targetId);
  assert.deepEqual(links,[a.source.path.startsWith('system.rules.')?a.source.id:a.effect.id]);
 }
 console.log('Spell auras: '+compiledAuraSources.length+' read from their pinned documents');
}
