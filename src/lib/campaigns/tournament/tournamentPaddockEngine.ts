/** Fightin' 'Round the World — Paddock, Scouting, Story, Press & Outfitter Engine. */
import chroniclesRaw from '../../../data/campaigns/fightin-round-the-world/world-tour-chronicles.json';
import dossiersRaw from '../../../data/campaigns/fightin-round-the-world/dossiers-and-sponsors.json';
import mediaRaw from '../../../data/campaigns/fightin-round-the-world/rival-arcs-and-media.json';
import regionsRaw from '../../../data/campaigns/fightin-round-the-world/regions.json';
import type { CharacterSheet, SkillKey } from '../../../types/pf2e';
import {
  prepareFormatBriefing,
  resolveRivalArcBeat,
} from './rivalArcsAndMedia.mjs';
import {
  getRivalryStage,
  getVisibleRivalDossier,
  recordScoutingAttempt,
} from './scoutingAndSponsors.mjs';
import {
  evaluateHallOfFameAccolades,
  resolveTravelInterlude,
} from './tourChronicles.mjs';
import {
  CIRCUIT_OUTFITTER_CATALOG,
  getCityHookForRegion,
  getPf2eLevelDc,
  getStoryChapterForRegion,
  type CheckDegree,
  type PaddockSkillKey,
} from './tournamentPaddockData';
import {
  applyOutfitterItemToPc,
  getEffectiveOutfitterPriceCp,
  purchaseOutfitterItem,
} from './tournamentOutfitterEngine';
import {
  getMaxDowntimeSlotsForState,
  getTotalScoutingBonus,
  runFocusedTrainingDrill,
  selectOrHireCornerCoach,
  type ActiveTrainingDrillRecord,
} from './tournamentCoachingAndContracts';
import {
  enforceSponsorIntegrityFloors,
  resolveActivePressConference,
} from './tournamentContractEffects';
import { getBoutWearProfile } from './tournamentMatchdayEngine';
import type { TournamentCareerState } from './tournamentCareerStore';

export {
  applyOutfitterItemToPc,
  getEffectiveOutfitterPriceCp,
  getMaxDowntimeSlotsForState,
  getTotalScoutingBonus,
  purchaseOutfitterItem,
  resolveActivePressConference,
  runFocusedTrainingDrill,
  selectOrHireCornerCoach,
};

export const MAX_DOWNTIME_SLOTS = 3;

export interface PaddockRollSummary {
  readonly pcId: string;
  readonly pcName: string;
  readonly skill: PaddockSkillKey;
  readonly d20: number;
  readonly modifier: number;
  readonly total: number;
  readonly dc: number;
  readonly degree: CheckDegree;
}

export interface PaddockState {
  readonly downtimeSlotsRemaining: number;
  readonly leagueIntegrity: number;
  readonly ledgerClues: number;
  readonly activeCoachId: string;
  readonly hiredCoachIds: readonly string[];
  readonly activeTrainingDrill: ActiveTrainingDrillRecord | null;
  readonly boutWear?: number;
  readonly activePressDiscountPct: number;
  readonly nextScoutBonus: number;
  readonly grudgeTargetRivalId: string | null;
  readonly breachedSponsorIdsByRegion: Readonly<Record<string, readonly string[]>>;
  readonly completedStoryRegionIds: readonly string[];
  readonly storyChoicesByRegion: Readonly<Record<string, string>>;
  readonly completedCityHookRegionIds: readonly string[];
  readonly shopDiscountPercentByRegion: Readonly<Record<string, number>>;
  readonly purchasedItemLedger: readonly {
    readonly itemId: string;
    readonly itemName: string;
    readonly pcId: string;
    readonly priceCp: number;
    readonly regionId: string;
  }[];
  readonly recentLog: readonly string[];
}

