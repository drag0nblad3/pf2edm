import { withStarstoneTiming } from './timing';
import { nodes as nodes1 } from './sessionTenNodes01';
import { nodes as nodes2 } from './sessionTenNodes02';
import {
  ForeshadowingSeed,
  SessionModule,
} from '../../../types/pf2e';

const S10_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s10-canyon-dampener',
    title: 'Bruga’s Harmonic Dampener Ready for the Canyon',
    hintText:
      'Safely escorted across Alkenstar’s High-Bridges and upgraded with salvaged Automaton parts, Master Bruga’s Harmonic Dampener is primed to counter the Split-Astrolabe’s unshielded resonator in Session 11.',
    originSession: 10,
    status: 'seeded',
    triggerFlag: 's10_highbridge_climax_won',
  },
];

export const INITIAL_SESSION_TEN: SessionModule = {
  id: 'session-10-smogstack-express',
  schemaVersion: 3,
  sessionNumber: 10,
  title: 'Midnight on the Smogstack Express',
  subtitle: 'Act III Side Story · Clockwork Rail Escort, Switchyard Routing & High-Bridge Showdown (Level 9 → 10)',
  golarionRegion: 'Alkenstar · High-Bridges & Foundry Rail',
  levelRange: { min: 9, max: 9 },
  subtierSplit: 10,
  advancementXp: 1000,
  downtimeDays: 7,
  ventureCaptain: 'Venture-Captain Stella Fane',
  summary:
    'Ride shotgun aboard Alkenstar’s armored Smogstack Express! Sweep Foundry Spur Four and solve a timed switchyard routing challenge, fend off Smog-Ward saboteurs, outwit or fight chasm-span boarders at full throttle, survive an awakened boiler-car furnace, and defeat a Champion Automaton and Clockwork Mage above the gorge to deliver Master Bruga Flintgear’s Harmonic Dampener intact.',
  continuityNotes:
    'Act III Chapter 2 Side Story (1,000 XP full level, Level 9 → Level 10). Pays off Session 9’s Bruga funding, Shieldmarshal raid, and hidden Valve-Four dampener blueprints; unlocks tuned anti-resonance gear for Session 11 (Canyon of the Silent Sun).',
  foreshadowingSeeds: S10_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s10-train-prep',
      defaultTargetId: 'node-s10-chasm-boarders-fight',
      targetNodeId: 'node-s10-boiler-car-fight',
      requiresFlag: 's10_dead_magic_siding_taken',
      label: 'Switch onto the Horologist’s dead-magic siding and pass beneath the chasm ambush',
    },
    {
      fromNodeId: 'node-s10-train-prep',
      defaultTargetId: 'node-s10-chasm-boarders-fight',
      targetNodeId: 'node-s10-boiler-car-fight',
      requiresFlag: 's10_chasm_boarders_bypassed',
      label: 'Leave the tangled grapple-sleds behind and race to the water-tower siding',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s10-siding',
      priority: 110,
      requiresFlag: 's10_dead_magic_siding_taken',
      question:
        'Using the Horologist’s own siding codes sent the express under the chasm ambush without a shot fired. How did your character feel about beating him with his own timetable?',
      dmNote: 'Pays off the Session 9 escapement safe.',
    },
    {
      id: 'rq-s10-bypass',
      priority: 100,
      requiresFlag: 's10_chasm_boarders_bypassed',
      question:
        'Dropping the decoy ballast car at full speed left the chasm boarders stranded without firing a shot. How did your character celebrate pulling off that high-wire stunt?',
      dmNote: 'Highlights player ingenuity on the moving express.',
    },
    {
      id: 'rq-s10-default',
      priority: 10,
      question:
        'Holding a speeding train together across Alkenstar’s chasm high-bridges pushed your squad to Level 10. What moment on the Smogstack Express will your character retell at the Grand Lodge?',
      dmNote: 'Celebrates hitting double-digit hero level.',
    },
  ],
  startNodeId: 'node-s10-depot-briefing',
  authoredBy: 'builtin',
  createdAt: '2026-04-15T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
