/**
 * Fightin' 'Round the World — Sponsor Restrictions & Auto-Verified Clauses,
 * High-Impact Press Stance Effects, Switchable Corner Coaches, and
 * Temporary Focused Training Drills.
 *
 * Strictly isolated standalone module (zero edits to main campaign files).
 */
import type { CharacterSheet } from '../../../types/pf2e';
import type { TournamentCareerState } from './tournamentCareerStore';
import type { OutfitterItem } from './tournamentPaddockData';

export interface SponsorContractRule {
  readonly sponsorId: string;
  readonly activePerkLabel: string;
  readonly restrictionLabel: string;
  readonly runeDiscountPct?: number;
  readonly consumableDiscountPct?: number;
  readonly extraDowntimeSlots?: number;
  readonly scoutingBonus?: number;
  readonly appearanceBonusPct?: number;
  readonly forbidsWithdrawal?: boolean;
  readonly requiresInterlude?: boolean;
  readonly requiresScoutingAtStop?: boolean;
  readonly requiresWinAtStop?: boolean;
  readonly minIntegrity?: number;
  readonly forbiddenPressStance?: string;
}

export const SPONSOR_CONTRACT_RULES: Readonly<Record<string, SponsorContractRule>> = {
  'ironmark-armories': {
    sponsorId: 'ironmark-armories',
    activePerkLabel: '15% off weapon/armor/shield runes · Short Recovery repairs shields +5 HP',
    restrictionLabel: 'No Tactical Withdrawals (withdrawing breaches this stop’s contract)',
    runeDiscountPct: 15,
    forbidsWithdrawal: true,
  },
  'wayfarers-guild': {
    sponsorId: 'wayfarers-guild',
    activePerkLabel: '+1 Downtime Slot at every regional stop arrival (4 max slots)',
    restrictionLabel: 'Must attend each stop’s Travel Interlude before advancing',
    extraDowntimeSlots: 1,
    requiresInterlude: true,
  },
  'golden-chalice-alchemicals': {
    sponsorId: 'golden-chalice-alchemicals',
    activePerkLabel: '20% off potions/elixirs · 1 free level-scaled Healing Potion on stop arrival',
    restrictionLabel: 'Cannot use Call Out a Rival press stance (breaches contract for stop)',
    consumableDiscountPct: 20,
    forbiddenPressStance: 'bold-callout',
  },
  'grand-arcane-consortium': {
    sponsorId: 'grand-arcane-consortium',
    activePerkLabel: '+2 circumstance bonus on Scouting & Arcane/Society checks',
    restrictionLabel: 'Must run >=1 Scouting check at the stop · Requires Integrity >= -2',
    scoutingBonus: 2,
    requiresScoutingAtStop: true,
    minIntegrity: -2,
  },
  'peoples-champion-fund': {
    sponsorId: 'peoples-champion-fund',
    activePerkLabel: '+1 extra Crowd Hype on clean wins · Starts each stop with >=2 Hero Points on captain',
    restrictionLabel: 'Must keep League Integrity >= 0 (taking syndicate bribes terminates contract)',
    minIntegrity: 0,
  },
  'gilded-exchange': {
    sponsorId: 'gilded-exchange',
    activePerkLabel: '+15% appearance purse bonus on settled bouts · Highest clause ceilings',
    restrictionLabel: 'Cannot use Credit the Craft press · Must win >=1 bout per stop or lose contract',
    appearanceBonusPct: 15,
    forbiddenPressStance: 'humble-craft',
    requiresWinAtStop: true,
  },
};

export interface PressStanceEffect {
  readonly stanceId: string;
  readonly mechanicalSummary: string;
  readonly integrityDelta: number;
  readonly outfitterDiscountPct?: number;
  readonly nextScoutBonus?: number;
  readonly autoRevealFeaturedFact?: boolean;
  readonly grantCaptainHeroPoint?: boolean;
  readonly grudgeWinBonusPerLevelCp?: number;
}

