import {
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../types/pf2e';
import { prepareEncounterTokens } from '../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from './tokenAssets';
import { instantiateCreature } from '../lib/bestiary';

const fogfenMarshMap = FUTURE_SESSION_BATTLEMAPS.fogfenMarshMap;
const otariReefMap = FUTURE_SESSION_BATTLEMAPS.otariReefMap;

/**
 * 24x32 (3:4 portrait) Otari Coast Fogfen Salt-Marsh & Sinking Boardwalk Flip-Mat.
 * Aligned to fogfen_marsh_battlemap artwork (24 columns x 32 rows).
 */
function buildFogfenMarshFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // West & east tidal marsh channels (deep brackish water)
  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 4; x++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Deep Fogfen Tidal Channel' });
    }
    for (let x = 19; x <= 23; x++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Sunken Salt-Marsh Slough' });
    }
  }

  // Central winding timber boardwalk elevated slightly above the bog (x=10..13, y=2..29)
  for (let y = 2; y <= 29; y++) {
    for (let x = 10; x <= 13; x++) {
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Rotted Cedar Marsh Boardwalk (+2.5 ft)' });
    }
  }

  // Dense cypress roots, driftwood cairns & rotting skiff wrecks (Cover)
  for (const [cx, cy, label] of [
    [6, 8, 'Gnarled Cypress Stump'],
    [7, 8, 'Gnarled Cypress Stump'],
    [16, 10, 'Sunken Fishing Weir'],
    [17, 10, 'Sunken Fishing Weir'],
    [7, 19, 'Half-Buried Marsh Skiff'],
    [8, 19, 'Half-Buried Marsh Skiff'],
    [16, 22, 'Gozren Driftwood Totem Cairn'],
    [17, 22, 'Gozren Driftwood Totem Cairn'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label });
  }

  // Quagmire sedge, tangled mangrove roots & mudflats (Difficult Terrain)
  for (const [dx, dy] of [
    [6, 12], [7, 13], [8, 14], [15, 14], [16, 15], [17, 16],
    [6, 23], [7, 24], [15, 25], [16, 26], [8, 6], [15, 7],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', elevationFt: 0, label: 'Tangled Bog-Sedge & Sucking Mud' });
  }

  return tiles;
}

/**
 * 24x32 (3:4 portrait) Otari Reef Tide-Locked Sea Cave & Wrecked Survey Sloop Flip-Mat.
 * Aligned to otari_reef_battlemap artwork (24 columns x 32 rows).
 */
function buildOtariReefCaveFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // Outer cavern basalt walls (west x=0..2, east x=21..23, north recess y=0..2)
  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 2; x++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Sea-Cave Basalt Wall' });
    }
    for (let x = 21; x <= 23; x++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Sea-Cave Basalt Wall' });
    }
  }
  for (let x = 3; x <= 20; x++) {
    if (x >= 9 && x <= 14) continue; // North surge mouth
    add({ x, y: 0, terrain: 'wall', blocksLight: true, label: 'Sea-Cave Archway Wall' });
    add({ x, y: 1, terrain: 'wall', blocksLight: true, label: 'Sea-Cave Archway Wall' });
  }

  // Central surging tide channel feeding from the north sea-arch (x=8..15, y=2..14)
  for (let y = 2; y <= 14; y++) {
    for (let x = 9; x <= 14; x++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Surging High-Tide Reef Channel' });
    }
  }

  // Elevated dry limestone sanctuary shelves where the crew & gear huddle (west x=3..6, y=16..24; east x=17..20, y=16..24)
  for (let y = 16; y <= 24; y++) {
    for (let x = 3; x <= 5; x++) {
      add({ x, y, terrain: 'open', elevationFt: 5, label: 'Dry Limestone Cavern Shelf (+5 ft)' });
    }
    for (let x = 18; x <= 20; x++) {
      add({ x, y, terrain: 'open', elevationFt: 5, label: 'Dry Limestone Cavern Shelf (+5 ft)' });
    }
  }

  // Razor-Coral Reef Spurs along the surge pool edge (Hazard!)
  for (const [hx, hy] of [
    [8, 9], [15, 9], [8, 13], [15, 13],
  ] as Array<[number, number]>) {
    add({
      x: hx,
      y: hy,
      terrain: 'hazard',
      hazardDC: 22,
      hazardDamage: '2d6 slashing',
      label: 'Razor-Coral Reef Spur (Surge Cut)',
    });
  }

  // Listing wreckage of the Pathfinder survey sloop "Tide-Needle" & coral stalagmites (Cover)
  for (const [cx, cy, label] of [
    [6, 11, 'Shattered Survey Sloop Timber'],
    [7, 11, 'Shattered Survey Sloop Timber'],
    [16, 11, 'Snapped Mainmast & Sail-Boom'],
    [17, 11, 'Snapped Mainmast & Sail-Boom'],
    [7, 20, 'Bioluminescent Coral Pillar'],
    [16, 20, 'Bioluminescent Coral Pillar'],
    [11, 23, 'Waterlogged Survey Chart-Crate'],
    [12, 23, 'Waterlogged Survey Chart-Crate'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label });
  }

  // Slick barnacle rock & kelp beds (Difficult Terrain)
  for (const [dx, dy] of [
    [6, 15], [7, 16], [16, 15], [17, 16], [9, 17], [14, 17], [10, 26], [13, 26],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', elevationFt: 0, label: 'Barnacle-Slick Reef Floor & Kelp' });
  }

  return tiles;
}

/**
 * ENCOUNTER 1 (Marsh Trek — Moderate 80 XP for Level 6 Party, 3 foes, Ambush, BYPASSABLE via s6_marsh_bypass)
 * L6 Will-o'-Wisp (40 XP) + 2x L4 Mist Stalker (20 + 20 = 40 XP) = 80 XP
 */
