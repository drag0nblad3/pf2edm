import {liveUntrainedLevel,ownedCheckModifiers} from '../imports/ownedCheckRules';
import {ancestryConditionSkillModifiers,ancestrySkillActionModifiers} from '../../ancestryCombatPassives';
import {explorationCompiledModifiers} from '../integration/portableCompiledEffects';
import {adrenalineRushBonus} from '../../playerBarbarianRules';
import {classFeatMedicineAttributeDelta} from '../combat/classFeatPassives';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {explorationTemporaryLores,mutagenLoreSubject,projectExplorationTemporarySkill} from '../integration/temporaryMutagenSkills';
import {timedConsumableSkillModifiers} from '../integration/timedConsumableEffects';
import {wornLoreModifiers} from '../imports/wornLoreModifiers';
import {resolveWornItemModifier,type WornCheckContext} from '../imports/wornItemModifiers';
import {stackModifiers,type NumericModifier} from '../resolution/modifiers';
import type {AttributeKey,CharacterSheet,ImportedFeat,SkillKey} from '../../../types/pf2e';
import {ALL_SKILLS} from '../../pf2eRules';
import {lookupCompendiumFeat} from '../../pf2eRulesCompendium';
import {ownedUntrainedProficiency} from '../imports/ownedGrantRuntime';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
export function ownsEclecticSkill(owner:{side?:string;className?:string;level?:number;masterCombatantId?:string;feats?:readonly ImportedFeat[]}){
 return (!owner.side||owner.side==='pc')&&ownsReviewedClassFeat({...owner,side:'pc'},
  {source:'feats:TOyqtUUnOkOLl1Pm',name:'Eclectic Skill',className:'bard',level:8},true);
}
type Owner={id?:string;level:number;feats?:readonly ImportedFeat[]};
/** Native Investigator feature or the source-owned archetype grant. Both
 * use check-only proficiency; unknown or already modified bases fail closed. */
export function keenRecollectionProficiency(owner:Owner&{className?:string},skill:SkillKey,rank:number|undefined,base:number,attributes:Partial<Record<AttributeKey,number>>|undefined):number{
 const ability=ALL_SKILLS.find(s=>s.key===skill)?.ability;
 if(!Number.isSafeInteger(owner.level)||owner.level<3||owner.level>20||rank!==0||!ability||!Number.isSafeInteger(base)||base!==attributes?.[ability])return 0;
 return owner.className?.trim().toLowerCase()==='investigator'||ownedArchetypeGrant({...owner,side:'pc'},'keenRecollection')?owner.level:0;
}
/** Native check-only proficiency; require the exact source and a decomposed
 * attribute-only base. Never changes rank, passive DC or trained-action access. */
export function untrainedCheckBonus(owner:Owner,skill:SkillKey,rank:number|undefined,base:number,attributes:Partial<Record<AttributeKey,number>>|undefined):number{
 const ability=ALL_SKILLS.find(s=>s.key===skill)?.ability;
 return ability?untrainedAttributeBonus(owner,rank,base,attributes?.[ability]):0;
}
function untrainedAttributeBonus(owner:Owner,rank:number|undefined,base:number,attribute:number|undefined):number{
 if(rank!==0||!Number.isSafeInteger(owner.level)||owner.level<1||owner.level>20)return 0;
 if(attribute===undefined||base!==attribute)return 0;
 if(ownsEclecticSkill(owner)||ownedArchetypeGrant({...owner,side:'pc'},'agent'))return owner.level;
 const projected=owner.id?ownedUntrainedProficiency({...owner,id:owner.id}).value:0;
 // Preserve the old reviewed ID-less acquisition only. An explicit stale
 // or foreign source link cannot fall back to the display name.
 if(owner.level<3)return projected;
 const source=lookupCompendiumFeat('Untrained Improvisation');
 if(!source?.rm||source.l!==3||!source.src)return projected;
 if(!owner.feats?.some(f=>!f.sourceLink&&!f.publishedFeatSourceId&&!f.id?.startsWith('feats:')&&f.name.trim().toLowerCase()==='untrained improvisation'&&f.sourceBook===source.src&&f.actions==='passive'&&f.level>=3&&f.level<=owner.level))return projected;
 return Math.max(projected,owner.level>=7?owner.level:owner.level>=5?owner.level-1:owner.level-2);
}
/** Authored action identities are more specific than the catalog's ordinary
 * action slugs. Only explicit context can establish target or specialty. */
