import type {Combatant} from '../../../types/pf2e';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {hasActorHeritage} from '../../ancestryHeritageRules';
import {applyUnexpectedShift,spendAncestryDailyUse,unexpectedShiftEligible} from '../../ancestryReactions';
import type {RuleSource,StateChange} from '../core/contracts';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {grantCombatTemporaryHp} from './combatTemporaryHp';

const root={feat:'Resilient Chassis',sourceId:'feats:0JIhsbC919xazONb'};
export const RESILIENT_CHASSIS='reaction:resilient-chassis';
const action={id:RESILIENT_CHASSIS,traits:['concentrate'],reaction:true};
export function resilientChassisAmount(actor:Combatant):number{
 if(actor.side!=='pc'||actor.masterCombatantId||!actor.sourceCharacterId||actor.level<5||actor.level>20||
 !hasActorHeritage(actor,'Automaton','Defensive Automaton')||
 (ownedFixedAncestrySource(actor.feats??[],actor.level,root,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)<5)return 0;
 return 4*Math.floor(actor.level/4);
}
/** A real positive post-IWR damage event is required. Retain a larger/equal
 * existing pool rather than silently replacing it with a weaker one. */
export function resilientChassisEligible(actor:Combatant,amount:number):boolean{
 const hp=resilientChassisAmount(actor);
 return hp>actor.tempHp&&Number.isSafeInteger(amount)&&amount>0&&!actor.defeated&&actor.currentHp>0&&
 !actor.daily?.ancestryUses?.includes('Resilient Chassis')&&combatReactionEligible(actor,action);
}
export function payResilientChassis(actor:Combatant,amount:number):Combatant{
 if(!resilientChassisEligible(actor,amount))throw Error('Resilient Chassis unavailable');
 const paid=spendCombatReaction(actor,action);
 return grantCombatTemporaryHp({...paid,daily:spendAncestryDailyUse(paid.daily,'Resilient Chassis')},resilientChassisAmount(actor),root.sourceId,true,undefined,actor.id);
}

/** Unexpected Shift: a DC 16 flat check for resistance to all damage of the
 * triggering effect, and Dazzled for 1 round. The reaction is spent either way. */
export const UNEXPECTED_SHIFT='reaction:unexpected-shift';
export const UNEXPECTED_SHIFT_PAYMENT='strike.unexpected-shift';
const shift:RuleSource={id:'feats:AgR1OPBHDvwV5wKD',kind:'feat',name:'Unexpected Shift'};
export {unexpectedShiftEligible};
export function unexpectedShiftPayment(id:string,actor:Combatant,eventId:string,amount:number,natural:number):StateChange{
 return {id,type:UNEXPECTED_SHIFT_PAYMENT,entityId:actor.id,source:shift,data:{eventId,amount,natural,resistance:applyUnexpectedShift(actor,amount,natural).resistanceAll}};
}
export function applyUnexpectedShiftPayment(state:readonly Combatant[],change:StateChange):Combatant[]{
 const {eventId,amount,natural,resistance}=change.data,actor=state.find(c=>c.id===change.entityId);
 if(change.type!==UNEXPECTED_SHIFT_PAYMENT||change.source.id!==shift.id||!actor||typeof eventId!=='string'||typeof amount!=='number'||typeof natural!=='number'||!Number.isInteger(natural)||natural<1||natural>20)throw Error('Invalid Unexpected Shift payment');
 const result=applyUnexpectedShift(actor,amount,natural);
 if(result.resistanceAll!==resistance)throw Error('Unexpected Shift receipt mismatch');
 return state.map(c=>c===actor?result.actor:c);
}
