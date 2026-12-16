import raw from '../../../data/compendium/creatures.json';
import {creatureSourceFacts} from '../../../data/compendium/creature-facts';
import type {Combatant,CombatEncounterData,WeaponAttack} from '../../../types/pf2e';
import {normalizeTraits} from '../traits/traitRegistry';
import {kickbackModifiers,type KickbackFacts} from '../traits/kickback';
import {recordedActorAttribute} from '../combat/actorAttributes';
import {lookupEquipment} from '../../equipmentCompendium';
import {ownedPublishedRangedAuthority} from '../integration/strikeTraitAdmission';

type Strike=Pick<WeaponAttack,'id'|'name'|'attackBonus'|'damageBonus'|'damageDice'|'damageDie'|'damageType'|'traits'|'isRanged'|'rangeIncrementFt'|'reachFt'|'reload'|'damageComponents'|'attackEffects'>;
type Root={id:string;level:number;strikes:Strike[]};
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const hasKickback=(traits:readonly string[])=>{
 const t=normalizeTraits(traits,'weapon');
 return !t.conflicts.length&&t.inputs.some(i=>i.id==='kickback'&&i.status==='recognized');
};
/** Pinned Foundry weapon.ts applies Kickback's +1 to weapon items, not
 * printed NPC melee items. NPC listed damage is already authoritative.
 * Until weak-Strength included attack penalties are independently proven,
 * admit only sources that need no such penalty (Strength +2 or greater).
 * This is a source-derived cohort, not an individual NPC name list. */
const roots=new Map((raw as unknown as Root[]).filter(r=>{
 const str=creatureSourceFacts[r.id]?.attributes?.str;
 return Number.isSafeInteger(str)&&str>=2&&r.strikes.some(w=>w.isRanged&&hasKickback(w.traits));
}).map(r=>[r.id,r]));
export const isPublishedKickbackRoot=(id:string)=>roots.has(id);

function sameStrike(source:Strike,w:WeaponAttack,delta:number):boolean{
 return source.id===w.id&&source.name===w.name&&source.isRanged===w.isRanged&&w.isRanged&&
  source.attackBonus+delta===w.attackBonus&&source.damageBonus+delta===w.damageBonus&&
  source.damageDice===w.damageDice&&source.damageDie===w.damageDie&&source.damageType===w.damageType&&
  source.rangeIncrementFt===w.rangeIncrementFt&&source.reachFt===w.reachFt&&source.reload===w.reload&&
  JSON.stringify([...source.traits].sort())===JSON.stringify([...w.traits].sort())&&
  JSON.stringify(source.damageComponents??[])===JSON.stringify(w.damageComponents??[])&&
  JSON.stringify(source.attackEffects??[])===JSON.stringify(w.attackEffects??[])&&!w.propertyRunes.length;
}
/** Native mundane player weapons bake the unconditional +1 damage into their
 * base projection. The existing statistic consumer applies only the live
 * Strength-dependent circumstance penalty. Imported/modified profiles without
 * the exact native source and ordinary loading contract are not admitted. */
function playerKickbackFacts(actor:Combatant,w:WeaponAttack):KickbackFacts|undefined{
 if(actor.side!=='pc'||typeof w.id!=='string'||!w.id.startsWith('wpn-inv-')||!w.equipmentSourceId||!hasKickback(w.traits))return;
 const source=lookupEquipment(w.equipmentSourceId),strength=recordedActorAttribute(actor,'str');
 if(!source||source.type!=='weapon'||source.l!==0||source.group!=='firearm'||source.category!==w.weaponCategory||w.group!==source.group||
    !source.t.includes('kickback')||source.usage!=='held-in-two-hands'||w.handsRequired!==2||w.attackHands!==2||w.reload!==1||strength===undefined)return;
 const owned=actor.weapons.filter(v=>v.id===w.id);
 if(owned.length!==1||owned[0].equipmentSourceId!==source.id||owned[0].weaponCategory!==w.weaponCategory||owned[0].group!==w.group||
    owned[0].handsRequired!==w.handsRequired||owned[0].attackHands!==w.attackHands||owned[0].damageBonus!==w.damageBonus||
    !ownedPublishedRangedAuthority(actor,w)||!ownedPublishedRangedAuthority(actor,owned[0]))return;
 return {strengthModifier:strength,baseDamageIncludesKickback:true,baseAttackIncludesPenalty:0};
}
/** Resolve from the already-bound encounter root and immutable published
 * profile. Legacy snapshots lacking the root or attributes are inert. */
