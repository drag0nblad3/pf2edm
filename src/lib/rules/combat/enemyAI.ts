import { meleeReachFt } from './sizeEffects';
import { creatureDistanceFt, canStandInFootprint } from './gridGeometry';
import { checkCreatureLine } from './visibility';
import {planMonsterSpellTargets} from '../integration/monsterSpellTargeting';
import { publishedMonsterFeatures, followupAbility } from '../../monsterRules';
import {
  CharacterSheet,
  Combatant,
  CombatEncounterData,
  ConditionInstance,
  ConditionName,
  DarknessZone,
  EnemyStatblock,
  GridTile,
  LightLevel,
  MapLightSource,
  WeaponAttack,
} from '../../../types/pf2e';
import { tileKey, buildTileMap, getTileElevationFt, getPf2eDistanceFt, getPf2eDistanceFt3D } from './gridGeometry';
import { hasCondition, unseenStateFor, getConditionValue, addOrUpdateCondition, removeCondition, tickConditionDurations, cannotAct } from './conditionState';
import { isWall, isLightBlocker, checkLineAndCover, computeSquareLightLevel, getTargetVisibilityState } from './visibility';
import { computeReachableCells } from './reachability';
import { isFlankedBy } from './statistics';

export interface EnemyDecision {
  type: 'stand' | 'escape' | 'regrip' | 'move' | 'strike' | 'reload' | 'ability' | 'followup' | 'end';
  followup?: 'grab'|'knockdown';
  moveMode?:'stride'|'crawl';
  targetId?: string;
  destX?: number;
  destY?: number;
  weapon?: WeaponAttack;
  abilityIndex?: number;
}

/**
 * Tactical Enemy AI adapted for 24x30 Flip-Mat distances & 2.5-ft elevation
 */
