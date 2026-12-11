import type {CharacterSheet,DailyResources} from '../types/pf2e';
import {projectCompanionVitality,type CompanionVitalityEntry} from '../lib/campaigns/companionVitality';
import {familiarFocusAvailable} from '../lib/dailyResources';

export function FamiliarFocusControl({pc,hp,daily,day,focus,onUse}:{pc:CharacterSheet;hp?:Record<string,CompanionVitalityEntry>;daily?:DailyResources;day:number;focus:number;onUse:()=>void}){
 if(!familiarFocusAvailable(projectCompanionVitality(pc,hp),daily,day)||focus>=pc.focusPointsMax)return null;
 return <button type="button" onClick={onUse} className="w-full py-1.5 min-h-[34px] rounded bg-[#7C8CF0]/15 text-[#9DB4FF] font-medium cursor-pointer" title="Once per day, the familiar uses 2 actions to restore 1 Focus Point">Familiar Focus (+1 Focus Point)</button>;
}
