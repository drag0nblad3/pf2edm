import type { Combatant, WeaponAttack } from '../../../types/pf2e';
import { ownsReviewedClassFeat } from '../imports/reviewedClassFeatOwnership';
import { activeClassStance, arcaneCascadeAmount } from '../../earlyClassFeatures';
import { exclusiveScopedEffect, replaceExclusiveScopedEffect } from '../effects/sourceScopedEffects';
import { creatureDistanceFt } from '../combat/gridGeometry';
import { planCombatActionDebit, applyCombatActionDebit } from './combatActionDebit';
import { applyCombatDamage } from './combatDamage';
import type { DieRoller } from '../resolution/checks';
import { twistingTreeGrip } from './magusTwistingTree';

export const MAGUS_FEAT_IDS = {
  arcaneFists: 'feats:L5nSP8CkHWSLp2vV',
  magusAnalysis: 'feats:0yPbPVEESwB6Bdfw',
  raiseATome: 'feats:JoxEspM0kbCop7og',
  expansiveSpellstrike: 'feats:84n92oBsRVCxjifM',
  spiritSheath: 'feats:2AeGnjk4EAqFDvK8',
  spellParry: 'feats:X9AkydrMdFwg7qIn',
  burningCascade: 'feats:WtZ5I3ZSERE3hiW0',
  devastatingSpellstrike: 'feats:amPQHO9O86G6AC4P',
  distractingSpellstrike: 'feats:tIeVe9jOmxW7NgCK',
  runningRecharge: 'feats:Q47qXtK2cevjYUXe',
  studentOfTheStaff: 'feats:3R9l2t1ycN8iwmdU',
} as const;

const ANALYSIS_IMMUNITY_PREFIX = MAGUS_FEAT_IDS.magusAnalysis + ':immune:';
const SPELL_PARRY_SOURCE = MAGUS_FEAT_IDS.spellParry;
const BURNING_CASCADE_IMMUNITY_PREFIX = MAGUS_FEAT_IDS.burningCascade + ':immune:';

function ownsMagus(actor: Combatant, source: string, name: string, level: number): boolean {
  return ownsReviewedClassFeat(actor, { source, name, className: 'magus', level }, true);
}

// --- Arcane Fists (L1, passive) ---
export function projectArcaneFistsWeapon(actor: Combatant, weapon: WeaponAttack): WeaponAttack {
  if (!ownsMagus(actor, MAGUS_FEAT_IDS.arcaneFists, 'Arcane Fists', 1)) return weapon;
  const isUnarmed = weapon.traits.some((t) => t.trim().toLowerCase() === 'unarmed');
  if (!isUnarmed) return weapon;
  const isFist = weapon.name.trim().toLowerCase() === 'fist';
  const traits = weapon.traits.some((t) => t.trim().toLowerCase() === 'arcane') ? [...weapon.traits] : [...weapon.traits, 'Arcane'];
  return {
    ...weapon,
    traits,
    ...(isFist ? { damageDie: Math.max(6, weapon.damageDie) } : {}),
  };
}

export function arcaneFistsRemovesLethalPenalty(actor: Combatant): boolean {
  return ownsMagus(actor, MAGUS_FEAT_IDS.arcaneFists, 'Arcane Fists', 1);
}

// --- Magus's Analysis (L1, 1 action) ---
export function resolveMagusAnalysis(
  state: readonly Combatant[],
  actorId: string,
  targetId: string,
  hitTargetThisTurn: boolean,
): { state: Combatant[]; circumstanceBonus: number; recharged: boolean } | undefined {
  const actor = state.find((c) => c.id === actorId);
  const target = state.find((c) => c.id === targetId);
  if (!actor || !target || target.defeated || target.side === actor.side) return undefined;
  if (!ownsMagus(actor, MAGUS_FEAT_IDS.magusAnalysis, "Magus's Analysis", 1)) return undefined;
  const immuneKey = ANALYSIS_IMMUNITY_PREFIX + targetId;
  if (exclusiveScopedEffect(actor.sourceScopedEffects ?? [], actorId, immuneKey)) return undefined;
  const debit = planCombatActionDebit(state, actorId, 1);
  if (!debit) return undefined;
  const next = applyCombatActionDebit(state, debit).map((c) =>
    c.id === actorId
      ? {
          ...c,
          spellstrikeSpent: false,
          sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, immuneKey, {
            targetId,
            option: 'immune',
            duration: { kind: 'daily-preparations', actorId: c.id },
          }),
        }
      : c,
  );
  return { state: next, circumstanceBonus: hitTargetThisTurn ? 1 : 0, recharged: true };
}

