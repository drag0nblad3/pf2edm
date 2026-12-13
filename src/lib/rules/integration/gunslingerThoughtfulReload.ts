import {settleRecallAid} from './familiarAid';
import type {Combatant,RecallQuestionKey} from '../../../types/pf2e';
import type {StateChange,RandomSource} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {ownsClassChoice} from '../imports/classChoiceAuthority';
import {combatActionRestrictions} from './combatConditionProjection';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {combatLightsForState} from './wispAbilities';
import {RECALL_QUESTIONS,getRecallSkillOptions,resolveOrganizedPlayRecallKnowledge} from '../combat/recallKnowledge';
import {applyRecallResult} from '../combat/recallKnowledge';

export const THOUGHTFUL_RELOAD='actions:9kIvFxA5V9rvNWiH';
export const hasThoughtfulReload=(a:Combatant)=>a.side==='pc'&&!a.masterCombatantId&&ownsClassChoice(a,{className:'Gunslinger',level:1,parentId:'class-features:LDqVxLKrwEqSegiu',choiceId:'class-features:OmgtSDV1FubDUqWR',action:{id:THOUGHTFUL_RELOAD,cost:1}});
export type ThoughtfulRecallSelection={targetId:string;skillId:string;question:RecallQuestionKey};
export function thoughtfulRecallOptions(state:readonly Combatant[],actor:Combatant,target:Combatant|undefined,g:StrikeGeometry|undefined){
 if(!g||!hasThoughtfulReload(actor)||g.turnOwnerId!==actor.id||actor.defeated||!target||target.defeated||target.side!=='enemy'||combatActionRestrictions(actor,{id:'recall-knowledge',traits:['concentrate','secret','skill']}).length||checkCreatureLine(actor,target,g.tileMap).blocked||getTargetVisibilityState(actor,target,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones).state==='hidden')return [];
 return getRecallSkillOptions(actor,target,0,state,g.tileMap);
}
function read(state:readonly Combatant[],actorId:string,selection:ThoughtfulRecallSelection,g?:StrikeGeometry){
 const actor=state.find(a=>a.id===actorId),target=state.find(a=>a.id===selection.targetId);
 const option=actor&&thoughtfulRecallOptions(state,actor,target,g).find(o=>o.id===selection.skillId);
 if(!actor||!target||!option||!RECALL_QUESTIONS.some(q=>q.key===selection.question))return;
 return {actor,target,option};
}
export const thoughtfulRecallEligible=(state:readonly Combatant[],actorId:string,selection:ThoughtfulRecallSelection,g?:StrikeGeometry)=>!!read(state,actorId,selection,g);
/** Use the existing question/answer, false-knowledge, escalation and typed
 * check owner. Record only the random tape for deterministic receipt replay. */
export function thoughtfulRecallChange(state:readonly Combatant[],actorId:string,selection:ThoughtfulRecallSelection,g:StrikeGeometry,id:string,random:RandomSource):StateChange{
 const plan=read(state,actorId,selection,g);if(!plan)throw Error('Recall Knowledge unavailable');
 const tape:number[]=[];
 const next=()=>{const n=random.next();if(!Number.isFinite(n)||n<0||n>=1)throw Error('Invalid random value');tape.push(n);return n;};
 resolveOrganizedPlayRecallKnowledge(plan.actor,plan.target,selection.question,null,plan.option,false,{roll:()=>1+Math.floor(next()*20),next,factId:i=>id+':fact:'+i});
 return {id,type:'equipment.thoughtful-recall',entityId:actorId,source:{id:THOUGHTFUL_RELOAD,kind:'class',name:'Thoughtful Reload'},data:{...selection,tape}};
}
export function applyThoughtfulRecall(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry):Combatant[]{
 const d=change.data;
 if(change.source.id!==THOUGHTFUL_RELOAD||change.type!=='equipment.thoughtful-recall'||typeof d.targetId!=='string'||typeof d.skillId!=='string'||typeof d.question!=='string'||!Array.isArray(d.tape)||d.tape.some(n=>typeof n!=='number'||!Number.isFinite(n)||n<0||n>=1))throw Error('Invalid thoughtful recall receipt');
 const selection={targetId:d.targetId,skillId:d.skillId,question:d.question as RecallQuestionKey};
 const plan=read(state,change.entityId,selection,g);if(!plan)throw Error('Recall Knowledge unavailable');
 const tape=[...d.tape] as number[],next=()=>{const n=tape.shift();if(n===undefined)throw Error('Missing Recall Knowledge random evidence');return n;};
 const result=resolveOrganizedPlayRecallKnowledge(plan.actor,plan.target,selection.question,null,plan.option,false,{roll:()=>1+Math.floor(next()*20),next,factId:i=>change.id+':fact:'+i});
 if(tape.length)throw Error('Unused Recall Knowledge random evidence');
 return applyRecallResult(settleRecallAid([...state],plan.actor.id,plan.option.id,!!result.settledDegree),plan.actor.id,plan.target,result);
}
