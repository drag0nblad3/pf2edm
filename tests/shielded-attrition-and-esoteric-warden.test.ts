import assert from 'node:assert/strict';
import type { Combatant, CombatEncounterData, GridTile, ImportedFeat, WeaponAttack } from '../src/types/pf2e';
import { GUARDIAN_FEAT_IDS, resolveShieldedAttrition } from '../src/lib/rules/integration/guardianFollowups';
import { reactiveStrikeCandidates } from '../src/lib/rules/integration/legacyReactiveStrike';
import { EXPLOIT_VULNERABILITY, applyExploitChange, exploitRequest } from '../src/lib/rules/integration/thaumaturgeActions';
import { THAUMATURGE_FEAT_IDS } from '../src/lib/rules/integration/thaumaturgeFollowups';
import { esotericWardenBonusLeaf } from '../src/lib/rules/integration/priorityClassDefenses';
import { getEffectiveAC } from '../src/lib/rules/combat/armorClass';
import { createRecommendedDraft, buildCharacterSheetFromDraft } from '../src/lib/pf2eBuilderData';
import { initializeCombatants } from '../src/lib/combatEngine';
import { buildCastOptions } from '../src/lib/spellcasting';
import { instantiateCreature } from '../src/lib/bestiary';
import { chooseExploit } from '../src/lib/rules/integration/thaumaturge';
import { resolveCombatDamageMitigation } from '../src/lib/rules/integration/combatDamage';
import type { RuleSnapshot } from '../src/lib/rules/core/transactions';
import { compiledEffectSpellRequest, executeCompiledEffectSpell } from '../src/lib/rules/integration/atomicSpellEffect';
import { dispatchCombatAction, initialCombatantSnapshot, resumeCombatAction, strikeRequest } from '../src/lib/rules/integration/basicCombatActions';
import { ownedRecoveryCheckDC } from '../src/lib/rules/integration/dyingState';
import { l4ClassFeatRequest } from '../src/lib/rules/integration/l4ClassFeatActions';
import { promptedReactionNote } from '../src/lib/rules/integration/promptedReactions';
import { authoredMonsterSaveId, publishedMonsterSaveCandidates, routePublishedMonsterSave } from '../src/lib/rules/integration/publishedMonsterSaveAbilities';

function makeFeat(id: string, name: string, level = 2, category: ImportedFeat['category'] = 'Class'): ImportedFeat {
  return { id, publishedFeatSourceId: id, name, category, level, summary: '', ruleStatus: 'resolved' };
}

const sword: WeaponAttack = {
  id: 'w1',
  name: 'Longsword',
  group: 'sword',
  attackBonus: 10,
  damageDice: 1,
  damageDie: 8,
  damageBonus: 4,
  damageType: 'slashing',
  propertyRunes: [],
  isRanged: false,
  reachFt: 5,
  reload: 0,
  traits: [],
};

const tileMap = new Map<string, GridTile>();
for (let x = 0; x < 10; x++) {
  for (let y = 0; y < 10; y++) {
    tileMap.set(`${x},${y}`, { x, y, terrain: 'open' });
  }
}

function makeActor(overrides: Partial<Combatant>): Combatant {
  return {
    id: 'actor',
    name: 'Hero',
    side: 'pc',
    level: 4,
    className: 'Fighter',
    currentHp: 40,
    maxHp: 40,
    tempHp: 0,
    ac: 20,
    speed: 25,
    x: 2,
    y: 2,
    actionsRemaining: 3,
    attacksThisTurn: 0,
    reactionAvailable: true,
    defeated: false,
    saves: { fortitude: 10, reflex: 8, will: 8 },
    conditions: [],
    traits: ['human', 'humanoid'],
    abilityMods: { str: 4, dex: 2, con: 3, int: 2, wis: 1, cha: 3 },
    skills: {},
    feats: [],
    weapons: [sword],
    sourceScopedEffects: [],
    ...overrides,
  } as unknown as Combatant;
}

