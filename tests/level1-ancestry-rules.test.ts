import {sourceImmunityBlocks,GOBLIN_SONG_IMMUNITY,CRINGE_IMMUNITY} from '../src/lib/rules/integration/combatSourceImmunity';
import {heritageMagicSkillModifiers,heritageAthleticsModifiers,heritageSeekModifiers} from './support/heritageChecks';
import assert from 'node:assert/strict';
import type { Combatant, CombatEncounterData, GridTile, WeaponAttack } from '../src/types/pf2e';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../src/lib/pf2eBuilderData';
import { classifyImportedFeat } from '../src/lib/compendium/characterRules';
import { resolveAncestryVision, auditAncestryFeatSlots } from '../src/lib/ancestryFeatSlots';
import {
  stepDamageDie,
  titanSlingerApplies,
  graspingReachWeaponEligible,
  graspingReachActive,
  verySneakyMaxDistance,
  burnItAlchemicalFireBonus,
  applyBurnItPersistentFire,
  ignoresAncestryTerrain,
  ancestryFeatSaveDegree,
  unwaveringMienDuration,
  feyFellowshipModifiers,
  dragonsPresenceDemoralizeModifier,
  harmlesslyCuteInitiativeModifier,
} from '../src/lib/ancestryFeatEffects';
import { heritageAthleticsDegree} from '../src/lib/ancestryHeritageRules';
import { ancestryMagicSaveReactions, applyAncestryMagicSaveReaction, cringeEligible, cringeDamagePenalty } from '../src/lib/ancestryReactions';
import { burnItSpellBonus, addSpellStatusDamage } from '../src/lib/spellEffects';
import { meleeReachFt } from '../src/lib/rules/combat/sizeEffects';
import { computeReachableCells } from '../src/lib/rules/combat/reachability';
import {
  getEffectiveAC,
  resolveCombatPerceptionCheck,
  resolveCombatSkillCheck,
  resolveTargetedCombatSkillCheck,
  resolveEffectiveSave,
  resolveRolledEffectSave,
} from '../src/lib/rules/combat/statistics';
import { planStrikeDamage } from '../src/lib/rules/integration/strikeDamage';
import { tickConditionDurations, reconcileReachBoundConditions } from '../src/lib/rules/combat/conditionState';
import {
  initialCombatantSnapshot,
  dispatchCombatAction,
  resumeCombatAction,
  strikeRequest,
  goblinSongRequest,
  catfolkDanceRequest,
  graspingReachRequest,
  scamperRequest,
} from '../src/lib/rules/integration/basicCombatActions';
import { goblinSongMaxTargets, scamperReachableCells } from '../src/lib/rules/integration/ancestryActions';

const seqRandom = (rolls: number[]) => {
  let i = 0;
  return {
    next() {
      const value = rolls[Math.min(i++, rolls.length - 1)];
      return value;
    },
  };
};
const d20Roll = (nat: number) => (nat - 0.5) / 20;
const dRoll = (sides: number, val: number) => (val - 0.5) / sides;

const encounter: CombatEncounterData = {
  id: 'enc-l1-ancestry',
  title: 'Ancestry Rules Arena',
  gridWidth: 12,
  gridHeight: 12,
  ambientLight: 'bright',
  enemies: [],
  tiles: [],
} as unknown as CombatEncounterData;

function openTiles(): Map<string, GridTile> {
  const m = new Map<string, GridTile>();
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 12; x++) {
      m.set(`${x},${y}`, { x, y, terrain: 'open', elevation: 0, cover: 'none' } as GridTile);
    }
  }
  return m;
}

const makeWeapon = (overrides: Partial<WeaponAttack> = {}): WeaponAttack =>
  ({
    id: 'w-main',
    name: 'Longsword',
    attackBonus: 8,
    damageDice: 1,
    damageDie: 8,
    damageBonus: 3,
    damageType: 'slashing',
    isRanged: false,
    reachFt: 5,
    reload: 0,
    traits: [],
    propertyRunes: [],
    handsRequired: 1,
    ...overrides,
  }) as unknown as WeaponAttack;

function makePc(
  id: string,
  ancestry: string,
  heritage: string,
  featNames: string[],
  overrides: Partial<Combatant> = {},
): Combatant {
  const sourceCharacterId = id.replace(/^comb-pc-/, '');
  return {
    id: `comb-pc-${sourceCharacterId}`,
    sourceCharacterId,
    name: `${ancestry} Hero`,
    side: 'pc',
    className: 'Fighter',
    playerAncestry: ancestry,
    playerHeritage: heritage,
    x: 2,
    y: 2,
    zFt: 0,
    level: 1,
    size: 'Medium',
    actionsRemaining: 3,
    currentHp: 24,
    maxHp: 24,
    tempHp: 0,
    ac: 18,
    perception: 6,
    saves: { fortitude: 6, reflex: 7, will: 5 },
    skills: { performance: 6, acrobatics: 6, arcana: 4, diplomacy: 6, stealth: 6 },
    skillRanks: { performance: 2, acrobatics: 2, arcana: 2, diplomacy: 2, stealth: 2 },
    playerAttributes: { str: 3, dex: 3, con: 2, int: 1, wis: 1, cha: 3 },
    conditions: [],
    weapons: [makeWeapon()],
    heldWeaponHands: { 'w-main': 1 },
    freeHands: 1,
    attacksThisTurn: 0,
    sneakAttackDice: 0,
    reactionAvailable: true,
    defeated: false,
    speedFt: 25,
    vision: 'normal',
    initiative: 15,
    heroPoints: 0,
    languages: ['common'],
    feats: featNames.map((n) => ({ ...classifyImportedFeat(n, 'Ancestry', 1), slot: 'Level 1 Ancestry' })),
    ...overrides,
  } as unknown as Combatant;
}

function makeEnemy(id: string, x: number, y: number, overrides: Partial<Combatant> = {}): Combatant {
  return {
    id,
    name: 'Bandit',
    side: 'enemy',
    x,
    y,
    zFt: 0,
    level: 1,
    size: 'Medium',
    actionsRemaining: 3,
    currentHp: 30,
    maxHp: 30,
    tempHp: 0,
    ac: 16,
    perception: 6,
    saves: { fortitude: 6, reflex: 6, will: 5 },
    conditions: [],
    weapons: [makeWeapon({ id: 'enemy-club', name: 'Club', attackBonus: 12, damageDice: 1, damageDie: 8, damageBonus: 4, damageType: 'bludgeoning' })],
    heldWeaponHands: { 'enemy-club': 1 },
    attacksThisTurn: 0,
    sneakAttackDice: 0,
    reactionAvailable: true,
    defeated: false,
    speedFt: 25,
    vision: 'normal',
    initiative: 10,
    heroPoints: 0,
    feats: [],
    ...overrides,
  } as unknown as Combatant;
}

function geometryFor(tileMap: Map<string, GridTile>, turnOwnerId: string, defensiveWindows = true) {
  return {
    encounter,
    tileMap,
    strike: {
      encounter,
      tileMap,
      lightSources: [],
      darknessZones: [],
      round: 1,
      turnOwnerId,
      defensiveWindows,
      outcomeWindows: false,
    },
  };
}

// 1. Builder grants & vision: Orc Sight, Well-Met Traveler, Snare Setter, Stonemason's Eye,
//    Childlike Plant, Prairie Rider, Harmlessly Cute, Rough Rider
{
  assert.equal(resolveAncestryVision('Human', 'Dromaar', ['Orc Sight']), 'darkvision');
  assert.equal(resolveAncestryVision('Human', 'Dromaar', []), 'low-light');
  assert.equal(resolveAncestryVision('Dwarf', 'Rock Dwarf', ['Orc Sight']), 'darkvision', 'Already darkvision');
  assert.equal(resolveAncestryVision('Human', 'Skilled Human', ['Orc Sight']), 'normal', 'Orc Sight needs low-light vision');
  assert.equal(resolveAncestryVision('Human', 'Versatile Human', ['Orc Sight']), 'normal');

  const kobold = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Rogue', 1),
    ancestryName: 'Kobold',
    heritageName: 'Strongjaw Kobold',
    selectedFeats: ['Snare Setter'],
    attachCompanion: false,
  });
  assert.ok(kobold.skills.crafting.profRank >= 2, 'Snare Setter trains Crafting');
  assert.ok(kobold.feats.some((f) => f.name === 'Snare Crafting'), 'Snare Setter grants Snare Crafting');

  const catfolk = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Bard', 1),
    ancestryName: 'Catfolk',
    heritageName: 'Liminal Catfolk',
    selectedFeats: ['Well-Met Traveler'],
    attachCompanion: false,
  });
  assert.ok(catfolk.skills.diplomacy.profRank >= 2, 'Well-Met Traveler trains Diplomacy');
  assert.ok(catfolk.feats.some((f) => f.name === 'Hobnobber'), 'Well-Met Traveler grants Hobnobber');

  const dwarfUntrained = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Dwarf',
    heritageName: 'Rock Dwarf',
    trainedSkills: ['athletics', 'intimidation', 'stealth'],
    selectedFeats: ["Stonemason's Eye"],
    attachCompanion: false,
  });
  assert.ok(dwarfUntrained.skills.crafting.profRank >= 2, "Stonemason's Eye trains Crafting when untrained");

  const dwarfTrained = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Investigator', 1),
    investigatorMethodologySkill: 'crafting',
    ancestryName: 'Dwarf',
    heritageName: 'Rock Dwarf',
    selectedFeats: ["Stonemason's Eye"],
    attachCompanion: false,
  });
  assert.ok(
    dwarfTrained.feats.some((f) => f.name === 'Specialty Crafting'),
    "Stonemason's Eye grants Specialty Crafting fallback when already trained in Crafting",
  );

  const halfling = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Ranger', 1),
    ancestryName: 'Halfling',
    heritageName: 'Wildwood Halfling',
    selectedFeats: ['Prairie Rider'],
    attachCompanion: false,
  });
  assert.ok(halfling.skills.nature.profRank >= 2, 'Prairie Rider trains Nature');

  const leshy = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Rogue', 1),
    ancestryName: 'Leshy',
    heritageName: 'Leaf Leshy',
    selectedFeats: ['Harmlessly Cute'],
    attachCompanion: false,
  });
  assert.ok(leshy.feats.some((f) => f.name === 'Shameless Request'), 'Harmlessly Cute grants Shameless Request');

  const goblin = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Goblin',
    heritageName: 'Charhide Goblin',
    selectedFeats: ['Rough Rider'],
    attachCompanion: false,
  });
  assert.ok(goblin.feats.some((f) => f.name === 'Ride'), 'Rough Rider grants Ride');
}

// 2. Goblin Song: target scaling, degrees, Perception & Will penalty stacking, immunity, negative cases
{
  const tiles = openTiles();
  const goblin = makePc('g1', 'Goblin', 'Charhide Goblin', ['Goblin Song'], {
    skills: { performance: 9 },
    skillRanks: { performance: 4 },
    playerAttributes: { str: 1, dex: 3, con: 2, int: 1, wis: 1, cha: 4 },
  });
  assert.equal(goblinSongMaxTargets(goblin), 2);
  assert.equal(goblinSongMaxTargets({ skillRanks: { performance: 2 } }), 1);
  assert.equal(goblinSongMaxTargets({ skillRanks: { performance: 6 } }), 4);
  assert.equal(goblinSongMaxTargets({ skillRanks: { performance: 8 } }), 8);

  const foeA = makeEnemy('e1', 5, 2, { saves: { fortitude: 6, reflex: 6, will: 5 }, perception: 7 });
  const foeB = makeEnemy('e2', 6, 2, { saves: { fortitude: 6, reflex: 6, will: 15 }, perception: 7 });
  const snap0 = initialCombatantSnapshot([goblin, foeA, foeB]);

  // One roll, two independent degrees.
  const res1 = dispatchCombatAction(snap0, goblinSongRequest('gs-1', goblin.id, ['e1', 'e2']), 0, geometryFor(tiles, goblin.id), seqRandom([d20Roll(12)]));
  assert.equal(res1.route.route, 'resolver');
  assert.equal(res1.route.result.status, 'completed');
  assert.equal(res1.snapshot.receipts[0].randomDraws?.length,1);
  assert.deepEqual(res1.snapshot.receipts[0].events.filter(e=>e.type==='check.after').map(e=>e.data.degree),['success','failure']);
  const afterA = res1.snapshot.state.find((c) => c.id === 'e1')!;
  const afterB = res1.snapshot.state.find((c) => c.id === 'e2')!;
  assert.equal(afterA.conditions.find((c) => c.name === 'Goblin Song')?.durationRounds, 1);
  assert.equal(afterB.conditions.find((c) => c.name === 'Goblin Song'), undefined);
  assert.equal(resolveEffectiveSave(afterA, 'will').total, 4, 'Goblin Song gives -1 status to Will saves');
  assert.equal(resolveCombatPerceptionCheck(afterA).total, 6, 'Goblin Song gives -1 status to Perception');

  // Status penalties do not stack with Frightened 2 (-2 status wins over -1 status).
  const frightenedA = { ...afterA, conditions: [...afterA.conditions, { name: 'Frightened' as const, value: 2 }] };
  assert.equal(resolveEffectiveSave(frightenedA, 'will').total, 3);

  const critRes = dispatchCombatAction(snap0, goblinSongRequest('gs-crit', goblin.id, ['e1']), 0, geometryFor(tiles, goblin.id), seqRandom([d20Roll(20)]));
  assert.equal(critRes.snapshot.state.find((c) => c.id === 'e1')?.conditions.find((c) => c.name === 'Goblin Song')?.durationRounds, 10);

  const cfRes = dispatchCombatAction(snap0, goblinSongRequest('gs-cf', goblin.id, ['e2']), 0, geometryFor(tiles, goblin.id), seqRandom([d20Roll(1)]));
  assert.ok(sourceImmunityBlocks(cfRes.snapshot.state.find(c=>c.id==='e2')!,GOBLIN_SONG_IMMUNITY,goblin.id));
  const retry = dispatchCombatAction(cfRes.snapshot, goblinSongRequest('gs-retry', goblin.id, ['e2']), cfRes.snapshot.revision, geometryFor(tiles, goblin.id), seqRandom([d20Roll(15)]));
  assert.equal(retry.route.route === 'resolver' ? retry.route.result.status : 'legacy', 'rejected');

  // Raging without Moment of Clarity blocks Goblin Song (concentrate).
  const ragingGoblin = { ...goblin, conditions: [{ name: 'Raging' as const }] };
  const rageTry = dispatchCombatAction(initialCombatantSnapshot([ragingGoblin, foeA]), goblinSongRequest('gs-rage', goblin.id, ['e1']), 0, geometryFor(tiles, goblin.id), seqRandom([d20Roll(15)]));
  assert.equal(rageTry.route.route === 'resolver' ? rageTry.route.result.status : 'legacy', 'rejected');
}

// 3. Catfolk Dance: degrees, -2 circumstance Reflex, Off-Guard on crit, expiry on actor next turn start
{
  const tiles = openTiles();
  const catfolk = makePc('c1', 'Catfolk', 'Liminal Catfolk', ['Catfolk Dance'], {
    skills: { acrobatics: 7 },
    skillRanks: { acrobatics: 2 },
    playerAttributes: { str: 1, dex: 4, con: 2, int: 1, wis: 1, cha: 2 },
  });
  const foe = makeEnemy('e-adj', 3, 2, { saves: { fortitude: 6, reflex: 6, will: 5 } });
  const farFoe = makeEnemy('e-far', 5, 2);

  // Reject non-adjacent target.
  const farRes = dispatchCombatAction(initialCombatantSnapshot([catfolk, farFoe]), catfolkDanceRequest('cd-far', catfolk.id, 'e-far'), 0, geometryFor(tiles, catfolk.id), seqRandom([d20Roll(15)]));
  assert.equal(farRes.route.route === 'resolver' ? farRes.route.result.status : 'legacy', 'rejected');

  // Natural 19 -> critical success.
  const critRes = dispatchCombatAction(initialCombatantSnapshot([catfolk, foe]), catfolkDanceRequest('cd-crit', catfolk.id, 'e-adj'), 0, geometryFor(tiles, catfolk.id), seqRandom([d20Roll(19)]));
  assert.equal(critRes.route.route, 'resolver');
  assert.equal(critRes.route.result.status, 'completed');
  assert.equal(critRes.snapshot.receipts[0].randomDraws?.length,1);
  const danced = critRes.snapshot.state.find((c) => c.id === 'e-adj')!;
  assert.ok(danced.conditions.some((c) => c.name === 'Catfolk Dance'));
  assert.ok(danced.conditions.some((c) => c.name === 'Off-Guard'));
  assert.equal(resolveEffectiveSave(danced, 'reflex').total, 4, 'Catfolk Dance applies -2 circumstance to Reflex saves');

  // Circumstance penalty does not stack with Distracting Feint (-2 circumstance to Reflex).
  const withDistracting = { ...danced, conditions: [...danced.conditions, { name: 'Distracting Feint' as const }] };
  assert.equal(resolveEffectiveSave(withDistracting, 'reflex').total, 4);

  // Expires at the start of the Catfolk's next turn.
  const ticked = tickConditionDurations(critRes.snapshot.state, [catfolk.id], 'start');
  const afterTick = ticked.combatants.find((c) => c.id === 'e-adj')!;
  assert.ok(!afterTick.conditions.some((c) => c.name === 'Catfolk Dance'));
  assert.ok(!afterTick.conditions.some((c) => c.name === 'Off-Guard'));
}

// 4. Grasping Reach: toggle 10-ft reach, -1 die step, auto-clear on losing 2-hand grip
{
  const tiles = openTiles();
  const greatsword = makeWeapon({ id: 'gsword', name: 'Greatsword', damageDice: 1, damageDie: 12, damageBonus: 3, handsRequired: 2, reachFt: 5, traits: [] });
  const glaive = makeWeapon({ id: 'glaive', name: 'Glaive', damageDice: 1, damageDie: 8, damageBonus: 3, handsRequired: 2, reachFt: 10, traits: ['reach'] });
  const leshy = makePc('l1', 'Leshy', 'Vine Leshy', ['Grasping Reach'], {
    weapons: [greatsword, glaive],
    heldWeaponHands: { gsword: 2 },
    freeHands: 0,
  });
  assert.equal(graspingReachWeaponEligible(leshy, greatsword), true);
  assert.equal(graspingReachWeaponEligible(leshy, glaive), false, 'Reach weapons are excluded');
  assert.equal(stepDamageDie(12, -1), 10);
  assert.equal(stepDamageDie(6, 1), 8);

  const foe10 = makeEnemy('e-10', 4, 2);
  const toggleOn = dispatchCombatAction(initialCombatantSnapshot([leshy, foe10]), graspingReachRequest('gr-on', leshy.id, 'gsword'), 0, geometryFor(tiles, leshy.id), seqRandom([]));
  assert.equal(toggleOn.route.route, 'resolver');
  assert.equal(toggleOn.route.result.status, 'completed');
  const extended = toggleOn.snapshot.state.find((c) => c.id === leshy.id)!;
  assert.equal(graspingReachActive(extended, greatsword), true);
  assert.equal(meleeReachFt(extended, greatsword), 10);

  // Damage die steps down from d12 to d10 when Grasping Reach is active (rolling max die = 10 + 3 = 13).
  const dmgExtended = planStrikeDamage(extended, foe10, greatsword, [extended, foe10], 1, false, false, false, {}, (sides) => sides);
  const dmgNormal = planStrikeDamage(leshy, foe10, greatsword, [leshy, foe10], 1, false, false, false, {}, (sides) => sides);
  assert.equal(dmgNormal.baseDmg - dmgExtended.baseDmg, 2, 'd12 stepped down to d10 reduces max die by 2');

  // Auto-clears if weapon is no longer wielded in 2 hands.
  const dropped = reconcileReachBoundConditions([{ ...extended, heldWeaponHands: { gsword: 1 } }])[0];
  assert.equal(dropped.graspingReachWeaponId, undefined);
}

// 5. Scamper: adjacent enemy requirement, +5 ft status Speed, non-adjacent end, +2 AC vs Reactive Strike
{
  const tiles = openTiles();
  const kobold = makePc('k1', 'Kobold', 'Caveclimber Kobold', ['Scamper'], { x: 2, y: 2, speedFt: 25, ac: 18 });
  const foeAdj = makeEnemy('e-adj', 3, 2, {
    feats: [classifyImportedFeat('Reactive Strike', 'Class', 1)],
    weapons: [makeWeapon({ id: 'rs-sword', name: 'Sword', attackBonus: 9, damageDice: 1, damageDie: 6, damageBonus: 3 })],
    heldWeaponHands: { 'rs-sword': 1 },
  });
  const cells = scamperReachableCells(kobold, encounter, tiles, [kobold, foeAdj]);
  assert.ok(cells.has('2,8'), 'Scamper +5 ft status Speed reaches 30 ft away');
  assert.ok(!cells.has('3,3'), 'Scamper forbids ending adjacent to an enemy');

  // Reactive Strike attackBonus 9 + nat 10 = 19: beats base AC 18, MISSES Scamper AC 20 (+2 circumstance)!
  const snap0 = initialCombatantSnapshot([kobold, foeAdj]);
  const started = dispatchCombatAction(snap0, scamperRequest('sc-1', kobold.id, 2, 8), 0, geometryFor(tiles, kobold.id), seqRandom([d20Roll(10)]));
  assert.equal(started.route.route, 'resolver');
  assert.equal(started.route.result.status, 'pending');
  const pending = started.route.result.status === 'pending' ? started.route.result.pending : undefined;
  assert.ok(pending?.choices.some((c) => c.actionId === 'reaction:reactive-strike'));
  const midKobold = pending!.workingState.find((c) => c.id === kobold.id)!;
  assert.equal(getEffectiveAC(midKobold, foeAdj, pending!.workingState, tiles).ac, 20);

  const accept = pending!.choices.find((c) => c.actionId === 'reaction:reactive-strike')!;
  const finished = resumeCombatAction(
    started.snapshot,
    { id: 'dec-sc-1', transactionId: pending!.request.id, windowId: pending!.windowId, choiceId: accept.id },
    started.snapshot.revision,
    geometryFor(tiles, kobold.id),
    seqRandom([d20Roll(10)]),
  );
  assert.equal(finished.route.route, 'resolver');
  assert.equal(finished.route.result.status, 'completed');
  const finalKobold = finished.snapshot.state.find((c) => c.id === kobold.id)!;
  assert.equal(finalKobold.x, 2);
  assert.equal(finalKobold.y, 8);
  assert.equal(finalKobold.currentHp, 24, 'Reactive Strike roll 19 missed AC 20 thanks to Scamper +2 circumstance AC');
  assert.ok(!finalKobold.conditions.some((c) => c.name === 'Scamper'), 'Scamper condition cleared after movement finishes');
  const scamperChanges=finished.snapshot.receipts.at(-1)!.changes;
  assert.equal(scamperChanges.filter(c=>c.type==='ancestry.scamper-start').length,1);
  assert.equal(scamperChanges.filter(c=>c.type==='ancestry.scamper-end').length,1);
}

