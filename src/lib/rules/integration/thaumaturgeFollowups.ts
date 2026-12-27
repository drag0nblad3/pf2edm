import type { Combatant, DegreeOfSuccess } from '../../../types/pf2e';
import { ownsReviewedClassFeat } from '../imports/reviewedClassFeatOwnership';
import { exclusiveScopedEffect, replaceExclusiveScopedEffect, removeScopedSource } from '../effects/sourceScopedEffects';
import { creatureDistanceFt } from '../combat/gridGeometry';
import { hasCondition, removeCondition } from '../combat/conditionState';
import { settleCombatConditionGrants } from './combatConditionGrants';
import { planCombatActionDebit, applyCombatActionDebit } from './combatActionDebit';
import { resolveRolledEffectSave } from '../combat/statistics';
import { evaluateCheckDegree, resolveFlatCheck, dieRollerFromRandom } from '../resolution/checks';
import type { RandomSource } from '../core/contracts';
import { isThaumaturge, implementHeld, exploitCreatureKey } from './thaumaturge';

export const THAUMATURGE_FEAT_IDS = {
  ammunitionThaumaturgy: 'feats:tn1PajS2DrHeBlGg',
  divineDisharmony: 'feats:fUR72e3t7p2IcqqG',
  rootToLife: 'feats:oQVp2UhXVBcELma5',
  scrollThaumaturgy: 'feats:sf73K6f8xlfhHS1n',
  callImplement: 'feats:bPMYOiiqhrb098s6',
  esotericWarden: 'feats:P6cTyDMTXcC8HBDr',
  talismanEsoterica: 'feats:ygCLN0brunmBYtJR',
  turnAwayMisfortune: 'feats:17jjQPpnBkHRkzPE',
  breachedDefenses: 'feats:5EzJVhiHQvr3v72n',
  instructiveStrike: 'feats:6TlBZSPr18Y8WiNk',
  thaumaturgicRitualist: 'feats:yMj9WfPctWQC7be2',
  oneMoreActivation: 'feats:yfzpmSF9IYsMeKxo',
  scrollEsoterica: 'feats:OqObuRB8oVSAEKFR',
  sympatheticVulnerabilities: 'feats:d00Ip4YHVmk2tecD',
  cursedEffigy: 'feats:kPjBGlHMvBqFXNq2',
  elaborateTalismanEsoterica: 'feats:VO8HbMQ79NULE4FQ',
  incredibleFamiliar: 'feats:Joy1e6pdqx6fN9mH',
  knowItAll: 'feats:1qJCMbs3zcPMWDux',
} as const;

const ESOTERIC_WARDEN_AC = THAUMATURGE_FEAT_IDS.esotericWarden + ':ac';
const ESOTERIC_WARDEN_SAVE = THAUMATURGE_FEAT_IDS.esotericWarden + ':save';
const ESOTERIC_WARDEN_USED = THAUMATURGE_FEAT_IDS.esotericWarden + ':used:';
const CALL_IMPLEMENT_BLOCKED = THAUMATURGE_FEAT_IDS.callImplement + ':blocked:';
const BREACHED_DEFENSE_SOURCE = THAUMATURGE_FEAT_IDS.breachedDefenses;

function ownsThaum(actor: Combatant, source: string, name: string, level: number): boolean {
  return ownsReviewedClassFeat(actor, { source, name, className: 'thaumaturge', level }, true);
}

// --- Divine Disharmony (L1, 1 action) ---
const DEVOUT_TRAITS = new Set(['celestial', 'fiend', 'monitor', 'angel', 'archon', 'azata', 'demon', 'devil', 'daemon', 'psychopomp', 'divine']);
export function isDevotedToDeity(target: Combatant): boolean {
  if (target.className?.trim().toLowerCase() === 'cleric' || target.className?.trim().toLowerCase() === 'champion') return true;
  return (target.traits ?? []).some((t) => DEVOUT_TRAITS.has(t.trim().toLowerCase()));
}

// --- Scroll Thaumaturgy (L1, passive) ---
export function thaumaturgeScrollAuthority(actor: Combatant): { anyTradition: true; dc: number; usesImplementHand: true } | undefined {
  if (!ownsThaum(actor, THAUMATURGE_FEAT_IDS.scrollThaumaturgy, 'Scroll Thaumaturgy', 1) || !Number.isFinite(actor.classDC)) return undefined;
  return { anyTradition: true, dc: actor.classDC!, usesImplementHand: true };
}

