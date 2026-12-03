import type { Combatant } from '../../../types/pf2e';
import { normalizeTraits } from '../traits/traitRegistry';
import { toCoreTraitRefs } from '../traits/coreProjection';
import { combatConditionOptions } from './combatConditionProjection';
import { inheritedActionOptions } from '../imports/actionGrants';

/** This is an observed option set, not a declaration that every possible
 * Foundry option is mapped. Translators must still explicitly bind domains
 * before evaluating negative predicates. No request-supplied option strings. */
export function combatContextOptions(actor:Combatant,target?:Combatant,selectedWeaponId?:string){
 const options=[...inheritedActionOptions(actor),...combatConditionOptions(actor,target?.id)];
 if(target)options.push(...combatConditionOptions(target,actor.id).map(o=>o.replace(/^self:/,'target:')));
 const weapon=selectedWeaponId===undefined?undefined:actor.weapons?.find(w=>w.id===selectedWeaponId);
 const traits=weapon?normalizeTraits(weapon.traits,'weapon'):undefined;
 const complete=!!traits&&!traits.conflicts.length&&traits.inputs.every(t=>t.status==='recognized');
 const weaponTraits=complete?toCoreTraitRefs(traits!):undefined;
 if(weapon&&complete){
   options.push('weapon:mode:'+(weapon.isRanged?'ranged':'melee'));
   for(const t of weaponTraits!)options.push('weapon:trait:'+t.id);
   if(weapon.loaded===true)options.push('weapon:loaded');
   if(weapon.loaded===false)options.push('weapon:unloaded');
   const hands=actor.heldWeaponHands?.[weapon.id];
   if(hands===1||hands===2)options.push('weapon:held','weapon:grip:'+hands);
 }
 if(actor.shield&&actor.shieldHeld===true)options.push('equipment:shield:held');
 return {options:[...new Set(options)].sort(),weaponTraits,weapon};
}
