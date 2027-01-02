import {STANDBY_SPELL,standbySpellOptions} from './rules/spellcasting/magusSpellcasting';
import {TACTICAL_EXPANSION,commanderExpansionOptions} from './commanderTactics';
import {atRank} from './skillRank';
import {ACCLIMATED_MOUNT,acclimatedTerrains,ADVANCED_WEAPONRY_OPTIONS,ENERGY_HEART_OPTIONS,ENERGY_HEART_TYPES,RANGED_COMBATANT_TYPES} from './pf2eCompanions';
import {MANIFOLD_MODIFICATIONS,manifoldArmorOptions} from './rules/integration/inventorArmorInnovation';
import {VARIABLE_CORE,VARIABLE_CORE_TYPES} from './rules/integration/inventorInnovation';
import {COMMON_LANGUAGES,UNCOMMON_LANGUAGE_CHOICES,languageIdentity} from '../data/characterBuilder/languages';
import {ownedArchetypeGrant} from './rules/imports/archetypeGrants';
import {ancestryIdentity} from './characterSourceFacts';
import {matchesAncestryFeat} from './ancestryFeatSlots';
import {ownedFixedAncestrySource,chosenAncestrySkillGrant,ancestrySkillGrantOptions} from './ancestryAcquisition';
import {adoptedChoice,adoptedAncestrySource,adoptedCulturalFeats,ownedAncestryGeneralRoot} from './generalAncestryAccess';
import {weaponProficiencyChoice,cannyAcumenChoice,cannyStatistics,cannyRecordedRank,applyCannyAcumen,generalRankSources} from './generalProficiencyFeats';
import {classifyImportedFeat} from './pf2eCompendium';
import {isDniFeat} from './compendium/contentDni';
import {pirateTrainingId,pirateTrainingChildOptions,projectPirateTrainingChoice} from './pirateTraining';
import {chosenAncestryResistanceSource,ancestryResistanceOptions} from './ancestryCombatPassives';
import {advancedWeaponChoices,canAcquireGeneralMartialTraining,mountAdvancementOptions,advanceOwnedMount,isMarshalChoice,marshalSkillOptions,isAnimalDedicationChoice,animalDedicationOptions,applyAnimalDedicationAcquisition,isSpiritCompanionChoice,spiritCompanionOptions,applySpiritCompanionAcquisition} from './archetypeAdvancement';
import {isHybridFocusChoice,hybridFocusOptions} from './rules/spellcasting/archetypeChosenFocus';
import {reviewedCastingDedication,castingDedicationOptions,acquireCastingDedication} from './rules/spellcasting/archetypeDedicationAcquisition';
import {reviewedMartialDedication,martialDedicationOptions,acquireMartialDedication} from './archetypeMartialDedications';
import {reviewedUtilityChoiceDedication,utilityChoiceDedicationOptions,acquireUtilityChoiceDedication} from './archetypeUtilityDedications';
import {childNeedsSubChoice,isBasicClassFeatGrant,basicClassFeatOptions,acquireBasicClassFeat} from './archetypeBasicClassFeats';
import {reviewedSpecialistChoiceDedication,specialistChoiceDedicationOptions,acquireSpecialistChoiceDedication} from './archetypeSpecialistDedications';
import {reviewedDomainInnateChoice,domainInnateFollowupOptions,applyDomainInnateChoice} from './archetypeDomainInnateFollowups';
import {reviewedExpandedChoiceDedication,expandedChoiceDedicationOptions,acquireExpandedChoiceDedication} from './archetypeExpandedDedications';
import {reviewedLevelFourFollowup,levelFourFollowupOptions,acquireLevelFourFollowup} from './archetypeLevelFourFollowups';
import {isCombatUtilityBatchChoice,combatUtilityBatchOptions,acquireCombatUtilityBatchChoice} from './archetypeCombatUtilityBatch';
import {reviewedExpandedFollowupChoice,expandedFollowupOptions,acquireExpandedFollowup} from './archetypeExpandedFollowups';
import type {CharacterSheet,ImportedFeat} from '../types/pf2e';
import {ALL_SKILLS} from './pf2eRules';
import {loreTooBroad} from './rules/exploration/loreSubjects';
import {additionalLoreRank,projectNamedLoreRankFloor,additionalLoreChoice,builderAdditionalLores,loreAssuranceChoice,loreIdentity,skillTrainingChoice,automaticKnowledgeChoice,RECALL_KNOWLEDGE_SKILLS,specialtyCraftingChoice,CRAFT_SPECIALTIES,terrainExpertiseChoice,terrainStalkerChoice,TERRAIN_STALKER_TYPES,TERRAIN_SPECIALTIES} from './rules/exploration/skillTrainingFeats';
import {knowTheBeatChoice,KNOW_THE_BEAT_LORES,projectKnowTheBeatLore} from './rules/exploration/skillTrainingFeats';
import {performanceChoice,performanceSpecialties,wildernessSpotterChoice,ownsLowLevelSource,lowLevelSkillSources} from './rules/exploration/lowLevelSkillFeats';
import {assuranceSkill,hasSkillAssurance} from './rules/exploration/medicineFeats';
import {listCompendiumSpells,type CompendiumFeat} from './pf2eRulesCompendium';
import {isWardenFeatChoice,wardenFeatOptions,acquireWardenFeatChoice} from './rules/spellcasting/classFeatFocusGrants';
import {domainFeat,domainFeatOptions,acquireDomainFeat} from './rules/spellcasting/domainFeats';
import {sorcererBloodline} from './rules/spellcasting/sorcererAcquisition';
import {publishedChoiceFeat,publishedChoicePrerequisite,publishedChoiceTimes,publishedChoicesListed,walkPublishedChoice,type NestedFeats} from './publishedFeatChoices';
import {ancestryChoicesKnown,ancestryFeatTaken,ancestryLevelUpFeat,ancestryLevelUpNext,applyAncestryLevelUp} from './ancestryLevelUp';
import {adoptedFeatAccess} from './generalAncestryAccess';
import {checkFeatEligibility,contextFromCharacter} from './rulesFilter';
import {MERCY_OPTIONS} from './mercyOptions';
import {additionalArchetypeFeats} from './archetypeClassFeatSources';
import {FAVORED_PREY_OPTIONS} from './favoredPreyOptions';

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