// 1. Shielded Attrition suppresses enemy move reactions against Guardian's allies only
{
  const guardian = makeActor({
    id: 'guard',
    className: 'Guardian',
    shield: { name: 'Steel Shield', acBonus: 2, hardness: 5, maxHp: 20, currentHp: 20 },
    shieldHeld: true,
    x: 2,
    y: 2,
    feats: [makeFeat(GUARDIAN_FEAT_IDS.shieldedAttrition, 'Shielded Attrition', 4)],
  });
  const ally = makeActor({ id: 'ally', name: 'Ally', x: 4, y: 2 });
  const markedEnemy = makeActor({
    id: 'e1',
    name: 'Hobgoblin',
    side: 'enemy',
    x: 3,
    y: 2,
    hasReactiveStrike: true,
    heldWeaponHands: { [sword.id]: 1 },
  });
  const unmarkedEnemy = makeActor({
    id: 'e2',
    name: 'Bandit',
    side: 'enemy',
    x: 4,
    y: 3,
    hasReactiveStrike: true,
    heldWeaponHands: { [sword.id]: 1 },
  });

  const after = resolveShieldedAttrition([guardian, ally, markedEnemy, unmarkedEnemy], guardian.id, [markedEnemy.id]);
  assert.ok(after, 'Shielded Attrition should resolve');
  const gAfter = after.find((c) => c.id === guardian.id)!;
  const aAfter = after.find((c) => c.id === ally.id)!;
  const clear = () => true;

  const vsAllyMove = reactiveStrikeCandidates(aAfter, { x: aAfter.x, y: aAfter.y, zFt: aAfter.zFt }, after, 'departure', clear);
  assert.deepEqual(
    vsAllyMove.map((c) => c.reactor.id),
    [unmarkedEnemy.id],
    'Marked enemy must not react to ally departure move, while unmarked enemy still reacts',
  );

  const vsAllyStationary = reactiveStrikeCandidates(aAfter, { x: aAfter.x, y: aAfter.y, zFt: aAfter.zFt }, after, 'stationary', clear);
  assert.deepEqual(
    vsAllyStationary.map((c) => c.reactor.id),
    [unmarkedEnemy.id],
    'Marked enemy must not react to ally stationary move',
  );

  const vsGuardianMove = reactiveStrikeCandidates(gAfter, { x: gAfter.x, y: gAfter.y, zFt: gAfter.zFt }, after, 'departure', clear);
  assert.ok(
    vsGuardianMove.some((c) => c.reactor.id === markedEnemy.id),
    'Marked enemy must still be able to react to the Guardian itself',
  );

  const vsAllyManipulate = reactiveStrikeCandidates(aAfter, { x: aAfter.x, y: aAfter.y, zFt: aAfter.zFt }, after, 'manipulate', clear);
  assert.ok(
    vsAllyManipulate.some((c) => c.reactor.id === markedEnemy.id),
    'Shielded Attrition must only suppress move reactions, not manipulate reactions',
  );
}

// 2. Exploit Vulnerability grants Esoteric Warden AC & save bonuses on success / criticalSuccess
{
  const thaum = makeActor({
    id: 'thaum',
    className: 'Thaumaturge',
    feats: [makeFeat(THAUMATURGE_FEAT_IDS.esotericWarden, 'Esoteric Warden', 2)],
  });
  const foe1 = makeActor({ id: 'foe1', name: 'Skeleton', side: 'enemy', x: 3, y: 2 });
  const foe2 = makeActor({ id: 'foe2', name: 'Zombie', side: 'enemy', x: 4, y: 2 });

  const baseAc = getEffectiveAC(thaum, foe1, [thaum, foe1, foe2], tileMap);
  const s1 = applyExploitChange([thaum, foe1, foe2], {
    id: 'ev:1',
    type: EXPLOIT_VULNERABILITY,
    source: { id: EXPLOIT_VULNERABILITY, kind: 'class', name: 'Exploit Vulnerability' },
    entityId: thaum.id,
    data: { targetId: foe1.id, degree: 'success', round: 1, encounterId: 'enc-1', total: 20 },
  });
  const t1 = s1.find((c) => c.id === thaum.id)!;
  assert.equal(esotericWardenBonusLeaf(t1, foe1.id, 'ac'), 1);
  assert.equal(esotericWardenBonusLeaf(t1, foe1.id, 'save'), 1);
  assert.equal(getEffectiveAC(t1, foe1, s1, tileMap).ac, baseAc.ac + 1, 'getEffectiveAC should include Esoteric Warden +1 status AC');

  // Re-exploiting the same creature the same day should NOT upgrade/re-grant
  const sRepeat = applyExploitChange(s1, {
    id: 'ev:repeat',
    type: EXPLOIT_VULNERABILITY,
    source: { id: EXPLOIT_VULNERABILITY, kind: 'class', name: 'Exploit Vulnerability' },
    entityId: thaum.id,
    data: { targetId: foe1.id, degree: 'criticalSuccess', round: 2, encounterId: 'enc-1', total: 30 },
  });
  const tRepeat = sRepeat.find((c) => c.id === thaum.id)!;
  assert.equal(esotericWardenBonusLeaf(tRepeat, foe1.id, 'ac'), 0, 'Same creature cannot re-grant Esoteric Warden in one day');

  // Different creature critical success grants +2
  const s2 = applyExploitChange(sRepeat, {
    id: 'ev:2',
    type: EXPLOIT_VULNERABILITY,
    source: { id: EXPLOIT_VULNERABILITY, kind: 'class', name: 'Exploit Vulnerability' },
    entityId: thaum.id,
    data: { targetId: foe2.id, degree: 'criticalSuccess', round: 3, encounterId: 'enc-1', total: 32 },
  });
  const t2 = s2.find((c) => c.id === thaum.id)!;
  assert.equal(esotericWardenBonusLeaf(t2, foe2.id, 'ac'), 2);
  assert.equal(esotericWardenBonusLeaf(t2, foe2.id, 'save'), 2);

  // Without Esoteric Warden feat -> no bonus granted
  const plainThaum = makeActor({ id: 'plain', className: 'Thaumaturge' });
  const sPlain = applyExploitChange([plainThaum, foe1], {
    id: 'ev:plain',
    type: EXPLOIT_VULNERABILITY,
    source: { id: EXPLOIT_VULNERABILITY, kind: 'class', name: 'Exploit Vulnerability' },
    entityId: plainThaum.id,
    data: { targetId: foe1.id, degree: 'criticalSuccess', round: 1, encounterId: 'enc-1', total: 30 },
  });
  assert.equal(esotericWardenBonusLeaf(sPlain.find((c) => c.id === plainThaum.id)!, foe1.id, 'ac'), 0);
}

