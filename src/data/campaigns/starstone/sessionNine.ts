import {withStarstoneTiming} from './timing';
import { nodes as nodes1 } from './sessionNineNodes01';
import { nodes as nodes2 } from './sessionNineNodes02';
import {
  ForeshadowingSeed,
  SessionModule,
} from '../../../types/pf2e';

const S9_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s9-smogstack-dampener',
    title: 'Master Bruga’s Smogstack Express Dampener',
    hintText:
      'Hidden dwarven blueprints behind Valve Four—and the seized skymetal ingot—tie directly to Master Artificer Bruga Flintgear’s railcar harmonic dampener escort in Session 10.',
    originSession: 9,
    status: 'seeded',
    triggerFlag: 's9_secret_dwarven_dampener',
  },
  {
    id: 'seed-s9-canyon-resonator',
    title: 'Canyon of the Silent Sun Field Test & Quantium’s Envoy',
    hintText:
      'Scorched copper coordinates from the shattered Gunworks receiver—and an emerald Quantium calling card—point out into the Mana Wastes badlands and Alkenstar’s Embassy Row.',
    originSession: 9,
    status: 'seeded',
    triggerFlag: 's9_foundry_climax_won',
  },
];

export const INITIAL_SESSION_NINE: SessionModule = {
  id: 'session-09-gears-of-the-gunworks',
  schemaVersion: 2,
  sessionNumber: 9,
  title: 'Gears of the Gunworks',
  subtitle: 'Act III Opener · Gunworks Infiltration, Skymetal Crucible & Customizable Forge Showdown (Level 8 → 9)',
  golarionRegion: 'Alkenstar · Grand Duchy of the Mana Wastes',
  levelRange: { min: 8, max: 8 },
  subtierSplit: 9,
  advancementXp: 1000,
  downtimeDays: 7,
  ventureCaptain: 'Venture-Captain Stella Fane',
  summary:
    'Act III begins in the smog-choked foundries of Alkenstar! Pay off Session 1’s pyrite-wax seal by fighting through Mana Wastes tar and Dweomercats, running a full PF2e Infiltration heist into the Grand Gunworks Ledger Vault to confront planar brokers, resting overnight with Venture-Captain Stella Fane and Master Artificer Bruga Flintgear, crossing the Chimera-guarded Slag-Bridge and an Adamantine Dragon’s crucible, and physically customizing Furnace Hall Seven’s terrain before dismantling the Mana Wastes Receiver Array.',
  continuityNotes:
    'Act III Chapter 1 Main Story (1,000 XP full level, Level 8 → Level 9). Pays off Session 1’s Alkenstar Pyrite Seal and Session 8’s Escadar closing protocol; introduces Venture-Captain Stella Fane, Master Artificer Bruga Flintgear, and Quantium’s Nexian Envoy for Sessions 10–12.',
  foreshadowingSeeds: S9_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s9-foundry-sabotage',
      defaultTargetId: 'node-s9-foundry-climax',
      targetNodeId: 'node-s9-foundry-quench-ambush',
      requiresFlag: 's9_horologist_ledger_cracked',
      label: 'Trigger the Horologist’s Quench-Foam Override to Flush the Brimorak Flankers (100 XP)',
      xpReward: 100,
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s9-customize',
      priority: 100,
      requiresFlag: 's9_foundry_climax_won',
      question:
        'Before breaching Furnace Hall Seven, your squad literally rebuilt the battlefield—steam manifolds, dead-magic baffles, or molten slag shunts. Which tactical choice felt most satisfying for your character?',
      dmNote: 'Celebrates the player-customized battlefield sabotage mechanic.',
    },
    {
      id: 'rq-s9-secret',
      priority: 80,
      requiresFlag: 's9_secret_nexian_cipher',
      question:
        'Uncovering the hidden Quantium Envoy’s velvet cipher inside the Optics Hall proved Nexian scholars are quietly tangled in Alkenstar’s black-powder syndicate. How does your character view that revelation?',
      dmNote: 'Connects the hidden secret straight to Session 12 (The Brass Auction of Quantium’s Envoy).',
    },
    {
      id: 'rq-s9-default',
      priority: 10,
      question:
        'Stepping out of the sunlit Inner Sea and into Alkenstar’s black-powder smog and dead-magic canyons marks a bold new chapter. How is your character adapting to Act III?',
      dmNote: 'Anchors character growth across the Act II → Act III transition.',
    },
  ],
  startNodeId: 'node-s9-stella-briefing',
  authoredBy: 'builtin',
  createdAt: '2026-04-14T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
