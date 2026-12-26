import { useEffect, useRef } from 'react';
import type { CharacterBuilderViewContext } from './CharacterBuilder';

/** The steps in order. A mark shows which still need a choice or have picks to spare. */
export function CharacterBuilderStepper({context}: {context:CharacterBuilderViewContext}) {
  const { STEPS, step, goTo, issues, openPicks } = context;
  const active=useRef<HTMLButtonElement>(null), row=useRef<HTMLOListElement>(null);
  const position=STEPS.findIndex(s=>s.id===step);
  // Moves only this row; scrollIntoView would also move the page.
  useEffect(()=>{
    const tab=active.current,list=row.current;
    if(tab&&list)list.scrollTo({left:tab.offsetLeft-list.offsetLeft-(list.clientWidth-tab.offsetWidth)/2,behavior:'smooth'});
  },[step]);
  return (
    <nav aria-label="Character builder steps" className="space-y-1.5">
      <p className="text-xs text-[#9CA3AF] tabular-nums">Step {position+1} of {STEPS.length}</p>
      <ol ref={row} className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {STEPS.map((s) => {
          const needed=issues.some(i=>i.step===s.id), open=openPicks.some(i=>i.step===s.id);
          const status=needed?'choices needed':open?'picks left':'';
          return <li key={s.id} className="shrink-0">
            <button
              ref={s.id===step?active:undefined}
              type="button"
              aria-current={s.id===step?'step':undefined}
              aria-label={status?`${s.label}, ${status}`:undefined}
              onClick={() => goTo(s.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                step === s.id
                  ? 'bg-[#D4A24C] text-[#11141B]'
                  : 'bg-[#11141B] text-[#B4BAC6] hover:text-[#F3F4F6] border border-white/10'
              }`}
            >
              {s.label}
              {status&&<span aria-hidden="true" title={status} className={`h-2 w-2 rounded-full ${needed?'bg-[#E0562F]':'border-2 border-current'}`}/>}
            </button>
          </li>;
        })}
      </ol>
    </nav>
  );
}
