import type {Combatant} from '../../../types/pf2e';
import type {CombatDamageInput,DamageTransition} from './combatDamage';
import {compiledWeaknessAnswers} from '../imports/compiledCreatureStrikes';

/** "When the coarti takes damage from their holy weakness, … they take 1d6
 * persistent bleed damage and are dazzled as long as the persistent damage
 * continues, but their Despairing Shriek recharges." */
export function answerWeakness(before:readonly Combatant[],input:CombatDamageInput,result:DamageTransition):DamageTransition{
 const old=before.find(c=>c.id===input.targetId),rule=old?.side==='enemy'?compiledWeaknessAnswers.get(old.monsterSaveRoot?.parentId??''):undefined;
 if(!old||!rule||result.damage<=0||!result.mitigation?.weaknesses.some(w=>w.type===rule.weakness))return result;
 const bleed={sourceId:rule.sourceId,applicationId:rule.sourceId+':bleed'},key='monster-save:'+old.monsterSaveRoot!.parentId+'/'+rule.ability.toLowerCase().replace(/[\s_]+/g,'-');
 return {...result,state:result.state.map(c=>c.id!==old.id||c.defeated?c:{...c,
  ...(c.abilityResources?{abilityResources:{...c.abilityResources,entries:c.abilityResources.entries.filter(e=>e.key!==key)}}:{}),
  conditions:[...c.conditions.filter(k=>k.applicationId!==bleed.applicationId),
   {name:'Persistent Damage' as const,damageType:'bleed',damageFormula:rule.bleed,...bleed},
   {name:'Dazzled' as const,...bleed,expiresWithCondition:{name:'Persistent Damage' as const,damageType:'bleed',...bleed}}]})};
}
