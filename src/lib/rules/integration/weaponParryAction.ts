import type {GroundGeometry} from './groundMovement';
import {weaponParryAC} from '../traits/weaponParry';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {equalJson,isJson} from '../core/predicates';
import {combatActionRestrictions} from './combatConditionProjection';
import {WEAPON_PARRY} from '../traits/weaponParryId';
import {settleWeaponParry,wieldedParryWeapon,weaponParryIssue} from '../traits/weaponParry';
const source={id:WEAPON_PARRY,kind:'basic' as const,name:'Parry'};
const effect={id:WEAPON_PARRY+':defense',type:WEAPON_PARRY,data:{}};
export const weaponParryDefinition:ActionDefinition={id:WEAPON_PARRY,source,automation:'automated',traits:{action:[]},costs:[{id:WEAPON_PARRY+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[effect]};
export function weaponParryRequest(id:string,actorId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:WEAPON_PARRY,targetIds:[],choices:{weaponId}};
}
const same=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
function permitted(a:Combatant|undefined,weaponId:unknown):a is Combatant{
 return !!a&&typeof weaponId==='string'&&!!wieldedParryWeapon(a,weaponId)&&!weaponParryIssue(a)&&
 !combatActionRestrictions(a,{id:WEAPON_PARRY,traits:[]}).length&&
 !a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name));
}
export function createWeaponParryHandler(clock?:{encounterId:string;turnOwnerId:string}):EffectHandler<Combatant[]>{
 function read(state:readonly Combatant[],i:EffectInvocation){
  const {definition,context}=i.action,a=state.find(c=>c.id===context.actorId),id=context.facts?.['parry.weaponId'];
  if(!clock||!permitted(a,id)||a.id!==clock.turnOwnerId||context.instance?.mode!=='ordinary'||
    !same(definition,weaponParryDefinition)||!same(i.effect,effect))return;
  return {a,id:id as string,instance:context.instance};
 }
 return {type:WEAPON_PARRY,validate(state,i){
  return read(state,i)?[]:[{code:'weapon-parry-unavailable',ruleId:WEAPON_PARRY,message:'Requires an eligible wielded Parry weapon on your own turn',source}];
 },begin(state,i){
  const row=read(state,i);if(!row||!clock)throw Error('Weapon Parry unavailable');
  return {status:'continue',changes:[{id:i.occurrenceId,type:WEAPON_PARRY,entityId:row.a.id,source,data:{weaponId:row.id,instanceId:row.instance.id,encounterId:clock.encounterId}}],events:[],trace:[]};
 }};
}
export function applyWeaponParryChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,a=state.find(c=>c.id===change.entityId);
 if(change.type!==WEAPON_PARRY||!same(change.source,source)||Object.keys(d).length!==3||
    typeof d.instanceId!=='string'||!d.instanceId||change.id!==JSON.stringify([d.instanceId,effect.id])||
    typeof d.encounterId!=='string'||!d.encounterId||typeof d.weaponId!=='string'||!permitted(a,d.weaponId))throw Error('Invalid Parry receipt');
 return state.map(c=>c.id===a.id?settleWeaponParry(c,d.weaponId as string,{encounterId:d.encounterId as string,turnOwnerId:a.id}):c);
}

/** A conscious enemy with real wielding evidence may spend its final action
 * defending instead of making a heavily penalized third Strike. Do not
 * synthesize held hands or inspect hidden target defenses. */
export function chooseEnemyWeaponParry(a:Combatant,distanceFt:number,geometry:GroundGeometry|undefined,mindless:boolean){
 const g=geometry?.strike;
 if(a.side!=='enemy'||mindless||!g||g.turnOwnerId!==a.id||g.legacyDynamicStrike||
    g.regeneration?.grants.length||a.actionsRemaining!==1||a.attacksThisTurn<2||
    !Number.isFinite(distanceFt)||distanceFt>15||weaponParryAC(a).length)return;
 return a.weapons.find(w=>permitted(a,w.id));
}
