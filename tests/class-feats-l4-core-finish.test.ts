import assert from 'node:assert/strict';
import type { Combatant, ImportedFeat } from '../src/types/pf2e';
import {
  CORE_FINISH_FEAT_SPECS,
  ownsCoreFinishFeat,
  farabellusFlipAcBonus,
  inuredToAlchemyStageReduction,
  settleKnockSenseHit,
  brutalCrushStupefiedValue,
  ripAndTearBleedFormula,
  prayerTouchedWeaponBonus,
  undyingConvictionStatusBonus,
  inspiringResilienceBonus,
  settleStrategicAssessment,
  strategicReposeDamageType,
  peafowlStanceFreeStepEligible,
  tranceOfCeleritySpeedBonusFt,
  psiStrikesExtraDamage,
  resolveViolentUnleash,
  resolveScatterSwarm,
  elementalDefenseResistance,
  placeSpellProtectionArray,
  spellProtectionArrayBonus,
  evolutionExtraSlotRank,
  resolveLeadingDance,
} from '../src/lib/rules/integration/classFeatsL4CoreFinish';
import {
  CORE_REST_FEAT_SPECS,
  ownsCoreRestFeat,
  tenaciousToxinsDcBonus,
  ghostWranglerHasGhostTouch,
  ritualResearcherCircumstanceBonus,
  resolveBestialSnarling,
  acceleratingTouchSpeedBonusFt,
  divineInfusionDamageBonus,
  leshyFamiliarExtraAbilities,
  snareSpecialistDailySnares,
  predictableCheckBonus,
  magicalTricksterSneakAttackAllowed,
} from '../src/lib/rules/integration/classFeatsL4CoreRest';
import { hasCondition } from '../src/lib/rules/combat/conditionState';

const makeFeat = (spec: { id: string; name: string; level: number }): ImportedFeat => ({
  id: spec.id,
  name: spec.name,
  category: 'Class',
  level: spec.level,
  publishedFeatSourceId: spec.id,
  summary: '',
  ruleStatus: 'resolved',
});

const actor = (overrides: Partial<Combatant>): Combatant =>
  ({
    id: 'pc1',
    name: 'Hero',
    side: 'pc',
    className: 'Fighter',
    level: 4,
    x: 1,
    y: 1,
    zFt: 0,
    maxHp: 40,
    currentHp: 40,
    tempHp: 0,
    ac: 20,
    speedFt: 25,
    saves: { fortitude: 8, reflex: 8, will: 8 },
    perception: 8,
    spellDC: 20,
    actionsRemaining: 3,
    reactionAvailable: true,
    conditions: [],
    weapons: [],
    feats: [],
    traits: [],
    ...overrides,
  }) as Combatant;

// Verify exact ownership across all 49 core-finish specs + 48 core-rest specs (97 feats total)
for (const [key, spec] of Object.entries(CORE_FINISH_FEAT_SPECS)) {
  const pc = actor({ className: spec.classes[0], level: Math.max(4, spec.level), feats: [makeFeat(spec)] });
  assert.equal(ownsCoreFinishFeat(pc, key as keyof typeof CORE_FINISH_FEAT_SPECS), true, `Expected ownership for ${key}`);
  assert.equal(ownsCoreFinishFeat({ ...pc, feats: [{ ...makeFeat(spec), publishedFeatSourceId: 'feats:conflict' }] }, key as keyof typeof CORE_FINISH_FEAT_SPECS), false, `Expected conflict rejection for ${key}`);
}
for (const [key, spec] of Object.entries(CORE_REST_FEAT_SPECS)) {
  const pc = actor({ className: spec.classes[0], level: Math.max(4, spec.level), feats: [makeFeat(spec)] });
  assert.equal(ownsCoreRestFeat(pc, key as keyof typeof CORE_REST_FEAT_SPECS), true, `Expected ownership for ${key}`);
  assert.equal(ownsCoreRestFeat({ ...pc, feats: [{ ...makeFeat(spec), publishedFeatSourceId: 'feats:conflict' }] }, key as keyof typeof CORE_REST_FEAT_SPECS), false, `Expected conflict rejection for ${key}`);
}