// 6. Cringe defensive reaction window: reduces critical Strike damage by level + 2 after doubling & sets immunity
{
  const tiles = openTiles();
  const kobold = makePc('k-cringe', 'Kobold', 'Dragonscaled Kobold', ['Cringe'], { x: 2, y: 2, level: 3, ac: 16, currentHp: 40, maxHp: 40 });
  const attacker = makeEnemy('e-crit', 3, 2, {
    weapons: [makeWeapon({ id: 'axe', name: 'Axe', attackBonus: 12, damageDice: 1, damageDie: 8, damageBonus: 4, damageType: 'slashing' })],
    heldWeaponHands: { axe: 1 },
  });
  assert.equal(cringeDamagePenalty(kobold), 5);
  assert.equal(cringeEligible(kobold, attacker, true, 16, true), true);
  assert.equal(cringeEligible(kobold, attacker, false, 16, true), false);
  assert.equal(cringeEligible(kobold, { ...attacker, traits: ['mindless'] }, true, 16, true), false);

  // Attack roll nat 20 (32 vs AC 16 -> crit!), damage roll 6 -> (6 + 4) * 2 = 20 doubled damage.
  // Cringe penalty = level 3 + 2 = 5 -> final damage = 15 -> HP goes from 40 to 25!
  const snap0 = initialCombatantSnapshot([attacker, kobold]);
  const hit = dispatchCombatAction(snap0, strikeRequest('cr-1', attacker.id, kobold.id, 'axe'), 0, geometryFor(tiles, attacker.id, true), seqRandom([d20Roll(20), dRoll(8, 6)]));
  assert.equal(hit.route.route, 'resolver');
  assert.equal(hit.route.result.status, 'pending');
  const pendingHit = hit.route.result.status === 'pending' ? hit.route.result.pending : undefined;
  const choice = pendingHit?.choices.find((c) => c.actionId === 'reaction:cringe');
  assert.ok(choice, 'Cringe defensive reaction offered on critical Strike');

  const settled = resumeCombatAction(
    hit.snapshot,
    { id: 'dec-cr-1', transactionId: pendingHit!.request.id, windowId: pendingHit!.windowId, choiceId: choice!.id },
    hit.snapshot.revision,
    geometryFor(tiles, attacker.id, true),
    seqRandom([]),
  );
  assert.equal(settled.route.route, 'resolver');
  assert.equal(settled.route.result.status, 'completed');
  const afterKobold = settled.snapshot.state.find((c) => c.id === kobold.id)!;
  assert.equal(afterKobold.currentHp, 25, 'Cringe reduced doubled 20 crit damage by 5 to 15');
  assert.equal(afterKobold.reactionAvailable, false);
  assert.ok(sourceImmunityBlocks(settled.snapshot.state.find(c=>c.id===attacker.id)!,CRINGE_IMMUNITY,kobold.id));

  // Second crit cannot reopen Cringe.
  const refreshed = initialCombatantSnapshot(settled.snapshot.state.map((c) => (c.id === kobold.id ? { ...c, reactionAvailable: true } : { ...c, actionsRemaining: 3, attacksThisTurn: 0 })));
  const second = dispatchCombatAction(refreshed, strikeRequest('cr-2', attacker.id, kobold.id, 'axe'), 0, geometryFor(tiles, attacker.id, true), seqRandom([d20Roll(20), dRoll(8, 6)]));
  assert.equal(second.route.route, 'resolver');
  assert.equal(second.route.result.status, 'completed', 'Attacker immune to Cringe does not reopen Cringe window');
}

// 7. Passives: Titan Slinger, Burn It!, Very Sneaky, Wildwood Halfling & Rock Runner,
//    Dragon's Presence, Unwavering Mien, Fey Fellowship, Seer Elf, Magic Save Reactions
{
  const sling = makeWeapon({ id: 'sling', name: 'Sling', isRanged: true, rangeIncrementFt: 50, damageDice: 1, damageDie: 6, damageBonus: 0, damageType: 'bludgeoning', traits: ['propulsive'], group: 'sling' });
  const halfling = makePc('h1', 'Halfling', 'Wildwood Halfling', ['Titan Slinger'], { weapons: [sling], heldWeaponHands: { sling: 1 } });
  const ogre = makeEnemy('ogre', 5, 2, { size: 'Large' });
  const goblinFoe = makeEnemy('gob', 5, 2, { size: 'Small' });
  assert.equal(titanSlingerApplies(halfling, ogre, sling), true);
  assert.equal(titanSlingerApplies(halfling, goblinFoe, sling), false);
  const dmgLarge = planStrikeDamage(halfling, ogre, sling, [halfling, ogre], 1, false, false, false, {}, (sides) => sides);
  const dmgSmall = planStrikeDamage(halfling, goblinFoe, sling, [halfling, goblinFoe], 1, false, false, false, {}, (sides) => sides);
  assert.equal(dmgLarge.baseDmg - dmgSmall.baseDmg, 2, 'Titan Slinger steps d6 up to d8 vs Large+');

  // Burn It!: fire spell bonus, mixed fire packet, persistent fire +1, alchemical fire Strike
  const pyromancer = makePc('g-burn', 'Goblin', 'Charhide Goblin', ['Burn It!'], { level: 4 });
  assert.equal(burnItSpellBonus(pyromancer, 1, [{ amount: 4, type: 'fire' }]), 1);
  assert.equal(burnItSpellBonus(pyromancer, 4, [{ amount: 4, type: 'fire' }]), 2);
  const alchFire = makeWeapon({
    id: 'alch-fire',
    name: "Alchemist's Fire",
    isRanged: true,
    rangeIncrementFt: 20,
    damageDice: 1,
    damageDie: 8,
    damageBonus: 0,
    damageType: 'fire',
    traits: ['alchemical', 'bomb', 'fire', 'splash'],
  });
  assert.equal(burnItAlchemicalFireBonus(pyromancer, alchFire, 1), 1);
  assert.equal(burnItAlchemicalFireBonus(pyromancer, alchFire, 4), 1);
  assert.equal(burnItAlchemicalFireBonus(pyromancer, alchFire, 8), 2);
  const mixed = addSpellStatusDamage([{ amount: 6, type: 'bludgeoning' }, { amount: 4, type: 'fire' }], 0, pyromancer, 4);
  assert.equal(mixed.find((p) => p.type === 'fire')?.amount, 6);
  assert.equal(mixed.find((p) => p.type === 'bludgeoning')?.amount, 6);
  assert.equal(applyBurnItPersistentFire(pyromancer, [{ formula: '1d4', type: 'fire' }])[0]?.formula, '1d4+1');
  const bombDmg = planStrikeDamage(pyromancer, goblinFoe, alchFire, [pyromancer, goblinFoe], 1, false, false, false, {}, (sides) => sides);
  const nonGoblinBomb = planStrikeDamage({ ...pyromancer, playerAncestry: 'Human', playerHeritage: 'Versatile Human' }, goblinFoe, alchFire, [pyromancer, goblinFoe], 1, false, false, false, {}, (sides) => sides);
  assert.equal(bombDmg.baseDmg - nonGoblinBomb.baseDmg, 1, 'Burn It! adds status bonus to alchemical fire Strike');
  const greaterBomb={...alchFire,sourceItemLevel:12};
  const greaterDmg=planStrikeDamage(pyromancer,goblinFoe,greaterBomb,[pyromancer,goblinFoe],1,false,false,false,{},sides=>sides);
  assert.equal(greaterDmg.baseDmg-nonGoblinBomb.baseDmg,3,'Burn It! uses explicit item level, not character level, in live Strike damage');
  const invalidBomb={...alchFire,sourceItemLevel:NaN};
  const invalidDmg=planStrikeDamage(pyromancer,goblinFoe,invalidBomb,[pyromancer,goblinFoe],1,false,false,false,{},sides=>sides);
  assert.equal(invalidDmg.baseDmg-nonGoblinBomb.baseDmg,1,'Invalid or absent level retains minimum bonus');
  const ordinaryFire={...greaterBomb,traits:['fire']};
  const ordinaryDmg=planStrikeDamage(pyromancer,goblinFoe,ordinaryFire,[pyromancer,goblinFoe],1,false,false,false,{},sides=>sides);
  assert.equal(ordinaryDmg.baseDmg-nonGoblinBomb.baseDmg,0,'Non-alchemical fire Strike does not qualify');

  // Very Sneaky + Wildwood Halfling + Rock Runner terrain ignoring
  const sneakyGoblin = makePc('g-sneak', 'Goblin', 'Unbreakable Goblin', ['Very Sneaky'], { speedFt: 25 });
  assert.equal(verySneakyMaxDistance(sneakyGoblin, 25), 15);
  assert.equal(ignoresAncestryTerrain(halfling, {x:0,y:0,terrain:'difficult',ancestryTerrainCause:'foliage'}), true);
  assert.equal(ignoresAncestryTerrain(halfling, {x:0,y:0,terrain:'difficult',ancestryTerrainCause:'stone'}), false);
  const woodlandElf = makePc('e-wood', 'Elf', 'Woodland Elf', [], { speedFt: 30 });
  assert.equal(ignoresAncestryTerrain(woodlandElf, {x:0,y:0,terrain:'difficult',ancestryTerrainCause:'foliage'}), false, 'Remaster Woodland Elf does not ignore foliage difficult terrain');
  const rockDwarf = makePc('d-rock', 'Dwarf', 'Rock Dwarf', ['Rock Runner'], { speedFt: 20 });
  assert.equal(ignoresAncestryTerrain(rockDwarf, {x:0,y:0,terrain:'difficult',ancestryTerrainCause:'stone'}), true);
  assert.equal(ignoresAncestryTerrain(rockDwarf, {x:0,y:0,terrain:'difficult',naturalTerrain:'underground'}), false, 'Biome alone does not establish stone');
  assert.equal(heritageAthleticsDegree(rockDwarf, 'balance', 'success', { stoneTerrain: true }), 'criticalSuccess');

  const mountainTiles = openTiles();
  mountainTiles.set('3,2', { x: 3, y: 2, terrain: 'difficult', ancestryTerrainCause:'stone', elevation: 0, cover: 'none' } as GridTile);
  const mountainEnc = { ...encounter, theme: 'mountain' } as unknown as CombatEncounterData;
  const rockCells = computeReachableCells(rockDwarf, mountainEnc, mountainTiles, [rockDwarf], 'stride');
  assert.equal(rockCells.get('3,2')?.cost, 5, 'Rock Runner ignores nonmagical stone difficult terrain');

  // Dragon's Presence + Unwavering Mien + Fey Fellowship + Seer Elf + Harmlessly Cute
  const dragonKobold = makePc('k-drag', 'Kobold', 'Dragonscaled Kobold', ["Dragon's Presence"], { level: 3 });
  assert.equal(ancestryFeatSaveDegree(dragonKobold, 'success', ['fear']), 'criticalSuccess');
  assert.equal(ancestryFeatSaveDegree(dragonKobold, 'failure', ['fear']), 'criticalFailure');
  assert.equal(dragonsPresenceDemoralizeModifier(dragonKobold, { level: 3 })?.value, 1);
  assert.equal(dragonsPresenceDemoralizeModifier(dragonKobold, { level: 4 }), undefined);
  const baseDemoralize=resolveCombatSkillCheck(dragonKobold,'intimidation',[],'rolled-skill').total;
  assert.equal(resolveTargetedCombatSkillCheck(dragonKobold,'intimidation',{level:3},'demoralize').total,baseDemoralize+1);
  assert.equal(resolveTargetedCombatSkillCheck(dragonKobold,'intimidation',{level:4},'demoralize').total,baseDemoralize);
  assert.equal(resolveTargetedCombatSkillCheck(dragonKobold,'intimidation',{level:3},'coerce').total,baseDemoralize);
  assert.equal(resolveTargetedCombatSkillCheck(dragonKobold,'performance',{level:3},'demoralize').total,resolveCombatSkillCheck(dragonKobold,'performance',[],'rolled-skill').total);
  const aid=[{source:'Aid',type:'circumstance' as const,value:2}];
  assert.equal(resolveTargetedCombatSkillCheck(dragonKobold,'intimidation',{level:3},'demoralize',aid).total,resolveCombatSkillCheck(dragonKobold,'intimidation',aid,'rolled-skill').total);

  const mienElf = makePc('e-mien', 'Elf', 'Seer Elf', ['Unwavering Mien']);
  assert.equal(ancestryFeatSaveDegree(mienElf, 'failure', ['sleep']), 'success');
  assert.equal(unwaveringMienDuration(mienElf, 3, ['mental']), 2);
  assert.equal(unwaveringMienDuration(mienElf, 1, ['mental']), 1);
  assert.equal(heritageMagicSkillModifiers(mienElf, 'identify-magic')[0]?.value, 1);
  assert.equal(resolveCombatSkillCheck(mienElf, 'arcana', [], 'identify-magic').total, resolveCombatSkillCheck(mienElf, 'arcana').total + 1);

  const feyGnome = makePc('gn-fey', 'Gnome', 'Fey-Touched Gnome', ['Fey Fellowship']);
  assert.equal(feyFellowshipModifiers(feyGnome, ['fey'])[0]?.value, 2);
  assert.equal(resolveCombatPerceptionCheck(feyGnome, { targetTraits: ['fey'] }).total, resolveCombatPerceptionCheck(feyGnome).total + 2);
  const saveVsFey = resolveRolledEffectSave(feyGnome, 'will', 10, 17, ['mental'], [], ['fey']);
  const saveNormal = resolveRolledEffectSave(feyGnome, 'will', 10, 17, ['mental']);
  assert.equal(saveVsFey.total, saveNormal.total + 2);

  const cuteLeshy = makePc('l-cute', 'Leshy', 'Leaf Leshy', ['Harmlessly Cute']);
  assert.equal(harmlesslyCuteInitiativeModifier(cuteLeshy, 'deception')?.value, 1);
  assert.equal(harmlesslyCuteInitiativeModifier(cuteLeshy, 'stealth'), undefined);

  // Magic save reactions: Call on Ancient Blood, Orc Superstition (Rage block + Moment of Clarity), Leshy Superstition
  const ancientDwarf = makePc('d-anc', 'Dwarf', 'Ancient-Blooded Dwarf', []);
  assert.deepEqual(ancestryMagicSaveReactions(ancientDwarf, ['arcane'], true), ['Call on Ancient Blood']);
  assert.deepEqual(ancestryMagicSaveReactions(ancientDwarf, ['poison'], false), []);
  const applied = applyAncestryMagicSaveReaction(ancientDwarf, 'Call on Ancient Blood', ['arcane'], true);
  assert.equal(applied.actor.reactionAvailable, false);
  assert.equal(applied.modifier.value, 1);

  const orc = makePc('o-sup', 'Orc', 'Hold-Scarred Orc', ['Orc Superstition']);
  assert.deepEqual(ancestryMagicSaveReactions(orc, ['magical'], false), ['Orc Superstition']);
  assert.deepEqual(ancestryMagicSaveReactions({ ...orc, conditions: [{ name: 'Raging' }] }, ['magical'], false), [], 'Orc Superstition is concentrate and blocked while Raging');
  assert.deepEqual(ancestryMagicSaveReactions({ ...orc, conditions: [{ name: 'Raging' }, { name: 'Moment of Clarity' }] }, ['magical'], false), ['Orc Superstition']);

  const leshySup = makePc('l-sup', 'Leshy', 'Leaf Leshy', ['Leshy Superstition']);
  assert.deepEqual(ancestryMagicSaveReactions(leshySup, ['primal'], true), ['Leshy Superstition']);
}

// 8. Shared acquisition grants and explicit contextual saves.
{
  const base=createRecommendedDraft('Fighter',1);
  for(const featName of ['Bouncy Goblin','Extra Squishy']){
    const good={...base,ancestryName:'Goblin',heritageName:'Unbreakable Goblin',selectedFeats:[featName],attachCompanion:false};
    assert.equal(auditAncestryFeatSlots(good).used,1);
    assert.equal(auditAncestryFeatSlots({...good,heritageName:'Charhide Goblin'}).used,0);
    const sheet=buildCharacterSheetFromDraft(good);
    assert.ok(sheet.skills.acrobatics.profRank>=2);
    assert.ok(sheet.feats.some(f=>f.name===featName&&f.category==='Ancestry'));
  }
  const bouncy=makePc('bounce','Goblin','Unbreakable Goblin',['Bouncy Goblin']);
  assert.equal(resolveCombatSkillCheck(bouncy,'acrobatics',[],'tumble-through').total,resolveCombatSkillCheck(bouncy,'acrobatics').total+2);
  const eye=buildCharacterSheetFromDraft({...base,ancestryName:'Dwarf',heritageName:'Rock Dwarf',selectedFeats:['Eye for Treasure'],attachCompanion:false});
  assert.ok(eye.skills.crafting.profRank>=2);
  assert.ok(eye.feats.some(f=>f.name==="Crafter's Appraisal"));
  const slither=buildCharacterSheetFromDraft({...base,ancestryName:'Kobold',heritageName:'Strongjaw Kobold',selectedFeats:['Slither'],attachCompanion:false});
  assert.ok(slither.feats.some(f=>f.name==='Quick Squeeze'));

  for(const [name,ancestry,heritage] of [['Forlorn','Elf','Cavern Elf'],['Undaunted','Leshy','Leaf Leshy']] as const){
    const owner=makePc(name,ancestry,heritage,[name]);
    const ordinary=resolveRolledEffectSave(owner,'will',10,16,['mental']);
    const emotion=resolveRolledEffectSave(owner,'will',10,16,['emotion','mental']);
    assert.equal(emotion.total,ordinary.total+1);
    assert.equal(emotion.rawDegree,'success');
    assert.equal(emotion.degree,'criticalSuccess');
    assert.equal(resolveRolledEffectSave({...owner,feats:[]},'will',10,16,['emotion']).total,ordinary.total);
  }
  const dragon=makePc('dragon-social','Kobold','Strongjaw Kobold',['Draconic Sycophant']);
  assert.equal(resolveCombatPerceptionCheck(dragon,{targetTraits:['dragon']}).total,resolveCombatPerceptionCheck(dragon).total+2);
  const baseline=resolveRolledEffectSave(dragon,'reflex',10,16,['fire']);
  assert.equal(resolveRolledEffectSave(dragon,'reflex',10,16,['fire'],[],['dragon']).total,baseline.total+2);
  assert.equal(resolveRolledEffectSave(dragon,'reflex',10,16,['dragon','fire']).total,baseline.total);
  assert.equal(resolveRolledEffectSave(dragon,'reflex',10,16,['fire'],[{source:'other',type:'circumstance',value:3}],['dragon']).total,baseline.total+3);
  const illusion=makePc('illusion','Gnome','Umbral Gnome',['Illusion Sense']);
  assert.equal(resolveCombatPerceptionCheck(illusion,{effectTraits:['illusion']}).total,resolveCombatPerceptionCheck(illusion).total+1);
  assert.equal(resolveCombatPerceptionCheck(illusion,{targetTraits:['illusion']}).total,resolveCombatPerceptionCheck(illusion).total);
  assert.equal(resolveRolledEffectSave(illusion,'will',10,16,['illusion']).total,resolveRolledEffectSave(illusion,'will',10,16,['mental']).total+1);
  assert.equal(resolveRolledEffectSave(illusion,'reflex',10,16,['illusion']).total,resolveRolledEffectSave(illusion,'reflex',10,16,[]).total);
  const human=makePc('aid-human','Human','Versatile Human',['Cooperative Nature']);
  assert.equal(resolveCombatSkillCheck(human,'acrobatics',[],'aid').total,resolveCombatSkillCheck(human,'acrobatics').total+4);

  for(const [name,ancestry,heritage,trait] of [['Mountain Strategy','Dwarf','Rock Dwarf','giant'],['Demonbane Warrior','Elf','Cavern Elf','demon']] as const){
    const owner=makePc(name,ancestry,heritage,[name]);
    const weapon=makeWeapon({damageDice:2});
    const target=makeEnemy('foe-'+trait,3,2,{traits:[trait]});
    const other={...target,traits:['human']};
    const damage=(foe:Combatant)=>planStrikeDamage(owner,foe,weapon,[owner,foe],1,false,false,false,{},s=>s).baseDmg;
    assert.equal(damage(target)-damage(other),2);
  }
}
console.log('Level-1 ancestry rules, actions, reactions, and builder grants verified');

import {heritagePersistentRecoveryDC,heritageAssistedPersistentRecoveryDC} from '../src/lib/ancestryHeritageRules';
import {persistentRecoveryDC} from '../src/lib/rules/integration/persistentDamage';
const cinder=makePc('cinder','Human','Naari',['Cindersoul']);
for(const type of ['acid','bleed','poison']){
 assert.equal(heritagePersistentRecoveryDC(cinder,type),10);
 assert.equal(heritageAssistedPersistentRecoveryDC(cinder,type),5);
 assert.equal(persistentRecoveryDC(cinder,type),10);
 for(const denied of [{...cinder,playerHeritage:'Other'},{...cinder,feats:[]},{...cinder,masterCombatantId:'master'},{...cinder,level:0}]){
  assert.equal(heritagePersistentRecoveryDC(denied,type),15);
  assert.equal(heritageAssistedPersistentRecoveryDC(denied,type),10);
 }
}
for(const type of ['fire','cold','electricity','precision']){
 assert.equal(heritagePersistentRecoveryDC(cinder,type),15);
 assert.equal(heritageAssistedPersistentRecoveryDC(cinder,type),10);
}

// Level-1 ancestry batch: magic, heritages, natural strikes/upgrades, senses/speed/AC/grants, and combat actions/passives.
import { resolveHeritageMagic, heritageCantripOptions} from '../src/lib/ancestryHeritageRules';
import { ancestryScentRange, twitchyInitiativeModifiers } from '../src/lib/ancestryCombatPassives';
import { strikeDamageSource } from '../src/lib/rules/integration/strikeDamageSource';
import { isFlankedBy } from '../src/lib/rules/combat/defensiveGeometry';
import { settleTurnBoundary } from '../src/lib/rules/integration/turnBoundary';
import {
  hydraulicDeflectionRequest,
  ceremonyOfProtectionRequest,
  watchfulGazeRequest,
} from '../src/lib/rules/integration/basicCombatActions';

