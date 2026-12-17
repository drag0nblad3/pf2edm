/**
 * Public-information battlefield memory for enemy AI.
 *
 * STRICT KNOWLEDGE BOUNDARY:
 *  - Never inspects hidden PC saves, AC, HP, weaknesses, resistances,
 *    immunities, uncast spell lists, or unrevealed feats/reactions.
 *  - Seeds only public visual cues (armor silhouette, visible weapons/reach,
 *    held shield, visible staves/wands/bombs/kinetic aura).
 *  - Learns deeper facts (Reactive Strike, AoE blasts, damage immunities,
 *    resistances, weaknesses, save performance, healing, speed) strictly from
 *    witnessed combat events and settled transaction receipts.
 *  - Supports explicit shared-language memory relay when sapient enemies
 *    coordinate via combat barks.
 */
import type { Combatant, DegreeOfSuccess, GridTile, SaveKey } from '../../../types/pf2e';
import type { TransactionReceipt } from '../core/transactions';
import { cannotAct, hasCondition } from './conditionState';
import { meleeReachFt } from './sizeEffects';

export type ArmorVisualTier = 'unarmored' | 'light_medium' | 'heavy';
export type ObservedDamageResponse = 'weak' | 'resisted' | 'immune';
export type BarkHierarchyStance = 'order' | 'advice' | 'request';

export interface ActiveEnemyDirective {
  id: string;
  speakerId: string;
  speakerLevel: number;
  stance: BarkHierarchyStance;
  kind: string;
  targetId?: string;
  allyId?: string;
  damageType?: string;
  saveType?: SaveKey;
  /** Probability [0..1] that this listener complies based on level hierarchy and cognition. */
  complianceProbability: number;
  /** Whether the listener accepted and is following this directive. */
  accepted: boolean;
  issuedRound: number;
  expiresRound: number;
}

export interface SaveOutcomeTally {
  weakSignals: number;
  strongSignals: number;
}

export interface VisualCombatantCues {
  armorVisualTier: ArmorVisualTier;
  observedReachFt: number;
  observedRangedWeapon: boolean;
  observedShield: boolean;
  assumedCaster: boolean;
  assumedAreaThreatFt: number;
  visibleTraits: string[];
}

export interface WitnessedCombatantFacts {
  witnessedReactiveStrike?: boolean;
  witnessedReactionReachFt?: number;
  witnessedAreaRadiusFt?: number;
  witnessedAreaDamageType?: string;
  witnessedSpellcast?: boolean;
  witnessedHealer?: boolean;
  observedSpeedFt?: number;
  damageResponses: Record<string, ObservedDamageResponse>;
  saveOutcomes: Partial<Record<SaveKey, SaveOutcomeTally>>;
}

export interface EffectiveCombatantFacts extends VisualCombatantCues, WitnessedCombatantFacts {}

export interface EnemyBarkHistory {
  lastRoundBySpeaker: Record<string, number>;
  lastTopicBySpeaker: Record<string, { topicKey: string; round: number }>;
}

export interface EnemyBattleMemory {
  version: 1;
  lastReceiptIndex: number;
  visualCues: Record<string, VisualCombatantCues>;
  byObserver: Record<string, Record<string, WitnessedCombatantFacts>>;
  directivesByListener: Record<string, ActiveEnemyDirective[]>;
  barkHistory: EnemyBarkHistory;
}

export type PublicCombatObservation =
  | {
      kind: 'reaction_triggered';
      actorId: string;
      reactionType: 'reactive_strike' | 'shield_block' | 'champions_reaction' | 'other';
      reachFt?: number;
      witnessIds?: string[];
    }
  | {
      kind: 'area_effect';
      actorId: string;
      radiusFt: number;
      damageType?: string;
      witnessIds?: string[];
    }
  | {
      kind: 'damage_response';
      targetId: string;
      damageType: string;
      response: ObservedDamageResponse;
      witnessIds?: string[];
    }
  | {
      kind: 'save_outcome';
      targetId: string;
      saveType: SaveKey;
      degree: DegreeOfSuccess;
      witnessIds?: string[];
    }
  | {
      kind: 'movement_seen';
      actorId: string;
      movedFt: number;
      witnessIds?: string[];
    }
  | {
      kind: 'healing_seen';
      actorId: string;
      targetId?: string;
      witnessIds?: string[];
    }
  | {
      kind: 'spell_seen';
      actorId: string;
      areaRadiusFt?: number;
      damageType?: string;
      isHealing?: boolean;
      witnessIds?: string[];
    };

