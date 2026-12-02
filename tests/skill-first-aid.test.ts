import assert from 'node:assert/strict';
import { isBleeding, removeBleeding, stabilizationDC, stabilizePatient } from '../src/lib/skillFirstAid';
import { repairMinutes, repairDurationLabel, riskySurgeryCheck } from '../src/lib/skillRecovery';
import { formatDuration, logTimedActivity, newRestClock } from '../src/lib/restTracking';
import type { CharacterSheet, Combatant, ImportedFeat } from '../src/types/pf2e';

const patient = { currentHp: 0, defeated: false, actionsRemaining: 0, feats: [], conditions: [
  { name: 'Dying', value: 2 }, { name: 'Wounded', value: 1 },
  { name: 'Persistent Damage', damageType: 'bleed' }, { name: 'Persistent Damage', damageType: 'fire' },
] } as unknown as Combatant;
const feat = (name: string) => ({ name }) as ImportedFeat;
assert.equal(stabilizationDC(patient), 17);
assert.equal(stabilizationDC({ ...patient, feats: [feat('Toughness')] }), 16);
assert.equal(stabilizationDC({ ...patient, feats: [feat('Toughness'), feat("Mountain’s Stoutness")] }), 13);
for (const degree of ['success', 'criticalSuccess'] as const) {
  const result = stabilizePatient(patient, degree);
  assert.equal(result.currentHp, 0);
  assert.equal(result.conditions.some(c => c.name === 'Dying'), false);
  assert.equal(result.conditions.find(c => c.name === 'Wounded')?.value, 2);
  assert.ok(result.conditions.some(c => c.name === 'Unconscious'));
  assert.equal(result.defeated, false);
}
assert.equal(stabilizePatient(patient, 'failure'), patient);
assert.equal(stabilizePatient(patient, 'criticalFailure').conditions.find(c => c.name === 'Dying')?.value, 3);
assert.equal(stabilizePatient({ ...patient, conditions: [{ name: 'Dying', value: 3 }] }, 'criticalFailure').defeated, true);
assert.equal(stabilizePatient({ ...patient, conditions: [{ name: 'Dying', value: 2 }, { name: 'Doomed', value: 1 }] }, 'criticalFailure').defeated, true);
assert.equal(removeBleeding(patient.conditions).some(isBleeding), false);
assert.ok(removeBleeding(patient.conditions).some(c => c.damageType === 'fire'));
assert.equal(patient.conditions.find(c => c.name === 'Dying')?.value, 2);

const crafter = { level: 7, skills: { medicine: { profRank: 2, modifier: 6 }, crafting: { profRank: 2, modifier: 6 } }, feats: [feat('Quick Repair'), feat('Risky Surgery')] } as unknown as CharacterSheet;
assert.equal(repairMinutes({ ...crafter, feats: [] }), 10);
assert.equal(repairMinutes(crafter), 1);
const master = { ...crafter, skills: { ...crafter.skills, crafting: { profRank: 6 as const, modifier: 15 } } };
const legendary = { ...crafter, skills: { ...crafter.skills, crafting: { profRank: 8 as const, modifier: 20 } } };
assert.equal(repairDurationLabel(master), '3 actions');
assert.equal(repairDurationLabel(legendary), '1 action');
assert.equal(formatDuration(repairMinutes(master)), '6 sec');
assert.equal(formatDuration(repairMinutes(legendary)), '2 sec');
const clock = logTimedActivity(newRestClock(), 1, 'Repair');
assert.equal(clock.totalMinutes, 1);
assert.equal(clock.shortRestsToday, 0);
assert.equal(riskySurgeryCheck(crafter, 6, 7).total, 15);
assert.equal(riskySurgeryCheck(crafter, 6, 7).degree, 'criticalSuccess');
assert.equal(riskySurgeryCheck(crafter, 6, 6).degree, 'failure');
console.log('First Aid and recovery feat regression tests passed');
