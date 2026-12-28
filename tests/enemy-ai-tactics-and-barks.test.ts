import assert from 'node:assert/strict';
import './enemy-activity-utility.cases';
import {
  createEnemyBattleMemory,
  extractPublicVisualCues,
  getActiveDirectivesForEnemy,
  getEffectiveFactsForEnemy,
  getKnownHazardKeysForEnemy,
  isEnemySquadRattled,
  recordPublicCombatObservation,
  refreshEnemyCommandState,
  syncEnemyMemoryFromReceipts,
} from '../src/lib/rules/combat/enemyBattleMemory';
import {
  effectiveTacticalWeights,
  enemyTacticalTier,
  evaluateAbilityTacticalScore,
  evaluateDestinationTacticalDelta,
  evaluateWeaponForTarget,
  inferSaveVulnerabilityScore,
  tacticalWeights,
} from '../src/lib/rules/combat/enemyTacticalAppraisal';
import {
  classifyBarkHierarchy,
  findTelepathicAllies,
  findSharedLanguageAllies,
  computeDirectiveComplianceProbability,
  partyUnderstandsLanguage,
  selectEnemyCombatBark,
  selectLeaderDownBark,
  sharedLanguages,
} from '../src/lib/rules/combat/enemyCombatBarks';
import { enemyAIProfile } from '../src/lib/rules/combat/enemyCognition';
import { decideEnemyAction } from '../src/lib/rules/combat/enemyAI';
import {
  listEnemyThirdActionHooks,
  registerEnemyThirdActionHook,
} from '../src/lib/rules/combat/enemyTurnPlanner';
import {
  hasNativeEnemyThirdActionRequest,
  nativeEnemyDecisionRequest,
  registerNativeEnemyThirdActionRequest,
} from '../src/lib/rules/integration/enemyDecisionRequest';
import {
  dispatchCombatAction,
  initialCombatantSnapshot,
} from '../src/lib/rules/integration/basicCombatActions';
import { mutate } from '../src/lib/rules/integration/basicCombatState';
import type { GroundGeometry } from '../src/lib/rules/integration/groundMovement';
import { applyChanges } from '../src/lib/rules/core/transactions';
import { hasCondition } from '../src/lib/rules/combat/conditionState';
import { isOffGuardAgainst } from '../src/lib/rules/combat/defensiveGeometry';
import type { Combatant, CombatEncounterData, EnemyAbility, GridTile, WeaponAttack } from '../src/types/pf2e';
import type { TransactionReceipt } from '../src/lib/rules/core/transactions';

const makeWeapon = (overrides: Partial<WeaponAttack>): WeaponAttack =>
  ({
    id: 'wep',
    name: 'Longsword',
    attackBonus: 10,
    damageDice: 1,
    damageDie: 8,
    damageBonus: 4,
    damageType: 'slashing',
    isRanged: false,
    reachFt: 5,
    reload: 0,
    traits: [],
    ...overrides,
  }) as unknown as WeaponAttack;

const makeActor = (
  id: string,
  x: number,
  y: number,
  side: Combatant['side'],
  extra: Partial<Combatant> = {},
): Combatant =>
  ({
    id,
    name: id,
    x,
    y,
    zFt: 0,
    size: 'Medium',
    side,
    conditions: [],
    speedFt: 25,
    defeated: false,
    level: 3,
    weapons: [],
    actionsRemaining: 3,
    attacksThisTurn: 0,
    currentHp: 40,
    maxHp: 40,
    ac: 20,
    saves: { fortitude: 8, reflex: 8, will: 8 },
    traits: ['humanoid'],
    hasReactiveStrike: false,
    ...extra,
  }) as unknown as Combatant;

const openEncounter = {
  id: 'ai-tactics-test',
  gridWidth: 16,
  gridHeight: 16,
  ambientLight: 'bright',
  terrainTiles: [],
} as unknown as CombatEncounterData;

// 1. ZERO SHEET-PEEKING: hidden PC saves/weaknesses/resistances/Reactive Strike must NOT leak into memory or decisions
{
  const hiddenSheetPc = makeActor('pc-hidden', 5, 5, 'pc', {
    saves: { fortitude: 2, reflex: 20, will: 20 },
    weaknesses: [{ type: 'cold', value: 10 }],
    immunities: ['fire'],
    hasReactiveStrike: true,
    weapons: [makeWeapon({ id: 'pc-sword', name: 'Longsword', reachFt: 5 })],
  });
  const cues = extractPublicVisualCues(hiddenSheetPc);
  assert.equal(cues.armorVisualTier, 'light_medium');
  assert.equal(cues.assumedCaster, false);

  const mem = createEnemyBattleMemory([hiddenSheetPc]);
  const facts = getEffectiveFactsForEnemy(mem, 'e1', hiddenSheetPc);
  assert.equal(facts.witnessedReactiveStrike, undefined, 'unwitnessed Reactive Strike is unknown');
  assert.deepEqual(facts.damageResponses, {}, 'unwitnessed weaknesses/immunities are unknown');
  assert.deepEqual(facts.saveOutcomes, {}, 'unwitnessed saves are unknown');

  // Even a brilliant (+4 Int) enemy with Fire & Cold weapons does not peek at hidden fire immunity before witnessing it
  const fireBlade = makeWeapon({ id: 'fire-blade', name: 'Flame Blade', attackBonus: 11, damageType: 'fire' });
  const coldBlade = makeWeapon({ id: 'cold-blade', name: 'Frost Blade', attackBonus: 10, damageType: 'cold' });
  const genius = makeActor('e-genius', 4, 5, 'enemy', {
    intelligenceMod: 4,
    weapons: [fireBlade, coldBlade],
  });
  const beforeWitness = decideEnemyAction(genius, [genius, hiddenSheetPc], openEncounter, new Map(), 1, [], [], undefined, () => 0, mem);
  assert.equal(beforeWitness.type, 'strike');
  assert.equal(beforeWitness.weapon?.id, 'fire-blade', 'picks higher attack bonus before fire immunity is witnessed');

  // Once fire immunity is witnessed, the intelligent enemy switches to Frost Blade and records tactical insight
  const afterWitness = recordPublicCombatObservation(
    mem,
    { kind: 'damage_response', targetId: hiddenSheetPc.id, damageType: 'fire', response: 'immune' },
    [genius, hiddenSheetPc],
  );
  const decisionAfter = decideEnemyAction(genius, [genius, hiddenSheetPc], openEncounter, new Map(), 1, [], [], undefined, () => 0, afterWitness);
  assert.equal(decisionAfter.type, 'strike');
  assert.equal(decisionAfter.weapon?.id, 'cold-blade', 'switches off witnessed immune damage type');
  assert.equal(decisionAfter.tacticalInsight?.kind, 'avoid_resistance');
}

// 2. GRADUAL SCALING BY INTELLIGENCE & SENTIENCE TIER
{
  const mindless = enemyAIProfile({ traits: ['undead', 'mindless'] });
  const instinctive = enemyAIProfile({ traits: ['animal'], intelligenceMod: -4 });
  const baseline = enemyAIProfile({ traits: ['humanoid'], intelligenceMod: 0 });
  const tactical = enemyAIProfile({ traits: ['humanoid'], intelligenceMod: 2 });
  const brilliant = enemyAIProfile({ traits: ['humanoid'], intelligenceMod: 4 });

  assert.deepEqual(
    [mindless, instinctive, baseline, tactical, brilliant].map(enemyTacticalTier),
    ['mindless', 'instinctive', 'baseline_sapient', 'tactical', 'brilliant'],
  );

  const [w0, w1, w2, w3, w4] = [mindless, instinctive, baseline, tactical, brilliant].map(tacticalWeights);
  assert.equal(w0.areaDiscipline, 0);
  assert.ok(w1.areaDiscipline > w0.areaDiscipline && w2.areaDiscipline > w1.areaDiscipline);
  assert.ok(w3.areaDiscipline > w2.areaDiscipline && w4.areaDiscipline > w3.areaDiscipline);
  assert.equal(w2.usesAssumedCues, false, 'baseline sapient reacts to witnessed events, not assumed cues');
  assert.equal(w3.usesAssumedCues, true, 'Int +2 tactical foes anticipate assumed cues');
}

// 3. REACH & REACTIVE STRIKE ENVELOPE: high-Int ranged foe moves out of witnessed Reactive Strike reach
{
  const bow = makeWeapon({ id: 'bow', name: 'Shortbow', isRanged: true, rangeIncrementFt: 60, damageType: 'piercing' });
  const fighter = makeActor('pc-fighter', 5, 5, 'pc', {
    weapons: [makeWeapon({ id: 'glaive', name: 'Glaive', reachFt: 10 })],
    wornArmorCategory: 'heavy',
  });
  const archer = makeActor('e-archer', 6, 5, 'enemy', {
    intelligenceMod: 3,
    tactics: 'ranged_skirmisher',
    weapons: [bow],
    actionsRemaining: 3,
  });
  let mem = createEnemyBattleMemory([archer, fighter]);
  mem = recordPublicCombatObservation(
    mem,
    { kind: 'reaction_triggered', actorId: fighter.id, reactionType: 'reactive_strike', reachFt: 10 },
    [archer, fighter],
  );

  const decision = decideEnemyAction(archer, [archer, fighter], openEncounter, new Map(), 1, [], [], undefined, () => 0, mem);
  assert.equal(decision.type, 'move', 'high-Int ranged unit repositions instead of eating a witnessed Reactive Strike');
  const distAfter = Math.hypot((decision.destX! - fighter.x) * 5, (decision.destY! - fighter.y) * 5);
  assert.ok(distAfter > 10, `expected destination outside 10-ft reach, got ${distAfter} ft`);
  assert.equal(decision.tacticalInsight?.kind, 'avoid_reach_reaction');
}