const pirateDedicationId='feats:l1eCHNahsBb7rUkT';
export function reviewedPirateDedication(feat:CompendiumFeat){
 return feat.n==='Pirate Dedication'&&feat.sourceId===pirateDedicationId&&feat.l===2&&!isDniFeat(feat.n,feat.sourceId);
}
function pirateLoreAvailable(pc:CharacterSheet,feat:CompendiumFeat){
 return reviewedPirateDedication(feat)&&pc.source==='builder'&&pc.level>=2&&(pc.skills.intimidation?.profRank??0)>=2&&
  !pc.feats.some(f=>f.name===feat.n||f.publishedFeatSourceId===pirateDedicationId||f.sourceLink?.documentId===pirateDedicationId);
}
function pirateLoreSelection(pc:CharacterSheet,feat:CompendiumFeat,value:string|undefined){
 if(!pirateLoreAvailable(pc,feat)||!value)return;
 const lore=additionalLoreChoice('Additional Lore',value);
 if(!lore||['loremaster','gossip','bardic','esoteric','wild mimic'].includes(lore)||pc.lores.filter(l=>loreIdentity(l.name)===lore).length>1||pc.feats.some(f=>additionalLoreChoice(f.name,f.extra)===lore))return;
 // The player attests that a named settlement is coastal and connected to the character.
 return lore;
}
function acquirePirateLore(pc:CharacterSheet,feat:CompendiumFeat,record:ImportedFeat):CharacterSheet|undefined{
 if(record.publishedFeatSourceId!==pirateDedicationId||!record.slot||
    !ownedArchetypeGrant({...pc,side:'pc'},'pirate'))return;
 const lore=pirateLoreSelection({...pc,feats:pc.feats.filter(f=>f.id!==record.id)},feat,record.extra);
 if(!lore)return;
 const child=classifyImportedFeat('Additional Lore','Skill',record.level,lore);
 if(child.publishedFeatSourceId!=='feats:BocFD2KV0qgUC76x'||isDniFeat(child.name,child.publishedFeatSourceId))return;
 const grant={...child,id:record.id+'-additional-lore',slot:'Granted by Pirate Dedication'};
 const existing=pc.lores.find(l=>loreIdentity(l.name)===lore);
 const lores=existing?projectNamedLoreRankFloor(pc.lores,existing.name,additionalLoreRank(pc.level),pc.level,pc.attributes.int):builderAdditionalLores([grant],pc.lores,pc.level,pc.attributes.int);
 if(!lores.some(l=>loreIdentity(l.name)===lore&&l.profRank>=additionalLoreRank(pc.level)))return;
 return {...pc,feats:[...pc.feats,grant],lores};
}

const undeadSlayerId='feats:pPA2YF6Dal0PClWA',linguistId='feats:u6SDVWbzHnBBPNMo';
export function reviewedLoreLanguageDedication(feat:CompendiumFeat){
 if(feat.l!==2||isDniFeat(feat.n,feat.sourceId))return;
 if(feat.n==='Undead Slayer Dedication'&&feat.sourceId===undeadSlayerId)return 'undead-lore' as const;
 if(feat.n==='Linguist Dedication'&&feat.sourceId===linguistId)return 'linguist-languages' as const;
}
const undeadLoreSubjects=['ghost','ghoul','lich','mummy','skeleton','vampire','wight','wraith','zombie'] as const;
function rootChoiceAvailable(pc:CharacterSheet,feat:CompendiumFeat){
 return pc.source==='builder'&&pc.level>=2&&!pc.feats.some(f=>f.name===feat.n||f.publishedFeatSourceId===feat.sourceId||f.sourceLink?.documentId===feat.sourceId);
}
function undeadLoreAvailable(pc:CharacterSheet,feat:CompendiumFeat){
 return reviewedLoreLanguageDedication(feat)==='undead-lore'&&rootChoiceAvailable(pc,feat)&&(pc.skills.religion?.profRank??0)>=2;
}
function undeadLoreSelection(pc:CharacterSheet,feat:CompendiumFeat,extra:string){
 if(!undeadLoreAvailable(pc,feat))return;
 const parts=extra.split('|').map(loreIdentity);
 if(parts.length!==2||parts[0]===parts[1]||!parts.every(id=>undeadLoreSubjects.some(s=>s===id)&&pc.lores.filter(l=>loreIdentity(l.name)===id).length<=1))return;
 return parts;
}
function availableLinguistLanguages(pc:CharacterSheet){
 const known=new Set(pc.languages.map(languageIdentity));
 return [...COMMON_LANGUAGES,...UNCOMMON_LANGUAGE_CHOICES].filter(l=>!known.has(languageIdentity(l)));
}
function linguistLanguageCount(pc:CharacterSheet){
 const rank=pc.skills.society?.profRank??0;
 return rank>=8?8:rank>=6?6:4;
}
function linguistAvailable(pc:CharacterSheet,feat:CompendiumFeat){
 return reviewedLoreLanguageDedication(feat)==='linguist-languages'&&rootChoiceAvailable(pc,feat)&&
  new Set(pc.languages.map(languageIdentity).filter(Boolean)).size>=3&&availableLinguistLanguages(pc).length>=linguistLanguageCount(pc);
}
function linguistSelection(pc:CharacterSheet,feat:CompendiumFeat,extra:string){
 if(!linguistAvailable(pc,feat))return;
 const choices=extra.split('|').map(s=>availableLinguistLanguages(pc).find(l=>languageIdentity(l)===languageIdentity(s)));
 if(choices.length!==linguistLanguageCount(pc)||choices.some(l=>!l)||new Set(choices).size!==choices.length)return;
 return choices as string[];
}
function acquireLoreLanguageDedication(pc:CharacterSheet,feat:CompendiumFeat,record:ImportedFeat):CharacterSheet|undefined{
 const kind=reviewedLoreLanguageDedication(feat);
 if(!kind||record.publishedFeatSourceId!==feat.sourceId||!record.slot||!record.extra)return;
 const before={...pc,feats:pc.feats.filter(f=>f.id!==record.id)};
 if(kind==='undead-lore'){
  const selected=undeadLoreSelection(before,feat,record.extra);
  if(!selected||!ownedArchetypeGrant({...pc,side:'pc'},'undeadSlayer'))return;
  let lores=pc.lores;
  for(const id of selected){
   const current=lores.find(l=>loreIdentity(l.name)===id);
   lores=projectNamedLoreRankFloor(lores,id[0].toUpperCase()+id.slice(1)+' Lore',(current?.profRank??0)>=2?4:2,pc.level,pc.attributes.int);
  }
  return {...pc,lores};
 }
 const languages=linguistSelection(before,feat,record.extra);
 if(!languages||!ownedArchetypeGrant({...pc,side:'pc'},'linguist'))return;
 const society=pc.skills.society;
 const rank=society.profRank===0?2:society.profRank===2?4:society.profRank;
 const count=languages.length/2;
 const grants=[languages.slice(0,count),languages.slice(count)].map((group,i)=>{
  const child=classifyImportedFeat('Multilingual','Skill',pc.level,group.join(' | '));
  return {...child,id:record.id+'-multilingual-'+i,slot:'Granted by Linguist Dedication'};
 });
 if(grants.some(f=>f.publishedFeatSourceId!=='feats:P9HCz0uR6xPHuw72'||isDniFeat(f.name,f.publishedFeatSourceId)))return;
 return {...pc,skills:{...pc.skills,society:atRank(society,rank,pc.level)},
  languages:[...pc.languages,...languages],feats:[...pc.feats,...grants]};
}

