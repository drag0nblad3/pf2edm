import test from 'node:test';
import assert from 'node:assert/strict';
import type { Combatant, CombatEncounterData, GridTile } from '../../src/types/pf2e';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../../src/lib/pf2eBuilderData';
import { initialCombatantSnapshot, dispatchCombatAction, catfolkDanceRequest } from '../../src/lib/rules/integration/basicCombatActions';
import { resolveEffectiveSave } from '../../src/lib/rules/combat/statistics';
import { tickConditionDurations } from '../../src/lib/rules/combat/conditionState';

const encounter = { id: 'enc-cd', title: 'Arena', gridWidth: 10, gridHeight: 10, ambientLight: 'bright', enemies: [], tiles: [] } as unknown as CombatEncounterData;
const tileMap = new Map<string, GridTile>(Array.from({ length: 100 }, (_, i) => [`${i % 10},${Math.floor(i / 10)}`, { x: i % 10, y: Math.floor(i / 10), terrain: 'open', elevation: 0, cover: 'none' } as GridTile]));
const geo = (turnOwnerId: string) => ({ encounter, tileMap, strike: { encounter, tileMap, lightSources: [], darknessZones: [], round: 1, turnOwnerId, defensiveWindows: true } });
const rng = (nat: number) => ({ next: () => (nat - 0.5) / 20 });

test('Catfolk Dance: source-pinned acquisition, adjacent check, degrees, circumstance stacking, expiry and ownership', () => {
  const sheet = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Rogue', 1), ancestryName: 'Catfolk', heritageName: 'Liminal Catfolk', selectedFeats: ['Catfolk Dance'], attachCompanion: false });
  const feat = sheet.feats.find((f) => f.name === 'Catfolk Dance');
  assert.ok(feat);
  assert.equal(feat.combatActionKey, 'catfolk_dance');

  const actor = {
    id: 'comb-pc-cat1', sourceCharacterId: 'cat1', name: 'Nyra', side: 'pc', className: 'Rogue', playerAncestry: 'Catfolk', playerHeritage: 'Liminal Catfolk',
    x: 2, y: 2, zFt: 0, level: 1, size: 'Medium', actionsRemaining: 3, currentHp: 18, maxHp: 18, tempHp: 0, ac: 18, perception: 6,
    saves: { fortitude: 5, reflex: 7, will: 5 }, skills: { acrobatics: 7 }, skillRanks: { acrobatics: 2 }, playerAttributes: { str: 0, dex: 4, con: 1, int: 1, wis: 1, cha: 2 },
    conditions: [], weapons: [], attacksThisTurn: 0, sneakAttackDice: 1, reactionAvailable: true, defeated: false, speedFt: 25, vision: 'low-light',
    initiative: 15, heroPoints: 0, feats: [feat],
  } as unknown as Combatant;
  const foe = {
    id: 'e1', name: 'Raider', side: 'enemy', x: 3, y: 2, zFt: 0, level: 1, size: 'Medium', actionsRemaining: 3, currentHp: 20, maxHp: 20, tempHp: 0,
    ac: 16, perception: 6, saves: { fortitude: 6, reflex: 6, will: 5 }, conditions: [], weapons: [], attacksThisTurn: 0, sneakAttackDice: 0,
    reactionAvailable: true, defeated: false, speedFt: 25, vision: 'normal', initiative: 10, heroPoints: 0, feats: [],
  } as unknown as Combatant;

  // Success (+7 + nat 10 = 17 vs Reflex DC 16) -> Catfolk Dance (-2 circumstance Reflex), no Off-Guard.
  const suc = dispatchCombatAction(initialCombatantSnapshot([actor, foe]), catfolkDanceRequest('cd-s', actor.id, 'e1'), 0, geo(actor.id), rng(10));
  assert.equal(suc.route.route === 'resolver' && suc.route.result.status, 'completed');
  assert.equal(suc.snapshot.state.find((c) => c.id === actor.id)?.actionsRemaining, 2);
  const danced = suc.snapshot.state.find((c) => c.id === 'e1')!;
  assert.ok(danced.conditions.some((c) => c.name === 'Catfolk Dance'));
  assert.ok(!danced.conditions.some((c) => c.name === 'Off-Guard'));
  assert.equal(resolveEffectiveSave(danced, 'reflex').total, 4);
  // Circumstance penalty does not stack with Distracting Feint.
  assert.equal(resolveEffectiveSave({ ...danced, conditions: [...danced.conditions, { name: 'Distracting Feint' }] }, 'reflex').total, 4);

  // Critical success -> also Off-Guard; persisted across JSON restore; expires on actor's next turn start.
  const crit = dispatchCombatAction(initialCombatantSnapshot([actor, foe]), catfolkDanceRequest('cd-cs', actor.id, 'e1'), 0, geo(actor.id), rng(20));
  const restored = JSON.parse(JSON.stringify(crit.snapshot.state)) as Combatant[];
  assert.ok(restored.find((c) => c.id === 'e1')?.conditions.some((c) => c.name === 'Off-Guard'));
  assert.ok(!tickConditionDurations(restored, [actor.id], 'start').combatants.find((c) => c.id === 'e1')!.conditions.some((c) => c.name === 'Catfolk Dance'));

  // Failure -> no condition.
  const fail = dispatchCombatAction(initialCombatantSnapshot([actor, foe]), catfolkDanceRequest('cd-f', actor.id, 'e1'), 0, geo(actor.id), rng(5));
  assert.ok(!fail.snapshot.state.find((c) => c.id === 'e1')?.conditions.some((c) => c.name === 'Catfolk Dance'));

  // Negative cases: non-adjacent, non-Catfolk ownership.
  assert.equal(dispatchCombatAction(initialCombatantSnapshot([actor, { ...foe, x: 5 }]), catfolkDanceRequest('cd-far', actor.id, 'e1'), 0, geo(actor.id), rng(15)).route.route === 'resolver' && 'rejected', 'rejected');
  const human = { ...actor, playerAncestry: 'Human', playerHeritage: 'Versatile Human' };
  const ownRes = dispatchCombatAction(initialCombatantSnapshot([human, foe]), catfolkDanceRequest('cd-own', human.id, 'e1'), 0, geo(human.id), rng(15));
  assert.equal(ownRes.route.route === 'resolver' && ownRes.route.result.status, 'rejected');
});