export function createInitialPaddockState(): PaddockState {
  return {
    downtimeSlotsRemaining: MAX_DOWNTIME_SLOTS,
    leagueIntegrity: 0,
    ledgerClues: 0,
    activeCoachId: 'coach-bramwell',
    hiredCoachIds: ['coach-bramwell'],
    activeTrainingDrill: null,
    boutWear: 0,
    activePressDiscountPct: 0,
    nextScoutBonus: 0,
    grudgeTargetRivalId: null,
    breachedSponsorIdsByRegion: {},
    completedStoryRegionIds: [],
    storyChoicesByRegion: {},
    completedCityHookRegionIds: [],
    shopDiscountPercentByRegion: {},
    purchasedItemLedger: [],
    recentLog: [
      'Arrived at Alkenstar Smokeside with Coach Bramwell Holt. You have 3 Downtime Slots before the opening bell.',
    ],
  };
}

export function normalizePaddockState(raw?: Partial<PaddockState> | null): PaddockState {
  const base = createInitialPaddockState();
  if (!raw) return base;
  return {
    ...base,
    ...raw,
    activeCoachId: raw.activeCoachId || base.activeCoachId,
    hiredCoachIds: Array.isArray(raw.hiredCoachIds) && raw.hiredCoachIds.length > 0 ? raw.hiredCoachIds : base.hiredCoachIds,
    activeTrainingDrill: raw.activeTrainingDrill ?? null,
    boutWear: typeof raw.boutWear === 'number' ? Math.max(0, Math.min(3, raw.boutWear)) : 0,
    activePressDiscountPct: raw.activePressDiscountPct ?? 0,
    nextScoutBonus: raw.nextScoutBonus ?? 0,
    grudgeTargetRivalId: raw.grudgeTargetRivalId ?? null,
    breachedSponsorIdsByRegion: raw.breachedSponsorIdsByRegion ?? {},
  };
}

function appendLog(log: readonly string[], entry: string): readonly string[] {
  return [entry, ...log].slice(0, 18);
}

/** Reads a PC's real PF2e modifier for a skill or Perception. */
export function getPcPaddockModifier(pc: CharacterSheet, skill: PaddockSkillKey): number {
  if (skill === 'perception') return pc.perception ?? 0;
  const entry = pc.skills?.[skill as SkillKey];
  return entry?.modifier ?? 0;
}

/** Evaluates a PF2e 4-degree skill check (nat 20 steps up, nat 1 steps down). */
export function resolvePf2eSkillCheck(
  pc: CharacterSheet,
  skill: PaddockSkillKey,
  dc: number,
  forcedD20?: number,
  circumstanceBonus = 0,
): PaddockRollSummary {
  const rawRoll =
    typeof forcedD20 === 'number'
      ? Math.max(1, Math.min(20, Math.round(forcedD20)))
      : Math.floor(Math.random() * 20) + 1;
  const modifier = getPcPaddockModifier(pc, skill) + circumstanceBonus;
  const total = rawRoll + modifier;

  // Step 1: base degree by margin vs DC
  let tier = 1; // 0=crit-fail, 1=fail, 2=success, 3=crit-success
  if (total >= dc + 10) tier = 3;
  else if (total >= dc) tier = 2;
  else if (total <= dc - 10) tier = 0;
  else tier = 1;

  // Step 2: natural 20 / natural 1 degree shift
  if (rawRoll === 20) tier = Math.min(3, tier + 1);
  if (rawRoll === 1) tier = Math.max(0, tier - 1);

  const degree: CheckDegree =
    tier === 3
      ? 'critical-success'
      : tier === 2
        ? 'success'
        : tier === 1
          ? 'failure'
          : 'critical-failure';

  return {
    pcId: pc.id,
    pcName: pc.name,
    skill,
    d20: rawRoll,
    modifier,
    total,
    dc,
    degree,
  };
}

