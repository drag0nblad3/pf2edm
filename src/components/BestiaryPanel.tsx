import React,{useMemo,useState} from 'react';
import {searchCreatures} from '../lib/bestiary';
import {recoverSourceStrike,sourceStrikeSummary} from '../lib/enemyStrikeProjection.mjs';
import {creatureXp} from '../lib/pf2eRules';

export const BestiaryPanel:React.FC<{partyLevel:number}>=({partyLevel})=>{
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[levelFilter,setLevelFilter]=useState(true),[limit,setLimit]=useState(30),[expanded,setExpanded]=useState<string|null>(null);
 const all=useMemo(()=>searchCreatures(),[]);
 const results=useMemo(()=>open?searchCreatures({query,minLevel:levelFilter?partyLevel-4:undefined,maxLevel:levelFilter?partyLevel+4:undefined}):[],[open,query,partyLevel,levelFilter]);
 return <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3 space-y-2">
  <button type="button" className="w-full text-left text-sm font-semibold text-[#E5B85C] py-2" onClick={()=>setOpen(!open)} aria-expanded={open}>Published Bestiary · {all.length} creatures {open?'−':'+'}</button>
  {open&&<div className="space-y-2 text-xs text-[#B4BAC6]">
   <p>DM reference only. Published statistics are imported locally; special abilities and unsupported mechanics must be reviewed.</p>
   <input className="w-full rounded-md bg-[#11141B] border border-white/15 p-2 text-white" type="search" value={query} placeholder="Search name, source or trait…" onChange={e=>{setQuery(e.target.value);setLimit(30);setExpanded(null);}} />
   <label className="flex items-center gap-2"><input type="checkbox" checked={levelFilter} onChange={e=>{setLevelFilter(e.target.checked);setLimit(30);}}/> Within four levels of party ({partyLevel})</label>
   <p>{results.length} results</p>
   {results.slice(0,limit).map(c=><div key={c.id} className="border border-white/10 rounded-md p-2">
    <button className="w-full text-left flex justify-between gap-2 py-1 text-[#F3F4F6]" type="button" onClick={()=>setExpanded(expanded===c.id?null:c.id)}>
     <span>{c.name} · Lv {c.level}</span><span>{Math.abs(c.level-partyLevel)<=4?creatureXp(c.level,partyLevel)+' XP':'Outside budget'}</span>
    </button>
    <p>{c.traits.join(', ')} · {c.source}{c.notes.length?' · Review required':''}</p>
    {expanded===c.id&&<div className="space-y-2 mt-2">
     <div className="text-white">HP {c.hp} · AC {c.ac} · Perception {c.perception} · Speed {c.speed} ft</div>
     <div>Fort {c.saves.fortitude} · Ref {c.saves.reflex} · Will {c.saves.will} · {c.size} · {c.rarity}</div>
     <div>{Object.entries(c.skills).map(([k,v])=>k+' '+v).join(' · ')}</div>
     <div>Weaknesses: {c.weaknesses.map(x=>x.type+' '+x.value).join(', ')||'None listed'} · Resistances: {c.resistances.map(x=>x.type+' '+x.value).join(', ')||'None listed'} · Immunities: {c.immunities.join(', ')||'None listed'}</div>
     {c.rawRules?.items ? c.rawRules.items.filter(i=>i.type==='melee').map((i,index)=><div key={i.id??index}>{sourceStrikeSummary(i)}{!recoverSourceStrike(i)&&!c.strikes.some(w=>w.id===i.id)&&<strong className="text-[#E5B85C]"> · Manual Strike</strong>}</div>) : c.strikes.map(w=><div key={w.id}><strong>{w.name} {w.attackBonus>=0?'+':''}{w.attackBonus}</strong> · {w.damageComponents.map(x=>x.formula+' '+x.type).join(' + ')} · {w.traits.join(', ')}{w.attackEffects.length?' · '+w.attackEffects.join(', '):''}</div>)}
     {c.abilities.map((a,i)=><div key={i} className="whitespace-pre-line"><strong>{a.name} · {a.actions??a.action}</strong>{'\n'}{a.text||'Consult source'}</div>)}
     {c.spells.length>0&&<div>Spells: {c.spells.map(s=>s.name+' ('+(s.rank??'?')+')').join(', ')}</div>}
     {c.notes.map(n=><div key={n} className="text-[#E5B85C]">{n}</div>)}
     <label className="block">Compendium ID (select to copy)<input readOnly value={c.id} onFocus={e=>e.target.select()} className="mt-1 w-full p-2 bg-[#11141B] border border-white/10 rounded font-mono text-xs"/></label>
    </div>}
   </div>)}
   {results.length>limit&&<button className="text-[#E5B85C] p-2" onClick={()=>setLimit(limit+30)}>Show more</button>}
  </div>}
 </section>;
};
