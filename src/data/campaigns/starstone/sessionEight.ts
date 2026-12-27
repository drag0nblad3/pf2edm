import {withStarstoneTiming} from './timing';
import { nodes as nodes1 } from './sessionEightNodes01';
import { nodes as nodes2 } from './sessionEightNodes02';
import {
  ForeshadowingSeed,
  SessionModule,
} from '../../../types/pf2e';

const S8_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s8-osirian-counter-sigil',
    title: 'Hidden Secret · The Osirian Sun-Obelisk Counter-Mark',
    hintText:
      'Microscopic engravings inside Commodore Kest’s Azlanti lens collar—and a forgotten First Age Bearing Casket beneath Erran’s cliffs—reveal that Alkenstar is only a relay: the true terminal spire waits along the Sphinx River in Osirion.',
    originSession: 8,
    status: 'seeded',
    triggerFlag: 's8_secret_sothis_sigil',
  },
  {
    id: 'seed-s8-alkenstar-gunworks-broker',
    title: 'Grand Gunworks Pyrite Broker Bearing',
    hintText:
      'The captured Escadar heliograph coordinates pinpoint an industrial receiver vault hidden beneath Alkenstar’s Grand Gunworks—directly tying back to Session 1’s pyrite-wax seal.',
    originSession: 8,
    status: 'seeded',
    triggerFlag: 's8_alkenstar_bearing_locked',
  },
];

export const INITIAL_SESSION_EIGHT: SessionModule = {
  id: 'session-08-escadar-signal',
  schemaVersion: 3,
  sessionNumber: 8,
  title: 'The Escadar Signal',
  subtitle: 'Act II Finale · Seawall Chase, Fortress Whodunit, Two-Day Assault & Extreme Semaphore Climax (Level 7 → 8)',
  golarionRegion: 'Escadar · Isle of Erran Harbor Fortresses',
  levelRange: { min: 7, max: 7 },
  subtierSplit: 8,
  advancementXp: 1000,
  downtimeDays: 7,
  ventureCaptain: 'Venture-Captain Ambrus Valsin',
  summary:
    'Act II culminates in Escadar! Chase a shapeshifting semaphore courier off the Wave-Chaser’s gangplank, unite Ambrus Valsin, Calisro Benarry, and Hydrographer Corin Vance to expose the Split-Astrolabe’s Kortos Director inside the Admiralty Citadel, run dark beneath Erran’s cliffs past a bribed Coral Dragon, camp overnight in a hidden sea-cave, and storm the Outer Bastion and Semaphore Crown in an Extreme 160 XP Act Finale to lock down the trail to Alkenstar.',
  continuityNotes:
    'Act II Finale Main Story (1,000 XP full level, Level 7 → Level 8). Directly pays off Session 5’s Diobel tuning prism, Session 6’s Corin Vance sloop & charts, and Session 7’s Aroden’s Arch relay protocol; launches Act III (Session 9: Gears of the Gunworks) and plants a hidden Act IV Osirion secret.',
  foreshadowingSeeds: S8_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s8-semaphore-standoff',
      defaultTargetId: 'node-s8-semaphore-climax',
      targetNodeId: 'node-s8-counter-signal-trap',
      requiresFlag: 's8_kest_flipped_informant',
      label: 'Turn Commodore Kest & Beam the Poisoned Counter-Signal to Alkenstar (160 XP)',
      xpReward: 160,
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s8-kest-flipped',
      priority: 110,
      requiresFlag: 's8_kest_flipped_informant',
      question:
        'Using the blue-iron “V.M.” trail from Absalom to turn Commodore Kest against Skyreach mole Veren Maelis saved blood and poisoned Alkenstar’s receiver in one stroke. Does your character trust a flipped enemy’s word, or watch their back twice as hard?',
      dmNote: 'Highlights the Act I–II Grand Lodge Mole payoff and tees up both Alkenstar sabotage and the Session 21 Skyreach tribunal.',
    },
    {
      id: 'rq-s8-finale-choice',
      priority: 100,
      requiresFlag: 's8_semaphore_climax_won',
      question:
        'Breaking Commodore Kest’s heliograph crown ended the Split-Astrolabe’s hold on the Starstone Isle, and your final decision sent the next move south into Alkenstar. How did your character feel closing the curtain on Act II?',
      dmNote: 'Carries your squad’s Escadar closing protocol straight into Session 9 (Gears of the Gunworks).',
    },
    {
      id: 'rq-s8-secret',
      priority: 80,
      requiresFlag: 's8_secret_sothis_sigil',
      question:
        'You caught the hidden Osirian Sun-Obelisk counter-mark buried inside Kest’s Azlanti lens—proving Alkenstar is only one stepping-stone on a continental web. Did your character share that dread right away, or keep it close?',
      dmNote: 'Rewards players who uncovered the hidden Act IV foreshadowing secret.',
    },
    {
      id: 'rq-s8-default',
      priority: 10,
      question:
        'From storm-lashed seawall locks to a moonlit dragon grotto to an Extreme duel amid angled heliograph mirrors, which moment defined Escadar for your character?',
      dmNote: 'Highlights the two-day Act II climax arc.',
    },
  ],
  startNodeId: 'node-s8-seawall-chase',
  authoredBy: 'builtin',
  createdAt: '2026-04-14T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