// 4. WITNESSED & ASSUMED AREA-THREAT SPACING (anti-clump discipline)
{
  const caster = makeActor('pc-wizard', 8, 5, 'pc', {
    wornArmorCategory: 'unarmored',
    carriedItems: [{ id: 'staff-1', name: 'Staff of Fire', quantity: 1 }] as unknown as Combatant['carriedItems'],
  });
  const ally1 = makeActor('e-ally1', 3, 5, 'enemy', { intelligenceMod: 2 });
  const ally2 = makeActor('e-ally2', 3, 6, 'enemy', { intelligenceMod: 2 });
  const tacticalEnemy = makeActor('e-tac', 3, 4, 'enemy', {
    intelligenceMod: 3,
    weapons: [makeWeapon({ id: 'spear', name: 'Spear', reachFt: 5 })],
  });
  const mindlessEnemy = makeActor('e-mindless', 3, 4, 'enemy', {
    traits: ['undead', 'mindless'],
    weapons: [makeWeapon({ id: 'slam', name: 'Slam', reachFt: 5 })],
  });
  const mem = createEnemyBattleMemory([caster, ally1, ally2, tacticalEnemy, mindlessEnemy]);
  const tacProfile = enemyAIProfile(tacticalEnemy);
  const mindProfile = enemyAIProfile(mindlessEnemy);

  // Clumped cell near allies (4,5) vs spread-out cell (4,1) — same distance to wizard roughly, much better AoE spacing
  const clumpedDelta = evaluateDestinationTacticalDelta({
    enemy: tacticalEnemy,
    cx: 4,
    cy: 5,
    cz: 0,
    nearestPc: caster,
    hostiles: [caster],
    allies: [ally1, ally2],
    allCombatants: [caster, ally1, ally2, tacticalEnemy],
    tileMap: new Map(),
    profile: tacProfile,
    memory: mem,
    meleeWeapon: tacticalEnemy.weapons[0],
    rangedWeapon: undefined,
  });
  const spreadDelta = evaluateDestinationTacticalDelta({
    enemy: tacticalEnemy,
    cx: 4,
    cy: 1,
    cz: 0,
    nearestPc: caster,
    hostiles: [caster],
    allies: [ally1, ally2],
    allCombatants: [caster, ally1, ally2, tacticalEnemy],
    tileMap: new Map(),
    profile: tacProfile,
    memory: mem,
    meleeWeapon: tacticalEnemy.weapons[0],
    rangedWeapon: undefined,
  });
  assert.ok(spreadDelta.scoreDelta > clumpedDelta.scoreDelta, 'tactical foe spreads out against visible staff caster');
  assert.equal(spreadDelta.insight?.kind, 'spread_area_threat');

  const mindlessSpread = evaluateDestinationTacticalDelta({
    enemy: mindlessEnemy,
    cx: 4,
    cy: 1,
    cz: 0,
    nearestPc: caster,
    hostiles: [caster],
    allies: [ally1, ally2],
    allCombatants: [caster, ally1, ally2, mindlessEnemy],
    tileMap: new Map(),
    profile: mindProfile,
    memory: mem,
    meleeWeapon: mindlessEnemy.weapons[0],
    rangedWeapon: undefined,
  });
  assert.equal(mindlessSpread.scoreDelta, 0, 'mindless creatures ignore area-threat spacing');
}

// 5. SAVE & DAMAGE-TYPE TARGETING: armor silhouette cues + witnessed save outcomes
{
  const heavyKnight = makeActor('pc-knight', 6, 5, 'pc', { wornArmorCategory: 'heavy' });
  const robedMage = makeActor('pc-mage', 6, 6, 'pc', {
    wornArmorCategory: 'unarmored',
    carriedItems: [{ id: 'wand-1', name: 'Wand of Manifold Missiles', quantity: 1 }] as unknown as Combatant['carriedItems'],
  });
  const reflexDebuff: EnemyAbility = {
    name: 'Tangle Snare',
    actions: 2,
    type: 'debuff',
    rangeFt: 30,
    saveType: 'reflex',
    conditionApplied: { name: 'Clumsy', value: 1 },
  } as unknown as EnemyAbility;
  const fortDebuff: EnemyAbility = {
    name: 'Sickening Hex',
    actions: 2,
    type: 'debuff',
    rangeFt: 30,
    saveType: 'fortitude',
    conditionApplied: { name: 'Sickened', value: 1 },
  } as unknown as EnemyAbility;

  const tactician = makeActor('e-mage', 3, 5, 'enemy', {
    intelligenceMod: 4,
    abilities: [fortDebuff, reflexDebuff],
  });
  const mem = createEnemyBattleMemory([tactician, heavyKnight, robedMage]);
  const tacWeights = tacticalWeights(enemyAIProfile(tactician));

  // Public cues: heavy knight expects weaker Reflex, robed mage expects weaker Fortitude
  const knightFacts = getEffectiveFactsForEnemy(mem, tactician.id, heavyKnight);
  const mageFacts = getEffectiveFactsForEnemy(mem, tactician.id, robedMage);
  assert.ok(
    inferSaveVulnerabilityScore(knightFacts, 'reflex', tacWeights) >
      inferSaveVulnerabilityScore(knightFacts, 'fortitude', tacWeights),
    'heavy armor cues Reflex over Fortitude',
  );
  assert.ok(
    inferSaveVulnerabilityScore(mageFacts, 'fortitude', tacWeights) >
      inferSaveVulnerabilityScore(mageFacts, 'will', tacWeights),
    'unarmored caster cues Fortitude over Will',
  );

  // Against solo heavy knight, tactician prefers Reflex ability over Fortitude ability (even though Fort is index 0)
  const vsKnight = decideEnemyAction(tactician, [tactician, heavyKnight], openEncounter, new Map(), 1, [], [], undefined, () => 0, mem);
  assert.equal(vsKnight.type, 'ability');
  assert.equal(vsKnight.abilityIndex, 1, 'selects Reflex save ability against heavy-armored knight');
  assert.equal(vsKnight.tacticalInsight?.kind, 'exploit_weak_save');

  // If knight is later witnessed critically failing Fortitude and succeeding Reflex, witnessed evidence overrides silhouette cue!
  let updated = recordPublicCombatObservation(mem, { kind: 'save_outcome', targetId: heavyKnight.id, saveType: 'fortitude', degree: 'criticalFailure' }, [tactician, heavyKnight]);
  updated = recordPublicCombatObservation(updated, { kind: 'save_outcome', targetId: heavyKnight.id, saveType: 'reflex', degree: 'criticalSuccess' }, [tactician, heavyKnight]);
  const vsKnightAfter = decideEnemyAction(tactician, [tactician, heavyKnight], openEncounter, new Map(), 1, [], [], undefined, () => 0, updated);
  assert.equal(vsKnightAfter.type, 'ability');
  assert.equal(vsKnightAfter.abilityIndex, 0, 'witnessed save outcomes override initial armor assumptions');

  // Weapon weakness evaluation
  const coldSword = makeWeapon({ id: 'cold', name: 'Frost Sword', damageType: 'cold' });
  const weakMem = recordPublicCombatObservation(mem, { kind: 'damage_response', targetId: heavyKnight.id, damageType: 'cold', response: 'weak' }, [tactician, heavyKnight]);
  const wepEval = evaluateWeaponForTarget(tactician, coldSword, heavyKnight, enemyAIProfile(tactician), weakMem);
  assert.ok(wepEval.scoreDelta > 0 && wepEval.insight?.kind === 'exploit_damage_type');
}

// 6. ALLY CAPABILITY AWARENESS: immune ally in AoE & screening fragile allied caster
{
  const fireCaster = makeActor('e-pyro', 2, 5, 'enemy', { intelligenceMod: 3 });
  const fireImmuneAlly = makeActor('e-efreeti', 6, 5, 'enemy', { immunities: ['fire'] });
  const normalAlly = makeActor('e-bandit', 6, 5, 'enemy', { immunities: [] });
  const pc1 = makeActor('pc-1', 6, 4, 'pc');
  const fireBurst: EnemyAbility = {
    name: 'Fire Burst',
    actions: 2,
    type: 'aoe',
    areaShape: 'burst',
    areaRadiusFt: 10,
    damageType: 'fire',
    saveType: 'reflex',
  } as unknown as EnemyAbility;
  const mem = createEnemyBattleMemory([fireCaster, fireImmuneAlly, normalAlly, pc1]);
  const profile = enemyAIProfile(fireCaster);

  const scoreImmuneAlly = evaluateAbilityTacticalScore(fireCaster, fireBurst, [pc1], [fireImmuneAlly], profile, mem);
  const scoreNormalAlly = evaluateAbilityTacticalScore(fireCaster, fireBurst, [pc1], [normalAlly], profile, mem);
  assert.ok(scoreImmuneAlly.score > scoreNormalAlly.score, 'higher score when caught ally is immune to the AoE damage type');
}

// 7. SHARED-LANGUAGE COMBAT BARKS, LANGUAGE VISIBILITY, COOLDOWN & MEMORY RELAY
{
  const bosun = makeActor('e-bosun', 3, 5, 'enemy', {
    name: 'Bosun Vex',
    intelligenceMod: 2,
    languages: ['Common', 'Thalassic'],
  });
  const diver = makeActor('e-diver', 5, 5, 'enemy', {
    name: 'Reef Diver',
    intelligenceMod: 1,
    languages: ['Thalassic'],
  });
  const beast = makeActor('e-shark', 4, 5, 'enemy', {
    name: 'Reef Shark',
    traits: ['animal'],
    intelligenceMod: -4,
    languages: [],
  });
  const pcCommonOnly = makeActor('pc-1', 7, 5, 'pc', {
    name: 'Valeros',
    languages: ['Common'],
  });
  const pcSpeaksThalassic = makeActor('pc-2', 7, 6, 'pc', {
    name: 'Naiad',
    languages: ['Common', 'Thalassic'],
  });

  assert.deepEqual(sharedLanguages(bosun, diver), ['thalassic']);
  assert.deepEqual(sharedLanguages(bosun, beast), []);
  assert.equal(partyUnderstandsLanguage('thalassic', [bosun, diver, pcCommonOnly]), false);
  assert.equal(partyUnderstandsLanguage('thalassic', [bosun, diver, pcCommonOnly, pcSpeaksThalassic]), true);

  // Bosun witnesses Valeros's fire immunity (only bosun is witness)
  let mem = createEnemyBattleMemory([bosun, diver, pcCommonOnly]);
  mem = recordPublicCombatObservation(
    mem,
    { kind: 'damage_response', targetId: pcCommonOnly.id, damageType: 'fire', response: 'immune', witnessIds: [bosun.id] },
    [bosun, diver, pcCommonOnly],
  );
  assert.equal(getEffectiveFactsForEnemy(mem, diver.id, pcCommonOnly).damageResponses.fire, undefined, 'diver does not know yet before bark relay');

  // Party does NOT speak Thalassic -> bark shows Language · Tone + non-translated behavioral cue (and DM gmDetail holds translation)
  const obscuredBark = selectEnemyCombatBark({
    speaker: bosun,
    profile: enemyAIProfile(bosun),
    insight: { kind: 'avoid_resistance', targetId: pcCommonOnly.id, damageType: 'fire', priority: 10 },
    combatants: [bosun, diver, pcCommonOnly],
    memory: mem,
    round: 1,
    nowMs: 1000,
    random: () => 0.1,
  });
  assert.ok(obscuredBark, 'bosun barks to Thalassic-speaking ally');
  assert.equal(obscuredBark.bubble.language, 'Thalassic');
  assert.equal(obscuredBark.bubble.understoodByParty, false);
  assert.ok(!obscuredBark.bubble.displayText.toLowerCase().includes('fire'), 'obscured bark does not leak translated damage type');
  assert.ok(obscuredBark.logEntry.gmDetail?.includes('fire'), 'DM mode retains full translated bark');
  assert.equal(obscuredBark.logEntry.isBark, true);
  assert.equal(obscuredBark.logEntry.barkTone, obscuredBark.bubble.tone);

  // Memory relay: Reef Diver now knows Valeros is immune to fire because Bosun called it out in Thalassic!
  assert.equal(
    getEffectiveFactsForEnemy(obscuredBark.updatedMemory, diver.id, pcCommonOnly).damageResponses.fire,
    'immune',
    'shared-language bark relays witnessed tactical facts to listening ally',
  );

  // Cooldown: same speaker cannot spam a second bark in the same round
  const spamBark = selectEnemyCombatBark({
    speaker: bosun,
    profile: enemyAIProfile(bosun),
    insight: { kind: 'spread_area_threat', targetId: pcCommonOnly.id, priority: 10 },
    combatants: [bosun, diver, pcCommonOnly],
    memory: obscuredBark.updatedMemory,
    round: 1,
    nowMs: 1200,
  });
  assert.equal(spamBark, undefined, 'per-round cooldown prevents bark spam');

  // When a conscious PC speaks Thalassic -> full translated bark is shown
  const understoodBark = selectEnemyCombatBark({
    speaker: bosun,
    profile: enemyAIProfile(bosun),
    insight: { kind: 'avoid_resistance', targetId: pcCommonOnly.id, damageType: 'fire', priority: 10 },
    combatants: [bosun, diver, pcCommonOnly, pcSpeaksThalassic],
    memory: mem,
    round: 2,
    nowMs: 2000,
  });
  assert.ok(understoodBark);
  assert.equal(understoodBark.bubble.understoodByParty, true);
  assert.ok(understoodBark.bubble.displayText.toLowerCase().includes('fire'), 'translated bark reveals tactical callout when party speaks the language');

  // No shared language with allies -> no coordination bark emitted
  const soloOrBeastBark = selectEnemyCombatBark({
    speaker: bosun,
    profile: enemyAIProfile(bosun),
    insight: { kind: 'avoid_resistance', targetId: pcCommonOnly.id, damageType: 'fire', priority: 10 },
    combatants: [bosun, beast, pcCommonOnly],
    memory: mem,
    round: 1,
    nowMs: 3000,
  });
  assert.equal(soloOrBeastBark, undefined, 'no bark when no ally shares a language');
}

