import assert from 'node:assert/strict';
import { createRecommendedDraft, buildCharacterSheetFromDraft } from '../src/lib/pf2eBuilderData';
import { initializeCombatants } from '../src/lib/combatEngine';
import { searchCreatures, instantiateCreature } from '../src/lib/bestiary';
import { lookupCompendiumFeat } from '../src/lib/pf2eRulesCompendium';
import { buildCastOptions } from '../src/lib/spellcasting';
import { dispatchCombatAction, initialCombatantSnapshot } from '../src/lib/rules/integration/basicCombatActions';
import {
  shapedSaveSpellRequest,
  executeDirectSaveSpell,
  previewDirectSaveSpell,
} from '../src/lib/rules/integration/atomicSpellSave';
import {
  shapeSpell,
  elementalDefenseResistances,
  payForSpellshape,
  VAMPIRIC_SPELL_TEMP_HP,
} from '../src/lib/rules/integration/spellshapes';
import { ownsSpellshape } from '../src/lib/rules/spellcasting/wizardSpellshape';
import {
  NONCORE_CASTER_FEAT_SPECS,
  channelersStanceDamageBonus,
  channelersStanceHealingBonus,
} from '../src/lib/rules/integration/classFeatsL4NonCoreCasters';
import { compiledAllySpellRequest, compiledEffectSpellRequest, executeCompiledEffectSpell, previewCompiledEffectSpell } from '../src/lib/rules/integration/atomicSpellEffect';
import { withSpellshape } from '../src/lib/rules/integration/compiledSpellRequests';
import { divineInfusionDamage } from '../src/lib/rules/integration/spellshapeRiders';
import { combatTerrainRoster, validateCombatTerrainHistory } from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import { RESTORATIVE_STRIKE, restorativeAllies, strikeVariant, strikeVariantRequest } from '../src/lib/rules/integration/strikeVariants';
import { curseboundValue } from '../src/lib/oracleClass';
import { resolveSpellEntry } from '../src/lib/pf2eCompendium';
import type { CombatEncounterData, Combatant, ImportedFeat, SpellEntry } from '../src/types/pf2e';

const wolf = searchCreatures({ query: 'wolf' }).find((c) => c.name.toLowerCase() === 'wolf') ?? searchCreatures({ query: 'wolf' })[0];
assert.ok(wolf, 'wolf creature required');

function featFromCompendium(name: string): ImportedFeat {
  const row = lookupCompendiumFeat(name);
  assert.ok(row?.sourceId, `${name} must exist in compendium`);
  return {
    id: row.sourceId,
    publishedFeatSourceId: row.sourceId,
    name: row.n,
    category: 'Class',
    level: row.l,
    summary: '',
    ruleStatus: 'resolved',
  };
}

function makeEncounter(): CombatEncounterData {
  return {
    id: 'l4-spellshape-enc',
    title: 'Spellshape Test',
    subtitle: 'L4 spellshapes',
    description: 'End-to-end Elemental Defense and Vampiric Spell check',
    severity: 'Low',
    xpReward: 0,
    gridWidth: 12,
    gridHeight: 12,
    terrainTiles: [],
    pcSpawns: [{ x: 1, y: 1 }],
    ambientLight: 'bright',
    enemies: [
      instantiateCreature({ compendiumId: wolf.id, id: 'wolf-1', spawnX: 2, spawnY: 1 }),
      instantiateCreature({ compendiumId: wolf.id, id: 'wolf-2', spawnX: 3, spawnY: 1 }),
    ],
  };
}

