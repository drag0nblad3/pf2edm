import { withStarstoneTiming } from './timing';
import { nodes as nodes1 } from './sessionTwentyTwoNodes01';
import { nodes as nodes2 } from './sessionTwentyTwoNodes02';
import type {
  ForeshadowingSeed,
  SessionModule,
} from '../../../types/pf2e';

/**
 * Act VI · Session 22 Module
 * Echoes of the Fallen Pathfinders (Side · Legendary Interlude · Level 18 · 500 XP)
 */

const S22_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s22-legendary-resonance-key',
    title: 'The Resonance Key of the Open Road',
    hintText:
      'Your chosen Aspect (Swords, Scrolls, or Spells) permanently grants a +1 status bonus to each PC’s class Key Attribute, a signature high-level school relic (shifting elemental blade, mirror-silver Reflecting Shield, or Staff of Providence), and exclusive dialogue & tactical skips across Sessions 23, 24, 25, and 26.',
    originSession: 22,
    status: 'seeded',
    triggerFlag: 's22_boon_swords_vanguard',
  },
];

export const INITIAL_SESSION_TWENTY_TWO: SessionModule = {
  id: 'session-22-echoes-of-the-fallen-pathfinders',
  schemaVersion: 1,
  sessionNumber: 22,
  title: 'Echoes of the Fallen Pathfinders',
  subtitle: 'Act VI Side Story · Legendary Interlude, Maze of the Open Road & Chronicle Boon (Level 18 · Half-Level)',
  golarionRegion: 'Absalom · Maze of the Open Road',
  levelRange: { min: 18, max: 18 },
  subtierSplit: 18,
  advancementXp: 500,
  downtimeDays: 5,
  ventureCaptain: 'Master Marcos Farabellus',
  summary:
    'Walk the shifting evergreen demiplane of the Maze of the Open Road alongside Master Marcos Farabellus! Test your resolve against echoes of storied Pathfinders at the Thorn-Gate, chart the Compass of Four Chronicles to claim the rare Genius Diadem and bypass or brave the 5-foe Gallery of Lost Expeditions, cross the Bridge of the Three Schools, best the Maze Sovereign and her twin ancient Chronicle wyrms on a 36×48 Colossal Battlemat, and forge a Legendary Resonance Key granting a signature high-level school relic (weapon, utility shield, or staff), a permanent +1 status bonus to each character’s class Key Attribute, and exclusive skips in future sessions!',
  continuityNotes:
    'Act VI Chapter 2 Side Story (Legendary Interlude · 500 XP half-level at Level 18). Pays off Session 21 (s21_lodge_militia_mobilized, s21_vault_of_keys_saved, s21_planar_wards_prioritized); sets one mutually exclusive Legendary Boon flag (s22_boon_swords_vanguard, s22_boon_scrolls_foresight, or s22_boon_spells_aegis) paying off across Sessions 23–26.',
  foreshadowingSeeds: S22_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s22-maze-sanctum-explore',
      defaultTargetId: 'node-s22-lost-expeditions-fight',
      targetNodeId: 'node-s22-three-schools-fight',
      requiresFlag: 's22_hedge_labyrinth_solved',
      label: 'Thread the living evergreen shortcut past the Gallery of Lost Expeditions straight to the Bridge of the Three Schools',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s22-swords-boon',
      priority: 100,
      requiresFlag: 's22_boon_swords_vanguard',
      question:
        'Choosing the Aspect of the Swords claimed the Blade of Four Energies (Greater) and marked your squad as the Vanguard of the Open Road. Which fallen Pathfinder echo reminded your character most of who they want to become?',
      dmNote: 'Celebrates Aspect of the Swords and sets up S24 Bridge Charge skip.',
    },
    {
      id: 'rq-s22-scrolls-boon',
      priority: 100,
      requiresFlag: 's22_boon_scrolls_foresight',
      question:
        'Choosing the Aspect of the Scrolls claimed the mirror-silver Reflecting Shield from five acts of lived Chronicles. What secret from Acts I–V does your character swear will never be forgotten?',
      dmNote: 'Celebrates Aspect of the Scrolls and sets up S23 Axiom Tribunal skip.',
    },
    {
      id: 'rq-s22-spells-boon',
      priority: 100,
      requiresFlag: 's22_boon_spells_aegis',
      question:
        'Choosing the Aspect of the Spells claimed the Staff of Providence (True) from the Maze’s starlight. How does your character feel stepping into the Outer Sphere carrying the Starstone’s own harmonic ward?',
      dmNote: 'Celebrates Aspect of the Spells and sets up S23/S24 harmonic skips.',
    },
    {
      id: 'rq-s22-default',
      priority: 10,
      question:
        'Walking through living memories of Absalom, the Shackles, Osirion, and Azlant brought your squad face to face with its own legend. How has your character changed since their first day at the Grand Lodge?',
      dmNote: 'Character-spotlight reflection before crossing into Axis in Session 23.',
    },
  ],
  startNodeId: 'node-s22-maze-gate-briefing',
  authoredBy: 'builtin',
  createdAt: '2026-12-07T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
