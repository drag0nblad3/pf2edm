import type { AdventurePathEncounterSpec } from '../../../lib/campaigns/apFramework/types';
import type { GridTile } from '../../../types/pf2e';

export interface BellsMapSpec {
  readonly id: string;
  readonly label: string;
  readonly url: string;
  readonly gridWidth: number;
  readonly gridHeight: number;
  readonly act: 1 | 3 | 4 | 7;
  readonly summary: string;
}

/**
 * Bundled top-down gridless WEBP battlemaps for Bells of the Seven-Fold Seal.
 * Every file lives under /public/assets/aistudio/.
 */
export const BELLS_MAPS = {
  toriiCourtyard: {
    id: 'bells-map-torii-courtyard',
    label: 'Mist-Cedar Harbor Torii Courtyard',
    url: '/assets/aistudio/bells-map-torii-courtyard_a5a5db3b.webp',
    gridWidth: 16,
    gridHeight: 12,
    act: 1,
    summary: 'Vermilion harbor torii courtyard with wooden lantern posts, stone prayer steps, and a shallow reflection basin.',
  },
  tideWeirBridge: {
    id: 'bells-map-tide-weir-bridge',
    label: 'Mist-Cedar River Tide-Weir Bridge',
    url: '/assets/aistudio/bells-map-tide-weir-bridge_2b0fb42c.webp',
    gridWidth: 20,
    gridHeight: 14,
    act: 1,
    summary: 'Wooden sluice-gate bridge spanning shallow rushing water beside a bronze bell-shard cache.',
  },
  canalWagerPier: {
    id: 'bells-map-canal-wager-pier',
    label: 'Moss-Bowl Harbor Canal Lock',
    url: '/assets/aistudio/bells-map-canal-wager-pier_65169a7b.webp',
    gridWidth: 18,
    gridHeight: 14,
    act: 1,
    summary: 'Stone harbor canal lock with moored river sampans, wooden walkways, and mossy shrine steps.',
  },
  estuarySandbar: {
    id: 'bells-map-estuary-sandbar',
    label: 'Mist-Estuary Reed Sandbar',
    url: '/assets/aistudio/bells-map-estuary-sandbar_257c1e86.webp',
    gridWidth: 22,
    gridHeight: 16,
    act: 1,
    summary: 'Fog-veiled reed-bar estuary with lashed smuggling skiffs, tall reed cover, and shallow shoals.',
  },
  foundryPavilion: {
    id: 'bells-map-foundry-pavilion',
    label: 'Sea-Cliff Bronze Bell-Foundry Pavilion',
    url: '/assets/aistudio/bells-map-foundry-pavilion_c7ee08e2.webp',
    gridWidth: 18,
    gridHeight: 18,
    act: 1,
    summary: 'Open sea-cliff bronze foundry pavilion framing a molten bell-casting crucible pit and vermilion pillars.',
  },
  kamiClearing: {
    id: 'bells-map-kami-clearing',
    label: 'Forest of Spirits Kami Court Clearing (Act III Flagship)',
    url: '/assets/aistudio/bells-map-kami-clearing_7ba6f9b4.webp',
    gridWidth: 24,
    gridHeight: 16,
    act: 3,
    summary: 'Ancient cedar root-ring illuminated by nine floating paper foxfire lanterns.',
  },
  frostBridge: {
    id: 'bells-map-frost-bridge',
    label: 'Wall of Heaven Frost-Bridge Span (Act IV Flagship)',
    url: '/assets/aistudio/bells-map-frost-bridge_d9d9707b.webp',
    gridWidth: 24,
    gridHeight: 14,
    act: 4,
    summary: 'Snow-dusted stone monastery arch suspended above cloud-filled mountain ravines.',
  },
  eclipseSanctum: {
    id: 'bells-map-eclipse-sanctum',
    label: 'Sanctum of the Seventh Seal (Act VII Finale)',
    url: '/assets/aistudio/bells-map-eclipse-sanctum_f1a7600c.webp',
    gridWidth: 24,
    gridHeight: 20,
    act: 7,
    summary: 'Ring of six suspended bronze ward-bells orbiting the eclipse altar of the Unbound Bell-Eater.',
  },
} as const satisfies Record<string, BellsMapSpec>;

export const ALL_BELLS_MAPS: readonly BellsMapSpec[] = Object.values(BELLS_MAPS);

function tileRect(
  x0: number,
  y0: number,
  w: number,
  h: number,
  props: Omit<GridTile, 'x' | 'y'>,
): GridTile[] {
  const out: GridTile[] = [];
  for (let x = x0; x < x0 + w; x += 1) {
    for (let y = y0; y < y0 + h; y += 1) {
      out.push({ x, y, ...props });
    }
  }
  return out;
}

