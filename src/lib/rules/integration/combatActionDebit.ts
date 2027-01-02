import {mountsInPassing} from './ridingOrders';
import {characterPair} from '../combat/mountedPair';
import {closeMovementJunction} from './kineticistJunctions';
import {noteCast} from './recentCasts';
import {endWarpedStrides,isWarpedMove,spendWarpedStride} from '../combat/warpStep';
import {settleReflection} from '../effects/mirrorSelf';
import {quickstrikeWeapons} from '../effects/compiledCoatings';
import {settleTimeTaken,unhurried} from '../combat/unhurriedCheck';
import {expireGunslingerOpeningMove} from './gunslingerOpeningMove';
import {constructDebitAllowed} from './constructCompanion';
import {hasDurationStun,liveQuickenedActions} from '../combat/conditionState';
import {actionBreaksBoundDetection,breakBoundDetection} from '../combat/stealthDetection';
import {closePsychicWindow} from './psychicPsyche';
import {packFoes} from './beastmasterFeats';
import {PACK_STRIKE,closeGifts,giftPaying,spendGift} from './sustainedGifts';
import type { Combatant } from '../../../types/pf2e';
import {relinquishedActionIssue} from '../../animistPractices';
import { playerActionPayment,type PlayerActionKind } from '../../playerRules';

export interface CombatActionDebit {
 actorId:string;ownerId:string;regularCost:number;useQuickened:boolean;useTandem:boolean;mapIds:readonly string[];
 cost:number;addAttacks:number;kind:PlayerActionKind;weaponId?:string;
 /** One of the Strides Warp Step already paid for. */
 warped?:true;
 /** The running spell whose Sustain pays for this action. */gift?:string;
}
/** Quickened permissions, with a quickstrike weapon's own Strike added. */
function quickenedFor(actor:Combatant,weaponId?:string):readonly string[]|null{
 const live=liveQuickenedActions(actor.conditions),swift=weaponId===undefined||live===null?[]:quickstrikeWeapons(actor);
 return live!==null&&(weaponId==='any'?swift.length:swift.includes(weaponId!))?[...live,'strike']:live;
}
/** A single payment plan for legacy and resolver commands. MAP advances for
 * the shared mount/eidolon group, but only when the caller authorizes it. */
export function planCombatActionDebit(state:readonly Combatant[],actorId:string,cost:number,addAttacks=0,kind:PlayerActionKind='ordinary',weaponId?:string):CombatActionDebit|null{
 const actor=state.find(c=>c.id===actorId);
 if(!actor||hasDurationStun(actor)||!constructDebitAllowed(state,actor,cost,kind)||cost>0&&relinquishedActionIssue(actor,kind)||!Number.isSafeInteger(addAttacks)||addAttacks<0)return null;
 const linked=actor.side==='enemy'&&actor.mountedRiderId&&actor.masterCombatantId===actor.mountedRiderId;
 if(linked&&!state.some(c=>c.id===actor.masterCombatantId&&c.side==='enemy'&&c.mountedOnId===actor.id&&!c.defeated))return null;
 const ownerId=linked||actor.companionKind==='eidolon'?actor.masterCombatantId:actor.id;
 const owner=state.find(c=>c.id===ownerId);
 if(!owner)return null;
 if(cost===1&&(kind==='strike'||kind==='basic:strike')&&actor.chargeStrike&&actor.chargeStrike===actor.mountedOnId&&
    state.some(c=>c.id===actor.chargeStrike&&c.mountedRiderId===actor.id&&c.chargeStrides))cost=0;
 if(cost===1&&kind==='basic:mount'&&mountsInPassing(actor)&&!actor.mountedOnId)cost=0;
 const warped=cost===1&&isWarpedMove(actor,kind);
 if(warped)cost=0;
 const offered=cost===1?giftPaying(actor,kind):undefined,gift=offered===PACK_STRIKE&&!packFoes(state,actor).length?undefined:offered;
 if(gift)cost=0;
 const paid=playerActionPayment(owner.actionsRemaining,!!actor.quickenedAction,actor.side==='pc'&&!!actor.tandemBonusAction,cost,kind,quickenedFor(actor,weaponId));
 if(!paid)return null;
 const mapIds=new Set([actor.id]);
 if(actor.companionKind==='eidolon'&&actor.masterCombatantId)mapIds.add(actor.masterCombatantId);
 else for(const c of state)if(c.companionKind==='eidolon'&&c.masterCombatantId===actor.id)mapIds.add(c.id);
 const mounted=actor.mountedOnId??actor.mountedRiderId;
 if(mounted&&state.some(c=>c.id===mounted&&c.side===actor.side&&!characterPair(actor,c)&&!characterPair(c,actor)))mapIds.add(mounted);
 return {actorId,ownerId:owner.id,...paid,mapIds:[...mapIds],cost,addAttacks,kind,...(warped?{warped:true as const}:{}),...(weaponId===undefined?{}:{weaponId}),...(gift?{gift}:{})};
}
/** Saoc Astrology helps only the next action: that one takes the bonus up, and the one after it finds it gone. */
const settleSaocAstrology=(conditions:Combatant['conditions'])=>conditions.flatMap(c=>c.name!=='Saoc Astrology'?[c]:c.note==='pending'?[{...c,note:'in use'}]:[]);
/** Well-Armed surprises only with the very next action. */
const settleSurprise=(conditions:Combatant['conditions'])=>conditions.map(c=>!c.weaponChange?.surprise?c:{...c,weaponChange:{...c.weaponChange,surprise:c.weaponChange.surprise==='next'?'now' as const:undefined}});
/** Shared action-start invalidation. Payment, detection and root
 * completion remain owned by their existing settlement boundaries. */
