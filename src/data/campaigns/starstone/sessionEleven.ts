import { withStarstoneTiming } from './timing';
import { nodes as nodes1 } from './sessionElevenNodes01';
import { nodes as nodes2 } from './sessionElevenNodes02';
import {
  ForeshadowingSeed,
  SessionModule,
} from '../../../types/pf2e';

const S11_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s11-quantium-auction',
    title: 'The Brass Auction & Osirian Spire Coordinates',
    hintText:
      'The Silent Sun obelisk’s multi-continent beam pointed directly toward Osirion’s Sphinx River—and its auction ledger stamps point straight to Envoy Vaelor of Quantium on Alkenstar’s Embassy Row (Session 12).',
    originSession: 11,
    status: 'seeded',
    triggerFlag: 's11_silent_sun_won',
  },
];

export const INITIAL_SESSION_ELEVEN: SessionModule = {
  id: 'session-11-canyon-of-the-silent-sun',
  schemaVersion: 1,
  sessionNumber: 11,
  title: 'Canyon of the Silent Sun',
  subtitle: 'Act III Main Story · Open Badlands Survey, Bearing Triangulation & Primal-Rift Mesa Climax (Level 10 · 500 XP)',
  golarionRegion: 'The Mana Wastes · Dead-Magic Badlands',
  levelRange: { min: 10, max: 10 },
  subtierSplit: 11,
  advancementXp: 500,
  downtimeDays: 5,
  ventureCaptain: 'Venture-Captain Stella Fane',
  summary:
    'Step off Alkenstar’s rails into the red-sandstone canyons of the Mana Wastes! Conduct an open-ended three-sector survey across dead-magic sinkholes, bypassable planar relay spires, and a Huge burrowing Shuln’s skymetal trench, triangulate the hidden windward ascent onto Silent Sun Mesa, and discharge Master Bruga’s Harmonic Dampener to silence an unshielded Azlanti resonator guarded by a Shining Child and a Huge sonic elemental.',
  continuityNotes:
    'Act III Chapter 3 Main Story (500 XP, Level 10 → 10). Pays off Session 10’s Harmonic Dampener tuning and exposes the Split-Astrolabe’s multi-continent network aimed toward Osirion; directly launches Session 12 (The Brass Auction of Quantium’s Envoy).',
  foreshadowingSeeds: S11_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s11-rift-spire-explore',
      defaultTargetId: 'node-s11-rift-spire-fight',
      targetNodeId: 'node-s11-badlands-hub',
      requiresFlag: 's11_rift_spire_bypassed',
      label: 'Slip down the basalt ridge with Bearing Two copied cleanly',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s11-shuln',
      priority: 100,
      requiresFlag: 's11_bearing_burrow',
      question:
        'Standing toe-to-toe against a Huge burrowing Shuln in the open badlands tested every ounce of Level 10 nerve. What tactic kept your character standing?',
      dmNote: 'Highlights the solo-boss canyon encounter.',
    },
    {
      id: 'rq-s11-default',
      priority: 10,
      question:
        'Seeing the Silent Sun obelisk pulse toward Osirion proved the Split-Astrolabe is linking relays across entire continents. How does that scale change your character’s resolve?',
      dmNote: 'Frames the transition from Act III toward Act IV.',
    },
  ],
  startNodeId: 'node-s11-wastes-briefing',
  authoredBy: 'builtin',
  createdAt: '2026-04-16T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
