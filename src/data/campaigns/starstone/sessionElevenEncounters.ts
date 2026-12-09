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

const manaWastesCanyonMap = FUTURE_SESSION_BATTLEMAPS.manaWastesCanyonMap;
const silentSunMesaMap = FUTURE_SESSION_BATTLEMAPS.silentSunMesaMap;
const crystalBurrowMap = FUTURE_SESSION_BATTLEMAPS.crystalBurrowMap;

function buildManaWastesCanyonFlipMatTiles(): GridTile[] {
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
      if (x <= 2 || x >= 21 || y === 0 || y === 31) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Red Sandstone Canyon Cliff Wall' });
      }
    }
  }

  for (const [cx, cy, label] of [
    [4, 6, 'Wind-Scoured Sandstone Spire'],
    [5, 6, 'Wind-Scoured Sandstone Spire'],
    [18, 6, 'Cracked Basalt Outcrop'],
    [19, 6, 'Cracked Basalt Outcrop'],
    [4, 13, 'Canyon Boulder Shelf'],
    [5, 13, 'Canyon Boulder Shelf'],
    [18, 13, 'Canyon Boulder Shelf'],
    [19, 13, 'Canyon Boulder Shelf'],
    [4, 20, 'Weathered Alkali Pillar'],
    [5, 20, 'Weathered Alkali Pillar'],
    [18, 20, 'Weathered Alkali Pillar'],
    [19, 20, 'Weathered Alkali Pillar'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (const [dx, dy] of [
    [7, 19], [8, 19], [15, 19], [16, 19],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Loose Shale & Dead-Magic Glass Scree' });
  }

  for (let y = 1; y <= 30; y++) {
    for (let x = 3; x <= 20; x++) {
      add({ x, y, terrain: 'open', label: 'Sun-Baked Mana Wastes Canyon Floor' });
    }
  }

  return tiles;
}

function buildSilentSunMesaFlipMatTiles(): GridTile[] {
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
        add({
          x,
          y,
          terrain: 'hazard',
          elevationFt: -20,
          hazardDC: 27,
          hazardDamage: '2d10 bludgeoning',
          label: 'Sheer Silent-Sun Mesa Drop-Off',
        });
      }
    }
  }

  for (const [cx, cy, label] of [
    [5, 7, 'Shattered Azlanti Pylon'],
    [5, 8, 'Shattered Azlanti Pylon'],
    [18, 7, 'Shattered Azlanti Pylon'],
    [18, 8, 'Shattered Azlanti Pylon'],
    [5, 19, 'Copper Grounding Anchor'],
    [6, 19, 'Copper Grounding Anchor'],
    [17, 19, 'Copper Grounding Anchor'],
    [18, 19, 'Copper Grounding Anchor'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (const [dx, dy] of [
    [7, 16], [8, 16], [15, 18], [16, 18],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Vitrified Primal-Rift Glass Fissure' });
  }

  for (let y = 2; y <= 29; y++) {
    for (let x = 3; x <= 20; x++) {
      add({
        x,
        y,
        terrain: 'open',
        elevationFt: x >= 8 && x <= 14 && y >= 13 && y <= 17 ? 2.5 : 0,
        label: x >= 8 && x <= 14 && y >= 13 && y <= 17 ? 'Azlanti Resonator Dais (+2.5 ft)' : 'Silent-Sun Mesa Sandstone Plateau',
      });
    }
  }

  return tiles;
}

// 1. FIGHT 1: RED-SANDSTONE SINKHOLE (Level 10 Moderate · 80 XP · 3 Large Foes)
const RAW_S11_SINKHOLE_AMBUSH_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s11-sinkhole-ambush',
  title: 'Strata of Dust: The Red-Sandstone Sinkhole',
  subtitle: 'Mana Wastes · Southern Canyon Sinkhole (Level 10 Moderate · 3 Large Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Half-buried brass survey stakes ring a sun-bleached alkali sinkhole claimed by three towering desert raiders—a spear-wielding Girtablilu Sentry and twin sand-cloaked Desert Giants stirred into territorial fury by the cabal’s tremors!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [],
  backgroundMapUrl: manaWastesCanyonMap,
  terrainTiles: buildManaWastesCanyonFlipMatTiles(),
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
      compendiumId: 'pathfinder-monster-core-2:Eqyg78faM4mqIoh5',
      id: 's11-sinkhole-girtablilu',
      name: 'Sinkhole Girtablilu Sentry',
      spawnX: 7,
      spawnY: 11,
      portraitUrl: FULLBODY_TOKEN_ASSETS.girtabliluSentry,
      falseRecallFact: 'Girtablilus are mindless desert beasts without venomous stingers or tactics.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:D1P14zfFcD1Y0vXe',
      id: 's11-sinkhole-desert-giant',
      name: 'Alkali-Dusted Desert Giant',
      spawnX: 11,
      spawnY: 8,
      portraitUrl: FULLBODY_TOKEN_ASSETS.desertGiant,
      falseRecallFact: 'Desert Giants are helpless against ranged attacks and cannot hurl boulders.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:D1P14zfFcD1Y0vXe',
      id: 's11-sinkhole-desert-giant-east',
      name: 'Alkali-Dusted Desert Giant (East)',
      spawnX: 15,
      spawnY: 11,
      portraitUrl: FULLBODY_TOKEN_ASSETS.desertGiant,
    }),
  ],
  flagEffects: [
    {
      flag: 's11_sinkhole_strata_read',
      description: 'Reading the sinkhole’s fault-lines exposed the guardians’ blind spots—your squad gains +2 Initiative!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    { name: 'Sturdy Shield (Moderate)', gpValue: 1000, description: 'Heavy banded desert-steel shield recovered from a fallen explorer’s pack.', equipmentSourceId: 'equipment:pNQJ9PTOEHxEZCgp' },
  ],
};

// 2. FIGHT 2: SHIMMERING RIFT-SPIRE (Level 10 Moderate · 80 XP · 4 Aberrations · Bypassable!)
const RAW_S11_RIFT_SPIRE_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s11-rift-spire',
  title: 'Whispering Spires: Cabal Relay Listeners',
  subtitle: 'Mana Wastes · Shimmering Rift-Spire Outcrop (Level 10 Moderate · 4 Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Violet primal sparks arc across a jagged basalt spire where two silk-cowled Denizens of Leng and two floating crystalline Xoarians calibrate a portable harmonic relay dish!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s11-sp-1', x: 11, y: 10, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Primal-Rift Relay Spire' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.whisperingRiftSpireMap,
  terrainTiles: buildManaWastesCanyonFlipMatTiles(),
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
      compendiumId: 'pathfinder-monster-core-2:RLpV0XLGZJWjtEYT',
      id: 's11-spire-denizen-west',
      name: 'Denizen of Leng Surveyor (West)',
      spawnX: 9,
      spawnY: 9,
      portraitUrl: FULLBODY_TOKEN_ASSETS.denizenOfLeng,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:RLpV0XLGZJWjtEYT',
      id: 's11-spire-denizen-east',
      name: 'Denizen of Leng Surveyor (East)',
      spawnX: 14,
      spawnY: 9,
      portraitUrl: FULLBODY_TOKEN_ASSETS.denizenOfLeng,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:mpkGWfPHmwAYPYJH',
      id: 's11-spire-xoarian-west',
      name: 'Rift-Tuned Xoarian (West)',
      spawnX: 8,
      spawnY: 14,
      portraitUrl: FULLBODY_TOKEN_ASSETS.riftXoarian,
      falseRecallFact: 'Xoarians are fragile illusory wisps incapable of physical combat.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:mpkGWfPHmwAYPYJH',
      id: 's11-spire-xoarian-east',
      name: 'Rift-Tuned Xoarian (East)',
      spawnX: 15,
      spawnY: 14,
      portraitUrl: FULLBODY_TOKEN_ASSETS.riftXoarian,
    }),
  ],
  flagEffects: [
    {
      flag: 's11_spire_frequency_jammed',
      description: 'Jamming the portable relay dish caught the planar surveyors scrambling—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    { name: 'Compass of Transpositional Awareness', gpValue: 950, description: 'Planar brass compass seized from the Leng surveyors.', equipmentSourceId: 'equipment:geSsIAYv85MZtppg' },
  ],
};

