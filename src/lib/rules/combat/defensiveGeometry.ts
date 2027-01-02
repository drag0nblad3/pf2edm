import {checkCreatureLine} from './visibility';
import {projectRaisedWalls} from '../integration/auraStanceTerrain';
import {bodiesOf} from '../effects/mirrorSelf';
import {nextAttackOffGuard} from './nextAttack';
import {containedById} from '../effects/internalContainment';
import {clingingHolderOffGuard} from '../integration/clingingAttachment';
import {publishedAllAroundVision} from '../integration/monsterAllAroundVision';
import {ignoresAlliedLesserCover,thousandVisionsReach} from './classFeatPassives';
import {timedConsumableAllAroundVision} from '../integration/timedConsumableEffects';
import {pincerAttackOffGuard} from '../integration/commanderTacticAuthority';
import {publishedEnemyOffGuard} from '../imports/enemyEphemeralOffGuard';
import {liveEffectRules} from '../imports/liveEffectRules';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import type {Combatant} from '../../../types/pf2e';
import {meleeReachFt} from './sizeEffects';
import {footprintCenter,footprintWidth,creatureSizeRank,withinCreatureReach,oppositeSides,type Footprint,isNear} from './gridGeometry';
import {illusionFlanks,spendIllusion,withoutIllusions,FLANKING_ILLUSION} from './flankingIllusion';
import {hasCondition,cannotAct,unseenStateFor,conditionWithinSourceReach} from './conditionState';
import {soloDancerAvailable,ownedArchetypeGrant,alwaysReadyProtects} from '../imports/archetypeGrants';
import {hasSurpriseAttack} from '../integration/dedicationCombatEffects';
import {ownsAncestryFeat} from '../../ancestryFeatEffects';
import {ownsSureFeet} from '../../ancestryHeritageRules';
import {mastermindOffGuard,unbalancingBlowOffGuard,scoundrelFeintOffGuard} from '../../playerRules';
import {ownedAttackTargetOffGuard} from '../imports/runtimeModifiers';
import {hasLinkedSurpriseAttack} from '../imports/ownedEphemeral';
import {ownedOffGuardProtectionLevel,ownedGangUp,ownedPackTactics} from '../imports/ownedActorValues';
import {effectiveConditions} from '../effects/conditions';
import {projectCombatConditions} from '../integration/combatConditionProjection';
import {feintAttackOffGuard} from '../integration/feintAttackEffects';
import {liveThrallFlankers} from '../integration/thrallLifecycle';

/**
 * PF2e Flanking: Opposite sides / reach flanking + Rogue Gang Up support!
 */
function tinyHasReach(c: Combatant): boolean {
  return c.weapons.some((w) => !w.isRanged && meleeReachFt(c,w)>0);
}

const ownsBackToBack=(c:Combatant)=>c.side==='pc'&&!c.defeated&&!cannotAct(c)&&(c.level??0)>=8&&!!c.feats?.some(f=>f.publishedFeatSourceId==='feats:E7eceezD3NDmBVBb'||f.name.trim().toLowerCase()==='back to back');
const ownsBlindFight=(c:Combatant)=>(c.level??0)>=8&&!!c.feats?.some(f=>f.publishedFeatSourceId==='feats:y2XeMe1F18lIyo59'||f.name.trim().toLowerCase()==='blind-fight');

