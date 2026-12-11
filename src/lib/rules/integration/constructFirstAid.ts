import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RuleEvent,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {constructSparking,settleConstructStabilization} from './constructVitality';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {battleMedicineToolkit} from './combatToolkits';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {actionDisruption} from '../effects/conditionChecks';
import {resolveCombatSkillCheck} from '../combat/statistics';
import {resolveCheck,dieRollerFromRandom,checkedDie} from '../resolution/checks';
import {isJson,equalJson} from '../core/predicates';

export const CONSTRUCT_FIRST_AID='activity:construct-first-aid';
const effect='vitality.stabilize-construct';
const source={id:'actions:MHLuKy4nQO2Z4Am1',kind:'basic',name:'Administer First Aid (Construct)'} as const;
export const constructFirstAidDefinition:ActionDefinition={id:CONSTRUCT_FIRST_AID,source,automation:'automated',traits:{action:[{id:'manipulate'}]},costs:[{id:CONSTRUCT_FIRST_AID+':cost',resource:'actions',amount:2}],target:{kind:'creature',min:1,max:1},effects:[{id:CONSTRUCT_FIRST_AID+':stabilize',type:effect,data:{}}]};
export function constructFirstAidRequest(id:string,actorId:string,targetId:string):ActionRequest{
 return {id,actorId,actionId:CONSTRUCT_FIRST_AID,targetIds:[targetId]};
}
const same=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
function read(state:readonly Combatant[],actorId:string,targetId:string,g?:StrikeGeometry){
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId);
 if(!g||!a||!t||g.turnOwnerId!==actorId||a.side!=='pc'||t.side!==a.side||a.masterCombatantId||cannotAct(a)||!constructSparking(t)||
  creatureDistanceFt(a,t)>5||checkCreatureLine(a,t,g.tileMap).blocked||hasCondition(a,'Confused')||hasCondition(a,'Fleeing')||
  combatActionRestrictions(a,{id:CONSTRUCT_FIRST_AID,traits:['manipulate']}).length||actionDisruption(projectCombatConditions(a),{id:CONSTRUCT_FIRST_AID,traits:['manipulate']})||
  !battleMedicineToolkit(a)||!Number.isSafeInteger(a.skills?.crafting)||g.regeneration?.grants.length||g.legacyDynamicStrike||
  reactiveStrikeCandidates(a,a,state,'manipulate',(reactor,point)=>!checkCreatureLine(reactor,{...a,...point},g.tileMap).blocked).length)return;
 // The published First Aid requirement remains a healer's toolkit.
 // Its Medicine-only item bonus does not apply to the substituted Crafting check.
 return {a,t,dc:15+constructSparking(t),modifier:resolveCombatSkillCheck(a,'crafting',[],'rolled-skill').total};
}
function resolve(state:readonly Combatant[],actorId:string,targetId:string,natural:number,g?:StrikeGeometry){
 const plan=read(state,actorId,targetId,g);
 if(!plan)throw Error('Construct stabilization unavailable');
 const check=resolveCheck({baseModifier:plan.modifier,dc:plan.dc},()=>checkedDie(()=>natural,20));
 return {check,state:state.map(c=>c.id===targetId?settleConstructStabilization(c,check.degree):c)};
}
export function createConstructFirstAidHandler(g?:StrikeGeometry):EffectHandler<Combatant[]>{
 function plan(state:readonly Combatant[],i:EffectInvocation){
  const {definition,context}=i.action;
  return same(definition,constructFirstAidDefinition)&&same(i.effect,constructFirstAidDefinition.effects[0])&&context.instance?.mode==='ordinary'&&context.targetIds.length===1?read(state,context.actorId,context.targetIds[0],g):undefined;
 }
 return {type:effect,validate(state,i){return plan(state,i)?[]:[{code:'construct-first-aid-unavailable',ruleId:CONSTRUCT_FIRST_AID,message:'Requires adjacent sparking construct, accessible healer toolkit and unrestricted Crafting action',source}]},
 begin(state,i,rng){
  const p=plan(state,i);if(!p)throw Error('Construct stabilization unavailable');
  const natural=dieRollerFromRandom(rng)(20),{check}=resolve(state,p.a.id,p.t.id,natural,g);
  const instance=i.action.context.instance!;
  const event:RuleEvent={id:i.occurrenceId+':check',transactionId:instance.rootId,type:'check.after',actorId:p.a.id,actionId:CONSTRUCT_FIRST_AID,targetIds:[p.t.id],instance,data:{kind:'skill',skill:'crafting',natural,total:check.total,dc:check.dc,degree:check.degree}};
  return {status:'continue',changes:[{id:i.occurrenceId,entityId:p.t.id,type:effect,source,data:{actorId:p.a.id,instanceId:instance.id,natural}}],events:[event],trace:[]};
 }};
}
export function isConstructFirstAidChange(c:StateChange){return c.type===effect;}
export function applyConstructFirstAidChange(state:readonly Combatant[],c:StateChange,g?:StrikeGeometry){
 const {actorId,instanceId,natural}=c.data;
 if(!isConstructFirstAidChange(c)||!same(c.source,source)||Object.keys(c.data).length!==3||typeof actorId!=='string'||typeof instanceId!=='string'||typeof natural!=='number'||c.id!==JSON.stringify([instanceId,constructFirstAidDefinition.effects[0].id]))throw Error('Invalid stabilization receipt');
 return resolve(state,actorId,c.entityId,natural,g).state;
}
