import type {CharacterSheet} from '../../types/pf2e';
import {gameTimeTicks} from '../restTracking';
import {companionEffectKey,endAtDailyPreparations,mergeEncounterPortableInventory,portableCompiledIssue,
  projectPortableExplorationEffects,restorePortableCompiledEffects,restorePortableScopedEffects,
  transferPortableCompiledInventory,type PartyCompiledEffects} from '../rules/integration/portableCompiledEffects';
import type {TavernState} from './referee';

export const effectSeconds=(s:TavernState)=>gameTimeTicks(s.restClock?.totalMinutes??0)*6;

// A changed roster must never acquire another recipient's effects. Validate against
// the old party first, then let the shared transfer rules prune expired grants.
export function liveEffects(s:TavernState,party=s.party,now=effectSeconds(s)):PartyCompiledEffects{
  const inventory=s.portableEffects;
  if(!inventory||!Object.keys(inventory).length||portableCompiledIssue(inventory,s.party))return {};
  if(Object.values(inventory).some(record=>record.settledAtSeconds>now))return {};
  return transferPortableCompiledInventory(inventory,s.party,party,now);
}

export function agedEffects(s:TavernState,now:number,preparing:boolean){
  const active=liveEffects(s,s.party,now);
  return preparing?endAtDailyPreparations(active):active;
}

export function afterEncounter(s:TavernState,settled:PartyCompiledEffects){
  return mergeEncounterPortableInventory(liveEffects(s),settled,s.party,effectSeconds(s));
}

/** These projections belong to the check or battle only. Never write them to the roster. */
export function checkParty(s:TavernState):CharacterSheet[]{
  if(!s.portableEffects)return s.party;
  const grants=projectPortableExplorationEffects(liveEffects(s),s.party,effectSeconds(s));
  return s.party.map(p=>grants[p.id]?{...p,explorationCompiledEffects:grants[p.id]}:p);
}
export function battleParty(s:TavernState):CharacterSheet[]{
  const inventory=liveEffects(s),now=effectSeconds(s);
  const compiled=(id:string)=>restorePortableCompiledEffects(inventory,s.party,id,now);
  const scoped=(id:string)=>restorePortableScopedEffects(inventory,s.party,id,now);
  return s.party.map(pc=>{
    const companions=pc.companions??[];
    // Roster edits after a fight is queued must not change how it opened.
    const explorationActivity=s.pendingFight?.activities?.[pc.id]??pc.explorationActivity;
    return {...pc,explorationActivity,encounterCompiledEffects:compiled(pc.id),encounterScopedEffects:scoped(pc.id),
      encounterCompanionCompiledEffects:Object.fromEntries(companions.flatMap(c=>{
        const state=compiled(companionEffectKey(c.id));return state?[[c.id,state] as const]:[];
      })),
      encounterCompanionScopedEffects:Object.fromEntries(companions.flatMap(c=>{
        const effects=scoped(companionEffectKey(c.id));return effects?[[c.id,effects] as const]:[];
      }))};
  });
}
