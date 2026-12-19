import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import {hasActionGrant} from '../imports/actionGrants';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {physicalDamage} from '../../damagePackets';
import {unseenStateFor} from '../combat/conditionState';

/** Deflect Projectile (PC2 monk L4, feats:sgaqlDFTVC7Ryurt). Trigger: you are
 * the target of a physical ranged attack. Requirements: you're aware of the
 * attack, not off-guard against it, and have a hand free. +4 circumstance AC
 * against the triggering attack. Offered in the native Strike targeting
 * window, like Flashy Dodge. Massive projectiles (boulders, ballista bolts)
 * are excluded only where the weapon says so (no such weapon is modeled). */
export const DEFLECT_PROJECTILE='reaction:deflect-projectile';
export const DEFLECT_PROJECTILE_PAYMENT='strike.deflect-projectile';
export const DEFLECT_PROJECTILE_AC=4;
const source={id:'feats:sgaqlDFTVC7Ryurt',kind:'feat' as const,name:'Deflect Projectile'};
const action={id:DEFLECT_PROJECTILE,traits:[] as string[],reaction:true};
export function deflectProjectileEligible(defender:Combatant,attacker:Combatant,weapon:WeaponAttack|undefined,aware:boolean,offGuard:boolean,alreadyPaid=false):boolean{
 return defender.side==='pc'&&defender.id!==attacker.id&&!defender.defeated&&defender.currentHp>0&&hasActionGrant(defender,DEFLECT_PROJECTILE)&&
  !!weapon?.isRanged&&physicalDamage(weapon.damageType)&&aware&&unseenStateFor(attacker,defender)!=='undetected'&&!offGuard&&(defender.freeHands??0)>=1&&
  combatReactionEligible(defender,action,alreadyPaid);
}
export function deflectProjectilePayment(id:string,defenderId:string,attackerId:string,eventId:string):StateChange{
 return {id,type:DEFLECT_PROJECTILE_PAYMENT,entityId:defenderId,source,data:{attackerId,eventId}};
}
export function applyDeflectProjectilePayment(state:readonly Combatant[],change:StateChange):Combatant[]{
 const {attackerId,eventId}=change.data;
 const defender=state.find(c=>c.id===change.entityId),attacker=state.find(c=>c.id===attackerId);
 if(change.type!==DEFLECT_PROJECTILE_PAYMENT||change.source.id!==source.id||Object.keys(change.data).length!==2||typeof eventId!=='string'||!eventId||
  !defender||!attacker||!hasActionGrant(defender,DEFLECT_PROJECTILE)||!combatReactionEligible(defender,action))throw Error('Invalid Deflect Projectile payment');
 return state.map(c=>c.id===defender.id?spendCombatReaction(c,action):c);
}
