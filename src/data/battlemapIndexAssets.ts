/**
 * Runtime asset URL resolver for the unified battlemap index.
 *
 * - Delegates `src/assets/images/...` entries already imported by
 *   `battlemapAssets.ts` or `sideCampaignBattleMaps.ts` without duplicating imports.
 * - Prefixes `public/...` entries with `import.meta.env.BASE_URL` so GitHub Pages
 *   deployments (`/pf2edm/`) resolve cleanly without 404s.
 */

import { FUTURE_SESSION_BATTLEMAPS } from './battlemapAssets';
import { BATTLEMAP_INDEX } from './battlemapIndexMetadata';
import { SIDE_CAMPAIGN_BATTLE_MAPS, type SideCampaignBattleMapId } from './sideCampaignBattleMaps';

// Session 1 Starstone maps (not exported from battlemapAssets.ts; kept in core without importing campaigns/)
import azlantiSanctumMap from '../assets/images/azlanti_sanctum_battlemap_1796123077619.webp';
import amberMortarApothecaryMap from '../assets/images/map_amber_mortar_apothecary_1796066069399.webp';
import cairnlandsTowerSevenMap from '../assets/images/map_cairnlands_tower_seven_1796066072152.webp';
import grandLodgeCourtyardMap from '../assets/images/map_grand_lodge_courtyard_1796066068002.webp';
import cairnlandsCausewayMap from '../assets/images/cairnlands_causeway_battlemap_1796123077187.webp';
import puddlesDocksMap from '../assets/images/puddles_docks_battlemap_1796062573089.webp';
import sparringYardMap from '../assets/images/sparring_yard_battlemap_1796062570728.webp';
import sunkenVaultMap from '../assets/images/sunken_vault_battlemap_1796053627331.webp';

// Classic / alternate aspect-ratio Starstone maps retained on disk
import boilerCarClassicMap from '../assets/images/boiler_car_battlemap_1796594495031.webp';
import cairnlandsWolfGullyClassicMap from '../assets/images/cairnlands_wolf_gully_battlemap_1796322953028.webp';
import crystalBurrowClassicMap from '../assets/images/crystal_burrow_battlemap_1796594495454.webp';
import oasisTerracesClassicMap from '../assets/images/oasis_terraces_battlemap_1796593428352.webp';
import parchedDunesRidgeClassicMap from '../assets/images/parched_dunes_ridge_battlemap_1796591509270.webp';
import pillarsSunBridgeClassicMap from '../assets/images/pillars_sun_bridge_battlemap_1796591510494.webp';
import puddlesBondedYardClassicMap from '../assets/images/puddles_bonded_yard_battlemap_1796322952559.webp';
import skyPavilionClassicMap from '../assets/images/sky_pavilion_battlemap_1796593429426.webp';
import sphinxRiverDocksClassicMap from '../assets/images/sphinx_river_docks_battlemap_1796591506416.webp';
import watiCryptSanctumClassicMap from '../assets/images/wati_crypt_sanctum_battlemap_1796591507627.webp';

