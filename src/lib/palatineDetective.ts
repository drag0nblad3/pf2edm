import type {SpellcasterProfile} from '../types/pf2e';
import {heritageCantripOptions} from './ancestryHeritageRules';
import {isDniCompendiumSpell} from './compendium/contentDni';
import {resolveSpellEntry} from './pf2eCompendium';
import {PALATINE_DETECTIVE,isPalatineDetective} from './palatineDetectiveSource';

/** Palatine Detective, the investigator class archetype (class-features:ppGGpc3Iv2NpAhys).
 * It takes the place of a methodology: Occultism or Religion, Quick Identification,
 * and one divine and one occult cantrip cast with Intelligence. */
export const PALATINE_TRADITIONS=['divine','occult'] as const;
export type PalatineCantrips=Partial<Record<typeof PALATINE_TRADITIONS[number],string>>;
export const palatineCantripOptions=(tradition:typeof PALATINE_TRADITIONS[number])=>heritageCantripOptions(tradition).filter(s=>!isDniCompendiumSpell(s));
/** The traditions whose cantrip is still to be chosen. */
export const openPalatineCantrips=(className:string,subclass:string|undefined,picks:PalatineCantrips|undefined)=>
 isPalatineDetective(className,subclass)?PALATINE_TRADITIONS.filter(t=>!palatineCantripOptions(t).some(s=>s.n===picks?.[t])):[];
export function palatineInnateCasters(className:string,subclass:string|undefined,picks:PalatineCantrips|undefined,level:number,int:number):SpellcasterProfile[]{
 if(!isPalatineDetective(className,subclass))return [];
 const open=openPalatineCantrips(className,subclass,picks),attackBonus=level+2+int;
 return PALATINE_TRADITIONS.filter(t=>!open.includes(t)).map(tradition=>({name:PALATINE_DETECTIVE+' ('+(tradition==='divine'?'Divine':'Occult')+')',tradition,
  castingSource:'innate',castingType:'innate',ability:'int',proficiencyRank:2,attackBonus,spellDC:10+attackBonus,slotsMax:{},slotsUsed:{},
  spells:[resolveSpellEntry(picks![tradition]!,0,tradition,level,false,true)]}));
}
