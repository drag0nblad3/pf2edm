import {animistApparitions,apparitionCount} from '../lib/animistApparitions';
import {supportMark} from '../lib/optionSupport';
import type {CharacterBuilderDraft} from '../lib/characterBuilderDraft';
import {taggedConstructionOptions} from '../lib/taggedClassChoices';
import {investigatorMethodologySkill} from '../lib/characterBuilderChoices';
import {palatineCantripOptions,PALATINE_TRADITIONS} from '../lib/palatineDetective';
import {isPalatineDetective} from '../lib/palatineDetectiveSource';
import type {Dispatch,SetStateAction} from 'react';

const METHODOLOGY_SKILLS:Readonly<Record<string,readonly NonNullable<CharacterBuilderDraft['investigatorMethodologySkill']>[]>>={Empiricism:['arcana','crafting','occultism','society'],'Palatine Detective':['occultism','religion']};

export function TaggedClassChoiceFields({draft,setDraft}:{draft:CharacterBuilderDraft;setDraft:Dispatch<SetStateAction<CharacterBuilderDraft>>}){
 return <>{draft.className==='Animist'&&Array.from({length:apparitionCount(draft.level)},(_,i)=><label key={'apparition'+i} className="block text-xs text-[#B4BAC6]">{i===0?'Primary apparition':'Attuned apparition '+(i+1)}<select className="block w-full mt-1 px-3 py-2 rounded bg-[#11141B] text-sm" value={draft.animistApparitions?.[i]??''} onChange={e=>setDraft(prev=>{const ids=[...(prev.animistApparitions??[])];ids[i]=e.target.value;return {...prev,animistApparitions:ids}})}><option value="">Choose apparition</option>{animistApparitions.map(a=><option key={a.id} value={a.id} disabled={draft.animistApparitions?.some((id,j)=>id===a.id&&j!==i)}>{supportMark('feature',a.name)}{a.name}</option>)}</select></label>)}{taggedConstructionOptions(draft.className,draft.level,draft.taggedClassChoices).map(choice=>{
                  const selected=draft.taggedClassChoices?.find(c=>c.sourceId===choice.sourceId&&c.flag===choice.flag)?.value??'';
                  const used=new Set((draft.taggedClassChoices??[]).filter(c=>c.sourceId!==choice.sourceId||c.flag!==choice.flag).map(c=>c.value));
                  return <label key={choice.sourceId+choice.flag} className="block text-xs text-[#B4BAC6]">{choice.label}<select value={selected} onChange={e=>setDraft(prev=>{const selected=[...(prev.taggedClassChoices??[]).filter(c=>(c.sourceId!==choice.sourceId||c.flag!==choice.flag)&&!(choice.flag==='innovation'&&['breakthroughModification','revolutionaryModification'].includes(c.flag))&&!(choice.flag==='breakthroughModification'&&c.flag==='revolutionaryModification')),...(e.target.value?[{sourceId:choice.sourceId,flag:choice.flag,value:e.target.value}]:[])];return {...prev,taggedClassChoices:selected};})} className="block w-full mt-1 px-3 py-2 rounded bg-[#11141B] text-sm"><option value="">Choose option</option>{choice.options.map(value=><option key={value} value={value} disabled={value!==selected&&used.has(value)}>{supportMark('feature',value)}{value}</option>)}</select></label>;
                })}
  {draft.className==='Investigator'&&METHODOLOGY_SKILLS[draft.subclassName]&&<div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">{draft.subclassName} trained skill</label>
                  <select value={investigatorMethodologySkill(draft.className,draft.subclassName,draft.investigatorMethodologySkill)} onChange={e=>setDraft(prev=>({...prev,investigatorMethodologySkill:e.target.value as CharacterBuilderDraft['investigatorMethodologySkill']}))} className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm">
                    {METHODOLOGY_SKILLS[draft.subclassName].map(skill=><option key={skill} value={skill}>{skill}</option>)}
                  </select>
                </div>}
  {isPalatineDetective(draft.className,draft.subclassName)&&<div className="col-span-full grid gap-3 sm:grid-cols-2">
   <p className="col-span-full text-xs text-[#B4BAC6]">A class archetype in place of a methodology. Uncommon: your character belongs to the Esoteric Order of the Palatine Eye, so confirm it with your GM. Palatine Detective Dedication is your 2nd-level class feat.</p>
   {PALATINE_TRADITIONS.map(tradition=><label key={tradition} className="block text-xs text-[#B4BAC6]">{tradition==='divine'?'Divine cantrip':'Occult cantrip'}
    <select className="block w-full mt-1 px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm" value={draft.palatineCantrips?.[tradition]??''} onChange={e=>{const cantrip=e.target.value||undefined;setDraft(prev=>({...prev,palatineCantrips:{...prev.palatineCantrips,[tradition]:cantrip}}));}}>
     <option value="">Choose cantrip</option>{palatineCantripOptions(tradition).map(s=><option key={s.n} value={s.n}>{supportMark('spell',s.n)}{s.n}</option>)}
    </select></label>)}
  </div>}
 </>;
}
