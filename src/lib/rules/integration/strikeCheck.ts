import {CHARMED_ISSUE,charmedBy} from '../combat/charmed';
import {lensDistanceFt} from '../combat/distortionLens';
import {compiledSoundSuppressed} from '../effects/compiledEffects';
import {aquaticRangeIncrement} from '../combat/waterMovement';
import {planCombatActionDebit} from './combatActionDebit';
import { stanceStrikeProblem } from '../../earlyClassFeatures';
import {isReviewedThrownWeaponId,reviewedCarriedThrow,carriedMeleeReady} from './dockhandBottle';
import { meleeReachFt } from '../combat/sizeEffects';
import { creatureDistanceFt, withinCreatureReach } from '../combat/gridGeometry';
import { checkCreatureLine } from '../combat/visibility';
import { combatActionRestrictions } from './combatConditionProjection';
import type { Combatant, WeaponAttack, GridTile } from '../../../types/pf2e';
import { hasCondition } from '../../combatEngine';
import { weaponReady, devisedForStrike, strikeRangeIncrement } from '../../playerRules';
import {occupiedReviewedGrabLimb} from './monsterGrab';
import {publishedPhysicalWeaponIssue} from './publishedReloadStock';
import {fixedStrikeRange,rangedStrikeLimit} from '../combat/weaponRange';
import {thrownIncrementWithHurlAtTheHorizon} from './classFeatsL4NonCoreMartial';
import {attackMisfortune,nextRollFortune} from '../combat/attackMisfortune';
import { resolveCheck, type CheckInput, type DieRoller } from '../resolution/checks';
export type StrikePreflight={allowed:false;reason:string;message?:string}|{allowed:true;distance:number};
export function validateStrike(attacker:Combatant,target:Combatant,weapon:WeaponAttack,state:readonly Combatant[],
 tileMap:Map<string,GridTile>,actionCost:number,basic:boolean,meleeReachBonusFt=0,fixedMeleeRangeFt?:number,nowSeconds?:number,fixedRangedFt?:number):StrikePreflight{
 const reject=(reason:string,message?:string):StrikePreflight=>({allowed:false,reason,message});
 if(!planCombatActionDebit(state,attacker.id,actionCost,0,basic?'strike':'ordinary',weapon.id))return reject('no-actions');
 if(attacker.conditions.some(c=>c.name==='Stuck Weapon'&&c.stuckWeaponId===weapon.id))return reject('weapon-stuck','Stuck fast. Pull it free (1◆) first.');
 if(attacker.conditions.some(c=>c.name==='Dust Form'))return reject('dust-form','A cloud of dust cannot Strike.');
 if(charmedBy(attacker,target.id))return reject('charmed',CHARMED_ISSUE);
 if(attacker.finisherUsed&&actionCost>0)return reject('finisher-lock');
 if(attacker.side==='pc'&&attacker.devisedTargetId===target.id&&(attacker.stratagemMode==='skill'||attacker.stratagemMode==='pending'))return reject('stratagem','Resolve your stratagem choice first; Skill Stratagem prohibits Strikes against this target.');
 if(compiledSoundSuppressed(attacker,{nowSeconds})&&(weapon.damageType.toLowerCase()==='sonic'||weapon.traits.some(t=>['sonic','auditory'].includes(t.toLowerCase()))))return reject('silence','Silence prohibits this sonic or auditory Strike.');
 const restrictions=combatActionRestrictions(attacker,{id:'strike',traits:['attack']});
 if(restrictions.some(r=>r.condition!=='restrained'))return reject('cannot-act');
 if(restrictions.length)return reject('restrained','Restrained! Must Escape (1◆) before making Strikes.');
 if(attacker.side==='pc'&&!weaponReady(attacker,weapon))return reject('weapon-not-ready','Draw this weapon or free the required hands before attacking.');
 if(occupiedReviewedGrabLimb(state,attacker,weapon))return reject('held-grab-limb','This physical attack occurrence is already maintaining a hold.');
 const physicalIssue=publishedPhysicalWeaponIssue(attacker,weapon);
 if(physicalIssue)return reject('carried-weapon-not-held',physicalIssue);
 const stanceProblem=stanceStrikeProblem(attacker,weapon);
 if(stanceProblem)return reject('stance',stanceProblem);
 if((isReviewedThrownWeaponId(weapon.id)&&(reviewedCarriedThrow(attacker)?.id!==weapon.id||reviewedCarriedThrow(attacker)?.loaded!==true))||!carriedMeleeReady(attacker,weapon))return reject('carried-weapon-not-held','Draw a carried weapon first.');
 if(weapon.jammed&&weapon.isRanged)return reject('jammed',weapon.name+' has misfired. Clear it (Interact 1◆) first.');
 if(weapon.reload>0&&weapon.loaded===false)return reject('unloaded',weapon.name+' must be Reloaded (1◆) before firing.');
 const unarmed=weapon.traits.some(t=>t.toLowerCase()==='unarmed')||weapon.group==='brawling';
 if(!unarmed&&attacker.conditions.some(c=>c.name==='Disarmed'&&(c.value??1)>=2))return reject('disarmed',weapon.name+' was knocked to the ground. Pick it up (Interact 1◆) first.');
 const distance=creatureDistanceFt(attacker,target);
 const effectiveIncrement=thrownIncrementWithHurlAtTheHorizon(attacker,weapon.traits,strikeRangeIncrement(attacker,weapon));
 if(basic&&attacker.chargeStrike&&(target.side!=='enemy'||weapon.isRanged&&distance>(effectiveIncrement??0)))return reject('charge-range','Charge requires an enemy within reach or the first range increment.');
 const range=weapon.isRanged?rangedStrikeLimit(weapon,aquaticRangeIncrement(attacker,target,effectiveIncrement,tileMap)):fixedStrikeRange(weapon);
 if(range&&'issue' in range)return reject('range-profile',range.issue);
 const ranged=weapon.isRanged||fixedRangedFt!==undefined;
 const max=fixedRangedFt??fixedMeleeRangeFt??range?.limitFt??meleeReachFt(attacker,weapon)+meleeReachBonusFt;
 const shot=ranged?distance+lensDistanceFt(state,attacker,target):distance;
 if(ranged||fixedMeleeRangeFt!==undefined?shot>max:!withinCreatureReach(attacker,target,max))return reject('range',target.name+' is out of reach/range ('+shot+' ft vs '+max+' ft).');
 if(checkCreatureLine(attacker,target,tileMap,max+distance-shot,!ranged).blocked)return reject('line-of-effect','Line of sight to '+target.name+' is blocked by solid stone.');
 return {allowed:true,distance};
}
/** Preselected check contributions are scoped to this Strike by its action owner.
 * The resolver does not acquire, persist or remove their sources. */
export type StrikeCheckContributions=Omit<CheckInput,'baseModifier'|'dc'>;
export function rollStrikeCheck(attacker:Combatant,targetId:string,weapon:WeaponAttack,bonus:number,ac:number,roll:DieRoller,contributions:StrikeCheckContributions={}){
 const devised=devisedForStrike(attacker,targetId,weapon);
 const result=resolveCheck({
  ...contributions,baseModifier:bonus,dc:ac,
  fortune:contributions.fortune??(hasCondition(attacker,'Sure Strike')?'Sure Strike':hasCondition(attacker,'Misfortune Cancellation Active')?'Misfortune Cancellation':nextRollFortune(attacker)?.name),
  misfortune:contributions.misfortune??attackMisfortune(attacker)?.name,
  substitution:contributions.substitution??(devised===undefined?undefined:{source:'Devised',value:devised,effectType:'fortune'}),
 },roll);
 const nat=result.natural;
 const rollNote=result.selectedSubstitution?result.selectedSubstitution.source+'='+nat:
  result.mode==='higher'?'Fortune max('+result.dice.join(',')+')':
  result.mode==='lower'?'Misfortune min('+result.dice.join(',')+')':'d20='+nat;
 return {...result,nat,rollNote};
}
