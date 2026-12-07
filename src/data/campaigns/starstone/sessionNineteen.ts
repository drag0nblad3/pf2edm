import { withStarstoneTiming } from './timing';
import { nodes as nodes1 } from './sessionNineteenNodes01';
import { nodes as nodes2 } from './sessionNineteenNodes02';
import type {
  ForeshadowingSeed,
  SessionModule,
} from '../../../types/pf2e';

/**
 * Act V · Session 19 Module
 * Citadel of the Glass Choir (Main · Level 15.5 → 16 · 500 XP · 6 Downtime Days)
 *
 * Ready to move up into src/data/campaigns/starstone/sessionNineteen.ts and wire
 * into campaign registry once Act V art & merge window are ready.
 */

const S19_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s19-veiled-patron',
    title: 'The Abyssal Voice Behind the Split-Astrolabe',
    hintText:
      'Removing the Prime Harmonic Cipher severed an abyssal tether—provoking a telepathic summons from the ancient Veiled Master dwelling in Azlant’s drowned trench (Act V Finale · Session 20).',
    originSession: 19,
    status: 'seeded',
    triggerFlag: 's19_prime_cipher_claimed',
  },
];

export const INITIAL_SESSION_NINETEEN: SessionModule = {
  id: 'session-19-citadel-of-the-glass-choir',
  schemaVersion: 1,
  sessionNumber: 19,
  title: 'Citadel of the Glass Choir',
  subtitle: 'Act V Main · Submerged Crystal Cathedral, Cabal Breachers & Prime Harmonic Cipher (Level 15 → 16)',
  golarionRegion: 'Ruins of Azlant · Sunken Atoll · Citadel of the Glass Choir',
  levelRange: { min: 15, max: 15 },
  subtierSplit: 16,
  advancementXp: 500,
  downtimeDays: 6,
  ventureCaptain: 'Master Kreighton Shaine',
  summary:
    'Dive fifty fathoms alongside Master Kreighton Shaine into an air-domed underwater cathedral of singing crystal! Prevail over bound celestials in the Crystalline Nave, consult pre-Earthfall Echo-Cantor Aurel-Vesh, tune the Four-Octave Glass Organ, harmonize past or battle the Gallery of Six Elements on a 30×40 Grand Flip-Mat, rout a six-foe Split-Astrolabe breach team in the Apse, and overcome the Gargantuan Radiant Warden and Prime Cantor Okenevem on a 36×48 Colossal Battlemat to claim the Prime Harmonic Cipher!',
  continuityNotes:
    'Act V Chapter 3 Main (500 XP completing Level 16). Pays off Session 1 (kreighton_bypass_rubbing), Session 14 (s14_singing_scarab_relic), and Session 18 (s18_failsafe_codex_recovered); sets s19_prime_cipher_claimed to shatter Veiled Master Xal-Oroth’s resonance barrier in Session 20 (The Alghollthu Bargain).',
  foreshadowingSeeds: S19_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s19-resonant-gallery-explore',
      defaultTargetId: 'node-s19-resonant-gallery-fight',
      targetNodeId: 'node-s19-cabal-vanguard-fight',
      requiresFlag: 's19_resonant_gallery_bypassed',
      label: 'Intone the Architects’ Failsafe harmony to pass the Gallery of Six Elements in peace straight to the Cabal breach team in the Apse',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s19-gallery-peace',
      priority: 100,
      requiresFlag: 's19_resonant_gallery_bypassed',
      question:
        'Using the Failsafe harmony from Talmandor’s Wake let your squad pass the Gallery’s crystal azatas without lifting a blade. How did your character feel answering ancient guardians with song instead of steel?',
      dmNote: 'Celebrates cross-session relic payoff and non-violent bypass.',
    },
    {
      id: 'rq-s19-default',
      priority: 10,
      question:
        'Lifting the Prime Harmonic Cipher elevated your squad to Level 16 and drew a direct challenge from a Veiled Master in the abyssal trench. What thoughts run through your character’s mind hearing the true mastermind behind the Split-Astrolabe?',
      dmNote: 'Builds anticipation into Session 20’s Act V Finale.',
    },
  ],
  startNodeId: 'node-s19-atoll-dive-briefing',
  authoredBy: 'builtin',
  createdAt: '2026-12-07T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
