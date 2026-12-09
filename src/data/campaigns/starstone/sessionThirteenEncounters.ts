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

const sphinxRiverDocksMap = FUTURE_SESSION_BATTLEMAPS.sphinxRiverDocksMap;
const sothisSpireMap = FUTURE_SESSION_BATTLEMAPS.sothisSpireMap;
const colonnadeLawMap = FUTURE_SESSION_BATTLEMAPS.colonnadeLawMap;

function buildSphinxRiverDocksFlipMatTiles(): GridTile[] {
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
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Sandstone Colonnade Perimeter Wall' });
      }
    }
  }

  for (const [cx, cy, label] of [
    [4, 6, 'Carved Lotus Sandstone Pillar'],
    [5, 6, 'Carved Lotus Sandstone Pillar'],
    [18, 6, 'Carved Lotus Sandstone Pillar'],
    [19, 6, 'Carved Lotus Sandstone Pillar'],
    [4, 14, 'Shaded Papyrus Market Stall'],
    [5, 14, 'Shaded Papyrus Market Stall'],
    [18, 14, 'Shaded Papyrus Market Stall'],
    [19, 14, 'Shaded Papyrus Market Stall'],
    [4, 21, 'Stone Mooring Obelisk'],
    [5, 21, 'Stone Mooring Obelisk'],
    [18, 21, 'Stone Mooring Obelisk'],
    [19, 21, 'Stone Mooring Obelisk'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (const [dx, dy] of [
    [6, 20], [7, 20], [16, 20], [17, 20],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Splashing Sphinx River Dock Shallows' });
  }

  for (let y = 2; y <= 29; y++) {
    for (let x = 3; x <= 20; x++) {
      add({ x, y, terrain: 'open', label: 'Sun-Warmed Sothis Quay Flagstones' });
    }
  }

  return tiles;
}

function buildSothisSpireFlipMatTiles(): GridTile[] {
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
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Hieroglyphic Spire Enclosure Wall' });
      }
    }
  }

  for (const [cx, cy, label] of [
    [4, 7, 'Gilded Ankh Sun-Pillar'],
    [5, 7, 'Gilded Ankh Sun-Pillar'],
    [18, 7, 'Gilded Ankh Sun-Pillar'],
    [19, 7, 'Gilded Ankh Sun-Pillar'],
    [4, 15, 'Inlaid Lapis Resonance Stele'],
    [5, 15, 'Inlaid Lapis Resonance Stele'],
    [18, 15, 'Inlaid Lapis Resonance Stele'],
    [19, 15, 'Inlaid Lapis Resonance Stele'],
    [4, 22, 'Fallen Sandstone Capital'],
    [5, 22, 'Fallen Sandstone Capital'],
    [18, 22, 'Fallen Sandstone Capital'],
    [19, 22, 'Fallen Sandstone Capital'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (const [dx, dy] of [
    [6, 19], [7, 19], [16, 19], [17, 19],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Drifted Golden Dune Sand' });
  }

  for (let y = 2; y <= 29; y++) {
    for (let x = 3; x <= 20; x++) {
      add({
        x,
        y,
        terrain: 'open',
        elevationFt: x >= 9 && x <= 14 && y >= 13 && y <= 17 ? 2.5 : 0,
        label:
          x >= 9 && x <= 14 && y >= 13 && y <= 17
            ? 'Azlanti-Osirian Obelisk Dais (+2.5 ft)'
            : 'Sothis Resonance Spire Courtyard',
      });
    }
  }

  return tiles;
}

// 1. FIGHT 1: SPHINX RIVER EMBANKMENT (Level 11 Moderate · 80 XP · 3 Huge Animals · Pure Animal)
const RAW_S13_RIVER_EMBANKMENT_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s13-river-embankment',
  title: 'Stampede on the Sphinx River Quay',
  subtitle: 'Sothis · Lotus Riverfront Embankment (Level 11 Moderate · 3 Huge Animals)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'A muffled Consortium acoustic charge detonates beneath the turquoise papyrus reeds! Driven into a territorial frenzy, twin towering Behemoth Hippopotamuses and a primordial armored Deinosuchus surge straight onto the Sothis river quay between your mooring barge and the Pathfinder escort!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [],
  backgroundMapUrl: sphinxRiverDocksMap,
  terrainTiles: buildSphinxRiverDocksFlipMatTiles(),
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
      compendiumId: 'pathfinder-monster-core-2:c8kb958djPh4wXj5',
      id: 's13-quay-hippo-west',
      name: 'Frenzied Behemoth Hippopotamus (West)',
      spawnX: 6,
      spawnY: 9,
      portraitUrl: FULLBODY_TOKEN_ASSETS.behemothHippo,
      falseRecallFact: 'Behemoth Hippopotamuses are slow grazers that cannot charge or trample across stone quays.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:c8kb958djPh4wXj5',
      id: 's13-quay-hippo-east',
      name: 'Frenzied Behemoth Hippopotamus (East)',
      spawnX: 15,
      spawnY: 9,
      portraitUrl: FULLBODY_TOKEN_ASSETS.behemothHippo,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:xC6v5Ef8mDt05QFK',
      id: 's13-quay-deinosuchus',
      name: 'Sphinx-River Deinosuchus',
      spawnX: 10,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.riverDeinosuchus,
      falseRecallFact: 'Deinosuchuses lack bite reach and must submerge to swallow prey.',
    }),
  ],
  flagEffects: [
    {
      flag: 's13_sothis_dispatch_ready',
      description: 'Norden Balentiir’s dockside lookouts sounded the horn the instant the reeds rippled—your squad gains +2 Initiative!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Sunweave (Greater)',
      gpValue: 1200,
      description: 'Gold-threaded Osirian desert tunic gifted by grateful dock-wardens whose cargo barge you saved.',
      equipmentSourceId: 'equipment:mDEkOSueuDOFW6V2',
    },
  ],
};

