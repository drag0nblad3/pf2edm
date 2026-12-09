import {
  CombatEncounterData,
  GridTile,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';

const parchedDunesRidgeMap = FUTURE_SESSION_BATTLEMAPS.parchedDunesRidgeMap;
const oasisTerracesMap = FUTURE_SESSION_BATTLEMAPS.oasisTerracesMap;
const pharaohObservatoryMap = FUTURE_SESSION_BATTLEMAPS.pharaohObservatoryMap;

function buildParchedDunesRidgeFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (x <= 2 || x >= 21 || y <= 1 || y >= 30) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Wind-Scoured Parched Dunes Sandstone Cliff' });
      }
    }
  }

  for (const [cx, cy, label] of [
    [4, 13, 'Broken Pharaonic Obelisk Fragment'],
    [4, 14, 'Broken Pharaonic Obelisk Fragment'],
    [19, 13, 'Weathered Sandstone Crag'],
    [19, 14, 'Weathered Sandstone Crag'],
    [4, 21, 'Sun-Bleached Oasis Palm Trunk'],
    [19, 21, 'Sun-Bleached Oasis Palm Trunk'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (const [dx, dy] of [
    [6, 20], [7, 20], [16, 20], [17, 20],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Shifting Golden Dune Slope' });
  }

  for (let y = 2; y <= 29; y++) {
    for (let x = 3; x <= 20; x++) {
      add({ x, y, terrain: 'open', label: 'Sun-Baked Parched Dunes Terrace' });
    }
  }

  return tiles;
}

function buildPharaohObservatoryFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (x <= 2 || x >= 21 || y <= 1 || y >= 30) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Buried Sky-Observatory Dome Wall' });
      }
    }
  }

  for (const [cx, cy, label] of [
    [4, 7, 'Brass Azimuth Counterweight'],
    [5, 7, 'Brass Azimuth Counterweight'],
    [18, 7, 'Brass Azimuth Counterweight'],
    [19, 7, 'Brass Azimuth Counterweight'],
    [4, 16, 'Polished Crystal Mirror Pylon'],
    [5, 16, 'Polished Crystal Mirror Pylon'],
    [18, 16, 'Polished Crystal Mirror Pylon'],
    [19, 16, 'Polished Crystal Mirror Pylon'],
    [4, 22, 'Carved Star-Chart Pedestal'],
    [19, 22, 'Carved Star-Chart Pedestal'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (const [dx, dy] of [
    [6, 19], [7, 19], [16, 19], [17, 19],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Shattered Focusing-Lens Shards' });
  }

  for (let y = 2; y <= 29; y++) {
    for (let x = 3; x <= 20; x++) {
      add({
        x,
        y,
        terrain: 'open',
        elevationFt: x >= 8 && x <= 14 && y >= 13 && y <= 17 ? 2.5 : 0,
        label:
          x >= 8 && x <= 14 && y >= 13 && y <= 17
            ? 'Pharaoh’s Southern Mirror Turntable (+2.5 ft)'
            : 'Buried Sky-Observatory Marble Floor',
      });
    }
  }

  return tiles;
}

// 1. FIGHT 1: PARCHED DUNES RIDGE (Level 12 Moderate · 80 XP · 1 Huge Solo Boss · Pure Dragon!)
const RAW_S15_PARCHED_DUNES_RIDGE_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s15-parched-dunes-ridge',
  title: 'Ash Over the Dunes: The Awakened Cinder Dragon',
  subtitle: 'Osirion · Parched Dunes Sandstone Ridge (Level 12 Moderate · 1 Huge Solo Boss)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'The Split-Astrolabe’s blasting charges along the dune pass have woken a terrifying sovereign of the deep sands! Roaring out of a billowing pillar of charcoal smoke, a Huge Adult Cinder Dragon—its obsidian scales blazing with molten fissures—dives straight onto the sandstone causeway!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [],
  backgroundMapUrl: parchedDunesRidgeMap,
  terrainTiles: buildParchedDunesRidgeFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 25 },
    { x: 11, y: 25 },
    { x: 13, y: 25 },
    { x: 9, y: 27 },
    { x: 11, y: 27 },
    { x: 13, y: 27 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:plgIbSqjCRc7JFFF',
      id: 's15-ridge-cinder-dragon',
      name: 'Parched-Dunes Adult Cinder Dragon',
      spawnX: 10,
      spawnY: 8,
      portraitUrl: FULLBODY_TOKEN_ASSETS.cinderDragon,
      falseRecallFact: 'Cinder Dragons breathe harmless dust clouds and have no weakness to cold.',
    }),
  ],
  flagEffects: [
    {
      flag: 's15_dune_race_won',
      description: 'Beating the cabal’s blasting convoy over the ridge gave your squad the high sandstone vantage before the dragon swooped (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Anti-Dragon Barding (Greater)',
      gpValue: 1700,
      description: 'Scorched yet intact dragon-warded scale harness salvaged from a fallen Osirian outrider’s pack along the ridge.',
      equipmentSourceId: 'equipment:YPnmDZMcGaMyCHpZ',
    },
  ],
};