console.log('Shielded Attrition suppression & Esoteric Warden Exploit grant passed.');

// A gnome built with the choices a player named: Wellspring Gnome (Daze), Unexpected
// Shift, Toughness, Esoteric Warden, Instructive Strike and Dread Marshal Stance.
{
  const gnomeWith = (general: string) => buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Thaumaturge', 4), name: 'Fizz', ancestryName: 'Gnome', heritageName: 'Wellspring Gnome', heritageMagic: { tradition: 'occult', cantrip: 'Daze' },
    ancestryFreeBoosts: ['dex'], backgroundFixedBoost: 'cha', backgroundFreeBoost: 'str', freeBoostsLvl1: ['cha', 'dex', 'str', 'wis'], subclassName: 'Mirror Implement', primaryWeaponId: 'shortsword',
    trainedSkills: ['intimidation', 'diplomacy', 'athletics', 'stealth'], selectedFeats: ['Unexpected Shift', general, 'Divine Disharmony', 'Esoteric Warden', 'Instructive Strike'],
    freeArchetypeFeats: ['Marshal Dedication', 'Dread Marshal Stance'],
  });
  const sheet = gnomeWith('Toughness');
  assert.equal(sheet.maxHp, gnomeWith('Fleet').maxHp + 4, 'Toughness adds the level');
  const flashbang = {
    name: 'Flashbang', actions: 2, description: 'Loud.', type: 'aoe', areaShape: 'burst', rangeFt: 30, areaRadiusFt: 10, saveType: 'reflex', dc: 40, damageFormula: '3d6', damageType: 'force',
    saveOutcomes: { criticalSuccess: { damageMultiplier: 0, conditions: [] }, success: { damageMultiplier: 0.5, conditions: [] }, failure: { damageMultiplier: 1, conditions: [] }, criticalFailure: { damageMultiplier: 2, conditions: [] } },
  } as const;
  const field = {
    id: 'gnome-field', title: '', subtitle: '', description: '', severity: 'Low', xpReward: 0, gridWidth: 12, gridHeight: 12, terrainTiles: [], pcSpawns: [{ x: 3, y: 3 }], ambientLight: 'bright',
    enemies: [{ id: 'brute', name: 'Brute', level: 4, role: 'Brute', maxHp: 90, ac: 12, perception: 8, speedFt: 25, saves: { fortitude: 8, reflex: 4, will: 4 }, traits: ['humanoid'], abilities: [flashbang], recallKnowledgeDC: 15, recallKnowledgeSkills: ['society'],
      weapons: [{ id: 'maul', name: 'Maul', attackBonus: 30, damageDice: 2, damageDie: 6, damageBonus: 6, damageType: 'bludgeoning', propertyRunes: [], isRanged: false, reachFt: 5, reload: 0, traits: [] }], tactics: 'brute', spawnX: 4, spawnY: 3, spawnElevationFt: 0, tokenColor: '#000' }],
  } as unknown as CombatEncounterData;
  const start = initializeCombatants([sheet], field, []).map((c) => ({ ...c, actionsRemaining: 3, reactionAvailable: true, heroPoints: 0, ...(c.side === 'pc' ? { x: 3, y: 3 } : { x: 4, y: 3 }) }));
  const gnome = start.find((c) => c.side === 'pc')!, brute = start.find((c) => c.side === 'enemy')!, thrower = { ...brute, x: 8 };
  const geo = (turnOwnerId: string) => ({ encounter: field, tileMap: new Map(), strike: { encounter: field, tileMap: new Map(), lightSources: [], darknessZones: [], round: 1, turnOwnerId, nowSeconds: 1000, defensiveWindows: true, outcomeWindows: true } });
  const dice = (...values: number[]) => { let i = 0; return { next: () => values[Math.min(i++, values.length - 1)] }; };
  const of = (state: readonly Combatant[], id: string) => state.find((c) => c.id === id)!;

  // Daze keeps the chosen tradition's list and uses Charisma.
  const daze = buildCastOptions(gnome).find((o) => o.spell.name === 'Daze')!;
  assert.equal(daze.spell.manualOnly, false);
  const cast = executeCompiledEffectSpell(initialCombatantSnapshot(start), compiledEffectSpellRequest('daze', { actorId: gnome.id, optionKey: daze.key, rank: 0, actionCost: 2 }, brute.id), 0, geo(gnome.id).strike, dice(0));
  assert.equal(cast.status, 'completed', JSON.stringify(cast));
  if (cast.status !== 'completed') throw new Error('Missing Daze');
  assert.ok(of(cast.snapshot.state, brute.id).currentHp < 90);
  assert.equal(of(cast.snapshot.state, brute.id).conditions.find((c) => c.name === 'Stunned')?.value, 1, 'a critical failure stuns');

  // Unexpected Shift answers a Strike and an area ability alike.
  const answer = (snapshot: RuleSnapshot<Combatant[]>, id: string, accept: boolean) => {
    const choice = snapshot.pending?.choices.find((c) => c.actionId === 'reaction:unexpected-shift');
    return choice && { id: 'answer', transactionId: id, windowId: snapshot.pending!.windowId, choiceId: accept ? choice.id : null };
  };
  const strike = (actor: Combatant, accept: boolean, flat: number) => {
    const g = geo(brute.id), begun = dispatchCombatAction(initialCombatantSnapshot([actor, brute]), strikeRequest('maul', brute.id, actor.id, 'maul'), 0, g, dice(0.5)).snapshot, reply = answer(begun, 'maul', accept);
    return reply && of(resumeCombatAction(begun, reply, begun.revision, g, dice(flat)).snapshot.state, actor.id);
  };
  const blast = (actor: Combatant, accept: boolean, flat: number) => {
    const g = geo(brute.id).strike, request = [...publishedMonsterSaveCandidates(initialCombatantSnapshot([actor, thrower]), brute.id, authoredMonsterSaveId('brute', 0), g)][0];
    assert.ok(request, 'an aim that catches the gnome');
    const begun = routePublishedMonsterSave(initialCombatantSnapshot([actor, thrower]), request, g, dice(0.2));
    if (begun.kind !== 'native') throw new Error(begun.reason);
    const reply = answer(begun.result.snapshot, request.id, accept);
    if (!reply) return undefined;
    const done = routePublishedMonsterSave(begun.result.snapshot, request, g, dice(flat), reply);
    if (done.kind !== 'native') throw new Error(done.reason);
    return of(done.result.snapshot.state, actor.id);
  };
  for (const harm of [strike, blast]) {
    const hurt = harm(gnome, false, 0.99)!, shifted = harm(gnome, true, 0.99)!, unlucky = harm(gnome, true, 0.7)!;
    assert.ok(hurt.currentHp < gnome.currentHp);
    assert.equal(shifted.currentHp - hurt.currentHp, 4, 'resistance equal to level');
    assert.equal(shifted.conditions.some((c) => c.name === 'Dazzled'), true);
    assert.equal(shifted.reactionAvailable, false);
    assert.equal(unlucky.currentHp, hurt.currentHp, 'a flat check of 15 fails');
    assert.equal(unlucky.reactionAvailable, false, 'and still costs the reaction');
    assert.equal(hurt.reactionAvailable, true);
    assert.equal(harm({ ...gnome, reactionAvailable: false }, true, 0.99), undefined);
  }

  // Esoteric Warden covers one attack and one save, then runs out.
  const exploited = dispatchCombatAction(initialCombatantSnapshot([gnome, brute]), exploitRequest('exploit', gnome.id, brute.id), 0, geo(gnome.id), dice(0.6)).snapshot.state;
  const warded = { ...of(exploited, gnome.id), reactionAvailable: false }, bonus = esotericWardenBonusLeaf(warded, brute.id, 'ac');
  assert.ok(bonus > 0, 'exploiting grants it');
  assert.equal(getEffectiveAC(warded, brute, [warded, brute], new Map()).ac, getEffectiveAC(gnome, brute, [gnome, brute], new Map()).ac + bonus);
  const struck = of(dispatchCombatAction(initialCombatantSnapshot([warded, brute]), strikeRequest('maul', brute.id, gnome.id, 'maul'), 0, geo(brute.id), dice(0.5)).snapshot.state, gnome.id);
  assert.deepEqual([esotericWardenBonusLeaf(struck, brute.id, 'ac'), esotericWardenBonusLeaf(struck, brute.id, 'save')], [0, bonus]);
  const saveGeo = geo(brute.id).strike, boom = [...publishedMonsterSaveCandidates(initialCombatantSnapshot([warded, thrower]), brute.id, authoredMonsterSaveId('brute', 0), saveGeo)][0];
  const boomed = routePublishedMonsterSave(initialCombatantSnapshot([warded, thrower]), boom, saveGeo, dice(0.5));
  if (boomed.kind !== 'native') throw new Error(boomed.reason);
  const saved = of(boomed.result.snapshot.state, gnome.id);
  assert.deepEqual([esotericWardenBonusLeaf(saved, brute.id, 'ac'), esotericWardenBonusLeaf(saved, brute.id, 'save')], [bonus, 0]);

  // Dread Marshal Stance adds to damage, and a critical hit frightens. Instructive Strike offers Recall Knowledge.
  const stanced = dispatchCombatAction(initialCombatantSnapshot([gnome, brute]), l4ClassFeatRequest('dread', gnome.id, 'feats:R7c4PyTNkZb0yvoT', []), 0, geo(gnome.id), dice(0.9)).snapshot.state;
  const sword = gnome.weapons[0].id, swing = (state: readonly Combatant[], roll: number) => {
    const g = geo(gnome.id);
    let s = dispatchCombatAction(initialCombatantSnapshot([...state]), strikeRequest('sword', gnome.id, brute.id, sword), 0, g, dice(roll)).snapshot;
    for (let n = 0; s.pending && n < 6; n++) s = resumeCombatAction(s, { id: 'no' + n, transactionId: 'sword', windowId: s.pending.windowId, choiceId: null }, s.revision, g, dice(roll)).snapshot;
    return of(s.state, brute.id);
  };
  assert.equal(swing([gnome, brute], 0.4).currentHp - swing(stanced, 0.4).currentHp, Math.max(1, gnome.weapons[0].damageDice));
  assert.equal(swing(stanced, 0.97).conditions.find((c) => c.name === 'Frightened')?.value, 1);
  assert.equal(swing([gnome, brute], 0.97).conditions.some((c) => c.name === 'Frightened'), false);
  let taught = dispatchCombatAction(initialCombatantSnapshot([gnome, brute]), { ...strikeRequest('teach', gnome.id, brute.id, sword), actionId: 'feats:6TlBZSPr18Y8WiNk' }, 0, geo(gnome.id), dice(0.5)).snapshot;
  for (let n = 0; taught.pending && n < 6; n++) taught = resumeCombatAction(taught, { id: 'no' + n, transactionId: 'teach', windowId: taught.pending.windowId, choiceId: null }, taught.revision, geo(gnome.id), dice(0.5)).snapshot;
  assert.equal(of(taught.state, gnome.id).combatAssessmentOffer?.targetId, brute.id);
  // Toughness also makes recovery checks easier.
  assert.equal(ownedRecoveryCheckDC(gnome, 1), 10);
  console.log('A gnome with the named choices plays each of them.');

  // Strategist Stance: the aura helps Reflex saves, and one thing learned each turn leaves that enemy open to the next attack from inside it.
  {
    const { applyRecallResult } = await import('../src/lib/rules/combat/recallKnowledge');
    const { settleTurnBoundary } = await import('../src/lib/rules/integration/turnBoundary');
    const { projectSpellAuras } = await import('../src/lib/rules/integration/combatReadProjection');
    const { marshalSaveModifiers } = await import('../src/lib/rules/integration/combatConditionModifiers');
    const planner = { ...gnome, feats: [...gnome.feats!, { ...gnome.feats!.find((f) => f.name === 'Dread Marshal Stance')!, id: 'strategist', name: 'Strategist Stance', publishedFeatSourceId: 'feats:fJwsZM6WXwP8EStV' }], skillRanks: { ...gnome.skillRanks, society: 2 as const } };
    const near = { ...gnome, id: 'near-ally', name: 'Near', sourceCharacterId: undefined, x: 5, y: 3, feats: [], conditions: [] }, far = { ...near, id: 'far-ally', x: 10, y: 10 };
    const enter = (roll: number) => dispatchCombatAction(initialCombatantSnapshot([planner, near, far, brute]), l4ClassFeatRequest('plan', planner.id, 'feats:fJwsZM6WXwP8EStV', []), 0, geo(planner.id), dice(roll)).snapshot.state;
    assert.equal(enter(0.1).find((c) => c.id === planner.id)!.stanceState?.active, undefined, 'a failed check');
    const ready = enter(0.99), reflex = (id: string) => marshalSaveModifiers(projectSpellAuras([...ready], new Map()).find((c) => c.id === id)!, 'reflex', false).length;
    assert.deepEqual([reflex(planner.id), reflex(near.id), reflex(far.id)], [1, 1, 0]);
    const learned = { settledDegree: 'success', applyToIntel: (i: unknown) => i } as unknown as Parameters<typeof applyRecallResult>[3];
    const open = applyRecallResult([...ready], planner.id, brute, learned), ac = (state: Combatant[], id: string) => getEffectiveAC(of(state, brute.id), of(state, id), state, new Map()).ac;
    assert.deepEqual([planner.id, near.id, far.id].map((id) => ac(open, id) - ac([...ready], id)), [-2, -2, 0]);
    const fail = { ...learned, settledDegree: 'failure' } as typeof learned;
    assert.equal(ac(applyRecallResult([...ready], planner.id, brute, fail), near.id), ac([...ready], near.id));
    // One attack spends it, and it comes once a turn.
    const g = geo(planner.id);
    let hit = dispatchCombatAction(initialCombatantSnapshot(open), strikeRequest('open', planner.id, brute.id, planner.weapons[0].id), 0, g, dice(0.5)).snapshot;
    for (let n = 0; hit.pending && n < 6; n++) hit = resumeCombatAction(hit, { id: 'pass' + n, transactionId: 'open', windowId: hit.pending.windowId, choiceId: null }, hit.revision, g, dice(0.5)).snapshot;
    const after = [...hit.state], again = applyRecallResult(after, planner.id, brute, learned);
    assert.equal(ac(after, near.id), ac([...ready], near.id));
    assert.equal(ac(again, near.id), ac(after, near.id), 'once per turn');
    const later = settleTurnBoundary(after, planner.id, 1, new Set([planner.id]), { sizeGeometry: { encounter: field, tileMap: new Map() }, auraGeometry: { encounter: field, lightSources: [], darknessZones: [] }, encounterStartSeconds: 1000 }).state;
    assert.equal(ac(applyRecallResult(later, planner.id, brute, learned), near.id), ac(later, near.id) - 2);
    console.log('Strategist Stance plays.');
  }

  // Scroll Thaumaturgy: a scroll of any tradition, drawn into the hand that holds the mirror, with the class DC.
  {
    const { matchLootToConsumable } = await import('../src/data/outfitterCatalog');
    const { equipmentRequest } = await import('../src/lib/rules/integration/basicCombatActions');
    const { carriedItemCheckpointIssue, expectedCarriedItems } = await import('../src/lib/combatCarriedItems');
    const { ownCasting } = await import('../src/lib/rules/spellcasting/itemActivators');
    const { ensureCharacterInventory } = await import('../src/lib/inventoryState');
    const scrolls = ['Fear', 'Heal', 'Grease'].map((n) => ({ ...matchLootToConsumable('Scroll of ' + n + ' (Rank 1)', 'reward')!, id: 'scroll-' + n }));
    const reader = { ...sheet, inventory: undefined, consumables: scrolls, feats: [...sheet.feats, { ...sheet.feats.find((f) => f.name === 'Esoteric Warden')!, id: 'scrolls', name: 'Scroll Thaumaturgy', level: 1, publishedFeatSourceId: 'feats:sf73K6f8xlfhHS1n' }] };
    const setup = (pc: typeof reader) => ({ ...initializeCombatants([{ ...pc, inventory: ensureCharacterInventory(pc) }], field, []).find((c) => c.side === 'pc')!, actionsRemaining: 3, x: 3, y: 3 });
    const full = setup(reader), link = (n: string) => full.carriedItems!.find((i) => i.name.includes(n))!.id;
    assert.equal(full.freeHands, 0, 'a sword in one hand and the mirror in the other');
    assert.equal(ownCasting(full.spellcasters!).length, sheet.spellcasters.length, 'and nothing new on the sheet');
    const draw = (state: readonly Combatant[], item: string) => dispatchCombatAction(initialCombatantSnapshot([...state]), equipmentRequest('draw' + item, full.id, 'basic:draw', { kind: 'item', itemId: item }), 0, geo(full.id), dice(0.5)).snapshot;
    const held = draw([full, brute], link('Fear')).state, holder = of(held, full.id);
    assert.equal(holder.heldItemHands?.[link('Fear')], 1);
    assert.equal(holder.actionsRemaining, 2);
    assert.equal(carriedItemCheckpointIssue(held, expectedCarriedItems([{ ...reader, inventory: ensureCharacterInventory(reader) }])), undefined);
    assert.equal(draw(held, link('Heal')).receipts.at(-1)?.status === 'completed', false, 'one scroll at a time');
    const fear = buildCastOptions(holder).find((o) => o.kind === 'scroll' && o.usable)!;
    assert.deepEqual(buildCastOptions(holder).filter((o) => o.kind === 'scroll').map((o) => [o.spell.name, o.usable]), [['Fear', true], ['Heal', false], ['Grease', false]]);
    const read = (roll: number) => executeCompiledEffectSpell(initialCombatantSnapshot([...held]), compiledEffectSpellRequest('fear', { actorId: full.id, optionKey: fear.key, rank: 1, actionCost: 2 }, brute.id), 0, { ...geo(full.id).strike, defensiveWindows: false, outcomeWindows: false }, dice(roll));
    // Will +4 against the class DC: the same roll one face apart succeeds and fails.
    const needed = full.classDC! - 4, face = (n: number) => (n - 0.5) / 20;
    const value = (n: number) => { const r = read(face(n)); assert.equal(r.status, 'completed', JSON.stringify(r)); if (r.status !== 'completed') throw new Error(); return of(r.snapshot.state, brute.id).conditions.find((c) => c.name === 'Frightened')?.value; };
    assert.deepEqual([value(needed), value(needed - 1)], [1, 2]);
    const done = read(face(needed)); if (done.status !== 'completed') throw new Error();
    assert.deepEqual([of(done.snapshot.state, full.id).consumables?.find((c) => c.name.includes('Fear'))?.usedThisSession, Object.keys(of(done.snapshot.state, full.id).heldItemHands ?? {}).length], [1, 0]);
    assert.equal(buildCastOptions(setup({ ...reader, feats: sheet.feats })).some((o) => o.kind === 'scroll'), false);
    // Between fights the same scroll of Heal brings back a fallen companion, once, and only for someone who can read it.
    const { emergencyOptions, planEmergencyRound } = await import('../src/lib/campaigns/emergencyRecovery');
    const fallen = { ...sheet, id: 'fallen', name: 'Fallen', ancestry: 'Human', ancestryTraits: undefined, consumables: [], inventory: [] } as unknown as typeof sheet;
    const rescue = (pc: typeof reader) => ({ party: [{ ...pc, inventory: ensureCharacterInventory(pc) }, fallen] as unknown as (typeof sheet)[], hp: { [pc.id]: pc.maxHp, fallen: 0 }, conditions: { [pc.id]: [], fallen: [{ name: 'Dying' as const, value: 1 }] }, heroPoints: { [pc.id]: 0, fallen: 0 }, used: {} as Record<string, string[]> });
    const state = rescue(reader), offers = emergencyOptions(state).filter((o) => o.action.kind === 'scroll');
    assert.deepEqual(offers.map((o) => o.label), ['Fizz — Scroll of Heal (Rank 1) on Fallen']);
    const saved = planEmergencyRound(state, [offers[0].action], [], (n) => n)!;
    assert.deepEqual([saved.hp.fallen, saved.conditions.fallen.some((c) => c.name === 'Dying'), saved.used[reader.id].length], [16, false, 1], '1d8 and 8');
    assert.equal(emergencyOptions({ ...state, used: saved.used }).some((o) => o.action.kind === 'scroll'), false);
    assert.equal(emergencyOptions(rescue({ ...reader, feats: sheet.feats } as typeof reader)).some((o) => o.action.kind === 'scroll'), false);
    console.log('Scroll Thaumaturgy plays.');
  }
}