// 2. FIGHT 2: COLONNADE OF LAW (Level 11 Moderate · 80 XP · 4 Foes · Pure Monitor · Bypassable!)
const RAW_S13_COLONNADE_OF_LAW_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s13-colonnade-of-law',
  title: 'Colonnade of Law: Planar Aeon Auditors',
  subtitle: 'Sothis · Lotus Approach Colonnade (Level 11 Moderate · 4 Monitors)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Crystalline chimes split the desert heat as four geometric Aeon monitors phase down between the lotus pillars—a gleaming Vigilia arbiter flanked by twin Axiomites and a four-armed Theletos! Drawn by the awakening First Age spire, they judge all approaching mortals as unauthorized tampering!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [],
  backgroundMapUrl: colonnadeLawMap,
  terrainTiles: buildSphinxRiverDocksFlipMatTiles(),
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
      compendiumId: 'pathfinder-monster-core-2:9FaVwxdsH5w0e114',
      id: 's13-colonnade-vigilia',
      name: 'Spire-Bound Vigilia Arbiter',
      spawnX: 11,
      spawnY: 9,
      portraitUrl: FULLBODY_TOKEN_ASSETS.vigiliaAeon,
      falseRecallFact: 'Vigilias are mindless clockwork guardians susceptible to mental tricks.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:7v1gykqjBO1YHDfu',
      id: 's13-colonnade-axiomite-west',
      name: 'Axis-Drawn Axiomite (West)',
      spawnX: 8,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.axiomiteHerald,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:7v1gykqjBO1YHDfu',
      id: 's13-colonnade-axiomite-east',
      name: 'Axis-Drawn Axiomite (East)',
      spawnX: 15,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.axiomiteHerald,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:JJOscf3TNaZQ6AW1',
      id: 's13-colonnade-theletos',
      name: 'Harmonic Theletos Witness',
      spawnX: 11,
      spawnY: 14,
      portraitUrl: FULLBODY_TOKEN_ASSETS.theletosAeon,
      falseRecallFact: 'Theletoses have no fate-wracking abilities and fight strictly in melee.',
    }),
  ],
  flagEffects: [
    {
      flag: 's13_obelisk_chords_known',
      description: 'Sounding your Silent Sun harmonic counter-chord momentarily disrupts the Aeons’ geometric formation—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Bracers of Devotion',
      gpValue: 1400,
      description: 'Inscribed lapis-and-gold bracers left behind in the quiet wake of the receding Aeon ward.',
      equipmentSourceId: 'equipment:fZLZGO0YLY8xYPh5',
    },
  ],
};

