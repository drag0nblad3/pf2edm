import { ArchetypeRepertoireFields } from './ArchetypeRepertoireFields';
import { createdCasterClassFeatChoices, createdCasterClassFeatOptions } from '../lib/archetypeBasicClassFeats';
import { commanderExpansionOptions, TACTICAL_EXPANSION } from '../lib/commanderTactics';
import { esotericSpellOptions } from '../lib/archetypeDomainInnateFollowups';
import { createdPsiOptions } from '../lib/rules/spellcasting/archetypePsychic';
import { createdBlessingOptions } from '../lib/campaigns/championBlessingAdvancement';
import { createdDevotionOptions } from '../lib/archetypeLevelFourExistingGrants';
import { MERCY, MERCY_OPTIONS } from '../lib/mercyOptions';
import { supportMark } from '../lib/optionSupport';
import { pirateTrainingGrant, pirateTrainingChildOptions, projectPirateTrainingChoice } from '../lib/pirateTraining';
import { AncestryNaturalChoiceFields } from './AncestryNaturalChoiceFields';
import { DedicationChoicesPanel } from './DedicationChoicesPanel';
import { elementalEvolutionOptions } from '../lib/playerRules';
import { canonicalFeatName } from '../lib/rulesFilter';
import { DRUID_ORDERS, auditClassFeatSlots } from '../lib/classFeatSlots';
import { earlierInnateTraditions, ancestryFeatCantripOptions, chosenAncestrySpells } from '../lib/ancestryFeatEffects';
import { WITCH_BASIC_LESSONS, WITCH_ARMAMENTS, type WitchArmament } from '../lib/rules/integration/witchPatrons';
import { RANGER_FAVORED_TERRAINS, validRangerTerrain } from '../lib/rules/integration/rangerTerrain';
import { INITIAL_WARDEN_SPELLS, ADVANCED_WARDEN_SPELLS, rangerAdvancedWardenChoiceCount, selectedRangerAdvancedWardenSpells, rangerWardenChoiceCount, selectedRangerWardenSpells, rangerFavoredTerrainGranted } from '../lib/pf2eBuilderData';
import { BuilderLanguagePicker } from './BuilderLanguagePicker';
import { ChampionDomainField } from './ChampionChoiceFields';
import { DomainFeatFields } from './CharacterBuilderClassFeatures';
import type { FeatTab } from '../lib/characterBuilderSteps';
import type { CharacterBuilderViewContext } from './CharacterBuilder';

/** Which conditions Mercy answers, beside the champion's class feats or Blessed One's archetype feats. */
function MercyField({context,category}:{context:CharacterBuilderViewContext;category:'Class'|'Archetype'}){
  const {livePreview,setDraft}=context,mercy=livePreview.feats.find(f=>f.publishedFeatSourceId===MERCY&&f.category===category);
  return mercy?<label className="block text-xs text-[#E5B85C]">
    Mercy — conditions that Lay on Hands can counteract
    <select className="w-full px-3 py-2 mt-1 rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]" value={mercy.extra??''}
      onChange={e=>{const option=e.target.value;setDraft(prev=>({...prev,dedicationChoices:{...prev.dedicationChoices,Mercy:{option}}}));}}>
      {Object.entries(MERCY_OPTIONS).map(([name,conditions])=><option key={name} value={name}>{name}: {conditions.join(', ')}</option>)}
    </select>
  </label>:null;
}
/** Choices that a feat already taken asks for, shown in that feat's own section. */
export function FeatFollowUps({context,tab}:{context:CharacterBuilderViewContext;tab:FeatTab}){
  switch(tab){
    case 'ancestry':return <AncestryFeatChoices context={context}/>;
    case 'class':return <ClassFeatChoices context={context}/>;
    case 'archetype':return <ArchetypeFeatChoices context={context}/>;
    case 'skill':return context.languagePlan.multilingual>0?<BuilderLanguagePicker context={context}/>:null;
    default:return null;
  }
}

