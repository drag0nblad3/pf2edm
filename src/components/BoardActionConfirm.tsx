import {useState} from 'react';
import type {BoardActionDraft} from '../lib/rules/integration/boardActionPlanning';
import type {MovementChoices} from '../lib/rules/integration/primitiveMovementChoices';
/** Common confirmation presentation; the existing validators and commit handlers stay authoritative. */
export function BoardActionConfirm({draft,onConfirm,verb}:{draft:BoardActionDraft;onConfirm:()=>void;verb:string}){
 const warnings=[...new Set(draft.warnings??[])];
 return <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px]">
   <span className="font-mono text-[#D1D5DB]" aria-label={draft.actionCost+' actions'}>{'◆'.repeat(draft.actionCost)} {draft.resource&&' · '+draft.resource}</span>
   {draft.issue&&<span role="status" className="text-[#FCA5A5]">{draft.issue}</span>}
   {warnings.length===1?<span role="status" className="text-[#FDE68A]">{warnings[0]}</span>:warnings.length>1?<details className="text-[#FDE68A] max-w-full"><summary className="cursor-pointer">{warnings.length} route / action notices</summary><div className="max-h-24 overflow-auto py-1 space-y-1">{warnings.map(w=><div key={w}>{w}</div>)}</div></details>:null}
   <button type="button" disabled={!draft.ready} onClick={onConfirm} className="min-h-[40px] rounded-md px-2.5 py-1 font-bold bg-[#F5C563] text-[#11141B] disabled:bg-white/10 disabled:text-white/40"><span className="sm:hidden">{verb.startsWith("Confirm")?"Confirm":verb}</span><span className="hidden sm:inline">{verb}</span></button>
 </div>;
}

/** The cast chooses legal displacement distances independently for each hit
 * outcome; misses have no movement branch. Zero means decline movement. */
export function PrimitiveMovementCastConfirm({draft,max,onConfirm}:{draft:BoardActionDraft;max:MovementChoices;onConfirm:(choices:MovementChoices)=>void}){
 const [choices,setChoices]=useState<MovementChoices>(max);
 return <div className="space-y-1">
  <div className="flex flex-wrap gap-2 text-[11px]">
   {(['success','criticalSuccess'] as const).map(degree=><label key={degree} className="flex items-center gap-1 text-[#D1D5DB]">{degree==='success'?'Hit move':'Critical move'}
    <select aria-label={degree==='success'?'Hit forced movement distance':'Critical hit forced movement distance'} className="bg-[#11141B] border border-white/20 rounded p-1" value={choices[degree]} onChange={e=>setChoices(previous=>({...previous,[degree]:Number(e.target.value)}))}>
     {Array.from({length:max[degree]/5+1},(_,i)=>i*5).map(feet=><option key={feet} value={feet}>{feet} ft</option>)}
    </select>
   </label>)}
  </div>
  <BoardActionConfirm draft={draft} onConfirm={()=>onConfirm(choices)} verb="Confirm cast"/>
 </div>;
}