// 8. RECEIPT SYNC: syncEnemyMemoryFromReceipts automatically captures reactions, AoEs, saves & damage responses
{
  const pc = makeActor('pc-hero', 5, 5, 'pc');
  const enemy = makeActor('e-guard', 2, 5, 'enemy', { intelligenceMod: 2 });
  const initial = createEnemyBattleMemory([pc, enemy]);
  const fakeReceipt = {
    status: 'completed',
    revision: 1,
    request: { id: 'tx-1', actorId: pc.id, actionId: 'spell:fireball', targetIds: [enemy.id] },
    changes: [],
    issues: [],
    trace: [],
    events: [
      {
        id: 'ev-1',
        type: 'action.started',
        transactionId: 'tx-1',
        actorId: pc.id,
        actionId: 'spell:fireball',
        targetIds: [enemy.id],
        data: { areaRadiusFt: 20, damageType: 'fire' },
      },
      {
        id: 'ev-2',
        type: 'check.degree',
        transactionId: 'tx-1',
        actorId: pc.id,
        actionId: 'spell:fireball',
        targetIds: [pc.id],
        data: { saveType: 'reflex', degree: 'criticalFailure', subjectId: pc.id },
      },
      {
        id: 'ev-3',
        type: 'damage.after',
        transactionId: 'tx-1',
        actorId: enemy.id,
        actionId: 'basic:strike',
        targetIds: [pc.id],
        data: { targetId: pc.id, damageType: 'cold', weaknessApplied: 5 },
      },
    ],
  } as unknown as TransactionReceipt;

  const synced = syncEnemyMemoryFromReceipts(initial, [fakeReceipt], [pc, enemy]);
  assert.equal(synced.lastReceiptIndex, 1);
  const facts = getEffectiveFactsForEnemy(synced, enemy.id, pc);
  assert.equal(facts.witnessedAreaRadiusFt, 20);
  assert.equal(facts.saveOutcomes.reflex?.weakSignals, 2);
  assert.equal(facts.damageResponses.cold, 'weak');
}

// 9. HIERARCHICAL BARKS: big level gaps yield orders vs requests and govern follow likelihood
{
  assert.equal(classifyBarkHierarchy(6, 3), 'order');
  assert.equal(classifyBarkHierarchy(4, 3), 'advice');
  assert.equal(classifyBarkHierarchy(3, 3), 'advice');
  assert.equal(classifyBarkHierarchy(3, 4), 'advice');
  assert.equal(classifyBarkHierarchy(2, 5), 'request');

  const boss = makeActor('e-boss', 4, 5, 'enemy', {
    name: 'Captain Dread',
    level: 6,
    intelligenceMod: 2,
    languages: ['Common'],
    weapons: [makeWeapon({ id: 'boss-blade', name: 'Cutlass', attackBonus: 14 })],
  });
  const grunt = makeActor('e-grunt', 5, 5, 'enemy', {
    name: 'Deckhand',
    level: 2,
    intelligenceMod: 0,
    languages: ['Common'],
    weapons: [makeWeapon({ id: 'grunt-club', name: 'Club', attackBonus: 8 })],
  });
  const peer = makeActor('e-peer', 5, 6, 'enemy', {
    name: 'First Mate',
    level: 5,
    intelligenceMod: 1,
    languages: ['Common'],
  });
  const pcHealer = makeActor('pc-healer', 6, 5, 'pc', { name: 'Kyra', languages: ['Common'] });
  const pcTank = makeActor('pc-tank', 5, 4, 'pc', { name: 'Valeros', languages: ['Common'] });

  const orderProb = computeDirectiveComplianceProbability(boss, grunt, 'focus_healer');
  const peerProb = computeDirectiveComplianceProbability(boss, peer, 'focus_healer');
  const requestProb = computeDirectiveComplianceProbability(grunt, boss, 'focus_healer');
  assert.equal(orderProb.stance, 'order');
  assert.equal(peerProb.stance, 'advice');
  assert.equal(requestProb.stance, 'request');
  assert.ok(
    orderProb.probability > peerProb.probability && peerProb.probability > requestProb.probability,
    `expected order (${orderProb.probability}) > advice (${peerProb.probability}) > request (${requestProb.probability})`,
  );

  // At the exact same mid roll (0.55):
  // - Grunt obeys Boss's ORDER and locks onto Kyra (the ordered healer) over equally adjacent Valeros!
  const baseMem = createEnemyBattleMemory([boss, grunt, pcHealer, pcTank]);
  const bossOrder = selectEnemyCombatBark({
    speaker: boss,
    profile: enemyAIProfile(boss),
    insight: { kind: 'focus_healer', targetId: pcHealer.id, priority: 10 },
    combatants: [boss, grunt, pcHealer, pcTank],
    memory: baseMem,
    round: 1,
    nowMs: 5000,
    random: () => 0.55,
  });
  assert.ok(bossOrder);
  assert.equal(bossOrder.stance, 'order');
  assert.equal(bossOrder.bubble.stance, 'order');
  assert.equal(bossOrder.bubble.tone, 'Order');
  assert.equal(bossOrder.logEntry.action, 'Common · Order');
  assert.equal(bossOrder.listenerOutcomes[0]?.accepted, true, 'subordinate follows superior order at roll 0.55');

  const gruntDecision = decideEnemyAction(
    grunt,
    [boss, grunt, pcHealer, pcTank],
    openEncounter,
    new Map(),
    1,
    [],
    [],
    undefined,
    () => 0,
    bossOrder.updatedMemory,
  );
  assert.equal(gruntDecision.type, 'strike');
  assert.equal(gruntDecision.targetId, pcHealer.id, 'grunt executes boss focus-healer order');

  // - Conversely, at the exact same roll (0.55), Boss declines Grunt's REQUEST (no directive applied)
  const gruntRequest = selectEnemyCombatBark({
    speaker: grunt,
    profile: enemyAIProfile(grunt),
    insight: { kind: 'focus_healer', targetId: pcHealer.id, priority: 10 },
    combatants: [boss, grunt, pcHealer, pcTank],
    memory: baseMem,
    round: 1,
    nowMs: 5100,
    random: () => 0.55,
  });
  assert.ok(gruntRequest);
  assert.equal(gruntRequest.stance, 'request');
  assert.equal(gruntRequest.bubble.stance, 'request');
  assert.equal(gruntRequest.bubble.tone, 'Request');
  assert.equal(gruntRequest.logEntry.action, 'Common · Request');
  assert.equal(gruntRequest.listenerOutcomes[0]?.accepted, false, 'higher-level superior declines subordinate request at roll 0.55');

  // - When roll is low (0.1), Boss DOES accept Grunt's request
  const gruntRequestAccepted = selectEnemyCombatBark({
    speaker: grunt,
    profile: enemyAIProfile(grunt),
    insight: { kind: 'focus_healer', targetId: pcHealer.id, priority: 10 },
    combatants: [boss, grunt, pcHealer, pcTank],
    memory: baseMem,
    round: 2,
    nowMs: 5200,
    random: () => 0.1,
  });
  assert.equal(gruntRequestAccepted?.listenerOutcomes[0]?.accepted, true, 'superior can still accept a subordinate request on a favorable roll');

  // - Mixed-level squad: Lieutenant (Lv 4) barking to Grunt (Lv 1) AND Boss (Lv 7) resolves each listener's own hierarchy!
  const lieutenant = makeActor('e-lt', 4, 6, 'enemy', { name: 'Lt. Vane', level: 4, intelligenceMod: 2, languages: ['Common'] });
  const lowGrunt = makeActor('e-low', 5, 6, 'enemy', { name: 'Swab', level: 1, intelligenceMod: 0, languages: ['Common'] });
  const highBoss = makeActor('e-high', 3, 6, 'enemy', { name: 'Admiral', level: 7, intelligenceMod: 3, languages: ['Common'] });
  const mixedBark = selectEnemyCombatBark({
    speaker: lieutenant,
    profile: enemyAIProfile(lieutenant),
    insight: { kind: 'spread_area_threat', targetId: pcHealer.id, priority: 10 },
    combatants: [lieutenant, lowGrunt, highBoss, pcHealer],
    memory: createEnemyBattleMemory([lieutenant, lowGrunt, highBoss, pcHealer]),
    round: 1,
    nowMs: 5300,
    random: () => 0.55,
  });
  assert.ok(mixedBark);
  const gruntOutcome = mixedBark.listenerOutcomes.find((o) => o.listenerId === lowGrunt.id);
  const bossOutcome = mixedBark.listenerOutcomes.find((o) => o.listenerId === highBoss.id);
  assert.equal(gruntOutcome?.stance, 'order');
  assert.equal(gruntOutcome?.accepted, true);
  assert.equal(bossOutcome?.stance, 'request');
  assert.equal(bossOutcome?.accepted, false);
}