export const PRESS_STANCE_EFFECTS: Readonly<Record<string, PressStanceEffect>> = {
  'humble-craft': {
    stanceId: 'humble-craft',
    mechanicalSummary: '+1 League Integrity · 10% Outfitter craftsman discount at this stop · Breaches Gilded Exchange',
    integrityDelta: 1,
    outfitterDiscountPct: 10,
  },
  'bold-callout': {
    stanceId: 'bold-callout',
    mechanicalSummary: 'Grudge Match set (+3 Rival Heat): Next win vs target pays +2.5 gp × level bonus · Breaches Golden Chalice',
    integrityDelta: 0,
    grudgeWinBonusPerLevelCp: 250,
  },
  'crowd-showman': {
    stanceId: 'crowd-showman',
    mechanicalSummary: '+2 Crowd Hype immediately · Grants +1 Hero Point to squad captain for the next bout',
    integrityDelta: 0,
    grantCaptainHeroPoint: true,
  },
  'tactical-analyst': {
    stanceId: 'tactical-analyst',
    mechanicalSummary: 'Auto-reveals 1 tactic on this stop’s featured rival · +2 bonus to your next Scouting Check',
    integrityDelta: 0,
    nextScoutBonus: 2,
    autoRevealFeaturedFact: true,
  },
};

export interface CornerCoachDef {
  readonly id: string;
  readonly name: string;
  readonly specialty: string;
  readonly hireCostCp: number;
  readonly bonusSummary: string;
  readonly tradeoffSummary: string;
}

export const CORNER_COACHES: readonly CornerCoachDef[] = [
  {
    id: 'coach-bramwell',
    name: 'Coach Bramwell "Iron-Lung" Holt',
    specialty: 'Recovery & Clean-Ring Steward',
    hireCostCp: 0,
    bonusSummary: 'Short Recovery heals 80% missing HP (vs 65%) and repairs shields +5 HP · Always free',
    tradeoffSummary: 'No scouting or media discount bonuses',
  },
  {
    id: 'coach-vex',
    name: 'Vex "Quick-Chalk" Talen',
    specialty: 'Opposition Scoutmaster',
    hireCostCp: 1500,
    bonusSummary: '+2 circumstance bonus on all Scouting Checks · Reveals 1 extra tactic on Scouting Success',
    tradeoffSummary: '15 gp hiring retainer · Standard recovery rate',
  },
  {
    id: 'coach-sola',
    name: 'Maestra Sola Vance',
    specialty: 'Media & Patronage Broker',
    hireCostCp: 1500,
    bonusSummary: 'Press Conferences cost 0 Downtime Slots · 10% Outfitter discount · +1 extra Crowd Hype on Press',
    tradeoffSummary: '15 gp hiring retainer · Standard recovery rate',
  },
  {
    id: 'coach-korrin',
    name: 'Ser Korrin Ashshield',
    specialty: 'Arena Conditioning Drillmaster',
    hireCostCp: 2000,
    bonusSummary: 'Overnight Rest costs only 1 Downtime Slot (vs 2) · Focused Training Drills grant +2 bonus Temp HP',
    tradeoffSummary: '20 gp hiring retainer · No scouting or media perks',
  },
];

export type TrainingDrillId =
  | 'drill-conditioning'
  | 'drill-lane-sprints'
  | 'drill-film-room'
  | 'drill-field-prep';

export interface FocusedTrainingDrillDef {
  readonly id: TrainingDrillId;
  readonly title: string;
  readonly costSlots: 1;
  readonly idealFor: string;
  readonly effectSummary: string;
}

