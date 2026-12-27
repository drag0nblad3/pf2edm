import {terrainConsumableDefinition} from './terrainConsumables';
import {diversionThenSneakDefinition} from './diversionThenSneak';
import {objectStrikeActivityDefinition} from './battlefieldObjectStrike';
import {innateSelfSizeDefinition} from './reviewedInnateSizeSpell';
import {clearDebrisDefinition} from './clearDebris';
import {hideDefinition} from './combatHide';
import {fanFeintDefinition} from './fanDancerFeint';
import {poisonToothDefinition} from './poisonTooth';
import {swimTogetherDefinition} from './swimTogether';
import {bloodNourishmentDefinition} from './bloodNourishment';
import {wrigglingRushDefinition} from './wrigglingRush';
import {animalShieldDefinition} from './animalShield';
import {drenchDefinition} from './areaFireExtinguish';
import {stealShadowDefinition} from './stealShadow';
import {wornUseDefinitions} from './wornUses';
import {monkStrikeDefinitions} from './monkStrikeActions';
import {monkDefenseDefinitions} from './monkDefenseActions';
import {wingBounceDefinition} from './wingBounce';
import {creatureFormDefinition} from './creatureForms';
import {mountDefinition} from './mountAction';
import {entreatDefinitions} from './entreatSpirit';
import {utilityDefinitions} from './minionCommand';
import {maskTransformDefinition} from './maskFamiliarAction';
import {reservoirRefillDefinition} from './strikeAffliction';
import {TUNNEL_WALL} from './fighterStances';
import {tranceActions} from './spiritTrance';
import {administerDefinition} from './recoveryActions';
import {revivifyingMutagenDefinition,regurgitateMutagenDefinition} from './revivifyingMutagen';
import {repelSource} from './armedDefense';
import {LONG_JUMP_LEAP,longJumpDefinition} from './runUpJump';
import {constructFirstAidDefinition} from './constructFirstAid';
import {medicDefinition,focusDefinition,restorativeDefinition,minionCommandDefinitions} from './minionCommand';
import {spiritCompanionDefinition} from './spiritCompanion';
import {explodeDefinition} from './inventorExplode';
import {tauntDefinition} from './guardianTauntAction';
import {overdriveDefinition} from './inventorOverdriveAction';
import {circleOfSpiritsDefinition} from './animistCircle';
import {commanderTacticDefinitions} from './commanderTactics';
import {radialFollowupDefinitions} from './radialStrikeFollowup';
import {guardianTauntDefinition} from './guardianTaunt';
import {weaponParryDefinition} from './weaponParryAction';
import { POINT_BLANK_STANCE, pointBlankSource, EVERSTAND_STANCE, everstandSource, AGILE_SHIELD_GRIP } from './fighterStances';
import { exploitDefinition, flingMagicDefinition, drinkChaliceDefinition } from './thaumaturgeActions';
import { classStanceDefinitions, STANCE_ENTER_EFFECT } from './classStanceActions';
import { l4ClassFeatActionDefinitions } from './l4ClassFeatActions';
import {AGILE_SHIELD_MODE,TURRET_MODE,equipmentModeAction} from './equipmentModeDefinitions';
import {bonMotDefinition,fascinatingPerformanceDefinition,dirtyTrickDefinition,noCauseForAlarmDefinition} from './socialSkillActions';
import {createDiversionDefinition,distractingPerformanceDefinition} from './createDiversion';
import {sustainTerrainDefinition} from './terrainSustain';
import {deathBlastDefinition} from './deathBlast';
import { goblinSongDefinition, catfolkDanceDefinition, graspingReachDefinition, scamperDefinition, monsterScamperDefinition, ancestryDefenseDefinitions, invigoratingMelodyDefinition, planeSteppingDashDefinition, elementalAssaultDefinition, howlingAspectDefinition, warpedReflectionDefinition, oniFormDefinition, radiantCircuitryDefinition, crystalLuminescenceDefinition, emitDefensiveOdorDefinition, suddenTerrorDefinition, terrifyingCroakDefinition, playDeadDefinition, decomposeDefinition, askTheBonesDefinition, danceOfTheMousedeerDefinition } from './ancestryActions';
import { batchAncestryActionDefinitions } from './ancestryActionsBatch';
import {finalSurgeDefinition} from './ownedDoseActivity';
import {staggeringFireDefinition} from './staggeringFire';
import {elbowBreakerDefinition} from './wrestlerElbowBreaker';
import {suplexDefinition} from './wrestlerSuplex';
import {scoutsChargeDefinition} from './scoutsCharge';
import {underhandedAssaultDefinition} from './underhandedAssault';
import {trailStrideDefinition} from './trailStride';
import {engulfDefinition} from './engulf';
import {rushDefinition} from './rush';
import {dustFormDefinition} from './dustForm';
import {landingPounceDefinition,landingStrikeDefinition} from './landingStrike';
import {creatureCloudDefinition} from './creatureCloud';
import { suddenChargeDefinition, beastChargeDefinition, authoredChargeDefinition, authoredScurryDefinition, defensiveAdvanceDefinition } from './suddenCharge';
import { runningReloadDefinition, touchAndGoDefinition } from './runningReload';
import { partingShotDefinition } from './partingShot';
import { maneuverFlurryDefinition } from './maneuverFlurry';
import { strikeIntoManeuverDefinitions } from './strikeIntoManeuver';
import { moveActivityDefinitions } from './moveActivities';
import { quickDrawDefinition,quickShotDefinition,brandishingDrawDefinition,riskyReloadDefinition,alchemicalShotDefinition } from './quickDraw';
import { desperatePrayerDefinition } from './desperatePrayer';
import { evenTheOddsDefinition } from './evenTheOdds';
import { bespellStrikesDefinitions } from './bespellStrikes';
import { raiseSymbolDefinition } from './raiseSymbol';
import {reloadingStrikeDefinition} from './reloadingStrike';
import {openingMoveDefinitions,openingMoveProfile} from './gunslingerOpeningMove';
import {TAP_INTO_BLOOD,tapIntoBloodDefinition} from './sorcererTapIntoBlood';
import {thrallActionDefinitions} from './thrallCommands';
import {exemplarSparkDefinitions} from './exemplarSpark';
import { equipmentActionDefinitions } from './equipmentActions';
import { clockworkDefenseDefinition } from './clockworkSoldier';
import { bosunCommandDefinition } from './bosunCommand';
import { packSeekDefinition } from './packAnimalSeek';
import {burrowDefinition} from './burrowMovement';
import {containmentActionDefinitions} from './internalContainmentActions';
import {enemyEscapeDefinition} from './enemyEscape';
import {enemyRetchDefinition} from './enemyRetch';
import { morayJawsDefinition } from './morayJaws';
import { bloodDrainDefinition, wolfWorryDefinition } from './monsterConstrict';
import { monsterGrabDefinition, improvedGrabDefinition } from './monsterGrab';
import {combatRepairDefinitions} from './combatRepair';
import {resuscitateDefinition} from './nativeResuscitate';
import {treatPoisonDefinition} from './nativePoisonTreatment';
import {firstAidDefinition} from './nativeFirstAid';
import {treatConditionDefinition,preventativeTreatmentDefinition} from './nativeConditionTreatment';
import {doctorsVisitationDefinition,doctorsConditionVisitDefinition,doctorsFirstAidVisitDefinition,doctorsPoisonVisitDefinition} from './medicActions';
import {battleMedicineDefinition} from './nativeBattleMedicine';
import {cleanPenaltyDefinition} from './compiledPenaltyInteract';
import {conditionInteractDefinition} from './conditionInteractRecovery';
import {ordinaryAthleticsDefinitions} from './ordinaryAthleticsActions';
import {ordinaryTacticalDefinitions} from './ordinaryTacticalActions';
import { wolfKnockdownDefinition, improvedKnockdownDefinition } from './packAnimals';
import { astralPounceDefinition } from './astralPounce';
import {jetDefinition} from './grindylowJet';
import { astralBlinkDefinition, innateTeleportDefinition } from './astralBlink';
import { heftCrateDefinition } from './dockhandHeftCrate';
import { objectItemDefinition } from './transformedObjectItems';
import { guardReloadDefinition } from './guardWeapons';
import { publishedReloadDefinitions } from './publishedReloadStock';
import { dockhandBottleDrawDefinition } from './dockhandBottle';
import { dockhandSwigDefinition,dockhandLooseSwigDefinition } from './dockhandSwig';
import { applyPoisonDefinition, poisonWeaponDefinition } from './injuryPoison';
import {snareDefinitions} from './snares';
import {surmountDefinition} from './forbiddenThoughtLock';
import {activateAffixedDefinition} from './affixedArmorActivation';
import { applyCoatingDefinitions } from './itemCoating';
import { activateAmmunitionDefinitions } from './ammunitionActivation';
import { meddlingFuturesDefinition } from './meddlingFutures';
import { personOfInterestDefinition } from './personOfInterest';
import { wispFeedDefinition, wispGoDarkDefinition } from './wispAbilities';
import { pairedActivityIds, pairedActivityDefinition } from './pairedActivities';
import { STRIKE, EXACTING_STRIKE, HUNTERS_AIM, UNITED_ASSAULT, COMBAT_ASSESSMENT, BRUTISH_SHOVE, DRAGGING_STRIKE, SLEEK_REPOSITION, COMBAT_GRAB, ASSISTING_SHOT, VICIOUS_SWING, INTIMIDATING_STRIKE, LEECH_CLIP, SNAGGING_STRIKE, LUNGE_STRIKE, strikeSource } from './atomicStrike';
import {strikeVariantDefinitions} from './strikeVariants';
import {CONFIDENT_FINISHER,UNBALANCING_FINISHER,RETREATING_FINISHER,confidentFinisherSource,unbalancingFinisherSource,retreatingFinisherSource} from './swashbucklerFinishers';
import { type BoardMoveMode } from './groundMovement';
import type { Combatant } from '../../../types/pf2e';
import { cannotAct, hasCondition, isShieldBroken } from '../../combatEngine';
import type { ActionDefinition, ActionRequest } from '../core/contracts';
import { RuleRegistry } from '../core/ruleRegistry';
import {conditionTransition} from './conditionTransitionDefinitions';
import { creatureDistanceFt } from '../combat/gridGeometry';
import { acquiredClassFeat } from '../../playerClassFeatOwnership';