// 10. MULTI-ACTION 3-ACTION PLANNING: Step -> Ranged Strike, Debuff -> Strike, and 3rd-action Raise Shield / Step
{
  const fighter = makeActor('pc-rs-fighter', 5, 5, 'pc', {
    name: 'Valeros',
    weapons: [makeWeapon({ id: 'longsword', reachFt: 5 })],
  });
  const archer = makeActor('e-archer', 6, 5, 'enemy', {
    name: 'Tactical Sniper',
    intelligenceMod: 3,
    tactics: 'ranged_skirmisher',
    actionsRemaining: 3,
    attacksThisTurn: 0,
    weapons: [
      makeWeapon({
        id: 'shortbow',
        name: 'Shortbow',
        isRanged: true,
        rangeIncrementFt: 60,
        reload: 0,
        loaded: true,
        damageType: 'piercing',
      }),
    ],
  });
  let mem = createEnemyBattleMemory([fighter, archer]);
  mem = recordPublicCombatObservation(
    mem,
    { kind: 'reaction_triggered', actorId: fighter.id, reactionType: 'reactive_strike', reachFt: 5, witnessIds: [archer.id] },
    [fighter, archer],
  );
  const stepFirst = decideEnemyAction(
    archer,
    [fighter, archer],
    openEncounter,
    new Map(),
    1,
    [],
    [],
    undefined,
    () => 0,
    mem,
  );
  assert.equal(stepFirst.type, 'move', 'archer chooses movement first before firing');
  assert.equal(stepFirst.moveMode, 'step', 'archer chooses native Step to escape witnessed Reactive Strike safely');
  assert.ok(
    Math.max(Math.abs((stepFirst.destX ?? 6) - fighter.x), Math.abs((stepFirst.destY ?? 5) - fighter.y)) >= 2,
    'Step moves outside 5 ft reach before ranged Strikes',
  );

  // Debuff (1◆) -> Strike (1◆) -> Strike (1◆): planner orders Debuff BEFORE Strike for synergy
  const hexer = makeActor('e-hexer', 6, 5, 'enemy', {
    name: 'Hexblade Tactician',
    intelligenceMod: 3,
    actionsRemaining: 3,
    attacksThisTurn: 0,
    weapons: [makeWeapon({ id: 'rapier', name: 'Rapier', attackBonus: 11 })],
    abilities: [
      {
        name: 'Rattling Glare',
        type: 'debuff',
        actions: 1,
        rangeFt: 30,
        saveType: 'will',
        dc: 18,
        conditionApplied: { name: 'Frightened', value: 1 },
      } as EnemyAbility,
    ],
  });
  const debuffFirst = decideEnemyAction(
    hexer,
    [fighter, hexer],
    openEncounter,
    new Map(),
    1,
    [],
    [],
    undefined,
    () => 0,
    createEnemyBattleMemory([fighter, hexer]),
  );
  assert.equal(debuffFirst.type, 'ability', 'sapient hexer opens with 1-action Debuff before Striking');
  assert.equal(debuffFirst.targetId, fighter.id);

  // 3rd-action discipline after 2 Strikes (MAP -10): shielded sapient frontliner raises shield natively
  const shieldedGuard = makeActor('e-shield-guard', 6, 5, 'enemy', {
    name: 'Shield Captain',
    intelligenceMod: 2,
    actionsRemaining: 1,
    attacksThisTurn: 2,
    shieldHeld: true,
    shield: {
      name: 'Steel Shield',
      acBonus: 2,
      hardness: 5,
      maxHp: 20,
      currentHp: 20,
    },
    weapons: [makeWeapon({ id: 'sword', attackBonus: 10 })],
  });
  const thirdActionShield = decideEnemyAction(
    shieldedGuard,
    [fighter, shieldedGuard],
    openEncounter,
    new Map(),
    1,
    [],
    [],
    undefined,
    () => 0,
    createEnemyBattleMemory([fighter, shieldedGuard]),
  );
  assert.equal(thirdActionShield.type, 'raise-shield', 'shielded sapient frontliner uses native Raise a Shield on MAP -10 3rd action');
  const nativeShieldReq = nativeEnemyDecisionRequest('req-shield-1', shieldedGuard, thirdActionShield);
  assert.equal(nativeShieldReq?.actionId, 'basic:raise-shield', 'raise-shield maps to universal native basic:raise-shield request');

  // Unshielded flanked frontliner on 3rd action Steps out of flank instead of swinging at MAP -10
  const flanker1 = makeActor('pc-f1', 5, 5, 'pc');
  const flanker2 = makeActor('pc-f2', 7, 5, 'pc');
  const flankedSoldier = makeActor('e-flanked', 6, 5, 'enemy', {
    name: 'Cornered Mercenary',
    intelligenceMod: 2,
    actionsRemaining: 1,
    attacksThisTurn: 2,
    weapons: [makeWeapon({ id: 'shortsword', attackBonus: 9 })],
  });
  const stepOutOfFlank = decideEnemyAction(
    flankedSoldier,
    [flanker1, flanker2, flankedSoldier],
    openEncounter,
    new Map(),
    1,
    [],
    [],
    undefined,
    () => 0,
    createEnemyBattleMemory([flanker1, flanker2, flankedSoldier]),
  );
  assert.equal(stepOutOfFlank.type, 'move', 'flanked sapient frontliner repositions on 3rd action');
  assert.equal(stepOutOfFlank.moveMode, 'step', 'breaks flank safely via native Step');

  // Mindless creature does NOT use multi-action Raise Shield / Step planning
  const zombieWithShield = makeActor('e-zombie', 6, 5, 'enemy', {
    name: 'Shield Zombie',
    intelligenceMod: -5,
    traits: ['mindless', 'undead'],
    actionsRemaining: 1,
    attacksThisTurn: 2,
    shieldHeld: true,
    shield: {
      name: 'Rotted Shield',
      acBonus: 2,
      hardness: 3,
      maxHp: 12,
      currentHp: 12,
    },
    weapons: [makeWeapon({ id: 'claw', attackBonus: 7 })],
  });
  const mindlessThird = decideEnemyAction(
    zombieWithShield,
    [fighter, zombieWithShield],
    openEncounter,
    new Map(),
    1,
    [],
    [],
    undefined,
    () => 0,
    createEnemyBattleMemory([fighter, zombieWithShield]),
  );
  assert.notEqual(mindlessThird.type, 'raise-shield', 'mindless creatures do not use sapient shield-raising third-action plans');
}

// 11. EXTENSIBLE THIRD-ACTION HOOKS: all 14 builtin hooks are live + custom hook/request registration restores cleanly
{
  const allHooks = listEnemyThirdActionHooks({ includeUnimplemented: true });
  const implementedHooks = listEnemyThirdActionHooks({ includeUnimplemented: false });
  assert.equal(
    allHooks.length,
    implementedHooks.length,
    'all registered built-in third-action hooks are implemented with no pending stubs left',
  );
  for (const liveKind of [
    'raise-shield',
    'step',
    'demoralize',
    'feint',
    'take-cover',
    'hide',
    'seek',
    'aid',
    'trip',
    'shove',
    'grapple',
    'disarm',
    'recall-knowledge',
    'battle-medicine',
  ] as const) {
    const slot = implementedHooks.find((h) => h.kind === liveKind);
    assert.ok(slot, `live third-action hook is registered for ${liveKind}`);
    assert.equal(slot?.implemented, true, `hook ${liveKind} is live`);
    if (liveKind !== 'step') {
      assert.equal(
        hasNativeEnemyThirdActionRequest(liveKind),
        true,
        `universal native ActionRequest builder is registered for ${liveKind}`,
      );
    }
  }

  // Custom hook & request overrides still plug in cleanly and restore prior hooks on unregister
  const unregisterHook = registerEnemyThirdActionHook({
    id: 'test:custom-setup',
    kind: 'custom',
    role: 'setup',
    implemented: true,
    minTier: 'baseline_sapient',
    isEligible: (ctx) => ctx.actionsLeft >= 1,
    propose: (ctx) => [
      {
        hookId: 'test:custom-setup',
        kind: 'custom',
        role: 'setup',
        decision: {
          type: 'third-action',
          targetId: ctx.nearestPc.id,
          thirdActionHookId: 'test:custom-setup',
          thirdAction: { kind: 'custom', hookId: 'test:custom-setup' },
        },
        cost: 1,
        immediateScore: 22,
        appliesDebuffToId: ctx.nearestPc.id,
        preStrikeSynergyBonus: 7,
      },
    ],
  });
  const unregisterReq = registerNativeEnemyThirdActionRequest('custom', (id, actor, d) => ({
    id,
    actorId: actor.id,
    actionId: 'basic:demoralize',
    targetIds: d.targetId ? [d.targetId] : [],
  }));

  try {
    assert.equal(hasNativeEnemyThirdActionRequest('custom'), true);
    const pc = makeActor('pc-hook-target', 5, 5, 'pc');
    const customActor = makeActor('e-custom-hook', 6, 5, 'enemy', {
      name: 'Bandit Enforcer',
      intelligenceMod: 2,
      actionsRemaining: 3,
      attacksThisTurn: 0,
      weapons: [makeWeapon({ id: 'mace', attackBonus: 10 })],
    });
    const decision = decideEnemyAction(
      customActor,
      [pc, customActor],
      openEncounter,
      new Map(),
      1,
      [],
      [],
      undefined,
      () => 0,
      createEnemyBattleMemory([pc, customActor]),
    );
    assert.equal(decision.type, 'third-action', 'custom setup hook opens the 3-action sequence before Striking');
    assert.equal(decision.thirdAction?.kind, 'custom');
    const req = nativeEnemyDecisionRequest('req-custom-1', customActor, decision);
    assert.equal(req?.actionId, 'basic:demoralize', 'third-action decision resolves through registered native request builder');
    assert.deepEqual(req?.targetIds, [pc.id]);
  } finally {
    unregisterHook();
    unregisterReq();
  }
  assert.equal(hasNativeEnemyThirdActionRequest('custom'), false, 'unregister cleans up custom native request hook');
}

