import {combatRepairIds,combatRepairEligible,createCombatRepairHandler} from './combatRepair';
import {RESUSCITATE,nativeResuscitateEligible,createResuscitateHandler} from './nativeResuscitate';
import {TREAT_POISON,nativePoisonTreatmentEligible,createPoisonTreatmentHandler} from './nativePoisonTreatment';
import {FIRST_AID,nativeFirstAidEligible,createFirstAidHandler} from './nativeFirstAid';
import {TREAT_CONDITION,PREPARE_CONDITION,nativeConditionTreatmentEligible,createConditionTreatmentHandler} from './nativeConditionTreatment';
import {DOCTORS_VISITATION,DOCTORS_CONDITION_VISIT,DOCTORS_FIRST_AID_VISIT,DOCTORS_POISON_VISIT,doctorsVisitIds} from './medicActions';
import {createMoveThenActionHandler} from './moveThenAction';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {BATTLE_MEDICINE,nativeBattleMedicineEligible,createBattleMedicineHandler} from './nativeBattleMedicine';
import {LONG_JUMP,createRunUpJumpHandler} from './runUpJump';
import {createConstructFirstAidHandler} from './constructFirstAid';
import {actsOnOwnerTurn} from './constructCompanion';
import {createMinionCommandHandler} from './minionCommand';
import {versatileStrikeDamageType} from '../traits/weaponProfile';
import {EXPLODE} from './inventorInnovation';
import {explodeIssue} from './inventorExplode';
import {createUnstableHandler,applyUnstableChange,UNSTABLE_EFFECT} from './inventorUnstable';
import {TAUNT} from './guardianActions';
import {createTauntHandler,applyTauntChange,TAUNT_EFFECT} from './guardianTauntAction';
import {createOverdriveHandler} from './inventorOverdriveAction';
import {CIRCLE_OF_SPIRITS,createCircleHandler} from './animistCircle';
import {commanderTacticIds,commanderPrepared,commanderTacticBannerReady,createCommanderTacticHandler,applyDelegatedTacticDefense,applyDrilledReaction,applyGatherTactic} from './commanderTactics';
import {CLEAN_PENALTY,cleanPenaltyEligible,createPenaltyRecoveryHandler} from './compiledPenaltyInteract';
import {createOrdinaryAthleticsHandler,ordinaryAthleticsIds} from './ordinaryAthleticsActions';
import {createRadialFollowupHandler} from './radialStrikeFollowup';
import {planFirstActionExpiry} from '../effects/firstActionCondition';
import {GUARDIAN_TAUNT,guardianTauntReady} from './guardianTaunt';
import {createWeaponParryHandler} from './weaponParryAction';
import {WEAPON_PARRY} from '../traits/weaponParry';
import { projectCombatReadState } from './combatReadProjection';
import {createBoardMovementHandler} from './boardMovementHandler';
import { planMidTurnStunSettlement } from './combatTurnSettlement';
import {EQUIPMENT_MODE_EFFECT} from './equipmentModeDefinitions';
import {createEquipmentModeHandler} from './equipmentModeEffects';
import { createExploitHandler, FLING_MAGIC, createWandHandler, DRINK_CHALICE, createChaliceHandler } from './thaumaturgeActions';
import { createStanceEnterHandler, combatStanceActionIds, combatStancePlan } from './classStanceActions';
import {BON_MOT,FASCINATING_PERFORMANCE} from './socialSkillActions';
import {CREATE_DIVERSION,DISTRACTING_PERFORMANCE} from './createDiversion';
import { GOBLIN_SONG, SCAMPER, createSkillDefenseHandler, createScamperHandler } from './ancestryActions';
import { SUDDEN_CHARGE, createSuddenChargeHandler } from './suddenCharge';
import { RUNNING_RELOAD, createRunningReloadHandler } from './runningReload';
import { QUICK_DRAW, createQuickDrawHandler } from './quickDraw';
import { RELOADING_STRIKE,createReloadingStrikeHandler } from './reloadingStrike';
import {SHIFT_IMMANENCE,NO_SCAR,MOMENT_UNENDING,CAPTIVATING_CHARM,CRASH_AGAINST_ME,exemplarSparkIssue,createExemplarSparkHandler} from './exemplarSpark';
import {classPrimitivePorts} from './classPrimitivePorts';
import { LIGHTNING_SWAP, equipmentActionIds, createEquipmentHandler } from './equipmentActions';
import { combatContextOptions } from './combatContextOptions';
import { ACTIVATE_DEFENSES, clockworkDefenseRecipient } from './clockworkSoldier';
import { BOSUN_COMMAND, createBosunCommandHandler } from './bosunCommand';
import { PACK_SEEK, createPackSeekHandler } from './packAnimalSeek';
import {ENEMY_ESCAPE} from './enemyEscape';
import {createEnemyEscapeActivity} from './enemyEscapeActivity';
import {createEnemyRetchHandler} from './enemyRetch';
import { WOLF_WORRY, createHeldTargetDamageHandler } from './monsterConstrict';
import {createStrikeFollowupHandler} from './strikeFollowup';
import { ASTRAL_POUNCE, createAstralPounceHandler } from './astralPounce';
import { ASTRAL_BLINK, createTeleportHandler } from './astralBlink';
import { HEFT_CRATE } from './battlefieldObjects';
import { createHeftCrateHandler,readHeftCratePlan } from './dockhandHeftCrate';
import { ACTIVATE_OBJECT_ITEM,createObjectItemHandler,objectItemReady,objectItemFacts } from './transformedObjectItems';
import { GUARD_RELOAD, guardReloadIssue,npcRangedThreat } from './guardWeapons';
import {publishedReloadIssue} from './publishedReloadStock';
import { DOCKHAND_DRAW_BOTTLE, bottleDrawIssue } from './dockhandBottle';
import { DOCKHAND_SWIG, dockhandSwigIssue } from './dockhandSwig';
import {createManipulateSequenceHandler} from './manipulateSequence';
import { WISP_FEED, wispFeedIssue, createWispGoDarkHandler } from './wispAbilities';
import { WISP_DARK } from './wispVisibility';
import { pairedActivityIds, pairedActionId, createPairedActivityHandler } from './pairedActivities';
import { COMBAT_RULESET_VERSION } from './encounterCheckpoint';
import {createRangedStrikeStart} from './rangedStrikeTrigger';
import { createStrikeWindows } from './strikeWindows';
import { STRIKE, EXACTING_STRIKE, HUNTERS_AIM, huntersAimAvailable, UNITED_ASSAULT, COMBAT_ASSESSMENT, BRUTISH_SHOVE, DRAGGING_STRIKE, COMBAT_GRAB, ASSISTING_SHOT, VICIOUS_SWING, INTIMIDATING_STRIKE, SNAGGING_STRIKE, LUNGE_STRIKE, snaggingStrikeAvailable, intimidatingStrikeAvailable, viciousSwingAvailable, exactingStrikeAvailable, strikePilotIssues } from './atomicStrike';
import {openingMoveProfile,openingMoveDestination} from './gunslingerOpeningMove';
import { planGroundMovement, type GroundGeometry } from './groundMovement';
import {physicalLandingChoiceIssue} from './physicalGroundInventory';
import type { Combatant } from '../../../types/pf2e';
import { cannotAct, hasCondition } from '../../combatEngine';
import { ActionResolver, type ResolverPorts } from '../core/actionResolver';
import type { StateChange } from '../core/contracts';
import { EffectRegistry } from '../core/effectRegistry';
import { contributeActionTraits } from '../traits/coreContributions';
import { combatActionRestrictions } from './combatConditionProjection';
import { DEVOTED_GUARDIAN, devotedGuardianReady, STEP, STRIDE, movementActionIds, movementMode, registry } from './basicCombatRegistry';
import { createAbilitySpendHandler } from './abilityResources';
import {createConditionTransitionHandler} from './conditionTransitions';
import {createWeaponReadyHandler} from './weaponReadiness';
import { actorFor, actionIssues, validateBasicAction, payBasicAction, mutate as mutateCombatState, resourceSpendEligible, reviewedOrdinaryHealing, conditionTransitionWeapon, reviewedReadinessWeapon } from './basicCombatState';

