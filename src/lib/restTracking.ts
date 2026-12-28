import {investmentLimit} from './rules/imports/wornItemModifiers';
import {specializedFamiliarGrant} from './characterCompanionStats';
import {effectiveExplorationSkillRank} from './rules/integration/temporaryMutagenSkills';
/**
 * In-game time for rests: 10-minute rests (Refocus, Treat Wounds, Repair) and the nightly
 * rest with daily preparations. Kept per session; a session starts on a fresh day with
 * daily preparations already done.
 */
import type { CharacterSheet, ImportedFeat, RestAvailability, SessionNode } from '../types/pf2e';
import { ownsFastRecovery } from './rules/exploration/generalFeatRecovery';
import { ancestryIdentity } from './ancestryFeatSlots';
import {canUseNaturalMedicine} from './rules/exploration/medicineFeats';
import {canAttemptSkillAction} from './rules/exploration/skillActionAccess';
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
  /** Individual awake clocks after separately committed downtime recovery. */
  awakeMinutesByPc?:Record<string,number>;
  shortRestsToday: number;
  /** When each PC last began Treat Wounds (legacy saves stored completion time). */
  treatWoundsAt: Record<string, number>;
  /** Per patient and medic expiry on the existing session clock. Missing legacy values remain day-scoped. */
  forensicMedicineUntil?: Record<string,number>;
  /** Absolute expiry for new treatments, independent of which medic next attempts treatment. */
  treatWoundsUntil?: Record<string, number>;
  /** Patient-owned daily limit for Unusual Treatment, independent of medic. */
  unusualTreatmentUntil?: Record<string,number>;
  /** Patient → medic → absolute six-second tick of one-hour Battle Medicine expiry. */
  battleMedicineUntilTick?: Record<string, Record<string, number>>;
  log: RestLogEntry[];
}

export const FATIGUE_WARNING_MINUTES = 14 * 60;
/** PF2e Remastered: going 16 hours without an 8-hour rest makes characters Fatigued. */
export const FATIGUE_THRESHOLD_MINUTES = 16 * 60;
/** Prevents back-to-back 8-hour rests immediately after Daily Preparations unless at an explicit overnight camp. */
export const DAILY_REST_MIN_ELAPSED_MINUTES = 60;

export interface ResolvedNodeRestRules {
  availability: RestAvailability;
  maxShortRests: number | null;
  reason: string;
  recommendLongRest: boolean;
}

export function newRestClock(): RestClock {
  return { day: 1, totalMinutes: 0, minutesSinceDailyPrep: 0, shortRestsToday: 0, treatWoundsAt: {}, log: [] };
}

const MAX_LOG = 40;

function withLog(clock: RestClock, kind: RestLogEntry['kind'], text: string): RestClock {
  return { ...clock, log: [{ at: clock.totalMinutes, day: clock.day, kind, text }, ...clock.log].slice(0, MAX_LOG) };
}

/** The minute fields are UI projections of integer six-second game ticks.
 * Normalize before arithmetic so repeated short combats cannot accumulate
 * floating-point error or shift immunity boundaries. */
export function gameTimeTicks(minutes:number):number{
 const ticks=minutes*10,rounded=Math.round(ticks);
 if(!Number.isFinite(minutes)||minutes<0||!Number.isSafeInteger(rounded)||Math.abs(ticks-rounded)>1e-7)throw new RangeError('Invalid game-time tick');
 return rounded;
}
export function encounterMinutes(rounds:number):number{
 if(!Number.isSafeInteger(rounds)||rounds<1)throw new RangeError('Invalid encounter round count');
 return rounds/10;
}
export function advanceMinutes(clock: RestClock, minutes: number, note?: string): RestClock {
  const delta=gameTimeTicks(minutes),total=gameTimeTicks(clock.totalMinutes)+delta,awake=gameTimeTicks(clock.minutesSinceDailyPrep)+delta;
  if(!Number.isSafeInteger(total)||!Number.isSafeInteger(awake))throw new RangeError('Game time overflow');
  const next: RestClock = {
    ...clock,
    totalMinutes: total/10,
    minutesSinceDailyPrep: awake/10,
    ...(clock.awakeMinutesByPc?{awakeMinutesByPc:Object.fromEntries(Object.entries(clock.awakeMinutesByPc).map(([id,value])=>{const ticks=gameTimeTicks(value)+delta;if(!Number.isSafeInteger(ticks))throw RangeError('Individual game time overflow');return [id,ticks/10];}))}:{})
  };
  return note ? withLog(next, 'note', note) : next;
}

