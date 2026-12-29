import type { OptionalPuzzle, PuzzleMechanic, WorldFlagMetadata } from '../../../types/pf2e';
import {
  cipherSolved,
  melodySolved,
  pressureSolved,
} from '../../../lib/optionalPuzzleMechanics';
import { harmonyTierForScore } from './subsystems';
import type { BellsApState, BellsMysteryId } from './types';

/**
 * Campaign-spanning multi-act mysteries & interactive puzzles across Acts I-VII
 * of Bells of the Seven-Fold Seal, each carrying real mechanical Harmony, Taboo,
 * encounter, and Act VII Tor Linnorm / Bikkhasura stakes and benefits.
 */

export interface BellsMysterySpec {
  readonly id: BellsMysteryId;
  readonly actSpan: string;
  readonly title: string;
  readonly prompt: string;
  readonly puzzle: OptionalPuzzle;
  readonly mechanic: Extract<PuzzleMechanic, { kind: 'cipher' | 'pressure' | 'melody' }>;
  readonly rewardSummary: string;
  readonly stakeSummary: string;
}

export const BELLS_CLAPPER_CIPHER_PUZZLE: OptionalPuzzle = {
  id: 'puz-bells-clapper-cipher',
  title: 'The Silent Clapper Cipher',
  subtitle: 'Acts I–III Mystery · Blood-Scroll Smuggler Tally',
  prompt:
    'Stamped inside the cracked bronze bell-shavings recovered from Mist-Cedar Harbor is a three-step Blood-Scroll shift cipher naming the unseen Oni warlord behind the harbor sabotage: "NXURJDQH". Decode the name before the sea-cliff foundry casting begins!',
  mechanic: {
    kind: 'cipher',
    ciphertext: 'NXURJDQH',
    shift: 3,
  },
  clueFlags: [
    {
      flag: 'bells_tide_weir_appeased',
      hint: 'Tide-Weir Shavings: Three brass file notches mark a +3 alphabet shift (A -> D).',
    },
    {
      flag: 'bells_blood_scroll_exposed',
      hint: 'Estuary Scroll-Case: The Blood-Scroll Ink-Adept answers to a Mountain Oni warlord of iron ("K_R_G_N_").',
    },
  ],
  dials: [],
  bypassSkill: 'society',
  bypassDc: 18,
  maxAttempts: 3,
  failureHint: 'Shift every letter back by three places: N -> K, X -> U, U -> R, R -> O, J -> G, D -> A, Q -> N, H -> E.',
  setsFlagOnSolve: 'bells_mystery_clapper_decoded',
  lootReward: {
    name: 'Decoded Blood-Scroll Tally & Counter-Ofuda (90 gp)',
    gpValue: 90,
    description:
      'Breaks the black-ink compulsion on the Corrupted Port-Shrine Spearman in Session 4 and raises Spirit-Court Harmony.',
  },
  solveNarration:
    'KUROGANE! Naming the Mountain Oni warlord aloud cracks the Blood-Scroll ink-seal on Mist-Cedar’s harbor shrine—raising Spirit-Court Harmony (+1) and loosening the black-ink compulsion holding the Port-Shrine Spearman in Session 4!',
  failNarration:
    'The inverted vermilion talisman hisses with soot—straining local shrine etiquette (-1 Harmony) until purified.',
};

