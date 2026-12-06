import { withStarstoneTiming } from './timing';
import { nodes as nodes1 } from './sessionFourteenNodes01';
import { nodes as nodes2 } from './sessionFourteenNodes02';
import {
  ForeshadowingSeed,
  SessionModule,
} from '../../../types/pf2e';

const S14_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s14-pharaohs-mirror',
    title: 'The Parched Dunes & The Pharaoh’s Southern Mirror',
    hintText:
      'Sage-Pharaoh Akhet-Ra warned that a Split-Astrolabe senior lieutenant is racing across Osirion’s Parched Dunes to align a buried First Age sky-observatory directly toward Absalom’s Starstone—risking waking the drowned Azlanti echo (Session 15).',
    originSession: 14,
    status: 'seeded',
    triggerFlag: 's14_scarab_climax_won',
  },
];

export const INITIAL_SESSION_FOURTEEN: SessionModule = {
  id: 'session-14-tomb-of-the-singing-scarab',
  schemaVersion: 1,
  sessionNumber: 14,
  title: 'Tomb of the Singing Scarab',
  subtitle: 'Act IV Side Story · Open Desert Tomb Delve, Pre-Earthfall Scarab Hymn & Bound Lich Climax (Level 12 · 500 XP)',
  golarionRegion: 'Osirion · Necropolis of Wati',
  levelRange: { min: 12, max: 12 },
  subtierSplit: 13,
  advancementXp: 500,
  downtimeDays: 5,
  ventureCaptain: 'Archivist Tessa Vane',
  summary:
    'Reunite with Archivist Tessa Vane in the Necropolis of Wati for an atmospheric three-wing pharaonic delve! Survive a Gargantuan alchemical Carnivorous Blob in the Canopic Cistern, silence a six-foe chanting undead choir, appease or battle the royal Buried Court, sound the five-note Hymn of the Singing Scarab, and shatter the Split-Astrolabe’s soul-binding censer to free Sage-Pharaoh Akhet-Ra—an undead sage who remembers Earthfall!',
  continuityNotes:
    'Act IV Chapter 2 Side Story (500 XP, Level 12 → 12). Pays off Act I Tessa Vane bonds and Session 13 Sothis acoustics; awards the Counter-Harmonic Singing Scarab Relic for Sessions 15–16 and reveals the First Age origin of the listening spires.',
  foreshadowingSeeds: S14_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s14-buried-court-explore',
      defaultTargetId: 'node-s14-buried-court-fight',
      targetNodeId: 'node-s14-tomb-hub',
      requiresFlag: 's14_buried_court_appeased',
      label: 'Bow to the appeased First Dynasty viziers and return peacefully to the Acoustic Vestibule',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s14-appeased',
      priority: 100,
      requiresFlag: 's14_buried_court_appeased',
      question:
        'Honoring Old Osiriani funerary rites won the peaceful respect of the Buried Court without drawing steel. How did your character feel walking through a royal necropolis as an honored guest rather than a grave robber?',
      dmNote: 'Celebrates peaceful funerary roleplay.',
    },
    {
      id: 'rq-s14-default',
      priority: 10,
      question:
        'Speaking with Sage-Pharaoh Akhet-Ra revealed that the First Age spires were built to warn Golarion of falling stars, not as weapons. How does that truth shape your character’s mission across Osirion?',
      dmNote: 'Deepens the campaign’s core First Age mystery.',
    },
  ],
  startNodeId: 'node-s14-tessa-wati-briefing',
  authoredBy: 'builtin',
  createdAt: '2026-04-19T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