function rawFlankedBy(
  target: Combatant,
  attacker: Combatant,
  allCombatants: Combatant[]
): boolean {
  if(timedConsumableAllAroundVision(target.conditions)||publishedAllAroundVision(target)||hasCondition(target,'Watchful Gaze')||liveEffectRules(target).some(({rule})=>rule.key==='RollOption'&&rule.option==='self:condition:off-guard:ignore:flanking'))return false;
  // Constant Gaze: nobody of its owner's level or lower flanks it.
  if((attacker.level??0)<=(target.level??0)&&ownsPublishedFeat(target,'feats:kPyyZGD5L6b2Kl8C',['Ancestry']))return false;
  // Tiny creatures have 0 reach, so they can flank only with a reach weapon (RAW: the target must be in reach).
  if (attacker.size === 'Tiny' && !tinyHasReach(attacker)) return false;

  // A mirror self flanks from its second space, even with its own user.
  const allies = allCombatants.flatMap((c) => bodiesOf(c).slice(c.id === attacker.id ? 1 : 0)).filter(
    (c) =>
      c.side === attacker.side &&
      !(c.rivalry && attacker.rivalry && c.id !== attacker.id) &&
      (c.size !== 'Tiny' || tinyHasReach(c) || c.companionKind==='familiar'&&hasCondition(c,'Familiar Flowing Script')) &&
      !cannotAct(c) &&
      !hasCondition(c, 'Restrained') &&
      (c.weapons.some((w) => !w.isRanged)||c.companionKind==='familiar'&&hasCondition(c,'Familiar Flowing Script')&&!target.immunities?.some(i=>i.toLowerCase()==='visual'))
  );

  if(cannotAct(attacker)||hasCondition(attacker,'Restrained'))return false;
  const attackerMelee = attacker.weapons.filter(w=>!w.isRanged);
  if(!attackerMelee.length)return false;
  const attackerReach = Math.max(...attackerMelee.map(w=>meleeReachFt(attacker,w)));
  // Time duplicates flicker on every side of the enemies within reach.
  if (hasCondition(attacker, 'Time Duplicates') && withinCreatureReach(attacker, target, attackerReach)) return true;
  // Nobody threatens through a wall somebody raised.
  const walls=projectRaisedWalls(new Map(),allCombatants);
  const threatens=(c:Footprint,reachFt:number)=>withinCreatureReach(c,target,reachFt)&&(!walls.size||!checkCreatureLine(c,target,walls,reachFt,true).blocked);
  if (!threatens(attacker,attackerReach)) {
    return false;
  }

  // Gang Up (owned Foundry ActiveEffectLike flanking.canGangUp): the
  // owner and an ally flank without opposite sides. Player Core: this
  // benefits allies too, but only when they flank with the owner.
  const attackerGangsUp=ownedGangUp(attacker);
  const inReach=(ally:Combatant)=>threatens(ally,Math.max(ally.companionKind==='familiar'&&hasCondition(ally,'Familiar Flowing Script')?5:0,...ally.weapons.filter(w=>!w.isRanged).map(w=>meleeReachFt(ally,w))));
  if(ownedPackTactics(attacker)&&allies.filter(inReach).length>=2)return true;
  return allies.some((ally) => {
    if (!inReach(ally)) {
      return false;
    }
    return attackerGangsUp||oppositeSides(attacker,ally,target)||ownedGangUp(ally);
  })||liveThrallFlankers(allCombatants,attacker.side).some(t=>t.id!==attacker.id&&threatens(t,5)&&(attackerGangsUp||oppositeSides(attacker,t,target)))||illusionFlanks(target,attacker,allCombatants,attackerGangsUp);
}

function isFlankedByAny(creature: Combatant, allCombatants: Combatant[]): boolean {
  return allCombatants.some((foe) => foe.side !== creature.side && !foe.defeated && rawFlankedBy(creature, foe, allCombatants));
}

function backToBackProtects(target: Combatant, allCombatants: Combatant[]): boolean {
  const adjAllies = allCombatants.filter((a) => a.id !== target.id && a.side === target.side && !a.defeated && !a.mergedFamiliar && isNear(target, a,5));
  if (!adjAllies.length) return false;
  if (ownsBackToBack(target) && adjAllies.every((a) => !isFlankedByAny(a, allCombatants))) return true;
  return adjAllies.some((a) => ownsBackToBack(a) && !isFlankedByAny(a, allCombatants));
}

export function isFlankedBy(
  target: Combatant,
  attacker: Combatant,
  allCombatants: Combatant[]
): boolean {
  return rawFlankedBy(target, attacker, allCombatants) && !backToBackProtects(target, allCombatants);
}

/** A melee attack that only an illusion let flank uses that illusion up. */
export function spendFlankingIllusion(state:readonly Combatant[],targetId:string,attackerId:string):Combatant[]{
  const target=state.find(c=>c.id===targetId),attacker=state.find(c=>c.id===attackerId);
  if(!target||!attacker||!state.some(c=>c.conditions?.some(k=>k.name===FLANKING_ILLUSION))||!isFlankedBy(target,attacker,[...state])||isFlankedBy(target,attacker,withoutIllusions(state)))return [...state];
  return spendIllusion(state,target,attacker,ownedGangUp(attacker));
}