export const BELLS_TIDE_WEIR_PUZZLE: OptionalPuzzle = {
  id: 'puz-bells-tide-weir-balance',
  title: 'The Threefold Offering-Basin Balance',
  subtitle: 'Acts I–III Mystery · Mist-Cedar Canal & Forest of Spirits Kami Pact',
  prompt:
    'Three mossy stone offering basins beside Mist-Cedar’s canal shrine hold uneven rainwater (5 / 1 / 0) after gremlin sabotage. Balance all three basins cleanly to 2 / 2 / 2 within 4 careful pours without spilling a drop onto the cedar roots—spilling water violates local spirit etiquette!',
  mechanic: {
    kind: 'pressure',
    chambers: ['Harbor Basin', 'Weir Basin', 'Cedar Basin'],
    initial: [5, 1, 0],
    target: [2, 2, 2],
    maxMoves: 4,
  },
  clueFlags: [
    {
      flag: 'bells_kappa_patron_won',
      hint: 'Moss-Bowl Kappa Tip: Pour once from Harbor to Weir (4/2/0) and twice from Harbor to Cedar (2/2/2).',
    },
    {
      flag: 'bells_mystery_clapper_decoded',
      hint: 'Shrine-Keeper Hana: Three equal measures honor Sea, River, and Forest equally.',
    },
  ],
  dials: [],
  bypassSkill: 'nature',
  bypassDc: 20,
  maxAttempts: 3,
  failureHint: 'Move 1 measure from Harbor Basin to Weir Basin, then 2 measures from Harbor Basin to Cedar Basin (3 moves total).',
  setsFlagOnSolve: 'bells_mystery_weir_harmonized',
  lootReward: {
    name: 'Moss-Bowl Lacquer Sanctuary Charm (180 gp)',
    gpValue: 180,
    description:
      'Earns the Forest Kami Courts’ early favor (+2 Harmony) and rattles the Hound of the Cracked Bell at the foundry.',
  },
  solveNarration:
    'STILL WATER IN THREE BOWLS! All three basins mirror the pale eclipse moon in perfect calm—winning the River-Weir and Forest Kami’s joint blessing (+2 Spirit-Court Harmony) and steady guidance toward Act III!',
  failNarration:
    'Water splashes across the threshold cedar roots—breaking the harbor etiquette taboo (-1 Harmony, Purification Rite needed).',
};

export const BELLS_SEVENFOLD_RESONANCE_PUZZLE: OptionalPuzzle = {
  id: 'puz-bells-sevenfold-chord',
  title: 'The Six-Bell Harmonic Resonance of the Seventh Seal',
  subtitle: 'Acts I–VII Master Puzzle · Sanctum of the Sealed Calamity',
  prompt:
    'Six massive bronze ward-bells ring the eclipse sanctum—each tuned to one province of your pilgrimage across Tian Xia. Strike all six bells in ascending pilgrimage order (Cedar → River → Forest → Snow → Caldera → Tide) to sound the **True Seventh-Fold Chord** and pacify the Ash-Mountain Tor Linnorm!',
  mechanic: {
    kind: 'melody',
    notes: [
      { id: 'cedar', label: 'I · Cedar (C4)', hz: 261.6 },
      { id: 'river', label: 'II · River (D4)', hz: 293.7 },
      { id: 'forest', label: 'III · Forest (E4)', hz: 329.6 },
      { id: 'snow', label: 'IV · Snow (G4)', hz: 392.0 },
      { id: 'caldera', label: 'V · Caldera (A4)', hz: 440.0 },
      { id: 'tide', label: 'VI · Tide (C5)', hz: 523.3 },
    ],
    target: ['cedar', 'river', 'forest', 'snow', 'caldera', 'tide'],
  },
  clueFlags: [
    { flag: 'bells_seal_1_restored', hint: 'Act I Bell (Mist-Cedar): First note = Cedar (C4).' },
    { flag: 'bells_seal_2_restored', hint: 'Act II Bell (Cedar-Peak): Second note = River (D4).' },
    { flag: 'bells_seal_3_restored', hint: 'Act III Bell (Forest Bog): Third note = Forest (E4).' },
    { flag: 'bells_seal_4_restored', hint: 'Act IV Bell (Heart-Cedar): Fourth note = Snow (G4).' },
    { flag: 'bells_seal_5_restored', hint: 'Act V Bell (Chu Ye Caldera): Fifth note = Caldera (A4).' },
    { flag: 'bells_seal_6_restored', hint: 'Act VI Bell (Lord Taikai’s Keep): Sixth note = Tide (C5).' },
  ],
  dials: [],
  bypassSkill: 'religion',
  bypassDc: 40,
  maxAttempts: 3,
  failureHint: 'Sound the pentatonic ascent from Act I to Act VI: Cedar -> River -> Forest -> Snow -> Caldera -> Tide.',
  setsFlagOnSolve: 'bells_mystery_sevenfold_chord_solved',
  lootReward: {
    name: 'Imperial Shrine Tuning-Mallet of the First Shrines (2,400 gp)',
    gpValue: 2400,
    description:
      'Harmonizes all six outer bells—pacifying the Ash-Mountain Tor Linnorm and shattering the Unbound Bell-Eater’s calamity aura.',
  },
  solveNarration:
    'CEDAR — RIVER — FOREST — SNOW — CALDERA — TIDE! One unbroken pentatonic peal rolls across all of Tian Xia—lulling the Ash-Mountain Tor Linnorm back into peaceful slumber and cracking the Unbound Bell-Eater’s eclipse armor!',
  failNarration:
    'A jarring brass overtone shudders through the sanctum—straining Spirit-Court Harmony (-2) as the eclipse deepens!',
};

