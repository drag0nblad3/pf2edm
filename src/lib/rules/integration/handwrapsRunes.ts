import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {exclusiveScopedEffect} from '../effects/sourceScopedEffects';
import {wornPassiveValue} from './wornResistanceEquipment';
import {weaponHands,weaponReady,isShieldAttachment} from '../../playerEquipmentRules';
import type { Combatant, ConditionInstance, InventoryItemEntry, WeaponAttack } from '../../../types/pf2e';
import {liveEffectRules} from '../imports/liveEffectRules';
import { explicitRuneTier } from '../imports/equipmentProvenance';
import { handwrapsFundamentalRunes } from '../imports/eidolonInvestmentSource';

import {
  normalizeWeaponPropertyRuneKey,
  supportedHandwrapsPropertyRune,
  weaponPropertyRuneEntry,
} from './propertyRuneCatalog';

/** Pinned equipment ID for Handwraps of Mighty Blows (Player Core / GM Core). */
export const HANDWRAPS_SOURCE_ID = 'equipment:FNDq4NFSN0g2HKWO';

export interface HandwrapsRuneProfile {
  potency: 0 | 1 | 2 | 3;
  striking: 0 | 1 | 2 | 3;
  propertyRunes: string[];
}

/** Extract verified rune tiers and property runes from a physical Handwraps entry. */
export function handwrapsItemRunes(
  item: Pick<InventoryItemEntry, 'equipmentSourceId' | 'name' | 'weaponRunes'>
): HandwrapsRuneProfile | undefined {
  if (item.equipmentSourceId !== HANDWRAPS_SOURCE_ID) return undefined;
  if (item.weaponRunes) {
    const potency = explicitRuneTier(item.weaponRunes.potency);
    const striking = explicitRuneTier(item.weaponRunes.striking);
    if (potency === undefined || striking === undefined) return undefined;
    const rawProps = item.weaponRunes.property ?? [];
    if (!Array.isArray(rawProps)) return undefined;
    const seenKeys = new Set<string>();
    const seenFamilies = new Set<string>();
    const propertyRunes: string[] = [];
    for (const entry of rawProps) {
      if (typeof entry !== 'string') return undefined;
      const spec = supportedHandwrapsPropertyRune(entry);
      if (!spec || seenKeys.has(spec.key)) return undefined;
      if (spec.family && seenFamilies.has(spec.family)) return undefined;
      seenKeys.add(spec.key);
      if (spec.family) seenFamilies.add(spec.family);
      propertyRunes.push(spec.name);
    }
    if (propertyRunes.length > potency) return undefined;
    if (potency === 0 && striking === 0 && propertyRunes.length === 0) return undefined;
    return { potency, striking, propertyRunes };
  }
  const parsed = handwrapsFundamentalRunes(item.name);
  if (!parsed) return undefined;
  return { potency: parsed.potency, striking: parsed.striking, propertyRunes: [] };
}

/** Verify a single worn, invested Handwraps of Mighty Blows inventory entry. */
export function wornHandwrapsSource(
  item: InventoryItemEntry,
  inventory: readonly InventoryItemEntry[]
): HandwrapsRuneProfile | undefined {
  if (
    item.equipmentSourceId !== HANDWRAPS_SOURCE_ID ||
    item.quantity !== 1 ||
    item.carryState !== 'worn' ||
    item.invested !== true ||
    item.linkedWeaponId ||
    item.linkedShield
  ) {
    return undefined;
  }
  if (inventory.filter((i) => i.id === item.id).length !== 1) return undefined;
  const activeWorn = inventory.filter(
    (i) =>
      i.equipmentSourceId === HANDWRAPS_SOURCE_ID &&
      i.carryState === 'worn' &&
      i.invested === true &&
      i.quantity === 1
  );
  if (activeWorn.length !== 1) return undefined;
  return handwrapsItemRunes(item);
}

