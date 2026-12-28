import {spellAreaShape} from '../integration/spellTargeting';
/**
 * Intelligence-scaled tactical appraisal for enemy AI.
 *
 * Uses ONLY public board state, the enemy's own statblock/allies, and
 * `EnemyBattleMemory` (public visual cues + witnessed combat events).
 * Never reads hidden PC saves, AC, HP, weaknesses, resistances, or immunities.
 */
import type { Combatant, EnemyAbility, GridTile, SaveKey, WeaponAttack } from '../../../types/pf2e';
import {
  getActiveDirectivesForEnemy,
  getEffectiveFactsForEnemy,
  getKnownHazardKeysForEnemy,
  isEnemySquadRattled,
  type ActiveEnemyDirective,
  type EffectiveCombatantFacts,
  type EnemyBattleMemory,
} from './enemyBattleMemory';
import type { EnemyAIProfile } from './enemyCognition';
import { abilityEffect, areaWorth, STRIKE_SCORE } from './activityUtility';
import { creatureDistanceFt, tileKey, withinCreatureReach } from './gridGeometry';
import { isFlankedBy } from './defensiveGeometry';
import { meleeReachFt } from './sizeEffects';
import {getConditionValue} from './conditionState';
import {reconcileWaterbound,waterboundReactionBlocked} from '../integration/monsterWaterbound';

export type TacticalTier = 'mindless' | 'instinctive' | 'baseline_sapient' | 'tactical' | 'brilliant';

export type TacticalInsightKind =
  | 'avoid_reach_reaction'
  | 'spread_area_threat'
  | 'focus_area_caster'
  | 'exploit_weak_save'
  | 'exploit_damage_type'
  | 'avoid_resistance'
  | 'coordinate_flank'
  | 'protect_ally'
  | 'focus_healer'
  | 'exploit_reach_advantage'
  | 'leader_down'
  | 'use_cover_or_hazard';

export interface TacticalInsight {
  kind: TacticalInsightKind;
  targetId?: string;
  allyId?: string;
  damageType?: string;
  saveType?: SaveKey;
  priority: number;
}

export interface TacticalWeights {
  tier: TacticalTier;
  /** Respecting witnessed Reactive Strikes, reach envelopes, and intercept radii. */
  reactionCaution: number;
  /** Spacing out around witnessed (and for tactical+, assumed) AoE threats. */
  areaDiscipline: number;
  /** Choosing saves & damage types from witnessed outcomes (and public visual cues for tactical+). */
  saveAndDamageReasoning: number;
  /** Leveraging ally reach/flanking and screening fragile ranged/caster allies. */
  allyCoordination: number;
  /** Whether the creature anticipates assumed (not-yet-witnessed) AoE/save cues from silhouette & gear. */
  usesAssumedCues: boolean;
}

export function enemyTacticalTier(profile: EnemyAIProfile): TacticalTier {
  if (profile.sentience === 'mindless') return 'mindless';
  if (profile.sentience === 'instinctive') return 'instinctive';
  if (profile.intelligenceMod >= 4) return 'brilliant';
  if (profile.intelligenceMod >= 2) return 'tactical';
  return 'baseline_sapient';
}

export function tacticalWeights(profile: EnemyAIProfile): TacticalWeights {
  const tier = enemyTacticalTier(profile);
  const difficultyScale = Math.max(0.55, Math.min(1.15, profile.tactics > 0 ? 0.65 + profile.tactics * 0.45 : 0));
  switch (tier) {
    case 'mindless':
      return {
        tier,
        reactionCaution: 0,
        areaDiscipline: 0,
        saveAndDamageReasoning: 0,
        allyCoordination: 0,
        usesAssumedCues: false,
      };
    case 'instinctive':
      return {
        tier,
        reactionCaution: 0.15 * difficultyScale,
        areaDiscipline: 0.1 * difficultyScale,
        saveAndDamageReasoning: 0.2 * difficultyScale,
        allyCoordination: 0.15 * difficultyScale,
        usesAssumedCues: false,
      };
    case 'baseline_sapient':
      return {
        tier,
        reactionCaution: 0.48 * difficultyScale,
        areaDiscipline: 0.5 * difficultyScale,
        saveAndDamageReasoning: 0.58 * difficultyScale,
        allyCoordination: 0.5 * difficultyScale,
        usesAssumedCues: false,
      };
    case 'tactical':
      return {
        tier,
        reactionCaution: 0.85 * difficultyScale,
        areaDiscipline: 0.85 * difficultyScale,
        saveAndDamageReasoning: 0.88 * difficultyScale,
        allyCoordination: 0.85 * difficultyScale,
        usesAssumedCues: true,
      };
    case 'brilliant':
      return {
        tier,
        reactionCaution: 1.0 * difficultyScale,
        areaDiscipline: 1.0 * difficultyScale,
        saveAndDamageReasoning: 1.0 * difficultyScale,
        allyCoordination: 1.0 * difficultyScale,
        usesAssumedCues: true,
      };
  }
}

