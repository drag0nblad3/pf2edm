import {
  CampaignState,
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../../../types/pf2e';
import { createStarterRoster } from '../../../lib/pathbuilderParser';
import { FULLBODY_TOKEN_ASSETS, FUTURE_SESSION_BATTLEMAPS, NPC_GENERATED_PORTRAITS } from '../../tokenAssets';
import { STARSTONE_ECHOES_ROADMAP } from './roadmap';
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
import npcAmbrusValsin from '../../../assets/images/npc_ambrus_valsin_1796062574844.jpg';
import npcTessaVane from '../../../assets/images/npc_tessa_vane_1796062575743.jpg';
import npcMarcosFarabellus from '../../../assets/images/npc_marcos_farabellus_1796062577529.jpg';
import npcKreightonShaine from '../../../assets/images/npc_kreighton_shaine_1796062577526.jpg';

import { INITIAL_FORESHADOWING_SEEDS, INITIAL_SESSION_ONE } from './sessionOne';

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
