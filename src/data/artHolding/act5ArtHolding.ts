import abyssalPressureLockMap from '../../assets/images/abyssal_pressure_lock_battlemap_1796738737270.jpg';
import abyssalTrenchApproachMap from '../../assets/images/abyssal_trench_approach_battlemap_1796738736259.jpg';
import arcadianReefShoalsMap from '../../assets/images/arcadian_reef_shoals_battlemap_1796734975143.jpg';
import boilerCarMap from '../../assets/images/boiler_car_portrait_battlemap_1796738741714.jpg';
import bridgeThreeSchoolsMap from '../../assets/images/bridge_three_schools_battlemap_1796740366830.jpg';
import cairnlandsWolfGullyMap from '../../assets/images/cairnlands_wolf_gully_wide_battlemap_1796739787885.jpg';
import crystalBurrowMap from '../../assets/images/crystal_burrow_wide_battlemap_1796739782778.jpg';
import drownedSpireBreakwaterMap from '../../assets/images/drowned_spire_breakwater_battlemap_1796734973916.jpg';
import glassChoirGalleryMap from '../../assets/images/glass_choir_gallery_battlemap_1796734973843.jpg';
import glassChoirNaveMap from '../../assets/images/glass_choir_nave_battlemap_1796734973098.jpg';
import oasisTerracesMap from '../../assets/images/oasis_terraces_wide_battlemap_1796739779997.jpg';
import parchedDunesRidgeMap from '../../assets/images/parched_dunes_ridge_wide_battlemap_1796739780511.jpg';
import pillarsSunBridgeMap from '../../assets/images/pillars_sun_bridge_portrait_battlemap_1796738740400.jpg';
import proteanRiftSpireMap from '../../assets/images/protean_rift_spire_battlemap_1796740367641.jpg';
import puddlesBondedYardMap from '../../assets/images/puddles_bonded_yard_wide_battlemap_1796739786399.jpg';
import shatteredStairwellMap from '../../assets/images/shattered_stairwell_battlemap_1796740366786.jpg';
import singingStarlightGalleryMap from '../../assets/images/singing_starlight_gallery_battlemap_1796740369818.jpg';
import skyPavilionMap from '../../assets/images/sky_pavilion_portrait_battlemap_1796738742007.jpg';
import sphinxRiverDocksMap from '../../assets/images/sphinx_river_docks_wide_battlemap_1796739781530.jpg';
import subcathedralMirrorVaultMap from '../../assets/images/subcathedral_mirror_vault_battlemap_1796740367004.jpg';
import talmandorOrreryStacksMap from '../../assets/images/talmandor_orrery_stacks_battlemap_1796734978141.jpg';
import talmandorPendulumVaultMap from '../../assets/images/talmandor_pendulum_vault_battlemap_1796734977361.jpg';
import veiledMastermindSanctumMap from '../../assets/images/veiled_mastermind_sanctum_battlemap_1796740369540.jpg';
import watiCryptSanctumMap from '../../assets/images/wati_crypt_sanctum_portrait_battlemap_1796738738458.jpg';

/**
 * Art Holding Catalog (Unwired / Staging Only)
 *
 * Holds newly generated battlemaps and future creature tokens until the user
 * requests promotion into live campaign registries (`battlemapAssets.ts`,
 * `tokenAssetCatalogExpansion.ts`, and session encounter/node files).
 */
export const ART_HOLDING_BATTLEMAPS = {
  arcadianReefShoalsMap,
  drownedSpireBreakwaterMap,
  talmandorOrreryStacksMap,
  talmandorPendulumVaultMap,
  glassChoirNaveMap,
  glassChoirGalleryMap,
  abyssalTrenchApproachMap,
  abyssalPressureLockMap,
  boilerCarMap,
  skyPavilionMap,
  watiCryptSanctumMap,
  pillarsSunBridgeMap,
  puddlesBondedYardMap,
  cairnlandsWolfGullyMap,
  crystalBurrowMap,
  sphinxRiverDocksMap,
  parchedDunesRidgeMap,
  oasisTerracesMap,
  bridgeThreeSchoolsMap,
  proteanRiftSpireMap,
  shatteredStairwellMap,
  subcathedralMirrorVaultMap,
  singingStarlightGalleryMap,
  veiledMastermindSanctumMap,
} as const;

export type ArtHoldingBattlemapKey = keyof typeof ART_HOLDING_BATTLEMAPS;

