/**
 * Fightin' 'Round the World — Season-Long Circuit Conspiracy ("The Syndicate of the Rigged Bell").
 *
 * Three interconnected investigative puzzles spanning Alkenstar -> Oppara/Quantium -> Grand Irorium.
 * Solving cases yields real mechanical circuit rewards (gp purses, Crowd Hype, League Integrity,
 * extra Downtime Slots, Grudge clearance, and full squad recovery), while blown accusations carry
 * genuine stakes (commission fines, Hype drops, lost Downtime, or Squad Wear).
 */
import type { PuzzleMechanic } from '../../../types/pf2e';
import { cipherSolved, melodySolved } from '../../optionalPuzzleMechanics';
import type { TournamentCareerState } from './tournamentCareerStore';

export type TournamentMysteryId =
  | 'tour-mystery-loaded-chronometer'
  | 'tour-mystery-counterfeit-sponsor'
  | 'tour-mystery-irorium-vault';

export interface TournamentMysteryDial {
  readonly id: string;
  readonly label: string;
  readonly options: readonly string[];
  readonly correctOption: string;
}

export interface TournamentMysterySpec {
  readonly id: TournamentMysteryId;
  readonly caseNumber: 1 | 2 | 3;
  readonly title: string;
  readonly circuitSpan: string;
  readonly prompt: string;
  readonly mechanic?: Extract<PuzzleMechanic, { kind: 'cipher' | 'melody' }>;
  readonly dials?: readonly TournamentMysteryDial[];
  readonly clueHints: readonly { readonly requiresMysteryId?: TournamentMysteryId; readonly hint: string }[];
  readonly rewardSummary: string;
  readonly stakeSummary: string;
  readonly solveNarration: string;
  readonly failNarration: string;
}

