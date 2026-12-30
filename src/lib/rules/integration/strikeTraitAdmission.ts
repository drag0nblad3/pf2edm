import {ownDamageTypes,playsWholeWeapon} from '../effects/weaponDamage';
import {constantStrikeAttachment} from '../imports/creatureConstants';
import {publishedManeuverStrike} from './publishedManeuverSources';
import {ownedStrikeSaveRider} from './strikeSaveRider';
import {ownedFormStrike} from './battleFormState';
import {prototypeProjectile} from './constructCompanion';
import type {Combatant,CombatEncounterData,WeaponAttack} from '../../../types/pf2e';
import {lookupCreature,ownedEnemyPlacement} from '../../bestiary';
import { projectEnemyTemplate, applySubtierTemplate, templateForCreature } from '../../pf2eRules';
import {templateStrike} from '../core/creatureTemplate';
import { normalizeTraits, weaponAncestryTags } from '../traits/traitRegistry';
import {lookupEquipment} from '../../equipmentCompendium';
import {WEAPON_CATALOG} from '../../../data/characterBuilder/equipment';
import {meleeDamageContextTraits,plainStrikeDamageContextSupported,strikeMaterialTraits,strikeDamageSource} from './strikeDamageSource';
import {lookupWeaponPropertyRune,weaponRuneGrants} from './propertyRuneCatalog';

/** Capability allowlist, not a second spelling parser. Restrict expansion to
 * traits already consumed by the native Strike path. Geometry traits retain
 * their existing narrower admission until their projections are reconciled. */
// Parry grants a separate action, not a modifier to a Strike. Its action
// owner independently validates wielding; a valid ordinary attack must not
// require that the actor also has a migrated Parry action.
// Hampering grants a separate Interact after a hit; Concealable applies to
// concealment checks, never Strike damage or accuracy.
const strikeActionOnlyTraits=new Set(['parry','hampering','concealable']);
const strikeProfileTraits=new Set(['deadly','fatal','fatal-aim','two-hand','volley','versatile']);
/** Descriptor traits with no Strike rule of their own. Tradition traits imply
 * a magical source, but the damage source context only records positive
 * facts it owns, so magic-dependent IWR exceptions stay unresolved (fail
 * closed) instead of being treated as non-magical. `alchemical` likewise
 * only names the item class. */
const strikeDescriptorTraits=new Set(['arcane','divine','occult','primal','common','uncommon','rare','unique',
 'abjuration','conjuration','divination','enchantment','evocation','illusion','necromancy','transmutation','alchemical']);
/** Damage traits that restate a damage type. A Strike has one when it deals
 * that damage at all, so it is admitted when any printed part has the type:
 * each typed packet already carries its own immunity and weakness. A trait
 * the printed damage does not explain stays closed. */
const strikeDamageTypeTraits=new Set(['acid','cold','electricity','fire','sonic','force','vitality','void','poison']);
export function strikeDamageTypes(w:Pick<WeaponAttack,'damageType'|'damageComponents'|'equipmentSourceId'>,persistent=false):string[]|undefined{
 const parts=w.damageComponents?.length?w.damageComponents:undefined;
 if(parts?.some(p=>p.category&&!(persistent&&p.category==='persistent')||typeof p.type!=='string'))return undefined;
 const types=[...parts?parts.map(p=>p.type):typeof w.damageType==='string'?[w.damageType]:[],...ownDamageTypes(w.equipmentSourceId)];
 return types.length?[...new Set(types.map(t=>t.trim().toLowerCase()))]:undefined;
}
export function supportedStrikeTraits(raw:readonly string[],allowMeleeDamageContext=false,allowPublishedRanged=false,damageTypes?:readonly string[],verifiedReload=0):boolean{
 const set=normalizeTraits(raw,'weapon');
 if(set.conflicts.length)return false;
 return set.inputs.every(t=>t.id==='range'?t.status==='recognized'&&t.parameter?.kind==='feet':
  t.status==='recognized'&&(strikeDescriptorTraits.has(t.id)||strikeActionOnlyTraits.has(t.id))||
  t.status==='recognized'&&strikeDamageTypeTraits.has(t.id)&&!!damageTypes?.includes(t.id)||
  allowPublishedRanged&&['brutal','propulsive','reload','thrown'].includes(t.id)?t.status==='recognized'&&(t.id!=='reload'||t.parameter?.kind==='count'&&t.parameter.value===verifiedReload):allowMeleeDamageContext&&(meleeDamageContextTraits as readonly string[]).includes(t.id)?t.status==='recognized':strikeProfileTraits.has(t.id)?t.status==='recognized':
 /^(agile|finesse|unarmed|monk|nonlethal|forceful|sweep|backswing|backstabber|reach(?:[- ]\d+)?|range(?: increment)? \d+|thrown \d+(?: ?ft)?|trip|shove|disarm|grapple)$/i.test(t.raw.trim()));
}

