import aeolaekaAzata from '../../assets/images/aeolaeka_azata_token_1796752718960.webp';
import akhanaAeon from '../../assets/images/akhana_aeon_token_1796752357048.webp';
import assaultAlloy from '../../assets/images/assault_alloy_token_1796752355122.webp';
import benthicWorm from '../../assets/images/benthic_worm_token_1796750978525.webp';
import cabalMaestro from '../../assets/images/cabal_maestro_token_1796752723154.webp';
import cabalSpiritBinder from '../../assets/images/cabal_spirit_binder_token_1796752720358.webp';
import championAutomaton from '../../assets/images/champion_automaton_token_1796752354659.webp';
import destinyTempest from '../../assets/images/destiny_tempest_token_1796752353247.webp';
import doprilluAberration from '../../assets/images/doprillu_aberration_token_1796752994546.webp';
import elementalTsunami from '../../assets/images/elemental_tsunami_token_1796752991945.webp';
import exscinderArchon from '../../assets/images/exscinder_archon_token_1796752721034.webp';
import gosregStalker from '../../assets/images/gosreg_stalker_token_1796752351994.webp';
import hyakumeWatcher from '../../assets/images/hyakume_watcher_token_1796752993172.webp';
import icebergClam from '../../assets/images/iceberg_clam_token_1796752988686.webp';
import nymolusStalker from '../../assets/images/nymolus_stalker_token_1796752086215.webp';
import phaseDragon from '../../assets/images/phase_dragon_token_1796750978379.webp';
import quelauntHorror from '../../assets/images/quelaunt_horror_token_1796752993867.webp';
import runeDragon from '../../assets/images/rune_dragon_token_1796752082837.webp';
import seaSerpent from '../../assets/images/sea_serpent_token_1796752083417.webp';
import spiralCenturion from '../../assets/images/spiral_centurion_token_1796752085493.webp';
import tabelliaAngel from '../../assets/images/tabellia_angel_token_1796752081680.webp';
import tideGiant from '../../assets/images/tide_giant_token_1796752724446.webp';
import tideRusalka from '../../assets/images/tide_rusalka_token_1796752990020.webp';
import totumFont from '../../assets/images/totum_font_token_1796752722818.webp';
import venatorAeon from '../../assets/images/venator_aeon_token_1796752360280.webp';
import vidilethLord from '../../assets/images/vidileth_lord_token_1796752079390.webp';

/**
 * Art Holding Catalog — Bespoke Creature Tokens (Unwired / Staging Only)
 *
 * Staging catalog holding newly generated Tier 2+ bespoke creature tokens
 * replacing Act V-VI stand-in tokens until promotion into `tokenAssetCatalogExpansion.ts`
 * and live session encounter files.
 */
export const ART_HOLDING_TOKENS_STAGED = {
  phaseDragon,
  benthicWorm,
  vidilethLord,
  tabelliaAngel,
  runeDragon,
  seaSerpent,
  spiralCenturion,
  nymolusStalker,
  gosregStalker,
  destinyTempest,
  championAutomaton,
  assaultAlloy,
  venatorAeon,
  akhanaAeon,
  aeolaekaAzata,
  cabalSpiritBinder,
  exscinderArchon,
  totumFont,
  cabalMaestro,
  tideGiant,
  icebergClam,
  tideRusalka,
  elementalTsunami,
  quelauntHorror,
  hyakumeWatcher,
  doprilluAberration,
} as const;

export type ArtHoldingTokenKey = keyof typeof ART_HOLDING_TOKENS_STAGED;

export interface ArtHoldingTokenWiringEntry {
  readonly key: ArtHoldingTokenKey;
  readonly sessionIds: readonly string[];
  readonly replacesStandInKey: string;
  readonly targetEncounterIds: readonly string[];
  readonly targetCreatureIds: readonly string[];
  readonly creatureNames: readonly string[];
  readonly compendiumIds: readonly string[];
  readonly targetFiles: readonly string[];
  readonly keywords: readonly string[];
  readonly notes?: string;
}

