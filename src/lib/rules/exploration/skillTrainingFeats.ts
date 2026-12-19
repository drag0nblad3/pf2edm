import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {ownsBardicLore,ownsBamboozlingPerformance} from '../integration/bardFeatures';
import {deceptiveTacticsPermanentRank} from '../combat/classFeatPassives';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {effectiveCombatSkillRank} from '../integration/temporaryMutagenSkills';
import {thicketUntrainedDeception} from '../integration/liveCompiledEffects';
import type {CompiledEffectState} from '../effects/compiledEffects';
import type {CharacterSheet,Combatant,ImportedFeat,ProficiencyRank,SkillKey} from '../../../types/pf2e';
import {warfareLoreRank} from '../../commanderTactics';
import {ALL_SKILLS} from '../../pf2eRules';
import {lookupCompendiumFeat} from '../../pf2eRulesCompendium';
import {isDniFeat} from '../../compendium/contentDni';
import featLinks from '../../../data/compendium/feats-source-links.json';
import {canAttemptSkillAction,type SkillActionOwner} from './skillActionAccess';

export const skillTrainingFeatNames={"additionalLore":"Additional Lore","specialtyCrafting":"specialty crafting","terrainExpertise":"terrain expertise","automaticKnowledge":"automatic knowledge","skillTraining":"skill training"} as const;

