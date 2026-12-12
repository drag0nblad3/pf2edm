import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {bountyHunterWeapon} from '../imports/archetypeWeaponRules';
import {rangerPreyActive} from '../../playerRules';

/** The +3 threshold refers to weapon potency, not striking dice. Legacy
 * profiles without potency evidence cannot claim the enhanced value. */
export function backstabberPrecision(actor:Combatant,weapon:WeaponAttack,offGuard:boolean){
 if(!offGuard||!weapon.traits.some(t=>t.trim().toLowerCase()==='backstabber'))return 0;
 const ordinary=weapon.potency===3?2:1;
 return ordinary*(ownedArchetypeGrant(actor,'expertBackstabber')?2:1);
}
/** The actual nonlethal mode is supplied by the Strike owner, not inferred
 * from the target's HP. No precision for a different or unmarked enemy. */
export function bountyHunterPrecision(actor:Combatant,target:Combatant,weapon:WeaponAttack,offGuard:boolean,nonlethal?:boolean){
 return offGuard&&target.side!==actor.side&&rangerPreyActive(actor,target.id)&&
  (nonlethal??weapon.traits.some(t=>t.trim().toLowerCase()==='nonlethal'))&&bountyHunterWeapon(actor,weapon)?1:0;
}