{
  // 1. Level-1 ancestry magic & heritages
  const sarangay = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Bard', 1),
    ancestryName: 'Sarangay',
    heritageName: 'Full Moon Sarangay',
    selectedFeats: ['Awakened Jewel'],
    ancestryMagicChoices: { 'Awakened Jewel': 'Daze' },
    attachCompanion: false,
  });
  assert.ok(sarangay.spellcasters.some((sc) => sc.name === 'Awakened Jewel (Innate)' && sc.tradition === 'occult' && sc.spells.some((s) => s.name === 'Daze')));

  const dokkaebi = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Rogue', 1),
    ancestryName: 'Goblin',
    heritageName: 'Dokkaebi Goblin',
    selectedFeats: ['Dokkaebi Fire'],
    attachCompanion: false,
  });
  const dokkaebiCaster = dokkaebi.spellcasters.find((sc) => sc.name === 'Dokkaebi Fire (Innate)');
  assert.ok(dokkaebiCaster && dokkaebiCaster.tradition === 'occult');
  const dokkaebiSpell = dokkaebiCaster!.spells.find((s) => s.name === 'Ignition');
  assert.ok(dokkaebiSpell && dokkaebiSpell.damageType === 'mental');
  assert.ok(dokkaebiSpell!.traits?.includes('illusion') && dokkaebiSpell!.traits?.includes('mental') && !dokkaebiSpell!.traits?.includes('fire'));
  const nonDokkaebi = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Rogue', 1),
    ancestryName: 'Goblin',
    heritageName: 'Charhide Goblin',
    selectedFeats: ['Dokkaebi Fire'],
    attachCompanion: false,
  });
  assert.ok(!nonDokkaebi.spellcasters.some((sc) => sc.name === 'Dokkaebi Fire (Innate)'));

  assert.equal(resolveHeritageMagic('Tengu', 'Mountainkeeper Tengu').complete, true);
  assert.equal(resolveHeritageMagic('Sprite', 'Kirakor Sprite').complete, true);
  assert.equal(resolveHeritageMagic('Vanara', 'Ragdyan Vanara', { cantrip: 'Guidance' }).complete, true);
  assert.equal(resolveHeritageMagic('Vanara', 'Ragdyan Vanara', { cantrip: 'Void Warp' }).complete, false);
  assert.ok(heritageCantripOptions('divine', { nonDamaging: true }).every((s) => !s.dm?.some((d) => d.t !== 'healing')));
  assert.equal(resolveHeritageMagic('Yaoguai', 'Born of Celestial', { cantrip: 'Guidance' }).complete, true);
  assert.equal(resolveHeritageMagic('Yaoguai', 'Born of Elements', { cantrip: 'Electric Arc' }).complete, true);
  assert.equal(resolveHeritageMagic('Yaoguai', 'Born of Elements', { cantrip: 'Guidance' }).complete, false);

  const kirakor = makePc('kirakor', 'Sprite', 'Kirakor Sprite', []);
  assert.equal(heritageAthleticsModifiers(kirakor, 'high-jump')[0]?.value, 2);
  assert.equal(heritageAthleticsModifiers(kirakor, 'long-jump')[0]?.value, 2);
  assert.equal(heritageAthleticsModifiers(kirakor, 'climb').length, 0);

  const ghostBull = makePc('ghost-bull', 'Minotaur', 'Ghost Bull Minotaur', []);
  const bullBaseWill = resolveRolledEffectSave(ghostBull, 'will', 10, 16, ['mental']).total;
  const bullConfuseWill = resolveRolledEffectSave(ghostBull, 'will', 10, 16, ['mental'], [], undefined, { movement: { inflictedConditions: ['Confused'] } }).total;
  assert.equal(bullConfuseWill, bullBaseWill + 1);

  const longsnout = makePc('longsnout', 'Ratfolk', 'Longsnout Rat', []);
  assert.equal(heritageSeekModifiers(longsnout, 20, 'undetected')[0]?.value, 2);
  assert.equal(ancestryScentRange(longsnout, { conditions: [] }), 30);

  // 2. Natural strikes & upgrades: Ceremony of the Evened Hand, Lavasoul, Steelhoof, Ferrousoul
  const conrasuBranch = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Conrasu',
    heritageName: 'Rite of Knowing',
    selectedFeats: ['Ceremony of the Evened Hand'],
    versatileChoices: { ceremonyOfTheEvenedHand: 'Branch' },
    attachCompanion: false,
  });
  const branch = conrasuBranch.weapons.find((w) => w.name === 'Branch');
  assert.ok(branch && branch.damageDie === 6 && branch.damageType === 'bludgeoning' && branch.traits.includes('backswing'));

  const lavasoul = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Human',
    heritageName: 'Naari',
    selectedFeats: ['Lavasoul'],
    attachCompanion: false,
  });
  const magmaSpike = lavasoul.weapons.find((w) => w.name === 'Magma Spike');
  assert.ok(magmaSpike && magmaSpike.damageDie === 4 && magmaSpike.damageType === 'piercing' && magmaSpike.traits.includes('agile') && magmaSpike.traits.includes('finesse'));
  const lavaPc = makePc('lava', 'Human', 'Naari', ['Lavasoul'], { weapons: [magmaSpike!] });
  const lavaFoe = makeEnemy('lava-foe', 3, 2);
  const lavaPlan = planStrikeDamage(lavaPc, lavaFoe, magmaSpike!, [lavaPc, lavaFoe], 1, false, false, false, {}, () => 2);
  assert.ok(lavaPlan.extraPackets.some((p) => p.type === 'fire' && p.amount === 1));

  const ironhoof = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Centaur',
    heritageName: 'Ironhoof Centaur',
    selectedFeats: ['Steelhoof'],
    attachCompanion: false,
  });
  const hoof = ironhoof.weapons.find((w) => w.name === 'Hoof');
  assert.ok(hoof && hoof.damageDie === 8 && hoof.damageType === 'bludgeoning');

  const ferrousoul = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Human',
    heritageName: 'Talos',
    selectedFeats: ['Ferrousoul'],
    primaryWeaponId: 'fist',
    attachCompanion: false,
  });
  const talosFist = ferrousoul.weapons.find((w) => w.id === 'wpn-b-fist');
  assert.ok(talosFist && talosFist.damageDie === 6 && talosFist.traits.includes('Modular') && !talosFist.traits.some((t) => t.toLowerCase() === 'nonlethal'));

  // 3. Senses, speed, unarmored AC, fixed grants, and Spirit Coffin
  const dragonbloodHuman = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Human',
    heritageName: 'Dragonblood',
    selectedFeats: ['Draconic Sight'],
    attachCompanion: false,
  });
  assert.equal(dragonbloodHuman.vision, 'low-light');
  const dragonbloodElf = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Elf',
    heritageName: 'Dragonblood',
    selectedFeats: ['Draconic Sight'],
    attachCompanion: false,
  });
  assert.equal(dragonbloodElf.vision, 'darkvision');

  const kholoNose = makePc('kholo-nose', 'Kholo', 'Great Kholo', ['Sensitive Nose']);
  assert.equal(ancestryScentRange(kholoNose, { conditions: [] }), 30);
  for (const [anc, her] of [
    ['Catfolk', 'Hunting Catfolk'],
    ['Merfolk', 'Carcharodon Merfolk'],
    ['Tanuki', 'Ascetic Tanuki'],
    ['Gnome', 'Sensate Gnome'],
    ['Shoony', 'Bloodhound Shoony'],
  ] as const) {
    assert.equal(ancestryScentRange(makePc('scent-' + her, anc, her, []), { conditions: [] }), 30);
  }

  const quadruped = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Poppet',
    heritageName: 'Stuffed Poppet',
    selectedFeats: ['Quadruped'],
    attachCompanion: false,
  });
  assert.equal(quadruped.speedFt, 30);

  const scalyBase = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Wizard', 1),
    ancestryName: 'Human',
    heritageName: 'Dragonblood',
    armorId: 'unarmored',
    selectedFeats: [],
    attachCompanion: false,
  });
  const scalyL1 = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Wizard', 1),
    ancestryName: 'Human',
    heritageName: 'Dragonblood',
    armorId: 'unarmored',
    selectedFeats: ['Scaly Hide'],
    attachCompanion: false,
  });
  assert.equal(scalyL1.ac, scalyBase.ac + 1);
  const dragonetBase5 = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Wizard', 5),
    ancestryName: 'Dragonet',
    heritageName: 'Fey Dragonet',
    armorId: 'unarmored',
    selectedFeats: [],
    attachCompanion: false,
  });
  const dragonetScales5 = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Wizard', 5),
    ancestryName: 'Dragonet',
    heritageName: 'Fey Dragonet',
    armorId: 'unarmored',
    selectedFeats: ['Scales of Steel'],
    attachCompanion: false,
  });
  assert.equal(dragonetScales5.ac, dragonetBase5.ac + 2);

  const herbalist = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Druid', 1),
    ancestryName: 'Centaur',
    heritageName: 'Fleetwind Centaur',
    selectedFeats: ['Skilled Herbalist'],
    attachCompanion: false,
  });
  assert.ok(herbalist.feats.some((f) => f.name === 'Alchemical Crafting'));
  const skeleton = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Skeleton',
    heritageName: 'Sturdy Skeleton',
    selectedFeats: ['As in Life, So in Death'],
    attachCompanion: false,
  });
  assert.ok(skeleton.feats.some((f) => f.name === 'Adopted Ancestry'));
  const samsaran = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Monk', 1),
    ancestryName: 'Samsaran',
    heritageName: 'Sanctuary Samsaran',
    selectedFeats: ['Remnants of the Past'],
    attachCompanion: false,
  });
  assert.ok(samsaran.feats.some((f) => f.name === 'Adopted Ancestry'));

  const spiritLizard = makePc('spirit-lizard', 'Lizardfolk', 'Bakuwa Lizardfolk', ['Spirit Coffin']);
  const mundaneBlade = makeWeapon({ potency: 0, striking: 0 });
  const magicBlade = makeWeapon({ potency: 1, striking: 0 });
  assert.equal(strikeDamageSource(spiritLizard, mundaneBlade, { targetTraits: ['incorporeal'] })?.magical, true);
  assert.equal(strikeDamageSource(spiritLizard, magicBlade, { targetTraits: ['incorporeal'] })?.ghostTouch, true);

  // 4. Combat actions & passives: Hydraulic Deflection, Ceremony of Protection, Watchful Gaze, Twitchy, Remorseless Lash
  const tiles = openTiles();
  const azarketi = makePc('azarketi', 'Azarketi', 'River Azarketi', ['Hydraulic Deflection']);
  const azSnap = initialCombatantSnapshot([azarketi]);
  const azRes = dispatchCombatAction(azSnap, hydraulicDeflectionRequest('hd-1', azarketi.id), azSnap.revision, geometryFor(tiles, azarketi.id), seqRandom([]));
  assert.equal(azRes.route.route === 'resolver' && azRes.route.result.status, 'completed');
  const azAfter = azRes.snapshot.state.find((c) => c.id === azarketi.id)!;
  assert.equal(azAfter.actionsRemaining, 2);
  assert.equal(getEffectiveAC(azAfter, null, [azAfter], tiles).ac, getEffectiveAC(azarketi, null, [azarketi], tiles).ac + 1);
  // Reject non-owner
  const nonAz = makePc('non-az', 'Human', 'Skilled Human', []);
  const nonAzSnap = initialCombatantSnapshot([nonAz]);
  const nonAzRes = dispatchCombatAction(nonAzSnap, hydraulicDeflectionRequest('hd-bad', nonAz.id), nonAzSnap.revision, geometryFor(tiles, nonAz.id), seqRandom([]));
  assert.equal(nonAzRes.route.route === 'resolver' && nonAzRes.route.result.status, 'rejected');

  const conrasu = makePc('conrasu-prot', 'Conrasu', 'Rite of Knowing', ['Ceremony of Protection']);
  const conSnap = initialCombatantSnapshot([conrasu]);
  const conRes = dispatchCombatAction(conSnap, ceremonyOfProtectionRequest('cp-1', conrasu.id), conSnap.revision, geometryFor(tiles, conrasu.id), seqRandom([]));
  assert.equal(conRes.route.route === 'resolver' && conRes.route.result.status, 'completed');
  const conAfter = conRes.snapshot.state.find((c) => c.id === conrasu.id)!;
  assert.equal(getEffectiveAC(conAfter, null, [conAfter], tiles).ac, getEffectiveAC(conrasu, null, [conrasu], tiles).ac + 1);

  const goloma = makePc('goloma-gaze', 'Goloma', 'Vigilant Goloma', ['Watchful Gaze'], { x: 4, y: 4 });
  const flankerA = makeEnemy('flank-a', 3, 4);
  const flankerB = makeEnemy('flank-b', 5, 4);
  assert.equal(isFlankedBy(goloma, flankerA, [goloma, flankerA, flankerB]), true);
  const golSnap = initialCombatantSnapshot([goloma, flankerA, flankerB]);
  const golRes = dispatchCombatAction(golSnap, watchfulGazeRequest('wg-1', goloma.id), golSnap.revision, geometryFor(tiles, goloma.id), seqRandom([]));
  assert.equal(golRes.route.route === 'resolver' && golRes.route.result.status, 'completed');
  const golAfter = golRes.snapshot.state.find((c) => c.id === goloma.id)!;
  assert.equal(isFlankedBy(golAfter, flankerA, [golAfter, flankerA, flankerB]), false);

  const twitchyGoblin = makePc('twitchy-gob', 'Goblin', 'Charhide Goblin', ['Twitchy']);
  assert.equal(resolveCombatPerceptionCheck(twitchyGoblin, { initiative: true }).total, resolveCombatPerceptionCheck(twitchyGoblin).total + 1);
  assert.equal(twitchyInitiativeModifiers(twitchyGoblin, true)[0]?.value, 4);
  assert.equal(getEffectiveAC(twitchyGoblin, null, [twitchyGoblin], tiles, { trapAttack: true }).ac, getEffectiveAC(twitchyGoblin, null, [twitchyGoblin], tiles).ac + 1);
  assert.equal(resolveRolledEffectSave(twitchyGoblin, 'reflex', 10, 16, ['hazard']).total, resolveRolledEffectSave(twitchyGoblin, 'reflex', 10, 16, []).total + 1);

  const hobgoblin = makePc('hob-lash', 'Hobgoblin', 'Elfbane Hobgoblin', ['Remorseless Lash'], { x: 2, y: 2 });
  const scaredEnemy = makeEnemy('scared-foe', 3, 2, { conditions: [{ name: 'Frightened', value: 1 }] });
  const lashSnap = initialCombatantSnapshot([hobgoblin, scaredEnemy]);
  const lashRes = dispatchCombatAction(
    lashSnap,
    strikeRequest('lash-1', hobgoblin.id, scaredEnemy.id, 'w-main'),
    lashSnap.revision,
    geometryFor(tiles, hobgoblin.id, false),
    seqRandom([d20Roll(15), dRoll(8, 4)]),
  );
  assert.equal(lashRes.route.route === 'resolver' && lashRes.route.result.status, 'completed');
  const lashedEnemy = lashRes.snapshot.state.find((c) => c.id === scaredEnemy.id)!;
  assert.ok(lashedEnemy.conditions.some((c) => c.name === 'Remorseless Lash'));
  // End of enemy's turn: Frightened stays at 1 while Remorseless Lash is active, and expires at start of Hobgoblin's next turn
  const afterEnemyTurn = settleTurnBoundary([hobgoblin, lashedEnemy], scaredEnemy.id, 1, new Set([scaredEnemy.id]), {});
  const foeAfterTurn = afterEnemyTurn.state.find((c) => c.id === scaredEnemy.id)!;
  assert.equal(foeAfterTurn.conditions.find((c) => c.name === 'Frightened')?.value, 1);
  assert.equal(foeAfterTurn.conditions.some((c) => c.name === 'Remorseless Lash'), false);
}

// Level-1 ancestry batch 2: Dragon Spit, Arcane Tattoos, Sequestered Spell, Elemental Wrath,
// Alchemical Scholar, Reinforced Chassis, Tough Skin, Hardshell Surki, Land Legs,
// Animal Senses, Natural Senses, Dualborn, Coral Symbiotes, Web Walker, Scavenger's Search,
// Bamboo and Silt Repose, Pyrophilic Recovery, Vigorous Health, Leech-Clip,
// Invigorating Melody, and Plane-Stepping Dash.
import {
  ancestryTremorsenseRange,
  ancestryEcholocationRange,
  blastResistance,
} from '../src/lib/ancestryCombatPassives';
import { movementAllowanceFt } from '../src/lib/rules/combat/reachability';
import { applyCombatDamage } from '../src/lib/rules/integration/combatDamage';
import { applyCombatConditionGrants } from '../src/lib/rules/integration/combatConditionGrants';
import {
  leechClipRequest,
  invigoratingMelodyRequest,
  planeSteppingDashRequest,
} from '../src/lib/rules/integration/basicCombatActions';

{
  // 1. Magic & bonus grants: Dragon Spit, Arcane Tattoos, Sequestered Spell, Elemental Wrath, Alchemical Scholar
  const dragonSpit = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Human',
    heritageName: 'Skilled Human',
    selectedFeats: ['Dragon Spit'],
    ancestryMagicChoices: { 'Dragon Spit': 'Electric Arc' },
    attachCompanion: false,
  });
  assert.ok(dragonSpit.spellcasters.some((sc) => sc.name === 'Dragon Spit (Innate)' && sc.tradition === 'arcane' && sc.spells.some((s) => s.name === 'Electric Arc')));
  const dragonSpitBad = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Human',
    heritageName: 'Skilled Human',
    selectedFeats: ['Dragon Spit'],
    ancestryMagicChoices: { 'Dragon Spit': 'Shield' },
    attachCompanion: false,
  });
  assert.ok(!dragonSpitBad.spellcasters.some((sc) => sc.name === 'Dragon Spit (Innate)'));

  const arcaneTattoos = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Rogue', 1),
    ancestryName: 'Human',
    heritageName: 'Versatile Human',
    selectedFeats: ['Arcane Tattoos'],
    ancestryMagicChoices: { 'Arcane Tattoos': 'Shield' },
    attachCompanion: false,
  });
  assert.ok(arcaneTattoos.spellcasters.some((sc) => sc.name === 'Arcane Tattoos (Innate)' && sc.tradition === 'arcane' && sc.spells.some((s) => s.name === 'Shield')));

  const surkiSpell = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Surki',
    heritageName: 'Lantern Surki',
    selectedFeats: ['Sequestered Spell'],
    ancestryMagicChoices: { 'Sequestered Spell': 'Guidance (divine)' },
    attachCompanion: false,
  });
  assert.ok(surkiSpell.spellcasters.some((sc) => sc.name === 'Sequestered Spell (Innate)' && sc.tradition === 'divine' && sc.spells.some((s) => s.name === 'Guidance')));

  const elementalWrath = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Ranger', 1),
    ancestryName: 'Elf',
    heritageName: 'Whisper Elf',
    selectedFeats: ['Elemental Wrath'],
    versatileChoices: { elementalWrathDamage: 'fire' },
    attachCompanion: false,
  });
  const wrathCaster = elementalWrath.spellcasters.find((sc) => sc.name === 'Elemental Wrath (Innate)');
  assert.ok(wrathCaster && wrathCaster.tradition === 'primal');
  const wrathSpell = wrathCaster!.spells.find((s) => s.name === 'Acid Splash');
  assert.ok(wrathSpell && wrathSpell.damageType === 'fire' && wrathSpell.traits?.includes('fire') && !wrathSpell.traits?.includes('acid'));

  const alchHob = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Hobgoblin',
    heritageName: 'Elfbane Hobgoblin',
    selectedFeats: ['Alchemical Scholar'],
    attachCompanion: false,
  });
  assert.ok(alchHob.feats.some((f) => f.name === 'Alchemical Crafting'));

  // 2. Innate armor, speed, and senses
  const autoBase = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Automaton',
    heritageName: 'Hunter Automaton',
    armorId: 'unarmored',
    selectedFeats: [],
    attachCompanion: false,
  });
  const autoChassis1 = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Automaton',
    heritageName: 'Hunter Automaton',
    armorId: 'unarmored',
    selectedFeats: ['Reinforced Chassis'],
    attachCompanion: false,
  });
  assert.equal(autoChassis1.equipmentSourceIds?.['Reinforced Chassis'], 'equipment:U5IGgD7Z225OPnhK');
  const chassisDelta = (chassis: typeof autoChassis1, base: typeof autoBase) =>
    (chassis.ac - base.ac) + (base.attributes.dex - Math.min(base.attributes.dex, 1));
  assert.equal(chassisDelta(autoChassis1, autoBase), 3, 'Reinforced Chassis grants +3 item bonus at level 1');
  assert.equal(autoBase.equipmentSourceIds?.['Reinforced Chassis'], undefined);
  const autoBase5 = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 5),
    ancestryName: 'Automaton',
    heritageName: 'Hunter Automaton',
    armorId: 'unarmored',
    selectedFeats: [],
    attachCompanion: false,
  });
  const autoChassis5 = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 5),
    ancestryName: 'Automaton',
    heritageName: 'Hunter Automaton',
    armorId: 'unarmored',
    selectedFeats: ['Reinforced Chassis'],
    attachCompanion: false,
  });
  assert.equal(chassisDelta(autoChassis5, autoBase5), 4, 'Reinforced Chassis grants +4 item bonus at level 5');
  const autoBase10 = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 10),
    ancestryName: 'Automaton',
    heritageName: 'Hunter Automaton',
    armorId: 'unarmored',
    selectedFeats: [],
    attachCompanion: false,
  });
  const autoChassis10 = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 10),
    ancestryName: 'Automaton',
    heritageName: 'Hunter Automaton',
    armorId: 'unarmored',
    selectedFeats: ['Reinforced Chassis'],
    attachCompanion: false,
  });
  assert.equal(chassisDelta(autoChassis10, autoBase10), 5, 'Reinforced Chassis grants +5 item bonus at level 10');

  const kashrishiTough = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Kashrishi',
    heritageName: 'Lethoci',
    armorId: 'unarmored',
    selectedFeats: ['Tough Skin'],
    attachCompanion: false,
  });
  assert.equal(kashrishiTough.equipmentSourceIds?.['Tough Skin'], 'equipment:7cy9gLlKX2vNja0a');
  const kashrishiOther = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Kashrishi',
    heritageName: 'Athamasi',
    armorId: 'unarmored',
    selectedFeats: ['Tough Skin'],
    attachCompanion: false,
  });
  assert.equal(kashrishiOther.equipmentSourceIds?.['Tough Skin'], undefined);
  assert.ok(kashrishiTough.ac > kashrishiOther.ac);

  const hardshellSurki = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Surki',
    heritageName: 'Hardshell Surki',
    armorId: 'unarmored',
    selectedFeats: [],
    attachCompanion: false,
  });
  assert.equal(hardshellSurki.equipmentSourceIds?.['Hardshell Surki Carapace'], 'equipment:iwsNMFqLdORjkotL');

  const swimAnimalBase = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Awakened Animal',
    heritageName: 'Swimming Animal',
    selectedFeats: [],
    attachCompanion: false,
  });
  const swimAnimalLandLegs = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Awakened Animal',
    heritageName: 'Swimming Animal',
    selectedFeats: ['Land Legs'],
    attachCompanion: false,
  });
  assert.ok(swimAnimalLandLegs.speedFt >= 20 && swimAnimalLandLegs.speedFt >= swimAnimalBase.speedFt);

  const beastkinDark = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Elf',
    heritageName: 'Beastkin',
    selectedFeats: ['Animal Senses'],
    versatileChoices: { inherentAnimal: 'Wolf', animalSense: 'darkvision' },
    attachCompanion: false,
  });
  assert.equal(beastkinDark.vision, 'darkvision');
  const beastkinLowLight = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Human',
    heritageName: 'Beastkin',
    selectedFeats: ['Animal Senses'],
    versatileChoices: { inherentAnimal: 'Wolf', animalSense: 'low-light-vision' },
    attachCompanion: false,
  });
  assert.equal(beastkinLowLight.vision, 'low-light');
  const beastkinScent = makePc('bk-scent', 'Human', 'Beastkin', ['Animal Senses'], { versatileChoices: { animalSense: 'scent' } });
  assert.equal(ancestryScentRange(beastkinScent, { conditions: [] }), 30);

  const awakenedTremor = makePc('aw-tremor', 'Awakened Animal', 'Running Animal', ['Natural Senses'], { versatileChoices: { naturalSense: 'tremorsense' } });
  assert.equal(ancestryTremorsenseRange(awakenedTremor), 30);
  const awakenedEcho = makePc('aw-echo', 'Awakened Animal', 'Flying Animal', ['Natural Senses'], { versatileChoices: { naturalSense: 'echolocation' } });
  assert.equal(ancestryEcholocationRange(awakenedEcho), 10);

  // 3. Saves, recovery, and passives: Dualborn, Coral Symbiotes, Web Walker, Scavenger's Search, Bamboo and Silt Repose, Pyrophilic Recovery, Vigorous Health
  const suliSheet = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 6),
    ancestryName: 'Human',
    heritageName: 'Suli',
    selectedFeats: ['Dualborn'],
    versatileChoices: { dualbornElements: ['fire', 'water'] },
    attachCompanion: false,
  });
  const suliRes = blastResistance(suliSheet);
  assert.deepEqual(suliRes.find((r) => r.type === 'fire'), { type: 'fire', value: 3 });
  assert.deepEqual(suliRes.find((r) => r.type === 'water'), { type: 'water', value: 3 });
  assert.equal(suliRes.find((r) => r.type === 'air'), undefined);

  const coralAthamaru = makePc('coral-ath', 'Athamaru', 'Coral Athamaru', ['Coral Symbiotes']);
  const athBaseFort = resolveRolledEffectSave(coralAthamaru, 'fortitude', 10, 16, []).total;
  const athPoisonFort = resolveRolledEffectSave(coralAthamaru, 'fortitude', 10, 16, ['poison']).total;
  assert.equal(athPoisonFort, athBaseFort + 1);
  assert.equal(heritagePersistentRecoveryDC(coralAthamaru, 'poison'), 10);
  assert.equal(heritageAssistedPersistentRecoveryDC(coralAthamaru, 'poison'), 5);
  assert.equal(heritagePersistentRecoveryDC(coralAthamaru, 'fire'), 15);

  const tiles = openTiles();
  const webAnadi = makePc('web-anadi', 'Anadi', 'Spindly Anadi', ['Web Walker']);
  assert.equal(getEffectiveAC(webAnadi, null, [webAnadi], tiles, { effectTraits: ['web'] }).ac, getEffectiveAC(webAnadi, null, [webAnadi], tiles).ac + 2);
  const webSave = resolveRolledEffectSave(webAnadi, 'reflex', 10, 17, ['web']);
  assert.equal(webSave.total, resolveRolledEffectSave(webAnadi, 'reflex', 10, 17, []).total + 2);
  assert.equal(webSave.degree, 'criticalSuccess');

  const tenguSearch = makePc('tengu-search', 'Tengu', 'Skyborn Tengu', ["Scavenger's Search"]);
  const baseSeek = resolveCombatPerceptionCheck(tenguSearch, { action: 'seek', seekTarget: { distanceFt: 20, state: 'hidden' } }).total;
  assert.equal(resolveCombatPerceptionCheck(tenguSearch, { action: 'seek', findingTrap: true, seekTarget: { distanceFt: 20, state: 'hidden' } }).total, baseSeek + 2);
  assert.equal(resolveCombatPerceptionCheck(tenguSearch, { action: 'seek', findingSecretDoor: true, seekTarget: { distanceFt: 30, state: 'hidden' } }).total, baseSeek + 2);
  assert.equal(resolveCombatPerceptionCheck(tenguSearch, { action: 'seek', findingTrap: true, seekTarget: { distanceFt: 35, state: 'hidden' } }).total, baseSeek);

  const yaksha = makePc('yaksha-repose', 'Yaksha', 'Weeping Yaksha', ['Bamboo and Silt Repose']);
  assert.equal(ignoresAncestryTerrain(yaksha, { x: 0, y: 0, terrain: 'difficult', ancestryTerrainCause: 'foliage' }), true);
  assert.equal(ignoresAncestryTerrain(yaksha, { x: 0, y: 0, terrain: 'difficult', ancestryTerrainCause: 'bog' }), true);
  assert.equal(ignoresAncestryTerrain(yaksha, { x: 0, y: 0, terrain: 'difficult', ancestryTerrainCause: 'stone' }), false);

  const pyroLeshy = makePc('pyro-leshy', 'Leshy', 'Leaf Leshy', ['Pyrophilic Recovery'], { level: 6, currentHp: 30, maxHp: 30 });
  const afterFire = applyCombatDamage([pyroLeshy], { targetId: pyroLeshy.id, rawDamage: 10, damageType: 'fire', isCrit: false }, pyroLeshy.id, () => 10);
  const burnedLeshy = afterFire.state.find((c) => c.id === pyroLeshy.id)!;
  assert.equal(burnedLeshy.currentHp, 20);
  assert.equal(burnedLeshy.conditions.find((c) => c.name === 'Pyrophilic Recovery')?.value, 3);
  const nextTurn = settleTurnBoundary([burnedLeshy], burnedLeshy.id, 2, new Set([burnedLeshy.id]), {});
  const healedLeshy = nextTurn.state.find((c) => c.id === pyroLeshy.id)!;
  assert.equal(healedLeshy.currentHp, 23);
  assert.equal(healedLeshy.conditions.some((c) => c.name === 'Pyrophilic Recovery'), false);

  const vigHob = makePc('vig-hob', 'Hobgoblin', 'Elfbane Hobgoblin', ['Vigorous Health']);
  const avoidedDrained = applyCombatConditionGrants(vigHob, [{ name: 'Drained', value: 1 }], undefined, undefined, false, undefined, () => 17);
  assert.equal(avoidedDrained.conditions.some((c) => c.name === 'Drained'), false);
  const failedDrained = applyCombatConditionGrants(vigHob, [{ name: 'Drained', value: 1 }], undefined, undefined, false, undefined, () => 16);
  assert.equal(failedDrained.conditions.some((c) => c.name === 'Drained'), true);

  // 4. Combat actions: Leech-Clip, Invigorating Melody, Plane-Stepping Dash
  const flail = makeWeapon({ id: 'flail', name: 'Flail', group: 'flail', attackBonus: 10, damageDice: 1, damageDie: 6, damageBonus: 3, damageType: 'bludgeoning' });
  const sword = makeWeapon({ id: 'sword', name: 'Longsword', group: 'sword', attackBonus: 10, damageDice: 1, damageDie: 8, damageBonus: 3, damageType: 'slashing' });
  const hobClip = makePc('hob-clip', 'Hobgoblin', 'Elfbane Hobgoblin', ['Leech-Clip'], {
    x: 2,
    y: 2,
    weapons: [flail, sword],
    heldWeaponHands: { flail: 1 },
  });
  const clipTarget = makeEnemy('clip-foe', 3, 2, { ac: 16, speedFt: 25 });
  // Reject non-flail weapon
  const clipBadWpn = dispatchCombatAction(initialCombatantSnapshot([hobClip, clipTarget]), leechClipRequest('lc-bad', hobClip.id, clipTarget.id, 'sword'), 0, geometryFor(tiles, hobClip.id, false), seqRandom([d20Roll(12), dRoll(6, 4)]));
  assert.equal(clipBadWpn.route.route === 'resolver' && clipBadWpn.route.result.status, 'rejected');
  // Normal hit: -10 ft land Speed penalty
  const clipHit = dispatchCombatAction(initialCombatantSnapshot([hobClip, clipTarget]), leechClipRequest('lc-hit', hobClip.id, clipTarget.id, 'flail'), 0, geometryFor(tiles, hobClip.id, false), seqRandom([d20Roll(10), dRoll(6, 4)]));
  assert.equal(clipHit.route.route === 'resolver' && clipHit.route.result.status, 'completed');
  const clippedFoe = clipHit.snapshot.state.find((c) => c.id === clipTarget.id)!;
  assert.equal(clippedFoe.conditions.find((c) => c.name === 'Leech-Clip')?.value, 10);
  assert.equal(movementAllowanceFt(clippedFoe, clipHit.snapshot.state, 'stride'), 15);
  assert.equal(clipHit.snapshot.state.find((c) => c.id === hobClip.id)?.actionsRemaining, 1);
  // Critical hit: -15 ft land Speed penalty
  const clipCrit = dispatchCombatAction(initialCombatantSnapshot([hobClip, clipTarget]), leechClipRequest('lc-crit', hobClip.id, clipTarget.id, 'flail'), 0, geometryFor(tiles, hobClip.id, false), seqRandom([d20Roll(20), dRoll(6, 4)]));
  assert.equal(clipCrit.snapshot.state.find((c) => c.id === clipTarget.id)?.conditions.find((c) => c.name === 'Leech-Clip')?.value, 15);
  assert.equal(movementAllowanceFt(clipCrit.snapshot.state.find((c) => c.id === clipTarget.id)!, clipCrit.snapshot.state, 'stride'), 10);

  // Invigorating Melody: +5 ft status Speed to self & allies within 60 ft, excludes enemies & untrained Performance, 1/encounter
  const faun = makePc('faun-mel', 'Faun', 'Fey-Touched Faun', ['Invigorating Melody'], { x: 2, y: 2, speedFt: 25, skillRanks: { performance: 2 } });
  const nearAlly = makePc('ally-near', 'Human', 'Skilled Human', [], { x: 6, y: 2, speedFt: 25 });
  const farAlly = makePc('ally-far', 'Human', 'Skilled Human', [], { x: 20, y: 2, speedFt: 25 });
  const foeNear = makeEnemy('foe-mel', 3, 2, { speedFt: 25 });
  const melSnap = initialCombatantSnapshot([faun, nearAlly, farAlly, foeNear]);
  const melRes = dispatchCombatAction(melSnap, invigoratingMelodyRequest('im-1', faun.id), melSnap.revision, geometryFor(tiles, faun.id), seqRandom([]));
  assert.equal(melRes.route.route === 'resolver' && melRes.route.result.status, 'completed');
  const faunAfter = melRes.snapshot.state.find((c) => c.id === faun.id)!;
  const nearAfter = melRes.snapshot.state.find((c) => c.id === nearAlly.id)!;
  const farAfter = melRes.snapshot.state.find((c) => c.id === farAlly.id)!;
  const foeAfter = melRes.snapshot.state.find((c) => c.id === foeNear.id)!;
  assert.equal(movementAllowanceFt(faunAfter, melRes.snapshot.state, 'stride'), 30);
  assert.equal(movementAllowanceFt(nearAfter, melRes.snapshot.state, 'stride'), 30);
  assert.equal(movementAllowanceFt(farAfter, melRes.snapshot.state, 'stride'), 25);
  assert.equal(movementAllowanceFt(foeAfter, melRes.snapshot.state, 'stride'), 25);
  // Second use in same encounter rejected
  const melSecond = dispatchCombatAction(melRes.snapshot, invigoratingMelodyRequest('im-2', faun.id), melRes.snapshot.revision, geometryFor(tiles, faun.id), seqRandom([]));
  assert.equal(melSecond.route.route === 'resolver' && melSecond.route.result.status, 'rejected');
  // Untrained Performance rejected
  const untrainedFaun: Combatant = { ...faun, skillRanks: { performance: 0 } };
  const melUntrained = dispatchCombatAction(initialCombatantSnapshot([untrainedFaun]), invigoratingMelodyRequest('im-untr', untrainedFaun.id), 0, geometryFor(tiles, untrainedFaun.id), seqRandom([]));
  assert.equal(melUntrained.route.route === 'resolver' && melUntrained.route.result.status, 'rejected');

  // Plane-Stepping Dash: Strides past Reactive Strike without triggering reaction, grants +5 ft Speed until start of next turn, 1/day
  const jotun = makePc('jotun-dash', 'Jotunborn', 'Weaver Jotunborn', ['Plane-Stepping Dash'], { x: 2, y: 2, speedFt: 25 });
  const reactiveGuard = makeEnemy('rs-guard', 3, 2, {
    feats: [classifyImportedFeat('Reactive Strike', 'Class', 1)],
    weapons: [makeWeapon({ id: 'rs-spear', name: 'Spear', attackBonus: 12, damageDice: 1, damageDie: 8, damageBonus: 4 })],
    heldWeaponHands: { 'rs-spear': 1 },
  });
  const dashSnap = initialCombatantSnapshot([jotun, reactiveGuard]);
  const dashRes = dispatchCombatAction(dashSnap, planeSteppingDashRequest('psd-1', jotun.id, 2, 6), dashSnap.revision, geometryFor(tiles, jotun.id), seqRandom([]));
  assert.equal(dashRes.route.route === 'resolver' && dashRes.route.result.status, 'completed', 'Plane-Stepping Dash does not provoke movement reactions');
  const jotunAfter = dashRes.snapshot.state.find((c) => c.id === jotun.id)!;
  assert.equal(jotunAfter.x, 2);
  assert.equal(jotunAfter.y, 6);
  assert.equal(movementAllowanceFt(jotunAfter, dashRes.snapshot.state, 'stride'), 30);
  assert.ok(jotunAfter.daily?.ancestryUses?.includes('Plane-Stepping Dash'));
  // Second use on same day rejected
  const dashSecond = dispatchCombatAction(dashRes.snapshot, planeSteppingDashRequest('psd-2', jotun.id, 2, 3), dashRes.snapshot.revision, geometryFor(tiles, jotun.id), seqRandom([]));
  assert.equal(dashSecond.route.route === 'resolver' && dashSecond.route.result.status, 'rejected');
}