// 3. FIGHT 3: SHULN TERRITORY SOLO BOSS (Level 10 Moderate · 80 XP · 1 Huge Solo Boss!)
const RAW_S11_SHULN_TERRITORY_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s11-shuln-territory',
  title: 'Beneath the Crystal Ridge: The Mana Wastes Shuln',
  subtitle: 'Mana Wastes · Crystal-Vein Burrow (Level 10 Moderate · 1 Huge Solo Boss)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'The canyon floor heaves with a metallic rumble as a colossal, armored Shuln bursts straight through a vein of skymetal-flecked rock—its four-tusked jaws dripping acidic slime as it defends the subterranean ley-line trench!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [],
  backgroundMapUrl: crystalBurrowMap,
  terrainTiles: buildManaWastesCanyonFlipMatTiles(),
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
      compendiumId: 'pathfinder-monster-core:xz2NZqSG5YVl17dc',
      id: 's11-solo-shuln',
      name: 'Canyon-Borer Shuln Apex',
      spawnX: 10,
      spawnY: 9,
      portraitUrl: FULLBODY_TOKEN_ASSETS.canyonShuln,
      falseRecallFact: 'Shulns are sluggish subterranean herbivores that flee bright sunlight.',
    }),
  ],
  flagEffects: [
    {
      flag: 's11_shuln_tremors_tracked',
      description: 'Tracking the subterranean vibration wave gave your squad clean opening angles (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    { name: 'Daredevil Boots', gpValue: 900, description: 'Reinforced acrobat’s canyon boots discovered beside a shattered survey tripod.', equipmentSourceId: 'equipment:mmdnWrQsh7vDspLK' },
    { name: 'Aeon Stone (Envisioning)', gpValue: 425, description: 'Orbiting crystalline prism pried from the Shuln’s skymetal-crusted nest.', equipmentSourceId: 'equipment:rAkxflw4pNrPAq4p' },
  ],
};

