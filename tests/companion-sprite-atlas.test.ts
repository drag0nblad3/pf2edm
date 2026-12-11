import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COMPANION_SHEET_METADATA,
  COMPANION_SHEET_ORDER,
  COMPANION_SPRITE_LIST,
  COMPANION_SPRITES,
  companionSpriteUri,
  isCompanionSpriteId,
  isCompanionSpriteUri,
  parseCompanionSpriteUri,
  resolveCompanionSpriteId,
  resolveCompanionSpriteUri,
} from '../src/data/companionSpriteMetadata';
import {
  createAnimalCompanion,
  createEidolon,
  createFamiliar,
  createSummonedMinionCombatant,
  rescaleCompanionToLevel,
} from '../src/lib/pf2eCompanions';
import {
  CONSTRUCT_INNOVATION,
  createPrototypeConstruct,
} from '../src/lib/rules/integration/constructCompanion';
import type { Combatant } from '../src/types/pf2e';

test('companion sprite atlas defines exactly 96 unique cells across 6 4x4 sheets', () => {
  assert.equal(COMPANION_SHEET_ORDER.length, 6);
  assert.equal(COMPANION_SPRITE_LIST.length, 96);

  const occupied = new Set<string>();
  for (const cell of COMPANION_SPRITE_LIST) {
    assert.ok(isCompanionSpriteId(cell.id), cell.id);
    assert.equal(COMPANION_SPRITES[cell.id], cell);
    const sheet = COMPANION_SHEET_METADATA[cell.sheetId];
    assert.ok(cell.col >= 0 && cell.col < sheet.cols && cell.row >= 0 && cell.row < sheet.rows);
    const coordKey = `${cell.sheetId}:${cell.col},${cell.row}`;
    assert.ok(!occupied.has(coordKey), `duplicate cell ${coordKey}`);
    occupied.add(coordKey);

    const uri = companionSpriteUri(cell.id);
    assert.equal(isCompanionSpriteUri(uri), true);
    assert.equal(parseCompanionSpriteUri(uri), cell.id);
  }
  assert.equal(occupied.size, 96);

  for (const invalid of ['', 'sprite://companion/nope', 'sprite://companion/__proto__', 'https://example.com/a.png']) {
    assert.equal(isCompanionSpriteUri(invalid), false);
    assert.equal(parseCompanionSpriteUri(invalid), undefined);
  }
});

test('animal companion matcher adapts to size, maturity, mounts, and exotic species', () => {
  assert.equal(resolveCompanionSpriteId({ kind: 'animal_companion', subtype: 'Wolf', size: 'Medium', isMature: false }), 'comp_med_wolf');
  assert.equal(resolveCompanionSpriteId({ kind: 'animal_companion', subtype: 'Wolf', size: 'Large', isMature: true }), 'comp_lg_dire_wolf');
  assert.equal(resolveCompanionSpriteId({ kind: 'animal_companion', subtype: 'Bear', size: 'Medium', isMature: false }), 'comp_med_bear');
  assert.equal(resolveCompanionSpriteId({ kind: 'animal_companion', subtype: 'Bear', size: 'Large', isMature: true }), 'comp_lg_grizzly');
  assert.equal(resolveCompanionSpriteId({ kind: 'animal_companion', subtype: 'Cat', size: 'Medium', isMature: false }), 'comp_med_snow_leopard');
  assert.equal(resolveCompanionSpriteId({ kind: 'animal_companion', subtype: 'Cat', size: 'Large', isMature: true }), 'comp_lg_lion');
  assert.equal(resolveCompanionSpriteId({ kind: 'animal_companion', subtype: 'Horse', size: 'Large', isMount: true, isMature: false }), 'comp_lg_warhorse');
  assert.equal(resolveCompanionSpriteId({ kind: 'animal_companion', subtype: 'Horse', size: 'Large', isMount: true, isMature: true }), 'comp_lg_destrier');
  assert.equal(resolveCompanionSpriteId({ kind: 'animal_companion', subtype: 'Riding Drake', size: 'Large', isMount: true }), 'comp_lg_riding_drake');
  assert.equal(resolveCompanionSpriteId({ kind: 'animal_companion', subtype: 'Badger', size: 'Small' }), 'comp_sm_badger');
  assert.equal(resolveCompanionSpriteId({ kind: 'animal_companion', subtype: 'Bird', size: 'Small' }), 'comp_sm_falcon');
  assert.equal(resolveCompanionSpriteId({ kind: 'animal_companion', subtype: 'Triceratops', size: 'Large' }), 'comp_lg_triceratops');
  assert.equal(resolveCompanionSpriteId({ kind: 'animal_companion', subtype: 'Griffon', size: 'Large', isMount: true }), 'comp_lg_griffon');
});

