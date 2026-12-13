import type {Combatant} from '../../../types/pf2e';
import type {RandomSource,RuleEvent,StateChange} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {resolveRolledEffectSave} from '../combat/statistics';
import {dieRollerFromRandom} from '../resolution/checks';
import {applyCombatDamage} from './combatDamage';

export const BUCK='mount.buck';
const dcs:Record<string,number>={'pathfinder-monster-core:F3ungAqpGjFotwUK':15,'pathfinder-monster-core:CLf9k9A9ApTAkZeL':16,
 'pathfinder-monster-core:BMpBXSq8T20WdUDl':16,'pathfinder-monster-core:ExVmw8bSvUd2wYkI':17};
function dcFor(m:Combatant,r:Combatant){
 if(!m.purchasedMount||m.sourceCharacterId||m.masterCombatantId!==r.id||r.mountedOnId!==m.id||m.mountedRiderId!==r.id||
  !combatReactionEligible(m)||!m.conditions.some(k=>k.name==='Frightened'&&(k.value??1)>0))return;
 return dcs[m.purchasedMount.source];
}
function resolve(state:readonly Combatant[],mountId:string,riderId:string,roll:(sides:number)=>number){
 const m=state.find(c=>c.id===mountId)!,r=state.find(c=>c.id===riderId)!;
 const dc=m&&r&&dcFor(m,r);
 if(!dc)throw Error('Buck unavailable');
 const natural=roll(20),save=resolveRolledEffectSave(r,'reflex',natural,dc,[]);
 const thrown=save.degree==='failure'||save.degree==='criticalFailure';
 let next=state.map(c=>c===m?spendCombatReaction(c):c===r&&thrown?{...c,conditions:[...c.conditions,{name:'Prone' as const}]}:c);
 const hit=save.degree==='criticalFailure'?applyCombatDamage(next,{targetId:r.id,rawDamage:roll(6),damageType:'bludgeoning',isCrit:false},r.id,roll):undefined;
 return {next:hit?.state??next,natural,degree:save.degree,dc,total:save.rollTotal,hit};
}
export function buck(state:readonly Combatant[],i:EffectInvocation,random:RandomSource){
 const {actorId,targetIds,instance}=i.action.context;
 const r=state.find(c=>c.id===actorId),m=state.find(c=>c.id===targetIds[0]);
 const changes:StateChange[]=[],events:RuleEvent[]=[];
 if(!m||!r||!instance||!dcFor(m,r))return {changes,events};
 const dice:number[]=[],roll=dieRollerFromRandom(random);
 const {natural,degree,dc,total,hit}=resolve(state,m.id,r.id,sides=>{const n=roll(sides);dice.push(n);return n;});
 const id=i.occurrenceId+':buck',base={transactionId:instance.rootId,instance,actorId:m.id,targetIds:[r.id],actionId:BUCK};
 changes.push({id,type:BUCK,entityId:m.id,source:{id:BUCK,kind:'creature',name:'Buck'},data:{dice,rider:r.id}});
 events.push({...base,id:id+':save',type:'check.degree',data:{label:'Buck',natural,degree,dc,total,saveType:'reflex'}});
 if(hit)events.push({...base,id:id+':damage',type:'damage.after',data:{label:'Buck',amount:hit.damage,hpLost:hit.hpDamage,damageType:'bludgeoning'}});
 return {changes,events};
}
export function applyBuck(state:readonly Combatant[],change:StateChange){
 const {dice,rider}=change.data;
 if(!Array.isArray(dice)||typeof rider!=='string'||change.source.id!==BUCK)throw Error('Invalid Buck');
 let index=0;
 const {next}=resolve(state,change.entityId,rider,sides=>{
  const n=dice[index++];
  if(typeof n!=='number'||!Number.isInteger(n)||n<1||n>sides)throw Error('Invalid Buck die');
  return n;
 });
 if(index!==dice.length)throw Error('Unused Buck die');
 return next;
}
