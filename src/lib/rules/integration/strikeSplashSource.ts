import type {Combatant,CombatEncounterData,DamagePacket,WeaponAttack} from '../../../types/pf2e';
import {ammunitionSplash} from '../effects/compiledAmmunition';
import {normalizeTraits} from '../traits/traitRegistry';
import {exactPublishedRangedPlacement,supportedStrikeTraits} from './strikeTraitAdmission';
import {canonicalDamageType} from '../../damagePackets';
import {authoredNpcAttackStock,npcExpendableAttack,validNpcThrownRange} from './npcAttackStock';

const types=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void']);
export function hasStrikeSplash(w:WeaponAttack):boolean{
 return normalizeTraits(w.traits,'weapon').inputs.some(t=>t.id==='splash')||
  !!w.damageComponents?.some(p=>p.category?.trim().toLowerCase()==='splash');
}
/** The current supported projection is fixed typed splash, from a unique
 * authoritative ranged attack. Never infer a value from the trait, level or
 * damage dice. Published placements must match their pinned source too. */
export function ownedStrikeSplash(a:Combatant,w:WeaponAttack,enc:CombatEncounterData):{packets:DamagePacket[]}|{issue:string}{
 const fail=(issue:string)=>({issue});
 if(a.side==='pc'){const splash=ammunitionSplash(a,w.id);return splash?{packets:[{...splash}]}:fail('Splash requires activated ammunition');}
 if(a.side!=='enemy'||!a.sourceEnemyId||!w.isRanged||w.propertyRunes.length||w.attackEffects?.length)return fail('Splash requires an owned ranged enemy Strike');
 const placements=enc.enemies.filter(e=>e.id===a.sourceEnemyId);
 if(placements.length!==1||a.id!=='comb-en-'+placements[0].id+'-'+enc.enemies.indexOf(placements[0]))return fail('Splash placement authority unavailable');
 const owned=a.weapons.filter(v=>v.id===w.id),placed=placements[0].weapons.filter(v=>v.id===w.id);
 // Compare all recorded attack data except mutable loaded state, using the
 // same structured fields on live and placed weapons.
 const key=(v:WeaponAttack)=>JSON.stringify([v.id,v.name,v.group,v.attackBonus,v.attackAttribute,v.damageDice,v.damageDie,v.damageBonus,v.damageType,v.isRanged,v.rangeIncrementFt,v.reachFt,v.reload,[...v.traits].sort(),v.damageComponents?.map(p=>[p.formula,p.type,p.category??null]),v.propertyRunes,v.potency,v.striking,v.attackEffects??[],v.equipmentSourceId,v.critPersistentDamage]);
 if(owned.length!==1||placed.length!==1||key(owned[0])!==key(w)||key(placed[0])!==key(w))return fail('Splash weapon source mismatch');
 if(placements[0].compendiumId&&!exactPublishedRangedPlacement(a,w,enc))return fail('Splash published source mismatch');
 if(npcExpendableAttack(w)&&authoredNpcAttackStock(a,w,enc)!=='unlimited')return fail('Explicit or unverified NPC attack stock requires source settlement');
 const traits=normalizeTraits(w.traits,'weapon');
 if(traits.conflicts.length||!traits.inputs.some(t=>t.id==='splash'&&t.status==='recognized'))return fail('Splash trait authority unavailable');
 const parts=w.damageComponents??[],rows=parts.filter(p=>p.category==='splash');
 if(!rows.length||parts[0]?.category)return fail('Splash amount or direct damage component unavailable');
 const packets:DamagePacket[]=[];
 for(const row of rows){
  const type=canonicalDamageType(row.type),amount=Number(row.formula);
  if(!/^\d+$/.test(row.formula.trim())||!Number.isSafeInteger(amount)||amount<1||!types.has(type))return fail('Unsupported splash damage component');
  packets.push({type,amount});
 }
 return {packets};
}

/** Explicit energy splash packets, including unlimited authored bombs and
 * throws, use ordinary typed hit/persistent/splash settlement. Stock is
 * independently authorized by ownedStrikeSplash. */
export function strikeSplashAdmissionIssue(w:WeaponAttack,packets:readonly DamagePacket[]):string|undefined{
 const traits=normalizeTraits(w.traits,'weapon'),type=canonicalDamageType(w.damageType);
 const bomb=w.group==='bomb'||traits.active.some(t=>t.id==='bomb'),thrown=traits.active.some(t=>t.id==='thrown');
 if(bomb&&(!traits.inputs.some(t=>t.id==='bomb'&&t.status==='recognized')||!Number.isSafeInteger(w.rangeIncrementFt)||w.rangeIncrementFt!<=0)||thrown&&!validNpcThrownRange(w))return 'Unsupported NPC bomb or thrown range';
 const energy=new Set(['acid','cold','electricity','fire','sonic']);
 if(w.reload!==0||w.critPersistentDamage||!energy.has(type)||!packets.length||packets.some(p=>!energy.has(p.type))||
  !w.damageComponents?.length||w.damageComponents.some((p,i)=>i===0?!!p.category||canonicalDamageType(p.type)!==type:p.category!=='splash'&&!(p.category==='persistent'&&energy.has(canonicalDamageType(p.type))&&/^\d+$/.test(p.formula.trim())&&Number.isSafeInteger(Number(p.formula))&&Number(p.formula)>0)))
  return 'Physical or additional splash effects not migrated';
 if(traits.active.some(t=>['nonlethal','magical','arcane','divine','occult','primal'].includes(t.id)))return 'Splash source context not migrated';
 const remaining=w.traits.filter(raw=>!normalizeTraits([raw],'weapon').inputs.some(t=>t.id==='splash'||bomb&&t.status==='recognized'&&['bomb','consumable'].includes(t.id)||thrown&&t.id==='thrown'&&t.status==='recognized'));
 // A splash Strike's trait must describe all of its damage: splash reaches
 // creatures the direct packets never touch.
 const types=[...new Set([type,...packets.map(p=>p.type),...w.damageComponents.filter(p=>p.category==='persistent').map(p=>canonicalDamageType(p.type))])];
 if(!supportedStrikeTraits(remaining,false,false,types.length===1?types:[],w.reload))return 'Additional splash Strike trait not migrated';
}
