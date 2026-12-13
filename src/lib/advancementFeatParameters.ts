import {classifyImportedFeat} from './pf2eCompendium';
import {isDniFeat} from './compendium/contentDni';
import {ownedArchetypeGrant} from './rules/imports/archetypeGrants';
import {isSpiritCompanionChoice,spiritCompanionOptions,applySpiritCompanionAcquisition} from './archetypeAdvancement';
import {isHybridFocusChoice,hybridFocusOptions} from './rules/spellcasting/archetypeChosenFocus';
import {reviewedCastingDedication,castingDedicationOptions,acquireCastingDedication} from './rules/spellcasting/archetypeDedicationAcquisition';
import type {CharacterSheet,ImportedFeat} from '../types/pf2e';
import {ALL_SKILLS} from './pf2eRules';
import {additionalLoreChoice,builderAdditionalLores,loreAssuranceChoice,loreIdentity,skillTrainingChoice,automaticKnowledgeChoice,RECALL_KNOWLEDGE_SKILLS,specialtyCraftingChoice,CRAFT_SPECIALTIES,terrainExpertiseChoice,TERRAIN_SPECIALTIES} from './rules/exploration/skillTrainingFeats';
import {assuranceSkill,hasSkillAssurance} from './rules/exploration/medicineFeats';
import type {CompendiumFeat} from './pf2eRulesCompendium';

const pirateTrainingId='feats:i86JRWsFRpfEJnZP';
const pirateChildren=[{name:'Combat Climber',id:'feats:09PurtIanNUPfNRq'},{name:'Underwater Marauder',id:'feats:iOY6YfGBaOvMNAor'}] as const;
function pirateTrainingChoice(feat:CompendiumFeat){return feat.n==='Pirate Combat Training'&&feat.l===4&&feat.sourceId===pirateTrainingId&&!isDniFeat(feat.n,feat.sourceId);}
function pirateTrainingOptions(pc:CharacterSheet,feat:CompendiumFeat):string[]{
 if(!pirateTrainingChoice(feat)||pc.source!=='builder'||pc.level<4||pc.feats.some(f=>f.name===feat.n||f.publishedFeatSourceId===pirateTrainingId))return [];
 const preview={...classifyImportedFeat(feat.n,'Archetype',pc.level),slot:'Preview Pirate Combat Training'};
 if(!ownedArchetypeGrant({...pc,side:'pc',feats:[...pc.feats,preview]},'pirateWeapons'))return [];
 return pirateChildren.filter(child=>!isDniFeat(child.name,child.id)&&classifyImportedFeat(child.name,'Feature',pc.level).publishedFeatSourceId===child.id).map(child=>child.name);
}
function acquirePirateTraining(pc:CharacterSheet,feat:CompendiumFeat,record:ImportedFeat):CharacterSheet|undefined{
 if(!pirateTrainingChoice(feat)||record.publishedFeatSourceId!==pirateTrainingId||!ownedArchetypeGrant({...pc,side:'pc'},'pirateWeapons'))return;
 const before={...pc,feats:pc.feats.filter(f=>f.id!==record.id)};
 if(!record.extra||!pirateTrainingOptions(before,feat).includes(record.extra))return;
 const child=pirateChildren.find(c=>c.name===record.extra)!;
 const existing=pc.feats.filter(f=>f.name===child.name||f.publishedFeatSourceId===child.id||f.sourceLink?.documentId===child.id);
 if(existing.length)return existing.length===1&&existing[0].name===child.name&&existing[0].publishedFeatSourceId===child.id?pc:undefined;
 const grant=classifyImportedFeat(child.name,'Feature',pc.level);
 if(grant.publishedFeatSourceId!==child.id||isDniFeat(child.name,child.id))return;
 return {...pc,feats:[...pc.feats,{...grant,slot:'Granted by Pirate Combat Training'}]};
}

type ParameterKind='pirate-training'|'spirit-companion'|'hybrid-focus'|'casting-dedication'|'assurance'|'additional-lore'|'skill-training'|'automatic-knowledge'|'specialty-crafting'|'terrain-expertise';
/** Exact pinned published identities; a same-name legacy record is not
 * sufficient to grant training. Other ChoiceSets remain unresolved. */