function choice(name:string,feat:string,extra?:string):string|undefined{
 const n=name.trim().toLowerCase().replace(/\s+/g,' '),e=extra?.trim().toLowerCase().replace(/\s+/g,' ');
 const match=n===feat?e:n.startsWith(feat+' (')&&n.endsWith(')')?n.slice(feat.length+2,-1).trim():
   n.startsWith(feat+':')?n.slice(feat.length+1).trim():n.startsWith(feat+' - ')?n.slice(feat.length+3).trim():undefined;
 return match&&(!e||e===match)?match:undefined;
}
// Published Specialty Crafting ChoiceSet; selection is explicit and normalized.
export const CRAFT_SPECIALTIES=['alchemy','artistry','blacksmithing','bookmaking','glassmaking','leatherworking','pottery','shipbuilding','stonemasonry','tailoring','weaving','woodworking'] as const;
export function specialtyCraftingChoice(name:string,extra?:string){
 const selected=choice(name,skillTrainingFeatNames.specialtyCrafting,extra);
 return CRAFT_SPECIALTIES.find(s=>s===selected);
}
export const TERRAIN_STALKER_TYPES=['rubble','snow','underbrush'] as const;
export function terrainStalkerChoice(name:string,extra?:string){
 const selected=choice(name,'terrain stalker',extra);
 return TERRAIN_STALKER_TYPES.find(t=>t===selected);
}
export const TERRAIN_SPECIALTIES=['aquatic','arctic','desert','forest','mountain','plains','sky','swamp','underground'] as const;
export type TerrainSpecialty=typeof TERRAIN_SPECIALTIES[number];
export function terrainExpertiseChoice(name:string,extra?:string){
 const selected=choice(name,skillTrainingFeatNames.terrainExpertise,extra);
 return TERRAIN_SPECIALTIES.find(t=>t===selected);
}
export const RECALL_KNOWLEDGE_SKILLS:readonly SkillKey[]=['arcana','crafting','medicine','nature','occultism','religion','society'];
export function automaticKnowledgeChoice(name:string,extra?:string):{skill:SkillKey}|{lore:string}|undefined{
 const selected=choice(name,skillTrainingFeatNames.automaticKnowledge,extra);
 if(!selected)return;
 const skill=RECALL_KNOWLEDGE_SKILLS.find(s=>s===selected);
 if(skill)return {skill};
 if(/\s+lore$|^lore[: ]/.test(selected)){
  const lore=loreIdentity(selected);
  if(lore&&lore!=='lore')return {lore};
 }
}
export function skillTrainingChoice(name:string,extra?:string):SkillKey|undefined{
 const selected=choice(name,skillTrainingFeatNames.skillTraining,extra);
 return ALL_SKILLS.find(s=>s.key===selected)?.key;
}
export function loreIdentity(name:string):string{
 return name.trim().toLowerCase().replace(/\s+/g,' ').replace(/\s+lore$/,'').replace(/^lore[: ]+/,'').trim();
}
export function additionalLoreChoice(name:string,extra?:string):string|undefined{
 const selected=choice(name,'additional lore',extra);
 if(!selected)return;
 const normalized=loreIdentity(selected);
 // Do not accept the generic Lore skill or a standard skill as a subcategory.
 return normalized&&normalized!=='lore'&&normalized.length<=80&&/^[\p{L}\p{N}][\p{L}\p{N} '\-’]*$/u.test(normalized)&&!ALL_SKILLS.some(s=>s.key===normalized)?normalized:undefined;
}
export function loreAssuranceChoice(name:string,extra?:string):string|undefined{
 const selected=choice(name,'assurance',extra);
 return selected&&(/\s+lore$|^lore[: ]/.test(selected))?loreIdentity(selected)||undefined:undefined;
}
export function additionalLoreRank(level:number):ProficiencyRank{
 return level>=15?8:level>=7?6:level>=3?4:2;
}
type Lore=CharacterSheet['lores'][number];
/** Shared named-Lore proficiency floor. Callers establish the actual owned
 * grant and rank; this operation only reconciles a unique statistic. */
export function projectNamedLoreRankFloor(lores:readonly Lore[],name:string,rank:ProficiencyRank,level:number,intelligence:number):Lore[]{
 const result=[...lores],key=loreIdentity(name);
 if(!key||rank===0)return result;
 const indices=result.flatMap((l,i)=>loreIdentity(l.name)===key?[i]:[]);
 if(indices.length>1)return result;
 if(indices.length===0){result.push({name,profRank:rank,modifier:intelligence+level+rank});return result;}
 const i=indices[0],current=result[i];
 if(current.profRank<rank)result[i]={...current,profRank:rank,modifier:current.modifier+rank-current.profRank+(current.profRank===0?level:0)};
 return result;
}
/** Fixed Additional Lore children named in the pinned feat text. A grant
 * owns its Lore identity and normal Additional Lore rank curve; it consumes
 * no separately purchased feat slot. Unchosen/replacement Lores are not
 * inferred (Pirate and Gladiator's extra trained choice remain separate). */
const fixedAdditionalLoreGrants=[
 {sourceId:'feats:JuEUNrvsxOYdXeYL',name:'Viking Dedication',minimumLevel:2,lores:['sailing','warfare']},
 {sourceId:'feats:Dm0YMEvSY0qg0jA0',name:'Gladiator Dedication',minimumLevel:2,lores:['gladiatorial']},
] as const;
function ownedFixedAdditionalLores(feats:readonly ImportedFeat[],level:number):Set<string>{
 const out=new Set<string>();
 for(const grant of fixedAdditionalLoreGrants){
   const rows=feats.filter(f=>f.name===grant.name&&f.category==='Archetype'&&!!f.slot&&
    Number.isSafeInteger(f.level)&&f.level>=grant.minimumLevel&&f.level<=level&&
    (f.sourceLink?f.sourceLink.documentId===grant.sourceId&&f.sourceLink.revision===featLinks.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===grant.sourceId):f.publishedFeatSourceId===grant.sourceId)&&
    !isDniFeat(f.name,grant.sourceId));
   if(rows.length===1)for(const lore of grant.lores)out.add(lore);
 }
 return out;
}
function projectFixedAdditionalLores(lores:readonly Lore[],feats:readonly ImportedFeat[],level:number,intelligence:number):Lore[]{
 let result=[...lores];
 const rank=additionalLoreRank(level);
 for(const id of ownedFixedAdditionalLores(feats,level)){
  const name=id.replace(/(^|[ -])\p{L}/gu,c=>c.toUpperCase())+' Lore';
  result=projectNamedLoreRankFloor(result,name,rank,level,intelligence);
 }
 return result;
}
export const KNOW_THE_BEAT_LORES=['guild','legal','mercantile','underworld'] as const;
export function knowTheBeatChoice(name:string,extra?:string){
 const selected=choice(name,'know the beat',extra);
 const id=selected?loreIdentity(selected):undefined;
 return KNOW_THE_BEAT_LORES.find(l=>l===id);
}
/** Know the Beat grants trained (not automatically scaling) Lore from an explicit recorded choice. */
export function projectKnowTheBeatLore(lores:readonly Lore[],feats:readonly ImportedFeat[],level:number,intelligence:number):Lore[]{
 const result=[...lores],source='feats:9lyFxaoZjF1ZjVN9',dedication='feats:UyyrFtPWOo0qvXOv';
 const owns=(f:ImportedFeat,id:string,minimum:number,category:ImportedFeat['category'])=>
  (f.category===category||id===source&&f.category==='Archetype')&&Number.isSafeInteger(f.level)&&f.level>=minimum&&f.level<=level&&
  (f.sourceLink?f.sourceLink.documentId===id&&f.sourceLink.revision===featLinks.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===id):f.publishedFeatSourceId===id)&&!isDniFeat(f.name,id);
 if(!feats.some(f=>owns(f,dedication,2,'Archetype')))return result;
 const rows=feats.filter(f=>owns(f,source,3,'Skill')&&!!f.slot);
 if(rows.length!==1)return result;
 const id=knowTheBeatChoice(rows[0].name,rows[0].extra);
 if(!id)return result;
 return projectNamedLoreRankFloor(result,id[0].toUpperCase()+id.slice(1)+' Lore',2,level,intelligence);
}
/** Fixed trained Lore, rather than the scaling Additional Lore feat. */
export function projectClassFeatLores(lores:readonly Lore[],feats:readonly ImportedFeat[],level:number,intelligence:number,className?:string,occultismRank=0):Lore[]{
 if(ownsBardicLore({side:'pc',className,level,feats}))
  return projectNamedLoreRankFloor(lores,'Bardic Lore',occultismRank===8?4:2,level,intelligence);
 if(!ownsReviewedClassFeat({side:'pc',className,level,feats},{source:'feats:pgIrr8xrlCXbRAeo',name:'Underworld Investigator',className:'investigator',level:1},true))return [...lores];
 return projectNamedLoreRankFloor(lores,'Underworld Lore',2,level,intelligence);
}
/** Build a new specific Lore from an assigned skill/general feat. */
export function builderAdditionalLores(feats:readonly ImportedFeat[],base:readonly Lore[],level:number,intelligence:number,className?:string):Lore[]{
 const lores=[...base],seen=new Set(base.map(l=>loreIdentity(l.name)));
 for(const feat of feats){
   const id=additionalLoreChoice(feat.name,feat.extra);
   if(!id||!feat.slot||feat.category!=='Skill'||feat.isFreeArchetype||seen.has(id))continue;
   const source=lookupCompendiumFeat(skillTrainingFeatNames.additionalLore);
   if(!source?.rm||source.src!==feat.sourceBook||feat.level<source.l||feat.level>level)continue;
   seen.add(id);
   const rank=additionalLoreRank(level);
   const name=id.replace(/(^|[ -])\p{L}/gu,s=>s.toUpperCase())+' Lore';
   lores.push({name,profRank:rank,modifier:intelligence+level+rank});
 }
 return projectClassFeatLores(projectKnowTheBeatLore(projectFixedAdditionalLores(lores,feats,level,intelligence),feats,level,intelligence),feats,level,intelligence,className);
}
/** Only native builder-derived Lore increases are applied here. Imported
 * blueprints have their own advancement path; do not double-count them. */
