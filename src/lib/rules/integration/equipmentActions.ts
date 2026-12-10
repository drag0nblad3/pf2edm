import { changeOrdinaryHeldItem } from '../../combatCarriedItems';
import {manipulateThreats,createManipulateReactionDriver} from './manipulateReactionDriver';
export {manipulateThreats,createManipulateReactionDriver} from './manipulateReactionDriver';
import {isPublishedReloadWeaponId,publishedReloadEquipmentOwner,publishedPhysicalWeaponHands,publishedPhysicalShield} from './publishedReloadStock';
import {setCombatWeaponLoaded} from './weaponReadiness';
import {GUARD_CROSSBOW_ID} from './guardWeapons';
import {PICKUP_PHYSICAL,planPhysicalPickup,applyPhysicalPickup,type PickupEvidence} from './physicalGroundInventory';
import { equipImplement } from './thaumaturge';
import {refreshEidolonWeaponLinks} from '../imports/eidolonWeaponLink';
import { applyChanges, type MutationPort } from '../core/transactions';
import {staticRegenerationAuthorityKey,nativeRegenerationIssue} from './nativeRegenerationAuthority';
import { STRIKE, strikePilotIssues } from './atomicStrike';
import type { EffectInvocation } from '../core/effectRegistry';
import type { EventResolution, Json, RandomSource, ReactionDecision, RuleEvent } from '../core/contracts';
import type { Combatant } from '../../../types/pf2e';
import type { ActionDefinition, ActionRequest, RuleIssue, StateChange } from '../core/contracts';
import type { EffectHandler } from '../core/effectRegistry';
import { actionDisruption } from '../effects/conditionChecks';
import { dieRollerFromRandom, resolveFlatCheck } from '../resolution/checks';
import { availableHands, isShieldAttachment, everstandGrip, weaponHands, canReloadWeapon, equipWeapon, equipShield, changeWeaponGrip, weaponGripTraits, withoutLapsedParries } from '../../playerRules';
import { checkLineAndCover, hasCondition, removeCondition, addOrUpdateCondition, getEffectiveAC } from '../../combatEngine';
import { combatActionRestrictions, projectCombatConditions } from './combatConditionProjection';
import {occupiedSquareKeys,tileKey} from '../combat/gridGeometry';
import {spokenDiversionEligible,rollSpokenDiversion} from './createDiversion';
import {RACONTEUR_DEMORALIZE,hasRaconteurReload,raconteurTargetEligible,raconteurDemoralizeChange,applyRaconteurDemoralizeChange} from './gunslingerReloadDemoralize';
export {RACONTEUR_DEMORALIZE,hasRaconteurReload} from './gunslingerReloadDemoralize';
import type { GroundGeometry } from './groundMovement';
import {ENEMY_RELOAD_TWO,ENEMY_REGRIP,ordinaryEnemyReload,enemyReloadRequest,enemyRegripWeapon,applyEnemyRegrip} from './enemyEquipmentRecovery';
export {enemyReloadRequest} from './enemyEquipmentRecovery';

export const COVERED_RELOAD='actions:gBhWEy3ToxQeCLQm' as const;
export const hasCoveredReload=(actor:Combatant)=>actor.side==='pc'&&actor.className==='Gunslinger'&&!!actor.feats?.some(f=>f.publishedFeatSourceId===COVERED_RELOAD&&f.level===1&&f.actions===1)&&!!actor.feats?.some(f=>f.publishedFeatSourceId==='class-features:QWXvksGJhOjXbBqi'&&f.level===1);
export const CROSSBOW_ACE_COVER='activity:crossbow-ace-cover' as const;
export const CROSSBOW_ACE_DIVERSION='activity:crossbow-ace-diversion' as const;
const isCrossbowAce=(id:string)=>id===CROSSBOW_ACE_COVER||id===CROSSBOW_ACE_DIVERSION;
const isCoverReload=(id:string)=>id===CROSSBOW_ACE_COVER||id===COVERED_RELOAD;
const isReloadAction=(id:string)=>id==='basic:reload'||id===ENEMY_RELOAD_TWO||isCrossbowAce(id)||id===COVERED_RELOAD||id===RACONTEUR_DEMORALIZE;
const reloadCost=(id:string)=>id===ENEMY_RELOAD_TWO?2:1;
export const equipmentActionIds=[RACONTEUR_DEMORALIZE,COVERED_RELOAD,CROSSBOW_ACE_COVER,CROSSBOW_ACE_DIVERSION,'basic:draw','basic:stow','basic:reload',ENEMY_RELOAD_TWO,ENEMY_REGRIP,'basic:grip-two','basic:grip-one','basic:release-grip',PICKUP_PHYSICAL] as const;
export type EquipmentActionId=typeof equipmentActionIds[number];
/** AI planning shares the native admission gate, rather than repeatedly
 * proposing an unloaded weapon that cannot be legally readied. */
