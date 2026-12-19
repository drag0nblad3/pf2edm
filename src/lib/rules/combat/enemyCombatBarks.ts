/**
 * Shared-language hierarchical enemy combat barks & tactical directives.
 *
 * Rules:
 *  - Only sapient, conscious enemies who share at least one explicit language
 *    with at least one nearby conscious ally emit tactical coordination barks.
 *  - Never fabricates languages for creatures without explicit `languages`.
 *  - Hierarchy scales by level gap (`speaker.level - listener.level`):
 *      - `>= +2` → `'order'` (imperative command from superior; high follow likelihood)
 *      - `-1..+1` → `'advice'` (peer callout / suggestion; moderate follow likelihood)
 *      - `<= -2` → `'request'` (deferential plea / report to superior; lower follow likelihood)
 *  - Each listening ally resolves compliance based on their specific level gap
 *    and cognition; accepted directives are recorded on `EnemyBattleMemory` and
 *    directly influence the listener's subsequent targeting, weapon/ability
 *    choice, and positioning.
 *  - Player visibility: if any active, conscious party/ally combatant speaks
 *    the bark's language, the translated bark is displayed. Otherwise, the
 *    player sees the language tag, hierarchical tone, and an untranslated
 *    behavioral cue.
 */
import type { Combatant, CombatLogEntry, SaveKey, GridTile } from '../../../types/pf2e';
import { cannotAct, hasCondition } from './conditionState';
import {
  getPendingLeaderDownAlert,
  markLeaderDownAlerted,
  recordEnemyDirective,
  relaySharedLanguageMemory,
  type ActiveEnemyDirective,
  type BarkHierarchyStance,
  type EnemyBattleMemory,
} from './enemyBattleMemory';
import type { EnemyAIProfile } from './enemyCognition';
import { creatureDistanceFt } from './gridGeometry';
import { checkCreatureLine } from './visibility';
import { publishedTelepathyProfile } from '../integration/publishedSenseSource';
import { explicitEffectTraitImmunities } from '../integration/creatureImmunity';
import { compiledSoundSuppressed } from '../effects/compiledEffects';
import type { TacticalInsight, TacticalInsightKind } from './enemyTacticalAppraisal';

export interface EnemySpeechBubble {
  id: string;
  speakerId: string;
  speakerName: string;
  x: number;
  y: number;
  language: string;
  stance: BarkHierarchyStance;
  tone: string;
  spokenText: string;
  obscuredText: string;
  displayText: string;
  understoodByParty: boolean;
  insightKind: TacticalInsightKind | 'coordinate';
  round: number;
  createdAtMs: number;
  expiresAtMs: number;
}

export interface ListenerComplianceOutcome {
  listenerId: string;
  levelGap: number;
  stance: BarkHierarchyStance;
  probability: number;
  accepted: boolean;
}

export interface EnemyBarkResult {
  bubble: EnemySpeechBubble;
  logEntry: Omit<CombatLogEntry, 'id' | 'round'>;
  stance: BarkHierarchyStance;
  listenerIds: string[];
  listenerOutcomes: ListenerComplianceOutcome[];
  updatedMemory: EnemyBattleMemory;
}

/** Level difference >= 2 signals clear rank superiority/subordination. */
export const HIERARCHY_LEVEL_GAP_THRESHOLD = 2;

const LANGUAGE_ALIASES: Record<string, string> = {
  taldane: 'common',
  common: 'common',
};

export function normalizeLanguage(raw: string): string {
  const cleaned = raw.trim().toLowerCase();
  return LANGUAGE_ALIASES[cleaned] ?? cleaned;
}