/**
 * Tactical weights adjusted for live squad morale: if the squad's leader
 * recently fell and no lieutenant has rallied them yet, allied coordination
 * and area discipline briefly dip until the squad regroups.
 */
export function effectiveTacticalWeights(
  profile: EnemyAIProfile,
  memory: EnemyBattleMemory | undefined,
  enemyId: string,
  round?: number,
): TacticalWeights {
  const base = tacticalWeights(profile);
  if (base.tier === 'mindless' || !isEnemySquadRattled(memory, enemyId, round)) {
    return base;
  }
  return {
    ...base,
    areaDiscipline: base.areaDiscipline * 0.6,
    allyCoordination: base.allyCoordination * 0.55,
  };
}

function directiveStanceWeight(directive: ActiveEnemyDirective): number {
  if (directive.stance === 'order') return 1.5;
  if (directive.stance === 'request') return 0.75;
  return 1.0;
}

function weaponDamageTypes(weapon: WeaponAttack): string[] {
  const types = new Set<string>();
  if (weapon.damageType) types.add(weapon.damageType.toLowerCase());
  for (const comp of weapon.damageComponents ?? []) {
    if (comp.type) types.add(comp.type.toLowerCase());
  }
  return [...types];
}

/**
 * Positive values indicate the enemy expects this save to be a vulnerable
 * target; negative values indicate the enemy expects it to be sturdy.
 * Derived strictly from witnessed outcomes + (for tactical+) public visual cues.
 */
export function inferSaveVulnerabilityScore(
  facts: EffectiveCombatantFacts,
  saveType: SaveKey,
  weights: TacticalWeights,
): number {
  let score = 0;

  // Witnessed save outcomes (available to baseline_sapient+ and weakly to instinctive)
  const tally = facts.saveOutcomes[saveType];
  if (tally) {
    score += Math.min(2.4, tally.weakSignals * 0.85) - Math.min(2.0, tally.strongSignals * 0.65);
  }

  // Public silhouette & gear cues (tactical / brilliant only — never peeks at hidden saves)
  if (weights.usesAssumedCues) {
    if (facts.armorVisualTier === 'heavy') {
      if (saveType === 'reflex') score += 0.9;
      if (saveType === 'fortitude') score -= 0.55;
    } else if (facts.armorVisualTier === 'unarmored' && facts.assumedCaster) {
      if (saveType === 'fortitude') score += 0.95;
      if (saveType === 'will') score -= 0.5;
    } else if (facts.armorVisualTier === 'unarmored') {
      if (saveType === 'fortitude') score += 0.45;
      if (saveType === 'reflex') score -= 0.35;
    }

    const traits = new Set(facts.visibleTraits);
    if (traits.has('animal') || traits.has('beast') || traits.has('large') || traits.has('huge')) {
      if (saveType === 'will') score += 0.75;
      if (saveType === 'fortitude') score -= 0.6;
    }
  }

  return score;
}