// 4. FIGHT 4: SILENT SUN MESA CLIMAX (Level 10 Severe · 120 XP · 2 Foes: Shining Child + Huge Melody on the Wind)
const RAW_S11_SILENT_SUN_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s11-silent-sun-climax',
  title: 'Heart of the Silent Sun: The Unshielded Resonator',
  subtitle: 'Mana Wastes · Primal-Rift Resonator Mesa (Level 10 Severe · 2 Foes)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Atop the sun-bleached mesa stands an unshielded Azlanti obsidian-and-bronze obelisk screaming silently across the astral sky! Drawn straight through the torn primal rift, a blinding astral Shining Child and a Huge, howling sonic elemental—a Melody on the Wind—guard the live multi-continent calibration array!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s11-clx-1', x: 11, y: 15, brightRadiusFt: 35, dimRadiusFt: 70, label: 'Unshielded Azlanti Resonator Obelisk' },
  ],
  backgroundMapUrl: silentSunMesaMap,
  terrainTiles: buildSilentSunMesaFlipMatTiles(),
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
      compendiumId: 'pathfinder-monster-core:ePJcp2ADOjJYYQ5Q',
      id: 's11-climax-shining-child',
      name: 'Rift-Called Shining Child',
      spawnX: 11,
      spawnY: 7,
      portraitUrl: FULLBODY_TOKEN_ASSETS.shiningChild,
      falseRecallFact: 'Shining Children are delicate illusionists powerless in direct desert daylight.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:OsBQYnlQxDgVNxWp',
      id: 's11-climax-melody-wind',
      name: 'Harmonic Melody on the Wind',
      spawnX: 14,
      spawnY: 11,
      portraitUrl: FULLBODY_TOKEN_ASSETS.melodyWind,
      falseRecallFact: 'A Melody on the Wind is a harmless mirage that cannot strike armored foes.',
    }),
  ],
  objectives: [
    {
      id: 'obj-s11-obelisk-discharge',
      title: 'Discharge Bruga’s Harmonic Dampener Into the Obelisk',
      description: 'Clamp Master Bruga’s portable dampener leads onto the humming Azlanti obelisk dais at (11,15) to collapse the multi-continent test signal!',
      kind: 'interact_check',
      x: 11,
      y: 15,
      rangeFt: 10,
      skills: ['arcana', 'crafting', 'occultism', 'nature'],
      dc: 28,
      requiredSuccesses: 2,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's11_obelisk_neutralized',
      completionText: 'BWOOONG! Bruga’s dampener eats the obelisk’s blinding chord whole—shattering the primal rift’s anchor and staggering the Shining Child Off-Guard!',
    },
  ],
  flagEffects: [
    {
      flag: 's10_dampener_pulse_tuned',
      description: 'Bruga’s offensive anti-resonance pulse rattled the mesa array before you even crested the rim—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's10_dampener_shield_tuned',
      description: 'Bruga’s stabilizing dead-magic anchor steadies every spell and strike on the mesa—your squad starts Blessed (+1 status to attacks)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's11_rift_triangulated',
      description: 'Triangulating the exact focal point let your squad flank up the canyon’s windward chimney (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    { name: 'Howler Pistol', gpValue: 1100, description: 'Masterwork Alkenstar resonant firearm recovered from the cabal’s field chest.', equipmentSourceId: 'equipment:4cOXKB8NcL6JzGeI' },
    { name: 'Guardian Staff (Greater)', gpValue: 900, description: 'Warded arcane staff salvaged beside the silent obelisk.', equipmentSourceId: 'equipment:jIX2T21YvEsRaaqp' },
  ],
};

export const S11_SINKHOLE_AMBUSH_ENCOUNTER = prepareEncounterTokens(RAW_S11_SINKHOLE_AMBUSH_ENCOUNTER).encounter;
export const S11_RIFT_SPIRE_ENCOUNTER = prepareEncounterTokens(RAW_S11_RIFT_SPIRE_ENCOUNTER).encounter;
export const S11_SHULN_TERRITORY_ENCOUNTER = prepareEncounterTokens(RAW_S11_SHULN_TERRITORY_ENCOUNTER).encounter;
export const S11_SILENT_SUN_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_S11_SILENT_SUN_CLIMAX_ENCOUNTER).encounter;
