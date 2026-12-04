import type { Combatant, CombatLogEntry, FloatingText, GridTile } from '../../../types/pf2e';
import type { CombatResultBanner, CombatVfxEvent } from '../../../components/CombatVfxLayer';
import { hasCondition, removeCondition, addOrUpdateCondition, tileKey, getPf2eDistanceFt3D, resolveCombatSkillCheck } from '../../combatEngine';
import { rollD20, computeMAP, evaluateDegreeOfSuccess, degreeLabel, formatMod } from '../../pf2eRules';
import { inheritedActionCheckDegree } from '../imports/inheritedCheckEffects';
import { playSfx } from '../../sfx';
import type { HeroCheckTask } from './boardCheckActions';

export type UtilitySkillAction = 'escape' | 'aid' | 'take_cover' | 'regrip';
export interface BoardSkillContext {
  activeCombatant: Combatant;
  combatants: Combatant[];
  selectedTarget: Combatant | null | undefined;
  tileMap: Map<string, GridTile>;
  spendActions: (actorId: string, cost: number, addAttacks?: number) => void;
  setCombatants: (update: (prev: Combatant[]) => Combatant[]) => void;
  spawnFloat: (x: number, y: number, text: string, tone: FloatingText['tone']) => void;
  spawnVfx: (fx: Omit<CombatVfxEvent,'id'>, durationMs?: number) => void;
  pushLog: (entry: Omit<CombatLogEntry,'id'|'round'>) => void;
  showResultBanner: (banner: Omit<CombatResultBanner,'id'>, durationMs?: number) => void;
  runChecksWithHeroPoints: (tasks: HeroCheckTask[], done?: () => void) => void;
}

