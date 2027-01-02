import {SILO_CROP} from './bellflowerCrop';
import {thrallsNear} from './thrallLifecycle';
import {justUnleashed} from './psychicPsyche';
import {MANEUVER_FLURRY} from './maneuverFlurry';
import {strikeIntoManeuver} from './strikeIntoManeuver';
import {wornUseActionIds} from './wornUses';
import {TERRAIN_CONSUMABLE} from './terrainConsumableSources';
import {DIVERSION_THEN_SNEAK} from './diversionThenSneak';
import {looseConsumableTag} from './unattendedItems';
import {OBJECT_STRIKE_ACTIVITY,LADDER,STRIKE_WALL} from './battlefieldObjectStrike';
import {isBalanceFailureChoice} from './terrainBalance';
import {criticalChoice} from './criticalSpecializationFollowups';
import {pressMoveChoice} from './strikePressMovement';
import {FAN_FEINT} from './fanDancerFeint';
import {SWIM_TOGETHER} from './swimTogether';
import {WRIGGLING_RUSH} from './wrigglingRush';
import {monkStrikeIds} from './monkStrikeActions';
import {DIRTY_TRICK} from './socialSkillActions';
import {WING_BOUNCE} from './wingBounce';
import {MOUNT} from './mountAction';
import {familiarItemIds} from './familiarItemIds';
import {RECOVER_CONDITION_INTERACT} from './conditionInteractRecovery';
import {FINAL_SURGE} from './ownedDoseActivity';
import {MONSTER_SCAMPER} from './publishedScamper';
import {combatRepairIds} from './combatRepair';
import {RESUSCITATE} from './nativeResuscitate';
import {TREAT_POISON} from './nativePoisonTreatment';
import {FIRST_AID,isAidMode} from './nativeFirstAid';
import {TREAT_CONDITION, PREPARE_CONDITION} from './nativeConditionTreatment';
import {DOCTORS_VISITATION, DOCTORS_CONDITION_VISIT, DOCTORS_FIRST_AID_VISIT, DOCTORS_POISON_VISIT, doctorsVisitIds} from './medicActions';
import {BATTLE_MEDICINE} from './nativeBattleMedicine';
import {LONG_JUMP} from './runUpJump';
import {actsOnOwnerTurn} from './constructCompanion';
import {versatileStrikeDamageType} from '../traits/weaponProfile';
import {EXPLODE} from './inventorInnovation';
import {explodeIssue,innovationLine} from './inventorExplode';
import {unstableBinding} from './inventorUnstable';
import {TAUNT} from './guardianActions';
import {CIRCLE_OF_SPIRITS} from './animistCircle';
import {commanderTacticIds, commanderPrepared, commanderTacticBannerReady} from './commanderTactics';
import {hasRagingIntimidation} from '../../playerBarbarianRules';
import {ordinaryAthleticsIds} from './ordinaryAthleticsActions';
import {WEAPON_PARRY} from '../traits/weaponParry';
import {projectSpellAuras} from './combatReadProjection';
import {EQUIPMENT_MODE_EFFECT} from './equipmentModeDefinitions';
import {FLING_MAGIC, DRINK_CHALICE} from './thaumaturgeActions';
import {combatStanceActionIds, combatStancePlan} from './classStanceActions';
import {L4_CLASS_FEAT_ACTION_SPECS} from './l4ClassFeatActionSpecs';
import {DISTURBING_KNOWLEDGE,BON_MOT, FASCINATING_PERFORMANCE} from './socialSkillActions';
import {CREATE_DIVERSION, DISTRACTING_PERFORMANCE} from './createDiversion';
import {GOBLIN_SONG, SCAMPER, INVIGORATING_MELODY, PLANE_STEPPING_DASH, ELEMENTAL_ASSAULT, TERRIFYING_CROAK, ASK_THE_BONES} from './ancestryActions';
import {batchAncestryActionIds, DRAGONET_BREATH, INVENTIVE_OFFENSIVE} from './ancestryActionsBatch';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';
import {DISMISS_TERRAIN,SUSTAIN_TERRAIN} from './terrainSustain';
import {isApplyPoison} from './injuryPoison';
import {snareFacts} from './snares';
import {SURMOUNT} from '../spellcasting/forbiddenThought';
import {ACTIVATE_AFFIXED} from './affixedArmorActivation';
import {isApplyCoating} from './itemCoating';
import {isAmmunitionActivation} from './ammunitionActivation';
import {STAGGERING_FIRE} from './staggeringFire';
import {ELBOW_BREAKER} from './wrestlerElbowBreaker';
import {SUPLEX} from './wrestlerSuplex';
import {SCOUTS_CHARGE} from './scoutsCharge';
import {UNDERHANDED_ASSAULT} from './underhandedAssault';
import {TRAIL_STRIDE} from './trailStride';
import {ENGULF} from './engulf';
import {RUSH} from './rush';
import {LANDING_POUNCE,LANDING_STRIKE} from './landingStrike';
import {CREATURE_CLOUD} from './temporaryBattlefieldTerrain';
import { SUDDEN_CHARGE, BEAST_CHARGE, AUTHORED_CHARGE, AUTHORED_SCURRY, DEFENSIVE_ADVANCE } from './suddenCharge';
import { RUNNING_RELOAD, reloadActivityIds } from './runningReload';
import {PARTING_SHOT} from './partingShot';
import {moveActivity} from './moveActivities';
import {BRANDISHING_DRAW,interactStrikeIds} from './quickDraw';
import {RELOADING_STRIKE} from './reloadingStrike';
import {SHIFT_IMMANENCE, NO_SCAR, MOMENT_UNENDING, CAPTIVATING_CHARM, CRASH_AGAINST_ME, exemplarSparkIssue} from './exemplarSpark';
import {LIGHTNING_SWAP, equipmentActionIds} from './equipmentActions';
import {combatContextOptions} from './combatContextOptions';
import {BOSUN_COMMAND} from './bosunCommand';
import {PACK_SEEK} from './packAnimalSeek';
import {BURROW} from './burrowMovement';
import {ENEMY_ESCAPE} from './enemyEscape';
import {ASTRAL_POUNCE} from './astralPounce';
import {GRINDYLOW_JET} from './grindylowJet';
import {ASTRAL_BLINK,INNATE_TRANSLOCATE} from './astralBlink';
import {HEFT_CRATE,CLEAR_DEBRIS} from './battlefieldObjects';
import {ACTIVATE_OBJECT_ITEM, objectItemFacts} from './transformedObjectItems';
import {WISP_FEED} from './wispAbilities';
import {WISP_DARK} from './wispVisibility';
import {pairedActivityIds, pairedActionId} from './pairedActivities';
import {STRIKE} from './atomicStrike';
import {RESTORATIVE_STRIKE,strikeVariant,strikeVariantIds} from './strikeVariants';
import {CHANNEL_SMITE,channelSmiteSlot} from './vitalityRiders';
import {isBespellAction} from './bespellStrikes';
import {finisherIds,RETREATING_FINISHER,retreatStepChoice} from './swashbucklerFinishers';
import {openingMoveProfile, openingMoveDestination} from './gunslingerOpeningMove';
import {TAP_INTO_BLOOD,tapIntoBloodStepFt} from './sorcererTapIntoBlood';
import {planGroundMovement} from './groundMovement';
import {physicalLandingChoiceIssue} from './physicalGroundInventory';
import {cannotAct, hasCondition} from '../../combatEngine';
import {movementActionIds, movementMode,RAISE_SHIELD} from './basicCombatRegistry';
import {raiseShieldActionCost} from '../../playerEquipmentRules';
import {CHANGE_CREATURE_FORM} from './creatureForms';
import {actorFor} from './basicCombatState';
import type {ActionDefinition,ActionRequest,RuleContext} from '../core/contracts';
import type {Combatant} from '../../../types/pf2e';
import type {GroundGeometry} from './groundMovement';

