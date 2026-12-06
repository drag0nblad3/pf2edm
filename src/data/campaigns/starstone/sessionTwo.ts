import {withStarstoneTiming} from './timing';
import { nodes as nodes1 } from './sessionTwoNodes01';
import { nodes as nodes2 } from './sessionTwoNodes02';
import { nodes as nodes3 } from './sessionTwoNodes03';
import { nodes as nodes4 } from './sessionTwoNodes04';
import { nodes as nodes5 } from './sessionTwoNodes05';
import {
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../../../types/pf2e';
import { FULLBODY_TOKEN_ASSETS, FUTURE_SESSION_BATTLEMAPS, NPC_GENERATED_PORTRAITS } from '../../tokenAssets';
import grandLodgeHero from '../../../assets/images/grand_lodge_hero_1796053625333.jpg';
import teahouseArt from '../../../assets/images/teahouse_diplomacy_1796053625909.jpg';
import chaseAlleyArt from '../../../assets/images/absalom_alley_chase_1796053626831.jpg';
import mapGrandLodgeCourtyard from '../../../assets/images/map_grand_lodge_courtyard_1796066068002.jpg';
import mapAbsalomDistrictsHub from '../../../assets/images/map_absalom_districts_hub_1796066073036.jpg';

import { PRECIPICE_FOUNTAIN_ENCOUNTER, LANTERN_ALLEY_AMBUSH_ENCOUNTER, TOWNHOUSE_UPPER_ENCOUNTER, SUNKEN_LANTERN_CLIMAX_ENCOUNTER } from './sessionTwoEncounters';

const precipiceAlleyMap = FUTURE_SESSION_BATTLEMAPS.precipiceAlleyMap;
const precipiceTownhouseMap = FUTURE_SESSION_BATTLEMAPS.precipiceTownhouseMap;
const absalomFloodedCellarMap = FUTURE_SESSION_BATTLEMAPS.absalomFloodedCellarMap;

export const SESSION_TWO_FORESHADOWING_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-lantern-ledger',
    title: 'The Puddles Debt-Ledger',
    hintText:
      'A waterproof debt-broker ledger linking desperate Absalom dockworkers, couriers, and Dalen Korr’s sister Lira to a single buyer stamping receipts with a half-moon lantern and Alkenstar pyrite wax.',
    originSession: 2,
    status: 'seeded',
    triggerFlag: 's2_seed_lantern_ledger',
  },
  {
    id: 'seed-prec-harmonic-lens',
    title: 'Vaelen’s Triangulated Astrolabe Chart',
    hintText:
      'Charcoal First Age rubbings depicting three concentric harmonic rings anchored around the Isle of Kortos—with the Puddles, Diobel, and the sunken Arch of Aroden circled in fresh red chalk.',
    originSession: 2,
    status: 'seeded',
    triggerFlag: 's2_seed_harmonic_lens',
  },
];

export const INITIAL_SESSION_TWO: SessionModule = {
  id: 'session-02-sunken-lanterns-debt',
  schemaVersion: 11,
  sessionNumber: 2,
  advancementXp: 500,
  downtimeDays: 7,
  alternateRoutes: [{"fromNodeId":"node-s2-townhouse-entry","defaultTargetId":"node-s2-upper-house-combat","targetNodeId":"node-s2-cellar-climax","requiresFlag":"s2_watch_laid_to_rest","label":"Descend past the peaceful house watch"}],
  title: 'The Sunken Lantern’s Debt',
  subtitle: 'Act I Lodge Commission · Precipice Quarter Mystery & Flooded Cellar Vault',
  golarionRegion: 'Absalom · Foreign Quarter & The Precipice Quarter',
  levelRange: { min: 2, max: 2 },
  subtierSplit: 2,
  ventureCaptain: 'Archivist Tessa Vane',
  summary:
    'A quiet between-missions Grand Archive commission turns perilous: trace missing courier Milo Fenwick across Absalom’s misty Foreign and Precipice Quarters, untangle a Puddles debt-broker’s hold over desperate Pathfinders, and descend into the flooded cellar of haunted House Vaelen to reclaim stolen First Age astrolabe rubbings.',
  continuityNotes:
    'Directly responds to Session 1 choices (Dalen Korr’s survey secret, Factor Korvyn’s fate, and the Tower Seven Resonance Core protocol) while planting the Puddles debt-ledger and Diobel harmonic chart for Session 3 and Act II.',
  foreshadowingSeeds: SESSION_TWO_FORESHADOWING_SEEDS,
  reflectionQuestions: [
    {
      id: 's2-reflect-bonds-burned',
      requiresFlag: 'choice:s2_debt_bonds_fate:burned',
      priority: 40,
      question:
        'You burned the Puddles debt-bonds over the dying emerald flame—freeing Milo and Lira Korr, even though it destroyed legal evidence Valsin wanted. Would your character make that same call again?',
      dmNote: 'Reveals whether the PC favors direct mercy over Society bureaucracy; shapes Session 3 in the Puddles.',
    },
    {
      id: 's2-reflect-milo-forgiven',
      requiresFlag: 'choice:s2_milo_judgment:forgiven',
      priority: 30,
      question:
        'Milo stole Grand Archive property to save his brother from debt-collectors, and you chose to shield him. Where does your character draw the line between theft and survival?',
    },
    {
      id: 's2-reflect-lantern-released',
      requiresFlag: 'choice:s2_lantern_fate:released',
      priority: 25,
      question:
        'You laid Archivist Vaelen’s restless spirit to peace instead of harvesting the emerald lantern’s resonance. What did your character feel watching that green flame finally go out?',
    },
    {
      id: 's2-reflect-tessa-disclosure',
      requiresFlag: 'choice:s2_commission_terms:notify_valsin',
      priority: 20,
      question:
        'You refused to keep Tessa’s commission off Venture-Captain Valsin’s ledger. Does your character trust the Grand Lodge’s chain of command, or do they worry who else reads those files?',
    },
    {
      id: 's2-reflect-default',
      priority: 0,
      question:
        'Half of the Precipice Quarter still sits half-sunk from a catastrophe thirty years gone. Walking out of House Vaelen in the rain, what kind of debt is your character still carrying?',
    },
  ],
  startNodeId: 'node-s2-archive-briefing',
  authoredBy: 'builtin',
  createdAt: new Date().toISOString(),
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
    ...nodes3,
    ...nodes4,
    ...nodes5,
  }),
};
