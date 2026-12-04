import { recordWeaponAttempt, weaponTurnId } from './weaponHistory';
import { strikeDamageSource } from './strikeDamageSource';
import { strikeRequest } from './basicCombatActions';
import { strikePilotIssues } from './atomicStrike';
import { validateStrike, rollStrikeCheck } from './strikeCheck';
import { planStrikeDamage } from './strikeDamage';
import { addOrUpdateCondition, cannotAct, checkLineAndCover, getEffectiveSkill, isShieldBroken, unseenStateFor, getConditionValue, getEffectiveAC, getEffectiveAttackBonus, getEffectiveSave, getPf2eDistanceFt3D, getTargetVisibilityState, hasCondition, removeCondition } from '../../combatEngine';
import { updateCombatantsWithEnemyIntel } from '../../enemyIntel';
import { getCritSpecDescription } from '../../pf2eCompendium';
import { computeMAP, degreeLabel, evaluateDegreeOfSuccess, formatMod, rollD20, rollDie, rollFormula } from '../../pf2eRules';
import { playSfx } from '../../sfx';
import { groupDamage, physicalDamage } from '../../damagePackets';
import { devisedForTarget, consumeGuidance, investigatorWeapon, stratagemAttributeDelta, canOfferReaction, championReactionInRange } from '../../playerRules';
import { vfxColorForDamageType } from '../../../components/CombatVfxLayer';
import type { Combatant, PendingReaction, PendingHeroReroll, MapLightSource, DarknessZone, WeaponAttack, TurnWeaponAttempt, DamagePacket, DamageComponent, DefensiveReactionChoice } from '../../../types/pf2e';
import type { BoardActionContext } from './boardTacticalSkillActions';
import type { createEnemyDeductionActions } from '../combat/enemyDeductionUpdates';
import type { createBoardCheckActions } from './boardCheckActions';
import type { GroundGeometry } from './groundMovement';
import type { ActionRequest } from '../core/contracts';
import type { pendingCombatPrompt } from './combatPrompt';
import type { LegacyTriggerPhase } from './legacyReactiveStrike';

interface BoardStrikeContext extends Pick<BoardActionContext, 'tileMap' | 'setCombatants' | 'combatants' | 'focusActionAndReturn' | 'pendingHeroReroll' | 'pushLog' | 'spawnFloat' | 'spawnVfx' | 'showResultBanner' | 'applyDamageToCombatant' | 'spendActions' | 'encounter'> {
  storedCombatants: Combatant[];
  pilotSequence: { current: number };
  pilotBusyRef: { current: boolean };
  pilotOwnerRef: { current: string | undefined };
  resolverPending: ReturnType<typeof pendingCombatPrompt>;
  round: number;
  lightSources: MapLightSource[];
  darknessZones: DarknessZone[];
  pendingReaction: PendingReaction | null;
  setPendingReaction: (reaction: PendingReaction | null) => void;
  setPendingHeroReroll: (prompt: PendingHeroReroll | null) => void;
  turnOwner: Combatant | undefined;
  boardStrikeGeometry: () => GroundGeometry;
  dispatchBoardTransaction: (request: ActionRequest, geometry: GroundGeometry) => boolean;
  recordEnemyAcDeduction: ReturnType<typeof createEnemyDeductionActions>['recordEnemyAcDeduction'];
  recordEnemySaveOrPercDeduction: ReturnType<typeof createEnemyDeductionActions>['recordEnemySaveOrPercDeduction'];
  isWallTile: (x: number, y: number) => boolean;
  forcedMoveAway: (targetId: string, fromX: number, fromY: number, squares: number) => void;
  resolvePreparedAid: ReturnType<typeof createBoardCheckActions>['resolvePreparedAid'];
  triggerReactiveStrikes: (actor: Combatant, from: { x: number; y: number; zFt: number }, reason: string, phase: LegacyTriggerPhase, strikeTarget?: Combatant) => void;
}