// 1. Elemental Defense: live spellshape through atomicSpellSave
{
  const draft = createRecommendedDraft('Wizard', 4);
  const sheet = buildCharacterSheetFromDraft({
    ...draft,
    selectedRank1Spells: ['Breathe Fire', ...draft.selectedRank1Spells.filter((n) => n !== 'Breathe Fire')],
    attachCompanion: false,
  });
  const encounter = makeEncounter();
  const actors = initializeCombatants([sheet], encounter, []);
  const casterBase = actors.find((a) => a.side === 'pc')!;
  const caster: Combatant = {
    ...casterBase,
    level: 4,
    feats: [...(casterBase.feats ?? []), featFromCompendium('Elemental Defense')],
  };
  assert.equal(ownsSpellshape(caster, 'Elemental Defense'), true);

  const option = buildCastOptions(caster).find((o) => o.kind === 'prepared' && o.spell.name === 'Breathe Fire' && o.defaultRank === 1 && !o.bondedRecall);
  assert.ok(option?.usable, 'Breathe Fire option must be usable');
  assert.ok(shapeSpell(option.spell, 'elemental-defense', 2), 'Breathe Fire (fire trait) should accept Elemental Defense');
  assert.equal(
    shapeSpell({ ...option.spell, traits: ['mental', 'occult'] } as SpellEntry, 'elemental-defense', 2),
    undefined,
    'non-element spell must reject Elemental Defense',
  );

  // Direct pay check confirms 2 * rank resistance for fire trait
  const paid = payForSpellshape([caster], caster.id, 'elemental-defense', option.spell, 2);
  assert.deepEqual(elementalDefenseResistances(paid[0]), [{ type: 'fire', value: 4 }]);

  // Live AtomicSpellSave execution
  const g = { encounter, tileMap: new Map(), lightSources: [], darknessZones: [], round: 1, turnOwnerId: caster.id };
  const selection = { actorId: caster.id, optionKey: option.key, rank: 1, actionCost: 2 as const };
  const state = [caster, ...actors.filter((a) => a.side === 'enemy')];
  const req = shapedSaveSpellRequest('ed-cast', selection, 'elemental-defense', { aim: { x: 2, y: 1 }, state, spell: option.spell, g });
  assert.ok(req, 'Elemental Defense request should build');
  const start = initialCombatantSnapshot(state);
  const preview = previewDirectSaveSpell(start, req, g);
  assert.ok(preview.allowed, `Elemental Defense preview denied: ${JSON.stringify(preview)}`);
  const done = executeDirectSaveSpell(start, req, 0, g, { next: () => 0.1 });
  assert.equal(done.snapshot.receipts[0]?.status, 'completed');
  const updatedCaster = done.snapshot.state.find((c) => c.id === caster.id)!;
  assert.equal(updatedCaster.actionsRemaining, 0, '2-action spell + 1-action spellshape should spend 3 actions');
  assert.deepEqual(elementalDefenseResistances(updatedCaster), [{ type: 'fire', value: 2 }]);
}

// 2. Vampiric Spell: live spellshape through atomicSpellSave granting floor(maxDamage / 2) temp HP
{
  const draft = createRecommendedDraft('Wizard', 4);
  const sheet = buildCharacterSheetFromDraft({
    ...draft,
    selectedRank1Spells: ['Breathe Fire', ...draft.selectedRank1Spells.filter((n) => n !== 'Breathe Fire')],
    attachCompanion: false,
  });
  const encounter = makeEncounter();
  const actors = initializeCombatants([sheet], encounter, []);
  const casterBase = actors.find((a) => a.side === 'pc')!;
  const caster: Combatant = {
    ...casterBase,
    level: 4,
    tempHp: 0,
    feats: [...(casterBase.feats ?? []), featFromCompendium('Vampiric Spell')],
  };
  assert.equal(ownsSpellshape(caster, 'Vampiric Spell'), true);

  const option = buildCastOptions(caster).find((o) => o.kind === 'prepared' && o.spell.name === 'Breathe Fire' && o.defaultRank === 1 && !o.bondedRecall);
  assert.ok(option?.usable);
  assert.ok(shapeSpell(option.spell, 'vampiric-spell', 2));
  assert.equal(
    shapeSpell({ ...option.spell, damageFormula: undefined, damageComponents: [] } as SpellEntry, 'vampiric-spell', 2),
    undefined,
    'non-damaging spell must reject Vampiric Spell',
  );

  const g = { encounter, tileMap: new Map(), lightSources: [], darknessZones: [], round: 1, turnOwnerId: caster.id };
  const selection = { actorId: caster.id, optionKey: option.key, rank: 1, actionCost: 2 as const };
  const state = [caster, ...actors.filter((a) => a.side === 'enemy')];
  const req = shapedSaveSpellRequest('vs-cast', selection, 'vampiric-spell', { aim: { x: 2, y: 1 }, state, spell: option.spell, g });
  assert.ok(req, 'Vampiric Spell request should build');
  const start = initialCombatantSnapshot(state);
  const preview = previewDirectSaveSpell(start, req, g);
  assert.ok(preview.allowed, `Vampiric Spell preview denied: ${JSON.stringify(preview)}`);
  const done = executeDirectSaveSpell(start, req, 0, g, { next: () => 0.1 });
  assert.equal(done.snapshot.receipts[0]?.status, 'completed');
  const updatedCaster = done.snapshot.state.find((c) => c.id === caster.id)!;
  assert.equal(updatedCaster.actionsRemaining, 0);
  const vampiricChange = done.snapshot.receipts[0]?.changes?.find((c) => c.type === VAMPIRIC_SPELL_TEMP_HP);
  assert.ok(vampiricChange, 'Vampiric Spell should emit temp HP state change when damage is dealt');
  assert.equal(updatedCaster.tempHp, Number(vampiricChange.data.amount));
  assert.ok(updatedCaster.tempHp > 0, 'Vampiric Spell should grant positive temp HP');
}

