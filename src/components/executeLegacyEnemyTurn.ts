import {burningTorchGoblin} from '../lib/ancestryCombatPassives';
import {CAST_WAITS,beginCastRequest} from '../lib/rules/integration/beginCast';
import type {Combatant} from '../types/pf2e';
import {counterspellOptions,counterspellSummary,settleCounterspell} from '../lib/rules/integration/counterspell';
import {applyRingBell,bellRingers,ringBellChange,ringBellResult} from '../lib/rules/integration/implementAdept';
import {isMagic} from '../lib/rules/integration/livingNexus';
import {markMagic,markToppled} from '../lib/rules/integration/conditionResponses';
import {spellRetaliationReady} from '../lib/rules/integration/magusFollowups';
import {lockBefore} from '../lib/rules/spellcasting/forbiddenThought';
import {areaCatches} from '../lib/rules/combat/areaGeometry';
import {ENEMY_PACE_SCALE,isEnemyPace,readMapPreference} from '../lib/battleMapPreferences';
import {looseItemGeometry} from '../lib/rules/integration/basicCombatActions';
import {chooseInnateAuraAction} from '../lib/rules/integration/reviewedInnateAuraAI';
import {executeReviewedPaidAuraCast} from '../lib/rules/integration/reviewedAuraCast';
import {executeReviewedAuraLifecycle} from '../lib/rules/integration/reviewedAuraTransactions';
import {nativeSaveAbilityIndices} from '../lib/rules/integration/publishedMonsterSaveAbilities';
import {immediateNativeFollowupHit} from '../lib/rules/integration/basicCombatActions';
import {cavalryMount} from '../lib/rules/combat/enemyCavalry';
import {conditionInteractChoices,conditionInteractRequest} from '../lib/rules/integration/conditionInteractRecovery';
import {auraSaveModifiers} from '../lib/rules/integration/commanderBannerAura';
import {nativeEnemyDecisionRequest} from '../lib/rules/integration/enemyDecisionRequest';
import {enemyPickupGeometry} from '../lib/rules/integration/enemyPhysicalPickup';
import {canNativeEnemyRetch} from '../lib/rules/integration/enemyRetch';
import {nativeEnemyEscapeChoice} from '../lib/rules/integration/enemyEscape';
import {enemyRegripWeapon} from '../lib/rules/integration/enemyEquipmentRecovery';
import {settleCombatConditionGrants,applyCombatConditionGrants} from '../lib/rules/integration/combatConditionGrants';
import {reconcileReachBoundConditions} from '../lib/rules/combat/conditionState';
import {heldImplementBonus} from '../lib/rules/integration/thaumaturge';
import {escapeChoices,settleEscapeState} from '../lib/rules/integration/conditionRecoveryActions';
import { meleeReachFt } from '../lib/rules/combat/sizeEffects';
import { type HeroCheckTask } from '../lib/rules/integration/boardCheckActions';
import { applyLegacyMovementPlacement, settleRadialForcedMovement } from '../lib/rules/combat/legacyBoardMovement';
import { buildAreaWaveCells, cellsForCombatant, countFormulaDice, countSpellDice, effectiveVfxDiceCount, footprintCenter as vfxFootprintCenter, resolveMainDamageType } from '../lib/rules/combat/attackVfx';
import { recordSuperstitionWitness } from '../lib/playerRules';
import {monsterHunterCandidates,consumeMonsterHunterReward} from '../lib/rules/integration/monsterHunter';
import { pairedActivityIssues } from '../lib/rules/integration/pairedActivities';


import {pharyngealJawsBonus} from '../lib/rules/integration/monsterGrab';
import {chooseFreeStrikeFollowup,freeStrikeFollowupRequest} from '../lib/rules/integration/freeStrikeFollowup';
import {reviewedWolfJaws} from '../lib/rules/integration/packAnimals';



import { enemyAbilityIssue, spendEnemyAbility, enemyMendingTargets } from '../lib/rules/combat/enemyAbilityLimits';
import { followupAbility } from '../lib/monsterRules';
import { planCombatActionDebit, applyCombatActionDebit } from '../lib/rules/integration/combatActionDebit';
import {consumeOverextendingFeint} from '../lib/rules/integration/feintAttackEffects';
import {
  DegreeOfSuccess,
} from '../types/pf2e';
import {
  resolveRolledEffectSave,
  getAreaCoverBonus,
  getEffectiveSkill,
  resolveCombatSkillCheck,
  computeReachableCells,
  decideEnemyAction,
  getBurstCells,
  getConeCells,
  getEffectiveAC,
  resolveAthleticsDefenseDC,
  getEmanationCells,
  getLineCells,
  getPf2eDistanceFt3D,
  getTargetVisibilityState,
  getTileElevationFt,
  hasCondition,
  removeCondition,
  tileKey,
  creatureDistanceFt, withinCreatureReach, checkCreatureLine,
} from '../lib/combatEngine';
import {
  updateCombatantsWithEnemyIntel,
} from '../lib/enemyIntel';
import {
  computeMAP,
  degreeLabel,
  evaluateDegreeOfSuccess,
  rollD20,
  rollDie,
  rollFormula,
} from '../lib/pf2eRules';
import { playSfx } from '../lib/sfx';
import type { DamagePacket } from '../types/pf2e';
import { basicDamage, rollSpellDamagePackets,scaleSpellAttackPackets } from '../lib/spellEffects';
import { effectiveSpellRank,resolveSpellAttackRoll,resolveSpellSave,resolveSpellDC,applySpellIncapacitation } from '../lib/rules/integration/spellChecks';
import {validateSpellSaveOutcomes,resolveSpellSaveOutcome,settleSpellOutcomeConditions} from '../lib/rules/integration/spellSaveOutcomes';
import {validateSpellImmunity,isImmuneToSpell,applySpellSaveImmunity} from '../lib/rules/integration/spellImmunity';
import {spellActionTraits,rollSpellDisruption,spellEffectImmunity,spellCastingIssue} from '../lib/rules/integration/spellDisruption';
import { betterCounterResult, type CounterPerformanceResult } from '../lib/rules/integration/bardReactions';
import {explicitConditionImmunity} from '../lib/rules/integration/creatureImmunity';
import {planMonsterSpellTargets} from '../lib/rules/integration/monsterSpellTargeting';
import {
  vfxColorForDamageType,
} from './CombatVfxLayer';
import { enemyAIProfile } from '../lib/rules/combat/enemyCognition';
import { refreshEnemyCommandState } from '../lib/rules/combat/enemyBattleMemory';
import { selectEnemyCombatBark, selectLeaderDownBark } from '../lib/rules/combat/enemyCombatBarks';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

