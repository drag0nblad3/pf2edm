import type { CampaignState } from '../../../types/pf2e';
import { createLevelOneClassRoster } from '../../../lib/classDefaultCharacters';
import { INITIAL_SESSION_ZERO } from './sessionZero';
import { NPC_GENERATED_PORTRAITS } from '../../tokenAssets';
import { STARSTONE_ECHOES_ROADMAP } from './roadmap';
import { INITIAL_FORESHADOWING_SEEDS, INITIAL_SESSION_ONE } from './sessionOne';
import { INITIAL_SESSION_TWO } from './sessionTwo';
import { INITIAL_SESSION_THREE } from './sessionThree';
import { INITIAL_SESSION_FOUR } from './sessionFour';
import { INITIAL_SESSION_FIVE } from './sessionFive';
import { INITIAL_SESSION_SIX } from './sessionSix';
import { INITIAL_SESSION_SEVEN } from './sessionSeven';
import { INITIAL_SESSION_EIGHT } from './sessionEight';
import { INITIAL_SESSION_NINE } from './sessionNine';
import { INITIAL_SESSION_TEN } from './sessionTen';
import { INITIAL_SESSION_ELEVEN } from './sessionEleven';
import { INITIAL_SESSION_TWELVE } from './sessionTwelve';
import { INITIAL_SESSION_THIRTEEN } from './sessionThirteen';
import { INITIAL_SESSION_FOURTEEN } from './sessionFourteen';
import { INITIAL_SESSION_FIFTEEN } from './sessionFifteen';
import { INITIAL_SESSION_SIXTEEN } from './sessionSixteen';
import { INITIAL_SESSION_SEVENTEEN } from './sessionSeventeen';
import { INITIAL_SESSION_EIGHTEEN } from './sessionEighteen';
import { INITIAL_SESSION_NINETEEN } from './sessionNineteen';
import { INITIAL_SESSION_TWENTY } from './sessionTwenty';
import { INITIAL_SESSION_TWENTY_ONE } from './sessionTwentyOne';
import { INITIAL_SESSION_TWENTY_TWO } from './sessionTwentyTwo';
import { INITIAL_SESSION_TWENTY_THREE } from './sessionTwentyThree';
import { INITIAL_SESSION_TWENTY_FOUR } from './sessionTwentyFour';
import { INITIAL_SESSION_TWENTY_FIVE } from './sessionTwentyFive';
import { INITIAL_SESSION_TWENTY_SIX } from './sessionTwentySix';
import npcAmbrusValsin from '../../../assets/images/npc_ambrus_valsin_1796062574844.jpg';
import npcTessaVane from '../../../assets/images/npc_tessa_vane_1796062575743.jpg';
import npcMarcosFarabellus from '../../../assets/images/npc_marcos_farabellus_1796062577529.jpg';
import npcKreightonShaine from '../../../assets/images/npc_kreighton_shaine_1796062577526.jpg';

export function createInitialCampaignState(): CampaignState {
  const roster = createLevelOneClassRoster();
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
      {
        id: 'npc-stella-fane',
        name: 'Venture-Captain Stella Fane',
        role: 'Pathfinder Society Alkenstar Liaison',
        faction: 'Pathfinder Society',
        attitude: 'Friendly',
        summary: 'Sharp-eyed black-powder strategist coordinating Pathfinder operations inside Alkenstar and the Mana Wastes.',
        portraitUrl: NPC_GENERATED_PORTRAITS.stellaFane,
        recognizedCharacters: {},
      },
      {
        id: 'npc-dwarven-artificer',
        name: 'Master Artificer Bruga Flintgear',
        role: 'Alkenstar Black-Powder & Optics Guildmaster',
        faction: 'Alkenstar Guilds',
        attitude: 'Indifferent',
        summary: 'Gruff dwarven forge-master protecting honest Alkenstar workshops and prototyping harmonic dampeners.',
        portraitUrl: NPC_GENERATED_PORTRAITS.dwarvenArtificer,
        recognizedCharacters: {},
      },
      {
        id: 'npc-nexian-envoy',
        name: 'Envoy Vaelor of Quantium',
        role: 'Nexian Antiquarian & Embassy Broker',
        faction: 'Quantium Scholars',
        attitude: 'Indifferent',
        summary: 'Silk-clad Nexian scholar hosting Alkenstar’s high-stakes Brass Auction while secretly steering Split-Astrolabe funds.',
        portraitUrl: NPC_GENERATED_PORTRAITS.nexianEnvoy,
        recognizedCharacters: {},
      },
      {
        id: 'npc-norden-balentiir',
        name: 'Venture-Captain Norden Balentiir',
        role: 'Master of the Sandswept Hall · Sothis Lodge',
        faction: 'Pathfinder Society',
        attitude: 'Friendly',
        summary: 'Seasoned Osirian strategist and scholar commanding Pathfinder operations along the Sphinx River and desert ruins.',
        portraitUrl: NPC_GENERATED_PORTRAITS.nordenBalentiir,
        recognizedCharacters: {},
      },
      {
        id: 'npc-decemvirate',
        name: 'The Decemvirate',
        role: 'Masked Ruling Council of the Pathfinder Society',
        faction: 'Pathfinder Society',
        attitude: 'Indifferent',
        summary: 'Ten enigmatic, masked masters guiding the Pathfinder Society from Skyreach and entrusting only legendary agents with the Starstone Chasm.',
        portraitUrl: NPC_GENERATED_PORTRAITS.decemvirateEnvoy,
        recognizedCharacters: {},
      },
    ],
    roster,
    activePartyIds: roster.slice(0, 4).map((c) => c.id),
    sessions: [
      INITIAL_SESSION_ZERO,
      INITIAL_SESSION_ONE,
      INITIAL_SESSION_TWO,
      INITIAL_SESSION_THREE,
      INITIAL_SESSION_FOUR,
      INITIAL_SESSION_FIVE,
      INITIAL_SESSION_SIX,
      INITIAL_SESSION_SEVEN,
      INITIAL_SESSION_EIGHT,
      INITIAL_SESSION_NINE,
      INITIAL_SESSION_TEN,
      INITIAL_SESSION_ELEVEN,
      INITIAL_SESSION_TWELVE,
      INITIAL_SESSION_THIRTEEN,
      INITIAL_SESSION_FOURTEEN,
      INITIAL_SESSION_FIFTEEN,
      INITIAL_SESSION_SIXTEEN,
      INITIAL_SESSION_SEVENTEEN,
      INITIAL_SESSION_EIGHTEEN,
      INITIAL_SESSION_NINETEEN,
      INITIAL_SESSION_TWENTY,
      INITIAL_SESSION_TWENTY_ONE,
      INITIAL_SESSION_TWENTY_TWO,
      INITIAL_SESSION_TWENTY_THREE,
      INITIAL_SESSION_TWENTY_FOUR,
      INITIAL_SESSION_TWENTY_FIVE,
      INITIAL_SESSION_TWENTY_SIX,
    ],
    completedSessions: [],
    activeSessionId: null,
    treasuryGp: 24,
    vaultItems: [],
    downtimeLog: [],
    campaignArc: STARSTONE_ECHOES_ROADMAP,
  };
}