/** Spend 1 Slot (short, -1 wear) or 2 Slots (overnight, clears all wear). */
export function performDowntimeRecovery(
  state: TournamentCareerState,
  kind: 'short' | 'overnight',
): { ok: boolean; reason?: string; state: TournamentCareerState } {
  const korrinDiscount = state.paddockState.activeCoachId === 'coach-korrin';
  const cost = kind === 'overnight' ? (korrinDiscount ? 1 : 2) : 1;
  if (state.paddockState.downtimeSlotsRemaining < cost) {
    return {
      ok: false,
      reason: `Needs ${cost} Downtime Slot${cost > 1 ? 's' : ''} (${state.paddockState.downtimeSlotsRemaining} left). Fight a bout or advance stop to refresh.`,
      state,
    };
  }

  const bramwellActive = state.paddockState.activeCoachId === 'coach-bramwell';
  const ironmarkActive = state.metaState.activeSponsorIds.includes('ironmark-armories');
  const wear = getBoutWearProfile(state);
  const healRatio = Math.max(0.45, (bramwellActive ? 0.8 : 0.65) - wear.shortHealPenaltyRatio);
  const shieldRepair = (bramwellActive ? 5 : 0) + (ironmarkActive ? 5 : 0);
  const nextWear = kind === 'overnight' ? 0 : Math.max(0, wear.tier - 1);

  const nextParty = state.party.map((pc) => {
    if (kind === 'overnight') {
      return {
        ...pc,
        currentHp: pc.maxHp,
        focusPointsCurrent: pc.focusPointsMax ?? pc.focusPointsCurrent,
        shield: pc.shield ? { ...pc.shield, currentHp: pc.shield.maxHp } : pc.shield,
      };
    }
    const missing = Math.max(0, pc.maxHp - pc.currentHp);
    const healed = Math.min(pc.maxHp, pc.currentHp + Math.ceil(missing * healRatio));
    const nextFocus =
      typeof pc.focusPointsMax === 'number'
        ? Math.min(pc.focusPointsMax, (pc.focusPointsCurrent ?? 0) + 1)
        : pc.focusPointsCurrent;
    const nextShield =
      pc.shield && shieldRepair > 0
        ? { ...pc.shield, currentHp: Math.min(pc.shield.maxHp, pc.shield.currentHp + shieldRepair) }
        : pc.shield;
    return {
      ...pc,
      currentHp: Math.max(1, healed),
      focusPointsCurrent: nextFocus,
      shield: nextShield,
    };
  });

  const note =
    kind === 'overnight'
      ? `Overnight Rest (${cost} slot${cost > 1 ? 's' : ''}): Full HP, Focus, Shields, and Fresh stamina restored.`
      : `10-Min Recovery (1 slot): Restored ${Math.round(healRatio * 100)}% missing HP, +1 Focus${shieldRepair > 0 ? `, +${shieldRepair} Shield HP` : ''}${wear.tier > 0 ? ', -1 Bout Wear' : ''}.`;

  return {
    ok: true,
    state: {
      ...state,
      party: nextParty,
      paddockState: {
        ...state.paddockState,
        downtimeSlotsRemaining: state.paddockState.downtimeSlotsRemaining - cost,
        boutWear: nextWear,
        recentLog: appendLog(state.paddockState.recentLog, note),
      },
      updatedAtIso: new Date().toISOString(),
    },
  };
}

