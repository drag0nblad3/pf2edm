import type {WeaponAttack} from '../types/pf2e';
import type {WeaponCatalogItem} from '../data/characterBuilder/types';
import {WEAPON_CATALOG} from '../data/characterBuilder/equipment';
import {acquiredPublishedBaseWeapon} from '../data/characterBuilder/publishedBaseWeapons';
import {searchEquipment,type EquipmentRecord} from './equipmentCompendium';
import {lookupWeaponPropertyRune,weaponPropertyRuneEntry,type WeaponPropertyRuneSpec} from './rules/integration/propertyRuneCatalog';

type Tier=0|1|2|3;
export interface PrintedWeapon {
 /** The ordinary weapon it is, under its own name and source. */
 item:WeaponCatalogItem;
 potency:Tier;
 striking:Tier;
 runes:readonly WeaponPropertyRuneSpec[];
 materials:readonly string[];
 /** Runes its text prints that no Strike plays. */
 unplayed:readonly string[];
}
const plain=(text:string)=>text.replace(/@UUID\[[^\]]*\.Item\.([^\].]+)\](?:\{([^}]*)\})?/g,(_,name,label)=>label??name).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
const words=(slug:string)=>slug.replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase();
const tiers:Readonly<Record<string,Tier>>={greater:2,major:3};
let bases:Map<string,WeaponCatalogItem>|undefined;
/** Ordinary weapons a character can already Strike with, by base item. */
function ordinary(slug:string):WeaponCatalogItem|undefined{
 bases??=new Map(searchEquipment({type:'weapon',maxLevel:0}).flatMap((e):[string,WeaponCatalogItem][]=>{
  const item=e.baseItem?WEAPON_CATALOG.find(w=>w.name.toLowerCase()===e.n.toLowerCase()&&w.category===e.category&&w.group===e.group)??acquiredPublishedBaseWeapon(e):undefined;
  return item&&e.n.toLowerCase().replace(/[^a-z0-9]+/g,'-')===e.baseItem?[[e.baseItem!,item]]:[];
 }));
 return bases.get(slug);
}
const printed=new Map<string,PrintedWeapon|undefined>();
/** "This +2 greater striking keen khopesh ...": a specific magic weapon fights as
 * the weapon its text says it is, with the runes and material printed there. A
 * phrase with any other word in it is refused, so nothing is guessed. What the
 * weapon does beyond that stays text for the table. */
export function printedMagicWeapon(record:EquipmentRecord):PrintedWeapon|undefined{
 if(!printed.has(record.id))printed.set(record.id,read(record));
 return printed.get(record.id);
}
function read(record:EquipmentRecord):PrintedWeapon|undefined{
 if(record.type!=='weapon'||record.l<1||!record.baseItem||!record.t.includes('magical')||record.t.some(t=>['consumable','bomb','artifact'].includes(t)))return;
 const base=ordinary(record.baseItem);
 if(!base)return;
 const text=plain(record.d),name=base.name.toLowerCase().replace(/[^a-z0-9]+/g,'[ -]');
 const m=new RegExp('\\+([1-3]) (?:(?:(greater|major) )?(striking) )?((?:[a-z-]+ ){0,8}?)'+name+'\\b(?!-)','i').exec(text);
 if(!m)return;
 const stats=record.stats as {runes?:{potency?:number;property?:unknown};material?:{type?:unknown}};
 const potency=Number(m[1]) as Tier,striking=m[3]?tiers[(m[2]??'').toLowerCase()]??1:0;
 if(stats.runes?.potency!==potency)return;
 const listed=new Set((Array.isArray(stats.runes.property)?stats.runes.property:[]).map(p=>words(String(p)))),material=typeof stats.material?.type==='string'?words(stats.material.type):undefined;
 const rest=m[4].trim().toLowerCase().split(' ').filter(Boolean),runes:WeaponPropertyRuneSpec[]=[],unplayed:string[]=[],materials:string[]=[];
 while(rest.length){
  const n=[3,2,1].find(k=>{
   const phrase=rest.slice(0,k);
   if(phrase.length<k)return false;
   const text=phrase.join(' '),bane=/^(.+) bane$/.exec(text),rune=lookupWeaponPropertyRune(bane?'bane '+bane[1]:text);
   if(rune){runes.push(rune);return true;}
   if(text===material||material?.endsWith(' '+text)){materials.push(material!.replace(/ /g,'-'));return true;}
   if(listed.has(text)||listed.has(words(text).split(' ').reverse().join(' '))){unplayed.push(text);return true;}
   return false;
  });
  if(!n)return;
  rest.splice(0,n);
 }
 if(new Set(runes.map(r=>r.key)).size!==runes.length)return;
 // "... and doesn't have the concussive trait."
 const without=/doesn['’]t have the ([a-z]+) trait/i.exec(text)?.[1].toLowerCase();
 const swapped=/deals ([a-z]+) damage instead of/i.exec(text)?.[1].toLowerCase();
 return {item:{...base,name:record.n,sourceId:record.id,itemLevel:record.l,...(swapped?{damageType:swapped}:{}),...(without?{traits:base.traits.filter(t=>t.toLowerCase()!==without)}:{})},potency,striking,runes,materials,unplayed};
}
/** The Strike of an ordinary weapon with these printed runes and material. */
export function withPrintedRunes(weapon:WeaponAttack,p:PrintedWeapon):WeaponAttack{
 return {...weapon,attackBonus:weapon.attackBonus+p.potency,potency:p.potency,striking:p.striking,damageDice:1+p.striking,propertyRunes:p.runes.map(weaponPropertyRuneEntry),
  damageSourceInventory:{materials:[...p.materials],propertyRunesKnown:true}};
}
