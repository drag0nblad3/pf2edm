/**
 * Beyond the Frontier — Campaign-Long Mysteries & Interactive Relays Engine.
 *
 * Three cross-territory mysteries spanning Goldenfields -> Blackwater -> Old Empire -> Shattered Wastes.
 * Each mystery uses real interactive puzzle mechanics (`cipher`, `pressure`, `triangulation`)
 * and carries genuine mechanical stakes (threat clock spikes & resource loss on miscalibration)
 * and permanent Frontier benefits (Fort combat buffs, threat suppression, resource windfalls, epilogue boosts).
 */
import type { PuzzleMechanic } from '../../types/pf2e';
import {
  cipherSolved,
  pressureSolved,
  triangulationSolved,
} from '../optionalPuzzleMechanics';
import type { FrontierCampaignState } from './frontierPlayableRuntime';

export type FrontierMysteryId =
  | 'frontier-mystery-jistkan-cipher'
  | 'frontier-mystery-blackwater-sluice'
  | 'frontier-mystery-hollow-star-triangulation';

export interface FrontierMysterySpec {
  readonly id: FrontierMysteryId;
  readonly title: string;
  readonly subtitle: string;
  readonly arcStage: string;
  readonly territories: readonly string[];
  readonly prompt: string;
  readonly mechanic: Extract<PuzzleMechanic, { kind: 'cipher' | 'pressure' | 'triangulation' }>;
  readonly clueSites: readonly { readonly siteId: string; readonly hint: string }[];
  readonly rewardSummary: string;
  readonly stakeSummary: string;
  readonly solveNarration: string;
  readonly failNarration: string;
}

