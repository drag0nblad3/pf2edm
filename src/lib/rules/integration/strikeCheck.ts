import {rollObservedAttackNatural} from '../imports/foundryAttackFortune';
import type {FoundryRiderMode} from '../imports/foundryPilotMode';
import { combatActionRestrictions } from './combatConditionProjection';
import type { Combatant, WeaponAttack, GridTile } from '../../../types/pf2e';
import { hasCondition, getPf2eDistanceFt3D, checkLineAndCover } from '../../combatEngine';
import { playerActionPayment, weaponReady, devisedForTarget } from '../../playerRules';
import { checkedDie, evaluateCheckDegree, type DieRoller } from '../resolution/checks';
export type StrikePreflight={allowed:false;reason:string;message?:string}|{allowed:true;distance:number};
export function validateStrike(attacker:Combatant,target:Combatant,weapon:WeaponAttack,state:readonly Combatant[],
 tileMap:Map<string,GridTile>,actionCost:number,basic:boolean):StrikePreflight{
 const reject=(reason:string,message?:string):StrikePreflight=>({allowed:false,reason,message});
 const owner=state.find(c=>c.id===(attacker.companionKind==='eidolon'?attacker.masterCombatantId:attacker.id));
 if(!owner||!playerActionPayment(owner.actionsRemaining,attacker.side==='pc'&&!!attacker.quickenedAction,attacker.side==='pc'&&!!attacker.tandemBonusAction,actionCost,basic?'strike':'ordinary'))return reject('no-actions');
 if(attacker.finisherUsed&&actionCost>0)return reject('finisher-lock');
 if(attacker.side==='pc'&&attacker.devisedTargetId===target.id&&(attacker.stratagemMode==='skill'||attacker.stratagemMode==='pending'))return reject('stratagem','Resolve your stratagem choice first; Skill Stratagem prohibits Strikes against this target.');
 const restrictions=combatActionRestrictions(attacker,{id:'strike',traits:['attack']});
 if(restrictions.some(r=>r.condition!=='restrained'))return reject('cannot-act');
 if(restrictions.length)return reject('restrained','Restrained! Must Escape (1◆) before making Strikes.');
 if(attacker.side==='pc'&&!weaponReady(attacker,weapon))return reject('weapon-not-ready','Draw this weapon or free the required hands before attacking.');
 if(weapon.reload>0&&weapon.loaded===false)return reject('unloaded',weapon.name+' must be Reloaded (1◆) before firing.');
 const unarmed=weapon.traits.some(t=>t.toLowerCase()==='unarmed')||weapon.group==='brawling';
 if(!unarmed&&attacker.conditions.some(c=>c.name==='Disarmed'&&(c.value??1)>=2))return reject('disarmed',weapon.name+' was knocked to the ground. Pick it up (Interact 1◆) first.');
 const distance=getPf2eDistanceFt3D(attacker.x,attacker.y,attacker.zFt,target.x,target.y,target.zFt);
 const max=weapon.isRanged?(weapon.rangeIncrementFt??60)*6:weapon.reachFt;
 if(distance>max)return reject('range',target.name+' is out of reach/range ('+distance+' ft vs '+max+' ft).');
 if(checkLineAndCover(attacker.x,attacker.y,target.x,target.y,tileMap).blocked)return reject('line-of-effect','Line of sight to '+target.name+' is blocked by solid stone.');
 return {allowed:true,distance};
}
/** Explicit RNG. A previously devised natural result consumes no additional
 * die; Sure Strike rolls two only when no devised result is supplied. */
export function rollStrikeCheck(attacker:Combatant,targetId:string,bonus:number,ac:number,roll:DieRoller,foundryMode?:FoundryRiderMode){
 const devised=devisedForTarget(attacker,targetId);
 let nat:number,rollNote:string;
 if(devised!==undefined){nat=checkedDie(()=>devised,20);rollNote='Devised='+nat;}
 else{
  const result=rollObservedAttackNatural(attacker.id,hasCondition(attacker,'Sure Strike'),roll,foundryMode);
  nat=result.natural;rollNote=result.dice.length===2?'Sure Strike max('+result.dice[0]+','+result.dice[1]+')':'d20='+nat;
 }
 const total=nat+bonus;
 return {nat,rollNote,total,degree:evaluateCheckDegree(nat,total,ac)};
}
