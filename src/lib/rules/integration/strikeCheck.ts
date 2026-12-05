import {liveQuickenedActions} from '../combat/conditionState';
import { stanceStrikeProblem } from '../../earlyClassFeatures';
import {isReviewedThrownWeaponId,reviewedCarriedThrow,carriedMeleeReady} from './dockhandBottle';
import { meleeReachFt } from '../combat/sizeEffects';
import { creatureDistanceFt, withinCreatureReach } from '../combat/gridGeometry';
import { checkCreatureLine } from '../combat/visibility';
import { combatActionRestrictions } from './combatConditionProjection';
import type { Combatant, WeaponAttack, GridTile } from '../../../types/pf2e';
import { hasCondition, getPf2eDistanceFt3D, checkLineAndCover } from '../../combatEngine';
import { playerActionPayment, weaponReady, devisedForStrike, strikeRangeIncrement } from '../../playerRules';
import { checkedDie, evaluateCheckDegree, type DieRoller } from '../resolution/checks';
export type StrikePreflight={allowed:false;reason:string;message?:string}|{allowed:true;distance:number};
export function validateStrike(attacker:Combatant,target:Combatant,weapon:WeaponAttack,state:readonly Combatant[],
 tileMap:Map<string,GridTile>,actionCost:number,basic:boolean,meleeReachBonusFt=0):StrikePreflight{
 const reject=(reason:string,message?:string):StrikePreflight=>({allowed:false,reason,message});
 const owner=state.find(c=>c.id===(attacker.companionKind==='eidolon'?attacker.masterCombatantId:attacker.id));
 if(!owner||!playerActionPayment(owner.actionsRemaining,attacker.side==='pc'&&!!attacker.quickenedAction,attacker.side==='pc'&&!!attacker.tandemBonusAction,actionCost,basic?'strike':'ordinary',liveQuickenedActions(attacker.conditions)))return reject('no-actions');
 if(attacker.finisherUsed&&actionCost>0)return reject('finisher-lock');
 if(attacker.side==='pc'&&attacker.devisedTargetId===target.id&&(attacker.stratagemMode==='skill'||attacker.stratagemMode==='pending'))return reject('stratagem','Resolve your stratagem choice first; Skill Stratagem prohibits Strikes against this target.');
 const restrictions=combatActionRestrictions(attacker,{id:'strike',traits:['attack']});
 if(restrictions.some(r=>r.condition!=='restrained'))return reject('cannot-act');
 if(restrictions.length)return reject('restrained','Restrained! Must Escape (1◆) before making Strikes.');
 if(attacker.side==='pc'&&!weaponReady(attacker,weapon))return reject('weapon-not-ready','Draw this weapon or free the required hands before attacking.');
 const stanceProblem=stanceStrikeProblem(attacker,weapon);
 if(stanceProblem)return reject('stance',stanceProblem);
 if((isReviewedThrownWeaponId(weapon.id)&&(reviewedCarriedThrow(attacker)?.id!==weapon.id||reviewedCarriedThrow(attacker)?.loaded!==true))||!carriedMeleeReady(attacker,weapon))return reject('carried-weapon-not-held','Draw a carried weapon first.');
 if(weapon.reload>0&&weapon.loaded===false)return reject('unloaded',weapon.name+' must be Reloaded (1◆) before firing.');
 const unarmed=weapon.traits.some(t=>t.toLowerCase()==='unarmed')||weapon.group==='brawling';
 if(!unarmed&&attacker.conditions.some(c=>c.name==='Disarmed'&&(c.value??1)>=2))return reject('disarmed',weapon.name+' was knocked to the ground. Pick it up (Interact 1◆) first.');
 const distance=creatureDistanceFt(attacker,target);
 const max=weapon.isRanged?(strikeRangeIncrement(attacker,weapon)??60)*6:meleeReachFt(attacker,weapon)+meleeReachBonusFt;
 if(weapon.isRanged?distance>max:!withinCreatureReach(attacker,target,max))return reject('range',target.name+' is out of reach/range ('+distance+' ft vs '+max+' ft).');
 if(checkCreatureLine(attacker,target,tileMap,max,!weapon.isRanged).blocked)return reject('line-of-effect','Line of sight to '+target.name+' is blocked by solid stone.');
 return {allowed:true,distance};
}
/** Explicit RNG. A previously devised natural result consumes no additional
 * die; Sure Strike rolls two only when no devised result is supplied. */
export function rollStrikeCheck(attacker:Combatant,targetId:string,weapon:WeaponAttack,bonus:number,ac:number,roll:DieRoller){
 const devised=devisedForStrike(attacker,targetId,weapon);
 let nat:number,rollNote:string;
 if(devised!==undefined){nat=checkedDie(()=>devised,20);rollNote='Devised='+nat;}
 else{
  nat=checkedDie(roll,20);rollNote='d20='+nat;
  if(hasCondition(attacker,'Sure Strike')){const first=nat,second=checkedDie(roll,20);nat=Math.max(first,second);rollNote='Sure Strike max('+first+','+second+')';}
 }
 const total=nat+bonus;
 return {nat,rollNote,total,degree:evaluateCheckDegree(nat,total,ac)};
}