function AncestryFeatChoices({context}:{context:CharacterBuilderViewContext}){
  const { draft, setDraft, ancestrySkills, generalTrainingActive, trainingOptions, obsessionActive, activeAncestryMagic, livePreview } = context;
  return (<>
                {ancestrySkills.natural&&<div className="mb-2 space-y-1">
                  <p className="text-xs text-[#B4BAC6]">Natural Skill — choose two distinct trained skills ({ancestrySkills.naturalChoices.length}/2)</p>
                  <div className="grid grid-cols-2 gap-1">{ancestrySkills.naturalOptions.map(s=>{
                    const active=ancestrySkills.naturalChoices.includes(s.key);
                    return <button key={s.key} type="button" disabled={!active&&ancestrySkills.naturalChoices.length>=2}
                      onClick={()=>setDraft(prev=>({...prev,naturalSkillChoices:active?ancestrySkills.naturalChoices.filter(k=>k!==s.key):[...ancestrySkills.naturalChoices,s.key]}))}
                      className={`px-2 py-2 rounded border text-xs ${active?'bg-[#62C38E]/15 border-[#62C38E]/40':'bg-[#11141B] border-white/10'}`}>{s.label}</button>;
                  })}</div>
                </div>}
                {ancestrySkills.chosen.map(grant=><label key={grant.sourceId} className="block text-xs text-[#B4BAC6] mb-2">{grant.feat} — trained skill
                  <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={grant.choice??''} onChange={e=>{
                    const key=grant.options.find(s=>s.key===e.target.value)?.key;
                    setDraft(prev=>{const choices={...prev.ancestrySkillChoices};if(key)choices[grant.sourceId]=key;else delete choices[grant.sourceId];return {...prev,ancestrySkillChoices:choices};});
                  }}><option value="">Choose skill</option>{grant.options.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}</select>
                </label>)}
                <AncestryNaturalChoiceFields context={context} part="feats"/>
                {generalTrainingActive&&<label className="block text-xs text-[#B4BAC6]">General Training — bonus 1st-level general feat (prerequisite-free choices)
                  <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.generalTrainingChoice??''} onChange={e=>setDraft(prev=>({...prev,generalTrainingChoice:e.target.value}))}>
                    <option value="">Choose bonus feat</option>{trainingOptions.map(f=><option key={f.n} value={f.n}>{supportMark('feat',f.n)}{f.n}</option>)}
                  </select>
                </label>}
                {obsessionActive&&<label className="block text-xs text-[#B4BAC6]">Gnome Obsession — new Lore topic
                  <input className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.gnomeObsessionLore??''}
                    onChange={e=>setDraft(prev=>({...prev,gnomeObsessionLore:e.target.value}))} maxLength={65} placeholder="e.g. Clockwork Lore" />
                  <span className="block mt-1">Grants Additional Lore and Assurance for this topic. Choose a new, GM-approved Lore subcategory; Assurance and one-day retraining require adjudication.</span>
                </label>}
                {activeAncestryMagic.map(n=><label key={n} className="block text-xs text-[#B4BAC6]">{n} — innate {chosenAncestrySpells.some(r=>r.feat===n)?'spell, once a day':'cantrip'}
                  <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.ancestryMagicChoices?.[n]??''} onChange={e=>setDraft(prev=>({...prev,ancestryMagicChoices:{...prev.ancestryMagicChoices,[n]:e.target.value}}))}>
                    <option value="">{chosenAncestrySpells.some(r=>r.feat===n)?'Choose spell':'Choose cantrip'}</option>{ancestryFeatCantripOptions(n,draft.ancestryName,draft.heritageName,draft.heritageMagic,earlierInnateTraditions(livePreview,n)).map(s=><option key={s.n} value={s.n}>{supportMark('spell',s.n)}{s.n}</option>)}
                  </select>
                </label>)}
  </>);
}

