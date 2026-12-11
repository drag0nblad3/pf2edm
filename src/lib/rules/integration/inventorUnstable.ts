import type {Combatant,CharacterSheet,DailyResources} from '../../../types/pf2e';
import type {EffectHandler} from '../core/effectRegistry';
import type {StateChange,RuleEvent} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {wieldedInnovation,projectWeaponInnovation,EXPLODE} from './inventorInnovation';
import {checkedDie,dieRollerFromRandom,evaluateCheckDegree} from '../resolution/checks';
import {applyCombatDamage} from './combatDamage';

export const UNSTABLE_EFFECT='innovation.unstable-check';
export const unstableReady=(a:Combatant)=>!!wieldedInnovation(a)&&!a.daily?.unstableInnovationItemId;
export function unstableDC(a:Combatant){return (a.skillRanks?.crafting??0)>=8?13:15;}
export function retuneInnovation(pc:CharacterSheet,daily:DailyResources|undefined):DailyResources|undefined{
 const innovation=projectWeaponInnovation(pc);
 if(!innovation||daily?.unstableInnovationItemId!==innovation.itemId)return daily;
 const {unstableInnovationItemId:_spent,...rest}=daily;return rest;
}
/** Post-effect flat check. It does not cancel the already settled activity.
 * The ordinary innovation remains usable; only unstable functions lock. */
export function applyUnstableChange(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined){
 const a=state.find(x=>x.id===change.entityId),d=change.data;
 if(!g||!a||change.type!==UNSTABLE_EFFECT||change.source.id!==EXPLODE||!unstableReady(a)||a.id!==g.turnOwnerId||
 d.itemId!==a.weaponInnovation!.itemId||!Array.isArray(d.dice)||typeof d.dice[0]!=='number')throw Error('Invalid unstable settlement');
 const tape=[...d.dice] as number[],roll=(sides:number)=>checkedDie(()=>tape.shift()!,sides),nat=roll(20),degree=evaluateCheckDegree(nat,nat,unstableDC(a));
 let working=[...state];
 if(degree==='failure'||degree==='criticalFailure')working=working.map(c=>c.id===a.id?{...c,daily:{...c.daily,unstableInnovationItemId:a.weaponInnovation!.itemId}}:c);
 if(degree==='criticalFailure'&&Math.floor(a.level/2)>0)working=applyCombatDamage(working,{targetId:a.id,rawDamage:Math.floor(a.level/2),damageType:'fire'},g.turnOwnerId,roll).state;
 if(tape.length)throw Error('Unexpected unstable dice');
 return working;
}
export function createUnstableHandler(g:StrikeGeometry|undefined):EffectHandler<Combatant[]>{
 return {type:UNSTABLE_EFFECT,validate(state,i){
  const a=state.find(c=>c.id===i.action.context.actorId);
  return g&&a&&i.action.definition.id===EXPLODE&&a.id===g.turnOwnerId&&unstableReady(a)?[]:[{code:'unstable-unavailable',ruleId:i.effect.id,message:'Requires a functioning wielded innovation'}];
 },begin(state,i,rng){
  const a=state.find(c=>c.id===i.action.context.actorId)!;
  if(!g||!unstableReady(a))throw Error('Unstable innovation unavailable');
  const die=dieRollerFromRandom(rng),dice:number[]=[],roll=(sides:number)=>{const n=checkedDie(die,sides);dice.push(n);return n;};
  const natural=roll(20),dc=unstableDC(a),degree=evaluateCheckDegree(natural,natural,dc);
  if(degree==='criticalFailure'&&Math.floor(a.level/2)>0)applyCombatDamage([...state],{targetId:a.id,rawDamage:Math.floor(a.level/2),damageType:'fire'},g.turnOwnerId,roll);
  const instance=i.action.context.instance!;
  const event:RuleEvent={id:i.occurrenceId+':check',transactionId:instance.rootId,type:'check.after',actorId:a.id,actionId:instance.actionId,instance,targetIds:[],data:{kind:'flat',natural,total:natural,dc,degree}};
  return {status:'continue',trace:[],events:[event],changes:[{id:i.occurrenceId,type:UNSTABLE_EFFECT,source:i.action.definition.source,entityId:a.id,data:{itemId:a.weaponInnovation!.itemId,dice}}]};
 }};
}
