import type { CombatObjective, SkillKey } from '../../../types/pf2e';
import { getLevelDC } from '../../../lib/pf2eRules';

interface FightEnding {
  readonly id: string;
  readonly title: string;
  /** Level of the creature that has to be won over; sets the level-based DC. */
  readonly level: number;
  readonly skills: readonly SkillKey[];
  readonly description: string;
  readonly completionText: string;
}

/** Foes who can be calmed or talked down at any point. Hard DC (level-based +2)
 * and three successes, so it takes the party real actions while foes still act. */
export function calmFoes(ending: FightEnding): CombatObjective {
  return {
    id: ending.id, title: ending.title, description: ending.description, completionText: ending.completionText,
    kind: 'interact_check', skills: [...ending.skills], dc: getLevelDC(ending.level) + 2,
    actions: 1, requiredSuccesses: 3, endsCombatOnComplete: true,
  };
}

/** Foes who yield, bargain or concede a bout once the fight has turned against them. */
export function acceptSurrender(ending: FightEnding, enemyHpPct = 50): CombatObjective {
  return {
    id: ending.id, title: ending.title, description: ending.description, completionText: ending.completionText,
    kind: 'morale_surrender', skills: [...ending.skills], dc: getLevelDC(ending.level),
    actions: 1, requiredSuccesses: 1, unlockWhenEnemyHpPctBelow: enemyHpPct, endsCombatOnComplete: true,
  };
}
