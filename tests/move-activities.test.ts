import assert from 'node:assert/strict';
import type { Combatant, CombatEncounterData, GridTile, ImportedFeat, WeaponAttack } from '../src/types/pf2e';
import { dispatchCombatAction, initialCombatantSnapshot, previewBasicAction, resumeCombatAction } from '../src/lib/rules/integration/basicCombatActions';
import { pendingCombatPrompt, combatPromptDecision } from '../src/lib/rules/integration/combatPrompt';
import { MANEUVER_FLURRY, maneuverFlurryRequest, ownsManeuverFlurry, type FlurryStep } from '../src/lib/rules/integration/maneuverFlurry';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../src/lib/pf2eBuilderData';
import { BLUNT_SHOT, projectWeaponInnovation, weaponModificationChoices } from '../src/lib/rules/integration/inventorInnovation';
import type { GroundGeometry } from '../src/lib/rules/integration/groundMovement';
import { graspable, MOVE_ACTIVITIES, moveActivityRequest, moveActivityRoutes, moveActivityStrikes, swapPartners, type MoveActivitySelection, type MoveKind } from '../src/lib/rules/integration/moveActivities';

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
// Running Recharge: half Speed or a Step, and Spellstrike is ready again.
{
  const id = row('Running Recharge').id, state = [hero('Magus', 'Running Recharge', { spellstrikeSpent: true }), foe({ x: 9, y: 2 })];
  assert.ok(!moveActivityRoutes(state, 'hero', 'half-stride', g).some((r) => r.path.at(-1) === '4,2'), 'half Speed only');
  assert.ok(!moveActivityRoutes(state, 'hero', 'step', g).some((r) => r.path.at(-1) === '3,2'), 'one square');
  for (const [move, to, x] of [['half-stride', '3,2', 3], ['step', '2,2', 2]] as const) {
    const done = play(state, { actorId: 'hero', actionId: id, move, path: route(state, move, to) }).hero;
    assert.deepEqual([done.x, done.actionsRemaining, done.spellstrikeSpent], [x, 2, false]);
  }
}
// Ghostly Stride: through a wall of foes with nobody reacting.
{
  const r = row('Ghostly Stride'), wall = [0, 1, 3, 4].map((y) => foe({ id: 'w' + y, name: 'Wall', x: 3, y }));
  const state = [hero('Necromancer', 'Ghostly Stride', { speedFt: 40 }), foe({ x: 3, y: 2 }), ...wall];
  const path = moveActivityRoutes(state, 'hero', 'half-stride', g, r).find((p) => p.path.at(-1) === '4,2');
  assert.ok(path && !moveActivityRoutes(state, 'hero', 'half-stride', g).some((p) => p.path.at(-1) === '4,2'), 'only this feat passes foes');
  const done = play(state, { actorId: 'hero', actionId: r.id, move: 'half-stride', path: [...path.path] }).hero;
  assert.deepEqual([done.x, done.actionsRemaining, done.barrelsThroughIds], [4, 2, undefined]);
}
// Explosive Leap: 30 feet, then the unstable flat check.
{
  const draft = createRecommendedDraft('Inventor', 1), value = weaponModificationChoices.find((m) => m.id === BLUNT_SHOT)!.label;
  const pc = buildCharacterSheetFromDraft({ ...draft, primaryWeaponId: 'shortbow', secondaryWeaponId: 'mace', taggedClassChoices: draft.taggedClassChoices?.map((c) => (c.flag === 'innovation' ? { ...c, value } : c)) });
  const weaponInnovation = projectWeaponInnovation(pc)!, made = hero('Inventor', 'Explosive Leap');
  const inventor = { ...made, feats: [...pc.feats, ...made.feats!], weapons: pc.weapons, weaponInnovation, heldWeaponHands: { [weaponInnovation.weaponId]: 2 } };
  const r = row('Explosive Leap'), state = [inventor, foe({ x: 11, y: 4 })];
  const path = moveActivityRoutes(state, 'hero', 'leap', g, r).find((p) => p.path.at(-1) === '7,2');
  assert.ok(path && !moveActivityRoutes(state, 'hero', 'leap', g, r).some((p) => p.path.at(-1) === '8,2'), '30 feet and no farther');
  const done = play(state, { actorId: 'hero', actionId: r.id, move: 'leap', path: [...path.path] }, 5);
  assert.deepEqual([done.hero.x, done.hero.actionsRemaining, done.hero.activityLeap, done.hero.daily?.unstableInnovationItemId], [7, 2, undefined, weaponInnovation.itemId], 'a failed check stops unstable actions');
  denied(done.state, { actorId: 'hero', actionId: r.id, move: 'leap', path: ['7,2', '8,2'] });
  denied([{ ...inventor, heldWeaponHands: {} }, state[1]], { actorId: 'hero', actionId: r.id, move: 'leap', path: [...path.path] });
}
// Black Powder Boost: the chosen loaded firearm goes off and the jump is 10 feet longer.
{
  const pistol = weapon({ id: 'pistol', name: 'Flintlock Pistol', group: 'firearm', isRanged: true, reload: 1, loaded: true, rangeIncrementFt: 40 });
  const state = [hero('Gunslinger', 'Black Powder Boost', { weapons: [pistol, fist] }), foe({ x: 11, y: 4 })];
  const r = row('Black Powder Boost'), usual = Math.max(...moveActivityRoutes(state, 'hero', 'leap', g).map((p) => +p.path.at(-1)!.split(',')[0]));
  const path = moveActivityRoutes(state, 'hero', 'leap', g, r).find((p) => p.path.at(-1) === `${usual + 2},2`)!;
  const s: MoveActivitySelection = { actorId: 'hero', actionId: r.id, move: 'leap', path: [...path.path], firearmId: 'pistol' };
  const done = play(state, s).hero;
  assert.deepEqual([done.x, done.actionsRemaining, done.weapons[0].loaded], [usual + 2, 2, false]);
  denied(state, { ...s, firearmId: undefined }); denied([{ ...state[0], weapons: [{ ...pistol, loaded: false }, fist] }, state[1]], s);
  const long = row('Black Powder Boost (Long Jump)'), far = moveActivityRoutes(state, 'hero', 'long-jump', g, long).find((p) => p.path.at(-1) === '6,2')!;
  const jumped = play(state, { actorId: 'hero', actionId: long.id, move: 'long-jump', path: [...far.path], firearmId: 'pistol' }, 18).hero;
  assert.deepEqual([jumped.x, jumped.actionsRemaining, jumped.weapons[0].loaded], [6, 1, false]);
}
// Archetype feats: For the Fallen! needs an earlier attack; Swift Leap provokes nothing.
{
  const fallen = row('For the Fallen!'), swift = row('Swift Leap');
  const press = [hero('Fighter', 'For the Fallen!', { attacksThisTurn: 1 }), foe({ x: 3, y: 2 })];
  const s: MoveActivitySelection = { actorId: 'hero', actionId: fallen.id, move: 'step', path: route(press, 'step', '2,2'), strike: { targetId: 'foe', weaponId: 'sword' } };
  denied([{ ...press[0], attacksThisTurn: 0 }, press[1]], s); denied([{ ...press[0], flourishUsed: true }, press[1]], s); denied([{ ...press[0], feats: [] }, press[1]], s);
  const done = play(press, s, 18);
  assert.deepEqual([done.hero.x, done.hero.actionsRemaining, done.hero.attacksThisTurn, done.hero.flourishUsed], [2, 2, 2, true]);
  assert.ok(done.foe.currentHp < 40);
  const jaws = weapon({ id: 'jaws', name: 'Jaws' }), guard = foe({ x: 2, y: 2, reactionAvailable: true, actionsRemaining: 0, weapons: [jaws], hasReactiveStrike: true });
  const ghoul = [hero('Fighter', 'Swift Leap'), guard], leap: MoveActivitySelection = { actorId: 'hero', actionId: swift.id, move: 'leap', path: [...moveActivityRoutes(ghoul, 'hero', 'leap', g, swift).find((r) => r.path.at(-1) === '1,4')!.path] };
  const away = play(ghoul, leap);
  assert.deepEqual([away.hero.y, away.hero.actionsRemaining, away.hero.currentHp, away.foe.reactionAvailable], [4, 2, 40, true]);
  const pauses = (state: Combatant[], s: MoveActivitySelection) => !!dispatchCombatAction(initialCombatantSnapshot(state), moveActivityRequest('past', s), 0, g, rolls(15)).snapshot.pending;
  assert.deepEqual([pauses(ghoul, leap), pauses([hero('Monk', 'Flying Kick'), guard], { ...leap, actionId: row('Flying Kick').id })], [false, true], 'an ordinary leap past it offers a Reactive Strike');
}
// Interpose: Stride next to an ally, trade places, then an optional melee Strike.
{
  const id = row('Interpose').id, friend = { ...hero('Monk', 'Flying Kick'), id: 'friend', name: 'Friend', feats: [], x: 5, y: 2 } as Combatant;
  for (const [key, tile] of tileMap) tileMap.set(key, { ...tile, terrain: 'normal' as GridTile['terrain'] });
  const guard = hero('Fighter', 'Interpose', { feats: [{ ...hero('Fighter', 'Interpose').feats![0], category: 'Archetype' }] });
  const state = [guard, foe({ x: 6, y: 2 }), friend], path = route(state, 'stride', '4,2');
  const s: MoveActivitySelection = { actorId: 'hero', actionId: id, move: 'stride', path };
  assert.deepEqual(swapPartners(state, s, g).map((c) => c.id), ['friend']);
  denied(state, s);
  denied(state, { ...s, swapWithId: 'foe' });
  const swapped = { ...s, swapWithId: 'friend' };
  assert.deepEqual(moveActivityStrikes(state, swapped, g).map((x) => x.targetId + x.weaponId), ['foesword', 'foefist'], 'in reach only after the swap');
  const done = play(state, { ...swapped, strike: { targetId: 'foe', weaponId: 'sword' } });
  assert.deepEqual([done.hero.x, done.state.find((c) => c.id === 'friend')!.x, done.hero.actionsRemaining, done.hero.attacksThisTurn, done.hero.flourishUsed], [5, 4, 1, 1, true]);
  assert.ok(done.foe.currentHp < 40);
  assert.equal(play(state, swapped).hero.attacksThisTurn, 0, 'the Strike is optional');
  const far = [guard, state[1], { ...friend, x: 9 }];
  denied(far, { ...swapped, strike: undefined });
}
// Ravenous Charge: Stride, Grapple a living creature, and bite only when the hold succeeds.
{
  const id = row('Ravenous Charge').id, bite = weapon({ id: 'bite', name: 'Jaws', damageDie: 6, damageType: 'piercing', traits: ['unarmed'] });
  const ghoul = hero('Fighter', 'Ravenous Charge', { feats: [{ ...hero('Fighter', 'Ravenous Charge').feats![0], category: 'Archetype' }], weapons: [weapon({}), bite] });
  const state = [ghoul, foe({ x: 6, y: 2 })], path = route(state, 'stride', '5,2');
  const s: MoveActivitySelection = { actorId: 'hero', actionId: id, move: 'stride', path };
  assert.deepEqual(graspable(state, s, g).map((c) => c.id), ['foe']);
  assert.deepEqual(graspable([ghoul, foe({ x: 6, y: 2, traits: ['undead'] })], s, g), [], 'living only');
  assert.deepEqual(graspable([{ ...ghoul, weapons: [weapon({})] }, state[1]], s, g), [], 'jaws needed');
  const grab: MoveActivitySelection = { ...s, at: path.length - 1, maneuver: { targetId: 'foe', actionId: 'basic:grapple' } };
  const held = play(state, grab);
  assert.deepEqual([held.hero.x, held.hero.actionsRemaining, held.hero.attacksThisTurn], [5, 1, 2], 'the Grapple and the Strike');
  assert.ok(held.foe.currentHp < 40 && held.foe.conditions.some((c) => c.name === 'Grabbed' || c.name === 'Restrained'));
  const missed = play(state, grab, 3);
  assert.deepEqual([missed.hero.attacksThisTurn, missed.foe.currentHp], [1, 40], 'no bite without a hold');
  assert.equal(play(state, s).hero.attacksThisTurn, 0, 'the Grapple is optional');
  denied(state, { ...grab, maneuver: { targetId: 'foe', actionId: 'basic:trip' } });
}
// Flurry of Maneuvers: a maneuver for one or both Strikes of a Flurry of Blows, each counted as an attack.
{
  const sheet = buildCharacterSheetFromDraft(createRecommendedDraft('Monk', 4)), made = hero('Monk', 'Flying Kick');
  const flurry = { ...made.feats![0], id: MANEUVER_FLURRY, publishedFeatSourceId: MANEUVER_FLURRY, name: 'Flurry of Maneuvers' };
  const monk: Combatant = { ...made, x: 1, freeHands: 2, feats: [...sheet.feats.filter((f) => f.name === 'Flurry of Blows'), flurry] }, target = foe({ x: 2, y: 2 }), state = [monk, target];
  assert.ok(ownsManeuverFlurry(monk), 'the feat and Flurry of Blows');
  const go = (steps: FlurryStep[], d20 = 15, from: Combatant[] = state) => {
    let r = dispatchCombatAction(initialCombatantSnapshot(from), maneuverFlurryRequest('flurry', 'hero', steps), 0, g, rolls(d20));
    for (let n = 0, prompt = pendingCombatPrompt(r.snapshot); prompt && n < 10; n++, prompt = pendingCombatPrompt(r.snapshot)) r = resumeCombatAction(r.snapshot, combatPromptDecision(prompt, null), r.snapshot.revision, g, rolls(d20));
    return { done: r.snapshot.receipts[0]?.status === 'completed', why: JSON.stringify(r.route).slice(0, 500), hero: r.snapshot.state[0], foe: r.snapshot.state[1] };
  };
  const trip: FlurryStep = { targetId: 'foe', maneuver: 'basic:trip' }, grapple: FlurryStep = { targetId: 'foe', maneuver: 'basic:grapple' }, punch: FlurryStep = { targetId: 'foe', weaponId: 'fist' };
  const knocked = go([trip, punch]);
  assert.ok(knocked.done, knocked.why);
  assert.deepEqual([knocked.hero.actionsRemaining, knocked.hero.attacksThisTurn, knocked.hero.flourishUsed], [2, 2, true]);
  assert.ok(knocked.foe.conditions.some((c) => c.name === 'Prone') && knocked.foe.currentHp < 40);
  const both = go([grapple, trip]);
  assert.ok(both.done && both.foe.currentHp === 40 && both.foe.conditions.some((c) => c.name === 'Grabbed' || c.name === 'Restrained') && both.foe.conditions.some((c) => c.name === 'Prone'), both.why);
  // The second attack has the penalty of the first: Athletics 10 against Reflex DC 16.
  assert.ok(go([trip, trip], 6).foe.conditions.some((c) => c.name === 'Prone'));
  assert.ok(!go([punch, trip], 6).foe.conditions.some((c) => c.name === 'Prone'));
  assert.ok(go([punch, trip], 15).foe.currentHp < 40, 'the Strike may come first');
  const other = foe({ id: 'other', name: 'Orc', x: 1, y: 3 }), split = go([trip, { targetId: 'other', weaponId: 'fist' }], 15, [monk, target, other]);
  assert.ok(split.done && split.foe.conditions.some((c) => c.name === 'Prone'), 'two foes');
  // Maneuvers inherit the reach rule: up a ledge, but not to a foe overhead out of reach.
  const ledge = go([grapple, trip], 15, [monk, { ...target, zFt: 5 }]);
  assert.ok(ledge.done && ledge.foe.conditions.some((c) => c.name === 'Prone') && ledge.foe.conditions.some((c) => c.name === 'Grabbed' || c.name === 'Restrained'), ledge.why);
  assert.ok(!go([trip, punch], 15, [monk, { ...target, zFt: 10 }]).done);
  for (const [steps, from] of [[[punch, punch], state], [[trip], state], [[{ targetId: 'foe', weaponId: 'sword' }, trip], state], [[trip, punch], [{ ...monk, flourishUsed: true }, target]], [[trip, punch], [{ ...monk, className: 'Fighter', feats: [flurry] }, target]],
    [[trip, punch], [monk, { ...target, x: 8 }]], [[{ targetId: 'foe', maneuver: 'basic:disarm' }, punch], state]] as [FlurryStep[], Combatant[]][]) assert.ok(!go(steps, 15, from).done, JSON.stringify(steps) + from[0].feats?.map((f) => f.name));
}
// Skirmish Strike (L6 Ranger/Rogue): either Step then Strike, or Strike then Step.
{
  const stepFirst = row('Skirmish Strike (Step, then Strike)'), strikeFirst = row('Skirmish Strike (Strike, then Step)');
  const ranger = hero('Ranger', 'Skirmish Strike (Step, then Strike)', { level: 6, feats: [{ id: stepFirst.id, publishedFeatSourceId: stepFirst.id, name: 'Skirmish Strike', category: 'Class', level: 6, summary: '', ruleStatus: 'resolved' } as ImportedFeat] });
  const farFoe = foe({ x: 3, y: 2 }), stateA = [ranger, farFoe];
  const stepStrike: MoveActivitySelection = { actorId: 'hero', actionId: stepFirst.id, move: 'step', path: route(stateA, 'step', '2,2'), strike: { targetId: 'foe', weaponId: 'sword' } };
  const doneA = play(stateA, stepStrike);
  assert.deepEqual([doneA.hero.x, doneA.hero.actionsRemaining, doneA.hero.attacksThisTurn, doneA.hero.flourishUsed], [2, 2, 1, true]);
  assert.ok(doneA.foe.currentHp < 40, 'Step then Strike lands');
  denied([{ ...ranger, flourishUsed: true }, farFoe], stepStrike);
  denied([{ ...ranger, feats: [] }, farFoe], stepStrike);
  // Strike, then Step: Strike from starting square before Stepping out of reach.
  const nearFoe = foe({ x: 2, y: 2 }), stateB = [ranger, nearFoe];
  const strikeStep: MoveActivitySelection = { actorId: 'hero', actionId: strikeFirst.id, move: 'step', path: route(stateB, 'step', '0,2'), strike: { targetId: 'foe', weaponId: 'sword' } };
  assert.ok(moveActivityStrikes(stateB, { ...strikeStep, strike: undefined }, g).some((s) => s.weaponId === 'sword' && s.targetId === 'foe'), 'Strike is evaluated from the starting square');
  const doneB = play(stateB, strikeStep);
  assert.deepEqual([doneB.hero.x, doneB.hero.actionsRemaining, doneB.hero.attacksThisTurn, doneB.hero.flourishUsed], [0, 2, 1, true]);
  assert.ok(doneB.foe.currentHp < 40, 'Strike then Step lands before stepping away');
}
// Rallying Charge (Marshal, L6): Stride + melee Strike; on a damaging hit, allies within 60 ft who saw it gain Cha mod temp HP until start of next turn.
{
  const rally = row('Rallying Charge (Marshal)');
  const marshal = hero('Thaumaturge', 'Rallying Charge (Marshal)', {
    level: 6,
    playerAttributes: { str: 3, dex: 2, con: 2, int: 1, wis: 1, cha: 4 },
    feats: [{ id: rally.id, publishedFeatSourceId: rally.id, name: rally.name, category: 'Archetype', level: 6, summary: '', ruleStatus: 'resolved' } as ImportedFeat],
    weapons: [weapon({}), weapon({ id: 'bow', name: 'Shortbow', isRanged: true, rangeIncrementFt: 60 })],
  });
  const watcher = { ...hero('Cleric', 'Flying Kick'), id: 'ally1', name: 'Cleric', x: 5, y: 2, feats: [], tempHp: 0 } as Combatant;
  const blinded = { ...watcher, id: 'ally2', name: 'Blinded Ally', x: 5, y: 3, conditions: [{ name: 'Blinded' as const }] } as Combatant;
  const target = foe({ x: 4, y: 2 });
  const state = [marshal, watcher, blinded, target];
  const charge: MoveActivitySelection = { actorId: 'hero', actionId: rally.id, move: 'stride', path: route(state, 'stride', '3,2'), strike: { targetId: 'foe', weaponId: 'sword' } };
  const hit = play(state, charge, 18);
  assert.deepEqual([hit.hero.x, hit.hero.actionsRemaining, hit.hero.tempHp], [3, 1, 0], 'marshal moves, spends 2 actions, does not gain own temp HP');
  const rallied = hit.state.find((c) => c.id === 'ally1')!;
  assert.equal(rallied.tempHp, 4, 'ally who saw the hit gains Cha mod temp HP');
  assert.equal(rallied.temporaryHpSource, rally.id);
  assert.deepEqual(rallied.temporaryHpTurnDuration, { kind: 'turns', actorId: 'hero', boundary: 'start', remaining: 1 });
  assert.equal(hit.state.find((c) => c.id === 'ally2')!.tempHp, 0, 'blinded ally did not see the hit');
  const miss = play(state, charge, 1);
  assert.equal(miss.state.find((c) => c.id === 'ally1')!.tempHp, 0, 'no temp HP on a miss');
  denied(state, { ...charge, strike: { targetId: 'foe', weaponId: 'bow' } });
}
// Running Tackle (Wrestler, L8): Stride or Long Jump, then Grapple or Shove.
{
  const tackle = row('Running Tackle');
  const wrestler = hero('Ranger', 'Running Tackle', {
    level: 8,
    skills: { athletics: 16, thievery: 8 },
    feats: [{ id: tackle.id, publishedFeatSourceId: tackle.id, name: tackle.name, category: 'Archetype', level: 8, summary: '', ruleStatus: 'resolved' } as ImportedFeat],
  });
  const target = foe({ x: 4, y: 2, saves: { fortitude: 8, reflex: 6, will: 6 } });
  const state = [wrestler, target];
  const path = route(state, 'stride', '3,2');
  const grab: MoveActivitySelection = { actorId: 'hero', actionId: tackle.id, move: 'stride', path, at: path.length - 1, maneuver: { targetId: 'foe', actionId: 'basic:grapple' } };
  const grabbed = play(state, grab, 16);
  assert.deepEqual([grabbed.hero.x, grabbed.hero.actionsRemaining, grabbed.hero.attacksThisTurn], [3, 1, 1]);
  assert.ok(grabbed.foe.conditions.some((c) => c.name === 'Grabbed' || c.name === 'Restrained'), 'Running Tackle grapples at the end of Stride');
  const shove: MoveActivitySelection = { ...grab, maneuver: { targetId: 'foe', actionId: 'basic:shove' } };
  const shoved = play(state, shove, 16);
  assert.ok(shoved.foe.x > 4, 'Running Tackle shoves foe away');
  denied(state, { ...grab, maneuver: { targetId: 'foe', actionId: 'basic:trip' } });
  denied([{ ...wrestler, feats: [] }, target], grab);
}
// Goring Charge (L9 Minotaur): Stride + horns Strike; >=20 ft movement inflicts 1d6 persistent bleed on a damaging hit.
{
  const goring = row('Goring Charge');
  const horns = weapon({ id: 'horns', name: 'Horns', traits: ['unarmed'], weaponCategory: 'unarmed' });
  const minotaur = hero('Ranger', 'Goring Charge', {
    level: 9,
    feats: [{ id: goring.id, publishedFeatSourceId: goring.id, name: goring.name, category: 'Ancestry', level: 9, summary: '', ruleStatus: 'resolved' } as ImportedFeat],
    weapons: [horns, weapon({})],
  });
  const farFoe = foe({ x: 6, y: 2 });
  const longCharge: MoveActivitySelection = { actorId: 'hero', actionId: goring.id, move: 'stride', path: route([minotaur, farFoe], 'stride', '5,2'), strike: { targetId: 'foe', weaponId: 'horns' } };
  const hit20 = play([minotaur, farFoe], longCharge, 18);
  assert.deepEqual([hit20.hero.x, hit20.hero.actionsRemaining], [5, 1]);
  assert.ok(hit20.foe.currentHp < 40, 'horns Strike deals damage');
  assert.ok(hit20.foe.conditions.some((c) => c.name === 'Persistent Damage' && c.damageType === 'bleed' && c.damageFormula === '1d6'), '>=20 ft charge inflicts 1d6 persistent bleed');
  const nearFoe = foe({ x: 3, y: 2 });
  const shortCharge: MoveActivitySelection = { actorId: 'hero', actionId: goring.id, move: 'stride', path: route([minotaur, nearFoe], 'stride', '2,2'), strike: { targetId: 'foe', weaponId: 'horns' } };
  const hit5 = play([minotaur, nearFoe], shortCharge, 18);
  assert.equal(hit5.foe.conditions.some((c) => c.name === 'Persistent Damage' && c.damageType === 'bleed'), false, '<20 ft charge does not inflict bleed');
  denied([minotaur, farFoe], { ...longCharge, strike: { targetId: 'foe', weaponId: 'sword' } });
}
console.log('Move activities: Flying Kick, Barreling Charge, Dastardly Dash, Running Recharge, Ghostly Stride, Explosive Leap, Black Powder Boost, Skirmish Strike, Rallying Charge, Running Tackle and Goring Charge in play');