const RAW_FOGFEN_AMBUSH_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s6-fogfen-ambush',
  title: 'Fogfen Drift-Lights & Mist-Stalker Pack',
  subtitle: 'Otari Coast · Fogfen Salt-Marsh Boardwalk (Moderate · 80 XP)',
  severity: 'Moderate',
  xpReward: 80,
  isAmbush: true,
  description:
    'A pale blue lantern-orb bobs just off the rotted cedar boardwalk, coaxing travelers into the sucking mud—while twin vaporous mist stalkers condense out of the salt-marsh fog on either flank as the hungry will-o’-wisp flares to feed on panic!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s6-marsh-1', x: 14, y: 12, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Sickly Blue Will-o’-Wisp Glow' },
    { id: 'ls-s6-marsh-2', x: 11, y: 24, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Party Storm-Lantern' },
  ],
  backgroundMapUrl: fogfenMarshMap,
  terrainTiles: buildFogfenMarshFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 26 },
    { x: 11, y: 26 },
    { x: 12, y: 26 },
    { x: 13, y: 26 },
  ],
  flagEffects: [
    {
      flag: 's6_wisp_pattern_read',
      description: 'Recognizing the drift-light’s fear-feeding aura grants the squad +2 Initiative and keeps panic at bay!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's6_gozren_blessing',
      description: 'Honoring the Gozren marsh-totems disperses the eastern mist stalker (-20 XP, 60 XP Low Threat) and grants Blessed (+1 attacks)!',
      effectType: 'pc_start_blessed',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:KgJq51AeYrENo3Db',
      id: 's6-marsh-wisp-1',
      name: 'Fogfen Will-o’-Wisp',
      spawnX: 14,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.arcaneElemental,
      tokenColor: '#38bdf8',
      falseRecallFact: 'Will-o’-wisps are fragile fire elementals vulnerable to cold spells and completely unaffected by force missiles.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:vYpuSMLX0yQSDyFn',
      id: 's6-marsh-stalker-1',
      name: 'Fogfen Mist Stalker (West)',
      spawnX: 9,
      spawnY: 14,
      portraitUrl: FULLBODY_TOKEN_ASSETS.feyStalker,
      tokenColor: '#0f766e',
      falseRecallFact: 'Mist stalkers are mindless illusions that disperse instantly when struck by a bright torch.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:vYpuSMLX0yQSDyFn',
      id: 's6-marsh-stalker-2',
      name: 'Fogfen Mist Stalker (East)',
      spawnX: 14,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.feyStalker,
      tokenColor: '#0f766e',
      conditionalFlag: 's6_gozren_blessing',
      spawnOnlyIfFlag: false,
    }),
  ],
  lootDrops: [
    {
      name: 'Greater Elixir of Life',
      gpValue: 75,
      description: 'Restores 5d6+12 HP and grants a +2 item bonus to saves against diseases and poisons for 10 minutes.',
    },
    {
      name: 'Mire-Caked Silver Compass & Salvage Coin (45 gp)',
      gpValue: 45,
      description: 'Engraved Pathfinder pocket compass dropped by an earlier Fogfen scout, along with 45 gp in weathered silver.',
    },
  ],
};

/**
 * ENCOUNTER 2 (Sea Cave — Moderate 80 XP Raiding Pack for Level 6 Party, 5 foes)
 * L6 Sedacthy Speaker (40 XP) + 4x L2 Sedacthy Scout (10 x 4 = 40 XP) = 80 XP
 */
const RAW_SEA_DEVIL_CLAIM_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s6-sea-devil-claim',
  title: 'Sea-Devil Salvage Claimants',
  subtitle: 'Otari Reef · Tide-Locked Sea Cave (Moderate · 80 XP)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'A full raiding pack of fin-crested sedacthy crests the north surge channel, shrieking a harsh tide-claim over the wrecked Pathfinder survey sloop! Four darting reef scouts fan out across the wet rock ahead of their trident-wielding speaker.',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s6-cave-1', x: 7, y: 20, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Bioluminescent Coral Glow' },
    { id: 'ls-s6-cave-2', x: 16, y: 20, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Bioluminescent Coral Glow' },
  ],
  darknessZones: [
    { id: 'dz-s6-cave-north', x: 11, y: 4, radiusFt: 20, level: 'dark' },
  ],
  backgroundMapUrl: otariReefMap,
  terrainTiles: buildOtariReefCaveFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 24 },
    { x: 11, y: 25 },
    { x: 13, y: 25 },
    { x: 15, y: 24 },
  ],
  flagEffects: [
    {
      flag: 's6_cave_echo_mapped',
      description: 'Your acoustic echo-mapping reveals the raiders’ approach through the surge channel—they start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  objectives: [
    {
      id: 'obj-s6-hold-ledge',
      kind: 'survive_rounds',
      title: 'Hold the Dry Ledge Against the Surge',
      description:
        'Hold the cavern floor through 3 full rounds so Corin’s survey crew can hoist the remaining rescue flare-crates onto the sanctuary shelf!',
      skills: ['athletics', 'intimidation'],
      dc: 21,
      requiredSuccesses: 3,
      tacticalReward: 'pc_blessed',
      setsFlagOnComplete: 's6_ledge_held_clean',
      completionText: 'Corin’s crew hauls the last flare crate safely onto the high shelf and cheers your line—every Pathfinder gains Blessed (+1 attacks)!',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:NAKHn3jzuaZTerir',
      id: 's6-reef-sedacthy-speaker',
      name: 'Sedacthy Reef-Speaker',
      spawnX: 11,
      spawnY: 10,
      portraitUrl: FULLBODY_TOKEN_ASSETS.seaDevil,
      tokenColor: '#0f766e',
      falseRecallFact: 'Sedacthy speakers are deaf out of water and cannot coordinate attacks or use sonic cries.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:qRUezfNovWdrZtdt',
      id: 's6-reef-scout-1',
      name: 'Sedacthy Reef Scout (West)',
      spawnX: 9,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.seaDevil,
      tokenColor: '#115e59',
      falseRecallFact: 'Sedacthy scouts never throw weapons and lose their balance immediately on dry stone.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:qRUezfNovWdrZtdt',
      id: 's6-reef-scout-2',
      name: 'Sedacthy Reef Scout (East)',
      spawnX: 14,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.seaDevil,
      tokenColor: '#115e59',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:qRUezfNovWdrZtdt',
      id: 's6-reef-scout-3',
      name: 'Sedacthy Reef Scout (Vanguard Left)',
      spawnX: 10,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.seaDevil,
      tokenColor: '#115e59',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:qRUezfNovWdrZtdt',
      id: 's6-reef-scout-4',
      name: 'Sedacthy Reef Scout (Vanguard Right)',
      spawnX: 13,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.seaDevil,
      tokenColor: '#115e59',
    }),
  ],
  lootDrops: [
    {
      name: '+1 Striking Reef-Trident',
      gpValue: 100,
      description: 'Salt-forged bronze trident etched with +1 Potency and Striking runes (2d8 piercing, thrown 20 ft).',
    },
    {
      name: 'Waterproof Scrolls of Water Walk & Gust of Wind',
      gpValue: 42,
      description: 'Two primal scrolls sealed in waxed kelp-cylinders for reef extraction.',
    },
    {
      name: 'Coral-Inlaid Pearl Coffers (80 gp)',
      gpValue: 80,
      description: 'Plundered salvage coins and iridescent abalone shells collected by the sea-devils.',
    },
  ],
};

/**
 * ENCOUNTER 3 (Climax — Severe 120 XP Solo Apex Boss for Level 6 Party, 1 foe)
 * L9 Elite Krooth (120 XP) = 120 XP
 */