export const FOCUSED_TRAINING_DRILLS: readonly FocusedTrainingDrillDef[] = [
  {
    id: 'drill-conditioning',
    title: 'Shield & Brace Conditioning',
    costSlots: 1,
    idealFor: 'Elimination · Survival · vs Red Tide / Cataclysm',
    effectSummary: 'Next bout only: All 4 PCs start with 3 + Squad Level Temp HP on the tactical board.',
  },
  {
    id: 'drill-lane-sprints',
    title: 'Footwork & Lane Sprint Drills',
    costSlots: 1,
    idealFor: 'Capture the Flag · Relic Scramble · Hazard Course',
    effectSummary: 'Next bout only: All 4 PCs gain +5 ft Speed on the tactical board (reverts after bout).',
  },
  {
    id: 'drill-film-room',
    title: 'Film-Room Initiative Study',
    costSlots: 1,
    idealFor: 'Territory · Relay Duels · vs Unseen Hand / Long Hunt',
    effectSummary: 'Next bout only: All 4 PCs gain +2 Perception (Initiative) on the tactical board (reverts after bout).',
  },
  {
    id: 'drill-field-prep',
    title: 'Focus & Kit Calibration',
    costSlots: 1,
    idealFor: 'Gauntlet · Monster Hunt · Back-to-Back Heats',
    effectSummary: 'Restores +1 Focus Point & 35% missing HP immediately + grants +2 Temp HP for the next bout.',
  },
];

export interface ActiveTrainingDrillRecord {
  readonly drillId: TrainingDrillId;
  readonly title: string;
  readonly appliedTempHp: number;
  readonly appliedSpeedBonusFt: number;
  readonly appliedPerceptionBonus: number;
}

export function getCornerCoachById(coachId: string): CornerCoachDef {
  return CORNER_COACHES.find((c) => c.id === coachId) ?? CORNER_COACHES[0];
}

export function getSponsorRule(sponsorId: string): SponsorContractRule | null {
  return SPONSOR_CONTRACT_RULES[sponsorId] ?? null;
}

export function getPressEffect(stanceId: string): PressStanceEffect | null {
  return PRESS_STANCE_EFFECTS[stanceId] ?? null;
}

export function getMaxDowntimeSlotsForState(state: TournamentCareerState): number {
  const bonus = state.metaState.activeSponsorIds.reduce(
    (sum, id) => sum + (SPONSOR_CONTRACT_RULES[id]?.extraDowntimeSlots ?? 0),
    0,
  );
  return 3 + bonus;
}

export function getTotalScoutingBonus(state: TournamentCareerState): number {
  let bonus = 0;
  for (const id of state.metaState.activeSponsorIds) {
    bonus += SPONSOR_CONTRACT_RULES[id]?.scoutingBonus ?? 0;
  }
  if (state.paddockState.activeCoachId === 'coach-vex') bonus += 2;
  if (state.paddockState.nextScoutBonus > 0) bonus += state.paddockState.nextScoutBonus;
  return bonus;
}

export function getCombinedOutfitterDiscountPct(
  state: TournamentCareerState,
  item: OutfitterItem,
): number {
  let pct = state.paddockState.shopDiscountPercentByRegion[state.activeRegionId] ?? 0;
  if (state.paddockState.activeCoachId === 'coach-sola') pct += 10;
  if (state.paddockState.activePressDiscountPct > 0) pct += state.paddockState.activePressDiscountPct;

  for (const id of state.metaState.activeSponsorIds) {
    const rule = SPONSOR_CONTRACT_RULES[id];
    if (!rule) continue;
    if (
      rule.runeDiscountPct &&
      (item.category === 'weapon-rune' || item.category === 'armor-rune' || item.category === 'shield-upgrade')
    ) {
      pct += rule.runeDiscountPct;
    }
    if (rule.consumableDiscountPct && item.category === 'consumable') {
      pct += rule.consumableDiscountPct;
    }
  }
  return Math.min(45, pct);
}

/**
 * Verifies whether a signed sponsor's specific clause has genuinely been earned at the
 * active regional stop (no free clicking without play!).
 */
