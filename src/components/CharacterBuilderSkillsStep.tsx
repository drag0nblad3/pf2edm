import {commanderExpansionOptions,TACTICAL_EXPANSION} from '../lib/commanderTactics';
import { freeArchetypeRestriction } from '../lib/rules/core/campaignArchetypePolicy';
import {createdDevotionOptions} from '../lib/archetypeLevelFourExistingGrants';
import {supportMark} from '../lib/optionSupport';
import {SupportDot} from './SupportMark';
import {pirateTrainingGrant,pirateTrainingChildOptions,projectPirateTrainingChoice} from '../lib/pirateTraining';
import {AncestryNaturalChoiceFields} from './AncestryNaturalChoiceFields';
import { Check, Plus, X } from 'lucide-react';
import type { SkillKey } from '../types/pf2e';
import { ALL_SKILLS, formatMod } from '../lib/pf2eRules';
import { rogueSkillRanksThrough, ROGUE_MASTERMIND_SKILLS } from '../lib/pf2eBuilderData';
import { DedicationChoicesPanel } from './DedicationChoicesPanel';
import { elementalEvolutionOptions } from '../lib/playerRules';
import { canonicalFeatName } from '../lib/rulesFilter';
import { DRUID_ORDERS } from '../lib/classFeatSlots';
import { hasNativeAncestryFeat, ancestryFeatCantripOptions } from '../lib/ancestryFeatEffects';
import { fixedHeritageFeats } from '../lib/ancestryHeritageRules';
import { REVIEWED_GENERAL_FEATS } from '../lib/generalFeatSlots';
import {assuranceSkill} from '../lib/rules/exploration/medicineFeats';
import {loreAssuranceChoice,loreIdentity,CRAFT_SPECIALTIES,TERRAIN_STALKER_TYPES,terrainStalkerChoice} from '../lib/rules/exploration/skillTrainingFeats';
import { FeatBrowser } from './RulesBrowser';
import type { CharacterBuilderViewContext } from './CharacterBuilder';

