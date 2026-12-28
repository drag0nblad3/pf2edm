import {CLEAR_MISFIRE,POUR_BOMB,SWITCH_FORM} from '../combat/loadedShot';
import {RETRIEVE_ITEM,beltSpent,canRetrieve} from './retrievalBelt';
import {withHood,wornHood} from '../imports/wornItemModifiers';
import {switchWeaponForm} from '../traits/combinationWeapons';
import {SHIFT_WEAPON,shiftWeapon} from '../../shiftingWeapon';
import {clearMisfire,pourBomb,pourBombIssue} from './weaponMisfire';
import {gearAbsorbed} from './battleFormState';
import {changeModularWeaponMode,modularPhysicalDamageTypes,type ModularDamageType} from '../../weaponEquipmentFacts';
import {NPC_POCKET_ROUND,npcPocketDraw} from './publishedNpcDoses';
import {roundUseIssue} from './abilityResources';
import {PICKUP_ITEM,RELEASE_ITEM} from './unattendedItemIdentity';
import {planLooseItem,type LooseItemSelection} from './unattendedItems';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {RELOADING_CASCADE,reloadingCascadeSource,volatileSparkFirearm} from './magusVolatileSpark';
import {activeClassStance} from '../../earlyClassFeatures';
import {TWISTING_TREE_REGRIP,TWISTING_TREE,twistingTreeRegripOwner,twistingTreeGrip} from './magusTwistingTree';
import {abilitySpendEffect} from './abilityResources';
import {familiarAid,spendFamiliarAid} from './familiarAid';
import {ammunitionTracked,playerAmmunitionIssue} from './playerAmmunition';
import { changeOrdinaryHeldItem } from '../../combatCarriedItems';
import {CLEAR_PATH,hasClearPath,clearPathEligible} from './gunslingerClearPath';
export {CLEAR_PATH,hasClearPath} from './gunslingerClearPath';
import {THOUGHTFUL_RELOAD,hasThoughtfulReload,thoughtfulRecallEligible,type ThoughtfulRecallSelection} from './gunslingerThoughtfulReload';
export {THOUGHTFUL_RELOAD,hasThoughtfulReload} from './gunslingerThoughtfulReload';
import {ownsClassChoice} from '../imports/classChoiceAuthority';
import {encounterHideShelter,hideObservers} from './combatHide';
import {manipulateThreats} from './manipulateReactionDriver';
export {manipulateThreats,createManipulateReactionDriver} from './manipulateReactionDriver';
import {isPublishedReloadWeaponId,publishedReloadEquipmentOwner,publishedPhysicalWeaponHands,publishedPhysicalShield} from './publishedReloadStock';
import {setCombatWeaponLoaded} from './weaponReadiness';
import {ownedPublishedRangedAuthority} from './strikeTraitAdmission';
import type {WeaponAttack} from '../../../types/pf2e';
import {GUARD_CROSSBOW_ID} from './guardWeapons';
import {PICKUP_PHYSICAL} from './physicalGroundIdentity';
import {planPhysicalPickup,applyPhysicalPickup,type PickupEvidence} from './physicalGroundInventory';
import { equipImplement } from './thaumaturge';
import {refreshEidolonWeaponLinks} from '../imports/eidolonWeaponLink';
import { strikePilotIssues } from './atomicStrike';
import type { Combatant } from '../../../types/pf2e';
import type { ActionDefinition, StateChange } from '../core/contracts';
import { weaponHands, canReloadWeapon, equipWeapon, equipShield, changeWeaponGrip, weaponGripTraits, withoutLapsedParries } from '../../playerRules';
import { hasCondition, removeCondition, getEffectiveAC } from '../../combatEngine';
import { combatActionRestrictions } from './combatConditionProjection';
import {occupiedSquareKeys,tileKey} from '../combat/gridGeometry';
import {spokenDiversionEligible,diversionHistoryCondition} from './createDiversion';
import {RACONTEUR_DEMORALIZE,hasRaconteurReload,raconteurTargetEligible,applyRaconteurDemoralizeChange} from './gunslingerReloadDemoralize';
export {RACONTEUR_DEMORALIZE,hasRaconteurReload} from './gunslingerReloadDemoralize';
import type { GroundGeometry } from './groundMovement';
import {ENEMY_RELOAD_TWO,ENEMY_REGRIP,ordinaryEnemyReload,enemyReloadRequest,enemyRegripWeapon,applyEnemyRegrip} from './enemyEquipmentRecovery';
export {enemyReloadRequest} from './enemyEquipmentRecovery';