/** Spend 1 Slot to scout a rival squad with a PF2e skill check. */
export function runSkillScoutingAction(
  state: TournamentCareerState,
  opts: {
    rivalId: string;
    pcId: string;
    skill: PaddockSkillKey;
    forcedD20?: number;
  },
): {
  ok: boolean;
  reason?: string;
  roll?: PaddockRollSummary;
  revealedCount?: number;
  falseLeadPlanted?: boolean;
  state: TournamentCareerState;
} {
  if (state.paddockState.downtimeSlotsRemaining < 1) {
    return { ok: false, reason: 'No Downtime Slots remaining before the next bout.', state };
  }
  const pc = state.party.find((p) => p.id === opts.pcId);
  if (!pc) return { ok: false, reason: 'Selected PC not found in active squad.', state };

  const dossier = dossiersRaw.rivalDossiers.find((d) => d.rivalId === opts.rivalId);
  if (!dossier) return { ok: false, reason: 'Unknown rival dossier.', state };

  const dc = getPf2eLevelDc(state.squadLevel);
  const scoutBonus = getTotalScoutingBonus(state);
  const roll = resolvePf2eSkillCheck(pc, opts.skill, dc, opts.forcedD20, scoutBonus);
  const receiptId = `scout:${opts.rivalId}:${state.appliedReceiptIds.length + 1}`;
  const vexExtra = state.paddockState.activeCoachId === 'coach-vex' && roll.degree === 'success';
  const scoutRes = recordScoutingAttempt(state.metaState, dossier, {
    saveId: state.saveId,
    campaignId: state.campaignId,
    receiptId,
    rivalId: opts.rivalId,
    degree: vexExtra ? 'critical-success' : roll.degree,
    skillUsed: opts.skill,
  });

  if (!scoutRes.ok) {
    return { ok: false, reason: scoutRes.reason, roll, state };
  }

  const revealedCount = scoutRes.revealedFactIds?.length ?? 0;
  const falseLeadPlanted = Boolean(scoutRes.falseLeadAdded);
  const degreeLabel = roll.degree.replace('-', ' ');
  const summaryLine =
    roll.degree === 'critical-success' || vexExtra
      ? `${pc.name} rolled ${roll.total} vs DC ${dc} (${degreeLabel}${vexExtra ? ' + Vex Scoutmaster' : ''}): unlocked ${revealedCount} verified tactic(s) and Counterplay!`
      : roll.degree === 'success'
        ? `${pc.name} rolled ${roll.total} vs DC ${dc} (${degreeLabel}): logged ${revealedCount} verified tactic.`
        : roll.degree === 'critical-failure'
          ? `${pc.name} rolled ${roll.total} vs DC ${dc} (${degreeLabel}): picked up an unverified paddock rumor.`
          : `${pc.name} rolled ${roll.total} vs DC ${dc} (${degreeLabel}): rivals spotted your watcher; no new intel.`;

  return {
    ok: true,
    roll,
    revealedCount,
    falseLeadPlanted,
    state: {
      ...state,
      metaState: scoutRes.state,
      appliedReceiptIds: [...state.appliedReceiptIds, receiptId],
      paddockState: {
        ...state.paddockState,
        downtimeSlotsRemaining: state.paddockState.downtimeSlotsRemaining - 1,
        nextScoutBonus: 0,
        recentLog: appendLog(state.paddockState.recentLog, summaryLine),
      },
      updatedAtIso: new Date().toISOString(),
    },
  };
}