export function evaluateWeaponForTarget(
  enemy: Combatant,
  weapon: WeaponAttack,
  target: Combatant,
  profile: EnemyAIProfile,
  memory: EnemyBattleMemory | undefined,
  round?: number,
): { scoreDelta: number; insight?: TacticalInsight } {
  const weights = tacticalWeights(profile);
  if (weights.tier === 'mindless') return { scoreDelta: 0 };

  const facts = getEffectiveFactsForEnemy(memory, enemy.id, target);
  const dtypes = weaponDamageTypes(weapon);
  let scoreDelta = 0;
  let insight: TacticalInsight | undefined;

  for (const dt of dtypes) {
    const resp = facts.damageResponses[dt];
    if (resp === 'weak') {
      const bonus = 10 * weights.saveAndDamageReasoning;
      scoreDelta += bonus;
      if (!insight || bonus > insight.priority) {
        insight = { kind: 'exploit_damage_type', targetId: target.id, damageType: dt, priority: bonus };
      }
    } else if (resp === 'immune') {
      const pen = -16 * Math.max(0.35, weights.saveAndDamageReasoning);
      scoreDelta += pen;
      if (!insight || Math.abs(pen) > insight.priority) {
        insight = { kind: 'avoid_resistance', targetId: target.id, damageType: dt, priority: Math.abs(pen) };
      }
    } else if (resp === 'resisted') {
      const pen = -6 * weights.saveAndDamageReasoning;
      scoreDelta += pen;
      if (!insight || Math.abs(pen) > insight.priority) {
        insight = { kind: 'avoid_resistance', targetId: target.id, damageType: dt, priority: Math.abs(pen) };
      }
    }
  }

  // Accepted directives on damage type (orders commit subordinates even at lower Int)
  const directives = getActiveDirectivesForEnemy(memory, enemy.id, round);
  for (const d of directives) {
    if (d.targetId && d.targetId !== target.id) continue;
    const dt = d.damageType?.toLowerCase();
    if (!dt || !dtypes.includes(dt)) continue;
    const mult = directiveStanceWeight(d);
    if (d.kind === 'exploit_damage_type') {
      scoreDelta += 6 * mult;
    } else if (d.kind === 'avoid_resistance') {
      scoreDelta -= 8 * mult;
    }
  }

  // Reach advantage bonus when wielding a longer-reach melee weapon outside target's reach
  if (!weapon.isRanged && weights.reactionCaution > 0.3) {
    const myReach = meleeReachFt(enemy, weapon);
    const targetReach = Math.max(5, facts.observedReachFt);
    const dist = creatureDistanceFt(enemy, target);
    if (myReach > targetReach && dist > targetReach && dist <= myReach) {
      const bonus = 4.5 * weights.reactionCaution;
      scoreDelta += bonus;
      if (!insight || bonus > insight.priority) {
        insight = { kind: 'exploit_reach_advantage', targetId: target.id, priority: bonus };
      }
    }
  }

  return { scoreDelta, insight };
}

