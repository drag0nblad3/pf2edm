import {withStarstoneTiming} from './timing';
import { nodes as nodes1 } from './sessionFiveNodes01';
import { nodes as nodes2 } from './sessionFiveNodes02';
import { nodes as nodes3 } from './sessionFiveNodes03';
import { nodes as nodes4 } from './sessionFiveNodes04';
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

import { S5_WHARF_SHAKEDOWN_ENCOUNTER, S5_CUSTOMS_LOCKUP_ENCOUNTER, S5_COVE_AMBUSH_ENCOUNTER, S5_COVE_PICKET_ENCOUNTER, S5_GILDED_BARNACLE_ENCOUNTER } from './sessionFiveEncounters';

const diobelDocksMap = FUTURE_SESSION_BATTLEMAPS.diobelDocksMap;
const diobelCoveMap = FUTURE_SESSION_BATTLEMAPS.diobelCoveMap;
const salvageBrigDeckMap = FUTURE_SESSION_BATTLEMAPS.salvageBrigDeckMap;

const S5_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s5-otari-buoy',
    title: 'The Missing Otari Survey Sloop',
    hintText: 'A battered Pathfinder distress buoy from the Fogfen Reefs washed into Diobel’s oyster-nets—Hydrographer Corin Vance is overdue off Otari.',
    originSession: 5,
    status: 'seeded',
    triggerFlag: 's5_otari_buoy_clue',
  },
  {
    id: 'seed-s5-aroden-coordinates',
    title: 'Resonance Coordinates: Aroden’s Arch',
    hintText: 'The cracked Azlanti tuning prism aboard the Gilded Barnacle hums in sympathy with a submerged beacon beneath the ruined Arch of Aroden.',
    originSession: 5,
    status: 'seeded',
    triggerFlag: 's5_aroden_arch_coords',
  },
  {
    id: 'seed-s5-escadar-relay',
    title: 'Escadar Semaphore Cipher-Slip',
    hintText: 'Varnish’s prize chest hides a salt-stained Escadar naval semaphore schedule signed with a split-astrolabe wax stamp.',
    originSession: 5,
    status: 'seeded',
    triggerFlag: 's5_escadar_cipher_found',
  },
];

export const INITIAL_SESSION_FIVE: SessionModule = {
  id: 'session-05-shadows-over-diobel',
  schemaVersion: 6,
  sessionNumber: 5,
  title: 'Shadows Over Diobel',
  subtitle: 'Act II, Chapter 1 · Maritime Intrigue, Smuggler Coves & Naval Boarding (Level 5 → 6)',
  golarionRegion: 'Diobel · Western Coast of the Isle of Kortos',
  levelRange: { min: 5, max: 5 },
  subtierSplit: 6,
  advancementXp: 1000,
  downtimeDays: 7,
  ventureCaptain: 'Venture-Captain Calisro Benarry',
  summary:
    'Leaving Absalom’s walls behind, the squad sails west with Venture-Captain Calisro Benarry to Diobel’s fog-drenched oyster-baron docks. Navigate undercover tavern bluffs, a high-stakes pearl-house salon, a midnight skiff chase across the oyster flats, and elemental smuggler coves before boarding the Aspis salvage brig "Gilded Barnacle" to seize its cracked Azlanti tuning prism.',
  continuityNotes:
    'Opens Act II: Ports of the Starstone Isle. Follows directly from the Diobel manifest recovered in Session 4, advances the squad a full level (1,000 XP, Level 5 → 6), and unlocks both Session 6 (The Cartographer’s Reef) and Session 7 (The Sunken Beacon of Aroden’s Arch).',
  foreshadowingSeeds: S5_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s5-wharf-hub',
      defaultTargetId: 'node-s5-bonded-customs',
      targetNodeId: 'node-s5-customs-walkin',
      requiresFlag: 's5_baron_writ',
      label: 'Present Lady Varn’s Oyster-Baron Seal (Bypass Lockup Fight)',
    },
    {
      fromNodeId: 'node-s5-cove-approach',
      defaultTargetId: 'node-s5-cove-picket',
      targetNodeId: 'node-s5-cove-slipped-past',
      requiresFlag: 's5_cove_bypass_ready',
      label: 'Flash the Forged Aspis Semaphore Code (Bypass Cliff Picket)',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s5-prism-custody',
      priority: 100,
      requiresFlag: 'choice:s5_prism_custody:horizon_hunters',
      question:
        'You entrusted the cracked Azlanti prism to Calisro Benarry’s Horizon Hunters to hunt the next node immediately. What risk do you accept by moving faster than the Lodge’s scholars can study it?',
      dmNote: 'Connects Session 5 custody choice to Aroden’s Arch in Session 7.',
    },
    {
      id: 'rq-s5-prism-archive',
      priority: 95,
      requiresFlag: 'choice:s5_prism_custody:grand_archive',
      question:
        'You sealed the cracked tuning prism for Grand Archive inspection before chasing the next coordinate. What answer do you most hope the scholars uncover inside its fractures?',
      dmNote: 'Rewards Grand Archive alignment heading into Session 6–7.',
    },
    {
      id: 'rq-s5-default',
      priority: 10,
      question:
        'Diobel runs on oyster-baron bargains, smuggler lamps, and sea-superstition rather than Absalom’s writs. How did your character adapt to working beyond the Grand Lodge’s walls?',
      dmNote: 'Opens Act II maritime character voice.',
    },
  ],
  startNodeId: 'node-s5-sea-arrival',
  authoredBy: 'builtin',
  createdAt: '2026-04-12T00:00:00.000Z',
  nodes: withStarstoneTiming({
    ...nodes1,
    ...nodes2,
    ...nodes3,
    ...nodes4,
  }),
};
