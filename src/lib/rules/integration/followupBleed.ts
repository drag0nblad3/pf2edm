import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RuleEvent,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import {compiledFollowupBleeds,type FollowupBleed} from '../imports/compiledCreatureStrikes';
import {publishedRoot} from '../imports/creatureRevision';
import {cannotAct} from '../combat/conditionState';
import {withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {settleCombatConditionGrants} from './combatConditionGrants';

/** One-action bleed followup after a successful named Strike (Blood Draw). */
export const FOLLOWUP_BLEED='activity:followup-bleed';
export const FOLLOWUP_BLEED_CHANGE='strike.followup-bleed';
const source={id:FOLLOWUP_BLEED,kind:'creature' as const,name:'Followup Bleed'};
export const followupBleedDefinition:ActionDefinition={
 id:FOLLOWUP_BLEED,source,automation:'automated',traits:{action:[]},
 costs:[{id:FOLLOWUP_BLEED+':cost',resource:'actions',amount:1}],
 target:{min:1,max:1,kind:'hostile-creature'},
 effects:[{id:FOLLOWUP_BLEED+':resolve',type:FOLLOWUP_BLEED_CHANGE,data:{}}],
};
export const followupBleedRequest=(id:string,actorId:string,targetId:string):ActionRequest=>({id,actorId,actionId:FOLLOWUP_BLEED,targetIds:[targetId]});

function owned(actor:Combatant|undefined):FollowupBleed|undefined{
 const rule=actor?.side==='enemy'?compiledFollowupBleeds.get(publishedRoot(actor)??''):undefined;
 return rule&&actor!.abilities?.filter(a=>a.name===rule.name&&a.actions===1).length===1?rule:undefined;
}
function weaponMatches(actor:Combatant,weaponName:string,weaponId:string):boolean{
 const w=actor.weapons.find(x=>x.id===weaponId);
 return !!w&&w.name.toLowerCase().replace(/s$/,'')===weaponName.toLowerCase().replace(/s$/,'');
}
export function followupBleedIssue(state:readonly Combatant[],actorId:string,targetId:string,lastHit?:{actorId:string;targetId:string;weaponId:string}):string|undefined{
 const actor=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId),rule=owned(actor);
 if(!actor||!rule)return 'Creature does not own a followup bleed ability';
 if(actor.defeated||actor.currentHp<=0||cannotAct(actor)||actor.actionsRemaining<1)return 'Actor cannot take this action';
 if(!target||target.defeated||target.currentHp<=0||target.side===actor.side)return 'Invalid followup bleed target';
 if(!lastHit||lastHit.actorId!==actor.id||lastHit.targetId!==target.id||!weaponMatches(actor,rule.weapon,lastHit.weaponId))return 'Last action was not a successful '+rule.weapon+' Strike against this target';
 const weapon=actor.weapons.find(w=>w.id===lastHit.weaponId);
 const reach=weapon?meleeReachFt(actor,weapon):5;
 if(!withinCreatureReach(actor,target,reach))return 'Target is out of reach';
}
export function followupBleedFormula(rule:FollowupBleed,target:Combatant):string{
 return rule.trait&&rule.traitFormula&&target.traits?.some(t=>t.toLowerCase()===rule.trait!.toLowerCase())?rule.traitFormula:rule.formula;
}
export function applyFollowupBleed(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),target=state.find(c=>c.id===String(change.data.targetId??'')),rule=owned(actor);
 const formula=String(change.data.formula??'');
 if(change.type!==FOLLOWUP_BLEED_CHANGE||!actor||!target||!rule||change.source.id!==rule.sourceId||formula!==followupBleedFormula(rule,target))throw Error('Invalid followup bleed receipt');
 return settleCombatConditionGrants(state,target.id,[{name:'Persistent Damage',damageFormula:formula,damageType:'bleed',sourceId:rule.sourceId}]);
}
export function createFollowupBleedHandler(lastHit:()=>({actorId:string;targetId:string;weaponId:string}|undefined)):EffectHandler<Combatant[]>{
 return {
  type:FOLLOWUP_BLEED_CHANGE,
  validate:(state,i)=>{
   const message=followupBleedIssue(state,i.action.context.actorId,i.action.context.targetIds[0]??'',lastHit());
   return message?[{code:'followup-bleed-unavailable',ruleId:FOLLOWUP_BLEED,message,source}]:[];
  },
  begin:(state,i)=>{
   const actor=state.find(c=>c.id===i.action.context.actorId)!,target=state.find(c=>c.id===i.action.context.targetIds[0])!,rule=owned(actor)!;
   const formula=followupBleedFormula(rule,target);
   const change:StateChange={id:i.action.context.instance!.id+':bleed',type:FOLLOWUP_BLEED_CHANGE,entityId:actor.id,source:{id:rule.sourceId,kind:'creature',name:rule.name},data:{targetId:target.id,formula}};
   const event:RuleEvent={id:change.id+':apply',type:'condition.apply',transactionId:i.action.context.instance!.rootId,actorId:actor.id,actionId:FOLLOWUP_BLEED,targetIds:[target.id],data:{condition:'Persistent Damage',damageFormula:formula,damageType:'bleed'}};
   return {status:'continue',changes:[change],events:[event],trace:[]};
  },
 };
}
