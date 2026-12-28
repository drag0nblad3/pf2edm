import type {Combatant} from '../../../types/pf2e';
import type {EffectHandler} from '../core/effectRegistry';
import type {StateChange,RuleEvent} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {innovationCoreType,activeInnovationItemId,activeConstructInnovation,EXPLODE,UNSTABLE_EFFECT,UNSTABLE_FEATS} from './inventorInnovation';
import {checkedDie,dieRollerFromRandom,evaluateCheckDegree} from '../resolution/checks';
import {applyCombatDamage} from './combatDamage';

export {UNSTABLE_EFFECT} from './inventorInnovation';
export const unstableReady=(a:Combatant)=>!!activeInnovationItemId(a)&&!a.daily?.unstableInnovationItemId;
/** The actor pays the action; the Inventor owns the innovation ledger and
 * the class statistic. Construct damage is settled on the acting minion. */
export function unstableBinding(state:readonly Combatant[],actor:Combatant,turnOwnerId:string|undefined,settlingPaidAction=false){
 const owner=state.find(c=>c.id===turnOwnerId);
 if(!owner||owner.daily?.unstableInnovationItemId)return;
 if(actor.id===owner.id){
  const itemId=activeInnovationItemId(actor);
  return itemId?{owner,itemId}:undefined;
 }
 const binding=activeConstructInnovation(state,owner,settlingPaidAction);
 return binding?.construct.id===actor.id&&actor.commandedThisTurn===true?{owner,itemId:binding.itemId}:undefined;
}
export function unstableDC(a:Combatant){return (a.skillRanks?.crafting??0)>=8?13:15;}
export {retuneInnovation} from './inventorInnovation';
const unstableBacklash=(owner:Combatant,sourceId:string)=>sourceId==='feats:cgHpgpUeZdMXyCY4'?{amount:owner.level,type:'sonic'}:{amount:Math.floor(owner.level/2),type:innovationCoreType(owner)};
/** Post-effect flat check. It does not cancel the already settled activity.
 * The ordinary innovation remains usable; only unstable functions lock. */
export function applyUnstableChange(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined){
 const a=state.find(x=>x.id===change.entityId),d=change.data;
 const binding=a&&g&&unstableBinding(state,a,g.turnOwnerId,true);
 if(!g||!a||!binding||change.type!==UNSTABLE_EFFECT||change.source.id!==EXPLODE&&!UNSTABLE_FEATS.has(change.source.id)||
 d.itemId!==binding.itemId||!Array.isArray(d.dice)||typeof d.dice[0]!=='number')throw Error('Invalid unstable settlement');
 const tape=[...d.dice] as number[],roll=(sides:number)=>checkedDie(()=>tape.shift()!,sides),nat=roll(20),degree=evaluateCheckDegree(nat,nat,unstableDC(binding.owner));
 let working=[...state];
 if(degree==='failure'||degree==='criticalFailure')working=working.map(c=>c.id===binding.owner.id?{...c,daily:{...c.daily,unstableInnovationItemId:binding.itemId}}:c);
 const backlash=unstableBacklash(binding.owner,change.source.id);
 if(degree==='criticalFailure'&&backlash.amount>0)working=applyCombatDamage(working,{targetId:a.id,rawDamage:backlash.amount,damageType:backlash.type},g.turnOwnerId,roll).state;
 if(tape.length)throw Error('Unexpected unstable dice');
 return working;
}
export function createUnstableHandler(g:StrikeGeometry|undefined):EffectHandler<Combatant[]>{
 return {type:UNSTABLE_EFFECT,validate(state,i){
  const a=state.find(c=>c.id===i.action.context.actorId);
  return g&&a&&(i.action.definition.id===EXPLODE||UNSTABLE_FEATS.has(i.action.definition.source.id))&&unstableBinding(state,a,g.turnOwnerId)?[]:[{code:'unstable-unavailable',ruleId:i.effect.id,message:'Requires a functioning owned innovation'}];
 },begin(state,i,rng){
  const a=state.find(c=>c.id===i.action.context.actorId)!;
  const binding=g&&unstableBinding(state,a,g.turnOwnerId,true);
  if(!g||!binding)throw Error('Unstable innovation unavailable');
  const die=dieRollerFromRandom(rng),dice:number[]=[],roll=(sides:number)=>{const n=checkedDie(die,sides);dice.push(n);return n;};
  const natural=roll(20),dc=unstableDC(binding.owner),degree=evaluateCheckDegree(natural,natural,dc);
  const backlash=unstableBacklash(binding.owner,i.action.definition.source.id);
  if(degree==='criticalFailure'&&backlash.amount>0)applyCombatDamage([...state],{targetId:a.id,rawDamage:backlash.amount,damageType:backlash.type},g.turnOwnerId,roll);
  const instance=i.action.context.instance!;
  const event:RuleEvent={id:i.occurrenceId+':check',transactionId:instance.rootId,type:'check.after',actorId:a.id,actionId:instance.actionId,instance,targetIds:[],data:{kind:'flat',natural,total:natural,dc,degree}};
  return {status:'continue',trace:[],events:[event],changes:[{id:i.occurrenceId,type:UNSTABLE_EFFECT,source:i.action.definition.source,entityId:a.id,data:{itemId:binding.itemId,dice}}]};
 }};
}