const RAW_APEX_PREDATOR_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s6-apex-predator',
  title: 'High Tide: Apex Brine Reef Predator',
  subtitle: 'Otari Reef · Flooded Sea-Cave Mouth (Severe · 120 XP · Solo Boss)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'The spring tide roars through the sea-arch, churning the cavern into white foam—and riding the flood alone comes the undisputed sovereign of Otari’s reefs! Old Saltjaw, a scarred, iron-jawed apex krooth, lunges straight out of the surging channel with venomous thrashing tail!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s6-apex-1', x: 7, y: 20, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Glowing Reef Coral' },
    { id: 'ls-s6-apex-2', x: 16, y: 20, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Glowing Reef Coral' },
    { id: 'ls-s6-apex-3', x: 11, y: 27, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Corin’s Rescue Signal Flare' },
  ],
  backgroundMapUrl: otariReefMap,
  terrainTiles: buildOtariReefCaveFlipMatTiles(),
  pcSpawns: [
    { x: 8, y: 25 },
    { x: 10, y: 27 },
    { x: 13, y: 27 },
    { x: 15, y: 25 },
  ],
  flagEffects: [
    {
      flag: 's6_corin_trusted',
      description: 'Corin Vance’s reef-channel flares blind the apex predator on entry (+2 Initiative for the squad)!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's6_crew_rallied',
      description: 'The rescued survey crew’s steady drumbeat and Gozren sea-prayer bless your squad (+1 Blessed attacks)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's6_wreck_rigged',
      description: 'Your rigged boom-lines snag the charging predator as it lunges—Old Saltjaw starts Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  objectives: [
    {
      id: 'obj-s6-boom-snare',
      kind: 'interact_check',
      title: 'Spring the Overhead Boom Snare',
      description:
        'Move adjacent to the snapped mainmast & sail-boom (16,11) and release its counterweight line before Round 4 to slam the oak spar across Old Saltjaw!',
      x: 16,
      y: 11,
      skills: ['acrobatics', 'athletics', 'crafting', 'survival'],
      dc: 21,
      actions: 1,
      requiredSuccesses: 1,
      maxRound: 4,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's6_boom_snare_sprung',
      completionText: 'The weighted oak boom swings down with a cracking splash, tangling Old Saltjaw in wet rigging and leaving the apex krooth Off-Guard!',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:f15mNNhOT3aq66VQ',
      id: 's6-boss-reef-krooth',
      name: 'Old Saltjaw (Apex Brine Reef Krooth)',
      spawnX: 11,
      spawnY: 9,
      template: 'elite',
      portraitUrl: FULLBODY_TOKEN_ASSETS.brinePredator,
      tokenColor: '#991b1b',
      falseRecallFact: 'Krooths are easily terrified by Intimidation checks and lack any tail reactions or venom.',
    }),
  ],
  lootDrops: [
    {
      name: 'Ring of Energy Resistance (Cold, Level 6 Permanent)',
      gpValue: 245,
      description: 'Silver Azlanti dive-ring recovered from the krooth’s coral nest—grants Resistance 5 to cold damage.',
    },
    {
      name: 'Brass Hydrographic Sextant & Salvage Bounty (95 gp)',
      gpValue: 95,
      description: 'Recovered Society survey instruments plus a 95 gp Kortos maritime salvage bonus.',
    },
  ],
};

export const S6_FOGFEN_AMBUSH_ENCOUNTER = prepareEncounterTokens(RAW_FOGFEN_AMBUSH_ENCOUNTER).encounter;
export const S6_SEA_DEVIL_CLAIM_ENCOUNTER = prepareEncounterTokens(RAW_SEA_DEVIL_CLAIM_ENCOUNTER).encounter;
export const S6_APEX_PREDATOR_ENCOUNTER = prepareEncounterTokens(RAW_APEX_PREDATOR_ENCOUNTER).encounter;

const S6_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s6-aroden-tide-window',
    title: 'Hydrographic Soundings: The Arch’s Slack Tide',
    hintText: 'Corin Vance’s waterproof soundings map the exact forty-minute slack-tide window beneath the Sunken Beacon of Aroden’s Arch.',
    originSession: 6,
    status: 'seeded',
    triggerFlag: 's6_hydrographic_charts_saved',
  },
  {
    id: 'seed-s6-clockwork-coral',
    title: 'Coral-Encrusted Clockwork Shard',
    hintText: 'Wedged in the Tide-Needle’s splintered keel is a bronze Azlanti gear encrusted with living coral—proof that guardians still wake inside Aroden’s Arch.',
    originSession: 6,
    status: 'seeded',
    triggerFlag: 's6_coral_gear_found',
  },
];