export const BELLS_MYSTERIES: readonly BellsMysterySpec[] = [
  {
    id: 'bells-mystery-clapper-cipher',
    actSpan: 'Acts I–III · Mist-Cedar Harbor -> Forest of Spirits',
    title: BELLS_CLAPPER_CIPHER_PUZZLE.title,
    prompt: BELLS_CLAPPER_CIPHER_PUZZLE.prompt,
    puzzle: BELLS_CLAPPER_CIPHER_PUZZLE,
    mechanic: BELLS_CLAPPER_CIPHER_PUZZLE.mechanic as Extract<PuzzleMechanic, { kind: 'cipher' }>,
    rewardSummary: '+1 Spirit-Court Harmony · +1 Mist-Cedar Standing · Frees/weakens Corrupted Spearman in Session 4',
    stakeSummary: 'Failed decoding strains local shrine etiquette (-1 Harmony)',
  },
  {
    id: 'bells-mystery-tide-weir-balance',
    actSpan: 'Acts I–III · Canal Lock -> Kami Courts',
    title: BELLS_TIDE_WEIR_PUZZLE.title,
    prompt: BELLS_TIDE_WEIR_PUZZLE.prompt,
    puzzle: BELLS_TIDE_WEIR_PUZZLE,
    mechanic: BELLS_TIDE_WEIR_PUZZLE.mechanic as Extract<PuzzleMechanic, { kind: 'pressure' }>,
    rewardSummary: '+2 Spirit-Court Harmony · +1 Forest Kami Courts Standing · Rattles Hound of the Cracked Bell',
    stakeSummary: 'Spilling basin water triggers Strained Taboo Complication (-1 Harmony, Purification needed)',
  },
  {
    id: 'bells-mystery-sevenfold-chord',
    actSpan: 'Acts I–VII Master Puzzle · Sanctum of the Seventh Seal',
    title: BELLS_SEVENFOLD_RESONANCE_PUZZLE.title,
    prompt: BELLS_SEVENFOLD_RESONANCE_PUZZLE.prompt,
    puzzle: BELLS_SEVENFOLD_RESONANCE_PUZZLE,
    mechanic: BELLS_SEVENFOLD_RESONANCE_PUZZLE.mechanic as Extract<PuzzleMechanic, { kind: 'melody' }>,
    rewardSummary: 'Pacifies Act VII Tor Linnorm · Weakens Bikkhasura Calamity Aura · +2 Imperial Dragon Standing',
    stakeSummary: 'Discordant peal drops Spirit-Court Harmony by -2 and demands Purification',
  },
];

export type BellsMysterySubmission =
  | { readonly kind: 'cipher'; readonly answer: string }
  | { readonly kind: 'pressure'; readonly values: number[]; readonly moves: number }
  | { readonly kind: 'melody'; readonly notes: string[] };

