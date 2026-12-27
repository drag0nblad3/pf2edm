import type {Combatant,ConditionInstance,WeaponAttack} from '../../../types/pf2e';
import type {CompiledEntry} from '../core/contracts';
import {itemEntries} from '../imports/compiledEntries';

/** What a specific magic weapon's own text adds to the damage of its Strikes. */
export const WEAPON_DAMAGE='WeaponDamage',WEAPON_SURGE='weapon.damage-surge';
/** Where a weapon must be for its wielder to activate it. */
export const wieldedUsage='wielded weapon';
export interface OwnWeaponDamage {readonly formula:string;readonly type:string;
 /** Only on a critical hit against a target that can't see the attacker, and never doubled. */
 readonly criticalUnseen?:true}
/** What activating it deals instead of the extra damage of an ordinary hit. */
export interface WeaponSurge {readonly formula:string;readonly type:string}
export const isWeaponEntry=(e:CompiledEntry):boolean=>e.rules.some(r=>r.type===WEAPON_DAMAGE);
const damage=new Map<string,readonly OwnWeaponDamage[]>(itemEntries.filter(isWeaponEntry).map(e=>[e.sourceId,e.rules.map(r=>r.data as unknown as OwnWeaponDamage)]));
const surges=new Map<string,WeaponSurge>(itemEntries.flatMap(e=>{const effect=e.actions[0]?.effects[0];return effect?.type===WEAPON_SURGE?[[e.sourceId,effect.data as unknown as WeaponSurge]]:[];}));
const ownDamage=(sourceId:string|undefined):readonly OwnWeaponDamage[]=>damage.get(sourceId??'')??[];
/** The types of damage its text always adds, as one printed trait each may restate. */
export const ownDamageTypes=(sourceId:string|undefined):string[]=>ownDamage(sourceId).flatMap(d=>d.criticalUnseen?[]:[d.type]);
export const weaponSurge=(sourceId:string|undefined):WeaponSurge|undefined=>surges.get(sourceId??'');
/** Until the end of the wielder's turn, on this one weapon. */
export const surgeMarker=(ownerId:string,weapon:WeaponAttack):ConditionInstance=>({name:'Consumable Effect',sourceId:weapon.equipmentSourceId!,weaponId:weapon.id,applicationId:'activation:weapon-surge',expiresOnId:ownerId,durationRounds:1,expiresAt:'end'});
export const isSurge=(c:ConditionInstance):boolean=>c.applicationId==='activation:weapon-surge'&&c.name==='Consumable Effect'&&!!weaponSurge(c.sourceId);
const surging=(attacker:Pick<Combatant,'id'|'conditions'>,weapon:WeaponAttack)=>attacker.conditions.some(c=>isSurge(c)&&c.sourceId===weapon.equipmentSourceId&&c.weaponId===weapon.id&&c.expiresOnId===attacker.id);
/** The damage its own text adds to this hit. `doubles` is ordinary extra damage;
 * damage that only a critical hit has is never doubled. */
export interface WeaponHitDamage {readonly formula:string;readonly type:string;readonly doubles:boolean}
export function weaponHitDamage(attacker:Pick<Combatant,'id'|'conditions'>,weapon:WeaponAttack,hit:{readonly critical:boolean;readonly unseen:boolean}):WeaponHitDamage[]{
 const surge=surging(attacker,weapon)?weaponSurge(weapon.equipmentSourceId):undefined;
 return ownDamage(weapon.equipmentSourceId).flatMap((d):WeaponHitDamage[]=>!d.criticalUnseen?[{...(surge??{formula:d.formula,type:d.type}),doubles:true}]:hit.critical&&hit.unseen?[{formula:d.formula,type:weapon.damageType,doubles:false}]:[]);
}
/** A weapon whose whole text the game plays, so a character can acquire it. */
export const playsWholeWeapon=(sourceId:string):boolean=>damage.has(sourceId);
