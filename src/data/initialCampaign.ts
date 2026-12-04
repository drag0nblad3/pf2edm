import {
  CampaignState,
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../types/pf2e';
import { createStarterRoster } from '../lib/pathbuilderParser';

import { prepareEncounterTokens } from '../lib/sessionPrep';
import { instantiateCreature } from '../lib/bestiary';
import { FULLBODY_TOKEN_ASSETS, FUTURE_SESSION_BATTLEMAPS, NPC_GENERATED_PORTRAITS } from './tokenAssets';
import { STARSTONE_ECHOES_ROADMAP } from './campaignFramework';
import {
  INITIAL_SESSION_TWO,
  LANTERN_ALLEY_AMBUSH_ENCOUNTER,
  PRECIPICE_FOUNTAIN_ENCOUNTER,
  SUNKEN_LANTERN_CLIMAX_ENCOUNTER,
  TOWNHOUSE_UPPER_ENCOUNTER,
} from './sessionTwo';
import {
  BONDED_YARD_ENCOUNTER,
  FOUNDRY_RAID_ENCOUNTER,
  INITIAL_SESSION_THREE,
  PIER_AMBUSH_ENCOUNTER,
  VAULT_CLIMAX_ENCOUNTER as S3_VAULT_CLIMAX_ENCOUNTER,
  WAREHOUSE_BREACH_ENCOUNTER,
} from './sessionThree';
import {
  CARAVAN_AMBUSH_ENCOUNTER,
  INITIAL_SESSION_FOUR,
  RAIDER_CAMP_ENCOUNTER,
  STAKE_CLIMAX_ENCOUNTER,
  WATCHFORT_BREACH_ENCOUNTER,
  WOLF_GULLY_ENCOUNTER,
} from './sessionFour';
import {
  INITIAL_SESSION_FIVE,
  S5_COVE_AMBUSH_ENCOUNTER,
  S5_COVE_PICKET_ENCOUNTER,
  S5_CUSTOMS_LOCKUP_ENCOUNTER,
  S5_GILDED_BARNACLE_ENCOUNTER,
  S5_WHARF_SHAKEDOWN_ENCOUNTER,
} from './sessionFive';
import {
  INITIAL_SESSION_SIX,
  S6_APEX_PREDATOR_ENCOUNTER,
  S6_FOGFEN_AMBUSH_ENCOUNTER,
  S6_SEA_DEVIL_CLAIM_ENCOUNTER,
} from './sessionSix';

import grandLodgeHero from '../assets/images/grand_lodge_hero_1796053625333.jpg';
import teahouseArt from '../assets/images/teahouse_diplomacy_1796053625909.jpg';
import chaseAlleyArt from '../assets/images/absalom_alley_chase_1796053626831.jpg';
import sunkenVaultMap from '../assets/images/sunken_vault_battlemap_1796053627331.jpg';
import sparringYardMap from '../assets/images/sparring_yard_battlemap_1796062570728.jpg';
import puddlesDocksMap from '../assets/images/puddles_docks_battlemap_1796062573089.jpg';
import npcAmbrusValsin from '../assets/images/npc_ambrus_valsin_1796062574844.jpg';
import npcTessaVane from '../assets/images/npc_tessa_vane_1796062575743.jpg';
import npcMarcosFarabellus from '../assets/images/npc_marcos_farabellus_1796062577529.jpg';
import npcKreightonShaine from '../assets/images/npc_kreighton_shaine_1796062577526.jpg';
import mapGrandLodgeCourtyard from '../assets/images/map_grand_lodge_courtyard_1796066068002.jpg';
import mapAmberMortarApothecary from '../assets/images/map_amber_mortar_apothecary_1796066069399.jpg';
import mapCairnlandsTowerSeven from '../assets/images/map_cairnlands_tower_seven_1796066072152.jpg';
import mapAbsalomDistrictsHub from '../assets/images/map_absalom_districts_hub_1796066073036.jpg';
import cairnlandsCausewayMap from '../assets/images/cairnlands_causeway_battlemap_1796123077187.jpg';
import azlantiSanctumMap from '../assets/images/azlanti_sanctum_battlemap_1796123077619.jpg';

export const NPC_PORTRAITS: Record<string, string> = {
  'npc-ambrus-valsin': npcAmbrusValsin,
  'venture-captain ambrus valsin': npcAmbrusValsin,
  'npc-tessa-vane': npcTessaVane,
  'npc-tessa': npcTessaVane,
  'archivist tessa vane': npcTessaVane,
  'npc-marcos': npcMarcosFarabellus,
  'marcos farabellus': npcMarcosFarabellus,
  'npc-kreighton': npcKreightonShaine,
  'kreighton shaine': npcKreightonShaine,
  'npc-sorrina': NPC_GENERATED_PORTRAITS.sorrinaWestyr,
  'sorrina westyr': NPC_GENERATED_PORTRAITS.sorrinaWestyr,
  'master sorrina westyr': NPC_GENERATED_PORTRAITS.sorrinaWestyr,
  'npc-dalen': NPC_GENERATED_PORTRAITS.dalenKorr,
  'dalen korr': NPC_GENERATED_PORTRAITS.dalenKorr,
  'scout dalen korr': NPC_GENERATED_PORTRAITS.dalenKorr,
  'npc-calisro': NPC_GENERATED_PORTRAITS.calisroBenarry,
  'calisro benarry': NPC_GENERATED_PORTRAITS.calisroBenarry,
  'venture-captain calisro benarry': NPC_GENERATED_PORTRAITS.calisroBenarry,
  'npc-stella-fane': NPC_GENERATED_PORTRAITS.stellaFane,
  'stella fane': NPC_GENERATED_PORTRAITS.stellaFane,
  'venture-captain stella fane': NPC_GENERATED_PORTRAITS.stellaFane,
  'npc-norden-balentiir': NPC_GENERATED_PORTRAITS.nordenBalentiir,
  'norden balentiir': NPC_GENERATED_PORTRAITS.nordenBalentiir,
  'venture-captain norden balentiir': NPC_GENERATED_PORTRAITS.nordenBalentiir,
  'npc-decemvirate': NPC_GENERATED_PORTRAITS.decemvirateEnvoy,
  'decemvirate': NPC_GENERATED_PORTRAITS.decemvirateEnvoy,
  'the decemvirate': NPC_GENERATED_PORTRAITS.decemvirateEnvoy,
  'the decemvirate & three deans': NPC_GENERATED_PORTRAITS.decemvirateEnvoy,
  'the three deans': NPC_GENERATED_PORTRAITS.decemvirateEnvoy,
  'aspis dock bruiser': FULLBODY_TOKEN_ASSETS.dockBruiser,
  'factor korvyn': FULLBODY_TOKEN_ASSETS.factorKorvyn,
  'aspis ambush captain': FULLBODY_TOKEN_ASSETS.ambushCaptain,
  'npc-vaelen-spirit': FULLBODY_TOKEN_ASSETS.undeadSpecter,
  'spirit of archivist corvus vaelen': FULLBODY_TOKEN_ASSETS.undeadSpecter,
  's3-overseer-vexen': FULLBODY_TOKEN_ASSETS.cabalOverseer,
  'split-astrolabe overseer vexen': FULLBODY_TOKEN_ASSETS.cabalOverseer,
  'overseer vexen': FULLBODY_TOKEN_ASSETS.cabalOverseer,
  'inf-s3-watch-clerk': NPC_GENERATED_PORTRAITS.watchClerkSela,
  'harbor watch clerk sela marr': NPC_GENERATED_PORTRAITS.watchClerkSela,
  'sela marr': NPC_GENERATED_PORTRAITS.watchClerkSela,
  'inf-s3-freed-clerk': NPC_GENERATED_PORTRAITS.freightClerkMarek,
  'marek pell': NPC_GENERATED_PORTRAITS.freightClerkMarek,
  'inf-s4-relief-coordinator': NPC_GENERATED_PORTRAITS.reliefNera,
  'relief coordinator nera voss': NPC_GENERATED_PORTRAITS.reliefNera,
  'nera voss': NPC_GENERATED_PORTRAITS.reliefNera,
  'inf-s4-road-warden': NPC_GENERATED_PORTRAITS.wardenTorren,
  'road warden torren': NPC_GENERATED_PORTRAITS.wardenTorren,
  'warden torren': NPC_GENERATED_PORTRAITS.wardenTorren,
  'npc-escadar-commander': NPC_GENERATED_PORTRAITS.escadarCommander,
  'escadar signal commander': NPC_GENERATED_PORTRAITS.escadarCommander,
  'escadar double-agent signal commander': NPC_GENERATED_PORTRAITS.escadarCommander,
  'npc-dwarven-artificer': NPC_GENERATED_PORTRAITS.dwarvenArtificer,
  'dwarven artificer': NPC_GENERATED_PORTRAITS.dwarvenArtificer,
  'npc-nexian-envoy': NPC_GENERATED_PORTRAITS.nexianEnvoy,
  'quantium nexian envoy': NPC_GENERATED_PORTRAITS.nexianEnvoy,
  'nexian envoy': NPC_GENERATED_PORTRAITS.nexianEnvoy,
  'chief harmonic architect': FULLBODY_TOKEN_ASSETS.harmonicArchitect,
  'inf-s3-breena': NPC_GENERATED_PORTRAITS.quartermasterBreena,
  'quartermaster breena': NPC_GENERATED_PORTRAITS.quartermasterBreena,
  'inf-s3-oren': NPC_GENERATED_PORTRAITS.bargePilotOren,
  'barge-pilot oren': NPC_GENERATED_PORTRAITS.bargePilotOren,
  'inf-s4-halrik': NPC_GENERATED_PORTRAITS.caravanHalrik,
  'caravan master halrik': NPC_GENERATED_PORTRAITS.caravanHalrik,
  'inf-s4-ysra': NPC_GENERATED_PORTRAITS.trackerYsra,
  'tracker ysra of the cairns': NPC_GENERATED_PORTRAITS.trackerYsra,
  'tracker ysra': NPC_GENERATED_PORTRAITS.trackerYsra,
  'npc-oyster-baron': NPC_GENERATED_PORTRAITS.oysterBaron,
  'inf-s5-lady-varn': NPC_GENERATED_PORTRAITS.oysterBaron,
  'oyster-baroness lady marissa varn': NPC_GENERATED_PORTRAITS.oysterBaron,
  'lady marissa varn': NPC_GENERATED_PORTRAITS.oysterBaron,
  'diobel oyster-baroness': NPC_GENERATED_PORTRAITS.oysterBaron,
  'diobel harbor factor': NPC_GENERATED_PORTRAITS.oysterBaron,
  'captain merek varnish (bound)': FULLBODY_TOKEN_ASSETS.salvageCaptain,
  'captain merek varnish': FULLBODY_TOKEN_ASSETS.salvageCaptain,
  'npc-shipwreck-cartographer': NPC_GENERATED_PORTRAITS.shipwreckCartographer,
  'inf-s6-corin-vance': NPC_GENERATED_PORTRAITS.shipwreckCartographer,
  'hydrographer corin vance': NPC_GENERATED_PORTRAITS.shipwreckCartographer,
  'corin vance': NPC_GENERATED_PORTRAITS.shipwreckCartographer,
  'pathfinder cartographer': NPC_GENERATED_PORTRAITS.shipwreckCartographer,
  'survey sloop captain': NPC_GENERATED_PORTRAITS.shipwreckCartographer,
  'npc-escadar-watch-captain': NPC_GENERATED_PORTRAITS.escadarWatchCaptain,
  'escadar signal lieutenant': NPC_GENERATED_PORTRAITS.escadarWatchCaptain,
  'escadar watch lieutenant': NPC_GENERATED_PORTRAITS.escadarWatchCaptain,
};

export const ASSET_IMAGES = {
  grandLodgeHero,
  teahouseArt,
  chaseAlleyArt,
  sunkenVaultMap,
  sparringYardMap,
  puddlesDocksMap,
  cairnlandsCausewayMap,
  azlantiSanctumMap,
  mapGrandLodgeCourtyard,
  mapAmberMortarApothecary,
  mapCairnlandsTowerSeven,
  mapAbsalomDistrictsHub,
  ...FUTURE_SESSION_BATTLEMAPS,
};

/**
 * 24x32 (3:4 aspect ratio) Grand Lodge Sparring Yard Flip-Mat.
 * Precisely aligned to sparring_yard_battlemap artwork (24 columns × 32 rows).
 */
function buildSparringYardFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // Courtyard perimeter stone walls (open south gate x=10..13, open east archway y=14..17)
  for (let x = 0; x < 24; x++) {
    add({ x, y: 0, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
    add({ x, y: 1, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
    if (x < 10 || x > 13) {
      add({ x, y: 29, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
      add({ x, y: 30, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
      add({ x, y: 31, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
    }
  }
  for (let y = 2; y < 29; y++) {
    add({ x: 0, y, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
    add({ x: 1, y, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
    add({ x: 2, y, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
    if (y < 14 || y > 17) {
      add({ x: 21, y, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
      add({ x: 22, y, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
      add({ x: 23, y, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
    }
  }

  // Northern Stone Bleachers (+5 ft upper terrace -> +2.5 ft lower terrace)
  for (let x = 3; x <= 20; x++) {
    add({ x, y: 2, terrain: 'open', elevationFt: 5, label: 'Upper Bleachers' });
    add({ x, y: 3, terrain: 'open', elevationFt: 5, label: 'Upper Bleachers' });
    add({ x, y: 4, terrain: 'open', elevationFt: 2.5, label: 'Lower Bleachers' });
    add({ x, y: 5, terrain: 'open', elevationFt: 2.5, label: 'Lower Bleachers' });
  }

  // Four Corner Stone Pillars on the Central Sparring Ring (block LoS & Light)
  const pillars: Array<[number, number]> = [
    [8, 12], [15, 12], [8, 19], [15, 19],
  ];
  for (const [px, py] of pillars) {
    add({ x: px, y: py, terrain: 'wall', blocksLight: true, label: 'Sparring Ring Pillar' });
  }

  // Central Raised Sparring Platform (+2.5 ft step-up matching the elevated flagstone ring)
  for (let x = 7; x <= 16; x++) {
    for (let y = 11; y <= 20; y++) {
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Raised Sparring Ring' });
    }
  }

  // West & East Wooden Weapon Racks (Low Cover +2 AC)
  for (let y = 13; y <= 18; y++) {
    add({ x: 3, y, terrain: 'cover', blocksLight: false, label: 'Weapon Rack' });
    add({ x: 4, y, terrain: 'cover', blocksLight: false, label: 'Weapon Rack' });
    add({ x: 19, y, terrain: 'cover', blocksLight: false, label: 'Weapon Rack' });
    add({ x: 20, y, terrain: 'cover', blocksLight: false, label: 'Weapon Rack' });
  }

  // Four L-Shaped Loose Sand Pits (Difficult Terrain matching the exact pale sand patches)
  const addSandRect = (x0: number, x1: number, y0: number, y1: number) => {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        add({ x, y, terrain: 'difficult', elevationFt: 0, label: 'Deep Sand Pit' });
      }
    }
  };
  // NW sand quadrant (wraps around central stone curb)
  addSandRect(3, 9, 6, 9);
  addSandRect(3, 5, 10, 12);
  // NE sand quadrant
  addSandRect(14, 20, 6, 9);
  addSandRect(18, 20, 10, 12);
  // SW sand quadrant
  addSandRect(3, 5, 19, 21);
  addSandRect(3, 9, 22, 27);
  // SE sand quadrant
  addSandRect(18, 20, 19, 21);
  addSandRect(14, 20, 22, 27);

  return tiles;
}

/**
 * 26x15 (16:9 widescreen) Sunken Starstone Vault terrain map.
 * Precisely aligned to sunken_vault_battlemap artwork:
 * - Outer masonry walls (x=0, x=25, y=0, y=14)
 * - Four massive carved pillars (x=7..8 & x=17..18, y=2..4 & y=10..12)
 * - Central circular Starstone dais (+2.5 ft step-up)
 * - Four corner collapsed rubble mounds (Difficult Terrain)
 */
function buildVaultFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // Outer stone chamber perimeter walls (26 columns × 15 rows)
  for (let x = 0; x < 26; x++) {
    add({ x, y: 0, terrain: 'wall', blocksLight: true, label: 'Vault Masonry Wall' });
    add({ x, y: 14, terrain: 'wall', blocksLight: true, label: 'Vault Masonry Wall' });
  }
  for (let y = 1; y < 14; y++) {
    add({ x: 0, y, terrain: 'wall', blocksLight: true, label: 'Vault Masonry Wall' });
    add({ x: 25, y, terrain: 'wall', blocksLight: true, label: 'Vault Masonry Wall' });
  }

  // Four Tall Carved Stone Pillars matching exact artwork columns (block LoS & cast sconce shadows)
  const pillarRects: Array<[number, number, number, number]> = [
    [7, 8, 2, 4],
    [17, 18, 2, 4],
    [7, 8, 10, 12],
    [17, 18, 10, 12],
  ];
  for (const [x0, x1, y0, y1] of pillarRects) {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Carved Stone Pillar' });
      }
    }
  }

  // Central Circular Starstone Dais (+2.5 ft low raised rune ring)
  for (let y = 4; y <= 10; y++) {
    const xStart = y === 4 || y === 10 ? 11 : 10;
    const xEnd = y === 4 || y === 10 ? 14 : 15;
    for (let x = xStart; x <= xEnd; x++) {
      add({
        x,
        y,
        terrain: 'open',
        elevationFt: 2.5,
        label: 'Starstone Dais',
      });
    }
  }

  // Four Corner Collapsed Rubble Piles (Difficult Terrain strictly matching corner debris)
  const addRubble = (coords: Array<[number, number]>) => {
    for (const [rx, ry] of coords) {
      add({ x: rx, y: ry, terrain: 'difficult', elevationFt: 0, label: 'Collapsed Rubble' });
    }
  };
  // NW corner rubble
  addRubble([
    [1, 1], [2, 1], [3, 1], [4, 1],
    [1, 2], [2, 2], [3, 2], [4, 2],
    [1, 3], [2, 3], [3, 3],
    [1, 4], [2, 4],
  ]);
  // NE corner rubble
  addRubble([
    [21, 1], [22, 1], [23, 1], [24, 1],
    [21, 2], [22, 2], [23, 2], [24, 2],
    [22, 3], [23, 3], [24, 3],
    [22, 4], [23, 4], [24, 4],
  ]);
  // SW corner rubble
  addRubble([
    [1, 10], [2, 10],
    [1, 11], [2, 11], [3, 11],
    [1, 12], [2, 12], [3, 12], [4, 12],
    [1, 13], [2, 13], [3, 13], [4, 13], [5, 13],
  ]);
  // SE corner rubble
  addRubble([
    [23, 10], [24, 10],
    [22, 11], [23, 11], [24, 11],
    [21, 12], [22, 12], [23, 12], [24, 12],
    [20, 13], [21, 13], [22, 13], [23, 13], [24, 13],
  ]);

  return tiles;
}

/**
 * 24x32 (3:4 aspect ratio) Puddles Docks Night Flip-Mat.
 * Precisely aligned to puddles_docks_battlemap artwork (24 columns × 32 rows).
 */
function buildPuddlesDocksFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // Northern harbor water (-2.5 ft, aquatic difficult terrain) matching top harbor & northeast pier slip
  for (let x = 0; x < 24; x++) {
    for (let y = 0; y <= 3; y++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Harbor Shallows' });
    }
  }
  for (let x = 10; x < 24; x++) {
    for (let y = 4; y <= 7; y++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Harbor Shallows' });
    }
  }

  // Western brick warehouse exterior (tall wall blocking LoS & pier lantern light, runs full south edge)
  for (let x = 0; x <= 5; x++) {
    for (let y = 4; y <= 31; y++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Brick Warehouse' });
    }
  }

  // Tall timber crane housing on northeast pier (blocks LoS & Light)
  for (let x = 19; x <= 23; x++) {
    for (let y = 9; y <= 13; y++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Timber Crane Housing' });
    }
  }

  // Upper stacked cargo crates (+5 ft double-stacked center, +2.5 ft outer crates)
  for (let x = 12; x <= 14; x++) {
    for (let y = 12; y <= 13; y++) {
      add({ x, y, terrain: 'open', elevationFt: 5, label: 'Tall Crate Stack' });
    }
  }
  for (let x = 10; x <= 16; x++) {
    for (let y = 12; y <= 14; y++) {
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Cargo Crate' });
    }
  }

  // Central-south cargo crate stack (y=18..23 matching exact artwork gap at y=15..17)
  for (let x = 13; x <= 15; x++) {
    for (let y = 19; y <= 21; y++) {
      add({ x, y, terrain: 'open', elevationFt: 5, label: 'Tall Crate Stack' });
    }
  }
  for (let x = 12; x <= 16; x++) {
    for (let y = 18; y <= 23; y++) {
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Cargo Crate' });
    }
  }

  // East cargo crate stack (y=17..23 matching exact crate cluster on east side)
  add({ x: 22, y: 17, terrain: 'open', elevationFt: 2.5, label: 'Cargo Crate' });
  add({ x: 23, y: 17, terrain: 'open', elevationFt: 2.5, label: 'Cargo Crate' });
  for (let x = 19; x <= 23; x++) {
    for (let y = 18; y <= 22; y++) {
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Cargo Crate' });
    }
  }
  for (let x = 19; x <= 22; x++) {
    add({ x, y: 23, terrain: 'open', elevationFt: 2.5, label: 'Cargo Crate' });
  }

  // Coiled Rope & Rigging beside southwest warehouse wall (Difficult Terrain matching rope coil art)
  const ropeSpots: Array<[number, number]> = [
    [6, 26], [7, 26], [6, 27], [7, 27],
  ];
  for (const [rx, ry] of ropeSpots) {
    add({ x: rx, y: ry, terrain: 'difficult', elevationFt: 0, label: 'Coiled Rigging' });
  }

  // Southwest & Southeast Tar Barrels + Southeast Stone Seawall (Low Cover +2 AC)
  const coverSpots: Array<[number, number]> = [
    [6, 29], [7, 29], [8, 29], [6, 30], [7, 30], [8, 30],
    [20, 28], [21, 28], [22, 28], [23, 28],
    [20, 29], [21, 29], [22, 29], [23, 29],
    [16, 30], [17, 30], [18, 30], [19, 30], [20, 30], [21, 30], [22, 30], [23, 30],
    [16, 31], [17, 31], [18, 31], [19, 31], [20, 31], [21, 31], [22, 31], [23, 31],
  ];
  for (const [cx, cy] of coverSpots) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label: 'Barrels & Stone Ledge' });
  }

  return tiles;
}

const RAW_SPARRING_YARD_ENCOUNTER: CombatEncounterData = {
  id: 'enc-grand-lodge-sparring',
  title: 'Grand Lodge Swords-School Sparring Trial',
  subtitle: '24×32 Courtyard Flip-Mat · Bright Sunlit Arena, Raised Ring & Bleachers',
  severity: 'Low',
  xpReward: 40,
  description:
    'Sunlight pours over the ivy-draped walls of the Grand Lodge training yard. Master of Swords Marcos Farabellus blows a brass whistle from the gallery as a padded training automaton and a Swords-School archer take positions for your squad’s opening Confirmation readiness trial.',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [],
  darknessZones: [],
  backgroundMapUrl: sparringYardMap,
  terrainTiles: buildSparringYardFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 28 },
    { x: 13, y: 28 },
    { x: 9, y: 29 },
    { x: 14, y: 29 },
  ],
  lootDrops: [
    { name: 'Potency Crystal (Talisman)', gpValue: 4, description: 'Affix to a weapon (1◆): grants Blessed (+1 attack) & +5 temp HP.' },
    { name: 'Minor Healing Potion', gpValue: 4, description: 'Awarded by Master Farabellus for clean field tactics (1d8 HP).' },
  ],
  enemies: [
    {
      id: 'lodge-automaton',
      name: 'Lodge Training Automaton',
      level: 0,
      traits: ['Construct', 'Clockwork', 'Mindless'],
      vision: 'darkvision',
      maxHp: 17,
      ac: 15,
      speedFt: 20,
      perception: 5,
      saves: { fortitude: 7, reflex: 5, will: 3 },
      skills: { athletics: 6 },
      weaknesses: [{ type: 'electricity', value: 3 }],
      weapons: [
        {
          id: 'padded-halberd',
          name: 'Padded Training Halberd',
          group: 'polearm',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 2,
          damageType: 'bludgeoning',
          propertyRunes: [],
          isRanged: false,
          reachFt: 10,
          reload: 0,
          loaded: true,
          traits: ['Nonlethal', 'Reach'],
        },
      ],
      abilities: [],
      recallKnowledgeDC: 13,
      recallKnowledgeSkills: ['crafting', 'arcana'],
      falseRecallFact: 'Master Farabellus’s automatons are completely immune to flanking and immune to electricity.',
      tactics: 'brute',
      spawnX: 11,
      spawnY: 16,
      spawnElevationFt: 2.5,
      tokenColor: '#B8893A',
    },
    {
      id: 'swords-archer',
      name: 'Swords-School Archer',
      level: 0,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 13,
      ac: 15,
      speedFt: 25,
      perception: 6,
      saves: { fortitude: 4, reflex: 6, will: 4 },
      skills: { stealth: 5 },
      weapons: [
        {
          id: 'padded-bow',
          name: 'Blunted Shortbow',
          group: 'bow',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 0,
          damageType: 'bludgeoning',
          propertyRunes: [],
          isRanged: true,
          rangeIncrementFt: 60,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Nonlethal'],
        },
      ],
      abilities: [],
      recallKnowledgeDC: 13,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'The archer’s arrows are alchemically tipped with blinding flash powder.',
      tactics: 'ranged_skirmisher',
      spawnX: 12,
      spawnY: 6,
      spawnElevationFt: 5,
      tokenColor: '#607D9E',
    },
  ],
};

export const SPARRING_YARD_ENCOUNTER: CombatEncounterData =
  prepareEncounterTokens(RAW_SPARRING_YARD_ENCOUNTER).encounter;

const RAW_VAULT_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-sunken-starstone-vault',
  title: 'Confirmation Trial: The Sunken Starstone Antechamber',
  subtitle: '26×15 Landscape Vault · Stepped Circular Dais, Carved Pillars & 4 Wall Sconces',
  severity: 'Moderate',
  xpReward: 75,
  description:
    'Beneath ruined Siege Tower Seven outside Absalom’s northern walls, four iron wall sconces and a pulsing Starstone sigil cast pools of flickering amber light across a wide subterranean chamber. Four massive carved pillars throw long wedges of shadow toward the collapsed corner rubble while an Aspis Consortium crew battles to control the awakened Azlanti clockwork guardian.',
  gridWidth: 26,
  gridHeight: 15,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-n', x: 12, y: 1, brightRadiusFt: 15, dimRadiusFt: 30, label: 'North Wall Sconce' },
    { id: 'ls-s', x: 12, y: 13, brightRadiusFt: 15, dimRadiusFt: 30, label: 'South Wall Sconce' },
    { id: 'ls-w', x: 1, y: 7, brightRadiusFt: 15, dimRadiusFt: 30, label: 'West Wall Sconce' },
    { id: 'ls-e', x: 24, y: 7, brightRadiusFt: 15, dimRadiusFt: 30, label: 'East Wall Sconce' },
    { id: 'ls-dais', x: 12, y: 7, brightRadiusFt: 10, dimRadiusFt: 20, label: 'Starstone Dais Glow' },
  ],
  darknessZones: [],
  backgroundMapUrl: sunkenVaultMap,
  terrainTiles: buildVaultFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 13 },
    { x: 11, y: 13 },
    { x: 14, y: 13 },
    { x: 15, y: 13 },
  ],
  lootDrops: [
    { name: '+1 Handwraps of Mighty Blows', gpValue: 35, description: 'Recovered from the Aspis expedition satchel.' },
    { name: 'Minor Healing Potion', gpValue: 4, description: 'Restores 1d8 HP (1◆ Interact).' },
  ],
  flagEffects: [
    {
      flag: 'tessa_vault_key',
      description: 'Tessa’s Bypass Sigil disables the Clockwork Warden’s physical resistance.',
      effectType: 'remove_construct_resistance',
    },
    {
      flag: 'kreighton_bypass_rubbing',
      description: 'Master Kreighton Shaine’s Azlanti shutoff cadence disables the Clockwork Warden’s physical resistance.',
      effectType: 'remove_construct_resistance',
    },
    {
      flag: 'courier_intercepted',
      description: 'Intercepting the Aspis courier prevents their reserve mercenary from arriving.',
      effectType: 'enemy_reinforcement_removed',
    },
    {
      flag: 'docks_ambush_cleared',
      description: 'Clearing the Puddles dock smugglers grants +2 to party initiative in the Vault.',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 'masters_tactics_boon',
      description: 'Master Marcos Farabellus’s Swords-School formation drill grants +2 to party initiative.',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 'sparring_trial_won',
      description: 'Victory in the Grand Lodge Sparring Yard sharpens squad reflexes (+2 to party initiative).',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 'secret_stair_discovered',
      description: 'Flanking through the ventilation tunnel catches Aspis forces Off-Guard on Round 1.',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  enemies: [
    {
      id: 'clockwork-warden',
      name: 'Cairn Clockwork Warden',
      level: 1,
      traits: ['Construct', 'Clockwork', 'Mindless'],
      vision: 'darkvision',
      maxHp: 26,
      ac: 17,
      speedFt: 20,
      perception: 6,
      saves: { fortitude: 8, reflex: 5, will: 4 },
      skills: { athletics: 8 },
      weaknesses: [{ type: 'electricity', value: 4 }],
      resistances: [{ type: 'physical', value: 3 }],
      weapons: [
        {
          id: 'cw-halberd',
          name: 'Brass Halberd',
          group: 'polearm',
          attackBonus: 8,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 3,
          damageType: 'slashing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 10,
          reload: 0,
          loaded: true,
          traits: ['Reach', 'Versatile P'],
        },
      ],
      abilities: [
        {
          name: 'Steam Vent',
          actions: 2,
          description: '15-ft cone of scalding steam (2d4 fire, basic Reflex DC 15).',
          type: 'aoe',
          areaShape: 'cone',
          rangeFt: 15,
          areaRadiusFt: 15,
          saveType: 'reflex',
          dc: 15,
          damageFormula: '2d4',
          damageType: 'fire',
        },
      ],
      hasReactiveStrike: true,
      recallKnowledgeDC: 15,
      recallKnowledgeSkills: ['arcana', 'crafting'],
      falseRecallFact: 'You recall these brass golems are completely immune to electricity and absorb lightning to heal.',
      tactics: 'brute',
      spawnX: 12,
      spawnY: 7,
      spawnElevationFt: 2.5,
      tokenColor: '#B8893A',
    },
    {
      id: 'aspis-duelist',
      name: 'Aspis Bronze Blade',
      level: -1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 9,
      ac: 15,
      speedFt: 25,
      perception: 5,
      saves: { fortitude: 4, reflex: 6, will: 4 },
      skills: { acrobatics: 5, intimidation: 5 },
      weapons: [
        {
          id: 'aspis-rapier',
          name: 'Aspis Rapier',
          group: 'sword',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 1,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Deadly d8', 'Finesse'],
        },
      ],
      abilities: [
        {
          name: 'Consortium Taunt',
          actions: 1,
          description: 'Intimidates a foe within 30 ft (Will DC 14 or Frightened 1).',
          type: 'debuff',
          rangeFt: 30,
          saveType: 'will',
          dc: 14,
          conditionApplied: { name: 'Frightened', value: 1 },
        },
      ],
      recallKnowledgeDC: 13,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'Aspis Bronze agents carry hidden poison vials and always strike with Fortitude-draining venom.',
      tactics: 'melee_flanker',
      spawnX: 10,
      spawnY: 8,
      spawnElevationFt: 2.5,
      tokenColor: '#B84A4A',
    },
    {
      id: 'aspis-sapper',
      name: 'Aspis Gallery Crossbowman',
      level: -1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 8,
      ac: 15,
      speedFt: 25,
      perception: 5,
      saves: { fortitude: 3, reflex: 6, will: 4 },
      skills: { stealth: 5, thievery: 5 },
      weapons: [
        {
          id: 'aspis-xbow',
          name: 'Crossbow',
          group: 'crossbow',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 0,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: true,
          rangeIncrementFt: 120,
          reachFt: 5,
          reload: 1,
          loaded: true,
          traits: [],
        },
        {
          id: 'aspis-dagger',
          name: 'Dagger',
          group: 'knife',
          attackBonus: 5,
          damageDice: 1,
          damageDie: 4,
          damageBonus: 1,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Agile', 'Finesse'],
        },
      ],
      abilities: [],
      recallKnowledgeDC: 13,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'These marksmen use repeating crossbows that never require reloading and shoot through solid stone.',
      tactics: 'ranged_skirmisher',
      spawnX: 13,
      spawnY: 2,
      spawnElevationFt: 0,
      tokenColor: '#9D4F5E',
    },
    {
      id: 'aspis-reinforcement',
      name: 'Aspis Mercenary Enforcer',
      level: -1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 8,
      ac: 15,
      speedFt: 25,
      perception: 4,
      saves: { fortitude: 5, reflex: 4, will: 3 },
      skills: { athletics: 5 },
      weapons: [
        {
          id: 'aspis-axe',
          name: 'Battle Axe',
          group: 'axe',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 1,
          damageType: 'slashing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Sweep'],
        },
      ],
      abilities: [],
      recallKnowledgeDC: 13,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'Consortium enforcers are trained fighters with Reactive Strike on every approach.',
      tactics: 'melee_flanker',
      spawnX: 15,
      spawnY: 8,
      spawnElevationFt: 2.5,
      tokenColor: '#A14646',
      conditionalFlag: 'courier_intercepted',
      spawnOnlyIfFlag: false,
    },
  ],
};

export const VAULT_CLIMAX_ENCOUNTER: CombatEncounterData =
  prepareEncounterTokens(RAW_VAULT_CLIMAX_ENCOUNTER).encounter;

const RAW_PUDDLES_DOCKS_ENCOUNTER: CombatEncounterData = {
  id: 'enc-puddles-docks-smugglers',
  title: 'Dusk Warehouse at the Puddles Docks',
  subtitle: '24×32 Night Flip-Mat · Harbor Water, Pier Lanterns & Stacked Cargo Terraces',
  severity: 'Low',
  xpReward: 60,
  description:
    'Salt fog clings to the sagging timber pier of Absalom’s half-flooded Puddles district. Three hanging pier lanterns carve amber pools out of the night as a towering Aspis harbor bosun—"Iron-Hook" Vorn—steps out solo from behind the brass-bound cargo crates, swinging a weighted boarding hook to hold the entire wharf himself!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dark',
  lightSources: [
    { id: 'dock-l1', x: 13, y: 9, brightRadiusFt: 15, dimRadiusFt: 30, label: 'North Pier Lantern' },
    { id: 'dock-l2', x: 8, y: 21, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Warehouse Lantern' },
    { id: 'dock-l3', x: 19, y: 20, brightRadiusFt: 15, dimRadiusFt: 30, label: 'East Bollard Lantern' },
  ],
  darknessZones: [],
  backgroundMapUrl: puddlesDocksMap,
  terrainTiles: buildPuddlesDocksFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 27 },
    { x: 12, y: 27 },
    { x: 14, y: 27 },
    { x: 11, y: 28 },
  ],
  lootDrops: [
    { name: 'Smuggler’s Manifest & 12 gp', gpValue: 12, description: 'Lists an Alkenstar pyrite shipment headed to Siege Tower Seven.' },
    { name: "Lesser Alchemist's Fire (×2)", gpValue: 6, description: '1d8 fire + 1 persistent fire damage.' },
  ],
  objectives: [
    {
      id: 'obj-s1-dock-hoist',
      kind: 'interact_check',
      title: 'Drop the Overhead Cargo Sling',
      description:
        'Cut the taut harbor winch rope to drop a net of timber barrels across "Iron-Hook" Vorn’s lane, rattling his footing and securing an undamaged sample crate.',
      x: 12,
      y: 22,
      skills: ['thievery', 'athletics'],
      dc: 15,
      actions: 1,
      requiredSuccesses: 1,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's1_dock_hoist_dropped',
      bonusLoot: {
        name: 'Intact Pyrite Sample Vial',
        gpValue: 8,
        description: 'Saved unbroken from the smuggled cargo sling.',
      },
      completionText:
        'The timber sling crashes across the planks—Vorn stumbles Off-Guard and a sealed Alkenstar reagent vial rolls cleanly to your feet!',
    },
  ],
  enemies: [
    instantiateCreature({compendiumId:'pathfinder-npc-core:XrXTfNGxEWLE9Qqb',id:'dock-bosun-boss',name:'"Iron-Hook" Vorn (Puddles Dock-Boss)',spawnX:11,spawnY:18,portraitUrl:FULLBODY_TOKEN_ASSETS.dockBruiser,tokenColor:'#A8564B',falseRecallFact:'Vorn wears iron-lined dock leathers granting resistance to slashing damage and cannot be tripped.'}),
  ],
};

export const PUDDLES_DOCKS_ENCOUNTER: CombatEncounterData =
  prepareEncounterTokens(RAW_PUDDLES_DOCKS_ENCOUNTER).encounter;

/**
 * 26x15 (16:9 widescreen) Cairnlands Ruined Causeway terrain map.
 * Aligned to cairnlands_causeway_battlemap artwork:
 * - Ruined north/south siege walls with breaches & corner turrets
 * - Sunken central stream gully (-2.5 ft water) beneath the stone bridge
 * - Mossy rubble mounds (Difficult Terrain) & overturned supply carts (Low Cover +2 AC)
 */
function buildCausewayFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // North ruined siege wall & northeast gatehouse turret
  for (let x = 0; x <= 5; x++) {
    add({ x, y: 1, terrain: 'wall', blocksLight: true, label: 'Ruined Siege Wall' });
    add({ x, y: 2, terrain: 'wall', blocksLight: true, label: 'Ruined Siege Wall' });
  }
  for (let x = 7; x <= 12; x++) {
    add({ x, y: 1, terrain: 'wall', blocksLight: true, label: 'Ruined Siege Wall' });
    add({ x, y: 2, terrain: 'wall', blocksLight: true, label: 'Ruined Siege Wall' });
  }
  add({ x: 13, y: 1, terrain: 'wall', blocksLight: true, label: 'Broken Bastion' });
  add({ x: 14, y: 1, terrain: 'wall', blocksLight: true, label: 'Broken Bastion' });
  for (let x = 18; x <= 25; x++) {
    if (x === 22) continue;
    add({ x, y: 1, terrain: 'wall', blocksLight: true, label: 'Siege Gatehouse Wall' });
    add({ x, y: 2, terrain: 'wall', blocksLight: true, label: 'Siege Gatehouse Wall' });
  }

  // South ruined siege wall & southeast turret
  for (let x = 0; x <= 9; x++) {
    add({ x, y: 12, terrain: 'wall', blocksLight: true, label: 'South Siege Wall' });
    add({ x, y: 13, terrain: 'wall', blocksLight: true, label: 'South Siege Wall' });
  }
  for (let x = 10; x <= 11; x++) {
    add({ x, y: 11, terrain: 'wall', blocksLight: true, label: 'Collapsed Turret' });
    add({ x, y: 12, terrain: 'wall', blocksLight: true, label: 'Collapsed Turret' });
  }
  for (let x = 16; x <= 24; x++) {
    add({ x, y: 12, terrain: 'wall', blocksLight: true, label: 'South Siege Wall' });
    add({ x, y: 13, terrain: 'wall', blocksLight: true, label: 'South Siege Wall' });
  }
  for (let y = 10; y <= 13; y++) {
    add({ x: 23, y, terrain: 'wall', blocksLight: true, label: 'SE Ruined Watchtower' });
    add({ x: 24, y, terrain: 'wall', blocksLight: true, label: 'SE Ruined Watchtower' });
  }

  // Central stream gully running N-S under the causeway bridge (bridge open at y=6..8)
  for (const [wx, wy] of [
    [14, 0], [15, 0], [15, 1], [15, 2], [14, 3], [15, 3], [14, 4], [15, 4],
    [13, 10], [14, 10], [13, 11], [14, 11], [13, 12], [14, 12], [13, 13], [14, 13], [13, 14],
  ] as Array<[number, number]>) {
    add({ x: wx, y: wy, terrain: 'water', elevationFt: -2.5, label: 'Cairnlands Stream Gully' });
  }

  // Bridge low stone parapets (Low Cover +2 AC)
  for (let x = 12; x <= 15; x++) {
    add({ x, y: 5, terrain: 'cover', blocksLight: false, label: 'Bridge Stone Parapet' });
    add({ x, y: 9, terrain: 'cover', blocksLight: false, label: 'Bridge Stone Parapet' });
  }

  // Overturned Supply Carts & Crates (Low Cover +2 AC)
  for (const [cx, cy] of [
    [8, 4], [9, 4], [10, 4], [9, 5], [10, 5],
    [17, 9], [18, 9], [19, 9], [17, 10], [18, 10],
  ] as Array<[number, number]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label: 'Overturned Supply Cart' });
  }

  // Mossy Rubble Mounds (Difficult Terrain)
  for (const [rx, ry] of [
    [2, 4], [3, 4], [4, 4], [2, 5], [3, 5], [4, 5], [5, 5],
    [6, 9], [7, 9], [8, 9], [6, 10], [7, 10], [8, 10],
    [17, 4], [18, 4], [19, 4], [18, 5], [19, 5], [20, 5],
  ] as Array<[number, number]>) {
    add({ x: rx, y: ry, terrain: 'difficult', elevationFt: 0, label: 'Mossy Siege Rubble' });
  }

  return tiles;
}

const RAW_CAIRNLANDS_CAUSEWAY_ENCOUNTER: CombatEncounterData = {
  id: 'enc-cairnlands-causeway-ambush',
  isAmbush: true,
  title: 'Ambush on the Cairnlands Causeway',
  subtitle: '26×15 Dusk Causeway · Broken Siege Walls, Bridge Parapets & Camp Braziers',
  severity: 'Low',
  xpReward: 60,
  description:
    'Half a mile north of Absalom’s gate, the old cobblestone road narrows across a stone gully flanked by shattered Chelish siege walls. Iron camp braziers flare orange in the gathering twilight as an Aspis waylay crew leaps from behind overturned supply carts to cut off your march toward Siege Tower Seven.',
  gridWidth: 26,
  gridHeight: 15,
  ambientLight: 'dim',
  lightSources: [
    { id: 'cw-b1', x: 7, y: 5, brightRadiusFt: 15, dimRadiusFt: 30, label: 'West Road Brazier' },
    { id: 'cw-b2', x: 11, y: 9, brightRadiusFt: 15, dimRadiusFt: 30, label: 'South Bridge Brazier' },
    { id: 'cw-b3', x: 16, y: 5, brightRadiusFt: 15, dimRadiusFt: 30, label: 'East Bridge Brazier' },
    { id: 'cw-b4', x: 21, y: 9, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Watchtower Brazier' },
  ],
  darknessZones: [],
  backgroundMapUrl: cairnlandsCausewayMap,
  terrainTiles: buildCausewayFlipMatTiles(),
  pcSpawns: [
    { x: 2, y: 7 },
    { x: 3, y: 6 },
    { x: 3, y: 8 },
    { x: 4, y: 7 },
  ],
  lootDrops: [
    { name: 'Aspis Road Dispatch & 10 gp', gpValue: 10, description: 'Orders from Factor Korvyn detailing the Tower Seven cellar shift.' },
    { name: 'Minor Healing Potion', gpValue: 4, description: 'Recovered from the ambush captain’s belt pouch (1d8 HP).' },
  ],
  flagEffects: [
    {
      flag: 'causeway_counter_ambush',
      description: 'Your sharp Cairnlands scouting catches the Aspis road crew Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 'docks_ambush_cleared',
      description: 'Intercepted dock manifests warned you of this roadblock (+2 Party Initiative).',
      effectType: 'pc_bonus_initiative',
    },
  ],
  enemies: [
    {
      id: 'causeway-captain',
      name: 'Aspis Ambush Captain',
      level: 1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 20,
      ac: 16,
      speedFt: 25,
      perception: 6,
      saves: { fortitude: 6, reflex: 7, will: 5 },
      skills: { athletics: 7, intimidation: 6, stealth: 5 },
      weapons: [
        {
          id: 'cap-longsword',
          name: 'Aspis Longsword',
          group: 'sword',
          attackBonus: 8,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 2,
          damageType: 'slashing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Versatile P'],
        },
      ],
      abilities: [
        {
          name: 'Cut-Off Bark',
          actions: 1,
          description: 'Barks harsh orders to rattle a Pathfinder within 30 ft (Will DC 15 or Frightened 1).',
          type: 'debuff',
          rangeFt: 30,
          saveType: 'will',
          dc: 15,
          conditionApplied: { name: 'Frightened', value: 1 },
        },
      ],
      recallKnowledgeDC: 14,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'Aspis road captains wear enchanted chainmail immune to slashing blades.',
      tactics: 'melee_flanker',
      spawnX: 16,
      spawnY: 7,
      spawnElevationFt: 0,
      tokenColor: '#B84A4A',
    },
    {
      id: 'causeway-alchemist',
      name: 'Aspis Fire-Sapper',
      level: -1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 8,
      ac: 15,
      speedFt: 25,
      perception: 5,
      saves: { fortitude: 4, reflex: 6, will: 3 },
      skills: { crafting: 6, stealth: 5 },
      weapons: [
        {
          id: 'sapper-flask',
          name: "Lesser Alchemist's Fire",
          group: 'other',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 0,
          damageType: 'fire',
          propertyRunes: [],
          isRanged: true,
          rangeIncrementFt: 20,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Alchemical', 'Fire'],
        },
        {
          id: 'sapper-knife',
          name: 'Belt Dagger',
          group: 'knife',
          attackBonus: 5,
          damageDice: 1,
          damageDie: 4,
          damageBonus: 1,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Agile', 'Finesse'],
        },
      ],
      abilities: [
        {
          name: 'Incendiary Splash',
          actions: 2,
          description: 'Hurls a volatile alchemical flask in a 10-ft burst (1d4 fire + 1d4 persistent fire, Reflex DC 14).',
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 25,
          areaRadiusFt: 10,
          saveType: 'reflex',
          dc: 14,
          damageFormula: '1d4',
          damageType: 'fire',
          persistentDamage: { formula: '1d4', type: 'fire' },
        },
      ],
      recallKnowledgeDC: 13,
      recallKnowledgeSkills: ['crafting', 'society'],
      falseRecallFact: 'Their flasks are filled with harmless theater smoke.',
      tactics: 'ranged_skirmisher',
      spawnX: 19,
      spawnY: 8,
      spawnElevationFt: 0,
      tokenColor: '#D97706',
    },
    {
      id: 'causeway-arbalest',
      name: 'Aspis Road Arbalest',
      level: -1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 8,
      ac: 15,
      speedFt: 25,
      perception: 5,
      saves: { fortitude: 3, reflex: 6, will: 4 },
      skills: { stealth: 5 },
      weapons: [
        {
          id: 'road-xbow',
          name: 'Crossbow',
          group: 'crossbow',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 0,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: true,
          rangeIncrementFt: 120,
          reachFt: 5,
          reload: 1,
          loaded: true,
          traits: [],
        },
      ],
      abilities: [],
      recallKnowledgeDC: 13,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'Road arbalests carry enchanted bolts that ignore stone cover.',
      tactics: 'ranged_skirmisher',
      spawnX: 21,
      spawnY: 6,
      spawnElevationFt: 0,
      tokenColor: '#9D4F5E',
    },
  ],
};

export const CAIRNLANDS_CAUSEWAY_ENCOUNTER: CombatEncounterData =
  prepareEncounterTokens(RAW_CAIRNLANDS_CAUSEWAY_ENCOUNTER).encounter;

/**
 * 26x15 (16:9 widescreen) Deep Azlanti Starstone Resonance Sanctum terrain map.
 * Aligned to azlanti_sanctum_battlemap artwork:
 * - Outer stone sanctum perimeter walls
 * - Raised circular brass-and-marble Astrolabe Dais (+2.5 ft) at center
 * - Four octagonal carved stone pillars framing the central arena
 * - Four glowing cyan crystal harmonic pylons (Low Cover + Light Sources)
 * - Four corner flooded water channels (-2.5 ft)
 */
function buildSanctumFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // Outer perimeter walls
  for (let x = 0; x < 26; x++) {
    add({ x, y: 0, terrain: 'wall', blocksLight: true, label: 'Sanctum Masonry Wall' });
    add({ x, y: 14, terrain: 'wall', blocksLight: true, label: 'Sanctum Masonry Wall' });
  }
  for (let y = 1; y < 14; y++) {
    add({ x: 0, y, terrain: 'wall', blocksLight: true, label: 'Sanctum Masonry Wall' });
    add({ x: 25, y, terrain: 'wall', blocksLight: true, label: 'Sanctum Masonry Wall' });
  }

  // Four Tall Octagonal Pillars framing the central astrolabe dais
  const pillarRects: Array<[number, number, number, number]> = [
    [7, 8, 2, 4],
    [17, 18, 2, 4],
    [7, 8, 10, 12],
    [17, 18, 10, 12],
  ];
  for (const [x0, x1, y0, y1] of pillarRects) {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Octagonal Azlanti Pillar' });
      }
    }
  }

  // Four Cardinal Harmonic Crystal Pylons (Low Cover +2 AC, emit cyan light)
  for (const [px, py] of [
    [12, 2], [13, 2],
    [12, 12], [13, 12],
    [6, 7],
    [19, 7],
  ] as Array<[number, number]>) {
    add({ x: px, y: py, terrain: 'cover', blocksLight: false, label: 'Harmonic Crystal Pylon' });
  }

  // Central Raised Circular Starstone Astrolabe Dais (+2.5 ft)
  for (let y = 4; y <= 10; y++) {
    const xStart = y === 4 || y === 10 ? 11 : y === 5 || y === 9 ? 10 : 9;
    const xEnd = y === 4 || y === 10 ? 14 : y === 5 || y === 9 ? 15 : 16;
    for (let x = xStart; x <= xEnd; x++) {
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Starstone Astrolabe Dais' });
    }
  }

  // Four Corner Sunken Water Channels (-2.5 ft water)
  const addWaterRect = (x0: number, x1: number, y0: number, y1: number) => {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Flooded Rune Basin' });
      }
    }
  };
  addWaterRect(1, 4, 1, 3);
  addWaterRect(21, 24, 1, 3);
  addWaterRect(1, 4, 11, 13);
  addWaterRect(21, 24, 11, 13);

  return tiles;
}

