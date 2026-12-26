import {campaignStorage} from '../lib/campaigns/indexedSaveStorage';
import { scoundrelStepOptions, settleScoundrelStep } from '../lib/rules/integration/groundMovement';
import {BoardChoiceSquares} from './BoardChoiceSquares';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

/** Ready for the keyboard without scrolling the text above it out of view, as autoFocus would. */
const focusInPlace=(button:HTMLButtonElement|null)=>button?.focus({preventScroll:true});

export function CombatBoardDialogs({context}: {context:TacticalBoardViewContext}) {
  const { encounter, checkpointKey, setRestoration, restored, checkpointWarning, setCheckpointWarning, storedCombatants, setCombatants, pilotError, resolverPending, round, scoundrelStepDraft, setScoundrelStepDraft, battleOutcome, turnOwner, checkpointBlocked, pushLog, boardStrikeGeometry, respondToPilot, triggerUnitSlide } = context;
  const { boardChoice, setBoardChoice } = context;
  return (<>
    {boardChoice&&!resolverPending&&!checkpointBlocked&&<div role="dialog" aria-modal="true" aria-label={boardChoice.title} className="fixed inset-0 z-[200] bg-black/65 flex items-center justify-center p-3">
      <div className="w-full max-w-sm max-h-[70dvh] overflow-auto rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/70 p-4 space-y-2">
        <h2 className="text-sm font-bold text-[#E5B85C]">{boardChoice.title}</h2>
        {boardChoice.text&&<p className="text-xs text-[#F3F4F6]">{boardChoice.text}</p>}
        <BoardChoiceSquares choice={boardChoice} viewer={context.activeCombatant} combatants={storedCombatants} onPick={i=>{setBoardChoice(null);boardChoice.onPick(i);}}/>
        {boardChoice.options.map((o,i)=>o.square?null:<button key={i} type="button" className="w-full min-h-[44px] rounded px-3 py-2 border border-white/15 bg-[#11141B] text-left text-xs text-white" onClick={()=>{setBoardChoice(null);boardChoice.onPick(i);}}>{o.label}</button>)}
        {!boardChoice.answerRequired&&<button type="button" className="w-full rounded px-3 py-2 bg-white/10 text-sm text-white" onClick={()=>setBoardChoice(null)}>Cancel</button>}
      </div>
    </div>}
    {checkpointBlocked&&<div role="alertdialog" aria-modal="true" className="fixed inset-0 z-[210] bg-black/75 flex items-center justify-center p-4"><div className="w-full max-w-sm rounded-xl p-4 bg-[#1A1F2B] border border-amber-500/60 space-y-3"><h2 className="font-semibold text-white">Encounter checkpoint cannot be restored</h2><p className="text-sm text-amber-200">{checkpointWarning}. Your saved encounter was not overwritten. Restart this encounter only if you intend to discard its saved combat progress.</p><button type="button" className="rounded bg-amber-500 text-black font-semibold px-3 py-2" onClick={()=>{try{if(checkpointKey)campaignStorage.removeItem(checkpointKey);setRestoration({status:'empty'});setCheckpointWarning('');}catch(e){setCheckpointWarning('Could not remove checkpoint: '+String(e));}}}>Discard checkpoint and restart encounter</button></div></div>}
    {scoundrelStepDraft&&!resolverPending&&!checkpointBlocked&&(()=>{
      const actor=storedCombatants.find(c=>c.id===scoundrelStepDraft.actorId);
      const valid=actor&&turnOwner?.id===actor.id&&round===scoundrelStepDraft.round&&actor.x===scoundrelStepDraft.x&&actor.y===scoundrelStepDraft.y&&battleOutcome==='active';
      const choices=valid?scoundrelStepOptions(storedCombatants,actor.id,boardStrikeGeometry()):[];
      return <div role="dialog" aria-modal="true" aria-label="Scoundrel free Step" className="fixed inset-0 z-[200] bg-black/65 flex items-center justify-center p-3">
        <div className="w-full max-w-sm rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/70 p-4 space-y-3">
          <h2 className="text-sm font-bold text-[#E5B85C]">Scoundrel · Free Step</h2>
          <p className="text-xs text-[#F3F4F6]">Immediately after Feint, choose a legal adjacent square or stay in place. No actions spent.</p>
          <div className="grid grid-cols-3 gap-2">
            {Array.from({length:9},(_,i)=>{
              const x=scoundrelStepDraft.x+i%3-1,y=scoundrelStepDraft.y+Math.floor(i/3)-1;
              const choice=choices.find(p=>p.x===x&&p.y===y);
              return <button key={i} type="button" disabled={!choice} className="rounded px-2 py-3 text-xs border border-white/15 disabled:opacity-30 bg-[#11141B] text-white" onClick={()=>{
                if(!actor||!choice||!valid)return;
                const geometry=boardStrikeGeometry();
                setScoundrelStepDraft(null);
                triggerUnitSlide([actor.id],actor.x,actor.y,x,y,actor.side);
                setCombatants(prev=>settleScoundrelStep(prev,actor.id,x,y,geometry));
                pushLog({actorName:actor.name,side:'pc',action:'Scoundrel · Step (free)',detail:'Moved 5 ft after Feint.'});
              }}>{i===4?'Current':choice?['↖','↑','↗','←','','→','↙','↓','↘'][i]+' ('+(x+1)+','+(y+1)+')':'—'}</button>;
            })}
          </div>
          <button ref={focusInPlace} type="button" className="w-full rounded px-3 py-2 bg-white/10 text-sm text-white" onClick={()=>setScoundrelStepDraft(null)}>Stay in place</button>
        </div>
      </div>;
    })()}
    {resolverPending&&!checkpointBlocked&&(
      <div role="dialog" aria-modal={!resolverPending.targetSelection} aria-label={resolverPending.requiredChoice?'Combat action choice':'Combat reaction'} className={'fixed inset-0 z-[200] flex items-end justify-center p-1.5 '+(resolverPending.targetSelection&&resolverPending.reactorSide!=='enemy'?'pointer-events-none':'bg-black/20')}>
        <div className="pointer-events-auto w-full max-w-sm max-h-[46dvh] overflow-auto rounded-lg bg-[#1A1F2B] border border-[#D4A24C]/70 p-2 shadow-xl space-y-1">
          <div className="text-[10px] uppercase tracking-wide text-[#E5B85C] font-bold">{resolverPending.requiredChoice?'Action choice':resolverPending.choices.some(c=>c.actionId==='fortune:hero-point')?'Hero Point':'Reaction window'}</div>
          <div className="text-xs text-[#F3F4F6]"><strong>{resolverPending.reactorName}</strong> {resolverPending.requiredChoice?'must choose an option':resolverPending.choices.some(c=>c.actionId==='fortune:hero-point')?'may reroll the failed roll':'may react'} during {resolverPending.rootActorName}'s {resolverPending.actionLabel}.</div>
          {resolverPending.targetSelection&&resolverPending.reactorSide!=='enemy'&&<div className="text-xs text-[#F3F4F6]">Tap a highlighted creature or choose from the list.{resolverPending.selectedTargetIds.length>0?' Selected: '+resolverPending.selectedTargetIds.length+'.':''}</div>}
          {resolverPending.roll&&<div className="text-xs text-[#F3F4F6]">Original d20: {resolverPending.roll.natural} · Total: {resolverPending.roll.total}. The new result must be used.</div>}
          {resolverPending.position&&['basic:stride','basic:crawl','basic:step','basic:tumble','basic:climb','basic:sneak','basic:fly','basic:leap','activity:quick-jump','activity:sudden-charge','activity:running-reload','actions:WpCs3QmPVn8SRbXy'].includes(resolverPending.actionId)&&<div className="text-xs text-[#B4BAC6]">Movement paused at square ({resolverPending.position.x}, {resolverPending.position.y}).</div>}
          {pilotError&&<div role="alert" className="text-xs text-red-300">{pilotError}</div>}
          {resolverPending.reactorSide==='enemy'&&!pilotError?<div className="text-xs text-[#B4BAC6]">Resolving enemy decision…</div>:(
            <div className="flex flex-wrap gap-1">
              <BoardChoiceSquares choice={{title:'',options:resolverPending.choices,onPick:()=>{}}} viewer={storedCombatants.find(c=>c.id===resolverPending.reactorId)} combatants={storedCombatants} onPick={i=>respondToPilot(resolverPending.choices[i].id)}/>
              {resolverPending.choices.map((choice,i)=>choice.square?null:<button ref={i===0?focusInPlace:undefined} key={choice.id} type="button" className="min-h-10 px-2 py-1 rounded bg-[#D4A24C] text-[#11141B] text-xs font-bold" onClick={()=>respondToPilot(choice.id)}>{choice.label}</button>)}
              {!resolverPending.requiredChoice&&<button type="button" className="min-h-10 px-2 py-1 rounded bg-white/10 text-xs text-white" onClick={()=>respondToPilot(null)}>{resolverPending.roll?'Keep roll':'Decline'}</button>}
            </div>
          )}
        </div>
      </div>
    )}
  </>);
}
