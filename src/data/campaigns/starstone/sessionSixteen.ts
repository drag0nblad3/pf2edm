import { withStarstoneTiming } from './timing';
import { nodes as nodes1 } from './sessionSixteenNodes01';
import { nodes as nodes2 } from './sessionSixteenNodes02';
import {
  ForeshadowingSeed,
  SessionModule,
} from '../../../types/pf2e';

const S16_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s16-shattered-azlant',
    title: 'Act V Crossing: The Drowned Echo of Shattered Azlant',
    hintText:
      'Shattering the Solar Signal Crown atop the Pillars of the Sun revealed a three-dimensional Arcadian Ocean chart: the continental relays are answering a dormant master signal buried beneath the drowned ruins of Azlant (Act V · Session 17).',
    originSession: 16,
    status: 'seeded',
    triggerFlag: 's16_pillars_climax_won',
  },
];

export const INITIAL_SESSION_SIXTEEN: SessionModule = {
  id: 'session-16-pillars-of-the-sun',
  schemaVersion: 1,
  sessionNumber: 16,
  title: 'Shattered Skies of the Pillars of the Sun',
  subtitle: 'Act IV Finale · High Canyon Causeway, Spectral Prism Puzzle & Chief Harmonic Architect Summit Climax (Level 13 → 14)',
  golarionRegion: 'Osirion · Pillars of the Sun',
  levelRange: { min: 13, max: 13 },
  subtierSplit: 14,
  advancementXp: 1000,
  downtimeDays: 8,
  ventureCaptain: 'Venture-Captain Norden Balentiir',
  summary:
    'Ascend Osirion’s jagged Pillars of the Sun for the Act IV Finale! Break a five-foe daemon picket across the canyon causeway, align the Four-Peak Solar Prism Console, cloak past or confront abyssal Azlanti aberrations drawn through the Mirror Gallery, topple a gilded pharaonic Iron Warden and desert Viper Vine, and shatter the Signal Crown atop the summit against Chief Harmonic Architect Setep-Khar and a Sun-Crest Adult Resurrection Dragon—launching Act V across the Arcadian Ocean!',
  continuityNotes:
    'Act IV Chapter 4 Finale (1,000 XP full level, Level 13 → Level 14). Pays off Sothis spire decisions, Akhet-Ra’s Singing Scarab relic, and the Pharaoh’s Mirror counter-flash; hands off directly to Act V Session 17 (Voyage to the Drowned Spires).',
  foreshadowingSeeds: S16_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s16-prism-gallery-explore',
      defaultTargetId: 'node-s16-prism-gallery-fight',
      targetNodeId: 'node-s16-solar-monolith-gate-fight',
      requiresFlag: 's16_scarab_phase_cloak',
      label: 'Channel Akhet-Ra’s Singing Scarab counter-harmony and glide unseen past the Prism Gallery aberrations straight to the Sun-Temple Gate',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s16-scarab-cloak',
      priority: 100,
      requiresFlag: 's16_scarab_phase_cloak',
      question:
        'Using Sage-Pharaoh Akhet-Ra’s Singing Scarab let your squad slip right past abyssal Azlanti aberrations without losing a drop of blood. How did your character feel carrying a ten-thousand-year-old ally’s gift to victory?',
      dmNote: 'Celebrates cross-session relic payoff.',
    },
    {
      id: 'rq-s16-default',
      priority: 10,
      question:
        'Conquering Act IV from Sothis to the Pillars of the Sun elevated your squad to Level 14 champions of the Society. What does your character expect to find across the Arcadian Ocean in the drowned Ruins of Azlant?',
      dmNote: 'Bridges Act IV completion into Act V.',
    },
  ],
  startNodeId: 'node-s16-pillars-war-council',
  authoredBy: 'builtin',
  createdAt: '2026-04-21T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
