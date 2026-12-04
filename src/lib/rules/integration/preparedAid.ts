import type {Combatant,SkillKey} from '../../../types/pf2e';
import {cannotAct} from '../combat/conditionState';
import {resolveCombatSkillCheck,statusPenalty} from '../combat/statistics';
import {resolveContextualFeatCheck} from '../imports/runtimeModifiers';
import {inheritedActionCheckDegree,receivedAidBonus,waivesAidFailurePenalty} from '../imports/inheritedCheckEffects';
import {evaluateDegreeOfSuccess} from '../../pf2eRules';
import type {DieRoller} from '../resolution/checks';
export function planPreparedAid(state:readonly Combatant[],helped:Combatant,skill:SkillKey|undefined,roll:DieRoller){
 const aider=state.find(c=>c.preparedAidForId===helped.id&&c.id!==helped.id&&c.reactionAvailable&&!cannotAct(c)&&!(c.side==='pc'&&c.reserveAid));
 if(!aider)return;
 const cooperation=[{source:'recipient:cooperation',type:'circumstance' as const,value:receivedAidBonus(helped)}];
 const mod=skill?resolveCombatSkillCheck(aider,skill,cooperation,'aid').total:resolveContextualFeatCheck(aider,'aid','attack',Math.max(0,...aider.weapons.map(w=>w.attackBonus))-statusPenalty(aider,'attack-melee'),cooperation).total;
 const rank=skill?aider.skillRanks?.[skill]??2:aider.attackProfRank??2;
 const nat=roll(20),degree=inheritedActionCheckDegree(aider,'aid',skill??'attack',evaluateDegreeOfSuccess(nat,nat+mod,15)).degree;
 const value=degree==='criticalSuccess'?(rank>=8?4:rank>=6?3:2):degree==='success'?1:degree==='criticalFailure'&&!waivesAidFailurePenalty(aider)?-1:0;
 return {aider,nat,mod,degree,value};
}
export function consumePreparedAid(state:Combatant[],aiderId:string){
 return state.map(c=>c.id===aiderId?{...c,reactionAvailable:false,preparedAidForId:undefined}:c);
}
