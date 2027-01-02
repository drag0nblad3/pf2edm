import './bastion-blessed-one.cases';
import './archetype-created-spells.cases';
import './chronoskimmer.cases';
import './bellflower-tiller.cases';
import './champion-archetype.cases';
import './archer-psychic-cavalier.cases';
import './beastmaster.cases';
import assert from 'node:assert/strict';
import type { Combatant } from '../src/types/pf2e';
import { hero, enemy, geometry } from './rules-atomic-strike.core-reactions-checkpoints.cases';
import { initialCombatantSnapshot, dispatchCombatAction } from '../src/lib/rules/integration/basicCombatActions';
import { resolveCombatDamageMitigation } from '../src/lib/rules/integration/combatDamageMitigation';
import { hasCondition, getConditionValue } from '../src/lib/rules/combat/conditionState';

// 1. Dread Marshal Aura: critical Strike applies Frightened 1 via strike.condition.
const attacker: Combatant = {
  ...hero,
  conditions: [{ name: 'Dread Marshal Aura', value: 1, sourceId: 'dread-marshal-stance' }],
};
const target: Combatant = { ...enemy, ac: 10, conditions: [] };
const enc = { ...geometry.encounter, id: 'marshal-hook-test' };
const g = { ...geometry, encounter: enc, strike: { ...geometry.strike, encounter: enc, turnOwnerId: attacker.id } };

const start = initialCombatantSnapshot([attacker, target]);
const weaponId = attacker.weapons[0].id;
const req = { id: 'dm-crit', actorId: attacker.id, actionId: 'basic:strike', targetIds: [target.id], choices: { weaponId } };
// High roll (0.99 -> natural 20) forces critical hit.
const crit = dispatchCombatAction(start, req, start.revision, g, { next: () => 0.99 });
assert.equal(crit.snapshot.receipts[0]?.status, 'completed');
const afterCritTarget = crit.snapshot.state.find((c) => c.id === target.id)!;
assert.equal(hasCondition(afterCritTarget, 'Frightened'), true);
assert.equal(getConditionValue(afterCritTarget, 'Frightened'), 1);

// Non-crit hit does NOT apply Dread Marshal Frightened 1.
const normalStart = initialCombatantSnapshot([attacker, { ...target, ac: 25 }]);
const hit = dispatchCombatAction(normalStart, { ...req, id: 'dm-hit' }, normalStart.revision, g, { next: () => 0.5 });
const afterHitTarget = hit.snapshot.state.find((c) => c.id === target.id)!;
assert.equal(hasCondition(afterHitTarget, 'Frightened'), false);

// Devrin's Cunning Stance: hitting an off-guard enemy costs it its reactions; otherwise nothing.
const sly = { ...attacker, conditions: [{ name: 'Devrin Marshal Aura' as const, sourceId: attacker.id }] };
const struck = (foe: Combatant) => {
  const before = initialCombatantSnapshot([sly, foe]);
  return dispatchCombatAction(before, { ...req, id: 'devrin' }, before.revision, g, { next: () => 0.6 }).snapshot.state.find((c) => c.id === foe.id)!;
};
assert.equal(hasCondition(struck({ ...target, conditions: [{ name: 'Off-Guard' }] }), 'No Reactions'), true);
assert.equal(hasCondition(struck(target), 'No Reactions'), false);

// 2. Push Back the Dead!: undead Strike resistance applies in combatDamageMitigation.
const undeadAttacker: Combatant = { ...enemy, id: 'undead-1', traits: ['undead'] };
const wardedAlly: Combatant = {
  ...hero,
  id: 'ally-warded',
  conditions: [{ name: 'Push Back the Dead!', value: 4, sourceId: 'push-back-the-dead' }],
};
const mitigatedUndead = resolveCombatDamageMitigation(
  [undeadAttacker, wardedAlly],
  wardedAlly,
  { targetId: wardedAlly.id, rawDamage: 10, damageType: 'slashing', isCrit: false, extra: { attackerId: undeadAttacker.id, strike: true, physicalAttack: true } },
);
assert.equal(mitigatedUndead.total, 6);

// Living attacker Strike is NOT reduced by Push Back the Dead!.
const livingAttacker: Combatant = { ...enemy, id: 'living-1', traits: ['humanoid'] };
const mitigatedLiving = resolveCombatDamageMitigation(
  [livingAttacker, wardedAlly],
  wardedAlly,
  { targetId: wardedAlly.id, rawDamage: 10, damageType: 'slashing', isCrit: false, extra: { attackerId: livingAttacker.id, strike: true, physicalAttack: true } },
);
assert.equal(mitigatedLiving.total, 10);

console.log('Marshal engine hooks passed (Dread Marshal Aura crit Frightened 1 + Push Back the Dead! undead Strike resistance).');