export function evaluateSponsorClauseEligibility(
  state: TournamentCareerState,
  sponsorId: string,
  clauseId: string,
): { eligible: boolean; reason: string } {
  const breached = state.paddockState.breachedSponsorIdsByRegion[state.activeRegionId] ?? [];
  if (breached.includes(sponsorId)) {
    return { eligible: false, reason: 'Contract breached at this stop — payouts suspended until next stop.' };
  }

  const rule = SPONSOR_CONTRACT_RULES[sponsorId];
  if (rule?.minIntegrity !== undefined && state.paddockState.leagueIntegrity < rule.minIntegrity) {
    return { eligible: false, reason: `Requires League Integrity >= ${rule.minIntegrity}.` };
  }

  const stopBouts = state.settledMatches.filter((m) => m.regionId === state.activeRegionId);
  const stopWins = stopBouts.filter((m) => m.outcome === 'win');

  if (rule?.requiresScoutingAtStop) {
    const scoutCount = (state.metaState.pressLog ?? []).filter(
      (entry: { type: string }) => entry.type === 'scouting',
    ).length;
    if (scoutCount < 1) {
      return { eligible: false, reason: 'Grand Arcane requires at least 1 Scouting check before payouts.' };
    }
  }

  switch (clauseId) {
    case 'ironmark-anvil-stand': {
      const met = stopBouts.some(
        (m) => (m.format === 'territory' || m.format === 'siege') && (m.outcome === 'win' || m.outcome === 'draw'),
      );
      return met
        ? { eligible: true, reason: 'Verified: Won or drew a Territory/Siege bout at this stop.' }
        : { eligible: false, reason: 'Win or draw a Territory or Siege bout at this stop.' };
    }
    case 'ironmark-clean-steel': {
      const met = stopBouts.length > 0 && state.party.every((pc) => !pc.shield || pc.shield.currentHp > 0);
      return met
        ? { eligible: true, reason: 'Verified: Completed a bout with all shields intact.' }
        : { eligible: false, reason: 'Complete a bout at this stop with no broken shields.' };
    }
    case 'wayfarer-swift-flag': {
      const met = stopBouts.some(
        (m) =>
          (m.format === 'capture-flag' || m.format === 'relic-scramble' || m.format === 'hazard-course') &&
          (m.playerScore > 0 || m.outcome === 'win'),
      );
      return met
        ? { eligible: true, reason: 'Verified: Scored in Capture-the-Flag, Relic Scramble, or Hazard Course.' }
        : { eligible: false, reason: 'Score in Capture-the-Flag, Relic Scramble, or Hazard Course at this stop.' };
    }
    case 'wayfarer-clean-escort': {
      const met = stopWins.some((m) => m.format === 'escort' || m.format !== 'elimination');
      return met
        ? { eligible: true, reason: 'Verified: Won an objective bout at this stop.' }
        : { eligible: false, reason: 'Win an Escort or objective bout at this stop.' };
    }
    case 'chalice-certified-flask': {
      const totalItems = state.party.reduce(
        (sum, pc) => sum + (pc.consumables ?? []).reduce((s, c) => s + c.quantity, 0),
        0,
      );
      const met = stopBouts.length > 0 && totalItems >= 2;
      return met
        ? { eligible: true, reason: 'Verified: Fought a sanctioned bout carrying certified consumables.' }
        : { eligible: false, reason: 'Complete a bout while carrying >=2 consumables across the squad.' };
    }
    case 'chalice-no-casualty': {
      const met = stopBouts.length > 0 && state.party.every((pc) => pc.currentHp >= 1);
      return met
        ? { eligible: true, reason: 'Verified: Finished a bout with all 4 squad members standing.' }
        : { eligible: false, reason: 'Finish a bout at this stop with all 4 PCs conscious.' };
    }
    case 'arcane-dossier-proof': {
      const met = stopWins.some(
        (m) => m.rivalTeamId && state.metaState.rivals[m.rivalTeamId]?.counterplayUnlocked,
      );
      return met
        ? { eligible: true, reason: 'Verified: Won a bout against a rival with unlocked Counterplay.' }
        : { eligible: false, reason: 'Unlock a rival’s Counterplay via Scouting and beat them at this stop.' };
    }
    case 'arcane-clean-dispel': {
      const met = stopBouts.some((m) => m.nonlethalRingRule);
      return met
        ? { eligible: true, reason: 'Verified: Completed a clean sanctioned bout at this stop.' }
        : { eligible: false, reason: 'Complete a clean bout at this stop.' };
    }
    case 'peoples-upset-cheer': {
      const met = stopBouts.some((m) => m.outcome === 'win' || m.closeMatch);
      return met
        ? { eligible: true, reason: 'Verified: Delivered a win or gallant close match.' }
        : { eligible: false, reason: 'Score a win or close match at this stop.' };
    }
    case 'peoples-honorable-bell': {
      const met = stopBouts.length > 0 && state.paddockState.leagueIntegrity >= 1;
      return met
        ? { eligible: true, reason: 'Verified: Clean nonlethal bout with League Integrity >= +1.' }
        : { eligible: false, reason: 'Complete a bout with League Integrity >= +1.' };
    }
    case 'gilded-decisive-bracket': {
      const met = stopWins.length >= 2;
      return met
        ? { eligible: true, reason: 'Verified: Won 2+ bouts cleanly at this stop.' }
        : { eligible: false, reason: `Win 2 bouts at this stop (${stopWins.length}/2).` };
    }
    case 'gilded-headline-rivalry': {
      const met = stopBouts.some(
        (m) => m.rivalTeamId && (state.metaState.rivals[m.rivalTeamId]?.rivalryHeat ?? 0) >= 5,
      );
      return met
        ? { eligible: true, reason: 'Verified: Headlined a bout against a Heated/Legendary rival.' }
        : { eligible: false, reason: 'Fight a rival with Heat >= 5 (use Bold Callout press to build Heat).' };
    }
    default:
      return stopBouts.length > 0
        ? { eligible: true, reason: 'Verified after settling a stop bout.' }
        : { eligible: false, reason: 'Settle at least 1 bout at this stop first.' };
  }
}