export function evaluateTargetTacticalBonus(
  enemy: Combatant,
  target: Combatant,
  allies: readonly Combatant[],
  allCombatants: readonly Combatant[],
  profile: EnemyAIProfile,
  memory: EnemyBattleMemory | undefined,
  candidateWeapons: readonly WeaponAttack[] = enemy.weapons,
  round?: number,
): { scoreDelta: number; insight?: TacticalInsight } {
  const weights = effectiveTacticalWeights(profile, memory, enemy.id, round);
  if (weights.tier === 'mindless') return { scoreDelta: 0 };

  const facts = getEffectiveFactsForEnemy(memory, enemy.id, target);
  let scoreDelta = 0;
  let insight: TacticalInsight | undefined;

  const consider = (next: TacticalInsight) => {
    if (!insight || next.priority > insight.priority) insight = next;
  };

  // 1. Witnessed healer focus
  if (facts.witnessedHealer && weights.allyCoordination > 0.3) {
    const bonus = 3.8 * weights.allyCoordination;
    scoreDelta += bonus;
    consider({ kind: 'focus_healer', targetId: target.id, priority: bonus + 2 });
  }

  // 2. Witnessed or assumed area-threat caster focus
  const areaThreat =
    facts.witnessedAreaRadiusFt && facts.witnessedAreaRadiusFt > 0
      ? 3.8 * weights.areaDiscipline
      : weights.usesAssumedCues && facts.assumedAreaThreatFt > 0
        ? 2.4 * weights.areaDiscipline
        : 0;
  if (areaThreat > 0) {
    scoreDelta += areaThreat;
    consider({ kind: 'focus_area_caster', targetId: target.id, priority: areaThreat + 1.5 });
  }

  // 3. Witnessed damage vulnerability/immunity fit against enemy's own arsenal
  if (candidateWeapons.length > 0 && weights.saveAndDamageReasoning > 0) {
    let bestWeaponMatch = -Infinity;
    let matchedWeakType: string | undefined;
    let allBlockedType: string | undefined;
    let anyNonImmune = false;

    for (const w of candidateWeapons) {
      const dtypes = weaponDamageTypes(w);
      let weaponScore = 0;
      let isImmune = false;
      for (const dt of dtypes) {
        const resp = facts.damageResponses[dt];
        if (resp === 'weak') {
          weaponScore += 4.2 * weights.saveAndDamageReasoning;
          matchedWeakType = dt;
        } else if (resp === 'immune') {
          weaponScore -= 5.0 * weights.saveAndDamageReasoning;
          isImmune = true;
          allBlockedType = dt;
        } else if (resp === 'resisted') {
          weaponScore -= 2.2 * weights.saveAndDamageReasoning;
        }
      }
      if (!isImmune) anyNonImmune = true;
      if (weaponScore > bestWeaponMatch) bestWeaponMatch = weaponScore;
    }

    if (matchedWeakType && bestWeaponMatch > 0) {
      scoreDelta += bestWeaponMatch;
      consider({
        kind: 'exploit_damage_type',
        targetId: target.id,
        damageType: matchedWeakType,
        priority: bestWeaponMatch + 2.5,
      });
    } else if (!anyNonImmune && allBlockedType) {
      const pen = -4.5 * weights.saveAndDamageReasoning;
      scoreDelta += pen;
      consider({
        kind: 'avoid_resistance',
        targetId: target.id,
        damageType: allBlockedType,
        priority: Math.abs(pen) + 1.5,
      });
    }
  }

  // 4. Ally capability synergy: pairing up with an ally who flanks, has reach, or has Reactive Strike
  if (weights.allyCoordination > 0.35 && allies.length > 0) {
    const assistingAlly = allies.find((ally) => {
      const allyReach = Math.max(5, ...ally.weapons.filter((w) => !w.isRanged).map((w) => meleeReachFt(ally, w)));
      return withinCreatureReach(ally, target, allyReach);
    });
    if (assistingAlly && isFlankedBy(target, enemy, [...allCombatants])) {
      const extraSynergy = (assistingAlly.hasReactiveStrike ? 2.2 : 1.4) * weights.allyCoordination;
      scoreDelta += extraSynergy;
      consider({
        kind: 'coordinate_flank',
        targetId: target.id,
        allyId: assistingAlly.id,
        priority: extraSynergy + 2,
      });
    }
  }

  // 5. Protecting a fragile ranged/caster ally currently threatened by this target
  if (weights.allyCoordination > 0.45 && enemy.tactics !== 'ranged_skirmisher' && enemy.tactics !== 'caster_support') {
    const threatenedFragileAlly = allies.find(
      (ally) =>
        (ally.tactics === 'caster_support' || ally.tactics === 'ranged_skirmisher') &&
        creatureDistanceFt(target, ally) <= Math.max(10, facts.observedReachFt),
    );
    if (threatenedFragileAlly) {
      const protectBonus = 3.2 * weights.allyCoordination;
      scoreDelta += protectBonus;
      consider({
        kind: 'protect_ally',
        targetId: target.id,
        allyId: threatenedFragileAlly.id,
        priority: protectBonus + 2.2,
      });
    }
  }

  // 6. Accepted hierarchical directives from allied barks (orders carry strongest pull)
  const directives = getActiveDirectivesForEnemy(memory, enemy.id, round);
  for (const d of directives) {
    if (d.targetId !== target.id) continue;
    const mult = directiveStanceWeight(d);
    if (
      d.kind === 'focus_healer' ||
      d.kind === 'focus_area_caster' ||
      d.kind === 'coordinate_flank' ||
      d.kind === 'protect_ally'
    ) {
      scoreDelta += 4.5 * mult;
    } else if (d.kind === 'exploit_damage_type' && d.damageType) {
      const dt = d.damageType.toLowerCase();
      if (candidateWeapons.some((w) => weaponDamageTypes(w).includes(dt))) {
        scoreDelta += 4.0 * mult;
      }
    }
  }

  return {
    scoreDelta: Math.max(-8, Math.min(12, scoreDelta)),
    insight,
  };
}