/** NPC attack/damage totals from the pinned published Strike already include
 * the relevant attribute contributions. Do not add Strength a second time.
 * Ordinary Reload 0–2 use the same unlimited NPC ammunition policy.
 * Actual thrown weapons and special loading modes still require their own
 * mechanical ownership and effects. */
export function exactPublishedRangedPlacement(a:Combatant,w:WeaponAttack,encounter:CombatEncounterData):boolean{
 return w.isRanged&&(!w.attackEffects?.length||!!ownedStrikeSaveRider(a,w)||constantStrikeAttachment(a,w)||publishedManeuverStrike(a,w))&&exactPublishedPlacement(a,w,encounter);
}
/** This Strike is the pinned creature's own, unchanged but for its template. */
export function exactPublishedPlacement(a:Combatant,w:WeaponAttack,encounter:CombatEncounterData):boolean{
 if(a.side!=='enemy'||!a.sourceEnemyId||w.propertyRunes.length||!Array.isArray(encounter.enemies))return false;
 const placement=ownedEnemyPlacement(a,encounter);
 if(!placement?.compendiumId||!Array.isArray(placement.weapons))return false;
 const root=lookupCreature(placement.compendiumId);
 if(!root)return false;
 const rows=root.strikes.filter(s=>s.id===w.id),owned=a.weapons.filter(s=>s.id===w.id),placed=placement.weapons.filter(s=>s.id===w.id);
 if(rows.length!==1||owned.length!==1||placed.length!==1)return false;
 const source=rows[0];
 // Compare the pinned weapon with the authored and effective template,
 // rather than treating legitimate template adjustments as custom weapons.
 const projection=projectEnemyTemplate(a,encounter,root.level);
 if(!projection)return false;
 const expected=templateStrike(source,projection.template);
 return samePublishedRangedWeapon(templateStrike(source,placement.appliedTemplate??'none'),placed[0])&&samePublishedRangedWeapon(expected,w)&&samePublishedRangedWeapon(expected,owned[0]);
}
/** Exact ordinary ranged action traits, without inferring ammunition
 * properties. Reload-free published attacks carry their own source context. */
export function publishedRangedDamageContext(a:Combatant,w:WeaponAttack,encounter:CombatEncounterData):boolean{
 if(ownedFormStrike(a,w))return w.isRanged&&plainStrikeDamageContextSupported(w);
 if(a.side==='pc')return playsWholeWeapon(w.equipmentSourceId??'')&&(w.potency??0)>0&&plainStrikeDamageContextSupported(w)&&ownedPublishedRangedAuthority(a,w);
 return w.isRanged&&[0,1,2].includes(w.reload)&&plainStrikeDamageContextSupported(w)&&w.traits.some(t=>['magical','holy','unholy'].includes(t.trim().toLowerCase()))&&exactPublishedPlacement(a,w,encounter)&&ownsPublishedAbilities(a,encounter);
}
/** What makes a Strike magical may be one of the creature's own abilities. */
function ownsPublishedAbilities(a:Combatant,encounter:CombatEncounterData):boolean{
 const root=lookupCreature(ownedEnemyPlacement(a,encounter)?.compendiumId??'');
 return !!root&&a.monsterSaveRoot?.parentId===root.id&&(root.abilities??[]).every(b=>a.abilities?.some(o=>o.name===b.name));
}
const publishedDescriptors=new Set([...strikeDamageTypeTraits,'mental','death','reach']);
/** A pinned creature's own Strike says what it is made of. Each packet already
 * carries its type and "reach" repeats the printed distance, so on that exact
 * Strike these words add no rule of their own. */
