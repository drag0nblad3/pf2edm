import { useState } from 'react';
import { ALL_SKILLS } from '../lib/pf2eRules';
import { BUILDER_ANCESTRIES } from '../lib/pf2eBuilderData';
import { canonicalFeatName } from '../lib/rulesFilter';
import { cannyStatistics } from '../lib/generalProficiencyFeats';
import { CRAFT_SPECIALTIES, RECALL_KNOWLEDGE_SKILLS, TERRAIN_SPECIALTIES, TERRAIN_STALKER_TYPES } from '../lib/rules/exploration/skillTrainingFeats';
import type { CharacterBuilderViewContext } from './CharacterBuilder';

type Option=readonly [value:string,label:string];
const titled=(values:readonly string[]):Option[]=>values.map(v=>[v,v[0].toUpperCase()+v.slice(1)]);
/** Feats that are one feat per option: the option is part of what is taken, so it is asked for first. */
const OPTION_FEATS:Record<string,{name:string;ask:string;options?:(context:CharacterBuilderViewContext)=>Option[]}>={
  'assurance':{name:'Assurance',ask:'Choose a trained skill',options:({builderCtx,selectedBackground})=>[
    ...ALL_SKILLS.filter(s=>(builderCtx.skills[s.key]??0)>=2).map((s):Option=>[s.label,s.label]),...(selectedBackground.loreName?[[selectedBackground.loreName,selectedBackground.loreName] as Option]:[])]},
  'additional lore':{name:'Additional Lore',ask:'Name the Lore, such as Sailing'},
  'skill training':{name:'Skill Training',ask:'Choose an untrained skill',options:({builderCtx})=>ALL_SKILLS.filter(s=>(builderCtx.skills[s.key]??0)===0).map((s):Option=>[s.label,s.label])},
  'specialty crafting':{name:'Specialty Crafting',ask:'Choose a specialty',options:()=>titled(CRAFT_SPECIALTIES)},
  'terrain stalker':{name:'Terrain Stalker',ask:'Choose difficult terrain',options:()=>titled(TERRAIN_STALKER_TYPES)},
  'terrain expertise':{name:'Terrain Expertise',ask:'Choose a terrain',options:()=>titled(TERRAIN_SPECIALTIES)},
  'automatic knowledge':{name:'Automatic Knowledge',ask:'Choose a skill',options:({builderCtx})=>ALL_SKILLS.filter(s=>RECALL_KNOWLEDGE_SKILLS.includes(s.key)&&(builderCtx.skills[s.key]??0)>=4).map((s):Option=>[s.label,s.label])},
  'canny acumen':{name:'Canny Acumen',ask:'Choose a saving throw or Perception',options:()=>titled(cannyStatistics)},
  'adopted ancestry':{name:'Adopted Ancestry',ask:'Choose the ancestry',options:({draft})=>BUILDER_ANCESTRIES.filter(a=>a.name!==draft.ancestryName&&(!a.rarity||a.rarity==='common')).map((a):Option=>[a.name,a.name])},
};
/** The option feat this bare name stands for, or undefined when the name needs no option or already has one. */
export function optionFeat(name:string):string|undefined{
  const key=canonicalFeatName(name);
  return Object.hasOwn(OPTION_FEATS,key)&&name.trim().toLowerCase()===key?key:undefined;
}

export function FeatOptionField({context}: {context:CharacterBuilderViewContext}) {
  const { featPrompt, setFeatPrompt, pickFeat } = context;
  const [text,setText]=useState('');
  const feat=featPrompt?OPTION_FEATS[featPrompt]:undefined;
  if(!feat)return null;
  const options=feat.options?.(context);
  const take=(option:string)=>{if(pickFeat(`${feat.name} (${option})`)){setFeatPrompt(undefined);setText('');}};
  const field='w-full px-3 py-2 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]';
  return (
    <div className="rounded-md border border-[#D4A24C] bg-[#D4A24C]/10 p-3 space-y-2" data-testid="feat-option">
      <label className="block text-sm text-[#F3F4F6]">{feat.name}: {feat.ask}
        {options?<select autoFocus value="" onChange={e=>e.target.value&&take(e.target.value)} className={field+' mt-1'}>
          <option value="">Choose</option>{options.map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </select>:<input autoFocus value={text} maxLength={60} onChange={e=>setText(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&text.trim())take(text.trim());}} className={field+' mt-1'}/>}
      </label>
      {options?.length===0&&<p className="text-xs text-[#B4BAC6]">Your skills do not open any option yet.</p>}
      <div className="flex gap-2">
        {!options&&<button type="button" disabled={!text.trim()} onClick={()=>take(text.trim())} className="px-3 py-2 min-h-[44px] rounded-md bg-[#D4A24C] text-[#11141B] text-sm font-semibold disabled:opacity-40">Add {feat.name}</button>}
        <button type="button" onClick={()=>{setFeatPrompt(undefined);setText('');}} className="px-3 py-2 min-h-[44px] rounded-md bg-white/10 text-sm text-[#F3F4F6]">Cancel</button>
      </div>
    </div>
  );
}