function ClassFeatChoices({context}:{context:CharacterBuilderViewContext}){
  const { draft, setDraft, selectedClass, livePreview, order, exploration, patron, basicLesson, toggleInList } = context;
  return (<>
                {order && draft.level>=2 && draft.level<=3 && draft.selectedFeats.some(n=>canonicalFeatName(n)==='order explorer') && <label className="block text-xs text-[#B4BAC6]">
                  Order Explorer — choose another order
                  <select value={draft.druidExploredOrder??''} onChange={e=>setDraft(prev=>({...prev,druidExploredOrder:e.target.value||undefined}))}
                    className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]">
                    <option value="">Choose an order</option>
                    {Object.entries(DRUID_ORDERS).filter(([name])=>name!==draft.subclassName).map(([name,o])=><option key={name} value={name}>{supportMark('subclass',name)}{name} — {o.feat}</option>)}
                  </select>
                  {exploration?<span className="block mt-1">Grants {exploration.order.feat} and order membership, not the initial skill or order spell.</span>:<span className="block mt-1 text-[#E5B85C]">A valid other order and available level-2 class feat slot are required.</span>}
                </label>}
                {selectedClass.name==='Bard'&&draft.level>=2&&draft.selectedFeats.some(n=>canonicalFeatName(n)==='multifarious muse')&&<div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Multifarious Muse</label>
                  <select value={draft.bardAdditionalMuse??''} onChange={e=>setDraft(prev=>({...prev,bardAdditionalMuse:e.target.value||undefined}))} className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]">
                    <option value="">Choose a different muse</option>{selectedClass.subclasses.filter(s=>s!==draft.subclassName).map(s=><option key={s} value={s}>{supportMark('subclass',s)}{s}</option>)}
                  </select><p className="text-xs text-[#9CA3AF]">Grants its 1st-level muse feat and prerequisites, not its bonus repertoire spell.</p>
                </div>}
                <ChampionDomainField draft={draft} setDraft={setDraft}/>
                <MercyField context={context} category="Class"/>
                <DomainFeatFields context={context}/>
              {rangerFavoredTerrainGranted(draft)&&(
 <label className="block text-sm text-[#E5B85C]">Favored terrain
 <select value={draft.rangerFavoredTerrain??''} onChange={e=>{const v=e.target.value;setDraft(prev=>({...prev,rangerFavoredTerrain:validRangerTerrain(v)?v:undefined}));}} className="block w-full mt-1 min-h-[44px] bg-[#11141B] rounded border border-white/15 text-[#F3F4F6] px-2">
 <option value="">Choose terrain</option>{RANGER_FAVORED_TERRAINS.map(t=><option key={t} value={t}>{t.charAt(0).toUpperCase()+t.slice(1)}</option>)}
 </select><span className="text-xs text-[#B4BAC6]">Ignore matching nonmagical difficult terrain on classified maps.</span></label>
 )}
 {draft.className==='Ranger' && rangerWardenChoiceCount(draft)>0 && (
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <p className="text-xs font-semibold text-[#E5B85C]">Initial warden spells ({selectedRangerWardenSpells(draft).length}/{rangerWardenChoiceCount(draft)})</p>
                  <p className="text-xs text-[#9CA3AF]">Primal focus spells use Wisdom.</p>
                  <div className="flex flex-wrap gap-2">{INITIAL_WARDEN_SPELLS.map(name => <button key={name} type="button" aria-pressed={selectedRangerWardenSpells(draft).includes(name)} className={`px-3 py-2 border rounded text-xs ${selectedRangerWardenSpells(draft).includes(name)?'border-[#E5B85C] text-[#E5B85C]':'border-white/15 text-[#B4BAC6]'}`} onClick={()=>setDraft(prev=>({...prev,rangerWardenSpells:toggleInList(selectedRangerWardenSpells(prev),name,rangerWardenChoiceCount(prev))}))}>{name}</button>)}</div>
                  {rangerWardenChoiceCount(draft)<3 && (()=>{const repeated={...draft,selectedFeats:[...draft.selectedFeats,'Initiate Warden']};return rangerWardenChoiceCount(repeated)>rangerWardenChoiceCount(draft)&&!auditClassFeatSlots(repeated).unmatched.length;})() && <button type="button" className="text-xs text-[#E5B85C] underline" onClick={()=>setDraft(prev=>({...prev,selectedFeats:[...prev.selectedFeats,'Initiate Warden']}))}>Take Initiate Warden again using a spare class feat slot</button>}
                  {rangerWardenChoiceCount(draft)>1 && <button type="button" className="block text-xs text-[#B4BAC6] underline" onClick={()=>setDraft(prev=>{const i=prev.selectedFeats.lastIndexOf('Initiate Warden');const next={...prev,selectedFeats:prev.selectedFeats.filter((_,index)=>index!==i)};return {...next,rangerWardenSpells:selectedRangerWardenSpells(next)};})}>Remove one repeated Initiate Warden feat</button>}
                </div>
              )}
              {draft.className==='Ranger' && rangerAdvancedWardenChoiceCount(draft)>0 && (
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <p className="text-xs font-semibold text-[#E5B85C]">Advanced warden spells ({selectedRangerAdvancedWardenSpells(draft).length}/{rangerAdvancedWardenChoiceCount(draft)})</p>
                  <div className="flex flex-wrap gap-2">{ADVANCED_WARDEN_SPELLS.map(name=><button key={name} type="button" aria-pressed={selectedRangerAdvancedWardenSpells(draft).includes(name)} className={`px-3 py-2 border rounded text-xs ${selectedRangerAdvancedWardenSpells(draft).includes(name)?'border-[#E5B85C] text-[#E5B85C]':'border-white/15 text-[#B4BAC6]'}`} onClick={()=>setDraft(prev=>({...prev,rangerAdvancedWardenSpells:toggleInList(selectedRangerAdvancedWardenSpells(prev),name,rangerAdvancedWardenChoiceCount(prev))}))}>{name}</button>)}</div>
                </div>
              )}
                {patron&&<div className="space-y-2 text-xs">
                    {draft.selectedFeats.some(f=>f.toLowerCase().replace(/[’']/g,'')==='witchs armaments')&&<label className="block">Witch's Armaments
                      <select className="w-full bg-[#11141B] border border-white/15 rounded p-2 mt-1" value={draft.witchArmament??'Eldritch Nails'} onChange={e=>setDraft(prev=>({...prev,witchArmament:e.target.value as WitchArmament}))}>
                        {WITCH_ARMAMENTS.map(a=><option key={a}>{a}</option>)}
                      </select>
                    </label>}
                    {draft.selectedFeats.some(f=>f.toLowerCase()==='basic lesson')&&<div className="space-y-2">
                      <label className="block">Basic Lesson
                        <select className="w-full bg-[#11141B] border border-white/15 rounded p-2 mt-1" value={draft.witchLesson??''} onChange={e=>setDraft(prev=>({...prev,witchLesson:e.target.value,witchLessonSpell:undefined}))}>
                          <option value="">Choose a lesson</option>
                          {WITCH_BASIC_LESSONS.map(l=><option key={l.name} value={l.name}>{supportMark('spell',l.hex)}{l.name}</option>)}
                        </select>
                      </label>
                      {basicLesson&&<p>Grants {basicLesson.hex} and {basicLesson.spell}.</p>}
                      {basicLesson?.name==='Lesson of Elements'&&<label>Granted spell
                        <select className="w-full bg-[#11141B] border border-white/15 rounded p-2 mt-1" value={basicLesson.spell} onChange={e=>setDraft(prev=>({...prev,witchLessonSpell:e.target.value}))}>
                          {WITCH_BASIC_LESSONS[1].spells.map(s=><option key={s} value={s}>{supportMark('spell',s)}{s}</option>)}
                        </select>
                      </label>}
                    </div>}
                </div>}
                {draft.className==='Commander'&&livePreview.feats.some(f=>f.publishedFeatSourceId===TACTICAL_EXPANSION)&&(()=>{
                  const expansions=livePreview.feats.filter(f=>f.publishedFeatSourceId===TACTICAL_EXPANSION).sort((a,b)=>a.level-b.level);
                  const choices=draft.commanderExpansionChoices??[draft.commanderExpansionChoice??''];
                  const repeated={...draft,selectedFeats:[...draft.selectedFeats,'Tactical Expansion']};
                  const repeatAudit=auditClassFeatSlots(repeated);
                  return <div className="space-y-2">
                    {expansions.map((f,i)=><label key={f.id} className="block text-xs">Tactical Expansion (level {f.level}): choose two additional tactics
                      <select className="w-full bg-[#11141B] border border-white/15 rounded p-2" value={f.extra??''} onChange={e=>{const next=[...choices];next[i]=e.target.value;setDraft(prev=>({...prev,commanderExpansionChoices:next}));}}>
                        <option value="">Choose tactics</option>{commanderExpansionOptions({...livePreview,level:f.level,feats:livePreview.feats.filter(other=>other.publishedFeatSourceId!==TACTICAL_EXPANSION||other.level<f.level)}).map(pair=><option key={pair} value={pair}>{pair}</option>)}
                      </select></label>)}
                    {expansions.every(f=>f.extra)&&commanderExpansionOptions(livePreview).length>0&&repeatAudit.unmatched.length===0&&repeatAudit.assigned.has(repeated.selectedFeats.length-1)&&<button type="button" className="text-xs underline" onClick={()=>setDraft(repeated)}>Take Tactical Expansion again</button>}
                    {expansions.length>1&&<button type="button" className="text-xs underline" onClick={()=>setDraft(prev=>{const selections=[...prev.selectedFeats];selections.splice(selections.findLastIndex(n=>canonicalFeatName(n)==='tactical expansion'),1);return {...prev,selectedFeats:selections,commanderExpansionChoices:choices.slice(0,-1)};})}>Remove one Tactical Expansion</button>}
                  </div>;
                })()}
                {draft.className==='Barbarian'&&draft.selectedFeats.some(f=>canonicalFeatName(f)==='elemental evolution')&&<label className="block text-xs">Elemental Evolution damage type<select className="block w-full rounded border bg-[#11141B] p-2" value={draft.elementalEvolutionDamage??''} onChange={e=>setDraft(prev=>({...prev,elementalEvolutionDamage:e.target.value}))}><option value="">Choose an additional damage type</option>{elementalEvolutionOptions(draft.subclassName).map(t=><option key={t} value={t}>{t}</option>)}</select></label>}
  </>);
}

function ArchetypeFeatChoices({context}:{context:CharacterBuilderViewContext}){
  const { draft, setDraft, livePreview, dedicationPreview, bonusSkillFeatOptions } = context;
  return (<>
              {createdCasterClassFeatChoices(livePreview).map(({record,feat}) => (
                <label key={record.id} className="block text-xs text-[#E5B85C]">
                  {record.name} ({record.slot}) — granted class feat
                  <select className="w-full px-3 py-2 mt-1 rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                    value={record.extra ?? ''}
                    onChange={e=>{const choice=e.target.value||undefined;setDraft(prev=>({...prev,dedicationChoices:{...prev.dedicationChoices,[record.slot!]:{feat:choice}}}));}}>
                    <option value="">Choose a class feat</option>
                    {Array.from(new Set([...(record.extra?[record.extra]:[]),...createdCasterClassFeatOptions(livePreview,record,feat)])).map(option=><option key={option} value={option}>{supportMark('feat',option.split(' | ')[0])}{option}</option>)}
                  </select>
                </label>
              ))}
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
              {createdPsiOptions(livePreview).length > 0 && (
                <label className="block text-xs text-[#E5B85C]">
                  Psi Development — second psi cantrip
                  <select className="w-full px-3 py-2 mt-1 rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                    value={livePreview.feats.find(f=>f.name==='Psi Development')?.extra ?? ''}
                    onChange={e=>{const option=e.target.value;setDraft(prev=>({...prev,dedicationChoices:{...prev.dedicationChoices,'Psi Development':{option}}}));}}>
                    {createdPsiOptions(livePreview).map(name=><option key={name} value={name}>{supportMark('spell',name)}{name}</option>)}
                  </select>
                </label>
              )}
              <MercyField context={context} category="Archetype"/>
              {createdBlessingOptions(livePreview).length > 0 && (
                <label className="block text-xs text-[#E5B85C]">
                  Devout Blessing — your shield, your Speed or a weapon
                  <select className="w-full px-3 py-2 mt-1 rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                    value={livePreview.feats.find(f=>f.name==='Devout Blessing')?.extra ?? ''}
                    onChange={e=>{const option=e.target.value;setDraft(prev=>({...prev,dedicationChoices:{...prev.dedicationChoices,'Devout Blessing':{option}}}));}}>
                    {createdBlessingOptions(livePreview).map(name=><option key={name} value={name}>{name}</option>)}
                  </select>
                </label>
              )}
              {esotericSpellOptions(livePreview).length > 0 && (
                <label className="block text-xs text-[#E5B85C]">
                  Esoteric Spellcasting — a spell to cast once per day
                  <select className="w-full px-3 py-2 mt-1 rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                    value={livePreview.feats.find(f=>f.name==='Esoteric Spellcasting')?.extra ?? ''}
                    onChange={e=>{const option=e.target.value||undefined;setDraft(prev=>({...prev,dedicationChoices:{...prev.dedicationChoices,'Esoteric Spellcasting':{option}}}));}}>
                    <option value="">Choose a spell</option>
                    {esotericSpellOptions(livePreview).map(option=><option key={option} value={option}>{supportMark('spell',option.replace(/^\w+: /,''))}{option}</option>)}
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
              <ArchetypeRepertoireFields pc={livePreview} choices={draft.dedicationChoices ?? {}} onChange={(dedicationChoices) => setDraft((prev) => ({ ...prev, dedicationChoices }))} />
  </>);
}
