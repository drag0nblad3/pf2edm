import assert from 'node:assert/strict';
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
      raised: false,
      broken: false,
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
      raised: false,
      broken: false,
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

// 11. EXTENSIBLE THIRD-ACTION HOOKS: pending extension points stay inactive; registered native hooks plug into 3-action ordering
{
  const allHooks = listEnemyThirdActionHooks({ includeUnimplemented: true });
  const implementedHooks = listEnemyThirdActionHooks({ includeUnimplemented: false });
  assert.ok(implementedHooks.some((h) => h.kind === 'raise-shield'), 'builtin raise-shield hook is live');
  assert.ok(implementedHooks.some((h) => h.kind === 'step'), 'builtin step hook is live');
  for (const plannedKind of [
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
    const slot = allHooks.find((h) => h.kind === plannedKind);
    assert.ok(slot, `planned third-action hook slot exists for ${plannedKind}`);
    assert.equal(slot?.implemented, false, `unfinished hook ${plannedKind} stays disabled until native handler lands`);
  }

  // Plugging in a future universal native setup hook (e.g. Demoralize) automatically orders it BEFORE Strikes
  const unregisterHook = registerEnemyThirdActionHook({
    id: 'test:demoralize',
    kind: 'demoralize',
    role: 'setup',
    implemented: true,
    minTier: 'baseline_sapient',
    isEligible: (ctx) => ctx.actionsLeft >= 1,
    propose: (ctx) => [
      {
        hookId: 'test:demoralize',
        kind: 'demoralize',
        role: 'setup',
        decision: {
          type: 'third-action',
          targetId: ctx.nearestPc.id,
          thirdActionHookId: 'test:demoralize',
          thirdAction: { kind: 'demoralize', hookId: 'test:demoralize' },
        },
        cost: 1,
        immediateScore: 16,
        appliesDebuffToId: ctx.nearestPc.id,
        preStrikeSynergyBonus: 7,
      },
    ],
  });
  const unregisterReq = registerNativeEnemyThirdActionRequest('demoralize', (id, actor, d) => ({
    id,
    actorId: actor.id,
    actionId: 'skill:demoralize',
    targetIds: d.targetId ? [d.targetId] : [],
  }));

  try {
    assert.equal(hasNativeEnemyThirdActionRequest('demoralize'), true);
    const pc = makeActor('pc-hook-target', 5, 5, 'pc');
    const intimidator = makeActor('e-intimidator', 6, 5, 'enemy', {
      name: 'Bandit Enforcer',
      intelligenceMod: 2,
      actionsRemaining: 3,
      attacksThisTurn: 0,
      weapons: [makeWeapon({ id: 'mace', attackBonus: 10 })],
    });
    const decision = decideEnemyAction(
      intimidator,
      [pc, intimidator],
      openEncounter,
      new Map(),
      1,
      [],
      [],
      undefined,
      () => 0,
      createEnemyBattleMemory([pc, intimidator]),
    );
    assert.equal(decision.type, 'third-action', 'registered setup third-action hook opens the 3-action sequence before Striking');
    assert.equal(decision.thirdAction?.kind, 'demoralize');
    const req = nativeEnemyDecisionRequest('req-demoralize-1', intimidator, decision);
    assert.equal(req?.actionId, 'skill:demoralize', 'third-action decision resolves through registered universal native request builder');
    assert.deepEqual(req?.targetIds, [pc.id]);
  } finally {
    unregisterHook();
    unregisterReq();
  }
  assert.equal(hasNativeEnemyThirdActionRequest('demoralize'), false, 'unregister cleans up native request hook');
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

console.log('Enemy intelligence-scaled tactics, 3-action planning, third-action hooks, team hazards, and command morale passed.');
