import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {buildSpellReport} from '../scripts/foundry-spell-compiler.mjs';
import {resolveSpellRankProfile} from '../src/lib/rules/integration/spellRankProfiles';
import {validateSpellSaveOutcomes} from '../src/lib/rules/integration/spellSaveOutcomes';
import type {SpellEntry} from '../src/types/pf2e';

const report=buildSpellReport(loadArchive(fileURLToPath(new URL('../data/pf2e-source/',import.meta.url))));
let validated=0;
for(const source of report.spells){
 if(!source.draftRankProfiles)continue;
 const traits=source.original.traits?.value??[];
 const base={
  id:source.id,name:source.name,rank:traits.includes('cantrip')?0:source.baseRank,
  actions:2,tradition:'arcane',targetType:'singleEnemy',rangeFt:30,
  description:'Source-linked review fixture, not enabled content',
  ruleStatus:'custom',traits,isCantrip:traits.includes('cantrip'),isFocus:traits.includes('focus'),
  rankProfiles:source.draftRankProfiles
 } as SpellEntry;
 for(const row of base.rankProfiles!){
  const resolved=resolveSpellRankProfile(base,row.rank);
  assert.ok(resolved.ok,source.id+' rank '+row.rank+': '+JSON.stringify(resolved));
  if(!resolved.ok)continue;
  const expected=row.variants[0];
  for(const [field,value] of Object.entries(expected))
   assert.deepEqual((resolved.spell as unknown as Record<string,unknown>)[field],value,source.id+' rank '+row.rank+' '+field);
  assert.equal(validateSpellSaveOutcomes(resolved.spell,row.rank*2),undefined);
  validated++;
 }
}
assert.ok(validated>0);
console.log('Foundry spell profile runtime materialization: '+validated+' generated rank rows validated; no content activation.');