// Level-1 ancestry batch 3: Halo, Kitsune/Nagaji Spell Familiarity, Explosive Savant,
// Gnome Polyglot, Benefactor's Resistance, Elemental Lore, Nephilim Lore,
// Wisdom from Another Life, Gildedsoul, Molten Wit, Quah Bond, Weight of Experience, Old Soul,
// Serpent's Tongue, Proximity Alert, Cynical, Elven Aloofness, Fiend Worshipper, Ambersoul,
// Winter Cat Senses, Ash-Piercing Gaze, Marsh Runner, 13 ancestry reactions, and
// Elemental Assault, Howling Aspect, Warped Reflection, Oni Form.
import { fixedAncestryWeaponTraining } from '../src/lib/ancestryWeaponFamiliarity';
import { resolveAncestrySkillChoices, ancestryFeatBonusGrants } from '../src/lib/ancestryFeatEffects';
import { multilingualAllowance } from '../src/lib/ancestryFeatSlots';
import {
  proximityAlertInitiativeModifiers,
  ancestryInitiativeModifiers,
  cynicalPerceptionDcModifiers,
  elvenAloofnessDemoralizeImmunitySeconds,
  elvenAloofnessCoerceDegree,
  fiendWorshipperBonusDamage,
  ancestryWeaponAttackModifiers,
  avengeInGloryDamageModifiers,
  elementalAssaultDamage,
  ignoresAncestryConcealmentCause,
} from '../src/lib/ancestryCombatPassives';
import {
  knowOneselfEligible,
  applyKnowOneself,
  allThisWillHappenAgainEligible,
  applyAllThisWillHappenAgain,
  letsTryThatAgainEligible,
  applyLetsTryThatAgain,
  ancestrySkillBoostReactions,
  applyAncestrySkillBoostReaction,
  reassuringPresenceEligible,
  applyReassuringPresence,
  avengeInGloryEligible,
  applyAvengeInGlory,
  savorTheHuntEligible,
  applySavorTheHunt,
  unexpectedShiftEligible,
  applyUnexpectedShift,
  collapseEligible,
  applyCollapse,
  polymorphicEscapeEligible,
  applyPolymorphicEscape,
  shadowBlendingEligible,
  applyShadowBlending,
  sprayInkEligible,
  applySprayInk,
  reflectiveDefenseEligible,
  applyReflectiveDefense,
} from '../src/lib/ancestryReactions';
import {
  elementalAssaultRequest,
  howlingAspectRequest,
  warpedReflectionRequest,
  oniFormRequest,
} from '../src/lib/rules/integration/basicCombatActions';
import { WARPED_REFLECTION_IMMUNITY } from '../src/lib/rules/integration/combatSourceImmunity';

{
  // 1. Innate magic, Explosive Savant, Gnome Polyglot, Benefactor's Resistance
  const haloNephilim = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Human',
    heritageName: 'Nephilim',
    selectedFeats: ['Halo'],
    attachCompanion: false,
  });
  assert.ok(haloNephilim.spellcasters.some((sc) => sc.name === 'Halo (Innate)' && sc.tradition === 'divine' && sc.spells.some((s) => s.name === 'Light')));

  const kitsuneMagic = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Kitsune',
    heritageName: 'Celestial Envoy Kitsune',
    selectedFeats: ['Kitsune Spell Familiarity'],
    ancestryMagicChoices: { 'Kitsune Spell Familiarity': 'Daze' },
    attachCompanion: false,
  });
  assert.ok(kitsuneMagic.spellcasters.some((sc) => sc.name === 'Kitsune Spell Familiarity (Innate)' && sc.tradition === 'divine' && sc.spells.some((s) => s.name === 'Daze')));

  const nagajiMagic = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Nagaji',
    heritageName: 'Hooded Nagaji',
    selectedFeats: ['Nagaji Spell Familiarity'],
    ancestryMagicChoices: { 'Nagaji Spell Familiarity': 'Detect Magic' },
    attachCompanion: false,
  });
  assert.ok(nagajiMagic.spellcasters.some((sc) => sc.name === 'Nagaji Spell Familiarity (Innate)' && sc.tradition === 'occult' && sc.spells.some((s) => s.name === 'Detect Magic')));

  const savantOwner = { level: 1, feats: [{ ...classifyImportedFeat('Explosive Savant', 'Ancestry', 1), slot: 'Ancestry Feat 1' }] };
  assert.equal(fixedAncestryWeaponTraining(savantOwner, { name: 'Clan Pistol', category: 'martial', group: 'firearm' }).category, 'simple');
  assert.equal(fixedAncestryWeaponTraining(savantOwner, { name: 'Longsword', category: 'martial', group: 'sword' }).category, 'martial');

  const polyglotFeat = { ...classifyImportedFeat('Gnome Polyglot', 'Ancestry', 1), slot: 'Ancestry Feat 1' };
  const multiFeat = { ...classifyImportedFeat('Multilingual', 'Skill', 2), slot: 'Skill Feat 2' };
  assert.equal(multilingualAllowance([polyglotFeat], 2, 1), 3);
  assert.equal(multilingualAllowance([polyglotFeat, multiFeat], 2, 2), 6);
  assert.equal(multilingualAllowance([multiFeat], 2, 2), 2);

  const dragonKobold = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 4),
    ancestryName: 'Kobold',
    heritageName: 'Dragonscaled Kobold',
    selectedFeats: ["Benefactor's Resistance"],
    versatileChoices: { benefactorDamage: 'fire' },
    attachCompanion: false,
  });
  assert.deepEqual(blastResistance(dragonKobold).find((r) => r.type === 'fire'), { type: 'fire', value: 2 });

  // 2. Skill, Lore, and bonus feat grants (Elemental Lore, Nephilim Lore, Gildedsoul, Molten Wit, Quah Bond, Weight of Experience, Wisdom from Another Life, Old Soul)
  const elemLore = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Human',
    heritageName: 'Naari',
    selectedFeats: ['Elemental Lore'],
    ancestrySkillChoices: { 'feats:RJClD7YYsAFutxNs': 'arcana' },
    attachCompanion: false,
  });
  assert.ok(elemLore.skills.survival.profRank >= 2 && elemLore.skills.arcana.profRank >= 2);
  assert.ok(elemLore.lores.some((l) => l.name === 'Plane of Fire Lore'));

  const nephLore = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Human',
    heritageName: 'Nephilim',
    selectedFeats: ['Nephilim Lore'],
    ancestrySkillChoices: { 'feats:sKDCoxMz2yKWLGRJ': 'diplomacy' },
    attachCompanion: false,
  });
  assert.ok(nephLore.skills.religion.profRank >= 2 && nephLore.skills.diplomacy.profRank >= 2);
  assert.ok(nephLore.feats.some((f) => f.name === 'Additional Lore' && f.extra === 'Planar Lore'));

  const gildedsoul = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Human',
    heritageName: 'Talos',
    selectedFeats: ['Gildedsoul'],
    ancestrySkillChoices: { 'feats:VeTrBvxupaS4uo1B': 'diplomacy' },
    attachCompanion: false,
  });
  assert.ok(gildedsoul.skills.diplomacy.profRank >= 2 && gildedsoul.feats.some((f) => f.name === 'Courtly Graces'));

  const moltenWit = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Human',
    heritageName: 'Naari',
    selectedFeats: ['Molten Wit'],
    ancestrySkillChoices: { 'feats:OqGNcUTqaZTp2YND': 'deception' },
    attachCompanion: false,
  });
  assert.ok(moltenWit.feats.some((f) => f.name === 'Charming Liar'));

  const quahBond = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Human',
    heritageName: 'Skilled Human',
    selectedFeats: ['Quah Bond'],
    ancestrySkillChoices: { 'feats:liqDAd5xk2b3xzeE': 'intimidation' },
    attachCompanion: false,
  });
  assert.ok(quahBond.feats.some((f) => f.name === 'Assurance' && f.extra === 'Intimidation'));

  const weightFeat = { ...classifyImportedFeat('Weight of Experience', 'Ancestry', 1), slot: 'Ancestry Feat 1' };
  const weightResolved = resolveAncestrySkillChoices('Human', 'Skilled Human', new Set(['athletics']), [weightFeat], {
    ancestrySkillChoices: { 'feats:rGU4nKAPCkC0lK4Z': 'medicine' },
  });
  assert.ok(weightResolved.locked.has('medicine'));
  assert.ok(weightResolved.chosenBonusFeats.some((f) => f.name === 'Assurance' && f.extra === 'Medicine'));

  const wisdomFeat = { ...classifyImportedFeat('Wisdom from Another Life', 'Ancestry', 1), slot: 'Ancestry Feat 1' };
  const wisdomResolved = resolveAncestrySkillChoices('Human', 'Skilled Human', new Set(['athletics']), [wisdomFeat], {
    ancestrySkillChoices: { 'feats:2HkagmqG9rsQfyfR': 'occultism' },
  });
  assert.ok(wisdomResolved.locked.has('occultism'));
  assert.ok(ancestryFeatBonusGrants([wisdomFeat]).some((f) => f.name === 'Additional Lore'));

  const oldSoul = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Human',
    heritageName: 'Dhampir',
    selectedFeats: ['Old Soul'],
    oldSoulSkillChoices: ['arcana', 'religion'],
    attachCompanion: false,
  });
  assert.ok(oldSoul.skills.arcana.profRank >= 2 && oldSoul.skills.religion.profRank >= 2);

  // 3. Combat passives & Strike modifiers
  const nagajiTongue = makePc('nagaji-tongue', 'Nagaji', 'Hooded Nagaji', ["Serpent's Tongue"]);
  assert.equal(ancestryScentRange(nagajiTongue, { conditions: [] }), 30);

  const androidAlert = makePc('and-alert', 'Android', 'Warrior Android', ['Proximity Alert']);
  assert.equal(proximityAlertInitiativeModifiers(androidAlert, 'perception')[0]?.value, 2);
  assert.equal(proximityAlertInitiativeModifiers(androidAlert, 'stealth').length, 0);
  assert.equal(ancestryInitiativeModifiers(androidAlert, 'perception')[0]?.value, 2);

  const cynicalAzarketi = makePc('cyn-az', 'Azarketi', 'River Azarketi', ['Cynical']);
  assert.equal(cynicalPerceptionDcModifiers(cynicalAzarketi, 'lie')[0]?.value, 1);
  assert.equal(cynicalPerceptionDcModifiers(cynicalAzarketi, 'impersonate')[0]?.value, 1);
  assert.equal(cynicalPerceptionDcModifiers(cynicalAzarketi, 'feint').length, 0);

  const aloofElf = makePc('aloof-elf', 'Elf', 'Whisper Elf', ['Elven Aloofness']);
  const humanFoe = makePc('hum-foe', 'Human', 'Skilled Human', []);
  const elfFoe = makePc('elf-foe', 'Elf', 'Seer Elf', []);
  assert.equal(elvenAloofnessDemoralizeImmunitySeconds(aloofElf, humanFoe), 86400);
  assert.equal(elvenAloofnessDemoralizeImmunitySeconds(aloofElf, elfFoe), 600);
  assert.equal(elvenAloofnessCoerceDegree(aloofElf, humanFoe, 'failure'), 'criticalFailure');
  assert.equal(elvenAloofnessCoerceDegree(aloofElf, elfFoe, 'failure'), 'failure');

  const fiendBugbear = makePc('fiend-bb', 'Bugbear', 'Hidden Bugbear', ['Fiend Worshipper']);
  const frightenedFoe = makeEnemy('fr-foe', 3, 2, { conditions: [{ name: 'Frightened', value: 1 }] });
  const calmFoe = makeEnemy('calm-foe', 3, 2);
  assert.deepEqual(fiendWorshipperBonusDamage(fiendBugbear, frightenedFoe), { amount: 1, type: 'mental', trait: 'unholy' });
  assert.equal(fiendWorshipperBonusDamage(fiendBugbear, calmFoe), undefined);
  const fiendPlan = planStrikeDamage(fiendBugbear, frightenedFoe, makeWeapon(), [fiendBugbear, frightenedFoe], 1, false, false, false, undefined, () => 4);
  assert.ok(fiendPlan.extraPackets.some((p) => p.type === 'mental' && p.amount === 1));

  const winterCat = makePc('win-cat', 'Catfolk', 'Winter Catfolk', ['Winter Cat Senses']);
  assert.equal(ignoresAncestryConcealmentCause(winterCat, 'snow'), true);
  assert.equal(ignoresAncestryConcealmentCause(winterCat, 'smoke'), false);
  const ashYaksha = makePc('ash-yak', 'Yaksha', 'Weeping Yaksha', ['Ash-Piercing Gaze']);
  assert.equal(ignoresAncestryConcealmentCause(ashYaksha, 'smoke'), true);
  assert.equal(ignoresAncestryConcealmentCause(ashYaksha, 'ice'), false);

  const marshLizard = makePc('marsh-liz', 'Lizardfolk', 'Wetlander Lizardfolk', ['Marsh Runner'], { alternateSpeeds: { swim: 15 } });
  assert.equal(ignoresAncestryTerrain(marshLizard, { x: 0, y: 0, terrain: 'difficult', ancestryTerrainCause: 'bog' }, 'step'), true);
  assert.equal(ignoresAncestryTerrain(marshLizard, { x: 0, y: 0, terrain: 'difficult', ancestryTerrainCause: 'bog' }, 'stride'), false);

  // Ambersoul: melee slashing Strike coats attacker's weapon in Ambersoul Sap (-1 circ attack penalty with that weapon)
  const tiles = openTiles();
  const amberPc = makePc('amber-pc', 'Human', 'Ardande', ['Ambersoul'], { x: 2, y: 2, ac: 14, currentHp: 30, maxHp: 30 });
  const slashEnemy = makeEnemy('amber-foe', 3, 2, {
    weapons: [makeWeapon({ id: 'foe-axe', name: 'Hatchet', attackBonus: 10, damageDice: 1, damageDie: 6, damageBonus: 3, damageType: 'slashing' })],
    heldWeaponHands: { 'foe-axe': 1 },
  });
  const amberSnap = initialCombatantSnapshot([amberPc, slashEnemy]);
  const amberRes = dispatchCombatAction(amberSnap, strikeRequest('amb-1', slashEnemy.id, amberPc.id, 'foe-axe'), amberSnap.revision, geometryFor(tiles, slashEnemy.id), seqRandom([d20Roll(12), dRoll(6, 4)]));
  assert.equal(amberRes.route.route === 'resolver' && amberRes.route.result.status, 'completed');
  const sappedAttacker = amberRes.snapshot.state.find((c) => c.id === slashEnemy.id)!;
  assert.ok(sappedAttacker.conditions.some((c) => c.name === 'Ambersoul Sap' && c.vsId === 'foe-axe'));
  assert.equal(ancestryWeaponAttackModifiers(sappedAttacker, 'foe-axe')[0]?.value, -1);
  assert.equal(ancestryWeaponAttackModifiers(sappedAttacker, 'other-wpn').length, 0);

  // 4. All 13 level-1 ancestry reactions
  const knowHuman = makePc('know-hum', 'Human', 'Skilled Human', ['Know Oneself']);
  assert.equal(knowOneselfEligible(knowHuman, 'criticalFailure', ['emotion']), true);
  assert.equal(knowOneselfEligible(knowHuman, 'failure', ['emotion']), false);
  const knowAfter = applyKnowOneself(knowHuman, 'criticalFailure', ['emotion']);
  assert.equal(knowAfter.degree, 'failure');
  assert.equal(knowAfter.actor.reactionAvailable, false);
  assert.equal(knowOneselfEligible({ ...knowAfter.actor, reactionAvailable: true }, 'criticalFailure', ['emotion']), false);

  const samsaran = makePc('sams-1', 'Samsaran', 'Mountaintop Samsaran', ['All This Will Happen Again']);
  assert.equal(allThisWillHappenAgainEligible(samsaran, 'will', 'failure', ['emotion']), true);
  assert.equal(allThisWillHappenAgainEligible(samsaran, 'fortitude', 'failure', ['emotion']), false);
  const samsAfter = applyAllThisWillHappenAgain(samsaran, 'will', 'failure', ['emotion']);
  assert.equal(samsAfter.modifier.value, 1);
  assert.equal(samsAfter.actor.reactionAvailable, false);

  const reincarnated = makePc('reinc-1', 'Human', 'Reincarnated', ["Let's Try That Again"]);
  assert.equal(letsTryThatAgainEligible(reincarnated, 'failure'), true);
  assert.equal(letsTryThatAgainEligible(reincarnated, 'criticalFailure'), false);
  const reincAfter = applyLetsTryThatAgain(reincarnated, 'failure');
  assert.ok(reincAfter.actor.daily?.ancestryUses?.includes("Let's Try That Again"));

  const naniteAndroid = makePc('nan-and', 'Android', 'Warrior Android', ['Nanite Surge']);
  assert.deepEqual(ancestrySkillBoostReactions(naniteAndroid, 2), ['Nanite Surge']);
  assert.deepEqual(ancestrySkillBoostReactions(naniteAndroid, 4), []);
  const nanRes = applyAncestrySkillBoostReaction(naniteAndroid, 'Nanite Surge', 1);
  assert.equal(nanRes.modifier.value, 2);
  assert.equal(nanRes.dimLightRadiusFt, 10);

  const commKash = makePc('comm-kash', 'Kashrishi', 'Lethoci', ['Community Knowledge']);
  assert.deepEqual(ancestrySkillBoostReactions(commKash, 1), ['Community Knowledge']);
  assert.equal(applyAncestrySkillBoostReaction(commKash, 'Community Knowledge', 1).modifier.value, 2);

  const anadi = makePc('anadi-r', 'Anadi', 'Spindly Anadi', ['Reassuring Presence']);
  const allyPc = makePc('ally-r', 'Human', 'Skilled Human', []);
  assert.equal(reassuringPresenceEligible(anadi, allyPc, 20, 2), true);
  assert.equal(reassuringPresenceEligible(anadi, allyPc, 35, 2), false);
  assert.equal(applyReassuringPresence(anadi, allyPc, 20, 2).reducedFrightenedValue, 1);

  const gloryDwarf = makePc('glory-dw', 'Dwarf', 'Rock Dwarf', ['Avenge in Glory'], { level: 3, tempHp: 0 });
  assert.equal(avengeInGloryEligible(gloryDwarf, allyPc, 25), true);
  const gloryAfter = applyAvengeInGlory(gloryDwarf, allyPc, 25);
  assert.equal(gloryAfter.tempHpGained, 3);
  assert.equal(gloryAfter.actor.tempHp, 3);
  assert.equal(ancestryWeaponAttackModifiers(gloryAfter.actor, 'w-main')[0]?.value, 1);
  assert.equal(avengeInGloryDamageModifiers(gloryAfter.actor)[0]?.value, 1);
  assert.equal(avengeInGloryDamageModifiers({ ...gloryAfter.actor, tempHp: 0 }).length, 0);

  const savorBb = makePc('savor-bb', 'Bugbear', 'Hidden Bugbear', ['Savor the Hunt'], { level: 3, tempHp: 0 });
  assert.equal(savorTheHuntEligible(savorBb, true), true);
  assert.equal(applySavorTheHunt(savorBb, true).tempHpGained, 2);

  const shiftGnome = makePc('shift-gn', 'Gnome', 'Fey-Touched Gnome', ['Unexpected Shift'], { level: 4 });
  assert.equal(unexpectedShiftEligible(shiftGnome, 10), true);
  const shiftHit = applyUnexpectedShift(shiftGnome, 10, 16);
  assert.equal(shiftHit.succeeded, true);
  assert.equal(shiftHit.resistanceAll, 4);
  assert.ok(shiftHit.actor.conditions.some((c) => c.name === 'Dazzled'));
  assert.equal(applyUnexpectedShift(shiftGnome, 10, 15).succeeded, false);

  const skel = makePc('skel-col', 'Skeleton', 'Compact Skeleton', ['Collapse']);
  assert.equal(collapseEligible(skel, true), true);
  assert.equal(collapseEligible(skel, false), false);
  const colAfter = applyCollapse(skel, true);
  assert.equal(colAfter.undoubleDamage, true);
  assert.ok(colAfter.actor.conditions.some((c) => c.name === 'Prone') && colAfter.actor.conditions.some((c) => c.name === 'Collapsed'));

  const yaoguai = makePc('yao-esc', 'Yaoguai', 'Born of Animal', ['Polymorphic Escape']);
  assert.equal(polymorphicEscapeEligible(yaoguai, 'Grabbed'), true);
  assert.equal(polymorphicEscapeEligible(yaoguai, 'Frightened'), false);
  assert.equal(applyPolymorphicEscape(yaoguai, 'Grabbed', 16).ignored, true);
  assert.equal(applyPolymorphicEscape(yaoguai, 'Grabbed', 12).ignored, false);

  const fetchling = makePc('fetch-sb', 'Fetchling', 'Bright Fetchling', ['Shadow Blending']);
  assert.equal(shadowBlendingEligible(fetchling, true), true);
  assert.equal(applyShadowBlending(fetchling, true, 5).flatCheckDc, 7);

  const merfolk = makePc('merf-ink', 'Merfolk', 'Cecaelia Merfolk', ['Spray Ink']);
  const inkFoe = makeEnemy('ink-foe', 3, 2);
  assert.equal(sprayInkEligible(merfolk, true), true);
  const inkRes = applySprayInk(merfolk, inkFoe, true);
  assert.ok(inkRes.attacker.conditions.some((c) => c.name === 'Dazzled' && c.note === 'Spray Ink'));

  const talos = makePc('talos-ref', 'Human', 'Talos', ['Reflective Defense']);
  assert.equal(reflectiveDefenseEligible(talos, 20, true, true), true);
  assert.equal(reflectiveDefenseEligible(talos, 35, true, true), false);
  const refFail = applyReflectiveDefense(talos, inkFoe, 20, true, true, 'failure');
  assert.equal(refFail.dazzled, true);
  assert.ok(refFail.attacker.conditions.some((c) => c.name === 'Dazzled'));
  assert.equal(applyReflectiveDefense(talos, inkFoe, 20, true, true, 'success').dazzled, false);

  // 5. All 4 active 1-action ancestry feats: Elemental Assault, Howling Aspect, Warped Reflection, Oni Form
  const suliActor = makePc('suli-ea', 'Human', 'Suli', ['Elemental Assault'], { x: 2, y: 2 });
  const eaSnap = initialCombatantSnapshot([suliActor]);
  const eaRes = dispatchCombatAction(eaSnap, elementalAssaultRequest('ea-1', suliActor.id, 'fire'), eaSnap.revision, geometryFor(tiles, suliActor.id), seqRandom([]));
  assert.equal(eaRes.route.route === 'resolver' && eaRes.route.result.status, 'completed');
  const suliActive = eaRes.snapshot.state.find((c) => c.id === suliActor.id)!;
  assert.deepEqual(elementalAssaultDamage(suliActive), { formula: '1d6', type: 'fire' });
  const eaStrikePlan = planStrikeDamage(suliActive, calmFoe, makeWeapon(), [suliActive, calmFoe], 1, false, false, false, undefined, () => 4);
  assert.ok(eaStrikePlan.extraPackets.some((p) => p.type === 'fire' && p.amount === 4));
  const eaSecond = dispatchCombatAction(eaRes.snapshot, elementalAssaultRequest('ea-2', suliActor.id, 'water'), eaRes.snapshot.revision, geometryFor(tiles, suliActor.id), seqRandom([]));
  assert.equal(eaSecond.route.route === 'resolver' && eaSecond.route.result.status, 'rejected');

  const yakshaActor = makePc('yak-ha', 'Yaksha', 'Weeping Yaksha', ['Howling Aspect'], { x: 2, y: 2, playerAttributes: { str: 3, dex: 2, con: 2, int: 0, wis: 1, cha: 0 } });
  const haSnap = initialCombatantSnapshot([yakshaActor]);
  const haRes = dispatchCombatAction(haSnap, howlingAspectRequest('ha-1', yakshaActor.id), haSnap.revision, geometryFor(tiles, yakshaActor.id), seqRandom([]));
  assert.equal(haRes.route.route === 'resolver' && haRes.route.result.status, 'completed');
  const yakshaAfter = haRes.snapshot.state.find((c) => c.id === yakshaActor.id)!;
  assert.ok(yakshaAfter.conditions.some((c) => c.name === 'Howling Aspect'));
  assert.ok(yakshaAfter.weapons.some((w) => w.id === 'howling-aspect-tusks' && w.damageDie === 6 && w.damageType === 'piercing'));
  assert.ok(yakshaAfter.weapons.some((w) => w.id === 'howling-aspect-flame-hair' && w.damageDie === 4 && w.damageType === 'fire' && w.traits.includes('agile')));
  const haSecond = dispatchCombatAction(haRes.snapshot, howlingAspectRequest('ha-2', yakshaActor.id), haRes.snapshot.revision, geometryFor(tiles, yakshaActor.id), seqRandom([]));
  assert.equal(haSecond.route.route === 'resolver' && haSecond.route.result.status, 'rejected');

  const reflActor = makePc('refl-wr', 'Human', 'Reflection', ['Warped Reflection'], { x: 2, y: 2, classDC: 18 });
  const wrTarget = makeEnemy('wr-foe', 4, 2, { saves: { fortitude: 4, reflex: 4, will: 3 } });
  const wrSnap = initialCombatantSnapshot([reflActor, wrTarget]);
  const wrRes = dispatchCombatAction(wrSnap, warpedReflectionRequest('wr-1', reflActor.id, wrTarget.id), wrSnap.revision, geometryFor(tiles, reflActor.id), seqRandom([d20Roll(2)]));
  assert.equal(wrRes.route.route === 'resolver' && wrRes.route.result.status, 'completed');
  const wrFoeAfter = wrRes.snapshot.state.find((c) => c.id === wrTarget.id)!;
  assert.equal(wrFoeAfter.conditions.find((c) => c.name === 'Frightened')?.value, 2);
  assert.equal(wrFoeAfter.conditions.find((c) => c.name === 'Stupefied')?.value, 1);
  assert.equal(sourceImmunityBlocks(wrFoeAfter, WARPED_REFLECTION_IMMUNITY, reflActor.id, { encounterId: encounter.id }), true);
  const wrSecond = dispatchCombatAction(wrRes.snapshot, warpedReflectionRequest('wr-2', reflActor.id, wrTarget.id), wrRes.snapshot.revision, geometryFor(tiles, reflActor.id), seqRandom([d20Roll(2)]));
  assert.equal(wrSecond.route.route === 'resolver' && wrSecond.route.result.status, 'rejected');

  const oniActor = makePc('oni-hs', 'Human', 'Hungerseed', ['Oni Form'], { x: 2, y: 2, size: 'Medium', speedFt: 25 });
  const oniSnap = initialCombatantSnapshot([oniActor]);
  const oniRes = dispatchCombatAction(oniSnap, oniFormRequest('oni-1', oniActor.id), oniSnap.revision, geometryFor(tiles, oniActor.id), seqRandom([]));
  assert.equal(oniRes.route.route === 'resolver' && oniRes.route.result.status, 'completed');
  const oniAfter = oniRes.snapshot.state.find((c) => c.id === oniActor.id)!;
  assert.equal(oniAfter.size, 'Large');
  assert.equal(oniAfter.speedFt, 25);
  assert.ok(oniAfter.conditions.some((c) => c.name === 'Oni Form'));
  assert.equal(oniAfter.conditions.find((c) => c.name === 'Clumsy')?.value, 1);
  const oniSecond = dispatchCombatAction(oniRes.snapshot, oniFormRequest('oni-2', oniActor.id), oniRes.snapshot.revision, geometryFor(tiles, oniActor.id), seqRandom([]));
  assert.equal(oniSecond.route.route === 'resolver' && oniSecond.route.result.status, 'rejected');
}

