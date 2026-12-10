import type {CharacterBuilderDraft} from '../lib/characterBuilderDraft';
import {taggedConstructionOptions} from '../lib/taggedClassChoices';
import type {Dispatch,SetStateAction} from 'react';

export function TaggedClassChoiceFields({draft,setDraft}:{draft:CharacterBuilderDraft;setDraft:Dispatch<SetStateAction<CharacterBuilderDraft>>}){
 return <>{taggedConstructionOptions(draft.className,draft.level).map(choice=>{
                  const selected=draft.taggedClassChoices?.find(c=>c.sourceId===choice.sourceId&&c.flag===choice.flag)?.value??'';
                  const used=new Set((draft.taggedClassChoices??[]).filter(c=>c.sourceId!==choice.sourceId||c.flag!==choice.flag).map(c=>c.value));
                  return <label key={choice.sourceId+choice.flag} className="block text-xs text-[#B4BAC6]">{choice.label}<select value={selected} onChange={e=>setDraft(prev=>({...prev,taggedClassChoices:[...(prev.taggedClassChoices??[]).filter(c=>c.sourceId!==choice.sourceId||c.flag!==choice.flag),...(e.target.value?[{sourceId:choice.sourceId,flag:choice.flag,value:e.target.value}]:[])]}))} className="block w-full mt-1 px-3 py-2 rounded bg-[#11141B] text-sm"><option value="">Choose option</option>{choice.options.map(value=><option key={value} value={value} disabled={value!==selected&&used.has(value)}>{value}</option>)}</select></label>;
                })}</>;
}