// 3. FIGHT 3: COURTYARD STRIKE TEAM (Level 11 Moderate · 80 XP · 6 Foes · Pure Humanoid)
const RAW_S13_COURTYARD_STRIKE_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s13-courtyard-strike-team',
  title: 'Sands of Ambition: Consortium Strike Vanguard',
  subtitle: 'Sothis · Outer Obelisk Courtyard (Level 11 Moderate · 6 Humanoid Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Bronze Aspis badges flash across the sunlit courtyard as a full six-agent veteran strike vanguard fans out behind fallen obelisk plinths—an Expedition Leader and Mirror Seer directing twin desert Kholo Outriders and two crack Consortium Hunters!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [],
  backgroundMapUrl: sothisSpireMap,
  terrainTiles: buildSothisSpireFlipMatTiles(),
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
      compendiumId: 'pathfinder-npc-core:Dd7E7pMKxPhrXaa8',
      id: 's13-yard-expedition-leader',
      name: 'Aspis Strike Expedition Leader',
      spawnX: 10,
      spawnY: 9,
      portraitUrl: FULLBODY_TOKEN_ASSETS.ambushCaptain,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:JfAyvn0mKWptD9xr',
      id: 's13-yard-mirror-seer',
      name: 'Consortium Prism Mirror Seer',
      spawnX: 13,
      spawnY: 9,
      portraitUrl: FULLBODY_TOKEN_ASSETS.mirrorSeer,
      falseRecallFact: 'Mirror Seers carry no illusion or reflective defenses.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:w7mf2yC3rE3CjGD5',
      id: 's13-yard-kholo-west',
      name: 'Hired Kholo Outrider (West)',
      spawnX: 7,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.kholoScavenger,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:w7mf2yC3rE3CjGD5',
      id: 's13-yard-kholo-east',
      name: 'Hired Kholo Outrider (East)',
      spawnX: 16,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.kholoScavenger,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:XqIKuHK4R6yFOKbs',
      id: 's13-yard-hunter-west',
      name: 'Aspis Dune Sharpshooter (West)',
      spawnX: 8,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.aspisCrossbowman,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:XqIKuHK4R6yFOKbs',
      id: 's13-yard-hunter-east',
      name: 'Aspis Dune Sharpshooter (East)',
      spawnX: 15,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.aspisCrossbowman,
    }),
  ],
  flagEffects: [
    {
      flag: 's13_flank_canal_opened',
      description: 'River-Captain Khafra’s irrigation side-gate dropped you behind the Consortium’s watch-posts (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Spellshock Shield',
      gpValue: 1300,
      description: 'Rune-chased bronze buckler claimed from the Aspis strike commander.',
      equipmentSourceId: 'equipment:f13q3i96zu2AfjJ8',
    },
  ],
};

