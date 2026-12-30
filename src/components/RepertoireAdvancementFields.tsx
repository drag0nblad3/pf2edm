import {withDmInterpretedChoices} from '../lib/pf2eRulesCompendium';
import {dmInterpretedEntry} from '../lib/compendium/contentDni';
import {useMemo} from 'react';
import {supportMark} from '../lib/optionSupport';
import type {CharacterSheet} from '../types/pf2e';
import type {LevelAdvancementDraft} from '../lib/campaigns/levelAdvancementDraft';
import {repertoireRequirements,repertoireSignatureOptions,type RepertoireAdvanceChoices} from '../lib/campaigns/repertoireAdvancement';
const field='w-full rounded-md bg-[#11141B] border border-white/20 p-2 text-xs text-[#F3F4F6]';

export function RepertoireAdvancementFields({pc,draft,onChange,interpreted=false}:{interpreted?:boolean;pc:CharacterSheet;draft:LevelAdvancementDraft;onChange:(value:RepertoireAdvanceChoices)=>void}){
 const req=useMemo(()=>withDmInterpretedChoices(interpreted,()=>repertoireRequirements(pc,draft.toLevel,draft.oracleAccessChoice)),[interpreted,pc,draft.toLevel,draft.oracleAccessChoice]);
 if(!req)return null;
 const choices:RepertoireAdvanceChoices=draft.repertoireChoices??{learnedSourceIds:[],signatures:[]};
 const signatureOptions=repertoireSignatureOptions(req,choices.learnedSourceIds,draft.toLevel);
 return <fieldset className="space-y-2"><legend className="text-xs text-[#B4BAC6]">Learn rank {req.rank} repertoire spells ({choices.learnedSourceIds.length}/{req.learnCount})</legend>
  {Array.from({length:req.forgetCount??0},(_,i)=><select key={'forget-'+i} aria-label={'Retire repertoire spell '+(i+1)} className={field} value={choices.forgottenSourceIds?.[i]??''} disabled={i>(choices.forgottenSourceIds?.length??0)} onChange={e=>onChange({...choices,forgottenSourceIds:[...(choices.forgottenSourceIds??[]).slice(0,i),...(e.target.value?[e.target.value]:[])]})}><option value="">Choose spell to retire</option>{req.pool.spells.filter(s=>s.rank>0&&s.publishedSpellSourceId&&!(choices.forgottenSourceIds??[]).slice(0,i).includes(s.publishedSpellSourceId)).map(s=><option key={s.id} value={s.publishedSpellSourceId}>{supportMark('spell',s.name)}{s.name} (rank {s.rank})</option>)}</select>)}
  {req.psiGranted.map(s=><p key={s.id} className="text-xs text-[#B4BAC6]">Automatic psi cantrip: {s.name}</p>)}
  {req.granted.map(s=><p key={s.id} className="text-xs text-[#B4BAC6]">Automatic subclass gift: {s.name}</p>)}
  {Array.from({length:req.learnCount},(_,i)=><select key={i} aria-label={'Repertoire spell '+(i+1)} className={field} value={choices.learnedSourceIds[i]??''}
   disabled={i>choices.learnedSourceIds.length}
   onChange={e=>onChange({...choices,learnedSourceIds:[...choices.learnedSourceIds.slice(0,i),...(e.target.value?[e.target.value]:[])],signatures:[]})}>
   <option value="">Choose spell</option>
   {req.candidates.filter(c=>!choices.learnedSourceIds.slice(0,i).includes(c.sourceId)).map(c=><option key={c.sourceId} value={c.sourceId}>{interpreted&&dmInterpretedEntry(c.sourceId,c.name)?'DM Interpreted · ':supportMark('spell',c.name)}{c.name}{c.baseRank!==req.rank?' (base rank '+c.baseRank+')':''}</option>)}
  </select>)}
  {signatureOptions.map(row=><label key={row.rank} className="block text-xs text-[#B4BAC6]">Rank {row.rank} signature spell<select className={field}
   value={choices.signatures.find(s=>s.rank===row.rank)?.sourceId??''}
   onChange={e=>onChange({...choices,signatures:[...choices.signatures.filter(s=>s.rank!==row.rank),...(e.target.value?[{rank:row.rank,sourceId:e.target.value}]:[])]})}>
   <option value="">Choose signature</option>{row.options.map(s=><option key={s.sourceId} value={s.sourceId}>{supportMark('spell',s.name)}{s.name}</option>)}
  </select></label>)}
 </fieldset>;
}
