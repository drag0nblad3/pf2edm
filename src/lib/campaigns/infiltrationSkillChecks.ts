import type {CharacterSheet,InfiltrationScene,ChaseScene,ExplorationHotspot,SkillKey} from '../../types/pf2e';
import {resolveExplorationCheck,resolveExplorationAttempt} from '../campaignExploration';
import type {DieRoller} from '../rules/resolution/checks';
import {ropeClimbPlan,resolveRopeAnchor} from '../rules/exploration/ropeClimb';

export type InfiltrationApproach=InfiltrationScene['obstacles'][number]['approaches'][number];
export type ChaseApproach=ChaseScene['obstacles'][number]['approaches'][number];
export type ChallengeApproach=InfiltrationApproach|ChaseApproach;
const rope=(approach:ChallengeApproach)=>'ropeClimb' in approach?approach.ropeClimb:undefined;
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
  .flatMap(p=>{const route=rope(approach);
   if(route&&(approach.checkAction!=='climb'||approach.skill!=='athletics'||!ropeClimbPlan(p,route)))return [];
   const check=resolveExplorationCheck(hotspot(approach),party,p.id);return check?[check]:[];});
 return choices.sort((a,b)=>b.modifier-a.modifier)[0];
}
export function rollInfiltrationApproach(approach:ChallengeApproach,party:CharacterSheet[],eligibleIds:readonly string[],actorId:string,roll:DieRoller){
 if(rope(approach)?.anchor.kind==='thrown-hook')return; // compound route must use the chase owner
 const check=infiltrationApproachCheck(approach,party,eligibleIds,actorId);
 if(!check)return;
 const result=resolveExplorationAttempt(hotspot(approach),check,roll);
 if(!result?.check)return;
 return {...result.check,skill:check.actionSkill??approach.skill as SkillKey,skillLabel:check.label};
}

/** Compose the secret anchoring check and ordinary authored Climb. A failed
 * anchor is revealed only as a missed throw or short slip; the secret attack
 * dice are never exposed in the chase log or offered for a Hero Point reroll.
 * The chase owner may reuse its already secured anchor when rerolling the
 * subsequent public Athletics check. */
export function rollChaseApproach(approach:ChaseApproach,party:CharacterSheet[],eligibleIds:readonly string[],actorId:string,roll:DieRoller,securedAnchor=false){
 const check=infiltrationApproachCheck(approach,party,eligibleIds,actorId);
 if(!check)return;
 const route=approach.ropeClimb;
 if(route?.anchor.kind==='thrown-hook'&&!securedAnchor){
  const anchor=resolveRopeAnchor(check.actor,route,roll);
  if(!anchor)return;
  if(anchor!=='secured')return {kind:'anchor-failure' as const,degree:anchor==='missed'?'failure' as const:'criticalFailure' as const,
   narrative:anchor==='missed'?'The hook misses the anchor and the attempt loses time.':'The hook seems secure, but gives way partway up the short ledge. The agent slips back without falling damage.'};
 }
 const result=resolveExplorationAttempt(hotspot(approach),check,roll);
 if(!result?.check)return;
 return {kind:'skill' as const,...result.check,skill:check.actionSkill??approach.skill as SkillKey,skillLabel:check.label,
  securedAnchor:route?.anchor.kind==='thrown-hook'};
}
