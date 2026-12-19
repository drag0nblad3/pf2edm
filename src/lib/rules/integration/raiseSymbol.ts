import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest} from '../core/contracts';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {hasCondition} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {conditionTransition} from './conditionTransitionDefinitions';
import {emblazonedShieldHardness} from './emblazonArmament';

/** Raise Symbol (PC1 cleric L4, 1 action, feats:koER7gKf6CnW5O0s).
 * Requirements: you are wielding a religious symbol. +2 circumstance bonus
 * to saving throws until the start of your next turn; while raised, a
 * success on a save against a vitality or void effect is a critical success.
 * Left out: the emblazoned-shield clause that also Raises a Shield. */
export const RAISE_SYMBOL='feat:raise-symbol';
const source={id:'feats:koER7gKf6CnW5O0s',kind:'feat' as const,name:'Raise Symbol'};
const SYMBOLS=new Set(['equipment:plplsXJsqrdqNQVI','equipment:upzjwQ96cZG0Xlmx']);
export const raiseSymbolDefinition:ActionDefinition={id:RAISE_SYMBOL,source,automation:'automated',traits:{action:[{id:'cleric'}]},
 costs:[{id:RAISE_SYMBOL+':action',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},
 effects:[conditionTransition(RAISE_SYMBOL+':raised',{operation:'apply',name:'Raise Symbol',rounds:1,checkModifiers:[
  {kind:'check',selector:'save',type:'circumstance',value:2},{kind:'check',selector:'reflex',type:'circumstance',value:2}]})]};
export const raiseSymbolRequest=(id:string,actorId:string):ActionRequest=>({id,actorId,actionId:RAISE_SYMBOL,targetIds:[]});
/** A held religious symbol, or a held shield emblazoned with the symbol. */
export function wieldsReligiousSymbol(a:Combatant):boolean{
 if(a.carriedItems?.some(i=>!!i.equipmentSourceId&&SYMBOLS.has(i.equipmentSourceId)&&(a.heldItemHands?.[i.id]??0)>0))return true;
 return a.shieldHeld!==false&&!!a.shield&&emblazonedShieldHardness(a)>0;
}
export function raiseSymbolIssue(a:Combatant|undefined):string|undefined{
 if(!a||!acquiredClassFeat(a,'cleric','raise symbol',4))return 'Acquired Raise Symbol required';
 if(combatActionRestrictions(a,{id:RAISE_SYMBOL,traits:['cleric']}).length)return 'Cannot act';
 if(!wieldsReligiousSymbol(a))return 'Wield a religious symbol';
 if(hasCondition(a,'Raise Symbol'))return 'Symbol already raised';
}
/** Success becomes a critical success against vitality or void effects. */
export function raiseSymbolSaveDegree(a:Combatant,degree:string,traits:ReadonlySet<string>):boolean{
 return degree==='success'&&hasCondition(a,'Raise Symbol')&&(traits.has('vitality')||traits.has('void'));
}
