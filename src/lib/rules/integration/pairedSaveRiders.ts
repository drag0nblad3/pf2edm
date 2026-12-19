import type {Combatant,ConditionInstance,ConditionName} from '../../../types/pf2e';
import type {ActionInstance,RandomSource,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {resolveRolledEffectSave} from '../combat/statistics';
import {dieRollerFromRandom} from '../resolution/checks';
import {explicitConditionImmunity} from './creatureImmunity';

/** Riders that follow a two-Strike activity when both Strikes damaged the
 * same target: the target saves against the actor's class DC, and a failure
 * applies a condition. Add a row per feat; the activity runner calls
 * pairedSaveRider once after its last Strike settles. */
export interface PairedSaveRiderProfile {
 activity:string;
 source:RuleSource;
 owns:(actor:Combatant)=>boolean;
 save:'fortitude'|'reflex'|'will';
 /** Condition on failure (critical failure too). */
 condition:{name:ConditionName;value?:number;untilEndOfActorsNextTurn?:true};
}
export const PAIRED_SAVE_RIDERS:readonly PairedSaveRiderProfile[]=[
 // Twin Distraction (PC1 rogue L4): after a Twin Feint whose two Strikes both
 // dealt damage, Will save against class DC or stupefied 1 until the end of
 // the rogue's next turn.
 {activity:'twin-feint',source:{id:'feats:eXuCYDzj0UJOxNu9',kind:'feat',name:'Twin Distraction'},owns:a=>acquiredClassFeat(a,'rogue','twin distraction',4),
  save:'will',condition:{name:'Stupefied',value:1,untilEndOfActorsNextTurn:true}},
];
export function pairedSaveRiderFor(activity:string,actor:Combatant|undefined){
 return actor?PAIRED_SAVE_RIDERS.find(r=>r.activity===activity&&r.owns(actor)&&Number.isSafeInteger(actor.classDC)&&actor.classDC!>0):undefined;
}
/** Whether a settled Strike result dealt damage to the target, by child instance. */
export function strikeDealtDamage(events:readonly RuleEvent[],childId:string,targetId:string):boolean{
 return events.some(e=>e.type==='damage.after'&&e.instance?.id===childId&&e.targetIds[0]===targetId&&Number(e.data.amount)>0);
}
export function pairedSaveRider(state:readonly Combatant[],parent:ActionInstance,activity:string,targetId:string,damagedStrikes:number,random:RandomSource):{changes:StateChange[];events:RuleEvent[]}{
 const a=state.find(c=>c.id===parent.actorId),t=state.find(c=>c.id===targetId),row=pairedSaveRiderFor(activity,a);
 const changes:StateChange[]=[],events:RuleEvent[]=[];
 if(!row||!a||!t||t.defeated||t.currentHp<=0||damagedStrikes<2||explicitConditionImmunity(t,{name:row.condition.name}))return {changes,events};
 const natural=dieRollerFromRandom(random)(20);
 const save=resolveRolledEffectSave(t,row.save,natural,a.classDC!,[],[],a.traits);
 const id=parent.id+':'+row.source.id+':rider';
 events.push({id:id+':save',type:'check.degree',transactionId:parent.rootId,actorId:t.id,actionId:row.source.id,targetIds:[t.id],instance:parent,data:{natural,total:save.rollTotal,dc:a.classDC!,degree:save.degree,saveType:row.save,label:row.source.name}});
 if(save.degree==='failure'||save.degree==='criticalFailure'){
  const condition:ConditionInstance={name:row.condition.name,...(row.condition.value!==undefined?{value:row.condition.value}:{}),sourceId:a.id,...(row.condition.untilEndOfActorsNextTurn?{durationRounds:2,expiresOnId:a.id,expiresAt:'end' as const}:{})};
  changes.push({id:id+':condition',type:'strike.condition',entityId:t.id,source:row.source,data:{condition:JSON.parse(JSON.stringify(condition))}});
  events.push({id:id+':applied',type:'condition.apply',transactionId:parent.rootId,actorId:a.id,actionId:row.source.id,targetIds:[t.id],instance:parent,data:{condition:condition.name,...(condition.value!==undefined?{value:condition.value}:{})}});
 }
 return {changes,events};
}
