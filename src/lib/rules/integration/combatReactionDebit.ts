import type {Combatant} from '../../../types/pf2e';
import type {ConditionAction} from '../effects/conditions';
import {combatActionRestrictions} from './combatConditionProjection';
import {spendAction} from '../resolution/resources';

type Reactor=Pick<Combatant,'reactionAvailable'|'defeated'|'conditions'>;
const defaultReaction:ConditionAction={id:'reaction',traits:[],reaction:true};
/** The trigger owner still proves the actual trigger and source-specific
 * eligibility. This function owns common permission and resource checks. */
export function combatReactionEligible(actor:Reactor,action:ConditionAction=defaultReaction,alreadyPaid=false):boolean{
 return (alreadyPaid||actor.reactionAvailable)&&!combatActionRestrictions(actor,{...action,reaction:true}).length;
}
export function spendCombatReaction<T extends Reactor>(actor:T,action:ConditionAction=defaultReaction):T{
 if(!combatReactionEligible(actor,action))throw Error('Reaction unavailable');
 const paid=spendAction({regular:0,quickened:0,quickenedActions:[],reactionAvailable:actor.reactionAvailable},action.id,'reaction');
 if(!paid.ok)throw Error(paid.reason);
 return {...actor,reactionAvailable:paid.pool.reactionAvailable};
}
