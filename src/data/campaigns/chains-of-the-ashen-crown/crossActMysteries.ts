import type { OptionalPuzzle, PuzzleMechanic, WorldFlagMetadata } from '../../../types/pf2e';
import {
  cipherSolved,
  triangulationSolved,
} from '../../../lib/optionalPuzzleMechanics';
import { heatTierForValue } from './subsystems';
import type { ChainsApState, ChainsMysteryId, InfernalLoopholeId } from './types';

/**
 * Campaign-spanning multi-act mysteries & interactive puzzles across Acts I–VII
 * of Chains of the Ashen Crown, each carrying real Safehouse Heat, Cover Identity,
 * Infernal Loophole, and devil-boss mechanical stakes and payoffs.
 */

export interface ChainsMysterySpec {
  readonly id: ChainsMysteryId;
  readonly actSpan: string;
  readonly title: string;
  readonly prompt: string;
  readonly puzzle: OptionalPuzzle;
  readonly rewardSummary: string;
  readonly stakeSummary: string;
}

export const CHAINS_RED_WAX_CIPHER_PUZZLE: OptionalPuzzle = {
  id: 'puz-chains-red-wax-cipher',
  title: 'The Red-Wax Probate Ledger Cipher',
  subtitle: 'Acts I–II Mystery · Stolen Customs Manifest',
  prompt:
    'Stamped across the margin of the stolen Westcrown customs ledger is a three-step Thrune shift cipher naming the secret provincial charter Magistrate Vex is enforcing: "DVKHQ FURZQ". Crack the charter’s true name before the midnight vault cross-examination!',
  mechanic: {
    kind: 'cipher',
    ciphertext: 'DVKHQ FURZQ',
    shift: 3,
  },
  clueFlags: [
    {
      flag: 'chains_red_wax_ledger_taken',
      hint: 'Pier Four Manifest: Three red wax-drip notches mark a +3 Chancellery shift (A -> D).',
    },
    {
      flag: 'chains_loophole_1_found',
      hint: 'Corvin Talos’s Margin Note: Two words describing a charred royal diadem ("A_H_N C_O_N").',
    },
  ],
  dials: [],
  bypassSkill: 'society',
  bypassDc: 18,
  maxAttempts: 3,
  failureHint: 'Shift each letter backward by 3: D->A, V->S, K->H, H->E, Q->N · F->C, U->R, R->O, Z->W, Q->N.',
  setsFlagOnSolve: 'chains_mystery_red_wax_decoded',
  lootReward: {
    name: 'Verified Unwitnessed Probate Rider (Loophole I · 80 gp)',
    gpValue: 80,
    description:
      'Grants Loophole I, drops Safehouse Heat by -1, strips Magistrate Vex’s opening buff (Frightened 1 & Off-Guard), and makes his Enforcer desert in Session 4!',
  },
  solveNarration:
    'ASHEN CROWN! Decoding the customs margin exposes Cassian Vex’s forged probate witnesses—securing Loophole I, cutting Safehouse Heat (-1), and turning his hired Enforcer against him in Session 4!',
  failNarration:
    'A red-wax tracer glyph flares inside the ledger spine—spiking Safehouse Heat (+1) and marking Cover Identities Suspected!',
};

