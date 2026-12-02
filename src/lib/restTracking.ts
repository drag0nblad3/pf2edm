/**
 * In-game time for rests: 10-minute rests (Refocus, Treat Wounds, Repair) and the nightly
 * rest with daily preparations. Kept per session; a session starts on a fresh day with
 * daily preparations already done.
 */
import type { CharacterSheet, ImportedFeat } from '../types/pf2e';
import { normalizeRulesName } from './pf2eRulesCompendium';
import { isPreparedCaster, isSpontaneousCaster } from './spellcasting';

export interface RestLogEntry {
  /** Minutes since the session started. */
  at: number;
  day: number;
  kind: 'short' | 'daily' | 'treat' | 'note';
  text: string;
}

export interface RestClock {
  day: number;
  /** Minutes since the session began. */
  totalMinutes: number;
  /** Minutes since the last daily preparations (or session start). */
  minutesSinceDailyPrep: number;
  shortRestsToday: number;
  /** Start of each PC's last treatment (legacy saves used the end time). */
  treatWoundsAt: Record<string, number>;
  /** Optional per-patient immunity end; old saves fall back to the original hour. */
  treatWoundsUntil?: Record<string, number>;
  log: RestLogEntry[];
}

export function newRestClock(): RestClock {
  return { day: 1, totalMinutes: 0, minutesSinceDailyPrep: 0, shortRestsToday: 0, treatWoundsAt: {}, log: [] };
}

const MAX_LOG = 40;

function withLog(clock: RestClock, kind: RestLogEntry['kind'], text: string): RestClock {
  return { ...clock, log: [{ at: clock.totalMinutes, day: clock.day, kind, text }, ...clock.log].slice(0, MAX_LOG) };
}

export function advanceMinutes(clock: RestClock, minutes: number): RestClock {
  return {
    ...clock,
    totalMinutes: clock.totalMinutes + minutes,
    minutesSinceDailyPrep: clock.minutesSinceDailyPrep + minutes,
  };
}

/** A 10-minute rest (Refocus, Repair, Treat Wounds, catching breath). */
export function takeShortRest(clock: RestClock, text: string): RestClock {
  const next = advanceMinutes(clock, 10);
  return withLog({ ...next, shortRestsToday: next.shortRestsToday + 1 }, 'short', text);
}

/** Treatment takes 10 minutes, included in (not added to) immunity. */
export function logTreatWounds(clock: RestClock, patientId: string, text: string, continualRecovery = false): RestClock {
  const start = clock.totalMinutes - 10;
  const until = start + (continualRecovery ? 10 : 60);
  return withLog({
    ...clock,
    treatWoundsAt: { ...clock.treatWoundsAt, [patientId]: start },
    treatWoundsUntil: { ...clock.treatWoundsUntil, [patientId]: until },
  }, 'treat', text);
}

/** Minutes until a PC can benefit from Treat Wounds again (0 = now). */
export function treatWoundsCooldown(clock: RestClock, patientId: string): number {
  const at = clock.treatWoundsAt[patientId];
  if (at === undefined) return 0;
  return Math.max(0, (clock.treatWoundsUntil?.[patientId] ?? at + 60) - clock.totalMinutes);
}

export function hasContinualRecovery(pc: CharacterSheet): boolean {
  return (pc.skills?.medicine?.profRank ?? 0) >= 4 && hasAny(pc, ['continual recovery']);
}

/** 8 hours of rest, then daily preparations: a new day begins. */
export function takeDailyRest(clock: RestClock, text: string): RestClock {
  const slept = advanceMinutes(clock, 8 * 60);
  return withLog(
    { ...slept, day: slept.day + 1, minutesSinceDailyPrep: 0, shortRestsToday: 0, treatWoundsAt: {}, treatWoundsUntil: {} },
    'daily',
    text
  );
}

export function logTimedActivity(clock: RestClock, minutes: number, text: string): RestClock {
  return withLog(advanceMinutes(clock, minutes), 'note', text);
}

export function formatDuration(minutes: number): string {
  const seconds = Math.max(0, Math.ceil(minutes * 60 - 1e-7));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor(seconds % 3600 / 60);
  const sec = seconds % 60;
  return [h ? `${h} h` : '', m ? `${m} min` : '', sec ? `${sec} sec` : ''].filter(Boolean).join(' ') || '0 min';
}

export function formatClock(clock: RestClock): string {
  return `Day ${clock.day} · ${formatDuration(clock.minutesSinceDailyPrep)} since daily preparations`;
}

/** Hit Points regained from a full night's rest: Constitution modifier (minimum 1) × level. */
export function nightlyRestHp(pc: Pick<CharacterSheet, 'level' | 'attributes'>): number {
  return Math.max(1, pc.attributes?.con ?? 0) * Math.max(1, pc.level);
}