// Level-1 ancestry batch 4 (59 feats):
// - 8 familiar feats, Elver Pet, Friend of the Sea, Dongun Education, Hold Mark, Clan Pistol
// - 14 passives (Pack Rat, Improvisational Defender, Aeonbound, Internal Cohesion,
//   Unassuming Dedication, Know Your Own, Like a Roach, Swimmer's Guidance, Surface Skimmer,
//   Distracting Shadows, Vestigial Magicsense, Vibrant Display, Fisheye, Darklands Light)
// - 23 reactions/triggered free actions
// - 9 active combat actions (Radiant Circuitry, Crystal Luminescence, Emit Defensive Odor,
//   Sudden Terror, Terrifying Croak, Play Dead, Decompose/Moldersoul, Ask the Bones,
//   Dance of the Mousedeer)
import { ancestryFamiliarGrant } from '../src/lib/pf2eCompanions';
import { containerRule, containerCapacityIssue, ownsPackRat } from '../src/lib/inventoryContainers';
import { combatAncestrySocialModifiers } from '../src/lib/ancestrySocialPassives';
import {
  improvisationalDefenderApplies,
  treatWoundsCohesionUpgradeEligible,
  applyTreatWoundsCohesionUpgrade,
  ancestryDowntimeModifiers,
  ancestryRecallKnowledgeDegree,
  ancestrySubsistDc,
  swimmersGuidanceForAlly,
  surfaceSkimmerCoverModifiers,
  distractingShadowsCover,
  ancestryMagicsenseRange,
  ownsVibrantDisplay,
  fisheyeEligible,
  activateFisheye,
  ancestryNaturalLightRadii,
} from '../src/lib/ancestryCombatPassives';
import {
  keepThePartyGoingEligible,
  applyKeepThePartyGoing,
  empatheticPleaEligible,
  applyEmpatheticPlea,
  ancestryCastTempHpReactions,
  applyAncestryCastTempHpReaction,
  keepUpAppearancesEligible,
  applyKeepUpAppearances,
  squawkEligible,
  applySquawk,
  bounceBoostEligible,
  applyBounceBoost,
  huntersDefenseEligible,
  applyHuntersDefense,
  suddenMindfulnessEligible,
  applySuddenMindfulness,
  chanceDeathEligible,
  applyChanceDeath,
  deliberateDeathEligible,
  applyDeliberateDeath,
  willingDeathEligible,
  applyWillingDeath,
  unwaveringResilienceEligible,
  applyUnwaveringResilience,
  findFaultEligible,
  applyFindFault,
  emptyVesselEligible,
  applyEmptyVessel,
  mirrorTrickeryEligible,
  applyMirrorTrickery,
  vaporBlendingEligible,
  applyVaporBlending,
  saltWoundEligible,
  applySaltWound,
  razzleDazzleEligible,
  applyRazzleDazzle,
  courteousComebackEligible,
  caretakersRestorationEligible,
  applyCaretakersRestoration,
  theoreticalAcumenEligible,
  applyTheoreticalAcumen,
} from '../src/lib/ancestryReactions';
import {
  radiantCircuitryRequest,
  crystalLuminescenceRequest,
  emitDefensiveOdorRequest,
  suddenTerrorRequest,
  terrifyingCroakRequest,
  playDeadRequest,
  decomposeRequest,
  askTheBonesRequest,
  danceOfTheMousedeerRequest,
} from '../src/lib/rules/integration/basicCombatActions';
import {
  SUDDEN_TERROR_IMMUNITY,
  DANCE_OF_THE_MOUSEDEER_IMMUNITY,
} from '../src/lib/rules/integration/combatSourceImmunity';

