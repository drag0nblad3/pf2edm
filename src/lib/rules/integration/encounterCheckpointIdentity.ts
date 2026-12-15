import type {Combatant} from '../../../types/pf2e';
import {GODLESS_BATTLE_MEDICINE_ROUNDS} from '../exploration/medicineFeats';
export function checkMedicineExpiry(actor:Combatant,round:number){
 if(Object.values(actor.battleMedicineUntilRound??{}).some(expiry=>expiry>round+GODLESS_BATTLE_MEDICINE_ROUNDS))throw Error('Battle Medicine immunity exceeds one hour');
}

export function encounterCheckpointIdentity(scope:string,encounterId:string,subtier:string,party:readonly {id:string;level:number;encounterCompiledEffects?:import('../effects/compiledEffects').CompiledEffectState;encounterCompanionCompiledEffects?:Record<string,import('../effects/compiledEffects').CompiledEffectState>}[],flags:readonly string[]){
 return JSON.stringify([scope,encounterId,subtier,party.map(c=>c.encounterCompanionCompiledEffects&&Object.keys(c.encounterCompanionCompiledEffects).length?[c.id,c.level,c.encounterCompiledEffects??null,c.encounterCompanionCompiledEffects]:c.encounterCompiledEffects?[c.id,c.level,c.encounterCompiledEffects]:[c.id,c.level]),[...flags].sort()]);
}
