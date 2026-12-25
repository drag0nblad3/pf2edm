import {useMemo,useState} from 'react';
import {supportMark} from '../lib/optionSupport';
import {SupportDot} from './SupportMark';
import type {CharacterSheet} from '../types/pf2e';
import {formulaBookCapacity,formulaBookUsed,formulaChoices,formulaGrantPools,grantedFormulaOptions,runicCrafterAutomaticFormulas} from '../lib/campaigns/formulas';
import {lookupEquipment} from '../lib/equipmentCompendium';

/** Buy a common formula and copy it into the selected character's formula book. */
export function FormulaBookPanel({pc,partyLevel,treasuryGp,onLearn}:{pc?:CharacterSheet;partyLevel:number;treasuryGp:number;onLearn:(pcId:string,sourceId:string,grantKey?:string)=>string|undefined}){
 const [query,setQuery]=useState(''),[notice,setNotice]=useState<string>();
 const offers=useMemo(()=>pc?formulaChoices(pc,partyLevel):[],[pc,partyLevel]);
 const pools=useMemo(()=>pc?formulaGrantPools(pc).filter(p=>p.chosen.length<p.count).map(p=>({...p,options:grantedFormulaOptions(pc,p)})):[],[pc]);
 if(!pc)return null;
 const words=query.trim().toLowerCase(),visible=offers.filter(o=>!words||o.name.toLowerCase().includes(words)).slice(0,40);
 const known=pc.knownFormulas??[],granted=[...new Set([...Object.values(pc.grantedFormulas??{}).flat(),...runicCrafterAutomaticFormulas(pc)])],capacity=formulaBookCapacity(pc),used=formulaBookUsed(pc);
 const field='min-w-0 w-full min-h-[36px] rounded-md bg-[#11141B] border border-white/15 px-2 text-xs text-[#F3F4F6]';
 return <div className="space-y-2 rounded-lg bg-[#11141B] border border-white/10 p-3 text-xs">
  <h4 className="font-semibold text-[#F3F4F6]">Formulas · {pc.name}</h4>
  <p className="text-[#9CA3AF]">Known: {[...(pc.formulaBook??[]),...[...granted,...known].map(id=>lookupEquipment(id)?.n??id)].join(', ')||'none'}. Formula book space: {used}/{capacity}{capacity?'':' (a blank formula book is needed for non-memorized purchases)'}. A known formula cuts Craft setup from 2 days to 1. A carried Basic Crafter's Book covers level-0 Player Core gear.</p>
  {pools.map(p=><label key={p.key} className="block text-[#D1D5DB]">{p.source}: choose {p.count-p.chosen.length} more formula(s)
   <select className={field} value="" onChange={e=>{if(!e.target.value)return;const error=onLearn(pc.id,e.target.value,p.key);setNotice(error??'Added a formula from '+p.source+'.');}}>
    <option value="">Choose a formula</option>{p.options.map(i=><option key={i.id} value={i.id}>{supportMark('item',i.n)}{i.n} (level {i.l})</option>)}</select></label>)}
  <input aria-label="Search formulas" placeholder="Search formulas…" className={field} value={query} onChange={e=>setQuery(e.target.value)}/>
  {notice&&<p className="text-[#E5B85C]">{notice}</p>}
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[240px] overflow-y-auto pr-1">
   {visible.map(o=><button key={o.sourceId} type="button" disabled={(!o.memorized&&used>=capacity)||treasuryGp*100<o.priceCopper}
    onClick={()=>{const error=onLearn(pc.id,o.sourceId);setNotice(error??(o.memorized?'Memorized the ':'Copied the ')+o.name+' formula.');}}
    className="text-left px-2 py-1.5 rounded border border-white/10 hover:bg-[#D4A24C]/20 disabled:opacity-40">
    <SupportDot kind="item" name={o.name}/> <span className="text-[#F3F4F6]">{o.name}</span> <span className="text-[#9CA3AF]">· level {o.level} · {o.priceCopper/100} gp{o.memorized?' · memorize':''}</span></button>)}
  </div>
 </div>;
}
