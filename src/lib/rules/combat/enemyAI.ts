import {lensDistanceFt} from './distortionLens';
import {compelledStride} from './compelledMovement';
import {npcPocketGrip,publishedNpcDoseStockValid} from '../integration/publishedNpcDoses';
import {smokeBallRadius} from '../integration/terrainConsumableSources';
import {weaponHeld,weaponHands} from '../../playerEquipmentRules';
import {creatureForm,planCreatureForm} from '../integration/creatureForms';
import {chooseDiversionThenSneak,type DiversionSneakSelection} from '../integration/diversionThenSneak';
import {chooseBreach,chooseWay} from './wallBreach';
import {chooseBattlefieldObjectStrike,type LadderChoice,type StruckSide} from '../integration/battlefieldObjectStrike';
import {chooseBurrow} from '../integration/burrowMovement';
import {burrowDepartureIssue} from '../integration/burrowMovementHandler';
import {containedById,interiorLine} from '../effects/internalContainment';
import {chooseAttachingStrike} from '../integration/attachedYoung';
import {chooseTrailStride} from '../integration/trailStride';
import {chooseLanding,type LandingChoice} from '../integration/landingStrike';
import {choosesDustForm} from '../integration/dustForm';
import {chooseRush} from '../integration/rush';
import {chooseCreatureCloud} from '../integration/creatureCloud';
import {chooseEngulf,type EngulfChoice} from '../integration/engulf';
import {chooseAuthoredCharge,type ChargeSelection} from '../integration/suddenCharge';
import {chooseInnateSelfSize} from '../integration/reviewedInnateSizeSpell';
import {detectionFor,sheltered} from './stealthDetection';
import {planGroundMovement} from '../integration/groundMovement';
import {nativeHideAvailable,ownsSlinkInShadows,encounterHideShelter} from '../integration/combatHide';
import {poisonToothCandidate} from '../integration/poisonTooth';
import {chooseSwimTogether,type SwimTogetherSelection} from '../integration/swimTogether';
import {chooseBloodNourishment} from '../integration/bloodNourishment';
import {chooseWrigglingRush,type RushSelection} from '../integration/wrigglingRush';
import {chooseAnimalShield} from '../integration/animalShield';
import {chooseDrench} from '../integration/areaFireExtinguish';
import {chooseStealShadow} from '../integration/stealShadow';
import {chooseRefill} from '../integration/enemyEquipmentRecovery';
import {elbowGripCondition,enemyRegripWeapon} from '../integration/enemyEquipmentRecovery';
import {scamperReachableCells,planScamperMove} from '../integration/ancestryActions';
import {ownsMonsterScamper} from '../integration/publishedScamper';
import {isPreparedEnemySave} from '../integration/publishedEnemySaveSpells';
import {chooseFocusedStrike,chooseHeldStrike,chooseLongStrike,choosePublishedStrikeSeries,type StrikeSeriesSelection} from '../integration/publishedStrikeSeries';
import {chooseFreeStrikeFollowup} from '../integration/freeStrikeFollowup';
import {chooseRadialFollowup} from '../integration/radialStrikeFollowup';
import {chooseEnemyWeaponParry} from '../integration/weaponParryAction';
import {enemyAbilityIssue,enemyMendingTargets,areaAimAcceptable,debuffTarget,ordinaryEnemyHostileTarget} from './enemyAbilityLimits';
import {canNativeEnemyRetch} from '../integration/enemyRetch';
import {chooseEnemyPickup,chooseEnemyPickupApproach,enemyPhysicalLanding,wallThrowLanding} from '../integration/enemyPhysicalPickup';
import type {PhysicalGroundCell} from '../integration/physicalGroundInventory';
import { meleeReachFt } from './sizeEffects';
import {rangedStrikeLimitFt} from './weaponRange';
import {strikeRangeIncrement} from '../../playerRules';
import { creatureDistanceFt, getPf2eDistanceFt, withinCreatureReach, canStandInFootprint } from './gridGeometry';
import { checkCreatureLine } from './visibility';
import {planMonsterSpellTargets} from '../integration/monsterSpellTargeting';
import {reviewedBosunPike,bosunPikeShift,reviewedBosunFist} from '../integration/bosunPike';
import {reviewedSedacthyJaws} from '../integration/sedacthy';
import {chooseClockworkDefense} from '../integration/clockworkSoldier';
import {chooseBosunCommand,type BosunCommandMode} from '../integration/bosunCommand';
import {packTargetKnown,packSeekIssue} from '../integration/packAnimalSeek';
import {chooseHeldDamageAction} from '../integration/monsterConstrict';
import {planSwallowWhole} from '../integration/publishedSwallowWhole';
import {isReviewedGrabWeapon,reviewedGrabWeapon,monsterGrabIssue,chooseGrabRenewal} from '../integration/monsterGrab';
import {reviewedPackAttack,reviewedWolfJaws,wolfKnockdownIssue} from '../integration/packAnimals';
import {countAlliesWithMeleeReach} from '../integration/meleeReach';
import {chooseAstralPounce,type PounceSelection} from '../integration/astralPounce';
import type {GroundGeometry} from '../integration/groundMovement';
import {chooseJet} from '../integration/grindylowJet';
import {chooseAstralBlink,chooseInnateTeleport} from '../integration/astralBlink';
import {chooseHeftCrate} from '../integration/dockhandHeftCrate';
import type {CrateThrow} from '../integration/battlefieldObjects';
import {GUARD_CROSSBOW_ID,reviewedGuardCrossbow,guardBoltIssue,guardReloadIssue,npcRangedThreat} from '../integration/guardWeapons';
import {isPublishedReloadWeaponId,publishedReloadRequest,publishedReloadIssue,publishedReloadStockIssue,publishedReloadStrikeIssue,publishedPhysicalWeaponIssue,publishedPhysicalWeaponHands} from '../integration/publishedReloadStock';
import {chooseNpcHealingDose} from '../integration/publishedNpcDoses';
import {planEquipmentAction,canEnemyReload} from '../integration/equipmentActions';
import {strikePilotIssues} from '../integration/atomicStrike';
import {pairedActivityIssues} from '../integration/pairedActivities';
import {isReviewedThrownWeaponId,carriedMeleeReady,reviewedCarriedThrow,carriedThrowStockIssue,bottleDrawIssue,bottleRangedWindowUnsupported} from '../integration/dockhandBottle';
import {publishedPhysicalThrowBinding,physicalModeReady,physicalGripKey} from '../integration/physicalWeaponModes';
import {chooseDockhandSwig} from '../integration/dockhandSwig';
import {wispFeedIssue,wispGoDarkIssue} from '../integration/wispAbilities';
import {wispDarkState} from '../integration/wispVisibility';
import { followupAbility } from '../../monsterRules';
import {
  Combatant,
  CombatEncounterData,
  DarknessZone,
  GridTile,
  MapLightSource,
  WeaponAttack,
} from '../../../types/pf2e';
import { tileKey, getTileElevationFt } from './gridGeometry';
import { hasCondition, getConditionValue, cannotAct,liveQuickenedActions } from './conditionState';
import { checkLineAndCover, getTargetVisibilityState } from './visibility';
import {cavalryMount} from './enemyCavalry';
import { computeReachableCells,enemyMovementCells,usesFlightForSneak } from './reachability';
import { combatActionRestrictions } from '../integration/combatConditionProjection';
import { isFlankedBy } from './statistics';
import { enemyAIProfile, chooseEnemyOption, scoreEnemyTarget, chooseEnemyMovementDestination } from './enemyCognition';
import { getEffectiveFactsForEnemy, type EnemyBattleMemory } from './enemyBattleMemory';
import {
  evaluateAbilityTacticalScore,
  evaluateDestinationTacticalDelta,
  evaluateTargetTacticalBonus,
  evaluateWeaponForTarget,
  tacticalWeights,
  type TacticalInsight,
} from './enemyTacticalAppraisal';
import { byWorthInReach, planEnemyTurnAction, type EnemyThirdActionKind } from './enemyTurnPlanner';
import { chooseAnimalSkillAction } from './enemyThirdActionHooks';

