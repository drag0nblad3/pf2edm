import {canPatchEquipment,patchEquipment,settleEquipmentHp} from '../resolution/equipmentDurability';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange,RuleEvent} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {quickRepairActionCost,repairHpDelta,handyPawsRepairModifiers,repairFailureDegree,combatTinkeringRepairModifiers} from '../exploration/repairFeats';
import {resolveSkillAssurance} from '../exploration/medicineFeats';
import {combatEffectClock} from './reviewedAuraBoundary';
import {combatRepairToolkit,combatToolkitCheck} from './combatToolkits';
import {manipulateSequenceEffect} from './manipulateSequenceDefinitions';
import {resolveEquipmentReference} from '../../equipmentCompendium';
import {getLevelDC} from '../../pf2eRules';
import {withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {hasCondition} from '../combat/conditionState';
import {actionDisruption} from '../effects/conditionChecks';
import {dieRollerFromRandom,evaluateCheckDegree,resolveFlatCheck} from '../resolution/checks';
import {skillGuidanceBonus,consumeSkillGuidance} from '../../playerRules';
import type {StrikeGeometry} from './atomicStrike';
import type {GroundGeometry} from './groundMovement';

export const REPAIR_MASTER='activity:quick-repair-master',REPAIR_LEGENDARY='activity:quick-repair-legendary',REPAIR_ITEM='item.repair';
export const IMPROVISED_REPAIR='activity:improvised-repair';
const patchSource={id:'feats:xT593tHyPkumPuzz',kind:'feat' as const,name:'Improvised Repair'};
export const ownsImprovisedRepair=(actor:Pick<Combatant,'level'|'feats'>&Partial<Pick<Combatant,'side'>>)=>ownsLowLevelSource(actor,patchSource.id,3,'General');
export const combatRepairIds=[REPAIR_MASTER,REPAIR_LEGENDARY,IMPROVISED_REPAIR] as readonly string[];
const source={id:'actions:bT3skovyLUtP22ME',kind:'basic' as const,name:'Repair'};
const costFor=(id:string)=>id===REPAIR_MASTER||id===IMPROVISED_REPAIR?3:id===REPAIR_LEGENDARY?1:undefined;
export const combatRepairDefinitions:ActionDefinition[]=combatRepairIds.map(id=>({
 id,source:id===IMPROVISED_REPAIR?patchSource:source,automation:'automated',traits:{action:id===IMPROVISED_REPAIR?[]:[{id:'manipulate'}]},
 costs:[{id:id+':cost',resource:'actions',amount:costFor(id)!}],target:{min:1,max:1,kind:'creature'},
 effects:[...(id===IMPROVISED_REPAIR?[]:[manipulateSequenceEffect(id+':manipulate',['repair-item'])]),{id:id+':repair',type:REPAIR_ITEM,data:{}}]
}));
export function combatRepairRequest(id:string,actorId:string,targetId:string,cost:1|3,assured=false):ActionRequest{
 return {id,actorId,targetIds:[targetId],actionId:cost===1?REPAIR_LEGENDARY:REPAIR_MASTER,choices:{assured}};
}
export function improvisedRepairRequest(id:string,actorId:string,targetId:string):ActionRequest{
 return {id,actorId,targetIds:[targetId],actionId:IMPROVISED_REPAIR};
}
function patchPlan(state:readonly Combatant[],actorId:string,targetId:string|undefined,g:StrikeGeometry|undefined){
 const actor=state.find(a=>a.id===actorId),target=state.find(a=>a.id===targetId),shield=target?.shield;
 if(!g||!actor||!target||!shield||g.turnOwnerId!==actorId||actor.side!=='pc'||target.side!=='pc'||actor.defeated||target.defeated||actor.currentHp<=0||
 !ownsImprovisedRepair(actor)||!canPatchEquipment(shield)||combatActionRestrictions(actor,{id:IMPROVISED_REPAIR,traits:[]}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')||
 (actorId!==targetId&&(!withinCreatureReach(actor,target,5)||checkCreatureLine(actor,target,g.tileMap,5,true).blocked)))return;
 return {actor,target,shield,itemSource:shield.equipmentSourceId??shield.name};
}
/** Ordinary physical shield recovery: the item is not being wielded, the
 * crafter has a ready source-owned toolkit and both hands are available. */
function plan(state:readonly Combatant[],actorId:string,targetId:string|undefined,id:string,assured:boolean,g:StrikeGeometry|undefined){
 const actor=state.find(a=>a.id===actorId),target=state.find(a=>a.id===targetId),shield=target?.shield;
 if(!g||!actor||!target||!shield||g.turnOwnerId!==actorId||actor.side!=='pc'||target.side!=='pc'||
 actor.defeated||target.defeated||actor.currentHp<=0||!costFor(id)||quickRepairActionCost(actor)!==costFor(id)||
 actor.mountedOnId||actor.mountedRiderId||target.mountedOnId||target.mountedRiderId||
 combatActionRestrictions(actor,{id:'repair',traits:['manipulate']}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')||
 target.shieldHeld!==false||shield.currentHp<=0||shield.currentHp>=shield.maxHp||
 (actorId!==targetId&&(!withinCreatureReach(actor,target,5)||checkCreatureLine(actor,target,g.tileMap,5,true).blocked)))return;
 const kit=combatRepairToolkit(actor);if(!kit||actor.skills?.crafting===undefined)return;
 const item=resolveEquipmentReference(shield.equipmentSourceId,[shield.name],'shield');
 if(!item)return;
 const dc=getLevelDC(item.l??0),rank=actor.skillRanks?.crafting??0;
 const fixed=assured?resolveSkillAssurance(actor,'crafting',dc):undefined;
 if(assured&&!fixed)return;
 return {actor,target,shield,kit,dc,rank,fixed,effectClock:combatEffectClock(state,g),itemSource:shield.equipmentSourceId??shield.name,ancestryModifiers:[...handyPawsRepairModifiers(actor,item,shield.equipmentSourceId),...combatTinkeringRepairModifiers(actor,kit.sourceId)]};
}
export function combatRepairEligible(state:readonly Combatant[],actorId:string,targetId:string|undefined,id:string,assured:boolean,g:StrikeGeometry|undefined){
 return id===IMPROVISED_REPAIR?!assured&&!!patchPlan(state,actorId,targetId,g):!!plan(state,actorId,targetId,id,assured,g);
}
function fromInvocation(state:readonly Combatant[],i:EffectInvocation,g:StrikeGeometry|undefined){
 return i.action.context.targetIds.length===1&&i.targetId===undefined?plan(state,i.action.context.actorId,i.action.context.targetIds[0],i.action.definition.id,i.action.context.facts['repair.assured']===true,g):undefined;
}
function outcome(p:NonNullable<ReturnType<typeof plan>>,natural:number){
 const total=p.fixed?.total??natural+combatToolkitCheck(p.actor,'crafting',p.kit,[{source:'guidance',type:'status',value:skillGuidanceBonus(p.actor.conditions)},...p.ancestryModifiers],'repair',p.effectClock);
 const degree=repairFailureDegree(p.actor,p.fixed?.degree??evaluateCheckDegree(natural,total,p.dc));
 return {total,degree};
}
export function createCombatRepairHandler(g:GroundGeometry|undefined):EffectHandler<Combatant[]>{
 return {type:REPAIR_ITEM,validate(state,i){return (i.action.definition.id===IMPROVISED_REPAIR?i.action.context.targetIds.length===1&&i.targetId===undefined&&!!patchPlan(state,i.action.context.actorId,i.action.context.targetIds[0],g?.strike):fromInvocation(state,i,g?.strike))?[]:[{code:'repair-unavailable',ruleId:i.effect.id,message:'Ready repair tools, both hands, eligible Quick Repair rank and adjacent damaged stowed shield required'}];},
 begin(state,i,random){
  const ctx=i.action.context;
  if(i.action.definition.id===IMPROVISED_REPAIR){
   const p=ctx.targetIds.length===1&&patchPlan(state,ctx.actorId,ctx.targetIds[0],g?.strike);
   return p&&ctx.instance?{status:'continue',events:[],trace:[],changes:[{id:i.occurrenceId,type:REPAIR_ITEM,entityId:p.target.id,source:patchSource,data:{actorId:p.actor.id,actionId:ctx.actionId,itemSource:p.itemSource,previousHp:p.shield.currentHp}}]}:{status:'disrupted',changes:[],events:[],trace:[]};
  }
  const p=fromInvocation(state,i,g?.strike);
  if(!p||!ctx.instance)return {status:'disrupted',changes:[],events:[],trace:[]};
  const roll=dieRollerFromRandom(random),events:RuleEvent[]=[];
  const flat=actionDisruption(projectCombatConditions(p.actor),{id:'repair',traits:['manipulate']});
  if(flat){
   const check=resolveFlatCheck(flat.dc,roll);
   events.push({id:i.occurrenceId+':flat',type:'check.after',transactionId:ctx.instance.rootId,actorId:p.actor.id,actionId:ctx.actionId,targetIds:[p.target.id],instance:ctx.instance,data:{kind:'flat',natural:check.natural,dc:flat.dc,success:check.success}});
   if(!check.success)return {status:'disrupted',changes:[],events,trace:[]};
  }
  const natural=p.fixed?10:roll(20),{total,degree}=outcome(p,natural),damage=degree==='criticalFailure'?roll(6)+roll(6):0;
  events.push({id:i.occurrenceId+':check',type:'check.degree',transactionId:ctx.instance.rootId,actorId:p.actor.id,actionId:ctx.actionId,targetIds:[p.target.id],instance:ctx.instance,data:{kind:'repair',skill:'crafting',natural,total,dc:p.dc,degree,assured:!!p.fixed}});
  return {status:'continue',events,trace:[],changes:[{id:i.occurrenceId,type:REPAIR_ITEM,entityId:p.target.id,source,data:{actorId:p.actor.id,actionId:ctx.actionId,itemSource:p.itemSource,previousHp:p.shield.currentHp,assured:!!p.fixed,natural,degree,damage}}]};
 }};
}
export function applyCombatRepairChange(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined):Combatant[]{
 const {actorId,actionId,itemSource,previousHp,assured,natural,degree,damage}=change.data;
 if(actionId===IMPROVISED_REPAIR){
  const p=typeof actorId==='string'&&patchPlan(state,actorId,change.entityId,g);
  if(change.type!==REPAIR_ITEM||JSON.stringify(change.source)!==JSON.stringify(patchSource)||!p||p.itemSource!==itemSource||p.shield.currentHp!==previousHp)throw Error('Invalid equipment patch');
  return state.map(a=>a.id===p.target.id?{...a,shield:patchEquipment(p.shield),conditions:a.conditions.filter(c=>c.name!=='Shield Raised')}:a);
 }
 if(change.type!==REPAIR_ITEM||JSON.stringify(change.source)!==JSON.stringify(source)||typeof actorId!=='string'||typeof actionId!=='string'||typeof assured!=='boolean'||typeof natural!=='number'||!Number.isInteger(natural)||natural<1||natural>20||typeof damage!=='number'||!Number.isInteger(damage))throw Error('Invalid Repair mutation');
 const p=plan(state,actorId,change.entityId,actionId,assured,g);
 if(!p||p.itemSource!==itemSource||p.shield.currentHp!==previousHp||assured&&natural!==10||outcome(p,natural).degree!==degree||(degree==='criticalFailure'?(damage<2||damage>12):damage!==0))throw Error('Unbound Repair mutation');
 const hp=Math.max(0,Math.min(p.shield.maxHp,p.shield.currentHp+repairHpDelta(p.rank,degree as DegreeOfSuccess,p.shield.hardness,damage,p.actor)));
 return state.map(a=>{
  let next=a.id===p.actor.id&&!assured?{...a,conditions:consumeSkillGuidance(a.conditions)}:a;
  if(a.id===p.target.id)next={...next,shield:settleEquipmentHp(p.shield,hp),conditions:next.conditions.filter(c=>c.name!=='Shield Raised')};
  return next;
 });
}
