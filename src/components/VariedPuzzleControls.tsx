import React, {useState} from 'react';
import type {PuzzleMechanic} from '../types/pf2e';
import {melodySolved, transferPressure, pressureSolved, onBearing, triangulationSolved, cipherSolved, routeProgress, routeSolved} from '../lib/optionalPuzzleMechanics';

const button='rounded-md border border-white/15 bg-white/5 px-3 py-2 text-xs text-[#E5E7EB] hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed';
const primary='rounded-md bg-[#D4A24C] px-3 py-2 text-xs font-semibold text-[#11141B] disabled:opacity-40';
type Props={mechanic:PuzzleMechanic; flags:string[]; attemptsLeft:number; submit:(correct:boolean)=>void};
function tone(hz:number){
  try {
    const ctx=new AudioContext(), osc=ctx.createOscillator(), gain=ctx.createGain();
    osc.frequency.value=hz; gain.gain.setValueAtTime(0.08,ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.32);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.onended=()=>{void ctx.close();}; osc.start(); osc.stop(ctx.currentTime+0.33);
    void ctx.resume().catch(()=>{void ctx.close();});
  } catch { /* Labels provide a non-audio equivalent. */ }
}
export function VariedPuzzleControls({mechanic:m,flags,attemptsLeft,submit}:Props){
  const [notes,setNotes]=useState<string[]>([]);
  const [sound,setSound]=useState(false);
  const [values,setValues]=useState<number[]>(()=>m.kind==='pressure'?[...m.initial]:[]);
  const [moves,setMoves]=useState(0);
  const [from,setFrom]=useState<number|null>(null);
  const [cell,setCell]=useState<{x:number;y:number}|null>(null);
  const [answer,setAnswer]=useState('');
  const [path,setPath]=useState<string[]>(()=>m.kind==='route'?[m.start]:[]);
  const test=(correct:boolean,ready=true)=><button type="button" className={primary} disabled={!ready||attemptsLeft<=0} onClick={()=>submit(correct)}>Test solution ({attemptsLeft} left)</button>;
  if(m.kind==='melody')return <div className="space-y-2">
    <div className="flex flex-wrap gap-2">{m.notes.map(n=><button key={n.id} type="button" className={button} disabled={notes.length>=m.target.length} onClick={()=>{if(sound)tone(n.hz);setNotes(prev=>[...prev,n.id]);}}>{n.label}</button>)}</div>
    <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={sound} onChange={e=>setSound(e.target.checked)}/> Play chime sounds</label>
    <div aria-live="polite" className="text-xs text-[#FDE68A]">{notes.map(n=>m.notes.find(v=>v.id===n)?.label.split(' · ')[0]).join(' → ')||'Tap the chimes to compose a melody.'} ({notes.length}/{m.target.length})</div>
    <div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={!notes.length} onClick={()=>setNotes(n=>n.slice(0,-1))}>Undo note</button><button type="button" className={button} onClick={()=>setNotes([])}>Clear</button>{test(melodySolved(m,notes),notes.length===m.target.length)}</div>
  </div>;
  if(m.kind==='pressure')return <div className="space-y-2">
    <p className="text-xs text-[#D1D5DB]">Tap a source chamber, then a destination. {moves}/{m.maxMoves} transfers.</p>
    <div className="grid grid-cols-3 gap-2">{m.chambers.map((name,i)=><button key={name} type="button" aria-pressed={from===i} disabled={moves>=m.maxMoves||(from===null&&values[i]===0)} className={button+(from===i?' ring-2 ring-amber-400':'')} onClick={()=>{if(from===null){setFrom(i);return;}if(from===i){setFrom(null);return;}const next=transferPressure(values,from,i);if(next!==values){setValues(next);setMoves(v=>v+1);}setFrom(null);}}>
      <div>{name}</div><div className="text-xl font-bold tabular-nums">{values[i]}</div><div className="h-2 bg-white/10 rounded overflow-hidden"><div className="h-full bg-[#D4A24C]" style={{width:Math.min(100,values[i]/Math.max(1,m.initial.reduce((a,b)=>a+b,0))*100)+'%'}}/></div><div className="text-[10px]">Target {m.target[i]}</div>
    </button>)}</div>
    <div className="flex flex-wrap gap-2"><button type="button" className={button} onClick={()=>{setValues([...m.initial]);setMoves(0);setFrom(null);}}>Reset valves</button>{test(pressureSolved(m,values,moves))}</div>
  </div>;
  if(m.kind==='triangulation')return <div className="space-y-2">
    <p className="text-xs">↑ North · Select a square. Discovered survey lines are shaded and labelled below.</p>
    <div className="grid gap-1 max-w-sm" style={{gridTemplateColumns:'repeat('+m.size+',minmax(0,1fr))'}}>{Array.from({length:m.size*m.size},(_,i)=>{const x=i%m.size,y=Math.floor(i/m.size),landmark=m.bearings.find(b=>b.x===x&&b.y===y),lines=m.bearings.filter(b=>flags.includes(b.flag)&&onBearing(b,x,y));return <button key={i} type="button" aria-label={'Map square '+(x+1)+','+(y+1)+(landmark?' '+landmark.name:'')+(lines.length?' '+lines.map(b=>b.name+' bearing').join(', '):'')} aria-pressed={cell?.x===x&&cell?.y===y} onClick={()=>setCell({x,y})} className={'aspect-square rounded border text-[10px] p-1 break-words '+(cell?.x===x&&cell?.y===y?'border-amber-300 bg-amber-800/60':lines.length?'border-sky-600 bg-sky-900/50':'border-white/15 bg-white/5')}>{landmark?.name||((x+1)+','+(y+1))}{lines.length>0&&<div>{lines.map(b=>b.direction).join(' ')}</div>}</button>;})}</div>
    <div className="text-xs space-y-1">{m.bearings.map(b=><div key={b.name}>{b.name}: {flags.includes(b.flag)?b.direction:'bearing not discovered'}</div>)}</div>
    {test(!!cell&&triangulationSolved(m,cell.x,cell.y),!!cell)}
  </div>;
  if(m.kind==='cipher')return <div className="space-y-2">
    <div className="rounded border border-white/15 p-3 text-center"><div className="text-xs text-[#9CA3AF]">Intercepted shutter message</div><div className="text-2xl tracking-[0.4em] font-mono text-[#FDE68A]">{m.ciphertext}</div></div>
    <div className="text-xs font-mono break-all">ABCDEFGHIJKLMNOPQRSTUVWXYZ</div>
    <label className="block text-xs">Decoded password<input className="block w-full bg-[#1A1F2B] rounded border border-white/20 px-3 py-2 uppercase" autoComplete="off" autoCapitalize="characters" value={answer} maxLength={m.ciphertext.length} onChange={e=>setAnswer(e.target.value.replace(/[^a-z]/gi,'').toUpperCase())}/></label>
    {test(cipherSolved(m,answer),answer.length===m.ciphertext.length)}
  </div>;
  const progress=routeProgress(m,path), current=path[path.length-1], label=(id:string)=>m.places.find(p=>p.id===id)?.label??id;
  const exits=m.passages.filter(e=>e.from===current||e.to===current).map(e=>({e,to:e.from===current?e.to:e.from}));
  return <div className="space-y-2">
    <div className="text-xs text-[#FDE68A]" aria-live="polite">Tide: {progress.time}/{m.budget} · Cache {progress.cache?'reached':'not reached'}</div>
    <div className="text-xs">{path.map(label).join(' → ')}</div>
    <div className="space-y-1 text-xs"><div className="font-semibold">Passage chart</div>{m.passages.map(e=><div key={e.from+e.to}>{label(e.from)} ↔ {label(e.to)} · {e.cost} units · closes after {e.closesAt}</div>)}</div>
    <div className="flex flex-wrap gap-2">{exits.map(({e,to})=><button key={to} type="button" className={button} disabled={!routeProgress(m,[...path,to]).valid} onClick={()=>setPath(p=>[...p,to])}>{label(to)} (+{e.cost})</button>)}</div>
    <div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={path.length<=1} onClick={()=>setPath(p=>p.slice(0,-1))}>Undo step</button><button type="button" className={button} onClick={()=>setPath([m.start])}>Restart route</button>{test(routeSolved(m,path),progress.cache&&current===m.start)}</div>
  </div>;
}
