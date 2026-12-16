import {ancestryIdentity} from './characterSourceFacts';
import {matchesAncestryFeat} from './ancestryFeatSlots';
import {ownedFixedAncestrySource,chosenAncestrySkillGrant,ancestrySkillGrantOptions} from './ancestryAcquisition';
import {adoptedChoice,adoptedAncestrySource,ancestralParagonSource,adoptedCulturalFeats,ownedAncestryGeneralRoot} from './generalAncestryAccess';
import {acquireParagonChild,paragonOptions} from './generalAncestryFeats';
import {cannyAcumenChoice,cannyStatistics,cannyRecordedRank,applyCannyAcumen,generalRankSources} from './generalProficiencyFeats';
import {classifyImportedFeat} from './pf2eCompendium';
import {isDniFeat} from './compendium/contentDni';
import {pirateTrainingId,pirateTrainingChildOptions,projectPirateTrainingChoice} from './pirateTraining';
import {chosenAncestryResistanceSource,ancestryResistanceOptions} from './ancestryCombatPassives';
import {isSpiritCompanionChoice,spiritCompanionOptions,applySpiritCompanionAcquisition} from './archetypeAdvancement';
import {isHybridFocusChoice,hybridFocusOptions} from './rules/spellcasting/archetypeChosenFocus';
import {reviewedCastingDedication,castingDedicationOptions,acquireCastingDedication} from './rules/spellcasting/archetypeDedicationAcquisition';
import type {CharacterSheet,ImportedFeat} from '../types/pf2e';
import {ALL_SKILLS} from './pf2eRules';
import {additionalLoreChoice,builderAdditionalLores,loreAssuranceChoice,loreIdentity,skillTrainingChoice,automaticKnowledgeChoice,RECALL_KNOWLEDGE_SKILLS,specialtyCraftingChoice,CRAFT_SPECIALTIES,terrainExpertiseChoice,TERRAIN_SPECIALTIES} from './rules/exploration/skillTrainingFeats';
import {knowTheBeatChoice,KNOW_THE_BEAT_LORES,projectKnowTheBeatLore} from './rules/exploration/skillTrainingFeats';
import {performanceChoice,performanceSpecialties,wildernessSpotterChoice,ownsLowLevelSource,lowLevelSkillSources} from './rules/exploration/lowLevelSkillFeats';
import {assuranceSkill,hasSkillAssurance} from './rules/exploration/medicineFeats';
import type {CompendiumFeat} from './pf2eRulesCompendium';
import {isWardenFeatChoice,wardenFeatOptions,acquireWardenFeatChoice} from './rules/spellcasting/classFeatFocusGrants';
import {sorcererBloodline} from './rules/spellcasting/sorcererAcquisition';

function pirateTrainingChoice(feat:CompendiumFeat){return feat.n==='Pirate Combat Training'&&feat.l===4&&feat.sourceId===pirateTrainingId&&!isDniFeat(feat.n,feat.sourceId);}
function pirateTrainingOptions(pc:CharacterSheet,feat:CompendiumFeat):string[]{
 if(!pirateTrainingChoice(feat)||pc.source!=='builder'||pc.level<4||pc.feats.some(f=>f.name===feat.n||f.publishedFeatSourceId===pirateTrainingId))return [];
 const preview={...classifyImportedFeat(feat.n,'Archetype',pc.level),slot:'Preview Pirate Combat Training'};
 const owner={...pc,feats:[...pc.feats,preview]};
 return pirateTrainingChildOptions(owner).filter(choice=>!!projectPirateTrainingChoice(owner,choice));
}
function acquirePirateTraining(pc:CharacterSheet,feat:CompendiumFeat,record:ImportedFeat):CharacterSheet|undefined{
 if(!pirateTrainingChoice(feat)||record.publishedFeatSourceId!==pirateTrainingId)return;
 const before={...pc,feats:pc.feats.filter(f=>f.id!==record.id)};
 if(!record.extra||!pirateTrainingOptions(before,feat).includes(record.extra))return;
 const feats=projectPirateTrainingChoice(pc,record.extra);
 return feats?{...pc,feats}:undefined;
}

