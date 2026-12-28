import {CLOCKWORK_CELERITY} from './inventorInnovation';
import {wornArmorInnovationId} from './inventorArmorInnovation';
import {TOME_ADEPT,ownsTomeAdept} from './implementAdept';
import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import {DESPERATE_PRAYER_TRIGGER} from './desperatePrayer';
import {EVEN_THE_ODDS_TRIGGER} from './evenTheOdds';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {RELINQUISH_CONTROL,ownsPracticeFeat} from '../../animistPractices';

export const DIABOLIC_CERTITUDE='feats:WxL8NMW9JQ5igu0C';
export const isDevil=(c:Combatant)=>c.side==='enemy'&&!c.defeated&&!!c.traits?.some(t=>t.trim().toLowerCase()==='devil');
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
 {sourceId:CLOCKWORK_CELERITY,actionId:CLOCKWORK_CELERITY,eligible:a=>ownsPublishedFeat(a,CLOCKWORK_CELERITY,['Class'])&&!!wornArmorInnovationId(a)&&!a.daily?.unstableInnovationItemId},
 {sourceId:RELINQUISH_CONTROL,actionId:RELINQUISH_CONTROL,eligible:a=>ownsPracticeFeat(a,'relinquishControl')},
 {sourceId:TOME_ADEPT,actionId:TOME_ADEPT,eligible:(a,state)=>ownsTomeAdept(a)&&state.some(c=>c.side==='enemy'&&!c.defeated)},
 {sourceId:DIABOLIC_CERTITUDE,actionId:DIABOLIC_CERTITUDE,eligible:(a,state)=>ownsPublishedFeat(a,DIABOLIC_CERTITUDE,['Skill','Archetype'])&&state.some(isDevil)}];
export function turnStartTriggerConditions(actor:Combatant,round:number,state:readonly Combatant[]=[actor]):ConditionInstance[]{
 return profiles().filter(p=>p.eligible(actor,state)).map(p=>({name:TURN_START_TRIGGER,sourceId:p.sourceId,applicationId:'turn-start:'+round,firstActionWindow:{phase:'active',condition:TURN_START_TRIGGER}}));
}
/** Whoever acts first never passes a turn boundary, but their turn begins all the same. */
export function withTurnStartTriggers(actor:Combatant,round:number,state:readonly Combatant[]):Combatant{
 const triggers=turnStartTriggerConditions(actor,round,state);
 return triggers.length?{...actor,conditions:[...actor.conditions,...triggers]}:actor;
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
