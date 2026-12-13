import type {CharacterSheet, ExplorationHotspot, SkillKey} from '../../../types/pf2e';
import {companionHp} from '../../campaigns/companionVitality';
import {familiarSkillChoices} from '../../characterCompanionStats';
import {effectiveExplorationSkillRank} from '../integration/temporaryMutagenSkills';
import {aidAbilities} from '../integration/familiarAidDefinitions';
import type {NumericModifier} from '../resolution/modifiers';

// Campaign activities resolve as a whole. A daily pick commits the familiar
// to participate from the start, including preparation for its owner-only Aid.
// Use the skill actually rolled after substitutions, never the narrative label.
export function familiarSkillSupport(owner:CharacterSheet,skill:SkillKey,action:ExplorationHotspot['checkAction']):NumericModifier[]{
 const familiar=owner.companions?.find(c=>c.kind==='familiar');
 if(!familiar?.dailyAbilities?.length||!(companionHp(familiar)>0))return [];
 const chosen=new Set(familiar.dailyAbilities);
 const value=(effectiveExplorationSkillRank(owner,skill)??0)>=6?2:1;
 const bonus=(source:string):NumericModifier[]=>chosen.has(source)?[{source,type:'circumstance',value}]:[];
 if(skill==='diplomacy'){
  if(action==='make-impression'||action==='make-impression-noble')return bonus('Ambassador');
  if(action==='gather-information')return bonus('Snoop');
 }
 if(skill==='performance')return bonus('Accompanist');
 const recall=action?.startsWith('recall-knowledge-')&&familiarSkillChoices.some(c=>c.key===skill&&chosen.has(c.name));
 const ability=aidAbilities.find(a=>chosen.has(a.name)&&(a.skills.length?a.skills.includes(skill):recall));
 return ability?bonus(ability.name):[];
}
