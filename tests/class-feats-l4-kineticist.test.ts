import assert from 'node:assert/strict';
import type { Combatant, ImportedFeat } from '../src/types/pf2e';
import {
  KINETICIST_L4_FEAT_SPECS,
  ownsKineticistL4Feat,
  thermalNimbusAmount,
  deflectingWaveResistance,
  safeElementsProtectsAllies,
  kineticistImpulseCount,
} from '../src/lib/rules/integration/classFeatsL4Kineticist';

const mkFeat = (s: { id: string; name: string; level: number }): ImportedFeat => ({
  id: s.id,
  name: s.name,
  category: 'Class',
  level: s.level,
  publishedFeatSourceId: s.id,
  summary: '',
  ruleStatus: 'resolved',
});
const kin = (o: Partial<Combatant>): Combatant =>
  ({ id: 'k1', name: 'Kael', side: 'pc', className: 'Kineticist', level: 4, x: 1, y: 1, zFt: 0, maxHp: 40, currentHp: 40, tempHp: 0, ac: 20, speedFt: 25, saves: { fortitude: 8, reflex: 8, will: 8 }, perception: 8, actionsRemaining: 3, reactionAvailable: true, conditions: [], weapons: [], feats: [], traits: [], ...o }) as Combatant;

for (const [key, spec] of Object.entries(KINETICIST_L4_FEAT_SPECS)) {
  const pc = kin({ level: Math.max(4, spec.level), feats: [mkFeat(spec)] });
  assert.equal(ownsKineticistL4Feat(pc, key as keyof typeof KINETICIST_L4_FEAT_SPECS), true, `Expected ownership for ${key}`);
  assert.equal(ownsKineticistL4Feat({ ...pc, feats: [{ ...mkFeat(spec), publishedFeatSourceId: 'feats:wrong' }] }, key as keyof typeof KINETICIST_L4_FEAT_SPECS), false, `Expected conflict rejection for ${key}`);
}

const full = kin({
  level: 6,
  feats: [
    mkFeat(KINETICIST_L4_FEAT_SPECS.thermalNimbus),
    mkFeat(KINETICIST_L4_FEAT_SPECS.deflectingWave),
    mkFeat(KINETICIST_L4_FEAT_SPECS.safeElements),
    mkFeat(KINETICIST_L4_FEAT_SPECS.lavaLeap),
  ],
});
assert.equal(thermalNimbusAmount(full), 3);
assert.equal(deflectingWaveResistance(full, 'bludgeoning'), 6);
assert.equal(deflectingWaveResistance(full, 'fire'), 12);
assert.equal(deflectingWaveResistance(full, 'cold'), 0);
assert.equal(safeElementsProtectsAllies(full), true);
assert.equal(kineticistImpulseCount(full), 3);

console.log(`Kineticist L1-L4 feats passed (${Object.keys(KINETICIST_L4_FEAT_SPECS).length} feats).`);
