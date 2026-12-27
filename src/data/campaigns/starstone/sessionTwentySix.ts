import { withStarstoneTiming } from './timing';
import { nodes as nodes1 } from './sessionTwentySixNodes01';
import { nodes as nodes2 } from './sessionTwentySixNodes02';
import type {
  ForeshadowingSeed,
  SessionModule,
} from '../../../types/pf2e';

/**
 * Act VII · Session 26 Module (GRAND CAMPAIGN FINALE)
 * Crown of the First Age (Main · Level 20 Capstone Part 2 · Extreme 160 XP Finale)
 */

const S26_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s26-chronicles-complete',
    title: 'Legend of the Open Road',
    hintText:
      'Your twenty-six-chapter Chronicle stands complete in the Grand Lodge of Absalom, sealing the fate of the First Age Echo and the Starstone relay network for all time.',
    originSession: 26,
    status: 'seeded',
    triggerFlag: 's26_first_age_echo_defeated',
  },
];

export const INITIAL_SESSION_TWENTY_SIX: SessionModule = {
  id: 'session-26-crown-of-the-first-age',
  schemaVersion: 3,
  sessionNumber: 26,
  title: 'Crown of the First Age',
  subtitle: 'Act VII Grand Campaign Finale · First Age Harmonic Nexus & Level 23 Awakened Echo (Level 20 Capstone)',
  golarionRegion: 'Absalom · The First Age Harmonic Nexus',
  levelRange: { min: 20, max: 20 },
  subtierSplit: 20,
  advancementXp: 1000,
  downtimeDays: 0,
  ventureCaptain: 'The Decemvirate',
  summary:
    'Enter the radiant heart of the First Age Harmonic Nexus at full Level 20 power! Conquer the Radiant Choir Threshold for the rare Greater Chromatic Robe, silence or brave the five-foe Singing Starlight Gallery, align the Crown of Seven Stars for the apex Beguiling Crown, shatter the Veiled Mastermind’s Inner Sanctum for the unique mythic blade Temperbrand, defeat the Level 23 Awakened First Age Echo (Danava Titan) and its four temporal and aberration attendants in an Extreme 160 XP 36×48 Colossal Grand Finale, and choose the permanent fate of Azlant’s Starstone network across Golarion!',
  continuityNotes:
    'Act VII Grand Campaign Finale (Session 26 of 26 · Level 20 Capstone). Pays off Session 18 (s18_failsafe_codex_recovered Choir skip), all three Session 22 Legendary Boon paths (Swords +2 Initiative, Scrolls Off-Guard Round 1 & construct-strip, Spells Blessed), Session 23 (s23_planar_anchors_secured), Session 25 (s25_reality_anchors_dismantled, s25_subcathedral_secured), and the Five Harmonic Echoes / Starstone Chord; culminates in one of four permanent epilogue flags (s26_crown_shattered, s26_crown_bound_society, s26_crown_starlight_released, or the secret s26_open_road_accord_ending).',
  foreshadowingSeeds: S26_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s26-crown-antechamber-explore',
      defaultTargetId: 'node-s26-starlight-gallery-fight',
      targetNodeId: 'node-s26-harmonic-concordance',
      requiresFlag: 's26_starstone_chord_mastered',
      label: 'Sound the Five-Echo Starstone Chord to Shatter Both the Choir and Mastermind’s Barrier (160 XP)',
      xpReward: 160,
    },
    {
      fromNodeId: 'node-s26-crown-antechamber-explore',
      defaultTargetId: 'node-s26-starlight-gallery-fight',
      targetNodeId: 'node-s26-mastermind-sanctum-fight',
      requiresFlag: 's26_nexus_choir_silenced',
      label: 'Silence the Starlight Organ via the Failsafe Codex or mythic harmonics, bypassing the 5-foe Choir straight to the Mastermind’s Inner Sanctum',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s26-open-road-accord',
      priority: 120,
      requiresFlag: 's26_open_road_accord_ending',
      question:
        'By uniting the Five Harmonic Echoes from across Absalom, Aroden’s Arch, Osirion, Azlant, and Axis, you unlocked the Open Road Accord—restoring the spires to their true pre-Earthfall purpose as Golarion’s shared planetary watchtower. What did carrying those clues across twenty-six sessions mean to your character?',
      dmNote: 'Secret Fourth Ending reflection for the Open Road Accord.',
    },
    {
      id: 'rq-s26-shattered',
      priority: 100,
      requiresFlag: 's26_crown_shattered',
      question:
        'You shattered the Crown of the First Age so no tyrant could ever weaponize the Starstone network again. Looking back at twenty-six sessions, what single moment proved to your character that mortals didn’t need First-Age relics to shape their own destiny?',
      dmNote: 'Finale reflection for the Shattered Crown ending.',
    },
    {
      id: 'rq-s26-bound',
      priority: 100,
      requiresFlag: 's26_crown_bound_society',
      question:
        'You entrusted the stabilized Crown to joint Pathfinder Society and Axis guardianship. What single vow does your character hope future Pathfinders remember whenever they look down into the Starstone Chasm?',
      dmNote: 'Finale reflection for the Bound Stewardship ending.',
    },
    {
      id: 'rq-s26-starlight',
      priority: 100,
      requiresFlag: 's26_crown_starlight_released',
      question:
        'You poured ten thousand years of stored First-Age starlight across Golarion to heal Earthfall’s scars. Which corner of the Inner Sea you visited across Acts I–VI did your character picture blooming back to life first?',
      dmNote: 'Finale reflection for the Released Starlight ending.',
    },
    {
      id: 'rq-s26-default',
      priority: 10,
      question:
        'You conquered a Level 23 First Age Echo beneath the Starstone and completed a 1-to-20 Pathfinder saga. What memory from Sessions 1–26 will your character tell first over a mug at the Wounded Wisp?',
      dmNote: 'Universal campaign-complete closing reflection.',
    },
  ],
  startNodeId: 'node-s26-nexus-threshold',
  authoredBy: 'builtin',
  createdAt: '2026-12-07T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
