import {dragonArcanaAccess,resolveDragonArcanaSpell} from './rules/spellcasting/dragonArcana';
import type {CharacterBuilderDraft} from './characterBuilderDraft';
import type {SpellcasterProfile,SpellEntry,ProficiencyRank,ImportedFeat} from '../types/pf2e';
import {listCompendiumSpells,lookupCompendiumSpell,normalizeRulesName} from './pf2eRulesCompendium';
import {resolveSpellEntry} from './pf2eCompendium';
import {ensurePreparedSlots} from './rules/spellcasting/preparation';

/** Impossible Magic, Necromancer Spells per Day; War of Immortals,
 * Animist Spells per Day (prepared column). Rank 10 is a separate class
 * feature, not an ordinary slot. Current playable advancement target 1–8.
 * https://pathdb.net/classes/necromancer
 * https://pf2e.fyi/class/animist
 */
export function reducedPreparedCapacity(level:number){
 const capacity:Record<number,number>={};
 if(!Number.isSafeInteger(level)||level<1||level>20)return capacity;
 for(let rank=1;rank<=Math.min(9,Math.ceil(level/2));rank++)capacity[rank]=level===rank*2-1?1:2;
 return capacity;
}
const fields=['selectedCantrips','selectedRank1Spells','selectedRank2Spells','selectedRank3Spells','selectedRank4Spells','selectedRank5Spells'] as const;
/** The high-level creation preset spends both new book choices at the newest
 * rank; the actual advancement transaction permits any unlocked rank. */
export function dirgePresetChoiceCount(level:number,rank:number){
 if(rank===0)return 8;
 if(rank===1)return level===1?4:6;
 const unlock=rank*2-1;
 return level<unlock?0:level===unlock?2:4;
}
const norm=normalizeRulesName;
const eligible=(rank:number,level=1,feats:readonly ImportedFeat[]=[])=>listCompendiumSpells(s=>!!s.sourceId&&s.r===rank&&!s.fo&&(s.tr.includes('occult')||dragonArcanaAccess({level,feats},{castingType:'prepared',tradition:'occult',slotsMax:reducedPreparedCapacity(level)},s))&&!s.t.includes('ritual')&&(!s.ra||s.ra==='common')&&norm(s.n)!=='harm');
function dirgeChoices(names:readonly string[],rank:number,level:number,feats:readonly ImportedFeat[]=[]){
 const byName=new Map(eligible(rank,level,feats).map(s=>[norm(s.n),s]));
 const unique=new Map<string,SpellEntry>();
 for(const name of names){
  const hit=byName.get(norm(name));if(!hit||unique.has(hit.sourceId!))continue;
  const entry=resolveDragonArcanaSpell({level,feats},{castingType:'prepared',tradition:'occult',slotsMax:reducedPreparedCapacity(level)},hit.n,rank)??resolveSpellEntry(hit.n,rank,'occult',level);
  if(entry.publishedSpellSourceId===hit.sourceId)unique.set(hit.sourceId!,entry);
 }
 return [...unique.values()].slice(0,dirgePresetChoiceCount(level,rank));
}
export function recommendedDirge(level:number){
 const result:Partial<Pick<CharacterBuilderDraft,typeof fields[number]>>={};
 fields.forEach((field,rank)=>{
  result[field]=dirgeChoices(eligible(rank).map(s=>s.n),rank,level).map(s=>s.name);
 });
 return result;
}
export function validDirgeDraft(draft:CharacterBuilderDraft,feats:readonly ImportedFeat[]=[]){
 if(draft.className!=='Necromancer')return true;
 return fields.every((field,rank)=>{
  const picks=draft[field]??[];
  return picks.length===dirgePresetChoiceCount(draft.level,rank)&&dirgeChoices(picks,rank,draft.level,feats).length===picks.length;
 });
}
/** Harm is explicitly granted as occult by Necromancer Spellcasting.
 * Bind the exact printed spell via its normal tradition before projecting
 * the class-granted casting tradition. No arbitrary off-list selection. */
export function necromancerHarm(level:number){
 const hit=lookupCompendiumSpell('Harm');
 const harm=resolveSpellEntry('Harm',1,'divine',level);
 return hit?.sourceId&&harm.publishedSpellSourceId===hit.sourceId?{...harm,tradition:'occult' as const}:undefined;
}
export function buildNecromancerDirge(draft:CharacterBuilderDraft,level:number,int:number,rank:ProficiencyRank,cantripCapacity:number,feats:readonly ImportedFeat[]=[]):SpellcasterProfile{
 const slotsMax=reducedPreparedCapacity(level);
 const harm=necromancerHarm(level);
 const spells=fields.flatMap((field,r)=>dirgeChoices(draft[field]??[],r,level,feats));
 if(harm)spells.push(harm);
 return ensurePreparedSlots({
  castingSource:'class',name:'Necromancer (Occult)',tradition:'occult',castingType:'prepared',preparationAccess:'known',
  ability:'int',proficiencyRank:rank,attackBonus:int+level+rank,spellDC:10+int+level+rank,
  slotsMax,slotsUsed:Object.fromEntries(Object.keys(slotsMax).map(r=>[r,0])),spells,
  preparedCantrips:spells.filter(s=>s.isCantrip).slice(0,cantripCapacity).map(s=>s.name),
 });
}
