/**
 * Fightin' 'Round the World — Balanced Multi-Bout Wear, Tale of the Tape Pre-Match
 * Builder, Arena Twist Zone Preview, Rival Head-to-Head Memory, and Box Score Engine.
 *
 * PF2e Balance Contract for Multi-Bout Wear:
 * - NEVER applies d20 penalties (AC, attack, saves, DCs, damage remain 100% intact).
 * - Tier 0 (Fresh) & Tier 1 (Warmed Up): ZERO penalty (back-to-back heats feel snappy).
 * - Tier 2 (Winded): -10% Short Recovery efficiency only.
 * - Tier 3 (Battered, hard cap): -15% Short Recovery efficiency & 90% max-HP entry cap
 *   if launching another bout without resting first.
 * - Coach Bramwell caps wear at Tier 2 (never Battered).
 * - Short Recovery & Focus/Kit Calibration drill clear -1 tier; Overnight Rest & Stop
 *   transitions reset wear cleanly to 0 (Fresh).
 */
import dossiersRaw from '../../../data/campaigns/fightin-round-the-world/dossiers-and-sponsors.json';
import rivalsRaw from '../../../data/campaigns/fightin-round-the-world/rivals.json';
import { resolveTournamentBattleMap, type SideCampaignBattleMapEntry } from '../../../data/sideCampaignBattleMaps';
import { getRivalTeamSprites, type TournamentRivalSpriteCell as RivalFighterSpriteEntry } from '../../../data/tournamentRivalSpriteMetadata';
import { sponsorDisplayName } from './tournamentPaddockData';
import type { CharacterSheet } from '../../../types/pf2e';
import type { TournamentCareerState } from './tournamentCareerStore';
import {
  getCornerCoachById,
  SPONSOR_CONTRACT_RULES,
} from './tournamentCoachingAndContracts';
import type { AuthoredTournamentMatchSummary } from './tournamentEncounterCompiler';
import {
  evaluateVenueArenaTwist,
  getFormatRuleContract,
  type TournamentMatchSettlementReceipt,
} from './tournamentSettlement';

export type BoutWearTier = 0 | 1 | 2 | 3;

export interface BoutWearProfile {
  readonly tier: BoutWearTier;
  readonly label: 'Fresh' | 'Warmed Up' | 'Winded' | 'Battered';
  readonly shortHealPenaltyRatio: number;
  readonly entryHpCapRatio: number;
  readonly advisory: string;
  readonly cappedByBramwell: boolean;
}

export interface RivalHeadToHeadRecord {
  readonly rivalId: string;
  readonly rivalName: string;
  readonly wins: number;
  readonly losses: number;
  readonly draws: number;
  readonly heat: number;
  readonly isGrudgeTarget: boolean;
  readonly statusLabel: string;
}

export interface ArenaTwistZoneOverlay {
  readonly id: string;
  readonly label: string;
  readonly xPct: number;
  readonly yPct: number;
  readonly wPct: number;
  readonly hPct: number;
  readonly tone: 'hazard' | 'objective' | 'lane';
}

export interface TaleOfTheTapeBriefing {
  readonly match: AuthoredTournamentMatchSummary;
  readonly formatObjective: string;
  readonly battleMap: SideCampaignBattleMapEntry;
  readonly twistName: string;
  readonly twistRule: string;
  readonly twistCadence: string;
  readonly twistZones: readonly ArenaTwistZoneOverlay[];
  readonly wear: BoutWearProfile;
  readonly coachName: string;
  readonly activeDrillTitle: string | null;
  readonly rivalStandees: readonly RivalFighterSpriteEntry[];
  readonly headToHead: RivalHeadToHeadRecord | null;
  readonly sponsorWarnings: readonly string[];
  readonly crowdLeanLabel: string;
}

export interface PostMatchBoxScore {
  readonly receipt: TournamentMatchSettlementReceipt;
  readonly matchTitle: string;
  readonly rivalTeamName: string | null;
  readonly basePurseCp: number;
  readonly bonusPurseCp: number;
  readonly totalCreditedCp: number;
  readonly wearBefore: BoutWearProfile;
  readonly wearAfter: BoutWearProfile;
  readonly crowdHypeAfter: number;
  readonly breachedSponsors: readonly string[];
  readonly activeSponsorsClean: readonly string[];
  readonly pressTickerLine: string;
  readonly headToHeadAfter: RivalHeadToHeadRecord | null;
}

