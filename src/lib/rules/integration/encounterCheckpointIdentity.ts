import type {Combatant,CharacterSheet} from '../../../types/pf2e';
import {GODLESS_BATTLE_MEDICINE_ROUNDS} from '../exploration/medicineFeats';
export function checkMedicineExpiry(actor:Combatant,round:number){
 if(Object.values(actor.battleMedicineUntilRound??{}).some(expiry=>expiry>round+GODLESS_BATTLE_MEDICINE_ROUNDS))throw Error('Battle Medicine immunity exceeds one hour');
}

export function encounterCheckpointIdentity(scope:string,encounterId:string,subtier:string,party:readonly Pick<CharacterSheet,'id'|'level'|'encounterCompiledEffects'|'encounterCompanionCompiledEffects'|'encounterScopedEffects'|'encounterCompanionScopedEffects'>[],flags:readonly string[]){
 return JSON.stringify([scope,encounterId,subtier,party.map(c=>{
  const companion=c.encounterCompanionCompiledEffects&&Object.keys(c.encounterCompanionCompiledEffects).length?c.encounterCompanionCompiledEffects:undefined;
  const scoped=c.encounterScopedEffects?.length?c.encounterScopedEffects:undefined;
  const companionScoped=c.encounterCompanionScopedEffects&&Object.keys(c.encounterCompanionScopedEffects).length?c.encounterCompanionScopedEffects:undefined;
  return scoped||companionScoped?[c.id,c.level,c.encounterCompiledEffects??null,companion??null,scoped??null,companionScoped??null]:companion?[c.id,c.level,c.encounterCompiledEffects??null,companion]:c.encounterCompiledEffects?[c.id,c.level,c.encounterCompiledEffects]:[c.id,c.level];
 }),[...flags].sort()]);
}
