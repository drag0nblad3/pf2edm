import type {
  AdventurePathEncounterSpec,
  AdventurePathHazardSpec,
  AdventurePathLootSpec,
} from '../../../lib/campaigns/apFramework/types';
import type { GridTile } from '../../../types/pf2e';

export interface AshesMapSpec {
  readonly id: string;
  readonly label: string;
  readonly url: string;
  readonly gridWidth: number;
  readonly gridHeight: number;
  readonly pxPerSquare: number;
  readonly act: 1 | 2 | 3 | 5 | 7;
  readonly summary: string;
}

// Starts with the path the app is served from: GitHub Pages serves it under /pf2edm/, not at the site root.
const MAP_BASE = `${(typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/'}assets/aistudio/`;
const mapUrl = (file: string): string => `${MAP_BASE}${file}`;

/**
 * Bundled top-down gridless WEBP battlemaps for Ashes of the Whispering Tyrant.
 * Every asset lives under /public/assets/aistudio/ and is calibrated at exactly 140 px/sq.
 */
export const ASHES_MAPS = {
  gateCourtyard: {
    id: 'ashes-map-gate-courtyard',
    label: 'Lantern Watch Outer Gate Courtyard',
    url: mapUrl('ashes-map-gate-courtyard_800499cb.webp'),
    gridWidth: 16,
    gridHeight: 12,
    pxPerSquare: 140,
    act: 1,
    summary:
      'Fortified stone chapel gatehouse courtyard at dusk with southern salt-line trench, twin blazing iron braziers, supply crates, and low parapet cover.',
  },
  milestoneCrossroads: {
    id: 'ashes-map-milestone-crossroads',
    label: 'Tamrivena Milestone Crossroads',
    url: mapUrl('ashes-map-milestone-crossroads_295c291e.webp'),
    gridWidth: 20,
    gridHeight: 14,
    pxPerSquare: 140,
    act: 1,
    summary:
      'Fog-bound cobblestone crossroads with an overturned Pharasmin salt-wagon center-west, candlelit milestone shrine center-east, mud ruts, and dense pine borders.',
  },
  sallowfieldCrypt: {
    id: 'ashes-map-sallowfield-crypt',
    label: 'Sallowfield Parish Charnel Crypt',
    url: mapUrl('ashes-map-sallowfield-crypt_d0a54d36.webp'),
    gridWidth: 18,
    gridHeight: 14,
    pxPerSquare: 140,
    act: 1,
    summary:
      'Subterranean gothic parish crypt with wide descending west steps, eight bone-alcove pillars, cracked sarcophagi, and a defiled Pharasmin consecration dais on the east wall.',
  },
  shudderwoodClearing: {
    id: 'ashes-map-shudderwood-clearing',
    label: 'Shudderwood Mist-Pine Clearing',
    url: mapUrl('ashes-map-shudderwood-clearing_878eb709.webp'),
    gridWidth: 22,
    gridHeight: 16,
    pxPerSquare: 140,
    act: 1,
    summary:
      'Moonlit pine glade with a wrecked Lastwall banner-wagon at center, mossy fallen logs, Whispering Way bone-totem stakes, and a shallow rocky brook down the eastern edge.',
  },
  abbeyChancel: {
    id: 'ashes-map-abbey-chancel',
    label: 'Sallowfield Abbey Reliquary Chancel',
    url: mapUrl('ashes-map-abbey-chancel_0bcfa78b.webp'),
    gridWidth: 18,
    gridHeight: 18,
    pxPerSquare: 140,
    act: 1,
    summary:
      'Gothic stone nave rising into a reliquary chancel framed by six fluted columns, shattered pews, and a pulsing green necrotic alabaster conduit altar at north-center.',
  },
  lepidstadtAuction: {
    id: 'ashes-map-lepidstadt-auction',
    label: 'Lepidstadt Palatine Reliquary Auction Vault (Session 5)',
    url: mapUrl('ashes-map-lepidstadt-auction.webp'),
    gridWidth: 18,
    gridHeight: 14,
    pxPerSquare: 140,
    act: 2,
    summary:
      'Candlelit Palatine auction vault with dark oak gallery benches, four fluted pillars, a silver-framed north mirror alcove, northeast cellar steps, and an eastern velvet-draped reliquary plinth.',
  },
  silverGlassFoundry: {
    id: 'ashes-map-silver-glass-foundry',
    label: 'Caliphas Silver-Glass Foundry (Session 6)',
    url: mapUrl('ashes-map-silver-glass-foundry.webp'),
    gridWidth: 18,
    gridHeight: 14,
    pxPerSquare: 140,
    act: 2,
    summary:
      'Abandoned soot-blackened lantern foundry with smoldering north and south annealing kilns, four heavy brick pillars, central shattered silver-glass shard scatter, and east lens cooling racks.',
  },
  evelinaSalon: {
    id: 'ashes-map-evelina-salon',
    label: 'House Evelina Velvet Banquet Salon (Session 7)',
    url: mapUrl('ashes-map-evelina-salon.webp'),
    gridWidth: 18,
    gridHeight: 14,
    pxPerSquare: 140,
    act: 2,
    summary:
      'Checkered marble Caliphas banquet salon with tall crimson-curtained western dawnlight windows, a grand walnut banquet table, and a raised northern obsidian throne dais.',
  },
  carrionHillOssuary: {
    id: 'ashes-map-carrion-hill-ossuary',
    label: 'Carrion Hill Flesh-Grafting Ossuary (Session 8)',
    url: mapUrl('ashes-map-carrion-hill-ossuary.webp'),
    gridWidth: 18,
    gridHeight: 14,
    pxPerSquare: 140,
    act: 2,
    summary:
      'Subterranean bone-lined ossuary with chained stone pillars, glowing emerald alchemical preservation vats, surgical iron tables, northern prisoner cages, and a stepped eastern Pharasmin spiral consecration hearth.',
  },
  ashMarkRoadAbbey: {
    id: 'ashes-map-ashmark-road-abbey',
    label: 'Eastern Gravelands Ash-Mark Roadside Abbey (Session 9)',
    url: mapUrl('ashes-map-ashmark-road-abbey.webp'),
    gridWidth: 20,
    gridHeight: 15,
    pxPerSquare: 140,
    act: 3,
    summary:
      'Ash-drifted cobblestone crusader road lined with weathered border cairns and smoldering southern craters leading into the ruined roofless way-abbey and its inverted Lastwall cenotaph.',
  },
  brokenBridgeVigil: {
    id: 'ashes-map-broken-bridge-vigil',
    label: 'Broken Crusader Bridge to Vigil (Act III Flagship)',
    url: mapUrl('ashes-map-broken-bridge-vigil_01c11eca.webp'),
    gridWidth: 26,
    gridHeight: 14,
    pxPerSquare: 140,
    act: 3,
    summary:
      'Shattered stone crusader bridge spanning a mist-filled gorge with scorched Lastwall barricades and burning ember craters where Sir Malrik guards the central span.',
  },
  encarthanFlotilla: {
    id: 'ashes-map-encarthan-flotilla',
    label: 'Lake Encarthan Grappled War-Galleys (Act V Flagship)',
    url: mapUrl('ashes-map-encarthan-flotilla_fd7957f5.webp'),
    gridWidth: 24,
    gridHeight: 16,
    pxPerSquare: 140,
    act: 5,
    summary:
      'Twin war-galleys locked together with grappling hooks and boarding planks on dark foggy Lake Encarthan.',
  },
  gallowspireCrucible: {
    id: 'ashes-map-gallowspire-crucible',
    label: 'Gallowspire Sub-Sanctum Resonance Crucible (Act VII Finale)',
    url: mapUrl('ashes-map-gallowspire-crucible_310c40b5.webp'),
    gridWidth: 24,
    gridHeight: 24,
    pxPerSquare: 140,
    act: 7,
    summary:
      'Circular subterranean obsidian crucible with six reliquary conduit pillars and a blazing necrotic-green central well for the Level 20 finale.',
  },
} as const satisfies Record<string, AshesMapSpec>;

