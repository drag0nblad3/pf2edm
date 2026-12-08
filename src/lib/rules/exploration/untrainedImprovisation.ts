import type {AttributeKey,CharacterSheet,ImportedFeat,SkillKey} from '../../../types/pf2e';
import {ALL_SKILLS} from '../../pf2eRules';
import {lookupCompendiumFeat} from '../../pf2eRulesCompendium';
import {ownedUntrainedProficiency} from '../imports/ownedGrantRuntime';
type Owner={id?:string;level:number;feats?:readonly ImportedFeat[]};
/** Native check-only proficiency; require the exact source and a decomposed
 * attribute-only base. Never changes rank, passive DC or trained-action access. */
export function untrainedCheckBonus(owner:Owner,skill:SkillKey,rank:number|undefined,base:number,attributes:Partial<Record<AttributeKey,number>>|undefined):number{
 if(rank!==0||!Number.isSafeInteger(owner.level)||owner.level<1||owner.level>20)return 0;
 const ability=ALL_SKILLS.find(s=>s.key===skill)?.ability;
 if(!ability||attributes?.[ability]===undefined||base!==attributes[ability])return 0;
 const projected=owner.id?ownedUntrainedProficiency({...owner,id:owner.id}).value:0;
 // Preserve the old reviewed ID-less acquisition only. An explicit stale
 // or foreign source link cannot fall back to the display name.
 if(owner.level<3)return projected;
 const source=lookupCompendiumFeat('Untrained Improvisation');
 if(!source?.rm||source.l!==3||!source.src)return projected;
 if(!owner.feats?.some(f=>!f.sourceLink&&!f.publishedFeatSourceId&&!f.id?.startsWith('feats:')&&f.name.trim().toLowerCase()==='untrained improvisation'&&f.sourceBook===source.src&&f.actions==='passive'&&f.level>=3&&f.level<=owner.level))return projected;
 return Math.max(projected,owner.level>=7?owner.level:owner.level>=5?owner.level-1:owner.level-2);
}
export function explorationSkillModifier(actor:CharacterSheet,skill:SkillKey):number{
 const stat=actor.skills?.[skill];
 if(!stat)return 0;
 return stat.modifier+untrainedCheckBonus(actor,skill,stat.profRank,stat.modifier,actor.attributes);
}
