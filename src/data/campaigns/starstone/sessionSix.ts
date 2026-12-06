import {withStarstoneTiming} from './timing';
import { nodes as nodes1 } from './sessionSixNodes01';
import { nodes as nodes2 } from './sessionSixNodes02';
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

import { S6_FOGFEN_AMBUSH_ENCOUNTER, S6_SEA_DEVIL_CLAIM_ENCOUNTER, S6_APEX_PREDATOR_ENCOUNTER } from './sessionSixEncounters';

const fogfenMarshMap = FUTURE_SESSION_BATTLEMAPS.fogfenMarshMap;
const otariReefMap = FUTURE_SESSION_BATTLEMAPS.otariReefMap;

const S6_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s6-aroden-tide-window',
    title: 'Hydrographic Soundings: The Arch’s Slack Tide',
    hintText: 'Corin Vance’s waterproof soundings map the exact forty-minute slack-tide window beneath the Sunken Beacon of Aroden’s Arch.',
    originSession: 6,
    status: 'seeded',
    triggerFlag: 's6_hydrographic_charts_saved',
  },
  {
    id: 'seed-s6-clockwork-coral',
    title: 'Coral-Encrusted Clockwork Shard',
    hintText: 'Wedged in the Tide-Needle’s splintered keel is a bronze Azlanti gear encrusted with living coral—proof that guardians still wake inside Aroden’s Arch.',
    originSession: 6,
    status: 'seeded',
    triggerFlag: 's6_coral_gear_found',
  },
];

export const INITIAL_SESSION_SIX: SessionModule = {
  id: 'session-06-cartographers-reef',
  schemaVersion: 6,
  sessionNumber: 6,
  title: 'The Cartographer’s Reef',
  subtitle: 'Act II, Side Story · Coastal Salvage, Salt-Marsh Ecology & Reef Predators (Level 6 → 6.5)',
  golarionRegion: 'Isle of Kortos · Otari Coast & Fogfen Reefs',
  levelRange: { min: 6, max: 6 },
  subtierSplit: 7,
  advancementXp: 500,
  downtimeDays: 5,
  ventureCaptain: 'Venture-Captain Calisro Benarry',
  summary:
    'A crisp half-level maritime salvage expedition along the Fogfen salt-marshes and tide-locked sea caves off Otari. Cross eerie drift-light bogs without falling prey to will-o’-wisps and sargassum traps, use acoustic echo-mapping and rigging acrobatics to reach the wrecked Pathfinder survey sloop "Tide-Needle," win Hydrographer Corin Vance’s trust, and survive the high-tide fury of an apex brine krooth.',
  continuityNotes:
    'Act II Coastal Salvage Side Story (500 XP half-level chapter). Directly sets up Session 7 (The Sunken Beacon of Aroden’s Arch, also Level 6, providing the second 500 XP to reach Level 7) with Corin Vance’s Inner Sea hydrographic charts and a loyal Pathfinder ship crew.',
  foreshadowingSeeds: S6_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s6-fogfen-crossing',
      defaultTargetId: 'node-s6-marsh-ambush',
      targetNodeId: 'node-s6-marsh-slipped-past',
      requiresFlag: 's6_marsh_bypass',
      label: 'Follow the Safe Salt-Marsh Line Around the Drift-Lights (Bypass Bog Ambush)',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s6-charts-crew',
      priority: 100,
      requiresFlag: 's6_hydrographic_charts_saved',
      question:
        'You pulled Hydrographer Corin Vance and his charts out of a flooding sea cave before the spring tide closed it. What part of that wild coastline left the sharpest impression on your character?',
      dmNote: 'Builds emotional connection to Corin Vance’s crew before Session 7.',
    },
    {
      id: 'rq-s6-default',
      priority: 10,
      question:
        'Out beyond the ports of Kortos, there were no Aspis plots—only reefs, tides, sea-devils, and apex predators. How does your character feel facing nature’s raw edge compared to urban conspiracies?',
      dmNote: 'Contrasts Session 6’s wilderness tone against Sessions 1–5.',
    },
  ],
  startNodeId: 'node-s6-distress-buoy',
  authoredBy: 'builtin',
  createdAt: '2026-04-12T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
  }),
};