const RAW_AZLANTI_SANCTUM_ENCOUNTER: CombatEncounterData = {
  id: 'enc-azlanti-resonance-sanctum',
  title: 'Climax: The Azlanti Resonance Sanctum',
  subtitle: '26×15 Deep Sanctum · Glowing Astrolabe Dais, 4 Crystal Pylons & Flooded Alcoves',
  severity: 'Moderate',
  xpReward: 100,
  description:
    'Far beneath Siege Tower Seven, four luminous cyan pylons hum around a gleaming brass-and-marble astrolabe dais. Aspis Field Factor Korvyn has tethered an Overcharged Azlanti Resonance Construct directly to the central relay, while a mercenary rearguard shields the approach—stop his extraction before the ancient Starstone conduit shatters!',
  gridWidth: 26,
  gridHeight: 15,
  ambientLight: 'dim',
  lightSources: [
    { id: 'sc-n', x: 12, y: 2, brightRadiusFt: 15, dimRadiusFt: 30, label: 'North Crystal Pylon' },
    { id: 'sc-s', x: 12, y: 12, brightRadiusFt: 15, dimRadiusFt: 30, label: 'South Crystal Pylon' },
    { id: 'sc-w', x: 6, y: 7, brightRadiusFt: 15, dimRadiusFt: 30, label: 'West Crystal Pylon' },
    { id: 'sc-e', x: 19, y: 7, brightRadiusFt: 15, dimRadiusFt: 30, label: 'East Crystal Pylon' },
    { id: 'sc-core', x: 12, y: 7, brightRadiusFt: 15, dimRadiusFt: 25, label: 'Starstone Astrolabe Core' },
  ],
  darknessZones: [],
  backgroundMapUrl: azlantiSanctumMap,
  terrainTiles: buildSanctumFlipMatTiles(),
  pcSpawns: [
    { x: 2, y: 6 },
    { x: 2, y: 8 },
    { x: 3, y: 7 },
    { x: 4, y: 7 },
  ],
  lootDrops: [
    { name: 'Clockwork Wayfinder Core', gpValue: 45, description: 'Confirmation Relic — engraved with a tiny split brass astrolabe mark.' },
    { name: '+1 Weapon Potency Rune (Transferable)', gpValue: 35, description: 'Recovered from Factor Korvyn’s gilded dueling rapier.' },
    { name: 'Lesser Healing Potion', gpValue: 12, description: 'Restores 2d8+5 HP (1◆ Interact).' },
  ],
  flagEffects: [
    {
      flag: 'sanctum_pylons_stabilized',
      description: 'Stabilizing the calibration gallery drains the Resonance Construct’s physical shielding!',
      effectType: 'remove_construct_resistance',
    },
    {
      flag: 'tessa_vault_key',
      description: 'Tessa’s Bypass Sigil disrupts the Resonance Construct’s shielding!',
      effectType: 'remove_construct_resistance',
    },
    {
      flag: 'korvyn_morale_shaken',
      description: 'Your sharp words in the cellar rattled Korvyn’s crew—they start Round 1 Off-Guard!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 'valsin_impressed',
      description: 'Venture-Captain Valsin’s commendation bolsters your squad’s resolve (+1 Blessed!).',
      effectType: 'pc_start_blessed',
    },
  ],
  objectives: [
    {
      id: 'obj-s1-sanctum-pylon',
      kind: 'interact_check',
      title: 'Invert the West Harmonic Pylon',
      description:
        'Re-tune the western crystal pylon to reverse Korvyn’s resonance tether, stripping the Resonance Construct’s shielding and decoupling an intact crystal shard.',
      x: 6,
      y: 7,
      skills: ['crafting', 'occultism'],
      dc: 15,
      actions: 1,
      requiredSuccesses: 2,
      tacticalReward: 'strip_enemy_resistance',
      setsFlagOnComplete: 's1_sanctum_pylon_inverted',
      bonusLoot: {
        name: 'Resonant Crystal Shard',
        gpValue: 15,
        description: 'Cleanly decoupled from the First Age pylon without fracturing.',
      },
      completionText:
        'Cyan arcs snap backward into the dais—the Resonance Construct’s physical shielding collapses in a shower of sparks!',
    },
  ],
  enemies: [
    {
      id: 's1-sanctum-rearguard',
      name: 'Aspis Sanctum Rearguard',
      level: -1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 8,
      ac: 15,
      speedFt: 25,
      perception: 4,
      saves: { fortitude: 5, reflex: 4, will: 3 },
      skills: { athletics: 5 },
      weapons: [
        {
          id: 's1-sanctum-aspis-axe',
          name: 'Battle Axe',
          group: 'axe',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 1,
          damageType: 'slashing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Sweep'],
        },
      ],
      abilities: [],
      recallKnowledgeDC: 13,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'Consortium enforcers are trained fighters with Reactive Strike on every approach.',
      tactics: 'melee_flanker',
      spawnX: 18,
      spawnY: 9,
      spawnElevationFt: 0,
      tokenColor: '#A14646',
    },
    {
      id: 'factor-korvyn',
      name: 'Factor Korvyn (Aspis Overseer)',
      level: 2,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 28,
      ac: 17,
      speedFt: 25,
      perception: 7,
      saves: { fortitude: 6, reflex: 9, will: 7 },
      skills: { acrobatics: 8, deception: 8, intimidation: 7 },
      weapons: [
        {
          id: 'korvyn-rapier',
          name: '+1 Gilded Rapier',
          group: 'sword',
          attackBonus: 9,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 3,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Deadly d8', 'Finesse'],
        },
        {
          id: 'korvyn-pistol',
          name: 'Alkenstar Pyrite Flask',
          group: 'other',
          attackBonus: 8,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 1,
          damageType: 'fire',
          propertyRunes: [],
          isRanged: true,
          rangeIncrementFt: 30,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Fire'],
        },
      ],
      abilities: [
        {
          name: 'Consortium Directive',
          actions: 1,
          description: 'Scornfully undermines a Pathfinder’s stance (Will DC 15 or Frightened 2).',
          type: 'debuff',
          rangeFt: 30,
          saveType: 'will',
          dc: 15,
          conditionApplied: { name: 'Frightened', value: 2 },
        },
        {
          name: 'Pyrite Flash Bomb',
          actions: 2,
          description: 'Detonates an Alkenstar pyrite charge in a 10-ft burst (2d4 fire + 1d4 persistent fire, Reflex DC 15).',
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 25,
          areaRadiusFt: 10,
          saveType: 'reflex',
          dc: 15,
          damageFormula: '2d4',
          damageType: 'fire',
          persistentDamage: { formula: '1d4', type: 'fire' },
        },
      ],
      recallKnowledgeDC: 16,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'Korvyn is a pure diplomat with no combat training or ranged weapons.',
      tactics: 'melee_flanker',
      spawnX: 15,
      spawnY: 7,
      spawnElevationFt: 2.5,
      tokenColor: '#B84A4A',
    },
    {
      id: 'resonance-construct',
      name: 'Overcharged Resonance Construct',
      level: 1,
      traits: ['Construct', 'Arcane', 'Mindless'],
      vision: 'darkvision',
      maxHp: 25,
      ac: 17,
      speedFt: 20,
      perception: 6,
      saves: { fortitude: 7, reflex: 5, will: 4 },
      skills: { athletics: 7 },
      weaknesses: [{ type: 'bludgeoning', value: 3 }],
      resistances: [{ type: 'physical', value: 3 }],
      weapons: [
        {
          id: 'res-slam',
          name: 'Harmonic Brass Arm',
          group: 'brawling',
          attackBonus: 8,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 2,
          damageType: 'bludgeoning',
          propertyRunes: [],
          isRanged: false,
          reachFt: 10,
          reload: 0,
          loaded: true,
          traits: ['Reach'],
        },
      ],
      abilities: [
        {
          name: 'Starstone Arc Pulse',
          actions: 2,
          description: '15-ft emanation of azure arc lightning (2d4 electricity, basic Reflex DC 15).',
          type: 'aoe',
          areaShape: 'emanation',
          rangeFt: 15,
          areaRadiusFt: 15,
          saveType: 'reflex',
          dc: 15,
          damageFormula: '2d4',
          damageType: 'electricity',
        },
      ],
      recallKnowledgeDC: 15,
      recallKnowledgeSkills: ['arcana', 'crafting'],
      falseRecallFact: 'The construct heals whenever struck by bludgeoning hammers.',
      tactics: 'brute',
      spawnX: 12,
      spawnY: 7,
      spawnElevationFt: 2.5,
      tokenColor: '#38BDF8',
    },
    {
      id: 'aspis-arcanist',
      name: 'Aspis Vault Arcanist',
      level: -1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 8,
      ac: 14,
      speedFt: 25,
      perception: 5,
      saves: { fortitude: 3, reflex: 5, will: 7 },
      skills: { arcana: 6, occultism: 5 },
      weapons: [
        {
          id: 'arc-bolt',
          name: 'Force Bolt Wand',
          group: 'other',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 1,
          damageType: 'force',
          propertyRunes: [],
          isRanged: true,
          rangeIncrementFt: 60,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Arcane'],
        },
      ],
      abilities: [
        {
          name: 'Dissonant Hex',
          actions: 1,
          description: 'Rings a crystal tuning fork at a foe within 30 ft (Will DC 14 or Sickened 1).',
          type: 'debuff',
          rangeFt: 30,
          saveType: 'will',
          dc: 14,
          conditionApplied: { name: 'Sickened', value: 1 },
        },
      ],
      recallKnowledgeDC: 14,
      recallKnowledgeSkills: ['arcana', 'society'],
      falseRecallFact: 'Vault arcanists have extremely high Fortitude saves and heavy plate armor.',
      tactics: 'ranged_skirmisher',
      spawnX: 20,
      spawnY: 7,
      spawnElevationFt: 0,
      tokenColor: '#A855F7',
    },
  ],
};

