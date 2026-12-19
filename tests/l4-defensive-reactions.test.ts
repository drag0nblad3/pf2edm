import assert from 'node:assert/strict';
import type { Combatant, ImportedFeat } from '../src/types/pf2e';
import {
  L4_DEFENSIVE_REACTION_SPECS,
  useFarabellusFlip,
  useHitTheDirt,
  useDeflectingWave,
  useVoidSiphon,
  useInspiringResilience,
  useEmergencyTarge,
} from '../src/lib/rules/integration/l4DefensiveReactions';

const mkFeat = (s: { id: string; name: string; level: number }): ImportedFeat => ({
  id: s.id,
  name: s.name,
  category: 'Class',
  level: s.level,
  publishedFeatSourceId: s.id,
  summary: '',
  ruleStatus: 'resolved',
});

const base = (o: Partial<Combatant>): Combatant =>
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
    actionsRemaining: 3,
    reactionAvailable: true,
    defeated: false,
    conditions: [],
    weapons: [],
    feats: [],
    traits: [],
    ...o,
  }) as Combatant;

// Farabellus Flip: melee only, spends reaction, rejects second use.
const fighter = base({ className: 'Fighter', feats: [mkFeat(L4_DEFENSIVE_REACTION_SPECS.farabellusFlip)] });
assert.equal(useFarabellusFlip(fighter, false), undefined);
const ff = useFarabellusFlip(fighter, true)!;
assert.equal(ff.acBonus, 2);
assert.equal(ff.actor.reactionAvailable, false);
assert.equal(useFarabellusFlip(ff.actor, true), undefined);

// Hit the Dirt!: ranged only, spends reaction.
const gs = base({ className: 'Gunslinger', feats: [mkFeat(L4_DEFENSIVE_REACTION_SPECS.hitTheDirt)] });
assert.equal(useHitTheDirt(gs, false), undefined);
const htd = useHitTheDirt(gs, true)!;
assert.equal(htd.acBonus, 2);
assert.equal(htd.actor.reactionAvailable, false);

// Deflecting Wave: bludgeoning/slashing = level, acid/fire = 2 * level, rejects cold.
const kin = base({ className: 'Kineticist', level: 5, feats: [mkFeat(L4_DEFENSIVE_REACTION_SPECS.deflectingWave)] });
assert.equal(useDeflectingWave(kin, 'cold'), undefined);
assert.equal(useDeflectingWave(kin, 'bludgeoning')?.resistance, 5);
assert.equal(useDeflectingWave(kin, 'fire')?.resistance, 10);

// Void Siphon: living vs void only.
const nec = base({ className: 'Necromancer', level: 6, feats: [mkFeat(L4_DEFENSIVE_REACTION_SPECS.voidSiphon)] });
assert.equal(useVoidSiphon(nec, 'fire'), undefined);
assert.equal(useVoidSiphon({ ...nec, traits: ['undead'] }, 'void'), undefined);
assert.equal(useVoidSiphon(nec, 'void')?.resistance, 3);

// Inspiring Resilience: requires emotion/fear/mental + owner + ally within 30 ft.
const bard = base({ className: 'Bard', feats: [mkFeat(L4_DEFENSIVE_REACTION_SPECS.inspiringResilience)] });
const ally = base({ id: 'a1', x: 3, y: 1 });
assert.equal(useInspiringResilience([bard, ally], 'pc1', ['fire'], ['pc1', 'a1'], false), undefined);
const ir = useInspiringResilience([bard, ally], 'pc1', ['fear'], ['pc1', 'a1'], true)!;
assert.equal(ir.circumstanceBonus, 2);
assert.deepEqual(ir.allyIds, ['a1']);
assert.equal(ir.state[0].reactionAvailable, false);

// Emergency Targe: Sparkling Targe only.
const magus = base({ className: 'Magus', playerSubclass: 'Sparkling Targe', feats: [mkFeat(L4_DEFENSIVE_REACTION_SPECS.emergencyTarge)] });
assert.equal(useEmergencyTarge({ ...magus, playerSubclass: 'Inexorable Iron' }, true), undefined);
assert.equal(useEmergencyTarge(magus, true)?.actor.reactionAvailable, false);

console.log('L4 defensive reaction handlers passed (6 reactions with trigger gates and single-reaction debit).');
