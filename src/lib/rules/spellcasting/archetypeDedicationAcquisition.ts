import {archetypeApparitionOptions,projectArchetypeApparitionSpells} from './archetypeAnimist';
import {standardPsiChoices} from './archetypePsychic';
import type {AttributeKey,SpellEntry,CharacterSheet,ImportedFeat,ProficiencyRank,SkillKey,SpellcasterProfile} from '../../../types/pf2e';
import {findDedication,CLERIC_DEDICATION_DEITIES,type DedicationOption,type SpellTradition} from '../../../data/archetypes/dedications';
import {isDniCompendiumFeat} from '../../compendium/contentDni';
import {lookupCompendiumFeat,type CompendiumFeat} from '../../pf2eRulesCompendium';
import {resolveDedications} from '../../archetypeDedications';
import {ORACLE_MYSTERIES} from '../../oracleClass';
import {createFamiliar} from '../../pf2eCompanions';
import {advanceVerifiedCasterRank} from '../../characterSheetPresentation';

const roots:Readonly<Record<string,string>>={
 'Bard Dedication':'feats:dIH771mt4PcVTyAs','Druid Dedication':'feats:vhw3n86TEs6laopA',
 'Magus Dedication':'feats:TxKWgxor49xntDlU','Sorcerer Dedication':'feats:5UQagWB13Z8xR5Z6',
 'Wizard Dedication':'feats:oQ6EZRFXbHWCx08C',
 'Cleric Dedication':'feats:smCDaPlpRDA47xjK','Oracle Dedication':'feats:OUNj8nXTHwGcEdlh',
 'Animist Dedication':'feats:5hFFM5TmhKYSQwtG','Necromancer Dedication':'feats:Tt6WVxyR4YjmvZLO',
 'Witch Dedication':'feats:y0vdu6DGhKKElmE6','Psychic Dedication':'feats:OW3W2vMARiojda7e',
};
export function reviewedCastingDedication(feat:CompendiumFeat){
 return !!feat.sourceId&&roots[feat.n]===feat.sourceId&&feat.l===2&&!isDniCompendiumFeat(feat);
}
type Choice={label:string;option?:DedicationOption;skills:SkillKey[];tradition:SpellTradition;sanctification?:CharacterSheet['sanctification'];ability?:AttributeKey;psi?:SpellEntry};
function choices(pc:CharacterSheet,feat:CompendiumFeat,settling=false):Choice[]{
 if(!reviewedCastingDedication(feat)||pc.source!=='builder'||pc.level<2)return [];
 const def=findDedication(feat.n),sc=def?.spellcasting;
 if(!def||!sc||def.className?.toLowerCase()===pc.className.toLowerCase()||
  pc.feats.filter(f=>f.publishedFeatSourceId===feat.sourceId||f.name===feat.n).length!==(settling?1:0)||
  pc.spellcasters.some(s=>s.archetypeDedicationSourceId===feat.sourceId||s.name.startsWith(def.name)))return [];
 if(pc.spellcasters.some(s=>advanceVerifiedCasterRank(s,pc.level,pc.level,pc.attributes[s.ability],pc.attributes[s.ability],0)===undefined))return [];
 // An existing familiar needs an explicit replacement/ownership decision.
 if(feat.n==='Witch Dedication'&&pc.companions?.some(p=>p.kind==='familiar'))return [];
 const options:readonly (DedicationOption|undefined)[]=def.option?.choices??[undefined];
 const result:Choice[]=[];
 for(const option of options){
  if(feat.n==='Animist Dedication'&&!archetypeApparitionOptions().some(a=>a.name===option?.name))continue;
  if(feat.n==='Oracle Dedication'&&(!option||!Object.hasOwn(ORACLE_MYSTERIES,option.name)))continue;
  const deity=feat.n==='Cleric Dedication'?CLERIC_DEDICATION_DEITIES.find(d=>d.name===option?.name):undefined;
  if(feat.n==='Cleric Dedication'&&!deity)continue;
  const sanctifications:readonly (CharacterSheet['sanctification'])[]=deity?deity.sanctification:[undefined];
  // A variable tradition with missing pinned data needs its own choice contract.
  const tradition=sc.tradition==='option'?option?.tradition:sc.tradition==='choice'?undefined:sc.tradition;
  if(!tradition)continue;
  const fixed:SkillKey[]=[];
  let unsupported=false;
  for(const grant of def.skills??[]){
   if(grant.kind==='train')fixed.push(grant.skill);
   else if(grant.kind==='trainOption'&&!grant.orSkill&&option?.skills?.length)fixed.push(...option.skills);
   else unsupported=true;
  }
  if(unsupported)continue;
  const walk=(index:number,trained:Set<SkillKey>,picks:SkillKey[])=>{
   if(index===fixed.length){
    for(const sanctification of sanctifications){
     if(sanctification&&pc.sanctification&&pc.sanctification!=='None'&&sanctification!=='None'&&sanctification!==pc.sanctification)continue;
     const psis:readonly (SpellEntry|undefined)[]=feat.n==='Psychic Dedication'&&option?standardPsiChoices(option.name,pc.level):[undefined];
     const abilities:readonly (AttributeKey|undefined)[]=feat.n==='Psychic Dedication'?(['int','cha'] as const).filter(a=>pc.attributes[a]>=2):[undefined];
     for(const psi of psis)for(const ability of abilities){
     const label=[option&&def.option?def.option.label+': '+option.name:feat.n==='Necromancer Dedication'?'Occult dirge':'Arcane spellbook',sanctification?'Sanctification: '+sanctification:undefined,ability?'Ability: '+ability:undefined,psi?'Psi cantrip: '+psi.name:undefined,picks.length?'Skills: '+picks.join(', '):undefined].filter(Boolean).join(' · ');
     result.push({label,option,skills:picks,tradition,sanctification,ability,psi});
     }
    }
    return;
   }
   const skill=fixed[index];
   if(!trained.has(skill)){walk(index+1,new Set([...trained,skill]),picks);return;}
   for(const key of Object.keys(pc.skills) as SkillKey[])if(pc.skills[key].profRank===0&&!trained.has(key))walk(index+1,new Set([...trained,key]),[...picks,key]);
  };
  walk(0,new Set((Object.keys(pc.skills) as SkillKey[]).filter(k=>pc.skills[k].profRank>0)),[]);
 }
 return result;
}
export function castingDedicationOptions(pc:CharacterSheet,feat:CompendiumFeat){
 return choices(pc,feat).map(x=>x.label);
}
/** Settle the exact recorded option and fallback skills with the existing
 * dedication resolver. No cantrip is guessed; the owned book/repertoire is
 * filled by the existing spell acquisition UI after advancement. */