// 12. TEAM-PLACED HAZARD AWARENESS: defenders know their own encounter traps from Round 1 without revealing them to PCs
{
  const pc = makeActor('pc-advancing', 2, 5, 'pc');
  const defender = makeActor('e-defender', 6, 5, 'enemy', {
    name: 'Trapwise Sentry',
    intelligenceMod: 2,
    speedFt: 25,
    actionsRemaining: 3,
    weapons: [makeWeapon({ id: 'spear', reachFt: 5 })],
  });
  const mindless = makeActor('e-mindless-walker', 6, 5, 'enemy', {
    name: 'Skeleton',
    intelligenceMod: -5,
    traits: ['mindless', 'undead'],
    speedFt: 25,
    actionsRemaining: 3,
    weapons: [makeWeapon({ id: 'scimitar', reachFt: 5 })],
  });

  const hazardMap = new Map<string, GridTile>([
    [
      '5,5',
      {
        x: 5,
        y: 5,
        terrain: 'hazard',
        hazardKind: 'trap',
        hazardName: 'Hidden Pit Trap',
      } as GridTile,
    ],
  ]);

  // Zero receipts/triggers: team hazard is already known to defenders
  const memActive = createEnemyBattleMemory([pc, defender], hazardMap, false);
  assert.equal(getKnownHazardKeysForEnemy(memActive, hazardMap, false).has('5,5'), true, 'defenders know their own placed hazard from Round 1');
  assert.equal(getKnownHazardKeysForEnemy(memActive, hazardMap, true).has('5,5'), false, 'disabled encounter hazards are ignored');

  const hazardDelta = evaluateDestinationTacticalDelta({
    enemy: defender,
    cx: 5,
    cy: 5,
    cz: 0,
    nearestPc: pc,
    hostiles: [pc],
    allies: [],
    allCombatants: [pc, defender],
    tileMap: hazardMap,
    profile: enemyAIProfile(defender),
    memory: memActive,
    meleeWeapon: defender.weapons[0],
    rangedWeapon: undefined,
    round: 1,
    pathKeys: ['6,5', '5,5'],
    hazardsDisabled: false,
  });
  const safeSideDelta = evaluateDestinationTacticalDelta({
    enemy: defender,
    cx: 5,
    cy: 4,
    cz: 0,
    nearestPc: pc,
    hostiles: [pc],
    allies: [],
    allCombatants: [pc, defender],
    tileMap: hazardMap,
    profile: enemyAIProfile(defender),
    memory: memActive,
    meleeWeapon: defender.weapons[0],
    rangedWeapon: undefined,
    round: 1,
    pathKeys: ['6,5', '5,4'],
    hazardsDisabled: false,
  });
  assert.ok(hazardDelta.scoreDelta < safeSideDelta.scoreDelta - 20, 'sapient defender strongly penalizes stepping on its team hazard');

  // When hazards are disabled, penalty vanishes
  const disabledDelta = evaluateDestinationTacticalDelta({
    enemy: defender,
    cx: 5,
    cy: 5,
    cz: 0,
    nearestPc: pc,
    hostiles: [pc],
    allies: [],
    allCombatants: [pc, defender],
    tileMap: hazardMap,
    profile: enemyAIProfile(defender),
    memory: createEnemyBattleMemory([pc, defender], hazardMap, true),
    meleeWeapon: defender.weapons[0],
    rangedWeapon: undefined,
    round: 1,
    pathKeys: ['6,5', '5,5'],
    hazardsDisabled: true,
  });
  assert.ok(disabledDelta.scoreDelta > hazardDelta.scoreDelta + 20, 'disabled hazards no longer deter movement');

  // Mindless creature does not avoid team hazards
  const mindlessHazardDelta = evaluateDestinationTacticalDelta({
    enemy: mindless,
    cx: 5,
    cy: 5,
    cz: 0,
    nearestPc: pc,
    hostiles: [pc],
    allies: [],
    allCombatants: [pc, mindless],
    tileMap: hazardMap,
    profile: enemyAIProfile(mindless),
    memory: memActive,
    meleeWeapon: mindless.weapons[0],
    rangedWeapon: undefined,
    round: 1,
    pathKeys: ['6,5', '5,5'],
    hazardsDisabled: false,
  });
  assert.equal(mindlessHazardDelta.scoreDelta, 0, 'mindless enemies ignore team hazard avoidance');
}

// 13. CHAIN-OF-COMMAND MORALE: dropping the leader cancels orders, rattles subordinates, and triggers one leader_down bark
{
  const boss = makeActor('e-cmd-boss', 4, 5, 'enemy', {
    name: 'Captain Vex',
    level: 6,
    intelligenceMod: 3,
    languages: ['Thalassic'],
  });
  const lieutenant = makeActor('e-cmd-lt', 5, 5, 'enemy', {
    name: 'First Mate Korr',
    level: 4,
    intelligenceMod: 2,
    languages: ['Thalassic'],
  });
  const grunt = makeActor('e-cmd-grunt', 5, 6, 'enemy', {
    name: 'Deckhand',
    level: 1,
    intelligenceMod: 0,
    languages: ['Thalassic'],
  });
  const pc = makeActor('pc-cmd-hero', 7, 5, 'pc', {
    name: 'Valeros',
    languages: ['Common'],
  });

  // Round 1: Boss is commander and issues an order to focus Valeros
  let mem = createEnemyBattleMemory([boss, lieutenant, grunt, pc]);
  assert.equal(mem.commandState.activeLeaderId, boss.id);
  const bossOrder = selectEnemyCombatBark({
    speaker: boss,
    profile: enemyAIProfile(boss),
    insight: { kind: 'focus_healer', targetId: pc.id, priority: 10 },
    combatants: [boss, lieutenant, grunt, pc],
    memory: mem,
    round: 1,
    nowMs: 1000,
    random: () => 0.1,
  });
  assert.ok(bossOrder);
  mem = bossOrder.updatedMemory;
  assert.ok(getActiveDirectivesForEnemy(mem, grunt.id, 1).length > 0, 'grunt holds boss directive before boss falls');

  // Round 2: Boss is defeated -> directives from boss cleared, squad is rattled, leader_down bark fires ONCE
  const defeatedBoss = { ...boss, currentHp: 0, defeated: true };
  mem = refreshEnemyCommandState(mem, [defeatedBoss, lieutenant, grunt, pc], 2);
  assert.equal(getActiveDirectivesForEnemy(mem, grunt.id, 2).length, 0, 'fallen commander directives are cancelled');
  assert.equal(isEnemySquadRattled(mem, grunt.id, 2), true, 'surviving subordinate is rattled after commander falls');
  assert.equal(mem.commandState.activeLeaderId, lieutenant.id, 'highest-level surviving sapient lieutenant assumes command');

  // Rattled squad has dampened coordination weights
  const normalWeights = tacticalWeights(enemyAIProfile(grunt));
  const rattledWeights = effectiveTacticalWeights(enemyAIProfile(grunt), mem, grunt.id, 2);
  assert.ok(rattledWeights.allyCoordination < normalWeights.allyCoordination, 'rattled subordinates have lower allyCoordination');

  // One-time language-gated leader_down bark (party only speaks Common -> obscured Thalassic alarmed bark)
  const downBark1 = selectLeaderDownBark({
    speaker: grunt,
    profile: enemyAIProfile(grunt),
    combatants: [defeatedBoss, lieutenant, grunt, pc],
    memory: mem,
    round: 2,
    nowMs: 2000,
  });
  assert.ok(downBark1, 'first surviving sapient speaker calls out commander falling');
  assert.equal(downBark1.bubble.language, 'Thalassic');
  assert.equal(downBark1.bubble.understoodByParty, false, 'leader_down bark obeys party language visibility');
  assert.equal(downBark1.bubble.tone, 'Alarmed');

  // Second speaker does NOT repeat the same leader_down alert
  const downBark2 = selectLeaderDownBark({
    speaker: lieutenant,
    profile: enemyAIProfile(lieutenant),
    combatants: [defeatedBoss, lieutenant, grunt, pc],
    memory: downBark1.updatedMemory,
    round: 2,
    nowMs: 2200,
  });
  assert.equal(downBark2, undefined, 'leader_down alert fires only once per fallen leader');

  // Surviving lieutenant rallies the grunt with a fresh order -> clears rattled state for that listener
  const rallyOrder = selectEnemyCombatBark({
    speaker: lieutenant,
    profile: enemyAIProfile(lieutenant),
    insight: { kind: 'coordinate_flank', targetId: pc.id, priority: 10 },
    combatants: [defeatedBoss, lieutenant, grunt, pc],
    memory: downBark1.updatedMemory,
    round: 2,
    nowMs: 2400,
    random: () => 0.1,
  });
  assert.ok(rallyOrder);
  assert.equal(
    isEnemySquadRattled(rallyOrder.updatedMemory, grunt.id, 2),
    false,
    'accepted rallying order from surviving lieutenant clears rattled morale state',
  );
}