const gladiatorId='feats:Dm0YMEvSY0qg0jA0';
function gladiatorLoreChoice(feat:CompendiumFeat){return feat.sourceId===gladiatorId&&feat.n==='Gladiator Dedication'&&feat.l===2&&!isDniFeat(feat.n,feat.sourceId);}
function gladiatorHasLore(pc:CharacterSheet){return pc.lores.some(l=>loreIdentity(l.name)==='gladiatorial'&&l.profRank>=2);}
function gladiatorExtraLore(pc:CharacterSheet,extra:string){
 const id=additionalLoreChoice('Additional Lore',extra);
 return id&&gladiatorHasLore(pc)&&!['gladiatorial','loremaster','gossip','bardic','esoteric','wild mimic'].includes(id)&&!pc.lores.some(l=>loreIdentity(l.name)===id)&&!pc.feats.some(f=>additionalLoreChoice(f.name,f.extra)===id)?id:undefined;
}
type ParameterKind='mount-advancement'|'published-choice'|'class-feat-option'|'warden-spell'|'domain-spell'|'evolution-skill'|'past-life'|'weapon-proficiency'|'adopted-ancestry'|'canny-acumen'|'pirate-training'|'ancestry-resistance'|'spirit-companion'|'hybrid-focus'|'casting-dedication'|'martial-class-dedication'|'utility-choice-dedication'|'specialist-choice-dedication'|'expanded-choice-dedication'|'expanded-followup'|'basic-class-feat'|'domain-innate-archetype'|'level4-archetype-followup'|'combat-utility-batch'|'assurance'|'additional-lore'|'skill-training'|'automatic-knowledge'|'specialty-crafting'|'terrain-expertise'|'terrain-stalker'|'wilderness-spotter'|'virtuosic-performer'|'know-the-beat'|'ancestry-skill'|'gladiator-lore'|'undead-lore'|'linguist-languages'|'pirate-lore'|'settlement-scholastics'|'animal-dedication'|'marshal-skill';
/** Exact pinned published identities; a same-name legacy record is not
 * sufficient to grant training. Other ChoiceSets remain unresolved. */
const supported:Readonly<Record<string,ParameterKind>>={
 [generalRankSources.weapon]:'weapon-proficiency',
 [adoptedAncestrySource]:'adopted-ancestry',
 [generalRankSources.canny]:'canny-acumen',
 'feats:W6Gl9ePmItfDHji0':'assurance',
 'feats:BocFD2KV0qgUC76x':'additional-lore',
 'feats:P6icK2DbRoZ3H6kc':'skill-training',
 'feats:H3I2X0f7v4EzwxuN':'automatic-knowledge',
 'feats:QLeMH5mQgh28sa5o':'specialty-crafting',
 'feats:4tTkRyOQ0VuRBac3':'terrain-expertise',
 'feats:beyw5bdA5hkQbmaG':'terrain-stalker',
 [lowLevelSkillSources.virtuosicPerformer]:'virtuosic-performer',
 [lowLevelSkillSources.wildernessSpotter]:'wilderness-spotter',
 [lowLevelSkillSources.knowBeat]:'know-the-beat',
 'feats:R7BO8br4BjCmpjit':'settlement-scholastics',
};
/** Choices that name a new Lore, which must not be too broad. */
const newLoreKinds:ReadonlySet<ParameterKind>=new Set(['additional-lore','past-life','settlement-scholastics','gladiator-lore','pirate-lore']);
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
 return {...pc,feats:[...pc.feats,grant],lores,skills:{...pc.skills,[skill]:atRank(pc.skills[skill],2,pc.level)}};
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
/** Class feats whose only choice is a fixed published option list read by
 * the runtime from the feat's recorded choice (ImportedFeat.extra). */
const classFeatOptionTable:readonly {source:string;name:string;level:number;className:string;options:readonly string[]|((pc:CharacterSheet)=>string[]);repeatable?:true}[]=[
 {source:TACTICAL_EXPANSION,name:'Tactical Expansion',level:2,className:'commander',options:commanderExpansionOptions,repeatable:true},
 {source:'feats:oGu9AtUAx0SpRXy8',name:'Favored Prey',level:4,className:'ranger',options:Object.keys(FAVORED_PREY_OPTIONS)},
 // Special: selectable up to three times, a different mercy each time.
 {source:'feats:j01dM0ZAC7KzShx0',name:'Rites of Convocation',level:4,className:'witch',options:pc=>{
  const traditions=new Set(pc.spellcasters.filter(sc=>sc.name.startsWith('Witch (')).map(sc=>sc.tradition));
  return listCompendiumSpells(s=>s.r>=1&&!s.fo&&!s.ra&&s.t.includes('summon')&&s.tr.some(t=>[...traditions].some(x=>x===t))).map(s=>s.n).sort();
 }},
 {source:'feats:0PCDkVnRxVqxsp9j',name:'Energy Heart',level:1,className:'summoner',options:ENERGY_HEART_OPTIONS},
 {source:'feats:XGZUjc9I3sjfniDg',name:'Dual Energy Heart',level:4,className:'summoner',options:pc=>{
  const heart=pc.feats.find(f=>f.name==='Energy Heart')?.extra;
  return heart?ENERGY_HEART_TYPES.filter(t=>!heart.endsWith(t)):[];
 }},
 {source:'feats:oVSlTmdmho8ZQo2k',name:'Ranged Combatant',level:2,className:'summoner',options:RANGED_COMBATANT_TYPES},
 {source:'feats:kFpVgcqREAfDmjXp',name:'Advanced Weaponry',level:1,className:'summoner',options:ADVANCED_WEAPONRY_OPTIONS},
 {source:VARIABLE_CORE,name:'Variable Core',level:1,className:'inventor',options:VARIABLE_CORE_TYPES},
 {...STANDBY_SPELL,options:standbySpellOptions},
 {source:MANIFOLD_MODIFICATIONS,name:'Manifold Modifications',level:8,className:'inventor',options:manifoldArmorOptions},
 {source:ACCLIMATED_MOUNT.sourceId,name:ACCLIMATED_MOUNT.feat,level:4,className:'champion',options:acclimatedTerrains},
 {source:'feats:zilwynzk8lIujgZo',name:'Mercy',level:4,className:'champion',options:Object.keys(MERCY_OPTIONS),repeatable:true},
];
function classFeatOption(feat:CompendiumFeat){return classFeatOptionTable.find(e=>e.source===feat.sourceId&&e.name===feat.n&&(feat.l===e.level||feat.t.includes('archetype')&&additionalArchetypeFeats[e.source]?.level===feat.l)&&!isDniFeat(e.name,e.source));}
function classFeatOptionOptions(pc:CharacterSheet,feat:CompendiumFeat):string[]{
 const e=classFeatOption(feat);
 if(!e||pc.level<feat.l)return [];
 const dedication=feat.t.includes('archetype')&&additionalArchetypeFeats[e.source]?.dedication;
 if(dedication?!pc.feats.some(f=>f.category==='Archetype'&&f.name===dedication):pc.className?.trim().toLowerCase()!==e.className)return [];
 const owned=pc.feats.filter(f=>f.publishedFeatSourceId===e.source||f.name===e.name);
 const options=typeof e.options==='function'?e.options(pc):e.options;
 if(!e.repeatable)return owned.length?[]:[...options];
 return options.filter(o=>!owned.some(f=>f.extra===o));
}
const settlementSource='feats:R7BO8br4BjCmpjit';
function settlementLanguages(pc:CharacterSheet){
 const known=new Set(pc.languages.map(languageIdentity));
 return [...COMMON_LANGUAGES,...UNCOMMON_LANGUAGE_CHOICES].filter(l=>!known.has(languageIdentity(l)));
}
function settlementEligible(pc:CharacterSheet){
 return pc.source==='builder'&&pc.level>=4&&!!ownedArchetypeGrant({...pc,side:'pc'},'archaeologist');
}
function settlementSelection(pc:CharacterSheet,extra:string|undefined){
 if(!settlementEligible(pc)||typeof extra!=='string')return;
 const parts=extra.split('|').map(s=>s.trim());
 if(parts.length!==2)return;
 const lore=additionalLoreChoice('Additional Lore',parts[0]);
 const language=settlementLanguages(pc).find(l=>languageIdentity(l)===languageIdentity(parts[1]));
 if(!lore||!language||pc.lores.some(l=>loreIdentity(l.name)===lore)||pc.feats.some(f=>additionalLoreChoice(f.name,f.extra)===lore||
  f.publishedFeatSourceId===settlementSource&&additionalLoreChoice('Additional Lore',f.extra?.split('|')[0])===lore))return;
 return {lore,language,extra:lore+' | '+language};
}
/** The player identifies the settlement and attests to local language prevalence.
 * Use the ordinary Additional Lore grant and advancement, not a separate progression. */