export const FRONTIER_MYSTERIES: readonly FrontierMysterySpec[] = [
  {
    id: 'frontier-mystery-jistkan-cipher',
    title: 'The Jistkan Relay Cipher',
    subtitle: 'Act I–III Frontier Mystery · Goldenfields → Ironridge → Old Empire',
    arcStage: 'Stage 1 · Survey Relay Signal',
    territories: ['Goldenfields', 'Ironridge', 'Old Empire'],
    prompt:
      'Brass repeater drums unearthed beside Wayfarer’s northern road click out a 3-letter shifted imperial dispatch: "UHJHQW UHODB". Decode the cipher to expose the Brass Regent’s supply timetable—miscalibrating the drum transmits a live homing pulse straight back to the Regent’s scouts!',
    mechanic: {
      kind: 'cipher',
      ciphertext: 'UHJHQW UHODB',
      shift: 3,
    },
    clueSites: [
      {
        siteId: 'fort-wayfarer',
        hint: 'Wayfarer Watchtower Log: Jistkan surveyor drums always shift alphabet rings forward by +3 (A -> D).',
      },
      {
        siteId: 'millbrook-crossing',
        hint: 'Millbrook Salvage Ledger: The first decoded word names the Old Empire’s masked commander ("REGENT").',
      },
      {
        siteId: 'ironridge-quarry',
        hint: 'Ironridge Quarry Plate: The second word names the automated signal tower ("RELAY").',
      },
    ],
    rewardSummary:
      '-1 Brass Regent & -1 Ironridge Below clocks · +4 Materials & +3 Treasury · Permanent +2 Expedition Temp HP',
    stakeSummary: 'Wrong transmission spikes Brass Regent Threat Clock +1',
    solveNarration:
      'REGENT RELAY! Wayfarer’s surveyors tap straight into the Old Empire’s clockwork timetable—ambushing a supply convoy (+4 Materials, +3 Treasury), rolling back Brass Regent and Ironridge clocks, and plating charter gear (+2 Expedition Temp HP)!',
    failNarration:
      'A shrill brass feedback screech leaps across the ridge—alerting the Brass Regent’s forward outriders (+1 Brass Regent Threat Clock)!',
  },
  {
    id: 'frontier-mystery-blackwater-sluice',
    title: 'The Sunken Crown-Sluice of Blackwater',
    subtitle: 'Act II–IV Frontier Mystery · Greenveil → Southern Reach → Blackwater',
    arcStage: 'Stage 2 · Hydraulic Weir Balancing',
    territories: ['Greenveil', 'Southern Reach', 'Blackwater'],
    prompt:
      'Three corroded lock-chambers beneath the Blackwater weir (currently 5 / 0 / 1) siphon drowned river-tribute straight into the Drowned Court’s ritual basin. Equalize all three flood-chambers to 2 / 2 / 2 within 4 valve transfers to sever their flood-tether—flooding the wrong lock spoils Wayfarer’s river stores!',
    mechanic: {
      kind: 'pressure',
      chambers: ['North Spillway', 'Crown Lock', 'South Cistern'],
      initial: [5, 0, 1],
      target: [2, 2, 2],
      maxMoves: 4,
    },
    clueSites: [
      {
        siteId: 'fort-wayfarer',
        hint: 'River Wharf Gauge: Total volume is 6 units across 3 locks; stable equilibrium holds exactly 2 units in every basin.',
      },
      {
        siteId: 'blackwater-crossing',
        hint: 'Weir Blueprint: Transfer twice from North Spillway to Crown Lock, and once from North Spillway to South Cistern.',
      },
    ],
    rewardSummary:
      '-2 Drowned Court Threat Clock · +5 Provisions · Permanent +3 Fort Siege Temp HP',
    stakeSummary: 'Flood miscalibration costs -2 Provisions and spikes Drowned Court Threat Clock +1',
    solveNarration:
      'CLEAN BALANCE! All three weir-gates lock level at 2-2-2, draining the Drowned Court’s submerged staging shoals (-2 Drowned Court Clock), opening rich dry fisheries (+5 Provisions), and reinforcing Wayfarer’s river-moat (+3 Siege Temp HP)!',
    failNarration:
      'Muddy backwash surges over the embankment—ruining stacked wharf rations (-2 Provisions) and waking Drowned Court raiders (+1 Threat Clock)!',
  },
  {
    id: 'frontier-mystery-hollow-star-triangulation',
    title: 'The Hollow Star Astral Triangulation',
    subtitle: 'Act IV–V Campaign Climax Mystery · Frostspine → Old Empire → Shattered Wastes',
    arcStage: 'Stage 3 · Astral Anchor Intersection',
    territories: ['Frostspine', 'Old Empire', 'Shattered Wastes'],
    prompt:
      'Three weathered star-stones across the Ashwater Marches project converging ley-bearings toward the hidden anchor feeding the Hollow Star’s rift. Plot the exact 5×5 survey intersection to lock Wayfarer’s Astral Counter-Ward—a false ping draws rift static straight onto your stockpiles!',
    mechanic: {
      kind: 'triangulation',
      size: 5,
      bearings: [
        {
          name: 'Goldenfields Survey Pillar',
          x: 0,
          y: 3,
          dx: 1,
          dy: 0,
          flag: 'frontier-mystery-jistkan-cipher',
          direction: 'East',
        },
        {
          name: 'Frostspine Observatory Cairn',
          x: 2,
          y: 0,
          dx: 0,
          dy: 1,
          flag: 'frontier-mystery-blackwater-sluice',
          direction: 'South',
        },
        {
          name: 'Old Empire Brass Sundial',
          x: 4,
          y: 1,
          dx: -1,
          dy: 1,
          flag: 'fort-wayfarer',
          direction: 'Southwest',
        },
      ],
    },
    clueSites: [
      {
        siteId: 'fort-wayfarer',
        hint: 'Old Empire Sundial Bearing: Southwest from (4, 1) -> passes through (3, 2) and (2, 3).',
      },
      {
        siteId: 'frontier-mystery-jistkan-cipher',
        hint: 'Decoded Jistkan Bearing: Due East from (0, 3) along row 3.',
      },
      {
        siteId: 'frontier-mystery-blackwater-sluice',
        hint: 'Blackwater Astral Lens: Due South from (2, 0) down column 2.',
      },
    ],
    rewardSummary:
      '-2 Hollow Star Threat Clock · +1 Weekly Order · Permanent +1 Initiative, +3 Expedition Temp HP & +15% Epilogue Progress',
    stakeSummary: 'Misaligned astral ping spikes Hollow Star Threat Clock +1 and burns -2 Materials',
    solveNarration:
      'LOCKED ON (2, 3)! A golden survey triangulation beam shoots from Fort Wayfarer’s signal ring straight into the Shattered Wastes—collapsing the Hollow Star’s forward rift (-2 Clock), rallying an extra specialist order (+1 Order), and empowering the charter’s final defense!',
    failNarration:
      'Violet static rebounds across the star-stones—cracking survey lenses (-2 Materials) and widening the Hollow Star’s focus (+1 Hollow Star Threat Clock)!',
  },
];

export type FrontierMysterySubmission =
  | { readonly kind: 'cipher'; readonly answer: string }
  | { readonly kind: 'pressure'; readonly values: number[]; readonly moves: number }
  | { readonly kind: 'triangulation'; readonly x: number; readonly y: number };

export function getFrontierMysteryById(id: FrontierMysteryId): FrontierMysterySpec {
  const found = FRONTIER_MYSTERIES.find((m) => m.id === id);
  if (!found) throw new Error(`Unknown frontier mystery: ${id}`);
  return found;
}