export const TOURNAMENT_MYSTERIES: readonly TournamentMysterySpec[] = [
  {
    id: 'tour-mystery-loaded-chronometer',
    caseNumber: 1,
    title: 'Case I · The Loaded Chronometer of Alkenstar',
    circuitSpan: 'Stops 1–3 · Alkenstar → Shackles → Katapesh',
    prompt:
      'Inside the Alkenstar Smokeside timekeeper’s booth you find a grease-smudged betting slip stamped with a 3-letter shifted syndicate code: "ULJJHG EHOO". Crack the code to expose who is shaving seconds off underdog rounds—filing a sloppy protest draws a sharp Circuit Commission fine!',
    mechanic: {
      kind: 'cipher',
      ciphertext: 'ULJJHG EHOO',
      shift: 3,
    },
    clueHints: [
      {
        hint: 'Alkenstar Paddock Tip: Every letter on the brass chronometer drum is shifted forward by +3 (A -> D).',
      },
      {
        hint: 'Dockside Bookie Rumor: The syndicate calls itself after a fixed match-ending gong ("RIGGED ____").',
      },
    ],
    rewardSummary: '+120 gp Whistleblower Bounty · +2 Crowd Hype · +1 League Integrity & +1 Ledger Clue',
    stakeSummary: 'False protest triggers Circuit Fine (-40 gp) and -1 Crowd Hype',
    solveNarration:
      'RIGGED BELL! You hand the decoded chronometer manifest to the broadcast desk live on air—exposing the Alkenstar timing scam, pocketing a 120 gp clean-sport bounty, boosting Crowd Hype (+2), and uncovering the Syndicate’s shadow-sponsor trail!',
    failNarration:
      'The Commission steward dismisses your half-baked claim and slaps your squad with a 40 gp frivolous-protest fine (-1 Crowd Hype)!',
  },
  {
    id: 'tour-mystery-counterfeit-sponsor',
    caseNumber: 2,
    title: 'Case II · The Counterfeit Sponsor Ledger',
    circuitSpan: 'Stops 4–7 · Oppara → Quantium → Goka',
    prompt:
      'Mid-season bracket draws keep pairing rising squads into back-to-back grudge bouts. Cross-reference the intercepted paddock receipts across three audit dials (Broker Crest, Bribed Official, and Fixed Circuit Leg) to expose the phantom sponsor before they lock your semifinal draw!',
    dials: [
      {
        id: 'dial-tour-crest',
        label: 'Shell Sponsor Crest',
        options: ['Gilded Mask', 'Iron Anvil', 'Crimson Tide'],
        correctOption: 'Gilded Mask',
      },
      {
        id: 'dial-tour-official',
        label: 'Compromised Arena Official',
        options: ['Ring Announcer', 'Bell-Keeper', 'Gate Captain'],
        correctOption: 'Bell-Keeper',
      },
      {
        id: 'dial-tour-leg',
        label: 'Targeted Bracket Stop',
        options: ['Alkenstar', 'Oppara Finals', 'Mendev'],
        correctOption: 'Oppara Finals',
      },
    ],
    clueHints: [
      {
        requiresMysteryId: 'tour-mystery-loaded-chronometer',
        hint: 'Case I Chronometer Trail: The bribed official works directly at the match gong ("Bell-Keeper").',
      },
      {
        hint: 'Oppara Gala Ledger: Every shell invoice is sealed with a velvet "Gilded Mask" wax stamp targeting the "Oppara Finals".',
      },
    ],
    rewardSummary: '+250 gp Seized Escrow · +3 Crowd Hype · +1 Downtime Slot · Clears Active Grudge Match',
    stakeSummary: 'Leaked botched audit costs -1 Downtime Slot and -2 Crowd Hype',
    solveNarration:
      'AUDIT LOCKED! The "Gilded Mask" shell sponsor collapses overnight—commission marshals seize 250 gp in rigged escrow for your squad, grant a bonus prep slot (+1 Downtime), vault your Crowd Hype (+3), and void the hostile grudge booking!',
    failNarration:
      'Syndicate lawyers spin your botched audit into a paddock smear story—eating a full prep window (-1 Downtime Slot) and cooling fans (-2 Crowd Hype)!',
  },
  {
    id: 'tour-mystery-irorium-vault',
    caseNumber: 3,
    title: 'Case III · The Grand Irorium Shadow-Broker’s Chord',
    circuitSpan: 'Stops 8–10 · Mendev → Grand Irorium Championship Finals',
    prompt:
      'Beneath Absalom’s Grand Irorium, the Syndicate’s master blackmail chest opens only to the four-gong harmonic sequence stolen from four tour arenas (Brass → Iron → Silver → Gold). Sound the exact chord to shatter the Rigged Bell syndicate before the Finals—tripping the ward alerts their paddock bruisers!',
    mechanic: {
      kind: 'melody',
      notes: [
        { id: 'brass', label: 'Brass Gong (Alkenstar)', hz: 220.0 },
        { id: 'iron', label: 'Iron Gong (Mammoth)', hz: 293.7 },
        { id: 'silver', label: 'Silver Gong (Oppara)', hz: 392.0 },
        { id: 'gold', label: 'Gold Gong (Irorium)', hz: 523.3 },
      ],
      target: ['brass', 'iron', 'silver', 'gold'],
    },
    clueHints: [
      {
        requiresMysteryId: 'tour-mystery-loaded-chronometer',
        hint: 'Case I Clue: The sequence begins with Alkenstar’s low "Brass Gong" followed by "Iron".',
      },
      {
        requiresMysteryId: 'tour-mystery-counterfeit-sponsor',
        hint: 'Case II Clue: Oppara’s "Silver Gong" rings third, rising cleanly into the Grand Irorium’s "Gold Gong".',
      },
      {
        hint: 'Acoustic Rule: Strike the four championship metals from lowest value to highest crown: Brass -> Iron -> Silver -> Gold.',
      },
    ],
    rewardSummary:
      '+500 gp Championship Recovery Purse · +4 Crowd Hype · +2 League Integrity · Full Squad Recovery (0 Wear)',
    stakeSummary: 'Tripping the vault snare incurs +1 Squad Wear and -2 Crowd Hype',
    solveNarration:
      'BRASS — IRON — SILVER — GOLD! The Grand Irorium’s hidden lock springs open, dumping the Syndicate’s entire blackmail archive straight onto the Grand Marshal’s podium! The crowd erupts (+4 Hype), your squad claims a 500 gp clean-circuit purse, and top physicians restore every fighter to 0 Wear for the Championship Finals!',
    failNarration:
      'A discordant gong triggers a flash-smoke snare in the under-corridor—leaving your fighters bruised (+1 Squad Wear) and rattled (-2 Crowd Hype)!',
  },
];

export type TournamentMysterySubmission =
  | { readonly kind: 'cipher'; readonly answer: string }
  | { readonly kind: 'dials'; readonly selections: Readonly<Record<string, string>> }
  | { readonly kind: 'melody'; readonly notes: string[] };

export function getTournamentMysteryById(id: TournamentMysteryId): TournamentMysterySpec {
  const found = TOURNAMENT_MYSTERIES.find((m) => m.id === id);
  if (!found) throw new Error(`Unknown tournament mystery: ${id}`);
  return found;
}

