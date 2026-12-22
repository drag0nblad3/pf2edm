import {useEffect,useMemo,useState} from 'react';
import {ChevronDown,ChevronLeft,ChevronRight,History,Play,X} from 'lucide-react';
import {shortNames,summarizeEffects,type CombatFeedbackEvent,type UnitCue} from '../lib/rules/combat/combatFeedback';
import type {Combatant} from '../types/pf2e';
import {CombatAvatarThumb} from './CombatBoardTokens';
import {TONE_COLOR} from './CombatFeedbackLayer';
import type {TurnReplay} from './useTurnReplay';
import type {CombatFeedback} from './useCombatFeedback';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';

const VISIBLE_MS=5200;
const sideColor=(side:string)=>side==='pc'?'text-[#86EFAC]':side==='enemy'?'text-[#FCA5A5]':'text-[#F5C563]';
const cueColor=(cue:UnitCue)=>cue.kind==='save'?(cue.helpful?'bg-white/12 text-[#E5E7EB]':'bg-[#F5B84B]/20 text-[#FFE2A8]'):cue.kind==='damage'||cue.kind==='down'||cue.kind==='defeated'?'bg-[#E26A66]/25 text-[#FFD0CD]':cue.helpful?'bg-[#62C38E]/22 text-[#BBF7D0]':'bg-[#C084FC]/22 text-[#EBD5FF]';

function EffectChips({effects,units,names,actorId,only}:{names:ReadonlyMap<string,string>;effects:readonly UnitCue[];units:readonly Combatant[];actorId?:string;only?:string}){
  return <>{effects.map((cue,i)=>{
    const unit=units.find(u=>u.id===cue.unitId);
    // The row already names a single target or the actor itself.
    const named=cue.unitId!==only&&cue.unitId!==actorId;
    return <span key={i} className={'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold leading-tight tabular-nums '+cueColor(cue)}>
      {named&&unit&&<CombatAvatarThumb src={unit.portraitUrl} name={unit.name} color={unit.tokenColor} className="w-3.5 h-3.5"/>}
      {named&&<span className="font-medium opacity-85">{names.get(cue.unitId)??cue.unitName}</span>}
      {cue.label}
    </span>;
  })}</>;
}

const groupByUnit=(effects:readonly UnitCue[])=>[...new Set(effects.map(e=>e.unitId))].map(unitId=>{
  const parts=effects.filter(e=>e.unitId===unitId);
  return {unitId,unitName:parts[0].unitName,side:parts[0].side,parts};
});

/** One creature's net result: "Kyra −12, Down! Dying 2". */
function SummaryChip({summary,units,names}:{summary:ReturnType<typeof summarizeEffects>[number];units:readonly Combatant[];names:ReadonlyMap<string,string>}){
  const unit=units.find(u=>u.id===summary.unitId),worst=summary.parts.find(p=>!p.helpful)??summary.parts[0];
  return <span className={'inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold leading-tight tabular-nums '+cueColor(worst)}>
    {unit&&<CombatAvatarThumb src={unit.portraitUrl} name={unit.name} color={unit.tokenColor} className="w-3.5 h-3.5"/>}
    <span className="font-medium opacity-85">{names.get(summary.unitId)??summary.unitName}</span>
    {summary.parts.map(p=>p.label).join(', ')}
  </span>;
}

function EventRow({event,units,names,detail,full=false}:{full?:boolean;names:ReadonlyMap<string,string>;event:CombatFeedbackEvent;units:readonly Combatant[];detail:boolean}){
  const actor=units.find(u=>u.id===event.actorId);
  const targets=event.targetIds.flatMap(id=>{const t=units.find(u=>u.id===id);return t?[t]:[];});
  const only=targets.length===1?targets[0].id:undefined;
  return <div className="px-2 py-1">
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs leading-tight">
      {actor&&<CombatAvatarThumb src={actor.portraitUrl} name={actor.name} color={actor.tokenColor} className="w-5 h-5"/>}
      <strong className={'font-semibold '+sideColor(event.side)}>{(event.actorId&&names.get(event.actorId))??event.actorName}</strong>
      {event.action&&<span className="text-[#F3F4F6]">{event.action}{event.cost&&<span className="ml-1 text-[#F5C563] tracking-tight">{event.cost}</span>}</span>}
      {!event.move&&targets.length>0&&<span className="inline-flex items-center gap-1 text-[#D1D5DB]"><span aria-label="targeting">→</span>{targets.length===1?<><CombatAvatarThumb src={targets[0].portraitUrl} name={targets[0].name} color={targets[0].tokenColor} className="w-5 h-5"/><span className={sideColor(targets[0].side)}>{names.get(targets[0].id)}</span></>:targets.length+' targets'}</span>}
      {event.outcome&&<span className="font-semibold" style={{color:TONE_COLOR[event.outcome.tone]}}>{event.outcome.label}</span>}
      {targets.length>1?groupByUnit(event.effects).map(g=><SummaryChip key={g.unitId} summary={g} units={units} names={names}/>)
        :<EffectChips effects={event.effects} units={units} names={names} actorId={event.actorId} only={only}/>}
      {event.move&&<span className="text-[#B4BAC6]">{event.detail}</span>}
    </div>
    {detail&&!event.move&&event.detail&&(full||event.targetIds.length<2||!event.effects.length)&&<div className={'mt-0.5 pl-[26px] text-[11px] leading-snug text-[#B4BAC6] '+(full?'':'line-clamp-2')}>{event.detail}</div>}
  </div>;
}