{
  // 1. Familiar, Pet, Lore, Hold Mark, and Clan Pistol grants (13 feats)
  const familiarCases: Array<[string, string, string]> = [
    ['Gnome', 'Fey-Touched Gnome', 'Animal Accomplice'],
    ['Kholo', 'Great Kholo', 'Hyena Familiar'],
    ['Kitsune', 'Celestial Envoy Kitsune', 'Star Orb'],
    ['Lizardfolk', 'Bakuwa Lizardfolk', "Crocodile's Twin"],
    ['Nymph', 'Dryad Nymph', 'Bonded Companion'],
    ['Poppet', 'Stuffed Poppet', 'Minuscule Mentee'],
    ['Ratfolk', 'Sewer Rat', 'Rat Familiar'],
    ['Sprite', 'Draxie', 'Corgi Mount'],
  ];
  for (const [ancestryName, heritageName, featName] of familiarCases) {
    const sheet = buildCharacterSheetFromDraft({
      ...createRecommendedDraft('Fighter', 1),
      ancestryName,
      heritageName,
      selectedFeats: [featName],
      attachCompanion: true,
    });
    assert.ok(ancestryFamiliarGrant(sheet.ancestry, sheet.heritage, sheet.level, sheet.feats), `${featName} should resolve familiar grant`);
    assert.ok(sheet.companions?.some((c) => c.kind === 'familiar'), `${featName} should attach familiar companion`);
    if (featName === 'Corgi Mount') {
      const corgi = sheet.companions!.find((c) => c.kind === 'familiar')!;
      assert.equal(corgi.size, 'Small');
      assert.equal(corgi.isMount, true);
    }
    if (featName === 'Star Orb') {
      const orb = sheet.companions!.find((c) => c.kind === 'familiar')!;
      assert.equal(orb.speedFt, 0);
    }
  }

  for (const [ancestryName, heritageName, featName] of [
    ['Athamaru', 'Coral Athamaru', 'Elver Pet'],
    ['Elf', 'Whisper Elf', 'Friend of the Sea'],
  ] as const) {
    const sheet = buildCharacterSheetFromDraft({
      ...createRecommendedDraft('Fighter', 1),
      ancestryName,
      heritageName,
      selectedFeats: [featName],
      attachCompanion: false,
    });
    assert.ok(sheet.feats.some((f) => f.name === 'Pet'), `${featName} should grant Pet`);
  }

  const dongunDwarf = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 7),
    ancestryName: 'Dwarf',
    heritageName: 'Rock Dwarf',
    selectedFeats: ['Dongun Education'],
    versatileChoices: { dongunLores: ['Engineering Lore', 'Firearm Lore'] },
    attachCompanion: false,
  });
  const engLore = dongunDwarf.lores.find((l) => l.name === 'Engineering Lore');
  const armLore = dongunDwarf.lores.find((l) => l.name === 'Firearm Lore');
  assert.equal(engLore?.profRank, 6, 'Dongun Education auto-scales chosen lores to Master at level 7');
  assert.equal(armLore?.profRank, 6);

  const holdMarkOrc = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Orc',
    heritageName: 'Badlands Orc',
    selectedFeats: ['Hold Mark'],
    versatileChoices: { holdMark: 'burning-sun' },
    attachCompanion: false,
  });
  assert.ok(holdMarkOrc.skills.diplomacy.profRank >= 2, 'Hold Mark (Burning Sun) trains Diplomacy');
  const holdOrcPc = makePc('hm-orc', 'Orc', 'Badlands Orc', ['Hold Mark'], { versatileChoices: { holdMark: 'burning-sun' } });
  const arcaneSave = resolveRolledEffectSave(holdOrcPc, 'will', 10, 16, ['arcane']).total;
  const divineSave = resolveRolledEffectSave(holdOrcPc, 'will', 10, 16, ['divine']).total;
  assert.equal(arcaneSave, divineSave + 1, 'Hold Mark grants +1 status bonus to saves vs chosen tradition');

  const clanPistolDwarf = makePc('cp-dwarf', 'Dwarf', 'Rock Dwarf', ['Clan Pistol']);
  assert.equal(fixedAncestryWeaponTraining({...clanPistolDwarf,feats:clanPistolDwarf.feats??[]},  { name: 'Clan Pistol', category: 'martial', group: 'firearm' }).rankFloor, 2);
  const cpSocial = combatAncestrySocialModifiers(clanPistolDwarf, 'diplomacy', 'make-impression', ['alkenstar']);
  assert.equal(cpSocial[0]?.value, 1);
  assert.equal(combatAncestrySocialModifiers(clanPistolDwarf, 'diplomacy', 'make-impression', ['absalom']).length, 0);

  // 2. Combat, defense, exploration, and inventory passives (14 feats)
  const packRatPc = makePc('pr-rat', 'Ratfolk', 'Sewer Rat', ['Pack Rat']);
  assert.equal(ownsPackRat(packRatPc), true);
  const backpackItem = { id: 'bp', name: 'Backpack', category: 'container' as const, carryState: 'worn' as const, bulk: 0, quantity: 1, equipmentSourceId: 'equipment:3lgwjrFEsQVKzhh7' };
  const pouchItem = { id: 'sp', name: 'Spacious Pouch (Type I)', category: 'container' as const, carryState: 'worn' as const, bulk: 1, quantity: 1, equipmentSourceId: 'equipment:jaEEvuQ32GjAa8jy' };
  const heavyOre = { id: 'ore', name: 'Ore', category: 'adventuring' as const, carryState: 'stowed' as const, bulk: 5, quantity: 1, containerId: 'bp' };
  assert.equal(containerRule(backpackItem, true)?.capacity, 60);
  assert.equal(containerRule(backpackItem, false)?.capacity, 40);
  assert.equal(containerRule(pouchItem, true)?.capacity, 250, 'Pack Rat does not expand magical Spacious Pouch');
  assert.equal(containerCapacityIssue([backpackItem, heavyOre], 'bp', true), undefined);
  assert.ok(containerCapacityIssue([backpackItem, heavyOre], 'bp', false));

  const shoonyDef = makePc('sh-imp', 'Shoony', 'Thickcoat Shoony', ['Improvisational Defender']);
  assert.equal(improvisationalDefenderApplies(shoonyDef, makeWeapon({ traits: ['improvised'] })), true);
  assert.equal(improvisationalDefenderApplies(shoonyDef, makeWeapon({ traits: [] })), false);

  const aeonPc = makePc('aeon-n', 'Human', 'Nephilim', ['Aeonbound']);
  assert.equal(treatWoundsCohesionUpgradeEligible(aeonPc, 'failure'), true);
  const aeonUsed = applyTreatWoundsCohesionUpgrade(aeonPc, 'failure');
  assert.equal(aeonUsed.degree, 'success');
  assert.equal(treatWoundsCohesionUpgradeEligible(aeonUsed.actor, 'failure'), false);
  const cohPc = makePc('coh-n', 'Human', 'Nephilim', ['Internal Cohesion']);
  assert.equal(applyTreatWoundsCohesionUpgrade(cohPc, 'criticalFailure').degree, 'failure');

  const unassumingHalf = makePc('unass-h', 'Halfling', 'Gutsy Halfling', ['Unassuming Dedication']);
  assert.equal(ancestryDowntimeModifiers(unassumingHalf)[0]?.value, 1);

  const knowElf = makePc('know-e', 'Elf', 'Seer Elf', ['Know Your Own']);
  assert.equal(ancestryRecallKnowledgeDegree(knowElf, 'criticalFailure', ['elf']), 'failure');
  assert.equal(ancestryRecallKnowledgeDegree(knowElf, 'criticalFailure', ['undead']), 'criticalFailure');

  const roachPc = makePc('roach-r', 'Human', 'Reincarnated', ['Like a Roach']);
  assert.equal(ancestrySubsistDc(roachPc, 15), 13);

  const merfGuide = makePc('merf-g', 'Merfolk', 'Reef Merfolk', ["Swimmer's Guidance"]);
  const guideAlly = makePc('ally-g', 'Human', 'Skilled Human', []);
  assert.deepEqual(swimmersGuidanceForAlly(merfGuide, guideAlly, 25, true), { swimSpeedFt: 10, upgradeSwimCritFailure: true });
  assert.equal(swimmersGuidanceForAlly(merfGuide, guideAlly, 35, true), undefined);
  assert.equal(swimmersGuidanceForAlly(merfGuide, guideAlly, 25, false), undefined);

  const skimAz = makePc('skim-az', 'Azarketi', 'River Azarketi', ['Surface Skimmer']);
  assert.equal(surfaceSkimmerCoverModifiers(skimAz, true, true)[0]?.value, 2);
  assert.equal(surfaceSkimmerCoverModifiers(skimAz, true, false).length, 0);

  const shadowHalf = makePc('shad-h', 'Halfling', 'Gutsy Halfling', ['Distracting Shadows'], { size: 'Small' });
  assert.equal(distractingShadowsCover(shadowHalf, 'Medium'), true);
  assert.equal(distractingShadowsCover(shadowHalf, 'Small'), false);

  const surkiMagic = makePc('surk-m', 'Surki', 'Hardshell Surki', ['Vestigial Magicsense']);
  assert.equal(ancestryMagicsenseRange(surkiMagic), 30);

  const vibGnome = makePc('vib-g', 'Gnome', 'Fey-Touched Gnome', ['Vibrant Display']);
  assert.equal(ownsVibrantDisplay(vibGnome), true);

  const fishGnome = makePc('fish-g', 'Gnome', 'Fey-Touched Gnome', ['Fisheye']);
  assert.equal(fisheyeEligible(fishGnome), true);
  const fishActive = activateFisheye(fishGnome, 100);
  assert.equal(fisheyeEligible(fishActive), false);
  const fishSave = resolveRolledEffectSave(fishActive, 'fortitude', 10, 15, ['inhaled']);
  assert.equal(fishSave.total, resolveRolledEffectSave(fishGnome, 'fortitude', 10, 15, ['inhaled']).total + 1);
  assert.equal(fishSave.degree, 'criticalSuccess');

  const darkSprite = makePc('dark-sp', 'Sprite', 'Draxie', ['Darklands Light']);
  assert.deepEqual(ancestryNaturalLightRadii(darkSprite), { brightRadiusFt: 20, dimRadiusFt: 40 });

  // 3. Remaining 19 ancestry reactions + 4 triggered free actions (23 feats)
  const partyFaun = makePc('ktpg-f', 'Faun', 'Fey-Touched Faun', ['Keep the Party Going'], { level: 3 });
  assert.equal(keepThePartyGoingEligible(partyFaun, guideAlly, true), true);
  assert.equal(applyKeepThePartyGoing(partyFaun, guideAlly, 20, 'criticalSuccess').tempHpGained, 6);

  const pleaGnome = makePc('plea-g', 'Gnome', 'Fey-Touched Gnome', ['Empathetic Plea'], { skillRanks: { diplomacy: 4 } });
  const pleaFoe = makeEnemy('plea-foe', 3, 2, { currentHp: 15, maxHp: 20, saves: { fortitude: 4, reflex: 4, will: 3 }, traits: ['animal'] });
  assert.equal(empatheticPleaEligible(pleaGnome, pleaFoe, false, { encounterId: encounter.id }), true);
  assert.equal(empatheticPleaEligible(pleaGnome, pleaFoe, true, { encounterId: encounter.id }), false);
  const pleaSucc = applyEmpatheticPlea(pleaGnome, pleaFoe, 'success');
  assert.equal(pleaSucc.damagePenalty, 4);
  assert.equal(pleaSucc.defender.reactionAvailable, false);
  assert.equal(applyEmpatheticPlea(pleaGnome, pleaFoe, 'criticalSuccess').attackWasted, true);

  const lgmGnome = makePc('lgm-g', 'Gnome', 'Fey-Touched Gnome', ['Life-Giving Magic'], { level: 4 });
  assert.deepEqual(ancestryCastTempHpReactions(lgmGnome, { gnomeInnate: true }), ['Life-Giving Magic']);
  assert.equal(applyAncestryCastTempHpReaction(lgmGnome, 'Life-Giving Magic', { gnomeInnate: true }).tempHpGained, 2);

  const mendChangeling = makePc('mend-ch', 'Human', 'Changeling', ["Maiden's Mending"], { level: 4 });
  assert.deepEqual(ancestryCastTempHpReactions(mendChangeling, { nonCantripOccult: true }), ["Maiden's Mending"]);
  assert.equal(applyAncestryCastTempHpReaction(mendChangeling, "Maiden's Mending", { nonCantripOccult: true }).tempHpGained, 2);

  const appearHuman = makePc('app-h', 'Human', 'Skilled Human', ['Keep up Appearances']);
  assert.equal(keepUpAppearancesEligible(appearHuman, ['emotion']), true);
  assert.deepEqual(applyKeepUpAppearances(appearHuman, ['emotion'], 18, [{ id: 'obs-1', perception: 6 }, { id: 'obs-2', perception: 12 }]).trickedObserverIds, ['obs-1']);

  const squawkTengu = makePc('sq-t', 'Tengu', 'Skyborn Tengu', ['Squawk!']);
  assert.equal(squawkEligible(squawkTengu, 'diplomacy', 'criticalFailure', pleaFoe, { encounterId: encounter.id }), true);
  assert.equal(applySquawk(squawkTengu, 'diplomacy', 'criticalFailure', pleaFoe, { encounterId: encounter.id }).degree, 'failure');

  const bounceTrip = makePc('bnc-t', 'Tripkee', 'Windweb Tripkee', ['Bounce Boost'], { skillRanks: { athletics: 4 } });
  assert.equal(bounceBoostEligible(bounceTrip, guideAlly, 5, 'long-jump'), true);
  const bncRes = applyBounceBoost(bounceTrip, guideAlly, 5, 'long-jump');
  assert.equal(bncRes.modifier.value, 2);
  assert.equal(bncRes.extraDistanceFt, 5);

  const huntTrip = makePc('hunt-t', 'Tripkee', 'Windweb Tripkee', ["Hunter's Defense"], { skills: { nature: 8 } });
  assert.equal(huntersDefenseEligible(huntTrip, pleaFoe, true), true);
  assert.equal(applyHuntersDefense(huntTrip, pleaFoe, true).targetDc, 18);

  const mindVanara = makePc('mind-v', 'Vanara', 'Ragdyan Vanara', ['Sudden Mindfulness']);
  assert.equal(suddenMindfulnessEligible(mindVanara, 'success', ['Dazzled']), true);
  const mindRes = applySuddenMindfulness(mindVanara, 'success', ['Dazzled'], pleaFoe);
  assert.equal(mindRes.degree, 'criticalSuccess');
  assert.ok(mindRes.sourceCreature?.conditions.some((c) => c.name === 'Off-Guard' && c.vsId === mindVanara.id));

  const chanceDusk = makePc('ch-dw', 'Human', 'Duskwalker', ['Chance Death']);
  assert.equal(chanceDeathEligible(chanceDusk, true), true);
  assert.ok(applyChanceDeath(chanceDusk, true).actor.daily?.ancestryUses?.includes('Chance Death'));

  const delibDusk = makePc('dl-dw', 'Human', 'Duskwalker', ['Deliberate Death']);
  assert.equal(deliberateDeathEligible(delibDusk, true), true);
  assert.equal(applyDeliberateDeath(delibDusk, true).strikeAuthorized, true);

  const willDusk = makePc('wl-dw', 'Human', 'Duskwalker', ['Willing Death'], { level: 3 });
  const dyingAlly = makePc('ally-dy', 'Human', 'Skilled Human', [], { currentHp: 5, maxHp: 20, tempHp: 0 });
  assert.equal(willingDeathEligible(willDusk, dyingAlly, 20, 8), true);
  const willRes = applyWillingDeath(willDusk, dyingAlly, 20, 8);
  assert.equal(willRes.redirectedDamage, 4);
  assert.equal(willRes.remainingAllyDamage, 4);

  const unbowedPc = makePc('unb-a', 'Human', 'Ardande', ['Unbowed, Unbroken'], { level: 3 });
  assert.equal(unwaveringResilienceEligible(unbowedPc, ['poison']), true);
  const unbRes = applyUnwaveringResilience(unbowedPc, ['poison']);
  assert.equal(unbRes.modifier.value, 1);
  assert.equal(unbRes.critSuccessTempHp, 3);

  const faultPc = makePc('flt-n', 'Human', 'Nephilim', ['Faultspawn']);
  assert.equal(findFaultEligible(faultPc, ['divine'], true), true);
  assert.equal(applyFindFault(faultPc, ['divine'], true, true).modifier.value, 2);
  assert.equal(applyFindFault(faultPc, ['arcane'], true, false).modifier.value, 1);

  const clonePc = makePc('cln-r', 'Human', 'Reflection', ['Clone-Risen'], { level: 4 });
  assert.equal(emptyVesselEligible(clonePc, ['mental']), true);
  const clnRes = applyEmptyVessel(clonePc, ['mental']);
  assert.equal(clnRes.willModifier.value, 2);
  assert.equal(clnRes.mentalResistance, 4);

  const mirrorPc = makePc('mir-r', 'Human', 'Reflection', ['Mirror-Risen']);
  assert.equal(mirrorTrickeryEligible(mirrorPc, 'criticalSuccess'), true);
  assert.equal(applyMirrorTrickery(mirrorPc, 'criticalSuccess', 8).degree, 'success');
  assert.equal(applyMirrorTrickery(mirrorPc, 'success', 12).degree, 'success');

  const smokePc = makePc('smk-s', 'Human', 'Sylph', ['Smokesoul']);
  assert.equal(vaporBlendingEligible(smokePc, true), 'Smoke Blending');
  assert.equal(applyVaporBlending(smokePc, true, 5).flatCheckDc, 7);

  const mistPc = makePc('mst-u', 'Human', 'Undine', ['Mistsoul']);
  assert.equal(vaporBlendingEligible(mistPc, true), 'Mist Blending');
  assert.equal(applyVaporBlending(mistPc, true, 5).flatCheckDc, 7);

  const brinePc = makePc('brn-u', 'Human', 'Undine', ['Brinesoul'], { level: 3 });
  assert.equal(saltWoundEligible(brinePc, pleaFoe, true), true);
  const saltRes = applySaltWound(brinePc, pleaFoe, true, 'criticalFailure');
  assert.equal(saltRes.persistentAcidFormula, '2d6');
  assert.equal(saltRes.sickenedValue, 2);

  const razzGnome = makePc('razz-g', 'Gnome', 'Fey-Touched Gnome', ['Razzle-Dazzle']);
  assert.equal(razzleDazzleEligible(razzGnome, 'Dazzled'), true);
  assert.equal(applyRazzleDazzle(razzGnome, 'Dazzled', 1).durationRounds, 2);

  const comebackHuman = makePc('cmb-h', 'Human', 'Skilled Human', ['Courteous Comeback']);
  assert.equal(courteousComebackEligible(comebackHuman, 'diplomacy', 'criticalFailure', true), true);
  assert.equal(courteousComebackEligible(comebackHuman, 'diplomacy', 'criticalFailure', false), false);

  const careJotun = makePc('care-j', 'Jotunborn', 'Weaver Jotunborn', ["Caretaker's Restoration"]);
  assert.equal(caretakersRestorationEligible(careJotun, 8, 10), true);
  const careAfter = applyCaretakersRestoration(careJotun, 8, 10);
  assert.equal(careAfter.restoredHp, 11);
  assert.equal(caretakersRestorationEligible(careAfter.actor, 8, 10), false);

  const theoGnome = makePc('theo-g', 'Gnome', 'Fey-Touched Gnome', ['Theoretical Acumen']);
  assert.equal(theoreticalAcumenEligible(theoGnome, 'success'), true);
  const theoAfter = applyTheoreticalAcumen(theoGnome, 'success', 'enemy-1', 'arcana', 8);
  assert.ok(theoAfter.actor.conditions.some((c) => c.name === 'Theoretical Acumen' && c.vsId === 'enemy-1' && c.value === 8));
  assert.equal(theoreticalAcumenEligible(theoAfter.actor, 'success'), false);

  // 4. All 9 active ancestry combat actions through ActionResolver
  const tiles = openTiles();

  // Radiant Circuitry & Crystal Luminescence (shared light toggle)
  const androidLight = makePc('and-lit', 'Android', 'Warrior Android', ['Radiant Circuitry']);
  const litSnap = initialCombatantSnapshot([androidLight]);
  const litOn = dispatchCombatAction(litSnap, radiantCircuitryRequest('rc-1', androidLight.id), litSnap.revision, geometryFor(tiles, androidLight.id), seqRandom([]));
  assert.equal(litOn.route.route === 'resolver' && litOn.route.result.status, 'completed');
  assert.deepEqual(ancestryNaturalLightRadii(litOn.snapshot.state[0]), { brightRadiusFt: 20, dimRadiusFt: 40 });
  const litOff = dispatchCombatAction(litOn.snapshot, radiantCircuitryRequest('rc-2', androidLight.id), litOn.snapshot.revision, geometryFor(tiles, androidLight.id), seqRandom([]));
  assert.equal(litOff.route.route === 'resolver' && litOff.route.result.status, 'completed');
  assert.equal(ancestryNaturalLightRadii(litOff.snapshot.state[0]), undefined);

  const trogloshi = makePc('kash-lit', 'Kashrishi', 'Trogloshi', ['Crystal Luminescence']);
  const kashOn = dispatchCombatAction(initialCombatantSnapshot([trogloshi]), crystalLuminescenceRequest('cl-1', trogloshi.id), 0, geometryFor(tiles, trogloshi.id), seqRandom([]));
  assert.equal(kashOn.route.route === 'resolver' && kashOn.route.result.status, 'completed');
  assert.deepEqual(ancestryNaturalLightRadii(kashOn.snapshot.state[0]), { brightRadiusFt: 40, dimRadiusFt: 80 });

  // Emit Defensive Odor (1A, 1/day, adjacent poison basic Fort save)
  const athOdor = makePc('ath-odor', 'Athamaru', 'Coral Athamaru', ['Emit Defensive Odor'], { x: 2, y: 2, level: 3, classDC: 18 });
  const odorFoe = makeEnemy('odor-foe', 3, 2, { currentHp: 30, maxHp: 30, saves: { fortitude: 3, reflex: 4, will: 4 } });
  const odorRes = dispatchCombatAction(initialCombatantSnapshot([athOdor, odorFoe]), emitDefensiveOdorRequest('edo-1', athOdor.id, odorFoe.id), 0, geometryFor(tiles, athOdor.id), seqRandom([dRoll(6, 4), dRoll(6, 4), dRoll(6, 4), d20Roll(8)]));
  assert.equal(odorRes.route.route === 'resolver' && odorRes.route.result.status, 'completed');
  assert.equal(odorRes.snapshot.state.find((c) => c.id === odorFoe.id)!.currentHp, 18, '3d6 (12) poison on failed Fort save');
  const odorSecond = dispatchCombatAction(odorRes.snapshot, emitDefensiveOdorRequest('edo-2', athOdor.id, odorFoe.id), odorRes.snapshot.revision, geometryFor(tiles, athOdor.id), seqRandom([dRoll(6, 3), d20Roll(5)]));
  assert.equal(odorSecond.route.route === 'resolver' && odorSecond.route.result.status, 'rejected');

  // Sudden Terror (1A visual Demoralize, Hidden -> +2 circ & Frightened 2 on success, 24h immunity)
  const poppet = makePc('pop-st', 'Poppet', 'Stuffed Poppet', ['Sudden Terror'], {
    x: 2, y: 2, skills: { intimidation: 7 }, conditions: [{ name: 'Hidden', sourceId: 'hide' }],
  });
  const stFoe = makeEnemy('st-foe', 4, 2, { saves: { fortitude: 4, reflex: 4, will: 7 } }); // Will DC 17
  const stRes = dispatchCombatAction(initialCombatantSnapshot([poppet, stFoe]), suddenTerrorRequest('st-1', poppet.id, stFoe.id), 0, geometryFor(tiles, poppet.id), seqRandom([d20Roll(10)]));
  assert.equal(stRes.route.route === 'resolver' && stRes.route.result.status, 'completed');
  const stFoeAfter = stRes.snapshot.state.find((c) => c.id === stFoe.id)!;
  assert.equal(stFoeAfter.conditions.find((c) => c.name === 'Frightened')?.value, 2, 'Hidden Sudden Terror success applies Frightened 2');
  assert.equal(sourceImmunityBlocks(stFoeAfter, SUDDEN_TERROR_IMMUNITY, poppet.id, { encounterId: encounter.id }), true);
  const stSecond = dispatchCombatAction(stRes.snapshot, suddenTerrorRequest('st-2', poppet.id, stFoe.id), stRes.snapshot.revision, geometryFor(tiles, poppet.id), seqRandom([d20Roll(15)]));
  assert.equal(stSecond.route.route === 'resolver' && stSecond.route.result.status, 'rejected');

  // Terrifying Croak (1A auditory Demoralize, Frightened cannot drop below 1 for 1 round)
  const tripkee = makePc('trip-tc', 'Tripkee', 'Windweb Tripkee', ['Terrifying Croak'], { x: 2, y: 2, skills: { intimidation: 8 } });
  const tcFoe = makeEnemy('tc-foe', 4, 2, { saves: { fortitude: 4, reflex: 4, will: 6 } }); // Will DC 16
  const tcRes = dispatchCombatAction(initialCombatantSnapshot([tripkee, tcFoe]), terrifyingCroakRequest('tc-1', tripkee.id, tcFoe.id), 0, geometryFor(tiles, tripkee.id), seqRandom([d20Roll(10)]));
  assert.equal(tcRes.route.route === 'resolver' && tcRes.route.result.status, 'completed');
  const tcFoeAfter = tcRes.snapshot.state.find((c) => c.id === tcFoe.id)!;
  assert.equal(tcFoeAfter.conditions.find((c) => c.name === 'Frightened')?.value, 1);
  assert.ok(tcFoeAfter.conditions.some((c) => c.name === 'Terrifying Croak'));
  const tcEndTurn = settleTurnBoundary(tcRes.snapshot.state, tcFoe.id, 1, new Set([tcFoe.id]), {});
  assert.equal(tcEndTurn.state.find((c) => c.id === tcFoe.id)!.conditions.find((c) => c.name === 'Frightened')?.value, 1, 'Terrifying Croak prevents Frightened from reducing below 1');

  // Play Dead (1A -> Prone + Playing Dead with Deception DC)
  const skelDead = makePc('sk-pd', 'Skeleton', 'Compact Skeleton', ['Play Dead'], { skills: { deception: 6 } });
  const pdRes = dispatchCombatAction(initialCombatantSnapshot([skelDead]), playDeadRequest('pd-1', skelDead.id), 0, geometryFor(tiles, skelDead.id), seqRandom([]));
  assert.equal(pdRes.route.route === 'resolver' && pdRes.route.result.status, 'completed');
  assert.ok(pdRes.snapshot.state[0].conditions.some((c) => c.name === 'Prone'));
  assert.equal(pdRes.snapshot.state[0].conditions.find((c) => c.name === 'Playing Dead')?.value, 16);

  // Decompose (Moldersoul 2A, 1/day, 5-ft emanation 1d6 void vs plant/wood only)
  const ardande = makePc('ard-dec', 'Human', 'Ardande', ['Moldersoul'], { x: 2, y: 2, classDC: 18 });
  const plantFoe = makeEnemy('pl-foe', 3, 2, { currentHp: 20, maxHp: 20, traits: ['plant'], saves: { fortitude: 2, reflex: 4, will: 4 } });
  const stoneFoe = makeEnemy('st-golem', 2, 3, { currentHp: 20, maxHp: 20, traits: ['construct'], saves: { fortitude: 2, reflex: 4, will: 4 } });
  const decRes = dispatchCombatAction(initialCombatantSnapshot([ardande, plantFoe, stoneFoe]), decomposeRequest('dec-1', ardande.id), 0, geometryFor(tiles, ardande.id), seqRandom([dRoll(6, 5), d20Roll(8)]));
  assert.equal(decRes.route.route === 'resolver' && decRes.route.result.status, 'completed');
  assert.equal(decRes.snapshot.state.find((c) => c.id === plantFoe.id)!.currentHp, 15, 'Decompose damages adjacent plant creature');
  assert.equal(decRes.snapshot.state.find((c) => c.id === stoneFoe.id)!.currentHp, 20, 'Decompose ignores non-plant/non-wood creature');
  assert.equal(decRes.snapshot.state.find((c) => c.id === ardande.id)!.actionsRemaining, 1);

  // Ask the Bones (free action 0A, 1/day Recall Knowledge with optional +1 circ bonus)
  const kholoBones = makePc('kh-ab', 'Kholo', 'Great Kholo', ['Ask the Bones'], { skills: { religion: 7 } });
  const bonesRes = dispatchCombatAction(initialCombatantSnapshot([kholoBones, plantFoe]), askTheBonesRequest('ab-1', kholoBones.id, plantFoe.id, true), 0, geometryFor(tiles, kholoBones.id), seqRandom([d20Roll(10)]));
  assert.equal(bonesRes.route.route === 'resolver' && bonesRes.route.result.status, 'completed');
  assert.equal(bonesRes.snapshot.state.find((c) => c.id === kholoBones.id)!.actionsRemaining, 3, 'Ask the Bones is a free action');
  assert.equal(bonesRes.route.route === 'resolver' && bonesRes.route.result.status === 'completed' && bonesRes.route.result.receipt.events.find((e) => e.type === 'check.degree')?.data.total, 18);
  const bonesSecond = dispatchCombatAction(bonesRes.snapshot, askTheBonesRequest('ab-2', kholoBones.id, plantFoe.id), bonesRes.snapshot.revision, geometryFor(tiles, kholoBones.id), seqRandom([d20Roll(10)]));
  assert.equal(bonesSecond.route.route === 'resolver' && bonesSecond.route.result.status, 'rejected');

  // Dance of the Mousedeer (1A Performance vs Perception DC, +2/+4 circ AC vs target, 24h immunity on crit fail)
  const wayang = makePc('way-dm', 'Wayang', 'Shadow of the Smith', ['Dance of the Mousedeer'], { x: 2, y: 2, ac: 16, skills: { performance: 8 }, skillRanks: { performance: 4 } });
  const dmFoeA = makeEnemy('dm-a', 4, 2, { perception: 6 }); // DC 16
  const dmFoeB = makeEnemy('dm-b', 4, 3, { perception: 16 }); // DC 26
  const dmRes = dispatchCombatAction(initialCombatantSnapshot([wayang, dmFoeA, dmFoeB]), danceOfTheMousedeerRequest('dm-1', wayang.id, [dmFoeA.id, dmFoeB.id]), 0, geometryFor(tiles, wayang.id), seqRandom([d20Roll(18)]));
  assert.equal(dmRes.route.route === 'resolver' && dmRes.route.result.status, 'completed');
  const wayangAfter = dmRes.snapshot.state.find((c) => c.id === wayang.id)!;
  assert.equal(getEffectiveAC(wayangAfter, dmFoeA, dmRes.snapshot.state, tiles).ac, 20, 'Crit success grants +4 circ AC vs that enemy');
  assert.equal(getEffectiveAC(wayangAfter, dmFoeB, dmRes.snapshot.state, tiles).ac, 18, 'Success grants +2 circ AC vs that enemy');
  assert.equal(getEffectiveAC(wayangAfter, dmFoeA, dmRes.snapshot.state, tiles, { area: true }).ac, 16, 'Illusory cover does not apply to area effects');

  const dmFailRes = dispatchCombatAction(initialCombatantSnapshot([wayang, dmFoeB]), danceOfTheMousedeerRequest('dm-2', wayang.id, [dmFoeB.id]), 0, geometryFor(tiles, wayang.id), seqRandom([d20Roll(1)]));
  assert.equal(dmFailRes.route.route === 'resolver' && dmFailRes.route.result.status, 'completed');
  assert.equal(sourceImmunityBlocks(dmFailRes.snapshot.state.find((c) => c.id === dmFoeB.id)!, DANCE_OF_THE_MOUSEDEER_IMMUNITY, wayang.id, { encounterId: encounter.id }), true);
}