// ---------------------------------------------------------------------------
// What can change at daily preparations
// ---------------------------------------------------------------------------

export interface DailyFeatChoice {
  /** Stable key stored on the chosen feat's `dailyChoice`. */
  id: string;
  label: string;
  description: string;
  /** Picker limits. */
  className?: string;
  maxFeatLevel: number;
}

export interface DailyPrepOptions {
  /** Index of the familiar in pc.companions, or -1. */
  familiarIndex: number;
  /** Familiar/master abilities to choose each day. */
  familiarAbilityCount: number;
  preparedCasters: number[];
  spontaneousCasters: number[];
  featChoices: DailyFeatChoice[];
  reminders: string[];
}

function hasAny(pc: CharacterSheet, names: string[]): boolean {
  const owned = new Set([...(pc.feats ?? []).map((f) => normalizeRulesName(f.name)), ...(pc.specials ?? []).map(normalizeRulesName)]);
  return names.some((n) => owned.has(n) || [...owned].some((o) => o.startsWith(`${n} (`)));
}

/** Everything a character may change or refresh after a night's rest. */
export function dailyPrepOptionsFor(pc: CharacterSheet): DailyPrepOptions {
  const preparedCasters: number[] = [];
  const spontaneousCasters: number[] = [];
  (pc.spellcasters ?? []).forEach((sc, i) => {
    if (isPreparedCaster(sc)) preparedCasters.push(i);
    else if (isSpontaneousCaster(sc)) spontaneousCasters.push(i);
  });

  const cls = pc.className.toLowerCase();
  const featChoices: DailyFeatChoice[] = [];
  if ((cls === 'fighter' && pc.level >= 9) || hasAny(pc, ['combat flexibility'])) {
    featChoices.push({
      id: 'combat-flexibility',
      label: 'Combat Flexibility',
      description: 'Choose one fighter feat of 8th level or lower that you don’t have. You can use it until your next daily preparations.',
      className: 'fighter',
      maxFeatLevel: 8,
    });
  }
  if ((cls === 'fighter' && pc.level >= 15) || hasAny(pc, ['improved combat flexibility'])) {
    featChoices.push({
      id: 'improved-combat-flexibility',
      label: 'Improved Combat Flexibility',
      description: 'Choose a second fighter feat, of 14th level or lower.',
      className: 'fighter',
      maxFeatLevel: 14,
    });
  }

  const reminders: string[] = ['Invest up to 10 worn magic items.'];
  if ((pc.focusPointsMax ?? 0) > 0) reminders.push('Focus Points refill to full.');
  if (preparedCasters.length || spontaneousCasters.length) reminders.push('All spell slots come back.');
  const familiarIndex = (pc.companions ?? []).findIndex((c) => c.kind === 'familiar');
  const familiarAbilityCount = familiarAbilityCountFor(pc);
  if (familiarIndex < 0 && hasAny(pc, ['familiar', 'enhanced familiar'])) {
    reminders.push('Choose your familiar’s abilities for the day (add the familiar on the roster to track them here).');
  }
  if (cls === 'wizard') reminders.push('Wizard: your arcane bond (Drain Bonded Item) is usable again.');
  if (cls === 'alchemist') reminders.push('Alchemist: make your daily alchemical items with Advanced Alchemy (versatile vials refill automatically).');
  else if (hasAny(pc, ['alchemist dedication'])) reminders.push('Alchemist Dedication: make your daily alchemical items.');
  if (cls === 'exemplar') reminders.push('Exemplar: choose which ikon holds your divine spark.');
  if (cls === 'cleric') reminders.push('Cleric: Divine Font slots can only hold heal or harm.');
  if ((pc.equipment ?? []).some((e) => /\bwand\b/i.test(e))) reminders.push('Wands can be cast once again today.');

  return { familiarIndex, familiarAbilityCount, preparedCasters, spontaneousCasters, featChoices, reminders };
}

/**
 * Familiar abilities chosen each day: 2, +2 with Enhanced Familiar, and a witch's familiar
 * gets 1 more at 1st level and another at 6th, 12th and 18th.
 */
export function familiarAbilityCountFor(pc: CharacterSheet): number {
  let n = 2;
  if (hasAny(pc, ['enhanced familiar'])) n += 2;
  if (pc.className.toLowerCase() === 'witch') n += 1 + [6, 12, 18].filter((l) => pc.level >= l).length;
  return n;
}

/** Swaps the feat held by a daily choice. Passing null removes it. */
export function setDailyChoiceFeat(feats: ImportedFeat[], choiceId: string, feat: ImportedFeat | null): ImportedFeat[] {
  const rest = feats.filter((f) => f.dailyChoice !== choiceId);
  return feat ? [...rest, { ...feat, dailyChoice: choiceId }] : rest;
}
