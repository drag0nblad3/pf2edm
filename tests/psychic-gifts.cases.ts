import assert from 'node:assert/strict';
import type { CharacterSheet, Combatant } from '../src/types/pf2e';
import type { ActionRequest } from '../src/lib/rules/core/contracts';
import { createRecommendedDraft, buildCharacterSheetFromDraft } from '../src/lib/pf2eBuilderData';
import { initializeCombatants } from '../src/lib/combatEngine';
import { carriedItemCheckpointIssue, expectedCarriedItems } from '../src/lib/combatCarriedItems';
import { lookupEquipment } from '../src/lib/equipmentCompendium';
import { createSummonedMinionCombatant } from '../src/lib/pf2eCompanions';
import { computeReachableCells } from '../src/lib/rules/combat/reachability';
import { dispatchCombatAction, equipmentRequest, initialCombatantSnapshot, moveRequest } from '../src/lib/rules/integration/basicCombatActions';
import { settleEncounter } from '../src/lib/rules/integration/encounterSettlement';
import { reviewedOrdinaryDoseStock } from '../src/lib/rules/integration/healingConsumableAdmission';
import { routeNativeHealingConsumable } from '../src/lib/rules/integration/nativeHealingConsumable';
import { sendableItems } from '../src/lib/rules/integration/thoughtfulGift';
import { asThoughtform } from '../src/lib/rules/integration/thoughtformSummoning';
import { cast, creature, encounter, geometry, rolls, tileMap } from './support/castingBoard';

const item = (id: string, name: string, bulk: number, more: object = {}) => ({ id, name, category: 'adventuring', quantity: 1, bulk, bulkVerified: true, hands: 1, carryState: 'held', ...more });
const dose = reviewedOrdinaryDoseStock(lookupEquipment('equipment:2RuepCemJhrpKKao'), 'dose', 2)!;
const sheet = (className: string, id: string, draft: object, over: object): CharacterSheet => ({ ...buildCharacterSheetFromDraft({ ...createRecommendedDraft(className, 4), selectedFeats: [], ...draft } as never), id, equipment: [], weapons: [], shield: undefined, consumables: [], inventory: [], ...over }) as CharacterSheet;
const giver = sheet('Psychic', 'giver', { selectedRank1Spells: ['Thoughtful Gift', 'Mindlink'] }, {
  consumables: [dose],
  inventory: [item('chalk', 'Chalk', 0), item('vial', dose.name, 0.1, { category: 'consumable', quantity: 2, linkedConsumableId: dose.id, equipmentSourceId: dose.equipmentSourceId }), item('anvil', 'Small anvil', 1, { carryState: 'stowed' })],
});
const friend = sheet('Fighter', 'friend', {}, {}), party = [giver, friend];
const board = (hands: Record<string, 1>, theirs: Partial<Combatant> = {}): Combatant[] => party.map((p) => initializeCombatants(party, encounter, []).find((c) => c.sourceCharacterId === p.id)!).map((c, i) => ({
  ...c, x: 5 + i * 6, y: 5, zFt: 0, actionsRemaining: 3, heroPoints: 0, heldWeaponHands: {}, shieldHeld: false, heldItemHands: i ? {} : hands, freeHands: i ? 2 : 2 - Object.keys(hands).length, ...(i ? { currentHp: 5, ...theirs } : {}),
}));
const held = (c: Combatant) => (c.carriedItems ?? []).filter((i) => c.heldItemHands?.[i.id]).map((i) => i.name);
const sound = (state: readonly Combatant[]) => assert.equal(carriedItemCheckpointIssue(JSON.parse(JSON.stringify(state)), expectedCarriedItems(party)), undefined);
const settle = (state: readonly Combatant[], used: Record<string, string[]> = {}) => {
  const done = settleEncounter({ party, combatants: [...state], initialRestrictedAuthority: new Map(), encounter, completedObjectiveIds: [], battleOutcome: 'victory', round: 1, consumablesUsedByPc: used, adjudicationNotes: [] });
  assert.ok(done.ok, JSON.stringify(done));
  return done.payload.consumableExpendituresByPc ?? {};
};
/** Whether the action was carried out, and the board after it. */
const act = (state: Combatant[], request: ActionRequest, turn: string) => { const done = dispatchCombatAction(initialCombatantSnapshot(state), request, 0, geometry(turn), rolls(10)); return { ok: done.snapshot.revision > 0 && done.snapshot.receipts.length > 0, state: done.snapshot.state }; };
const [me, ally] = board({ chalk: 1, vial: 1 });
sound([me, ally]);

