import assert from 'node:assert/strict';
import { hasCondition } from '../src/lib/rules/combat/conditionState';
import { advanceAffliction } from '../src/lib/rules/effects/afflictions';
import { enhancedAfflictionRecovery } from '../src/lib/rules/integration/afflictionComposition';
import { SLAM_DOWN } from '../src/lib/rules/integration/ordinaryAthleticsActions';
import { strikeIntoManeuverIssue, strikeIntoManeuverRequest } from '../src/lib/rules/integration/strikeIntoManeuver';
import { strikeVariantRequest } from '../src/lib/rules/integration/strikeVariants';
import type { Combatant } from '../src/types/pf2e';
import { act, creature, geometry, hero } from './support/castingBoard';

const KNOCK_SENSE = 'feats:gVXefUaMzg7S1vpm';
const fighter = (feat: string, over: Partial<Combatant> = {}) => hero('Fighter', 4, { selectedFeats: [feat] }, over);
{
  // Slam Down: a melee Strike, then a Trip at the same multiple attack penalty.
  const me = fighter('Slam Down'), w = me.weapons.find((x) => !x.isRanged)!, two = { ...me, weapons: [{ ...w, handsRequired: 2 as const }], heldWeaponHands: { [w.id]: 2 as const }, freeHands: 0 };
  const foe = creature({ x: me.x + 1, currentHp: 90, maxHp: 90, size: 'Medium' }), state = [two, foe];
  const slam = (attempt = true, from = state, d20 = 15) => act(from, strikeIntoManeuverRequest('slam', me.id, SLAM_DOWN, foe.id, w.id, attempt), { d20 }).state;
  const done = slam();
  assert.ok(done[1].currentHp < 90);
  assert.equal(hasCondition(done[1], 'Prone'), true, 'both hands on the weapon still allow the Trip');
  assert.deepEqual([done[0].actionsRemaining, done[0].attacksThisTurn, done[0].flourishUsed], [1, 2, true]);
  const kept = slam(false);
  assert.equal(hasCondition(kept[1], 'Prone'), false);
  assert.equal(kept[0].attacksThisTurn, 1);
  const missed = slam(true, state, 2);
  assert.deepEqual([missed[1].currentHp, hasCondition(missed[1], 'Prone'), missed[0].attacksThisTurn], [90, false, 1]);
  assert.match(strikeIntoManeuverIssue([{ ...two, flourishUsed: true }, foe], me.id, SLAM_DOWN, foe.id, w.id, geometry(me.id).strike) ?? '', /Flourish/);
}
{
  // Knock Sense: a nonlethal Strike that ends an ally's confusion if it deals damage.
  const me = fighter('Knock Sense'), w = me.weapons.find((x) => !x.isRanged)!;
  const ally = hero('Bard', 4, {}, { id: 'ally', x: me.x + 1, y: me.y, conditions: [{ name: 'Confused' }] });
  const knock = (d20: number, to = ally) => act([me, to, creature({ x: 12 })], strikeVariantRequest('knock', me.id, KNOCK_SENSE, to.id, w.id), { d20 }).state;
  const hit = knock(15);
  assert.ok(hit[1].currentHp < ally.currentHp);
  assert.equal(hasCondition(hit[1], 'Confused'), false);
  assert.equal(hasCondition(knock(2)[1], 'Confused'), true);
  assert.throws(() => knock(15, { ...ally, conditions: [] }), 'only a confused ally');
  assert.throws(() => act([me, creature({ x: me.x + 1 })], strikeVariantRequest('knock', me.id, KNOCK_SENSE, 'foe', w.id), { d20: 15 }));
}
{
  // Inured to Alchemy: only poisons that come from alchemical items.
  const me = fighter('Inured to Alchemy');
  assert.equal(enhancedAfflictionRecovery(me as never, 'poison', 'equipment:any'), 'enhanced-poison');
  assert.equal(enhancedAfflictionRecovery(me as never, 'poison', 'creature-ability:any'), undefined);
  assert.equal(enhancedAfflictionRecovery(hero('Fighter', 4) as never, 'poison', 'equipment:any'), undefined);
  const stage = { intervalSeconds: 6 }, def = { id: 'equipment:any', kind: 'poison', stages: [stage, stage, stage, stage] } as never;
  const at = (degree: 'success' | 'criticalSuccess') => advanceAffliction(def, { instanceId: 'i', definitionId: 'equipment:any', stage: 4, onsetPending: false, startedAt: 0, nextSaveAt: 6, consecutiveSuccesses: 0 }, 6, degree, 'enhanced-poison').state?.stage;
  assert.deepEqual([at('success'), at('criticalSuccess')], [2, 1]);
}
console.log('Fighter feats in play');