// 14. END-TO-END UNIVERSAL NATIVE RESOLUTION FOR ALL 10 NEW THIRD ACTIONS
{
  const makeGeometry = (
    turnOwnerId: string,
    tileMap: Map<string, GridTile> = new Map(),
    round = 1,
  ): GroundGeometry => ({
    encounter: openEncounter,
    tileMap,
    strike: {
      encounter: openEncounter,
      tileMap,
      round,
      turnOwnerId,
      lightSources: [],
      darknessZones: [],
      nowSeconds: 0,
    },
  });

  const baseSkills = {
    acrobatics: 4,
    arcana: 4,
    athletics: 4,
    crafting: 4,
    deception: 4,
    diplomacy: 4,
    intimidation: 4,
    medicine: 4,
    nature: 4,
    occultism: 4,
    performance: 4,
    religion: 4,
    society: 4,
    stealth: 4,
    survival: 4,
    thievery: 4,
  };

  const makeRichActor = (
    id: string,
    x: number,
    y: number,
    side: Combatant['side'],
    extra: Partial<Combatant> = {},
  ): Combatant =>
    makeActor(id, x, y, side, {
      perception: 7,
      saves: { fortitude: 6, reflex: 6, will: 6 },
      skills: { ...baseSkills, ...(extra.skills ?? {}) },
      ...extra,
    });

  const runAndReplay = (
    combatants: Combatant[],
    req: NonNullable<ReturnType<typeof nativeEnemyDecisionRequest>>,
    geom: GroundGeometry,
    rollValue: number,
  ) => {
    const snap = initialCombatantSnapshot(combatants);
    const out = dispatchCombatAction(snap, req, 0, geom, { next: () => rollValue });
    assert.equal(out.route.route, 'resolver', `${req.actionId} routes through universal resolver`);
    if (out.route.route !== 'resolver') throw Error('Expected resolver route');
    assert.equal(out.route.result.status, 'completed', `${req.actionId} completes cleanly through ActionResolver`);
    const replayed = out.snapshot.receipts.reduce(
      (state, r) =>
        applyChanges(
          state,
          r.changes,
          (s, ch) => mutate(s, ch, undefined, geom.strike, geom.tileMap, geom.encounter),
          new Set(),
        ),
      snap.state,
    );
    assert.deepEqual(replayed, out.snapshot.state, `${req.actionId} replays deterministically`);
    return out.snapshot;
  };

  // 14a. Demoralize (planner opener + universal native ActionResolver + deterministic replay)
  {
    const pc = makeRichActor('pc-dem', 5, 5, 'pc', {
      saves: { fortitude: 7, reflex: 6, will: 5 },
      languages: ['Common'],
    });
    const brute = makeRichActor('e-dem', 6, 5, 'enemy', {
      name: 'Intimidating Enforcer',
      level: 3,
      intelligenceMod: 1,
      languages: ['Common'],
      skills: { ...baseSkills, intimidation: 12 },
      weapons: [makeWeapon({ id: 'mace', attackBonus: 10 })],
    });
    const geom = makeGeometry(brute.id);
    const decision = decideEnemyAction(
      brute,
      [pc, brute],
      openEncounter,
      geom.tileMap,
      1,
      [],
      [],
      geom,
      () => 0,
      createEnemyBattleMemory([pc, brute]),
    );
    assert.equal(decision.type, 'third-action', 'intimidating enemy opens with Demoralize before Striking');
    assert.equal(decision.thirdAction?.kind, 'demoralize');
    const req = nativeEnemyDecisionRequest('req-dem-live', brute, decision)!;
    assert.equal(req.actionId, 'basic:demoralize');
    const after = runAndReplay([pc, brute], req, geom, 0.75);
    const pcAfter = after.state.find((c) => c.id === pc.id)!;
    const bruteAfter = after.state.find((c) => c.id === brute.id)!;
    assert.equal(hasCondition(pcAfter, 'Frightened'), true, 'Demoralize applies Frightened');
    assert.equal(bruteAfter.actionsRemaining, 2, 'Demoralize debits 1 action');
    assert.ok(bruteAfter.demoralizedTargetIds?.includes(pc.id), 'Demoralize records temporary immunity');
  }

  // 14b. Feint (tactical rogue opens with Feint before melee Strikes + resolver + replay)
  {
    const pc = makeRichActor('pc-feint', 5, 5, 'pc', { perception: 6 });
    const duelist = makeRichActor('e-feint', 6, 5, 'enemy', {
      name: 'Shadow Duelist',
      level: 3,
      intelligenceMod: 2,
      skills: { ...baseSkills, deception: 13 },
      weapons: [makeWeapon({ id: 'rapier', attackBonus: 11 })],
    });
    const geom = makeGeometry(duelist.id);
    const decision = decideEnemyAction(
      duelist,
      [pc, duelist],
      openEncounter,
      geom.tileMap,
      1,
      [],
      [],
      geom,
      () => 0,
      createEnemyBattleMemory([pc, duelist]),
    );
    assert.equal(decision.type, 'third-action', 'deceptive duelist opens with Feint');
    assert.equal(decision.thirdAction?.kind, 'feint');
    const req = nativeEnemyDecisionRequest('req-feint-live', duelist, decision)!;
    assert.equal(req.actionId, 'basic:feint');
    const after = runAndReplay([pc, duelist], req, geom, 0.7);
    const pcAfter = after.state.find((c) => c.id === pc.id)!;
    const duelistAfter = after.state.find((c) => c.id === duelist.id)!;
    assert.equal(isOffGuardAgainst(pcAfter, duelistAfter, after.state, true).offGuard, true, 'Feint makes target Off-Guard against melee attacks');
  }

  // 14c. Take Cover (3rd action behind cover tile + resolver + replay)
  {
    const coverMap = new Map<string, GridTile>([
      ['7,5', { x: 7, y: 5, terrain: 'cover' } as GridTile],
    ]);
    const archerPc = makeRichActor('pc-cov', 4, 5, 'pc', {
      weapons: [makeWeapon({ id: 'bow', isRanged: true, rangeIncrementFt: 60 })],
    });
    const crossbowman = makeRichActor('e-cov', 8, 5, 'enemy', {
      name: 'Crossbow Sentry',
      level: 2,
      intelligenceMod: 1,
      actionsRemaining: 1,
      attacksThisTurn: 2,
      weapons: [makeWeapon({ id: 'xbow', isRanged: true, rangeIncrementFt: 60, attackBonus: 8 })],
    });
    const geom = makeGeometry(crossbowman.id, coverMap);
    const decision = decideEnemyAction(
      crossbowman,
      [archerPc, crossbowman],
      openEncounter,
      coverMap,
      1,
      [],
      [],
      geom,
      () => 0,
      createEnemyBattleMemory([archerPc, crossbowman], coverMap),
    );
    assert.equal(decision.type, 'third-action', 'ranged sentry in cover Takes Cover on 3rd action');
    assert.equal(decision.thirdAction?.kind, 'take-cover');
    const req = nativeEnemyDecisionRequest('req-cover-live', crossbowman, decision)!;
    assert.equal(req.actionId, 'basic:take-cover');
    const after = runAndReplay([archerPc, crossbowman], req, geom, 0.5);
    const enemyAfter = after.state.find((c) => c.id === crossbowman.id)!;
    assert.equal(hasCondition(enemyAfter, 'Taking Cover'), true, 'Take Cover applies Taking Cover condition');
    assert.equal(enemyAfter.actionsRemaining, 0, 'Take Cover debits 1 action');
  }

  // 14d. Hide (tactical stealthy skirmisher behind cover on 3rd action + secret check + replay)
  {
    const coverMap = new Map<string, GridTile>([
      ['7,5', { x: 7, y: 5, terrain: 'cover' } as GridTile],
    ]);
    const pc = makeRichActor('pc-hide', 4, 5, 'pc', { perception: 6 });
    const sniper = makeRichActor('e-hide', 8, 5, 'enemy', {
      name: 'Gloom Sniper',
      level: 3,
      intelligenceMod: 2,
      tactics: 'ranged_skirmisher',
      actionsRemaining: 1,
      attacksThisTurn: 2,
      skills: { ...baseSkills, stealth: 14 },
      conditions: [{ name: 'Taking Cover' }],
      weapons: [makeWeapon({ id: 'shortbow', isRanged: true, rangeIncrementFt: 60, attackBonus: 10 })],
    });
    const geom = makeGeometry(sniper.id, coverMap);
    const decision = decideEnemyAction(
      sniper,
      [pc, sniper],
      openEncounter,
      coverMap,
      1,
      [],
      [],
      geom,
      () => 0,
      createEnemyBattleMemory([pc, sniper], coverMap),
    );
    assert.equal(decision.type, 'third-action', 'stealthy sniper in cover Hides on 3rd action');
    assert.equal(decision.thirdAction?.kind, 'hide');
    const req = nativeEnemyDecisionRequest('req-hide-live', sniper, decision)!;
    assert.equal(req.actionId, 'basic:hide');
    const after = runAndReplay([pc, sniper], req, geom, 0.7);
    const sniperAfter = after.state.find((c) => c.id === sniper.id)!;
    assert.ok(sniperAfter.conditions.some((c) => c.name === 'Hidden' && c.vsId === pc.id), 'Hide makes enemy Hidden from observer');
  }

  // 14e. Seek (hidden PC within 15 ft -> planner selects seek -> native PACK_SEEK reveals PC)
  {
    const hiddenPc = makeRichActor('pc-seek', 5, 5, 'pc', {
      skills: { ...baseSkills, stealth: 6 },
      conditions: [{ name: 'Hidden', vsId: 'e-seek' }],
    });
    const watcher = makeRichActor('e-seek', 7, 5, 'enemy', {
      name: 'Keen Watchman',
      level: 2,
      intelligenceMod: 1,
      perception: 12,
      actionsRemaining: 3,
      weapons: [makeWeapon({ id: 'halberd', attackBonus: 9 })],
    });
    const geom = makeGeometry(watcher.id);
    const decision = decideEnemyAction(
      watcher,
      [hiddenPc, watcher],
      openEncounter,
      geom.tileMap,
      1,
      [],
      [],
      geom,
      () => 0,
      createEnemyBattleMemory([hiddenPc, watcher]),
    );
    assert.ok(
      (decision.type === 'third-action' && decision.thirdAction?.kind === 'seek') || decision.type === 'pack-seek',
      'enemy facing hidden PC chooses Seek',
    );
    const req = nativeEnemyDecisionRequest('req-seek-live', watcher, decision)!;
    assert.equal(req.actionId, 'creature:pack-animal-seek');
    const after = runAndReplay([hiddenPc, watcher], req, geom, 0.8);
    const pcAfter = after.state.find((c) => c.id === hiddenPc.id)!;
    assert.equal(pcAfter.conditions.some((c) => c.name === 'Hidden' && c.vsId === watcher.id), false, 'Seek reveals Hidden PC to observer');
  }

  // 14f. Aid (tactical subordinate on 3rd action prepares to Aid higher-level captain + replay)
  {
    const pc = makeRichActor('pc-aid', 5, 5, 'pc');
    const captain = makeRichActor('e-aid-boss', 6, 5, 'enemy', {
      name: 'Iron Captain',
      level: 5,
      intelligenceMod: 2,
      weapons: [makeWeapon({ id: 'greatsword', attackBonus: 14 })],
    });
    const spotter = makeRichActor('e-aid-helper', 6, 6, 'enemy', {
      name: 'Tactical Spotter',
      level: 2,
      intelligenceMod: 2,
      actionsRemaining: 1,
      attacksThisTurn: 2,
      reactionAvailable: true,
      weapons: [makeWeapon({ id: 'dagger', attackBonus: 8 })],
    });
    const geom = makeGeometry(spotter.id);
    const decision = decideEnemyAction(
      spotter,
      [pc, captain, spotter],
      openEncounter,
      geom.tileMap,
      1,
      [],
      [],
      geom,
      () => 0,
      createEnemyBattleMemory([pc, captain, spotter]),
    );
    assert.equal(decision.type, 'third-action', 'tactical spotter uses 3rd action to Aid captain');
    assert.equal(decision.thirdAction?.kind, 'aid');
    assert.equal(decision.targetId, captain.id);
    const req = nativeEnemyDecisionRequest('req-aid-live', spotter, decision)!;
    assert.equal(req.actionId, 'basic:aid');
    const after = runAndReplay([pc, captain, spotter], req, geom, 0.5);
    const spotterAfter = after.state.find((c) => c.id === spotter.id)!;
    assert.equal(spotterAfter.preparedAidForId, captain.id, 'Prepare to Aid stores preparedAidForId');
  }

  // 14g. Trip (athletics brawler opens with Trip before allied/own Strikes + MAP + Prone + replay)
  {
    const pc = makeRichActor('pc-trip', 5, 5, 'pc', { saves: { fortitude: 6, reflex: 5, will: 6 } });
    const ally = makeRichActor('e-trip-ally', 5, 6, 'enemy', { name: 'Pack Ally', level: 2, intelligenceMod: 0 });
    const brawler = makeRichActor('e-trip', 6, 5, 'enemy', {
      name: 'Brawler',
      level: 3,
      intelligenceMod: 1,
      skills: { ...baseSkills, athletics: 13 },
      weapons: [makeWeapon({ id: 'club', attackBonus: 10 })],
    });
    const geom = makeGeometry(brawler.id);
    const decision = decideEnemyAction(
      brawler,
      [pc, ally, brawler],
      openEncounter,
      geom.tileMap,
      1,
      [],
      [],
      geom,
      () => 0,
      createEnemyBattleMemory([pc, ally, brawler]),
    );
    assert.equal(decision.type, 'third-action', 'athletics brawler opens with Trip');
    assert.equal(decision.thirdAction?.kind, 'trip');
    const req = nativeEnemyDecisionRequest('req-trip-live', brawler, decision)!;
    assert.equal(req.actionId, 'basic:trip');
    const after = runAndReplay([pc, ally, brawler], req, geom, 0.5);
    const pcAfter = after.state.find((c) => c.id === pc.id)!;
    const brawlerAfter = after.state.find((c) => c.id === brawler.id)!;
    assert.equal(hasCondition(pcAfter, 'Prone'), true, 'Trip knocks PC Prone');
    assert.equal(brawlerAfter.attacksThisTurn, 1, 'Trip advances MAP');
  }

  // 14g-2. Even odds against the standard DC of its own level is enough to Trip for an adjacent ally.
  for (const [level, athletics, trips] of [[0, 4, true], [2, 8, true], [2, 5, true], [2, 4, false], [5, 9, true], [5, 8, false]] as const) {
    const pc = makeRichActor('pc-trip-ordinary', 5, 5, 'pc', { saves: { fortitude: 6, reflex: 5, will: 6 } });
    const ally = makeRichActor('e-pack-ally', 5, 6, 'enemy', { name: 'Pack Ally', level: 2, intelligenceMod: 0 });
    const hunter = makeRichActor('e-pack-hunter', 6, 5, 'enemy', {
      name: 'Pack Hunter',
      level,
      intelligenceMod: 1,
      skills: { ...baseSkills, athletics, intimidation: 0, deception: 0 },
      weapons: [makeWeapon({ id: 'club', attackBonus: 10 })],
    });
    const geom = makeGeometry(hunter.id);
    const decision = decideEnemyAction(
      hunter,
      [pc, ally, hunter],
      openEncounter,
      geom.tileMap,
      1,
      [],
      [],
      geom,
      () => 0,
      createEnemyBattleMemory([pc, ally, hunter]),
    );
    assert.equal(decision.thirdAction?.kind === 'trip', trips, `Athletics +${athletics} at level ${level}: ${JSON.stringify(decision)}`);
  }

  // 14g-3. Animals growl, feint and grab on instinct, only with a real chance, and mostly just bite.
  {
    const near = makeRichActor('pc-prey', 5, 5, 'pc', { saves: { fortitude: 6, reflex: 5, will: 6 } });
    const far = { ...near, id: 'pc-prey-far', x: 2 };
    const beast = (over: Partial<Combatant>) => makeRichActor('e-beast', 6, 5, 'enemy', {
      name: 'Beast', level: 2, intelligenceMod: -4, traits: ['animal'], languages: [],
      skills: {} as Combatant['skills'], weapons: [makeWeapon({ id: 'jaws', attackBonus: 9 })], ...over,
    });
    const kinds = (animal: Combatant, prey: Combatant, tiles?: Map<string, GridTile>) => {
      const geom = makeGeometry(animal.id, tiles), seen = new Set<string>();
      for (let i = 0; i < 20; i++) {
        const d = decideEnemyAction(animal, [prey, animal], openEncounter, geom.tileMap, 1, [], [], geom, () => i / 20, createEnemyBattleMemory([prey, animal]));
        seen.add(d.thirdAction?.kind ?? d.type);
        if (d.thirdAction) assert.ok(nativeEnemyDecisionRequest('req-beast', animal, d), 'animal skill action has a native request');
      }
      return seen;
    };
    const skills = (s: Partial<Combatant['skills']>) => s as Combatant['skills'];
    const only = (seen: Set<string>, ...want: string[]) => assert.deepEqual([...seen].sort(), want.sort());
    only(kinds(beast({ skills: skills({ athletics: 7 }) }), near), 'grapple', 'strike');
    only(kinds(beast({ skills: skills({ athletics: 7 }), attacksThisTurn: 1, actionsRemaining: 2 }), near), 'strike');
    only(kinds(beast({ skills: skills({ deception: 5 }) }), near), 'feint', 'strike');
    // +4 is even odds less one: the missing language (-4) still leaves one in four; +3 does not.
    only(kinds(beast({ skills: skills({ intimidation: 4 }) }), far), 'demoralize', 'move');
    only(kinds(beast({ skills: skills({ intimidation: 3 }) }), far), 'move');
    // Sharing a language removes the penalty, so the same animal tries.
    only(kinds(beast({ skills: skills({ intimidation: 3 }), languages: ['Common'] }), { ...far, languages: ['Common'] }), 'demoralize', 'move');
    only(kinds(beast({ skills: skills({ intimidation: 4 }), attacksThisTurn: 2, actionsRemaining: 1 }), near), 'demoralize', 'strike');
    // Hide needs cover, and is for a last action or prey in reach, not for closing in.
    const brush = new Map<string, GridTile>([['5,5', { x: 5, y: 5, terrain: 'cover' } as GridTile]]);
    const stalker = { skills: skills({ stealth: 9 }), actionsRemaining: 1, conditions: [{ name: 'Taking Cover' as const }] };
    const prowler = { ...far, x: 3 };
    assert.ok(kinds(beast(stalker), prowler, brush).has('hide'), 'a stealthy animal in cover lies in wait with its last action');
    assert.ok(!kinds(beast({ ...stalker, conditions: [] }), prowler).has('hide'), 'no hiding in the open');
    assert.ok(!kinds(beast({ ...stalker, skills: skills({ stealth: 4 }) }), prowler, brush).has('hide'), 'worse than even odds');
    assert.ok(!kinds(beast({ ...stalker, actionsRemaining: 3 }), prowler, brush).has('hide'), 'closes in while it has the actions');
    assert.ok(!kinds(beast({ ...stalker, conditions: [...stalker.conditions, { name: 'Hidden', vsId: prowler.id }] }), prowler, brush).has('hide'), 'already hidden');
    const scared = beast({ skills: skills({ intimidation: 12 }) });
    const geom = makeGeometry(scared.id);
    const after = runAndReplay([near, scared], nativeEnemyDecisionRequest('req-growl', scared, { type: 'third-action', targetId: near.id, thirdAction: { kind: 'demoralize' } })!, geom, 0.95);
    assert.equal(hasCondition(after.state.find((c) => c.id === near.id)!, 'Frightened'), true, 'an animal can Demoralize without a language');
    only(kinds(beast({ traits: ['animal', 'mindless'], skills: skills({ athletics: 12, intimidation: 12, deception: 12 }) }), near), 'strike');
  }

  // 14h. Shove into known team hazard (planner exploits trap + universal basic:shove pushes PC into hazard + replay)
  {
    const trapMap = new Map<string, GridTile>([
      ['4,5', { x: 4, y: 5, terrain: 'hazard', hazardKind: 'trap', hazardName: 'Spike Pit' } as GridTile],
    ]);
    const pc = makeRichActor('pc-shove', 5, 5, 'pc', { saves: { fortitude: 5, reflex: 6, will: 6 } });
    const shover = makeRichActor('e-shove', 6, 5, 'enemy', {
      name: 'Pit Guard',
      level: 3,
      intelligenceMod: 2,
      skills: { ...baseSkills, athletics: 12 },
      weapons: [makeWeapon({ id: 'pike', attackBonus: 10 })],
    });
    const geom = makeGeometry(shover.id, trapMap);
    const decision = decideEnemyAction(
      shover,
      [pc, shover],
      openEncounter,
      trapMap,
      1,
      [],
      [],
      geom,
      () => 0,
      createEnemyBattleMemory([pc, shover], trapMap, false),
    );
    assert.equal(decision.type, 'third-action', 'sapient guard chooses Shove when a known team hazard sits behind the PC');
    assert.equal(decision.thirdAction?.kind, 'shove');
    const req = nativeEnemyDecisionRequest('req-shove-live', shover, decision)!;
    assert.equal(req.actionId, 'basic:shove');
    const after = runAndReplay([pc, shover], req, geom, 0.55);
    const pcAfter = after.state.find((c) => c.id === pc.id)!;
    assert.equal(pcAfter.x, 4, 'Shove pushes PC onto the hazard tile at x=4');
    assert.equal(pcAfter.y, 5);
  }

  // 14i. Grapple (athletics brute locks down witnessed healer + Grabbed + replay)
  {
    const healerPc = makeRichActor('pc-grap', 5, 5, 'pc', {
      saves: { fortitude: 5, reflex: 6, will: 8 },
      weapons: [makeWeapon({ id: 'staff', name: 'Healing Staff' })],
    });
    const grappler = makeRichActor('e-grap', 6, 5, 'enemy', {
      name: 'Iron Wrestler',
      level: 3,
      intelligenceMod: 1,
      skills: { ...baseSkills, athletics: 13 },
      weapons: [makeWeapon({ id: 'fist', attackBonus: 10 })],
    });
    let mem = createEnemyBattleMemory([healerPc, grappler]);
    mem = recordPublicCombatObservation(mem, { kind: 'healing_seen', actorId: healerPc.id }, [healerPc, grappler]);
    const geom = makeGeometry(grappler.id);
    const decision = decideEnemyAction(
      grappler,
      [healerPc, grappler],
      openEncounter,
      geom.tileMap,
      1,
      [],
      [],
      geom,
      () => 0,
      mem,
    );
    assert.equal(decision.type, 'third-action', 'grappler locks down witnessed healer with Grapple');
    assert.equal(decision.thirdAction?.kind, 'grapple');
    const req = nativeEnemyDecisionRequest('req-grapple-live', grappler, decision)!;
    assert.equal(req.actionId, 'basic:grapple');
    const after = runAndReplay([healerPc, grappler], req, geom, 0.5);
    const pcAfter = after.state.find((c) => c.id === healerPc.id)!;
    assert.equal(hasCondition(pcAfter, 'Grabbed'), true, 'Grapple applies Grabbed condition');
  }

  // 14j. Disarm (tactical weapon master disarms witnessed Reactive Strike sword fighter + Disarmed + replay)
  {
    const fighterPc = makeRichActor('pc-disarm', 5, 5, 'pc', {
      saves: { fortitude: 9, reflex: 5, will: 6 },
      weapons: [makeWeapon({ id: 'bastard-sword', name: 'Bastard Sword', traits: [] })],
    });
    const master = makeRichActor('e-disarm', 6, 5, 'enemy', {
      name: 'Blade Disarmer',
      level: 3,
      intelligenceMod: 2,
      skills: { ...baseSkills, athletics: 14 },
      weapons: [makeWeapon({ id: 'whip', name: 'War Flail', attackBonus: 10, traits: ['disarm'] })],
    });
    let mem = createEnemyBattleMemory([fighterPc, master]);
    mem = recordPublicCombatObservation(
      mem,
      { kind: 'reaction_triggered', actorId: fighterPc.id, reactionType: 'reactive_strike', reachFt: 5 },
      [fighterPc, master],
    );
    const geom = makeGeometry(master.id);
    const decision = decideEnemyAction(
      master,
      [fighterPc, master],
      openEncounter,
      geom.tileMap,
      1,
      [],
      [],
      geom,
      () => 0,
      mem,
    );
    assert.equal(decision.type, 'third-action', 'tactical weapon master chooses Disarm');
    assert.equal(decision.thirdAction?.kind, 'disarm');
    const req = nativeEnemyDecisionRequest('req-disarm-live', master, decision)!;
    assert.equal(req.actionId, 'basic:disarm');
    const after = runAndReplay([fighterPc, master], req, geom, 0.5);
    const pcAfter = after.state.find((c) => c.id === fighterPc.id)!;
    assert.equal(hasCondition(pcAfter, 'Disarmed'), true, 'Disarm applies Disarmed condition');
  }

  // 14k. Recall Knowledge (zero sheet-peeking on failure; observer-only reveal into battle memory on success/crit)
  {
    const pc = makeRichActor('pc-rk', 5, 5, 'pc', {
      level: 3,
      saves: { fortitude: 11, reflex: 9, will: 4 },
      weaknesses: [{ type: 'cold', value: 5 }],
    });
    const scholar = makeRichActor('e-rk', 8, 5, 'enemy', {
      name: 'Arcane Tactician',
      level: 3,
      intelligenceMod: 3,
      skills: { ...baseSkills, arcana: 12 },
      abilities: [
        {
          name: 'Frost Bolt',
          description:'Test direct cold effect',
          type:'aoe',
          actions: 2,
          rangeFt: 30,
          saveType: 'reflex',
          dc: 19,
          damageFormula: "2d6",
          damageType: 'cold',
        } as unknown as EnemyAbility,
      ],
      weapons: [makeWeapon({ id: 'staff', attackBonus: 7 })],
    });
    const bystander = makeRichActor('e-rk-ally', 9, 5, 'enemy', { name: 'Unbriefed Ally', level: 2, intelligenceMod: 1 });
    const geom = makeGeometry(scholar.id);
    const decision = decideEnemyAction(
      scholar,
      [pc, scholar, bystander],
      openEncounter,
      geom.tileMap,
      1,
      [],
      [],
      geom,
      () => 0,
      createEnemyBattleMemory([pc, scholar, bystander]),
    );
    assert.equal(decision.type, 'third-action', 'tactical scholar opens with Recall Knowledge on unstudied PC');
    assert.equal(decision.thirdAction?.kind, 'recall-knowledge');
    const req = nativeEnemyDecisionRequest('req-rk-live', scholar, decision)!;
    assert.equal(req.actionId, 'basic:recall-knowledge');

    // Failure reveals NOTHING (zero sheet-peeking)
    const failAfter = runAndReplay([pc, scholar, bystander], req, geom, 0.0);
    const memAfterFail = syncEnemyMemoryFromReceipts(
      createEnemyBattleMemory([pc, scholar, bystander]),
      failAfter.receipts,
      failAfter.state,
    );
    const factsAfterFail = getEffectiveFactsForEnemy(memAfterFail, scholar.id, pc);
    assert.deepEqual(factsAfterFail.saveOutcomes, {}, 'failed Recall Knowledge leaks zero save info');
    assert.deepEqual(factsAfterFail.damageResponses, {}, 'failed Recall Knowledge leaks zero damage weakness info');

    // Critical success reveals weak save + weakness ONLY to the recalling enemy
    const critAfter = runAndReplay([pc, scholar, bystander], req, geom, 0.99);
    const memAfterCrit = syncEnemyMemoryFromReceipts(
      createEnemyBattleMemory([pc, scholar, bystander]),
      critAfter.receipts,
      critAfter.state,
    );
    const scholarFacts = getEffectiveFactsForEnemy(memAfterCrit, scholar.id, pc);
    const bystanderFacts = getEffectiveFactsForEnemy(memAfterCrit, bystander.id, pc);
    assert.ok(scholarFacts.saveOutcomes.will, 'crit Recall Knowledge reveals weakest save (will) to recalling scholar');
    assert.equal(scholarFacts.damageResponses.cold, 'weak', 'crit Recall Knowledge reveals cold weakness to recalling scholar');
    assert.deepEqual(bystanderFacts.saveOutcomes, {}, 'unbriefed ally does not telepathically learn Recall Knowledge facts');
  }

  // 14l. Battle Medicine (enemy field medic heals adjacent injured captain through universal native skill:battle-medicine)
  {
    const pc = makeRichActor('pc-bm', 3, 5, 'pc');
    const woundedCaptain = makeRichActor('e-bm-boss', 6, 5, 'enemy', {
      name: 'Wounded Captain',
      level: 4,
      maxHp: 60,
      currentHp: 18,
    });
    const fieldMedic = makeRichActor('e-bm-medic', 7, 5, 'enemy', {
      name: 'Field Chirurgeon',
      level: 3,
      intelligenceMod: 2,
      skills: { ...baseSkills, medicine: 12 },
      skillRanks: { medicine: 2 },
      feats: [
        {
          name: 'Battle Medicine',
          level: 1,
          category: 'Skill',
          combatActionKey: 'battle_medicine',
          publishedFeatSourceId: 'feats:wYerMk6F1RZb0Fwt',
          id: 'feat-battle_medicine-1',
          summary: 'Battle Medicine',
          ruleStatus: 'automated',
        },
      ],
      carriedItems: [
        {
          id: 'kit-healer-1',
          name: "Healer's Toolkit",
          hands: 1,
          drawAllowed: true,
          toolkit: { kind: 'healing', sourceId: 'equip:healers-toolkit', bonus: 0, worn: true, nativeBaseVerified: false },
        },
      ],
      weapons: [makeWeapon({ id: 'dagger', attackBonus: 8 })],
    });
    const geom = makeGeometry(fieldMedic.id);
    const decision = decideEnemyAction(
      fieldMedic,
      [pc, woundedCaptain, fieldMedic],
      openEncounter,
      geom.tileMap,
      1,
      [],
      [],
      geom,
      () => 0,
      createEnemyBattleMemory([pc, woundedCaptain, fieldMedic]),
    );
    assert.equal(decision.type, 'third-action', 'enemy medic prioritizes Battle Medicine on critically wounded captain');
    assert.equal(decision.thirdAction?.kind, 'battle-medicine');
    assert.equal(decision.targetId, woundedCaptain.id);
    const req = nativeEnemyDecisionRequest('req-bm-live', fieldMedic, decision)!;
    assert.equal(req.actionId, 'skill:battle-medicine');
    const after = runAndReplay([pc, woundedCaptain, fieldMedic], req, geom, 0.7);
    const captainAfter = after.state.find((c) => c.id === woundedCaptain.id)!;
    const medicAfter = after.state.find((c) => c.id === fieldMedic.id)!;
    assert.ok(captainAfter.currentHp > woundedCaptain.currentHp, 'Battle Medicine restores HP to wounded enemy captain');
    assert.equal(medicAfter.actionsRemaining, 2, 'Battle Medicine debits 1 action');
  }
}