// Reactions the engine offers by itself explain that when pressed, and never ask for a manual ruling.
{
  const pressed = (['Gnome', 'Leshy'] as const).map((ancestryName) =>
    buildCharacterSheetFromDraft({ ...createRecommendedDraft('Thaumaturge', 2), ancestryName, selectedFeats: [ancestryName === 'Gnome' ? 'Unexpected Shift' : 'Leshy Superstition'] })
      .feats.find((f) => ['Unexpected Shift', 'Leshy Superstition'].includes(f.name))!);
  assert.deepEqual(pressed.map((f) => promptedReactionNote(f)), [
    'No need to press this: you are asked when you would take damage.',
    'No need to press this: you are asked when you attempt a save against magic.',
  ]);
  assert.equal(promptedReactionNote({ publishedFeatSourceId: THAUMATURGE_FEAT_IDS.instructiveStrike }), undefined);
}

const breachable = 'pathfinder-monster-core:3QyqHIuAXE3YVLUh';
// Breached Defenses: offered beside the usual benefits, and only for a resistance that something gets past.
{
  const encounter = { id: 'breach', title: '', gridWidth: 12, gridHeight: 12, ambientLight: 'bright', terrainTiles: [], pcSpawns: [], flagEffects: [], enemies: [instantiateCreature({ compendiumId: breachable, id: 'foe', spawnX: 2, spawnY: 1 })] } as unknown as CombatEncounterData;
  const guarded = initializeCombatants([], encounter, []).find((c) => c.side === 'enemy')!;
  const breach: ImportedFeat = { id: 'bd', name: 'Breached Defenses', category: 'Class', level: 4, publishedFeatSourceId: 'feats:5EzJVhiHQvr3v72n', summary: '', ruleStatus: 'resolved' } as ImportedFeat;
  const exploit = (feats: ImportedFeat[], degree: 'success' | 'failure', target = guarded) => applyExploitChange([makeActor({ id: 'th', className: 'Thaumaturge', feats }), target], {
    id: 'ev:breach', type: EXPLOIT_VULNERABILITY, source: { id: EXPLOIT_VULNERABILITY, kind: 'class', name: 'Exploit Vulnerability' }, entityId: 'th',
    data: { targetId: target.id, degree, round: 1, encounterId: 'enc-1', total: 30 },
  });
  const found = exploit([breach], 'success'), offer = found[0].exploitPending!.choices.find((c) => c.mode === 'breach')!;
  assert.match(offer.type, /^physical \(except /);
  const takes = (state: Combatant[], extra: object = { strike: true, physicalAttack: true }, by = 'th') => resolveCombatDamageMitigation(state, state[1], { targetId: state[1].id, rawDamage: 40, damageType: 'slashing', isCrit: false, extra: { attackerId: by, damageSource: { magical: true, ghostTouch: false, materials: [] }, ...extra } } as never).total;
  const breached = [chooseExploit(found[0], offer), found[1]];
  assert.equal(takes(breached) - takes([{ ...found[0], exploitPending: undefined }, found[1]]), offer.amount);
  assert.equal(takes(breached, {}), 40 - offer.amount, 'only Strikes get past it');
  assert.equal(takes([breached[0], breached[1], makeActor({ id: 'ally' })], undefined, 'ally'), 40 - offer.amount, "not an ally's");
  const modes = (state: Combatant[]) => state[0].exploitPending?.choices.map((c) => c.mode).includes('breach') ?? false;
  assert.deepEqual([modes(exploit([], 'success')), modes(exploit([breach], 'failure')), modes(exploit([breach], 'success', { ...guarded, monsterSaveRoot: undefined }))], [false, false, false]);
}
console.log('Breached Defenses passed.');