export function evaluateAbilityTacticalScore(
  enemy: Combatant,
  ability: EnemyAbility,
  targets: readonly Combatant[],
  allies: readonly Combatant[],
  profile: EnemyAIProfile,
  memory: EnemyBattleMemory | undefined,
  round?: number,
): { score: number; insight?: TacticalInsight } {
  const weights = effectiveTacticalWeights(profile, memory, enemy.id, round);
  if (targets.length === 0) return { score: -Infinity };

  const saveType: SaveKey | undefined = ability.saveType ?? ability.spell?.saveType;
  const damageType = (ability.damageType ?? ability.spell?.damageType)?.toLowerCase();

  // On the planner's scale a first Strike is worth about 14 and 14 more is
  // added for any ability, so an effect that states itself is put in Strikes.
  // What has been witnessed of each target is added below.
  const effect = abilityEffect(ability);
  let score = effect ? areaWorth(enemy, targets, effect) * STRIKE_SCORE - 14 : 4 + targets.length * 3.5;
  let insight: TacticalInsight | undefined;
  const consider = (next: TacticalInsight) => {
    if (!insight || next.priority > insight.priority) insight = next;
  };

  if (weights.tier === 'mindless') {
    return { score };
  }

  for (const target of targets) {
    const facts = getEffectiveFactsForEnemy(memory, enemy.id, target);

    if (saveType) {
      const vuln = inferSaveVulnerabilityScore(facts, saveType, weights);
      const delta = vuln * 4.5 * weights.saveAndDamageReasoning;
      score += delta;
      if (delta >= 2.2) {
        consider({
          kind: 'exploit_weak_save',
          targetId: target.id,
          saveType,
          priority: delta + 2,
        });
      }
    }

    if (damageType) {
      const resp = facts.damageResponses[damageType];
      if (resp === 'weak') {
        const delta = 8 * weights.saveAndDamageReasoning;
        score += delta;
        consider({
          kind: 'exploit_damage_type',
          targetId: target.id,
          damageType,
          priority: delta + 3,
        });
      } else if (resp === 'immune') {
        const pen = -14 * Math.max(0.4, weights.saveAndDamageReasoning);
        score += pen;
        consider({
          kind: 'avoid_resistance',
          targetId: target.id,
          damageType,
          priority: Math.abs(pen),
        });
      } else if (resp === 'resisted') {
        score -= 5 * weights.saveAndDamageReasoning;
      }
    }

    if (facts.witnessedHealer) {
      score += 2.2 * weights.allyCoordination;
    }
    if (facts.witnessedAreaRadiusFt) {
      score += 2.0 * weights.areaDiscipline;
    }
  }

  // Ally safety check for area abilities: enemies know their own allies' immunities
  // when witnessed or shared; penalize catching vulnerable allies.
  if (ability.type === 'aoe' || (ability.spell&&spellAreaShape(ability.spell))) {
    const radiusFt = ability.areaRadiusFt ?? ability.spell?.areaRadiusFt ?? 0;
    const isEmanation = (ability.areaShape ?? (ability.spell&&spellAreaShape(ability.spell))) === 'emanation';
    const center = isEmanation ? enemy : targets[0];
    if (radiusFt > 0 && center) {
      for (const ally of allies) {
        if (creatureDistanceFt(center, ally) <= radiusFt) {
          const allyImmune =
            damageType &&
            (ally.immunities?.some((im) => im.toLowerCase() === damageType) ||
              getEffectiveFactsForEnemy(memory, enemy.id, ally).damageResponses[damageType] === 'immune');
          if (!allyImmune) {
            score -= 8 * Math.max(0.5, weights.allyCoordination);
          }
        }
      }
    }
  }

  // Accepted hierarchical directives on save or damage type
  const directives = getActiveDirectivesForEnemy(memory, enemy.id, round);
  for (const d of directives) {
    const matchesTarget = !d.targetId || targets.some((t) => t.id === d.targetId);
    if (!matchesTarget) continue;
    const mult = directiveStanceWeight(d);
    if (d.kind === 'exploit_weak_save' && saveType && d.saveType === saveType) {
      score += 5.5 * mult;
    } else if (d.kind === 'exploit_damage_type' && damageType && d.damageType?.toLowerCase() === damageType) {
      score += 6.0 * mult;
    } else if (d.kind === 'avoid_resistance' && damageType && d.damageType?.toLowerCase() === damageType) {
      score -= 8.0 * mult;
    } else if (d.kind === 'focus_healer' || d.kind === 'focus_area_caster') {
      score += 3.5 * mult;
    }
  }

  return { score, insight };
}

