import { BUILDER_CLASSES } from '../lib/pf2eBuilderData';
import { createClassDefaultDraft } from '../lib/classDefaultCharacters';
import type { CharacterBuilderViewContext } from './CharacterBuilder';

export function CharacterBuilderClassDefaults({context}:{context:CharacterBuilderViewContext}) {
  return (
      <div className="rounded-lg border border-white/10 p-3 space-y-2">
        <label className="block text-xs font-semibold text-[#F3F4F6]">Use class defaults</label>
        <div className="flex flex-wrap gap-2">
          <select aria-label="Default character class" value={context.draft.className}
            onChange={e=>context.handleClassChange(e.target.value)}
            className="rounded-md bg-[#11141B] px-3 py-2 text-sm">
            {BUILDER_CLASSES.map(c=><option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
          <button type="button" onClick={()=>{
            const defaults=createClassDefaultDraft(context.draft.className, context.draft.level);
            context.setDraft({...defaults,name:context.draft.name,faction:context.draft.faction});
            context.setStep(5);
          }} className="rounded-md bg-[#D4A24C] text-[#11141B] px-3 py-2 text-xs font-semibold">Use class defaults</button>
        </div>
        <p className="text-xs text-[#9CA3AF]">Fill recommended choices, then review and confirm. You can edit any selection before creating the character.</p>
      </div>
  );
}
