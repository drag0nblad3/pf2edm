import { withStarstoneTiming } from './timing';
import { nodes as nodes1 } from './sessionEighteenNodes01';
import { nodes as nodes2 } from './sessionEighteenNodes02';
import type {
  ForeshadowingSeed,
  SessionModule,
} from '../../../types/pf2e';

/**
 * Act V · Session 18 Module
 * The Clockwork Library of Talmandor's Wake (Arcane Mystery Side Story · Level 15 · 500 XP)
 *
 * Ready to move up into src/data/campaigns/starstone/sessionEighteen.ts and wire
 * into campaign registry once Act V art & merge window are ready.
 */

const S18_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s18-glass-choir-failsafe',
    title: 'The Architects’ Harmonic Kill-Switch',
    hintText:
      'Pre-Earthfall Azlanti architects embedded a counter-harmonic dissonance chord inside the Citadel of the Glass Choir capable of silencing the Starstone relay network (Act V · Session 19).',
    originSession: 18,
    status: 'seeded',
    triggerFlag: 's18_failsafe_codex_recovered',
  },
];

export const INITIAL_SESSION_EIGHTEEN: SessionModule = {
  id: 'session-18-clockwork-library-talmandors-wake',
  schemaVersion: 1,
  sessionNumber: 18,
  title: 'The Clockwork Library of Talmandor’s Wake',
  subtitle: 'Act V Side Story · Arcane Mystery, Temporal Loop & First Age Failsafe Codex (Level 15 · Half-Level)',
  golarionRegion: 'Ruins of Azlant · Outer Archipelago · Talmandor’s Wake',
  levelRange: { min: 15, max: 15 },
  subtierSplit: 15,
  advancementXp: 500,
  downtimeDays: 5,
  ventureCaptain: 'Master Sorrina Westyr',
  summary:
    'Answer Master Sorrina Westyr’s urgent projection to an outer-archipelago Azlanti library frozen inside a collapsing seventeen-minute time loop! Fight through the Looping Entry Rotunda, rescue stranded Field-Archivist Lyra Morn, align the Grand Escapement Chronometer, phase past or duel an Adult Rune Dragon on a 30×40 Grand Flip-Mat, cross the Pendulum Vault against a Clockwork Dragon, and shatter the time loop against Chronos-Warden Bythos and a Gargantuan Animated Colossus on a 36×48 Colossal Battlemat to recover the Pre-Earthfall Architects’ Failsafe Codex!',
  continuityNotes:
    'Act V Chapter 2 Side Story (Arcane Mystery · 500 XP half-level toward Level 16). Pays off Session 2 (s2_lantern_ward_known), Session 7 (s7_ballast_equalized chronometer bypass), and Session 14 (s14_singing_scarab_relic); sets s18_failsafe_codex_recovered for Session 19’s Resonant Gallery bypass and Session 20’s Drowned Pact & Vault of Keys warning.',
  foreshadowingSeeds: S18_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s18-frozen-stacks-explore',
      defaultTargetId: 'node-s18-frozen-stacks-fight',
      targetNodeId: 'node-s18-pendulum-vault-fight',
      requiresFlag: 's18_frozen_stacks_bypassed',
      label: 'Phase cleanly through the frozen memory echoes past the Archive Rune Dragon straight to the Pendulum Vault',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s18-chronometer-bypass',
      priority: 100,
      requiresFlag: 's18_frozen_stacks_bypassed',
      question:
        'Syncing your timing to the seventeen-minute loop let your squad glide unseen past a First Age Rune Dragon and Akhana aeons. How did your character feel walking right through living ghosts of Azlant’s final day?',
      dmNote: 'Celebrates temporal stealth & Session 7 Aroden’s Arch chronometer callback.',
    },
    {
      id: 'rq-s18-default',
      priority: 10,
      question:
        'Breaking Talmandor’s Wake’s time loop rescued Lyra Morn’s team and placed the pre-Earthfall architects’ own Failsafe Codex in your hands. What surprised your character most about the people who built Azlant before Earthfall?',
      dmNote: 'Bridges Talmandor’s Wake into Session 19’s Citadel of the Glass Choir.',
    },
  ],
  startNodeId: 'node-s18-sorrina-briefing',
  authoredBy: 'builtin',
  createdAt: '2026-12-07T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
