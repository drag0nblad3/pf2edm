import type {Combatant,ConditionInstance,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {ammunitionBaneTypes,ammunitionFitsBase,compiledAmmunition,isSpecialAmmunition,readyAmmunition} from '../effects/compiledAmmunition';
import {weaponHeld} from '../../playerEquipmentRules';
import {cannotAct} from '../combat/conditionState';
import {mayChooseSurvival} from '../effects/survivalReaction';
import {creatureDistanceFt,footprintWidth} from '../combat/gridGeometry';
import {manipulateSequenceEffect} from './manipulateSequenceDefinitions';
import {weaponAmmunitionDemand} from './playerAmmunition';

/** Magic and alchemical ammunition (GM Core "Ammunition"): activate a piece
 * with an action, then shoot it before the end of your turn. A piece that is
 * not shot in time deactivates and is kept; shooting it uses it up, whether or
 * not the Strike hits, and it takes the place of an ordinary piece. */
export const ACTIVATE_AMMUNITION='basic:activate-ammunition';
export const ENVISION_AMMUNITION='basic:activate-ammunition-concentrate';
export const ACTIVATE_AMMUNITION_CHANGE='equipment.activate-ammunition';
export const isAmmunitionActivation=(id:string)=>id===ACTIVATE_AMMUNITION||id===ENVISION_AMMUNITION;
const definition=(id:string,trait:'manipulate'|'concentrate'):ActionDefinition=>({
 id,source:{id,kind:'item',name:'Activate Ammunition'},automation:'automated',traits:{action:[{id:trait}]},
 costs:[{id:id+':actions',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},
 effects:[...(trait==='manipulate'?[manipulateSequenceEffect(id+':interact',['interact'])]:[]),{id:id+':activate',type:ACTIVATE_AMMUNITION_CHANGE,data:{}}]
});
export const activateAmmunitionDefinitions:readonly ActionDefinition[]=[definition(ACTIVATE_AMMUNITION,'manipulate'),definition(ENVISION_AMMUNITION,'concentrate')];
const actionFor=(actor:Combatant|undefined,itemId:unknown)=>compiledAmmunition(actor?.consumables?.find(i=>i.id===itemId)?.equipmentSourceId)?.concentrate?ENVISION_AMMUNITION:ACTIVATE_AMMUNITION;
export function activateAmmunitionRequest(id:string,actor:Combatant,itemId:string,weaponId:string):ActionRequest{
 return {id,actorId:actor.id,actionId:actionFor(actor,itemId),targetIds:[],choices:{itemId,weaponId}};
}
type Field=Pick<StrikeGeometry,'turnOwnerId'|'regeneration'>;
export function activateAmmunitionIssue(state:readonly Combatant[],actorId:string|undefined,itemId:unknown,weaponId:unknown,g:Field|undefined):string|undefined{
 const a=state.find(c=>c.id===actorId);
 if(!a||!g||a.side!=='pc'||a.masterCombatantId||a.defeated||cannotAct(a)||a.id!==g.turnOwnerId)return 'Activating ammunition needs an acting character';
 const items=(a.consumables??[]).filter(i=>i.id===itemId),item=items[0],piece=compiledAmmunition(item?.equipmentSourceId);
 if(items.length!==1||!isSpecialAmmunition(item)||!piece||item.quantity<=item.usedThisSession)return 'Choose an owned, supported piece of ammunition';
 if(piece.types&&!piece.types.includes(item.baneType??''))return 'Record this ammunition\'s creature type in the inventory first';
 const weapons=a.weapons.filter(w=>w.id===weaponId),w=weapons[0],demand=w&&weaponAmmunitionDemand(w);
 if(weapons.length!==1||!weaponHeld(a,w))return 'Hold the weapon that will shoot it';
 if(!demand||demand.expend!==1||!ammunitionFitsBase(piece,demand.baseType))return 'This weapon does not shoot that ammunition';
 if(readyAmmunition(a,w.id))return 'This weapon already has an activated piece';
 // Never sell an activation whose Strike could not be settled.
 if(piece.splash&&(g.regeneration?.grants.length||state.some(c=>c.companionKind==='eidolon')))return 'Splash ammunition is not supported in this battle';
}
/** Held weapons that could take this piece right now. */
export const ammunitionWeapons=(state:readonly Combatant[],actorId:string,itemId:string,g:Field|undefined):WeaponAttack[]=>
 state.find(c=>c.id===actorId)?.weapons.filter(w=>!activateAmmunitionIssue(state,actorId,itemId,w.id,g))??[];
/** One fitting weapon is used as is; with more, the player picks. */
export function chooseAmmunitionWeapon(state:readonly Combatant[],actorId:string,itemId:string,g:Field|undefined,
 show:(choice:{title:string;options:{label:string}[];onPick:(index:number)=>void})=>void,apply:(weaponId:string)=>void):string|undefined{
 const weapons=ammunitionWeapons(state,actorId,itemId,g),actor=state.find(c=>c.id===actorId);
 if(!weapons.length){
  const issues=(actor?.weapons??[]).map(w=>activateAmmunitionIssue(state,actorId,itemId,w.id,g)),wrong='This weapon does not shoot that ammunition';
  return issues.find(m=>m!==wrong&&m!=='Hold the weapon that will shoot it')??issues[0]??wrong;
 }
 if(weapons.length===1)apply(weapons[0].id);
 else show({title:'Shoot it from which weapon?',options:weapons.map(w=>({label:w.name})),onPick:i=>apply(weapons[i].id)});
}
export const ammunitionFacts=(facts:Readonly<Record<string,unknown>>)=>({itemId:facts['ammunition.itemId'],weaponId:facts['ammunition.weaponId']});
export function createActivateAmmunitionHandler(g?:StrikeGeometry):EffectHandler<Combatant[]>{
 const issue=(state:readonly Combatant[],i:EffectInvocation)=>{
  const {itemId,weaponId}=ammunitionFacts(i.action.context.facts),actor=state.find(c=>c.id===i.action.context.actorId);
  return actionFor(actor,itemId)===i.action.definition.id?activateAmmunitionIssue(state,actor?.id,itemId,weaponId,g):'Unbound ammunition activation';
 };
 return {type:ACTIVATE_AMMUNITION_CHANGE,
  validate(state,i){const m=issue(state,i);return m?[{code:'activate-ammunition-unavailable',ruleId:i.action.definition.id,message:m}]:[];},
  begin(state,i){
   const m=issue(state,i);if(m)throw Error(m);
   const {itemId,weaponId}=ammunitionFacts(i.action.context.facts);
   return {status:'continue',changes:[{id:i.occurrenceId,type:ACTIVATE_AMMUNITION_CHANGE,entityId:i.action.context.actorId,source:i.action.definition.source,data:{itemId:String(itemId),weaponId:String(weaponId)}}],events:[],trace:[]};
  }};
}
export function applyActivateAmmunition(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry):Combatant[]{
 const {itemId,weaponId}=change.data,actor=state.find(c=>c.id===change.entityId);
 if(!actor||change.source.id!==actionFor(actor,itemId)||activateAmmunitionIssue(state,actor.id,itemId,weaponId,g))throw Error('Invalid ammunition activation');
 const item=actor.consumables!.find(i=>i.id===itemId)!;
 const mark:ConditionInstance={name:'Activated Ammunition',sourceId:item.equipmentSourceId,applicationId:item.id,weaponId:String(weaponId),durationRounds:1,expiresOnId:actor.id,expiresAt:'end',...(item.baneType&&ammunitionBaneTypes(item)?{baneType:item.baneType}:{})};
 return state.map(c=>c.id===actor.id?{...c,conditions:[...c.conditions.filter(k=>!(k.name===mark.name&&k.weaponId===weaponId)),mark]}:c);
}

/** What stops a Strike from shooting the piece that is ready in its weapon. */
export function readyAmmunitionIssue(state:readonly Combatant[],actor:Combatant,target:Combatant,w:WeaponAttack,mode:string,outcomeWindows:boolean):string|undefined{
 const area=readyAmmunition(actor,w.id)?.piece.area;
 if(!readyAmmunition(actor,w.id))return;
 if(mode!=='ordinary')return 'Shoot the activated ammunition with an ordinary Strike first';
 if(!area)return;
 if(area.shape==='burst'&&actor.side==='pc'&&!outcomeWindows)return 'The blast needs its corner chosen';
 // A burst starts at a corner of the target, so it can reach its whole radius.
 const reach=area.feet+(area.shape==='burst'?5*footprintWidth(target):0);
 if(area.damage&&state.some(c=>c.side==='pc'&&!c.defeated&&c.id!==target.id&&mayChooseSurvival(c)&&creatureDistanceFt(c,target)<=reach))return 'The blast could reach an ally whose reaction to it is not supported yet';
}
