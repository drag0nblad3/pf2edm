import type {WeaponAttack,CompendiumSourceRecord} from '../types/pf2e';
type RecoveredStrike=Omit<WeaponAttack,'group'|'propertyRunes'|'loaded'> & {damageComponents:NonNullable<WeaponAttack['damageComponents']>;attackEffects:string[]};
export function recoverSourceStrike(item:CompendiumSourceRecord):RecoveredStrike|null;
export function recoveredStrikeNotes(item:CompendiumSourceRecord,strike:RecoveredStrike):string[];

export function sourceStrikeSummary(item:CompendiumSourceRecord):string;
