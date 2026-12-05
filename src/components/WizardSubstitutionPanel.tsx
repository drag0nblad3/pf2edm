import React,{useState} from 'react';
import type {CharacterSheet,SpellcasterProfile} from '../types/pf2e';
import {wizardSubstitutionSlots,type WizardSubstitutionSelection} from '../lib/rules/spellcasting/wizardSubstitution';
interface Props{
 pc:CharacterSheet;spellcasters:SpellcasterProfile[];allowed:boolean;
 onComplete:(selection:WizardSubstitutionSelection)=>void;
}
export function WizardSubstitutionPanel({pc,spellcasters,allowed,onComplete}:Props){
 const slots=wizardSubstitutionSlots({...pc,spellcasters});
 const [selected,setSelected]=useState('');
 const [newName,setNewName]=useState('');
 const key=(s:typeof slots[number])=>JSON.stringify([s.casterIndex,s.rank,s.slotIndex,s.oldName]);
 const slot=slots.find(s=>key(s)===selected);
 if(pc.className!=='Wizard'||pc.wizardThesis!=='Spell Substitution')return null;
 return <details className="rounded border border-[#7C8CF0]/30 p-2 text-[11px]">
  <summary className="cursor-pointer text-[#9DB4FF]">Spell Substitution (10 min)</summary>
  <p className="text-[#9CA3AF] mt-1">Replace one uncast prepared spell. Confirm only after an uninterrupted ten-minute activity; the wizard cannot Refocus during it.</p>
  {!slots.length?<p className="text-[#9CA3AF] mt-1">No eligible unspent preparation.</p>:<>
   <select value={slot?selected:''} onChange={e=>{setSelected(e.target.value);setNewName('');}} className="w-full mt-1 p-1 rounded bg-[#1A1F2B] border border-white/15">
    <option value="">Choose preparation</option>
    {slots.map(s=><option key={key(s)} value={key(s)}>R{s.rank} · {s.oldName} (slot {s.slotIndex+1})</option>)}
   </select>
   {slot&&<select value={newName} onChange={e=>setNewName(e.target.value)} className="w-full mt-1 p-1 rounded bg-[#1A1F2B] border border-white/15">
    <option value="">Choose replacement</option>{slot.choices.map(name=><option key={name}>{name}</option>)}
   </select>}
   <button type="button" disabled={!allowed||!slot||!slot.choices.includes(newName)} className="w-full mt-1 min-h-[32px] rounded bg-[#7C8CF0]/20 text-[#9DB4FF] disabled:opacity-40"
    onClick={()=>{if(!allowed||!slot||!slot.choices.includes(newName))return;onComplete({casterIndex:slot.casterIndex,rank:slot.rank,slotIndex:slot.slotIndex,oldName:slot.oldName,newName});setSelected('');setNewName('');}}>Complete substitution (10 min)</button>
  </>}
 </details>;
}
