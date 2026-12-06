import {withStarstoneTiming} from './timing';
import { nodes as nodes1 } from './sessionSevenNodes01';
import { nodes as nodes2 } from './sessionSevenNodes02';
import {
  ForeshadowingSeed,
  SessionModule,
} from '../../../types/pf2e';

const S7_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s7-escadar-relay-tap',
    title: 'Escadar Naval Semaphore Relay Tap',
    hintText:
      'Selene Varr’s waterproof cipher-ledger confirms a high-ranking double-agent inside Escadar’s harbor semaphore towers is rebroadcasting Aroden’s Arch harmonics toward the Mana Wastes.',
    originSession: 7,
    status: 'seeded',
    triggerFlag: 's7_escadar_mole_confirmed',
  },
  {
    id: 'seed-s7-alkenstar-receiver',
    title: 'Southern Mana Wastes Receiver Coordinates',
    hintText:
      'The pyrite tuning-rod’s calibration notches point beyond Escadar directly to an industrial receiver array hidden inside Alkenstar’s gunworks district.',
    originSession: 7,
    status: 'seeded',
    triggerFlag: 's7_archive_codex_filed',
  },
];

export const INITIAL_SESSION_SEVEN: SessionModule = {
  id: 'session-07-sunken-beacon',
  schemaVersion: 1,
  sessionNumber: 7,
  title: 'The Sunken Beacon of Aroden’s Arch',
  subtitle: 'Act II, Chapter 3 · Slack-Tide Dungeon Delve, First Age Clockworks & Vault Climax (Level 6.5 → 7)',
  golarionRegion: 'Inner Sea · Ruins of the Arch of Aroden',
  levelRange: { min: 6, max: 6 },
  subtierSplit: 7,
  advancementXp: 500,
  downtimeDays: 6,
  ventureCaptain: 'Venture-Captain Calisro Benarry',
  summary:
    'Race a forty-minute slack-tide window into the half-submerged First Age signal tower beneath Aroden’s Arch. Put Corin Vance’s soundings and Kreighton Shaine’s Azlanti rubrics to the test to slip past or fight through the outer coral sentinels, equalize ancient hydraulic ballast cylinders in the flooded gearworks, topple a towering Clockwork Golem, and stop Split-Astrolabe Tide-Archivist Selene Varr from siphoning the submerged Relay Vault before the evening surge seals the ruins.',
  continuityNotes:
    'Act II Chapter 3 Main Story (500 XP half-level chapter completing Level 6 → Level 7 after Session 6). Directly rewards Session 6 hydrographic soundings & coral gear, Session 1/2 Kreighton & Tessa archival notes, and launches Act II Finale Session 8 (The Escadar Signal).',
  foreshadowingSeeds: S7_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s7-outer-ring-approach',
      defaultTargetId: 'node-s7-beacon-patrol',
      targetNodeId: 'node-s7-beacon-slipped-past',
      requiresFlag: 's7_outer_ring_bypassed',
      label: 'Slip Past the Dormant Outer Patrol Straight Into the Core Stairwell (Bypass Outer Ring Fight)',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s7-relay-choice',
      priority: 100,
      requiresFlag: 's7_vault_climax_won',
      question:
        'Standing beside an intact First Age Azlanti Resonance Crystal beneath the Inner Sea, your squad had to choose whether to trace the Escadar traitor, archive the zodiac plates, or silence the beacon forever. What weighed most heavily on your character’s choice?',
      dmNote: 'Connects the party’s Act II decision directly into Session 8 (The Escadar Signal).',
    },
    {
      id: 'rq-s7-default',
      priority: 10,
      question:
        'Racing a forty-minute slack tide through flooded First Age clockwork pushed every nerve to the edge. What moment during the descent or extraction will your character still dream about at sea?',
      dmNote: 'Highlights the high-pressure dive pacing and rising-tide escape.',
    },
  ],
  startNodeId: 'node-s7-slack-tide-deck',
  authoredBy: 'builtin',
  createdAt: '2026-04-13T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