function acquireSettlement(pc:CharacterSheet,record:ImportedFeat):CharacterSheet|undefined{
 if(record.publishedFeatSourceId!==settlementSource||record.level<4||record.level>pc.level||!record.slot||
    !['Skill','Archetype'].includes(record.category)||isDniFeat(record.name,settlementSource))return;
 const selection=settlementSelection({...pc,feats:pc.feats.filter(f=>f.id!==record.id)},record.extra);
 if(!selection)return;
 const child=classifyImportedFeat('Additional Lore','Skill',record.level,selection.lore);
 if(child.publishedFeatSourceId!=='feats:BocFD2KV0qgUC76x'||isDniFeat(child.name,child.publishedFeatSourceId))return;
 const grant={...child,id:record.id+'-additional-lore',slot:'Settlement Scholastics grant'};
 const lores=builderAdditionalLores([grant],pc.lores,pc.level,pc.attributes.int);
 if(lores.length!==pc.lores.length+1)return;
 const languages=[...pc.languages,selection.language];
 return {...pc,feats:[...pc.feats,grant],lores,languages};
}
export function advancementParameterKind(feat:CompendiumFeat):ParameterKind|undefined{
 if(classFeatOption(feat))return 'class-feat-option';
 if(isWardenFeatChoice(feat))return 'warden-spell';
 if(domainFeat(feat))return 'domain-spell';
 if(evolutionSkill(feat))return 'evolution-skill';
 if(chosenAncestrySkillGrant(feat))return 'ancestry-skill';
 if(isPastLife(feat))return 'past-life';
 if(pirateTrainingChoice(feat))return 'pirate-training';
 if(reviewedPirateDedication(feat))return 'pirate-lore';
 if(gladiatorLoreChoice(feat))return 'gladiator-lore';
 const loreLanguage=reviewedLoreLanguageDedication(feat);
 if(loreLanguage)return loreLanguage;
 if(chosenAncestryResistanceSource(feat))return 'ancestry-resistance';
 if(isMarshalChoice(feat))return 'marshal-skill';
 if(feat.sourceId==='feats:AYBfwGImT28lUdue')return 'mount-advancement';
 if(isAnimalDedicationChoice(feat))return 'animal-dedication';
 if(isSpiritCompanionChoice(feat))return 'spirit-companion';
 if(isHybridFocusChoice(feat))return 'hybrid-focus';
 if(reviewedCastingDedication(feat))return 'casting-dedication';
 if(reviewedMartialDedication(feat))return 'martial-class-dedication';
 if(reviewedUtilityChoiceDedication(feat))return 'utility-choice-dedication';
 if(reviewedSpecialistChoiceDedication(feat))return 'specialist-choice-dedication';
 if(reviewedExpandedChoiceDedication(feat))return 'expanded-choice-dedication';
 if(isBasicClassFeatGrant(feat))return 'basic-class-feat';
 if(reviewedDomainInnateChoice(feat))return 'domain-innate-archetype';
 if(reviewedLevelFourFollowup(feat))return 'level4-archetype-followup';
 if(isCombatUtilityBatchChoice(feat))return 'combat-utility-batch';
 if(reviewedExpandedFollowupChoice(feat))return 'expanded-followup';
 const kind=feat.sourceId&&Object.hasOwn(supported,feat.sourceId)?supported[feat.sourceId]:undefined;
 if((feat.rm||kind==='know-the-beat'||kind==='wilderness-spotter')&&kind&&feat.n.toLowerCase()===kind.replace(/-/g,' ')&&!isDniFeat(feat.n,feat.sourceId))return kind;
 return publishedChoiceFeat(feat)||ancestryLevelUpFeat(feat)?'published-choice':undefined;
}
/** Kinds that `applyAdvancementParameter` settles completely by itself, so a
 * feat that grants another feat can ask for them too. */