test('construct, eidolon, familiar, and summon matchers map all core variants', () => {
  assert.equal(
    resolveCompanionSpriteId({
      kind: 'minion',
      constructPrototype: { sourceId: CONSTRUCT_INNOVATION, size: 'Small', secondary: 'piercing', modification: 'accelerated-mobility' },
    }),
    'inv_clockwork_hound'
  );
  assert.equal(
    resolveCompanionSpriteId({
      kind: 'minion',
      constructPrototype: { sourceId: CONSTRUCT_INNOVATION, size: 'Medium', secondary: 'slashing', modification: 'increased-size' },
    }),
    'inv_brass_juggernaut'
  );
  assert.equal(
    resolveCompanionSpriteId({
      kind: 'minion',
      constructPrototype: { sourceId: CONSTRUCT_INNOVATION, size: 'Medium', secondary: 'piercing', modification: 'projectile-launcher-p' },
      constructBreakthrough: 'turret-configuration',
    }),
    'inv_mortar_turret'
  );
  assert.equal(
    resolveCompanionSpriteId({
      kind: 'minion',
      constructPrototype: { sourceId: CONSTRUCT_INNOVATION, size: 'Medium', secondary: 'piercing', modification: 'wonder-gears' },
      constructRevolution: 'flight-chassis',
    }),
    'inv_ornithopter_drone'
  );

  assert.equal(resolveCompanionSpriteId({ kind: 'eidolon', subtype: 'Dragon Eidolon' }), 'eid_dragon');
  assert.equal(resolveCompanionSpriteId({ kind: 'eidolon', subtype: 'Angel Eidolon' }), 'eid_angel');
  assert.equal(resolveCompanionSpriteId({ kind: 'eidolon', subtype: 'Devotion Phantom' }), 'eid_devotion_phantom');
  assert.equal(resolveCompanionSpriteId({ kind: 'eidolon', subtype: 'Construct Eidolon' }), 'eid_construct');
  assert.equal(resolveCompanionSpriteId({ kind: 'eidolon', subtype: 'Psychopomp Eidolon' }), 'eid_psychopomp');

  assert.equal(resolveCompanionSpriteId({ kind: 'familiar', name: 'Daji', subtype: 'Fox Familiar' }), 'fam_fox');
  assert.equal(resolveCompanionSpriteId({ kind: 'familiar', name: 'Pip', subtype: 'Familiar' }), 'fam_raven');
  assert.equal(resolveCompanionSpriteId({ kind: 'familiar', name: 'Sprout', subtype: 'Leshy Familiar' }), 'fam_leshy');

  assert.equal(resolveCompanionSpriteId({ kind: 'summon', summonCategory: 'elemental', spellRank: 1, name: 'Summoned Ember Wisp' }), 'summon_fire_mephit');
  assert.equal(resolveCompanionSpriteId({ kind: 'summon', summonCategory: 'undead', spellRank: 2, name: 'Summoned Skeletal Guard' }), 'necro_bone_thrall');
  assert.equal(resolveCompanionSpriteId({ kind: 'summon', summonCategory: 'celestial', spellRank: 3, name: 'Lantern Archon' }), 'summon_lantern_archon');
});

test('companion factories wire sprite URIs and rescale upgrades auto-sprites while preserving manual overrides', () => {
  const wolf = createAnimalCompanion('Wolf', 1, { name: 'Fang' });
  assert.equal(wolf.portraitUrl, companionSpriteUri('comp_med_wolf'));

  const matureWolf = rescaleCompanionToLevel(wolf, 4, 52, 20, true);
  assert.equal(matureWolf.size, 'Large');
  assert.equal(matureWolf.portraitUrl, companionSpriteUri('comp_lg_dire_wolf'));

  const customPicked = { ...wolf, portraitUrl: companionSpriteUri('comp_med_raptor') };
  const rescaledCustom = rescaleCompanionToLevel(customPicked, 4, 52, 20, true);
  assert.equal(rescaledCustom.portraitUrl, companionSpriteUri('comp_med_raptor'));

  const eidolon = createEidolon('Dragon Eidolon', 3, 40, 'Aurex');
  assert.equal(eidolon.portraitUrl, companionSpriteUri('eid_dragon'));

  const familiar = createFamiliar(2, 18, 'Pip');
  assert.equal(familiar.portraitUrl, companionSpriteUri('fam_raven'));

  const construct = createPrototypeConstruct(
    'cst-1',
    'Clanker',
    7,
    { sourceId: CONSTRUCT_INNOVATION, size: 'Medium', secondary: 'piercing', modification: 'projectile-launcher-p' },
    1,
    'turret-configuration'
  );
  assert.equal(construct.portraitUrl, companionSpriteUri('inv_mortar_turret'));

  const dummyMaster = { id: 'pc-1', initiative: 15 } as Combatant;
  const summoned = createSummonedMinionCombatant('undead', 2, dummyMaster, 3, 4, 0);
  assert.equal(summoned.portraitUrl, resolveCompanionSpriteUri({ kind: 'summon', summonCategory: 'undead', spellRank: 2, name: summoned.name, size: 'Medium' }));
});