// --- Esoteric Warden (L2, passive) ---
export function grantEsotericWarden(
  actor: Combatant,
  target: Combatant,
  degree: DegreeOfSuccess,
): Combatant {
  const bonus = degree === 'criticalSuccess' ? 2 : degree === 'success' ? 1 : 0;
  let effects = removeScopedSource(removeScopedSource(actor.sourceScopedEffects ?? [], actor.id, ESOTERIC_WARDEN_AC), actor.id, ESOTERIC_WARDEN_SAVE);
  if (!bonus || !ownsThaum(actor, THAUMATURGE_FEAT_IDS.esotericWarden, 'Esoteric Warden', 2)) {
    return { ...actor, sourceScopedEffects: effects };
  }
  const key = exploitCreatureKey(target) ?? target.id;
  const usedSource = ESOTERIC_WARDEN_USED + key;
  if (exclusiveScopedEffect(effects, actor.id, usedSource)) return { ...actor, sourceScopedEffects: effects };
  effects = replaceExclusiveScopedEffect(effects, actor.id, usedSource, {
    targetId: target.id,
    option: 'used',
    duration: { kind: 'daily-preparations', actorId: actor.id },
  });
  effects = replaceExclusiveScopedEffect(effects, actor.id, ESOTERIC_WARDEN_AC, {
    targetId: target.id,
    option: String(bonus),
    duration: { kind: 'daily-preparations', actorId: actor.id },
  });
  effects = replaceExclusiveScopedEffect(effects, actor.id, ESOTERIC_WARDEN_SAVE, {
    targetId: target.id,
    option: String(bonus),
    duration: { kind: 'daily-preparations', actorId: actor.id },
  });
  return { ...actor, sourceScopedEffects: effects };
}

export function esotericWardenBonus(actor: Combatant, attackerId: string | undefined, kind: 'ac' | 'save'): number {
  if (!attackerId) return 0;
  const source = kind === 'ac' ? ESOTERIC_WARDEN_AC : ESOTERIC_WARDEN_SAVE;
  const mark = exclusiveScopedEffect(actor.sourceScopedEffects ?? [], actor.id, source);
  if (!mark || mark.targetId !== attackerId) return 0;
  const bonus = Number(mark.option);
  return bonus === 1 || bonus === 2 ? bonus : 0;
}

export function consumeEsotericWardenBonus(actor: Combatant, attackerId: string, kind: 'ac' | 'save'): { actor: Combatant; bonus: number } {
  const bonus = esotericWardenBonus(actor, attackerId, kind);
  if (!bonus) return { actor, bonus: 0 };
  const source = kind === 'ac' ? ESOTERIC_WARDEN_AC : ESOTERIC_WARDEN_SAVE;
  return {
    actor: { ...actor, sourceScopedEffects: removeScopedSource(actor.sourceScopedEffects ?? [], actor.id, source) },
    bonus,
  };
}

// --- Talisman Esoterica (L2) + Elaborate Talisman Esoterica (L8) ---
export function talismanEsotericaDailySpec(actor: Combatant): { count: number; maxItemLevel: number } | undefined {
  if (!ownsThaum(actor, THAUMATURGE_FEAT_IDS.talismanEsoterica, 'Talisman Esoterica', 2)) return undefined;
  const elaborate = ownsThaum(actor, THAUMATURGE_FEAT_IDS.elaborateTalismanEsoterica, 'Elaborate Talisman Esoterica', 8);
  const elaborateCount = elaborate
    ? (actor.feats ?? []).filter(f => f.publishedFeatSourceId === THAUMATURGE_FEAT_IDS.elaborateTalismanEsoterica || f.name.trim().toLowerCase() === 'elaborate talisman esoterica').length
    : 0;
  const count = elaborateCount >= 2 && actor.level >= 14 ? 6 : elaborate ? 4 : 2;
  return { count, maxItemLevel: Math.floor(actor.level / 2) };
}

// --- Turn Away Misfortune (L2, reaction) ---
export function canTurnAwayMisfortune(actor: Combatant, hasMisfortune: boolean, hasOtherFortune: boolean): boolean {
  return hasMisfortune && !hasOtherFortune && ownsThaum(actor, THAUMATURGE_FEAT_IDS.turnAwayMisfortune, 'Turn Away Misfortune', 2);
}