export function resolveBellsMysteryAttempt(
  state: BellsApState,
  mysteryId: BellsMysteryId,
  submission: BellsMysterySubmission,
): { readonly solved: boolean; readonly message: string; readonly state: BellsApState } {
  const spec = BELLS_MYSTERIES.find((m) => m.id === mysteryId);
  if (!spec) return { solved: false, message: 'Unknown Bells mystery.', state };
  if (state.solvedMysteryIds.includes(mysteryId)) {
    return { solved: true, message: `${spec.title} is already resolved.`, state };
  }

  let isCorrect = false;
  if (spec.mechanic.kind === 'cipher' && submission.kind === 'cipher') {
    isCorrect = cipherSolved(spec.mechanic, submission.answer);
  } else if (spec.mechanic.kind === 'pressure' && submission.kind === 'pressure') {
    isCorrect = pressureSolved(spec.mechanic, submission.values, submission.moves);
  } else if (spec.mechanic.kind === 'melody' && submission.kind === 'melody') {
    isCorrect = melodySolved(spec.mechanic, submission.notes);
  }

  if (isCorrect) {
    const harmonyGain = mysteryId === 'bells-mystery-clapper-cipher' ? 1 : 2;
    const nextScore = Math.min(6, state.harmonyScore + harmonyGain);
    const nextTier = harmonyTierForScore(nextScore);
    const nextFactions = { ...state.factionStandings };
    if (mysteryId === 'bells-mystery-clapper-cipher') {
      nextFactions['mist-cedar-shrines'] = Math.min(5, (nextFactions['mist-cedar-shrines'] ?? 0) + 1);
    } else if (mysteryId === 'bells-mystery-tide-weir-balance') {
      nextFactions['forest-kami-courts'] = Math.min(5, (nextFactions['forest-kami-courts'] ?? 0) + 1);
    } else {
      nextFactions['imperial-dragons'] = Math.min(5, (nextFactions['imperial-dragons'] ?? 0) + 2);
    }
    return {
      solved: true,
      message: spec.puzzle.solveNarration,
      state: {
        ...state,
        harmonyScore: nextScore,
        spiritHarmony: nextTier,
        purificationRequired: nextTier === 'Strained' ? state.purificationRequired : false,
        factionStandings: nextFactions,
        solvedMysteryIds: [...state.solvedMysteryIds, mysteryId],
        chronicleLog: [`Mystery Solved — ${spec.title}: ${spec.rewardSummary}`, ...state.chronicleLog].slice(0, 20),
      },
    };
  }

  const penalty = mysteryId === 'bells-mystery-sevenfold-chord' ? 2 : 1;
  const nextScore = Math.max(-2, state.harmonyScore - penalty);
  const nextTier = harmonyTierForScore(nextScore);
  const needsPurify =
    mysteryId !== 'bells-mystery-clapper-cipher' || nextTier === 'Strained';
  return {
    solved: false,
    message: spec.puzzle.failNarration ?? 'The shrine spirits recoil from the discord.',
    state: {
      ...state,
      harmonyScore: nextScore,
      spiritHarmony: nextTier,
      purificationRequired: needsPurify || state.purificationRequired,
      failedMysteryAttempts: {
        ...state.failedMysteryAttempts,
        [mysteryId]: (state.failedMysteryAttempts[mysteryId] ?? 0) + 1,
      },
      chronicleLog: [`Mystery Stake — ${spec.title}: ${spec.stakeSummary}`, ...state.chronicleLog].slice(0, 20),
    },
  };
}

export const BELLS_MYSTERY_WORLD_FLAGS: Readonly<Record<string, WorldFlagMetadata>> = {
  bells_mystery_clapper_decoded: {
    flag: 'bells_mystery_clapper_decoded',
    title: 'Silent Clapper Cipher Decoded (Kurogane)',
    category: 'intel',
    summary: 'Decoded the Blood-Scroll shift cipher on Mist-Cedar’s bronze bell-shards, unmasking Oni General Kurogane.',
    rippleEffect: 'Weakens the Blood-Scroll compulsion on the Corrupted Port-Shrine Spearman in Session 4.',
  },
  bells_mystery_weir_harmonized: {
    flag: 'bells_mystery_weir_harmonized',
    title: 'Threefold Offering-Basin Harmonized',
    category: 'relic',
    summary: 'Balanced Mist-Cedar’s three stone offering basins to 2/2/2 without violating river etiquette.',
    rippleEffect: 'Grants Forest Kami favor and rattles the Hound of the Cracked Bell at the foundry climax.',
  },
  bells_mystery_sevenfold_chord_solved: {
    flag: 'bells_mystery_sevenfold_chord_solved',
    title: 'Six-Bell Harmonic Resonance Sounded',
    category: 'relic',
    summary: 'Rung all six provincial Ward-Bells in true pentatonic ascent inside the Sanctum of the Seventh Seal.',
    rippleEffect: 'Pacifies the Ash-Mountain Tor Linnorm and cracks the Unbound Bell-Eater’s calamity aura.',
  },
};
