import {companionOptionLabel} from '../lib/companionPresets';
import {supportMark} from '../lib/optionSupport';
import { useState } from 'react';
import { PcSpriteStudioPicker } from './PcSpriteStudioPicker';
import { BuilderCompanionArtPicker } from './BuilderCompanionArtPicker';
import { builderCompanionArtKeys } from '../lib/builderCompanionArt';
import { auditStartingGear } from '../lib/startingGearBudget';
import {
  CompanionKind,
} from '../types/pf2e';
import { formatMod } from '../lib/pf2eRules';
import {
  rangerAnimalCompanionGranted, commanderAnimalCompanionGranted,
  classAnimalCompanionGranted,
  championFaithfulSteedGranted,
} from '../lib/pf2eBuilderData';
import { ANIMAL_COMPANION_PRESETS, EIDOLON_PRESETS } from '../lib/pf2eCompanions';
import type { CharacterBuilderViewContext } from './CharacterBuilder';

export function CharacterBuilderReviewStep({context}: {context:CharacterBuilderViewContext}) {
  const { step, draft, setDraft, selectedClass, livePreview, order, druidCompanionKind, companionKind, secondCompanion } = context;
  const funding=auditStartingGear(livePreview);
  const [showPcGallery,setShowPcGallery]=useState(false);
  const companions=livePreview.companions??[];
  const artKeys=builderCompanionArtKeys(companions);
  const {pcSpriteState,skipSpriteArt,setSkipSpriteArt}=context;
  return (<>
          {/* STEP 5: Companion / Eidolon / Familiar + Final Verification */}
          {step === 5 && (
            <div className="space-y-4">
              <div className="space-y-3">
                <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[#F3F4F6] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedClass.name==='Witch'||classAnimalCompanionGranted(draft)||(order&&draft.level<=3?Boolean(druidCompanionKind):draft.attachCompanion)}
                    disabled={selectedClass.name==='Witch'||classAnimalCompanionGranted(draft)||Boolean(order&&draft.level<=3)}
                    onChange={(e) => setDraft({ ...draft, attachCompanion: e.target.checked })}
                  />
                  <span>Include Animal Companion, Summoner Eidolon, or Familiar</span>
                </label>

                {(selectedClass.name==='Witch'||classAnimalCompanionGranted(draft)||(order&&draft.level<=3?Boolean(druidCompanionKind):draft.attachCompanion)) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    <select
                      value={selectedClass.name==='Witch'?'familiar':classAnimalCompanionGranted(draft)?'animal_companion':companionKind}
                      disabled={selectedClass.name==='Witch'||classAnimalCompanionGranted(draft)||Boolean(druidCompanionKind)}
                      onChange={(e) => {
                        const k = e.target.value as CompanionKind;
                        setDraft((prev) => ({
                          ...prev,
                          companionKind: k,
                          companionSubtype:
                            k === 'eidolon'
                              ? prev.subclassName
                              : k === 'animal_companion'
                              ? ANIMAL_COMPANION_PRESETS[0].subtype
                              : 'Familiar',
                        }));
                      }}
                      className="px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"
                    >
                      <option value="animal_companion" disabled={draft.className==='Ranger'&&draft.level<=3&&!rangerAnimalCompanionGranted(draft)}>Animal Companion</option>
                      <option value="eidolon" disabled={draft.className !== 'Summoner'}>Summoner Eidolon</option>
                      <option value="familiar">Familiar (Tiny Minion)</option>
                    </select>

                    {(classAnimalCompanionGranted(draft)||companionKind !== 'familiar'||secondCompanion) && (
                      <select
                        value={companionKind === 'eidolon' ? draft.subclassName : draft.companionSubtype}
                        disabled={companionKind === 'eidolon'}
                        onChange={(e) => {
                          const sub = e.target.value;
                          const preset = ANIMAL_COMPANION_PRESETS.find((p) => p.subtype === sub);
                          setDraft((prev) => ({
                            ...prev,
                            companionSubtype: sub,
                            companionMount: preset ? preset.isMount : prev.companionMount,
                          }));
                        }}
                        className="px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"
                      >
                        {(!classAnimalCompanionGranted(draft)&&companionKind === 'eidolon' ? EIDOLON_PRESETS : ANIMAL_COMPANION_PRESETS.filter(p=>(p.minLevel??1)<=draft.level&&(!championFaithfulSteedGranted(draft)||p.isMount)&&(!commanderAnimalCompanionGranted(draft)||!/access/i.test(p.note??'')))).map((p) => (
                          <option key={p.subtype} value={p.subtype}>{supportMark('companion',companionOptionLabel(p))}{companionOptionLabel(p)}</option>
                        ))}
                      </select>
                    )}

                    <input
                      type="text"
                      value={draft.companionName}
                      onChange={(e) => setDraft({ ...draft, companionName: e.target.value })}
                      placeholder="Companion Name"
                      className="px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"
                    />

                    {secondCompanion&&<input type="text" value={draft.druidSecondCompanionName??''} onChange={e=>setDraft({...draft,druidSecondCompanionName:e.target.value})} placeholder="Second companion name" className="px-3 py-2 rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"/>}
                    {(classAnimalCompanionGranted(draft)||companionKind === 'animal_companion'||secondCompanion) && (
                      <div className="sm:col-span-3 flex flex-wrap gap-4 text-xs text-[#B4BAC6] pt-1">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={livePreview.companions?.some(c=>c.kind==='animal_companion'&&c.isMature)??false}
                            disabled
                            readOnly
                          />
                          <span>Mature Companion (from a Mature … Companion feat: 1 free Stride/Strike if not Commanded)</span>
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={championFaithfulSteedGranted(draft)||((rangerAnimalCompanionGranted(draft)||commanderAnimalCompanionGranted(draft))?(ANIMAL_COMPANION_PRESETS.find(p=>p.subtype===draft.companionSubtype)?.isMount??false):draft.companionMount)}
                            disabled={classAnimalCompanionGranted(draft)}
                            onChange={(e) => setDraft({ ...draft, companionMount: e.target.checked })}
                          />
                          <span>Mount Trait (Rideable in Combat)</span>
                        </label>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <section className="space-y-2 border-t border-white/10 pt-3">
                <button type="button" aria-expanded={showPcGallery} onClick={()=>setShowPcGallery(v=>!v)} className="px-3 py-2 min-h-[44px] rounded bg-white/5 text-sm text-[#E5B85C]">
                  {showPcGallery?'Close character sprite gallery':'Choose character sprite art'}
                </button>
                {showPcGallery&&<PcSpriteStudioPicker character={{...livePreview,pcSprite:pcSpriteState.selection}} onApply={(url,selection)=>{pcSpriteState.updateSelection(selection,url);setSkipSpriteArt(false);}} onClose={()=>setShowPcGallery(false)}/>}
                <label className="flex items-center gap-2 text-xs text-[#B4BAC6] min-h-[40px]"><input type="checkbox" checked={skipSpriteArt} onChange={e=>setSkipSpriteArt(e.target.checked)}/> Use default token instead of selected character sprite</label>
                {companions.map((comp,i)=><BuilderCompanionArtPicker key={artKeys[i]} companion={comp}
                  onSelect={url=>setDraft(prev=>({...prev,companionSpriteChoices:{...prev.companionSpriteChoices,[artKeys[i]]:url}}))}
                  onReset={()=>setDraft(prev=>{const next={...prev.companionSpriteChoices};delete next[artKeys[i]];return {...prev,companionSpriteChoices:next};})}/>)}
              </section>

              <div className="pt-3 border-t border-white/10 space-y-2 text-xs text-[#B4BAC6]">
                <div className="font-semibold text-[#E5B85C]">Ready to Deploy Summary</div>
                {draft.level===1&&<section className="space-y-2 border border-white/15 rounded p-2">
                  <label className="block">Starting equipment funding<select value={draft.startingGearFunding??'campaign-supplied'} onChange={e=>setDraft({...draft,startingGearFunding:e.target.value==='personal-15-gp'?'personal-15-gp':'campaign-supplied'})} className="block w-full rounded bg-[#11141B] p-2"><option value="campaign-supplied">Campaign-supplied gear (no personal funds inferred)</option><option value="personal-15-gp">Standard level 1 budget — 15 gp</option></select></label>
                  <p>Verified purchases: {funding.spentCopper/100} gp · {funding.remainingCopper>=0?'Remaining '+funding.remainingCopper/100+' gp':'Over budget by '+(-funding.remainingCopper/100)+' gp'}</p>
                  {funding.unresolved.length>0&&<p className="text-amber-300">Unpriced: {funding.unresolved.join(', ')}. Balance cannot be certified.</p>}
                  <p>Wayfinder and recorded class grants are excluded as supplied gear. Campaign-supplied mode preserves existing creation behavior.</p>
                </section>}
                <p>
                  <strong className="text-[#F3F4F6]">{livePreview.name}</strong> — Level {livePreview.level}{' '}
                  {livePreview.ancestry} ({livePreview.heritage}) {livePreview.className}
                  {livePreview.subclass ? ` · ${livePreview.subclass}` : ''} · {livePreview.background} · {livePreview.faction}
                </p>
                <p>
                  Weapons: {livePreview.weapons.map((w) => `${w.name} (${formatMod(w.attackBonus)})`).join(', ')}
                  {livePreview.shield ? ` · Shield: ${livePreview.shield.name}` : ''}
                </p>
                <p>
                  Feats ({livePreview.feats.length}): {livePreview.feats.map((f) => f.name).join(', ')}
                </p>
                {livePreview.companions && livePreview.companions.length > 0 && (
                  <p className="text-[#62C38E]">
                    Partner Attached: {livePreview.companions[0].name} ({livePreview.companions[0].subtype})
                  </p>
                )}
              </div>
            </div>
          )}
  </>);
}
