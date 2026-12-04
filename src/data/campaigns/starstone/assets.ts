import { FULLBODY_TOKEN_ASSETS, FUTURE_SESSION_BATTLEMAPS, NPC_GENERATED_PORTRAITS } from '../../tokenAssets';
import grandLodgeHero from '../../../assets/images/grand_lodge_hero_1796053625333.jpg';
import teahouseArt from '../../../assets/images/teahouse_diplomacy_1796053625909.jpg';
import chaseAlleyArt from '../../../assets/images/absalom_alley_chase_1796053626831.jpg';
import sunkenVaultMap from '../../../assets/images/sunken_vault_battlemap_1796053627331.jpg';
import sparringYardMap from '../../../assets/images/sparring_yard_battlemap_1796062570728.jpg';
import puddlesDocksMap from '../../../assets/images/puddles_docks_battlemap_1796062573089.jpg';
import npcAmbrusValsin from '../../../assets/images/npc_ambrus_valsin_1796062574844.jpg';
import npcTessaVane from '../../../assets/images/npc_tessa_vane_1796062575743.jpg';
import npcMarcosFarabellus from '../../../assets/images/npc_marcos_farabellus_1796062577529.jpg';
import npcKreightonShaine from '../../../assets/images/npc_kreighton_shaine_1796062577526.jpg';
import mapGrandLodgeCourtyard from '../../../assets/images/map_grand_lodge_courtyard_1796066068002.jpg';
import mapAmberMortarApothecary from '../../../assets/images/map_amber_mortar_apothecary_1796066069399.jpg';
import mapCairnlandsTowerSeven from '../../../assets/images/map_cairnlands_tower_seven_1796066072152.jpg';
import mapAbsalomDistrictsHub from '../../../assets/images/map_absalom_districts_hub_1796066073036.jpg';
import cairnlandsCausewayMap from '../../../assets/images/cairnlands_causeway_battlemap_1796123077187.jpg';
import azlantiSanctumMap from '../../../assets/images/azlanti_sanctum_battlemap_1796123077619.jpg';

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
