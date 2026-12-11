import {publishedBombItem} from '../alchemistClass';
import {authoredTorchStock} from '../torchStock';
import {bindAuthoredScroll} from '../rules/spellcasting/scrollCasting';
import type {CharacterSheet,ShieldProfile,WeaponAttack,ConsumableItem} from '../../types/pf2e';
import {lookupEquipment,resolveEquipmentReference,resolveConsumableReference,equipmentWeaponRange,equipmentWeaponReload} from '../equipmentCompendium';
import {baseWeaponName,weaponPotency,weaponStriking} from '../rules/imports/equipmentProvenance';

const norm=(s:string)=>s.trim().toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ');
const trait=(s:string)=>norm(s).replace(/ /g,'-');
const sameTraits=(a:readonly string[],b:readonly string[])=>JSON.stringify([...new Set(a.map(trait))].sort())===JSON.stringify([...new Set(b.map(trait))].sort());
const object=(v:unknown):Record<string,unknown>|undefined=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:undefined;

/** This is an authored acquisition boundary, not a migration of arbitrary
 * saved or user-created sheets. A base weapon name is insufficient by itself:
 * the structured native weapon fields must agree with the pinned record. */
export function linkAuthoredWeapon(w:WeaponAttack):WeaponAttack{
 if(w.equipmentSourceId||w.weaponCategory==='unarmed'||w.requiresStance||w.requiresBeastkinHybrid||w.bestialRageAttack)return w;
 const source=resolveEquipmentReference(undefined,[baseWeaponName(w)],'weapon');
 if(!source||!['ORC','OGL'].includes(source.license)||source.category==='unarmed')return w;
 const damage=object(source.stats.damage),runes=object(source.stats.runes),range=equipmentWeaponRange(source),reload=equipmentWeaponReload(source);
 if(!damage||!runes||damage.dice!==1||runes.potency!==0||runes.striking!==0||
    !Array.isArray(runes.property)||runes.property.length!==0||
    damage.die!=='d'+w.damageDie||damage.damageType!==w.damageType||
    w.damageDice!==1+weaponStriking(w)||w.group!==source.group||
    w.weaponCategory!==undefined&&w.weaponCategory!==source.category||
    w.isRanged!==(range!==undefined)||w.isRanged&&w.rangeIncrementFt!==range||
    reload===undefined||w.reload!==reload||!sameTraits(w.traits,source.t))return w;
 // The explicit prefix/metadata already represents owned runes. Record the
 // base identity without granting, upgrading or recomputing their bonuses.
 const namedPot=Number(w.name.trim().match(/^\+([1-3])\b/)?.[1]??0);
 if(namedPot&&w.potency!==undefined&&w.potency!==namedPot)return w;
 return {...w,equipmentSourceId:source.id,
  ...(w.potency===undefined&&namedPot?{potency:weaponPotency(w)}:{}),
  ...(w.striking===undefined&&weaponStriking(w)>0?{striking:weaponStriking(w)}:{})};
}

export function linkAuthoredShield(shield:ShieldProfile):ShieldProfile{
 if(shield.equipmentSourceId)return shield;
 const source=resolveEquipmentReference(undefined,[shield.name],'shield');
 if(!source||!['ORC','OGL'].includes(source.license))return shield;
 const hp=object(source.stats.hp),runes=object(source.stats.runes);
 if(!hp||source.stats.acBonus!==shield.acBonus||source.stats.hardness!==shield.hardness||
    hp.max!==shield.maxHp||runes?.reinforcing!==0||
    !Number.isSafeInteger(shield.currentHp)||shield.currentHp<0||shield.currentHp>shield.maxHp||
    (shield.brokenThreshold!==undefined&&shield.brokenThreshold!==Math.floor(shield.maxHp/2)))return shield;
 return {...shield,equipmentSourceId:source.id};
}
/** A tier prefix is an authored spelling of a published consumable variant.
 * Resolve only exact healing consumable names/categories with matching base
 * formulas. Scroll payloads and custom effects still require explicit links. */
