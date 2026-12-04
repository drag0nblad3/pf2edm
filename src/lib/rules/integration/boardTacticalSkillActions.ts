import { SkillKey, ConditionName } from '../../../types/pf2e';
import { addOrUpdateCondition, resolveCombatPerceptionDC, resolveCombatSkillCheck, getConditionValue, getEffectiveSave, getPf2eDistanceFt3D, getTileElevationFt, hasCondition, removeCondition, tileKey } from '../../combatEngine';
import { calculateFallingDamage, computeMAP, degreeLabel, evaluateDegreeOfSuccess, formatMod, getLevelDC, rollD20, rollDie, rollFormula } from '../../pf2eRules';
import { playSfx } from '../../sfx';
import { maneuverWeaponItemModifier } from '../imports/wornItemModifiers';
import { inheritedActionCheckDegree } from '../imports/inheritedCheckEffects';
import { guidanceBonus, consumeGuidance, panacheAfterBravado, styleBravado, stylishBonus, activeSkillStratagem, weaponReady, availableHands } from '../../playerRules';
import type { Combatant, CombatEncounterData, CombatLogEntry, GridTile, FloatingText, PendingHeroReroll } from '../../../types/pf2e';
import type { CombatVfxEvent, CombatResultBanner } from '../../../components/CombatVfxLayer';
import type { useTacticalCamera } from '../../../components/useTacticalCamera';
import type { createBoardEffectActions } from './boardEffectActions';
import type { createBoardCheckActions } from './boardCheckActions';
import type { createEnemyDeductionActions } from '../combat/enemyDeductionUpdates';

type Effects = ReturnType<typeof createBoardEffectActions>;
type Checks = ReturnType<typeof createBoardCheckActions>;
export interface BoardActionPresentation {
  pushLog: (entry: Omit<CombatLogEntry, 'id' | 'round'>) => void;
  spawnFloat: (x: number, y: number, text: string, tone: FloatingText['tone']) => void;
  spawnVfx: (fx: Omit<CombatVfxEvent, 'id'>, durationMs?: number) => void;
  showResultBanner: (banner: Omit<CombatResultBanner, 'id'>, durationMs?: number) => void;
  focusActionAndReturn: ReturnType<typeof useTacticalCamera>['focusActionAndReturn'];
  triggerUnitSlide: (ids: string[], fromX: number, fromY: number, toX: number, toY: number, side: Combatant['side']) => number;
}
export interface BoardActionContext extends BoardActionPresentation {
  combatants: Combatant[];
  activeCombatant: Combatant | undefined | null;
  encounter: CombatEncounterData;
  tileMap: Map<string, GridTile>;
  pendingHeroReroll: PendingHeroReroll | null;
  setCombatants: (update: (prev: Combatant[]) => Combatant[]) => void;
  spendActions: Effects['spendActions'];
  applyDamageToCombatant: Effects['applyDamageToCombatant'];
  runChecksWithHeroPoints: Checks['runChecksWithHeroPoints'];
}

interface BoardTacticalSkillContext extends BoardActionContext {
  encounterLevel: number;
  activeActionsRemaining: number;
  selectedTarget: Combatant | null;
  recordEnemySaveOrPercDeduction: ReturnType<typeof createEnemyDeductionActions>['recordEnemySaveOrPercDeduction'];
  resolvePreparedAid: Checks['resolvePreparedAid'];
}

