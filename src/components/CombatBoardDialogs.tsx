import {campaignStorage} from '../lib/campaigns/indexedSaveStorage';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

/** Ready for the keyboard without scrolling the text above it out of view, as autoFocus would. */
const focusInPlace=(button:HTMLButtonElement|null)=>button?.focus({preventScroll:true});

/** The question the board is waiting on. It takes the dock's place, so the map it asks about stays in view and can be tapped. */
export function CombatChoicePanel({context}: {context:TacticalBoardViewContext}) {
  const { mapChoice:choice, pilotError } = context;
  if(!choice)return null;
  const { prompt:p, options, groups, group, squares, aimed } = choice;
  const enemy=p?.reactorSide==='enemy',creatures=!enemy&&options.some(o=>o.targetId!==undefined);
  const option='w-full min-h-[44px] rounded-lg px-3 py-2 border border-white/15 bg-[#11141B] text-left text-xs text-white cursor-pointer';
  return <div role="dialog" aria-label={choice.title} className="combat-choice-panel overflow-y-auto overscroll-contain rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/70 p-3 space-y-2">
    <h2 className="text-sm font-bold text-[#E5B85C]">{choice.title}</h2>
    {p?<p className="text-xs text-[#F3F4F6]"><strong>{p.reactorName}</strong> {p.requiredChoice?'must choose an option':p.choices.some(c=>c.actionId==='fortune:hero-point')?'may reroll the failed roll':'may react'} during {p.rootActorName}'s {p.actionLabel}.</p>
      :choice.text&&<p className="text-xs text-[#F3F4F6]">{choice.text}</p>}
    {p?.roll&&<p className="text-xs text-[#F3F4F6]">Original d20: {p.roll.natural} · Total: {p.roll.total}. The new result must be used.</p>}
    {pilotError&&<div role="alert" className="text-xs text-red-300">{pilotError}</div>}
    {enemy&&!pilotError?<div className="text-xs text-[#B4BAC6]">Resolving enemy decision…</div>:<>
      {creatures&&<p className="text-xs text-[#86EFAC]">Tap a lit creature on the map, or choose below.{p&&p.selectedTargetIds.length>0?' Selected: '+p.selectedTargetIds.length+'.':''}</p>}
      {squares.size>0&&<div className="space-y-1.5">
        {groups.length>1&&<div role="group" aria-label="Kind" className="flex flex-wrap gap-1">{groups.map(g=><button key={g} type="button" aria-pressed={g===group} onClick={()=>choice.setGroup(g)} className="min-h-[40px] rounded-lg px-3 border border-white/15 text-xs text-white aria-pressed:bg-[#D4A24C] aria-pressed:text-[#11141B] aria-pressed:font-bold cursor-pointer">{g}</button>)}</div>}
        <button type="button" disabled={aimed===undefined} onClick={()=>aimed!==undefined&&choice.pick(aimed)} className="w-full min-h-[44px] rounded-lg px-3 text-xs font-bold bg-[#D4A24C] text-[#11141B] disabled:bg-[#62C38E]/15 disabled:text-[#86EFAC] cursor-pointer">{aimed===undefined?`${group}: tap a lit square on the map`:`${group}: confirm this square`}</button>
        <details className="text-[11px] text-[#9CA3AF]"><summary className="cursor-pointer">Squares as a list ({squares.size})</summary><div className="flex flex-wrap gap-1 pt-1">{[...squares].map(([key,i])=><button key={key} type="button" onClick={()=>choice.pick(i)} aria-label={options[i].label} className="min-h-[36px] rounded border border-white/15 px-2 text-white cursor-pointer">{options[i].square!.x+1}, {options[i].square!.y+1}</button>)}</div></details>
      </div>}
      {options.map((o,i)=>o.square?null:<button ref={p&&i===0?focusInPlace:undefined} key={i} type="button" className={option} onClick={()=>choice.pick(i)}>{o.label}</button>)}
      {choice.decline&&<button type="button" className="w-full min-h-[44px] rounded-lg px-3 py-2 bg-white/10 text-xs text-white cursor-pointer" onClick={choice.decline.run}>{choice.decline.label}</button>}
    </>}
  </div>;
}

export function CombatBoardDialogs({context}: {context:TacticalBoardViewContext}) {
  const { encounter, checkpointKey, setRestoration, restored, checkpointWarning, setCheckpointWarning, checkpointBlocked } = context;
  return (<>
    {checkpointBlocked&&<div role="alertdialog" aria-modal="true" className="fixed inset-0 z-[210] bg-black/75 flex items-center justify-center p-4"><div className="w-full max-w-sm rounded-xl p-4 bg-[#1A1F2B] border border-amber-500/60 space-y-3"><h2 className="font-semibold text-white">Encounter checkpoint cannot be restored</h2><p className="text-sm text-amber-200">{checkpointWarning}. Your saved encounter was not overwritten. Restart this encounter only if you intend to discard its saved combat progress.</p><button type="button" className="rounded bg-amber-500 text-black font-semibold px-3 py-2" onClick={()=>{try{if(checkpointKey)campaignStorage.removeItem(checkpointKey);setRestoration({status:'empty'});setCheckpointWarning('');}catch(e){setCheckpointWarning('Could not remove checkpoint: '+String(e));}}}>Discard checkpoint and restart encounter</button></div></div>}
  </>);
}
