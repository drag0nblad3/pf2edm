import assert from 'node:assert/strict';
import type { Combatant, ImportedFeat } from '../src/types/pf2e';
import {
  NONCORE_MARTIAL_FEAT_SPECS,
  ownsNonCoreMartialFeat,
  flyingTackleTripDegree,
  resolveRechargingFlurry,
  resolveBannersInspiration,
  plantBannerTempHp,
  tacticalExpansionExtraTactics,
  settleSetUpStrike,
  hurlAtTheHorizonRangeFt,
  hitTheDirtAcBonus,
  fakeOutAidBonus,
  megatonStrikeExtraDice,
  gadgetSpecialistDailyCount,
} from '../src/lib/rules/integration/classFeatsL4NonCoreMartial';
import { getConditionValue, hasCondition } from '../src/lib/rules/combat/conditionState';

const mkFeat = (s: { id: string; name: string; level: number }): ImportedFeat => ({
  id: s.id,
  name: s.name,
  category: 'Class',
  level: s.level,
  publishedFeatSourceId: s.id,
  summary: '',
  ruleStatus: 'resolved',
});

const mkActor = (overrides: Partial<Combatant>): Combatant =>
  ({
    id: 'pc1',
    name: 'Hero',
    side: 'pc',
    className: 'Commander',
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
    actionsRemaining: 3,
    reactionAvailable: true,
    conditions: [],
    weapons: [],
    feats: [],
    traits: [],
    ...overrides,
  }) as Combatant;

for (const [key, spec] of Object.entries(NONCORE_MARTIAL_FEAT_SPECS)) {
  const pc = mkActor({ className: spec.classes[0], level: Math.max(4, spec.level), feats: [mkFeat(spec)] });
  assert.equal(ownsNonCoreMartialFeat(pc, key as keyof typeof NONCORE_MARTIAL_FEAT_SPECS), true, `Expected ownership for ${key}`);
  assert.equal(ownsNonCoreMartialFeat({ ...pc, feats: [{ ...mkFeat(spec), publishedFeatSourceId: 'feats:wrong' }] }, key as keyof typeof NONCORE_MARTIAL_FEAT_SPECS), false, `Expected conflict rejection for ${key}`);
}

assert.equal(flyingTackleTripDegree(mkActor({ className: 'Guardian', feats: [mkFeat(NONCORE_MARTIAL_FEAT_SPECS.flyingTackle)] }), 'success'), 'criticalSuccess');
const magus = mkActor({ className: 'Magus', spellstrikeSpent: true, feats: [mkFeat(NONCORE_MARTIAL_FEAT_SPECS.rechargingFlurry)] });
assert.equal(resolveRechargingFlurry([magus], 'pc1')![0].spellstrikeSpent, false);

const cmd = mkActor({ className: 'Commander', feats: [mkFeat(NONCORE_MARTIAL_FEAT_SPECS.bannersInspiration), mkFeat(NONCORE_MARTIAL_FEAT_SPECS.plantBanner), mkFeat(NONCORE_MARTIAL_FEAT_SPECS.tacticalExpansion), mkFeat(NONCORE_MARTIAL_FEAT_SPECS.setUpStrike)] });
const ally = mkActor({ id: 'a1', x: 2, y: 1, conditions: [{ name: 'Frightened', value: 2 }] });
const foe = mkActor({ id: 'e1', side: 'enemy', x: 2, y: 2 });
assert.equal(getConditionValue(resolveBannersInspiration([cmd, ally], 'pc1')![1], 'Frightened'), 1);
assert.equal(plantBannerTempHp([cmd, ally], 'pc1')![1].tempHp, 4);
assert.equal(tacticalExpansionExtraTactics(cmd), 2);
assert.ok(hasCondition(settleSetUpStrike([cmd, foe], 'pc1', 'e1', true)[1], 'Off-Guard'));

assert.equal(hurlAtTheHorizonRangeFt(mkActor({ className: 'Exemplar', feats: [mkFeat(NONCORE_MARTIAL_FEAT_SPECS.hurlAtTheHorizon)] }), 0), 20);
assert.equal(hurlAtTheHorizonRangeFt(mkActor({ className: 'Exemplar', feats: [mkFeat(NONCORE_MARTIAL_FEAT_SPECS.hurlAtTheHorizon)] }), 20), 30);

const gs = mkActor({ className: 'Gunslinger', feats: [mkFeat(NONCORE_MARTIAL_FEAT_SPECS.hitTheDirt), mkFeat(NONCORE_MARTIAL_FEAT_SPECS.fakeOut)] });
assert.equal(hitTheDirtAcBonus(gs), 2);
assert.equal(fakeOutAidBonus(gs, 'criticalSuccess'), 2);

const inv = mkActor({ className: 'Inventor', level: 10, feats: [mkFeat(NONCORE_MARTIAL_FEAT_SPECS.megatonStrike), mkFeat(NONCORE_MARTIAL_FEAT_SPECS.gadgetSpecialist)] });
assert.equal(megatonStrikeExtraDice(inv, true), 3);
assert.equal(gadgetSpecialistDailyCount(inv), 3);

console.log(`Non-core martial L1-L4 class feats passed (${Object.keys(NONCORE_MARTIAL_FEAT_SPECS).length} feats).`);
