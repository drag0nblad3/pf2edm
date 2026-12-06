import {withStarstoneTiming} from './timing';
import { nodes as nodes1 } from './sessionFourNodes01';
import { nodes as nodes2 } from './sessionFourNodes02';
import { nodes as nodes3 } from './sessionFourNodes03';
import {
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../../../types/pf2e';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import grandLodgeHero from '../../../assets/images/grand_lodge_hero_1796053625333.jpg';
import chaseAlleyArt from '../../../assets/images/absalom_alley_chase_1796053626831.jpg';
import mapCairnlandsTowerSeven from '../../../assets/images/map_cairnlands_tower_seven_1796066072152.jpg';
import mapAbsalomDistrictsHub from '../../../assets/images/map_absalom_districts_hub_1796066073036.jpg';

import { WOLF_GULLY_ENCOUNTER, RAIDER_CAMP_ENCOUNTER, CARAVAN_AMBUSH_ENCOUNTER, WATCHFORT_BREACH_ENCOUNTER, STAKE_CLIMAX_ENCOUNTER } from './sessionFourEncounters';

const cairnlandsWatchroadMap = FUTURE_SESSION_BATTLEMAPS.cairnlandsWatchroadMap;
const cairnlandsWolfGullyMap = FUTURE_SESSION_BATTLEMAPS.cairnlandsWolfGullyMap;
const cairnlandsWagonCampMap = FUTURE_SESSION_BATTLEMAPS.cairnlandsWagonCampMap;

const SESSION_FOUR_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s4-outer-ring',
    title: 'The Outer Cairnlands Harmonic Ring',
    hintText:
      'The watch-fort’s brass survey stake isn’t alone—its etched azimuth lines connect six other buried stakes circling Absalom like a giant compass.',
    originSession: 4,
    status: 'seeded',
    triggerFlag: 's4_ring_mapped',
  },
  {
    id: 'seed-s4-diobel-prism',
    title: 'The Gilded Barnacle’s Tuning Prism',
    hintText:
      'Field orders recovered from the Split-Astrolabe surveyor confirm the brass stakes are useless without an Azlanti tuning prism currently sailing out of Diobel.',
    originSession: 4,
    status: 'seeded',
    triggerFlag: 's4_diobel_manifest_confirmed',
  },
  {
    id: 'seed-s4-dalen-oath',
    title: 'Horizon Hunters Trail-Oath',
    hintText:
      'Scout Dalen Korr swears his cairn-scouts to keep watch over the northern roads so your squad can sail west to Diobel with Calisro Benarry.',
    originSession: 4,
    status: 'seeded',
    triggerFlag: 's4_dalen_loyal',
  },
];

export const INITIAL_SESSION_FOUR: SessionModule = {
  id: 'session-04-wolves-of-the-cairnlands',
  schemaVersion: 11,
  sessionNumber: 4,
  advancementXp: 1000,
  downtimeDays: 12,
  alternateRoutes: [{"fromNodeId":"node-s4-watchfort-approach","defaultTargetId":"node-s4-watchfort-breach","targetNodeId":"node-s4-pre-climax-camp","requiresFlag":"s4_bastion_bypassed","label":"Slip past the bastion and bivouac before the dawn assault"},{"fromNodeId":"node-s4-caravan-rescue","defaultTargetId":"node-s4-caravan-ambush","targetNodeId":"node-s4-watchfort-approach","requiresFlag":"s4_caravan_evacuated","label":"Escort the survivors to Dalen and advance to the fort"},{"fromNodeId":"node-s4-wolf-approach","defaultTargetId":"node-s4-wolf-gully","targetNodeId":"node-s4-cairn-hub","requiresFlag":"s4_wolf_pack_avoided","label":"Leave the displaced pack unharmed and reach the patrol area"}],
  title: 'Wolves of the Cairnlands',
  subtitle: 'Act I Finale · Field Commission · Level 4 → Level 5',
  golarionRegion: 'The Cairnlands · Northern Watch-Road',
  levelRange: { min: 4, max: 4 },
  ventureCaptain: 'Scout Dalen Korr',
  summary:
    'A Horizon Hunters wilderness commission closing Act I: ride north onto the Bonekeep Watch-Road with Scout Dalen Korr to stop corrupted clockwork siege-hounds and Cairnlands raiders stalking pilgrim caravans—and uncover the glowing First Age brass survey stakes ringing Absalom.',
  continuityNotes:
    'Carries forward choices from Sessions 1–3, including Dalen Korr’s standing, the Alkenstar Ledger’s Cairnlands coordinates, and Overseer Vexen’s fate. Completes Act I and advances the party cleanly to Level 5 for Act II: Shadows Over Diobel.',
  foreshadowingSeeds: SESSION_FOUR_SEEDS,
  reflectionQuestions: [
    {
      id: 'ref-s4-stake-preserved',
      requiresFlag: 's4_stake_preserved',
      question:
        'You chose to extract the First Age brass survey stake intact for the Grand Archive rather than shattering it. Does your character trust the Society to keep something this potent safe?',
      priority: 10,
    },
    {
      id: 'ref-s4-stake-shattered',
      requiresFlag: 's4_stake_shattered',
      question:
        'You broke the Watch-Fort’s brass survey stake on the spot so the Split-Astrolabe cabal could never retune it. What did your character feel when its golden hum died across the hills?',
      priority: 10,
    },
    {
      id: 'ref-s4-default',
      question:
        'With Act I ending and the trail pointing west across the Isle of Kortos toward Diobel, how has your character changed since their first day as a Pathfinder initiate?',
      priority: 1,
    },
  ],
  startNodeId: 'node-s4-horizon-prep',
  authoredBy: 'builtin',
  createdAt: '2026-04-20T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
    ...nodes3,
  }),
};
