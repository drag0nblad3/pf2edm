import React,{useState,useMemo} from 'react';
import {searchEquipment,equipmentPrice} from '../lib/equipmentCompendium';
export function EquipmentCompendiumPanel(){
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[type,setType]=useState(''),[max,setMax]=useState(''),[common,setCommon]=useState(false),[limit,setLimit]=useState(30),[expanded,setExpanded]=useState<string|null>(null);
 const all=useMemo(()=>searchEquipment(),[]);
 const types=useMemo(()=>[...new Set(all.map(e=>e.type))].sort(),[all]);
 const results=useMemo(()=>open?searchEquipment({query,type,maxLevel:max===''?undefined:Number(max),commonOnly:common}):[],[open,query,type,max,common]);
 return <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3 space-y-2">
 <button type="button" className="w-full text-left text-sm font-semibold text-[#E5B85C] py-2" aria-expanded={open} onClick={()=>setOpen(!open)}>Published Equipment · {all.length} items {open?'−':'+'}</button>
 {open&&<div className="space-y-2 text-xs text-[#B4BAC6]">
 <p>Published item reference, including magic gear and consumables. Not every effect is automated. Browsing does not award items or spend gold.</p>
 <input type="search" className="w-full p-2 rounded bg-[#11141B] border border-white/15 text-white" placeholder="Search names, traits, categories or source…" value={query} onChange={e=>{setQuery(e.target.value);setLimit(30);}}/>
 <div className="flex flex-wrap gap-2">
 <select className="p-2 rounded bg-[#11141B] border border-white/15" value={type} onChange={e=>{setType(e.target.value);setLimit(30);}}><option value="">All item types</option>{types.map(t=><option key={t} value={t}>{t}</option>)}</select>
 <label className="flex items-center gap-1">Max level <input className="w-14 p-2 rounded bg-[#11141B] border border-white/15" type="number" min="0" max="30" value={max} onChange={e=>{setMax(e.target.value);setLimit(30);}}/></label>
 <label className="flex items-center gap-1"><input type="checkbox" checked={common} onChange={e=>{setCommon(e.target.checked);setLimit(30);}}/> Common only</label>
 </div><p>{results.length} results</p>
 {results.slice(0,limit).map(e=><div className="border border-white/10 rounded p-2" key={e.id}>
 <button type="button" className="w-full flex justify-between text-left gap-2 text-white py-1" onClick={()=>setExpanded(expanded===e.id?null:e.id)}><span>{e.n} · Lv {e.l}</span><span>{equipmentPrice(e)||'—'}</span></button>
 <div>{e.type} · {e.ra} · {e.t.join(', ')} · {e.src}</div>
 {expanded===e.id&&<div className="mt-2 space-y-2"><div>Bulk {e.bulk??'—'} · {e.usage??'—'}</div><div className="whitespace-pre-line">{e.d||'Consult source'}</div>{Object.entries(e.stats).map(([k,v])=><div key={k}>{k}: {typeof v==='object'?JSON.stringify(v):String(v)}</div>)}{e.sourceData&&<details><summary>Original mechanical data (reference only)</summary><pre className="overflow-auto whitespace-pre-wrap break-all text-[10px]">{JSON.stringify(e.sourceData.mechanics,null,2)}</pre></details>}<div className="text-[#E5B85C]">Review item effects before use.</div><input readOnly className="w-full bg-[#11141B] p-2 rounded font-mono" value={e.id} onFocus={ev=>ev.target.select()}/></div>}
 </div>)}
 {results.length>limit&&<button type="button" className="text-[#E5B85C] p-2" onClick={()=>setLimit(limit+30)}>Show more</button>}
 </div>}
 </section>;
}
