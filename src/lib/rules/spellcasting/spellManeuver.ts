import {isRecord} from '../core/predicates';
/** A maneuver made with a spell attack roll goes against that maneuver's save DC instead of AC. */
export const SPELL_MANEUVERS=['trip','shove','disarm','reposition'] as const;
export type SpellManeuver=typeof SPELL_MANEUVERS[number];
/** The maneuver a spell's attack makes, if any. */
export const spellManeuverOf=(steps:unknown):SpellManeuver|undefined=>{
 const check=Array.isArray(steps)?steps.find(s=>isRecord(s)&&isRecord(s.input)&&s.input.kind==='attack'):undefined;
 return check&&SPELL_MANEUVERS.find(m=>m===check.input.defense);
};