export function getBoutWearTier(state: TournamentCareerState): BoutWearTier {
  const raw = Math.max(0, Math.min(3, Math.round(state.paddockState.boutWear ?? 0)));
  const maxAllowed = state.paddockState.activeCoachId === 'coach-bramwell' ? 2 : 3;
  return Math.min(raw, maxAllowed) as BoutWearTier;
}

export function getBoutWearProfile(state: TournamentCareerState): BoutWearProfile {
  const raw = Math.max(0, Math.min(3, Math.round(state.paddockState.boutWear ?? 0)));
  const bramwell = state.paddockState.activeCoachId === 'coach-bramwell';
  const tier = Math.min(raw, bramwell ? 2 : 3) as BoutWearTier;
  const cappedByBramwell = bramwell && raw >= 2;

  switch (tier) {
    case 0:
      return {
        tier: 0,
        label: 'Fresh',
        shortHealPenaltyRatio: 0,
        entryHpCapRatio: 1,
        advisory: 'Full stamina — zero recovery friction and full HP entry.',
        cappedByBramwell: false,
      };
    case 1:
      return {
        tier: 1,
        label: 'Warmed Up',
        shortHealPenaltyRatio: 0,
        entryHpCapRatio: 1,
        advisory: 'Limber & dialed in after 1 bout — zero wear penalty.',
        cappedByBramwell: false,
      };
    case 2:
      return {
        tier: 2,
        label: 'Winded',
        shortHealPenaltyRatio: 0.1,
        entryHpCapRatio: 1,
        advisory: cappedByBramwell
          ? 'Short Recovery heals 10% less (Coach Bramwell prevents Battered wear). No combat d20 penalty.'
          : 'Short Recovery heals 10% less until you rest. No combat d20 penalty.',
        cappedByBramwell,
      };
    default:
      return {
        tier: 3,
        label: 'Battered',
        shortHealPenaltyRatio: 0.15,
        entryHpCapRatio: 0.9,
        advisory:
          'Starting HP softly capped at 90% max until Short Recovery, Kit Calibration, or Overnight Rest. Zero d20 penalty.',
        cappedByBramwell: false,
      };
  }
}

/** Computes next wear tier after settling a bout (withdrawals do not add wear). */
export function computePostBoutWear(
  state: TournamentCareerState,
  outcome: TournamentMatchSettlementReceipt['outcome'],
): BoutWearTier {
  const current = getBoutWearTier(state);
  if (outcome === 'withdrawal') return current;
  const maxAllowed = state.paddockState.activeCoachId === 'coach-bramwell' ? 2 : 3;
  return Math.min(maxAllowed, current + 1) as BoutWearTier;
}

/** Gently caps starting HP at 90% max only when entering a bout at Tier 3 (Battered). */
export function applyWearEntryHpCap(
  party: readonly CharacterSheet[],
  wear: BoutWearProfile,
): CharacterSheet[] {
  if (wear.entryHpCapRatio >= 1) return [...party];
  return party.map((pc) => {
    const cap = Math.max(1, Math.floor(pc.maxHp * wear.entryHpCapRatio));
    return pc.currentHp > cap ? { ...pc, currentHp: cap } : pc;
  });
}

export function getRivalHeadToHead(
  state: TournamentCareerState,
  rivalId: string,
): RivalHeadToHeadRecord | null {
  const rivalDef = rivalsRaw.find((r) => r.id === rivalId);
  if (!rivalDef) return null;
  let wins = 0;
  let losses = 0;
  let draws = 0;
  for (const m of state.settledMatches) {
    if (m.rivalTeamId !== rivalId) continue;
    if (m.outcome === 'win') wins += 1;
    else if (m.outcome === 'draw') draws += 1;
    else losses += 1;
  }
  const heat = state.metaState.rivals[rivalId]?.rivalryHeat ?? 0;
  const isGrudgeTarget = state.paddockState.grudgeTargetRivalId === rivalId;
  const statusLabel = isGrudgeTarget
    ? 'Active Grudge Callout'
    : heat >= 7
      ? 'Legendary Vendetta'
      : heat >= 4
        ? 'Heated Rivalry'
        : wins + losses + draws > 0
          ? 'Circuit Familiar'
          : 'First Meeting';

  return {
    rivalId,
    rivalName: rivalDef.name,
    wins,
    losses,
    draws,
    heat,
    isGrudgeTarget,
    statusLabel,
  };
}