/**
 * All 5 playable Session 0 and Act I encounters for Bells of the Seven-Fold Seal.
 * Every creature binds strictly to a pinned ORC Foundry compendiumId.
 */
export const BELLS_ACT1_ENCOUNTER_MAP = {
  lanternSpirit: {
    id: 'bells-enc-s0-lantern-spirit',
    title: 'Sparks Beneath the Torii',
    subtitle: 'Session 0 · Practice Skirmish · Trivial Threat (Level 1)',
    description:
      'A startled Paper-Lantern Spirit flits between the festival torii pillars scattering harmless festival sparks after the harbor ward-bell cracks. Calm or subdue it to learn movement, targeting, and spirit etiquette.',
    intendedPartyLevel: 1,
    expectedSeverity: 'Trivial',
    gridWidth: BELLS_MAPS.toriiCourtyard.gridWidth,
    gridHeight: BELLS_MAPS.toriiCourtyard.gridHeight,
    backgroundMapUrl: BELLS_MAPS.toriiCourtyard.url,
    ambientLight: 'dim',
    lightSources: [
      { id: 'ls-bells-s0-torii-w', x: 5, y: 4, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Festival lantern post' },
      { id: 'ls-bells-s0-torii-e', x: 10, y: 4, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Festival lantern post' },
    ],
    terrainTiles: [
      ...tileRect(6, 5, 4, 2, { terrain: 'difficult', floorMaterial: 'other', label: 'Shallow reflection basin' }),
      ...tileRect(4, 3, 1, 1, { terrain: 'cover', floorMaterial: 'wood', label: 'Vermilion torii pillar' }),
      ...tileRect(11, 3, 1, 1, { terrain: 'cover', floorMaterial: 'wood', label: 'Vermilion torii pillar' }),
    ],
    pcSpawns: [
      { x: 6, y: 9 },
      { x: 7, y: 9 },
      { x: 8, y: 9 },
      { x: 9, y: 9 },
    ],
    creatures: [
      {
        id: 'bells-s0-sprite-1',
        compendiumId: 'pathfinder-monster-core:lUBkzsSqMfQBczU1',
        name: 'Startled Paper-Lantern Spirit',
        spawnX: 8,
        spawnY: 3,
        tokenColor: '#f97316',
      },
    ],
    lootDrops: [
      {
        id: 'loot-bells-s0-talisman',
        name: 'Festival Cedar Prayer-Charm',
        gpValue: 4,
        description: 'Sandalwood charm gifted by Shrine-Keeper Hana for calming the festival courtyard.',
      },
    ],
  },

  tideWeirGremlins: {
    id: 'bells-enc-s1-tide-weir-gremlins',
    title: 'Sabotage at the Tide-Weir',
    subtitle: 'Act I, Session 1 · Moderate Threat (Level 2)',
    description:
      'Soot-smudged Bell-Chip Gremlins pry bronze slivers off the Mist-Cedar sluice-gate while an agitated Tide-Pool Shrine Wisp spins wildly above the rushing spillway.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Moderate',
    gridWidth: BELLS_MAPS.tideWeirBridge.gridWidth,
    gridHeight: BELLS_MAPS.tideWeirBridge.gridHeight,
    backgroundMapUrl: BELLS_MAPS.tideWeirBridge.url,
    ambientLight: 'bright',
    terrainTiles: [
      ...tileRect(0, 5, 20, 4, { terrain: 'difficult', floorMaterial: 'other', label: 'Rushing Mist-Cedar shallows' }),
      ...tileRect(8, 4, 4, 6, { terrain: 'open', floorMaterial: 'wood', label: 'Timber tide-weir sluice bridge' }),
      ...tileRect(6, 6, 1, 2, { terrain: 'cover', floorMaterial: 'wood', label: 'Sluice winch timber' }),
      ...tileRect(13, 6, 1, 2, { terrain: 'cover', floorMaterial: 'wood', label: 'Sluice winch timber' }),
    ],
    pcSpawns: [
      { x: 8, y: 11 },
      { x: 9, y: 11 },
      { x: 10, y: 11 },
      { x: 11, y: 11 },
    ],
    creatures: [
      {
        id: 'bells-s1-gremlin-1',
        compendiumId: 'pathfinder-monster-core:lFDYJOIp2knQ0IRY',
        name: 'Bell-Chip Gremlin',
        spawnX: 8,
        spawnY: 5,
        tokenColor: '#64748b',
      },
      {
        id: 'bells-s1-gremlin-2',
        compendiumId: 'pathfinder-monster-core:lFDYJOIp2knQ0IRY',
        name: 'Bell-Chip Gremlin',
        spawnX: 11,
        spawnY: 5,
        tokenColor: '#64748b',
      },
      {
        id: 'bells-s1-wisp-1',
        compendiumId: 'pathfinder-monster-core-2:PV8ex8ivTfD7bzEP',
        name: 'Tide-Pool Shrine Wisp',
        spawnX: 10,
        spawnY: 3,
        tokenColor: '#38bdf8',
      },
    ],
    lootDrops: [
      {
        id: 'loot-bells-s1-shards',
        name: 'Recovered Harbor Bell Shavings',
        gpValue: 25,
        description: 'Pure temple-grade bronze needed to recast Mist-Cedar’s First Ward-Bell.',
      },
    ],
  },

  canalWager: {
    id: 'bells-enc-s2-canal-wager',
    title: 'The Moss-Bowl Canal Bout',
    subtitle: 'Act I, Session 2 · Moderate Threat (Level 2)',
    description:
      'A proud river Kappa challenges trespassers beside the harbor canal lock while a Black-Feather Tengu Bell-Thief tries to bolt across the moored sampans with stolen shrine lacquer.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Moderate',
    gridWidth: BELLS_MAPS.canalWagerPier.gridWidth,
    gridHeight: BELLS_MAPS.canalWagerPier.gridHeight,
    backgroundMapUrl: BELLS_MAPS.canalWagerPier.url,
    ambientLight: 'bright',
    terrainTiles: [
      ...tileRect(6, 0, 6, 14, { terrain: 'difficult', floorMaterial: 'other', label: 'Deep harbor canal channel' }),
      ...tileRect(7, 5, 4, 3, { terrain: 'open', floorMaterial: 'wood', label: 'Moored river sampans' }),
      ...tileRect(4, 4, 1, 2, { terrain: 'cover', floorMaterial: 'wood', objectKind: 'crate', label: 'Lacquer tea crates' }),
    ],
    pcSpawns: [
      { x: 3, y: 10 },
      { x: 4, y: 10 },
      { x: 3, y: 11 },
      { x: 4, y: 11 },
    ],
    creatures: [
      {
        id: 'bells-s2-kappa-1',
        compendiumId: 'pathfinder-monster-core-2:hoqQ2x6x1tffC6wX',
        name: 'Moss-Bowl Canal Guardian',
        spawnX: 9,
        spawnY: 6,
        tokenColor: '#10b981',
      },
      {
        id: 'bells-s2-tengu-1',
        compendiumId: 'pathfinder-monster-core:ClAXGpqu4ZsYuNle',
        name: 'Black-Feather Bell-Thief',
        spawnX: 14,
        spawnY: 4,
        tokenColor: '#312e81',
      },
    ],
    lootDrops: [
      {
        id: 'loot-bells-s2-lacquer',
        name: 'Shrine Lacquer Offering Box',
        gpValue: 35,
        description: 'Recovered vermilion shrine lacquer plus a river-stone token of canal passage.',
      },
    ],
  },

  estuarySmugglers: {
    id: 'bells-enc-s3-estuary-smugglers',
    title: 'Barges in the Mist-Estuary',
    subtitle: 'Act I, Session 3 · Moderate Threat (Level 3)',
    description:
      'A Blood-Scroll Ink-Adept loads stolen bronze bell-shards onto fog-bound reed skiffs under the watchful wings of a territorial Mist-Estuary Lesser Wyrm.',
    intendedPartyLevel: 3,
    expectedSeverity: 'Moderate',
    gridWidth: BELLS_MAPS.estuarySandbar.gridWidth,
    gridHeight: BELLS_MAPS.estuarySandbar.gridHeight,
    backgroundMapUrl: BELLS_MAPS.estuarySandbar.url,
    ambientLight: 'dim',
    terrainTiles: [
      ...tileRect(0, 0, 22, 4, { terrain: 'difficult', floorMaterial: 'other', label: 'Mist-estuary shoals' }),
      ...tileRect(5, 7, 3, 2, { terrain: 'cover', floorMaterial: 'earth', label: 'Tall marsh reeds' }),
      ...tileRect(14, 7, 3, 2, { terrain: 'cover', floorMaterial: 'earth', label: 'Tall marsh reeds' }),
    ],
    pcSpawns: [
      { x: 9, y: 13 },
      { x: 10, y: 13 },
      { x: 11, y: 13 },
      { x: 12, y: 13 },
    ],
    creatures: [
      {
        id: 'bells-s3-drake-1',
        compendiumId: 'pathfinder-monster-core:nMC9d7ORMz3cdaHa',
        name: 'Mist-Estuary Lesser Wyrm',
        spawnX: 11,
        spawnY: 4,
        tokenColor: '#059669',
      },
      {
        id: 'bells-s3-adept-1',
        compendiumId: 'pathfinder-npc-core:x7Mnb3F4r6JvXD9C',
        name: 'Blood-Scroll Ink-Adept',
        spawnX: 15,
        spawnY: 5,
        tokenColor: '#dc2626',
      },
      {
        id: 'bells-s3-wisp-1',
        compendiumId: 'pathfinder-monster-core-2:micllXbcz1eBcAoz',
        name: 'Incense-Ember Wisp',
        spawnX: 7,
        spawnY: 6,
        tokenColor: '#f59e0b',
      },
    ],
    lootDrops: [
      {
        id: 'loot-bells-s3-scrollcase',
        name: 'Blood-Scroll Cipher Ledger',
        gpValue: 55,
        description: 'Vermilion ink manifest linking Mist-Cedar sabotage to a Mountain Oni named Kurogane.',
      },
    ],
  },

  foundryShrineClimax: {
    id: 'bells-enc-s4-foundry-shrine-climax',
    title: 'Recasting the First Bell',
    subtitle: 'Act I Finale, Session 4 · Severe Threat (Level 4)',
    description:
      'As molten bronze pours into the First Ward-Bell mold atop the sea-cliff foundry, the Hound of the Cracked Bell—a Barghest emissary of Oni General Kurogane—leaps across the vermilion pillars with corrupted guards and Tengu bell-thieves!',
    intendedPartyLevel: 4,
    expectedSeverity: 'Severe',
    gridWidth: BELLS_MAPS.foundryPavilion.gridWidth,
    gridHeight: BELLS_MAPS.foundryPavilion.gridHeight,
    backgroundMapUrl: BELLS_MAPS.foundryPavilion.url,
    ambientLight: 'bright',
    lightSources: [
      { id: 'ls-bells-s4-crucible', x: 9, y: 9, brightRadiusFt: 30, dimRadiusFt: 60, label: 'Molten bronze bell crucible' },
    ],
    terrainTiles: [
      ...tileRect(8, 8, 2, 2, { terrain: 'hazard', floorMaterial: 'stone', label: 'Molten bronze casting pit' }),
      ...tileRect(5, 5, 1, 1, { terrain: 'cover', floorMaterial: 'wood', label: 'Vermilion foundry pillar' }),
      ...tileRect(12, 5, 1, 1, { terrain: 'cover', floorMaterial: 'wood', label: 'Vermilion foundry pillar' }),
      ...tileRect(5, 12, 1, 1, { terrain: 'cover', floorMaterial: 'wood', label: 'Vermilion foundry pillar' }),
      ...tileRect(12, 12, 1, 1, { terrain: 'cover', floorMaterial: 'wood', label: 'Vermilion foundry pillar' }),
    ],
    pcSpawns: [
      { x: 7, y: 15 },
      { x: 8, y: 15 },
      { x: 9, y: 15 },
      { x: 10, y: 15 },
    ],
    creatures: [
      {
        id: 'bells-s4-barghest-1',
        compendiumId: 'pathfinder-monster-core:8CYHgj4SV2LvlaUs',
        name: 'Hound of the Cracked Bell',
        spawnX: 9,
        spawnY: 4,
        tokenColor: '#991b1b',
      },
      {
        id: 'bells-s4-spearman-1',
        compendiumId: 'pathfinder-npc-core:3Hv0EXBkCOcSOTfp',
        name: 'Corrupted Port-Shrine Spearman',
        spawnX: 6,
        spawnY: 6,
        tokenColor: '#475569',
      },
      {
        id: 'bells-s4-tengu-1',
        compendiumId: 'pathfinder-monster-core:ClAXGpqu4ZsYuNle',
        name: 'Black-Feather Bell-Thief',
        spawnX: 12,
        spawnY: 6,
        tokenColor: '#312e81',
      },
      {
        id: 'bells-s4-tengu-2',
        compendiumId: 'pathfinder-monster-core:ClAXGpqu4ZsYuNle',
        name: 'Black-Feather Bell-Thief',
        spawnX: 13,
        spawnY: 10,
        tokenColor: '#312e81',
      },
    ],
    lootDrops: [
      {
        id: 'loot-bells-s4-collar',
        name: 'Kurogane’s Cracked Iron Seal-Collar',
        gpValue: 110,
        description: 'Proof of the Oni Bell-Breaker Coalition pointing inland toward Cedar-Peak Monastery.',
      },
    ],
  },
} as const satisfies Record<string, AdventurePathEncounterSpec>;

export const BELLS_ACT1_ENCOUNTERS: readonly AdventurePathEncounterSpec[] =
  Object.values(BELLS_ACT1_ENCOUNTER_MAP);
