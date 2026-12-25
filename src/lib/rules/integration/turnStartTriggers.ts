import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import {DESPERATE_PRAYER_TRIGGER} from './desperatePrayer';
import {EVEN_THE_ODDS_TRIGGER} from './evenTheOdds';
import {RELINQUISH_CONTROL,ownsPracticeFeat} from '../../animistPractices';

/** Shared "Trigger: you begin your turn" support for free actions and
 * reactions. A source registers a profile; when its condition holds as the
 * owner's turn begins, the owner gets a marker scoped to that source. The
 * marker is a first-action window: it ends after the first paid action or at
 * the end of the turn, so the triggered action can only be used before acting. */
export const TURN_START_TRIGGER='Turn Start Trigger' as const;
export interface TurnStartTriggerProfile {
 /** Owned source whose trigger this is (marker scope and receipt identity). */
 sourceId:string;
 /** The registered action the trigger enables; free actions pay nothing. */
 actionId:string;
 /** Evaluated against the actor (and the encounter state) as its turn begins. */
 eligible(actor:Combatant,state:readonly Combatant[]):boolean;
}
// Lazily read so content modules can import the helpers below.
const profiles=():readonly TurnStartTriggerProfile[]=>[DESPERATE_PRAYER_TRIGGER,EVEN_THE_ODDS_TRIGGER,
 {sourceId:RELINQUISH_CONTROL,actionId:RELINQUISH_CONTROL,eligible:a=>ownsPracticeFeat(a,'relinquishControl')}];
export function turnStartTriggerConditions(actor:Combatant,round:number,state:readonly Combatant[]=[actor]):ConditionInstance[]{
 return profiles().filter(p=>p.eligible(actor,state)).map(p=>({name:TURN_START_TRIGGER,sourceId:p.sourceId,applicationId:'turn-start:'+round,firstActionWindow:{phase:'active',condition:TURN_START_TRIGGER}}));
}
/** The trigger for this source fired at the start of the owner's current turn. */
export function turnStartTriggerOpen(actor:Combatant|undefined,sourceId:string,turnOwnerId?:string):boolean{
 return !!actor&&actor.id===turnOwnerId&&actor.conditions.some(c=>c.name===TURN_START_TRIGGER&&c.sourceId===sourceId&&c.firstActionWindow?.phase==='active');
}
export function consumeTurnStartTrigger<T extends Pick<Combatant,'conditions'>>(actor:T,sourceId:string):T{
 return {...actor,conditions:actor.conditions.filter(c=>!(c.name===TURN_START_TRIGGER&&c.sourceId===sourceId))};
}
/** Registered triggered actions with no action cost. */
export function isTurnStartFreeAction(actionId:string):boolean{
 return profiles().some(p=>p.actionId===actionId);
}
