import assert from 'node:assert/strict';
import type { Combatant, CombatEncounterData, GridTile, ImportedFeat, WeaponAttack } from '../src/types/pf2e';
import { dispatchCombatAction, initialCombatantSnapshot, previewBasicAction, resumeCombatAction } from '../src/lib/rules/integration/basicCombatActions';
import { pendingCombatPrompt, combatPromptDecision } from '../src/lib/rules/integration/combatPrompt';
import type { GroundGeometry } from '../src/lib/rules/integration/groundMovement';
import { MOVE_ACTIVITIES, moveActivityRequest, moveActivityRoutes, moveActivityStrikes, type MoveActivitySelection, type MoveKind } from '../src/lib/rules/integration/moveActivities';

const row = (name: string) => MOVE_ACTIVITIES.find((a) => a.name === name)!;
const tileMap = new Map<string, GridTile>();
for (let x = 0; x < 12; x++) for (let y = 0; y < 5; y++) tileMap.set(`${x},${y}`, { x, y, terrain: 'open' });
const encounter: CombatEncounterData = { id: 'moves', title: '', subtitle: '', description: '', severity: 'Low', xpReward: 0, gridWidth: 12, gridHeight: 5,
  terrainTiles: [], pcSpawns: [{ x: 1, y: 2 }], ambientLight: 'bright', enemies: [] };
const g: GroundGeometry = { encounter, tileMap, strike: { encounter, tileMap, lightSources: [], darknessZones: [], turnOwnerId: 'hero', round: 1, nowSeconds: 1000, outcomeWindows: true },
  movementConsequences: { turnOwnerId: 'hero', hazardsDisabled: true } as unknown as GroundGeometry['movementConsequences'] };
const weapon = (o: Partial<WeaponAttack>) => ({ id: 'sword', name: 'Longsword', attackBonus: 12, damageDice: 1, damageDie: 8, damageBonus: 4, damageType: 'slashing', isRanged: false, reachFt: 5, traits: [], propertyRunes: [], ...o }) as unknown as WeaponAttack;
const fist = weapon({ id: 'fist', name: 'Fist', damageDie: 6, damageType: 'bludgeoning', traits: ['unarmed', 'agile'] });
const hero = (className: string, name: string, o: Partial<Combatant> = {}): Combatant => ({
  id: 'hero', name: 'Hero', side: 'pc', level: 4, className, currentHp: 40, maxHp: 40, tempHp: 0, ac: 20, speedFt: 25, x: 1, y: 2, zFt: 0, attacksThisTurn: 0, freeHands: 1,
  actionsRemaining: 3, reactionAvailable: true, defeated: false, saves: { fortitude: 10, reflex: 8, will: 8 }, conditions: [], traits: ['human', 'humanoid'], heroPoints: 1,
  playerAttributes: { str: 4, dex: 2, con: 3, int: 1, wis: 1, cha: 3 }, skills: { athletics: 10, thievery: 8 }, skillRanks: { athletics: 2, thievery: 2 }, perception: 9, classDC: 20,
  feats: [{ id: row(name).id, publishedFeatSourceId: row(name).id, name, category: 'Class', level: 4, summary: '', ruleStatus: 'resolved' } as ImportedFeat], weapons: [weapon({}), fist], sourceScopedEffects: [], ...o,
}) as Combatant;
const foe = (o: Partial<Combatant>): Combatant => ({ ...hero('Monk', 'Flying Kick'), id: 'foe', name: 'Goblin', side: 'enemy', className: undefined, feats: [], weapons: [], heroPoints: undefined, ac: 15, saves: { fortitude: 6, reflex: 6, will: 4 }, skills: {}, traits: ['goblin', 'humanoid'], reactionAvailable: false, size: 'Medium', ...o }) as Combatant;
const rolls = (d20: number) => ({ next: () => (d20 - 0.5) / 20 });
function play(state: Combatant[], s: MoveActivitySelection, d20 = 15) {
  let r = dispatchCombatAction(initialCombatantSnapshot(state), moveActivityRequest('move', s), 0, g, rolls(d20));
  for (let n = 0, prompt = pendingCombatPrompt(r.snapshot); prompt && n < 10; n++, prompt = pendingCombatPrompt(r.snapshot))
    r = resumeCombatAction(r.snapshot, combatPromptDecision(prompt, null), r.snapshot.revision, g, rolls(d20));
  assert.ok(r.route.route === 'resolver' && r.route.result.status === 'completed', JSON.stringify(r.route).slice(0, 900));
  return { state: r.snapshot.state, hero: r.snapshot.state.find((c) => c.id === 'hero')!, foe: r.snapshot.state.find((c) => c.id === 'foe')!, events: r.route.result.receipt.events };
}
const denied = (state: Combatant[], s: MoveActivitySelection) => { const p = previewBasicAction(initialCombatantSnapshot(state), moveActivityRequest('no', s), g); assert.ok(p.route === 'resolver' && !p.result.allowed); };
const route = (state: Combatant[], kind: MoveKind, to: string, foes = 0) => { const r = moveActivityRoutes(state, 'hero', kind, g).find((x) => x.path.at(-1) === to && x.foes.length === foes); assert.ok(r, `${kind} to ${to}`); return [...r.path]; };