/** Preserve the reviewed resolver/legacy Strike ownership boundary. */
export function createBoardStrikeActions({ tileMap, storedCombatants, setCombatants, pilotSequence, pilotBusyRef, pilotOwnerRef, resolverPending, combatants, round, lightSources, darknessZones, focusActionAndReturn, pendingReaction, setPendingReaction, pendingHeroReroll, setPendingHeroReroll, turnOwner, pushLog, boardStrikeGeometry, dispatchBoardTransaction, spawnFloat, spawnVfx, showResultBanner, recordEnemyAcDeduction, recordEnemySaveOrPercDeduction, isWallTile, forcedMoveAway, applyDamageToCombatant, spendActions, resolvePreparedAid, triggerReactiveStrikes, encounter }: BoardStrikeContext) {
  const executeStrike = (
    attacker: Combatant,
    target: Combatant,
    weapon: WeaponAttack,
    options?: {
      actionCost?: number;
      extraDice?: number;
      mapOverride?: number;
      mapIncrement?: number;
      bonusPrecisionDice?: number;
      halfPrecisionOnFail?: boolean;
      autoTripOnHit?: boolean;
      frightenOnHit?: boolean;
      extraSpellDamage?: { formula: string; type: string; persistent?:DamageComponent };
      /** Flat modifier to this attack roll (e.g. Double Slice's -2 on a non-agile second weapon). */
      attackBonusMod?: number;
      skipHeroPrompt?: boolean;
      labelOverride?: string;
      collectDamage?: (packets:DamagePacket[],persistent:DamageComponent[],crit:boolean)=>void;
      basicStrike?: boolean;
      dodgeDecision?:boolean;
      historyAttemptId?:string;
      onWeaponAttempt?:(attempt:TurnWeaponAttempt)=>void;
    }
  ): boolean => {
    if(resolverPending||pilotBusyRef.current)return false;
    const actionCost = options?.actionCost ?? 1;
    const mapInc = options?.mapIncrement ?? 1;
    const basic=options?.basicStrike??!options;
    const legality=validateStrike(attacker,target,weapon,combatants,tileMap,actionCost,basic);
    if(!legality.allowed){
      if(legality.message)pushLog({actorName:attacker.name,side:attacker.side,action:weapon.name,detail:legality.message});
      return false;
    }
    const dist=legality.distance;
    const historyTurn=weaponTurnId(attacker,pilotOwnerRef.current??turnOwner?.id,round);
    // Only a plain, supported Strike is resolver-owned; special activities and
    // unimplemented features remain wholly legacy-owned. No fallback on a
    // rejected/failed/pending transaction.
    if(!options&&!pendingReaction&&!pendingHeroReroll){
      const geometry=boardStrikeGeometry();
      if(geometry.strike&&!strikePilotIssues(storedCombatants,attacker.id,target.id,weapon.id,geometry.strike,'ordinary',1).length){
        return dispatchBoardTransaction(strikeRequest('board:strike:'+(++pilotSequence.current),attacker.id,target.id,weapon.id),geometry);
      }
    }

    // Pause ordinary enemy Strikes before spending actions or rolling. A reaction is a player decision, not an automatic tax.
    if(attacker.side==='enemy'&&target.side==='pc'&&actionCost>0&&options?.dodgeDecision===undefined&&target.hasNimbleDodge&&canOfferReaction(target)&&!cannotAct(target)&&!unseenStateFor(attacker,target)){
      const currentAC=getEffectiveAC(target,attacker,combatants,tileMap,{ranged:weapon.isRanged});
      if(currentAC.circumstanceBonus<2){
        setPendingReaction({type:'nimble_dodge',reactorId:target.id,triggerActorId:attacker.id,triggerActionLabel:attacker.name+' targets '+target.name+' with '+weapon.name+'. Use Nimble Dodge before the attack roll?',onDecision:accept=>{executeStrike(attacker,target,weapon,{...options,dodgeDecision:accept});}});
        return true;
      }
    }

    const attemptId=options?.historyAttemptId??'legacy:strike:'+(++pilotSequence.current);
    const recordAttempt=(outcome:TurnWeaponAttempt['outcome'])=>{
      if(!historyTurn)return;
      const entry={id:attemptId,turnId:historyTurn,weaponId:weapon.id,targetId:target.id,outcome};
      options?.onWeaponAttempt?.(entry);
      setCombatants(prev=>prev.map(c=>c.id===attacker.id?{...c,weaponAttemptsThisTurn:recordWeaponAttempt(c,entry)}:c));
    };
    // An attacker the target can't see (hidden or undetected) makes the target off-guard; attacking reveals it.
    const attackedFromHidden = unseenStateFor(attacker, target) !== null;

    // Spend actions (handles Eidolon shared pool/MAP, Act Together tandem action, Mounted shared MAP) & consume Sure Strike / Aided / Hidden
    spendActions(attacker.id, actionCost, mapInc,basic?'strike':'ordinary');
    setCombatants((prev) =>
      prev.map((c) => {
        if (c.id !== attacker.id) return c;
        let nextConds = removeCondition(removeCondition(c.conditions, 'Sure Strike'), 'Aided');
        nextConds = nextConds.filter((k) => k.name !== 'Hidden' && k.name !== 'Undetected');
        return {
          ...c,
          devisedRoll: devisedForTarget(attacker,target.id)!==undefined?null:c.devisedRoll,
          devisedTargetId:devisedForTarget(attacker,target.id)!==undefined?undefined:c.devisedTargetId,
          aidBonus: undefined,
          conditions: nextConds,
          weapons:
            weapon.reload > 0
              ? c.weapons.map((w) => (w.id === weapon.id ? { ...w, loaded: false } : w))
              : c.weapons,
        };
      })
    );

    // Smoothly frame attacker & target if either is near/off the viewport edge
    focusActionAndReturn([{ x: attacker.x, y: attacker.y }, { x: target.x, y: target.y }], 900);
    const wpnVfxColors = vfxColorForDamageType(weapon.damageType);

    // Concealed / Hidden Flat Check from Lighting or Conditions!
    const hasSureStrike = hasCondition(attacker, 'Sure Strike');
    const vis = getTargetVisibilityState(attacker, target, encounter, tileMap, lightSources, darknessZones);
    // Sure Strike ignores the flat check for a concealed or hidden target.
    if (vis.flatCheckDC > 0 && !hasSureStrike) {
      const flatRoll = rollD20();
      if (flatRoll < vis.flatCheckDC) {
        recordAttempt('failure');
        playSfx('miss');
        spawnVfx(
          {
            kind: weapon.isRanged ? 'arrow' : 'miss_slash',
            fromX: attacker.x,
            fromY: attacker.y,
            toX: target.x,
            toY: target.y,
            color: '#94A3B8',
          },
          620
        );
        spawnFloat(target.x, target.y, 'MISSED (LIGHT)', 'miss');
        showResultBanner({
          actorName: attacker.name,
          actionName: options?.labelOverride ?? weapon.name,
          headline: `Missed in Shadow vs ${target.name}`,
          highlightValue: `Flat ${flatRoll}/${vis.flatCheckDC}`,
          detail: `${vis.reason} — flat check missed!`,
          tone: 'miss',
          degree: 'failure',
        });
        pushLog({
          actorName: attacker.name,
          side: attacker.side,
          action: options?.labelOverride ?? weapon.name,
          detail: `${vis.reason} — Flat check rolled ${flatRoll} vs DC ${vis.flatCheckDC} and missed!`,
          degree: 'failure',
        });
        return true;
      }
    }

    const usesDevised=attacker.stratagemMode!=='skill'&&devisedForTarget(attacker,target.id)!==undefined;
    const useInt=usesDevised&&attacker.className?.toLowerCase()==='investigator'&&!!attacker.playerAttributes&&attacker.stratagemUseInt!==false&&investigatorWeapon(weapon);
    if(attacker.side==='pc'){
      setCombatants(prev=>prev.map(c=>c.id===attacker.id?{...c,conditions:consumeGuidance(c.conditions)}:c));
    }
    const traitsLower = weapon.traits.map((t) => t.toLowerCase());
    const extraAtkNotes: string[] = [];
    // A ranged attack provokes Reactive Strike from foes that have the attacker in reach.
    if (weapon.isRanged && (options?.actionCost ?? 1) > 0) {
      triggerReactiveStrikes(attacker, attacker, 'ranged attack','ranged');
    }
    const aidRes=resolvePreparedAid(attacker);
    const atkRes=getEffectiveAttackBonus(attacker,weapon,target,options?.mapOverride,{
      ignoreCircumstancePenalties:hasSureStrike,includeGuidance:true,weaponHistoryTurnId:historyTurn,
      ...(useInt?{attackAttributeOverride:'int' as const}:{}),
      extraModifiers:[{source:'Prepared Aid',type:'circumstance',value:aidRes.value},{source:'Activity attack modifier',type:'untyped',value:options?.attackBonusMod??0}],
    });
    let bonus=atkRes.bonus;
    if(useInt)bonus+=stratagemAttributeDelta(attacker,weapon);
    for(const t of atkRes.modifierTrace){
      if(t.applied&&['Sweep','Backswing','Prepared Aid','Volley','Guidance','Activity attack modifier'].includes(t.modifier.source))
        extraAtkNotes.push(`${t.modifier.value>0?'+':''}${t.modifier.value} ${t.modifier.source}`);
    }

    const nimbleDodgeUsed=options?.dodgeDecision===true&&target.side==='pc'&&target.hasNimbleDodge&&canOfferReaction(target)&&!cannotAct(target);
    if(nimbleDodgeUsed){
      setCombatants(prev=>prev.map(c=>c.id===target.id?{...c,reactionAvailable:false}:c));
      extraAtkNotes.push(target.name+' Nimble Dodge (+2 circumstance AC)');
    }
    const baseAcRes = getEffectiveAC(target, attacker, combatants, tileMap, { ranged: weapon.isRanged,extraCircumstanceAC:nimbleDodgeUsed?2:0 });
    const isOffGuard = baseAcRes.isOffGuard || attackedFromHidden;
    const ac = baseAcRes.ac - (attackedFromHidden && !baseAcRes.isOffGuard ? 2 : 0);

    const devised=devisedForTarget(attacker,target.id);
    const {nat,rollNote,total,degree}=rollStrikeCheck(attacker,target.id,bonus,ac,rollDie);
    recordAttempt(degree);

    // An attack ends Take Cover; a melee attack uses up a Feint against this target; remember the target (sweep).
    setCombatants((prev) =>
      prev.map((c) => {
        if (c.id === attacker.id) {
          return {
            ...c,
            conditions: removeCondition(c.conditions, 'Taking Cover'),
            targetsAttackedThisTurn: Array.from(new Set([...(c.targetsAttackedThisTurn ?? []), target.id])),
          };
        }
        if (c.id === target.id && !weapon.isRanged) {
          return { ...c, conditions: c.conditions.filter((k) => !(k.consumeOnAttack && k.vsId === attacker.id)) };
        }
        return c;
      })
    );

    // Record observed enemy weapon or tighten enemy AC deduction bounds
    if (attacker.side === 'enemy') {
      setCombatants((prev) =>
        updateCombatantsWithEnemyIntel(prev, attacker.id, (intel) => ({
          ...intel,
          observedWeapons: Array.from(new Set([...intel.observedWeapons, weapon.name])),
        }))
      );
    }
    const acDeducedNote =
      target.side === 'enemy' ? recordEnemyAcDeduction(target, nat, total, degree, ac) : '';
    const vsAcDisplay = target.side === 'enemy' ? '' : ` vs AC ${ac}`;
    const rollBreakdown =
      attacker.side === 'enemy'
        ? `Rolled ${total}${vsAcDisplay}${isOffGuard ? ' (Off-Guard)' : ''}`
        : `Rolled ${total} (${rollNote} ${formatMod(bonus)}${vsAcDisplay}${isOffGuard ? ', Off-Guard' : ''}${extraAtkNotes.length ? `; ${extraAtkNotes.join(', ')}` : ''})`;

    // Hero Point Reroll offer for failed non-secret PC Strikes!
    if (
      attacker.side === 'pc' &&
      !options?.skipHeroPrompt && devised===undefined && !hasSureStrike &&
      (degree === 'failure' || degree === 'criticalFailure') &&
      attacker.heroPoints > 0
    ) {
      setPendingHeroReroll({
        pcId: attacker.id,
        pcName: attacker.name,
        label: `${options?.labelOverride ?? weapon.name} vs ${target.name}`,
        previousTotal: total,
        previousNat: nat,
        dc: ac,
        onReroll: () => {
          setCombatants((prev) =>
            prev.map((c) => (c.id === attacker.id ? { ...c, heroPoints: Math.max(0, c.heroPoints - 1) } : c))
          );
          executeStrike(attacker, target, weapon, {
            ...options,
            actionCost: 0,
            mapIncrement: 0,
            mapOverride: attacker.attacksThisTurn,
            historyAttemptId:attemptId,
            skipHeroPrompt: true,
          });
        },
      });
    }

    if(attacker.side==='enemy'&&actionCost>0)setCombatants(prev=>prev.map(c=>c.id===attacker.id?{...c,lastStrikeHit:degree==='success'||degree==='criticalSuccess'?{targetId:target.id,weaponId:weapon.id}:undefined}:c));
    if (degree === 'failure' || degree === 'criticalFailure') {
      if (degree==='failure' && options?.halfPrecisionOnFail && options.bonusPrecisionDice) {
        const halfDmg = Math.max(1, Math.floor(rollFormula(`${options.bonusPrecisionDice}d6`).total / 2));
        spawnVfx(
          {
            kind: 'slash',
            fromX: attacker.x,
            fromY: attacker.y,
            toX: target.x,
            toY: target.y,
            color: '#F5C563',
          },
          680
        );
        applyDamageToCombatant(target.id, halfDmg, weapon.damageType, false, attacker.name,{precision:halfDmg});
        showResultBanner({
          actorName: attacker.name,
          actionName: options.labelOverride ?? weapon.name,
          headline: `Glancing Finisher on ${target.name}`,
          highlightValue: `-${halfDmg} HP`,
          detail: `${rollBreakdown} — Confident Finisher still deals ${halfDmg} precision damage!${acDeducedNote}`,
          tone: 'hit',
          degree,
        });
        pushLog({
          actorName: attacker.name,
          side: attacker.side,
          action: options.labelOverride ?? weapon.name,
          detail: `${rollBreakdown} — Confident Finisher still deals ${halfDmg} precision damage!${acDeducedNote}`,
          degree,
        });
        return true;
      }
      playSfx('miss');
      spawnVfx(
        {
          kind: weapon.isRanged ? 'arrow' : 'miss_slash',
          fromX: attacker.x,
          fromY: attacker.y,
          toX: target.x,
          toY: target.y,
          color: '#94A3B8',
        },
        620
      );
      spawnFloat(target.x, target.y, degree === 'criticalFailure' ? 'CRIT MISS' : 'MISS', 'miss');
      showResultBanner({
        actorName: attacker.name,
        actionName: options?.labelOverride ?? weapon.name,
        headline: `${degreeLabel(degree)} vs ${target.name}`,
        highlightValue: target.side === 'enemy' ? `Roll ${total}` : `${total} vs AC ${ac}`,
        detail: `${rollBreakdown}.${acDeducedNote}`,
        tone: 'miss',
        degree,
      });
      pushLog({
        actorName: attacker.name,
        side: attacker.side,
        action: options?.labelOverride ?? weapon.name,
        detail: `${rollBreakdown} — ${degreeLabel(degree)}.${acDeducedNote}`,
        degree,
      });
      return true;
    }

    // Calculate Damage (weapon dice, traits, status modifiers, Rage, precision, crits)
    const isCrit = degree === 'criticalSuccess';
    const damagePlan=planStrikeDamage(attacker,target,weapon,combatants,round,isCrit,isOffGuard,useInt,{...options,weaponHistoryTurnId:historyTurn,tileMap},rollDie);
    let {baseDmg}=damagePlan;
    const {precisionDmg,diceRolled,runeBonus,extraPackets,persistentOnHit,runeNotes,supportConditionsToApply,hunterUpdate}=damagePlan;
    if(hunterUpdate)setCombatants(prev=>prev.map(c=>c.id===attacker.id?{...c,...hunterUpdate}:c));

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
        const reach = weapon.reachFt;
        const second = combatants.find(
          (c) =>
            c.id !== target.id &&
            c.id !== attacker.id &&
            !c.defeated &&
            Math.max(Math.abs(c.x - target.x), Math.abs(c.y - target.y)) === 1 &&
            getPf2eDistanceFt3D(attacker.x, attacker.y, attacker.zFt, c.x, c.y, c.zFt) <= reach &&
            c.side !== attacker.side &&
            getEffectiveAC(c, attacker, combatants, tileMap).ac < total
        );
        if (second) {
          applyDamageToCombatant(second.id, diceRolled, weapon.damageType, false, `${weapon.name} (axe)`);
          critSpecText += ` ${second.name} takes ${diceRolled}.`;
        }
      }
    }

    const primaryDamage=Math.max(1,baseDmg+runeBonus);
    const damagePackets=groupDamage([{amount:primaryDamage,type:weapon.damageType,precision:Math.min(primaryDamage,precisionDmg)},...extraPackets]);
    const totalRawDmg=damagePackets.reduce((sum,p)=>sum+p.amount,0);
    const precisionPart=damagePackets.reduce((sum,p)=>sum+(p.precision??0),0);
    if(weapon.attackEffects?.length) pushLog({actorName:attacker.name,side:attacker.side,action:weapon.name,detail:'Published on-hit effects: '+weapon.attackEffects.join(', ')+' (review unautomated effects).'});

    // Check PC Defensive Reactions (Shield Block / Nimble Dodge / Champion's Reaction) when an enemy hits a PC!
    if (attacker.side === 'enemy' && target.side === 'pc') {
      const attackSummary = `${attacker.name}’s ${weapon.name} rolled ${total} vs AC ${ac}${isOffGuard ? ' (Off-Guard)' : ''} → ${degreeLabel(degree)} for ${totalRawDmg} ${weapon.damageType}!`;
      const choices:DefensiveReactionChoice[]=[];
      if(!nimbleDodgeUsed&&canOfferReaction(target)&&!cannotAct(target)&&damagePackets.some(p=>physicalDamage(p.type))){
        if(hasCondition(target,'Magic Shield'))choices.push({type:'magic_shield_block',reactorId:target.id,label:target.name+' — magic Shield ('+getConditionValue(target,'Magic Shield')+' Hardness)'});
        if(target.hasShieldBlock&&target.shield&&target.shieldHeld!==false&&hasCondition(target,'Shield Raised')&&!isShieldBroken(target.shield))choices.push({type:'shield_block',reactorId:target.id,label:target.name+' — Shield Block ('+target.shield.hardness+' Hardness)'});
      }
      for(const c of combatants){
        if(c.side!=='pc'||c.id===target.id||!canOfferReaction(c)||cannotAct(c)||!c.hasChampionsReaction)continue;
        if(!championReactionInRange(getPf2eDistanceFt3D(c.x,c.y,c.zFt,target.x,target.y,target.zFt),getPf2eDistanceFt3D(c.x,c.y,c.zFt,attacker.x,attacker.y,attacker.zFt),checkLineAndCover(c.x,c.y,target.x,target.y,tileMap).blocked,checkLineAndCover(c.x,c.y,attacker.x,attacker.y,tileMap).blocked))continue;
        choices.push({type:'champions_reaction',reactorId:c.id,label:c.name+' — Champion reaction'});
      }
      if(choices.length){
        setPendingReaction({type:choices[0].type,reactorId:choices[0].reactorId,allyProtectedId:target.id,triggerActorId:attacker.id,triggerActionLabel:attackSummary,incomingDamage:totalRawDmg,damagePackets,persistentOnHit,precisionDamage:precisionPart,damageType:weapon.damageType,isCrit,degree,attackSummary,choices,criticalAttack:isCrit});
        return true;
      }
    }

    playSfx(isCrit ? 'crit' : 'hit');
    spawnVfx(
      {
        kind: weapon.isRanged ? 'arrow' : isCrit ? 'crit_slash' : 'slash',
        fromX: attacker.x,
        fromY: attacker.y,
        toX: target.x,
        toY: target.y,
        color: isCrit ? '#F5C563' : wpnVfxColors.primary,
        secondaryColor: wpnVfxColors.secondary,
      },
      isCrit ? 820 : 680
    );
    if(options?.collectDamage)options.collectDamage(damagePackets,persistentOnHit,isCrit);
    else applyDamageToCombatant(target.id, totalRawDmg, weapon.damageType, isCrit, attacker.name, {
      precision: precisionPart,
      packets: damagePackets,
      persistent: persistentOnHit,
      attackerId: attacker.id,
      physicalAttack:true,
      criticalAttack:isCrit,
      damageSource:strikeDamageSource(attacker,weapon,{mixed:extraPackets.length>0||runeBonus>0||supportConditionsToApply.length>0||Boolean(options?.extraSpellDamage)}),
    });

    // Extra feat & Companion Support follow-ups (Slam Down / Intimidating Strike / Wolf / Cat / Bird Support)
    let extraNote = '';
    if (supportConditionsToApply.length > 0) {
      setCombatants((prev) =>
        prev.map((c) => {
          if (c.id !== target.id) return c;
          let conds = c.conditions;
          for (const sc of supportConditionsToApply) {
            conds = addOrUpdateCondition(conds, {
              name: sc.name,
              durationRounds: sc.durationRounds,
              damageFormula: sc.damageFormula,
              damageType: sc.damageType,
            });
          }
          return { ...c, conditions: conds };
        })
      );
      extraNote += ` (${supportConditionsToApply.map((s) => s.label).join(', ')})!`;
    }
    if (options?.frightenOnHit) {
      const fVal = isCrit ? 2 : 1;
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === target.id
            ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Frightened', value: fVal }, c.hasBravery) }
            : c
        )
      );
      extraNote += ` Target is Frightened ${fVal}!`;
    }
    if (options?.autoTripOnHit) {
      const ath = getEffectiveSkill(attacker,'athletics')+computeMAP(attacker.attacksThisTurn,weapon.traits);
      spendActions(attacker.id,0,1);
      const tripNat = rollD20();
      const tripTotal = tripNat + ath;
      const refDC = 10 + getEffectiveSave(target, 'reflex');
      const tripDeg = evaluateDegreeOfSuccess(tripNat, tripTotal, refDC);
      if (target.side === 'enemy') {
        recordEnemySaveOrPercDeduction(target, 'reflex', tripNat, tripTotal, tripDeg, refDC);
      }
      if(tripDeg==='criticalSuccess')applyDamageToCombatant(target.id,rollDie(6),'bludgeoning',false,'Slam Down Trip');
      if(tripDeg==='criticalFailure')setCombatants(prev=>prev.map(c=>c.id===attacker.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Prone'})}:c));
      if (tripDeg === 'success' || tripDeg === 'criticalSuccess') {
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === target.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Prone' }) } : c
          )
        );
        extraNote += ` Slam Down Trips ${target.name} Prone!`;
      }
    }

    const detailLine = `${rollBreakdown} → ${degreeLabel(degree)} for ${totalRawDmg} ${weapon.damageType}${runeNotes.length ? ` (${runeNotes.join(', ')})` : ''}!${critSpecText}${extraNote}${acDeducedNote}`;
    showResultBanner({
      actorName: attacker.name,
      actionName: options?.labelOverride ?? weapon.name,
      headline: isCrit ? `CRITICAL HIT on ${target.name}!` : `Hit ${target.name}`,
      highlightValue: `-${totalRawDmg} ${weapon.damageType.slice(0, 4).toUpperCase()}`,
      detail: detailLine,
      tone: isCrit ? 'crit' : 'hit',
      degree,
    });
    pushLog({
      actorName: attacker.name,
      side: attacker.side,
      action: options?.labelOverride ?? weapon.name,
      detail: detailLine,
      degree,
    });
    return true;
  };
  return { executeStrike };
}
