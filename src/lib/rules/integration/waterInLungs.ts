import type {Combatant,ConditionInstance,DegreeOfSuccess} from '../../../types/pf2e';
import {cannotAct} from '../combat/conditionState';
import {resolveRolledEffectSave} from '../combat/statistics';
import {applyDegreeAdjustments} from '../resolution/checks';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {combatActionRestrictions} from './combatConditionProjection';

/** Lungs filled with water on dry land: the creature holds its breath, or is
 * already suffocating, and may only try to expel the water. The breath itself
 * is the ordinary one (aquaticBreath.ts). */
export const EXPEL_WATER='expel-water';
export const waterInLungs=(a:Pick<Combatant,'conditions'>):ConditionInstance|undefined=>a.conditions.find(c=>c.name==='Drowning');
export const drowningGrant=(sourceId:string,applicationId:string,dc:number,traits:readonly string[],level:number):ConditionInstance=>
 ({name:'Drowning',sourceId,applicationId,spellDC:dc,effectTraits:[...traits],sourceLevel:level,allowedActionIds:[EXPEL_WATER]});

/** One action: the same save again. A success clears the lungs. */
export function planExpelWater(state:readonly Combatant[],actorId:string,turnOwnerId:string,natural:number,breathe:(a:Combatant)=>Combatant):{state:Combatant[];degree:DegreeOfSuccess;dc:number;cleared:boolean}|undefined{
 const actor=state.find(c=>c.id===actorId),held=actor&&waterInLungs(actor);
 if(!actor||!held?.spellDC||actorId!==turnOwnerId||cannotAct(actor)||combatActionRestrictions(actor,{id:EXPEL_WATER,traits:[]}).length||!Number.isInteger(natural)||natural<1||natural>20)return;
 const debit=planCombatActionDebit(state,actorId,1,0,'basic:'+EXPEL_WATER);
 if(!debit)return;
 const traits=held.effectTraits??[],check=resolveRolledEffectSave(actor,'fortitude',natural,held.spellDC,traits);
 const {degree}=applyDegreeAdjustments(check.degree,traits.includes('incapacitation')&&held.sourceLevel!==undefined&&actor.level>held.sourceLevel?[{source:'trait:incapacitation',shift:1}]:[]);
 const cleared=degree==='success'||degree==='criticalSuccess';
 return {state:applyCombatActionDebit(state,debit).map(c=>c.id===actorId&&cleared?breathe({...c,conditions:c.conditions.filter(k=>k.name!=='Drowning')}):c),degree,dc:held.spellDC,cleared};
}