{
 const tackle=row('Flying Tackle'),guardian=hero('Guardian','Flying Tackle'),target=foe({x:6,y:2}),state=[guardian,target];
 const path=route(state,'stride-leap','3,2');
 const leap:MoveActivitySelection={actorId:'hero',actionId:tackle.id,move:'stride-leap',path,leapTo:'5,2',at:path.length-1,maneuver:{targetId:'foe',actionId:'basic:trip'}};
 const done=play(state,leap,10);
 assert.deepEqual([done.hero.x,done.hero.actionsRemaining,done.hero.attacksThisTurn,done.hero.flourishUsed],[5,1,1,true]);
 assert.ok(done.foe.conditions.some(c=>c.name==='Prone'));
 assert.ok(done.foe.currentHp<target.currentHp,'successful Trip becomes a critical success');
 assert.ok(done.events.some(e=>e.type==='check.after'&&e.actionId==='basic:trip'&&e.data.degree==='criticalSuccess'));
 denied(state,{...leap,leapTo:'4,2'});
 denied([{...guardian,skillRanks:{athletics:0}},target],leap);
 denied([{...guardian,flourishUsed:true},target],leap);
 const longPath=route(state,'long-jump','5,2'),long={...leap,move:'long-jump' as const,path:longPath,at:longPath.length-1,leapTo:undefined};
 const jumped=play(state,long,15);
 assert.deepEqual([jumped.hero.x,jumped.hero.actionsRemaining,jumped.hero.attacksThisTurn],[5,1,1]);
}

