import type {Combatant,ConditionInstance,DegreeOfSuccess} from '../../../types/pf2e';
import {evaluateCheckDegree} from '../resolution/checks';
import type {NumericModifier} from '../resolution/modifiers';

/** A Perception or skill check given twice its usual time. The owner spends one action first; the very next action, if it
 * is one that costs a single action, is then a two-action version of itself: +2 circumstance, and a natural 1 is only
 * as bad as its total (Ageless Patience). */
type Hurried=Pick<Combatant,'conditions'>;
const PENDING='pending:',NOW='in use';
export const unhurried=(actor:Hurried)=>actor.conditions.some(c=>c.name==='Unhurried');
export const takeTime=(actor:Combatant,sourceId:string):Combatant=>({...actor,conditions:[...actor.conditions.filter(c=>c.name!=='Unhurried'),
 {name:'Unhurried',note:PENDING+actor.actionsRemaining,sourceId:actor.id,applicationId:sourceId,durationRounds:1,expiresOnId:actor.id,expiresAt:'end'}]});
/** As an action is paid for, leaving `left` actions: a single action takes the time up, anything longer or later loses it. */
export const settleTimeTaken=(conditions:ConditionInstance[],left:number):ConditionInstance[]=>conditions.flatMap(c=>{
 if(c.name!=='Unhurried')return [c];
 const before=c.note?.startsWith(PENDING)?Number(c.note.slice(PENDING.length)):undefined;
 // The extra action of Quickened leaves the others as they were.
 return before!==undefined&&(left===before||left===before-1)?[{...c,note:NOW}]:[];
});
export const unhurriedModifiers=(actor:Hurried):NumericModifier[]=>actor.conditions.filter(c=>c.name==='Unhurried').slice(0,1)
 .map(c=>({source:c.applicationId??'unhurried',type:'circumstance',value:2}));
/** The degree of a check the actor rolls. */
export const checkDegreeFor=(actor:Hurried,natural:number,total:number,dc:number):DegreeOfSuccess=>
 evaluateCheckDegree(natural===1&&unhurried(actor)?2:natural,total,dc);
