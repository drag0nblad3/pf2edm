import {sourceImmunityBlocks,GOBLIN_SONG_IMMUNITY,CRINGE_IMMUNITY} from '../src/lib/rules/integration/combatSourceImmunity';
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
import { heritageAthleticsDegree, heritageMagicSkillModifiers } from '../src/lib/ancestryHeritageRules';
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
