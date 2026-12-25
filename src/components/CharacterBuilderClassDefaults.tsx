import { BUILDER_CLASSES } from '../lib/pf2eBuilderData';
import {supportMark} from '../lib/optionSupport';
import { createClassDefaultDraft } from '../lib/classDefaultCharacters';
import type { CharacterBuilderViewContext } from './CharacterBuilder';

import { X } from 'lucide-react';

export function CharacterBuilderClassDefaults({context}:{context:CharacterBuilderViewContext}) {
  const {onCancel}=context;
  return (<>
      {/* Builder Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <h2 className="font-display text-lg md:text-xl font-bold text-[#F3F4F6]">
            PF2e Remastered Character Builder
          </h2>
          <p className="text-xs text-[#9CA3AF] mt-0.5">
            Build a rules-legal Pathfinder Society agent directly in the Lodge—no Pathbuilder export required.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-md bg-white/5 hover:bg-white/10 text-xs text-[#B4BAC6] whitespace-nowrap shrink-0"
        >
          <X className="w-3.5 h-3.5" />
          <span>Close Builder</span>
        </button>
      </div>

      <div className="rounded-lg border border-white/10 p-3 space-y-2">
        <label className="block text-xs font-semibold text-[#F3F4F6]">Use class defaults</label>
        <div className="flex flex-wrap gap-2">
          <select aria-label="Default character class" value={context.draft.className}
            onChange={e=>context.handleClassChange(e.target.value)}
            className="rounded-md bg-[#11141B] px-3 py-2 text-sm">
            {BUILDER_CLASSES.map(c=><option key={c.name} value={c.name}>{supportMark('class',c.name)}{c.name}</option>)}
          </select>
          <button type="button" onClick={()=>{
            const defaults=createClassDefaultDraft(context.draft.className, context.draft.level);
            context.setDraft({...defaults,name:context.draft.name,faction:context.draft.faction});
            context.setStep(5);
          }} className="rounded-md bg-[#D4A24C] text-[#11141B] px-3 py-2 text-xs font-semibold">Use class defaults</button>
        </div>
        <p className="text-xs text-[#9CA3AF]">Fill recommended choices, then review and confirm. You can edit any selection before creating the character.</p>
      </div>
  </>);
}