// =========================================================================
// Batch 5: Final 48 non-DNI level-1 ancestry feats (100% non-DNI coverage)
// =========================================================================
{
  const {
    ancestryBodyStorageProfiles,
  } = await import('../src/lib/inventoryContainers');
  const {
    folksyPatterDecodeDc,
    charmedSleepImpersonateBonus,
  } = await import('../src/lib/ancestrySocialPassives');
  const {
    pheromonalMessageRangeFt,
    arcaneCommunicationTelepathyFt,
    catNapEligible,
    applyCatNap,
    ancestryRestBenefits,
    junkTinkerCrafting,
    ancestrySustenanceProfile,
    shapechangersIntuitionTriggers,
    automaticCoverTracks,
    snowMayBenefits,
    tanukiChangeShapeForms,
    vishkanyaEnvenomProfile,
    tupilaqCarverPerceptionBonus,
  } = await import('../src/lib/ancestryCombatPassives');
  const {
    PEARL_DRAGONET_BREATH_IMMUNITY,
  } = await import('../src/lib/rules/integration/combatSourceImmunity');
  const {
    dragonetBreathRequest,
    perfectDiveRequest,
    oneToedHopRequest,
    phantomVisageRequest,
    mortalShapeRequest,
    critterShapeRequest,
    quickShapeRequest,
    crawlingFormRequest,
    digQuicklyRequest,
    internalCompartmentStrikeRequest,
    bushwhackRequest,
    clansEdgeRequest,
    inventiveOffensiveRequest,
    scamperingSabotageRequest,
    saocAstrologyRequest,
    lightningTongueRequest,
    friendlyNudgeRequest,
    ancestralRecollectionRequest,
    resolveScamperingSabotageTrigger,
  } = await import('../src/lib/rules/integration/basicCombatActions');

  // 1. Builder, weapon, spell, and grant feats (11 feats)
  // Tooth and Claw (Awakened Animal)
  const tcSheet = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Awakened Animal',
    heritageName: 'Running Animal',
    selectedFeats: ['Tooth and Claw'],
    versatileChoices: { toothAndClaw: 'Claw' },
    attachCompanion: false,
  });
  assert.ok(tcSheet.weapons.some((w) => w.name === 'Claw' && w.traits.includes('agile') && w.traits.includes('finesse')));

  // Clan Lore (Dwarf)
  const clanLoreSheet = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Dwarf',
    heritageName: 'Rock Dwarf',
    selectedFeats: ['Clan Lore'],
    versatileChoices: { clanLore: 'molgrade' },
    attachCompanion: false,
  });
  assert.ok((clanLoreSheet.lores ?? []).some((l) => l.name === 'Smithing Lore'));

  // Free Heart (Elf)
  const freeHeartSheet = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Elf',
    heritageName: 'Whisper Elf',
    selectedFeats: ['Free Heart'],
    versatileChoices: { freeHeartBackground: 'Acolyte' },
    attachCompanion: false,
  });
  assert.equal(freeHeartSheet.skills.religion.profRank, 2, 'Free Heart grants chosen background skill');
  assert.ok((freeHeartSheet.lores ?? []).some((l) => l.name === 'Scribing Lore'));

  // Unconventional Weaponry (Human) & Samsaran Weapon Memory (Samsaran)
  const unconvSheet = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Wizard', 1),
    ancestryName: 'Human',
    heritageName: 'Skilled Human',
    selectedFeats: ['Unconventional Weaponry'],
    versatileChoices: { unconventionalWeapon: 'katana' },
    attachCompanion: false,
  });
  assert.ok(unconvSheet.feats.some((f) => f.name === 'Unconventional Weaponry'));
  const samsaranWepSheet = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Wizard', 1),
    ancestryName: 'Samsaran',
    heritageName: 'Mountaintop Samsaran',
    selectedFeats: ['Samsaran Weapon Memory'],
    versatileChoices: { samsaranWeapons: ['longsword', 'katana'] },
    attachCompanion: false,
  });
  assert.ok(samsaranWepSheet.feats.some((f) => f.name === 'Samsaran Weapon Memory'));

  // Adapted Cantrip (Human)
  const adaptedSheet = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Wizard', 1),
    ancestryName: 'Human',
    heritageName: 'Skilled Human',
    selectedFeats: ['Adapted Cantrip'],
    versatileChoices: { adaptedCantrip: { tradition: 'divine', spell: 'Guidance' } },
    attachCompanion: false,
  });
  assert.ok(adaptedSheet.spellcasters?.some((sc) => sc.spells.some((s) => s.name.toLowerCase() === 'guidance')), 'Adapted Cantrip adds chosen cantrip to caster repertoire');

  // Tupilaq Carver (Human, divine or primal caster)
  const tupilaqSheet = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Cleric', 1),
    ancestryName: 'Human',
    heritageName: 'Skilled Human',
    selectedFeats: ['Tupilaq Carver'],
    attachCompanion: false,
  });
  assert.ok(tupilaqSheet.spellcasters?.some((sc) => sc.spells.some((s) => s.name.toLowerCase() === 'summon construct')), 'Tupilaq Carver adds Summon Construct');
  const tupilaqPc = makePc('tup-1', 'Human', 'Skilled Human', ['Tupilaq Carver']);
  assert.equal(tupilaqCarverPerceptionBonus(tupilaqPc, true)[0]?.value, 4);
  assert.equal(tupilaqCarverPerceptionBonus(tupilaqPc, false).length, 0);

  // Ancestral Linguistics (Elf)
  const lingSheet = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Elf',
    heritageName: 'Whisper Elf',
    selectedFeats: ['Ancestral Linguistics'],
    versatileChoices: { ancestralLinguisticsLanguage: 'Draconic' },
    attachCompanion: false,
  });
  assert.ok(lingSheet.languages?.includes('Draconic'));

  // Consult the Stars (Lizardfolk)
  const starsSheet = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Lizardfolk',
    heritageName: 'Cliffscale Lizardfolk',
    selectedFeats: ['Consult the Stars'],
    versatileChoices: { consultTheStarsSkill: 'occultism' },
    attachCompanion: false,
  });
  assert.equal(starsSheet.skills.occultism.profRank, 2);

  // Natural Mutagen (Yaoguai)
  const mutagenSheet = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Yaoguai',
    heritageName: 'Born of Animal',
    selectedFeats: ['Natural Mutagen'],
    versatileChoices: { naturalMutagen: 'juggernaut' },
    attachCompanion: false,
  });
  assert.ok((mutagenSheet.consumables ?? []).some((i) => i.name.toLowerCase().includes('juggernaut mutagen')));

  // Inherit the Dreaming Heirloom (Wayang) - Guidance innate cantrip + chosen pusaka Lores
  const wayangSheet = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Fighter', 1),
    ancestryName: 'Wayang',
    heritageName: 'Shadow of the Smith',
    selectedFeats: ['Inherit the Dreaming Heirloom'],
    versatileChoices: { dreamingHeirloomLores: ['Smithing Lore', 'Shadow Plane Lore'] },
    attachCompanion: false,
  });
  assert.ok(wayangSheet.spellcasters?.some((sc) => sc.spells.some((s) => s.name.toLowerCase() === 'guidance')));
  assert.deepEqual(wayangSheet.versatileChoices?.dreamingHeirloomLores, ['Smithing Lore', 'Shadow Plane Lore']);

  // 2. Storage, rest, survival, social, and venom passives (19 feats)
  // Body storage (Internal Compartment, Hoarder's Craw, Throat Pocket, Cheek Pouches)
  assert.equal(ancestryBodyStorageProfiles(makePc('and-ic', 'Android', 'Warrior Android', ['Internal Compartment']))[0]?.maxItems, 1);
  assert.equal(ancestryBodyStorageProfiles(makePc('kob-hc', 'Kobold', 'Dragonscaled Kobold', ["Hoarder's Craw"]))[0]?.maxCoins, 100);
  assert.equal(ancestryBodyStorageProfiles(makePc('nag-tp', 'Nagaji', 'Hooded Nagaji', ['Throat Pocket']))[0]?.maxItems, 4);
  assert.equal(ancestryBodyStorageProfiles(makePc('rat-cp', 'Ratfolk', 'Longsnout Ratfolk', ['Cheek Pouches']))[0]?.maxItems, 4);

  // Social passives: Folksy Patter (Halfling), Charmed Sleep (Sprite)
  const halflingPatter = makePc('hl-fp', 'Halfling', 'Hillock Halfling', ['Folksy Patter']);
  const halflingOwner = { ancestry: halflingPatter.playerAncestry!, heritage: halflingPatter.playerHeritage!, level: halflingPatter.level, feats: halflingPatter.feats! };
  assert.equal(folksyPatterDecodeDc(halflingOwner)?.dc, 20);
  assert.equal(folksyPatterDecodeDc(halflingOwner, { ancestry: 'Halfling', heritage: 'Wildwood Halfling' })?.dc, 15);
  assert.equal(folksyPatterDecodeDc(halflingOwner, halflingOwner)?.dc, 10);
  const spriteSleep = makePc('sp-cs', 'Sprite', 'Draxie', ['Charmed Sleep']);
  const spriteOwner = { ancestry: spriteSleep.playerAncestry!, heritage: spriteSleep.playerHeritage!, level: spriteSleep.level, feats: spriteSleep.feats! };
  assert.equal(charmedSleepImpersonateBonus(spriteOwner, true)?.statusBonus, 4);
  assert.equal(charmedSleepImpersonateBonus(spriteOwner, false), undefined);

  // Communication: Pheromonal Message, Arcane Communication
  const athPhero = makePc('ath-pm', 'Athamaru', 'Coral Athamaru', ['Pheromonal Message']);
  assert.equal(pheromonalMessageRangeFt(athPhero, false), 60);
  assert.equal(pheromonalMessageRangeFt(athPhero, true), 120);
  const autoArcane = makePc('au-ac', 'Automaton', 'Hunter Automaton', ['Arcane Communication']);
  assert.equal(arcaneCommunicationTelepathyFt(autoArcane, false), 0);
  assert.equal(arcaneCommunicationTelepathyFt(autoArcane, true), 10);

  // Rest & Crafting: Cat Nap, Forge-Day's Rest, Native Waters, Junk Tinker
  const catPc = makePc('cf-cn', 'Catfolk', 'Jungle Catfolk', ['Cat Nap'], { level: 3, tempHp: 0 });
  assert.equal(catNapEligible(catPc, 100), true);
  const napped = applyCatNap(catPc, 100);
  assert.equal(napped.tempHp, 3);
  assert.equal(catNapEligible(napped, 200, 100), false);
  assert.equal(catNapEligible(napped, 3800, 100), true);

  const forgeDwarf = makePc('dw-fd', 'Dwarf', 'Rock Dwarf', ["Forge-Day's Rest"]);
  assert.equal(ancestryRestBenefits(forgeDwarf, { restHours: 12 }).awakeHoursBeforeFatigued, 20);
  assert.equal(ancestryRestBenefits(forgeDwarf, { restHours: 8 }).fastRecovery, false);

  const nativeUndine = makePc('un-nw', 'Human', 'Undine', ['Native Waters'], { level: 4, versatileChoices: { nativeWaters: 'salt' } });
  const saltRest = ancestryRestBenefits(nativeUndine, { waterBodyType: 'salt' });
  assert.equal(saltRest.bonusHpRecovered, 4);
  assert.equal(saltRest.doomedFatiguedReduction, 2);
  assert.equal(ancestryRestBenefits(nativeUndine, { waterBodyType: 'fresh' }).bonusHpRecovered, 0);

  const goblinTinker = makePc('gb-jt', 'Goblin', 'Unbreakable Goblin', ['Junk Tinker']);
  assert.equal(junkTinkerCrafting(goblinTinker)?.level0PriceMultiplier, 0.25);

  // Sustenance & senses/stealth/snow: Mental Sustenance, Sunlit Vitality, Shapechanger's Intuition, Shadow of the Wilds, Snow May
  const kashSust = makePc('ks-ms', 'Kashrishi', 'Athamasi', ['Mental Sustenance']);
  assert.equal(ancestrySustenanceProfile(kashSust).extraBreathRounds, 5);
  const ardSun = makePc('ar-sv', 'Human', 'Ardande', ['Sunlit Vitality']);
  assert.equal(ancestrySustenanceProfile(ardSun).photosynthesisDaysWithoutSun, 7);
  const kitIntuit = makePc('kt-si', 'Kitsune', 'Earthly Wilds Kitsune', ["Shapechanger's Intuition"]);
  assert.equal(shapechangersIntuitionTriggers(kitIntuit, { transformed: true }, 10), true);
  assert.equal(shapechangersIntuitionTriggers(kitIntuit, { transformed: true }, 15), false);
  const leshyWilds = makePc('ls-sw', 'Leshy', 'Leaf Leshy', ['Shadow of the Wilds']);
  assert.equal(automaticCoverTracks(leshyWilds, { urban: false }), true);
  assert.equal(automaticCoverTracks(leshyWilds, { urban: true }), false);
  const snowChangeling = makePc('ch-sm', 'Human', 'Changeling', ['Snow May']);
  assert.equal(automaticCoverTracks(snowChangeling, { arcticIceOrSnow: true }), true);
  assert.equal(snowMayBenefits(snowChangeling)?.ignoreSnowDifficultTerrain, true);
  assert.equal(ignoresAncestryTerrain(snowChangeling, { x: 0, y: 0, terrain: 'difficult', ancestryTerrainCause: 'snow' }), true);

  // Tanuki forms & Vishkanya Lesser Enhance Venom
  const tanuki = makePc('tn-1', 'Tanuki', 'Virtuous Tanuki', ['Everyday Form', 'Teakettle Form']);
  const forms = tanukiChangeShapeForms(tanuki);
  assert.equal(forms.everydayHumanoid, true);
  assert.equal(forms.teakettleObject?.maxBulk, 1);
  const vishEnhanced = makePc('vk-1', 'Vishkanya', 'Scalekeeper Vishkanya', ['Lesser Enhance Venom']);
  assert.equal(vishkanyaEnvenomProfile(vishEnhanced)?.frequency, '1/hour');
  assert.equal(vishkanyaEnvenomProfile(vishEnhanced)?.stages[2]?.damage, '2d6');

  // 3. All 19 active combat actions through ActionResolver
  const tiles = openTiles();
  tiles.set('5,5', { x: 5, y: 5, terrain: 'water', elevation: 0, cover: 'none' } as GridTile);

  // Pearl Dragonet Breath: good luck and 1h immunity. Every other breath is a save activity, tested below.
  const pearlDrg = makePc('drg-p', 'Dragonet', 'Pearl Dragonet', ['Dragonet Breath'], { x: 2, y: 2, classDC: 18 });
  const allyPc = makePc('ally-1', 'Human', 'Skilled Human', [], { x: 3, y: 2, skills: { athletics: 5 } });
  const pRes = dispatchCombatAction(initialCombatantSnapshot([pearlDrg, allyPc]), dragonetBreathRequest('db-p', pearlDrg.id, [allyPc.id], { luckMode: 'good' }), 0, geometryFor(tiles, pearlDrg.id), seqRandom([dRoll(4, 1)]));
  assert.equal(pRes.route.route === 'resolver' && pRes.route.result.status, 'completed');
  const blessedAlly = pRes.snapshot.state.find((c) => c.id === allyPc.id)!;
  assert.equal(blessedAlly.conditions.find((c) => c.name === 'Dragonet Luck')?.value, 1);
  assert.equal(resolveCombatSkillCheck(blessedAlly, 'athletics').total, 6, 'Dragonet Luck adds +1 status bonus to skill checks');
  assert.equal(sourceImmunityBlocks(blessedAlly, PEARL_DRAGONET_BREATH_IMMUNITY, pearlDrg.id, { encounterId: encounter.id, nowSeconds: 0 }), true);

  // Perfect Dive (Azarketi) & One-Toed Hop (Tengu)
  const azarketi = makePc('az-pd', 'Azarketi', 'River Azarketi', ['Perfect Dive'], { x: 2, y: 2, zFt: 30 });
  const diveRes = dispatchCombatAction(initialCombatantSnapshot([azarketi]), perfectDiveRequest('pd-1', azarketi.id, 5, 5), 0, geometryFor(tiles, azarketi.id), seqRandom([]));
  assert.equal(diveRes.route.route === 'resolver' && diveRes.route.result.status, 'completed');
  assert.equal(diveRes.snapshot.state[0].x, 5);
  assert.equal(diveRes.snapshot.state[0].zFt, 0);
  const diveDry = dispatchCombatAction(initialCombatantSnapshot([azarketi]), perfectDiveRequest('pd-bad', azarketi.id, 3, 3), 0, geometryFor(tiles, azarketi.id), seqRandom([]));
  assert.equal(diveDry.route.route === 'resolver' && diveDry.route.result.status, 'rejected');

  const tengu = makePc('tg-hop', 'Tengu', 'Skyborn Tengu', ['One-Toed Hop'], { x: 2, y: 2 });
  const hopRes = dispatchCombatAction(initialCombatantSnapshot([tengu]), oneToedHopRequest('hop-1', tengu.id, 3, 2), 0, geometryFor(tiles, tengu.id), seqRandom([]));
  assert.equal(hopRes.route.route === 'resolver' && hopRes.route.result.status, 'completed');
  assert.equal(hopRes.snapshot.state[0].x, 3);

  // Shapeshifting: Phantom Visage, Mortal Shape, Critter Shape, Quick Shape (0A free), Crawling Form
  const dokkaebi = makePc('gb-pv', 'Goblin', 'Dokkaebi Goblin', ['Phantom Visage']);
  const pvOn = dispatchCombatAction(initialCombatantSnapshot([dokkaebi]), phantomVisageRequest('pv-1', dokkaebi.id), 0, geometryFor(tiles, dokkaebi.id), seqRandom([]));
  assert.equal(pvOn.route.route === 'resolver' && pvOn.route.result.status, 'completed');
  assert.ok(pvOn.snapshot.state[0].conditions.some((c) => c.name === 'Phantom Visage'));
  const pvOff = dispatchCombatAction(pvOn.snapshot, phantomVisageRequest('pv-2', dokkaebi.id), pvOn.snapshot.revision, geometryFor(tiles, dokkaebi.id), seqRandom([]));
  assert.ok(!pvOff.snapshot.state[0].conditions.some((c) => c.name === 'Phantom Visage'));

  const nymph = makePc('ny-ms', 'Nymph', 'Dryad Nymph', ['Mortal Shape']);
  const msOn = dispatchCombatAction(initialCombatantSnapshot([nymph]), mortalShapeRequest('ms-1', nymph.id), 0, geometryFor(tiles, nymph.id), seqRandom([]));
  assert.equal(msOn.route.route === 'resolver' && msOn.route.result.status, 'completed');
  assert.ok(msOn.snapshot.state[0].conditions.some((c) => c.name === 'Mortal Shape'));

  const beastkin = makePc('bk-cs', 'Human', 'Beastkin', ['Critter Shape', 'Quick Shape'], { size: 'Medium' });
  const qsRes = dispatchCombatAction(initialCombatantSnapshot([beastkin]), quickShapeRequest('qs-1', beastkin.id, 'hybrid'), 0, geometryFor(tiles, beastkin.id), seqRandom([]));
  assert.equal(qsRes.route.route === 'resolver' && qsRes.route.result.status, 'completed');
  assert.equal(qsRes.snapshot.state[0].actionsRemaining, 3, 'Quick Shape is a free action');
  assert.equal(qsRes.snapshot.state[0].beastkinForm, 'hybrid');
  const csOn = dispatchCombatAction(qsRes.snapshot, critterShapeRequest('cs-1', beastkin.id), qsRes.snapshot.revision, geometryFor(tiles, beastkin.id), seqRandom([]));
  assert.equal(csOn.route.route === 'resolver' && csOn.route.result.status, 'completed');
  assert.equal(csOn.snapshot.state[0].size, 'Tiny');
  assert.ok(csOn.snapshot.state[0].conditions.some((c) => c.name === 'Pest Form' && c.note === 'critter-shape'));

  const yaoguai = makePc('yg-cf', 'Yaoguai', 'Born of Animal', ['Crawling Form'], { size: 'Medium' });
  const cfOn = dispatchCombatAction(initialCombatantSnapshot([yaoguai]), crawlingFormRequest('cf-1', yaoguai.id), 0, geometryFor(tiles, yaoguai.id), seqRandom([]));
  assert.equal(cfOn.route.route === 'resolver' && cfOn.route.result.status, 'completed');
  assert.equal(cfOn.snapshot.state[0].size, 'Tiny');
  assert.ok(cfOn.snapshot.state[0].conditions.some((c) => c.name === 'Pest Form' && c.note === 'crawling-form'));

  // Dig Quickly (Shoony)
  const shoony = makePc('sh-dq', 'Shoony', 'Paddler Shoony', ['Dig Quickly'], { x: 2, y: 2 });
  const burningAlly = makePc('burn-1', 'Human', 'Skilled Human', [], { x: 3, y: 2, conditions: [{ name: 'Persistent Damage', value: 4, damageType: 'fire', sourceId: 'fire' }] });
  const dqRes = dispatchCombatAction(initialCombatantSnapshot([shoony, burningAlly]), digQuicklyRequest('dq-1', shoony.id, [burningAlly.id]), 0, geometryFor(tiles, shoony.id), seqRandom([d20Roll(16)]));
  assert.equal(dqRes.route.route === 'resolver' && dqRes.route.result.status, 'completed');
  assert.ok(!dqRes.snapshot.state.find((c) => c.id === burningAlly.id)!.conditions.some((c) => c.name === 'Persistent Damage'), 'Dig Quickly flat check >= 15 clears persistent fire');

  // Internal Compartment Strike (Android)
  const dagger = makeWeapon({ id: 'w-dag', name: 'Dagger', attackBonus: 9, damageDice: 1, damageDie: 4, damageBonus: 3, damageType: 'piercing', traits: ['agile', 'finesse'] });
  const androidIc = makePc('an-ics', 'Android', 'Warrior Android', ['Internal Compartment'], { x: 2, y: 2, weapons: [dagger] });
  const icFoe = makeEnemy('ic-foe', 3, 2, { ac: 15, currentHp: 20, maxHp: 20 });
  const icsRes = dispatchCombatAction(initialCombatantSnapshot([androidIc, icFoe]), internalCompartmentStrikeRequest('ics-1', androidIc.id, icFoe.id, dagger.id), 0, geometryFor(tiles, androidIc.id), seqRandom([d20Roll(12), dRoll(4, 3)]));
  assert.equal(icsRes.route.route === 'resolver' && icsRes.route.result.status, 'completed');
  assert.equal(icsRes.snapshot.state.find((c) => c.id === icFoe.id)!.currentHp, 14, 'Internal Compartment Strike draws and hits for 6 piercing');
  assert.equal(icsRes.snapshot.state.find((c) => c.id === androidIc.id)!.heldWeaponHands?.[dagger.id], 1);

  // Bushwhack (Bugbear)
  const bugbear = makePc('bb-bw', 'Bugbear', 'Hollow-Eyed Bugbear', ['Bushwhack'], {
    x: 2, y: 2, skills: { athletics: 9, stealth: 7 }, skillRanks: { stealth: 2 }, playerAttributes: { str: 4, dex: 2, con: 2, int: 0, wis: 1, cha: 0 },
    conditions: [{ name: 'Undetected', sourceId: 'stealth' }],
  });
  const bwFoe = makeEnemy('bw-foe', 4, 2, { currentHp: 20, maxHp: 20, saves: { fortitude: 4, reflex: 4, will: 4 } }); // Fort DC 14
  const bwRes = dispatchCombatAction(initialCombatantSnapshot([bugbear, bwFoe]), bushwhackRequest('bw-1', bugbear.id, bwFoe.id, 3, 2), 0, geometryFor(tiles, bugbear.id), seqRandom([d20Roll(10)]));
  assert.equal(bwRes.route.route === 'resolver' && bwRes.route.result.status, 'completed');
  assert.equal(bwRes.snapshot.state.find((c) => c.id === bugbear.id)!.x, 3);
  assert.ok(bwRes.snapshot.state.find((c) => c.id === bwFoe.id)!.conditions.some((c) => c.name === 'Grabbed'));
  assert.equal(bwRes.snapshot.state.find((c) => c.id === bwFoe.id)!.currentHp, 16, 'Bushwhack success deals Str mod (4) bludgeoning');

  // Clan's Edge (Dwarf) + Clan's Edge Parry (+1 circ AC)
  const clanDagger = makeWeapon({ id: 'w-cd', name: 'Clan Dagger', attackBonus: 9, damageDice: 1, damageDie: 4, damageBonus: 3, damageType: 'piercing', traits: ['agile', 'parry'] });
  const dwarfCe = makePc('dw-ce', 'Dwarf', 'Rock Dwarf', ["Clan's Edge"], { x: 2, y: 2, ac: 17, weapons: [clanDagger] });
  const ceFoeA = makeEnemy('ce-a', 3, 2, { ac: 15, currentHp: 20, maxHp: 20 });
  const ceFoeB = makeEnemy('ce-b', 2, 3, { ac: 15, currentHp: 20, maxHp: 20 });
  const ceRes = dispatchCombatAction(initialCombatantSnapshot([dwarfCe, ceFoeA, ceFoeB]), clansEdgeRequest('ce-1', dwarfCe.id, [ceFoeA.id, ceFoeB.id], clanDagger.id), 0, geometryFor(tiles, dwarfCe.id), seqRandom([d20Roll(10), dRoll(4, 3), d20Roll(12), dRoll(4, 2)]));
  assert.equal(ceRes.route.route === 'resolver' && ceRes.route.result.status, 'completed');
  assert.equal(ceRes.snapshot.state.find((c) => c.id === ceFoeA.id)!.currentHp, 14);
  assert.equal(ceRes.snapshot.state.find((c) => c.id === ceFoeB.id)!.currentHp, 15);
  const dwarfAfter = ceRes.snapshot.state.find((c) => c.id === dwarfCe.id)!;
  assert.equal(getEffectiveAC(dwarfAfter, ceFoeA, ceRes.snapshot.state, tiles).ac, 18, "Clan's Edge grants +1 circumstance AC parry");

  // Inventive Offensive (Gnome): Trained (3A, 1 trait), Expert (2A, 1 trait), Legendary (2A, 2 traits)
  const gnomeTrained = makePc('gn-t', 'Gnome', 'Fey-Touched Gnome', ['Inventive Offensive'], { skillRanks: { crafting: 2 }, weapons: [makeWeapon({ id: 'w-io', traits: [] })], heldWeaponHands: { 'w-io': 1 } });
  const ioTrained = dispatchCombatAction(initialCombatantSnapshot([gnomeTrained]), inventiveOffensiveRequest('io-1', gnomeTrained.id, 'w-io', ['trip']), 0, geometryFor(tiles, gnomeTrained.id), seqRandom([]));
  assert.equal(ioTrained.route.route === 'resolver' && ioTrained.route.result.status, 'completed');
  assert.equal(ioTrained.snapshot.state[0].actionsRemaining, 0, 'Trained Crafting spends 3 actions for Inventive Offensive');
  assert.ok(ioTrained.snapshot.state[0].weapons[0].traits.includes('trip'));

  const gnomeLegend = makePc('gn-l', 'Gnome', 'Fey-Touched Gnome', ['Inventive Offensive'], { skillRanks: { crafting: 8 }, weapons: [makeWeapon({ id: 'w-io2', traits: [] })], heldWeaponHands: { 'w-io2': 1 } });
  const ioLegend = dispatchCombatAction(initialCombatantSnapshot([gnomeLegend]), inventiveOffensiveRequest('io-2', gnomeLegend.id, 'w-io2', ['trip', 'deadly d6']), 0, geometryFor(tiles, gnomeLegend.id), seqRandom([]));
  assert.equal(ioLegend.route.route === 'resolver' && ioLegend.route.result.status, 'completed');
  assert.equal(ioLegend.snapshot.state[0].actionsRemaining, 1, 'Expert+ Crafting spends 2 actions for Inventive Offensive');
  assert.ok(ioLegend.snapshot.state[0].weapons[0].traits.includes('trip') && ioLegend.snapshot.state[0].weapons[0].traits.includes('deadly d6'));

  // Scampering Sabotage (Gremlin) + trigger resolution
  const gremlin = makePc('gr-ss', 'Gremlin', 'Mitflit Gremlin', ['Scampering Sabotage'], { x: 2, y: 2, speedFt: 25, classDC: 18 });
  const ssFoe = makeEnemy('ss-foe', 3, 2, { currentHp: 20, maxHp: 20, saves: { fortitude: 4, reflex: 3, will: 4 } });
  const ssRes = dispatchCombatAction(initialCombatantSnapshot([gremlin, ssFoe]), scamperingSabotageRequest('ss-1', gremlin.id, 0, 2, 1, 2), 0, geometryFor(tiles, gremlin.id), seqRandom([]));
  assert.equal(ssRes.route.route === 'resolver' && ssRes.route.result.status, 'completed');
  assert.equal(ssRes.snapshot.state.find((c) => c.id === gremlin.id)!.x, 0);
  const ssTrig = resolveScamperingSabotageTrigger(ssRes.snapshot.state, gremlin, ssFoe.id, seqRandom([dRoll(6, 5), d20Roll(8)]));
  assert.equal(ssTrig.damage, 5, 'Entering sabotaged square deals 1d6 piercing on failed Reflex');
  assert.equal(ssTrig.state.find((c) => c.id === ssFoe.id)!.currentHp, 15);

  // Saoc Astrology (Human): 3/day d8 -> +2 circ bonus on 6-8
  const saocHuman = makePc('hm-sa', 'Human', 'Skilled Human', ['Saoc Astrology'], { skills: { arcana: 6 } });
  const saRes = dispatchCombatAction(initialCombatantSnapshot([saocHuman]), saocAstrologyRequest('sa-1', saocHuman.id), 0, geometryFor(tiles, saocHuman.id), seqRandom([dRoll(8, 7)]));
  assert.equal(saRes.route.route === 'resolver' && saRes.route.result.status, 'completed');
  assert.equal(resolveCombatSkillCheck(saRes.snapshot.state[0], 'arcana').total, 8, 'Saoc Astrology roll 7 grants +2 circ bonus to skill check');

  // Lightning Tongue (Lizardfolk)
  const lizard = makePc('lz-lt', 'Lizardfolk', 'Cliffscale Lizardfolk', ['Lightning Tongue'], { x: 2, y: 2, freeHands: 1 });
  const ltRes = dispatchCombatAction(initialCombatantSnapshot([lizard]), lightningTongueRequest('lt-1', lizard.id, 4, 2, 'Healing Potion'), 0, geometryFor(tiles, lizard.id), seqRandom([]));
  assert.equal(ltRes.route.route === 'resolver' && ltRes.route.result.status, 'completed');
  assert.equal(ltRes.route.route === 'resolver' && ltRes.route.result.status === 'completed' && ltRes.route.result.receipt.events.find((e) => e.type === 'item.interact')?.data.held, true);

  // Friendly Nudge (Minotaur): willing ally upgrades failure -> success
  const minotaur = makePc('mn-fn', 'Minotaur', 'Stalker Minotaur', ['Friendly Nudge'], { x: 2, y: 2, skills: { athletics: 4 }, skillRanks: { athletics: 2 } });
  const nudgeAlly = makePc('mn-ally', 'Human', 'Skilled Human', [], { x: 3, y: 2, saves: { fortitude: 6, reflex: 4, will: 4 } }); // Fort DC 16
  // Nat 8 + 4 = 12 (failure vs 16) -> upgraded to success because ally is willing!
  const fnRes = dispatchCombatAction(initialCombatantSnapshot([minotaur, nudgeAlly]), friendlyNudgeRequest('fn-1', minotaur.id, nudgeAlly.id, 4, 2, true), 0, geometryFor(tiles, minotaur.id), seqRandom([d20Roll(8)]));
  assert.equal(fnRes.route.route === 'resolver' && fnRes.route.result.status, 'completed');
  assert.equal(fnRes.snapshot.state.find((c) => c.id === nudgeAlly.id)!.x, 4, 'Willing ally upgrades Shove failure to success and moves 5 ft');

  // Ancestral Recollection (Wayang, Inherit the Dreaming Heirloom): 1/day Recall Knowledge with pusaka Lore
  const wayangRec = makePc('wy-ar', 'Wayang', 'Shadow of the Smith', ['Inherit the Dreaming Heirloom'], {
    versatileChoices: { dreamingHeirloomLores: ['Smithing Lore', 'Shadow Plane Lore'] },
    playerAttributes: { str: 0, dex: 2, con: 1, int: 3, wis: 1, cha: 1 },
  });
  const arRes = dispatchCombatAction(initialCombatantSnapshot([wayangRec, ssFoe]), ancestralRecollectionRequest('ar-1', wayangRec.id, ssFoe.id, 1), 0, geometryFor(tiles, wayangRec.id), seqRandom([d20Roll(12)]));
  assert.equal(arRes.route.route === 'resolver' && arRes.route.result.status, 'completed');
  assert.equal(arRes.route.route === 'resolver' && arRes.route.result.status === 'completed' && arRes.route.result.receipt.events.find((e) => e.type === 'check.degree')?.data.loreName, 'Shadow Plane Lore');
  const arSecond = dispatchCombatAction(arRes.snapshot, ancestralRecollectionRequest('ar-2', wayangRec.id, ssFoe.id, 0), arRes.snapshot.revision, geometryFor(tiles, wayangRec.id), seqRandom([d20Roll(12)]));
  assert.equal(arSecond.route.route === 'resolver' && arSecond.route.result.status, 'rejected');
}

