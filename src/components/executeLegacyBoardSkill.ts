import {checkDegreeFor} from '../lib/rules/combat/unhurriedCheck';
import {rollSkillDie} from '../lib/rules/combat/attackMisfortune';
import { wallBetween } from '../lib/rules/combat/gridGeometry';
import {markToppled,markShove} from '../lib/rules/integration/conditionResponses';
import {brutalBullyDamage} from '../lib/rules/combat/levelSixClassFeats';
import type {NumericModifier} from '../lib/rules/resolution/modifiers';
import {giftPaying,openGift} from '../lib/rules/integration/sustainedGifts';
import {recallSubjectCheckModifiers,consumeRecallSubjectCheck} from '../lib/rules/integration/ancestryRecallRewards';
import {consumeCriticalCooperation} from '../lib/rules/imports/archetypeGrants';
import {projectTwistingTreeStaff} from '../lib/rules/integration/magusTwistingTree';
import {monkManeuverWeapon} from '../lib/rules/combat/monkManeuverWeapon';
import {stanceFeintDefense} from '../lib/earlyClassFeatures';
import {recordTerrifyingResistance} from '../lib/rules/integration/terrifyingResistance';
import {accompanist,threatDisplay} from '../lib/rules/integration/familiarSupport';
import {athleticsMapCandidates,classFeatCrushingGrabDamage,type GrappleDamageChoice} from '../lib/rules/combat/classFeatPassives';
import {heritageAthleticsDegree} from '../lib/ancestryHeritageRules';
import {ancestryEscapeDegree,tongueManeuverReach} from '../lib/ancestryCombatPassives';
import {tailedGoblinTrip} from '../lib/ancestryHeritageRules';
import {staffAcrobatWaivesHand} from '../lib/rules/integration/staffAcrobat';
import {elbowGripCondition} from '../lib/rules/integration/enemyEquipmentRecovery';
import {untrainedIn,effectiveCombatSkillRank,temporaryMutagenRolledDegree} from '../lib/rules/integration/temporaryMutagenSkills';
import {isPrototypeConstruct} from '../lib/rules/integration/constructCompanion';
import {auraSaveModifiers} from '../lib/rules/integration/commanderBannerAura';
import {executeBoardShove} from './executeBoardShove';
import {ordinaryAthleticsAvailable,ordinaryAthleticsRequest} from '../lib/rules/integration/ordinaryAthleticsActions';
import {demoralizeRequest,feintRequest,ordinaryDemoralizeAvailable,ordinaryFeintAvailable,ordinaryPrepareAidAvailable,prepareAidRequest} from '../lib/rules/integration/ordinaryTacticalActions';
import {planSocialCheck} from '../lib/rules/integration/nativeSocialChecks';
import {athleticsTargetSizeAllowed,strengthReaches,heldByGrappler,tripOutcome,settleOrdinaryGrapple} from '../lib/rules/combat/athleticsManeuvers';
import {skillActionContributions} from '../lib/rules/combat/skillActionContributions';
import {explicitEffectTraitImmunities} from '../lib/rules/integration/creatureImmunity';
import {tacticalSkillAction,combatActionRestrictions as tacticalRestrictions} from '../lib/rules/integration/combatConditionProjection';
import {settleCombatConditionGrants,applyCombatConditionGrants} from '../lib/rules/integration/combatConditionGrants';
import {reconcileReachBoundConditions} from '../lib/rules/combat/conditionState';
import {maneuverDefenseDC,resolveTargetedCombatSkillCheck,resolveWillDefenseDC} from '../lib/rules/combat/statistics';
import {escapeChoices,settleEscapeState,escapeRolledStatistic,settleEscapeRollRewards} from '../lib/rules/integration/conditionRecoveryActions';
import { repositionOptions, repositionResult, settleRepositionPath } from '../lib/rules/combat/reposition';
import { tacticalSkillTrainingAllows } from '../lib/rules/exploration/skillTrainingFeats';
import { meleeReachFt } from '../lib/rules/combat/sizeEffects';
import { AID_ASSURANCE_SKILLS } from '../lib/rules/integration/boardCheckActions';
import { forcedMovementPermission } from '../lib/rules/combat/legacyBoardMovement';
import { canDemoralizeWhileRaging, demoralizeHasIntimidatingGlare } from '../lib/playerRules';
import {monsterHunterCandidates,consumeMonsterHunterReward} from '../lib/rules/integration/monsterHunter';
import {heldStatisticCandidates} from '../lib/rules/integration/monsterGrab';
import {recordBasicFeint,consumeFeintAttackEffects,ownsOverextendingFeint,recordOverextendingFeint} from '../lib/rules/integration/feintAttackEffects';
import { outwitSkillBonus, recordScoundrelFeint, applyDistractingFeint, scoundrelCanStepAfterFeint } from '../lib/playerRules';
import { scoundrelStepOptions } from '../lib/rules/integration/groundMovement';
import {
  SkillKey,
  ConditionName,
} from '../types/pf2e';
import {
  cannotAct,
  resolveCombatPerceptionDC,
  resolveCombatSkillCheck,
  getConditionValue,
  resolveAthleticsDefenseDC,
  getTargetVisibilityState,
  hasCondition,
  removeCondition,
  tileKey,
  creatureDistanceFt, withinCreatureReach, checkCreatureLine, creatureSizeRank,
} from '../lib/combatEngine';
import {
  computeMAP,
  degreeLabel,
  evaluateDegreeOfSuccess,
  formatMod,
  rollD20,
  rollDie,
  rollFormula,
} from '../lib/pf2eRules';
import { playSfx } from '../lib/sfx';
import { bardSkillForAction,bestBamboozlingSkill } from '../lib/rules/integration/bardFeatures';
import { maneuverWeaponItemModifier } from '../lib/rules/imports/wornItemModifiers';
import {ownedSkillDegree} from '../lib/rules/imports/ownedCheckRules';
import { inheritedActionCheckDegree } from '../lib/rules/imports/inheritedCheckEffects';
import {skillGuidanceBonus,consumeSkillGuidance,panacheAfterBravado,swashbucklerBravado,stylishBonus,activeSkillStratagem,weaponReady,availableHands} from '../lib/playerRules';
import { assuranceResult, resolveSkillAssurance } from '../lib/rules/exploration/medicineFeats';
import { stylishCombatantBonus } from '../lib/rules/integration/dedicationCombatEffects';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

