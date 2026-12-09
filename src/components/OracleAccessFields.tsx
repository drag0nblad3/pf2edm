import React,{useMemo} from 'react';
import type {CharacterSheet} from '../types/pf2e';
import type {LevelAdvancementDraft} from '../lib/campaigns/levelAdvancementDraft';
import {oracleAccessOptions,type OracleAccessChoice} from '../lib/campaigns/oracleDivineAccess';
export function OracleAccessFields({pc,draft,onChange}:{pc:CharacterSheet;draft:LevelAdvancementDraft;onChange:(v?:OracleAccessChoice)=>void}){
 const options=useMemo(()=>pc.className==='Oracle'&&draft.toLevel===11?oracleAccessOptions(pc):[],[pc,draft.toLevel]);
 if(pc.className!=='Oracle'||draft.toLevel!==11)return null;
 const value=draft.oracleAccessChoice,deity=options.find(d=>d.deityId===value?.deityId);
 const field='w-full rounded-md bg-[#11141B] border border-white/20 p-2 text-xs text-[#F3F4F6]';
 return <fieldset className="space-y-2"><legend className="text-xs text-[#B4BAC6]">Divine Access · choose deity and up to 3 spells</legend>
 <select className={field} aria-label="Divine Access deity" value={value?.deityId??''} onChange={e=>onChange(e.target.value?{deityId:e.target.value,spellSourceIds:[]}:undefined)}><option value="">Choose a deity</option>{options.map(d=><option key={d.deityId} value={d.deityId}>{d.name}</option>)}</select>
 {deity?.spells.map(s=><label key={s.sourceId} className="flex gap-2 text-xs"><input type="checkbox" checked={!!value?.spellSourceIds.includes(s.sourceId)} disabled={!!value&&value.spellSourceIds.length>=3&&!value.spellSourceIds.includes(s.sourceId)} onChange={e=>{if(!value)return;onChange({...value,spellSourceIds:e.target.checked?[...value.spellSourceIds,s.sourceId]:value.spellSourceIds.filter(id=>id!==s.sourceId)});}}/>{s.name} (rank {s.rank})</label>)}
 </fieldset>;
}