const nestable=new Set<ParameterKind>(['published-choice','class-feat-option','ancestry-skill','assurance','canny-acumen','skill-training','specialty-crafting','terrain-expertise','terrain-stalker','virtuosic-performer','automatic-knowledge']);
const nested:NestedFeats={
 asks:feat=>!!advancementParameterKind(feat),
 settles:feat=>{const kind=advancementParameterKind(feat);return !!kind&&nestable.has(kind)&&(kind!=='published-choice'||publishedChoiceFeat(feat)||ancestryChoicesKnown(feat)||!childNeedsSubChoice(feat));},
 next:(pc,feat,answers)=>advancementParameterNext(pc,feat,answers),
 apply:(pc,feat,record)=>applyAdvancementParameter(pc,feat,record),
};
/** The prerequisites that a feat's own options do not already prove. */
const eligibilityFeat=(feat:CompendiumFeat)=>{
 // The mandatory worship choice records the second prerequisite.
 if(feat.sourceId==='feats:yWawboNWFoJMVl0g')return {...feat,pre:'trained in Occultism or Religion'};
 // The actual owned armor choice and distinct initial modification are
 // proved by manifoldArmorOptions, not a loose feature-name match.
 if(feat.sourceId===MANIFOLD_MODIFICATIONS&&feat.pre?.toLowerCase()==='initial modification')return {...feat,pre:undefined};
 const left=publishedChoicePrerequisite(feat);return left?{...feat,pre:left}:feat;
};
export {eligibilityFeat as advancementEligibilityFeat};
function publishedAvailable(pc:CharacterSheet,feat:CompendiumFeat):boolean{
 if(feat.l>pc.level||feat.c==='ancestry'&&!matchesAncestryFeat(feat.t,pc.ancestry,pc.heritage)&&!adoptedFeatAccess(pc.feats,pc.level,feat.sourceId,feat.t))return false;
 if(publishedChoiceFeat(feat)){
  if(pc.feats.filter(f=>f.publishedFeatSourceId===feat.sourceId).length>=publishedChoiceTimes(feat))return false;
  return checkFeatEligibility(eligibilityFeat(feat),contextFromCharacter(pc),{slotLevel:pc.level}).status!=='blocked';
 }
 return !ancestryFeatTaken(pc,feat);
}
const staged=(pc:CharacterSheet,feat:CompendiumFeat)=>{
 const record:ImportedFeat={...classifyImportedFeat(feat.n,feat.c==='ancestry'?'Ancestry':feat.t.includes('archetype')?'Archetype':'Class',pc.level),slot:'Preview'};
 return {record,pc:{...pc,feats:[...pc.feats,record]}};
};
/** What the player can answer next, undefined when the answers are complete. */
function publishedNext(pc:CharacterSheet,feat:CompendiumFeat,answers:readonly string[],view=staged(pc,feat)):readonly string[]|undefined{
 let rest=answers,after=pc;
 if(publishedChoiceFeat(feat)){
  const walked=walkPublishedChoice(view.pc,feat,view.record,answers,nested);
  if(!walked)return [];
  if('next' in walked)return walked.next;
  rest=answers.slice(walked.used);after={...walked.done,feats:walked.done.feats.filter(f=>f.id!==view.record.id)};
 }
 if(feat.c==='ancestry')return ancestryLevelUpNext(after,feat,rest);
 return rest.length?[]:undefined;
}
function featAnswersComplete(pc:CharacterSheet,feat:CompendiumFeat,answers:readonly string[]):boolean{
 const view=staged(pc,feat);
 return answers.every((a,i)=>!!publishedNext(pc,feat,answers.slice(0,i),view)?.includes(a))&&publishedNext(pc,feat,answers,view)===undefined;
}
/** Complete answers, for callers that try them in order. The list is bounded;
 * the level-up screen asks one part at a time instead. */
function publishedOptions(pc:CharacterSheet,feat:CompendiumFeat):string[]|undefined{
 if(!publishedAvailable(pc,feat))return publishedChoiceFeat(feat)||ancestryChoicesKnown(feat)?[]:undefined;
 const view=staged(pc,feat),first=publishedNext(pc,feat,[],view);
 if(!first)return undefined;
 const out:string[]=[];
 let steps=publishedChoicesListed(feat);
 const visit=(answers:readonly string[],options:readonly string[])=>{
  for(const o of options){
   if(steps--<=0)return;
   const next=publishedNext(pc,feat,[...answers,o],view);
   if(next)visit([...answers,o],next);else out.push([...answers,o].join(' | '));
  }
 };
 visit([],first);
 return out;
}
/** The next question of any feat choice, given the answers so far. Undefined
 * when they are complete, empty when they do not lead to a legal choice. */
