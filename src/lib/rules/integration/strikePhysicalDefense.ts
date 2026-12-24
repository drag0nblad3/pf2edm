import type {Combatant,DamagePacket,WeaponAttack} from '../../../types/pf2e';
import type {DamageSourceContext} from '../imports/monsterDamageDefenses';
import {ownedCrownOfBone} from '../../ancestryNaturalWeapons';
import {ownedBluntShot} from './inventorInnovation';
import {normalizeTraits} from '../traits/traitRegistry';
import {ownedPublishedRangedAuthority} from './strikeTraitAdmission';
import {lookupEquipment} from '../../equipmentCompendium';
import {strikeVariant} from './strikeVariants';

const singleStrike=(actionId:string)=>actionId==='basic:strike'||!!strikeVariant(actionId);

/** Positive owner-bound capability. No effect on unrelated packets, aliases
 * with unresolved parameters, property-rune damage or on-hit riders. The
 * current admission covers ordinary source-bound Strikes and individually settled subordinate Strikes. */
export function strikePhysicalDefenseAlternative(w:WeaponAttack):'piercing'|'bludgeoning'|undefined{
 const traits=normalizeTraits(w.traits,'weapon');
 if(traits.conflicts.length||!traits.inputs.some(t=>t.id==='concussive'&&t.status==='recognized')||
    w.propertyRunes.length||w.attackEffects?.length||(w.damageComponents?.length??0)>1||
    w.damageComponents?.some(p=>p.category||p.type!==w.damageType))return;
 return w.damageType==='piercing'?'bludgeoning':w.damageType==='bludgeoning'?'piercing':undefined;
}
/** Physical item ownership is checked from the exact pinned source and the
 * actual actor-held profile, not from a weapon name or a forged trait. */
function ownedPublishedConcussive(actor:Combatant,w:WeaponAttack,stored:WeaponAttack):boolean{
 const source=w.equipmentSourceId?lookupEquipment(w.equipmentSourceId):undefined;
 return !!source&&source.type==='weapon'&&source.t.includes('concussive')&&
  source.group===w.group&&source.category===w.weaponCategory&&
  stored.equipmentSourceId===w.equipmentSourceId&&stored.group===w.group&&stored.weaponCategory===w.weaponCategory&&
  ownedPublishedRangedAuthority(actor,w)&&ownedPublishedRangedAuthority(actor,stored);
}
function ownedAlternative(actor:Combatant,w:WeaponAttack,packets:readonly DamagePacket[]){
 const owned=actor.weapons.filter(v=>v.id===w.id);
 if(owned.length!==1||(actor.side!=='enemy'&&!ownedBluntShot(actor,w)&&!ownedCrownOfBone(actor,w)&&!ownedPublishedConcussive(actor,w,owned[0]))||strikePhysicalDefenseAlternative(owned[0])!==strikePhysicalDefenseAlternative(w)||
    owned[0].damageType!==w.damageType||packets.some(p=>p.type!==w.damageType))return;
 return strikePhysicalDefenseAlternative(w);
}
/** Remove only the supported trait from the allowlist input. All other
 * mechanics, including the separate reload gates, remain authoritative. */
export function concussiveAdmissionTraits(a:Combatant,w:WeaponAttack):readonly string[]{
 if(!ownedAlternative(a,w,[]))return w.traits;
 return w.traits.filter(raw=>!normalizeTraits([raw],'weapon').inputs.some(t=>t.id==='concussive'&&t.status==='recognized'));
}
export function concussiveContextIssue(a:Combatant,w:WeaponAttack,mode:string,actionId:string,g:{legacyDynamicStrike?:boolean;reviewedStrikeRiders?:unknown;reviewedAuras?:unknown},individualDamageWindow=false):string|undefined{
 if(!normalizeTraits(w.traits,'weapon').inputs.some(t=>t.id==='concussive'))return;
 if(!ownedAlternative(a,w,[])||(mode!=='ordinary'&&!(mode==='subordinate'&&individualDamageWindow))||!singleStrike(actionId)||g.legacyDynamicStrike||g.reviewedStrikeRiders||g.reviewedAuras)
  return 'Concussive requires an owned ordinary physical Strike';
}
export function bindStrikePhysicalDefense(actor:Combatant,w:WeaponAttack,packets:readonly DamagePacket[],context:DamageSourceContext|undefined,mode:string,actionId:string):DamageSourceContext|undefined{
 if((mode!=='ordinary'&&mode!=='subordinate')||!singleStrike(actionId))return context;
 const alternate=ownedAlternative(actor,w,packets);
 return alternate?{...context,physicalDefenseAlternative:alternate,physicalDefenseWeaponId:w.id}:context;
}
/** Positive receipt claims must still point to the just-settled Strike
 * and its actual weapon. Old receipts without this context remain readable;
 * omission detection across old and new history requires versioned replay. */
export function validateStrikePhysicalDefenseReceipt(state:readonly Combatant[],actorId:string,targetId:string,packets:readonly DamagePacket[],context?:DamageSourceContext){
 if(context?.physicalDefenseAlternative===undefined&&context?.physicalDefenseWeaponId===undefined)return;
 const a=state.find(c=>c.id===actorId),w=a?.weapons.find(v=>v.id===context?.physicalDefenseWeaponId);
 const hit=a?.side==='pc'?a.lastActionStrike?.hit?a.lastActionStrike:undefined:a?.lastStrikeHit;
 if(!a||!w||hit?.targetId!==targetId||hit.weaponId!==w.id||
    context?.physicalDefenseAlternative===undefined||ownedAlternative(a,w,packets)!==context.physicalDefenseAlternative)
  throw Error('Invalid Strike physical defense authority');
}
