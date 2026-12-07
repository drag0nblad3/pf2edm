import { withStarstoneTiming } from './timing';
import { nodes as nodes1 } from './sessionTwentyNodes01';
import { nodes as nodes2 } from './sessionTwentyNodes02';
import type {
  ForeshadowingSeed,
  SessionModule,
} from '../../../types/pf2e';

/**
 * Act V · Session 20 Module (Act V Finale)
 * The Alghollthu Bargain (Main · Level 16 → 17 · 1,000 XP · 8 Downtime Days)
 */

const S20_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s20-vault-of-keys-siege',
    title: 'Storm Over Absalom: Siege of the Vault of Keys',
    hintText:
      'Even with Veiled Master Xal-Oroth slain and Azlant’s abyssal tether severed, the High Prelate’s siege ledger reveals that the Split-Astrolabe’s final assault on Absalom’s Vault of Keys has already begun (Act VI · Session 21)!',
    originSession: 20,
    status: 'seeded',
    triggerFlag: 's20_alghollthu_climax_won',
  },
];

export const INITIAL_SESSION_TWENTY: SessionModule = {
  id: 'session-20-the-alghollthu-bargain',
  schemaVersion: 1,
  sessionNumber: 20,
  title: 'The Alghollthu Bargain',
  subtitle: 'Act V Finale · Abyssal Trench Descent, Pressure-Lock Kraken & Throne of the Veiled Master (Level 16 → 17)',
  golarionRegion: 'Ruins of Azlant · Abyssal Trench · Drowned Sanctum of Xal-Oroth',
  levelRange: { min: 16, max: 16 },
  subtierSplit: 17,
  advancementXp: 1000,
  downtimeDays: 8,
  ventureCaptain: 'The Three Deans',
  summary:
    'Join the Three Deans’ emergency sending-mirror council and plunge two miles beneath the Arcadian Ocean into Azlant’s drowned abyssal trench! Fight past mind-reaping outer aberrations to claim the *Continuum Staff*, cycle the four Abyssal Ballast Valves to unseal a *Weapon Potency (+3)* runestone, slip silent-running past or battle a Gargantuan Abyssal Kraken on a 36×48 Colossal Battlemat, break the Chamber of the Drowned Pact for an *Amplifying Aeon Stone*, and slay Veiled Master Xal-Oroth, the Split-Astrolabe High Prelate, and a Gargantuan Deep One Elder to sever the Abyssal Starstone Tether and ascend to Level 17!',
  continuityNotes:
    'Act V Finale (1,000 XP completing Level 17). Pays off Session 16 (s16_osirian_ward_pact), Session 17 (s17_calisro_depth_bells), Session 18 (s18_failsafe_codex_recovered), and Session 19 (s19_prime_cipher_claimed); sets s20_alghollthu_climax_won and your choice of s20_absalom_vault_reinforced or s20_fleet_recall_ordered ahead of Act VI · Storm Over Absalom (Session 21: Siege of the Vault of Keys).',
  foreshadowingSeeds: S20_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s20-pressure-lock-explore',
      defaultTargetId: 'node-s20-kraken-pressure-lock-fight',
      targetNodeId: 'node-s20-drowned-pact-fight',
      requiresFlag: 's20_kraken_bypassed',
      label: 'Glide silent-running along the cold thermal shelf past the Gargantuan Kraken straight into the Chamber of the Drowned Pact',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s20-kraken-silent',
      priority: 100,
      requiresFlag: 's20_kraken_bypassed',
      question:
        'Using Calisro’s diving-bell baffles or deep-trench stealth let your squad slip silently past a Gargantuan Abyssal Kraken without waking it. How did your character feel gliding beneath a legend of the deep untouched?',
      dmNote: 'Celebrates cross-session relic payoff and tactical restraint.',
    },
    {
      id: 'rq-s20-default',
      priority: 10,
      question:
        'Slaying Veiled Master Xal-Oroth closed Act V and raised your squad to Level 17—yet smoke is already rising over Absalom’s Vault of Keys. What drives your character forward into Act VI · Storm Over Absalom?',
      dmNote: 'Bridges Act V triumph into the grand Act VI finale arc.',
    },
  ],
  startNodeId: 'node-s20-war-council-briefing',
  authoredBy: 'builtin',
  createdAt: '2026-12-07T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
