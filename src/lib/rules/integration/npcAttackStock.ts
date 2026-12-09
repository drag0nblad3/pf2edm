import type {Combatant,CombatEncounterData,WeaponAttack} from '../../../types/pf2e';
import {normalizeTraits} from '../traits/traitRegistry';

/** Placement-owned default for authored NPC attacks. Published finite-stock
 * adapters retain their existing source authority; incomplete published
 * carried-item imports must not be mistaken for explicit absence. */
export function npcExpendableAttack(w:WeaponAttack):boolean{
 return w.isRanged&&(w.group==='bomb'||normalizeTraits(w.traits,'weapon').inputs.some(t=>t.id==='bomb'||t.id==='thrown'));
}
const profile=(w:WeaponAttack)=>JSON.stringify([w.id,w.name,w.group,w.attackBonus,w.attackAttribute,w.damageDice,w.damageDie,w.damageBonus,w.damageType,w.isRanged,w.rangeIncrementFt,w.reachFt,w.reload,[...w.traits].sort(),w.damageComponents?.map(p=>[p.formula,p.type,p.category??null]),w.propertyRunes,w.attackEffects??[],w.equipmentSourceId,w.critPersistentDamage]);
export function authoredNpcAttackStock(a:Combatant,w:WeaponAttack,enc:CombatEncounterData):'unlimited'|'finite'|'unverified'{
 if(a.side!=='enemy'||!a.sourceEnemyId||!npcExpendableAttack(w))return 'unverified';
 const placements=enc.enemies.filter(e=>e.id===a.sourceEnemyId);
 if(placements.length!==1||placements[0].compendiumId||a.monsterSaveRoot||a.id!=='comb-en-'+placements[0].id+'-'+enc.enemies.indexOf(placements[0]))return 'unverified';
 const owned=a.weapons.filter(v=>v.id===w.id),placed=placements[0].weapons.filter(v=>v.id===w.id);
 if(owned.length!==1||placed.length!==1||profile(owned[0])!==profile(w)||profile(placed[0])!==profile(w))return 'unverified';
 const stock=placements[0].attackStock;
 if(stock&&Object.hasOwn(stock,w.id))return Number.isSafeInteger(stock[w.id])&&stock[w.id]>=0?'finite':'unverified';
 return 'unlimited';
}
export function validNpcThrownRange(w:WeaponAttack):boolean{
 const set=normalizeTraits(w.traits,'weapon'),thrown=set.inputs.filter(t=>t.id==='thrown');
 return !set.conflicts.length&&thrown.length>0&&thrown.every(t=>t.status==='recognized'&&t.parameter?.kind==='feet'&&t.parameter.value===w.rangeIncrementFt)&&w.isRanged&&w.reload===0&&Number.isSafeInteger(w.rangeIncrementFt)&&w.rangeIncrementFt!>0;
}
