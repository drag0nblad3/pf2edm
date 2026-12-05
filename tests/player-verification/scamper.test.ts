import test from 'node:test';
import assert from 'node:assert/strict';
import type { Combatant, CombatEncounterData, GridTile, WeaponAttack } from '../../src/types/pf2e';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../../src/lib/pf2eBuilderData';
import { classifyImportedFeat } from '../../src/lib/compendium/characterRules';
import { initialCombatantSnapshot, dispatchCombatAction, resumeCombatAction, scamperRequest } from '../../src/lib/rules/integration/basicCombatActions';
import { scamperReachableCells } from '../../src/lib/rules/integration/ancestryActions';
import { getEffectiveAC } from '../../src/lib/rules/combat/statistics';

const encounter = { id: 'enc-sc', title: 'Arena', gridWidth: 12, gridHeight: 12, ambientLight: 'bright', enemies: [], tiles: [] } as unknown as CombatEncounterData;
const tileMap = new Map<string, GridTile>(Array.from({ length: 144 }, (_, i) => [`${i % 12},${Math.floor(i / 12)}`, { x: i % 12, y: Math.floor(i / 12), terrain: 'open', elevation: 0, cover: 'none' } as GridTile]));
const geo = (turnOwnerId: string) => ({ encounter, tileMap, strike: { encounter, tileMap, lightSources: [], darknessZones: [], round: 1, turnOwnerId, defensiveWindows: true } });
const rng = (nat: number) => ({ next: () => (nat - 0.5) / 20 });

test('Scamper: source-pinned adjacent start, +5 ft Speed, non-adjacent end, +2 AC vs Reactive Strike and ownership', () => {
  const sheet = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Rogue', 1), ancestryName: 'Kobold', heritageName: 'Caveclimber Kobold', selectedFeats: ['Scamper'], attachCompanion: false });
  const feat = sheet.feats.find((f) => f.name === 'Scamper');
  assert.ok(feat);
  assert.equal(feat.combatActionKey, 'scamper');

  const sword = { id: 'sw', name: 'Sword', attackBonus: 9, damageDice: 1, damageDie: 6, damageBonus: 3, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: [], propertyRunes: [], hands: 1 } as unknown as WeaponAttack;
  const actor = {
    id: 'comb-pc-kob2', sourceCharacterId: 'kob2', name: 'Zix', side: 'pc', className: 'Rogue', playerAncestry: 'Kobold', playerHeritage: 'Caveclimber Kobold',
    x: 2, y: 2, zFt: 0, level: 1, size: 'Small', actionsRemaining: 3, currentHp: 20, maxHp: 20, tempHp: 0, ac: 18, perception: 6,
    saves: { fortitude: 5, reflex: 8, will: 6 }, conditions: [], weapons: [], attacksThisTurn: 0, sneakAttackDice: 1, reactionAvailable: true,
    defeated: false, speedFt: 25, vision: 'darkvision', initiative: 15, heroPoints: 0, feats: [feat],
  } as unknown as Combatant;
  const foe = {
    id: 'e1', name: 'Fighter', side: 'enemy', x: 3, y: 2, zFt: 0, level: 1, size: 'Medium', actionsRemaining: 3, currentHp: 24, maxHp: 24, tempHp: 0,
    ac: 18, perception: 6, saves: { fortitude: 7, reflex: 6, will: 5 }, conditions: [], weapons: [sword], heldWeaponHands: { sw: 1 },
    attacksThisTurn: 0, sneakAttackDice: 0, reactionAvailable: true, defeated: false, speedFt: 25, vision: 'normal', initiative: 10, heroPoints: 0,
    feats: [classifyImportedFeat('Reactive Strike', 'Class', 1)],
  } as unknown as Combatant;

  const cells = scamperReachableCells(actor, encounter, tileMap, [actor, foe]);
  assert.ok(cells.has('2,8'));
  assert.ok(!cells.has('3,3'));

  // Departure triggers Reactive Strike; attack roll 19 beats base AC 18 but misses Scamper AC 20 (+2 circumstance).
  const start = dispatchCombatAction(initialCombatantSnapshot([actor, foe]), scamperRequest('sc-1', actor.id, 2, 8), 0, geo(actor.id), rng(10));
  const pending = start.route.route === 'resolver' && start.route.result.status === 'pending' ? start.route.result.pending : undefined;
  assert.ok(pending);
  const midActor = pending!.workingState.find((c) => c.id === actor.id)!;
  assert.equal(getEffectiveAC(midActor, foe, pending!.workingState, tileMap).ac, 20);
  const choice = pending!.choices.find((c) => c.actionId === 'reaction:reactive-strike');
  assert.ok(choice);
  const done = resumeCombatAction(start.snapshot, { id: 'dec-sc-1', transactionId: pending!.request.id, windowId: pending!.windowId, choiceId: choice!.id }, start.snapshot.revision, geo(actor.id), rng(10));
  assert.equal(done.route.route === 'resolver' && done.route.result.status, 'completed');
  const after = JSON.parse(JSON.stringify(done.snapshot.state.find((c) => c.id === actor.id)!)) as Combatant;
  assert.equal(after.x, 2);
  assert.equal(after.y, 8);
  assert.equal(after.currentHp, 20);
  assert.equal(after.actionsRemaining, 2);
  assert.ok(!after.conditions.some((c) => c.name === 'Scamper'));

  // Negative cases: not adjacent to enemy, ending adjacent to enemy, non-Kobold.
  const noAdj = dispatchCombatAction(initialCombatantSnapshot([actor, { ...foe, x: 6 }]), scamperRequest('sc-noadj', actor.id, 2, 6), 0, geo(actor.id), rng(10));
  assert.equal(noAdj.route.route === 'resolver' && noAdj.route.result.status, 'rejected');
  const endAdj = dispatchCombatAction(initialCombatantSnapshot([actor, foe]), scamperRequest('sc-endadj', actor.id, 3, 3), 0, geo(actor.id), rng(10));
  assert.equal(endAdj.route.route === 'resolver' && endAdj.route.result.status, 'rejected');
  const human = { ...actor, playerAncestry: 'Human', playerHeritage: 'Versatile Human' };
  const badOwn = dispatchCombatAction(initialCombatantSnapshot([human, foe]), scamperRequest('sc-own', human.id, 2, 8), 0, geo(human.id), rng(10));
  assert.equal(badOwn.route.route === 'resolver' && badOwn.route.result.status, 'rejected');
});