export const COVERED_RELOAD='actions:gBhWEy3ToxQeCLQm' as const;
export const hasCoveredReload=(actor:Combatant)=>actor.side==='pc'&&actor.className==='Gunslinger'&&!actor.masterCombatantId&&ownsClassChoice(actor,{className:'Gunslinger',level:1,parentId:'class-features:LDqVxLKrwEqSegiu',choiceId:'class-features:QWXvksGJhOjXbBqi',action:{id:COVERED_RELOAD,cost:1}});
export const CROSSBOW_ACE_COVER='activity:crossbow-ace-cover' as const;
export const CROSSBOW_ACE_DIVERSION='activity:crossbow-ace-diversion' as const;
const isCrossbowAce=(id:string)=>id===CROSSBOW_ACE_COVER||id===CROSSBOW_ACE_DIVERSION;
export const isCoverReload=(id:string)=>id===CROSSBOW_ACE_COVER||id===COVERED_RELOAD;
const isReloadAction=(id:string)=>id===RELOADING_CASCADE||id==='basic:reload'||id===ENEMY_RELOAD_TWO||isCrossbowAce(id)||id===COVERED_RELOAD||id===RACONTEUR_DEMORALIZE||id===THOUGHTFUL_RELOAD||id===CLEAR_PATH;
const reloadCost=(id:string)=>id===ENEMY_RELOAD_TWO||id===POUR_BOMB?2:1;
/** Ordinary reload-2 weapons take separate Interacts, which can span turns.
 * Leave enemy atomic reloads and reload-1 feat activities unchanged. */