// Ancestry feat actions from the board: a click on the feat, the choices it
// asks for, and the use, through the same handler the map calls.
{
  const { handleAdditionalClassAction } = await import('../src/lib/rules/integration/boardAdditionalClassActions');
  const { FEAT_ACTION_OFFERS } = await import('../src/lib/rules/integration/featActionOffers');
  const { ancestryBreath, ancestryBreathIds } = await import('../src/lib/rules/integration/dragonbloodBreath');
  const { aimAreaAbility, routePlayerSaveAbility } = await import('../src/lib/rules/integration/playerSaveAbilities');
  const { reconcileMutagenWeapons } = await import('../src/lib/rules/integration/mutagenWeapons');
  type Ports = Parameters<typeof handleAdditionalClassAction>[2];
  type Ability = Parameters<Ports['startAreaAim']>[0];
  /** One click. `answers` are the labels picked, in order; each must be offered. */
  function click(state: Combatant[], featName: string, o: { target?: string; answers?: string[]; rolls?: number[]; tiles?: Map<string, GridTile>; round?: number } = {}) {
    const actor = state[0], tiles = o.tiles ?? openTiles(), geometry = geometryFor(tiles, actor.id), answers = [...(o.answers ?? [])];
    if (geometry.strike && o.round) geometry.strike.round = o.round;
    const seen = { state, log: [] as string[], asked: [] as string[][], aim: undefined as Ability | undefined, sent: 0 };
    const ports = {
      boardStrikeGeometry: () => geometry, selectedTarget: state.find((c) => c.id === o.target), encounter, tileMap: tiles, storedCombatants: state, round: o.round ?? 1,
      pilotSequence: { current: 0 }, startAreaAim: (a: Ability) => { seen.aim = a; }, pushLog: (l: { detail: string }) => { seen.log.push(l.detail); },
      setBoardChoice: (c: { options: { label: string }[]; onPick: (i: number) => void }) => {
        const labels = c.options.map((x) => x.label), answer = answers.shift();
        seen.asked.push(labels);
        assert.ok(answer !== undefined && labels.includes(answer), featName + ' asked ' + labels.join(' / ') + ', answered ' + answer);
        c.onPick(labels.indexOf(answer));
      },
      dispatchBoardTransaction: (request: Parameters<typeof dispatchCombatAction>[1]) => {
        const done = dispatchCombatAction(initialCombatantSnapshot(state), request, 0, geometry, seqRandom(o.rolls ?? [0.5]));
        assert.equal(done.route.route === 'resolver' && done.route.result.status, 'completed', featName + ' completes: ' + JSON.stringify(done.route).slice(0, 400));
        seen.sent++; seen.state = done.snapshot.state; return true;
      },
    } as unknown as Ports;
    const feat = actor.feats!.find((f) => f.name === featName)!;
    assert.ok(feat.combatActionKey, featName + ' is listed on the board');
    assert.equal(handleAdditionalClassAction(feat, actor, ports), true, featName + ' has its own handler');
    assert.equal(answers.length, 0, featName + ' asked for every answer');
    return seen;
  }
  const played = new Set<string>();
  const use = (actor: Combatant, others: Combatant[], o: Parameters<typeof click>[2] = {}, featName = actor.feats![0].name) => {
    const r = click([actor, ...others], featName, o);
    assert.equal(r.sent, 1, featName + ' was used: ' + r.log.join('; '));
    played.add(actor.feats!.find((f) => f.name === featName)!.publishedFeatSourceId!);
    return { ...r, me: r.state.find((c) => c.id === actor.id)!, who: (id: string) => r.state.find((c) => c.id === id)! };
  };
  const refused = (r: ReturnType<typeof click>, why: RegExp) => { assert.equal(r.sent, 0); assert.match(r.log.join('; '), why); };
  const bandit = (id: string, x: number, y = 2, o: Partial<Combatant> = {}) => makeEnemy(id, x, y, { name: id, ...o });

  // On oneself, with nothing to choose.
  for (const [ancestry, heritage, name, actions] of [
    ['Azarketi', 'River Azarketi', 'Hydraulic Deflection', 1], ['Conrasu', 'Rite of Knowing', 'Ceremony of Protection', 1],
    ['Goloma', 'Vigilant Goloma', 'Watchful Gaze', 1], ['Faun', 'Fey-Touched Faun', 'Invigorating Melody', 1],
    ['Yaksha', 'Weeping Yaksha', 'Howling Aspect', 1], ['Android', 'Warrior Android', 'Radiant Circuitry', 1],
    ['Kashrishi', 'Athamasi', 'Crystal Luminescence', 1],
  ] as const) {
    const r = use(makePc('self-' + name.replace(/ /g, '-').toLowerCase(), ancestry, heritage, [name]), []);
    assert.equal(r.asked.length, 0, name + ' asks nothing');
    assert.equal(r.me.actionsRemaining, 3 - actions, name + ' costs its printed actions');
    assert.notDeepEqual(r.me.conditions, [], name + ' leaves its effect');
  }
  // A benefit once per 10 minutes is refused the second time, and costs nothing.
  const howler = use(makePc('howl', 'Yaksha', 'Weeping Yaksha', ['Howling Aspect']), []).me;
  refused(click([howler], 'Howling Aspect'), /./);
  assert.equal(howler.weapons.filter((w) => w.id.startsWith('howling-aspect-')).length, 2);
  assert.equal(reconcileMutagenWeapons(howler).weapons.length, howler.weapons.length, 'the attacks stay while the form lasts');
  assert.deepEqual(reconcileMutagenWeapons({ ...howler, conditions: [] }).weapons.map((w) => w.id), ['w-main'], 'and go with it');

  // Elemental Assault asks for the element.
  const suli = use(makePc('suli', 'Human', 'Suli', ['Elemental Assault']), [], { answers: ['Water (cold)'] });
  assert.equal(suli.asked[0].length, 4);
  assert.ok(JSON.stringify(suli.me.conditions.find((c) => c.name === 'Elemental Assault')).includes('cold'));
  refused(click([suli.me], 'Elemental Assault'), /./);

  // Decompose burns only plants and wood within 5 feet.
  const rot = use(makePc('rot', 'Human', 'Ardande', ['Moldersoul'], { classDC: 18 }), [bandit('Shrub', 3, 2, { traits: ['plant'] }), bandit('Guard', 2, 3)], { rolls: [dRoll(6, 5), d20Roll(6)] });
  assert.ok(rot.who('Shrub').currentHp < 30);
  assert.equal(rot.who('Guard').currentHp, 30);

  // At one creature: only legal ones are offered, and a lone one is not asked about.
  const mirror = makePc('mirror', 'Human', 'Reflection', ['Warped Reflection'], { classDC: 18 });
  const near = bandit('Near', 4), far = bandit('Far', 11, 11);
  const warped = use(mirror, [near, far], { rolls: [d20Roll(3)] });
  assert.equal(warped.asked.length, 0);
  assert.ok(warped.who('Near').conditions.some((c) => c.name === 'Frightened') && warped.who('Near').conditions.some((c) => c.name === 'Stupefied'));
  const second = bandit('Second', 5);
  assert.deepEqual(use(mirror, [near, second], { rolls: [d20Roll(3)], answers: ['Second'] }).asked, [['Near', 'Second']]);
  assert.equal(use(mirror, [near, second], { rolls: [d20Roll(3)], target: 'Second' }).asked.length, 0, 'a selected creature is the target');
  refused(click([mirror, far], 'Warped Reflection', { target: 'Far' }), /range|30 feet/i);

  const odor = use(makePc('odor', 'Athamaru', 'Coral Athamaru', ['Emit Defensive Odor'], { classDC: 18 }), [bandit('Close', 3), near], { rolls: [dRoll(6, 4), dRoll(6, 4), d20Roll(8)] });
  assert.ok(odor.who('Close').currentHp < 30, 'only the adjacent creature can be sprayed');

  // Sudden Terror is a Demoralize: it both respects and leaves that immunity.
  const poppet = makePc('poppet', 'Poppet', 'Tsukumogami Poppet', ['Sudden Terror'], { skills: { intimidation: 12 } });
  const spooked = use(poppet, [near], { rolls: [d20Roll(12)] });
  assert.equal(spooked.who('Near').conditions.find((c) => c.name === 'Frightened')?.value, 1);
  assert.deepEqual(spooked.me.demoralizedTargetIds, ['Near']);
  refused(click([{ ...poppet, demoralizedTargetIds: ['Near'] }, near], 'Sudden Terror', { target: 'Near' }), /immune to your Demoralize/);

  const croak = use(makePc('croak', 'Tripkee', 'Windweb Tripkee', ['Terrifying Croak'], { skills: { intimidation: 12 } }), [near], { rolls: [d20Roll(12)] });
  assert.ok(croak.who('Near').conditions.some((c) => c.name === 'Terrifying Croak'));

  // The dance takes more creatures as Performance improves.
  const dancer = (rank: number) => makePc('dancer', 'Wayang', 'Shadow of the Smith', ['Dance of the Mousedeer'], { skills: { performance: 12 }, skillRanks: { performance: rank } as Combatant['skillRanks'] });
  const crowd = [near, second, bandit('Third', 4, 4)];
  assert.equal(use(dancer(2), crowd, { rolls: [d20Roll(12)], answers: ['Third'] }).me.conditions.filter((c) => c.name === 'Dance of the Mousedeer').length, 1);
  const pair = use(dancer(4), crowd, { rolls: [d20Roll(12)], answers: ['Near', 'Third'] });
  assert.deepEqual(pair.me.conditions.filter((c) => c.name === 'Dance of the Mousedeer').map((c) => c.vsId).sort(), ['Near', 'Third']);
  assert.equal(use(dancer(4), crowd, { rolls: [d20Roll(12)], answers: ['Near', 'Go'] }).me.conditions.filter((c) => c.name === 'Dance of the Mousedeer').length, 1, 'the player may stop early');

  // Leech-Clip offers only flails, against creatures in reach.
  const hob = makePc('hob', 'Hobgoblin', 'Elfbane Hobgoblin', ['Leech-Clip'], { weapons: [makeWeapon(), makeWeapon({ id: 'w-flail', name: 'Flail', group: 'flail' })], heldWeaponHands: { 'w-main': 1, 'w-flail': 1 }, freeHands: 0 });
  const clipped = use(hob, [bandit('Close', 3), near], { rolls: [d20Roll(15), 0.5] });
  assert.equal(clipped.asked.length, 0);
  assert.equal(clipped.me.actionsRemaining, 1);
  assert.ok(clipped.who('Close').currentHp < 30);
  refused(click([hob, near], 'Leech-Clip', { target: 'Near' }), /target in reach/);
  // Inventive Offensive: any weapon and trait it could take; the trait goes once the weapon hurts someone, or leaves the hand.
  const gnome = makePc('gnome', 'Gnome', 'Fey-Touched Gnome', ['Inventive Offensive'], { skillRanks: { crafting: 4 } as Combatant['skillRanks'] });
  const rigged = use(gnome, [bandit('Close', 3)], { answers: ['Longsword: trip'] });
  assert.ok(rigged.asked[0].length >= 6 && rigged.asked[0].every((l) => l.startsWith('Longsword: ')), rigged.asked[0].join());
  assert.ok(rigged.me.weapons[0].traits.includes('trip'));
  const { strikeVariantRequest } = await import('../src/lib/rules/integration/strikeVariants');
  const swing = (me: Combatant, d20: number) => dispatchCombatAction(initialCombatantSnapshot([me, bandit('Close', 3)]), strikeVariantRequest('swing' + d20, me.id, 'basic:strike', 'Close', 'w-main'), 0, geometryFor(openTiles(), me.id), seqRandom([d20Roll(d20), 0.5])).snapshot.state[0];
  assert.ok(swing(rigged.me, 1).weapons[0].traits.includes('trip'), 'a miss keeps it');
  const spentTrait = swing(rigged.me, 15);
  assert.ok(!spentTrait.weapons[0].traits.includes('trip') && !spentTrait.conditions.some((c) => c.name === 'Inventive Offensive'), 'a hit uses it up');
  assert.ok(!reconcileMutagenWeapons({ ...rigged.me, heldWeaponHands: {} }).weapons[0].traits.includes('trip'), 'and so does letting go');
  // Saoc Astrology: the next action's skill check, not the one after.
  const { settleActionStart } = await import('../src/lib/rules/integration/combatActionDebit');
  const seer = use(makePc('seer', 'Human', 'Skilled Human', ['Saoc Astrology'], { skills: { arcana: 6 } }), [], { rolls: [dRoll(8, 7)] }).me;
  const next = settleActionStart(seer, true), after = settleActionStart(next, true);
  assert.deepEqual([next, after].map((c) => resolveCombatSkillCheck(c, 'arcana').total), [8, 6]);
  assert.deepEqual([...FEAT_ACTION_OFFERS.map((r) => r.id)].filter((id) => !played.has(id)), [], 'every offered action is played here');

  // Breaths: aimed on the map as their printed cone or line.
  const profile = { damageType: 'fire', shape: 'cone', save: 'reflex', tradition: 'arcane' } as const;
  const breather = (heritage: string, o: Partial<Combatant> = {}) => makePc('breather', heritage.includes('Kobold') ? 'Kobold' : 'Dragonet', heritage, [heritage.includes('Kobold') ? 'Kobold Breath' : 'Dragonet Breath'], { level: 3, classDC: 18, spellcasters: [], ...o });
  const ahead = bandit('Ahead', 4), beside = bandit('Beside', 2, 4);
  const breathe = (actor: Combatant, others: Combatant[], aim: { x: number; y: number }, rolls: number[], tiles = openTiles(), round = 1) => {
    const aimed = click([actor, ...others], actor.feats![0].name, { tiles, round }), g = { ...geometryFor(tiles, actor.id).strike!, round, nowSeconds: 1000 + round * 6 };
    assert.ok(aimed.aim, actor.feats![0].name + ' is aimed on the map: ' + aimed.log.join('; '));
    const area = aimAreaAbility([actor, ...others], actor, aimed.aim, { aim }, g as Parameters<typeof aimAreaAbility>[4])!;
    assert.ok(area.choice, area.issue);
    const done = routePlayerSaveAbility(initialCombatantSnapshot([actor, ...others]), 'breath:' + round, actor.id, area.choice, g as Parameters<typeof aimAreaAbility>[4], seqRandom(rolls));
    assert.equal(done.kind === 'native' && done.result.status, 'completed', JSON.stringify(done).slice(0, 500));
    const state = done.kind === 'native' && done.result.status !== 'rejected' ? done.result.snapshot.state : [];
    return { area, me: state.find((c) => c.id === actor.id)!, who: (id: string) => state.find((c) => c.id === id)! };
  };
  const low = [0.3];
  const kobold = breathe(breather('Dragonscaled Kobold', { versatileChoices: { koboldBreathBenefactor: { ...profile } } }), [ahead, beside], { x: 4, y: 2 }, low);
  assert.deepEqual(kobold.area.targetIds, ['Ahead'], 'the cone leaves out a creature that is only close by');
  assert.ok(kobold.who('Ahead').currentHp < 30);
  assert.equal(kobold.who('Beside').currentHp, 30);
  assert.equal(kobold.me.actionsRemaining, 1);
  const again = click([{ ...kobold.me, actionsRemaining: 3 }, ahead], 'Kobold Breath');
  refused(again, /recharging/);
  assert.equal(again.aim, undefined);
  refused(click([breather('Dragonscaled Kobold'), ahead], 'Kobold Breath'), /benefactor/);
  refused(click([breather('Homing Drake', { actionsRemaining: 1 }), ahead], 'Dragonet Breath'), /Not enough actions/);
  refused(click([breather('Pearl Dragonet'), ahead], 'Dragonet Breath'), /luck/);

  const homing = breathe(breather('Homing Drake'), [bandit('Line', 8), ahead, beside], { x: 8, y: 2 }, low);
  assert.deepEqual([...homing.area.targetIds].sort(), ['Ahead', 'Line'], 'a 30-foot line');
  const fey = breathe(breather('Fey Dragonet'), [ahead], { x: 4, y: 2 }, low);
  assert.equal(fey.who('Ahead').conditions.find((c) => c.name === 'Stupefied')?.value, 1);
  assert.equal(fey.who('Ahead').currentHp, 30);
  const plain = breathe(breather('House Drake'), [ahead], { x: 4, y: 2 }, low);
  const silver = breathe(breather('House Drake'), [bandit('Ahead', 4, 2, { weaknesses: [{ type: 'silver', value: 5 }] })], { x: 4, y: 2 }, low);
  assert.equal(plain.who('Ahead').currentHp - silver.who('Ahead').currentHp, 5, 'it meets a weakness to silver');
  const clock = { encounterId: encounter.id, round: 1 }, sea = openTiles();
  for (const [k, t] of sea) sea.set(k, { ...t, terrain: 'water' } as GridTile);
  const tidepool = breather('Tidepool Dragonet'), dry = ancestryBreath(tidepool, ancestryBreathIds[1], clock, openTiles());
  assert.ok(typeof dry !== 'string' && dry.target.kind === 'area' && dry.target.shape === 'line' && dry.target.rangeFt === 15 && dry.damage[0].formula === '2d4');
  const boiling = breathe(tidepool, [bandit('Diver', 6)], { x: 6, y: 2 }, [0.9, 0.05, 0.9, 0.9], sea);
  assert.deepEqual(boiling.area.targetIds, ['Diver'], 'underwater it is a 20-foot cone');
  assert.equal(boiling.who('Diver').currentHp, 19, 'a critical failure doubles 8, less the 5 that water resists');
}