/** Cover by intervening creatures uses the center-to-center line through
 * their spaces. A creature two or more size categories larger than both
 * participants grants standard cover instead of lesser cover. */
/** The line between the centers of the two passes through this creature. Only
 * creatures on the same level count; 3D volumes remain unsupported. */
export function standsBetween(attacker:Combatant,target:Combatant,c:Combatant):boolean{
  if(c.zFt!==attacker.zFt||c.zFt!==target.zFt)return false;
  const a=footprintCenter(attacker),b=footprintCenter(target),n=footprintWidth(c);
  let lo=0,hi=1;
  for(const [start,delta,min,max] of [[a.x,b.x-a.x,c.x,c.x+n],[a.y,b.y-a.y,c.y,c.y+n]]){
    if(Math.abs(delta)<1e-9){if(start<=min||start>=max)return false;continue;}
    const t1=(min-start)/delta,t2=(max-start)/delta;
    lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));
  }
  return !(hi-lo<=1e-9||hi<=0||lo>=1);
}
export function creatureCoverBonus(attacker:Combatant,target:Combatant,all:readonly Combatant[],ignoreAlliedLesserCover=false,ignoreLesserCoverActorId?:string):number {
  let cover=0;
  for(const c of all){
    if(c.id===attacker.mountedOnId||c.id===attacker.id||c.id===target.id||c.defeated||c.mountedOnId)continue;
    if(!standsBetween(attacker,target,c))continue;
    const rank=creatureSizeRank(c.size),largest=Math.max(creatureSizeRank(attacker.size),creatureSizeRank(target.size));
    const contribution=c.id===target.mountedOnId?1:rank-largest>=2?2:1;
    if(contribution===1&&c.id===ignoreLesserCoverActorId)continue;
    if(contribution===1&&(c.side==='enemy')===(attacker.side==='enemy')&&(target.side==='enemy')!==(attacker.side==='enemy')&&(ignoreAlliedLesserCover||ignoresAlliedLesserCover(c)))continue;
    cover=Math.max(cover,contribution);
  }
  return cover;
}

/** Rogue edge qx6de, class-features:w6rMqmGzhUahdnA7. An actual
 * Stealth/Deception initiative roll and first-round state are required.
 * Old/unknown encounter snapshots do not infer eligibility from initiative totals. */
export function surpriseAttackApplies(attacker:Combatant,target:Combatant):boolean{
 return attacker.id!==target.id&&attacker.side==='pc'&&(!!ownedArchetypeGrant(attacker,'assassinSurprise')||hasSurpriseAttack({...attacker,feats:attacker.feats?.filter(f=>f.category!=='Archetype')}))&&
  attacker.level>=1&&attacker.firstRoundActive===true&&target.firstRoundActive===true&&
  target.firstTurnStarted===false&&(attacker.initiativeStatistic==='stealth'||attacker.initiativeStatistic==='deception');
}
/** Callow May applies only against a foe that has not taken its first turn. */
export function callowMayOffGuard(attacker:Combatant,target:Combatant):boolean{
 return attacker.id!==target.id&&attacker.side!==target.side&&target.side==='enemy'&&attacker.initiativeStatistic==='deception'&&attacker.firstRoundActive===true&&target.firstRoundActive===true&&target.firstTurnStarted===false&&ownsAncestryFeat(attacker,'changeling','Callow May');
}
/** Solo Dancer is independent of the chosen initiative statistic. The
 * encounter's settled order (including ties) identifies later actors; its
 * first-round window lasts even after those actors have taken their turns. */
