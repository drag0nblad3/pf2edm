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

const pillarsSunBridgeMap = FUTURE_SESSION_BATTLEMAPS.pillarsSunBridgeMap;
const pillarsSunMap = FUTURE_SESSION_BATTLEMAPS.pillarsSunMap;

function buildPillarsSunBridgeFlipMatTiles(): GridTile[] {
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
          elevationFt: -30,
          hazardDC: 31,
          hazardDamage: '3d10 bludgeoning',
          label: 'Sheer Pillars of the Sun Canyon Drop',
        });
      }
    }
  }

  for (const [cx, cy, label] of [
    [4, 6, 'Gilded Solar-Mirror Pedestal'],
    [5, 6, 'Gilded Solar-Mirror Pedestal'],
    [18, 6, 'Gilded Solar-Mirror Pedestal'],
    [19, 6, 'Gilded Solar-Mirror Pedestal'],
    [4, 13, 'Carved Lapis-and-Bronze Pylon'],
    [5, 13, 'Carved Lapis-and-Bronze Pylon'],
    [18, 13, 'Carved Lapis-and-Bronze Pylon'],
    [19, 13, 'Carved Lapis-and-Bronze Pylon'],
    [4, 21, 'Sandstone Bridge Watch-Turret'],
    [5, 21, 'Sandstone Bridge Watch-Turret'],
    [18, 21, 'Sandstone Bridge Watch-Turret'],
    [19, 21, 'Sandstone Bridge Watch-Turret'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (const [dx, dy] of [
    [6, 19], [7, 19], [16, 19], [17, 19],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', movementTerrainCause: 'rubble', label: 'Sun-Cracked Flagstone Rubble' });
  }

  for (let y = 2; y <= 29; y++) {
    for (let x = 3; x <= 20; x++) {
      add({ x, y, terrain: 'open', label: 'Pillars of the Sun Mountain Causeway' });
    }
  }

  return tiles;
}

function buildPillarsSunSummitFlipMatTiles(): GridTile[] {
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
          elevationFt: -30,
          hazardDC: 31,
          hazardDamage: '3d10 bludgeoning',
          label: 'Sun-Scoured Summit Precipice',
        });
      }
    }
  }

  for (const [cx, cy, label] of [
    [4, 7, 'First Age Azlanti-Osirian Signal Obelisk'],
    [5, 7, 'First Age Azlanti-Osirian Signal Obelisk'],
    [18, 7, 'First Age Azlanti-Osirian Signal Obelisk'],
    [19, 7, 'First Age Azlanti-Osirian Signal Obelisk'],
    [4, 16, 'Radiant Prism Stabilizer Pillar'],
    [5, 16, 'Radiant Prism Stabilizer Pillar'],
    [18, 16, 'Radiant Prism Stabilizer Pillar'],
    [19, 16, 'Radiant Prism Stabilizer Pillar'],
    [4, 22, 'Carved Sun-Disc Parapet'],
    [19, 22, 'Carved Sun-Disc Parapet'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (const [dx, dy] of [
    [6, 19], [7, 19], [16, 19], [17, 19],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Vitrified Solar-Beam Glass' });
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
            ? 'Solar Signal Crown Dais (+2.5 ft)'
            : 'Pillars of the Sun Signal Summit',
      });
    }
  }

  return tiles;
}

// 1. FIGHT 1: SUN-CAUSEWAY PICKET (Level 13 Moderate · 80 XP · 5 Foes · Pure Fiend!)
const RAW_S16_SUN_CAUSEWAY_PICKET_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s16-sun-causeway-picket',
  title: 'Bridge of the Sun: The Daemon Vanguard',
  subtitle: 'Pillars of the Sun · High Canyon Causeway (Level 13 Moderate · 5 Fiend Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Ash-cold shadows stretch impossibly across the sun-baked canyon bridge as five summoned daemons materialize between the golden mirror pedestals—a hooded Thanadaemon ferryman commanding a flight of four winged, horse-skulled Leukodaemons!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [],
  backgroundMapUrl: pillarsSunBridgeMap,
  terrainTiles: buildPillarsSunBridgeFlipMatTiles(),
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
      compendiumId: 'pathfinder-monster-core-2:YMiDUjk65e52z1mU',
      id: 's16-bridge-thanadaemon',
      name: 'Causeway Thanadaemon Commander',
      spawnX: 11,
      spawnY: 8,
      portraitUrl: FULLBODY_TOKEN_ASSETS.thanadaemonFiend,
      falseRecallFact: 'Thanadaemons are mindless brutes without draining gazes or planar magic.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:bb5Z4z4EHb5LbCLK',
      id: 's16-bridge-leuko-nw',
      name: 'Sun-Bridge Leukodaemon (Northwest)',
      spawnX: 6,
      spawnY: 10,
      portraitUrl: FULLBODY_TOKEN_ASSETS.leukodaemon,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:bb5Z4z4EHb5LbCLK',
      id: 's16-bridge-leuko-ne',
      name: 'Sun-Bridge Leukodaemon (Northeast)',
      spawnX: 15,
      spawnY: 10,
      portraitUrl: FULLBODY_TOKEN_ASSETS.leukodaemon,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:bb5Z4z4EHb5LbCLK',
      id: 's16-bridge-leuko-sw',
      name: 'Sun-Bridge Leukodaemon (Southwest)',
      spawnX: 7,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.leukodaemon,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:bb5Z4z4EHb5LbCLK',
      id: 's16-bridge-leuko-se',
      name: 'Sun-Bridge Leukodaemon (Southeast)',
      spawnX: 14,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.leukodaemon,
    }),
  ],
  flagEffects: [
    {
      flag: 's15_mirror_dismantled',
      description: 'Lieutenant Khatem’s seized patrol rosters exposed the daemon picket’s exact shift-change (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Dawnfire Beacon (Major)',
      gpValue: 2600,
      description: 'Blazing sun-crystal lantern salvaged from the bridge watch-turret.',
      equipmentSourceId: 'equipment:a0qkmzbhgq6o1eSU',
    },
  ],
};

