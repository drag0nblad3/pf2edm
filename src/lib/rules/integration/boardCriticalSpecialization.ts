import { meleeReachFt } from '../combat/sizeEffects';
import type { Combatant, GridTile, WeaponAttack } from '../../../types/pf2e';
import { getCritSpecDescription } from '../../pf2eCompendium';
import { hasCondition, getEffectiveSave, addOrUpdateCondition, getPf2eDistanceFt3D, getEffectiveAC, creatureDistanceFt } from '../../combatEngine';
import { rollD20, evaluateDegreeOfSuccess, degreeLabel } from '../../pf2eRules';

interface BoardCriticalContext {
  attacker: Combatant;
  target: Combatant;
  weapon: WeaponAttack;
  combatants: Combatant[];
  tileMap: Map<string,GridTile>;
  total: number;
  diceRolled: number;
  isCrit: boolean;
  setCombatants: (update:(prev:Combatant[])=>Combatant[])=>void;
  isWallTile: (x:number,y:number)=>boolean;
  forcedMoveAway: (id:string,fromX:number,fromY:number,squares:number)=>void;
  applyDamageToCombatant: (id:string,damage:number,type:string,crit?:boolean,source?:string)=>number;
}

/** Apply the existing legacy critical specialization effects and report bonus damage. */
export function applyBoardCriticalSpecialization({ attacker, target, weapon, combatants, tileMap, total, diceRolled, isCrit, setCombatants, isWallTile, forcedMoveAway, applyDamageToCombatant }:BoardCriticalContext) {
  let baseDmg = 0;
    // Critical specialization (only for creatures with the feature)
    let critSpecText = '';
    const critSpecActive =
      attacker.hasCritSpecialization &&
      (!/barbarian/i.test(attacker.className ?? '') || (hasCondition(attacker, 'Raging') && !weapon.isRanged));
    if (isCrit && critSpecActive) {
      const spec = getCritSpecDescription(weapon.group);
      if (spec.label) critSpecText = ` ${spec.label}`;
      const classDc = attacker.classDC ?? weapon.attackBonus + 10;
      const saved = (() => {
        if (!spec.saveType) return false;
        const sm = getEffectiveSave(target, spec.saveType);
        const sn = rollD20();
        const sd = evaluateDegreeOfSuccess(sn, sn + sm, classDc);
        critSpecText += ` (${spec.saveType === 'fortitude' ? 'Fort' : 'Reflex'} ${sn + sm} vs DC ${classDc}: ${degreeLabel(sd)})`;
        return sd === 'success' || sd === 'criticalSuccess';
      })();
      if (spec.extraDamagePerDie) {
        baseDmg += spec.extraDamagePerDie * weapon.damageDice;
      }
      const nearSurface =
        !spec.needsAdjacentSurface ||
        [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => (dx || dy) && isWallTile(target.x + dx, target.y + dy)));
      if (spec.condition && !saved && nearSurface) {
        const timing =
          spec.until === 'startOfYourNextTurn'
            ? { durationRounds: 1, expiresOnId: attacker.id, expiresAt: 'start' as const }
            : spec.until === 'endOfYourNextTurn'
            ? { durationRounds: 2, expiresOnId: attacker.id, expiresAt: 'end' as const }
            : {};
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === target.id
              ? {
                  ...c,
                  conditions: addOrUpdateCondition(
                    c.conditions,
                    { name: spec.condition!, value: spec.conditionValue, sourceId: spec.needsAdjacentSurface ? 'pinned-missile' : attacker.id, ...timing },
                    c.hasBravery
                  ),
                }
              : c
          )
        );
      } else if (spec.needsAdjacentSurface && !nearSurface) {
        critSpecText += ' (no surface to pin to)';
      }
      if (spec.bleedDice) {
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === target.id
              ? {
                  ...c,
                  conditions: addOrUpdateCondition(c.conditions, {
                    name: 'Persistent Damage',
                    damageFormula: spec.bleedDice,
                    damageType: 'bleed',
                  }),
                }
              : c
          )
        );
      }
      if (spec.pushFt) {
        forcedMoveAway(target.id, attacker.x, attacker.y, Math.floor(spec.pushFt / 5));
      }
      if (spec.splashToAdjacent) {
        const reach = meleeReachFt(attacker,weapon);
        const second = combatants.find(
          (c) =>
            c.id !== target.id &&
            c.id !== attacker.id &&
            !c.defeated &&
            creatureDistanceFt(c,target) === 5 &&
            creatureDistanceFt(attacker,c) <= reach &&
            c.side !== attacker.side &&
            getEffectiveAC(c, attacker, combatants, tileMap).ac < total
        );
        if (second) {
          applyDamageToCombatant(second.id, diceRolled, weapon.damageType, false, `${weapon.name} (axe)`);
          critSpecText += ` ${second.name} takes ${diceRolled}.`;
        }
      }
    }

  return { extraDamage: baseDmg, critSpecText };
}