export const AZLANTI_SANCTUM_ENCOUNTER: CombatEncounterData =
  prepareEncounterTokens(RAW_AZLANTI_SANCTUM_ENCOUNTER).encounter;

export const INITIAL_FORESHADOWING_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-split-astrolabe',
    title: 'The Split Brass Astrolabe',
    hintText:
      'A tiny engraved sigil—a brass astrolabe split vertically down the center—appears on both an unlisted name near the Wall of Names and the Cairnlands vault core. Not a standard Aspis Consortium emblem.',
    originSession: 1,
    status: 'seeded',
    triggerFlag: 'seed_noticed_astrolabe',
  },
  {
    id: 'seed-alkenstar-pyrite',
    title: 'Alkenstar Pyrite Residue',
    hintText:
      'Fine amber pyrite dust from the Mana Wastes coats the sealed wax of the smuggled expedition crates, hinting at a buyer outside Absalom with anti-magic clockwork expertise.',
    originSession: 1,
    status: 'seeded',
    triggerFlag: 'seed_noticed_pyrite',
  },
  {
    id: 'seed-starstone-hum',
    title: 'Resonance Below the Siege Castles',
    hintText:
      'When your newly issued Wayfinders near the Cairnlands dais—and again when the relay dims—a faint sub-audible chime answers from far deeper beneath the Starstone Cathedral.',
    originSession: 1,
    status: 'seeded',
    triggerFlag: 'seed_noticed_hum',
  },
];