export function applyFocusedDrillToParty(
  party: readonly CharacterSheet[],
  drillId: TrainingDrillId,
  squadLevel: number,
  activeCoachId: string,
): { party: CharacterSheet[]; record: ActiveTrainingDrillRecord } {
  const drill = FOCUSED_TRAINING_DRILLS.find((d) => d.id === drillId) ?? FOCUSED_TRAINING_DRILLS[0];
  const korrinBonus = activeCoachId === 'coach-korrin' ? 2 : 0;

  let appliedTempHp = 0;
  let appliedSpeedBonusFt = 0;
  let appliedPerceptionBonus = 0;

  const nextParty = party.map((pc) => {
    if (drill.id === 'drill-conditioning') {
      appliedTempHp = 3 + squadLevel + korrinBonus;
      return { ...pc, tempHp: Math.max(pc.tempHp ?? 0, appliedTempHp) };
    }
    if (drill.id === 'drill-lane-sprints') {
      appliedSpeedBonusFt = 5;
      appliedTempHp = korrinBonus;
      return {
        ...pc,
        speedFt: pc.speedFt + 5,
        tempHp: korrinBonus > 0 ? Math.max(pc.tempHp ?? 0, korrinBonus) : pc.tempHp,
      };
    }
    if (drill.id === 'drill-film-room') {
      appliedPerceptionBonus = 2;
      appliedTempHp = korrinBonus;
      return {
        ...pc,
        perception: pc.perception + 2,
        tempHp: korrinBonus > 0 ? Math.max(pc.tempHp ?? 0, korrinBonus) : pc.tempHp,
      };
    }
    // drill-field-prep
    appliedTempHp = 2 + korrinBonus;
    const missing = Math.max(0, pc.maxHp - pc.currentHp);
    const healed = Math.min(pc.maxHp, pc.currentHp + Math.ceil(missing * 0.35));
    const nextFocus =
      typeof pc.focusPointsMax === 'number'
        ? Math.min(pc.focusPointsMax, (pc.focusPointsCurrent ?? 0) + 1)
        : pc.focusPointsCurrent;
    return {
      ...pc,
      currentHp: Math.max(1, healed),
      focusPointsCurrent: nextFocus,
      tempHp: Math.max(pc.tempHp ?? 0, appliedTempHp),
    };
  });

  return {
    party: nextParty,
    record: {
      drillId: drill.id,
      title: drill.title,
      appliedTempHp,
      appliedSpeedBonusFt,
      appliedPerceptionBonus,
    },
  };
}

