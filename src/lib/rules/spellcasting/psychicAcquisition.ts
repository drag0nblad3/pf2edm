import type {SpellEntry} from '../../../types/pf2e';
import data from '../../../data/compendium/psychic-mind-schedules.json';
import {psychicMind} from '../../../data/characterBuilder/classes';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {lookupCompendiumSpell,normalizeRulesName} from '../../pf2eRulesCompendium';
import {withDniGrantSubstitutes} from '../../compendium/contentDni';

type MindSchedule={sourceId:string;gifts:Record<number,string>;unique:Record<number,string>};
export function psychicAcquisitionSchedule(subclass:string):MindSchedule|undefined{
 const s=(data as Record<string,MindSchedule>)[subclass];
 return s&&{...s,gifts:withDniGrantSubstitutes(subclass,s.gifts)};
}
export function psychicPsiNames(subclass:string,level:number):string[]{
 const mind=psychicMind(subclass),schedule=psychicAcquisitionSchedule(subclass);
 if(!mind||!schedule)return [];
 return [...mind.psi,...[6,10].flatMap(l=>level>=l?[schedule.unique[l]]:[])];
}
/** Psi spells whose modifications have not been implemented never become
 * ordinary executable cantrips merely because they were acquired. */
export function resolvePsiAcquisition(name:string,level:number):SpellEntry|undefined{
 const hit=lookupCompendiumSpell(name);
 if(!hit?.sourceId||hit.r!==0&&!hit.t.includes('cantrip'))return;
 const spell=resolveSpellEntry(name,0,'occult',level);
 if(!spell.isCantrip||spell.ruleStatus==='custom'||normalizeRulesName(spell.name)!==normalizeRulesName(hit.n)||spell.sourceBook!==hit.src)return;
 return {...spell,publishedSpellSourceId:hit.sourceId,manualOnly:true};
}
export function psychicFocusCapacity(level:number):number{return level>=5?3:2;}
