import {
  CharacterNote,
  CharacterSheet,
  FlagGate,
  ReflectionQuestionSpec,
  SessionModule,
  StoryChoiceRecord,
  StoryChoiceSpec,
} from '../types/pf2e';

/**
 * Role-play choice tracking.
 *
 * Every StoryChoiceSpec the party picks becomes a StoryChoiceRecord (kept in
 * campaign.choiceLog) and a world flag of the form `choice:<id>:<value>`.
 * Because it is an ordinary world flag, any later session can gate dialogue
 * options, downtime vignettes, reflection questions or map waypoints on it with
 * the usual requiresFlag / requiresAnyFlag / hiddenIfAnyFlag fields.
 */

export const CHOICE_FLAG_PREFIX = 'choice:';

export function choiceFlag(choiceId: string, value: string): string {
  return `${CHOICE_FLAG_PREFIX}${choiceId}:${value}`;
}

export function isChoiceFlag(flag: string): boolean {
  return flag.startsWith(CHOICE_FLAG_PREFIX);
}

/** True when the party picked `value` for `choiceId` (or picked anything, when value is omitted). */
export function hasChoice(flags: string[], choiceId: string, value?: string): boolean {
  if (value) return flags.includes(choiceFlag(choiceId, value));
  const prefix = `${CHOICE_FLAG_PREFIX}${choiceId}:`;
  return flags.some((f) => f.startsWith(prefix));
}

export function meetsFlagGate(gate: FlagGate | undefined, flags: string[]): boolean {
  if (!gate) return true;
  if (gate.requiresFlag && !flags.includes(gate.requiresFlag)) return false;
  if (gate.requiresAllFlags && !gate.requiresAllFlags.every((f) => flags.includes(f))) return false;
  if (gate.requiresAnyFlag && gate.requiresAnyFlag.length > 0 && !gate.requiresAnyFlag.some((f) => flags.includes(f))) {
    return false;
  }
  if (gate.hiddenIfAnyFlag && gate.hiddenIfAnyFlag.some((f) => flags.includes(f))) return false;
  return true;
}

/** Plain-language description of a gate, for the DM view of locked options. */
export function describeFlagGate(gate: FlagGate): string {
  const parts: string[] = [];
  const all = [...(gate.requiresFlag ? [gate.requiresFlag] : []), ...(gate.requiresAllFlags ?? [])];
  if (all.length) parts.push(`needs ${all.join(' + ')}`);
  if (gate.requiresAnyFlag?.length) parts.push(`needs any of ${gate.requiresAnyFlag.join(' / ')}`);
  if (gate.hiddenIfAnyFlag?.length) parts.push(`hidden after ${gate.hiddenIfAnyFlag.join(' / ')}`);
  return parts.join('; ') || 'gated';
}

export function hasGate(gate: FlagGate): boolean {
  return Boolean(
    gate.requiresFlag ||
      gate.requiresAllFlags?.length ||
      gate.requiresAnyFlag?.length ||
      gate.hiddenIfAnyFlag?.length
  );
}

/**
 * Whether this choice has already been decided. Party choices are decided once
 * for everyone; character choices once per speaking character.
 */
export function isChoiceDecided(
  spec: StoryChoiceSpec,
  records: StoryChoiceRecord[],
  characterId?: string
): boolean {
  const scope = spec.scope ?? 'party';
  return records.some(
    (r) => r.choiceId === spec.id && (scope === 'party' || !characterId || r.characterId === characterId)
  );
}

export function fillPcName(template: string, pc?: Pick<CharacterSheet, 'name'>): string {
  return template.replace(/\{pc\}/g, pc?.name ?? 'The squad');
}

export function buildChoiceRecord(
  spec: StoryChoiceSpec,
  ctx: {
    session: Pick<SessionModule, 'id' | 'sessionNumber'>;
    nodeId: string;
    sceneTitle: string;
    actor?: Pick<CharacterSheet, 'id' | 'name'>;
  }
): StoryChoiceRecord {
  const scope = spec.scope ?? 'party';
  return {
    id: `choice-${spec.id}-${spec.value}-${ctx.actor?.id ?? 'party'}-${Date.now().toString(36)}`,
    choiceId: spec.id,
    value: spec.value,
    summary: fillPcName(spec.summary, ctx.actor),
    scope,
    traits: spec.traits ?? [],
    dmHook: spec.dmHook ? fillPcName(spec.dmHook, ctx.actor) : undefined,
    characterId: ctx.actor?.id,
    characterName: ctx.actor?.name,
    sessionNumber: ctx.session.sessionNumber,
    sessionId: ctx.session.id,
    nodeId: ctx.nodeId,
    sceneTitle: ctx.sceneTitle,
    madeAt: new Date().toISOString(),
  };
}

