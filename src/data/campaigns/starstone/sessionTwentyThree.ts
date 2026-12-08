import { withStarstoneTiming } from './timing';
import { nodes as nodes1 } from './sessionTwentyThreeNodes01';
import { nodes as nodes2 } from './sessionTwentyThreeNodes02';
import type {
  ForeshadowingSeed,
  SessionModule,
} from '../../../types/pf2e';

/**
 * Act VI · Session 23 Module
 * The Axis Conjunction (Main · Level 18 → 19 · 1,000 XP)
 */

const S23_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s23-ascendant-tremors',
    title: 'The Eve of Convergence',
    hintText:
      'With Axis’s ley-line hijack severed, the Cabal’s last play is an all-out extraplanar assault on Absalom’s Ascendant Court bridges to force open the Starstone Chasm (Session 24).',
    originSession: 23,
    status: 'seeded',
    triggerFlag: 's23_planar_anchors_secured',
  },
];

export const INITIAL_SESSION_TWENTY_THREE: SessionModule = {
  id: 'session-23-the-axis-conjunction',
  schemaVersion: 1,
  sessionNumber: 23,
  title: 'The Axis Conjunction',
  subtitle: 'Act VI Main Chapter · Outer Sphere Planar Fold, Axiomite Law & Ley-Line Stabilization (Level 18 → 19)',
  golarionRegion: 'The Outer Sphere · Planar Fold of Axis',
  levelRange: { min: 18, max: 18 },
  subtierSplit: 18,
  advancementXp: 1000,
  downtimeDays: 6,
  ventureCaptain: 'Master Sorrina Westyr',
  summary:
    'Step alongside Master Sorrina Westyr through a silver planar tear above Absalom into an axiomite-contested pocket of Axis! Break past the Fractured Gate of Law to claim the rare Indestructible Shield, invoke First-Age jurisdiction (or your Session 22 Scrolls/Spells Resonance Key!) to bypass or brave the 6-foe Axiom Faultline Tribunal, solve the Axiomite Equation Wheel for the rare Arclord’s Codex, purge the Protean Rift-Spire for Greater Hero’s Plate, and shatter Rift-Architect Orlann and a hijacked Gargantuan Aolaz Axiom Engine on a 36×48 Colossal Battlemat to secure the Planar Stabilization Anchors and ascend to Level 19!',
  continuityNotes:
    'Act VI Chapter 3 Main Story (1,000 XP advancing Level 18 → 19). Pays off Session 21 (s21_planar_wards_prioritized) and all three Session 22 Legendary Boon paths (s22_boon_swords_vanguard, s22_boon_scrolls_foresight, s22_boon_spells_aegis—with Scrolls & Spells unlocking direct skips past the 6-foe Tribunal!); sets s23_planar_anchors_secured and s23_axis_truce_forged / s23_axis_anchors_seized for Session 24 and Act VII.',
  foreshadowingSeeds: S23_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s23-equation-plaza-explore',
      defaultTargetId: 'node-s23-axiom-tribunal-fight',
      targetNodeId: 'node-s23-protean-rift-fight',
      requiresFlag: 's23_axiom_charter_invoked',
      label: 'Pass through the Court of Equations under First-Age Charter / Harmonic Aegis authority, skipping the 6-foe Axiom Faultline Tribunal',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s23-boon-skip',
      priority: 100,
      requiresFlag: 's23_axiom_charter_invoked',
      question:
        'Invoking First-Age Charter authority or Harmonic Aegis resonance let you glide cleanly past six celestial and psychopomp arbiters of Axis. How did your character feel standing as an equal before the Eternal City’s own law-keepers?',
      dmNote: 'Celebrates Session 22 Scrolls/Spells Boon skip or high-level diplomacy.',
    },
    {
      id: 'rq-s23-default',
      priority: 10,
      question:
        'Toppling a Gargantuan Axiom Engine in the Outer Sphere earned your squad Level 19 and the stabilization anchors needed for the Starstone Chasm. What keeps your character grounded when fighting on a cosmic scale?',
      dmNote: 'Bridges Level 19 ascension directly into Session 24: The Eve of Convergence.',
    },
  ],
  startNodeId: 'node-s23-axis-breach-briefing',
  authoredBy: 'builtin',
  createdAt: '2026-12-07T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