export interface ArtHoldingBattlemapWiringEntry {
  readonly key: ArtHoldingBattlemapKey;
  readonly sessionId: string;
  readonly replacesStandInKey: string;
  readonly targetEncounterIds: readonly string[];
  readonly targetNarrativeNodeIds: readonly string[];
  readonly targetFiles: readonly string[];
  readonly keywords: readonly string[];
  readonly recommendedGridSize?: { readonly width: number; readonly height: number };
  readonly notes?: string;
}

export const ART_HOLDING_BATTLEMAP_WIRING: readonly ArtHoldingBattlemapWiringEntry[] = [
  {
    key: 'arcadianReefShoalsMap',
    sessionId: 'session-17',
    replacesStandInKey: 'highTideReefMap',
    targetEncounterIds: ['enc-s17-rime-shoals'],
    targetNarrativeNodeIds: ['node-s17-shoals-navigation'],
    targetFiles: [
      'src/data/campaigns/starstone/sessionSeventeenEncounters.ts',
      'src/data/campaigns/starstone/sessionSeventeenNodes01.ts',
    ],
    keywords: ['arcadian', 'rime shoals', 'rime-glass', 'shoals', 'enc-s17-rime-shoals'],
  },
  {
    key: 'drownedSpireBreakwaterMap',
    sessionId: 'session-17',
    replacesStandInKey: 'escadarSeawallLockMap',
    targetEncounterIds: ['enc-s17-outer-picket', 'enc-s17-breakwater-climax'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionSeventeenEncounters.ts'],
    keywords: [
      'drowned spire',
      'breakwater',
      'outer picket',
      'enc-s17-outer-picket',
      'enc-s17-breakwater-climax',
    ],
    notes: 'Dramatic high-angle perspective; eligible for strict top-down re-roll later if desired.',
  },
  {
    key: 'talmandorOrreryStacksMap',
    sessionId: 'session-18',
    replacesStandInKey: 'arodenVaultMap',
    targetEncounterIds: ['enc-s18-frozen-stacks'],
    targetNarrativeNodeIds: ['node-s18-frozen-stacks-explore'],
    targetFiles: [
      'src/data/campaigns/starstone/sessionEighteenEncounters.ts',
      'src/data/campaigns/starstone/sessionEighteenNodes01.ts',
    ],
    keywords: ['talmandor', 'orrery stacks', 'frozen stacks', 'enc-s18-frozen-stacks'],
  },
  {
    key: 'talmandorPendulumVaultMap',
    sessionId: 'session-18',
    replacesStandInKey: 'sluiceGateGearworksMap',
    targetEncounterIds: ['enc-s18-pendulum-vault'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionEighteenEncounters.ts'],
    keywords: ['pendulum vault', 'escapement', 'enc-s18-pendulum-vault'],
  },
  {
    key: 'glassChoirNaveMap',
    sessionId: 'session-19',
    replacesStandInKey: 'colonnadeLawMap',
    targetEncounterIds: ['enc-s19-crystalline-nave'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionNineteenEncounters.ts'],
    keywords: ['glass choir nave', 'crystalline nave', 'enc-s19-crystalline-nave'],
  },
  {
    key: 'glassChoirGalleryMap',
    sessionId: 'session-19',
    replacesStandInKey: 'crystalBurrowMap',
    targetEncounterIds: ['enc-s19-resonant-gallery'],
    targetNarrativeNodeIds: ['node-s19-resonant-gallery-explore'],
    targetFiles: [
      'src/data/campaigns/starstone/sessionNineteenEncounters.ts',
      'src/data/campaigns/starstone/sessionNineteenNodes01.ts',
    ],
    keywords: ['glass choir gallery', 'resonant gallery', 'enc-s19-resonant-gallery'],
  },
  {
    key: 'abyssalTrenchApproachMap',
    sessionId: 'session-20',
    replacesStandInKey: 'escadarCliffSeacaveMap',
    targetEncounterIds: ['enc-s20-trench-descent'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionTwentyEncounters.ts'],
    keywords: ['abyssal trench', 'trench descent', 'enc-s20-trench-descent'],
  },
  {
    key: 'abyssalPressureLockMap',
    sessionId: 'session-20',
    replacesStandInKey: 'arodenBeaconMap',
    targetEncounterIds: ['enc-s20-kraken-pressure-lock'],
    targetNarrativeNodeIds: ['node-s20-pressure-lock-explore'],
    targetFiles: [
      'src/data/campaigns/starstone/sessionTwentyEncounters.ts',
      'src/data/campaigns/starstone/sessionTwentyNodes01.ts',
    ],
    keywords: [
      'pressure lock',
      'pressure-lock',
      'kraken',
      'enc-s20-kraken-pressure-lock',
      'node-s20-pressure-lock-explore',
    ],
  },
  {
    key: 'boilerCarMap',
    sessionId: 'session-10',
    replacesStandInKey: 'boilerCarMap',
    targetEncounterIds: ['enc-s10-boiler-car'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/battlemapAssets.ts'],
    keywords: ['boiler car', 'runaway firebox', 'enc-s10-boiler-car'],
    notes: '3:4 portrait remaster replacing stretched 16:9 image on 24x32 grid.',
  },
  {
    key: 'skyPavilionMap',
    sessionId: 'session-12',
    replacesStandInKey: 'skyPavilionMap',
    targetEncounterIds: ['enc-s12-envoy-pavilion-climax'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/battlemapAssets.ts'],
    keywords: ['sky pavilion', 'envoy pavilion', 'enc-s12-envoy-pavilion-climax'],
    recommendedGridSize: { width: 30, height: 40 },
    notes: '3:4 portrait remaster; eligible for 24x32 -> 30x40 Act III Climax expansion.',
  },
  {
    key: 'watiCryptSanctumMap',
    sessionId: 'session-14',
    replacesStandInKey: 'watiCryptSanctumMap',
    targetEncounterIds: ['enc-s14-buried-court', 'enc-s14-singing-scarab-climax'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/battlemapAssets.ts'],
    keywords: [
      'wati crypt',
      'buried court',
      'singing scarab',
      'enc-s14-buried-court',
      'enc-s14-singing-scarab-climax',
    ],
    recommendedGridSize: { width: 30, height: 40 },
    notes: '3:4 portrait remaster; S14 Climax (Huge Vanyver + Bound Lich) benefits from 24x32 -> 30x40.',
  },
  {
    key: 'pillarsSunBridgeMap',
    sessionId: 'session-16',
    replacesStandInKey: 'pillarsSunBridgeMap',
    targetEncounterIds: ['enc-s16-sun-causeway-picket', 'enc-s16-prism-gallery'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/battlemapAssets.ts'],
    keywords: [
      'pillars sun bridge',
      'sun causeway',
      'prism gallery',
      'enc-s16-sun-causeway-picket',
      'enc-s16-prism-gallery',
    ],
    recommendedGridSize: { width: 30, height: 40 },
    notes: '3:4 portrait remaster; S16 F1 (4 Large flying Leukodaemons + Thanadaemon) benefits from 24x32 -> 30x40.',
  },
  {
    key: 'puddlesBondedYardMap',
    sessionId: 'session-03',
    replacesStandInKey: 'puddlesBondedYardMap',
    targetEncounterIds: ['enc-s3-bonded-yard'],
    targetNarrativeNodeIds: [],
    targetFiles: [
      'src/data/battlemapAssets.ts',
      'src/data/campaigns/starstone/sessionThreeEncounters.ts',
    ],
    keywords: ['bonded yard', 'evidence lockup', 'enc-s3-bonded-yard'],
    recommendedGridSize: { width: 24, height: 32 },
    notes: 'Expanded wide-scale 3:4 portrait map upgrading cramped 18x16 yard -> 24x32.',
  },
  {
    key: 'cairnlandsWolfGullyMap',
    sessionId: 'session-04',
    replacesStandInKey: 'cairnlandsWolfGullyMap',
    targetEncounterIds: ['enc-s4-wolf-gully'],
    targetNarrativeNodeIds: [],
    targetFiles: [
      'src/data/battlemapAssets.ts',
      'src/data/campaigns/starstone/sessionFourEncounters.ts',
    ],
    keywords: ['wolf gully', 'wolf pack', 'enc-s4-wolf-gully'],
    recommendedGridSize: { width: 24, height: 32 },
    notes: 'Expanded wide-scale 3:4 portrait ravine pass upgrading cramped 18x16 gully -> 24x32.',
  },
  {
    key: 'crystalBurrowMap',
    sessionId: 'session-11',
    replacesStandInKey: 'crystalBurrowMap',
    targetEncounterIds: ['enc-s11-shuln-territory'],
    targetNarrativeNodeIds: [],
    targetFiles: [
      'src/data/battlemapAssets.ts',
      'src/data/campaigns/starstone/sessionElevenEncounters.ts',
    ],
    keywords: ['crystal burrow', 'shuln', 'crystal ridge', 'enc-s11-shuln-territory'],
    recommendedGridSize: { width: 30, height: 40 },
    notes: 'Wide-scale 3:4 subterranean arena upgrading Huge burrowing Shuln 24x32 -> 30x40.',
  },
  {
    key: 'sphinxRiverDocksMap',
    sessionId: 'session-13',
    replacesStandInKey: 'sphinxRiverDocksMap',
    targetEncounterIds: ['enc-s13-river-embankment'],
    targetNarrativeNodeIds: [],
    targetFiles: [
      'src/data/battlemapAssets.ts',
      'src/data/campaigns/starstone/sessionThirteenEncounters.ts',
    ],
    keywords: ['sphinx river', 'river embankment', 'sothis quay', 'enc-s13-river-embankment'],
    recommendedGridSize: { width: 30, height: 40 },
    notes: 'Wide-scale 3:4 Sothis quay upgrading 3-Huge beast stampede 24x32 -> 30x40.',
  },
  {
    key: 'parchedDunesRidgeMap',
    sessionId: 'session-15',
    replacesStandInKey: 'parchedDunesRidgeMap',
    targetEncounterIds: ['enc-s15-parched-dunes-ridge'],
    targetNarrativeNodeIds: [],
    targetFiles: [
      'src/data/battlemapAssets.ts',
      'src/data/campaigns/starstone/sessionFifteenEncounters.ts',
    ],
    keywords: ['parched dunes', 'cinder dragon', 'enc-s15-parched-dunes-ridge'],
    recommendedGridSize: { width: 30, height: 40 },
    notes: 'Wide-scale 3:4 desert ridge upgrading Huge flying Adult Cinder Dragon 24x32 -> 30x40.',
  },
  {
    key: 'oasisTerracesMap',
    sessionId: 'session-15',
    replacesStandInKey: 'oasisTerracesMap',
    targetEncounterIds: ['enc-s15-sun-lens-terraces'],
    targetNarrativeNodeIds: [],
    targetFiles: [
      'src/data/battlemapAssets.ts',
      'src/data/campaigns/starstone/sessionFifteenEncounters.ts',
    ],
    keywords: ['oasis terraces', 'sun lens terraces', 'pride of sphinxes', 'enc-s15-sun-lens-terraces'],
    recommendedGridSize: { width: 36, height: 48 },
    notes: 'Expansive 3:4 oasis plaza upgrading 2 Huge Regents + 6 Large flying Sphinxes 24x32 -> 36x48.',
  },
  {
    key: 'bridgeThreeSchoolsMap',
    sessionId: 'session-22',
    replacesStandInKey: 'mazeOpenRoadMap',
    targetEncounterIds: ['enc-s22-lost-expeditions-gallery', 'enc-s22-bridge-three-schools'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionTwentyTwoEncounters.ts'],
    keywords: [
      'bridge of the three schools',
      'lost expeditions',
      'enc-s22-lost-expeditions-gallery',
      'enc-s22-bridge-three-schools',
    ],
    notes: 'De-duplicates mazeOpenRoadMap from 4x down to 2x across Session 22.',
  },
  {
    key: 'proteanRiftSpireMap',
    sessionId: 'session-23',
    replacesStandInKey: 'axisConjunctionMap',
    targetEncounterIds: ['enc-s23-axiom-faultline-tribunal', 'enc-s23-protean-rift-spire'],
    targetNarrativeNodeIds: ['node-s23-equation-plaza-explore'],
    targetFiles: [
      'src/data/campaigns/starstone/sessionTwentyThreeEncounters.ts',
      'src/data/campaigns/starstone/sessionTwentyThreeNodes01.ts',
    ],
    keywords: [
      'protean rift',
      'axiom faultline',
      'equation plaza',
      'enc-s23-axiom-faultline-tribunal',
      'enc-s23-protean-rift-spire',
      'node-s23-equation-plaza-explore',
    ],
    notes: 'De-duplicates axisConjunctionMap from 4x down to 2x across Session 23.',
  },
  {
    key: 'shatteredStairwellMap',
    sessionId: 'session-25',
    replacesStandInKey: 'starstoneChasmMap',
    targetEncounterIds: ['enc-s25-shattered-stairwell', 'enc-s25-reality-anchor-wave'],
    targetNarrativeNodeIds: ['node-s25-subcathedral-loom-explore'],
    targetFiles: [
      'src/data/campaigns/starstone/sessionTwentyFiveEncounters.ts',
      'src/data/campaigns/starstone/sessionTwentyFiveNodes01.ts',
    ],
    keywords: [
      'shattered stairwell',
      'reality anchor',
      'subcathedral loom',
      'enc-s25-shattered-stairwell',
      'enc-s25-reality-anchor-wave',
      'node-s25-subcathedral-loom-explore',
    ],
    notes: 'Splits S25 upper chasm descent off 6x-reused starstoneChasmMap.',
  },
  {
    key: 'subcathedralMirrorVaultMap',
    sessionId: 'session-25',
    replacesStandInKey: 'starstoneChasmMap',
    targetEncounterIds: ['enc-s25-subcathedral-mirror-vault', 'enc-s25-ascended-champions-climax'],
    targetNarrativeNodeIds: ['node-s25-sanctuary-vigil'],
    targetFiles: [
      'src/data/campaigns/starstone/sessionTwentyFiveEncounters.ts',
      'src/data/campaigns/starstone/sessionTwentyFiveNodes02.ts',
    ],
    keywords: [
      'mirror vault',
      'ascended champions',
      'golden doors',
      'enc-s25-subcathedral-mirror-vault',
      'enc-s25-ascended-champions-climax',
      'node-s25-sanctuary-vigil',
    ],
    notes: 'Completes S25 split, dropping starstoneChasmMap from 6x down to 2x (S24 only).',
  },
  {
    key: 'singingStarlightGalleryMap',
    sessionId: 'session-26',
    replacesStandInKey: 'starstoneNexusMap',
    targetEncounterIds: ['enc-s26-radiant-choir-threshold', 'enc-s26-singing-starlight-gallery'],
    targetNarrativeNodeIds: ['node-s26-crown-antechamber-explore'],
    targetFiles: [
      'src/data/campaigns/starstone/sessionTwentySixEncounters.ts',
      'src/data/campaigns/starstone/sessionTwentySixNodes01.ts',
    ],
    keywords: [
      'singing starlight',
      'radiant choir',
      'starlight organ',
      'enc-s26-radiant-choir-threshold',
      'enc-s26-singing-starlight-gallery',
      'node-s26-crown-antechamber-explore',
    ],
    notes: 'De-duplicates S26 entry & starlight organ fights off 4x-reused starstoneNexusMap.',
  },
  {
    key: 'veiledMastermindSanctumMap',
    sessionId: 'session-26',
    replacesStandInKey: 'starstoneNexusMap',
    targetEncounterIds: ['enc-s26-veiled-mastermind-sanctum'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionTwentySixEncounters.ts'],
    keywords: [
      'veiled mastermind',
      'inner sanctum',
      'split-astrolabe',
      'enc-s26-veiled-mastermind-sanctum',
    ],
    notes: 'Dedicated penultimate boss arena, leaving starstoneNexusMap exclusive to the Grand Finale.',
  },
];

export interface ArtHoldingTokenWiringEntry {
  readonly key: string;
  readonly sessionIds: readonly string[];
  readonly targetEncounterIds: readonly string[];
  readonly notes?: string;
}

/** Staged creature tokens awaiting promotion into `FULLBODY_TOKEN_ASSETS`. */
export const ART_HOLDING_TOKENS: Record<string, string> = {};

export const ART_HOLDING_TOKEN_WIRING: readonly ArtHoldingTokenWiringEntry[] = [];

export function resolveHoldingBattlemapAsset(hint?: string): string | undefined {
  if (!hint) return undefined;
  const trimmed = hint.trim();
  if (!trimmed) return undefined;

  if (trimmed in ART_HOLDING_BATTLEMAPS) {
    return ART_HOLDING_BATTLEMAPS[trimmed as ArtHoldingBattlemapKey];
  }

  const normalized = trimmed.toLowerCase();
  for (const entry of ART_HOLDING_BATTLEMAP_WIRING) {
    if (
      entry.key.toLowerCase() === normalized ||
      entry.targetEncounterIds.some((id) => normalized.includes(id.toLowerCase())) ||
      entry.targetNarrativeNodeIds.some((id) => normalized.includes(id.toLowerCase())) ||
      entry.keywords.some((kw) => normalized.includes(kw.toLowerCase()))
    ) {
      return ART_HOLDING_BATTLEMAPS[entry.key];
    }
  }

  return undefined;
}
