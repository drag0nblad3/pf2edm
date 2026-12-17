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
import {choosePublishedStrikeSeries,type StrikeSeriesSelection} from '../integration/publishedStrikeSeries';
import {chooseRadialFollowup} from '../integration/radialStrikeFollowup';
import {chooseEnemyWeaponParry} from '../integration/weaponParryAction';
import {enemyAbilityIssue,enemyMendingTargets,areaAimAcceptable,debuffTarget,ordinaryEnemyHostileTarget} from './enemyAbilityLimits';
import {canNativeEnemyRetch} from '../integration/enemyRetch';
import {chooseEnemyPickup,chooseEnemyPickupApproach,enemyPhysicalLanding} from '../integration/enemyPhysicalPickup';
import type {PhysicalGroundCell} from '../integration/physicalGroundInventory';
import { meleeReachFt } from './sizeEffects';
import {rangedStrikeLimitFt} from './weaponRange';
import {strikeRangeIncrement} from '../../playerRules';
import { creatureDistanceFt, withinCreatureReach, canStandInFootprint } from './gridGeometry';
import { checkCreatureLine } from './visibility';
import {planMonsterSpellTargets} from '../integration/monsterSpellTargeting';
import {reviewedBosunPike,bosunPikeShift,reviewedBosunFist} from '../integration/bosunPike';
import {reviewedSedacthyJaws} from '../integration/sedacthy';
import {chooseClockworkDefense} from '../integration/clockworkSoldier';
import {chooseBosunCommand,type BosunCommandMode} from '../integration/bosunCommand';
import {packTargetKnown,packSeekIssue} from '../integration/packAnimalSeek';
import {chooseHeldDamageAction} from '../integration/monsterConstrict';
import {isReviewedGrabWeapon,reviewedGrabWeapon,monsterGrabIssue,chooseGrabRenewal,chooseImprovedGrab} from '../integration/monsterGrab';
import {reviewedPackAttack,reviewedWolfJaws,wolfKnockdownIssue} from '../integration/packAnimals';
import {countAlliesWithMeleeReach} from '../integration/meleeReach';
import {chooseAstralPounce,type PounceSelection} from '../integration/astralPounce';
import type {GroundGeometry} from '../integration/groundMovement';
import {chooseJet} from '../integration/grindylowJet';
import {chooseAstralBlink} from '../integration/astralBlink';
import {chooseHeftCrate} from '../integration/dockhandHeftCrate';
import type {CrateThrow} from '../integration/battlefieldObjects';
import {GUARD_CROSSBOW_ID,reviewedGuardCrossbow,guardBoltIssue,guardReloadIssue,npcRangedThreat} from '../integration/guardWeapons';
import {isPublishedReloadWeaponId,publishedReloadRequest,publishedReloadIssue,publishedReloadStockIssue,publishedReloadStrikeIssue,publishedPhysicalWeaponIssue,publishedPhysicalWeaponHands} from '../integration/publishedReloadStock';
import {planEquipmentAction,canEnemyReload} from '../integration/equipmentActions';
import {strikePilotIssues} from '../integration/atomicStrike';
import {pairedActivityIssues} from '../integration/pairedActivities';
import {isReviewedThrownWeaponId,carriedMeleeReady,reviewedCarriedThrow,carriedThrowStockIssue,bottleDrawIssue,bottleRangedWindowUnsupported} from '../integration/dockhandBottle';
import {publishedPhysicalThrowBinding,physicalModeReady,physicalGripKey} from '../integration/physicalWeaponModes';
import {dockhandSwigIssue} from '../integration/dockhandSwig';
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
import { tileKey, getTileElevationFt, getPf2eDistanceFt3D } from './gridGeometry';
import { hasCondition, getConditionValue, cannotAct } from './conditionState';
import { checkLineAndCover, getTargetVisibilityState } from './visibility';
import {cavalryMount} from './enemyCavalry';
import { computeReachableCells,enemyMovementCells,usesFlightForSneak } from './reachability';
import { combatActionRestrictions } from '../integration/combatConditionProjection';
import { isFlankedBy } from './statistics';
import { enemyAIProfile, chooseEnemyOption, scoreEnemyTarget, chooseEnemyMovementDestination } from './enemyCognition';

