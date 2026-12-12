import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import {strikeGreenlightIssues} from './strikeGreenlight';
import {optionalGripIssues,versatileModeIssues,historyModeIssues} from './partyWeaponGripGreenlight';
import {reloadModeIssues} from './partyWeaponReloadGreenlight';

/** Evidence is tied to the projected owner, physical weapon ID and published
 * source, not the weapon name. A stowed weapon is drawn only through a
 * paid native action from its actual projected hand state.
 * This first slice covers ordinary Strikes only. Additional activations,
 * maneuver traits, reload/throw cycles and runes need separate evidence. */
export interface PartyWeaponProbe {
 weaponId:string;
 sourceId?:string;
 issues:string[];
 strikeVerified?:boolean;
 verifiedModes?:string[];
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
  const verifiedModes:string[]=[];
  const additional=w.traits.filter(t=>/^(trip|shove|disarm|grapple|reposition|parry|thrown|forceful|sweep|backswing|backstabber|versatile|two-hand|fatal-aim)(?:\s|[-(]|$)/i.test(t.trim()));
  if(!identityIssues&&additional.some(t=>/^two-hand(?:\s|[-(]|$)/i.test(t.trim()))){
   const grip=optionalGripIssues(actor,w,encounter);
   if(!grip.length)verifiedModes.push('two-hand');
   else issues.push(...grip.map(i=>'probe:weapon-two-hand:'+i));
  }
  if(!identityIssues&&additional.some(t=>/^versatile(?:\s|[-(]|$)/i.test(t.trim()))){
   const versatile=versatileModeIssues(actor,w,encounter);
   if(!versatile.length)verifiedModes.push('versatile');
   else issues.push(...versatile.map(i=>'probe:weapon-versatile:'+i));
  }
  if(!identityIssues&&additional.some(t=>/^(forceful|sweep)(?:\s|[-(]|$)/i.test(t.trim()))){
   const history=historyModeIssues(actor,w,encounter);
   verifiedModes.push(...history.verified);
   issues.push(...history.issues.map(i=>'probe:weapon-history-trait:'+i));
  }
  if(!identityIssues&&w.reload>0){
   const reload=reloadModeIssues(actor,w,encounter);
   if(!reload.length)verifiedModes.push('reload');
   else issues.push(...reload.map(i=>'probe:weapon-reload:'+i));
  }
  const verified=(t:string)=>verifiedModes.some(m=>new RegExp('^'+m+'(?:\\s|[-(]|$)','i').test(t.trim()));
  if(additional.some(t=>!verified(t))||w.reload>0&&!verifiedModes.includes('reload'))
   issues.push('bind:additional-weapon-mode-verification-required');
  // Additional item mechanics are blockers for full certification, not
  // reasons to suppress execution evidence for the ordinary Strike itself.
  // The native gate still refuses any unsupported trait or unready weapon.
  const strikeIssues=identityIssues?[]:strikeGreenlightIssues(actor,w.id,encounter,true).map(i=>'probe:weapon-strike:'+i);
  issues.push(...strikeIssues);
  return {weaponId:w.id,sourceId:w.equipmentSourceId,issues,strikeVerified:!identityIssues&&!strikeIssues.length,verifiedModes};
 });
}