/** A 10-minute rest (Refocus, Repair, Treat Wounds, catching breath). */
export function takeShortRest(clock: RestClock, text: string, minutes:0.1|1|10|5.1|6|15=10): RestClock {
  if(![.1,1,10,5.1,6,15].includes(minutes))throw new RangeError('Unsupported recovery duration');
  const next = advanceMinutes(clock, minutes);
  return withLog({ ...next, shortRestsToday: next.shortRestsToday + 1 }, 'short', text);
}

type MedicinePractitioner=Pick<CharacterSheet,'skills'|'feats'>&Partial<Pick<CharacterSheet,'id'|'level'|'attributes'|'persistentConditions'>>;
function hasMedicineFeat(medic:MedicinePractitioner,name:string):boolean {
  return (medic.feats??[]).some(f=>normalizeRulesName(f.name)===name);
}
export function treatWoundsImmunityMinutes(medic:MedicinePractitioner):number {
  return (effectiveExplorationSkillRank(medic,'medicine')??0)>=4&&hasMedicineFeat(medic,'continual recovery')?10:60;
}
export function wardMedicCapacity(medic:MedicinePractitioner):number {
  const rank=effectiveExplorationSkillRank(medic,'medicine')??0;
  if(!canAttemptSkillAction(medic,effectiveExplorationSkillRank(medic,'medicine'),2))return 0;
  if(rank<4||!hasMedicineFeat(medic,'ward medic'))return 1;
  return rank>=8?8:rank>=6?4:2;
}
/** Validate all selected targets before rolling or spending the single activity. */
export function canTreatWoundsTargets(clock:RestClock,medic:MedicinePractitioner,patientIds:readonly string[],skill:'medicine'|'nature'='medicine'):boolean {
  const capacity=skill==='nature'?(canUseNaturalMedicine(medic,effectiveExplorationSkillRank(medic,'nature')??0)?1:0):wardMedicCapacity(medic);
  return patientIds.length>0&&patientIds.length<=capacity&&
    new Set(patientIds).size===patientIds.length&&patientIds.every(id=>!!id&&treatWoundsCooldown(clock,id)===0);
}
export function logTreatWounds(clock: RestClock, patientId: string, text: string, startedAt=clock.totalMinutes, immunityMinutes=60): RestClock {
  if(gameTimeTicks(startedAt)>gameTimeTicks(clock.totalMinutes)||![10,60].includes(immunityMinutes))throw new RangeError('Invalid Treat Wounds timing');
  return withLog({ ...clock, treatWoundsAt: { ...clock.treatWoundsAt, [patientId]: startedAt },
    treatWoundsUntil:{...clock.treatWoundsUntil,[patientId]:(gameTimeTicks(startedAt)+gameTimeTicks(immunityMinutes))/10} }, 'treat', text);
}

/** Minutes until a PC can benefit from Treat Wounds again (0 = now). */
export function unusualTreatmentAvailable(clock:RestClock,patientId:string):boolean{
 return !!patientId&&gameTimeTicks(clock.unusualTreatmentUntil?.[patientId]??0)<=gameTimeTicks(clock.totalMinutes);
}
export function recordUnusualTreatment(clock:RestClock,patientId:string):RestClock{
 if(!unusualTreatmentAvailable(clock,patientId))return clock;
 return {...clock,unusualTreatmentUntil:{...clock.unusualTreatmentUntil,[patientId]:(gameTimeTicks(clock.totalMinutes)+14400)/10}};
}
export function treatWoundsCooldown(clock: RestClock, patientId: string): number {
  const at = clock.treatWoundsAt[patientId];
  if (at === undefined) return 0;
  return Math.max(0,gameTimeTicks(clock.treatWoundsUntil?.[patientId]??at+60)-gameTimeTicks(clock.totalMinutes))/10;
}

const forensicKey=(patientId:string,medicId:string)=>JSON.stringify([patientId,medicId]);
export function battleMedicineActive(clock:RestClock,patientId:string,medicId:string):boolean{
 const until=clock.forensicMedicineUntil?.[forensicKey(patientId,medicId)];
 return until===undefined||gameTimeTicks(clock.totalMinutes)<gameTimeTicks(until);
}
/** Record only newly acquired immunity, not carry-over immunity. The scene clock
 * uses six-second rounds; this older day-scoped adapter uses completion conservatively. */
