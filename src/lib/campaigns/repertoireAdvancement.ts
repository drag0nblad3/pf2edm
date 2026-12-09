import type {CharacterSheet,SpellcasterProfile,SpellEntry} from '../../types/pf2e';
import {listCompendiumSpells,lookupCompendiumSpell,normalizeRulesName} from '../pf2eRulesCompendium';
import {resolveSpellEntry} from '../pf2eCompendium';
import {bardMuseSpell} from '../rules/spellcasting/bardAcquisition';
import {ordinaryFullListCapacity} from './preparedSpellAdvancement';
import {slotRanks} from '../spellcasting';

export interface RepertoireAdvanceChoices{
 learnedSourceIds:string[];
 signatures:{rank:number;sourceId:string}[];
}
type Choice={sourceId:string;name:string;baseRank:number};
type Requirement={rank:number;learnCount:number;signatureRanks:number[];candidates:Choice[];pool:SpellcasterProfile};
const ranked=(pool:SpellcasterProfile)=>pool.spells.filter(s=>s.rank>0&&!s.isCantrip&&!s.isFocus&&!s.isInnate);
const norm=normalizeRulesName;
const ordinary=(level:number)=>ordinaryFullListCapacity(level);
const failure=(reason:string)=>({ok:false as const,reason});

/** Native single-pool Bard; pinned Bard Spellcasting fEOj0eOBe34qYdAa,
 * Spell Repertoire 1RfnAiyQ5FR7vnuH and Signature Spells VKRjmXxBFLrJK01c.
 * Magnum Opus grants two rank-10 spells, not one, and special slot semantics.
 * Leave 19+ and variant/extra repertoire pools gated until those are supported. */
export function bardRepertoireRequirements(pc:CharacterSheet,toLevel=pc.level+1):Requirement|undefined{
 if(pc.source!=='builder'||pc.className!=='Bard'||toLevel!==pc.level+1||toLevel<2||toLevel>18||pc.spellcasters.length!==1)return;
 const sc=pc.spellcasters[0],muse=bardMuseSpell(pc.subclass??'');
 if(!muse||sc.castingSource!=='class'||sc.tradition!=='occult'||sc.castingType!=='spontaneous'||sc.ability!=='cha'||
 sc.archetypeDedicationSourceId||sc.preparedSlots||sc.fontSlots||sc.curriculum||sc.batterySlotRank||sc.polymathBook?.length||sc.polymathPrepared)return;
 const before=ordinary(pc.level),after=ordinary(toLevel),ranks=Object.keys(before);
 if(slotRanks(sc).join(',')!==ranks.join(',')||Object.keys(sc.slotsMax).some(k=>!ranks.includes(k))||
  Object.entries(sc.slotsUsed).some(([k,n])=>!Number.isSafeInteger(n)||n<0||n>(before[Number(k)]??0)))return;
 const known=ranked(sc),names=known.map(s=>norm(s.name));
 if(sc.spells.some(s=>s.isFocus||s.isInnate))return;
 // Existing signature storage identifies a name, not a rank. A repeated
 // name learned at different ranks needs a separate migration, not guessing.
 if(new Set(names).size!==names.length||known.some(s=>{
  const hit=lookupCompendiumSpell(s.name);
  return !hit?.sourceId||hit.sourceId!==s.publishedSpellSourceId||hit.fo||hit.r<1||hit.r>s.rank||!hit.tr.includes('occult')||!before[s.rank];
 }))return;
 if(!known.some(s=>s.rank===1&&norm(s.name)===norm(muse)))return;
 for(const rank of ranks.map(Number))if(sc.slotsMax[rank]!==before[rank]||known.filter(s=>s.rank===rank).length!==before[rank]+Number(rank===1))return;
 const signatures=sc.signatureSpells??[];
 if(new Set(signatures.map(norm)).size!==signatures.length)return;
 const priorSignatureRanks=signatures.map(n=>known.find(s=>norm(s.name)===norm(n))?.rank);
 const expected=pc.level>=3?ranks.map(Number):[];
 if(priorSignatureRanks.length!==expected.length||expected.some(rank=>!priorSignatureRanks.includes(rank)))return;
 const rank=Math.ceil(toLevel/2),learnCount=after[rank]-(before[rank]??0);
 const candidates=listCompendiumSpells(s=>!!s.sourceId&&s.r>0&&s.r<=rank&&!s.fo&&!s.t.includes('ritual')&&s.tr.includes('occult')&&(!s.ra||s.ra==='common')&&!names.includes(norm(s.n)))
 .map(s=>({sourceId:s.sourceId!,name:s.n,baseRank:s.r})).sort((a,b)=>b.baseRank-a.baseRank||a.name.localeCompare(b.name)||a.sourceId.localeCompare(b.sourceId));
 return {rank,learnCount,signatureRanks:toLevel===3?[1,2]:toLevel%2===1?[rank]:[],candidates,pool:sc};
}

