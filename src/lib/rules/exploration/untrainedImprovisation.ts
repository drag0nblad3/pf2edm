import type {AttributeKey,CharacterSheet,ImportedFeat,SkillKey} from '../../../types/pf2e';
import {ALL_SKILLS} from '../../pf2eRules';
import {lookupCompendiumFeat} from '../../pf2eRulesCompendium';
type Owner={level:number;feats?:readonly ImportedFeat[]};
/** Native check-only proficiency; require the exact source and a decomposed
 * attribute-only base. Never changes rank, passive DC or trained-action access. */
export function untrainedCheckBonus(owner:Owner,skill:SkillKey,rank:number|undefined,base:number,attributes:Partial<Record<AttributeKey,number>>|undefined):number{
 if(rank!==0||!Number.isSafeInteger(owner.level)||owner.level<3||owner.level>20)return 0;
 const ability=ALL_SKILLS.find(s=>s.key===skill)?.ability;
 if(!ability||attributes?.[ability]===undefined||base!==attributes[ability])return 0;
 const source=lookupCompendiumFeat('Untrained Improvisation');
 if(!source?.rm||source.l!==3||!source.src)return 0;
 if(!owner.feats?.some(f=>f.name.trim().toLowerCase()==='untrained improvisation'&&f.sourceBook===source.src&&f.actions==='passive'&&f.level>=3&&f.level<=owner.level))return 0;
 return owner.level>=7?owner.level:owner.level>=5?owner.level-1:owner.level-2;
}
export function explorationSkillModifier(actor:CharacterSheet,skill:SkillKey):number{
 const stat=actor.skills?.[skill];
 if(!stat)return 0;
 return stat.modifier+untrainedCheckBonus(actor,skill,stat.profRank,stat.modifier,actor.attributes);
}