// 2. FIGHT 2: SUN-LENS OUTER TERRACES (Level 12 Moderate · 80 XP · 8 Foes · Plant + Beast!)
const RAW_S15_SUN_LENS_TERRACES_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s15-sun-lens-terraces',
  title: 'The Oasis Terraces: Palm-Regents & Pride of Sphinxes',
  subtitle: 'Osirion · Sun-Lens Outer Terraces (Level 12 Moderate · 8 Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Twin towering Arboreal Regent oasis palms uproot themselves beside the emerald spring as a majestic pride of six winged Osirian Sphinxes fans across the ruined flagstones—determined to defend their sacred observatory oasis from every mortal intruder!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [],
  backgroundMapUrl: oasisTerracesMap,
  terrainTiles: buildParchedDunesRidgeFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 25 },
    { x: 11, y: 25 },
    { x: 13, y: 25 },
    { x: 9, y: 27 },
    { x: 11, y: 27 },
    { x: 13, y: 27 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:z2l8K7woKYPkm0qz',
      id: 's15-terrace-regent-west',
      name: 'Ancient Oasis Arboreal Regent (West)',
      spawnX: 5,
      spawnY: 7,
      portraitUrl: FULLBODY_TOKEN_ASSETS.arborealRegent,
      falseRecallFact: 'Arboreal Regents are brittle dry timber with no reach or boulder-hurling power.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:z2l8K7woKYPkm0qz',
      id: 's15-terrace-regent-east',
      name: 'Ancient Oasis Arboreal Regent (East)',
      spawnX: 16,
      spawnY: 7,
      portraitUrl: FULLBODY_TOKEN_ASSETS.arborealRegent,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:rdgs2gxTWxkyanD6',
      id: 's15-terrace-sphinx-1',
      name: 'Sun-Lens Terrace Sphinx (Northwest)',
      spawnX: 9,
      spawnY: 6,
      portraitUrl: FULLBODY_TOKEN_ASSETS.osirianSphinx,
      falseRecallFact: 'Sphinxes cannot fly or cast ward-breaking curses.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:rdgs2gxTWxkyanD6',
      id: 's15-terrace-sphinx-2',
      name: 'Sun-Lens Terrace Sphinx (Northeast)',
      spawnX: 13,
      spawnY: 6,
      portraitUrl: FULLBODY_TOKEN_ASSETS.osirianSphinx,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:rdgs2gxTWxkyanD6',
      id: 's15-terrace-sphinx-3',
      name: 'Sun-Lens Terrace Sphinx (West)',
      spawnX: 6,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.osirianSphinx,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:rdgs2gxTWxkyanD6',
      id: 's15-terrace-sphinx-4',
      name: 'Sun-Lens Terrace Sphinx (Center)',
      spawnX: 10,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.osirianSphinx,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:rdgs2gxTWxkyanD6',
      id: 's15-terrace-sphinx-5',
      name: 'Sun-Lens Terrace Sphinx (East)',
      spawnX: 14,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.osirianSphinx,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:rdgs2gxTWxkyanD6',
      id: 's15-terrace-sphinx-6',
      name: 'Sun-Lens Terrace Sphinx (Vanguard)',
      spawnX: 10,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.osirianSphinx,
    }),
  ],
  flagEffects: [
    {
      flag: 's15_oasis_riddle_answered',
      description: 'Reciting First Age oasis greetings broke the pride’s ambush timing—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Cloak of Devouring Thorns',
      gpValue: 2000,
      description: 'Woven oasis-briar mantle recovered from the ancient sandstone terrace niche.',
      equipmentSourceId: 'equipment:jYQy2jFxbQL5y36L',
    },
  ],
};

