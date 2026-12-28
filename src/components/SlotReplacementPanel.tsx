import {standbyReselection} from '../lib/rules/spellcasting/magusSpellcasting';
import {useState} from 'react';
import {supportMark} from '../lib/optionSupport';
import type {CharacterSheet,SpellcasterProfile} from '../types/pf2e';
import {slotReplacementRule,slotReplacements,type SlotReplacementSelection} from '../lib/rules/spellcasting/preparedSlotReplacement';
interface Props{
 pc:CharacterSheet;spellcasters:SpellcasterProfile[];allowed:boolean;
 onComplete:(selection:SlotReplacementSelection)=>void;
}
export function SlotReplacementPanel({pc,spellcasters,allowed,onComplete}:Props){
 const slots=slotReplacements({...pc,spellcasters});
 const [selected,setSelected]=useState('');
 const [newName,setNewName]=useState('');
 const key=(s:typeof slots[number])=>JSON.stringify([s.casterIndex,s.rank,s.slotIndex,s.oldName]);
 const slot=slots.find(s=>key(s)===selected);
 const rule=slotReplacementRule(pc);
 if(!rule)return null;
 return <details className="rounded border border-[#7C8CF0]/30 p-2 text-[11px]">
  <summary className="cursor-pointer text-[#9DB4FF]">{rule.title} (10 min)</summary>
  <p className="text-[#9CA3AF] mt-1">{rule.text} Confirm only after an uninterrupted ten-minute activity; you cannot Refocus during it.</p>
  {!slots.length?<p className="text-[#9CA3AF] mt-1">No eligible unspent preparation.</p>:<>
   <select value={slot?selected:''} onChange={e=>{setSelected(e.target.value);setNewName('');}} className="w-full mt-1 p-1 rounded bg-[#1A1F2B] border border-white/15">
    <option value="">Choose preparation</option>
    {slots.map(s=><option key={key(s)} value={key(s)}>R{s.rank} · {s.oldName} (slot {s.slotIndex+1})</option>)}
   </select>
   {slot&&<select value={newName} onChange={e=>setNewName(e.target.value)} className="w-full mt-1 p-1 rounded bg-[#1A1F2B] border border-white/15">
    <option value="">Choose replacement</option>{slot.choices.map(name=><option key={name} value={name}>{supportMark('spell',name)}{name}</option>)}
   </select>}
   <button type="button" disabled={!allowed||!slot||!slot.choices.includes(newName)} className="w-full mt-1 min-h-[32px] rounded bg-[#7C8CF0]/20 text-[#9DB4FF] disabled:opacity-40"
    onClick={()=>{if(!allowed||!slot||!slot.choices.includes(newName))return;onComplete({casterIndex:slot.casterIndex,rank:slot.rank,slotIndex:slot.slotIndex,oldName:slot.oldName,newName});setSelected('');setNewName('');}}>Complete substitution (10 min)</button>
  </>}
 </details>;
}


export function StandbySpellPanel({pc,spellcasters,allowed,onComplete}:Omit<Props,'onComplete'>&{onComplete:(oldName:string,newName:string)=>void}){
 const options=standbyReselection({...pc,spellcasters});
 const [newName,setNewName]=useState('');
 if(!options)return null;
 return <details className="rounded border border-[#7C8CF0]/30 p-2 text-[11px]">
  <summary className="cursor-pointer text-[#9DB4FF]">Standby Spell (1 hour)</summary>
  <p className="text-[#9CA3AF] mt-1">Current: {options.current||'None'}. Study your spellbook to change the chosen spell without changing your preparations.</p>
  <select value={options.choices.includes(newName)?newName:''} onChange={e=>setNewName(e.target.value)} className="w-full mt-1 p-1 rounded bg-[#1A1F2B] border border-white/15">
   <option value="">Choose another standby spell</option>{options.choices.map(name=><option key={name} value={name}>{supportMark('spell',name)}{name}</option>)}
  </select>
  <button type="button" disabled={!allowed||!options.choices.includes(newName)} className="w-full mt-1 min-h-[32px] rounded bg-[#7C8CF0]/20 text-[#9DB4FF] disabled:opacity-40"
   onClick={()=>{if(!allowed||!options.choices.includes(newName))return;onComplete(options.current,newName);setNewName('');}}>Complete study (60 min)</button>
 </details>;
}
