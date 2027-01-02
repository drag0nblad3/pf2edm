import type {CharacterSheet,SpellcasterProfile} from '../../../types/pf2e';
import {SPELL_POOL_BY_TRADITION} from '../../../data/characterBuilder/spellPools';
import type {DedicationChoices} from '../../archetypeDedications';
import {listCompendiumSpells,lookupCompendiumSpell,normalizeRulesName} from '../../pf2eRulesCompendium';
import {isDniCompendiumSpell} from '../../compendium/contentDni';
import {optionSupport} from '../../optionSupport';
import {archetypeRankOneGrants} from './archetypeRankOneGrants';
import {acquireArchetypeSpell,archetypeCasterEntitlement,archetypeSpellChoices,toggleArchetypeSignature} from './archetypeSlots';
import {dragonArcanaChoices} from './dragonArcana';

/** The ranked spells of a casting archetype, chosen as the character is made. Levelling up asks for the same ones one rank at a time. */
type Owner=Pick<CharacterSheet,'feats'|'level'|'skills'>;
const ranksOf=(pc:Owner)=>Object.fromEntries(Object.entries(pc.skills).map(([key,v])=>[key,v.profRank]));
const dedicationOf=(pc:Owner,sc:SpellcasterProfile)=>sc.castingSource==='archetype'?pc.feats.find(f=>!!f.publishedFeatSourceId&&f.publishedFeatSourceId===sc.archetypeDedicationSourceId)?.name:undefined;
const ranked=(sc:SpellcasterProfile,rank:number)=>sc.spells.filter(s=>s.rank===rank&&!s.isCantrip&&!s.isFocus&&!s.isInnate).map(s=>s.name);

const byList=new Map<string,string[]>();
function commonSpells(tradition:string,rank:number):string[]{
 const key=tradition+rank,had=byList.get(key);
 if(had)return had;
 const names=listCompendiumSpells(s=>s.r===rank&&!s.fo&&!!s.sourceId&&(s.tr as readonly string[]).includes(tradition)&&(!s.ra||s.ra==='common')&&!isDniCompendiumSpell(s)).map(s=>s.n).sort((a,b)=>a.localeCompare(b));
 byList.set(key,names);
 return names;
}
/** Every spell this archetype may learn at a rank: its own grants, then the tradition's common spells. */
export function createdSpellOptions(pc:CharacterSheet,sc:SpellcasterProfile,rank:number):string[]{
 return [...new Set([...(rank===1?archetypeRankOneGrants(pc,sc).map(s=>s.name):[]),...commonSpells(sc.tradition,rank),...dragonArcanaChoices(pc,sc,rank,true).map(s=>s.n)])];
}
/** What to suggest first: a granted spell, a staple, then whatever plays. */
function suggestions(pc:CharacterSheet,sc:SpellcasterProfile,rank:number):string[]{
 const pools=SPELL_POOL_BY_TRADITION as unknown as Record<string,Record<string,string[]>|undefined>;
 const all=createdSpellOptions(pc,sc,rank),plays=(['complete','partial'] as const).flatMap(status=>all.filter(n=>optionSupport('spell',n)===status));
 return [...(rank===1?archetypeRankOneGrants(pc,sc).map(s=>s.name):[]),...(pools[sc.tradition]?.['rank'+rank]??[]).filter(n=>lookupCompendiumSpell(n)?.r===rank),...plays,...all];
}
export interface CreatedArchetypeRepertoire {dedication:string;caster:SpellcasterProfile;ranks:{rank:number;spells:string[]}[];signatures:string[];signatureLimit:number}
/** The archetype casters a built character has, with what each has learned. */
export function createdArchetypeRepertoires(pc:CharacterSheet):CreatedArchetypeRepertoire[]{
 return pc.spellcasters.flatMap(caster=>{
  const dedication=dedicationOf(pc,caster);
  if(!dedication)return [];
  const ranks=Object.keys(caster.slotsMax).map(Number).sort((a,b)=>a-b).map(rank=>({rank,spells:ranked(caster,rank)})).filter(r=>r.spells.length);
  return ranks.length?[{dedication,caster,ranks,signatures:caster.signatureSpells??[],signatureLimit:archetypeCasterEntitlement(pc,caster)?.signatureLimit??0}]:[];
 });
}
/** Fill every rank the archetype's feats opened: the player's picks first, then suggestions. Full-list casters prepare instead. */
export function withCreatedArchetypeSpells(pc:CharacterSheet,choices:DedicationChoices|undefined):CharacterSheet{
 const skills=ranksOf(pc);let changed=false;
 const spellcasters=pc.spellcasters.map(sc=>{
  const dedication=dedicationOf(pc,sc),open=dedication?archetypeSpellChoices(sc,pc.feats,pc.level,skills).filter(c=>c.rank>0):[];
  if(!open.length)return sc;
  const picks=choices?.[dedication!];let next=sc;
  for(const {rank} of open){
   const left=()=>archetypeSpellChoices(next,pc.feats,pc.level,skills).some(c=>c.rank===rank);
   for(const source of [()=>picks?.spells?.[rank]??[],()=>suggestions(pc,sc,rank)])if(left())for(const name of source()){
    if(!left())break;
    next=acquireArchetypeSpell(next,pc.feats,pc.level,skills,rank,name);
   }
  }
  const limit=archetypeCasterEntitlement(pc,next)?.signatureLimit??0;
  // A spell of the lowest rank gains most from being heightened freely.
  for(const name of [...(picks?.signatures??[]),...next.spells.filter(s=>s.rank>0&&!s.isCantrip&&!s.isFocus&&!s.isInnate).sort((a,b)=>a.rank-b.rank).map(s=>s.name)])
   if((next.signatureSpells?.length??0)<limit&&!next.signatureSpells?.some(n=>normalizeRulesName(n)===normalizeRulesName(name)))next=toggleArchetypeSignature(pc,next,name);
  changed||=next!==sc;
  return next;
 });
 return changed?{...pc,spellcasters}:pc;
}