/** Read the projected Handwraps rune profile from a combatant's carried items. */
export function actorHandwrapsRunes(
  actor: Pick<Combatant, 'side' | 'masterCombatantId' | 'carriedItems'>
): HandwrapsRuneProfile | undefined {
  if (actor.side !== 'pc' || actor.masterCombatantId) return undefined;
  const matches = (actor.carriedItems ?? []).filter((i) => i.handwrapsRunes);
  return matches.length === 1 ? matches[0].handwrapsRunes : undefined;
}

export function isUnarmedWeapon(weapon: Pick<WeaponAttack, 'weaponCategory' | 'traits'>): boolean {
  return (
    weapon.weaponCategory === 'unarmed' ||
    weapon.traits.some((t) => t.trim().toLowerCase() === 'unarmed')
  );
}

/** Project worn, invested Handwraps runes onto a character's unarmed Strike without double-stacking. */
export function applyHandwrapsToUnarmedWeapon(
  weapon: WeaponAttack,
  runes: HandwrapsRuneProfile
): WeaponAttack {
  return isUnarmedWeapon(weapon)?applyHandwrapsRuneProfile(weapon,runes):weapon;
}
function applyHandwrapsRuneProfile(weapon:WeaponAttack,runes:HandwrapsRuneProfile):WeaponAttack {
  const curPot = explicitRuneTier(weapon.potency) ?? 0;
  const curStr = explicitRuneTier(weapon.striking) ?? 0;
  const nextPot = Math.max(curPot, runes.potency) as 0 | 1 | 2 | 3;
  const nextStr = Math.max(curStr, runes.striking) as 0 | 1 | 2 | 3;
  const existingKeys = new Set(
    weapon.propertyRunes.map((r) => normalizeWeaponPropertyRuneKey(r.name) ?? r.name.trim().toLowerCase().replace(/\s+/g, '-'))
  );
  const addedProps: WeaponAttack['propertyRunes'] = [];
  for (const name of runes.propertyRunes) {
    const spec = supportedHandwrapsPropertyRune(name);
    if (!spec || existingKeys.has(spec.key)) continue;
    existingKeys.add(spec.key);
    addedProps.push(weaponPropertyRuneEntry(spec));
  }
  if (nextPot === curPot && nextStr === curStr && addedProps.length === 0) return weapon;
  return {
    ...weapon,
    potency: nextPot,
    striking: nextStr,
    attackBonus: weapon.attackBonus + (nextPot - curPot),
    damageDice: weapon.damageDice + (nextStr - curStr),
    propertyRunes: addedProps.length ? [...weapon.propertyRunes, ...addedProps] : weapon.propertyRunes,
  };
}

