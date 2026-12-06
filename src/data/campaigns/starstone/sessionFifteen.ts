import { withStarstoneTiming } from './timing';
import { nodes as nodes1 } from './sessionFifteenNodes01';
import { nodes as nodes2 } from './sessionFifteenNodes02';
import {
  ForeshadowingSeed,
  SessionModule,
} from '../../../types/pf2e';

const S15_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s15-pillars-of-the-sun',
    title: 'Chief Harmonic Architect Setep-Khar & The Pillars of the Sun',
    hintText:
      'Lieutenant Khatem’s seized solar charts confirm that the Split-Astrolabe’s Chief Harmonic Architect is firing the master Osirian signal crown atop the Pillars of the Sun—threatening to rouse the drowned Azlanti echo across the Arcadian Ocean (Session 16 · Act IV Finale).',
    originSession: 15,
    status: 'seeded',
    triggerFlag: 's15_mirror_climax_won',
  },
];

export const INITIAL_SESSION_FIFTEEN: SessionModule = {
  id: 'session-15-the-pharaohs-mirror',
  schemaVersion: 1,
  sessionNumber: 15,
  title: 'The Pharaoh’s Mirror',
  subtitle: 'Act IV Main Story · Sand-Skiff Race, Adult Cinder Dragon, 8-Foe Sphinx Oasis & Southern Mirror Climax (Level 12 → 13)',
  golarionRegion: 'Osirion · The Parched Dunes',
  levelRange: { min: 12, max: 12 },
  subtierSplit: 13,
  advancementXp: 500,
  downtimeDays: 6,
  ventureCaptain: 'Venture-Captain Norden Balentiir',
  summary:
    'Launch across Osirion’s Parched Dunes aboard high-speed Pathfinder sand-skiffs! Outrace Senior Lieutenant Khatem’s blasting convoy, slay a Huge Adult Cinder Dragon woken on the sandstone ridge, brave an eight-foe oasis battle against twin Arboreal Regents and six winged Sphinxes, decode the Pharaoh’s Star-Chart Azimuth Dial, bypass or break the Girtablilu vanguard, and deflect the forty-foot Southern Mirror safely off Absalom!',
  continuityNotes:
    'Act IV Chapter 3 Main Story (500 XP, Level 12 → Level 13). Pays off Akhet-Ra’s Counter-Harmonic Scarab relic from Session 14; launches the Act IV Finale in Session 16 (Shattered Skies of the Pillars of the Sun).',
  foreshadowingSeeds: S15_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s15-observatory-approach',
      defaultTargetId: 'node-s15-mirror-gallery-fight',
      targetNodeId: 'node-s15-pharaohs-mirror-climax',
      requiresFlag: 's15_vanguard_bypassed',
      label: 'Slip cleanly through the dry sand-conduit sluice past the Girtablilu vanguard straight to the Southern Mirror turntable',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s15-dragon',
      priority: 100,
      requiresFlag: 's15_cinder_dragon_defeated',
      question:
        'Facing a Huge Adult Cinder Dragon solo on an open desert ridge—and then an eight-foe pride of Sphinxes and Oasis Regents—pushed your Level 12 tactics to the limit. Which moment made your character feel unstoppable?',
      dmNote: 'Celebrates iconic high-level desert encounters.',
    },
    {
      id: 'rq-s15-default',
      priority: 10,
      question:
        'Deflecting the Pharaoh’s Mirror saved Absalom and vaulted your squad to Level 13. What drives your character upward toward the Pillars of the Sun for the Act IV Finale?',
      dmNote: 'Builds anticipation for Session 16.',
    },
  ],
  startNodeId: 'node-s15-dunes-briefing',
  authoredBy: 'builtin',
  createdAt: '2026-04-20T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
