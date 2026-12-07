import {sourceImmunityBlocks,CRINGE_IMMUNITY} from '../../src/lib/rules/integration/combatSourceImmunity';
import test from 'node:test';
import assert from 'node:assert/strict';
import type { Combatant, CombatEncounterData, GridTile, WeaponAttack } from '../../src/types/pf2e';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../../src/lib/pf2eBuilderData';
import { initialCombatantSnapshot, dispatchCombatAction, resumeCombatAction, strikeRequest } from '../../src/lib/rules/integration/basicCombatActions';
import { cringeEligible, cringeDamagePenalty } from '../../src/lib/ancestryReactions';

const encounter = { id: 'enc-cr', title: 'Arena', gridWidth: 10, gridHeight: 10, ambientLight: 'bright', enemies: [], tiles: [] } as unknown as CombatEncounterData;
const tileMap = new Map<string, GridTile>(Array.from({ length: 100 }, (_, i) => [`${i % 10},${Math.floor(i / 10)}`, { x: i % 10, y: Math.floor(i / 10), terrain: 'open', elevation: 0, cover: 'none' } as GridTile]));
const geo = (turnOwnerId: string) => ({ encounter, tileMap, strike: { encounter, tileMap, lightSources: [], darknessZones: [], round: 1, turnOwnerId, defensiveWindows: true } });
const seq = (vals: number[]) => { let i = 0; return { next: () => vals[Math.min(i++, vals.length - 1)] }; };

test('Cringe: source-pinned critical Strike window, level+2 reduction after doubling, immunity, and negative cases', () => {
  const sheet = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Rogue', 1), ancestryName: 'Kobold', heritageName: 'Dragonscaled Kobold', selectedFeats: ['Cringe'], attachCompanion: false });
  const feat = sheet.feats.find((f) => f.name === 'Cringe');
  assert.ok(feat);

  const defender = {
    id: 'comb-pc-kob1', sourceCharacterId: 'kob1', name: 'Snik', side: 'pc', className: 'Rogue', playerAncestry: 'Kobold', playerHeritage: 'Dragonscaled Kobold',
    x: 2, y: 2, zFt: 0, level: 2, size: 'Small', actionsRemaining: 3, currentHp: 30, maxHp: 30, tempHp: 0, ac: 16, perception: 6,
    saves: { fortitude: 5, reflex: 8, will: 6 }, conditions: [], weapons: [], attacksThisTurn: 0, sneakAttackDice: 1, reactionAvailable: true,
    defeated: false, speedFt: 25, vision: 'darkvision', initiative: 15, heroPoints: 0, feats: [feat],
  } as unknown as Combatant;
  const axe = { id: 'axe', name: 'Battle Axe', attackBonus: 11, damageDice: 1, damageDie: 8, damageBonus: 3, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: [], propertyRunes: [], hands: 1 } as unknown as WeaponAttack;
  const attacker = {
    id: 'e1', name: 'Orc', side: 'enemy', x: 3, y: 2, zFt: 0, level: 2, size: 'Medium', actionsRemaining: 3, currentHp: 30, maxHp: 30, tempHp: 0,
    ac: 16, perception: 6, saves: { fortitude: 7, reflex: 5, will: 5 }, conditions: [], weapons: [axe], heldWeaponHands: { axe: 1 },
    attacksThisTurn: 0, sneakAttackDice: 0, reactionAvailable: true, defeated: false, speedFt: 25, vision: 'normal', initiative: 10, heroPoints: 0, feats: [],
  } as unknown as Combatant;

  assert.equal(cringeDamagePenalty(defender), 4);
  assert.equal(cringeEligible(defender, attacker, true, 16, true), true);
  assert.equal(cringeEligible(defender, attacker, false, 16, true), false);
  assert.equal(cringeEligible(defender, { ...attacker, traits: ['mindless'] }, true, 16, true), false);
  assert.equal(cringeEligible({ ...defender, playerAncestry: 'Human', playerHeritage: 'Versatile Human' }, attacker, true, 16, true), false);

  // Nat 20 crit, die roll 5 -> (5 + 3) * 2 = 16; Cringe level 2 + 2 = 4 -> 12 damage -> 18 HP left.
  const opened = dispatchCombatAction(initialCombatantSnapshot([attacker, defender]), strikeRequest('cr-1', attacker.id, defender.id, 'axe'), 0, geo(attacker.id), seq([(20 - 0.5) / 20, (5 - 0.5) / 8]));
  assert.equal(opened.route.route === 'resolver' && opened.route.result.status, 'pending');
  const pending = opened.route.route === 'resolver' && opened.route.result.status === 'pending' ? opened.route.result.pending : undefined;
  const choice = pending?.choices.find((c) => c.actionId === 'reaction:cringe');
  assert.ok(choice);
  const done = resumeCombatAction(opened.snapshot, { id: 'dec-cr-1', transactionId: pending!.request.id, windowId: pending!.windowId, choiceId: choice!.id }, opened.snapshot.revision, geo(attacker.id), seq([]));
  assert.equal(done.route.route === 'resolver' && done.route.result.status, 'completed');
  const after = JSON.parse(JSON.stringify(done.snapshot.state.find((c) => c.id === defender.id)!)) as Combatant;
  assert.equal(after.currentHp, 18);
  assert.equal(after.reactionAvailable, false);
  const immune=done.snapshot.state.find(c=>c.id===attacker.id)!;
  assert.ok(sourceImmunityBlocks(immune,CRINGE_IMMUNITY,defender.id));
  assert.equal(cringeEligible({ ...after, reactionAvailable: true }, immune, true, 16, true), false);
});