export const CUTTING_HEAVEN='feats:pe8a7WDz0MIY45uO';
export const cuttingHeavenSource={id:CUTTING_HEAVEN,kind:'feat' as const,name:'Cutting Heaven, Crushing Earth'};
export function combinationMeleeWeapon(w:WeaponAttack):boolean{
 return !w.isRanged&&!isUnarmedWeapon(w)&&(weaponHands(w)===1||w.traits.some(t=>['agile','finesse'].includes(t.toLowerCase())));
}
export const combinationFist=(w:WeaponAttack)=>w.id==='wpn-b-fist'&&w.weaponCategory==='unarmed'&&w.group==='brawling'&&!w.isRanged;
export function cuttingHeavenChoices(a:Combatant):WeaponAttack[]{
 return a.side==='pc'&&a.level>=6&&ownsPublishedFeat(a,CUTTING_HEAVEN,['Archetype'])&&ownedArchetypeGrant(a,'spiritWarrior')&&actorHandwrapsRunes(a)?a.weapons.filter(w=>combinationMeleeWeapon(w)&&!!a.heldWeaponHands?.[w.id]&&weaponReady(a,w)&&a.weapons.filter(v=>v.id===w.id).length===1):[];
}
export function mirroredHandwrapWeapon(a:Combatant):WeaponAttack|undefined{
 const selected=exclusiveScopedEffect(a.sourceScopedEffects??[],a.id,CUTTING_HEAVEN);
 return selected?.targetId===a.id?cuttingHeavenChoices(a).find(w=>w.id===selected.option):undefined;
}
export function projectMirroredHandwraps(a:Combatant):Combatant{
 const selected=mirroredHandwrapWeapon(a),runes=actorHandwrapsRunes(a);
 return selected&&runes?{...a,weapons:a.weapons.map(w=>w.id===selected.id?applyHandwrapsRuneProfile(w,runes):w)}:a;
}
/** A successful eligible Strike sets up the complementary next weapon attack. */
export function alternatingStrikeOpening(a:Combatant,w:WeaponAttack,turnOwnerId:string|undefined):ConditionInstance|undefined{
 if(!cuttingHeavenChoices(a).length)return;
 const gate=combinationFist(w)?'combination-melee':mirroredHandwrapWeapon(a)?.id===w.id?'fist':undefined;
 if(!gate)return;
 return {name:'Item Effect',sourceId:a.id,applicationId:CUTTING_HEAVEN+':'+gate,nextAttack:{offGuard:true,attackerId:a.id,meleeOnly:true,weaponGate:gate},durationRounds:turnOwnerId===a.id?2:1,expiresOnId:a.id,expiresAt:'end'};
}
/** Every unarmed attack with the runes of the handwraps its owner wears. Applying it twice changes nothing. */
export function projectHandwraps(actor:Combatant):Combatant{
 const runes=actorHandwrapsRunes(actor);
 return runes?projectMirroredHandwraps({...actor,weapons:actor.weapons.map(w=>applyHandwrapsToUnarmedWeapon(w,runes))}):actor;
}
const tier=(value:unknown)=>typeof value==='number'?explicitRuneTier(value)??0:0;
/** Runes that a running spell puts on every unarmed attack, such as Runic Body's. */
function withSpellRunes(actor:Combatant):Combatant{
 const rules=liveEffectRules(actor).flatMap(({rule})=>rule.key==='ItemAlteration'&&rule.itemId===undefined&&rule.mode==='upgrade'&&JSON.stringify(rule.predicate)==='["item:category:unarmed"]'?[rule]:[]);
 if(!rules.length||actor.battleForm)return actor;
 const best=(property:string)=>Math.max(0,...rules.map(r=>r.property===property?tier(r.value):0)) as 0|1|2|3;
 return {...actor,weapons:actor.weapons.map(w=>applyHandwrapsToUnarmedWeapon(w,{potency:best('runes-potency'),striking:best('runes-striking'),propertyRunes:[]}))};
}
/** Replicate exactly the primary hand's fundamental runes onto the off-hand
 * melee weapon while both are wielded. Never persist the projected change
 * or mirror property runes, unarmed attacks, thrown modes or held-only stock. */
export function projectWornFundamentalMirror(actor:Combatant):Combatant{
 actor=withSpellRunes(actor);
 if(!wornPassiveValue(actor,'fundamentalMirror')||actor.shieldHeld||!actor.heldWeaponHands)return actor;
 const held=actor.weapons.filter(w=>!w.isRanged&&!isUnarmedWeapon(w)&&!isShieldAttachment(w)&&weaponHands(w)===1&&actor.heldWeaponHands?.[w.id]===1&&weaponReady(actor,w));
 if(held.length!==2||held[0].id===held[1].id||Object.values(actor.heldWeaponHands).reduce((n,h)=>n+h,0)!==2)return actor;
 const [primary,offhand]=held,srcPot=explicitRuneTier(primary.potency),srcStr=explicitRuneTier(primary.striking),dstPot=explicitRuneTier(offhand.potency),dstStr=explicitRuneTier(offhand.striking);
 if(srcPot===undefined||srcStr===undefined||dstPot===undefined||dstStr===undefined||offhand.damageDice<1+dstStr)return actor;
 if(srcPot===dstPot&&srcStr===dstStr)return actor;
 return {...actor,weapons:actor.weapons.map(w=>w.id!==offhand.id?w:{...w,potency:srcPot,striking:srcStr,attackBonus:w.attackBonus+srcPot-dstPot,damageDice:w.damageDice+srcStr-dstStr})};
}