export function soloDancerOffGuard(attacker:Combatant,target:Combatant,order:readonly Combatant[]):boolean{
 if(attacker.id===target.id||attacker.masterCombatantId||attacker.firstRoundActive!==true||target.firstRoundActive!==true||
    !soloDancerAvailable(attacker,attacker.skillRanks?.performance))return false;
 const slot=target.masterCombatantId??target.id;
 const owners=order.filter(c=>!c.masterCombatantId);
 if(owners.filter(c=>c.id===attacker.id).length!==1||owners.filter(c=>c.id===slot).length!==1)return false;
 const a=owners.findIndex(c=>c.id===attacker.id),b=owners.findIndex(c=>c.id===slot);
 return a<b;
}
/** Well-Armed, as the next action: a creature only the longer reach finds is off-guard. */
const surprisedByReach=(target:Combatant,attacker:Combatant,weapon?:import('../../../types/pf2e').WeaponAttack)=>!!weapon&&attacker.conditions.some(c=>c.weaponChange?.surprise&&c.weaponId===weapon.id&&!withinCreatureReach(attacker,target,meleeReachFt(attacker,weapon)-(c.weaponChange.reachBonusFt??0)));
/** Is the target off-guard against this attacker? */
export function isOffGuardAgainst(target: Combatant, attacker: Combatant | null, allCombatants: Combatant[], meleeAttack=false,weapon?:import('../../../types/pf2e').WeaponAttack): {
  offGuard: boolean;
  flanked: boolean;
} {
  // Source-owned projection protects against one individual attacker.
  const names=effectiveConditions(projectCombatConditions({...target,conditions:target.conditions.filter(k=>conditionWithinSourceReach(target,k,allCombatants))}),attacker?.id);
  const protection=attacker?ownedOffGuardProtectionLevel(target,names).level:undefined;
  const denies=!!attacker&&protection!==undefined&&Number.isSafeInteger(attacker.level)&&attacker.level<=protection;
  // Player Core: a flanked creature is off-guard only to melee attacks from its flankers.
  const deniesHiddenOrFlank=denies||!!attacker&&alwaysReadyProtects(target,attacker);
  const flanked = attacker&&meleeAttack ? !deniesHiddenOrFlank&&isFlankedBy(target, attacker, allCombatants) : false;
  const unseen = attacker ? unseenStateFor(attacker, target) : null;
  const blindFightBlocksHidden = !!attacker && ownsBlindFight(target)
    && (unseen === 'hidden' || (unseen === 'undetected' && isNear(target, attacker,5) && (attacker.level ?? 0) <= target.level));
  const hidden=!!attacker&&!deniesHiddenOrFlank&&!blindFightBlocksHidden&&thousandVisionsReach(target,attacker)!=='inside'&&unseen!==null;
  // Source-linked class Surprise Attack settles through the owned registry;
  // only the archetype grant and legacy class sheets resolve natively here.
  const surprise=!!attacker&&!denies&&(!hasLinkedSurpriseAttack(attacker)||!!ownedArchetypeGrant(attacker,'assassinSurprise'))&&surpriseAttackApplies(attacker,target);
  const screech=allCombatants.some(c=>c.supportBenefitActive && c.screechTargetIds?.includes(target.id));
  const offGuard=!!attacker&&!denies&&nextAttackOffGuard(target,attacker,allCombatants,meleeAttack,weapon)||!!attacker&&!denies&&meleeAttack&&surprisedByReach(target,attacker,weapon)||!!attacker&&containedById(attacker)===target.id||screech||clingingHolderOffGuard(target,allCombatants)||flanked||hidden||surprise||!!attacker&&soloDancerOffGuard(attacker,target,allCombatants)||!!attacker&&meleeAttack&&pincerAttackOffGuard(target,attacker,allCombatants)||!!attacker&&publishedEnemyOffGuard(attacker,target,allCombatants,names,denies)||!!attacker&&callowMayOffGuard(attacker,target)||!!attacker&&(mastermindOffGuard(attacker,target.id)||unbalancingBlowOffGuard(attacker,target.id))||!!attacker&&meleeAttack&&scoundrelFeintOffGuard(target.id,attacker,allCombatants)||!!attacker&&feintAttackOffGuard(target,attacker,meleeAttack)||!!attacker&&ownedAttackTargetOffGuard(attacker,target.id,names,undefined,{owner:attacker,target,initiativeOrder:allCombatants,deniesSurprise:denies,nativeSoloDancerAuthority:true,nativeAssassinSurpriseAuthority:true})||names.has('off-guard')||names.has('climbing')&&!ownsSureFeet(target);
  return { offGuard, flanked };
}