// Mindlink: one willing creature within reach learns something; the board only spends the actions and the slot.
{
  const near = { ...ally, x: 6 }, told = cast([me, near], 'Mindlink', [ally.id]);
  assert.equal(told.me.actionsRemaining, 1);
  assert.throws(() => cast([me, ally], 'Mindlink', [ally.id]), 'touch only');
}
// Thoughtful Gift: a held object of light or negligible Bulk leaves one hand for another.
{
  assert.deepEqual(sendableItems(me, 0.1).map((i) => i.id).sort(), ['chalk', 'vial']);
  const lifting = board({ anvil: 1 })[0];
  assert.deepEqual([sendableItems(lifting, 0.1).length, sendableItems(lifting, 1).length], [0, 1]);
  const send = (state: Combatant[], id: string) => cast(state, 'Thoughtful Gift', [ally.id], { choices: { sendItem: id } });
  const chalk = send([me, ally], 'chalk');
  assert.deepEqual([held(chalk.me), held(chalk.at(ally.id)), chalk.me.actionsRemaining], [[dose.name], ['Chalk'], 2]);
  sound(chalk.state);
  assert.deepEqual(settle(chalk.state), {});
  assert.throws(() => send([me, ally], 'anvil'), 'not in hand');
  assert.throws(() => cast([me, ally], 'Thoughtful Gift', [ally.id]), 'nothing chosen');
  assert.throws(() => send([me, { ...ally, conditions: [{ name: 'Unconscious' }] }], 'chalk'), 'nobody awake to take it');

  // A potion arrives ready to drink. Whoever drinks it, it was the sender's.
  const potion = send([me, ally], 'vial'), theirs = potion.at(ally.id), stock = theirs.consumables!.at(-1)!;
  sound(potion.state);
  assert.deepEqual([held(theirs), potion.me.consumables![0].usedThisSession, stock.quantity], [[dose.name], 1, 1]);
  assert.deepEqual(settle(potion.state), {}, 'an unused potion goes back');
  const drunk = routeNativeHealingConsumable(initialCombatantSnapshot(potion.state.map((c) => ({ ...c, actionsRemaining: 3 }))), 'drink', ally.id, stock.id, geometry(ally.id).strike!, rolls(12));
  const swallowed = drunk?.result;
  assert.ok(swallowed?.status === 'completed', JSON.stringify(drunk));
  const after = swallowed.snapshot.state;
  assert.ok(after[1].currentHp > 5);
  assert.deepEqual(held(after[1]), []);
  sound(after);
  const spent = settle(after, { [friend.id]: [dose.name] });
  assert.deepEqual([spent[friend.id] ?? [], spent[giver.id]?.length], [[], 1]);
  // The second dose of the stack is drawn and sent like the first.
  const again = send([{ ...potion.me, actionsRemaining: 3, heldItemHands: { ...potion.me.heldItemHands, vial: 1 }, freeHands: 0 }, theirs], 'vial');
  sound(again.state);
  assert.equal(again.at(ally.id).consumables!.length, 2);

  // With both hands full it lands at their feet, and is picked up from there.
  const [, full] = board({}, { heldWeaponHands: { sword: 2 }, freeHands: 0 }), dropped = send([me, full], 'vial'), floor = dropped.at(ally.id), link = floor.carriedItems!.at(-1)!;
  assert.deepEqual([held(floor), link.initialContainerId], [[], 'ground:11,5']);
  sound(dropped.state);
  const pick = (over: Partial<Combatant>) => act(dropped.state.map((c) => (c.id === ally.id ? { ...c, heldWeaponHands: {}, freeHands: 2, actionsRemaining: 3, ...over } : c)), equipmentRequest('pick', ally.id, 'basic:draw', { kind: 'item', itemId: link.id }), ally.id);
  const picked = pick({ x: 12 });
  assert.ok(picked.ok);
  assert.deepEqual(held(picked.state[1]), [dose.name]);
  sound(picked.state);
  assert.ok(!pick({ x: 13 }).ok, 'out of reach');
}
// Thoughtform Summoning: the construct crosses an enemy's space without a check, but cannot stop there.
{
  const wolf = createSummonedMinionCombatant('animal', 4, me, 5, 12, 0), form = asThoughtform(wolf);
  assert.deepEqual([form.resistances, form.weaknesses], [[{ type: 'physical', value: 1 }], [{ type: 'force', value: 5 }, { type: 'mental', value: 5 }]]);
  // A corridor one square wide with an enemy in it.
  const kept = new Map(tileMap), foe = creature({ x: 7, y: 12 });
  try {
    for (let x = 0; x < 24; x++) for (const y of [11, 13]) tileMap.set(x + ',' + y, { ...tileMap.get(x + ',' + y)!, terrain: 'wall' } as never);
    const reach = (c: Combatant) => computeReachableCells(c, encounter, tileMap, [me, c, foe]);
    assert.equal(reach(wolf).has('8,12'), false);
    assert.deepEqual([reach(form).has('8,12'), reach(form).has('7,12')], [true, false]);
    const go = (c: Combatant, x: number) => act([me, c, foe], moveRequest('go', c.id, 'stride', x, 12), me.id);
    const across = go(form, 8);
    assert.ok(across.ok);
    assert.equal(across.state[1].x, 8);
    assert.ok(!go(form, 7).ok && !go(wolf, 8).ok);
  } finally { for (const [k, v] of kept) tileMap.set(k, v); }
}
console.log('Psychic gifts, words and thoughtforms');