// 2. FIGHT 2: PRISM GALLERY HARBINGERS (Level 13 Moderate · 80 XP · 3 Foes · Pure Aberration · Bypassable!)
const RAW_S16_PRISM_GALLERY_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s16-prism-gallery',
  title: 'Echoes of Sunken Azlant: The Prism Gallery Harbingers',
  subtitle: 'Pillars of the Sun · Mirror Prism Gallery (Level 13 Moderate · 3 Aberrations)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'The awakening relay beam doesn’t just transmit—it answers! Pulled across the continental ley-lines straight from the drowned depths of shattered Azlant, a towering stone-fleshed Irlgaunt and twin stalking Atrixyl aberrations patrol the mirrored gallery!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s16-gal-1', x: 11, y: 12, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Resonating Azlanti Mirror Prism' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.prismGalleryHarbingersMap,
  terrainTiles: buildPillarsSunBridgeFlipMatTiles(),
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
      compendiumId: 'pathfinder-monster-core-2:FuvlS0DHfooobGiN',
      id: 's16-gallery-irlgaunt',
      name: 'Ley-Drawn Irlgaunt Harbinger',
      spawnX: 11,
      spawnY: 8,
      portraitUrl: FULLBODY_TOKEN_ASSETS.irlgauntAberration,
      falseRecallFact: 'Irlgaunts are sluggish earth worms incapable of shattering stone or casting spells.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:KxVSaTjRAUwTWeDX',
      id: 's16-gallery-atrixyl-west',
      name: 'Deep-Echo Atrixyl (West)',
      spawnX: 7,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.deepAtrixyl,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:KxVSaTjRAUwTWeDX',
      id: 's16-gallery-atrixyl-east',
      name: 'Deep-Echo Atrixyl (East)',
      spawnX: 16,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.deepAtrixyl,
    }),
  ],
  flagEffects: [
    {
      flag: 's16_prism_shutter_tripped',
      description: 'Tripping the brass sun-shutters disrupted the deep-ocean harmonic tether—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Sturdy Shield (Greater)',
      gpValue: 3000,
      description: 'Sun-forged adamantine-rimmed Greater Sturdy Shield recovered from the gallery reliquary.',
      equipmentSourceId: 'equipment:rrnWORxT2Ch4pUFb',
    },
  ],
};

// 3. FIGHT 3: SOLAR MONOLITH GATE (Level 13 Moderate · 80 XP · 2 Large Foes · Construct [Osirian Monument #2] + Plant)
const RAW_S16_SOLAR_MONOLITH_GATE_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s16-solar-monolith-gate',
  title: 'The Sun-Temple Gate: Bronze Warden & Viper Vine',
  subtitle: 'Pillars of the Sun · Hanging Terrace Gate (Level 13 Moderate · 2 Large Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Flanking the final stairway to the Signal Summit stands an ancient Osirian hanging sun-garden—guarded by a towering bronze-and-iron pharaonic Iron Warden entangled with a ferocious, pollen-hissing desert Viper Vine!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [],
  backgroundMapUrl: pillarsSunMap,
  terrainTiles: buildPillarsSunSummitFlipMatTiles(),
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
      compendiumId: 'pathfinder-monster-core:NqbaJG3tPG0NGJud',
      id: 's16-gate-iron-warden',
      name: 'Gilded Pharaonic Iron Warden',
      spawnX: 8,
      spawnY: 10,
      portraitUrl: FULLBODY_TOKEN_ASSETS.osirianGuardian,
      falseRecallFact: 'Iron Wardens melt instantly when struck by fire magic.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:rEjKVZqLfEC5jdVV',
      id: 's16-gate-viper-vine',
      name: 'Sun-Terrace Viper Vine',
      spawnX: 14,
      spawnY: 10,
      portraitUrl: FULLBODY_TOKEN_ASSETS.viperVine,
      falseRecallFact: 'Viper Vines have short 5-foot reach and emit no bewildering pollen clouds.',
    }),
  ],
  flagEffects: [
    {
      flag: 's13_spire_sealed_dormant',
      description: 'Locking Sothis’s spire dormant back in Session 13 starved the summit gate’s reserve capacitor—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Blade of Four Energies',
      gpValue: 3000,
      description: 'Gleaming First Age elemental-attuned ceremonial blade hung across the sun-temple arch.',
      equipmentSourceId: 'equipment:AUJfvrouapAeC4Mg',
    },
  ],
};