export function tileRect(
  x: number,
  y: number,
  w: number,
  h: number,
  props: Omit<GridTile, 'x' | 'y'>,
): GridTile[] {
  const out: GridTile[] = [];
  for (let dx = 0; dx < w; dx++) {
    for (let dy = 0; dy < h; dy++) {
      out.push({ x: x + dx, y: y + dy, ...props });
    }
  }
  return out;
}

/**
 * All 5 playable Session 0 and Act I encounters for Ashes of the Whispering Tyrant.
 * Every creature binds to a pinned ORC Foundry compendiumId with gothic narrative retheming.
 */
export const ASHES_ACT1_ENCOUNTER_MAP = {
  gateSkirmish: {
    id: 'ashes-enc-s0-gate-skirmish',
    title: 'Breach at the Salt-Line',
    subtitle: 'Session 0 · Practice Skirmish · Trivial Threat (Level 1)',
    description:
      'A lone Risen Watchman Cadaver stumbles out of the Gravelands fog and claws across the southern salt-line trench beneath Lantern Watch’s braziers. Use Stride, flanking, Strike or Spell, and post-combat Treat Wounds to learn the tactical board.',
    intendedPartyLevel: 1,
    expectedSeverity: 'Trivial',
    gridWidth: ASHES_MAPS.gateCourtyard.gridWidth,
    gridHeight: ASHES_MAPS.gateCourtyard.gridHeight,
    backgroundMapUrl: ASHES_MAPS.gateCourtyard.url,
    ambientLight: 'dim',
    lightSources: [
      { id: 'ls-s0-brazier-w', x: 6, y: 9, brightRadiusFt: 20, dimRadiusFt: 40, label: 'West gate iron brazier' },
      { id: 'ls-s0-brazier-e', x: 9, y: 9, brightRadiusFt: 20, dimRadiusFt: 40, label: 'East gate iron brazier' },
      { id: 'ls-s0-chapel-w', x: 6, y: 1, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Chapel lantern' },
      { id: 'ls-s0-chapel-e', x: 9, y: 1, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Chapel lantern' },
    ],
    terrainTiles: [
      ...tileRect(4, 0, 8, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Lantern Watch chapel facade' }),
      ...tileRect(6, 2, 4, 1, { terrain: 'open', floorMaterial: 'stone', elevationFt: 2.5, label: 'Chapel entrance steps' }),
      ...tileRect(0, 0, 2, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'West rampart wall' }),
      ...tileRect(14, 0, 2, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'East rampart wall' }),
      ...tileRect(4, 5, 3, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'Low west stone parapet & crates' }),
      ...tileRect(9, 5, 3, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'Low east stone parapet & barrels' }),
      ...tileRect(3, 7, 3, 1, { terrain: 'cover', floorMaterial: 'wood', objectKind: 'crate', label: 'Stacked ration crates' }),
      ...tileRect(10, 7, 3, 1, { terrain: 'cover', floorMaterial: 'wood', objectKind: 'crate', label: 'Stacked ration crates' }),
      ...tileRect(6, 10, 4, 1, { terrain: 'difficult', floorMaterial: 'earth', label: 'Consecrated salt-line trench' }),
    ],
    pcSpawns: [
      { x: 6, y: 4 },
      { x: 7, y: 4 },
      { x: 8, y: 4 },
      { x: 9, y: 4 },
    ],
    creatures: [
      {
        id: 'ashes-s0-watchman-1',
        compendiumId: 'pathfinder-monster-core:trchDxbDR2TiPMxT',
        name: 'Risen Watchman Cadaver',
        spawnX: 7,
        spawnY: 10,
        tokenColor: '#64748b',
      },
    ],
    lootDrops: [
      {
        id: 'loot-s0-holy-water',
        name: 'Holy Water',
        gpValue: 3,
        equipmentSourceId: 'equipment:z9T4c1hXwOotsMCp',
        description: 'A consecrated Pharasmin glass flask issued by Warden-Confessor Mirela after the gate drill.',
      },
    ],
  },

  crossroadsAmbush: {
    id: 'ashes-enc-s1-crossroads-ambush',
    title: 'Ambush at the Milestone Shrine',
    subtitle: 'Session 1 · Tamrivena Supply Road · Moderate Threat (Level 2)',
    description:
      'Mist curls across the Tamrivena cobblestone crossroads where a Pharasmin salt-wagon lies overturned. Ash-choked undead shamble out of the roadside ditches while a bone-clawed Ossuary Prowler flanks behind the bone-nailed milestone shrine.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.milestoneCrossroads.gridWidth,
    gridHeight: ASHES_MAPS.milestoneCrossroads.gridHeight,
    backgroundMapUrl: ASHES_MAPS.milestoneCrossroads.url,
    ambientLight: 'dim',
    naturalRegion: 'forest',
    lightSources: [
      { id: 'ls-s1-shrine-candles', x: 12, y: 4, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Milestone shrine vigil candles' },
    ],
    terrainTiles: [
      ...tileRect(0, 0, 3, 3, { terrain: 'wall', blocksLight: true, label: 'Dense pine thicket' }),
      ...tileRect(17, 0, 3, 3, { terrain: 'wall', blocksLight: true, label: 'Dense pine thicket' }),
      ...tileRect(0, 11, 3, 3, { terrain: 'wall', blocksLight: true, label: 'Dense pine thicket' }),
      ...tileRect(17, 11, 3, 3, { terrain: 'wall', blocksLight: true, label: 'Dense pine thicket' }),
      ...tileRect(4, 4, 4, 2, { terrain: 'cover', floorMaterial: 'wood', label: 'Overturned Pharasmin salt-wagon' }),
      ...tileRect(4, 6, 3, 1, { terrain: 'difficult', movementTerrainCause: 'rubble', label: 'Spilled salt sacks & splinters' }),
      ...tileRect(12, 3, 2, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Pharasmin milestone shrine' }),
      ...tileRect(5, 9, 4, 3, { terrain: 'difficult', movementTerrainCause: 'mud', label: 'Waterlogged wagon ruts' }),
      ...tileRect(11, 9, 4, 3, { terrain: 'difficult', movementTerrainCause: 'mud', label: 'Waterlogged wagon ruts' }),
    ],
    pcSpawns: [
      { x: 9, y: 11 },
      { x: 10, y: 11 },
      { x: 9, y: 12 },
      { x: 10, y: 12 },
    ],
    creatures: [
      {
        id: 'ashes-s1-prowler-1',
        compendiumId: 'pathfinder-monster-core:iLkQt8A99nQWUI8k',
        name: 'Ossuary Prowler',
        spawnX: 14,
        spawnY: 4,
        startsAmbush: true,
        tokenColor: '#7c3aed',
      },
      {
        id: 'ashes-s1-barrow-hound-1',
        compendiumId: 'pathfinder-monster-core-2:MTEuAbMboUe33rw1',
        name: 'Barrow-Hound Skeleton',
        spawnX: 5,
        spawnY: 3,
        tokenColor: '#94a3b8',
      },
      {
        id: 'ashes-s1-shambler-1',
        compendiumId: 'pathfinder-monster-core:Xo4IGzw28hivgMmM',
        name: 'Ash-Choked Refugee Shambler',
        spawnX: 7,
        spawnY: 6,
        tokenColor: '#6b7280',
      },
      {
        id: 'ashes-s1-shambler-2',
        compendiumId: 'pathfinder-monster-core:Xo4IGzw28hivgMmM',
        name: 'Ash-Choked Refugee Shambler',
        spawnX: 11,
        spawnY: 6,
        tokenColor: '#6b7280',
      },
    ],
    objectives: [
      {
        id: 'obj-s1-save-salt-barrels',
        title: 'Secure the Consecrated Salt Casks',
        description:
          'Right the intact Pharasmin salt barrels beside the overturned wagon before the undead spoil them (Athletics, Crafting, or Religion DC 16).',
        kind: 'interact_check',
        x: 6,
        y: 6,
        rangeFt: 10,
        skills: ['athletics', 'crafting', 'religion'],
        dc: 16,
        actions: 1,
        requiredSuccesses: 2,
        tacticalReward: 'pc_blessed',
        setsFlagOnComplete: 'ashes_salt_convoy_saved',
        completionText:
          'You heave the unbroken Pharasmin salt casks upright and scatter a clean ward-arc; Lantern Watch’s supply train is saved and Ash-Line Pressure drops!',
      },
    ],
    lootDrops: [
      {
        id: 'loot-s1-ghost-charge',
        name: 'Ghost Charge (Lesser)',
        gpValue: 3,
        equipmentSourceId: 'equipment:LNd5u19GqC51ngby',
        description: 'Salvaged from the Pharasmin courier’s oilcloth saddlebag.',
      },
      {
        id: 'loot-s1-healing-potion',
        name: 'Healing Potion (Minor)',
        gpValue: 4,
        equipmentSourceId: 'equipment:2RuepCemJhrpKKao',
        description: 'An unbroken red-glass vial wedged under the wagon seat.',
      },
    ],
  },

  sallowfieldCrypt: {
    id: 'ashes-enc-s2-sallowfield-crypt',
    title: 'The Desecrated Charnel Steps',
    subtitle: 'Session 2 · Sallowfield Parish Crypt · Moderate Threat (Level 2)',
    description:
      'Descending beneath Sallowfield’s silent chapel, you find the Pharasmin hourglass seal defiled in dark ichor. A Fallen Ozem Vanguard in battered Lastwall mail commands two rattling Barrow-Hound Skeletons between the bone-alcove pillars.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.sallowfieldCrypt.gridWidth,
    gridHeight: ASHES_MAPS.sallowfieldCrypt.gridHeight,
    backgroundMapUrl: ASHES_MAPS.sallowfieldCrypt.url,
    ambientLight: 'dim',
    lightSources: [
      { id: 'ls-s2-dais-n', x: 12, y: 5, brightRadiusFt: 15, dimRadiusFt: 30, label: 'North dais iron brazier' },
      { id: 'ls-s2-dais-s', x: 12, y: 9, brightRadiusFt: 15, dimRadiusFt: 30, label: 'South dais iron brazier' },
      { id: 'ls-s2-step-n', x: 2, y: 4, brightRadiusFt: 10, dimRadiusFt: 20, label: 'Stairwell wall sconce' },
      { id: 'ls-s2-step-s', x: 2, y: 9, brightRadiusFt: 10, dimRadiusFt: 20, label: 'Stairwell wall sconce' },
    ],
    terrainTiles: [
      ...tileRect(0, 0, 18, 1, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'North crypt wall' }),
      ...tileRect(0, 13, 18, 1, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'South crypt wall' }),
      ...tileRect(17, 1, 1, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'East crypt wall' }),
      ...tileRect(0, 1, 2, 4, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Northwest crypt wall' }),
      ...tileRect(0, 9, 2, 4, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Southwest crypt wall' }),
      ...tileRect(0, 5, 2, 4, { terrain: 'open', floorMaterial: 'stone', elevationFt: 2.5, label: 'Descending crypt stairs' }),
      // Eight fluted bone-alcove columns matching the painted pillars
      { x: 4, y: 4, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Bone-alcove pillar' },
      { x: 6, y: 4, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Bone-alcove pillar' },
      { x: 9, y: 4, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Bone-alcove pillar' },
      { x: 11, y: 4, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Bone-alcove pillar' },
      { x: 4, y: 9, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Bone-alcove pillar' },
      { x: 6, y: 9, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Bone-alcove pillar' },
      { x: 9, y: 9, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Bone-alcove pillar' },
      { x: 11, y: 9, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Bone-alcove pillar' },
      // Cracked stone sarcophagi for tactical cover
      { x: 8, y: 2, terrain: 'cover', floorMaterial: 'stone', label: 'Toppled sarcophagus lid' },
      { x: 6, y: 10, terrain: 'cover', floorMaterial: 'stone', label: 'Open stone sarcophagus' },
      { x: 4, y: 11, terrain: 'cover', floorMaterial: 'stone', label: 'Cracked sarcophagus' },
      { x: 9, y: 11, terrain: 'cover', floorMaterial: 'stone', label: 'Cracked sarcophagus' },
      ...tileRect(13, 4, 4, 6, { terrain: 'open', floorMaterial: 'stone', elevationFt: 2.5, label: 'East Pharasmin consecration dais' }),
    ],
    pcSpawns: [
      { x: 2, y: 6 },
      { x: 2, y: 7 },
      { x: 3, y: 6 },
      { x: 3, y: 7 },
    ],
    creatures: [
      {
        id: 'ashes-s2-vanguard-1',
        compendiumId: 'pathfinder-monster-core:FH58AcRBZIfrHKvv',
        name: 'Fallen Ozem Vanguard',
        spawnX: 13,
        spawnY: 6,
        tokenColor: '#334155',
      },
      {
        id: 'ashes-s2-hound-1',
        compendiumId: 'pathfinder-monster-core-2:MTEuAbMboUe33rw1',
        name: 'Barrow-Hound Skeleton',
        spawnX: 9,
        spawnY: 5,
        tokenColor: '#94a3b8',
      },
      {
        id: 'ashes-s2-hound-2',
        compendiumId: 'pathfinder-monster-core-2:MTEuAbMboUe33rw1',
        name: 'Barrow-Hound Skeleton',
        spawnX: 9,
        spawnY: 8,
        tokenColor: '#94a3b8',
      },
    ],
    objectives: [
      {
        id: 'obj-s2-consecrate-circle',
        title: 'Purify the Pharasmin Hourglass Seal',
        description:
          'Wipe away the Whispering Way ash-sigils on the east dais and re-light the spiral consecration ring (Religion or Occultism DC 16).',
        kind: 'interact_check',
        x: 15,
        y: 6,
        rangeFt: 10,
        skills: ['religion', 'occultism'],
        dc: 16,
        actions: 1,
        requiredSuccesses: 2,
        tacticalReward: 'strip_enemy_resistance',
        setsFlagOnComplete: 'ashes_consecration_site_1',
        completionText:
          'Clear silver light flares across the hourglass glyphs! The crypt’s unholy resonance shatters, stripping undead defenses and consecrating Reliquary Site 1.',
      },
    ],
    lootDrops: [
      {
        id: 'loot-s2-silver-salve',
        name: 'Silver Salve',
        gpValue: 6,
        equipmentSourceId: 'equipment:8fbsKEEbZ0CfBMIr',
        description: 'Tarnished Pharasmin silver-paste vial tucked inside the parish reliquary niche.',
      },
      {
        id: 'loot-s2-weapon-potency',
        name: 'Weapon Potency (+1)',
        gpValue: 35,
        equipmentSourceId: 'equipment:DKWuJb2rSgiotOG7',
        description: 'An intact Lastwall +1 potency runestone recovered from the Fallen Vanguard’s hilt.',
      },
    ],
  },

  shudderwoodClearing: {
    id: 'ashes-enc-s3-shudderwood-clearing',
    title: 'Trappers in the Mist-Pines',
    subtitle: 'Session 3 · Shudderwood Clearing · Severe Threat (Low if Truce Brokered) (Level 3)',
    description:
      'Around a shattered Lastwall banner-wagon, Whispering Way Bone-Scriveners and a chittering Soul-Tithing Whisper-Mote have planted bone-totem snares beside a rocky forest brook. Unless you brokered a truce with the Shudderwood pack beforehand, a Silver-Scarred Hunter leaps from the fallen timber into the fray.',
    intendedPartyLevel: 3,
    expectedSeverity: 'Severe',
    gridWidth: ASHES_MAPS.shudderwoodClearing.gridWidth,
    gridHeight: ASHES_MAPS.shudderwoodClearing.gridHeight,
    backgroundMapUrl: ASHES_MAPS.shudderwoodClearing.url,
    ambientLight: 'dim',
    naturalRegion: 'forest',
    terrainTiles: [
      ...tileRect(0, 0, 3, 3, { terrain: 'wall', blocksLight: true, label: 'Ancient Shudderwood pines' }),
      ...tileRect(19, 0, 3, 3, { terrain: 'wall', blocksLight: true, label: 'Ancient Shudderwood pines' }),
      ...tileRect(0, 13, 3, 3, { terrain: 'wall', blocksLight: true, label: 'Ancient Shudderwood pines' }),
      ...tileRect(19, 13, 3, 3, { terrain: 'wall', blocksLight: true, label: 'Ancient Shudderwood pines' }),
      ...tileRect(8, 6, 5, 3, { terrain: 'cover', floorMaterial: 'wood', label: 'Wrecked Lastwall banner-wagon' }),
      ...tileRect(6, 4, 4, 2, { terrain: 'difficult', movementTerrainCause: 'underbrush', label: 'Fallen mossy pine log' }),
      ...tileRect(4, 9, 2, 3, { terrain: 'difficult', movementTerrainCause: 'underbrush', label: 'Fallen mossy pine log' }),
      ...tileRect(9, 12, 4, 2, { terrain: 'difficult', movementTerrainCause: 'underbrush', label: 'Fallen mossy pine log' }),
      ...tileRect(15, 0, 4, 16, { terrain: 'water', shallowWater: true, floorMaterial: 'stone', label: 'Shallow rocky Shudderwood brook' }),
    ],
    pcSpawns: [
      { x: 2, y: 7 },
      { x: 2, y: 8 },
      { x: 3, y: 7 },
      { x: 3, y: 8 },
    ],
    creatures: [
      {
        id: 'ashes-s3-werewolf-1',
        compendiumId: 'pathfinder-monster-core:Hg7nCvltRBQOiijQ',
        name: 'Shudderwood Silver-Scarred Hunter',
        spawnX: 11,
        spawnY: 11,
        conditionalFlag: 'ashes_shudderwood_truce',
        spawnOnlyIfFlag: false,
        tokenColor: '#b45309',
      },
      {
        id: 'ashes-s3-scrivener-1',
        compendiumId: 'pathfinder-npc-core:GbPDSJeXjHc1VRN2',
        name: 'Whispering Way Bone-Scrivener',
        spawnX: 13,
        spawnY: 5,
        tokenColor: '#581c87',
      },
      {
        id: 'ashes-s3-scrivener-2',
        compendiumId: 'pathfinder-npc-core:GbPDSJeXjHc1VRN2',
        name: 'Whispering Way Bone-Scrivener',
        spawnX: 14,
        spawnY: 9,
        tokenColor: '#581c87',
      },
      {
        id: 'ashes-s3-whisper-mote-1',
        compendiumId: 'pathfinder-monster-core:9Bl1ua3uLqodv47s',
        name: 'Soul-Tithing Whisper-Mote',
        spawnX: 10,
        spawnY: 3,
        tokenColor: '#6d28d9',
      },
      {
        id: 'ashes-s3-whisper-mote-2',
        compendiumId: 'pathfinder-monster-core:9Bl1ua3uLqodv47s',
        name: 'Soul-Tithing Whisper-Mote',
        spawnX: 14,
        spawnY: 4,
        tokenColor: '#6d28d9',
      },
    ],
    objectives: [
      {
        id: 'obj-s3-break-bone-totems',
        title: 'Shatter the Soul-Trap Bone Totems',
        description:
          'Topple the inscribed Whispering Way bone-totem stakes north of the wrecked wagon to break their hold on the glade (Religion, Nature, or Thievery DC 17).',
        kind: 'interact_check',
        x: 9,
        y: 2,
        rangeFt: 10,
        skills: ['religion', 'nature', 'thievery'],
        dc: 17,
        actions: 1,
        requiredSuccesses: 2,
        tacticalReward: 'enemies_frightened_1',
        setsFlagOnComplete: 'ashes_banner_case_recovered',
        completionText:
          'The bone-totems splinter with a shriek of escaping ash, rattling the cultists and freeing the sealed Lastwall banner-case!',
      },
    ],
    lootDrops: [
      {
        id: 'loot-s3-antiplague',
        name: 'Antiplague (Lesser)',
        gpValue: 3,
        equipmentSourceId: 'equipment:UqinuuCWePTYGhVO',
        description: 'Frontier herbal draught salvaged from the ranger supply case.',
      },
      {
        id: 'loot-s3-ghost-charge-mod',
        name: 'Ghost Charge (Moderate)',
        gpValue: 10,
        equipmentSourceId: 'equipment:Wf94e8YNhZdIvWc9',
        description: 'A reinforced silver-foil vitality bomb packed inside the Lastwall banner-case.',
      },
      {
        id: 'loot-s3-everlight',
        name: 'Everlight Crystal',
        gpValue: 15,
        equipmentSourceId: 'equipment:mRz8Jmk4Q06SsZpC',
        description: 'An unquenchable Lastwall lantern-gem retrieved from the overturned wagon box.',
      },
    ],
  },

  abbeyReliquaryClimax: {
    id: 'ashes-enc-s4-abbey-reliquary-climax',
    title: 'The False Pharasmin’s Crucible',
    subtitle: 'Session 4 · Act I Climax · Sallowfield Abbey Chancel · Severe Threat (Level 4)',
    description:
      'Green necrotic lightning crawls across the sunken flagstones of Sallowfield Abbey from a corrupted alabaster reliquary altar. Brother Corvus Vael stands behind the chancel steps, marshaling two Carrion Watch Halberdiers while a tall Lantern-Snuffing Shade glides between the six fluted stone columns.',
    intendedPartyLevel: 4,
    expectedSeverity: 'Severe',
    gridWidth: ASHES_MAPS.abbeyChancel.gridWidth,
    gridHeight: ASHES_MAPS.abbeyChancel.gridHeight,
    backgroundMapUrl: ASHES_MAPS.abbeyChancel.url,
    ambientLight: 'dim',
    lightSources: [
      { id: 'ls-s4-conduit-altar', x: 8, y: 3, brightRadiusFt: 20, dimRadiusFt: 40, magical: true, label: 'Pulsing alabaster reliquary conduit' },
    ],
    terrainTiles: [
      ...tileRect(0, 0, 18, 1, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'North abbey wall' }),
      ...tileRect(0, 1, 1, 16, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'West abbey wall' }),
      ...tileRect(17, 1, 1, 16, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'East abbey wall' }),
      ...tileRect(0, 17, 7, 1, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Southwest nave wall' }),
      ...tileRect(11, 17, 7, 1, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Southeast nave wall' }),
      // Six fluted gothic columns matching exact artwork layout
      ...tileRect(3, 3, 2, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Northwest fluted column' }),
      ...tileRect(13, 3, 2, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Northeast fluted column' }),
      ...tileRect(3, 8, 2, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Center-west fluted column' }),
      ...tileRect(13, 8, 2, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Center-east fluted column' }),
      ...tileRect(3, 13, 2, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Southwest fluted column' }),
      ...tileRect(13, 13, 2, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Southeast fluted column' }),
      // Chancel stairs, shattered pews, toppled tombs, and glowing conduit altar
      ...tileRect(5, 9, 8, 1, { terrain: 'open', floorMaterial: 'stone', elevationFt: 2.5, label: 'Reliquary chancel steps' }),
      ...tileRect(5, 11, 3, 1, { terrain: 'cover', floorMaterial: 'wood', label: 'Shattered oak pews' }),
      ...tileRect(10, 11, 3, 1, { terrain: 'cover', floorMaterial: 'wood', label: 'Shattered oak pews' }),
      ...tileRect(5, 14, 3, 1, { terrain: 'cover', floorMaterial: 'wood', label: 'Shattered oak pews' }),
      ...tileRect(10, 14, 3, 1, { terrain: 'cover', floorMaterial: 'wood', label: 'Shattered oak pews' }),
      { x: 5, y: 6, terrain: 'cover', floorMaterial: 'stone', label: 'Toppled stone effigy tomb' },
      { x: 12, y: 6, terrain: 'cover', floorMaterial: 'stone', label: 'Toppled stone effigy tomb' },
      ...tileRect(7, 2, 4, 2, { terrain: 'cover', floorMaterial: 'stone', label: 'Necrotic alabaster conduit altar' }),
    ],
    pcSpawns: [
      { x: 7, y: 16 },
      { x: 8, y: 16 },
      { x: 9, y: 16 },
      { x: 10, y: 16 },
    ],
    creatures: [
      {
        id: 'ashes-s4-corvus-vael',
        compendiumId: 'pathfinder-npc-core:OAxxUyACpMlX3q1X',
        name: 'Brother Corvus Vael, False Pharasmin',
        spawnX: 8,
        spawnY: 5,
        tokenColor: '#991b1b',
      },
      {
        id: 'ashes-s4-lantern-shade',
        compendiumId: 'pathfinder-monster-core:VotlWUsFKdOrHWF6',
        name: 'Lantern-Snuffing Shade',
        spawnX: 11,
        spawnY: 7,
        tokenColor: '#1e1b4b',
      },
      {
        id: 'ashes-s4-halberdier-1',
        compendiumId: 'pathfinder-monster-core:2KUe0AMwqswKivRo',
        name: 'Carrion Watch Halberdier',
        spawnX: 6,
        spawnY: 8,
        tokenColor: '#475569',
      },
      {
        id: 'ashes-s4-halberdier-2',
        compendiumId: 'pathfinder-monster-core:2KUe0AMwqswKivRo',
        name: 'Carrion Watch Halberdier',
        spawnX: 11,
        spawnY: 8,
        tokenColor: '#475569',
      },
    ],
    objectives: [
      {
        id: 'obj-s4-shatter-conduit',
        title: 'Disrupt the Alabaster Reliquary Conduit',
        description:
          'Invert the stolen Lastwall reliquary seals on the north altar to sever the green necrotic current empowering Corvus and his Shade (Religion, Arcana, or Thievery DC 19).',
        kind: 'interact_check',
        x: 8,
        y: 4,
        rangeFt: 10,
        skills: ['religion', 'arcana', 'thievery'],
        dc: 19,
        actions: 1,
        requiredSuccesses: 2,
        tacticalReward: 'strip_enemy_resistance',
        setsFlagOnComplete: 'ashes_conduit_shattered',
        completionText:
          'The alabaster conduit cracks with a sound like tolling silver! Green sparks die across the flagstones and the Lantern-Snuffing Shade reels without its necrotic anchor.',
      },
    ],
    lootDrops: [
      {
        id: 'loot-s4-ghost-oil',
        name: 'Ghost Oil',
        gpValue: 18,
        equipmentSourceId: 'equipment:MIP28AmODXgyF2D2',
        description: 'Sealed Pharasmin anointing oil stowed beside Corvus’s vestments.',
      },
      {
        id: 'loot-s4-ghost-touch',
        name: 'Ghost Touch',
        gpValue: 75,
        equipmentSourceId: 'equipment:JQdwHECogcTzdd8R',
        description: 'A purified Lastwall Ghost Touch runestone reclaimed from the shattered conduit core.',
      },
      {
        id: 'loot-s4-striking',
        name: 'Striking',
        gpValue: 65,
        equipmentSourceId: 'equipment:DxCuJKynlnMQZHgp',
        description: 'A consecrated Striking runestone forged for Ozem’s vanguard, recovered from Corvus’s strongbox.',
      },
    ],
  },
} as const satisfies Record<string, AdventurePathEncounterSpec>;

export const ASHES_ACT1_ENCOUNTERS: readonly AdventurePathEncounterSpec[] =
  Object.values(ASHES_ACT1_ENCOUNTER_MAP);

/** Pinned Foundry hazards authored across Act I and the Act II transition. */
export const ASHES_ACT1_HAZARDS: readonly AdventurePathHazardSpec[] = [
  {
    id: 'ashes-haz-s2-crypt-mold',
    sourceId: 'hazards:AqK60DreNDtgDb4o',
    name: 'Charnel Spore Mold (Poisonous Mold)',
    intendedPartyLevel: 2,
    locationKey: 'sallowfield-crypt-antechamber',
    notes: 'Spores clinging to damp funeral alcoves ahead of the east consecration dais.',
  },
  {
    id: 'ashes-haz-s3-snare-noose',
    sourceId: 'hazards:Or0jjL8xS3GyiMq0',
    name: 'Whispering Way Wire-Snare (Web Lurker Noose)',
    intendedPartyLevel: 3,
    locationKey: 'shudderwood-approach-trail',
    notes: 'Bone-weighted wire trap strung by cultist poachers hunting Shudderwood wolves.',
  },
  {
    id: 'ashes-haz-s3-deadfall',
    sourceId: 'hazards:0dg9YrjsDi6Ap3jF',
    name: 'Timber-Blight Deadfall (Web Lurker Deadfall)',
    intendedPartyLevel: 3,
    locationKey: 'shudderwood-clearing-rim',
    notes: 'Counterweighted mossy log rigged over the approach path to the wrecked banner-wagon.',
  },
  {
    id: 'ashes-haz-s4-reliquary-latch',
    sourceId: 'hazards:491qhVbjsHnOuMZW',
    name: 'Cabal Conduit Lock-Ward (Electric Latch Rune)',
    intendedPartyLevel: 4,
    locationKey: 'sallowfield-abbey-sacristy',
    notes: 'Arcane lock-ward protecting Brother Corvus Vael’s Caliphas ledger chest.',
  },
  {
    id: 'ashes-haz-s4-gravehall-trap',
    sourceId: 'hazards:wHUIZ5QhG37cRzSV',
    name: 'Desecrated Nave Ward (Gravehall Trap)',
    intendedPartyLevel: 4,
    locationKey: 'sallowfield-abbey-nave',
    notes: 'Complex magical necrotic ward guarding the sunken approach to the reliquary chancel.',
  },
];

/** Top-level pinned Act I treasure catalog for parity auditing. */
export const ASHES_ACT1_LOOT_CATALOG: readonly AdventurePathLootSpec[] = [
  { id: 'ashes-loot-holy-water', name: 'Holy Water', gpValue: 3, equipmentSourceId: 'equipment:z9T4c1hXwOotsMCp', description: 'Standard Pharasmin border ward flask.' },
  { id: 'ashes-loot-ghost-charge-lesser', name: 'Ghost Charge (Lesser)', gpValue: 3, equipmentSourceId: 'equipment:LNd5u19GqC51ngby', description: 'Alchemical vitality splash bomb.' },
  { id: 'ashes-loot-ghost-charge-mod', name: 'Ghost Charge (Moderate)', gpValue: 10, equipmentSourceId: 'equipment:Wf94e8YNhZdIvWc9', description: 'Upgraded vitality splash bomb.' },
  { id: 'ashes-loot-silver-salve', name: 'Silver Salve', gpValue: 6, equipmentSourceId: 'equipment:8fbsKEEbZ0CfBMIr', description: 'Temporary silver weapon coating for werewolves and vampires.' },
  { id: 'ashes-loot-ghost-oil', name: 'Ghost Oil', gpValue: 18, equipmentSourceId: 'equipment:MIP28AmODXgyF2D2', description: 'Emergency anti-incorporeal weapon oil.' },
  { id: 'ashes-loot-healing-minor', name: 'Healing Potion (Minor)', gpValue: 4, equipmentSourceId: 'equipment:2RuepCemJhrpKKao', description: 'Frontier healing draught.' },
  { id: 'ashes-loot-healing-lesser', name: 'Healing Potion (Lesser)', gpValue: 12, equipmentSourceId: 'equipment:e0vSAQfxhHauiAoD', description: 'Lesser healing draught issued before Abbey assault.' },
  { id: 'ashes-loot-antiplague-lesser', name: 'Antiplague (Lesser)', gpValue: 3, equipmentSourceId: 'equipment:UqinuuCWePTYGhVO', description: 'Ward against ghoul fever and Gravelands contagion.' },
  { id: 'ashes-loot-potency-1', name: 'Weapon Potency (+1)', gpValue: 35, equipmentSourceId: 'equipment:DKWuJb2rSgiotOG7', description: 'Fundamental +1 weapon potency runestone.' },
  { id: 'ashes-loot-ghost-touch', name: 'Ghost Touch', gpValue: 75, equipmentSourceId: 'equipment:JQdwHECogcTzdd8R', description: 'Property rune essential for incorporeal undead.' },
  { id: 'ashes-loot-striking', name: 'Striking', gpValue: 65, equipmentSourceId: 'equipment:DxCuJKynlnMQZHgp', description: 'Fundamental Striking weapon runestone.' },
  { id: 'ashes-loot-everlight', name: 'Everlight Crystal', gpValue: 15, equipmentSourceId: 'equipment:mRz8Jmk4Q06SsZpC', description: 'Consecrated lantern crystal resisting gothic fog.' },
];