// 3. FIGHT 3: MIRROR GALLERY VANGUARD (Level 12 Moderate · 80 XP · 4 Foes · Beast + Humanoid · Bypassable!)
const RAW_S15_MIRROR_GALLERY_VANGUARD_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s15-mirror-gallery-vanguard',
  title: 'Lens Gallery: The Girtablilu Vanguard',
  subtitle: 'Buried Observatory · Outer Focusing Corridor (Level 12 Moderate · 4 Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Beneath the buried dome’s prism arches, a desert Girtablilu Seer and twin scorpion-bodied Girtablilu Sentries hold the focusing gallery alongside a Split-Astrolabe Mage Knight defending the corridor to the Southern Mirror!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s15-van-1', x: 11, y: 12, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Refracted Solar Beam' },
  ],
  backgroundMapUrl: pharaohObservatoryMap,
  terrainTiles: buildPharaohObservatoryFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 25 },
    { x: 11, y: 25 },
    { x: 13, y: 25 },
    { x: 9, y: 27 },
    { x: 11, y: 27 },
    { x: 13, y: 27 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:KerIcyz9XOTkZUdF',
      id: 's15-vanguard-girtablilu-seer',
      name: 'Observatory Girtablilu Seer',
      spawnX: 11,
      spawnY: 8,
      portraitUrl: FULLBODY_TOKEN_ASSETS.girtabliluSeer,
      falseRecallFact: 'Girtablilu Seers have no divine spellcasting or desert stinger venom.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:Eqyg78faM4mqIoh5',
      id: 's15-vanguard-sentry-west',
      name: 'Girtablilu Gallery Sentry (West)',
      spawnX: 7,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.girtabliluSentry,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:Eqyg78faM4mqIoh5',
      id: 's15-vanguard-sentry-east',
      name: 'Girtablilu Gallery Sentry (East)',
      spawnX: 15,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.girtabliluSentry,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:0cj7cQhgNnLxbUmR',
      id: 's15-vanguard-mage-knight',
      name: 'Split-Astrolabe Mage Knight',
      spawnX: 11,
      spawnY: 14,
      portraitUrl: FULLBODY_TOKEN_ASSETS.cabalOverseer,
    }),
  ],
  flagEffects: [
    {
      flag: 's15_gallery_prism_flashed',
      description: 'Bouncing midday sunlight down the focusing lenses blindsides the gallery sentries (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Staff of Arcane Might',
      gpValue: 1900,
      description: 'Rune-etched quartz-and-gold focusing staff carried by the fallen Mage Knight.',
      equipmentSourceId: 'equipment:0mCj6HZcwFzVxVyM',
    },
  ],
};

