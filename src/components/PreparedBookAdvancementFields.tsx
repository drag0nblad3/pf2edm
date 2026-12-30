import {withDmInterpretedChoices} from '../lib/pf2eRulesCompendium';
import {dmInterpretedEntry} from '../lib/compendium/contentDni';
import {useMemo} from 'react';
import {supportMark} from '../lib/optionSupport';
import type {CharacterSheet} from '../types/pf2e';
import type {LevelAdvancementDraft} from '../lib/campaigns/levelAdvancementDraft';
import {preparedBookRequirements,type PreparedBookChoices} from '../lib/campaigns/preparedBookAdvancement';
const field='w-full rounded-md bg-[#11141B] border border-white/20 p-2 text-xs text-[#F3F4F6]';
export function PreparedBookAdvancementFields({pc,draft,onChange,interpreted=false}:{interpreted?:boolean;pc:CharacterSheet;draft:LevelAdvancementDraft;onChange:(v:PreparedBookChoices)=>void}){
 const req=useMemo(()=>withDmInterpretedChoices(interpreted,()=>preparedBookRequirements(pc,draft.toLevel)),[interpreted,pc,draft.toLevel]);
 if(!req)return null;
 const choices=draft.preparedBookChoices??{ordinarySourceIds:[]};
 return <fieldset className="space-y-2"><legend className="text-xs text-[#B4BAC6]">Learn two spells in {pc.className==='Witch'?'familiar library':'spellbook'}</legend>
 {req.fixedGrants.length>0&&<p className="text-xs text-[#B4BAC6]">Additional class grants: {req.fixedGrants.map(s=>s.name).join(', ')}</p>}
 {req.needsCurriculum&&<label className="block text-xs">Separate curriculum grant<select className={field} value={choices.curriculumSourceId??''} onChange={e=>onChange({ordinarySourceIds:[],curriculumSourceId:e.target.value||undefined})}><option value="">Choose curriculum spell</option>{req.curriculum.map(c=><option key={c.sourceId} value={c.sourceId}>{interpreted&&dmInterpretedEntry(c.sourceId,c.name)?'DM Interpreted · ':supportMark('spell',c.name)}{c.name} (rank {c.rank})</option>)}</select></label>}
 {[0,1].map(i=><select className={field} aria-label={'New book spell '+(i+1)} key={i} disabled={i>choices.ordinarySourceIds.length} value={choices.ordinarySourceIds[i]??''} onChange={e=>onChange({...choices,ordinarySourceIds:[...choices.ordinarySourceIds.slice(0,i),...(e.target.value?[e.target.value]:[])]})}><option value="">Choose spell</option>{req.ordinary.filter(c=>c.sourceId!==choices.curriculumSourceId&&!choices.ordinarySourceIds.slice(0,i).includes(c.sourceId)).map(c=><option key={c.sourceId} value={c.sourceId}>{interpreted&&dmInterpretedEntry(c.sourceId,c.name)?'DM Interpreted · ':supportMark('spell',c.name)}{c.name} (rank {c.rank})</option>)}</select>)}
 </fieldset>;
}
