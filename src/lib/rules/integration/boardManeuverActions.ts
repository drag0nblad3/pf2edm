import { repositionOptions, repositionResult } from '../combat/reposition';
import { footprintCenter } from '../combat/gridGeometry';
import { meleeReachFt } from '../combat/sizeEffects';
import { applyLegacyMovementPlacement } from '../combat/legacyBoardMovement';
import type { Combatant, CombatEncounterData, ConditionName, DegreeOfSuccess, SaveKey, SkillKey } from '../../../types/pf2e';
import { hasCondition, removeCondition, addOrUpdateCondition, getConditionValue, getEffectiveSave, resolveCombatPerceptionDC, resolveCombatSkillCheck, getPf2eDistanceFt3D, getTileElevationFt, tileKey, creatureDistanceFt, creatureSizeRank, checkCreatureLine, canPlaceFootprint, occupiedSquareKeys } from '../../combatEngine';
import { weaponReady, availableHands, styleBravado, activeSkillStratagem, stylishBonus, guidanceBonus, consumeGuidance, panacheAfterBravado } from '../../playerRules';
import { rollD20, rollDie, rollFormula, computeMAP, calculateFallingDamage, getLevelDC, evaluateDegreeOfSuccess, degreeLabel, formatMod } from '../../pf2eRules';
import { maneuverWeaponItemModifier } from '../imports/wornItemModifiers';
import { playSfx } from '../../sfx';
import type { BoardSkillContext } from './boardUtilitySkillActions';

export type TargetedManeuverAction = 'demoralize' | 'trip' | 'shove' | 'reposition' | 'grapple' | 'disarm' | 'feint';
interface BoardManeuverContext extends BoardSkillContext {
  encounter: CombatEncounterData;
  canPay: (actor:Combatant,cost:number)=>boolean;
  checkpointBlocked: boolean;
  pendingReaction: unknown;
  resolverPending: unknown;
  pilotBusyRef: {current:boolean};
  repositionDraft: {actorId:string;targetId:string}|null;
  setRepositionDraft: (draft:{actorId:string;targetId:string}|null)=>void;
  setMoveMode: (mode:'none')=>void;
  encounterLevel: number;
  resolvePreparedAid: (actor: Combatant, skill?: SkillKey) => { value: number; aiderName?: string };
  recordEnemySaveOrPercDeduction: (target: Combatant, stat: SaveKey | 'perception', nat: number, total: number, degree: DegreeOfSuccess, dc: number) => string;
  focusActionAndReturn: (points: {x:number;y:number}[], holdMs?:number) => void;
  applyDamageToCombatant: (id: string, damage: number, type: string, crit?: boolean, source?: string) => number;
  triggerUnitSlide: (ids:string[], fromX:number, fromY:number, toX:number, toY:number, side:Combatant['side']) => number;
}

