import {useState} from 'react';
import {computeInventorySummary} from '../lib/inventoryState';
import {gearRows,type GearRow} from '../lib/campaigns/sessionGear';
import {keptUpBy,standingEffectsFor,KINETIC_AURA} from '../lib/rules/exploration/standingEffects';
import {GiveItem} from './GiveItem';
import {Sheet,TapNotice} from './Sheet';
import type {SessionRunnerViewContext} from './SessionRunner';

const key='min-h-[44px] rounded-lg border border-white/15 bg-[#1A1F2B] px-3 text-xs font-semibold text-[#F3F4F6] cursor-pointer aria-pressed:bg-[#D4A24C] aria-pressed:border-[#D4A24C] aria-pressed:text-[#11141B] disabled:opacity-40';
const PLACES:readonly [GearRow['place'],string][]=[['held','In hand'],['worn','Worn'],['stowed','In the pack']];

/** What a hero holds, wears and keeps running, changed without leaving the scene. */
export function SessionGearSheet({context}:{context:SessionRunnerViewContext}){
 const {party,partyDaily,gearPcId,setGearPcId,canChangeGearHere,handleGearChange,handleGiveItem,tradable,handleKeepUp}=context;
 const [notice,setNotice]=useState<{text:string;tone:'ok'|'warn';n:number}|null>(null);
 const pc=party.find(p=>p.id===gearPcId);
 if(!pc||!canChangeGearHere)return null;
 const rows=gearRows({...pc,daily:partyDaily[pc.id]??pc.daily}),effects=standingEffectsFor(pc,party),kept=keptUpBy(pc,party),hands=computeInventorySummary(pc).freeHands;
 const say=(result:{ok:true;note:string}|{ok:false;reason:string})=>setNotice(prev=>({text:result.ok?result.note+'.':result.reason,tone:result.ok?'ok':'warn',n:(prev?.n??0)+1}));
 const goods=tradable(pc.id),others=party.filter(p=>p.id!==pc.id),shown=new Set(rows.map(r=>r.item.id)),rest=goods.filter(g=>!shown.has(g.id));
 const give=(id:string)=>{const item=goods.find(g=>g.id===id);return item&&<GiveItem key={pc.id+id} name={item.name} max={item.max} heroes={others} className={key} onGive={(to,n)=>say(handleGiveItem(pc.id,to,id,n))}/>;};
 const change=(row:GearRow,i:number)=>say(handleGearChange(pc.id,row.item.id,row.changes[i].change));
 return <Sheet title="Gear and lasting effects" onClose={()=>setGearPcId(null)}>
  <div role="group" aria-label="Hero" className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">{party.map(p=><button key={p.id} type="button" aria-pressed={p.id===pc.id} onClick={()=>setGearPcId(p.id)} className={key+' truncate'}>{p.name}</button>)}</div>
  {effects.length>0&&<section className="space-y-2">
   <h4 className="text-xs font-bold text-[#E5B85C]">Kept up while exploring</h4>
   {effects.map(e=>{const blocked=e.needsAura&&!kept[KINETIC_AURA];return <div key={e.id} className="rounded-lg border border-white/10 bg-[#11141B] p-2.5 space-y-2">
    <p className="text-sm font-semibold">{e.name}{blocked&&<span className="text-xs font-normal text-[#9CA3AF]"> needs the kinetic aura</span>}</p>
    <div role="group" aria-label={e.name} className="flex flex-wrap gap-1.5">{[{key:undefined,label:'Off'},...e.modes].map(m=><button key={m.key??'off'} type="button" disabled={blocked} aria-pressed={kept[e.id]===m.key} onClick={()=>handleKeepUp(pc.id,e.id,m.key)} className={key}>{m.label}</button>)}</div>
   </div>;})}
   <p className="text-xs text-[#9CA3AF]">These last 10 minutes or more and cost nothing, so they are already running when a fight starts.</p>
  </section>}
  <p className="text-xs text-[#B4BAC6]">AC {pc.ac} · {hands===0?'both hands full':hands===1?'one hand free':'both hands free'}</p>
  {PLACES.map(([place,title])=>{const here=rows.filter(r=>r.place===place);return here.length>0&&<section key={place} className="space-y-1.5">
   <h4 className="text-xs font-bold text-[#E5B85C]">{title}</h4>
   {here.map(row=><div key={row.item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#11141B] p-2.5">
    <p className="min-w-0 flex-1 basis-32 text-sm font-semibold">{row.item.name}{place==='held'&&row.item.hands===2&&<span className="text-xs font-normal text-[#9CA3AF]"> in both hands</span>}{row.item.invested&&<span className="text-xs font-normal text-[#62C38E]"> invested</span>}</p>
    <div className="flex flex-wrap gap-1.5">{row.changes.map((c,i)=><button key={c.label} type="button" onClick={()=>change(row,i)} className={key}>{c.label}</button>)}{give(row.item.id)}</div>
   </div>)}
  </section>;})}
  {rest.length>0&&<section className="space-y-1.5">
   <h4 className="text-xs font-bold text-[#E5B85C]">Supplies and other items</h4>
   {rest.map(item=><div key={item.id} className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#11141B] p-2.5">
    <p className="min-w-0 flex-1 text-sm font-semibold">{item.name}{item.max>1&&<span className="font-normal text-[#9CA3AF]"> ×{item.max}</span>}</p>{give(item.id)}
   </div>)}
  </section>}
  <p className="text-xs text-[#9CA3AF]">Light armor takes 1 minute to put on, heavier armor 5. Taking armor off takes 1.</p>
  <TapNotice noticeKey={notice?.n??null} tone={notice?.tone}>{notice?.text}</TapNotice>
 </Sheet>;
}
