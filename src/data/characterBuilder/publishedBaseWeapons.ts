import {catalogWeaponTrait,isCombinationWeapon} from '../../lib/rules/traits/combinationWeapons';
import {equipmentWeaponRange,equipmentWeaponReload,lookupEquipmentSourceMechanics,orcFirst,searchEquipment,resolveEquipmentReference,type EquipmentRecord} from '../../lib/equipmentCompendium';
import {playsWholeWeapon} from '../../lib/rules/effects/weaponDamage';
import {weaponAncestryTags} from '../../lib/rules/traits/traitRegistry';
import type {WeaponGroup} from '../../types/pf2e';
import type {WeaponCatalogItem} from './types';

// This is a conservative acquisition cohort, not a second combat executor.
// Existing Strike, grip, damage, reload and maneuver primitives own the rules.
// Do not admit special loading or non-shield attachment profiles
// until their ordinary player acquisition works. Ranged-only throws with
// Reload 0 and no independent stock use the campaign unlimited-throw policy;
// melee weapons with a parameterized Thrown trait project their ordinary melee
// profile while preserving the published trait.
const ordinaryTraits=/^(magical|agile|finesse|monk|nonlethal|forceful|sweep|backswing|backstabber|reach|trip|shove|disarm|grapple|parry|propulsive|deadly-d(?:4|6|8|10|12)|fatal-d(?:8|10|12)|fatal-aim-d(?:10|12)|two-hand-d(?:6|8|10|12)|versatile-[bps]|thrown|thrown-(?:10|20|30)|volley-30|scatter-(?:5|10|15|20)|concussive|kickback|twin|razing|jousting-d(?:4|6|8|10|12)|attached-to-shield|free-hand|ranged-trip|tethered|concealable|hampering|modular|tearing)$/;
const groups:readonly WeaponGroup[]=['axe','bow','brawling','club','crossbow','dart','firearm','flail','hammer','knife','pick','polearm','sling','spear','sword','shield'];
/** A specific magic weapon has the trait of the energy its own damage deals. */
const energyTraits=new Set(['acid','cold','electricity','fire','sonic']);
/** Traits with no Strike math: keeping the hand "occupied" or omitting the
 * concealment bonus only ever gives the wielder less. Favored weapons only. */
const inertFavoredTraits=new Set(['free-hand','concealable']);
/** Records whose only source reference supplies a deity or ancestry
 * familiarity note, not a separate item activation. */