/** Derive native action facts without paying or mutating the encounter. */
export function basicCombatContext(state:Readonly<Combatant[]>,d:ActionDefinition,r:ActionRequest,geometry:GroundGeometry|undefined,phase?:'validation'|'resolution'):RuleContext{
    const facts:Record<string,import('../core/contracts').Json>={};
    if(looseConsumableTag(d)&&r.choices?.kind==='ground-item'&&typeof r.choices.groundItemId==='string')facts['looseConsumable.id']=r.choices.groundItemId;
    if(d.id===BURROW&&typeof r.choices?.x==='number'&&typeof r.choices.y==='number'&&typeof r.choices.surface==='boolean'){facts['burrow.x']=r.choices.x;facts['burrow.y']=r.choices.y;facts['burrow.surface']=r.choices.surface;}
    if(familiarItemIds.includes(d.id)&&typeof r.choices?.itemKey==='string')facts.itemKey=r.choices.itemKey;
    if(d.id===TERRAIN_CONSUMABLE&&typeof r.choices?.itemId==='string'&&typeof r.choices.x==='number'&&typeof r.choices.y==='number'){facts['terrain-dose.item']=r.choices.itemId;facts['terrain-dose.x']=r.choices.x;facts['terrain-dose.y']=r.choices.y;}
    if(d.id===CHANGE_CREATURE_FORM&&typeof r.choices?.form==='string'&&typeof r.choices.size==='string'){facts['shape.form']=r.choices.form;facts['shape.size']=r.choices.size;}
    if(d.id===MOUNT&&typeof r.choices?.down==='boolean')facts.down=r.choices.down;
    if(d.id===SURMOUNT&&typeof r.choices?.applicationId==='string')facts['lock.applicationId']=r.choices.applicationId;
    if(d.id===RECOVER_CONDITION_INTERACT&&typeof r.choices?.applicationId==='string')facts['condition.interactApplicationId']=r.choices.applicationId;
    if(r.choices?.thrall!==undefined)facts['thrall.choice']=r.choices.thrall;
    if(isBespellAction(d.id)){facts['bespell.weaponId']=r.choices?.weaponId??null;facts['bespell.damageType']=r.choices?.damageType??null;}
    if(combatRepairIds.includes(d.id))facts['repair.assured']=r.choices?.assured===true;
    if(d.id===BATTLE_MEDICINE&&r.choices?.remedy!==undefined)facts['medicine.remedy']=r.choices.remedy;
    if((d.id===BATTLE_MEDICINE||d.id===DOCTORS_VISITATION)&&typeof r.choices?.dc==='number'&&(r.choices?.assured===undefined||typeof r.choices.assured==='boolean')){facts['medicine.dc']=r.choices.dc;facts['medicine.assured']=r.choices?.assured===true;}
    if((d.id===TREAT_CONDITION||d.id===DOCTORS_CONDITION_VISIT||d.id===PREPARE_CONDITION)&&typeof r.choices?.conditionId==='string')facts['medicine.conditionId']=r.choices.conditionId;
    if((d.id===FIRST_AID||d.id===DOCTORS_FIRST_AID_VISIT)&&isAidMode(r.choices?.mode)&&(r.choices.assured===undefined||typeof r.choices.assured==='boolean')){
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
    if(d.id===DIRTY_TRICK){
      facts['trait.attackLocked']=!!actorFor(state,r.actorId)?.finisherUsed;
      facts['trait.affectedByMAP']=true;
      facts['trait.onOwnTurn']=state.some(c=>c.id===r.actorId&&c.id===geometry?.strike?.turnOwnerId);
    }
    if((d.id==='basic:feint'||d.id==='basic:demoralize'||d.id==='feat:enjoy-the-show')&&r.choices?.social!==undefined)facts['social.choice']=r.choices.social;
    if((d.id==='basic:aid'||d.id==='feat:one-for-all')&&r.choices?.aidAssurance!==undefined)facts['aid.assurance']=r.choices.aidAssurance;
    if(ordinaryAthleticsIds.includes(d.id)){
      facts['athletics.assured']=r.choices?.assured===true;
      if(r.choices?.weaponId!==undefined)facts['athletics.weaponId']=r.choices.weaponId;
       if(r.choices?.crush!==undefined)facts['athletics.crush']=r.choices.crush;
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
    if(L4_CLASS_FEAT_ACTION_SPECS.some(s=>s.id===d.id)){
      const a=actorFor(state,r.actorId);
      if(d.traits.action?.some(t=>t.id==='stance')){
        facts['trait.inEncounter']=!!geometry?.strike;
        facts['trait.stanceAvailable']=!!a&&!cannotAct(a)&&geometry?.strike?.turnOwnerId===a.id;
      }
      if(d.traits.action?.some(t=>t.id==='auditory')){
        facts['trait.canProduceRequiredSound']=!!a&&!cannotAct(a);
      }
      if(d.traits.action?.some(t=>t.id==='flourish'))facts['trait.flourishAvailable']=!!a&&!a.flourishUsed;
      if(a&&d.traits.action?.some(t=>t.id==='rage'))facts['trait.raging']=hasCondition(a,'Raging');
      if(typeof r.choices?.mode==='string')facts['l4.mode']=r.choices.mode;
      if(a&&justUnleashed(a))facts['l4.afterUnleash']=true;
    }
    if(wornUseActionIds.includes(d.id)&&d.traits.action?.some(t=>t.id==='auditory')){const user=actorFor(state,r.actorId);facts['trait.canProduceRequiredSound']=!!user&&!cannotAct(user);}
    if(d.id===SHIFT_IMMANENCE||d.id===NO_SCAR||d.id===MOMENT_UNENDING||d.id===CAPTIVATING_CHARM||d.id===CRASH_AGAINST_ME){
      const actor=actorFor(state,r.actorId),strike=geometry?.strike;
      if(typeof r.choices?.nextIkon==='string')facts['exemplar.nextIkon']=r.choices.nextIkon;
      if(r.choices?.epithetTargetId!==undefined)facts['exemplar.epithetTargetId']=r.choices.epithetTargetId;
      if(r.choices?.epithetDestination!==undefined)facts['exemplar.epithetDestination']=r.choices.epithetDestination;
      if(r.choices?.epithetMode!==undefined)facts['exemplar.epithetMode']=r.choices.epithetMode;
      if(actor)facts['trait.raging']=hasCondition(actor,'Raging');
      if(d.id!==SHIFT_IMMANENCE)facts['trait.transcendenceAvailable']=!!actor&&!!strike&&!exemplarSparkIssue(actor,d.id,r.choices?.nextIkon,{encounterId:strike.encounter.id,round:strike.round},strike.turnOwnerId);
    }
    if(d.id===DRINK_CHALICE&&(r.choices?.mode==='sip'||r.choices?.mode==='drain'))facts['chalice.mode']=r.choices.mode;
    if(d.id===FLING_MAGIC){const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging');if(typeof r.choices?.boost==='boolean')facts['wand.boost']=r.choices.boost;if(r.choices?.damageType!==undefined)facts['wand.damageType']=r.choices.damageType;}
    if(d.id===PACK_SEEK||d.id===WISP_FEED||d.id===WISP_DARK){const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging');}
    if(d.id===GRINDYLOW_JET)for(const key of ['x','y'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['jet.'+key]=v;}
    if(d.id===ASTRAL_BLINK||d.id===INNATE_TRANSLOCATE){for(const key of ['x','y'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['blink.'+key]=v;}const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging');}
    if(d.id===ACTIVATE_OBJECT_ITEM)objectItemFacts(r.choices,facts);
    snareFacts(d.id,r.choices,facts);
    if(d.id===OBJECT_STRIKE_ACTIVITY){for(const k of ['x','y'] as const){const v=r.choices?.[k];if(typeof v==='number')facts['object.'+k]=v;}}
    if(d.id===STRIKE_WALL){for(const k of ['x','y','side','weaponId'] as const){const v=r.choices?.[k];if(typeof v===(k==='weaponId'?'string':'number'))facts['wall.'+k]=v as string|number;}}
    if(d.id===LADDER){for(const k of ['way','x','y'] as const){const v=r.choices?.[k];if(typeof v===(k==='way'?'string':'number'))facts['ladder.'+k]=v as string|number;}}
    if(d.id===CLEAR_DEBRIS){for(const k of ['x','y'] as const){const v=r.choices?.[k];if(typeof v==='number')facts['debris.'+k]=v;}}
    if(d.id===HEFT_CRATE){for(const key of ['crateX','crateY','x','y'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['crate.'+key]=v;}}
    if(innovationLine(d.id)){const actor=actorFor(state,r.actorId);if(d.traits.action?.some(t=>t.id==='auditory'))facts['trait.canProduceRequiredSound']=!!actor&&!cannotAct(actor);for(const key of ['innovationAimX','innovationAimY'] as const){const value=r.choices?.[key];if(typeof value==='number')facts[key]=value;}}
    if(d.id===EXPLODE)facts['trait.unstableAvailable']=!explodeIssue(state,r.actorId,r.targetIds,geometry?.strike);
    else if(d.traits.action?.some(t=>t.id==='unstable')){const user=state.find(c=>c.id===r.actorId);facts['trait.unstableAvailable']=!!user&&!!unstableBinding(state,user,geometry?.strike?.turnOwnerId);}
    if(d.id===TAUNT){if(r.choices?.tauntMode!==undefined)facts['guardian.tauntMode']=r.choices.tauntMode;const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging')&&!hasCondition(actor,'Moment of Clarity');}
    if(d.id===CIRCLE_OF_SPIRITS){
      if(typeof r.choices?.primaryApparition==='string')facts['animist.primary']=r.choices.primaryApparition;
      const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging')&&!hasCondition(actor,'Moment of Clarity');
    }
    if(commanderTacticIds.includes(d.id)){
      facts['commander.bannerConfirmed']=r.choices?.bannerConfirmed===true;
      const actor=actorFor(state,r.actorId);
      facts['trait.tacticAvailable']=!!actor&&geometry?.strike?.turnOwnerId===actor.id&&commanderPrepared(actor,d.id)&&commanderTacticBannerReady(actor,d.id)&&r.choices?.bannerConfirmed===true;
      if(d.traits.action?.some(t=>t.id==='flourish'))facts['trait.flourishAvailable']=!!actor&&!actor.flourishUsed;
      // The order is heard by the ally it is given to, not by the enemy the ally Strikes.
      if(d.traits.action?.some(t=>t.id==='auditory')){
        facts['trait.canProduceRequiredSound']=!!actor&&!cannotAct(actor);
        facts['trait.targetCanHearEffect']=Array.isArray(r.choices?.recipients)&&r.choices.recipients.every(p=>{const id=p&&typeof p==='object'&&!Array.isArray(p)?p.recipientId:undefined,ally=state.find(c=>c.id===id);return !!ally&&!hasCondition(ally,'Deafened');});
      }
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
    // Skill-defense actions derive required sound/concentration from their registered traits.
    if(d.id==='feat:one-for-all'||d.id==='feat:enjoy-the-show'||d.id===GOBLIN_SONG||d.id===INVIGORATING_MELODY||d.id===TERRIFYING_CROAK||d.id===DISTURBING_KNOWLEDGE||d.id===BON_MOT||d.id===FASCINATING_PERFORMANCE||d.id===CREATE_DIVERSION||d.id===DISTRACTING_PERFORMANCE||
      d.effects.some(e=>e.type==='check.skill-vs-defense')&&d.traits.action?.some(t=>t.id==='auditory'||t.id==='concentrate')){
      if((d.id===DISTRACTING_PERFORMANCE||d.id===SILO_CROP)&&typeof r.choices?.observerRecipientId==='string')facts['observerGrant.recipientId']=r.choices.observerRecipientId;
      if(d.id===SILO_CROP&&typeof r.choices?.observerAlsoId==='string')facts['observerGrant.alsoId']=r.choices.observerAlsoId;
      const singer=actorFor(state,r.actorId);
      if(singer){
        facts['trait.canProduceRequiredSound']=!cannotAct(singer)&&(d.id===TERRIFYING_CROAK||singer.languages===undefined||singer.languages.length>0);
        facts['trait.raging']=hasCondition(singer,'Raging')&&!hasCondition(singer,'Moment of Clarity');
      }
    }
    if(d.effects.some(e=>e.type===EQUIPMENT_MODE_EFFECT)&&typeof r.choices?.weaponId==='string')facts['equipment.modeWeaponId']=r.choices.weaponId;
    if(d.id===SUSTAIN_TERRAIN&&typeof r.choices?.grantId==='string')for(const key of ['grantId','to','asks'])if(r.choices[key]!==undefined)facts['sustain.'+key]=r.choices[key];
    if(d.id===DISMISS_TERRAIN&&typeof r.choices?.grantId==='string')facts['dismiss.grantId']=r.choices.grantId;
    if(d.id===ACTIVATE_AFFIXED&&r.choices?.itemId!==undefined){facts['affixed.itemId']=r.choices.itemId;if(r.choices.material!==undefined)facts['affixed.material']=r.choices.material;}
    if(isAmmunitionActivation(d.id))for(const key of ['itemId','weaponId'])if(r.choices?.[key]!==undefined)facts['ammunition.'+key]=r.choices[key];
    if(isApplyCoating(d.id))for(const key of ['itemId','ownerId','weaponId'])if(r.choices?.[key]!==undefined)facts['coating.'+key]=r.choices[key];
    if(isApplyPoison(d.id)){if(typeof r.choices?.itemId==='string')facts['poison.itemId']=r.choices.itemId;if(typeof r.choices?.weaponId==='string')facts['poison.weaponId']=r.choices.weaponId;}
    if(d.id===SCAMPER||d.id===MONSTER_SCAMPER){
      if(typeof r.choices?.x==='number')facts['scamper.x']=r.choices.x;
      if(typeof r.choices?.y==='number')facts['scamper.y']=r.choices.y;
    }
    if(d.id===PLANE_STEPPING_DASH){
      if(typeof r.choices?.x==='number')facts['dash.x']=r.choices.x;
      if(typeof r.choices?.y==='number')facts['dash.y']=r.choices.y;
    }
    if(d.id===ELEMENTAL_ASSAULT&&typeof r.choices?.element==='string'){
      facts['elementalAssault.element']=r.choices.element;
    }
    if(d.id===ASK_THE_BONES&&r.choices?.knowledgeable===true){
      facts['askTheBones.knowledgeable']=true;
    }
    if(batchAncestryActionIds.includes(d.id)){
      const actor=actorFor(state,r.actorId);
      if(d.id===DRAGONET_BREATH){
        if(r.choices?.luckMode==='good'||r.choices?.luckMode==='bad')facts['dragonet.luckMode']=r.choices.luckMode;
      }
      if(d.id===INVENTIVE_OFFENSIVE&&actor){
        facts['batch.inventiveExpert']=(effectiveCombatSkillRank(actor,'crafting')??0)>=4;
      }
      for(const key of ['x','y','destX','destY','sabotageX','sabotageY','weaponId','traits','form','itemName','willing','loreIndex'] as const){
        if(r.choices?.[key]!==undefined)facts['batch.'+key]=r.choices[key];
      }
      if(d.traits.action?.some(t=>t.id==='attack')){
        facts['trait.attackLocked']=!!actor?.finisherUsed;
        facts['trait.affectedByMAP']=true;
        facts['trait.onOwnTurn']=state.some(c=>c.id===r.actorId&&c.id===geometry?.strike?.turnOwnerId);
      }
    }
    const paired=pairedActivityIds.find(id=>pairedActionId(id)===d.id);
    if(paired==='impaling-finisher'){const actor=actorFor(state,r.actorId);if(actor)facts['trait.hasPanache']=hasCondition(actor,'Panache');}
    if(paired){
      if(Array.isArray(r.choices?.weaponIds))facts['activity.weapons']=r.choices.weaponIds;
      if(paired==='spinning-staff'||paired==='spell-swipe'||paired==='expanded-spellstrike'){if(typeof r.choices?.optionKey==='string')facts['activity.optionKey']=r.choices.optionKey;if(typeof r.choices?.rank==='number')facts['activity.rank']=r.choices.rank;if(r.choices?.placement!==undefined)facts['activity.placement']=r.choices.placement;if(typeof r.choices?.spellTarget==='string')facts['activity.spellTarget']=r.choices.spellTarget;}
      if(r.choices?.upheaval!==undefined)facts['activity.upheaval']=r.choices.upheaval;
      if(r.choices?.stunningBlows===true)facts['activity.stunningBlows']=true;
      if(r.choices?.stumblingFeint===true)facts['activity.stumblingFeint']=true;
      if((paired==='published-strike-series'||paired==='published-flurry'||paired==='double-shot'||paired==='triple-shot')&&r.choices?.stepTargetIds!==undefined)facts['activity.stepTargets']=r.choices.stepTargetIds;
      facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
      facts['trait.inEncounter']=true;
    }
    if(d.id===ASTRAL_POUNCE){
      for(const key of ['firstX','firstY','secondX','secondY'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['activity.'+key]=v;}
      if(r.choices?.firstMode==='blink'||r.choices?.firstMode==='stride')facts['activity.firstMode']=r.choices.firstMode;
      if(typeof r.choices?.weaponId==='string')facts['activity.weaponId']=r.choices.weaponId;
    }
    if(d.id===LONG_JUMP){for(const key of ['x','y'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['jump.'+key]=v;}}
    if(d.id===WING_BOUNCE){
      for(const key of ['firstX','firstY','secondX','secondY'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['activity.'+key]=v;}
      for(const key of ['firstMode','secondMode'] as const){const v=r.choices?.[key];if(v==='leap'||v==='fly')facts['activity.'+key]=v;}
    }
    if(d.id===FAN_FEINT){
      for(const key of ['x','y'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['activity.'+key]=v;}
      if(r.choices?.timing==='before'||r.choices?.timing==='after'||r.choices?.timing==='none')facts['activity.timing']=r.choices.timing;
    }
    if(d.id===UNDERHANDED_ASSAULT||d.id===DIVERSION_THEN_SNEAK){
      for(const key of ['x','y'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['activity.'+key]=v;}
      if(typeof r.choices?.weaponId==='string')facts['activity.weaponId']=r.choices.weaponId;
      facts['trait.inEncounter']=true;
    }
    if(d.id===SCOUTS_CHARGE){
      for(const key of ['x','y'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['activity.'+key]=v;}
      if(typeof r.choices?.weaponId==='string')facts['activity.weaponId']=r.choices.weaponId;
      if(r.choices?.skill==='stealth'||r.choices?.skill==='deception')facts['activity.skill']=r.choices.skill;
      facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
      facts['trait.inEncounter']=true;
    }
    if(d.id===WRIGGLING_RUSH){if(r.choices?.firstMode==='stride'||r.choices?.firstMode==='swim')facts['activity.firstMode']=r.choices.firstMode;}
    if(d.id===ENGULF||d.id===RUSH||d.id===LANDING_STRIKE||d.id===LANDING_POUNCE||d.id===CREATURE_CLOUD||d.id===TRAIL_STRIDE||d.id===AUTHORED_CHARGE||d.id===AUTHORED_SCURRY||d.id===DEFENSIVE_ADVANCE||d.id===SUDDEN_CHARGE||d.id===BEAST_CHARGE||d.id===FINAL_SURGE||d.id===WRIGGLING_RUSH||d.id===SWIM_TOGETHER){
      for(const key of ['firstX','firstY','secondX','secondY'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['activity.'+key]=v;}
      if(typeof r.choices?.weaponId==='string')facts['activity.weaponId']=r.choices.weaponId;
      facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
      facts['trait.inEncounter']=true;
    }
    if(strikeIntoManeuver(d.id)){
      if(typeof r.choices?.weaponId==='string')facts['activity.weaponId']=r.choices.weaponId;
      facts['activity.attempt']=r.choices?.attempt!==false;
      {const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging');}
      facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
      facts['trait.inEncounter']=true;
    }
    if(d.id===MANEUVER_FLURRY){
      facts['activity.flurry']=r.choices?.flurry??null;
      facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
      facts['trait.inEncounter']=true;
    }
    if(moveActivity(d.id)){
      facts['activity.moveActivity']=r.choices?.moveActivity??null;
      if(d.traits.action?.some(t=>t.id==='press')){
        facts['trait.onOwnTurn']=geometry?.strike?.turnOwnerId===r.actorId;
        facts['trait.affectedByMAP']=(actorFor(state,r.actorId)?.attacksThisTurn??0)>0;
      }
      facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
      facts['trait.inEncounter']=true;
    }
    if(d.id===PARTING_SHOT){
      if(typeof r.choices?.weaponId==='string')facts['activity.weaponId']=r.choices.weaponId;
      if(typeof r.choices?.x==='number'&&typeof r.choices?.y==='number'){facts['activity.x']=r.choices.x;facts['activity.y']=r.choices.y;}
    }
    if(reloadActivityIds.includes(d.id)){
      if(r.choices?.mode==='stay')facts['activity.mode']='stay';
      if(typeof r.choices?.switchForm==='boolean')facts['activity.switchForm']=r.choices.switchForm;
      if(typeof r.choices?.weaponId==='string')facts['activity.weaponId']=r.choices.weaponId;
      if(r.choices?.mode==='step'||r.choices?.mode==='stride')facts['activity.mode']=r.choices.mode;
      if(typeof r.choices?.x==='number'&&typeof r.choices?.y==='number'){facts['activity.x']=r.choices.x;facts['activity.y']=r.choices.y;}
    }
    if((interactStrikeIds.includes(d.id)||d.id===RELOADING_STRIKE)&&typeof r.choices?.weaponId==='string')facts['activity.weaponId']=r.choices.weaponId;
    if(interactStrikeIds.includes(d.id)&&typeof r.choices?.bombId==='string')facts['activity.bombId']=r.choices.bombId;
    if(interactStrikeIds.includes(d.id)&&d.traits.action?.some(t=>t.id==='flourish')){facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;facts['trait.inEncounter']=true;}
    if(d.id===BRANDISHING_DRAW&&typeof r.choices?.finisher==='string')facts['activity.finisher']=r.choices.finisher;
    if(d.id===BRANDISHING_DRAW&&r.choices?.finisher===RETREATING_FINISHER&&retreatStepChoice(r.choices.retreatStep))facts['activity.retreatStep']=r.choices.retreatStep;
    if(d.id===RELOADING_STRIKE&&typeof r.choices?.reloadId==='string')facts['activity.reloadId']=r.choices.reloadId;
    if(d.id===LIGHTNING_SWAP){
       if(Array.isArray(r.choices?.weaponIds)&&r.choices.weaponIds.every(id=>typeof id==='string'))facts['swap.weaponIds']=r.choices.weaponIds;
       if(typeof r.choices?.shield==='boolean')facts['swap.shield']=r.choices.shield;
       facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
       facts['trait.inEncounter']=true;
     }
     if(equipmentActionIds.some(id=>id===d.id)){
      if(r.choices?.kind==='ground-item'&&typeof r.choices.groundItemId==='string'){facts['equipment.kind']='ground-item';facts['equipment.groundItemId']=r.choices.groundItemId;}
      if(r.choices?.kind==='item'&&typeof r.choices.itemId==='string'){facts['equipment.kind']='item';facts['equipment.itemId']=r.choices.itemId;}
       if(r.choices?.kind==='shield')facts['equipment.kind']='shield';
      if(r.choices?.kind==='implement')facts['equipment.kind']='implement';
      if(r.choices?.kind==='weapon'&&typeof r.choices.weaponId==='string'){facts['equipment.kind']='weapon';facts['equipment.weaponId']=r.choices.weaponId;if(typeof r.choices.form==='string')facts['equipment.form']=r.choices.form;if(typeof r.choices.diversionTargetId==='string')facts['equipment.diversionTargetId']=r.choices.diversionTargetId;if(r.choices.diversionTargetIds!==undefined)facts['equipment.diversionTargetIds']=r.choices.diversionTargetIds;if(r.choices.diversionMode!==undefined)facts['equipment.diversionMode']=r.choices.diversionMode;if(r.choices.shoveTargetId!==undefined)facts['equipment.shoveTargetId']=r.choices.shoveTargetId;if(r.choices.recall!==undefined)facts['equipment.recall']=r.choices.recall;if(r.choices.coverMode!==undefined)facts['equipment.coverMode']=r.choices.coverMode;if(typeof r.choices.groundItemId==='string')facts['equipment.groundItemId']=r.choices.groundItemId;}
    }
    // Non-Strike Attack actions still need authoritative Finisher-lock facts.
    // Their handlers own the individual check/DC and MAP settlement.
    if(d.id===ENEMY_ESCAPE&&r.choices?.escapeStride===true)facts['escape.stride']=true;
    if(d.traits.action?.some(t=>t.id==='attack')){
      const actor=actorFor(state,r.actorId);
      if(actor)facts['trait.attackLocked']=!!actor.finisherUsed;
    }
    if(monkStrikeIds.includes(d.id)||d.id===STRIKE||d.id===STAGGERING_FIRE||d.id===ELBOW_BREAKER||d.id===SUPLEX||finisherIds.includes(d.id)||strikeVariantIds.includes(d.id)){
      if(strikeVariantIds.includes(d.id)&&d.traits.action?.some(t=>t.id==='concentrate')){const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging');}
      if(finisherIds.includes(d.id)){const actor=actorFor(state,r.actorId);if(actor)facts['trait.hasPanache']=hasCondition(actor,'Panache');}
      if(typeof r.choices?.weaponId==='string')facts['strike.weaponId']=r.choices.weaponId;
      if(r.choices?.groundLanding!==undefined&&(!geometry||d.id!==STRIKE&&d.id!==STRIKE_WALL||physicalLandingChoiceIssue(actorFor(state,r.actorId),r.choices.weaponId,r.choices.groundLanding,geometry.encounter,geometry.tileMap)))facts['strike.invalidChoice']=true;
      if(r.choices?.damageType!==undefined){
        const actor=actorFor(state,r.actorId),weapon=actor?.weapons.find(w=>w.id===r.choices?.weaponId);
        const type=d.id===STRIKE&&actor?.side==='pc'&&weapon?versatileStrikeDamageType(weapon,r.choices.damageType):undefined;
        if(type)facts['strike.damageTypeChoice']=type;
        else facts['strike.invalidChoice']=true;
      }
      if(r.choices?.retreatStep!==undefined){
        if(d.id===RETREATING_FINISHER&&retreatStepChoice(r.choices.retreatStep))facts['strike.retreatStep']=r.choices.retreatStep;
        else facts['strike.invalidChoice']=true;
      }
      if(r.choices?.sharedAllyId!==undefined){
        if((d.id===STRIKE||d.id===RESTORATIVE_STRIKE)&&typeof r.choices.sharedAllyId==='string')facts['strike.sharedAllyId']=r.choices.sharedAllyId;
        else facts['strike.invalidChoice']=true;
      }
      if(d.id===CHANNEL_SMITE||r.choices?.expendSlot!==undefined){
        if(d.id===CHANNEL_SMITE&&channelSmiteSlot(actorFor(state,r.actorId),r.choices?.expendSlot))facts['strike.expendSlot']=r.choices!.expendSlot;
        else facts['strike.invalidChoice']=true;
      }
      if(r.choices?.thrallIds!==undefined){
        const ids=r.choices.thrallIds,spends=strikeVariant(d.id)?.spendsThralls,actor=actorFor(state,r.actorId),target=actorFor(state,r.targetIds[0]),near=spends&&actor&&target?thrallsNear(actor,target,spends.rangeFt).map(t=>t.id):[];
        if(spends&&actor&&Array.isArray(ids)&&ids.length>0&&ids.length<=spends.most(actor)&&new Set(ids).size===ids.length&&ids.every(id=>near.includes(id as string)))facts['strike.thrallIds']=ids;
        else facts['strike.invalidChoice']=true;
      }
      if(r.choices?.pressMove!==undefined){
        if(strikeVariant(d.id)?.moves&&pressMoveChoice(r.choices.pressMove))facts['strike.pressMove']=r.choices.pressMove;
        else facts['strike.invalidChoice']=true;
      }
      if(r.choices?.criticalChoice!==undefined){
        if(d.id===STRIKE&&criticalChoice(r.choices.criticalChoice))facts['strike.criticalChoice']=r.choices.criticalChoice;
        else facts['strike.invalidChoice']=true;
      }
      if(r.choices?.nonlethal!==undefined){
        if(d.id===STRIKE&&typeof r.choices.nonlethal==='boolean')facts['strike.nonlethal']=r.choices.nonlethal;
        else facts['strike.invalidChoice']=true;
      }
      facts['trait.onOwnTurn']=state.some(c=>c.id===r.actorId&&actsOnOwnerTurn(c,geometry?.strike?.turnOwnerId));
      if(strikeVariantIds.includes(d.id)&&d.traits.action?.some(t=>t.id==='rage')){const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging');}
      facts['trait.affectedByMAP']=!d.traits.action?.some(t=>t.id==='press')||!!(actorFor(state,r.actorId)?.attacksThisTurn);
      if(d.id==='feats:nRjyyDulHnP5OewA'||d.traits.action?.some(t=>t.id==='flourish')&&strikeVariantIds.includes(d.id))facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
      facts['trait.attackLocked']=!!actorFor(state,r.actorId)?.finisherUsed;
      facts['trait.inEncounter']=true;
    }
    if(movementActionIds().includes(d.id)){
      const x=r.choices?.x,y=r.choices?.y;
      if(geometry&&typeof x==='number'&&typeof y==='number'){
        const route=r.choices?.path;
        const path=Array.isArray(route)&&route.every(k=>typeof k==='string')?route as string[]:undefined;
        const plan=route!==undefined&&!path?{route:'rejected' as const,reason:'Invalid selected route'}:planGroundMovement(state,r.actorId,movementMode(d.id),x,y,geometry,path,r.choices?.assured===true,phase==='resolution',openingMoveProfile(d.id)?.stepDistance??(d.id===TAP_INTO_BLOOD?tapIntoBloodStepFt(actorFor(state,r.actorId)):undefined));
        const opener=openingMoveProfile(d.id),mover=actorFor(state,r.actorId);
        if(d.id===TAP_INTO_BLOOD&&!tapIntoBloodStepFt(mover)||opener&&(!mover||!geometry.strike||plan.route!=='resolver'||!openingMoveDestination(state,mover,d.id,geometry.strike,x,y,plan.zFt))){facts['movement.route']='rejected';}else {
        facts['movement.route']=plan.route;
        if(plan.route==='resolver')Object.assign(facts,{'movement.x':plan.x,'movement.y':plan.y,'movement.z':plan.zFt,
          'movement.fromX':plan.fromX,'movement.fromY':plan.fromY,'movement.cost':plan.cost,'movement.path':plan.path,'movement.suppressReactions':plan.suppressReactions,...(plan.passedEnemyId?{'movement.passedEnemyId':plan.passedEnemyId}:{}),...(plan.assured?{'movement.assured':true}:{}),...(r.choices?.balanceFailure==='fall'?{'movement.balanceFailure':'fall'}:{})});
        if(r.choices?.balanceFailure!==undefined&&!isBalanceFailureChoice(r.choices.balanceFailure))facts['movement.route']='rejected';
        }
      }
    }
    const readState=geometry?.strike?projectSpellAuras(state,geometry.strike.tileMap):state;
    const actor=actorFor(readState,r.actorId);
    if(d.id===RAISE_SHIELD&&actor)facts['shield.hefty-cost']=raiseShieldActionCost(actor)===2;
    const selectedTarget=r.targetIds.length===1?actorFor(readState,r.targetIds[0]):undefined;
    const projected=actor?combatContextOptions(actor,selectedTarget,(monkStrikeIds.includes(d.id)||d.id===STRIKE||d.id===STAGGERING_FIRE||d.id===ELBOW_BREAKER||d.id===SUPLEX||finisherIds.includes(d.id)||strikeVariantIds.includes(d.id))&&typeof facts['strike.weaponId']==='string'?facts['strike.weaponId']:undefined):undefined;
    const ragePermission=actor&&hasCondition(actor,'Raging')&&!hasCondition(actor,'Moment of Clarity')&&d.id==='basic:demoralize'&&hasRagingIntimidation(actor);
    const traits=ragePermission?{...d.traits,action:[...(d.traits.action??[]),{id:'rage'}]}:d.traits;
    return {actorId:r.actorId,targetIds:r.targetIds,actionId:d.id,source:d.source,traits:projected?.weaponTraits?{...traits,weapon:projected.weaponTraits}:traits,options:projected?.options??[],facts};
}