function learned(req:Requirement,sourceIds:readonly string[],level:number):SpellEntry[]|undefined{
 if(!Array.isArray(sourceIds)||sourceIds.length>req.learnCount||new Set(sourceIds).size!==sourceIds.length)return;
 const spells:SpellEntry[]=[];
 for(const id of sourceIds){
  const choice=req.candidates.find(c=>c.sourceId===id);
  if(!choice)return;
  const entry=resolveSpellEntry(choice.name,req.rank,'occult',level);
  if(entry.publishedSpellSourceId!==id||entry.rank!==req.rank||entry.isFocus||entry.isInnate||entry.isCantrip)return;
  spells.push(entry);
 }
 return spells;
}
export function repertoireSignatureOptions(req:Requirement,ids:readonly string[],level:number){
 const added=learned(req,ids,level);
 if(!added)return [];
 return req.signatureRanks.map(rank=>({rank,options:[...ranked(req.pool),...added].filter(s=>s.rank===rank&&!!s.publishedSpellSourceId)
 .map(s=>({sourceId:s.publishedSpellSourceId!,name:s.name}))}));
}
export function suggestBardRepertoire(req:Requirement,level:number):RepertoireAdvanceChoices|undefined{
 const learnedSourceIds:string[]=[];
 for(const c of req.candidates){
  if(learnedSourceIds.length===req.learnCount)break;
  const next=[...learnedSourceIds,c.sourceId];
  if(learned(req,next,level))learnedSourceIds.push(c.sourceId);
 }
 if(learnedSourceIds.length!==req.learnCount)return;
 const signatures=repertoireSignatureOptions(req,learnedSourceIds,level).flatMap(s=>s.options[0]?[{rank:s.rank,sourceId:s.options[0].sourceId}]:[]);
 if(signatures.length!==req.signatureRanks.length)return;
 return {learnedSourceIds,signatures};
}
/** Validate exactly the new repertoire and signature entitlements, without
 * refunding resources or granting every spell at the newly unlocked rank. */
export function settleBardRepertoire(req:Requirement,projected:SpellcasterProfile,level:number,choices:RepertoireAdvanceChoices|undefined){
 if(!choices||!Array.isArray(choices.learnedSourceIds)||!Array.isArray(choices.signatures)||choices.learnedSourceIds.length!==req.learnCount)
  return failure('Choose exactly '+req.learnCount+' rank '+req.rank+' repertoire spell(s)');
 const added=learned(req,choices.learnedSourceIds,level);
 if(!added)return failure('Repertoire spell source, access or rank is invalid');
 const options=repertoireSignatureOptions(req,choices.learnedSourceIds,level);
 if(choices.signatures.some(s=>!s||typeof s.sourceId!=='string'||!Number.isSafeInteger(s.rank))||choices.signatures.length!==options.length||new Set(choices.signatures.map(s=>s.rank)).size!==options.length)return failure('Choose one new signature spell for each required rank');
 const names:string[]=[];
 for(const row of options){
  const selected=choices.signatures.find(s=>s.rank===row.rank);
  const spell=row.options.find(s=>s.sourceId===selected?.sourceId);
  if(!spell)return failure('Signature spell must be learned at the selected rank');
  names.push(spell.name);
 }
 const capacity=ordinary(level);
 if(projected.name!==req.pool.name||projected.tradition!==req.pool.tradition||slotRanks(projected).join(',')!==Object.keys(capacity).join(',')||
 Object.entries(capacity).some(([rank,count])=>projected.slotsMax[Number(rank)]!==count))return failure('Spell pool capacity changed unexpectedly');
 const spells=[...projected.spells.filter(s=>s.isCantrip||s.rank===0),...ranked(req.pool),...added];
 const slotsUsed=Object.fromEntries(Object.keys(capacity).map(r=>[r,req.pool.slotsUsed[Number(r)]??0]));
 return {ok:true as const,pool:{...projected,spells,slotsUsed,signatureSpells:[...(req.pool.signatureSpells??[]),...names]},highlights:[...added.map(s=>'Learned: '+s.name),...names.map(n=>'Signature: '+n)]};
}