export function canEnemyReload(state:readonly Combatant[],actor:Combatant,w:Combatant['weapons'][number],geometry?:GroundGeometry):boolean{
 if(actor.actionsRemaining<w.reload||w.loaded!==false)return false;
 if(!geometry||w.reload>2)return true; // Retain unsupported legacy decisions.
 const request=enemyReloadRequest('reload-preview',actor,w);
 return !!request&&(request.actionId==='basic:reload'||request.actionId===ENEMY_RELOAD_TWO)&&
  planEquipmentAction(state,actor.id,request.actionId,{kind:'weapon',weaponId:w.id},geometry).route==='resolver';
}
export type EquipmentSelection={kind:'shield'}|{kind:'implement'}|{kind:'item';itemId:string}|{kind:'weapon';weaponId:string;diversionTargetId?:string;groundItemId?:string;pickup?:PickupEvidence};
const label=(id:EquipmentActionId)=>id===RACONTEUR_DEMORALIZE?"Raconteur's Reload (Demoralize)":id===COVERED_RELOAD?'Covered Reload':id===CROSSBOW_ACE_DIVERSION?'Crossbow Ace (Spoken Diversion)':id===CROSSBOW_ACE_COVER?'Crossbow Ace (Take Cover)':id===PICKUP_PHYSICAL||id===ENEMY_REGRIP?'Pick Up':id==='basic:draw'?'Draw':id==='basic:stow'?'Stow':isReloadAction(id)?'Reload':id==='basic:grip-two'?'Grip with two hands':id==='basic:grip-one'?'Grip with one hand':'Release one hand';
export const isGripAction=(id:EquipmentActionId)=>id==='basic:grip-two'||id==='basic:grip-one'||id==='basic:release-grip';
const isRelease=(id:EquipmentActionId)=>id==='basic:release-grip';
function gripChange(actor:Combatant,weapon:Combatant['weapons'][number]|undefined,id:EquipmentActionId){
 if(!weapon)return null;
 const fatal=weaponGripTraits(weapon).fatalAim;
 if(id==='basic:grip-one'&&!fatal||id==='basic:release-grip'&&fatal)return null;
 return changeWeaponGrip(actor,weapon,id==='basic:grip-two'?2:1);
}
const source=(id:EquipmentActionId)=>({id,kind:isCrossbowAce(id)||id===COVERED_RELOAD||id===RACONTEUR_DEMORALIZE?'feat' as const:'basic' as const,name:label(id)});
const definition=(id:EquipmentActionId):ActionDefinition=>({
 id,source:source(id),automation:'automated',traits:{action:[{id:'manipulate'}]},
 costs:isRelease(id)?[]:[{id:id+':action',resource:'actions',amount:reloadCost(id)}],target:{min:0,max:0,kind:'self'},
 effects:[{id:id+':effect',type:'equipment.interact',data:{}}]
});
import {LIGHTNING_SWAP,lightningSwapLoadout,lightningSwapAcquired,planLightningSwap} from './lightningSwapEquipment';
export {LIGHTNING_SWAP,lightningSwapLoadout,lightningSwapAcquired,planLightningSwap,lightningSwapChoices,lightningSwapRequest,type LightningSwapSelection} from './lightningSwapEquipment';
const swapSource={id:LIGHTNING_SWAP,kind:'feat' as const,name:'Lightning Swap'};
export const lightningSwapDefinition:ActionDefinition={
 id:LIGHTNING_SWAP,source:swapSource,automation:'automated',traits:{action:[{id:'flourish'},{id:'manipulate'}]},
 costs:[{id:LIGHTNING_SWAP+':action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},
 effects:[{id:LIGHTNING_SWAP+':effect',type:'equipment.interact',data:{}}]
};
export const equipmentActionDefinitions=[...equipmentActionIds.map(definition),lightningSwapDefinition];
type Plan={route:'rejected'|'legacy';reason:string}|{route:'resolver';selection:EquipmentSelection;name:string};
export function canTakeCoverForCrossbow(state:readonly Combatant[],actor:Combatant,geometry:GroundGeometry):boolean{
 if(hasCondition(actor,'Prone'))return true;
 const adjacent=[[-1,0],[1,0],[0,-1],[0,1]];
 for(const key of occupiedSquareKeys(actor)){
   const [x,y]=key.split(',').map(Number);
   if(adjacent.some(([dx,dy])=>['cover','wall'].includes(geometry.tileMap.get(tileKey(x+dx,y+dy))?.terrain??'')))return true;
 }
 const uncovered={...actor,conditions:removeCondition(actor.conditions,'Taking Cover')};
 return state.some(c=>!c.defeated&&c.side!==actor.side&&getEffectiveAC(uncovered,c,[...state],geometry.tileMap).coverBonus>0);
}
export function hasCrossbowAce(actor:Combatant):boolean{
 return actor.side==='pc'&&actor.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()==='crossbow ace'&&f.level<=actor.level)===true;
}
export function planEquipmentAction(state:readonly Combatant[],actorId:string,id:EquipmentActionId,requested:EquipmentSelection,geometry?:GroundGeometry):Plan{
 const actor=state.find(c=>c.id===actorId);
 if(!actor||!equipmentActionIds.includes(id))return {route:'rejected',reason:'Equipment owner unavailable'};
 if(combatActionRestrictions(actor,{id:'interact',traits:['manipulate']}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))
   return {route:'rejected',reason:'Actor cannot voluntarily Interact'};
 const selection=id===PICKUP_PHYSICAL?requested.kind==='weapon'&&planPhysicalPickup(actor,requested.weaponId,requested.groundItemId,geometry):requested;
 if(!selection)return {route:'rejected',reason:'Physical pickup unavailable'};
 const weapon=selection.kind==='weapon'?actor.weapons.find(w=>w.id===selection.weaponId):undefined;
 if(selection.kind==='item'&&(id!=='basic:draw'&&id!=='basic:stow'||!changeOrdinaryHeldItem(actor,selection.itemId,id==='basic:draw')))return {route:'rejected',reason:'Ordinary equipment cannot be drawn or stowed.'};
 if(selection.kind==='weapon'&&!weapon||selection.kind==='shield'&&!actor.shield)return {route:'rejected',reason:'Selected equipment is unavailable'};
 if(actor.side==='enemy'&&weapon&&(isPublishedReloadWeaponId(weapon.id)||weapon.id===GUARD_CROSSBOW_ID)&&(isReloadAction(id)))return {route:'rejected',reason:'Use the source-owned Reload action'};
 if(id===ENEMY_RELOAD_TWO&&actor.side!=='enemy'||actor.side==='enemy'&&isReloadAction(id)&&weapon&&(!ordinaryEnemyReload(weapon)||weapon.reload!==reloadCost(id)))return {route:'rejected',reason:'Reload cost or weapon mode does not match'};
 if(id!==PICKUP_PHYSICAL&&publishedReloadEquipmentOwner(actor)&&(selection.kind==='shield'?!publishedPhysicalShield(actor):!weapon||publishedPhysicalWeaponHands(actor,weapon.id)!==weaponHands(weapon)))return {route:'rejected',reason:'Unbound physical NPC equipment'};
 if(isCrossbowAce(id)&&(!geometry||!hasCrossbowAce(actor)||!weapon||weapon.group!=='crossbow'||weapon.reload!==1||weapon.loaded!==false||!actor.heldWeaponHands||!canReloadWeapon(actor,weapon)))return {route:'rejected',reason:'Requires Crossbow Ace and held unloaded reload-1 crossbow'};
 if(id===RACONTEUR_DEMORALIZE&&(!geometry||geometry.strike?.turnOwnerId!==actor.id||!weapon||!['firearm','crossbow'].includes(weapon.group)||selection.kind!=='weapon'||!raconteurTargetEligible(state,actor,state.find(c=>c.id===selection.diversionTargetId),geometry.tileMap)))return {route:'rejected',reason:'Requires Pistolero and an eligible Demoralize target'};
 if(id===COVERED_RELOAD&&(!geometry||geometry.strike?.turnOwnerId!==actor.id||!hasCoveredReload(actor)||!weapon||!['firearm','crossbow'].includes(weapon.group)||weapon.reload!==1||weapon.loaded!==false||!actor.heldWeaponHands||!canReloadWeapon(actor,weapon)))return {route:'rejected',reason:'Requires Sniper Covered Reload and held unloaded reload-1 firearm or crossbow'};
 if(isCoverReload(id)&&(!geometry||!canTakeCoverForCrossbow(state,actor,geometry)))return {route:'rejected',reason:'Requires a valid Take Cover position'};
 if(id===CROSSBOW_ACE_DIVERSION&&(!geometry||selection.kind!=='weapon'||!('diversionTargetId' in selection)||!spokenDiversionEligible(actor,state.find(c=>c.id===selection.diversionTargetId),geometry.tileMap)))return {route:'rejected',reason:'Select an opponent who can hear and understand your distracting words'};
 if(id===ENEMY_REGRIP){if(!weapon||enemyRegripWeapon(actor)?.id!==weapon.id||geometry?.strike?.turnOwnerId!==actor.id)return {route:'rejected',reason:'Unbound abstract enemy weapon recovery'};}
 else if(!actor.heldWeaponHands&&!(actor.side==='enemy'&&isReloadAction(id)&&weapon?.reload===reloadCost(id)&&!publishedReloadEquipmentOwner(actor)))return id==='basic:reload'&&weapon&&weapon.isRanged&&weapon.loaded===false&&weapon.reload>0?{route:'legacy',reason:'Legacy save without explicit hand state'}:{route:'rejected',reason:'Explicit held equipment state is required'};
 if(id===ENEMY_REGRIP){/* admission above; shared Manipulate window below */}
 else if(isGripAction(id)){
   if(!gripChange(actor,weapon,id))return {route:'rejected',reason:'Grip change unavailable'};
 }else if(isReloadAction(id)){
   if(!weapon||!weapon.isRanged||weapon.loaded!==false||!canReloadWeapon(actor,weapon)||weapon.reload<1)
     return {route:'rejected',reason:'Requires a held unloaded weapon and available hands'};
   if(weapon.reload!==reloadCost(id))return {route:'legacy',reason:'Multi-action reload not migrated'};
 }else if(id!==PICKUP_PHYSICAL&&!(selection.kind==='item'?changeOrdinaryHeldItem(actor,selection.itemId,id==='basic:draw'):selection.kind==='implement'?equipImplement(actor,id==='basic:draw'):weapon?equipWeapon(actor,weapon,id==='basic:draw'):equipShield(actor,id==='basic:draw')))
   return {route:'rejected',reason:'Equipment cannot be drawn or stowed with current hands'};
 if(!geometry)return {route:'rejected',reason:'Encounter geometry is required'};
 const threats=isRelease(id)?[]:manipulateThreats(state,actor,geometry);
 if(threats.length&&(!geometry.strike||threats.some(({reactor,weapon})=>strikePilotIssues(state,reactor.id,actor.id,weapon.id,geometry.strike!,'reaction',0).length)))
   return {route:selection.kind==='item'||isCrossbowAce(id)||id===COVERED_RELOAD||id===RACONTEUR_DEMORALIZE||id===PICKUP_PHYSICAL?'rejected':'legacy',reason:'Unsupported Manipulate reaction'};
 return {route:'resolver',selection,name:selection.kind==='item'?actor.carriedItems!.find(i=>i.id===selection.itemId)!.name:selection.kind==='implement'?actor.thaumaturgeImplement+' implement':weapon?.name??actor.shield!.name};
}
export function applyEquipmentChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 if(change.type==='equipment.raconteur-demoralize')return applyRaconteurDemoralizeChange(state,change);
 const actor=state.find(c=>c.id===change.entityId);
 if(!actor)throw Error('Missing equipment owner');
 if(change.type==='equipment.swap-flourish'){
   if(!lightningSwapAcquired(actor)||actor.flourishUsed)throw Error('Lightning Swap Flourish unavailable');
   return state.map(c=>c.id===actor.id?{...c,flourishUsed:true}:c);
 }
 if(change.data.actionId===LIGHTNING_SWAP){
   const ids=change.data.weaponIds;
   if(!Array.isArray(ids)||!ids.every(id=>typeof id==='string')||typeof change.data.shield!=='boolean')throw Error('Invalid Lightning Swap selection');
   const next=lightningSwapLoadout(actor,{kind:'swap',weaponIds:ids as string[],shield:change.data.shield});
   if(!next)throw Error('Lightning Swap loadout unavailable');
   return refreshEidolonWeaponLinks(state.map(c=>{
     if(c.id!==actor.id)return c;
     const updated={...c,...next,conditions:next.shieldHeld&&actor.shieldHeld?c.conditions:removeCondition(c.conditions,'Shield Raised')};
     return withoutLapsedParries(updated);
   }));
 }
 if(change.type==='equipment.diversion'){
   const sourceId=change.data.sourceId;
   if(typeof sourceId!=='string'||!state.some(c=>c.id===sourceId))throw Error('Invalid diversion source');
   return state.map(c=>c.id===actor.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Diversion Alert',vsId:sourceId,sourceId,durationRounds:10,expiresOnId:sourceId,expiresAt:'start'})}:c);
 }
 if(change.type==='equipment.cover')return state.map(c=>c.id===actor.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Taking Cover'})}:c);
 const id=change.data.actionId as EquipmentActionId;
 if(!equipmentActionIds.includes(id))throw Error('Unknown equipment action');
 if(id===PICKUP_PHYSICAL)return state.map(c=>c.id===actor.id?applyPhysicalPickup(actor,change):c);
 const selection=change.data.kind==='item'&&typeof change.data.itemId==='string'?{kind:'item' as const,itemId:change.data.itemId}:change.data.kind==='implement'?{kind:'implement' as const}:change.data.kind==='shield'?{kind:'shield' as const}:change.data.kind==='weapon'&&typeof change.data.weaponId==='string'?{kind:'weapon' as const,weaponId:change.data.weaponId}:null;
 if(!selection)throw Error('Invalid equipment selection');
 if((selection.kind==='implement'||selection.kind==='item')&&id!=='basic:draw'&&id!=='basic:stow')throw Error('Invalid implement action');
 const weapon=selection.kind==='weapon'?actor.weapons.find(w=>w.id===selection.weaponId):undefined;
 if(selection.kind==='weapon'&&!weapon||selection.kind==='shield'&&!actor.shield)throw Error('Missing equipment');
 if(id===ENEMY_REGRIP){if(!weapon||change.source.id!==ENEMY_REGRIP||change.source.kind!=='basic'||change.source.name!=='Pick Up'||change.data.name!==weapon.name)throw Error('Invalid recovery weapon receipt');return state.map(c=>c.id===actor.id?applyEnemyRegrip(c,weapon.id):c);}
 if(actor.side==='enemy'&&weapon&&(isPublishedReloadWeaponId(weapon.id)||weapon.id===GUARD_CROSSBOW_ID)&&(isReloadAction(id)))throw Error('Use the source-owned Reload action');
 if(id===ENEMY_RELOAD_TWO&&actor.side!=='enemy'||actor.side==='enemy'&&isReloadAction(id)&&weapon&&(!ordinaryEnemyReload(weapon)||weapon.reload!==reloadCost(id)))throw Error('Reload cost or weapon mode does not match');
 if(publishedReloadEquipmentOwner(actor)&&(selection.kind==='shield'?!publishedPhysicalShield(actor):!weapon||publishedPhysicalWeaponHands(actor,weapon.id)!==weaponHands(weapon)))throw Error('Unbound physical NPC equipment');
 if(isReloadAction(id)){
   if(id===RACONTEUR_DEMORALIZE&&(!hasRaconteurReload(actor)||!weapon||!['firearm','crossbow'].includes(weapon.group)))throw Error('Unowned Raconteur Reload');
   if(id===COVERED_RELOAD&&(!hasCoveredReload(actor)||!weapon||!['firearm','crossbow'].includes(weapon.group)))throw Error('Unowned Covered Reload');
   if(!weapon||!weapon.isRanged||weapon.reload!==reloadCost(id)||weapon.loaded!==false||!canReloadWeapon(actor,weapon))throw Error('Reload unavailable');
   return setCombatWeaponLoaded(state,actor.id,weapon.id);
 }
 const next=selection.kind==='item'?changeOrdinaryHeldItem(actor,selection.itemId,id==='basic:draw'):selection.kind==='implement'?equipImplement(actor,id==='basic:draw'):isGripAction(id)?gripChange(actor,weapon,id):weapon?equipWeapon(actor,weapon,id==='basic:draw'):equipShield(actor,id==='basic:draw');
 if(!next)throw Error('Equipment change unavailable');
 return refreshEidolonWeaponLinks(state.map(c=>{
   if(c.id!==actor.id)return c;
   const updated={...c,...next,conditions:selection.kind==='shield'&&id==='basic:stow'?removeCondition(c.conditions,'Shield Raised'):c.conditions};
   return withoutLapsedParries(updated);
 }));
}
const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Json;
export function createEquipmentHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],invocation:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>{
   const context=invocation.action.context,id=context.actionId as EquipmentActionId,f=context.facts;
   if(context.actionId===LIGHTNING_SWAP){
     const ids=f['swap.weaponIds'],shield=f['swap.shield'];
     return Array.isArray(ids)&&ids.every(id=>typeof id==='string')&&typeof shield==='boolean'
       ?planLightningSwap(state,context.actorId,{kind:'swap',weaponIds:ids as string[],shield},geometry)
       :{route:'rejected' as const,reason:'Missing Lightning Swap selection'};
   }
   const selection:EquipmentSelection|null=f['equipment.kind']==='item'&&typeof f['equipment.itemId']==='string'?{kind:'item',itemId:f['equipment.itemId']}:f['equipment.kind']==='implement'?{kind:'implement'}:f['equipment.kind']==='shield'?{kind:'shield'}:f['equipment.kind']==='weapon'&&typeof f['equipment.weaponId']==='string'?{kind:'weapon',weaponId:f['equipment.weaponId'],...(typeof f['equipment.diversionTargetId']==='string'?{diversionTargetId:f['equipment.diversionTargetId']}:{}) ,...(typeof f['equipment.groundItemId']==='string'?{groundItemId:f['equipment.groundItemId']}:{})}:null;
   return selection?planEquipmentAction(state,context.actorId,id,selection,geometry):{route:'rejected' as const,reason:'Missing equipment selection'};
 };
 const driver=createManipulateReactionDriver(geometry,mutate);
 const regenerationKey=staticRegenerationAuthorityKey(geometry?.strike?.regeneration);
 function settle(state:readonly Combatant[],invocation:EffectInvocation,random:RandomSource,resolution:EventResolution,trigger?:RuleEvent):EventResolution{
   const changes=[...resolution.changes??[]],events=[...(trigger?[trigger]:[]),...resolution.events??[]],trace=[...resolution.trace??[]];
   if(resolution.status==='pending')return {...resolution,changes,events,trace,continuation:json({kind:'equipment-window-v1',occurrenceId:invocation.occurrenceId,inner:resolution.continuation,...(regenerationKey?{regenerationKey}:{})})};
   const working=applyChanges([...state],changes,mutate,new Set());
   const context=invocation.action.context;
   const plan=context.actionId===CROSSBOW_ACE_DIVERSION&&typeof context.facts['equipment.weaponId']==='string'
     ?planEquipmentAction(working,context.actorId,'basic:reload',{kind:'weapon',weaponId:context.facts['equipment.weaponId']},geometry):read(working,invocation);
   if(context.actionId===LIGHTNING_SWAP)changes.push({id:invocation.occurrenceId+':flourish',type:'equipment.swap-flourish',entityId:context.actorId,source:swapSource,data:{}});
   if(resolution.status==='disrupted'||plan.route!=='resolver'||!context.instance)return {status:'disrupted',changes,events,trace};
   const actor=working.find(c=>c.id===context.actorId)!;
   const check=actionDisruption(projectCombatConditions(actor),{id:'interact',traits:['manipulate']});
   if(check){
     const result=resolveFlatCheck(check.dc,dieRollerFromRandom(random));
     events.push({id:invocation.occurrenceId+':flat',type:'check.after',transactionId:context.instance.rootId,actorId:actor.id,actionId:context.actionId,targetIds:[],instance:context.instance,data:{kind:'flat',natural:result.natural,dc:result.dc,success:result.success}});
     if(!result.success)return {status:'disrupted',changes,events,trace};
   }
   const reload:StateChange={id:invocation.occurrenceId,type:'equipment.change',entityId:actor.id,source:context.source,data:{actionId:context.actionId,...plan.selection,name:plan.name}};
   changes.push(reload);
   if(context.actionId===RACONTEUR_DEMORALIZE&&geometry&&plan.selection.kind==='weapon'&&plan.selection.diversionTargetId){
     const after=applyEquipmentChange(working,reload),targetId=plan.selection.diversionTargetId;
     const result=raconteurDemoralizeChange(after,actor.id,targetId,geometry.tileMap,invocation.occurrenceId+':demoralize',dieRollerFromRandom(random));
     if(result){changes.push(result.change);events.push({id:result.change.id+':check',type:'check.after',transactionId:context.instance.rootId,actorId:actor.id,actionId:context.actionId,targetIds:[targetId],instance:context.instance,data:{kind:'skill',skill:'intimidation',degree:result.check.degree}});}
   }
   return {status:'continue',changes,events,trace};
 }
 return {type:'equipment.interact',
 validate(state,invocation):RuleIssue[]{
   const plan=read(state,invocation);
   return plan.route==='resolver'?[]:[{code:'unsupported-equipment',ruleId:invocation.action.definition.id,message:plan.reason}];
 },
 begin(state,invocation,random){
   const plan=read(state,invocation),context=invocation.action.context;
   if(plan.route!=='resolver'||!context.instance)throw Error('Equipment action unavailable');
   const trigger:RuleEvent={id:invocation.occurrenceId+':manipulate',type:'action.started',transactionId:context.instance.rootId,actorId:context.actorId,actionId:context.actionId,targetIds:[],instance:context.instance,data:{window:'equipment-manipulate'}};
   // Release is still Manipulate (including Grabbed checks) but specifically does not provoke Manipulate reactions.
   if(isRelease(context.actionId as EquipmentActionId))return settle(state,invocation,random,{status:'continue',changes:[],events:[],trace:[]});
   if(context.actionId===CROSSBOW_ACE_DIVERSION){
     const actor=state.find(c=>c.id===context.actorId)!;
     const target=state.find(c=>plan.selection.kind==='weapon'&&c.id===plan.selection.diversionTargetId);
     if(!geometry||!spokenDiversionEligible(actor,target,geometry.tileMap))throw Error('Diversion target unavailable');
     const result=rollSpokenDiversion(actor,target,dieRollerFromRandom(random));
     const event:RuleEvent={id:invocation.occurrenceId+':diversion-check',type:'check.after',transactionId:context.instance.rootId,actorId:actor.id,actionId:context.actionId,targetIds:[target.id],instance:context.instance,data:result.disrupted?{kind:'diversion',disrupted:true}:{kind:'diversion',natural:result.natural,total:result.total,dc:result.dc,success:result.success}};
     const alert:StateChange={id:invocation.occurrenceId+':diversion-alert',type:'equipment.diversion',entityId:target.id,source:context.source,data:{sourceId:actor.id}};
     const prefix=result.disrupted?[]:[alert],working=result.disrupted?state:applyEquipmentChange(state,alert);
     // Default Create a Diversion rule: become observed just before Interact.
     // Never invent lingering Hidden after reloading.
     const next=settle(working,invocation,random,driver.open(working,invocation.action,trigger,random).resolution as EventResolution,trigger);
     return {...next,changes:[...prefix,...next.changes??[]],events:[event,...next.events??[]]};
   }
   if(isCoverReload(context.actionId)){
     // Cover is the first subordinate action: it survives a disrupted reload,
     // and is already active during Reactive Strike's attack roll.
     const cover:StateChange={id:invocation.occurrenceId+':cover',type:'equipment.cover',entityId:context.actorId,source:context.source,data:{}};
     const working=applyEquipmentChange(state,cover);
     const result=settle(working,invocation,random,driver.open(working,invocation.action,trigger,random).resolution as EventResolution,trigger);
     return {...result,changes:[cover,...result.changes??[]]};
   }
   return settle(state,invocation,random,driver.open(state,invocation.action,trigger,random).resolution as EventResolution,trigger);
 },
 resume(state,invocation,value,decision:ReactionDecision,random){
   const saved=value as unknown as {kind:string;occurrenceId:string;inner:Json;regenerationKey?:string};
   if(saved?.kind!=='equipment-window-v1'||saved.occurrenceId!==invocation.occurrenceId||saved.regenerationKey!==regenerationKey)throw Error('Invalid equipment continuation or regeneration authority');
   const issue=nativeRegenerationIssue(state,geometry?.encounter.id,geometry?.strike?.regeneration);if(issue)throw Error(issue);
   return settle(state,invocation,random,driver.resume(state,invocation.action,saved.inner,decision,random).resolution as EventResolution);
 }};
}
