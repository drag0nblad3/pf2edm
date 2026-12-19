import assert from 'node:assert/strict';
import type { Combatant, ImportedFeat } from '../src/types/pf2e';
import {
  NONCORE_CASTER_FEAT_SPECS,
  ownsNonCoreCasterFeat,
  channelersStanceStatusBonus,
  defendSummonerAcBonus,
  reactiveDismissalReduction,
  ghostlyResonanceGrantsGhostTouch,
  grantVampiricSpellTempHp,
  voidSiphonResistance,
} from '../src/lib/rules/integration/classFeatsL4NonCoreCasters';

const mkFeat = (s: { id: string; name: string; level: number }): ImportedFeat => ({
  id: s.id,
  name: s.name,
  category: 'Class',
  level: s.level,
  publishedFeatSourceId: s.id,
  summary: '',
  ruleStatus: 'resolved',
});
const mkActor = (o: Partial<Combatant>): Combatant =>
  ({ id: 'pc1', name: 'Hero', side: 'pc', className: 'Animist', level: 4, x: 1, y: 1, zFt: 0, maxHp: 40, currentHp: 40, tempHp: 0, ac: 20, speedFt: 25, saves: { fortitude: 8, reflex: 8, will: 8 }, perception: 8, actionsRemaining: 3, reactionAvailable: true, conditions: [], weapons: [], feats: [], traits: [], ...o }) as Combatant;

for (const [key, spec] of Object.entries(NONCORE_CASTER_FEAT_SPECS)) {
  const pc = mkActor({ className: spec.classes[0], level: Math.max(4, spec.level), feats: [mkFeat(spec)] });
  assert.equal(ownsNonCoreCasterFeat(pc, key as keyof typeof NONCORE_CASTER_FEAT_SPECS), true, `Expected ownership for ${key}`);
  assert.equal(ownsNonCoreCasterFeat({ ...pc, feats: [{ ...mkFeat(spec), publishedFeatSourceId: 'feats:wrong' }] }, key as keyof typeof NONCORE_CASTER_FEAT_SPECS), false, `Expected conflict rejection for ${key}`);
}

assert.equal(channelersStanceStatusBonus(mkActor({ className: 'Animist', feats: [mkFeat(NONCORE_CASTER_FEAT_SPECS.channelersStance)] }), 2), 2);
const sum = mkActor({ className: 'Summoner', feats: [mkFeat(NONCORE_CASTER_FEAT_SPECS.defendSummoner), mkFeat(NONCORE_CASTER_FEAT_SPECS.reactiveDismissal)] });
assert.equal(defendSummonerAcBonus(sum), 2);
assert.equal(reactiveDismissalReduction(sum), 8);
assert.equal(ghostlyResonanceGrantsGhostTouch(mkActor({ className: 'Runesmith', feats: [mkFeat(NONCORE_CASTER_FEAT_SPECS.ghostlyResonance)] })), true);
const nec = mkActor({ className: 'Necromancer', level: 6, feats: [mkFeat(NONCORE_CASTER_FEAT_SPECS.vampiricSpell), mkFeat(NONCORE_CASTER_FEAT_SPECS.voidSiphon)] });
assert.equal(grantVampiricSpellTempHp(nec, 3).tempHp, 3);
assert.equal(voidSiphonResistance(nec), 3);

console.log(`Non-core caster L1-L4 class feats passed (${Object.keys(NONCORE_CASTER_FEAT_SPECS).length} feats).`);