export function publishedDescriptorTraits(a:Combatant,w:WeaponAttack,encounter:CombatEncounterData,admitted:readonly string[]):readonly string[]{
 const root=ownedEnemyPlacement(a,encounter)?.compendiumId;
 return !!root&&a.monsterSaveRoot?.parentId===root&&exactPublishedPlacement(a,w,encounter)?admitted.filter(t=>{
  const id=t.trim().toLowerCase();
  // Printed material traits are already projected by strikeDamageSource into
  // IWR. Only exact plain source packets may use this independent admission.
  return !publishedDescriptors.has(id)&&!(id==='spirit'&&strikeDamageTypes(w,true)?.includes(id))&&
   !(plainStrikeDamageContextSupported(w)&&strikeMaterialTraits.has(id)&&!w.damageSourceInventory&&strikeDamageSource(a,w)?.materials?.includes(id));
 }):admitted;
}
type PublishedStrike=NonNullable<ReturnType<typeof lookupCreature>>['strikes'][number];
export function samePublishedRangedWeapon(source:PublishedStrike,other:PublishedStrike|WeaponAttack):boolean{
 return other.id===source.id&&other.name===source.name&&
  other.isRanged===source.isRanged&&other.reload===source.reload&&other.rangeIncrementFt===source.rangeIncrementFt&&other.reachFt===source.reachFt&&
  other.attackAttribute===source.attackAttribute&&other.attackBonus===source.attackBonus&&other.damageDice===source.damageDice&&other.damageDie===source.damageDie&&other.damageBonus===source.damageBonus&&other.damageType===source.damageType&&
  JSON.stringify([...other.traits].sort())===JSON.stringify([...source.traits].sort())&&
  JSON.stringify(other.damageComponents?.map(p=>[p.formula,p.type,p.category??null]))===JSON.stringify(source.damageComponents.map(p=>[p.formula,p.type,p.category??null]))&&
  JSON.stringify(other.attackEffects??[])===JSON.stringify(source.attackEffects);
}
export function publishedRangedTraitAuthority(a:Combatant,w:WeaponAttack,encounter:CombatEncounterData):boolean{
 if(prototypeProjectile(a,w))return true;
 // Reload/accuracy is independent of on-hit rider admission. The Strike
 // effect gate must separately account for every rider before execution.
 if(!w.isRanged||![0,1,2].includes(w.reload)||w.loaded!==true||!exactPublishedPlacement(a,w,encounter))return false;
 const traits=normalizeTraits(w.traits,'weapon');
 return traits.conflicts.length===0&&traits.inputs.every(t=>t.status==='recognized')&&
  !traits.active.some(t=>t.id==='thrown'||t.id==='capacity'||t.id==='double-barrel'||t.id==='repeating')&&
  traits.active.every(t=>t.id!=='reload'||t.parameter?.kind==='count'&&t.parameter.value===w.reload)&&
  traits.active.some(t=>['reload','brutal','propulsive'].includes(t.id));
}

/** A player's exact published ranged weapon: the owned item names its pinned
 * source, and the projected traits, die, damage type, range and reload are
 * the published ones. Reload and loaded state are the shared Strike/Reload
 * paths (strike.consume unloads; basic:reload reloads); propulsive Strength is
 * already in the projected damage bonus (inventoryWeapon). */