const BUNDLED_BATTLEMAP_URLS: Readonly<Record<string, string>> = {
  // Session 0 & 1 Starstone maps
  'sparring-yard': sparringYardMap,
  'sunken-vault': sunkenVaultMap,
  'puddles-docks': puddlesDocksMap,
  'cairnlands-causeway': cairnlandsCausewayMap,
  'azlanti-sanctum': azlantiSanctumMap,
  'grand-lodge-courtyard': grandLodgeCourtyardMap,
  'cairnlands-tower-seven': cairnlandsTowerSevenMap,
  'amber-mortar-apothecary': amberMortarApothecaryMap,

  // Core battlemapAssets.ts direct imports
  'precipice-townhouse': FUTURE_SESSION_BATTLEMAPS.precipiceTownhouseMap,
  'precipice-alley': FUTURE_SESSION_BATTLEMAPS.precipiceAlleyMap,
  'puddles-transfer': FUTURE_SESSION_BATTLEMAPS.puddlesTransferMap,
  'clockwork-quarter': FUTURE_SESSION_BATTLEMAPS.clockworkQuarterMap,
  'cairnlands-watchroad': FUTURE_SESSION_BATTLEMAPS.cairnlandsWatchroadMap,
  'diobel-cove': FUTURE_SESSION_BATTLEMAPS.diobelCoveMap,
  'escadar-fortress': FUTURE_SESSION_BATTLEMAPS.escadarFortressMap,
  'aroden-beacon': FUTURE_SESSION_BATTLEMAPS.arodenBeaconMap,
  'alkenstar-rail': FUTURE_SESSION_BATTLEMAPS.alkenstarRailMap,
  'alkenstar-gala': FUTURE_SESSION_BATTLEMAPS.alkenstarGalaMap,
  'mana-wastes-canyon': FUTURE_SESSION_BATTLEMAPS.manaWastesCanyonMap,
  'sothis-spire': FUTURE_SESSION_BATTLEMAPS.sothisSpireMap,
  'wati-tomb': FUTURE_SESSION_BATTLEMAPS.watiTombMap,
  'expedition-ship': FUTURE_SESSION_BATTLEMAPS.expeditionShipMap,
  'clockwork-library': FUTURE_SESSION_BATTLEMAPS.clockworkLibraryMap,
  'azlant-choir': FUTURE_SESSION_BATTLEMAPS.azlantChoirMap,
  'maze-open-road': FUTURE_SESSION_BATTLEMAPS.mazeOpenRoadMap,
  'starstone-nexus': FUTURE_SESSION_BATTLEMAPS.starstoneNexusMap,
  'tavern-commonroom': FUTURE_SESSION_BATTLEMAPS.tavernCommonroomMap,
  'forest-camp': FUTURE_SESSION_BATTLEMAPS.forestCampMap,
  'goblin-cave': FUTURE_SESSION_BATTLEMAPS.goblinCaveMap,
  'otari-reef': FUTURE_SESSION_BATTLEMAPS.otariReefMap,
  'diobel-docks': FUTURE_SESSION_BATTLEMAPS.diobelDocksMap,
  'escadar-semaphore': FUTURE_SESSION_BATTLEMAPS.escadarSemaphoreMap,
  'alkenstar-gunworks': FUTURE_SESSION_BATTLEMAPS.alkenstarGunworksMap,
  'pharaoh-observatory': FUTURE_SESSION_BATTLEMAPS.pharaohObservatoryMap,
  'pillars-sun': FUTURE_SESSION_BATTLEMAPS.pillarsSunMap,
  'cairnlands-wagon-camp': FUTURE_SESSION_BATTLEMAPS.cairnlandsWagonCampMap,
  'absalom-flooded-cellar': FUTURE_SESSION_BATTLEMAPS.absalomFloodedCellarMap,
  'salvage-brig-deck': FUTURE_SESSION_BATTLEMAPS.salvageBrigDeckMap,
  'fogfen-marsh': FUTURE_SESSION_BATTLEMAPS.fogfenMarshMap,
  'aroden-vault': FUTURE_SESSION_BATTLEMAPS.arodenVaultMap,
  'alkenstar-ledger-vault': FUTURE_SESSION_BATTLEMAPS.alkenstarLedgerVaultMap,
  'bonekeep-raider-camp': FUTURE_SESSION_BATTLEMAPS.bonekeepRaiderCampMap,
  'cairnlands-watchfort-breach': FUTURE_SESSION_BATTLEMAPS.cairnlandsWatchfortBreachMap,
  'azlant-abyssal-sanctum': FUTURE_SESSION_BATTLEMAPS.azlantAbyssalSanctumMap,
  'vault-of-keys': FUTURE_SESSION_BATTLEMAPS.vaultOfKeysMap,
  'axis-conjunction': FUTURE_SESSION_BATTLEMAPS.axisConjunctionMap,
  'ascendant-court': FUTURE_SESSION_BATTLEMAPS.ascendantCourtMap,
  'starstone-chasm': FUTURE_SESSION_BATTLEMAPS.starstoneChasmMap,
  'lantern-alley': FUTURE_SESSION_BATTLEMAPS.lanternAlleyMap,
  'smuggler-pier': FUTURE_SESSION_BATTLEMAPS.smugglerPierMap,
  'survey-stake': FUTURE_SESSION_BATTLEMAPS.surveyStakeMap,
  'customs-lockup': FUTURE_SESSION_BATTLEMAPS.customsLockupMap,
  'signal-cliff': FUTURE_SESSION_BATTLEMAPS.signalCliffMap,
  'high-tide-reef': FUTURE_SESSION_BATTLEMAPS.highTideReefMap,
  'sluice-gate-gearworks': FUTURE_SESSION_BATTLEMAPS.sluiceGateGearworksMap,
  'escadar-seawall-lock': FUTURE_SESSION_BATTLEMAPS.escadarSeawallLockMap,
  'escadar-sea-cistern': FUTURE_SESSION_BATTLEMAPS.escadarSeaCisternMap,
  'escadar-cliff-seacave': FUTURE_SESSION_BATTLEMAPS.escadarCliffSeacaveMap,
  'alkenstar-slag-flume': FUTURE_SESSION_BATTLEMAPS.alkenstarSlagFlumeMap,
  'alkenstar-slag-bridge': FUTURE_SESSION_BATTLEMAPS.alkenstarSlagBridgeMap,
  'alkenstar-crucible-overlook': FUTURE_SESSION_BATTLEMAPS.alkenstarCrucibleOverlookMap,
  'smogstack-depot': FUTURE_SESSION_BATTLEMAPS.smogstackDepotMap,
  'silent-sun-mesa': FUTURE_SESSION_BATTLEMAPS.silentSunMesaMap,
  'embassy-vault': FUTURE_SESSION_BATTLEMAPS.embassyVaultMap,
  'colonnade-law': FUTURE_SESSION_BATTLEMAPS.colonnadeLawMap,
  'canopic-cistern': FUTURE_SESSION_BATTLEMAPS.canopicCisternMap,
  'skyreach-courtyard-siege': FUTURE_SESSION_BATTLEMAPS.skyreachCourtyardSiegeMap,
  'siphon-tunnel': FUTURE_SESSION_BATTLEMAPS.siphonTunnelMap,

  // act5ArtHolding.ts (delegated via FUTURE_SESSION_BATTLEMAPS)
  'arcadian-reef-shoals': FUTURE_SESSION_BATTLEMAPS.arcadianReefShoalsMap,
  'drowned-spire-breakwater': FUTURE_SESSION_BATTLEMAPS.drownedSpireBreakwaterMap,
  'talmandor-orrery-stacks': FUTURE_SESSION_BATTLEMAPS.talmandorOrreryStacksMap,
  'talmandor-pendulum-vault': FUTURE_SESSION_BATTLEMAPS.talmandorPendulumVaultMap,
  'glass-choir-nave': FUTURE_SESSION_BATTLEMAPS.glassChoirNaveMap,
  'glass-choir-gallery': FUTURE_SESSION_BATTLEMAPS.glassChoirGalleryMap,
  'abyssal-trench-approach': FUTURE_SESSION_BATTLEMAPS.abyssalTrenchApproachMap,
  'abyssal-pressure-lock': FUTURE_SESSION_BATTLEMAPS.abyssalPressureLockMap,
  'boiler-car': FUTURE_SESSION_BATTLEMAPS.boilerCarMap,
  'sky-pavilion': FUTURE_SESSION_BATTLEMAPS.skyPavilionMap,
  'wati-crypt-sanctum': FUTURE_SESSION_BATTLEMAPS.watiCryptSanctumMap,
  'pillars-sun-bridge': FUTURE_SESSION_BATTLEMAPS.pillarsSunBridgeMap,
  'puddles-bonded-yard': FUTURE_SESSION_BATTLEMAPS.puddlesBondedYardMap,
  'cairnlands-wolf-gully': FUTURE_SESSION_BATTLEMAPS.cairnlandsWolfGullyMap,
  'crystal-burrow': FUTURE_SESSION_BATTLEMAPS.crystalBurrowMap,
  'sphinx-river-docks': FUTURE_SESSION_BATTLEMAPS.sphinxRiverDocksMap,
  'parched-dunes-ridge': FUTURE_SESSION_BATTLEMAPS.parchedDunesRidgeMap,
  'oasis-terraces': FUTURE_SESSION_BATTLEMAPS.oasisTerracesMap,
  'bridge-three-schools': FUTURE_SESSION_BATTLEMAPS.bridgeThreeSchoolsMap,
  'protean-rift-spire': FUTURE_SESSION_BATTLEMAPS.proteanRiftSpireMap,
  'shattered-stairwell': FUTURE_SESSION_BATTLEMAPS.shatteredStairwellMap,
  'subcathedral-mirror-vault': FUTURE_SESSION_BATTLEMAPS.subcathedralMirrorVaultMap,
  'singing-starlight-gallery': FUTURE_SESSION_BATTLEMAPS.singingStarlightGalleryMap,
  'veiled-mastermind-sanctum': FUTURE_SESSION_BATTLEMAPS.veiledMastermindSanctumMap,

  // climaxDedupArtHolding.ts (delegated via FUTURE_SESSION_BATTLEMAPS)
  'reliquary-steps-siege': FUTURE_SESSION_BATTLEMAPS.reliquaryStepsSiegeMap,
  'sovereign-open-road-climax': FUTURE_SESSION_BATTLEMAPS.sovereignOpenRoadClimaxMap,
  'leyline-conjunction-core': FUTURE_SESSION_BATTLEMAPS.leylineConjunctionCoreMap,
  'starstone-bridge-wave': FUTURE_SESSION_BATTLEMAPS.starstoneBridgeWaveMap,
  'convergence-heralds-climax': FUTURE_SESSION_BATTLEMAPS.convergenceHeraldsClimaxMap,
  'radiant-choir-threshold': FUTURE_SESSION_BATTLEMAPS.radiantChoirThresholdMap,
  'prime-harmonic-sanctum': FUTURE_SESSION_BATTLEMAPS.primeHarmonicSanctumMap,
  'throne-veiled-master': FUTURE_SESSION_BATTLEMAPS.throneVeiledMasterMap,
  'lost-expeditions-gallery': FUTURE_SESSION_BATTLEMAPS.lostExpeditionsGalleryMap,
  'axiom-faultline-tribunal': FUTURE_SESSION_BATTLEMAPS.axiomFaultlineTribunalMap,
  'reality-anchor-obelisk': FUTURE_SESSION_BATTLEMAPS.realityAnchorObeliskMap,
  'ascended-champions-climax': FUTURE_SESSION_BATTLEMAPS.ascendedChampionsClimaxMap,
  'buried-court-antechamber': FUTURE_SESSION_BATTLEMAPS.buriedCourtAntechamberMap,
  'pharaohs-mirror-turntable': FUTURE_SESSION_BATTLEMAPS.pharaohsMirrorTurntableMap,
  'prism-gallery-harbingers': FUTURE_SESSION_BATTLEMAPS.prismGalleryHarbingersMap,
  'pillars-summit-climax': FUTURE_SESSION_BATTLEMAPS.pillarsSummitClimaxMap,
  'breakwater-climax-plaza': FUTURE_SESSION_BATTLEMAPS.breakwaterClimaxPlazaMap,
  'escapement-clockface-climax': FUTURE_SESSION_BATTLEMAPS.escapementClockfaceClimaxMap,
  'pyrite-ledger-vault': FUTURE_SESSION_BATTLEMAPS.pyriteLedgerVaultMap,
  'highbridge-express-roof': FUTURE_SESSION_BATTLEMAPS.highbridgeExpressRoofMap,
  'whispering-rift-spire': FUTURE_SESSION_BATTLEMAPS.whisperingRiftSpireMap,
  'sothis-obelisk-climax': FUTURE_SESSION_BATTLEMAPS.sothisObeliskClimaxMap,

  // Classic / alternate aspect-ratio Starstone maps
  'boiler-car-classic': boilerCarClassicMap,
  'cairnlands-wolf-gully-classic': cairnlandsWolfGullyClassicMap,
  'crystal-burrow-classic': crystalBurrowClassicMap,
  'oasis-terraces-classic': oasisTerracesClassicMap,
  'parched-dunes-ridge-classic': parchedDunesRidgeClassicMap,
  'pillars-sun-bridge-classic': pillarsSunBridgeClassicMap,
  'puddles-bonded-yard-classic': puddlesBondedYardClassicMap,
  'sky-pavilion-classic': skyPavilionClassicMap,
  'sphinx-river-docks-classic': sphinxRiverDocksClassicMap,
  'wati-crypt-sanctum-classic': watiCryptSanctumClassicMap,
};

