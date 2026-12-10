import type {CharacterSheet,InfiltrationScene,ChaseScene,ExplorationHotspot,SkillKey} from '../../types/pf2e';
import {resolveExplorationCheck,resolveExplorationAttempt} from '../campaignExploration';
import type {DieRoller} from '../rules/resolution/checks';

export type InfiltrationApproach=InfiltrationScene['obstacles'][number]['approaches'][number];
export type ChallengeApproach=InfiltrationApproach|ChaseScene['obstacles'][number]['approaches'][number];
function hotspot(approach:ChallengeApproach):ExplorationHotspot{
 return {id:approach.id,label:approach.label,description:approach.flavor,skill:approach.skill,dc:approach.dc,
  checkAction:approach.checkAction,outcomes:{success:'Progress',failure:'Awareness'}};
}
/** Preserve party equipment authority while restricting the eligible acting
 * PCs to unacted participants. The normal authored skill resolver owns
 * proficiency, tool requirements and published substitutions. */
export function infiltrationApproachCheck(approach:ChallengeApproach,party:CharacterSheet[],eligibleIds:readonly string[],selectedId='AUTO_BEST'){
 const eligible=new Set(eligibleIds);
 const choices=party.filter(p=>eligible.has(p.id)&&(selectedId==='AUTO_BEST'||p.id===selectedId))
  .flatMap(p=>{const check=resolveExplorationCheck(hotspot(approach),party,p.id);return check?[check]:[];});
 return choices.sort((a,b)=>b.modifier-a.modifier)[0];
}
export function rollInfiltrationApproach(approach:ChallengeApproach,party:CharacterSheet[],eligibleIds:readonly string[],actorId:string,roll:DieRoller){
 const check=infiltrationApproachCheck(approach,party,eligibleIds,actorId);
 if(!check)return;
 const result=resolveExplorationAttempt(hotspot(approach),check,roll);
 if(!result?.check)return;
 return {...result.check,skill:check.actionSkill??approach.skill as SkillKey,skillLabel:check.label};
}