type Ports = Pick<TacticalBoardViewContext,"encounter"|"encounterLevel"|"storedCombatants"|"tileMap"|"setCombatants"|"pilotSequence"|"pilotBusyRef"|"resolverPending"|"combatants"|"round"|"setScoundrelStepDraft"|"repositionDraft"|"setRepositionDraft"|"setMoveMode"|"focusActionAndReturn"|"pendingReaction"|"pendingHeroReroll"|"setShowAdjudicate"|"setAdjNote"|"turnOwner"|"checkpointBlocked"|"activeCombatant"|"canPay"|"selectedTarget"|"pushLog"|"boardStrikeGeometry"|"dispatchBoardTransaction"|"spawnFloat"|"spawnVfx"|"spawnImmunityOverlay"|"showResultBanner"|"triggerUnitSlide"|"recordEnemySaveOrPercDeduction"|"applyDamageToCombatant"|"spendActions"|"runChecksWithHeroPoints"|"resolvePreparedAid">;
export function executeLegacyBoardSkill(ports:Ports,
    kind: 'demoralize' | 'trip' | 'shove' | 'reposition' | 'grapple' | 'disarm' | 'feint' | 'escape' | 'aid' | 'take_cover' | 'regrip',
    repositionKey?:string,
    overextend=false,
    choosePerformance=false,
    assuranceSkill?:SkillKey,
    crush?:GrappleDamageChoice,
    raisedItemActivation=false
  ): void {
  const { encounter, encounterLevel, storedCombatants, tileMap, setCombatants, pilotSequence, pilotBusyRef, resolverPending, combatants, round, setScoundrelStepDraft, repositionDraft, setRepositionDraft, setMoveMode, focusActionAndReturn, pendingReaction, pendingHeroReroll, setShowAdjudicate, setAdjNote, turnOwner, checkpointBlocked, activeCombatant, canPay, selectedTarget, pushLog, boardStrikeGeometry, dispatchBoardTransaction, spawnFloat, spawnVfx, spawnImmunityOverlay, showResultBanner, triggerUnitSlide, recordEnemySaveOrPercDeduction, applyDamageToCombatant, spendActions, runChecksWithHeroPoints, resolvePreparedAid } = ports;
    if(pendingHeroReroll)return;
    const maneuver=['trip','shove','reposition','grapple','disarm'].includes(kind);
    if (!activeCombatant || activeCombatant.side !== 'pc' || !canPay(activeCombatant,1,maneuver||giftPaying(activeCombatant,kind)?kind:'ordinary')) return;
    if(assuranceSkill&&(!canPay(activeCombatant,1,maneuver?kind:'ordinary')||cannotAct(activeCombatant)||assuranceResult(activeCombatant,assuranceSkill,activeCombatant.level,effectiveCombatSkillRank(activeCombatant,assuranceSkill)??0)===undefined))return;
    if(assuranceSkill&&!(kind==='aid'?AID_ASSURANCE_SKILLS.some(s=>s===assuranceSkill):kind==='escape'?['athletics','acrobatics'].includes(assuranceSkill):kind==='demoralize'?assuranceSkill==='intimidation':kind==='feint'?assuranceSkill==='deception':['trip','shove','reposition','grapple','disarm'].includes(kind)&&assuranceSkill==='athletics'))return;

    if(raisedItemActivation&&kind!=='feint')return;
    if(crush!==undefined&&(kind!=='grapple'||!classFeatCrushingGrabDamage(activeCombatant,'success',crush)))return;
    if(overextend&&(kind!=='feint'||!ownsOverextendingFeint(activeCombatant)))return;
    // Player Core: Feint (Deception) and Disarm (Athletics) are trained-only actions.
    if(!tacticalSkillTrainingAllows(activeCombatant,kind)){
      pushLog({actorName:activeCombatant.name,side:'pc',action:kind.charAt(0).toUpperCase()+kind.slice(1),
        detail:`You must be trained in ${kind==='feint'?'Deception':'Athletics'} to ${kind==='feint'?'Feint':'Disarm'}.`});
      return;
    }

    const restrictions=tacticalRestrictions(activeCombatant,tacticalSkillAction(kind));
    if(restrictions.length){
      pushLog({actorName:activeCombatant.name,side:'pc',action:kind,detail:restrictions.map(r=>r.reason).join('; ')});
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
        return t?.terrain === 'cover' || t?.terrain === 'wall' || !!wallBetween(tileMap, activeCombatant.x, activeCombatant.y, activeCombatant.x + dx, activeCombatant.y + dy);
      });
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === activeCombatant.id
            ? applyCombatConditionGrants(c,[{name:'Taking Cover'}])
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
      if (!hasCondition(activeCombatant, 'Grabbed') && !hasCondition(activeCombatant, 'Restrained') && !hasCondition(activeCombatant, 'Immobilized') && !hasCondition(activeCombatant, 'Escape-bound Speed Penalty') && !hasCondition(activeCombatant, 'Attached Larva')) {
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: 'Escape',
          detail: 'You have no escapable restraint or Speed penalty.',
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
      const choice=escapeChoices(activeCombatant,combatants,source=>10+resolveCombatSkillCheck(source,'athletics',heldStatisticCandidates(source,activeCombatant,'escape-dc')).total)[0];
      if(!choice){pushLog({actorName:activeCombatant.name,side:'pc',action:'Escape',detail:'No source-backed Escape DC; adjudication required.'});return;}
      const escapeDc=choice.dc;

      const ath=escapeRolledStatistic(activeCombatant,choice.condition,combatants,'athletics');
      const acr=escapeRolledStatistic(activeCombatant,choice.condition,combatants,'acrobatics');
      const escapeSkill:'athletics'|'acrobatics'=assuranceSkill==='athletics'||assuranceSkill==='acrobatics'?assuranceSkill:ath.total>=acr.total?'athletics':'acrobatics';
      const skillName = escapeSkill==='athletics' ? 'Athletics' : 'Acrobatics';
      const fixed=assuranceSkill?resolveSkillAssurance(activeCombatant,assuranceSkill,escapeDc):undefined;
      if(assuranceSkill&&!fixed)return;
      // Escape remains an attack, including when Slippery Prey changes its own MAP.
      const selected=escapeSkill==='athletics'?ath:acr;
      const mapPen=selected.map;
      let mod=selected.total;

      spendActions(activeCombatant.id, 1, 1);
      const escapee = activeCombatant;
      const escapeDegreeOf = (n: number) => {
        const raw=fixed?.degree??checkDegreeFor(escapee,n,n + mod,escapeDc);
        const inherited=inheritedActionCheckDegree(escapee,'escape',escapeSkill,raw).degree;
        return inherited!==raw||fixed?inherited:ancestryEscapeDegree(escapee,raw);
      };
      if(fixed)finishEscape(10);
      else runChecksWithHeroPoints([{pc:escapee,luckContext:{kind:'skill',skill:escapeSkill},label:'Escape',dc:escapeDc,nat:rollSkillDie(escapee,rollD20),totalOf:n=>n+mod,degreeOf:escapeDegreeOf,apply:finishEscape,
        guided:{gain:bonus=>escapeRolledStatistic(escapee,choice.condition,combatants,escapeSkill,[bonus]).total-selected.total,add:gain=>{mod+=gain;}}}]);
      function finishEscape(nat:number){
      const activeCombatant = escapee;
      const total = fixed?.total??nat + mod;
      const deg = escapeDegreeOf(nat);
      const rollDetail=fixed?'Assurance '+total:`rolled ${total} (d20=${nat} ${formatMod(mod)}${mapPen ? `, MAP ${mapPen}` : ''})`;
      const succeeded = deg === 'success' || deg === 'criticalSuccess';
      playSfx(succeeded ? 'heal' : 'miss');

      setCombatants(prev=>reconcileReachBoundConditions(settleEscapeState(prev,activeCombatant.id,choice.condition,deg,{encounter,tileMap},{skill:escapeSkill,creatureId:prev.find(t=>t.id===choice.condition.sourceId&&!t.defeated)?.id}).map(c=>c.id===activeCombatant.id?settleEscapeRollRewards(c,choice.condition,prev,escapeSkill,!!fixed):c)));
      const barbs=succeeded?undefined:choice.condition.escapeFailureDamage;
      if(barbs)applyDamageToCombatant(activeCombatant.id,rollFormula(barbs.formula).total,barbs.type,false,'The hold',{attackerId:choice.condition.sourceId});
      spawnFloat(activeCombatant.x,activeCombatant.y,succeeded?(deg==='criticalSuccess'?'ESCAPED!':'BROKE FREE'):deg==='criticalFailure'?'PINNED!':'STILL HELD',succeeded?'heal':'miss');

      showResultBanner({
        actorName: activeCombatant.name,
        actionName: 'Escape',
        headline: succeeded ? `${activeCombatant.name} Escaped!` : 'Escape Failed',
        highlightValue: succeeded ? 'FREE' : `Roll ${total}`,
        detail: `${skillName} ${rollDetail} → ${degreeLabel(deg)}${
          deg === 'criticalFailure' ? ' (Cannot Escape again this turn!)' : ''
        }.`,
        tone: succeeded ? 'buff' : 'miss',
        degree: deg,
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Escape (1◆)',
        detail: `${skillName} ${rollDetail} → ${degreeLabel(deg)}${
          deg === 'criticalFailure' ? ' — locked out of Escape for the rest of this turn!' : '.'
        }`,
        degree: deg,
      });
      }
      return;
    }

    // 4. Aid (RAW): spend 1 action preparing to help an ally; your reaction rolls DC 15 when they attempt the check.
    if (kind === 'aid') {
      const chosenAlly =
        selectedTarget && selectedTarget.side === 'pc' && selectedTarget.id !== activeCombatant.id && !selectedTarget.defeated && !hasCondition(selectedTarget,'Dying')
          ? selectedTarget
          : assuranceSkill?undefined:combatants
              .filter((c) => c.side === 'pc' && c.id !== activeCombatant.id && !c.defeated && !hasCondition(c, 'Dying'))
              .sort(
                (a, b) =>
                  creatureDistanceFt(activeCombatant,a) -
                  creatureDistanceFt(activeCombatant,b)
              )[0];
      if (!chosenAlly) {
        pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Aid', detail: 'No standing ally available to Aid.' });
        return;
      }
      // Preparing to Aid settles through the native action (30-foot ally,
      // reaction available, optional Assurance skill).
      {
        const geometry=boardStrikeGeometry();
        if(ordinaryPrepareAidAvailable(storedCombatants,activeCombatant.id,chosenAlly.id,geometry.strike)){
          dispatchBoardTransaction(prepareAidRequest('board:aid:'+(++pilotSequence.current),activeCombatant.id,chosenAlly.id,assuranceSkill),geometry);
          return;
        }
      }
      spendActions(activeCombatant.id, 1);
      setCombatants((prev) => prev.map((c) => (c.id === activeCombatant.id ? { ...c, preparedAidForId: chosenAlly.id, preparedAidAssuranceSkill:assuranceSkill } : c)));
      spawnFloat(chosenAlly.x, chosenAlly.y, 'AID READY', 'condition');
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Prepare to Aid (1◆)',
        detail: assuranceSkill?`Ready to Aid ${chosenAlly.name}'s next supported ${assuranceSkill} check with Assurance vs DC 15.`:`Ready to help ${chosenAlly.name}. When ${chosenAlly.name} next Strikes or attempts a maneuver, ${activeCombatant.name} uses their reaction to roll vs DC 15 (+1, crit +2/+3/+4, crit fail -1).`,
      });
      return;
    }

    // Enemy-targeted maneuvers: Demoralize, Trip, Shove, Grapple, Disarm, Feint
    const target = selectedTarget && (selectedTarget.side==='enemy'||kind==='reposition'&&selectedTarget.id!==activeCombatant.id) && !selectedTarget.defeated ? selectedTarget : null;
    if (!target) return;
    // A spell that pays for this Shove or Grapple also changes it: only the native action knows how.
    if((kind==='shove'||kind==='grapple')&&giftPaying(activeCombatant,kind)){
      const geometry=boardStrikeGeometry(),name=kind==='shove'?'Shove':'Grapple';
      if(!assuranceSkill&&ordinaryAthleticsAvailable(storedCombatants,activeCombatant.id,target.id,kind,false,geometry.strike))
        dispatchBoardTransaction(ordinaryAthleticsRequest('board:athletics:'+(++pilotSequence.current),activeCombatant.id,target.id,kind),geometry);
      else pushLog({actorName:activeCombatant.name,side:'pc',action:name,detail:`${target.name} can’t be ${kind==='shove'?'Shoved':'Grappled'} with ${openGift(activeCombatant)!.name} now. Let the free action pass to ${name} as usual.`});
      return;
    }
    if((kind==='trip'||kind==='grapple')&&!choosePerformance){
      const geometry=boardStrikeGeometry();
      if(ordinaryAthleticsAvailable(storedCombatants,activeCombatant.id,target.id,kind,!!assuranceSkill,geometry.strike,undefined,crush)){
        dispatchBoardTransaction(ordinaryAthleticsRequest('board:athletics:'+(++pilotSequence.current),activeCombatant.id,target.id,kind,!!assuranceSkill,undefined,crush),geometry);
        return;
      }
      if(isPrototypeConstruct(activeCombatant))return;
    }

    // Feint and Demoralize settle through the shared native action (modifiers,
    // prepared Aid, Hero Point/luck window, outcomes).
    if(kind==='feint'||kind==='demoralize'){
      const geometry=boardStrikeGeometry();
      const choice={...(choosePerformance?{performance:true as const}:{}),...(assuranceSkill?{assured:true as const}:{}),...(overextend?{overextend:true as const}:{}),...(raisedItemActivation?{raisedItemActivation:true as const}:{})};
      const actor=storedCombatants.find(c=>c.id===activeCombatant.id),foe=storedCombatants.find(c=>c.id===target.id);
      const available=kind==='feint'?ordinaryFeintAvailable(storedCombatants,activeCombatant.id,target.id,geometry.strike):ordinaryDemoralizeAvailable(storedCombatants,activeCombatant.id,target.id,geometry.strike);
      if(actor&&foe&&geometry.strike&&available&&planSocialCheck(storedCombatants,actor,foe,kind,choice,geometry.strike)){
        const id='board:'+kind+':'+(++pilotSequence.current);
        const sent=dispatchBoardTransaction(kind==='feint'?feintRequest(id,actor.id,foe.id,choice):demoralizeRequest(id,actor.id,foe.id,choice),geometry);
        if(sent&&kind==='feint'&&!overextend&&scoundrelCanStepAfterFeint(actor)&&turnOwner?.id===actor.id&&scoundrelStepOptions(storedCombatants,actor.id,geometry).length){
          setMoveMode('none');
          setScoundrelStepDraft({actorId:actor.id,round,x:actor.x,y:actor.y});
        }
        return;
      }
    }

    // The selected item activation has no legacy fallback.
    if(raisedItemActivation)return;
    if(kind==='demoralize'&&!canDemoralizeWhileRaging(activeCombatant)){
      pushLog({actorName:activeCombatant.name,side:'pc',action:'Demoralize',detail:'Rage prevents this concentrate action without Raging Intimidation.'});
      return;
    }

    // PF2e RAW: Demoralize 10-minute per-target temporary immunity!
    if (kind === 'demoralize' && activeCombatant.demoralizedTargetIds?.includes(target.id)) {
      spawnImmunityOverlay(target);
      spawnFloat(target.x, target.y, 'IMMUNE', 'miss');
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
    const ownGrip=heldByGrappler(target,activeCombatant.id);
    const renewingHandGrip=kind==='grapple'&&ownGrip.some(c=>c.combatGrabHold);
    const traitWeapon = maneuverTraitName&&!renewingHandGrip
      ? activeCombatant.weapons.map(w=>monkManeuverWeapon(activeCombatant,projectTwistingTreeStaff(activeCombatant,w),target,storedCombatants,kind)).find(
          (w) => !w.isRanged && weaponReady(activeCombatant,w)&&w.traits.some((t) => t.trim().toLowerCase()===maneuverTraitName)
        )
      : undefined;

    const distFt = creatureDistanceFt(activeCombatant,target);
    const maneuverReachFt = meleeReachFt(activeCombatant,traitWeapon)+(traitWeapon?0:tongueManeuverReach(activeCombatant,kind)??0);
    const maxSkillDistFt = kind === 'demoralize' ? 30 : maneuverReachFt;
    if (kind === 'demoralize' ? distFt > maxSkillDistFt : !withinCreatureReach(activeCombatant,target,maxSkillDistFt)) {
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
      if(!athleticsTargetSizeAllowed(activeCombatant,target,kind)){pushLog({actorName:activeCombatant.name,side:'pc',action:kind,detail:strengthReaches(activeCombatant,target)?'Target is too large for this maneuver.':'Strength checks do not reach between corporeal and incorporeal creatures.'});return;}
      if(checkCreatureLine(activeCombatant,target,tileMap).blocked)return;
    }
    const holdingTarget=ownGrip.length>0;
    if(isAttackManeuver&&!traitWeapon&&availableHands(activeCombatant)<1&&!staffAcrobatWaivesHand(activeCombatant,kind)&&!tailedGoblinTrip(activeCombatant,kind)&&tongueManeuverReach(activeCombatant,kind)===undefined&&!(kind==='reposition'&&holdingTarget)&&!renewingHandGrip){pushLog({actorName:activeCombatant.name,side:'pc',action:kind,detail:'Requires a free hand or a weapon with the matching maneuver trait.'});return;}
    let repositionPath:ReturnType<typeof repositionOptions>[number]|undefined;
    if(kind==='reposition'){
      if(!canPay(activeCombatant,1,kind)||checkpointBlocked||pendingReaction||resolverPending||pilotBusyRef.current)return;
      if(!repositionKey){setRepositionDraft({actorId:activeCombatant.id,targetId:target.id,assuranceSkill});setMoveMode('none');return;}
      if(repositionDraft?.actorId!==activeCombatant.id||repositionDraft.targetId!==target.id||repositionDraft.assuranceSkill!==assuranceSkill)return;
      repositionPath=repositionOptions(activeCombatant,target,maneuverReachFt,10,combatants,encounter,tileMap).find(p=>tileKey(p.x,p.y)===repositionKey);
      if(!repositionPath)return;
      setRepositionDraft(null);
    }
    const isFlurryTarget =
      activeCombatant.rangerEdge === 'flurry' && activeCombatant.huntedPreyId === target.id;
    const mapPenalty = isAttackManeuver
      ? computeMAP(activeCombatant.attacksThisTurn, traitWeapon?.traits ?? [], isFlurryTarget, athleticsMapCandidates(activeCombatant,traitWeapon))
      : 0;
    const ordinarySkill: SkillKey = kind === 'demoralize' ? 'intimidation' : kind === 'feint' ? 'deception' : 'athletics';
    const maneuverSkill=assuranceSkill?ordinarySkill:bestBamboozlingSkill(activeCombatant,kind,bardSkillForAction(activeCombatant,kind,ordinarySkill,choosePerformance));
    const aidRes = assuranceSkill?{value:0,aiderName:undefined}:resolvePreparedAid(activeCombatant,maneuverSkill,{targetId:target.id,action:kind});
    const aidCircBonus = aidRes.value;
    // Ordinary visible, adjacent physical intimidation is an explicit
    // qualifying situation. More distant dramatic menace is not guessed.
    const strikeGeometry=kind==='demoralize'?boardStrikeGeometry().strike:undefined;
    const physicalMenace=kind==='demoralize'&&distFt<=5&&!checkCreatureLine(target,activeCombatant,tileMap).blocked&&
      getTargetVisibilityState(target,activeCombatant,encounter,tileMap,strikeGeometry?.lightSources??[],strikeGeometry?.darknessZones??[]).state==='observed';
    const intimidationContext={action:'demoralize' as const,skill:maneuverSkill,physicalMenace,targetLevel:target.level};
    const intimidation=kind==='demoralize'?skillActionContributions(activeCombatant,intimidationContext):undefined;
    // Demoralize without a shared language: -4 circumstance penalty (RAW).
    const noSharedLanguage =
      !intimidation?.ignoreLanguagePenalty&&!demoralizeHasIntimidatingGlare(activeCombatant)&&kind === 'demoralize' && !threatDisplay(combatants,activeCombatant,target)&&Array.isArray(target.languages) && target.languages.length > 0 &&
      !target.languages.some((l) => (activeCombatant.languages ?? ['Common']).map((x) => x.toLowerCase()).includes(l.toLowerCase()));
    // A creature already Disarmed (weakened grip) is easier to Disarm again: +2 circumstance.
    const disarmBonus = kind === 'disarm' && getConditionValue(target, 'Disarmed') === 1 ? 2 : 0;

    spendActions(activeCombatant.id, 1, isAttackManeuver ? 1 : 0,isAttackManeuver?kind:'ordinary');

    // Consume Aided bonus & track Demoralize immunity
    setCombatants((prev) =>
      prev.map((c) => {
        if (c.id !== activeCombatant.id) return c;
        return {
          ...c,
          ...(isAttackManeuver?consumeFeintAttackEffects(c,target.id,false):c),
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
      demoralize: { dc: resolveWillDefenseDC(target,'demoralize',auraSaveModifiers(storedCombatants,target,'will',['fear'],strikeGeometry)), stat: 'will' as const, label: maneuverSkill==='performance'?'Demoralize (Performance)':'Demoralize' },
      trip: { dc: maneuverDefenseDC(target,'reflex','trip'), stat: 'reflex' as const, label: 'Trip' },
      shove: { dc: maneuverDefenseDC(target,'fortitude','shove'), stat: 'fortitude' as const, label: 'Shove' },
      reposition:{dc:maneuverDefenseDC(target,'fortitude','reposition'),stat:'fortitude' as const,label:'Reposition'},
      grapple: { dc: resolveAthleticsDefenseDC(target,'fortitude','grapple'), stat: 'fortitude' as const, label: 'Grapple' },
      disarm: { dc: maneuverDefenseDC(target,'reflex','disarm'), stat: 'reflex' as const, label: 'Disarm' },
      feint: { dc: resolveCombatPerceptionDC(target,activeCombatant.id,stanceFeintDefense(target)).dc, stat: 'perception' as const, label: overextend?'Overextending Feint':maneuverSkill==='performance'?'Feint (Performance)':'Feint' },
    }[kind];

    const bravado=swashbucklerBravado(activeCombatant,kind);
    const skillStratagem=!assuranceSkill&&activeSkillStratagem(activeCombatant,target.id)&&['demoralize','feint'].includes(kind);
    const weaponItem= maneuverWeaponItemModifier(traitWeapon,kind);
    const fixed=assuranceSkill?resolveSkillAssurance(activeCombatant,maneuverSkill,skillMap.dc):undefined;
    const modifierWith=(bonus?:NumericModifier)=>resolveTargetedCombatSkillCheck(activeCombatant,maneuverSkill,target,kind,[
      ...recallSubjectCheckModifiers(activeCombatant,target.id),
      ...(weaponItem?[weaponItem]:[]),
      ...accompanist(combatants,activeCombatant,maneuverSkill),
      ...(intimidation?.modifiers??[]),
      {source:'multiple-attack-penalty',type:'untyped',value:mapPenalty},
      {source:'language',type:'circumstance',value:noSharedLanguage?-4:0},
      {source:'aid',type:'circumstance',value:aidCircBonus},
      {source:'stylish',type:'circumstance',value:bravado?stylishCombatantBonus(activeCombatant,stylishBonus):0},
      {source:'Outwit',type:'circumstance',value:outwitSkillBonus(activeCombatant,target.id,maneuverSkill)},
      ...(isAttackManeuver?monsterHunterCandidates(activeCombatant,'Monster Hunter',target.id,'maneuver'):[]),
      {source:'skill-stratagem',type:'circumstance',value:skillStratagem?1:0},
      {source:'disarm-grip',type:'circumstance',value:disarmBonus},
      {source:'guidance',type:'status',value:skillGuidanceBonus(activeCombatant.conditions)},
      ...(bonus?[bonus]:[]),
    ]).total;
    const plainMod=fixed?0:modifierWith();
    let effectiveMod=plainMod;
    if(!fixed)setCombatants(prev=>prev.map(c=>{if(c.id!==activeCombatant.id)return c;const conditions=consumeSkillGuidance(consumeCriticalCooperation({...c,conditions:consumeRecallSubjectCheck(c,target.id)},target.id,kind,maneuverSkill),untrainedIn(c,maneuverSkill));return {...c,conditions:isAttackManeuver?consumeMonsterHunterReward(conditions,'Monster Hunter',target.id,'maneuver'):conditions};}));
    // Hero Point: a failed maneuver can be rerolled before its outcome is applied.
    const maneuverActor = activeCombatant;
    const rolledDegreeOf=(n:number)=>{
      const raw=checkDegreeFor(maneuverActor,n,n+effectiveMod,skillMap.dc);
      const degree=temporaryMutagenRolledDegree(maneuverActor.conditions,maneuverSkill,kind,raw);
      const native=kind==='shove'&&raw==='success'?heritageAthleticsDegree(maneuverActor,kind,degree):degree;
      return ownedSkillDegree(maneuverActor,maneuverSkill,kind,raw,native,target);
    };
    if(fixed)finishManeuver(10);
    else runChecksWithHeroPoints([{
      pc: maneuverActor,
      luckContext:{kind:'skill',skill:maneuverSkill},
      label: `${skillMap.label} vs ${target.name}`,
      dc: skillMap.dc,
      nat: rollSkillDie(maneuverActor,rollD20),
      totalOf: (n) => n + effectiveMod,
      degreeOf: rolledDegreeOf,
      apply: (n) => finishManeuver(n),
      guided:{gain:bonus=>modifierWith(bonus)-plainMod,add:gain=>{effectiveMod+=gain;}},
    }]);
    function finishManeuver(nat: number) {
    if (!activeCombatant || !target || !skillMap) return;
    const total = fixed?.total??nat + effectiveMod;
    const rawDegree=evaluateDegreeOfSuccess(nat,total,skillMap.dc);
    const deg = fixed?.degree??rolledDegreeOf(nat);
    if(bravado||skillStratagem)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:bravado?panacheAfterBravado(c.conditions,deg,c.id):c.conditions,devisedRoll:skillStratagem?null:c.devisedRoll}:c));
    const statDeducedNote = fixed?'':recordEnemySaveOrPercDeduction(target, skillMap.stat, nat, total, rawDegree, skillMap.dc);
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
        const origin={sourceId:activeCombatant.id,applicationId:'legacy:maneuver:'+(++pilotSequence.current)};
        const grants=skillActionContributions(activeCombatant,{...intimidationContext,degree:deg}).grants.map(g=>({...g,expiresOnId:target.id}));
        const immune=explicitEffectTraitImmunities(target,['mental','emotion','fear']).length>0;
        if(immune){appliedLabel='IMMUNE';extraNote=' Target is immune to the effect.';}
        else {setCombatants(prev=>settleCombatConditionGrants(prev,target.id,[{name:'Frightened',value:val},...grants],origin).map(c=>c.id===activeCombatant.id?recordTerrifyingResistance(c,target,deg,strikeGeometry?.nowSeconds):c));if(grants.length)extraNote=' Terrified Retreat: Fleeing for 1 round.';}
      } else if (kind === 'trip') {
        appliedLabel = 'PRONE';
        const origin={sourceId:activeCombatant.id,applicationId:'legacy:maneuver:'+(++pilotSequence.current)};
        const outcome=tripOutcome(deg);
        setCombatants(prev=>settleCombatConditionGrants(prev,target.id,outcome.target,origin));
        if (outcome.damageDie) {
          const tripDmg = rollDie(outcome.damageDie);
          applyDamageToCombatant(target.id, tripDmg, 'bludgeoning', false, 'Trip');
          extraNote = ` Critical Trip dealt ${tripDmg} bludgeoning damage!`;
        }
      } else if(kind==='reposition'&&repositionPath){
        const dest=repositionResult(repositionPath,deg==='criticalSuccess');
        const forceCheck={total,natural:fixed?10:nat};
        const permission=forcedMovementPermission(combatants,target,forceCheck);
        if(permission.status==='manual'){setAdjNote('Reposition: '+permission.reason);setShowAdjudicate(true);extraNote=' GM adjudication: '+permission.reason;}
        else if(permission.status==='blocked')extraNote=' '+permission.reason;
        else if(dest){triggerUnitSlide([target.id],target.x,target.y,dest.x,dest.y,target.side);setCombatants(prev=>settleRepositionPath(prev,activeCombatant.id,target.id,maneuverReachFt,repositionPath!,deg==='criticalSuccess',encounter,tileMap,forceCheck));appliedLabel='REPOSITIONED '+dest.cost+'FT';extraNote=' Moved to ('+dest.x+', '+dest.y+').';}
      } else if (kind === 'shove') {
        const shove=executeBoardShove(ports,activeCombatant,target,deg,total,fixed?10:nat);
        extraNote=shove.extraNote;
        if(shove.appliedLabel)appliedLabel=shove.appliedLabel;
      } else if (kind === 'grapple') {
        appliedLabel=deg==='criticalSuccess'?'RESTRAINED':'GRABBED';
        setCombatants(prev=>settleOrdinaryGrapple(prev,activeCombatant.id,target.id,deg,maneuverReachFt,!traitWeapon));
        const crushDamage=classFeatCrushingGrabDamage(activeCombatant,deg,crush);
        if(crushDamage){applyDamageToCombatant(target.id,crushDamage,'bludgeoning',false,'Crushing Grab',{attackerId:activeCombatant.id,nonlethal:crush==='nonlethal'});extraNote=' Crushing Grab: '+crushDamage+' '+(crush==='nonlethal'?'nonlethal ':'')+'bludgeoning damage.';}
      } else if (kind === 'disarm') {
        appliedLabel = deg === 'criticalSuccess' ? 'WEAPON DROPPED' : 'DISARMED (-2)';
        setCombatants((prev) =>
          prev.map((c) => {
            if (c.id !== target.id) return c;
            if(deg==='success'&&c.conditions.some(elbowGripCondition))return c;
            const withoutOld = removeCondition(c.conditions, 'Disarmed');
            return applyCombatConditionGrants({...c,conditions:withoutOld},[deg==='criticalSuccess'?{name:'Disarmed',value:2}:{name:'Disarmed',value:1,durationRounds:1,expiresOnId:target.id,expiresAt:'start'}]);
          })
        );
        extraNote =
          deg === 'criticalSuccess'
            ? ' The weapon falls to the ground (it must be picked up with an Interact before it can Strike again).'
            : ' Weakened grip: -2 circumstance to attacks with that weapon until the start of its turn (and +2 to further Disarms).'
      } else if (kind === 'feint') {
        if(overextend){
          appliedLabel='OVEREXTENDED';
          setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?recordOverextendingFeint(c,target.id,deg):c));
          extraNote=deg==='criticalSuccess'?' -2 circumstance to all attacks against you until the end of the target’s next turn.':' -2 circumstance to the target’s next attack against you before the end of its next turn.';
        }else{
        appliedLabel = 'OFF-GUARD';
        // Scoundrel uses the same owner/target duration engine as other
        // scoped class effects, rather than a global Off-Guard condition.
        if(recordScoundrelFeint(activeCombatant,target.id,deg)!==activeCombatant){
          setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?recordScoundrelFeint(c,target.id,deg):c.id===target.id?applyDistractingFeint(activeCombatant,c,deg):c));
          extraNote=deg==='criticalSuccess'?' Off-guard against all melee attacks until the end of your next turn.':' Off-guard against your melee attacks until the end of your next turn.';
        } else {
          setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?recordBasicFeint(c,target.id,deg):c));
          extraNote=deg==='criticalSuccess'?' Off-guard against your melee attacks until the end of your next turn.':' Off-guard against your next melee attack against this target this turn.';
        }
        }
      }
      if(isAttackManeuver){
        const bully=brutalBullyDamage(activeCombatant,deg);
        if(bully){applyDamageToCombatant(target.id,bully,'bludgeoning',false,'Brutal Bully',{attackerId:activeCombatant.id});extraNote+=' Brutal Bully: '+bully+' bludgeoning damage.';}
        if(kind==='shove')setCombatants(prev=>markShove(prev,activeCombatant.id,target.id));
      }
      if (appliedLabel) spawnFloat(target.x, target.y, appliedLabel, 'condition');
    } else if (deg === 'criticalFailure') {
      // PF2e Remastered RAW Critical Failure penalties!
      if(kind==='reposition'){
        const choice=repositionOptions(target,activeCombatant,meleeReachFt(target),5,combatants,encounter,tileMap)[0];
        if(choice&&forcedMovementPermission(combatants,activeCombatant).status==='allowed'){triggerUnitSlide([activeCombatant.id],activeCombatant.x,activeCombatant.y,choice.x,choice.y,activeCombatant.side);setCombatants(prev=>settleRepositionPath(prev,target.id,activeCombatant.id,meleeReachFt(target),choice,false,encounter,tileMap));extraNote=' Target repositions you 5 ft.';}
        else if(choice){setAdjNote('Counter-reposition requires a force check or adjudication.');setShowAdjudicate(true);extraNote=' Counter-reposition requires adjudication.';}
        else extraNote=' Target has no legal counter-reposition.';
      } else if (kind === 'trip' || kind === 'shove') {
        setCombatants(prev=>markToppled(prev,settleCombatConditionGrants(prev,activeCombatant.id,kind==='trip'?tripOutcome(deg).self:[{name:'Prone'}]),activeCombatant.id,skillMap.dc));
        spawnFloat(activeCombatant.x, activeCombatant.y, 'FELL PRONE!', 'miss');
        extraNote = ` Critical Failure: ${activeCombatant.name} loses balance and falls Prone!`;
      } else if (kind === 'grapple') {
        setCombatants(prev=>markToppled(prev,settleOrdinaryGrapple(prev,activeCombatant.id,target.id,deg,maneuverReachFt,!traitWeapon),activeCombatant.id,skillMap.dc));
        spawnFloat(activeCombatant.x,activeCombatant.y,'FELL PRONE!','miss');
        extraNote=' Critical Failure: target counters by knocking you prone; your previous hold ends.';
      } else if (kind === 'disarm') {
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === activeCombatant.id
              ? applyCombatConditionGrants(c,[{name:'Off-Guard',durationRounds:1,expiresAt:'start'}])
              : c
          )
        );
        spawnFloat(activeCombatant.x, activeCombatant.y, 'OFF-GUARD!', 'miss');
        extraNote = ` Critical Failure: ${activeCombatant.name} overextends and is off-guard until the start of their next turn!`;
      } else if (kind === 'feint') {
        setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?recordBasicFeint(c,target.id,deg):c));
        spawnFloat(activeCombatant.x, activeCombatant.y, 'OFF-GUARD!', 'miss');
        extraNote = ` Critical Failure: ${activeCombatant.name} is off-guard against ${target.name}'s melee attacks until the end of their next turn!`;
      } else {
        spawnFloat(target.x, target.y, 'RESISTED', 'miss');
      }
    } else {
      if(kind==='grapple')setCombatants(prev=>settleOrdinaryGrapple(prev,activeCombatant.id,target.id,deg,maneuverReachFt,!traitWeapon));
      spawnFloat(target.x, target.y, 'RESISTED', 'miss');
    }

    if(kind==='feint'&&(!overextend||!succeeded)&&scoundrelCanStepAfterFeint(activeCombatant)&&turnOwner?.id===activeCombatant.id&&scoundrelStepOptions(storedCombatants,activeCombatant.id,boardStrikeGeometry()).length){
      setMoveMode('none');
      setScoundrelStepDraft({actorId:activeCombatant.id,round,x:activeCombatant.x,y:activeCombatant.y});
    }
    const modNotes: string[] = [];
    if (mapPenalty !== 0) modNotes.push(`MAP ${mapPenalty}`);
    if (traitWeapon) modNotes.push(traitWeapon.name);
    if (aidCircBonus !== 0) modNotes.push(`${aidCircBonus > 0 ? '+' : ''}${aidCircBonus} Aid (${aidRes.aiderName})`);
    if (noSharedLanguage) modNotes.push('-4 no shared language');
    const modDetail = modNotes.length > 0 ? `, ${modNotes.join(', ')}` : '';
    const rollDetail=fixed?`Assurance ${total}`:`Rolled ${total} (d20=${nat} ${formatMod(effectiveMod)}${modDetail})`;

    showResultBanner({
      actorName: activeCombatant.name,
      actionName: skillMap.label,
      headline: succeeded ? `${skillMap.label} Succeeded on ${target.name}` : `${skillMap.label} ${deg === 'criticalFailure' ? 'Critically Failed!' : 'Failed'}`,
      highlightValue: appliedLabel || `Roll ${total}`,
      detail: `${rollDetail} → ${degreeLabel(deg)}.${extraNote}${statDeducedNote}`,
      tone: succeeded ? 'debuff' : 'miss',
      degree: deg,
    });
    pushLog({
      actorName: activeCombatant.name,
      side: 'pc',
      action: skillMap.label,
      detail: `${rollDetail} → ${degreeLabel(deg)} on ${target.name}.${extraNote}${statDeducedNote}`,
      degree: deg,
    });
    }
}