export function buildArenaTwistZones(
  regionId: string,
  format: AuthoredTournamentMatchSummary['format'],
): readonly ArenaTwistZoneOverlay[] {
  const zones: ArenaTwistZoneOverlay[] = [];
  if (format === 'territory') {
    zones.push(
      { id: 'z-n', label: 'North Control Pad', xPct: 36, yPct: 16, wPct: 28, hPct: 15, tone: 'objective' },
      { id: 'z-c', label: 'Center Pivot Ring', xPct: 34, yPct: 43, wPct: 32, hPct: 14, tone: 'objective' },
      { id: 'z-s', label: 'South Control Pad', xPct: 36, yPct: 70, wPct: 28, hPct: 15, tone: 'objective' },
    );
  } else if (format === 'relic-scramble' || format === 'capture-flag') {
    zones.push(
      { id: 'r-w', label: 'West Relic Pedestal', xPct: 12, yPct: 42, wPct: 22, hPct: 16, tone: 'objective' },
      { id: 'r-e', label: 'East Relic Pedestal', xPct: 66, yPct: 42, wPct: 22, hPct: 16, tone: 'objective' },
    );
  } else if (format === 'siege') {
    zones.push(
      { id: 's-top', label: 'Rival Bastion Core', xPct: 30, yPct: 12, wPct: 40, hPct: 16, tone: 'objective' },
      { id: 's-bot', label: 'Squad Bastion Core', xPct: 30, yPct: 74, wPct: 40, hPct: 16, tone: 'lane' },
    );
  } else {
    zones.push({ id: 'mid-lane', label: 'Primary Clash Lane', xPct: 25, yPct: 36, wPct: 50, hPct: 28, tone: 'lane' });
  }

  // Regional venue twist hazard bands
  if (regionId.includes('shackles') || regionId.includes('tide')) {
    zones.push({ id: 'tw-tide', label: 'Surge Tide Flood Band', xPct: 8, yPct: 46, wPct: 84, hPct: 10, tone: 'hazard' });
  } else if (regionId.includes('alkenstar') || regionId.includes('rust')) {
    zones.push({ id: 'tw-steam', label: 'Steam Valve Vent Strip', xPct: 14, yPct: 30, wPct: 72, hPct: 12, tone: 'hazard' });
  } else if (regionId.includes('katapesh') || regionId.includes('sun')) {
    zones.push({ id: 'tw-glare', label: 'Sunstone Glare Meridian', xPct: 40, yPct: 10, wPct: 20, hPct: 80, tone: 'hazard' });
  } else {
    zones.push({ id: 'tw-shift', label: 'Venue Twist Hazard Zone', xPct: 20, yPct: 44, wPct: 60, hPct: 12, tone: 'hazard' });
  }
  return zones;
}