export function CharacterBuilderSkillsStep({context}: {context:CharacterBuilderViewContext}) {
  const { freeArchetype, QUICK_GENERAL_FEATS, isArchetypeFeat, isDedicationFeat, step, draft, setDraft, faError, setFaError, showFeatBrowser, setShowFeatBrowser, showFaBrowser, setShowFaBrowser, selectedBackground, selectedClass, tradition, liveMods, livePreview, dedicationPreview, builderCtx, bonusSkillFeatOptions, generalAudit, ancestryAudit, slotAudit, heritageMagic, activeAncestryMagic, generalTrainingActive, obsessionActive, trainingOptions, order, exploration, ancestrySkills, maxExtraTrainedSkills, lockedSkills, extraTrainedCount, toggleSkill, featError, selectionIssue, toggleFeat, handleAddCustomFeat, faSlots, faFeats, archetypeAudit, handleAddFreeArchetypeFeat, handleRemoveFreeArchetypeFeat } = context;
  return (<>
          {/* STEP 3: Skills & Feats */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#E5B85C]">
                    Trained Skills ({extraTrainedCount} / {maxExtraTrainedSkills} Free Picks Used)
                  </span>
                  <span className="text-[11px] text-[#9CA3AF]">Granted skills auto-locked</span>
                </div>
                {selectedClass.name==='Rogue'&&draft.subclassName==='Mastermind Racket'&&<label className="block text-xs mb-2 text-[#B4BAC6]">
                  Mastermind knowledge skill
                  <select value={draft.rogueMastermindSkill??'arcana'} onChange={e=>setDraft(prev=>({...prev,rogueMastermindSkill:e.target.value as typeof ROGUE_MASTERMIND_SKILLS[number]}))} className="w-full mt-1 px-2 py-2 rounded border border-white/15 bg-[#11141B] capitalize">
                    {ROGUE_MASTERMIND_SKILLS.map(k=><option key={k} value={k}>{k}</option>)}
                  </select>
                </label>}
                {ancestrySkills.skilled&&<label className="block text-xs text-[#B4BAC6] mb-2">{draft.heritageName} — trained skill
                  <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.heritageSkillChoice??''} onChange={e=>{
                    const key=ALL_SKILLS.find(s=>s.key===e.target.value)?.key;
                    setDraft(prev=>({...prev,heritageSkillChoice:key,naturalSkillChoices:prev.naturalSkillChoices?.filter(k=>k!==key)}));
                  }}><option value="">Choose skill</option>{ancestrySkills.heritageOptions.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}</select>
                </label>}
                {ancestrySkills.natural&&<div className="mb-2 space-y-1">
                  <p className="text-xs text-[#B4BAC6]">Natural Skill — choose two distinct trained skills ({ancestrySkills.naturalChoices.length}/2)</p>
                  <div className="grid grid-cols-2 gap-1">{ancestrySkills.naturalOptions.map(s=>{
                    const active=ancestrySkills.naturalChoices.includes(s.key);
                    return <button key={s.key} type="button" disabled={!active&&ancestrySkills.naturalChoices.length>=2}
                      onClick={()=>setDraft(prev=>({...prev,naturalSkillChoices:active?ancestrySkills.naturalChoices.filter(k=>k!==s.key):[...ancestrySkills.naturalChoices,s.key]}))}
                      className={`px-2 py-2 rounded border text-xs ${active?'bg-[#62C38E]/15 border-[#62C38E]/40':'bg-[#11141B] border-white/10'}`}>{s.label}</button>;
                  })}</div>
                </div>}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {ALL_SKILLS.map((sk) => {
                    const isLocked = lockedSkills.has(sk.key);
                    const isTrained = livePreview.skills[sk.key].profRank>0;
                    const mod = livePreview.skills[sk.key].modifier;
                    return (
                      <button
                        key={sk.key}
                        type="button"
                        disabled={isLocked}
                        aria-pressed={isTrained}
                        data-builder-skill={sk.key}
                        onClick={() => toggleSkill(sk.key)}
                        className={`px-2.5 py-2 min-h-[40px] rounded border text-xs flex items-center justify-between transition-colors ${
                          isLocked
                            ? 'bg-[#62C38E]/15 border-[#62C38E]/40 text-[#62C38E]'
                            : isTrained
                            ? 'bg-[#D4A24C]/20 border-[#D4A24C]/60 text-[#F3F4F6]'
                            : 'bg-[#11141B] border-white/10 text-[#9CA3AF] hover:border-white/25'
                        }`}
                      >
                        <span className="truncate">{sk.label}</span>
                        <span className="font-mono tabular-nums ml-1">{formatMod(mod)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedClass.name==='Rogue'&&draft.level>=2&&<div className="space-y-2 border-t border-white/10 pt-2">
                <p className="text-xs font-semibold text-[#E5B85C]">Rogue skill increases</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Array.from({length:Math.min(20,draft.level)-1},(_,i)=>{
                    const level=i+2,ranks=rogueSkillRanksThrough(draft,level-1,lockedSkills,maxExtraTrainedSkills),cap=level>=15?8:level>=7?6:4;
                    const pick=draft.rogueSkillIncreases?.[i]??'';
                    return <label key={level} className="text-xs text-[#B4BAC6]">Level {level}
                      <select value={pick} onChange={e=>setDraft(prev=>{
                        const choices=Array.from({length:Math.max(i+1,prev.rogueSkillIncreases?.length??0)},(_,j)=>prev.rogueSkillIncreases?.[j]??'');
                        choices[i]=e.target.value as SkillKey|'';
                        return {...prev,rogueSkillIncreases:choices};
                      })} className="block w-full mt-1 px-2 py-2 rounded border border-white/15 bg-[#11141B]">
                        <option value="">Choose skill increase</option>
                        {ALL_SKILLS.map(sk=><option key={sk.key} value={sk.key} disabled={ranks[sk.key]>=cap}>{sk.label} ({['U','T','E','M','L'][ranks[sk.key]/2]} → {ranks[sk.key]<cap?['U','T','E','M','L'][ranks[sk.key]/2+1]:'max'})</option>)}
                      </select>
                    </label>;
                  })}
                </div>
              </div>}
              <div className="pt-2 border-t border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#E5B85C]">
                    Class, General &amp; Skill Feats
                  </span>
                  <span className="text-[11px] text-[#9CA3AF] tabular-nums">
                    {draft.selectedFeats.length} selected + {selectedClass.autoFeats.length + 1} automatic
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Array.from(new Set([...selectedClass.recommendedFeats, ...QUICK_GENERAL_FEATS])).map((featName) => {
                    const active = draft.selectedFeats.includes(featName);
                    const issue = active ? null : selectionIssue(featName);
                    return (
                      <button
                        key={featName}
                        type="button"
                        onClick={() => toggleFeat(featName)}
                        disabled={Boolean(issue)}
                        title={issue ?? undefined}
                        aria-label={issue ? `${featName}: ${issue}` : featName}
                        className={`px-3 py-2.5 min-h-[44px] rounded-md border text-left text-xs flex items-center justify-between transition-colors ${
                          active
                            ? 'bg-[#D4A24C]/20 border-[#D4A24C] text-[#F3F4F6] font-semibold'
                            : 'bg-[#11141B] border-white/10 text-[#B4BAC6] hover:border-white/25'
                        }`}
                      >
                        <span><SupportDot kind="feat" name={featName}/> {featName}{issue && <span className="block text-[10px] text-[#9CA3AF]">{issue}</span>}</span>
                        {active && <Check className="w-3.5 h-3.5 text-[#E5B85C] shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {order && draft.level>=2 && draft.level<=3 && draft.selectedFeats.some(n=>canonicalFeatName(n)==='order explorer') && <label className="block text-xs text-[#B4BAC6]">
                  Order Explorer — choose another order
                  <select value={draft.druidExploredOrder??''} onChange={e=>setDraft(prev=>({...prev,druidExploredOrder:e.target.value||undefined}))}
                    className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]">
                    <option value="">Choose an order</option>
                    {Object.entries(DRUID_ORDERS).filter(([name])=>name!==draft.subclassName).map(([name,o])=><option key={name} value={name}>{supportMark('subclass',name)}{name} — {o.feat}</option>)}
                  </select>
                  {exploration?<span className="block mt-1">Grants {exploration.order.feat} and order membership, not the initial skill or order spell.</span>:<span className="block mt-1 text-[#E5B85C]">A valid other order and available level-2 class feat slot are required.</span>}
                </label>}
                <div className="space-y-2 rounded-md border border-white/10 p-2">
                  <p className="text-xs text-[#B4BAC6]">General feat slots: {generalAudit.used} / {generalAudit.slots.length} assigned</p>
                  {generalAudit.slots.map(slot => (
                    <label key={slot.label} className="block text-xs text-[#B4BAC6]">
                      {slot.label} — exact reviewed source (optional)
                      <select value={draft.reviewedGeneralChoices?.find(p=>p.slotLabel===slot.label)?.documentId??''}
                        onChange={e=>{const id=e.target.value;setDraft(prev=>({...prev,reviewedGeneralChoices:[...(prev.reviewedGeneralChoices??[]).filter(p=>p.slotLabel!==slot.label),...(id?[{slotLabel:slot.label,documentId:id}]:[])]}));}}
                        className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]">
                        <option value="">Ordinary general pick / empty</option>
                        {REVIEWED_GENERAL_FEATS.filter(f=>f.level<=slot.level).map(f=><option key={f.documentId} value={f.documentId}>{supportMark('feat',f.name)}{f.name} — Player Core</option>)}
                      </select>
                    </label>
                  ))}
                  {generalAudit.unmatched.length>0&&<p role="alert" className="text-xs text-[#E5B85C]">No eligible general feat slot for: {generalAudit.unmatched.join(', ')}.</p>}
                </div>
                {generalTrainingActive&&<label className="block text-xs text-[#B4BAC6]">General Training — bonus 1st-level general feat (prerequisite-free choices)
                  <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.generalTrainingChoice??''} onChange={e=>setDraft(prev=>({...prev,generalTrainingChoice:e.target.value}))}>
                    <option value="">Choose bonus feat</option>{trainingOptions.map(f=><option key={f.n} value={f.n}>{supportMark('feat',f.n)}{f.n}</option>)}
                  </select>
                </label>}
                {ancestrySkills.chosen.map(grant=><label key={grant.sourceId} className="block text-xs text-[#B4BAC6] mb-2">{grant.feat} — trained skill
                  <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={grant.choice??''} onChange={e=>{
                    const key=grant.options.find(s=>s.key===e.target.value)?.key;
                    setDraft(prev=>{const choices={...prev.ancestrySkillChoices};if(key)choices[grant.sourceId]=key;else delete choices[grant.sourceId];return {...prev,ancestrySkillChoices:choices};});
                  }}><option value="">Choose skill</option>{grant.options.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}</select>
                </label>)}
                <AncestryNaturalChoiceFields context={context}/>
                {obsessionActive&&<label className="block text-xs text-[#B4BAC6]">Gnome Obsession — new Lore topic
                  <input className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.gnomeObsessionLore??''}
                    onChange={e=>setDraft(prev=>({...prev,gnomeObsessionLore:e.target.value}))} maxLength={65} placeholder="e.g. Clockwork Lore" />
                  <span className="block mt-1">Grants Additional Lore and Assurance for this topic. Choose a new, GM-approved Lore subcategory; Assurance and one-day retraining require adjudication.</span>
                </label>}
                {activeAncestryMagic.map(n=><label key={n} className="block text-xs text-[#B4BAC6]">{n} — innate cantrip
                  <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.ancestryMagicChoices?.[n]??''} onChange={e=>setDraft(prev=>({...prev,ancestryMagicChoices:{...prev.ancestryMagicChoices,[n]:e.target.value}}))}>
                    <option value="">Choose cantrip</option>{ancestryFeatCantripOptions(n,draft.ancestryName,draft.heritageName,draft.heritageMagic).map(s=><option key={s.n} value={s.n}>{supportMark('spell',s.n)}{s.n}</option>)}
                  </select>
                </label>)}
                {fixedHeritageFeats(draft.ancestryName,draft.heritageName).length>0&&<p className="text-xs text-[#B4BAC6]">Heritage grants: {fixedHeritageFeats(draft.ancestryName,draft.heritageName).join(', ')}.</p>}
                <p className="text-[11px] text-[#9CA3AF]">Ancestry feat slots: {ancestryAudit.used} / {ancestryAudit.slots.length} assigned.</p>
                {ancestryAudit.unmatched.length>0&&<p role="alert" className="text-xs text-[#E5B85C]">No eligible ancestry feat slot for: {ancestryAudit.unmatched.join(', ')}.</p>}
                <label className="block text-xs text-[#B4BAC6]">Assurance — choose a trained skill
                  <select value="" onChange={e=>{if(e.target.value)handleAddCustomFeat('Assurance ('+e.target.value+')');}}
                    className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]">
                    <option value="">Select a skill</option>
                    {ALL_SKILLS.filter(s=>(draft.trainedSkills.includes(s.key)||lockedSkills.has(s.key))&&!draft.selectedFeats.some(f=>assuranceSkill(f)===s.key)).map(s=><option key={s.key} value={s.label}>{s.label}</option>)}
                    {!draft.selectedFeats.some(f=>loreAssuranceChoice(f)===loreIdentity(selectedBackground.loreName))&&<option value={loreIdentity(selectedBackground.loreName)+' Lore'}>{selectedBackground.loreName}</option>}
                  </select>
                </label>
                <label className="block text-xs text-[#B4BAC6]">Skill Training — choose an untrained skill (Intelligence +1)
                  <select value="" disabled={liveMods.int<1} onChange={e=>{if(e.target.value)handleAddCustomFeat('Skill Training ('+e.target.value+')');}} className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]">
                    <option value="">Select a skill</option>{ALL_SKILLS.filter(s=>(builderCtx.skills[s.key]??0)===0).map(s=><option key={s.key} value={s.label}>{s.label}</option>)}
                  </select>
                </label>
                <label className="block text-xs text-[#B4BAC6]">Specialty Crafting — choose a specialty (trained Crafting)
                  <select value="" disabled={(builderCtx.skills.crafting??0)<2||draft.selectedFeats.some(f=>canonicalFeatName(f)==='specialty crafting')} onChange={e=>{if(e.target.value)handleAddCustomFeat('Specialty Crafting ('+e.target.value+')');}} className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]">
                    <option value="">Select a specialty</option>{CRAFT_SPECIALTIES.map(s=><option key={s} value={s}>{s[0].toUpperCase()+s.slice(1)}</option>)}
                  </select>
                  <span className="block mt-1">Reviewed mundane gear receives its crafting bonus automatically; other projects remain manual.</span>
                </label>
                <label className="block text-xs text-[#B4BAC6]">Terrain Stalker — choose difficult terrain (trained Stealth)
                  <select value="" disabled={(builderCtx.skills.stealth??0)<2} onChange={e=>{if(e.target.value)handleAddCustomFeat('Terrain Stalker ('+e.target.value+')');}} className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]">
                    <option value="">Select terrain</option>{TERRAIN_STALKER_TYPES.filter(t=>!draft.selectedFeats.some(f=>terrainStalkerChoice(f)===t)).map(t=><option key={t} value={t}>{t[0].toUpperCase()+t.slice(1)}</option>)}
                  </select>
                </label>
                <p className="text-[11px] text-[#9CA3AF]">For Additional Lore, enter a specific field using the custom feat field (e.g. Additional Lore (Sailing)).</p>
                <p className="text-[11px] text-[#9CA3AF]">Skill feat slots: {generalAudit.skillUsed} / {generalAudit.skillSlots.length} assigned (background grant separate).</p>
                {generalAudit.skillUnmatched.length > 0 && <p role="alert" className="text-xs text-[#E5B85C]">No eligible skill or general feat slot for: {generalAudit.skillUnmatched.join(', ')}. Restricted bonus slots require a known associated skill.</p>}
                <p className="text-[11px] text-[#9CA3AF]">Class feat slots: {slotAudit.used} / {slotAudit.slots.length} assigned (including modeled bonus slots).</p>
                {slotAudit.unmatched.length > 0 && <p role="alert" className="text-xs text-[#E5B85C]">No eligible class feat slot for: {slotAudit.unmatched.join(', ')}. Remove excess picks or verify an additional GM-approved grant.</p>}
                {featError && <p role="alert" className="text-xs text-[#E26A66]">{featError}</p>}
                {draft.className==='Commander'&&draft.selectedFeats.some(f=>canonicalFeatName(f)==='tactical expansion')&&<label className="block text-xs">Tactical Expansion: choose two additional tactics
                  <select className="w-full bg-[#11141B] border border-white/15 rounded p-2" value={draft.commanderExpansionChoice??''} onChange={e=>setDraft(prev=>({...prev,commanderExpansionChoice:e.target.value}))}>
                    <option value="">Choose tactics</option>{commanderExpansionOptions({...livePreview,feats:livePreview.feats.filter(f=>f.publishedFeatSourceId!==TACTICAL_EXPANSION)}).map(pair=><option key={pair} value={pair}>{pair}</option>)}
                  </select></label>}
                {draft.className==='Barbarian'&&draft.selectedFeats.some(f=>canonicalFeatName(f)==='elemental evolution')&&<label className="block text-xs">Elemental Evolution damage type<select className="block w-full rounded border bg-[#11141B] p-2" value={draft.elementalEvolutionDamage??''} onChange={e=>setDraft(prev=>({...prev,elementalEvolutionDamage:e.target.value}))}><option value="">Choose an additional damage type</option>{elementalEvolutionOptions(draft.subclassName).map(t=><option key={t} value={t}>{t}</option>)}</select></label>}
                {/* Selected feats that aren't in the quick-pick list */}
                {draft.selectedFeats.filter((f) => !selectedClass.recommendedFeats.includes(f) && !QUICK_GENERAL_FEATS.includes(f)).length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {draft.selectedFeats
                      .filter((f) => !selectedClass.recommendedFeats.includes(f) && !QUICK_GENERAL_FEATS.includes(f))
                      .map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => toggleFeat(f)}
                          title="Remove"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-md border border-[#D4A24C] bg-[#D4A24C]/20 text-xs text-[#F3F4F6]"
                        >
                          <SupportDot kind="feat" name={f}/> {f} <X className="w-3 h-3" />
                        </button>
                      ))}
                  </div>
                )}

                {/* Find any feat from the bundled compendium */}
                {showFeatBrowser ? (
                  <FeatBrowser
                    title="Feat browser"
                    context={builderCtx}
                    preset={{ source: 'core', rarities: ['common'] }}
                    pickedNames={draft.selectedFeats}
                    onPick={(f) => handleAddCustomFeat(f.n)}
                    onClose={() => setShowFeatBrowser(false)}
                  />
                ) : (
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowFeatBrowser(true)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[42px] rounded-md bg-white/10 hover:bg-white/15 text-xs font-medium text-[#F3F4F6]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Browse &amp; filter all feats (search, type, traits, actions, prerequisites)</span>
                    </button>
                  </div>
                )}
              </div>

              {freeArchetype && (
                <div className="pt-2 border-t border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#E5B85C]">Free Archetype Feats</span>
                    <span className="text-[11px] text-[#9CA3AF] tabular-nums">
                      {faFeats.length} / {faSlots} slots
                    </span>
                  </div>
                  {faSlots === 0 ? (
                    <p className="text-[11px] text-[#9CA3AF]">Your first free archetype slot opens at level 2.</p>
                  ) : (
                    <>
                      {archetypeAudit.blocked.map((p) => <p key={'blocked-'+p.route+p.index} role="alert" className="text-xs text-[#E26A66]">{p.name} ({p.route === 'free' ? 'Free Archetype' : 'class feat'}): {p.reasons.join('; ')} — not applied.</p>)}
                      {archetypeAudit.review.map((p) => <p key={'review-'+p.route+p.index} className="text-xs text-[#E5B85C]">{p.name}: {p.reasons.join('; ')} (verify manually)</p>)}
                      <div className="space-y-1.5">
                        {faFeats.map((fn, idx) => (
                          <div
                            key={`${fn}-${idx}`}
                            className="flex items-center justify-between gap-2 rounded-md border border-[#D4A24C]/40 bg-[#D4A24C]/10 px-3 py-2 text-xs"
                          >
                            <span className="text-[#F3F4F6]">
                              <span className="text-[#9CA3AF] tabular-nums mr-2">Lvl {(idx + 1) * 2}</span>
                              <SupportDot kind="feat" name={fn}/> {fn}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveFreeArchetypeFeat(idx)}
                              className="p-1 text-[#9CA3AF] hover:text-[#E26A66]"
                              title="Remove"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                      {faFeats.length < faSlots &&
                        (showFaBrowser ? (
                          <FeatBrowser
                            key={faFeats.length}
                            title={
                              faFeats.length === 0
                                ? 'Free archetype: pick a dedication'
                                : `Free archetype slot, level ${(faFeats.length + 1) * 2}`
                            }
                            context={builderCtx}
                            preset={{ kinds: ['archetype'], source: 'core', rarities: ['common'] }}
                            lockedKinds
                            slotLevel={(faFeats.length + 1) * 2}
                            ignoreDedicationLock={faFeats.length === 0}
                            freeArchetype={freeArchetype}
                            poolFilter={(feat) => !freeArchetypeRestriction(feat.n, freeArchetype) &&
                              (faFeats.length === 0 && !archetypeAudit.accepted.some((p) => p.route === 'class' && / dedication$/i.test(p.name)) ? isDedicationFeat(feat) : isArchetypeFeat(feat))}
                            pickedNames={faFeats}
                            onPick={(f) => handleAddFreeArchetypeFeat(f.n)}
                            onClose={() => setShowFaBrowser(false)}
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setShowFaBrowser(true);
                              setFaError(null);
                            }}
                            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[42px] rounded-md bg-white/10 hover:bg-white/15 text-xs font-medium text-[#F3F4F6]"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>
                              {faFeats.length === 0
                                ? 'Choose a dedication'
                                : `Choose the level ${(faFeats.length + 1) * 2} archetype feat`}
                            </span>
                          </button>
                        ))}
                      {faError && <p className="text-[11px] text-[#E26A66]">{faError}</p>}
                    </>
                  )}
                </div>
              )}

              {createdDevotionOptions(livePreview).length > 0 && (
                <label className="block text-xs text-[#E5B85C]">
                  Devout Magic — devotion spell your deity allows
                  <select className="w-full px-3 py-2 mt-1 rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                    value={livePreview.feats.find(f=>f.name==='Devout Magic')?.extra ?? ''}
                    onChange={e=>{const option=e.target.value;setDraft(prev=>({...prev,dedicationChoices:{...prev.dedicationChoices,'Devout Magic':{option}}}));}}>
                    {createdDevotionOptions(livePreview).map(name=><option key={name} value={name}>{supportMark('spell',name)}{name}</option>)}
                  </select>
                </label>
              )}
              {pirateTrainingGrant(livePreview) && (
                <label className="block text-xs text-[#E5B85C]">
                  Pirate Combat Training — bonus skill feat
                  <select className="w-full px-3 py-2 mt-1 rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                    value={pirateTrainingGrant(livePreview)?.feat.extra ?? ''}
                    onChange={e=>{const feat=e.target.value||undefined;setDraft(prev=>({...prev,dedicationChoices:{...prev.dedicationChoices,'Pirate Combat Training':{feat}}}));}}>
                    <option value="">Choose a bonus skill feat</option>
                    {pirateTrainingChildOptions(livePreview).filter(choice=>{
                      // The preview already contains the previous granted child;
                      // remove only that generated record when testing a replacement.
                      const owner={...livePreview,feats:livePreview.feats.filter(f=>f.slot!=='Granted by Pirate Combat Training')};
                      return !!projectPirateTrainingChoice(owner,choice);
                    }).map(choice=><option key={choice} value={choice}>{supportMark('feat',choice)}{choice}</option>)}
                  </select>
                </label>
              )}
              {dedicationPreview && dedicationPreview.applied.length > 0 && (
                <DedicationChoicesPanel
                  result={dedicationPreview}
                  skillFeatOptions={bonusSkillFeatOptions}
                  choices={draft.dedicationChoices ?? {}}
                  onChange={(dedicationChoices) => setDraft((prev) => ({ ...prev, dedicationChoices }))}
                />
              )}
            </div>
          )}
  </>);
}