export interface EnemyDecision {
  swimTogether?:SwimTogetherSelection;
  rush?:RushSelection;
  type: 'hide' | 'scamper' | 'stand' | 'retch' | 'escape' | 'regrip' | 'pickup' | 'parry' | 'move' | 'fly' | 'strike' | 'reload' | 'stow' | 'draw' | 'ability' | 'followup' | 'radial-followup' | 'strike-series' | 'steal-shadow' | 'wriggling-rush' | 'monster-grab' | 'improved-grab' | 'blood-drain' | 'blood-nourishment' | 'mist-constrict' | 'wolf-worry' | 'moray-jaws' | 'pike' | 'command' | 'swig' | 'draw-bottle' | 'heft-crate' | 'clockwork-defense' | 'poison-tooth' | 'swim-together' | 'animal-shield' | 'drench' | 'pack-seek' | 'astral-pounce' | 'astral-blink' | 'jet' | 'feed' | 'go-dark' | 'end';
  strikeSeries?:StrikeSeriesSelection;
  followup?: 'grab'|'knockdown';
  radialDirection?:'away'|'toward';
  moveMode?:'stride'|'crawl'|'swim'|'sneak';
  targetId?: string;
  destX?: number;
  destY?: number;
  weapon?: WeaponAttack;
  groundItemId?:string;
  groundLanding?:PhysicalGroundCell;
  escapeStride?:true;
  shield?:true;
  abilityIndex?: number;
  followupWeaponId?:string;
  commandMode?:BosunCommandMode;
  crateThrow?:CrateThrow;
  pounce?:PounceSelection;
}