function getRuntimeBaseUrl(overrideBaseUrl?: string): string {
  const envBase = typeof import.meta !== 'undefined' ? import.meta.env?.BASE_URL : undefined;
  const raw = overrideBaseUrl || envBase || '/';
  return raw.endsWith('/') ? raw : `${raw}/`;
}

/**
 * Converts a `public/...` asset path into a deployment-safe URL prefixed with `BASE_URL`.
 */
export function resolvePublicBattlemapUrl(assetPath: string, baseUrl?: string): string {
  const relative = assetPath.replace(/^public\//, '').replace(/^\/+/, '');
  return `${getRuntimeBaseUrl(baseUrl)}${relative}`;
}

/**
 * Resolves any `BattlemapIndexEntry.id` to its runtime image URL.
 */
export function resolveBattlemapUrl(mapId: string, baseUrl?: string): string | undefined {
  const entry = BATTLEMAP_INDEX[mapId];
  if (!entry) return undefined;

  if (entry.assetPath.startsWith('public/')) {
    return resolvePublicBattlemapUrl(entry.assetPath, baseUrl);
  }

  const sideEntry = SIDE_CAMPAIGN_BATTLE_MAPS[mapId as SideCampaignBattleMapId];
  if (sideEntry) return sideEntry.src;

  return BUNDLED_BATTLEMAP_URLS[mapId];
}
