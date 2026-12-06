import {withStarstoneTiming} from './timing';
import { nodes as nodes1 } from './sessionThreeNodes01';
import { nodes as nodes2 } from './sessionThreeNodes02';
import { nodes as nodes3 } from './sessionThreeNodes03';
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
import mapGrandLodgeCourtyard from '../../../assets/images/map_grand_lodge_courtyard_1796066068002.jpg';
import mapAbsalomDistrictsHub from '../../../assets/images/map_absalom_districts_hub_1796066073036.jpg';

import { BONDED_YARD_ENCOUNTER, FOUNDRY_RAID_ENCOUNTER, PIER_AMBUSH_ENCOUNTER, WAREHOUSE_BREACH_ENCOUNTER, VAULT_CLIMAX_ENCOUNTER } from './sessionThreeEncounters';

const puddlesTransferMap = FUTURE_SESSION_BATTLEMAPS.puddlesTransferMap;
const puddlesBondedYardMap = FUTURE_SESSION_BATTLEMAPS.puddlesBondedYardMap;
const tavernCommonroomMap = FUTURE_SESSION_BATTLEMAPS.tavernCommonroomMap;

const SESSION_THREE_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s3-diobel-brig',
    title: 'The Salvage Brig "Gilded Barnacle" in Diobel',
    hintText:
      'Vexen’s shipping ledger logs a coastal salvage vessel operating out of Diobel’s oyster docks, hauling a cracked Azlanti tuning prism.',
    originSession: 3,
    status: 'seeded',
    triggerFlag: 's3_diobel_ship_named',
  },
  {
    id: 'seed-s3-cairnlands-stakes',
    title: 'Northern Watch-Road Brass Survey Crates',
    hintText:
      'Half a dozen brass survey stakes stamped with split-astrolabe marks were dispatched north into the Cairnlands two days ago.',
    originSession: 3,
    status: 'seeded',
    triggerFlag: 's3_cairnlands_stakes_spotted',
  },
  {
    id: 'seed-s3-alkenstar-broker',
    title: 'Alkenstar Foundry Line of Credit',
    hintText:
      'The pyrite-sealed bullion bars trace back to an unnamed split-astrolabe broker operating inside Alkenstar’s Gunworks.',
    originSession: 3,
    status: 'seeded',
    triggerFlag: 's3_alkenstar_broker_traced',
  },
];

export const INITIAL_SESSION_THREE: SessionModule = {
  id: 'session-03-alkenstar-ledger',
  schemaVersion: 11,
  sessionNumber: 3,
  advancementXp: 1000,
  downtimeDays: 3,
  alternateRoutes: [{"fromNodeId":"node-s3-transfer-approach","defaultTargetId":"node-s3-warehouse-breach","targetNodeId":"node-s3-vault-climax","requiresFlag":"s3_warehouse_bypassed","label":"Proceed to Vexen through the secured service route"}],
  title: 'The Alkenstar Ledger',
  subtitle: 'Timed Infiltration Heist · Absalom’s Puddles & Clockwork Quarter',
  golarionRegion: 'Absalom · The Puddles & Clockwork Quarter',
  levelRange: { min: 3, max: 3 },
  ventureCaptain: 'Venture-Captain Ambrus Valsin',
  summary:
    'Follow Factor Korvyn’s pyrite-wax seals and Vaelen’s astrolabe charts into Absalom’s Clockwork Quarter and flooded Puddles district to raid Aspis Transfer House Four before Overseer Vexen burns the Alkenstar ledger.',
  continuityNotes:
    'Pays off Session 1 (Factor Korvyn’s fate & pyrite wax analysis) and Session 2 (House Vaelen debt-bonds, Vigilant Seal wards, and Milo Fenwick’s informants). Unlocks both the Cairnlands brass survey stake lead (Session 4) and the Diobel salvage trail (Session 5).',
  foreshadowingSeeds: SESSION_THREE_SEEDS,
  reflectionQuestions: [
    {
      id: 'ref-s3-vexen-captured',
      requiresFlag: 's3_vexen_captured',
      priority: 10,
      question:
        'Split-Astrolabe Overseer Vexen laughed even in manacles, swearing the Society has only seen the outer rim of the network. What did your character read behind that bravado?',
    },
    {
      id: 'ref-s3-ledger-saved',
      requiresFlag: 's3_ledger_intact',
      priority: 8,
      question:
        'With the Alkenstar Ledger resting intact on Valsin’s desk, the conspiracy clearly stretches beyond Absalom’s walls to Diobel and the Mana Wastes. How does your character feel about leaving the city soon?',
    },
    {
      id: 'ref-s3-default',
      priority: 1,
      question:
        'After wading through the rain-soaked Puddles and breaking Transfer House Four, what detail from the Aspis operation still bothers your character most?',
    },
  ],
  startNodeId: 'node-s3-evidence-room',
  authoredBy: 'builtin',
  createdAt: '2026-12-03T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
    ...nodes3,
  }),
};
