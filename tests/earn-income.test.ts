import assert from 'node:assert/strict';
import { earnIncomeDailyGp, runEarnIncomeCheck } from '../src/lib/campaigns/earnIncome';
import type { CharacterSheet } from '../src/types/pf2e';

// Player Core Table 4-2, including the high-level rows and the special
// "20 (critical success)" row.
assert.equal(earnIncomeDailyGp(10, 4, 'success'), 5);
assert.equal(earnIncomeDailyGp(16, 8, 'success'), 40);
assert.equal(earnIncomeDailyGp(20, 2, 'failure'), 8);
assert.equal(earnIncomeDailyGp(19, 6, 'criticalSuccess'), 150);
assert.equal(earnIncomeDailyGp(20, 8, 'criticalSuccess'), 300);
assert.equal(earnIncomeDailyGp(3, 2, 'criticalFailure'), 0);
// Earn Income requires training.
assert.equal(earnIncomeDailyGp(1, 0, 'success'), 0);
assert.equal(earnIncomeDailyGp(1, 0, 'failure'), 0);

const pc = { id: 'pc', name: 'Valeros', level: 9, skills: { crafting: { modifier: 100, profRank: 4 } } } as unknown as CharacterSheet;
const high = runEarnIncomeCheck(pc, 'crafting', 9, 2, 1);
assert.equal(high.dc, 26, 'a level 9 task uses the level 9 DC instead of being clamped to 7');
assert.equal(high.degree, 'criticalSuccess');
assert.equal(high.dailyGp, 5, 'crit at task 9 pays the expert level 10 rate');
assert.equal(high.totalGp, 10);
const capped = runEarnIncomeCheck(pc, 'crafting', 15, 1, 1);
assert.equal(capped.dc, 26, 'task level cannot exceed the character level');
console.log('Earn Income table and training requirement passed');
