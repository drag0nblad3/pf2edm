import React,{useId} from 'react';
import type {CharacterBuilderDraft} from '../lib/pf2eBuilderData';
import {restrictedSpellSelectionOptions,restrictedSpellSelectionScope,resolveRestrictedSpellSelection,
 type RestrictedSpellSelectionToken} from '../lib/rules/integration/restrictedSpellSelection';

interface Props {
 draft:Pick<CharacterBuilderDraft,'className'|'subclassName'|'level'>;
 value?:RestrictedSpellSelectionToken;
 onChange:(value:RestrictedSpellSelectionToken|undefined)=>void;
 disabled?:boolean;
}
/** Controlled candidate component. The host owns explicit confirmation,
 * independent approval, and atomic creation. Never auto-selects or grants. */
export function RestrictedSpellSelectionPanel({draft,value,onChange,disabled=false}:Props){
 const id=useId(),options=restrictedSpellSelectionOptions(draft);
 if(!options.length)return null;
 const scope=restrictedSpellSelectionScope(draft);
 const selected=resolveRestrictedSpellSelection(draft,value)?value?.key??'':'';
 const current=options.find(o=>o.key===selected);
 return <fieldset disabled={disabled} className="rounded-lg border border-[#D4A24C]/30 bg-[#111827] p-3 space-y-2">
  <legend className="px-1 text-sm font-semibold text-[#F3F4F6]">Restricted spell resources</legend>
  <label htmlFor={id} className="block text-xs text-[#D1D5DB]">{draft.className==='Wizard'?'Confirm reviewed curriculum':'Choose deity and Divine Font'}</label>
  <select id={id} aria-describedby={id+'-help'} value={selected}
   onChange={e=>{const key=e.target.value;onChange(options.some(o=>o.key===key)?{scope,key}:undefined);}}
   className="w-full rounded-md border border-white/15 bg-[#1A1F2B] p-2 text-sm text-[#F3F4F6]">
   <option value="">No reviewed selection</option>
   {options.map(o=><option key={o.key} value={o.key}>{o.label}</option>)}
  </select>
  {current&&<p className="text-xs text-[#D1D5DB]">{current.detail}</p>}
  <p id={id+'-help'} className="text-xs text-[#9CA3AF]">Optional candidate selection. Requires independent acquisition and access approval before creation; selecting an entry does not activate it. Changes to class, subclass or level require confirmation again.</p>
 </fieldset>;
}