console.log('Enemy intelligence-scaled tactics, 3-action planning, all 12 universal third actions, team hazards, and command morale passed.');

// Ordinary telepathy, from the actual opening-session source-owned placements.
import { initializeCombatants } from '../src/lib/rules/combat/encounterInitialization';
import { RAW_FOUNDRY_RAID_ENCOUNTER } from '../src/data/campaigns/starstone/sessionThreeEncounterPart01';
import { RAW_WATCHFORT_BREACH_ENCOUNTER } from '../src/data/campaigns/starstone/sessionFourEncounterPart02';
import { publishedTelepathyRange } from '../src/lib/rules/integration/publishedSenseSource';
import { abilityGreenlightIssues } from '../src/lib/rules/integration/abilityGreenlight';
import { resolveSpellEntry } from '../src/lib/pf2eCompendium';
import { activateCompiledEffect,emptyCompiledEffects } from '../src/lib/rules/effects/compiledEffects';
for(const [encounter,placement,range] of [
 [RAW_FOUNDRY_RAID_ENCOUNTER,'s3-clockwork-stalker-boss',60],
 [RAW_WATCHFORT_BREACH_ENCOUNTER,'s4-bastion-abrikandilu',100],
] as const){
 const actual=initializeCombatants([],encounter,[]).find(c=>c.sourceEnemyId===placement)!;
 assert.ok(actual,placement);
 const owner={...actual,x:1,y:1,zFt:0,conditions:[]};
 assert.equal(publishedTelepathyRange(owner),range);
 // Both placements DNI the noncombat-dialogue clause (content-dni.json); tactical telepathy stays native.
 assert.deepEqual(abilityGreenlightIssues(owner,owner.abilities!.find(a=>a.ruleSlug==='telepathy')!,encounter),[]);
 const language=owner.languages![0];
 assert.ok(language,placement+' explicitly published language');
 const listener=makeActor('deaf-ally',1+range/5,1,'enemy',{languages:[language],conditions:[{name:'Deafened'}]});
 const pc=makeActor('pc-observer',2,2,'pc',{languages:[language]});
 const group=[owner,listener,pc];
 const tileMap=new Map<string,GridTile>();
 assert.deepEqual(findTelepathicAllies(owner,group,tileMap).map(x=>x.ally.id),[listener.id]);
 assert.equal(findTelepathicAllies(owner,[owner,{...listener,x:listener.x+4}],tileMap).length,0);
 assert.equal(findTelepathicAllies(owner,[owner,{...listener,languages:[]}],tileMap).length,0);
 assert.equal(findTelepathicAllies(owner,[owner,{...listener,immunities:['mental']}],tileMap).length,0);
 assert.equal(findTelepathicAllies({...owner,monsterSaveRoot:undefined},group,tileMap).length,0);
 const wall=new Map<string,GridTile>([['3,1',{x:3,y:1,terrain:'wall'} as GridTile]]);
 assert.equal(findTelepathicAllies(owner,group,wall).length,0);
 const silence=resolveSpellEntry('Silence',2,'occult',3).compiledEffect!;
 const silent={...owner,compiledEffects:activateCompiledEffect(emptyCompiledEffects(),silence,{id:'telepathy-silence',originId:owner.id,recipientId:owner.id,clock:{kind:'combat',encounterId:encounter.id,turnOwnerId:owner.id,phase:'during-turn',nowSeconds:0}})};
 const hearing={...listener,x:2,conditions:[]};
 assert.equal(findSharedLanguageAllies(owner,[owner,hearing]).length,1);
 assert.equal(findSharedLanguageAllies(silent,[silent,hearing]).length,0);
 assert.equal(findTelepathicAllies(silent,[silent,hearing],tileMap).length,1);
 const bark=selectEnemyCombatBark({speaker:owner,profile:enemyAIProfile(owner),insight:{kind:'avoid_resistance',targetId:pc.id,damageType:'fire',priority:10},combatants:group,memory:createEnemyBattleMemory(group),round:1,tileMap,random:()=>0});
 assert.ok(bark,placement+' uses native tactical telepathy');
 assert.equal(bark.bubble.language,'Telepathy');
 assert.equal(bark.bubble.understoodByParty,false);
 assert.equal(bark.bubble.displayText,'Coordinates silently.');
 assert.ok(!bark.logEntry.detail?.includes('fire'));
 assert.equal(bark.listenerOutcomes[0].accepted,true);
 assert.ok(getActiveDirectivesForEnemy(bark.updatedMemory,listener.id,1).length);
}