export function createResolver(geometry?:GroundGeometry){
 const composedClass=classPrimitivePorts(id=>registry.action(id),geometry?.strike);
 const mutate=(s:Readonly<Combatant[]>,c:StateChange)=>c.type===TAUNT_EFFECT?applyTauntChange(s,c,geometry?.strike):c.type==='tactic.gather'?applyGatherTactic(s,c,geometry?.strike):c.type==='tactic.drilled-reaction'?applyDrilledReaction(s,c,geometry?.strike):c.type==='tactic.delegated-defense'?applyDelegatedTacticDefense(s,c,geometry?.strike,id=>registry.action(id)):c.type===UNSTABLE_EFFECT?applyUnstableChange(s,c,geometry?.strike):c.type===composedClass.sharedRoll.contract.handler.type?composedClass.sharedRoll.mutate([...s],c):c.type===composedClass.damage.contract.handler.type?composedClass.damage.mutate([...s],c):c.type===composedClass.condition.contract.handler.type?composedClass.condition.mutate([...s],c):mutateCombatState(s,c,geometry?.strike?.regeneration,geometry?.strike,geometry?.tileMap,geometry?.encounter);
const localEffects=new EffectRegistry<Combatant[]>();
localEffects.register(createMinionCommandHandler(geometry?.strike?.turnOwnerId));
localEffects.register(createConstructFirstAidHandler(geometry?.strike));
localEffects.register(createWeaponParryHandler(geometry?.strike&&{encounterId:geometry.strike.encounter.id,turnOwnerId:geometry.strike.turnOwnerId}));
 localEffects.register(createEquipmentModeHandler(id=>registry.action(id),geometry?.strike?.turnOwnerId,geometry?.strike));
 localEffects.register(createEquipmentHandler(geometry,mutate));
localEffects.register(createManipulateSequenceHandler(geometry,mutate,id=>registry.action(id),(state,i)=>{
 const actor=actorFor(state,i.action.context.actorId),g=geometry?.strike;
 if(i.action.definition.id===RESUSCITATE)return nativeResuscitateEligible(state,i,g);
 if(i.action.definition.id===TREAT_POISON)return nativePoisonTreatmentEligible(state,i,g);
 if(i.action.definition.id===FIRST_AID)return nativeFirstAidEligible(state,i,g);
 if(i.action.definition.id===TREAT_CONDITION||i.action.definition.id===PREPARE_CONDITION)return nativeConditionTreatmentEligible(state,i,g);
 if(i.action.definition.id===CLEAN_PENALTY)return cleanPenaltyEligible(state,i.action.context.actorId,i.action.context.targetIds[0],g);
 if(i.action.definition.id===BATTLE_MEDICINE)return nativeBattleMedicineEligible(state,i,g);
 if(combatRepairIds.includes(i.action.definition.id))return combatRepairEligible(state,i.action.context.actorId,i.action.context.targetIds[0],i.action.definition.id,i.action.context.facts['repair.assured']===true,g);
 return i.action.definition.id===DOCKHAND_SWIG&&!!actor&&!!g&&!dockhandSwigIssue(actor,state,{encounterId:g.encounter.id,round:g.round},g.tileMap,geometry);
}));
localEffects.register(createCombatRepairHandler(geometry));
localEffects.register(createBattleMedicineHandler(geometry));
localEffects.register(createConditionTreatmentHandler(geometry));
localEffects.register(createFirstAidHandler(geometry));
localEffects.register(createPoisonTreatmentHandler(geometry));
localEffects.register(createResuscitateHandler(geometry));
localEffects.register(createPenaltyRecoveryHandler(geometry));
localEffects.register(createExploitHandler(geometry,mutate));
localEffects.register(createWandHandler(geometry,mutate));
localEffects.register(createChaliceHandler(geometry,mutate));
localEffects.register(createQuickDrawHandler(geometry,mutate));
localEffects.register(createReloadingStrikeHandler(geometry,mutate));
localEffects.register(createExemplarSparkHandler(geometry));
localEffects.register(createCircleHandler(geometry));
localEffects.register(createOverdriveHandler(geometry?.strike));
localEffects.register(createTauntHandler(geometry?.strike));
localEffects.register(composedClass.save.handler);
localEffects.register(composedClass.sharedRoll.contract.handler);
localEffects.register(composedClass.damage.contract.handler);
localEffects.register(createUnstableHandler(geometry?.strike));
localEffects.register(composedClass.condition.contract.handler);
localEffects.register(createCommanderTacticHandler(geometry?.strike,id=>registry.action(id)));
const rangedStart=createRangedStrikeStart(geometry,mutate,{[HEFT_CRATE]:(state,action)=>!!geometry?.strike&&!!readHeftCratePlan(state,action,geometry.strike),[ACTIVATE_OBJECT_ITEM]:(state,action)=>!!geometry?.strike&&objectItemReady(state,action,geometry.strike)});
const strikeWindows=geometry?.strike?createStrikeWindows(rangedStart.strikeGeometry!):undefined;
localEffects.register(createConditionTransitionHandler(id=>registry.action(id),(state,actionId,actorId,targetId,phase)=>{
  const actor=actorFor(state,actorId);
  if(actionId===GUARDIAN_TAUNT){
   const g=geometry?.strike,target=targetId?actorFor(state,targetId):undefined;
   return g?.turnOwnerId===actorId&&guardianTauntReady(actor,target,g.tileMap)?[]:[{code:'taunt-unavailable',ruleId:actionId,message:'Owned Taunt and enemy within 30 feet required'}];
  }
  if(actionId===DEVOTED_GUARDIAN||actionId===ACTIVATE_DEFENSES){
   const g=geometry?.strike,target=targetId&&actorFor(state,targetId);
   const valid=!!g&&!!actor&&g.turnOwnerId===actorId&&!!target&&
    (actionId===DEVOTED_GUARDIAN?devotedGuardianReady(actor,target)&&(phase==='execute'||actor.lastRaiseShieldAction===true):
      clockworkDefenseRecipient(state,actorId,target.id,g));
   return valid?[]:[{code:'condition-target-unavailable',ruleId:actionId,message:'Reviewed source, adjacent recipient and required action window unavailable'}];
  }
  if(actionId!==DOCKHAND_SWIG&&actionId!==WISP_FEED)return actionIssues(state,actionId,actorId);
  const g=geometry?.strike;
  const clock=g&&{encounterId:g.encounter.id,round:g.round};
  const issue=!actor||!g||!clock||g.turnOwnerId!==actorId?'Actor not on its turn':actionId===DOCKHAND_SWIG
   ?dockhandSwigIssue(actor,state,clock,g.tileMap,geometry):wispFeedIssue(actor,state,clock,g.tileMap);
  return issue?[{code:'condition-transition-unavailable',ruleId:actionId,message:issue}]:[];
 },conditionTransitionWeapon));
if(geometry?.strike){
 localEffects.register(reviewedOrdinaryHealing.contract.handler);
 localEffects.register(createAbilitySpendHandler(id=>registry.action(id),resourceSpendEligible,{encounterId:geometry.strike.encounter.id,round:geometry.strike.round},geometry.strike.turnOwnerId));
 localEffects.register(createPackSeekHandler(geometry.strike));
 localEffects.register(createOrdinaryAthleticsHandler(geometry.strike));
 localEffects.register(createEnemyRetchHandler(geometry.strike));
 localEffects.register(createStrikeFollowupHandler(geometry.strike));
 localEffects.register(createRadialFollowupHandler(geometry.strike));
 localEffects.register(createHeldTargetDamageHandler(geometry.strike));
 localEffects.register(createPairedActivityHandler(geometry.strike));
 localEffects.register(createBosunCommandHandler(geometry.strike));
 localEffects.register(createWeaponReadyHandler(id=>registry.action(id),reviewedReadinessWeapon,
  (state,actor,id,clock)=>id===GUARD_RELOAD?guardReloadIssue(actor,state,clock,geometry.strike!.tileMap):
   id===DOCKHAND_DRAW_BOTTLE?bottleDrawIssue(actor,state,clock,geometry.strike!.tileMap):
    npcRangedThreat(actor,state,geometry.strike!.tileMap)?'Reload reaction not migrated':publishedReloadIssue(actor,id,clock,geometry.strike!.encounter),
  {encounterId:geometry.strike.encounter.id,round:geometry.strike.round},geometry.strike.turnOwnerId));
 localEffects.register(createHeftCrateHandler(geometry.strike));
 localEffects.register(createObjectItemHandler(geometry.strike));
 localEffects.register(createTeleportHandler(geometry.strike));
 localEffects.register(createWispGoDarkHandler(geometry.strike));
 localEffects.register(createSkillDefenseHandler(geometry.strike));
}
localEffects.register({
 type:'strike.resolve',
 validate:(state,invocation)=>{
   const a=invocation.action.context;
   const weaponId=a.facts['strike.weaponId'];
   const issues=!geometry?.strike||typeof weaponId!=='string'||a.targetIds.length!==1?['Strike geometry or weapon unavailable']:
     strikePilotIssues(state,a.actorId,a.targetIds[0],weaponId,rangedStart.strikeGeometry!,'ordinary',(a.actionId===VICIOUS_SWING||a.actionId===INTIMIDATING_STRIKE)?2:1,false,a.actionId);
   if(a.actionId===STRIKE&&typeof weaponId==='string')issues.push(...rangedStart.issues(state,a.actorId,weaponId));
   if(a.facts['strike.invalidChoice']===true)issues.push('Invalid Strike choice');
   if(a.actionId===EXACTING_STRIKE){
     const actor=actorFor(state,a.actorId);
     if(!actor||!exactingStrikeAvailable(actor)||geometry?.strike?.turnOwnerId!==actor.id)issues.push('Exacting Strike requires an acquired feat, prior attack and own turn');
   }
   if(a.actionId===VICIOUS_SWING){
     const actor=actorFor(state,a.actorId);
     if(!actor||!viciousSwingAvailable(actor,actor.weapons.find(w=>w.id===weaponId))||geometry?.strike?.turnOwnerId!==actor.id)issues.push('Vicious Swing requires an acquired feat, melee weapon and unused Flourish on own turn');
   }
   if(a.actionId===INTIMIDATING_STRIKE){
     const actor=actorFor(state,a.actorId);
     if(!actor||!intimidatingStrikeAvailable(actor,actor.weapons.find(w=>w.id===weaponId))||geometry?.strike?.turnOwnerId!==actor.id)issues.push('Intimidating Strike requires an acquired feat and melee weapon on own turn');
   }
   if(a.actionId===SNAGGING_STRIKE){
     const actor=actorFor(state,a.actorId),target=actorFor(state,a.targetIds[0]);
     if(!actor||!snaggingStrikeAvailable(actor,target)||geometry?.strike?.turnOwnerId!==actor.id)issues.push('Snagging Strike requires an acquired feat, free hand and target within hand reach on own turn');
   }
   if(a.actionId===HUNTERS_AIM){
     const actor=actorFor(state,a.actorId);
     if(!actor||!huntersAimAvailable(actor,a.targetIds[0],actor.weapons.find(w=>w.id===weaponId))||
       combatActionRestrictions(actor,{id:HUNTERS_AIM,traits:['concentrate','attack']}).length||hasCondition(actor,'Raging'))
       issues.push("Hunter's Aim requires the acquired feat, a ranged weapon and current prey; the actor must be able to concentrate and Strike");
   }
   return issues.map(message=>({code:'unsupported-strike',ruleId:a.actionId,message,source:invocation.action.definition.source}));
 },
 begin:(state,invocation,random)=>{
   const a=invocation.action.context;
   if(!geometry?.strike||!a.instance)throw Error('Strike geometry unavailable');
   return strikeWindows!.begin(state,invocation.action,{instance:a.instance,targetId:a.targetIds[0],weaponId:String(a.facts['strike.weaponId']),...(typeof a.facts['strike.nonlethal']==='boolean'?{nonlethal:a.facts['strike.nonlethal']}:{}) ,...(typeof a.facts['strike.damageTypeChoice']==='string'?{damageTypeChoice:a.facts['strike.damageTypeChoice']}:{})},random);
 },
 resume:(state,invocation,continuation,decision,random)=>{
   if(!strikeWindows)throw Error('Strike continuation geometry unavailable');
   return strikeWindows.resume(state,invocation.action,continuation,decision,random);
 },
});
// Every action uses one effect registry; geometry-dependent handlers retain
// their own preflight requirements.
const movementHandler=createBoardMovementHandler(geometry);
localEffects.register(createStanceEnterHandler(geometry?.strike?.turnOwnerId));
localEffects.register(movementHandler);
if(geometry?.strike)localEffects.register(createEnemyEscapeActivity(geometry,mutate,movementHandler,registry.action(STRIDE)!));
localEffects.register(createRunningReloadHandler(geometry,mutate,movementHandler,{step:registry.action(STEP)!,stride:registry.action(STRIDE)!}));
localEffects.register(createSuddenChargeHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!));
localEffects.register(createRunUpJumpHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!));
localEffects.register(createAstralPounceHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!));
localEffects.register(createScamperHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!));
localEffects.register(createMoveThenActionHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!,id=>registry.action(id),()=>localEffects.ports(mutate),(actor,definition)=>doctorsVisitIds.includes(definition.id)&&!!ownedArchetypeGrant(actor,'doctorsVisitation')));
const effectPorts=localEffects.ports(mutate);
const riderOwner=geometry?.strike?.reviewedStrikeRiders;
const ports: ResolverPorts<Combatant[]> = {
  context: (state,d,r,_instance,phase)=>{
    const facts:Record<string,import('../core/contracts').Json>={};
    if(combatRepairIds.includes(d.id))facts['repair.assured']=r.choices?.assured===true;
    if((d.id===BATTLE_MEDICINE||d.id===DOCTORS_VISITATION)&&typeof r.choices?.dc==='number'&&(r.choices?.assured===undefined||typeof r.choices.assured==='boolean')){facts['medicine.dc']=r.choices.dc;facts['medicine.assured']=r.choices?.assured===true;}
    if((d.id===TREAT_CONDITION||d.id===DOCTORS_CONDITION_VISIT||d.id===PREPARE_CONDITION)&&typeof r.choices?.conditionId==='string')facts['medicine.conditionId']=r.choices.conditionId;
    if((d.id===FIRST_AID||d.id===DOCTORS_FIRST_AID_VISIT)&&(r.choices?.mode==='stabilize'||r.choices?.mode==='stop-bleeding')&&(r.choices.assured===undefined||typeof r.choices.assured==='boolean')){
      facts['medicine.firstAidMode']=r.choices.mode;facts['medicine.assured']=r.choices.assured===true;
    }
    if((d.id===TREAT_POISON||d.id===DOCTORS_POISON_VISIT)&&typeof r.choices?.instanceId==='string'&&(r.choices.assured===undefined||typeof r.choices.assured==='boolean')){facts['medicine.poisonInstance']=r.choices.instanceId;facts['medicine.assured']=r.choices.assured===true;}
    if(d.id===RESUSCITATE&&r.choices?.willing===true&&(r.choices.assured===undefined||typeof r.choices.assured==='boolean')){facts['medicine.willing']=true;facts['medicine.assured']=r.choices.assured===true;}
    if(doctorsVisitIds.includes(d.id)){
      if(typeof r.choices?.x==='number'&&typeof r.choices?.y==='number'){facts['activity.x']=r.choices.x;facts['activity.y']=r.choices.y;}
      if(r.choices?.path!==undefined)facts['activity.path']=r.choices.path;
      facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
      facts['trait.inEncounter']=true;
    }
    if(ordinaryAthleticsIds.includes(d.id)){
      facts['athletics.assured']=r.choices?.assured===true;
      if(r.choices?.weaponId!==undefined)facts['athletics.weaponId']=r.choices.weaponId;
      facts['trait.attackLocked']=!!actorFor(state,r.actorId)?.finisherUsed;
      facts['trait.affectedByMAP']=true;
      facts['trait.onOwnTurn']=state.some(c=>c.id===r.actorId&&actsOnOwnerTurn(c,geometry?.strike?.turnOwnerId));
    }
    if(d.traits.action?.some(t=>t.id==='concentrate')){
      const actor=actorFor(state,r.actorId);
      if(actor)facts['trait.raging']=hasCondition(actor,'Raging')&&!hasCondition(actor,'Moment of Clarity');
    }
    if(d.id===WEAPON_PARRY&&typeof r.choices?.weaponId==='string')facts['parry.weaponId']=r.choices.weaponId;
    if(combatStanceActionIds.includes(d.id)){
      const a=actorFor(state,r.actorId);
      facts['trait.inEncounter']=!!geometry?.strike;
      facts['trait.stanceAvailable']=!!a&&combatStancePlan(a,d.id,geometry?.strike?.turnOwnerId===a.id)?.ok===true;
    }
    if(d.id===SHIFT_IMMANENCE||d.id===NO_SCAR||d.id===MOMENT_UNENDING||d.id===CAPTIVATING_CHARM||d.id===CRASH_AGAINST_ME){
      const actor=actorFor(state,r.actorId),strike=geometry?.strike;
      if(typeof r.choices?.nextIkon==='string')facts['exemplar.nextIkon']=r.choices.nextIkon;
      if(r.choices?.epithetTargetId!==undefined)facts['exemplar.epithetTargetId']=r.choices.epithetTargetId;
      if(actor)facts['trait.raging']=hasCondition(actor,'Raging');
      if(d.id!==SHIFT_IMMANENCE)facts['trait.transcendenceAvailable']=!!actor&&!!strike&&!exemplarSparkIssue(actor,d.id,r.choices?.nextIkon,{encounterId:strike.encounter.id,round:strike.round},strike.turnOwnerId);
    }
    if(d.id===DRINK_CHALICE&&(r.choices?.mode==='sip'||r.choices?.mode==='drain'))facts['chalice.mode']=r.choices.mode;
    if(d.id===FLING_MAGIC){const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging');if(typeof r.choices?.boost==='boolean')facts['wand.boost']=r.choices.boost;if(r.choices?.damageType!==undefined)facts['wand.damageType']=r.choices.damageType;}
    if(d.id===PACK_SEEK||d.id===WISP_FEED||d.id===WISP_DARK){const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging');}
    if(d.id===ASTRAL_BLINK){for(const key of ['x','y'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['blink.'+key]=v;}const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging');}
    if(d.id===ACTIVATE_OBJECT_ITEM)objectItemFacts(r.choices,facts);
    if(d.id===HEFT_CRATE){for(const key of ['crateX','crateY','x','y'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['crate.'+key]=v;}}
    if(d.id===EXPLODE)facts['trait.unstableAvailable']=!explodeIssue(state,r.actorId,r.targetIds,geometry?.strike);
    if(d.id===TAUNT){if(r.choices?.tauntMode!==undefined)facts['guardian.tauntMode']=r.choices.tauntMode;const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging')&&!hasCondition(actor,'Moment of Clarity');}
    if(d.id===CIRCLE_OF_SPIRITS){
      if(typeof r.choices?.primaryApparition==='string')facts['animist.primary']=r.choices.primaryApparition;
      const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging')&&!hasCondition(actor,'Moment of Clarity');
    }
    if(commanderTacticIds.includes(d.id)){
      facts['commander.bannerConfirmed']=r.choices?.bannerConfirmed===true;
      const actor=actorFor(state,r.actorId);
      facts['trait.tacticAvailable']=!!actor&&geometry?.strike?.turnOwnerId===actor.id&&commanderPrepared(actor,d.id)&&commanderTacticBannerReady(actor,d.id)&&r.choices?.bannerConfirmed===true;
      if(Array.isArray(r.choices?.recipients))facts['commander.recipients']=r.choices.recipients;
    }
    if(d.id===BOSUN_COMMAND){
      if(r.choices?.mode==='attack'||r.choices?.mode==='speed')facts['command.mode']=r.choices.mode;
      const speaker=actorFor(state,r.actorId);
      if(speaker){
        // This reviewed spoken action uses the actual speaker's native
        // incapacity/language inventory. Deafened affects disruption, not production.
        facts['trait.canProduceRequiredSound']=!cannotAct(speaker)&&!!speaker.languages?.length;
        facts['trait.raging']=hasCondition(speaker,'Raging');
      }
    }
    if(d.id===GOBLIN_SONG||d.id===BON_MOT||d.id===FASCINATING_PERFORMANCE||d.id===CREATE_DIVERSION||d.id===DISTRACTING_PERFORMANCE){
      if(d.id===DISTRACTING_PERFORMANCE&&typeof r.choices?.observerRecipientId==='string')facts['observerGrant.recipientId']=r.choices.observerRecipientId;
      const singer=actorFor(state,r.actorId);
      if(singer){
        facts['trait.canProduceRequiredSound']=!cannotAct(singer)&&(singer.languages===undefined||singer.languages.length>0);
        facts['trait.raging']=hasCondition(singer,'Raging')&&!hasCondition(singer,'Moment of Clarity');
      }
    }
    if(d.effects.some(e=>e.type===EQUIPMENT_MODE_EFFECT)&&typeof r.choices?.weaponId==='string')facts['equipment.modeWeaponId']=r.choices.weaponId;
    if(d.id===SCAMPER){
      if(typeof r.choices?.x==='number')facts['scamper.x']=r.choices.x;
      if(typeof r.choices?.y==='number')facts['scamper.y']=r.choices.y;
    }
    const paired=pairedActivityIds.find(id=>pairedActionId(id)===d.id);
    if(paired){
      if(Array.isArray(r.choices?.weaponIds))facts['activity.weapons']=r.choices.weaponIds;
      if(paired==='published-strike-series'&&r.choices?.stepTargetIds!==undefined)facts['activity.stepTargets']=r.choices.stepTargetIds;
      facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
      facts['trait.inEncounter']=true;
    }
    if(d.id===ASTRAL_POUNCE){
      for(const key of ['firstX','firstY','secondX','secondY'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['activity.'+key]=v;}
      if(r.choices?.firstMode==='blink'||r.choices?.firstMode==='stride')facts['activity.firstMode']=r.choices.firstMode;
      if(typeof r.choices?.weaponId==='string')facts['activity.weaponId']=r.choices.weaponId;
    }
    if(d.id===LONG_JUMP){for(const key of ['x','y'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['jump.'+key]=v;}}
    if(d.id===SUDDEN_CHARGE){
      for(const key of ['firstX','firstY','secondX','secondY'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['activity.'+key]=v;}
      if(typeof r.choices?.weaponId==='string')facts['activity.weaponId']=r.choices.weaponId;
      facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
      facts['trait.inEncounter']=true;
    }
    if(d.id===RUNNING_RELOAD){
      if(typeof r.choices?.weaponId==='string')facts['activity.weaponId']=r.choices.weaponId;
      if(r.choices?.mode==='step'||r.choices?.mode==='stride')facts['activity.mode']=r.choices.mode;
      if(typeof r.choices?.x==='number'&&typeof r.choices?.y==='number'){facts['activity.x']=r.choices.x;facts['activity.y']=r.choices.y;}
    }
    if((d.id===QUICK_DRAW||d.id===RELOADING_STRIKE)&&typeof r.choices?.weaponId==='string')facts['activity.weaponId']=r.choices.weaponId;
    if(d.id===RELOADING_STRIKE&&typeof r.choices?.reloadId==='string')facts['activity.reloadId']=r.choices.reloadId;
    if(d.id===LIGHTNING_SWAP){
       if(Array.isArray(r.choices?.weaponIds)&&r.choices.weaponIds.every(id=>typeof id==='string'))facts['swap.weaponIds']=r.choices.weaponIds;
       if(typeof r.choices?.shield==='boolean')facts['swap.shield']=r.choices.shield;
       facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
       facts['trait.inEncounter']=true;
     }
     if(equipmentActionIds.some(id=>id===d.id)){
      if(r.choices?.kind==='item'&&typeof r.choices.itemId==='string'){facts['equipment.kind']='item';facts['equipment.itemId']=r.choices.itemId;}
       if(r.choices?.kind==='shield')facts['equipment.kind']='shield';
      if(r.choices?.kind==='implement')facts['equipment.kind']='implement';
      if(r.choices?.kind==='weapon'&&typeof r.choices.weaponId==='string'){facts['equipment.kind']='weapon';facts['equipment.weaponId']=r.choices.weaponId;if(typeof r.choices.diversionTargetId==='string')facts['equipment.diversionTargetId']=r.choices.diversionTargetId;if(r.choices.diversionTargetIds!==undefined)facts['equipment.diversionTargetIds']=r.choices.diversionTargetIds;if(r.choices.diversionMode!==undefined)facts['equipment.diversionMode']=r.choices.diversionMode;if(r.choices.coverMode!==undefined)facts['equipment.coverMode']=r.choices.coverMode;if(typeof r.choices.groundItemId==='string')facts['equipment.groundItemId']=r.choices.groundItemId;}
    }
    // Non-Strike Attack actions still need authoritative Finisher-lock facts.
    // Their handlers own the individual check/DC and MAP settlement.
    if(d.id===ENEMY_ESCAPE&&r.choices?.escapeStride===true)facts['escape.stride']=true;
    if(d.id===WOLF_WORRY||d.id===ENEMY_ESCAPE){
      const actor=actorFor(state,r.actorId);
      if(actor)facts['trait.attackLocked']=!!actor.finisherUsed;
    }
    if(d.id===STRIKE||d.id===EXACTING_STRIKE||d.id===HUNTERS_AIM||d.id===ASSISTING_SHOT||d.id===COMBAT_GRAB||d.id===COMBAT_ASSESSMENT||d.id===UNITED_ASSAULT||d.id===BRUTISH_SHOVE||d.id===DRAGGING_STRIKE||d.id===VICIOUS_SWING||d.id===INTIMIDATING_STRIKE||d.id===SNAGGING_STRIKE||d.id===LUNGE_STRIKE){
      if(d.id===HUNTERS_AIM){const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging');}
      if(typeof r.choices?.weaponId==='string')facts['strike.weaponId']=r.choices.weaponId;
      if(r.choices?.groundLanding!==undefined&&(!geometry||d.id!==STRIKE||physicalLandingChoiceIssue(actorFor(state,r.actorId),r.choices.weaponId,r.choices.groundLanding,geometry.encounter,geometry.tileMap)))facts['strike.invalidChoice']=true;
      if(r.choices?.damageType!==undefined){
        const actor=actorFor(state,r.actorId),weapon=actor?.weapons.find(w=>w.id===r.choices?.weaponId);
        const type=d.id===STRIKE&&actor?.side==='pc'&&weapon?versatileStrikeDamageType(weapon,r.choices.damageType):undefined;
        if(type)facts['strike.damageTypeChoice']=type;
        else facts['strike.invalidChoice']=true;
      }
      if(r.choices?.nonlethal!==undefined){
        if(d.id===STRIKE&&typeof r.choices.nonlethal==='boolean')facts['strike.nonlethal']=r.choices.nonlethal;
        else facts['strike.invalidChoice']=true;
      }
      facts['trait.onOwnTurn']=state.some(c=>c.id===r.actorId&&actsOnOwnerTurn(c,geometry?.strike?.turnOwnerId));
      facts['trait.affectedByMAP']=(d.id!==EXACTING_STRIKE&&d.id!==ASSISTING_SHOT&&d.id!==COMBAT_GRAB&&d.id!==BRUTISH_SHOVE&&d.id!==DRAGGING_STRIKE)||!!(actorFor(state,r.actorId)?.attacksThisTurn);
      if(d.id===VICIOUS_SWING||d.id===UNITED_ASSAULT)facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
      facts['trait.attackLocked']=!!actorFor(state,r.actorId)?.finisherUsed;
      facts['trait.inEncounter']=true;
    }
    if(movementActionIds.includes(d.id)){
      const x=r.choices?.x,y=r.choices?.y;
      if(geometry&&typeof x==='number'&&typeof y==='number'){
        const route=r.choices?.path;
        const path=Array.isArray(route)&&route.every(k=>typeof k==='string')?route as string[]:undefined;
        const plan=route!==undefined&&!path?{route:'rejected' as const,reason:'Invalid selected route'}:planGroundMovement(state,r.actorId,movementMode(d.id),x,y,geometry,path,r.choices?.assured===true,phase==='resolution',openingMoveProfile(d.id)?.stepDistance);
        const opener=openingMoveProfile(d.id),mover=actorFor(state,r.actorId);
        if(opener&&(!mover||!geometry.strike||plan.route!=='resolver'||!openingMoveDestination(state,mover,d.id,geometry.strike,x,y,plan.zFt))){facts['movement.route']='rejected';}else {
        facts['movement.route']=plan.route;
        if(plan.route==='resolver')Object.assign(facts,{'movement.x':plan.x,'movement.y':plan.y,'movement.z':plan.zFt,
          'movement.fromX':plan.fromX,'movement.fromY':plan.fromY,'movement.cost':plan.cost,'movement.path':plan.path,'movement.suppressReactions':plan.suppressReactions,...(plan.passedEnemyId?{'movement.passedEnemyId':plan.passedEnemyId}:{}),...(plan.assured?{'movement.assured':true}:{})});
        }
      }
    }
    const readState=geometry?.strike?.legacyDynamicStrike&&d.id===STRIKE?projectCombatReadState(state,geometry.strike.tileMap):state;
    const actor=actorFor(readState,r.actorId);
    const selectedTarget=r.targetIds.length===1?actorFor(readState,r.targetIds[0]):undefined;
    const projected=actor?combatContextOptions(actor,selectedTarget,(d.id===STRIKE||d.id===EXACTING_STRIKE||d.id===HUNTERS_AIM||d.id===ASSISTING_SHOT||d.id===COMBAT_GRAB||d.id===COMBAT_ASSESSMENT||d.id===UNITED_ASSAULT||d.id===BRUTISH_SHOVE||d.id===DRAGGING_STRIKE||d.id===VICIOUS_SWING||d.id===INTIMIDATING_STRIKE||d.id===SNAGGING_STRIKE||d.id===LUNGE_STRIKE)&&typeof facts['strike.weaponId']==='string'?facts['strike.weaponId']:undefined):undefined;
    return {actorId:r.actorId,targetIds:r.targetIds,actionId:d.id,source:d.source,traits:projected?.weaponTraits?{...d.traits,weapon:projected.weaponTraits}:d.traits,options:projected?.options??[],facts};
  },
  contribute: (_state, _d, context, phase) => contributeActionTraits(context, phase),
  validate:(state,action)=>validateBasicAction(state,action,geometry),
  pay:payBasicAction,
  mutate:(state,change)=>riderOwner?.ownsChange(change)?riderOwner.apply(state,change):mutate(state,change),
  ...(riderOwner?{settleLifecycle:riderOwner.settle}:{}),
  finalize:(initial,state,request,action)=>[
    ...planMidTurnStunSettlement(initial,state,geometry?.strike?.turnOwnerId,request,action.definition.source),
    ...planFirstActionExpiry(initial,state,request,action.definition.source,action.costs.filter(c=>c.resource==='actions').reduce((n,c)=>n+c.amount,0)),
    ...(openingMoveProfile(request.actionId)?[{id:request.id+':opening-spent',type:'action.spent',entityId:request.actorId,source:action.definition.source,data:{}}]:[])
  ],
  effectSupport:effectPorts.effectSupport,
  effectOutcomeSupport:effectPorts.effectOutcomeSupport,
  resolvePhased:effectPorts.resolvePhased,
  resumeResolution:effectPorts.resumeResolution,
  onStart:rangedStart.onStart,
  resumeStart:rangedStart.resumeStart,
  resolve: () => { throw Error('Registered effects are the only pilot executor'); },
};
return new ActionResolver(registry, ports, COMBAT_RULESET_VERSION);
}
