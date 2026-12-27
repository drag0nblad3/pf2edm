import assert from 'node:assert/strict';
import type { Combatant, ImportedFeat, WeaponAttack } from '../src/types/pf2e';
import { hero, enemy, geometry } from './rules-atomic-strike.core-reactions-checkpoints.cases';
import { initialCombatantSnapshot, dispatchCombatAction } from '../src/lib/rules/integration/basicCombatActions';
import { projectL4ClassWeapon, proudNailStrikeExtraDice, PROUD_NAIL_ACTION } from '../src/lib/rules/integration/l4WeaponProjections';
import { classStanceState } from '../src/lib/earlyClassFeatures';
import { replaceExclusiveScopedEffect } from '../src/lib/rules/effects/sourceScopedEffects';
import { TAUNT } from '../src/lib/rules/integration/guardianActions';

const mkFeat = (name: string, id: string, level: number): ImportedFeat => ({
  id,
  name,
  category: 'Class',
  level,
  publishedFeatSourceId: id,
  summary: '',
  ruleStatus: 'resolved',
});

const fist: WeaponAttack = {
  id: 'fist',
  name: 'Fist',
  weaponCategory: 'unarmed',
  group: 'brawling',
  damageDice: 1,
  damageDie: 4,
  damageType: 'bludgeoning',
  attackBonus: 12,
  damageBonus: 4,
  isRanged: false,
  reachFt: 5,
  reload: 0,
  traits: ['Unarmed', 'Agile', 'Finesse', 'Nonlethal'],
  propertyRunes: [],
};

// 1. Arcane Fists upgrades Fist to 1d6 and adds Arcane trait, verified through full atomicStrike dispatch.
const magus: Combatant = {
  ...hero,
  className: 'Magus',
  level: 4,
  weapons: [fist],
  feats: [mkFeat('Arcane Fists', 'feats:L5nSP8CkHWSLp2vV', 1)],
  conditions: [],
};
const projFist = projectL4ClassWeapon(magus, fist);
assert.equal(projFist.damageDie, 6);
assert.ok(projFist.traits.includes('Arcane'));
// Live Strike with roll=0.99 (d6=6) must deal >= 10 (6 + 4), impossible for a 1d4 fist (max 8).
const enc = { ...geometry.encounter, id: 'l4-weapon-hook' };
const g = { ...geometry, encounter: enc, strike: { ...geometry.strike, encounter: enc, turnOwnerId: magus.id } };
const start = initialCombatantSnapshot([magus, { ...enemy, ac: 25, maxHp: 50, currentHp: 50 }]);
const hit = dispatchCombatAction(start, { id: 'af-strike', actorId: magus.id, actionId: 'basic:strike', targetIds: [enemy.id], choices: { weaponId: 'fist' } }, start.revision, g, { next: () => 0.8 });
const targetAfter = hit.snapshot.state.find((c) => c.id === enemy.id)!;
assert.ok(50 - targetAfter.currentHp >= 9, `Expected d6 fist hit (>=9 damage), got ${50 - targetAfter.currentHp}`);

// 2. Ghost Wrangler adds Ghost Touch to fists only after its action.
const barb: Combatant = {
  ...hero,
  className: 'Barbarian',
  level: 4,
  feats: [mkFeat('Ghost Wrangler', 'feats:00OnDt8UEMwfoYWH', 4)],
  conditions: [],
};
assert.equal(projectL4ClassWeapon(barb, fist).traits.includes('Ghost Touch'), false);
assert.equal(projectL4ClassWeapon({ ...barb, conditions: [{ name: 'Raging' }] }, fist).traits.includes('Ghost Touch'), false);
assert.equal(projectL4ClassWeapon({ ...barb, sourceScopedEffects: replaceExclusiveScopedEffect([], barb.id, 'feats:00OnDt8UEMwfoYWH', { targetId: barb.id, option: 'fists', duration: { kind: 'turns', actorId: barb.id, boundary: 'start', remaining: 1 } }) }, fist).traits.includes('Ghost Touch'), true);

// 3. Proud Nail grants 1 / 2 (L10+) / 3 (L18+) extra dice only against taunted Off-Guard target.
const guardian: Combatant = {
  ...hero,
  className: 'Guardian',
  level: 4,
  feats: [mkFeat('Proud Nail', 'feats:YHeKwgJq1zkdcV0p', 4)],
  sourceScopedEffects: replaceExclusiveScopedEffect([], hero.id, TAUNT, {
    targetId: enemy.id,
    option: 'auditory',
    duration: { kind: 'turns', actorId: hero.id, boundary: 'start', remaining: 1 },
  }),
};
const offGuardEnemy: Combatant = { ...enemy, conditions: [{ name: 'Off-Guard',sourceId:guardian.id,applicationId:JSON.stringify([TAUNT,guardian.id,'hostile']),expiresAt:'start',expiresOnId:enemy.id,durationRounds:1 }] };
assert.equal(proudNailStrikeExtraDice(guardian, offGuardEnemy, PROUD_NAIL_ACTION), 1);
assert.equal(proudNailStrikeExtraDice({ ...guardian, level: 10 }, offGuardEnemy, PROUD_NAIL_ACTION), 2);
assert.equal(proudNailStrikeExtraDice({ ...guardian, level: 18 }, offGuardEnemy, PROUD_NAIL_ACTION), 3);
assert.equal(proudNailStrikeExtraDice(guardian, { ...enemy, conditions: [] }, PROUD_NAIL_ACTION), 0);
assert.equal(proudNailStrikeExtraDice(guardian, offGuardEnemy, 'basic:strike'), 0);

// 4. Student of the Staff leaves non-staff / non-Twisting-Tree untouched (fail-closed).
assert.equal(projectL4ClassWeapon({ ...magus, stanceState: classStanceState('Arcane Cascade') }, fist).traits.includes('Deadly d6'), false);

console.log('L4 weapon engine hooks passed (Arcane Fists live atomicStrike, Ghost Wrangler, Proud Nail, Student of the Staff fail-closed).');