export function advanceAdditionalLores(pc:CharacterSheet,toLevel:number,intelligenceDelta:number):Lore[]{
 const fixed=pc.source==='builder'?ownedFixedAdditionalLores(pc.feats,pc.level):new Set<string>();
 const advanced=pc.lores.map(l=>{
   const id=loreIdentity(l.name);
   const feat=pc.source==='builder'&&pc.feats.find(f=>additionalLoreChoice(f.name,f.extra)===id&&f.category==='Skill'&&!!f.slot&&!f.isFreeArchetype&&f.sourceBook===lookupCompendiumFeat(skillTrainingFeatNames.additionalLore)?.src&&f.level<=pc.level);
   const necromancerRank=pc.className==='Necromancer'&&id==='undead'&&pc.feats.some(f=>f.category==='Feature'&&f.publishedFeatSourceId==='class-features:kSSD172CQdHmfvoH'&&f.level===1)?(toLevel>=15?8:toLevel>=7?6:toLevel>=3?4:2):0;
   const special=pc.source==='builder'&&(id==='loremaster'&&ownedArchetypeGrant({...pc,side:'pc'},'loremaster')||id==='gossip'&&ownedArchetypeGrant({...pc,side:'pc'},'gossipLore'));
   const expert=!!special&&(id==='gossip'?pc.skills.society?.profRank===8: (['arcana','occultism','religion','society'] as const).some(s=>pc.skills[s]?.profRank===8));
   const rank:ProficiencyRank=expert?Math.max(l.profRank,4) as ProficiencyRank:necromancerRank?Math.max(l.profRank,necromancerRank) as ProficiencyRank:pc.source==='builder'&&pc.className==='Commander'&&id==='warfare'&&pc.feats.some(f=>f.publishedFeatSourceId==='class-features:2IysodKQuf62jmd7')?Math.max(l.profRank,warfareLoreRank(toLevel)) as ProficiencyRank:(feat||fixed.has(id)&&pc.lores.filter(x=>loreIdentity(x.name)===id).length===1)?Math.max(l.profRank,additionalLoreRank(toLevel)) as ProficiencyRank:l.profRank;
   return {...l,profRank:rank,modifier:l.modifier+intelligenceDelta+(rank>0?toLevel+rank-(l.profRank>0?pc.level+l.profRank:0):0)};
 });
 // Older native sheets can have an unparameterized grant or missing row.
 // Reconcile the exact granted identities at the new level, not imported
 // sheets and not unrelated Lore choices.
 return pc.source==='builder'?projectClassFeatLores(projectKnowTheBeatLore(projectFixedAdditionalLores(advanced,pc.feats.filter(f=>f.level<=pc.level),toLevel,pc.attributes.int+intelligenceDelta),pc.feats.filter(f=>f.level<=pc.level),toLevel,pc.attributes.int+intelligenceDelta),pc.feats.filter(f=>f.level<=pc.level),toLevel,pc.attributes.int+intelligenceDelta,pc.className,pc.skills.occultism?.profRank):advanced;
}