// --- Raise a Tome (L1, passive) ---
export function raiseATomeStats(actor: Combatant, bookRaised: boolean): { acBonus: number; recallBonus: number; hardness: number; maxHp: number; brokenThreshold: number } | undefined {
  if (!ownsMagus(actor, MAGUS_FEAT_IDS.raiseATome, 'Raise a Tome', 1)) return undefined;
  return {
    acBonus: bookRaised ? 2 : 0,
    recallBonus: bookRaised ? 1 : 0,
    hardness: 3,
    maxHp: 12,
    brokenThreshold: 6,
  };
}

// --- Expansive Spellstrike (L2, passive) ---
export function canExpansiveSpellstrike(actor: Combatant, areaType: string | undefined): boolean {
  if (!ownsMagus(actor, MAGUS_FEAT_IDS.expansiveSpellstrike, 'Expansive Spellstrike', 2)) return false;
  const kind = areaType?.trim().toLowerCase();
  return kind === 'burst' || kind === 'cone' || kind === 'line';
}

// --- Spirit Sheath (L2, passive) ---
export function spiritSheathSpec(actor: Combatant): { concealBonus: 2; maxBulk: 1; counteractRank: number; freeDrawDuringSpellstrike: true } | undefined {
  if (!ownsMagus(actor, MAGUS_FEAT_IDS.spiritSheath, 'Spirit Sheath', 2)) return undefined;
  return {
    concealBonus: 2,
    maxBulk: 1,
    counteractRank: Math.ceil(actor.level / 2),
    freeDrawDuringSpellstrike: true,
  };
}

// --- Spell Parry (L2, 1 action) ---
export function resolveSpellParry(state: readonly Combatant[], actorId: string): Combatant[] | undefined {
  const actor = state.find((c) => c.id === actorId);
  if (!actor || !ownsMagus(actor, MAGUS_FEAT_IDS.spellParry, 'Spell Parry', 2) || (actor.freeHands ?? 0) < 1) return undefined;
  const debit = planCombatActionDebit(state, actorId, 1);
  if (!debit) return undefined;
  return applyCombatActionDebit(state, debit).map((c) =>
    c.id === actorId
      ? {
          ...c,
          sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, SPELL_PARRY_SOURCE, {
            targetId: c.id,
            option: 'active',
            duration: { kind: 'turns', actorId: c.id, boundary: 'start', remaining: 1 },
          }),
        }
      : c,
  );
}

export function spellParryBonus(actor: Combatant): number {
  if (!ownsMagus(actor, MAGUS_FEAT_IDS.spellParry, 'Spell Parry', 2) || (actor.freeHands ?? 0) < 1) return 0;
  return exclusiveScopedEffect(actor.sourceScopedEffects ?? [], actor.id, SPELL_PARRY_SOURCE) ? 1 : 0;
}

// --- Burning Cascade (L4, passive on Arcane Cascade entry) ---
export function settleBurningCascade(
  state: readonly Combatant[],
  magusId: string,
  damageType: string,
  roll: DieRoller,
): { state: Combatant[]; hitTargetIds: string[]; damagePerTarget: number } {
  const magus = state.find((c) => c.id === magusId);
  if (!magus || !ownsMagus(magus, MAGUS_FEAT_IDS.burningCascade, 'Burning Cascade', 4)) {
    return { state: [...state], hitTargetIds: [], damagePerTarget: 0 };
  }
  const amount = arcaneCascadeAmount(magus.level);
  let next = [...state];
  const hitTargetIds: string[] = [];
  for (const foe of state) {
    if (foe.defeated || foe.side === magus.side || creatureDistanceFt(magus, foe) > 5) continue;
    const immuneKey = BURNING_CASCADE_IMMUNITY_PREFIX + foe.id;
    const currentMagus = next.find((c) => c.id === magusId)!;
    if (exclusiveScopedEffect(currentMagus.sourceScopedEffects ?? [], magusId, immuneKey)) continue;
    const dmg = applyCombatDamage(next, { targetId: foe.id, rawDamage: amount, damageType, isCrit: false }, magusId, roll);
    next = dmg.state.map((c) =>
      c.id === magusId
        ? {
            ...c,
            sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, immuneKey, {
              targetId: foe.id,
              option: 'immune',
              duration: { kind: 'turns', actorId: c.id, boundary: 'start', remaining: 10 },
            }),
          }
        : c,
    );
    hitTargetIds.push(foe.id);
  }
  return { state: next, hitTargetIds, damagePerTarget: amount };
}