export function recordForensicMedicine(clock:RestClock,previous:Record<string,string[]>,next:Record<string,string[]>,party:readonly Pick<CharacterSheet,'id'|'className'|'subclass'>[],encounterStartMinutes=clock.totalMinutes):RestClock{
 const until={...clock.forensicMedicineUntil};
 const forensicIds=new Set(party.filter(pc=>pc.className.trim().toLowerCase()==='investigator'&&pc.subclass?.trim().toLowerCase()==='forensic medicine').map(pc=>pc.id));
 for(const [patient,medics] of Object.entries(next))for(const medic of medics){
  if(forensicIds.has(medic)&&(!(previous[patient]??[]).includes(medic)||!battleMedicineActive({...clock,totalMinutes:encounterStartMinutes},patient,medic)))until[forensicKey(patient,medic)]=(gameTimeTicks(clock.totalMinutes)+600)/10;
 }
 return {...clock,forensicMedicineUntil:until};
}

/** Player Core: daily preparations take 1 hour after the 8-hour rest. */
export const DAILY_PREPARATION_MINUTES = 60;
/** 8 hours of rest, then 1 hour of daily preparations: a new day begins. */
export function takeDailyRest(clock: RestClock, text: string): RestClock {
  const slept = advanceMinutes(clock, 8 * 60 + DAILY_PREPARATION_MINUTES);
  return withLog(
    { ...slept, day: slept.day + 1, minutesSinceDailyPrep: 0, ...(slept.awakeMinutesByPc?{awakeMinutesByPc:Object.fromEntries(Object.keys(slept.awakeMinutesByPc).map(id=>[id,0]))}:{}), shortRestsToday: 0, treatWoundsAt: {}, forensicMedicineUntil: {}, treatWoundsUntil: {}, unusualTreatmentUntil:{}, battleMedicineUntilTick: {} },
    'daily',
    text
  );
}

export function isFatiguedFromAwakeTime(clock: RestClock,pcId?:string): boolean {
  return (pcId===undefined?clock.minutesSinceDailyPrep:clock.awakeMinutesByPc?.[pcId]??clock.minutesSinceDailyPrep) >= FATIGUE_THRESHOLD_MINUTES;
}

/** One creature got a full night's rest without the night: only their own awake clock starts over. */
export function wakeRested(clock:RestClock,pcId:string,partyIds:readonly string[]):RestClock{
 const awakeMinutesByPc=Object.fromEntries(partyIds.map(id=>[id,id===pcId?0:clock.awakeMinutesByPc?.[id]??clock.minutesSinceDailyPrep]));
 return {...clock,awakeMinutesByPc,minutesSinceDailyPrep:Math.max(0,...Object.values(awakeMinutesByPc))};
}

export function resolveNodeRestRules(node: SessionNode): ResolvedNodeRestRules {
  if (node.type === 'debrief') {
    return { availability: 'none', maxShortRests: 0, reason: 'Session complete.', recommendLongRest: false };
  }
  if (node.type === 'downtime') {
    return {
      availability: 'full',
      maxShortRests: null,
      reason: 'Safe leave between expeditions — full rest and daily preparations are available.',
      recommendLongRest: false,
    };
  }

  let defaultAvailability: RestAvailability = 'short_only';
  let defaultMaxShortRests: number | null = null;
  let defaultReason =
    'Active field scene — 10-minute recovery activities (Treat Wounds, Refocus, Repair) are available; secure a safe camp for an 8-hour rest.';

  if (node.type === 'chase') {
    defaultAvailability = 'none';
    defaultMaxShortRests = 0;
    defaultReason = 'Active pursuit — no time to stop and rest until the chase resolves.';
  } else if (node.type === 'influence') {
    defaultAvailability = 'none';
    defaultMaxShortRests = 0;
    defaultReason = 'Social rounds tick in real time — finish the parley before taking a rest.';
  } else if (node.type === 'infiltration') {
    defaultAvailability = 'short_only';
    defaultMaxShortRests = 1;
    defaultReason = 'Active covert infiltration — at most one 10-minute breather in cover before patrols sweep the compound.';
  } else if (node.type === 'hub') {
    defaultAvailability = 'short_only';
    defaultReason = 'Timed investigation window — take 10-minute rests between leads, but there is no time for an 8-hour camp.';
  } else if (node.type === 'combat') {
    defaultAvailability = node.allowPostCombatRecovery === false ? 'none' : 'short_only';
    defaultReason =
      node.allowPostCombatRecovery === false
        ? 'Immediate action — no recovery window before the next scene.'
        : 'Hostile ground — catch your breath with 10-minute rests (Treat Wounds, Refocus, Repair) before engaging.';
  } else if (node.type === 'conversation') {
    defaultAvailability = 'full';
    defaultReason = 'Safe briefing or parley — both 10-minute rests and overnight rest are possible here.';
  }

  const availability = node.restAvailability ?? defaultAvailability;
  const maxShortRests = node.maxShortRests !== undefined ? node.maxShortRests : availability === 'none' ? 0 : defaultMaxShortRests;
  const reason = node.restReason ?? defaultReason;
  const recommendLongRest = Boolean(node.recommendLongRest && availability === 'full');
  return { availability, maxShortRests, reason, recommendLongRest };
}

