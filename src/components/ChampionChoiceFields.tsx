import type {Dispatch,SetStateAction} from 'react';
import {supportMark} from '../lib/optionSupport';
import type {CharacterBuilderDraft} from '../lib/characterBuilderDraft';
import {FilterPicker} from './FilterPicker';
import {DEITY_FILTERS,deityFacts} from '../lib/builderPickerOptions';
import {championDeityOptions,selectedChampionDeity,championDevotionOptions,selectedChampionDevotion,championDomainOptions} from '../lib/rules/progression/championDeity';

const field='block w-full rounded-md bg-[#11141B] border border-white/15 p-2 text-sm text-[#F3F4F6]';
export function ChampionChoiceFields({draft,setDraft}:{draft:CharacterBuilderDraft;setDraft:Dispatch<SetStateAction<CharacterBuilderDraft>>}){
 if(draft.className!=='Champion')return null;
 const options=championDeityOptions(draft.subclassName),choice=draft.championDeity;
 const candidate=options.find(d=>d.id===choice?.deityId),selected=selectedChampionDeity(draft.className,draft.subclassName,choice);
 const update=(id:string,sanctification?:string,skill?:string)=>{
  const d=options.find(x=>x.id===id);
  if(!d)return;
  const sanct=d.sanctification.find(s=>s===sanctification)??d.sanctification[0];
  const trained=d.skills.find(s=>s===skill)??(d.skills.length===1?d.skills[0]:undefined);
  const devotion=championDevotionOptions(d);
  setDraft(prev=>({...prev,championDeity:{deityId:d.id,sanctification:sanct,skill:trained},championDevotion:prev.championDevotion&&devotion.includes(prev.championDevotion)?prev.championDevotion:devotion[0]}));
 };
 return <div className="space-y-2 text-xs" data-testid="champion-deity-choices">
  <FilterPicker label="Deity" placeholder="Choose a deity" value={candidate?.id??''} onChange={id=>update(id)} filters={DEITY_FILTERS}
   options={options.map(d=>({value:d.id,label:d.name,...deityFacts(d.id)}))}/>
  {candidate&&<><label className="block">Sanctification<select className={field} value={candidate.sanctification.includes(choice!.sanctification)?choice!.sanctification:''} onChange={e=>update(candidate.id,e.target.value,choice?.skill)}><option value="" disabled>Choose sanctification</option>{candidate.sanctification.map(s=><option key={s}>{s}</option>)}</select></label>
  {candidate.skills.length>1&&<label className="block">Divine skill<select className={field} value={choice?.skill??''} onChange={e=>update(candidate.id,choice?.sanctification,e.target.value)}><option value="" disabled>Choose trained skill</option>{candidate.skills.map(s=><option key={s}>{s}</option>)}</select></label>}
  {selected&&<label className="block">Devotion spell<select className={field} value={selectedChampionDevotion(draft)??''} onChange={e=>{const picked=championDevotionOptions(selected).find(s=>s===e.target.value);if(picked)setDraft(prev=>({...prev,championDevotion:picked}));}}><option value="" disabled>Choose a devotion spell</option>{championDevotionOptions(selected).map(s=><option key={s} value={s}>{supportMark('spell',s)}{s}</option>)}</select><span className="text-[#9CA3AF]">Divine Charisma focus spell; one initial Focus Point. Trained in {selected.skill}. Favored weapon: {selected.weapons.map(w=>w.replace(/-/g,' ')).join(', ')}.</span></label>}</>}
  {choice?.sanctification==='Unholy'&&<p className="text-amber-300">Unholy sanctification is uncommon and requires campaign agreement.</p>}
 </div>;
}
/** The domain chosen for the Deity's Domain feat. */
export function ChampionDomainField({draft,setDraft}:{draft:CharacterBuilderDraft;setDraft:Dispatch<SetStateAction<CharacterBuilderDraft>>}){
 if(draft.className!=='Champion'||!selectedChampionDeity(draft.className,draft.subclassName,draft.championDeity))return null;
 return <div className="text-xs text-[#B4BAC6]">{draft.selectedFeats.some(f=>/^deity['’]s domain$/i.test(f.trim()))&&<label className="block">Deity's Domain<select className={field} value={championDomainOptions(draft).some(o=>o.domain===draft.championDomain)?draft.championDomain:''} onChange={e=>{const domain=e.target.value;setDraft(prev=>({...prev,championDomain:domain}));}}><option value="" disabled>Choose a domain</option>{championDomainOptions(draft).map(o=><option key={o.domain} value={o.domain}>{supportMark('spell',o.spell)}{o.domain} ({o.spell})</option>)}</select><span className="text-[#9CA3AF]">The domain's initial spell becomes a devotion spell (+1 Focus Point).</span></label>}</div>;
}