// 3. Channeler's Stance: active-stance + apparition/vessel gating
{
  const spec = NONCORE_CASTER_FEAT_SPECS.channelersStance;
  const animist = {
    id: 'animist',
    side: 'pc',
    className: 'Animist',
    level: 4,
    feats: [{ id: spec.id, publishedFeatSourceId: spec.id, name: spec.name, category: 'Class', level: 1, summary: '', ruleStatus: 'resolved' }],
    stanceState: { active: { id: spec.id, effectIds: [spec.id] }, lastEnteredTurn: 1 },
  } as unknown as Combatant;
  const pools = { ...animist, spellcasters: [{ name: 'Animist (Divine)' }, { name: 'Apparition (Divine)' }] } as Combatant;
  const fire = { name: 'Ignition', damageType: 'fire', traits: ['fire'] } as SpellEntry, spirit = { ...fire, damageType: 'spirit' } as SpellEntry;
  const bile = { ...fire, isFocus: true, publishedSpellSourceId: 'spells:PrlR2sLWeiuTcPF2' } as SpellEntry;
  const own = { castKind: 'spontaneous', casterIndex: 1 } as const, focus = { castKind: 'focus', casterIndex: 0 } as const;
  assert.equal(channelersStanceDamageBonus(pools, fire, own, 2), 2);
  assert.equal(channelersStanceDamageBonus(pools, bile, focus, 3), 3);
  assert.equal(channelersStanceDamageBonus(pools, bile, { castKind: 'repeat', casterIndex: 0 }, 3), 3, 'Sustaining a vessel spell also gains it');
  assert.equal(channelersStanceDamageBonus(pools, fire, { ...own, casterIndex: 0 }, 2), 0, 'a prepared animist spell is no apparition spell');
  assert.equal(channelersStanceDamageBonus(pools, { ...bile, publishedSpellSourceId: 'spells:other' }, focus, 2), 0, 'another focus spell is no vessel spell');
  assert.equal(channelersStanceDamageBonus(pools, spirit, own, 2), 0, 'spirit is not energy damage');
  assert.equal(channelersStanceDamageBonus({ ...pools, stanceState: {} }, fire, own, 2), 0, 'inactive stance must not gain bonus');
  assert.equal(channelersStanceDamageBonus({ ...pools, feats: [] }, fire, own, 2), 0, 'unowned feat must not gain bonus');
  assert.equal(channelersStanceHealingBonus(pools, { traits: ['healing', 'vitality'] }, 2), 2);
  assert.equal(channelersStanceHealingBonus(pools, { traits: ['healing'] }, 2), 0);
}