export function acquireCastingDedication(pc:CharacterSheet,feat:CompendiumFeat,record:ImportedFeat):CharacterSheet|undefined{
 const picked=choices(pc,feat,true).find(x=>x.label===record.extra);
 const def=findDedication(feat.n);
 if(!picked||!def||record.name!==feat.n||record.category!=='Archetype'||record.level!==pc.level||!record.slot||record.publishedFeatSourceId!==feat.sourceId||
  lookupCompendiumFeat(feat.n)?.sourceId!==feat.sourceId)return;
 const ranks=Object.fromEntries(Object.entries(pc.skills).map(([key,value])=>[key,value.profRank])) as Record<SkillKey,ProficiencyRank>;
 const resolved=resolveDedications({className:pc.className,level:pc.level,feats:[{name:feat.n,level:pc.level}],baseSkillRanks:ranks,attributes:pc.attributes,classArmorRank:2,owned:new Set(),hasFamiliar:false,hasSlotSpellcasting:pc.spellcasters.some(s=>Object.values(s.slotsMax).some(Boolean)),choices:{[feat.n]:{option:picked.option?.name,skills:picked.skills,tradition:picked.tradition,ability:picked.ability}},cantripPool:()=>[]});
 const applied=resolved.applied[0],casting=resolved.spellcasting[0];
 if(!applied||applied.blocked||!casting||applied.skillPicks.length!==picked.skills.length||applied.skillPicks.some(p=>p.defaulted)||casting.tradition!==picked.tradition)return;
 const rank=Math.max(2,...pc.spellcasters.map(s=>s.proficiencyRank??0)) as ProficiencyRank;
 const stat=(s:SpellcasterProfile):SpellcasterProfile=>({...s,proficiencyRank:rank,attackBonus:pc.attributes[s.ability]+pc.level+rank,spellDC:10+pc.attributes[s.ability]+pc.level+rank});
 const caster=stat({name:def.name+' ('+casting.tradition[0].toUpperCase()+casting.tradition.slice(1)+')',castingSource:'archetype',archetypeDedicationSourceId:feat.sourceId,...(picked.psi||feat.n==='Animist Dedication'?{}:{archetypeCantripAcquisition:true as const}),
  tradition:casting.tradition,castingType:casting.castingType,ability:casting.ability,proficiencyRank:rank,attackBonus:0,spellDC:0,slotsMax:{},slotsUsed:{},spells:picked.psi?[picked.psi]:[],
  ...(casting.castingType==='prepared'?{preparationAccess:feat.n==='Animist Dedication'?'tradition' as const:'known' as const,preparedCantrips:[]}: {})});
 const skills={...pc.skills};
 for(const key of Object.keys(skills) as SkillKey[]){
  const prior=skills[key],next=resolved.skillRanks[key];
  if(next>prior.profRank)skills[key]={...prior,profRank:next,modifier:prior.modifier+next-prior.profRank+(prior.profRank===0?pc.level:0)};
 }
 const companions=feat.n==='Witch Dedication'?[...(pc.companions??[]),{...createFamiliar(pc.level,pc.ac,'Familiar'),id:pc.id+':'+feat.sourceId+':familiar'}]:pc.companions;
 const deity=picked.sanctification?CLERIC_DEDICATION_DEITIES.find(d=>d.name===picked.option?.name):undefined;
 return {...pc,skills,languages:[...new Set([...pc.languages,...resolved.languages])],spellcasters:[...pc.spellcasters.map(stat),projectArchetypeApparitionSpells(pc,caster)],
  ...(companions?{companions}:{}),
  ...(picked.sanctification&&picked.sanctification!=='None'?{sanctification:picked.sanctification}:{}),
  ...(deity?{specials:[...pc.specials,'Deity: '+deity.name]}:{})};
}