/** Resolve the stop's 3-choice Travel Interlude (1 Downtime Slot). */
export function resolveActiveTravelInterlude(
  state: TournamentCareerState,
  choiceId: string,
): { ok: boolean; reason?: string; state: TournamentCareerState } {
  const interlude = chroniclesRaw.travelInterludes.find(
    (item) => item.regionId === state.activeRegionId,
  );
  if (!interlude) return { ok: false, reason: 'No travel interlude for this stop.', state };
  if (state.chronicleState.completedInterludeIds.includes(interlude.id)) {
    return { ok: false, reason: 'You already resolved this stop’s travel interlude.', state };
  }
  if (state.paddockState.downtimeSlotsRemaining < 1) {
    return { ok: false, reason: 'Needs 1 Downtime Slot to attend this paddock interlude.', state };
  }

  const res = resolveTravelInterlude(
    state.chronicleState,
    state.metaState,
    interlude,
    choiceId,
    { saveId: state.saveId, campaignId: state.campaignId },
  );
  if (!res.ok) return { ok: false, reason: res.reason, state };

  let nextMeta = res.circuitMetaState;
  const nextReceiptIds = [...state.appliedReceiptIds];
  if (res.scoutLeadRivalId) {
    const dossier = dossiersRaw.rivalDossiers.find((d) => d.rivalId === res.scoutLeadRivalId);
    const leadReceiptId = `interlude-scout:${interlude.id}:${res.scoutLeadRivalId}`;
    const leadRes = recordScoutingAttempt(nextMeta, dossier, {
      saveId: state.saveId,
      campaignId: state.campaignId,
      receiptId: leadReceiptId,
      rivalId: res.scoutLeadRivalId,
      degree: 'success',
      skillUsed: 'paddock-interlude',
    });
    if (leadRes.ok) {
      nextMeta = leadRes.state;
      if (!nextReceiptIds.includes(leadReceiptId)) nextReceiptIds.push(leadReceiptId);
    }
  }

  const choiceLabel = res.choice?.label ?? choiceId;
  const logLine = `Interlude — ${interlude.title}: ${choiceLabel}${res.scoutLeadRivalId ? ' (+1 rival intel)' : ''}.`;

  return {
    ok: true,
    state: {
      ...state,
      chronicleState: res.tourState,
      metaState: nextMeta,
      appliedReceiptIds: nextReceiptIds,
      paddockState: {
        ...state.paddockState,
        downtimeSlotsRemaining: state.paddockState.downtimeSlotsRemaining - 1,
        recentLog: appendLog(state.paddockState.recentLog, logLine),
      },
      updatedAtIso: new Date().toISOString(),
    },
  };
}

/** Resolve the stop's Gilded Ledger chapter (0 slots). */
export function resolveActiveStoryChapter(
  state: TournamentCareerState,
  choiceId: string,
): { ok: boolean; reason?: string; outcomeText?: string; state: TournamentCareerState } {
  const chapter = getStoryChapterForRegion(state.activeRegionId);
  if (state.paddockState.completedStoryRegionIds.includes(chapter.regionId)) {
    return { ok: false, reason: 'Story chapter already resolved for this stop.', state };
  }
  const choice = chapter.choices.find((c) => c.id === choiceId);
  if (!choice) return { ok: false, reason: 'Unknown story chapter choice.', state };

  let nextMeta = {
    ...state.metaState,
    crowdHype: Math.max(-2, Math.min(5, state.metaState.crowdHype + choice.hypeDelta)),
  };
  if (choice.targetRivalId && choice.heatDelta && nextMeta.rivals[choice.targetRivalId]) {
    const r = nextMeta.rivals[choice.targetRivalId];
    nextMeta = {
      ...nextMeta,
      rivals: {
        ...nextMeta.rivals,
        [choice.targetRivalId]: {
          ...r,
          rivalryHeat: Math.min(10, r.rivalryHeat + choice.heatDelta),
        },
      },
    };
  }

  const draftState: TournamentCareerState = {
    ...state,
    purseCp: state.purseCp + choice.purseDeltaCp,
    totalEarnedCp: state.totalEarnedCp + Math.max(0, choice.purseDeltaCp),
    metaState: nextMeta,
    paddockState: {
      ...state.paddockState,
      leagueIntegrity: Math.max(-10, Math.min(10, state.paddockState.leagueIntegrity + choice.integrityDelta)),
      ledgerClues: state.paddockState.ledgerClues + choice.cluesGained,
      completedStoryRegionIds: [...state.paddockState.completedStoryRegionIds, chapter.regionId],
      storyChoicesByRegion: {
        ...state.paddockState.storyChoicesByRegion,
        [chapter.regionId]: choice.id,
      },
      recentLog: appendLog(
        state.paddockState.recentLog,
        `${chapter.chapterTitle}: ${choice.outcomeText}`,
      ),
    },
    updatedAtIso: new Date().toISOString(),
  };

  const audited = enforceSponsorIntegrityFloors(draftState);
  return {
    ok: true,
    outcomeText:
      audited.terminatedIds.length > 0
        ? `${choice.outcomeText} (${audited.terminatedIds.join(', ')} terminated your contract over League Integrity!)`
        : choice.outcomeText,
    state: audited.state,
  };
}

