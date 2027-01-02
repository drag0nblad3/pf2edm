import ascendedChampionsClimaxMap from '../../assets/images/ascended_champions_climax_battlemap_1796742058709.webp';
import axiomFaultlineTribunalMap from '../../assets/images/axiom_faultline_tribunal_battlemap_1796742052366.webp';
import breakwaterClimaxPlazaMap from '../../assets/images/breakwater_climax_plaza_battlemap_1796745002682.webp';
import buriedCourtAntechamberMap from '../../assets/images/buried_court_antechamber_battlemap_1796744993822.webp';
import convergenceHeraldsClimaxMap from '../../assets/images/convergence_heralds_climax_battlemap_1796741047805.webp';
import escapementClockfaceClimaxMap from '../../assets/images/escapement_clockface_climax_battlemap_1796744998967.webp';
import highbridgeExpressRoofMap from '../../assets/images/highbridge_express_roof_battlemap_1796750975285.webp';
import leylineConjunctionCoreMap from '../../assets/images/leyline_conjunction_core_battlemap_1796741049987.webp';
import lostExpeditionsGalleryMap from '../../assets/images/lost_expeditions_gallery_battlemap_1796742053827.webp';
import pharaohsMirrorTurntableMap from '../../assets/images/pharaohs_mirror_turntable_battlemap_1796744995857.webp';
import pillarsSummitClimaxMap from '../../assets/images/pillars_summit_climax_battlemap_1796745000672.webp';
import primeHarmonicSanctumMap from '../../assets/images/prime_harmonic_sanctum_battlemap_1796742061152.webp';
import prismGalleryHarbingersMap from '../../assets/images/prism_gallery_harbingers_battlemap_1796744997103.webp';
import pyriteLedgerVaultMap from '../../assets/images/pyrite_ledger_vault_battlemap_1796750971605.webp';
import radiantChoirThresholdMap from '../../assets/images/radiant_choir_threshold_battlemap_1796741044198.webp';
import realityAnchorObeliskMap from '../../assets/images/reality_anchor_obelisk_battlemap_1796742056661.webp';
import reliquaryStepsSiegeMap from '../../assets/images/reliquary_steps_siege_battlemap_1796741052593.webp';
import sothisObeliskClimaxMap from '../../assets/images/sothis_obelisk_climax_battlemap_1796750981464.webp';
import sovereignOpenRoadClimaxMap from '../../assets/images/sovereign_open_road_climax_battlemap_1796741052360.webp';
import starstoneBridgeWaveMap from '../../assets/images/starstone_bridge_wave_battlemap_1796741047494.webp';
import throneVeiledMasterMap from '../../assets/images/throne_veiled_master_battlemap_1796742060010.webp';
import whisperingRiftSpireMap from '../../assets/images/whispering_rift_spire_battlemap_1796750975062.webp';

/**
 * Art Holding Catalog — Climax & 2x De-Duplication Battlemaps (Unwired / Staging Only)
 *
 * Companion staging catalog to `act5ArtHolding.ts` holding bespoke endgame climax
 * and 2x de-duplication battlemaps until promotion into live campaign files.
 */
export const CLIMAX_DEDUP_HOLDING_BATTLEMAPS = {
  reliquaryStepsSiegeMap,
  sovereignOpenRoadClimaxMap,
  leylineConjunctionCoreMap,
  starstoneBridgeWaveMap,
  convergenceHeraldsClimaxMap,
  radiantChoirThresholdMap,
  primeHarmonicSanctumMap,
  throneVeiledMasterMap,
  lostExpeditionsGalleryMap,
  axiomFaultlineTribunalMap,
  realityAnchorObeliskMap,
  ascendedChampionsClimaxMap,
  buriedCourtAntechamberMap,
  pharaohsMirrorTurntableMap,
  prismGalleryHarbingersMap,
  pillarsSummitClimaxMap,
  breakwaterClimaxPlazaMap,
  escapementClockfaceClimaxMap,
  pyriteLedgerVaultMap,
  highbridgeExpressRoofMap,
  whisperingRiftSpireMap,
  sothisObeliskClimaxMap,
} as const;

export type ClimaxDedupHoldingBattlemapKey = keyof typeof CLIMAX_DEDUP_HOLDING_BATTLEMAPS;

export interface ClimaxDedupHoldingWiringEntry {
  readonly key: ClimaxDedupHoldingBattlemapKey;
  readonly sessionId: string;
  readonly replacesStandInKey: string;
  readonly targetEncounterIds: readonly string[];
  readonly targetNarrativeNodeIds: readonly string[];
  readonly targetFiles: readonly string[];
  readonly keywords: readonly string[];
  readonly recommendedGridSize?: { readonly width: number; readonly height: number };
  readonly notes?: string;
}