export function decideEnemyAction(
  enemy: Combatant,
  allCombatants: Combatant[],
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>,
  round?:number,
  lightSources:MapLightSource[]=encounter.lightSources??[],darknessZones:DarknessZone[]=encounter.darknessZones??[],nativeGeometry?:GroundGeometry,
  random:()=>number=Math.random
): EnemyDecision {
  const freeGrab=nativeGeometry?.strike&&chooseImprovedGrab(enemy,allCombatants,nativeGeometry.strike);
  if(freeGrab)return {type:'improved-grab',targetId:freeGrab};
  if (enemy.actionsRemaining <= 0 || cannotAct(enemy) ||
      combatActionRestrictions(enemy,{id:'enemy-turn',traits:[]}).length) return { type: 'end' };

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

  if ((getConditionValue(enemy, 'Disarmed') >= 2||enemy.conditions.some(elbowGripCondition)&&!!enemyRegripWeapon(enemy)) && enemy.actionsRemaining >= 1) {
    return { type: 'regrip' };
  }

  const pickup=chooseEnemyPickup(enemy,allCombatants,nativeGeometry)??chooseEnemyPickupApproach(enemy,allCombatants,nativeGeometry);if(pickup)return pickup;

  const nourish=chooseBloodNourishment(enemy,allCombatants,nativeGeometry?.strike);
  if(nourish)return {type:'blood-nourishment',targetId:nourish};

  // Ordinary tactical choices use the same hostile roster as native enemy
  // abilities, including allied NPCs but excluding incapacitated recipients.
  const liveParty = allCombatants.filter(ordinaryEnemyHostileTarget);
  const livePcs=liveParty.filter(c=>packTargetKnown(enemy,c));
  if(livePcs.length===0&&liveParty.length&&nativeGeometry?.strike&&!packSeekIssue(enemy,nativeGeometry.strike))return {type:'pack-seek'};
  if (livePcs.length === 0) return { type: 'end' };
  if(round!==undefined&&enemy.currentHp<=enemy.maxHp-4&&!wispFeedIssue(enemy,allCombatants,{encounterId:encounter.id,round},tileMap))return {type:'feed'};

  if (hasCondition(enemy, 'Grabbed') || hasCondition(enemy, 'Immobilized')) {
    const meleeWep = enemy.weapons.find((w) => !w.isRanged&&carriedMeleeReady(enemy,w)&&!publishedPhysicalWeaponIssue(enemy,w));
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
  const refill=canAttack&&nativeGeometry?.strike&&chooseRefill(enemy,allCombatants,livePcs,tileMap);
  if(refill)return {type:'reload',weapon:refill};
  const allies=allCombatants.filter(c=>c.side==='enemy'&&c.id!==enemy.id&&!c.defeated&&!cannotAct(c));
  const pickTarget=(candidates:Combatant[],bonus?:(pc:Combatant)=>boolean,flanks=false):Combatant|undefined=>{
    // Mindless creatures attack whatever is closest.
    const pool=profile.sentience==='mindless'?candidates.slice(0,1):candidates;
    return chooseEnemyOption(pool.map(pc=>({value:pc,score:scoreEnemyTarget(profile,{
      distanceFt:creatureDistanceFt(enemy,pc),
      flanked:flanks&&isFlankedBy(pc,enemy,allCombatants),
      alliesNear:allies.filter(a=>creatureDistanceFt(a,pc)<=10).length,
      flatCheckDC:getTargetVisibilityState(enemy,pc,encounter,tileMap,lightSources,darknessZones).flatCheckDC,
      attackedThisTurn:Boolean(enemy.targetsAttackedThisTurn?.includes(pc.id)),
      abilityBonus:bonus?.(pc),
    })})),profile.variety,random);
  };

  if(round!==undefined&&enemy.actionsRemaining>=2&&enemy.attacksThisTurn===0&&distToNearest<=5&&!wispDarkState(enemy)&&!wispGoDarkIssue(enemy))return {type:'go-dark'};
  if(enemy.actionsRemaining===3&&enemy.attacksThisTurn===0&&distToNearest<=25&&nativeGeometry?.strike&&ownsSlinkInShadows(enemy)&&nativeHideAvailable(allCombatants,enemy,nativeGeometry.strike))return {type:'hide'};
  const steal=nativeGeometry?.strike&&chooseStealShadow(enemy,allCombatants,nativeGeometry.strike);
  if(steal)return {type:'steal-shadow',targetId:steal};
  const radial=nativeGeometry?.strike&&chooseRadialFollowup(enemy,allCombatants,nativeGeometry.strike);
  if(radial)return {type:'radial-followup',targetId:enemy.lastStrikeHit!.targetId,radialDirection:radial};
  const series=nativeGeometry?.strike&&choosePublishedStrikeSeries(enemy,allCombatants,nativeGeometry.strike);
  if(series)return {type:'strike-series',strikeSeries:series};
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
  // Affordable, in-range abilities.
  if (enemy.abilities && enemy.abilities.length > 0 && enemy.attacksThisTurn === 0) {
    for (let i = 0; i < enemy.abilities.length; i++) {
      const ab = enemy.abilities[i];
      if (typeof ab.actions === 'number' && ab.actions <= enemy.actionsRemaining) {
        if(ab.type==='spell'&&ab.spell){
          // Ranked published innate casts are owned by the native daily ledger.
          if(ab.spell.isInnate&&!ab.spell.isCantrip&&ab.spell.publishedSpellSourceId)continue;
          const plan=planMonsterSpellTargets(enemy,ab.spell,allCombatants,encounter,tileMap);
          const targetId=plan?.aimTargetId??plan?.targets[0]?.id;
          if(plan&&!enemyAbilityIssue(enemy,ab,i,encounter.id,round??1,targetId))return {type:'ability',abilityIndex:i,targetId};
        }
        if(ab.type==='aoe'&&areaAimAcceptable(enemy,ab,nearestPc,allCombatants)&&distToNearest<=(ab.rangeFt??25)&&!enemyAbilityIssue(enemy,ab,i,encounter.id,round??1,nearestPc.id))
          return {type:'ability',abilityIndex:i,targetId:nearestPc.id};
        if (ab.type === 'debuff') {
          const target=debuffTarget(enemy,ab,i,sortedByDist,encounter,tileMap,round??1,lightSources,darknessZones);
          if(target)return {type:'ability',abilityIndex:i,targetId:target.id};
        }
      }
    }
  }

  const meleeWeapons = enemy.weapons.filter(w => !w.isRanged&&carriedMeleeReady(enemy,w)&&!publishedPhysicalWeaponIssue(enemy,w)).sort((a,b) => b.attackBonus-a.attackBonus || b.reachFt-a.reachFt || (b.damageDice*(b.damageDie+1)/2+b.damageBonus)-(a.damageDice*(a.damageDie+1)/2+a.damageBonus));
  const meleeWeapon = meleeWeapons[0];
  const rangeFor=(w:WeaponAttack,n=6)=>rangedStrikeLimitFt(w,strikeRangeIncrement(enemy,w),n);
  const rangedWeapon = enemy.weapons.find(w=>w.isRanged&&!isReviewedThrownWeaponId(w.id)&&w.id!==GUARD_CROSSBOW_ID&&!isPublishedReloadWeaponId(w.id)&&rangeFor(w)>0);
  const rangedNeedsReload = Boolean(rangedWeapon?.reload && rangedWeapon.loaded===false);
  const reloadReady=()=>rangedWeapon&&canEnemyReload(allCombatants,enemy,rangedWeapon,nativeGeometry);
  const rangedMaxRangeFt=rangedWeapon?rangeFor(rangedWeapon):0;
  const rangedPreferredFt=rangedWeapon?Math.min(rangedMaxRangeFt,rangeFor(rangedWeapon,2)):0;
  const preferredSpacingFt = Math.min(30,rangedPreferredFt);

  if (rangedWeapon && (enemy.tactics === 'ranged_skirmisher' || enemy.tactics === 'caster_support')) {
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
        const target=pickTarget(sortedByDist.filter(pc=>{const d=creatureDistanceFt(enemy,pc);return d<=rangedPreferredFt&&!checkCreatureLine(enemy,pc,tileMap).blocked;}))??losTarget;
        return { type: 'strike', targetId: target.id, weapon: rangedWeapon };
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
  if(nativeActivityAvailable&&round!==undefined&&enemy.actionsRemaining>=2&&enemy.attacksThisTurn===0&&distToNearest>5&&!dockhandSwigIssue(enemy,allCombatants,{encounterId:encounter.id,round},tileMap,nativeGeometry))return {type:'swig'};
  const command=!nativeActivityAvailable||round===undefined?undefined:chooseBosunCommand(enemy,allCombatants,{encounterId:encounter.id,round},tileMap);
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
  const pounce=nativeGeometry?chooseAstralPounce(enemy,allCombatants,nearestPc,nativeGeometry):undefined;
  if(pounce)return {type:'astral-pounce',pounce};

  const bleedingJaws=enemy.weapons.find(w=>reviewedSedacthyJaws(enemy,w));
  if(bleedingJaws&&enemy.attacksThisTurn===0){const prey=sortedByDist.find(pc=>creatureDistanceFt(enemy,pc)<=meleeReachFt(enemy,bleedingJaws)&&!checkCreatureLine(enemy,pc,tileMap).blocked&&!pc.immunities?.some(i=>i.toLowerCase()==='bleed')&&!pc.conditions.some(c=>c.name==='Persistent Damage'&&c.damageType==='bleed'));if(prey)return {type:'strike',targetId:prey.id,weapon:bleedingJaws};}
  for (const meleeWeapon of meleeWeapons) {
    const inReach = sortedByDist.filter(
      (pc) =>
        withinCreatureReach(enemy,pc,meleeReachFt(enemy,meleeWeapon)) && !checkCreatureLine(enemy,pc,tileMap).blocked
    );
    if (inReach.length > 0 && canAttack) {
      const pack=reviewedPackAttack(enemy);
      const target=pickTarget(inReach,pack?pc=>countAlliesWithMeleeReach(enemy,pc,allCombatants,tileMap)>=2:undefined,true)??inReach[0];
      return { type: 'strike', targetId: target.id, weapon: meleeWeapon };
    }
  }

  // Finite stock requires native admission.
  const finite=enemy.weapons.find(w=>isPublishedReloadWeaponId(w.id));
  if(finite&&round!==undefined&&nativeGeometry?.strike&&canAttack&&!npcRangedThreat(enemy,allCombatants,tileMap)){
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
  if(crossbow&&round!==undefined&&canAttack&&!npcRangedThreat(enemy,allCombatants,tileMap)){
    const clock={encounterId:encounter.id,round};
    const target=sortedByDist.find(pc=>getPf2eDistanceFt3D(enemy.x,enemy.y,enemy.zFt,pc.x,pc.y,pc.zFt)<=crossbow.rangeIncrementFt!*2&&!checkLineAndCover(enemy.x,enemy.y,pc.x,pc.y,tileMap).blocked);
    if(target&&!guardBoltIssue(enemy,clock)){
      if(crossbow.loaded===true)return {type:'strike',targetId:target.id,weapon:crossbow};
      if(!guardReloadIssue(enemy,allCombatants,clock,tileMap))return {type:'reload',weapon:crossbow};
    }
  }
  const bottle=reviewedCarriedThrow(enemy);
  if(bottle&&round!==undefined&&canAttack&&!bottleRangedWindowUnsupported(enemy,allCombatants,tileMap)){
    const clock={encounterId:encounter.id,round};
    const target=sortedByDist.find(pc=>getPf2eDistanceFt3D(enemy.x,enemy.y,enemy.zFt,pc.x,pc.y,pc.zFt)<=bottle.rangeIncrementFt!*2&&!checkCreatureLine(enemy,pc,tileMap).blocked);
    if(target&&!carriedThrowStockIssue(enemy,clock,bottle.id)){
      const pair=publishedPhysicalThrowBinding(enemy,bottle.id);
      if(pair){
        if(nativeGeometry?.strike&&physicalModeReady(enemy,pair,bottle)&&!strikePilotIssues(allCombatants,enemy.id,target.id,bottle.id,nativeGeometry.strike,'ordinary',1).length)return {type:'strike',targetId:target.id,weapon:bottle,groundLanding:enemyPhysicalLanding(enemy,bottle,target,nativeGeometry)};
        const canonical=enemy.weapons.find(w=>w.id===physicalGripKey(pair));
        if(canonical&&nativeGeometry&&(enemy.heldWeaponHands?.[canonical.id]??0)===0&&planEquipmentAction(allCombatants,enemy.id,'basic:draw',{kind:'weapon',weaponId:canonical.id},nativeGeometry).route==='resolver')return {type:'draw',weapon:canonical};
      }else{
        if(bottle.loaded===true)return {type:'strike',targetId:target.id,weapon:bottle};
        if(nativeActivityAvailable&&enemy.actionsRemaining>=2&&!bottleDrawIssue(enemy,allCombatants,clock,tileMap))return {type:'draw-bottle'};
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
  const {flight,reachable,swimDestinations}=enemyMovementCells(cavalryMount(enemy,allCombatants)??enemy,encounter,tileMap,allCombatants);
  const rush=nativeGeometry?.strike&&chooseWrigglingRush(enemy,allCombatants,nearestPc,nativeGeometry);
  if(rush)return {type:'wriggling-rush',rush};
  const together=nativeGeometry&&chooseSwimTogether(enemy,allCombatants,nearestPc,nativeGeometry);
  if(together)return {type:'swim-together',swimTogether:together};
  const jet=nativeGeometry?.strike&&chooseJet(enemy,allCombatants,nativeGeometry.strike,nearestPc,reachable);
  if(jet)return {type:'jet',destX:jet.x,destY:jet.y};
  const blink=round===undefined?undefined:chooseAstralBlink(enemy,allCombatants,{encounter,tileMap,lightSources,darknessZones,round},nearestPc,reachable);
  if(blink)return {type:'astral-blink',destX:blink.x,destY:blink.y};
  const destination=chooseEnemyMovementDestination(enemy,nearestPc,allCombatants,tileMap,reachable,meleeWeapon,rangedWeapon,preferredSpacingFt,distToNearest,profile);
  if(destination)return {type:flight?'fly':'move',...(swimDestinations.has(tileKey(destination.x,destination.y))?{moveMode:'swim' as const}:{}),destX:destination.x,destY:destination.y};

  if (rangedWeapon && !rangedNeedsReload && canAttack) {
    const losTarget = pickTarget(sortedByDist.filter(
      (pc) =>
        creatureDistanceFt(enemy,pc) <= rangedMaxRangeFt &&
        !checkCreatureLine(enemy,pc,tileMap).blocked
    ));
    if (losTarget) {
      return { type: 'strike', targetId: losTarget.id, weapon: rangedWeapon };
    }
  }

  return { type: 'end' };
}
