import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,EffectDefinition,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {equalJson,isJson,isNonemptyString} from '../core/predicates';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {AGILE_SHIELD_GRIP_SOURCE,GRASPING_REACH_SOURCE,agileShieldModeEligible,readAgileShieldMode,selectAgileShieldMode,
 ownsGraspingReach,readGraspingReachSelection,graspingReachWeaponEligible,selectGraspingReachWeapon} from './equipmentModeState';

export const EQUIPMENT_MODE_EFFECT='equipment.mode-toggle';
type Selection='self'|'weapon';
type Value=string|null;
type Lookup=(actionId:string)=>ActionDefinition|undefined;
export function equipmentModeEffect(id:string,selection:Selection):EffectDefinition{
 return {id,type:EQUIPMENT_MODE_EFFECT,data:{selection}};
}
interface ModePolicy{
 selection:Selection;
 current:(actor:Combatant)=>Value;
 requested:(actor:Combatant,selected:Value,before:Value)=>string;
 apply:(actor:Combatant,next:Value)=>Combatant;
}
const modes:ReadonlyMap<string,ModePolicy>=new Map<string,ModePolicy>([
 [GRASPING_REACH_SOURCE,{
  selection:'weapon',
  current:a=>readGraspingReachSelection(a)??null,
  requested(a,selected,before){
   if(!ownsGraspingReach(a)||selected===null)throw Error('Eligible acquired weapon mode required');
   const weapons=a.weapons.filter(w=>w.id===selected);
   if(weapons.length!==1||selected!==before&&!graspingReachWeaponEligible(a,weapons[0]))throw Error('Selected weapon is ineligible');
   return selected;
  },
  apply:(a,next)=>selectGraspingReachWeapon(a,next??undefined),
 }],
 [AGILE_SHIELD_GRIP_SOURCE,{
  selection:'self',
  current:a=>readAgileShieldMode(a)?'agile':null,
  requested(a,selected){
   if(selected!==null||!agileShieldModeEligible(a))throw Error('Held shield with eligible attachment required');
   return 'agile';
  },
  apply:(a,next)=>selectAgileShieldMode(a,next==='agile'),
 }],
]);
const same=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
function binding(lookup:Lookup,actionId:string,effectId:string){
 const action=lookup(actionId),effect=action?.effects.find(e=>e.id===effectId&&e.type===EQUIPMENT_MODE_EFFECT);
 const policy=action&&modes.get(action.source.id);
 if(!action||!effect||!policy||action.source.kind!=='feat'||effect.scope==='target'||
  action.target.kind!=='self'||action.target.min!==0||action.target.max!==0||
  Object.keys(effect.data).length!==1||effect.data.selection!==policy.selection)throw Error('Unbound equipment mode declaration');
 return {action,effect,policy};
}
function plan(actor:Combatant,b:ReturnType<typeof binding>,selected:Value){
 const traits=b.action.traits.action.map(t=>t.id);
 if(actor.defeated||cannotAct(actor)||traits.includes('manipulate')&&
  (combatActionRestrictions(actor,{id:b.action.id,traits}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')))
  throw Error('Actor cannot change equipment mode');
 const before=b.policy.current(actor),requested=b.policy.requested(actor,selected,before);
 const after=before===requested?null:requested;
 return {before,after};
}
/** Both self modes and selected-weapon modes share one bound occurrence,
 * deterministic before/after selection and transaction mutation. */
export function createEquipmentModeHandler(lookup:Lookup,turnOwnerId:string|undefined):EffectHandler<Combatant[]>{
 function read(state:readonly Combatant[],i:EffectInvocation){
  const {definition,context}=i.action,b=binding(lookup,definition.id,i.effect.id);
  const actor=state.find(a=>a.id===context.actorId),instance=context.instance;
  if(!actor||actor.id!==turnOwnerId||!instance||instance.actorId!==actor.id||instance.actionId!==definition.id||
   instance.mode!=='ordinary'||context.actionId!==definition.id||context.targetIds.length||i.targetId!==undefined||
   i.occurrenceId!==JSON.stringify([instance.id,i.effect.id])||!same(b.action,definition)||!same(b.effect,i.effect)||!same(context.source,b.action.source))
   throw Error('Unbound equipment mode occurrence');
  const fact=context.facts['equipment.modeWeaponId'];
  if(b.policy.selection==='weapon'&&!isNonemptyString(fact)||b.policy.selection==='self'&&fact!==undefined)
   throw Error('Invalid equipment mode choice');
  const selected=b.policy.selection==='weapon'?fact as string:null;
  return {actor,instance,b,selected,...plan(actor,b,selected)};
 }
 return {type:EQUIPMENT_MODE_EFFECT,validate(state,i){
  try{read(state,i);return [];}catch(e){return [{code:'equipment-mode-unavailable',ruleId:i.effect.id,message:String(e)}];}
 },begin(state,i){
  const {actor,instance,b,selected,before,after}=read(state,i);
  return {status:'continue',changes:[{id:i.occurrenceId,entityId:actor.id,type:EQUIPMENT_MODE_EFFECT,source:b.action.source,
   data:{actionId:b.action.id,effectId:b.effect.id,instanceId:instance.id,selected,before,after}}],events:[],
   trace:[{phase:'effect',ruleId:b.action.id,outcome:'applied',detail:after===null?'Equipment mode cleared':'Equipment mode selected: '+after,source:b.action.source}]};
 }};
}
export function applyEquipmentModeChange(state:readonly Combatant[],change:StateChange,lookup:Lookup):Combatant[]{
 const d=change.data,validValue=(v:unknown):v is Value=>v===null||isNonemptyString(v);
 if(change.type!==EQUIPMENT_MODE_EFFECT||Object.keys(d).length!==6||
  !isNonemptyString(d.actionId)||!isNonemptyString(d.effectId)||!isNonemptyString(d.instanceId)||
  !validValue(d.selected)||!validValue(d.before)||!validValue(d.after)||change.id!==JSON.stringify([d.instanceId,d.effectId]))
  throw Error('Malformed equipment mode receipt');
 const b=binding(lookup,d.actionId,d.effectId),actor=state.find(a=>a.id===change.entityId);
 if(!actor||!same(change.source,b.action.source))throw Error('Unbound equipment mode receipt');
 const expected=plan(actor,b,d.selected);
 if(expected.before!==d.before||expected.after!==d.after)throw Error('Stale or forged equipment mode transition');
 const next=b.policy.apply(actor,expected.after);
 return state.map(a=>a.id===actor.id?next:a);
}
