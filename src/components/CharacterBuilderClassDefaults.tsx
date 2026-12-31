import { BUILDER_CLASSES } from '../lib/pf2eBuilderData';
import {supportMark} from '../lib/optionSupport';
import { suggestedSkillIncreases } from '../lib/builderSkillIncreases';
import { createClassDefaultDraft } from '../lib/classDefaultCharacters';
import type { CharacterBuilderViewContext } from './CharacterBuilder';

import { X } from 'lucide-react';

export function CharacterBuilderClassDefaults({context}:{context:CharacterBuilderViewContext}) {
  const {onCancel,step,editing}=context;
  return (<>
      {/* Builder Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <h2 className="font-display text-lg md:text-xl font-bold text-[#F3F4F6]">
            {editing ? `Edit ${editing.name}` : 'Character builder'}
          </h2>
          <p className={`text-xs text-[#9CA3AF] mt-0.5${editing ? '' : ' max-md:hidden'}`}>
            {editing ? 'Change any level 1 choice. Nothing is saved until you press Save Changes on the last step.'
              : 'Build a rules-legal Pathfinder Society agent directly in the Lodge—no Pathbuilder export required.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="max-md:hidden inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-md bg-white/5 hover:bg-white/10 text-xs text-[#B4BAC6] whitespace-nowrap shrink-0"
        >
          <X className="w-3.5 h-3.5" />
          <span>{editing ? 'Discard Changes' : 'Close Builder'}</span>
        </button>
      </div>

      {step==='ancestry'&&!editing&&<div className="rounded-lg border border-white/10 p-3 space-y-2">
        <p className="text-sm font-semibold text-[#F3F4F6]">Quick start</p>
        <div className="flex flex-wrap gap-2">
          <select aria-label="Default character class" value={context.draft.className}
            onChange={e=>context.handleClassChange(e.target.value)}
            className="rounded-md bg-[#11141B] px-3 py-2 text-sm">
            {[...BUILDER_CLASSES].sort((a,b)=>a.name.localeCompare(b.name)).map(c=><option key={c.name} value={c.name}>{supportMark('class',c.name)}{c.name}</option>)}
          </select>
          <button type="button" onClick={()=>{
            const defaults=createClassDefaultDraft(context.draft.className, context.draft.level);
            context.setDraft({...defaults,skillIncreases:suggestedSkillIncreases(defaults,[...new Set([...(BUILDER_CLASSES.find(c=>c.name===defaults.className)?.autoSkills??[]),...defaults.trainedSkills])]),name:context.draft.name,faction:context.draft.faction});
            context.goTo('review');
          }} className="rounded-md bg-[#D4A24C] text-[#11141B] px-3 py-2 text-xs font-semibold">Use class defaults</button>
        </div>
        <p className="text-xs text-[#9CA3AF]">Fills every step with recommended choices and jumps to the review. To choose for yourself, start below.</p>
      </div>}
  </>);
}