export function publishedKickbackFacts(actor:Combatant,w:WeaponAttack):KickbackFacts|undefined{
 if(actor.side==='pc')return playerKickbackFacts(actor,w);
 const binding=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||!binding||binding.revision!==revision||binding.actorId!==actor.id||
    binding.placementId!==actor.sourceEnemyId||!hasKickback(w.traits))return;
 const root=roots.get(binding.parentId),strength=recordedActorAttribute(actor,'str');
 if(!root||strength===undefined||strength!==creatureSourceFacts[root.id]?.attributes?.str)return;
 const delta=actor.level===root.level?0:actor.level===root.level+(root.level<=0?2:1)?2:
  actor.level===root.level-(root.level===1?2:1)?-2:undefined;
 if(delta===undefined)return;
 const rows=root.strikes.filter(s=>s.id===w.id),owned=actor.weapons.filter(s=>s.id===w.id);
 if(rows.length!==1||owned.length!==1||!sameStrike(rows[0],w,delta)||!sameStrike(rows[0],owned[0],delta))return;
 return {strengthModifier:strength,baseDamageIncludesKickback:true,baseAttackIncludesPenalty:0};
}
/** Only the published, bound profile is active here. No assumed PC facts or
 * custom enemy defaults; native PC profiles supply their own inclusion facts. */
export function publishedKickbackModifiers(actor:Combatant,w:WeaponAttack){
 return kickbackModifiers(w.traits,publishedKickbackFacts(actor,w));
}
/** Saved attribute values are not independent authority. Where present on
 * a reviewed Kickback root they must agree with the pinned creature facts.
 * Missing old projections remain inert and are not guessed. */
export function publishedKickbackAttributeIssue(actor:Pick<Combatant,'monsterSaveRoot'|'enemyAttributes'>):string|undefined{
 const id=actor.monsterSaveRoot?.parentId;
 if(!id||!roots.has(id)||actor.enemyAttributes===undefined)return;
 const expected=creatureSourceFacts[id]?.attributes;
 if(!expected||Object.entries(actor.enemyAttributes).some(([k,v])=>!Object.prototype.hasOwnProperty.call(expected,k)||expected[k]!==v))
  return 'Published Kickback attributes differ from source';
}

/** Native Strike admission consumes only the recognized trait that this
 * source-backed implementation handles. The other weapon traits (notably
 * Concussive and reload) retain their independent admission requirements. */
export function kickbackAdmissionTraits(actor:Combatant,w:WeaponAttack,encounter:CombatEncounterData):readonly string[]{
 if(!publishedKickbackFacts(actor,w))return w.traits;
 if(actor.side==='pc')return w.traits.filter(raw=>!normalizeTraits([raw],'weapon').inputs.some(t=>t.id==='kickback'&&t.status==='recognized'));
 const placements=encounter.enemies.filter(e=>e.id===actor.sourceEnemyId);
 const placement=placements[0];
 if(placements.length!==1||placement.compendiumId!==actor.monsterSaveRoot?.parentId||
    actor.id!=='comb-en-'+placement.id+'-'+encounter.enemies.indexOf(placement))return w.traits;
 const root=roots.get(placement.compendiumId!);
 const source=root?.strikes.find(s=>s.id===w.id);
 const placed=placement.weapons.filter(s=>s.id===w.id);
 const delta=placement.appliedTemplate==='elite'?2:placement.appliedTemplate==='weak'?-2:0;
 if(!source||placed.length!==1||!sameStrike(source,placed[0],delta))return w.traits;
 return w.traits.filter(raw=>!normalizeTraits([raw],'weapon').inputs.some(t=>t.id==='kickback'&&t.status==='recognized'));
}
