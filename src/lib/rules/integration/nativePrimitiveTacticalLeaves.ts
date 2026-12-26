import type {Combatant,ConditionInstance,RecallQuestionKey} from '../../../types/pf2e';
import type {ActionDefinition,Json} from '../core/contracts';
import type {PrimitiveNativeContract,PrimitiveOperation} from '../core/primitiveNativeBinding';
import type {EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {equalJson,isJson,isNonemptyString,isRecord} from '../core/predicates';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {escapeChoices,escapeRolledStatistic,settleEscapeConditions} from './conditionRecoveryActions';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {evaluateCheckDegree} from '../resolution/checks';
import {checkCreatureLine} from '../combat/visibility';
import {getEnemyKnowledge} from '../combat/enemyDeduction';
import {applyRecallResult,getRecallEscalationInfo,getRecallSkillOptions,RECALL_QUESTIONS,resolveOrganizedPlayRecallKnowledge} from '../combat/recallKnowledge';
import {skillMisfortune,spendSkillMisfortune} from '../combat/attackMisfortune';

export const GRANTED_ESCAPE='escape.granted-reaction',GRANTED_ESCAPE_CHANGE='primitive.native-granted-escape';
export const MISFORTUNE_LEAF='effect.misfortune',MISFORTUNE_CHANGE='primitive.native-misfortune';
export const HIGHEST_ATTR_CURSE_LEAF='condition.by-highest-attribute',HIGHEST_ATTR_CURSE_CHANGE='primitive.native-attribute-curse';
export const RECALL_BURST_LEAF='knowledge.recall-burst',RECALL_BURST_CHANGE='primitive.native-recall-burst';

type Native={contract:PrimitiveNativeContract<Combatant[],object>;mutate:MutationPort<Combatant[]>};
type Eligible=(state:readonly Combatant[],originId:string,targetId:string)=>boolean;
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid tactical spell effect');return v;};
const pos=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;

function leaf(lookup:(id:string)=>ActionDefinition|undefined,type:string,scope:'action'|'target',valid:(d:unknown)=>boolean,
  check:(state:readonly Combatant[],v:EffectInvocation)=>void,
  beginData:(state:readonly Combatant[],v:EffectInvocation,roll:(sides:number)=>number)=>Record<string,Json>|undefined,
  apply:(state:readonly Combatant[],casterId:string,recipientId:string,d:Record<string,unknown>,id:string)=>Combatant[]):Native{
 const receipt=(v:EffectInvocation)=>({actionId:v.action.context.instance!.actionId,effectId:v.effect.id,originId:v.action.context.actorId});
 return {contract:{maxPlanOccurrences:1,fanout:'independent',handler:{type,...(scope==='target'?{targetScoped:true as const}:{}),
  validate(state,v){try{
   const registered=lookup(v.action.definition.id);
   if(!registered||!equalJson(json(registered),json(v.action.definition))||!valid(v.effect.data)||!v.action.context.instance||(scope==='target')!==!!v.targetId)throw Error('Unbound tactical spell effect');
   check(state,v);return [];
  }catch(e){return [{code:'tactical-spell-effect',ruleId:v.effect.id,message:e instanceof Error?e.message:String(e)}];}},
  begin(state,v,random){
   const extra=beginData(state,v,sides=>Math.floor(random.next()*sides)+1),recipient=v.targetId??v.action.context.actorId;
   return {status:'continue',events:[],trace:[],changes:extra?[{id:v.occurrenceId+':tactical',type,entityId:recipient,source:v.action.definition.source,data:{...receipt(v),...extra}}]:[]};
  }
 },bind:(op:PrimitiveOperation,review)=>review.action.source.kind==='spell'&&op.scope===scope&&valid(op.data)?{ok:true,data:op.data}:{ok:false,reason:'Reviewed tactical spell effect required'}},mutate(state,change){
  const {actionId,effectId,originId,...rest}=change.data as Record<string,unknown>;
  const action=lookup(String(actionId));
  if(change.type!==type||![actionId,effectId,originId].every(isNonemptyString)||!action?.effects.some(e=>e.id===effectId&&e.type===type)||!equalJson(json(action.source),json(change.source)))throw Error('Unbound tactical spell receipt');
  return apply(state,String(originId),change.entityId,rest,change.id);
 }};
}

/** Recipient spends its reaction to attempt an immediate Escape if held (e.g. Liberating Command). */
const escapeAction={id:'escape',traits:['attack'],reaction:true};
const holdDC=(source:Combatant)=>Math.max(10+(source.skills.athletics??source.level+5),source.classDC??0,...(source.spellcasters?.map(s=>s.spellDC)??[]));
export function nativeGrantedEscape(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible):Native{
 return leaf(lookup,GRANTED_ESCAPE_CHANGE,'target',d=>exact(d,['recipient'])&&d.recipient==='recipient',
  (state,v)=>{if(!eligible(state,v.action.context.actorId,v.targetId!))throw Error('Target is not eligible');},
  (state,v,roll)=>{
   const target=state.find(c=>c.id===v.targetId);
   if(!target||target.defeated||!combatReactionEligible(target,escapeAction))return;
   const holds=escapeChoices(target,state,src=>holdDC(src));
   if(!holds.length)return;
   const chosen=holds[0];
   const ath=escapeRolledStatistic(target,chosen.condition,state,'athletics');
   const acr=escapeRolledStatistic(target,chosen.condition,state,'acrobatics');
   const skill=acr.total>ath.total?'acrobatics':'athletics';
   const mod=skill==='acrobatics'?acr.total:ath.total;
   const first=roll(20),jinxed=!!skillMisfortune(target),natural=jinxed?Math.min(first,roll(20)):first;
   const degree=evaluateCheckDegree(natural,natural+mod,chosen.dc);
   return {conditionIndex:chosen.index,dc:chosen.dc,skill,natural,degree,spentSkillMisfortune:jinxed};
  },
  (state,_casterId,targetId,d)=>{
   if(!exact(d,['conditionIndex','dc','skill','natural','degree','spentSkillMisfortune']))throw Error('Invalid granted escape receipt');
   return state.map(c=>{
    if(c.id!==targetId)return c;
    const cond=c.conditions[Number(d.conditionIndex)];
    if(!cond)return spendCombatReaction(c,escapeAction);
    const paid=spendCombatReaction(d.spentSkillMisfortune?spendSkillMisfortune(c):c,escapeAction);
    return settleEscapeConditions(paid,cond,d.degree as 'criticalFailure'|'failure'|'success'|'criticalSuccess',{skill:String(d.skill)});
   });
  });
}

/** Finite-duration misfortune on attack rolls and/or skill checks (e.g. Ill Omen). */
const misfortuneValid=(d:unknown)=>exact(d,['recipient','mode','skills','rounds'])&&d.recipient==='recipient'&&(d.mode==='once'||d.mode==='all')&&typeof d.skills==='boolean'&&pos(d.rounds)&&d.rounds<=10;
export function nativeMisfortune(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible):Native{
 return leaf(lookup,MISFORTUNE_CHANGE,'target',misfortuneValid,
  (state,v)=>{if(!eligible(state,v.action.context.actorId,v.targetId!))throw Error('Target is not eligible');},
  (_state,v)=>({mode:String(v.effect.data.mode),skills:Boolean(v.effect.data.skills),rounds:Number(v.effect.data.rounds),label:v.action.definition.source.name}),
  (state,casterId,targetId,d,id)=>{
   if(!exact(d,['mode','skills','rounds','label'])||(d.mode!=='once'&&d.mode!=='all')||typeof d.skills!=='boolean'||!pos(d.rounds)||!isNonemptyString(d.label))throw Error('Invalid misfortune receipt');
   const grant:ConditionInstance={name:String(d.label) as ConditionInstance['name'],sourceId:casterId,applicationId:id,durationRounds:Number(d.rounds),expiresOnId:casterId,expiresAt:'start',
    attackMisfortune:{...(d.skills?{skills:true as const}:{}),...(d.mode==='all'?{persistent:true as const}:{})}};
   return settleCombatConditionGrants(state,targetId,[grant]);
  });
}

/** Curse applying Enfeebled/Clumsy/Drained/Stupefied according to target's highest attribute modifier (e.g. Jealous Hex). */
const attrCurseValid=(d:unknown)=>exact(d,['recipient','value','rounds'])&&d.recipient==='recipient'&&pos(d.value)&&d.value<=4&&pos(d.rounds)&&d.rounds<=100;
function highestAttributeCondition(target:Combatant):'Enfeebled'|'Clumsy'|'Drained'|'Stupefied'{
 const a=target.playerAttributes;
 if(!a)return 'Enfeebled';
 const pairs:[number,'Enfeebled'|'Clumsy'|'Drained'|'Stupefied'][]=[
  [a.str,'Enfeebled'],[a.dex,'Clumsy'],[a.con,'Drained'],[Math.max(a.int,a.wis,a.cha),'Stupefied'],
 ];
 pairs.sort((x,y)=>y[0]-x[0]);
 return pairs[0][1];
}
export function nativeHighestAttributeCurse(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible):Native{
 return leaf(lookup,HIGHEST_ATTR_CURSE_CHANGE,'target',attrCurseValid,
  (state,v)=>{if(!eligible(state,v.action.context.actorId,v.targetId!))throw Error('Target is not eligible');},
  (state,v)=>{
   const target=state.find(c=>c.id===v.targetId);
   if(!target)throw Error('Missing target');
   return {conditionName:highestAttributeCondition(target),value:Number(v.effect.data.value),rounds:Number(v.effect.data.rounds)};
  },
  (state,casterId,targetId,d,id)=>{
   if(!exact(d,['conditionName','value','rounds'])||!['Enfeebled','Clumsy','Drained','Stupefied'].includes(String(d.conditionName))||!pos(d.value)||!pos(d.rounds))throw Error('Invalid attribute curse receipt');
   const grant:ConditionInstance={name:d.conditionName as ConditionInstance['name'],value:Number(d.value),sourceId:casterId,applicationId:id,durationRounds:Number(d.rounds),expiresOnId:casterId,expiresAt:'start'};
   return settleCombatConditionGrants(state,targetId,[grant]);
  });
}

/** Up to N subordinate Recall Knowledge checks across visible enemies without triggering RK reactions/free actions (e.g. Hypercognition). */
const recallBurstValid=(d:unknown)=>exact(d,['count'])&&pos(d.count)&&d.count<=6;
const questionOrder:readonly RecallQuestionKey[]=RECALL_QUESTIONS.map(q=>q.key);
export function nativeRecallBurst(lookup:(id:string)=>ActionDefinition|undefined,g:StrikeGeometry):Native{
 return leaf(lookup,RECALL_BURST_CHANGE,'action',recallBurstValid,()=>{},
  (state,v,roll)=>{
   const count=Number(v.effect.data.count),rolls:number[]=[];
   for(let i=0;i<count;i++)rolls.push(roll(20));
   return {count,rolls};
  },
  (state,casterId,_recipient,d)=>{
   if(!exact(d,['count','rolls'])||!pos(d.count)||!Array.isArray(d.rolls)||d.rolls.length!==d.count)throw Error('Invalid recall burst receipt');
   let working=[...state],rollIndex=0;
   const rolls=d.rolls as number[];
   for(let attempt=0;attempt<Number(d.count);attempt++){
    const actor=working.find(c=>c.id===casterId);
    if(!actor||actor.defeated)break;
    const foes=working.filter(c=>!c.defeated&&c.side!==actor.side&&!checkCreatureLine(actor,c,g.tileMap).blocked&&!getRecallEscalationInfo(getEnemyKnowledge(c)).exhausted&&!getEnemyKnowledge(c).rkSecretFailedPcIds.includes(actor.id));
    if(!foes.length)break;
    const target=foes[attempt%foes.length];
    const options=getRecallSkillOptions(actor,target,working,working,g.tileMap);
    if(!options.length)break;
    const best=options[0];
    const asked=new Set(getEnemyKnowledge(target).recalledFacts.map(f=>f.question));
    const q1=questionOrder.find(q=>!asked.has(q))??questionOrder[0];
    const q2=questionOrder.find(q=>q!==q1&&!asked.has(q))??null;
    const natural=rolls[rollIndex++]??10;
    const res=resolveOrganizedPlayRecallKnowledge(actor,target,q1,q2,best,false,{roll:()=>natural,next:()=>0,factId:i=>'rb-'+attempt+'-'+i});
    working=applyRecallResult(working,casterId,target,res);
   }
   return working;
  });
}
