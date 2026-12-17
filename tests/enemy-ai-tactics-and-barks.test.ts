import assert from 'node:assert/strict';
import {
  createEnemyBattleMemory,
  extractPublicVisualCues,
  getEffectiveFactsForEnemy,
  recordPublicCombatObservation,
  syncEnemyMemoryFromReceipts,
} from '../src/lib/rules/combat/enemyBattleMemory';
import {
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
  sharedLanguages,
} from '../src/lib/rules/combat/enemyCombatBarks';
import { enemyAIProfile } from '../src/lib/rules/combat/enemyCognition';
import { decideEnemyAction } from '../src/lib/rules/combat/enemyAI';
import type { Combatant, CombatEncounterData, EnemyAbility, WeaponAttack } from '../src/types/pf2e';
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

console.log('Enemy intelligence-scaled tactics, zero sheet-peeking, and shared-language hierarchical barks passed.');