export function advancementParameterNext(pc:CharacterSheet,feat:CompendiumFeat,answers:readonly string[]):readonly string[]|undefined{
 if(advancementParameterKind(feat)==='published-choice')return publishedAvailable(pc,feat)?publishedNext(pc,feat,answers):[];
 const offered=advancementParameterOptions(pc,feat);
 if(!offered)return answers.length?[]:undefined;
 const options=offered.options.map(o=>o.split(' | '));
 const fitting=options.filter(o=>answers.every((a,i)=>o[i]===a));
 if(fitting.some(o=>o.length===answers.length))return undefined;
 return [...new Set(fitting.map(o=>o[answers.length]))];
}
/** Whether a feat with published choices has nothing left to ask this character. */
export function advancementChoiceSettled(pc:CharacterSheet,feat:CompendiumFeat):boolean{
 return advancementParameterKind(feat)==='published-choice'&&(publishedChoiceFeat(feat)||ancestryChoicesKnown(feat))&&publishedAvailable(pc,feat)&&publishedNext(pc,feat,[])===undefined;
}
function applyFeatAnswers(pc:CharacterSheet,feat:CompendiumFeat,record:ImportedFeat):CharacterSheet|undefined{
 if(record.publishedFeatSourceId!==feat.sourceId||!record.slot)return;
 let next=pc,rest=record.extra?record.extra.split(' | '):[];
 if(publishedChoiceFeat(feat)){
  const walked=walkPublishedChoice(pc,feat,record,rest,nested);
  if(!walked||'next' in walked)return;
  next=walked.done;rest=rest.slice(walked.used);
 }
 if(feat.c==='ancestry')return applyAncestryLevelUp(next,feat,record,rest);
 return rest.length?undefined:next;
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
 if(kind==='weapon-proficiency')return weaponProficiencyChoice(name,extra);
 if(kind==='virtuosic-performer')return performanceChoice({name,extra});
 if(kind==='know-the-beat')return knowTheBeatChoice(name,extra);
 if(kind==='specialty-crafting')return specialtyCraftingChoice(name,extra);
 if(kind==='terrain-expertise')return terrainExpertiseChoice(name,extra);
 if(kind==='terrain-stalker')return terrainStalkerChoice(name,extra);
 if(kind==='wilderness-spotter')return wildernessSpotterChoice({name,extra});
 if(kind==='skill-training')return skillTrainingChoice(name,extra);
 return additionalLoreChoice(name,extra);
}
export function advancementParameterOptions(pc:CharacterSheet,feat:CompendiumFeat):{options:string[];allowNewLore:boolean}|undefined{
 const kind=advancementParameterKind(feat);
 if(!kind)return undefined;
 if(kind==='published-choice'){const options=publishedOptions(pc,feat);return options&&{options,allowNewLore:false};}
 if(kind==='class-feat-option')return {options:classFeatOptionOptions(pc,feat),allowNewLore:false};
 if(kind==='warden-spell')return {options:wardenFeatOptions(pc,feat),allowNewLore:false};
 if(kind==='domain-spell')return {options:domainFeatOptions(pc,feat).map(o=>o.label),allowNewLore:false};
 if(kind==='evolution-skill')return {options:evolutionSkillOptions(pc,feat),allowNewLore:false};
 if(kind==='ancestry-skill'){
  const row=chosenAncestrySkillGrant(feat);
  return {options:row&&pc.source==='builder'&&pc.level>=row.minimumLevel&&matchesAncestryFeat([row.trait],pc.ancestry,pc.heritage)&&!pc.feats.some(f=>f.name===row.feat||f.publishedFeatSourceId===row.sourceId)?[...ancestrySkillGrantOptions(row,skill=>(pc.skills[skill]?.profRank??0)>0)].filter(skill=>pc.skills[skill]!==undefined):[],allowNewLore:false};
 }
 if(kind==='past-life')return {options:[],allowNewLore:pastLifeSkills(pc).length>0};
 if(kind==='settlement-scholastics')return {options:[],allowNewLore:settlementEligible(pc)&&settlementLanguages(pc).length>0};
 // The first one trains every martial weapon and asks nothing.
 if(kind==='weapon-proficiency')return canAcquireGeneralMartialTraining(pc)?undefined:{options:advancedWeaponChoices(pc),allowNewLore:false};
 if(kind==='adopted-ancestry')return {options:pc.source==='builder'&&!ownedAncestryGeneralRoot(pc.feats,pc.level,adoptedAncestrySource)?Object.keys(adoptedCulturalFeats).filter(a=>a!==ancestryIdentity(pc.ancestry)).map(a=>a[0].toUpperCase()+a.slice(1)):[],allowNewLore:false};
 if(kind==='canny-acumen')return {options:pc.source==='builder'&&!pc.feats.some(f=>f.publishedFeatSourceId===feat.sourceId||!!cannyAcumenChoice(f.name,f.extra))?cannyStatistics.filter(k=>{const rank=cannyRecordedRank(pc,k);return rank!==undefined&&rank<(pc.level>=17?6:4);}):[],allowNewLore:false};
 if(kind==='pirate-training')return {options:pirateTrainingOptions(pc,feat),allowNewLore:false};
 if(kind==='gladiator-lore')return gladiatorHasLore(pc)?{options:[],allowNewLore:rootChoiceAvailable(pc,feat)}:undefined;
 if(kind==='undead-lore')return {options:undeadLoreAvailable(pc,feat)?undeadLoreSubjects.flatMap((a,i)=>undeadLoreSubjects.slice(i+1).map(b=>a+' | '+b)).filter(extra=>!!undeadLoreSelection(pc,feat,extra)):[],allowNewLore:false};
 if(kind==='linguist-languages')return {options:[],allowNewLore:linguistAvailable(pc,feat)};
 if(kind==='pirate-lore')return {options:pirateLoreSelection(pc,feat,'Sailing Lore')?['Sailing Lore']:[],allowNewLore:pirateLoreAvailable(pc,feat)};
 if(kind==='ancestry-resistance')return {options:ancestryResistanceOptions(pc,feat),allowNewLore:false};
 if(kind==='marshal-skill')return {options:marshalSkillOptions(pc,feat),allowNewLore:false};
 if(kind==='mount-advancement')return {options:mountAdvancementOptions(pc),allowNewLore:false};
 if(kind==='animal-dedication')return {options:animalDedicationOptions(pc,feat),allowNewLore:false};
 if(kind==='spirit-companion')return {options:spiritCompanionOptions(pc,feat),allowNewLore:false};
 if(kind==='hybrid-focus')return {options:hybridFocusOptions(pc,feat),allowNewLore:false};
 if(kind==='casting-dedication')return {options:castingDedicationOptions(pc,feat),allowNewLore:false};
 if(kind==='martial-class-dedication')return {options:martialDedicationOptions(pc,feat),allowNewLore:false};
 if(kind==='utility-choice-dedication')return {options:utilityChoiceDedicationOptions(pc,feat),allowNewLore:false};
 if(kind==='specialist-choice-dedication')return {options:specialistChoiceDedicationOptions(pc,feat),allowNewLore:false};
 if(kind==='expanded-choice-dedication')return {options:expandedChoiceDedicationOptions(pc,feat),allowNewLore:false};
 if(kind==='basic-class-feat')return {options:basicClassFeatOptions(pc,feat),allowNewLore:false};
 if(kind==='domain-innate-archetype')return domainInnateFollowupOptions(pc,feat);
 if(kind==='level4-archetype-followup')return {options:levelFourFollowupOptions(pc,feat),allowNewLore:false};
 if(kind==='combat-utility-batch')return {options:combatUtilityBatchOptions(pc,feat),allowNewLore:false};
 if(kind==='expanded-followup')return {options:expandedFollowupOptions(pc,feat),allowNewLore:false};
 if(kind==='virtuosic-performer'||kind==='know-the-beat'){
  const existing=pc.feats.some(f=>f.publishedFeatSourceId===feat.sourceId||f.sourceLink?.documentId===feat.sourceId||!!chosenIdentity(kind,f.name,f.extra));
  if(existing)return {options:[],allowNewLore:false};
  if(kind==='virtuosic-performer')return {options:pc.level>=1&&pc.skills.performance?.profRank>=2?[...performanceSpecialties]:[],allowNewLore:false};
  return {options:pc.level>=3&&ownsLowLevelSource(pc,lowLevelSkillSources.zephyrGuard,2,'Archetype')?KNOW_THE_BEAT_LORES.map(l=>l[0].toUpperCase()+l.slice(1)+' Lore'):[],allowNewLore:false};
 }
 const used=new Set(pc.feats.map(f=>chosenIdentity(kind,f.name,f.extra)).filter(Boolean));
 const options=kind==='terrain-stalker'?(pc.skills.stealth?.profRank>=2?TERRAIN_STALKER_TYPES.filter(t=>!used.has(t)):[]):kind==='wilderness-spotter'?(pc.level>=2&&pc.skills.survival?.profRank>=4?TERRAIN_SPECIALTIES.filter(t=>!used.has(t)):[]):kind==='terrain-expertise'?(pc.skills.survival?.profRank>=2?TERRAIN_SPECIALTIES.filter(t=>!used.has(t)):[]):kind==='specialty-crafting'?(pc.skills.crafting?.profRank>=2&&!pc.feats.some(f=>f.publishedFeatSourceId===feat.sourceId||f.sourceLink?.documentId===feat.sourceId||specialtyCraftingChoice(f.name,f.extra))?[...CRAFT_SPECIALTIES]:[]):kind==='assurance'?[...ALL_SKILLS.filter(s=>pc.skills[s.key]?.profRank>=2&&!used.has('skill:'+s.key)).map(s=>s.key),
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
 if(newLoreKinds.has(kind)){
  const broad=extra.split('|').map(part=>part.trim()).filter(part=>!ALL_SKILLS.some(s=>s.key===part.toLowerCase())).map(loreTooBroad).find(Boolean);
  if(broad)return {ok:false,reason:broad};
 }
 if(kind==='published-choice'){
  const answers=extra.split(' | ');
  return publishedAvailable(pc,feat)&&featAnswersComplete(pc,feat,answers)?{ok:true,extra,identity:publishedChoiceTimes(feat)>1?feat.sourceId!+':'+extra:feat.sourceId!}:{ok:false,reason:'Answer each choice of this feat with an offered option'};
 }
 if(kind==='class-feat-option'||kind==='warden-spell'||kind==='domain-spell'||kind==='evolution-skill')return advancementParameterOptions(pc,feat)?.options.includes(extra)?{ok:true,extra,identity:extra}:{ok:false,reason:'Choose an eligible unowned option'};
 if(kind==='ancestry-skill')return advancementParameterOptions(pc,feat)?.options.includes(extra)?{ok:true,extra,identity:feat.sourceId!}:{ok:false,reason:'Choose a published ancestry skill option'};
 if(kind==='past-life'){
  const choice=pastLifeSelection(pc,extra);
  return choice?{ok:true,extra:choice.extra,identity:pastLife.sourceId}:{ok:false,reason:'Choose an untrained skill and new specific Lore using skill | lore (for example stealth | sailing)'};
 }
 if(kind==='settlement-scholastics'){
  const choice=settlementSelection(pc,extra);
  return choice?{ok:true,extra:choice.extra,identity:settlementSource+':'+choice.lore}:{ok:false,reason:'Choose a new settlement and an unlearned language prevalent there (settlement | language)'};
 }
 if(kind==='adopted-ancestry'){
  const option=advancementParameterOptions(pc,feat)?.options.find(o=>o.toLowerCase()===extra.toLowerCase());
  return option?{ok:true,extra:option,identity:feat.sourceId!}:{ok:false,reason:'Choose an eligible ancestry or ancestry feat'};
 }
 if(kind==='gladiator-lore'){
  const id=rootChoiceAvailable(pc,feat)&&gladiatorExtraLore(pc,extra);
  return id?{ok:true,extra:id,identity:gladiatorId}:{ok:false,reason:'Choose a different specific Lore not already known'};
 }
 if(kind==='undead-lore'||kind==='linguist-languages'){
  const selected=kind==='undead-lore'?undeadLoreSelection(pc,feat,extra):linguistSelection(pc,feat,extra);
  return selected?{ok:true,extra:selected.join(' | '),identity:feat.sourceId!}:{ok:false,reason:kind==='undead-lore'?'Choose two different supported undead Lore subjects':'Choose distinct new languages from the supported language catalog, separated by |'};
 }
 if(kind==='pirate-lore'){
  const lore=pirateLoreSelection(pc,feat,extra);
  return lore?{ok:true,extra:lore,identity:pirateDedicationId}:{ok:false,reason:'Choose Sailing Lore or a new specific coastal city Lore connected to your character'};
 }
 if(kind==='pirate-training')return pirateTrainingOptions(pc,feat).includes(extra)?{ok:true,extra,identity:pirateTrainingId}:{ok:false,reason:'Choose Combat Climber or Underwater Marauder'};
 if(kind==='ancestry-resistance')return ancestryResistanceOptions(pc,feat).includes(extra)?{ok:true,extra,identity:feat.sourceId!}:{ok:false,reason:'Choose an available ancestry resistance'};
 if(kind==='marshal-skill')return marshalSkillOptions(pc,feat).some(s=>s===extra)?{ok:true,extra,identity:feat.sourceId!}:{ok:false,reason:'Choose Diplomacy or Intimidation'};
 if(kind==='mount-advancement')return mountAdvancementOptions(pc).includes(extra)?{ok:true,extra,identity:feat.sourceId!}:{ok:false,reason:"Choose Nimble or Savage for your mature mount"};
 if(kind==='animal-dedication')return animalDedicationOptions(pc,feat).includes(extra)?{ok:true,extra,identity:feat.sourceId!}:{ok:false,reason:'Choose an available animal companion'};
 if(kind==='spirit-companion')return spiritCompanionOptions(pc,feat).includes(extra)?{ok:true,extra,identity:feat.sourceId!}:{ok:false,reason:'Choose an available animal companion'};
 if(kind==='hybrid-focus')return hybridFocusOptions(pc,feat).includes(extra)?{ok:true,extra,identity:feat.sourceId!}:{ok:false,reason:'Choose a supported hybrid study'};
 if(kind==='casting-dedication')return castingDedicationOptions(pc,feat).includes(extra)?{ok:true,extra,identity:feat.sourceId!}:{ok:false,reason:'Choose a valid dedication option and skill substitution'};
 if(kind==='martial-class-dedication')return martialDedicationOptions(pc,feat).includes(extra)?{ok:true,extra,identity:feat.sourceId!}:{ok:false,reason:'Choose a valid dedication option and skill selection'};
 if(kind==='utility-choice-dedication')return utilityChoiceDedicationOptions(pc,feat).includes(extra)?{ok:true,extra,identity:feat.sourceId!}:{ok:false,reason:'Choose a valid dedication option and skill selection'};
 if(kind==='specialist-choice-dedication')return specialistChoiceDedicationOptions(pc,feat).includes(extra)?{ok:true,extra,identity:feat.sourceId!}:{ok:false,reason:'Choose a valid dedication option'};
 if(kind==='expanded-choice-dedication')return expandedChoiceDedicationOptions(pc,feat).includes(extra)?{ok:true,extra,identity:feat.sourceId!}:{ok:false,reason:'Choose a valid dedication option and skill selection'};
 if(kind==='basic-class-feat')return basicClassFeatOptions(pc,feat).includes(extra)?{ok:true,extra,identity:feat.l===6?feat.sourceId!+':'+extra:feat.sourceId!}:{ok:false,reason:'Choose an eligible class feat'};
 if(kind==='domain-innate-archetype'){
  const offered=domainInnateFollowupOptions(pc,feat);
  if(!offered)return {ok:false,reason:'Archetype feat choice unavailable'};
  const valid=offered.options.includes(extra)||(offered.allowNewLore&&/^[A-Za-z0-9' -]+ Lore$/i.test(extra));
  return valid?{ok:true,extra,identity:feat.sourceId!+':'+extra}:{ok:false,reason:'Choose a valid archetype feat option'};
 }
 if(kind==='level4-archetype-followup')return levelFourFollowupOptions(pc,feat).includes(extra)?{ok:true,extra,identity:feat.sourceId!}:{ok:false,reason:'Choose an eligible archetype follow-up option'};
 if(kind==='combat-utility-batch')return combatUtilityBatchOptions(pc,feat).includes(extra)?{ok:true,extra,identity:feat.sourceId!}:{ok:false,reason:'Choose an eligible archetype option'};
 if(kind==='expanded-followup')return expandedFollowupOptions(pc,feat).includes(extra)?{ok:true,extra,identity:feat.sourceId==='feats:a7sCZ2ehfsLQutvO'?feat.sourceId!+':'+extra:feat.sourceId!}:{ok:false,reason:'Choose an eligible archetype option'};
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
 if(kind==='published-choice')return applyFeatAnswers(pc,feat,record);
 if(kind==='class-feat-option'){
  const before={...pc,feats:pc.feats.filter(f=>f.id!==record.id)};
  return record.publishedFeatSourceId===feat.sourceId&&!!record.extra&&classFeatOptionOptions(before,feat).includes(record.extra)?pc:undefined;
 }
 if(kind==='domain-spell')return acquireDomainFeat(pc,feat,record);
 if(kind==='warden-spell')return acquireWardenFeatChoice(pc,feat,record);
 if(kind==='evolution-skill'){
  const before={...pc,feats:pc.feats.filter(f=>f.id!==record.id)};
  const skill=ALL_SKILLS.find(s=>s.key===record.extra)?.key;
  if(!record.slot||record.publishedFeatSourceId!==feat.sourceId||!skill||!evolutionSkillOptions(before,feat).includes(skill))return;
  return {...pc,skills:{...pc.skills,[skill]:atRank(pc.skills[skill],2,pc.level)}};
 }
 if(kind==='ancestry-skill'){
  const row=chosenAncestrySkillGrant(feat);
  const before={...pc,feats:pc.feats.filter(f=>f.id!==record.id)};
  if(!row||!ownedFixedAncestrySource([record],pc.level,row,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')||!validateAdvancementParameter(before,feat,record.extra).ok)return;
  const key=ALL_SKILLS.find(s=>s.key===record.extra)?.key,stat=key&&pc.skills[key];
  if(!key||!stat)return;
  return applyAncestryLevelUp(stat.profRank===0?{...pc,skills:{...pc.skills,[key]:atRank(stat,2,pc.level)}}:pc,feat,record);
 }
 if(kind==='past-life')return acquirePastLife(pc,record);
 if(kind==='settlement-scholastics')return acquireSettlement(pc,record);
 if(kind==='canny-acumen'){
  const key=cannyAcumenChoice(record.name,record.extra);
  return key&&record.publishedFeatSourceId===generalRankSources.canny?applyCannyAcumen(pc,key):undefined;
 }
 if(kind==='weapon-proficiency')return record.publishedFeatSourceId===feat.sourceId&&!!record.slot?pc:undefined; // The attacks are settled with other weapon training.
 if(kind==='adopted-ancestry'){
  const before={...pc,feats:pc.feats.filter(f=>f.id!==record.id)};
  return record.publishedFeatSourceId===adoptedAncestrySource&&!!record.slot&&adoptedChoice(record.name,record.extra)&&validateAdvancementParameter(before,feat,record.extra).ok?pc:undefined;
 }
 if(kind==='pirate-training')return acquirePirateTraining(pc,feat,record);
 if(kind==='pirate-lore')return acquirePirateLore(pc,feat,record);
 if(kind==='gladiator-lore'){
  if(record.publishedFeatSourceId!==gladiatorId||!record.slot||!ownedArchetypeGrant({...pc,side:'pc'},'gladiator'))return;
  const before={...pc,feats:pc.feats.filter(f=>f.id!==record.id)};
  if(!gladiatorHasLore(before))return record.extra?undefined:pc;
  const id=record.extra&&gladiatorExtraLore(before,record.extra);
  if(!id)return;
  const name=id.replace(/(^|[ -])\p{L}/gu,s=>s.toUpperCase())+' Lore';
  return {...pc,lores:projectNamedLoreRankFloor(pc.lores,name,2,pc.level,pc.attributes.int)};
 }
 if(kind==='undead-lore'||kind==='linguist-languages')return acquireLoreLanguageDedication(pc,feat,record);
 if(kind==='ancestry-resistance')return pc; // The source-owned feat record supplies the live resistance.
 if(kind==='marshal-skill')return pc; // Applied with other fixed social dedication grants.
 if(kind==='mount-advancement')return advanceOwnedMount(pc,record);
 if(kind==='animal-dedication')return applyAnimalDedicationAcquisition(pc,feat,record);
 if(kind==='spirit-companion')return applySpiritCompanionAcquisition(pc,feat,record);
 if(kind==='hybrid-focus')return pc; // The shared focus acquisition transaction settles the grant.
 if(kind==='casting-dedication')return acquireCastingDedication(pc,feat,record);
 if(kind==='martial-class-dedication')return acquireMartialDedication(pc,feat,record);
 if(kind==='utility-choice-dedication')return acquireUtilityChoiceDedication(pc,feat,record);
 if(kind==='specialist-choice-dedication')return acquireSpecialistChoiceDedication(pc,feat,record);
 if(kind==='expanded-choice-dedication')return acquireExpandedChoiceDedication(pc,feat,record);
 if(kind==='basic-class-feat')return acquireBasicClassFeat(pc,feat,record);
 if(kind==='domain-innate-archetype')return applyDomainInnateChoice(pc,feat,record);
 if(kind==='level4-archetype-followup')return acquireLevelFourFollowup(pc,feat,record);
 if(kind==='combat-utility-batch')return acquireCombatUtilityBatchChoice(pc,feat,record);
 if(kind==='expanded-followup')return acquireExpandedFollowup(pc,feat,record);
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
 if(kind==='terrain-stalker'||kind==='wilderness-spotter')return record.publishedFeatSourceId===feat.sourceId&&!!record.slot&&validateAdvancementParameter({...pc,feats:pc.feats.filter(f=>f.id!==record.id)},feat,record.extra).ok?pc:undefined;
 if(kind==='assurance'||kind==='automatic-knowledge'||kind==='specialty-crafting'||kind==='terrain-expertise')return pc;
 if(kind==='additional-lore'){
   const lores=builderAdditionalLores([record],pc.lores,pc.level,pc.attributes.int);
   return lores.length===pc.lores.length+1?{...pc,lores}:undefined;
 }
 if(kind==='skill-training'){
   const skill=skillTrainingChoice(record.name,record.extra);
   if(!skill||pc.skills[skill]?.profRank!==0)return undefined;
   return {...pc,skills:{...pc.skills,[skill]:atRank(pc.skills[skill],2,pc.level)}};
 }
}