export function getFrontierMysteryBuffs(state: FrontierCampaignState): {
  readonly perceptionBonus: number;
  readonly expeditionTempHp: number;
  readonly siegeBonusTempHp: number;
  readonly epilogueBonusPct: number;
  readonly labels: readonly string[];
} {
  const solved = new Set(state.solvedMysteryIds ?? []);
  const perceptionBonus = solved.has('frontier-mystery-hollow-star-triangulation') ? 1 : 0;
  const expeditionTempHp =
    (solved.has('frontier-mystery-jistkan-cipher') ? 2 : 0) +
    (solved.has('frontier-mystery-hollow-star-triangulation') ? 3 : 0);
  const siegeBonusTempHp = solved.has('frontier-mystery-blackwater-sluice') ? 3 : 0;
  const epilogueBonusPct = solved.has('frontier-mystery-hollow-star-triangulation') ? 15 : 0;
  const labels: string[] = [];
  if (solved.has('frontier-mystery-jistkan-cipher')) labels.push('+2 Temp HP (Jistkan Relay Intel)');
  if (solved.has('frontier-mystery-blackwater-sluice')) labels.push('+3 Siege Temp HP (Crown-Sluice Moat)');
  if (solved.has('frontier-mystery-hollow-star-triangulation')) {
    labels.push('+1 Initiative & +3 Temp HP (Astral Counter-Ward)');
  }
  return { perceptionBonus, expeditionTempHp, siegeBonusTempHp, epilogueBonusPct, labels };
}

function clampClock(val: number): number {
  return Math.max(0, Math.min(6, val));
}

export function resolveFrontierMysteryAttempt(
  state: FrontierCampaignState,
  mysteryId: FrontierMysteryId,
  submission: FrontierMysterySubmission,
): { readonly solved: boolean; readonly message: string; readonly state: FrontierCampaignState } {
  const spec = getFrontierMysteryById(mysteryId);
  const alreadySolved = state.solvedMysteryIds ?? [];
  if (alreadySolved.includes(mysteryId)) {
    return { solved: true, message: `${spec.title} is already resolved.`, state };
  }

  let isCorrect = false;
  if (spec.mechanic.kind === 'cipher' && submission.kind === 'cipher') {
    isCorrect = cipherSolved(spec.mechanic, submission.answer);
  } else if (spec.mechanic.kind === 'pressure' && submission.kind === 'pressure') {
    isCorrect = pressureSolved(spec.mechanic, submission.values, submission.moves);
  } else if (spec.mechanic.kind === 'triangulation' && submission.kind === 'triangulation') {
    isCorrect = triangulationSolved(spec.mechanic, submission.x, submission.y);
  }

  const nextClocks = { ...state.threatClocks };
  const nextResources = { ...state.resources };
  let nextOrders = state.weeklyOrdersRemaining;
  const nextFailed = { ...(state.failedMysteryAttempts ?? {}) };

  if (isCorrect) {
    if (mysteryId === 'frontier-mystery-jistkan-cipher') {
      if ('brass-regent' in nextClocks) nextClocks['brass-regent'] = clampClock(nextClocks['brass-regent'] - 1);
      if ('ironridge-below' in nextClocks) nextClocks['ironridge-below'] = clampClock(nextClocks['ironridge-below'] - 1);
      nextResources.materials += 4;
      nextResources.treasury += 3;
    } else if (mysteryId === 'frontier-mystery-blackwater-sluice') {
      if ('drowned-court' in nextClocks) nextClocks['drowned-court'] = clampClock(nextClocks['drowned-court'] - 2);
      nextResources.provisions += 5;
    } else if (mysteryId === 'frontier-mystery-hollow-star-triangulation') {
      if ('hollow-star' in nextClocks) nextClocks['hollow-star'] = clampClock(nextClocks['hollow-star'] - 2);
      nextOrders += 1;
    }

    return {
      solved: true,
      message: spec.solveNarration,
      state: {
        ...state,
        resources: nextResources,
        threatClocks: nextClocks,
        weeklyOrdersRemaining: nextOrders,
        solvedMysteryIds: [...alreadySolved, mysteryId],
        recentLog: [`Mystery Solved — ${spec.title}: ${spec.rewardSummary}`, ...state.recentLog].slice(0, 16),
        updatedAtIso: new Date().toISOString(),
      },
    };
  }

  // Real mechanical failure stake!
  nextFailed[mysteryId] = (nextFailed[mysteryId] ?? 0) + 1;
  if (mysteryId === 'frontier-mystery-jistkan-cipher') {
    if ('brass-regent' in nextClocks) nextClocks['brass-regent'] = clampClock(nextClocks['brass-regent'] + 1);
  } else if (mysteryId === 'frontier-mystery-blackwater-sluice') {
    if ('drowned-court' in nextClocks) nextClocks['drowned-court'] = clampClock(nextClocks['drowned-court'] + 1);
    nextResources.provisions = Math.max(0, nextResources.provisions - 2);
  } else if (mysteryId === 'frontier-mystery-hollow-star-triangulation') {
    if ('hollow-star' in nextClocks) nextClocks['hollow-star'] = clampClock(nextClocks['hollow-star'] + 1);
    nextResources.materials = Math.max(0, nextResources.materials - 2);
  }

  return {
    solved: false,
    message: spec.failNarration,
    state: {
      ...state,
      resources: nextResources,
      threatClocks: nextClocks,
      failedMysteryAttempts: nextFailed,
      recentLog: [`Mystery Stake Triggered — ${spec.title}: ${spec.stakeSummary}`, ...state.recentLog].slice(0, 16),
      updatedAtIso: new Date().toISOString(),
    },
  };
}