export const CLIMAX_DEDUP_HOLDING_WIRING: readonly ClimaxDedupHoldingWiringEntry[] = [
  {
    key: 'reliquaryStepsSiegeMap',
    sessionId: 'session-21',
    replacesStandInKey: 'vaultOfKeysMap',
    targetEncounterIds: ['enc-s21-reliquary-steps-wave'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionTwentyOneEncounters.ts'],
    keywords: ['reliquary steps', 'vault vestibule', 'enc-s21-reliquary-steps-wave'],
    notes: 'Splits S21 F3 off vaultOfKeysMap, making all 4 Session 21 encounters 100% unique.',
  },
  {
    key: 'sovereignOpenRoadClimaxMap',
    sessionId: 'session-22',
    replacesStandInKey: 'mazeOpenRoadMap',
    targetEncounterIds: ['enc-s22-heart-open-road-climax'],
    targetNarrativeNodeIds: ['node-s22-resonance-key-forging'],
    targetFiles: [
      'src/data/campaigns/starstone/sessionTwentyTwoEncounters.ts',
      'src/data/campaigns/starstone/sessionTwentyTwoNodes02.ts',
    ],
    keywords: [
      'sovereign of the open road',
      'three pedestals',
      'heart of the open road',
      'enc-s22-heart-open-road-climax',
      'node-s22-resonance-key-forging',
    ],
    notes: 'Dedicated 36x48 climax sanctuary for S22, leaving mazeOpenRoadMap exclusive to S22 F1.',
  },
  {
    key: 'leylineConjunctionCoreMap',
    sessionId: 'session-23',
    replacesStandInKey: 'axisConjunctionMap',
    targetEncounterIds: ['enc-s23-axis-conjunction-climax'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionTwentyThreeEncounters.ts'],
    keywords: ['ley-line conjunction', 'conjunction core', 'enc-s23-axis-conjunction-climax'],
    notes: 'Dedicated 36x48 Axis observatory climax for S23, leaving axisConjunctionMap exclusive to S23 F1.',
  },
  {
    key: 'starstoneBridgeWaveMap',
    sessionId: 'session-24',
    replacesStandInKey: 'ascendantCourtMap',
    targetEncounterIds: ['enc-s24-starstone-bridge-wave'],
    targetNarrativeNodeIds: ['node-s24-starstone-ring-explore'],
    targetFiles: [
      'src/data/campaigns/starstone/sessionTwentyFourEncounters.ts',
      'src/data/campaigns/starstone/sessionTwentyFourNodes01.ts',
    ],
    keywords: [
      'starstone bridge',
      'bridgehead',
      'enc-s24-starstone-bridge-wave',
      'node-s24-starstone-ring-explore',
    ],
    notes: 'Splits S24 F2 off ascendantCourtMap, giving the Starstone Bridge defense its own arena.',
  },
  {
    key: 'convergenceHeraldsClimaxMap',
    sessionId: 'session-24',
    replacesStandInKey: 'starstoneChasmMap',
    targetEncounterIds: ['enc-s24-convergence-heralds-climax'],
    targetNarrativeNodeIds: ['node-s24-chasm-mandate-council'],
    targetFiles: [
      'src/data/campaigns/starstone/sessionTwentyFourEncounters.ts',
      'src/data/campaigns/starstone/sessionTwentyFourNodes02.ts',
    ],
    keywords: [
      'heralds of the convergence',
      'cathedral doors',
      'enc-s24-convergence-heralds-climax',
      'node-s24-chasm-mandate-council',
    ],
    notes: 'Dedicated 36x48 S24 Climax forecourt, making all 4 Session 24 encounters 100% unique.',
  },
  {
    key: 'radiantChoirThresholdMap',
    sessionId: 'session-26',
    replacesStandInKey: 'singingStarlightGalleryMap',
    targetEncounterIds: ['enc-s26-radiant-choir-threshold'],
    targetNarrativeNodeIds: ['node-s26-nexus-threshold'],
    targetFiles: [
      'src/data/campaigns/starstone/sessionTwentySixEncounters.ts',
      'src/data/campaigns/starstone/sessionTwentySixNodes01.ts',
    ],
    keywords: [
      'radiant choir threshold',
      'chime towers',
      'enc-s26-radiant-choir-threshold',
      'node-s26-nexus-threshold',
    ],
    notes: 'Splits S26 F1 off singingStarlightGalleryMap, making all 4 Grand Finale encounters 100% unique.',
  },
  {
    key: 'primeHarmonicSanctumMap',
    sessionId: 'session-19',
    replacesStandInKey: 'azlantChoirMap',
    targetEncounterIds: ['enc-s19-glass-choir-climax'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionNineteenEncounters.ts'],
    keywords: ['prime harmonic', 'harmonic cipher', 'enc-s19-glass-choir-climax'],
    notes: 'Dedicated 36x48 S19 Climax dome, making all 4 Session 19 encounters 100% unique.',
  },
  {
    key: 'throneVeiledMasterMap',
    sessionId: 'session-20',
    replacesStandInKey: 'azlantAbyssalSanctumMap',
    targetEncounterIds: ['enc-s20-alghollthu-climax'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionTwentyEncounters.ts'],
    keywords: ['throne of the veiled master', 'xal-oroth', 'enc-s20-alghollthu-climax'],
    notes: 'Dedicated 36x48 Act V Finale throne hall, making all 4 Session 20 encounters 100% unique.',
  },
  {
    key: 'lostExpeditionsGalleryMap',
    sessionId: 'session-22',
    replacesStandInKey: 'bridgeThreeSchoolsMap',
    targetEncounterIds: ['enc-s22-lost-expeditions-gallery'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionTwentyTwoEncounters.ts'],
    keywords: ['lost expeditions gallery', 'memorial obelisks', 'enc-s22-lost-expeditions-gallery'],
    notes: 'Splits S22 F2 off bridgeThreeSchoolsMap, making all 4 Session 22 encounters 100% unique.',
  },
  {
    key: 'axiomFaultlineTribunalMap',
    sessionId: 'session-23',
    replacesStandInKey: 'proteanRiftSpireMap',
    targetEncounterIds: ['enc-s23-axiom-faultline-tribunal'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionTwentyThreeEncounters.ts'],
    keywords: ['axiom faultline tribunal', 'tribunal amphitheater', 'enc-s23-axiom-faultline-tribunal'],
    notes: 'Splits S23 F2 off proteanRiftSpireMap, making all 4 Session 23 encounters 100% unique.',
  },
  {
    key: 'realityAnchorObeliskMap',
    sessionId: 'session-25',
    replacesStandInKey: 'shatteredStairwellMap',
    targetEncounterIds: ['enc-s25-reality-anchor-wave'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionTwentyFiveEncounters.ts'],
    keywords: ['first reality anchor', 'reality anchor obelisk', 'enc-s25-reality-anchor-wave'],
    notes: 'Splits S25 F2 off shatteredStairwellMap.',
  },
  {
    key: 'ascendedChampionsClimaxMap',
    sessionId: 'session-25',
    replacesStandInKey: 'subcathedralMirrorVaultMap',
    targetEncounterIds: ['enc-s25-ascended-champions-climax'],
    targetNarrativeNodeIds: ['node-s25-sanctuary-vigil'],
    targetFiles: [
      'src/data/campaigns/starstone/sessionTwentyFiveEncounters.ts',
      'src/data/campaigns/starstone/sessionTwentyFiveNodes02.ts',
    ],
    keywords: [
      'ascended champions',
      'golden doors',
      'enc-s25-ascended-champions-climax',
      'node-s25-sanctuary-vigil',
    ],
    notes: 'Dedicated 36x48 S25 Climax threshold, making all 4 Session 25 encounters (and all of Acts VI-VII) 100% unique.',
  },
  {
    key: 'buriedCourtAntechamberMap',
    sessionId: 'session-14',
    replacesStandInKey: 'watiCryptSanctumMap',
    targetEncounterIds: ['enc-s14-buried-court'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionFourteenEncounters.ts'],
    keywords: ['buried court', 'royal tomb watch', 'enc-s14-buried-court'],
    notes: 'Splits S14 F3 off watiCryptSanctumMap, leaving watiCryptSanctumMap exclusive to the S14 Climax (4/4 unique in S14).',
  },
  {
    key: 'pharaohsMirrorTurntableMap',
    sessionId: 'session-15',
    replacesStandInKey: 'pharaohObservatoryMap',
    targetEncounterIds: ['enc-s15-pharaohs-mirror-climax'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionFifteenEncounters.ts'],
    keywords: ['pharaohs mirror', 'mirror turntable', 'khatem', 'enc-s15-pharaohs-mirror-climax'],
    recommendedGridSize: { width: 30, height: 40 },
    notes: 'Dedicated 30x40 observatory turntable climax, making all 4 Session 15 encounters 100% unique.',
  },
  {
    key: 'prismGalleryHarbingersMap',
    sessionId: 'session-16',
    replacesStandInKey: 'pillarsSunBridgeMap',
    targetEncounterIds: ['enc-s16-prism-gallery'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionSixteenEncounters.ts'],
    keywords: ['prism gallery', 'sunken azlant', 'enc-s16-prism-gallery'],
    notes: 'Splits S16 F2 off pillarsSunBridgeMap.',
  },
  {
    key: 'pillarsSummitClimaxMap',
    sessionId: 'session-16',
    replacesStandInKey: 'pillarsSunMap',
    targetEncounterIds: ['enc-s16-pillars-summit-climax'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionSixteenEncounters.ts'],
    keywords: ['pillars summit', 'solar signal crown', 'enc-s16-pillars-summit-climax'],
    recommendedGridSize: { width: 36, height: 48 },
    notes: 'Dedicated 36x48 Act IV Finale summit plateau for Adult Resurrection Dragon, making all 4 Session 16 encounters 100% unique.',
  },
  {
    key: 'breakwaterClimaxPlazaMap',
    sessionId: 'session-17',
    replacesStandInKey: 'drownedSpireBreakwaterMap',
    targetEncounterIds: ['enc-s17-breakwater-climax'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionSeventeenEncounters.ts'],
    keywords: ['breakwater climax', 'benthic worm', 'alghollthu vanguard', 'enc-s17-breakwater-climax'],
    notes: 'Dedicated strict top-down 36x48 flooded mooring plaza climax, making all 4 Session 17 encounters 100% unique.',
  },
  {
    key: 'escapementClockfaceClimaxMap',
    sessionId: 'session-18',
    replacesStandInKey: 'clockworkLibraryMap',
    targetEncounterIds: ['enc-s18-escapement-climax'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionEighteenEncounters.ts'],
    keywords: ['heart of the escapement', 'clock-face', 'enc-s18-escapement-climax'],
    notes: 'Dedicated 36x48 clock-face dome climax, making all 4 Session 18 encounters (and 100% of Act V) unique.',
  },
  {
    key: 'pyriteLedgerVaultMap',
    sessionId: 'session-09',
    replacesStandInKey: 'alkenstarLedgerVaultMap',
    targetEncounterIds: ['enc-s9-ledger-vault'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionNineEncounters.ts'],
    keywords: ['pyrite ledger vault', 'alkenstar mint vault', 'enc-s9-ledger-vault'],
    notes: 'Splits S9 F2 off alkenstarLedgerVaultMap (kept for S3 Climax), making all Session 9 encounters 100% unique.',
  },
  {
    key: 'highbridgeExpressRoofMap',
    sessionId: 'session-10',
    replacesStandInKey: 'alkenstarRailMap',
    targetEncounterIds: ['enc-s10-highbridge-climax'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionTenEncounters.ts'],
    keywords: ['highbridge express', 'armored train roof', 'enc-s10-highbridge-climax'],
    recommendedGridSize: { width: 30, height: 40 },
    notes: 'Dedicated 30x40 viaduct train-roof climax for S10, leaving alkenstarRailMap exclusive to S10 Chasm Boarders.',
  },
  {
    key: 'whisperingRiftSpireMap',
    sessionId: 'session-11',
    replacesStandInKey: 'manaWastesCanyonMap',
    targetEncounterIds: ['enc-s11-rift-spire'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionElevenEncounters.ts'],
    keywords: ['whispering rift spire', 'mana wastes rift', 'enc-s11-rift-spire'],
    notes: 'Splits S11 F2 off manaWastesCanyonMap (kept for S11 Sinkhole Ambush), making all Session 11 encounters 100% unique.',
  },
  {
    key: 'sothisObeliskClimaxMap',
    sessionId: 'session-13',
    replacesStandInKey: 'sothisSpireMap',
    targetEncounterIds: ['enc-s13-spire-climax'],
    targetNarrativeNodeIds: [],
    targetFiles: ['src/data/campaigns/starstone/sessionThirteenEncounters.ts'],
    keywords: ['sothis obelisk climax', 'grand spire climax', 'enc-s13-spire-climax'],
    recommendedGridSize: { width: 30, height: 40 },
    notes: 'Dedicated 30x40 Sothis solar obelisk climax, leaving sothisSpireMap exclusive to S13 Courtyard Strike Vanguard and completing 106/106 unique campaign battlemaps.',
  },
];

export function resolveClimaxDedupHoldingBattlemapAsset(hint?: string): string | undefined {
  if (!hint) return undefined;
  const trimmed = hint.trim();
  if (!trimmed) return undefined;

  if (trimmed in CLIMAX_DEDUP_HOLDING_BATTLEMAPS) {
    return CLIMAX_DEDUP_HOLDING_BATTLEMAPS[trimmed as ClimaxDedupHoldingBattlemapKey];
  }

  const normalized = trimmed.toLowerCase();
  for (const entry of CLIMAX_DEDUP_HOLDING_WIRING) {
    if (
      entry.key.toLowerCase() === normalized ||
      entry.targetEncounterIds.some((id) => normalized.includes(id.toLowerCase())) ||
      entry.targetNarrativeNodeIds.some((id) => normalized.includes(id.toLowerCase())) ||
      entry.keywords.some((kw) => normalized.includes(kw.toLowerCase()))
    ) {
      return CLIMAX_DEDUP_HOLDING_BATTLEMAPS[entry.key];
    }
  }

  return undefined;
}
