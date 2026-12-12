import {reservoirRefillRequest,reservoirWeapon,reservoirRefillIssue} from './strikeAffliction';
import type {Combatant,ConditionInstance,GridTile} from '../../../types/pf2e';
import type {ActionRequest} from '../core/contracts';
import {normalizeTraits} from '../traits/traitRegistry';
import {isPublishedReloadWeaponId,publishedReloadRequest,publishedReloadEquipmentOwner} from './publishedReloadStock';
import {GUARD_CROSSBOW_ID,guardReloadRequest,npcRangedThreat} from './guardWeapons';
import {isReviewedThrownWeaponId} from './dockhandBottle';
import {combatActionRestrictions} from './combatConditionProjection';

export const ENEMY_RELOAD_TWO='basic:enemy-reload-two' as const;
export const ENEMY_REGRIP='basic:enemy-regrip' as const;
/** Ordinary reload must not stand in for a distinct weapon-loading mode. */
export function ordinaryEnemyReload(w:Combatant['weapons'][number]):boolean{
 const traits=normalizeTraits(w.traits,'weapon');
 return w.isRanged&&[1,2].includes(w.reload)&&!traits.conflicts.length&&!traits.inputs.some(t=>
  ['capacity','double-barrel','repeating','thrown'].includes(t.id)||
  t.id==='reload'&&(t.status!=='recognized'||t.parameter?.kind!=='count'||t.parameter.value!==w.reload));
}
/** Preserve exact source routes; ordinary NPC reloads use the same native
 * equipment action as PCs, with no invented ammunition inventory. */
export function enemyReloadRequest(id:string,actor:Combatant,weapon:Combatant['weapons'][number]):ActionRequest|undefined{
 const refill=reservoirRefillRequest(id,actor,weapon);if(refill)return refill;
 if(actor.side!=='enemy'||![1,2].includes(weapon.reload))return;
 if(isPublishedReloadWeaponId(weapon.id))return weapon.reload===1?publishedReloadRequest(id,actor,weapon.id):undefined;
 if(weapon.id===GUARD_CROSSBOW_ID)return weapon.reload===1?guardReloadRequest(id,actor.id):undefined;
 if(!ordinaryEnemyReload(weapon))return;
 return {id,actorId:actor.id,actionId:weapon.reload===2?ENEMY_RELOAD_TWO:'basic:reload',targetIds:[],choices:{kind:'weapon',weaponId:weapon.id}};
}

/** Legacy abstract NPC Disarmed models one dropped weapon at the actor.
 * Never synthesize a physical copy or touch source-owned equipment. */
export const ELBOW_GRIP_PREFIX='feats:hENWnoZNljeJnZBR:grip:';
export function elbowGripCondition(c:ConditionInstance):boolean{
 return c.name==='Disarmed'&&c.value===1&&typeof c.applicationId==='string'&&c.applicationId.startsWith(ELBOW_GRIP_PREFIX)&&!!c.sourceId&&c.durationRounds===undefined;
}
/** One abstract weapon, not a source-owned physical inventory. */
export function abstractEnemyDisarmWeapon(a:Combatant){
 if(a.side!=='enemy'||a.heldWeaponHands||publishedReloadEquipmentOwner(a))return;
 const weapons=a.weapons.filter(w=>!normalizeTraits(w.traits,'weapon').active.some(t=>t.id==='unarmed'));
 if(weapons.length!==1)return;
 const w=weapons[0];
 if(w.id===GUARD_CROSSBOW_ID||isPublishedReloadWeaponId(w.id)||isReviewedThrownWeaponId(w.id)||normalizeTraits(w.traits,'weapon').active.some(t=>t.id==='thrown'))return;
 return w;
}
export function enemyRegripWeapon(a:Combatant){
 if(combatActionRestrictions(a,{id:'interact',traits:['manipulate']}).length||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return;
 const disarmed=a.conditions.filter(c=>c.name==='Disarmed');
 if(disarmed.length!==1||((disarmed[0].value??1)<2&&!elbowGripCondition(disarmed[0])))return;
 return abstractEnemyDisarmWeapon(a);
}
export function applyEnemyRegrip(a:Combatant,weaponId:string):Combatant{
 if(enemyRegripWeapon(a)?.id!==weaponId)throw Error('Unbound abstract enemy weapon recovery');
 return {...a,conditions:a.conditions.filter(c=>c.name!=='Disarmed')};
}

import {withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
/** Prefer refill when time remains for an in-reach bite. */
export function chooseRefill(enemy:Combatant,state:Combatant[],targets:Combatant[],tileMap:Map<string,GridTile>){
 const w=reservoirWeapon(enemy);
 return w?.loaded===false&&enemy.actionsRemaining>=2&&!reservoirRefillIssue(enemy)&&!npcRangedThreat(enemy,state,tileMap)&&targets.some(t=>withinCreatureReach(enemy,t,meleeReachFt(enemy,w)))?w:undefined;
}