// Flying Kick: Leap or Long Jump, then an optional unarmed Strike against an adjacent foe.
{
  const id = row('Flying Kick').id, monk = hero('Monk', 'Flying Kick'), target = foe({ x: 4, y: 2 }), state = [monk, target];
  const leap: MoveActivitySelection = { actorId: 'hero', actionId: id, move: 'leap', path: route(state, 'leap', '3,2') };
  assert.deepEqual(moveActivityStrikes(state, leap, g).map((s) => s.weaponId), ['fist'], 'only unarmed attacks');
  denied(state, { ...leap, strike: { targetId: 'foe', weaponId: 'sword' } });
  denied([{ ...monk, feats: [] }, target], leap);
  const hit = play(state, { ...leap, strike: { targetId: 'foe', weaponId: 'fist' } });
  assert.deepEqual([hit.hero.x, hit.hero.actionsRemaining, hit.hero.attacksThisTurn], [3, 1, 1]);
  assert.ok(hit.foe.currentHp < 40, 'the kick lands');
  assert.equal(play(state, leap).hero.attacksThisTurn, 0, 'the Strike is optional');
  const far = [monk, foe({ x: 6, y: 2 })];
  const long = play(far, { actorId: 'hero', actionId: id, move: 'long-jump', path: route(far, 'long-jump', '5,2'), strike: { targetId: 'foe', weaponId: 'fist' } }, 18);
  assert.deepEqual([long.hero.x, long.hero.actionsRemaining, long.hero.attacksThisTurn], [5, 1, 1]);
}
// Barreling Charge: one Athletics check, through on a success and stopped short on a failure.
{
  const id = row('Barreling Charge').id;
  const wall = [0, 1, 3, 4].map((y) => foe({ id: 'w' + y, name: 'Wall', x: 3, y })), state = [hero('Fighter', 'Barreling Charge'), foe({ x: 3, y: 2 }), ...wall, foe({ id: 'back', name: 'Chief', x: 5, y: 2 })];
  assert.ok(!moveActivityRoutes(state, 'hero', 'barrel', g).some((r) => r.path.at(-1) === '4,2' && !r.foes.length), 'no way round');
  const s: MoveActivitySelection = { actorId: 'hero', actionId: id, move: 'barrel', path: route(state, 'barrel', '4,2', 1), strike: { targetId: 'back', weaponId: 'sword' } };
  const through = play(state, s, 15);
  assert.deepEqual([through.hero.x, through.hero.actionsRemaining, through.hero.flourishUsed, through.hero.barrelsThroughIds], [4, 1, true, undefined]);
  assert.ok(through.state.find((c) => c.id === 'back')!.currentHp < 40, 'then the Strike');
  const stopped = play(state, s, 2);
  assert.deepEqual([stopped.hero.x, stopped.hero.actionsRemaining, stopped.hero.attacksThisTurn], [2, 1, 0], 'stopped before the space, chief out of reach');
  assert.ok(stopped.events.some((e) => e.data.kind === 'class-feat' && e.data.degree === 'failure' || e.data.degree === 'criticalFailure'));
  denied([{ ...state[0], flourishUsed: true }, ...state.slice(1)], s);
}
// Dastardly Dash: half Speed, with a Trip or Dirty Trick at a chosen square on the way.
{
  const id = row('Dastardly Dash').id, sw = hero('Swashbuckler', 'Dastardly Dash', { speedFt: 40 }), state = [sw, foe({ x: 3, y: 1 })];
  assert.ok(!moveActivityRoutes(state, 'hero', 'half-stride', g).some((r) => r.path.at(-1) === '6,2'), 'half Speed only');
  const s: MoveActivitySelection = { actorId: 'hero', actionId: id, move: 'half-stride', path: ['1,2', '2,2', '3,2', '4,2', '5,2'], at: 2, maneuver: { targetId: 'foe', actionId: 'basic:trip' } };
  const trip = play(state, s);
  assert.deepEqual([trip.hero.x, trip.hero.actionsRemaining, trip.hero.attacksThisTurn], [5, 2, 1]);
  assert.ok(trip.foe.conditions.some((c) => c.name === 'Prone'), 'tripped on the way past');
  assert.equal(play(state, { ...s, at: undefined, maneuver: undefined }).hero.attacksThisTurn, 0);
  denied(state, { ...s, maneuver: { targetId: 'foe', actionId: 'feat:dirty-trick' } });
}
console.log('Move activities: Flying Kick, Barreling Charge and Dastardly Dash in play');