export function buildTaleOfTheTape(
  state: TournamentCareerState,
  match: AuthoredTournamentMatchSummary,
): TaleOfTheTapeBriefing {
  const formatRule = getFormatRuleContract(match.format);
  const twist = evaluateVenueArenaTwist(match.regionId, 2);
  const battleMap = resolveTournamentBattleMap(match.regionId);
  const wear = getBoutWearProfile(state);
  const coach = getCornerCoachById(state.paddockState.activeCoachId);
  const rivalStandees = match.rivalTeamId ? getRivalTeamSprites(match.rivalTeamId) : [];
  const headToHead = match.rivalTeamId ? getRivalHeadToHead(state, match.rivalTeamId) : null;

  const sponsorWarnings: string[] = [];
  for (const sponsorId of state.metaState.activeSponsorIds) {
    const def = dossiersRaw.sponsorContracts.find((s) => s.sponsorId === sponsorId);
    const rule = SPONSOR_CONTRACT_RULES[sponsorId];
    if (!def || !rule) continue;
    const breached = (state.paddockState.breachedSponsorIdsByRegion[state.activeRegionId] ?? []).includes(sponsorId);
    if (breached) {
      sponsorWarnings.push(`${sponsorDisplayName(def.sponsorId)}: Breached at this stop (payouts paused until next city).`);
    } else if (rule.forbidsWithdrawal) {
      sponsorWarnings.push(`${sponsorDisplayName(def.sponsorId)}: Active — do NOT use Tactical Withdrawal.`);
    } else if (rule.appearanceBonusPct) {
      sponsorWarnings.push(`${sponsorDisplayName(def.sponsorId)}: +${rule.appearanceBonusPct}% appearance purse bonus active.`);
    } else {
      sponsorWarnings.push(`${sponsorDisplayName(def.sponsorId)}: ${rule.activePerkLabel}`);
    }
  }

  const hype = state.metaState.crowdHype;
  const crowdLeanLabel =
    hype >= 4
      ? 'Roaring Home-Crowd Favorite'
      : hype >= 2
        ? 'Favorable Crowd Momentum'
        : hype <= -1
          ? 'Hostile Boos — Underdog Heat'
          : 'Split Arena Crowd';

  return {
    match,
    formatObjective: formatRule.objective,
    battleMap,
    twistName: twist?.twistName ?? 'Sanctioned Arena Floor',
    twistRule: twist?.pf2eTerrainRule ?? 'Standard nonlethal Golarion League ring rules apply.',
    twistCadence: twist ? 'Triggers on scheduled shift rounds (e.g. Round 2/4)' : 'Static floor',
    twistZones: buildArenaTwistZones(match.regionId, match.format),
    wear,
    coachName: coach.name,
    activeDrillTitle: state.paddockState.activeTrainingDrill?.title ?? null,
    rivalStandees,
    headToHead,
    sponsorWarnings,
    crowdLeanLabel,
  };
}

export function buildPostMatchBoxScore(opts: {
  beforeState: TournamentCareerState;
  afterState: TournamentCareerState;
  match: AuthoredTournamentMatchSummary;
  receipt: TournamentMatchSettlementReceipt;
  totalCreditedCp: number;
  basePurseCp: number;
}): PostMatchBoxScore {
  const wearBefore = getBoutWearProfile(opts.beforeState);
  const wearAfter = getBoutWearProfile(opts.afterState);
  const breached = opts.afterState.paddockState.breachedSponsorIdsByRegion[opts.receipt.regionId] ?? [];
  const activeSponsorsClean = opts.afterState.metaState.activeSponsorIds.filter(
    (id) => !breached.includes(id),
  );
  const bonusPurseCp = Math.max(0, opts.totalCreditedCp - opts.basePurseCp);
  const headToHeadAfter = opts.receipt.rivalTeamId
    ? getRivalHeadToHead(opts.afterState, opts.receipt.rivalTeamId)
    : null;

  const squad = opts.afterState.squadName;
  const rival = opts.match.rivalTeamName ?? 'Circuit Contenders';
  const pressTickerLine =
    opts.receipt.outcome === 'win'
      ? `${squad} takes ${opts.match.title} (${opts.receipt.playerScore}–${opts.receipt.opponentScore}) over ${rival}; paddock odds surge!`
      : opts.receipt.outcome === 'draw'
        ? `Deadlock at ${opts.match.regionTitle}: ${squad} and ${rival} split the card (${opts.receipt.playerScore}–${opts.receipt.opponentScore}).`
        : opts.receipt.outcome === 'withdrawal'
          ? `${squad} throws in the towel against ${rival} to preserve stamina for the rest of the stop.`
          : `${rival} outlasts ${squad} (${opts.receipt.playerScore}–${opts.receipt.opponentScore}) in a bruising ${opts.receipt.rounds}-round bout.`;

  return {
    receipt: opts.receipt,
    matchTitle: opts.match.title,
    rivalTeamName: opts.match.rivalTeamName,
    basePurseCp: opts.basePurseCp,
    bonusPurseCp,
    totalCreditedCp: opts.totalCreditedCp,
    wearBefore,
    wearAfter,
    crowdHypeAfter: opts.afterState.metaState.crowdHype,
    breachedSponsors: breached,
    activeSponsorsClean,
    pressTickerLine,
    headToHeadAfter,
  };
}
