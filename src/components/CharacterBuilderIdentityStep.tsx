import {
  PfsFaction,
  SkillKey,
} from '../types/pf2e';
import {supportMark} from '../lib/optionSupport';
import { ALL_SKILLS } from '../lib/pf2eRules';
import {
  BUILDER_ANCESTRIES,
  BUILDER_BACKGROUNDS,
} from '../lib/pf2eBuilderData';
import {LANGUAGE_ACCESS} from '../data/characterBuilder/languages';
import type { CharacterBuilderViewContext } from './CharacterBuilder';

export function CharacterBuilderIdentityStep({context}: {context:CharacterBuilderViewContext}) {
  const { FACTIONS, step, draft, setDraft, selectedAncestry, selectedBackground, tradition, languagePlan, heritageMagic, heritageTradition, heritageCantrips, lockedSkills, handleAncestryChange, handleBackgroundChange } = context;
  return (<>
          {/* STEP 1: Identity, Ancestry, Background & Story */}
          {step === 1 && (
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
                <div>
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
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Pathfinder Faction</label>
                  <select
                    value={draft.faction}
                    onChange={(e) => setDraft({ ...draft, faction: e.target.value as PfsFaction })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {FACTIONS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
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

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#E5B85C]">Languages — {languagePlan.selected.length}/{Math.min(languagePlan.maximum,languagePlan.options.length)} extra choices</p>
                <p className="text-[11px] text-[#9CA3AF]">Starting: {languagePlan.base.join(', ')}. {languagePlan.ordinaryMaximum} ancestry/Intelligence choices{languagePlan.multilingual?` + ${languagePlan.multilingual} from Multilingual`:''}. In the Inner Sea, Common is Taldane.</p>
                <p className="text-xs text-[#B4BAC6]">Regional familiarity and language exposure (select those your character has; this does not increase the number of languages)</p>
                <div className="flex flex-wrap gap-1">{LANGUAGE_ACCESS.map(a=>{const active=draft.languageAccess?.includes(a.id);return <button type="button" key={a.id} onClick={()=>setDraft(prev=>({...prev,languageAccess:active?(prev.languageAccess??[]).filter(id=>id!==a.id):[...(prev.languageAccess??[]),a.id]}))} className={`px-2 py-1 border rounded text-xs ${active?'bg-[#62C38E]/15 border-[#62C38E]/40':'bg-[#11141B] border-white/10'}`}>{a.label}</button>;})}</div>
                <div className="flex flex-wrap gap-1">{languagePlan.options.map(n=>{
                  const active=languagePlan.selected.includes(n);
                  return <button type="button" key={n} data-builder-language={n} aria-pressed={active} disabled={!languagePlan.selectable.includes(n)}
                    onClick={()=>setDraft(prev=>({...prev,additionalLanguages:active?languagePlan.selected.filter(l=>l!==n):[...languagePlan.selected,n]}))}
                    className={`px-2 py-2 border rounded text-xs ${active?'bg-[#62C38E]/15 border-[#62C38E]/40':'bg-[#11141B] border-white/10'}`}>{n}</button>;
                })}</div>
              </div>

              {/* Story Identity Fields (woven into campaign dialogues & recaps) */}
              {draft.className==='Ranger' && draft.level>=3 && <label className="block text-xs text-[#B4BAC6]">Level 3 skill increase
                <select value={draft.rangerLevelThreeSkill??'survival'} onChange={e=>setDraft(prev=>({...prev,rangerLevelThreeSkill:e.target.value as SkillKey}))} className="block w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15 text-[#F3F4F6]">
                  {ALL_SKILLS.map(sk=><option key={sk.key} value={sk.key}>{sk.label} — {lockedSkills.has(sk.key)||draft.trainedSkills.includes(sk.key)?'Expert':'Trained'}</option>)}
                </select>
              </label>}
              <div className="pt-2 border-t border-white/10 space-y-2.5">
                <div className="text-xs font-semibold text-[#E5B85C]">
                  Appearance &amp; Story Identity (Woven into Chronicle Scenes)
                </div>
                <input
                  type="text"
                  value={draft.physicalDescription}
                  onChange={(e) => setDraft({ ...draft, physicalDescription: e.target.value })}
                  placeholder="Physical description: armor, cloak, scars, Wayfinder, demeanor..."
                  className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#D4A24C]"
                />
                <textarea
                  rows={2}
                  value={draft.backgroundSummary}
                  onChange={(e) => setDraft({ ...draft, backgroundSummary: e.target.value })}
                  placeholder="Short background: where on Golarion they hail from and why they joined the Society..."
                  className="w-full px-3 py-2 rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#D4A24C]"
                />
                <input
                  type="text"
                  value={draft.personalHooks}
                  onChange={(e) => setDraft({ ...draft, personalHooks: e.target.value })}
                  placeholder="Optional personal hooks: rivals, missing mentors, faction secrets..."
                  className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#D4A24C]"
                />
              </div>
            </div>
          )}
  </>);
}