const accessNoteOnly=new Set(['equipment:vsJ0zvYZzduP7rtD','equipment:ssDxSpQTYORoeCFA']);
function projectBaseWeapon(record:EquipmentRecord,allowAcquired:boolean,favored=false):WeaponCatalogItem|undefined {
 const {damage,runes,material,splashDamage,bonusDamage}=record.stats as {
  damage?:{dice?:number;die?:string;damageType?:string};
  runes?:{potency?:number;striking?:number;property?:unknown[]};
  material?:{grade?:unknown;type?:unknown};
  splashDamage?:{value?:number};bonusDamage?:{value?:number};
 };
 const specific=allowAcquired&&record.l===3&&record.ra==='common'&&(
  record.id==='equipment:Kx6FQS5GyVB6jlrW'&&record.d.includes("extend or shorten the trident's haft")||
  record.id==='equipment:q6ZvspNDkzJSP6dg'&&record.d.includes("creature that damaged you most recently")||playsWholeWeapon(record.id));
 const combination=allowAcquired&&isCombinationWeapon(record.id);
 // A magic staff is an ordinary staff to fight with; staffCasting.ts owns its spells.
 const staff=allowAcquired&&record.baseItem==='staff'&&record.t.includes('staff')&&record.t.includes('magical');
 // A costlier ordinary weapon differs only by its profile, never by an action of its own.
 const dearer=allowAcquired&&record.l>0&&!record.t.some(t=>['magical','modular'].includes(t))&&!/\b(?:Interact|Activate|Requirements|Critical Failure)\b/.test(record.d);
 const levelled=combination&&record.l===1||dearer||staff;
 if(record.type!=='weapon'||(record.l!==0&&!levelled&&!specific)||(record.ra!=='common'&&!(allowAcquired&&record.ra==='uncommon'))||
    !['simple','martial','advanced'].includes(record.category??'')||
    !groups.includes(record.group as WeaponGroup)||!record.t.every(t=>ordinaryTraits.test(t)||specific&&energyTraits.has(t)||combination&&t==='combination'||staff&&(t==='staff'||t==='air')||weaponAncestryTags.has(t)||favored&&inertFavoredTraits.has(t))||
    damage?.dice!==1||!(/^d(?:4|6|8|10|12)$/.test(damage.die??'')||damage.die===''&&record.group==='dart'&&record.t.includes('nonlethal'))||
    !['bludgeoning','piercing','slashing'].includes(damage.damageType??'')||
    runes?.potency!==(specific?1:0)||runes.striking!==0||!Array.isArray(runes.property)||runes.property.length!==0||
    material?.grade!=null||material?.type!=null||(splashDamage?.value??0)!==0||(bonusDamage?.value??0)!==0)return;
 // A simple-looking trait profile can still have an independent item action.
 // Source-specific unsupported prose mechanics: vehicle Lore, digging Lore,
 // respectively. No custom executors.
 if(['equipment:edlvRl3zCceS7MSo','equipment:MiiaZeNMGGSefjVH'].includes(record.id))return;
 const source=lookupEquipmentSourceMechanics(record.id);
 // A rule that only names the weapon, for feats that look for it.
 const onlyNames=(r:unknown)=>{const rule=r as {key?:unknown;option?:unknown};return rule.key==='RollOption'&&!!record.baseItem&&rule.option===record.baseItem&&Object.keys(rule).length===2;};
 // A combination weapon's text cites the two weapons it resembles.
 // Wakizashi cites Katana purely in flavor text with no rule elements.
 const thunderSling=record.id==='equipment:pnA6uENYDDduWmAn'&&record.d.includes('blowgun darts as ammunition');
 const wakizashiFlavorRef=record.id==='equipment:YOpopjoWgU7bkmwh'&&source?.sourceReferences?.length===1&&source.sourceReferences[0]==='@UUID[Compendium.pf2e.equipment-srd.Item.Katana]';
 if(!source||!Array.isArray(source.system.rules)||!specific&&!staff&&!source.system.rules.every(onlyNames)||(source.sourceReferences?.length&&!wakizashiFlavorRef&&!thunderSling&&!combination&&!staff&&!accessNoteOnly.has(record.id)))return;
 const range=equipmentWeaponRange(record),reload=equipmentWeaponReload(record);
 // Standalone fallback and newly admitted ranged razing must not admit an unverified combination form.
 if(combination&&(!record.baseItem||record.t.includes('razing')&&(range!==undefined||reload!==0)))return;
 const rangedThrow=record.t.includes('thrown');
 const meleeThrow=record.t.some(t=>/^thrown-\d+$/.test(t));
 const volley=record.t.some(t=>/^volley-\d+$/.test(t));
 const attached=record.t.includes('attached-to-shield');
 const concussive=record.t.includes('concussive');
 const kickback=record.t.includes('kickback');
 if(meleeThrow&&(range!==undefined||reload!==0))return;
 if(volley&&(record.group!=='bow'||range===undefined||![0,1].includes(reload??-1)))return;
 if(record.t.includes('razing')&&range!==undefined&&(![0,1,2].includes(reload??-1)||(source.system.ammo as {capacity?:unknown}|null|undefined)?.capacity!==1))return;
 if(record.t.some(t=>t.startsWith('jousting-'))&&(range!==undefined||record.usage!=='held-in-two-hands'||reload!==0))return;
 if(record.t.includes('twin')&&(range!==undefined||record.usage!=='held-in-one-hand'||reload!==0))return;
 if(attached&&(record.group!=='shield'||range!==undefined||record.usage!=='held-in-one-hand')||record.group==='shield'&&!attached)return;
 if(concussive&&(range===undefined||!['piercing','bludgeoning'].includes(damage.damageType??'')))return;
 if(kickback&&(record.ra!=='uncommon'||record.group!=='firearm'||record.usage!=='held-in-two-hands'||range===undefined||reload!==1))return;
 if(record.group==='firearm'&&(!concussive&&!kickback||reload!==1))return;
 if(rangedThrow&&!(['dart','sling'].includes(record.group??'')&&range!==undefined&&reload===0&&source.system.ammo==null&&source.system.expend==null))return;
 const hands=record.usage==='held-in-one-hand'?1:record.usage==='held-in-two-hands'||record.group==='bow'&&record.usage==='held-in-one-plus-hands'?2:undefined;
 if(!hands||reload===undefined||range===undefined&&reload!==0||
    range!==undefined&&!(record.group==='crossbow'&&[1,2].includes(reload)||(record.group==='sling'||record.group==='firearm'||record.group==='dart')&&reload===1||record.group==='bow'&&[0,1].includes(reload)&&record.usage==='held-in-one-plus-hands'||rangedThrow)||
    record.t.includes('propulsive')&&range===undefined)return;
 // Ambiguous names are not safe acquisition references; retain exact ID.
 if(resolveEquipmentReference(undefined,[record.n],'weapon')?.id!==record.id)return;
 // Some mundane standalone weapons lack a Foundry baseItem. Their pinned
 // document ID is a stable, unique catalog key, not an inferred weapon type.
 return {id:record.baseItem??'source-'+record.id.split(':').at(-1),sourceId:record.id,...(record.l?{itemLevel:record.l}:{}),...(specific?{potency:1 as const}:{}),name:record.n,category:record.category as WeaponCatalogItem['category'],
  group:record.group as WeaponGroup,die:damage.die===''?1:Number(damage.die!.slice(1)),damageType:damage.damageType!,
  isRanged:range!==undefined,rangeIncrementFt:range,reachFt:record.t.includes('reach')?10:5,reload,hands,
  traits:record.t.map(t=>catalogWeaponTrait(t,range))};
}
/** Starting choices remain level-0 common; this never grants access to uncommon or level-1+ stock. */
export function publishedBaseWeapon(record:EquipmentRecord):WeaponCatalogItem|undefined {
 return projectBaseWeapon(record,false);
}
/** Called only after explicit equipment acquisition or when advancing its owned
 * source-bound instance. Merchant availability and access are separate policy. */