/** The character note a choice leaves on its speaker, if the spec defines one. */
export function buildChoiceNote(
  spec: StoryChoiceSpec,
  record: StoryChoiceRecord,
  kind: CharacterNote['kind'] = 'choice',
  source?: string
): CharacterNote | null {
  if (!spec.note || !record.characterId || !record.characterName) return null;
  return {
    id: `note-${record.id}`,
    characterId: record.characterId,
    characterName: record.characterName,
    sessionNumber: record.sessionNumber,
    kind,
    prompt: record.sceneTitle,
    text: fillPcName(spec.note, { name: record.characterName }),
    source,
    createdAt: record.madeAt,
  };
}

export interface ResolvedReflection {
  id: string;
  question: string;
  /** Why this question was picked (GM-facing) */
  reason: string;
  dmNote?: string;
}

/**
 * Picks the session's end-of-session reflection question from what actually
 * happened. Authored questions are tried highest priority first; the first one
 * whose flag gate matches wins. With no match, a question is built from the
 * most recent role-play choice, and failing that from the session itself.
 */
export function selectReflectionQuestion(
  session: Pick<SessionModule, 'reflectionQuestions' | 'title'>,
  flags: string[],
  choices: StoryChoiceRecord[]
): ResolvedReflection {
  const candidates = [...(session.reflectionQuestions ?? [])].sort(
    (a, b) => (b.priority ?? 0) - (a.priority ?? 0)
  );
  const match = candidates.find((q) => meetsFlagGate(q, flags));
  if (match) {
    return {
      id: match.id,
      question: match.question,
      reason: hasGate(match) ? `Matched this session's events (${describeFlagGate(match)}).` : 'Default question for this session.',
      dmNote: match.dmNote,
    };
  }

  const partyChoices = choices.filter((c) => c.scope === 'party');
  const latest = partyChoices[partyChoices.length - 1] ?? choices[choices.length - 1];
  if (latest) {
    return {
      id: `auto-${latest.choiceId}`,
      question: `Tonight's chronicle records that “${latest.summary.replace(/\.$/, '')}.” Did your character agree with that call, and would they make it again?`,
      reason: `Built from the latest recorded choice (${latest.choiceId}).`,
    };
  }

  return {
    id: 'auto-generic',
    question: `What moment from “${session.title}” will your character still be thinking about tomorrow, and why?`,
    reason: 'No authored question matched and no choices were recorded.',
  };
}

export function summarizeTraits(records: StoryChoiceRecord[]): Array<{ trait: string; count: number }> {
  const counts = new Map<string, number>();
  for (const r of records) for (const t of r.traits) counts.set(t, (counts.get(t) ?? 0) + 1);
  return Array.from(counts.entries())
    .map(([trait, count]) => ({ trait, count }))
    .sort((a, b) => b.count - a.count || a.trait.localeCompare(b.trait));
}

/** Ordinary topics are once per conversation visit. Character decisions are
 * once per speaker, including when a legacy checkpoint used a bare option ID.
 * The existing choice journal is the authority for those legacy decisions. */
export function dialogueAttemptKey(option:{id:string;choice?:StoryChoiceSpec},actorId?:string){
 return option.choice?.scope==='character'?JSON.stringify([option.id,actorId]):option.id;
}
export function dialogueOptionAsked(option:{id:string;choice?:StoryChoiceSpec},asked:readonly string[],actorId?:string){
 return option.choice?.scope==='character'?!!actorId&&asked.includes(dialogueAttemptKey(option,actorId)):asked.includes(option.id);
}
export function availableDialogueSpeakers<T extends Pick<CharacterSheet,'id'>>(option:{id:string;choice?:StoryChoiceSpec},party:T[],asked:readonly string[],choices:StoryChoiceRecord[]){
 return party.filter(p=>!dialogueOptionAsked(option,asked,p.id)&&(!option.choice||!isChoiceDecided(option.choice,choices,p.id)));
}