/** Run the stop's City Signature Activity (1 slot, once per stop). */
export function runCitySignatureHook(
  state: TournamentCareerState,
  opts: { pcId: string; skill: PaddockSkillKey; forcedD20?: number },
): { ok: boolean; reason?: string; roll?: PaddockRollSummary; state: TournamentCareerState } {
  const hook = getCityHookForRegion(state.activeRegionId);
  if (state.paddockState.completedCityHookRegionIds.includes(hook.regionId)) {
    return { ok: false, reason: 'You already ran this city’s signature paddock activity.', state };
  }
  if (state.paddockState.downtimeSlotsRemaining < 1) {
    return { ok: false, reason: 'Needs 1 Downtime Slot for this city activity.', state };
  }
  if (!hook.allowedSkills.includes(opts.skill)) {
    return { ok: false, reason: `${opts.skill} is not an eligible skill for ${hook.title}.`, state };
  }
  const pc = state.party.find((p) => p.id === opts.pcId);
  if (!pc) return { ok: false, reason: 'Selected PC not found.', state };

  const dc = getPf2eLevelDc(state.squadLevel);
  const roll = resolvePf2eSkillCheck(pc, opts.skill, dc, opts.forcedD20);
  const succeeded = roll.degree === 'success' || roll.degree === 'critical-success';

  let nextParty = state.party;
  let nextPurseCp = state.purseCp;
  let nextTotalCp = state.totalEarnedCp;
  let nextMeta = state.metaState;
  let nextDiscount = { ...state.paddockState.shopDiscountPercentByRegion };
  let nextClues = state.paddockState.ledgerClues;

  if (succeeded) {
    if (hook.rewardKind === 'consumable') {
      const potionItem =
        state.squadLevel >= 12
          ? CIRCUIT_OUTFITTER_CATALOG.find((i) => i.id === 'healing-potion-greater')!
          : state.squadLevel >= 6
            ? CIRCUIT_OUTFITTER_CATALOG.find((i) => i.id === 'healing-potion-moderate')!
            : state.squadLevel >= 3
              ? CIRCUIT_OUTFITTER_CATALOG.find((i) => i.id === 'healing-potion-lesser')!
              : CIRCUIT_OUTFITTER_CATALOG.find((i) => i.id === 'healing-potion-minor')!;
      nextParty = state.party.map((member) =>
        member.id === pc.id ? applyOutfitterItemToPc(member, potionItem) : member,
      );
    } else if (hook.rewardKind === 'side-purse') {
      const bonusCp = Math.max(400, state.squadLevel * 500) * (roll.degree === 'critical-success' ? 2 : 1);
      nextPurseCp += bonusCp;
      nextTotalCp += bonusCp;
      nextMeta = { ...nextMeta, crowdHype: Math.min(5, nextMeta.crowdHype + 1) };
    } else if (hook.rewardKind === 'shop-discount') {
      nextDiscount[hook.regionId] = roll.degree === 'critical-success' ? 30 : 25;
    } else if (hook.rewardKind === 'hype-goodwill') {
      nextMeta = {
        ...nextMeta,
        crowdHype: Math.min(5, nextMeta.crowdHype + (roll.degree === 'critical-success' ? 2 : 1)),
      };
    } else if (hook.rewardKind === 'squad-recovery') {
      nextParty = state.party.map((member) => ({
        ...member,
        currentHp: member.maxHp,
        focusPointsCurrent: member.focusPointsMax ?? member.focusPointsCurrent,
        shield: member.shield ? { ...member.shield, currentHp: member.shield.maxHp } : member.shield,
      }));
    } else if (hook.rewardKind === 'scout-intel') {
      const region = regionsRaw.find((r) => r.id === state.activeRegionId);
      const featuredRivalId = region?.featuredTeamIds?.[0];
      if (featuredRivalId) {
        const dossier = dossiersRaw.rivalDossiers.find((d) => d.rivalId === featuredRivalId);
        const scoutRes = recordScoutingAttempt(nextMeta, dossier, {
          saveId: state.saveId,
          campaignId: state.campaignId,
          receiptId: `city-hook:${hook.regionId}:${featuredRivalId}`,
          rivalId: featuredRivalId,
          degree: roll.degree,
          skillUsed: opts.skill,
        });
        if (scoutRes.ok) nextMeta = scoutRes.state;
      }
    } else if (hook.rewardKind === 'ledger-clue') {
      nextClues += roll.degree === 'critical-success' ? 2 : 1;
    }
  }

  const logEntry = `${hook.title} (${pc.name} ${roll.total} vs DC ${dc}): ${
    succeeded ? hook.successNote : hook.failureNote
  }`;

  return {
    ok: true,
    roll,
    state: {
      ...state,
      party: nextParty,
      purseCp: nextPurseCp,
      totalEarnedCp: nextTotalCp,
      metaState: nextMeta,
      paddockState: {
        ...state.paddockState,
        downtimeSlotsRemaining: state.paddockState.downtimeSlotsRemaining - 1,
        ledgerClues: nextClues,
        completedCityHookRegionIds: [...state.paddockState.completedCityHookRegionIds, hook.regionId],
        shopDiscountPercentByRegion: nextDiscount,
        recentLog: appendLog(state.paddockState.recentLog, logEntry),
      },
      updatedAtIso: new Date().toISOString(),
    },
  };
}