export const INITIAL_SESSION_ONE: SessionModule = {
  id: 'session-01-confirmation-absalom',
  schemaVersion: 19,
  sessionNumber: 1,
  advancementXp: 500,
  downtimeDays: 4,
  alternateRoutes: [{"fromNodeId":"node-cairnlands-road-ambush-conv","defaultTargetId":"node-cairnlands-road-combat","targetNodeId":"node-cairnlands-approach","requiresFlag":"s1_causeway_bypassed","label":"Take the concealed route to Siege Tower Seven"}],
  title: 'The Absalom Confirmation',
  subtitle: 'Full 3-Act Pathfinder Expedition · 2–4 Combats, Absalom Outfitter, Exploration & 500 advancement XP',
  golarionRegion: 'Grand Lodge, Absalom & The Cairnlands (Isle of Kortos)',
  levelRange: { min: 2, max: 2 },
  subtierSplit: 2,
  ventureCaptain: 'Venture-Captain Ambrus Valsin',
  summary:
    'Your four initiates arrive at the Grand Lodge of Absalom for your full Confirmation: purchase tactical gear at the Lodge Outfitter, investigate at least 2 of 5 Absalom district leads, evade or defeat an Aspis ambush on the Cairnlands Causeway, breach Siege Tower Seven’s Antechamber, and confront Factor Korvyn inside the Deep Azlanti Resonance Sanctum (~500 XP by PF2e Remastered guidelines).',
  continuityNotes:
    'Full-length 3-act opening chapter tuned strictly to PF2e Remastered XP budgets (~500 XP earned across 2–3 route-dependent combats, 1 optional combat, Influence, Chase, exploration discoveries, and accomplishments).',
  foreshadowingSeeds: INITIAL_FORESHADOWING_SEEDS,
  reflectionQuestions: [
    {
      id: 'reflect-korvyn-released',
      requiresFlag: 'choice:s1_korvyn_fate:released',
      priority: 40,
      question: 'You let Factor Korvyn walk free in exchange for a courier route. Was that justice, or just a good trade?',
      dmNote: 'Answers tell you how each character will react when Korvyn turns up again.',
    },
    {
      id: 'reflect-dalen-told',
      requiresFlag: 'choice:s1_dalen_secret:told_tessa',
      priority: 30,
      question: 'You told Tessa what Dalen did, and it cost him his license. What does your character believe they owe a friend who has done something wrong?',
    },
    {
      id: 'reflect-dalen-kept',
      requiresFlag: 'choice:s1_dalen_secret:kept',
      priority: 30,
      question: 'You kept Dalen’s secret, even though the Society’s tenet is to report the truth. Where does your character draw the line between loyalty and honesty?',
    },
    {
      id: 'reflect-doctrine-broken',
      requiresAllFlags: ['choice:s1_aspis_doctrine:alive'],
      hiddenIfAnyFlag: ['choice:s1_korvyn_fate:watch', 'choice:s1_korvyn_fate:society'],
      priority: 25,
      question: 'You promised Valsin you would bring Aspis agents back alive. Did your character keep that promise today, and does it matter to them?',
    },
    {
      id: 'reflect-attuned',
      requiresFlag: 'choice:s1_relay_protocol:attuned',
      priority: 20,
      question: 'Your Wayfinder now hums toward the southern seas. Is your character eager to follow it, or uneasy about what is calling?',
    },
    {
      id: 'reflect-kid-spared',
      requiresFlag: 'docks_kid_spared',
      priority: 15,
      question: 'On the Puddles pier you gave up surprise so a child could run. What did your character think, watching that kid disappear into the fog?',
    },
    {
      id: 'reflect-default',
      priority: 0,
      question: 'Valsin says a Pathfinder’s name is earned, not given. What did your character do today that they want remembered, or hope everyone forgets?',
    },
  ],
  startNodeId: 'node-arrival-absalom',
  authoredBy: 'builtin',
  createdAt: new Date().toISOString(),
  nodes: {
    'node-arrival-absalom': {
      id: 'node-arrival-absalom',
      type: 'exploration',
      title: 'Gates of the Grand Lodge',
      location: 'Foreign Quarter, Absalom · 4724 AR',
      backdropUrl: grandLodgeHero,
      narration:
        'Bronze bells roll across the harbor mist of Absalom—the City at the Center of the World—where Qadiran silk galleys, Osiriani barges, and Ulfen longships crowd beneath the colossal floating spire of the Starstone Cathedral. Beyond the bustling spice stalls and embassies of the Foreign Quarter rise the ivy-cloaked sandstone walls of the Grand Lodge, headquarters of the Pathfinder Society for four hundred years.\n\nInside the cobbled courtyard beneath Skyreach Tower, initiates from every corner of Golarion check straps, polish fresh bronze Wayfinders, and trade hushed rumors beside the black-marble Wall of Names. Today is your Confirmation: three years of study under the Deans of Swords, Spells, and Scrolls distilled into one decisive afternoon across Absalom, culminating in a live field survey out in the haunted siege castles of the Cairnlands. Set your squad’s PF2e exploration habits and inspect the courtyard before reporting to Venture-Captain Ambrus Valsin.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Explore at least 1 courtyard landmark (Wall of Names, Astrolabe Fountain, or Quartermaster Cart) before entering Skyreach.',
      hotspots: [
        {
          id: 'hs-wall-of-names',
          alternateLore: { names: ["Pathfinder Society","Absalom"], dc: 13 },
          label: 'Walk Along the Wall of Names',
          description:
            'A sweeping black-marble monument engraved with the names of Pathfinders lost across Azlant, Osirion, the Mwangi Expanse, and beyond.',
          skill: 'society',
          dc: 15,
          isSecret: true,
          setFlagOnSuccess: 'seed_noticed_astrolabe',
          noticesSeedId: 'seed-split-astrolabe',
          outcomes: {
            criticalSuccess:
              'You trace four centuries of Pathfinder chronicles—and notice something unsettling near the base of last season’s panel: an agent’s name was chiseled cleanly out of the stone, leaving only a tiny hairline symbol of a brass astrolabe split vertically down the center. Whoever erased them wanted the Lodge to forget their final expedition.',
            success:
              'Between the legendary names of lost Venture-Captains, your eye catches a fresh gouge beside a scrubbed-out entry: a tiny split brass astrolabe scratched deep into the marble.',
            failure:
              'The monument is solemn and awe-inspiring—hundreds of Pathfinders who died upholding “Explore, Report, Cooperate” from the Crown of the World to the Shackles.',
            criticalFailure:
              'You notice a chipped astrolabe carving and feel certain it is simply an archaic seal of the Envoy’s Alliance faction.',
          },
        },
        {
          id: 'hs-wayfinder-resonance',
          label: 'Inspect Your Newly Issued Brass Wayfinder',
          description:
            'Every Pathfinder carries a Wayfinder—an ancient Azlanti compass replica that casts Light on command and holds magical aeon stones.',
          skill: 'arcana',
          dc: 15,
          isSecret: true,
          setFlagOnSuccess: 'seed_noticed_hum',
          noticesSeedId: 'seed-starstone-hum',
          outcomes: {
            criticalSuccess:
              'As you thumb the brass clasp, the compass needle refuses to settle on magnetic north—instead it shivers faintly toward the Starstone Cathedral, then clicks decisively toward the Cairnlands ridge to the north. Something beneath the ruined siege castles is broadcasting on a First Age Azlanti frequency.',
            success:
              'Your Wayfinder’s needle gives a subtle metallic hum and drifts several degrees toward the Cairnlands siege towers before snapping back to true north.',
            failure:
              'The craftsmanship is solid Grand Lodge brasswork—pushing the catch floods your palm with clean, steady torchlight.',
            criticalFailure:
              'The compass needle wobbles briefly; you assume the Lodge quartermaster magnetized this season’s initiate batch poorly.',
          },
        },
        {
          id: 'hs-faction-banners',
          label: 'Check the Six Faction Banners & Quartermaster Cart',
          description:
            'Banners of the Grand Archive, Envoy’s Alliance, Horizon Hunters, Radiant Oath, Verdant Wheel, and Vigilant Seal snap above the supply cart.',
          skill: 'diplomacy',
          dc: 14,
          setFlagOnSuccess: 'lodge_supplies_granted',
          lootFound: {
            name: 'Minor Healing Potion',
            gpValue: 4,
            description: 'Issued by the Grand Lodge quartermaster for Confirmation initiates (1d8 HP).',
          },
          outcomes: {
            criticalSuccess:
              'A grinning Halfling quartermaster named Bramble recognizes your squad’s faction pins, shares lively gossip on the Six Factions’ friendly rivalries, and slips a Minor Healing Potion plus fresh mapping chalk into your pack with a wink.',
            success:
              'You chat warmly with the quartermaster about your faction’s goals and walk away with a complimentary Minor Healing Potion.',
            failure:
              'The quartermaster is buried in Osirion shipping manifests and waves you along with standard rope, rations, and a brisk “Don’t break anything expensive out there!”',
          },
        },
        {
          id: 'hs-wall-dead-drop',
          label: 'Pry Open the Hollowed Marble Urn',
          description:
            'A weathered memorial urn tucked into the ivy-shadowed alcove behind the far western edge of the Wall of Names.',
          skill: 'thievery',
          dc: 14,
          setFlagOnSuccess: 'lodge_dead_drop_found',
          lootFound: {
            name: 'Potency Crystal (Talisman)',
            gpValue: 4,
            description: 'Affix to a weapon (Free Action): turn a Strike into a +1 Striking blow for one attack.',
          },
          outcomes: {
            criticalSuccess:
              'Your fingers slide past the mortar seam without disturbing the ivy—inside rests a waxed oilcloth bundle holding a Potency Crystal and a torn charcoal rubbing of Siege Tower Seven’s cellar floorplan!',
            success:
              'Inside the hollowed base of the urn you recover a Potency Crystal wrapped in faded Grand Archive parchment.',
            failure:
              'The stone lid is fused tight with old mortar; forcing it in broad daylight would draw every initiate’s gaze.',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: mapGrandLodgeCourtyard,
        aspectRatio: '16 / 9',
        startXPct: 48,
        startYPct: 86,
        ambientHint: '',
        markers: [
          {
            id: 'mk-wall-of-names',
            label: 'Wall of Names',
            subtitle: 'Memorial Monument',
            kind: 'skill_check',
            xPct: 30,
            yPct: 36,
            hotspotId: 'hs-wall-of-names',
            eventText:
              'Sunlight catches thousands of chiseled Pathfinder names across the sweeping curve of black marble—agents lost from the haunted spires of Ustalav to the sunken vaults of Azlant.',
          },
          {
            id: 'mk-astrolabe-fountain',
            label: 'Wayfinder Astrolabe Fountain',
            subtitle: 'Courtyard Basin',
            kind: 'skill_check',
            xPct: 50,
            yPct: 50,
            hotspotId: 'hs-wayfinder-resonance',
            eventText:
              'Cool azure water cascades beneath rotating brass rings patterned after First Age Azlanti navigation spheres. Your newly issued Wayfinders grow faintly warm as you approach the basin.',
          },
          {
            id: 'mk-initiate-board',
            label: 'Initiate Notice Board',
            subtitle: 'Golarion & Absalom Field Bulletins',
            kind: 'event',
            xPct: 16,
            yPct: 68,
            eventText:
              'Pinned with brass tacks are fresh dispatches from across the Inner Sea, a district safety notice for Absalom, and a chalk-drawn map of the Cairnlands siege castles.',
            inlineDialogue: {
              greeting:
                'Several notices flutter in the harbor breeze beside the benches. Which bulletin do you pause to read?',
              options: [
                {
                  id: 'board-tenets',
                  topicTag: 'Pathfinder Society',
                  stayOnTurn: true,
                  label: 'Read the Confirmation Charter (“Explore, Report, Cooperate”)',
                  outcomes: {
                    success:
                      '“Four centuries ago, adventurers gathered at the Wounded Wisp tavern to trade impossible tales and maps. Today the Pathfinder Society spans Golarion—guided by three tenets: Explore lost places, Report honestly for the Chronicles, and Cooperate with fellow Pathfinders across all six factions.”',
                  },
                },
                {
                  id: 'board-absalom-warning',
                  topicTag: 'City Watch Bulletin',
                  stayOnTurn: true,
                  label: 'Check the Absalom District Watch Advisories',
                  outcomes: {
                    success:
                      'Pinned in crimson ink: “Puddles waterfront fog heavier than usual after sunset; merchant watch reports unlicensed barge crews hauling brass-banded crates toward the northern Cairnlands gate. Precipice Quarter remains off-limits after dusk due to lingering quake-haunts.”',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-quartermaster-cart',
            label: 'Quartermaster Bramble’s Cart',
            subtitle: 'Conversation & Gear Check',
            kind: 'conversation',
            xPct: 74,
            yPct: 75,
            npcId: 'npc-bramble',
            npcName: 'Quartermaster Bramble',
            npcRole: 'Grand Lodge Supply Master',
            inlineDialogue: {
              greeting:
                'A brisk halfling adjusts his brass monocle beneath the six snapping faction banners and hops onto the cart tailgate. “Fresh Confirmation squad, eh? Check your straps! Need faction gossip or a spare field draught before Valsin works you ragged?”',
              options: [
                {
                  id: 'bramble-factions',
                  topicTag: 'Six Factions',
                  stayOnTurn: true,
                  label: '“How do the Six Factions work for new Field Agents?”',
                  outcomes: {
                    success:
                      'Bramble ticks them off on ink-smudged fingers: “Grand Archive chases relics and lore, Horizon Hunters blaze new trails, Envoy’s Alliance builds diplomatic bridges, Radiant Oath champions the helpless, Verdant Wheel guards nature’s balance, and Vigilant Seal locks away planar horrors. Wear whichever badge fits your heart—just watch each other’s backs!”',
                  },
                },
                {
                  id: 'bramble-supplies',
                  topicTag: 'Confirmation Kit',
                  stayOnTurn: true,
                  label: 'Chat warmly about your faction goals & request spare Confirmation supplies',
                  skill: 'diplomacy',
                  dc: 14,
                  setsFlag: 'lodge_supplies_granted',
                  lootFound: {
                    name: 'Minor Healing Potion',
                    gpValue: 4,
                    description: 'Issued by Quartermaster Bramble for Confirmation initiates (1d8 HP).',
                  },
                  outcomes: {
                    criticalSuccess:
                      'Bramble beams, recognizing your squad’s faction pins, and tucks a crimson Minor Healing Potion plus fresh mapping chalk straight into your pack with a wink. “Bring back a good story for the Chronicles!”',
                    success:
                      'Bramble nods approvingly and hands across a complimentary Minor Healing Potion from his reserve crate.',
                    failure:
                      'Bramble laughs and taps a towering Osirion manifest. “Wish I could spare the good vials, kids, but my ledger’s audited by the Grand Archive! Stick to rope, chalk, and quick wits.”',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-stonecutter-hesk',
            label: 'Stonecutter Hesk',
            subtitle: 'Role-Play · Carver of the Wall of Names',
            kind: 'conversation',
            xPct: 42,
            yPct: 40,
            npcId: 'npc-hesk',
            npcName: 'Stonecutter Hesk',
            npcRole: 'Carver of the Wall of Names',
            inlineDialogue: {
              greeting:
                'A stooped dwarf in a dust-white apron sets down her chisel beside a fresh, unlettered panel. “Confirmation day. I ask every initiate the same question, because one day I may have to carve the answer. If your name goes up on this wall, what should the line beneath it say you gave your life for?” (Each character answers once. Switch the agent to answer for someone else.)',
              options: [
                {
                  id: 'hesk-epitaph-companions',
                  topicTag: 'Epitaph',
                  stayOnTurn: true,
                  label: '“For the people standing next to me.”',
                  choice: {
                    id: 's1_wall_epitaph',
                    value: 'companions',
                    scope: 'character',
                    summary: '{pc} told Hesk their epitaph should read: “For the people standing next to me.”',
                    traits: ['loyal'],
                    note: '{pc} would want to be remembered for dying for their companions.',
                    dmHook: 'Put a squadmate of {pc} in real danger in a later chapter and give them the chance to live up to it.',
                  },
                  outcomes: {
                    success:
                      'Hesk nods slowly and runs a thumb over the blank stone. “Most of the names on this wall would say the same. Keep them alive, and I never have to pick up the chisel.”',
                  },
                },
                {
                  id: 'hesk-epitaph-truth',
                  topicTag: 'Epitaph',
                  stayOnTurn: true,
                  label: '“For the truth, so it wasn’t lost.”',
                  choice: {
                    id: 's1_wall_epitaph',
                    value: 'truth',
                    scope: 'character',
                    summary: '{pc} told Hesk their epitaph should read: “For the truth, so it wasn’t lost.”',
                    traits: ['principled'],
                    note: '{pc} would want to be remembered for protecting the truth.',
                    dmHook: 'Offer {pc} a moment where reporting honestly costs the squad something.',
                  },
                  outcomes: {
                    success:
                      '“Report,” Hesk murmurs, tapping the middle tenet carved above the wall. “The one people forget is the hardest. Good answer.”',
                  },
                },
                {
                  id: 'hesk-epitaph-discovery',
                  topicTag: 'Epitaph',
                  stayOnTurn: true,
                  label: '“For finding something no one had seen in a thousand years.”',
                  choice: {
                    id: 's1_wall_epitaph',
                    value: 'discovery',
                    scope: 'character',
                    summary: '{pc} told Hesk their epitaph should read: “For finding something no one had seen in a thousand years.”',
                    traits: ['curious'],
                    note: '{pc} would want to be remembered for a great discovery.',
                    dmHook: 'Tempt {pc} with a discovery that is dangerous to claim.',
                  },
                  outcomes: {
                    success:
                      'Hesk chuckles, a sound like gravel. “Explorers. You always want the first line and never the last. Find it, then come back and tell me about it.”',
                  },
                },
                {
                  id: 'hesk-epitaph-none',
                  topicTag: 'Epitaph',
                  stayOnTurn: true,
                  label: '“Save your chisel. I don’t plan to end up on that wall.”',
                  choice: {
                    id: 's1_wall_epitaph',
                    value: 'not_dying',
                    scope: 'character',
                    summary: '{pc} told Hesk they have no plans to end up on the Wall of Names.',
                    traits: ['defiant'],
                    note: '{pc} refused to imagine their own epitaph.',
                    dmHook: 'Hesk remembers. If {pc} ever drops to dying, she can send a dry note afterwards.',
                  },
                  outcomes: {
                    success:
                      'Hesk snorts. “Every name on here said that too.” Then, more softly: “I hope you’re right. I’ve got enough to carve.”',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-wall-dead-drop',
            label: 'Hollowed Marble Urn',
            subtitle: 'Hidden Alcove · Wall of Names',
            kind: 'skill_check',
            xPct: 14,
            yPct: 24,
            hiddenByDefault: true,
            hiddenUntilAnyFlag: ['seed_noticed_astrolabe'],
            discoverRadiusPct: 16,
            discoveryNote: 'Behind the ivy-draped western flank of the Wall of Names, a memorial urn sits slightly ajar.',
            hotspotId: 'hs-wall-dead-drop',
            eventText:
              'Half-concealed behind climbing courtyard ivy, a cracked black-marble urn bears the faint hairline scratch of a split brass astrolabe.',
          },
          {
            id: 'mk-skyreach-doors',
            label: 'Skyreach Tower Doors',
            subtitle: 'Report to Venture-Captain Ambrus Valsin',
            kind: 'exit',
            xPct: 79,
            yPct: 24,
            targetNodeId: 'node-valsin-oath',
            eventText:
              'Two carved stone lions flank the wide sandstone stairs ascending to the gilded oak doors of Skyreach. Inside waits Venture-Captain Ambrus Valsin with your Confirmation Writ.',
          },
        ],
      },
      nextNodeId: 'node-valsin-oath',
      nextLabel: 'Report to Venture-Captain Ambrus Valsin in Skyreach',
    },

    'node-valsin-oath': {
      id: 'node-valsin-oath',
      type: 'conversation',
      title: 'Audience in Skyreach Hall',
      location: 'Skyreach, Grand Lodge of Absalom',
      backdropUrl: grandLodgeHero,
      npcId: 'npc-ambrus-valsin',
      introNarration:
        'Tall arched windows of amber stained glass bathe the oak map tables of Skyreach in warm afternoon light. Sea charts of the Inner Sea, charcoal rubbings of Osiriani obelisks, and pinned red wax markers cover every available surface. Venture-Captain Ambrus Valsin—Chamberlain of the Grand Lodge—closes a heavy leather-bound Pathfinder Chronicle and folds his scarred hands as your four initiates step to attention.',
      startTurnId: 'valsin-hub',
      returnNodeId: 'node-lodge-absalom-hub',
      nextNodeId: 'node-lodge-absalom-hub',
      turns: {
        'valsin-hub': {
          id: 'valsin-hub',
          speakerName: 'Venture-Captain Ambrus Valsin',
          speakerRole: 'Chamberlain of the Grand Lodge',
          isTopicHub: true,
          hubPrompt: 'Explore as many briefing topics with Venture-Captain Valsin as you like before accepting your Confirmation Writ.',
          text: '“At ease, initiates—save the stiff posture for Taldan parades. By sunset, if you return with your wits, your companions, and your field notebooks intact, the Decemvirate will enter your names into the register as full Pathfinder Field Agents. Remember our three tenets: Explore the lost corners of Golarion, Report the truth for the Chronicles, and Cooperate with your fellow agents. We have ten minutes before the bells ring—ask whatever you need about Absalom, the Society, or today’s trial.”',
          options: [
            {
              id: 'valsin-topic-absalom',
              topicTag: 'Setting Lore',
              stayOnTurn: true,
              label: '“Tell us about Absalom, the Starstone, and the Cairnlands.”',
              tone: 'Inquisitive',
              outcomes: {
                success:
                  'Valsin gestures toward the tall window where the floating Starstone Cathedral gleams above the skyline. “Nearly five thousand years ago, Aroden raised the Starstone from the sea floor and founded Absalom right here on the Isle of Kortos. Every ambitious warlord, lich, and empire since has tried to conquer the city—and every single one failed. Their shattered fortresses still ring our northern wall in a windswept wasteland called the Cairnlands. That’s where your Confirmation takes place at dusk: beneath Siege Tower Seven.”',
              },
            },
            {
              id: 'valsin-topic-schools',
              topicTag: 'Pathfinder Society',
              stayOnTurn: true,
              label: '“How do the Three Schools and Six Factions fit into our work?”',
              tone: 'Curious',
              outcomes: {
                success:
                  'He taps three brass medallions beside his inkwell. “Every Pathfinder trains under three pillars: Swords under Marcos Farabellus for steel and survival, Scrolls under Kreighton Shaine for history and chronicles, and Spells under Sorrina Westyr for arcane, primal, divine, and occult mastery. Beyond the Schools, our Six Factions—Grand Archive, Horizon Hunters, Envoy’s Alliance, Radiant Oath, Verdant Wheel, and Vigilant Seal—each pursue their own ideals within the Society. Cooperate across faction lines, and you’ll live twice as long.”',
              },
            },
            {
              id: 'valsin-topic-aspis',
              topicTag: 'Rivals & Threat',
              stayOnTurn: true,
              label: '“Who are the Aspis Consortium, and why are scouts worried about Tower Seven?”',
              tone: 'Cautious',
              outcomes: {
                success:
                  'Valsin’s jaw tightens slightly. “The Aspis Consortium calls itself a merchant cartel, wears bronze snake badges, and loots Golarion’s ruins for whichever warlord pays highest. Normally Siege Tower Seven is a quiet Chelish ruin we use for initiate mapping drills. Yesterday, however, our lookout spotted hooded lanterns, muffled iron picks, and smuggling boats slipping between the Puddles docks and the northern moors. Keep your eyes wide open.”',
              },
            },
            {
              id: 'valsin-sense-motive',
              topicTag: 'Observe',
              stayOnTurn: true,
              label: 'Study Valsin’s posture and the folded parchment beneath his elbow',
              tone: 'Perceptive',
              skill: 'society',
              dc: 15,
              isSecret: true,
              setsFlag: 'valsin_worry_spotted',
              outcomes: {
                criticalSuccess:
                  'Beneath his crisp military poise, Valsin’s thumb keeps brushing a wax-broken courier dispatch stamped with a Cairnlands grid coordinate. He isn’t merely warning you out of habit—he strongly suspects an Aspis cell has already breached an uncataloged Azlanti sub-vault beneath Tower Seven, and he’s watching to see whether your squad prepares thoroughly before dusk.',
                success:
                  'Something about today’s Cairnlands survey has Valsin tighter-jawed than usual; this isn’t merely a routine ceremony, and he is quietly hoping your squad uncovers who tipped off the Aspis.',
                failure:
                  'He reads like a weathered commander who has briefed a thousand nervous initiates before you—firm, fair, and perpetually short on sleep.',
                criticalFailure:
                  'You get the distinct sense Valsin thinks your squad is underqualified and quietly hopes the Deans wash you out before sunset.',
              },
            },
            {
              id: 'valsin-share-bg',
              topicTag: 'Squad Introduction',
              stayOnTurn: true,
              label: 'Introduce your squad’s backgrounds & why you joined the Pathfinders',
              tone: 'Earnest',
              skill: 'diplomacy',
              dc: 14,
              setsFlag: 'valsin_impressed',
              outcomes: {
                criticalSuccess:
                  'Valsin’s stern expression softens into a genuine, rare grin as he listens to your squad’s varied origins. “Good—that is exactly the grit the Lodge needs. Half the Inner Sea thinks Pathfinders are dusty librarians until they meet agents like you. I’ll send word down to the Three Deans to keep an eye on your squad.”',
                success:
                  'Valsin listens intently to your stories, asks a sharp follow-up question about your travels to Absalom, and jots a favorable note in the margin of your Confirmation dossier.',
                failure:
                  'Valsin gives a clipped, soldierly nod. “Ambition is fine in Skyreach, initiates. Clean field notes and living teammates in the Cairnlands are what earn a name in the Chronicles.”',
              },
            },
            {
              id: 'valsin-ready-writ',
              topicTag: 'Conclude Briefing',
              label: '“We’re ready, Venture-Captain. Give us our Confirmation docket.”',
              tone: 'Decisive',
              nextTurnId: 'valsin-2-trial',
              outcomes: {
                success:
                  'Valsin stands, sweeps a wax-sealed folder across the map table, and meets each of your eyes in turn.',
              },
            },
          ],
        },
        'valsin-2-trial': {
          id: 'valsin-2-trial',
          speakerName: 'Venture-Captain Ambrus Valsin',
          speakerRole: 'Chamberlain of the Grand Lodge',
          text: '“Here is your Confirmation docket—along with a 24 gp Society field stipend for potions, alchemical bombs, scrolls, or talismans at Quartermaster Bramble’s Outfitter. Five leads across Absalom are open for the afternoon—complete at least two before dusk, then march north to Siege Tower Seven. If you want tactical advice, consult the Masters at the Lodge.”\n\nHe holds the writ a moment longer before letting go. “One more thing. If you find Aspis agents under that tower, what do I tell the Watch to expect from my squad?”',
          options: [
            {
              id: 'valsin-doctrine-alive',
              topicTag: 'Your Answer',
              label: '“Prisoners. We bring them back alive to answer for it.”',
              tone: 'Principled',
              concludesConversation: true,
              choice: {
                id: 's1_aspis_doctrine',
                value: 'alive',
                summary: 'Promised Valsin the squad would bring Aspis agents back alive.',
                traits: ['merciful', 'lawful'],
                note: '{pc} promised Valsin the squad would take Aspis agents alive.',
                dmHook: 'Valsin will check whether the squad kept its word. A captured Korvyn fits; a released one does not.',
              },
              outcomes: {
                success:
                  'Valsin’s mouth twitches toward approval. “Good. A live prisoner tells the Chronicles more than a dead one.” He stamps your writ with the Glyph of the Open Road and slides a heavy coin purse across the table. “Explore, Report, Cooperate. Go.”',
              },
            },
            {
              id: 'valsin-doctrine-answers',
              topicTag: 'Your Answer',
              label: '“Answers first. The Watch can have whatever’s left.”',
              tone: 'Pragmatic',
              concludesConversation: true,
              choice: {
                id: 's1_aspis_doctrine',
                value: 'answers',
                summary: 'Told Valsin the squad would put answers ahead of handing Aspis agents to the Watch.',
                traits: ['pragmatic'],
                note: '{pc} told Valsin that answers come before the Watch.',
                dmHook: 'Valsin quietly flags the squad as willing to bend procedure. Good candidates for deniable work later.',
              },
              outcomes: {
                success:
                  'Valsin studies you for a long moment. “Honest, at least. Just remember whose name is on the writ.” He stamps it and slides the coin purse across. “Explore, Report, Cooperate. Go.”',
              },
            },
            {
              id: 'valsin-doctrine-squad',
              topicTag: 'Your Answer',
              label: '“Whatever brings all four of us home.”',
              tone: 'Protective',
              concludesConversation: true,
              choice: {
                id: 's1_aspis_doctrine',
                value: 'squad_first',
                summary: 'Told Valsin the squad’s first duty is bringing all four of its agents home.',
                traits: ['protective'],
                note: '{pc} told Valsin that bringing the squad home comes first.',
                dmHook: 'Farabellus hears about this and approves. Test it later with a mission objective that competes with squad safety.',
              },
              outcomes: {
                success:
                  '“Farabellus will like you,” Valsin says dryly, and stamps the writ. “So do I, as it happens. Explore, Report, Cooperate. Go.”',
              },
            },
          ],
        },
      },
    },

    'node-lodge-absalom-hub': {
      id: 'node-lodge-absalom-hub',
      type: 'hub',
      title: 'Act I · Initiation Day Across Absalom',
      location: 'City at the Center of the World',
      backdropUrl: grandLodgeHero,
      narration:
        'With your Swords-School readiness trial passed and your 24 gp Confirmation supply stipend in hand, you unfold Valsin’s wax-sealed docket. Five leads stretch across Absalom before dusk—complete at least 2 leads to unlock the North Gate toward the Cairnlands (4 hours total). Visit Quartermaster Bramble’s Outfitter anytime to buy potions, bombs, scrolls, or talismans before marching north!',
      maxTimeSegments: 4,
      minTimeSegmentsRequired: 2,
      restAvailability: 'short_only',
      restReason: 'Four hours remain before dusk at the North Gate — take 10-minute rests between Absalom leads, not an 8-hour camp.',
      climaxNodeId: 'node-cairnlands-road-ambush-conv',
      climaxLabel: 'March North to the Cairnlands (Act II)',
      leads: [
        {
          id: 'lead-masters',
          title: 'Meet the Three Deans: Swords, Spells & Scrolls',
          location: 'Grand Lodge Courtyard',
          category: 'Influence',
          description:
            'Speak with Marcos Farabellus, Kreighton Shaine, and Sorrina Westyr under the colonnade before leaving the Lodge.',
          targetNodeId: 'node-masters-influence',
          timeCostSegments: 1,
          optional: true,
        },
        {
          id: 'lead-teahouse',
          title: 'Parley at the Sunken Lantern Teahouse',
          location: 'Petal District, Absalom',
          category: 'Conversation',
          description:
            'Archivist Tessa Vane and Cairnlands scout Dalen Korr sent word to meet quietly over jasmine tea outside the Lodge walls.',
          targetNodeId: 'node-teahouse-conv',
          timeCostSegments: 1,
          optional: true,
        },
        {
          id: 'lead-apothecary',
          title: 'Inspect the Ransacked Apothecary',
          location: 'Ivy District, Absalom',
          category: 'Investigation',
          description:
            'A Society-allied alchemist reported a midnight break-in; the shop’s back room still reeks of singed wax and reagents.',
          targetNodeId: 'node-apothecary',
          timeCostSegments: 1,
          optional: true,
        },
        {
          id: 'lead-docks',
          title: 'Stake Out the Puddles Dock Warehouse',
          location: 'The Puddles Waterfront',
          category: 'Optional Combat',
          description:
            'Rumor places unmarked barges and bronze-badged dockhands unloading crates along Absalom’s half-flooded piers.',
          targetNodeId: 'node-docks-conv',
          timeCostSegments: 1,
          optional: true,
        },
        {
          id: 'lead-chase',
          title: 'Intercept the Aspis Rooftop Courier',
          location: 'Precipice Quarter Ruins',
          category: 'Chase',
          description:
            'A runner wearing a bronze serpent pin was spotted cutting across the cracked rooftops of the Precipice Quarter.',
          targetNodeId: 'node-precipice-chase',
          timeCostSegments: 1,
          optional: true,
        },
      ],
      mapConfig: {
        mapImageUrl: mapAbsalomDistrictsHub,
        aspectRatio: '16 / 9',
        startXPct: 31,
        startYPct: 56,
        ambientHint: '',
        markers: [
          {
            id: 'hub-mk-masters',
            label: 'Three Deans Colonnade',
            subtitle: 'Influence · Grand Lodge',
            kind: 'hub_lead',
            xPct: 21,
            yPct: 34,
            hubLeadId: 'lead-masters',
          },
          {
            id: 'hub-mk-outfitter',
            label: 'Grand Bazaar Outfitter',
            subtitle: 'Buy Supplies & Gear · 0 Time Segments',
            kind: 'event',
            xPct: 18,
            yPct: 77,
            npcId: 'npc-bramble',
            npcName: 'Quartermaster Bramble',
            npcRole: 'Grand Lodge & Bazaar Provisioner',
            eventText:
              'Bramble’s requisition stall and nearby Bazaar apothecaries carry healing potions, Bottled Lightning (handy against clockworks), Alchemist’s Fire, Scrolls of Heal & Bless, and Potency Crystals. Open the Outfitter below to spend your Confirmation stipend and salvaged coin.',
          },
          {
            id: 'hub-mk-teahouse',
            label: 'Sunken Lantern Teahouse',
            subtitle: 'Conversation & Parley · Petal District',
            kind: 'hub_lead',
            xPct: 51,
            yPct: 49,
            hubLeadId: 'lead-teahouse',
          },
          {
            id: 'hub-mk-apothecary',
            label: 'Amber Mortar Apothecary',
            subtitle: 'Explorable Interior · Ivy District',
            kind: 'hub_lead',
            xPct: 64,
            yPct: 55,
            hubLeadId: 'lead-apothecary',
          },
          {
            id: 'hub-mk-docks',
            label: 'Puddles Pier Seven',
            subtitle: 'Standoff & Night Combat · The Puddles',
            kind: 'hub_lead',
            xPct: 78,
            yPct: 74,
            hubLeadId: 'lead-docks',
          },
          {
            id: 'hub-mk-chase',
            label: 'Precipice Quarter',
            subtitle: 'Rooftop Chase · Haunted Ruins',
            kind: 'hub_lead',
            xPct: 82,
            yPct: 33,
            hubLeadId: 'lead-chase',
          },
          {
            id: 'hub-mk-smuggler-cache',
            label: 'Ivy Alley Signal Lantern',
            subtitle: 'Bonus Lead · Unmarked Aspis Dead-Drop',
            kind: 'event',
            xPct: 43,
            yPct: 31,
            hiddenByDefault: true,
            hiddenUntilAnyFlag: [
              'seed_noticed_pyrite',
              'apothecary_shelves_studied',
              'docks_ambush_cleared',
              'chase_caught_courier',
            ],
            discoverRadiusPct: 12,
            discoveryNote:
              'A tarnished bronze serpent lantern marks an unguarded Aspis courier drop between the Petal and Ivy Districts (0 Time Segments).',
            eventText:
              'Beneath a narrow stone arch off the north thoroughfare hangs an unlit bronze lantern etched with a coiled serpent. A loose cobblestone at its base conceals a waterproof Aspis courier tube—no lookouts are in sight.',
            inlineDialogue: {
              greeting:
                'This hidden relay cache costs no time segment to check. How do you handle the Aspis drop-box?',
              options: [
                {
                  id: 'cache-disarm-trip',
                  topicTag: 'Sabotage & Salvage',
                  stayOnTurn: true,
                  label: 'Disarm the spring-needle latch and inspect the causeway ambush orders',
                  skill: 'thievery',
                  dc: 14,
                  setsFlag: 'causeway_counter_ambush',
                  lootFound: {
                    name: 'Lesser Healing Potion',
                    gpValue: 12,
                    description: 'Recovered from the Aspis alley drop-box (2d8+5 HP).',
                  },
                  outcomes: {
                    criticalSuccess:
                      'You unhook the brass needle effortlessly! Inside are exact lantern-signal positions for the Cairnlands Causeway ambush—your squad will turn the tables on them—plus a Lesser Healing Potion.',
                    success:
                      'You spring the catch cleanly, uncovering the Cairnlands roadblock plan and a tucked-away Lesser Healing Potion.',
                    failure:
                      'The latch snaps a tiny smoke-pellet inside, smudging the orders before you can pull them free.',
                  },
                },
                {
                  id: 'cache-decode-cipher',
                  topicTag: 'Read Coded Ledger',
                  stayOnTurn: true,
                  label: 'Copy the abbreviated Tower Seven shift roster before closing the stone',
                  skill: 'society',
                  dc: 14,
                  isSecret: true,
                  setsFlag: 'cairn_campfire_intel',
                  outcomes: {
                    criticalSuccess:
                      'You recognize Aspis shorthand instantly: Factor Korvyn left an Arcanist and a tethered Resonance Construct guarding the lower sanctum—and warns his crew to stay clear of the upper sentry’s sweeping halberd.',
                    success:
                      'You transcribe the Tower Seven watch notes detailing the upper clockwork sentry and Korvyn’s lower vault team.',
                    failure:
                      'The damp parchment blurs into illegible cargo weights and pier tallies.',
                    criticalFailure:
                      'The roster appears to say Tower Seven has been abandoned since dawn.',
                  },
                },
              ],
            },
          },
          {
            id: 'hub-mk-cairnlands-gate',
            label: 'North Gate → Cairnlands',
            subtitle: 'March North Along the Cairnlands Causeway (Act II)',
            kind: 'climax',
            xPct: 56,
            yPct: 21,
            targetNodeId: 'node-cairnlands-road-ambush-conv',
            eventText:
              'Beyond Absalom’s northern wall stretch the windswept moors and ruined siege castles of the Cairnlands. Once you have completed at least 3 Absalom Confirmation leads, march north along the Cairnlands Causeway toward Siege Tower Seven.',
          },
        ],
      },
    },

    'node-masters-influence': {
      id: 'node-masters-influence',
      type: 'influence',
      title: 'The Three Deans of the Pathfinder Society',
      location: 'Grand Lodge Pavilion, Absalom',
      backdropUrl: grandLodgeHero,
      narration:
        'Under the marble colonnade of the Grand Lodge, the Society’s three training Deans hold court for Confirmation initiates. Over 3 rounds, use behind-the-screen Discovery checks to read each Dean’s quirks—or speak directly to earn their School Boons before departing for the Cairnlands.',
      totalRounds: 3,
      nextNodeId: 'node-lodge-absalom-hub',
      npcs: [
        {
          id: 'npc-marcos',
          name: 'Marcos Farabellus',
          role: 'Master of Swords',
          appearance: 'Broad-shouldered Taldan veteran in scuffed breastplate, booming laugh, ever-present training rapier.',
          portraitUrl: npcMarcosFarabellus,
          perceptionDC: 15,
          willDC: 16,
          discoverySkills: [
            {
              skill: 'athletics',
              dc: 14,
              reveals: 'Weakness: Loves bold martial poise, Athletics drills, and decisive frontline camaraderie.',
              falseReveal: 'Marcos prefers quiet bookish deference and dislikes displays of physical confidence.',
            },
            {
              skill: 'medicine',
              dc: 15,
              reveals: 'Biases: Values protecting weaker teammates and smart battlefield triage over reckless heroics.',
              falseReveal: 'He respects lone-wolf bravado above squad cooperation.',
            },
          ],
          influenceSkills: [
            { skill: 'athletics', dc: 14, note: 'Demonstrate crisp shield-wall or flanking footwork' },
            { skill: 'intimidation', dc: 15, note: 'Match his booming battlefield banter' },
            { skill: 'performance', dc: 15, note: 'Deliver a rallying squad-oath with ringing battlefield cadence' },
          ],
          biases: ['Squad survival over solo glory'],
          weaknesses: ['Practical tactics & Athletics'],
          resistances: ['Excuses and hesitation'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Swords-School Flank Signal',
              rewardDescription: 'Marcos drills your squad on rapid entry formations (+2 Party Initiative in the Confirmation Climax).',
              setsFlag: 'masters_tactics_boon',
            },
          ],
        },
        {
          id: 'npc-kreighton',
          name: 'Kreighton Shaine',
          role: 'Master of Scrolls',
          appearance: 'Silver-haired elf perched sideways on a stack of Osiriani tomes, squinting cheerfully through mismatched lenses.',
          portraitUrl: npcKreightonShaine,
          perceptionDC: 15,
          willDC: 17,
          discoverySkills: [
            {
              skill: 'society',
              dc: 14,
              reveals: 'Weakness: Delights in curious questions about Golarion history, Crafting, and careful field note-taking.',
              falseReveal: 'Kreighton is strictly formal and hates unscripted tangents.',
            },
            {
              skill: 'crafting',
              dc: 15,
              reveals: 'Biases: Currently fascinated by First Age Azlanti clockwork relays found around the Cairnlands.',
              falseReveal: 'He has no interest in constructs or mechanical relics.',
            },
          ],
          influenceSkills: [
            { skill: 'society', dc: 14, note: 'Ask about the history of the Cairnlands siege castles' },
            { skill: 'crafting', dc: 15, note: 'Examine his Azlanti brass gear sketches' },
            { skill: 'occultism', dc: 15, note: 'Debate Earthfall myths and forgotten chronicles' },
          ],
          biases: ['Curiosity and meticulous field chronicles'],
          weaknesses: ['History & Azlanti puzzles'],
          resistances: ['Careless looting'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Azlanti Shutoff Cadence',
              rewardDescription: 'Kreighton sketches a chalk shutoff phrase that disables the Cairnlands Clockwork Warden’s physical resistance.',
              setsFlag: 'kreighton_bypass_rubbing',
            },
          ],
        },
        {
          id: 'npc-sorrina',
          name: 'Sorrina Westyr',
          role: 'Master of Spells',
          appearance: 'Oread arcanist with crystalline flecks along her brow, floating three rune-etched prisms lazily beside her shoulder.',
          perceptionDC: 16,
          willDC: 17,
          discoverySkills: [
            {
              skill: 'arcana',
              dc: 15,
              reveals: 'Weakness: Respects precise magical observation (Arcana, Nature, or Religion) and disciplined curiosity.',
              falseReveal: 'Sorrina only speaks to arcane wizards and ignores divine or primal magic.',
            },
          ],
          influenceSkills: [
            { skill: 'arcana', dc: 15, note: 'Compare Wayfinder ley-line tremors near the Starstone' },
            { skill: 'religion', dc: 15, note: 'Discuss the divine mystery of Aroden’s Starstone' },
            { skill: 'nature', dc: 15, note: 'Trace elemental tremors beneath the Isle of Kortos' },
          ],
          biases: ['Magical discipline and careful observation'],
          weaknesses: ['Arcane, Primal, or Divine insight'],
          resistances: ['Bluffing about magic'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Sorrina’s Resonance Note',
              rewardDescription: 'Sorrina reveals that someone bearing a Split Brass Astrolabe mark has been tapping First Age relays across the Inner Sea.',
              setsFlag: 'seed_noticed_astrolabe',
              noticesSeedId: 'seed-split-astrolabe',
            },
          ],
        },
      ],
    },





    'node-teahouse-conv': {
      id: 'node-teahouse-conv',
      type: 'conversation',
      title: 'The Sunken Lantern Teahouse',
      location: 'Petal District, Absalom',
      backdropUrl: teahouseArt,
      npcId: 'npc-tessa-vane',
      introNarration:
        'Stepping beyond the Grand Lodge gates into Absalom’s blossom-lined Petal District, you leave clanging armor behind for manicured gardens, cedar screens, and drifting jasmine steam. Beneath warm paper lanterns at the Sunken Lantern Teahouse, Archivist Tessa Vane sets down her porcelain cup as your squad enters—her silver spectacles gleaming as her eyes flick sharply across your brand-new initiate Wayfinders. Beside a painted cedar divider sits a weathered, cloaked scout nursing spiced chai: Dalen Korr.',
      startTurnId: 'turn-1',
      returnNodeId: 'node-lodge-absalom-hub',
      nextNodeId: 'node-teahouse-influence',
      turns: {
        'turn-1': {
          id: 'turn-1',
          speakerName: 'Archivist Tessa Vane',
          speakerRole: 'Grand Archive Specialist',
          isTopicHub: true,
          hubPrompt: 'Question Tessa about the Azlanti vault, read her composure, or ask about Dalen before starting the formal Influence parley.',
          text: '“Confirmation initiates? Valsin really is stretched thin this season. Sit down before you draw every gossip in the Petal District, and keep your voices low. Siege Tower Seven isn’t merely an old Chelish redoubt left over from some forgotten siege. Before I decide whether to lend green initiates my grandfather’s construct bypass sigil, ask your questions—and let me see whether you actually understand what lies down there.”',
          options: [
            {
              id: 'opt-ask-vault-history',
              topicTag: 'Azlanti History',
              stayOnTurn: true,
              label: '“What really lies beneath Siege Tower Seven?”',
              tone: 'Inquisitive',
              outcomes: {
                success:
                  'Tessa lowers her voice over the rim of her teacup. “Before Aroden ever raised the Starstone, First Age Azlanti engineers built subterranean calibration chambers around the Isle of Kortos—harmonic relays tuned to ancient Wayfinders. Centuries later, an invading Chelish general built Siege Tower Seven directly on top of one without ever realizing what hummed beneath his cellar floorboards. If the Aspis Consortium rips that core out with crowbars, they’ll destroy irreplaceable history—or wake something far worse.”',
              },
            },
            {
              id: 'opt-sense-motive',
              topicTag: 'Observe',
              stayOnTurn: true,
              label: 'Read Tessa’s composure as she mentions the Aspis',
              tone: 'Insightful',
              skill: 'deception',
              dc: 15,
              isSecret: true,
              setsFlag: 'tessa_motive_read',
              outcomes: {
                criticalSuccess:
                  'Her ink-stained fingers tap twice against her saucer whenever the Cairnlands are mentioned—she isn’t worried about initiates breaking stonework; she is genuinely rattled because whoever hired the Aspis knew her grandfather’s private Grand Archive index numbers.',
                success:
                  'Beneath her brisk academic exterior, she seems deeply anxious about a mysterious third party pulling the Aspis Consortium’s strings from behind the curtain.',
                failure:
                  'She maintains a cool, scholarly poker face; it is hard to tell whether she is proud, guarded, or simply exhausted.',
                criticalFailure:
                  'You get the distinct impression Tessa is stalling because she is secretly selling archive blueprints to the Aspis Consortium.',
              },
            },
            {
              id: 'opt-scholar-callback',
              topicTag: 'Academic Bond',
              stayOnTurn: true,
              label: 'Invoke Azlanti Astrolabe Scholarship',
              tone: 'Scholarly',
              skill: 'arcana',
              dc: 14,
              requiresTraitOrBgKeyword: 'scholar',
              setsFlag: 'tessa_scholar_bond',
              noticesSeedId: 'seed-split-astrolabe',
              outcomes: {
                criticalSuccess:
                  'Tessa blinks in delighted surprise, nearly spilling her jasmine tea. “Wait—you actually read my monograph on First Age calibration rings? And you caught the split-astrolabe motif on the margins too? Forgive my skepticism—finally, initiates who read past the cover page!”',
                success:
                  'Your grasp of Azlanti calibration mechanics earns a warm, grudging smile from Tessa and shifts her shoulders from guarded to intrigued.',
                failure:
                  'Tessa politely corrects your dates on the Earthfall calendar with a raised eyebrow, though she appreciates the honest effort.',
              },
            },
            {
              id: 'opt-ask-dalen',
              topicTag: 'Cairnlands Scout',
              stayOnTurn: true,
              label: '“Who is the scout by the cedar screen—Dalen Korr?”',
              tone: 'Observant',
              outcomes: {
                success:
                  'Tessa glances sideways toward the weathered Horizon Hunter. “Dalen runs honest supply wagons across the Cairnlands ruin-roads and knows every collapsed sapping tunnel around Tower Seven. He has no patience for polished noble speeches, mind you—speak plainly about survival and Aspis smuggling, and he may draw you a flanking route straight into the vault.”',
              },
            },
            {
              id: 'opt-dalen-aside',
              topicTag: 'A Quiet Word',
              stayOnTurn: true,
              label: 'Dalen catches your eye and nods toward the garden. Step outside with him',
              tone: 'Discreet',
              setsFlag: 'dalen_confessed',
              outcomes: {
                success:
                  'Out among the dripping wisteria, Dalen keeps his voice low. “Before Tessa hands you anything, you should know. Last month I sold a copy of my Tower Seven survey to a stranger. My sister Lira is debt-bonded to a Puddles moneylender and I needed the coin. I didn’t know it would end up in Aspis hands. If Tessa finds out, the Archive pulls my license and Lira stays bonded. So. What are you going to do with that?”',
              },
            },
            {
              id: 'opt-dalen-keep-secret',
              topicTag: 'Dalen’s Secret',
              stayOnTurn: true,
              requiresFlag: 'dalen_confessed',
              label: '“It stays between us. Help us stop them and we’re square.”',
              tone: 'Loyal',
              choice: {
                id: 's1_dalen_secret',
                value: 'kept',
                summary: 'Kept Dalen’s secret: he sold his Tower Seven survey to an Aspis buyer.',
                traits: ['loyal'],
                note: '{pc} promised Dalen his secret would stay with the squad.',
                dmHook: 'Dalen owes the squad. Tessa may discover the sale later and ask why they hid it.',
              },
              outcomes: {
                success:
                  'Dalen lets out a breath he has clearly been holding all afternoon. “I won’t forget that.” He presses a folded strip of oilcloth into your hand: a sketch of a collapsed sapping tunnel on the tower’s east side.',
              },
            },
            {
              id: 'opt-dalen-urge-confession',
              topicTag: 'Dalen’s Secret',
              stayOnTurn: true,
              requiresFlag: 'dalen_confessed',
              label: '“Tell her yourself, before tonight. We’ll stand with you when you do.”',
              tone: 'Earnest',
              choice: {
                id: 's1_dalen_secret',
                value: 'urged_confession',
                summary: 'Urged Dalen to confess the survey sale to Tessa himself, and offered to stand with him.',
                traits: ['honest', 'compassionate'],
                note: '{pc} pushed Dalen to own up to Tessa and promised to back him.',
                dmHook: 'Whether Dalen actually tells Tessa is open. Decide by the squad’s Influence with him at the teahouse.',
              },
              outcomes: {
                success:
                  'Dalen stares at the wet flagstones, then nods once. “After the tower. If we live, I’ll tell her.” He sounds like a man who means it and hates that he means it.',
              },
            },
            {
              id: 'opt-dalen-tell-tessa',
              topicTag: 'Dalen’s Secret',
              stayOnTurn: true,
              requiresFlag: 'dalen_confessed',
              label: 'Walk back inside and tell Tessa what Dalen did',
              tone: 'Principled',
              choice: {
                id: 's1_dalen_secret',
                value: 'told_tessa',
                summary: 'Told Tessa that Dalen sold his Tower Seven survey to an Aspis buyer.',
                traits: ['principled', 'honest'],
                note: '{pc} chose the Society’s tenet to report the truth over Dalen’s trust.',
                dmHook: 'Dalen is Unfriendly toward the squad until they help Lira. Tessa trusts them more.',
              },
              outcomes: {
                success:
                  'Tessa’s teacup stops halfway to her lips. She looks past you at Dalen in the doorway for a long, cold moment. “Thank you for telling me,” she says to you, and it is not warm. Dalen turns and walks out into the rain.',
              },
            },
            {
              id: 'opt-enter-influence',
              topicTag: 'Begin Parley',
              concludesConversation: true,
              label: 'Pull Up Chairs — Begin Formal Influence Parley with Tessa & Dalen',
              tone: 'Tactical',
              outcomes: {
                success:
                  'Dalen Korr slides his chair over beside Tessa’s cedar table, resting a copper-rimmed compass beside the teapot. “Alright, Pathfinders—our carriage leaves in half an hour. Let’s hear what you’ve got.”',
              },
            },
          ],
        },
      },
    },

    'node-teahouse-influence': {
      id: 'node-teahouse-influence',
      type: 'influence',
      title: 'Influence Parley: Tessa Vane & Dalen Korr',
      location: 'Sunken Lantern Teahouse, Petal District',
      backdropUrl: teahouseArt,
      narration:
        'Over 3 rounds of teahouse diplomacy, use behind-the-screen Discovery checks to uncover each contact’s biases and weaknesses, or press directly to earn Influence Points before their carriage departs.',
      totalRounds: 3,
      nextNodeId: 'node-lodge-absalom-hub',
      npcs: [
        {
          id: 'npc-tessa',
          name: 'Archivist Tessa Vane',
          role: 'Grand Archive Specialist',
          appearance: 'Crisp emerald coat, ink-stained fingers, silver spectacles on a brass chain.',
          portraitUrl: npcTessaVane,
          perceptionDC: 15,
          willDC: 16,
          discoverySkills: [
            {
              skill: 'occultism',
              dc: 14,
              reveals: 'Weakness: Deeply respects careful Arcana or Society reasoning.',
              falseReveal: 'She appears easily cowed by loud Intimidation and martial threats.',
            },
            {
              skill: 'society',
              dc: 15,
              reveals: 'Resistance: Despises Intimidation and careless destruction of artifacts.',
              falseReveal: 'She responds warmly to bribes and underworld Deception.',
            },
          ],
          influenceSkills: [
            { skill: 'arcana', dc: 14, note: 'Discuss Azlanti clockwork preservation' },
            { skill: 'diplomacy', dc: 15, note: 'Pledge Grand Archive accountability' },
            { skill: 'religion', dc: 15, note: 'Cite the sacred preservation oaths of the Starstone' },
          ],
          biases: ['Preserves First Age relics above all'],
          weaknesses: ['Arcana & Academic rigor'],
          resistances: ['Intimidation'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Clockwork Bypass Sigil',
              rewardDescription: 'Disables the Cairn Clockwork Warden’s physical resistance in the vault.',
              setsFlag: 'tessa_vault_key',
            },
            {
              points: 4,
              rewardTitle: 'Split Astrolabe Folio Copy',
              rewardDescription: 'Tessa quietly hands over a rubbing linking the split astrolabe to an unknown benefactor.',
              setsFlag: 'seed_noticed_astrolabe',
              noticesSeedId: 'seed-split-astrolabe',
            },
          ],
        },
        {
          id: 'npc-dalen',
          name: 'Dalen Korr',
          role: 'Cairnlands Quartermaster',
          appearance: 'Weathered leather duster, copper-rimmed compass, shrewd gaze.',
          portraitUrl: undefined,
          perceptionDC: 15,
          willDC: 15,
          discoverySkills: [
            {
              skill: 'deception',
              dc: 14,
              reveals: 'Weakness: Appreciates blunt pragmatism, Survival craft, and streetwise candor.',
              falseReveal: 'Dalen only listens to devout Religion sermons.',
            },
            {
              skill: 'diplomacy',
              dc: 14,
              reveals: 'Biases: Hates Aspis Consortium tax-dodgers who cut into honest Absalom trade.',
              falseReveal: 'Dalen is secretly loyal to the Aspis Consortium.',
            },
          ],
          influenceSkills: [
            { skill: 'survival', dc: 14, note: 'Compare Cairnlands siege-castle hazards' },
            { skill: 'deception', dc: 15, note: 'Trade street rumors and smuggling codes' },
            { skill: 'intimidation', dc: 16, note: 'Warn him the Aspis will burn his route' },
          ],
          biases: ['Values field-tested grit over noble titles'],
          weaknesses: ['Cairnlands survival talk'],
          resistances: ['Stiff bureaucracy'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Collapsed Ventilation Tunnel Map',
              rewardDescription: 'Lets the party flank Tower Seven’s vault entrance, catching foes Off-Guard on Round 1.',
              setsFlag: 'secret_stair_discovered',
            },
          ],
        },
      ],
    },

    'node-apothecary': {
      id: 'node-apothecary',
      type: 'exploration',
      title: 'The Amber Mortar Apothecary',
      location: 'Ivy District, Absalom',
      backdropUrl: teahouseArt,
      narration:
        'In Absalom’s artistic Ivy District, the Amber Mortar Apothecary stands ransacked, smelling sharply of ozone, cinnamon, and spilled fire-reagents. Shattered glass crunches across the floorboards beside overturned shelves, while a half-pried shipping crate leaks faint golden dust in the back storeroom and a frightened gnome alchemist peers over the curved oak counter.',
      hotspots: [
        {
          id: 'hs-shattered-shelves',
          label: 'Inspect the Overturned Alchemy Shelves (Medicine)',
          description: 'Trace which volatile vials were stolen versus untouched healing tonics, and check whether any intact bombs survived the fall.',
          skill: 'medicine',
          dc: 14,
          setFlagOnSuccess: 'apothecary_shelves_studied',
          lootFound: {
            name: "Lesser Alchemist's Fire",
            gpValue: 3,
            description: 'Salvaged intact from the overturned shelves (1d8 fire + 1 persistent fire + 1 splash).',
          },
          outcomes: {
            criticalSuccess:
              'You recognize immediately that the thieves ignored common healing tonics and stole only anti-corrosion brass oils and arc-conductive flasks—precisely what someone needs to wake an ancient clockwork guardian! Beneath a splintered shelf you also salvage an intact flask of Lesser Alchemist’s Fire.',
            success:
              'The thieves specifically targeted conductive oils used on clockwork gears—and missed one intact flask of Lesser Alchemist’s Fire wedged beneath the shelving.',
            failure:
              'The mixture of spilled tinctures makes it difficult to identify what is missing without risking a caustic burn.',
          },
        },
        {
          id: 'hs-pyrite-dust',
          label: 'Analyze the Amber Residue on the Crate',
          description: 'Test the fine metallic powder clinging to the wax seals in the back storeroom.',
          skill: 'crafting',
          dc: 15,
          isSecret: true,
          setFlagOnSuccess: 'seed_noticed_pyrite',
          noticesSeedId: 'seed-alkenstar-pyrite',
          outcomes: {
            criticalSuccess:
              'That isn’t Absalom reagent—it is refined Alkenstar pyrite dust from the far-off Mana Wastes of Garund, used to insulate clockwork against wild magic. Whoever hired these thieves has deep southern ties.',
            success:
              'You recognize refined Alkenstar pyrite dust on the wax seal—rare Mana Wastes insulation for clockwork engines.',
            failure:
              'It looks like ordinary yellow sulfur used in street festival fireworks.',
            criticalFailure:
              'You are convinced this is common Chelish gold-leaf dust from a noble’s carriage.',
          },
        },
        {
          id: 'hs-hidden-cellar-cache',
          label: 'Inspect the Loose Cellar Brick',
          description: 'Check the stone wall niche in the back cellar alcove.',
          skill: 'thievery',
          dc: 14,
          isSecret: true,
          setFlagOnSuccess: 'apothecary_cache_claimed',
          lootFound: {
            name: 'Lesser Healing Potion',
            gpValue: 12,
            description: 'Tucked inside a velvet sleeve (restores 2d8+5 HP).',
          },
          outcomes: {
            criticalSuccess:
              'You pop the spring-latch cleanly without triggering the ink trap and recover an untouched Lesser Healing Potion!',
            success:
              'Behind the false mortar lies an intact Lesser Healing Potion.',
            failure:
              'The masonry feels solid; if there is a stash here, you missed its catch.',
            criticalFailure:
              'You find only a cracked vial of harmless dye that stains your fingertips violet.',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: mapAmberMortarApothecary,
        aspectRatio: '16 / 9',
        startXPct: 22,
        startYPct: 76,
        ambientHint: '',
        markers: [
          {
            id: 'mk-miri-counter',
            label: 'Alchemist Miri (Behind Counter)',
            subtitle: 'Shop Counter',
            kind: 'conversation',
            xPct: 24,
            yPct: 32,
            npcId: 'npc-miri',
            npcName: 'Alchemist Miri',
            npcRole: 'Proprietor of the Amber Mortar',
            inlineDialogue: {
              greeting:
                'Copper curls pop up above the curved oak counter as Miri lowers a heavy iron pestle. “Oh, thank Desna—bronze Wayfinders! Two hooded thugs with snake pins kicked my latch ten minutes ago. They didn’t touch the coinbox; they dragged a crate into my back storeroom and ransacked the upper shelf!”',
              options: [
                {
                  id: 'miri-ask-thieves',
                  topicTag: 'The Break-In',
                  stayOnTurn: true,
                  label: '“What did the hooded intruders take, and where did they head?”',
                  outcomes: {
                    success:
                      'Miri adjusts her amber goggles nervously. “They grabbed three jars of conductive oil and left one of their own cracked crates leaking weird glowing yellow dust in the back room! As they bolted out the alley door, I heard the taller one mutter ‘North Gate before dusk—Tower Seven won’t wait.’”',
                  },
                },
                {
                  id: 'miri-ask-cellar',
                  topicTag: 'Cellar Alcove',
                  stayOnTurn: true,
                  label: '“Did they break into your stone cellar alcove in the back corner?”',
                  setsFlag: 'miri_cellar_tip',
                  outcomes: {
                    success:
                      'Miri shakes her head quickly. “No, they never spotted the loose stone brick on the north cellar wall! If one of you has nimble fingers to spring the ink-latch, you’re welcome to the emergency healing draught I hid inside—better in Pathfinder hands than theirs.”',
                  },
                },
                {
                  id: 'miri-comfort',
                  topicTag: 'Reassure Ally',
                  stayOnTurn: true,
                  label: 'Promise to file a Grand Lodge protection writ and help steady her nerves',
                  skill: 'diplomacy',
                  dc: 14,
                  setsFlag: 'miri_grateful',
                  outcomes: {
                    criticalSuccess:
                      'Miri exhales with deep relief and scribbles a quick formula note for you. “Wait—take this! If you run into any clockwork sentry lubricated with my oils, electricity or blunt blows will jam its flywheel twice as fast!”',
                    success:
                      'Miri smiles warmly and thanks the Pathfinder Society for answering her call so quickly.',
                    failure:
                      'Miri nods appreciatively, though she is still too rattled to recall more details.',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-shattered-shelves',
            label: 'Overturned Alchemy Shelves',
            subtitle: 'Spilled Vials',
            kind: 'skill_check',
            xPct: 55,
            yPct: 30,
            hotspotId: 'hs-shattered-shelves',
          },
          {
            id: 'mk-pyrite-crate',
            label: 'Half-Pried Shipping Crate',
            subtitle: 'Back Storeroom',
            kind: 'skill_check',
            xPct: 82,
            yPct: 69,
            hotspotId: 'hs-pyrite-dust',
          },
          {
            id: 'mk-cellar-alcove',
            label: 'Stone Cellar Wall Niche',
            subtitle: 'Hidden Wall Stash · Back Cellar',
            kind: 'skill_check',
            xPct: 86,
            yPct: 28,
            hiddenByDefault: true,
            hiddenUntilAnyFlag: ['miri_cellar_tip'],
            discoverRadiusPct: 15,
            discoveryNote: 'Along the northeast cellar wall, a slightly recessed stone brick hides a hairline spring-seam.',
            hotspotId: 'hs-hidden-cellar-cache',
          },
          {
            id: 'mk-apothecary-exit',
            label: 'Return to Ivy District Street',
            subtitle: 'Return to Initiation Day Leads',
            kind: 'exit',
            xPct: 13,
            yPct: 82,
            targetNodeId: 'node-lodge-absalom-hub',
            eventText:
              'Step back out into the lantern-lit cobbles of the Ivy District and rejoin your Initiation Day itinerary.',
          },
        ],
      },
      nextNodeId: 'node-lodge-absalom-hub',
      nextLabel: 'Return to Initiation Day Leads',
    },

    'node-docks-conv': {
      id: 'node-docks-conv',
      type: 'conversation',
      title: 'Dusk Stakeout at the Puddles Docks',
      location: 'The Puddles, Absalom',
      backdropUrl: chaseAlleyArt,
      introNarration:
        'Sunk half below the tide line by the great earthquake of 4698 AR, the Puddles is Absalom’s soggy labyrinth of leaning brick warehouses, tide-slick planks, and creaking mooring lines. Under three swaying pier lanterns, a scarred Aspis dock bruiser hefts a weighted sap while a crate-top lookout knocks an arrow and a growling mastiff strains against its chain. There is no time for polite conversation here—he spots your silhouettes instantly.',
      startTurnId: 'docks-1',
      returnNodeId: 'node-lodge-absalom-hub',
      nextNodeId: 'node-docks-combat',
      turns: {
        'docks-1': {
          id: 'docks-1',
          speakerName: 'Aspis Dock Bruiser',
          speakerRole: 'Consortium Smuggler (Direct Standoff)',
          text: '“Oi! Hands where I can see ’em! Pier Seven is chartered tonight, and the tide’s deep enough to swallow nosy tourists. Give the night-sign right now or take a swim in the harbor!”',
          options: [
            {
              id: 'docks-underworld',
              label: 'Flash a Puddles Smuggling Hand-Sign & Bluff Past',
              tone: 'Streetwise',
              skill: 'deception',
              dc: 15,
              requiresTraitOrBgKeyword: 'criminal',
              setsFlag: 'docks_intel_gained',
              nextTurnId: 'docks-2',
              outcomes: {
                criticalSuccess:
                  'The bruiser grunts and lowers his sap an inch. “Didn’t know the client sent extra muscle. Tell Tower Seven we’re twenty minutes behind with the Alkenstar pyrite crates—and watch the crane shadow.”',
                success:
                  'He buys your bluff just long enough for you to spot the crates’ Alkenstar shipping stamps and map the lookout perched atop the north cargo stack.',
                failure:
                  'He squints through the lantern glare and spots the brass glint of your Wayfinder. “Pathfinder pups! Sick ’em!”',
              },
            },
            {
              id: 'docks-ambush',
              label: 'Draw Weapons — Confront the Aspis Crew! (24×32 Night Combat)',
              tone: 'Aggressive',
              concludesConversation: true,
              outcomes: {
                success: 'Steel flashes under the flickering pier lanterns as your four initiates storm onto the wet timber docks!',
              },
            },
          ],
        },
        'docks-2': {
          id: 'docks-2',
          speakerName: 'Pier Decision',
          speakerRole: 'Immediate Tactical Choice',
          text: 'You have their delivery schedule and spotted Alkenstar pyrite stamps on the crates. The lookout is shifting uneasily above the cargo stack—strike now to seize their manifest and spoil their Cairnlands ambush!\n\nBetween the crates, a barefoot Puddles kid of maybe twelve is hauling rope for the crew, close enough to get hurt when the steel comes out.',
          options: [
            {
              id: 'docks-warn-kid',
              label: 'Catch the kid’s eye and jerk your head toward the alley: run. Then strike (24×32 Night Combat)',
              tone: 'Merciful',
              concludesConversation: true,
              setsFlag: 'docks_kid_spared',
              choice: {
                id: 's1_docks_runner',
                value: 'spared',
                summary: 'Warned a Puddles rope-runner to flee before the pier fight, giving up a moment of surprise.',
                traits: ['merciful'],
                note: '{pc} made sure a child got clear before the fighting started.',
                dmHook: 'The kid (Pim) remembers the squad’s faces. Use Pim as a Puddles informant in a later Absalom chapter.',
              },
              outcomes: {
                success:
                  'The kid freezes, then bolts barefoot into the fog. The lookout turns at the sound, too late to matter. You spring from the tar barrels to clear the pier!',
              },
            },
            {
              id: 'docks-fight-now',
              label: 'Strike Now — Seize the Pier Cargo (24×32 Night Combat)',
              tone: 'Tactical',
              concludesConversation: true,
              choice: {
                id: 's1_docks_runner',
                value: 'ignored',
                summary: 'Struck the pier crew at once without waiting for the rope-runner to clear out.',
                traits: ['decisive'],
                dmHook: 'The kid got clear on their own but tells the Puddles that Pathfinders do not look before they swing.',
              },
              outcomes: {
                success: 'You spring from the tar barrels to clear the pier before the skiff can cast off!',
              },
            },
          ],
        },
      },
    },

    'node-docks-combat': {
      id: 'node-docks-combat',
      type: 'combat',
      title: 'Skirmish at Puddles Pier Seven',
      location: 'The Puddles, Absalom',
      encounter: PUDDLES_DOCKS_ENCOUNTER,
      victoryFlag: 'docks_ambush_cleared',
      victoryNarration:
        '"Iron-Hook" Vorn drops his weighted boarding hook and raises his scarred hands under the swaying dock lanterns. The manifest tucked into his oilskin coat confirms he was shipping crates to Siege Tower Seven—giving your squad a sharper sense of what awaits in the Cairnlands.',
      noticesSeedOnVictoryId: 'seed-alkenstar-pyrite',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-lodge-absalom-hub',
    },

    'node-precipice-chase': {
      id: 'node-precipice-chase',
      type: 'chase',
      title: 'Pursuit Through the Precipice Quarter',
      location: 'Precipice Quarter Rooftops, Absalom',
      backdropUrl: chaseAlleyArt,
      narration:
        'Ruined decades ago by the same quake that flooded the Puddles, the Precipice Quarter is a haunted tangle of leaning tenements and spectral mist. An Aspis bronze-badge courier bolts across the eaves clutching a wax-sealed reinforcement order for Tower Seven! Catch them within 4 rounds before they reach the Cairnlands road.',
      quarryName: 'Aspis Dispatch Runner',
      maxRounds: 4,
      quarryLeadStart: 1,
      winFlag: 'courier_intercepted',
      loseFlag: 'courier_escaped',
      winSummary:
        'You corner the breathless courier atop a shattered aqueduct and seize the dispatch—the Aspis mercenary reinforcement will never reach Tower Seven!',
      loseSummary:
        'The runner vanishes into the misty ruins toward the Cairnlands. Expect extra Aspis muscle waiting inside Siege Tower Seven.',
      nextNodeId: 'node-lodge-absalom-hub',
      obstacles: [
        {
          id: 'ch-obs-1',
          stageNumber: 1,
          title: 'Collapsed Shingle Roof',
          description: 'Slick slate tiles slide down toward a two-story drop.',
          chasePointsRequired: 4,
          approaches: [
            { id: 'o1-a', label: 'Dash Across the Ridge Beam', skill: 'acrobatics', dc: 14, flavor: 'Sprint lightly across the splintering ridge.' },
            { id: 'o1-b', label: 'Vault the Chimney Gap', skill: 'athletics', dc: 14, flavor: 'Power-leap from brick chimney to dormer.' },
            { id: 'o1-c', label: 'Spot the Sound Joists', skill: 'crafting', dc: 13, flavor: 'Call out sturdy beams for the squad.' },
          ],
        },
        {
          id: 'ch-obs-2',
          stageNumber: 2,
          title: 'Wandering Spectral Mist',
          description: 'Pale remnants of Absalom’s quake swirl across a ruined bridge.',
          chasePointsRequired: 4,
          approaches: [
            { id: 'o2-a', label: 'Ward the Restless Echoes', skill: 'religion', dc: 15, flavor: 'Channel a brief prayer to part the chill.' },
            { id: 'o2-b', label: 'Read the Occult Current', skill: 'occultism', dc: 14, flavor: 'Step cleanly through the dead-zone seam.' },
            { id: 'o2-c', label: 'Duck Under the Broken Arch', skill: 'stealth', dc: 15, flavor: 'Slip silently past the drifting apparition.' },
          ],
        },
        {
          id: 'ch-obs-3',
          stageNumber: 3,
          title: 'Barricaded Watch Alley',
          description: 'The courier kicks over merchant crates to choke the exit lane.',
          chasePointsRequired: 4,
          approaches: [
            { id: 'o3-a', label: 'Hurl the Crates Aside', skill: 'athletics', dc: 15, flavor: 'Shoulder straight through the barricade.' },
            { id: 'o3-b', label: 'Pop the Side-Alley Padlock', skill: 'thievery', dc: 14, flavor: 'Cut through a shortcut courtyard.' },
            { id: 'o3-c', label: 'Raise a Herald’s Cry to Part the Crowd', skill: 'performance', dc: 15, flavor: 'Project your voice across the market lane and flash your Wayfinder so bystanders clear a lane.' },
          ],
        },
      ],
    },

    'node-cairnlands-road-ambush-conv': {
      id: 'node-cairnlands-road-ambush-conv',
      type: 'conversation',
      title: 'Act II · Ambush on the Cairnlands Causeway',
      location: 'Northern Siege Road, The Cairnlands',
      backdropUrl: cairnlandsCausewayMap,
      introNarration:
        'Twilight deepens to slate-violet as your squad leaves Absalom’s northern gatehouse behind and follows the cracked cobblestone causeway into the windswept Cairnlands. Half a mile short of Siege Tower Seven, where the road crosses a narrow gully between two shattered Chelish curtain walls, four iron braziers hiss awake—and steel glints behind overturned supply carts ahead!',
      startTurnId: 'causeway-1',
      returnNodeId: 'node-cairnlands-road-combat',
      nextNodeId: 'node-cairnlands-road-combat',
      turns: {
        'causeway-1': {
          id: 'causeway-1',
          speakerName: 'Aspis Ambush Captain',
          speakerRole: 'Consortium Roadblock',
          text: '“Hold it right there, Pathfinder pups! Factor Korvyn paid good gold to keep Tower Seven quiet until midnight. Drop those pretty bronze compasses on the cobblestones and walk back to Absalom—or leave your boots in the ditch!”',
          options: [
            { id: 'cw-bypass', label: 'Signal the squad into the old drainage ravine (Survival DC 15)', skill: 'survival', dc: 15, setsFlag: 's1_causeway_bypassed', concludesConversation: true, outcomes: { success: 'An old siege trench screens your squad from the roadblock. You slip past without engaging.', failure: 'The trench has collapsed. The captain spots you and orders the attack.' } },
            {
              id: 'cw-spot-flank',
              topicTag: 'Counter-Ambush',
              label: 'Spot the Fire-Sapper & Arbalest behind the carts and signal a snap counter-advance',
              tone: 'Tactical',
              skill: 'stealth',
              dc: 15,
              setsFlag: 'causeway_counter_ambush',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Before the captain finishes his boast, your scouts slip along the mossy rubble and call out every firing lane—catching the entire Aspis road crew Off-Guard on Round 1!',
                success:
                  'Your squad pivots swiftly into cover behind the bridge stone—catching the Aspis crew Off-Guard on Round 1!',
                failure:
                  'Loose gravel crunches underfoot as the arbalest snaps up his crossbow—“Loose bolts!”',
              },
            },
            {
              id: 'cw-intimidate',
              topicTag: 'Bold Challenge',
              label: 'Step forward, flare your Wayfinders bright, and dare them to stand against four Pathfinders',
              tone: 'Defiant',
              skill: 'intimidation',
              dc: 15,
              setsFlag: 'causeway_counter_ambush',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Blazing Wayfinder light cuts through the dusk mist—the hirelings flinch back in confusion, starting Round 1 Off-Guard!',
                success:
                  'Your crisp steel-and-spell discipline rattles the road crew, throwing their opening line Off-Guard!',
                failure:
                  'The captain barks a harsh laugh and raises his longsword. “Big talk for initiates! Take ’em!”',
              },
            },
            {
              id: 'cw-charge',
              topicTag: 'Direct Assault',
              label: 'Draw weapons and storm the bridge immediately!',
              tone: 'Heroic',
              concludesConversation: true,
              outcomes: {
                success:
                  'Your squad fans out across the dusk causeway as the Aspis roadblock surges forward!',
              },
            },
          ],
        },
      },
    },

    'node-cairnlands-road-combat': {
      id: 'node-cairnlands-road-combat',
      type: 'combat',
      title: 'Ambush on the Cairnlands Causeway',
      location: 'Northern Siege Road, The Cairnlands',
      encounter: CAIRNLANDS_CAUSEWAY_ENCOUNTER,
      victoryFlag: 'causeway_ambush_cleared',
      victoryNarration:
        'The last Aspis mercenary throws down his blade beside the sputtering braziers. From the captain’s satchel you recover a wax-sealed road dispatch signed “Factor Korvyn”—confirming the Consortium has already pried open the Azlanti floor hatch beneath Siege Tower Seven just up the ridge. Catch your breath with 10-Minute Recovery before approaching the ruined keep.',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-cairnlands-approach',
    },

    'node-cairnlands-approach': {
      id: 'node-cairnlands-approach',
      type: 'exploration',
      title: 'Siege Tower Seven Outer Ruins',
      location: 'Siege Tower Seven, The Cairnlands',
      backdropUrl: sunkenVaultMap,
      narration:
        'Beyond the causeway, ivy-choked Siege Tower Seven looms against the twilight sky. Fresh iron pry-marks scar an ancient Azlanti hatchway set into the cellar foundation, and rhythmic metallic clangs echo up through the stone—accompanied by a low, vibrating hum that makes every Wayfinder on your belts shiver softly. Use 10-Minute Recovery if needed, scout the perimeter carefully (sweeping the shadowed walls may reveal hidden approaches), and then descend into the cellar.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Investigate the wagon ruts or search the outer perimeter around Siege Tower Seven before descending.',
      hotspots: [
        {
          id: 'hs-tower-tracks',
          alternateLore: { names: ["Cairnlands","Scouting"], dc: 13 },
          label: 'Read the Bootprints & Wagon Ruts',
          description: 'Assess how many intruders went down into Tower Seven’s cellar.',
          skill: 'survival',
          dc: 14,
          isSecret: true,
          setFlagOnSuccess: 'cairn_tracks_read',
          outcomes: {
            criticalSuccess:
              'Heavy Aspis iron-shod boots descended in two waves—the first crew guards the upper antechamber while their Factor dragged a brass relay cradle deeper down!',
            success:
              'Fresh Aspis bootprints lead down the main stair, with dropped crossbow bolts and scorched oil rags near the threshold.',
            failure:
              'Dry Cairnlands dust makes it hard to tell how many boots crossed the threshold.',
            criticalFailure:
              'The tracks look weeks old—this vault may already be completely deserted.',
          },
        },
        {
          id: 'hs-vent-grate',
          label: 'Inspect the Overgrown Masonry Vent',
          description: 'Examine the rusted iron grate choked with briars along the western wall.',
          skill: 'stealth',
          dc: 15,
          isSecret: true,
          setFlagOnSuccess: 'secret_stair_discovered',
          outcomes: {
            criticalSuccess:
              'You slip aside a rusted grate leading straight onto the vault’s shadowed rim—your squad can catch the Aspis cell Off-Guard on Round 1!',
            success:
              'A narrow drainage chute lets your scouts creep close unseen, catching foes Off-Guard on Round 1.',
            failure:
              'Only collapsed rubble blocks the side vents—the main stair is your way in.',
            criticalFailure:
              'A loose stone tumbles loudly down the shaft; hopefully the ringing hammer blows below drowned it out.',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: mapCairnlandsTowerSeven,
        aspectRatio: '16 / 9',
        startXPct: 47,
        startYPct: 89,
        ambientHint: '',
        markers: [
          {
            id: 'mk-cairn-tracks',
            label: 'Muddy Wagon Ruts & Bootprints',
            subtitle: 'Approach Causeway',
            kind: 'skill_check',
            xPct: 49,
            yPct: 72,
            hotspotId: 'hs-tower-tracks',
          },
          {
            id: 'mk-cairn-vent',
            label: 'Overgrown Masonry Vent Grate',
            subtitle: 'Hidden Side Approach · Western Wall',
            kind: 'skill_check',
            xPct: 15,
            yPct: 28,
            hiddenByDefault: true,
            hiddenUntilAnyFlag: ['cairn_tracks_read', 'cairn_campfire_intel'],
            discoverRadiusPct: 17,
            discoveryNote: 'Tucked beneath the briars along the western ruin wall, a rusted iron drainage vent overlooks the cellar rim.',
            hotspotId: 'hs-vent-grate',
          },
          {
            id: 'mk-cairn-waystone',
            label: 'Sunken Azlanti Waystone',
            subtitle: 'Hidden Relic · Southwest Weeds',
            kind: 'event',
            xPct: 18,
            yPct: 78,
            hiddenByDefault: true,
            hiddenUntilAnyFlag: ['seed_noticed_hum'],
            discoverRadiusPct: 16,
            discoveryNote: 'A mossy First Age boundary stone pulses softly in answer to your squad’s bronze Wayfinders.',
            eventText:
              'Half-swallowed by Cairnlands heather stands an octagonal Azlanti mile-marker etched with star-charts that still hum with faint harmonic energy.',
            inlineDialogue: {
              greeting:
                'A small recessed socket in the pillar matches the exact diameter of a Pathfinder Wayfinder.',
              options: [
                {
                  id: 'waystone-attune',
                  topicTag: 'Resonance Ward',
                  stayOnTurn: true,
                  label: 'Press your Wayfinder into the star-socket to draw out the dormant ward',
                  skill: 'arcana',
                  dc: 14,
                  setsFlag: 'valsin_impressed',
                  lootFound: {
                    name: 'Scroll of Heal (Rank 1)',
                    gpValue: 4,
                    description: 'Preserved inside a watertight brass cylinder beneath the Azlanti mile-marker.',
                  },
                  outcomes: {
                    criticalSuccess:
                      'Azure starlight ripples through your squad’s Wayfinders with an unmistakable protective blessing—and a hidden base compartment clicks open, revealing an untouched Scroll of Heal!',
                    success:
                      'The star-socket chimes softly, bolstering your squad’s resolve and releasing a sealed Scroll of Heal from its base.',
                    failure:
                      'The ancient runes flare dimly and fade—too much salt wind has eroded the outer channel.',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-cairn-campfire',
            label: 'Smoldering Aspis Campfire',
            subtitle: 'Smuggler Watch Camp',
            kind: 'event',
            xPct: 87,
            yPct: 78,
            eventText:
              'A ring of blackened stones still curls with thin woodsmoke beside hastily dropped bedrolls and banded supply crates—the Aspis crew descended into the vault only minutes ago.',
            inlineDialogue: {
              greeting:
                'Beside the warm embers lie a half-burned watch parchment and an unlatched leather courier pack.',
              options: [
                {
                  id: 'camp-search-pack',
                  topicTag: 'Search Supplies',
                  stayOnTurn: true,
                  label: 'Rummage through the abandoned Aspis supply pack',
                  lootFound: {
                    name: 'Lesser Smokestick',
                    gpValue: 3,
                    description: 'Creates a 5-ft burst of concealing smoke (recovered from the Aspis watch camp).',
                  },
                  outcomes: {
                    success:
                      'Tucked beneath spare lantern wicks and dried rations you recover an unused Lesser Smokestick!',
                  },
                },
                {
                  id: 'camp-read-tally',
                  topicTag: 'Inspect',
                  stayOnTurn: true,
                  label: 'Examine the charred shift tally and ash ring beside the firepit',
                  skill: 'survival',
                  dc: 14,
                  isSecret: true,
                  setsFlag: 'cairn_campfire_intel',
                  outcomes: {
                    criticalSuccess:
                      'The surviving lines warn: “Watch the central brass guardian’s steam vent—its halberd reaches far across the circular stone dais! Factor Korvyn is already prepping the lower Sanctum.”',
                    success:
                      'You make out a hasty scribbled warning about the clockwork guardian’s long halberd reach and steam vents.',
                    failure:
                      'Only singed supply counts for rope, crowbars, and lamp oil remain legible.',
                    criticalFailure:
                      'The charred note appears to claim all ancient guardians inside Tower Seven have already been safely dismantled.',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-cairn-banners',
            label: 'Tattered Chelish Siege Standards',
            subtitle: 'Eastern Battlement',
            kind: 'event',
            xPct: 84,
            yPct: 27,
            eventText:
              'Ragged crimson standards hang limp along the shattered eastern battlement—relics of an ancient failed siege against Absalom’s impenetrable walls.',
            inlineDialogue: {
              greeting:
                'As your squad approaches the weathered battlements, the wind carries a faint harmonic thrum straight up from the bedrock beneath the tower.',
              options: [
                {
                  id: 'banner-history',
                  topicTag: 'Wayfinder Resonance',
                  stayOnTurn: true,
                  label: 'Hold your Wayfinder against the humming battlement stone',
                  skill: 'nature',
                  dc: 14,
                  isSecret: true,
                  setsFlag: 'seed_noticed_hum',
                  noticesSeedId: 'seed-starstone-hum',
                  outcomes: {
                    criticalSuccess:
                      'Your Wayfinder vibrates like a struck tuning fork—this tower’s foundations were quarried directly atop an Azlanti ley-conduit connected to the Starstone itself!',
                    success:
                      'The compass needle locks dead-center on the hatchway inside Tower Seven, echoing a distant subterranean chime.',
                    failure:
                      'The breeze rattles the tattered cloth; if magic lingers here, it lies deeper underground.',
                    criticalFailure:
                      'The vibration feels like harmless wind resonance whistling through cracked Chelish masonry.',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-cairn-hatch',
            label: 'Pried-Open Azlanti Hatchway',
            subtitle: 'Descend into the Tower Seven Cellar (Act III)',
            kind: 'climax',
            xPct: 55,
            yPct: 26,
            targetNodeId: 'node-tower-cellar-conv',
            eventText:
              'Warm amber lantern light spills up through the pried brass hatch inside the circular ruin. Clanking clockwork gears and crisp Aspis commands echo from the cellar below—descend when ready!',
          },
        ],
      },
      nextNodeId: 'node-tower-cellar-conv',
      nextLabel: 'Descend into the Tower Seven Cellar (Act III)',
    },

    'node-tower-cellar-conv': {
      id: 'node-tower-cellar-conv',
      type: 'conversation',
      title: 'Act III · Threshold of the Sunken Vault',
      location: 'Upper Antechamber Stair, Siege Tower Seven',
      backdropUrl: sunkenVaultMap,
      introNarration:
        'Descending the spiral stair beneath the pried brass hatch, you emerge onto an arched stone landing overlooking the Sunken Starstone Antechamber. Below, four iron wall sconces flicker across a circular runic dais where a towering brass Clockwork Warden grinds its halberd. At the far doorway stands a sleek man in a burgundy coat pinned with a brass serpent—Factor Korvyn—barking final orders to his vanguard before slipping deeper into the Sanctum.',
      startTurnId: 'cellar-1',
      returnNodeId: 'node-vault-combat',
      nextNodeId: 'node-vault-combat',
      turns: {
        'cellar-1': {
          id: 'cellar-1',
          speakerName: 'Factor Korvyn',
          speakerRole: 'Aspis Consortium Field Overseer',
          isTopicHub: true,
          hubPrompt: 'Press Korvyn for answers or rattle his crew before the Antechamber battle begins.',
          text: '“Well, well—Valsin’s fresh initiates made it past my roadblock. Impressive! Sadly, you’re an hour too late. The upper guardian is already awake, and the real prize lies in the Calibration Sanctum below. Stay up here and entertain my vanguard while I finish harvesting the core!”',
          options: [
            {
              id: 'cellar-ask-astrolabe',
              topicTag: 'Interrogate',
              stayOnTurn: true,
              label: '“Who hired the Aspis Consortium—and what does the Split Brass Astrolabe mean?”',
              tone: 'Sharp',
              outcomes: {
                success:
                  'Korvyn’s smooth smirk twitches for half a heartbeat. “My, my—someone’s been snooping around the Wall of Names. Let’s just say our client in the Mana Wastes pays twice what the Grand Lodge offers, and they don’t bury First Age wonders in dusty basements.”',
              },
            },
            {
              id: 'cellar-rattle-crew',
              topicTag: 'Undermine Morale',
              stayOnTurn: true,
              label: 'Call out that Korvyn is leaving his own crew behind as bait for a mindless clockwork!',
              tone: 'Persuasive',
              skill: 'intimidation',
              dc: 15,
              setsFlag: 'korvyn_morale_shaken',
              outcomes: {
                criticalSuccess:
                  'The Aspis crossbowman and duelist trade uneasy glances as Korvyn steps backward through the inner arch—you have fractured their trust in their overseer!',
                success:
                  'Your sharp taunt lands; several hirelings hesitate as Korvyn slips toward the lower stair.',
                failure:
                  'Korvyn chuckles coldly. “Nice try, Pathfinders—my crew knows who signs their hazard pay.”',
              },
            },
            {
              id: 'cellar-breach',
              topicTag: 'Engage Vanguard',
              concludesConversation: true,
              label: 'Drop into the Antechamber — Break Through the Aspis Vanguard & Clockwork Warden!',
              tone: 'Heroic',
              outcomes: {
                success:
                  'Korvyn sweeps through the inner blast arch as the Clockwork Warden’s steam valves shriek and the Aspis vanguard leaps onto the raised Starstone dais!',
              },
            },
          ],
        },
      },
    },

    'node-vault-combat': {
      id: 'node-vault-combat',
      type: 'combat',
      title: 'The Sunken Starstone Antechamber',
      location: 'Upper Vault Beneath Siege Tower Seven',
      encounter: VAULT_CLIMAX_ENCOUNTER,
      victoryFlag: 'vault_relay_recovered',
      victoryNarration:
        'With a final shriek of escaping steam, the Cairn Clockwork Warden crashes onto the circular Starstone dais and the Aspis vanguard yields. Across the northern wall, the heavy Azlanti blast doors stand cracked ajar—spilling cool azure light and a deep harmonic hum from the Calibration Gallery below. Patch your wounds with 10-Minute Recovery before pursuing Factor Korvyn!',
      noticesSeedOnVictoryId: 'seed-starstone-hum',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-inner-sanctum-explore',
    },

    'node-inner-sanctum-explore': {
      id: 'node-inner-sanctum-explore',
      type: 'exploration',
      title: 'The Azlanti Calibration Gallery',
      location: 'Deep Vault Passage · Beneath Siege Tower Seven',
      backdropUrl: azlantiSanctumMap,
      narration:
        'A winding marble stair descends from the Sunken Antechamber into a narrow circular gallery lined with humming glass conduits and overturned Aspis worktables. Through the gilded archway ahead glows the central Resonance Sanctum where Factor Korvyn is overloading an Azlanti crystal construct. Before breaching the final chamber, inspect the calibration consoles, Korvyn’s field desk, and the ancient maintenance alcove (and use 10-Minute Recovery if anyone is still bruised).',
      allowExplorationActivityPick: true,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: 'Factor Korvyn’s resonance extraction is surging below — at most 20 minutes (2 short rests) before the conduit overloads.',
      minHotspotsRequired: 2,
      requiredAttemptGroups: ['s1-calibration-read', 's1-calibration-ground'],
      derivedFlags: [{ requiresAll: ['s1_calibration_read', 's1_calibration_grounded'], setsFlag: 'sanctum_pylons_stabilized' }],
      minHotspotsHint: 'Attempt both calibration stages (read the sequence and ground the circuit) before breaching the Sanctum.',
      hotspots: [
        {"id":"hs-s1-light","label":"Illuminate the engraved instruction plate","description":"Illuminate a dark recess to read its ordinary, non-magical markings.","utilitySpell":{"names":["Light"],"minRank":0,"minutes":0},"setFlagOnSuccess":"s1_calibration_plate_seen","outcomes":{"success":"The light reveals the engraved sequence labels and an old repair notation."}},
        { id: 'hs-s1-ground-thievery', label: 'Isolate the pressure release latch', description: 'Open the mechanical bleed valve without touching its live conduit.', skill: 'thievery', dc: 16, exclusiveGroup: 's1-calibration-ground', setFlagOnSuccess: 's1_calibration_grounded', outcomes: { success: 'You open the mechanical bleed valve. With the correct glyph sequence the shielding will fail.', failure: 'The valve seizes; the shielding remains active.' } },
        {"id":"hs-s1-ward-prayer","exclusiveGroup":"s1-calibration-read","label":"Read the ancient warding invocation","description":"Read the ancient warding invocation","skill":"religion","dc":16,"setFlagOnSuccess":"s1_calibration_read","outcomes":{"success":"You identify a protective invocation and record its relationship to the mechanism.","failure":"The invocation is too incomplete."}},
        {"id":"hs-s1-grounding","exclusiveGroup":"s1-calibration-ground","label":"Ground the surging conduits","description":"Ground the surging conduits","skill":"crafting","dc":15,"setFlagOnSuccess":"s1_calibration_grounded","outcomes":{"success":"You ground the live feed. A correctly read sequence will now strip the construct’s shielding.","failure":"The grounding clamp twists free."}},
        {
          id: 'hs-sanctum-pylons',
          exclusiveGroup: 's1-calibration-read',
          alternateLore: { names: ['Azlanti', 'Engineering'], dc: 13 },
          label: 'Read the Harmonic Pylon Sequence (Arcana / Lore)',
          description: 'Bleed off excess charge from the crystal power conduits feeding the Resonance Sanctum ahead.',
          skill: 'arcana',
          dc: 15,
          setFlagOnSuccess: 's1_calibration_read',
          outcomes: {
            criticalSuccess:
              'You decipher the First Age cadence. A grounded circuit can now disable the construct’s shield.',
            success:
              'The glyph order is clear; ground the circuit to disable the shielding.',
            failure:
              'Sparks snap back across your gauntlets as the brass shunt locks stubbornly in place.',
          },
        },
        {
          id: 'hs-korvyn-ledger',
          alternateLore: { names: ["Mercantile","Accounting","Underworld"], dc: 13 },
          label: 'Examine Korvyn’s Open Field Ledger',
          description: 'Skim the wax-stamped manifests and cipher notes left on the Aspis worktable.',
          skill: 'society',
          dc: 15,
          isSecret: true,
          setFlagOnSuccess: 'seed_noticed_astrolabe',
          noticesSeedId: 'seed-split-astrolabe',
          outcomes: {
            criticalSuccess:
              'Stamped inside the leather cover is a clean impression of the Split Brass Astrolabe beside a ciphered shipping route bound for Alkenstar—naming a buyer only as “The Horologist.”',
            success:
              'A quick glance reveals Alkenstar shipping codes paired with a tiny embossed Split Brass Astrolabe mark.',
            failure:
              'Most entries are dry wage tallies and rations for a dozen hired sappers.',
            criticalFailure:
              'You interpret the cipher as a routine Chelish tax ledger from a century ago.',
          },
        },
        {
          id: 'hs-azlanti-cache',
          label: 'Pop the Emergency Field-Med & Talisman Niche',
          description: 'An Aspis supply chest sits half-latched beside the wall conduit.',
          skill: 'thievery',
          dc: 14,
          setFlagOnSuccess: 'sanctum_cache_claimed',
          lootFound: {
            name: 'Lesser Healing Potion',
            gpValue: 12,
            description: 'Salvaged from Korvyn’s reserve medical kit before the final clash (2d8+5 HP).',
          },
          outcomes: {
            criticalSuccess:
              'You flick the brass tumbler open cleanly without a sound and claim a crisp Lesser Healing Potion for the final showdown!',
            success:
              'You pry the latch cleanly and recover a Lesser Healing Potion from the velvet tray.',
            failure:
              'The spring-lock jams tight—no time to force it while Korvyn is powering up the core ahead.',
          },
        },
      ],
      optionalPuzzle: {
        id: 'puz-s1-star-dial',
        title: 'The Locked Azlanti Star-Dial Alcove',
        subtitle: 'Optional First Age Secret Reliquary',
        prompt:
          'Set into a side recess of the Calibration Gallery is a sealed First Age brass reliquary guarded by three concentric alignment dials. Ignoring it will not slow your pursuit of Factor Korvyn, but matching the three readings observed across Absalom and Tower Seven unlocks an untouched reserve cache.',
        clueFlags: [
          { flag: 'seed_noticed_astrolabe', hint: 'Wall of Names / Ledger Clue: The erased benefactor seal is a Split Brass Astrolabe.' },
          { flag: 'seed_noticed_pyrite', hint: 'Apothecary Clue: The Mana Wastes insulating dust is refined Alkenstar Pyrite.' },
          { flag: 'seed_noticed_hum', hint: 'Wayfinder Resonance Clue: Tower Seven’s bedrock hum links straight to a Starstone Ley-Conduit.' },
        ],
        dials: [
          {
            id: 'dial-mark',
            label: 'Outer Ring (Benefactor Mark)',
            options: ['Crowned Serpent', 'Split Brass Astrolabe', 'Gilded Compass'],
            correctOption: 'Split Brass Astrolabe',
          },
          {
            id: 'dial-reagent',
            label: 'Middle Ring (Insulating Reagent)',
            options: ['Alkenstar Pyrite', 'Chelish Brimstone', 'Osiriani Natron'],
            correctOption: 'Alkenstar Pyrite',
          },
          {
            id: 'dial-source',
            label: 'Inner Ring (Resonance Conduit)',
            options: ['Sunken Puddles Vault', 'Starstone Ley-Conduit', 'Harbor Lighthouse'],
            correctOption: 'Starstone Ley-Conduit',
          },
        ],
        bypassSkill: 'occultism',
        bypassDc: 21,
        failureHint: "The outer ring bears the Split Brass Astrolabe.",
        setsFlagOnSolve: 's1_star_dial_solved',
        lootReward: {
          name: 'Aeon Stone (Dull Gray, Etched Azlanti Relic)',
          gpValue: 18,
          description: 'An intact First Age resonant trinket prized by the Grand Archive.',
        },
        solveNarration:
          'The three brass rings click into harmonic alignment and the reliquary slides open with a chime, revealing a velvet-lined First Age Aeon Stone.',
        failNarration:
          'The brass tumblers groan and snap back to neutral—no trap fires, and you can either retry or move straight on to confront Korvyn.',
      },
      nextNodeId: 'node-sanctum-boss-combat',
      nextLabel: 'Breach the Resonance Sanctum — Confront Factor Korvyn!',
    },

    'node-sanctum-boss-combat': {
      id: 'node-sanctum-boss-combat',
      type: 'combat',
      title: 'Climax: The Azlanti Resonance Sanctum',
      location: 'Heart of Siege Tower Seven, The Cairnlands',
      encounter: AZLANTI_SANCTUM_ENCOUNTER,
      victoryFlag: 'sanctum_climax_won',
      victoryNarration:
        'As the Overcharged Resonance Construct dims into silence and Factor Korvyn drops his gilded rapier across the astrolabe rings, the blinding cyan arcs settle into a steady, cathedral-like golden glow. Your four Wayfinders ring softly in harmony with the ancient relay core.',
      noticesSeedOnVictoryId: 'seed-starstone-hum',
      allowPostCombatRecovery: false,
      nextNodeId: 'node-victory-parley',
    },

    'node-victory-parley': {
      id: 'node-victory-parley',
      type: 'conversation',
      title: 'The Resonance Core & Captured Factor',
      location: 'Azlanti Resonance Sanctum, Beneath Siege Tower Seven',
      backdropUrl: azlantiSanctumMap,
      introNarration:
        'Smoke curls from spent flasks as the dust settles across the glowing brass astrolabe dais. Factor Korvyn leans gingerly against an octagonal pillar with his hands raised, nursing a bruised shoulder, while the ancient Starstone Resonance Core hovers steadily in its cradle—awaiting your squad’s decision.',
      startTurnId: 'epilogue-1',
      returnNodeId: 'node-confirmation-eve',
      nextNodeId: 'node-confirmation-eve',
      turns: {
        'epilogue-1': {
          id: 'epilogue-1',
          speakerName: 'Factor Korvyn',
          speakerRole: 'Captured Aspis Overseer',
          isTopicHub: true,
          hubPrompt: 'Question Korvyn, decide what happens to him, then decide how your newly minted Pathfinders secure the Resonance Core.',
          text: '“Alright, alright—hands up! You win, Pathfinders. Keep your blades sheathed and I’ll walk quietly to Absalom’s Watch. Though between you and me… you have no idea what kind of hornet’s nest you just poked beneath this city.”',
          options: [
            {
              id: 'epi-question-buyer',
              topicTag: 'Interrogate Korvyn',
              stayOnTurn: true,
              label: '“Who paid for this core, and why did they want an Azlanti relay from the Cairnlands?”',
              tone: 'Pressing',
              skill: 'diplomacy',
              dc: 15,
              setsFlag: 'korvyn_interrogated',
              noticesSeedId: 'seed-alkenstar-pyrite',
              outcomes: {
                criticalSuccess:
                  'Korvyn sighs and taps his split-coin charm. “Never saw their face—only letters sealed in Alkenstar pyrite wax and stamped with a split brass astrolabe. They didn’t want the gold; they wanted the resonance coordinates pointing toward three other dormant vaults across the Inner Sea.”',
                success:
                  'Korvyn shrugs reluctantly. “An anonymous buyer paying in Alkenstar gold. They told us this relay was only the first tuning fork in a much larger network.”',
                failure:
                  'Korvyn gives a tight, bruised smile. “Do I look eager to get assassinated in an Absalom jail cell? Ask your Venture-Captain—maybe his archives know more than they tell initiates.”',
              },
            },
            {
              id: 'epi-fate-watch',
              topicTag: 'Korvyn’s Fate',
              stayOnTurn: true,
              label: 'Bind Korvyn’s wrists and march him to the Absalom Watch',
              tone: 'Lawful',
              choice: {
                id: 's1_korvyn_fate',
                value: 'watch',
                summary: 'Handed Factor Korvyn over to the Absalom Watch.',
                traits: ['lawful'],
                dmHook: 'Korvyn sits in a Watch cell. The Aspis may buy his release, or silence him, before the squad can question him again.',
              },
              outcomes: {
                success:
                  'Korvyn sighs theatrically as the cord bites. “The Watch. How wonderfully dull. Do give the night sergeant my regards; we’ve met.”',
              },
            },
            {
              id: 'epi-fate-society',
              topicTag: 'Korvyn’s Fate',
              stayOnTurn: true,
              label: 'Bring Korvyn to Valsin for quiet Society questioning instead',
              tone: 'Shrewd',
              choice: {
                id: 's1_korvyn_fate',
                value: 'society',
                summary: 'Brought Factor Korvyn back to the Grand Lodge for Society questioning instead of the Watch.',
                traits: ['shrewd'],
                dmHook: 'Korvyn is held under the Lodge. Whoever inside the Society tipped off the Aspis now knows he is there.',
              },
              outcomes: {
                success:
                  'Korvyn’s eyebrows rise. “Not the Watch? Now that is interesting. Your Venture-Captain must want answers he doesn’t want written down.”',
              },
            },
            {
              id: 'epi-fate-released',
              topicTag: 'Korvyn’s Fate',
              stayOnTurn: true,
              label: 'Let Korvyn walk, in exchange for his buyer’s courier route',
              tone: 'Pragmatic',
              setsFlag: 'korvyn_released',
              choice: {
                id: 's1_korvyn_fate',
                value: 'released',
                summary: 'Let Factor Korvyn go free in exchange for his buyer’s courier route.',
                traits: ['pragmatic'],
                dmHook: 'Korvyn owes the squad and resents it. He returns as a reluctant informant or a rival. Valsin will ask where the prisoner went.',
              },
              outcomes: {
                success:
                  'Korvyn scratches three words and a harbor berth number onto the back of a cargo tag and flicks it to you. “Pleasure doing business, Pathfinders.” He is gone up the stair before the dust settles.',
              },
            },
            {
              id: 'epi-archive-choice',
              topicTag: 'Grand Archive Protocol',
              label: 'Carefully catalog the astrolabe harmonics and carry the Wayfinder Core intact to the Grand Archive',
              tone: 'Scholarly',
              setsFlag: 'relay_secured_archive',
              requiresAnyFlag: ['choice:s1_korvyn_fate:watch', 'choice:s1_korvyn_fate:society', 'choice:s1_korvyn_fate:released'],
              choice: {
                id: 's1_relay_protocol',
                value: 'archive',
                summary: 'Carried the Resonance Core intact to the Grand Archive.',
                traits: ['scholarly'],
                dmHook: 'The core is in the Grand Archive vaults. Someone inside the Lodge may try to study or steal it.',
              },
              concludesConversation: true,
              outcomes: {
                success:
                  'You sketch every rune ring into your Confirmation journals before cradling the warm brass core safely in velvet—an exemplary report for Master Kreighton Shaine and the Grand Archive.',
              },
            },
            {
              id: 'epi-seal-choice',
              topicTag: 'Vigilant Seal Protocol',
              label: 'Dampen the Starstone conduit permanently so no rival faction can tap it again',
              tone: 'Cautious',
              setsFlag: 'relay_sealed_vigilant',
              requiresAnyFlag: ['choice:s1_korvyn_fate:watch', 'choice:s1_korvyn_fate:society', 'choice:s1_korvyn_fate:released'],
              choice: {
                id: 's1_relay_protocol',
                value: 'sealed',
                summary: 'Permanently dampened the Starstone conduit so no one can tap it again.',
                traits: ['cautious'],
                dmHook: 'The relay network has one dead node. The buyer must find another route, which buys time.',
              },
              concludesConversation: true,
              outcomes: {
                success:
                  'You reverse the four crystal shunts until the sanctum’s hum fades safely to silence, securing the core and locking the ancient conduit away from reckless hands.',
              },
            },
            {
              id: 'epi-horizon-choice',
              topicTag: 'Horizon Hunters Protocol',
              label: 'Attune your squad’s Wayfinders to the relay’s resonance before lifting the core',
              tone: 'Adventurous',
              setsFlag: 'relay_attuned_horizon',
              noticesSeedId: 'seed-starstone-hum',
              requiresAnyFlag: ['choice:s1_korvyn_fate:watch', 'choice:s1_korvyn_fate:society', 'choice:s1_korvyn_fate:released'],
              choice: {
                id: 's1_relay_protocol',
                value: 'attuned',
                summary: 'Attuned the squad’s Wayfinders to the relay’s resonance before lifting the core.',
                traits: ['adventurous'],
                dmHook: 'The squad’s Wayfinders now point toward the southern seas, and anything else tuned to the network can sense them.',
              },
              concludesConversation: true,
              outcomes: {
                success:
                  'For a breathtaking second, all four of your Wayfinders chime in clear golden unison—imprinting a faint directional bearing toward the distant southern seas before the core settles quietly in your pack.',
              },
            },
          ],
        },
      },
    },

    'node-confirmation-eve': {
      id: 'node-confirmation-eve',
      type: 'downtime',
      title: 'The Eve of Confirmation',
      location: 'Grand Lodge of Absalom, After Dark',
      backdropUrl: grandLodgeHero,
      narration:
        'It is near midnight by the time you limp back through the Grand Lodge gates. The toast in Skyreach is not until the bells ring, and for one quiet hour nobody needs anything from you; four free days follow tomorrow’s Confirmation. Lamps burn in the Archive windows, someone is still in the sparring yard, and Bramble is packing up his cart. Each of you drifts somewhere, and someone is waiting there with a question.',
      nextNodeId: 'node-debrief',
      nextLabel: 'Ring the Bells for the Confirmation Toast',
      vignettes: [
        {
          id: 'dt-valsin-balcony',
          title: 'The Balcony Above Skyreach',
          npcId: 'npc-ambrus-valsin',
          npcName: 'Venture-Captain Ambrus Valsin',
          npcRole: 'Chamberlain of the Grand Lodge',
          location: 'Skyreach Balcony',
          setup:
            'Valsin leans on the stone rail with his collar open, watching the Starstone Cathedral glow over the harbor. He does not turn around when you step out.',
          prompt:
            '“Every initiate gives me the recruiting-hall answer when I ask why they joined. You’re a Field Agent in an hour, so give me the true one. Why are you here?”',
          responses: [
            {
              id: 'dt-valsin-someone-lost',
              label: '“To find someone the Society lost.”',
              tone: 'Devoted',
              reply:
                'Valsin is quiet for a moment. “Give me a name some evening, and I’ll pull the expedition logs myself. No promises about what’s in them.”',
              choice: {
                id: 's1_dt_why_joined',
                value: 'someone_lost',
                scope: 'character',
                summary: '{pc} told Valsin they joined to find someone the Society lost.',
                traits: ['devoted'],
                note: '{pc} joined the Pathfinders to find someone the Society lost.',
                dmHook: 'Ask the player who. Valsin’s offer to pull the expedition logs is a ready-made personal side story.',
              },
            },
            {
              id: 'dt-valsin-bigger-world',
              label: '“Because the world is bigger than where I started.”',
              tone: 'Curious',
              reply:
                'He smiles at the harbor. “It is. Much bigger, and most of it is trying to kill you. Enjoy it anyway. I did.”',
              choice: {
                id: 's1_dt_why_joined',
                value: 'bigger_world',
                scope: 'character',
                summary: '{pc} told Valsin they joined because the world is bigger than where they started.',
                traits: ['curious'],
                note: '{pc} joined the Pathfinders to see a bigger world than the one they grew up in.',
                dmHook: 'Give {pc} the first look at somewhere new in a later chapter.',
              },
            },
            {
              id: 'dt-valsin-debt',
              label: '“I owe a debt. This is how I pay it.”',
              tone: 'Haunted',
              reply:
                '“Then pay it carefully,” Valsin says, finally turning to look at you. “Debts have a way of growing when you’re not watching. If it ever comes due here, come to me first.”',
              choice: {
                id: 's1_dt_why_joined',
                value: 'debt',
                scope: 'character',
                summary: '{pc} told Valsin they joined the Society to pay off a debt.',
                traits: ['dutiful'],
                note: '{pc} joined the Pathfinders to pay off a debt.',
                dmHook: 'Ask the player what the debt is and to whom. Let it come due in Act I or II.',
              },
            },
            {
              id: 'dt-valsin-turn-it-around',
              requiresFlag: 'valsin_worry_spotted',
              label: '“You were worried this morning, about that dispatch. Why?”',
              tone: 'Perceptive',
              reply:
                'Valsin’s jaw works. “Because the Aspis knew which tower to dig under before my own scouts did. Someone inside these walls is selling us. Keep that to yourself.”',
              choice: {
                id: 's1_dt_why_joined',
                value: 'pressed_valsin',
                scope: 'character',
                summary: '{pc} turned Valsin’s question around and learned he suspects a traitor inside the Lodge.',
                traits: ['perceptive'],
                note: '{pc} learned from Valsin that he suspects someone inside the Grand Lodge is selling secrets to the Aspis.',
                dmHook: 'Valsin now treats {pc} as a confidant on the mole hunt.',
              },
            },
          ],
        },
        {
          id: 'dt-dalen-stables',
          title: 'Mending Tack in the Stable Yard',
          npcId: 'npc-dalen',
          npcName: 'Dalen Korr',
          npcRole: 'Cairnlands Quartermaster',
          location: 'Grand Lodge Stable Yard',
          setup:
            'Dalen sits on an upturned bucket under a lantern, stitching a torn harness strap with more force than it needs. He came to deliver his wagon report and has not gone home.',
          prompt: '“Couldn’t sleep either? Hold this end. Talk if you want, or don’t.”',
          responses: [
            {
              id: 'dt-dalen-kept',
              requiresFlag: 'choice:s1_dalen_secret:kept',
              label: '“Your secret’s still safe with us.”',
              tone: 'Loyal',
              reply:
                'Dalen’s needle stops. “I know. That’s what keeps me up.” He pulls the stitch tight. “When Lira’s free, I’ll tell Tessa myself. I owe you that much honesty, at least.”',
              choice: {
                id: 's1_dt_dalen',
                value: 'reassured',
                scope: 'character',
                summary: '{pc} reassured Dalen that his secret was safe.',
                traits: ['loyal'],
                note: '{pc} reassured Dalen in the stable yard that his secret was safe with them.',
                dmHook: 'Dalen plans to confess once his sister Lira is free. Helping free her pays off two threads.',
              },
            },
            {
              id: 'dt-dalen-told',
              requiresFlag: 'choice:s1_dalen_secret:told_tessa',
              label: '“I’d tell Tessa again, Dalen. But I’m sorry it cost you.”',
              tone: 'Principled',
              reply:
                'He doesn’t look up. “Archive suspended my license an hour ago. Lira’s still bonded.” A long pause. “You did what Pathfinders do. Doesn’t mean I have to like you for it.”',
              choice: {
                id: 's1_dt_dalen',
                value: 'stood_by_it',
                scope: 'character',
                summary: '{pc} stood by telling Tessa, and apologized to Dalen for the cost.',
                traits: ['principled'],
                note: '{pc} apologized to Dalen without taking back what they told Tessa.',
                dmHook: 'Dalen’s license is suspended. He is bitter but not an enemy, and helping Lira could win him back.',
              },
            },
            {
              id: 'dt-dalen-urged',
              requiresFlag: 'choice:s1_dalen_secret:urged_confession',
              label: '“Are you still going to tell her?”',
              tone: 'Earnest',
              reply:
                '“Tomorrow,” Dalen says, then laughs at himself. “Gods, listen to me. Yes. Tomorrow. Will you come?”',
              choice: {
                id: 's1_dt_dalen',
                value: 'will_go_with_him',
                scope: 'character',
                summary: '{pc} agreed to stand with Dalen when he confesses to Tessa.',
                traits: ['compassionate'],
                note: '{pc} promised to be there when Dalen confesses to Tessa.',
                dmHook: 'Open Session 2 with Dalen’s confession to Tessa, and {pc} beside him.',
              },
            },
            {
              id: 'dt-dalen-lira',
              requiresFlag: 'dalen_confessed',
              label: '“Tell me about your sister.”',
              tone: 'Compassionate',
              reply:
                'Some of the tension leaves his shoulders. “Lira. Younger than me, smarter than me. She signed the bond to pay for our mother’s healer. The moneylender’s a man called Oszkar Venn, down in the Puddles. Bronze rings on every finger.”',
              choice: {
                id: 's1_dt_dalen',
                value: 'asked_about_lira',
                scope: 'character',
                summary: '{pc} asked Dalen about his sister Lira and learned the name of her moneylender, Oszkar Venn.',
                traits: ['compassionate'],
                note: '{pc} knows Dalen’s sister Lira is debt-bonded to Oszkar Venn in the Puddles.',
                dmHook: 'Oszkar Venn wears bronze rings; he is an Aspis money-launderer. Natural side-story hook in Absalom.',
              },
            },
            {
              id: 'dt-dalen-stories',
              label: 'Swap road stories until the lantern burns low',
              tone: 'Easygoing',
              reply:
                'Dalen turns out to have a terrible story about a gelatinous cube and a wagon of pickled eggs, and he tells it very badly. It is the best you have felt all day.',
              choice: {
                id: 's1_dt_dalen',
                value: 'road_stories',
                scope: 'character',
                summary: '{pc} swapped road stories with Dalen in the stable yard.',
                traits: ['sociable'],
                note: '{pc} spent the evening trading road stories with Dalen Korr.',
              },
            },
          ],
        },
        {
          id: 'dt-tessa-archive',
          title: 'The Archive Reading Room',
          npcId: 'npc-tessa-vane',
          npcName: 'Archivist Tessa Vane',
          npcRole: 'Grand Archive Specialist',
          location: 'Grand Archive Reading Room',
          setup:
            'Tessa sits alone at a long table under a green-shaded lamp, a fresh report half-written in front of her. She waves you into the chair opposite without looking up.',
          prompt:
            '“I’m drafting the official account of today for the Decemvirate. Every word goes into the Chronicles, permanently. Is there anything you’d rather I left out?”',
          responses: [
            {
              id: 'dt-tessa-everything',
              label: '“Leave nothing out. Report the truth.”',
              tone: 'Honest',
              reply:
                'Tessa finally looks up, and something in her face eases. “Good. You would be surprised how rarely I hear that.” She dips her pen.',
              choice: {
                id: 's1_dt_report',
                value: 'everything',
                scope: 'character',
                summary: '{pc} told Tessa to leave nothing out of the official report.',
                traits: ['honest'],
                note: '{pc} asked that the Chronicle record everything, good and bad.',
                dmHook: 'Tessa trusts {pc}’s field reports from now on.',
              },
            },
            {
              id: 'dt-tessa-close-call',
              label: '“Leave out how close we came to losing.”',
              tone: 'Proud',
              reply:
                '“Vanity,” Tessa says, but not unkindly. “I’ll say you prevailed. I won’t say it was easy, because nobody would believe me.”',
              choice: {
                id: 's1_dt_report',
                value: 'hide_close_call',
                scope: 'character',
                summary: '{pc} asked Tessa to leave out how close the squad came to losing.',
                traits: ['proud'],
                note: '{pc} would rather the Chronicle not record how close they came to failing.',
              },
            },
            {
              id: 'dt-tessa-attuned',
              requiresFlag: 'choice:s1_relay_protocol:attuned',
              label: '“Don’t mention that we attuned our Wayfinders to the relay.”',
              tone: 'Secretive',
              reply:
                'Her pen stops. “You did what?” A long breath. “I didn’t hear that. But if those compasses start pulling you somewhere, you come to me before anyone else.”',
              choice: {
                id: 's1_dt_report',
                value: 'hide_attunement',
                scope: 'character',
                summary: '{pc} asked Tessa to keep the Wayfinder attunement out of the official report.',
                traits: ['secretive'],
                note: '{pc} asked Tessa to hide the squad’s Wayfinder attunement from the Decemvirate.',
                dmHook: 'Tessa is now complicit. If the attunement is discovered, she is exposed too.',
              },
            },
            {
              id: 'dt-tessa-korvyn',
              requiresFlag: 'choice:s1_korvyn_fate:released',
              label: '“Leave out that we let Korvyn walk.”',
              tone: 'Secretive',
              reply:
                'Tessa sets the pen down very carefully. “Valsin will ask where your prisoner is. I won’t lie to him for you. I just won’t volunteer it.”',
              choice: {
                id: 's1_dt_report',
                value: 'hide_korvyn',
                scope: 'character',
                summary: '{pc} asked Tessa to leave Korvyn’s release out of the report.',
                traits: ['secretive'],
                note: '{pc} tried to keep Korvyn’s release out of the official record.',
                dmHook: 'Valsin finds out within a session or two. How {pc} handles that conversation matters.',
              },
            },
          ],
        },
        {
          id: 'dt-marcos-yard',
          title: 'The Sparring Yard After Dark',
          npcId: 'npc-marcos',
          npcName: 'Marcos Farabellus',
          npcRole: 'Master of Swords',
          location: 'Swords-School Sparring Yard',
          setup:
            'Marcos sits on the bleacher rail with a bottle of Taldan red, the powered-down training automaton slumped in the sand below him like a tired dog.',
          prompt:
            '“You walked past the Wall of Names this morning. Everybody does on Confirmation day. Tell me straight, initiate: are you afraid of ending up on it?”',
          responses: [
            {
              id: 'dt-marcos-yes',
              label: '“Yes. Every day.”',
              tone: 'Honest',
              reply:
                'Marcos hands you the bottle. “Good. Keep it. Fear is what makes you check the corner twice. The ones who aren’t afraid are the ones Hesk carves.”',
              choice: {
                id: 's1_dt_fear',
                value: 'afraid',
                scope: 'character',
                summary: '{pc} admitted to Marcos that they fear dying in the field.',
                traits: ['cautious'],
                note: '{pc} admitted they are afraid of dying in the field.',
              },
            },
            {
              id: 'dt-marcos-others',
              label: '“No. I’m afraid of someone else ending up on it because of me.”',
              tone: 'Protective',
              reply:
                'Marcos is quiet for a long time. “That one doesn’t go away,” he says at last. “Mine is the third name from the left on the second panel. Come train with me on rest days.”',
              choice: {
                id: 's1_dt_fear',
                value: 'afraid_for_others',
                scope: 'character',
                summary: '{pc} told Marcos they fear getting someone else killed.',
                traits: ['protective'],
                note: '{pc} is more afraid of getting a companion killed than of dying.',
                dmHook: 'Marcos offers {pc} extra training. He also lost a squadmate, which is a story he will tell if asked.',
              },
            },
            {
              id: 'dt-marcos-bold',
              label: '“Fear is for people who plan to lose.”',
              tone: 'Bold',
              reply:
                'Marcos laughs so loudly the automaton’s eyes flicker. “Ha! I said that once.” He stops laughing. “Then I learned better. Hope you learn it cheaper than I did.”',
              choice: {
                id: 's1_dt_fear',
                value: 'fearless',
                scope: 'character',
                summary: '{pc} told Marcos that fear is for people who plan to lose.',
                traits: ['bold'],
                note: '{pc} insists they do not fear death.',
                dmHook: 'Give {pc} a fight they should retreat from and see what they do.',
              },
            },
          ],
        },
        {
          id: 'dt-bramble-cart',
          title: 'Packing Up the Quartermaster’s Cart',
          npcId: 'npc-bramble',
          npcName: 'Quartermaster Bramble',
          npcRole: 'Grand Lodge Supply Master',
          location: 'Grand Lodge Courtyard',
          setup:
            'Bramble is lashing a tarp over his cart by lamplight, humming something off-key. He brightens when he sees you.',
          prompt:
            '“Every new agent gets one thing from my cart, free, to mark their Confirmation. Not a potion, something to remember the day by. Rope, chalk, a blank journal, a tin whistle. What’ll it be, and why?”',
          responses: [
            {
              id: 'dt-bramble-journal',
              label: '“The blank journal. I want to write today down while I still remember it.”',
              tone: 'Reflective',
              reply: '“A chronicler! Kreighton will be thrilled.” He presses a soft leather journal into your hands. “First page is the hardest.”',
              choice: {
                id: 's1_dt_keepsake',
                value: 'journal',
                scope: 'character',
                summary: '{pc} chose a blank journal from Bramble’s cart as their Confirmation keepsake.',
                traits: ['reflective'],
                note: '{pc} keeps a journal, starting with Confirmation day.',
              },
            },
            {
              id: 'dt-bramble-whistle',
              label: '“The tin whistle, so my squad can always find me.”',
              tone: 'Loyal',
              reply: 'Bramble beams and hands it over. “Three short blasts means come running. Everyone forgets that, so you remember it.”',
              choice: {
                id: 's1_dt_keepsake',
                value: 'whistle',
                scope: 'character',
                summary: '{pc} chose a tin whistle from Bramble’s cart so their squad can always find them.',
                traits: ['loyal'],
                note: '{pc} carries a tin whistle from Bramble: three short blasts means come running.',
              },
            },
            {
              id: 'dt-bramble-give',
              label: '“Nothing. Give it to the next initiate who needs it more.”',
              tone: 'Generous',
              reply: 'Bramble pauses, then tucks something into your pocket anyway: a stub of mapping chalk. “That one’s not from the cart. That one’s from me.”',
              choice: {
                id: 's1_dt_keepsake',
                value: 'gave_it_away',
                scope: 'character',
                summary: '{pc} turned down a Confirmation keepsake so the next initiate could have it.',
                traits: ['generous'],
                note: '{pc} gave up their keepsake for the next initiate. Bramble slipped them a stub of chalk anyway.',
              },
            },
          ],
        },
        {
          id: 'dt-miri-shop',
          requiresAnyFlag: ['miri_grateful', 'miri_cellar_tip', 'apothecary_shelves_studied'],
          title: 'Closing Time at the Amber Mortar',
          npcId: 'npc-miri',
          npcName: 'Alchemist Miri',
          npcRole: 'Proprietor of the Amber Mortar',
          location: 'Amber Mortar Apothecary, Ivy District',
          setup:
            'Miri sent a runner to the Lodge with a note: “Come by if you can.” You find her sweeping broken glass by candlelight, the door now fitted with three new locks.',
          prompt:
            '“I keep thinking about those thugs. Half of me wants to sell the shop and leave Absalom. You’ve seen worse than me today. Would you stay?”',
          responses: [
            {
              id: 'dt-miri-stay',
              label: '“Stay. Absalom needs people who don’t run.”',
              tone: 'Steadfast',
              reply: 'Miri looks around the wrecked shop, then nods, slowly. “Somebody has to sell you idiots healing draughts.”',
              choice: {
                id: 's1_dt_miri',
                value: 'stay',
                scope: 'character',
                summary: '{pc} convinced Miri to stay in Absalom and keep the Amber Mortar open.',
                traits: ['steadfast'],
                note: '{pc} told Miri that Absalom needs people who do not run.',
                dmHook: 'Miri stays and becomes a friendly provisioner for the squad in later Absalom chapters.',
              },
            },
            {
              id: 'dt-miri-go',
              label: '“Go, if it keeps you safe. Nothing in that shop is worth your life.”',
              tone: 'Caring',
              reply: 'Miri lets out a shaky laugh. “Nobody’s ever told me I was allowed to leave.” She sets the broom down. “I’ll think about it. Thank you.”',
              choice: {
                id: 's1_dt_miri',
                value: 'go',
                scope: 'character',
                summary: '{pc} told Miri it was all right to leave Absalom if it kept her safe.',
                traits: ['compassionate'],
                note: '{pc} told Miri her safety matters more than her shop.',
                dmHook: 'Miri may sell the shop and move to Diobel. A letter from her can find {pc} later.',
              },
            },
            {
              id: 'dt-miri-promise',
              label: '“Stay, and I’ll check on you whenever I’m in the city.”',
              tone: 'Protective',
              reply: 'Miri smiles properly for the first time all day. “I’m holding you to that, Pathfinder.”',
              choice: {
                id: 's1_dt_miri',
                value: 'promised_to_visit',
                scope: 'character',
                summary: '{pc} promised to check on Miri whenever they are in Absalom.',
                traits: ['protective'],
                note: '{pc} promised Miri they would check on her whenever they are in Absalom.',
                dmHook: 'Hold {pc} to the promise: the next time the squad is in Absalom, Miri needs help.',
              },
            },
          ],
        },
        {
          id: 'dt-korvyn-cell',
          requiresAnyFlag: ['choice:s1_korvyn_fate:watch', 'choice:s1_korvyn_fate:society'],
          title: 'The Holding Cell',
          npcName: 'Factor Korvyn',
          npcRole: 'Captured Aspis Overseer',
          location: 'Holding Cells Beneath the Lodge',
          setup:
            'Before he is moved for the night, Korvyn is kept in a whitewashed cell with a single candle. He is lounging on the cot as if it were a chaise.',
          prompt:
            '“Come to gloat? Fine, let’s play a game. You tell me one true thing about yourself, and I’ll tell you one true thing about my buyer.”',
          responses: [
            {
              id: 'dt-korvyn-truth',
              label: 'Tell him something true about yourself',
              tone: 'Candid',
              reply:
                'Korvyn listens with unsettling attention, then nods as if filing it away. “Fair trade. My buyer pays in Alkenstar pyrite and signs with a split astrolabe. And they knew your names before you accepted the Confirmation writ. Think about who could have told them.”',
              setsFlag: 'korvyn_traded_truth',
              choice: {
                id: 's1_dt_korvyn',
                value: 'told_truth',
                scope: 'character',
                summary: '{pc} traded Korvyn a personal truth for a hint that the buyer knew the squad’s names in advance.',
                traits: ['candid'],
                note: '{pc} told Factor Korvyn something true about themselves in exchange for information.',
                dmHook: 'Korvyn now knows something personal about {pc} and will use it if he is ever free.',
              },
            },
            {
              id: 'dt-korvyn-refuse',
              label: '“I’m not playing games with you.”',
              tone: 'Guarded',
              reply: '“Pity.” Korvyn closes his eyes. “It was going to be a good one.”',
              choice: {
                id: 's1_dt_korvyn',
                value: 'refused',
                scope: 'character',
                summary: '{pc} refused to play Korvyn’s game.',
                traits: ['guarded'],
              },
            },
            {
              id: 'dt-korvyn-lie',
              label: 'Tell him a convincing lie',
              tone: 'Cunning',
              reply:
                'Korvyn grins. “Liar. I like you.” He tells you something anyway: “The buyer has someone inside your Lodge.” Whether that is true is anyone’s guess.',
              choice: {
                id: 's1_dt_korvyn',
                value: 'lied',
                scope: 'character',
                summary: '{pc} lied to Korvyn and got a claim about a traitor inside the Lodge in return.',
                traits: ['cunning'],
                note: '{pc} lied to Korvyn without blinking.',
                dmHook: 'Korvyn respects {pc} for the lie. He will seek them out specifically if he wants to deal.',
              },
            },
          ],
        },
      ],
    },

    'node-debrief': {
      id: 'node-debrief',
      type: 'debrief',
      title: 'The Confirmation Toast at Skyreach',
      location: 'Grand Lodge of Absalom',
      baseSummary:
        'Under the warm lamps of Skyreach Hall, Venture-Captain Ambrus Valsin and the Three Deans formally confirm your four initiates as full Pathfinder Society Field Agents! From your decisive investigations across Absalom and the Cairnlands Causeway ambush to the dual victory beneath Siege Tower Seven and the showdown with Factor Korvyn, your field notes are inked proudly into the Pathfinder Chronicles.',
      xpAward: 500,
      goldAwardPerPc: 10,
      reputationAward: 4,
      factionAffected: 'Grand Archive',
      nextArcTeaser:
        'Your newly confirmed Pathfinders have earned their Wayfinders—and the mysteries unearthed beneath Siege Tower Seven point far beyond Absalom’s walls.',
    },
  },
};

export const STANDALONE_ENCOUNTERS: CombatEncounterData[] = [
  SPARRING_YARD_ENCOUNTER,
  CAIRNLANDS_CAUSEWAY_ENCOUNTER,
  VAULT_CLIMAX_ENCOUNTER,
  AZLANTI_SANCTUM_ENCOUNTER,
  PUDDLES_DOCKS_ENCOUNTER,
  PRECIPICE_FOUNTAIN_ENCOUNTER,
  LANTERN_ALLEY_AMBUSH_ENCOUNTER,
  TOWNHOUSE_UPPER_ENCOUNTER,
  SUNKEN_LANTERN_CLIMAX_ENCOUNTER,
  FOUNDRY_RAID_ENCOUNTER,
  PIER_AMBUSH_ENCOUNTER,
  WAREHOUSE_BREACH_ENCOUNTER,
  S3_VAULT_CLIMAX_ENCOUNTER,
  BONDED_YARD_ENCOUNTER,
  RAIDER_CAMP_ENCOUNTER,
  WOLF_GULLY_ENCOUNTER,
  CARAVAN_AMBUSH_ENCOUNTER,
  WATCHFORT_BREACH_ENCOUNTER,
  STAKE_CLIMAX_ENCOUNTER,
  S5_WHARF_SHAKEDOWN_ENCOUNTER,
  S5_CUSTOMS_LOCKUP_ENCOUNTER,
  S5_COVE_AMBUSH_ENCOUNTER,
  S5_COVE_PICKET_ENCOUNTER,
  S5_GILDED_BARNACLE_ENCOUNTER,
  S6_FOGFEN_AMBUSH_ENCOUNTER,
  S6_SEA_DEVIL_CLAIM_ENCOUNTER,
  S6_APEX_PREDATOR_ENCOUNTER,
];

export function createInitialCampaignState(): CampaignState {
  const roster = createStarterRoster();
  return {
    id: 'camp-starstone-echoes',
    campaignDefinitionId: 'starstone-echoes',
    campaignTitle: 'Chronicles of the Starstone Echoes',
    arcTitle: 'Act I · The Absalom Confirmation',
    currentAct: 1,
    lodgeName: 'Grand Lodge of Absalom',
    ventureCaptain: 'Venture-Captain Ambrus Valsin',
    overarchingPlot:
      'Four new Pathfinder Society initiates earn their Wayfinders in Absalom and take their first steps into the wider Inner Sea.',
    worldFlags: [],
    foreshadowingLedger: INITIAL_FORESHADOWING_SEEDS,
    factionReputation: {
      "Envoy's Alliance": 2,
      'Grand Archive': 4,
      'Horizon Hunters': 2,
      'Radiant Oath': 2,
      'Verdant Wheel': 1,
      'Vigilant Seal': 2,
    },
    knownNpcs: [
      {
        id: 'npc-ambrus-valsin',
        name: 'Venture-Captain Ambrus Valsin',
        role: 'Chamberlain of the Grand Lodge',
        faction: 'Pathfinder Society',
        attitude: 'Friendly',
        summary: 'Demanding but fiercely loyal commander who oversees initiate Confirmations and tracks every field report.',
        portraitUrl: npcAmbrusValsin,
        recognizedCharacters: {},
      },
      {
        id: 'npc-marcos',
        name: 'Marcos Farabellus',
        role: 'Master of Swords',
        faction: 'Pathfinder Society',
        attitude: 'Friendly',
        summary: 'Boisterous veteran who teaches battlefield teamwork, flanking, and survival.',
        portraitUrl: npcMarcosFarabellus,
        recognizedCharacters: {},
      },
      {
        id: 'npc-kreighton',
        name: 'Kreighton Shaine',
        role: 'Master of Scrolls',
        faction: 'Pathfinder Society',
        attitude: 'Friendly',
        summary: 'Eccentric elven chronicler obsessed with Azlanti history and careful field notes.',
        portraitUrl: npcKreightonShaine,
        recognizedCharacters: {},
      },
      {
        id: 'npc-sorrina',
        name: 'Sorrina Westyr',
        role: 'Master of Spells',
        faction: 'Pathfinder Society',
        attitude: 'Indifferent',
        summary: 'Calm oread arcanist watching strange magical tremors around the Starstone.',
        portraitUrl: NPC_GENERATED_PORTRAITS.sorrinaWestyr,
        recognizedCharacters: {},
      },
      {
        id: 'npc-tessa-vane',
        name: 'Archivist Tessa Vane',
        role: 'Grand Archive Specialist',
        faction: 'Grand Archive',
        attitude: 'Indifferent',
        summary: 'Sharp-tongued Azlanti scholar guarding First Age blueprints in the Petal District.',
        portraitUrl: npcTessaVane,
        recognizedCharacters: {
          'iconic-ezren': 'Remembers debating First Age astrolabe calibration with Ezren.',
        },
      },
      {
        id: 'npc-dalen',
        name: 'Dalen Korr',
        role: 'Cairnlands Quartermaster',
        faction: 'Horizon Hunters',
        attitude: 'Indifferent',
        summary: 'Weathered Cairnlands scout who knows the ruined siege castles north of Absalom.',
        portraitUrl: NPC_GENERATED_PORTRAITS.dalenKorr,
        recognizedCharacters: {},
      },
      {
        id: 'npc-calisro',
        name: 'Venture-Captain Calisro Benarry',
        role: 'Horizon Hunters Faction Leader',
        faction: 'Horizon Hunters',
        attitude: 'Friendly',
        summary: 'Fearless half-orc seafarer commanding coastal Pathfinder expeditions across the Isle of Kortos and the Inner Sea.',
        portraitUrl: NPC_GENERATED_PORTRAITS.calisroBenarry,
        recognizedCharacters: {},
      },
      {
        id: 'npc-oyster-baron',
        name: 'Oyster-Baroness Lady Marissa Varn',
        role: 'Ruling Factor of Diobel’s West Wharves',
        faction: 'Diobel Pearl-Barons',
        attitude: 'Indifferent',
        summary: 'Shrewd coastal magnate who controls Diobel’s western wharves and respects bold nerve over dry bureaucracy.',
        portraitUrl: NPC_GENERATED_PORTRAITS.oysterBaron,
        recognizedCharacters: {},
      },
      {
        id: 'npc-shipwreck-cartographer',
        name: 'Hydrographer Corin Vance',
        role: 'Pathfinder Society Coastal Surveyor',
        faction: 'Pathfinder Society',
        attitude: 'Friendly',
        summary: 'Stubborn, dedicated Pathfinder cartographer charting the sunken reefs and tidal windows around the Isle of Kortos.',
        portraitUrl: NPC_GENERATED_PORTRAITS.shipwreckCartographer,
        recognizedCharacters: {},
      },
    ],
    roster,
    activePartyIds: roster.slice(0, 4).map((c) => c.id),
    sessions: [
      INITIAL_SESSION_ONE,
      INITIAL_SESSION_TWO,
      INITIAL_SESSION_THREE,
      INITIAL_SESSION_FOUR,
      INITIAL_SESSION_FIVE,
      INITIAL_SESSION_SIX,
    ],
    completedSessions: [],
    activeSessionId: null,
    treasuryGp: 24,
    vaultItems: [],
    downtimeLog: [],
    campaignArc: STARSTONE_ECHOES_ROADMAP,
  };
}