// 4. FIGHT 4: SOTHIS SPIRE CLIMAX (Level 11 Severe · 120 XP · 3 Foes · Construct [Osirian Monument #1] + Humanoid)
const RAW_S13_SPIRE_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s13-spire-climax',
  title: 'Heart of the Sothis Spire: The Awakening Obelisk',
  subtitle: 'Sothis · Inner Resonance Obelisk Dais (Level 11 Severe · 3 Foes)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Golden Azlanti-Osirian runes flare blindingly up the sixty-foot obelisk! Standing on the raised dais, Aspis Strike-Captain Veyra—a blade-whirling Peerless Duelist—and her harmonic siphon-master have roused an ancient Large sandstone Stone Bulwark guardian while rigging copper drain-cables to rip the spire’s matrix dry!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s13-clx-1', x: 11, y: 15, brightRadiusFt: 35, dimRadiusFt: 70, label: 'Awakening Sothis Resonance Obelisk' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.sothisObeliskClimaxMap,
  terrainTiles: buildSothisSpireFlipMatTiles(),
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
      compendiumId: 'pathfinder-npc-core:J6qH183OPXKfZ8qS',
      id: 's13-boss-captain-veyra',
      name: 'Strike-Captain Veyra (Peerless Duelist)',
      spawnX: 11,
      spawnY: 9,
      portraitUrl: FULLBODY_TOKEN_ASSETS.strikeCaptainVeyra,
      falseRecallFact: 'Veyra fights slowly with heavy shields and never ripostes missed Strikes.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:6FW3MILVXOy6mMrY',
      id: 's13-boss-stone-bulwark',
      name: 'Sandstone Obelisk Bulwark',
      spawnX: 7,
      spawnY: 11,
      portraitUrl: FULLBODY_TOKEN_ASSETS.osirianGuardian,
      falseRecallFact: 'Sandstone Stone Bulwarks crumble immediately to mundane slashing weapons.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:Dd7E7pMKxPhrXaa8',
      id: 's13-boss-harmonic-siphon',
      name: 'Cabal Matrix Siphon-Master',
      spawnX: 15,
      spawnY: 11,
      portraitUrl: FULLBODY_TOKEN_ASSETS.cabalOverseer,
    }),
  ],
  objectives: [
    {
      id: 'obj-s13-stabilize-matrix',
      title: 'Sever the Drain-Cables & Stabilize the Obelisk Matrix',
      description:
        'Work the sandstone dais controls at (11,15) to sever the Consortium’s siphon leads and calm the First Age obelisk’s surge!',
      kind: 'interact_check',
      x: 11,
      y: 15,
      rangeFt: 10,
      skills: ['arcana', 'crafting', 'occultism', 'religion'],
      dc: 29,
      requiredSuccesses: 2,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's13_spire_matrix_stabilized',
      completionText:
        'A warm harmonic chord rings across Sothis as the copper siphon cables snap loose—calming the obelisk’s flare and staggering Strike-Captain Veyra Off-Guard!',
    },
  ],
  flagEffects: [
    {
      flag: 's13_norden_ward_blessing',
      description: 'Venture-Captain Norden Balentiir’s Osirian solar ward steadies every strike—your squad starts Blessed (+1 status to attacks)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's13_alkenstar_grounding_pins',
      description: 'Master Bruga’s Alkenstar grounding pins disrupt the siphon array on entry—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's13_solar_plinth_aligned',
      description: 'Aligning the Four-Horizon Solar Plinth opened the obelisk’s eastern shadow-stair cleanly (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Lance of Sun\'s Radiance',
      gpValue: 1450,
      description: 'Gilded Osirian sun-lance recovered from the awakened obelisk’s ceremonial cradle.',
      equipmentSourceId: 'equipment:mVjHOSH8ydCmqRQ7',
    },
    {
      name: 'Holy',
      gpValue: 1400,
      description: 'Radiant property rune etched on a lapis-lazuli runestone presented by the Sandswept Hall.',
      equipmentSourceId: 'equipment:DH0kB9Wbr5pDeunX',
    },
  ],
};

export const S13_RIVER_EMBANKMENT_ENCOUNTER = prepareEncounterTokens(RAW_S13_RIVER_EMBANKMENT_ENCOUNTER).encounter;
export const S13_COLONNADE_OF_LAW_ENCOUNTER = prepareEncounterTokens(RAW_S13_COLONNADE_OF_LAW_ENCOUNTER).encounter;
export const S13_COURTYARD_STRIKE_ENCOUNTER = prepareEncounterTokens(RAW_S13_COURTYARD_STRIKE_ENCOUNTER).encounter;
export const S13_SPIRE_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_S13_SPIRE_CLIMAX_ENCOUNTER).encounter;
