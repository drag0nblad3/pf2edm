import { enemyAbilityIssue, enemyMendingTargets } from './enemyAbilityLimits';
import { meleeReachFt } from './sizeEffects';
import {rangedStrikeLimit} from './weaponRange';
import {strikeRangeIncrement} from '../../playerRules';
import { creatureDistanceFt, withinCreatureReach, canStandInFootprint } from './gridGeometry';
import { checkCreatureLine } from './visibility';
import {planMonsterSpellTargets} from '../integration/monsterSpellTargeting';
import {reviewedBosunPike,bosunPikeShift,reviewedBosunFist} from '../integration/bosunPike';
import {reviewedSedacthyJaws} from '../integration/sedacthy';
import {chooseClockworkDefense} from '../integration/clockworkSoldier';
import {chooseBosunCommand,type BosunCommandMode} from '../integration/bosunCommand';
import {packTargetKnown,packSeekIssue,hasReviewedEnemySeek} from '../integration/packAnimalSeek';
import {chooseMorayJaws} from '../integration/morayJaws';
import {chooseMistConstrict,chooseWolfWorry} from '../integration/monsterConstrict';
import {isReviewedGrabWeapon,reviewedGrabWeapon,monsterGrabIssue,chooseGrabRenewal,chooseImprovedGrab} from '../integration/monsterGrab';
import {reviewedPackAttack,reviewedWolfJaws,wolfKnockdownIssue} from '../integration/packAnimals';
import {countAlliesWithMeleeReach} from '../integration/meleeReach';
import {chooseAstralPounce,type PounceSelection} from '../integration/astralPounce';
import type {GroundGeometry} from '../integration/groundMovement';
import {chooseAstralBlink} from '../integration/astralBlink';
import {chooseHeftCrate} from '../integration/dockhandHeftCrate';
import type {CrateThrow} from '../integration/battlefieldObjects';
import {GUARD_CROSSBOW_ID,reviewedGuardCrossbow,guardBoltIssue,guardReloadIssue,npcRangedThreat} from '../integration/guardWeapons';
import {isPublishedReloadWeaponId,publishedReloadRequest,publishedReloadIssue,publishedReloadStockIssue,publishedReloadStrikeIssue,publishedPhysicalWeaponIssue,publishedPhysicalWeaponHands} from '../integration/publishedReloadStock';
import {planEquipmentAction} from '../integration/equipmentActions';
import {strikePilotIssues} from '../integration/atomicStrike';
import {isReviewedThrownWeaponId,carriedMeleeReady,reviewedCarriedThrow,carriedThrowStockIssue,bottleDrawIssue,bottleRangedWindowUnsupported} from '../integration/dockhandBottle';
import {publishedPhysicalThrowBinding,physicalModeReady,physicalGripKey} from '../integration/physicalWeaponModes';
import {dockhandSwigIssue} from '../integration/dockhandSwig';
import {wispFeedIssue,wispGoDarkIssue} from '../integration/wispAbilities';
import {wispDarkState} from '../integration/wispVisibility';
import { publishedMonsterFeatures, followupAbility } from '../../monsterRules';
import {
  CharacterSheet,
  Combatant,
  CombatEncounterData,
  ConditionInstance,
  ConditionName,
  DarknessZone,
  EnemyStatblock,
  GridTile,
  LightLevel,
  MapLightSource,
  WeaponAttack,
} from '../../../types/pf2e';
import { tileKey, buildTileMap, getTileElevationFt, getPf2eDistanceFt, getPf2eDistanceFt3D } from './gridGeometry';
import { hasCondition, unseenStateFor, getConditionValue, addOrUpdateCondition, removeCondition, tickConditionDurations, cannotAct } from './conditionState';
import { isWall, isLightBlocker, checkLineAndCover, computeSquareLightLevel, getTargetVisibilityState } from './visibility';
import { computeReachableCells,reviewedFlySpeed,reviewedHorizontalFlightCells } from './reachability';
import { combatActionRestrictions } from '../integration/combatConditionProjection';
import { isFlankedBy } from './statistics';
import { enemyAIProfile, chooseEnemyOption, scoreEnemyTarget, flankSeekingBonus } from './enemyCognition';