/** What just happened, in one place on the map; tap for everything since the player's last turn. */
export function CombatFeedPanel({context,feedback,replay}:{context:TacticalBoardViewContext;feedback:CombatFeedback;replay:TurnReplay}){
  const {events,latest,sinceLastTurn,playerTurn,playerHasActed}=feedback;
  const units=context.storedCombatants;
  const names=useMemo(()=>shortNames(units),[units]);
  const [open,setOpen]=useState(false);
  const [,refresh]=useState(0);
  useEffect(()=>{if(!latest)return;const t=setTimeout(()=>refresh(n=>n+1),VISIBLE_MS+20);return ()=>clearTimeout(t);},[latest]);
  useEffect(()=>{if(!playerTurn)setOpen(false);},[playerTurn]);
  if(!events.length)return null;
  const showing=!!latest&&Date.now()-latest.at<VISIBLE_MS;
  const summary=playerTurn&&!playerHasActed?summarizeEffects(sinceLastTurn).map(s=>s.side==='enemy'?{...s,parts:s.parts.filter(p=>!p.condition||!p.helpful)}:s).filter(s=>s.parts.length):[];
  const recent=events.slice(playerTurn?-1:-2);
  if(replay.position){
    const button='min-h-9 min-w-9 inline-flex items-center justify-center rounded-md bg-white/10 text-[#F3F4F6] disabled:opacity-35 cursor-pointer';
    return <div className="pointer-events-auto w-full max-w-[460px] rounded-lg border border-[#F5C563]/60 bg-[#11141B]/96 shadow-xl" aria-label="Replay of enemy turns">
      <div className="flex items-center gap-1.5 p-1.5 text-xs font-semibold text-[#F5C563]">
        <Play className="w-3.5 h-3.5 ml-1"/>Replay<span className="font-normal tabular-nums text-[#B4BAC6]">{replay.position.index} of {replay.position.count}</span>
        <button type="button" aria-label="Previous action" disabled={replay.position.index<1} onClick={()=>replay.go(-1)} className={button+' ml-auto'}><ChevronLeft className="w-4 h-4"/></button>
        <button type="button" aria-label="Next action" disabled={replay.atEnd} onClick={()=>replay.go(1)} className={button}><ChevronRight className="w-4 h-4"/></button>
        <button type="button" aria-label="Stop replay" onClick={replay.stop} className={button}><X className="w-4 h-4"/></button>
      </div>
      {replay.event&&<div className="border-t border-white/10"><EventRow event={replay.event} units={units} names={names} detail/></div>}
    </div>;
  }
  const replayButton=playerTurn&&sinceLastTurn.length>0&&<button type="button" onClick={()=>{setOpen(false);replay.start();}} className="shrink-0 min-h-9 px-2.5 inline-flex items-center gap-1 rounded-md border border-[#F5C563]/50 bg-[#11141B]/92 text-xs font-semibold text-[#F5C563] shadow-xl cursor-pointer pointer-events-auto"><Play className="w-3.5 h-3.5"/>Replay</button>;
  if(open){
    const rows=sinceLastTurn.length?sinceLastTurn:events.slice(-8);
    return <div className="pointer-events-auto w-full max-w-[460px] rounded-lg border border-white/20 bg-[#11141B]/96 shadow-xl">
      <div className="flex items-center gap-1 pr-1"><button type="button" onClick={()=>setOpen(false)} aria-expanded="true" className="flex-1 min-h-9 px-2 flex items-center gap-1.5 text-xs font-semibold text-[#F5C563] cursor-pointer"><History className="w-3.5 h-3.5"/>{sinceLastTurn.length?'During enemy turns':'Recent actions'}<ChevronDown className="ml-auto w-4 h-4"/></button>{replayButton}</div>
      <div className="max-h-[210px] overflow-y-auto overscroll-contain divide-y divide-white/10 border-t border-white/10 touch-pan-y">{rows.map(e=><EventRow key={e.id} event={e} units={units} names={names} detail full/>)}</div>
    </div>;
  }
  return <div className={'flex items-end gap-1 pointer-events-none '+(showing||summary.length?'w-full max-w-[460px]':'self-start')}><button type="button" onClick={()=>setOpen(true)} aria-expanded="false" title="Show recent actions" className={'pointer-events-auto text-left cursor-pointer rounded-lg border border-white/20 bg-[#11141B]/92 shadow-xl '+(showing||summary.length?'min-w-0 flex-1':'min-h-9 min-w-9 px-2 flex items-center gap-1.5 text-xs text-[#D1D5DB]')}>
    {showing?<div className="divide-y divide-white/10" aria-live="polite">{recent.map((e,i)=><div key={e.id} className={i===recent.length-1?'combat-feed-row':'opacity-70'}><EventRow event={e} units={units} names={names} detail={i===recent.length-1}/></div>)}</div>
    :summary.length?<div className="px-2 py-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#B4BAC6]"><History className="w-3.5 h-3.5 text-[#F5C563]"/><span>During enemy turns</span>{summary.map(s=><SummaryChip key={s.unitId} summary={s} units={units} names={names}/>)}</div>
    :<><History className="w-3.5 h-3.5 text-[#F5C563]"/>Recap</>}
  </button>{replayButton}</div>;
}
