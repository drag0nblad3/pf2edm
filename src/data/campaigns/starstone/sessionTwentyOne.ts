import { withStarstoneTiming } from './timing';
import { nodes as nodes1 } from './sessionTwentyOneNodes01';
import { nodes as nodes2 } from './sessionTwentyOneNodes02';
import type {
  ForeshadowingSeed,
  SessionModule,
} from '../../../types/pf2e';

/**
 * Act VI · Session 21 Module
 * Siege of the Vault of Keys (Main · Level 17 → 18 · 1,000 XP · 6 Downtime Days)
 *
 */

const S21_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s21-maze-open-road-summons',
    title: 'The Axis Rift & The Maze of the Open Road',
    hintText:
      'Melisandre Vex’s dying resonance chord cracked a golden planar fold into Axis right above the Vault of Keys; before crossing into the Outer Sphere (Session 23), Master Marcos Farabellus invites your squad into the Maze of the Open Road (Session 22) to forge a mythic resonance key from your Chronicles!',
    originSession: 21,
    status: 'seeded',
    triggerFlag: 's21_vault_of_keys_saved',
  },
];

export const INITIAL_SESSION_TWENTY_ONE: SessionModule = {
  id: 'session-21-siege-of-the-vault-of-keys',
  schemaVersion: 3,
  sessionNumber: 21,
  title: 'Siege of the Vault of Keys',
  subtitle: 'Act VI Main · Besieged Skyreach, Reliquary Steps Wave & Heart of the Vault of Keys (Level 17 → 18)',
  golarionRegion: 'Absalom · Foreign Quarter · Grand Lodge & Vault of Keys',
  levelRange: { min: 17, max: 17 },
  subtierSplit: 18,
  advancementXp: 1000,
  downtimeDays: 6,
  ventureCaptain: 'Venture-Captain Ambrus Valsin',
  summary:
    'Race straight from Absalom harbor into a blazing siege of Skyreach alongside Ambrus Valsin, the Three Deans, and returning allies! Break the Split-Astrolabe Siege-Marshal and twin Seraptis demons in the courtyard for the *Commandant’s Scabbard*, lock the Four-Key Reliquary Ward-Console for the *Chronomancer Staff*, collapse or clear the Subterranean Siphon-Tunnel, rout a six-foe siege wave on the Reliquary Steps for the *Crown of Intellect*, and defeat Grand Arch-Cantor Melisandre Vex, Ancient Conspirator Dragon Vael-Korith, and an Oathbreaker Champion inside the 36×48 Colossal Vault of Keys to earn the Decemvirate’s charge and ascend to Level 18!',
  continuityNotes:
    'Act VI Chapter 1 Main (1,000 XP completing Level 18). Pays off Session 4 (s4_dalen_loyal), Session 18 (s18_failsafe_codex_recovered), Session 19 (s19_prime_cipher_claimed), and Session 20 (s20_absalom_vault_reinforced & s20_fleet_recall_ordered); sets s21_vault_of_keys_saved and your strategic choice (s21_lodge_militia_mobilized or s21_planar_wards_prioritized) ahead of Sessions 22–24.',
  foreshadowingSeeds: S21_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s21-vault-vestibule-explore',
      defaultTargetId: 'node-s21-siphon-tunnel-fight',
      targetNodeId: 'node-s21-mole-tribunal',
      requiresFlag: 's21_mole_purged_skyreach',
      label: 'Strike Through Veren Maelis’s Confiscated Clerk-Passage Straight to the Vault of Keys (120 XP)',
      xpReward: 120,
    },
    {
      fromNodeId: 'node-s21-vault-vestibule-explore',
      defaultTargetId: 'node-s21-siphon-tunnel-fight',
      targetNodeId: 'node-s21-reliquary-steps-fight',
      requiresFlag: 's21_tunnel_collapsed',
      label: 'Seal the Subterranean Siphon-Tunnel behind granite deadfalls and race straight to the besieged Reliquary Steps',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s21-mole-purged',
      priority: 110,
      requiresFlag: 's21_mole_purged_skyreach',
      question:
        'Following the blue-iron “V.M.” Second-Ink trail all the way from your Confirmation night in Session 1 finally unmasked Skyreach Clerk-Scrivener Veren Maelis and locked the Oathbreaker Champion out of the Vault of Keys. How did it feel closing a twenty-session conspiracy inside the Grand Lodge itself?',
      dmNote: 'Celebrates the Act I → Act VI Grand Lodge Mole payoff.',
    },
    {
      id: 'rq-s21-tunnel-sealed',
      priority: 100,
      requiresFlag: 's21_tunnel_collapsed',
      question:
        'Collapsing the Subterranean Siphon-Tunnel denied the Cabal’s shadow horrors entry without losing a drop of blood. How did your character feel turning Skyreach’s own architecture into a weapon?',
      dmNote: 'Celebrates strategic defense and cross-session vault reinforcement payoff.',
    },
    {
      id: 'rq-s21-default',
      priority: 10,
      question:
        'Twenty sessions after arriving at the Grand Lodge as an initiate, you just saved the Vault of Keys and stood before the Decemvirate at Level 18. How has your character’s relationship with the Pathfinder Society changed since Session 1?',
      dmNote: 'Sets an emotional bridge straight into Session 22 (Echoes of the Fallen Pathfinders).',
    },
  ],
  startNodeId: 'node-s21-skyreach-rally',
  authoredBy: 'builtin',
  createdAt: '2026-12-07T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
