import {verifiedTemplateModifier} from '../core/creatureTemplate';
import {meleeReachFt} from '../combat/sizeEffects';
import type {Combatant,GridTile,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest} from '../core/contracts';
import {weaponReadyEffect} from './weaponReadiness';
import type {AbilityClock} from './abilityResources';
import {enemyAmmoHistoryIssue,recordEnemyAmmoHistory,npcStockKey,npcCombatStock} from './npcCombatInventory';
import {combatActionRestrictions} from './combatConditionProjection';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {checkCreatureLine} from '../combat/visibility';
import {hasActionGrant} from '../imports/actionGrants';
import {canOfferReaction,weaponReady} from '../../playerRules';
import {withinCreatureReach} from '../combat/gridGeometry';

export const guardRootId='pathfinder-npc-core:Aktz95gNNzfAiTzk';
export const GUARD_CROSSBOW_ID='G5iBcxxzOecJApLi';
export const GUARD_RELOAD='creature:guard-reload-crossbow';
const key=()=>npcStockKey('bolt');
const quantity=npcCombatStock.bolt.quantity;
const source={id:GUARD_RELOAD,kind:'creature' as const,name:'Reload Crossbow'};
export function reviewedGuardCrossbow(actor:Combatant):WeaponAttack|undefined{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||root?.parentId!==guardRootId||root.revision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'||root.actorId!==actor.id||root.placementId!==actor.sourceEnemyId)return;
 const weapons=actor.weapons.filter(w=>w.id===GUARD_CROSSBOW_ID);
 if(weapons.length!==1)return;
 const w=weapons[0],delta=w.attackBonus-6;
 if(w.name!=='Crossbow'||!w.isRanged||w.rangeIncrementFt!==120||w.reachFt!==5||w.reload!==1||w.damageType!=='piercing'||w.damageDice!==1||w.damageDie!==8||
 verifiedTemplateModifier(actor.effectiveCreatureTemplate,delta)===undefined||w.damageBonus!==delta||w.traits.length!==1||!['reload-1','reload 1'].includes(w.traits[0])||
 w.propertyRunes.length||w.attackEffects?.length||w.damageComponents?.length!==1||w.damageComponents[0].formula!=='1d8'||w.damageComponents[0].type!=='piercing'||w.damageComponents[0].category)return;
 return w;
}
export function guardBoltIssue(actor:Combatant,clock:AbilityClock):string|undefined{
 if(!reviewedGuardCrossbow(actor))return 'Exact Guard Crossbow source unavailable';
 return enemyAmmoHistoryIssue(actor,key(),quantity,clock);
}
export function guardReloadIssue(actor:Combatant,state:readonly Combatant[],clock:AbilityClock,tiles:Map<string,GridTile>):string|undefined{
 if(reviewedGuardCrossbow(actor)?.loaded!==false)return 'Requires unloaded Crossbow';
 if(combatActionRestrictions(actor,{id:'interact',traits:['manipulate']}).length||actor.conditions.some(c=>['Grabbed','Confused','Fleeing','Controlled','Disarmed'].includes(c.name)))return 'Cannot safely reload';
 if(reactiveStrikeCandidates(actor,actor,state,'manipulate',(r,p)=>!checkCreatureLine(r,{...actor,...p},tiles).blocked).length)return 'Reload reaction not migrated';
 return guardBoltIssue(actor,clock);
}
/** Same bounded ranged reaction policy as ordinary native Strike. */
export function npcRangedThreat(actor:Combatant,state:readonly Combatant[],tiles:Map<string,GridTile>):boolean{
 // Do not suppress a reserved player reaction when deciding whether the
 // native route supports it. Only genuinely out-of-reach reactors are excluded.
 return state.some(c=>(c.side==='enemy')!==(actor.side==='enemy')&&hasActionGrant(c,'reaction:reactive-strike')&&canOfferReaction(c)&&
  !checkCreatureLine(c,actor,tiles).blocked&&c.weapons.some(w=>!w.isRanged&&weaponReady(c,w)&&withinCreatureReach(c,actor,meleeReachFt(c,w))));
}
export const guardReloadDefinition:ActionDefinition={id:GUARD_RELOAD,source,automation:'automated',traits:{action:[{id:'manipulate'}]},costs:[{id:GUARD_RELOAD+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[weaponReadyEffect(GUARD_RELOAD+':effect')]};
export function guardReloadRequest(id:string,actorId:string):ActionRequest{return {id,actorId,actionId:GUARD_RELOAD,targetIds:[]};}
/** A Strike empties the chamber; the legacy ledger is not an ammunition limit. */
export function spendGuardBolt(actor:Combatant,clock:AbilityClock):Combatant{
 if(reviewedGuardCrossbow(actor)?.loaded!==true||guardBoltIssue(actor,clock))throw Error('No carried loaded Guard bolt');
 return {...actor,abilityResources:recordEnemyAmmoHistory(actor,key(),quantity,clock),weapons:actor.weapons.map(w=>w.id===GUARD_CROSSBOW_ID?{...w,loaded:false}:w)};
}