export const CHAINS_VELVET_GRID_PUZZLE: OptionalPuzzle = {
  id: 'puz-chains-velvet-grid',
  title: 'Velvet Alley Drop-Site Triangulation',
  subtitle: 'Acts I–III Mystery · Nidal Courier & Hellknight Relay Network',
  prompt:
    'Three stolen Westcrown watch-tower signal bearings converge on the Nidal shadow-brokers’ hidden relay vault on a 5×5 district map (columns 0–4, rows 0–4). Pinpoint the exact intersection square where all three sightlines meet!',
  mechanic: {
    kind: 'triangulation',
    size: 5,
    bearings: [
      {
        name: 'Opera Dome',
        x: 0,
        y: 1,
        dx: 1,
        dy: 0,
        flag: 'chains_red_wax_ledger_taken',
        direction: 'East',
      },
      {
        name: 'Customs Belfry',
        x: 3,
        y: 4,
        dx: 0,
        dy: -1,
        flag: 'chains_loophole_1_found',
        direction: 'North',
      },
      {
        name: 'Canal Spire',
        x: 1,
        y: 3,
        dx: 1,
        dy: -1,
        flag: 'chains_judge_protected',
        direction: 'North-East',
      },
    ],
  },
  clueFlags: [
    {
      flag: 'chains_judge_protected',
      hint: 'Sympathetic Judge’s Sketch: The relay vault lies on row 1, due east of the Opera Dome.',
    },
    {
      flag: 'chains_mystery_red_wax_decoded',
      hint: 'Daria Ironquill’s Watch-Map: Trace north from Customs Belfry (col 3) until it crosses row 1.',
    },
  ],
  dials: [],
  bypassSkill: 'stealth',
  bypassDc: 21,
  maxAttempts: 3,
  failureHint: 'Find the single square at column 3, row 1 (3, 1) where East from (0,1), North from (3,4), and North-East from (1,3) meet.',
  setsFlagOnSolve: 'chains_mystery_velvet_grid_solved',
  lootReward: {
    name: 'Double-Counted Tithe Quorum Dossier (Loophole III · 240 gp)',
    gpValue: 240,
    description:
      'Secures Loophole III against Arch-Scrivener Malphas, refreshes Cover Identities to Fresh, and gains +1 Ravounel Standing.',
  },
  solveNarration:
    'SECTOR (3, 1) PINPOINTED! Your cell intercepts the Nidal shadow-courier’s ledger before curfew—securing Loophole III against Arch-Scrivener Malphas and refreshing every forged Cover Identity to Fresh!',
  failNarration:
    'An eavesdropping Zebub spots your lantern sweep—raising Safehouse Heat by +2 as Dottari squads tighten the canal checkpoints!',
};

export const CHAINS_DIS_VOIDING_SEAL_PUZZLE: OptionalPuzzle = {
  id: 'puz-chains-voiding-seal',
  title: 'The Four-Clause Legal Contradiction of Dis',
  subtitle: 'Acts I–VII Master Puzzle · Contract Chancellery of Dis',
  prompt:
    'Before the blazing bronze podium of Dis, four rotating iron jurist-dials bind the Ashen Crown Charter. Align all four clauses to the contradictions your cell uncovered across Cheliax and Hell to invoke Material Breach against Arch-Factor Baalzerek!',
  dials: [
    {
      id: 'clause-witness',
      label: 'Act I · Probate Witness Defect',
      options: ['Sealed by Vex', 'Unwitnessed Forgery', 'Crown Edict'],
      correctOption: 'Unwitnessed Forgery',
    },
    {
      id: 'clause-jurisdiction',
      label: 'Act III · Ravounel Tithe Contradiction',
      options: ['Single Maritime Levy', 'Double-Counted Quorum', 'Exempted Port'],
      correctOption: 'Double-Counted Quorum',
    },
    {
      id: 'clause-sublease',
      label: 'Act IV · Border Ley-Line Breach',
      options: ['Approved by Dis', 'Unauthorized Nidal Sub-Lease', 'Dormant Obelisk'],
      correctOption: 'Unauthorized Nidal Sub-Lease',
    },
    {
      id: 'clause-default',
      label: 'Act VI · First-Century Thrune Default',
      options: ['Paid in Full', 'Deferred Tribute', 'Material Breach Addendum'],
      correctOption: 'Material Breach Addendum',
    },
  ],
  clueFlags: [
    { flag: 'chains_loophole_1_found', hint: 'Act I Dossier: Cassian Vex relied on an Unwitnessed Forgery.' },
    { flag: 'chains_loophole_3_found', hint: 'Act III Dossier: Malphas enforced a Double-Counted Quorum.' },
    { flag: 'chains_loophole_4_found', hint: 'Act IV Dossier: House Thrune executed an Unauthorized Nidal Sub-Lease.' },
    { flag: 'chains_loophole_6_found', hint: 'Act VI Registry: House Thrune triggered the Material Breach Addendum.' },
  ],
  bypassSkill: 'society',
  bypassDc: 40,
  maxAttempts: 3,
  failureHint: 'Match each Act’s recovered loophole: Unwitnessed Forgery · Double-Counted Quorum · Unauthorized Nidal Sub-Lease · Material Breach Addendum.',
  setsFlagOnSolve: 'chains_mystery_voiding_seal_solved',
  lootReward: {
    name: 'Voided Master Charter of the Ashen Crown (Loophole VI · 2,500 gp)',
    gpValue: 2500,
    description:
      'Unlocks Loophole VI, strips Arch-Factor Baalzerek’s planar immunity/wards, and forces the Nidal-Pact Eremite witness to stand down!',
  },
  solveNarration:
    'MOTION SUSTAINED IN IRON AND ASH! All four clauses snap into fatal legal contradiction—securing Loophole VI, shattering Baalzerek’s planar immunity ward, and voiding Cheliax’s soul-lien across the Iron City of Dis!',
  failNarration:
    'Diabolic Contempt! The iron podium brands your cell with an infernal writ—spiking Safehouse Heat by +2 and burning active Cover Identities!',
};

