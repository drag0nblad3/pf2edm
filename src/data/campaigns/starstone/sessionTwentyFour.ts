import { withStarstoneTiming } from './timing';
import { nodes as nodes1 } from './sessionTwentyFourNodes01';
import { nodes as nodes2 } from './sessionTwentyFourNodes02';
import type {
  ForeshadowingSeed,
  SessionModule,
} from '../../../types/pf2e';

/**
 * Act VI · Session 24 Module
 * The Eve of Convergence (Act VI Finale · Main · Level 19 → 20 · 1,000 XP)
 */

const S24_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s24-crown-of-first-age',
    title: 'Descent into the Starstone Echo',
    hintText:
      'With the outer seals shattered and your squad ascended to Level 20, the impossible First-Age architecture beneath the Starstone Cathedral awaits (Act VII · Sessions 25–26).',
    originSession: 24,
    status: 'seeded',
    triggerFlag: 's24_starstone_chasm_opened',
  },
];

export const INITIAL_SESSION_TWENTY_FOUR: SessionModule = {
  id: 'session-24-the-eve-of-convergence',
  schemaVersion: 1,
  sessionNumber: 24,
  title: 'The Eve of Convergence',
  subtitle: 'Act VI Finale · Ascendant Court Siege, Starstone Ring & Ascension to Level 20 (Level 19 → 20)',
  golarionRegion: 'Absalom · Ascendant Court & Starstone Ring',
  levelRange: { min: 19, max: 19 },
  subtierSplit: 19,
  advancementXp: 1000,
  downtimeDays: 6,
  ventureCaptain: 'The Decemvirate',
  summary:
    'As mythic tremors rock every district of Absalom, answer the Decemvirate’s call to arms! Break the extraplanar breach in the Grand Plaza for the rare Sacred Valkyrie Helm, unleash your Session 22 Swords or Spells Resonance Key (or Aroden-era wardcraft) to invert the bridge barriers past a 6-foe Starstone Bridge siege wave, align the Ring of Nine Ascensions to claim the unique Robes of Xin-Edasseril, shatter the Outer Cathedral Seals for the rare Draconal Mask, and defeat the Level 20 Herald of Convergence and its Gargantuan Guthallath Siege-Colossus on a 36×48 Colossal Battlemat to open the Starstone Chasm and ascend to Level 20!',
  continuityNotes:
    'Act VI Chapter 4 Finale (1,000 XP advancing Level 19 → 20). Pays off Session 21 (s21_lodge_militia_mobilized, s21_planar_wards_prioritized), all three Session 22 Legendary Boon paths (Swords & Spells unlock direct skips past Fight 2; Scrolls strips construct resistances in Fight 3 & aids the Ring puzzle!), and Session 23 (s23_planar_anchors_secured); sets s24_starstone_chasm_opened and s24_vanguard_assault_chosen / s24_harmonic_infiltration_chosen for Act VII.',
  foreshadowingSeeds: S24_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s24-starstone-ring-explore',
      defaultTargetId: 'node-s24-starstone-bridge-fight',
      targetNodeId: 'node-s24-outer-seals-fight',
      requiresFlag: 's24_bridge_wards_inverted',
      label: 'Break across the inverted Starstone Bridge wards, bypassing the 6-foe siege wave straight to the Outer Cathedral Seals',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s24-bridge-skip',
      priority: 100,
      requiresFlag: 's24_bridge_wards_inverted',
      question:
        'Inverting the Starstone Bridge wards carried your squad cleanly past an entire six-foe extraplanar siege wave. What felt most triumphant about turning Absalom’s own ancient defenses against the invaders?',
      dmNote: 'Celebrates Session 22 Swords/Spells Boon skip or high-level wardcraft.',
    },
    {
      id: 'rq-s24-default',
      priority: 10,
      question:
        'You have reached Level 20—the pinnacle of mortal mastery—with the open Starstone Chasm gleaming right at your boots. Who or what is your character thinking of right before taking the first step into Act VII?',
      dmNote: 'Emotional crescendo bridging Act VI directly into the Level 20 Capstone (Act VII).',
    },
  ],
  startNodeId: 'node-s24-decemvirate-muster',
  authoredBy: 'builtin',
  createdAt: '2026-12-07T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