export function settleActionStart(actor:Combatant,paid:boolean,preserveStrikeHit=false,/** Actions left once this one is paid. */left=actor.actionsRemaining):Combatant{
 let next=expireGunslingerOpeningMove(actor);
 if(next.lastRaiseShieldAction||next.combatAssessmentOffer)next={...next,lastRaiseShieldAction:false,combatAssessmentOffer:undefined};
 if(paid&&(next.lastActionStrike||next.strikeBeforeThisAction))next={...next,strikeBeforeThisAction:next.lastActionStrike,lastActionStrike:undefined};
 if(paid&&(next.mostRecentAction||next.castBeforeThisAction))next={...next,castBeforeThisAction:next.mostRecentAction,mostRecentAction:undefined};
 if(paid&&next.conditions?.some(c=>c.name==='Saoc Astrology'))next={...next,conditions:settleSaocAstrology(next.conditions)};
 if(paid&&next.conditions&&unhurried(next))next={...next,conditions:settleTimeTaken(next.conditions,left)};
 if(paid&&next.conditions?.some(c=>c.weaponChange?.surprise))next={...next,conditions:settleSurprise(next.conditions)};
 if(paid){
  next=closeMovementJunction(next);
  next=endWarpedStrides(closeGifts(closePsychicWindow(next)));
  if(next.witchPatronTriggerRound!==undefined)next={...next,witchPatronTriggerRound:undefined};
  if(next.witchPuppetWindow)next={...next,witchPuppetWindow:false};
 }
 if(next.side==='enemy'&&!preserveStrikeHit&&next.lastStrikeHit)next={...next,lastStrikeHit:undefined};
 return next;
}
/** Cadence Call: an ally that spends its extra action is slowed 1 from the end of this turn to the end of its next one.
 * Slowed only counts as a turn starts, so it can be given at once. */
function settleExtraActionCost(actor:Combatant,kind:string):Combatant{
 const pays=(c:Combatant['conditions'][number])=>c.name==='Quickened'&&(c.extraActions===null||liveQuickenedActions([c])!.some(a=>a.replace('basic:','')===kind.replace('basic:','')));
 const source=actor.conditions.filter(pays),cadence=source.find(c=>c.extraActionSlows);
 // Another grant that covers the same action pays for it first.
 if(!cadence||source.some(c=>!c.extraActionSlows))return actor;
 return {...actor,conditions:[...actor.conditions,{name:'Slowed',value:1,sourceId:cadence.sourceId,applicationId:cadence.applicationId,durationRounds:2,expiresAt:'end',expiresOnId:actor.id}]};
}
export function applyCombatActionDebit(state:readonly Combatant[],debit:CombatActionDebit):Combatant[]{
 const actor=state.find(c=>c.id===debit.actorId);
 const owner=state.find(c=>c.id===debit.ownerId);
 if(!actor||!owner||hasDurationStun(actor)||!constructDebitAllowed(state,actor,debit.cost,debit.kind)||owner.actionsRemaining<debit.regularCost)throw Error('Insufficient action resources');
 if((actor.companionKind==='eidolon'||actor.side==='enemy'&&actor.mountedRiderId&&actor.masterCombatantId===actor.mountedRiderId?actor.masterCombatantId:actor.id)!==debit.ownerId)throw Error('Action owner changed');
 if(debit.useQuickened&&!playerActionPayment(0,!!actor.quickenedAction,false,debit.cost,debit.kind,quickenedFor(actor,debit.weaponId))?.useQuickened)throw Error('Quickened permission changed');
 return (debit.kind==='cast-a-spell'?noteCast(state,debit.actorId):state).map(c=>{
  let next=c;
  if(c.id===debit.actorId){
   next=settleReflection(next);
   if(debit.useTandem){if(!c.tandemBonusAction)throw Error('Tandem already spent');next={...next,tandemBonusAction:false};}
   if(debit.useQuickened){if(!c.quickenedAction)throw Error('Quickened already spent');next=settleExtraActionCost({...next,quickenedAction:false},debit.kind);}
   // Casting is an action consequence regardless of who submitted the request.
   // Actual breath expenditure remains owned by the turn boundary.
   if(debit.kind==='cast-a-spell'&&c.aquaticBreathing==='air')next={...next,aquaticCastThisTurn:true};
   if(debit.warped){if(!isWarpedMove(c,debit.kind))throw Error('Warped Stride already spent');next=spendWarpedStride(next);}
   if(debit.gift)next=spendGift(next,debit.gift,debit.kind);
   if(debit.cost>0)next=settleActionStart(next,true,false,c.actionsRemaining-debit.regularCost);
   if(debit.cost>0&&actionBreaksBoundDetection(debit.kind)){
    const conditions=breakBoundDetection(next.conditions,c.id);
    if(conditions!==next.conditions)next={...next,conditions};
   }

  }
  if(c.id===debit.ownerId&&debit.regularCost>0)next={...next,actionsRemaining:next.actionsRemaining-debit.regularCost};
  if(debit.addAttacks>0&&debit.mapIds.includes(c.id))next={...next,attacksThisTurn:next.attacksThisTurn+debit.addAttacks};
  return next;
 });
}
