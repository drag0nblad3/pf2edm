import type {Combatant} from '../../../types/pf2e';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {hasActorHeritage} from '../../ancestryHeritageRules';
import {spendAncestryDailyUse} from '../../ancestryReactions';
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