export function acquiredPublishedBaseWeapon(record:EquipmentRecord):WeaponCatalogItem|undefined {
 return projectBaseWeapon(record,true);
}
export function additionalBaseWeapons(existing:readonly WeaponCatalogItem[]):WeaponCatalogItem[]{
 const ids=new Set(existing.map(w=>w.id)),names=new Set(existing.map(w=>w.name.toLowerCase()));
 const result:WeaponCatalogItem[]=[];
 for(const source of orcFirst(searchEquipment({type:'weapon',maxLevel:0,commonOnly:true}))){
  const weapon=publishedBaseWeapon(source);
  if(!weapon||ids.has(weapon.id)||names.has(weapon.name.toLowerCase()))continue;
  ids.add(weapon.id);names.add(weapon.name.toLowerCase());result.push(weapon);
 }
 return result;
}

/** The projection a deity's favored weapon may use. */
export function favoredBaseWeapon(record:EquipmentRecord):WeaponCatalogItem|undefined {
 return projectBaseWeapon(record,true,true);
}
/** Deity favored weapons the common cohort lacks. An uncommon one is gated to
 * that follower, who has access to it. Advanced weapons wait for favored-weapon
 * training rules, firearms for starting ammunition. */
export function favoredDeityWeapons(existing:readonly WeaponCatalogItem[],slugs:readonly string[]):WeaponCatalogItem[]{
 const key=(s:string)=>s.replace(/[-_]/g,'');
 const have=new Set(existing.map(w=>key(w.id))),wanted=new Set(slugs.map(key)),result:WeaponCatalogItem[]=[];
 for(const source of orcFirst(searchEquipment({type:'weapon',maxLevel:0}))){
  const weapon=favoredBaseWeapon(source);
  if(!weapon||weapon.category==='advanced'||weapon.group==='firearm'||!wanted.has(key(weapon.id))||have.has(key(weapon.id)))continue;
  have.add(key(weapon.id));result.push(source.ra==='uncommon'?{...weapon,favoredOnly:true}:weapon);
 }
 return result;
}
