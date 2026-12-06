import {withStarstoneTiming} from './timing';
import { nodes as nodes1 } from './sessionOneNodes01';
import { nodes as nodes2 } from './sessionOneNodes02';
import { nodes as nodes3 } from './sessionOneNodes03';
import { nodes as nodes4 } from './sessionOneNodes04';
import { nodes as nodes5 } from './sessionOneNodes05';
import { nodes as nodes6 } from './sessionOneNodes06';
import { nodes as nodes7 } from './sessionOneNodes07';
import { nodes as nodes8 } from './sessionOneNodes08';
import {
  CampaignState,
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../../../types/pf2e';
import grandLodgeHero from '../../../assets/images/grand_lodge_hero_1796053625333.jpg';
import teahouseArt from '../../../assets/images/teahouse_diplomacy_1796053625909.jpg';
import chaseAlleyArt from '../../../assets/images/absalom_alley_chase_1796053626831.jpg';
import sunkenVaultMap from '../../../assets/images/sunken_vault_battlemap_1796053627331.jpg';
import npcTessaVane from '../../../assets/images/npc_tessa_vane_1796062575743.jpg';
import npcMarcosFarabellus from '../../../assets/images/npc_marcos_farabellus_1796062577529.jpg';
import npcKreightonShaine from '../../../assets/images/npc_kreighton_shaine_1796062577526.jpg';
import mapGrandLodgeCourtyard from '../../../assets/images/map_grand_lodge_courtyard_1796066068002.jpg';
import mapAmberMortarApothecary from '../../../assets/images/map_amber_mortar_apothecary_1796066069399.jpg';
import mapCairnlandsTowerSeven from '../../../assets/images/map_cairnlands_tower_seven_1796066072152.jpg';
import mapAbsalomDistrictsHub from '../../../assets/images/map_absalom_districts_hub_1796066073036.jpg';
import cairnlandsCausewayMap from '../../../assets/images/cairnlands_causeway_battlemap_1796123077187.jpg';
import azlantiSanctumMap from '../../../assets/images/azlanti_sanctum_battlemap_1796123077619.jpg';

import { VAULT_CLIMAX_ENCOUNTER, PUDDLES_DOCKS_ENCOUNTER, CAIRNLANDS_CAUSEWAY_ENCOUNTER, AZLANTI_SANCTUM_ENCOUNTER } from './sessionOneEncounters';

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
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
    ...nodes3,
    ...nodes4,
    ...nodes5,
    ...nodes6,
    ...nodes7,
    ...nodes8,
  }),
};
