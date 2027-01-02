import type {Combatant} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {creatureDistanceFt,creatureSizeRank,footprintsOverlap} from '../combat/gridGeometry';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {bodyToRide,joinPair} from '../combat/mountedPair';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {ridingFeat} from './mountedCombat';

import {CHARGE,PICKUP,VAULT,type RidingOrder} from './mountedActions';

/** What the order changes once the mount obeys. The rider's free Strike or free Mount lasts for the turn. */
export function obeyRidingOrder(state:readonly Combatant[],owner:Combatant,granted:Combatant,order:RidingOrder):Combatant[]{
 const ok=!!granted.commandedThisTurn;
 return state.map(c=>c.id===owner.id?{...owner,chargeStrike:ok&&order.feat===CHARGE?granted.id:undefined,...(ok&&order.feat===PICKUP?{turnSourceUses:[...owner.turnSourceUses??[],PICKUP]}:{})}:
  c.id===granted.id?{...granted,chargeStrides:ok,actionsRemaining:ok?order.strides:0,
   // It leaps over creatures up to its own size, and nobody answers a leap.
   ...(ok&&order.feat===VAULT?{barrelsThroughIds:state.filter(o=>o.id!==c.id&&o.id!==owner.id&&!o.defeated&&creatureSizeRank(o.size)<=creatureSizeRank(c.size)).map(o=>o.id)}:{})}:c);
}
/** Dashing Pickup: climbing on as the mount comes past costs nothing more. */
export const mountsInPassing=(actor:Combatant)=>!!actor.turnSourceUses?.includes(PICKUP);
export const mountedInPassing=(actor:Combatant):Combatant=>mountsInPassing(actor)?{...actor,turnSourceUses:actor.turnSourceUses!.filter(k=>k!==PICKUP)}:actor;

const ownMount=(state:readonly Combatant[],rider:Combatant)=>state.find(c=>c.companionKind==='animal_companion'&&c.masterCombatantId===rider.id&&!c.defeated&&c.currentHp>0&&bodyToRide(rider,c));
/** Cavalier's Banner: +1 circumstance to Will saves and DCs against fear within 30 feet of the mount that carries it. */
export const cavalierBannerModifiers=(state:readonly Combatant[],recipient:Combatant):NumericModifier[]=>state.some(c=>{
 if(c.side!==recipient.side||c.defeated||!ridingFeat(c,"Cavalier's Banner"))return false;
 const mount=ownMount(state,c);
 return !!mount&&creatureDistanceFt(mount,recipient)<=30;
})?[{source:"Cavalier's Banner",type:'circumstance',value:1}]:[];

const CUSHION={id:'feats:YXyoBZFpOj3WRX3l',traits:['archetype']};
/** Cushion Landing: the mount runs under its falling rider, who lands in the saddle as if from 15 feet lower. Both are hurt by what is left. */
export function cushionLanding(state:readonly Combatant[],id:string,feet:number):{state:Combatant[];mountId:string}|undefined{
 const rider=state.find(c=>c.id===id);
 if(!rider||feet<15||rider.currentHp<=0||rider.mountedOnId||!ridingFeat(rider,'Cushion Landing')||!combatReactionEligible(rider,CUSHION)||cannotAct(rider))return;
 const mount=ownMount(state,rider);
 if(!mount||mount.mountedRiderId||mount.mountedOnId||cannotAct(mount)||hasCondition(mount,'Prone')||hasCondition(mount,'Immobilized')||
  creatureSizeRank(mount.size)<=creatureSizeRank(rider.size)||creatureDistanceFt(mount,rider)>mount.speedFt)return;
 const under={...mount,x:rider.x,y:rider.y,zFt:rider.zFt};
 if(state.some(c=>c.id!==id&&c.id!==mount.id&&!c.defeated&&footprintsOverlap(under,c)))return;
 const placed=state.map(c=>c.id===mount.id?under:c.id===id?spendCombatReaction(c,CUSHION):c);
 return {state:joinPair(placed,placed.find(c=>c.id===id)!,placed.find(c=>c.id===mount.id)!),mountId:mount.id};
}
