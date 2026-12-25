import type {Combatant} from '../../../types/pf2e';
import {resolveCombatSkillCheck} from '../combat/statistics';
import {evaluateCheckDegree} from '../resolution/checks';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {escapeChoices,escapeRolledStatistic,settleEscapeRollRewards,settleEscapeState} from './conditionRecoveryActions';
import {heldStatisticCandidates} from './monsterGrab';
import type {StrikeGeometry} from './atomicStrike';

/** Disengaging Twist (Wrestler, 4th): when a creature grabs or restrains you, Escape it with Athletics and a +2 circumstance bonus. */
export const DISENGAGING_TWIST='reaction:disengaging-twist';
// A held creature may still Escape, so its attack trait is not a restriction here.
const action={id:DISENGAGING_TWIST,traits:[]};
export const mayTwistFree=(target:Combatant):boolean=>target.side==='pc'&&!target.defeated&&target.currentHp>0&&!target.escapeLockedThisTurn&&
 ownsLowLevelSource(target,'feats:W7IfFi6MkTDfO2hb',4,'Archetype')&&combatReactionEligible(target,action);
/** The hold is already in `state`. */
export function settleDisengagingTwist(state:readonly Combatant[],targetId:string,holderId:string,natural:number,g:Pick<StrikeGeometry,'encounter'|'tileMap'>){
 const target=state.find(c=>c.id===targetId),choice=target&&escapeChoices(target,state,source=>10+resolveCombatSkillCheck(source,'athletics',heldStatisticCandidates(source,target,'escape-dc')).total)
  .find(o=>o.condition.sourceId===holderId&&(o.condition.name==='Grabbed'||o.condition.name==='Restrained'));
 if(!target||!choice||!mayTwistFree(target)||!Number.isInteger(natural)||natural<1||natural>20)throw Error('Disengaging Twist unavailable');
 // Someone else's turn: earlier attacks of its own do not count.
 const check=escapeRolledStatistic({...target,attacksThisTurn:0},choice.condition,state,'athletics',[{source:DISENGAGING_TWIST,type:'circumstance',value:2}]);
 const total=natural+check.total,degree=evaluateCheckDegree(natural,total,choice.dc),paid=state.map(c=>c.id===targetId?spendCombatReaction(c,action):c);
 const after=settleEscapeState(paid,targetId,choice.condition,degree,{encounter:g.encounter,tileMap:g.tileMap},{skill:'athletics',creatureId:holderId});
 return {state:after.map(c=>c.id===targetId?settleEscapeRollRewards(c,choice.condition,state,'athletics',false):c),natural,total,dc:choice.dc,degree};
}