export function canTakeShortRestNow(
  shortRestsAtScene: number,
  rules: ResolvedNodeRestRules
): { allowed: boolean; remaining: number | null; reason?: string } {
  if (rules.availability === 'none') {
    return { allowed: false, remaining: 0, reason: rules.reason };
  }
  if (rules.maxShortRests !== null) {
    const remaining = Math.max(0, rules.maxShortRests - shortRestsAtScene);
    if (remaining <= 0) {
      return {
        allowed: false,
        remaining: 0,
        reason: `Time window spent (${rules.maxShortRests * 10} min max here) — press onward before the clock runs out!`,
      };
    }
    return { allowed: true, remaining };
  }
  return { allowed: true, remaining: null };
}

export function canTakeDailyRestNow(
  clock: RestClock,
  rules: ResolvedNodeRestRules
): { allowed: boolean; reason?: string } {
  if (rules.availability !== 'full') {
    return { allowed: false, reason: rules.reason };
  }
  if (!rules.recommendLongRest && clock.minutesSinceDailyPrep < DAILY_REST_MIN_ELAPSED_MINUTES) {
    return {
      allowed: false,
      reason: 'Daily preparations were just completed — PF2e only allows one 8-hour rest & daily prep per day.',
    };
  }
  return { allowed: true };
}

export function formatDuration(minutes: number): string {
  const seconds=gameTimeTicks(minutes)*6;
  const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60;
  return [h?`${h} h`:'',m?`${m} min`:'',s?`${s} sec`:''].filter(Boolean).join(' ')||'0 min';
}

type HillockPatient = Pick<CharacterSheet,'level'> & Partial<Pick<CharacterSheet,'ancestry'|'heritage'>>;
 /** Pinned Hillock Halfling heritage Mj7uHxxVkRUlOFwJ. Exact pairing only. */