export const DEVOTED_GUARDIAN='feat:devoted-guardian';
export const devotedSource={id:DEVOTED_GUARDIAN,kind:'feat',name:'Devoted Guardian'} as const;
export function devotedGuardianReady(actor:Combatant|undefined,target:Combatant|undefined){
 return !!actor&&!!target&&actor.id!==target.id&&actor.side==='pc'&&!target.defeated&&
  (target.side!=='enemy')&&!cannotAct(actor)&&!!actor.shield&&actor.shieldHeld===true&&!isShieldBroken(actor.shield)&&hasCondition(actor,'Shield Raised')&&
  creatureDistanceFt(actor,target)<=5&&actor.level>=2&&!!actor.feats?.some(f=>f.name.trim().toLowerCase()==='devoted guardian'&&f.level<=actor.level);
}
export const ANOINT_ALLY='feat:anoint-ally';
export const anointSource={id:ANOINT_ALLY,kind:'feat',name:'Anoint Ally'} as const;
/** Anoint Ally (PC2): blood rune on an adjacent ally for 1 minute. */
export function anointAllyReady(actor:Combatant|undefined,target:Combatant|undefined){
 return !!actor&&!!target&&actor.id!==target.id&&!target.defeated&&target.side===actor.side&&!cannotAct(actor)&&
  creatureDistanceFt(actor,target)<=5&&acquiredClassFeat(actor,'sorcerer','anoint ally',2);
}
export const RAISE_SHIELD = 'basic:raise-shield';
export const STAND = 'basic:stand';
export const KIP_UP = 'feat:kip-up';
export const kipUpSource={id:'feats:gBSPbQRXdagZTUwY',kind:'feat',name:'Kip Up'} as const;
export const STEP='basic:step', STRIDE='basic:stride', FLY='basic:fly', SWIM='basic:swim', CRAWL='basic:crawl', TUMBLE='basic:tumble', CLIMB='basic:climb', SNEAK='basic:sneak', LEAP='basic:leap', QUICK_JUMP='activity:quick-jump';
export const movementMode=(id:string):BoardMoveMode=>openingMoveProfile(id)?.mode??(id===STEP||id===TAP_INTO_BLOOD?'step':id===FLY?'fly':id===SWIM?'swim':id===CRAWL?'crawl':id===TUMBLE?'tumble':id===CLIMB?'climb':id===SNEAK?'sneak':id===LEAP?'leap':id===QUICK_JUMP?'quick_jump':id===LONG_JUMP_LEAP?'long_jump':'stride');
export const movementActionIds=()=>[STEP,STRIDE,FLY,SWIM,CRAWL,TUMBLE,CLIMB,SNEAK,LEAP,QUICK_JUMP,TAP_INTO_BLOOD,...openingMoveDefinitions.map(d=>d.id)] as readonly string[];
export const source = { id: RAISE_SHIELD, kind: 'basic', name: 'Raise a Shield' } as const;
const definition: ActionDefinition = {
  id: RAISE_SHIELD, source, automation: 'automated', traits: { action: [] },
  costs: [{ id: 'raise-shield:action', resource: 'actions', amount: 1 }],
  exceptions:[{id:'shield:hefty-cost',source,domain:'cost',targetRuleId:'raise-shield:action',priority:1,predicate:{fact:'shield.hefty-cost',equals:true},operation:{type:'replace',value:2}}],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [conditionTransition('raise-shield:benefit',{operation:'apply',name:'Shield Raised',rounds:1})],
};

