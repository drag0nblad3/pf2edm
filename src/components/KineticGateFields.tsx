import {useState,type Dispatch,type SetStateAction} from 'react';
import {supportMark} from '../lib/optionSupport';
import type {CharacterSheet} from '../types/pf2e';
import type {CharacterBuilderDraft} from '../lib/characterBuilderDraft';
import {addMissingGateImpulse,chooseGateImpulse,draftGateImpulses,gateImpulseOptions,kineticGateSummary,missingGateImpulses} from '../lib/kineticGate';

/** The impulses a kineticist's gate gives, chosen beside the gate itself. */
export function KineticGateFields({draft,setDraft}:{draft:CharacterBuilderDraft;setDraft:Dispatch<SetStateAction<CharacterBuilderDraft>>}){
 const gates=draftGateImpulses(draft);
 if(!gates.length)return null;
 return <div className="space-y-2" data-testid="kinetic-gate-impulses">
  {gates.map(({slot,impulse},i)=><label key={slot.label} className="block text-xs font-medium text-[#B4BAC6]">Gate impulse {i+1} ({slot.elements.join(', ')})
   <select value={impulse??''} disabled={i>0&&!impulse&&!gates[i-1].impulse&&slot.elements[0]===gates[i-1].slot.elements[0]}
    onChange={e=>{const pick=e.target.value;setDraft(prev=>({...prev,selectedFeats:chooseGateImpulse(prev,slot.label,pick)}));}}
    className="block w-full mt-1 px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] disabled:opacity-50">
    <option value="">Choose an impulse</option>
    {gateImpulseOptions(slot).map(n=><option key={n} value={n} disabled={n!==impulse&&draft.selectedFeats.includes(n)}>{supportMark('feat',n)}{n}</option>)}
   </select>
  </label>)}
  <p className="text-xs text-[#9CA3AF]">{kineticGateSummary(draft.subclassName)}</p>
 </div>;
}

/** For kineticists created before the builder asked for these impulses. */
export function RosterGateImpulsePanel({selected,onUpdateCharacter}:{selected:CharacterSheet;onUpdateCharacter:(c:CharacterSheet)=>void}){
 const [picks,setPicks]=useState<Record<string,string>>({});
 const missing=missingGateImpulses(selected);
 if(!missing.length)return null;
 return <section className="rounded-lg border border-[#D4A24C]/50 bg-[#D4A24C]/10 p-3 space-y-2" aria-label="Choose kinetic gate impulses">
  <h3 className="text-sm font-semibold text-[#E5B85C]">Choose your kinetic gate impulses</h3>
  <p className="text-xs text-[#D1D5DB]">{selected.subclass} gives {missing.length===1?'an impulse':'impulses'} this character never received. Each one is free and uses no class feat.</p>
  {missing.map(({slot,options})=>{
   const pick=picks[slot.label]??'';
   return <div key={slot.label} className="flex flex-wrap items-center gap-2 text-xs">
    <select aria-label={slot.label+' impulse'} value={pick} onChange={e=>setPicks(p=>({...p,[slot.label]:e.target.value}))} className="px-2 py-2 rounded bg-[#11141B] border border-white/15">
     <option value="">Choose a 1st-level {slot.elements.join(' or ').toLowerCase()} impulse</option>
     {options.map(n=><option key={n} value={n}>{supportMark('feat',n)}{n}</option>)}
    </select>
    <button type="button" disabled={!pick} className="px-3 py-2 rounded bg-[#D4A24C] text-[#11141B] disabled:opacity-50"
     onClick={()=>{const next=addMissingGateImpulse(selected,slot.label,pick);if(next){onUpdateCharacter(next);setPicks({});}}}>Add impulse</button>
   </div>;
  })}
 </section>;
}
