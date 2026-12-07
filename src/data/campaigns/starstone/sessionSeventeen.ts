import { withStarstoneTiming } from './timing';
import { nodes as nodes1 } from './sessionSeventeenNodes01';
import { nodes as nodes2 } from './sessionSeventeenNodes02';
import type {
  ForeshadowingSeed,
  SessionModule,
} from '../../../types/pf2e';

/**
 * Act V · Session 17 Module
 * Voyage to the Drowned Spires (Level 14 → 15 · 1,000 XP · 7 Downtime Days)
 *
 * Ready to move up into src/data/campaigns/starstone/sessionSeventeen.ts and wire
 * into campaign registry once Act V art & merge window are ready.
 */

const S17_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s17-talmandor-loop',
    title: 'The Looping Beacon of Talmandor’s Wake',
    hintText:
      'A Grand Archive rescue chime repeats every seventeen minutes from an outer archipelago library frozen in pre-Earthfall clockwork time (Act V · Session 18).',
    originSession: 17,
    status: 'seeded',
    triggerFlag: 's17_breakwater_climax_won',
  },
];

export const INITIAL_SESSION_SEVENTEEN: SessionModule = {
  id: 'session-17-voyage-to-the-drowned-spires',
  schemaVersion: 1,
  sessionNumber: 17,
  title: 'Voyage to the Drowned Spires',
  subtitle: 'Act V Opening · Arcadian Crossing, Planar Squall & Alghollthu Breakwater Vanguard (Level 14 → 15)',
  golarionRegion: 'Arcadian Ocean · Western Passage & Outer Azlanti Breakwater',
  levelRange: { min: 14, max: 14 },
  subtierSplit: 15,
  advancementXp: 1000,
  downtimeDays: 7,
  ventureCaptain: 'Venture-Captain Calisro Benarry',
  summary:
    'Launch Act V aboard Venture-Captain Calisro Benarry’s warded caravel across the Arcadian Ocean! Weather twin Destiny Tempests and a Gargantuan Sea Serpent on the Western Passage, solve the Four-Current Astrolabe Helm to unlock First Age bathysphere bells, bypass or battle the Rime-Glass Shoals on a 30×40 Grand Flip-Mat, break a six-foe Outer Picket along the sunken sea-wall, and defeat Vanguard Lord Zel-Khar and a Gargantuan Benthic Worm on a 36×48 Colossal Battlemat to establish a Pathfinder foothold in shattered Azlant!',
  continuityNotes:
    'Act V Chapter 1 (1,000 XP full level, Level 14 → Level 15). Pays off Session 6 (s6_corin_trusted, s6_hydrographic_charts_saved) and Session 16 (s16_azlant_charts_secured, s16_osirian_ward_pact); sets s17_calisro_depth_bells for Session 20’s silent-running Kraken bypass and hands off to Session 18 (The Clockwork Library of Talmandor’s Wake).',
  foreshadowingSeeds: S17_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s17-shoals-navigation',
      defaultTargetId: 'node-s17-rime-shoals-fight',
      targetNodeId: 'node-s17-outer-picket-fight',
      requiresFlag: 's17_shoals_bypassed',
      label: 'Thread the deep slack-water channel cleanly around the Rime-Glass Shoals straight to the Drowned Spire Outer Picket',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s17-depth-bells',
      priority: 100,
      requiresFlag: 's17_calisro_depth_bells',
      question:
        'Aligning the pre-Earthfall Four-Current Astrolabe Helm unlocked First Age Azlanti diving bells and a Greater Trident of the Azarketis. What did it feel like to handle working relics forged ten millennia before Earthfall?',
      dmNote: 'Highlights puzzle reward and foreshadows Session 20’s deep-trench bathysphere descent.',
    },
    {
      id: 'rq-s17-default',
      priority: 10,
      question:
        'Breaking Zel-Khar’s breakwater garrison established the Society’s first fortified anchorage in shattered Azlant and elevated your squad to Level 15. What makes your character most wary about the alghollthu’s alliance with the Split-Astrolabe?',
      dmNote: 'Bridges Act V landfall into Talmandor’s Wake and the deeper Azlanti conspiracy.',
    },
  ],
  startNodeId: 'node-s17-arcadian-launch',
  authoredBy: 'builtin',
  createdAt: '2026-12-07T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