// Focused behavioral assertions — shared multi-class
const fighter = actor({
  className: 'Fighter',
  feats: [
    makeFeat(CORE_FINISH_FEAT_SPECS.farabellusFlip),
    makeFeat(CORE_FINISH_FEAT_SPECS.inuredToAlchemy),
    makeFeat(CORE_FINISH_FEAT_SPECS.knockSense),
  ],
});
assert.equal(farabellusFlipAcBonus(fighter), 2);
assert.equal(farabellusFlipAcBonus({ ...fighter, reactionAvailable: false }), 0);
assert.equal(inuredToAlchemyStageReduction(fighter, 'criticalSuccess', false), 3);
assert.equal(inuredToAlchemyStageReduction(fighter, 'success', true), 1);
const confusedAlly = actor({ id: 'a1', side: 'pc', conditions: [{ name: 'Confused' }] });
assert.equal(hasCondition(settleKnockSenseHit([fighter, confusedAlly], 'pc1', 'a1')[1], 'Confused'), false);

const druid = actor({ className: 'Druid', level: 12, feats: [makeFeat(CORE_FINISH_FEAT_SPECS.brutalCrush), makeFeat(CORE_FINISH_FEAT_SPECS.ripAndTear)] });
assert.equal(brutalCrushStupefiedValue(druid, 'criticalSuccess'), 3);
assert.equal(ripAndTearBleedFormula(druid), '2d6');

const oracle = actor({ className: 'Oracle', feats: [makeFeat(CORE_FINISH_FEAT_SPECS.prayerTouchedWeapon), makeFeat(CORE_FINISH_FEAT_SPECS.tranceOfCelerity)] });
assert.deepEqual(prayerTouchedWeaponBonus(oracle, true), { dice: '1d6', type: 'vitality' });
assert.equal(tranceOfCeleritySpeedBonusFt(oracle, 3), 15);

const cleric = actor({ className: 'Cleric', feats: [makeFeat(CORE_FINISH_FEAT_SPECS.undyingConviction)] });
const undeadAlly = actor({ id: 'u1', side: 'pc', x: 3, y: 1 });
assert.equal(undyingConvictionStatusBonus([cleric, undeadAlly], undeadAlly), 2);

const bard = actor({ className: 'Bard', feats: [makeFeat(CORE_FINISH_FEAT_SPECS.inspiringResilience), makeFeat(CORE_REST_FEAT_SPECS.ritualResearcher), makeFeat(CORE_REST_FEAT_SPECS.bestialSnarling)] });
assert.equal(inspiringResilienceBonus([bard, undeadAlly], undeadAlly, true), 2);
assert.equal(ritualResearcherCircumstanceBonus(bard), 2);
const foe = actor({ id: 'e1', side: 'enemy', className: '', x: 2, y: 1, saves: { fortitude: 8, reflex: 8, will: 8 }, weaknesses: [{ type: 'area', value: 5 }] });
const bs = resolveBestialSnarling([bard, foe], 'pc1', 'e1', 10, 10)!;
assert.ok(hasCondition(bs.state[1], 'Frightened'));

// Investigator
const inv = actor({ className: 'Investigator', feats: [makeFeat(CORE_FINISH_FEAT_SPECS.strategicAssessment), makeFeat(CORE_FINISH_FEAT_SPECS.strategicRepose)] });
assert.equal(settleStrategicAssessment([inv, foe], 'pc1', 'e1', 'weaknesses').length, 2);
assert.equal(strategicReposeDamageType(inv, true), 'vitality');

// Monk
const monk = actor({ className: 'Monk', feats: [makeFeat(CORE_FINISH_FEAT_SPECS.peafowlStance)] });
assert.equal(peafowlStanceFreeStepEligible(monk, true), true);

