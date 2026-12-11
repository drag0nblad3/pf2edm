import {
  Wand2,
} from 'lucide-react';
import { formatMod } from '../lib/pf2eRules';
import type { CharacterBuilderViewContext } from './CharacterBuilder';
import { PcSpriteBuilderCard } from './PcSpriteStudioPicker';

export function CharacterBuilderPreview({context}: {context:CharacterBuilderViewContext}) {
  const { ATTRS, draft, liveMods, livePreview, handleClassChange, pcSpriteState } = context;
  return (<>
        {/* Live Character Sheet Preview Rail */}
        <aside className="lg:col-span-4 rounded-xl bg-[#11141B] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-display text-base font-bold text-[#F3F4F6] truncate">
                {livePreview.name}
              </div>
              <div className="text-[11px] text-[#9CA3AF] truncate">
                Lvl {livePreview.level} {livePreview.ancestry} {livePreview.className} · {livePreview.vision} vision
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleClassChange(draft.className)}
              title="Reset stats, gear & spells to recommended class template"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded bg-white/5 hover:bg-white/10 text-[11px] text-[#E5B85C] whitespace-nowrap shrink-0"
            >
              <Wand2 className="w-3 h-3" />
              <span>Recommended</span>
            </button>
          </div>

          <PcSpriteBuilderCard
            livePreview={livePreview}
            selection={pcSpriteState.selection}
            onChange={pcSpriteState.updateSelection}
            onAutoReset={pcSpriteState.resetAuto}
          />

          {/* Live Core Vitals */}
          <div className="grid grid-cols-3 gap-1.5 text-center">
            {[
              { label: 'HP', val: `${livePreview.maxHp}` },
              { label: 'AC', val: `${livePreview.ac}` },
              { label: 'Speed', val: `${livePreview.speedFt} ft` },
              { label: 'Fort', val: formatMod(livePreview.saves.fortitude) },
              { label: 'Ref', val: formatMod(livePreview.saves.reflex) },
              { label: 'Will', val: formatMod(livePreview.saves.will) },
            ].map((st) => (
              <div key={st.label} className="rounded bg-[#1A1F2B] border border-white/5 py-1.5">
                <div className="text-[10px] text-[#9CA3AF]">{st.label}</div>
                <div className="text-sm font-bold text-[#F3F4F6] tabular-nums">{st.val}</div>
              </div>
            ))}
          </div>

          {/* Live Attribute Modifiers */}
          <div className="grid grid-cols-6 gap-1 text-center">
            {ATTRS.map((a) => (
              <div key={a.key} className="rounded bg-[#1A1F2B] py-1">
                <div className="text-[9px] text-[#9CA3AF]">{a.label}</div>
                <div className="text-xs font-mono font-bold text-[#E5B85C] tabular-nums">
                  {formatMod(liveMods[a.key])}
                </div>
              </div>
            ))}
          </div>

          {/* Live Primary Strike & Spell DC */}
          <div className="pt-2 border-t border-white/10 space-y-1 text-xs">
            <div className="flex justify-between text-[#B4BAC6]">
              <span>Perception</span>
              <span className="font-mono text-[#F3F4F6] tabular-nums">{formatMod(livePreview.perception)}</span>
            </div>
            {livePreview.weapons[0] && (
              <div className="flex justify-between text-[#B4BAC6]">
                <span className="truncate mr-2">{livePreview.weapons[0].name}</span>
                <span className="font-mono text-[#E5B85C] tabular-nums shrink-0">
                  {formatMod(livePreview.weapons[0].attackBonus)} ({livePreview.weapons[0].damageDice}d{livePreview.weapons[0].damageDie}
                  {livePreview.weapons[0].damageBonus >= 0
                    ? `+${livePreview.weapons[0].damageBonus}`
                    : livePreview.weapons[0].damageBonus}
                  )
                </span>
              </div>
            )}
            {livePreview.spellcasters[0] && (
              <div className="flex justify-between text-[#B4BAC6]">
                <span>Spell DC / Atk</span>
                <span className="font-mono text-[#62C38E] tabular-nums">
                  DC {livePreview.spellcasters[0].spellDC} / {formatMod(livePreview.spellcasters[0].attackBonus)}
                </span>
              </div>
            )}
          </div>
        </aside>
  </>);
}
