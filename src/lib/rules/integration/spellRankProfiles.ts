import type {SpellEntry,SpellRankProfile} from '../../../types/pf2e';
import {validateCastVariants,resolveCastVariant} from './spellCastVariants';

const isRank=(rank:unknown):rank is number=>typeof rank==='number'&&Number.isSafeInteger(rank)&&rank>=1&&rank<=10;
const isRecord=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
function validRow(row:unknown):row is SpellRankProfile{
 return isRecord(row)&&Object.keys(row).every(k=>['rank','mode','variants'].includes(k))&&isRank(row.rank)&&
   (row.mode==='fixed'||row.mode==='variable')&&Array.isArray(row.variants)&&row.variants.length>0&&
   (row.mode!=='fixed'||row.variants.length===1);
}
/** Rank profiles are complete reviewed rows, never extrapolated. A cantrip
 * keeps rank 0 in the inventory but resolves using the effective cast rank. */
export function resolveSpellRankProfile(spell:SpellEntry,rank:number):{ok:true;spell:SpellEntry}|{ok:false;reason:string}{
 const profiles:unknown=spell.rankProfiles;
 if(profiles===undefined)return {ok:true,spell};
 if(!isRank(rank)||!Array.isArray(profiles)||!profiles.length||!profiles.every(validRow)||new Set(profiles.map(p=>p.rank)).size!==profiles.length)
   return {ok:false,reason:'Invalid spell rank profile table'};
 if(spell.lightEffect||spell.summonSubtype)return {ok:false,reason:'Unsupported special spell rank profile'};
 // Validate the entire table, including unselected rows. An invalid
 // higher-rank row must not masquerade as a supported family.
 for(const row of profiles){
   const candidate:SpellEntry={...spell,rank:spell.isCantrip||spell.rank===0?0:row.rank,actions:'variable',castVariants:{rank:row.rank,variants:row.variants}};
   const issue=validateCastVariants(candidate,row.rank*2);
   if(issue)return {ok:false,reason:'Rank '+row.rank+': '+issue};
 }
 const row=profiles.find(p=>p.rank===rank);
 if(!row)return {ok:false,reason:'No reviewed profile at rank '+rank};
 const candidate:SpellEntry={...spell,rank:spell.isCantrip||spell.rank===0?0:rank,actions:'variable',castVariants:{rank,variants:row.variants}};
 const first=resolveCastVariant(candidate,row.variants[0].actions,rank*2);
 if(!first.ok)return first;
 // Project the first reviewed variant for display. Execution still chooses
 // the exact cost using the complete table, never this display projection.
 return {ok:true,spell:row.mode==='fixed'?first.spell:{...first.spell,actions:'variable',castVariants:candidate.castVariants}};
}
/** Existing UI supports disabled malformed variant tables. Preserve the
 * source profile table and actual rank so switching to a supported rank
 * recovers without changing manualOnly or the persisted source definition. */
export function materializeSpellRankProfile(spell:SpellEntry,rank:number):SpellEntry{
 const result=resolveSpellRankProfile(spell,rank);
 return result.ok?result.spell:{...spell,rank:spell.isCantrip||spell.rank===0?0:rank,actions:'variable',castVariants:{rank,variants:[]}};
}
