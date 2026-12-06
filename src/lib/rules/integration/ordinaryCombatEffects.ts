import type {Combatant} from '../../../types/pf2e';
import {EffectRegistry} from '../core/effectRegistry';
import {duelingParryWeapon} from '../../playerRules';
import {source,parrySource,twinParrySource,standSource} from './basicCombatRegistry';
import {actorFor,shieldIssues,standIssues,parryIssues,twinParryIssues} from './basicCombatState';

export const ordinaryCombatEffects = new EffectRegistry<Combatant[]>();
ordinaryCombatEffects.register({type:'parry.activate',validate:(state,invocation)=>parryIssues(state,invocation.action.context.actorId),
 begin:(state,invocation)=>{
   const actorId=invocation.action.context.actorId,actor=actorFor(state,actorId);
   if(!actor||parryIssues(state,actorId).length)throw Error('Parry no longer available');
   return {status:'continue',changes:[{id:invocation.occurrenceId,entityId:actorId,type:'parry.activate',source:parrySource,data:{weaponId:duelingParryWeapon(actor)!.id}}],events:[],trace:[]};
 }});
ordinaryCombatEffects.register({type:'parry.twin',validate:(state,invocation)=>twinParryIssues(state,invocation.action.context.actorId),
 begin:(state,invocation)=>{
   const actorId=invocation.action.context.actorId;
   if(twinParryIssues(state,actorId).length)throw Error('Twin Parry no longer available');
   return {status:'continue',changes:[{id:invocation.occurrenceId,entityId:actorId,type:'parry.twin',source:twinParrySource,data:{}}],events:[],trace:[]};
 }});

ordinaryCombatEffects.register({
  type: 'shield.raise',
  validate: (state, invocation) => shieldIssues(state, invocation.action.context.actorId),
  begin: (state, invocation) => {
    const actorId = invocation.action.context.actorId;
    if (shieldIssues(state, actorId).length) throw Error('Shield no longer available');
    return { status: 'continue',
      changes: [{ id: invocation.occurrenceId, entityId: actorId, type: 'shield.raise', source, data: {} }],
      events: [], trace: [{ phase: 'effect', ruleId: invocation.effect.id, outcome: 'applied', detail: 'Shield raised until next turn start', source }] };
  },
});
ordinaryCombatEffects.register({
  type:'condition.stand',
  validate:(state,invocation)=>standIssues(state,invocation.action.context.actorId),
  begin:(state,invocation)=>{
    const {context}=invocation.action;
    if(standIssues(state,context.actorId).length)throw Error('Stand no longer legal');
    return {status:'continue',
      changes:[{id:invocation.occurrenceId,entityId:context.actorId,type:'condition.stand',source:standSource,data:{}}],
      events:[],trace:[{phase:'effect',ruleId:invocation.effect.id,outcome:'applied',detail:'Removed Prone',source:standSource}]};
  },
});