export interface EnemyDecision {
  burrowSurface?:boolean;
  ladder?:Pick<LadderChoice,'way'|'x'|'y'>;
  swimTogether?:SwimTogetherSelection;
  rush?:RushSelection;
  type: 'ladder' | 'strike-wall' | 'engulf' | 'landing' | 'dust-form' | 'rush' | 'creature-cloud' | 'hide' | 'scamper' | 'stand' | 'retch' | 'escape' | 'regrip' | 'pickup' | 'parry' | 'raise-shield' | 'third-action' | 'move' | 'fly' | 'strike' | 'reload' | 'stow' | 'draw' | 'ability' | 'followup' | 'radial-followup' | 'strike-series' | 'focused-strike' | 'held-strike' | 'long-strike' | 'diversion-sneak' | 'steal-shadow' | 'wriggling-rush' | 'burrow' | 'swallow-whole' | 'monster-grab' | 'improved-grab' | 'improved-knockdown' | 'improved-push' | 'blood-drain' | 'blood-nourishment' | 'wolf-worry' | 'moray-jaws' | 'pike' | 'command' | 'swig' | 'draw-bottle' | 'heft-crate' | 'object-strike-series' | 'clockwork-defense' | 'poison-tooth' | 'swim-together' | 'animal-shield' | 'drench' | 'pack-seek' | 'astral-pounce' | 'astral-blink' | 'authored-charge' | 'trail-stride' | 'terrain-consumable' | 'change-creature-form' | 'innate-self-size' | 'innate-teleport' | 'jet' | 'feed' | 'go-dark' | 'end';
  strikeSeries?:StrikeSeriesSelection;
  diversionSneak?:DiversionSneakSelection;
  followup?: 'grab'|'knockdown';
  radialDirection?:'away'|'toward';
  moveMode?:'stride'|'step'|'crawl'|'swim'|'sneak'|'climb';
  targetId?: string;
  destX?: number;
  /** A raised wall's side of that square, or the mound in it. */
  wallSide?: StruckSide;
  destY?: number;
  weapon?: WeaponAttack;
  groundItemId?:string;
  carriedItemId?:string;
  terrainItemId?:string;
  groundLanding?:PhysicalGroundCell;
  escapeStride?:true;
  shield?:true;
  abilityIndex?: number;
  followupWeaponId?:string;
  commandMode?:BosunCommandMode;
  crateThrow?:CrateThrow;
  pounce?:PounceSelection;
  engulf?:EngulfChoice;landing?:LandingChoice;charge?:ChargeSelection;
  /** Identifier of the third-action hook that proposed this decision, if any. */
  thirdActionHookId?: string;
  /** Payload for future universal native third-action hooks routed through nativeEnemyDecisionRequest. */
  thirdAction?: {
    kind: EnemyThirdActionKind;
    hookId?: string;
    params?: Record<string, unknown>;
  };
  /** Public-information tactical rationale (used for shared-language combat barks). */
  tacticalInsight?: TacticalInsight;
}

