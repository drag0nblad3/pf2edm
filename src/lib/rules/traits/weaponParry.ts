import {ownedNativeModifierValue} from '../imports/runtimeModifiers';
import {projectTwistingTreeStaff} from '../integration/magusTwistingTree';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {ownedProtectiveClaws} from '../../ancestryNaturalWeapons';
import {availableHands} from '../../playerEquipmentRules';
import {publishedJoustingDie} from '../../weaponEquipmentFacts';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {normalizeTraits} from './traitRegistry';
import {replaceExclusiveScopedEffect,scopedInventoryIssue,type SourceScopedEffect} from '../effects/sourceScopedEffects';
import {bindDurationTemplate} from '../effects/durationBinding';
import type {NumericModifier} from '../resolution/modifiers';
import {classFeatWeaponParryBonus,classFeatDefensiveArmamentsWeapon} from '../combat/classFeatPassives';

import {WEAPON_PARRY} from './weaponParryId';
export {WEAPON_PARRY} from './weaponParryId';
type Owner=Pick<Combatant,'id'|'weapons'|'heldWeaponHands'|'conditions'|'sourceScopedEffects'|'defeated'>&Partial<Pick<Combatant,'side'|'masterCombatantId'|'level'|'className'|'playerSubclass'|'feats'|'shieldHeld'|'heldItemHands'|'combatGrabHands'|'freeHands'|'stanceState'|'sourceCharacterId'|'playerAncestry'|'playerHeritage'|'mountedOnId'>>;
/** The specific published sword, not a name or all sword-group weapons. */
function aldoriParry(a:Owner,w:WeaponAttack):boolean{
 return !!ownedArchetypeGrant(a,'aldoriParry')&&w.equipmentSourceId==='equipment:iSceAVMkVv1uKK7t'&&w.group==='sword'&&w.weaponCategory==='advanced'&&!w.isRanged&&
   !a.shieldHeld&&Object.entries(a.heldWeaponHands??{}).every(([id,h])=>id===w.id||h===0);
}
export function weaponParryBonus(a:Owner,id:string):number{
 const w=wieldedParryWeapon(a,id);if(!w)return 0;
 const intrinsic=normalizeTraits(w.traits,'weapon').inputs.some(t=>t.id==='parry'&&t.status==='recognized');
 const base=Math.max(aldoriParry(a,w)&&availableHands(a)>=1?2:1,classFeatWeaponParryBonus(a,w,intrinsic)??0);
 return spiritWarriorFist(a,w)&&availableHands(a)>=1?ownedNativeModifierValue(a,'free-hand-fist-parry',base):base;
}
export function spiritWarriorFist(a:Owner,w:WeaponAttack){
 return w.id==='wpn-b-fist'&&w.weaponCategory==='unarmed'&&w.group==='brawling'&&!w.isRanged&&
  w.traits.some(t=>t.toLowerCase()==='unarmed')&&!!ownedArchetypeGrant(a,'spiritWarrior');
}
/** The Strike trait grants a separate one-action defense, not a passive AC
 * bonus. The selected weapon must be explicitly wielded; no inference from
 * the weapon list, shield state, name, or availability of a spare hand. */
export function wieldedParryWeapon(a:Owner,id:string):WeaponAttack|undefined{
 if(a.defeated||a.conditions.some(c=>c.name==='Disarmed'&&(c.value??1)>=2))return;
 const rows=a.weapons.filter(w=>w.id===id),hands=a.heldWeaponHands?.[id];
 if(rows.length!==1)return;
 const w=projectTwistingTreeStaff(a,rows[0]),traits=normalizeTraits(w.traits,'weapon');
 const intrinsic=traits.inputs.some(t=>t.id==='parry'&&t.status==='recognized');
 const natural=ownedProtectiveClaws(a,w);
 if((!a.heldWeaponHands&&!natural)||traits.conflicts.length||(!aldoriParry(a,w)&&!intrinsic&&classFeatWeaponParryBonus(a,w,false)===undefined)||
    !natural&&!spiritWarriorFist(a,w)&&((hands!==1&&hands!==2)||traits.active.some(t=>t.id==='unarmed')||hands<(a.mountedOnId&&publishedJoustingDie(w)!==undefined?1:w.handsRequired??1)))return;
 return w;
}
function parryRows(a:Owner):SourceScopedEffect[]{
 return (a.sourceScopedEffects??[]).filter(e=>e.sourceId===WEAPON_PARRY);
}
/** A saved row supplies lifetime only. Reestablish wielded weapon authority
 * on every projection and reject duplicate or forged scope/duration facts. */
export function weaponParryIssue(a:Owner):string|undefined{
 const rows=parryRows(a);
 if(!rows.length)return;
 if(rows.length!==1||scopedInventoryIssue(a.sourceScopedEffects,a.id))return 'Invalid weapon Parry inventory';
 const row=rows[0],d=row.duration;
 if(row.targetId!==a.id||d.kind!=='turns'||d.actorId!==a.id||d.boundary!=='start'||d.remaining!==1)
  return 'Invalid weapon Parry duration or owner';
 if(!wieldedParryWeapon(a,row.option))return 'Parry weapon no longer wielded';
}
export function weaponParryAC(a:Owner):NumericModifier[]{
 const rows=parryRows(a);
 const value=rows.length===1&&!weaponParryIssue(a)?weaponParryBonus(a,rows[0].option):0;
 return value?[{source:'weapon:parry',type:'circumstance',value}]:[];
}
/** Immunity is scoped to an active Parry with the qualifying weapon. */
export function weaponParrySplashImmune(a:Owner):boolean{
 const rows=parryRows(a);
 if(rows.length!==1||weaponParryIssue(a))return false;
 const w=wieldedParryWeapon(a,rows[0].option);
 return !!w&&classFeatDefensiveArmamentsWeapon(a,w);
}
/** Effect settlement only. The enclosing native action owns eligibility,
 * action debit, turn identity, and transaction/replay; this function never
 * grants a free action or mutates the supplied actor. */
export function settleWeaponParry<T extends Owner>(a:T,weaponId:string,clock:{encounterId:string;turnOwnerId:string},mode:'ordinary'|'reaction'='ordinary'):T{
 if((mode==='ordinary'&&clock.turnOwnerId!==a.id)||!wieldedParryWeapon(a,weaponId)||
    a.conditions.some(c=>['Confused','Fleeing','Controlled','Unconscious','Paralyzed','Stunned'].includes(c.name))||
    weaponParryIssue(a))throw Error('Weapon Parry unavailable');
 const duration=bindDurationTemplate({kind:'next-turn-boundary',subject:'origin',boundary:'start'},
  {originId:a.id,recipientId:a.id,clock:{kind:'combat',encounterId:clock.encounterId,turnOwnerId:clock.turnOwnerId,phase:'during-turn'}});
 return {...a,sourceScopedEffects:replaceExclusiveScopedEffect(a.sourceScopedEffects??[],a.id,WEAPON_PARRY,{targetId:a.id,option:weaponId,duration})};
}
/** Removing/stowing the selected weapon ends its benefit immediately. The
 * general equipment/condition lifecycle must call this on committed changes
 * so later re-draw cannot reactivate an old effect. */
export function reconcileWeaponParry<T extends Owner>(a:T):T{
 return parryRows(a).length&&weaponParryIssue(a)?{...a,sourceScopedEffects:a.sourceScopedEffects!.filter(e=>e.sourceId!==WEAPON_PARRY)}:a;
}
