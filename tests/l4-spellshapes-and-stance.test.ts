import assert from 'node:assert/strict';
import { createRecommendedDraft, buildCharacterSheetFromDraft } from '../src/lib/pf2eBuilderData';
import { initializeCombatants } from '../src/lib/combatEngine';
import { searchCreatures, instantiateCreature } from '../src/lib/bestiary';
import { lookupCompendiumFeat } from '../src/lib/pf2eRulesCompendium';
import { buildCastOptions } from '../src/lib/spellcasting';
import { initialCombatantSnapshot } from '../src/lib/rules/integration/basicCombatActions';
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
  channelersStanceActiveSpellDamageBonus,
} from '../src/lib/rules/integration/classFeatsL4NonCoreCasters';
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
  assert.equal(channelersStanceActiveSpellDamageBonus(animist, ['apparition', 'spirit'], 2), 2);
  assert.equal(channelersStanceActiveSpellDamageBonus(animist, ['vessel', 'fire'], 3), 3);
  assert.equal(channelersStanceActiveSpellDamageBonus(animist, ['arcane', 'fire'], 2), 0, 'non-apparition/vessel spell must not gain bonus');
  assert.equal(channelersStanceActiveSpellDamageBonus({ ...animist, stanceState: {} }, ['apparition'], 2), 0, 'inactive stance must not gain bonus');
  assert.equal(channelersStanceActiveSpellDamageBonus({ ...animist, feats: [] }, ['apparition'], 2), 0, 'unowned feat must not gain bonus');
}

console.log("L4 spellshapes (Elemental Defense, Vampiric Spell) and Channeler's Stance passed.");