export function fighterShieldGripRequest(id:string,actorId:string,stance:boolean):ActionRequest{return {id,actorId,actionId:stance?EVERSTAND_STANCE:AGILE_SHIELD_GRIP,targetIds:[]};}
export function pointBlankStanceRequest(id:string,actorId:string):ActionRequest{return {id,actorId,actionId:POINT_BLANK_STANCE,targetIds:[]};}
export const DUELING_PARRY='feat:dueling-parry';
export const parrySource={id:DUELING_PARRY,kind:'feat',name:'Dueling Parry'} as const;
export const TWIN_PARRY='feat:twin-parry';
export const twinParrySource={id:'feats:Y8LHfkzGyOhPlUou',kind:'feat',name:'Twin Parry'} as const;
export const EXTRAVAGANT_PARRY='feat:extravagant-parry';
export const extravagantParrySource={id:'feats:WcY7H7mRiK2VDquV',kind:'feat',name:'Extravagant Parry'} as const;
export const standSource = { id: STAND, kind: 'basic', name: 'Stand' } as const;
export function duelingParryRequest(id:string,actorId:string):ActionRequest{
 return {id,actorId,actionId:DUELING_PARRY,targetIds:[]};
}
export function extravagantParryRequest(id:string,actorId:string):ActionRequest{
 return {id,actorId,actionId:EXTRAVAGANT_PARRY,targetIds:[]};
}
export function twinParryRequest(id:string,actorId:string):ActionRequest{
 return {id,actorId,actionId:TWIN_PARRY,targetIds:[]};
}

