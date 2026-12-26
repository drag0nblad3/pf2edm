import type {CharacterSheet,DailyResources} from '../types/pf2e';
import {supportMark} from '../lib/optionSupport';
import {makeshiftStaffOptions,type MakeshiftSpells} from '../lib/rules/spellcasting/makeshiftStaff';

/** Staff Nexus: which two spellbook spells the makeshift staff holds. */
export function MakeshiftStaffFields({pc,value,onChange}:{pc:CharacterSheet;value:Partial<MakeshiftSpells>|DailyResources['makeshiftStaff'];onChange:(value:Partial<MakeshiftSpells>)=>void}){
 const options=makeshiftStaffOptions(pc);
 const field=(key:keyof MakeshiftSpells,label:string,names:string[])=><label className="block text-xs text-[#B4BAC6]">{label}
  <select value={names.includes(value?.[key]??'')?value?.[key]:''} onChange={e=>onChange({...value,[key]:e.target.value||undefined})}
   className="block w-full mt-1 px-3 py-2 min-h-[44px] rounded bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]">
   <option value="">Choose from your spellbook</option>
   {names.map(n=><option key={n} value={n}>{supportMark('spell',n)}{n}</option>)}
  </select>
 </label>;
 return <div className="space-y-2 rounded border border-[#D4A24C]/25 p-2" data-testid="makeshift-staff">
  <p className="text-xs font-semibold text-[#E5B85C]">Makeshift staff</p>
  {field('cantrip','Cantrip',options.cantrips)}
  {field('spell','1st-rank spell',options.spells)}
 </div>;
}