/** Existing tactical skill execution, including legacy hero-point decisions. */
export function createBoardTacticalSkillActions({ tileMap, encounterLevel, setCombatants, combatants, focusActionAndReturn, pendingHeroReroll, activeCombatant, activeActionsRemaining, selectedTarget, pushLog, spawnFloat, spawnVfx, showResultBanner, triggerUnitSlide, recordEnemySaveOrPercDeduction, applyDamageToCombatant, spendActions, runChecksWithHeroPoints, resolvePreparedAid, encounter }: BoardTacticalSkillContext) {
  const handleTacticalSkill = (
    kind: 'demoralize' | 'trip' | 'shove' | 'grapple' | 'disarm' | 'feint' | 'escape' | 'aid' | 'take_cover' | 'regrip'
  ) => {
    if(pendingHeroReroll)return;
    if (!activeCombatant || activeCombatant.side !== 'pc' || activeActionsRemaining < 1) return;

    // Restrained PCs may only attempt Escape!
    if (hasCondition(activeCombatant, 'Restrained') && kind !== 'escape') {
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: kind.charAt(0).toUpperCase() + kind.slice(1),
        detail: 'Restrained! You must Escape (1◆) before taking other Attack or Manipulate actions.',
      });
      return;
    }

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

    // Enemy-targeted maneuvers: Demoralize, Trip, Shove, Grapple, Disarm, Feint
    const target = selectedTarget && selectedTarget.side === 'enemy' && !selectedTarget.defeated ? selectedTarget : null;
    if (!target) return;

    // PF2e RAW: Demoralize 10-minute per-target temporary immunity!
    if (kind === 'demoralize' && activeCombatant.demoralizedTargetIds?.includes(target.id)) {
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Demoralize',
        detail: `${target.name} is temporarily immune to ${activeCombatant.name}’s Demoralize for 10 minutes.`,
      });
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: 'Demoralize',
        headline: `${target.name} Immune to Demoralize`,
        detail: 'Per PF2e rules, a creature is temporarily immune to your Demoralize for 10 minutes after an attempt.',
        tone: 'info',
      });
      return;
    }

    // Weapon maneuver trait synergy (Trip / Shove / Grapple / Disarm) -> reach + Agile MAP!
    const maneuverTraitName =
      kind === 'trip' ? 'trip' : kind === 'shove' ? 'shove' : kind === 'grapple' ? 'grapple' : kind === 'disarm' ? 'disarm' : '';
    const traitWeapon = maneuverTraitName
      ? activeCombatant.weapons.find(
          (w) => !w.isRanged && weaponReady(activeCombatant,w)&&w.traits.some((t) => t.trim().toLowerCase()===maneuverTraitName)
        )
      : undefined;

    const distFt = getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, target.x, target.y, target.zFt);
    const meleeReachFt = traitWeapon
      ? traitWeapon.reachFt
      : 5;
    const maxSkillDistFt = kind === 'demoralize' ? 30 : meleeReachFt;
    if (distFt > maxSkillDistFt) {
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: kind.charAt(0).toUpperCase() + kind.slice(1),
        detail: `${target.name} is too far away (${distFt} ft vs ${maxSkillDistFt} ft max).`,
      });
      return;
    }

    const isAttackManeuver = kind === 'trip' || kind === 'shove' || kind === 'grapple' || kind === 'disarm';
    if(isAttackManeuver&&activeCombatant.finisherUsed)return;
    if(isAttackManeuver&&!traitWeapon&&availableHands(activeCombatant)<1){pushLog({actorName:activeCombatant.name,side:'pc',action:kind,detail:'Requires a free hand or a weapon with the matching maneuver trait.'});return;}
    const isFlurryTarget =
      activeCombatant.rangerEdge === 'flurry' && activeCombatant.huntedPreyId === target.id;
    const mapPenalty = isAttackManeuver
      ? computeMAP(activeCombatant.attacksThisTurn, traitWeapon?.traits ?? [], isFlurryTarget)
      : 0;
    const maneuverSkill: SkillKey =
      kind === 'demoralize' ? 'intimidation' : kind === 'feint' ? 'deception' : 'athletics';
    const aidRes = resolvePreparedAid(activeCombatant, maneuverSkill);
    const aidCircBonus = aidRes.value;
    // Demoralize without a shared language: -4 circumstance penalty (RAW).
    const noSharedLanguage =
      !activeCombatant.feats?.some(f=>f.name.toLowerCase()==='intimidating glare')&&kind === 'demoralize' && Array.isArray(target.languages) && target.languages.length > 0 &&
      !target.languages.some((l) => (activeCombatant.languages ?? ['Common']).map((x) => x.toLowerCase()).includes(l.toLowerCase()));
    // A creature already Disarmed (weakened grip) is easier to Disarm again: +2 circumstance.
    const disarmBonus = kind === 'disarm' && getConditionValue(target, 'Disarmed') === 1 ? 2 : 0;

    spendActions(activeCombatant.id, 1, isAttackManeuver ? 1 : 0);

    // Consume Aided bonus & track Demoralize immunity
    setCombatants((prev) =>
      prev.map((c) => {
        if (c.id !== activeCombatant.id) return c;
        return {
          ...c,
          // Using an attack or manipulate action ends Take Cover's benefit only when attacking.
          conditions: isAttackManeuver ? removeCondition(c.conditions, 'Taking Cover') : c.conditions,
          demoralizedTargetIds:
            kind === 'demoralize'
              ? Array.from(new Set([...(c.demoralizedTargetIds ?? []), target.id]))
              : c.demoralizedTargetIds,
        };
      })
    );

    const skillMap = {
      demoralize: { dc: 10 + getEffectiveSave(target, 'will'), stat: 'will' as const, label: 'Demoralize' },
      trip: { dc: 10 + getEffectiveSave(target, 'reflex'), stat: 'reflex' as const, label: 'Trip' },
      shove: { dc: 10 + getEffectiveSave(target, 'fortitude'), stat: 'fortitude' as const, label: 'Shove' },
      grapple: { dc: 10 + getEffectiveSave(target, 'fortitude'), stat: 'fortitude' as const, label: 'Grapple' },
      disarm: { dc: 10 + getEffectiveSave(target, 'reflex'), stat: 'reflex' as const, label: 'Disarm' },
      feint: { dc: resolveCombatPerceptionDC(target,activeCombatant.id).dc, stat: 'perception' as const, label: 'Feint' },
    }[kind];

    const bravado=activeCombatant.className?.toLowerCase()==='swashbuckler'&&styleBravado([activeCombatant.playerSubclass,...(activeCombatant.playerSpecials??[])].join(' '),kind);
    const skillStratagem=activeSkillStratagem(activeCombatant,target.id)&&['demoralize','feint'].includes(kind);
    const weaponItem= maneuverWeaponItemModifier(traitWeapon,kind);
    const effectiveMod = resolveCombatSkillCheck(activeCombatant,maneuverSkill,[
      ...(weaponItem?[weaponItem]:[]),
      {source:'multiple-attack-penalty',type:'untyped',value:mapPenalty},
      {source:'language',type:'circumstance',value:noSharedLanguage?-4:0},
      {source:'aid',type:'circumstance',value:aidCircBonus},
      {source:'stylish',type:'circumstance',value:bravado?stylishBonus(activeCombatant.level):0},
      {source:'skill-stratagem',type:'circumstance',value:skillStratagem?1:0},
      {source:'disarm-grip',type:'circumstance',value:disarmBonus},
      {source:'guidance',type:'status',value:guidanceBonus(activeCombatant.conditions)},
    ]).total;
    setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:consumeGuidance(c.conditions)}:c));
    // Hero Point: a failed maneuver can be rerolled before its outcome is applied.
    const maneuverActor = activeCombatant;
    runChecksWithHeroPoints([{
      pc: maneuverActor,
      label: `${skillMap.label} vs ${target.name}`,
      dc: skillMap.dc,
      nat: rollD20(),
      totalOf: (n) => n + effectiveMod,
      degreeOf: (n) => evaluateDegreeOfSuccess(n, n + effectiveMod, skillMap.dc),
      apply: (n) => finishManeuver(n),
    }]);
    function finishManeuver(nat: number) {
    if (!activeCombatant || !target || !skillMap) return;
    const total = nat + effectiveMod;
    const deg = evaluateDegreeOfSuccess(nat, total, skillMap.dc);
    if(bravado||skillStratagem)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:bravado?panacheAfterBravado(c.conditions,deg,c.id):c.conditions,devisedRoll:skillStratagem?null:c.devisedRoll}:c));
    const statDeducedNote = recordEnemySaveOrPercDeduction(target, skillMap.stat, nat, total, deg, skillMap.dc);
    const succeeded = deg === 'success' || deg === 'criticalSuccess';
    playSfx(succeeded ? 'hit' : 'miss');
    focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, { x: target.x, y: target.y }], 880);

    spawnVfx(
      {
        kind: kind === 'demoralize' || kind === 'feint' ? 'debuff_pulse' : 'shockwave',
        fromX: activeCombatant.x,
        fromY: activeCombatant.y,
        toX: target.x,
        toY: target.y,
        color: succeeded ? (kind === 'demoralize' || kind === 'feint' ? '#C084FC' : '#F5C563') : '#94A3B8',
      },
      740
    );

    let extraNote = '';
    let appliedLabel = '';
    if (succeeded) {
      if (kind === 'demoralize') {
        const val = deg === 'criticalSuccess' ? 2 : 1;
        appliedLabel = `FRIGHTENED ${val}`;
        setCombatants((prev) =>
          prev.map((c) => (c.id === target.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Frightened', value: val }, c.hasBravery) } : c))
        );
      } else if (kind === 'trip') {
        appliedLabel = 'PRONE';
        setCombatants((prev) =>
          prev.map((c) => (c.id === target.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Prone' }) } : c))
        );
        if (deg === 'criticalSuccess') {
          const tripDmg = rollDie(6);
          applyDamageToCombatant(target.id, tripDmg, 'bludgeoning', false, 'Trip');
          extraNote = ` Critical Trip dealt ${tripDmg} bludgeoning damage!`;
        }
      } else if (kind === 'shove') {
        const dx = Math.sign(target.x - activeCombatant.x);
        const dy = Math.sign(target.y - activeCombatant.y);
        const steps = deg === 'criticalSuccess' ? 2 : 1;
        let destX = target.x;
        let destY = target.y;
        for (let s = 1; s <= steps; s++) {
          const nx = target.x + dx * s;
          const ny = target.y + dy * s;
          if (nx < 0 || ny < 0 || nx >= encounter.gridWidth || ny >= encounter.gridHeight) break;
          const tile = tileMap.get(tileKey(nx, ny));
          if (tile?.terrain === 'wall') break;
          if (combatants.some((c) => !c.defeated && c.id !== target.id && c.x === nx && c.y === ny)) break;
          destX = nx;
          destY = ny;
        }
        if (destX !== target.x || destY !== target.y) {
          const prevZ = target.zFt;
          const nz = getTileElevationFt(destX, destY, tileMap);
          triggerUnitSlide([target.id], target.x, target.y, destX, destY, target.side);
          setCombatants((prev) =>
            prev.map((c) => (c.id === target.id ? { ...c, x: destX, y: destY, zFt: nz } : c))
          );
          appliedLabel = `SHOVED ${steps * 5}FT`;
          extraNote = ` Pushed back to (${destX}, ${destY})!`;

          // Check Shove into Elevation Drop or Hazard!
          const dropFt = prevZ - nz;
          if (dropFt >= 5) {
            const fallDmg = calculateFallingDamage(dropFt, target.hasCatFall, target.skillRanks?.acrobatics ?? 2);
            if (fallDmg > 0) {
              applyDamageToCombatant(target.id, fallDmg, 'bludgeoning', false, 'Shove Fall');
              setCombatants((prev) =>
                prev.map((c) => (c.id === target.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Prone' }) } : c))
              );
              extraNote += ` Dropped ${dropFt} ft (${fallDmg} fall dmg & Prone)!`;
            }
          }
          const destTile = tileMap.get(tileKey(destX, destY));
          if (destTile?.terrain === 'hazard') {
            // Unstatted hazard tiles use a simple hazard of the encounter's level: level-based DC (GM Core).
            const hazDc = destTile.hazardDC ?? getLevelDC(encounterLevel);
            const hazRoll = rollD20();
            const hazDeg = evaluateDegreeOfSuccess(hazRoll, hazRoll + getEffectiveSave(target, 'reflex'), hazDc);
            const rawHaz = rollFormula(destTile.hazardDamage ?? '1d8').total;
            const hazDmg = hazDeg === 'criticalSuccess' ? 0 : hazDeg === 'success' ? Math.floor(rawHaz / 2) : hazDeg === 'criticalFailure' ? rawHaz * 2 : rawHaz;
            if (hazDmg > 0) {
              applyDamageToCombatant(target.id, hazDmg, 'force', hazDeg === 'criticalFailure', destTile.label ?? 'Hazard');
              extraNote += ` Triggered ${destTile.label ?? 'Hazard'} (${hazDmg} dmg)!`;
            }
          }
        } else {
          extraNote = ' Blocked from moving further back.';
        }
      } else if (kind === 'grapple') {
        const cond: ConditionName = deg === 'criticalSuccess' ? 'Restrained' : 'Grabbed';
        appliedLabel = cond.toUpperCase();
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === target.id
              ? {
                  ...c,
                  // Until the end of the grappler's next turn (or until the grappler moves or Escape succeeds).
                  conditions: addOrUpdateCondition(c.conditions, {
                    name: cond,
                    durationRounds: 2,
                    expiresOnId: activeCombatant.id,
                    expiresAt: 'end',
                    sourceId: activeCombatant.id,
                  }),
                }
              : c
          )
        );
      } else if (kind === 'disarm') {
        appliedLabel = deg === 'criticalSuccess' ? 'WEAPON DROPPED' : 'DISARMED (-2)';
        setCombatants((prev) =>
          prev.map((c) => {
            if (c.id !== target.id) return c;
            const withoutOld = removeCondition(c.conditions, 'Disarmed');
            return {
              ...c,
              conditions: addOrUpdateCondition(
                withoutOld,
                deg === 'criticalSuccess'
                  ? { name: 'Disarmed', value: 2 }
                  : { name: 'Disarmed', value: 1, durationRounds: 1, expiresOnId: target.id, expiresAt: 'start' }
              ),
            };
          })
        );
        extraNote =
          deg === 'criticalSuccess'
            ? ' The weapon falls to the ground (it must be picked up with an Interact before it can Strike again).'
            : ' Weakened grip: -2 circumstance to attacks with that weapon until the start of its turn (and +2 to further Disarms).'
      } else if (kind === 'feint') {
        appliedLabel = 'OFF-GUARD';
        // Success: off-guard against your next melee attack this turn. Crit: against your melee attacks until the end of your next turn.
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === target.id
              ? {
                  ...c,
                  conditions: addOrUpdateCondition(c.conditions, {
                    name: 'Off-Guard',
                    vsId: activeCombatant.id,
                    consumeOnAttack: deg !== 'criticalSuccess',
                    durationRounds: deg === 'criticalSuccess' ? 2 : 1,
                    expiresOnId: activeCombatant.id,
                    expiresAt: 'end',
                  }),
                }
              : c
          )
        );
      }
      if (appliedLabel) spawnFloat(target.x, target.y, appliedLabel, 'condition');
    } else if (deg === 'criticalFailure') {
      // PF2e Remastered RAW Critical Failure penalties!
      if (kind === 'trip' || kind === 'shove') {
        setCombatants((prev) =>
          prev.map((c) => (c.id === activeCombatant.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Prone' }) } : c))
        );
        spawnFloat(activeCombatant.x, activeCombatant.y, 'FELL PRONE!', 'miss');
        extraNote = ` Critical Failure: ${activeCombatant.name} loses balance and falls Prone!`;
      } else if (kind === 'grapple') {
        // The target can grab you (or knock you prone); the app has it grab you until the end of its next turn.
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === activeCombatant.id
              ? {
                  ...c,
                  conditions: addOrUpdateCondition(c.conditions, {
                    name: 'Grabbed',
                    durationRounds: 1,
                    expiresOnId: target.id,
                    expiresAt: 'end',
                    sourceId: target.id,
                  }),
                }
              : c
          )
        );
        spawnFloat(activeCombatant.x, activeCombatant.y, 'GRABBED!', 'miss');
        extraNote = ` Critical Failure: ${target.name} turns the hold around and grabs ${activeCombatant.name}!`;
      } else if (kind === 'disarm') {
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === activeCombatant.id
              ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Off-Guard', durationRounds: 1, expiresAt: 'start' }) }
              : c
          )
        );
        spawnFloat(activeCombatant.x, activeCombatant.y, 'OFF-GUARD!', 'miss');
        extraNote = ` Critical Failure: ${activeCombatant.name} overextends and is off-guard until the start of their next turn!`;
      } else if (kind === 'feint') {
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === activeCombatant.id
              ? {
                  ...c,
                  conditions: addOrUpdateCondition(c.conditions, {
                    name: 'Off-Guard',
                    vsId: target.id,
                    durationRounds: 2,
                    expiresAt: 'end',
                  }),
                }
              : c
          )
        );
        spawnFloat(activeCombatant.x, activeCombatant.y, 'OFF-GUARD!', 'miss');
        extraNote = ` Critical Failure: ${activeCombatant.name} is off-guard against ${target.name}'s melee attacks until the end of their next turn!`;
      } else {
        spawnFloat(target.x, target.y, 'RESISTED', 'miss');
      }
    } else {
      spawnFloat(target.x, target.y, 'RESISTED', 'miss');
    }

    const modNotes: string[] = [];
    if (mapPenalty !== 0) modNotes.push(`MAP ${mapPenalty}`);
    if (traitWeapon) modNotes.push(traitWeapon.name);
    if (aidCircBonus !== 0) modNotes.push(`${aidCircBonus > 0 ? '+' : ''}${aidCircBonus} Aid (${aidRes.aiderName})`);
    if (noSharedLanguage) modNotes.push('-4 no shared language');
    const modDetail = modNotes.length > 0 ? `, ${modNotes.join(', ')}` : '';

    showResultBanner({
      actorName: activeCombatant.name,
      actionName: skillMap.label,
      headline: succeeded ? `${skillMap.label} Succeeded on ${target.name}` : `${skillMap.label} ${deg === 'criticalFailure' ? 'Critically Failed!' : 'Failed'}`,
      highlightValue: appliedLabel || `Roll ${total}`,
      detail: `Rolled ${total} (d20=${nat} ${formatMod(effectiveMod)}${modDetail}) → ${degreeLabel(deg)}.${extraNote}${statDeducedNote}`,
      tone: succeeded ? 'debuff' : 'miss',
      degree: deg,
    });
    pushLog({
      actorName: activeCombatant.name,
      side: 'pc',
      action: skillMap.label,
      detail: `Rolled ${total} (d20=${nat} ${formatMod(effectiveMod)}${modDetail}) → ${degreeLabel(deg)} on ${target.name}.${extraNote}${statDeducedNote}`,
      degree: deg,
    });
    }
  };
  return { handleTacticalSkill };
}