let basicRegistry:RuleRegistry|undefined;
/** Build the single action inventory on first use, after imported action modules
 * finish evaluating. Do not introduce a second registry or eagerly read cyclic imports. */
export function getBasicCombatRegistry():RuleRegistry{
 if(basicRegistry)return basicRegistry;
 const registry=new RuleRegistry();
 registry.registerAction(definition);
 for(const d of wornUseDefinitions)registry.registerAction(d);
 registry.registerAction({...definition,id:TUNNEL_WALL,source:{kind:'feat',id:TUNNEL_WALL,name:'Tunnel Wall'},
  costs:[{id:TUNNEL_WALL+':cost',resource:'actions',amount:1}],
  effects:[conditionTransition(TUNNEL_WALL+':shield',{operation:'apply',name:'Shield Raised',rounds:1})]});
 registry.registerAction(constructFirstAidDefinition);
 for(const command of minionCommandDefinitions)registry.registerAction(command);
 registry.registerAction(spiritCompanionDefinition);
 for(const definition of entreatDefinitions)registry.registerAction(definition);
 registry.registerAction(weaponParryDefinition);
 for(const action of ordinaryAthleticsDefinitions)registry.registerAction(action);
 for(const action of ordinaryTacticalDefinitions)registry.registerAction(action);
 registry.registerAction(cleanPenaltyDefinition);
 registry.registerAction(conditionInteractDefinition);
 registry.registerAction(clearDebrisDefinition);
 for(const action of combatRepairDefinitions)registry.registerAction(action);
 registry.registerAction(guardianTauntDefinition);
 registry.registerAction(battleMedicineDefinition);
 registry.registerAction(doctorsVisitationDefinition);
 registry.registerAction(doctorsConditionVisitDefinition);
 registry.registerAction(treatConditionDefinition);
 registry.registerAction(preventativeTreatmentDefinition);
 registry.registerAction(administerDefinition);
 registry.registerAction(revivifyingMutagenDefinition);
 registry.registerAction(regurgitateMutagenDefinition);
 registry.registerAction(firstAidDefinition);
 registry.registerAction(treatPoisonDefinition);
 registry.registerAction(resuscitateDefinition);
 registry.registerAction(doctorsPoisonVisitDefinition);
 registry.registerAction(doctorsFirstAidVisitDefinition);
 registry.registerAction({id:DEVOTED_GUARDIAN,source:devotedSource,automation:'automated',traits:{action:[]},
  costs:[{id:DEVOTED_GUARDIAN+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[conditionTransition(DEVOTED_GUARDIAN+':ward',{operation:'grant-target',name:'Devoted Guardian',rounds:1,recipient:'selected',sourceTag:'origin',exclusive:'replace',value:'held-shield-protection'})]});
  registry.registerAction({id:ANOINT_ALLY,source:anointSource,automation:'automated',traits:{action:[{id:'manipulate'},{id:'sorcerer'}]},
  costs:[{id:ANOINT_ALLY+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[conditionTransition(ANOINT_ALLY+':rune',{operation:'grant-target',name:'Anointed',rounds:10,recipient:'selected',sourceTag:'origin',exclusive:'replace',value:1})]});
  registry.registerAction({id:EVERSTAND_STANCE,source:everstandSource,automation:'automated',traits:{action:[{id:'stance'}]},
  costs:[{id:EVERSTAND_STANCE+':action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:EVERSTAND_STANCE+':activate',type:STANCE_ENTER_EFFECT,data:{stanceId:EVERSTAND_STANCE}}]});
  registry.registerAction(equipmentModeAction(AGILE_SHIELD_MODE));
  registry.registerAction(equipmentModeAction(TURRET_MODE));
  registry.registerAction({id:POINT_BLANK_STANCE,source:pointBlankSource,automation:'automated',traits:{action:[{id:'stance'}]},
  costs:[{id:POINT_BLANK_STANCE+':action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:POINT_BLANK_STANCE+':activate',type:STANCE_ENTER_EFFECT,data:{stanceId:POINT_BLANK_STANCE}}]});
 for(const d of classStanceDefinitions)registry.registerAction(d);
 for(const action of tranceActions)registry.registerAction(action);
 registry.registerAction({id:repelSource.id,source:repelSource,automation:'automated',traits:{action:[{id:'concentrate'}]},
  costs:[{id:repelSource.id+':action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},
  effects:[conditionTransition(repelSource.id+':benefit',{operation:'apply',name:repelSource.name,rounds:1})]});
 for(const definition of [...monkDefenseDefinitions,...monkStrikeDefinitions])registry.registerAction(definition);
 registry.registerAction({id:DUELING_PARRY,source:parrySource,automation:'automated',traits:{action:[]},
  costs:[{id:DUELING_PARRY+':action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},
  effects:[conditionTransition(DUELING_PARRY+':benefit',{operation:'apply',name:'Dueling Parry',rounds:1,weapon:'selected-melee'})]});
 registry.registerAction({id:TWIN_PARRY,source:twinParrySource,automation:'automated',traits:{action:[]},
  costs:[{id:TWIN_PARRY+':action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},
  effects:[conditionTransition(TWIN_PARRY+':benefit',{operation:'apply',name:'Twin Parry',rounds:1})]});
 registry.registerAction({id:EXTRAVAGANT_PARRY,source:extravagantParrySource,automation:'automated',traits:{action:[{id:'swashbuckler'}]},
  costs:[{id:EXTRAVAGANT_PARRY+':action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},
  effects:[conditionTransition(EXTRAVAGANT_PARRY+':benefit',{operation:'apply',name:'Extravagant Parry',rounds:1})]});
 registry.registerAction({
   id: STAND, source: standSource, automation: 'automated', traits: { action: [{id:'move'}] },
   costs: [{id:'stand:action',resource:'actions',amount:1}],
   target: {min:0,max:0,kind:'self'},
   effects: [conditionTransition('stand:benefit',{operation:'remove',names:['Prone','Taking Cover','Collapsed']}),{id:'stand:reactions',type:'action.stationary-move-window',data:{}}],
 });
 registry.registerAction({id:KIP_UP,source:kipUpSource,automation:'automated',traits:{action:[{id:'move'}]},
  costs:[],target:{min:0,max:0,kind:'self'},effects:[conditionTransition(KIP_UP+':benefit',{operation:'remove',names:['Prone','Taking Cover']})]});
 for(const [id,name] of [[STEP,'Step'],[STRIDE,'Stride'],[FLY,'Fly'],[SWIM,'Swim'],[CRAWL,'Crawl'],[TUMBLE,'Tumble Through'],[CLIMB,'Climb'],[SNEAK,'Sneak'],[LEAP,'Leap'],[QUICK_JUMP,'Quick Jump']] as const){
   registry.registerAction({id,source:{id,kind:'basic',name},automation:'automated',traits:{action:[{id:'move'}]},
     costs:[{id:id+':action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},
     effects:[{id:id+':movement',type:'ground.move',data:{}}]});
 }
 registry.registerAction({id:STRIKE,source:strikeSource,automation:'automated',traits:{action:[{id:'attack'}]},
  costs:[{id:'strike:action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
  effects:[{id:'strike:resolve',type:'strike.resolve',data:{}}]});
 registry.registerAction({id:EXACTING_STRIKE,source:{id:EXACTING_STRIKE,kind:'feat',name:'Exacting Strike'},automation:'automated',traits:{action:[{id:'attack'},{id:'press'}]},
  costs:[{id:EXACTING_STRIKE+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
  effects:[{id:EXACTING_STRIKE+':resolve',type:'strike.resolve',data:{}}]});
 registry.registerAction({id:UNITED_ASSAULT,source:{id:UNITED_ASSAULT,kind:'feat',name:'United Assault'},automation:'automated',traits:{action:[{id:'attack'},{id:'flourish'}]},
  costs:[{id:UNITED_ASSAULT+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:UNITED_ASSAULT+':resolve',type:'strike.resolve',data:{}}]});
  registry.registerAction({id:COMBAT_ASSESSMENT,source:{id:COMBAT_ASSESSMENT,kind:'feat',name:'Combat Assessment'},automation:'automated',traits:{action:[{id:'attack'}]},
  costs:[{id:COMBAT_ASSESSMENT+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:COMBAT_ASSESSMENT+':resolve',type:'strike.resolve',data:{}}]});
  for(const [id,name] of [[BRUTISH_SHOVE,'Brutish Shove'],[DRAGGING_STRIKE,'Dragging Strike'],[SLEEK_REPOSITION,'Sleek Reposition']] as const)
   registry.registerAction({id,source:{id,kind:'feat',name},automation:'automated',traits:{action:[{id:'attack'},{id:'press'}]},
    costs:[{id:id+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:id+':resolve',type:'strike.resolve',data:{}}]});
  registry.registerAction({id:COMBAT_GRAB,source:{id:COMBAT_GRAB,kind:'feat',name:'Combat Grab'},automation:'automated',traits:{action:[{id:'attack'},{id:'press'}]},
  costs:[{id:COMBAT_GRAB+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
  effects:[{id:COMBAT_GRAB+':resolve',type:'strike.resolve',data:{}}]});
  registry.registerAction({id:ASSISTING_SHOT,source:{id:ASSISTING_SHOT,kind:'feat',name:'Assisting Shot'},automation:'automated',traits:{action:[{id:'attack'},{id:'press'}]},
  costs:[{id:ASSISTING_SHOT+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
  effects:[{id:ASSISTING_SHOT+':resolve',type:'strike.resolve',data:{}}]});
  registry.registerAction({id:VICIOUS_SWING,source:{id:VICIOUS_SWING,kind:'feat',name:'Vicious Swing'},automation:'automated',traits:{action:[{id:'attack'},{id:'flourish'}]},
  costs:[{id:VICIOUS_SWING+':action',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature'},
  effects:[{id:VICIOUS_SWING+':resolve',type:'strike.resolve',data:{}}]});
 registry.registerAction({id:INTIMIDATING_STRIKE,source:{id:'feats:lkcM4V3VDAtjlR9P',kind:'feat',name:'Intimidating Strike'},automation:'automated',traits:{action:[{id:'attack'},{id:'fear'},{id:'emotion'},{id:'mental'}]},
  costs:[{id:INTIMIDATING_STRIKE+':action',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature'},
  effects:[{id:INTIMIDATING_STRIKE+':resolve',type:'strike.resolve',data:{}}]});
 registry.registerAction({id:LEECH_CLIP,source:{id:LEECH_CLIP,kind:'feat',name:'Leech-Clip'},automation:'automated',traits:{action:[{id:'attack'}]},
  costs:[{id:LEECH_CLIP+':action',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature'},
  effects:[{id:LEECH_CLIP+':resolve',type:'strike.resolve',data:{}}]});
 registry.registerAction({id:SNAGGING_STRIKE,source:{id:'feats:mWCiu9Hl1WxajSLa',kind:'feat',name:'Snagging Strike'},automation:'automated',traits:{action:[{id:'attack'}]},
  costs:[{id:SNAGGING_STRIKE+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
  effects:[{id:SNAGGING_STRIKE+':resolve',type:'strike.resolve',data:{}}]});
 for(const definition of strikeVariantDefinitions)registry.registerAction(definition);
 for(const [id,source] of [[CONFIDENT_FINISHER,confidentFinisherSource],[UNBALANCING_FINISHER,unbalancingFinisherSource],[RETREATING_FINISHER,retreatingFinisherSource]] as const)
  registry.registerAction({id,source,automation:'automated',traits:{action:[{id:'attack'},{id:'finisher'},{id:'swashbuckler'}]},
   costs:[{id:id+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
   effects:[{id:id+':resolve',type:'strike.resolve',data:{}}]});
 registry.registerAction({id:LUNGE_STRIKE,source:{id:'feats:rTkr1EqpAN6YtnAh',kind:'feat',name:'Lunge (Strike)'},automation:'automated',traits:{action:[{id:'attack'}]},
  costs:[{id:LUNGE_STRIKE+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
  effects:[{id:LUNGE_STRIKE+':resolve',type:'strike.resolve',data:{}}]});
 registry.registerAction({id:HUNTERS_AIM,source:{id:HUNTERS_AIM,kind:'feat',name:"Hunter's Aim"},automation:'automated',traits:{action:[{id:'concentrate'}]},
  costs:[{id:HUNTERS_AIM+':action',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature'},
  effects:[{id:HUNTERS_AIM+':resolve',type:'strike.resolve',data:{}}]});
 for(const id of pairedActivityIds)registry.registerAction(pairedActivityDefinition(id));
 for(const definition of equipmentActionDefinitions)registry.registerAction(definition);
 registry.registerAction(exploitDefinition);
 registry.registerAction(flingMagicDefinition);
 registry.registerAction(drinkChaliceDefinition);
 registry.registerAction(quickDrawDefinition);
 registry.registerAction(riskyReloadDefinition);
 registry.registerAction(alchemicalShotDefinition);
 registry.registerAction(quickShotDefinition);
 registry.registerAction(brandishingDrawDefinition);
 registry.registerAction(desperatePrayerDefinition);
 registry.registerAction(evenTheOddsDefinition);
 for(const d of bespellStrikesDefinitions)registry.registerAction(d);
 registry.registerAction(raiseSymbolDefinition);
 registry.registerAction(reloadingStrikeDefinition);
 registry.registerAction(circleOfSpiritsDefinition);
 registry.registerAction(overdriveDefinition);
 registry.registerAction(tauntDefinition);
 registry.registerAction(explodeDefinition);
 for(const definition of openingMoveDefinitions)registry.registerAction(definition);
 registry.registerAction(tapIntoBloodDefinition);
 for(const definition of thrallActionDefinitions)registry.registerAction(definition);
 for(const definition of exemplarSparkDefinitions)registry.registerAction(definition);
 for(const definition of commanderTacticDefinitions)registry.registerAction(definition);
 registry.registerAction(runningReloadDefinition);
 registry.registerAction(touchAndGoDefinition);
 registry.registerAction(partingShotDefinition);
 registry.registerAction(maneuverFlurryDefinition);
 for(const definition of strikeIntoManeuverDefinitions)registry.registerAction(definition);
 for(const definition of moveActivityDefinitions)registry.registerAction(definition);
 registry.registerAction(suddenChargeDefinition);
 registry.registerAction(authoredChargeDefinition);
 registry.registerAction(authoredScurryDefinition);
 registry.registerAction(trailStrideDefinition);
 registry.registerAction(engulfDefinition);
 registry.registerAction(rushDefinition);
 registry.registerAction(dustFormDefinition);
 registry.registerAction(landingStrikeDefinition);
 registry.registerAction(landingPounceDefinition);
 registry.registerAction(creatureCloudDefinition);
 registry.registerAction(defensiveAdvanceDefinition);
 registry.registerAction(beastChargeDefinition);
 registry.registerAction(scoutsChargeDefinition);
 registry.registerAction(underhandedAssaultDefinition);
 registry.registerAction(diversionThenSneakDefinition);
 registry.registerAction(fanFeintDefinition);
 registry.registerAction(wingBounceDefinition);
 registry.registerAction(suplexDefinition);
 registry.registerAction(elbowBreakerDefinition);
 registry.registerAction(staggeringFireDefinition);
 registry.registerAction(finalSurgeDefinition);
 registry.registerAction(wrigglingRushDefinition);
 registry.registerAction(swimTogetherDefinition);
 registry.registerAction(poisonToothDefinition);
 registry.registerAction(longJumpDefinition);
 registry.registerAction(bosunCommandDefinition);
 registry.registerAction(clockworkDefenseDefinition);
 registry.registerAction(animalShieldDefinition);
 registry.registerAction(dockhandSwigDefinition);
 registry.registerAction(applyPoisonDefinition);
 registry.registerAction(poisonWeaponDefinition);
 for(const d of applyCoatingDefinitions)registry.registerAction(d);
 for(const definition of activateAmmunitionDefinitions)registry.registerAction(definition);
 registry.registerAction(activateAffixedDefinition);
 registry.registerAction(meddlingFuturesDefinition);
 registry.registerAction(personOfInterestDefinition);
 registry.registerAction(dockhandLooseSwigDefinition);
 registry.registerAction(dockhandBottleDrawDefinition);
 registry.registerAction(guardReloadDefinition);
 for(const d of publishedReloadDefinitions)registry.registerAction(d);
 registry.registerAction(reservoirRefillDefinition);
 registry.registerAction(heftCrateDefinition);
 registry.registerAction(objectStrikeActivityDefinition);
 registry.registerAction(objectItemDefinition);
 registry.registerAction(astralBlinkDefinition);
 registry.registerAction(innateTeleportDefinition);
 registry.registerAction(innateSelfSizeDefinition);
 registry.registerAction(jetDefinition);
 registry.registerAction(astralPounceDefinition);
 registry.registerAction(wolfKnockdownDefinition);
 registry.registerAction(improvedKnockdownDefinition);
 registry.registerAction(monsterGrabDefinition);
 registry.registerAction(stealShadowDefinition);
 for(const d of radialFollowupDefinitions)registry.registerAction(d);
 registry.registerAction(improvedGrabDefinition);
 registry.registerAction(bloodDrainDefinition);
 registry.registerAction(bloodNourishmentDefinition);
 registry.registerAction(wolfWorryDefinition);
 registry.registerAction(morayJawsDefinition);
 registry.registerAction(packSeekDefinition);
 registry.registerAction(hideDefinition);
 registry.registerAction(medicDefinition);
 registry.registerAction(restorativeDefinition);
 for(const def of utilityDefinitions)registry.registerAction(def);
 registry.registerAction(mountDefinition);
 registry.registerAction(creatureFormDefinition);
 registry.registerAction(maskTransformDefinition);
 registry.registerAction(focusDefinition);
 registry.registerAction(enemyEscapeDefinition);
 for(const d of containmentActionDefinitions)registry.registerAction(d);
 registry.registerAction(burrowDefinition);
 registry.registerAction(enemyRetchDefinition);
 registry.registerAction(wispFeedDefinition);
 registry.registerAction(wispGoDarkDefinition);
 registry.registerAction(goblinSongDefinition);
 registry.registerAction(bonMotDefinition);
 registry.registerAction(dirtyTrickDefinition);
 registry.registerAction(createDiversionDefinition);
  registry.registerAction(distractingPerformanceDefinition);
 registry.registerAction(fascinatingPerformanceDefinition);
 registry.registerAction(noCauseForAlarmDefinition);
 registry.registerAction(catfolkDanceDefinition);
 registry.registerAction(graspingReachDefinition);
 registry.registerAction(scamperDefinition);
 registry.registerAction(monsterScamperDefinition);
 registry.registerAction(invigoratingMelodyDefinition);
 registry.registerAction(planeSteppingDashDefinition);
 registry.registerAction(elementalAssaultDefinition);
 registry.registerAction(howlingAspectDefinition);
 registry.registerAction(warpedReflectionDefinition);
 registry.registerAction(oniFormDefinition);
 registry.registerAction(radiantCircuitryDefinition);
 registry.registerAction(crystalLuminescenceDefinition);
 registry.registerAction(emitDefensiveOdorDefinition);
 registry.registerAction(suddenTerrorDefinition);
 registry.registerAction(terrifyingCroakDefinition);
 registry.registerAction(playDeadDefinition);
 registry.registerAction(decomposeDefinition);
 registry.registerAction(askTheBonesDefinition);
 registry.registerAction(danceOfTheMousedeerDefinition);
 for(const definition of ancestryDefenseDefinitions)registry.registerAction(definition);
 for(const definition of batchAncestryActionDefinitions)registry.registerAction(definition);
 registry.registerAction(sustainTerrainDefinition);
 registry.registerAction(deathBlastDefinition);

 registry.registerAction(drenchDefinition);

 registry.registerAction(terrainConsumableDefinition);
 for(const d of snareDefinitions)registry.registerAction(d);
 registry.registerAction(surmountDefinition);
 for(const def of l4ClassFeatActionDefinitions)registry.registerAction(def);
 basicRegistry=registry;
 return registry;
}
