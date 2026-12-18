import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {CompiledEffectClockContext} from '../effects/compiledEffects';
import {damageTypeImmunity} from '../../damagePackets';

type ImmuneTarget=Pick<Combatant,'immunities'>;
const normalize=(v:string)=>v.trim().toLowerCase().replace(/\s+/g,'-');
const immunitySet=(target:ImmuneTarget)=>new Set((target.immunities??[]).map(normalize));

/** Definite whole-effect immunities only, based on actual incoming traits.
 * Damage type is not evidence of a trait. Do not infer condition, spell or
 * material exceptions from a creature name or its creature traits. */
export function explicitEffectTraitImmunities(target:ImmuneTarget,traits:readonly string[]|undefined,targeting?:'limited'|'area'):string[]{
 const immunities=immunitySet(target),incoming=new Set((traits??[]).map(normalize));
 const pairs=[['mental','mental'],['poison','poison'],['disease','disease'],['death','death-effects'],['sleep','sleep'],['fear','fear'],['visual','visual']] as const;
 const result:string[]=pairs.filter(([trait,immunity])=>incoming.has(trait)&&immunities.has(immunity)).map(([,immunity])=>immunity);
 // Swarm Mind is a printed conditional immunity, not blanket mental immunity.
 // Only the executing action can establish that it selects a limited number.
 if(targeting==='limited'&&incoming.has('mental')&&immunities.has('swarm-mind'))result.push('swarm-mind');
 return result;
}

/** Match the explicitly applied condition, not the cause or its side effects.
 * In particular, unconscious is not synonymous with sleep or death. */
const directConditions=new Set(['off-guard','frightened','prone','grabbed','restrained','sickened','slowed','stunned','clumsy','enfeebled','dazzled','blinded','confused','controlled','deafened','doomed','drained','fascinated','fatigued','fleeing','immobilized','paralyzed','petrified','stupefied','unconscious']);
export function explicitConditionImmunity(target:ImmuneTarget&Pick<Combatant,'voidHealing'>&Partial<Pick<Combatant,'conditions'|'id'|'compiledEffects'>>,condition:ConditionInstance,clock?:CompiledEffectClockContext):string|undefined{
 if(condition.name==='Persistent Damage'&&condition.damageType)return damageTypeImmunity(target,condition.damageType,clock);
 const name=normalize(condition.name);
 return directConditions.has(name)&&immunitySet(target).has(name)?name:undefined;
}