export type ExplorationSkillContext={itemTraits?:readonly string[];targetTraits?:readonly string[];performanceSpecialty?:string;extra?:readonly NumericModifier[]};
function wornExplorationContext(action:string|undefined,context?:ExplorationSkillContext):WornCheckContext{
 const aliases:Readonly<Record<string,string>>={'make-impression':'make-an-impression','make-impression-noble':'make-an-impression','impersonate-simple':'impersonate','impersonate-noble-simple':'impersonate','force-open-pry':'force-open','track-settlement':'track'};
 const normalized=action?(aliases[action]??action):undefined;
 const specialty=context?.performanceSpecialty;
 const wornAction=normalized==='perform'&&specialty?('perform:'+(specialty==='oratory'?'orating':specialty)):normalized;
 return {action:wornAction,itemTraits:context?.itemTraits,target:context?.targetTraits?{traits:context.targetTraits}:undefined};
}
export function explorationSkillModifier(actor:CharacterSheet,skill:SkillKey,action?:string,context?:ExplorationSkillContext):number{
 const stat=actor.skills?.[skill];
 if(!stat)return 0;
 const projection=projectExplorationTemporarySkill(actor,skill),raw=projection?.base??stat.modifier;
 const rank=projection?.rank??stat.profRank;
 const ordinary=untrainedCheckBonus(actor,skill,rank,raw,actor.attributes);
 const keen=action==='recall-knowledge'||action?.startsWith('recall-knowledge-')?keenRecollectionProficiency(actor,skill,rank,raw,actor.attributes):0;
 const spell=rank===0?liveUntrainedLevel({...actor,side:'pc'},{kind:'skill',statistic:skill,action}):0;
 const base=raw+Math.max(ordinary,keen,spell)+(skill==='medicine'?classFeatMedicineAttributeDelta({...actor,side:'pc'},raw,rank,actor.attributes):0);
 // Source-native sheets expose an unprojected item base for correct stacking.
 // Actual authored Track/Lie/etc. provide the scope, not the hotspot prose.
 const rageBonus=adrenalineRushBonus({...actor,side:'pc',conditions:actor.persistentConditions??[]},skill,action);
 const owner={side:'pc' as const,sourceCharacterId:actor.id,playerAncestry:actor.ancestry,playerHeritage:actor.heritage,level:actor.level,feats:actor.feats};
 const mods:NumericModifier[]=[...ownedCheckModifiers({...actor,side:'pc'},{kind:'skill',statistic:skill,action,targetTraits:context?.targetTraits,rank}),...ancestrySkillActionModifiers(owner,skill,action),...timedConsumableSkillModifiers(actor.persistentConditions??[],skill,action),...explorationCompiledModifiers(actor,skill),...ancestryConditionSkillModifiers(owner,skill,actor.persistentConditions??[]),...(rageBonus?[{source:'feats:BBj6jrdyff7QOgjH',type:'status' as const,value:rageBonus}]:[]),...(context?.extra??[])];
 if(actor.passiveItemBase==='pathbuilder-skill-perception-v1')return resolveWornItemModifier(actor,skill,base,mods,wornExplorationContext(action,context)).total;
 if(!mods.length)return base;
 return base+stackModifiers(mods).total;
}

/** Lore uses Intelligence. Require a known Lore and attribute-only base,
 * just as with standard skills; never infer a missing Lore or raise rank. */
export function explorationLoreModifier(actor:CharacterSheet,lore:CharacterSheet['lores'][number]):number{
 const subject=mutagenLoreSubject(lore.name),matches=subject?explorationTemporaryLores(actor).filter(l=>mutagenLoreSubject(l.name)===subject):[];
 const effective=matches.length===1?matches[0]:lore;
 return selectedExplorationLoreModifier(actor,effective,'recall-knowledge');
}
/** The caller has already selected a legal Lore row (permanent or temporary).
 * Do not replace that row, invent a subject or apply the item bonus twice. */
export function selectedExplorationLoreModifier(actor:CharacterSheet,lore:{name:string;modifier:number;profRank?:CharacterSheet['lores'][number]['profRank']},action?:string,extra:readonly NumericModifier[]=[]):number{
 const subject=mutagenLoreSubject(lore.name);
 return lore.modifier+untrainedAttributeBonus(actor,lore.profRank,lore.modifier,actor.attributes?.int)+stackModifiers([...ownedCheckModifiers({...actor,side:'pc'},{kind:'skill',statistic:'lore',action,rank:lore.profRank}),...timedConsumableSkillModifiers(actor.persistentConditions??[],'lore',action),...wornLoreModifiers(actor,subject,lore),...extra]).total;
}
