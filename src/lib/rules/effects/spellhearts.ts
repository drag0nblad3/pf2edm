import type {Combatant,ConditionInstance,InventoryItemEntry,SpellEntry,WeaponAttack} from '../../../types/pf2e';
import {lookupEquipment} from '../../equipmentCompendium';
import {itemEntries} from '../imports/compiledEntries';
import {spellheartGrants,spellheartUsage,type SpellheartGrant} from '../imports/spellheartRules';
import {armorIsMetal,lookupWeaponPropertyRune,weaponHasPropertyRune,weaponPropertyRuneEntry} from '../integration/propertyRuneCatalog';
import type {DamageSourceContext} from '../imports/monsterDamageDefenses';

/** A spellheart is a permanent item affixed to a weapon or a suit of armor. It
 * holds the place a talisman would, grants its benefits only while affixed, and
 * is never worn, held or invested on its own. */
export interface Spellheart {readonly name:string;readonly usage:string;readonly grants:readonly SpellheartGrant[]}
const hearts=new Map<string,Spellheart>(itemEntries.flatMap(e=>{
 if(!e.worn||!spellheartUsage(e.worn.usage))return [];
 const grants=spellheartGrants(e);
 for(const g of grants)for(const rune of g.runes??[])if(!lookupWeaponPropertyRune(rune))throw Error('Unsupported spellheart rune: '+e.sourceId);
 return [[e.sourceId,{name:lookupEquipment(e.sourceId)?.n??'',usage:e.worn.usage,grants}] as const];
}));
/** An owned spellheart whose published rules play. */
export function spellheartItem(item:InventoryItemEntry|undefined):Spellheart|undefined{
 const heart=item?.equipmentSourceId===undefined?undefined:hearts.get(item.equipmentSourceId);
 return heart&&heart.name===item!.name&&item!.quantity===1&&!item!.containerId&&!item!.linkedConsumableId&&!item!.linkedWeaponId&&!item!.linkedShield?heart:undefined;
}
/** Whether a heart may go on this suit of armor. Any may go on a weapon. */
export const spellheartFitsArmor=(heart:Spellheart,armorSourceId:string|undefined):boolean=>!heart.usage.includes('metal-armor')||armorIsMetal(lookupEquipment(armorSourceId??''));
const only=(items:readonly InventoryItemEntry[],on:(i:InventoryItemEntry)=>boolean)=>{
 const found=items.filter(on);
 return found.length===1&&found[0].carryState==='stowed'&&items.filter(i=>i.id===found[0].id).length===1&&spellheartItem(found[0])?found[0]:undefined;
};
export const weaponSpellheart=(items:readonly InventoryItemEntry[],weaponId:string)=>only(items,i=>i.affixedToWeaponId===weaponId);
/** The spellheart on the armor being worn. */
export function armorSpellheart(items:readonly InventoryItemEntry[]):InventoryItemEntry|undefined{
 const worn=items.filter(i=>i.category==='armor'&&i.quantity===1&&i.carryState==='worn'),heart=worn.length===1?only(items,i=>i.affixedToArmorId===worn[0].id):undefined;
 return heart&&spellheartFitsArmor(spellheartItem(heart)!,worn[0].equipmentSourceId)?heart:undefined;
}

const lower=(traits:readonly string[]|undefined)=>(traits??[]).map(t=>t.trim().toLowerCase());
type Bearer=Partial<Pick<Combatant,'conditions'|'carriedItems'>>;
/** The physical heart behind a carried link. */
const linkOf=(actor:Bearer,itemId:string|undefined)=>{
 const links=(actor.carriedItems??[]).filter(i=>i.id===itemId),link=links[0];
 return links.length===1&&link.affixedSourceId!==undefined&&hearts.has(link.affixedSourceId)&&!!link.affixedToWeaponId!==!!link.affixedToArmor?link:undefined;
};
const ends={'end-of-next-turn':{durationRounds:2,expiresAt:'end'},'start-of-next-turn':{durationRounds:1,expiresAt:'start'}} as const;
/** What the heart gives its owner once a spell cast by Activating it is
 * complete. The marker names the heart; amounts are always read from the entry. */
