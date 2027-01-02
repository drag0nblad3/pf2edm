import type {CharacterSheet,ExplorationHotspot,SkillKey} from '../../types/pf2e';
import {campaignKnowledgeLores} from '../campaignExploration';
import {ALL_SKILLS} from '../pf2eRules';
import {KNOWLEDGE_SKILLS,LEARNING,loreApplies,loreTooBroad} from '../rules/exploration/loreSubjects';
import {loreIdentity} from '../rules/exploration/skillTrainingFeats';
import {selectedExplorationLoreModifier} from '../rules/exploration/untrainedImprovisation';
import {explorationTemporaryLores} from '../rules/integration/temporaryMutagenSkills';
import type {NumericModifier} from '../rules/resolution/modifiers';
import {canParticipate,challengeModifier,sessionSkillModifiers} from './challengeChecks';

/** The statistic one hero rolls: the skill asked for, or a Lore of theirs that fits better. */
export interface KnowledgeStat {label:string;modifier:number;dc:number;lore?:string}
/** GM Core: a check with a fitting Lore is easier than one with the broad skill. */
const EASIER=2;
/** A Lore the DM names may also stand in for these, where the task is a matter of expertise. */
const EXPERTISE:readonly SkillKey[]=[...KNOWLEDGE_SKILLS,'crafting','medicine','survival'];
const better=(a:KnowledgeStat,b:KnowledgeStat)=>b.modifier-b.dc>a.modifier-a.dc?b:a;

/** The hero's best Lore for a task, from what the task says it is about and any subjects the DM named. */
export function fittingLore(pc:CharacterSheet,task:{skill:SkillKey;dc:number;about:string;named?:readonly string[]},extra:readonly NumericModifier[]=[]):KnowledgeStat|undefined {
  const {skill,dc,about}=task;
  if(!canParticipate(pc)||!EXPERTISE.includes(skill))return;
  const named=new Set(task.named?.map(loreIdentity)),mods=[...sessionSkillModifiers(pc,'lore'),...extra];
  const stat=(lore:{name:string;modifier:number;profRank?:CharacterSheet['lores'][number]['profRank']},easier:number,more:readonly NumericModifier[]=[]):KnowledgeStat=>({label:/ lore$/i.test(lore.name)?lore.name:lore.name+' Lore',lore:lore.name,dc:Math.max(1,dc-easier),
    modifier:selectedExplorationLoreModifier(pc,lore,'recall-knowledge',[...mods,...more])});
  const fits=explorationTemporaryLores(pc).filter(l=>(l.profRank??0)>0&&Number.isSafeInteger(l.modifier)&&(loreApplies(l.name,skill,about)||named.has(loreIdentity(l.name))))
    // An older character may know something very broad. It still counts, without the easier DC.
    .map(l=>stat(l,loreTooBroad(l.name)?0:EASIER));
  // Bardic Lore and its like answer any question at the ordinary DC.
  if(KNOWLEDGE_SKILLS.includes(skill)&&LEARNING.test(about)){
    const asked:ExplorationHotspot={id:'knowledge',label:about,description:about,skill,dc,checkAction:'recall-knowledge-oddity',isSecret:true,outcomes:{success:'',failure:''}};
    fits.push(...campaignKnowledgeLores(asked,pc).map(({lore,modifiers})=>stat(lore,0,modifiers)));
  }
  return fits.length?fits.reduce(better):undefined;
}
/** The skill, or the Lore that gives this hero better odds. */
export function knowledgeStat(pc:CharacterSheet,task:Parameters<typeof fittingLore>[1],extra:readonly NumericModifier[]=[]):KnowledgeStat {
  const plain={label:ALL_SKILLS.find(s=>s.key===task.skill)?.label??task.skill,modifier:challengeModifier(pc,task.skill,extra),dc:task.dc},lore=fittingLore(pc,task,extra);
  return lore?better(plain,lore):plain;
}
