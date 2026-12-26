import { supportMark } from '../lib/optionSupport';
import { BUILDER_ANCESTRIES, BUILDER_BACKGROUNDS } from '../lib/pf2eBuilderData';
import { AncestryNaturalChoiceFields } from './AncestryNaturalChoiceFields';
import type { CharacterBuilderViewContext } from './CharacterBuilder';

export function CharacterBuilderIdentityStep({context}: {context:CharacterBuilderViewContext}) {
  const { draft, setDraft, selectedAncestry, selectedBackground, heritageMagic, heritageTradition, heritageCantrips, handleAncestryChange, handleBackgroundChange } = context;
  return (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Character Name</label>
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    placeholder={`e.g. Kaelen of Absalom (${draft.ancestryName} ${draft.className})`}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#D4A24C]"
                  />
                </div>
                {!context.editing && <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Starting Level (1–20)</label>
                  <select
                    value={draft.level}
                    onChange={(e) => setDraft({ ...draft, level: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] tabular-nums"
                  >
                    {Array.from({ length: 20 }, (_, i) => i + 1).map((lvl) => (
                      <option key={lvl} value={lvl}>
                        Level {lvl}
                      </option>
                    ))}
                  </select>
                </div>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Ancestry</label>
                  <select
                    value={draft.ancestryName}
                    onChange={(e) => handleAncestryChange(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {BUILDER_ANCESTRIES.map((a) => (
                      <option key={a.name} value={a.name}>
                        {supportMark('ancestry',a.name)}{a.name} ({a.hp} HP · {a.speedFt} ft{a.rarity&&a.rarity!=='common'?` · ${a.rarity}`:''})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Heritage</label>
                  <select
                    value={draft.heritageName}
                    onChange={(e) => setDraft({ ...draft, heritageName: e.target.value, heritageMagic: undefined, versatileChoices:undefined, ancestryFeatAnswers:undefined, heritageSkillChoice: undefined })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {selectedAncestry.heritages.map((h) => (
                      <option key={h.name} value={h.name}>
                        {supportMark('heritage',h.name)}{h.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-[#9CA3AF] mt-1">
                    {selectedAncestry.heritages.find((h) => h.name === draft.heritageName)?.note}
                  </p>
                  {!!selectedAncestry.manualReview?.length&&<p className="text-xs text-[#E5B85C] mt-2">Ancestry features require mechanical review: {selectedAncestry.manualReview.join('; ')}. Some may already be partially automated.</p>}
                  {selectedAncestry.rarity&&selectedAncestry.rarity!=='common'&&<p className="text-xs text-[#E5B85C]">Confirm access with your GM.</p>}
                  {heritageMagic&&!heritageMagic.fixed&&<div className="space-y-2 mt-2">
                    {heritageMagic.traditions.length>1&&<label className="block text-xs text-[#B4BAC6]">Innate tradition
                      <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.heritageMagic?.tradition??''} onChange={e=>{
                        const chosen=heritageMagic.traditions.find(t=>t===e.target.value);
                        setDraft(prev=>({...prev,heritageMagic:{tradition:chosen}}));
                      }}><option value="">Choose tradition</option>{heritageMagic.traditions.map(t=><option key={t} value={t}>{t}</option>)}</select>
                    </label>}
                    <label className="block text-xs text-[#B4BAC6]">Innate cantrip
                      <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" disabled={!heritageTradition} value={draft.heritageMagic?.cantrip??''} onChange={e=>setDraft(prev=>({...prev,heritageMagic:{tradition:heritageTradition,cantrip:e.target.value}}))}>
                        <option value="">Choose cantrip</option>{heritageCantrips.map(s=><option key={s.n} value={s.n}>{supportMark('spell',s.n)}{s.n}</option>)}
                      </select>
                    </label>
                  </div>}
                  <div className="mt-2 space-y-2"><AncestryNaturalChoiceFields context={context} part="heritage"/></div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Background</label>
                <select
                  value={draft.backgroundName}
                  onChange={(e) => handleBackgroundChange(e.target.value)}
                  className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                >
                  {BUILDER_BACKGROUNDS.map((b) => (
                    <option key={b.name} value={b.name}>
                      {supportMark('background',b.name)}{b.name} — {b.trainedSkill.toUpperCase()} &amp; {b.bonusFeat}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#9CA3AF] mt-1">
                  {selectedBackground.summary} Grants Trained in {selectedBackground.trainedSkill}, {selectedBackground.loreName}, and {selectedBackground.bonusFeat}.
                </p>
              </div>

            </div>
  );
}
