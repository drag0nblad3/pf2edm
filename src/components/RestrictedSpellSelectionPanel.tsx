import {useId,useMemo} from 'react';
import {FilterPicker} from './FilterPicker';
import {DEITY_FILTERS,deityFacts} from '../lib/builderPickerOptions';
import type {CharacterBuilderDraft} from '../lib/pf2eBuilderData';
import {restrictedSpellSelectionOptions,restrictedSpellSelectionScope,resolveRestrictedSpellSelection,
 type RestrictedSpellSelectionToken} from '../lib/rules/integration/restrictedSpellSelection';

interface Props {
 draft:Pick<CharacterBuilderDraft,'className'|'subclassName'|'level'>;
 value?:RestrictedSpellSelectionToken;
 onChange:(value:RestrictedSpellSelectionToken|undefined)=>void;
 disabled?:boolean;
}
/** Controlled component. The host owns atomic creation. Never auto-selects or grants. */
export function RestrictedSpellSelectionPanel({draft,value,onChange,disabled=false}:Props){
 const {className,subclassName,level}=draft;
 const id=useId(),options=useMemo(()=>restrictedSpellSelectionOptions({className,subclassName,level}),[className,subclassName,level]);
 const deities=useMemo(()=>options.flatMap(o=>o.selection.kind==='font'?[{value:o.key,label:o.label,...deityFacts(o.selection.deityId,o.selection.choice)}]:[]),[options]);
 if(!options.length)return null;
 const scope=restrictedSpellSelectionScope(draft);
 const selected=resolveRestrictedSpellSelection(draft,value)?value?.key??'':'';
 const current=options.find(o=>o.key===selected);
 return <fieldset disabled={disabled} className="rounded-lg border border-[#D4A24C]/30 bg-[#111827] p-3 space-y-2">
  <legend className="px-1 text-sm font-semibold text-[#F3F4F6]">{draft.className==='Wizard'?'Arcane school':'Deity'}</legend>
  {draft.className==='Cleric'?<FilterPicker label="Choose deity and Divine Font" placeholder="Choose a deity (required)" value={selected} disabled={disabled}
   filters={DEITY_FILTERS} options={deities} onChange={key=>onChange({scope,key})}/>:<>
  <label htmlFor={id} className="block text-xs text-[#D1D5DB]">Choose arcane school curriculum</label>
  <select id={id} aria-describedby={id+'-help'} value={selected}
   onChange={e=>{const key=e.target.value;onChange(options.some(o=>o.key===key)?{scope,key}:undefined);}}
   className="w-full rounded-md border border-white/15 bg-[#1A1F2B] p-2 text-sm text-[#F3F4F6]">
   <option value="">None (no curriculum spells)</option>
   {options.map(o=><option key={o.key} value={o.key}>{o.label}</option>)}
  </select></>}
  {current&&<p className="text-xs text-[#D1D5DB]">{current.detail}</p>}
  <p id={id+'-help'} className="text-xs text-[#9CA3AF]">If you change class, subclass or level, choose again.</p>
 </fieldset>;
}
