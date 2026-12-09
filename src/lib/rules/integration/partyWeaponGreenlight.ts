import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import {strikeGreenlightIssues} from './strikeGreenlight';

/** Evidence is tied to the projected owner, physical weapon ID and published
 * source, not the weapon name. A carried but unready weapon is not silently
 * equipped: the actual resolver must accept its current loadout.
 * This first slice covers ordinary Strikes only. Additional activations,
 * maneuver traits, reload/throw cycles and runes need separate evidence. */
export interface PartyWeaponProbe {
 weaponId:string;
 sourceId?:string;
 issues:string[];
}
export function probePartyWeapons(actor:Combatant,encounter:CombatEncounterData):PartyWeaponProbe[]{
 if(actor.side!=='pc'||!actor.sourceCharacterId)return [];
 return actor.weapons.map(w=>{
  const issues:string[]=[];
  if(!w.equipmentSourceId)issues.push('bind:missing-exact-source-identity');
  if(actor.weapons.filter(other=>other.id===w.id).length!==1)issues.push('bind:ambiguous-weapon-instance');
  if(w.propertyRunes?.length)issues.push('bind:property-rune-verification-required');
  // These traits carry additional activity/lifecycle or conditional damage
  // beyond one ordinary Strike; don't certify the whole item from this probe.
  if(w.traits.some(t=>/^(trip|shove|disarm|grapple|reposition|parry|thrown|forceful|sweep|backswing|backstabber|versatile|two-hand|fatal-aim)(?:\s|[-(]|$)/i.test(t.trim()))||w.reload>0)
   issues.push('bind:additional-weapon-mode-verification-required');
  if(!issues.length)issues.push(...strikeGreenlightIssues(actor,w.id,encounter).map(i=>'probe:weapon-strike:'+i));
  return {weaponId:w.id,sourceId:w.equipmentSourceId,issues};
 });
}