export function decideEnemyAction(
  enemy: Combatant,
  allCombatants: Combatant[],
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>
): EnemyDecision {
  if (enemy.actionsRemaining <= 0 || enemy.defeated) return { type: 'end' };

  // Restrained creatures cannot attack or move — must Escape first!
  if (hasCondition(enemy, 'Restrained')) {
    return enemy.escapeLockedThisTurn ? { type: 'end' } : { type: 'escape' };
  }

  if (hasCondition(enemy, 'Prone') && !hasCondition(enemy, 'Grabbed') && !hasCondition(enemy, 'Immobilized')) {
    if(canStandInFootprint(enemy,allCombatants))return { type: 'stand' };
    const choices=[...computeReachableCells(enemy,encounter,tileMap,allCombatants,'crawl').keys()].map(k=>k.split(',').map(Number));
    const dest=choices.find(([x,y])=>canStandInFootprint({...enemy,x,y},allCombatants));
    if(dest)return {type:'move',moveMode:'crawl',destX:dest[0],destY:dest[1]};
    return {type:'end'};
  }

  // A crit Disarm knocked the weapon to the ground: spend 1◆ Interact to pick it up before striking.
  // (A weakened grip, value 1, ends on its own at the start of this turn, so no action is spent on it.)
  if (getConditionValue(enemy, 'Disarmed') >= 2 && enemy.actionsRemaining >= 1) {
    return { type: 'regrip' };
  }

  const livePcs = allCombatants.filter(
    (c) => c.side === 'pc' && !c.defeated && !hasCondition(c, 'Dying')
  );
  if (livePcs.length === 0) return { type: 'end' };

  // If Grabbed/Immobilized and ranged skirmisher (or no foe in melee reach), attempt Escape!
  if (hasCondition(enemy, 'Grabbed') || hasCondition(enemy, 'Immobilized')) {
    const meleeWep = enemy.weapons.find((w) => !w.isRanged);
    const hasMeleeTarget =
      meleeWep &&
      livePcs.some(
        (pc) => creatureDistanceFt(enemy,pc) <= meleeReachFt(enemy,meleeWep)
      );
    if (!hasMeleeTarget || enemy.tactics === 'ranged_skirmisher') {
      if (!enemy.escapeLockedThisTurn) return { type: 'escape' };
    }
  }

  const sortedByDist = [...livePcs].sort(
    (a, b) =>
      creatureDistanceFt(enemy,a) -
      creatureDistanceFt(enemy,b)
  );
  const nearestPc = sortedByDist[0];
  const distToNearest = creatureDistanceFt(enemy,nearestPc);

  const lastTarget=livePcs.find(c=>c.id===enemy.lastStrikeHit?.targetId);
  const lastWeapon=enemy.weapons.find(w=>w.id===enemy.lastStrikeHit?.weaponId);
  if(lastTarget&&lastWeapon&&creatureDistanceFt(enemy,lastTarget)<=meleeReachFt(enemy,lastWeapon)&&!checkCreatureLine(enemy,lastTarget,tileMap).blocked){
    const followup=followupAbility(enemy,lastTarget,lastWeapon);
    if(followup)return {type:'followup',targetId:lastTarget.id,followup};
  }
  // Use special AoE / debuff ability if 2+ actions available and in range
  if (enemy.abilities && enemy.abilities.length > 0 && enemy.attacksThisTurn === 0) {
    for (let i = 0; i < enemy.abilities.length; i++) {
      const ab = enemy.abilities[i];
      if (typeof ab.actions === 'number' && ab.actions <= enemy.actionsRemaining) {
        if(ab.type==='spell'&&ab.spell){
          const plan=planMonsterSpellTargets(enemy,ab.spell,allCombatants,encounter,tileMap);
          if(plan)return {type:'ability',abilityIndex:i,targetId:plan.aimTargetId??plan.targets[0]?.id};
        }
        if (ab.type === 'aoe' && distToNearest <= (ab.rangeFt ?? 25)) {
          return { type: 'ability', abilityIndex: i, targetId: nearestPc.id };
        }
        if (ab.type === 'debuff' && distToNearest <= (ab.rangeFt ?? 30) && !hasCondition(nearestPc, 'Frightened')) {
          return { type: 'ability', abilityIndex: i, targetId: nearestPc.id };
        }
      }
    }
  }

  const meleeWeapons = enemy.weapons.filter(w => !w.isRanged).sort((a,b) => b.attackBonus-a.attackBonus || b.reachFt-a.reachFt);
  const meleeWeapon = meleeWeapons[0];
  const rangedWeapon = enemy.weapons.find((w) => w.isRanged);
  const rangedNeedsReload = Boolean(rangedWeapon && rangedWeapon.reload > 0 && rangedWeapon.loaded === false);
  const rangedMaxRangeFt = rangedWeapon ? (rangedWeapon.rangeIncrementFt ?? 60) * 6 : 0;

  // Ranged skirmisher / caster prefers shooting from high ground or range (and reloading crossbows!)
  if (rangedWeapon && (enemy.tactics === 'ranged_skirmisher' || enemy.tactics === 'caster_support')) {
    const losTarget = sortedByDist.find((pc) => {
      const d = creatureDistanceFt(enemy,pc);
      return (
        d <= Math.min(rangedMaxRangeFt, (rangedWeapon.rangeIncrementFt ?? 60) * 2) &&
        !checkCreatureLine(enemy,pc,tileMap).blocked
      );
    });
    if (losTarget) {
      if (rangedNeedsReload) {
        if (enemy.actionsRemaining >= rangedWeapon.reload) {
          return { type: 'reload', weapon: rangedWeapon };
        }
      } else if (enemy.attacksThisTurn < 2) {
        return { type: 'strike', targetId: losTarget.id, weapon: rangedWeapon };
      }
    }
  }

  // Melee strike if within reach
  for (const meleeWeapon of meleeWeapons) {
    const inReach = sortedByDist.filter(
      (pc) =>
        creatureDistanceFt(enemy,pc) <= meleeReachFt(enemy,meleeWeapon) && !checkCreatureLine(enemy,pc,tileMap).blocked
    );
    if (inReach.length > 0 && enemy.attacksThisTurn < 2) {
      const flankedTarget = inReach.find((pc) => isFlankedBy(pc, enemy, allCombatants));
      const target = flankedTarget ?? inReach.sort((a, b) => a.currentHp - b.currentHp)[0];
      return { type: 'strike', targetId: target.id, weapon: meleeWeapon };
    }
  }

  // Reload ranged weapon even if repositioning or preparing for next round
  if (rangedWeapon && rangedNeedsReload && enemy.actionsRemaining >= rangedWeapon.reload) {
    return { type: 'reload', weapon: rangedWeapon };
  }

  // Move to close distance (or set up a flank on the 24x30 Flip-Mat!)
  const reachable = computeReachableCells(enemy, encounter, tileMap, allCombatants, 'stride');
  if (reachable.size > 0) {
    let bestCell: { x: number; y: number; score: number } | null = null;
    const reach = meleeReachFt(enemy,meleeWeapon);

    for (const [k] of reachable.entries()) {
      const [cx, cy] = k.split(',').map(Number);
      const cz = getTileElevationFt(cx, cy, tileMap);
      const d = creatureDistanceFt({...enemy,x:cx,y:cy,zFt:cz},nearestPc);

      let score = -d;
      if (enemy.tactics === 'ranged_skirmisher' && rangedWeapon) {
        const hasLos = !checkCreatureLine({...enemy,x:cx,y:cy,zFt:cz},nearestPc,tileMap).blocked;
        score = (hasLos ? 40 : -30) + cz * 2 - Math.abs(d - 30);
      } else {
        if (d <= reach) {
          score += 50;
          const virtualEnemy = { ...enemy, x: cx, y: cy, zFt: cz };
          if (isFlankedBy(nearestPc, virtualEnemy, allCombatants)) {
            score += 35;
          }
        }
      }

      if (!bestCell || score > bestCell.score) {
        bestCell = { x: cx, y: cy, score };
      }
    }

    if (bestCell) {
      const currentHasLos = !checkCreatureLine(enemy,nearestPc,tileMap).blocked;
      const currentScore =
        enemy.tactics === 'ranged_skirmisher' && rangedWeapon
          ? (currentHasLos ? 40 : -30) + enemy.zFt * 2 - Math.abs(distToNearest - 30)
          : -distToNearest + (distToNearest <= reach ? 50 : 0);
      if (bestCell.score > currentScore + 2) {
        return { type: 'move', destX: bestCell.x, destY: bestCell.y };
      }
    }
  }

  // Fallback ranged attack if stuck on balcony or out of melee (validating reload & max range!)
  if (rangedWeapon && !rangedNeedsReload && enemy.attacksThisTurn < 2) {
    const losTarget = sortedByDist.find(
      (pc) =>
        creatureDistanceFt(enemy,pc) <= rangedMaxRangeFt &&
        !checkCreatureLine(enemy,pc,tileMap).blocked
    );
    if (losTarget) {
      return { type: 'strike', targetId: losTarget.id, weapon: rangedWeapon };
    }
  }

  return { type: 'end' };
}
