import {isOwnedConstructInnovation,turretEligible,projectTurretWeapons} from './constructCompanion';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {checkCreatureLine} from '../combat/visibility';
import type {StrikeGeometry} from './atomicStrike';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {equalJson,isJson,isNonemptyString} from '../core/predicates';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {EQUIPMENT_MODE_EFFECT,equipmentModeProfile,type EquipmentModeProfile} from './equipmentModeDefinitions';
import {selfEquipmentModeEligible,readEquipmentModeSelection,writeEquipmentModeSelection} from './equipmentModeState';
import {ownsAncestryModeSource,selectedWeaponModeEligible} from './ancestryEquipmentModes';

type Value=string|null;
type Lookup=(actionId:string)=>ActionDefinition|undefined;
/** Selection shape determines the admission algorithm. Content supplies
 * reviewed profile data; there are no source-specific toggle callbacks. */
function requestedSelection(state:readonly Combatant[],actor:Combatant,profile:EquipmentModeProfile,selected:Value,before:Value):string{
 if(profile.selection==='self'){
  if(profile.constructConfiguration){
   const owner=state.find(a=>a.id===actor.masterCombatantId&&!a.defeated);
   if(selected!==null||!owner||!turretEligible(actor)||!actor.commandedThisTurn||!isOwnedConstructInnovation(state,owner,actor)||actor.currentHp<=0)throw Error('Commanded acquired turret required');
   return profile.value;
  }
  if(selected!==null||!selfEquipmentModeEligible(actor,profile))throw Error('Held shield with eligible attachment required');
  return profile.value;
 }
 if(selected===null||!ownsAncestryModeSource(actor,profile.ancestry,profile.sourceId))throw Error('Eligible acquired weapon mode required');
 const weapons=actor.weapons.filter(w=>w.id===selected);
 if(weapons.length!==1||selected!==before&&!selectedWeaponModeEligible(actor,weapons[0],profile))throw Error('Selected weapon is ineligible');
 return selected;
}
const same=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
function binding(lookup:Lookup,actionId:string,effectId:string){
 const action=lookup(actionId),effect=action?.effects.find(e=>e.id===effectId&&e.type===EQUIPMENT_MODE_EFFECT);
 const profile=action&&equipmentModeProfile(action.source.id);
 if(!action||!effect||!profile||action.source.kind!==(profile.selection==='self'&&profile.constructConfiguration?'class':'feat')||effect.scope==='target'||
  action.target.kind!=='self'||action.target.min!==0||action.target.max!==0||
  Object.keys(effect.data).length!==1||effect.data.selection!==profile.selection)throw Error('Unbound equipment mode declaration');
 return {action,effect,profile};
}
function plan(state:readonly Combatant[],actor:Combatant,b:ReturnType<typeof binding>,selected:Value){
 const traits=(b.action.traits.action??[]).map(t=>t.id);
 if(actor.defeated||cannotAct(actor)||traits.includes('manipulate')&&
  (combatActionRestrictions(actor,{id:b.action.id,traits}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')))
  throw Error('Actor cannot change equipment mode');
 const before=readEquipmentModeSelection(actor,b.profile),requested=requestedSelection(state,actor,b.profile,selected,before);
 const after=before===requested?null:requested;
 return {before,after};
}
/** Both self modes and selected-weapon modes share one bound occurrence,
 * deterministic before/after selection and transaction mutation. */
export function createEquipmentModeHandler(lookup:Lookup,turnOwnerId:string|undefined,geometry?:StrikeGeometry):EffectHandler<Combatant[]>{
 function read(state:readonly Combatant[],i:EffectInvocation){
  const {definition,context}=i.action,b=binding(lookup,definition.id,i.effect.id);
  const actor=state.find(a=>a.id===context.actorId),instance=context.instance;
  const turret=b.profile.selection==='self'&&b.profile.constructConfiguration;
  if(!actor||(turret?actor.masterCombatantId!==turnOwnerId:actor.id!==turnOwnerId)||!instance||instance.actorId!==actor.id||instance.actionId!==definition.id||
   instance.mode!=='ordinary'||context.actionId!==definition.id||context.targetIds.length||i.targetId!==undefined||
   i.occurrenceId!==JSON.stringify([instance.id,i.effect.id])||!same(b.action,definition)||!same(b.effect,i.effect)||!same(context.source,b.action.source))
   throw Error('Unbound equipment mode occurrence');
  if(turret&&(!geometry||actor.mountedOnId||actor.mountedRiderId||reactiveStrikeCandidates(actor,actor,state,'manipulate',(r,p)=>!checkCreatureLine(r,{...actor,...p},geometry.tileMap).blocked).length))throw Error('Turret transformation requires supported manipulate reaction context');
  const fact=context.facts['equipment.modeWeaponId'];
  if(b.profile.selection==='weapon'&&!isNonemptyString(fact)||b.profile.selection==='self'&&fact!==undefined)
   throw Error('Invalid equipment mode choice');
  const selected=b.profile.selection==='weapon'?fact as string:null;
  return {actor,instance,b,selected,...plan(state,actor,b,selected)};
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
 const expected=plan(state,actor,b,d.selected);
 if(expected.before!==d.before||expected.after!==d.after)throw Error('Stale or forged equipment mode transition');
 const selectedActor=writeEquipmentModeSelection(actor,b.profile,expected.after);
 const next=b.profile.selection==='self'&&b.profile.constructConfiguration?projectTurretWeapons(selectedActor):selectedActor;
 return state.map(a=>a.id===actor.id?next:a);
}
