import { withStarstoneTiming } from './timing';
import { nodes as nodes1 } from './sessionThirteenNodes01';
import { nodes as nodes2 } from './sessionThirteenNodes02';
import {
  ForeshadowingSeed,
  SessionModule,
} from '../../../types/pf2e';

const S13_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s13-wati-scarab-tomb',
    title: 'Archivist Tessa Vane’s Summons to the Necropolis of Wati',
    hintText:
      'Captured Aspis dispatches and an urgent silver-wax letter from Archivist Tessa Vane point south down the Sphinx River to a forgotten pharaonic acoustic tomb in Wati guarding a First Age counter-harmonic tuning relic (Session 14).',
    originSession: 13,
    status: 'seeded',
    triggerFlag: 's13_spire_climax_won',
  },
];

export const INITIAL_SESSION_THIRTEEN: SessionModule = {
  id: 'session-13-sothis-resonance-spire',
  schemaVersion: 1,
  sessionNumber: 13,
  title: 'The Sothis Resonance Spire',
  subtitle: 'Act IV Opener · Sphinx River Stampede, Sandswept Hall Council & Awakening Obelisk Climax (Level 11 → 12)',
  golarionRegion: 'Osirion · Sothis & The Sphinx River',
  levelRange: { min: 11, max: 11 },
  subtierSplit: 12,
  advancementXp: 1000,
  downtimeDays: 7,
  ventureCaptain: 'Venture-Captain Norden Balentiir',
  summary:
    'Sail up the Sphinx River into sun-drenched Sothis to launch Act IV! Halt a Consortium-triggered riverfront megafauna stampede, win over High Sun-Scholar Nefreti, River-Captain Khafra, and Venture-Captain Norden Balentiir at the Sandswept Hall, align the Four-Horizon Solar Plinth, bypass or outfight Axis Aeon auditors in the Colonnade of Law, smash a six-agent Aspis strike vanguard, and sever the siphon cables draining the Sothis Resonance Spire!',
  continuityNotes:
    'Act IV Chapter 1 Main Story (1,000 XP full level, Level 11 → Level 12). Pays off Act III’s Sothis advance dispatch, Alkenstar forge pact, and Silent Sun rubbings; launches Session 14 (Tomb of the Singing Scarab).',
  foreshadowingSeeds: S13_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s13-colonnade-approach',
      defaultTargetId: 'node-s13-colonnade-of-law-fight',
      targetNodeId: 'node-s13-courtyard-strike-fight',
      requiresFlag: 's13_colonnade_mandate',
      label: 'Present High Sun-Scholar Nefreti’s Royal Stewardship Mandate and walk peacefully past the bowing Aeons straight to the Obelisk Courtyard',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s13-mandate',
      priority: 100,
      requiresFlag: 's13_colonnade_mandate',
      question:
        'Earning Sothis’s Royal Stewardship Mandate let your squad part a Phalanx of Axis Aeons without drawing steel. How did your character feel seeing planar arbiters bow to Pathfinder diplomacy?',
      dmNote: 'Celebrates successful Sandswept Hall Influence.',
    },
    {
      id: 'rq-s13-default',
      priority: 10,
      question:
        'Stabilizing the Sothis Resonance Spire vaulted your squad into Level 12 veteran status. How has stepping into Osirion’s First Age ruins changed the way your character views the Split-Astrolabe?',
      dmNote: 'Anchors Act IV’s opening arc.',
    },
  ],
  startNodeId: 'node-s13-sothis-arrival',
  authoredBy: 'builtin',
  createdAt: '2026-04-18T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
