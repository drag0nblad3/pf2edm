import { withStarstoneTiming } from './timing';
import { nodes as nodes1 } from './sessionTwelveNodes01';
import { nodes as nodes2 } from './sessionTwelveNodes02';
import {
  ForeshadowingSeed,
  SessionModule,
} from '../../../types/pf2e';

const S12_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s12-osirion-spire',
    title: 'Act IV Coordinates: The Sothis Resonance Spire',
    hintText:
      'The three reclaimed Scrolls-School folios and Envoy Vaelor’s sky-barge chart pinpoint an awakening Azlanti-Osirian harmonic obelisk along the Sphinx River in Sothis (Act IV · Session 13).',
    originSession: 12,
    status: 'seeded',
    triggerFlag: 's12_envoy_climax_won',
  },
];

export const INITIAL_SESSION_TWELVE: SessionModule = {
  id: 'session-12-brass-auction',
  schemaVersion: 2,
  sessionNumber: 12,
  title: 'The Brass Auction of Quantium’s Envoy',
  subtitle: 'Act III Finale · Social Intrigue Gala, Emerald Chime-Lock & Embassy Vault Heist (Level 10 → 11)',
  golarionRegion: 'Alkenstar · Sky-Bazaar & Embassy Row',
  levelRange: { min: 10, max: 10 },
  subtierSplit: 11,
  advancementXp: 500,
  downtimeDays: 6,
  ventureCaptain: 'Master Kreighton Shaine',
  summary:
    'Close out Act III with velvet-gloved intrigue! Join Master Kreighton Shaine at Alkenstar’s Sky-Bazaar Brass Auction, work four high-stakes Influence rounds across Envoy Vaelor, Auctioneer Lady Selvara, and Shieldmarshal Inspector Dax, decode Quantium’s five-note emerald chime-lock, breach the Clockwork Antiquities Vault, and stop Envoy Vaelor’s sky-barge atop the Embassy Pavilion to reclaim three stolen Scrolls-School folios and launch Act IV in Osirion.',
  continuityNotes:
    'Act III Chapter 4 Finale (500 XP, Level 10 → Level 11). Pays off Sessions 9–11’s Nexian velvet cipher, Shieldmarshal ties, and Silent Sun obelisk decision; hands off directly to Act IV Session 13 (The Sothis Resonance Spire).',
  foreshadowingSeeds: S12_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s12-vault-gallery-explore',
      defaultTargetId: 'node-s12-backstage-ambush-fight',
      targetNodeId: 'node-s12-envoy-backroom-swap',
      requiresFlag: 's12_venn_blackmailed',
      label: 'Use Oszkar Venn’s Rear Pantry Key for a Bloodless Folio Swap Straight to the Rooftop (140 XP)',
      xpReward: 140,
    },
    {
      fromNodeId: 'node-s12-vault-gallery-explore',
      defaultTargetId: 'node-s12-backstage-ambush-fight',
      targetNodeId: 'node-s12-antiquities-vault-fight',
      requiresFlag: 's12_gala_vip_pass',
      label: 'Present Lady Selvara’s Balcony VIP Pass and stride straight past the backstage guards to the Antiquities Vault',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s12-venn-swap',
      priority: 110,
      requiresFlag: 's12_venn_blackmailed',
      question:
        'Debt-broker Oszkar Venn thought fleeing Absalom after Act I put him out of reach—until your squad cornered him on Alkenstar’s Embassy Row and pulled a velvet-gloved folio swap right behind Envoy Vaelor’s back. How satisfying was seeing an old Act I thread pay off two acts later?',
      dmNote: 'Celebrates the Act I → Act III Lira Korr & Oszkar Venn ledger payoff.',
    },
    {
      id: 'rq-s12-vip',
      priority: 100,
      requiresFlag: 's12_gala_vip_pass',
      question:
        'Winning Auctioneer Lady Selvara’s full confidence let your squad waltz right past Quantium’s backstage assassins with a VIP pass. How did your character enjoy beating a Nexian envoy at his own social game?',
      dmNote: 'Celebrates social-intrigue victory.',
    },
    {
      id: 'rq-s12-default',
      priority: 10,
      question:
        'Act III took your squad through black-powder foundries, chasm trains, dead-magic badlands, and a gilded Sky-Bazaar gala—all the way to Level 11. What is your character looking forward to most as you sail for Osirion in Act IV?',
      dmNote: 'Bridges Act III completion into Act IV.',
    },
  ],
  startNodeId: 'node-s12-kreighton-briefing',
  authoredBy: 'builtin',
  createdAt: '2026-04-17T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
