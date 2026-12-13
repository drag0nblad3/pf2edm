import type {Combatant,ConditionInstance,DegreeOfSuccess,GridTile} from '../../../types/pf2e';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {checkedDie,type DieRoller} from '../resolution/checks';
import {reconcileConditionDependencies} from './conditionDependencies';

/** The source policy owns dice, multiplier, removal cost and turn trigger.
 * A saved grant cannot supply arbitrary damage or a replacement recipient. */
export const WINTER_BOLT_SOURCE='spells:DeNz6eAUlE0IE9U3';
export interface LodgedProjectileIdentity {
 sourceId:string;castRank:number;critical:boolean;remainingInteracts:number;
}
export function lodgedProjectileGrantValid(c:ConditionInstance):boolean{
 const p=c.lodgedProjectile;
 return !!p&&Object.keys(p).length===4&&p.sourceId===WINTER_BOLT_SOURCE&&Number.isSafeInteger(p.castRank)&&p.castRank>=1&&p.castRank<=10&&
 typeof p.critical==='boolean'&&Number.isSafeInteger(p.remainingInteracts)&&p.remainingInteracts>=1&&p.remainingInteracts<=(p.critical?2:1)&&
 c.name==='Lodged Projectile'&&c.interactRecovery==='self'&&typeof c.sourceId==='string'&&!!c.sourceId&&typeof c.applicationId==='string'&&!!c.applicationId&&
 c.durationRounds===undefined&&c.expiresAtSeconds===undefined&&c.expiresOnId===undefined&&c.expiresAt===undefined&&!c.affliction&&!c.afflictionGrant&&!c.expiresWithCondition&&!c.expiresWhileCondition;
}
/** Called by the reviewed hit adapter, on the caster's ordinary turn.
 * The first recipient end turn after this hit owns the pending detonation. */
export function grantLodgedProjectile(state:readonly Combatant[],a:{sourceId:string;originId:string;recipientId:string;applicationId:string;castRank:number;degree:DegreeOfSuccess}):Combatant[]|undefined{
 const {originId,recipientId,applicationId,castRank,sourceId,degree}=a;
 const target=state.find(c=>c.id===recipientId);
 if(sourceId!==WINTER_BOLT_SOURCE||!originId||originId===recipientId||!applicationId||!target||target.defeated||target.mergedFamiliar||!state.some(c=>c.id===originId&&!c.defeated)||new Set(state.map(c=>c.id)).size!==state.length||!Number.isSafeInteger(castRank)||castRank<1||castRank>10||!['success','criticalSuccess'].includes(degree)||target.conditions.some(c=>c.applicationId===applicationId))return;
 const critical=degree==='criticalSuccess';
 return settleCombatConditionGrants(state,recipientId,[{name:'Lodged Projectile',sourceId:originId,applicationId,interactRecovery:'self',lodgedProjectile:{sourceId,castRank,critical,remainingInteracts:critical?2:1}}]);
}
function exactGrant(conditions:readonly ConditionInstance[],selected:ConditionInstance){
 const matches=conditions.filter(c=>lodgedProjectileGrantValid(c)&&c.sourceId===selected.sourceId&&c.applicationId===selected.applicationId&&JSON.stringify(c)===JSON.stringify(selected));
 return matches.length===1?matches[0]:undefined;
}
/** Called only by the existing paid, undisrupted Interact settlement.
 * A critical bolt can be partially removed; that does not weaken its burst. */
export function settleLodgedProjectileRemoval(conditions:ConditionInstance[],selected:ConditionInstance):ConditionInstance[]{
 const match=exactGrant(conditions,selected);
 if(!match)return conditions;
 const p=match.lodgedProjectile!;
 return reconcileConditionDependencies(conditions.flatMap(c=>c!==match?[c]:p.remainingInteracts>1?[{...c,lodgedProjectile:{...p,remainingInteracts:p.remainingInteracts-1}}]:[]));
}
export interface LodgedBurst {recipientId:string;originId:string;applicationId:string;condition:ConditionInstance;targetIds:string[];amount:number}
/** Snapshot current adjacent creatures, irrespective of side, and roll once.
 * Use board footprint distance and line of effect, not cast-time coordinates. */
export function planLodgedProjectileBursts(state:readonly Combatant[],recipientId:string,tileMap:Map<string,GridTile>,roll:DieRoller):LodgedBurst[]{
 const recipient=state.find(c=>c.id===recipientId);
 if(!recipient||recipient.defeated||recipient.mergedFamiliar)return [];
 const grants=recipient.conditions.filter(c=>lodgedProjectileGrantValid(c));
 if(grants.some(c=>recipient.conditions.filter(k=>k.applicationId===c.applicationId).length!==1))throw Error('Duplicate lodged projectile application');
 return grants.map(c=>{
  const p=c.lodgedProjectile!;
  const targetIds=[recipientId,...state.filter(a=>a.id!==recipientId&&!a.defeated&&!a.mergedFamiliar&&creatureDistanceFt(recipient,a)<=5&&!checkCreatureLine(recipient,a,tileMap).blocked).map(a=>a.id)];
  let amount=0;for(let i=0;i<p.castRank;i++)amount+=checkedDie(roll,12);
  return {recipientId,originId:c.sourceId!,applicationId:c.applicationId!,condition:c,targetIds,amount:amount*(p.critical?2:1)};
 });
}
export function consumeLodgedProjectileBurst(state:readonly Combatant[],burst:LodgedBurst):Combatant[]{
 const actor=state.find(a=>a.id===burst.recipientId),match=actor&&exactGrant(actor.conditions,burst.condition);
 if(!actor||!match||match.applicationId!==burst.applicationId||match.sourceId!==burst.originId)throw Error('Stale lodged projectile burst');
 return state.map(a=>a.id===actor.id?{...a,conditions:reconcileConditionDependencies(a.conditions.filter(c=>c!==match))}:a);
}