export function afterSpellheartCast(actor:Combatant,spell:SpellEntry):ConditionInstance[]{
 const activation=spell.itemActivation,link=activation?.mode==='spellheart'?linkOf(actor,activation.carriedItemId):undefined;
 if(!link)return [];
 const traits=lower(spell.traits),cantrip=spell.isCantrip===true;
 return hearts.get(link.affixedSourceId!)!.grants.filter(g=>g.host===(link.affixedToWeaponId?'weapon':'armor')&&(!g.traits||g.traits.some(t=>traits.includes(t)))&&!(g.noCantrip&&cantrip)).map((g):ConditionInstance=>({
  name:g.concealed?'Concealed':'Spellheart',sourceId:link.affixedSourceId,applicationId:link.id,expiresOnId:actor.id,
  ...(link.affixedToWeaponId?{weaponId:link.affixedToWeaponId}:{}),...(g.resistance?.doubled&&!cantrip?{value:2}:{}),
  ...(typeof g.until==='number'?{durationRounds:g.until/6,expiresAt:'start' as const}:ends[g.until])}));
}
/** The same heart's benefit starts over instead of adding to itself. */
export function grantSpellheart(actor:Combatant,spell:SpellEntry):Combatant{
 const gained=afterSpellheartCast(actor,spell);
 return gained.length?{...actor,conditions:[...actor.conditions.filter(c=>!gained.some(g=>g.name===c.name&&g.sourceId===c.sourceId&&g.applicationId===c.applicationId)),...gained]}:actor;
}
function active(actor:Bearer,on:(c:ConditionInstance)=>boolean):{grant:SpellheartGrant;times:number}[]{
 return (actor.conditions??[]).flatMap(c=>{
  if(c.name!=='Spellheart'||!on(c))return [];
  const link=linkOf(actor,c.applicationId);
  if(!link||link.affixedSourceId!==c.sourceId||link.affixedToWeaponId!==c.weaponId)return [];
  return hearts.get(c.sourceId!)!.grants.filter(g=>g.host===(c.weaponId?'weapon':'armor')).map(grant=>({grant,times:c.value??1}));
 });
}
/** The affixed weapon with the damage and runes its heart gives it now. The
 * first component listed is always the weapon's own damage. */
export function withSpellheart(actor:Combatant,w:WeaponAttack):WeaponAttack{
 return active(actor,c=>c.weaponId===w.id).reduce((weapon,{grant:{damage,runes}})=>({...weapon,
  ...(damage?{damageComponents:[...(weapon.damageComponents??[{formula:weapon.damageDice+'d'+weapon.damageDie,type:weapon.damageType}]),{formula:damage.formula,type:damage.type,...(damage.persistent?{category:'persistent' as const}:{})}]}:{}),
  ...(runes?{propertyRunes:[...weapon.propertyRunes,...runes.flatMap(r=>weaponHasPropertyRune(weapon,lookupWeaponPropertyRune(r)!.key)?[]:[weaponPropertyRuneEntry(lookupWeaponPropertyRune(r)!)])]}:{})}),w);
}
/** Resistances the heart on worn armor gives now, against this damage. */
export function spellheartResistances(actor:Bearer,source:Pick<Combatant,'traits'>|undefined,damage:DamageSourceContext|undefined,direct:boolean):{type:string;value:number}[]{
 const from=direct?lower(source?.traits):[];
 return active(actor,c=>!c.weaponId).flatMap(({grant:{resistance:r},times})=>{
  if(!r||r.origin&&!from.includes(r.origin))return [];
  // An incorporeal creature's attack counts as ghost touch.
  if(r.except==='ghost-touch'&&(damage?.ghostTouch===true||from.includes('incorporeal')))return [];
  // Damage from an unknown material may be the one that gets through.
  if(r.except==='adamantine'&&(!damage?.materials||lower(damage.materials).includes('adamantine')))return [];
  return r.types.map(type=>({type,value:r.value*times}));
 });
}
