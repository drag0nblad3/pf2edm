import assert from 'node:assert/strict';
import { advancementFeatCandidates } from '../src/lib/advancementFeatChoices';
import { optionSteps } from '../src/lib/featOptionParts';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../src/lib/pf2eBuilderData';

/** Every answer the questions can end on. */
function reachable(options: readonly string[]) {
  const found = new Set<string>();
  const walk = (answers: string[]) => {
    const { steps, option } = optionSteps(options, answers), open = steps.at(-1);
    if (option) found.add(option);
    if (open && !open.answer) for (const value of open.options) walk([...answers, value]);
  };
  walk([]);
  return found;
}

const fighter = buildCharacterSheetFromDraft(createRecommendedDraft('Fighter', 2));
const strong = { ...fighter, attributes: { str: 4, dex: 4, con: 4, int: 4, wis: 4, cha: 4 } };
const choices = new Map(advancementFeatCandidates(strong, 0).map((c) => [c.feat.n, c.parameterChoices?.options ?? []]));

// Each dedication asks short questions, and every legal answer can still be given.
for (const name of ['Barbarian Dedication', 'Champion Dedication', 'Cleric Dedication', 'Rogue Dedication', 'Sorcerer Dedication', 'Thaumaturge Dedication']) {
  const options = choices.get(name)!;
  assert.ok(options.length > 20, name);
  assert.deepEqual([...reachable(options)].sort(), [...options].sort(), name);
  assert.ok(optionSteps(options, []).steps[0].options.length <= 16, name + ' starts with a short list');
}

// Skills the character already has are never offered, and a pair can be answered in either order.
const investigator = choices.get('Investigator Dedication')!;
const skills = optionSteps(investigator, []).steps[0];
assert.equal(skills.label, 'Skill');
assert.ok(skills.options.every((k) => strong.skills[k as keyof typeof strong.skills].profRank === 0));
const [a, b] = skills.options;
assert.equal(optionSteps(investigator, [a, b]).option, optionSteps(investigator, [b, a]).option);
assert.ok(optionSteps(investigator, [a]).steps[1].options.every((k) => k !== a));

// A single legal part is shown, not asked. An answer that is already enough can still take more.
assert.deepEqual(optionSteps(['Trained: crafting'], []), { steps: [{ label: 'Trained', options: ['crafting'], answer: 'crafting', fixed: true }], option: 'Trained: crafting' });
const spells = ['A | B', 'A', 'B', 'None'];
assert.equal(optionSteps(spells, ['A']).option, 'A');
assert.equal(optionSteps(spells, ['A']).steps[1].optional, true);
assert.equal(optionSteps(spells, ['B', 'A']).option, 'A | B');
assert.equal(optionSteps(spells, ['stale']).option, undefined);
console.log('feat option part tests passed');