// 4. FIGHT 4: PHARAOH'S MIRROR CLIMAX (Level 12 Severe · 120 XP · 3 Foes · Humanoid + Fiend)
const RAW_S15_PHARAOHS_MIRROR_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s15-pharaohs-mirror-climax',
  title: 'The Pharaoh’s Mirror: Lieutenant Khatem’s Alignment',
  subtitle: 'Buried Observatory · Southern Mirror Turntable (Level 12 Severe · 3 Foes)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'A blinding spear of white-gold desert light pours through the cracked dome onto a forty-foot bronze mirror pivoting straight toward Absalom! Standing atop the raised turntable, Senior Cabal Lieutenant Khatem the Lens-Binder (a lethal Curse Monger) commands a contract-bound Phistophilus devil and an eerie Sacristan fiend to lock the mirror’s bearing!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s15-clx-1', x: 11, y: 15, brightRadiusFt: 40, dimRadiusFt: 80, label: 'Pharaoh’s Southern Mirror Beam' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.pharaohsMirrorTurntableMap,
  terrainTiles: buildPharaohObservatoryFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 24 },
    { x: 11, y: 24 },
    { x: 13, y: 24 },
    { x: 9, y: 26 },
    { x: 11, y: 26 },
    { x: 13, y: 26 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:lqlrpoxzBoBH6Hw8',
      id: 's15-boss-lieutenant-khatem',
      name: 'Lieutenant Khatem the Lens-Binder (Curse Monger)',
      spawnX: 11,
      spawnY: 8,
      portraitUrl: FULLBODY_TOKEN_ASSETS.osirianCultist,
      falseRecallFact: 'Curse Mongers rely strictly on melee daggers and have no misfortune hexes.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:3QyqHIuAXE3YVLUh',
      id: 's15-boss-phistophilus',
      name: 'Contract-Bound Phistophilus Devil',
      spawnX: 8,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.phistophilusDevil,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:Tf1eWEQJmFEtcCps',
      id: 's15-boss-sacristan',
      name: 'Bound Mirror-Fiend Sacristan',
      spawnX: 15,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.sacristanVelstrac,
    }),
  ],
  objectives: [
    {
      id: 'obj-s15-deflect-mirror',
      title: 'Deflect the Pharaoh’s Mirror Off Absalom’s Azimuth',
      description:
        'Crank the brass alignment gears on the turntable at (11,15) to swing the colossal solar mirror harmlessly into the open sky!',
      kind: 'interact_check',
      x: 11,
      y: 15,
      rangeFt: 10,
      skills: ['arcana', 'crafting', 'athletics', 'thievery'],
      dc: 30,
      requiredSuccesses: 2,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's15_mirror_deflected',
      completionText:
        'With a thunderous bronze groan, the forty-foot mirror swings twenty degrees skyward—snapping the beam off Absalom and catching Lieutenant Khatem Off-Guard!',
    },
  ],
  flagEffects: [
    {
      flag: 's14_singing_scarab_relic',
      description: 'Sage-Pharaoh Akhet-Ra’s Counter-Harmonic Scarab disrupts Khatem’s mirror wards—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's15_azimuth_key_solved',
      description: 'Decoding the Observatory Star-Dial grants your squad clean elevation lines (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Bloodline Robe',
      gpValue: 2000,
      description: 'Star-embroidered lapis silk mantle claimed from Lieutenant Khatem’s command rack.',
      equipmentSourceId: 'equipment:07Nu4AC0B5CI3zpc',
    },
    {
      name: 'Flaming Star (Major)',
      gpValue: 1750,
      description: 'Blazing solar spellheart pried cleanly from the Southern Mirror’s brass socket.',
      equipmentSourceId: 'equipment:XJZTTkI3ERnu6iFf',
    },
  ],
};

export const S15_PARCHED_DUNES_RIDGE_ENCOUNTER = prepareEncounterTokens(RAW_S15_PARCHED_DUNES_RIDGE_ENCOUNTER).encounter;
export const S15_SUN_LENS_TERRACES_ENCOUNTER = prepareEncounterTokens(RAW_S15_SUN_LENS_TERRACES_ENCOUNTER).encounter;
export const S15_MIRROR_GALLERY_VANGUARD_ENCOUNTER = prepareEncounterTokens(RAW_S15_MIRROR_GALLERY_VANGUARD_ENCOUNTER).encounter;
export const S15_PHARAOHS_MIRROR_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_S15_PHARAOHS_MIRROR_CLIMAX_ENCOUNTER).encounter;