export function decideEnemyAction(
  enemy: Combatant,
  allCombatants: Combatant[],
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>,
  round?:number,
  lightSources:MapLightSource[]=encounter.lightSources??[],darknessZones:DarknessZone[]=encounter.darknessZones??[],nativeGeometry?:GroundGeometry,
  random:()=>number=Math.random,
  battleMemory?: EnemyBattleMemory
): EnemyDecision {
  const free=nativeGeometry?.strike&&chooseFreeStrikeFollowup(enemy,allCombatants,nativeGeometry.strike);
  if(free)return free;
  if (cannotAct(enemy) || combatActionRestrictions(enemy,{id:'enemy-turn',traits:[]}).length) return {type:'end'};
  // A hazard's routine spreads its attacks: never the same creature twice in a turn.
  if(enemy.weapons.length&&enemy.weapons.every(w=>w.hazardRoutine)&&enemy.targetsAttackedThisTurn?.length)allCombatants=allCombatants.filter(t=>t.id===enemy.id||!enemy.targetsAttackedThisTurn!.includes(t.id));
  if(enemy.actionsRemaining<=0){
    // The bonus pool is restricted, not a fourth unrestricted action. Use
    // the same native Strike and movement admission for the legal choices.
    if(!enemy.quickenedAction||!nativeGeometry?.strike||hasCondition(enemy,'Confused')||hasCondition(enemy,'Fleeing'))return {type:'end'};
    const allowed=liveQuickenedActions(enemy.conditions);
    const foes=allCombatants.filter(t=>ordinaryEnemyHostileTarget(t,enemy)&&packTargetKnown(enemy,t)).sort((a,b)=>creatureDistanceFt(enemy,a)-creatureDistanceFt(enemy,b));
    if(allowed===null||allowed.includes('strike')){
      for(const target of foes)for(const weapon of enemy.weapons){
        if(!strikePilotIssues(allCombatants,enemy.id,target.id,weapon.id,nativeGeometry.strike,'ordinary',1,false,undefined,true).length)return {type:'strike',targetId:target.id,weapon};
      }
    }
    if((allowed===null||allowed.includes('stride'))&&foes.length){
      const target=foes[0],distance=creatureDistanceFt(enemy,target);
      const cells=[...computeReachableCells(enemy,encounter,tileMap,allCombatants,'stride').keys()].map(key=>{const [x,y]=key.split(',').map(Number);return {x,y,d:creatureDistanceFt({...enemy,x,y},target)};}).filter(p=>p.d<distance).sort((a,b)=>a.d-b.d);
      const dest=cells.find(p=>planGroundMovement(allCombatants,enemy.id,'stride',p.x,p.y,nativeGeometry).route==='resolver');
      if(dest)return {type:'move',moveMode:'stride',destX:dest.x,destY:dest.y};
    }
    return {type:'end'};
  }

  const leap=enemy.burrowDepthFt&&chooseLanding(enemy,allCombatants,allCombatants.filter(c=>c.side!==enemy.side&&!c.defeated&&c.currentHp>0),nativeGeometry);
  if(leap)return {type:'landing',landing:leap};
  const burrow=chooseBurrow(enemy,allCombatants,nativeGeometry);
  if(burrow&&!burrowDepartureIssue(allCombatants,enemy.id,nativeGeometry))return {type:'burrow',destX:burrow.x,destY:burrow.y,burrowSurface:burrow.surface};
  if(enemy.burrowDepthFt)return {type:'end'};
  if(containedById(enemy))return enemy.escapeLockedThisTurn?{type:'end'}:{type:'escape'};
  if(canNativeEnemyRetch(enemy,nativeGeometry?.strike,allCombatants))return {type:'retch'};

  // Escape from a lodged-object effect even when it only reduces Speed.
  if(hasCondition(enemy,'Impaled')&&!enemy.escapeLockedThisTurn)return {type:'escape',escapeStride:true};

  // Restrained creatures must Escape.
  if (hasCondition(enemy, 'Restrained')) {
    return enemy.escapeLockedThisTurn ? { type: 'end' } : { type: 'escape',escapeStride:true };
  }

  if (hasCondition(enemy, 'Prone') && !hasCondition(enemy, 'Grabbed') && !hasCondition(enemy, 'Immobilized')) {
    if(canStandInFootprint(enemy,allCombatants))return { type: 'stand' };
    const choices=[...computeReachableCells(enemy,encounter,tileMap,allCombatants,'crawl').keys()].map(k=>k.split(',').map(Number));
    const dest=choices.find(([x,y])=>canStandInFootprint({...enemy,x,y},allCombatants));
    if(dest)return {type:'move',moveMode:'crawl',destX:dest[0],destY:dest[1]};
    return {type:'end'};
  }

  if(hasCondition(enemy,'Calmed')||hasCondition(enemy,'Deeply Calmed'))return {type:'end'};
  // Fear and commands come before its own plans; a creature held in place tries to get free.
  const compelled=compelledStride(enemy,allCombatants,encounter,tileMap);
  if(compelled){
    if(hasCondition(enemy,'Grabbed')&&hasCondition(enemy,'Fleeing'))return enemy.escapeLockedThisTurn?{type:'end'}:{type:'escape',escapeStride:true};
    if(compelled!=='none')return {type:'move',moveMode:'stride',destX:compelled.x,destY:compelled.y};
    if(hasCondition(enemy,'Fleeing')||!enemy.conditions.some(c=>c.name==='Compelled Approach'&&c.firstActionWindow))return {type:'end'};
  }

  if (!allCombatants.some(c=>c.conditions.some(k=>k.carriesFromId===enemy.id))&&(getConditionValue(enemy, 'Disarmed') >= 2||enemy.conditions.some(elbowGripCondition)&&!!enemyRegripWeapon(enemy)) && enemy.actionsRemaining >= 1) {
    return { type: 'regrip' };
  }

  const pickup=chooseEnemyPickup(enemy,allCombatants,nativeGeometry)??chooseEnemyPickupApproach(enemy,allCombatants,nativeGeometry);if(pickup)return pickup;

  const nourish=chooseBloodNourishment(enemy,allCombatants,nativeGeometry?.strike);
  if(nourish)return {type:'blood-nourishment',targetId:nourish};

  // Ordinary tactical choices use the same hostile roster as native enemy
  // abilities, including allied NPCs but excluding incapacitated recipients.
  const liveParty = allCombatants.filter(c=>ordinaryEnemyHostileTarget(c,enemy)&&!c.burrowDepthFt&&interiorLine(enemy,c)!==false);
  const livePcs=liveParty.filter(c=>packTargetKnown(enemy,c));
  if(livePcs.length===0&&liveParty.length&&nativeGeometry?.strike&&!packSeekIssue(enemy,nativeGeometry.strike))return {type:'pack-seek'};
  if (livePcs.length === 0) return { type: 'end' };
  if(round!==undefined&&enemy.currentHp<=enemy.maxHp-4&&!wispFeedIssue(enemy,allCombatants,{encounterId:encounter.id,round},tileMap))return {type:'feed'};

  const dose=chooseNpcHealingDose(enemy);
  const pocket=dose&&enemy.carriedItems?.find(i=>i.consumableId===dose.id);
  if(pocket&&enemy.actionsRemaining>=1&&!enemy.heldItemHands?.[pocket.id]&&nativeGeometry&&planEquipmentAction(allCombatants,enemy.id,'basic:draw',{kind:'item',itemId:pocket.id},nativeGeometry).route==='resolver')return {type:'draw',carriedItemId:pocket.id};
  if(nativeGeometry?.strike&&publishedNpcDoseStockValid(enemy)&&enemy.heldWeaponHands){
    const smoke=enemy.consumables?.find(i=>smokeBallRadius(i.equipmentSourceId)&&i.usedThisSession<i.quantity),link=enemy.carriedItems?.find(i=>i.consumableId===smoke?.id);
    if(smoke&&link&&enemy.currentHp*2<=enemy.maxHp){
     if(enemy.heldItemHands?.[link.id]===2)return {type:'terrain-consumable',terrainItemId:smoke.id};
     if(planEquipmentAction(allCombatants,enemy.id,'basic:draw',{kind:'item',itemId:link.id},nativeGeometry).route==='resolver')return {type:'draw',carriedItemId:link.id};
     if(enemy.actionsRemaining>=2&&!(dose&&pocket&&enemy.heldItemHands?.[pocket.id])){
      const w=enemy.weapons.find(w=>weaponHands(w)>0&&weaponHeld(enemy,w)&&planEquipmentAction(allCombatants,enemy.id,'basic:stow',{kind:'weapon',weaponId:w.id},nativeGeometry).route==='resolver');
      if(w)return {type:'stow',weapon:w};
     }
    }
    if(!Object.keys(enemy.heldWeaponHands).length&&!Object.keys(enemy.heldItemHands??{}).length&&enemy.actionsRemaining>=2){
      const w=enemy.weapons.find(w=>!w.isRanged&&weaponHands(w)>0&&planEquipmentAction(allCombatants,enemy.id,'basic:draw',{kind:'weapon',weaponId:w.id},nativeGeometry).route==='resolver');
      if(w)return {type:'draw',weapon:w};
    }
  }
  if (hasCondition(enemy, 'Grabbed') || hasCondition(enemy, 'Immobilized') || hasCondition(enemy, 'Escape-bound Speed Penalty')) {
    const meleeWep = enemy.weapons.find((w) => !w.isRanged&&carriedMeleeReady(enemy,w)&&!publishedPhysicalWeaponIssue(enemy,w)&&(!npcPocketGrip(enemy)||weaponHeld(enemy,w)));
    const hasMeleeTarget =
      meleeWep &&
      livePcs.some(
        (pc) => withinCreatureReach(enemy,pc,meleeReachFt(enemy,meleeWep))
      );
    if (!hasMeleeTarget || enemy.tactics === 'ranged_skirmisher') {
      if (!enemy.escapeLockedThisTurn) return { type: 'escape',escapeStride:true };
    }
  }

  if(nativeGeometry?.strike&&enemy.attacksThisTurn>0&&enemy.currentHp*2<=enemy.maxHp&&ownsMonsterScamper(enemy)){
    const cells=scamperReachableCells(enemy,encounter,tileMap,allCombatants,true);
    const routes=[...cells.entries()].sort((a,b)=>a[1].cost-b[1].cost);
    for(const [key] of routes){
      const [x,y]=key.split(',').map(Number);
      if(planScamperMove(allCombatants,enemy.id,x,y,nativeGeometry,true).move)return {type:'scamper',destX:x,destY:y};
    }
  }

  const sortedByDist = [...livePcs].sort(
    (a, b) =>
      creatureDistanceFt(enemy,a) -
      creatureDistanceFt(enemy,b)
  );
  const nearestPc = sortedByDist[0];
  const distToNearest = creatureDistanceFt(enemy,nearestPc);
  // Do not inspect hidden PC statistics.
  const profile=enemyAIProfile(enemy,encounter.enemyDifficulty);
  const parry=chooseEnemyWeaponParry(enemy,distToNearest,nativeGeometry,profile.sentience==='mindless');
  if(parry)return {type:'parry',weapon:parry};
  const canAttack=enemy.attacksThisTurn<profile.attackLimit;
  const refill=canAttack&&nativeGeometry?.strike&&chooseRefill(enemy,livePcs);
  if(refill)return {type:'reload',weapon:refill};
  const allies=allCombatants.filter(c=>c.side==='enemy'&&c.id!==enemy.id&&!c.defeated&&!cannotAct(c));
  const weights=tacticalWeights(profile);
  const pickTargetWithInsight=(candidates:Combatant[],bonus?:(pc:Combatant)=>boolean,flanks=false,weapons?:readonly WeaponAttack[]):{target:Combatant;insight?:TacticalInsight}|undefined=>{
    // Mindless creatures attack whatever is closest.
    const pool=profile.sentience==='mindless'?candidates.slice(0,1):candidates;
    const insights=new Map<string,TacticalInsight|undefined>();
    const chosen=chooseEnemyOption(pool.map(pc=>{
      const appraisal=evaluateTargetTacticalBonus(enemy,pc,allies,allCombatants,profile,battleMemory,weapons??enemy.weapons,round);
      insights.set(pc.id,appraisal.insight);
      return {value:pc,score:scoreEnemyTarget(profile,{
        distanceFt:creatureDistanceFt(enemy,pc),
        flanked:flanks&&isFlankedBy(pc,enemy,allCombatants),
        alliesNear:allies.filter(a=>creatureDistanceFt(a,pc)<=10).length,
        flatCheckDC:getTargetVisibilityState(enemy,pc,encounter,tileMap,lightSources,darknessZones).flatCheckDC,
        attackedThisTurn:Boolean(enemy.targetsAttackedThisTurn?.includes(pc.id)),
        abilityBonus:bonus?.(pc),
        tacticalBonus:appraisal.scoreDelta,
      })};
    }),profile.variety,random);
    return chosen?{target:chosen,insight:insights.get(chosen.id)}:undefined;
  };
  const pickTarget=(candidates:Combatant[],bonus?:(pc:Combatant)=>boolean,flanks=false):Combatant|undefined=>pickTargetWithInsight(candidates,bonus,flanks)?.target;

  if(round!==undefined&&enemy.actionsRemaining>=2&&enemy.attacksThisTurn===0&&distToNearest<=5&&!wispDarkState(enemy)&&!wispGoDarkIssue(enemy))return {type:'go-dark'};
  if(enemy.actionsRemaining===3&&enemy.attacksThisTurn===0&&distToNearest<=25&&nativeGeometry?.strike&&ownsSlinkInShadows(enemy)&&nativeHideAvailable(allCombatants,enemy,nativeGeometry.strike))return {type:'hide'};
  if(distToNearest<=25&&nativeGeometry?.strike&&creatureForm(enemy)&&creatureForm(enemy)!=='equine'&&planCreatureForm(allCombatants,enemy.id,'equine','Large',nativeGeometry.strike))return {type:'change-creature-form'};
  if(distToNearest<=25&&nativeGeometry?.strike&&chooseInnateSelfSize(enemy,allCombatants,nativeGeometry.strike))return {type:'innate-self-size'};
  const steal=nativeGeometry?.strike&&chooseStealShadow(enemy,allCombatants,nativeGeometry.strike);
  if(steal)return {type:'steal-shadow',targetId:steal};
  const radial=nativeGeometry?.strike&&chooseRadialFollowup(enemy,allCombatants,nativeGeometry.strike);
  if(radial)return {type:'radial-followup',targetId:enemy.lastStrikeHit!.targetId,radialDirection:radial};
  const escape=nativeGeometry&&distToNearest<=15&&(enemy.attacksThisTurn>0||enemy.currentHp<enemy.maxHp/2)?chooseDiversionThenSneak(enemy,allCombatants,nativeGeometry):undefined;
  if(escape)return {type:'diversion-sneak',diversionSneak:escape};
  // Swallowing what it already holds comes first, while it has no attack penalty.
  const prey=nativeGeometry?.strike&&livePcs.find(t=>planSwallowWhole(allCombatants,enemy.id,t.id,nativeGeometry.strike!));
  if(prey&&enemy.attacksThisTurn===0)return {type:'swallow-whole',targetId:prey.id};
  const series=nativeGeometry?.strike&&choosePublishedStrikeSeries(enemy,allCombatants,nativeGeometry.strike);
  if(series)return {type:'strike-series',strikeSeries:series};
  const focused=nativeGeometry?.strike&&chooseFocusedStrike(enemy,allCombatants,nativeGeometry.strike);
  if(focused)return {type:'focused-strike',targetId:focused.targetId,weapon:enemy.weapons.find(w=>w.id===focused.weaponId)};
  const rolling=nativeGeometry?.strike&&chooseHeldStrike(enemy,allCombatants,nativeGeometry.strike);
  if(rolling)return {type:'held-strike',targetId:rolling.targetId,weapon:enemy.weapons.find(w=>w.id===rolling.weaponId)};
  const long=nativeGeometry?.strike&&chooseLongStrike(enemy,allCombatants,nativeGeometry.strike);
  if(long)return {type:'long-strike',targetId:long.targetId,weapon:enemy.weapons.find(w=>w.id===long.weaponId)};
  const spit=nativeGeometry?.strike&&canAttack?chooseAttachingStrike(enemy,livePcs,encounter,tileMap):undefined;
  if(spit)return {type:'strike',targetId:spit.targetId,weapon:spit.weapon};
  if(prey)return {type:'swallow-whole',targetId:prey.id};
  const renewal=nativeGeometry?.strike&&chooseGrabRenewal(enemy,allCombatants,nativeGeometry.strike);
  if(renewal)return {type:'monster-grab',targetId:renewal};
  const lastTarget=livePcs.find(c=>c.id===enemy.lastStrikeHit?.targetId);
  if(lastTarget&&nativeGeometry?.strike?.immediateFollowupHit?.damageDealt===true&&poisonToothCandidate(enemy,lastTarget))return {type:'poison-tooth',targetId:lastTarget.id};
  const lastWeapon=enemy.weapons.find(w=>w.id===enemy.lastStrikeHit?.weaponId);
  if(lastTarget&&lastWeapon&&withinCreatureReach(enemy,lastTarget,meleeReachFt(enemy,lastWeapon))&&!checkCreatureLine(enemy,lastTarget,tileMap).blocked){
    const followup=followupAbility(enemy,lastTarget,lastWeapon);
    if(followup==='grab'&&isReviewedGrabWeapon(lastWeapon.id)){
      if(nativeGeometry?.strike&&reviewedGrabWeapon(enemy,lastWeapon)&&!monsterGrabIssue(allCombatants,enemy.id,lastTarget.id,nativeGeometry.strike))return {type:'monster-grab',targetId:lastTarget.id};
    }else if(followup&&(!reviewedWolfJaws(enemy,lastWeapon)||!nativeGeometry||nativeGeometry.strike&&!wolfKnockdownIssue(allCombatants,enemy.id,lastTarget.id,nativeGeometry.strike)))return {type:'followup',targetId:lastTarget.id,followup};
  }
  const held=chooseHeldDamageAction(enemy,allCombatants,nativeGeometry?.strike);
  if(held)return held;
  // Mending requires enough missing HP.
  for(const [i,ab] of (enemy.abilities??[]).entries()) {
    if(ab.type!=='heal'||!ab.frequency||typeof ab.actions!=='number'||ab.actions>enemy.actionsRemaining)continue;
    const target=enemyMendingTargets(enemy,ab,allCombatants,tileMap)[0];
    if(target&&!enemyAbilityIssue(enemy,ab,i,encounter.id,round??1,target.id))return {type:'ability',abilityIndex:i,targetId:target.id};
  }

  const meleeWeapons = enemy.weapons.filter(w => !w.isRanged&&carriedMeleeReady(enemy,w)&&!publishedPhysicalWeaponIssue(enemy,w)&&(!npcPocketGrip(enemy)||weaponHeld(enemy,w))).sort((a,b) => b.attackBonus-a.attackBonus || b.reachFt-a.reachFt || (b.damageDice*(b.damageDie+1)/2+b.damageBonus)-(a.damageDice*(a.damageDie+1)/2+a.damageBonus));
  const meleeWeapon = meleeWeapons[0];
  const rangeFor=(w:WeaponAttack,n=6)=>rangedStrikeLimitFt(w,strikeRangeIncrement(enemy,w),n);
  const rangedWeapon = enemy.weapons.find(w=>w.isRanged&&!isReviewedThrownWeaponId(w.id)&&w.id!==GUARD_CROSSBOW_ID&&!isPublishedReloadWeaponId(w.id)&&rangeFor(w)>0&&(!npcPocketGrip(enemy)||weaponHeld(enemy,w)));
  const rangedNeedsReload = Boolean(rangedWeapon?.reload && rangedWeapon.loaded===false);
  const reloadReady=()=>rangedWeapon&&canEnemyReload(allCombatants,enemy,rangedWeapon,nativeGeometry);
  const rangedMaxRangeFt=rangedWeapon?rangeFor(rangedWeapon):0;
  const rangedPreferredFt=rangedWeapon?Math.min(rangedMaxRangeFt,rangeFor(rangedWeapon,2)):0;
  const preferredSpacingFt = Math.min(30,rangedPreferredFt);
  const hazardsDisabled = Boolean(nativeGeometry?.movementConsequences?.hazardsDisabled);
  const authoredCharge=canAttack&&nativeGeometry&&chooseAuthoredCharge(enemy,allCombatants,nearestPc,nativeGeometry);
  const engulf=canAttack?chooseEngulf(enemy,allCombatants,livePcs,nativeGeometry):undefined;
  if(choosesDustForm(enemy,allCombatants,livePcs,nativeGeometry))return {type:'dust-form'};
  const landing=canAttack?chooseLanding(enemy,allCombatants,livePcs,nativeGeometry):undefined;
  const lineRush=canAttack?chooseRush(enemy,allCombatants,livePcs,nativeGeometry):undefined;
  const cloud=canAttack?chooseCreatureCloud(enemy,allCombatants,livePcs,nativeGeometry):undefined;
  const trail=canAttack?chooseTrailStride(enemy,allCombatants,livePcs,nativeGeometry):undefined;

  // Sapient multi-action 3-action turn planner:
  // Preserves bespoke reviewed creature activities, bespoke finite/crossbow/bottle
  // ranged weapons (when no melee target is in reach), and bespoke movement, while
  // letting sapient enemies evaluate ordered 1-, 2-, and 3-action combinations
  // across abilities, Strikes, Reload, native Step, native Raise a Shield, and
  // registered third-action hooks.
  if (profile.sentience === 'sapient') {
    const nativeActivityAvailable = !nativeGeometry || !!nativeGeometry.strike;
    const hasBespokeActivity = Boolean(
      authoredCharge ||
      trail ||
      engulf ||
      landing ||
      lineRush ||
      cloud ||
      (nativeActivityAvailable && !nativeGeometry?.strike?.regeneration?.grants.length && chooseHeftCrate(enemy, allCombatants, encounter, tileMap, nativeGeometry)) ||
      (nativeActivityAvailable && round !== undefined && enemy.actionsRemaining >= 2 && enemy.attacksThisTurn === 0 && distToNearest > 5 && chooseDockhandSwig(enemy,allCombatants,{encounterId:encounter.id,round},tileMap,nativeGeometry)) ||
      (nativeActivityAvailable && round !== undefined && chooseBosunCommand(enemy, allCombatants, { encounterId: encounter.id, round }, tileMap, encounter)) ||
      (nativeActivityAvailable && reviewedBosunPike(enemy) && enemy.actionsRemaining >= 2 && enemy.attacksThisTurn === 0 && sortedByDist.some((pc) => withinCreatureReach(enemy, pc, meleeReachFt(enemy, reviewedBosunPike(enemy)!)) && !checkCreatureLine(enemy, pc, tileMap, meleeReachFt(enemy, reviewedBosunPike(enemy)!), true).blocked)) ||
      (nativeGeometry?.strike && (!canAttack || (enemy.actionsRemaining === 1 && distToNearest <= 20)) && (chooseDrench(enemy, allCombatants, nativeGeometry.strike) || chooseAnimalShield(enemy, allCombatants, nativeGeometry.strike) || chooseClockworkDefense(enemy, allCombatants, nativeGeometry.strike))) ||
      (nativeGeometry && chooseAstralPounce(enemy, allCombatants, nearestPc, nativeGeometry)) ||
      enemy.weapons.some((w) => reviewedSedacthyJaws(enemy, w) && enemy.attacksThisTurn === 0 && sortedByDist.some((pc) => withinCreatureReach(enemy, pc, meleeReachFt(enemy, w)) && !checkCreatureLine(enemy, pc, tileMap).blocked && !pc.immunities?.some((i) => i.toLowerCase() === 'bleed') && !pc.conditions.some((c) => c.name === 'Persistent Damage' && c.damageType === 'bleed'))),
    );
    const hasMeleeInReach =
      canAttack &&
      meleeWeapons.length > 0 &&
      sortedByDist.some(
        (pc) =>
          meleeWeapons.some((w) => withinCreatureReach(enemy, pc, meleeReachFt(enemy, w))) &&
          !checkCreatureLine(enemy, pc, tileMap).blocked,
      );
    const hasBespokeRangedOutsideMelee =
      !hasMeleeInReach &&
      round !== undefined &&
      canAttack &&
      Boolean(
        (enemy.weapons.some((w) => isPublishedReloadWeaponId(w.id)) && nativeGeometry?.strike && !npcRangedThreat(enemy, allCombatants, tileMap)) ||
        (reviewedGuardCrossbow(enemy) && !npcRangedThreat(enemy, allCombatants, tileMap)) ||
        (reviewedCarriedThrow(enemy) && !bottleRangedWindowUnsupported(enemy, allCombatants, tileMap)),
      );

    if (!hasBespokeActivity && !hasBespokeRangedOutsideMelee && !cavalryMount(enemy, allCombatants)) {
      const planned = planEnemyTurnAction({
        enemy,
        allCombatants,
        livePcs,
        allies,
        encounter,
        tileMap,
        profile,
        round,
        lightSources,
        darknessZones,
        nativeGeometry,
        meleeWeapons,
        rangedWeapon,
        rangedPreferredFt,
        rangedMaxRangeFt,
        preferredSpacingFt,
        battleMemory,
        random,
        hazardsDisabled,
      });
      if (planned) {
        if (planned.type === 'move' || planned.type === 'fly') {
          // Let bespoke movement activities take precedence over generic Stride/Fly when available.
          const { reachable: bespokeReachable } = enemyMovementCells(enemy, encounter, tileMap, allCombatants);
          const hasBespokeMove = Boolean(
            (nativeGeometry?.strike && chooseInnateTeleport(enemy,allCombatants,nativeGeometry.strike,nearestPc)) ||
            (nativeGeometry?.strike && chooseWrigglingRush(enemy, allCombatants, nearestPc, nativeGeometry)) ||
            (nativeGeometry && chooseSwimTogether(enemy, allCombatants, nearestPc, nativeGeometry)) ||
            (nativeGeometry?.strike && chooseJet(enemy, allCombatants, nativeGeometry.strike, nearestPc, bespokeReachable)) ||
            (round !== undefined && chooseAstralBlink(enemy, allCombatants, { encounter, tileMap, lightSources, darknessZones, round }, nearestPc, bespokeReachable)),
          );
          const mover=cavalryMount(enemy,allCombatants)??enemy;
          if (!hasBespokeMove&&(!nativeGeometry||(planned.destX!==undefined&&planned.destY!==undefined&&planGroundMovement(allCombatants,mover.id,planned.type==='fly'?'fly':planned.moveMode??'stride',planned.destX,planned.destY,nativeGeometry).route==='resolver'))) return planned;
        } else {
          return planned;
        }
      }
    }
  }

  // Affordable, in-range abilities (Intelligence-scaled save, damage-type, and AoE selection).
  if (enemy.abilities && enemy.abilities.length > 0 && enemy.attacksThisTurn === 0) {
    let bestAbility: { abilityIndex: number; targetId?: string; score: number; insight?: TacticalInsight } | undefined;
    for (let i = 0; i < enemy.abilities.length; i++) {
      const ab = enemy.abilities[i];
      if(nativeGeometry?.nativeSaveAbilityIndices?.includes(i))continue;
      if (typeof ab.actions === 'number' && ab.actions <= enemy.actionsRemaining) {
        if(ab.type==='spell'&&ab.spell){
          if((ab.spell.isInnate&&!ab.spell.isCantrip&&ab.spell.publishedSpellSourceId)||isPreparedEnemySave(ab))continue;
          const plan=planMonsterSpellTargets(enemy,ab.spell,allCombatants,encounter,tileMap);
          const targetId=plan?.aimTargetId??plan?.targets[0]?.id;
          if(plan&&!enemyAbilityIssue(enemy,ab,i,encounter.id,round??1,targetId)){
            const scored=evaluateAbilityTacticalScore(enemy,ab,plan.targets,allies,profile,battleMemory,round);
            if(!bestAbility||scored.score>bestAbility.score){
              bestAbility={abilityIndex:i,targetId,score:scored.score,insight:scored.insight};
            }
          }
        }
        if(ab.type==='aoe'){
          const aoeTargets=weights.tier==='mindless'?[nearestPc]:sortedByDist;
          for(const pc of aoeTargets){
            if(creatureDistanceFt(enemy,pc)>(ab.rangeFt??25))continue;
            if(!areaAimAcceptable(enemy,ab,pc,allCombatants))continue;
            if(enemyAbilityIssue(enemy,ab,i,encounter.id,round??1,pc.id))continue;
            const center=ab.areaShape==='emanation'?enemy:pc;
            const radius=ab.areaRadiusFt??0;
            const caught=radius>0?livePcs.filter(t=>creatureDistanceFt(center,t)<=radius):[pc];
            const scored=evaluateAbilityTacticalScore(enemy,ab,caught.length?caught:[pc],allies,profile,battleMemory,round);
            if(!bestAbility||scored.score>bestAbility.score){
              bestAbility={abilityIndex:i,targetId:pc.id,score:scored.score,insight:scored.insight};
            }
          }
        }
        if (ab.type === 'debuff') {
          if(weights.tier==='mindless'||!battleMemory&&!weights.usesAssumedCues){
            const target=debuffTarget(enemy,ab,i,sortedByDist,encounter,tileMap,round??1,lightSources,darknessZones);
            if(target){
              const scored=evaluateAbilityTacticalScore(enemy,ab,[target],allies,profile,battleMemory,round);
              if(!bestAbility||scored.score>bestAbility.score){
                bestAbility={abilityIndex:i,targetId:target.id,score:scored.score,insight:scored.insight};
              }
            }
          }else{
            for(const pc of sortedByDist){
              const legal=debuffTarget(enemy,ab,i,[pc],encounter,tileMap,round??1,lightSources,darknessZones);
              if(!legal)continue;
              const scored=evaluateAbilityTacticalScore(enemy,ab,[legal],allies,profile,battleMemory,round);
              if(!bestAbility||scored.score>bestAbility.score){
                bestAbility={abilityIndex:i,targetId:legal.id,score:scored.score,insight:scored.insight};
              }
            }
          }
        }
      }
    }
    if(bestAbility){
      return {type:'ability',abilityIndex:bestAbility.abilityIndex,targetId:bestAbility.targetId,...(bestAbility.insight?{tacticalInsight:bestAbility.insight}:{})};
    }
  }

  const threatenedByWitnessedReaction =
    weights.reactionCaution >= 0.7 &&
    enemy.actionsRemaining >= 2 &&
    livePcs.some((pc) => {
      const facts = getEffectiveFactsForEnemy(battleMemory, enemy.id, pc);
      return Boolean(facts.witnessedReactiveStrike) && creatureDistanceFt(enemy, pc) <= Math.max(5, facts.observedReachFt);
    });

  if (rangedWeapon && (enemy.tactics === 'ranged_skirmisher' || enemy.tactics === 'caster_support') && !threatenedByWitnessedReaction) {
    const losTarget = sortedByDist.find((pc) => {
      const d = creatureDistanceFt(enemy,pc);
      return (
        d <= rangedPreferredFt &&
        !checkCreatureLine(enemy,pc,tileMap).blocked
      );
    });
    if (losTarget) {
      if (rangedNeedsReload) {
        if (reloadReady()) {
          return { type: 'reload', weapon: rangedWeapon };
        }
      } else if (canAttack) {
        const picked=pickTargetWithInsight(sortedByDist.filter(pc=>{const d=creatureDistanceFt(enemy,pc);return d<=rangedPreferredFt&&!checkCreatureLine(enemy,pc,tileMap).blocked;}),undefined,false,[rangedWeapon]);
        const target=picked?.target??losTarget;
        const wEval=evaluateWeaponForTarget(enemy,rangedWeapon,target,profile,battleMemory,round);
        const tacticalInsight=wEval.insight&&(!picked?.insight||wEval.insight.priority>picked.insight.priority)?wEval.insight:picked?.insight;
        return { type: 'strike', targetId: target.id, weapon: rangedWeapon, ...(tacticalInsight?{tacticalInsight}:{}) };
      }
    }
  }

  // A live board may supply movement geometry without native Strike geometry
  // (legacy dynamic effects). These activities have no legacy executor. Do
  // not choose them in that state; continue ordinary tactical selection.
  // Geometry-free inspection callers retain their existing decision previews.
  const nativeActivityAvailable=!nativeGeometry||!!nativeGeometry.strike;
  const crateThrow=nativeActivityAvailable&&!nativeGeometry?.strike?.regeneration?.grants.length?chooseHeftCrate(enemy,allCombatants,encounter,tileMap,nativeGeometry):undefined;
  if(crateThrow)return {type:'heft-crate',crateThrow};
  const wreck=nativeActivityAvailable&&enemy.attacksThisTurn>=2&&distToNearest>5?chooseBattlefieldObjectStrike(enemy,encounter,tileMap):undefined;
  if(wreck)return {type:'object-strike-series',destX:wreck.x,destY:wreck.y};
  if(nativeActivityAvailable&&round!==undefined&&enemy.actionsRemaining>=2&&enemy.attacksThisTurn===0&&distToNearest>5){
   const swig=chooseDockhandSwig(enemy,allCombatants,{encounterId:encounter.id,round},tileMap,nativeGeometry);
   if(swig)return swig;
  }
  const command=!nativeActivityAvailable||round===undefined?undefined:chooseBosunCommand(enemy,allCombatants,{encounterId:encounter.id,round},tileMap,encounter);
  if(command)return {type:'command',targetId:command.targetId,commandMode:command.mode};
  const pike=nativeActivityAvailable?reviewedBosunPike(enemy):undefined;
  if(pike&&enemy.actionsRemaining>=2&&enemy.attacksThisTurn===0){
    const fist=reviewedBosunFist(enemy);
    // Pick only a branch the common native activity can actually settle.
    // A movement-only board must not select an unavailable activity.
    for(const target of sortedByDist.filter(pc=>withinCreatureReach(enemy,pc,meleeReachFt(enemy,pike))&&!checkCreatureLine(enemy,pc,tileMap,meleeReachFt(enemy,pike),true).blocked)){
      if(nativeGeometry&&enemy.actionsRemaining===3&&publishedPhysicalWeaponIssue(enemy,pike)&&
        planEquipmentAction(allCombatants,enemy.id,'basic:draw',{kind:'weapon',weaponId:pike.id},nativeGeometry).route==='resolver')return {type:'draw',weapon:pike};
      const shift=bosunPikeShift(enemy,target,allCombatants,encounter,tileMap);
      const legal=(ids:string[])=>!nativeGeometry?.strike||!pairedActivityIssues(allCombatants,'pike-and-strike',enemy.id,target.id,ids,nativeGeometry.strike).length;
      const canShift=!!shift&&legal([pike.id]);
      const canFist=!!fist&&legal([pike.id,fist.id]);
      if(canShift&&isFlankedBy(enemy,target,allCombatants))return {type:'pike',targetId:target.id,weapon:pike};
      if(canFist&&fist)return {type:'pike',targetId:target.id,weapon:pike,followupWeaponId:fist.id};
      if(canShift)return {type:'pike',targetId:target.id,weapon:pike};
    }
  }

  if(nativeGeometry?.strike&&(!canAttack||enemy.actionsRemaining===1&&distToNearest<=20)){
    if(chooseDrench(enemy,allCombatants,nativeGeometry.strike))return {type:'drench'};
    const animal=chooseAnimalShield(enemy,allCombatants,nativeGeometry.strike);
    if(animal)return {type:'animal-shield',targetId:animal};
    const recipient=chooseClockworkDefense(enemy,allCombatants,nativeGeometry.strike);
    if(recipient)return {type:'clockwork-defense',targetId:recipient};
  }
  if(engulf)return {type:'engulf',engulf};
  if(authoredCharge)return {type:'authored-charge',charge:authoredCharge};
  if(landing)return {type:'landing',landing};
  if(cloud)return {type:'creature-cloud',destX:cloud.x,destY:cloud.y};
  if(lineRush)return {type:'rush',destX:lineRush.x,destY:lineRush.y};
  if(trail)return {type:'trail-stride',destX:trail.x,destY:trail.y};
  const pounce=nativeGeometry?chooseAstralPounce(enemy,allCombatants,nearestPc,nativeGeometry):undefined;
  if(pounce)return {type:'astral-pounce',pounce};

  const bleedingJaws=enemy.weapons.find(w=>reviewedSedacthyJaws(enemy,w));
  if(bleedingJaws&&enemy.attacksThisTurn===0){const prey=sortedByDist.find(pc=>withinCreatureReach(enemy,pc,meleeReachFt(enemy,bleedingJaws))&&!checkCreatureLine(enemy,pc,tileMap).blocked&&!pc.immunities?.some(i=>i.toLowerCase()==='bleed')&&!pc.conditions.some(c=>c.name==='Persistent Damage'&&c.damageType==='bleed'));if(prey)return {type:'strike',targetId:prey.id,weapon:bleedingJaws};}
  if(nativeActivityAvailable&&profile.sentience==='instinctive'){
    const instinct=chooseAnimalSkillAction({actor:enemy,virtualCombatants:allCombatants,nativeGeometry,tileMap,sortedByDist,meleeWeapons},random);
    if(instinct)return instinct;
  }
  if (canAttack && meleeWeapons.length > 0) {
    const pack=reviewedPackAttack(enemy);
    const inReachAny = sortedByDist.filter((pc) =>
      meleeWeapons.some((w) => withinCreatureReach(enemy, pc, meleeReachFt(enemy, w))) && !checkCreatureLine(enemy, pc, tileMap).blocked
    );
    if (inReachAny.length > 0) {
      const picked=pickTargetWithInsight(inReachAny,pack?pc=>countAlliesWithMeleeReach(enemy,pc,allCombatants,tileMap)>=2:undefined,true,meleeWeapons);
      const target=picked?.target??inReachAny[0];
      const legalWeapons=byWorthInReach(meleeWeapons.filter((w)=>withinCreatureReach(enemy,target,meleeReachFt(enemy,w))));
      let bestWeapon=legalWeapons[0];
      let bestWeaponScore=-Infinity;
      let bestWeaponInsight:TacticalInsight|undefined;
      let avoidedInsight:TacticalInsight|undefined;
      for(let wi=0;wi<legalWeapons.length;wi++){
        const w=legalWeapons[wi];
        const wEval=evaluateWeaponForTarget(enemy,w,target,profile,battleMemory,round);
        if(wEval.insight?.kind==='avoid_resistance'&&(!avoidedInsight||wEval.insight.priority>avoidedInsight.priority)){
          avoidedInsight=wEval.insight;
        }
        // Preserve baseline weapon rank ordering when no witnessed damage/reach adjustments differentiate them.
        const score=(legalWeapons.length-wi)*0.5+wEval.scoreDelta;
        if(score>bestWeaponScore){
          bestWeaponScore=score;
          bestWeapon=w;
          bestWeaponInsight=wEval.insight;
        }
      }
      const effectiveWeaponInsight=bestWeaponInsight??(bestWeapon!==legalWeapons[0]?avoidedInsight:undefined);
      const tacticalInsight=effectiveWeaponInsight&&(!picked?.insight||effectiveWeaponInsight.priority>picked.insight.priority)?effectiveWeaponInsight:picked?.insight;
      if(bestWeapon)return { type: 'strike', targetId: target.id, weapon: bestWeapon, ...(tacticalInsight?{tacticalInsight}:{}) };
    }
  }

  // Finite stock requires native admission.
  const finite=enemy.weapons.find(w=>isPublishedReloadWeaponId(w.id));
  if(finite&&round!==undefined&&nativeGeometry?.strike&&canAttack){
    const clock={encounterId:encounter.id,round},request=publishedReloadRequest('preview',enemy,finite.id);
    const target=sortedByDist.find(pc=>creatureDistanceFt(enemy,pc)<=(finite.rangeIncrementFt??0)*2&&!checkCreatureLine(enemy,pc,tileMap).blocked);
    if(target&&request&&!publishedReloadStockIssue(enemy,finite.id,clock)){
      if(finite.loaded===true&&!publishedReloadStrikeIssue(enemy,finite,clock,encounter)&&!strikePilotIssues(allCombatants,enemy.id,target.id,finite.id,nativeGeometry.strike,'ordinary',1).length)return {type:'strike',targetId:target.id,weapon:finite};
      const issue=publishedReloadIssue(enemy,request.actionId,clock,encounter);
      if(finite.loaded===false&&!issue)return {type:'reload',weapon:finite};
      if(finite.loaded===false&&issue==='A free hand is required to reload'&&enemy.actionsRemaining>=2){
        const other=enemy.weapons.find(w=>w.id!==finite.id&&(enemy.heldWeaponHands?.[w.id]??0)>0&&publishedPhysicalWeaponHands(enemy,w.id)!==undefined&&planEquipmentAction(allCombatants,enemy.id,'basic:stow',{kind:'weapon',weaponId:w.id},nativeGeometry).route==='resolver');
        if(other)return {type:'stow',weapon:other};
      }
      if(enemy.shieldHeld&&enemy.heldWeaponHands&&(enemy.heldWeaponHands[finite.id]??0)===0&&enemy.actionsRemaining>=2&&planEquipmentAction(allCombatants,enemy.id,'basic:stow',{kind:'shield'},nativeGeometry).route==='resolver')return {type:'stow',shield:true};
      if(enemy.heldWeaponHands&&(enemy.heldWeaponHands[finite.id]??0)===0&&planEquipmentAction(allCombatants,enemy.id,'basic:draw',{kind:'weapon',weaponId:finite.id},nativeGeometry).route==='resolver')return {type:'draw',weapon:finite};
    }
  }
  const crossbow=reviewedGuardCrossbow(enemy);
  if(crossbow&&round!==undefined&&canAttack){
    const clock={encounterId:encounter.id,round};
    const target=sortedByDist.find(pc=>creatureDistanceFt(enemy,pc)<=crossbow.rangeIncrementFt!*2&&!checkLineAndCover(enemy.x,enemy.y,pc.x,pc.y,tileMap).blocked);
    if(target&&!guardBoltIssue(enemy,clock)){
      if(crossbow.loaded===true)return {type:'strike',targetId:target.id,weapon:crossbow};
      if(!guardReloadIssue(enemy,clock))return {type:'reload',weapon:crossbow};
    }
  }
  const bottle=reviewedCarriedThrow(enemy);
  if(bottle&&round!==undefined&&canAttack){
    const clock={encounterId:encounter.id,round};
    const target=sortedByDist.find(pc=>creatureDistanceFt(enemy,pc)<=bottle.rangeIncrementFt!*2&&!checkCreatureLine(enemy,pc,tileMap).blocked);
    if(target&&!carriedThrowStockIssue(enemy,clock,bottle.id)){
      const pair=publishedPhysicalThrowBinding(enemy,bottle.id);
      if(pair){
        if(nativeGeometry?.strike&&physicalModeReady(enemy,pair,bottle)&&!strikePilotIssues(allCombatants,enemy.id,target.id,bottle.id,nativeGeometry.strike,'ordinary',1).length)return {type:'strike',targetId:target.id,weapon:bottle,groundLanding:enemyPhysicalLanding(enemy,bottle,target,nativeGeometry)};
        const canonical=enemy.weapons.find(w=>w.id===physicalGripKey(pair));
        if(canonical&&nativeGeometry&&(enemy.heldWeaponHands?.[canonical.id]??0)===0&&planEquipmentAction(allCombatants,enemy.id,'basic:draw',{kind:'weapon',weaponId:canonical.id},nativeGeometry).route==='resolver')return {type:'draw',weapon:canonical};
      }else{
        if(bottle.loaded===true)return {type:'strike',targetId:target.id,weapon:bottle};
        if(nativeActivityAvailable&&enemy.actionsRemaining>=2&&!bottleDrawIssue(enemy,clock))return {type:'draw-bottle'};
      }
    }
  }

  // Reload before repositioning or next round.
  if (rangedWeapon && rangedNeedsReload && reloadReady()) {
    return { type: 'reload', weapon: rangedWeapon };
  }

  // Preserve established detection while closing on a known opponent.
  // The common Sneak planner, not the AI, owns speed, legality and effects.
  if(nativeGeometry?.strike&&usesFlightForSneak(enemy)&&detectionFor(enemy.conditions,nearestPc.id)!=='observed'){
    const cells=computeReachableCells(enemy,encounter,tileMap,allCombatants,'sneak',undefined,false,undefined,5,nativeGeometry.strike.nowSeconds);
    for(const key of cells.keys()){
      const [x,y]=key.split(',').map(Number),projected={...enemy,x,y};
      if(creatureDistanceFt(projected,nearestPc)>=distToNearest||
        !sheltered(encounterHideShelter(allCombatants.map(c=>c.id===enemy.id?projected:c),projected,nativeGeometry.strike,'sneak')(nearestPc)))cells.delete(key);
    }
    const destination=chooseEnemyMovementDestination(enemy,nearestPc,allCombatants,tileMap,cells,meleeWeapon,rangedWeapon,preferredSpacingFt,distToNearest,profile);
    if(destination&&planGroundMovement(allCombatants,enemy.id,'sneak',destination.x,destination.y,nativeGeometry).route==='resolver')
      return {type:'move',moveMode:'sneak',destX:destination.x,destY:destination.y};
  }
  const mover=cavalryMount(enemy,allCombatants)??enemy;
  const {flight,reachable,swimDestinations}=enemyMovementCells(mover,encounter,tileMap,allCombatants);
  // A ladder, when it is the way or the shorter one to somebody it can fight.
  const canShoot=!!rangedWeapon&&sortedByDist.some(pc=>creatureDistanceFt(enemy,pc)<=rangedMaxRangeFt&&!checkCreatureLine(enemy,pc,tileMap).blocked);
  const raised=[...tileMap.values()].some(t=>t.raised||t.mound);
  const way=raised&&nativeGeometry?.strike&&mover===enemy&&!flight&&!canShoot?chooseWay(enemy,livePcs,allCombatants,nativeGeometry.strike,{reachFt:Math.max(0,...meleeWeapons.map(w=>meleeReachFt(enemy,w))),rangeFt:rangedWeapon?rangedMaxRangeFt:0},reachable):undefined;
  if(way?.go==='ladder')return {type:'ladder',ladder:way.choice};
  if(way?.go==='climb'&&nativeGeometry&&planGroundMovement(allCombatants,enemy.id,'climb',way.x,way.y,nativeGeometry).route==='resolver')return {type:'move',moveMode:'climb',destX:way.x,destY:way.y};
  const walk=way?.go==='walk'&&nativeGeometry&&planGroundMovement(allCombatants,enemy.id,'stride',way.x,way.y,nativeGeometry).route==='resolver'?{type:'move' as const,destX:way.x,destY:way.y}:undefined;
  if(walk&&way?.go==='walk'&&way.toLadder)return walk;
  const rush=nativeGeometry?.strike&&chooseWrigglingRush(enemy,allCombatants,nearestPc,nativeGeometry);
  if(rush)return {type:'wriggling-rush',rush};
  const together=nativeGeometry&&chooseSwimTogether(enemy,allCombatants,nearestPc,nativeGeometry);
  if(together)return {type:'swim-together',swimTogether:together};
  const jet=nativeGeometry?.strike&&chooseJet(enemy,allCombatants,nativeGeometry.strike,nearestPc,reachable);
  if(jet)return {type:'jet',destX:jet.x,destY:jet.y};
  const teleport=nativeGeometry?.strike&&chooseInnateTeleport(enemy,allCombatants,nativeGeometry.strike,nearestPc);
  if(teleport)return {type:'innate-teleport',destX:teleport.x,destY:teleport.y};
  const blink=round===undefined?undefined:chooseAstralBlink(enemy,allCombatants,{encounter,tileMap,lightSources,darknessZones,round},nearestPc,reachable);
  if(blink)return {type:'astral-blink',destX:blink.x,destY:blink.y};
  const destInsights=new Map<string,TacticalInsight|undefined>();
  const destination=chooseEnemyMovementDestination(enemy,nearestPc,allCombatants,tileMap,reachable,meleeWeapon,rangedWeapon,preferredSpacingFt,distToNearest,profile,(cx,cy,cz)=>{
    const routePath=(reachable.get(tileKey(cx,cy)) as { path?: string[] } | undefined)?.path;
    const evalResult=evaluateDestinationTacticalDelta({enemy,cx,cy,cz,nearestPc,hostiles:livePcs,allies,allCombatants,tileMap,profile,memory:battleMemory,meleeWeapon,rangedWeapon,round,pathKeys:routePath,hazardsDisabled});
    destInsights.set(tileKey(cx,cy),evalResult.insight);
    return evalResult.scoreDelta;
  },nativeGeometry?(x,y)=>planGroundMovement(allCombatants,mover.id,flight?'fly':swimDestinations.has(tileKey(x,y))?'swim':'stride',x,y,nativeGeometry).route==='resolver':undefined);
  if(destination){
    const tacticalInsight=destInsights.get(tileKey(destination.x,destination.y));
    return {type:flight?'fly':'move',...(swimDestinations.has(tileKey(destination.x,destination.y))?{moveMode:'swim' as const}:{}),destX:destination.x,destY:destination.y,...(tacticalInsight?{tacticalInsight}:{})};
  }

  // Around what somebody raised, even where the first steps lead away.
  if(walk)return walk;

  if (rangedWeapon && !rangedNeedsReload && canAttack) {
    const losTarget = pickTarget(sortedByDist.filter(
      (pc) =>
        creatureDistanceFt(enemy,pc)+lensDistanceFt(allCombatants,enemy,pc) <= rangedMaxRangeFt &&
        !checkCreatureLine(enemy,pc,tileMap).blocked
    ));
    if (losTarget) {
      return { type: 'strike', targetId: losTarget.id, weapon: rangedWeapon };
    }
  }

  // Shut in or shut out: break through.
  if (canAttack && nativeActivityAvailable) {
    const breach=chooseBreach(enemy,livePcs,allCombatants,{tileMap,encounter,round,turnOwnerId:nativeGeometry?.strike?.turnOwnerId}),weapon=breach&&enemy.weapons.find(w=>w.id===breach.weaponId);
    if(breach&&weapon){
      const landing=weapon.isRanged?wallThrowLanding(enemy,weapon,breach,nativeGeometry):undefined;
      return {type:'strike-wall',destX:breach.x,destY:breach.y,wallSide:breach.side,weapon,...(landing?{groundLanding:landing}:{})};
    }
  }
  return { type: 'end' };
}
