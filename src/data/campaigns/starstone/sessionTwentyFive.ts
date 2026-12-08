import { withStarstoneTiming } from './timing';
import { nodes as nodes1 } from './sessionTwentyFiveNodes01';
import { nodes as nodes2 } from './sessionTwentyFiveNodes02';
import type {
  ForeshadowingSeed,
  SessionModule,
} from '../../../types/pf2e';

/**
 * Act VII · Session 25 Module
 * Descent into the Starstone Echo (Main · Level 20 Capstone Part 1)
 */

const S25_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s25-nexus-doors-open',
    title: 'The Crown of the First Age Awaits',
    hintText:
      'Beyond the unsealed golden Sanctuary Doors sleeps the First Age Harmonic Nexus, where the Veiled Mastermind and the Level 23 Awakened First Age Echo await the final reckoning (Session 26).',
    originSession: 25,
    status: 'seeded',
    triggerFlag: 's25_subcathedral_secured',
  },
];

export const INITIAL_SESSION_TWENTY_FIVE: SessionModule = {
  id: 'session-25-descent-into-the-starstone-echo',
  schemaVersion: 1,
  sessionNumber: 25,
  title: 'Descent into the Starstone Echo',
  subtitle: 'Act VII Capstone Part 1 · Starstone Chasm, Reality Anchors & Ascended Champions (Level 20)',
  golarionRegion: 'Absalom · Starstone Chasm & Sub-Cathedral',
  levelRange: { min: 20, max: 20 },
  subtierSplit: 20,
  advancementXp: 1000,
  downtimeDays: 0,
  ventureCaptain: 'The Decemvirate & Three Deans',
  summary:
    'Lead the Decemvirate’s Level 20 vanguard into the impossible architecture beneath the Starstone Cathedral! Fight down the Shattered Stairwell for the rare Sky Hammer, unleash your Session 22 Legendary Resonance Key (or mythic magic) to bypass or shatter the six-foe First Reality Anchor, align the Three-Anchor Harmonic Loom for the Codex of Destruction and Renewal, conquer the Sub-Cathedral Mirror Vault for the Greater Monolith Mantle, and slay the Level 21 Pale Arbiter (Grim Reaper), Corrupted Pleroma, and Grand Veil-Cantor Seraphine on a 36×48 Colossal Battlemat to unseal the golden doors of the First Age Harmonic Nexus!',
  continuityNotes:
    'Act VII Chapter 1 (Level 20 Capstone Part 1). Pays off Session 18 (s18_failsafe_codex_recovered), all three Session 22 Legendary Boon paths (Swords, Scrolls, and Spells all unlock unique skips past Fight 2!), Session 23 (s23_axis_truce_forged / s23_axis_anchors_seized), and Session 24 (s24_vanguard_assault_chosen / s24_harmonic_infiltration_chosen); sets s25_reality_anchors_dismantled and s25_subcathedral_secured for Session 26.',
  foreshadowingSeeds: S25_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s25-subcathedral-loom-explore',
      defaultTargetId: 'node-s25-reality-anchor-fight',
      targetNodeId: 'node-s25-mirror-vault-fight',
      requiresFlag: 's25_chasm_anchor_bypassed',
      label: 'Sever the First Reality Anchor remotely via Resonance Key or mythic craft, bypassing the 6-foe guard straight to the Mirror Vault',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s25-anchor-skip',
      priority: 100,
      requiresFlag: 's25_chasm_anchor_bypassed',
      question:
        'Using your Maze of the Open Road Resonance Key or 10th-rank mastery let you dismantle an entire Azlanti Reality Anchor without shedding blood on the six-foe guard. How does your character feel wielding true Level 20 legend?',
      dmNote: 'Celebrates Session 22 Boon / Level 20 mythic agency.',
    },
    {
      id: 'rq-s25-default',
      priority: 10,
      question:
        'You stand at the golden threshold of the First Age Harmonic Nexus—one room away from the end of a twenty-six-session journey. What silent vow does your character make before opening the doors?',
      dmNote: 'Emotional crescendo directly into Session 26: Crown of the First Age.',
    },
  ],
  startNodeId: 'node-s25-chasm-vanguard-briefing',
  authoredBy: 'builtin',
  createdAt: '2026-12-07T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