type Ports = Pick<TacticalBoardViewContext,"reviewedAuras"|"setReviewedAuras"|"setCombatantSnapshot"|"combatantSnapshot"|"encounter"|"restored"|"storedCombatants"|"tileMap"|"setCombatants"|"pilotSequence"|"pilotBusyRef"|"resolverPending"|"combatants"|"round"|"moveMode"|"lightSources"|"darknessZones"|"focusActionAndReturn"|"enemyStepDelayRef"|"pendingReaction"|"setPendingReaction"|"pendingHeroReroll"|"setShowAdjudicate"|"setAdjNote"|"battleOutcome"|"checkpointBlocked"|"activeCombatant"|"pushLog"|"canStand"|"stand"|"boardStrikeGeometry"|"dispatchBoardTransaction"|"dispatchGroundMove"|"spawnFloat"|"spawnVfx"|"spawnSaveOverlay"|"spawnImmunityOverlay"|"showResultBanner"|"triggerUnitSlide"|"applyDamageToCombatant"|"healCombatant"|"spendActions"|"triggerReactiveStrikes"|"runCounterSaveBatch"|"executeStrike"|"retch"|"handleEndTurn"|"enemyBattleMemoryRef"|"setEnemyBattleMemory"|"emitEnemyBark">&{tryNativeMonsterAbility:()=>boolean};
export function executeLegacyEnemyTurn(ports:Ports): void|(()=>void) {
  const { combatantSnapshot, encounter, restored, storedCombatants, tileMap, setCombatants, pilotSequence, pilotBusyRef, resolverPending, combatants, round, moveMode, lightSources, darknessZones, focusActionAndReturn, enemyStepDelayRef, pendingReaction, setPendingReaction, pendingHeroReroll, setShowAdjudicate, setAdjNote, battleOutcome, checkpointBlocked, activeCombatant, pushLog, canStand, stand, boardStrikeGeometry, dispatchBoardTransaction, dispatchGroundMove, spawnFloat, spawnVfx, spawnSaveOverlay, spawnImmunityOverlay, showResultBanner, triggerUnitSlide, applyDamageToCombatant, healCombatant, spendActions, triggerReactiveStrikes, runCounterSaveBatch, executeStrike, retch, handleEndTurn, enemyBattleMemoryRef, setEnemyBattleMemory, emitEnemyBark } = ports;
    if (checkpointBlocked || battleOutcome !== 'active' || pendingReaction || pendingHeroReroll || resolverPending || pilotBusyRef.current) return;
    if (!activeCombatant || activeCombatant.side !== 'enemy' || activeCombatant.defeated) return;

    const delayMs = enemyStepDelayRef.current*ENEMY_PACE_SCALE[readMapPreference('enemyPace','normal',isEnemyPace)];
    enemyStepDelayRef.current = 620;

    const timer = setTimeout(() => {
    const freeGeometry=boardStrikeGeometry();
    const freeFollowup=freeGeometry.strike&&chooseFreeStrikeFollowup(activeCombatant,combatants,freeGeometry.strike);
    if(freeFollowup){
      if(!dispatchBoardTransaction(freeStrikeFollowupRequest('board:'+freeFollowup.type+':'+(++pilotSequence.current),activeCombatant.id,freeFollowup),freeGeometry))handleEndTurn();return;
    }
    if(canNativeEnemyRetch(activeCombatant,freeGeometry.strike,combatants)){
      const request=nativeEnemyDecisionRequest('board:retch:'+(++pilotSequence.current),activeCombatant,{type:'retch'});
      if(!request||!dispatchBoardTransaction(request,freeGeometry))handleEndTurn();return;
    }
    if(activeCombatant.conditions.some(c=>c.name==='Sickened'&&c.spellDC)&&retch(activeCombatant))return;
    const wipe=conditionInteractChoices(activeCombatant).find(c=>c.name==='Lodged Projectile'&&c.lodgedProjectile!.remainingInteracts<=activeCombatant.actionsRemaining)??conditionInteractChoices(activeCombatant).find(c=>c.name==='Blinded')??conditionInteractChoices(activeCombatant).find(c=>c.name!=='Lodged Projectile'&&c.name!=='Immobilized'&&(c.durationRounds===undefined||c.durationRounds>1));
    if(wipe&&dispatchBoardTransaction(conditionInteractRequest('board:enemy-wipe:'+(++pilotSequence.current),activeCombatant.id,wipe.applicationId!),freeGeometry))return;
    if(ports.reviewedAuras&&!freeGeometry.strike?.regeneration){
      const value={snapshot:combatantSnapshot,authority:ports.reviewedAuras};
      try{
        const choice=chooseInnateAuraAction(activeCombatant,value,freeGeometry);
        if(choice){
          const id='board:enemy-aura:'+(pilotSequence.current+1),random={next:Math.random};
          const result=choice.kind==='cast'?executeReviewedPaidAuraCast(value,combatantSnapshot.revision,id,choice.selection,choice.review,freeGeometry,random,choice.counteractGroupId):executeReviewedAuraLifecycle(value,combatantSnapshot.revision,id,activeCombatant.id,choice.groupId,'sustain',freeGeometry,random);
          if(result.status==='rejected'&&'reason' in result&&result.reason===CAST_WAITS&&dispatchBoardTransaction(beginCastRequest('board:enemy-cast-start:'+(++pilotSequence.current),activeCombatant.id),freeGeometry))return;
          if(result.status==='completed'||result.status==='disrupted'){
            ++pilotSequence.current;
            ports.setReviewedAuras(result.value.authority);
            ports.setCombatantSnapshot(result.value.snapshot);
            const label=choice.kind==='cast'?choice.review.spell.name:(value.authority.applications.find(a=>a.application.groupId===choice.groupId)?.application.definition.occurrence.source.name??'aura');
            pushLog({actorName:activeCombatant.name,side:'enemy',action:choice.kind==='cast'?'Cast '+label:'Sustain '+label,detail:result.status==='disrupted'?'Casting disrupted.':choice.kind==='cast'&&choice.counteractGroupId?(result.value.authority.groups.some(g=>g.id===choice.counteractGroupId)?'Counteract failed.':'Opposing aura counteracted.'):'Aura updated; eligible enemies resolve their saves.'});
            return;
          }
        }
      }catch{/* Invalid authority cannot activate a reviewed aura. Ordinary AI may still act. */}
    }
    if(ports.tryNativeMonsterAbility())return;
    const baseEnemyGeometry=boardStrikeGeometry();
    const enemyGeometry=enemyPickupGeometry(combatantSnapshot,activeCombatant,baseEnemyGeometry.encounter.unattendedItems?.length?looseItemGeometry(combatantSnapshot,baseEnemyGeometry):baseEnemyGeometry);
    const refreshedMemory = refreshEnemyCommandState(enemyBattleMemoryRef.current, combatants, round);
    if (refreshedMemory !== enemyBattleMemoryRef.current) {
      enemyBattleMemoryRef.current = refreshedMemory;
      setEnemyBattleMemory(refreshedMemory);
    }
    const decision = decideEnemyAction(activeCombatant, combatants, enemyGeometry.encounter, tileMap,round,lightSources,darknessZones,{...enemyGeometry,nativeSaveAbilityIndices:enemyGeometry.strike?nativeSaveAbilityIndices(activeCombatant,enemyGeometry.strike):[],strike:enemyGeometry.strike&&{...enemyGeometry.strike,immediateFollowupHit:immediateNativeFollowupHit(combatantSnapshot)}},Math.random,enemyBattleMemoryRef.current);
    const activeProfile = enemyAIProfile(activeCombatant, encounter.enemyDifficulty);
    const leaderDownBark = selectLeaderDownBark({
      speaker: activeCombatant,
      profile: activeProfile,
      combatants,
      tileMap,
      memory: enemyBattleMemoryRef.current,
      round,
    });
    if (leaderDownBark) {
      enemyBattleMemoryRef.current = leaderDownBark.updatedMemory;
      setEnemyBattleMemory(leaderDownBark.updatedMemory);
      emitEnemyBark(leaderDownBark.bubble);
      pushLog(leaderDownBark.logEntry);
    } else if (decision.type !== 'end' && decision.tacticalInsight) {
      const bark = selectEnemyCombatBark({
        speaker: activeCombatant,
        profile: activeProfile,
        insight: decision.tacticalInsight,
        combatants,
        tileMap,
        memory: enemyBattleMemoryRef.current,
        round,
      });
      if (bark) {
        enemyBattleMemoryRef.current = bark.updatedMemory;
        setEnemyBattleMemory(bark.updatedMemory);
        emitEnemyBark(bark.bubble);
        pushLog(bark.logEntry);
      }
    }
    const dispatchDecision=(label:string,geometry=boardStrikeGeometry())=>{
      const request=nativeEnemyDecisionRequest('board:'+label+':'+(++pilotSequence.current),activeCombatant,decision);
      return !!request&&dispatchBoardTransaction(request,geometry);
    };
    const strict=!!boardStrikeGeometry().strike?.regeneration?.grants.length;
     if(decision.type==='ladder'||decision.type==='strike-wall'||decision.type==='object-strike-series'||decision.type==='burrow'||decision.type==='terrain-consumable'||decision.type==='change-creature-form'||decision.type==='innate-self-size'||decision.type==='authored-charge'||decision.type==='trail-stride'||decision.type==='engulf'||decision.type==='rush'||decision.type==='landing'||decision.type==='dust-form'||decision.type==='creature-cloud'||decision.type==='hide'||decision.type==='scamper'||decision.type==='radial-followup'||decision.type==='strike-series'||decision.type==='focused-strike'||decision.type==='held-strike'||decision.type==='long-strike'||decision.type==='diversion-sneak'||decision.type==='jet'||decision.type==='steal-shadow'||decision.type==='wriggling-rush'){if(!dispatchDecision(decision.type))handleEndTurn();return;}
    if(strict&&!['end','stand','move','fly','strike','parry','raise-shield','third-action','heft-crate','moray-jaws','wolf-worry','blood-drain','blood-nourishment','swallow-whole','monster-grab','improved-grab','improved-knockdown','improved-push','followup','feed','swig','pike','go-dark','clockwork-defense','poison-tooth','swim-together','animal-shield','drench','pack-seek','astral-pounce','astral-blink','innate-teleport','draw-bottle','reload','command','stow','draw','retch','escape','regrip','pickup'].includes(decision.type)){handleEndTurn();return;}
    if(decision.type==='retch'||decision.type==='pickup'){if(!dispatchDecision(decision.type))handleEndTurn();return;}
    if (decision.type === 'end') {
      handleEndTurn();
      return;
    }
    if(decision.type==='stand'){
      if(!canStand||!stand())handleEndTurn();
      return;
    }
    if(decision.type==='parry'){if(!dispatchDecision('parry'))handleEndTurn();return;}
    if(decision.type==='raise-shield'){if(!dispatchDecision('raise-shield'))handleEndTurn();return;}
    if(decision.type==='third-action'){if(!dispatchDecision(decision.thirdAction?.kind??'third-action'))handleEndTurn();return;}
    if(decision.type==='regrip'){
      if(enemyRegripWeapon(activeCombatant)){if(!dispatchDecision('regrip'))handleEndTurn();return;}
      if(strict){handleEndTurn();return;}
      spendActions(activeCombatant.id,1);
      if(hasCondition(activeCombatant,'Grabbed')){
        const flat=rollD20();
        if(flat<5){pushLog({actorName:activeCombatant.name,side:'enemy',action:'Interact (Pick Up)',detail:`Grabbed: flat check ${flat} vs DC 5 failed.`});return;}
      }
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:removeCondition(c.conditions,'Disarmed')}:c));
      playSfx('click');spawnFloat(activeCombatant.x,activeCombatant.y,'PICKS UP WEAPON','info');
      pushLog({actorName:activeCombatant.name,side:'enemy',action:'Interact (Pick Up)',detail:'Spent 1◆ to pick its dropped weapon back up from its space.'});return;
    }
    if(decision.type==='escape'){
      const hold=conditionInteractChoices(activeCombatant).find(c=>c.name==='Immobilized');
      if(hold&&dispatchBoardTransaction(conditionInteractRequest('board:enemy-free:'+(++pilotSequence.current),activeCombatant.id,hold.applicationId!),freeGeometry))return;
      if(nativeEnemyEscapeChoice(combatants,activeCombatant.id)){if(!dispatchDecision('escape'))handleEndTurn();return;}
      if(strict){handleEndTurn();return;}
      const choice=escapeChoices(activeCombatant,combatants,source=>10+resolveCombatSkillCheck(source,'athletics',[]).total+pharyngealJawsBonus(source,activeCombatant))[0];
      if(!choice){pushLog({actorName:activeCombatant.name,side:'enemy',action:'Escape',detail:'No source-backed Escape DC; adjudication required.'});handleEndTurn();return;}
      const escapeDc=choice.dc,mapPen=computeMAP(activeCombatant.attacksThisTurn,[]);
      const bestMod=Math.max(resolveCombatSkillCheck(activeCombatant,'athletics',[],'escape').total,resolveCombatSkillCheck(activeCombatant,'acrobatics',[],'escape').total)+mapPen;
      spendActions(activeCombatant.id,1,1);
      const nat=rollD20(),total=nat+bestMod,deg=evaluateDegreeOfSuccess(nat,total,escapeDc),freed=deg==='success'||deg==='criticalSuccess';
      playSfx(freed?'hit':'miss');
      setCombatants(prev=>reconcileReachBoundConditions(settleEscapeState(prev,activeCombatant.id,choice.condition,deg,{encounter,tileMap})));
      spawnFloat(activeCombatant.x,activeCombatant.y,freed?'ESCAPED':'STILL HELD',freed?'condition':'miss');
      pushLog({actorName:activeCombatant.name,side:'enemy',action:'Escape (1◆)',detail:`Rolled ${total} vs Athletics DC ${escapeDc} → ${degreeLabel(deg)}.`,degree:deg});return;
    }
    if((decision.type==='stow'||decision.type==='draw')&&(decision.weapon||decision.shield||decision.carriedItemId)){
      if(!dispatchDecision('equipment'))handleEndTurn();return;
    }
    if (decision.type === 'reload' && decision.weapon) {
      if([1,2].includes(decision.weapon.reload)){
        if(!dispatchDecision('reload'))handleEndTurn();return;
      }
      if(strict){handleEndTurn();return;}
      const reloadCost=Math.max(1,decision.weapon.reload);
      spendActions(activeCombatant.id,reloadCost);
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,weapons:c.weapons.map(w=>w.id===decision.weapon!.id?{...w,loaded:true}:w)}:c));
      playSfx('click');spawnFloat(activeCombatant.x,activeCombatant.y,'RELOAD','info');
      pushLog({actorName:activeCombatant.name,side:'enemy',action:`Reload (${reloadCost}◆)`,detail:`Reloaded ${decision.weapon.name}.`});return;
    }
    if(decision.type==='fly'&&decision.destX!==undefined&&decision.destY!==undefined){
      if(!dispatchGroundMove(activeCombatant,'fly',decision.destX,decision.destY))handleEndTurn();
      return;
    }
    if (decision.type === 'move' && decision.destX !== undefined && decision.destY !== undefined) {
      if(dispatchGroundMove(cavalryMount(activeCombatant,combatants)??activeCombatant,decision.moveMode??'stride',decision.destX,decision.destY))return;
      if(decision.moveMode==='swim'||decision.moveMode==='sneak'||decision.moveMode==='climb'){handleEndTurn();return;}
      const route=computeReachableCells(activeCombatant,encounter,tileMap,combatants,decision.moveMode??'stride').get(tileKey(decision.destX,decision.destY));
      if(!route){handleEndTurn();return;}
      const nz = getTileElevationFt(decision.destX, decision.destY, tileMap);
      const movedDistFt = getPf2eDistanceFt3D(
        activeCombatant.x,
        activeCombatant.y,
        activeCombatant.zFt,
        decision.destX,
        decision.destY,
        nz
      );
      const slideMs = triggerUnitSlide(
        [activeCombatant.id],
        activeCombatant.x,
        activeCombatant.y,
        decision.destX,
        decision.destY,
        'enemy'
      );
      enemyStepDelayRef.current = slideMs + 260;
      spendActions(activeCombatant.id, 1);
      if (decision.moveMode !== 'step') {
        triggerReactiveStrikes(activeCombatant, activeCombatant, 'movement','departure');
      }
      setCombatants((prev) => {
        const moved = applyLegacyMovementPlacement(prev,activeCombatant,decision.destX!,decision.destY!,nz,route.path);
        if (movedDistFt <= 0) return moved;
        return updateCombatantsWithEnemyIntel(moved, activeCombatant.id, (intel) => ({
          ...intel,
          observedSpeedFt: Math.max(intel.observedSpeedFt ?? 0, movedDistFt),
        }));
      });
      playSfx('move');
      pushLog({
        actorName: activeCombatant.name,
        side: 'enemy',
        action: decision.moveMode==='step'?'Step':decision.moveMode==='crawl'?'Crawl':'Stride',
        detail: `Moved ${movedDistFt} ft to (${decision.destX}, ${decision.destY}) at ${nz >= 0 ? `+${nz}` : nz} ft.`,
      });
      return;
    }
    if(decision.type==='blood-nourishment'&&decision.targetId){
      if(!dispatchDecision('blood-nourishment'))handleEndTurn();return;
    }
    if(decision.type==='blood-drain'&&decision.targetId){
      if(!dispatchDecision('blood-drain'))handleEndTurn();return;
    }
    if(decision.type==='moray-jaws'&&decision.targetId){
      if(!dispatchDecision('moray-jaws'))handleEndTurn();return;
    }
    if(decision.type==='wolf-worry'&&decision.targetId){
      if(!dispatchDecision('wolf-worry'))handleEndTurn();return;
    }
    if((decision.type==='improved-grab'||decision.type==='improved-knockdown'||decision.type==='improved-push')&&decision.targetId){
      if(!dispatchDecision(decision.type))handleEndTurn();return;
    }
    if(decision.type==='swallow-whole'&&decision.targetId){if(!dispatchDecision('swallow-whole'))handleEndTurn();return;}
    if(decision.type==='monster-grab'&&decision.targetId){
      if(!dispatchDecision('monster-grab'))handleEndTurn();return;
    }
    if(decision.type==='followup'&&decision.targetId&&decision.followup){
      const target=combatants.find(c=>c.id===decision.targetId);
      if(target){
        const kind=decision.followup;
        const weapon=activeCombatant.weapons.find(w=>w.id===activeCombatant.lastStrikeHit?.weaponId);
        if(!weapon||followupAbility(activeCombatant,target,weapon)!==kind||!withinCreatureReach(activeCombatant,target,meleeReachFt(activeCombatant,weapon))||checkCreatureLine(activeCombatant,target,tileMap,meleeReachFt(activeCombatant,weapon),true).blocked){handleEndTurn();return;}
        if(kind==='knockdown'&&reviewedWolfJaws(activeCombatant,weapon)){
          if(!dispatchDecision('wolf-knockdown'))handleEndTurn();return;
        }
        if(strict){handleEndTurn();return;}
        const nat=rollD20();const total=nat+getEffectiveSkill(activeCombatant,'athletics');
        const dc=resolveAthleticsDefenseDC(target,kind==='grab'?'fortitude':'reflex');
        const deg=evaluateDegreeOfSuccess(nat,total,dc);
        spendActions(activeCombatant.id,1); // No MAP.
        setCombatants(prev=>markToppled(prev,prev.map(c=>{
          if(c.id===activeCombatant.id)return {...(kind==='knockdown'&&deg==='criticalFailure'?applyCombatConditionGrants(c,[{name:'Prone'}]):c),lastStrikeHit:undefined};
          if(c.id!==target.id||!['success','criticalSuccess'].includes(deg))return c;
          return applyCombatConditionGrants(c,[kind==='grab'?{name:deg==='criticalSuccess'?'Restrained':'Grabbed',sourceId:activeCombatant.id,holdingReachFt:meleeReachFt(activeCombatant,weapon),durationRounds:2,expiresOnId:activeCombatant.id,expiresAt:'end'}:{name:'Prone'}]);
        }),target.id,10+getEffectiveSkill(activeCombatant,'athletics')));
        if((deg==='success'||deg==='criticalSuccess')&&burningTorchGoblin(target))applyDamageToCombatant(activeCombatant.id,rollDie(6),'fire',false,'Torch Goblin',{attackerId:target.id});
        if(kind==='knockdown'&&deg==='criticalSuccess')applyDamageToCombatant(target.id,rollDie(6),'bludgeoning',false,'Knockdown');
        pushLog({actorName:activeCombatant.name,side:'enemy',action:kind==='grab'?'Grab':'Knockdown',detail:'Athletics '+total+' vs DC '+dc+' — '+degreeLabel(deg),degree:deg});
        enemyStepDelayRef.current=900;return;
      }
    }
    if(decision.type==='go-dark'){
      if(!dispatchDecision('go-dark'))handleEndTurn();return;
    }
    if(decision.type==='feed'){
      if(!dispatchDecision('feed'))handleEndTurn();return;
    }
    if(decision.type==='drench'){if(!dispatchDecision('drench'))handleEndTurn();return;}
    if(decision.type==='animal-shield'){if(!dispatchDecision('animal-shield'))handleEndTurn();return;}
    if(decision.type==='swim-together'){if(!dispatchDecision('swim-together'))handleEndTurn();return;}
    if(decision.type==='poison-tooth'){if(!dispatchDecision('poison-tooth'))handleEndTurn();return;}
    if(decision.type==='clockwork-defense'){
       if(!dispatchDecision('clockwork-defense'))handleEndTurn();return;
     }
     if(decision.type==='pack-seek'){
      if(!dispatchDecision('pack-seek'))handleEndTurn();return;
    }
    if(decision.type==='astral-pounce'&&decision.pounce){
      if(!dispatchDecision('astral-pounce'))handleEndTurn();return;
    }
    if((decision.type==='astral-blink'||decision.type==='innate-teleport')&&decision.destX!==undefined&&decision.destY!==undefined){
      if(!dispatchDecision(decision.type))handleEndTurn();return;
    }
    if(decision.type==='heft-crate'&&decision.crateThrow){
      if(!dispatchDecision('heft-crate'))handleEndTurn();return;
    }
    if(decision.type==='draw-bottle'){
      if(!dispatchDecision('draw-bottle'))handleEndTurn();return;
    }
    if(decision.type==='swig'){
      if(!dispatchDecision('swig'))handleEndTurn();return;
    }
    if(decision.type==='command'&&decision.targetId&&decision.commandMode){
      const geometry=boardStrikeGeometry();
      if(!dispatchDecision('command',geometry))handleEndTurn();return;
    }
    if(decision.type==='pike'&&decision.targetId&&decision.weapon){
      const geometry=boardStrikeGeometry();
      const target=combatants.find(c=>c.id===decision.targetId);
      const weapons=[decision.weapon.id,...(decision.followupWeaponId?[decision.followupWeaponId]:[])];
      if(geometry.strike&&!pairedActivityIssues(storedCombatants,'pike-and-strike',activeCombatant.id,decision.targetId,weapons,geometry.strike).length){
        if(!dispatchDecision('pike',geometry))handleEndTurn();return;
      }
      if(strict){handleEndTurn();return;}
      if(target)executeStrike(activeCombatant,target,decision.weapon);
      return;
    }
    if (decision.type === 'strike' && decision.targetId && decision.weapon) {
      const target = combatants.find((c) => c.id === decision.targetId);
      if (target) {
        enemyStepDelayRef.current = 880;
        if(decision.groundLanding){if(!dispatchDecision('physical-throw'))handleEndTurn();return;}
        const acted = executeStrike(activeCombatant, target, decision.weapon);
        if (acted) return;
      }
    }
    if(strict){handleEndTurn();return;}
    if (decision.type === 'ability' && decision.abilityIndex !== undefined) {
      const ab = activeCombatant.abilities?.[decision.abilityIndex];
      if (ab) {
        const lock=ab.type==='spell'?lockBefore(activeCombatant,'cast-a-spell',activeCombatant.id,'board:surmount:'+(++pilotSequence.current)):undefined;
        if(lock){if(!dispatchBoardTransaction(lock,boardStrikeGeometry()))handleEndTurn();return;}
        if(ab.type==='spell'&&ab.spell?.isInnate&&!ab.spell.isCantrip&&ab.spell.publishedSpellSourceId){handleEndTurn();return;}
        const cost = typeof ab.actions === 'number' ? ab.actions : 2;
        const monsterSpellPlan=ab.type==='spell'&&ab.spell?planMonsterSpellTargets(activeCombatant,ab.spell,combatants,encounter,tileMap):undefined;
        if(ab.type==='spell'&&ab.spell&&!monsterSpellPlan){handleEndTurn();return;}
        const outcomeIssue=ab.type==='spell'&&ab.spell?(validateSpellSaveOutcomes(ab.spell,activeCombatant.level)??validateSpellImmunity(ab.spell)):undefined;
        if(outcomeIssue){pushLog({actorName:activeCombatant.name,side:'enemy',action:ab.name,detail:outcomeIssue+' — manual resolution required.'});handleEndTurn();return;}
        const castingIssue=ab.type==='spell'&&ab.spell?spellCastingIssue(activeCombatant,ab.spell,tileMap):undefined;
        if(castingIssue){pushLog({actorName:activeCombatant.name,side:'enemy',action:ab.name,detail:castingIssue});handleEndTurn();return;}
        const index=decision.abilityIndex;
        if(typeof ab.actions!=='number'||cost>activeCombatant.actionsRemaining||enemyAbilityIssue(activeCombatant,ab,index,encounter.id,round,decision.targetId)){handleEndTurn();return;}
        if(ab.type==='heal'&&ab.healingTarget){handleEndTurn();return;}
        const mendTarget=ab.type==='heal'&&ab.frequency?enemyMendingTargets(activeCombatant,ab,combatants,tileMap).find(c=>c.id===decision.targetId):undefined;
        if(ab.type==='heal'&&!mendTarget){handleEndTurn();return;}
        const abilityOrigin={sourceId:activeCombatant.id,applicationId:'legacy:ability:'+(++pilotSequence.current)};
        const spent=spendEnemyAbility(activeCombatant,ab,index,encounter.id,round,decision.targetId,sides=>rollDie(sides));
        enemyStepDelayRef.current = 940;
        if(spent!==activeCombatant){
          setCombatants(prev=>{
            const debit=planCombatActionDebit(prev,activeCombatant.id,cost,0);
            if(!debit)return prev;
            return applyCombatActionDebit(prev,debit).map(c=>c.id===activeCombatant.id?{...c,abilityResources:spent.abilityResources}:c);
          });
        }else spendActions(activeCombatant.id,cost);
        setCombatants((prev) =>
          updateCombatantsWithEnemyIntel(prev, activeCombatant.id, (intel) => ({
            ...intel,
            observedAbilities: Array.from(new Set([...intel.observedAbilities, ab.name])),
          }))
        );
        if(ab.type==='spell'||isMagic(ab.traits))setCombatants(prev=>[...markMagic(prev,activeCombatant.id,ab.spell?.publishedSpellSourceId)]);
        if(ab.type==='spell'&&ab.spell){
          const spell=ab.spell;
          if(!monsterSpellPlan)return;
          const manipulate=spellActionTraits(spell).includes('manipulate');
          if(manipulate)triggerReactiveStrikes(activeCombatant,activeCombatant,'casting '+spell.name,'manipulate');
          const disruption=rollSpellDisruption(activeCombatant,spell,()=>rollD20());
          if(!disruption.success){pushLog({actorName:activeCombatant.name,side:'enemy',action:spell.name,detail:disruption.sources.join(', ')+': flat check '+(disruption.natural??'automatic failure')+' vs DC '+disruption.dc+' failed; spell lost.'});return;}
          setCombatants(prev=>prev.map(observer=>recordSuperstitionWitness(observer,activeCombatant.id,round,
             !checkCreatureLine(observer,activeCombatant,tileMap).blocked&&getTargetVisibilityState(observer,activeCombatant,encounter,tileMap,lightSources,darknessZones).state==='observed')));
          // Ring Bell: each bell in turn, before the spell is rolled. Stupefied lowers its attack and its DC.
          const finishCast=(caster:Combatant)=>{
           const candidates=monsterSpellPlan.targets;
          const area=monsterSpellPlan.area;
          const enemySpellHasDamage = Boolean(spell.damageFormula || spell.damageComponents?.length || spell.damageType);
          const enemySpellBaseDice = enemySpellHasDamage ? countSpellDice(spell) : 1;
          if(area){
            const enemySpellDmgType = enemySpellHasDamage ? resolveMainDamageType(spell.damageType ?? 'force') : undefined;
            const col=vfxColorForDamageType(enemySpellDmgType ?? 'force');
            const waveOrigin = area.shape === 'burst' ? area.origin : vfxFootprintCenter(activeCombatant);
            const waveCells = enemySpellHasDamage ? buildAreaWaveCells(area.shape, area.cells, waveOrigin) : undefined;
            spawnVfx({kind:enemySpellHasDamage?'damage_icons':area.shape==='cone'?'spell_cone':area.shape==='line'?'spell_line':'spell_burst',fromX:activeCombatant.x,fromY:activeCombatant.y,toX:area.aim.x,toY:area.aim.y,color:col.primary,secondaryColor:col.secondary,radiusFt:area.sizeFt,...(enemySpellHasDamage?{damageType:enemySpellDmgType,affectedCells:waveCells,diceCount:enemySpellBaseDice}:{})},800);
          }
          const spellPackets=rollSpellDamagePackets(spell,f=>rollFormula(f).total);
          const notes:string[]=[];
          let pushPreviewState= combatants;
          if(spell.isSpellAttack)spendActions(activeCombatant.id,0,1);
          const spellTasks:HeroCheckTask[]=[];
          const missedSpellTargets:Combatant[]=[];
          const offerRecharge=(pc:Combatant,proceed:()=>void)=>{
            if(!spellRetaliationReady(pc,caster)){proceed();return;}
            let decided=false;
            setPendingReaction({type:'spell_defense_recharge',freeFollowup:true,reactorId:pc.id,triggerActorId:caster.id,
              triggerActionLabel:pc.name+' can use Spell Retaliation to recharge Spellstrike after defending against '+spell.name+'.',onDecision:accept=>{
                if(decided)return;decided=true;
                if(accept){setCombatants(prev=>prev.map(c=>c.id===pc.id&&spellRetaliationReady(c,prev.find(a=>a.id===caster.id))?{...c,spellstrikeSpent:false}:c));
                  pushLog({actorName:pc.name,side:'pc',action:'Spell Retaliation',detail:'Recharge Spellstrike (free action).'});}
                proceed();
              }});
          };
          const counterSpellResults=new Map<string,CounterPerformanceResult>();
          for(const pc of candidates){
            if(isImmuneToSpell(pc,spell,caster.id,encounter.id)){spawnImmunityOverlay(pc);spawnFloat(pc.x,pc.y,'IMMUNE','miss');notes.push(pc.name+' temporarily immune');continue;}
            const immunities=spellEffectImmunity(pc,spell);
            if(immunities.length){spawnImmunityOverlay(pc);spawnFloat(pc.x,pc.y,'IMMUNE','miss');notes.push(pc.name+' immune ('+immunities.join(', ')+')');continue;}
            const vis=getTargetVisibilityState(caster,pc,encounter,tileMap,lightSources,darknessZones);
            if(!area&&vis.flatCheckDC&&rollD20()<vis.flatCheckDC){notes.push(pc.name+' missed (flat check)');continue;}
            const save=spell.saveType??'will';
            const cover=!spell.isSpellAttack&&area&&save==='reflex'?getAreaCoverBonus(pc,area.origin.x,area.origin.y,tileMap):0;
            const spellDcTotal=resolveSpellDC(caster,ab.dc??0).total;
            const saveOf=(n:number)=>betterCounterResult(resolveSpellSave(caster,pc,spell,save,n,spellDcTotal,[{source:'area:cover',type:'circumstance',value:cover},...auraSaveModifiers(combatants,pc,save,spell.traits,{encounter,tileMap,lightSources,darknessZones})],{effectClock:{encounterId:encounter.id,nowSeconds:freeGeometry.strike?.nowSeconds}}),counterSpellResults.get(pc.id),(nat,total)=>applySpellIncapacitation(spell,caster.level,pc.level,'save',evaluateDegreeOfSuccess(nat,total,spellDcTotal)).degree);
            const applyFor=(nat:number)=>{
              let deg:DegreeOfSuccess;
              let packets:DamagePacket[];
              let saveOutcome:ReturnType<typeof resolveSpellSaveOutcome>|undefined;
              if(spell.isSpellAttack){
                deg=resolveSpellAttackRoll(caster,pc,spell,ab.spellAttackBonus??0,nat,getEffectiveAC(pc,caster,combatants,tileMap,{ranged:true}).ac,{onOwnTurn:true}).degree;
                setCombatants(prev=>prev.map(c=>c.id===pc.id?consumeOverextendingFeint(c,caster.id):c));
                packets=scaleSpellAttackPackets(spellPackets,deg);
                if((deg==='failure'||deg==='criticalFailure')&&spellRetaliationReady(pc,caster))missedSpellTargets.push(pc);
              }else{
                deg=saveOf(nat).degree;
                spawnSaveOverlay(pc,deg,save);
                saveOutcome=resolveSpellSaveOutcome(spell,deg,spellPackets,{casterId:caster.id,casterLevel:caster.level,targetId:pc.id,spellDC:spellDcTotal});
                packets=saveOutcome.packets;
              }
              setCombatants(prev=>prev.map(c=>c.id===pc.id?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Warden',caster.id,spell.isSpellAttack?'ac':'save')}:c.id===caster.id&&spell.isSpellAttack?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Hunter',pc.id)}:c));
              const damage=packets.reduce((sum,p)=>sum+p.amount,0);
              const persistent=saveOutcome?saveOutcome.persistent:deg==='criticalSuccess'&&spell.persistentDamage?[spell.persistentDamage]:[];
              const isSpellCrit = spell.isSpellAttack ? deg === 'criticalSuccess' : deg === 'criticalFailure';
              if(!area&&(damage>0||persistent.length)){
                const mainType = resolveMainDamageType(spell.damageType ?? 'force', packets);
                const mainCol = vfxColorForDamageType(mainType);
                spawnVfx({kind:'damage_icons',fromX:caster.x,fromY:caster.y,toX:pc.x,toY:pc.y,color:mainCol.primary,secondaryColor:mainCol.secondary,damageType:mainType,affectedCells:cellsForCombatant(pc),isCrit:isSpellCrit,diceCount:effectiveVfxDiceCount(enemySpellBaseDice,isSpellCrit)},isSpellCrit?860:760);
              }
              if(damage>0||persistent.length)applyDamageToCombatant(pc.id,damage,spell.damageType??'force',isSpellCrit,spell.name,{spell:true,packets,persistent,magical:true,attackerId:caster.id,singleHostileDamage:candidates.length===1,criticalAttack:spell.isSpellAttack===true&&deg==='criticalSuccess'});
              if(saveOutcome&&(saveOutcome.conditions.length||spell.saveImmunity)){
                const conditions=saveOutcome.conditions;
                if(conditions.some(condition=>Boolean(explicitConditionImmunity(pc,condition))))spawnImmunityOverlay(pc);
                setCombatants(prev=>settleSpellOutcomeConditions(prev,pc.id,conditions,abilityOrigin).map(c=>c.id===pc.id?applySpellSaveImmunity(c,spell,deg,caster.id,encounter.id):c));
              }
              let pushNote='';
              if(saveOutcome?.forcedMovement){
                const movement=saveOutcome.forcedMovement;
                const preview=settleRadialForcedMovement(pushPreviewState,caster.id,pc.id,movement,encounter,tileMap);
                pushPreviewState=preview.state;
                setCombatants(prev=>settleRadialForcedMovement(prev,caster.id,pc.id,movement,encounter,tileMap).state);
                pushNote=' · '+(movement.direction==='toward'?'Pull':'Push')+' '+movement.feet+' ft (subject to obstacles)';
                if(preview.status==='manual'){
                  pushNote+=' — GM: '+preview.reason;
                  setAdjNote(spell.name+' / '+pc.name+': '+(movement.direction==='toward'?'pull':'push')+' '+movement.feet+' ft; '+preview.reason);
                  setShowAdjudicate(true);
                }
              }
              notes.push(pc.name+' '+degreeLabel(deg)+' ('+damage+' damage)'+pushNote);
            };
            const nat=rollD20();
            // Only the PC's save can be rerolled.
            if(spell.isSpellAttack){applyFor(nat);continue;}
            spellTasks.push({pc,luckContext:{kind:'save',save},label:spell.name+' ('+save+' save)',dc:spellDcTotal,nat,fortuneApplied:()=>counterSpellResults.has(pc.id),totalOf:n=>saveOf(n).rollTotal,degreeOf:n=>saveOf(n).degree,apply:applyFor,beforeApply:(n,proceed)=>{const degree=saveOf(n).degree;if(degree==='success'||degree==='criticalSuccess')offerRecharge(pc,proceed);else proceed();}});
          }
          const finishSpell=()=>{
            pushLog({actorName:caster.name,side:'enemy',action:spell.name,detail:notes.join(' · ')});
            showResultBanner({actorName:caster.name,actionName:spell.name,headline:spell.name+' cast',detail:notes.join(' · '),tone:'hit'});
          };
          const afterAttacks=(i:number)=>i<missedSpellTargets.length?offerRecharge(missedSpellTargets[i],()=>afterAttacks(i+1)):finishSpell();
          runCounterSaveBatch(spellTasks,spell.traits,spell.name,caster.id,counterSpellResults,()=>afterAttacks(0));
          };
          const ringers=bellRingers(combatants,activeCombatant.id,monsterSpellPlan.targets.map(t=>t.id));
          const offerBell=(index:number,caster:Combatant)=>{
            const ringer=ringers[index];
            if(!ringer){finishCast(caster);return;}
            let decided=false;
            setPendingReaction({type:'ring_bell',reactorId:ringer.id,triggerActorId:caster.id,triggerActionLabel:ringer.name+' can use Ring Bell against '+spell.name+': stupefied 1 on a failed Fortitude save (2 on a critical failure), which also weakens this spell.',onDecision:accept=>{
              if(decided)return;decided=true;
              if(!accept){offerBell(index+1,caster);return;}
              const natural=rollD20(),change=ringBellChange('legacy:ring-bell:'+(++pilotSequence.current),ringer,caster.id,'Stupefied',natural,caster.id),{degree}=ringBellResult(ringer,caster,'Stupefied',natural);
              setCombatants(prev=>applyRingBell(prev,change));
              pushLog({actorName:ringer.name,side:'pc',action:'Ring Bell ↺',detail:caster.name+' '+degreeLabel(degree)+' (Fortitude).'});
              offerBell(index+1,applyRingBell([ringer,caster],change)[1]);
            }});
          };
          // Counterspell comes before anything the spell does: each hero in turn, until one of them stops it.
          const casting={name:spell.name,rank:effectiveSpellRank(spell,activeCombatant.level),traits:spell.traits},counters=counterspellOptions(combatants,activeCombatant.id,casting,{encounter,tileMap,lightSources,darknessZones});
          const offerCounter=(index:number)=>{
            const option=counters[index],reactor=option&&combatants.find(c=>c.id===option.reactorId);
            if(!option||!reactor){offerBell(0,activeCombatant);return;}
            let decided=false;
            setPendingReaction({type:'counterspell',reactorId:reactor.id,triggerActorId:activeCombatant.id,triggerActionLabel:reactor.name+' can expend a rank '+option.rank+' slot to counteract '+spell.name+'.',onDecision:accept=>{
              if(decided)return;decided=true;
              if(!accept){offerCounter(index+1);return;}
              const natural=rollD20(),settle=(state:readonly Combatant[])=>settleCounterspell(state,option,casting,resolveSpellDC(activeCombatant,ab.dc??0).total,()=>natural),{outcome}=settle(combatants);
              setCombatants(prev=>settle(prev).state);
              pushLog({actorName:reactor.name,side:reactor.side,action:'Counterspell ↺',detail:counterspellSummary(casting,outcome),degree:outcome.degree});
              if(!outcome.counteracted)offerCounter(index+1);
            }});
          };
          offerCounter(0);
          return;
        }
        if(mendTarget){
          const amount=rollFormula(ab.damageFormula??'0').total;
          healCombatant(mendTarget.id,amount);
          pushLog({actorName:activeCombatant.name,side:'enemy',action:ab.name,detail:mendTarget.name+' restored up to '+amount+' HP.'});
          showResultBanner({actorName:activeCombatant.name,actionName:ab.name,headline:mendTarget.name+' mended',detail:'Restores up to '+amount+' HP.',tone:'hit'});
          return;
        }
        if (ab.type === 'aoe') {
          const centerTarget = decision.targetId ? combatants.find((c) => c.id === decision.targetId) : null;
          const shape = ab.areaShape ?? ((ab.rangeFt ?? 0) > (ab.areaRadiusFt ?? 15) ? 'burst' : 'emanation');
          const radiusFt = ab.areaRadiusFt ?? 15;
          const aimPoint = centerTarget
            ? { x: centerTarget.x, y: centerTarget.y, zFt: centerTarget.zFt }
            : { x: activeCombatant.x, y: activeCombatant.y, zFt: activeCombatant.zFt };
          const origin =
            shape === 'burst' && centerTarget
              ? aimPoint
              : { x: activeCombatant.x, y: activeCombatant.y, zFt: activeCombatant.zFt };

          const affectedCells =
            shape === 'cone'
              ? getConeCells(activeCombatant.x, activeCombatant.y, aimPoint.x, aimPoint.y, radiusFt, encounter, tileMap, activeCombatant.size,activeCombatant.spaceSquares)
              : shape === 'line'
              ? getLineCells(activeCombatant.x, activeCombatant.y, aimPoint.x, aimPoint.y, ab.rangeFt ?? 30, encounter, tileMap, activeCombatant.size,activeCombatant.spaceSquares)
              : shape === 'emanation'
              ? getEmanationCells(activeCombatant.x, activeCombatant.y, radiusFt, encounter, tileMap, false, activeCombatant.size,activeCombatant.spaceSquares)
              : getBurstCells(origin.x, origin.y, radiusFt, encounter, tileMap);

          const victims = combatants.filter(
            (c) => c.side === 'pc' && !c.defeated && areaCatches({shape,sizeFt:shape==='line'?ab.rangeFt??30:radiusFt,origin:shape==='burst'?origin:activeCombatant,aim:aimPoint,cells:affectedCells},c,combatants)
          );
          const abDmgType = resolveMainDamageType(ab.damageType ?? 'fire');
          const abCol = vfxColorForDamageType(abDmgType);
          const abWaveOrigin = shape === 'burst' ? origin : vfxFootprintCenter(activeCombatant);
          const abWaveCells = buildAreaWaveCells(shape, affectedCells, abWaveOrigin);
          const abDiceCount = Math.max(1, countFormulaDice(ab.damageFormula));
          spawnVfx(
            {
              kind: 'damage_icons',
              fromX: activeCombatant.x,
              fromY: activeCombatant.y,
              toX: shape === 'cone' || shape === 'line' ? aimPoint.x : origin.x,
              toY: shape === 'cone' || shape === 'line' ? aimPoint.y : origin.y,
              color: abCol.primary,
              secondaryColor: abCol.secondary,
              radiusFt,
              damageType: abDmgType,
              affectedCells: abWaveCells,
              diceCount: abDiceCount,
            },
            800
          );
          focusActionAndReturn(
            [{ x: activeCombatant.x, y: activeCombatant.y }, { x: origin.x, y: origin.y }, ...victims.map((v) => ({ x: v.x, y: v.y }))],
            1050
          );
          const poolResults = new Map<string, { targetId: string; dmg: number; isCritFail: boolean; notes: string[] }>();
          const persistentVictimIds: string[] = [];
          const conditionVictimIds: string[] = [];
          const sharedAbilityDamage=rollFormula(ab.damageFormula??'0').total;
          const aoeTasks:HeroCheckTask[]=[];
          const counterAoeResults=new Map<string,CounterPerformanceResult>();
          for (const pc of victims) {
            const saveKey=ab.saveType??'reflex';
            const cover=saveKey==='reflex'?getAreaCoverBonus(pc,origin.x,origin.y,tileMap):0;
            const regaliaBonus=ab.traits?.includes('fear')&&combatants.some(c=>c.side===pc.side&&!c.defeated&&heldImplementBonus(c,'regalia')&&creatureDistanceFt(c,pc)<=15&&!hasCondition(pc,'Blinded')&&!checkCreatureLine(pc,c,tileMap).blocked&&getTargetVisibilityState(pc,c,encounter,tileMap,lightSources,darknessZones).state!=='hidden'&&!pc.immunities?.some(i=>['mental','emotion','visual'].includes(i.toLowerCase())))?1:0;
            const saveOf=(n:number)=>betterCounterResult(resolveRolledEffectSave(pc,saveKey,n,ab.dc??17,ab.traits,[{source:'area:cover',type:'circumstance',value:cover},{source:'Regalia aura',type:'status',value:regaliaBonus},...auraSaveModifiers(combatants,pc,saveKey,ab.traits,{encounter,tileMap,lightSources,darknessZones}),...monsterHunterCandidates(pc,'Monster Warden',activeCombatant.id,'save')],activeCombatant.traits,{damaging:!!(ab.damageFormula||ab.persistentDamage),magical:ab.traits?.includes('magical'),hostileEffect:true,effectClock:{encounterId:encounter.id,nowSeconds:freeGeometry.strike?.nowSeconds}}),counterAoeResults.get(pc.id),(nat,total)=>evaluateDegreeOfSuccess(nat,total,ab.dc??17));
            aoeTasks.push({pc,luckContext:{kind:'save',save:saveKey},label:ab.name+' ('+saveKey+' save)',dc:ab.dc??17,nat:rollD20(),fortuneApplied:()=>counterAoeResults.has(pc.id),totalOf:n=>saveOf(n).rollTotal,degreeOf:n=>saveOf(n).degree,apply:(n)=>{
            const deg=saveOf(n).degree;
            setCombatants(prev=>prev.map(c=>c.id===pc.id?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Warden',activeCombatant.id,'save')}:c));
            spawnSaveOverlay(pc,deg,saveKey);
            if(ab.frequency&&ab.conditionApplied&&(deg==='failure'||deg==='criticalFailure'))conditionVictimIds.push(pc.id);
            const base = sharedAbilityDamage;
            const dmg = basicDamage(base,deg);
            if (ab.persistentDamage && (deg === 'failure' || deg === 'criticalFailure')) {
              persistentVictimIds.push(pc.id);
            }
            const poolKey =
              pc.companionKind === 'eidolon' && pc.masterCombatantId
                ? pc.masterCombatantId
                : combatants.some((x) => x.masterCombatantId === pc.id && x.companionKind === 'eidolon')
                ? pc.id
                : pc.id;
            const prevRes = poolResults.get(poolKey);
            if (!prevRes) {
              poolResults.set(poolKey, {
                targetId: pc.id,
                dmg,
                isCritFail: deg === 'criticalFailure',
                notes: [`${pc.name} ${degreeLabel(deg)} (${dmg})`],
              });
            } else {
              prevRes.notes.push(`${pc.name} ${degreeLabel(deg)} (${dmg} — Shared HP takes worse once)`);
              if (dmg > prevRes.dmg) {
                prevRes.dmg = dmg;
                prevRes.isCritFail = deg === 'criticalFailure';
              }
            }
            }});
          }
          const abilityName=ab.name;
          runCounterSaveBatch(aoeTasks,ab.traits,ab.name,activeCombatant.id,counterAoeResults,()=>{
          const parts: string[] = [];
          let maxDmg = 0;
          for (const res of poolResults.values()) {
            if (res.dmg > 0) {
              maxDmg = Math.max(maxDmg, res.dmg);
              applyDamageToCombatant(res.targetId, res.dmg, ab.damageType ?? 'fire', res.isCritFail, ab.name,{attackerId:activeCombatant.id,singleHostileDamage:poolResults.size===1});
            }
            parts.push(res.notes.join(' / '));
          }
          if(ab.conditionApplied&&conditionVictimIds.length){
            const applied=ab.conditionApplied;
            const ids=new Set(conditionVictimIds);
            setCombatants(prev=>prev.filter(c=>ids.has(c.id)).reduce((state,c)=>settleCombatConditionGrants(state,c.id,[applied.name==='Dazzled'?{...applied,durationRounds:1,expiresOnId:activeCombatant.id,expiresAt:'start'}:applied],abilityOrigin),prev));
          }
          if (ab.persistentDamage && persistentVictimIds.length > 0) {
            const pIds = new Set(persistentVictimIds);
            setCombatants((prev) =>
              prev.map((c) =>
                pIds.has(c.id)
                  ? applyCombatConditionGrants(c,[{name:'Persistent Damage',damageFormula:ab.persistentDamage!.formula,damageType:ab.persistentDamage!.type}])
                  : c
              )
            );
            victims
              .filter((v) => pIds.has(v.id))
              .forEach((v) =>
                spawnFloat(v.x, v.y, `+${ab.persistentDamage!.formula} ${ab.persistentDamage!.type.toUpperCase()}`, 'condition')
              );
          }
          playSfx('hit');
          showResultBanner({
            actorName: activeCombatant.name,
            actionName: ab.name,
            headline: `${ab.name} Caught ${victims.length} Hero${victims.length === 1 ? '' : 'es'}!`,
            highlightValue: maxDmg > 0 ? `Up to -${maxDmg}` : `DC ${ab.dc ?? 16}`,
            detail: parts.join(' · ') || 'No targets caught.',
            tone: 'hit',
          });
          pushLog({ actorName: activeCombatant.name, side: 'enemy', action: abilityName, detail: parts.join(' · ') });
          });
          return;
        }
        if (ab.type === 'debuff' && decision.targetId && ab.conditionApplied) {
          const pc = combatants.find((c) => c.id === decision.targetId);
          const applied = ab.conditionApplied;
          if (pc) {
            const regaliaBonus=ab.traits?.includes('fear')&&combatants.some(c=>c.side===pc.side&&!c.defeated&&heldImplementBonus(c,'regalia')&&creatureDistanceFt(c,pc)<=15&&!hasCondition(pc,'Blinded')&&!checkCreatureLine(pc,c,tileMap).blocked&&getTargetVisibilityState(pc,c,encounter,tileMap,lightSources,darknessZones).state!=='hidden'&&!pc.immunities?.some(i=>['mental','emotion','visual'].includes(i.toLowerCase())))?1:0;
            const counterDebuffResults=new Map<string,CounterPerformanceResult>();
            const debuffSaveOf=(n:number)=>betterCounterResult(resolveRolledEffectSave(pc,ab.saveType??'will',n,ab.dc??16,ab.traits,[{source:'Regalia aura',type:'status',value:regaliaBonus},...auraSaveModifiers(combatants,pc,ab.saveType??'will',ab.traits,{encounter,tileMap,lightSources,darknessZones}),...monsterHunterCandidates(pc,'Monster Warden',activeCombatant.id,'save')],activeCombatant.traits,{damaging:!!(ab.damageFormula||ab.persistentDamage),magical:ab.traits?.includes('magical'),hostileEffect:true,effectClock:{encounterId:encounter.id,nowSeconds:freeGeometry.strike?.nowSeconds}}),counterDebuffResults.get(pc.id),(nat,total)=>evaluateDegreeOfSuccess(nat,total,ab.dc??16));
            const firstNat=rollD20();
            runCounterSaveBatch([{pc,luckContext:{kind:'save',save:ab.saveType??'will'},label:ab.name+' ('+(ab.saveType??'will')+' save)',dc:ab.dc??16,nat:firstNat,fortuneApplied:()=>counterDebuffResults.has(pc.id),totalOf:n=>debuffSaveOf(n).rollTotal,degreeOf:n=>debuffSaveOf(n).degree,apply:(nat)=>{
            const {total:saveMod,degree:deg}=debuffSaveOf(nat);
            setCombatants(prev=>prev.map(c=>c.id===pc.id?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Warden',activeCombatant.id,'save')}:c));
            const failed = deg === 'failure' || deg === 'criticalFailure';
            spawnSaveOverlay(pc, deg, ab.saveType ?? 'will');
            spawnVfx(
              {
                kind: 'debuff_pulse',
                fromX: activeCombatant.x,
                fromY: activeCombatant.y,
                toX: pc.x,
                toY: pc.y,
                color: failed ? '#C084FC' : '#94A3B8',
              },
              760
            );
            focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, { x: pc.x, y: pc.y }], 900);
            if (failed) {
              setCombatants(prev=>settleCombatConditionGrants(prev,pc.id,[applied],abilityOrigin));
              spawnFloat(
                pc.x,
                pc.y,
                `${applied.name.toUpperCase()}${applied.value ? ` ${applied.value}` : ''}`,
                'condition'
              );
            } else {
              spawnFloat(pc.x, pc.y, 'RESISTED', 'miss');
            }
            showResultBanner({
              actorName: activeCombatant.name,
              actionName: ab.name,
              headline: failed
                ? `${pc.name} Afflicted: ${applied.name}${applied.value ? ` ${applied.value}` : ''}`
                : `${pc.name} Resisted ${ab.name}`,
              highlightValue: `${nat + saveMod} vs DC ${ab.dc ?? 16}`,
              detail: `${pc.name} ${ab.saveType ?? 'Will'} save → ${degreeLabel(deg)}.`,
              tone: failed ? 'debuff' : 'miss',
              degree: deg,
            });
            pushLog({
              actorName: activeCombatant.name,
              side: 'enemy',
              action: ab.name,
              detail: `${pc.name} ${ab.saveType ?? 'Will'} ${nat + saveMod} vs DC ${ab.dc ?? 16} → ${degreeLabel(deg)}.`,
              degree: deg,
            });
            }}],ab.traits,ab.name,activeCombatant.id,counterDebuffResults);
            return;
          }
        }
      }
    }
    handleEndTurn();
    }, delayMs);

    return () => clearTimeout(timer);
}
