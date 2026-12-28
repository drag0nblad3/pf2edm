import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,EffectDefinition,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {markCrackShot} from '../combat/loadedShot';
import {isNonemptyString,isJson,equalJson} from '../core/predicates';
import type {AbilityClock} from './abilityResources';

export const WEAPON_READY_EFFECT='weapon.ready';
export function weaponReadyEffect(id:string):EffectDefinition{
 return {id,type:WEAPON_READY_EFFECT,data:{selection:'reviewed-owned-weapon'}};
}
/** The actual loaded-state mutation is shared with player Reload. Admission
 * and stock accounting belong to the owning action/Strike, not the setter. */
export function setCombatWeaponLoaded(state:readonly Combatant[],actorId:string,weaponId:string):Combatant[]{
 const a=state.find(c=>c.id===actorId);
 if(!a||a.weapons.filter(w=>w.id===weaponId&&w.loaded===false&&!w.jammed).length!==1||
    a.weapons.filter(w=>w.id===weaponId).length!==1)throw Error('Unbound unloaded weapon');
 return state.map(c=>c.id===actorId?markCrackShot({...c,weapons:c.weapons.map(w=>w.id===weaponId?{...w,loaded:true,reloadProgress:undefined}:w)},a.weapons.find(w=>w.id===weaponId)!):c);
}
type Lookup=(id:string)=>ActionDefinition|undefined;
type OwnedWeapon=(actor:Combatant,actionId:string)=>WeaponAttack|undefined;
type StockIssue=(actor:Combatant,actionId:string,clock:AbilityClock)=>string|undefined;
type Admission=(state:readonly Combatant[],actor:Combatant,actionId:string,clock:AbilityClock)=>string|undefined;
function binding(lookup:Lookup,actionId:string,effectId:string){
 const a=lookup(actionId),e=a?.effects.find(e=>e.id===effectId&&e.type===WEAPON_READY_EFFECT);
 if(!a||!e||e.scope==='target'||Object.keys(e.data).length!==1||e.data.selection!=='reviewed-owned-weapon'||
   a.target.kind!=='self'||a.target.max!==0||a.target.min!==0)throw Error('Unbound weapon readiness policy');
 return {a,e};
}
function same(a:unknown,b:unknown){return isJson(a)&&isJson(b)&&equalJson(a,b);}
export function createWeaponReadyHandler(lookup:Lookup,owned:OwnedWeapon,admit:Admission,clock:AbilityClock,turnOwnerId:string):EffectHandler<Combatant[]>{
 function check(state:readonly Combatant[],i:EffectInvocation){
  const {definition,context}=i.action,b=binding(lookup,definition.id,i.effect.id);
  const actor=state.find(c=>c.id===context.actorId);
  if(!actor||actor.defeated||actor.id!==turnOwnerId||context.instance?.mode!=='ordinary'||
   !same(b.a,definition)||!same(b.e,i.effect))throw Error('Unbound weapon readiness actor');
  const weapon=owned(actor,definition.id),issue=admit(state,actor,definition.id,clock);
  if(issue||weapon?.loaded!==false)throw Error(issue??'Unloaded weapon required');
  return {actor,weapon,instance:context.instance};
 }
 return {type:WEAPON_READY_EFFECT,validate(state,i){
  try{check(state,i);return [];}catch(e){return [{code:'weapon-readiness-unavailable',ruleId:i.effect.id,message:String(e)}];}
 },begin(state,i){
  const {actor,weapon,instance}=check(state,i);
  return {status:'continue',changes:[{id:i.occurrenceId,entityId:actor.id,type:WEAPON_READY_EFFECT,source:i.action.definition.source,
   data:{actionId:i.action.definition.id,effectId:i.effect.id,instanceId:instance.id,weaponId:weapon.id,encounterId:clock.encounterId,round:clock.round}}],events:[],trace:[]};
 }};
}
export function applyWeaponReadyChange(state:readonly Combatant[],change:StateChange,lookup:Lookup,owned:OwnedWeapon,stockIssue:StockIssue):Combatant[]{
 const d=change.data;
 if(change.type!==WEAPON_READY_EFFECT||Object.keys(d).length!==6||!isNonemptyString(d.actionId)||!isNonemptyString(d.effectId)||
  !isNonemptyString(d.instanceId)||!isNonemptyString(d.weaponId)||!isNonemptyString(d.encounterId)||
  typeof d.round!=='number'||!Number.isSafeInteger(d.round)||d.round<1||change.id!==JSON.stringify([d.instanceId,d.effectId]))throw Error('Invalid weapon readiness receipt');
 const {a}=binding(lookup,d.actionId,d.effectId),actor=state.find(c=>c.id===change.entityId);
 if(!actor||actor.defeated||!same(a.source,change.source)||owned(actor,d.actionId)?.id!==d.weaponId||
   stockIssue(actor,d.actionId,{encounterId:d.encounterId,round:d.round}))throw Error('Unbound weapon or carried stock');
 return setCombatWeaponLoaded(state,actor.id,d.weaponId);
}