export const ART_HOLDING_TOKEN_WIRING_STAGED: readonly ArtHoldingTokenWiringEntry[] = [
  {
    key: 'phaseDragon',
    sessionIds: ['session-18'],
    replacesStandInKey: 'starstoneDrake',
    targetEncounterIds: ['enc-s18-escapement-climax'],
    targetCreatureIds: ['s18-boss-phase-dragon'],
    creatureNames: ['Echo-Rift Phase Dragon'],
    compendiumIds: ['pathfinder-monster-core-2:IpceyxBj5kTkmQWx'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionEighteenEncounters.ts',
    ],
    keywords: ['phase dragon', 'echo-rift phase dragon', 's18-boss-phase-dragon', 'enc-s18-escapement-climax'],
    notes: 'Tier 2 boss token for S18 Climax; completes 100% bespoke boss/creature token coverage for Session 18 Climax.',
  },
  {
    key: 'benthicWorm',
    sessionIds: ['session-17'],
    replacesStandInKey: 'canyonShuln',
    targetEncounterIds: ['enc-s17-breakwater-climax'],
    targetCreatureIds: ['s17-boss-benthic-worm'],
    creatureNames: ['Abyssal-Bound Benthic Worm'],
    compendiumIds: ['pathfinder-monster-core:v7LH85fl189pXMsR'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionSeventeenEncounters.ts',
    ],
    keywords: ['benthic worm', 'abyssal-bound benthic worm', 's17-boss-benthic-worm', 'enc-s17-breakwater-climax'],
    notes: 'Tier 2 Gargantuan boss token for S17 Climax; replaces canyonShuln stand-in.',
  },
  {
    key: 'vidilethLord',
    sessionIds: ['session-17', 'session-20'],
    replacesStandInKey: 'alghollthuMaster',
    targetEncounterIds: ['enc-s17-breakwater-climax', 'enc-s20-drowned-pact'],
    targetCreatureIds: ['s17-boss-zel-khar', 's20-pact-vidileth-west', 's20-pact-vidileth-east'],
    creatureNames: [
      'Vanguard Lord Zel-Khar (Vidileth)',
      'Sanctum Vidileth Envoy (West)',
      'Sanctum Vidileth Envoy (East)',
    ],
    compendiumIds: ['pathfinder-monster-core:VDm2XhfNwhgiJOxD'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionSeventeenEncounters.ts',
      'src/data/campaigns/starstone/sessionTwentyEncounters.ts',
    ],
    keywords: ['vidileth', 'zel-khar', 's17-boss-zel-khar', 's20-pact-vidileth'],
    notes: 'Tier 2 boss/envoy token across 3 instances (S17 Climax + S20 F3); replaces alghollthuMaster stand-in.',
  },
  {
    key: 'tabelliaAngel',
    sessionIds: ['session-19', 'session-23'],
    replacesStandInKey: 'angelEidolon / shiningChild',
    targetEncounterIds: ['enc-s19-crystalline-nave', 'enc-s23-axiom-faultline-tribunal'],
    targetCreatureIds: [
      's19-nave-tabellia-west',
      's19-nave-tabellia-east',
      's23-tribunal-tabellia-1',
      's23-tribunal-tabellia-2',
    ],
    creatureNames: [
      'Choir-Bound Tabellia (North)',
      'Choir-Bound Tabellia (South)',
      'Tribunal Courier-Angel (Tabellia)',
      'Tribunal Herald-Angel (Tabellia)',
    ],
    compendiumIds: ['pathfinder-monster-core:H8Xq9hZP5bEEI3Hf'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionNineteenEncounters.ts',
      'src/data/campaigns/starstone/sessionTwentyThreeEncounters.ts',
    ],
    keywords: ['tabellia', 'choir-bound tabellia', 'tribunal courier-angel', 'tribunal herald-angel'],
    notes: 'Covers 4 instances across S19 F1 (portraitUrl: angelEidolon) and S23 F2 (tokenUrl: shiningChild), completing S23 F2.',
  },
  {
    key: 'runeDragon',
    sessionIds: ['session-18'],
    replacesStandInKey: 'starstoneDrake',
    targetEncounterIds: ['enc-s18-frozen-stacks'],
    targetCreatureIds: ['s18-stacks-rune-dragon'],
    creatureNames: ['First Age Archive Rune Dragon'],
    compendiumIds: ['pathfinder-monster-core-2:BV71Dm2SSAObPp0W'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionEighteenEncounters.ts',
    ],
    keywords: ['rune dragon', 'first age archive rune dragon', 's18-stacks-rune-dragon'],
    notes: 'Tier 2 Huge boss token for S18 F2; replaces starstoneDrake stand-in.',
  },
  {
    key: 'seaSerpent',
    sessionIds: ['session-17'],
    replacesStandInKey: 'giantMorayEel',
    targetEncounterIds: ['enc-s17-planar-squall'],
    targetCreatureIds: ['s17-squall-sea-serpent'],
    creatureNames: ['Western Passage Reef-Breaker Serpent'],
    compendiumIds: ['pathfinder-monster-core:PUPnGG406PanzIvL'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionSeventeenEncounters.ts',
    ],
    keywords: ['sea serpent', 'reef-breaker serpent', 's17-squall-sea-serpent'],
    notes: 'Tier 2 Gargantuan opener token for S17 F1; replaces giantMorayEel stand-in.',
  },
  {
    key: 'spiralCenturion',
    sessionIds: ['session-18', 'session-19'],
    replacesStandInKey: 'azlantiClockworkSoldier',
    targetEncounterIds: ['enc-s18-pendulum-vault', 'enc-s19-resonant-gallery', 'enc-s19-cabal-vanguard'],
    targetCreatureIds: [
      's18-vault-centurion-west',
      's18-vault-centurion-east',
      's19-gallery-centurion',
      's19-cabal-centurion-west',
      's19-cabal-centurion-east',
    ],
    creatureNames: [
      'Vault Spiral Centurion (West)',
      'Vault Spiral Centurion (East)',
      'Gallery Tuning Centurion',
      'Hijacked Choir Centurion (West)',
      'Hijacked Choir Centurion (East)',
    ],
    compendiumIds: ['pathfinder-monster-core-2:5Gw0j1Qbh1uXUhkj'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionEighteenEncounters.ts',
      'src/data/campaigns/starstone/sessionNineteenEncounters.ts',
    ],
    keywords: ['spiral centurion', 'vault spiral centurion', 'gallery tuning centurion', 'hijacked choir centurion'],
    notes: 'Highest remaining multi-use token (5 instances across S18 F3 & S19 F2-F3); replaces azlantiClockworkSoldier stand-in.',
  },
  {
    key: 'nymolusStalker',
    sessionIds: ['session-17'],
    replacesStandInKey: 'facelessStalker',
    targetEncounterIds: ['enc-s17-breakwater-climax'],
    targetCreatureIds: ['s17-boss-nymolus-w', 's17-boss-nymolus-e'],
    creatureNames: ['Memory-Thief Nymolus (West)', 'Memory-Thief Nymolus (East)'],
    compendiumIds: ['pathfinder-monster-core-2:hgtWYKMzyCGPAeLx'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionSeventeenEncounters.ts',
    ],
    keywords: ['nymolus', 'memory-thief nymolus', 's17-boss-nymolus'],
    notes: '2 instances in S17 Climax; together with benthicWorm and vidilethLord completes 100% of S17 Climax bespoke tokens.',
  },
  {
    key: 'gosregStalker',
    sessionIds: ['session-17'],
    replacesStandInKey: 'facelessStalker',
    targetEncounterIds: ['enc-s17-outer-picket'],
    targetCreatureIds: ['s17-picket-gosreg-n', 's17-picket-gosreg-c', 's17-picket-gosreg-s'],
    creatureNames: [
      'Alghollthu Reef-Wall Gosreg (North)',
      'Alghollthu Reef-Wall Gosreg (Center)',
      'Alghollthu Reef-Wall Gosreg (South)',
    ],
    compendiumIds: ['pathfinder-monster-core:TwFcW5O5J1SdsYv3'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionSeventeenEncounters.ts',
    ],
    keywords: ['gosreg', 'reef-wall gosreg', 's17-picket-gosreg'],
    notes: '3 instances in S17 F3; replaces facelessStalker stand-in.',
  },
  {
    key: 'destinyTempest',
    sessionIds: ['session-17'],
    replacesStandInKey: 'arcaneElemental',
    targetEncounterIds: ['enc-s17-planar-squall'],
    targetCreatureIds: ['s17-squall-tempest-port', 's17-squall-tempest-starboard'],
    creatureNames: ['Arcadian Planar Squall (Port)', 'Arcadian Planar Squall (Starboard)'],
    compendiumIds: ['pathfinder-monster-core-2:NMQwjsdBYJEYvtgu'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionSeventeenEncounters.ts',
    ],
    keywords: ['destiny tempest', 'arcadian planar squall', 's17-squall-tempest'],
    notes: '2 instances in S17 F1; together with seaSerpent completes 100% of S17 F1 bespoke tokens.',
  },
  {
    key: 'championAutomaton',
    sessionIds: ['session-10', 'session-17'],
    replacesStandInKey: 'clockworkMage / coralAutomaton',
    targetEncounterIds: ['enc-s10-highbridge-climax', 'enc-s17-outer-picket'],
    targetCreatureIds: [
      's10-climax-champion-automaton',
      's17-picket-automaton-w',
      's17-picket-automaton-e',
    ],
    creatureNames: [
      'Astrolabe Champion Automaton',
      'Coral-Bound Azlanti Champion Automaton (West)',
      'Coral-Bound Azlanti Champion Automaton (East)',
    ],
    compendiumIds: ['pathfinder-monster-core-2:8bis5VcFFHugSfK0'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionTenEncounters.ts',
      'src/data/campaigns/starstone/sessionSeventeenEncounters.ts',
    ],
    keywords: ['champion automaton', 'astrolabe champion automaton', 's17-picket-automaton'],
    notes: '3 instances across S10 Climax (clockworkMage) & S17 F3 (coralAutomaton); together with gosregStalker completes 100% of S17 F3 bespoke tokens.',
  },
  {
    key: 'assaultAlloy',
    sessionIds: ['session-18'],
    replacesStandInKey: 'clockworkEnforcer',
    targetEncounterIds: ['enc-s18-rotunda-loop'],
    targetCreatureIds: ['s18-rotunda-alloy-west', 's18-rotunda-alloy-east'],
    creatureNames: ['Orichalcum Assault Alloy (West)', 'Orichalcum Assault Alloy (East)'],
    compendiumIds: ['pathfinder-monster-core-2:gCbqUxncPyprgyN5'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionEighteenEncounters.ts',
    ],
    keywords: ['assault alloy', 'orichalcum assault alloy', 's18-rotunda-alloy'],
    notes: '2 instances in S18 F1; replaces clockworkEnforcer stand-in.',
  },
  {
    key: 'venatorAeon',
    sessionIds: ['session-18'],
    replacesStandInKey: 'axiomiteHerald',
    targetEncounterIds: ['enc-s18-rotunda-loop'],
    targetCreatureIds: ['s18-rotunda-venator-west', 's18-rotunda-venator-east'],
    creatureNames: ['Axis Archive Venator (West)', 'Axis Archive Venator (East)'],
    compendiumIds: ['pathfinder-monster-core-2:QkjZNv3kb7BErPHR'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionEighteenEncounters.ts',
    ],
    keywords: ['venator', 'axis archive venator', 's18-rotunda-venator'],
    notes: '2 instances in S18 F1; together with assaultAlloy completes 100% of S18 F1 bespoke tokens.',
  },
  {
    key: 'akhanaAeon',
    sessionIds: ['session-18'],
    replacesStandInKey: 'axiomiteHerald',
    targetEncounterIds: ['enc-s18-frozen-stacks'],
    targetCreatureIds: ['s18-stacks-akhana-west', 's18-stacks-akhana-east'],
    creatureNames: ['Memory-Thread Akhana (West)', 'Memory-Thread Akhana (East)'],
    compendiumIds: ['pathfinder-monster-core:085JMzkQqhNEWWWL'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionEighteenEncounters.ts',
    ],
    keywords: ['akhana', 'memory-thread akhana', 's18-stacks-akhana'],
    notes: '2 instances in S18 F2; completes 100% of ALL Session 18 bespoke creature tokens (F1-F4)!',
  },
  {
    key: 'aeolaekaAzata',
    sessionIds: ['session-19'],
    replacesStandInKey: 'angelEidolon',
    targetEncounterIds: ['enc-s19-resonant-gallery'],
    targetCreatureIds: ['s19-gallery-aeolaeka-west', 's19-gallery-aeolaeka-east'],
    creatureNames: ['Crystal-Chime Aeolaeka (West)', 'Crystal-Chime Aeolaeka (East)'],
    compendiumIds: ['pathfinder-monster-core:6VOX4biqPtAE7y3g'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionNineteenEncounters.ts',
    ],
    keywords: ['aeolaeka', 'crystal-chime aeolaeka', 's19-gallery-aeolaeka'],
    notes: '2 instances in S19 F2; replaces angelEidolon stand-in.',
  },
  {
    key: 'cabalSpiritBinder',
    sessionIds: ['session-19'],
    replacesStandInKey: 'veiledAdept',
    targetEncounterIds: ['enc-s19-cabal-vanguard'],
    targetCreatureIds: ['s19-cabal-binder-chancel', 's19-cabal-binder-loft'],
    creatureNames: [
      'Choir-Shackle Spirit Binder (Chancel)',
      'Choir-Shackle Spirit Binder (Choir-Loft)',
    ],
    compendiumIds: ['pathfinder-npc-core:6OtvMTyXhxUdZI44'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionNineteenEncounters.ts',
    ],
    keywords: ['spirit binder', 'choir-shackle spirit binder', 's19-cabal-binder'],
    notes: '2 instances in S19 F3; replaces veiledAdept stand-in.',
  },
  {
    key: 'exscinderArchon',
    sessionIds: ['session-19'],
    replacesStandInKey: 'angelEidolon',
    targetEncounterIds: ['enc-s19-crystalline-nave'],
    targetCreatureIds: ['s19-nave-exscinder'],
    creatureNames: ['Cathedral Binding Exscinder'],
    compendiumIds: ['pathfinder-monster-core-2:T4qVNgJRyk1NRfQg'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionNineteenEncounters.ts',
    ],
    keywords: ['exscinder', 'cathedral binding exscinder', 's19-nave-exscinder'],
    notes: 'S19 F1 centerpiece archon; together with tabelliaAngel completes 100% of S19 F1 bespoke tokens.',
  },
  {
    key: 'totumFont',
    sessionIds: ['session-19'],
    replacesStandInKey: 'arcaneElemental',
    targetEncounterIds: ['enc-s19-resonant-gallery'],
    targetCreatureIds: ['s19-gallery-totum-font'],
    creatureNames: ['Six-Chord Totum Font'],
    compendiumIds: ['pathfinder-monster-core-2:Wx3R6sU7c2v8x1mC'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionNineteenEncounters.ts',
    ],
    keywords: ['totum font', 'six-chord totum font', 's19-gallery-totum-font'],
    notes: 'S19 F2 six-element centerpiece; together with aeolaekaAzata and spiralCenturion completes 100% of S19 F2 bespoke tokens.',
  },
  {
    key: 'cabalMaestro',
    sessionIds: ['session-19'],
    replacesStandInKey: 'harmonicArchitect',
    targetEncounterIds: ['enc-s19-cabal-vanguard'],
    targetCreatureIds: ['s19-cabal-maestro'],
    creatureNames: ['Cabal Acoustic Disruptor (Maestro)'],
    compendiumIds: ['pathfinder-npc-core:1wk2fBlDuHLRYfJW'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionNineteenEncounters.ts',
    ],
    keywords: ['cabal maestro', 'acoustic disruptor', 's19-cabal-maestro'],
    notes: 'S19 F3 leader; together with cabalSpiritBinder and spiralCenturion completes 100% of ALL Session 19 bespoke tokens (F1-F4)!',
  },
  {
    key: 'tideGiant',
    sessionIds: ['session-17'],
    replacesStandInKey: 'wastesMutant',
    targetEncounterIds: ['enc-s17-rime-shoals'],
    targetCreatureIds: ['s17-shoals-tide-giant'],
    creatureNames: ['Shoal-Breaker Tide Giant'],
    compendiumIds: ['pathfinder-monster-core-2:9u9DrehHJk66ix5B'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionSeventeenEncounters.ts',
    ],
    keywords: ['tide giant', 'shoal-breaker tide giant', 's17-shoals-tide-giant'],
    notes: 'S17 F2 Huge shoal giant; replaces wastesMutant stand-in.',
  },
  {
    key: 'icebergClam',
    sessionIds: ['session-17'],
    replacesStandInKey: 'waterElemental',
    targetEncounterIds: ['enc-s17-rime-shoals'],
    targetCreatureIds: ['s17-shoals-iceberg-clam'],
    creatureNames: ['Rime-Glass Iceberg Clam'],
    compendiumIds: ['pathfinder-monster-core-2:o5B1pNYv2hglQa6v'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionSeventeenEncounters.ts',
    ],
    keywords: ['iceberg clam', 'rime-glass iceberg clam', 's17-shoals-iceberg-clam'],
    notes: 'S17 F2 glacial ambush beast; replaces waterElemental stand-in.',
  },
  {
    key: 'tideRusalka',
    sessionIds: ['session-17'],
    replacesStandInKey: 'kelpie',
    targetEncounterIds: ['enc-s17-rime-shoals'],
    targetCreatureIds: ['s17-shoals-rusalka'],
    creatureNames: ['Siren-Tide Rusalka'],
    compendiumIds: ['pathfinder-monster-core-2:tHXV7mD747K60656'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionSeventeenEncounters.ts',
    ],
    keywords: ['rusalka', 'siren-tide rusalka', 's17-shoals-rusalka'],
    notes: 'S17 F2 aquatic fey enchantress; completes 100% of S17 F2 bespoke tokens.',
  },
  {
    key: 'elementalTsunami',
    sessionIds: ['session-17'],
    replacesStandInKey: 'sluiceSurgeElemental',
    targetEncounterIds: ['enc-s17-outer-picket'],
    targetCreatureIds: ['s17-picket-tsunami'],
    creatureNames: ['Breakwater Surge Elemental Tsunami'],
    compendiumIds: ['pathfinder-monster-core:R427CMT90S7fv7MY'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionSeventeenEncounters.ts',
    ],
    keywords: ['elemental tsunami', 'breakwater surge elemental tsunami', 's17-picket-tsunami'],
    notes: 'S17 F3 Gargantuan wave elemental; completes 100% of ALL Session 17 bespoke creature tokens (F1-F4)!',
  },
  {
    key: 'quelauntHorror',
    sessionIds: ['session-20'],
    replacesStandInKey: 'alghollthuMaster',
    targetEncounterIds: ['enc-s20-trench-descent'],
    targetCreatureIds: ['s20-trench-quelaunt'],
    creatureNames: ['Abyssal Mind-Reaper Quelaunt'],
    compendiumIds: ['pathfinder-monster-core:G5OY8UMEOrbycZZc'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionTwentyEncounters.ts',
    ],
    keywords: ['quelaunt', 'mind-reaper quelaunt', 's20-trench-quelaunt'],
    notes: 'S20 F1 psychic aberration; replaces alghollthuMaster stand-in.',
  },
  {
    key: 'hyakumeWatcher',
    sessionIds: ['session-20'],
    replacesStandInKey: 'alghollthuMaster',
    targetEncounterIds: ['enc-s20-trench-descent'],
    targetCreatureIds: ['s20-trench-hyakume'],
    creatureNames: ['Trench-Watcher Hyakume'],
    compendiumIds: ['pathfinder-monster-core-2:y8bxt4vLmHHy1Xys'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionTwentyEncounters.ts',
    ],
    keywords: ['hyakume', 'trench-watcher hyakume', 's20-trench-hyakume'],
    notes: 'S20 F1 hundred-eyed abyssal sentinel; replaces alghollthuMaster stand-in.',
  },
  {
    key: 'doprilluAberration',
    sessionIds: ['session-20'],
    replacesStandInKey: 'facelessStalker',
    targetEncounterIds: ['enc-s20-trench-descent'],
    targetCreatureIds: ['s20-trench-doprillu'],
    creatureNames: ['Sunken Gallery Doprillu'],
    compendiumIds: ['pathfinder-monster-core-2:LwpPOXWeDY2KkL9l'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionTwentyEncounters.ts',
    ],
    keywords: ['doprillu', 'sunken gallery doprillu', 's20-trench-doprillu'],
    notes: 'S20 F1 regenerating stalker; completes 100% of Session 20 and 100% of ALL Act V bespoke creature tokens!',
  },
];

export function resolveHoldingTokenAsset(hint?: string): string | undefined {
  if (!hint) return undefined;
  const trimmed = hint.trim();
  if (!trimmed) return undefined;

  if (trimmed in ART_HOLDING_TOKENS_STAGED) {
    return ART_HOLDING_TOKENS_STAGED[trimmed as ArtHoldingTokenKey];
  }

  const normalized = trimmed.toLowerCase();
  for (const entry of ART_HOLDING_TOKEN_WIRING_STAGED) {
    if (
      entry.key.toLowerCase() === normalized ||
      entry.targetCreatureIds.some((id) => normalized.includes(id.toLowerCase())) ||
      entry.creatureNames.some((name) => normalized.includes(name.toLowerCase())) ||
      entry.compendiumIds.some((id) => normalized.includes(id.toLowerCase())) ||
      entry.keywords.some((kw) => normalized.includes(kw.toLowerCase()))
    ) {
      return ART_HOLDING_TOKENS_STAGED[entry.key];
    }
  }

  return undefined;
}
