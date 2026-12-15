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

/** Finishing Precision grants the shared ordinary Precise Strike rider,
 * at its own flat value rather than full Swashbuckler progression.
 * Basic Finisher admission and its 1d6 profile are a separate action route. */
export function archetypePreciseStrike(actor:Combatant,weapon:WeaponAttack){
 return actor.className?.trim().toLowerCase()!=='swashbuckler'&&
  !!ownedArchetypeGrant(actor,'finishingPrecision')&&!weapon.isRanged&&
  weapon.traits.some(t=>/^(agile|finesse)$/i.test(t.trim()))?1:0;
}