// A movement activity can compose an acquired alternate Speed with an ordinary
// Leap and maneuver; the child keeps the true movement mode and cost.
{
 const tackle=row('Flying Tackle'),target=foe({x:6,y:2});
 for(const mode of ['climb','swim','fly'] as const){
  const guardian=hero('Guardian','Flying Tackle',{alternateSpeeds:{[mode]:20}}),kind=`${mode}-leap` as MoveKind;
  const savedTiles=new Map(tileMap);
  try{
   if(mode==='climb')for(const x of [3,4,5,6,7])tileMap.set(`${x},2`,{x,y:2,terrain:'open',elevationFt:10});
   if(mode==='swim')for(const x of [1,2,3])tileMap.set(`${x},2`,{x,y:2,terrain:'water'});
   const foeAt=mode==='climb'?{...target,zFt:10}:target,state=[guardian,foeAt];
   const path=route(state,kind,'3,2'),selection:MoveActivitySelection={actorId:'hero',actionId:tackle.id,move:kind,path,leapTo:'5,2',at:path.length-1,maneuver:{targetId:'foe',actionId:'basic:trip'}};
   const done=play(state,selection,10);
   assert.deepEqual([done.hero.x,done.hero.actionsRemaining,done.hero.attacksThisTurn],[5,1,1],mode);
   assert.ok(done.foe.conditions.some(c=>c.name==='Prone'),mode);
   denied([{...guardian,alternateSpeeds:undefined},foeAt],selection);
  } finally{tileMap.clear();for(const [key,tile] of savedTiles)tileMap.set(key,tile);}
 }
}
