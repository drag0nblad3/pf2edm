import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleEvent,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {equalJson,isJson,isNonemptyString,isRecord} from '../core/predicates';
import {checkedDie,dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {scaleDamageRoll} from '../resolution/damage';
import {resolveRolledEffectSave} from '../combat/statistics';
import {grantTemporaryImmunityFromTemplate,hasTemporaryImmunity} from '../effects/temporaryImmunity';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {rollReviewedFormula} from './reviewedPrimitiveValues';
import {settleSaveOutcome} from './saveOutcomeSettlement';
import {FORBIDDEN_ACTIONS,FORBIDDEN_NAMES,FORBIDDEN_THOUGHT,FORBIDDEN_THOUGHT_AMP,SURMOUNT,castWounds,forbiddenThoughts} from '../spellcasting/forbiddenThought';

export const FORBIDDEN_LOCK_CHANGE='primitive.native-forbidden-thought',SURMOUNT_CHANGE='condition.surmount-forbidden-thought';
const TRAITS=['cantrip','concentrate','manipulate','mental','psychic'];
const immunity={sourceId:FORBIDDEN_THOUGHT,scope:'all-casters'} as const;
type Geometry=Pick<StrikeGeometry,'encounter'|'tileMap'|'turnOwnerId'|'nowSeconds'|'regeneration'>;
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const json=(v:unknown):Json=>{const copy:unknown=JSON.parse(JSON.stringify(v));if(!isJson(copy))throw Error('Invalid forbidden thought evidence');return copy;};
export const immuneToForbiddenThought=(target:Combatant,casterId:string,encounterId:string):boolean=>hasTemporaryImmunity(target.sourceScopedEffects??[],immunity,target.id,casterId,{encounterId});
function policy(d:unknown){
 if(!exact(d,['recipient','action','dice'])||d.recipient!=='recipient'||typeof d.dice!=='number'||!Number.isSafeInteger(d.dice)||d.dice<1||d.dice>20)return;
 const action=FORBIDDEN_ACTIONS.find(a=>a===d.action);
 return action&&{action,dice:d.dice};
}
/** The cast: a lock on one action until the end of the creature's next turn, then a minute's immunity. */
export function nativePrimitiveForbiddenThought(lookup:(id:string)=>ActionDefinition|undefined,eligible:(state:readonly Combatant[],originId:string,targetId:string)=>boolean,spellDC:()=>number|undefined,clock:{encounterId:string;turnOwnerId:string}):{contract:PrimitiveNativeContract<Combatant[],object>;mutate:MutationPort<Combatant[]>}{
 function place(state:readonly Combatant[],action:ActionDefinition,originId:string,targetId:string,applicationId:string,p:NonNullable<ReturnType<typeof policy>>){
  const target=state.find(a=>a.id===targetId),dc=spellDC();
  if(!target||!Number.isSafeInteger(dc)||action.source.id!==FORBIDDEN_THOUGHT&&action.source.id!==FORBIDDEN_THOUGHT_AMP||!eligible(state,originId,targetId))throw Error('Ineligible forbidden thought target');
  const lock:ConditionInstance={name:FORBIDDEN_NAMES[action.source.id===FORBIDDEN_THOUGHT_AMP?1:0],note:p.action,value:p.dice,spellDC:dc,sourceId:originId,applicationId,durationRounds:1,expiresOnId:targetId,expiresAt:'end'};
  const sourceScopedEffects=grantTemporaryImmunityFromTemplate(target.sourceScopedEffects??[],immunity,{kind:'actor-boundary',subject:'origin',boundary:'start',occurrences:10},{originId,recipientId:targetId,clock:{kind:'combat',...clock,phase:'during-turn',turnCapOnly:true}});
  return state.map(a=>a.id===targetId?{...a,sourceScopedEffects,conditions:[...a.conditions,lock]}:a);
 }
 return {contract:{maxPlanOccurrences:1,fanout:'independent',handler:{type:FORBIDDEN_LOCK_CHANGE,targetScoped:true,
  validate(state,v){try{
   const registered=lookup(v.action.definition.id),p=policy(v.effect.data);
   if(!p||!registered||!equalJson(json(registered),json(v.action.definition))||!v.targetId||!v.action.context.targetIds.includes(v.targetId))throw Error('Unbound forbidden thought');
   place(state,registered,v.action.context.actorId,v.targetId,v.occurrenceId,p);return [];
  }catch(e){return [{code:'forbidden-thought-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(_state,v){
   const instance=v.action.context.instance;
   if(!instance||!v.targetId)throw Error('Unbound forbidden thought');
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':lock',type:FORBIDDEN_LOCK_CHANGE,entityId:v.targetId,source:v.action.definition.source,data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId:v.action.context.actorId}}]};
  }
 },bind:(op,review)=>review.action.source.kind==='spell'&&op.scope==='target'&&policy(op.data)?{ok:true,data:op.data}:{ok:false,reason:'Reviewed forbidden action required'}},mutate(state,change){
  const d=change.data;
  if(change.type!==FORBIDDEN_LOCK_CHANGE||!exact(d,['actionId','effectId','transactionId','originId'])||![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString))throw Error('Invalid forbidden thought receipt');
  const action=lookup(String(d.actionId)),p=policy(action?.effects.find(e=>e.id===d.effectId&&e.type===FORBIDDEN_LOCK_CHANGE)?.data),applicationId=JSON.stringify([d.transactionId,d.effectId,change.entityId]);
  if(!action||!p||!equalJson(json(action.source),json(change.source))||change.id!==applicationId+':lock')throw Error('Unbound forbidden thought receipt');
  return place(state,action,String(d.originId),change.entityId,applicationId,p);
 }};
}