export function revertFocusedDrillFromParty(
  party: readonly CharacterSheet[],
  record: ActiveTrainingDrillRecord | null | undefined,
): CharacterSheet[] {
  if (!record) return [...party];
  return party.map((pc) => ({
    ...pc,
    speedFt: Math.max(10, pc.speedFt - record.appliedSpeedBonusFt),
    perception: pc.perception - record.appliedPerceptionBonus,
    tempHp: 0,
  }));
}

/**
 * Hire (one-time retainer) or switch to any already-hired Corner Coach for free.
 */
export function selectOrHireCornerCoach(
  state: TournamentCareerState,
  coachId: string,
): { ok: boolean; reason?: string; state: TournamentCareerState } {
  const coach = CORNER_COACHES.find((c) => c.id === coachId);
  if (!coach) return { ok: false, reason: 'Unknown corner coach.', state };
  if (state.paddockState.activeCoachId === coach.id) {
    return { ok: true, state };
  }

  const alreadyHired = state.paddockState.hiredCoachIds.includes(coach.id);
  const costCp = alreadyHired ? 0 : coach.hireCostCp;
  if (state.purseCp < costCp) {
    return {
      ok: false,
      reason: `Need ${(costCp / 100).toFixed(0)} gp retainer to hire ${coach.name}.`,
      state,
    };
  }

  return {
    ok: true,
    state: {
      ...state,
      purseCp: state.purseCp - costCp,
      paddockState: {
        ...state.paddockState,
        activeCoachId: coach.id,
        hiredCoachIds: alreadyHired
          ? state.paddockState.hiredCoachIds
          : [...state.paddockState.hiredCoachIds, coach.id],
        recentLog: [
          costCp > 0
            ? `Hired ${coach.name} (-${(costCp / 100).toFixed(0)} gp): ${coach.bonusSummary}`
            : `Assigned ${coach.name} to your corner: ${coach.bonusSummary}`,
          ...state.paddockState.recentLog,
        ].slice(0, 18),
      },
      updatedAtIso: new Date().toISOString(),
    },
  };
}

/**
 * Spend 1 Downtime Slot on a temporary Focused Training Drill for the NEXT bout only.
 * Automatically reverts any previous active drill first so drills never stack infinitely.
 */
export function runFocusedTrainingDrill(
  state: TournamentCareerState,
  drillId: TrainingDrillId,
): { ok: boolean; reason?: string; state: TournamentCareerState } {
  if (state.paddockState.downtimeSlotsRemaining < 1) {
    return { ok: false, reason: 'Needs 1 Downtime Slot to run a Focused Training Drill.', state };
  }
  const drill = FOCUSED_TRAINING_DRILLS.find((d) => d.id === drillId);
  if (!drill) return { ok: false, reason: 'Unknown training drill.', state };

  const baselineParty = revertFocusedDrillFromParty(state.party, state.paddockState.activeTrainingDrill);
  const applied = applyFocusedDrillToParty(
    baselineParty,
    drill.id,
    state.squadLevel,
    state.paddockState.activeCoachId,
  );

  const nextWear =
    drill.id === 'drill-field-prep'
      ? Math.max(0, (state.paddockState.boutWear ?? 0) - 1)
      : (state.paddockState.boutWear ?? 0);

  return {
    ok: true,
    state: {
      ...state,
      party: applied.party,
      paddockState: {
        ...state.paddockState,
        downtimeSlotsRemaining: state.paddockState.downtimeSlotsRemaining - 1,
        activeTrainingDrill: applied.record,
        boutWear: nextWear,
        recentLog: [
          `Focused Drill (${drill.title}): ${drill.effectSummary}${drill.id === 'drill-field-prep' ? ' (-1 Bout Wear).' : ''}`,
          ...state.paddockState.recentLog,
        ].slice(0, 18),
      },
      updatedAtIso: new Date().toISOString(),
    },
  };
}
