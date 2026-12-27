import type { SkillKey } from '../types/pf2e';
import { ALL_SKILLS, formatMod } from '../lib/pf2eRules';
import { rogueSkillRanksThrough, ROGUE_MASTERMIND_SKILLS } from '../lib/pf2eBuilderData';
import { skillIncreaseCap, skillIncreaseRanks } from '../lib/builderSkillIncreases';
import { BuilderLanguagePicker } from './BuilderLanguagePicker';
import { SkillKitOffers } from './SkillKitOffers';
import { offeredSkillKits } from '../lib/skillKits';
import type { CharacterBuilderViewContext } from './CharacterBuilder';

const RANKS=['untrained','trained','expert','master','legendary'];

export function CharacterBuilderSkillsStep({context}: {context:CharacterBuilderViewContext}) {
  const { draft, setDraft, selectedClass, livePreview, ancestrySkills, maxExtraTrainedSkills, lockedSkills, extraTrainedCount, toggleSkill, startingSkills, heritageExpertSkill, skillIncreaseSlots } = context;
  return (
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
              {skillIncreaseSlots.length>0&&<div className="space-y-2 border-t border-white/10 pt-3">
                <p className="text-xs font-semibold text-[#E5B85C]">Skill increases</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">{skillIncreaseSlots.map(slot=>{
                  const {ranks}=skillIncreaseRanks(draft,startingSkills,heritageExpertSkill,slot.id),cap=skillIncreaseCap(slot.level);
                  return <label key={slot.id} className="text-xs text-[#B4BAC6]">{slot.label}
                    <select value={draft.skillIncreases?.[slot.id]??''} onChange={e=>{const key=ALL_SKILLS.find(s=>s.key===e.target.value)?.key;setDraft(prev=>{
                      const next={...prev.skillIncreases};if(key)next[slot.id]=key;else delete next[slot.id];return {...prev,skillIncreases:next};});}}
                      className="block w-full mt-1 px-3 py-2 min-h-[44px] rounded-md border border-white/15 bg-[#11141B] text-sm text-[#F3F4F6]">
                      <option value="">Choose a skill</option>
                      {ALL_SKILLS.filter(s=>!slot.only||slot.only.includes(s.key)).map(s=><option key={s.key} value={s.key} disabled={ranks[s.key]>=cap}>{s.label} ({RANKS[ranks[s.key]/2]}{ranks[s.key]<cap?' to '+RANKS[ranks[s.key]/2+1]:', highest at this level'})</option>)}
                    </select>
                  </label>;
                })}</div>
              </div>}
              {!context.editing?.gearChanged&&<SkillKitOffers kits={offeredSkillKits(livePreview)} choices={draft.skillKits} paid={draft.level===1&&draft.startingGearFunding==='personal-15-gp'} onChange={skillKits=>setDraft(prev=>({...prev,skillKits}))}/>}
              <div className="pt-3 border-t border-white/10">
                <BuilderLanguagePicker context={context}/>
              </div>
            </div>
  );
}
