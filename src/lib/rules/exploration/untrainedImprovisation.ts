import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {explorationTemporaryLores,mutagenLoreSubject,projectExplorationTemporarySkill} from '../integration/temporaryMutagenSkills';
import {timedConsumableSkillModifiers} from '../integration/timedConsumableEffects';
import {resolveWornItemModifier} from '../imports/wornItemModifiers';
import {stackModifiers} from '../resolution/modifiers';
import type {AttributeKey,CharacterSheet,ImportedFeat,SkillKey} from '../../../types/pf2e';
import {ALL_SKILLS} from '../../pf2eRules';
import {lookupCompendiumFeat} from '../../pf2eRulesCompendium';
import {ownedUntrainedProficiency} from '../imports/ownedGrantRuntime';
type Owner={id?:string;level:number;feats?:readonly ImportedFeat[]};
/** Native check-only proficiency; require the exact source and a decomposed
 * attribute-only base. Never changes rank, passive DC or trained-action access. */
export function untrainedCheckBonus(owner:Owner,skill:SkillKey,rank:number|undefined,base:number,attributes:Partial<Record<AttributeKey,number>>|undefined):number{
 const ability=ALL_SKILLS.find(s=>s.key===skill)?.ability;
 return ability?untrainedAttributeBonus(owner,rank,base,attributes?.[ability]):0;
}
function untrainedAttributeBonus(owner:Owner,rank:number|undefined,base:number,attribute:number|undefined):number{
 if(rank!==0||!Number.isSafeInteger(owner.level)||owner.level<1||owner.level>20)return 0;
 if(attribute===undefined||base!==attribute)return 0;
 if(ownedArchetypeGrant({...owner,side:'pc'},'agent'))return owner.level;
 const projected=owner.id?ownedUntrainedProficiency({...owner,id:owner.id}).value:0;
 // Preserve the old reviewed ID-less acquisition only. An explicit stale
 // or foreign source link cannot fall back to the display name.
 if(owner.level<3)return projected;
 const source=lookupCompendiumFeat('Untrained Improvisation');
 if(!source?.rm||source.l!==3||!source.src)return projected;
 if(!owner.feats?.some(f=>!f.sourceLink&&!f.publishedFeatSourceId&&!f.id?.startsWith('feats:')&&f.name.trim().toLowerCase()==='untrained improvisation'&&f.sourceBook===source.src&&f.actions==='passive'&&f.level>=3&&f.level<=owner.level))return projected;
 return Math.max(projected,owner.level>=7?owner.level:owner.level>=5?owner.level-1:owner.level-2);
}
export function explorationSkillModifier(actor:CharacterSheet,skill:SkillKey,action?:string):number{
 const stat=actor.skills?.[skill];
 if(!stat)return 0;
 const projection=projectExplorationTemporarySkill(actor,skill),raw=projection?.base??stat.modifier;
 const base=raw+untrainedCheckBonus(actor,skill,projection?.rank??stat.profRank,raw,actor.attributes);
 // Source-native sheets expose an unprojected item base for correct stacking.
 // Actual authored Track/Lie/etc. provide the scope, not the hotspot prose.
 const mods=timedConsumableSkillModifiers(actor.persistentConditions??[],skill,action);
 if(actor.passiveItemBase==='pathbuilder-skill-perception-v1')return resolveWornItemModifier(actor,skill,base,mods,{action:action==='track-settlement'?'track':action}).total;
 if(!mods.length)return base;
 return base+stackModifiers(mods).total;
}

/** Lore uses Intelligence. Require a known Lore and attribute-only base,
 * just as with standard skills; never infer a missing Lore or raise rank. */
export function explorationLoreModifier(actor:CharacterSheet,lore:CharacterSheet['lores'][number]):number{
 const subject=mutagenLoreSubject(lore.name),matches=subject?explorationTemporaryLores(actor).filter(l=>mutagenLoreSubject(l.name)===subject):[];
 const effective=matches.length===1?matches[0]:lore;
 return effective.modifier+untrainedAttributeBonus(actor,effective.profRank,effective.modifier,actor.attributes?.int)+stackModifiers(timedConsumableSkillModifiers(actor.persistentConditions??[],'lore','recall-knowledge')).total;
}
