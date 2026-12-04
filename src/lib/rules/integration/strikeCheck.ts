import { combatActionRestrictions } from './combatConditionProjection';
import type { Combatant, WeaponAttack, GridTile } from '../../../types/pf2e';
import { hasCondition, getPf2eDistanceFt3D, checkLineAndCover, removeCondition, getEffectiveAC, unseenStateFor } from '../../combatEngine';
import { playerActionPayment, weaponReady, devisedForTarget, consumeGuidance } from '../../playerRules';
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
export function rollStrikeCheck(attacker:Combatant,targetId:string,bonus:number,ac:number,roll:DieRoller){
 const devised=devisedForTarget(attacker,targetId);
 let nat:number,rollNote:string;
 if(devised!==undefined){nat=checkedDie(()=>devised,20);rollNote='Devised='+nat;}
 else{
  nat=checkedDie(roll,20);rollNote='d20='+nat;
  if(hasCondition(attacker,'Sure Strike')){const first=nat,second=checkedDie(roll,20);nat=Math.max(first,second);rollNote='Sure Strike max('+first+','+second+')';}
 }
 const total=nat+bonus;
 return {nat,rollNote,total,degree:evaluateCheckDegree(nat,total,ac)};
}

/** Shared consumption for the pre-roll snapshot. Both legacy and transaction
 * callers supply the original devised/reload facts, not a recomputed roll. */
export function consumeStrikePreparation(state:readonly Combatant[],actorId:string,weaponId:string,devised:boolean,reload:boolean):Combatant[]{
 return state.map(c=>c.id===actorId?{...c,
  conditions:removeCondition(removeCondition(c.conditions,'Sure Strike'),'Aided').filter(k=>k.name!=='Hidden'&&k.name!=='Undetected'),
  devisedRoll:devised?null:c.devisedRoll,devisedTargetId:devised?undefined:c.devisedTargetId,aidBonus:undefined,
  weapons:reload?c.weapons.map(w=>w.id===weaponId?{...w,loaded:false}:w):c.weapons,
 }:c);
}

interface StrikeCheckSettlement {
 targetId:string;
 weaponId:string;
 ranged:boolean;
 recordTarget:boolean;
 consumeGuidance:boolean;
 recordEnemyHit?:boolean;
 hit?:boolean;
}
/** Keep the legacy Guidance timing separate: it is consumed before the
 * check there, but in the transactional path at check settlement.
 * Only the transactional ordinary check records the enemy follow-up receipt. */
export function settleStrikeCheckState(state:readonly Combatant[],actorId:string,options:StrikeCheckSettlement):Combatant[]{
 return state.map(c=>{
  if(c.id===actorId)return {...c,
   conditions:removeCondition(options.consumeGuidance&&c.side==='pc'?consumeGuidance(c.conditions):c.conditions,'Taking Cover'),
   targetsAttackedThisTurn:options.recordTarget?[...new Set([...(c.targetsAttackedThisTurn??[]),options.targetId])]:c.targetsAttackedThisTurn,
   ...(c.side==='enemy'&&options.recordEnemyHit?{lastStrikeHit:options.hit?{targetId:options.targetId,weaponId:options.weaponId}:undefined}:{}),
  };
  if(c.id===options.targetId&&!options.ranged)return {...c,conditions:c.conditions.filter(k=>!(k.consumeOnAttack&&k.vsId===actorId))};
  return c;
 });
}

export function resolveStrikeAC(attacker:Combatant,target:Combatant,weapon:WeaponAttack,state:Combatant[],tileMap:Map<string,GridTile>,extraCircumstanceAC:number){
 const acInfo=getEffectiveAC(target,attacker,state,tileMap,{ranged:weapon.isRanged,extraCircumstanceAC});
 const hidden=unseenStateFor(attacker,target)!==null;
 return {ac:acInfo.ac-(hidden&&!acInfo.isOffGuard?2:0),isOffGuard:acInfo.isOffGuard||hidden};
}