/** Resolve enemy-targeted maneuvers with the same check, Hero Point and effect ordering. */
export function executeBoardManeuver({ activeCombatant, combatants, selectedTarget, tileMap, spendActions, setCombatants, spawnFloat, spawnVfx, pushLog, showResultBanner, runChecksWithHeroPoints, encounter, encounterLevel, resolvePreparedAid, recordEnemySaveOrPercDeduction, focusActionAndReturn, applyDamageToCombatant, triggerUnitSlide, canPay, checkpointBlocked, pendingReaction, resolverPending, pilotBusyRef, repositionDraft, setRepositionDraft, setMoveMode }: BoardManeuverContext, kind: TargetedManeuverAction, repositionKey?:string): void {
    // Enemy-targeted maneuvers: Demoralize, Trip, Shove, Grapple, Disarm, Feint
    const target = selectedTarget && (selectedTarget.side==='enemy'||kind==='reposition'&&selectedTarget.id!==activeCombatant.id) && !selectedTarget.defeated ? selectedTarget : null;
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
      kind === 'trip' ? 'trip' : kind === 'shove' ? 'shove' : kind==='reposition'?'reposition':kind === 'grapple' ? 'grapple' : kind === 'disarm' ? 'disarm' : '';
    const traitWeapon = maneuverTraitName
      ? activeCombatant.weapons.find(
          (w) => !w.isRanged && weaponReady(activeCombatant,w)&&w.traits.some((t) => t.trim().toLowerCase()===maneuverTraitName)
        )
      : undefined;

    const distFt = creatureDistanceFt(activeCombatant,target);
    const maneuverReachFt = meleeReachFt(activeCombatant,traitWeapon);
    const maxSkillDistFt = kind === 'demoralize' ? 30 : maneuverReachFt;
    if (distFt > maxSkillDistFt) {
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: kind.charAt(0).toUpperCase() + kind.slice(1),
        detail: `${target.name} is too far away (${distFt} ft vs ${maxSkillDistFt} ft max).`,
      });
      return;
    }

    const isAttackManeuver = kind === 'trip' || kind === 'shove' || kind==='reposition' || kind === 'grapple' || kind === 'disarm';
    if(isAttackManeuver&&activeCombatant.finisherUsed)return;
    if(isAttackManeuver){
      const titan=activeCombatant.feats?.some(f=>f.name.toLowerCase()==='titan wrestler');
      const maxDifference=titan?((activeCombatant.skillRanks?.athletics??0)>=8?3:2):1;
      if(creatureSizeRank(target.size)-creatureSizeRank(activeCombatant.size)>maxDifference){pushLog({actorName:activeCombatant.name,side:'pc',action:kind,detail:'Target is too large for this maneuver.'});return;}
      if(checkCreatureLine(activeCombatant,target,tileMap).blocked)return;
    }
    const holdingTarget=target.conditions.some(c=>(c.name==='Grabbed'||c.name==='Restrained')&&c.sourceId===activeCombatant.id);
    if(isAttackManeuver&&!traitWeapon&&availableHands(activeCombatant)<1&&!(kind==='reposition'&&holdingTarget)){pushLog({actorName:activeCombatant.name,side:'pc',action:kind,detail:'Requires a free hand or a weapon with the matching maneuver trait.'});return;}
    let repositionPath:ReturnType<typeof repositionOptions>[number]|undefined;
    if(kind==='reposition'){
      if(!canPay(activeCombatant,1)||checkpointBlocked||pendingReaction||resolverPending||pilotBusyRef.current)return;
      if(!repositionKey){setRepositionDraft({actorId:activeCombatant.id,targetId:target.id});setMoveMode('none');return;}
      if(repositionDraft?.actorId!==activeCombatant.id||repositionDraft.targetId!==target.id)return;
      repositionPath=repositionOptions(activeCombatant,target,maneuverReachFt,10,combatants,encounter,tileMap).find(p=>tileKey(p.x,p.y)===repositionKey);
      if(!repositionPath)return;
      setRepositionDraft(null);
    }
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
      reposition:{dc:10+getEffectiveSave(target,'fortitude'),stat:'fortitude' as const,label:'Reposition'},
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
      } else if(kind==='reposition'&&repositionPath){
        const dest=repositionResult(repositionPath,deg==='criticalSuccess');
        if(dest){triggerUnitSlide([target.id],target.x,target.y,dest.x,dest.y,target.side);setCombatants(prev=>applyLegacyMovementPlacement(prev,target,dest.x,dest.y,dest.zFt));appliedLabel='REPOSITIONED '+dest.cost+'FT';extraNote=' Moved to ('+dest.x+', '+dest.y+').';}
      } else if (kind === 'shove') {
        const fromCenter=footprintCenter(activeCombatant),toCenter=footprintCenter(target);
        const dx = Math.sign(toCenter.x-fromCenter.x);
        const dy = Math.sign(toCenter.y-fromCenter.y);
        const steps = deg === 'criticalSuccess' ? 2 : 1;
        let destX = target.x;
        let destY = target.y;
        for (let s = 1; s <= steps; s++) {
          const nx = target.x + dx * s;
          const ny = target.y + dy * s;
          if(!canPlaceFootprint({...target,x:nx,y:ny},encounter,tileMap,combatants))break;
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
          appliedLabel = `SHOVED ${Math.max(Math.abs(destX-target.x),Math.abs(destY-target.y))*5}FT`;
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
          const destTile = occupiedSquareKeys({...target,x:destX,y:destY}).map(k=>tileMap.get(k)).find(t=>t?.terrain==='hazard');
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
      if(kind==='reposition'){
        const choice=repositionOptions(target,activeCombatant,meleeReachFt(target),5,combatants,encounter,tileMap)[0];
        if(choice){triggerUnitSlide([activeCombatant.id],activeCombatant.x,activeCombatant.y,choice.x,choice.y,activeCombatant.side);setCombatants(prev=>applyLegacyMovementPlacement(prev,activeCombatant,choice.x,choice.y,choice.zFt));extraNote=' Target repositions you 5 ft.';}
        else extraNote=' Target has no legal counter-reposition.';
      } else if (kind === 'trip' || kind === 'shove') {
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
}