// 4. FIGHT 4: ACT IV FINALE — PILLARS OF THE SUN SIGNAL SUMMIT (Level 13 Severe · 120 XP · 3 Foes · Humanoid + Dragon!)
const RAW_S16_PILLARS_SUMMIT_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s16-pillars-summit-climax',
  title: 'Act IV Finale: Shattered Skies of the Pillars of the Sun',
  subtitle: 'Pillars of the Sun · Master Signal Crown Summit (Level 13 Severe · 3 Foes)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Lightning splits the cloudless Osirian sky above the Signal Summit! Standing atop the blazing Solar Signal Crown dais, Chief Harmonic Architect Setep-Khar—a ruthless Grand Inquisitor of the Split-Astrolabe—channels a thunderous golden beam westward toward the Arcadian Ocean alongside a radiant Adult Resurrection Dragon and his Mirror Seer cantor!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s16-clx-1', x: 11, y: 15, brightRadiusFt: 45, dimRadiusFt: 90, label: 'Blazing Solar Signal Crown' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.pillarsSummitClimaxMap,
  terrainTiles: buildPillarsSunSummitFlipMatTiles(),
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
      compendiumId: 'pathfinder-npc-core:FHVUrSWouQtE208v',
      id: 's16-boss-setep-khar',
      name: 'Chief Harmonic Architect Setep-Khar (Grand Inquisitor)',
      spawnX: 11,
      spawnY: 7,
      portraitUrl: FULLBODY_TOKEN_ASSETS.harmonicArchitect,
      falseRecallFact: 'Setep-Khar is a fragile scholar without divine judgment magic or armored poise.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:v4GX8cUuuA7IyFpl',
      id: 's16-boss-resurrection-dragon',
      name: 'Sun-Crest Resurrection Dragon (Adult)',
      spawnX: 7,
      spawnY: 11,
      portraitUrl: FULLBODY_TOKEN_ASSETS.resurrectionDragon,
      falseRecallFact: 'Resurrection Dragons breathe fire and cannot unleash divine vitality blasts.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:JfAyvn0mKWptD9xr',
      id: 's16-boss-prism-cantor',
      name: 'Summit Prism-Cantor (Mirror Seer)',
      spawnX: 15,
      spawnY: 11,
      portraitUrl: FULLBODY_TOKEN_ASSETS.mirrorSeer,
    }),
  ],
  objectives: [
    {
      id: 'obj-s16-shatter-signal-crown',
      title: 'Shatter the Pillars of the Sun Signal Crown',
      description:
        'Strike the blazing Azlanti-Osirian Signal Crown at (11,15) with Akhet-Ra’s counter-harmonic chord to collapse the continental relay before it locks onto shattered Azlant!',
      kind: 'interact_check',
      x: 11,
      y: 15,
      rangeFt: 10,
      skills: ['arcana', 'occultism', 'crafting', 'performance'],
      dc: 31,
      requiredSuccesses: 2,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's16_signal_crown_shattered',
      completionText:
        'KRA-KOOOM! A dome of shattered golden light washes across the mountain peak as the Solar Signal Crown splits cleanly in two—staggering Chief Harmonic Architect Setep-Khar Off-Guard!',
    },
  ],
  flagEffects: [
    {
      flag: 's15_mirror_counter_flash',
      description: 'Your timed counter-flash from the Pharaoh’s Mirror dazzles the summit array on arrival—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's16_solar_prism_solved',
      description: 'Aligning the Four-Peak Solar Prism steadied your squad’s aura—your party starts Blessed (+1 status to attacks)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's16_summit_windward_flank',
      description: 'Scaling the sun-shadowed northern crag caught Setep-Khar facing westward (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Dragon Shield',
      gpValue: 3000,
      description: 'Gilded sun-crested Dragon Shield presented from the summit’s First Age reliquary.',
      equipmentSourceId: 'equipment:oLibqACz1SwR8uhh',
    },
    {
      name: 'Cloak of Social Graces (Greater)',
      gpValue: 3000,
      description: 'Lapis-and-gold Pharaonic diplomatic cloak recovered from Setep-Khar’s dais.',
      equipmentSourceId: 'equipment:7TnsMvO8tbvKjzzg',
    },
  ],
};

export const S16_SUN_CAUSEWAY_PICKET_ENCOUNTER = prepareEncounterTokens(RAW_S16_SUN_CAUSEWAY_PICKET_ENCOUNTER).encounter;
export const S16_PRISM_GALLERY_ENCOUNTER = prepareEncounterTokens(RAW_S16_PRISM_GALLERY_ENCOUNTER).encounter;
export const S16_SOLAR_MONOLITH_GATE_ENCOUNTER = prepareEncounterTokens(RAW_S16_SOLAR_MONOLITH_GATE_ENCOUNTER).encounter;
export const S16_PILLARS_SUMMIT_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_S16_PILLARS_SUMMIT_CLIMAX_ENCOUNTER).encounter;
