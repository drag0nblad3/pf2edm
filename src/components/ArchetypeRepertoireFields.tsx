import {supportMark} from '../lib/optionSupport';
import type {CharacterSheet} from '../types/pf2e';
import type {DedicationChoices} from '../lib/archetypeDedications';
import {createdArchetypeRepertoires,createdSpellOptions} from '../lib/rules/spellcasting/createdArchetypeSpells';

const select='w-full px-2.5 py-2 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]';
/** The ranked spells each casting archetype starts with, one list per spell. */
export function ArchetypeRepertoireFields({pc,choices,onChange}:{pc:CharacterSheet;choices:DedicationChoices;onChange:(next:DedicationChoices)=>void}){
 const all=createdArchetypeRepertoires(pc);
 if(!all.length)return null;
 return <>{all.map(({dedication,caster,ranks,signatures,signatureLimit})=>{
  const update=(patch:DedicationChoices[string])=>onChange({...choices,[dedication]:{...choices[dedication],...patch}});
  return <section key={dedication} className="rounded-md border border-white/10 bg-white/5 p-2.5 space-y-2" aria-label={dedication+' spells'}>
   <p className="text-xs font-medium text-[#F3F4F6]">{dedication} · {caster.castingType==='spontaneous'?'spell repertoire':'spells known'}</p>
   <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
    {ranks.flatMap(({rank,spells})=>{const options=createdSpellOptions(pc,caster,rank);return spells.map((name,i)=><label key={rank+':'+i}>
     <span className="block text-[11px] text-[#9CA3AF] mb-0.5">Rank {rank}{spells.length>1?' · spell '+(i+1):''}</span>
     <select className={select} value={name} onChange={e=>{
       const next=[...spells];next[i]=e.target.value;
       update({spells:{...choices[dedication]?.spells,[rank]:next},signatures:signatures.filter(n=>n!==name)});
      }}>
      {[name,...options.filter(n=>!spells.includes(n))].map(n=><option key={n} value={n}>{supportMark('spell',n)}{n}</option>)}
     </select>
    </label>);})}
    {signatures.slice(0,signatureLimit).map((name,i)=><label key={'signature'+i}>
     <span className="block text-[11px] text-[#9CA3AF] mb-0.5">Signature spell{signatureLimit>1?' '+(i+1):''}</span>
     <select className={select} value={name} onChange={e=>{const next=[...signatures];next[i]=e.target.value;update({signatures:next});}}>
      {ranks.flatMap(r=>r.spells).filter(n=>n===name||!signatures.includes(n)).map(n=><option key={n} value={n}>{n}</option>)}
     </select>
    </label>)}
   </div>
  </section>;
 })}</>;
}