export const CHAINS_MYSTERIES: readonly ChainsMysterySpec[] = [
  {
    id: 'chains-mystery-red-wax-cipher',
    actSpan: 'Acts I–II · Customs Pier Four -> Probate Vault',
    title: CHAINS_RED_WAX_CIPHER_PUZZLE.title,
    prompt: CHAINS_RED_WAX_CIPHER_PUZZLE.prompt,
    puzzle: CHAINS_RED_WAX_CIPHER_PUZZLE,
    rewardSummary: 'Grants Loophole I · -1 Safehouse Heat · Strips Magistrate Vex’s buff & Enforcer in Session 4',
    stakeSummary: 'Tracer glyph adds +1 Safehouse Heat and marks Cover Identities Suspected',
  },
  {
    id: 'chains-mystery-velvet-grid',
    actSpan: 'Acts I–III · Velvet Alley -> Ravounel Coast',
    title: CHAINS_VELVET_GRID_PUZZLE.title,
    prompt: CHAINS_VELVET_GRID_PUZZLE.prompt,
    puzzle: CHAINS_VELVET_GRID_PUZZLE,
    rewardSummary: 'Grants Loophole III · Refreshes Cover Identities to Fresh · +1 Ravounel Standing',
    stakeSummary: 'Zebub alert adds +2 Safehouse Heat across Westcrown checkpoints',
  },
  {
    id: 'chains-mystery-voiding-seal',
    actSpan: 'Acts I–VII Master Puzzle · Contract Chancellery of Dis',
    title: CHAINS_DIS_VOIDING_SEAL_PUZZLE.title,
    prompt: CHAINS_DIS_VOIDING_SEAL_PUZZLE.prompt,
    puzzle: CHAINS_DIS_VOIDING_SEAL_PUZZLE,
    rewardSummary: 'Grants Loophole VI · Shatters Baalzerek’s planar ward & Eremite witness · +2 Unbound Rose Standing',
    stakeSummary: 'Diabolic Contempt adds +2 Safehouse Heat and burns active Cover Identities',
  },
];

export type ChainsMysterySubmission =
  | { readonly kind: 'cipher'; readonly answer: string }
  | { readonly kind: 'triangulation'; readonly x: number; readonly y: number }
  | { readonly kind: 'dials'; readonly selections: Readonly<Record<string, string>> };

function appendUniqueLoophole(
  list: readonly InfernalLoopholeId[],
  loopholeId: InfernalLoopholeId,
): readonly InfernalLoopholeId[] {
  return list.includes(loopholeId) ? list : [...list, loopholeId];
}