/** Returns live visible dossier, rivalry tier, and story beat for a rival. */
export function getLiveRivalView(state: TournamentCareerState, rivalId: string) {
  const dossierDef = dossiersRaw.rivalDossiers.find((d) => d.rivalId === rivalId);
  const visible = dossierDef ? getVisibleRivalDossier(state.metaState, dossierDef, rivalId) : null;
  const rivalMeta = state.metaState.rivals[rivalId];
  const tier = rivalMeta ? getRivalryStage(rivalMeta.rivalryHeat, rivalMeta.boutsFought) : 'untested';
  const arcBeat = resolveRivalArcBeat(state.mediaState, rivalId, state.squadLevel, tier, mediaRaw);
  return {
    visible,
    rivalryTier: tier,
    arcBeat: arcBeat.ok ? arcBeat : null,
  };
}

export function getLiveCareerChronicles(state: TournamentCareerState) {
  const accolades = evaluateHallOfFameAccolades(
    state.chronicleState,
    state.metaState,
    chroniclesRaw.hallOfFameAccolades,
  );
  const activeInterlude =
    chroniclesRaw.travelInterludes.find((i) => i.regionId === state.activeRegionId) ?? null;
  const activePress =
    mediaRaw.regionalPressConferences.find((p) => p.regionId === state.activeRegionId) ?? null;
  const activeStory = getStoryChapterForRegion(state.activeRegionId);
  const activeCityHook = getCityHookForRegion(state.activeRegionId);

  return {
    accolades,
    activeInterlude,
    interludeCompleted: activeInterlude
      ? state.chronicleState.completedInterludeIds.includes(activeInterlude.id)
      : false,
    activePress,
    pressCompleted: state.mediaState.completedPressRegions.includes(state.activeRegionId),
    pressStances: mediaRaw.pressStances,
    activeStory,
    storyCompleted: state.paddockState.completedStoryRegionIds.includes(activeStory.regionId),
    activeCityHook,
    cityHookCompleted: state.paddockState.completedCityHookRegionIds.includes(activeCityHook.regionId),
    formatBriefings: mediaRaw.formatCornerBriefings,
    broadsheetArchive: state.mediaState.broadsheetArchive,
    regionalTrophies: state.mediaState.regionalTrophies,
  };
}

export function getCornerBriefingForFormat(state: TournamentCareerState, formatId: string) {
  const res = prepareFormatBriefing(state.mediaState, formatId, mediaRaw);
  return res.ok ? res.briefing : null;
}