// Touch-only published telepathy: the actual Draxie may coordinate with a
// willing adjacent ally, but not one at aura distance or another elevation.
import {RAW_WHARF_SHAKEDOWN_ENCOUNTER} from '../src/data/campaigns/starstone/sessionFiveEncounterPart01';
import {publishedTelepathyProfile} from '../src/lib/rules/integration/publishedSenseSource';
{
 const actual=initializeCombatants([],RAW_WHARF_SHAKEDOWN_ENCOUNTER,[]).find(c=>c.sourceEnemyId==='s5-wharf-draxie-1')!;
 assert.ok(actual);
 const owner={...actual,x:1,y:1,zFt:0,conditions:[]};
 assert.deepEqual(publishedTelepathyProfile(owner),{range:5,touch:true});
 const language=owner.languages![0];
 assert.ok(language);
 const listener=makeActor('touch-listener',2,1,'enemy',{languages:[language],conditions:[{name:'Deafened'}]});
 const tiles=new Map<string,GridTile>();
 assert.deepEqual(findTelepathicAllies(owner,[owner,listener],tiles).map(x=>x.ally.id),[listener.id]);
 assert.equal(findTelepathicAllies(owner,[owner,{...listener,x:3}],tiles).length,0);
 assert.equal(findTelepathicAllies(owner,[owner,{...listener,zFt:5}],tiles).length,0);
 assert.equal(findTelepathicAllies(owner,[owner,{...listener,languages:[]}],tiles).length,0);
 assert.equal(findTelepathicAllies({...owner,abilities:[]},[owner,listener],tiles).length,0);
 assert.deepEqual(abilityGreenlightIssues(owner,owner.abilities!.find(a=>a.ruleSlug==='telepathy')!,RAW_WHARF_SHAKEDOWN_ENCOUNTER),[]); // Draxie's dialogue clause is DNI
}