export function usesStepReload(actor:Combatant,w:WeaponAttack):boolean{
 return actor.side==='pc'&&w.reload===2&&ownedPublishedRangedAuthority(actor,w);
}
const stepReload=(id:string,actor:Combatant,w:WeaponAttack)=>id==='basic:reload'&&usesStepReload(actor,w);
const validReloadProgress=(w:WeaponAttack)=>w.reloadProgress===undefined||w.reloadProgress===0||w.reloadProgress===1;
export const modularModeActionIds=modularPhysicalDamageTypes.map(t=>`basic:modular-${t}` as const);
const modularMode=(id:string):ModularDamageType|undefined=>modularPhysicalDamageTypes.find(t=>id===`basic:modular-${t}`);
/** Interact to pull a worn item's hood up, or back down. */
export const HOOD_ACTION='basic:hood' as const;
export {RETRIEVE_ITEM};
export const equipmentActionIds=[HOOD_ACTION,RETRIEVE_ITEM,SWITCH_FORM,SHIFT_WEAPON,...modularModeActionIds,RELOADING_CASCADE,CLEAR_PATH,THOUGHTFUL_RELOAD,RACONTEUR_DEMORALIZE,COVERED_RELOAD,CROSSBOW_ACE_COVER,CROSSBOW_ACE_DIVERSION,'basic:draw','basic:stow','basic:reload',ENEMY_RELOAD_TWO,ENEMY_REGRIP,'basic:grip-two','basic:grip-one','basic:release-grip',TWISTING_TREE_REGRIP,PICKUP_PHYSICAL,PICKUP_ITEM,RELEASE_ITEM,CLEAR_MISFIRE,POUR_BOMB] as const;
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
export type EquipmentSelection=LooseItemSelection|{kind:'shield'}|{kind:'implement'}|{kind:'item';itemId:string}|{kind:'weapon';weaponId:string;diversionTargetId?:string;diversionTargetIds?:string[];diversionMode?:'demoralize'|'diversion';coverMode?:'cover'|'hide';recall?:ThoughtfulRecallSelection;shoveTargetId?:string;bombId?:string;form?:string;groundItemId?:string;pickup?:PickupEvidence};
/** The previous single-observer request remains valid; ambiguous mixed forms do not. */
export function raconteurObservers(selection:Extract<EquipmentSelection,{kind:'weapon'}>):string[]{
 if(selection.diversionTargetIds!==undefined)return selection.diversionTargetId===undefined&&Array.isArray(selection.diversionTargetIds)&&selection.diversionTargetIds.every(id=>typeof id==='string'&&id.length>0)?selection.diversionTargetIds:[];
 return selection.diversionTargetId?[selection.diversionTargetId]:[];
}
const label=(id:EquipmentActionId)=>id===HOOD_ACTION?'Pull Hood Up or Down':id===RETRIEVE_ITEM?'Retrieve Item':id===CLEAR_MISFIRE?'Clear Misfire':id===POUR_BOMB?'Pour Bomb':id===SWITCH_FORM?'Switch Weapon Form':id===SHIFT_WEAPON?'Shift Weapon':modularMode(id)?'Change modular weapon to '+modularMode(id):id===PICKUP_ITEM?'Pick Up Item':id===RELEASE_ITEM?'Release Item':id===TWISTING_TREE_REGRIP?'Twisting Tree: Regrip':id===RELOADING_CASCADE?'Reloading Cascade':id===CLEAR_PATH?'Clear a Path':id===THOUGHTFUL_RELOAD?'Thoughtful Reload':id===RACONTEUR_DEMORALIZE?"Raconteur's Reload":id===COVERED_RELOAD?'Covered Reload':id===CROSSBOW_ACE_DIVERSION?'Crossbow Ace (Spoken Diversion)':id===CROSSBOW_ACE_COVER?'Crossbow Ace (Take Cover)':id===PICKUP_PHYSICAL||id===ENEMY_REGRIP?'Pick Up':id==='basic:draw'?'Draw':id==='basic:stow'?'Stow':isReloadAction(id)?'Reload':id==='basic:grip-two'?'Grip with two hands':id==='basic:grip-one'?'Grip with one hand':'Release one hand';
export const isGripAction=(id:EquipmentActionId)=>id===TWISTING_TREE_REGRIP||id==='basic:grip-two'||id==='basic:grip-one'||id==='basic:release-grip';
export const isRelease=(id:EquipmentActionId)=>id==='basic:release-grip'||id===RELEASE_ITEM;
function gripChange(actor:Combatant,weapon:Combatant['weapons'][number]|undefined,id:EquipmentActionId){
 if(!weapon)return null;
 if(id===TWISTING_TREE_REGRIP)return twistingTreeRegripOwner(actor)&&twistingTreeGrip(actor,weapon)===1?changeWeaponGrip(actor,weapon,2):null;
 const grip=weaponGripTraits(weapon),paidShortening=grip.fatalAim||grip.lengthMode;
 if(id==='basic:grip-one'&&!paidShortening||id==='basic:release-grip'&&paidShortening)return null;
 return changeWeaponGrip(actor,weapon,id==='basic:grip-two'?2:1);
}
const source=(id:EquipmentActionId)=>id===RELOADING_CASCADE?reloadingCascadeSource:({id,kind:id===TWISTING_TREE_REGRIP||id===THOUGHTFUL_RELOAD||id===CLEAR_PATH?'class' as const:isCrossbowAce(id)||id===COVERED_RELOAD||id===RACONTEUR_DEMORALIZE?'feat' as const:'basic' as const,name:label(id)});
const definition=(id:EquipmentActionId):ActionDefinition=>({
 id,source:source(id),automation:'automated',traits:{action:[{id:'manipulate'},...(id===RELOADING_CASCADE?[{id:'stance'}]:[])]},
 costs:isRelease(id)||id===RETRIEVE_ITEM||id===TWISTING_TREE_REGRIP?[]:[{id:id+':action',resource:'actions',amount:reloadCost(id)}],target:{min:0,max:0,kind:'self'},
 effects:[...(id===TWISTING_TREE_REGRIP?[abilitySpendEffect(id+':frequency',TWISTING_TREE+':regrip',{kind:'scope',scope:'round',limit:1})]:[]),...(id===RELOADING_CASCADE?[{id:id+':stance',type:'stance.enter',data:{stanceId:id}}]:[]),{id:id+':effect',type:'equipment.interact',data:{}}]
});
import {LIGHTNING_SWAP,lightningSwapLoadout,lightningSwapAcquired} from './lightningSwapEquipment';
export {LIGHTNING_SWAP,lightningSwapLoadout,lightningSwapAcquired,planLightningSwap,lightningSwapChoices,lightningSwapRequest,type LightningSwapSelection} from './lightningSwapEquipment';
export const swapSource={id:LIGHTNING_SWAP,kind:'feat' as const,name:'Lightning Swap'};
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
 if(gearAbsorbed(actor)||combatActionRestrictions(actor,{id:'interact',traits:['manipulate']}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))
   return {route:'rejected',reason:'Actor cannot voluntarily Interact'};
 if(id===PICKUP_ITEM||id===RELEASE_ITEM){
  const loose=requested.kind==='ground-item'&&planLooseItem(actor,id,requested,geometry);
  if(!loose||!geometry)return {route:'rejected',reason:'Unattended item unavailable or hands full'};
  if(id===PICKUP_ITEM&&manipulateThreats(state,actor,geometry).some(({reactor,weapon})=>!geometry.strike||strikePilotIssues(state,reactor.id,actor.id,weapon.id,geometry.strike,'reaction',0).length))return {route:'rejected',reason:'Unsupported Manipulate reaction'};
  return {route:'resolver',...loose};
 }
 if(id===RETRIEVE_ITEM)return canRetrieve(actor,requested as {kind:string})||requested.kind==='item'&&npcPocketDraw(actor,requested.itemId)?planEquipmentAction(state,actorId,'basic:draw',requested,geometry):{route:'rejected',reason:'Nothing in an invested retrieval belt or hidden pocket can be retrieved now'};
 const hood=id===HOOD_ACTION&&requested.kind==='item'?wornHood(actor):undefined;
 if(id===HOOD_ACTION&&(!hood||requested.kind!=='item'||requested.itemId!==hood.id))return {route:'rejected',reason:'Requires a worn item with a hood'};
 if(requested.kind==='ground-item')return {route:'rejected',reason:'Unattended item requires Pick Up or Release'};
 const selection=id===PICKUP_PHYSICAL?requested.kind==='weapon'&&planPhysicalPickup(actor,requested.weaponId,requested.groundItemId,geometry):requested;
 if(!selection)return {route:'rejected',reason:'Physical pickup unavailable'};
 const weapon=selection.kind==='weapon'?actor.weapons.find(w=>w.id===selection.weaponId):undefined;
 if(id==='basic:draw'&&selection.kind==='item'&&npcPocketDraw(actor,selection.itemId)&&(!geometry?.strike||roundUseIssue(actor,NPC_POCKET_ROUND,{encounterId:geometry.encounter.id,round:geometry.strike.round})))return {route:'rejected',reason:'Hidden Pockets already used this round'};
 if(selection.kind==='item'&&!hood&&(id!=='basic:draw'&&id!=='basic:stow'||!changeOrdinaryHeldItem(actor,selection.itemId,id==='basic:draw')))return {route:'rejected',reason:'Ordinary equipment cannot be drawn or stowed.'};
 if(selection.kind==='weapon'&&!weapon||selection.kind==='shield'&&!actor.shield)return {route:'rejected',reason:'Selected equipment is unavailable'};
 if(actor.side==='enemy'&&weapon&&(isPublishedReloadWeaponId(weapon.id)||weapon.id===GUARD_CROSSBOW_ID)&&(isReloadAction(id)))return {route:'rejected',reason:'Use the source-owned Reload action'};
 if(id===ENEMY_RELOAD_TWO&&actor.side!=='enemy'||actor.side==='enemy'&&isReloadAction(id)&&weapon&&(!ordinaryEnemyReload(weapon)||weapon.reload!==reloadCost(id)))return {route:'rejected',reason:'Reload cost or weapon mode does not match'};
 if(id!==PICKUP_PHYSICAL&&publishedReloadEquipmentOwner(actor)&&(selection.kind==='shield'?!publishedPhysicalShield(actor):!weapon||publishedPhysicalWeaponHands(actor,weapon.id)!==weaponHands(weapon)))return {route:'rejected',reason:'Unbound physical NPC equipment'};
 if(isCrossbowAce(id)&&(!geometry||!hasCrossbowAce(actor)||!weapon||weapon.group!=='crossbow'||weapon.reload!==1||weapon.loaded!==false||!actor.heldWeaponHands||!canReloadWeapon(actor,weapon)))return {route:'rejected',reason:'Requires Crossbow Ace and held unloaded reload-1 crossbow'};
 if(id===RACONTEUR_DEMORALIZE){
   if(!geometry?.strike||geometry.strike.turnOwnerId!==actor.id||!weapon||!['firearm','crossbow'].includes(weapon.group)||requested.kind!=='weapon'||!hasRaconteurReload(actor))return {route:'rejected',reason:'Requires Pistolero and a reloadable firearm or crossbow'};
   const ids=raconteurObservers(requested);
   if(requested.diversionMode==='diversion'){
     if(!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!spokenDiversionEligible(actor,state.find(c=>c.id===id),geometry.tileMap)))return {route:'rejected',reason:'Select eligible distracting-words observers'};
   }else if(requested.diversionMode!==undefined&&requested.diversionMode!=='demoralize'||requested.diversionTargetIds!==undefined||!raconteurTargetEligible(state,actor,state.find(c=>c.id===requested.diversionTargetId),geometry.tileMap))return {route:'rejected',reason:'Select one eligible Demoralize target'};
 }
 if(id===CLEAR_PATH&&(!weapon||requested.kind!=='weapon'||typeof requested.shoveTargetId!=='string'||!clearPathEligible(state,actor.id,requested.shoveTargetId,weapon.id,geometry?.strike)))return {route:'rejected',reason:'Requires Vanguard, a legal Shove target and a wielded two-handed unloaded firearm or crossbow'};
 if(requested.kind==='weapon'&&requested.shoveTargetId!==undefined&&id!==CLEAR_PATH)return {route:'rejected',reason:'Unexpected Shove target'};
 if(id===THOUGHTFUL_RELOAD&&(!weapon||!weapon.isRanged||weapon.reload!==1||!['firearm','crossbow'].includes(weapon.group)||requested.kind!=='weapon'||!requested.recall||!thoughtfulRecallEligible(state,actor.id,requested.recall,geometry?.strike)))return {route:'rejected',reason:'Requires owned Thoughtful Reload and eligible Recall Knowledge selection'};
 if(requested.kind==='weapon'&&requested.recall!==undefined&&id!==THOUGHTFUL_RELOAD)return {route:'rejected',reason:'Unexpected Recall Knowledge selection'};
 if(id===RELOADING_CASCADE&&(!geometry?.strike||geometry.strike.turnOwnerId!==actor.id||!weapon||!volatileSparkFirearm(actor,weapon)||weapon.reload!==1||weapon.loaded!==false))return {route:'rejected',reason:'Requires Volatile Spark and an unloaded held reload-1 firearm on your turn'};
 if(id===COVERED_RELOAD&&(!geometry||geometry.strike?.turnOwnerId!==actor.id||!hasCoveredReload(actor)||!weapon||!['firearm','crossbow'].includes(weapon.group)||weapon.reload!==1||weapon.loaded!==false||!actor.heldWeaponHands||!canReloadWeapon(actor,weapon)))return {route:'rejected',reason:'Requires Sniper Covered Reload and held unloaded reload-1 firearm or crossbow'};
 const hide=id===COVERED_RELOAD&&requested.kind==='weapon'&&requested.coverMode==='hide';
 if(requested.kind==='weapon'&&requested.coverMode!==undefined&&(id!==COVERED_RELOAD||!['cover','hide'].includes(requested.coverMode)))return {route:'rejected',reason:'Invalid Covered Reload option'};
 if(hide){
   if(!geometry?.strike||!Number.isFinite(actor.skills?.stealth)||combatActionRestrictions(actor,{id:'hide',traits:['secret','skill']}).length||!hideObservers(state,actor,encounterHideShelter(state,actor,geometry.strike)).length)return {route:'rejected',reason:'Hide requires cover or concealment from an observer'};
   if(manipulateThreats(state,actor,geometry).length)return {route:'rejected',reason:'Hide + Reload currently requires a safe Interact'};
 }else if(isCoverReload(id)&&(!geometry||!canTakeCoverForCrossbow(state,actor,geometry)))return {route:'rejected',reason:'Requires a valid Take Cover position'};
 if(id===CROSSBOW_ACE_DIVERSION&&(!geometry||selection.kind!=='weapon'||!('diversionTargetId' in selection)||!spokenDiversionEligible(actor,state.find(c=>c.id===selection.diversionTargetId),geometry.tileMap)))return {route:'rejected',reason:'Select an opponent who can hear and understand your distracting words'};
 if(id===ENEMY_REGRIP){if(!weapon||enemyRegripWeapon(actor)?.id!==weapon.id||geometry?.strike?.turnOwnerId!==actor.id)return {route:'rejected',reason:'Unbound abstract enemy weapon recovery'};}
 else if(selection.kind!=='item'&&!actor.heldWeaponHands&&!(actor.side==='enemy'&&isReloadAction(id)&&weapon?.reload===reloadCost(id)&&!publishedReloadEquipmentOwner(actor)))return id==='basic:reload'&&weapon&&weapon.isRanged&&weapon.loaded===false&&weapon.reload>0?{route:'legacy',reason:'Legacy save without explicit hand state'}:{route:'rejected',reason:'Explicit held equipment state is required'};
 if(id===CLEAR_MISFIRE){
   if(!clearMisfire(actor,weapon))return {route:'rejected',reason:'Requires a held weapon that has misfired'};
 }else if(id===SWITCH_FORM){
   if(!weapon||!switchWeaponForm(actor,weapon.id))return {route:'rejected',reason:'Requires a wielded combination weapon'};
 }else if(id===SHIFT_WEAPON){
   if(!weapon||requested.kind!=='weapon'||!shiftWeapon(actor,weapon.id,requested.form))return {route:'rejected',reason:'Requires a wielded shifting weapon and another melee weapon that takes the same number of hands'};
 }else if(id===POUR_BOMB){
   const issue=pourBombIssue(actor,weapon,requested.kind==='weapon'?requested.bombId:undefined);if(issue)return {route:'rejected',reason:issue};
 }else if(modularMode(id)){
   if(geometry?.strike?.turnOwnerId!==actor.id||!changeModularWeaponMode(actor,weapon,modularMode(id)!))return {route:'rejected',reason:'Requires a wielded owned modular weapon and another damage mode'};
 }else if(id===ENEMY_REGRIP){/* admission above; shared Manipulate window below */}
 else if(isGripAction(id)){
   if(id===TWISTING_TREE_REGRIP&&geometry?.strike?.turnOwnerId!==actor.id)return {route:'rejected',reason:'Twisting Tree requires your own turn'};
   if(!gripChange(actor,weapon,id))return {route:'rejected',reason:'Grip change unavailable'};
 }else if(isReloadAction(id)){
   if(!weapon||!weapon.isRanged||weapon.loaded!==false||!canReloadWeapon(actor,weapon)||weapon.reload<1)
     return {route:'rejected',reason:'Requires a held unloaded weapon and available hands'};
   if(stepReload(id,actor,weapon)){if(!validReloadProgress(weapon))return {route:'rejected',reason:'Invalid reload progress'};}
   else if(weapon.reload!==reloadCost(id))return {route:'legacy',reason:'Multi-action reload not migrated'};
   {const ammo=playerAmmunitionIssue(actor,weapon,ammunitionTracked(geometry?.strike?.encounter??geometry?.encounter));if(ammo)return {route:'rejected',reason:ammo};}
 }else if(id!==PICKUP_PHYSICAL&&!hood&&!(selection.kind==='item'?changeOrdinaryHeldItem(actor,selection.itemId,id==='basic:draw'):selection.kind==='implement'?equipImplement(actor,id==='basic:draw'):weapon?equipWeapon(actor,weapon,id==='basic:draw'):equipShield(actor,id==='basic:draw')))
   return {route:'rejected',reason:'Equipment cannot be drawn or stowed with current hands'};
 if(!geometry)return {route:'rejected',reason:'Encounter geometry is required'};
 const threats=isRelease(id)?[]:manipulateThreats(state,actor,geometry);
 if(threats.length&&(!geometry.strike||threats.some(({reactor,weapon})=>strikePilotIssues(state,reactor.id,actor.id,weapon.id,geometry.strike!,'reaction',0).length)))
   return {route:selection.kind==='item'||isCrossbowAce(id)||id===COVERED_RELOAD||id===RACONTEUR_DEMORALIZE||id===THOUGHTFUL_RELOAD||id===CLEAR_PATH||id===PICKUP_PHYSICAL||id===RELOADING_CASCADE||id===TWISTING_TREE_REGRIP||id===SHIFT_WEAPON||modularMode(id)?'rejected':'legacy',reason:'Unsupported Manipulate reaction'};
 return {route:'resolver',selection,name:hood?hood.name:selection.kind==='item'?actor.carriedItems!.find(i=>i.id===selection.itemId)!.name:selection.kind==='implement'?actor.thaumaturgeImplement+' implement':weapon?.name??actor.shield!.name};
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
   const aid=familiarAid(state,state.find(c=>c.id===sourceId)!,'deception');
   const paid=aid?spendFamiliarAid(state,aid.aider.id,aid.ability.id):state;
   return settleCombatConditionGrants(paid,actor.id,[diversionHistoryCondition(sourceId)]);
 }
 if(change.type==='equipment.cover')return settleCombatConditionGrants(state,actor.id,[{name:'Taking Cover'}]);
 const id=change.data.actionId as EquipmentActionId;
 if(!equipmentActionIds.includes(id))throw Error('Unknown equipment action');
 if(id===RETRIEVE_ITEM){
   const belt=canRetrieve(actor,change.data as {kind:string});
   if(!belt&&!npcPocketDraw(actor,change.data.itemId))throw Error('Nothing to retrieve from the belt or a pocket');
   return applyEquipmentChange(state,{...change,data:{...change.data,actionId:'basic:draw'}}).map(c=>c.id===actor.id&&belt?beltSpent(c):c);
 }
 if(id===HOOD_ACTION){
   if(change.data.itemId!==wornHood(actor)?.id)throw Error('No hood to pull up or down');
   return state.map(c=>c.id===actor.id?withHood(c,c.wornSkillState?.hoodUp!==true):c);
 }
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
 if(id===CLEAR_MISFIRE){
   const cleared=clearMisfire(actor,weapon);if(!cleared)throw Error('No misfire to clear');
   return state.map(c=>c.id===actor.id?cleared:c);
 }
 if(id===SWITCH_FORM){
   const next=weapon&&switchWeaponForm(actor,weapon.id);if(!next)throw Error('No combination weapon to change');
   return refreshEidolonWeaponLinks(state.map(c=>c.id===actor.id?withoutLapsedParries({...c,...next}):c));
 }
 if(id===SHIFT_WEAPON){
   const next=weapon&&shiftWeapon(actor,weapon.id,change.data.form);if(!next)throw Error('No shifting weapon to change');
   return refreshEidolonWeaponLinks(state.map(c=>c.id===actor.id?withoutLapsedParries({...c,...next}):c));
 }
 if(id===POUR_BOMB){
   if(!weapon||typeof change.data.bombId!=='string')throw Error('Invalid bomb selection');
   const poured=pourBomb(actor,weapon.id,change.data.bombId);
   return state.map(c=>c.id===actor.id?poured:c);
 }
 if(isReloadAction(id)){
   if(id===RELOADING_CASCADE&&(!weapon||!volatileSparkFirearm(actor,weapon)||activeClassStance(actor)!=='Arcane Cascade'||change.source.id!==RELOADING_CASCADE))throw Error('Reloading Cascade requires owned firearm and entered stance');
   if(id===CLEAR_PATH&&(!hasClearPath(actor)||!weapon||weaponHands(weapon)!==2||!['firearm','crossbow'].includes(weapon.group)))throw Error('Unowned Clear a Path');
   if(id===THOUGHTFUL_RELOAD&&(!hasThoughtfulReload(actor)||!weapon||!['firearm','crossbow'].includes(weapon.group)))throw Error('Unowned Thoughtful Reload');
   if(id===RACONTEUR_DEMORALIZE&&(!hasRaconteurReload(actor)||!weapon||!['firearm','crossbow'].includes(weapon.group)))throw Error('Unowned Raconteur Reload');
   if(id===COVERED_RELOAD&&(!hasCoveredReload(actor)||!weapon||!['firearm','crossbow'].includes(weapon.group)))throw Error('Unowned Covered Reload');
   if(!weapon||!weapon.isRanged||weapon.loaded!==false||!canReloadWeapon(actor,weapon))throw Error('Reload unavailable');
   if(stepReload(id,actor,weapon)){
    if(!validReloadProgress(weapon))throw Error('Invalid reload progress');
    if(!weapon.reloadProgress)return state.map(c=>c.id===actor.id?{...c,weapons:c.weapons.map(w=>w.id===weapon.id?{...w,reloadProgress:1}:w)}:c);
   }else if(weapon.reload!==reloadCost(id))throw Error('Reload cost or weapon mode does not match');
   return setCombatWeaponLoaded(state,actor.id,weapon.id);
 }
 if(modularMode(id)){
   if(change.source.id!==id||change.source.kind!=='basic'||change.source.name!==label(id))throw Error('Invalid modular weapon receipt');
   const next=changeModularWeaponMode(actor,weapon,modularMode(id)!);
   if(!next)throw Error('Modular weapon mode unavailable');
   return refreshEidolonWeaponLinks(state.map(c=>c.id===actor.id?{...c,...next}:c));
 }
 const next=selection.kind==='item'?changeOrdinaryHeldItem(actor,selection.itemId,id==='basic:draw'):selection.kind==='implement'?equipImplement(actor,id==='basic:draw'):isGripAction(id)?gripChange(actor,weapon,id):weapon?equipWeapon(actor,weapon,id==='basic:draw'):equipShield(actor,id==='basic:draw');
 if(!next)throw Error('Equipment change unavailable');
 return refreshEidolonWeaponLinks(state.map(c=>{
   if(c.id!==actor.id)return c;
   const updated={...c,...next,conditions:selection.kind==='shield'&&id==='basic:stow'?removeCondition(c.conditions,'Shield Raised'):c.conditions};
   return withoutLapsedParries(updated);
 }));
}