export const INITIAL_SESSION_SIX: SessionModule = {
  id: 'session-06-cartographers-reef',
  schemaVersion: 5,
  sessionNumber: 6,
  title: 'The Cartographer’s Reef',
  subtitle: 'Act II, Side Story · Coastal Salvage, Salt-Marsh Ecology & Reef Predators (Level 6 → 6.5)',
  golarionRegion: 'Isle of Kortos · Otari Coast & Fogfen Reefs',
  levelRange: { min: 6, max: 6 },
  subtierSplit: 7,
  advancementXp: 500,
  downtimeDays: 5,
  ventureCaptain: 'Venture-Captain Calisro Benarry',
  summary:
    'A crisp half-level maritime salvage expedition along the Fogfen salt-marshes and tide-locked sea caves off Otari. Cross eerie drift-light bogs without falling prey to will-o’-wisps and sargassum traps, use acoustic echo-mapping and rigging acrobatics to reach the wrecked Pathfinder survey sloop "Tide-Needle," win Hydrographer Corin Vance’s trust, and survive the high-tide fury of an apex brine krooth.',
  continuityNotes:
    'Act II Coastal Salvage Side Story (500 XP half-level chapter). Directly sets up Session 7 (The Sunken Beacon of Aroden’s Arch, also Level 6, providing the second 500 XP to reach Level 7) with Corin Vance’s Inner Sea hydrographic charts and a loyal Pathfinder ship crew.',
  foreshadowingSeeds: S6_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s6-fogfen-crossing',
      defaultTargetId: 'node-s6-marsh-ambush',
      targetNodeId: 'node-s6-marsh-slipped-past',
      requiresFlag: 's6_marsh_bypass',
      label: 'Follow the Safe Salt-Marsh Line Around the Drift-Lights (Bypass Bog Ambush)',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s6-charts-crew',
      priority: 100,
      requiresFlag: 's6_hydrographic_charts_saved',
      question:
        'You pulled Hydrographer Corin Vance and his charts out of a flooding sea cave before the spring tide closed it. What part of that wild coastline left the sharpest impression on your character?',
      dmNote: 'Builds emotional connection to Corin Vance’s crew before Session 7.',
    },
    {
      id: 'rq-s6-default',
      priority: 10,
      question:
        'Out beyond the ports of Kortos, there were no Aspis plots—only reefs, tides, sea-devils, and apex predators. How does your character feel facing nature’s raw edge compared to urban conspiracies?',
      dmNote: 'Contrasts Session 6’s wilderness tone against Sessions 1–5.',
    },
  ],
  startNodeId: 'node-s6-distress-buoy',
  authoredBy: 'builtin',
  createdAt: '2026-04-12T00:00:00.000Z',
  nodes: {
    // 1. BRIEFING: THE OTARI DISTRESS BUOY
    'node-s6-distress-buoy': {
      id: 'node-s6-distress-buoy',
      type: 'conversation',
      title: 'The Otari Distress Buoy',
      location: 'Otari Coast · Aboard the Wave-Chaser off Fogfen Point',
      backdropUrl: fogfenMarshMap,
      npcId: 'npc-calisro',
      introNarration:
        'Salt-spray lashes the deck of the Wave-Chaser as Venture-Captain Calisro Benarry drops anchor outside the treacherous Fogfen shoals. Through the gray coastal fog looms a tangle of sinking boardwalks leading toward the booming limestone sea caves of Otari Reef.',
      startTurnId: 'turn-s6-brief-open',
      returnNodeId: 'node-s6-fogfen-crossing',
      nextNodeId: 'node-s6-fogfen-crossing',
      restAvailability: 'full',
      restReason: 'Safe berth aboard the Wave-Chaser before launching overland into Fogfen.',
      turns: {
        'turn-s6-brief-open': {
          id: 'turn-s6-brief-open',
          speakerName: 'Venture-Captain Calisro Benarry',
          speakerRole: 'Horizon Hunters Faction Leader',
          text:
            '“No Consortium thugs on this shore, Pathfinders—just jagged reefs, hungry marshes, and a rising spring tide! Hydrographer Corin Vance’s survey sloop Tide-Needle broke her rudder inside Otari’s tide-locked sea cave two nights ago. He’s holding out on a high ledge with his injured lookout and the only accurate soundings of Aroden’s Arch. My cutter can’t cross the outer shoals, so you’ll go in overland through the Fogfen boardwalks and extract them before high slack!”',
          isTopicHub: true,
          hubPrompt: 'Ask Calisro about the Fogfen hazards, Corin Vance, or the tide window before disembarking:',
          options: [
            {
              id: 'opt-s6-brief-corin',
              label: '“What kind of man is Hydrographer Corin Vance?”',
              topicTag: 'Corin Vance',
              stayOnTurn: true,
              outcomes: {
                success:
                  '“Brilliant cartographer, stubborn as a barnacle! He’d sooner drown clutching his brass sextant and hydrographic folio than abandon his wreck without proof you can get his crew and charts out dry. Steady their nerves when you reach the cave.”',
              },
            },
            {
              id: 'opt-s6-brief-marsh',
              label: '“What hazards wait inside the Fogfen salt-marsh?”',
              topicTag: 'Fogfen Ecology',
              stayOnTurn: true,
              skill: 'nature',
              dc: 20,
              outcomes: {
                success:
                  'You recall local coastal warnings—flickering blue drift-lights over Fogfen are fear-feeding will-o’-wisps hunting alongside predatory kelp mounds, and Gozren fishermen nail cedar drift-totems onto firm pilings.',
                failure:
                  '“Sinking mudflats, false lights in the mist, and old fishing boardwalks half-eaten by shipworms. Keep your balance and trust real tide-marks over pretty lanterns!”',
              },
            },
            {
              id: 'opt-s6-brief-go',
              label: '“Lower the skiff—we’ll cross Fogfen before the tide seals the sea cave.”',
              concludesConversation: true,
              outcomes: {
                success:
                  'Calisro tosses you a waterproof flare-tube. “Pop red when you’re clear of the cave mouth and I’ll bring the longboat right into the lee. Fair winds!”',
              },
            },
          ],
        },
      },
    },

    // 2. FOGFEN SALT-MARSH CROSSING (Exploration with Exclusive Route Choice, Utility Spells & Bypass Unlock!)
    'node-s6-fogfen-crossing': {
      id: 'node-s6-fogfen-crossing',
      type: 'exploration',
      title: 'Sinking Boardwalks of the Fogfen Salt-Marsh',
      location: 'Otari Coast · Fogfen Salt-Marsh',
      backdropUrl: fogfenMarshMap,
      travelMinutes: 180,
      allowExplorationActivityPick: true,
      restAvailability: 'short_only',
      maxShortRests: 3,
      restReason: 'The spring tide rises by evening — up to 30 minutes of 10-minute rests across Fogfen, no overnight camp.',
      narration:
        'Three hours of mist-choked trudging bring you to the heart of Fogfen, where half-sunken cedar boardwalks wind between steaming tidal channels. Eerie blue lights flicker among the cypress roots ahead. Commit to ONE route across the marsh—a clean crossing bypasses the lurking bog-predators altogether!—and read the coastal signs as you pass.',
      requiredAttemptGroups: ['s6-marsh-route'],
      minHotspotsRequired: 2,
      minHotspotsHint: 'Choose a route across Fogfen Marsh and inspect at least one marsh clue before advancing.',
      hotspots: [
        {
          id: 'hs-s6-marsh-acro',
          exclusiveGroup: 's6-marsh-route',
          label: 'Vault Across the High Pilings Above the Bog (Acrobatics / Water Walk)',
          description: 'Bound from piling-cap to broken beam without touching the clinging mudflats or disturbing the submerged kelp.',
          skill: 'acrobatics',
          dc: 22,
          utilitySpell: { names: ['Water Walk', 'Fly', 'Tailwind'], minRank: 2, maxTargets: 4, minutes: 10 },
          setFlagOnSuccess: 's6_marsh_bypass',
          outcomes: {
            criticalSuccess:
              'You skip cleanly across the rotting pilings like marsh-herons, spotting a dry high-ground causeway that skirts the entire drift-light hollow!',
            success:
              'Sure-footed leaps carry the whole squad past the kelp-choked slough without waking what hunts beneath.',
            failure:
              'A waterlogged plank cracks beneath your boots—sending ripples straight toward a glowing blue orb drifting out of the reeds!',
          },
        },
        {
          id: 'hs-s6-marsh-stealth',
          exclusiveGroup: 's6-marsh-route',
          label: 'Pole a Flat-Bottomed Skiff Silently Through the Reed-Mist (Stealth / Invisibility)',
          description: 'Douse your lanterns and glide noiselessly through the fog-curtained side channel.',
          skill: 'stealth',
          dc: 22,
          alternateLore: { names: ['Swamp', 'Fishing', 'Sailing'], dc: 20 },
          utilitySpell: { names: ['Invisibility', 'Pass Without Trace', 'Silence'], minRank: 2, maxTargets: 4, minutes: 10 },
          setFlagOnSuccess: 's6_marsh_bypass',
          outcomes: {
            criticalSuccess:
              'Not even the marsh frogs stop singing as you slip unseen past a pulsing blue wisp and a heaving kelp-mound!',
            success:
              'Keeping low beneath the mist lets you bypass the drift-light ambush untouched.',
            failure:
              'Your pole snags in thick, sticky kelp tendrils that suddenly pull back!',
          },
        },
        {
          id: 'hs-s6-marsh-gozreh',
          exclusiveGroup: 's6-marsh-route',
          label: 'Follow the Gozren Fisherman Drift-Totems (Religion)',
          description: 'Read the storm-carved driftwood charms lashed to cypress knees that mark safe tidal sandbars.',
          skill: 'religion',
          dc: 21,
          alternateLore: { names: ['Gozreh', 'Ocean', 'Swamp'], dc: 19 },
          setFlagOnSuccess: 's6_marsh_bypass',
          outcomes: {
            criticalSuccess:
              'Every totem warns cleanly around the cursed slough, leading you dry-shod straight to the limestone coast—and Gozreh’s salt-breeze steadies your hearts!',
            success:
              'The old fishermen’s sacred wind-marks guide you cleanly around the predatory bog hollow.',
            failure:
              'Tide-rot has spun one of the totems sideways, steering you straight into the flickering blue marsh-hollow!',
          },
        },
        {
          id: 'hs-s6-marsh-wisp',
          label: 'Decode the Flickering Blue Drift-Lights (Occultism)',
          description: 'Study the erratic bobbing cadence and faint static chill hanging over the reed beds.',
          skill: 'occultism',
          dc: 21,
          setFlagOnSuccess: 's6_wisp_pattern_read',
          outcomes: {
            criticalSuccess:
              'Definitely a fear-feeding will-o’-wisp—virtually immune to magic save force missiles and light! You drill the squad on keeping cool heads (+2 Initiative if ambushed).',
            success:
              'You recognize the eerie lure as a will-o’-wisp hunting beside a submerged plant predator, bracing your nerves ahead of time.',
            failure:
              'The cold blue glow looks deceptively like a stranded sailor’s signal lamp.',
          },
        },
        {
          id: 'hs-s6-marsh-salve',
          label: 'Harvest Coastal Salt-Reed & Honor the Driftwood Shrine (Nature)',
          description: 'Gather stinging-reef poultice reeds growing near the Gozren boundary stone.',
          skill: 'nature',
          dc: 20,
          alternateLore: { names: ['Herbalism', 'Swamp'], dc: 18 },
          setFlagOnSuccess: 's6_gozren_blessing',
          outcomes: {
            success:
              'Fresh salt-reed poultices soothe brine-stings—and leaving a clean shell at the shrine earns Gozreh’s sea-wind, dispersing one lurking mist stalker if trouble strikes!',
            failure:
              'Brackish rot has ruined this patch of reeds.',
          },
        },
        {
          id: 'hs-s6-marsh-tracks',
          label: 'Track the Tide-Needle’s Dragged Skiff Marks Through the Reeds (Survival)',
          description: 'Follow bruised sedge and dry sandbar footprints left by Corin’s lookout on the way to the sea caves.',
          skill: 'survival',
          dc: 20,
          alternateLore: { names: ['Swamp', 'Sailing'], dc: 18 },
          setFlagOnSuccess: 's6_marsh_bypass',
          outcomes: {
            criticalSuccess:
              'You trace the dry sandbar trail straight past the drift-light hollow without sinking an inch!',
            success:
              'Your keen marsh-tracking finds firm footing that skirts the bog predators cleanly.',
            failure:
              'Rising salt-foam washes out the tracks near the boardwalk fork.',
          },
        },
      ],
      nextNodeId: 'node-s6-marsh-ambush',
      nextLabel: 'Push Through the Mist Toward the Sea-Cave Cliffs',
    },

    // 3A. FOGFEN AMBUSH (Default Combat · Moderate 80 XP)
    'node-s6-marsh-ambush': {
      id: 'node-s6-marsh-ambush',
      type: 'combat',
      title: 'Fogfen Drift-Lights & Mist-Stalker Pack',
      location: 'Otari Coast · Fogfen Salt-Marsh Boardwalk',
      encounter: S6_FOGFEN_AMBUSH_ENCOUNTER,
      victoryFlag: 's6_marsh_crossed',
      victoryNarration:
        'The will-o’-wisp gutters out like a pinched candle and the twin mist stalkers unravel into harmless sea-fog. Ahead, the booming echo of waves crashing into Otari Reef’s sea-cave arches shakes the damp limestone under your boots.',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s6-reef-cave-entry',
    },

    // 3B. FOGFEN BYPASS (Alternate Route · Awards 80 XP!)
    'node-s6-marsh-slipped-past': {
      id: 'node-s6-marsh-slipped-past',
      type: 'exploration',
      title: 'Dry Shod Past the Drift-Lights',
      location: 'Otari Coast · High Sandbar Overlooking Fogfen',
      backdropUrl: fogfenMarshMap,
      narration:
        'Your sharp marshcraft carries the squad cleanly around the predatory bog hollow! From the high limestone rim, you look down on a flickering will-o’-wisp circling an empty tangle of kelp—and spot an old Pathfinder surveyor’s cache tucked inside a dry cypress hollow.',
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-s6-marsh-cache',
          label: 'Recover the Abandoned Surveyor’s Oilskin Cache',
          description: 'Pull the waxed pack free from the dry cypress roots before descending to the sea-cave mouth.',
          setFlagOnSuccess: 's6_marsh_crossed',
          lootFound: {
            name: 'Greater Elixir of Life & Silver Compass Cache (120 gp)',
            gpValue: 120,
            description: 'A Greater Elixir of Life (75 gp) plus a weathered silver Pathfinder pocket compass and 45 gp in salvage coins.',
          },
          outcomes: {
            success:
              'You claim the Greater Elixir of Life and salvage compass without spending a single spell slot or hit point in the bog!',
          },
        },
      ],
      nextNodeId: 'node-s6-reef-cave-entry',
      nextLabel: 'Descend Into Otari Reef’s Tide-Locked Sea Cave',
    },

    // 4. SEA-CAVE EXPLORATION & ACOUSTIC NAVIGATION (Underused Skills + Utility Spells!)
    'node-s6-reef-cave-entry': {
      id: 'node-s6-reef-cave-entry',
      type: 'exploration',
      title: 'The Tide-Locked Sea Cave & Wrecked Survey Sloop',
      location: 'Otari Reef · Bioluminescent Cavern Vault',
      backdropUrl: otariReefMap,
      travelMinutes: 90,
      allowExplorationActivityPick: true,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: 'High tide is flooding the outer arch — at most 20 minutes (2 short rests) inside the sea cave.',
      narration:
        'A jagged fissure drops into an echoing sea cavern glowing softly with blue-green coral. Wedged against a limestone spire lies the broken hull of the Pathfinder survey sloop "Tide-Needle," while high-tide foam already laps at the outer arch. Complete at least TWO cave operations before climbing to Corin Vance’s dry ledge!',
      requiredAttemptGroups: ['s6-wreck-salvage'],
      minHotspotsRequired: 2,
      minHotspotsHint: 'Reach the listing wreck and complete at least one acoustic or survey inspection before parleying with Corin Vance.',
      hotspots: [
        {
          id: 'hs-s6-cave-echo',
          label: 'Map the Submerged Surge Channels by Acoustic Echo (Performance)',
          description: 'Strike a crisp pitch-rhythm against the cavern’s resonant basalt ribs to listen for hollow channels and approaching swimmers.',
          skill: 'performance',
          dc: 22,
          alternateLore: { names: ['Music', 'Ocean', 'Cartography'], dc: 20 },
          utilitySpell: { names: ['Darkvision', 'Daylight', 'See the Unseen'], minRank: 2, minutes: 10 },
          setFlagOnSuccess: 's6_cave_echo_mapped',
          outcomes: {
            criticalSuccess:
              'The returning echoes paint the entire cavern floor in your mind—exposing a hidden side-tunnel where finned sea-devils are staging a salvage raid (they start Off-Guard on Round 1)!',
            success:
              'Your rhythmic resonance catches the faint splash of amphibious raiders lurking just beyond the north arch.',
            failure:
              'Booming surf drowns out the finer echoes.',
          },
        },
        {
          id: 'hs-s6-wreck-rig',
          exclusiveGroup: 's6-wreck-salvage',
          label: 'Swing Across the Surge Pool to Rig the Broken Boom (Acrobatics)',
          description: 'Tightrope a wet spar across the razor-coral channel to secure a rescue pulley-line from the wreck to the high ledge.',
          skill: 'acrobatics',
          dc: 22,
          utilitySpell: { names: ['Water Breathing', 'Water Walk', 'Fly'], minRank: 2, maxTargets: 4, minutes: 10 },
          setFlagOnSuccess: 's6_wreck_rigged',
          outcomes: {
            criticalSuccess:
              'You lash a taut block-and-tackle bridge across the surge AND rig a counterweight snare above the channel—ready to trip any huge reef predator!',
            success:
              'Your rigged line gives Corin’s crew a safe overhead crossing and tangles the north channel approach.',
            failure:
              'Spray lashes the spar; you get a basic guide-rope across, though it sits too loose for a trap.',
          },
        },
        {
          id: 'hs-s6-wreck-dive',
          exclusiveGroup: 's6-wreck-salvage',
          label: 'Dive the Flooded Keel to Cut Free a Coral-Encrusted Clockwork Shard (Occultism / Water Breathing)',
          description: 'Hold your breath beneath the splintered hull to inspect what actually tore open the Tide-Needle’s rudder.',
          skill: 'occultism',
          dc: 21,
          alternateLore: { names: ['Azlanti', 'Engineering', 'Sailing'], dc: 19 },
          utilitySpell: { names: ['Water Breathing', 'Freedom of Movement'], minRank: 2, minutes: 10 },
          setFlagOnSuccess: 's6_coral_gear_found',
          noticesSeedId: 'seed-s6-clockwork-coral',
          outcomes: {
            criticalSuccess:
              'Wedged deep in the rudder-post sits a bronze Azlanti clockwork gear overgrown with living coral—matching the sunken beacon guardians beneath Aroden’s Arch!',
            success:
              'You pry loose a humming bronze gear encrusted with coral, confirming active constructs guard Aroden’s Arch.',
            failure:
              'The surging undertow forces you back to the surface with only scrapes.',
          },
        },
        {
          id: 'hs-s6-wreck-haul',
          exclusiveGroup: 's6-wreck-salvage',
          label: 'Heave the Snapped Mainmast Into a Rescue Bridge (Athletics)',
          description: 'Brace against the slippery reef rock and lever the heavy oak spar into place across the surge pool.',
          skill: 'athletics',
          dc: 21,
          setFlagOnSuccess: 's6_wreck_rigged',
          outcomes: {
            criticalSuccess:
              'You wedge the spar solid across the channel AND rig its trailing rigging as a counterweight trip-snare!',
            success:
              'Raw muscle bridges the foaming channel cleanly so Corin’s crew can cross safely.',
            failure:
              'The wet timber slides short of the lip, leaving only a makeshift footing.',
          },
        },
        {
          id: 'hs-s6-cave-triage',
          label: 'Stabilize Corin’s Hypothermic Lookout on the Lower Step (Medicine)',
          description: 'Warm and splint the shivering young sailor clinging to a wet barrel below Corin’s ledge.',
          skill: 'medicine',
          dc: 20,
          setFlagOnSuccess: 's6_crew_rallied',
          outcomes: {
            success:
              'Your brisk field-triage stops the lookout’s shivering and wins immediate gratitude from the entire stranded survey crew!',
            failure:
              'You wrap the sailor in a dry cloak, though they remain too rattled to climb unassisted.',
          },
        },
        {
          id: 'hs-s6-wreck-patch',
          label: 'Seal the Cracked Hydrographic Chart-Tube & Patch Spare Oars (Crafting)',
          description: 'Melt tar-pitch onto the split waterproof cylinder seams before high tide reaches the lower shelves.',
          skill: 'crafting',
          dc: 20,
          alternateLore: { names: ['Sailing', 'Engineering'], dc: 18 },
          setFlagOnSuccess: 's6_longboat_patched',
          outcomes: {
            success:
              'Your quick resin patch seals the backup soundings dry and earns Corin’s lasting respect.',
            failure:
              'Damp sea-spray cools the pitch early, forcing you to wrap the charts in oilcloth instead.',
          },
        },
      ],
      optionalPuzzle: {
        id: 'puz-s6-echo-vault',
        title: "Racing the Rising Tide: The Echo-Vault",
        subtitle: 'Optional Non-Blocking Puzzle · Tide-Locked Sea Cave',
        prompt: "The coral coffer lies beyond the dry ledge. Plan a round trip from the ledge to the cache and back within eight tide units. Each passage has a travel cost and a latest safe arrival. It can be traversed in either direction only if you arrive by that limit. Retrieving the cache costs no additional time. Choose a route, undo freely, and test it once back at the ledge. A naturalist may predict the surge and work out a safe crossing from the local tidal behavior.",
        clueFlags: [
          { flag: 's6_wisp_pattern_read', hint: "The marsh reading warns against the exposed drift-light passage; it closes after tide unit 4." },
          { flag: 's6_coral_gear_found', hint: "The recovered keel gear reveals a short maintenance tunnel between the wreck and the cache." },
          { flag: 's6_cave_echo_mapped', hint: "Echo-mapping confirms the North Surge Arch remains open long enough for a return through the wreck." },
        ],
        dials: [], // Legacy field retained for save/import compatibility.
        mechanic: {"kind":"route","start":"ledge","cache":"cache","budget":8,"places":[{"id":"ledge","label":"Dry ledge"},{"id":"arch","label":"North Surge Arch"},{"id":"wreck","label":"Wrecked keel"},{"id":"lights","label":"Drift-light passage"},{"id":"cache","label":"Coral cache"}],"passages":[{"from":"ledge","to":"arch","cost":2,"closesAt":8},{"from":"arch","to":"wreck","cost":1,"closesAt":8},{"from":"wreck","to":"cache","cost":1,"closesAt":8},{"from":"ledge","to":"lights","cost":1,"closesAt":4},{"from":"lights","to":"cache","cost":3,"closesAt":4},{"from":"arch","to":"cache","cost":4,"closesAt":8}]},
        bypassSkill: 'nature',
        bypassDc: 27,
        failureHint: "The drift-light shortcut closes too early for the return journey. Look for an open route through the wreck.",
        setsFlagOnSolve: 's6_echo_vault_opened',
        lootReward: {
          name: 'Azlanti Coral Sounding-Lens & Pearl Cache (40 gp)',
          gpValue: 40,
          description: 'An iridescent lens carved by First Age navigators alongside a pouch of saltwater pearls.',
        },
        solveNarration: "You retrieve the sounding-lens and pearls and return to the dry ledge before the surge seals the passage.",
        failNarration: 'The secret remains closed. The mission can continue.',
      },
      nextNodeId: 'node-s6-cartographer-parley',
      nextLabel: 'Climb to the Dry Limestone Ledge & Meet Corin Vance',
    },

    // 5. CRISP 2-ROUND RESCUE INFLUENCE WITH HYDROGRAPHER CORIN VANCE
    'node-s6-cartographer-parley': {
      id: 'node-s6-cartographer-parley',
      type: 'influence',
      title: 'High-Water Parley on the Dry Ledge',
      location: 'Otari Reef · Sea-Cave Sanctuary Ledge',
      backdropUrl: otariReefMap,
      narration:
        'Perched fifteen feet above the rising surf, weathered Pathfinder Hydrographer Corin Vance clutches an iron-bound waterproof chart-tube while two bruised sailors stare nervously at the booming cave arch. Across TWO urgent rounds before the tide peaks, earn Corin’s trust to coordinate extraction and entrust his Aroden’s Arch soundings!',
      totalRounds: 2,
      npcs: [
        {
          id: 'inf-s6-corin-vance',
          name: 'Hydrographer Corin Vance',
          role: 'Pathfinder Society Coastal Surveyor',
          appearance: 'A salt-streaked cartographer in a torn oiled-canvas greatcoat clutching a brass sextant and sealed leather folio.',
          portraitUrl: NPC_GENERATED_PORTRAITS.shipwreckCartographer,
          perceptionDC: 22,
          willDC: 21,
          discoverySkills: [
            {
              skill: 'religion',
              dc: 20,
              reveals: 'Corin lost a shipmate to a bad tide years ago and swears by Gozreh’s calm-water prayers before trusting any rescue.',
            },
            {
              skill: 'nature',
              dc: 20,
              reveals: 'He knows an apex reef predator rides the spring high tide into this cave and fears panicked noise will draw it early.',
            },
            {
              skill: 'occultism',
              dc: 21,
              reveals: 'His brass sextant has been vibrating in sympathy with a submerged beacon beneath Aroden’s Arch.',
            },
            {
              skill: 'society',
              dc: 20,
              reveals: 'His folio bears the Pathfinder Hydrographic Guild seal—he prizes careful chroniclers who safeguard charts as fiercely as lives.',
            },
          ],
          influenceSkills: [
            { skill: 'diplomacy', dc: 20, note: 'Reassure Corin calmly that Calisro’s cutter stands ready to haul every sailor and chart clear.' },
            { skill: 'performance', dc: 21, note: 'Lead a calm, rhythmic sailor’s cadence that steadies his rattled crew.' },
            { skill: 'religion', dc: 20, note: 'Offer a genuine Gozren or Open Road sea-oath promising neither sailor nor chart gets left behind.' },
            { skill: 'nature', dc: 20, note: 'Calculate the exact remaining slack-tide minutes to prove your extraction route is sound.' },
            { skill: 'intimidation', dc: 22, note: 'Cut through panic with crisp deck-officer command: gear up, hold flares, move on your count.' },
            { skill: 'deception', dc: 21, note: 'Downplay the marsh hazards outside to keep the wounded crew moving swiftly.' },
          ],
          biases: ['Respects calm maritime competence, respect for sea-omens, and protecting his crew over bragging.'],
          weaknesses: ['Refuses to let his Aroden’s Arch soundings sink after two years of dangerous coastal surveys.'],
          resistances: ['Ignores impatient orders that treat his injured lookout as expendable.'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Rescue Flares & Coordinated Extraction',
              rewardDescription:
                'Corin hands you his signal flare-rack and positions his crew to blind any predator surging through the arch (+2 Initiative in the climax)!',
              setsFlag: 's6_corin_trusted',
            },
            {
              points: 4,
              rewardTitle: 'Inner Sea Hydrographic Charts & Loyal Crew',
              rewardDescription:
                'Corin entrusts you with the sealed Aroden’s Arch soundings AND pledges his seasoned survey crew to sail with your squad for Act II!',
              setsFlag: 's6_hydrographic_charts_saved',
              noticesSeedId: 'seed-s6-aroden-tide-window',
            },
          ],
        },
      ],
      nextNodeId: 'node-s6-sea-devil-claim',
    },

    // 6. SEA-DEVIL SALVAGE CLAIMANTS (Moderate Combat · 80 XP)
    'node-s6-sea-devil-claim': {
      id: 'node-s6-sea-devil-claim',
      type: 'combat',
      title: 'Sea-Devil Salvage Claimants',
      location: 'Otari Reef · Tide-Locked Sea Cave',
      encounter: S6_SEA_DEVIL_CLAIM_ENCOUNTER,
      victoryFlag: 's6_sedacthy_repelled',
      victoryNarration:
        'The sedacthy speaker’s war-shriek dies in the foaming channel as the broken raiding pack retreats into the deep kelp beds—yet their spilled blood and battle-cries have woken something far larger outside the sea-arch! The cavern floor trembles as the spring high tide roars inward!',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s6-apex-predator',
    },

    // 7. CLIMAX COMBAT: HIGH TIDE APEX BRINE REEF PREDATOR (Severe Solo Boss · 120 XP)
    'node-s6-apex-predator': {
      id: 'node-s6-apex-predator',
      type: 'combat',
      title: 'High Tide: Apex Brine Reef Predator',
      location: 'Otari Reef · Flooded Sea-Cave Mouth',
      encounter: S6_APEX_PREDATOR_ENCOUNTER,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: 'Spring high tide is roaring into the cave — at most 20 minutes (2 short rests) to patch wounds and refocus before Old Saltjaw surges through!',
      victoryFlag: 's6_krooth_defeated',
      victoryNarration:
        'With a thunderous splash that sends bioluminescent spray arching to the cavern ceiling, Old Saltjaw the apex reef krooth rolls defeated into the ebb current! Cheers ring from the dry limestone ledge as Corin Vance lowers his waterproof chart-case down the rigged rescue line!',
      noticesSeedOnVictoryId: 'seed-s6-aroden-tide-window',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s6-chart-extraction',
    },

    // 8. RESOLUTION CONVERSATION & CREW CHARTER CHOICE
    'node-s6-chart-extraction': {
      id: 'node-s6-chart-extraction',
      type: 'conversation',
      title: 'Soundings of Aroden’s Arch',
      location: 'Otari Coast · Deck of the Rescued Survey Longboat',
      backdropUrl: otariReefMap,
      npcId: 'npc-shipwreck-cartographer',
      introNarration:
        'Red rescue flares hiss overhead as Calisro Benarry’s longboat hauls your squad, Corin Vance, and his bruised crew clear of the booming reefs. Safe beneath dry awning on the Wave-Chaser, Corin breaks the wax on his waterproof chart-cylinder.',
      startTurnId: 'turn-s6-extract-open',
      returnNodeId: 'node-s6-downtime',
      nextNodeId: 'node-s6-downtime',
      turns: {
        'turn-s6-extract-open': {
          id: 'turn-s6-extract-open',
          speakerName: 'Hydrographer Corin Vance',
          speakerRole: 'Pathfinder Society Coastal Surveyor',
          text:
            '“You pulled my crew off a flooding ledge, beat back sedacthy raiders, and dropped Old Saltjaw himself! Look here—my depth soundings of the Sunken Beacon beneath Aroden’s Arch. Every spring tide opens a forty-minute slack-water corridor straight into the First Age relay vault… though my wrecked rudder tells me coral-encrusted clockworks still patrol the stairs. How do you want my survey crew deployed for the Aroden’s Arch dive?”',
          options: [
            {
              id: 'opt-s6-crew-helm',
              label: '“Take the helm of our dive-boat, Corin—keep us centered on the slack-tide channel while we descend!”',
              tone: 'Bold',
              setsFlag: 's6_hydrographic_charts_saved',
              noticesSeedId: 'seed-s6-aroden-tide-window',
              concludesConversation: true,
              choice: {
                id: 's6_corin_role',
                value: 'dive_helmsman',
                scope: 'party',
                summary: 'Chartered Hydrographer Corin Vance and his survey crew to hold station directly above Aroden’s Arch during Session 7.',
                traits: ['bold', 'trusting'],
                dmHook: 'Corin’s crew provides rapid extraction and live tide-callouts during Session 7 (Aroden’s Arch).',
              },
              outcomes: {
                success:
                  'Corin grins ear to ear and salutes with his brass sextant. “Consider us your permanent Act II crew! We’ll hold the Arch channel steady to the last second!”',
              },
            },
            {
              id: 'opt-s6-crew-charts',
              label: '“Deliver the soundings straight to Otari and Diobel first so the Lodge has backup copies if the vault floods.”',
              tone: 'Prudent',
              setsFlag: 's6_hydrographic_charts_saved',
              noticesSeedId: 'seed-s6-aroden-tide-window',
              concludesConversation: true,
              choice: {
                id: 's6_corin_role',
                value: 'secure_copies',
                scope: 'party',
                summary: 'Directed Corin Vance to copy and lodge his Inner Sea hydrographic charts in Diobel before diving Aroden’s Arch.',
                traits: ['prudent', 'methodical'],
                dmHook: 'Ensures full Pathfinder Society naval charts remain preserved and unlocks extra waterproof dive supplies in Session 7.',
              },
              outcomes: {
                success:
                  'Corin taps the iron tube approvingly. “Spoken like true chroniclers. I’ll have clean ink copies sealed in Diobel and meet you at the Arch with spare dive-gear!”',
              },
            },
          ],
        },
      },
    },

    // 9. DOWNTIME ON OTARI PIER
    'node-s6-downtime': {
      id: 'node-s6-downtime',
      type: 'downtime',
      title: 'Otari Pier Leave: Salt-Spray & Soundings',
      location: 'Otari Harbor · Fisherman’s Pier & Boathouse',
      backdropUrl: fogfenMarshMap,
      narration:
        'Five quiet days of coastal refit unfold along Otari’s timber piers while carpenters patch the survey longboat and Corin Vance inks final depth-lines onto your Aroden’s Arch charts. Share a quiet hour on the harbor wall before preparing for the dive.',
      nextNodeId: 'node-s6-debrief',
      nextLabel: 'Conclude Side Story & Claim Coastal Salvage Chronicle',
      vignettes: [
        {
          id: 'vig-s6-corin',
          title: 'Inking the Arch’s Depth-Lines',
          npcId: 'npc-shipwreck-cartographer',
          npcName: 'Hydrographer Corin Vance',
          npcRole: 'Pathfinder Society Coastal Surveyor',
          location: 'Otari Boathouse Loft',
          setup:
            'Corin Vance dips a brass ruling-pen into waterproof squid ink, carefully shading the jagged blue shoals around the sunken ruins of Aroden’s Arch.',
          prompt:
            '“One small favor before we lock the chart-case—every ship’s map deserves a name for the reef we survived. What should I ink beside Fogfen’s sea cave in the official Society atlas?”',
          responses: [
            {
              id: 'dt-s6-corin-saltjaw',
              label: '“Saltjaw’s Arch—so the next crew brings sharp steel and dry boots.”',
              tone: 'Practical',
              reply:
                'Corin chuckles and scribes neat copperplate letters beside the cave mark. “Saltjaw’s Arch it is—every sailor on Kortos will thank you!”',
              choice: {
                id: 's6_dt_corin',
                value: 'named_saltjaws_arch',
                scope: 'character',
                summary: '{pc} christened the Otari sea cave "Saltjaw’s Arch" on the official Pathfinder Society Inner Sea atlas.',
                traits: ['practical'],
              },
            },
            {
              id: 'dt-s6-corin-needle',
              label: '“Tide-Needle Shelter—to honor the crew who held fast until rescue came.”',
              tone: 'Warm',
              reply:
                'Corin pauses, genuinely moved, and flourishes the name in gilt ink. “My lookout’s going to brag about that in every tavern from Otari to Absalom.”',
              choice: {
                id: 's6_dt_corin',
                value: 'named_tideneedle_shelter',
                scope: 'character',
                summary: '{pc} named the Otari sea cave "Tide-Needle Shelter" in honor of Corin Vance’s rescued survey crew.',
                traits: ['warm'],
              },
            },
          ],
        },
        {
          id: 'vig-s6-calisro',
          title: 'Checking the Dive-Bells for Aroden’s Arch',
          npcId: 'npc-calisro',
          npcName: 'Venture-Captain Calisro Benarry',
          npcRole: 'Horizon Hunters Faction Leader',
          location: 'Otari Breakwater',
          setup:
            'Calisro Benarry inspects coils of weighted sounding-line and waxed breath-bladders stacked neatly beside the Wave-Chaser’s gangplank.',
          prompt:
            '“With Corin’s soundings in hand and a loyal crew behind us, we finally have our window into the Sunken Beacon of Aroden’s Arch. Ready to see what First Age clockworks are still ticking down in the dark?”',
          responses: [
            {
              id: 'dt-s6-calisro-ready',
              label: '“We’ve handled salt-marshes, sea-devils, and a reef krooth—bring on Aroden’s Arch!”',
              tone: 'Eager',
              reply:
                'Calisro grins fiercely. “That’s the tide-spirit! Rest up for five days—then we dive straight into First Age history!”',
              choice: {
                id: 's6_dt_calisro',
                value: 'eager_for_aroden',
                scope: 'character',
                summary: '{pc} declared readiness to dive the Sunken Beacon of Aroden’s Arch with Calisro Benarry.',
                traits: ['bold'],
              },
            },
          ],
        },
      ],
    },

    // 10. DEBRIEF (HALF-LEVEL SIDE STORY — 500 XP!)
    'node-s6-debrief': {
      id: 'node-s6-debrief',
      type: 'debrief',
      title: 'Session 6 Complete: The Cartographer’s Reef',
      location: 'Otari Harbor · Kortos Coastal Anchor',
      baseSummary:
        'Hydrographer Corin Vance and his battered survey crew stand safely ashore in Otari, the sedacthy raiders have been driven back into the deep reefs, and the apex brine predator Old Saltjaw no longer terrorizes the tide-locked cavern. Most vital of all, your squad now holds the waterproofed Inner Sea hydrographic charts revealing the exact slack-tide window into the Sunken Beacon of Aroden’s Arch.',
      xpAward: 500,
      goldAwardPerPc: 80,
      reputationAward: 2,
      factionAffected: 'Horizon Hunters',
      nextArcTeaser:
        'With 500 XP earned toward Level 7, a loyal Pathfinder ship crew, and Corin Vance’s hydrographic soundings secured, prepare for Session 7: The Sunken Beacon of Aroden’s Arch!',
    },
  },
};