type ParameterKind='warden-spell'|'evolution-skill'|'past-life'|'ancestral-paragon'|'adopted-ancestry'|'canny-acumen'|'pirate-training'|'ancestry-resistance'|'spirit-companion'|'hybrid-focus'|'casting-dedication'|'assurance'|'additional-lore'|'skill-training'|'automatic-knowledge'|'specialty-crafting'|'terrain-expertise'|'wilderness-spotter'|'virtuosic-performer'|'know-the-beat'|'ancestry-skill';
/** Exact pinned published identities; a same-name legacy record is not
 * sufficient to grant training. Other ChoiceSets remain unresolved. */
const supported:Readonly<Record<string,ParameterKind>>={
 [ancestralParagonSource]:'ancestral-paragon',
 [adoptedAncestrySource]:'adopted-ancestry',
 [generalRankSources.canny]:'canny-acumen',
 'feats:W6Gl9ePmItfDHji0':'assurance',
 'feats:BocFD2KV0qgUC76x':'additional-lore',
 'feats:P6icK2DbRoZ3H6kc':'skill-training',
 'feats:H3I2X0f7v4EzwxuN':'automatic-knowledge',
 'feats:QLeMH5mQgh28sa5o':'specialty-crafting',
 'feats:4tTkRyOQ0VuRBac3':'terrain-expertise',
 [lowLevelSkillSources.virtuosicPerformer]:'virtuosic-performer',
 [lowLevelSkillSources.wildernessSpotter]:'wilderness-spotter',
 [lowLevelSkillSources.knowBeat]:'know-the-beat',
};
const pastLife={feat:'Past Life',sourceId:'feats:Z30nSkai5UmZCyKu'};
const pastLifeRevision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
function isPastLife(feat:CompendiumFeat){return feat.n===pastLife.feat&&feat.sourceId===pastLife.sourceId&&feat.l===5&&!isDniFeat(feat.n,feat.sourceId);}
function pastLifeSkills(pc:CharacterSheet){
 if(pc.source!=='builder'||ancestryIdentity(pc.ancestry)!=='skeleton'||pc.level<5||pc.feats.some(f=>f.publishedFeatSourceId===pastLife.sourceId||f.sourceLink?.documentId===pastLife.sourceId))return [];
 return ALL_SKILLS.filter(s=>pc.skills[s.key]?.profRank===0).map(s=>s.key);
}
/** Existing custom-choice field carries both explicit picks; no implicit
 * Lore or skill selection. Format: skill | specific Lore. */