export function linkAuthoredConsumable(item:ConsumableItem):ConsumableItem{
 if(item.category==='bomb'){
  const source=resolveConsumableReference(item.equipmentSourceId,item.name);
  const payload=source&&publishedBombItem(source);
  if(!payload||payload.riderManual||item.damageFormula!==payload.damageFormula||item.damageType!==payload.damageType||item.splashDamage!==payload.splashDamage||JSON.stringify(item.persistentDamage)!==JSON.stringify(payload.persistentDamage)||JSON.stringify(item.appliesConditionToTarget)!==JSON.stringify(payload.appliesConditionToTarget))return item;
  return {...item,...payload,name:item.name};
 }
 if(item.category==='scroll'){
  const explicit=item.name.match(/^Scroll of (.+) \(Rank ([1-3])\)$/i);
  if(explicit)return bindAuthoredScroll(item,explicit[1],Number(explicit[2]));
  // These two historical authored catalog labels explicitly denote rank one.
  if(item.name==='Scroll of Force Barrage'||item.name==='Scroll of Bless')return bindAuthoredScroll(item,item.name.slice(10),1);
  return item;
 }
 if(item.equipmentSourceId||!['potion','elixir'].includes(item.category)||!item.healFormula)return item;
 const source=resolveConsumableReference(undefined,item.name);
 if(!source||!['ORC','OGL'].includes(source.license)||source.category!==item.category)return item;
 const damage=object(source.stats.damage),uses=object(source.stats.uses);
 if(!damage||damage.kind!=='healing'||typeof damage.formula!=='string'||
    damage.formula.replace(/\s/g,'')!==item.healFormula.replace(/\s/g,'')||uses?.max!==1||
    item.itemLevel!==undefined&&item.itemLevel!==source.l||
    !Number.isSafeInteger(item.quantity)||item.quantity<0)return item;
 // The historical iconic minor elixir template incorrectly removed Sickened.
 if(source.id==='equipment:hDLbR56Id2OtU318'&&item.removesConditions?.length===1&&item.removesConditions[0]==='Sickened'){
  const {removesConditions,...rest}=item;
  return {...rest,equipmentSourceId:source.id,effectNote:'Restores 1d6 HP; +1 item bonus against disease and poison for 10 minutes.'};
 }
 return {...item,equipmentSourceId:source.id};
}
/** The campaign's Pathfinder Society Wayfinder is the published GM Core item
 * (decided 2026-12-11). Decorated or custom wayfinders are not this record. */
export const PUBLISHED_WAYFINDER_ID='equipment:gbwr57aT9ou8yKWT';
/** The iconic sheet itself is the acquisition authority for ordinary gear.
 * Only exact, unique licensed mundane records plus the published Wayfinder;
 * decorated/custom items require a separate identity decision. Structured
 * weapons, shields and consumables still need their independent checks. */
export function linkAuthoredGearLabels(pc:CharacterSheet):CharacterSheet['equipmentSourceIds']{
 const ids={...pc.equipmentSourceIds};
 for(const raw of pc.equipment??[]){
  const label=raw.replace(/\s*\(×\d+\)\s*$/,'');
  if(!label||ids[label]!==undefined)continue;
  if(norm(label)==='wayfinder'){if(lookupEquipment(PUBLISHED_WAYFINDER_ID)?.n==='Wayfinder')ids[label]=PUBLISHED_WAYFINDER_ID;continue;}
  const source=resolveEquipmentReference(undefined,[label]);
  if(!source||norm(source.n)!==norm(label)||!['ORC','OGL'].includes(source.license)||
     source.l!==0||source.t.some(t=>['magical','invested','artifact','rune'].includes(t))||
     !(['equipment','armor','backpack','treasure'].includes(source.type)||source.type==='consumable'&&source.category==='other'))continue;
  ids[label]=source.id;
 }
 return Object.keys(ids).length?ids:undefined;
}
/** Only at a trusted new-character acquisition boundary; never rebind a loaded save. */
export function linkNewAuthoredEquipment(pc:CharacterSheet):CharacterSheet{
 return authoredTorchStock({...pc,equipmentSourceIds:linkAuthoredGearLabels(pc),weapons:pc.weapons.map(linkAuthoredWeapon),consumables:pc.consumables.map(linkAuthoredConsumable),
  ...(pc.shield?{shield:linkAuthoredShield(pc.shield)}:{})});
}

export function linkAuthoredEquipment(pc:CharacterSheet):CharacterSheet{
 return pc.source==='iconic'?linkNewAuthoredEquipment(pc):pc;
}