export function formatLanguageLabel(normalized: string): string {
  if (!normalized) return 'Unknown';
  return normalized
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function sharedLanguages(
  a: Pick<Combatant, 'languages'>,
  b: Pick<Combatant, 'languages'>,
): string[] {
  const langsA = new Set((a.languages ?? []).map(normalizeLanguage).filter(Boolean));
  if (langsA.size === 0) return [];
  const shared: string[] = [];
  for (const raw of b.languages ?? []) {
    const norm = normalizeLanguage(raw);
    if (norm && langsA.has(norm) && !shared.includes(norm)) {
      shared.push(norm);
    }
  }
  return shared;
}

export function classifyBarkHierarchy(
  speakerLevel: number,
  listenerLevel: number,
): BarkHierarchyStance {
  const gap = speakerLevel - listenerLevel;
  if (gap >= HIERARCHY_LEVEL_GAP_THRESHOLD) return 'order';
  if (gap <= -HIERARCHY_LEVEL_GAP_THRESHOLD) return 'request';
  return 'advice';
}

/**
 * Compute how likely `listener` is to follow a bark from `speaker`.
 *  - Orders (`gap >= +2`): 0.85..0.95 (strong obedience to higher-level leaders)
 *  - Peer advice (`-1..+1`): 0.57..0.73 (balanced collaboration)
 *  - Requests (`gap <= -2`): 0.22..0.46 (superiors weigh pleas critically;
 *    pragmatic high-Int superiors listen slightly more to factual warnings)
 */
export function computeDirectiveComplianceProbability(
  speaker: Pick<Combatant, 'level' | 'intelligenceMod'>,
  listener: Pick<Combatant, 'level' | 'intelligenceMod'>,
  insightKind: TacticalInsightKind,
): { stance: BarkHierarchyStance; levelGap: number; probability: number } {
  const levelGap = speaker.level - listener.level;
  const stance = classifyBarkHierarchy(speaker.level, listener.level);
  const listenerInt = typeof listener.intelligenceMod === 'number' ? listener.intelligenceMod : 0;
  const factualIntel =
    insightKind === 'avoid_resistance' ||
    insightKind === 'exploit_damage_type' ||
    insightKind === 'avoid_reach_reaction' ||
    insightKind === 'spread_area_threat';

  let probability: number;
  if (stance === 'order') {
    const extraGap = Math.min(3, Math.max(0, levelGap - HIERARCHY_LEVEL_GAP_THRESHOLD));
    probability = 0.85 + extraGap * 0.035;
  } else if (stance === 'advice') {
    probability = 0.62 + levelGap * 0.05 + (listenerInt >= 2 && factualIntel ? 0.06 : 0);
  } else {
    const extraDeficit = Math.min(3, Math.max(0, Math.abs(levelGap) - HIERARCHY_LEVEL_GAP_THRESHOLD));
    const pragmaticBonus = listenerInt >= 2 && factualIntel ? 0.08 : 0;
    probability = 0.36 - extraDeficit * 0.045 + pragmaticBonus;
  }

  return {
    stance,
    levelGap,
    probability: Math.max(0.2, Math.min(0.95, Number(probability.toFixed(3)))),
  };
}

/**
 * Find conscious same-side allies within shouting distance (60 ft) who share
 * at least one explicit language with the speaker.
 */
export function findSharedLanguageAllies(
  speaker: Combatant,
  combatants: readonly Combatant[],
  maxHearingFt = 60,
): Array<{ ally: Combatant; languages: string[] }> {
  const results: Array<{ ally: Combatant; languages: string[] }> = [];
  if(compiledSoundSuppressed(speaker)) return results;
  for (const c of combatants) {
    if (
      c.id === speaker.id ||
      c.side !== speaker.side ||
      c.defeated ||
      c.currentHp <= 0 ||
      cannotAct(c) ||
      hasCondition(c, 'Deafened')
    ) {
      continue;
    }
    if (creatureDistanceFt(speaker, c) > maxHearingFt) continue;
    const shared = sharedLanguages(speaker, c);
    if (shared.length > 0) {
      results.push({ ally: c, languages: shared });
    }
  }
  return results;
}

/** Private, source-owned mental communication; no hearing requirement or
 * invented shared language. Aura range and unobstructed line of effect apply. */
export function findTelepathicAllies(
  speaker: Combatant,
  combatants: readonly Combatant[],
  tileMap?: Map<string, GridTile>,
): Array<{ ally: Combatant; languages: string[] }> {
  const profile=publishedTelepathyProfile(speaker);
  if(!profile||!tileMap)return [];
  const {range,touch}=profile;
  return combatants.flatMap(ally=>{
    if(ally.id===speaker.id||ally.side!==speaker.side||ally.defeated||ally.currentHp<=0||cannotAct(ally)||
       ally.traits?.some(t=>t.toLowerCase()==='mindless')||
       explicitEffectTraitImmunities(ally,['mental']).length||
       // Touch communication is voluntary contact with a willing adjacent ally.
       // Unlike an aura, it cannot reach an ally on another terrain level.
       touch&&(speaker.zFt??0)!==(ally.zFt??0)||
       creatureDistanceFt(speaker,ally)>range||checkCreatureLine(speaker,ally,tileMap,range,touch).blocked)return [];
    const languages=sharedLanguages(speaker,ally);
    return languages.length?[{ally,languages}]:[];
  });
}

/**
 * Whether any active, conscious PC or allied NPC speaks `language`.
 */
export function partyUnderstandsLanguage(
  language: string,
  combatants: readonly Combatant[],
): boolean {
  const target = normalizeLanguage(language);
  if (!target) return false;
  return combatants.some(
    (c) =>
      (c.side === 'pc' || c.side === 'ally') &&
      !c.defeated &&
      c.currentHp > 0 &&
      !cannotAct(c) &&
      !hasCondition(c, 'Deafened') &&
      (c.languages ?? []).some((l) => normalizeLanguage(l) === target),
  );
}

function choosePrimaryCoordinationLanguage(
  allyMatches: ReadonlyArray<{ ally: Combatant; languages: string[] }>,
): { language: string; listeners: Combatant[] } | undefined {
  if (allyMatches.length === 0) return undefined;

  const counts = new Map<string, Combatant[]>();
  for (const { ally, languages } of allyMatches) {
    for (const lang of languages) {
      const list = counts.get(lang) ?? [];
      list.push(ally);
      counts.set(lang, list);
    }
  }

  // Prefer the language understood by the most allies; break ties in favor of a
  // faction/ancestry tongue over Common so enemies naturally coordinate in
  // their native tongue when the whole squad speaks it.
  let bestLang = '';
  let bestListeners: Combatant[] = [];
  for (const [lang, listeners] of counts.entries()) {
    const betterCount = listeners.length > bestListeners.length;
    const tiePreferNonCommon =
      listeners.length === bestListeners.length && bestLang === 'common' && lang !== 'common';
    if (!bestLang || betterCount || tiePreferNonCommon) {
      bestLang = lang;
      bestListeners = listeners;
    }
  }

  return bestLang ? { language: bestLang, listeners: bestListeners } : undefined;
}

function choosePrimarySpokenStance(
  speaker: Combatant,
  listeners: readonly Combatant[],
  specificAllyId?: string,
): BarkHierarchyStance {
  if (specificAllyId) {
    const direct = listeners.find((l) => l.id === specificAllyId);
    if (direct) return classifyBarkHierarchy(speaker.level, direct.level);
  }
  // If any listener clearly outranks the speaker (big upward gap to a boss),
  // the speaker adopts a deferential request stance toward the squad leader.
  const highestListener = listeners.reduce((best, cur) => (cur.level > best.level ? cur : best), listeners[0]);
  if (classifyBarkHierarchy(speaker.level, highestListener.level) === 'request') {
    return 'request';
  }
  // If the speaker clearly outranks all or the majority of listeners, issue an order.
  const subordinateCount = listeners.filter(
    (l) => classifyBarkHierarchy(speaker.level, l.level) === 'order',
  ).length;
  if (subordinateCount > 0 && subordinateCount * 2 >= listeners.length) {
    return 'order';
  }
  return 'advice';
}

function saveLabel(save?: SaveKey): string {
  if (save === 'fortitude') return 'Fortitude';
  if (save === 'reflex') return 'Reflex';
  if (save === 'will') return 'Will';
  return 'defenses';
}

function formatDamageLabel(damageType?: string): string {
  if (!damageType) return 'that';
  return damageType.toLowerCase();
}

function barkScriptForInsight(
  insight: TacticalInsight,
  stance: BarkHierarchyStance,
  targetName: string,
  allyName: string,
): { tone: string; spokenText: string; obscuredText: string } {
  const dt = formatDamageLabel(insight.damageType);
  const save = saveLabel(insight.saveType);

  if (stance === 'order') {
    switch (insight.kind) {
      case 'avoid_reach_reaction':
        return {
          tone: 'Command',
          spokenText: `Stay clear of ${targetName}'s reach — do not give them an opening!`,
          obscuredText: `Barks a harsh command, waving subordinates clear of ${targetName}.`,
        };
      case 'spread_area_threat':
        return {
          tone: 'Command',
          spokenText: `Break formation — spread out now before ${targetName} blasts us!`,
          obscuredText: 'Barks an authoritative dispersal command with sweeping hand-signals.',
        };
      case 'focus_area_caster':
        return {
          tone: 'Order',
          spokenText: `On ${targetName}, now! Cut their casting short!`,
          obscuredText: `Points imperiously at ${targetName}, issuing a sharp attack order.`,
        };
      case 'exploit_weak_save':
        return {
          tone: 'Order',
          spokenText: `Target ${targetName}'s ${save} — press that weakness!`,
          obscuredText: `Snaps a crisp tactical order directed at ${targetName}.`,
        };
      case 'exploit_damage_type':
        return {
          tone: 'Order',
          spokenText: `Hit ${targetName} with ${dt} — pour it on!`,
          obscuredText: `Shouts a forceful order while gesturing toward ${targetName}.`,
        };
      case 'avoid_resistance':
        return {
          tone: 'Command',
          spokenText: `Cease ${dt} attacks on ${targetName} — switch weapons, now!`,
          obscuredText: `Barks a stern command waving subordinates off their current tactic on ${targetName}.`,
        };
      case 'coordinate_flank':
        return {
          tone: 'Order',
          spokenText: `Hold ${targetName} in place, ${allyName} — I'll collapse their flank!`,
          obscuredText: `Orders ${allyName} into a pincer around ${targetName}.`,
        };
      case 'protect_ally':
        return {
          tone: 'Command',
          spokenText: `Get behind me, ${allyName} — I'll deal with ${targetName}!`,
          obscuredText: `Snaps a protective command while stepping ahead of ${allyName}.`,
        };
      case 'focus_healer':
        return {
          tone: 'Order',
          spokenText: `Kill ${targetName} first — no more healing!`,
          obscuredText: `Issues a ruthless priority-target order aimed at ${targetName}.`,
        };
      case 'exploit_reach_advantage':
        return {
          tone: 'Command',
          spokenText: `Hold polearm distance on ${targetName} — keep your line!`,
          obscuredText: `Barks a disciplined spacing command against ${targetName}.`,
        };
      case 'leader_down':
        return {
          tone: 'Command',
          spokenText: `${targetName} is down — I'm taking command, hold the line!`,
          obscuredText: `Shouts a fierce rallying command after ${targetName} falls.`,
        };
      case 'use_cover_or_hazard':
        return {
          tone: 'Command',
          spokenText: `Use the cover and watch our traps — make them come to us!`,
          obscuredText: 'Signals subordinates sharply toward cover and defensive ground.',
        };
    }
  }

  if (stance === 'request') {
    switch (insight.kind) {
      case 'avoid_reach_reaction':
        return {
          tone: 'Urgent warning',
          spokenText: `Careful, ${allyName} — ${targetName} strikes on movement!`,
          obscuredText: `Calls out an urgent, deferential warning gesturing back from ${targetName}.`,
        };
      case 'spread_area_threat':
        return {
          tone: 'Urgent request',
          spokenText: `Please, ${allyName}, can we scatter? ${targetName} can blast us all!`,
          obscuredText: 'Pleads urgently while gesturing wide for allies to spread apart.',
        };
      case 'focus_area_caster':
        return {
          tone: 'Request',
          spokenText: `${allyName}, could you shut down ${targetName}'s spells?`,
          obscuredText: `Signals deferentially toward ${targetName} with an urgent request.`,
        };
      case 'exploit_weak_save':
        return {
          tone: 'Report',
          spokenText: `${allyName}, ${targetName}'s ${save} looks shaky — want to hit that?`,
          obscuredText: `Calls out a hurried tactical report pointing toward ${targetName}.`,
        };
      case 'exploit_damage_type':
        return {
          tone: 'Report',
          spokenText: `${allyName}, ${dt} really hurts ${targetName} — hit them with that if you can!`,
          obscuredText: `Shouts an eager report toward ${allyName} while pointing at ${targetName}.`,
        };
      case 'avoid_resistance':
        return {
          tone: 'Warning',
          spokenText: `${allyName}, ${dt} isn't touching ${targetName} — should we switch?`,
          obscuredText: `Calls a hesitant warning toward ${allyName} while backing off ${targetName}.`,
        };
      case 'coordinate_flank':
        return {
          tone: 'Request',
          spokenText: `${allyName}, if you pin ${targetName}, I can flank them for you!`,
          obscuredText: `Waves deferentially to ${allyName}, offering to flank ${targetName}.`,
        };
      case 'protect_ally':
        return {
          tone: 'Urgent plea',
          spokenText: `Hold on, ${allyName} — I'll try to draw ${targetName} off you!`,
          obscuredText: `Shouts a desperate plea while rushing toward ${targetName}.`,
        };
      case 'focus_healer':
        return {
          tone: 'Request',
          spokenText: `${allyName}, ${targetName} is patching them up — can you drop them?`,
          obscuredText: `Points urgently at ${targetName} with a pleading callout to ${allyName}.`,
        };
      case 'exploit_reach_advantage':
        return {
          tone: 'Suggestion',
          spokenText: `${allyName}, maybe keep ${targetName} at reach?`,
          obscuredText: `Offers a cautious spacing gesture toward ${targetName}.`,
        };
      case 'leader_down':
        return {
          tone: 'Alarmed',
          spokenText: `${allyName}, ${targetName} just went down — what do we do?!`,
          obscuredText: `Calls out in alarm toward ${allyName} as ${targetName} falls.`,
        };
      case 'use_cover_or_hazard':
        return {
          tone: 'Suggestion',
          spokenText: `${allyName}, should we fall back behind cover?`,
          obscuredText: 'Gestures anxiously toward nearby cover.',
        };
    }
  }

  // Peer 'advice'
  switch (insight.kind) {
    case 'avoid_reach_reaction':
      return {
        tone: 'Urgent warning',
        spokenText: `Watch ${targetName}'s reach — they strike if you move in!`,
        obscuredText: `Calls out an urgent warning while gesturing back from ${targetName}.`,
      };
    case 'spread_area_threat':
      return {
        tone: 'Urgent advice',
        spokenText: `Spread out! Don't bunch up for ${targetName}'s blast!`,
        obscuredText: 'Calls out sharp spacing advice with wide hand-signals.',
      };
    case 'focus_area_caster':
      return {
        tone: 'Tactical advice',
        spokenText: `Pressure ${targetName} before they loose another area spell!`,
        obscuredText: `Points sharply toward ${targetName} with a brisk callout.`,
      };
    case 'exploit_weak_save': {
      const hint =
        insight.saveType === 'reflex'
          ? `Test ${targetName}'s ${save} — they're weighed down!`
          : insight.saveType === 'fortitude'
            ? `Hammer ${targetName}'s ${save} — they can't shrug it off!`
            : `Break ${targetName}'s ${save} — rattle their focus!`;
      return {
        tone: 'Tactical advice',
        spokenText: hint,
        obscuredText: `Calls out measured tactical advice aimed at ${targetName}.`,
      };
    }
    case 'exploit_damage_type':
      return {
        tone: 'Sharp callout',
        spokenText: `Use ${dt} on ${targetName} — that cuts right through!`,
        obscuredText: `Shouts an eager callout while signaling toward ${targetName}.`,
      };
    case 'avoid_resistance':
      return {
        tone: 'Wary advice',
        spokenText: `Switch off ${dt} — ${targetName} shrugs it right off!`,
        obscuredText: `Hisses a warning to allies while waving them off ${targetName}.`,
      };
    case 'coordinate_flank':
      return {
        tone: 'Tactical advice',
        spokenText: `Hold ${targetName} there, ${allyName} — I'm taking the flank!`,
        obscuredText: `Signals ${allyName} to pinch ${targetName} from both sides.`,
      };
    case 'protect_ally':
      return {
        tone: 'Urgent callout',
        spokenText: `Fall back, ${allyName} — I'll keep ${targetName} off you!`,
        obscuredText: `Shouts a protective warning while stepping in front of ${allyName}.`,
      };
    case 'focus_healer':
      return {
        tone: 'Tactical advice',
        spokenText: `Drop ${targetName} first — cut off their healing!`,
        obscuredText: `Calls out a focused target suggestion directed at ${targetName}.`,
      };
    case 'exploit_reach_advantage':
      return {
        tone: 'Measured advice',
        spokenText: `Keep ${targetName} at polearm length — don't step inside their guard!`,
        obscuredText: `Calls out calm spacing advice while holding reach against ${targetName}.`,
      };
    case 'leader_down':
      return {
        tone: 'Alarmed',
        spokenText: `${targetName} is down — keep your heads and hold together!`,
        obscuredText: `Calls out an alarmed warning as ${targetName} collapses.`,
      };
    case 'use_cover_or_hazard':
      return {
        tone: 'Tactical advice',
        spokenText: `Take cover and mind our traps — make them cross open ground!`,
        obscuredText: 'Motions allies toward cover while eyeing the floor ahead.',
      };
  }
}

export interface SelectEnemyBarkParams {
  speaker: Combatant;
  profile: EnemyAIProfile;
  insight: TacticalInsight | undefined;
  combatants: readonly Combatant[];
  memory: EnemyBattleMemory;
  round: number;
  nowMs?: number;
  durationMs?: number;
  tileMap?: Map<string, GridTile>;
  random?: () => number;
}

/**
 * Evaluate whether a sapient enemy should emit a shared-language combat bark,
 * determine its hierarchical stance (order / advice / request) from level gaps,
 * resolve per-listener compliance, and record accepted directives + relayed
 * battlefield memory.
 */
export function selectEnemyCombatBark(params: SelectEnemyBarkParams): EnemyBarkResult | undefined {
  const {
    speaker,
    profile,
    insight,
    combatants,
    memory,
    round,
    nowMs = Date.now(),
    durationMs = 2800,
    tileMap,
    random = Math.random,
  } = params;

  if (!insight) return undefined;
  if (profile.sentience !== 'sapient') return undefined;
  if (
    speaker.defeated ||
    speaker.currentHp <= 0 ||
    cannotAct(speaker) ||
    hasCondition(speaker, 'Confused')
  ) {
    return undefined;
  }

  // Cooldown: at most 1 bark per speaker per round, and no identical topic in back-to-back rounds
  const lastRound = memory.barkHistory.lastRoundBySpeaker[speaker.id];
  if (lastRound !== undefined && lastRound >= round) return undefined;

  const topicKey = `${insight.kind}:${insight.targetId ?? ''}:${insight.damageType ?? ''}:${insight.saveType ?? ''}`;
  const prevTopic = memory.barkHistory.lastTopicBySpeaker[speaker.id];
  if (prevTopic && prevTopic.topicKey === topicKey && round - prevTopic.round <= 1) {
    return undefined;
  }

  const spoken = choosePrimaryCoordinationLanguage(findSharedLanguageAllies(speaker, combatants));
  const mental = choosePrimaryCoordinationLanguage(findTelepathicAllies(speaker, combatants, tileMap));
  const telepathic = !!mental && (!spoken || mental.listeners.length >= spoken.listeners.length);
  const chosen = telepathic ? mental : spoken;
  if (!chosen || chosen.listeners.length === 0) return undefined;

  const stance = choosePrimarySpokenStance(speaker, chosen.listeners, insight.allyId);
  const targetName =
    combatants.find((c) => c.id === insight.targetId)?.name ?? 'them';
  const primaryAlly =
    chosen.listeners.find((a) => a.id === insight.allyId) ??
    (stance === 'request'
      ? chosen.listeners.reduce((best, cur) => (cur.level > best.level ? cur : best), chosen.listeners[0])
      : chosen.listeners[0]);
  const allyName = primaryAlly?.name ?? 'squad';

  const script = barkScriptForInsight(insight, stance, targetName, allyName);
  const languageLabel = telepathic ? 'Telepathy' : formatLanguageLabel(chosen.language);
  const understoodByParty = !telepathic && partyUnderstandsLanguage(chosen.language, combatants);
  const obscuredText = telepathic ? 'Coordinates silently.' : script.obscuredText;
  const displayText = understoodByParty ? script.spokenText : obscuredText;
  const listenerIds = chosen.listeners.map((a) => a.id);

  // Evaluate per-listener hierarchical compliance & record directives
  const listenerOutcomes: ListenerComplianceOutcome[] = [];
  const acceptedListenerIds: string[] = [];
  let nextMemory = memory;

  for (const listener of chosen.listeners) {
    const evalResult = computeDirectiveComplianceProbability(speaker, listener, insight.kind);
    const accepted = random() < evalResult.probability;
    listenerOutcomes.push({
      listenerId: listener.id,
      levelGap: evalResult.levelGap,
      stance: evalResult.stance,
      probability: evalResult.probability,
      accepted,
    });
    if (accepted) {
      acceptedListenerIds.push(listener.id);
    }
    const directive: ActiveEnemyDirective = {
      id: `dir-${speaker.id}-${listener.id}-r${round}`,
      speakerId: speaker.id,
      speakerLevel: speaker.level,
      stance: evalResult.stance,
      kind: insight.kind,
      targetId: insight.targetId,
      allyId: insight.allyId,
      damageType: insight.damageType,
      saveType: insight.saveType,
      complianceProbability: evalResult.probability,
      accepted,
      issuedRound: round,
      expiresRound: round + 1,
    };
    nextMemory = recordEnemyDirective(nextMemory, listener.id, directive);
  }

  // Relay witnessed facts to listeners who accepted (or orders/peer advice)
  const relayTargets = acceptedListenerIds.length > 0 ? acceptedListenerIds : [];
  if (relayTargets.length > 0) {
    nextMemory = relaySharedLanguageMemory(
      nextMemory,
      speaker.id,
      relayTargets,
      insight.targetId ? [insight.targetId] : undefined,
    );
  }

  const updatedMemory: EnemyBattleMemory = {
    ...nextMemory,
    barkHistory: {
      lastRoundBySpeaker: {
        ...nextMemory.barkHistory.lastRoundBySpeaker,
        [speaker.id]: round,
      },
      lastTopicBySpeaker: {
        ...nextMemory.barkHistory.lastTopicBySpeaker,
        [speaker.id]: { topicKey, round },
      },
    },
  };

  const bubble: EnemySpeechBubble = {
    id: `bark-${speaker.id}-r${round}-${nowMs}`,
    speakerId: speaker.id,
    speakerName: speaker.name,
    x: speaker.x,
    y: speaker.y,
    language: languageLabel,
    stance,
    tone: telepathic ? 'Silent' : script.tone,
    spokenText: script.spokenText,
    obscuredText,
    displayText,
    understoodByParty,
    insightKind: insight.kind,
    round,
    createdAtMs: nowMs,
    expiresAtMs: nowMs + durationMs,
  };

  const showToneOnUnderstood = stance !== 'advice';
  const logEntry: Omit<CombatLogEntry, 'id' | 'round'> = {
    actorName: speaker.name,
    side: 'enemy',
    action:
      understoodByParty && !showToneOnUnderstood
        ? `${languageLabel}`
        : telepathic ? languageLabel : `${languageLabel} · ${script.tone}`,
    detail: understoodByParty ? `"${script.spokenText}"` : obscuredText,
    gmDetail: understoodByParty ? undefined : `${languageLabel} (${script.tone}): "${script.spokenText}"`,
    isBark: true,
    barkLanguage: languageLabel,
    barkTone: telepathic ? 'Silent' : script.tone,
    barkUnderstood: understoodByParty,
  };

  return {
    bubble,
    logEntry,
    stance,
    listenerIds,
    listenerOutcomes,
    updatedMemory,
  };
}

/**
 * Emit a single one-time alarmed/rally bark when a squad's active commander
 * drops, shared across a common language with surviving allies.
 */
export function selectLeaderDownBark(
  params: Omit<SelectEnemyBarkParams, 'insight'>,
): EnemyBarkResult | undefined {
  const pending = getPendingLeaderDownAlert(params.memory, params.combatants);
  if (!pending) return undefined;
  const result = selectEnemyCombatBark({
    ...params,
    insight: {
      kind: 'leader_down',
      targetId: pending.leaderId,
      priority: 30,
    },
  });
  if (!result) return undefined;
  return {
    ...result,
    updatedMemory: markLeaderDownAlerted(result.updatedMemory, pending.leaderId),
  };
}
