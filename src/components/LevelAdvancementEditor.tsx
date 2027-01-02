import {withDmInterpretedChoices} from '../lib/pf2eRulesCompendium';
import {campaignAllowsDmInterpreted} from '../lib/campaigns/apFramework/registry';
import {dmInterpretedEntry} from '../lib/compendium/contentDni';
import {supportMark} from '../lib/optionSupport';
import {freeArchetypeRule} from '../lib/rules/core/campaignArchetypePolicy';
import {newApparitionOptions} from '../lib/campaigns/animistAdvancement';
import {FEAT_FILTERS,featPick} from '../lib/builderPickerOptions';
import {dedicationsLast} from '../lib/compendium/featFiltering';
import {LorePicker,NewLoreFeatField} from './LorePicker';
import {FilterPicker} from './FilterPicker';
import {useMemo,useState} from 'react';
import type {AttributeKey,CampaignState,CharacterSheet,SkillKey} from '../types/pf2e';
import {ALL_SKILLS} from '../lib/pf2eRules';
import {multilingualOptions} from '../lib/ancestryFeatSlots';
import {levelAdvancementRequirements,societyLanguageCount,resumeLevelAdvancementDraft,type LevelAdvancementDraft} from '../lib/campaigns/levelAdvancementDraft';
import {projectLevelFeatStage,type LevelUpPreview} from '../lib/campaigns/characterAdvancement';
import {nextAdvancementFeatOptions} from '../lib/advancementFeatChoices';
import {trainIntelligenceSkill,type SkillAdvancementChoice} from '../lib/skillAdvancement';
import {SkillKitOffers} from './SkillKitOffers';
import {offeredSkillKits,ownsSkillKit} from '../lib/skillKits';
import {FormulaGrantFields} from './FormulaGrantFields';
import {FeatChoiceFields} from './FeatChoiceFields';
import {OracleAccessFields} from './OracleAccessFields';
import {PreparedBookAdvancementFields} from './PreparedBookAdvancementFields';
import {RepertoireAdvancementFields} from './RepertoireAdvancementFields';
import {reviewCampaignLevelUp} from '../lib/campaigns/campaignLevelUp';

const field='w-full rounded-md bg-[#11141B] border border-white/20 p-2 text-xs text-[#F3F4F6]';
const button='rounded-md border border-white/20 px-3 py-2 text-xs text-[#F3F4F6] disabled:opacity-40';
const attrs:AttributeKey[]=['str','dex','con','int','wis','cha'];
type Props={pc:CharacterSheet;campaign:CampaignState;initial?:LevelAdvancementDraft;onSave:(draft?:LevelAdvancementDraft)=>void;onApply:(draft:LevelAdvancementDraft)=>void;onClose:()=>void};

function SkillChoice({lores,label,value,options,allowLore,onChange,disabled=false}:{/** Lores the character can raise. */lores:readonly string[];label:string;value?:SkillAdvancementChoice;options:readonly SkillKey[];allowLore:boolean;onChange:(v?:SkillAdvancementChoice)=>void;disabled?:boolean}){
 return <fieldset className="space-y-1" disabled={disabled}>
   <legend className="text-xs text-[#B4BAC6]">{label}</legend>
   <select aria-label={label} className={field} value={value?.kind==='skill'?value.skill:value?.kind==='lore'?'lore':''}
    onChange={e=>{const key=e.target.value;onChange(key==='lore'?{kind:'lore',name:''}:options.includes(key as SkillKey)?{kind:'skill',skill:key as SkillKey}:undefined);}}>
    <option value="">Choose a skill</option>
    {ALL_SKILLS.filter(s=>options.includes(s.key)).map(s=><option value={s.key} key={s.key}>{s.label}</option>)}
    {allowLore&&<option value="lore">Specific Lore</option>}
   </select>
   {value?.kind==='lore'&&<LorePicker label={label+' Lore'} known={lores} value={value.name} onChange={name=>onChange({kind:'lore',name})}/>}
 </fieldset>;
}