export function resolveChainsMysteryAttempt(
  state: ChainsApState,
  mysteryId: ChainsMysteryId,
  submission: ChainsMysterySubmission,
): { readonly solved: boolean; readonly message: string; readonly state: ChainsApState } {
  const spec = CHAINS_MYSTERIES.find((m) => m.id === mysteryId);
  if (!spec) return { solved: false, message: 'Unknown Chains mystery.', state };
  if (state.solvedMysteryIds.includes(mysteryId)) {
    return { solved: true, message: `${spec.title} is already resolved.`, state };
  }

  let isCorrect = false;
  if (spec.puzzle.mechanic?.kind === 'cipher' && submission.kind === 'cipher') {
    isCorrect = cipherSolved(spec.puzzle.mechanic, submission.answer);
  } else if (spec.puzzle.mechanic?.kind === 'triangulation' && submission.kind === 'triangulation') {
    isCorrect = triangulationSolved(spec.puzzle.mechanic, submission.x, submission.y);
  } else if (spec.puzzle.dials.length > 0 && submission.kind === 'dials') {
    isCorrect = spec.puzzle.dials.every((dial) => submission.selections[dial.id] === dial.correctOption);
  }

  if (isCorrect) {
    let nextHeat = state.safehouseHeat;
    let nextCover = state.coverIdentityStatus;
    let nextLoopholes = state.collectedLoopholes;
    const nextFactions = { ...state.factionStandings };

    if (mysteryId === 'chains-mystery-red-wax-cipher') {
      nextHeat = Math.max(0, state.safehouseHeat - 1);
      nextLoopholes = appendUniqueLoophole(nextLoopholes, 'loophole-1-vex-witness');
    } else if (mysteryId === 'chains-mystery-velvet-grid') {
      nextCover = 'Fresh';
      nextLoopholes = appendUniqueLoophole(nextLoopholes, 'loophole-3-malphas-audit');
      nextFactions['ravounel-sympathizers'] = Math.min(5, (nextFactions['ravounel-sympathizers'] ?? 0) + 1);
    } else {
      nextLoopholes = appendUniqueLoophole(nextLoopholes, 'loophole-6-thrune-breach');
      nextFactions['unbound-rose-cell'] = Math.min(5, (nextFactions['unbound-rose-cell'] ?? 0) + 2);
    }

    return {
      solved: true,
      message: spec.puzzle.solveNarration,
      state: {
        ...state,
        safehouseHeat: nextHeat,
        heatTier: heatTierForValue(nextHeat),
        coverIdentityStatus: nextCover,
        collectedLoopholes: nextLoopholes,
        factionStandings: nextFactions,
        solvedMysteryIds: [...state.solvedMysteryIds, mysteryId],
        chronicleLog: [`Mystery Solved — ${spec.title}: ${spec.rewardSummary}`, ...state.chronicleLog].slice(0, 20),
      },
    };
  }

  const heatSpike = mysteryId === 'chains-mystery-red-wax-cipher' ? 1 : 2;
  const nextHeat = Math.min(6, state.safehouseHeat + heatSpike);
  const nextTier = heatTierForValue(nextHeat);
  const nextCover =
    mysteryId === 'chains-mystery-voiding-seal'
      ? 'Burned'
      : mysteryId === 'chains-mystery-red-wax-cipher' && state.coverIdentityStatus === 'Fresh'
        ? 'Suspected'
        : state.coverIdentityStatus;

  return {
    solved: false,
    message: spec.puzzle.failNarration ?? 'Thrune scrutiny tightens around the cell.',
    state: {
      ...state,
      safehouseHeat: nextHeat,
      heatTier: nextTier,
      compromisedSweepActive: nextHeat >= 6 ? true : state.compromisedSweepActive,
      coverIdentityStatus: nextCover,
      failedMysteryAttempts: {
        ...state.failedMysteryAttempts,
        [mysteryId]: (state.failedMysteryAttempts[mysteryId] ?? 0) + 1,
      },
      chronicleLog: [`Mystery Stake — ${spec.title}: ${spec.stakeSummary}`, ...state.chronicleLog].slice(0, 20),
    },
  };
}

export const CHAINS_MYSTERY_WORLD_FLAGS: Readonly<Record<string, WorldFlagMetadata>> = {
  chains_mystery_red_wax_decoded: {
    flag: 'chains_mystery_red_wax_decoded',
    title: 'Red-Wax Ledger Cipher Decoded (Ashen Crown)',
    category: 'intel',
    summary: 'Cracked Cassian Vex’s three-step Thrune ledger cipher, uncovering the Ashen Crown Charter and Loophole I.',
    rippleEffect: 'Strips Vex’s opening buff and makes his Enforcer desert in Session 4’s Probate Vault climax.',
  },
  chains_mystery_velvet_grid_solved: {
    flag: 'chains_mystery_velvet_grid_solved',
    title: 'Velvet Alley Relay Vault Triangulated',
    category: 'intel',
    summary: 'Pinpointed the Nidal shadow-courier relay vault at (3,1) using stolen watch-tower bearings.',
    rippleEffect: 'Secures Loophole III against Arch-Scrivener Malphas and refreshes active Cover Identities.',
  },
  chains_mystery_voiding_seal_solved: {
    flag: 'chains_mystery_voiding_seal_solved',
    title: 'Four-Clause Legal Contradiction Invoked in Dis',
    category: 'relic',
    summary: 'Aligned four Acts’ worth of infernal loopholes before Dis’s bronze podium to prove Material Breach.',
    rippleEffect: 'Shatters Arch-Factor Baalzerek’s planar ward and forces the Nidal-Pact Eremite witness to stand down.',
  },
};
