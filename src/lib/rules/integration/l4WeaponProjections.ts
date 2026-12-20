import type { Combatant, WeaponAttack } from '../../../types/pf2e';
import { ownsReviewedClassFeat } from '../imports/reviewedClassFeatOwnership';
import { activeClassStance } from '../../earlyClassFeatures';
import { twistingTreeGrip } from './magusTwistingTree';
import { exclusiveScopedEffect } from '../effects/sourceScopedEffects';
import { hasCondition } from '../combat/conditionState';
import { isDniFeat } from '../../compendium/contentDni';

/** Leaf-only weapon projection and Strike extra-dice helpers for L1–L4 class
 * feats, avoiding ESM circular imports with action/debit modules. */
export const PROUD_NAIL_ACTION = 'feats:YHeKwgJq1zkdcV0p';
const TAUNT_SOURCE = 'actions:4DYFJ4TUsNkgFBDb';
const ARCANE_FISTS = { source: 'feats:L5nSP8CkHWSLp2vV', name: 'Arcane Fists', className: 'magus', level: 1 };
const STUDENT_OF_THE_STAFF = { source: 'feats:3R9l2t1ycN8iwmdU', name: 'Student of the Staff', className: 'magus', level: 4 };
const PROUD_NAIL = { source: 'feats:YHeKwgJq1zkdcV0p', name: 'Proud Nail', className: 'guardian', level: 4 };
const GHOST_WRANGLER = { source: 'feats:00OnDt8UEMwfoYWH', name: 'Ghost Wrangler', className: 'barbarian', level: 4 };

const hasTrait = (traits: readonly string[], name: string) =>
  traits.some((t) => t.trim().toLowerCase() === name.toLowerCase());

/** Apply passive weapon-trait and die upgrades from Arcane Fists, Student of the Staff, and Ghost Wrangler. */
export function projectL4ClassWeapon(actor: Combatant, weapon: WeaponAttack): WeaponAttack {
  let out = weapon;
  const isUnarmed = hasTrait(out.traits, 'unarmed');
  if (isUnarmed && ownsReviewedClassFeat(actor, ARCANE_FISTS, true)) {
    const isFist = out.name.trim().toLowerCase() === 'fist';
    const traits = hasTrait(out.traits, 'arcane') ? out.traits : [...out.traits, 'Arcane'];
    out = { ...out, traits, ...(isFist ? { damageDie: Math.max(6, out.damageDie) } : {}) };
  }
  if (
    ownsReviewedClassFeat(actor, STUDENT_OF_THE_STAFF, true) &&
    twistingTreeGrip(actor, out) &&
    activeClassStance(actor) === 'Arcane Cascade' &&
    !out.traits.some((t) => /^deadly\b/i.test(t.trim()))
  ) {
    out = { ...out, traits: [...out.traits, 'Deadly d6'] };
  }
  if (
    isUnarmed &&
    ownsReviewedClassFeat(actor, GHOST_WRANGLER, true) &&
    hasCondition(actor, 'Raging') &&
    !hasTrait(out.traits, 'ghost touch')
  ) {
    out = { ...out, traits: [...out.traits, 'Ghost Touch'] };
  }
  return out;
}

/** Proud Nail extra weapon damage dice (1 / 2 at L10+ / 3 at L18+) against a taunted Off-Guard target. */
export function proudNailStrikeExtraDice(actor: Combatant, target: Combatant, actionId: string): number {
  if (actionId !== PROUD_NAIL_ACTION || isDniFeat(PROUD_NAIL.name, PROUD_NAIL.source)) return 0;
  if (!ownsReviewedClassFeat(actor, PROUD_NAIL, true)) return 0;
  const mark = exclusiveScopedEffect(actor.sourceScopedEffects ?? [], actor.id, TAUNT_SOURCE);
  if (mark?.targetId !== target.id || !hasCondition(target, 'Off-Guard')) return 0;
  return actor.level >= 18 ? 3 : actor.level >= 10 ? 2 : 1;
}
