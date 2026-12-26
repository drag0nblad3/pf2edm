import {useMemo,useState,type Dispatch,type SetStateAction} from 'react';
import {supportMark} from '../lib/optionSupport';
import type {CharacterSheet} from '../types/pf2e';
import type {CharacterBuilderDraft} from '../lib/characterBuilderDraft';
import {buildCharacterSheetFromDraft} from '../lib/pf2eBuilderData';
import {createdThresholdOptions} from '../lib/campaigns/kineticistThresholdAdvancement';
import {addMissingGateImpulse,chooseGateImpulse,draftGateImpulses,gateImpulseOptions,kineticGateSummary,missingGateImpulses,thresholdParts} from '../lib/kineticGate';

/** The impulses a kineticist's gate gives, chosen beside the gate itself. */
export function KineticGateFields({draft,setDraft}:{draft:CharacterBuilderDraft;setDraft:Dispatch<SetStateAction<CharacterBuilderDraft>>}){
 const gates=draftGateImpulses(draft);
 if(!gates.length)return null;
 return <div className="sm:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-3 items-start" data-testid="kinetic-gate-impulses">
  {gates.map(({slot,impulse},i)=><label key={slot.label} className="block text-xs font-medium text-[#B4BAC6]">Gate impulse {i+1} ({slot.elements.join(', ')})
   <select value={impulse??''} disabled={i>0&&!impulse&&!gates[i-1].impulse&&slot.elements[0]===gates[i-1].slot.elements[0]}
    onChange={e=>{const pick=e.target.value;setDraft(prev=>({...prev,selectedFeats:chooseGateImpulse(prev,slot.label,pick)}));}}
    className="block w-full mt-1 px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] disabled:opacity-50">
    <option value="">Choose an impulse</option>
    {gateImpulseOptions(slot).map(n=><option key={n} value={n} disabled={n!==impulse&&draft.selectedFeats.includes(n)}>{supportMark('feat',n)}{n}</option>)}
   </select>
  </label>)}
  <p className="sm:col-span-2 text-xs text-[#9CA3AF]">{kineticGateSummary(draft.subclassName)}</p>
  {draft.level>=5&&<GateThresholdFields draft={draft} setDraft={setDraft}/>}
 </div>;
}

/** Gate's Threshold: a kineticist created at 5th level or higher picks what each level-up would have asked. */
function GateThresholdFields({draft,setDraft}:{draft:CharacterBuilderDraft;setDraft:Dispatch<SetStateAction<CharacterBuilderDraft>>}){
 const thresholds=useMemo(()=>createdThresholdOptions(draft.level,level=>buildCharacterSheetFromDraft({...draft,level})),[draft]);
 const [paths,setPaths]=useState<Record<number,string>>({});
 const field='block w-full mt-1 px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]';
 return <>{thresholds.map(({level,options})=>{
  const saved=draft.kineticistThresholds?.[level]??'',value=options.includes(saved)?saved:'';
  const rows=options.map(o=>({o,...thresholdParts(o)})),now=thresholdParts(value);
  const path=value?now.path:paths[level]??'',inPath=rows.filter(r=>r.path===path);
  const feats=[...new Map(inPath.map(r=>[r.feat,r])).values()],trains=inPath.filter(r=>r.feat===now.feat&&r.train);
  const pick=(next:string)=>setDraft(prev=>({...prev,kineticistThresholds:{...prev.kineticistThresholds,[level]:next}}));
  return <fieldset key={level} className="space-y-1 text-xs font-medium text-[#B4BAC6]" data-testid={'gate-threshold-'+level}>
   <label className="block">Gate&apos;s Threshold (level {level})
    <select className={field} value={path} onChange={e=>{const to=e.target.value;setPaths(p=>({...p,[level]:to}));pick('');}}>
     <option value="">Choose a path</option>
     {[...new Set(rows.map(r=>r.path))].map(p=><option key={p} value={p}>{p.startsWith('Fork: ')?'New element: '+p.slice(6):p.slice(8)+' junction'}</option>)}
    </select></label>
   {path&&<label className="block">Impulse
    <select className={field} value={now.feat} onChange={e=>pick(inPath.find(r=>r.feat===e.target.value)?.o??'')}>
     <option value="">Choose an impulse</option>
     {feats.map(r=><option key={r.feat} value={r.feat}>{supportMark('feat',r.name)}{r.name}</option>)}
    </select></label>}
   {trains.length>0&&<label className="block">Trained skill
    <select className={field+' capitalize'} value={value} onChange={e=>pick(e.target.value)}>
     {trains.map(r=><option key={r.o} value={r.o}>{r.train.replace('train ','')}</option>)}
    </select></label>}
  </fieldset>;
 })}</>;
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