function pastLifeSelection(pc:CharacterSheet,extra:string|undefined){
 if(typeof extra!=='string')return;
 const parts=extra.split('|').map(s=>s.trim());if(parts.length!==2)return;
 const skill=pastLifeSkills(pc).find(s=>s===parts[0].toLowerCase());
 const lore=additionalLoreChoice('Additional Lore',parts[1]);
 if(!skill||!lore||pc.lores.some(l=>loreIdentity(l.name)===lore)||pc.feats.some(f=>additionalLoreChoice(f.name,f.extra)===lore))return;
 return {skill,lore,extra:skill+' | '+lore};
}
function acquirePastLife(pc:CharacterSheet,record:ImportedFeat):CharacterSheet|undefined{
 if(record.level<5||!ownedFixedAncestrySource([record],pc.level,pastLife,pastLifeRevision))return;
 const selection=pastLifeSelection({...pc,feats:pc.feats.filter(f=>f.id!==record.id)},record.extra);
 if(!selection)return;
 const {skill,lore}=selection;
 const child=classifyImportedFeat('Additional Lore','Skill',record.level,lore);
 if(child.publishedFeatSourceId!=='feats:BocFD2KV0qgUC76x'||isDniFeat(child.name,child.publishedFeatSourceId))return;
 const grant={...child,id:record.id+'-additional-lore',slot:'Past Life grant'};
 const lores=builderAdditionalLores([grant],pc.lores,pc.level,pc.attributes.int);
 if(lores.length!==pc.lores.length+1)return;
 return {...pc,feats:[...pc.feats,grant],lores,skills:{...pc.skills,[skill]:{...pc.skills[skill],profRank:2,modifier:pc.skills[skill].modifier+pc.level+2}}};
}
const evolutionSkills=[
 {source:'feats:qxh4evekG28Gt1vj',name:'Arcane Evolution',tradition:'arcane'},
 {source:'feats:lL2fQJ2oRyBgga8Q',name:'Occult Evolution',tradition:'occult'},
] as const;
function evolutionSkill(feat:CompendiumFeat){return evolutionSkills.find(e=>e.source===feat.sourceId&&e.name===feat.n&&feat.l===4&&!isDniFeat(e.name,e.source));}
function evolutionSkillOptions(pc:CharacterSheet,feat:CompendiumFeat):string[]{
 const e=evolutionSkill(feat);
 if(!e||pc.source!=='builder'||pc.level<4||sorcererBloodline(pc.className,pc.subclass??'')?.tradition!==e.tradition||
   pc.feats.some(f=>f.publishedFeatSourceId===e.source||f.name===e.name))return [];
 return ALL_SKILLS.filter(s=>pc.skills[s.key]?.profRank===0).map(s=>s.key);
}
export function advancementParameterKind(feat:CompendiumFeat):ParameterKind|undefined{
 if(isWardenFeatChoice(feat))return 'warden-spell';
 if(evolutionSkill(feat))return 'evolution-skill';
 if(chosenAncestrySkillGrant(feat))return 'ancestry-skill';
 if(isPastLife(feat))return 'past-life';
 if(pirateTrainingChoice(feat))return 'pirate-training';
 if(chosenAncestryResistanceSource(feat))return 'ancestry-resistance';
 if(isSpiritCompanionChoice(feat))return 'spirit-companion';
 if(isHybridFocusChoice(feat))return 'hybrid-focus';
 if(reviewedCastingDedication(feat))return 'casting-dedication';
 const kind=feat.sourceId&&Object.hasOwn(supported,feat.sourceId)?supported[feat.sourceId]:undefined;
 return (feat.rm||kind==='know-the-beat'||kind==='wilderness-spotter')&&kind&&feat.n.toLowerCase()===kind.replace(/-/g,' ')&&!isDniFeat(feat.n,feat.sourceId)?kind:undefined;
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
 if(kind==='canny-acumen')return cannyAcumenChoice(name,extra);
 if(kind==='virtuosic-performer')return performanceChoice({name,extra});
 if(kind==='know-the-beat')return knowTheBeatChoice(name,extra);
 if(kind==='specialty-crafting')return specialtyCraftingChoice(name,extra);
 if(kind==='terrain-expertise')return terrainExpertiseChoice(name,extra);
 if(kind==='wilderness-spotter')return wildernessSpotterChoice({name,extra});
 if(kind==='skill-training')return skillTrainingChoice(name,extra);
 return additionalLoreChoice(name,extra);
}
export function advancementParameterOptions(pc:CharacterSheet,feat:CompendiumFeat):{options:string[];allowNewLore:boolean}|undefined{
 const kind=advancementParameterKind(feat);
 if(!kind)return undefined;
 if(kind==='warden-spell')return {options:wardenFeatOptions(pc,feat),allowNewLore:false};
 if(kind==='evolution-skill')return {options:evolutionSkillOptions(pc,feat),allowNewLore:false};
 if(kind==='ancestry-skill'){
  const row=chosenAncestrySkillGrant(feat);
  return {options:row&&pc.source==='builder'&&pc.level>=row.minimumLevel&&matchesAncestryFeat([row.trait],pc.ancestry,pc.heritage)&&!pc.feats.some(f=>f.name===row.feat||f.publishedFeatSourceId===row.sourceId)?[...ancestrySkillGrantOptions(row,skill=>(pc.skills[skill]?.profRank??0)>0)].filter(skill=>pc.skills[skill]!==undefined):[],allowNewLore:false};
 }
 if(kind==='past-life')return {options:[],allowNewLore:pastLifeSkills(pc).length>0};
 if(kind==='ancestral-paragon')return {options:paragonOptions(pc),allowNewLore:false};
 if(kind==='adopted-ancestry')return {options:pc.source==='builder'&&!ownedAncestryGeneralRoot(pc.feats,pc.level,adoptedAncestrySource)?Object.keys(adoptedCulturalFeats).filter(a=>a!==ancestryIdentity(pc.ancestry)).map(a=>a[0].toUpperCase()+a.slice(1)):[],allowNewLore:false};
 if(kind==='canny-acumen')return {options:pc.source==='builder'&&!pc.feats.some(f=>f.publishedFeatSourceId===feat.sourceId||!!cannyAcumenChoice(f.name,f.extra))?cannyStatistics.filter(k=>{const rank=cannyRecordedRank(pc,k);return rank!==undefined&&rank<(pc.level>=17?6:4);}):[],allowNewLore:false};
 if(kind==='pirate-training')return {options:pirateTrainingOptions(pc,feat),allowNewLore:false};
 if(kind==='ancestry-resistance')return {options:ancestryResistanceOptions(pc,feat),allowNewLore:false};
 if(kind==='spirit-companion')return {options:spiritCompanionOptions(pc,feat),allowNewLore:false};
 if(kind==='hybrid-focus')return {options:hybridFocusOptions(pc,feat),allowNewLore:false};
 if(kind==='casting-dedication')return {options:castingDedicationOptions(pc,feat),allowNewLore:false};
 if(kind==='virtuosic-performer'||kind==='know-the-beat'){
  const existing=pc.feats.some(f=>f.publishedFeatSourceId===feat.sourceId||f.sourceLink?.documentId===feat.sourceId||!!chosenIdentity(kind,f.name,f.extra));
  if(existing)return {options:[],allowNewLore:false};
  if(kind==='virtuosic-performer')return {options:pc.level>=1&&pc.skills.performance?.profRank>=2?[...performanceSpecialties]:[],allowNewLore:false};
  return {options:pc.level>=3&&ownsLowLevelSource(pc,lowLevelSkillSources.zephyrGuard,2,'Archetype')?KNOW_THE_BEAT_LORES.map(l=>l[0].toUpperCase()+l.slice(1)+' Lore'):[],allowNewLore:false};
 }
 const used=new Set(pc.feats.map(f=>chosenIdentity(kind,f.name,f.extra)).filter(Boolean));
 const options=kind==='wilderness-spotter'?(pc.level>=2&&pc.skills.survival?.profRank>=4?TERRAIN_SPECIALTIES.filter(t=>!used.has(t)):[]):kind==='terrain-expertise'?(pc.skills.survival?.profRank>=2?TERRAIN_SPECIALTIES.filter(t=>!used.has(t)):[]):kind==='specialty-crafting'?(pc.skills.crafting?.profRank>=2&&!pc.feats.some(f=>f.publishedFeatSourceId===feat.sourceId||f.sourceLink?.documentId===feat.sourceId||specialtyCraftingChoice(f.name,f.extra))?[...CRAFT_SPECIALTIES]:[]):kind==='assurance'?[...ALL_SKILLS.filter(s=>pc.skills[s.key]?.profRank>=2&&!used.has('skill:'+s.key)).map(s=>s.key),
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
 if(kind==='warden-spell'||kind==='evolution-skill')return advancementParameterOptions(pc,feat)?.options.includes(extra)?{ok:true,extra,identity:extra}:{ok:false,reason:'Choose an eligible unowned option'};
 if(kind==='ancestry-skill')return advancementParameterOptions(pc,feat)?.options.includes(extra)?{ok:true,extra,identity:feat.sourceId!}:{ok:false,reason:'Choose a published ancestry skill option'};
 if(kind==='past-life'){
  const choice=pastLifeSelection(pc,extra);
  return choice?{ok:true,extra:choice.extra,identity:pastLife.sourceId}:{ok:false,reason:'Choose an untrained skill and new specific Lore using skill | lore (for example stealth | sailing)'};
 }
 if(kind==='ancestral-paragon'||kind==='adopted-ancestry'){
  const option=advancementParameterOptions(pc,feat)?.options.find(o=>o.toLowerCase()===extra.toLowerCase());
  return option?{ok:true,extra:option,identity:feat.sourceId!}:{ok:false,reason:'Choose an eligible ancestry or ancestry feat'};
 }
 if(kind==='pirate-training')return pirateTrainingOptions(pc,feat).includes(extra)?{ok:true,extra,identity:pirateTrainingId}:{ok:false,reason:'Choose Combat Climber or Underwater Marauder'};
 if(kind==='ancestry-resistance')return ancestryResistanceOptions(pc,feat).includes(extra)?{ok:true,extra,identity:feat.sourceId!}:{ok:false,reason:'Choose an available ancestry resistance'};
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
 if(kind==='warden-spell')return acquireWardenFeatChoice(pc,feat,record);
 if(kind==='evolution-skill'){
  const before={...pc,feats:pc.feats.filter(f=>f.id!==record.id)};
  const skill=ALL_SKILLS.find(s=>s.key===record.extra)?.key;
  if(!record.slot||record.publishedFeatSourceId!==feat.sourceId||!skill||!evolutionSkillOptions(before,feat).includes(skill))return;
  return {...pc,skills:{...pc.skills,[skill]:{...pc.skills[skill],profRank:2,modifier:pc.skills[skill].modifier+pc.level+2}}};
 }
 if(kind==='ancestry-skill'){
  const row=chosenAncestrySkillGrant(feat);
  const before={...pc,feats:pc.feats.filter(f=>f.id!==record.id)};
  if(!row||!ownedFixedAncestrySource([record],pc.level,row,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')||!validateAdvancementParameter(before,feat,record.extra).ok)return;
  const key=row.options.find(s=>s===record.extra),stat=key&&pc.skills[key];
  if(!key||!stat)return;
  return stat.profRank===0?{...pc,skills:{...pc.skills,[key]:{...stat,profRank:2,modifier:stat.modifier+pc.level+2}}}:pc;
 }
 if(kind==='past-life')return acquirePastLife(pc,record);
 if(kind==='canny-acumen'){
  const key=cannyAcumenChoice(record.name,record.extra);
  return key&&record.publishedFeatSourceId===generalRankSources.canny?applyCannyAcumen(pc,key):undefined;
 }
 if(kind==='ancestral-paragon')return acquireParagonChild(pc,record);
 if(kind==='adopted-ancestry'){
  const before={...pc,feats:pc.feats.filter(f=>f.id!==record.id)};
  return record.publishedFeatSourceId===adoptedAncestrySource&&!!record.slot&&adoptedChoice(record.name,record.extra)&&validateAdvancementParameter(before,feat,record.extra).ok?pc:undefined;
 }
 if(kind==='pirate-training')return acquirePirateTraining(pc,feat,record);
 if(kind==='ancestry-resistance')return pc; // The source-owned feat record supplies the live resistance.
 if(kind==='spirit-companion')return applySpiritCompanionAcquisition(pc,feat,record);
 if(kind==='hybrid-focus')return pc; // The shared focus acquisition transaction settles the grant.
 if(kind==='casting-dedication')return acquireCastingDedication(pc,feat,record);
 if(kind==='virtuosic-performer'||kind==='know-the-beat'){
  if(record.publishedFeatSourceId!==feat.sourceId||!record.slot)return;
  const before={...pc,feats:pc.feats.filter(f=>f.id!==record.id)};
  const checked=validateAdvancementParameter(before,feat,record.extra);
  if(!checked.ok)return;
  if(kind==='virtuosic-performer')return pc;
  const lores=projectKnowTheBeatLore(pc.lores,pc.feats,pc.level,pc.attributes.int);
  if(!lores.some(l=>loreIdentity(l.name)===checked.identity&&l.profRank>=2))return;
  return {...pc,lores};
 }
 if(kind==='wilderness-spotter')return record.publishedFeatSourceId===feat.sourceId&&!!record.slot&&validateAdvancementParameter({...pc,feats:pc.feats.filter(f=>f.id!==record.id)},feat,record.extra).ok?pc:undefined;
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
