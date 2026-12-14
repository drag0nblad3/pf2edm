import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActionInstance,RandomSource,RuleEvent,StateChange} from '../core/contracts';
import {ownsMonkFeat} from '../combat/monkFeatRules';
import {resolveRolledEffectSave} from '../combat/statistics';
import {applyIncapacitation,dieRollerFromRandom} from '../resolution/checks';
import {explicitConditionImmunity,explicitEffectTraitImmunities} from './creatureImmunity';

export const STUNNING_BLOWS='feats:8bMmGBO6gsMfWZk3';
const source={id:STUNNING_BLOWS,kind:'feat',name:'Stunning Blows'} as const;
const traits=['incapacitation'] as const;
export function stunningBlowsAvailable(a:Combatant):boolean{
 return ownsMonkFeat(a,'stunningBlows')&&Number.isSafeInteger(a.classDC)&&a.classDC!>0;
}
/** The feat only modifies a rolled Fortitude save, and uses creature level,
 * rather than spell rank, for its incapacitation threshold. */
export function stunningBlowsSave(a:Combatant,t:Combatant,natural:number){
 if(!stunningBlowsAvailable(a))throw Error('Stunning Blows requires an acquired feat and class DC');
 const save=resolveRolledEffectSave(t,'fortitude',natural,a.classDC!,traits,[],a.traits);
 const degree=applyIncapacitation({source:{kind:'non-spell',generatingLevel:a.level},targetLevel:t.level,checkRole:'target-resisting',traits},save.degree).degree;
 return {natural,total:save.rollTotal,dc:a.classDC!,degree,value:degree==='criticalFailure'?3:degree==='failure'?1:0};
}
/** Called once after the parent Flurry's actual damage settles. The caller
 * supplies the completed two-child activity and the parent damage event. */
export function stunningBlowsRider(state:readonly Combatant[],parent:ActionInstance,targetId:string,damageEvents:readonly RuleEvent[],random:RandomSource){
 const a=state.find(c=>c.id===parent.actorId),t=state.find(c=>c.id===targetId);
 const dealt=damageEvents.some(e=>e.id===parent.id+':damage.after'&&e.type==='damage.after'&&e.instance?.id===parent.id&&e.targetIds.length===1&&e.targetIds[0]===targetId&&typeof e.data.amount==='number'&&e.data.amount>0);
 const changes:StateChange[]=[],events:RuleEvent[]=[];
 if(parent.actionId!=='activity:flurry-of-blows'||parent.mode!=='ordinary'||!dealt||!a||!t||t.defeated||!stunningBlowsAvailable(a)||
  explicitConditionImmunity(t,{name:'Stunned'})||explicitEffectTraitImmunities(t,traits).length)return {changes,events};
 const save=stunningBlowsSave(a,t,dieRollerFromRandom(random)(20));
 const id=parent.id+':stunning-blows';
 events.push({id:id+':save',type:'check.degree',transactionId:parent.rootId,actorId:t.id,actionId:STUNNING_BLOWS,targetIds:[t.id],instance:parent,data:{natural:save.natural,total:save.total,dc:save.dc,degree:save.degree,saveType:'fortitude',label:source.name}});
 if(save.value){
  const condition:ConditionInstance={name:'Stunned',value:save.value};
  changes.push({id:id+':condition',type:'strike.condition',entityId:t.id,source,data:{condition:{name:condition.name,value:save.value}}});
  events.push({id:id+':applied',type:'condition.apply',transactionId:parent.rootId,actorId:a.id,actionId:STUNNING_BLOWS,targetIds:[t.id],instance:parent,data:{condition:condition.name,value:save.value}});
 }
 return {changes,events};
}