const VISIBLE_CASTER_GEAR_RE =
  /\b(staff|staves|wand|scroll|spellbook|grimoire|tome|alchemist|bomb|vial|flask|elixir|implement|holy symbol|focus|rod)\b/i;

const VISIBLE_BOMB_GEAR_RE = /\b(bomb|alchemist's fire|acid flask|bottled lightning|frost vial|thunderstone|tanglefoot)\b/i;

function normalizeDamageType(raw: string): string {
  return raw.trim().toLowerCase();
}

function emptyWitnessedFacts(): WitnessedCombatantFacts {
  return {
    damageResponses: {},
    saveOutcomes: {},
  };
}

/**
 * Derive strictly public visual cues from a combatant's visible silhouette and
 * held/carried gear. Never inspects hidden AC, saves, HP, weaknesses,
 * resistances, immunities, or uncast spell lists.
 */
export function extractPublicVisualCues(combatant: Combatant): VisualCombatantCues {
  let armorVisualTier: ArmorVisualTier = 'light_medium';
  if (combatant.wornArmorCategory === 'heavy' || combatant.heavyArmor === true) {
    armorVisualTier = 'heavy';
  } else if (combatant.wornArmorCategory === 'unarmored' || combatant.wearingArmor === false) {
    armorVisualTier = 'unarmored';
  }

  let observedReachFt = meleeReachFt(combatant);
  let observedRangedWeapon = false;
  let visibleBombGear = false;
  let visibleCasterGear = Boolean(combatant.kineticAuraActive || combatant.arcaneBondItem || combatant.thaumaturgeImplement);

  for (const w of combatant.weapons ?? []) {
    if (w.isRanged) {
      observedRangedWeapon = true;
    } else {
      observedReachFt = Math.max(observedReachFt, meleeReachFt(combatant, w));
    }
    if (VISIBLE_BOMB_GEAR_RE.test(w.name) || (w.traits ?? []).some((t) => t.toLowerCase() === 'bomb' || t.toLowerCase() === 'splash')) {
      visibleBombGear = true;
    }
    if (VISIBLE_CASTER_GEAR_RE.test(w.name)) {
      visibleCasterGear = true;
    }
  }

  for (const item of combatant.carriedItems ?? []) {
    if (VISIBLE_BOMB_GEAR_RE.test(item.name)) {
      visibleBombGear = true;
    }
    if (VISIBLE_CASTER_GEAR_RE.test(item.name)) {
      visibleCasterGear = true;
    }
  }

  // Visible enemy/NPC caster stance or visual traits
  if (combatant.tactics === 'caster_support') {
    visibleCasterGear = true;
  }

  const observedShield = Boolean(combatant.shieldHeld || combatant.shield?.raised);
  const assumedCaster = visibleCasterGear || visibleBombGear;
  const assumedAreaThreatFt = visibleBombGear ? 10 : visibleCasterGear ? 15 : 0;

  const visibleTraits = (combatant.traits ?? [])
    .map((t) => t.toLowerCase())
    .filter((t) =>
      ['animal', 'beast', 'construct', 'undead', 'dragon', 'elemental', 'fiend', 'fey', 'humanoid', 'ooze', 'plant', 'swarm', 'large', 'huge', 'gargantuan'].includes(t),
    );

  return {
    armorVisualTier,
    observedReachFt,
    observedRangedWeapon,
    observedShield,
    assumedCaster,
    assumedAreaThreatFt,
    visibleTraits,
  };
}

export function createEnemyBattleMemory(combatants: readonly Combatant[]): EnemyBattleMemory {
  const visualCues: Record<string, VisualCombatantCues> = {};
  for (const c of combatants) {
    visualCues[c.id] = extractPublicVisualCues(c);
  }
  return {
    version: 1,
    lastReceiptIndex: 0,
    visualCues,
    byObserver: {},
    directivesByListener: {},
    barkHistory: {
      lastRoundBySpeaker: {},
      lastTopicBySpeaker: {},
    },
  };
}

export function refreshPublicVisualCues(
  memory: EnemyBattleMemory,
  combatants: readonly Combatant[],
): EnemyBattleMemory {
  const visualCues: Record<string, VisualCombatantCues> = { ...memory.visualCues };
  for (const c of combatants) {
    visualCues[c.id] = extractPublicVisualCues(c);
  }
  return { ...memory, visualCues };
}

function activeEnemyWitnessIds(combatants: readonly Combatant[], explicitWitnessIds?: string[]): string[] {
  if (explicitWitnessIds && explicitWitnessIds.length > 0) {
    return explicitWitnessIds;
  }
  return combatants
    .filter(
      (c) =>
        c.side === 'enemy' &&
        !c.defeated &&
        c.currentHp > 0 &&
        !cannotAct(c) &&
        !hasCondition(c, 'Blinded'),
    )
    .map((c) => c.id);
}

function mergeWitnessedFacts(
  existing: WitnessedCombatantFacts | undefined,
  incoming: WitnessedCombatantFacts,
): WitnessedCombatantFacts {
  if (!existing) {
    return {
      ...incoming,
      damageResponses: { ...incoming.damageResponses },
      saveOutcomes: Object.fromEntries(
        Object.entries(incoming.saveOutcomes).map(([k, v]) => [k, v ? { ...v } : undefined]),
      ) as Partial<Record<SaveKey, SaveOutcomeTally>>,
    };
  }
  const mergedDamage: Record<string, ObservedDamageResponse> = { ...existing.damageResponses };
  for (const [dtype, resp] of Object.entries(incoming.damageResponses)) {
    // Immune overrides resisted if both seen; otherwise preserve most specific witnessed response.
    if (!mergedDamage[dtype] || resp === 'immune' || resp === 'weak') {
      mergedDamage[dtype] = resp;
    }
  }
  const mergedSaves: Partial<Record<SaveKey, SaveOutcomeTally>> = { ...existing.saveOutcomes };
  for (const key of ['fortitude', 'reflex', 'will'] as const) {
    const a = existing.saveOutcomes[key];
    const b = incoming.saveOutcomes[key];
    if (a || b) {
      mergedSaves[key] = {
        weakSignals: Math.max(a?.weakSignals ?? 0, b?.weakSignals ?? 0),
        strongSignals: Math.max(a?.strongSignals ?? 0, b?.strongSignals ?? 0),
      };
    }
  }
  return {
    witnessedReactiveStrike: existing.witnessedReactiveStrike || incoming.witnessedReactiveStrike || undefined,
    witnessedReactionReachFt:
      existing.witnessedReactionReachFt !== undefined || incoming.witnessedReactionReachFt !== undefined
        ? Math.max(existing.witnessedReactionReachFt ?? 0, incoming.witnessedReactionReachFt ?? 0)
        : undefined,
    witnessedAreaRadiusFt:
      existing.witnessedAreaRadiusFt !== undefined || incoming.witnessedAreaRadiusFt !== undefined
        ? Math.max(existing.witnessedAreaRadiusFt ?? 0, incoming.witnessedAreaRadiusFt ?? 0)
        : undefined,
    witnessedAreaDamageType: incoming.witnessedAreaDamageType ?? existing.witnessedAreaDamageType,
    witnessedSpellcast: existing.witnessedSpellcast || incoming.witnessedSpellcast || undefined,
    witnessedHealer: existing.witnessedHealer || incoming.witnessedHealer || undefined,
    observedSpeedFt:
      existing.observedSpeedFt !== undefined || incoming.observedSpeedFt !== undefined
        ? Math.max(existing.observedSpeedFt ?? 0, incoming.observedSpeedFt ?? 0)
        : undefined,
    damageResponses: mergedDamage,
    saveOutcomes: mergedSaves,
  };
}

function applyObservationToFacts(
  prev: WitnessedCombatantFacts,
  obs: PublicCombatObservation,
): WitnessedCombatantFacts {
  switch (obs.kind) {
    case 'reaction_triggered': {
      if (obs.reactionType === 'reactive_strike') {
        return {
          ...prev,
          witnessedReactiveStrike: true,
          witnessedReactionReachFt: Math.max(prev.witnessedReactionReachFt ?? 0, obs.reachFt ?? 5),
        };
      }
      return prev;
    }
    case 'area_effect': {
      return {
        ...prev,
        witnessedSpellcast: true,
        witnessedAreaRadiusFt: Math.max(prev.witnessedAreaRadiusFt ?? 0, Math.max(5, obs.radiusFt)),
        witnessedAreaDamageType: obs.damageType ? normalizeDamageType(obs.damageType) : prev.witnessedAreaDamageType,
      };
    }
    case 'damage_response': {
      const key = normalizeDamageType(obs.damageType);
      if (!key) return prev;
      return {
        ...prev,
        damageResponses: {
          ...prev.damageResponses,
          [key]: obs.response,
        },
      };
    }
    case 'save_outcome': {
      const current = prev.saveOutcomes[obs.saveType] ?? { weakSignals: 0, strongSignals: 0 };
      let weakSignals = current.weakSignals;
      let strongSignals = current.strongSignals;
      if (obs.degree === 'criticalFailure') weakSignals += 2;
      else if (obs.degree === 'failure') weakSignals += 1;
      else if (obs.degree === 'criticalSuccess') strongSignals += 2;
      else if (obs.degree === 'success') strongSignals += 1;
      return {
        ...prev,
        saveOutcomes: {
          ...prev.saveOutcomes,
          [obs.saveType]: { weakSignals, strongSignals },
        },
      };
    }
    case 'movement_seen': {
      if (obs.movedFt <= 0) return prev;
      return {
        ...prev,
        observedSpeedFt: Math.max(prev.observedSpeedFt ?? 0, obs.movedFt),
      };
    }
    case 'healing_seen': {
      return {
        ...prev,
        witnessedHealer: true,
      };
    }
    case 'spell_seen': {
      return {
        ...prev,
        witnessedSpellcast: true,
        witnessedHealer: prev.witnessedHealer || obs.isHealing || undefined,
        witnessedAreaRadiusFt:
          obs.areaRadiusFt && obs.areaRadiusFt > 0
            ? Math.max(prev.witnessedAreaRadiusFt ?? 0, obs.areaRadiusFt)
            : prev.witnessedAreaRadiusFt,
        witnessedAreaDamageType: obs.damageType ? normalizeDamageType(obs.damageType) : prev.witnessedAreaDamageType,
      };
    }
  }
}

export function recordPublicCombatObservation(
  memory: EnemyBattleMemory,
  observation: PublicCombatObservation,
  combatants: readonly Combatant[],
): EnemyBattleMemory {
  const subjectId =
    observation.kind === 'damage_response' || observation.kind === 'save_outcome'
      ? observation.targetId
      : observation.actorId;
  if (!subjectId) return memory;

  const witnesses = activeEnemyWitnessIds(combatants, observation.witnessIds);
  if (witnesses.length === 0) return memory;

  const nextByObserver: Record<string, Record<string, WitnessedCombatantFacts>> = { ...memory.byObserver };
  for (const observerId of witnesses) {
    const observerLedger = { ...(nextByObserver[observerId] ?? {}) };
    const prev = observerLedger[subjectId] ?? emptyWitnessedFacts();
    observerLedger[subjectId] = applyObservationToFacts(prev, observation);
    nextByObserver[observerId] = observerLedger;
  }

  return {
    ...memory,
    byObserver: nextByObserver,
  };
}

/**
 * Propagate witnessed battlefield knowledge from a speaking enemy to allies
 * who share a language with them.
 */
export function relaySharedLanguageMemory(
  memory: EnemyBattleMemory,
  speakerId: string,
  listenerIds: readonly string[],
  subjectIds?: readonly string[],
): EnemyBattleMemory {
  const speakerLedger = memory.byObserver[speakerId];
  if (!speakerLedger || listenerIds.length === 0) return memory;

  const keysToRelay =
    subjectIds && subjectIds.length > 0
      ? subjectIds.filter((id) => Boolean(speakerLedger[id]))
      : Object.keys(speakerLedger);
  if (keysToRelay.length === 0) return memory;

  const nextByObserver: Record<string, Record<string, WitnessedCombatantFacts>> = { ...memory.byObserver };
  for (const listenerId of listenerIds) {
    if (listenerId === speakerId) continue;
    const listenerLedger = { ...(nextByObserver[listenerId] ?? {}) };
    for (const subjectId of keysToRelay) {
      listenerLedger[subjectId] = mergeWitnessedFacts(listenerLedger[subjectId], speakerLedger[subjectId]);
    }
    nextByObserver[listenerId] = listenerLedger;
  }

  return {
    ...memory,
    byObserver: nextByObserver,
  };
}

export function recordEnemyDirective(
  memory: EnemyBattleMemory,
  listenerId: string,
  directive: ActiveEnemyDirective,
): EnemyBattleMemory {
  const existing = (memory.directivesByListener?.[listenerId] ?? []).filter(
    (d) =>
      d.expiresRound >= directive.issuedRound &&
      !(d.speakerId === directive.speakerId && d.kind === directive.kind),
  );
  return {
    ...memory,
    directivesByListener: {
      ...(memory.directivesByListener ?? {}),
      [listenerId]: [...existing.slice(-3), directive],
    },
  };
}

export function getActiveDirectivesForEnemy(
  memory: EnemyBattleMemory | undefined,
  enemyId: string,
  round?: number,
): ActiveEnemyDirective[] {
  const list = memory?.directivesByListener?.[enemyId];
  if (!list || list.length === 0) return [];
  return list.filter((d) => d.accepted && (round === undefined || d.expiresRound >= round));
}

export function getEffectiveFactsForEnemy(
  memory: EnemyBattleMemory | undefined,
  observerId: string,
  subject: Combatant,
): EffectiveCombatantFacts {
  const cues = memory?.visualCues[subject.id] ?? extractPublicVisualCues(subject);
  const witnessed = memory?.byObserver[observerId]?.[subject.id] ?? emptyWitnessedFacts();
  return {
    ...cues,
    ...witnessed,
    observedReachFt: Math.max(cues.observedReachFt, witnessed.witnessedReactionReachFt ?? 0),
    assumedCaster: cues.assumedCaster || Boolean(witnessed.witnessedSpellcast),
    assumedAreaThreatFt: Math.max(cues.assumedAreaThreatFt, witnessed.witnessedAreaRadiusFt ?? 0),
  };
}

function parseSaveKey(raw: unknown): SaveKey | undefined {
  if (typeof raw !== 'string') return undefined;
  const lower = raw.toLowerCase();
  if (lower === 'fortitude' || lower === 'fort') return 'fortitude';
  if (lower === 'reflex' || lower === 'ref') return 'reflex';
  if (lower === 'will') return 'will';
  return undefined;
}

function parseDegree(raw: unknown): DegreeOfSuccess | undefined {
  if (raw === 'criticalFailure' || raw === 'failure' || raw === 'success' || raw === 'criticalSuccess') {
    return raw;
  }
  return undefined;
}

/**
 * Advance enemy battlefield memory from newly committed native transaction
 * receipts, without duplicating combat resolution or peeking at hidden sheets.
 */
export function syncEnemyMemoryFromReceipts(
  memory: EnemyBattleMemory,
  receipts: readonly TransactionReceipt[],
  combatants: readonly Combatant[],
  _tileMap?: Map<string, GridTile>,
): EnemyBattleMemory {
  let next = refreshPublicVisualCues(memory, combatants);
  if (receipts.length <= memory.lastReceiptIndex) return next;

  const byId = new Map(combatants.map((c) => [c.id, c]));

  for (let i = memory.lastReceiptIndex; i < receipts.length; i++) {
    const receipt = receipts[i];
    if (!receipt) continue;

    for (const ev of receipt.events ?? []) {
      const data = ev.data ?? {};
      const actionIdLower = (ev.actionId ?? '').toLowerCase();

      if (ev.type === 'movement.completed') {
        const dist = typeof data.distanceFt === 'number' ? data.distanceFt : typeof data.movedFt === 'number' ? data.movedFt : 0;
        if (dist > 0) {
          next = recordPublicCombatObservation(next, { kind: 'movement_seen', actorId: ev.actorId, movedFt: dist }, combatants);
        }
      }

      if (ev.type === 'action.started' || ev.type === 'action.completed') {
        if (actionIdLower.includes('reactive-strike') || actionIdLower.includes('reactive_strike') || actionIdLower.includes('attack-of-opportunity')) {
          const reactor = byId.get(ev.actorId);
          const reachFt = typeof data.reachFt === 'number' ? data.reachFt : reactor ? extractPublicVisualCues(reactor).observedReachFt : 5;
          next = recordPublicCombatObservation(
            next,
            { kind: 'reaction_triggered', actorId: ev.actorId, reactionType: 'reactive_strike', reachFt },
            combatants,
          );
        }

        const areaRadius =
          typeof data.areaRadiusFt === 'number'
            ? data.areaRadiusFt
            : typeof data.radiusFt === 'number'
              ? data.radiusFt
              : 0;
        const damageType = typeof data.damageType === 'string' ? data.damageType : undefined;
        if (areaRadius > 0 || (actionIdLower.includes('spell') && ev.targetIds.length >= 2)) {
          next = recordPublicCombatObservation(
            next,
            {
              kind: 'area_effect',
              actorId: ev.actorId,
              radiusFt: areaRadius > 0 ? areaRadius : 15,
              damageType,
            },
            combatants,
          );
        } else if (actionIdLower.includes('spell') || actionIdLower.includes('cast')) {
          const isHealing = actionIdLower.includes('heal') || actionIdLower.includes('soothe');
          next = recordPublicCombatObservation(
            next,
            { kind: 'spell_seen', actorId: ev.actorId, damageType, isHealing },
            combatants,
          );
        }

        if (actionIdLower.includes('battle-medicine') || actionIdLower.includes('heal') || actionIdLower.includes('soothe')) {
          next = recordPublicCombatObservation(
            next,
            { kind: 'healing_seen', actorId: ev.actorId, targetId: ev.targetIds[0] },
            combatants,
          );
        }
      }

      if (ev.type === 'check.degree' || ev.type === 'check.after') {
        const saveKey = parseSaveKey(data.saveType ?? data.save ?? data.defense ?? data.selector);
        const degree = parseDegree(data.degree);
        const targetId = typeof data.subjectId === 'string' ? data.subjectId : ev.targetIds[0] ?? ev.actorId;
        if (saveKey && degree && targetId) {
          next = recordPublicCombatObservation(
            next,
            { kind: 'save_outcome', targetId, saveType: saveKey, degree },
            combatants,
          );
        }
      }

      if (ev.type === 'damage.after' || ev.type === 'damage.hpLost') {
        const targetId = typeof data.targetId === 'string' ? data.targetId : ev.targetIds[0];
        const damageType = typeof data.damageType === 'string' ? data.damageType : undefined;
        if (targetId && damageType) {
          if (data.immune === true || (typeof data.finalDamage === 'number' && data.finalDamage === 0 && typeof data.rawDamage === 'number' && data.rawDamage > 0 && data.resistanceApplied !== true)) {
            next = recordPublicCombatObservation(
              next,
              { kind: 'damage_response', targetId, damageType, response: 'immune' },
              combatants,
            );
          } else if (typeof data.weaknessApplied === 'number' && data.weaknessApplied > 0) {
            next = recordPublicCombatObservation(
              next,
              { kind: 'damage_response', targetId, damageType, response: 'weak' },
              combatants,
            );
          } else if (typeof data.resistanceApplied === 'number' && data.resistanceApplied > 0) {
            next = recordPublicCombatObservation(
              next,
              { kind: 'damage_response', targetId, damageType, response: 'resisted' },
              combatants,
            );
          }
        }
      }
    }
  }

  return {
    ...next,
    lastReceiptIndex: receipts.length,
  };
}
