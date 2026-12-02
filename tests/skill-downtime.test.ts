import assert from 'node:assert/strict';
import { advanceMinutes, hasContinualRecovery, logTreatWounds, newRestClock, takeDailyRest, takeShortRest, treatWoundsCooldown } from '../src/lib/restTracking';
import { runEarnIncomeCheck } from '../src/lib/campaignEngine';
import type { CharacterSheet } from '../src/types/pf2e';

const start = newRestClock();
const normal = logTreatWounds(takeShortRest(start, 'Treat'), 'patient', 'Done');
assert.equal(normal.totalMinutes, 10);
assert.equal(treatWoundsCooldown(normal, 'patient'), 50);
assert.equal(treatWoundsCooldown(advanceMinutes(normal, 49), 'patient'), 1);
assert.equal(treatWoundsCooldown(advanceMinutes(normal, 50), 'patient'), 0);
const continual = logTreatWounds(takeShortRest(start, 'Treat'), 'patient', 'Done', true);
assert.equal(treatWoundsCooldown(continual, 'patient'), 0);
assert.equal(treatWoundsCooldown(normal, 'other'), 0);
assert.equal(treatWoundsCooldown(takeDailyRest(normal, 'Rest'), 'patient'), 0);
assert.equal(treatWoundsCooldown({ ...start, totalMinutes: 20, treatWoundsAt: { patient: 10 } }, 'patient'), 50);
const pc = { id: 'pc', name: 'Test', level: 20, skills: { crafting: { profRank: 8, modifier: 30 }, medicine: { profRank: 4, modifier: 10 } }, feats: [{ name: 'Continual Recovery' }] } as unknown as CharacterSheet;
assert.equal(hasContinualRecovery(pc), true);
assert.equal(hasContinualRecovery({ ...pc, feats: [] }), false);
const random = Math.random;
try {
  Math.random = () => 0.99;
  const crit = runEarnIncomeCheck(pc, 'crafting', 20, 8, 1);
  assert.equal(crit.degree, 'criticalSuccess');
  assert.equal(crit.dc, 40);
  assert.equal(crit.dailyGp, 300);
  assert.equal(crit.totalGp, 2400);
  const low = runEarnIncomeCheck({ ...pc, level: 2 }, 'crafting', 20, 8, 1);
  assert.equal(low.dc, 16);
  assert.throws(() => runEarnIncomeCheck(pc, 'athletics', 1, 8, 1));
} finally { Math.random = random; }
console.log('Skill downtime regressions passed');