// Psychic
const psychic = actor({ className: 'Psychic', feats: [makeFeat(CORE_FINISH_FEAT_SPECS.psiStrikes), makeFeat(CORE_FINISH_FEAT_SPECS.violentUnleash)] });
assert.deepEqual(psiStrikesExtraDamage(psychic, true), { dice: '1d6', type: 'force' });
const vu = resolveViolentUnleash([psychic, foe], 'pc1', true, (sides) => (sides === 20 ? 1 : 3))!;
assert.deepEqual(vu.hitTargetIds, ['e1']);
assert.equal(vu.damageDice, 2);
assert.ok(vu.state[1].currentHp < 40);

// Witch
const witch = actor({ className: 'Witch', feats: [makeFeat(CORE_FINISH_FEAT_SPECS.scatterSwarm)] });
const sw = resolveScatterSwarm([witch, foe], 'pc1', 'e1', true, () => 1)!;
assert.equal(sw[1].currentHp, 35);

// Wizard
const wizard = actor({ className: 'Wizard', feats: [makeFeat(CORE_FINISH_FEAT_SPECS.elementalDefense), makeFeat(CORE_FINISH_FEAT_SPECS.spellProtectionArray)] });
assert.equal(elementalDefenseResistance(wizard, 2, true), 4);
const spa = placeSpellProtectionArray([wizard, undeadAlly], 'pc1', 'u1')!;
assert.equal(spellProtectionArrayBonus(spa, undeadAlly), 1);

// Sorcerer
const sorc = actor({ className: 'Sorcerer', level: 5, feats: [makeFeat(CORE_FINISH_FEAT_SPECS.divineEvolution)] });
assert.equal(evolutionExtraSlotRank(sorc, 'divineEvolution'), 3);

// Swashbuckler
const swash = actor({ className: 'Swashbuckler', feats: [makeFeat(CORE_FINISH_FEAT_SPECS.leadingDance)] });
const ld = resolveLeadingDance([swash, foe], 'pc1', 'e1', 10, 10)!;
assert.equal(ld.forcedMoveFt, 5);
const ldCf = resolveLeadingDance([swash, foe], 'pc1', 'e1', 0, 1)!;
assert.ok(hasCondition(ldCf.state[0], 'Prone'));

// Core-rest behavioral spot checks
const alch = actor({ className: 'Alchemist', feats: [makeFeat(CORE_REST_FEAT_SPECS.tenaciousToxins)] });
assert.equal(tenaciousToxinsDcBonus(alch), 2);
assert.equal(ghostWranglerHasGhostTouch(actor({ className: 'Barbarian', feats: [makeFeat(CORE_REST_FEAT_SPECS.ghostWrangler)] })), true);
assert.equal(acceleratingTouchSpeedBonusFt(actor({ className: 'Champion', feats: [makeFeat(CORE_REST_FEAT_SPECS.acceleratingTouch)] })), 10);
assert.equal(divineInfusionDamageBonus(actor({ className: 'Cleric', feats: [makeFeat(CORE_REST_FEAT_SPECS.divineInfusion)] }), 2), 2);
assert.equal(leshyFamiliarExtraAbilities(actor({ className: 'Druid', feats: [makeFeat(CORE_REST_FEAT_SPECS.leshyFamiliarSecrets)] })), 1);
assert.equal(snareSpecialistDailySnares(actor({ className: 'Ranger', feats: [makeFeat(CORE_REST_FEAT_SPECS.snareSpecialist)] }), 4), 4);
const rogue = actor({ className: 'Rogue', feats: [makeFeat(CORE_REST_FEAT_SPECS.predictable), makeFeat(CORE_REST_FEAT_SPECS.magicalTrickster)] });
assert.equal(predictableCheckBonus(rogue, 'criticalSuccess'), 2);
assert.equal(magicalTricksterSneakAttackAllowed(rogue, true), true);

console.log(`Core finish L1-L4 class feats passed (${Object.keys(CORE_FINISH_FEAT_SPECS).length + Object.keys(CORE_REST_FEAT_SPECS).length} feats).`);