const source={id:FORBIDDEN_THOUGHT,kind:'spell' as const,name:'Forbidden Thought'};
/** What attempting the forbidden action does, before the action itself. */
export const surmountDefinition:ActionDefinition={id:SURMOUNT,source,automation:'automated',traits:{spell:TRAITS.map(id=>({id}))},costs:[],target:{kind:'self',min:0,max:0},effects:[{id:SURMOUNT+':effect',type:SURMOUNT_CHANGE,data:{}}]};
const lockFor=(state:readonly Combatant[],actorId:string,applicationId:unknown,g:Geometry|undefined)=>{
 const actor=state.find(c=>c.id===actorId);
 return actor&&!actor.defeated&&g?.turnOwnerId===actor.id?[...forbiddenThoughts(actor),...castWounds(actor)].find(c=>c.applicationId===applicationId):undefined;
};
/** "Damage each time it Casts a Spell": no save, and it stays for the next spell. */
function hurtByCasting(state:readonly Combatant[],actorId:string,lock:ConditionInstance,g:Geometry,id:string,roll:DieRoller){
 const {formula,type,multiplier}=lock.castWound!,actor=state.find(c=>c.id===actorId)!;
 const paid=state.map(c=>c.id===actorId?{...c,conditions:c.conditions.map(k=>k===lock?{...k,castWound:{...k.castWound!,cast:true as const,paidAt:actor.actionsRemaining}}:k)}:c);
 const traits=[...lock.effectTraits??[]].filter(t=>t!=='attack'),packets=scaleDamageRoll([{type,amount:rollReviewedFormula(formula,roll),source:lock.name}],multiplier,'whole-roll').components;
 const result=settleSaveOutcome(paid,{packets,conditions:[],persistent:[]},{originId:lock.sourceId!,applicationId:id,targetId:actorId,turnOwnerId:g.turnOwnerId,nowSeconds:g.nowSeconds,fallbackDamageType:type,criticalDamage:false,criticalDamagingSave:false,magical:true,spell:true,
  tileMap:g.tileMap,regeneration:g.regeneration,damageSource:{magical:true,ghostTouch:false,materials:[],directEffectTraits:traits}},roll);
 return {state:result.state,hit:{amount:result.damage,hpLost:result.hpDamage,damageType:type,label:lock.name as string}};
}
function surmount(state:readonly Combatant[],actorId:string,lock:ConditionInstance,g:Geometry,id:string,roll:DieRoller):{state:Combatant[];hit?:{amount:number;hpLost:number;damageType:string;label:string;degree?:string;natural?:number;total?:number;dc?:number}}{
 if(lock.castWound)return hurtByCasting(state,actorId,lock,g,id,roll);
 const before=state.find(c=>c.id===actorId)!,origin=state.find(c=>c.id===lock.sourceId),actor={...before,conditions:before.conditions.filter(c=>c!==lock)};
 const freed=state.map(c=>c.id===actorId?actor:c);
 if(!origin||explicitEffectTraitImmunities(actor,TRAITS).length)return {state:freed};
 const natural=checkedDie(roll,20),dc=lock.spellDC!;
 const check=resolveRolledEffectSave(actor,'will',natural,dc,TRAITS,[],origin.traits,{damaging:true,magical:true,effectClock:{nowSeconds:g.nowSeconds,encounterId:g.encounter.id}});
 const multiplier=({criticalFailure:2,failure:1,success:.5,criticalSuccess:0} as const)[check.degree],failed=check.degree==='failure'||check.degree==='criticalFailure';
 const packets=scaleDamageRoll([{type:'mental',amount:rollReviewedFormula(lock.value+'d6',roll),source:source.name}],multiplier,'whole-roll').components.filter(p=>p.amount>0);
 const result=settleSaveOutcome(freed,{packets,conditions:failed&&lock.name===FORBIDDEN_NAMES[1]?[{name:'Stunned',value:1}]:[],persistent:[]},{originId:origin.id,applicationId:id,targetId:actorId,turnOwnerId:g.turnOwnerId,nowSeconds:g.nowSeconds,
  fallbackDamageType:'mental',criticalDamage:check.degree==='criticalFailure',saveDegree:check.degree,criticalDamagingSave:check.degree==='criticalFailure',magical:true,spell:true,spellSourceId:FORBIDDEN_THOUGHT,tileMap:g.tileMap,regeneration:g.regeneration,
  damageSource:{magical:true,ghostTouch:false,materials:[],directEffectTraits:TRAITS}},roll);
 return {state:result.state,hit:{degree:check.degree,natural,total:check.rollTotal,dc,amount:result.damage,hpLost:result.hpDamage,damageType:'mental',label:source.name}};
}
export function createSurmountHandler(g:Geometry|undefined):EffectHandler<Combatant[]>{
 return {type:SURMOUNT_CHANGE,
  validate:(state,i)=>i.action.definition.id===SURMOUNT&&lockFor(state,i.action.context.actorId,i.action.context.facts['lock.applicationId'],g)?[]:[{code:'no-forbidden-thought',ruleId:SURMOUNT,message:'No forbidden thought to surmount this turn'}],
  begin(state,i,random){
   const actorId=i.action.context.actorId,instance=i.action.context.instance!,lock=lockFor(state,actorId,i.action.context.facts['lock.applicationId'],g);
   if(!lock||!g)throw Error('No forbidden thought to surmount');
   const roll=dieRollerFromRandom(random),dice:{sides:number;value:number}[]=[];
   const {hit}=surmount(state,actorId,lock,g,i.occurrenceId,sides=>{const value=roll(sides);dice.push({sides,value});return value;});
   const base={transactionId:instance.rootId,actorId,actionId:instance.actionId,instance,targetIds:[actorId]};
   const events:RuleEvent[]=!hit?[]:[...(hit.degree?[{...base,id:i.occurrenceId+':save',type:'check.degree' as const,data:{degree:hit.degree,natural:hit.natural!,total:hit.total!,dc:hit.dc!,saveType:'will',label:hit.label}}]:[]),
    ...(hit.amount?[{...base,id:i.occurrenceId+':damage',type:'damage.after' as const,data:{amount:hit.amount,hpLost:hit.hpLost,damageType:hit.damageType,label:hit.label}}]:[])];
   return {status:'continue',events,trace:[],changes:[{id:i.occurrenceId,type:SURMOUNT_CHANGE,entityId:actorId,source,data:{applicationId:lock.applicationId!,dice:json(dice),hit:json(hit??null)}}]};
  }};
}
export function applySurmount(state:readonly Combatant[],change:StateChange,g:Geometry|undefined):Combatant[]{
 const d=change.data,lock=lockFor(state,change.entityId,d.applicationId,g);
 if(!lock||!g||change.source.id!==FORBIDDEN_THOUGHT||!Array.isArray(d.dice))throw Error('Invalid forbidden thought');
 const dice=d.dice;let used=0;
 const result=surmount(state,change.entityId,lock,g,change.id,sides=>{const die=dice[used++];if(!isRecord(die)||die.sides!==sides||typeof die.value!=='number')throw Error('Invalid forbidden thought die');return checkedDie(()=>Number(die.value),sides);});
 if(used!==dice.length||!equalJson(json(result.hit??null),d.hit))throw Error('Forbidden thought differs from its receipt');
 return result.state;
}