export function LevelAdvancementEditor({pc,campaign,initial,onSave,onApply,onClose}:Props){
 const [draft,setDraft]=useState(()=>initial??resumeLevelAdvancementDraft(pc));
 const [preview,setPreview]=useState<LevelUpPreview>();
 const [message,setMessage]=useState('');
 const [featId,setFeatId]=useState('');
 const [extra,setExtra]=useState('');
 const [choiceComplete,setChoiceComplete]=useState(false);
 const interpreted=campaignAllowsDmInterpreted(campaign.campaignDefinitionId);
 const freeArchetype=useMemo(()=>freeArchetypeRule(campaign.variantRules),[campaign.variantRules]);
 const requirements=draft?levelAdvancementRequirements(pc,draft,freeArchetype):undefined;
 const training=useMemo(()=>draft?.intelligenceTraining?trainIntelligenceSkill(pc,draft.intelligenceTraining):undefined,[pc,draft?.intelligenceTraining]);
 const skillRequirements=draft&&training?.ok?levelAdvancementRequirements(training.character,draft,freeArchetype):requirements;
 const stage=useMemo(()=>draft?withDmInterpretedChoices(interpreted,()=>projectLevelFeatStage(pc,draft,freeArchetype)):undefined,[pc,draft,freeArchetype,interpreted]);
 const options=useMemo(()=>stage?.ok&&draft?withDmInterpretedChoices(interpreted,()=>nextAdvancementFeatOptions(stage.character,draft.featChoices,freeArchetype)):undefined,[stage,draft,freeArchetype,interpreted]);
 if(!draft||!requirements)return <div className="space-y-2 text-xs"><p>No valid advancement draft is available.</p><button type="button" className={button} onClick={()=>{onSave(undefined);onClose();}}>Discard draft</button></div>;
 const societyLanguages=societyLanguageCount(training?.ok?training.character:pc,draft);
 const update=(next:LevelAdvancementDraft)=>{setDraft(next);setPreview(undefined);setMessage('');setFeatId('');setExtra('');};
 const revise=(patch:Partial<LevelAdvancementDraft>)=>update({...draft,...patch,featChoices:[]});
 const toggleBoost=(key:AttributeKey)=>{
   const boosts=draft.boosts.includes(key)?draft.boosts.filter(k=>k!==key):[...draft.boosts,key];
   if(boosts.length>requirements.boostCount)return;
   const int=boosts.includes('int')&&(pc.attributes.int<4||!!pc.iconicPartialBoosts?.includes('int'));
   revise({boosts,...(!int?{intelligenceTraining:undefined,intelligenceLanguage:undefined}:{})});
 };
 const eligible=options?.ok?options.candidates.filter(c=>c.feat.sourceId&&(c.status==='eligible'||c.status==='choice-required'&&!!c.parameterChoices)):[];
 const picks=eligible.map(c=>c.feat).sort(dedicationsLast).map(featPick);
 const projected=options?.ok?options.character:stage?.ok?stage.character:skillRequirements&&training?.ok?training.character:undefined;
 const newKits=projected?offeredSkillKits(projected,pc).filter(kit=>!ownsSkillKit(pc,kit)):[];
 const candidate=eligible.find(c=>c.feat.sourceId===featId);
 const parameter=candidate?.parameterChoices;
 const pickFeat=()=>{
  if(!options?.ok||!candidate?.feat.sourceId)return;
  const pick={slotIndex:options.slotIndex,sourceId:candidate.feat.sourceId,...(parameter?{extra}: {})};
  const next=[...draft.featChoices,pick];
  const checked=stage?.ok?withDmInterpretedChoices(interpreted,()=>nextAdvancementFeatOptions(stage.character,next,freeArchetype)):undefined;
  if(!checked?.ok){setMessage(checked?.reason??'Unresolved feat choice');return;}
  update({...draft,featChoices:next});
 };
 return <section aria-label={'Manual level advancement for '+pc.name} className="space-y-3 rounded-lg border border-[#D4A24C]/40 bg-[#1A1F2B] p-3">
  <div className="flex justify-between gap-2"><strong className="text-xs text-[#E5B85C]">Manual advancement · Level {draft.toLevel}</strong><button type="button" className="text-xs underline" onClick={onClose}>Close</button></div>
  {requirements.boostCount>0&&<fieldset className="space-y-1"><legend className="text-xs text-[#B4BAC6]">Ability boosts ({draft.boosts.length}/{requirements.boostCount})</legend><div className="grid grid-cols-2 gap-1">
    {attrs.map(k=><label key={k} className="flex gap-1 items-center text-xs"><input type="checkbox" checked={draft.boosts.includes(k)} disabled={!draft.boosts.includes(k)&&draft.boosts.length===requirements.boostCount} onChange={()=>toggleBoost(k)}/>{k.toUpperCase()}</label>)}
  </div></fieldset>}
  {requirements.intelligenceGrant&&<>
    <SkillChoice lores={[]} label="New Intelligence training" value={draft.intelligenceTraining} options={ALL_SKILLS.filter(s=>pc.skills[s.key]?.profRank===0).map(s=>s.key)} allowLore onChange={value=>revise({intelligenceTraining:value,skillChoices:[],societyLanguages:undefined})}/>
    <label className="block text-xs text-[#B4BAC6]">New language<select className={field} value={draft.intelligenceLanguage??''} onChange={e=>revise({intelligenceLanguage:e.target.value||undefined,societyLanguages:undefined})}><option value="">Choose language</option>{requirements.intelligenceLanguageOptions.map(v=><option key={v} value={v}>{v}</option>)}</select></label>
  </>}
  {requirements.classChoices.map(choice=><label key={choice.sourceId+choice.flag} className="block text-xs text-[#B4BAC6]">{choice.label}<select className={field} value={draft.classChoices?.find(c=>c.sourceId===choice.sourceId&&c.flag===choice.flag)?.value??''} onChange={e=>revise({classChoices:[...(draft.classChoices??[]).filter(c=>c.sourceId!==choice.sourceId||c.flag!==choice.flag),...(e.target.value?[{sourceId:choice.sourceId,flag:choice.flag,value:e.target.value}]:[])]})}><option value="">Choose option</option>{choice.options.map(v=><option key={v} value={v}>{supportMark('feature',v)}{v}</option>)}</select></label>)}
  {(skillRequirements?.skillSlots??requirements.skillSlots).map((slot,i)=><SkillChoice key={i} lores={pc.lores.map(l=>l.name)} label={'Skill increase '+(i+1)+(slot.restriction?' · '+slot.restriction:'')} disabled={i>draft.skillChoices.length} value={draft.skillChoices[i]} options={slot.candidates} allowLore={!slot.restriction} onChange={value=>revise({skillChoices:[...draft.skillChoices.slice(0,i),...(value?[value]:[])],societyLanguages:undefined})}/>)}
  {Array.from({length:societyLanguages},(_,i)=>{
   const others=(draft.societyLanguages??[]).filter((_,at)=>at!==i);
   return <label key={'society-language-'+i} className="block text-xs text-[#B4BAC6]">Multilingual language{societyLanguages>1?' '+(i+1):''}<select className={field} disabled={i>(draft.societyLanguages?.length??0)} value={draft.societyLanguages?.[i]??''} onChange={e=>revise({societyLanguages:[...(draft.societyLanguages??[]).slice(0,i),...(e.target.value?[e.target.value]:[])]})}><option value="">Choose language</option>{multilingualOptions([...pc.languages,...(draft.intelligenceLanguage?[draft.intelligenceLanguage]:[]),...others]).map(v=><option key={v} value={v}>{v}</option>)}</select></label>;
  })}
  {newApparitionOptions(pc,draft.toLevel).length>0&&<label className="block text-xs text-[#B4BAC6]">New attuned apparition<select className={field} value={draft.newApparition??''} onChange={e=>revise({newApparition:e.target.value||undefined})}><option value="">Choose apparition</option>{newApparitionOptions(pc,draft.toLevel).map(a=><option key={a.id} value={a.id}>{supportMark('feature',a.name)}{a.name}</option>)}</select></label>}
  <OracleAccessFields pc={pc} draft={draft} onChange={oracleAccessChoice=>revise({oracleAccessChoice,repertoireChoices:undefined})}/>
  <PreparedBookAdvancementFields interpreted={interpreted} pc={pc} draft={draft} onChange={preparedBookChoices=>revise({preparedBookChoices})}/>
  <RepertoireAdvancementFields interpreted={interpreted} pc={pc} draft={draft} onChange={repertoireChoices=>revise({repertoireChoices})}/>
  <div className="space-y-2">
   <p className="text-xs text-[#B4BAC6]">Feats ({draft.featChoices.length}/{requirements.featSlots.length})</p>
   {draft.featChoices.map((pick,i)=>{
     const owned=options?.ok?options.character.feats.find(f=>f.publishedFeatSourceId===pick.sourceId&&(f.slot?.startsWith('Advancement '+draft.toLevel+' '+(i+1)+' ')||requirements.featSlots[i]?.kind==='free-archetype'&&f.isFreeArchetype&&f.slot==='Free Archetype '+draft.toLevel)):undefined;
     return <div key={i} className="flex justify-between items-center gap-1 text-xs"><span>{requirements.featSlots[i]?.kind}: {owned?.name??pick.sourceId}{pick.extra?' · '+pick.extra:''}</span><button type="button" className="underline" onClick={()=>update({...draft,featChoices:draft.featChoices.slice(0,i)})}>Change</button></div>;
   })}
   {stage&&!stage.ok&&<p role="status" className="text-xs text-[#E5B85C]">{stage.reason}</p>}
   {options&&!options.ok&&<p role="status" className="text-xs text-[#E5B85C]">{options.reason}</p>}
   {options?.ok&&!options.complete&&<>
     {eligible.length>0&&<FilterPicker key={options.slotIndex} label={(requirements.featSlots[options.slotIndex]?.kind??'').replace('-',' ')+' feat'} placeholder="Choose feat" value={featId} filters={FEAT_FILTERS} options={picks} onChange={id=>{setFeatId(id);setExtra('');setMessage('');}}/>}
     {!eligible.length&&<p className="text-xs text-[#E5B85C]">No supported eligible choices. Unsupported requirements are not silently bypassed.</p>}
     {candidate&&interpreted&&dmInterpretedEntry(candidate.feat.sourceId,candidate.feat.n)&&<p className="text-xs text-[#E5B85C]">DM Interpreted · {dmInterpretedEntry(candidate.feat.sourceId,candidate.feat.n)?.guidance}</p>}
     {candidate&&parameter&&!parameter.allowNewLore&&<FeatChoiceFields key={featId} pc={options.character} feat={candidate.feat} options={parameter.options} value={extra} className={field} onChange={(value,complete)=>{setExtra(value);setChoiceComplete(complete);}}/>}
     {parameter?.allowNewLore&&options?.ok&&<NewLoreFeatField key={featId} pc={options.character} featId={featId} options={parameter.options} value={extra} onChange={setExtra}/>}
     <button type="button" className={button} disabled={!candidate||!!parameter&&(!extra.trim()||!parameter.allowNewLore&&!choiceComplete)} onClick={pickFeat}>Add feat choice</button>
   </>}
  </div>
  {options?.ok&&options.complete&&<FormulaGrantFields pc={options.character} choices={draft.formulaChoices} onChange={formulaChoices=>update({...draft,formulaChoices})}/>}
  <SkillKitOffers kits={newKits} choices={draft.skillKits} onChange={skillKits=>update({...draft,skillKits})}/>
  {message&&<p role="status" className="text-xs text-[#E5B85C]">{message}</p>}
  {preview&&<div className="rounded bg-[#11141B] p-2 text-xs"><strong>Level {preview.toLevel} · HP +{preview.hpGain} · AC {preview.newAc}</strong><p>{preview.highlights.join(' · ')}</p></div>}
  <div className="flex flex-wrap gap-2">
   <button type="button" className={button} onClick={()=>{onSave(draft);setMessage('Draft saved; no level applied.');}}>Save draft</button>
   <button type="button" className={button} onClick={()=>{onSave(undefined);onClose();}}>Discard</button>
   <button type="button" className={button} disabled={!options?.ok||!options.complete} onClick={()=>{
    if(preview){onApply(draft);onClose();return;}
    const result=reviewCampaignLevelUp(campaign,pc,undefined,draft);
    if(result.ok){setPreview(result.preview);setMessage('');}else setMessage(result.reason);
   }}>{preview?'Confirm level-up':'Review level-up'}</button>
  </div>
 </section>;
}