export interface DestinationTacticalParams {
  enemy: Combatant;
  cx: number;
  cy: number;
  cz: number;
  nearestPc: Combatant;
  hostiles: readonly Combatant[];
  allies: readonly Combatant[];
  allCombatants: readonly Combatant[];
  tileMap: Map<string, GridTile>;
  profile: EnemyAIProfile;
  memory: EnemyBattleMemory | undefined;
  meleeWeapon: WeaponAttack | undefined;
  rangedWeapon: WeaponAttack | undefined;
  round?: number;
  /** Optional path tile keys traversed to reach (cx, cy) so known team hazards along the route are penalized. */
  pathKeys?: readonly string[];
  hazardsDisabled?: boolean;
}

export function evaluateDestinationTacticalDelta(
  params: DestinationTacticalParams,
): { scoreDelta: number; insight?: TacticalInsight } {
  const { enemy, cx, cy, cz, nearestPc, hostiles, allies, allCombatants, tileMap, profile, memory, meleeWeapon, rangedWeapon, round, pathKeys, hazardsDisabled } = params;
  const weights = effectiveTacticalWeights(profile, memory, enemy.id, round);
  const virtualEnemy: Combatant = { ...enemy, x: cx, y: cy, zFt: cz };
  // Project source-owned contact effects through the same rules owner as
  // ordinary movement, not from the creature's name or a duplicate tile rule.
  // Losing a future action or access to reactions is worth avoiding even for
  // instinctive creatures; a worthwhile attack can still justify leaving water.
  const contact=reconcileWaterbound(virtualEnemy,tileMap);
  let scoreDelta=contact===virtualEnemy?0:25*(getConditionValue(virtualEnemy,'Slowed')-getConditionValue(contact,'Slowed'))
    +10*(Number(waterboundReactionBlocked(virtualEnemy))-Number(waterboundReactionBlocked(contact)));
  if (weights.tier === 'mindless') return {scoreDelta};
  let insight: TacticalInsight | undefined;
  const consider = (next: TacticalInsight) => {
    if (!insight || next.priority > insight.priority) insight = next;
  };

  const isFragileBackline =
    enemy.tactics === 'ranged_skirmisher' ||
    enemy.tactics === 'caster_support' ||
    (Boolean(rangedWeapon) && !meleeWeapon);
  const myMeleeReach = meleeWeapon ? meleeReachFt(enemy, meleeWeapon) : meleeReachFt(enemy);

  // 1. Reach, Reactive Strike & movement-intercept envelopes
  if (weights.reactionCaution > 0) {
    for (const h of hostiles) {
      const facts = getEffectiveFactsForEnemy(memory, enemy.id, h);
      const threatReach = Math.max(5, facts.observedReachFt);
      const distAfter = creatureDistanceFt(virtualEnemy, h);
      const distBefore = creatureDistanceFt(enemy, h);
      const enemySpeed = facts.observedSpeedFt ?? 25;

      // Ranged / caster / fragile enemies avoid ending inside witnessed Reactive Strike reach or 1-Stride intercept
      if (isFragileBackline) {
        if (distAfter <= threatReach) {
          const pen = (facts.witnessedReactiveStrike ? -28 : -14) * weights.reactionCaution;
          scoreDelta += pen;
        } else if (distBefore <= threatReach && distAfter > threatReach) {
          const bonus = (facts.witnessedReactiveStrike ? 22 : 10) * weights.reactionCaution;
          scoreDelta += bonus;
          if (facts.witnessedReactiveStrike) {
            consider({ kind: 'avoid_reach_reaction', targetId: h.id, priority: bonus });
          }
        } else if (weights.usesAssumedCues && distAfter <= enemySpeed + threatReach && distAfter < distBefore) {
          // Tactical+ ranged units prefer staying outside a hostile's single-Stride intercept envelope when possible
          scoreDelta -= 8 * weights.reactionCaution;
        } else if (weights.usesAssumedCues && distAfter > enemySpeed + threatReach) {
          scoreDelta += 6 * weights.reactionCaution;
        }
      } else if (meleeWeapon) {
        // Frontliner with superior reach (e.g. 10 ft pike/glaive vs 5 ft foe): prefer holding the reach sweet-spot
        if (myMeleeReach > threatReach && distAfter > threatReach && distAfter <= myMeleeReach) {
          const bonus = (facts.witnessedReactiveStrike ? 22 : 14) * weights.reactionCaution;
          scoreDelta += bonus;
          consider({
            kind: facts.witnessedReactiveStrike ? 'avoid_reach_reaction' : 'exploit_reach_advantage',
            targetId: h.id,
            priority: bonus,
          });
        } else if (facts.witnessedReactiveStrike && distAfter <= threatReach && myMeleeReach > threatReach) {
          // Don't needlessly step inside a Reactive Strike creature's shorter reach when you have reach
          scoreDelta -= 14 * weights.reactionCaution;
        }
      }
    }
  }

  // 2. Witnessed & assumed area-threat spacing (anti-clump discipline)
  if (weights.areaDiscipline > 0 && allies.length > 0) {
    let maxActiveAreaRadius = 0;
    let areaCasterId: string | undefined;
    for (const h of hostiles) {
      const facts = getEffectiveFactsForEnemy(memory, enemy.id, h);
      const radius =
        facts.witnessedAreaRadiusFt && facts.witnessedAreaRadiusFt > 0
          ? facts.witnessedAreaRadiusFt
          : weights.usesAssumedCues && facts.assumedAreaThreatFt > 0
            ? facts.assumedAreaThreatFt
            : 0;
      if (radius > maxActiveAreaRadius) {
        maxActiveAreaRadius = radius;
        areaCasterId = h.id;
      }
    }

    if (maxActiveAreaRadius > 0) {
      const spreadThresholdFt = Math.max(10, Math.min(20, maxActiveAreaRadius));
      const alliesNearDest = allies.filter((a) => creatureDistanceFt(virtualEnemy, a) <= spreadThresholdFt).length;
      const alliesNearCurr = allies.filter((a) => creatureDistanceFt(enemy, a) <= spreadThresholdFt).length;
      if (alliesNearDest > 0) {
        scoreDelta -= alliesNearDest * (alliesNearDest >= 2 ? 14 : 9) * weights.areaDiscipline;
      }
      if (alliesNearCurr > alliesNearDest) {
        const relief = (alliesNearCurr - alliesNearDest) * 10 * weights.areaDiscipline;
        scoreDelta += relief;
        consider({ kind: 'spread_area_threat', targetId: areaCasterId, priority: relief + 4 });
      }
    }
  }

  // 3. Ally capability synergy: flanking with reach/Reactive Strike allies & protecting fragile allies
  if (weights.allyCoordination > 0.35 && allies.length > 0 && !isFragileBackline) {
    for (const h of hostiles) {
      if (withinCreatureReach(virtualEnemy, h, myMeleeReach) && isFlankedBy(h, virtualEnemy, [...allCombatants])) {
        const flankAlly = allies.find((a) => {
          const allyReach = Math.max(5, ...a.weapons.filter((w) => !w.isRanged).map((w) => meleeReachFt(a, w)));
          return withinCreatureReach(a, h, allyReach);
        });
        if (flankAlly) {
          const bonus = (flankAlly.hasReactiveStrike ? 14 : 9) * weights.allyCoordination;
          scoreDelta += bonus;
          consider({ kind: 'coordinate_flank', targetId: h.id, allyId: flankAlly.id, priority: bonus });
        }
      }
    }

    // Screen fragile allied casters/ranged units when a hostile closes in on them
    for (const ally of allies) {
      if (ally.tactics !== 'caster_support' && ally.tactics !== 'ranged_skirmisher') continue;
      const threat = hostiles.find((h) => creatureDistanceFt(h, ally) <= 10);
      if (threat && withinCreatureReach(virtualEnemy, threat, myMeleeReach)) {
        const bonus = 16 * weights.allyCoordination;
        scoreDelta += bonus;
        consider({ kind: 'protect_ally', targetId: threat.id, allyId: ally.id, priority: bonus + 2 });
      }
    }
  }

  // 4. Accepted hierarchical movement directives (e.g. "Break formation — spread out now!")
  const directives = getActiveDirectivesForEnemy(memory, enemy.id, round);
  for (const d of directives) {
    const mult = directiveStanceWeight(d);
    if (d.kind === 'spread_area_threat' && allies.length > 0) {
      const alliesNearDest = allies.filter((a) => creatureDistanceFt(virtualEnemy, a) <= 15).length;
      const alliesNearCurr = allies.filter((a) => creatureDistanceFt(enemy, a) <= 15).length;
      scoreDelta -= alliesNearDest * 12 * mult;
      if (alliesNearCurr > alliesNearDest) {
        scoreDelta += (alliesNearCurr - alliesNearDest) * 14 * mult;
      }
    } else if (d.kind === 'avoid_reach_reaction' && d.targetId) {
      const threat = hostiles.find((h) => h.id === d.targetId);
      if (threat) {
        const threatReach = Math.max(5, getEffectiveFactsForEnemy(memory, enemy.id, threat).observedReachFt);
        if (creatureDistanceFt(virtualEnemy, threat) <= threatReach) {
          scoreDelta -= 16 * mult;
        } else if (creatureDistanceFt(enemy, threat) <= threatReach) {
          scoreDelta += 16 * mult;
        }
      }
    } else if (
      (d.kind === 'focus_healer' || d.kind === 'focus_area_caster' || d.kind === 'coordinate_flank' || d.kind === 'protect_ally') &&
      d.targetId &&
      !isFragileBackline
    ) {
      const orderedTarget = hostiles.find((h) => h.id === d.targetId);
      if (orderedTarget && withinCreatureReach(virtualEnemy, orderedTarget, myMeleeReach)) {
        scoreDelta += 14 * mult;
      }
    }
  }

  // 5. Team-placed & witnessed hazard awareness + low cover & elevation
  const hazardAwareness =
    weights.tier === 'instinctive' ? 0.35 : weights.tier === 'baseline_sapient' ? 0.9 : 1.0;
  const knownHazards = getKnownHazardKeysForEnemy(memory, tileMap, hazardsDisabled);
  if (knownHazards.size > 0 && hazardAwareness > 0) {
    const destKey = tileKey(cx, cy);
    if (knownHazards.has(destKey)) {
      scoreDelta -= 65 * hazardAwareness;
    }
    if (pathKeys && pathKeys.length > 0) {
      let crossed = 0;
      for (const pk of pathKeys) {
        if (pk !== destKey && knownHazards.has(pk)) crossed++;
      }
      if (crossed > 0) {
        scoreDelta -= crossed * 45 * hazardAwareness;
      }
    }
    // Tactical+ defenders gain a positioning bonus when anchoring behind a known team hazard
    // so melee hostiles must cross or detour around the trap.
    if (weights.usesAssumedCues && !knownHazards.has(destKey)) {
      for (const hk of knownHazards) {
        const [hx, hy] = hk.split(',').map(Number);
        if (!Number.isFinite(hx) || !Number.isFinite(hy)) continue;
        const hazDistToMe = Math.max(Math.abs(cx - hx), Math.abs(cy - hy)) * 5;
        const hazDistToFoe = Math.max(Math.abs(nearestPc.x - hx), Math.abs(nearestPc.y - hy)) * 5;
        const myDistToFoe = Math.max(Math.abs(cx - nearestPc.x), Math.abs(cy - nearestPc.y)) * 5;
        if (hazDistToMe <= 10 && hazDistToFoe < myDistToFoe && hazDistToMe < myDistToFoe) {
          scoreDelta += 8 * weights.reactionCaution;
          break;
        }
      }
    }
  }

  // Low-cover tiles & high ground against observed ranged/caster threats
  const destTile = tileMap.get(tileKey(cx, cy));
  const anyRangedOrCasterFoe = hostiles.some((h) => {
    const f = getEffectiveFactsForEnemy(memory, enemy.id, h);
    return f.observedRangedWeapon || f.assumedCaster;
  });
  if (destTile?.terrain === 'cover' && anyRangedOrCasterFoe) {
    const coverBonus = (isFragileBackline ? 13 : 6) * Math.max(0.4, weights.reactionCaution);
    scoreDelta += coverBonus;
    if (tileMap.get(tileKey(enemy.x, enemy.y))?.terrain !== 'cover') {
      consider({ kind: 'use_cover_or_hazard', priority: coverBonus });
    }
  }
  if (isFragileBackline && cz > nearestPc.zFt) {
    scoreDelta += Math.min(10, (cz - nearestPc.zFt) * 0.6) * weights.reactionCaution;
  }

  return { scoreDelta, insight };
}