/** Non-targeted or ally-targeted skill actions; board retains general action guards. */
export function executeBoardUtilitySkill({ activeCombatant, combatants, selectedTarget, tileMap, spendActions, setCombatants, spawnFloat, spawnVfx, pushLog, showResultBanner, runChecksWithHeroPoints }: BoardSkillContext, kind: UtilitySkillAction): void {
    // 1. Regrip Weapon (1◆ Interact — clears Disarmed)
    if (kind === 'regrip') {
      if (!hasCondition(activeCombatant, 'Disarmed')) return;
      spendActions(activeCombatant.id, 1);
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === activeCombatant.id ? { ...c, conditions: removeCondition(c.conditions, 'Disarmed') } : c
        )
      );
      playSfx('click');
      spawnFloat(activeCombatant.x, activeCombatant.y, 'REGRIPPED', 'info');
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Interact (Regrip)',
        detail: `${activeCombatant.name} adjusts their grip, clearing the Disarmed (-2) penalty.`,
      });
      return;
    }

    // 2. Take Cover (1◆ — Greater Cover +4 AC if beside cover/wall, or Standard Cover brace)
    if (kind === 'take_cover') {
      spendActions(activeCombatant.id, 1);
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const besideCover = dirs.some(([dx, dy]) => {
        const t = tileMap.get(tileKey(activeCombatant.x + dx, activeCombatant.y + dy));
        return t?.terrain === 'cover' || t?.terrain === 'wall';
      });
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === activeCombatant.id
            ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Taking Cover' }) }
            : c
        )
      );
      playSfx('shieldBlock');
      spawnVfx(
        {
          kind: 'shield_ward',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: activeCombatant.x,
          toY: activeCombatant.y,
          color: '#60A5FA',
          secondaryColor: '#DBEAFE',
        },
        720
      );
      spawnFloat(activeCombatant.x, activeCombatant.y, besideCover ? 'TAKE COVER (+4 vs cover)' : 'TAKE COVER (+2)', 'condition');
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Take Cover (1◆)',
        detail: besideCover
          ? 'Takes Cover behind adjacent cover (standard cover becomes greater: +4 circumstance to AC until moving or attacking).'
          : 'Takes Cover with no cover nearby (+2 circumstance to AC until moving or attacking; +4 against ranged attacks while prone).',
      });
      return;
    }

    // 3. Escape (1◆ Attack — Athletics / Acrobatics / Unarmed vs Grappler Athletics DC with MAP!)
    if (kind === 'escape') {
      if (!hasCondition(activeCombatant, 'Grabbed') && !hasCondition(activeCombatant, 'Restrained') && !hasCondition(activeCombatant, 'Immobilized')) {
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: 'Escape',
          detail: 'You are not Grabbed, Restrained, or Immobilized.',
        });
        return;
      }
      if (activeCombatant.escapeLockedThisTurn) {
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: 'Escape',
          detail: 'Critical Failure earlier this turn prevents another Escape attempt until your next turn.',
        });
        return;
      }
      const holdCond = activeCombatant.conditions.find(
        (k) => (k.name === 'Grabbed' || k.name === 'Restrained' || k.name === 'Immobilized') && k.sourceId
      );
      const sourceGrappler = holdCond ? combatants.find((c) => c.id === holdCond.sourceId && !c.defeated) : undefined;
      const grappler = sourceGrappler ?? combatants
        .filter((c) => c.side !== activeCombatant.side && !c.defeated)
        .sort(
          (a, b) =>
            getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, a.x, a.y, a.zFt) -
            getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, b.x, b.y, b.zFt)
        )[0];
      const escapeDc = grappler
        ? 10 + (grappler.skills.athletics ?? grappler.level + 6)
        : 15 + activeCombatant.level;

      const ath = resolveCombatSkillCheck(activeCombatant,'athletics',[],'escape').total;
      const acr = resolveCombatSkillCheck(activeCombatant,'acrobatics',[],'escape').total;
      const bestBase = Math.max(ath, acr);
      const skillName = ath >= acr ? 'Athletics' : 'Acrobatics';
      // Escape has the attack trait: the normal multiple attack penalty (-5/-10) applies.
      const mapPen = computeMAP(activeCombatant.attacksThisTurn, []);
      const mod = bestBase + mapPen;

      spendActions(activeCombatant.id, 1, 1);
      const escapee = activeCombatant;
      const escapeDegreeOf = (n: number) =>
        inheritedActionCheckDegree(escapee,'escape',ath>=acr?'athletics':'acrobatics',evaluateDegreeOfSuccess(n,n + mod,escapeDc)).degree;
      runChecksWithHeroPoints([{ pc: escapee, label: 'Escape', dc: escapeDc, nat: rollD20(), totalOf: (n) => n + mod, degreeOf: escapeDegreeOf, apply: (nat) => {
      const activeCombatant = escapee;
      const total = nat + mod;
      const deg = escapeDegreeOf(nat);
      const succeeded = deg === 'success' || deg === 'criticalSuccess';
      playSfx(succeeded ? 'heal' : 'miss');

      if (succeeded) {
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === activeCombatant.id
              ? {
                  ...c,
                  conditions: removeCondition(
                    removeCondition(removeCondition(c.conditions, 'Grabbed'), 'Restrained'),
                    'Immobilized'
                  ),
                }
              : c
          )
        );
        spawnFloat(activeCombatant.x, activeCombatant.y, deg === 'criticalSuccess' ? 'ESCAPED!' : 'BROKE FREE', 'heal');
      } else if (deg === 'criticalFailure') {
        setCombatants((prev) =>
          prev.map((c) => (c.id === activeCombatant.id ? { ...c, escapeLockedThisTurn: true } : c))
        );
        spawnFloat(activeCombatant.x, activeCombatant.y, 'PINNED!', 'miss');
      } else {
        spawnFloat(activeCombatant.x, activeCombatant.y, 'STILL HELD', 'miss');
      }

      showResultBanner({
        actorName: activeCombatant.name,
        actionName: 'Escape',
        headline: succeeded ? `${activeCombatant.name} Escaped!` : 'Escape Failed',
        highlightValue: succeeded ? 'FREE' : `Roll ${total}`,
        detail: `${skillName} ${total} (d20=${nat} ${formatMod(mod)}${mapPen ? `, MAP ${mapPen}` : ''}) → ${degreeLabel(deg)}${
          deg === 'criticalFailure' ? ' (Cannot Escape again this turn!)' : ''
        }.`,
        tone: succeeded ? 'buff' : 'miss',
        degree: deg,
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Escape (1◆)',
        detail: `${skillName} rolled ${total} (d20=${nat} ${formatMod(mod)}) → ${degreeLabel(deg)}${
          deg === 'criticalFailure' ? ' — locked out of Escape for the rest of this turn!' : '.'
        }`,
        degree: deg,
      });
      } }]);
      return;
    }

    // 4. Aid (RAW): spend 1 action preparing to help an ally; your reaction rolls DC 15 when they attempt the check.
    if (kind === 'aid') {
      const chosenAlly =
        selectedTarget && selectedTarget.side === 'pc' && selectedTarget.id !== activeCombatant.id && !selectedTarget.defeated
          ? selectedTarget
          : combatants
              .filter((c) => c.side === 'pc' && c.id !== activeCombatant.id && !c.defeated && !hasCondition(c, 'Dying'))
              .sort(
                (a, b) =>
                  getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, a.x, a.y, a.zFt) -
                  getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, b.x, b.y, b.zFt)
              )[0];
      if (!chosenAlly) {
        pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Aid', detail: 'No standing ally available to Aid.' });
        return;
      }
      spendActions(activeCombatant.id, 1);
      setCombatants((prev) => prev.map((c) => (c.id === activeCombatant.id ? { ...c, preparedAidForId: chosenAlly.id } : c)));
      spawnFloat(chosenAlly.x, chosenAlly.y, 'AID READY', 'condition');
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Prepare to Aid (1◆)',
        detail: `Ready to help ${chosenAlly.name}. When ${chosenAlly.name} next Strikes or attempts a maneuver, ${activeCombatant.name} uses their reaction to roll vs DC 15 (+1, crit +2/+3/+4, crit fail -1).`,
      });
      return;
    }
}
