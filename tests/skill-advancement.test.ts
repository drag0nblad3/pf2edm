import assert from 'node:assert/strict';
import { ALL_SKILLS } from '../src/lib/pf2eRules';
import { advanceSkills } from '../src/lib/skillAdvancement';
import type { CharacterSheet, ProficiencyRank } from '../src/types/pf2e';

const deltas = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
function fixture(level: number, rank: ProficiencyRank): CharacterSheet['skills'] {
  return Object.fromEntries(ALL_SKILLS.map(s => [s.key, {
    profRank: rank, modifier: 2 + (rank ? level + rank : 0),
  }])) as CharacterSheet['skills'];
}
const capped = fixture(4, 4);
capped.athletics = { profRank: 0, modifier: 3 };
const trained = advanceSkills(capped, 'str', 4, 5, { ...deltas, str: 1 }, true);
assert.equal(trained.promotedSkill, 'athletics');
assert.deepEqual(trained.skills.athletics, { profRank: 2, modifier: 11 });
assert.equal(trained.increase, 7);
assert.equal(trained.skills.arcana.modifier, 11);
assert.equal(capped.athletics.profRank, 0);

const mixed = fixture(2, 0);
mixed.arcana = { profRank: 2, modifier: 6 };
const expert = advanceSkills(mixed, 'str', 2, 3, deltas, true);
assert.equal(expert.promotedSkill, 'arcana');
assert.deepEqual(expert.skills.arcana, { profRank: 4, modifier: 9 });
assert.equal(expert.skills.athletics.modifier, 2);
assert.equal(expert.increase, 2);

const noIncrease = advanceSkills(mixed, 'str', 2, 3, deltas, false);
assert.equal(noIncrease.promotedSkill, null);
assert.equal(noIncrease.skills.arcana.modifier, 7);
assert.equal(noIncrease.skills.athletics.modifier, 2);
assert.equal(advanceSkills(fixture(5, 4), 'int', 5, 6, deltas, true).promotedSkill, null);
assert.equal(advanceSkills(fixture(6, 4), 'int', 6, 7, deltas, true).skills.arcana.profRank, 6);
assert.equal(advanceSkills(fixture(14, 6), 'int', 14, 15, deltas, true).skills.arcana.profRank, 8);
console.log('Skill advancement tests passed');
