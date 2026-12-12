import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import {dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {combatActionRestrictions} from './combatConditionProjection';
import {persistentDamageType,removePersistentDamageType,strongestPersistentConditions} from './persistentDamage';
import type {StrikeGeometry} from './atomicStrike';

export const ADMINISTER_AMBIENT='actions:PWNi3h0F9EsttE2p';
const source={id:ADMINISTER_AMBIENT,name:'Administer Ambient Magic',kind:'feat'} as const;
export const RECOVERY_CHECK='persistent.immediate-recovery';
export const USE_INTERVAL='resource.use-interval';
export const administerDefinition:ActionDefinition={
 id:source.id,source,automation:'automated',traits:{action:[{id:'healing'}]},
 costs:[{id:source.id+':cost',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},
 effects:[
  {id:source.id+':use',type:USE_INTERVAL,data:{seconds:3600}},
  {id:source.id+':heal',type:'primitive.native-healing',data:{recipient:'origin',formula:'2d4',magical:true}},
  {id:source.id+':recover',type:RECOVERY_CHECK,data:{damageType:'bleed',dc:10}},
 ],
};
export const administerRequest=(id:string,actorId:string):ActionRequest=>({id,actorId,actionId:source.id,targetIds:[]});
export function ownsRecovery(actor:Combatant){
 return actor.level<=20&&!!ownedArchetypeGrant(actor,'soothingPulse');
}
export function recoveryFormula(actor:Combatant){
 if(!ownsRecovery(actor))throw Error('Missing healing source');
 return 2*Math.floor(actor.level/4)+'d4';
}
type Lookup=(id:string)=>ActionDefinition|undefined;
type Clock=Pick<StrikeGeometry,'turnOwnerId'|'nowSeconds'>;
function available(actor:Combatant,clock:Clock|undefined,id:string){
 const now=clock?.nowSeconds,ready=actor.daily?.actionReadyAt?.[id]??0;
 return clock?.turnOwnerId===actor.id&&typeof now==='number'&&Number.isSafeInteger(now)&&now>=0&&Number.isSafeInteger(ready)&&ready>=0&&now>=ready&&
   actor.currentHp>0&&!actor.defeated&&!actor.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name))&&
   !combatActionRestrictions(actor,{id,traits:['healing']}).length;
}
/** Time and recovery policies come only from registered descriptors. Record
 * the cooldown even if healing restores zero or no bleed is present. */
export function recoveryHandler(type:typeof USE_INTERVAL|typeof RECOVERY_CHECK,clock?:Clock):EffectHandler<Combatant[]>{
 return {type,validate(state,i){
   const a=state.find(c=>c.id===i.action.context.actorId);
   return a&&i.action.definition.id===source.id&&ownsRecovery(a)&&(type!==USE_INTERVAL||available(a,clock,source.id))?[]:
    [{code:'recovery-unavailable',message:'Requires an eligible owner and available recovery use',ruleId:i.effect.id}];
 },begin(state,i,random){
   const ctx=i.action.context,a=state.find(c=>c.id===ctx.actorId)!;
   const {damageType,dc}=i.effect.data;
   let natural:number|null=null;
   if(type===RECOVERY_CHECK){
     if(!strongestPersistentConditions(a.conditions).some(c=>persistentDamageType(c)===damageType))
       return {status:'continue',trace:[],events:[],changes:[]};
     natural=resolveFlatCheck(Number(dc),dieRollerFromRandom(random)).natural;
   }
   return {status:'continue',trace:[],events:[],changes:[{id:i.occurrenceId,type,entityId:a.id,source:ctx.source,
    data:{actionId:ctx.actionId,effectId:i.effect.id,natural,now:clock!.nowSeconds!}}]};
 }};
}
export function applyRecoveryChange(state:readonly Combatant[],change:StateChange,lookup:Lookup,clock?:Clock){
 const d=change.data,a=state.find(c=>c.id===change.entityId);
 const definition=lookup(String(d.actionId)),effect=definition?.effects.find(e=>e.id===d.effectId&&e.type===change.type);
 if(!a||!effect||definition?.id!==source.id||change.source.id!==source.id||!ownsRecovery(a)||clock?.turnOwnerId!==a.id||d.now!==clock.nowSeconds)
   throw Error('Unbound recovery effect');
 const {seconds,damageType,dc}=effect.data;
 if(change.type===USE_INTERVAL){
   if(!available(a,clock,definition.id)||typeof seconds!=='number'||!Number.isSafeInteger(seconds)||seconds<=0||d.natural!==null)throw Error('Invalid recovery interval');
   const actionReadyAt={...a.daily?.actionReadyAt,[definition.id]:clock.nowSeconds!+seconds};
   return state.map(c=>c===a?{...c,daily:{...c.daily,actionReadyAt}}:c);
 }
 const die=d.natural;
 if(typeof damageType!=='string'||typeof dc!=='number'||typeof die!=='number'||!strongestPersistentConditions(a.conditions).some(c=>persistentDamageType(c)===damageType))
   throw Error('Invalid persistent recovery check');
 const rolled=resolveFlatCheck(dc,()=>die);
 return state.map(c=>c===a&&rolled.success?{...c,conditions:removePersistentDamageType(c.conditions,damageType)}:c);
}