/** Lore-specific Assurance never applies to a different Lore or a normal skill. */
export function loreAssuranceResult(owner:{level:number;lores?:readonly {name:string;profRank?:number}[];feats?:readonly Pick<ImportedFeat,'name'|'extra'>[]},name:string):number|undefined{
 const key=loreIdentity(name);
 if(!key||!Number.isSafeInteger(owner.level)||owner.level<1||owner.level>20)return;
 const matches=owner.lores?.filter(l=>loreIdentity(l.name)===key)??[];
 if(matches.length!==1||![2,4,6,8].includes(matches[0].profRank??0))return;
 if(!owner.feats?.some(f=>loreAssuranceChoice(f.name,f.extra)===key))return;
 return 10+owner.level+matches[0].profRank!;
}

/** Player Core trained-only encounter skill actions used on the tactical
 * board: Feint (Deception) and Disarm (Athletics). Untrained Improvisation
 * does not let you use trained actions. */
export function tacticalSkillTrainingAllows(actor:SkillActionOwner&{compiledEffects?:CompiledEffectState;skillRanks?:Partial<Record<string,number>>}&Partial<Pick<Combatant,'conditions'|'skills'|'playerAttributes'|'sourceCharacterId'|'className'|'lores'|'masterCombatantId'|'playerSubclass'|'playerSpecials'>>,kind:string):boolean{
 const skill=kind==='feint'?'deception':kind==='disarm'?'athletics':undefined;
 return !skill||canAttemptSkillAction(actor,effectiveCombatSkillRank(actor,skill),2)||kind==='feint'&&(ownsBamboozlingPerformance({...actor,side:actor.side==='pc'?'pc':undefined,skillRanks:undefined})&&(effectiveCombatSkillRank(actor,'performance')??0)>=2||effectiveCombatSkillRank(actor,'deception')===0&&thicketUntrainedDeception(actor)||(deceptiveTacticsPermanentRank({...actor,side:actor.side==='pc'?'pc':undefined})??0)>=2);
}

export {fixedAdditionalLoreGrants};