export interface EnemyDecision {
  type: 'stand' | 'escape' | 'regrip' | 'move' | 'fly' | 'strike' | 'reload' | 'stow' | 'draw' | 'ability' | 'followup' | 'monster-grab' | 'improved-grab' | 'mist-constrict' | 'wolf-worry' | 'moray-jaws' | 'pike' | 'command' | 'swig' | 'draw-bottle' | 'heft-crate' | 'clockwork-defense' | 'pack-seek' | 'astral-pounce' | 'astral-blink' | 'feed' | 'go-dark' | 'end';
  followup?: 'grab'|'knockdown';
  moveMode?:'stride'|'crawl';
  targetId?: string;
  destX?: number;
  destY?: number;
  weapon?: WeaponAttack;
  shield?:true;
  abilityIndex?: number;
  followupWeaponId?:string;
  commandMode?:BosunCommandMode;
  crateThrow?:CrateThrow;
  pounce?:PounceSelection;
}

/**
 * Tactical Enemy AI adapted for 24x30 Flip-Mat distances & 2.5-ft elevation
 */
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
  // Legacy AI can otherwise choose a Strike or special action despite a
  // hard condition restriction. This AI has no mental-only action choices.
  if (enemy.actionsRemaining <= 0 || cannotAct(enemy) ||
      combatActionRestrictions(enemy,{id:'enemy-turn',traits:[]}).length) return { type: 'end' };

  // Restrained creatures cannot attack or move — must Escape first!
  if (hasCondition(enemy, 'Restrained')) {
    return enemy.escapeLockedThisTurn ? { type: 'end' } : { type: 'escape' };
  }

  if (hasCondition(enemy, 'Prone') && !hasCondition(enemy, 'Grabbed') && !hasCondition(enemy, 'Immobilized')) {
    if(canStandInFootprint(enemy,allCombatants))return { type: 'stand' };
    const choices=[...computeReachableCells(enemy,encounter,tileMap,allCombatants,'crawl').keys()].map(k=>k.split(',').map(Number));
    const dest=choices.find(([x,y])=>canStandInFootprint({...enemy,x,y},allCombatants));
    if(dest)return {type:'move',moveMode:'crawl',destX:dest[0],destY:dest[1]};
    return {type:'end'};
  }

  // A crit Disarm knocked the weapon to the ground: spend 1◆ Interact to pick it up before striking.
  // (A weakened grip, value 1, ends on its own at the start of this turn, so no action is spent on it.)
  if (getConditionValue(enemy, 'Disarmed') >= 2 && enemy.actionsRemaining >= 1) {
    return { type: 'regrip' };
  }

  const liveParty = allCombatants.filter(
    (c) => c.side === 'pc' && !c.defeated && !hasCondition(c, 'Dying') && !(c.currentHp===0&&hasCondition(c,'Unconscious'))
  );
  const livePcs=liveParty.filter(c=>packTargetKnown(enemy,c));
  if(livePcs.length===0&&liveParty.length&&hasReviewedEnemySeek(enemy)&&nativeGeometry?.strike&&!packSeekIssue(enemy,nativeGeometry.strike))return {type:'pack-seek'};
  if (livePcs.length === 0) return { type: 'end' };
  if(round!==undefined&&enemy.currentHp<=enemy.maxHp-4&&!wispFeedIssue(enemy,allCombatants,{encounterId:encounter.id,round},tileMap))return {type:'feed'};

  // If Grabbed/Immobilized and ranged skirmisher (or no foe in melee reach), attempt Escape!
  if (hasCondition(enemy, 'Grabbed') || hasCondition(enemy, 'Immobilized')) {
    const meleeWep = enemy.weapons.find((w) => !w.isRanged&&carriedMeleeReady(enemy,w)&&!publishedPhysicalWeaponIssue(enemy,w));
    const hasMeleeTarget =
      meleeWep &&
      livePcs.some(
        (pc) => withinCreatureReach(enemy,pc,meleeReachFt(enemy,meleeWep))
      );
    if (!hasMeleeTarget || enemy.tactics === 'ranged_skirmisher') {
      if (!enemy.escapeLockedThisTurn) return { type: 'escape' };
    }
  }

  const sortedByDist = [...livePcs].sort(
    (a, b) =>
      creatureDistanceFt(enemy,a) -
      creatureDistanceFt(enemy,b)
  );
  const nearestPc = sortedByDist[0];
  const distToNearest = creatureDistanceFt(enemy,nearestPc);
  // Cognition (Int, mindless, instinct) and GM pressure decide how many
  // attacks to make and which target to pick. Never by PC HP, AC or saves.
  const profile=enemyAIProfile(enemy,encounter.enemyDifficulty);
  const canAttack=enemy.attacksThisTurn<profile.attackLimit;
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
  const renewal=nativeGeometry?.strike&&chooseGrabRenewal(enemy,allCombatants,nativeGeometry.strike);
  if(renewal)return {type:'monster-grab',targetId:renewal};
  const lastTarget=livePcs.find(c=>c.id===enemy.lastStrikeHit?.targetId);
  const lastWeapon=enemy.weapons.find(w=>w.id===enemy.lastStrikeHit?.weaponId);
  if(lastTarget&&lastWeapon&&withinCreatureReach(enemy,lastTarget,meleeReachFt(enemy,lastWeapon))&&!checkCreatureLine(enemy,lastTarget,tileMap).blocked){
    const followup=followupAbility(enemy,lastTarget,lastWeapon);
    if(followup==='grab'&&isReviewedGrabWeapon(lastWeapon.id)){
      if(nativeGeometry?.strike&&reviewedGrabWeapon(enemy,lastWeapon)&&!monsterGrabIssue(allCombatants,enemy.id,lastTarget.id,nativeGeometry.strike))return {type:'monster-grab',targetId:lastTarget.id};
    }else if(followup&&(!reviewedWolfJaws(enemy,lastWeapon)||!nativeGeometry||nativeGeometry.strike&&!wolfKnockdownIssue(allCombatants,enemy.id,lastTarget.id,nativeGeometry.strike)))return {type:'followup',targetId:lastTarget.id,followup};
  }
  const moray=nativeGeometry?.strike&&chooseMorayJaws(enemy,allCombatants,nativeGeometry.strike);
  if(moray)return {type:'moray-jaws',targetId:moray};
  const worry=nativeGeometry?.strike&&chooseWolfWorry(enemy,allCombatants,nativeGeometry.strike);
  if(worry)return {type:'wolf-worry',targetId:worry};
  const constrict=nativeGeometry?.strike&&chooseMistConstrict(enemy,allCombatants,nativeGeometry.strike);
  if(constrict)return {type:'mist-constrict',targetId:constrict};
  // Authored construct mending is a tactical priority only when enough HP is missing.
  for(const [i,ab] of (enemy.abilities??[]).entries()) {
    if(ab.type!=='heal'||!ab.frequency||typeof ab.actions!=='number'||ab.actions>enemy.actionsRemaining)continue;
    const target=enemyMendingTargets(enemy,ab,allCombatants,tileMap)[0];
    if(target&&!enemyAbilityIssue(enemy,ab,i,encounter.id,round??1,target.id))return {type:'ability',abilityIndex:i,targetId:target.id};
  }
  // Use special AoE / debuff ability if sufficient actions available and in range
  if (enemy.abilities && enemy.abilities.length > 0 && enemy.attacksThisTurn === 0) {
    for (let i = 0; i < enemy.abilities.length; i++) {
      const ab = enemy.abilities[i];
      if (typeof ab.actions === 'number' && ab.actions <= enemy.actionsRemaining) {
        if(ab.type==='spell'&&ab.spell&&!enemyAbilityIssue(enemy,ab,i,encounter.id,round??1,nearestPc.id)){
          const plan=planMonsterSpellTargets(enemy,ab.spell,allCombatants,encounter,tileMap);
          if(plan)return {type:'ability',abilityIndex:i,targetId:plan.aimTargetId??plan.targets[0]?.id};
        }
        if (ab.type === 'aoe' && distToNearest <= (ab.rangeFt ?? 25) && !enemyAbilityIssue(enemy,ab,i,encounter.id,round??1,nearestPc.id)) {
          return { type: 'ability', abilityIndex: i, targetId: nearestPc.id };
        }
        if (ab.type === 'debuff') {
          const target=sortedByDist.find(pc=>getPf2eDistanceFt3D(enemy.x,enemy.y,enemy.zFt,pc.x,pc.y,pc.zFt)<=(ab.rangeFt??30)&&!hasCondition(pc,ab.conditionApplied?.name??'Frightened')&&!checkLineAndCover(enemy.x,enemy.y,pc.x,pc.y,tileMap).blocked&&!enemyAbilityIssue(enemy,ab,i,encounter.id,round??1,pc.id));
          if(target)return {type:'ability',abilityIndex:i,targetId:target.id};
        }
      }
    }
  }

  const meleeWeapons = enemy.weapons.filter(w => !w.isRanged&&carriedMeleeReady(enemy,w)&&!publishedPhysicalWeaponIssue(enemy,w)).sort((a,b) => b.attackBonus-a.attackBonus || b.reachFt-a.reachFt || (b.damageDice*(b.damageDie+1)/2+b.damageBonus)-(a.damageDice*(a.damageDie+1)/2+a.damageBonus));
  const meleeWeapon = meleeWeapons[0];
  const rangedWeapon = enemy.weapons.find((w) => w.isRanged&&!isReviewedThrownWeaponId(w.id)&&w.id!==GUARD_CROSSBOW_ID&&!isPublishedReloadWeaponId(w.id)&&'limitFt' in rangedStrikeLimit(w,strikeRangeIncrement(enemy,w)));
  const rangedNeedsReload = Boolean(rangedWeapon && rangedWeapon.reload > 0 && rangedWeapon.loaded === false);
  const maxRange = rangedWeapon?rangedStrikeLimit(rangedWeapon,strikeRangeIncrement(enemy,rangedWeapon)):undefined;
  const preferredRange = rangedWeapon?rangedStrikeLimit(rangedWeapon,strikeRangeIncrement(enemy,rangedWeapon),2):undefined;
  const rangedMaxRangeFt = maxRange&&'limitFt' in maxRange?maxRange.limitFt:0;
  const rangedPreferredFt = preferredRange&&'limitFt' in preferredRange?Math.min(rangedMaxRangeFt,preferredRange.limitFt):0;
  const preferredSpacingFt = Math.min(30,rangedPreferredFt);

  // Ranged skirmisher / caster prefers shooting from high ground or range (and reloading crossbows!)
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
        if (enemy.actionsRemaining >= rangedWeapon.reload) {
          return { type: 'reload', weapon: rangedWeapon };
        }
      } else if (canAttack) {
        const target=pickTarget(sortedByDist.filter(pc=>{const d=creatureDistanceFt(enemy,pc);return d<=rangedPreferredFt&&!checkCreatureLine(enemy,pc,tileMap).blocked;}))??losTarget;
        return { type: 'strike', targetId: target.id, weapon: rangedWeapon };
      }
    }
  }

  const crateThrow=chooseHeftCrate(enemy,allCombatants,encounter,tileMap);
  if(crateThrow)return {type:'heft-crate',crateThrow};
  if(round!==undefined&&enemy.actionsRemaining>=2&&enemy.attacksThisTurn===0&&distToNearest>5&&!dockhandSwigIssue(enemy,allCombatants,{encounterId:encounter.id,round},tileMap))return {type:'swig'};
  const command=round===undefined?undefined:chooseBosunCommand(enemy,allCombatants,{encounterId:encounter.id,round},tileMap);
  if(command)return {type:'command',targetId:command.targetId,commandMode:command.mode};
  const pike=reviewedBosunPike(enemy);
  if(pike&&enemy.actionsRemaining>=2&&enemy.attacksThisTurn===0){
    const fist=reviewedBosunFist(enemy);
    const target=sortedByDist.find(pc=>withinCreatureReach(enemy,pc,meleeReachFt(enemy,pike))&&!checkCreatureLine(enemy,pc,tileMap,meleeReachFt(enemy,pike),true).blocked);
    if(target){
      // Prefer reposition against a flanked target; otherwise follow up with
      // the exact fist if supported. Board performs authoritative preflight.
      const shift=bosunPikeShift(enemy,target,allCombatants,encounter,tileMap);
      if(shift&&isFlankedBy(enemy,target,allCombatants))return {type:'pike',targetId:target.id,weapon:pike};
      if(fist)return {type:'pike',targetId:target.id,weapon:pike,followupWeaponId:fist.id};
      if(shift)return {type:'pike',targetId:target.id,weapon:pike};
    }
  }

  if(nativeGeometry?.strike&&(!canAttack||enemy.actionsRemaining===1&&distToNearest<=20)){
    const recipient=chooseClockworkDefense(enemy,allCombatants,nativeGeometry.strike);
    if(recipient)return {type:'clockwork-defense',targetId:recipient};
  }
  const pounce=nativeGeometry?chooseAstralPounce(enemy,allCombatants,nearestPc,nativeGeometry):undefined;
  if(pounce)return {type:'astral-pounce',pounce};

  const bleedingJaws=enemy.weapons.find(w=>reviewedSedacthyJaws(enemy,w));
  if(bleedingJaws&&enemy.attacksThisTurn===0){const prey=sortedByDist.find(pc=>creatureDistanceFt(enemy,pc)<=meleeReachFt(enemy,bleedingJaws)&&!checkCreatureLine(enemy,pc,tileMap).blocked&&!pc.immunities?.some(i=>i.toLowerCase()==='bleed')&&!pc.conditions.some(c=>c.name==='Persistent Damage'&&c.damageType==='bleed'));if(prey)return {type:'strike',targetId:prey.id,weapon:bleedingJaws};}
  // Melee strike if within reach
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

  // Finite stock must use native admission, not generic ranged heuristics.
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
        if(nativeGeometry?.strike&&physicalModeReady(enemy,pair,bottle)&&!strikePilotIssues(allCombatants,enemy.id,target.id,bottle.id,nativeGeometry.strike,'ordinary',1).length)return {type:'strike',targetId:target.id,weapon:bottle};
        const canonical=enemy.weapons.find(w=>w.id===physicalGripKey(pair));
        if(canonical&&nativeGeometry&&(enemy.heldWeaponHands?.[canonical.id]??0)===0&&planEquipmentAction(allCombatants,enemy.id,'basic:draw',{kind:'weapon',weaponId:canonical.id},nativeGeometry).route==='resolver')return {type:'draw',weapon:canonical};
      }else{
        if(bottle.loaded===true)return {type:'strike',targetId:target.id,weapon:bottle};
        if(enemy.actionsRemaining>=2&&!bottleDrawIssue(enemy,allCombatants,clock,tileMap))return {type:'draw-bottle'};
      }
    }
  }

  // Reload ranged weapon even if repositioning or preparing for next round
  if (rangedWeapon && rangedNeedsReload && enemy.actionsRemaining >= rangedWeapon.reload) {
    return { type: 'reload', weapon: rangedWeapon };
  }

  // Move to close distance (or set up a flank on the 24x30 Flip-Mat!)
  const flight=reviewedFlySpeed(enemy)!==undefined;
  const reachable = flight?reviewedHorizontalFlightCells(enemy,encounter,tileMap,allCombatants):computeReachableCells(enemy, encounter, tileMap, allCombatants, 'stride');
  const blink=round===undefined?undefined:chooseAstralBlink(enemy,allCombatants,{encounter,tileMap,lightSources,darknessZones,round},nearestPc,reachable);
  if(blink)return {type:'astral-blink',destX:blink.x,destY:blink.y};
  if (reachable.size > 0) {
    let bestCell: { x: number; y: number; score: number } | null = null;
    const reach = meleeReachFt(enemy,meleeWeapon);

    for (const [k] of reachable.entries()) {
      const [cx, cy] = k.split(',').map(Number);
      const cz = getTileElevationFt(cx, cy, tileMap);
      const d = creatureDistanceFt({...enemy,x:cx,y:cy,zFt:cz},nearestPc);

      let score = -d;
      if (enemy.tactics === 'ranged_skirmisher' && rangedWeapon) {
        const hasLos = !checkCreatureLine({...enemy,x:cx,y:cy,zFt:cz},nearestPc,tileMap).blocked;
        score = (hasLos ? 40 : -30) + cz * 2 - Math.abs(d - preferredSpacingFt);
      } else {
        if (withinCreatureReach({...enemy,x:cx,y:cy,zFt:cz},nearestPc,reach)) {
          score += 50;
          const virtualEnemy = { ...enemy, x: cx, y: cy, zFt: cz };
          if (isFlankedBy(nearestPc, virtualEnemy, allCombatants)) {
            score += flankSeekingBonus(profile);
          }
        }
      }

      if (!bestCell || score > bestCell.score) {
        bestCell = { x: cx, y: cy, score };
      }
    }

    if (bestCell) {
      const currentHasLos = !checkCreatureLine(enemy,nearestPc,tileMap).blocked;
      const currentScore =
        enemy.tactics === 'ranged_skirmisher' && rangedWeapon
          ? (currentHasLos ? 40 : -30) + enemy.zFt * 2 - Math.abs(distToNearest - preferredSpacingFt)
          : -distToNearest + (withinCreatureReach(enemy,nearestPc,reach) ? 50 : 0);
      if (bestCell.score > currentScore + 2) {
        return { type: flight?'fly':'move', destX: bestCell.x, destY: bestCell.y };
      }
    }
  }

  // Fallback ranged attack if stuck on balcony or out of melee (validating reload & max range!)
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