export function hillockHealingBonus(pc:HillockPatient):number {
  return ancestryIdentity(pc.ancestry??'')==='halfling'&&ancestryIdentity(pc.heritage??'')==='hillock halfling'&&
    Number.isSafeInteger(pc.level)&&pc.level>=1&&pc.level<=20?pc.level:0;
}
/** The snack is an explicit player/GM choice; never grant extra healing on a failed treatment. */
export function hillockTreatWoundsBonus(pc:HillockPatient,degree:string,snack=false):number {
  return snack&&(degree==='success'||degree==='criticalSuccess')?hillockHealingBonus(pc):0;
}
/** Hit Points regained from a full night's rest: Constitution modifier (minimum 1) × level, plus reviewed heritage benefits. */
export function dreamMayRest(pc:Partial<Pick<CharacterSheet,'heritage'|'feats'>>):boolean{
 return ancestryIdentity(pc.heritage??'')==='changeling'&&!!pc.feats?.some(f=>f.category==='Ancestry'&&f.slot==='Ancestry Feat 1'&&f.level===1&&normalizeRulesName(f.name)==='dream may');
}
export function nightlyConditionReduction(pc:Partial<Pick<CharacterSheet,'heritage'|'feats'>>):number{return dreamMayRest(pc)?2:1;}
export function nightlyRestHp(pc: Pick<CharacterSheet, 'level' | 'attributes'> & HillockPatient & Partial<Pick<CharacterSheet,'feats'>>): number {
  return Math.max(1, pc.attributes?.con ?? 0) * Math.max(1, pc.level)*Math.max(nightlyConditionReduction(pc),ownsFastRecovery(pc)?2:1)+hillockHealingBonus(pc);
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
  /** Offer only spellshape feats. */
  spellshapeOnly?: true;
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
  // Experimental Spellshaping (class-features:89zWKD2CN7nRu2xp).
  if (pc.className === 'Wizard' && pc.wizardThesis === 'Experimental Spellshaping' && pc.level >= 4) {
    const maxFeatLevel = Math.floor(pc.level / 2);
    featChoices.push({
      id: 'experimental-spellshaping',
      label: 'Experimental Spellshaping',
      description: `Choose one wizard spellshape feat of level ${maxFeatLevel} or lower. You can use it until your next daily preparations.`,
      className: 'wizard',
      maxFeatLevel,
      spellshapeOnly: true,
    });
  }

  const reminders: string[] = [`Invest up to ${investmentLimit(pc)} worn magic items.`];
  if ((pc.focusPointsMax ?? 0) > 0) reminders.push('Focus Points refill to full.');
  if (preparedCasters.length || spontaneousCasters.length) reminders.push('All spell slots come back.');
  const familiarIndex = (pc.companions ?? []).findIndex((c) => c.kind === 'familiar');
  const familiarAbilityCount = familiarAbilityCountFor(pc);
  if (familiarIndex < 0 && (hasAny(pc, ['familiar', 'enhanced familiar']) || !!specializedFamiliarGrant(pc))) {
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
 * Daily selectable abilities, not the familiar's inherent or permanent
 * abilities. Specialized familiars replace the ordinary two-choice base;
 * their enhancement requires the original familiar feat.
 */
export function familiarAbilityCountFor(pc: CharacterSheet): number {
  const grant=specializedFamiliarGrant(pc);
  if (grant && grant.subtype!=='Alchemical') return grant.selectable;
  // Incredible Familiar: a base of six instead of Enhanced Familiar's four.
  let n = pc.level >= 8 && hasAny(pc, ['incredible familiar']) ? 6 : hasAny(pc, ['enhanced familiar']) ? 4 : 2;
  if (pc.className.toLowerCase() === 'witch' || pc.className==='Wizard'&&pc.wizardThesis==='Improved Familiar Attunement') n += 1 + [6, 12, 18].filter((l) => pc.level >= l).length;
  return n;
}

/** Swaps the feat held by a daily choice. Passing null removes it. */
export function setDailyChoiceFeat(feats: ImportedFeat[], choiceId: string, feat: ImportedFeat | null): ImportedFeat[] {
  const rest = feats.filter((f) => f.dailyChoice !== choiceId);
  return feat ? [...rest, { ...feat, dailyChoice: choiceId }] : rest;
}

/** Expired entries are omitted, never restarted by entering a new battle. */
export function battleMedicineEncounterRounds(clock:RestClock,patientId:string):Record<string,number>{
 const start=gameTimeTicks(clock.totalMinutes);
 return Object.fromEntries(Object.entries(clock.battleMedicineUntilTick?.[patientId]??{})
  .filter(([,tick])=>Number.isSafeInteger(tick)&&tick>start)
  .map(([medic,tick])=>[medic,tick-start+1]));
}
/** Preserve the actual use round, not the encounter's finish time. */
export function settleBattleMedicineClock(clock:RestClock,encounterStartMinute:number,expiries:Record<string,Record<string,number>>):RestClock{
 const start=gameTimeTicks(encounterStartMinute),now=gameTimeTicks(clock.totalMinutes);
 if(!Number.isSafeInteger(start)||start<0||start>now)throw Error('Invalid encounter start');
 const result={...clock.battleMedicineUntilTick};
 for(const [patient,medics] of Object.entries(expiries)){
  result[patient]=Object.fromEntries(Object.entries(medics).flatMap(([medic,round])=>{
   const tick=start+round-1;
   return Number.isSafeInteger(round)&&round>0&&tick>now?[[medic,tick] as const]:[];
  }));
 }
 return {...clock,battleMedicineUntilTick:result};
}