const supported:Readonly<Record<string,ParameterKind>>={
 'feats:W6Gl9ePmItfDHji0':'assurance',
 'feats:BocFD2KV0qgUC76x':'additional-lore',
 'feats:P6icK2DbRoZ3H6kc':'skill-training',
 'feats:H3I2X0f7v4EzwxuN':'automatic-knowledge',
 'feats:QLeMH5mQgh28sa5o':'specialty-crafting',
 'feats:4tTkRyOQ0VuRBac3':'terrain-expertise',
};
export function advancementParameterKind(feat:CompendiumFeat):ParameterKind|undefined{
 if(pirateTrainingChoice(feat))return 'pirate-training';
 if(isSpiritCompanionChoice(feat))return 'spirit-companion';
 if(isHybridFocusChoice(feat))return 'hybrid-focus';
 if(reviewedCastingDedication(feat))return 'casting-dedication';
 const kind=feat.sourceId&&Object.hasOwn(supported,feat.sourceId)?supported[feat.sourceId]:undefined;
 return feat.rm&&kind&&feat.n.toLowerCase()===kind.replace(/-/g,' ')?kind:undefined;
}
function chosenIdentity(kind:ParameterKind,name:string,extra?:string):string|undefined{
 if(kind==='assurance'){
   const skill=assuranceSkill(name,extra),lore=loreAssuranceChoice(name,extra);
   return skill?'skill:'+skill:lore?'lore:'+lore:undefined;
 }
 if(kind==='automatic-knowledge'){
   const chosen=automaticKnowledgeChoice(name,extra);
   return chosen?('skill' in chosen?'skill:'+chosen.skill:'lore:'+chosen.lore):undefined;
 }
 if(kind==='specialty-crafting')return specialtyCraftingChoice(name,extra);
 if(kind==='terrain-expertise')return terrainExpertiseChoice(name,extra);
 if(kind==='skill-training')return skillTrainingChoice(name,extra);
 return additionalLoreChoice(name,extra);
}
export function advancementParameterOptions(pc:CharacterSheet,feat:CompendiumFeat):{options:string[];allowNewLore:boolean}|undefined{
 const kind=advancementParameterKind(feat);
 if(!kind)return undefined;
 if(kind==='pirate-training')return {options:pirateTrainingOptions(pc,feat),allowNewLore:false};
 if(kind==='spirit-companion')return {options:spiritCompanionOptions(pc,feat),allowNewLore:false};
 if(kind==='hybrid-focus')return {options:hybridFocusOptions(pc,feat),allowNewLore:false};
 if(kind==='casting-dedication')return {options:castingDedicationOptions(pc,feat),allowNewLore:false};
 const used=new Set(pc.feats.map(f=>chosenIdentity(kind,f.name,f.extra)).filter(Boolean));
 const options=kind==='terrain-expertise'?(pc.skills.survival?.profRank>=2?TERRAIN_SPECIALTIES.filter(t=>!used.has(t)):[]):kind==='specialty-crafting'?(pc.skills.crafting?.profRank>=2&&!pc.feats.some(f=>f.publishedFeatSourceId===feat.sourceId||f.sourceLink?.documentId===feat.sourceId||specialtyCraftingChoice(f.name,f.extra))?[...CRAFT_SPECIALTIES]:[]):kind==='assurance'?[...ALL_SKILLS.filter(s=>pc.skills[s.key]?.profRank>=2&&!used.has('skill:'+s.key)).map(s=>s.key),
  ...pc.lores.filter(l=>l.profRank>=2&&!used.has('lore:'+loreIdentity(l.name))&&pc.lores.filter(x=>loreIdentity(x.name)===loreIdentity(l.name)).length===1).map(l=>loreIdentity(l.name)+' Lore')]:
  kind==='automatic-knowledge'?[...RECALL_KNOWLEDGE_SKILLS.filter(skill=>pc.skills[skill]?.profRank>=4&&hasSkillAssurance(pc,skill)&&!used.has('skill:'+skill)),
   ...pc.lores.filter(l=>l.profRank>=4&&pc.lores.filter(x=>loreIdentity(x.name)===loreIdentity(l.name)).length===1&&pc.feats.some(f=>loreAssuranceChoice(f.name,f.extra)===loreIdentity(l.name))&&!used.has('lore:'+loreIdentity(l.name))).map(l=>loreIdentity(l.name)+' Lore')]:
  kind==='skill-training'&&pc.attributes.int>=1?ALL_SKILLS.filter(s=>pc.skills[s.key]?.profRank===0&&!used.has(s.key)).map(s=>s.key):[];
 return {options,allowNewLore:kind==='additional-lore'&&pc.source==='builder'};
}
export function validateAdvancementParameter(pc:CharacterSheet,feat:CompendiumFeat,value:string|undefined):
 {ok:true;extra:string;identity:string}|{ok:false;reason:string}{
 const kind=advancementParameterKind(feat);
 if(!kind||typeof value!=='string'||!value.trim())return {ok:false,reason:'Explicit feat choice required'};
 const extra=value.trim();
 if(kind==='pirate-training')return pirateTrainingOptions(pc,feat).includes(extra)?{ok:true,extra,identity:pirateTrainingId}:{ok:false,reason:'Choose Combat Climber or Underwater Marauder'};
 if(kind==='spirit-companion')return spiritCompanionOptions(pc,feat).includes(extra)?{ok:true,extra,identity:feat.sourceId!}:{ok:false,reason:'Choose an available animal companion'};
 if(kind==='hybrid-focus')return hybridFocusOptions(pc,feat).includes(extra)?{ok:true,extra,identity:feat.sourceId!}:{ok:false,reason:'Choose a supported hybrid study'};
 if(kind==='casting-dedication')return castingDedicationOptions(pc,feat).includes(extra)?{ok:true,extra,identity:feat.sourceId!}:{ok:false,reason:'Choose a valid dedication option and skill substitution'};
 const identity=chosenIdentity(kind,feat.n,extra);
 if(!identity)return {ok:false,reason:'Invalid feat choice'};
 if(pc.feats.some(f=>chosenIdentity(kind,f.name,f.extra)===identity))return {ok:false,reason:'Feat choice already acquired'};
 const options=advancementParameterOptions(pc,feat)!;
 if(kind==='additional-lore'){
   if(!options.allowNewLore||pc.lores.some(l=>loreIdentity(l.name)===identity))return {ok:false,reason:'Choose a new specific Lore'};
   return {ok:true,extra:identity,identity};
 }
 const option=options.options.find(o=>chosenIdentity(kind,feat.n,o)===identity);
 return option?{ok:true,extra:option,identity}:{ok:false,reason:'Skill or Lore is not eligible for this feat'};
}
/** Apply only the acquisition-time effect. Existing rules own Assurance
 * resolution and automatic Additional Lore progression. */
export function applyAdvancementParameter(pc:CharacterSheet,feat:CompendiumFeat,record:ImportedFeat):CharacterSheet|undefined{
 const kind=advancementParameterKind(feat);
 if(kind==='pirate-training')return acquirePirateTraining(pc,feat,record);
 if(kind==='spirit-companion')return applySpiritCompanionAcquisition(pc,feat,record);
 if(kind==='hybrid-focus')return pc; // The shared focus acquisition transaction settles the grant.
 if(kind==='casting-dedication')return acquireCastingDedication(pc,feat,record);
 if(kind==='assurance'||kind==='automatic-knowledge'||kind==='specialty-crafting'||kind==='terrain-expertise')return pc;
 if(kind==='additional-lore'){
   const lores=builderAdditionalLores([record],pc.lores,pc.level,pc.attributes.int);
   return lores.length===pc.lores.length+1?{...pc,lores}:undefined;
 }
 if(kind==='skill-training'){
   const skill=skillTrainingChoice(record.name,record.extra);
   if(!skill||pc.skills[skill]?.profRank!==0)return undefined;
   return {...pc,skills:{...pc.skills,[skill]:{...pc.skills[skill],profRank:2,modifier:pc.skills[skill].modifier+pc.level+2}}};
 }
}