// --- Devastating Spellstrike (L4, 2 actions, Inexorable Iron) ---
export function devastatingSpellstrikeSplash(actor: Combatant): number {
  if (!ownsMagus(actor, MAGUS_FEAT_IDS.devastatingSpellstrike, 'Devastating Spellstrike', 4)) return 0;
  if (actor.playerSubclass !== 'Inexorable Iron') return 0;
  const base = actor.level >= 19 ? 5 : actor.level >= 14 ? 4 : actor.level >= 9 ? 3 : 2;
  const cascade = activeClassStance(actor) === 'Arcane Cascade' ? arcaneCascadeAmount(actor.level) : 0;
  return base + cascade;
}

export function settleDevastatingSpellstrikeSplash(
  state: readonly Combatant[],
  magusId: string,
  primaryTargetId: string,
  damageType: string,
  roll: DieRoller,
): Combatant[] {
  const magus = state.find((c) => c.id === magusId);
  const primary = state.find((c) => c.id === primaryTargetId);
  if (!magus || !primary) return [...state];
  const splash = devastatingSpellstrikeSplash(magus);
  if (splash <= 0) return [...state];
  let next = [...state];
  for (const foe of state) {
    if (foe.id === primaryTargetId || foe.defeated || foe.side === magus.side || creatureDistanceFt(primary, foe) > 5) continue;
    next = applyCombatDamage(next, { targetId: foe.id, rawDamage: splash, damageType, isCrit: false }, magusId, roll).state;
  }
  return next;
}

// --- Distracting Spellstrike (L4, 2 actions, Laughing Shadow) ---
export function distractingSpellstrikeFeintBonus(actor: Combatant): { allowed: boolean; statusBonus: number } {
  const allowed =
    ownsMagus(actor, MAGUS_FEAT_IDS.distractingSpellstrike, 'Distracting Spellstrike', 4) &&
    actor.playerSubclass === 'Laughing Shadow' &&
    (actor.freeHands ?? 0) >= 1 &&
    !actor.spellstrikeSpent;
  if (!allowed) return { allowed: false, statusBonus: 0 };
  const statusBonus = activeClassStance(actor) === 'Arcane Cascade' ? arcaneCascadeAmount(actor.level) : 0;
  return { allowed: true, statusBonus };
}

// --- Running Recharge (L4, 1 action) ---
export function resolveRunningRecharge(state: readonly Combatant[], actorId: string): Combatant[] | undefined {
  const actor = state.find((c) => c.id === actorId);
  if (!actor || !ownsMagus(actor, MAGUS_FEAT_IDS.runningRecharge, 'Running Recharge', 4)) return undefined;
  const debit = planCombatActionDebit(state, actorId, 1);
  if (!debit) return undefined;
  return applyCombatActionDebit(state, debit).map((c) => (c.id === actorId ? { ...c, spellstrikeSpent: false } : c));
}

// --- Student of the Staff (L4, passive, Twisting Tree) ---
export function projectStudentOfTheStaffWeapon(actor: Combatant, weapon: WeaponAttack): WeaponAttack {
  if (!ownsMagus(actor, MAGUS_FEAT_IDS.studentOfTheStaff, 'Student of the Staff', 4)) return weapon;
  if (!twistingTreeGrip(actor, weapon) || activeClassStance(actor) !== 'Arcane Cascade') return weapon;
  const traits = weapon.traits.some((t) => /^deadly\b/i.test(t.trim())) ? [...weapon.traits] : [...weapon.traits, 'Deadly d6'];
  return { ...weapon, traits };
}
