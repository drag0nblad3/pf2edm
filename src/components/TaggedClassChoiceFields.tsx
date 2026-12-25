import {animistApparitions,apparitionCount} from '../lib/animistApparitions';
import {supportMark} from '../lib/optionSupport';
import type {CharacterBuilderDraft} from '../lib/characterBuilderDraft';
import {taggedConstructionOptions} from '../lib/taggedClassChoices';
import type {Dispatch,SetStateAction} from 'react';

export function TaggedClassChoiceFields({draft,setDraft}:{draft:CharacterBuilderDraft;setDraft:Dispatch<SetStateAction<CharacterBuilderDraft>>}){
 return <>{draft.className==='Animist'&&Array.from({length:apparitionCount(draft.level)},(_,i)=><label key={'apparition'+i} className="block text-xs text-[#B4BAC6]">{i===0?'Primary apparition':'Attuned apparition '+(i+1)}<select className="block w-full mt-1 px-3 py-2 rounded bg-[#11141B] text-sm" value={draft.animistApparitions?.[i]??''} onChange={e=>setDraft(prev=>{const ids=[...(prev.animistApparitions??[])];ids[i]=e.target.value;return {...prev,animistApparitions:ids}})}><option value="">Choose apparition</option>{animistApparitions.map(a=><option key={a.id} value={a.id} disabled={draft.animistApparitions?.some((id,j)=>id===a.id&&j!==i)}>{supportMark('feature',a.name)}{a.name}</option>)}</select></label>)}{taggedConstructionOptions(draft.className,draft.level,draft.taggedClassChoices).map(choice=>{
                  const selected=draft.taggedClassChoices?.find(c=>c.sourceId===choice.sourceId&&c.flag===choice.flag)?.value??'';
                  const used=new Set((draft.taggedClassChoices??[]).filter(c=>c.sourceId!==choice.sourceId||c.flag!==choice.flag).map(c=>c.value));
                  return <label key={choice.sourceId+choice.flag} className="block text-xs text-[#B4BAC6]">{choice.label}<select value={selected} onChange={e=>setDraft(prev=>{const selected=[...(prev.taggedClassChoices??[]).filter(c=>(c.sourceId!==choice.sourceId||c.flag!==choice.flag)&&!(choice.flag==='innovation'&&['breakthroughModification','revolutionaryModification'].includes(c.flag))&&!(choice.flag==='breakthroughModification'&&c.flag==='revolutionaryModification')),...(e.target.value?[{sourceId:choice.sourceId,flag:choice.flag,value:e.target.value}]:[])];return {...prev,taggedClassChoices:selected};})} className="block w-full mt-1 px-3 py-2 rounded bg-[#11141B] text-sm"><option value="">Choose option</option>{choice.options.map(value=><option key={value} value={value} disabled={value!==selected&&used.has(value)}>{supportMark('feature',value)}{value}</option>)}</select></label>;
                })}
  {draft.className==='Investigator'&&draft.subclassName==='Empiricism'&&<div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Empiricism trained skill</label>
                  <select value={draft.investigatorMethodologySkill??'arcana'} onChange={e=>setDraft(prev=>({...prev,investigatorMethodologySkill:e.target.value as CharacterBuilderDraft['investigatorMethodologySkill']}))} className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm">
                    {(['arcana','crafting','occultism','society'] as const).map(skill=><option key={skill} value={skill}>{skill}</option>)}
                  </select>
                </div>}
 </>;
}