export function ownedPublishedRangedAuthority(a:Combatant,w:WeaponAttack):boolean{
 if(a.side!=='pc'||!w.isRanged||!w.equipmentSourceId||w.propertyRunes.some(r=>!lookupWeaponPropertyRune(r.name))||w.attackEffects?.length||![0,1,2].includes(w.reload)||w.reload>0&&typeof w.loaded!=='boolean')return false;
 const source=lookupEquipment(w.equipmentSourceId),stats=source?.stats as {damage?:{die?:string;damageType?:string;dice?:number};range?:number;reload?:{value?:string|null}}|undefined;
 const sourceTraits=source?normalizeTraits(source.t,'weapon'):undefined;
 const thrownTrait=sourceTraits?.active.find(t=>t.id==='thrown');
 const expectedRange=stats?.range??(thrownTrait?.parameter?.kind==='feet'?thrownTrait.parameter.value:undefined);
 const rawReload=stats?.reload?.value;
 const expectedReload=rawReload===undefined||rawReload===null||rawReload==='-'?'0':String(rawReload);
 if(!source||source.type!=='weapon'||source.n.trim().toLowerCase()!==w.name.trim().toLowerCase()||(stats?.damage?.die!=='d'+w.damageDie&&!(stats?.damage?.die===''&&w.damageDie===1))||stats.damage.damageType!==w.damageType||
   expectedRange!==w.rangeIncrementFt||expectedReload!==String(w.reload))return false;
 const keys=(raw:readonly string[])=>{const set=normalizeTraits(raw,'weapon');return set.conflicts.length||set.inputs.some(t=>t.status!=='recognized')?undefined:set.inputs.map(t=>JSON.stringify([t.id,t.parameter??null])).sort().join('|');};
 const own=keys(w.traits);
 return own!==undefined&&own===keys(source.t.map(t=>t==='thrown'?'Thrown '+expectedRange:t))&&normalizeTraits(w.traits,'weapon').active.every(t=>!['capacity','double-barrel','repeating'].includes(t.id)&&(t.id!=='thrown'||weaponRuneGrants(w,'returning')||w.reload===0&&source.t.includes('thrown')));
}

/** Keep ancestry tags on the owned profile for familiarity and other predicates.
 * Only remove them from the Strike capability gate when exact source identity
 * and tag membership are independently established. */
export function ancestryWeaponAdmissionTraits(a:Combatant,w:WeaponAttack,raw:readonly string[]):readonly string[]{
 if(a.side!=='pc'||a.weapons.filter(v=>v.id===w.id&&v.equipmentSourceId===w.equipmentSourceId).length!==1||
    a.weapons.filter(v=>v.id===w.id).length!==1)return raw;
 // A weapon the builder starts a hero with has no source ID: the builder's own row stands for it.
 const start=w.equipmentSourceId?undefined:WEAPON_CATALOG.find(x=>x.name===w.name),found=w.equipmentSourceId?lookupEquipment(w.equipmentSourceId):undefined;
 const source=start?{n:start.name,group:start.group,category:start.category,t:start.traits}:found?.type==='weapon'?found:undefined;
 if(!source||source.n.trim().toLowerCase()!==w.name.trim().toLowerCase()||
    source.group!==w.group||source.category!==w.weaponCategory)return raw;
 const tags=(values:readonly string[])=>normalizeTraits(values,'weapon').inputs.filter(t=>weaponAncestryTags.has(t.id));
 const published=tags(source.t),owned=tags(w.traits),stored=tags(a.weapons.find(v=>v.id===w.id)!.traits);
 const key=(ts:typeof published)=>ts.map(t=>t.id).sort().join('|');
 if(!published.length||[...published,...owned,...stored].some(t=>t.status!=='recognized')||
    new Set(owned.map(t=>t.id)).size!==owned.length||key(owned)!==key(published)||key(stored)!==key(published))return raw;
 return raw.filter(t=>!tags([t]).some(x=>x.status==='recognized'));
}