// 4. Spellshapes of the Player Core classes, cast through the shared routes.
{
  const spells = {
    arcane: ['Breathe Fire', 'Snowball', 'Ignition'],
    divine: ['Heal', 'Harm'],
    occult: ['Rallying Anthem'],
  };
  const setup = (className: string, feat: string, tradition: keyof typeof spells, allies: { x: number; y: number }[] = []) => {
    const encounter = makeEncounter();
    const sheet = buildCharacterSheetFromDraft({ ...createRecommendedDraft(className, 4), attachCompanion: false });
    const actors = initializeCombatants([sheet], encounter, []);
    const base = actors.find((a) => a.side === 'pc')!;
    const caster: Combatant = {
      ...base,
      heroPoints: 0,
      feats: [...(base.feats ?? []).filter((f) => ![feat, 'Widen Spell', 'Reach Spell'].includes(f.name)), featFromCompendium(feat)],
      spellcasters: [{ ...base.spellcasters![0], name: 'Shapes', castingType: 'spontaneous', tradition, slotsMax: { 1: 4 }, slotsUsed: {}, preparedSlots: undefined, spells: spells[tradition].map((n) => resolveSpellEntry(n, n === 'Rallying Anthem' ? 0 : 1, tradition, 4)!) }],
    };
    const friends = allies.map((at, i) => ({ ...base, id: 'friend-' + i, name: 'Friend ' + i, spellcasters: [], focusSpells: [], feats: [], ...at }));
    const state = [caster, ...friends, ...actors.filter((a) => a.side === 'enemy').map((a) => ({ ...a, id: 'wolf-' + (a.id.includes('wolf-1') ? 1 : 2), currentHp: 60, maxHp: 60 }))];
    const g = { encounter, tileMap: new Map(), lightSources: [], darknessZones: [], round: 1, turnOwnerId: caster.id };
    const pick = (name: string) => buildCastOptions(caster).find((o) => o.spell.name === name && o.usable)!;
    return { caster, friends, state, g, pick, encounter };
  };

  // Divine Infusion: Heal gives the healed creature vitality dice on melee Strikes.
  {
    const { caster, friends, state, g, pick } = setup('Cleric', 'Divine Infusion', 'divine', [{ x: 1, y: 2 }]);
    const cast = (spell: string, target: string, from = state) => {
      const option = pick(spell);
      const request = withSpellshape(compiledEffectSpellRequest('infuse:' + spell, { actorId: caster.id, optionKey: option.key, rank: 1, actionCost: 2 }, target), 'divine-infusion');
      const start = initialCombatantSnapshot(from);
      const preview = previewCompiledEffectSpell(start, request, g);
      return preview.allowed ? executeCompiledEffectSpell(start, request, 0, g, { next: () => 0.4 }) : preview;
    };
    const done = cast('Heal', friends[0].id);
    assert.ok('status' in done && done.status === 'completed', JSON.stringify(done).slice(0, 400));
    const healed = done.snapshot.state.find((a) => a.id === friends[0].id)!;
    const mark = healed.conditions.find((c) => c.name === 'Divine Infusion');
    assert.deepEqual([mark?.value, mark?.damageType, mark?.expiresAt, mark?.expiresOnId], [1, 'vitality', 'end', healed.id]);
    assert.equal(done.snapshot.state[0].actionsRemaining, 0, 'the shape costs one action and Heal two');
    const melee = healed.weapons.find((w) => !w.isRanged)!;
    assert.deepEqual(divineInfusionDamage(healed, melee), [{ category: 'ordinary', formula: '1d6', damageType: 'vitality' }]);
    assert.deepEqual(divineInfusionDamage(healed, { ...melee, isRanged: true }), [], 'only melee weapons and unarmed attacks');
    assert.ok(!('status' in cast('Harm', friends[0].id)), 'Harm does not restore a living creature');
    assert.ok(!('status' in cast('Heal', friends[0].id, state.map((a) => (a.id === caster.id ? { ...a, feats: [] } : a)))), 'the feat is required');
  }

  // Tender Ministrations: a slot spell on one frightened creature also lowers its fear.
  {
    const { caster, friends, state: calm, g, pick } = setup('Cleric', 'Tender Ministrations', 'divine', [{ x: 1, y: 2 }]);
    const state = calm.map((a) => (a.id === friends[0].id ? { ...a, currentHp: 5, conditions: [{ name: 'Frightened' as const, value: 2 }] } : a));
    const cast = (from: typeof state) => {
      const request = withSpellshape(compiledEffectSpellRequest('tender', { actorId: caster.id, optionKey: pick('Heal').key, rank: 1, actionCost: 2 }, friends[0].id), 'tender-ministrations');
      const start = initialCombatantSnapshot(from), preview = previewCompiledEffectSpell(start, request, g);
      return preview.allowed ? executeCompiledEffectSpell(start, request, 0, g, { next: () => 0.4 }) : preview;
    };
    const done = cast(state);
    assert.ok('status' in done && done.status === 'completed', JSON.stringify(done).slice(0, 400));
    const eased = done.snapshot.state.find((a) => a.id === friends[0].id)!;
    assert.deepEqual([eased.conditions.find((c) => c.name === 'Frightened')?.value, eased.currentHp > 5, done.snapshot.state[0].actionsRemaining], [1, true, 0]);
    assert.ok(!('status' in cast(calm)), 'nothing to ease');
    assert.ok(!('status' in cast(state.map((a) => (a.id === caster.id ? { ...a, feats: [] } : a)))), 'the feat is required');
    assert.equal(shapeSpell({ ...pick('Heal').spell, rank: 0 }, 'tender-ministrations', 1), undefined, 'no cantrips');
  }

  // Restorative Strike: a 1-action Heal on yourself without manipulate, then a melee Strike whose hit heals a second creature.
  {
    const { caster, friends, state: opening, g, pick } = setup('Cleric', 'Restorative Strike', 'divine', [{ x: 2, y: 2 }]);
    const state = opening.map((a) => (a.id === caster.id ? { ...a, currentHp: 5, playerSpecials: ['Deity: Iomedae'] } : a.id === friends[0].id ? { ...a, currentHp: 5 } : a.id === 'wolf-1' ? { ...a, x: caster.x + 1, y: caster.y, ac: 5 } : a))
      .map((a) => (a.id === friends[0].id ? { ...a, x: caster.x + 2, y: caster.y } : a));
    const cast = (target: string, from = state, actionCost: 1 | 2 = 1) => {
      const request = withSpellshape(compiledEffectSpellRequest('restore', { actorId: caster.id, optionKey: pick('Heal').key, rank: 1, actionCost }, target), 'restorative-strike');
      const start = initialCombatantSnapshot(from);
      const preview = previewCompiledEffectSpell(start, request, g);
      return preview.allowed ? executeCompiledEffectSpell(start, request, 0, g, { next: () => 0.4 }) : preview;
    };
    assert.ok(!shapeSpell({ ...pick('Heal').spell, traits: ['healing', 'manipulate'] }, 'restorative-strike', 1)!.traits!.includes('manipulate'));
    assert.ok(!('status' in cast(friends[0].id)), 'the spell heals the cleric');
    assert.ok(!('status' in cast(caster.id, state, 2)), 'only the 1-action form');
    assert.ok(!('status' in cast(caster.id, state.filter((a) => a.side === 'pc'))), 'a foe must be in reach');
    const healed = cast(caster.id);
    assert.ok('status' in healed && healed.status === 'completed', JSON.stringify(healed).slice(0, 400));
    const after = healed.snapshot.state.find((a) => a.id === caster.id)!, gained = after.currentHp - 5;
    assert.equal(after.actionsRemaining, 2, 'the healing costs one action');
    assert.equal(after.conditions.find((c) => c.name === 'Restorative Strike')?.value, gained);
    const weapon = after.weapons.find((w) => !w.isRanged && w.traits.includes('unarmed')) ?? after.weapons.find((w) => !w.isRanged)!, foe = healed.snapshot.state.find((a) => a.id === 'wolf-1')!;
    assert.deepEqual(restorativeAllies(healed.snapshot.state, after, foe).map((a) => a.id), [friends[0].id]);
    const strike = dispatchCombatAction(healed.snapshot, strikeVariantRequest('restore-hit', caster.id, RESTORATIVE_STRIKE, 'wolf-1', weapon.id, friends[0].id), healed.snapshot.revision, { encounter: g.encounter, tileMap: g.tileMap, strike: g }, { next: () => 0.8 });
    assert.ok(strike.route.route === 'resolver' && strike.route.result.status === 'completed', JSON.stringify('result' in strike.route && 'issues' in strike.route.result ? strike.route.result.issues : strike.route).slice(0, 600));
    const end = strike.snapshot.state;
    assert.equal(end.find((a) => a.id === friends[0].id)!.currentHp, 5 + gained, 'the hit heals the chosen creature by the same amount');
    assert.ok(!end.find((a) => a.id === caster.id)!.conditions.some((c) => c.name === 'Restorative Strike'), 'the Strike uses it up');
    const row = strikeVariant(RESTORATIVE_STRIKE)!;
    assert.equal(row.attackModifiers!(after, foe, { ...weapon, name: 'Longsword', traits: [], baseItem: 'longsword' } as never).length, 1, 'Iomedae favors the longsword');
    assert.equal(row.attackModifiers!(after, foe, { ...weapon, name: 'Fist', traits: ['Unarmed'] }).length, 0);
    assert.ok(row.issue(caster, foe, weapon)!.includes('Heal yourself'));
  }

  // Snowdrift Spell: the chosen creature's square and those around it become difficult terrain.
  {
    const { caster, state, g, pick, encounter } = setup('Druid', 'Snowdrift Spell', 'arcane');
    const cast = (name: string, choice: `snowdrift:${string}`, roll = 0.8) => {
      const option = pick(name);
      const request = withSpellshape(compiledEffectSpellRequest('snow:' + name, { actorId: caster.id, optionKey: option.key, rank: option.defaultRank ?? 1, actionCost: 2 }, 'wolf-2'), choice);
      const start = initialCombatantSnapshot(state);
      const preview = previewCompiledEffectSpell(start, request, g);
      return preview.allowed ? executeCompiledEffectSpell(start, request, 0, g, { next: () => roll }) : preview;
    };
    const missed = cast('Snowball', 'snowdrift:wolf-2', 0.05);
    assert.ok('status' in missed && missed.status === 'completed' && !combatTerrainRoster(missed.snapshot.state, encounter).length, 'a miss leaves no snow');
    const done = cast('Snowball', 'snowdrift:wolf-2');
    assert.ok('status' in done && done.status === 'completed', JSON.stringify(done).slice(0, 400));
    const [snow, ...more] = combatTerrainRoster(done.snapshot.state, encounter);
    assert.ok(snow && !more.length);
    assert.deepEqual([snow.cells.length, snow.difficult, snow.duration.boundary, snow.duration.remaining], [9, true, 'start', 1]);
    validateCombatTerrainHistory(done.snapshot.state, done.snapshot.receipts, encounter);
    assert.ok(!('status' in cast('Snowball', 'snowdrift:wolf-1')), 'the creature must be affected by the spell');
    assert.equal(shapeSpell(pick('Ignition').spell, 'snowdrift', 2), undefined, 'fire spells melt the snow');
  }

  // Knowledge of Shapes: Widen Spell for no action, raising cursebound.
  {
    const { caster, state, g, pick } = setup('Oracle', 'Knowledge of Shapes', 'arcane');
    const option = pick('Breathe Fire'), selection = { actorId: caster.id, optionKey: option.key, rank: 1, actionCost: 2 as const };
    const build = (from: Combatant[], choice: 'widen' | 'widen:known') => shapedSaveSpellRequest('known:' + choice, selection, choice, { aim: { x: 2, y: 1 }, state: from, spell: option.spell, g })!;
    const start = initialCombatantSnapshot(state), request = build(state, 'widen:known');
    const preview = previewDirectSaveSpell(start, request, g);
    assert.ok(preview.allowed, JSON.stringify(preview));
    const done = executeDirectSaveSpell(start, request, 0, g, { next: () => 0.4 });
    assert.equal(done.status, 'completed');
    assert.equal(done.snapshot.state[0].actionsRemaining, 1, 'only the spell costs actions');
    assert.equal(curseboundValue(done.snapshot.state[0]), curseboundValue(caster) + 1);
    assert.equal(previewDirectSaveSpell(start, build(state, 'widen'), g).allowed, false, 'without Widen Spell the ordinary shape stays unavailable');
    const cursed = state.map((a) => (a.id === caster.id ? { ...a, conditions: [{ name: 'Cursebound' as const, value: 4 }] } : a));
    assert.equal(previewDirectSaveSpell(initialCombatantSnapshot(cursed), build(cursed, 'widen:known'), g).allowed, false, 'not past the highest cursebound value');
    assert.equal(previewDirectSaveSpell(start, { ...request, actionId: request.actionId.replace('free-shaped', 'shaped') }, g).allowed, false, 'the free shape and its action cost must agree');
  }

  // In Tune: the anthem spreads from an ally 55 feet away and reaches that ally's neighbour.
  {
    const wide = setup('Bard', 'In Tune', 'occult', [{ x: 11, y: 1 }, { x: 11, y: 11 }]);
    const { caster, friends, g, pick } = wide;
    const state = wide.state.map((a) => (a.id === caster.id ? { ...a, x: 0, y: 1 } : a));
    const option = pick('Rallying Anthem'), selection = { actorId: caster.id, optionKey: option.key, rank: option.defaultRank ?? 0, actionCost: 1 as const };
    const spell = option.spell;
    const request = compiledAllySpellRequest('tune', selection, state, spell, g, undefined, `in-tune:${friends[0].id}`)!;
    assert.deepEqual([...request.targetIds].sort(), [caster.id, ...friends.map((f) => f.id)].sort(), 'everyone within 60 feet of the ally');
    assert.deepEqual(compiledAllySpellRequest('tune-off', selection, state, spell, g)?.targetIds.includes(friends[1].id), false, 'cast normally, the far friend is out of reach');
    const start = initialCombatantSnapshot(state), preview = previewCompiledEffectSpell(start, request, g);
    assert.ok(preview.allowed, JSON.stringify(preview));
    const done = executeCompiledEffectSpell(start, request, 0, g, { next: () => 0.4 });
    assert.equal(done.status, 'completed', JSON.stringify(done).slice(0, 400));
    assert.equal(done.snapshot.state[0].actionsRemaining, 1);
    assert.ok(friends.every((f) => done.snapshot.state.find((a) => a.id === f.id)!.compiledEffects?.groups.length));
    assert.equal(compiledAllySpellRequest('tune-foe', selection, state, spell, g, undefined, 'in-tune:wolf-1'), undefined, 'willing ally only');
  }

  // Vampiric Spell also counts a spell attack's damage.
  {
    const { caster, state, g, pick } = setup('Wizard', 'Vampiric Spell', 'arcane');
    const option = pick('Snowball');
    const request = withSpellshape(compiledEffectSpellRequest('drain', { actorId: caster.id, optionKey: option.key, rank: option.defaultRank ?? 1, actionCost: 2 }, 'wolf-2'), 'vampiric-spell');
    const start = initialCombatantSnapshot(state), preview = previewCompiledEffectSpell(start, request, g);
    assert.ok(preview.allowed, JSON.stringify(preview));
    const done = executeCompiledEffectSpell(start, request, 0, g, { next: () => 0.8 });
    assert.equal(done.status, 'completed', JSON.stringify(done).slice(0, 400));
    const lost = 60 - done.snapshot.state.find((a) => a.id === 'wolf-2')!.currentHp;
    assert.ok(lost > 1);
    assert.equal(done.snapshot.state[0].tempHp, Math.floor(lost / 2));
  }
  // Cast Down (L6 Cleric): damaging Harm/Heal knocks target Prone; crit failure also applies -10 ft Speed status penalty for 1 minute.
  {
    const base = setup('Cleric', 'Cast Down', 'divine', [{ x: 1, y: 2 }]);
    const caster: Combatant = { ...base.caster, level: 6, feats: [...(base.caster.feats ?? []).filter((f) => f.name !== 'Cast Down'), { ...featFromCompendium('Cast Down'), level: 6 }] };
    const state = base.state.map((a) => (a.id === caster.id ? caster : a.id === 'wolf-1' ? { ...a, saves: { ...a.saves, fortitude: 5 } } : a));
    const cast = (spell: string, target: string, roll: number, from = state) => {
      const option = buildCastOptions(caster).find((o) => o.spell.name === spell && o.usable)!;
      const request = withSpellshape(compiledEffectSpellRequest('cast-down:' + spell, { actorId: caster.id, optionKey: option.key, rank: 1, actionCost: 2 }, target), 'cast-down');
      const start = initialCombatantSnapshot(from);
      const preview = previewCompiledEffectSpell(start, request, base.g);
      return preview.allowed ? executeCompiledEffectSpell(start, request, 0, base.g, { next: () => roll }) : preview;
    };
    // Failure on Harm save -> takes damage and is knocked Prone, no Speed penalty.
    const failed = cast('Harm', 'wolf-1', 0.35);
    assert.ok('status' in failed && failed.status === 'completed', JSON.stringify(failed).slice(0, 400));
    const wolfFail = failed.snapshot.state.find((a) => a.id === 'wolf-1')!;
    assert.ok(wolfFail.currentHp < 60 && wolfFail.conditions.some((c) => c.name === 'Prone'), 'damaged foe is knocked Prone');
    assert.ok(!wolfFail.conditions.some((c) => c.conditionSpeedPenaltyFt === -10), 'no Speed penalty on ordinary failure');
    assert.equal(failed.snapshot.state[0].actionsRemaining, 0, 'Cast Down (1) + Harm (2) = 3 actions');
    // Critical failure on Harm save -> knocked Prone AND -10 ft Speed penalty for 1 minute (10 rounds).
    const critFail = cast('Harm', 'wolf-1', 0.02);
    assert.ok('status' in critFail && critFail.status === 'completed');
    const wolfCritFail = critFail.snapshot.state.find((a) => a.id === 'wolf-1')!;
    assert.ok(wolfCritFail.conditions.some((c) => c.name === 'Prone'), 'crit fail knocks Prone');
    const speedPen = wolfCritFail.conditions.find((c) => c.conditionSpeedPenaltyFt === -10);
    assert.ok(speedPen && speedPen.durationRounds === 10 && speedPen.expiresAt === 'start', 'crit fail applies 1-minute -10 ft Speed penalty');
    // Critical success on Harm save -> 0 damage -> NOT knocked Prone.
    const critSave = cast('Harm', 'wolf-1', 0.99);
    assert.ok('status' in critSave && critSave.status === 'completed');
    const wolfCritSave = critSave.snapshot.state.find((a) => a.id === 'wolf-1')!;
    assert.equal(wolfCritSave.currentHp, 60);
    assert.ok(!wolfCritSave.conditions.some((c) => c.name === 'Prone'), 'zero damage does not knock Prone');
    // Reject Heal on a living ally (healing, not damaging) and reject without feat.
    assert.ok(!('status' in cast('Heal', base.friends[0].id, 0.4)), 'Cast Down requires damaging Heal or Harm');
    assert.ok(!('status' in cast('Harm', 'wolf-1', 0.35, state.map((a) => (a.id === caster.id ? { ...a, feats: [] } : a)))), 'the feat is required');
  }
  // Heroic Recovery (L10 Cleric): Heal on a single living creature grants +5 ft Speed, +1 attack, +1 damage for 1 round and stands if Prone.
  {
    const base = setup('Cleric', 'Heroic Recovery', 'divine', [{ x: 1, y: 2 }]);
    const caster: Combatant = { ...base.caster, level: 10, feats: [...(base.caster.feats ?? []).filter((f) => f.name !== 'Heroic Recovery'), { ...featFromCompendium('Heroic Recovery'), level: 10 }] };
    const allyId = base.friends[0].id;
    const state = base.state.map((a) => (a.id === caster.id ? caster : a.id === allyId ? { ...a, currentHp: 20, maxHp: 60, conditions: [{ name: 'Prone' as const }] } : a));
    const cast = (spell: string, target: string, from = state) => {
      const option = buildCastOptions(caster).find((o) => o.spell.name === spell && o.usable)!;
      const request = withSpellshape(compiledEffectSpellRequest('heroic-recovery:' + spell, { actorId: caster.id, optionKey: option.key, rank: 1, actionCost: 2 }, target), 'heroic-recovery');
      const start = initialCombatantSnapshot(from);
      const preview = previewCompiledEffectSpell(start, request, base.g);
      return preview.allowed ? executeCompiledEffectSpell(start, request, 0, base.g, { next: () => 0.5 }) : preview;
    };
    const done = cast('Heal', allyId);
    assert.ok('status' in done && done.status === 'completed', JSON.stringify('issues' in done ? done.issues : done).slice(0, 400));
    const healedAlly = done.snapshot.state.find((a) => a.id === allyId)!;
    assert.ok(healedAlly.currentHp > 20, 'ally regains HP from Heal');
    assert.equal(healedAlly.conditions.some((c) => c.name === 'Prone'), false, 'Heroic Recovery stands a Prone ally');
    assert.ok(healedAlly.compiledEffects?.groups.some((g) => g.sourceId === 'feats:KR78kinMmAZQHeoa'), 'Heroic Recovery applies compiled status bonuses (+1 attack/damage, +5 ft Speed)');
    assert.equal(done.snapshot.state[0].actionsRemaining, 0, 'Heroic Recovery (1) + Heal (2) = 3 actions');
    // Reject Harm and reject without feat.
    assert.ok(!('status' in cast('Harm', 'wolf-1')), 'Heroic Recovery requires Heal on a living creature');
    assert.ok(!('status' in cast('Heal', allyId, state.map((a) => (a.id === caster.id ? { ...a, feats: [] } : a)))), 'the feat is required');
  }
  // Defensive Recovery (L12 Cleric): Heal or Harm restoring HP to a single target grants +2 status bonus to AC and saves for 1 round.
  {
    const base = setup('Cleric', 'Defensive Recovery', 'divine', [{ x: 1, y: 2 }]);
    const caster: Combatant = { ...base.caster, level: 12, feats: [...(base.caster.feats ?? []).filter((f) => f.name !== 'Defensive Recovery'), { ...featFromCompendium('Defensive Recovery'), level: 12 }] };
    const allyId = base.friends[0].id;
    const state = base.state.map((a) => (a.id === caster.id ? caster : a.id === allyId ? { ...a, currentHp: 20, maxHp: 60 } : a));
    const cast = (spell: string, target: string, from = state) => {
      const option = buildCastOptions(caster).find((o) => o.spell.name === spell && o.usable)!;
      const request = withSpellshape(compiledEffectSpellRequest('defensive-recovery:' + spell, { actorId: caster.id, optionKey: option.key, rank: 1, actionCost: 2 }, target), 'defensive-recovery');
      const start = initialCombatantSnapshot(from);
      const preview = previewCompiledEffectSpell(start, request, base.g);
      return preview.allowed ? executeCompiledEffectSpell(start, request, 0, base.g, { next: () => 0.5 }) : preview;
    };
    const done = cast('Heal', allyId);
    assert.ok('status' in done && done.status === 'completed', JSON.stringify('issues' in done ? done.issues : done).slice(0, 400));
    const healedAlly = done.snapshot.state.find((a) => a.id === allyId)!;
    assert.ok(healedAlly.currentHp > 20, 'ally regains HP from Heal');
    assert.ok(healedAlly.compiledEffects?.groups.some((g) => g.sourceId === 'feats:d1ktdX1Fk37dG5ms'), 'Defensive Recovery applies +2 status bonus to AC and saves');
    assert.equal(done.snapshot.state[0].actionsRemaining, 0, 'Defensive Recovery (1) + Heal (2) = 3 actions');
    assert.ok(!('status' in cast('Harm', 'wolf-1')), 'Defensive Recovery rejects damaging Harm');
    assert.ok(!('status' in cast('Heal', allyId, state.map((a) => (a.id === caster.id ? { ...a, feats: [] } : a)))), 'the feat is required');
  }
}

console.log("L4-L12 spellshapes (Elemental Defense, Vampiric Spell, Cast Down, Heroic Recovery, Defensive Recovery) and Channeler's Stance passed.");
