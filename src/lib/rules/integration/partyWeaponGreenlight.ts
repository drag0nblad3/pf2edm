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
 strikeVerified?:boolean;
}
export function probePartyWeapons(actor:Combatant,encounter:CombatEncounterData):PartyWeaponProbe[]{
 if(actor.side!=='pc'||!actor.sourceCharacterId)return [];
 return actor.weapons.map(w=>{
  const issues:string[]=[];
  if(!w.equipmentSourceId)issues.push('bind:missing-exact-source-identity');
  if(actor.weapons.filter(other=>other.id===w.id).length!==1)issues.push('bind:ambiguous-weapon-instance');
  const identityIssues=issues.length;
  if(w.propertyRunes?.length)issues.push('bind:property-rune-verification-required');
  // These traits carry additional activity/lifecycle or conditional damage
  // beyond one ordinary Strike; don't certify the whole item from this probe.
  if(w.traits.some(t=>/^(trip|shove|disarm|grapple|reposition|parry|thrown|forceful|sweep|backswing|backstabber|versatile|two-hand|fatal-aim)(?:\s|[-(]|$)/i.test(t.trim()))||w.reload>0)
   issues.push('bind:additional-weapon-mode-verification-required');
  // Additional item mechanics are blockers for full certification, not
  // reasons to suppress execution evidence for the ordinary Strike itself.
  // The native gate still refuses any unsupported trait or unready weapon.
  const strikeIssues=identityIssues?[]:strikeGreenlightIssues(actor,w.id,encounter).map(i=>'probe:weapon-strike:'+i);
  issues.push(...strikeIssues);
  return {weaponId:w.id,sourceId:w.equipmentSourceId,issues,strikeVerified:!identityIssues&&!strikeIssues.length};
 });
}