export function resolveTournamentMysteryAttempt(
  state: TournamentCareerState,
  mysteryId: TournamentMysteryId,
  submission: TournamentMysterySubmission,
): { readonly solved: boolean; readonly message: string; readonly state: TournamentCareerState } {
  const spec = getTournamentMysteryById(mysteryId);
  const solvedIds = state.solvedMysteryIds ?? [];
  if (solvedIds.includes(mysteryId)) {
    return { solved: true, message: `${spec.title} has already been cracked!`, state };
  }

  let isCorrect = false;
  if (spec.mechanic?.kind === 'cipher' && submission.kind === 'cipher') {
    isCorrect = cipherSolved(spec.mechanic, submission.answer);
  } else if (spec.mechanic?.kind === 'melody' && submission.kind === 'melody') {
    isCorrect = melodySolved(spec.mechanic, submission.notes);
  } else if (spec.dials?.length && submission.kind === 'dials') {
    isCorrect = spec.dials.every((d) => submission.selections[d.id] === d.correctOption);
  }

  const nextHype = (delta: number) => Math.max(0, Math.min(20, state.metaState.crowdHype + delta));

  if (isCorrect) {
    let purseGainCp = 0;
    let hypeDelta = 0;
    let integrityDelta = 1;
    let downtimeBonus = 0;
    let clearGrudge = false;
    let fullRecover = false;

    if (mysteryId === 'tour-mystery-loaded-chronometer') {
      purseGainCp = 12000;
      hypeDelta = 2;
      integrityDelta = 1;
    } else if (mysteryId === 'tour-mystery-counterfeit-sponsor') {
      purseGainCp = 25000;
      hypeDelta = 3;
      integrityDelta = 1;
      downtimeBonus = 1;
      clearGrudge = true;
    } else if (mysteryId === 'tour-mystery-irorium-vault') {
      purseGainCp = 50000;
      hypeDelta = 4;
      integrityDelta = 2;
      fullRecover = true;
    }

    const nextParty = fullRecover
      ? state.party.map((pc) => ({
          ...pc,
          currentHp: pc.maxHp,
          focusPointsCurrent: pc.focusPointsMax ?? pc.focusPointsCurrent,
        }))
      : state.party;

    return {
      solved: true,
      message: spec.solveNarration,
      state: {
        ...state,
        party: nextParty,
        purseCp: state.purseCp + purseGainCp,
        totalEarnedCp: state.totalEarnedCp + purseGainCp,
        metaState: {
          ...state.metaState,
          crowdHype: nextHype(hypeDelta),
        },
        paddockState: {
          ...state.paddockState,
          leagueIntegrity: state.paddockState.leagueIntegrity + integrityDelta,
          ledgerClues: state.paddockState.ledgerClues + 1,
          downtimeSlotsRemaining: state.paddockState.downtimeSlotsRemaining + downtimeBonus,
          grudgeTargetRivalId: clearGrudge ? null : state.paddockState.grudgeTargetRivalId,
          boutWear: fullRecover ? 0 : state.paddockState.boutWear,
          recentLog: [`Case Cracked — ${spec.title}: ${spec.rewardSummary}`, ...state.paddockState.recentLog].slice(0, 16),
        },
        solvedMysteryIds: [...solvedIds, mysteryId],
        updatedAtIso: new Date().toISOString(),
      },
    };
  }

  // Real mechanical failure stake!
  let pursePenaltyCp = 0;
  let hypePenalty = -1;
  let downtimePenalty = 0;
  let wearDelta = 0;

  if (mysteryId === 'tour-mystery-loaded-chronometer') {
    pursePenaltyCp = 4000;
    hypePenalty = -1;
  } else if (mysteryId === 'tour-mystery-counterfeit-sponsor') {
    downtimePenalty = 1;
    hypePenalty = -2;
  } else if (mysteryId === 'tour-mystery-irorium-vault') {
    wearDelta = 1;
    hypePenalty = -2;
  }

  return {
    solved: false,
    message: spec.failNarration,
    state: {
      ...state,
      purseCp: Math.max(0, state.purseCp - pursePenaltyCp),
      metaState: {
        ...state.metaState,
        crowdHype: nextHype(hypePenalty),
      },
      paddockState: {
        ...state.paddockState,
        downtimeSlotsRemaining: Math.max(0, state.paddockState.downtimeSlotsRemaining - downtimePenalty),
        boutWear: Math.min(4, (state.paddockState.boutWear ?? 0) + wearDelta),
        recentLog: [`Case Stake — ${spec.title}: ${spec.stakeSummary}`, ...state.paddockState.recentLog].slice(0, 16),
      },
      failedMysteryAttempts: {
        ...(state.failedMysteryAttempts ?? {}),
        [mysteryId]: ((state.failedMysteryAttempts ?? {})[mysteryId] ?? 0) + 1,
      },
      updatedAtIso: new Date().toISOString(),
    },
  };
}
