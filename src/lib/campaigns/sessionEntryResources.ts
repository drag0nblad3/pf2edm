import type {CharacterSheet,SpellcasterProfile} from '../../types/pf2e';
import {ensureDailyResources} from '../dailyResources';
import type {SavedSessionProgress} from './sessionProgress';

/** Reconcile saved expenditure and choices without treating missing legacy
 * progress as a free daily preparation. Restricted casters are validated by
 * their authority owner before this ordinary projection is used. */
export function reconcileSessionCasters(fresh:readonly SpellcasterProfile[],saved?:readonly SpellcasterProfile[]):SpellcasterProfile[]{
 return fresh.map((sc,i)=>{
  const old=saved?.[i];
  if(!old||old.name!==sc.name)return sc;
  return {...sc,slotsUsed:old.slotsUsed??sc.slotsUsed,preparedSlots:old.preparedSlots??sc.preparedSlots,signatureSpells:old.signatureSpells??sc.signatureSpells,preparedCantrips:old.preparedCantrips??sc.preparedCantrips};
 });
}

/** A chapter boundary is not an elapsed-time or recovery event. Entry and
 * restart use the committed roster; a resumable checkpoint overlays it.
 * Rest and daily preparation retain their existing dedicated consumers. */
export function sessionEntryResources(party:readonly CharacterSheet[],saved?:SavedSessionProgress|null){
 return {
  hp:Object.fromEntries(party.map(pc=>[pc.id,saved?.partyHp?.[pc.id]??pc.currentHp])),
  focus:Object.fromEntries(party.map(pc=>[pc.id,saved?.partyFocus?.[pc.id]??pc.focusPointsCurrent??pc.focusPointsMax])),
  daily:Object.fromEntries(party.map(pc=>[pc.id,ensureDailyResources({...pc,daily:saved?.partyDaily?.[pc.id]??pc.daily})])),
  casters:Object.fromEntries(party.map(pc=>[pc.id,reconcileSessionCasters(pc.spellcasters,saved?.partyCasters?.[pc.id])])),
 };
}