// --- Breached Defenses (L4, passive) ---
export function recordBreachedDefense(actor: Combatant, targetId: string, resistanceType: string): Combatant {
  if (!ownsThaum(actor, THAUMATURGE_FEAT_IDS.breachedDefenses, 'Breached Defenses', 4) || !resistanceType.trim()) return actor;
  return {
    ...actor,
    sourceScopedEffects: replaceExclusiveScopedEffect(actor.sourceScopedEffects ?? [], actor.id, BREACHED_DEFENSE_SOURCE, {
      targetId,
      option: resistanceType.trim().toLowerCase(),
      duration: { kind: 'until-removed' },
    }),
  };
}

export function breachedDefenseForTarget(actor: Combatant, targetId: string): string | undefined {
  if (!ownsThaum(actor, THAUMATURGE_FEAT_IDS.breachedDefenses, 'Breached Defenses', 4)) return undefined;
  const mark = exclusiveScopedEffect(actor.sourceScopedEffects ?? [], actor.id, BREACHED_DEFENSE_SOURCE);
  return mark?.targetId === targetId ? mark.option : undefined;
}

// --- Thaumaturgic Ritualist (L4, passive) ---
export function thaumaturgicRitualistSpec(actor: Combatant): { primaryCheckCircumstanceBonus: 2; ritualCount: number; maxRitualRank: number } | undefined {
  if (!ownsThaum(actor, THAUMATURGE_FEAT_IDS.thaumaturgicRitualist, 'Thaumaturgic Ritualist', 4)) return undefined;
  const extra = Math.max(0, Math.floor((actor.level - 4) / 4));
  return { primaryCheckCircumstanceBonus: 2, ritualCount: 2 + extra, maxRitualRank: Math.floor(actor.level / 2) };
}

// --- Scroll Esoterica (L6, passive; upgrades at L8) ---
export function scrollEsotericaDailySpec(actor: Combatant): { ranks: readonly number[] } | undefined {
  if (!ownsThaum(actor, THAUMATURGE_FEAT_IDS.scrollThaumaturgy, 'Scroll Thaumaturgy', 1)) return undefined;
  if (!ownsThaum(actor, THAUMATURGE_FEAT_IDS.scrollEsoterica, 'Scroll Esoterica', 6)) return undefined;
  return { ranks: actor.level >= 8 ? [1, 2] : [1] };
}

// --- One More Activation (L6, passive, 1/day) ---
const ONE_MORE_ACTIVATION_USED = THAUMATURGE_FEAT_IDS.oneMoreActivation + ':used';
export function canUseOneMoreActivation(actor: Combatant, itemLevel: number): boolean {
  if (!ownsThaum(actor, THAUMATURGE_FEAT_IDS.oneMoreActivation, 'One More Activation', 6)) return false;
  if (!Number.isFinite(itemLevel) || itemLevel > Math.floor(actor.level / 2)) return false;
  return !exclusiveScopedEffect(actor.sourceScopedEffects ?? [], actor.id, ONE_MORE_ACTIVATION_USED);
}

export function spendOneMoreActivation(actor: Combatant, itemLevel: number): Combatant | undefined {
  if (!canUseOneMoreActivation(actor, itemLevel)) return undefined;
  return {
    ...actor,
    sourceScopedEffects: replaceExclusiveScopedEffect(actor.sourceScopedEffects ?? [], actor.id, ONE_MORE_ACTIVATION_USED, {
      targetId: actor.id,
      option: 'used',
      duration: { kind: 'daily-preparations', actorId: actor.id },
    }),
  };
}

// --- Incredible Familiar (L8, passive) ---
export function thaumaturgeFamiliarAbilityCount(actor: Combatant): number {
  if (ownsThaum(actor, THAUMATURGE_FEAT_IDS.incredibleFamiliar, 'Incredible Familiar', 8)) return 6;
  return 2;
}

// --- Know-It-All (L8, passive) ---
export function ownsKnowItAll(actor: Combatant): boolean {
  return ownsThaum(actor, THAUMATURGE_FEAT_IDS.knowItAll, 'Know-It-All', 8);
}
